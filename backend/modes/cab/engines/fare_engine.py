import math
from datetime import datetime
from zoneinfo import ZoneInfo

IST = ZoneInfo("Asia/Kolkata")


def round2(n: float) -> float:
    return round(n, 2)


def get_bengaluru_hour(at: datetime = None) -> int:
    if at is None:
        at = datetime.now(IST)
    elif at.tzinfo is None:
        at = at.replace(tzinfo=IST)
    else:
        at = at.astimezone(IST)
    return at.hour


def is_night_fare_ist(at: datetime = None) -> bool:
    hour = get_bengaluru_hour(at)
    return hour >= 22 or hour < 5


def is_cab_night_fare_ist(at: datetime = None) -> bool:
    """Karnataka Transport Dept uniform cab night surcharge window: 12:00 AM to 6:00 AM (+10%)."""
    hour = get_bengaluru_hour(at)
    return 0 <= hour < 6


def compute_uber_surge(at: datetime = None) -> float:
    """Mild peak-hour demand multiplier capped conservatively within KA guidelines."""
    hour = get_bengaluru_hour(at)
    if (8 <= hour < 10) or (17 <= hour < 20):
        return 1.15
    if (10 <= hour < 12) or (20 <= hour < 22):
        return 1.05
    return 1.0


def compute_rapido_surge(at: datetime = None) -> float:
    hour = get_bengaluru_hour(at)
    if (8 <= hour <= 10) or (17 <= hour <= 20):
        return 1.15
    if hour >= 22 or hour < 5:
        return 1.1
    return 1.0


# ── VERIFIED BENGALURU RATE CARDS (Aug 2025 BBMP Auto + KA Uniform Taxi Tariff) ─
# Auto-rickshaw (BBMP Aug 1, 2025): ₹36 base (first 2 km) + ₹18/km thereafter,
#   50% extra night surcharge (10 PM - 5 AM); apps permitted up to +10% convenience + 5% GST.
# City Cabs (KA Transport Dept Uniform Tariff):
#   Cat 1 (< ₹10L Hatchback/Mini): ₹100 (first 4 km) + ₹24/km thereafter
#   Cat 2 (₹10-15L Sedan/AC):       ₹115 (first 4 km) + ₹28/km thereafter
#   Cat 3 (₹15L+ SUV/XL/Premier):   ₹130 (first 4 km) + ₹32/km thereafter
#   Cab Night Surcharge: +10% (12:00 AM - 6:00 AM); 5% GST on AC/aggregator service.

