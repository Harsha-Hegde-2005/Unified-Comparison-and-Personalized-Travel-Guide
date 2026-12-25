import os
import time
from datetime import datetime
import requests
from dotenv import load_dotenv

# Load environment variables from .env
load_dotenv()

GOOGLE_MAPS_KEY = os.environ.get("GOOGLE_MAPS_API_KEY", "")
GOOGLE_DIST_URL = "https://maps.googleapis.com/maps/api/distancematrix/json"
GOOGLE_ROUTES_V2_URL = "https://routes.googleapis.com/directions/v2:computeRoutes"


class DistanceEngine:
    """
    Calculates road distance (km) and duration (min) between two coordinates
    with distinct routing for 4-wheelers ('driving') vs 2-wheelers ('two_wheeler').
    Gracefully falls back from Google Routes v2 / Distance Matrix to OSRM, then Haversine.
    """

    google_maps_disabled = False
    _google_fail_until = 0.0
    _routes_v2_fail_until = 0.0
    _osrm_fail_until = 0.0

    def __init__(self):
        # Instance-level cache so it resets cleanly on every server reload
        self._cache = {}

    def get_distance(
        self,
        source_coords: dict,
        destination_coords: dict,
        departure_time=None,
        travel_mode: str = "driving",
    ) -> dict:
        """
        Returns road distance and duration for 'driving' (4W) or 'two_wheeler' (2W).
        """
        mode_norm = "two_wheeler" if str(travel_mode).lower() in ("two_wheeler", "bike", "2w", "motorcycle") else "driving"
        time_key = departure_time.hour if departure_time else -1
        cache_key = (
            round(source_coords["latitude"], 5),
            round(source_coords["longitude"], 5),
            round(destination_coords["latitude"], 5),
            round(destination_coords["longitude"], 5),
            time_key,
            mode_norm,
        )
        if cache_key in self._cache:
            return self._cache[cache_key]

        result = self._get_distance_raw(source_coords, destination_coords, departure_time, mode_norm)
        self._cache[cache_key] = result
        return result

    def _get_distance_raw(
        self,
        source_coords: dict,
        destination_coords: dict,
        departure_time=None,
        travel_mode: str = "driving",
    ) -> dict:
        now_ts = time.time()
        key = os.environ.get("GOOGLE_MAPS_API_KEY", "").strip()

        if key and not DistanceEngine.google_maps_disabled and now_ts >= DistanceEngine._routes_v2_fail_until:
            try:
                return self._google_routes_v2(source_coords, destination_coords, key, travel_mode, departure_time)
            except Exception as e:
                DistanceEngine._routes_v2_fail_until = now_ts + 120.0
                print(f"Google Routes v2 ({travel_mode}) failed: {e}")

        if travel_mode == "driving" and key and not DistanceEngine.google_maps_disabled and now_ts >= DistanceEngine._google_fail_until:
            try:
                return self._google(source_coords, destination_coords, key, departure_time)
            except Exception as e:
                DistanceEngine._google_fail_until = now_ts + 120.0
                print(f"Google Maps Distance Matrix failed: {e}. Falling back to OSRM.")

        if now_ts >= DistanceEngine._osrm_fail_until:
            try:
                return self._osrm(source_coords, destination_coords, travel_mode)
            except Exception as e:
                DistanceEngine._osrm_fail_until = now_ts + 120.0
                print(f"OSRM API ({travel_mode}) failed: {e}. Falling back to Haversine.")

        return self._haversine(source_coords, destination_coords, travel_mode)

    def _google_routes_v2(
        self,
        src: dict,
        dst: dict,
        key: str,
        travel_mode: str,
        departure_time=None,
    ) -> dict:
        g_mode = "TWO_WHEELER" if travel_mode == "two_wheeler" else "DRIVE"
        body = {
            "origin": {"location": {"latLng": {"latitude": src["latitude"], "longitude": src["longitude"]}}},
            "destination": {"location": {"latLng": {"latitude": dst["latitude"], "longitude": dst["longitude"]}}},
            "travelMode": g_mode,
            "routingPreference": "TRAFFIC_AWARE",
        }
        if departure_time:
            epoch = int(departure_time.timestamp())
            now_epoch = int(datetime.now().timestamp())
            if epoch > now_epoch + 60:
                from datetime import timezone
                dt_utc = datetime.fromtimestamp(epoch, tz=timezone.utc)
                body["departureTime"] = dt_utc.strftime("%Y-%m-%dT%H:%M:%SZ")

        headers = {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": key,
            "X-Goog-FieldMask": "routes.distanceMeters,routes.duration,routes.staticDuration",
        }
        resp = requests.post(GOOGLE_ROUTES_V2_URL, json=body, headers=headers, timeout=2.2)
        resp.raise_for_status()
        data = resp.json()
        routes = data.get("routes") or []
        if not routes:
            raise ValueError(f"Empty Routes v2 response for {g_mode}")

        r0 = routes[0]
        dist_m = float(r0.get("distanceMeters", 0))
        dur_s = float(str(r0.get("duration", "0s")).rstrip("s") or 0)
        static_s = float(str(r0.get("staticDuration", r0.get("duration", "0s"))).rstrip("s") or dur_s)

        if dist_m <= 0:
            raise ValueError("Routes v2 returned 0m")

        return {
            "distance_km": round(dist_m / 1000.0, 2),
            "duration_min": round(max(1.0, dur_s / 60.0), 1),
            "free_flow_duration_min": round(max(1.0, static_s / 60.0), 1),
            "source": f"google_{travel_mode}",
            "travel_mode": travel_mode,
        }

    def _google(self, src: dict, dst: dict, key: str, departure_time = None) -> dict:
        params = {
            "origins": f"{src['latitude']},{src['longitude']}",
            "destinations": f"{dst['latitude']},{dst['longitude']}",
            "mode": "driving",
            "units": "metric",
            "key": key,
        }
        if departure_time:
            epoch = int(departure_time.timestamp())
            now_epoch = int(datetime.now().timestamp())
            params["departure_time"] = max(now_epoch, epoch)
            params["traffic_model"] = "best_guess"

        resp = requests.get(
            GOOGLE_DIST_URL,
            params=params,
            timeout=2.0,
        )
        resp.raise_for_status()
        data = resp.json()

        if data.get("status") != "OK":
            raise ValueError(f"Google Maps error: {data.get('status')}")

        elem = data["rows"][0]["elements"][0]
        if elem["status"] != "OK":
            raise ValueError(f"Route not found: {elem['status']}")

        free_flow_sec = elem["duration"]["value"]
        duration_sec = elem.get("duration_in_traffic", elem["duration"])["value"]

        return {
            "distance_km": round(elem["distance"]["value"] / 1000, 2),
            "duration_min": round(duration_sec / 60, 1),
            "free_flow_duration_min": round(free_flow_sec / 60, 1),
            "source": "google_driving",
            "travel_mode": "driving",
        }

    def _osrm(self, src: dict, dst: dict, travel_mode: str = "driving") -> dict:
        # OSRM 'bike' uses narrow inner streets/service lanes unavailable to 4-wheelers
        profile = "bike" if travel_mode == "two_wheeler" else "driving"
        url = f"https://router.project-osrm.org/route/v1/{profile}/{src['longitude']},{src['latitude']};{dst['longitude']},{dst['latitude']}"
        params = {"overview": "false"}
        resp = requests.get(
            url,
            params=params,
            headers={"User-Agent": "BengaluruGo-FareCalculator/1.0"},
            timeout=2.0
        )
        resp.raise_for_status()
        data = resp.json()

        if data.get("code") != "Ok":
            raise ValueError(f"OSRM routing error: {data.get('message', 'Route not found')}")

        route = data["routes"][0]
        dist_km = round(route["distance"] / 1000, 2)
        # Re-scale OSRM 'bike' (bicycle ~16 km/h) to realistic 2-wheeler urban free-flow (~28 km/h)
        dur_min = round((dist_km / 28.0) * 60.0, 1) if profile == "bike" else round(route["duration"] / 60, 1)
        return {
            "distance_km": dist_km,
            "duration_min": dur_min,
            "free_flow_duration_min": dur_min,
            "source": f"osrm_{travel_mode}",
            "travel_mode": travel_mode,
        }

    def _haversine(self, src: dict, dst: dict, travel_mode: str = "driving") -> dict:
        from math import radians, sin, cos, sqrt, atan2
        lat1, lon1 = src["latitude"], src["longitude"]
        lat2, lon2 = dst["latitude"], dst["longitude"]
        R = 6371
        dlat = radians(lat2 - lat1)
        dlon = radians(lon2 - lon1)
        a = sin(dlat / 2) ** 2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(dlon / 2) ** 2
        factor = 1.18 if travel_mode == "two_wheeler" else 1.3
        dist_km = 2 * R * atan2(sqrt(a), sqrt(1 - a)) * factor

        speed_kmh = 28.0 if travel_mode == "two_wheeler" else 30.0
        duration_min = dist_km / speed_kmh * 60
        return {
            "distance_km": round(dist_km, 2),
            "duration_min": round(duration_min, 1),
            "free_flow_duration_min": round(duration_min, 1),
            "source": f"haversine_{travel_mode}",
            "travel_mode": travel_mode,
        }