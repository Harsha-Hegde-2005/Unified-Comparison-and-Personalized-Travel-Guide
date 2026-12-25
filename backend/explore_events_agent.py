"""
explore_events_agent.py
=======================
1. OnlineBengaluruEventsAgent:
   Background-scheduled & on-demand online event tracker for Bengaluru
   (live Events, Movies, and Concerts fetched from public online RSS feeds,
   enriched with Bengaluru venue coordinates and transit hubs).
2. UserHistoryExploreModel:
   Personalized daily recommendation model trained on each user's Journey
   history (recent searches, saved corridors, GPS-completed rides, preferred modes)
   plus deterministic day-of-year diversity so different places are suggested
   every day across Malls, Restaurants, Hospitals, Tourist Places, Trending
   Hangouts, Events, Movies, Concerts, and Personalized Picks ("for_you").
"""

from __future__ import annotations

import hashlib
import math
import os
import re
import threading
import time
import xml.etree.ElementTree as ET
from datetime import datetime
from typing import Any, Callable, Dict, List, Optional, Tuple

import poi_data

try:
    import requests
except Exception:  # pragma: no cover
    requests = None  # type: ignore

# ── Bengaluru Transit Hubs & Venue Mapping ────────────────────────────────────
BENGALURU_AREA_STOP_MAP: Dict[str, Tuple[str, float, float]] = {
    "indiranagar": ("Indiranagar", 12.9784, 77.6408),
    "koramangala": ("Koramangala", 12.9352, 77.6245),
    "whitefield": ("Whitefield", 12.9698, 77.7500),
    "phoenix": ("Phoenix Marketcity Bengaluru", 12.9958, 77.6964),
    "orion": ("Orion Mall Rajajinagar", 13.0110, 77.5549),
    "lulu": ("Lulu Mall Bengaluru", 12.9818, 77.5624),
    "mantri": ("Mantri Square Mall", 12.9916, 77.5712),
    "ub city": ("UB City", 12.9716, 77.5960),
    "mg road": ("MG Road", 12.9756, 77.6066),
    "church street": ("Church Street Bengaluru", 12.9752, 77.6038),
    "palace grounds": ("Bangalore Palace", 12.9988, 77.5921),
    "jayamahal": ("Jayamahal Palace Bengaluru", 12.9952, 77.5969),
    "manpho": ("Hebbal", 13.0358, 77.5970),
    "biec": ("Madavara", 13.0620, 77.4751),
    "majestic": ("Kempegowda Bus Station (Majestic)", 12.9767, 77.5713),
    "jayanagar": ("Jayanagar", 12.9308, 77.5838),
    "jp nagar": ("JP Nagar", 12.9063, 77.5857),
    "ranga shankara": ("Ranga Shankara JP Nagar", 12.9096, 77.5866),
    "chowdiah": ("Malleswaram", 13.0031, 77.5643),
    "malleshwaram": ("Malleswaram", 13.0031, 77.5643),
    "hebbal": ("Hebbal", 13.0358, 77.5970),
    "electronic city": ("Electronic City", 12.8452, 77.6602),
    "silk board": ("Central Silk Board", 12.9174, 77.6238),
    "banashankari": ("Banashankari", 12.9255, 77.5468),
    "cubbon": ("Cubbon Park", 12.9763, 77.5929),
    "lalbagh": ("Lalbagh Botanical Garden", 12.9507, 77.5848),
    "btm": ("BTM Layout", 12.9166, 77.6101),
    "marathahalli": ("Marathahalli", 12.9591, 77.6974),
    "hsr": ("HSR Layout", 12.9121, 77.6446),
    "sadashivanagar": ("Sadashivanagar", 13.0068, 77.5813),
    "yeshwanthpur": ("Yeshwantpur", 13.0238, 77.5529),
}

