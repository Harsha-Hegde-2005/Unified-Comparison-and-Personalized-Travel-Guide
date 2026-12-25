import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:latlong2/latlong.dart' as ll;
import 'package:shared_preferences/shared_preferences.dart';

/// Central API service that mirrors every endpoint used by the website frontend.
/// All methods are static. The [baseUrl] can be updated at runtime from the
/// Settings dialog so physical-device users can point to a remote server.
class ApiService {
  // ── Base URL ──────────────────────────────────────────────────────────────

  static String get defaultBaseUrl {
    const envUrl = String.fromEnvironment('API_BASE_URL');
    if (envUrl.isNotEmpty) return envUrl;
    if (kIsWeb) {
      if (kDebugMode) return 'http://localhost:8000';
      return 'https://personalized-travel-guide-api.onrender.com';
    }
    return 'https://personalized-travel-guide-api.onrender.com';
  }

  static String baseUrl = defaultBaseUrl;

  // In-memory latency optimization caches
  static final Map<String, dynamic> _stopCoordsCache = {};
  static final Map<String, ll.LatLng> _geocodeCache = {};
  static final Map<String, List<ll.LatLng>> _roadPolylineCache = {};

  static String sanitizeUrl(String raw) {
    var u = raw.trim();
    if (u.isEmpty) return u;
    if (!u.startsWith('http://') && !u.startsWith('https://')) {
      u = 'https://$u';
    }
    while (u.endsWith('/')) {
      u = u.substring(0, u.length - 1);
    }
    return u;
  }

