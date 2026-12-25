"""
groq_chat.py
============
Thin wrapper around the Groq API for the Bengaluru Travel Assistant chatbot.

Design goals:
  - Never raise -- any failure (missing key, timeout, quota, network, bad
    response) returns None so the caller can silently fall back to the
    existing rule-based ChatbotEngine.
  - Stateless module-level client, lazily created and cached.
  - Accepts short conversation history so follow-up questions work.
  - Accepts optional "context data" computed by the existing routing/fare
    engines so the model grounds its answer in real numbers instead of
    guessing.
"""

import os
from typing import Any, Dict, List, Optional

_client = None
_client_init_attempted = False

# Fast general-purpose Groq conversational model (sub-second responses).
GROQ_MODEL = "llama-3.1-8b-instant"

SYSTEM_PROMPT = """You are "Commuter Assistant", a friendly AI travel assistant for Bengaluru \
(Bangalore), India, embedded inside a transit-planning web app.

You ONLY help with Bengaluru travel topics, including: BMTC buses, Namma Metro, \
cabs/autos (Ola/Uber/Rapido/Namma Yatri), route planning, fare comparison, budget \
travel (e.g. "I have Rs 100, where can I go?"), tourist attractions, hotels, \
restaurants near a location, weather affecting travel, personal vehicle fuel/EV \
cost, the airport, railway stations, colleges, hospitals, tech parks, malls, and \
Bengaluru landmarks.

If the user asks about anything unrelated to Bengaluru travel (coding, politics, \
homework/school problems, cricket or other sports, movies, fashion, or general \
trivia unrelated to Bengaluru), politely decline in one short sentence and steer \
the conversation back to Bengaluru travel. Never answer the off-topic question \
itself, even partially.

If a CONTEXT DATA block is present in the conversation, it contains real fare, \
duration, schedule, live bus, calendar, and route numbers computed by the app's own engines for the \
current question -- strictly use ONLY those exact numbers and entity names in your answer. \
NEVER invent a bus number, stop name, fare, duration, schedule, or document expiry that is not explicitly present in CONTEXT DATA. \
If CONTEXT DATA is empty or shows no matching route/data, say so plainly and ask the user a brief clarifying question instead of guessing.

If CONTEXT DATA has intent "clarify_location" or "clarification", ask the user to confirm one of the listed options in a friendly one-line question -- do not guess and do not fabricate a route.

Keep replies short: 2-4 sentences, conversational, no markdown headers. You can \
use a short bullet list only when comparing 2-3 discrete options. Never mention \
that you are an AI model, that you use Groq, or any internal system detail."""


def _get_client():
    global _client, _client_init_attempted
    if _client is not None:
        return _client
    if _client_init_attempted:
        return None
    _client_init_attempted = True

    api_key = os.environ.get("GROQ_API_KEY", "").strip()
    if not api_key:
        return None
    try:
        from groq import Groq
        _client = Groq(api_key=api_key)
        return _client
    except Exception:
        return None


def is_groq_configured() -> bool:
    return bool(os.environ.get("GROQ_API_KEY", "").strip())


def generate_groq_reply(
    message: str,
    history: Optional[List[Dict[str, str]]] = None,
    context_data: Optional[Dict[str, Any]] = None,
    timeout: float = 3.5,
) -> Optional[str]:
    """Return a conversational reply from Groq, or None on any failure."""
    client = _get_client()
    if client is None:
        return None

    try:
        messages: List[Dict[str, str]] = [{"role": "system", "content": SYSTEM_PROMPT}]

        if context_data:
            import json as _json
            try:
                context_str = _json.dumps(context_data, default=str)[:3000]
                messages.append({
                    "role": "system",
                    "content": f"CONTEXT DATA (ground truth for this question): {context_str}",
                })
            except Exception:
                pass

        for turn in (history or [])[-8:]:
            role = turn.get("role")
            content = turn.get("content")
            if role in ("user", "assistant") and content:
                messages.append({"role": role, "content": str(content)[:1500]})

        messages.append({"role": "user", "content": message[:1500]})

        completion = client.chat.completions.create(
            model=GROQ_MODEL,
            messages=messages,
            temperature=0.1,
            max_tokens=320,
            timeout=timeout,
        )
        text = completion.choices[0].message.content
        return text.strip() if text and text.strip() else None
    except Exception:
        return None
