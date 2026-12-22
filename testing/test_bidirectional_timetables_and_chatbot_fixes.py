"""
test_bidirectional_timetables_and_chatbot_fixes.py
==================================================
Regression & feature verification suite covering:
1. Bidirectional Inbound/Outbound Namma Metro & BMTC timetables
2. Default text-only chatbot state (voiceReplyEnabled defaults to false in App.jsx)
3. All 5 user-reported chatbot failure scenarios (bored/roam, turf around area,
   next Yellow Line metro train, dinner/restuarants typo + near-me distance filter,
   multi-stop Lalbagh/Vidhana Soudha/Hebbal trip with home clarification & honesty)
4. Multi-stop feasibility/closing-hours honesty & fast offline response speed
"""

import os
import sys
import time
import uuid
from fastapi.testclient import TestClient

_HERE = os.path.dirname(os.path.abspath(__file__))
_ROOT = os.path.abspath(os.path.join(_HERE, ".."))
_BACKEND = os.path.join(_ROOT, "backend")

for p in (_ROOT, _BACKEND):
    if p not in sys.path:
        sys.path.insert(0, p)

from backend.main import app  # noqa: E402

client = TestClient(app)


def test_metro_timetable_bidirectional_station_and_line():
    # Station lookup returns both outbound & inbound directions
    res = client.get("/api/timetable/metro", params={"source": "Indiranagar"})
    assert res.status_code == 200
    data = res.json()
    assert data["line"] == "Purple Line"
    assert len(data.get("directions", [])) == 2
    d0, d1 = data["directions"][0], data["directions"][1]
    assert d0["direction"] == "outbound"
    assert d1["direction"] == "inbound"
    assert d0["destination"] != d1["destination"]
    assert len(d0["departures"]) > 0
    assert len(d1["departures"]) > 0

    # Line-level lookup (Yellow Line) works with Inbound & Outbound terminals
    y_res = client.get("/api/timetable/metro", params={"source": "Yellow Line"})
    assert y_res.status_code == 200
    y_data = y_res.json()
    assert y_data["line"] == "Yellow Line"
    assert len(y_data["directions"]) == 2
    assert "R.V. Road" in y_data["terminals"] or "Rashtriya Vidyalaya Road" in y_data["terminals"] or "Bommasandra" in y_data["terminals"]


def test_bmtc_route_timetable_bidirectional():
    res = client.get("/api/bmtc/route-timetable", params={"route": "500D", "stop": "Hebbal"})
    assert res.status_code == 200
    data = res.json()
    dirs = data.get("directions", [])
    assert len(dirs) == 2
    assert dirs[0]["direction"] == "outbound"
    assert dirs[1]["direction"] == "inbound"
    assert dirs[0]["terminals"] != dirs[1]["terminals"]
    assert len(dirs[0]["departures"]) > 0
    assert len(dirs[1]["departures"]) > 0


def test_chatbot_voice_reply_defaults_off_in_frontend():
    app_jsx = os.path.join(_ROOT, "frontend", "src", "App.jsx")
    with open(app_jsx, "r", encoding="utf-8") as f:
        text = f.read()
    assert "const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(false);" in text


def test_chatbot_bored_roam_around_not_clarify_location():
    sid = f"test_{uuid.uuid4().hex[:8]}"
    res = client.post("/api/chat", json={
        "session_id": sid,
        "message": "i am bored . suggest me some places to roam around",
    })
    assert res.status_code == 200
    body = res.json()
    assert body["intent"] == "explore_places"
    assert not body.get("needs_clarification")
    assert "Royal Layout" not in body["text"]
    assert "Cubbon Park" in body["text"] or "Lalbagh" in body["text"]


def test_chatbot_turf_around_electronic_city_does_not_ask_origin():
    sid = f"test_{uuid.uuid4().hex[:8]}"
    res = client.post("/api/chat", json={
        "session_id": sid,
        "message": "turf around electronic city",
    })
    assert res.status_code == 200
    body = res.json()
    assert body["intent"] == "nearby_pois"
    assert body["parameters"].get("poi_type") == "turf"
    assert "Electronic City" in (body["parameters"].get("location") or "")
    assert "Where are you starting your journey from" not in body["text"]


