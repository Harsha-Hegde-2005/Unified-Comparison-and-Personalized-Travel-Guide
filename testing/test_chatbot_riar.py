"""
test_chatbot_riar.py
====================
Tests for the RIAR (Retrieve -> Interpret & Clarify -> Act -> Respond)
BengaluruGo AI Assistant covering:
  1. Ambiguity detection & Clarification-First (zero hallucination)
  2. Multi-turn context & group passenger (pax > 1) handling
  3. Coverage of EVERY project feature (Live BMTC tracking, Pink Line 6 stations,
     Smart Partner Insights, Walkable check, Fare slabs, Ride Calendar & Reminders,
     Dashboard GPS-verified spend, Cloud Glovebox & 10 MB quota, JWT Auth)
"""

import os
import sys
import uuid
import pytest
from fastapi.testclient import TestClient

_HERE = os.path.dirname(os.path.abspath(__file__))
_ROOT = os.path.abspath(os.path.join(_HERE, ".."))
_BACKEND = os.path.join(_ROOT, "backend")

for p in (_ROOT, _BACKEND):
    if p not in sys.path:
        sys.path.insert(0, p)

from backend.main import app  # noqa: E402
from backend.db import SessionLocal, User, ScheduledRide, Journey, Document  # noqa: E402
from backend.auth import create_access_token, hash_password  # noqa: E402

client = TestClient(app)


def _make_temp_user():
    db = SessionLocal()
    uname = f"riar_test_{uuid.uuid4().hex[:8]}"
    u = User(username=uname, email=f"{uname}@test.local", password_hash=hash_password("pass123"))
    db.add(u)
    db.commit()
    db.refresh(u)
    uid = u.id
    db.close()
    tok = create_access_token({"sub": uname})
    return uid, uname, tok


def _cleanup_user(uid: int):
    db = SessionLocal()
    try:
        u = db.query(User).filter(User.id == uid).first()
        if u:
            db.delete(u)
            db.commit()
    finally:
        db.close()


class TestRIARClarifyAndAntiHallucination:
    @pytest.mark.parametrize("vague_query", ["bus", "metro", "cab", "fare", "track", "calendar", "documents", "walk", "suggestions"])
    def test_underspecified_single_word_triggers_clarification(self, vague_query):
        resp = client.post("/api/chat", json={"message": vague_query, "session_id": f"riar_vague_{vague_query}"})
        assert resp.status_code == 200
        data = resp.json()
        assert data["needs_clarification"] is True
        assert data["intent"] == "clarification"
        assert len(data.get("clarification_options", [])) >= 2
        assert data["riar_trace"]["architecture"] == "RIAR"
        assert data["riar_trace"]["interpret"]["status"] == "clarification_required"

    def test_missing_origin_asks_clarification_instead_of_guessing(self):
        resp = client.post("/api/chat", json={"message": "how to go to Indiranagar?", "session_id": "riar_missing_org"})
        assert resp.status_code == 200
        data = resp.json()
        assert data["needs_clarification"] is True
        assert len(data.get("clarification_options", [])) >= 2

    def test_nearest_stops_without_location_or_gps_clarifies(self):
        resp = client.post("/api/chat", json={"message": "nearest bus stop", "session_id": "riar_nearest_noloc"})
        assert resp.status_code == 200
        data = resp.json()
        assert data["needs_clarification"] is True
        assert "majestic" not in data["text"].lower() or len(data["clarification_options"]) >= 2

    def test_nonexistent_route_does_not_fabricate_corridor(self):
        resp = client.post("/api/chat", json={"message": "schedule for route 999Z", "session_id": "riar_fake_route"})
        assert resp.status_code == 200
        data = resp.json()
        assert data["needs_clarification"] is True
        assert "356" not in data["text"] or "could not find" in data["text"].lower()

    def test_offtopic_blocked_properly(self):
        resp = client.post("/api/chat", json={"message": "Write a python script to invert a binary tree", "session_id": "riar_offtopic"})
        assert resp.status_code == 200
        assert resp.json()["intent"] == "offtopic"


