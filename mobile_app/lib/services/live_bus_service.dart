import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart' show rootBundle;
import 'package:http/http.dart' as http;
import 'api_service.dart';

/// Client-resilient Live BMTC GTFS-RT service for Live Radar.
/// Uses the backend `/api/bmtc/live/*` API when available, and automatically
/// falls back to direct GTFS-RT decoding (`maps.reclaim.city`) using the
/// bundled compressed BMTC route/stop index if the configured server does not
/// yet expose `/api/bmtc/live/*`.
class LiveBusService {
  static const String _rtVehiclePositionsUrl =
      'https://maps.reclaim.city/bengaluru/rt/vehicle_positions.pb';

  static bool _indexLoaded = false;
  static Future<void>? _indexFuture;
  static final Map<String, List<String>> _routes = {}; // route_id -> [short, long]
  static final Map<String, List<dynamic>> _stops = {}; // stop_id -> [name, lat, lng]
  static final Map<String, List<String>> _normToRids = {};
  static final Map<String, List<String>> _baseToRids = {};
  static List<String> _allRouteNames = [];

  static DateTime? _cachedFeedAt;
  static int _cachedFeedTs = 0;
  static List<Map<String, dynamic>> _cachedVehicles = [];

  static String normRouteKey(String r) => r
      .replaceAll('_REV', '')
      .replaceAll('_rev', '')
      .trim()
      .toUpperCase()
      .replaceAll('-', '')
      .replaceAll(' ', '');

  static String baseRouteToken(String r) {
    final clean = r.replaceAll('_REV', '').replaceAll('_rev', '').trim().toUpperCase();
    final token = clean.isEmpty ? clean : clean.split(RegExp(r'\s+')).first;
    return token.replaceAll('-', '');
  }

  static Future<void> ensureIndexLoaded() async {
    if (_indexLoaded) return;
    _indexFuture ??= _loadIndexInternal();
    return _indexFuture;
  }

  static Future<void> _loadIndexInternal() async {
    try {
      final bd = await rootBundle.load('assets/data/bmtc_rt_index.json.gz');
      final compressed = bd.buffer.asUint8List();
      final decodedBytes = gzip.decode(compressed);
      final jsonStr = utf8.decode(decodedBytes);
      final data = json.decode(jsonStr) as Map<String, dynamic>;

      final rawRoutes = data['routes'] as Map<String, dynamic>? ?? {};
      final rawStops = data['stops'] as Map<String, dynamic>? ?? {};

      _routes.clear();
      _normToRids.clear();
      _baseToRids.clear();
      final uniqueNames = <String>{};

      rawRoutes.forEach((rid, val) {
        if (val is List && val.isNotEmpty) {
          final shortName = val[0]?.toString() ?? '';
          final longName = val.length > 1 ? (val[1]?.toString() ?? '') : '';
          _routes[rid] = [shortName, longName];
          if (shortName.isNotEmpty) {
            uniqueNames.add(shortName);
            final nk = normRouteKey(shortName);
            final bk = baseRouteToken(shortName);
            if (nk.isNotEmpty) (_normToRids[nk] ??= []).add(rid);
            if (bk.isNotEmpty) (_baseToRids[bk] ??= []).add(rid);
          }
        }
      });

      _stops.clear();
      rawStops.forEach((sid, val) {
        if (val is List && val.length >= 3) {
          _stops[sid] = val;
        }
      });

      _allRouteNames = uniqueNames.toList()..sort();
      _indexLoaded = true;
    } catch (e) {
      debugPrint('[LiveBusService] Failed to load GTFS index asset: $e');
    }
  }

  /// Instant route-number autocomplete combining bundled BMTC routes + backend `/api/bmtc/routes`.
  static Future<List<String>> suggestRouteNumbers(String query) async {
    await ensureIndexLoaded();
    final qNorm = normRouteKey(query);
    if (qNorm.isEmpty) {
      return const ['500-D', '335-E', '410-AB', 'KIA-8', 'V-335E', '600-F', '365', '201'];
    }

    final prefix = <String>[];
    final substr = <String>[];
    for (final name in _allRouteNames) {
      final n = normRouteKey(name);
      if (n.startsWith(qNorm)) {
        prefix.add(name);
      } else if (n.contains(qNorm)) {
        substr.add(name);
      }
    }
    final local = [...prefix, ...substr].take(14).toList();
    if (local.isNotEmpty) return local;

    final remote = await ApiService.fetchAllRoutes(q: query.trim());
    final rList = (remote?['routes'] as List<dynamic>? ?? []).map((e) => e.toString()).toList();
    return rList.take(14).toList();
  }