  static Future<void> setBaseUrl(String newUrl) async {
    baseUrl = sanitizeUrl(newUrl);
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('api_custom_base_url', baseUrl);
    } catch (_) {}
  }

  // ── Auth state ────────────────────────────────────────────────────────────

  static String? token;
  static String? loggedInUsername;
  static bool isAdmin = false;
  static String googleMapsApiKey = const String.fromEnvironment('GOOGLE_MAPS_API_KEY', defaultValue: '');

  static Map<String, String> get authHeaders => {
        'Content-Type': 'application/json',
        'Bypass-Tunnel-Reminder': 'true',
        'bypass-tunnel-reminder': 'true',
        if (!kIsWeb) 'User-Agent': 'BMTC_Mobile_App',
        if (googleMapsApiKey.isNotEmpty) 'X-Google-Maps-Key': googleMapsApiKey,
        if (token != null) 'Authorization': 'Bearer $token',
      };

  static Future<void> saveSession(String userToken, String username, {bool admin = false}) async {
    token = userToken;
    loggedInUsername = username;
    isAdmin = admin || username.trim().toLowerCase() == 'admin' || username.trim().toLowerCase() == 'harsha_admin';
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('user_token', userToken);
      await prefs.setString('logged_in_username', username);
      await prefs.setBool('user_is_admin', isAdmin);
      await prefs.setBool('is_logged_in', true);
    } catch (_) {}
  }

  static Future<String?> loadSavedSession() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final savedUrl = prefs.getString('api_custom_base_url');
      if (savedUrl != null && savedUrl.isNotEmpty) {
        final isDead = savedUrl.contains('trycloudflare.com') ||
            savedUrl.contains('unified-comparison-and-personalized');
        if (isDead) {
          await prefs.remove('api_custom_base_url');
          baseUrl = defaultBaseUrl;
        } else {
          baseUrl = sanitizeUrl(savedUrl);
        }
      } else {
        baseUrl = defaultBaseUrl;
      }
      final savedGmaps = prefs.getString('google_maps_api_key');
      if (savedGmaps != null && savedGmaps.trim().isNotEmpty && googleMapsApiKey.isEmpty) {
        googleMapsApiKey = savedGmaps.trim();
      }
      // Pre-warm Google Maps key and backend wakeup non-blockingly at app launch
      ensureGoogleMapsKey();
      checkHealth();
      final isLoggedIn = prefs.getBool('is_logged_in') ?? false;
      if (isLoggedIn) {
        token = prefs.getString('user_token');
        loggedInUsername = prefs.getString('logged_in_username') ?? 'Commuter';
        final savedAdmin = prefs.getBool('user_is_admin') ?? false;
        isAdmin = savedAdmin ||
            (loggedInUsername?.trim().toLowerCase() == 'admin') ||
            (loggedInUsername?.trim().toLowerCase() == 'harsha_admin');
        return loggedInUsername;
      }
    } catch (_) {}
    return null;
  }

  static Future<void> logoutSession() async {
    token = null;
    loggedInUsername = null;
    isAdmin = false;
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove('user_token');
      await prefs.remove('logged_in_username');
      await prefs.remove('user_is_admin');
      await prefs.setBool('is_logged_in', false);
    } catch (_) {}
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  static Future<Map<String, dynamic>?> _get(String path) async {
    try {
      final res = await http
          .get(Uri.parse('$baseUrl$path'), headers: authHeaders)
          .timeout(const Duration(seconds: 35));
      if (res.statusCode == 200) {
        return json.decode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
      }
    } catch (e) {
      debugPrint('[ApiService] GET $path error on $baseUrl: $e');
      if (baseUrl != defaultBaseUrl) {
        try {
          final res = await http
              .get(Uri.parse('$defaultBaseUrl$path'), headers: authHeaders)
              .timeout(const Duration(seconds: 25));
          if (res.statusCode == 200) {
            baseUrl = defaultBaseUrl;
            try {
              final prefs = await SharedPreferences.getInstance();
              await prefs.setString('api_custom_base_url', defaultBaseUrl);
            } catch (_) {}
            return json.decode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
          }
        } catch (_) {}
      }
    }
    return null;
  }

  static Future<Map<String, dynamic>?> _getAuth(String path) async {
    return _get(path);
  }

  static Future<Map<String, dynamic>?> _post(String path, Map<String, dynamic> body, {Duration? timeout}) async {
    final effTimeout = timeout ?? const Duration(seconds: 15);
    try {
      final res = await http
          .post(
            Uri.parse('$baseUrl$path'),
            headers: authHeaders,
            body: json.encode(body),
          )
          .timeout(effTimeout);
      if (res.statusCode == 200) {
        return json.decode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
      } else {
        debugPrint('[ApiService] POST $path status: ${res.statusCode}');
      }
    } catch (e) {
      debugPrint('[ApiService] POST $path error on $baseUrl: $e');
      if (baseUrl != defaultBaseUrl) {
        try {
          final res = await http
              .post(
                Uri.parse('$defaultBaseUrl$path'),
                headers: authHeaders,
                body: json.encode(body),
              )
              .timeout(const Duration(seconds: 15));
          if (res.statusCode == 200) {
            baseUrl = defaultBaseUrl;
            try {
              final prefs = await SharedPreferences.getInstance();
              await prefs.setString('api_custom_base_url', defaultBaseUrl);
            } catch (_) {}
            return json.decode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
          }
        } catch (_) {}
      }
    }
    return null;
  }

  static Future<Map<String, dynamic>?> _postAuth(String path, Map<String, dynamic> body) async {
    return _post(path, body);
  }

  static Future<Map<String, dynamic>?> _patchAuth(String path, Map<String, dynamic> body) async {
    try {
      final res = await http
          .patch(Uri.parse('$baseUrl$path'), headers: authHeaders, body: json.encode(body))
          .timeout(const Duration(seconds: 20));
      if (res.statusCode == 200) {
        return json.decode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
      }
    } catch (e) {
      debugPrint('[ApiService] PATCH $path error: $e');
    }
    return null;
  }

  static Future<bool> _deleteAuth(String path) async {
    try {
      final res = await http
          .delete(Uri.parse('$baseUrl$path'), headers: authHeaders)
          .timeout(const Duration(seconds: 10));
      return res.statusCode == 200;
    } catch (_) {
      return false;
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // AUTH  (/api/auth/*)
  // ═══════════════════════════════════════════════════════════════════════════

  static Future<Map<String, dynamic>> login({
    required String username,
    required String password,
    bool isRetry = false,
  }) async {
    final url = Uri.parse('$baseUrl/api/auth/login');
    try {
      final res = await http
          .post(
            url,
            headers: authHeaders,
            body: json.encode({'username': username, 'password': password}),
          )
          .timeout(const Duration(seconds: 60));

      if (res.statusCode == 200) {
        final data = json.decode(res.body) as Map<String, dynamic>;
        final userToken = data['access_token'] as String;
        final uName = data['username'] as String;
        final adminFlag = data['is_admin'] == true;
        await saveSession(userToken, uName, admin: adminFlag);
        return {'success': true, 'username': loggedInUsername, 'is_admin': isAdmin};
      } else {
        try {
          final err = json.decode(res.body);
          return {'success': false, 'error': err['detail'] ?? 'Invalid credentials'};
        } catch (_) {
          return {
            'success': false,
            'error': 'Server is warming up (Status ${res.statusCode}). Please tap Sign In again in a few seconds.'
          };
        }
      }
    } catch (e) {
      if (!isRetry) {
        final reconnected = await checkHealth();
        if (reconnected) {
          return login(username: username, password: password, isRetry: true);
        }
      }
      return {'success': false, 'error': 'Server waking up from sleep. Please tap Sign In again in 10 seconds.'};
    }
  }

  static Future<Map<String, dynamic>> signup({
    required String username,
    required String password,
    bool isRetry = false,
  }) async {
    final url = Uri.parse('$baseUrl/api/auth/signup');
    try {
      final res = await http
          .post(
            url,
            headers: authHeaders,
            body: json.encode({'username': username, 'password': password}),
          )
          .timeout(const Duration(seconds: 60));

      if (res.statusCode == 200) {
        final data = json.decode(res.body) as Map<String, dynamic>;
        final userToken = data['access_token'] as String;
        final uName = data['username'] as String;
        final adminFlag = data['is_admin'] == true;
        await saveSession(userToken, uName, admin: adminFlag);
        return {'success': true, 'username': loggedInUsername, 'is_admin': isAdmin};
      } else {
        try {
          final err = json.decode(res.body);
          return {'success': false, 'error': err['detail'] ?? 'Registration failed'};
        } catch (_) {
          return {
            'success': false,
            'error': 'Server is warming up (Status ${res.statusCode}). Please tap Create Account again.'
          };
        }
      }
    } catch (e) {
      if (!isRetry) {
        final reconnected = await checkHealth();
        if (reconnected) {
          return signup(username: username, password: password, isRetry: true);
        }
      }
      return {'success': false, 'error': 'Server waking up from sleep. Please tap Create Account again.'};
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // CHATBOT  (/api/chatbot/query)
  // ═══════════════════════════════════════════════════════════════════════════

  static Future<Map<String, dynamic>?> queryChatbot({
    required String message,
    required List<Map<String, dynamic>> history,
    String? sessionId,
    double? latitude,
    double? longitude,
    String? timeStr,
    String? weatherStr,
  }) async {
    final Map<String, dynamic> body = {
      'message': message,
      'history': history,
      'user_id': 1,
    };
    if (sessionId != null && sessionId.isNotEmpty) body['session_id'] = sessionId;
    if (latitude != null) body['latitude'] = latitude;
    if (longitude != null) body['longitude'] = longitude;
    if (timeStr != null) body['time'] = timeStr;
    if (weatherStr != null) body['weather'] = weatherStr;
    return _post('/api/chatbot/query', body, timeout: const Duration(seconds: 12));
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // COMPARE  (/api/compare)
  // ═══════════════════════════════════════════════════════════════════════════

  static Future<Map<String, dynamic>?> compareRoutes({
    required String source,
    required String destination,
    String? time,
    String preference = 'cost',
    String? vehicle,
    int passengers = 1,
  }) async {
    final Map<String, dynamic> body = {
      'source': source,
      'destination': destination,
      'preference': preference,
      'passengers': passengers < 1 ? 1 : passengers,
    };
    if (time != null && time.isNotEmpty) body['time'] = time;
    if (vehicle != null && vehicle.isNotEmpty) body['vehicle'] = vehicle;

    var res = await _post('/api/compare', body, timeout: const Duration(seconds: 14));
    if (res == null) {
      await Future.delayed(const Duration(milliseconds: 300));
      res = await _post('/api/compare', body, timeout: const Duration(seconds: 14));
    }
    return res;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // PARTNER SIMULATION & OFFICIAL PRICING CATALOG
  // ═══════════════════════════════════════════════════════════════════════════

  static Future<Map<String, dynamic>?> fetchPricingCatalog() async =>
      _get('/api/cab/pricing-catalog');

  static Future<Map<String, dynamic>?> fetchPartnerSimulation({
    required String promotedPartner,
    required String source,
    required String destination,
    int passengers = 1,
  }) async {
    return _post('/api/partner/simulation', {
      'promoted_partner': promotedPartner,
      'source': source,
      'destination': destination,
      'passengers': passengers < 1 ? 1 : passengers,
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // RIDE CALENDAR & SCHEDULED REMINDERS (/api/user/calendar*)
  // ═══════════════════════════════════════════════════════════════════════════

  static Future<Map<String, dynamic>?> fetchCalendar() async =>
      _getAuth('/api/user/calendar');

  static Future<Map<String, dynamic>?> addCalendarReminder({
    required String rideDate,
    String rideTime = '09:00',
    String fromStop = '',
    String toStop = '',
    String mode = 'bmtc',
    required String note,
  }) async {
    return _postAuth('/api/user/calendar/reminders', {
      'ride_date': rideDate,
      'ride_time': rideTime,
      'from_stop': fromStop,
      'to_stop': toStop,
      'mode': mode,
      'note': note,
    });
  }

  static Future<bool> completeCalendarReminder(int reminderId, {bool completed = true}) async {
    final res = await _patchAuth('/api/user/calendar/reminders/$reminderId', {'completed': completed});
    return res != null;
  }

  static Future<bool> deleteCalendarReminder(int reminderId) async =>
      _deleteAuth('/api/user/calendar/reminders/$reminderId');

  // ═══════════════════════════════════════════════════════════════════════════
  // BMTC JOURNEY  (/api/bmtc/plan)
  // ═══════════════════════════════════════════════════════════════════════════

  static Future<Map<String, dynamic>?> bmtcPlan({
    required String source,
    required String destination,
    String? time,
    String preference = 'cost',
  }) async {
    final Map<String, dynamic> body = {
      'source': source,
      'destination': destination,
      'preference': preference,
    };
    if (time != null) body['time'] = time;
    return _post('/api/bmtc/plan', body);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // ALL BUSES  (/api/bmtc/all-buses)
  // ═══════════════════════════════════════════════════════════════════════════

  static Future<Map<String, dynamic>?> fetchAllBuses({
    required String source,
    required String destination,
    String? time,
  }) async {
    final Map<String, dynamic> body = {
      'source': source,
      'destination': destination,
    };
    if (time != null) body['time'] = time;
    return _post('/api/bmtc/all-buses', body);
  }

  static Future<Map<String, dynamic>?> fetchBmtcRouteTimetable(String route, {String? stop, String? direction}) async {
    final params = ['route=${Uri.encodeComponent(route)}'];
    if (stop != null && stop.isNotEmpty) params.add('stop=${Uri.encodeComponent(stop)}');
    if (direction != null && direction.isNotEmpty) params.add('direction=${Uri.encodeComponent(direction)}');
    return _get('/api/bmtc/route-timetable?${params.join('&')}');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // METRO  (/api/metro/*)
  // ═══════════════════════════════════════════════════════════════════════════

  static Future<Map<String, dynamic>?> metroTimetable({
    String source = '',
    String time = '',
    String line = '',
    String direction = '',
  }) async {
    final params = <String>[];
    if (source.isNotEmpty) params.add('source=${Uri.encodeComponent(source)}');
    if (time.isNotEmpty) params.add('time=${Uri.encodeComponent(time)}');
    if (line.isNotEmpty) params.add('line=${Uri.encodeComponent(line)}');
    if (direction.isNotEmpty) params.add('direction=${Uri.encodeComponent(direction)}');
    final qs = params.isEmpty ? '' : '?${params.join('&')}';
    return _get('/api/timetable/metro$qs');
  }

  static Future<Map<String, dynamic>?> metroStations() async =>
      _get('/api/metro/stations');

  static Future<Map<String, dynamic>?> metroLineInfo(String station) async =>
      _get('/api/metro/line-info?station=${Uri.encodeComponent(station)}');

  static Future<Map<String, dynamic>?> metroPlan({
    required String source,
    required String destination,
    String? time,
  }) async {
    final Map<String, dynamic> body = {
      'source': source,
      'destination': destination,
    };
    if (time != null) body['time'] = time;
    return _post('/api/metro/plan', body);
  }
  static Future<Map<String, dynamic>?> fetchRideMetroLines() async =>
      _get('/api/ride/metro/lines');

  static Future<Map<String, dynamic>?> fetchRideBusRoutes() async =>
      _get('/api/ride/bus/routes');

  static Future<Map<String, dynamic>?> snapStop({
    required double userLat,
    required double userLng,
    required List<Map<String, dynamic>> routeStops,
    String? destStop,
    int currentIndex = 0,
  }) async {
    final body = {
      'user_lat': userLat,
      'user_lng': userLng,
      'route_stops': routeStops,
      'destination_stop_name': destStop ?? '',
      'current_stop_index': currentIndex,
    };
    return _post('/api/ride/snap-stop', body);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // BMTC ROUTES / TIMETABLE / STOPS  (/api/bmtc/*)
  // ═══════════════════════════════════════════════════════════════════════════

  static Future<Map<String, dynamic>?> fetchAllRoutes({String q = ''}) async {
    final qs = q.isNotEmpty ? '?q=${Uri.encodeComponent(q)}' : '';
    return _get('/api/bmtc/routes$qs');
  }

  static Future<Map<String, dynamic>?> fetchRouteDetails(String route) async =>
      _get('/api/bmtc/route-search?route=${Uri.encodeComponent(route)}');

  static Future<Map<String, dynamic>?> fetchRouteTimetable(String route, [String? stop, String? direction]) async =>
      fetchBmtcRouteTimetable(route, stop: stop, direction: direction);

  static Future<Map<String, dynamic>?> fetchBmtcStops() async =>
      _get('/api/bmtc/stops');

  static Future<Map<String, dynamic>?> fetchStopArrivals(String stop, {int limit = 20}) async =>
      _get('/api/bmtc/stop-arrivals?stop=${Uri.encodeComponent(stop)}&limit=$limit');

  static Future<Map<String, dynamic>?> fetchStopsInfo({String? query, double? lat, double? lng}) async {
    final params = <String>[];
    if (query != null && query.isNotEmpty) params.add('query=${Uri.encodeComponent(query)}');
    if (lat != null) params.add('lat=$lat');
    if (lng != null) params.add('lng=$lng');
    final qs = params.isNotEmpty ? '?${params.join('&')}' : '';
    return _get('/api/stops/info$qs');
  }

  static Future<Map<String, dynamic>?> fetchBmtcBusesForStop(String stop) async =>
      _get('/api/stops/bmtc-buses?stop=${Uri.encodeComponent(stop)}');

  static Future<Map<String, dynamic>?> fetchFareCalculate({required String mode, required String source, required String destination}) async {
    return _get('/api/fare/calculate?mode=$mode&source=${Uri.encodeComponent(source)}&destination=${Uri.encodeComponent(destination)}');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // STOPS / COORDINATES  (/api/stops/*)
  // ═══════════════════════════════════════════════════════════════════════════

  static Future<Map<String, dynamic>>? _stopsFuture;
  static Map<String, dynamic>? _cachedStops;

  /// Returns combined BMTC + Metro stop list (mirrors apiStops() in frontend)
  static Future<Map<String, dynamic>> fetchAllStops() async {
    if (_cachedStops != null && (_cachedStops!['all'] as List).isNotEmpty) {
      return _cachedStops!;
    }
    _stopsFuture ??= (() async {
      try {
        final futures = await Future.wait([
          _get('/api/bmtc/stops'),
          _get('/api/metro/stations'),
        ]);
        final bmtcStops = (futures[0]?['stops'] as List<dynamic>?)?.cast<String>() ?? [];
        final rawMetro = (futures[1]?['stations'] as List<dynamic>?)?.cast<String>() ?? [];
        final metroStations = rawMetro.map((s) =>
            s.endsWith(' Metro Station') ? s : '$s Metro Station').toList();
        final all = {...bmtcStops, ...metroStations}.toList()..sort();
        if (all.isNotEmpty) {
          _cachedStops = {'all': all, 'bmtc': bmtcStops, 'metro': metroStations};
          return _cachedStops!;
        }
        _stopsFuture = null;
        return {'all': <String>[], 'bmtc': <String>[], 'metro': <String>[]};
      } catch (_) {
        _stopsFuture = null;
        return {'all': <String>[], 'bmtc': <String>[], 'metro': <String>[]};
      }
    })();
    return _stopsFuture!;
  }

  static Future<Map<String, dynamic>?> fetchStopCoords(List<String> stops) async {
    if (stops.isEmpty) return {'coordinates': {}};
    final missing = <String>[];
    final Map<String, dynamic> resolved = {};

    for (final s in stops) {
      if (_stopCoordsCache.containsKey(s)) {
        resolved[s] = _stopCoordsCache[s];
      } else {
        missing.add(s);
      }
    }

    if (missing.isEmpty) {
      return {'coordinates': resolved};
    }

    try {
      final res = await _post('/api/stops/coords', {'stops': missing});
      final fetched = res?['coordinates'] as Map<String, dynamic>? ?? {};
      for (final entry in fetched.entries) {
        _stopCoordsCache[entry.key] = entry.value;
        resolved[entry.key] = entry.value;
      }
    } catch (_) {}

    return {'coordinates': resolved};
  }

  static Future<Map<String, dynamic>?> fetchNearbyStops(double lat, double lng) async =>
      _get('/api/stops/nearby?lat=$lat&lng=$lng');

  static Future<Map<String, dynamic>?> fetchLiveBusRoute(
    String route, {
    String? boardStop,
    String? alightStop,
  }) async {
    final qs = <String, String>{'route': route};
    if (boardStop != null && boardStop.isNotEmpty) qs['board_stop'] = boardStop;
    if (alightStop != null && alightStop.isNotEmpty) qs['alight_stop'] = alightStop;
    final query = qs.entries
        .map((e) => '${Uri.encodeQueryComponent(e.key)}=${Uri.encodeQueryComponent(e.value)}')
        .join('&');
    return _get('/api/bmtc/live/route?$query');
  }

  static Future<Map<String, dynamic>?> fetchLiveBusNearby(
    double lat,
    double lng, {
    double radiusKm = 1.5,
  }) async =>
      _get('/api/bmtc/live/nearby?lat=$lat&lng=$lng&radius_km=$radiusKm');

  // ═══════════════════════════════════════════════════════════════════════════
  // CAB  (/api/cab/*)
  // ═══════════════════════════════════════════════════════════════════════════

  static Future<Map<String, dynamic>?> fetchCabProviders() async =>
      _get('/api/cab/providers');

  static Future<Map<String, dynamic>?> estimateCab({
    required double srcLat,
    required double srcLng,
    required double dstLat,
    required double dstLng,
  }) async {
    return _post('/api/cab/estimate', {
      'src_lat': srcLat,
      'src_lng': srcLng,
      'dst_lat': dstLat,
      'dst_lng': dstLng,
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // VEHICLE (personal)  (/api/vehicle/*)
  // ═══════════════════════════════════════════════════════════════════════════

  static Future<Map<String, dynamic>?> fetchVehicleList() async =>
      _get('/api/vehicle/list');

  static Future<Map<String, dynamic>?> estimateVehicle({
    required String vehicleName,
    required String source,
    required String destination,
  }) async {
    return _post('/api/vehicle/estimate', {
      'vehicle_name': vehicleName,
      'source': source,
      'destination': destination,
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // WEATHER  (/api/weather/report)
  // ═══════════════════════════════════════════════════════════════════════════

  static Future<Map<String, dynamic>?> fetchWeatherReport(
    double lat,
    double lng, [
    String name = 'Bengaluru',
  ]) async =>
      _get('/api/weather/report?lat=$lat&lng=$lng&location_name=${Uri.encodeComponent(name)}');

  // ═══════════════════════════════════════════════════════════════════════════
  // PEDESTRIAN WALKING ROUTE (OSRM Foot API)
  // ═══════════════════════════════════════════════════════════════════════════

  static Future<Map<String, dynamic>?> fetchWalkingRoute(
    double srcLat,
    double srcLng,
    double dstLat,
    double dstLng,
  ) async {
    return fetchRouteWithSteps(srcLat, srcLng, dstLat, dstLng, profile: 'foot');
  }

  /// Fetches OSRM road or pedestrian path + structured turn-by-turn maneuver coordinates
  /// for GMaps-style 150m / 100m / 50m / Now countdown navigation.
  static Future<Map<String, dynamic>?> fetchRouteWithSteps(
    double srcLat,
    double srcLng,
    double dstLat,
    double dstLng, {
    String profile = 'driving',
  }) async {
    final isTwoW = profile == 'two_wheeler' || profile == 'bike' || profile == '2w';
    final isWalk = profile == 'walk' || profile == 'foot' || profile == 'bicycle';

    // Prefer backend /api/road-route for two_wheeler (Google Routes v2 TWO_WHEELER / OSRM bike)
    if (isTwoW) {
      try {
        final backendRes = await _get(
          '/api/road-route?src_lat=$srcLat&src_lng=$srcLng&dst_lat=$dstLat&dst_lng=$dstLng&profile=two_wheeler',
        );
        final rawPts = backendRes?['points'] as List<dynamic>?;
        final rawSteps = backendRes?['steps'] as List<dynamic>?;
        if (rawPts != null && rawPts.length >= 2) {
          final pts = rawPts
              .whereType<List>()
              .where((p) => p.length >= 2)
              .map((p) => ll.LatLng((p[0] as num).toDouble(), (p[1] as num).toDouble()))
              .toList();
          final steps = (rawSteps ?? []).whereType<Map<String, dynamic>>().toList();
          return {
            'points': pts,
            'steps': steps,
            'distance': ((backendRes?['distance_km'] as num?)?.toDouble() ?? 0.0) * 1000.0,
            'duration': 0.0,
          };
        }
      } catch (_) {}
    }

    final osrmProfile = isWalk ? 'foot' : (isTwoW ? 'bike' : 'driving');
    final verb = osrmProfile == 'foot' ? 'Walk' : (osrmProfile == 'bike' ? 'Ride' : 'Drive');
    try {
      final url = Uri.parse(
        'https://router.project-osrm.org/route/v1/$osrmProfile/$srcLng,$srcLat;$dstLng,$dstLat?overview=full&geometries=geojson&steps=true',
      );
      final res = await http.get(url).timeout(const Duration(seconds: 8));
      if (res.statusCode == 200) {
        final data = json.decode(res.body) as Map<String, dynamic>;
        final routes = data['routes'] as List<dynamic>?;
        if (routes != null && routes.isNotEmpty) {
          final route = routes.first as Map<String, dynamic>;
          final geometry = route['geometry'] as Map<String, dynamic>?;
          final coords = geometry?['coordinates'] as List<dynamic>?;

          final List<ll.LatLng> points = [];
          if (coords != null) {
            for (final c in coords) {
              if (c is List && c.length >= 2) {
                final lng = (c[0] as num).toDouble();
                final lat = (c[1] as num).toDouble();
                points.add(ll.LatLng(lat, lng));
              }
            }
          }

          final List<Map<String, dynamic>> steps = [];
          final legs = route['legs'] as List<dynamic>?;
          if (legs != null && legs.isNotEmpty) {
            final legSteps = legs.first['steps'] as List<dynamic>?;
            if (legSteps != null) {
              for (final s in legSteps) {
                if (s is Map<String, dynamic>) {
                  final name = s['name']?.toString() ?? '';
                  final maneuver = s['maneuver'] as Map<String, dynamic>?;
                  final type = maneuver?['type']?.toString() ?? 'continue';
                  final modifier = maneuver?['modifier']?.toString() ?? '';
                  final loc = maneuver?['location'] as List<dynamic>?;
                  final double? stepLng = (loc != null && loc.length >= 2) ? (loc[0] as num?)?.toDouble() : null;
                  final double? stepLat = (loc != null && loc.length >= 2) ? (loc[1] as num?)?.toDouble() : null;
                  final dist = (s['distance'] as num?)?.toDouble() ?? 0.0;

                  String cleanMod = modifier.replaceAll('_', ' ').trim();
                  if (cleanMod.isNotEmpty) {
                    cleanMod = cleanMod[0].toUpperCase() + cleanMod.substring(1);
                  }
                  final street = name.trim().isNotEmpty ? ' onto $name' : '';

                  String instr;
                  if (type == 'depart') {
                    instr = name.isNotEmpty ? 'Head out on $name' : 'Head towards destination';
                  } else if (type == 'arrive') {
                    instr = 'Arrive at destination';
                  } else if (type == 'roundabout' || type == 'rotary') {
                    instr = 'Take roundabout exit$street';
                  } else if (cleanMod.isNotEmpty) {
                    instr = type == 'turn' || type == 'end of road'
                        ? 'Turn $cleanMod$street'
                        : 'Keep $cleanMod$street';
                  } else if (name.isNotEmpty) {
                    instr = '$verb along $name';
                  } else {
                    instr = '$verb straight ahead';
                  }

                  steps.add({
                    'instruction': instr.trim(),
                    'distance': '${dist.toStringAsFixed(0)} m',
                    'distance_meters': dist,
                    'type': type,
                    'modifier': modifier,
                    'street_name': name,
                    'lat': stepLat,
                    'lng': stepLng,
                  });
                }
              }
            }
          }

          return {
            'points': points,
            'steps': steps,
            'distance': route['distance'],
            'duration': route['duration'],
          };
        }
      }
    } catch (_) {}
    return null;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // ROAD GEOMETRY POLYLINE (Turn-by-turn Street Routing)
  // ═══════════════════════════════════════════════════════════════════════════

  static Future<List<ll.LatLng>> fetchRoadPolyline(
    List<ll.LatLng> waypoints, {
    String profile = 'driving',
  }) async {
    if (waypoints.length < 2) return waypoints;
    final isTwoW = profile == 'two_wheeler' || profile == 'bike' || profile == '2w';
    final mode = (profile == 'walk' || profile == 'foot') ? 'foot' : (isTwoW ? 'bike' : 'driving');
    final cacheKey = '$mode:${waypoints.map((w) => "${w.latitude.toStringAsFixed(4)},${w.longitude.toStringAsFixed(4)}").join(";")}';
    if (_roadPolylineCache.containsKey(cacheKey)) {
      return _roadPolylineCache[cacheKey]!;
    }

    if (isTwoW && waypoints.length == 2) {
      try {
        final rich = await fetchRouteWithSteps(
          waypoints.first.latitude,
          waypoints.first.longitude,
          waypoints.last.latitude,
          waypoints.last.longitude,
          profile: 'two_wheeler',
        );
        final pts = (rich?['points'] as List<dynamic>?)?.cast<ll.LatLng>();
        if (pts != null && pts.length >= 2) {
          _roadPolylineCache[cacheKey] = pts;
          return pts;
        }
      } catch (_) {}
    }

    try {
      final waypointStr = waypoints
          .map((pt) => '${pt.longitude},${pt.latitude}')
          .join(';');
      final url = Uri.parse(
        'https://router.project-osrm.org/route/v1/$mode/$waypointStr?overview=full&geometries=geojson',
      );
      final res = await http.get(url).timeout(const Duration(seconds: 4));
      if (res.statusCode == 200) {
        final data = json.decode(res.body) as Map<String, dynamic>;
        final routes = data['routes'] as List<dynamic>?;
        if (routes != null && routes.isNotEmpty) {
          final route = routes.first as Map<String, dynamic>;
          final geometry = route['geometry'] as Map<String, dynamic>?;
          final coords = geometry?['coordinates'] as List<dynamic>?;

          final List<ll.LatLng> roadPoints = [];
          if (coords != null) {
            for (final c in coords) {
              if (c is List && c.length >= 2) {
                final lng = (c[0] as num).toDouble();
                final lat = (c[1] as num).toDouble();
                roadPoints.add(ll.LatLng(lat, lng));
              }
            }
          }
          if (roadPoints.length >= 2) {
            _roadPolylineCache[cacheKey] = roadPoints;
            return roadPoints;
          }
        }
      }
    } catch (_) {}
    return waypoints;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // HIGH-PRECISION FORWARD GEOCODING (Place Name -> Exact Lat, Lng)
  // ═══════════════════════════════════════════════════════════════════════════

  static Future<ll.LatLng?> geocodeHighPrecision(String locationName) async {
    final query = locationName.trim();
    if (query.isEmpty) return null;

    final cacheKey = query.toLowerCase();
    if (_geocodeCache.containsKey(cacheKey)) {
      return _geocodeCache[cacheKey];
    }

    // 0. High-precision direct coordinate parsing (e.g. "12.9716, 77.5946" or "Location (12.9716, 77.5946)")
    final coordMatch = RegExp(r'(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)').firstMatch(query);
    if (coordMatch != null) {
      final lat = double.tryParse(coordMatch.group(1)!);
      final lng = double.tryParse(coordMatch.group(2)!);
      if (lat != null && lng != null) {
        final pt = ll.LatLng(lat, lng);
        _geocodeCache[cacheKey] = pt;
        return pt;
      }
    }

    // 1. Try backend stop coordinates first
    try {
      final res = await fetchStopCoords([query]);
      final coords = res?['coordinates'] as Map<String, dynamic>?;
      if (coords != null && coords.containsKey(query)) {
        final c = coords[query] as Map<String, dynamic>;
        final lat = (c['lat'] as num?)?.toDouble();
        final lng = (c['lng'] as num?)?.toDouble();
        if (lat != null && lng != null) {
          final pt = ll.LatLng(lat, lng);
          _geocodeCache[cacheKey] = pt;
          return pt;
        }
      }
    } catch (_) {}

    // 2. High-precision Nominatim OSM Geocoding
    try {
      final searchQuery = query.toLowerCase().contains('bengaluru') || query.toLowerCase().contains('bangalore')
          ? query
          : '$query, Bengaluru, Karnataka, India';
      final url = Uri.parse(
        'https://nominatim.openstreetmap.org/search?q=${Uri.encodeComponent(searchQuery)}&format=json&limit=1',
      );
      final res = await http.get(
        url,
        headers: {'User-Agent': 'BMTC_Commuter_App/1.0'},
      ).timeout(const Duration(seconds: 4));

      if (res.statusCode == 200) {
        final list = json.decode(res.body) as List<dynamic>?;
        if (list != null && list.isNotEmpty) {
          final item = list.first as Map<String, dynamic>;
          final lat = double.tryParse(item['lat']?.toString() ?? '');
          final lng = double.tryParse(item['lon']?.toString() ?? '');
          if (lat != null && lng != null) {
            final pt = ll.LatLng(lat, lng);
            _geocodeCache[cacheKey] = pt;
            return pt;
          }
        }
      }
    } catch (_) {}

    return null;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // REVERSE GEOCODING (Coordinates -> Place Name)
  // ═══════════════════════════════════════════════════════════════════════════

  static Future<String?> reverseGeocode(double lat, double lng) async {
    try {
      final url = Uri.parse(
        'https://nominatim.openstreetmap.org/reverse?format=json&lat=$lat&lon=$lng&zoom=18&addressdetails=1',
      );
      final res = await http.get(
        url,
        headers: {'User-Agent': 'BMTC_Commuter_App/1.0'},
      ).timeout(const Duration(seconds: 6));

      if (res.statusCode == 200) {
        final data = json.decode(res.body) as Map<String, dynamic>;
        final display = data['display_name']?.toString();
        final address = data['address'] as Map<String, dynamic>?;

        if (address != null) {
          final place = address['suburb'] ??
              address['neighbourhood'] ??
              address['amenity'] ??
              address['road'] ??
              address['city_district'];
          if (place != null && place.toString().isNotEmpty) {
            return '$place, Bengaluru';
          }
        }
        if (display != null && display.isNotEmpty) {
          final parts = display.split(',');
          return parts.take(2).join(',').trim();
        }
      }
    } catch (_) {}
    return '${lat.toStringAsFixed(4)}, ${lng.toStringAsFixed(4)}';
  }

  static Future<String> ensureGoogleMapsKey() async {
    if (googleMapsApiKey.isNotEmpty) return googleMapsApiKey;
    try {
      final prefs = await SharedPreferences.getInstance();
      final saved = prefs.getString('google_maps_api_key')?.trim() ?? '';
      if (saved.isNotEmpty) {
        googleMapsApiKey = saved;
        return googleMapsApiKey;
      }
    } catch (_) {}

    for (final url in ['$baseUrl/api/config', if (baseUrl != defaultBaseUrl) '$defaultBaseUrl/api/config']) {
      try {
        final res = await http
            .get(Uri.parse(url), headers: authHeaders)
            .timeout(const Duration(seconds: 6));
        if (res.statusCode == 200) {
          final data = json.decode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
          final k = data['google_maps_api_key']?.toString().trim() ?? '';
          if (k.isNotEmpty && k != 'YOUR_GOOGLE_MAPS_API_KEY') {
            googleMapsApiKey = k;
            try {
              final prefs = await SharedPreferences.getInstance();
              await prefs.setString('google_maps_api_key', k);
            } catch (_) {}
            return googleMapsApiKey;
          }
        }
      } catch (_) {}
    }
    return googleMapsApiKey;
  }

  static Future<List<Map<String, dynamic>>> _directGooglePlacesAutocomplete(String query, String key) async {
    if (key.isEmpty || kIsWeb) return [];
    try {
      final uri = Uri.https('maps.googleapis.com', '/maps/api/place/autocomplete/json', {
        'input': query,
        'components': 'country:in',
        'location': '12.9716,77.5946',
        'radius': '50000',
        'strictbounds': 'true',
        'key': key,
      });
      final res = await http.get(uri).timeout(const Duration(seconds: 4));
      if (res.statusCode == 200) {
        final data = json.decode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
        if (data['status'] == 'OK') {
          final preds = data['predictions'] as List<dynamic>? ?? [];
          return preds.whereType<Map<String, dynamic>>().map((p) {
            final fmt = p['structured_formatting'] as Map<String, dynamic>?;
            return {
              'placeId': p['place_id']?.toString() ?? '',
              'mainText': fmt?['main_text']?.toString() ?? p['description']?.toString() ?? query,
              'secondaryText': fmt?['secondary_text']?.toString() ?? 'Bengaluru',
              'fullText': p['description']?.toString() ?? '',
              'source': 'google_places',
            };
          }).toList();
        }
      }
    } catch (e) {
      debugPrint('[ApiService] Direct Google Places error: $e');
    }
    return [];
  }

  static Future<List<Map<String, dynamic>>> _directPhotonAutocomplete(String query) async {
    try {
      final uri = Uri.https('photon.komoot.io', '/api/', {
        'q': '$query Bengaluru',
        'lat': '12.9716',
        'lon': '77.5946',
        'limit': '6',
      });
      final res = await http
          .get(uri, headers: {'User-Agent': 'BengaluruGoApp/1.0'})
          .timeout(const Duration(seconds: 4));
      if (res.statusCode == 200) {
        final data = json.decode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
        final feats = data['features'] as List<dynamic>? ?? [];
        final out = <Map<String, dynamic>>[];
        for (int i = 0; i < feats.length; i++) {
          final f = feats[i];
          if (f is! Map<String, dynamic>) continue;
          final props = f['properties'] as Map<String, dynamic>? ?? {};
          final geom = f['geometry'] as Map<String, dynamic>? ?? {};
          final coords = geom['coordinates'] as List<dynamic>?;
          if (coords == null || coords.length < 2) continue;
          final name = (props['name'] ?? props['street'] ?? query).toString();
          final area = [
            props['street'],
            props['district'],
            props['city'] ?? 'Bengaluru',
          ].where((e) => e != null && e.toString().trim().isNotEmpty).join(', ');
          out.add({
            'placeId': 'free_photon_${props['osm_id'] ?? i}',
            'mainText': name,
            'secondaryText': area.isEmpty ? 'Bengaluru' : area,
            'fullText': '$name, $area',
            'lat': (coords[1] as num).toDouble(),
            'lng': (coords[0] as num).toDouble(),
            'source': 'photon_osm',
          });
        }
        return out;
      }
    } catch (_) {}
    return [];
  }

  static Future<Map<String, dynamic>?> placesAutocomplete(String query) async {
    final trimmed = query.trim();
    if (trimmed.isEmpty) return {'suggestions': [], 'source': 'empty'};

    final key = await ensureGoogleMapsKey();

    // Run direct Google Places + backend autocomplete concurrently with short timeouts so typing feels instant
    final backendFuture = http
        .get(
          Uri.parse('$baseUrl/api/places/autocomplete?query=${Uri.encodeComponent(trimmed)}'),
          headers: authHeaders,
        )
        .timeout(const Duration(seconds: 6))
        .then<Map<String, dynamic>?>((res) {
          if (res.statusCode == 200) {
            return json.decode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
          }
          return null;
        })
        .catchError((_) => null);

    final googleFuture = key.isNotEmpty
        ? _directGooglePlacesAutocomplete(trimmed, key)
        : Future.value(<Map<String, dynamic>>[]);

    final results = await Future.wait([googleFuture, backendFuture]);
    final googleDirect = results[0] as List<Map<String, dynamic>>;
    final backendRes = results[1] as Map<String, dynamic>?;
    final backendList = (backendRes?['suggestions'] as List<dynamic>? ?? [])
        .whereType<Map<String, dynamic>>()
        .toList();

    final transitItems = <Map<String, dynamic>>[];
    final placeItems = <Map<String, dynamic>>[];
    final seenNames = <String>{};

    // Keep top 3 transit stops from backend
    for (final item in backendList) {
      final pid = item['placeId']?.toString() ?? '';
      final mainT = item['mainText']?.toString() ?? '';
      if (mainT.isEmpty) continue;
      if (pid.startsWith('stop_') && transitItems.length < 3) {
        final norm = mainT.toLowerCase();
        if (seenNames.add(norm)) {
          transitItems.add({...item, 'source': 'transit'});
        }
      }
    }

    // Prefer direct Google Places predictions (fast, reliable even if backend cold-starts)
    for (final g in googleDirect) {
      final mainT = g['mainText']?.toString() ?? '';
      if (mainT.isEmpty) continue;
      final norm = '${mainT.toLowerCase()}|${(g['secondaryText'] ?? '').toString().toLowerCase()}';
      if (seenNames.add(norm)) {
        placeItems.add(g);
      }
    }

    // Merge any additional Google/OSM places from backend
    for (final item in backendList) {
      final pid = item['placeId']?.toString() ?? '';
      if (pid.startsWith('stop_')) continue;
      final mainT = item['mainText']?.toString() ?? '';
      if (mainT.isEmpty) continue;
      final norm = '${mainT.toLowerCase()}|${(item['secondaryText'] ?? '').toString().toLowerCase()}';
      if (seenNames.add(norm)) {
        placeItems.add({
          ...item,
          'source': item['source'] ?? (pid.startsWith('free_') ? 'osm' : 'google_places'),
        });
      }
    }

    // Direct Photon fallback on-device if neither Google Places nor backend gave general place results
    if (placeItems.isEmpty) {
      final photon = await _directPhotonAutocomplete(trimmed);
      for (final p in photon) {
        final mainT = p['mainText']?.toString() ?? '';
        if (mainT.isNotEmpty && seenNames.add(mainT.toLowerCase())) {
          placeItems.add(p);
        }
      }
    }

    final merged = [...transitItems.take(3), ...placeItems.take(7)];
    return {
      'suggestions': merged,
      'source': googleDirect.isNotEmpty ? 'google_places' : (backendRes?['source'] ?? 'photon_osm'),
    };
  }

  static Future<Map<String, dynamic>?> placesDetails(String placeId) async {
    final key = await ensureGoogleMapsKey();
    if (key.isNotEmpty && !placeId.startsWith('free_') && !placeId.startsWith('stop_') && !kIsWeb) {
      try {
        final uri = Uri.https('maps.googleapis.com', '/maps/api/place/details/json', {
          'place_id': placeId,
          'fields': 'place_id,name,formatted_address,geometry',
          'key': key,
        });
        final res = await http.get(uri).timeout(const Duration(seconds: 5));
        if (res.statusCode == 200) {
          final data = json.decode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
          if (data['status'] == 'OK' && data['result'] is Map<String, dynamic>) {
            final r = data['result'] as Map<String, dynamic>;
            final loc = (r['geometry'] as Map<String, dynamic>?)?['location'] as Map<String, dynamic>?;
            if (loc != null) {
              return {
                'details': {
                  'placeId': r['place_id'],
                  'name': r['name'] ?? '',
                  'formattedAddress': r['formatted_address'] ?? '',
                  'lat': loc['lat'],
                  'lng': loc['lng'],
                },
                'source': 'google_places',
              };
            }
          }
        }
      } catch (e) {
        debugPrint('[ApiService] Direct Place Details error: $e');
      }
    }
    return _get('/api/places/details?placeId=${Uri.encodeComponent(placeId)}');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // CONFIG  (/api/config/*)
  // ═══════════════════════════════════════════════════════════════════════════

  static Future<Map<String, dynamic>?> fetchConfig() async =>
      _get('/api/config');

  static Future<String?> fetchGoogleMapsKey() async {
    final res = await _get('/api/config/google-maps-key');
    return res?['key'] as String?;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // USER DASHBOARD  (/api/user/*)
  // ═══════════════════════════════════════════════════════════════════════════

  static Future<Map<String, dynamic>?> fetchDashboard() async =>
      _getAuth('/api/user/dashboard');

  // journeys
  static Future<bool> saveJourney({
    required String fromStop,
    required String toStop,
    required String mode,
    required int cost,
    required int duration,
    required double distance,
    bool isSaved = false,
    String? customName,
  }) async {
    final now = DateTime.now();
    final today = '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
    final res = await _postAuth('/api/user/journey', {
      'from_stop': fromStop,
      'to_stop': toStop,
      'mode': mode,
      'cost': cost,
      'duration': duration,
      'distance': distance,
      'date': today,
      'is_saved': isSaved,
      'custom_name': customName,
    });
    return res != null;
  }

  static Future<bool> completeJourneyGps({
    required String fromStop,
    required String toStop,
    required String mode,
    required int cost,
    required int duration,
    required double distance,
    required double srcLat,
    required double srcLng,
    required double dstLat,
    required double dstLng,
    required double gpsStartLat,
    required double gpsStartLng,
    required double gpsEndLat,
    required double gpsEndLng,
    double gpsTraveledKm = 0.0,
  }) async {
    final now = DateTime.now();
    final today = '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
    final res = await _postAuth('/api/user/journey/complete-gps', {
      'from_stop': fromStop,
      'to_stop': toStop,
      'mode': mode,
      'cost': cost,
      'duration': duration,
      'distance': distance,
      'date': today,
      'src_lat': srcLat,
      'src_lng': srcLng,
      'dst_lat': dstLat,
      'dst_lng': dstLng,
      'gps_start_lat': gpsStartLat,
      'gps_start_lng': gpsStartLng,
      'gps_end_lat': gpsEndLat,
      'gps_end_lng': gpsEndLng,
      'gps_traveled_km': gpsTraveledKm,
    });
    return res != null;
  }

  static Future<bool> deleteJourney(int journeyId) async =>
      _deleteAuth('/api/user/journey/$journeyId');

  // vehicles
  static Future<List<dynamic>?> fetchVehicles() async {
    try {
      final res = await http
          .get(Uri.parse('$baseUrl/api/user/vehicles'), headers: authHeaders)
          .timeout(const Duration(seconds: 10));
      if (res.statusCode == 200) {
        return json.decode(res.body) as List<dynamic>;
      }
    } catch (_) {}
    return null;
  }

  static Future<bool> addVehicle(String name, String fuelType, double efficiency) async {
    final res = await _postAuth('/api/user/vehicles', {
      'name': name,
      'fuel_type': fuelType,
      'efficiency': efficiency,
    });
    return res != null;
  }

  static Future<bool> deleteVehicle(int id) async =>
      _deleteAuth('/api/user/vehicles/$id');

  // documents (Cloud DB Vault synced across Web & Mobile App)
  static Future<List<dynamic>?> fetchDocuments() async {
    try {
      final res = await http
          .get(Uri.parse('$baseUrl/api/user/documents'), headers: authHeaders)
          .timeout(const Duration(seconds: 10));
      if (res.statusCode == 200) {
        return json.decode(res.body) as List<dynamic>;
      }
    } catch (_) {}
    return null;
  }

  static Future<Map<String, dynamic>?> fetchDocumentQuota() async =>
      _getAuth('/api/user/documents/quota');

  static Future<bool> addDocument(String docType, String docNumber, String expiryDate, {List<int>? bytes, String? filename}) async {
    try {
      final req = http.MultipartRequest('POST', Uri.parse('$baseUrl/api/user/documents'));
      req.headers.addAll(authHeaders);
      req.fields['doc_type'] = docType;
      req.fields['doc_number'] = docNumber;
      req.fields['expiry_date'] = expiryDate;

      final fileBytes = bytes ?? [65, 66, 67, 68];
      final fname = filename ?? '${docType.replaceAll(RegExp(r'\s+'), '_')}.pdf';
      req.files.add(http.MultipartFile.fromBytes('file', fileBytes, filename: fname));

      final streamedRes = await req.send().timeout(const Duration(seconds: 12));
      final res = await http.Response.fromStream(streamedRes);
      return res.statusCode == 200;
    } catch (_) {
      return false;
    }
  }

  static Future<bool> deleteDocument(int docId) async =>
      _deleteAuth('/api/user/documents/$docId');

  // ═══════════════════════════════════════════════════════════════════════════
  // HEALTH CHECK & AUTO FAILOVER
  // ═══════════════════════════════════════════════════════════════════════════

  static final List<String> candidateUrls = [
    'https://personalized-travel-guide-api.onrender.com',
    'https://unified-comparison-and-personalized.onrender.com',
    'http://localhost:8000',
    'http://127.0.0.1:8000',
    'http://10.0.2.2:8000',
    'http://192.168.1.4:8000',
  ];

  static Future<bool> _quickPing(String targetUrl) async {
    final cleanUrl = sanitizeUrl(targetUrl);
    final isRemote = cleanUrl.startsWith('https://') ||
        (!cleanUrl.contains('localhost') &&
            !cleanUrl.contains('127.0.0.1') &&
            !cleanUrl.contains('192.168.') &&
            !cleanUrl.contains('10.0.2.2'));
    final timeoutDuration = isRemote
        ? const Duration(seconds: 15)
        : const Duration(milliseconds: 2000);

    try {
      final res = await http.get(
        Uri.parse('$cleanUrl/healthz'),
        headers: authHeaders,
      ).timeout(timeoutDuration);
      if (res.statusCode == 200) return true;
    } catch (e) {
      debugPrint("Healthz ping failed for $cleanUrl: $e");
    }

    try {
      final res = await http.get(
        Uri.parse('$cleanUrl/api/cab/providers'),
        headers: authHeaders,
      ).timeout(timeoutDuration);
      return res.statusCode == 200;
    } catch (e) {
      debugPrint("Fallback providers ping failed for $cleanUrl: $e");
      return false;
    }
  }

  static Future<bool> testConnection([String? targetUrl]) async {
    return await _quickPing(targetUrl ?? baseUrl);
  }

  static Future<bool> checkHealth() async {
    // 1. Fast check current baseUrl
    if (await _quickPing(baseUrl)) return true;

    // 2. Parallel check all candidate URLs for instant auto-discovery
    final candidatesToTest = candidateUrls.where((c) => c != baseUrl).toList();
    final futures = candidatesToTest.map((c) async {
      final ok = await _quickPing(c);
      return ok ? c : null;
    });

    final results = await Future.wait(futures);
    for (final winner in results) {
      if (winner != null) {
        await setBaseUrl(winner);
        debugPrint("ApiService auto-connected to active baseUrl: $baseUrl");
        return true;
      }
    }
    return false;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // EXPLORE BENGALURU & ONLINE EVENTS AGENT (/api/explore/*)
  // ═══════════════════════════════════════════════════════════════════════════

  static Future<Map<String, dynamic>?> fetchExploreDiscover({
    String category = 'for_you',
    double? lat,
    double? lng,
    bool refresh = false,
  }) async {
    final qs = <String>[
      'category=${Uri.encodeComponent(category)}',
      if (lat != null) 'lat=$lat',
      if (lng != null) 'lng=$lng',
      if (refresh) 'refresh=true',
    ].join('&');
    return await _get('/api/explore/discover?$qs');
  }

  static Future<Map<String, dynamic>?> refreshExploreAgent() async {
    return await _post('/api/explore/agent/refresh', {});
  }
}
