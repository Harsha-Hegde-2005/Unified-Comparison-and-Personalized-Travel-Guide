"""
testing/test_walkable_detection.py
===================================
Verify walkable journeys are detected cleanly and transit/multimodal modes
do not suggest stop-to-stop detours requiring longer walks than walking directly.
"""

from fastapi.testclient import TestClient
from main import app
from backend.main import _is_walk_better_than_transit

client = TestClient(app)


def test_walk_vs_transit_helper():
    assert _is_walk_better_than_transit(0.5, 0.2, explicit_both=False) is True
    assert _is_walk_better_than_transit(1.2, 1.1, explicit_both=False) is True
    assert _is_walk_better_than_transit(3.5, 0.4, explicit_both=False) is False
    assert _is_walk_better_than_transit(2.8, 0.0, explicit_both=True) is False


def test_short_walkable_journey_rejects_stop_detours():
    # Two Indiranagar points ~0.52 km apart
    payload = {
        "source": "12.9784, 77.6408",
        "destination": "12.9820, 77.6440",
        "time": "10:00",
        "preference": "cost",
    }
    resp = client.post("/api/compare", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    results = data["results"]

    # Direct Walking mode must be offered and free
    assert results["walk"]["available"] is True
    assert results["walk"]["cost"] == 0
    assert results["walk"]["recommended"] is True

    # BMTC, Metro, and Multimodal must NOT suggest longer stop-walking detours
    if results["bmtc"].get("available"):
        assert results["bmtc"].get("bus_number") == "None"
    else:
        assert results["bmtc"].get("walkable_direct") is True

    assert results["metro"]["available"] is False
    assert results["metro"].get("walkable_direct") is True

    assert results["multimodal"]["available"] is False


def test_bmtc_rejects_when_stop_walk_exceeds_direct_walk():
    # ~0.45 km apart near Jayanagar/Banashankari
    resp = client.post("/api/bmtc/plan", json={
        "source": "12.9310, 77.5830",
        "destination": "12.9340, 77.5855",
        "time": "10:00",
    })
    assert resp.status_code == 200
    data = resp.json()
    if data.get("available"):
        assert data.get("bus_number") == "None"
    else:
        assert data.get("walkable_direct") is True
