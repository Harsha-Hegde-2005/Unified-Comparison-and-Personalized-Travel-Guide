"""
testing/test_pink_line_operational.py
=====================================
Verify Namma Metro Pink Line is restricted to the 6 operational elevated stations
(Kalena Agrahara, Hulimavu, IIM Bangalore, JP Nagar 4th Phase, Jayadeva Hospital, Tavarekere)
and does not route or expose under-construction underground stations.
"""

from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

OPERATIONAL_PINK = [
    "Kalena Agrahara",
    "Hulimavu",
    "IIM Bangalore",
    "JP Nagar 4th Phase",
    "Jayadeva Hospital",
    "Tavarekere",
]

UNOPENED_PINK = [
    "Dairy Circle",
    "Lakkasandra",
    "Langford Town",
    "National Military School",
    "Shivajinagar",
    "Cantonment",
    "Pottery Town",
    "Tannery Road",
    "Venkateshpura",
    "Kadugondanahalli",
    "Nagawara",
]


def test_metro_stations_exclude_unopened_pink_underground():
    resp = client.get("/api/metro/stations")
    assert resp.status_code == 200
    stations = set(resp.json()["stations"])

    for st in OPERATIONAL_PINK:
        assert st in stations, f"Missing open Pink Line station: {st}"

    for st in UNOPENED_PINK:
        assert st not in stations, f"Under-construction Pink station should not be active: {st}"


def test_ride_metro_lines_shows_only_6_pink_stations():
    resp = client.get("/api/ride/metro/lines")
    assert resp.status_code == 200
    pink = resp.json()["forward_lines"]["Pink Line"]
    names = [s["stop_name"] for s in pink]
    assert names == OPERATIONAL_PINK


def test_pink_line_routing_and_yellow_interchange_work():
    r_pink = client.post("/api/metro/plan", json={
        "source": "Kalena Agrahara",
        "destination": "Tavarekere",
        "time": "10:00",
    })
    assert r_pink.status_code == 200
    d_pink = r_pink.json()
    assert d_pink["available"] is True
    assert d_pink["stations_crossed"] == 5

    # Kalena Agrahara -> Majestic should interchange via Jayadeva Hospital (Yellow) -> R.V. Road (Green)
    r_inter = client.post("/api/metro/plan", json={
        "source": "Kalena Agrahara",
        "destination": "Majestic",
        "time": "10:00",
    })
    assert r_inter.status_code == 200
    d_inter = r_inter.json()
    assert d_inter["available"] is True
    used_stations = {s for seg in d_inter["segments"] for s in seg.get("stops", [])}
    for closed in UNOPENED_PINK:
        assert closed not in used_stations