NAMMA_YATRI_CONFIGS = [
    {
        "vehicleType": "AUTO",
        "label": "Auto (Meter + Open Mobility)",
        "category": "auto",
        "capacity": 3,
        "minFare": 36,
        "minDistanceKm": 2,
        "slab1Rate": 18,
        "slab1EndKm": None,
        "slab2Rate": None,
        "pickupCharge": 5,
        "driverAdditions": 0,
        "priorityTip": 0,
        "congestionPercentage": 0,
        "icon": "🛺",
        "description": "Zero-commission BBMP meter rate (₹36 base 2 km + ₹18/km)",
        "vtype": "auto",
    },
    {
        "vehicleType": "AUTO_PRIORITY",
        "label": "Auto Priority",
        "category": "auto",
        "capacity": 3,
        "minFare": 36,
        "minDistanceKm": 2,
        "slab1Rate": 18,
        "slab1EndKm": None,
        "slab2Rate": None,
        "pickupCharge": 10,
        "driverAdditions": 0,
        "priorityTip": 10,
        "congestionPercentage": 5,
        "icon": "⚡🛺",
        "description": "Priority pickup tip on BBMP auto meter",
        "vtype": "auto_priority",
    },
    {
        "vehicleType": "NON_AC_CAB",
        "label": "Non-AC Mini Cab",
        "category": "hatchback",
        "capacity": 4,
        "minFare": 100,
        "minDistanceKm": 4,
        "slab1Rate": 22,
        "slab1EndKm": 12,
        "slab2Rate": 24,
        "pickupCharge": 0,
        "driverAdditions": 0,
        "priorityTip": 0,
        "congestionPercentage": 5,
        "icon": "🚗",
        "description": "KA Cat-1 economy hatchback (₹100/4 km + ₹22-24/km)",
        "vtype": "non_ac_cab",
    },
    {
        "vehicleType": "AC_CAB",
        "label": "AC Mini Cab",
        "category": "hatchback",
        "capacity": 4,
        "minFare": 100,
        "minDistanceKm": 4,
        "slab1Rate": 24,
        "slab1EndKm": None,
        "slab2Rate": None,
        "pickupCharge": 0,
        "driverAdditions": 0,
        "priorityTip": 0,
        "congestionPercentage": 5,
        "icon": "❄️🚗",
        "description": "KA Cat-1 AC hatchback (₹100/4 km + ₹24/km)",
        "vtype": "ac_cab",
    },
    {
        "vehicleType": "SEDAN_PREMIUM",
        "label": "AC Sedan",
        "category": "sedan",
        "capacity": 4,
        "minFare": 115,
        "minDistanceKm": 4,
        "slab1Rate": 28,
        "slab1EndKm": None,
        "slab2Rate": None,
        "pickupCharge": 0,
        "driverAdditions": 0,
        "priorityTip": 0,
        "congestionPercentage": 5,
        "icon": "✨🚗",
        "description": "KA Cat-2 sedan (₹115/4 km + ₹28/km)",
        "vtype": "sedan_premium",
    },
    {
        "vehicleType": "XL_CAB",
        "label": "XL Cab",
        "category": "suv",
        "capacity": 6,
        "minFare": 130,
        "minDistanceKm": 4,
        "slab1Rate": 32,
        "slab1EndKm": None,
        "slab2Rate": None,
        "pickupCharge": 10,
        "driverAdditions": 0,
        "priorityTip": 0,
        "congestionPercentage": 5,
        "icon": "🚐",
        "description": "KA Cat-3 6-seater SUV (₹130/4 km + ₹32/km)",
        "vtype": "xl_cab",
    },
    {
        "vehicleType": "XL_PREMIUM",
        "label": "XL Premium",
        "category": "suv",
        "capacity": 6,
        "minFare": 150,
        "minDistanceKm": 4,
        "slab1Rate": 34,
        "slab1EndKm": None,
        "slab2Rate": None,
        "pickupCharge": 15,
        "driverAdditions": 0,
        "priorityTip": 0,
        "congestionPercentage": 5,
        "icon": "❄️🚐",
        "description": "Premium 6-seater SUV with extra luggage space",
        "vtype": "xl_premium",
    },
]

OLA_CONFIGS = [
    {
        "id": "auto",
        "name": "Ola Auto",
        "description": "BBMP auto meter + app convenience (within 10% guideline)",
        "capacity": 3,
        "category": "auto",
        "icon": "🛺",
        "baseFare": 36,
        "baseKm": 2.0,
        "regularPerKmRate": 18.0,
        "longTripPerKmRate": 18.0,
        "minimumFare": 36,
        "bookingFee": 8,
        "vtype": "auto",
    },
    {
        "id": "bike",
        "name": "Ola Bike",
        "description": "Quick peak-hour 2-wheeler ride",
        "capacity": 1,
        "category": "bike",
        "icon": "🏍️",
        "baseFare": 22,
        "baseKm": 1.5,
        "regularPerKmRate": 8.0,
        "longTripPerKmRate": 7.5,
        "minimumFare": 28,
        "bookingFee": 4,
        "vtype": "bike",
    },
    {
        "id": "mini-non-ac",
        "name": "Mini Non AC",
        "description": "KA Cat-1 hatchback (₹100/4 km + ₹23/km)",
        "capacity": 4,
        "category": "hatchback",
        "icon": "🚘",
        "baseFare": 100,
        "baseKm": 4.0,
        "regularPerKmRate": 23.0,
        "longTripPerKmRate": 21.0,
        "minimumFare": 100,
        "bookingFee": 10,
        "vtype": "mini_non_ac",
    },
    {
        "id": "mini",
        "name": "Ola Mini",
        "description": "KA Cat-1 AC hatchback (₹100/4 km + ₹24/km)",
        "capacity": 4,
        "category": "hatchback",
        "icon": "🚗",
        "baseFare": 100,
        "baseKm": 4.0,
        "regularPerKmRate": 24.0,
        "longTripPerKmRate": 22.0,
        "minimumFare": 100,
        "bookingFee": 12,
        "vtype": "mini",
    },
    {
        "id": "priority",
        "name": "Ola Priority",
        "description": "Priority AC hatchback dispatch",
        "capacity": 4,
        "category": "hatchback",
        "icon": "⚡",
        "baseFare": 110,
        "baseKm": 4.0,
        "regularPerKmRate": 25.0,
        "longTripPerKmRate": 23.0,
        "minimumFare": 110,
        "bookingFee": 15,
        "vtype": "priority",
    },
    {
        "id": "prime-sedan",
        "name": "Prime Sedan",
        "description": "KA Cat-2 AC sedan (₹115/4 km + ₹28/km)",
        "capacity": 4,
        "category": "sedan",
        "icon": "🚕",
        "baseFare": 115,
        "baseKm": 4.0,
        "regularPerKmRate": 28.0,
        "longTripPerKmRate": 26.0,
        "minimumFare": 115,
        "bookingFee": 14,
        "vtype": "prime_sedan",
    },
    {
        "id": "prime-plus",
        "name": "Prime Plus",
        "description": "Top-rated sedans with assured AC",
        "capacity": 4,
        "category": "sedan",
        "icon": "✨",
        "baseFare": 125,
        "baseKm": 4.0,
        "regularPerKmRate": 30.0,
        "longTripPerKmRate": 28.0,
        "minimumFare": 125,
        "bookingFee": 18,
        "vtype": "prime_plus",
    },
    {
        "id": "prime-suv",
        "name": "Prime SUV",
        "description": "KA Cat-3 6-seater SUV (₹130/4 km + ₹32/km)",
        "capacity": 6,
        "category": "suv",
        "icon": "🚙",
        "baseFare": 130,
        "baseKm": 4.0,
        "regularPerKmRate": 32.0,
        "longTripPerKmRate": 30.0,
        "minimumFare": 130,
        "bookingFee": 20,
        "vtype": "prime_suv",
    },
]