  /// Fetch ONLY live buses operating on `busNumber`.
  static Future<Map<String, dynamic>> fetchLiveBusesByNumber(
    String busNumber, {
    bool forceRefresh = false,
  }) async {
    final cleanBus = busNumber.trim();
    if (cleanBus.isEmpty) {
      return {'status': 'ok', 'buses': <Map<String, dynamic>>[], 'active_count': 0};
    }

    // 1. Try primary backend endpoint first (when backend supports live GTFS-RT)
    final backendRes = await ApiService.fetchLiveBusRoute(cleanBus);
    if (backendRes != null && backendRes['buses'] is List) {
      return backendRes;
    }

    // 2. Direct GTFS-RT fallback (immune to un-updated backend deploys)
    await ensureIndexLoaded();
    final vehicles = await _getDecodedVehicles(force: forceRefresh);
    final nowEpoch = DateTime.now().millisecondsSinceEpoch ~/ 1000;

    final nkReq = normRouteKey(cleanBus);
    final bkReq = baseRouteToken(cleanBus);

    final matchedRids = <String>{};
    if (_normToRids.containsKey(nkReq)) matchedRids.addAll(_normToRids[nkReq]!);
    if (matchedRids.isEmpty && _baseToRids.containsKey(bkReq)) {
      matchedRids.addAll(_baseToRids[bkReq]!);
    }
    if (matchedRids.isEmpty && bkReq.isNotEmpty) {
      for (final entry in _normToRids.entries) {
        if (entry.key.startsWith(nkReq) || entry.key.startsWith(bkReq)) {
          matchedRids.addAll(entry.value);
        }
      }
    }

    final filtered = <Map<String, dynamic>>[];
    for (final v in vehicles) {
      final rid = v['route_id']?.toString() ?? '';
      final shortName = v['route_short_name']?.toString() ?? '';
      final vNorm = normRouteKey(shortName);
      final vBase = baseRouteToken(shortName);

      final isMatch = matchedRids.contains(rid) ||
          (vNorm.isNotEmpty && (vNorm == nkReq || vBase == bkReq || vNorm.startsWith(nkReq)));
      if (!isMatch) continue;

      final ts = (v['timestamp'] as int?) ?? nowEpoch;
      final ageSec = math.max(0, nowEpoch - ts);
      filtered.add({
        ...v,
        'exact_route_match': vNorm == nkReq,
        'last_seen_sec_ago': ageSec,
        'direction_status': 'active',
      });
    }

    // Prefer fresh active pings (<= 7 min), keeping all if none are recent
    final fresh = filtered.where((b) => (b['last_seen_sec_ago'] as int? ?? 999) <= 420).toList();
    final finalList = fresh.isNotEmpty ? fresh : filtered;
    finalList.sort((a, b) {
      final exA = a['exact_route_match'] == true ? 0 : 1;
      final exB = b['exact_route_match'] == true ? 0 : 1;
      if (exA != exB) return exA.compareTo(exB);
      return (a['last_seen_sec_ago'] as int? ?? 999)
          .compareTo(b['last_seen_sec_ago'] as int? ?? 999);
    });

    final matchedNames = finalList
        .map((b) => b['route_short_name']?.toString() ?? '')
        .where((s) => s.isNotEmpty)
        .toSet()
        .toList()
      ..sort();

    return {
      'status': 'ok',
      'source': 'maps.reclaim.city GTFS-RT (Live Direct)',
      'route': cleanBus,
      'matched_routes': matchedNames,
      'feed_age_sec': math.max(0, nowEpoch - _cachedFeedTs),
      'active_count': finalList.length,
      'buses': finalList,
    };
  }

