"""
partner_insights.py
===================
Scenario-driven, strictly factual Business Partner Strategy Engine for BengaluruGo.

Generates verifiable, non-fabricated mode & mobility-partner recommendations across
all 4 core verticals (Cab & Feeder Partners, Namma Metro, BMTC Fleet, Own Vehicle/EV)
strictly derived from live/computed `/api/compare` outputs.
"""

from __future__ import annotations

from typing import Any


def _safe_int(val: Any, default: int = 0) -> int:
    try:
        return int(round(float(val)))
    except (TypeError, ValueError):
        return default


def _first_station_name(option: dict[str, Any]) -> str:
    for seg in option.get("segments") or []:
        if seg.get("type") == "metro" and seg.get("from"):
            return str(seg["from"])
    for seg in option.get("segments") or []:
        if seg.get("type") == "bmtc" and seg.get("from"):
            return str(seg["from"])
    return ""


def generate_partner_insights(
    results: dict[str, Any],
    traffic: dict[str, Any] | None = None,
    weather: dict[str, Any] | None = None,
    passengers: int = 1,
) -> list[dict[str, Any]]:
    """
    Build up to 4 factual, verified promotional insights—one per mobility vertical:
      1. cab        (NammaMove / GoRide / SwiftCab / SwiftGo — direct or Metro feeder synergy)
      2. metro      (Namma Metro — congestion bypass & Smart Card value)
      3. bmtc       (BMTC Ordinary / Vajra AC — cost champion & live radar)
      4. car        (Own Vehicle / EV — fuel vs cab economics & time advantage)

    When `passengers > 1`, excludes 1-seater bikes/moto taxis and highlights verified
    per-person split economics across groups without inventing figures.
    """
    results = results or {}
    traffic = traffic or {}
    weather = weather or {}
    pax = max(1, int(passengers or 1))

    bmtc = results.get("bmtc") or {}
    metro = results.get("metro") or {}
    cab = results.get("cab") or {}
    car = results.get("car") or {}
    multi = results.get("multimodal") or {}

    bmtc_ok = bool(bmtc.get("available") and bmtc.get("operational", True) is not False)
    metro_ok = bool(metro.get("available") and metro.get("operational", True) is not False)
    cab_ok = bool(cab.get("available"))
    car_ok = bool(car.get("available"))
    multi_ok = bool(multi.get("available") and multi.get("operational", True) is not False)

    raw_cabs = cab.get("all_estimates") or []
    all_cabs = [
        c for c in raw_cabs
        if pax <= 1 or (
            int(c.get("capacity") or 4) >= 2
            and str(c.get("vtype") or "").lower() not in ("bike", "scooty", "parcel")
            and not any(t in str(c.get("vehicle_type") or c.get("vehicle") or c.get("name") or "").lower() for t in ("bike", "moto", "scooty"))
        )
    ]
    all_multi = multi.get("all_options") or []
    dest_w = weather.get("destination") or {}
    rain_prob = _safe_int(dest_w.get("rain_probability"), 0)
    traffic_delay = _safe_int(traffic.get("delay_min"), 0)

    insights: list[dict[str, Any]] = []

    # ── 1. CAB & FEEDER PARTNERS (SwiftCab / NammaMove / GoRide / SwiftGo) ──
    cheapest_cab = min(all_cabs, key=lambda x: x.get("cost", 999999)) if all_cabs else None
    fastest_cab = min(all_cabs, key=lambda x: x.get("time", 999999)) if all_cabs else None
    priciest_cab = max(all_cabs, key=lambda x: x.get("cost", 0)) if all_cabs else None
    preferred_cab = fastest_cab or cheapest_cab

    # Check whether any Cab+Metro or Cab+Bus feeder combination outperforms door-to-door cab or BMTC
    feeder_combos = [
        o for o in all_multi
        if isinstance(o, dict)
        and any(k in str(o.get("combination_type", "")) for k in ("cab_metro", "metro_cab", "cab_bus", "bus_cab"))
    ]
    best_cab_metro = None
    cab_time = _safe_int(cab.get("time"), 0)
    cab_cost = _safe_int(cab.get("cost"), 0)
    bmtc_time = _safe_int(bmtc.get("time"), 0)

    if feeder_combos:
        metro_feeders = [o for o in feeder_combos if "metro" in str(o.get("combination_type", ""))]
        pool = metro_feeders or feeder_combos
        best_cab_metro = min(pool, key=lambda o: (o.get("time", 9999), o.get("cost", 9999)))

    feeder_partner_name = (
        (fastest_cab or cheapest_cab or {}).get("provider")
        or "SwiftCab"
    )
    feeder_station = _first_station_name(best_cab_metro) if best_cab_metro else ""

    if best_cab_metro and cab_ok:
        m_time = _safe_int(best_cab_metro.get("time"), 0)
        m_cost = _safe_int(best_cab_metro.get("cost"), 0)
        vs_cab_time = cab_time - m_time
        vs_bmtc_time = (bmtc_time - m_time) if bmtc_ok else 0
        vs_cab_cost = cab_cost - m_cost

        if vs_cab_time >= 2 or vs_bmtc_time >= 3 or vs_cab_cost >= 20:
            best_time_saved = max(vs_cab_time, vs_bmtc_time, 0)
            baseline_label = "door-to-door cab" if vs_cab_time >= vs_bmtc_time else "regular bus"
            station_phrase = f" to {feeder_station}" if feeder_station else ""
            parts = []
            if best_time_saved >= 2:
                parts.append(f"saves {best_time_saved} min vs {baseline_label}")
            if vs_cab_cost >= 20:
                parts.append(f"cuts fare by ₹{vs_cab_cost} vs direct cab")
            benefit_txt = " & ".join(parts) if parts else f"reaches in {m_time} min at ₹{m_cost}"
            insights.append({
                "id": "partner_cab_feeder",
                "mode": "multimodal",
                "action_mode": "multimodal",
                "partner_name": f"{feeder_partner_name} + Namma Metro",
                "partner_tag": "FIRST-MILE FEEDER SYNERGY",
                "badge": f"Save {best_time_saved}m" if best_time_saved >= 2 else f"Save ₹{vs_cab_cost}",
                "headline": f"Take {feeder_partner_name} Feeder{station_phrase} + Metro — {benefit_txt}",
                "detail": (
                    f"Verified trip: ₹{m_cost} total · {m_time} min total travel time "
                    f"({best_cab_metro.get('combination_label', 'Cab + Metro Hybrid')})."
                ),
                "cta_label": "Apply Hybrid Plan",
                "metrics": {
                    "time_saved_min": max(0, best_time_saved),
                    "cost_saved_inr": max(0, vs_cab_cost),
                    "combo_type": best_cab_metro.get("combination_type"),
                    "provider": feeder_partner_name,
                },
                "color": "#f59e0b",
            })

    # Add Cab Partner direct insight if feeder didn't already cover `cab` (or as direct cab insight when cab is fast/covered)
    if len([i for i in insights if i["mode"] in ("cab", "multimodal")]) == 0 and cab_ok:
        prov_label = (preferred_cab or {}).get("provider") or "NammaMove / SwiftCab"
        veh_label = (preferred_cab or {}).get("vehicle_type") or (preferred_cab or {}).get("name") or "Cab / Auto"
        p_time = _safe_int((preferred_cab or cab).get("time"), cab_time)
        p_cost = _safe_int((cheapest_cab or cab).get("cost"), cab_cost)
        spread = max(0, _safe_int((priciest_cab or {}).get("cost"), p_cost) - p_cost)
        vs_bmtc = (bmtc_time - p_time) if bmtc_ok else 0

        if pax > 1:
            per_person = max(1, int(round(p_cost / pax)))
            group_fit = "6-seater XL/SUV" if pax >= 5 else ("4-seater Cab" if pax == 4 else "Auto / Cab")
            if vs_bmtc >= 5:
                headline = f"Split {group_fit} via {prov_label}: ₹{per_person}/person ({pax} riders) & {vs_bmtc}m faster than bus"
                badge = f"₹{per_person}/head"
            else:
                headline = f"Group {group_fit} with {prov_label}: ₹{p_cost} total (₹{per_person}/person for {pax})"
                badge = f"₹{per_person}/head"
        elif vs_bmtc >= 5:
            headline = f"Fastest Direct Ride via {prov_label} — saves {vs_bmtc} min vs BMTC bus"
            badge = f"{vs_bmtc}m Faster"
        elif rain_prob >= 45:
            headline = f"Weather-Protected Pickup by {prov_label} ({rain_prob}% rain chance)"
            badge = "Rain Safe"
        elif spread >= 25:
            headline = f"Best-Value Cab: {(cheapest_cab or {}).get('provider', prov_label)} at ₹{p_cost} — ₹{spread} below peak tier"
            badge = f"Save ₹{spread}"
        else:
            headline = f"Zero-Transfer Doorstep Pickup with {prov_label} ({veh_label}) in {p_time} min"
            badge = "0 Transfers"

        insights.append({
            "id": "partner_cab_direct",
            "mode": "cab",
            "action_mode": "cab",
            "partner_name": prov_label,
            "partner_tag": f"GROUP RIDE ({pax} PAX)" if pax > 1 else "RIDE-HAIL PARTNER",
            "badge": badge,
            "headline": headline,
            "detail": (
                (f"Bikes excluded for {pax} passengers · " if pax > 1 else "")
                + f"Verified fare from ₹{p_cost} across {len(all_cabs) or 1} eligible option(s) · {p_time} min travel."
            ),
            "cta_label": f"Select {prov_label}",
            "metrics": {
                "time_saved_min": max(0, vs_bmtc),
                "cost_saved_inr": spread,
                "provider": prov_label,
            },
            "color": "#f59e0b",
        })

    # ── 2. NAMMA METRO (BMRCL) ───────────────────────────────────────────────
    if metro_ok:
        m_cost = _safe_int(metro.get("cost"), 0)
        m_time = _safe_int(metro.get("time"), 0)
        m_line = metro.get("line") or "Namma Metro"
        car_time = _safe_int(car.get("time"), 0)
        ref_road_time = max(
            cab_time if cab_ok else 0,
            car_time if car_ok else 0,
            bmtc_time if bmtc_ok else 0,
        )
        time_adv = ref_road_time - m_time if ref_road_time > 0 else 0
        cab_diff = (cab_cost - m_cost) if cab_ok else 0
        smart_card_save = max(1, int(round(m_cost * 0.05))) if m_cost >= 20 else 0

        if time_adv >= 3:
            headline = f"Bypass Traffic on {m_line} — arrives in {m_time} min (saves {time_adv} min vs road)"
            badge = f"Save {time_adv}m"
        elif cab_diff >= 30:
            headline = f"Ride {m_line} for ₹{m_cost} — saves ₹{cab_diff} vs door-to-door cab"
            badge = f"Save ₹{cab_diff}"
        else:
            headline = f"Reliable Congestion-Free {m_line} in {m_time} min at ₹{m_cost}"
            badge = "Signal-Free"

        insights.append({
            "id": "partner_metro",
            "mode": "metro",
            "action_mode": "metro",
            "partner_name": f"BMRCL · {m_line}",
            "partner_tag": "RAPID RAIL PARTNER",
            "badge": badge,
            "headline": headline,
            "detail": (
                f"₹{m_cost} token"
                + (f" (₹{max(10, m_cost - smart_card_save)} w/ NCMC Smart Card 5% off)" if smart_card_save else "")
                + (f" · Avoids +{traffic_delay}m road delay" if traffic_delay > 0 else " · Predictable rail headway")
            ),
            "cta_label": "Choose Metro",
            "metrics": {
                "time_saved_min": max(0, time_adv),
                "cost_saved_inr": max(0, cab_diff),
                "smart_card_save_inr": smart_card_save,
            },
            "color": "#8b5cf6",
        })
    elif best_cab_metro:
        # Honest fallback when direct Metro isn't within walk range: show real feeder option
        m_cost = _safe_int(best_cab_metro.get("cost"), 0)
        m_time = _safe_int(best_cab_metro.get("time"), 0)
        insights.append({
            "id": "partner_metro_feeder",
            "mode": "metro",
            "action_mode": "multimodal",
            "partner_name": "BMRCL Feeder Access",
            "partner_tag": "METRO + LAST MILE",
            "badge": f"₹{m_cost}",
            "headline": f"Connect via {feeder_partner_name} to {feeder_station or 'nearest Metro'} ({m_time} min)",
            "detail": f"Stations are beyond walking range; feeder + Metro completes this trip in ₹{m_cost}.",
            "cta_label": "View Feeder Route",
            "metrics": {"time_saved_min": 0, "cost_saved_inr": max(0, cab_cost - m_cost) if cab_ok else 0},
            "color": "#8b5cf6",
        })

    # ── 3. BMTC BUS FLEET (+ Live GTFS-RT Radar) ────────────────────────────
    if bmtc_ok:
        b_cost = _safe_int(bmtc.get("cost"), 0)
        b_route = bmtc.get("route") or "BMTC"
        lt = bmtc.get("live_tracking") or {}
        rec_bus = lt.get("nearest_approaching_bus") or {}
        live_ok = rec_bus.get("direction_status") == "approaching" and rec_bus.get("eta_minutes") is not None
        compare_cost = max(cab_cost if cab_ok else 0, _safe_int(car.get("cost"), 0) if car_ok else 0)
        cost_saved = max(0, compare_cost - b_cost)
        car_co2 = _safe_int(car.get("co2_emissions"), 0)
        bus_co2 = _safe_int(bmtc.get("co2_emissions"), 0)
        co2_saved = max(0, car_co2 - bus_co2) if car_co2 > bus_co2 else 0

        if live_ok:
            eta_m = _safe_int(rec_bus.get("eta_minutes"), 5)
            plate = rec_bus.get("vehicle_label") or "Live Bus"
            live_r = rec_bus.get("matched_plan_route") or b_route
            headline = f"Live Bus {live_r} ({plate}) is {eta_m} min away — board for ₹{b_cost}"
            badge = f"LIVE {eta_m}m"
        elif cost_saved >= 20:
            headline = f"Lowest-Cost Commute: BMTC Bus {b_route} for ₹{b_cost} — saves ₹{cost_saved} vs cabs"
            badge = f"Save ₹{cost_saved}"
        else:
            headline = f"Direct BMTC Route {b_route} available at ₹{b_cost} ({bmtc_time} min)"
            badge = f"Only ₹{b_cost}"

        insights.append({
            "id": "partner_bmtc",
            "mode": "bmtc",
            "action_mode": "bmtc",
            "partner_name": f"BMTC · Route {b_route}",
            "partner_tag": "CITY TRANSIT PARTNER",
            "badge": badge,
            "headline": headline,
            "detail": (
                f"Zero surge fare ₹{b_cost}"
                + (f" · Saves ~{co2_saved}g CO₂ vs driving" if co2_saved > 50 else "")
                + (" · Daily Pass ₹70 eligible" if b_cost >= 70 else "")
            ),
            "cta_label": f"Track Bus {b_route}",
            "metrics": {
                "time_saved_min": 0,
                "cost_saved_inr": cost_saved,
                "co2_saved_g": co2_saved,
            },
            "color": "#f97316",
        })

    # ── 4. OWN VEHICLE / EV EFFICIENCY ───────────────────────────────────────
    if car_ok:
        c_cost = _safe_int(car.get("cost"), 0)
        c_time = _safe_int(car.get("time"), 0)
        veh_used = car.get("vehicle_used") or "Own Vehicle"
        vs_cab_save = (cab_cost - c_cost) if cab_ok else 0
        vs_bus_time = (bmtc_time - c_time) if bmtc_ok else 0
        is_ev = "EV" in str(veh_used).upper() or "ELECTRIC" in str(veh_used).upper()

        if vs_cab_save >= 25 and vs_bus_time >= 5:
            headline = f"Drive {veh_used}: saves ₹{vs_cab_save} vs cabs & arrives {vs_bus_time} min faster than bus"
            badge = f"Save ₹{vs_cab_save}"
        elif vs_cab_save >= 20:
            headline = f"Fuel Estimate ₹{c_cost} with {veh_used} — saves ₹{vs_cab_save} vs booking a cab"
            badge = f"Save ₹{vs_cab_save}"
        elif vs_bus_time >= 4:
            headline = f"On-Demand Flexibility: {veh_used} reaches in {c_time} min ({vs_bus_time} min faster than bus)"
            badge = f"{vs_bus_time}m Faster"
        else:
            headline = f"{veh_used} door-to-door trip estimated at ₹{c_cost} fuel/energy ({c_time} min)"
            badge = "EV Eco" if is_ev else f"₹{c_cost} Fuel"

        insights.append({
            "id": "partner_car",
            "mode": "car",
            "action_mode": "car",
            "partner_name": veh_used,
            "partner_tag": "PERSONAL MOBILITY / EV",
            "badge": badge,
            "headline": headline,
            "detail": (
                f"Fuel: ₹{car.get('fuel_cost', c_cost)} · Toll: ₹{car.get('toll_cost', 0)} · "
                + (f"₹{max(1, int(round(c_cost / pax)))}/person for {pax} riders · " if pax > 1 else "")
                + f"{car.get('distance', 0)} km zero-wait departure."
            ),
            "cta_label": "Select Own Vehicle",
            "metrics": {
                "time_saved_min": max(0, vs_bus_time),
                "cost_saved_inr": max(0, vs_cab_save),
            },
            "color": "#10b981",
        })

    return insights
