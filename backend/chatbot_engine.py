import os
import json
import requests
import re
import difflib
from datetime import datetime
from typing import Optional, List, Tuple, Dict, Any

# Common English filler words that should never be treated as a place-name
# candidate when hunting for unresolved locations to disambiguate.
_STOPWORDS = {
    "the", "and", "for", "with", "from", "to", "at", "in", "on", "is",
    "are", "how", "what", "when", "where", "which", "please", "today",
    "tomorrow", "now", "there", "here", "this", "that", "near", "nearest",
    "nearby", "reach", "get", "going", "want", "need", "trip", "travel",
    "journey", "route", "bus", "metro", "cab", "auto", "train", "budget",
    "rupees", "rupee", "cheap", "cheapest", "fastest", "best", "good",
    "have", "can", "you", "tell", "about", "cost", "fare", "time", "hour",
    "hours", "minutes", "min", "would", "like", "give", "show", "find",
    "i", "a", "my", "me", "of", "go", "do", "does", "it", "will", "should",
    "start", "starting", "leave", "arrive", "arriving", "departure", "destination",
    "traveling", "travelled", "traveler", "commuter", "commute", "way", "ways",
}

MODE_LABELS = {
    "bmtc": "BMTC Bus",
    "metro": "Namma Metro",
    "multimodal": "Bus + Metro",
    "ola": "Ola Cab",
    "goride": "Ola Cab",
    "uber": "Uber Cab",
    "swiftcab": "Uber Cab",
    "rapido": "Rapido Ride",
    "swiftgo": "Rapido Ride",
    "namma_yatri": "Namma Yatri",
    "nammamove": "Namma Yatri",
    "car": "Personal Car",
    "bike": "Personal Bike"
}

# A handful of BMTC stop entries in the raw dataset are just generic single
# words (data artifacts, e.g. a stop literally named "Metro" or "Church")
# rather than an actual identifiable place. Matching on these produces
# confusing/wrong results (e.g. "nearest metro to X" matching the word
# "metro" itself as a location), so they're excluded from stop-name matching
# entirely -- real named landmarks (e.g. "Christ Church") are unaffected
# since only an EXACT, whole-name match against this list is blocked.
_GENERIC_STOP_BLOCKLIST = {
    "metro", "bus", "station", "stop", "junction", "circle", "cross", "gate",
    "road", "signal", "depot", "stand", "market", "park", "layout", "town",
    "city", "main", "center", "centre", "school", "college", "temple",
    "church", "the", "and", "for",
}


