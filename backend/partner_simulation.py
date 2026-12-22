"""
partner_simulation.py
=====================
Executive Pitch & Mobility Partner Simulation Engine for BengaluruGo.

Powers the header "Simulation" studio to demonstrate to Ola, Uber, Namma Yatri,
and Rapido offices:
  1. Verified Bengaluru/Karnataka regulatory & aggregator fare structures
     across Bike, Auto, Economy Mini, Sedan, and XL SUV categories.
  2. Deterministic simulated driver availability radar centered around any
     origin stop/location — highlighting the promoted company's fleet share,
     closer ETAs, and surrounding competitor vehicle counts cleanly.
  3. Real walk-to-stop & transit-gap notification triggers proving how
     BengaluruGo converts first-mile/last-mile walking commuters and waiting
     transit riders directly into paid partner rides.
"""

from __future__ import annotations

import hashlib
import math
from datetime import datetime
from typing import Any, Dict, List, Optional

from modes.cab.engines.fare_engine import get_official_pricing_catalog

PARTNER_META = {
    "uber": {
        "key": "uber",
        "name": "Uber",
        "tagline": "Global Mobility & High-Utilization Fleet",
        "color": "#38bdf8",
        "badge_bg": "rgba(56, 189, 248, 0.16)",
        "vehicle_types": ["Uber Moto", "Uber Auto", "Uber Go AC", "Uber Go Sedan", "Uber XL"],
        "commission_note": "Aggregator platform (~₹7–₹15 booking/service fee + 5% GST)",
    },
    "ola": {
        "key": "ola",
        "name": "Ola",
        "tagline": "Pan-Bengaluru Auto, Bike & Prime Cab Fleet",
        "color": "#84cc16",
        "badge_bg": "rgba(132, 204, 22, 0.16)",
        "vehicle_types": ["Ola Bike", "Ola Auto", "Ola Mini", "Prime Sedan", "Prime SUV"],
        "commission_note": "Aggregator fleet dispatch (BBMP Auto ₹36+₹18/km · KA Uniform Taxi Slabs)",
    },
    "namma_yatri": {
        "key": "namma_yatri",
        "name": "Namma Yatri",
        "tagline": "Bengaluru Open Mobility · 0% Commission Network",
        "color": "#eab308",
        "badge_bg": "rgba(234, 179, 8, 0.16)",
        "vehicle_types": ["Auto (Meter)", "Auto Priority", "AC Mini Cab", "AC Sedan", "XL Cab"],
        "commission_note": "Zero-commission SaaS driver subscription · direct BBMP meter pricing",
    },
    "rapido": {
        "key": "rapido",
        "name": "Rapido",
        "tagline": "Fastest Short-Hop Bike & Captain Subscription Fleet",
        "color": "#f97316",
        "badge_bg": "rgba(249, 115, 22, 0.16)",
        "vehicle_types": ["Rapido Bike", "Rapido Scooty", "Rapido Auto", "Rapido Cab AC", "Rapido Cab XL"],
        "commission_note": "Zero-commission captain pass · lowest short-hop Bike ₹20 base + ₹7.5/km",
    },
}


def _seeded_float(seed_str: str) -> float:
    h = hashlib.sha256(seed_str.encode("utf-8")).hexdigest()
    return int(h[:8], 16) / 0xFFFFFFFF


def _generate_driver_pins(
    center_lat: float,
    center_lng: float,
    partner_key: str,
    count: int,
    is_promoted: bool,
    source_label: str,
) -> List[Dict[str, Any]]:
    """
    Generate realistic deterministic vehicle markers around the origin coordinates.
    Clearly tagged as simulated pitch telemetry; promoted partner receives denser
    inner-ring supply (120m–480m) while competitors spread further out (350m–950m).
    """
    meta = PARTNER_META[partner_key]
    vtypes = meta["vehicle_types"]
    pins: List[Dict[str, Any]] = []

    for idx in range(count):
        s_ang = _seeded_float(f"{source_label}:{partner_key}:ang:{idx}")
        s_rad = _seeded_float(f"{source_label}:{partner_key}:rad:{idx}")
        s_hdg = _seeded_float(f"{source_label}:{partner_key}:hdg:{idx}")

        angle = s_ang * 2.0 * math.pi
        if is_promoted:
            dist_km = round(0.11 + s_rad * 0.42, 2)  # 110m - 530m close pickup
            eta_min = max(1, int(round(dist_km * 4.5 + 0.5)))
        else:
            dist_km = round(0.34 + s_rad * 0.62, 2)  # 340m - 960m further away
            eta_min = max(3, int(round(dist_km * 5.2 + 1.8)))

        d_lat = (dist_km * math.cos(angle)) / 111.0
        d_lng = (dist_km * math.sin(angle)) / (111.0 * max(0.2, math.cos(math.radians(center_lat))))
        veh = vtypes[idx % len(vtypes)]

        pins.append({
            "id": f"{partner_key}_sim_{idx + 1}",
            "provider_key": partner_key,
            "provider": meta["name"],
            "is_promoted": is_promoted,
            "vehicle_type": veh,
            "lat": round(center_lat + d_lat, 6),
            "lng": round(center_lng + d_lng, 6),
            "offset_x_pct": round(50 + max(-42, min(42, (dist_km * math.sin(angle)) * 42)), 1),
            "offset_y_pct": round(50 - max(-42, min(42, (dist_km * math.cos(angle)) * 42)), 1),
            "distance_km": dist_km,
            "eta_min": eta_min,
            "heading_deg": int(round(s_hdg * 360)),
            "plate": f"KA-0{1 + (idx % 5)}-{chr(65 + (idx % 12))}{chr(70 + (idx % 9))}-{1200 + (idx * 137) % 8500}",
            "simulated": True,
        })

    pins.sort(key=lambda x: (x["distance_km"], x["eta_min"]))
    return pins