UBER_CONFIGS = [
    {
        "tier": "moto",
        "tierLabel": "Uber Moto",
        "category": "bike",
        "tierDescription": "Bike taxi (₹22 base 1.5 km + ₹8.5/km + ride time)",
        "capacity": 1,
        "baseFare": 22,
        "baseKm": 1.5,
        "perMinute": 0.6,
        "perKm": 8.5,
        "minimumFare": 29,
        "bookingFee": 4,
        "icon": "🏍️",
        "vtype": "moto",
    },
    {
        "tier": "auto",
        "tierLabel": "Uber Auto",
        "category": "auto",
        "tierDescription": "BBMP auto meter (₹36/2 km + ₹18/km) + app pickup fee",
        "capacity": 3,
        "baseFare": 36,
        "baseKm": 2.0,
        "perMinute": 0.35,
        "perKm": 18.0,
        "minimumFare": 38,
        "bookingFee": 7,
        "icon": "🛺",
        "vtype": "auto",
    },
    {
        "tier": "gonoac",
        "tierLabel": "Uber Go Non-AC",
        "category": "hatchback",
        "tierDescription": "KA Cat-1 budget hatchback (₹100/4 km + ₹22/km)",
        "capacity": 4,
        "baseFare": 100,
        "baseKm": 4.0,
        "perMinute": 0.75,
        "perKm": 22.0,
        "minimumFare": 100,
        "bookingFee": 8,
        "icon": "🚗",
        "vtype": "gonoac",
    },
    {
        "tier": "ubergoac",
        "tierLabel": "Uber Go AC",
        "category": "hatchback",
        "tierDescription": "KA Cat-1 AC hatchback (₹100/4 km + ₹24/km)",
        "capacity": 4,
        "baseFare": 100,
        "baseKm": 4.0,
        "perMinute": 0.85,
        "perKm": 24.0,
        "minimumFare": 100,
        "bookingFee": 10,
        "icon": "❄️🚗",
        "vtype": "ubergoac",
    },
    {
        "tier": "comfort",
        "tierLabel": "Uber Go Sedan",
        "category": "sedan",
        "tierDescription": "KA Cat-2 sedan (₹115/4 km + ₹28/km)",
        "capacity": 4,
        "baseFare": 115,
        "baseKm": 4.0,
        "perMinute": 1.0,
        "perKm": 28.0,
        "minimumFare": 115,
        "bookingFee": 12,
        "icon": "🚘",
        "vtype": "comfort",
    },
    {
        "tier": "premierac",
        "tierLabel": "Uber Premier AC",
        "category": "sedan",
        "tierDescription": "Top-rated AC sedans (₹130/4 km + ₹30/km)",
        "capacity": 4,
        "baseFare": 130,
        "baseKm": 4.0,
        "perMinute": 1.2,
        "perKm": 30.0,
        "minimumFare": 130,
        "bookingFee": 15,
        "icon": "⭐🚗",
        "vtype": "premierac",
    },
    {
        "tier": "uberxl",
        "tierLabel": "Uber XL",
        "category": "suv",
        "tierDescription": "KA Cat-3 6-seater SUV (₹130/4 km + ₹32/km)",
        "capacity": 6,
        "baseFare": 130,
        "baseKm": 4.0,
        "perMinute": 1.2,
        "perKm": 32.0,
        "minimumFare": 135,
        "bookingFee": 18,
        "icon": "🚙",
        "vtype": "uberxl",
    },
    {
        "tier": "black",
        "tierLabel": "Uber Black",
        "category": "sedan",
        "tierDescription": "Executive business sedan",
        "capacity": 4,
        "baseFare": 175,
        "baseKm": 4.0,
        "perMinute": 2.0,
        "perKm": 36.0,
        "minimumFare": 190,
        "bookingFee": 25,
        "icon": "🖤🚗",
        "vtype": "black",
    },
    {
        "tier": "blacksuv",
        "tierLabel": "Uber Black SUV",
        "category": "suv",
        "tierDescription": "Executive 6-seater SUV",
        "capacity": 6,
        "baseFare": 220,
        "baseKm": 4.0,
        "perMinute": 2.5,
        "perKm": 42.0,
        "minimumFare": 240,
        "bookingFee": 30,
        "icon": "🖤🚙",
        "vtype": "blacksuv",
    },
]