# Rich curated Trending Hotspots, Multiplexes, & Venues across Bengaluru
CURATED_TRENDING_PLACES: List[Dict[str, Any]] = [
    {
        "name": "Church Street Social & Bookworm Hub",
        "category": "trending",
        "vibe": "Cafes · Street Art · Walkable",
        "timing": "10:00 AM – 11:30 PM",
        "address": "Church Street, off MG Road, Bengaluru",
        "lat": 12.9752,
        "lng": 77.6038,
        "transit_tip": "Direct Purple Line exit at MG Road Metro",
        "rating": 4.7,
    },
    {
        "name": "Indiranagar 100 Feet Road Cafe Mile",
        "category": "trending",
        "vibe": "Roasteries · Live Gigs · Boutiques",
        "timing": "9:00 AM – 12:30 AM",
        "address": "100 Feet Road, Indiranagar, Bengaluru",
        "lat": 12.9784,
        "lng": 77.6408,
        "transit_tip": "3 min walk from Indiranagar Metro",
        "rating": 4.8,
    },
    {
        "name": "Sankey Tank Promenade & Sadashivanagar",
        "category": "trending",
        "vibe": "Sunset Lake Walk · Scenic Runners",
        "timing": "5:30 AM – 8:00 PM",
        "address": "Malleshwaram / Sadashivanagar, Bengaluru",
        "lat": 13.0108,
        "lng": 77.5736,
        "transit_tip": "BMTC Feeder from Yeshwantpur & Mantri Metro",
        "rating": 4.6,
    },
    {
        "name": "Koramangala 4th Block Foodie District",
        "category": "trending",
        "vibe": "Startup Hangouts · Smash Burgers · Microbreweries",
        "timing": "11:00 AM – 1:00 AM",
        "address": "80 Feet Road, Koramangala 4th Block, Bengaluru",
        "lat": 12.9345,
        "lng": 77.6267,
        "transit_tip": "Frequent 500-series & Silk Board shuttles",
        "rating": 4.7,
    },
    {
        "name": "Jayanagar 4th Block Classic Hangout",
        "category": "trending",
        "vibe": "Filter Coffee · Heritage Bazaars · Ice Cream",
        "timing": "8:00 AM – 10:30 PM",
        "address": "4th Block Shopping Complex, Jayanagar",
        "lat": 12.9299,
        "lng": 77.5838,
        "transit_tip": "Direct Green Line at Jayanagar Metro",
        "rating": 4.7,
    },
    {
        "name": "Bhartiya City Chocoberry Walk & Arena",
        "category": "trending",
        "vibe": "Open-Air Concerts · Night Market",
        "timing": "10:00 AM – 11:00 PM",
        "address": "Thanisandra Main Road, North Bengaluru",
        "lat": 13.0815,
        "lng": 77.6384,
        "transit_tip": "BMTC 290-series & Airport express corridors",
        "rating": 4.6,
    },
    {
        "name": "Rameshwaram Cafe · JP Nagar & Brookfield",
        "category": "trending",
        "vibe": "Iconic Ghee Podi Idli · Late Night",
        "timing": "6:30 AM – 1:00 AM",
        "address": "JP Nagar / Indiranagar / Brookefield",
        "lat": 12.9665,
        "lng": 77.7176,
        "transit_tip": "Direct Metro at Kundalahalli / Indiranagar",
        "rating": 4.6,
    },
    {
        "name": "Lalbagh Glasshouse Botanical Trail",
        "category": "trending",
        "vibe": "Morning Wellness · Flower Heritage",
        "timing": "6:00 AM – 7:00 PM",
        "address": "Mavalli, Bengaluru",
        "lat": 12.9507,
        "lng": 77.5848,
        "transit_tip": "Steps away from Lalbagh Green Line Metro",
        "rating": 4.8,
    },
]