class ChatbotEngine:
    def __init__(
        self,
        bmtc_stops: Optional[List[str]] = None,
        metro_stations: Optional[List[str]] = None,
        all_vehicles: Optional[List[Dict[str, Any]]] = None,
        poi_names: Optional[List[str]] = None,
    ):
        self.bmtc_stops = bmtc_stops or []
        self.metro_stations = metro_stations or []
        self.poi_names = poi_names or []
        # Combine and deduplicate stop names -- POIs (colleges, hospitals,
        # tech parks, malls, attractions, hotels, railway stations, airport,
        # landmarks) are treated exactly like any other stop name so the
        # existing substring/alias/fuzzy matching below "just works" for them.
        combined_stops = list(set(list(self.bmtc_stops) + list(self.metro_stations) + list(self.poi_names)))
        self.all_stops = [s for s in combined_stops if s.strip().lower() not in _GENERIC_STOP_BLOCKLIST]
        self.all_vehicles = all_vehicles or []

    def query_llm_groq(self, message: str, history: Optional[List[Dict[str, Any]]] = None) -> Optional[Dict[str, Any]]:
        api_key = os.environ.get("GROQ_API_KEY", "").strip()
        if not api_key:
            return None
        try:
            from groq import Groq
            client = Groq(api_key=api_key)
            
            system_instruction = (
                "You are a comprehensive Bangalore commuter assistant that helps with ALL transport modes.\n"
                "Parse the user query, classify intent, extract parameters, answer general questions.\n\n"
                "INTENTS:\n"
                "- \"journey_time\": User wants to travel between locations — fastest route, any mode.\n"
                "- \"journey_cost\": User asks about public transit (bus/metro) fares or general/comparative route costs.\n"
                "- \"budget_constrained\": User wants to travel under a specific budget.\n"
                "- \"budget_explore\": User wants to explore what destinations they can travel to within a budget (no destination specified). Extract budget.\n"
                "- \"possible_ways\": User wants ALL modes/routes compared.\n"
                "- \"ride_cost\": User asks specifically about cab, taxi, auto, Ola, Uber, Namma Yatri, or Rapido ride-hailing fares. Extract source+destination.\n"
                "- \"fuel_cost\": User asks about fuel/petrol/diesel or private vehicle cost. Extract source, destination, vehicle_type.\n"
                "- \"nearest_stops\": User wants nearest bus stop or metro station. Extract location.\n"
                "- \"traffic_query\": User asks about traffic, congestion, road conditions, drive time.\n"
                "- \"multimodal_journey\": User asks for Bus+Metro combined route.\n"
                "- \"weather_query\": User asks about weather or rain forecast.\n"
                "- \"vehicle_vs_transit\": User wants to compare driving vs public transit.\n"
                "- \"nearby_pois\": User wants to find nearby places, restaurants, cafes, attractions, hotels, or other POIs. Extract location and poi_type/explore_category.\n"
                "- \"multi_stop_itinerary\": User wants to plan a trip to multiple waypoints (3 or more locations). Extract waypoints array.\n"
                "- \"bus_schedule_query\": User asks about bus routes, route stops, or bus schedules/timings. Extract route_number, source, destination.\n"
                "- \"general\": General transit rules, Metro timings, greetings, help.\n"
                "- \"clarification\": Journey intent but source or destination is missing.\n\n"
                "RULES:\n"
                "1. Support multi-stop journeys: For journeys with 3 to 5 destinations, extract all destinations in order into the 'waypoints' parameter array.\n"
                "2. For nearby_pois or travel queries that also ask for nearby items, extract the center location into 'location' and set 'explore_category' to one of: 'restaurant', 'cafe', 'attraction', 'hotel', 'hospital', 'mall', 'petrol_pump', 'atm', 'bus_stop', 'metro_station'.\n"
                "3. Output MUST be a single JSON object matching the structure below.\n\n"
                "Output structure:\n"
                "{\n"
                "  \"intent\": \"intent_name\",\n"
                "  \"parameters\": {\n"
                "    \"source\": \"string or null\",\n"
                "    \"destination\": \"string or null\",\n"
                "    \"stops\": [\"string\"] or null,\n"
                "    \"waypoints\": [\"string\"] or null,\n"
                "    \"route_number\": \"string or null\",\n"
                "    \"location\": \"string or null\",\n"
                "    \"poi_type\": \"string or null\",\n"
                "    \"explore_category\": \"string or null\",\n"
                "    \"time\": \"string or null\",\n"
                "    \"budget\": 0,\n"
                "    \"vehicle_type\": \"string or null\",\n"
                "    \"clarification_question\": \"string or null\"\n"
                "  },\n"
                "  \"answer\": \"string or null\"\n"
                "}\n"
                "No markdown formatting. Response MUST be valid JSON."
            )

            messages = [{"role": "system", "content": system_instruction}]
            if history:
                for msg in history[-8:]:
                    role = "user" if msg.get("sender") == "user" else "assistant"
                    messages.append({"role": role, "content": msg.get("text", "")})
            messages.append({"role": "user", "content": message})
            
            completion = client.chat.completions.create(
                model="llama-3.3-70b-versatile",
                messages=messages,
                response_format={"type": "json_object"},
                temperature=0.2,
                max_tokens=600,
                timeout=3.0
            )
            text_content = completion.choices[0].message.content
            if text_content:
                return json.loads(text_content)
            return None
        except Exception:
            return None

    def query_llm(self, message: str, history: Optional[List[Dict[str, Any]]] = None) -> Optional[Dict[str, Any]]:
        # 1. Try Groq first for sub-200ms parsing latency
        groq_res = self.query_llm_groq(message, history)
        if groq_res:
            return groq_res

        # 2. Fallback to Gemini if Groq fails or is not configured
        api_key = os.environ.get("GEMINI_API_KEY")
        if not api_key:
            return None
        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={api_key}"
        contents = []
        if history:
            for msg in history:
                role = "user" if msg.get("sender") == "user" else "model"
                contents.append({"role": role, "parts": [{"text": msg.get("text", "")}]})
        contents.append({"role": "user", "parts": [{"text": message}]})
        system_instruction = (
            "You are a comprehensive Bangalore commuter assistant that helps with ALL transport modes.\n"
            "Parse the user query, classify intent, extract parameters, answer general questions.\n\n"
            "INTENTS:\n"
            "- \"journey_time\": User wants to travel between locations — fastest route, any mode.\n"
            "- \"journey_cost\": User asks about public transit (bus/metro) fares or general/comparative route costs.\n"
            "- \"budget_constrained\": User wants to travel under a specific budget.\n"
            "- \"budget_explore\": User wants to explore what destinations they can travel to within a budget (no destination specified). Extract budget.\n"
            "- \"possible_ways\": User wants ALL modes/routes compared.\n"
            "- \"ride_cost\": User asks specifically about cab, taxi, auto, Ola, Uber, Namma Yatri, or Rapido ride-hailing fares. Extract source+destination.\n"
            "- \"fuel_cost\": User asks about fuel/petrol/diesel or private vehicle cost. Extract source, destination, vehicle_type.\n"
            "- \"nearest_stops\": User wants nearest bus stop or metro station. Extract location.\n"
            "- \"traffic_query\": User asks about traffic, congestion, road conditions, drive time.\n"
            "- \"multimodal_journey\": User asks for Bus+Metro combined route.\n"
            "- \"weather_query\": User asks about weather or rain forecast.\n"
            "- \"vehicle_vs_transit\": User wants to compare driving vs public transit.\n"
            "- \"nearby_pois\": User wants to find nearby places, restaurants, cafes, attractions, hotels, or other POIs. Extract location and poi_type/explore_category.\n"
            "- \"multi_stop_itinerary\": User wants to plan a trip to multiple waypoints (3 or more locations). Extract waypoints array.\n"
            "- \"bus_schedule_query\": User asks about bus routes, route stops, or bus schedules/timings. Extract route_number, source, destination.\n"
            "- \"general\": General transit rules, Metro timings, greetings, help.\n"
            "- \"clarification\": Journey intent but source or destination is missing.\n\n"
            "RULES:\n"
            "1. Support multi-stop journeys: For journeys with 3 to 5 destinations, extract all destinations in order into the 'waypoints' parameter array.\n"
            "2. For nearby_pois or travel queries that also ask for nearby items, extract the center location into 'location' and set 'explore_category' to one of: 'restaurant', 'cafe', 'attraction', 'hotel', 'hospital', 'mall', 'petrol_pump', 'atm', 'bus_stop', 'metro_station'.\n"
            "3. Output MUST be a single JSON object matching the structure below.\n\n"
            "Output structure:\n"
            "{\n"
            "  \"intent\": \"intent_name\",\n"
            "  \"parameters\": {\n"
            "    \"source\": \"string or null\",\n"
            "    \"destination\": \"string or null\",\n"
            "    \"stops\": [\"string\"] or null,\n"
            "    \"waypoints\": [\"string\"] or null,\n"
            "    \"route_number\": \"string or null\",\n"
            "    \"location\": \"string or null\",\n"
            "    \"poi_type\": \"string or null\",\n"
            "    \"explore_category\": \"string or null\",\n"
            "    \"time\": \"string or null\",\n"
            "    \"budget\": 0,\n"
            "    \"vehicle_type\": \"string or null\",\n"
            "    \"clarification_question\": \"string or null\"\n"
            "  },\n"
            "  \"answer\": \"string or null\"\n"
            "}\n"
            "No markdown formatting. Response MIME type is application/json."
        )
        payload = {
            "contents": contents,
            "systemInstruction": {"parts": [{"text": system_instruction}]},
            "generationConfig": {"responseMimeType": "application/json"}
        }
        try:
            resp = requests.post(url, json=payload, timeout=3.0)
            if resp.status_code == 200:
                result = resp.json()
                text_content = result["candidates"][0]["content"]["parts"][0]["text"]
                return json.loads(text_content)
            return None
        except Exception:
            return None

    def resolve_context_from_history(self, message: str, history: Optional[List[Dict[str, Any]]] = None) -> Optional[Tuple[str, Dict[str, Any]]]:
        if not history:
            return None
        last_bot_msg = None
        user_msg_before_bot = None
        for i in range(len(history) - 1, -1, -1):
            msg = history[i]
            if msg.get("sender") == "bot":
                last_bot_msg = msg.get("text", "")
                for j in range(i - 1, -1, -1):
                    if history[j].get("sender") == "user":
                        user_msg_before_bot = history[j].get("text", "")
                        break
                break
        if not last_bot_msg:
            return None
        last_lower = last_bot_msg.lower()
        is_asking_source = any(k in last_lower for k in ["starting from", "start location", "origin", "starting your journey"])
        is_asking_destination = any(k in last_lower for k in ["going to", "destination", "travel to", "reach"])
        if not (is_asking_source or is_asking_destination):
            return None

        # Clean/resolve current stop
        stops = self.extract_stops(message)
        current_stop = stops[0] if stops else None
        if not current_stop:
            from location_aliases import normalize_query_text, fuzzy_find_stop
            norm_msg = normalize_query_text(message)
            fuzzy_hit = fuzzy_find_stop(norm_msg, self.all_stops)
            if fuzzy_hit:
                current_stop = fuzzy_hit
            else:
                cleaned = message.strip()
                if cleaned:
                    current_stop = cleaned
                else:
                    return None

        # Parse previous source/destination
        prev_stops = self.extract_stops(user_msg_before_bot) if user_msg_before_bot else []
        prev_src, prev_dst = self.determine_source_dest(prev_stops, user_msg_before_bot) if user_msg_before_bot else (None, None)

        source = None
        destination = None
        if is_asking_source:
            source = current_stop
            destination = prev_dst or (prev_stops[0] if prev_stops else None)
        elif is_asking_destination:
            destination = current_stop
            source = prev_src or (prev_stops[0] if prev_stops else None)

        if not source or not destination:
            return None

        prev_lower = user_msg_before_bot.lower() if user_msg_before_bot else ""
        params = {"source": source, "destination": destination, "message": f"{user_msg_before_bot} {message}" if user_msg_before_bot else message}

        if any(k in prev_lower for k in ["ola", "uber", "namma yatri", "rapido", "cab", "taxi", "auto"]):
            return "ride_cost", params
        if any(k in prev_lower for k in ["fuel", "petrol", "diesel", "consume", "litres"]):
            vtype = self.extract_vehicle_type(prev_lower) or "car"
            params["vehicle_type"] = vtype
            return "fuel_cost", params
        if any(k in prev_lower for k in ["ac bus", "vajra", "volvo"]):
            return "ac_bus_available", params
        if any(k in prev_lower for k in ["possible ways", "all ways", "all options"]):
            return "possible_ways", params
        budget = self.extract_budget(prev_lower)
        if budget is not None:
            params["budget"] = budget
            return "budget_constrained", params
        vtype = self.extract_vehicle_type(prev_lower)
        if vtype is not None:
            params["vtype"] = vtype
            return "vehicle_vs_transit", params
        if any(k in prev_lower for k in ["cost", "price", "fare", "cheap", "rupee"]):
            return "journey_cost", params
        return "journey_time", params


    def get_simulated_weather(self, time: datetime) -> str:
        """Fetch weather condition (real-time Open-Meteo API, falls back to timeline)."""
        from weather_helper import get_realtime_weather
        return get_realtime_weather(time)

    def extract_stops(self, text: str) -> List[str]:
        """Fuzzy/exact substring stop name extraction."""
        from location_aliases import normalize_query_text, fuzzy_find_stop

        matched = []
        sorted_stops = sorted(self.all_stops, key=len, reverse=True)
        used_indices: List[Tuple[int, int]] = []

        # 1. Exact match on raw input text first to bypass conflicting global aliases
        raw_text_lower = text.lower()
        for stop in sorted_stops:
            stop_lower = stop.lower()
            if len(stop_lower) < 3:
                continue

            start_idx = 0
            while True:
                idx = raw_text_lower.find(stop_lower, start_idx)
                if idx == -1:
                    break

                overlap = False
                for s, e in used_indices:
                    if not (idx + len(stop_lower) <= s or idx >= e):
                        overlap = True
                        break

                if not overlap:
                    is_word = True
                    if len(stop_lower) <= 5:
                        before_char = raw_text_lower[idx - 1] if idx > 0 else ' '
                        after_char = raw_text_lower[idx + len(stop_lower)] if idx + len(stop_lower) < len(raw_text_lower) else ' '
                        if before_char.isalnum() or after_char.isalnum():
                            is_word = False

                    if is_word:
                        matched.append((idx, stop))
                        used_indices.append((idx, idx + len(stop_lower)))
                        break
                start_idx = idx + 1

        # 2. Match on normalized text (aliases/typos) for remaining unmatched stops
        norm_text = normalize_query_text(text)
        norm_text_lower = norm_text.lower()
        norm_used_indices = list(used_indices)

        for stop in sorted_stops:
            stop_lower = stop.lower()
            if len(stop_lower) < 3:
                continue
            if any(m[1] == stop for m in matched):
                continue

            start_idx = 0
            while True:
                idx = norm_text_lower.find(stop_lower, start_idx)
                if idx == -1:
                    break

                overlap = False
                for s, e in norm_used_indices:
                    if not (idx + len(stop_lower) <= s or idx >= e):
                        overlap = True
                        break

                if not overlap:
                    is_word = True
                    if len(stop_lower) <= 5:
                        before_char = norm_text_lower[idx - 1] if idx > 0 else ' '
                        after_char = norm_text_lower[idx + len(stop_lower)] if idx + len(stop_lower) < len(norm_text_lower) else ' '
                        if before_char.isalnum() or after_char.isalnum():
                            is_word = False

                    if is_word:
                        # Append with a high index offset to preserve raw-match sort order,
                        # but still allow sorting normalized matches among themselves.
                        matched.append((idx + len(text), stop))
                        norm_used_indices.append((idx, idx + len(stop_lower)))
                        break
                start_idx = idx + 1

        # 3. Fuzzy fallback pass: catch typos
        words = text.split()
        if words:
            for window in (3, 2, 1):
                for i in range(0, max(0, len(words) - window + 1)):
                    phrase = " ".join(words[i:i + window])
                    phrase_lower = phrase.lower()
                    if len(phrase_lower) < 5:
                        continue
                    idx = raw_text_lower.find(phrase_lower)
                    if idx == -1:
                        continue
                    overlap = any(not (idx + len(phrase_lower) <= s or idx >= e) for s, e in used_indices)
                    if overlap:
                        continue
                    fuzzy_hit = fuzzy_find_stop(phrase, self.all_stops)
                    if fuzzy_hit and not any(m[1] == fuzzy_hit for m in matched):
                        matched.append((idx, fuzzy_hit))
                        used_indices.append((idx, idx + len(phrase_lower)))

        # Sort matched stops by position
        matched.sort(key=lambda x: x[0])
        raw_names = [name for _, name in matched]
        
        # Deduplicate substring matches (e.g., Indiranagar vs Indiranagara)
        unique_names = []
        for name in raw_names:
            if not any(name.lower() in existing.lower() or existing.lower() in name.lower() for existing in unique_names):
                unique_names.append(name)
        return unique_names


    def find_unresolved_location_phrases(self, text: str, matched_stops: List[str]) -> List[str]:
        """Pull out place-name-shaped phrases the user typed that extract_stops()
        could NOT confidently resolve (e.g. a garbled/unknown spelling).

        Used to power a "Did you mean...?" clarification instead of silently
        guessing or letting the model hallucinate a location. Looks specifically
        at phrases following common location prepositions ("from X", "to X",
        "near X", "reach X") since those are the highest-confidence spots a
        rider would name a place.
        """
        from location_aliases import normalize_query_text
        norm_text = normalize_query_text(text)

        already_resolved = " ".join(matched_stops).lower()

        candidates: List[str] = []
        patterns = [
            r'\bfrom\s+([a-zA-Z][a-zA-Z\s]{2,30}?)(?=\s+to\b|[,.?!]|$)',
            r'\bto\s+([a-zA-Z][a-zA-Z\s]{2,30}?)(?=\s+from\b|[,.?!]|$)',
            r'\b(?:near|nearest|nearby|around|close to)\s+([a-zA-Z][a-zA-Z\s]{2,30}?)(?=[,.?!]|$)',
            r'\breach\s+([a-zA-Z][a-zA-Z\s]{2,30}?)(?=[,.?!]|$)',
        ]
        _non_loc_phrases = {
            "roam around", "roam", "hang out", "hangout", "chill", "relax",
            "explore", "visit", "eat", "dine", "dinner", "lunch", "breakfast",
            "go", "home", "my home", "reach home", "start", "work", "office",
            "places", "some places", "good places", "best places",
        }
        for pat in patterns:
            for m in re.finditer(pat, norm_text, flags=re.IGNORECASE):
                phrase = m.group(1).strip()
                # Strip trailing filler words one at a time (e.g. "Koliformgate please")
                words = [w for w in phrase.split() if w]
                while words and words[-1].lower() in _STOPWORDS:
                    words.pop()
                while words and words[0].lower() in _STOPWORDS:
                    words.pop(0)
                phrase = " ".join(words)
                if len(phrase) < 4:
                    continue
                phrase_lower = phrase.lower()
                if phrase_lower in _non_loc_phrases or any(
                    phrase_lower.startswith(v + " ") for v in ("roam", "hang", "chill", "eat", "have", "plan", "suggest", "go")
                ):
                    continue
                poi_words = {
                    "restaurant", "restaurants", "cafe", "cafes", "mall", "malls",
                    "hotel", "hotels", "hospital", "hospitals", "atm", "atms",
                    "petrol", "fuel", "stop", "stops", "station", "stations",
                    "turf", "turfs", "gym", "cinema", "movie", "bowling",
                }
                if any(w in phrase_lower.split() for w in poi_words):
                    continue
                # Already resolved by extract_stops()? skip it -- either by
                # direct substring containment, or because it confidently
                # fuzzy-matches a known stop/POI at the SAME cutoff
                # extract_stops() itself uses (0.82). Only phrases that
                # extract_stops() genuinely could not resolve should reach
                # the "did you mean...?" clarification below.
                from location_aliases import fuzzy_find_stop
                if phrase_lower in already_resolved or any(
                    phrase_lower in s.lower() or s.lower() in phrase_lower for s in matched_stops
                ):
                    continue
                if fuzzy_find_stop(phrase, self.all_stops):
                    continue
                if phrase_lower not in [c.lower() for c in candidates]:
                    candidates.append(phrase)
        return candidates

    def resolve_location_candidates(self, phrase: str, n: int = 3, cutoff: float = 0.5) -> List[str]:
        """Rank plausible location matches for a garbled/unresolved phrase,
        for use in a "Did you mean...?" clarification prompt. Never treat
        this as a confirmed match -- it is suggestions only."""
        from location_aliases import fuzzy_suggest_stops
        return fuzzy_suggest_stops(phrase, self.all_stops, n=n, cutoff=cutoff)

    def determine_source_dest(self, matched_stops: List[str], text: str) -> Tuple[Optional[str], Optional[str]]:
        """Parse source and destination from matching stops based on prepositions."""
        if not matched_stops:
            return None, None

        if len(matched_stops) == 1:
            stop = matched_stops[0]
            stop_idx = text.lower().find(stop.lower())
            before_text = text[:stop_idx].lower()
            if any(k in before_text for k in ["to ", "reach ", "go to ", "dest ", "destination "]):
                return None, stop
            return stop, None

        stop1, stop2 = matched_stops[0], matched_stops[1]
        idx1 = text.lower().find(stop1.lower())
        idx2 = text.lower().find(stop2.lower())

        before1 = text[max(0, idx1 - 10):idx1].lower()
        before2 = text[max(0, idx2 - 10):idx2].lower()

        if "from" in before2:
            # "... to stop1 from stop2"
            return stop2, stop1
        elif "from" in before1:
            # "from stop1 to stop2"
            return stop1, stop2
        elif any(k in before2 for k in ["to", "reach", "destination", "dest"]):
            # "stop1 to stop2"
            return stop1, stop2
        else:
            return stop1, stop2

    def extract_budget(self, text: str) -> Optional[int]:
        """Regex budget amount extractor (e.g. ₹50, rs. 60, under 100)."""
        text_lower = text.lower()

        # 1. hh:mm pm/am boundary checks to avoid matching times as budgets
        # e.g., "4 pm" or "16:00" shouldn't be parsed as ₹4 or ₹1600.

        # Look for patterns like "50 rupees", "50 rs", "50 bucks"
        m1 = re.search(r'\b(\d+)\s*(?:rupees|rs\.?|bucks|inr)\b', text_lower)
        if m1:
            return int(m1.group(1))

        # Look for rs/₹ followed by a number
        m2 = re.search(r'(?:rs\.?|₹|inr)\s*(\d+)\b', text_lower)
        if m2:
            return int(m2.group(1))

        # Look for "I have ₹X" / "I have X rupees" / "with X" patterns
        m1b = re.search(r'\b(?:i have|got|with)\s*(?:rs\.?|₹|inr)?\s*(\d+)\b', text_lower)
        if m1b and any(k in text_lower for k in ["₹", "rs", "rupee", "inr", "budget"]):
            return int(m1b.group(1))

        # Look for "under/below/max/budget" followed by number
        m3 = re.search(r'\b(?:under|below|max|budget|within|only|less than)\s*(?:rs\.?|₹)?\s*(\d+)\b', text_lower)
        if m3:
            return int(m3.group(1))

        # Fallback: if there is a number in the text and currency keywords are present
        if any(k in text_lower for k in ["budget", "rupee", "₹", "rs", "cost", "cheap", "max", "price"]):
            nums = re.findall(r'\b(\d+)\b', text_lower)
            for n_str in nums:
                n = int(n_str)
                # Ignore values likely to be times or stop numbers
                if 15 <= n <= 2000:
                    return n
        return None

    def extract_duration_hours(self, text: str) -> Optional[float]:
        """Extract an available-time budget in hours, e.g. "5 hours", "3 hrs",
        "2.5 hour trip". Used for budget-based attraction planning."""
        text_lower = text.lower()
        m = re.search(r'\b(\d+(?:\.\d+)?)\s*(?:hours|hour|hrs|hr)\b', text_lower)
        if m:
            try:
                return float(m.group(1))
            except ValueError:
                return None
        return None

    def extract_time(self, text: str) -> datetime:
        """Scan text for time indicators (e.g. "4 pm", "16:30"). Defaults to current time."""
        text_lower = text.lower()
        now = datetime.now()

        # 1. hh:mm pm/am or hh:mm
        m1 = re.search(r'\b(\d{1,2}):(\d{2})\s*(pm|am)?\b', text_lower)
        if m1:
            h, m = int(m1.group(1)), int(m1.group(2))
            is_pm = m1.group(3) == "pm"
            is_am = m1.group(3) == "am"
            if is_pm and h < 12:
                h += 12
            elif is_am and h == 12:
                h = 0
            return now.replace(hour=h, minute=m, second=0, microsecond=0)

        # 2. hh pm/am
        m2 = re.search(r'\b(\d{1,2})\s*(pm|am)\b', text_lower)
        if m2:
            h = int(m2.group(1))
            is_pm = m2.group(2) == "pm"
            if is_pm and h < 12:
                h += 12
            elif m2.group(2) == "am" and h == 12:
                h = 0
            return now.replace(hour=h, minute=0, second=0, microsecond=0)

        # 3. "at 4" or "today at 4"
        m3 = re.search(r'\b(?:at|today at|around)\s*(\d{1,2})\b', text_lower)
        if m3:
            h = int(m3.group(1))
            if h <= 12:
                # If current hour is past h, assume PM (e.g. searching at 10 AM for "at 4" refers to 4 PM)
                if h < 7 or (h >= 7 and now.hour > h):
                    h += 12
            if 0 <= h < 24:
                return now.replace(hour=h, minute=0, second=0, microsecond=0)

        return now

    def extract_vehicle_type(self, text: str) -> Optional[str]:
        """Extract personal vehicle type (bike vs car)."""
        text_lower = text.lower()
        if any(k in text_lower for k in ["bike", "motorcycle", "scooter", "two wheeler", "activa", "bullet"]):
            return "bike"
        if any(k in text_lower for k in ["car", "sedan", "suv", "vehicle", "four wheeler", "swift"]):
            return "car"
        return None

    def classify_intent(self, raw_text: str, matched_stops: Optional[List[str]] = None) -> Tuple[str, Dict[str, Any]]:
        """Classify conversational intent and compile parameters."""
        from location_aliases import normalize_query_text

        text = normalize_query_text(raw_text)
        text_lower = text.lower()
        for typo, fix in [
            ("restuarant", "restaurant"),
            ("resturant", "restaurant"),
            ("restraunt", "restaurant"),
            ("restaurent", "restaurant"),
            ("reataurant", "restaurant"),
        ]:
            if typo in text_lower:
                text_lower = text_lower.replace(typo, fix)
                text = re.sub(typo, fix, text, flags=re.IGNORECASE)
        params: Dict[str, Any] = {}

        if matched_stops is None:
            matched_stops = self.extract_stops(text)

        # Resolve source and destination early to distinguish routing requests
        src, dst = self.determine_source_dest(matched_stops, text)

        # Keep original message for general replies
        params["message"] = raw_text

        # 0. Check for greetings
        words = text_lower.split()
        if any(w in words for w in ["hi", "hello", "hey", "namaskara", "namaste", "good morning", "good afternoon", "good evening"]) and len(words) <= 4:
            return "greeting", params

        # 0.0. Check for current location inquiry
        if any(k in text_lower for k in ["current location", "where am i", "where i am", "my location", "current locatoin", "what is my location"]) and not any(
            k in text_lower for k in ["near me", "restaurant", "dinner", "lunch", "eat", "cafe", "hotel", "hospital", "turf", "mall"]
        ):
            params["location"] = "me"
            return "current_location", params

        # 0.0.0. Check for quick follow-up chip actions
        if text_lower in ("fastest route", "fastest", "quickest route") or ("fastest" in text_lower and not (src and dst)):
            params["optimization"] = "fastest"
            params["source"] = src
            params["destination"] = dst
            return "possible_ways", params

        if text_lower in ("cheapest route", "cheapest", "lowest fare") or ("cheapest" in text_lower and not (src and dst)):
            params["optimization"] = "cheapest"
            params["source"] = src
            params["destination"] = dst
            return "possible_ways", params

        if text_lower in ("less walking", "least walking") or ("less walking" in text_lower and not (src and dst)):
            params["optimization"] = "least_walking"
            params["source"] = src
            params["destination"] = dst
            return "possible_ways", params

        if any(k in text_lower for k in ["compare with cab", "compare cab", "cab compare"]):
            params["source"] = src
            params["destination"] = dst
            return "ride_cost", params

        if any(k in text_lower for k in ["next bus timing", "bus timing", "bus timings", "next bus"]):
            params["source"] = src
            params["destination"] = dst
            return "bus_schedule_query", params

        # 0. Check for multi-stop journey or itinerary planner FIRST (before single-POI detail!)
        has_itinerary_cue = any(k in text_lower for k in [
            "plan a trip", "trip plan", "give me a trip plan", "day trip", "day plan",
            "one-day", "one day", "itinerary", "visit 3", "visit 4", "visit 5",
            "visit several", "places to cover", "reach home",
        ])
        if (len(matched_stops) >= 3 and not any(k in text_lower for k in ["bus ", "route ", "timetable", "schedule"])) or has_itinerary_cue:
            # Build ordered, deduplicated waypoint list keeping more specific names (e.g. Lalbagh Botanical Garden)
            raw_wps: List[str] = []
            for s in matched_stops:
                if s not in raw_wps:
                    raw_wps.append(s)
            for poi in self.poi_names:
                if poi.lower() in text_lower and poi not in raw_wps:
                    raw_wps.append(poi)
            # Remove shorter substring duplicates if a longer canonical name exists
            wps: List[str] = []
            for w in raw_wps:
                wl = w.lower()
                if any(wl != o.lower() and wl in o.lower() for o in raw_wps):
                    continue
                wps.append(w)

            if not wps:
                wps = ["Lalbagh Botanical Garden", "Vidhana Soudha", "Hebbal"]

            # Detect whether user said "from my home" / "from home" without giving an actual home stop
            mentions_home = any(k in text_lower for k in ["from my home", "from home", "at my home", "my home", "my house", "reach home"])
            explicit_from_match = re.search(
                r'\bfrom\s+([a-zA-Z][a-zA-Z\s]{2,35}?)(?=\s+(?:starting|at|around|morning|afternoon|evening|in|to)\b|[,.?!]|$)',
                text_lower,
            )
            explicit_src = None
            if explicit_from_match:
                cand_from = explicit_from_match.group(1).strip()
                if cand_from not in ("home", "my home", "my house", "here", "my location"):
                    for s in wps:
                        if cand_from in s.lower() or s.lower() in cand_from:
                            explicit_src = s
                            break
                    if not explicit_src and len(cand_from) >= 3:
                        s_hits = self.extract_stops(cand_from)
                        if s_hits:
                            explicit_src = s_hits[0]

            # Detect time-of-day hints per waypoint (e.g., "evening i have to go to hebbal")
            time_prefs: Dict[str, str] = {}
            for w in wps:
                wl = w.lower()
                idx_w = text_lower.find(wl)
                if idx_w == -1:
                    first_tok = wl.split()[0]
                    idx_w = text_lower.find(first_tok)
                if idx_w != -1:
                    window = text_lower[max(0, idx_w - 40):min(len(text_lower), idx_w + 30)]
                    if "evening" in window or "night" in window:
                        time_prefs[w] = "evening"
                    elif "afternoon" in window:
                        time_prefs[w] = "afternoon"
                    elif "morning" in window:
                        time_prefs[w] = "morning"

            params["waypoints"] = wps
            params["time_preferences"] = time_prefs
            params["return_home"] = any(k in text_lower for k in ["reach home", "back home", "return home", "home by"])
            params["mentions_home"] = mentions_home
            if explicit_src:
                params["source"] = explicit_src
                params["needs_home_origin"] = False
                params["waypoints"] = [explicit_src] + [w for w in wps if w != explicit_src]
            elif not mentions_home and not has_itinerary_cue and wps:
                params["source"] = wps[0]
                params["needs_home_origin"] = False
            else:
                params["source"] = None
                params["needs_home_origin"] = True
            params["destination"] = wps[-1]

            # Extract start time carefully (supports "morning around 8", "start at 8", "8am")
            start_match = re.search(
                r'\b(?:start(?:\s+from\s+(?:my\s+)?home)?(?:\s+morning)?(?:\s+(?:at|around))?|morning(?:\s+around)?|starts?\s+at|from)\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\b',
                text_lower,
            )
            if start_match:
                raw_t = start_match.group(1).strip()
                if "morning" in start_match.group(0) and "am" not in raw_t and "pm" not in raw_t:
                    raw_t = f"{raw_t} am"
                try:
                    params["start_time"] = self.extract_time(raw_t)
                except Exception:
                    pass
            else:
                first_time_match = re.search(r'\b(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b', text_lower)
                if first_time_match:
                    try:
                        params["start_time"] = self.extract_time(first_time_match.group(1))
                    except Exception:
                        pass

            # Extract end time range carefully (supports "reach home by 8", "by 8pm", "until 8 pm")
            end_time_match = re.search(
                r'\b(?:reach\s+home\s+by|back\s+(?:home\s+)?by|return\s+by|home\s+by|until|till|before|by|ends?\s+at|to)\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\b',
                text_lower,
            )
            if end_time_match:
                raw_e = end_time_match.group(1).strip()
                if "am" not in raw_e and "pm" not in raw_e:
                    try:
                        num_h = int(raw_e.split(":")[0])
                        st_dt = params.get("start_time")
                        # If morning start is <= 12 and return/by hour is <= 11, treat as evening PM (e.g. reach home by 8 = 8 PM)
                        if (st_dt and st_dt.hour <= 12 and num_h <= 11) or ("evening" in text_lower) or ("night" in text_lower) or ("reach home" in text_lower and num_h <= 11):
                            raw_e = f"{raw_e} pm"
                    except Exception:
                        pass
                try:
                    params["end_time"] = self.extract_time(raw_e)
                except Exception:
                    pass

            return "multi_stop_itinerary", params

        # 0.0.0.0. "I am bored / places to roam around / hangout spots"
        is_bored_or_roam = any(k in text_lower for k in [
            "i am bored", "i'm bored", "feeling bored", "bored", "roam around",
            "places to roam", "where to roam", "hangout", "hang out", "things to do",
            "weekend places", "places to chill", "chill out", "suggest some places", "suggest me some places",
        ]) and not matched_stops
        if is_bored_or_roam:
            loc = matched_stops[0] if matched_stops else "Bengaluru"
            params["location"] = loc
            params["explore_mode"] = "bored_roam"
            return "explore_places", params

        # 0.0.0.1. Check for specific attraction inquiry (e.g. "is bannerughatta national park open now?", "lalbagh timings")
        from poi_data import get_poi, get_attractions
        for att in get_attractions():
            att_name = att["name"].lower()
            aliases = [a.lower() for a in att.get("aliases", [])]
            if att_name in text_lower or any(a in text_lower for a in aliases):
                has_route_pattern = (
                    ("from" in text_lower and "to" in text_lower)
                    or (" to " in text_lower)
                    or ("reach" in text_lower)
                    or ("route" in text_lower)
                    or ("how to" in text_lower)
                    or bool(src and dst)
                    or (len(matched_stops) >= 2)
                )
                is_attraction_specific = any(k in text_lower for k in ["open", "timing", "hours", "fee", "entry", "ticket", "safari", "zoo", "visit", "closed", "closing"])
                if not has_route_pattern or is_attraction_specific:
                    params["poi"] = att
                    params["location"] = att["name"]
                    return "poi_detail", params

        # Declare standard POI categories mapping
        poi_keywords = {
            "restaurant": ["restaurant", "food", "eat", "dining", "diner", "meals", "fast food", "vegetarian restaurant", "restaurants", "eateries", "eatery", "biryani", "dosa", "tiffin", "dinner", "lunch", "breakfast", "supper", "brunch", "darshini", "thindi"],
            "cafe": ["cafe", "coffee", "tea", "starbucks", "cafes", "bakery"],
            "turf": ["turf", "turfs", "football turf", "box cricket", "cricket ground", "badminton", "sports arena", "play arena"],
            "entertainment": ["bowling", "arcade", "cinema", "movie", "movies", "theatre", "theater", "gaming", "pub", "brewery"],
            "gym": ["gym", "fitness"],
            "hotel": ["hotel", "stay", "lodging", "inn", "hostel", "pg", "hotels", "resort", "resorts", "room", "rooms"],
            "hospital": ["hospital", "clinic", "medical", "doctor", "pharmacy", "chemist", "hospitals"],
            "mall": ["mall", "shopping", "store", "shop", "supermarket", "malls"],
            "atm": ["atm", "cash", "bank", "atms"],
            "petrol_pump": ["petrol", "fuel", "diesel", "cng", "gas station", "petrol pump", "petrol pumps"],
            "bus_stop": ["bus stop", "bus stand", "bus depot", "bus stops"],
            "metro_station": ["metro station", "metro stations"],
            "attraction": ["tourist", "attraction", "sightseeing", "places to visit", "park", "museum", "temple", "church", "monument", "palace", "attractions", "tourist spot", "tourist spots", "tourist place", "tourist places", "places to see"]
        }

        # 0.0.1. Check for bus route schedule timetable queries
        route_match = re.search(r'\b(?:route\s+)?(\d{3}[a-zA-Z]?)\b', text_lower)
        is_timetable_query = any(k in text_lower for k in ["timetable", "schedule", "timings", "timing", "stops on", "route stops"])
        
        # Prevent numbers that represent budgets, places, hours etc. from being matched as route numbers
        if route_match:
            val = route_match.group(1)
            val_idx = text_lower.find(val)
            before = text_lower[max(0, val_idx - 10):val_idx].strip()
            after = text_lower[val_idx + len(val):min(len(text_lower), val_idx + len(val) + 15)].strip()
            is_budget_or_count = (
                any(k in before for k in ["₹", "rs", "rupees", "budget", "under", "inr"]) or
                any(k in after for k in ["rupees", "rs", "inr", "places", "stops", "attractions", "hours", "hrs", "people"])
            )
            if is_budget_or_count:
                route_match = None

        is_bus_list_query = any(k in text_lower for k in [
            "direct bus", "direct buses", "which bus", "which buses", "buses from", "buses between",
            "bus from", "bus routes", "bus numbers", "bus number", "available buses", "list of buses"
        ])

        if any(k in text_lower for k in ["ac bus", "ac buses", "vajra", "volvo", "vayu vajra", "air-conditioned bus", "air conditioned bus"]) and not is_timetable_query:
            src_test, dst_test = self.determine_source_dest(matched_stops, text)
            params["source"] = src_test
            params["destination"] = dst_test
            return "ac_bus_available", params

        if route_match or (is_timetable_query and any(k in text_lower for k in ["bus", "bmtc"])) or is_bus_list_query:
            if route_match:
                params["route_number"] = route_match.group(1).upper()
            src_test, dst_test = self.determine_source_dest(matched_stops, text)
            params["source"] = src_test
            params["destination"] = dst_test
            return "bus_schedule_query", params

        # 0.0.2. Check for multimodal Bus+Metro combination route query
        if any(k in text_lower for k in ["multimodal", "combo", "combined", "bus and metro", "bus + metro", "transit combination"]):
            src_test, dst_test = self.determine_source_dest(matched_stops, text)
            params["source"] = src_test
            params["destination"] = dst_test
            return "multimodal_journey", params

        # 0.1. Check for nearby POIs/places/restaurants on word boundaries
        is_nearby_request = False
        detected_category = None
        for cat, keywords in poi_keywords.items():
            for k in keywords:
                if re.search(r'\b' + re.escape(k) + r'\b', text_lower):
                    is_nearby_request = True
                    detected_category = cat
                    break
            if is_nearby_request:
                break

        # Also check general words like "nearby", "near me", "explore near" on word boundaries
        if not is_nearby_request:
            for k in ["nearby", "near me", "places near", "explore near", "explore nearby"]:
                if re.search(r'\b' + re.escape(k) + r'\b', text_lower):
                    is_nearby_request = True
                    detected_category = "attraction"
                    break

        if is_nearby_request and detected_category in ("bus_stop", "metro_station") and any(k in text_lower for k in ["nearest", "closest"]):
            is_nearby_request = False

        if is_nearby_request and src and dst:
            is_nearby_request = False

        if is_nearby_request:
            # Check if user query mentions "me" or "near me" or "my location"
            is_near_me = any(k in text_lower for k in ["near me", "my location", "close to me"])
            
            # If not near me, look for matched stops
            loc = None
            if not is_near_me:
                loc = matched_stops[0] if matched_stops else None
                if not loc:
                    unresolved = self.find_unresolved_location_phrases(text, matched_stops)
                    if unresolved:
                        loc = unresolved[0]
            else:
                loc = "me"

            if not loc:
                loc = "me"
                
            if loc:
                params["location"] = loc
                params["poi_type"] = detected_category
                params["explore_category"] = detected_category
                src_test, dst_test = self.determine_source_dest(matched_stops, text)
                if src_test: params["source"] = src_test
                if dst_test: params["destination"] = dst_test
                return "nearby_pois", params

        # Determine source and destination first to see if we have a complete route request
        src, dst = self.determine_source_dest(matched_stops, text)

        # 0. Location disambiguation gate -- only run if we do not have a complete route request
        has_travel_cue = any(k in text_lower for k in [
            "from ", "to ", "near ", "nearest", "nearby", "reach ", "how do i get",
            "how to go", "route to", "way to",
        ])
        if not (src and dst) and has_travel_cue:
            unresolved = self.find_unresolved_location_phrases(text, matched_stops)
            for phrase in unresolved:
                suggestions = self.resolve_location_candidates(phrase)
                if suggestions:
                    params["unresolved_phrase"] = phrase
                    params["suggestions"] = suggestions
                    return "clarify_location", params

        # 0.4. Traffic Query Check
        if any(k in text_lower for k in ["traffic", "congestion", "traffic jam", "traffic status", "how is traffic", "road condition", "road conditions", "drive time"]):
            if src and dst:
                params["source"] = src
                params["destination"] = dst
            elif matched_stops:
                src_test, dst_test = self.determine_source_dest(matched_stops, text)
                params["source"] = src_test or matched_stops[0]
                if dst_test:
                    params["destination"] = dst_test
            return "traffic_query", params

        # 0.45. Weather Query Check
        if any(k in text_lower for k in ["will it rain", "rain today", "raining", "rain forecast", "weather today", "weather at", "weather forecast", "how is the weather"]):
            time_match = re.search(r'\b(?:at\s+)?(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\b', text_lower)
            if time_match:
                try:
                    params["time"] = self.extract_time(time_match.group(1))
                except Exception:
                    pass
            return "weather_query", params

        # 0.5. Ride Cost & Fuel Cost Check
        if any(k in text_lower for k in ["ola", "uber", "namma yatri", "rapido", "cab", "taxi", "auto", "ride cost", "cab cost", "auto fare"]):
            if src and dst:
                params["source"] = src
                params["destination"] = dst
                return "ride_cost", params
            else:
                params["source"] = src
                params["destination"] = dst
                return "clarification", params

        if any(k in text_lower for k in ["fuel", "petrol", "diesel", "consume", "litres", "mileage", "fuel cost"]):
            params["vehicle_type"] = self.extract_vehicle_type(text_lower) or "car"
            if src and dst:
                params["source"] = src
                params["destination"] = dst
                return "fuel_cost", params
            else:
                params["source"] = src
                params["destination"] = dst
                return "clarification", params

        # 1. AC Bus Check
        if any(k in text_lower for k in ["ac bus", "ac buses", "vajra", "volvo", "ac available"]):
            if src and dst:
                params["source"] = src
                params["destination"] = dst
                return "ac_bus_available", params
            else:
                params["source"] = src
                params["destination"] = dst
                return "clarification", params

        # 2. Possible Ways Check
        if any(k in text_lower for k in ["possible ways", "all ways", "different ways", "all options", "routes to"]):
            if src and dst:
                params["source"] = src
                params["destination"] = dst
                return "possible_ways", params
            else:
                params["source"] = src
                params["destination"] = dst
                return "clarification", params

        # 3. Nearest Stop Check
        if any(k in text_lower for k in ["nearest", "closest", "nearby", "close to"]):
            params["location"] = matched_stops[0] if matched_stops else "me"
            return "nearest_stops", params

        # 4. Budget Constraint / Budget Exploration
        budget = self.extract_budget(text)
        if budget is not None:
            params["budget"] = budget
            params["source"] = src
            params["destination"] = dst
            params["available_hours"] = self.extract_duration_hours(text)
            if dst:
                return "budget_constrained", params
            else:
                return "budget_explore", params

        # 5. Vehicle vs Transit
        vtype = self.extract_vehicle_type(text)
        if vtype is not None:
            params["vtype"] = vtype
            params["destination"] = dst or (matched_stops[0] if matched_stops else None)
            return "vehicle_vs_transit", params

        # 6. Weather Forecast
        if any(k in text_lower for k in ["weather", "rain", "shower", "storm", "flood", "precipitation", "drizzle", "clear"]):
            params["time"] = self.extract_time(text)
            return "weather_query", params

        # 7. Journey Time vs Cost
        is_route_request = any(k in text_lower for k in [
            "go to", "reach", "travel to", "how to go", "how can i get", "route to", "way to", "directions to",
            "how to travel", "how to reach", "get to", "timing from", "route from", "how do i get"
        ])
        if len(matched_stops) >= 1 or is_route_request:
            params["source"] = src
            params["destination"] = dst

            if not src or not dst:
                return "clarification", params

            # If they also ask to explore nearby
            for cat, keywords in poi_keywords.items():
                if any(k in text_lower for k in keywords):
                    params["explore_category"] = cat
                    params["poi_type"] = cat
                    break

            if any(k in text_lower for k in ["cost", "price", "fare", "cheap", "expensive", "rupee", "charge", "much"]):
                return "journey_cost", params
            else:
                return "journey_time", params

        # 8. General conversational fallback
        return "general", params


    def format_response(self, intent: str, params: Dict[str, Any], data: Dict[str, Any]) -> str:
        """Construct conversational replies based on solver output data."""
        if intent == "greeting":
            return (
                "Namaskara! 🙏 I am your Bengaluru Intelligent Transport & Travel Assistant.\n\n"
                "I can help you navigate the city and plan your journey:\n"
                "• 🚌 **BMTC Bus**: Routes, schedules, timings, fares, and AC Vajra\n"
                "• 🚇 **Namma Metro**: Purple, Green, Yellow & Pink lines, interchanges\n"
                "• 🚕 **Cab & Auto Prices**: Instant price comparison across Ola, Uber, Rapido, and Namma Yatri\n"
                "• 🍽️ **Nearest Restaurants**: Famous South Indian breakfast spots, cafes, and biryani\n"
                "• 🏨 **Hotels & Stays**: Budget to luxury hotels across Bengaluru\n"
                "• 🏛️ **Tourist Places**: Bannerghatta National Park, Lalbagh, Palace & more with entry fees and open timings\n\n"
                "Where are you traveling or what would you like to explore today?"
            )

        if intent == "current_location":
            loc_info = data.get("location_info", {})
            if loc_info.get("detected"):
                lat, lng = loc_info.get("lat"), loc_info.get("lng")
                area = loc_info.get("area", "Bengaluru")
                nearest_bmtc = loc_info.get("nearest_bmtc", "Majestic")
                bmtc_dist = loc_info.get("bmtc_dist_m", 300)
                nearest_metro = loc_info.get("nearest_metro")
                metro_dist = loc_info.get("metro_dist_m")
                
                reply = f"📍 **Your Current Location**:\n"
                reply += f"You are currently near **{area}** (GPS: `{lat:.4f}, {lng:.4f}`).\n\n"
                reply += f"• 🚌 Nearest BMTC Bus Stop: **{nearest_bmtc}** (~{bmtc_dist}m)\n"
                if nearest_metro:
                    reply += f"• 🚇 Nearest Metro Station: **{nearest_metro}** (~{metro_dist}m)\n"
                reply += "\nWhere would you like to travel from here? (e.g. 'How to reach Majestic', 'Nearest restaurants')"
                return reply
            else:
                return (
                    "📍 I don't have your GPS coordinates yet. Please allow location permissions in your browser or app, "
                    "or tell me which area or bus stop you are currently at (e.g. 'I am at Hosa Road')!"
                )

        if intent == "poi_detail":
            poi = data.get("poi") or params.get("poi")
            if poi:
                name = poi.get("name")
                open_hours = poi.get("open_hours", "Open daily")
                closed_on = poi.get("closed_on", "None")
                entry_fee = poi.get("entry_fee_inr", 0)
                safari_fee = poi.get("safari_fee_inr")
                status = data.get("status", "OPEN NOW")
                status_emoji = "🟢" if "OPEN" in status.upper() else "🔴"
                
                reply = f"🏛️ **{name}**\n\n"
                reply += f"{status_emoji} **Current Status**: **{status}**\n"
                reply += f"• ⏰ **Timings**: {open_hours}\n"
                reply += f"• 📅 **Closed on**: {closed_on}\n"
                if safari_fee:
                    reply += f"• 🎟️ **Entry Fee**: ₹{entry_fee} (Zoo) / ₹{safari_fee} (Safari + Zoo)\n"
                else:
                    reply += f"• 🎟️ **Entry Fee**: {'Free Entry' if entry_fee == 0 else f'₹{entry_fee}'}\n"
                
                bus_routes = data.get("bus_routes")
                if bus_routes:
                    reply += f"• 🚌 **How to reach via BMTC**: Direct buses **{', '.join(bus_routes)}** from Majestic/KBS.\n"
                reply += f"\nWould you like me to show transit routes and cab fares to {name}?"
                return reply

        if intent == "explore_places":
            from poi_data import get_attractions
            places = data.get("places") or get_attractions()[:6]
            loc = params.get("location") or "Bengaluru"
            reply = f"### ✨ **Places to Roam & Hang Out Around {loc}**\n\n"
            for att in places[:6]:
                name = att.get("name", "")
                hours = att.get("open_hours", "Open daily")
                closed = att.get("closed_on", "None")
                fee = att.get("entry_fee_inr", 0)
                fee_str = f"₹{fee}" if fee else "Free entry"
                reply += f"• 🏛️ **{name}** — *{hours}* | {fee_str}\n"
                if closed and "none" not in str(closed).lower():
                    reply += f"  *(Closed: {closed})*\n"
            reply += "\n💡 Ask me *" + "\"How to reach Lalbagh from my area\"" + "* or share a destination for live BMTC/Metro routes & cab fares!"
            return reply

        if intent == "nearby_pois":
            loc = params.get("location") or "your location"
            poi_type = params.get("poi_type") or params.get("explore_category") or "places"
            places = data.get("places", [])
            if not places:
                if data.get("honest_note"):
                    return data["honest_note"]
                return f"I couldn't verify nearby {poi_type.replace('_', ' ')}s close to **{loc}** right now. Try specifying a Bengaluru hub like Indiranagar, Koramangala, Electronic City, or Silk Board when online for live listings!"
            
            type_title = poi_type.replace('_', ' ').capitalize() + "s"
            if poi_type == "restaurant": type_title = "Restaurants & Eateries"
            elif poi_type == "hotel": type_title = "Hotels & Stays"
            elif poi_type == "attraction": type_title = "Tourist Spots & Attractions"
            elif poi_type == "cafe": type_title = "Cafes & Coffee Spots"

            reply = f"Here are recommended **{type_title}** near **{loc}**:\n\n"
            cat_emoji = {"restaurant": "🍽️", "cafe": "☕", "hotel": "🏨", "attraction": "🏛️", "hospital": "🏥", "mall": "🛍️"}.get(poi_type, "📍")
            
            for p in places[:5]:
                name = p.get("name", "")
                dist = p.get("distance_km") or p.get("distance", "")
                dist_str = f"~{dist} km" if dist else ""
                rating = f"⭐ {p['rating']}" if p.get("rating") else ""
                addr = p.get("address", "")
                specialty = p.get("specialty") or p.get("cuisine")
                price = p.get("price_range")
                
                line = f"• {cat_emoji} **{name}**"
                details = [d for d in [dist_str, rating, price] if d]
                if details:
                    line += f" ({', '.join(details)})"
                reply += line + "\n"
                if addr:
                    reply += f"   📍 {addr}\n"
                if specialty:
                    reply += f"   ✨ Known for: {specialty}\n"
            
            reply += "\nYou can tap any place in the cards below to view transit options and directions!"
            return reply

        if intent in ("journey_time", "journey_cost", "possible_ways") and "options" in data and data["options"]:
            src = params.get("source") or "Origin"
            dst = params.get("destination") or "Destination"
            stops = params.get("stops")
            
            journey_str = f"from **{src}** to **{dst}**"
            if stops and len(stops) >= 3:
                journey_str = " → ".join(f"**{s}**" for s in stops)
                
            reply = f"Here is the transit and route breakdown for your journey {journey_str}:\n\n"
            
            for opt in data["options"]:
                m = opt.get("mode")
                t = opt.get("time")
                c = opt.get("cost")
                if m == "bmtc":
                    bn = opt.get("bus_number") or opt.get("route") or "BMTC Bus"
                    reply += f"• 🚌 **BMTC Bus** (Route {bn}): ~{t} mins · ₹{c}\n"
                elif m == "metro":
                    reply += f"• 🚇 **Namma Metro**: ~{t} mins · ₹{c}\n"
                elif m == "cab":
                    c_max = opt.get("cost_max")
                    fare_str = f"₹{c}–₹{c_max}" if c_max and c_max > c else f"₹{c}"
                    reply += f"• 🚖 **Cab / Auto**: ~{t} mins · {fare_str}\n"
                elif m == "car":
                    reply += f"• 🚗 **Personal Vehicle**: ~{t} mins · ₹{c} fuel\n"
                elif m == "multimodal":
                    reply += f"• 🔀 **Multimodal (Combo)**: ~{t} mins · ₹{c}\n"
            
            best = data.get("best_overall")
            if best and isinstance(best, dict):
                mode_label = MODE_LABELS.get(best.get("mode"), best.get("mode", ""))
                reply += f"\n⭐ **Recommendation**: {best.get('note', f'Taking {mode_label} is the best option for this trip.')}\n"
            
            return reply

        if intent == "legacy_itinerary" and "legs" in data:
            legs = data["legs"]
            reply = f"Here are the possible ways to travel your multi-stop itinerary:\n\n"
            
            total_bmtc_cost, total_bmtc_time = 0, 0
            total_metro_cost, total_metro_time = 0, 0
            total_cab_cost, total_cab_time = 0, 0
            total_car_cost, total_car_time = 0, 0
            
            all_bmtc_avail, all_metro_avail = True, True
            
            for idx, leg in enumerate(legs):
                l_src = leg["source"]
                l_dst = leg["destination"]
                reply += f"🛣️ **Leg {idx+1}: {l_src} to {l_dst}**\n"
                
                b_avail = leg["bmtc"].get("available", False)
                m_avail = leg["metro"].get("available", False)
                
                if b_avail:
                    reply += f"• 🚌 BMTC Bus: ~{leg['bmtc'].get('time')} mins, ₹{leg['bmtc'].get('cost')}\n"
                    total_bmtc_cost += leg["bmtc"].get("cost", 0)
                    total_bmtc_time += leg["bmtc"].get("time", 0)
                else:
                    all_bmtc_avail = False
                    reply += "• 🚌 BMTC Bus: Not available\n"
                    
                if m_avail:
                    reply += f"• 🚇 Namma Metro: ~{leg['metro'].get('time')} mins, ₹{leg['metro'].get('cost')}\n"
                    total_metro_cost += leg["metro"].get("cost", 0)
                    total_metro_time += leg["metro"].get("time", 0)
                else:
                    all_metro_avail = False
                    reply += "• 🚇 Namma Metro: Not available\n"
                    
                cab = leg["cab"]
                if cab.get("available"):
                    reply += f"• 🚖 Cab/Auto: ~{cab.get('time')} mins, ₹{cab.get('cost')}\n"
                    total_cab_cost += cab.get("cost", 0)
                    total_cab_time += cab.get("time", 0)
                    
                car = leg["car"]
                if car.get("available"):
                    reply += f"• 🚗 Personal Vehicle: ~{car.get('time')} mins, ₹{car.get('cost')}\n"
                    total_car_cost += car.get("cost", 0)
                    total_car_time += car.get("time", 0)
                    
                reply += "\n"
                
            reply += "📊 **Itinerary Totals:**\n"
            if all_bmtc_avail:
                reply += f"• 🚌 BMTC Bus: ~{total_bmtc_time} mins, ₹{total_bmtc_cost}\n"
            if all_metro_avail:
                reply += f"• 🚇 Namma Metro: ~{total_metro_time} mins, ₹{total_metro_cost}\n"
            reply += f"• 🚖 Cab/Auto: ~{total_cab_time} mins, ₹{total_cab_cost}\n"
            reply += f"• 🚗 Personal Vehicle: ~{total_car_time} mins, ₹{total_car_cost}\n"
            
            best_mode = "Personal Vehicle"
            best_time = total_car_time
            best_cost = total_car_cost
            if all_metro_avail and total_metro_time < total_car_time + 30:
                best_mode = "Namma Metro"
                best_time = total_metro_time
                best_cost = total_metro_cost
            elif all_bmtc_avail and total_bmtc_cost < total_car_cost / 3:
                best_mode = "BMTC Bus"
                best_time = total_bmtc_time
                best_cost = total_bmtc_cost
                
            reply += f"\n⭐ **Recommended Strategy:** Taking **{best_mode}** for the entire journey offers the best overall experience."
            return reply

        if intent == "clarification":
            cq = params.get("clarification_question")
            if cq:
                return cq
            src = params.get("source")
            dst = params.get("destination")
            if not dst:
                return "Where do you want to go? Please specify your destination."
            elif not src:
                return "Where are you starting your journey from? Please specify your starting location."
            return "Where would you like to travel from and to?"

        elif intent == "weather_query":
            weather = data.get("weather", "clear")
            t_val = params.get("time")
            if not isinstance(t_val, datetime):
                t_val = datetime.now()
            time_str = t_val.strftime("%I:%M %p")

            if "heavy rain" in weather or "storm" in weather:
                return (
                    f"Yes, heavy rain is forecast at {time_str} today. Road speeds will drop by 35%. "
                    "I recommend taking the Metro rather than a cab or bus to avoid traffic gridlock."
                )
            elif "light rain" in weather or "drizzle" in weather:
                return (
                    f"Light rain is forecast at {time_str}. Road speeds might be slightly slower. "
                    "A direct Metro or AC Vajra Bus would be comfortable options."
                )
            else:
                return f"The weather is forecast to be clear at {time_str}. All modes are operating normally."

        elif intent == "traffic_query":
            src = params.get("source")
            dst = params.get("destination")
            level = data.get("congestion_level", "moderate")
            drive_time = data.get("drive_time_min")
            transit_time = data.get("transit_time")
            dist = data.get("distance_km")

            level_str = "🔴 Heavy Traffic" if level == "heavy" else "🟡 Moderate Traffic" if level == "moderate" else "🟢 Traffic Clear"
            if src and dst:
                reply = f"Traffic status between **{src}** and **{dst}**:\n\n"
                reply += f"• **Conditions**: {level_str}\n"
                if drive_time:
                    reply += f"• 🚗 **Drive Time**: ~{drive_time} mins"
                    if dist:
                        reply += f" ({dist} km)\n"
                    else:
                        reply += "\n"
                if transit_time:
                    reply += f"• 🚌 **Transit Time**: ~{transit_time} mins\n"
                if level == "heavy":
                    reply += "\n⚠️ High congestion detected on this corridor. Expect delays during peak hours."
                else:
                    reply += "\nRoad speeds are currently moving smoothly."
                return reply
            else:
                return f"Current Bengaluru traffic status is **{level_str}**. Roads are moving normally with typical corridor delays."

        elif intent == "clarify_location":
            phrase = params.get("unresolved_phrase", "that place")
            suggestions = params.get("suggestions", [])
            if not suggestions:
                return f"I couldn't find \"{phrase}\" in Bengaluru. Could you double-check the spelling or try a nearby landmark?"
            if len(suggestions) == 1:
                return f"I couldn't find \"{phrase}\" exactly -- did you mean **{suggestions[0]}**?"
            options = ", ".join(f"**{s}**" for s in suggestions[:-1]) + f" or **{suggestions[-1]}**"
            return f"I couldn't find \"{phrase}\" exactly -- did you mean {options}?"

        elif intent in ("journey_time", "journey_cost", "possible_ways"):
            src, dst = params.get("source"), params.get("destination")
            options = data.get("options", [])
            
            if not options:
                return f"Sorry, I couldn't find a route from {src} to {dst}."

            cheapest_opt = min(options, key=lambda x: x["cost"]) if options else None
            fastest_opt = min(options, key=lambda x: x["time"]) if options else None
            best_overall = data.get("best_overall")

            reply = f"### 🚗 Journey Options\n\n"
            
            if best_overall and isinstance(best_overall, dict):
                b_mode = best_overall.get("mode")
                b_label = MODE_LABELS.get(b_mode, b_mode)
                b_time = best_overall.get("time")
                b_cost = best_overall.get("cost")
                reply += f"**🥇 Best Overall**\n• Transport: {b_label}\n• Est. Time: {b_time} min\n• Est. Cost: ₹{b_cost}\n\n"

            if cheapest_opt:
                c_mode = cheapest_opt.get("mode")
                c_label = MODE_LABELS.get(c_mode, c_mode)
                reply += f"**💰 Cheapest**\n• Transport: {c_label}\n• Est. Cost: ₹{cheapest_opt.get('cost')}\n• Est. Time: {cheapest_opt.get('time')} min\n\n"

            if fastest_opt:
                f_mode = fastest_opt.get("mode")
                f_label = MODE_LABELS.get(f_mode, f_mode)
                reply += f"**⚡ Fastest**\n• Transport: {f_label}\n• Est. Time: {fastest_opt.get('time')} min\n• Est. Cost: ₹{fastest_opt.get('cost')}\n\n"

            # Filter out Best, Cheapest, and Fastest from Other Options if they are already highlighted
            other_opts = []
            highlighted_modes = set()
            if best_overall:
                highlighted_modes.add(best_overall.get("mode"))
            if cheapest_opt:
                highlighted_modes.add(cheapest_opt.get("mode"))
            if fastest_opt:
                highlighted_modes.add(fastest_opt.get("mode"))

            for opt in options:
                m = opt.get("mode")
                if m not in highlighted_modes:
                    other_opts.append(opt)

            opts_to_show = other_opts if other_opts else options
            
            if opts_to_show:
                reply += "**Other Options**\n"
                for opt in opts_to_show:
                    m = opt.get("mode")
                    m_label = MODE_LABELS.get(m, m)
                    t = opt.get("time")
                    c = opt.get("cost")
                    emoji = "🚇" if m == "metro" else "🚌" if m == "bmtc" else "🔀" if m == "multimodal" else "🚗" if m == "car" else "🛵" if m == "bike" else "🚖"
                    reply += f"• {emoji} {m_label}: ~{t} mins, ₹{c}\n"

            if best_overall and best_overall.get("note"):
                reply += f"\n**Recommendation:** {best_overall['note']}"
            return reply

        elif intent == "ride_cost":
            src, dst = params.get("source"), params.get("destination")
            providers = data.get("providers", {})
            dist_km = data.get("distance_km")
            duration_min = data.get("duration_min")
            
            if not providers:
                return f"Sorry, I couldn't calculate ride fares from {src} to {dst}."
                
            reply = f"Here is a cab cost comparison from {src} to {dst}:\n\n"
            for pkey, label, emoji in [("namma_yatri", "Namma Yatri", "🛺"), ("ola", "Ola", "🚕"), ("uber", "Uber", "🚙"), ("rapido", "Rapido", "🏍️")]:
                if pkey in providers and providers[pkey]:
                    fares = providers[pkey]
                    fare_min = fares[0].get("fare_min")
                    fare_max = fares[0].get("fare_max")
                    vname = fares[0].get("vehicle", "Cab")
                    reply += f"• {emoji} **{label}** ({vname}): ₹{fare_min} – ₹{fare_max}\n"
                    
            if dist_km and duration_min:
                reply += f"\nDistance: ~{dist_km:.1f} km | Est. drive time: ~{int(duration_min)} mins."
            return reply

        elif intent == "fuel_cost":
            src, dst = params.get("source"), params.get("destination")
            vtype = data.get("vehicle_type", "car")
            cost = data.get("fuel_cost")
            litres = data.get("fuel_litres")
            dist = data.get("distance_km")
            duration = data.get("duration_min")
            
            if cost is None:
                return f"Sorry, I couldn't calculate the fuel cost from {src} to {dst}."
                
            reply = (
                f"For a private vehicle ({vtype}) trip from {src} to {dst}:\n\n"
                f"• ⛽ **Estimated Fuel Cost**: ₹{cost:.1f}\n"
                f"• 🔋 **Fuel Consumption**: ~{litres:.2f} Litres (petrol)\n"
                f"• 📏 **Trip Distance**: ~{dist:.1f} km\n"
                f"• ⏱️ **Est. Drive Time**: ~{int(duration)} mins\n"
            )
            return reply

        elif intent == "budget_constrained":
            src, dst = params.get("source"), params.get("destination")
            budget = params.get("budget", 0)
            options = data.get("options", [])

            if options:
                # Recommend best option under budget
                best = options[0]
                m_label = MODE_LABELS.get(best.get("mode"), "Transit")

                return (
                    f"Under your ₹{budget} budget, I found {len(options)} options from {src} to {dst}. "
                    f"The recommended choice is the {m_label} which costs ₹{best.get('cost')} and takes {best.get('time')} minutes."
                )
            else:
                # Suggest cheapest available option and specify difference
                cheapest = data.get("cheapest_available")
                if not cheapest:
                    return f"Sorry, I couldn't find any travel options from {src} to {dst}."

                diff = cheapest.get("cost", 0) - budget
                m_label = MODE_LABELS.get(cheapest.get("mode"), "Transit")

                return (
                    f"Your budget of ₹{budget} is too low for a direct trip from {src} to {dst}. The cheapest option is the "
                    f"{m_label} at ₹{cheapest.get('cost')}, which is ₹{diff} over your budget."
                )

        elif intent == "budget_explore":
            budget = params.get("budget", 0)
            source = data.get("source_used")
            recs = data.get("attraction_recommendations", [])
            assumed_source = data.get("assumed_source", False)
            chained = data.get("chained_plan")

            if chained and chained.get("stops"):
                reply = f"### 💰 **₹{budget} Bangalore Travel Plan**\n\n"
                for s in chained["stops"]:
                    m = s["mode"]
                    m_label = MODE_LABELS.get(m, m)
                    emoji = "🚇" if m == "metro" else "🚌" if m == "bmtc" else "🚶"
                    reply += f"📍 **{s['name']}** — {emoji} {m_label} ₹{s['cost']}\n"
                
                reply += f"\n**Estimated transport:** ₹{chained['total_fare']}\n"
                reply += f"**Remaining:** ₹{chained['remaining']}\n"
                return reply

            if not recs:
                return f"Sorry, I couldn't find any destinations reachable from {source} within your budget of ₹{budget}."

            reply = f"### 💰 **₹{budget} Travel Ideas**\n"
            if assumed_source:
                reply += "*(Assuming you start near Majestic)*\n\n"
            else:
                reply += f"*(Starting from {source})*\n\n"

            for r in recs:
                m = r.get("mode")
                m_label = MODE_LABELS.get(m, m)
                emoji = "🚇" if m == "metro" else "🚌" if m == "bmtc" else "🔀" if m == "multimodal" else "🚗" if m == "car" else "🛵" if m == "bike" else "🚖"
                fare = r.get("one_way_cost") or r.get("return_fare", 0)
                rem = budget - fare
                reply += f"📍 **{r['name']}**\n• {emoji} {m_label}: ₹{fare}\n• 💰 Remaining: ₹{rem}\n\n"
            return reply

        elif intent == "multi_stop_itinerary":
            legs = data.get("legs", [])
            total_cost = data.get("total_cost", 0)
            total_time = data.get("total_time_min", 0)
            start_time = data.get("start_time", "9:00 AM")
            waypoints = data.get("waypoints", [])

            if not legs:
                return "Sorry, I couldn't generate an itinerary for the requested waypoints."

            reply = f"### 🗺️ **Personalized Bangalore Day-Trip Planner**\n"
            reply += f"*Schedule starting from **{data.get('origin', waypoints[0] if waypoints else 'Start')}** at **{start_time}**.*\n\n"

            warnings = list(data.get("feasibility_warnings") or [])
            for leg in legs:
                w = leg.get("weather", "").lower()
                t = leg.get("traffic", "").lower()
                if "heavy rain" in w or "storm" in w:
                    warnings.append("☔ **Heavy Rain/Storm Alert**: Some legs have severe weather forecasts. Expect road delays up to 54%.")
                if t == "heavy":
                    warnings.append("🚗 **High Traffic Alert**: Peak congestion detected on road routes. Road travel duration is scaled up by 40%.")

            end_time_dt = params.get("end_time") or data.get("end_time_dt")
            feasible = data.get("feasible", True)
            overtime_min = data.get("overtime_min", 0)
            return_arrival_str = data.get("final_arrival_time") or (legs[-1].get("arrive_time") if legs else None)

            if end_time_dt and legs and return_arrival_str and not overtime_min:
                try:
                    if isinstance(end_time_dt, str):
                        end_time_dt = self.extract_time(end_time_dt)
                    arr_time_dt = datetime.strptime(return_arrival_str, "%I:%M %p")
                    arr_time_dt = end_time_dt.replace(hour=arr_time_dt.hour, minute=arr_time_dt.minute)
                    if arr_time_dt > end_time_dt:
                        feasible = False
                        overtime_min = int((arr_time_dt - end_time_dt).total_seconds() // 60)
                        warnings.append(
                            f"⏱️ **Schedule Not Feasible Within Target Window**: Estimated return is **{return_arrival_str}** "
                            f"(~{overtime_min} mins past your **{end_time_dt.strftime('%I:%M %p')}** target)."
                        )
                except Exception:
                    pass

            if warnings:
                reply += "⚠️ **Honest Timing & Conditions Check**\n"
                for warn in dict.fromkeys(warnings):
                    reply += f"- {warn}\n"
                reply += "\n"
            elif end_time_dt and feasible:
                reply += f"✅ **Schedule Check:** Fits comfortably before your deadline (est. completion **{return_arrival_str}**).\n\n"

            for i, leg in enumerate(legs):
                from_place = leg.get("from")
                to_place = leg.get("to")
                mode = leg.get("mode")
                mode_lbl = MODE_LABELS.get(mode, mode)
                fare = leg.get("cost")
                duration = leg.get("time")
                arr_time = leg.get("arrive_time")
                dep_time_str = leg.get("depart_time")
                weather = leg.get("weather", "clear")
                traffic = leg.get("traffic", "clear")
                is_ret = leg.get("is_return_leg", False)
                open_hours = leg.get("open_hours")
                closed_on = leg.get("closed_on")

                # Emojis & icons
                mode_emoji = "🚇" if mode == "metro" else "🚌" if mode == "bmtc" else "🚖"
                weather_emoji = "☔" if "rain" in weather.lower() or "storm" in weather.lower() else "☀️"
                traffic_emoji = "🔴" if traffic == "heavy" else "🟡" if traffic == "moderate" else "🟢"

                # Add source stop info
                if i == 0:
                    reply += f"1. 📍 **{from_place}** — Departure at **{dep_time_str}**\n"

                # Add travel leg details
                reply += f"   • {mode_emoji} **{mode_lbl}** to {to_place}\n"
                reply += f"     - ⏱️ *Duration:* {duration} mins | 💵 *Est. Fare:* ₹{fare}\n"
                reply += f"     - {weather_emoji} *Weather:* {weather} | {traffic_emoji} *Traffic:* {traffic.capitalize()}\n"

                # Recommended logic output
                if mode == "metro":
                    reply += "     - 💡 *Note:* Metro is recommended for this leg to avoid road traffic bottlenecks.\n"
                elif mode == "cab" and (traffic == "heavy" or "rain" in weather.lower()):
                    reply += "     - ⚠️ *Note:* Expect peak-hour congestion on this road stretch.\n"

                # Add destination stop info
                if is_ret:
                    reply += f"{i+2}. 🏠 **{to_place} (Return Home)** — Arrival at **{arr_time}**\n\n"
                else:
                    vis_str = f" (visit: {leg.get('visit_minutes', 60)} min"
                    if open_hours:
                        vis_str += f", hours: {open_hours}"
                    if closed_on and "none" not in str(closed_on).lower():
                        vis_str += f", closed: {closed_on}"
                    vis_str += ")"
                    reply += f"{i+2}. 📍 **{to_place}** — Arrival at **{arr_time}**{vis_str}\n"

                    # Food suggestions
                    rests = leg.get("restaurants", [])
                    if rests:
                        reply += "   🍔 *Nearby Food Suggestions:*\n"
                        for r in rests:
                            reply += f"     - {r['name']} ({r.get('distance_km', 1.0)} km) ★{r.get('rating', 4.0)}\n"
                    reply += "\n"

            reply += f"📊 **Itinerary Summary:**\n"
            reply += f"• **Total Travel Cost:** ₹{total_cost}\n"
            reply += f"• **Total Trip Duration (Transit + Visits):** ~{total_time} mins\n"
            if return_arrival_str:
                reply += f"• **Estimated Return Time:** {return_arrival_str}\n"
            reply += f"• **Visit Sequence:** {' ➔ '.join(waypoints)}\n"
            return reply

        elif intent == "bus_schedule_query":
            route = data.get("route_number")
            buses = data.get("buses", [])
            stops = data.get("stops", [])
            source = data.get("source")
            destination = data.get("destination")
            
            if route:
                reply = f"### 🚌 **BMTC Route {route} Timetable & Stops**\n\n"
                if stops:
                    reply += "**Route Stops:**\n"
                    reply += " ➔ ".join(stops[:12])
                    if len(stops) > 12:
                        reply += f" ... (+{len(stops)-12} more stops)"
                    reply += "\n\n"
                if buses:
                    reply += "**Timings:**\n"
                    for b in buses[:5]:
                        reply += f"• Departs: **{b.get('departure')}** (Est. duration: {b.get('time')} mins) — *{b.get('frequency', 'Regular service')}*\n"
                else:
                    reply += "No schedule timing found for this route.\n"
                return reply
            else:
                src_txt = source or "your starting stop"
                dst_txt = destination or "destination"
                reply = f"### 🚌 **Upcoming Bus Timings ({src_txt} ➔ {dst_txt})**\n\n"
                if buses:
                    for b in buses[:5]:
                        fare_txt = f" | ₹{b.get('fare')}" if b.get('fare') else ""
                        reply += f"• Route **{b.get('route')}**: Departs **{b.get('departure')}** (~{b.get('time')} mins{fare_txt}) — *{b.get('frequency', 'Every 10–15 mins')}*\n"
                    reply += f"\n💡 *Tip: AC Vajra and Ordinary services operate along this corridor.*"
                else:
                    reply += f"No direct bus schedule found between {src_txt} and {dst_txt}. You may consider taking Metro or cab.\n"
                return reply

        elif intent == "multimodal_journey":
            plan = data.get("multimodal_plan", {})
            if not plan or not plan.get("available"):
                return "Sorry, I couldn't find a multimodal (Bus + Metro) route between these locations."
            
            reply = f"### 🔀 **Multimodal Route Plan**\n\n"
            reply += f"• **Total Duration:** {plan.get('time')} mins\n"
            reply += f"• **Total Fare:** ₹{plan.get('cost')}\n\n"
            
            # Legs breakdown
            reply += "**Detailed Legs:**\n"
            for seg in plan.get("segments", []):
                s_type = seg.get("type")
                emoji = "🚶" if s_type == "walk" else "🚇" if s_type == "metro" else "🚌"
                reply += f"- {emoji} **{seg.get('route')}**: from {seg.get('from')} to {seg.get('to')} ({seg.get('duration')} min, ₹{seg.get('fare')})\n"
            return reply

        elif intent == "vehicle_vs_transit":
            dst = params.get("destination")
            vtype = params.get("vtype", "bike")
            v_cost = data.get("vehicle_cost", 0)
            v_time = data.get("vehicle_time", 0)
            t_cost = data.get("transit_cost", 0)
            t_time = data.get("transit_time", 0)
            weather = data.get("weather", "clear")

            if "heavy rain" in weather or "storm" in weather:
                if vtype == "bike":
                    return (
                        f"I recommend public transit today. Driving your bike to {dst} will cost ₹{v_cost:.0f} "
                        f"and take {v_time:.0f} mins in heavy rain. The Metro/Bus costs ₹{t_cost}, "
                        f"is sheltered, and takes about {t_time} mins."
                    )
                else:
                    return (
                        f"Roads are highly congested due to heavy rain. Driving your car to {dst} will cost ₹{v_cost:.0f} "
                        f"and take {v_time:.0f} mins. Public transit costs ₹{t_cost} and takes {t_time} mins. "
                        "I recommend taking Namma Metro to avoid gridlock."
                    )
            else:
                if v_cost < t_cost:
                    return (
                        f"Driving your {vtype} to {dst} is highly cost-effective today. It costs ₹{v_cost:.0f} "
                        f"and takes {v_time:.0f} mins, compared to transit which costs ₹{t_cost} and takes {t_time} mins."
                    )
                else:
                    return (
                        f"I recommend public transit to {dst}. Driving your {vtype} costs ₹{v_cost:.0f} "
                        f"and takes {v_time:.0f} mins, whereas public transit is ₹{t_cost} and takes about {t_time} mins."
                    )

        elif intent == "ac_bus_available":
            src, dst = params.get("source"), params.get("destination")
            has_ac = data.get("has_ac", False)
            ac_buses = data.get("ac_buses", [])
            if has_ac and ac_buses:
                buses_str = ", ".join(ac_buses[:4])
                return f"Yes, AC Vajra bus service is available between {src} and {dst}. You can take: {buses_str}."
            else:
                return f"No direct AC Vajra bus was found between {src} and {dst}. You can check regular BMTC ordinary buses or Namma Metro."

        elif intent == "nearest_stops":
            loc = params.get("location")
            nearest = data.get("nearest")
            if not nearest:
                return f"Sorry, I couldn't resolve nearest stops for location '{loc}'."

            reply = f"Here are the nearest transit stops to {loc}:\n"
            if nearest.get("bmtc"):
                reply += "\n**BMTC Bus Stops:**\n"
                for name, dist in nearest["bmtc"]:
                    reply += f"- {name} (~{dist:.2f} km)\n"
            if nearest.get("metro"):
                reply += "\n**Metro Stations:**\n"
                for name, dist in nearest["metro"]:
                    reply += f"- {name} Metro Station (~{dist:.2f} km)\n"
            return reply

        else:
            # Handle general conversational requests
            msg = params.get("message", "").lower() if params else ""
            
            # Bengaluru Transport FAQs
            if any(k in msg for k in ["metro timing", "metro hours", "metro open", "metro close", "last metro", "first metro"]):
                return (
                    "Namma Metro operating hours in Bengaluru are generally from **5:00 AM to 11:00 PM** daily.\n"
                    "• First train: 5:00 AM from all terminal stations (Sunday starts at 7:00 AM).\n"
                    "• Last train: 11:00 PM from terminal stations.\n"
                    "• Frequency: Ranges from 4 to 10 minutes depending on peak/non-peak hours."
                )
            elif any(k in msg for k in ["metro card", "smart card", "metro discount", "namma card"]):
                return (
                    "Using a Namma Metro Smart Card offers several benefits:\n"
                    "• **Discount**: Get a flat **5% discount** on all token fares.\n"
                    "• **Convenience**: Skip the ticket counter queues by tapping at entry/exit gates.\n"
                    "• **Reload**: Cards can be reloaded online via the Namma Metro app or website, or at station counters."
                )
            elif any(k in msg for k in ["bmtc pass", "daily pass", "monthly pass", "bus pass"]):
                return (
                    "BMTC offers convenient daily and monthly travel passes:\n"
                    "• **Ordinary Daily Pass**: ₹70 (valid on all ordinary/non-AC buses; stage fares ₹6–₹32).\n"
                    "• **AC Vajra Daily Pass**: ₹120 (valid on both AC Vajra and ordinary buses; stage fares ₹15–₹65 incl. 5% GST).\n"
                    "• **Monthly Passes**: Ordinary pass is ₹1,050, AC Vajra monthly pass is ₹1,500 (+ ID card fee).\n"
                    "Passes can be purchased directly from the bus conductor or at major bus stations."
                )
            elif any(k in msg for k in ["airport", "kia", "kempegowda", "vayu vajra", "airport bus"]):
                return (
                    "BMTC operates Vayu Vajra (AC Volvo) bus services to Kempegowda International Airport (KIA) from major hubs across Bengaluru 24/7:\n"
                    "• **Routes**: Key routes include KIA-9 (Majestic), KIA-8 (Electronic City), KIA-5 (Banashankari), and KIA-14 (Whitefield).\n"
                    "• **Fares**: Typically range from ₹150 to ₹350 depending on the distance.\n"
                    "• **Timings**: Buses run round-the-clock. You can buy tickets directly from the conductor."
                )
            
            # General Greetings / conversational fallback
            if any(k in msg for k in ["hello", "hi", "hey"]):
                return "Hello! How can I help you navigate Bangalore today? Ask me about routes, nearest stops, fares, or weather!"
            elif any(k in msg for k in ["thank", "thanks"]):
                return "You're welcome! Safe travels. Let me know if you need anything else!"
            elif any(k in msg for k in ["help", "what can you"]):
                return (
                    "I am your Commuter Assistant. I can help you with:\n"
                    "1. Finding routes (e.g., 'how to go from Majestic to Silk Board')\n"
                    "2. Checking AC Vajra bus availability ('is AC bus available from Indiranagar to Majestic?')\n"
                    "3. Finding nearby stops ('nearest bus stop to Electronic City')\n"
                    "4. Weather checks ('will it rain at 5 PM?')\n"
                    "5. Comparing public transit vs driving ('should I take my bike to Indiranagar?')\n"
                    "6. Finding routes under budget ('cheapest route under ₹50')\n"
                    "7. Budget-based sightseeing ('I have ₹300 and 5 hours, where can I go?')"
                )
            else:
                return (
                    "Hello! I am your Commuter Assistant. I can help you plan your journey, "
                    "find options matching your budget, check rain forecast impact, compare transit vs. driving, "
                    "look up AC Vajra buses, or find nearby stops. "
                    "Try asking: 'How long does it take from Majestic to Silk Board?' or 'Nearest stop to Indiranagar'"
                )

    def _clean_place_name(self, name: Optional[str]) -> Optional[str]:
        if not name:
            return None
        # Clean punctuation and noise
        name = re.sub(r"[^\w\s\-\.\,]", "", name).strip()
        words = name.split()
        if not words:
            return None
        # Clean leading noise
        leading_noise = {"my", "the", "a", "an", "any", "some", "at", "from", "to"}
        while words and words[0].lower() in leading_noise:
            words.pop(0)
        # Clean trailing noise
        trailing_noise = {"now", "today", "please", "tonight", "morning", "evening"}
        while words and words[-1].lower() in trailing_noise:
            words.pop()
        cleaned = " ".join(words).strip()
        cleaned_lower = cleaned.lower()
        # Avoid common verbs/noise words as place names
        noise_place_words = {"travel", "go", "commute", "ride", "walk", "leave", "start", "get", "reach", "here", "there", "somewhere", "anywhere", "bus", "metro", "cab", "taxi", "auto", "train", "vehicle", "car", "bike"}
        if cleaned_lower in noise_place_words:
            return None
        
        # Check exact or word-boundary matches in all_stops
        for stop in sorted(self.all_stops, key=len, reverse=True):
            if re.search(r"\b" + re.escape(stop.lower()) + r"\b", cleaned_lower):
                return stop
                
        if len(cleaned) < 3:
            return None
        return cleaned if cleaned else None

    def parse_source_dest_from_text(self, text: str, matched_stops: List[str]) -> Tuple[Optional[str], Optional[str]]:
        text_lower = text.lower().strip()
        cleaned_text = re.sub(r"\b(?:how\s+can\s+i|how\s+do\s+i|want\s+to|need\s+to|like\s+to|wish\s+to|going\s+to|plan\s+to)\b", "", text_lower)

        # 1. First, check explicit high-confidence preposition patterns
        m_from_to = re.search(r"\bfrom\s+(.+?)\s+to\s+(.+?)(?:\?|$|\.|,)", cleaned_text)
        if m_from_to:
            raw_src = self._clean_place_name(m_from_to.group(1).strip())
            raw_dst = self._clean_place_name(m_from_to.group(2).strip())
            src_hit = None
            dst_hit = None
            for s in matched_stops:
                if raw_src and (s.lower() in raw_src.lower() or raw_src.lower() in s.lower()):
                    if not src_hit: src_hit = s
                elif raw_dst and (s.lower() in raw_dst.lower() or raw_dst.lower() in s.lower()):
                    if not dst_hit: dst_hit = s
            return src_hit or raw_src, dst_hit or raw_dst

        m_to_from = re.search(r"\bto\s+(.+?)\s+from\s+(.+?)(?:\?|$|\.|,)", cleaned_text)
        if m_to_from:
            raw_dst = self._clean_place_name(m_to_from.group(1).strip())
            raw_src = self._clean_place_name(m_to_from.group(2).strip())
            src_hit = None
            dst_hit = None
            for s in matched_stops:
                if raw_src and (s.lower() in raw_src.lower() or raw_src.lower() in s.lower()):
                    if not src_hit: src_hit = s
                elif raw_dst and (s.lower() in raw_dst.lower() or raw_dst.lower() in s.lower()):
                    if not dst_hit: dst_hit = s
            return src_hit or raw_src, dst_hit or raw_dst

        m_between = re.search(r"\bbetween\s+(.+?)\s+and\s+(.+?)(?:\?|$|\.|,)", cleaned_text)
        if m_between:
            raw_src = self._clean_place_name(m_between.group(1).strip())
            raw_dst = self._clean_place_name(m_between.group(2).strip())
            return raw_src, raw_dst

        # 2. If matched stops has 2+ stops, check preposition context based on their positions
        if matched_stops and len(matched_stops) >= 2:
            def find_pos(stop_name: str) -> int:
                pos = text_lower.find(stop_name.lower())
                if pos != -1:
                    return pos
                for word in stop_name.lower().split():
                    if len(word) >= 3 and word not in ("bus", "stop", "station", "road", "layout", "nagar", "circle"):
                        w_pos = text_lower.find(word)
                        if w_pos != -1:
                            return w_pos
                return -1

            p0 = find_pos(matched_stops[0])
            p1 = find_pos(matched_stops[1])
            if p0 != -1 and p1 != -1:
                if p0 <= p1:
                    first_stop, second_stop = matched_stops[0], matched_stops[1]
                    min_pos, max_pos = p0, p1
                else:
                    first_stop, second_stop = matched_stops[1], matched_stops[0]
                    min_pos, max_pos = p1, p0

                before_first = text_lower[max(0, min_pos - 15):min_pos]
                between = text_lower[min_pos:max_pos]

                # Pattern: "to <first> from <second>"
                if any(k in before_first for k in ["to", "reach", "destination", "travel to", "go to"]) and "from" in between:
                    return second_stop, first_stop
                # Pattern: "from <first> to <second>"
                if "from" in before_first:
                    return first_stop, second_stop
                # Pattern: "<first> to <second>"
                if any(k in between for k in ["to", "reach", "->", "-"]):
                    return first_stop, second_stop
                return first_stop, second_stop
            return matched_stops[0], matched_stops[1]

        # 3. Single matched stop or regex fallbacks
        _non_loc_extracts = {
            "roam around", "roam", "hang out", "hangout", "chill", "chill out",
            "relax", "explore", "visit", "eat", "dine", "have dinner", "dinner",
            "have lunch", "lunch", "breakfast", "go", "go out", "see", "get",
            "start", "work", "office", "home", "my home", "reach home",
        }
        src, dst = None, None
        m_src = re.search(r"\bfrom\s+(.+?)(?:\s+to\s+|\?|$|\.|,)", cleaned_text)
        if m_src:
            cand_s = self._clean_place_name(m_src.group(1).strip())
            if cand_s and cand_s.lower() not in _non_loc_extracts:
                src = cand_s
        m_dst = re.search(r"\b(?:go\s+to|reach|travel\s+to|way\s+to|to)\s+(.+?)(?:\s+from\s+|\?|$|\.|,)", cleaned_text)
        if m_dst:
            cand_d = self._clean_place_name(m_dst.group(1).strip())
            if cand_d and cand_d.lower() not in _non_loc_extracts and not any(
                cand_d.lower().startswith(v + " ") for v in ("roam", "hang", "chill", "eat", "have", "suggest", "go")
            ):
                dst = cand_d

        if not src and not dst and matched_stops:
            stop = matched_stops[0]
            stop_idx = text_lower.find(stop.lower())
            if stop_idx != -1:
                before_text = text_lower[:stop_idx]
                if any(k in before_text for k in ["to", "reach", "dest", "destination", "visit", "go to"]):
                    return None, stop
                elif "from" in before_text:
                    return stop, None
            return None, stop

        return src, dst

    def determine_source_dest(self, matched_stops: List[str], text: str) -> Tuple[Optional[str], Optional[str]]:
        return self.parse_source_dest_from_text(text, matched_stops)

    def resolve_pronouns(self, text: str, history: Optional[List[Dict[str, str]]] = None) -> str:
        """Scan conversation history to resolve pronouns like 'this', 'that', 'there',
        'it', 'these', 'those', 'here', 'them' with previously discussed locations/stops/routes.
        This provides context memory efficiency."""
        if not history:
            return text

        lower_text = text.lower()
        pronouns = ["this", "that", "there", "it", "these", "those", "here", "them"]
        has_pronoun = any(re.search(r"\b" + re.escape(p) + r"\b", lower_text) for p in pronouns)
        if not has_pronoun:
            return text

        prev_stops = []
        for msg in reversed(history):
            msg_text = msg.get("text") or msg.get("content") or ""
            if not msg_text:
                continue
            stops = self.extract_stops(msg_text)
            if stops:
                for s in stops:
                    if s not in prev_stops:
                        prev_stops.append(s)
                break  # Stop searching once we find a message containing stops

        if not prev_stops:
            return text

        primary_stop = prev_stops[0]

        # 1. Resolve route pronouns if we have 2+ stops in history
        if len(prev_stops) >= 2:
            src, dst = prev_stops[0], prev_stops[1]
            text = re.sub(r'\b(?:this|that|the)\s+(?:route|journey|trip)\b', f"from {src} to {dst}", text, flags=re.IGNORECASE)

        # 2. Resolve target pronouns with prepositions (e.g., "to it", "near there", "close to this")
        patterns = [
            (r'\b(near|nearest|nearby|close to|next to|to|at|from|around)\s+(?:this\s+place|that\s+place|this|that|there|here|it)\b', rf'\1 {primary_stop}'),
            (r'\b(to|reach|get to|go to)\s+(?:this\s+place|that\s+place|this|that|there|it)\b', rf'\1 {primary_stop}'),
        ]
        for pattern, repl in patterns:
            text = re.sub(pattern, repl, text, flags=re.IGNORECASE)

        return text