RAPIDO_CONFIGS = [
    {
        "id": "bike-direct",
        "label": "Rapido Bike",
        "icon": "🏍️",
        "category": "bike",
        "capacity": 1,
        "baseFare": 20,
        "baseKm": 1.5,
        "perKm": 7.5,
        "perMin": 0.4,
        "minFare": 25,
        "description": "Zero-commission SaaS captain bike (₹20 base + ₹7.5/km)",
        "vtype": "bike_direct",
    },
    {
        "id": "scooty-direct",
        "label": "Rapido Scooty",
        "icon": "🛵",
        "category": "bike",
        "capacity": 1,
        "baseFare": 22,
        "baseKm": 1.5,
        "perKm": 8.0,
        "perMin": 0.4,
        "minFare": 28,
        "description": "Comfortable scooter ride",
        "vtype": "scooty_direct",
    },
    {
        "id": "bike-women",
        "label": "Bike Pink (Women Captains)",
        "icon": "🏍️",
        "category": "bike",
        "capacity": 1,
        "baseFare": 20,
        "baseKm": 1.5,
        "perKm": 7.5,
        "perMin": 0.4,
        "minFare": 25,
        "description": "Bike taxi operated by verified women captains",
        "vtype": "bike_women",
    },
    {
        "id": "auto",
        "label": "Rapido Auto",
        "icon": "🛺",
        "category": "auto",
        "capacity": 3,
        "baseFare": 36,
        "baseKm": 2.0,
        "perKm": 18.0,
        "perMin": 0.25,
        "minFare": 36,
        "description": "Zero-commission BBMP meter rate (₹36/2 km + ₹18/km)",
        "vtype": "auto",
    },
    {
        "id": "auto-priority",
        "label": "Auto Priority",
        "icon": "⚡🛺",
        "category": "auto",
        "capacity": 3,
        "baseFare": 41,
        "baseKm": 2.0,
        "perKm": 18.0,
        "perMin": 0.35,
        "minFare": 41,
        "description": "Priority captain matching during peak hours",
        "vtype": "auto_priority",
    },
    {
        "id": "cab-non-ac",
        "label": "Rapido Cab Economy",
        "icon": "🚗",
        "category": "hatchback",
        "capacity": 4,
        "baseFare": 100,
        "baseKm": 4.0,
        "perKm": 22.0,
        "perMin": 0.5,
        "minFare": 100,
        "description": "KA Cat-1 zero-commission hatchback (₹100/4 km + ₹22/km)",
        "vtype": "cab_non_ac",
    },
    {
        "id": "cab-ac",
        "label": "Rapido Cab AC",
        "icon": "❄️🚗",
        "category": "hatchback",
        "capacity": 4,
        "baseFare": 100,
        "baseKm": 4.0,
        "perKm": 24.0,
        "perMin": 0.6,
        "minFare": 100,
        "description": "KA Cat-1 AC hatchback (₹100/4 km + ₹24/km)",
        "vtype": "cab_ac",
    },
    {
        "id": "cab-ac-priority",
        "label": "Cab AC Priority",
        "icon": "⚡🚗",
        "category": "hatchback",
        "capacity": 4,
        "baseFare": 108,
        "baseKm": 4.0,
        "perKm": 25.0,
        "perMin": 0.6,
        "minFare": 108,
        "description": "Priority AC cab pickup",
        "vtype": "cab_ac_priority",
    },
    {
        "id": "cab-premium",
        "label": "Rapido Cab Sedan",
        "icon": "✨🚙",
        "category": "sedan",
        "capacity": 4,
        "baseFare": 115,
        "baseKm": 4.0,
        "perKm": 28.0,
        "perMin": 0.75,
        "minFare": 115,
        "description": "KA Cat-2 sedan (₹115/4 km + ₹28/km)",
        "vtype": "cab_premium",
    },
    {
        "id": "cab-xl",
        "label": "Rapido Cab XL",
        "icon": "🚐",
        "category": "suv",
        "capacity": 6,
        "baseFare": 130,
        "baseKm": 4.0,
        "perKm": 32.0,
        "perMin": 0.9,
        "minFare": 130,
        "description": "KA Cat-3 6-seater SUV (₹130/4 km + ₹32/km)",
        "vtype": "cab_xl",
    },
]