def test_chatbot_next_yellow_line_metro_train():
    sid = f"test_{uuid.uuid4().hex[:8]}"
    res = client.post("/api/chat", json={
        "session_id": sid,
        "message": "what's the next yellow line metro train?",
    })
    assert res.status_code == 200
    body = res.json()
    assert body["intent"] == "metro_info"
    assert "Yellow Line" in body["text"]
    assert "Bommasandra" in body["text"]
    assert "Rashtriya Vidyalaya Road" in body["text"] or "R.V. Road" in body["text"]
    assert "Pink Line currently operates" not in body["text"]


def test_chatbot_dinner_restuarants_typo_and_no_350km_tourist_fallback():
    sid = f"test_{uuid.uuid4().hex[:8]}"
    # Out-of-city GPS (simulating user outside Bengaluru): must NEVER inject 350km Nandi Hills attractions
    res = client.post("/api/chat", json={
        "session_id": sid,
        "message": "i have to have dinner now suggest me some restuarants near me",
        "latitude": 16.09,
        "longitude": 77.35,
    })
    assert res.status_code == 200
    body = res.json()
    assert body["intent"] == "nearby_pois"
    assert body["parameters"].get("poi_type") == "restaurant"
    assert "Nandi Hills" not in body["text"]
    assert "Tourist Spots & Attractions" not in body["text"]

    # Inside Bengaluru GPS (Indiranagar): should return actual Bengaluru restaurants near GPS
    sid2 = f"test_{uuid.uuid4().hex[:8]}"
    res2 = client.post("/api/chat", json={
        "session_id": sid2,
        "message": "i have to have dinner now suggest me some restuarants near me",
        "latitude": 12.9784,
        "longitude": 77.6408,
    })
    assert res2.status_code == 200
    body2 = res2.json()
    assert body2["intent"] == "nearby_pois"
    assert body2["parameters"].get("poi_type") == "restaurant"
    assert "Restaurants" in body2["text"] or "Eateries" in body2["text"]


def test_chatbot_multi_stop_trip_home_clarification_context_and_timing():
    sid = f"test_{uuid.uuid4().hex[:8]}"
    q1 = (
        "i have to visit lalbagh , vidhana soudha , and evening i have to go to hebbal. "
        "have to start from my home morning around 8 and reach home by 8. Give me a trip plan"
    )
    # Turn 1: should ask where "my home" is (NOT hijack to Lalbagh single POI detail!)
    res1 = client.post("/api/chat", json={"session_id": sid, "message": q1})
    assert res1.status_code == 200
    b1 = res1.json()
    assert b1.get("needs_clarification") is True
    assert b1.get("clarification_reason") == "missing_home_origin_for_trip_plan"
    assert "Current Status" not in b1["text"]

    # Turn 2: reply with home area -> remembers multi-stop query and plans full trip incl. hours & return home
    history = [
        {"sender": "user", "text": q1},
        {"sender": "bot", "text": b1["text"]},
    ]
    res2 = client.post("/api/chat", json={
        "session_id": sid,
        "message": "My home is Banashankari",
        "history": history,
    })
    assert res2.status_code == 200
    b2 = res2.json()
    assert b2["intent"] == "multi_stop_itinerary"
    text2 = b2["text"]
    assert "Banashankari" in text2
    assert "Lalbagh" in text2
    assert "Vidhana Soudha" in text2
    assert "Hebbal" in text2
    assert "Return Home" in text2
    # Must show open hours & timing check cleanly
    assert "hours:" in text2.lower() or "schedule" in text2.lower()


def test_chatbot_multi_stop_honest_infeasible_time_warning_and_fast_latency():
    sid = f"test_{uuid.uuid4().hex[:8]}"
    t0 = time.time()
    res = client.post("/api/chat", json={
        "session_id": sid,
        "message": "plan a trip from Majestic starting at 5 pm to Wonderla Bangalore, Bannerghatta Biological Park, and Lalbagh Botanical Garden and reach home by 7 pm",
    })
    elapsed = time.time() - t0
    assert res.status_code == 200
    body = res.json()
    assert body["intent"] == "multi_stop_itinerary"
    # Wonderla closes 6 PM / Bannerghatta closes 5 PM + 13 hrs of visits in 2 hrs -> MUST be honest!
    assert "Not Feasible" in body["text"] or "Time Window Exceeded" in body["text"] or "closed" in body["text"].lower() or "outside its open hours" in body["text"].lower()
    assert elapsed < 3.5, f"Response took too long offline: {elapsed:.2f}s"