CURATED_MOVIES_VENUES: List[Dict[str, Any]] = [
    {
        "name": "PVR IMAX · Orion Mall Rajajinagar",
        "category": "movies",
        "vibe": "IMAX Laser · Multilingual Shows",
        "timing": "9:00 AM – 11:45 PM",
        "address": "Brigade Gateway, Rajajinagar",
        "lat": 13.0110,
        "lng": 77.5549,
        "route_stop": "Orion Mall",
        "rating": 4.7,
    },
    {
        "name": "PVR Phoenix Marketcity (4DX & Gold)",
        "category": "movies",
        "vibe": "4DX · Kannada, Hindi, English, Tamil, Telugu",
        "timing": "9:30 AM – 11:55 PM",
        "address": "Whitefield Main Rd, Mahadevapura",
        "lat": 12.9958,
        "lng": 77.6964,
        "route_stop": "Phoenix Marketcity Bengaluru",
        "rating": 4.6,
    },
    {
        "name": "PVR Director's Cut · Forum Rex Walk",
        "category": "movies",
        "vibe": "Luxury Recliner Cinema · Brigade Road",
        "timing": "10:00 AM – 11:45 PM",
        "address": "Brigade Road, off MG Road",
        "lat": 12.9739,
        "lng": 77.6074,
        "route_stop": "MG Road",
        "rating": 4.8,
    },
    {
        "name": "INOX Vega City IMAX · Bannerghatta Rd",
        "category": "movies",
        "vibe": "IMAX Screen · Near Pink Line",
        "timing": "9:15 AM – 11:30 PM",
        "address": "Srinivas Industrial Estate, Bannerghatta Rd",
        "lat": 12.9073,
        "lng": 77.6009,
        "route_stop": "JP Nagar 4th Phase",
        "rating": 4.6,
    },
    {
        "name": "Cinépolis IMAX · Nexus Shantiniketan",
        "category": "movies",
        "vibe": "IMAX · Whitefield Tech Corridor",
        "timing": "9:30 AM – 11:30 PM",
        "address": "ITPL Main Road, Hoodi, Whitefield",
        "lat": 12.9904,
        "lng": 77.7276,
        "route_stop": "Whitefield",
        "rating": 4.5,
    },
]


def _haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlng = math.radians(lng2 - lng1)
    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlng / 2) ** 2
    )
    return r * 2 * math.asin(math.sqrt(a))


def _infer_bengaluru_venue(text: str, default_hub: Tuple[str, float, float]) -> Tuple[str, float, float]:
    lower = (text or "").lower()
    for key, info in BENGALURU_AREA_STOP_MAP.items():
        if key in lower:
            return info
    return default_hub


def _strip_headline_publisher(raw_title: str) -> Tuple[str, str]:
    title = (raw_title or "").strip()
    publisher = "Bengaluru Live Web"
    if " - " in title:
        parts = title.rsplit(" - ", 1)
        if len(parts) == 2 and len(parts[1]) <= 45:
            title, publisher = parts[0].strip(), parts[1].strip()
    return title, publisher