  /// Fetch active BMTC buses near `(lat, lng)` when no bus number filter is active.
  static Future<Map<String, dynamic>> fetchNearbyBuses(
    double lat,
    double lng, {
    double radiusKm = 2.0,
    int limit = 30,
    bool forceRefresh = false,
  }) async {
    final backendRes = await ApiService.fetchLiveBusNearby(lat, lng, radiusKm: radiusKm);
    if (backendRes != null && backendRes['buses'] is List) {
      return backendRes;
    }

    await ensureIndexLoaded();
    final vehicles = await _getDecodedVehicles(force: forceRefresh);
    final nowEpoch = DateTime.now().millisecondsSinceEpoch ~/ 1000;
    final nearby = <Map<String, dynamic>>[];

    for (final v in vehicles) {
      final vLat = (v['lat'] as num).toDouble();
      final vLng = (v['lng'] as num).toDouble();
      final d = _haversineKm(lat, lng, vLat, vLng);
      if (d <= radiusKm) {
        final ts = (v['timestamp'] as int?) ?? nowEpoch;
        final ageSec = math.max(0, nowEpoch - ts);
        if (ageSec <= 600) {
          nearby.add({
            ...v,
            'distance_km': double.parse(d.toStringAsFixed(2)),
            'last_seen_sec_ago': ageSec,
          });
        }
      }
    }

    nearby.sort((a, b) => (a['distance_km'] as num).compareTo(b['distance_km'] as num));
    return {
      'status': 'ok',
      'source': 'maps.reclaim.city GTFS-RT (Live Direct)',
      'count': math.min(limit, nearby.length),
      'feed_age_sec': math.max(0, nowEpoch - _cachedFeedTs),
      'buses': nearby.take(limit).toList(),
    };
  }

  static Future<List<Map<String, dynamic>>> _getDecodedVehicles({bool force = false}) async {
    final now = DateTime.now();
    if (!force &&
        _cachedFeedAt != null &&
        now.difference(_cachedFeedAt!).inSeconds < 5 &&
        _cachedVehicles.isNotEmpty) {
      return _cachedVehicles;
    }

    try {
      final res = await http
          .get(Uri.parse(_rtVehiclePositionsUrl))
          .timeout(const Duration(seconds: 8));
      if (res.statusCode == 200 && res.bodyBytes.isNotEmpty) {
        final decoded = _decodeVehiclePositionsPb(res.bodyBytes);
        _cachedFeedTs = decoded.$1;
        _cachedVehicles = decoded.$2;
        _cachedFeedAt = now;
      }
    } catch (e) {
      debugPrint('[LiveBusService] GTFS-RT fetch failed: $e');
    }
    return _cachedVehicles;
  }

  // ── Pure-Dart GTFS-Realtime Protobuf Wire Parser ──────────────────────────

  static (int, int) _readVarint(Uint8List buf, int pos) {
    int val = 0;
    int shift = 0;
    final n = buf.length;
    while (pos < n) {
      final b = buf[pos++];
      val |= (b & 0x7F) << shift;
      if ((b & 0x80) == 0) return (val, pos);
      shift += 7;
    }
    return (val, pos);
  }

  static Map<int, List<dynamic>> _parsePbMsg(Uint8List buf) {
    int pos = 0;
    final n = buf.length;
    final out = <int, List<dynamic>>{};
    final bd = ByteData.sublistView(buf);

    while (pos < n) {
      final (tag, p1) = _readVarint(buf, pos);
      pos = p1;
      final fn = tag >> 3;
      final wt = tag & 7;
      dynamic val;

      if (wt == 0) {
        final (v, p2) = _readVarint(buf, pos);
        pos = p2;
        val = v;
      } else if (wt == 1) {
        if (pos + 8 > n) break;
        val = bd.getFloat64(pos, Endian.little);
        pos += 8;
      } else if (wt == 2) {
        final (len, p2) = _readVarint(buf, pos);
        pos = p2;
        if (len < 0 || pos + len > n) break;
        val = Uint8List.sublistView(buf, pos, pos + len);
        pos += len;
      } else if (wt == 5) {
        if (pos + 4 > n) break;
        val = bd.getFloat32(pos, Endian.little);
        pos += 4;
      } else {
        break;
      }
      (out[fn] ??= []).add(val);
    }
    return out;
  }

  static String _pbStr(Map<int, List<dynamic>> msg, int field) {
    final vals = msg[field];
    if (vals == null || vals.isEmpty) return '';
    final v = vals.first;
    if (v is Uint8List) return utf8.decode(v, allowMalformed: true);
    return v.toString();
  }

  static int _pbInt(Map<int, List<dynamic>> msg, int field, int def) {
    final vals = msg[field];
    if (vals == null || vals.isEmpty) return def;
    final v = vals.first;
    if (v is int) return v;
    return def;
  }

