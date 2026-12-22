"""Unit & FastAPI integration tests for live BMTC GTFS-RT bus tracking."""

import os
import struct
import time

from fastapi.testclient import TestClient

from backend.modes.bmtc.features import live_tracker


def _varint(val: int) -> bytes:
    out = bytearray()
    v = int(val)
    while v > 0x7F:
        out.append((v & 0x7F) | 0x80)
        v >>= 7
    out.append(v & 0x7F)
    return bytes(out)


def _field_varint(fn: int, val: int) -> bytes:
    return _varint((fn << 3) | 0) + _varint(val)


def _field_bytes(fn: int, data: bytes) -> bytes:
    return _varint((fn << 3) | 2) + _varint(len(data)) + data


def _field_str(fn: int, text: str) -> bytes:
    return _field_bytes(fn, text.encode("utf-8"))


def _field_float(fn: int, val: float) -> bytes:
    return _varint((fn << 3) | 5) + struct.pack("<f", val)


def _build_synthetic_vp_pb(now_epoch: int) -> bytes:
    """Build synthetic GTFS-RT FeedMessage with 2 buses (approaching & already passed)."""
    header = _field_str(1, "2.0") + _field_varint(3, now_epoch)

    # Bus 1: approaching Hosakerehalli Petrol Bunk from the north (Agrahara Dasarahalli area)
    trip1 = _field_str(1, "T_APP") + _field_str(5, "BMTC:9b1466fba89c")
    pos1 = _field_float(1, 12.9520) + _field_float(2, 77.5400) + _field_float(3, 180.0) + _field_float(5, 7.5)
    veh1 = _field_str(1, "KA51AK7324") + _field_str(2, "KA51AK7324")
    vp1 = _field_bytes(1, trip1) + _field_bytes(2, pos1) + _field_varint(3, 10) + _field_varint(5, now_epoch - 20) + _field_bytes(8, veh1)
    ent1 = _field_str(1, "e1") + _field_bytes(4, vp1)

    # Bus 2: already passed Hosakerehalli Petrol Bunk, heading SE to Banashankari (bearing 115, board is NW at 295)
    trip2 = _field_str(1, "T_PAS") + _field_str(5, "BMTC:9b1466fba89c")
    pos2 = _field_float(1, 12.9230) + _field_float(2, 77.5620) + _field_float(3, 115.0) + _field_float(5, 6.0)
    veh2 = _field_str(1, "KA57F4746") + _field_str(2, "KA57F4746")
    vp2 = _field_bytes(1, trip2) + _field_bytes(2, pos2) + _field_varint(3, 25) + _field_varint(5, now_epoch - 15) + _field_bytes(8, veh2)
    ent2 = _field_str(1, "e2") + _field_bytes(4, vp2)

    return _field_bytes(1, header) + _field_bytes(2, ent1) + _field_bytes(2, ent2)


def _build_synthetic_tu_pb(now_epoch: int) -> bytes:
    header = _field_str(1, "2.0") + _field_varint(3, now_epoch)
    trip1 = _field_str(1, "T_APP") + _field_str(5, "BMTC:9b1466fba89c")
    arr1 = _field_varint(2, now_epoch + 420)  # +7 min ETA
    stu1 = _field_varint(1, 16) + _field_bytes(2, arr1) + _field_str(4, "STOP_HSR")
    tu1 = _field_bytes(1, trip1) + _field_bytes(2, stu1)
    ent1 = _field_str(1, "tu1") + _field_bytes(3, tu1)
    return _field_bytes(1, header) + _field_bytes(2, ent1)


def test_protobuf_decode_and_direction_classification(monkeypatch):
    now_epoch = int(time.time())
    live_tracker._ensure_lookup_loaded()
    monkeypatch.setitem(live_tracker._routes_map, "BMTC:9b1466fba89c", ["410-AB", "BSK <-> JHC"])
    monkeypatch.setitem(live_tracker._short_to_route_ids, "410AB", ["BMTC:9b1466fba89c"])
    monkeypatch.setitem(live_tracker._stops_map, "STOP_HSR", ["Hosakerehalli Petrol Bunk", 12.9337, 77.53936])

    feed_ts, vehicles = live_tracker._decode_vehicle_positions(_build_synthetic_vp_pb(now_epoch))
    trip_updates = live_tracker._decode_trip_updates(_build_synthetic_tu_pb(now_epoch))

    assert feed_ts == now_epoch
    assert len(vehicles) == 2
    assert "T_APP" in trip_updates

    monkeypatch.setitem(live_tracker._rt_state, "fetched_at", float(now_epoch))
    monkeypatch.setitem(live_tracker._rt_state, "failed_at", 0.0)
    monkeypatch.setitem(live_tracker._rt_state, "feed_timestamp", feed_ts)
    monkeypatch.setitem(live_tracker._rt_state, "vehicles", vehicles)
    monkeypatch.setitem(
        live_tracker._rt_state,
        "vehicles_by_route",
        {"BMTC:9b1466fba89c": vehicles},
    )
    monkeypatch.setitem(live_tracker._rt_state, "trip_updates", trip_updates)
    monkeypatch.setitem(live_tracker._rt_state, "last_error", None)

    res = live_tracker.get_live_buses_for_route(
        "410-AB",
        board_lat=12.9337,
        board_lng=77.53936,
        alight_lat=12.91797,
        alight_lng=77.57384,
        board_stop_name="Hosakerehalli Petrol Bunk",
        alight_stop_name="Banashankari Bus Station",
    )

    assert res["active_count"] == 2
    assert res["approaching_count"] == 1
    rec = res["recommended_bus"]
    assert rec is not None
    assert rec["vehicle_label"] == "KA51AK7324"
    assert rec["direction_status"] == "approaching"
    assert rec["stops_away"] == 6
    assert 6 <= rec["eta_minutes"] <= 8
    assert rec["eta_source"] == "gtfs_rt_trip_update"

    passed = [b for b in res["buses"] if b["vehicle_label"] == "KA57F4746"][0]
    assert passed["direction_status"] == "passed_boarding"