class OnlineBengaluruEventsAgent:
    """Live online RSS agent that discovers positive Events, Movies & Concerts around Bengaluru."""

    RSS_FEEDS: Dict[str, str] = {
        "events": (
            "https://news.google.com/rss/search?"
            "q=Bengaluru+(festival+OR+exhibition+OR+standup+comedy+OR+carnival+OR+workshop)+-accident+-murder+-arrest+-death+when:14d&hl=en-IN&gl=IN&ceid=IN:en"
        ),
        "movies": (
            "https://news.google.com/rss/search?"
            "q=Bengaluru+(movie+release+OR+PVR+OR+INOX+OR+IMAX+OR+trailer+OR+box+office)+-accident+-death+-arrest+when:14d&hl=en-IN&gl=IN&ceid=IN:en"
        ),
        "concerts": (
            "https://news.google.com/rss/search?"
            "q=Bangalore+(music+concert+OR+live+gig+OR+music+festival+OR+tour+OR+tickets)+-harassment+-clash+-arrest+-death+when:14d&hl=en-IN&gl=IN&ceid=IN:en"
        ),
    }

    _BLOCKED_KEYWORDS = (
        "heart attack", "cardiac", "stroke", "dies", "died", "death", "dead", "killed",
        "murder", "suicide", "assault", "rape", "harassment", "clash", "arrest", "jailed",
        "police", "fir", "crime", "robbery", "theft", "scam", "fraud", "accident",
        "crash", "injured", "hospitalized", "icu", "disease", "cancer", "covid",
        "protest", "strike", "bandh", "court", "verdict", "bail", "ed raid", "cbi",
        "election", "minister", "mla", "mp ", "parliament", "budget", "sensex", "nifty",
        "share price", "stock", "fire breaks out", "flood", "waterlogging", "traffic jam",
    )

    _ALLOWED_POSITIVE_KEYWORDS: Dict[str, Tuple[str, ...]] = {
        "events": ("festival", "fest", "exhibition", "expo", "carnival", "comedy", "standup", "stand-up", "workshop", "art", "fair", "marathon", "cultural", "theatre", "market", "flea", "book"),
        "movies": ("movie", "film", "cinema", "pvr", "inox", "imax", "theatre", "screening", "trailer", "box office", "release", "kannada", "bollywood", "hollywood"),
        "concerts": ("concert", "music", "gig", "live show", "dj", "band", "singer", "orchestra", "symphony", "tour", "unplugged", "EDM", "festival"),
    }

    DEFAULT_HUBS: Dict[str, Tuple[str, float, float]] = {
        "events": ("Indiranagar", 12.9784, 77.6408),
        "movies": ("MG Road", 12.9756, 77.6066),
        "concerts": ("Bangalore Palace", 12.9988, 77.5921),
    }

    _lock = threading.Lock()
    _cache: Dict[str, List[Dict[str, Any]]] = {"events": [], "movies": [], "concerts": []}
    _last_synced_ts: float = 0.0
    _last_synced_iso: str = ""
    _last_error: Optional[str] = None
    _scheduler_started: bool = False
    TTL_SECONDS = 1800  # 30 minutes auto-refresh interval

    @classmethod
    def _parse_rss_feed(cls, cat: str, url: str) -> List[Dict[str, Any]]:
        if requests is None:
            return []
        headers = {
            "User-Agent": "BengaluruGo-EventsAgent/1.0 (+https://personalized-travel-guide-api.onrender.com)"
        }
        resp = requests.get(url, headers=headers, timeout=6.0)
        resp.raise_for_status()
        root = ET.fromstring(resp.content)
        default_hub = cls.DEFAULT_HUBS.get(cat, ("Kempegowda Bus Station (Majestic)", 12.9767, 77.5713))

        items: List[Dict[str, Any]] = []
        seen_titles = set()
        for idx, node in enumerate(root.findall(".//item")):
            raw_title = node.findtext("title") or ""
            link = (node.findtext("link") or "").strip()
            pub_date = (node.findtext("pubDate") or "").strip()
            src_el = node.find("source")
            src_name = src_el.text.strip() if (src_el is not None and src_el.text) else ""

            clean_title, fallback_pub = _strip_headline_publisher(raw_title)
            if not clean_title:
                continue
            title_low = clean_title.lower()
            # Strictly filter out irrelevant medical, crime, political, or tragedy news
            if any(bad in title_low for bad in cls._BLOCKED_KEYWORDS):
                continue
            pos_terms = cls._ALLOWED_POSITIVE_KEYWORDS.get(cat, ())
            if pos_terms and not any(good.lower() in title_low for good in pos_terms):
                continue
            norm_key = re.sub(r"\W+", "", title_low)[:50]
            if norm_key in seen_titles:
                continue
            seen_titles.add(norm_key)

            venue_name, lat, lng = _infer_bengaluru_venue(clean_title, default_hub)
            pub_short = pub_date[:16] if pub_date else "Today · Live"

            items.append(
                {
                    "id": f"live_{cat}_{idx}_{norm_key[:12]}",
                    "name": clean_title,
                    "category": cat,
                    "vibe": f"{src_name or fallback_pub} · {pub_short}",
                    "timing": pub_short,
                    "address": f"Venue / Hub: {venue_name}, Bengaluru",
                    "route_stop": venue_name,
                    "lat": lat,
                    "lng": lng,
                    "external_url": link,
                    "source": src_name or fallback_pub,
                    "is_live": True,
                    "agent_verified": True,
                }
            )
            if len(items) >= 12:
                break
        return items

    @classmethod
    def refresh_sync(cls, force: bool = False) -> Dict[str, Any]:
        now = time.time()
        with cls._lock:
            if not force and (now - cls._last_synced_ts) < cls.TTL_SECONDS and any(cls._cache.values()):
                return cls.status()

        fresh: Dict[str, List[Dict[str, Any]]] = {}
        err_msg: Optional[str] = None
        for cat, url in cls.RSS_FEEDS.items():
            try:
                fresh[cat] = cls._parse_rss_feed(cat, url)
            except Exception as exc:
                err_msg = str(exc)
                fresh[cat] = cls._cache.get(cat, [])

        with cls._lock:
            for cat in ("events", "movies", "concerts"):
                if fresh.get(cat):
                    cls._cache[cat] = fresh[cat]
            cls._last_synced_ts = time.time()
            cls._last_synced_iso = datetime.now().strftime("%Y-%m-%d %H:%M IST")
            cls._last_error = err_msg
            return cls.status()

    @classmethod
    def get_items(cls, category: str, force_refresh: bool = False) -> List[Dict[str, Any]]:
        if force_refresh or not cls._cache.get(category) or (time.time() - cls._last_synced_ts) >= cls.TTL_SECONDS:
            cls.refresh_sync(force=force_refresh)
        with cls._lock:
            return list(cls._cache.get(category, []))

    @classmethod
    def status(cls) -> Dict[str, Any]:
        return {
            "agent": "OnlineBengaluruEventsAgent",
            "last_synced": cls._last_synced_iso or "initializing",
            "counts": {k: len(v) for k, v in cls._cache.items()},
            "total_live_items": sum(len(v) for v in cls._cache.values()),
            "error": cls._last_error,
        }

    @classmethod
    def start_background_scheduler(cls) -> None:
        if cls._scheduler_started:
            return
        cls._scheduler_started = True

        def _loop():
            try:
                cls.refresh_sync(force=True)
            except Exception:
                pass
            while True:
                time.sleep(cls.TTL_SECONDS)
                try:
                    cls.refresh_sync(force=True)
                except Exception:
                    pass

        t = threading.Thread(target=_loop, name="bengaluru-events-agent", daemon=True)
        t.start()