def get_official_pricing_catalog() -> dict:
    """
    Verified Bengaluru/Karnataka regulatory & company pricing structures
    for executive pitch comparisons across Namma Yatri, Ola, Uber, and Rapido.
    """
    return {
        "jurisdiction": "Bengaluru (BBMP / Karnataka State Transport Department)",
        "regulations": {
            "auto_meter": "₹36 for first 2.0 km, ₹18/km thereafter (+50% night 10 PM–5 AM; apps allowed up to +10% convenience fee)",
            "cab_uniform_tariff": "Cat-1 (<₹10L Hatchback): ₹100/4 km + ₹24/km · Cat-2 (₹10–15L Sedan): ₹115/4 km + ₹28/km · Cat-3 (₹15L+ SUV): ₹130/4 km + ₹32/km (+10% night 12 AM–6 AM)",
        },
        "providers": {
            "namma_yatri": {
                "name": "Namma Yatri",
                "business_model": "Zero-commission Open Mobility (SaaS driver subscription pass)",
                "auto_rate": "₹36 base (2 km) + ₹18/km + ₹5 pickup fee",
                "bike_rate": "N/A (Auto & Cab specialist)",
                "cab_rate": "₹100 base (4 km) + ₹22–24/km Mini · ₹115 + ₹28/km Sedan · ₹130 + ₹32/km XL",
                "night_rule": "+50% Auto (10 PM–5 AM) · +10% Cab (12 AM–6 AM)",
            },
            "ola": {
                "name": "Ola",
                "business_model": "Aggregator Commission / Prime Fleet",
                "auto_rate": "₹36 base (2 km) + ₹18/km + ₹8 convenience fee + 5% GST",
                "bike_rate": "₹22 base (1.5 km) + ₹8/km (min ₹28)",
                "cab_rate": "₹100 base (4 km) + ₹23–24/km Mini · ₹115 + ₹28/km Sedan · ₹130 + ₹32/km SUV (+5% GST)",
                "night_rule": "+50% Auto (10 PM–5 AM) · +10% Cab (12 AM–6 AM)",
            },
            "uber": {
                "name": "Uber",
                "business_model": "Aggregator Dynamic Time + Distance Platform",
                "auto_rate": "₹36 base (2 km) + ₹18/km + ₹0.35/min + ₹7 booking fee + 5% GST",
                "bike_rate": "₹22 base (1.5 km) + ₹8.5/km + ₹0.6/min (min ₹29)",
                "cab_rate": "₹100 base (4 km) + ₹22–24/km Go · ₹115 + ₹28/km Sedan · ₹130 + ₹32/km XL (+time & 5% GST)",
                "night_rule": "+50% Auto (10 PM–5 AM) · +10% Cab (12 AM–6 AM)",
            },
            "rapido": {
                "name": "Rapido",
                "business_model": "Zero-commission SaaS Captain Pass + Multimodal",
                "auto_rate": "₹36 base (2 km) + ₹18/km (min ₹36)",
                "bike_rate": "₹20 base (1.5 km) + ₹7.5/km (min ₹25 — lowest short-hop fare)",
                "cab_rate": "₹100 base (4 km) + ₹22–24/km Economy/AC · ₹115 + ₹28/km Sedan · ₹130 + ₹32/km XL",
                "night_rule": "+50% Auto (10 PM–5 AM) · +10% Cab (12 AM–6 AM)",
            },
        },
    }