def test_live_summary_multi_route_and_nearby(monkeypatch):
    now_epoch = int(time.time())
    v_fast = {
        "vehicle_id": "KA01F1111",
        "vehicle_label": "KA01F1111",
        "trip_id": "T1",
        "route_id": "R1",
        "route_short_name": "410-AB",
        "route_long_name": "Route 410-AB",
        "headsign": "Banashankari",
        "direction_id": "1",
        "lat": 12.9400,
        "lng": 77.5400,
        "bearing": 180.0,
        "speed_kmh": 24.0,
        "current_stop_seq": 10,
        "current_stop_id": "S1",
        "current_stop_name": "Veerabhadranagar",
        "timestamp": now_epoch - 10,
    }
    monkeypatch.setitem(live_tracker._short_to_route_ids, "410AB", ["R1"])
    monkeypatch.setitem(live_tracker._rt_state, "fetched_at", float(now_epoch))
    monkeypatch.setitem(live_tracker._rt_state, "failed_at", 0.0)
    monkeypatch.setitem(live_tracker._rt_state, "feed_timestamp", now_epoch)
    monkeypatch.setitem(live_tracker._rt_state, "vehicles", [v_fast])
    monkeypatch.setitem(live_tracker._rt_state, "vehicles_by_route", {"R1": [v_fast]})
    monkeypatch.setitem(live_tracker._rt_state, "trip_updates", {})
    monkeypatch.setitem(live_tracker._rt_state, "last_error", None)

    summary = live_tracker.get_live_summary_for_routes(
        ["410-AB", "13-J"],
        board_lat=12.9337,
        board_lng=77.53936,
        alight_lat=12.91797,
        alight_lng=77.57384,
        board_stop_name="Hosakerehalli Petrol Bunk",
        alight_stop_name="Banashankari",
    )
    assert summary["best_live_route"] == "410-AB"
    assert summary["nearest_approaching_bus"]["vehicle_label"] == "KA01F1111"

    nearby = live_tracker.get_live_buses_nearby(12.9337, 77.53936, radius_km=1.5)
    assert nearby["count"] == 1
    assert nearby["buses"][0]["vehicle_label"] == "KA01F1111"


def test_fastapi_live_endpoints_offline_safe(monkeypatch):
    monkeypatch.setenv("BMTC_LIVE_DISABLE", "1")
    now_epoch = int(time.time())
    monkeypatch.setitem(live_tracker._rt_state, "fetched_at", float(now_epoch))
    monkeypatch.setitem(live_tracker._rt_state, "feed_timestamp", now_epoch)
    monkeypatch.setitem(live_tracker._rt_state, "vehicles", [])
    monkeypatch.setitem(live_tracker._rt_state, "vehicles_by_route", {})
    monkeypatch.setitem(live_tracker._rt_state, "trip_updates", {})
    monkeypatch.setitem(live_tracker._rt_state, "last_error", None)

    from backend.main import app

    client = TestClient(app)
    r_status = client.get("/api/bmtc/live/status")
    assert r_status.status_code == 200
    assert r_status.json()["status"] == "ok"

    r_route = client.get("/api/bmtc/live/route", params={"route": "410-AB"})
    assert r_route.status_code == 200
    assert "buses" in r_route.json()

    r_nearby = client.get("/api/bmtc/live/nearby", params={"lat": 12.9716, "lng": 77.5946})
    assert r_nearby.status_code == 200
    assert "buses" in r_nearby.json()