def _resolve_stop_coord(stop_name: str, coord_lookup: Optional[Callable[[str], Optional[Tuple[float, float]]]]) -> Optional[Tuple[float, float]]:
    if not stop_name:
        return None
    if coord_lookup:
        c = coord_lookup(stop_name)
        if c:
            return c
    poi = poi_data.get_poi(stop_name)
    if poi and "lat" in poi and "lng" in poi:
        return (float(poi["lat"]), float(poi["lng"]))
    lower = stop_name.lower()
    for k, (_, lat, lng) in BENGALURU_AREA_STOP_MAP.items():
        if k in lower:
            return (lat, lng)
    return None


def _daily_rotation_jitter(user_key: str, today_iso: str, item_name: str) -> float:
    """Deterministic daily score in [0.0, 10.0) so each day recommends different places."""
    digest = hashlib.sha256(f"{today_iso}:{user_key}:{item_name}".encode("utf-8")).hexdigest()
    return (int(digest[:8], 16) % 1000) / 100.0


def _poi_to_item(p: Dict[str, Any], cat_label: str) -> Dict[str, Any]:
    return {
        "id": f"poi_{re.sub(r'[^a-z0-9]+', '_', p['name'].lower())[:30]}",
        "name": p["name"],
        "category": cat_label,
        "vibe": p.get("specialty") or p.get("cuisine") or p.get("vibe") or cat_label.title(),
        "timing": p.get("open_hours") or p.get("timing") or "Open daily · Bengaluru",
        "address": p.get("address") or p.get("location") or "Bengaluru",
        "route_stop": p.get("route_stop") or p["name"],
        "lat": float(p.get("lat", 12.9716)),
        "lng": float(p.get("lng", 77.5946)),
        "rating": p.get("rating", 4.5),
        "entry_fee": p.get("entry_fee_inr"),
        "is_live": False,
        "source": "bengaluru_poi_db",
    }


