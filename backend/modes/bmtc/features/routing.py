"""
features/routing.py
===================
High-level routing API consumed by the UI.
"""

from __future__ import annotations

from datetime import datetime, timedelta
from functools import lru_cache
from math import atan2, cos, radians, sin, sqrt

import pandas as pd

from core.config import WAITING_TIME, TRANSFER_TIME, FAST_QUERY_MODE
from core.config import GTFS_TRIPS, GTFS_ROUTES
from core.loader import stops_df, _rev_df, canonical_stop_name
from core.stops import get_route_stop_list


def _load_route_trips() -> dict[str, int]:
    try:
        trips_df = pd.read_csv(GTFS_TRIPS, dtype={"route_id": str, "trip_id": str})
        routes_df = pd.read_csv(GTFS_ROUTES, dtype={"route_id": str, "route_short_name": str})
        merged = trips_df.merge(routes_df[["route_id", "route_short_name"]], on="route_id", how="left")
        res = merged.groupby("route_short_name").size().to_dict()
        for k, v in list(res.items()):
            if isinstance(k, str):
                res[k.upper()] = v
                res[k.replace("-", "").upper()] = v
        return res
    except Exception:
        return {}


_route_trips = _load_route_trips()


def _haversine(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    radius_km = 6371
    dlat = radians(lat2 - lat1)
    dlon = radians(lon2 - lon1)
    a = sin(dlat / 2) ** 2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(dlon / 2) ** 2
    return 2 * radius_km * atan2(sqrt(a), sqrt(1 - a))


def _normalize_search_start_time(dt: datetime | None = None) -> datetime:
    dt = dt or datetime.now()
    minutes = dt.hour * 60 + dt.minute
    if minutes < 5 * 60:
        return dt.replace(hour=5, minute=0, second=0, microsecond=0)
    if minutes > 23 * 60 + 30:
        next_day = dt + timedelta(days=1)
        return next_day.replace(hour=5, minute=0, second=0, microsecond=0)
    return dt


def _bus_speed_kmh(dt: datetime) -> float:
    hour = dt.hour
    if (7 <= hour < 10) or (17 <= hour < 21):
        return 10.0
    if 10 <= hour < 17:
        return 20.0
    return 35.0


_combined_routes_df = pd.concat([stops_df, _rev_df], ignore_index=True) if not _rev_df.empty else stops_df
_sorted_routes_df = _combined_routes_df.sort_values(["route_no", "stop_sequence"])
_direct_route_index: list[dict] = []
_direct_route_index_map: dict[str, dict] = {}
_routes_by_stop: dict[str, list[dict]] = {}
_stop_coord_map: dict[str, tuple[float, float]] = {}

_r_nos = _sorted_routes_df["route_no"].astype(str).values
_s_norms = _sorted_routes_df["stop_norm"].values
_lats = _sorted_routes_df["latitude"].values
_lngs = _sorted_routes_df["longitude"].values

_n_rows = len(_sorted_routes_df)
_curr_i = 0
while _curr_i < _n_rows:
    _r = _r_nos[_curr_i]
    _start_i = _curr_i
    while _curr_i < _n_rows and _r_nos[_curr_i] == _r:
        _curr_i += 1
    _end_i = _curr_i

    _norms = _s_norms[_start_i:_end_i].tolist()
    _sub_lats = _lats[_start_i:_end_i]
    _sub_lngs = _lngs[_start_i:_end_i]

    _cumulative_km = [0.0]
    for _j in range(len(_norms) - 1):
        # Stop-to-stop straight-line chords underestimate arterial road curves (~1.10x)
        _cumulative_km.append(
            _cumulative_km[-1] + (_haversine(_sub_lats[_j], _sub_lngs[_j], _sub_lats[_j + 1], _sub_lngs[_j + 1]) * 1.10)
        )

    _positions: dict[str, list[int]] = {}
    for _idx, _stop_norm in enumerate(_norms):
        _positions.setdefault(_stop_norm, []).append(_idx)
        if "hoskerehalli" in _stop_norm:
            _positions.setdefault(_stop_norm.replace("hoskerehalli", "hosakerehalli"), []).append(_idx)
        elif "hosakerehalli" in _stop_norm:
            _positions.setdefault(_stop_norm.replace("hosakerehalli", "hoskerehalli"), []).append(_idx)

    _route_info = {
        "route_no": _r,
        "base_route": _r.replace("_REV", ""),
        "norms": _norms,
        "positions": _positions,
        "stop_set": set(_norms),
        "cumulative_km": _cumulative_km,
        "coords": list(zip(_sub_lats, _sub_lngs)),
    }
    _direct_route_index.append(_route_info)
    _direct_route_index_map[_r] = _route_info
    for _stop_norm in _positions:
        _routes_by_stop.setdefault(_stop_norm, []).append(_route_info)
        if _stop_norm not in _stop_coord_map:
            _first_idx = _positions[_stop_norm][0]
            _stop_coord_map[_stop_norm] = (float(_sub_lats[_first_idx]), float(_sub_lngs[_first_idx]))
        if "hoskerehalli" in _stop_norm:
            alt_norm = _stop_norm.replace("hoskerehalli", "hosakerehalli")
            _routes_by_stop.setdefault(alt_norm, []).append(_route_info)
            _stop_coord_map.setdefault(alt_norm, _stop_coord_map[_stop_norm])
        elif "hosakerehalli" in _stop_norm:
            alt_norm = _stop_norm.replace("hosakerehalli", "hoskerehalli")
            _routes_by_stop.setdefault(alt_norm, []).append(_route_info)
            _stop_coord_map.setdefault(alt_norm, _stop_coord_map[_stop_norm])

import gc as _gc
del _combined_routes_df, _sorted_routes_df, _r_nos, _s_norms, _lats, _lngs
_gc.collect()


_other_buses_cache: dict[tuple[str, str], list[str]] = {}

def get_other_buses_fast(src_norm: str, dst_norm: str, current_route: str) -> list[str]:
    """Get list of other routes connecting src_norm and dst_norm directly."""
    cache_key = (src_norm, dst_norm)
    if cache_key in _other_buses_cache:
        direct_routes = _other_buses_cache[cache_key]
    else:
        src_routes = _routes_by_stop.get(src_norm, [])
        dst_route_ids = {id(r) for r in _routes_by_stop.get(dst_norm, [])}
        
        direct_routes = []
        for r in src_routes:
            if id(r) not in dst_route_ids:
                continue
            base = r["base_route"]
            for si in _route_stop_positions(r, src_norm):
                later_dst = [di for di in _route_stop_positions(r, dst_norm) if si < di]
                if later_dst:
                    if base not in direct_routes:
                        direct_routes.append(base)
        _other_buses_cache[cache_key] = direct_routes
        
    routes = [r for r in direct_routes if r != current_route]
    # Sort by trips descending
    routes.sort(key=lambda b: (-_route_trips.get(b, 0), b))
    return routes


def _estimate_segment_fast(
    route_info: dict,
    start: str,
    end: str,
    start_time: datetime | None = None,
    trips_per_day: int = 0,
) -> dict | None:
    from features.fare import segment_fare_breakdown
    import hashlib

    start_positions = _route_stop_positions(route_info, start)
    end_positions   = _route_stop_positions(route_info, end)
    pairs = [(si, di) for si in start_positions for di in end_positions if si < di]
    if not pairs:
        return None
    start_idx, end_idx = min(pairs, key=lambda pair: pair[1] - pair[0])
    segment_distance   = route_info["cumulative_km"][end_idx] - route_info["cumulative_km"][start_idx]
    sub_norms          = route_info["norms"][start_idx:end_idx + 1]

    now_dt     = start_time or datetime.now()
    route_no   = route_info.get("route_no", "")
    base_route = route_info.get("base_route", route_no).replace("_REV", "")

    if not trips_per_day:
        trips_per_day = _route_trips.get(route_no, _route_trips.get(route_no.replace("_REV", ""), _route_trips.get(base_route, 0)))

    # ── 1. Try real GTFS schedule first ──────────────────────────────────────
    try:
        from core.gtfs import get_route_next_departure, _route_departures, _stop_ids_for_norm
        if base_route in _route_departures:
            src_ids = _stop_ids_for_norm(start)
            dst_ids = _stop_ids_for_norm(end)
            route_table = _route_departures[base_route]
            has_src = any(sid in route_table for sid in src_ids)
            has_dst = any(sid in route_table for sid in dst_ids)
            if has_src and has_dst:
                gtfs = get_route_next_departure(base_route, start, end, now_dt)
                if gtfs:
                    dep_str, arr_str, duration_min = gtfs
                    fare_info = segment_fare_breakdown(base_route, segment_distance, sub_norms)
                    
                    # Calculate waiting time relative to now_dt
                    h, m = map(int, dep_str.split(":"))
                    dep_dt = now_dt.replace(hour=h, minute=m, second=0, microsecond=0)
                    if dep_dt < now_dt:
                        dep_dt += timedelta(days=1)
                    waiting_time = max(0, int((dep_dt - now_dt).total_seconds() / 60))

                    if waiting_time > 30 and trips_per_day and trips_per_day > 0:
                        # Scheduled departure is too far (possibly incomplete GTFS). Fall through to frequency.
                        pass
                    else:
                        return {
                            "duration":      duration_min,
                            "fare":          fare_info["total_fare"],
                            "base_fare":     fare_info["base_fare"],
                            "toll":          fare_info["toll"],
                            "has_toll":      fare_info["has_toll"],
                            "fare_category": fare_info["fare_category"],
                            "distance":      round(segment_distance, 2),
                            "departure":     dep_str,
                            "arrival":       arr_str,
                            "waiting_time":  waiting_time,
                        }
                else:
                    # No more departures today → fall through to frequency-based estimate below
                    pass
    except Exception as e:
        pass

    # ── 2. Fixed timetable grid fallback ─────────────────────────────────────
    from features.schedule import get_fixed_route_departure
    departure_dt, wait_minutes = get_fixed_route_departure(base_route, now_dt, trips_per_day=trips_per_day)
    waiting_time = max(0, int(wait_minutes))
    duration     = int((segment_distance / _bus_speed_kmh(departure_dt)) * 60)
    arrival_dt   = departure_dt + timedelta(minutes=duration)
    fare_info    = segment_fare_breakdown(base_route, segment_distance, sub_norms)
    return {
        "duration":      duration,
        "fare":          fare_info["total_fare"],
        "base_fare":     fare_info["base_fare"],
        "toll":          fare_info["toll"],
        "has_toll":      fare_info["has_toll"],
        "fare_category": fare_info["fare_category"],
        "distance":      round(segment_distance, 2),
        "departure":     departure_dt.strftime("%H:%M"),
        "arrival":       arrival_dt.strftime("%H:%M"),
        "waiting_time":  waiting_time,
    }


def _estimate_direct_segment(route_no: str, src_norm: str, dst_norm: str, norms: list[str], departure_dt: datetime | None = None) -> dict:
    from features.schedule import calculate_segment_times, normalize_search_start_time

    start_time = normalize_search_start_time(departure_dt)
    segment_norms = norms[norms.index(src_norm):norms.index(dst_norm) + 1]
    times = calculate_segment_times(
        [(route_no, src_norm, dst_norm, segment_norms)],
        start_time=start_time,
    )
    if not times:
        return {
            "duration": None,
            "fare": None,
            "base_fare": None,
            "toll": None,
            "has_toll": None,
            "fare_category": None,
            "distance": None,
            "departure": None,
            "arrival": None,
            "waiting_time": None,
        }
    seg = times[0]
    return {
        "duration": seg["duration"],
        "fare": seg["fare"],
        "base_fare": seg.get("base_fare", seg["fare"]),
        "toll": seg.get("toll", 0),
        "has_toll": seg.get("has_toll", False),
        "fare_category": seg.get("fare_category", "ordinary"),
        "distance": seg["distance"],
        "departure": seg["departure"],
        "arrival": seg["arrival"],
        "waiting_time": seg.get("waiting_time", int(WAITING_TIME)),
    }



_segment_estimate_cache: dict[tuple, dict] = {}


def _get_or_estimate_direct_segment(
    route_no: str,
    src_norm: str,
    dst_norm: str,
    norms: list[str],
    trips_per_day: int = 0,
    request_minute: int = 0,          # minute-precision key to bust stale cache
    departure_dt: datetime | None = None,
) -> dict:
    # Cache keyed by (route, src, dst, request_minute) so each new API request
    # gets fresh staggered times (not a stale time from a previous request).
    cache_key = (route_no, src_norm, dst_norm, request_minute)
    if cache_key in _segment_estimate_cache:
        return _segment_estimate_cache[cache_key]

    route_info = _direct_route_index_map.get(route_no)
    now_dt = _normalize_search_start_time(departure_dt)
    result = (
        _estimate_segment_fast(route_info, src_norm, dst_norm, now_dt, trips_per_day)
        if route_info
        else None
    )
    # If GTFS/fast-estimate returned nothing, always try the schedule-based fallback
    if result is None:
        result = _estimate_direct_segment(route_no, src_norm, dst_norm, norms, departure_dt)
    _segment_estimate_cache[cache_key] = result
    return result


FREQUENT_ROUTE_MIN_TRIPS = 20
COST_FREQUENCY_PREFERENCE_TOLERANCE = 20


def frequency_penalty_rupees(trips: int) -> int:
    """
    Convert daily bus frequency into an effective fare surcharge (in ₹) so that
    infrequent/rare buses (e.g. 1-14 trips/day like 600-KB with 4 trips) never
    beat high-frequency spine routes or frequent transfers costing ₹10-₹20 more,
    even when the rider selected `cost` (cheapest) preference.
    """
    t = int(trips or 0)
    if t >= 25:
        return 0
    if t >= FREQUENT_ROUTE_MIN_TRIPS:
        return 8
    if t >= 10:
        return 22
    return 35


def route_option_min_trips(opt: dict) -> int:
    """Return bottleneck daily trip count across all legs of a direct or transfer option."""
    trips_val = opt.get("trips")
    if isinstance(trips_val, (list, tuple)):
        clean = [int(t or 0) for t in trips_val]
        return min(clean) if clean else 0
    if trips_val is not None:
        return int(trips_val or 0)
    route_no = str(opt.get("route") or "").replace("_REV", "").strip()
    return int(_route_trips.get(route_no, 0))


def _route_priority(route_no: str, src_norm: str = "", dst_norm: str = "", preference: str = "cost") -> tuple:
    from features.fare import is_vajra_route, is_kia_route

    base = route_no.replace("_REV", "").upper()
    score = 0

    # KIA airport buses: always deprioritised for in-city queries (high ₹280+ fare)
    if is_kia_route(route_no):
        score += 2000
    elif is_vajra_route(base):
        if preference.lower() in ("convenience", "comfort", "vajra"):
            score -= 50  # Give priority boost for AC/Vajra when comfort/convenience/vajra is selected
        else:
            score += 2000  # Penalize Vajra under cost/time preference so ordinary buses are preferred
            
    if "NICE" in base:
        score += 20
    if ("hoskerehalli" in src_norm.lower() or "hosakerehalli" in src_norm.lower()) and "43-B" in base:
        score -= 100  # Contextual preference boost for 43-B when origin is Hosakerehalli
    return (score, -_route_trips.get(route_no.replace("_REV", ""), 0), base)


def _route_stop_positions(route_info: dict, stop_norm: str) -> list[int]:
    res = route_info["positions"].get(stop_norm, [])
    if not res:
        if "hosakerehalli" in stop_norm:
            res = route_info["positions"].get(stop_norm.replace("hosakerehalli", "hoskerehalli"), [])
        elif "hoskerehalli" in stop_norm:
            res = route_info["positions"].get(stop_norm.replace("hoskerehalli", "hosakerehalli"), [])
    return res


def _build_sorted_cluster(
    stop_norm: str,
    ref_coord: tuple[float, float] | None,
    nearby_map: dict[str, list[str]],
    max_radius_km: float = 1.0,
    max_stops: int = 30,
) -> list[tuple[str, float]]:
    """
    Return [(cand_norm, dist_km), ...] sorted by physical distance from ref_coord
    so exact / co-located stops always precede distant walking alternatives.
    """
    ref = ref_coord or _stop_coord_map.get(stop_norm)
    cands: dict[str, float] = {}

    def _dist_to_ref(sn: str) -> float:
        if not ref:
            return 0.0 if sn == stop_norm else 0.5
        sc = _stop_coord_map.get(sn)
        if not sc:
            return 0.0 if sn == stop_norm else 0.99
        return _haversine(ref[0], ref[1], sc[0], sc[1])

    cands[stop_norm] = _dist_to_ref(stop_norm)
    for n in nearby_map.get(stop_norm, []):
        if n not in cands:
            d = _dist_to_ref(n)
            if d <= max_radius_km:
                cands[n] = d

    if ref and ref_coord is not None:
        rlat, rlng = ref
        dlat_bound = max_radius_km / 111.0 + 0.001
        dlng_bound = max_radius_km / 108.0 + 0.001
        for sn, (slat, slng) in _stop_coord_map.items():
            if sn not in cands and abs(slat - rlat) <= dlat_bound and abs(slng - rlng) <= dlng_bound:
                d = _haversine(rlat, rlng, slat, slng)
                if d <= max_radius_km:
                    cands[sn] = d

    ordered = sorted(
        cands.items(),
        key=lambda item: (
            0 if (item[0] == stop_norm and item[1] <= 0.15) else 1,
            round(item[1], 3),
        ),
    )
    return ordered[:max_stops]


def get_all_direct_buses(
    src_raw: str,
    dst_raw: str,
    departure_dt: datetime | None = None,
    preference: str = "cost",
    src_coord: tuple[float, float] | None = None,
    dst_coord: tuple[float, float] | None = None,
) -> list[dict]:
    """
    Every route connecting src -> dst directly.

    Uses distance-ordered nearby stops and picks the closest valid boarding/alighting
    pair (si, di) on each route so riders are never told to walk past their nearest stop.
    """
    src_norm = src_raw.strip().lower()
    dst_norm = dst_raw.strip().lower()
    results  = []
    seen_base: set = set()

    # Use a per-request minute key so the cache doesn't serve yesterday's times
    if departure_dt is None:
        departure_dt = datetime.now()
    _req_minute = departure_dt.hour * 60 + departure_dt.minute

    from core.graph import _nearby_stops

    ref_src = src_coord or _stop_coord_map.get(src_norm)
    ref_dst = dst_coord or _stop_coord_map.get(dst_norm)

    src_cluster = _build_sorted_cluster(src_norm, src_coord, _nearby_stops, max_radius_km=1.0, max_stops=30)
    dst_cluster = _build_sorted_cluster(dst_norm, dst_coord, _nearby_stops, max_radius_km=1.0, max_stops=30)

    src_stops_by_route: dict[int, tuple[dict, list[tuple[str, float]]]] = {}
    for s_norm, s_dist in src_cluster:
        for r_info in _routes_by_stop.get(s_norm, []):
            r_id = id(r_info)
            if r_id not in src_stops_by_route:
                src_stops_by_route[r_id] = (r_info, [(s_norm, s_dist)])
            else:
                src_stops_by_route[r_id][1].append((s_norm, s_dist))

    dst_stops_by_route: dict[int, list[tuple[str, float]]] = {}
    for d_norm, d_dist in dst_cluster:
        for r_info in _routes_by_stop.get(d_norm, []):
            r_id = id(r_info)
            if r_id in src_stops_by_route:
                dst_stops_by_route.setdefault(r_id, []).append((d_norm, d_dist))

    for r_id, dst_cands in dst_stops_by_route.items():
        route_info, src_cands = src_stops_by_route[r_id]
        route_no = route_info["route_no"]
        norms    = route_info["norms"]

        # Choose the (si, di) pair along this route that minimizes walking at both ends.
        best_pair = None
        for s_norm, _ in src_cands:
            for si in _route_stop_positions(route_info, s_norm):
                lat_src, lon_src = route_info["coords"][si]
                s_walk = _haversine(ref_src[0], ref_src[1], lat_src, lon_src) if ref_src else (0.0 if s_norm == src_norm else 0.5)
                if src_coord and s_walk > 1.5:
                    continue
                for d_norm, _ in dst_cands:
                    later_dst = [di for di in _route_stop_positions(route_info, d_norm) if si < di]
                    if not later_dst:
                        continue
                    for di in later_dst:
                        lat_dst, lon_dst = route_info["coords"][di]
                        d_walk = _haversine(ref_dst[0], ref_dst[1], lat_dst, lon_dst) if ref_dst else (0.0 if d_norm == dst_norm else 0.5)
                        if dst_coord and d_walk > 1.5:
                            continue
                        pair_key = (
                            round(s_walk + d_walk, 3),
                            0 if s_norm == src_norm else 1,
                            0 if d_norm == dst_norm else 1,
                            di - si,
                        )
                        if best_pair is None or pair_key < best_pair[0]:
                            best_pair = (pair_key, si, di, s_norm, d_norm, s_walk, d_walk)

        if best_pair is None:
            continue

        _, si, di, actual_src_norm, actual_dst_norm, s_walk, d_walk = best_pair
        base = route_info["base_route"]
        seen_key = (base, si, di)
        if seen_key in seen_base:
            continue
        seen_base.add(seen_key)
        trips      = _route_trips.get(base, 0)
        schedule   = _get_or_estimate_direct_segment(
            route_no, actual_src_norm, actual_dst_norm, norms,
            trips_per_day=trips, request_minute=_req_minute,
            departure_dt=departure_dt,
        )
        if schedule is None or schedule.get("waiting_time", 0) > 30:
            continue
        stops = [canonical_stop_name(n) for n in norms[si:di + 1]]
        total_walk_km = round(s_walk + d_walk, 3)
        walk_mins = int(round(total_walk_km * 12.5))
        bus_total_time = (schedule["duration"] or 0) + schedule.get("waiting_time", WAITING_TIME)
        door_to_door_time = bus_total_time + walk_mins
        walk_tier = 0 if (s_walk <= 0.30 and d_walk <= 0.30) else (1 if (s_walk <= 0.55 and d_walk <= 0.55) else 2)
        results.append({
            "route":             base,
            "trips":             trips,
            "frequency_tier":    "frequent" if trips >= FREQUENT_ROUTE_MIN_TRIPS else ("moderate" if trips >= 10 else "infrequent"),
            "stop_count":        di - si,
            "duration":          schedule["duration"],
            "total_time":        bus_total_time,
            "door_to_door_time": door_to_door_time,
            "start_walk_km":     round(s_walk, 3),
            "end_walk_km":       round(d_walk, 3),
            "total_walk_km":     total_walk_km,
            "walk_tier":         walk_tier,
            "fare":              schedule["fare"],
            "base_fare":         schedule.get("base_fare", schedule["fare"]),
            "toll":              schedule.get("toll", 0),
            "has_toll":          schedule.get("has_toll", False),
            "fare_category":     schedule.get("fare_category", "ordinary"),
            "distance":          schedule["distance"],
            "departure":         schedule["departure"],
            "arrival":           schedule["arrival"],
            "waiting_time":      schedule.get("waiting_time", 0),
            "stops":             stops,
            "other_buses":       get_other_buses_fast(actual_src_norm, actual_dst_norm, base),
        })

    if preference.lower() == "cost":
        results.sort(key=lambda x: (
            x.get("walk_tier", 0),
            x.get("fare", 9999) + frequency_penalty_rupees(x.get("trips", 0)),
            0 if x.get("trips", 0) >= FREQUENT_ROUTE_MIN_TRIPS else 1,
            x.get("fare", 9999),
            x.get("door_to_door_time", 9999),
            -x.get("trips", 0),
            round(x.get("total_walk_km", 0.0), 2),
            x.get("waiting_time", 9999),
        ))
    elif preference.lower() == "time":
        results.sort(key=lambda x: (
            x.get("walk_tier", 0),
            0 if x.get("trips", 0) >= FREQUENT_ROUTE_MIN_TRIPS else 1,
            x.get("door_to_door_time", 9999),
            x.get("waiting_time", 9999),
            x.get("fare", 9999),
            -x.get("trips", 0),
            round(x.get("total_walk_km", 0.0), 2),
        ))
    else:  # comfort / convenience
        results.sort(key=lambda x: (
            x.get("walk_tier", 0),
            0 if x.get("trips", 0) >= FREQUENT_ROUTE_MIN_TRIPS else 1,
            x.get("waiting_time", 9999),
            x.get("door_to_door_time", 9999),
            x.get("fare", 9999),
            -x.get("trips", 0),
            round(x.get("total_walk_km", 0.0), 2),
        ))
    return results


@lru_cache(maxsize=16384)
def _best_join_indices_cached(first_route_no: str, second_route_no: str, src_norm: str, dst_norm: str) -> tuple | None:
    first = _direct_route_index_map.get(first_route_no)
    second = _direct_route_index_map.get(second_route_no)
    if not first or not second:
        return None

    first_src_positions = _route_stop_positions(first, src_norm)
    second_dst_positions = _route_stop_positions(second, dst_norm)
    if not first_src_positions or not second_dst_positions:
        return None

    min_src_idx = min(first_src_positions)
    max_dst_idx = max(second_dst_positions)
    
    # Prune stops: only consider transfer stops after boarding on the first route
    first_norms = first["norms"]
    valid_first_stops = set(first_norms[min_src_idx + 1:])
    
    # Prune stops: only consider transfer stops before alighting on the second route
    second_norms = second["norms"]
    valid_second_stops = set(second_norms[:max_dst_idx])

    best = None
    from core.graph import _nearby_stops
    for s1 in valid_first_stops:
        candidates = {s1}
        if s1 in _nearby_stops:
            candidates.update(_nearby_stops[s1])
        
        valid_joins = candidates & valid_second_stops
        if not valid_joins:
            continue
            
        first_join_positions = _route_stop_positions(first, s1)
        for join_norm in valid_joins:
            second_join_positions = _route_stop_positions(second, join_norm)
            for src_idx in first_src_positions:
                for first_join_idx in first_join_positions:
                    if first_join_idx - src_idx < 2:  # Must travel at least 2 stops on first bus
                        continue
                    for second_join_idx in second_join_positions:
                        for dst_idx in second_dst_positions:
                            if dst_idx - second_join_idx < 2:  # Must travel at least 2 stops on second bus
                                continue
                            lat1, lon1 = first["coords"][first_join_idx]
                            lat2, lon2 = second["coords"][second_join_idx]
                            xfer_dist = _haversine(lat1, lon1, lat2, lon2)
                            if xfer_dist > 0.75:
                                continue
                            travel_stops = (first_join_idx - src_idx) + (dst_idx - second_join_idx)
                            routes_at_join = len(_routes_by_stop.get(join_norm, []))
                            # Mild hub bonus (capped at 40 routes) so major hubs like Silk Board get a small tiebreaker,
                            # without overriding 40+ stops of detour to Majestic!
                            hub_bonus = min(routes_at_join, 40) * 0.05
                            score = travel_stops + (xfer_dist * 3.0) - hub_bonus
                            candidate = (score, travel_stops, src_idx, first_join_idx, second_join_idx, dst_idx, s1, join_norm)
                            if best is None or candidate < best:
                                best = candidate

    if best is None:
        return None
    return best[2], best[3], best[4], best[5], best[6], best[7]


def _best_join_indices(first: dict, second: dict, src_norm: str, dst_norm: str) -> tuple | None:
    return _best_join_indices_cached(first["route_no"], second["route_no"], src_norm, dst_norm)


@lru_cache(maxsize=512)
def _fast_transfer_options(
    src_norm: str,
    dst_norm: str,
    limit: int = 8,
    request_minute: int = 0,
    preference: str = "cost",
    src_coord: tuple[float, float] | None = None,
    dst_coord: tuple[float, float] | None = None,
) -> tuple[dict, ...]:
    from core.graph import _nearby_stops

    ref_src = src_coord or _stop_coord_map.get(src_norm)
    ref_dst = dst_coord or _stop_coord_map.get(dst_norm)

    src_cluster = _build_sorted_cluster(src_norm, src_coord, _nearby_stops, max_radius_km=1.0, max_stops=25)
    dst_cluster = _build_sorted_cluster(dst_norm, dst_coord, _nearby_stops, max_radius_km=1.0, max_stops=25)

    # Keep the closest boarding stop for each route near origin, and closest alighting stop near destination
    src_best_by_route: dict[int, tuple[dict, str, float]] = {}
    for cand_norm, cand_dist in src_cluster:
        for r in _routes_by_stop.get(cand_norm, []):
            r_id = id(r)
            if r_id not in src_best_by_route or cand_dist < src_best_by_route[r_id][2]:
                src_best_by_route[r_id] = (r, cand_norm, cand_dist)

    dst_best_by_route: dict[int, tuple[dict, str, float]] = {}
    for cand_norm, cand_dist in dst_cluster:
        for r in _routes_by_stop.get(cand_norm, []):
            r_id = id(r)
            if r_id not in dst_best_by_route or cand_dist < dst_best_by_route[r_id][2]:
                dst_best_by_route[r_id] = (r, cand_norm, cand_dist)

    src_route_pairs = [(r, s_norm, s_dist) for r, s_norm, s_dist in src_best_by_route.values()]
    dst_route_pairs = [(r, d_norm, d_dist) for r, d_norm, d_dist in dst_best_by_route.values()]

    if not src_route_pairs or not dst_route_pairs:
        return tuple()

    def _clean_route_base(rno: str) -> str:
        if not rno:
            return ""
        clean = str(rno).replace("_REV", "").strip()
        return clean.split()[0] if clean else clean

    def _get_trips(route_dict):
        rno = route_dict.get("route_no", "")
        base = route_dict.get("base_route", "")
        crno = _clean_route_base(rno)
        cbase = _clean_route_base(base)
        return max(
            _route_trips.get(rno, 0),
            _route_trips.get(rno.replace("_REV", ""), 0),
            _route_trips.get(base, 0),
            _route_trips.get(crno, 0),
            _route_trips.get(cbase, 0),
            _route_trips.get(crno.replace("-", ""), 0),
        )

    src_route_pairs.sort(key=lambda pair: (0 if pair[2] <= 0.35 else 1, 0 if _get_trips(pair[0]) >= FREQUENT_ROUTE_MIN_TRIPS else 1, round(pair[2], 1), -_get_trips(pair[0])))
    dst_route_pairs.sort(key=lambda pair: (0 if pair[2] <= 0.35 else 1, 0 if _get_trips(pair[0]) >= FREQUENT_ROUTE_MIN_TRIPS else 1, round(pair[2], 1), -_get_trips(pair[0])))

    src_route_pairs = src_route_pairs[:35]
    dst_route_pairs = dst_route_pairs[:35]

    now = datetime.now()
    h = request_minute // 60
    m = request_minute % 60
    start_time = _normalize_search_start_time(now.replace(hour=h, minute=m, second=0, microsecond=0))
    candidates = []
    seen: set[tuple[str, str, str]] = set()

    for first, actual_src, s_walk_est in src_route_pairs:
        for second, actual_dst, d_walk_est in dst_route_pairs:
            if first["route_no"] == second["route_no"]:
                continue
            join = _best_join_indices(first, second, actual_src, actual_dst)
            if not join:
                continue

            src_idx, first_join_idx, second_join_idx, dst_idx, first_join, second_join = join
            lat_src, lon_src = first["coords"][src_idx]
            s_walk = _haversine(ref_src[0], ref_src[1], lat_src, lon_src) if ref_src else s_walk_est
            if src_coord and s_walk > 1.5:
                continue
            lat_dst, lon_dst = second["coords"][dst_idx]
            d_walk = _haversine(ref_dst[0], ref_dst[1], lat_dst, lon_dst) if ref_dst else d_walk_est
            if dst_coord and d_walk > 1.5:
                continue

            base_first = first["base_route"]
            base_second = second["base_route"]
            seen_key = (base_first, base_second, first_join)
            if seen_key in seen:
                continue
            seen.add(seen_key)

            first_stops = first["norms"][src_idx:first_join_idx + 1]
            second_stops = second["norms"][second_join_idx:dst_idx + 1]
            if len(first_stops) < 3 or len(second_stops) < 3:
                continue

            segs = [
                (base_first, actual_src, first_join, first_stops),
                (base_second, second_join, actual_dst, second_stops),
            ]
            t1 = _estimate_segment_fast(first, actual_src, first_join, start_time)
            if not t1 or t1.get("distance", 0) < 0.8:
                continue
            t1_waiting = t1.get("waiting_time", WAITING_TIME)
            if t1_waiting > 30:
                continue

            # Compute actual arrival time at the transfer stop to chain the second segment correctly
            try:
                dep_h, dep_m = map(int, t1["departure"].split(":"))
                arr_h, arr_m = map(int, t1["arrival"].split(":"))
                dep_dt = start_time.replace(hour=dep_h, minute=dep_m, second=0, microsecond=0)
                arr_dt = start_time.replace(hour=arr_h, minute=arr_m, second=0, microsecond=0)
                if arr_dt < dep_dt:
                    arr_dt += timedelta(days=1)
            except Exception:
                arr_dt = start_time + timedelta(minutes=(t1.get("duration") or 0))

            t2_start_time = arr_dt + timedelta(minutes=TRANSFER_TIME)
            t2 = _estimate_segment_fast(second, second_join, actual_dst, t2_start_time)
            if not t2 or t2.get("distance", 0) < 0.8:
                continue
            t2_waiting = t2.get("waiting_time", WAITING_TIME)
            if t2_waiting > 30 or (t1_waiting + t2_waiting) > 60:
                continue

            times = [t1, t2]
            total_fare = sum(t["fare"] for t in times)
            t1_waiting = t1.get("waiting_time", WAITING_TIME)
            t2_waiting = t2.get("waiting_time", WAITING_TIME)
            total_time = sum(t["duration"] for t in times) + t1_waiting + TRANSFER_TIME + t2_waiting
            distance = sum(t["distance"] for t in times)
            buses = [base_first, base_second]
            total_walk_km = round(s_walk + d_walk, 3)
            walk_mins = int(round(total_walk_km * 12.5))
            door_to_door_time = int(total_time) + walk_mins
            walk_tier = 0 if (s_walk <= 0.30 and d_walk <= 0.30) else (1 if (s_walk <= 0.55 and d_walk <= 0.55) else 2)
            trips_legs = [_route_trips.get(b, 0) for b in buses]
            min_leg_trips = min(trips_legs) if trips_legs else 0
            freq_pen = frequency_penalty_rupees(min_leg_trips)
            p_lower = preference.lower()
            if p_lower in ("convenience", "comfort", "vajra"):
                score_val = (
                    walk_tier,
                    0 if min_leg_trips >= FREQUENT_ROUTE_MIN_TRIPS else 1,
                    _route_priority(base_first, actual_src, actual_dst, preference)[0] +
                    _route_priority(base_second, actual_src, actual_dst, preference)[0],
                    door_to_door_time,
                    total_fare,
                )
            elif p_lower == "cost":
                score_val = (
                    walk_tier,
                    total_fare + freq_pen,
                    0 if min_leg_trips >= FREQUENT_ROUTE_MIN_TRIPS else 1,
                    -min_leg_trips,
                    door_to_door_time,
                    _route_priority(base_first, actual_src, actual_dst, preference)[0] +
                    _route_priority(base_second, actual_src, actual_dst, preference)[0],
                )
            else:  # time / fastest (default)
                score_val = (
                    walk_tier,
                    0 if min_leg_trips >= FREQUENT_ROUTE_MIN_TRIPS else 1,
                    door_to_door_time,
                    total_fare,
                    -min_leg_trips,
                    _route_priority(base_first, actual_src, actual_dst, preference)[0] +
                    _route_priority(base_second, actual_src, actual_dst, preference)[0],
                )
            candidates.append({
                "transfers": 1,
                "distance": round(distance, 1),
                "total_time": int(total_time),
                "door_to_door_time": door_to_door_time,
                "walk_tier": walk_tier,
                "total_walk_km": total_walk_km,
                "total_fare": total_fare,
                "waiting_time": t1_waiting,
                "buses": buses,
                "trips": trips_legs,
                "min_trips": min_leg_trips,
                "frequency_tier": "frequent" if min_leg_trips >= FREQUENT_ROUTE_MIN_TRIPS else ("moderate" if min_leg_trips >= 10 else "infrequent"),
                "segments": segs,
                "segment_times": times,
                "_score": score_val,
            })

    candidates.sort(key=lambda opt: opt["_score"])
    for opt in candidates:
        opt.pop("_score", None)
    return tuple(candidates[:limit])


def _enrich_transfer_option(opt: dict) -> dict:
    segs = opt["segments"]
    times = opt["segment_times"]
    segment_details = []
    for (route, start_norm, end_norm, stop_norms), t_info in zip(segs, times):
        segment_details.append({
            "route": route,
            "from": canonical_stop_name(start_norm),
            "to": canonical_stop_name(end_norm),
            "stops": [canonical_stop_name(s) for s in stop_norms],
            "other_buses": get_other_buses_fast(start_norm, end_norm, route),
            "duration": t_info.get("duration"),
            "departure": t_info.get("departure"),
            "arrival": t_info.get("arrival"),
            "fare": t_info.get("fare"),
            "base_fare": t_info.get("base_fare", t_info.get("fare")),
            "toll": t_info.get("toll", 0),
            "has_toll": t_info.get("has_toll", False),
            "fare_category": t_info.get("fare_category", "ordinary"),
        })
    opt["segment_details"] = segment_details
    return opt


def get_all_buses_comprehensive(
    src_raw: str,
    dst_raw: str,
    max_transfer_options: int = 8,
    departure_dt: datetime | None = None,
    preference: str = "cost",
    src_coord: tuple[float, float] | None = None,
    dst_coord: tuple[float, float] | None = None,
) -> tuple[list[dict], list[dict]]:
    """
    Returns (direct_buses, transfer_options).

    Transfer suggestions are built from route intersections first. That is much
    faster than a fresh whole-graph Dijkstra and gives corridor routes a chance
    to rank above long detours.
    """
    # Ensure GTFS data is loaded
    from core.gtfs import _get_gtfs
    _get_gtfs()

    src_norm = src_raw.strip().lower()
    dst_norm = dst_raw.strip().lower()

    if departure_dt is None:
        departure_dt = datetime.now()
    _req_minute = departure_dt.hour * 60 + departure_dt.minute

    direct = get_all_direct_buses(src_norm, dst_norm, departure_dt, preference, src_coord, dst_coord)
    fast_xfer = list(_fast_transfer_options(src_norm, dst_norm, max_transfer_options * 2, _req_minute, preference, src_coord, dst_coord))
    enriched_xfer = [_enrich_transfer_option(opt) for opt in fast_xfer]

    transfer_options = []
    if not FAST_QUERY_MODE:
        from core.graph import dijkstra_all_options, extract_segments
        opts = dijkstra_all_options(
            src_norm,
            dst_norm,
            max_transfers=2,
            max_options=min(max_transfer_options, 3),
        )

        from features.schedule import calculate_segment_times, normalize_search_start_time

        start_time = normalize_search_start_time(departure_dt)
        for path, (transfers, dist) in opts:
            if transfers == 0:
                continue
            segs = extract_segments(path)
            times = calculate_segment_times(segs, start_time=start_time)
            total_fare = sum(t["fare"] for t in times)
            t1_waiting = times[0].get("waiting_time", WAITING_TIME) if times else WAITING_TIME
            total_time = sum(t["duration"] for t in times) + sum(t.get("waiting_time", 0) for t in times)
            buses = [s[0] for s in segs]
            trips_list = [_route_trips.get(b, 0) for b in buses]
            transfer_options.append(_enrich_transfer_option({
                "transfers": transfers,
                "distance": round(dist, 1),
                "total_time": int(total_time),
                "total_fare": total_fare,
                "waiting_time": t1_waiting,
                "buses": buses,
                "trips": trips_list,
                "segments": segs,
                "segment_times": times,
            }))

    # Merge, filter out options exceeding 30 mins wait time, and deduplicate
    all_transfers = enriched_xfer + transfer_options
    seen_buses = set()
    unique_transfers = []
    for opt in all_transfers:
        bus_tuple = tuple(opt["buses"])
        w_time = opt.get("waiting_time", 0)
        seg_times = opt.get("segment_times", [])
        if w_time > 30 or any(st.get("waiting_time", 0) > 30 for st in seg_times):
            continue
        if bus_tuple not in seen_buses:
            seen_buses.add(bus_tuple)
            unique_transfers.append(opt)

    direct = [b for b in direct if b.get("waiting_time", 0) <= 30]

    if preference.lower() in ("convenience", "comfort"):
        unique_transfers.sort(key=lambda opt: (
            opt.get("walk_tier", 0),
            0 if route_option_min_trips(opt) >= FREQUENT_ROUTE_MIN_TRIPS else 1,
            sum(_route_priority(b, src_norm, dst_norm, preference)[0] for b in opt["buses"]),
            opt["total_time"],
            opt["transfers"],
        ))
    elif preference.lower() == "cost":
        unique_transfers.sort(key=lambda opt: (
            opt.get("walk_tier", 0),
            opt["total_fare"] + frequency_penalty_rupees(route_option_min_trips(opt)),
            0 if route_option_min_trips(opt) >= FREQUENT_ROUTE_MIN_TRIPS else 1,
            -route_option_min_trips(opt),
            sum(_route_priority(b, src_norm, dst_norm, preference)[0] for b in opt["buses"]),
            opt["total_time"],
            opt["transfers"],
        ))
    else:  # time / fastest
        unique_transfers.sort(key=lambda opt: (
            opt.get("walk_tier", 0),
            0 if route_option_min_trips(opt) >= FREQUENT_ROUTE_MIN_TRIPS else 1,
            sum(_route_priority(b, src_norm, dst_norm, preference)[0] for b in opt["buses"]),
            opt["total_time"],
            -route_option_min_trips(opt),
            opt["transfers"],
        ))
    return direct, unique_transfers[:max_transfer_options]


def estimate_route_schedule(route_no: str, start_time: datetime | None = None) -> dict:
    """Estimate departure / arrival / duration / distance for a full route."""
    # Ensure GTFS data is loaded
    from core.gtfs import _get_gtfs
    _get_gtfs()

    from features.schedule import calculate_segment_times, normalize_search_start_time

    start_time = normalize_search_start_time(start_time)
    stop_norms = get_route_stop_list(route_no)
    if not stop_norms:
        return {}

    # Find the first and last stops that are matched in GTFS and have departures for this route
    from core.gtfs import _route_departures, _stop_ids_for_norm
    base_route = route_no.replace("_REV", "")
    route_table = _route_departures.get(base_route, {})
    gtfs_stops = [
        s for s in stop_norms 
        if any(sid in route_table for sid in _stop_ids_for_norm(s))
    ]
    
    if len(gtfs_stops) >= 2:
        src_gtfs = gtfs_stops[0]
        dst_gtfs = gtfs_stops[-1]
        si = stop_norms.index(src_gtfs)
        di = stop_norms.index(dst_gtfs)
        sub_norms = stop_norms[si:di + 1]
        segments = [(route_no, src_gtfs, dst_gtfs, sub_norms)]
    else:
        segments = [(route_no, stop_norms[0], stop_norms[-1], stop_norms)]

    seg_times = calculate_segment_times(segments, start_time)
    if not seg_times:
        return {}
    return {
        "departure": seg_times[0]["departure"],
        "arrival": seg_times[0]["arrival"],
        "duration": seg_times[0]["duration"],
        "distance": seg_times[0]["distance"],
    }


def generate_guide(segments: list[tuple]) -> list[str]:
    """Human-readable step-by-step boarding instructions."""
    instructions = []
    for i, (route, start, end, seg_stops) in enumerate(segments, 1):
        names = [canonical_stop_name(s) for s in seg_stops]
        instructions.append(f"Step {i}: Board Bus {route} at {names[0]}.")
        if len(names) > 2:
            instructions.append(f"Travel through: {' -> '.join(names[1:-1])}.")
        instructions.append(f"Get down at {names[-1]}.")
        instructions.append("")
    return instructions