def test_reverse_direction_bus_on_alight_side_is_rejected(monkeypatch):
    """A bus on the Konappana side heading NW back toward Silk Board must be opposite_direction, not approaching."""
    now_epoch = int(time.time())
    v_rev = {
        "vehicle_id": "KA51REV01",
        "vehicle_label": "KA51REV01",
        "trip_id": "T_REV",
        "route_id": "R600F",
        "route_short_name": "600-F",
        "route_long_name": "Banashankari <-> Attibele",
        "headsign": "Banashankari Bus Station",
        "direction_id": "1",
        "lat": 12.8847,
        "lng": 77.6426,
        "bearing": 328.0,  # Heading NW back to Silk Board (opposite of Silk Board -> Konappana 143 deg)
        "speed_kmh": 22.0,
        "current_stop_seq": 14,
        "current_stop_id": "KDL",
        "current_stop_name": "Kudlu Gate",
        "timestamp": now_epoch - 15,
    }
    monkeypatch.setitem(live_tracker._short_to_route_ids, "600F", ["R600F"])
    monkeypatch.setitem(live_tracker._rt_state, "fetched_at", float(now_epoch))
    monkeypatch.setitem(live_tracker._rt_state, "failed_at", 0.0)
    monkeypatch.setitem(live_tracker._rt_state, "feed_timestamp", now_epoch)
    monkeypatch.setitem(live_tracker._rt_state, "vehicles", [v_rev])
    monkeypatch.setitem(live_tracker._rt_state, "vehicles_by_route", {"R600F": [v_rev]})
    monkeypatch.setitem(live_tracker._rt_state, "trip_updates", {})
    monkeypatch.setitem(live_tracker._rt_state, "last_error", None)

    res = live_tracker.get_live_buses_for_route(
        "600-F",
        board_lat=12.9174,
        board_lng=77.6238,
        alight_lat=12.8520,
        alight_lng=77.6745,
        board_stop_name="Central Silk Board",
        alight_stop_name="Konappana Agrahara",
    )
    assert res["approaching_count"] == 0
    assert res["buses"][0]["direction_status"] == "opposite_direction"


def test_corridor_distance_and_stale_ping_filtering(monkeypatch):
    now_epoch = int(time.time())
    live_tracker._ensure_lookup_loaded()

    stops_coords = [
        ("Stop A", 12.9000, 77.5500),
        ("Stop B (Bend)", 12.9150, 77.5750),
        ("Stop C (Board)", 12.9200, 77.5550),
    ]
    corridor_km = live_tracker._corridor_distance_km(12.9005, 77.5502, 0, 2, stops_coords, 2.2)
    direct_km = live_tracker._haversine_km(12.9005, 77.5502, 12.9200, 77.5550)
    # Curved corridor route must be noticeably longer than straight line
    assert corridor_km > direct_km * 1.5

    # Stale ghost bus (> 15 min old) is filtered out when fresh approaching bus exists
    v_stale = {
        "vehicle_id": "GHOST", "vehicle_label": "KA01GHOST", "trip_id": "TS",
        "route_id": "R500C", "route_short_name": "500-C", "route_long_name": "",
        "headsign": "", "direction_id": "0", "lat": 12.9195, "lng": 77.5550,
        "bearing": 0.0, "speed_kmh": 0.0, "current_stop_seq": 2,
        "current_stop_id": "SC", "current_stop_name": "Stop C (Board)",
        "timestamp": now_epoch - 1200,
    }
    v_fresh = {
        "vehicle_id": "FRESH", "vehicle_label": "KA57FRESH", "trip_id": "TF",
        "route_id": "R500C", "route_short_name": "500-C", "route_long_name": "",
        "headsign": "", "direction_id": "0", "lat": 12.9050, "lng": 77.5520,
        "bearing": 20.0, "speed_kmh": 24.0, "current_stop_seq": 1,
        "current_stop_id": "SA", "current_stop_name": "Stop A",
        "timestamp": now_epoch - 15,
    }
    monkeypatch.setitem(live_tracker._base_to_route_ids, "500C", ["R500C"])
    monkeypatch.setitem(live_tracker._rt_state, "fetched_at", float(now_epoch))
    monkeypatch.setitem(live_tracker._rt_state, "failed_at", 0.0)
    monkeypatch.setitem(live_tracker._rt_state, "feed_timestamp", now_epoch)
    monkeypatch.setitem(live_tracker._rt_state, "vehicles", [v_stale, v_fresh])
    monkeypatch.setitem(live_tracker._rt_state, "vehicles_by_route", {"R500C": [v_stale, v_fresh]})
    monkeypatch.setitem(live_tracker._rt_state, "trip_updates", {})
    monkeypatch.setitem(live_tracker._rt_state, "last_error", None)

    res = live_tracker.get_live_buses_for_route(
        "V-500C",
        board_lat=12.9200,
        board_lng=77.5550,
        alight_lat=12.9400,
        alight_lng=77.5600,
        route_stops_coords=stops_coords,
    )
    assert res["recommended_bus"]["vehicle_id"] == "FRESH"
    assert all(b["vehicle_id"] != "GHOST" for b in res["buses"])


