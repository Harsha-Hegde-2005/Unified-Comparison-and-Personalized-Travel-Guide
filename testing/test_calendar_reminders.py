"""
testing/test_calendar_reminders.py
===================================
End-to-end tests for the Journey Calendar & Future Ride Reminders API:
- Date normalization for journeys taken on a day (ISO and legacy '15 Dec' formats)
- Creating, updating, completing, and deleting scheduled ride reminder notes
- Upcoming due reminder alerts for today/tomorrow
"""

from datetime import datetime, timedelta
from uuid import uuid4
from fastapi.testclient import TestClient
from main import app
from backend.db import SessionLocal, User

client = TestClient(app)


def test_calendar_journeys_and_future_ride_reminders():
    username = f"cal_test_{uuid4().hex[:8]}"
    signup = client.post("/api/auth/signup", json={
        "username": username,
        "password": "TestPassword123!",
    })
    assert signup.status_code == 200
    token = signup.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    try:
        today = datetime.now().date()
        today_iso = today.strftime("%Y-%m-%d")
        future_iso = (today + timedelta(days=5)).strftime("%Y-%m-%d")
        legacy_today = today.strftime("%d %b").lstrip("0")

        # Save one search/saved route -> neither should appear on Calendar (only GPS-completed journeys belong there)
        r1 = client.post("/api/user/journey", headers=headers, json={
            "from_stop": "Hosakerehalli Petrol Bunk",
            "to_stop": "Banashankari TTMC",
            "mode": "bmtc",
            "cost": 18,
            "duration": 22,
            "distance": 4.2,
            "date": today_iso,
            "is_saved": True,
            "custom_name": "College Commute",
        })
        assert r1.status_code == 200

        r2 = client.post("/api/user/journey", headers=headers, json={
            "from_stop": "Jayanagar 4th Block",
            "to_stop": "MG Road",
            "mode": "search",
            "cost": 0,
            "duration": 0,
            "distance": 0.0,
            "date": legacy_today,
            "is_saved": False,
        })
        assert r2.status_code == 200

        # Record one real GPS-completed journey -> SHOULD appear on Calendar
        comp = client.post("/api/user/journey/complete-gps", headers=headers, json={
            "from_stop": "Jayanagar",
            "to_stop": "MG Road",
            "mode": "metro",
            "cost": 30,
            "duration": 18,
            "distance": 6.0,
            "date": today_iso,
            "src_lat": 12.9308,
            "src_lng": 77.5838,
            "dst_lat": 12.9756,
            "dst_lng": 77.6066,
            "gps_start_lat": 12.9309,
            "gps_start_lng": 77.5839,
            "gps_end_lat": 12.9757,
            "gps_end_lng": 77.6065,
            "gps_traveled_km": 6.0,
        })
        assert comp.status_code == 200

        # Create future ride reminder note (+5 days) and due today reminder
        rem_today = client.post("/api/user/calendar/reminders", headers=headers, json={
            "ride_date": today_iso,
            "ride_time": "08:30",
            "from_stop": "Majestic",
            "to_stop": "Whitefield",
            "mode": "metro",
            "note": "Board Purple Line by 8:30 AM for project demo",
        })
        assert rem_today.status_code == 200
        today_rem_id = rem_today.json()["reminder"]["id"]

        rem_future = client.post("/api/user/calendar/reminders", headers=headers, json={
            "ride_date": future_iso,
            "ride_time": "10:15",
            "from_stop": "Banashankari TTMC",
            "to_stop": "Silk Board",
            "mode": "bmtc",
            "note": "Catch 500-CA bus for interview",
        })
        assert rem_future.status_code == 200
        future_rem_id = rem_future.json()["reminder"]["id"]

        # Fetch full calendar state
        cal = client.get("/api/user/calendar", headers=headers)
        assert cal.status_code == 200
        data = cal.json()

        assert len(data["journeys"]) == 1
        assert data["journeys"][0]["iso_date"] == today_iso
        assert data["journeys"][0]["gps_verified"] is True
        assert len(data["reminders"]) == 2
        assert len(data["due_reminders"]) == 1
        assert data["due_reminders"][0]["id"] == today_rem_id

        # Mark today's reminder complete -> due_reminders becomes empty
        upd = client.patch(
            f"/api/user/calendar/reminders/{today_rem_id}",
            headers=headers,
            json={"completed": True},
        )
        assert upd.status_code == 200

        cal2 = client.get("/api/user/calendar", headers=headers)
        assert cal2.status_code == 200
        assert len(cal2.json()["due_reminders"]) == 0

        # Delete future reminder cleanly
        d = client.delete(f"/api/user/calendar/reminders/{future_rem_id}", headers=headers)
        assert d.status_code == 200
        cal3 = client.get("/api/user/calendar", headers=headers)
        assert len(cal3.json()["reminders"]) == 1
    finally:
        db = SessionLocal()
        try:
            u = db.query(User).filter(User.username == username).first()
            if u:
                db.delete(u)
                db.commit()
        finally:
            db.close()
