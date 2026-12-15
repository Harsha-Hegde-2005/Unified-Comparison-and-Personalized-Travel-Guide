"""
testing/test_passenger_count.py
================================
Verify passenger count ("No. of people") behavior:
- Bikes/Scooters (capacity 1) are never suggested when passengers > 1
- Cab capacity matching selects 4-seaters for 4 people, XL for 5-6, multi-vehicle for 7+
- Transit fares (BMTC/Metro) scale cleanly with passenger count
- Group-aware smart partner suggestions highlight shared savings without recommending bikes
- Walkable trips keep walk card available for all group sizes
"""

from fastapi.testclient import TestClient
from main import app
from backend.main import _filter_cab_estimates_for_passengers
from backend.partner_insights import generate_partner_insights

client = TestClient(app)


def test_filter_cab_estimates_excludes_bikes_and_matches_capacity():
    sample = [
        {"provider": "SwiftGo", "vehicle": "Bike", "vtype": "bike", "capacity": 1, "cost": 45, "cost_max": 50},
        {"provider": "GoRide", "vehicle": "Moto", "vtype": "bike", "capacity": 1, "cost": 48, "cost_max": 52},
        {"provider": "NammaMove", "vehicle": "Auto", "vtype": "auto", "capacity": 3, "cost": 120, "cost_max": 135},
        {"provider": "SwiftCab", "vehicle": "Cab Mini", "vtype": "cab", "capacity": 4, "cost": 190, "cost_max": 210},
        {"provider": "SwiftCab", "vehicle": "Cab XL", "vtype": "cab", "capacity": 6, "cost": 290, "cost_max": 320},
    ]

    solo = _filter_cab_estimates_for_passengers(sample, 1)
    assert len(solo) == 5

    pair = _filter_cab_estimates_for_passengers(sample, 2)
    assert all(e["vtype"] != "bike" and e["capacity"] >= 2 for e in pair)
    assert len(pair) == 3

    four = _filter_cab_estimates_for_passengers(sample, 4)
    assert [e["vehicle"] for e in four] == ["Cab Mini", "Cab XL"]

    six = _filter_cab_estimates_for_passengers(sample, 6)
    assert [e["vehicle"] for e in six] == ["Cab XL"]

    seven = _filter_cab_estimates_for_passengers(sample, 7)
    xl_seven = next(e for e in seven if e["vehicle"] == "Cab XL")
    assert xl_seven["vehicles_needed"] == 2
    assert xl_seven["cost"] == 580


def test_compare_endpoint_group_passengers_excludes_bikes_and_scales_fares():
    res1 = client.post("/api/compare", json={
        "source": "Hoskerehalli Petrol Bunk",
        "destination": "Banashankari TTMC",
        "time": "10:00",
        "passengers": 1,
    })
    assert res1.status_code == 200
    d1 = res1.json()

    res3 = client.post("/api/compare", json={
        "source": "Hoskerehalli Petrol Bunk",
        "destination": "Banashankari TTMC",
        "time": "10:00",
        "passengers": 3,
    })
    assert res3.status_code == 200
    d3 = res3.json()
    assert d3["journey"]["passengers"] == 3

    cab3 = d3["results"]["cab"]
    assert cab3["available"] is True
    for est in cab3.get("all_estimates", []):
        vname = (est.get("vehicle_name") or est.get("vehicle") or "").lower()
        assert est.get("vtype") not in ("bike", "scooty")
        assert "bike" not in vname and "moto" not in vname and "scooty" not in vname
        assert int(est.get("capacity") or 4) >= 3

    if d1["results"]["bmtc"].get("available") and d3["results"]["bmtc"].get("available"):
        assert d3["results"]["bmtc"]["unit_cost"] == d1["results"]["bmtc"]["cost"]
        assert d3["results"]["bmtc"]["cost"] == d1["results"]["bmtc"]["cost"] * 3


def test_compare_walkable_keeps_walk_card_for_groups():
    resp = client.post("/api/compare", json={
        "source": "12.9784, 77.6408",
        "destination": "12.9820, 77.6440",
        "time": "10:00",
        "passengers": 2,
    })
    assert resp.status_code == 200
    data = resp.json()
    walk = data["results"]["walk"]
    assert walk["available"] is True
    assert walk["cost"] == 0
    assert walk["passengers"] == 2


def test_partner_insights_group_suggestions_no_bike():
    results = {
        "bmtc": {"available": True, "mode": "bmtc", "time": 40, "cost": 75, "unit_cost": 25, "route": "500D"},
        "cab": {
            "available": True,
            "mode": "cab",
            "time": 25,
            "cost": 150,
            "all_estimates": [
                {"provider": "NammaMove", "vehicle": "Auto", "vtype": "auto", "capacity": 3, "cost": 150, "time": 25},
                {"provider": "SwiftGo", "vehicle": "Bike", "vtype": "bike", "capacity": 1, "cost": 55, "time": 20},
            ],
        },
        "car": {"available": True, "mode": "car", "time": 24, "cost": 90, "distance": 9.0, "vehicle_used": "Tata Tiago"},
        "metro": {"available": False, "mode": "metro"},
        "multimodal": {"available": False, "mode": "multimodal"},
    }
    insights = generate_partner_insights(results, passengers=3)
    cab_ins = next(i for i in insights if i["mode"] == "cab")
    assert "NammaMove" in cab_ins["headline"]
    assert "SwiftGo" not in cab_ins["headline"]
    assert "₹50/person" in cab_ins["headline"]
