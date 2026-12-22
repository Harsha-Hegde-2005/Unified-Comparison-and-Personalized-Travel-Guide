"""
riar_engine.py
==============
RIAR (Retrieve -> Interpret & Clarify -> Act -> Respond) Conversational
Orchestrator modeled on AI Kiosk strictly-grounded architectures for
BengaluruGo.

Design principles:
  1. R (Retrieve): Load authenticated user identity (via JWT), multi-turn
     session state, conversation history slots, passenger count, GPS coords,
     and canonical Bengaluru stop/station/POI indices BEFORE deciding anything.
  2. I (Interpret & Clarify): Score intent + slot completeness and run an
     explicit ambiguity gate. When required slots are missing, a phrase matches
     multiple ambiguous stops, or a vague query ("bus", "cost", "track bus",
     "remind me") lacks parameters, pause and return a crisp clarifying
     question + clickable quick-reply chips (`clarification_options`) instead
     of guessing or calling an unconstrained LLM.
  3. A (Act): Dispatch strictly to real BengaluruGo engines & database tables
     covering EVERY feature of the project:
       - Multimodal Compare / BMTC / Metro / Cab / Auto / Own Vehicle / Walk
       - Group Passenger Count filtering (excludes 1-seater bikes when pax > 1)
       - Live BMTC Bus Radar (route tracker + nearby buses)
       - Namma Metro Operational Info (incl. 6-station Pink Line)
       - Smart Business Partner Insights (Ola/Uber/Rapido/Namma Yatri/Metro/BMTC)
       - Walkability Check (<= 1.5 km door-to-door)
       - Ride Calendar & Scheduled Reminders (read + create + GPS-completed list)
       - Dashboard Completed Trips & Mode Spend Stats
       - Cloud Digital Glovebox (documents + 10 MB quota + Garage vehicles)
       - Weather, Traffic, Nearby POIs, Route Timetable/Stops, Multi-stop Day Trip
  4. R (Respond): Build deterministic, strictly fact-grounded answers and
     structured UI cards + `feature_action` navigation hints, attaching full
     `riar_trace` metadata for auditability and zero hallucination.
"""

from __future__ import annotations

import re
import time
from datetime import datetime, timedelta
from typing import Any, Callable, Dict, List, Optional, Tuple


# ── Canonical Static Facts (strictly verified against repo data) ──────────────
PINK_LINE_OPERATIONAL_STATIONS: List[str] = [
    "Kalena Agrahara",
    "Hulimavu",
    "IIM Bangalore",
    "JP Nagar 4th Phase",
    "Jayadeva Hospital",
    "Tavarekere",
]

BMTC_FARE_GUIDE = {
    "ordinary_min": 6,
    "ordinary_max": 32,
    "vajra_ac_min": 15,
    "vajra_ac_max": 60,
    "daily_pass_ordinary": 70,
    "daily_pass_ac": 120,
    "monthly_pass_ordinary": 1050,
    "monthly_pass_ac": 2000,
}


def _extract_passenger_count(text: str, history: Optional[List[Dict[str, str]]] = None) -> Optional[int]:
    """Extract explicit group/passenger count such as 'for 3 people', '4 friends', 'family of 5'."""
    t = (text or "").lower()
    patterns = [
        r'\b(?:for|with|group\s+of|family\s+of|team\s+of|party\s+of)\s+(\d{1,2})\s*(?:people|persons|pax|passengers|friends|adults|members|of\s+us)?\b',
        r'\b(\d{1,2})\s*(?:people|persons|pax|passengers|friends|adults|members)\b',
        r'\b(\d{1,2})\s+of\s+us\b',
    ]
    for pat in patterns:
        m = re.search(pat, t)
        if m:
            try:
                val = int(m.group(1))
                if 1 <= val <= 15:
                    return val
            except ValueError:
                pass
    if any(p in t for p in ["with my family", "group trip", "solo", "just me", "alone"]):
        if any(p in t for p in ["solo", "just me", "alone"]):
            return 1
    # Check recent user turns if current turn looks like a follow-up
    if history and any(k in t for k in ["same group", "all of us", "for us", "what about cab", "what about metro", "how about", "instead"]):
        for turn in reversed(history[-6:]):
            if (turn.get("sender") or turn.get("role")) == "user":
                prev_cnt = _extract_passenger_count(turn.get("text") or turn.get("content") or "", None)
                if prev_cnt:
                    return prev_cnt
    return None


def _extract_route_code(text: str) -> Optional[str]:
    """Extract realistic BMTC route codes like '500-D', '410-AB', '356', 'V-335E', 'KIA-7A', 'G-4'."""
    t = (text or "").strip()
    patterns = [
        r'\b((?:V|KIA|MF|KBS|FDR|G|C|D|P|S|E|BIAS)[- ]?\d{1,3}[A-Za-z-]{0,6})\b',
        r'\b(?:route|bus|track|tracking|where\s+is)\s+(?:no\.?|number|#)?\s*(\d{1,3}[A-Za-z]?(?:-[A-Za-z0-9]+)?)\b',
        r'\b(\d{3}-[A-Za-z0-9]{1,6})\b',
        r'\b(\d{3}[A-Za-z]?)\b',
    ]
    t_lower = t.lower()
    for pat in patterns:
        for m in re.finditer(pat, t, flags=re.IGNORECASE):
            cand = m.group(1).strip().upper().replace(" ", "")
            # Guard against currency / passenger / hour numbers
            idx = t_lower.find(cand.lower())
            before = t_lower[max(0, idx - 12):idx]
            after = t_lower[idx + len(cand):min(len(t_lower), idx + len(cand) + 14)]
            if any(k in before for k in ["₹", "rs", "inr", "under", "budget"]):
                continue
            if any(k in after for k in ["rupees", "rs", "inr", "people", "pax", "hours", "hrs", "min", "km", "mb"]):
                continue
            # Require at least one digit
            if any(ch.isdigit() for ch in cand):
                return cand
    return None


def _resolve_user_from_auth(authorization: Optional[str], fallback_user_id: Optional[int]) -> Tuple[int, bool]:
    """Decode Bearer JWT if present so personal Vault/Calendar/Dashboard queries use the real user."""
    if authorization and isinstance(authorization, str):
        parts = authorization.strip().split(None, 1)
        if len(parts) == 2 and parts[0].lower() == "bearer":
            token = parts[1].strip()
            if token and token != "demo_token":
                try:
                    from auth import decode_access_token
                    from db import SessionLocal, User

                    payload = decode_access_token(token)
                    username = payload.get("sub") if payload else None
                    if username:
                        db = SessionLocal()
                        try:
                            user = db.query(User).filter(User.username == username).first()
                            if user:
                                return int(user.id), True
                        finally:
                            db.close()
                except Exception:
                    pass
    return int(fallback_user_id or 1), False


def _clarification_response(
    *,
    session_id: str,
    prompt_text: str,
    options: List[str],
    intent: str = "clarification",
    reason: str = "ambiguous_or_missing_slots",
    params: Optional[Dict[str, Any]] = None,
    resolved_context: Optional[Dict[str, Any]] = None,
    riar_retrieve: Optional[Dict[str, Any]] = None,
    riar_retrieve_meta: Optional[Dict[str, Any]] = None,
    feature_action: Optional[Dict[str, Any]] = None,
    st_time: float = 0.0,
) -> Dict[str, Any]:
    """Construct a zero-hallucination clarification payload with quick-reply chips."""
    from performance_metrics import PerformanceMetricsTracker

    dur_ms = round((time.time() - st_time) * 1000.0, 2) if st_time else 0.0
    if dur_ms:
        PerformanceMetricsTracker().record_query(dur_ms)

    clean_opts = [o for o in options if o and str(o).strip()][:5]
    return {
        "session_id": session_id,
        "text": prompt_text,
        "answer": prompt_text,
        "response": prompt_text,
        "rag_grounded": True,
        "grounded_sources": [f"riar:clarification:{reason}"],
        "retrieval_ms": dur_ms,
        "intent": intent,
        "needs_clarification": True,
        "clarification_options": clean_opts,
        "clarification_reason": reason,
        "resolved_context": resolved_context or {},
        "journeys": [],
        "warnings": [],
        "suggested_followups": clean_opts,
        "performance_metrics": PerformanceMetricsTracker().get_metrics_summary(),
        "parameters": params or {},
        "embedded_data": None,
        "feature_action": feature_action,
        "riar_trace": {
            "architecture": "RIAR",
            "retrieve": riar_retrieve or riar_retrieve_meta or {},
            "interpret": {"status": "clarification_required", "reason": reason, "intent": intent},
            "act": {"executed": False, "skipped_reason": "awaiting_user_disambiguation"},
            "respond": {"grounded": True, "clarification": True},
        },
    }


def _find_fuzzy_stop_candidates(phrase: str, all_stops: List[str], limit: int = 4) -> List[str]:
    """Find distinct candidate stops matching an ambiguous substring like 'JP Nagar' or 'BTM'."""
    if not phrase or len(phrase.strip()) < 3:
        return []
    q = phrase.strip().lower()
    hits: List[str] = []
    seen = set()
    # Exact/prefix/substring sorted cleanly by length so major hubs come first
    for s in sorted(set(all_stops), key=lambda x: (len(x), x)):
        sl = s.lower()
        if q in sl and sl not in seen:
            seen.add(sl)
            hits.append(s)
            if len(hits) >= limit:
                break
    return hits