class TestRIARContextAndFeatures:
    def test_followup_history_resolution_for_city_reply(self):
        history = [
            {"sender": "user", "text": "how to go to Indiranagar"},
            {"sender": "bot", "text": "Where are you starting your journey from to reach Indiranagar?"},
        ]
        resp = client.post("/api/chat", json={
            "message": "Majestic",
            "history": history,
            "session_id": "riar_ctx_followup",
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["intent"] in ("journey_time", "journey_cost", "possible_ways")
        assert data["needs_clarification"] is False

    def test_drive_my_bike_is_not_hijacked_to_glovebox(self):
        resp = client.post("/api/chat", json={
            "message": "Should I drive my bike from Majestic to Indiranagar?",
            "session_id": "riar_bike_vs_transit",
        })
        assert resp.status_code == 200
        assert resp.json()["intent"] == "vehicle_vs_transit"

    def test_group_passenger_count_excludes_bike(self):
        resp = client.post("/api/chat", json={
            "message": "Compare cheapest ways from Majestic to Whitefield for 4 people",
            "session_id": "riar_group_4",
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["parameters"].get("passengers") == 4
        modes = [j.get("mode") for j in (data.get("journeys") or [])]
        assert "bike" not in modes

    def test_live_bus_tracking_feature(self):
        resp = client.post("/api/chat", json={
            "message": "Track bus 500-D live",
            "session_id": "riar_live_500d",
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["intent"] == "live_bus_tracking"
        assert data["embedded_data"]["type"] == "live_bus_tracking"
        assert data["embedded_data"]["route"] == "500-D"
        assert data["feature_action"]["page"] == "route_lookup"

    def test_pink_line_metro_six_operational_stations(self):
        resp = client.post("/api/chat", json={
            "message": "Which pink line metro stations are open right now?",
            "session_id": "riar_pink_line",
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["intent"] == "metro_info"
        assert "6 operational" in data["text"].lower()
        assert len(data["embedded_data"]["pink_line_operational_stations"]) == 6
        assert "Kalena Agrahara" in data["embedded_data"]["pink_line_operational_stations"]
        assert "Tavarekere" in data["embedded_data"]["pink_line_operational_stations"]

    def test_walkable_distance_check(self):
        resp = client.post("/api/chat", json={
            "message": "Can I walk from Indiranagar to Domlur?",
            "session_id": "riar_walk_chk",
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["intent"] == "walkable_check"
        assert data["embedded_data"]["type"] == "walkable_check"

    def test_bmtc_six_rupee_fare_slab_guide(self):
        resp = client.post("/api/chat", json={
            "message": "What is the BMTC minimum fare slab?",
            "session_id": "riar_fare_slab",
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["intent"] == "fare_calculator_info"
        assert "₹6" in data["text"]
        assert data["embedded_data"]["ordinary_min"] == 6

    def test_smart_partner_suggestions_feature(self):
        resp = client.post("/api/chat", json={
            "message": "Smart suggestions from Majestic to Whitefield",
            "session_id": "riar_partner_ins",
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["intent"] == "smart_suggestions"
        assert data["embedded_data"]["type"] == "partner_insights"
        assert len(data["embedded_data"]["insights"]) >= 1

    def test_authenticated_calendar_dashboard_and_glovebox_via_jwt(self):
        uid, _, tok = _make_temp_user()
        headers = {"Authorization": f"Bearer {tok}"}
        try:
            # 1. Create a calendar reminder right via chatbot
            r1 = client.post("/api/chat", headers=headers, json={
                "message": "Remind me on 2026-12-28 at 9 AM to take Metro to Indiranagar",
                "session_id": "riar_cal_add",
            })
            assert r1.status_code == 200
            d1 = r1.json()
            assert d1["intent"] == "calendar_reminder_add"
            assert d1["embedded_data"]["type"] == "calendar_reminder_created"

            # 2. Read calendar summary
            r2 = client.post("/api/chat", headers=headers, json={
                "message": "Show my Ride Calendar",
                "session_id": "riar_cal_view",
            })
            assert r2.status_code == 200
            d2 = r2.json()
            assert d2["intent"] == "calendar_query"
            assert d2["embedded_data"]["reminders_count"] == 1
            assert d2["embedded_data"]["completed_count"] == 0

            # 3. Dashboard spend check (only GPS-completed journeys count)
            r3 = client.post("/api/chat", headers=headers, json={
                "message": "How much did I spend on rides?",
                "session_id": "riar_dash",
            })
            assert r3.status_code == 200
            d3 = r3.json()
            assert d3["intent"] == "dashboard_stats"
            assert d3["embedded_data"]["total_spent"] == 0

            # 4. Glovebox + 10 MB quota check via JWT (isolated to temp user!)
            r4 = client.post("/api/chat", headers=headers, json={
                "message": "Check my cloud storage quota in glovebox",
                "session_id": "riar_vault",
            })
            assert r4.status_code == 200
            d4 = r4.json()
            assert d4["intent"] == "glovebox_query"
            assert d4["embedded_data"]["doc_quota"]["reserved_bytes"] == 10 * 1024 * 1024
            assert d4["embedded_data"]["documents"] == []
        finally:
            _cleanup_user(uid)