def _extract_user_profile(
    journeys: List[Any],
    coord_lookup: Optional[Callable[[str], Optional[Tuple[float, float]]]],
) -> Dict[str, Any]:
    """Build lightweight preference vector from the user's real past journeys."""
    mode_counts: Dict[str, int] = {}
    stop_counts: Dict[str, int] = {}
    coords: List[Tuple[float, float]] = []

    for j in journeys[:40]:
        mode = (getattr(j, "mode", None) or "bmtc").lower()
        mode_counts[mode] = mode_counts.get(mode, 0) + 1
        for stop in (getattr(j, "from_stop", ""), getattr(j, "to_stop", "")):
            clean = (stop or "").strip()
            if not clean:
                continue
            stop_counts[clean] = stop_counts.get(clean, 0) + 1
            c = _resolve_stop_coord(clean, coord_lookup)
            if c:
                coords.append(c)

    top_stops = [k for k, _ in sorted(stop_counts.items(), key=lambda x: -x[1])[:3]]
    top_mode = max(mode_counts.items(), key=lambda x: x[1])[0] if mode_counts else "bmtc"
    centroid = (
        (sum(c[0] for c in coords) / len(coords), sum(c[1] for c in coords) / len(coords))
        if coords
        else (12.9716, 77.5946)
    )
    return {
        "has_history": len(journeys) > 0,
        "journey_count": len(journeys),
        "top_mode": top_mode,
        "top_stops": top_stops,
        "centroid": centroid,
        "recent_destinations_lower": {
            (getattr(j, "to_stop", "") or "").lower() for j in journeys[:10]
        },
    }


def _score_and_explain(
    item: Dict[str, Any],
    profile: Dict[str, Any],
    user_key: str,
    today_iso: str,
    user_lat: Optional[float],
    user_lng: Optional[float],
) -> Dict[str, Any]:
    ref_lat = user_lat if user_lat is not None else profile["centroid"][0]
    ref_lng = user_lng if user_lng is not None else profile["centroid"][1]

    d_km = _haversine_km(ref_lat, ref_lng, float(item.get("lat", 12.9716)), float(item.get("lng", 77.5946)))
    prox_score = max(0.0, 12.0 - min(d_km, 24.0) * 0.5)
    daily_score = _daily_rotation_jitter(user_key, today_iso, item["name"])

    # Penalize repeating exact places already searched recently
    already_visited = any(
        item["name"].lower() in dst or dst in item["name"].lower()
        for dst in profile.get("recent_destinations_lower", set())
        if len(dst) > 3
    )
    novelty_bonus = -6.0 if already_visited else 3.5

    mode = profile.get("top_mode", "bmtc")
    mode_tag = "Metro-linked" if mode == "metro" else ("Easy Cab hop" if mode == "cab" else "Direct BMTC corridor")

    if item.get("is_live"):
        reason = f"Live Online Agent · {mode_tag} (~{d_km:.1f} km)"
    elif profile.get("has_history") and profile.get("top_stops"):
        anchor = profile["top_stops"][0].split("(")[0].strip()
        if d_km <= 6.0:
            reason = f"Near your {anchor} rides · Fresh pick for {today_iso[5:]}"
        else:
            reason = f"New daily discovery · Tailored to your {mode.upper()} style"
    else:
        reason = f"Fresh Daily Pick · {mode_tag} (~{d_km:.1f} km)"

    score = round(prox_score + daily_score + novelty_bonus + (2.5 if item.get("is_live") else 0.0), 2)
    out = dict(item)
    if not out.get("route_stop"):
        out["route_stop"] = out["name"]
    out["distance_km"] = round(d_km, 1)
    out["ai_score"] = score
    out["reason"] = reason
    return out