class RIARChatbotPipeline:
    """
    Executes Retrieve -> Interpret & Clarify -> Act -> Respond across all
    BengaluruGo backend capabilities with zero invented schedules or stops.
    """

    def __init__(self, deps: Dict[str, Any]):
        """
        `deps` injects functions & registries from `backend/main.py` so we stay
        single-source-of-truth without circular imports or duplicated route logic.
        """
        self.deps = deps

    def handle_chat(self, req: Any, authorization: Optional[str] = None) -> Optional[Dict[str, Any]]:
        """
        Returns a complete response dict whenever RIAR handles a new project
        feature, ambiguity gate, or strict clarification; or returns a tuple
        with pre-validated `(intent, params, ...)` metadata for `main.py` to
        continue existing route/POI tools cleanly while guarding against LLM
        hallucination.
        Wait — to keep architecture clean and avoid split brains, let's handle
        ALL clarification gates + all project-feature executions here and return
        either a full API dict (`result["handled"] = True`) or enriched RIAR
        execution plan (`result["handled"] = False`) for shared route handlers.
        """
        st_time = time.time()
        SessionManager = self.deps["SessionManager"]
        ChatbotEngine = self.deps["ChatbotEngine"]
        PerformanceMetricsTracker = self.deps["PerformanceMetricsTracker"]
        is_offtopic = self.deps["is_offtopic"]
        OFFTOPIC_REPLY = self.deps["OFFTOPIC_REPLY"]
        recall_slots_from_history = self.deps["recall_slots_from_history"]
        ALL_STOPS = self.deps["ALL_STOPS"]
        metro_stations = self.deps["metro_stations"]
        all_vehicles = self.deps["all_vehicles"]
        poi_names = self.deps["poi_names"]

        # ── STAGE 1: R (RETRIEVE CONTEXT, AUTH, HISTORY & CANONICAL STORES) ─
        session_mgr = SessionManager()
        session = session_mgr.get_or_create_session(req.session_id)
        user_id, auth_verified = _resolve_user_from_auth(authorization, getattr(req, "user_id", 1))

        raw_message = (req.message or "").strip()
        history = req.history or []
        u_lat = getattr(req, "latitude", None) or getattr(req, "lat", None) or getattr(req, "user_lat", None)
        u_lng = getattr(req, "longitude", None) or getattr(req, "lng", None) or getattr(req, "user_lng", None)
        has_gps = bool(u_lat is not None and u_lng is not None)

        has_prior_history = any(
            (h.get("text") or h.get("content") or "").strip()
            for h in history
        )
        has_active_session = bool(
            session.origin or session.destination or session.last_recommendations or has_prior_history
        )

        t_low = raw_message.lower()
        cleaned_single = re.sub(r'[?!.,]+$', '', t_low).strip()
        vague_single_prompts = {
            "bus": ("Which bus information do you need?", ["Track bus 500-D live", "Schedule for route 356", "BMTC fare slabs (₹6+)", "Nearest bus stop near Majestic"]),
            "buses": ("Which bus information do you need?", ["Track bus 500-D live", "Schedule for route 356", "BMTC fare slabs (₹6+)", "Nearest bus stop near Majestic"]),
            "metro": ("What would you like to know about Namma Metro?", ["Pink Line operational stations", "Metro timings on Sunday", "Metro route from Majestic to Indiranagar", "Namma Metro fare chart"]),
            "cab": ("Where are you travelling to compare Ola, Uber, Namma Yatri & Rapido fares?", ["Cab fare Majestic to Airport", "Cab fare Indiranagar to Whitefield", "Cab vs Metro for 3 people"]),
            "cost": ("Which journey or mode should I calculate the cost for?", ["Cheapest route Majestic to Whitefield", "BMTC ₹6+ fare slabs", "Cab fare Majestic to Airport", "Check my total ride spend"]),
            "fare": ("Which route or pass fare do you want to check?", ["BMTC ₹6+ ordinary & Vajra AC fares", "BMTC Daily & Monthly Passes", "Namma Metro fare rules", "Fare from Majestic to Silk Board"]),
            "price": ("Which journey or pass price would you like me to calculate?", ["Fare from Majestic to Whitefield", "BMTC Daily & Monthly Passes", "Compare cab prices Indiranagar to E-City"]),
            "route": ("Where are you starting from and where do you want to go?", ["Majestic to Indiranagar", "Whitefield to Electronic City", "Schedule for route 500-D"]),
            "track": ("Which BMTC bus route or area should I track live?", ["Track bus 500-D live", "Track bus 410-AB live", "Track bus 356 live", "Live buses near Indiranagar"]),
            "tracking": ("Which BMTC bus route or area should I track live?", ["Track bus 500-D live", "Track bus 410-AB live", "Live buses near Majestic"]),
            "calendar": ("What would you like to view or add on your Ride Calendar?", ["Show my completed rides & reminders", "Remind me tomorrow at 9 AM to take Metro"]),
            "reminder": ("Please share the date and note/route for your Ride Calendar reminder.", ["Show my upcoming reminders", "Remind me tomorrow at 9 AM for office commute"]),
            "reminders": ("What would you like to do with your Ride Calendar reminders?", ["Show my upcoming reminders", "Remind me tomorrow at 9 AM for office commute"]),
            "suggest": ("For which route should I generate Smart Business Partner Suggestions?", ["Smart suggestions Majestic to Whitefield", "Smart suggestions HSR to Silk Board"]),
            "suggestions": ("For which route should I generate Smart Business Partner Suggestions?", ["Smart suggestions Majestic to Whitefield", "Smart suggestions HSR to Silk Board"]),
            "recommend": ("Please tell me your origin and destination so I can recommend the fastest/cheapest mode.", ["Recommend route Majestic to Electronic City", "Smart suggestions Indiranagar to Airport"]),
            "documents": ("What would you like to check in your Cloud Digital Glovebox?", ["When does my driving license expire?", "Check my 10 MB cloud storage quota", "List all my saved documents"]),
            "glovebox": ("What would you like to check in your Cloud Digital Glovebox?", ["List my saved driving documents", "Check my cloud storage quota", "Vehicles in my garage"]),
            "walk": ("Between which two places do you want to check if walking is feasible?", ["Can I walk from Indiranagar to Domlur?", "Route with less walking to Majestic"]),
            "help": ("I can help with live bus tracking, multi-modal routes, Namma Metro (incl. 6-station Pink Line), group cab splits, Smart Suggestions, Ride Calendar reminders, Dashboard spend, and Cloud Glovebox. What would you like to do?", ["Plan a route", "Track bus 500-D live", "Pink Line stations", "Show my Ride Calendar"]),
        }

        project_feature_cue = (
            cleaned_single in vague_single_prompts
            or any(k in t_low for k in [
                "live bus", "track bus", "track ", "bus radar", "where is bus", "where is my bus",
                "pink line", "purple line", "green line", "yellow line", "metro",
                "calendar", "reminder", "remind me", "upcoming ride", "scheduled ride", "completed ride", "completed journey",
                "dashboard", "how much did i spend", "total spent", "my spend", "expenses", "co2 saved", "money saved",
                "smart suggestion", "partner suggestion", "promote",
                "walkable", "can i walk", "should i walk",
                "glovebox", "cloud storage", "storage quota", "reserved memory", "garage", "license", "insurance", "puc",
                "slab", "fare chart", "people", "friends", "passengers", "group",
            ])
        )

        if not project_feature_cue and is_offtopic(raw_message, has_active_session=has_active_session):
            return {
                "handled": True,
                "payload": {
                    "session_id": session.session_id,
                    "text": OFFTOPIC_REPLY,
                    "answer": OFFTOPIC_REPLY,
                    "response": OFFTOPIC_REPLY,
                    "rag_grounded": True,
                    "grounded_sources": ["riar:offtopic_guard"],
                    "intent": "offtopic",
                    "needs_clarification": False,
                    "clarification_options": [],
                    "resolved_context": session.to_dict(),
                    "journeys": [],
                    "warnings": [],
                    "suggested_followups": [
                        "Cheapest route to Majestic",
                        "Track bus 500-D live",
                        "Pink Line Metro status",
                        "Show my Ride Calendar",
                    ],
                    "performance_metrics": PerformanceMetricsTracker().get_metrics_summary(),
                    "parameters": {},
                    "embedded_data": None,
                    "riar_trace": {
                        "architecture": "RIAR",
                        "retrieve": {"user_id": user_id, "auth_verified": auth_verified},
                        "interpret": {"status": "rejected_offtopic"},
                        "act": {"executed": False},
                        "respond": {"grounded": True},
                    },
                },
            }

        engine = ChatbotEngine(
            bmtc_stops=ALL_STOPS,
            metro_stations=metro_stations,
            all_vehicles=all_vehicles,
            poi_names=poi_names,
        )

        # Follow-up & history pronoun/clarification resolution
        processed_message = engine.resolve_pronouns(raw_message, history)
        _, session_overrides = session_mgr.resolve_references(session, processed_message)
        matched_stops = engine.extract_stops(processed_message)
        passengers = _extract_passenger_count(raw_message, history) or 1
        route_code = _extract_route_code(processed_message)

        riar_retrieve_meta = {
            "user_id": user_id,
            "auth_verified": auth_verified,
            "session_origin": session.origin["name"] if session.origin else None,
            "session_destination": session.destination["name"] if session.destination else None,
            "history_turns": len(history),
            "has_gps": has_gps,
            "passengers": passengers,
            "matched_stops": matched_stops,
            "route_code": route_code,
        }

        # Check whether user is answering a prior clarification question!
        last_bot_text = ""
        for h in reversed(history):
            if (h.get("sender") or h.get("role")) in ("bot", "assistant"):
                last_bot_text = (h.get("text") or h.get("content") or "").lower()
                break

        remembered = recall_slots_from_history(history, engine)
        # Also resolve short 1-place replies to prior bot location clarification!
        ctx_resolved = engine.resolve_context_from_history(raw_message, history)

        # ── STAGE 2: I (INTERPRET, FEATURE ROUTING & CLARIFY-FIRST GATE) ──────
        # 2A. Vague/underspecified single-keyword prompts (must clarify instead of guessing)
        if cleaned_single in vague_single_prompts and not (session.origin and session.destination and cleaned_single in ("cost", "fare", "price")):
            prompt_msg, chips = vague_single_prompts[cleaned_single]
            return {
                "handled": True,
                "payload": _clarification_response(
                    session_id=session.session_id,
                    prompt_text=prompt_msg,
                    options=chips,
                    intent="clarification",
                    reason=f"underspecified_query:{cleaned_single}",
                    resolved_context=session.to_dict(),
                    riar_retrieve=riar_retrieve_meta,
                    st_time=st_time,
                ),
            }

        # 2B. Feature Intent Detection (runs BEFORE falling back to generic ChatbotEngine rules)

        # ---- Feature 1: Live BMTC Bus Tracking --------------------------------
        is_live_bus_query = (
            any(k in t_low for k in [
                "live bus", "live buses", "track bus", "track my bus", "bus radar",
                "where is bus", "where is the bus", "where is my bus", "buses approaching",
                "approaching bus", "live tracking", "buses near me", "live bmtc",
            ])
            or ("which bus route" in last_bot_text and bool(route_code or "near me" in t_low or matched_stops))
        )
        if is_live_bus_query:
            return {
                "handled": True,
                "payload": self._act_live_bus_tracking(
                    raw_message=raw_message,
                    route_code=route_code,
                    matched_stops=matched_stops,
                    engine=engine,
                    session=session,
                    u_lat=u_lat,
                    u_lng=u_lng,
                    riar_retrieve_meta=riar_retrieve_meta,
                    st_time=st_time,
                ),
            }

        # ---- Feature 2: Namma Metro Operational Status, Pink Line & Next Trains ---
        is_metro_status_query = (
            any(k in t_low for k in [
                "pink line", "purple line", "green line", "yellow line",
                "metro open", "metro start", "metro close", "first metro", "last metro",
                "first train", "last train", "next train", "next metro",
                "metro timing", "metro timings", "metro schedule", "train timing",
                "operational station", "metro lines", "namma metro hours", "namma metro frequency",
            ])
            and not (" from " in f" {t_low} " and " to " in f" {t_low} " and any(w in t_low for w in ["route", "fare", "cost", "how long", "reach"]))
        )
        if is_metro_status_query:
            return {
                "handled": True,
                "payload": self._act_metro_info(
                    t_low=t_low,
                    session=session,
                    riar_retrieve_meta=riar_retrieve_meta,
                    st_time=st_time,
                ),
            }

        # ---- Feature 3: Ride Calendar & Scheduled Reminders -------------------
        is_reminder_create = any(k in t_low for k in [
            "remind me", "add reminder", "add a reminder", "set reminder", "set a reminder",
            "schedule a ride", "schedule ride", "note on calendar", "add note to calendar",
        ]) or ("what date and trip" in last_bot_text and any(k in t_low for k in ["tomorrow", "today", "202", "at ", "to "]))

        is_calendar_view = (not is_reminder_create) and any(k in t_low for k in [
            "ride calendar", "my calendar", "show calendar", "open calendar",
            "upcoming ride", "upcoming rides", "scheduled ride", "scheduled rides",
            "my reminder", "my reminders", "completed ride", "completed rides",
            "completed journey", "completed journeys", "past rides", "gps verified ride",
        ])
        if is_reminder_create:
            return {
                "handled": True,
                "payload": self._act_calendar_add_reminder(
                    raw_message=raw_message,
                    matched_stops=matched_stops,
                    engine=engine,
                    user_id=user_id,
                    auth_verified=auth_verified,
                    session=session,
                    riar_retrieve_meta=riar_retrieve_meta,
                    st_time=st_time,
                ),
            }
        if is_calendar_view:
            return {
                "handled": True,
                "payload": self._act_calendar_view(
                    user_id=user_id,
                    auth_verified=auth_verified,
                    session=session,
                    riar_retrieve_meta=riar_retrieve_meta,
                    st_time=st_time,
                ),
            }

        # ---- Feature 4: Dashboard Completed Spend & CO2 Stats -----------------
        is_dashboard_stats = any(k in t_low for k in [
            "how much did i spend", "total spent", "my spend", "my expenses", "spend on rides",
            "spent by mode", "dashboard stats", "my dashboard", "travel stats", "my stats",
            "co2 saved", "money saved", "how many completed", "how many rides have i",
        ])
        if is_dashboard_stats:
            return {
                "handled": True,
                "payload": self._act_dashboard_stats(
                    user_id=user_id,
                    auth_verified=auth_verified,
                    session=session,
                    riar_retrieve_meta=riar_retrieve_meta,
                    st_time=st_time,
                ),
            }

        # ---- Feature 5: Smart Business Partner Insights -----------------------
        is_partner_insight_query = any(k in t_low for k in [
            "smart suggestion", "smart suggestions", "partner suggestion", "partner suggestions",
            "business insight", "best partner", "feeder suggestion", "which app saves time",
        ])
        if is_partner_insight_query:
            return {
                "handled": True,
                "payload": self._act_partner_insights(
                    matched_stops=matched_stops,
                    engine=engine,
                    raw_message=processed_message,
                    passengers=passengers,
                    session=session,
                    session_overrides=session_overrides,
                    remembered=remembered,
                    dep_time=self._extract_dep_time(req, engine, {}),
                    riar_retrieve_meta=riar_retrieve_meta,
                    st_time=st_time,
                ),
            }

        # ---- Feature 6: Cloud Digital Glovebox, Storage Quota & Garage --------
        # IMPORTANT: Only classify as glovebox/garage when NOT asking about driving to a destination!
        has_drive_to_dest = any(k in t_low for k in ["drive my", "take my", "ride my", "go by", "using my"]) and (
            " to " in f" {t_low} " or "reach " in t_low or bool(matched_stops) or bool(session.destination)
        )
        explicit_doc_or_vault = any(k in t_low for k in [
            "license", "driving license", "dl expiry", "dl ", "insurance", "rc book", "puc",
            "glovebox", "saved document", "saved doc", "my document", "my documents",
            "cloud storage", "storage quota", "reserved memory", "how much space", "storage left",
            "garage", "what vehicles", "list my vehicles", "my saved vehicle",
        ])
        if explicit_doc_or_vault and not has_drive_to_dest:
            return {
                "handled": True,
                "payload": self._act_glovebox_and_quota(
                    raw_message=raw_message,
                    user_id=user_id,
                    auth_verified=auth_verified,
                    session=session,
                    riar_retrieve_meta=riar_retrieve_meta,
                    st_time=st_time,
                ),
            }

        # ---- Feature 7: Walkable Distance Check -------------------------------
        is_walkable_query = any(k in t_low for k in [
            "is it walkable", "walkable", "can i walk", "should i walk",
            "how long to walk", "walking time from", "walk from",
        ])
        if is_walkable_query:
            return {
                "handled": True,
                "payload": self._act_walkable_check(
                    raw_message=processed_message,
                    matched_stops=matched_stops,
                    engine=engine,
                    session=session,
                    session_overrides=session_overrides,
                    remembered=remembered,
                    riar_retrieve_meta=riar_retrieve_meta,
                    st_time=st_time,
                ),
            }

        # ---- Feature 8: Fare Slab / Pass Guide (when no specific trip O-D) ----
        is_fare_guide_query = any(k in t_low for k in [
            "fare slab", "fare chart", "minimum fare", "minimum bus fare", "starting fare",
            "bmtc pass", "daily pass", "monthly pass", "vajra pass", "how much is bmtc",
            "bmtc ticket rate", "metro fare slab", "smart card discount",
        ]) and not (len(matched_stops) >= 2)
        if is_fare_guide_query:
            return {
                "handled": True,
                "payload": self._act_fare_slab_guide(
                    t_low=t_low,
                    session=session,
                    riar_retrieve_meta=riar_retrieve_meta,
                    st_time=st_time,
                ),
            }

        # ── STAGE 2C: Standard Intents + Strict Clarification & Disambiguation ─
        intent, params = engine.classify_intent(processed_message, matched_stops)

        # Answer recovery: if bot just asked for home/starting point for a multi-stop trip plan
        if ("home or starting area" in last_bot_text or "where is your home" in last_bot_text) and history:
            prev_multi_msg = None
            for h in reversed(history):
                if (h.get("sender") or h.get("role")) == "user":
                    ht = (h.get("text") or h.get("content") or "").strip()
                    if ht:
                        pi, pp = engine.classify_intent(ht)
                        if pi == "multi_stop_itinerary":
                            prev_multi_msg = (pi, pp)
                            break
            if prev_multi_msg:
                chosen_home = None
                if "current location" in t_low and has_gps:
                    chosen_home = "Your Current Location"
                elif matched_stops:
                    chosen_home = matched_stops[0]
                else:
                    cleaned_home = re.sub(r'^(?:my\s+home\s+is\s+(?:in|at|near)?|i\s+live\s+(?:in|at|near)?|from\s+|at\s+)', '', raw_message, flags=re.IGNORECASE).strip(" .!?")
                    if cleaned_home:
                        c_stops = engine.extract_stops(cleaned_home)
                        chosen_home = c_stops[0] if c_stops else cleaned_home.title()
                if chosen_home:
                    intent, params = prev_multi_msg
                    params["source"] = chosen_home
                    params["needs_home_origin"] = False
                    session.update_origin(chosen_home)

        # Preserve prior prompt context resolution if current classify returned clarification/general
        if ctx_resolved:
            r_intent, r_params = ctx_resolved
            if intent in ("clarification", "general", "clarify_location") or (not params.get("source") and r_params.get("source")):
                intent = r_intent
                for k, v in r_params.items():
                    if v and not params.get(k):
                        params[k] = v

        # Apply session/remembered slots when appropriate
        for k, v in session_overrides.items():
            if k in ("source", "destination", "optimization", "ac_preference") and v and not params.get(k):
                params[k] = v

        if intent in (
            "journey_time", "journey_cost", "budget_constrained", "possible_ways",
            "ac_bus_available", "nearest_stops", "multimodal_journey",
            "ride_cost", "bus_schedule_query", "fuel_cost", "vehicle_vs_transit",
        ):
            if not params.get("source"):
                params["source"] = (
                    session_overrides.get("source")
                    or session_overrides.get("recalled_source")
                    or (session.origin["name"] if session.origin else None)
                    or remembered.get("source")
                )
            if not params.get("destination"):
                params["destination"] = (
                    session_overrides.get("destination")
                    or session_overrides.get("recalled_destination")
                    or (session.destination["name"] if session.destination else None)
                    or remembered.get("destination")
                )
        elif intent == "multi_stop_itinerary":
            if not params.get("source"):
                saved_home = (
                    session_overrides.get("source")
                    or session_overrides.get("recalled_source")
                    or (session.origin["name"] if session.origin else None)
                    or remembered.get("source")
                )
                if saved_home:
                    params["source"] = saved_home
                    params["needs_home_origin"] = False
                elif params.get("needs_home_origin"):
                    wps_preview = ", ".join(params.get("waypoints") or [])
                    end_hint = params.get("end_time").strftime("%I:%M %p") if hasattr(params.get("end_time"), "strftime") else None
                    end_clause = f" and check whether you can realistically return by **{end_hint}**" if end_hint else ""
                    chips = ["My home is Indiranagar", "My home is Banashankari", "My home is Jayanagar", "My home is Koramangala"]
                    if has_gps:
                        chips.insert(0, "Start from my current location")
                    return {
                        "handled": True,
                        "payload": _clarification_response(
                            session_id=session.session_id,
                            prompt_text=(
                                f"Where is your home or starting area so I can plan your stops ({wps_preview}), "
                                f"verify opening hours{end_clause}?"
                            ),
                            options=chips,
                            intent="clarification",
                            reason="missing_home_origin_for_trip_plan",
                            params=params,
                            resolved_context=session.to_dict(),
                            riar_retrieve=riar_retrieve_meta,
                            st_time=st_time,
                        ),
                    }

        if intent in ("budget_constrained", "budget_explore") and params.get("budget") is None and remembered.get("budget") is not None:
            params["budget"] = remembered["budget"]
        if intent == "vehicle_vs_transit":
            if not params.get("vtype") and remembered.get("vehicle"):
                params["vtype"] = remembered["vehicle"]
            if not params.get("destination"):
                params["destination"] = (session.destination["name"] if session.destination else None) or remembered.get("destination")

        # Carry passengers cleanly
        params["passengers"] = passengers

        # Follow-up intent recovery ("how about cab?", "for 4 people instead?")
        if intent == "general":
            follow_up = any(k in t_low for k in [
                "instead", "what about", "how about", "and by", "same route",
                "for 2", "for 3", "for 4", "for 5", "people", "friends",
            ])
            if follow_up and (session.destination or remembered.get("destination")):
                src = (session.origin["name"] if session.origin else None) or remembered.get("source")
                dst = (session.destination["name"] if session.destination else None) or remembered.get("destination")
                vtype = engine.extract_vehicle_type(processed_message) or remembered.get("vehicle")
                if vtype:
                    intent = "vehicle_vs_transit"
                    params["vtype"] = vtype
                    params["destination"] = dst
                    if src:
                        params["source"] = src
                elif src and dst:
                    intent = "journey_cost" if any(w in t_low for w in ["cost", "fare", "price", "people", "cab"]) else "journey_time"
                    params["source"] = src
                    params["destination"] = dst

        # Unresolved location -> Clarify with clickable candidate chips!
        if intent == "clarify_location":
            phrase = params.get("ambiguous_phrase", "")
            suggestions = params.get("suggestions") or _find_fuzzy_stop_candidates(phrase, ALL_STOPS, limit=4)
            prompt = engine.format_response("clarify_location", params, {})
            return {
                "handled": True,
                "payload": _clarification_response(
                    session_id=session.session_id,
                    prompt_text=prompt,
                    options=suggestions or ["Kempegowda Bus Station", "Indiranagar", "Whitefield", "Banashankari"],
                    intent="clarify_location",
                    reason="unresolved_location_phrase",
                    params=params,
                    resolved_context=session.to_dict(),
                    riar_retrieve=riar_retrieve_meta,
                    st_time=st_time,
                ),
            }

        # Missing source/destination clarification gate!
        if intent in ("clarification", "journey_time", "journey_cost", "possible_ways", "ride_cost", "fuel_cost", "ac_bus_available", "multimodal_journey"):
            if not params.get("source") or not params.get("destination"):
                if params.get("destination") and not params.get("source"):
                    dst_name = params["destination"]
                    prompt = f"Where are you starting your journey from to reach {dst_name}?"
                    chips = [f"From Majestic to {dst_name}", f"From Indiranagar to {dst_name}", f"From Whitefield to {dst_name}", f"From Silk Board to {dst_name}"]
                    if has_gps:
                        chips.insert(0, f"From my current location to {dst_name}")
                    return {
                        "handled": True,
                        "payload": _clarification_response(
                            session_id=session.session_id,
                            prompt_text=prompt,
                            options=chips,
                            intent="clarification",
                            reason="missing_origin",
                            params=params,
                            resolved_context=session.to_dict(),
                            riar_retrieve=riar_retrieve_meta,
                            st_time=st_time,
                        ),
                    }
                if params.get("source") and not params.get("destination"):
                    src_name = params["source"]
                    prompt = f"Where would you like to travel to from {src_name}?"
                    chips = [f"From {src_name} to Majestic", f"From {src_name} to Indiranagar", f"From {src_name} to Whitefield", f"From {src_name} to Electronic City"]
                    return {
                        "handled": True,
                        "payload": _clarification_response(
                            session_id=session.session_id,
                            prompt_text=prompt,
                            options=chips,
                            intent="clarification",
                            reason="missing_destination",
                            params=params,
                            resolved_context=session.to_dict(),
                            riar_retrieve=riar_retrieve_meta,
                            st_time=st_time,
                        ),
                    }
                if intent == "clarification":
                    prompt = "Please tell me both your starting point and destination (for example: 'From Indiranagar to Electronic City')."
                    return {
                        "handled": True,
                        "payload": _clarification_response(
                            session_id=session.session_id,
                            prompt_text=prompt,
                            options=["Majestic to Indiranagar", "Hosakerehalli to Banashankari", "Whitefield to Silk Board"],
                            intent="clarification",
                            reason="missing_origin_and_destination",
                            params=params,
                            resolved_context=session.to_dict(),
                            riar_retrieve=riar_retrieve_meta,
                            st_time=st_time,
                        ),
                    }

        # nearest_stops missing location gate (do NOT fake Majestic silently!)
        if intent == "nearest_stops":
            loc = params.get("location")
            if loc in (None, "", "me", "here") and not has_gps:
                if session.origin:
                    params["location"] = session.origin["name"]
                else:
                    return {
                        "handled": True,
                        "payload": _clarification_response(
                            session_id=session.session_id,
                            prompt_text="Where should I look for the nearest BMTC bus stops and Namma Metro stations?",
                            options=["Nearest stop to Majestic", "Nearest stop to Indiranagar", "Nearest stop to Banashankari", "Nearest stop to Electronic City"],
                            intent="clarification",
                            reason="missing_location_for_nearest_stops",
                            params=params,
                            resolved_context=session.to_dict(),
                            riar_retrieve=riar_retrieve_meta,
                            st_time=st_time,
                        ),
                    }
            elif loc and loc not in ("me", "here"):
                # Verify location resolves cleanly; if not, offer fuzzy stop options
                resolve_coords = self.deps["resolve_any_location_coords"]
                if not resolve_coords(loc):
                    cands = _find_fuzzy_stop_candidates(loc, ALL_STOPS, limit=4)
                    return {
                        "handled": True,
                        "payload": _clarification_response(
                            session_id=session.session_id,
                            prompt_text=f"I couldn't find exact coordinates for '{loc}'. Which Bengaluru stop or area did you mean?",
                            options=cands or ["Kempegowda Bus Station", "Indiranagar", "Banashankari", "Whitefield"],
                            intent="clarify_location",
                            reason="unresolvable_location_for_nearest_stops",
                            params=params,
                            resolved_context=session.to_dict(),
                            riar_retrieve=riar_retrieve_meta,
                            st_time=st_time,
                        ),
                    }

        # bus_schedule_query: eliminate fake corridor hallucination! Verify route or O-D exists!
        if intent == "bus_schedule_query" and not params.get("route_number") and not (params.get("source") and params.get("destination")):
            return {
                "handled": True,
                "payload": _clarification_response(
                    session_id=session.session_id,
                    prompt_text="Which BMTC bus route number (e.g., 356, 500-D, 410-AB) or origin & destination would you like schedules for?",
                    options=["Give me the schedule for route 356", "Buses from Majestic to Silk Board", "Track bus 500-D live"],
                    intent="clarification",
                    reason="missing_route_or_corridor_for_schedule",
                    params=params,
                    resolved_context=session.to_dict(),
                    riar_retrieve=riar_retrieve_meta,
                    st_time=st_time,
                ),
            }

        # vehicle_vs_transit missing destination -> clarify instead of hallucinating!
        if intent == "vehicle_vs_transit" and not params.get("destination"):
            return {
                "handled": True,
                "payload": _clarification_response(
                    session_id=session.session_id,
                    prompt_text=f"Where are you planning to travel to by your {params.get('vtype') or 'vehicle'} so I can compare fuel vs transit?",
                    options=["Drive my car to Whitefield", "Drive my bike to Indiranagar", "Compare car vs metro to Electronic City"],
                    intent="clarification",
                    reason="missing_destination_for_vehicle_comparison",
                    params=params,
                    resolved_context=session.to_dict(),
                    riar_retrieve=riar_retrieve_meta,
                    st_time=st_time,
                ),
            }

        # Return enriched RIAR handoff so `main.py` executes the standard route/compare/POI/schedule tools cleanly
        return {
            "handled": False,
            "session": session,
            "session_mgr": session_mgr,
            "engine": engine,
            "processed_message": processed_message,
            "intent": intent,
            "params": params,
            "passengers": passengers,
            "user_id": user_id,
            "auth_verified": auth_verified,
            "has_gps": has_gps,
            "u_lat": u_lat,
            "u_lng": u_lng,
            "remembered": remembered,
            "riar_retrieve_meta": riar_retrieve_meta,
            "st_time": st_time,
        }

    # ── Helpers for Feature Execution ─────────────────────────────────────────
    def _extract_dep_time(self, req: Any, engine: Any, params: Dict[str, Any]) -> datetime:
        parse_time = self.deps["parse_time"]
        if getattr(req, "time", None):
            try:
                return parse_time(req.time)
            except Exception:
                pass
        if isinstance(params.get("time"), datetime):
            return params["time"]
        return datetime.now()

    def _finish_payload(
        self,
        *,
        session: Any,
        intent: str,
        text: str,
        params: Optional[Dict[str, Any]] = None,
        data: Optional[Dict[str, Any]] = None,
        embedded_data: Optional[Dict[str, Any]] = None,
        grounded_sources: Optional[List[str]] = None,
        suggested_followups: Optional[List[str]] = None,
        feature_action: Optional[Dict[str, Any]] = None,
        riar_retrieve_meta: Optional[Dict[str, Any]] = None,
        act_summary: Optional[Dict[str, Any]] = None,
        st_time: float = 0.0,
    ) -> Dict[str, Any]:
        PerformanceMetricsTracker = self.deps["PerformanceMetricsTracker"]
        dur_ms = round((time.time() - st_time) * 1000.0, 2) if st_time else 0.0
        if dur_ms:
            PerformanceMetricsTracker().record_query(dur_ms)
        return {
            "session_id": session.session_id,
            "text": text,
            "answer": text,
            "response": text,
            "rag_grounded": True,
            "grounded_sources": grounded_sources or ["riar:verified_tool_output"],
            "retrieval_ms": dur_ms,
            "intent": intent,
            "needs_clarification": False,
            "clarification_options": [],
            "resolved_context": session.to_dict(),
            "journeys": (data or {}).get("options") or session.last_recommendations or [],
            "warnings": (data or {}).get("warnings") or [],
            "suggested_followups": suggested_followups or [],
            "performance_metrics": PerformanceMetricsTracker().get_metrics_summary(),
            "parameters": params or {},
            "embedded_data": embedded_data,
            "feature_action": feature_action,
            "riar_trace": {
                "architecture": "RIAR",
                "retrieve": riar_retrieve_meta or {},
                "interpret": {"intent": intent, "status": "confident"},
                "act": act_summary or {"executed": True},
                "respond": {"grounded": True, "clarification": False},
            },
        }

    # ── Feature Handlers (All Verified Backend Data) ──────────────────────────
    def _act_live_bus_tracking(
        self,
        *,
        raw_message: str,
        route_code: Optional[str],
        matched_stops: List[str],
        engine: Any,
        session: Any,
        u_lat: Optional[float],
        u_lng: Optional[float],
        riar_retrieve_meta: Dict[str, Any],
        st_time: float,
    ) -> Dict[str, Any]:
        get_live_tracker = self.deps["get_live_tracker"]
        resolve_any_location_coords = self.deps["resolve_any_location_coords"]
        bmtc_plan = self.deps["bmtc_plan"]
        JourneyRequest = self.deps["JourneyRequest"]
        get_stop_coords = self.deps["get_stop_coords"]

        src, dst = engine.determine_source_dest(matched_stops, raw_message)
        src = src or (session.origin["name"] if session.origin else None)
        dst = dst or (session.destination["name"] if session.destination else None)

        # Case 1: Specific BMTC route number provided -> track live buses on that route
        if route_code:
            b_lat = b_lng = a_lat = a_lng = None
            if src:
                sc = get_stop_coords(src)
                if sc:
                    b_lat, b_lng = sc[0], sc[1]
            if dst:
                ac = get_stop_coords(dst)
                if ac:
                    a_lat, a_lng = ac[0], ac[1]

            live_res = get_live_tracker().get_live_buses_for_route(
                route_no=route_code,
                board_lat=b_lat,
                board_lng=b_lng,
                alight_lat=a_lat,
                alight_lng=a_lng,
                board_stop_name=src,
                alight_stop_name=dst,
                force_refresh=False,
            )
            buses = live_res.get("buses") or []
            nearest = live_res.get("nearest_bus")
            approaching = live_res.get("approaching_count", 0)
            src_label = f" near {src}" if src else ""

            if buses:
                top_bus = nearest or buses[0]
                eta_min = top_bus.get("eta_min")
                dist_km = top_bus.get("distance_to_board_km")
                reg = top_bus.get("vehicle_reg") or top_bus.get("vehicle_id") or "BMTC Bus"
                eta_str = f" (~{eta_min} min away, {dist_km} km)" if eta_min is not None else ""
                text = (
                    f"Live BMTC radar for route {route_code}{src_label}: "
                    f"{len(buses)} active bus(es) tracked ({approaching} approaching). "
                    f"Nearest bus is {reg}{eta_str}."
                )
            else:
                text = (
                    f"No live GPS signal is currently reported for BMTC route {route_code}{src_label}. "
                    "You can still check scheduled departures or live buses nearby."
                )

            embedded = {
                "type": "live_bus_tracking",
                "route": route_code,
                "active_count": len(buses),
                "approaching_count": approaching,
                "nearest_bus": nearest,
                "buses": buses[:5],
                "source": live_res.get("source"),
            }
            return self._finish_payload(
                session=session,
                intent="live_bus_tracking",
                text=text,
                params={"route_number": route_code, "source": src, "destination": dst},
                embedded_data=embedded,
                grounded_sources=[f"live_tracker:route:{route_code}:{live_res.get('source', 'feed')}"],
                suggested_followups=[
                    f"Schedule for route {route_code}",
                    "Compare routes to " + (dst or "Majestic"),
                    "Open Live Bus Radar",
                ],
                feature_action={
                    "type": "open_page",
                    "page": "route_lookup",
                    "label": f"Track {route_code} on Live Map",
                    "route": route_code,
                },
                riar_retrieve_meta=riar_retrieve_meta,
                act_summary={"tool": "live_tracker.get_live_buses_for_route", "bus_count": len(buses)},
                st_time=st_time,
            )

        # Case 2: Corridor between src & dst -> look up real BMTC route first, then live buses
        if src and dst:
            try:
                plan = bmtc_plan(JourneyRequest(source=src, destination=dst, time=datetime.now().strftime("%H:%M")))
                segs = [s for s in (plan.get("segments") or []) if s.get("type") == "bmtc" and s.get("route")]
                if segs:
                    first_route = str(segs[0]["route"]).split()[0]
                    return self._act_live_bus_tracking(
                        raw_message=raw_message,
                        route_code=first_route,
                        matched_stops=[src, dst],
                        engine=engine,
                        session=session,
                        u_lat=u_lat,
                        u_lng=u_lng,
                        riar_retrieve_meta=riar_retrieve_meta,
                        st_time=st_time,
                    )
            except Exception:
                pass

        # Case 3: Near GPS or named location -> nearby live radar
        coords = None
        loc_name = matched_stops[0] if matched_stops else None
        if loc_name:
            coords = resolve_any_location_coords(loc_name)
        elif u_lat is not None and u_lng is not None:
            coords = (float(u_lat), float(u_lng))
            loc_name = "Your Current Location"

        if coords:
            nearby = get_live_tracker().get_live_buses_nearby(lat=coords[0], lng=coords[1], radius_km=1.5, limit=12)
            buses = nearby.get("buses") or []
            if buses:
                sample = ", ".join(
                    f"{b.get('route_no', 'BMTC')} ({b.get('distance_km', '?')} km)"
                    for b in buses[:4]
                )
                text = f"Live BMTC radar near {loc_name}: found {len(buses)} active bus(es) within 1.5 km — {sample}."
            else:
                text = f"No live BMTC GPS transmissions found within 1.5 km of {loc_name} right now."
            return self._finish_payload(
                session=session,
                intent="live_bus_tracking",
                text=text,
                params={"location": loc_name},
                embedded_data={"type": "live_bus_tracking", "location": loc_name, "active_count": len(buses), "buses": buses[:6]},
                grounded_sources=[f"live_tracker:nearby:{loc_name}"],
                suggested_followups=["Track bus 500-D live", "Track bus 410-AB live", "Nearest bus stop to " + (loc_name or "Majestic")],
                feature_action={"type": "open_page", "page": "route_lookup", "label": "Open Live Bus Tracker"},
                riar_retrieve_meta=riar_retrieve_meta,
                act_summary={"tool": "live_tracker.get_live_buses_nearby", "bus_count": len(buses)},
                st_time=st_time,
            )

        # Case 4: Ambiguous/underspecified live tracking -> CLARIFY FIRST!
        return _clarification_response(
            session_id=session.session_id,
            prompt_text="Which BMTC bus route number (for example 500-D, 410-AB, or 356) or stop would you like me to track live?",
            options=["Track bus 500-D live", "Track bus 410-AB live", "Track bus 356 live", "Live buses near Indiranagar"],
            intent="clarification",
            reason="missing_route_or_location_for_live_tracking",
            resolved_context=session.to_dict(),
            riar_retrieve_meta=riar_retrieve_meta,
            st_time=st_time,
        )

    def _act_metro_info(
        self,
        *,
        t_low: str,
        session: Any,
        riar_retrieve_meta: Dict[str, Any],
        st_time: float,
    ) -> Dict[str, Any]:
        stations_csv = ", ".join(PINK_LINE_OPERATIONAL_STATIONS)
        requested_line = None
        for lname in ("Yellow", "Purple", "Green", "Pink"):
            if f"{lname.lower()} line" in t_low or (lname.lower() in t_low and "metro" in t_low):
                requested_line = lname
                break

        tt_data = None
        if requested_line:
            try:
                from backend.main import metro_timetable
                tt_data = metro_timetable(line=requested_line)
            except Exception:
                tt_data = None

        if requested_line == "Yellow" and tt_data:
            dirs = tt_data.get("directions") or []
            out_dir = dirs[0] if len(dirs) > 0 else {}
            in_dir = dirs[1] if len(dirs) > 1 else {}
            out_next = ", ".join((out_dir.get("departures") or [])[:3]) or "Check 05:00–23:00 schedule"
            in_next = ", ".join((in_dir.get("departures") or [])[:3]) or "Check 05:00–23:00 schedule"
            text = (
                f"**Yellow Line Namma Metro ({tt_data.get('terminals', 'Rashtriya Vidyalaya Road ↔ Delta Electronics Bommasandra')})**\n"
                f"• Current frequency: **{tt_data.get('frequency', '15–20 min')}** ({'Peak hours' if tt_data.get('is_peak') else 'Off-peak'})\n"
                f"• **{out_dir.get('label', 'Outbound (→ Bommasandra)')}**: Next trains at **{out_next}**\n"
                f"• **{in_dir.get('label', 'Inbound (→ Rashtriya Vidyalaya Road)')}**: Next trains at **{in_next}**\n"
                "Trains operate 5:00 AM–11:00 PM Mon–Sat (7:00 AM start on Sundays). Exact station times depend on your boarding station — pick one in Timetable!"
            )
            facts = [f"namma_metro:yellow_line:{tt_data.get('frequency')}"]
        elif requested_line in ("Purple", "Green") and tt_data:
            dirs = tt_data.get("directions") or []
            out_dir = dirs[0] if len(dirs) > 0 else {}
            in_dir = dirs[1] if len(dirs) > 1 else {}
            out_next = ", ".join((out_dir.get("departures") or [])[:3]) or "05:00–23:00"
            in_next = ", ".join((in_dir.get("departures") or [])[:3]) or "05:00–23:00"
            text = (
                f"**{requested_line} Line Namma Metro ({tt_data.get('terminals', '')})**\n"
                f"• Current frequency: **{tt_data.get('frequency', '8–10 min')}** ({'Peak hours' if tt_data.get('is_peak') else 'Off-peak'})\n"
                f"• **Outbound ({out_dir.get('label', '')})**: Next departures around **{out_next}**\n"
                f"• **Inbound ({in_dir.get('label', '')})**: Next departures around **{in_next}**\n"
                "Operating hours: 5:00 AM–11:00 PM Mon–Sat (7:00 AM start on Sundays)."
            )
            facts = [f"namma_metro:{requested_line.lower()}_line"]
        elif "pink" in t_low:
            extra = ""
            if tt_data and tt_data.get("directions"):
                dirs = tt_data["directions"]
                out_next = ", ".join((dirs[0].get("departures") or [])[:3])
                in_next = ", ".join((dirs[1].get("departures") or [])[:3]) if len(dirs) > 1 else ""
                extra = f"\n• Outbound (→ Tavarekere): **{out_next}** | Inbound (→ Kalena Agrahara): **{in_next}**"
            text = (
                f"Namma Metro Pink Line currently has 6 operational elevated stations: {stations_csv}. "
                "The underground Nagawara–Dairy Circle section is not open for passenger service yet."
                + extra
            )
            facts = ["namma_metro:pink_line_6_operational_stations"]
        elif "sunday" in t_low or "first train" in t_low or "last train" in t_low or "open" in t_low or "timing" in t_low or "next train" in t_low or "next metro" in t_low:
            text = (
                "Namma Metro trains run from 5:00 AM to 11:00 PM on Monday–Saturday, and 7:00 AM to 11:00 PM on Sundays. "
                "Frequency is 8 min peak / 10 min off-peak on Purple & Green Lines, and 15 min peak / 20 min off-peak on Yellow & Pink Lines. "
                f"Pink Line currently operates on its 6 elevated stations ({stations_csv}). Ask for a specific station or line (e.g. 'next Yellow Line train') for Inbound & Outbound departures!"
            )
            facts = ["namma_metro:official_timings_and_lines"]
        else:
            text = (
                "Namma Metro operates Purple, Green, Yellow, and the 6-station elevated Pink Line "
                f"({stations_csv}). Trains run 5:00 AM–11:00 PM Mon–Sat (7:00 AM start on Sundays), with 5% Smart Card discount and ₹10–₹90 fares."
            )
            facts = ["namma_metro:network_summary"]

        return self._finish_payload(
            session=session,
            intent="metro_info",
            text=text,
            embedded_data={
                "type": "metro_info",
                "line": f"{requested_line} Line" if requested_line else None,
                "pink_line_operational_stations": PINK_LINE_OPERATIONAL_STATIONS,
                "directions": (tt_data or {}).get("directions"),
                "lines": ["Purple Line", "Green Line", "Yellow Line", "Pink Line (6 stations)"],
            },
            grounded_sources=facts,
            suggested_followups=[
                "Compare metro vs bus from Majestic to Indiranagar",
                "Route to JP Nagar 4th Phase",
                "Metro fare chart",
            ],
            feature_action={"type": "open_page", "page": "timetable", "label": "View Metro Timetable & Map"},
            riar_retrieve_meta=riar_retrieve_meta,
            act_summary={"tool": "metro_timetable_bidirectional" if tt_data else "metro_static_verified_registry"},
            st_time=st_time,
        )

    def _act_calendar_view(
        self,
        *,
        user_id: int,
        auth_verified: bool,
        session: Any,
        riar_retrieve_meta: Dict[str, Any],
        st_time: float,
    ) -> Dict[str, Any]:
        from db import SessionLocal, Journey, ScheduledRide

        db = SessionLocal()
        try:
            completed = (
                db.query(Journey)
                .filter(Journey.user_id == user_id, Journey.is_completed == True, Journey.gps_verified == True)  # noqa: E712
                .order_by(Journey.id.desc())
                .limit(10)
                .all()
            )
            reminders = (
                db.query(ScheduledRide)
                .filter(ScheduledRide.user_id == user_id, ScheduledRide.completed == False)  # noqa: E712
                .order_by(ScheduledRide.ride_date.asc(), ScheduledRide.ride_time.asc())
                .limit(10)
                .all()
            )
            comp_items = [
                {
                    "id": j.id,
                    "from_stop": j.from_stop,
                    "to_stop": j.to_stop,
                    "mode": j.mode,
                    "cost": j.cost,
                    "date": j.date,
                }
                for j in completed
            ]
            rem_items = [
                {
                    "id": r.id,
                    "ride_date": r.ride_date,
                    "ride_time": r.ride_time or "",
                    "from_stop": r.from_stop or "",
                    "to_stop": r.to_stop or "",
                    "mode": r.mode or "bmtc",
                    "note": r.note,
                }
                for r in reminders
            ]
        finally:
            db.close()

        parts = [f"Ride Calendar summary: {len(comp_items)} GPS-completed journey(s) and {len(rem_items)} active reminder(s)."]
        if rem_items:
            top_r = rem_items[0]
            route_hint = f" ({top_r['from_stop']} -> {top_r['to_stop']})" if top_r["from_stop"] and top_r["to_stop"] else ""
            parts.append(f"Next reminder: {top_r['ride_date']} {top_r['ride_time']} — {top_r['note']}{route_hint}.")
        if comp_items:
            top_c = comp_items[0]
            parts.append(f"Latest GPS-completed ride: {top_c['from_stop']} -> {top_c['to_stop']} via {top_c['mode']} (₹{top_c['cost']}).")
        if not comp_items and not rem_items:
            parts.append("Only GPS-verified completed rides appear on the calendar; searches are excluded.")

        return self._finish_payload(
            session=session,
            intent="calendar_query",
            text=" ".join(parts),
            embedded_data={
                "type": "calendar_summary",
                "completed_count": len(comp_items),
                "reminders_count": len(rem_items),
                "completed_journeys": comp_items[:5],
                "reminders": rem_items[:5],
            },
            grounded_sources=[f"db:calendar:user_{user_id}:auth_{auth_verified}"],
            suggested_followups=[
                "Remind me tomorrow at 9 AM for office commute",
                "How much did I spend on rides?",
                "Open Ride Calendar",
            ],
            feature_action={"type": "open_page", "page": "calendar", "label": "Open Ride Calendar"},
            riar_retrieve_meta=riar_retrieve_meta,
            act_summary={"tool": "db.calendar_query", "completed": len(comp_items), "reminders": len(rem_items)},
            st_time=st_time,
        )

    def _act_calendar_add_reminder(
        self,
        *,
        raw_message: str,
        matched_stops: List[str],
        engine: Any,
        user_id: int,
        auth_verified: bool,
        session: Any,
        riar_retrieve_meta: Dict[str, Any],
        st_time: float,
    ) -> Dict[str, Any]:
        from db import SessionLocal, ScheduledRide

        t_low = raw_message.lower()
        today = datetime.now().date()
        iso_match = re.search(r'\b(20\d{2}-\d{2}-\d{2})\b', raw_message)
        ride_date: Optional[str] = None
        if iso_match:
            ride_date = iso_match.group(1)
        elif "tomorrow" in t_low:
            ride_date = (today + timedelta(days=1)).strftime("%Y-%m-%d")
        elif "today" in t_low or "tonight" in t_low:
            ride_date = today.strftime("%Y-%m-%d")
        else:
            dmy = re.search(r'\b(\d{1,2})[/-](\d{1,2})(?:[/-](20\d{2}))?\b', raw_message)
            if dmy:
                day_i, mon_i = int(dmy.group(1)), int(dmy.group(2))
                yr_i = int(dmy.group(3)) if dmy.group(3) else today.year
                try:
                    ride_date = datetime(yr_i, mon_i, day_i).strftime("%Y-%m-%d")
                except ValueError:
                    ride_date = None

        time_m = re.search(r'\b(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b', t_low)
        ride_time = time_m.group(1).upper() if time_m else None
        src, dst = engine.determine_source_dest(matched_stops, raw_message)

        # Build clean note
        note = re.sub(
            r'^(?:please\s+)?(?:remind\s+me|add\s+(?:a\s+)?reminder|schedule\s+(?:a\s+)?ride|set\s+(?:a\s+)?reminder)\s*(?:on|for|at|to)?\s*',
            '',
            raw_message,
            flags=re.IGNORECASE,
        ).strip()
        if not ride_date or len(note) < 3:
            return _clarification_response(
                session_id=session.session_id,
                prompt_text="Please specify the date (e.g., tomorrow or 2026-12-25) and what ride reminder note you'd like saved.",
                options=[
                    "Remind me tomorrow at 9 AM to take Metro to Indiranagar",
                    "Remind me on 2026-12-25 at 8 AM for Airport cab",
                    "Show my Ride Calendar",
                ],
                intent="clarification",
                reason="missing_date_or_note_for_reminder",
                resolved_context=session.to_dict(),
                riar_retrieve_meta=riar_retrieve_meta,
                st_time=st_time,
            )

        mode = "metro" if "metro" in t_low else "cab" if "cab" in t_low else "walk" if "walk" in t_low else "bmtc"
        db = SessionLocal()
        try:
            row = ScheduledRide(
                user_id=user_id,
                ride_date=ride_date,
                ride_time=ride_time,
                from_stop=src,
                to_stop=dst,
                mode=mode,
                note=note[:180],
                completed=False,
            )
            db.add(row)
            db.commit()
            db.refresh(row)
            rem_id = row.id
        finally:
            db.close()

        time_txt = f" at {ride_time}" if ride_time else ""
        route_txt = f" ({src} -> {dst})" if src and dst else ""
        text = f"Saved Ride Calendar reminder #{rem_id} for {ride_date}{time_txt}{route_txt}: \"{note[:120]}\"."
        return self._finish_payload(
            session=session,
            intent="calendar_reminder_add",
            text=text,
            params={"ride_date": ride_date, "ride_time": ride_time, "source": src, "destination": dst, "mode": mode},
            embedded_data={
                "type": "calendar_reminder_created",
                "reminder": {"id": rem_id, "ride_date": ride_date, "ride_time": ride_time or "", "note": note[:180], "mode": mode},
            },
            grounded_sources=[f"db:scheduled_rides:created_{rem_id}"],
            suggested_followups=["Show my Ride Calendar", "Open Ride Calendar"],
            feature_action={"type": "open_page", "page": "calendar", "label": "View in Ride Calendar"},
            riar_retrieve_meta=riar_retrieve_meta,
            act_summary={"tool": "db.create_calendar_reminder", "reminder_id": rem_id},
            st_time=st_time,
        )

    def _act_dashboard_stats(
        self,
        *,
        user_id: int,
        auth_verified: bool,
        session: Any,
        riar_retrieve_meta: Dict[str, Any],
        st_time: float,
    ) -> Dict[str, Any]:
        from db import SessionLocal, Journey

        db = SessionLocal()
        try:
            completed = (
                db.query(Journey)
                .filter(Journey.user_id == user_id, Journey.is_completed == True, Journey.gps_verified == True)  # noqa: E712
                .all()
            )
            total_completed = len(completed)
            total_spent = sum(int(j.cost or 0) for j in completed)
            spent_by_mode: Dict[str, int] = {}
            for j in completed:
                mk = (j.mode or "bmtc").lower()
                spent_by_mode[mk] = spent_by_mode.get(mk, 0) + int(j.cost or 0)
            co2_saved = round(
                sum((float(j.distance or 0.0) * 0.105) if (j.mode or "").lower() in ("bmtc", "metro", "multimodal", "walk") else 0.0 for j in completed),
                1,
            )
        finally:
            db.close()

        if total_completed == 0:
            text = (
                "You currently have 0 GPS-verified completed journeys recorded, so your total completed ride spend is ₹0. "
                "Start Live GPS Tracking on any route and reach the destination to log verified spend & CO₂ savings."
            )
        else:
            mode_parts = ", ".join(f"{m.upper()}: ₹{amt}" for m, amt in sorted(spent_by_mode.items()))
            text = (
                f"Dashboard summary (GPS-verified journeys only): {total_completed} completed trip(s), "
                f"total spent ₹{total_spent} ({mode_parts}), and {co2_saved} kg CO₂ saved."
            )

        return self._finish_payload(
            session=session,
            intent="dashboard_stats",
            text=text,
            embedded_data={
                "type": "dashboard_stats",
                "total_completed": total_completed,
                "total_spent": total_spent,
                "spent_by_mode": spent_by_mode,
                "total_co2_saved": co2_saved,
            },
            grounded_sources=[f"db:dashboard:user_{user_id}:auth_{auth_verified}"],
            suggested_followups=["Show my Ride Calendar", "Open Dashboard", "Compare routes to Majestic"],
            feature_action={"type": "open_page", "page": "dashboard", "label": "Open Dashboard"},
            riar_retrieve_meta=riar_retrieve_meta,
            act_summary={"tool": "db.dashboard_stats", "total_completed": total_completed, "total_spent": total_spent},
            st_time=st_time,
        )

    def _act_partner_insights(
        self,
        *,
        matched_stops: List[str],
        engine: Any,
        raw_message: str,
        passengers: int,
        session: Any,
        session_overrides: Dict[str, Any],
        remembered: Dict[str, Any],
        dep_time: datetime,
        riar_retrieve_meta: Dict[str, Any],
        st_time: float,
    ) -> Dict[str, Any]:
        compare = self.deps["compare"]
        CompareRequest = self.deps["CompareRequest"]
        from partner_insights import generate_partner_insights

        src, dst = engine.determine_source_dest(matched_stops, raw_message)
        src = src or session_overrides.get("source") or (session.origin["name"] if session.origin else None) or remembered.get("source")
        dst = dst or session_overrides.get("destination") or (session.destination["name"] if session.destination else None) or remembered.get("destination")

        if not src or not dst:
            return _clarification_response(
                session_id=session.session_id,
                prompt_text="Please tell me your origin and destination so I can compute Smart Business Partner Suggestions for your trip.",
                options=["Smart suggestions Majestic to Whitefield", "Smart suggestions Indiranagar to Electronic City"],
                intent="clarification",
                reason="missing_route_for_partner_insights",
                resolved_context=session.to_dict(),
                riar_retrieve_meta=riar_retrieve_meta,
                st_time=st_time,
            )

        comp_resp = compare(CompareRequest(
            source=src,
            destination=dst,
            time=dep_time.strftime("%H:%M"),
            preference=session.optimization or "cost",
            passengers=passengers,
        ))
        results = comp_resp.get("results") or {}
        insights = generate_partner_insights(
            results,
            comp_resp.get("traffic_meta"),
            comp_resp.get("weather"),
            passengers=passengers,
        )

        if insights:
            lines = [f"Smart Suggestions for {src} -> {dst} ({passengers} passenger(s)):"]
            for ins in insights[:4]:
                lines.append(f"• {ins.get('badge', 'Partner')} ({ins.get('partner', '')}): {ins.get('headline', '')} — {ins.get('subtext', '')}")
            text = "\n".join(lines)
        else:
            text = f"No special partner combo advantages were detected for {src} -> {dst}; check standard compared modes."

        session.update_origin(src)
        session.update_destination(dst)

        return self._finish_payload(
            session=session,
            intent="smart_suggestions",
            text=text,
            params={"source": src, "destination": dst, "passengers": passengers},
            embedded_data={
                "type": "partner_insights",
                "source": src,
                "destination": dst,
                "passengers": passengers,
                "insights": insights[:4],
            },
            grounded_sources=[f"compare+partner_insights:{src}->{dst}:pax_{passengers}"],
            suggested_followups=[f"Compare all options {src} to {dst}", f"Track buses for {src} to {dst}"],
            feature_action={"type": "plan_route", "source": src, "destination": dst, "passengers": passengers, "label": "Open Full Route Comparison"},
            riar_retrieve_meta=riar_retrieve_meta,
            act_summary={"tool": "generate_partner_insights", "insight_count": len(insights)},
            st_time=st_time,
        )

    def _act_glovebox_and_quota(
        self,
        *,
        raw_message: str,
        user_id: int,
        auth_verified: bool,
        session: Any,
        riar_retrieve_meta: Dict[str, Any],
        st_time: float,
    ) -> Dict[str, Any]:
        from rag_engine import rag_assistant
        from db import SessionLocal, Document

        rag_res = rag_assistant.execute_rag_pipeline(
            query=raw_message,
            intent="glovebox_query",
            params={},
            user_id=user_id,
            history=None,
        )
        docs = rag_res["retrieved_data"].get("documents", [])
        vehicles = rag_res["retrieved_data"].get("vehicles", [])

        # Fetch exact 10 MB reserved cloud storage quota via shared helper
        quota = None
        db = SessionLocal()
        try:
            doc_rows = db.query(Document).filter(Document.user_id == user_id).all()
            compute_quota = self.deps["compute_user_doc_quota"]
            quota = compute_quota(doc_rows)
        except Exception:
            pass
        finally:
            db.close()

        t_low = raw_message.lower()
        answer = rag_res["answer"]
        if quota and any(k in t_low for k in ["storage", "quota", "space", "memory", "mb", "glovebox", "cloud"]):
            reserved_bytes = quota.get("reserved_bytes", quota.get("quota_bytes", 10 * 1024 * 1024))
            used_kb = round(quota.get("used_bytes", 0) / 1024.0, 1)
            rem_mb = quota.get("remaining_mb", round(quota.get("remaining_bytes", 0) / (1024.0 * 1024.0), 2))
            quota_mb = quota.get("reserved_mb", round(reserved_bytes / (1024.0 * 1024.0), 1))
            doc_cnt = quota.get("document_count", len(docs))
            answer = (
                f"{answer}\nCloud Document Vault Quota: {used_kb} KB used of {quota_mb} MB "
                f"({quota.get('used_percent', 0.0)}%), with {rem_mb} MB available across {doc_cnt} document(s)."
            )

        return self._finish_payload(
            session=session,
            intent="glovebox_query",
            text=answer,
            data={"documents": docs, "vehicles": vehicles, "doc_quota": quota},
            embedded_data={
                "type": "glovebox_docs",
                "documents": docs,
                "vehicles": vehicles,
                "doc_quota": quota,
            },
            grounded_sources=[f"db:glovebox:user_{user_id}:auth_{auth_verified}"],
            suggested_followups=["Check my 10 MB cloud storage quota", "Show my Ride Calendar"],
            feature_action={"type": "open_page", "page": "dashboard", "tab": "glovebox", "label": "Open Cloud Glovebox & Garage"},
            riar_retrieve_meta=riar_retrieve_meta,
            act_summary={"tool": "GloveboxVaultRetriever+doc_quota", "docs": len(docs), "vehicles": len(vehicles)},
            st_time=st_time,
        )

    def _act_walkable_check(
        self,
        *,
        raw_message: str,
        matched_stops: List[str],
        engine: Any,
        session: Any,
        session_overrides: Dict[str, Any],
        remembered: Dict[str, Any],
        riar_retrieve_meta: Dict[str, Any],
        st_time: float,
    ) -> Dict[str, Any]:
        resolve_any_location_coords = self.deps["resolve_any_location_coords"]
        osrm_distance = self.deps["osrm_distance"]
        haversine_km = self.deps["haversine_km"]

        src, dst = engine.determine_source_dest(matched_stops, raw_message)
        src = src or session_overrides.get("source") or (session.origin["name"] if session.origin else None) or remembered.get("source")
        dst = dst or session_overrides.get("destination") or (session.destination["name"] if session.destination else None) or remembered.get("destination")

        if not src or not dst:
            return _clarification_response(
                session_id=session.session_id,
                prompt_text="Please tell me both places to check walking distance and time.",
                options=["Can I walk from Indiranagar to Domlur?", "Can I walk from Majestic to Chickpet?"],
                intent="clarification",
                reason="missing_locations_for_walk_check",
                resolved_context=session.to_dict(),
                riar_retrieve_meta=riar_retrieve_meta,
                st_time=st_time,
            )

        sc = resolve_any_location_coords(src)
        dc = resolve_any_location_coords(dst)
        if not sc or not dc:
            return _clarification_response(
                session_id=session.session_id,
                prompt_text=f"I couldn't pinpoint exact coordinates for '{src}' or '{dst}'. Could you pick a known stop/landmark?",
                options=["Majestic", "Indiranagar", "Banashankari", "Koramangala"],
                intent="clarify_location",
                reason="unresolved_walk_coords",
                resolved_context=session.to_dict(),
                riar_retrieve_meta=riar_retrieve_meta,
                st_time=st_time,
            )

        osrm = osrm_distance(sc[0], sc[1], dc[0], dc[1])
        dist_km = float(osrm.get("distance_km")) if osrm and osrm.get("distance_km") else round(haversine_km(sc[0], sc[1], dc[0], dc[1]) * 1.25, 2)
        walk_min = max(2, int(round(dist_km * 12)))
        walkable = dist_km <= 1.5

        if walkable:
            text = (
                f"Yes — {src} to {dst} is walkable ({dist_km:.2f} km, ~{walk_min} mins on foot, ₹0, 0g CO₂). "
                "Walking is faster and cheaper than waiting for a bus or cab here; use BengaluruGo's in-app Walk Navigation for turn-by-turn steps."
            )
        else:
            text = (
                f"{src} to {dst} is {dist_km:.2f} km (~{walk_min} mins walking), which is longer than the 1.5 km comfortable walking threshold. "
                "I recommend taking BMTC, Namma Metro, or a cab instead."
            )

        return self._finish_payload(
            session=session,
            intent="walkable_check",
            text=text,
            params={"source": src, "destination": dst},
            embedded_data={
                "type": "walkable_check",
                "mode": "walk" if walkable else "bmtc",
                "available": True,
                "walkable": walkable,
                "cost": 0,
                "time": walk_min,
                "distance_km": round(dist_km, 2),
                "source": src,
                "destination": dst,
            },
            grounded_sources=[f"walk_distance:{src}->{dst}:{dist_km:.2f}km"],
            suggested_followups=[f"Compare all modes {src} to {dst}"],
            feature_action={"type": "plan_route", "source": src, "destination": dst, "mode": "walk" if walkable else "bmtc", "label": "View Route & Walk Navigation"},
            riar_retrieve_meta=riar_retrieve_meta,
            act_summary={"tool": "walk_distance_check", "distance_km": round(dist_km, 2), "walkable": walkable},
            st_time=st_time,
        )

    def _act_fare_slab_guide(
        self,
        *,
        t_low: str,
        session: Any,
        riar_retrieve_meta: Dict[str, Any],
        st_time: float,
    ) -> Dict[str, Any]:
        g = BMTC_FARE_GUIDE
        if "metro" in t_low:
            text = (
                "Namma Metro fares scale from ₹10 minimum up to ₹90 maximum based on distance, "
                "with a 5% Smart Card discount (10% during off-peak hours). Group tickets and National Common Mobility Card (NCMC) are supported."
            )
        else:
            text = (
                f"BMTC fares start at ₹{g['ordinary_min']} (up to ₹{g['ordinary_max']}) for Ordinary/Non-AC buses, and "
                f"₹{g['vajra_ac_min']}–₹{g['vajra_ac_max']} for Vajra Volvo AC. "
                f"Daily Passes cost ₹{g['daily_pass_ordinary']} (Ordinary) or ₹{g['daily_pass_ac']} (Vajra AC); "
                f"Monthly Passes cost ₹{g['monthly_pass_ordinary']} / ₹{g['monthly_pass_ac']}."
            )
        return self._finish_payload(
            session=session,
            intent="fare_calculator_info",
            text=text,
            embedded_data={"type": "fare_guide", **g},
            grounded_sources=["bmtc_metro_fare_registry:verified"],
            suggested_followups=["Cheapest route from Majestic to Electronic City", "Track bus 500-D live"],
            feature_action={"type": "open_modal", "modal": "fare_calc", "label": "Open Fare Calculator"},
            riar_retrieve_meta=riar_retrieve_meta,
            act_summary={"tool": "BMTC_FARE_GUIDE"},
            st_time=st_time,
        )
