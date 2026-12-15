"""Unit tests verifying factual, non-fabricated Business Partner Insights across all 4 mobility modes."""

from backend.partner_insights import generate_partner_insights


def test_partner_insights_covers_all_four_modes_and_exact_feeder_delta():
    results = {
        "bmtc": {
            "available": True,
            "mode": "bmtc",
            "time": 52,
            "cost": 25,
            "route": "410-AB",
            "co2_emissions": 320,
            "live_tracking": {
                "nearest_approaching_bus": {
                    "direction_status": "approaching",
                    "eta_minutes": 4,
                    "vehicle_label": "KA51AK7324",
                    "matched_plan_route": "410-AB",
                }
            },
        },
        "metro": {
            "available": True,
            "mode": "metro",
            "time": 26,
            "cost": 40,
            "line": "Purple Line",
        },
        "cab": {
            "available": True,
            "mode": "cab",
            "time": 44,
            "cost": 310,
            "all_estimates": [
                {"provider": "SwiftCab", "vehicle_type": "Cab Mini", "cost": 310, "time": 44},
                {"provider": "NammaMove", "vehicle_type": "Auto", "cost": 185, "time": 48},
            ],
        },
        "car": {
            "available": True,
            "mode": "car",
            "time": 42,
            "cost": 145,
            "fuel_cost": 145,
            "toll_cost": 0,
            "distance": 14.5,
            "vehicle_used": "Tata Nexon EV",
            "co2_emissions": 1400,
        },
        "multimodal": {
            "available": True,
            "mode": "multimodal",
            "all_options": [
                {
                    "combination_type": "cab_metro_walk",
                    "combination_label": "Auto/Cab + Metro + Walk",
                    "time": 34,
                    "cost": 115,
                    "segments": [
                        {"type": "cab", "from": "Origin", "to": "Mysore Road Metro Station"},
                        {"type": "metro", "from": "Mysore Road Metro Station", "to": "MG Road"},
                    ],
                }
            ],
        },
    }

    insights = generate_partner_insights(
        results,
        traffic={"delay_min": 12, "level": "HIGH"},
        weather={"destination": {"rain_probability": 20}},
    )

    modes_covered = {item["mode"] for item in insights}
    assert {"multimodal", "metro", "bmtc", "car"} <= modes_covered

    feeder = next(i for i in insights if i["mode"] == "multimodal")
    # Cab = 44m, BMTC = 52m, Cab+Metro = 34m -> saves 18m vs bus & ₹195 vs direct cab (310 - 115)
    assert feeder["metrics"]["time_saved_min"] == 18
    assert feeder["metrics"]["cost_saved_inr"] == 195
    assert "SwiftCab" in feeder["headline"]
    assert "Mysore Road Metro Station" in feeder["headline"]
    assert "saves 18 min" in feeder["headline"]

    metro = next(i for i in insights if i["mode"] == "metro")
    assert metro["metrics"]["time_saved_min"] == 26  # 52 - 26 vs BMTC road time
    assert metro["metrics"]["smart_card_save_inr"] == 2  # 5% of ₹40

    bmtc = next(i for i in insights if i["mode"] == "bmtc")
    assert "LIVE 4m" == bmtc["badge"]
    assert "KA51AK7324" in bmtc["headline"]

    car = next(i for i in insights if i["mode"] == "car")
    assert car["metrics"]["cost_saved_inr"] == 165  # 310 - 145 vs cab


def test_partner_insights_no_fake_numbers_when_modes_unavailable():
    results = {
        "bmtc": {"available": False, "mode": "bmtc"},
        "metro": {"available": False, "mode": "metro"},
        "cab": {
            "available": True,
            "mode": "cab",
            "time": 25,
            "cost": 190,
            "all_estimates": [
                {"provider": "GoRide", "vehicle_type": "Cab", "cost": 190, "time": 25},
                {"provider": "SwiftCab", "vehicle_type": "Premier", "cost": 260, "time": 24},
            ],
        },
        "car": {"available": False, "mode": "car"},
        "multimodal": {"available": False, "mode": "multimodal"},
    }

    insights = generate_partner_insights(results, traffic={"delay_min": 0}, weather={"destination": {"rain_probability": 60}})
    assert len(insights) == 1
    assert insights[0]["mode"] == "cab"
    assert insights[0]["metrics"]["provider"] == "SwiftCab"
    assert "rain" in insights[0]["headline"].lower()