def discover_explore_feed(
    category: str = "for_you",
    user_id: Optional[int] = None,
    user_journeys: Optional[List[Any]] = None,
    user_lat: Optional[float] = None,
    user_lng: Optional[float] = None,
    refresh: bool = False,
    google_places_fn: Optional[Callable[[float, float, str, int], List[Dict[str, Any]]]] = None,
    coord_lookup: Optional[Callable[[str], Optional[Tuple[float, float]]]] = None,
) -> Dict[str, Any]:
    """
    Build the full Explore Bengaluru response for Web & Mobile:
      categories: for_you | malls | restaurants | hospitals | tourist |
                  trending | events | movies | concerts
    """
    cat = (category or "for_you").lower().strip()
    today_iso = datetime.now().strftime("%Y-%m-%d")
    today_label = datetime.now().strftime("%a, %d %b %Y")
    user_key = str(user_id or "guest")
    profile = _extract_user_profile(user_journeys or [], coord_lookup)

    # Pull Google live places if API key works and user/centroid location is known
    ref_lat = user_lat if user_lat is not None else profile["centroid"][0]
    ref_lng = user_lng if user_lng is not None else profile["centroid"][1]

    def _collect_local_cat(poi_cat: str, display_cat: str) -> List[Dict[str, Any]]:
        items = [_poi_to_item(p, display_cat) for p in poi_data.get_pois_by_category(poi_cat)]
        if google_places_fn and os.environ.get("GOOGLE_MAPS_API_KEY"):
            try:
                live_gp = google_places_fn(ref_lat, ref_lng, poi_cat, 6000)
                seen = {x["name"].lower() for x in items}
                for gp in live_gp:
                    if gp.get("name") and gp["name"].lower() not in seen:
                        items.append(
                            {
                                "id": f"gp_{poi_cat}_{len(items)}",
                                "name": gp["name"],
                                "category": display_cat,
                                "vibe": gp.get("address") or display_cat.title(),
                                "timing": "Open now" if gp.get("open_now") else "Check venue hours",
                                "address": gp.get("address") or "Bengaluru",
                                "route_stop": gp["name"],
                                "lat": float(gp.get("lat", ref_lat)),
                                "lng": float(gp.get("lng", ref_lng)),
                                "rating": gp.get("rating", 4.4),
                                "is_live": True,
                                "source": "google_places",
                            }
                        )
            except Exception:
                pass
        return items

    candidates: List[Dict[str, Any]] = []

    if cat == "malls":
        candidates = _collect_local_cat("mall", "malls")
    elif cat == "restaurants":
        candidates = _collect_local_cat("restaurant", "restaurants")
    elif cat == "hospitals":
        candidates = _collect_local_cat("hospital", "hospitals")
    elif cat in ("tourist", "tourist_places", "attraction"):
        candidates = _collect_local_cat("attraction", "tourist") + _collect_local_cat("landmark", "tourist")
    elif cat == "trending":
        candidates = [dict(x, is_live=False, source="curated_trending") for x in CURATED_TRENDING_PLACES]
    elif cat in ("events", "movies", "concerts"):
        # Explicitly return no event/movie/concert listings while Coming Soon
        candidates = []
    else:
        # "for_you": Personalized Daily Model built strictly from Bengaluru places & venues
        # (Zero irrelevant news articles — pure personalized Malls, Restaurants, Tourist Places & Trending Hotspots)
        pool = (
            _collect_local_cat("mall", "malls")[:6]
            + _collect_local_cat("restaurant", "restaurants")[:8]
            + _collect_local_cat("attraction", "tourist")[:7]
            + [dict(x, is_live=False, source="curated_trending") for x in CURATED_TRENDING_PLACES]
        )
        candidates = pool

    # Score, deduplicate by normalized name, and ensure daily variety across categories
    scored = [
        _score_and_explain(item, profile, user_key, today_iso, user_lat, user_lng)
        for item in candidates
    ]
    scored.sort(key=lambda x: x["ai_score"], reverse=True)

    deduped: List[Dict[str, Any]] = []
    seen_names = set()
    cat_cap: Dict[str, int] = {}
    for it in scored:
        key = re.sub(r"\W+", "", it["name"].lower())[:36]
        if key in seen_names:
            continue
        if cat == "for_you":
            c_name = it.get("category", "other")
            if cat_cap.get(c_name, 0) >= 3:
                continue
            cat_cap[c_name] = cat_cap.get(c_name, 0) + 1
        seen_names.add(key)
        deduped.append(it)
        if len(deduped) >= 12:
            break

    is_coming_soon = cat in ("events", "movies", "concerts")
    return {
        "category": cat,
        "coming_soon": is_coming_soon,
        "coming_soon_banner": (
            f"{cat.title()} — Coming Soon"
            if is_coming_soon
            else None
        ),
        "date": today_iso,
        "date_label": today_label,
        "personalized": profile["has_history"],
        "profile_summary": {
            "journeys_analyzed": profile["journey_count"],
            "preferred_mode": profile["top_mode"],
            "frequent_hubs": profile["top_stops"],
        },
        "agent_status": OnlineBengaluruEventsAgent.status(),
        "items": deduped,
    }