class FareEngine:
    def __init__(self, fare_config_path: str = None):
        self.providers = {
            "namma_yatri": {"name": "Namma Yatri"},
            "ola": {"name": "Ola"},
            "uber": {"name": "Uber"},
            "rapido": {"name": "Rapido"},
        }

    def is_night(self, current_time: datetime = None) -> bool:
        return is_night_fare_ist(current_time)

    def _calc_namma_yatri(self, distance_km: float, duration_min: float, current_time: datetime = None, surge: float = 1.0) -> list[dict]:
        night = is_night_fare_ist(current_time)
        speed_kmh = distance_km / max(0.1, duration_min / 60)
        results = []

        for cfg in NAMMA_YATRI_CONFIGS:
            extra_km = max(0.0, distance_km - cfg["minDistanceKm"])
            distance_fare = 0.0

            if extra_km > 0:
                if cfg["slab1EndKm"] is not None and cfg["slab2Rate"] is not None:
                    slab1_km = min(extra_km, cfg["slab1EndKm"] - cfg["minDistanceKm"])
                    slab2_km = max(0.0, distance_km - cfg["slab1EndKm"])
                    distance_fare = slab1_km * cfg["slab1Rate"] + slab2_km * cfg["slab2Rate"]
                else:
                    distance_fare = extra_km * cfg["slab1Rate"]

            congestion_percentage = cfg.get("congestionPercentage", 0)
            if cfg["vehicleType"] == "NON_AC_CAB":
                if surge <= 1.0:
                    congestion_percentage = 0
                else:
                    congestion_percentage = round(congestion_percentage * surge)
            else:
                if surge > 1.0:
                    congestion_percentage = round(congestion_percentage * surge)
                if speed_kmh > 30:
                    if cfg["vehicleType"] == "AC_CAB":
                        congestion_percentage = 0
                    elif cfg["vehicleType"] == "SEDAN_PREMIUM":
                        congestion_percentage = 10
                    elif cfg["vehicleType"] in ("XL_CAB", "XL_PREMIUM"):
                        congestion_percentage = 0

            congestion_charge = (
                round((cfg["minFare"] + distance_fare) * (congestion_percentage / 100))
                if congestion_percentage > 0
                else 0
            )

            subtotal = (
                cfg["minFare"]
                + distance_fare
                + cfg["pickupCharge"]
                + cfg["driverAdditions"]
                + cfg["priorityTip"]
                + congestion_charge
            )

            night_multiplier = 1.5 if cfg["category"] == "auto" else 1.1
            night_base = (
                (cfg["minFare"] + distance_fare)
                if cfg["category"] == "auto"
                else (cfg["minFare"] + distance_fare + cfg["pickupCharge"])
            )
            night_surcharge = night_base * (night_multiplier - 1.0) if night else 0.0

            total = round2(subtotal + night_surcharge)
            fare_min = int(round(total - 10))
            fare_max = int(round(total))

            results.append({
                "vehicle": cfg["label"],
                "description": cfg["description"],
                "capacity": cfg["capacity"],
                "icon": cfg["icon"],
                "distance_km": distance_km,
                "duration_min": duration_min,
                "fare_estimate": int(round(total)),
                "fare_min": max(cfg["minFare"], fare_min),
                "fare_max": max(cfg["minFare"], fare_max),
                "fare_display": f"Rs. {max(cfg['minFare'], fare_min)} - Rs. {max(cfg['minFare'], fare_max)}",
                "is_night": night,
                "surge": surge,
                "vtype": cfg["vtype"],
                "category": cfg["category"],
            })
        return results

    def _calc_ola(self, distance_km: float, duration_min: float, current_time: datetime = None, surge: float = 1.0, is_airport: bool = False) -> list[dict]:
        night = is_night_fare_ist(current_time)
        cab_night = is_cab_night_fare_ist(current_time)
        results = []

        for cfg in OLA_CONFIGS:
            base_km = float(cfg.get("baseKm", 4.0))
            extra_km = max(0.0, distance_km - base_km)
            rate_per_km = cfg["longTripPerKmRate"] if distance_km > 18 else cfg["regularPerKmRate"]
            if is_airport and cfg["category"] not in ("auto", "bike"):
                if cfg["id"] == "mini-non-ac":
                    rate_per_km = 21.0
                elif cfg["id"] in ("mini", "priority"):
                    rate_per_km = 22.0
                elif cfg["id"] in ("prime-sedan", "prime-plus"):
                    rate_per_km = 25.0
                elif cfg["id"] == "prime-suv":
                    rate_per_km = 29.0

            distance_fare = round2(extra_km * rate_per_km)
            subtotal_before_surge = cfg["baseFare"] + distance_fare + cfg["bookingFee"]

            if cfg["category"] == "auto" and night:
                subtotal_before_surge = round2((cfg["baseFare"] + distance_fare) * 1.5 + cfg["bookingFee"])
            elif cfg["category"] in ("hatchback", "sedan", "suv") and cab_night:
                subtotal_before_surge = round2(subtotal_before_surge * 1.1)

            eff_surge = min(float(surge or 1.0), 1.15 if cfg["category"] in ("auto", "hatchback", "sedan", "suv") else 1.25)
            subtotal = round2(max(subtotal_before_surge * eff_surge, cfg["minimumFare"]))
            taxes = round2(subtotal * 0.05) if cfg["category"] != "bike" else round2(subtotal * 0.02)
            toll_fee = 120 if is_airport else 0
            total = round2(subtotal + taxes + toll_fee)

            range_delta = max(4, round(total * 0.025))
            fare_min = max(cfg["minimumFare"], math.floor((total - range_delta) / 2) * 2)
            fare_max = math.ceil((total + range_delta) / 2) * 2

            results.append({
                "vehicle": cfg["name"],
                "description": cfg["description"],
                "capacity": cfg["capacity"],
                "icon": cfg["icon"],
                "distance_km": distance_km,
                "duration_min": duration_min,
                "fare_estimate": int(round(total)),
                "fare_min": int(fare_min),
                "fare_max": int(fare_max),
                "fare_display": f"Rs. {int(fare_min)} - Rs. {int(fare_max)}",
                "is_night": night if cfg["category"] == "auto" else cab_night,
                "surge": eff_surge,
                "vtype": cfg["vtype"],
                "category": cfg["category"],
            })
        return results

    def _calc_uber(self, distance_km: float, duration_min: float, current_time: datetime = None, surge: float = None) -> list[dict]:
        night = is_night_fare_ist(current_time)
        cab_night = is_cab_night_fare_ist(current_time)
        effective_surge = min(float(surge if surge is not None else compute_uber_surge(current_time)), 1.20)
        results = []

        for cfg in UBER_CONFIGS:
            base_km = float(cfg.get("baseKm", 4.0))
            extra_km = max(0.0, distance_km - base_km)
            distance_fare = cfg["perKm"] * extra_km
            time_fare = cfg["perMinute"] * duration_min * 0.35
            subtotal = cfg["baseFare"] + distance_fare + time_fare
            if cfg["category"] == "auto" and night:
                subtotal = (cfg["baseFare"] + distance_fare) * 1.5 + time_fare
            elif cfg["category"] in ("hatchback", "sedan", "suv") and cab_night:
                subtotal *= 1.1
            surged_subtotal = subtotal * effective_surge
            total_with_booking = surged_subtotal + cfg["bookingFee"]
            tax = total_with_booking * (0.05 if cfg["category"] in ("hatchback", "sedan", "suv") else 0.02)
            total = max(float(cfg["minimumFare"]), total_with_booking + tax)

            fare_min = max(cfg["minimumFare"], int(round(total * 0.97)))
            fare_max = max(fare_min, int(round(total * 1.03)))

            results.append({
                "vehicle": cfg["tierLabel"],
                "description": cfg["tierDescription"],
                "capacity": cfg["capacity"],
                "icon": cfg["icon"],
                "distance_km": distance_km,
                "duration_min": duration_min,
                "fare_estimate": int(round(total)),
                "fare_min": int(fare_min),
                "fare_max": int(fare_max),
                "fare_display": f"Rs. {int(fare_min)} - Rs. {int(fare_max)}",
                "is_night": night if cfg["category"] == "auto" else cab_night,
                "surge": effective_surge,
                "vtype": cfg["vtype"],
                "category": cfg["category"],
            })
        return results

    def _calc_rapido(self, distance_km: float, duration_min: float, current_time: datetime = None, surge: float = None) -> list[dict]:
        night = is_night_fare_ist(current_time)
        cab_night = is_cab_night_fare_ist(current_time)
        effective_surge = min(float(surge if surge is not None else compute_rapido_surge(current_time)), 1.15)
        results = []

        for cfg in RAPIDO_CONFIGS:
            base_km = float(cfg.get("baseKm", 2.0))
            extra_km = max(0.0, distance_km - base_km)
            distance_fare = round2(extra_km * cfg["perKm"])
            time_fare = round2(duration_min * cfg["perMin"] * 0.35)
            raw_fare = cfg["baseFare"] + distance_fare + time_fare
            if cfg["category"] == "auto" and night:
                raw_fare = (cfg["baseFare"] + distance_fare) * 1.5 + time_fare
            elif cfg["category"] in ("hatchback", "sedan", "suv") and cab_night:
                raw_fare *= 1.1
            fare_before_surge = max(float(raw_fare), float(cfg["minFare"]))

            total = round(fare_before_surge * effective_surge)
            range_delta = max(3, round(total * 0.025))
            fare_min = max(cfg["minFare"], math.floor((total - range_delta) / 2) * 2)
            fare_max = math.ceil((total + range_delta) / 2) * 2

            results.append({
                "vehicle": cfg["label"],
                "description": cfg["description"],
                "capacity": cfg["capacity"],
                "icon": cfg["icon"],
                "distance_km": distance_km,
                "duration_min": duration_min,
                "fare_estimate": int(total),
                "fare_min": int(fare_min),
                "fare_max": int(fare_max),
                "fare_display": f"Rs. {int(fare_min)} - Rs. {int(fare_max)}",
                "is_night": night if cfg["category"] == "auto" else cab_night,
                "surge": effective_surge,
                "vtype": cfg["vtype"],
                "category": cfg["category"],
            })
        return results

    def get_all_fares_for_provider(
        self,
        provider_key: str,
        distance_km: float,
        duration_min: float,
        current_time: datetime = None,
        weather: str = "clear",
        ignore_constraints: bool = False,
    ) -> list[dict]:
        p = provider_key.lower().replace("-", "_")
        if p == "nammayatri":
            p = "namma_yatri"

        # Apply realistic weather surge delta
        weather_surge = 1.0
        weather_lower = weather.lower()
        if "light rain" in weather_lower or "drizzle" in weather_lower:
            weather_surge = 1.15
        elif "heavy rain" in weather_lower or "thunderstorm" in weather_lower:
            weather_surge = 1.35
        elif "storm" in weather_lower or "flood" in weather_lower:
            weather_surge = 1.60

        if p == "namma_yatri":
            fares = self._calc_namma_yatri(distance_km, duration_min, current_time, surge=weather_surge)
        elif p == "ola":
            fares = self._calc_ola(distance_km, duration_min, current_time, surge=weather_surge)
        elif p == "uber":
            fares = self._calc_uber(distance_km, duration_min, current_time, surge=weather_surge if weather_surge > 1.0 else None)
        elif p == "rapido":
            fares = self._calc_rapido(distance_km, duration_min, current_time, surge=weather_surge if weather_surge > 1.0 else None)
        else:
            return []

        # Filter vehicle constraints
        if not ignore_constraints:
            filtered = []
            for f in fares:
                cat = f.get("category", "")
                if cat == "bike" and distance_km > 15.0:
                    continue
                if cat == "auto" and distance_km > 25.0:
                    continue
                filtered.append(f)
            fares = filtered

        return sorted(fares, key=lambda x: x["fare_min"])

    def get_all_fares(self, distance_km: float) -> list[dict]:
        return self.get_all_fares_for_provider("namma_yatri", distance_km, distance_km / 30 * 60, None, "clear")

    def get_fare(
        self,
        provider_key: str,
        vehicle_key: str,
        distance_km: float,
        duration_min: float,
        current_time: datetime = None,
        weather: str = "clear",
    ) -> dict:
        if isinstance(provider_key, (int, float)):
            distance_km = float(provider_key)
            vehicle_type = vehicle_key
            fares = self.get_all_fares_for_provider(
                "namma_yatri", distance_km, distance_km / 30 * 60, None, "clear", ignore_constraints=True
            )
            for f in fares:
                if f["vtype"].lower().replace("-", "_") == vehicle_type.lower().replace("-", "_"):
                    return f
            return fares[0] if fares else {}

        fares = self.get_all_fares_for_provider(
            provider_key, distance_km, duration_min, current_time, weather, ignore_constraints=True
        )
        target = vehicle_key.lower().replace("-", "_")
        prefix = provider_key.lower() + "_"
        if target.startswith(prefix):
            target = target[len(prefix):]

        for f in fares:
            if f["vtype"].lower().replace("-", "_") == target:
                return f

        for f in fares:
            f_name = f["vehicle"].lower().replace("-", "_").replace(" ", "_")
            if target in f_name or f_name in target:
                return f

        return fares[0] if fares else {}
