"""
test_partner_simulation_and_tariffs.py
======================================
Verifies:
  1. Official Bengaluru (BBMP Auto ₹36+₹18/km + KA Uniform Taxi Cat-1/2/3 Slabs + Bike) pricing accuracy
  2. `/api/cab/pricing-catalog` endpoint
  3. `/api/partner/simulation` endpoint: promoted company has higher vehicle supply & closer ETA
     around source vs competitors, plus active Walk-to-Bus-Stop customer popup triggers.
"""

import os
import sys
from datetime import datetime
from zoneinfo import ZoneInfo
import pytest
from fastapi.testclient import TestClient

_HERE = os.path.dirname(os.path.abspath(__file__))
_ROOT = os.path.abspath(os.path.join(_HERE, ".."))
_BACKEND = os.path.join(_ROOT, "backend")

for p in (_ROOT, _BACKEND):
    if p not in sys.path:
        sys.path.insert(0, p)

from backend.main import app  # noqa: E402
from backend.modes.cab.engines.fare_engine import FareEngine, get_official_pricing_catalog  # noqa: E402

client = TestClient(app)


def test_bengaluru_official_tariff_accuracy():
    fe = FareEngine()
    daytime = datetime(2026, 12, 22, 14, 0, tzinfo=ZoneInfo("Asia/Kolkata"))

    # 1. Auto 2.0 km should match Aug 2025 BBMP meter baseline (~₹36-₹45 incl convenience)
    ny_2km = fe.get_all_fares_for_provider("namma_yatri", 2.0, 8.0, daytime, "clear")
    ny_auto = next(x for x in ny_2km if x["vtype"] == "auto")
    assert 36 <= ny_auto["fare_min"] <= 45

    rap_2km = fe.get_all_fares_for_provider("rapido", 2.0, 8.0, daytime, "clear")
    rap_auto = next(x for x in rap_2km if x["vtype"] == "auto")
    assert 36 <= rap_auto["fare_min"] <= 42

    # 2. Economy Hatchback 4.0 km must respect KA Cat-1 min ₹100
    ola_4km = fe.get_all_fares_for_provider("ola", 4.0, 15.0, daytime, "clear")
    ola_mini = next(x for x in ola_4km if x["vtype"] == "mini")
    assert ola_mini["fare_min"] >= 100

    uber_4km = fe.get_all_fares_for_provider("uber", 4.0, 15.0, daytime, "clear")
    uber_go = next(x for x in uber_4km if x["vtype"] == "ubergoac")
    assert uber_go["fare_min"] >= 100

    # 3. Auto Night surcharge (+50% between 10 PM and 5 AM)
    night = datetime(2026, 12, 22, 23, 30, tzinfo=ZoneInfo("Asia/Kolkata"))
    ny_10km_day = next(x for x in fe.get_all_fares_for_provider("namma_yatri", 10.0, 30.0, daytime, "clear") if x["vtype"] == "auto")
    ny_10km_night = next(x for x in fe.get_all_fares_for_provider("namma_yatri", 10.0, 30.0, night, "clear") if x["vtype"] == "auto")
    assert ny_10km_night["is_night"] is True
    assert ny_10km_night["fare_estimate"] > ny_10km_day["fare_estimate"] * 1.35


def test_pricing_catalog_endpoint():
    resp = client.get("/api/cab/pricing-catalog")
    assert resp.status_code == 200
    data = resp.json()
    assert "₹36" in data["regulations"]["auto_meter"]
    assert set(data["providers"].keys()) == {"namma_yatri", "ola", "uber", "rapido"}


@pytest.mark.parametrize("partner_key", ["uber", "ola", "namma_yatri", "rapido"])
def test_partner_simulation_supply_and_walk_popup_triggers(partner_key):
    resp = client.post("/api/partner/simulation", json={
        "promoted_partner": partner_key,
        "source": "Hosakerehalli Petrol Bunk",
        "destination": "Electronic City",
        "passengers": 1,
        "simulate_walk_gap_m": 650,
    })
    assert resp.status_code == 200
    data = resp.json()
    assert data["simulation_mode"] is True
    assert data["promoted_partner"] == partner_key

    fleet = data["fleet_summary"]
    assert len(fleet) == 4
    promoted = fleet[0]
    competitors = fleet[1:]
    assert promoted["provider_key"] == partner_key
    assert promoted["is_promoted"] is True
    assert all(promoted["vehicle_count"] > c["vehicle_count"] for c in competitors)
    assert all(promoted["nearest_eta_min"] <= c["nearest_eta_min"] for c in competitors)

    triggers = data["conversion_triggers"]
    walk_trig = next(t for t in triggers if t["trigger_type"] == "walk_to_bus_stop")
    assert walk_trig["active"] is True
    assert promoted["provider"] in walk_trig["popup_headline"]
