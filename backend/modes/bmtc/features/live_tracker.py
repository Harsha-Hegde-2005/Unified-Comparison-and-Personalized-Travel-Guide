"""
features/live_tracker.py
========================
Live BMTC GTFS-Realtime bus tracking, direction-aware nearest approaching bus
recommendation, and accurate stop ETA calculation powered by open ODbL feeds
(maps.reclaim.city / India_GTFS).
"""

from __future__ import annotations

import csv
import gzip
import io
import json
import math
import os
import struct
import threading
import time
import zipfile
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from typing import Any, Optional

import requests

# ── Open GTFS & GTFS-Realtime endpoints (India_GTFS / reclaim.city, ODbL) ───
RT_VEHICLE_POSITIONS_URL = "https://maps.reclaim.city/bengaluru/rt/vehicle_positions.pb"
RT_TRIP_UPDATES_URL = "https://maps.reclaim.city/bengaluru/rt/trip_updates.pb"
RT_STATUS_URL = "https://maps.reclaim.city/bengaluru/rt/status.json"
STATIC_GTFS_ZIP_URL = "https://maps.reclaim.city/gtfs/bengaluru.zip"

_HERE = os.path.dirname(os.path.abspath(__file__))
_BMTC_ROOT = os.path.dirname(_HERE)
_REPO_ROOT = os.path.abspath(os.path.join(_BMTC_ROOT, "..", "..", ".."))
LOOKUP_CACHE_PATH = os.path.join(
    _REPO_ROOT, "database", "bmtc", "processed", "reclaim_rt_lookup.json.gz"
)

_RT_TTL_SEC = 4.0   # 4s cache for responsive live bus telemetry without hammering upstream
_MAX_STALE_SEC = 300.0
_MAX_VEHICLE_AGE_SEC = 420  # Deprioritize / ignore stale pings older than 7 minutes
_FAIL_COOLDOWN_SEC = 20.0
_prev_positions: dict[str, tuple[float, float, int, Optional[float]]] = {}

_lookup_lock = threading.Lock()
_lookup_loaded = False
_routes_map: dict[str, list[str]] = {}        # route_id -> [short_name, long_name]
_stops_map: dict[str, list[Any]] = {}         # stop_id -> [name, lat, lng]
_trips_map: dict[str, list[str]] = {}         # trip_id -> [route_id, dir_id, headsign]
_short_to_route_ids: dict[str, list[str]] = {}  # normalized short name -> [route_id, ...]
_base_to_route_ids: dict[str, list[str]] = {}   # base prefix (e.g. "410AB") -> [route_id, ...]

_rt_lock = threading.Lock()
_rt_state: dict[str, Any] = {
    "fetched_at": 0.0,
    "failed_at": 0.0,
    "feed_timestamp": 0,
    "vehicles": [],                 # all decoded active vehicles
    "vehicles_by_route": {},        # route_id -> [vehicle_dict, ...]
    "trip_updates": {},             # trip_id -> {stu_list, stop_by_id, stop_by_seq}
    "last_error": None,
}


# ── Minimal Pure-Python Protobuf Wire Parser (GTFS-Realtime Spec) ─────────────

def _read_varint(buf: bytes, pos: int) -> tuple[int, int]:
    val = 0
    shift = 0
    n = len(buf)
    while pos < n:
        b = buf[pos]
        pos += 1
        val |= (b & 0x7F) << shift
        if not (b & 0x80):
            return val, pos
        shift += 7
    return val, pos


def _parse_pb_msg(buf: bytes) -> dict[int, list[Any]]:
    pos = 0
    n = len(buf)
    out: dict[int, list[Any]] = {}
    while pos < n:
        tag, pos = _read_varint(buf, pos)
        fn = tag >> 3
        wt = tag & 7
        if wt == 0:
            val, pos = _read_varint(buf, pos)
        elif wt == 1:
            if pos + 8 > n:
                break
            val = struct.unpack("<d", buf[pos:pos + 8])[0]
            pos += 8
        elif wt == 2:
            length, pos = _read_varint(buf, pos)
            if pos + length > n:
                break
            val = buf[pos:pos + length]
            pos += length
        elif wt == 5:
            if pos + 4 > n:
                break
            val = struct.unpack("<f", buf[pos:pos + 4])[0]
            pos += 4
        else:
            break
        out.setdefault(fn, []).append(val)
    return out


def _pb_str(msg: dict[int, list[Any]], field: int, default: str = "") -> str:
    vals = msg.get(field)
    if not vals:
        return default
    raw = vals[0]
    if isinstance(raw, bytes):
        return raw.decode("utf-8", errors="ignore")
    return str(raw)


def _pb_int(msg: dict[int, list[Any]], field: int, default: int = 0) -> int:
    vals = msg.get(field)
    if not vals:
        return default
    v = vals[0]
    # Handle signed 32/64-bit two's complement if needed for negative delays
    if isinstance(v, int) and v >= (1 << 63):
        v -= (1 << 64)
    return int(v)