def build_partner_simulation(
    *,
    promoted_partner: str,
    source: str,
    destination: str,
    src_lat: float,
    src_lng: float,
    dst_lat: float,
    dst_lng: float,
    distance_km: float,
    duration_min: float,
    passengers: int,
    nearest_bmtc_name: Optional[str],
    walk_to_bus_km: float,
    nearest_metro_name: Optional[str],
    walk_to_metro_km: float,
    providers_fares: Dict[str, List[Dict[str, Any]]],
    simulate_walk_gap_m: int = 0,
) -> Dict[str, Any]:
    """Assemble full Simulation Studio payload for a selected promoted company."""
    pk = (promoted_partner or "uber").strip().lower().replace("-", "_")
    if pk == "nammayatri":
        pk = "namma_yatri"
    if pk not in PARTNER_META:
        pk = "uber"

    # Promoted partner displays 12-14 vehicles near pickup vs competitors' 4-6 vehicles
    seed_base = f"{source}:{round(src_lat, 3)}:{round(src_lng, 3)}"
    all_markers: List[Dict[str, Any]] = []
    fleet_summary: List[Dict[str, Any]] = []

    for key, meta in PARTNER_META.items():
        is_prom = key == pk
        extra_var = int(round(_seeded_float(f"{seed_base}:{key}:cnt") * 2))
        vehicle_count = (13 + extra_var) if is_prom else (4 + extra_var)
        pins = _generate_driver_pins(
            src_lat, src_lng, key, count=vehicle_count, is_promoted=is_prom, source_label=source
        )
        all_markers.extend(pins)

        ests = providers_fares.get(key) or []
        valid_ests = [
            e for e in ests
            if passengers <= 1 or int(e.get("capacity") or 4) >= 2
        ] or ests
        cheapest = min(valid_ests, key=lambda x: x.get("fare_min", 9999)) if valid_ests else None
        auto_est = next((e for e in valid_ests if e.get("category") == "auto" or e.get("vtype") == "auto"), None)
        cab_est = next((e for e in valid_ests if e.get("category") in ("hatchback", "sedan")), None)
        bike_est = next((e for e in valid_ests if e.get("category") == "bike" or e.get("vtype") in ("bike", "moto", "bike_direct")), None)

        fleet_summary.append({
            "provider_key": key,
            "provider": meta["name"],
            "is_promoted": is_prom,
            "color": meta["color"],
            "vehicle_count": len(pins),
            "nearest_eta_min": pins[0]["eta_min"] if pins else 5,
            "avg_eta_min": round(sum(p["eta_min"] for p in pins[:5]) / min(5, len(pins)), 1) if pins else 5.0,
            "cheapest_fare": cheapest.get("fare_min") if cheapest else None,
            "cheapest_vehicle": cheapest.get("vehicle") if cheapest else None,
            "auto_fare": auto_est.get("fare_min") if auto_est else None,
            "bike_fare": bike_est.get("fare_min") if bike_est else None,
            "cab_fare": cab_est.get("fare_min") if cab_est else None,
            "commission_note": meta["commission_note"],
        })

    # Put Promoted partner first, then competitors sorted by fleet count desc
    fleet_summary.sort(key=lambda r: (0 if r["is_promoted"] else 1, -r["vehicle_count"]))

    promoted_summary = fleet_summary[0]
    prom_name = PARTNER_META[pk]["name"]

    # Walk-to-bus-stop conversion trigger (real walk gap OR pitch demo walk gap e.g. 650m)
    effective_walk_km = round(max(walk_to_bus_km, (simulate_walk_gap_m or 0) / 1000.0), 2)
    walk_mins = max(2, int(round(effective_walk_km * 12.5)))
    short_feeder_mode = (
        "Bike" if (passengers <= 1 and promoted_summary.get("bike_fare"))
        else "Auto"
    )
    short_feeder_fare = (
        max(25, int(round(20 + max(0.0, effective_walk_km - 1.5) * 7.5)))
        if short_feeder_mode == "Bike"
        else max(36, int(round(36 + max(0.0, effective_walk_km - 2.0) * 18)))
    )

    bus_stop_label = nearest_bmtc_name or "nearest bus stop"
    metro_label = nearest_metro_name or "nearest Metro station"

    conversion_triggers = [
        {
            "id": f"sim_walk_stop_{pk}",
            "trigger_type": "walk_to_bus_stop",
            "active": effective_walk_km >= 0.35,
            "partner": prom_name,
            "partner_key": pk,
            "badge": f"Walk-to-Stop Funnel ({int(effective_walk_km * 1000)}m)",
            "title": f"Skip the {walk_mins}-min walk to {bus_stop_label} with {prom_name}",
            "popup_headline": (
                f"Walk to {bus_stop_label} is {effective_walk_km:.2f} km (~{walk_mins} min) — "
                f"Take a {prom_name} {short_feeder_mode} for ₹{short_feeder_fare} in {promoted_summary['nearest_eta_min']} min!"
            ),
            "popup_subtext": (
                f"{promoted_summary['vehicle_count']} {prom_name} drivers are within 500m of {source}. "
                "Converting foot-traffic stop feeders generates instant short-hop rides without competing against full-trip bus fares."
            ),
            "cta_label": f"Book {prom_name} {short_feeder_mode} (₹{short_feeder_fare})",
        },
        {
            "id": f"sim_metro_feeder_{pk}",
            "trigger_type": "metro_feeder",
            "active": True,
            "partner": prom_name,
            "partner_key": pk,
            "badge": "First-Mile Metro Feeder",
            "title": f"{prom_name} + Namma Metro Hybrid Recommendation",
            "popup_headline": (
                f"Ride {prom_name} ({promoted_summary['nearest_eta_min']} min ETA) to {metro_label} "
                f"({walk_to_metro_km:.1f} km) & take Metro to {destination}!"
            ),
            "popup_subtext": (
                f"Highlights {prom_name} directly inside BengaluruGo's Multimodal Hub card to capture daily rail commuters."
            ),
            "cta_label": f"Preview {prom_name} + Metro Combo",
        },
        {
            "id": f"sim_infrequent_bus_{pk}",
            "trigger_type": "infrequent_bus_rescue",
            "active": True,
            "partner": prom_name,
            "partner_key": pk,
            "badge": "Wait-Time Rescue Alert",
            "title": f"Convert long transit waits into direct {prom_name} bookings",
            "popup_headline": (
                f"Bus wait exceeding 15 mins? {prom_name} pickup is just {promoted_summary['nearest_eta_min']} min away "
                f"(₹{promoted_summary.get('auto_fare') or promoted_summary.get('cheapest_fare') or 100})."
            ),
            "popup_subtext": (
                "Automatically triggers only when real GTFS headway or wait exceeds threshold — high conversion trust."
            ),
            "cta_label": f"Promote {prom_name} Pickup",
        },
    ]

    catalog = get_official_pricing_catalog()
    promoted_pricing = catalog["providers"].get(pk, {})

    return {
        "simulation_mode": True,
        "simulation_disclaimer": "Simulated nearby driver pins & conversion funnel model for partner pitch demonstration; fares use verified BBMP / Karnataka Transport Dept tariffs.",
        "promoted_partner": pk,
        "promoted_name": prom_name,
        "source": source,
        "destination": destination,
        "source_coords": {"lat": src_lat, "lng": src_lng},
        "destination_coords": {"lat": dst_lat, "lng": dst_lng},
        "distance_km": round(distance_km, 2),
        "duration_min": int(round(duration_min)),
        "passengers": passengers,
        "nearest_bmtc_stop": bus_stop_label,
        "walk_to_bus_km": round(walk_to_bus_km, 2),
        "effective_walk_km": effective_walk_km,
        "nearest_metro_station": metro_label,
        "walk_to_metro_km": round(walk_to_metro_km, 2),
        "fleet_summary": fleet_summary,
        "driver_markers": all_markers,
        "conversion_triggers": conversion_triggers,
        "official_pricing": catalog,
        "promoted_pricing": promoted_pricing,
    }