  static double? _pbDouble(Map<int, List<dynamic>> msg, int field) {
    final vals = msg[field];
    if (vals == null || vals.isEmpty) return null;
    final v = vals.first;
    if (v is double) return v;
    if (v is num) return v.toDouble();
    return null;
  }

  static (int, List<Map<String, dynamic>>) _decodeVehiclePositionsPb(Uint8List rawBytes) {
    final feed = _parsePbMsg(rawBytes);
    final header = (feed[1] != null && feed[1]!.isNotEmpty && feed[1]!.first is Uint8List)
        ? _parsePbMsg(feed[1]!.first as Uint8List)
        : <int, List<dynamic>>{};
    final nowEpoch = DateTime.now().millisecondsSinceEpoch ~/ 1000;
    final feedTs = _pbInt(header, 3, nowEpoch);
    final vehicles = <Map<String, dynamic>>[];

    for (final rawE in feed[2] ?? const []) {
      if (rawE is! Uint8List) continue;
      final e = _parsePbMsg(rawE);
      if (e[4] == null || e[4]!.isEmpty || e[4]!.first is! Uint8List) continue;
      final vp = _parsePbMsg(e[4]!.first as Uint8List);
      if (vp[2] == null || vp[2]!.isEmpty || vp[2]!.first is! Uint8List) continue;
      final pos = _parsePbMsg(vp[2]!.first as Uint8List);

      final lat = _pbDouble(pos, 1);
      final lng = _pbDouble(pos, 2);
      if (lat == null || lng == null) continue;

      final trip = (vp[1] != null && vp[1]!.isNotEmpty && vp[1]!.first is Uint8List)
          ? _parsePbMsg(vp[1]!.first as Uint8List)
          : <int, List<dynamic>>{};
      final veh = (vp[8] != null && vp[8]!.isNotEmpty && vp[8]!.first is Uint8List)
          ? _parsePbMsg(vp[8]!.first as Uint8List)
          : <int, List<dynamic>>{};

      final tripId = _pbStr(trip, 1);
      final routeId = _pbStr(trip, 5);
      final vehId = _pbStr(veh, 1).isNotEmpty
          ? _pbStr(veh, 1)
          : (_pbStr(veh, 2).isNotEmpty ? _pbStr(veh, 2) : _pbStr(e, 1));
      final vehLabel = _pbStr(veh, 2).isNotEmpty
          ? _pbStr(veh, 2)
          : (_pbStr(veh, 3).isNotEmpty ? _pbStr(veh, 3) : vehId);

      final rInfo = _routes[routeId];
      final stopId = _pbStr(vp, 7);
      final stopInfo = _stops[stopId];
      final bearing = _pbDouble(pos, 3);
      final speedMps = _pbDouble(pos, 5);
      final vTs = _pbInt(vp, 5, feedTs);

      vehicles.add({
        'vehicle_id': vehId,
        'vehicle_label': vehLabel,
        'trip_id': tripId,
        'route_id': routeId,
        'route_short_name': (rInfo != null && rInfo.isNotEmpty) ? rInfo[0] : routeId,
        'route_long_name': (rInfo != null && rInfo.length > 1) ? rInfo[1] : '',
        'lat': double.parse(lat.toStringAsFixed(6)),
        'lng': double.parse(lng.toStringAsFixed(6)),
        'bearing': bearing != null ? double.parse(bearing.toStringAsFixed(1)) : null,
        'speed_kmh': (speedMps != null && speedMps >= 0)
            ? double.parse((speedMps * 3.6).toStringAsFixed(1))
            : null,
        'current_stop_seq': _pbInt(vp, 3, 0),
        'current_stop_id': stopId,
        'current_stop_name': (stopInfo != null && stopInfo.isNotEmpty) ? stopInfo[0].toString() : '',
        'timestamp': vTs,
      });
    }

    return (feedTs, vehicles);
  }

  static double _haversineKm(double lat1, double lng1, double lat2, double lng2) {
    const r = 6371.0;
    final dLat = (lat2 - lat1) * math.pi / 180.0;
    final dLng = (lng2 - lng1) * math.pi / 180.0;
    final a = math.sin(dLat / 2) * math.sin(dLat / 2) +
        math.cos(lat1 * math.pi / 180.0) *
            math.cos(lat2 * math.pi / 180.0) *
            math.sin(dLng / 2) *
            math.sin(dLng / 2);
    return 2.0 * r * math.asin(math.sqrt(a));
  }
}