def _pb_float(msg: dict[int, list[Any]], field: int, default: Optional[float] = None) -> Optional[float]:
    vals = msg.get(field)
    if not vals:
        return default
    return float(vals[0])


# ── Helpers ───────────────────────────────────────────────────────────────────

def _haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlng = math.radians(lng2 - lng1)
    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlng / 2) ** 2
    )
    return 2 * r * math.asin(math.sqrt(a))


def _norm_route_key(r: str) -> str:
    return (
        str(r or "")
        .replace("_REV", "")
        .replace("_rev", "")
        .strip()
        .upper()
        .replace("-", "")
        .replace(" ", "")
    )


def _base_route_token(r: str) -> str:
    clean = str(r or "").replace("_REV", "").replace("_rev", "").strip().upper()
    token = clean.split()[0] if clean else clean
    return token.replace("-", "")


def _bearing_deg(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    dlng = math.radians(lng2 - lng1)
    la1 = math.radians(lat1)
    la2 = math.radians(lat2)
    y = math.sin(dlng) * math.cos(la2)
    x = math.cos(la1) * math.sin(la2) - math.sin(la1) * math.cos(la2) * math.cos(dlng)
    return (math.degrees(math.atan2(y, x)) + 360.0) % 360.0


def _angle_diff_deg(a: float, b: float) -> float:
    d = abs(a - b) % 360.0
    return 360.0 - d if d > 180.0 else d


def _estimated_bus_speed_kmh() -> float:
    h = datetime.now().hour
    if (7 <= h < 10) or (17 <= h < 21):
        return 14.0
    if 10 <= h < 17:
        return 20.0
    return 28.0


# ── Static ID Index Loader ────────────────────────────────────────────────────

def _download_and_build_lookup() -> dict[str, Any]:
    os.makedirs(os.path.dirname(LOOKUP_CACHE_PATH), exist_ok=True)
    resp = requests.get(STATIC_GTFS_ZIP_URL, timeout=35)
    resp.raise_for_status()
    z = zipfile.ZipFile(io.BytesIO(resp.content))

    routes: dict[str, list[str]] = {}
    with z.open("routes.txt") as f:
        for row in csv.DictReader(io.TextIOWrapper(f, "utf-8")):
            routes[row["route_id"]] = [
                row.get("route_short_name", ""),
                row.get("route_long_name", ""),
            ]

    stops: dict[str, list[Any]] = {}
    with z.open("stops.txt") as f:
        for row in csv.DictReader(io.TextIOWrapper(f, "utf-8")):
            try:
                stops[row["stop_id"]] = [
                    row.get("stop_name", ""),
                    round(float(row["stop_lat"]), 5),
                    round(float(row["stop_lon"]), 5),
                ]
            except (TypeError, ValueError, KeyError):
                continue

    trips: dict[str, list[str]] = {}
    with z.open("trips.txt") as f:
        for row in csv.DictReader(io.TextIOWrapper(f, "utf-8")):
            trips[row["trip_id"]] = [
                row.get("route_id", ""),
                row.get("direction_id", ""),
                row.get("trip_headsign", ""),
            ]

    payload = {"routes": routes, "stops": stops, "trips": trips}
    with gzip.open(LOOKUP_CACHE_PATH, "wt", encoding="utf-8") as gf:
        json.dump(payload, gf, separators=(",", ":"))
    return payload


def _ensure_lookup_loaded() -> None:
    global _lookup_loaded, _routes_map, _stops_map, _trips_map
    global _short_to_route_ids, _base_to_route_ids

    if _lookup_loaded:
        return
    with _lookup_lock:
        if _lookup_loaded:
            return
        data = None
        if os.path.exists(LOOKUP_CACHE_PATH):
            try:
                with gzip.open(LOOKUP_CACHE_PATH, "rt", encoding="utf-8") as gf:
                    data = json.load(gf)
            except Exception as e:
                print(f"[LiveTracker] Failed reading cached lookup ({e}), rebuilding...")

        if data is None:
            try:
                data = _download_and_build_lookup()
            except Exception as e:
                print(f"[LiveTracker] Lookup download failed: {e}")
                data = {"routes": {}, "stops": {}, "trips": {}}

        _routes_map = data.get("routes", {})
        _stops_map = data.get("stops", {})
        _trips_map = data.get("trips", {})

        s_idx: dict[str, list[str]] = {}
        b_idx: dict[str, list[str]] = {}
        for rid, rinfo in _routes_map.items():
            short = rinfo[0] if rinfo else ""
            if not short:
                continue
            nk = _norm_route_key(short)
            bk = _base_route_token(short)
            if nk:
                s_idx.setdefault(nk, []).append(rid)
            if bk:
                b_idx.setdefault(bk, []).append(rid)

        _short_to_route_ids = s_idx
        _base_to_route_ids = b_idx
        _lookup_loaded = True


# ── GTFS-RT Feed Fetch & Decode ───────────────────────────────────────────────

def _decode_vehicle_positions(raw_bytes: bytes) -> tuple[int, list[dict[str, Any]]]:
    feed = _parse_pb_msg(raw_bytes)
    header = _parse_pb_msg(feed[1][0]) if 1 in feed else {}
    feed_ts = _pb_int(header, 3, int(time.time()))
    vehicles: list[dict[str, Any]] = []

    for raw_e in feed.get(2, []):
        e = _parse_pb_msg(raw_e)
        if 4 not in e:
            continue
        vp = _parse_pb_msg(e[4][0])
        pos = _parse_pb_msg(vp[2][0]) if 2 in vp else {}
        lat = _pb_float(pos, 1)
        lng = _pb_float(pos, 2)
        if lat is None or lng is None:
            continue

        trip = _parse_pb_msg(vp[1][0]) if 1 in vp else {}
        veh = _parse_pb_msg(vp[8][0]) if 8 in vp else {}

        trip_id = _pb_str(trip, 1)
        route_id = _pb_str(trip, 5)
        if not route_id and trip_id in _trips_map:
            route_id = _trips_map[trip_id][0]

        veh_id = _pb_str(veh, 1) or _pb_str(veh, 2) or _pb_str(e, 1)
        veh_label = _pb_str(veh, 2) or _pb_str(veh, 3) or veh_id

        route_info = _routes_map.get(route_id, ["", ""])
        trip_info = _trips_map.get(trip_id, ["", "", ""])
        stop_id = _pb_str(vp, 7)
        stop_info = _stops_map.get(stop_id)
        bearing = _pb_float(pos, 3)
        speed_mps = _pb_float(pos, 5)
        v_ts = _pb_int(vp, 5, feed_ts)

        vehicles.append({
            "vehicle_id": veh_id,
            "vehicle_label": veh_label,
            "trip_id": trip_id,
            "route_id": route_id,
            "route_short_name": route_info[0] or route_id,
            "route_long_name": route_info[1] or "",
            "headsign": trip_info[2] or "",
            "direction_id": trip_info[1] or "",
            "lat": round(lat, 6),
            "lng": round(lng, 6),
            "bearing": round(bearing, 1) if bearing is not None else None,
            "speed_kmh": round(speed_mps * 3.6, 1) if (speed_mps is not None and speed_mps >= 0) else None,
            "current_stop_seq": _pb_int(vp, 3, 0),
            "current_stop_id": stop_id,
            "current_stop_name": stop_info[0] if stop_info else "",
            "timestamp": v_ts,
        })

    return feed_ts, vehicles


def _decode_trip_updates(raw_bytes: bytes) -> dict[str, dict[str, Any]]:
    feed = _parse_pb_msg(raw_bytes)
    updates: dict[str, dict[str, Any]] = {}

    for raw_e in feed.get(2, []):
        e = _parse_pb_msg(raw_e)
        if 3 not in e:
            continue
        tu = _parse_pb_msg(e[3][0])
        trip = _parse_pb_msg(tu[1][0]) if 1 in tu else {}
        trip_id = _pb_str(trip, 1)
        if not trip_id:
            continue

        by_stop_id: dict[str, dict[str, Any]] = {}
        stu_list: list[dict[str, Any]] = []
        for raw_stu in tu.get(2, []):
            stu = _parse_pb_msg(raw_stu)
            seq = _pb_int(stu, 1, 0)
            stop_id = _pb_str(stu, 4)
            arr_msg = _parse_pb_msg(stu[2][0]) if 2 in stu else {}
            dep_msg = _parse_pb_msg(stu[3][0]) if 3 in stu else {}
            arr_epoch = _pb_int(arr_msg, 2, 0) or _pb_int(dep_msg, 2, 0)
            delay_sec = _pb_int(arr_msg, 1, 0) or _pb_int(dep_msg, 1, 0)
            entry = {
                "seq": seq,
                "stop_id": stop_id,
                "arrival_epoch": arr_epoch,
                "delay_sec": delay_sec,
            }
            stu_list.append(entry)
            if stop_id:
                by_stop_id[stop_id] = entry

        updates[trip_id] = {
            "route_id": _pb_str(trip, 5),
            "by_stop_id": by_stop_id,
            "stus": stu_list,
        }

    return updates


def refresh_live_feeds(force: bool = False) -> dict[str, Any]:
    """Fetch & cache GTFS-RT feeds with 15s TTL."""
    _ensure_lookup_loaded()
    if os.environ.get("BMTC_LIVE_DISABLE") == "1":
        return _rt_state

    now = time.time()
    if not force and (now - _rt_state["fetched_at"]) < _RT_TTL_SEC and _rt_state["vehicles"]:
        return _rt_state
    if not force and _rt_state.get("failed_at", 0.0) and (now - _rt_state["failed_at"]) < _FAIL_COOLDOWN_SEC:
        return _rt_state

    with _rt_lock:
        now = time.time()
        if not force and (now - _rt_state["fetched_at"]) < _RT_TTL_SEC and _rt_state["vehicles"]:
            return _rt_state
        if not force and _rt_state.get("failed_at", 0.0) and (now - _rt_state["failed_at"]) < _FAIL_COOLDOWN_SEC:
            return _rt_state

        try:
            with ThreadPoolExecutor(max_workers=2) as pool:
                f_vp = pool.submit(requests.get, RT_VEHICLE_POSITIONS_URL, timeout=(2.0, 5.0))
                f_tu = pool.submit(requests.get, RT_TRIP_UPDATES_URL, timeout=(2.0, 5.0))
                r_vp = f_vp.result()
                r_vp.raise_for_status()
                r_tu = None
                try:
                    r_tu = f_tu.result()
                except Exception:
                    pass

            feed_ts, vehicles = _decode_vehicle_positions(r_vp.content)
            trip_updates = (
                _decode_trip_updates(r_tu.content)
                if (r_tu is not None and r_tu.ok)
                else _rt_state.get("trip_updates", {})
            )

            by_route: dict[str, list[dict[str, Any]]] = {}
            for v in vehicles:
                vid = v.get("vehicle_id") or v.get("vehicle_label")
                ts = v.get("timestamp") or feed_ts
                if vid:
                    prev = _prev_positions.get(vid)
                    if prev is not None:
                        p_lat, p_lng, p_ts, p_spd = prev
                        dt = ts - p_ts
                        if 4 <= dt <= 180:
                            moved_km = _haversine_km(p_lat, p_lng, v["lat"], v["lng"])
                            if moved_km >= 0.015:
                                est_kmh = round(min(55.0, max(6.0, (moved_km / dt) * 3600.0)), 1)
                                if v.get("speed_kmh") is None:
                                    v["speed_kmh"] = est_kmh
                                    v["speed_estimated"] = True
                                if v.get("bearing") is None or v.get("bearing") == 0.0:
                                    v["bearing"] = round(_bearing_deg(p_lat, p_lng, v["lat"], v["lng"]), 1)
                        elif v.get("speed_kmh") is None and p_spd is not None and 0 < (ts - p_ts) < 4:
                            v["speed_kmh"] = p_spd
                    _prev_positions[vid] = (v["lat"], v["lng"], ts, v.get("speed_kmh"))
                rid = v.get("route_id")
                if rid:
                    by_route.setdefault(rid, []).append(v)

            _rt_state["fetched_at"] = time.time()
            _rt_state["failed_at"] = 0.0
            _rt_state["feed_timestamp"] = feed_ts
            _rt_state["vehicles"] = vehicles
            _rt_state["vehicles_by_route"] = by_route
            _rt_state["trip_updates"] = trip_updates
            _rt_state["last_error"] = None
        except Exception as e:
            _rt_state["failed_at"] = time.time()
            _rt_state["last_error"] = str(e)
            # Keep previous cache if still recent (< 5 min)
            if (time.time() - _rt_state["fetched_at"]) > _MAX_STALE_SEC:
                _rt_state["vehicles"] = []
                _rt_state["vehicles_by_route"] = {}

    return _rt_state


def _matching_route_ids(route_no: str) -> list[str]:
    _ensure_lookup_loaded()
    nk = _norm_route_key(route_no)
    bk = _base_route_token(route_no)
    matched: list[str] = []
    seen: set[str] = set()

    # Exact short_name match first, then base prefix variants (and Vajra V- stripped fallback)
    for rid in _short_to_route_ids.get(nk, []):
        if rid not in seen:
            seen.add(rid)
            matched.append(rid)
    for rid in _base_to_route_ids.get(bk, []):
        if rid not in seen:
            seen.add(rid)
            matched.append(rid)
    if not matched and bk.startswith(("V", "AC")) and len(bk) > 2:
        stripped_bk = bk[2:] if bk.startswith("AC") else bk[1:]
        for rid in _base_to_route_ids.get(stripped_bk, []):
            if rid not in seen:
                seen.add(rid)
                matched.append(rid)
    return matched


def _corridor_distance_km(
    v_lat: float,
    v_lng: float,
    bus_idx: Optional[int],
    board_idx: Optional[int],
    route_stops_coords: Optional[list[tuple[str, float, float]]],
    fallback_haversine_km: Optional[float],
) -> Optional[float]:
    """Sum actual consecutive stop-to-stop road hops along the route corridor when available."""
    if (
        route_stops_coords
        and bus_idx is not None
        and board_idx is not None
        and 0 <= bus_idx <= board_idx < len(route_stops_coords)
    ):
        total = _haversine_km(v_lat, v_lng, route_stops_coords[bus_idx][1], route_stops_coords[bus_idx][2])
        for i in range(bus_idx, board_idx):
            s1 = route_stops_coords[i]
            s2 = route_stops_coords[i + 1]
            total += _haversine_km(s1[1], s1[2], s2[1], s2[2])
        # Stop-to-stop polyline slightly underestimates intersection curves (~1.08x)
        return round(total * 1.08, 2)
    if fallback_haversine_km is not None:
        return round(fallback_haversine_km * 1.28, 2)
    return None


# ── Public API: Live Route Tracking & Nearest Approaching Bus Recommendation ──

def get_live_buses_for_route(
    route_no: str,
    board_lat: Optional[float] = None,
    board_lng: Optional[float] = None,
    alight_lat: Optional[float] = None,
    alight_lng: Optional[float] = None,
    board_stop_name: Optional[str] = None,
    alight_stop_name: Optional[str] = None,
    route_stops_coords: Optional[list[tuple[str, float, float]]] = None,
    force_refresh: bool = False,
) -> dict[str, Any]:
    """
    Return all active buses on `route_no`, annotated with direction relative to the
    user's boarding/alighting stops, live stop ETA (from GTFS-RT TripUpdates or
    GPS speed model), stops away, and the single #1 recommended approaching bus.
    """
    state = refresh_live_feeds(force=force_refresh)
    route_ids = _matching_route_ids(route_no)
    now_epoch = time.time()

    raw_vehicles: list[dict[str, Any]] = []
    for rid in route_ids:
        raw_vehicles.extend(state["vehicles_by_route"].get(rid, []))

    trip_updates = state.get("trip_updates", {})
    speed_kmh_default = _estimated_bus_speed_kmh()

    # Locate boarding & alighting stop indexes along the route if stop coords given
    board_idx: Optional[int] = None
    alight_idx: Optional[int] = None
    if route_stops_coords and board_lat is not None and board_lng is not None:
        board_idx = min(
            range(len(route_stops_coords)),
            key=lambda i: _haversine_km(board_lat, board_lng, route_stops_coords[i][1], route_stops_coords[i][2]),
        )
    if route_stops_coords and alight_lat is not None and alight_lng is not None:
        alight_idx = min(
            range(len(route_stops_coords)),
            key=lambda i: _haversine_km(alight_lat, alight_lng, route_stops_coords[i][1], route_stops_coords[i][2]),
        )

    travel_bearing: Optional[float] = None
    if board_lat is not None and board_lng is not None and alight_lat is not None and alight_lng is not None:
        if _haversine_km(board_lat, board_lng, alight_lat, alight_lng) > 0.15:
            travel_bearing = _bearing_deg(board_lat, board_lng, alight_lat, alight_lng)

    norm_board = (board_stop_name or "").strip().lower()
    norm_alight = (alight_stop_name or "").strip().lower()
    nk_req = _norm_route_key(route_no)

    enriched: list[dict[str, Any]] = []
    for v in raw_vehicles:
        v_lat = v["lat"]
        v_lng = v["lng"]
        exact_variant = (_norm_route_key(v["route_short_name"]) == nk_req)

        dist_to_board: Optional[float] = None
        if board_lat is not None and board_lng is not None:
            dist_to_board = round(_haversine_km(v_lat, v_lng, board_lat, board_lng), 2)

        stops_away: Optional[int] = None
        direction_status = "en_route"
        eta_min: Optional[int] = None
        eta_source = "gps_estimate"

        # 1. Check GTFS-RT TripUpdate for exact stop arrival prediction & direction
        tu = trip_updates.get(v["trip_id"])
        board_tu_seq = None
        alight_tu_seq = None
        board_arr_epoch = None
        board_tu_coord = None
        post_board_coords: list[tuple[int, float, float]] = []
        if tu:
            for stu in tu.get("stus", []):
                st_meta = _stops_map.get(stu["stop_id"])
                if not st_meta:
                    continue
                st_name_l = st_meta[0].strip().lower()
                st_lat, st_lng = st_meta[1], st_meta[2]
                if board_tu_seq is not None and stu["seq"] > board_tu_seq:
                    post_board_coords.append((stu["seq"], st_lat, st_lng))
                if board_arr_epoch is None:
                    is_board_match = (
                        (norm_board and (norm_board in st_name_l or st_name_l in norm_board))
                        or (board_lat is not None and board_lng is not None and _haversine_km(board_lat, board_lng, st_lat, st_lng) <= 0.35)
                    )
                    if is_board_match:
                        board_tu_seq = stu["seq"]
                        board_tu_coord = (st_lat, st_lng)
                        if stu["arrival_epoch"] > now_epoch - 60:
                            board_arr_epoch = stu["arrival_epoch"]
                if alight_tu_seq is None:
                    is_alight_match = (
                        (norm_alight and (norm_alight in st_name_l or st_name_l in norm_alight))
                        or (alight_lat is not None and alight_lng is not None and _haversine_km(alight_lat, alight_lng, st_lat, st_lng) <= 0.35)
                    )
                    if is_alight_match:
                        alight_tu_seq = stu["seq"]

        tu_confirmed_forward = (
            board_tu_seq is not None and alight_tu_seq is not None and alight_tu_seq > board_tu_seq
        )

        # Reject trips whose future stops after boarding actually go away from the destination
        tu_post_goes_reverse = False
        if board_tu_coord is not None and alight_tu_seq is None and travel_bearing is not None and post_board_coords:
            ref_post = post_board_coords[min(2, len(post_board_coords) - 1)]
            if _haversine_km(board_tu_coord[0], board_tu_coord[1], ref_post[1], ref_post[2]) > 0.3:
                post_brg = _bearing_deg(board_tu_coord[0], board_tu_coord[1], ref_post[1], ref_post[2])
                if _angle_diff_deg(post_brg, travel_bearing) > 105.0:
                    tu_post_goes_reverse = True

        # Check geometrically if the bus is already past boarding on the alighting side of the corridor
        past_board_along_corridor = False
        if (
            not tu_confirmed_forward
            and board_lat is not None
            and board_lng is not None
            and travel_bearing is not None
            and dist_to_board is not None
            and dist_to_board > 0.35
        ):
            brg_from_board = _bearing_deg(board_lat, board_lng, v_lat, v_lng)
            if _angle_diff_deg(brg_from_board, travel_bearing) <= 75.0:
                past_board_along_corridor = True

        if tu_post_goes_reverse:
            direction_status = "opposite_direction"
        elif board_arr_epoch is not None:
            eta_min = max(0, int(round((board_arr_epoch - now_epoch) / 60.0)))
            eta_source = "gtfs_rt_trip_update"
            cur_seq = v.get("current_stop_seq") or 0
            if board_tu_seq is not None and cur_seq > 0:
                if alight_tu_seq is not None and alight_tu_seq < board_tu_seq:
                    direction_status = "opposite_direction"
                elif past_board_along_corridor:
                    direction_status = (
                        "passed_boarding"
                        if (v.get("bearing") is not None and _angle_diff_deg(v["bearing"], travel_bearing) <= 85.0)
                        else "opposite_direction"
                    )
                elif cur_seq <= board_tu_seq:
                    direction_status = "approaching"
                    stops_away = max(0, board_tu_seq - cur_seq)
                else:
                    direction_status = "passed_boarding"
            else:
                direction_status = "opposite_direction" if past_board_along_corridor else "approaching"

        bus_idx: Optional[int] = None
        if route_stops_coords and board_idx is not None:
            bus_idx = min(
                range(len(route_stops_coords)),
                key=lambda i: _haversine_km(v_lat, v_lng, route_stops_coords[i][1], route_stops_coords[i][2]),
            )

        # 2. Geometric route-stop sequence fallback when trip_update lacks stop match
        if direction_status == "en_route" and route_stops_coords and board_idx is not None and bus_idx is not None:
            near_route_km = _haversine_km(v_lat, v_lng, route_stops_coords[bus_idx][1], route_stops_coords[bus_idx][2])
            if near_route_km <= 2.0:
                if alight_idx is None or board_idx <= alight_idx:
                    if past_board_along_corridor:
                        direction_status = (
                            "passed_boarding"
                            if (v.get("bearing") is not None and travel_bearing is not None and _angle_diff_deg(v["bearing"], travel_bearing) <= 85.0)
                            else "opposite_direction"
                        )
                    elif bus_idx <= board_idx:
                        if v.get("bearing") is not None and travel_bearing is not None and (dist_to_board or 0) > 0.35:
                            brg_to_b = _bearing_deg(v_lat, v_lng, board_lat, board_lng) if board_lat is not None else v["bearing"]
                            if _angle_diff_deg(v["bearing"], brg_to_b) > 105.0 and _angle_diff_deg(v["bearing"], travel_bearing) > 105.0:
                                direction_status = "opposite_direction"
                            else:
                                stops_away = board_idx - bus_idx
                                direction_status = "approaching"
                        else:
                            stops_away = board_idx - bus_idx
                            direction_status = "approaching"
                    elif alight_idx is not None and bus_idx <= alight_idx:
                        direction_status = "passed_boarding"
                    else:
                        direction_status = "passed_boarding"

        # 3. Bearing alignment check when still ambiguous
        if direction_status == "en_route" and board_lat is not None and board_lng is not None:
            if dist_to_board is not None and dist_to_board <= 0.25:
                if v.get("bearing") is not None and travel_bearing is not None and _angle_diff_deg(v["bearing"], travel_bearing) > 115.0:
                    direction_status = "opposite_direction"
                else:
                    direction_status = "approaching"
            elif past_board_along_corridor:
                if v.get("bearing") is not None and travel_bearing is not None and _angle_diff_deg(v["bearing"], travel_bearing) <= 85.0:
                    direction_status = "passed_boarding"
                else:
                    direction_status = "opposite_direction"
            elif v.get("bearing") is not None:
                brg_to_board = _bearing_deg(v_lat, v_lng, board_lat, board_lng)
                diff_to_board = _angle_diff_deg(v["bearing"], brg_to_board)
                if diff_to_board <= 95.0:
                    if travel_bearing is not None and _angle_diff_deg(v["bearing"], travel_bearing) > 115.0 and (dist_to_board or 0) > 0.8:
                        direction_status = "opposite_direction"
                    else:
                        direction_status = "approaching"
                elif travel_bearing is not None and _angle_diff_deg(v["bearing"], travel_bearing) <= 75.0:
                    # Moving along route corridor, but bearing points away from boarding stop
                    direction_status = "passed_boarding"
                else:
                    direction_status = "opposite_direction"
            else:
                direction_status = "approaching"

        # If current stop name equals alight stop and not boarding stop, it already reached alight
        if direction_status == "approaching" and norm_alight and v.get("current_stop_name"):
            cur_st_l = v["current_stop_name"].strip().lower()
            if (norm_alight in cur_st_l or cur_st_l in norm_alight) and not (
                norm_board and (norm_board in cur_st_l or cur_st_l in norm_board)
            ):
                direction_status = "passed_boarding"

        # Accurate ETA from corridor stop-chain distance + stop dwell + observed GPS speed
        if eta_min is None and dist_to_board is not None:
            eff_speed = v["speed_kmh"] if (v.get("speed_kmh") and v["speed_kmh"] >= 6.0) else speed_kmh_default
            corridor_km = _corridor_distance_km(
                v_lat, v_lng, bus_idx, board_idx, route_stops_coords, dist_to_board
            ) or (dist_to_board * 1.28)
            dwell_min = (stops_away * 0.4) if (stops_away is not None and stops_away > 0) else 0.0
            eta_min = max(1, int(round(((corridor_km / eff_speed) * 60.0) + dwell_min)))
            if v.get("speed_kmh") is not None:
                eta_source = "gps_telemetry"

        age_sec = max(0, int(round(now_epoch - (v["timestamp"] or now_epoch))))
        is_stationary_far = (
            v.get("speed_kmh") is not None
            and v["speed_kmh"] < 2.0
            and (dist_to_board or 0.0) > 0.45
        )
        eta_arrival_time = (
            datetime.fromtimestamp(now_epoch + eta_min * 60).strftime("%I:%M %p").lstrip("0")
            if eta_min is not None
            else None
        )
        eta_confidence = (
            "GTFS-RT Schedule"
            if eta_source == "gtfs_rt_trip_update"
            else ("Live GPS Speed" if eta_source == "gps_telemetry" else "Corridor Est.")
        )
        item = {
            **v,
            "exact_route_match": exact_variant,
            "distance_to_board_km": dist_to_board,
            "stops_away": stops_away,
            "eta_minutes": eta_min,
            "eta_arrival_time": eta_arrival_time,
            "eta_source": eta_source,
            "eta_confidence": eta_confidence,
            "direction_status": direction_status,
            "recommended": False,
            "last_seen_sec_ago": age_sec,
            "is_stationary_far": is_stationary_far,
        }
        enriched.append(item)

    # Filter out stale ghost pings (> 7 min old) whenever any fresh active ping exists
    fresh_pool = [b for b in enriched if b["last_seen_sec_ago"] <= _MAX_VEHICLE_AGE_SEC]
    if fresh_pool:
        enriched = fresh_pool

    # Sort: approaching first, fresh telemetry (<= 180s) before older, moving before parked, exact route match, closest ETA
    status_rank = {"approaching": 0, "en_route": 1, "passed_boarding": 2, "opposite_direction": 3}
    enriched.sort(
        key=lambda x: (
            status_rank.get(x["direction_status"], 2),
            0 if x["last_seen_sec_ago"] <= 180 else 1,
            1 if x.get("is_stationary_far") else 0,
            0 if x["exact_route_match"] else 1,
            x["eta_minutes"] if x["eta_minutes"] is not None else 9999,
            x["distance_to_board_km"] if x["distance_to_board_km"] is not None else 9999.0,
        )
    )

    approaching = [b for b in enriched if b["direction_status"] == "approaching"]
    recommended_bus = approaching[0] if approaching else (enriched[0] if enriched else None)
    if recommended_bus is not None and recommended_bus["direction_status"] in ("approaching", "en_route"):
        recommended_bus["recommended"] = True

    feed_age = max(0, int(round(now_epoch - state["feed_timestamp"]))) if state.get("feed_timestamp") else None
    matched_names = sorted({b["route_short_name"] for b in enriched})

    return {
        "status": "ok" if not state.get("last_error") or enriched else "degraded",
        "source": "maps.reclaim.city GTFS-RT (ODbL)",
        "route": route_no,
        "matched_routes": matched_names,
        "feed_age_sec": feed_age,
        "active_count": len(enriched),
        "approaching_count": len(approaching),
        "recommended_bus": recommended_bus,
        "buses": enriched,
        "error": state.get("last_error"),
    }


def get_live_buses_nearby(
    lat: float,
    lng: float,
    radius_km: float = 1.5,
    limit: int = 25,
    force_refresh: bool = False,
) -> dict[str, Any]:
    """Return active buses within `radius_km` of (lat, lng), closest first."""
    state = refresh_live_feeds(force=force_refresh)
    now_epoch = time.time()
    nearby: list[dict[str, Any]] = []

    for v in state.get("vehicles", []):
        d = _haversine_km(lat, lng, v["lat"], v["lng"])
        if d <= radius_km:
            age_sec = max(0, int(round(now_epoch - (v["timestamp"] or now_epoch))))
            nearby.append({
                **v,
                "distance_km": round(d, 2),
                "eta_minutes": max(1, int(round((d * 1.25 / _estimated_bus_speed_kmh()) * 60.0))),
                "last_seen_sec_ago": age_sec,
            })

    nearby.sort(key=lambda x: x["distance_km"])
    feed_age = max(0, int(round(now_epoch - state["feed_timestamp"]))) if state.get("feed_timestamp") else None
    return {
        "status": "ok" if not state.get("last_error") or nearby else "degraded",
        "source": "maps.reclaim.city GTFS-RT (ODbL)",
        "lat": lat,
        "lng": lng,
        "radius_km": radius_km,
        "feed_age_sec": feed_age,
        "count": len(nearby[:limit]),
        "buses": nearby[:limit],
    }


def get_live_feed_status() -> dict[str, Any]:
    state = refresh_live_feeds(force=False)
    now_epoch = time.time()
    return {
        "status": "ok" if not state.get("last_error") else "degraded",
        "source": "maps.reclaim.city GTFS-RT (ODbL)",
        "total_active_vehicles": len(state.get("vehicles", [])),
        "total_trip_updates": len(state.get("trip_updates", {})),
        "feed_age_sec": max(0, int(round(now_epoch - state["feed_timestamp"]))) if state.get("feed_timestamp") else None,
        "routes_indexed": len(_routes_map),
        "stops_indexed": len(_stops_map),
        "error": state.get("last_error"),
    }


def get_live_summary_for_routes(
    routes: list[str],
    board_lat: Optional[float] = None,
    board_lng: Optional[float] = None,
    alight_lat: Optional[float] = None,
    alight_lng: Optional[float] = None,
    board_stop_name: Optional[str] = None,
    alight_stop_name: Optional[str] = None,
    route_stops_map: Optional[dict[str, list[tuple[str, float, float]]]] = None,
    max_routes: int = 8,
    max_map_buses: int = 12,
) -> dict[str, Any]:
    """Evaluate multiple candidate BMTC routes in a single feed fetch and pick the nearest approaching bus."""
    state = refresh_live_feeds(force=False)
    by_route: dict[str, dict[str, Any]] = {}
    best_bus: Optional[dict[str, Any]] = None
    best_route: Optional[str] = None
    seen_vid: set[str] = set()
    map_buses: list[dict[str, Any]] = []
    feed_age_sec: Optional[int] = None

    for r_no in routes[:max_routes]:
        if not r_no or r_no in by_route:
            continue
        r_coords = route_stops_map.get(r_no) if route_stops_map else None
        res = get_live_buses_for_route(
            r_no,
            board_lat=board_lat,
            board_lng=board_lng,
            alight_lat=alight_lat,
            alight_lng=alight_lng,
            board_stop_name=board_stop_name,
            alight_stop_name=alight_stop_name,
            route_stops_coords=r_coords,
        )
        if feed_age_sec is None:
            feed_age_sec = res.get("feed_age_sec")

        rec = res.get("recommended_bus")
        approaching_buses = [b for b in res.get("buses", []) if b.get("direction_status") == "approaching"]
        by_route[r_no] = {
            "active_count": res.get("active_count", 0),
            "approaching_count": res.get("approaching_count", 0),
            "eta_minutes": rec.get("eta_minutes") if (rec and rec.get("direction_status") == "approaching") else None,
            "vehicle_label": rec.get("vehicle_label") if rec else None,
            "current_stop_name": rec.get("current_stop_name") if rec else None,
            "stops_away": rec.get("stops_away") if rec else None,
            "eta_source": rec.get("eta_source") if rec else None,
            "direction_status": rec.get("direction_status") if rec else None,
        }

        if approaching_buses:
            cand = approaching_buses[0]
            cand_eta = cand.get("eta_minutes") if cand.get("eta_minutes") is not None else 9999
            cand_age = 0 if (cand.get("last_seen_sec_ago", 999) <= 300) else 1
            if best_bus is None:
                best_bus = {**cand, "matched_plan_route": r_no}
                best_route = r_no
            else:
                best_eta = best_bus.get("eta_minutes") if best_bus.get("eta_minutes") is not None else 9999
                best_age = 0 if (best_bus.get("last_seen_sec_ago", 999) <= 300) else 1
                if (cand_age, cand_eta) < (best_age, best_eta):
                    best_bus = {**cand, "matched_plan_route": r_no}
                    best_route = r_no

        for b in res.get("buses", []):
            vid = b.get("vehicle_id") or b.get("vehicle_label")
            if vid and vid not in seen_vid and len(map_buses) < max_map_buses:
                seen_vid.add(vid)
                map_buses.append({**b, "matched_plan_route": r_no})

    # If no strictly approaching bus found across all routes, keep fallback bus on primary route
    if best_bus is None and map_buses:
        best_bus = {**map_buses[0]}
        best_route = best_bus.get("matched_plan_route")

    return {
        "status": "ok" if not state.get("last_error") or map_buses else "degraded",
        "source": "maps.reclaim.city GTFS-RT (ODbL)",
        "feed_age_sec": feed_age_sec,
        "best_live_route": best_route,
        "nearest_approaching_bus": best_bus,
        "approaching_total": sum(v["approaching_count"] for v in by_route.values()),
        "active_total": len(map_buses),
        "by_route": by_route,
        "live_buses": map_buses,
    }
