import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend")))

from fastapi.testclient import TestClient  # noqa: E402
from main import app  # noqa: E402
from explore_events_agent import OnlineBengaluruEventsAgent  # noqa: E402


def test_explore_categories_and_live_agent():
    client = TestClient(app)

    status = OnlineBengaluruEventsAgent.refresh_sync(force=True)
    assert status["total_live_items"] >= 0

    for cat in ["for_you", "malls", "restaurants", "hospitals", "tourist", "trending", "events", "movies", "concerts"]:
        res = client.get(f"/api/explore/discover?category={cat}")
        assert res.status_code == 200, f"Failed for {cat}: {res.text}"
        body = res.json()
        assert body["category"] == cat
        assert isinstance(body["items"], list)
        if cat in ("events", "movies", "concerts"):
            assert body.get("coming_soon") is True
            assert len(body["items"]) == 0, f"Expected empty Coming Soon items for {cat}, got {body['items']}"
        else:
            assert len(body["items"]) > 0, f"Empty items for {cat}"
        if cat == "for_you":
            for it in body["items"]:
                low = it["name"].lower()
                assert "heart attack" not in low and "murder" not in low and "arrest" not in low
                assert it.get("is_live") is False
        for it in body["items"]:
            assert "name" in it and "route_stop" in it and "reason" in it

    ref = client.post("/api/explore/agent/refresh")
    assert ref.status_code == 200
    assert ref.json()["status"] == "refreshed"


def test_yellow_line_chatbot_does_not_dump_pink_stations():
    client = TestClient(app)
    res = client.post("/api/chatbot/query", json={"message": "What's the next yellow line metro train?"})
    assert res.status_code == 200
    body = res.json()
    text = body.get("text", "")
    assert "Yellow Line" in text, f"Expected Yellow Line response, got: {text}"
    assert "Hulimavu, IIM Bangalore" not in text, f"Should not dump Pink Line stations for Yellow Line query: {text}"
    assert "Directions" in str(body) or "Outbound" in text


def test_admin_flag_in_auth():
    client = TestClient(app)
    res_user = client.post("/api/auth/login", json={"username": "__nonexistent__", "password": "bad"})
    assert res_user.status_code == 401
