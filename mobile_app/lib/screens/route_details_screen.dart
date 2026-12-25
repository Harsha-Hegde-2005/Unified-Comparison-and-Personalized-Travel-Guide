import '../utils/voice_navigation_engine.dart';
import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart' as fm;
import 'package:latlong2/latlong.dart' as ll;
import '../services/api_service.dart';
import '../theme.dart';
import '../utils/geolocation_helper.dart';
import '../widgets/linear_route_map.dart';
import '../widgets/travel_guide.dart';
import '../widgets/google_map_view.dart';
import '../widgets/app_settings_modal.dart';

class RouteDetailsScreen extends StatefulWidget {
  final String source;
  final String destination;
  final Map<String, dynamic> option;
  final ll.LatLng? srcCoord;
  final ll.LatLng? dstCoord;

  const RouteDetailsScreen({
    super.key,
    required this.source,
    required this.destination,
    required this.option,
    this.srcCoord,
    this.dstCoord,
  });

  @override
  State<RouteDetailsScreen> createState() => _RouteDetailsScreenState();
}

class _RouteDetailsScreenState extends State<RouteDetailsScreen> {
  final fm.MapController _mapController = fm.MapController();
  List<ll.LatLng> _routePoints = [];
  List<Map<String, dynamic>> _segmentPolylines = [];

  int _activeSegmentIndex = 0;
  bool _isLiveNavigating = false;
  Timer? _navTimer;
  StreamSubscription<ll.LatLng>? _gpsSubscription;
  double _liveProgress = 0.0;
  ll.LatLng? _liveGpsPoint;
  ll.LatLng? _verifiedGpsStartPoint;
  bool _gpsCompletionSent = false;
  double _traveledGpsKm = 0.0;
  ll.LatLng? _prevRawGpsPoint;
  VoiceNavigationEngine? _voiceEngine;
  List<Map<String, dynamic>> _liveBuses = [];
  Map<String, dynamic>? _nearestLiveBus;
  Timer? _liveBusTimer;
  List<Map<String, dynamic>> _roadTurnSteps = [];
  int _activeTurnStepIndex = 0;
  double _distanceToTurnMeters = 150.0;
  String _currentTurnInstruction = 'Head along route';
  String _currentTurnType = 'depart';
  String _currentTurnModifier = '';

  static const Map<String, ll.LatLng> _knownCoords = {
    'majestic': ll.LatLng(12.9767, 77.5713),
    'indiranagar': ll.LatLng(12.9784, 77.6408),
    'whitefield': ll.LatLng(12.9698, 77.7500),
    'electronic city': ll.LatLng(12.8452, 77.6602),
    'silk board': ll.LatLng(12.9174, 77.6238),
    'mg road': ll.LatLng(12.9756, 77.6066),
    'hebbal': ll.LatLng(13.0358, 77.5970),
    'banashankari': ll.LatLng(12.9255, 77.5739),
    'yeshwantpur': ll.LatLng(13.0238, 77.5529),
    'koramangala': ll.LatLng(12.9352, 77.6245),
    'marathahalli': ll.LatLng(12.9591, 77.6974),
    'btm layout': ll.LatLng(12.9166, 77.6101),
    'jayanagar': ll.LatLng(12.9308, 77.5838),
    'kempegowda bus station': ll.LatLng(12.9767, 77.5713),
    'airport': ll.LatLng(13.1986, 77.7066),
  };

  @override
  void initState() {
    super.initState();
    _fetchRouteCoords();
    final lt = widget.option['live_tracking'];
    if (lt is Map<String, dynamic>) {
      _liveBuses = (lt['live_buses'] as List<dynamic>?)?.whereType<Map<String, dynamic>>().toList() ?? [];
      _nearestLiveBus = lt['nearest_approaching_bus'] as Map<String, dynamic>?;
    }
    if ((widget.option['mode']?.toString() ?? '') == 'bmtc') {
      _startLiveBusPolling();
    }
  }

  void _startLiveBusPolling() {
    final rawRoute = (widget.option['route'] ?? widget.option['bus_number'] ?? '').toString();
    if (rawRoute.isEmpty) return;
    final cleanRoute = rawRoute.split('/').first.trim();
    _liveBusTimer?.cancel();
    _liveBusTimer = Timer.periodic(const Duration(seconds: 15), (_) async {
      final res = await ApiService.fetchLiveBusRoute(
        cleanRoute,
        boardStop: widget.source,
        alightStop: widget.destination,
      );
      if (!mounted || res == null) return;
      final buses = (res['buses'] as List<dynamic>?)?.whereType<Map<String, dynamic>>().toList() ?? [];
      setState(() {
        if (buses.isNotEmpty) _liveBuses = buses;
        if (res['recommended_bus'] is Map<String, dynamic>) {
          _nearestLiveBus = res['recommended_bus'] as Map<String, dynamic>;
        }
      });
    });
  }

  @override
  void dispose() {
    _liveBusTimer?.cancel();
    _navTimer?.cancel();
    _gpsSubscription?.cancel();
    super.dispose();
  }

  ll.LatLng? _lookupKnownCoord(String name) {
    final n = name.trim().toLowerCase();
    for (final entry in _knownCoords.entries) {
      if (n.contains(entry.key) || entry.key.contains(n)) {
        return entry.value;
      }
    }
    return null;
  }

  Future<void> _fetchRouteCoords() async {
    final List<String> stops = [];
    final opt = widget.option;
    final optMode = opt['mode']?.toString() ?? 'bmtc';

    if (opt['segments'] is List) {
      for (final seg in opt['segments']) {
        if (seg is Map<String, dynamic>) {
          if (seg['from'] != null) stops.add(seg['from'].toString());
          if (seg['to'] != null) stops.add(seg['to'].toString());
          if (seg['stops'] is List) {
            for (final s in seg['stops']) {
              stops.add(s.toString());
            }
          }
        }
      }
    }

    final cleanSrc = widget.source.replaceAll(RegExp(r'\s*\([^)]*\)'), '').trim();
    final cleanDst = widget.destination.replaceAll(RegExp(r'\s*\([^)]*\)'), '').trim();

    final busNo = opt['bus_number']?.toString() ?? opt['route']?.toString();
    if (optMode == 'bmtc' && busNo != null && busNo.isNotEmpty) {
      try {
        final rDetails = await ApiService.fetchRouteDetails(busNo);
        if (rDetails != null && rDetails['stops'] is List) {
          final bStops = (rDetails['stops'] as List).map((e) => e.toString()).toList();
          if (bStops.isNotEmpty) {
            int sIdx = -1, dIdx = -1;
            for (int i = 0; i < bStops.length; i++) {
              final st = bStops[i].toLowerCase();
              if (sIdx == -1 && (st.contains(cleanSrc.toLowerCase()) || cleanSrc.toLowerCase().contains(st))) {
                sIdx = i;
              }
              if (dIdx == -1 && (st.contains(cleanDst.toLowerCase()) || cleanDst.toLowerCase().contains(st))) {
                dIdx = i;
              }
            }
            if (sIdx != -1 && dIdx != -1 && sIdx < dIdx) {
              stops.addAll(bStops.sublist(sIdx, dIdx + 1));
            } else {
              stops.addAll(bStops);
            }
          }
        }
      } catch (_) {}
    }

    stops.insert(0, cleanSrc);
    stops.add(cleanDst);

    final uniqueStops = stops.toSet().toList();
    final res = await ApiService.fetchStopCoords(uniqueStops);
    final coords = res?['coordinates'] as Map<String, dynamic>? ?? {};

    final List<ll.LatLng> points = [];

    if (widget.srcCoord != null) {
      points.add(widget.srcCoord!);
    }

    for (final s in uniqueStops) {
      if (coords.containsKey(s)) {
        final c = coords[s] as Map<String, dynamic>;
        final lat = (c['lat'] as num?)?.toDouble();
        final lng = (c['lng'] as num?)?.toDouble();
        if (lat != null && lng != null) {
          points.add(ll.LatLng(lat, lng));
        }
      } else {
        final fallback = _lookupKnownCoord(s);
        if (fallback != null) points.add(fallback);
      }
    }

    if (widget.dstCoord != null) {
      points.add(widget.dstCoord!);
    }

    if (points.isEmpty) {
      final sFall = widget.srcCoord ?? _lookupKnownCoord(cleanSrc) ?? const ll.LatLng(12.9767, 77.5713);
      final dFall = widget.dstCoord ?? _lookupKnownCoord(cleanDst) ?? const ll.LatLng(12.9784, 77.6408);
      points.addAll([sFall, dFall]);
    }

    final List<Map<String, dynamic>> segPolylines = [];
    if (opt['segments'] is List) {
      final segs = opt['segments'] as List<dynamic>;
      for (final seg in segs) {
        if (seg is Map<String, dynamic>) {
          final segType = seg['type']?.toString() ?? '';
          final routeName = seg['route']?.toString() ?? '';
          final segProfile = seg['routing_profile']?.toString() ?? opt['routing_profile']?.toString() ?? '';
          final isBikeVtype = (opt['vtype']?.toString().toLowerCase() == 'bike') || segProfile == 'two_wheeler';
          final isWalk = segType == 'walk' || routeName.toLowerCase().contains('walk');
          final isMetro = segType == 'metro' || routeName.toLowerCase().contains('line');

          Color segColor = AppTheme.getModeColor(optMode);
          if (isMetro) {
            final r = routeName.toLowerCase();
            if (r.contains('green')) {
              segColor = const Color(0xFF22C55E); 
            } else if (r.contains('purple')) {
              segColor = const Color(0xFF8B5CF6); 
            } else if (r.contains('yellow')) {
              segColor = const Color(0xFFEAB308); 
            } else if (r.contains('pink')) {
              segColor = const Color(0xFFEC4899); 
            } else {
              segColor = const Color(0xFF8B5CF6);
            }
          } else if (isWalk) {
            segColor = const Color(0xFF6B7A99);
          }

          final List<ll.LatLng> segPts = [];
          final segStops = (seg['stops'] as List<dynamic>?) ?? [];
          for (final s in segStops) {
            final sStr = s.toString();
            if (coords.containsKey(sStr)) {
              final c = coords[sStr] as Map<String, dynamic>;
              final lat = (c['lat'] as num?)?.toDouble();
              final lng = (c['lng'] as num?)?.toDouble();
              if (lat != null && lng != null) {
                segPts.add(ll.LatLng(lat, lng));
              }
            } else {
              final fallback = _lookupKnownCoord(sStr);
              if (fallback != null) segPts.add(fallback);
            }
          }

          // Fallback for personal vehicle & cab where intermediate stops array is empty
          if (segPts.isEmpty && (optMode == 'car' || optMode == 'two_wheeler' || segType == 'car' || optMode == 'cab')) {
            if (widget.srcCoord != null) segPts.add(widget.srcCoord!);
            if (widget.dstCoord != null && widget.dstCoord != widget.srcCoord) segPts.add(widget.dstCoord!);
          }

          if (segPts.length >= 2) {
            List<ll.LatLng> finalPts = segPts;
            if (!isMetro) {
              final profile = isWalk ? 'foot' : (isBikeVtype ? 'two_wheeler' : 'driving');
              final roadPts = await ApiService.fetchRoadPolyline(segPts, profile: profile);
              if (roadPts.isNotEmpty) finalPts = roadPts;
            }
            segPolylines.add({
              'points': finalPts,
              'color': segColor,
              'isWalk': isWalk,
              'isMetro': isMetro,
              'routeName': routeName,
            });
          }
        }
      }
    }

    if ((optMode == 'car' || optMode == 'two_wheeler' || optMode == 'bicycle' || optMode == 'walk') && points.length >= 2) {
      final vtypeLower = (widget.option['vtype'] ?? opt['vtype'] ?? '').toString().toLowerCase();
      final rProf = (widget.option['routing_profile'] ?? opt['routing_profile'] ?? '').toString().toLowerCase();
      final isTwoW = optMode == 'two_wheeler' || vtypeLower == 'bike' || rProf == 'two_wheeler';
      final profile = (optMode == 'walk' || optMode == 'bicycle')
          ? 'foot'
          : (isTwoW ? 'two_wheeler' : 'driving');
      final rich = await ApiService.fetchRouteWithSteps(
        points.first.latitude,
        points.first.longitude,
        points.last.latitude,
        points.last.longitude,
        profile: profile,
      );
      if (rich != null && mounted) {
        final richPts = (rich['points'] as List<dynamic>?)?.cast<ll.LatLng>() ?? points;
        final richSteps = (rich['steps'] as List<dynamic>?)?.whereType<Map<String, dynamic>>().toList() ?? [];
        if (segPolylines.isEmpty) {
          segPolylines.add({
            'points': richPts.isNotEmpty ? richPts : points,
            'color': AppTheme.getModeColor(optMode),
            'isWalk': optMode == 'walk',
            'isMetro': false,
            'routeName': '${AppTheme.getModeLabel(optMode)} (${widget.option['vehicle'] ?? "Direct"})',
          });
        }
        setState(() {
          _roadTurnSteps = richSteps;
          if (richSteps.isNotEmpty) {
            _currentTurnInstruction = richSteps.first['instruction']?.toString() ?? 'Head along route';
            _currentTurnType = richSteps.first['type']?.toString() ?? 'depart';
            _currentTurnModifier = richSteps.first['modifier']?.toString() ?? '';
            _distanceToTurnMeters = (richSteps.first['distance_meters'] as num?)?.toDouble() ?? 150.0;
          }
        });
      }
    }

    if (mounted) {
      setState(() {
        _segmentPolylines = segPolylines;
        _routePoints = points;
      });

      final activePoints = _segmentPolylines.isNotEmpty
          ? _segmentPolylines.expand((s) => (s['points'] as List<ll.LatLng>)).toList()
          : _routePoints;

      if (activePoints.length >= 2) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          try {
            final bounds = fm.LatLngBounds.fromPoints(activePoints);
            _mapController.fitCamera(
              fm.CameraFit.bounds(bounds: bounds, padding: const EdgeInsets.all(40)),
            );
          } catch (_) {}
        });
      }
    }
  }

  void _toggleLiveNav() {
    if (_isLiveNavigating) {
      _navTimer?.cancel();
      _gpsSubscription?.cancel();
      setState(() {
        _isLiveNavigating = false;
        _liveProgress = 0.0;
        _liveGpsPoint = null;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('⏹ Live GPS Navigation stopped')),
      );
    } else {
      final navMode = widget.option['mode'] == 'car'
          ? VoiceNavMode.personalVehicle
          : (widget.option['mode'] == 'walk' ? VoiceNavMode.walking : VoiceNavMode.bus);
      _voiceEngine = VoiceNavigationEngine(
        mode: navMode,
        destinationName: widget.option['destination']?.toString() ?? 'Destination',
      );
      _voiceEngine!.resetState();

      setState(() {
        _isLiveNavigating = true;
        _liveProgress = 0.0;
        _verifiedGpsStartPoint = null;
        _gpsCompletionSent = false;
        _traveledGpsKm = 0.0;
        _prevRawGpsPoint = null;
        _liveGpsPoint = widget.srcCoord ?? (_routePoints.isNotEmpty ? _routePoints.first : null);
      });

      _gpsSubscription = GeolocationHelper.watchPositionStream().listen((pos) {
        if (!mounted) return;
        _updateRealGpsPosition(pos);
      });
    }
  }

  void _updateRealGpsPosition(ll.LatLng pos) {
    if (_routePoints.isEmpty) return;

    final start = _routePoints.first;
    final end = _routePoints.last;
    final totalDistance = const ll.Distance().as(ll.LengthUnit.Meter, start, end);
    final userDistance = const ll.Distance().as(ll.LengthUnit.Meter, start, pos);
    final distToEnd = const ll.Distance().as(ll.LengthUnit.Meter, pos, end);

    if (_prevRawGpsPoint != null) {
      final stepM = const ll.Distance().as(ll.LengthUnit.Meter, _prevRawGpsPoint!, pos);
      if (stepM >= 2.0 && stepM < 500.0) {
        _traveledGpsKm += stepM / 1000.0;
      }
    }
    _prevRawGpsPoint = pos;

    if (_verifiedGpsStartPoint == null && userDistance <= 650.0) {
      _verifiedGpsStartPoint = pos;
    }

    if (_verifiedGpsStartPoint != null && !_gpsCompletionSent && distToEnd <= 350.0) {
      final dispMeters = const ll.Distance().as(ll.LengthUnit.Meter, _verifiedGpsStartPoint!, pos);
      if (totalDistance <= 120.0 || dispMeters >= 50.0 || _traveledGpsKm >= 0.05) {
        _gpsCompletionSent = true;
        final modeStr = (widget.option['mode'] ?? 'bmtc').toString();
        final fareVal = (widget.option['cost'] as num?)?.toInt() ?? 0;
        final durVal = (widget.option['time'] as num?)?.toInt() ?? 0;
        final distKm = (widget.option['distance'] as num?)?.toDouble() ?? (totalDistance / 1000.0);
        final srcLabel = (widget.option['source'] ?? 'Origin').toString();
        final dstLabel = (widget.option['destination'] ?? 'Destination').toString();
        ApiService.completeJourneyGps(
          fromStop: srcLabel,
          toStop: dstLabel,
          mode: modeStr,
          cost: fareVal,
          duration: durVal,
          distance: distKm,
          srcLat: start.latitude,
          srcLng: start.longitude,
          dstLat: end.latitude,
          dstLng: end.longitude,
          gpsStartLat: _verifiedGpsStartPoint!.latitude,
          gpsStartLng: _verifiedGpsStartPoint!.longitude,
          gpsEndLat: pos.latitude,
          gpsEndLng: pos.longitude,
          gpsTraveledKm: _traveledGpsKm,
        ).then((ok) {
          if (ok && mounted) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text('🎉 GPS Completed ($modeStr · ₹$fareVal) — Dashboard & Calendar updated!'),
                backgroundColor: const Color(0xFF10B981),
              ),
            );
          }
        });
      }
    }

    double prog = 0.0;
    if (totalDistance > 0) {
      prog = ((userDistance / totalDistance) * 100.0).clamp(0.0, 100.0);
    }

    final guide = widget.option['guide'] as List<dynamic>?;
    int stepIdx = _activeSegmentIndex;
    if (guide != null && guide.isNotEmpty) {
      stepIdx = ((prog / 100.0) * guide.length).floor().clamp(0, guide.length - 1);
    }

    // Compute real GMaps-style turn countdown against OSRM maneuver intersections
    int turnIdx = _activeTurnStepIndex;
    double turnDistM = _distanceToTurnMeters;
    String turnInstr = _currentTurnInstruction;
    String turnType = _currentTurnType;
    String turnMod = _currentTurnModifier;

    if (_roadTurnSteps.isNotEmpty) {
      int best = _activeTurnStepIndex.clamp(0, _roadTurnSteps.length - 1);
      for (int i = best; i < _roadTurnSteps.length; i++) {
        final s = _roadTurnSteps[i];
        final sLat = (s['lat'] as num?)?.toDouble();
        final sLng = (s['lng'] as num?)?.toDouble();
        if (sLat != null && sLng != null) {
          final dM = const ll.Distance().as(ll.LengthUnit.Meter, pos, ll.LatLng(sLat, sLng));
          if (dM <= 25.0 && i < _roadTurnSteps.length - 1) {
            best = i + 1;
            continue;
          }
          best = i;
          turnDistM = dM;
          break;
        }
      }
      if (_roadTurnSteps[best]['lat'] == null) {
        best = ((prog / 100.0) * _roadTurnSteps.length).floor().clamp(0, _roadTurnSteps.length - 1);
        final span = totalDistance / _roadTurnSteps.length;
        turnDistM = ((1.0 - (((prog / 100.0) * _roadTurnSteps.length) - best)).clamp(0.0, 1.0)) * span;
      }
      turnIdx = best;
      turnInstr = _roadTurnSteps[best]['instruction']?.toString() ?? turnInstr;
      turnType = _roadTurnSteps[best]['type']?.toString() ?? 'continue';
      turnMod = _roadTurnSteps[best]['modifier']?.toString() ?? '';
    }

    setState(() {
      _liveGpsPoint = pos;
      _liveProgress = prog;
      _activeSegmentIndex = stepIdx;
      _activeTurnStepIndex = turnIdx;
      _distanceToTurnMeters = turnDistM;
      _currentTurnInstruction = turnInstr;
      _currentTurnType = turnType;
      _currentTurnModifier = turnMod;
    });

    final mode = widget.option['mode']?.toString() ?? 'bmtc';
    if (_voiceEngine != null && (mode == 'car' || mode == 'two_wheeler' || mode == 'walk' || mode == 'bicycle')) {
      final remMeters = (1.0 - (prog / 100.0)) * totalDistance;
      final spokenInstr = _roadTurnSteps.isNotEmpty
          ? turnInstr
          : ((guide != null && stepIdx < guide.length) ? guide[stepIdx].toString() : 'Continue on route');

      _voiceEngine!.onRoadDistanceUpdated(
        distanceToManeuverMeters: turnDistM,
        maneuverInstruction: spokenInstr,
        stepIndex: turnIdx,
        totalRemainingMeters: remMeters,
      );
    }
  }

  IconData _turnArrow(String type, String mod) {
    final m = mod.toLowerCase();
    final t = type.toLowerCase();
    if (t == 'arrive') return Icons.flag_rounded;
    if (t == 'roundabout' || t == 'rotary') return Icons.roundabout_right_rounded;
    if (m.contains('slight right')) return Icons.turn_slight_right_rounded;
    if (m.contains('slight left')) return Icons.turn_slight_left_rounded;
    if (m.contains('right')) return Icons.turn_right_rounded;
    if (m.contains('left')) return Icons.turn_left_rounded;
    if (m.contains('uturn')) return Icons.u_turn_right_rounded;
    return Icons.straight_rounded;
  }

  String _formatCountdown(double meters) {
    if (meters <= 25) return 'NOW';
    if (meters <= 65) return '50 m';
    if (meters <= 120) return '100 m';
    if (meters <= 175) return '150 m';
    if (meters >= 1000) return '${(meters / 1000.0).toStringAsFixed(1)} km';
    return '${((meters / 10).round() * 10)} m';
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = AppTheme.getCard(isDark);
    final textColor = AppTheme.getText(isDark);
    final mutedColor = AppTheme.getMuted(isDark);

    final mode = widget.option['mode']?.toString() ?? 'bmtc';
    final modeColor = AppTheme.getModeColor(mode);
    final time = widget.option['time'] ?? 0;
    final cost = widget.option['cost'] ?? 0;
    final dist = widget.option['distance'] ?? 0.0;
    final guide = widget.option['guide'] as List<dynamic>?;
    final segments = widget.option['segments'] as List<dynamic>?;

    return Scaffold(
      appBar: AppBar(
        title: Text(
          '${AppTheme.getModeLabel(mode)} Route',
          style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
        ),
        actions: [
          IconButton(
            icon: Icon(
              _isLiveNavigating ? Icons.stop_circle_rounded : Icons.navigation_rounded,
              color: _isLiveNavigating ? AppTheme.red : AppTheme.green,
            ),
            tooltip: _isLiveNavigating ? 'Stop Navigation' : 'Start Live Navigation',
            onPressed: _toggleLiveNav,
          ),
          IconButton(
            icon: const Icon(Icons.settings_outlined),
            tooltip: 'App Settings',
            onPressed: () => showAppSettingsModal(context),
          ),
        ],
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Real GPS Navigation Action Button

            SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                style: ElevatedButton.styleFrom(
                  backgroundColor: _isLiveNavigating ? AppTheme.red : AppTheme.green,
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                  elevation: 4,
                ),
                onPressed: _toggleLiveNav,
                icon: Icon(
                  _isLiveNavigating ? Icons.pause_circle_filled_rounded : Icons.play_circle_fill_rounded,
                  size: 22,
                ),
                label: Text(
                  _isLiveNavigating
                      ? 'STOP LIVE GPS NAVIGATION'
                      : '🚀 START LIVE NAVIGATION (${_liveProgress.toStringAsFixed(0)}%)',
                  style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w900, letterSpacing: 0.3),
                ),
              ),
            ),
            const SizedBox(height: 14),

            if (_isLiveNavigating)
              Container(
                margin: const EdgeInsets.only(bottom: 14),
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    colors: [Color(0xFF10B981), Color(0xFF047857)],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  ),
                  borderRadius: BorderRadius.circular(16),
                  boxShadow: [
                    BoxShadow(
                      color: AppTheme.green.withValues(alpha: 0.35),
                      blurRadius: 10,
                      offset: const Offset(0, 4),
                    )
                  ],
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Row(
                          children: [
                            const Icon(Icons.navigation_rounded, color: Colors.white, size: 20),
                            const SizedBox(width: 8),
                            const Text(
                              'REAL-TIME GPS TRACKING',
                              style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 12),
                            ),
                          ],
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                          decoration: BoxDecoration(
                            color: Colors.white.withValues(alpha: 0.25),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Text(
                            '${_liveProgress.toStringAsFixed(0)}% Done',
                            style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w900, fontSize: 12),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(4),
                      child: LinearProgressIndicator(
                        value: (_liveProgress / 100.0).clamp(0.0, 1.0),
                        backgroundColor: Colors.white24,
                        color: Colors.white,
                        minHeight: 6,
                      ),
                    ),
                    const SizedBox(height: 10),
                    if (_roadTurnSteps.isNotEmpty || mode == 'car' || mode == 'two_wheeler' || mode == 'bicycle' || mode == 'walk') ...[
                      Container(
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: Colors.black.withValues(alpha: 0.22),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Row(
                          children: [
                            Icon(_turnArrow(_currentTurnType, _currentTurnModifier), color: Colors.white, size: 28),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    _distanceToTurnMeters <= 25
                                        ? 'TURN NOW'
                                        : 'IN ${_formatCountdown(_distanceToTurnMeters).toUpperCase()}',
                                    style: const TextStyle(color: Color(0xFF6EE7B7), fontSize: 10.5, fontWeight: FontWeight.w900),
                                  ),
                                  Text(
                                    _currentTurnInstruction,
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(color: Colors.white, fontSize: 13, fontWeight: FontWeight.w900),
                                  ),
                                ],
                              ),
                            ),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                              decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(8)),
                              child: Text(
                                _formatCountdown(_distanceToTurnMeters),
                                style: const TextStyle(color: Color(0xFF047857), fontSize: 11, fontWeight: FontWeight.w900),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ] else
                      Text(
                        'Current Step (${_activeSegmentIndex + 1}/${guide?.length ?? 1}): ${guide != null && guide.length > _activeSegmentIndex ? (guide[_activeSegmentIndex]['text'] ?? '') : 'En route'}',
                        style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w600),
                      ),
                  ],
                ),
              ),

            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: cardBg,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppTheme.getBorder(isDark)),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '${widget.source} → ${widget.destination}',
                          style: TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: textColor),
                          overflow: TextOverflow.ellipsis,
                          maxLines: 1,
                        ),
                        const SizedBox(height: 4),
                        Text(
                          '⏱️ $time min  ·  ₹$cost  ·  🚶 ${dist}km',
                          style: TextStyle(fontSize: 12, color: mutedColor, fontWeight: FontWeight.w600),
                          overflow: TextOverflow.ellipsis,
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 8),
                  PillBadge(
                    text: AppTheme.getModeLabel(mode),
                    color: modeColor,
                    icon: AppTheme.getModeIcon(mode),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),

            GoogleMapView(
              points: _routePoints,
              segmentPolylines: _segmentPolylines,
              srcPoint: widget.srcCoord,
              dstPoint: widget.dstCoord,
              liveGpsPoint: _liveGpsPoint,
              liveGpsProgress: _isLiveNavigating ? _liveProgress : null,
              liveBuses: mode == 'bmtc' ? _liveBuses : const [],
              nearestLiveBus: mode == 'bmtc' ? _nearestLiveBus : null,
              routeColor: modeColor,
              height: 240,
            ),
            const SizedBox(height: 16),

            LinearRouteMap(
              segments: segments,
              activeMode: mode,
            ),
            const SizedBox(height: 16),

            // 6. Step-by-Step Travel Guide with NAVIGATE WALK buttons
            TravelGuide(
              guide: guide,
              color: modeColor,
              activeSegmentIndex: _activeSegmentIndex,
              onStepTapped: (idx) {
                setState(() => _activeSegmentIndex = idx);
              },
              srcCoord: widget.srcCoord,
              dstCoord: widget.dstCoord,
            ),
            const SizedBox(height: 20),
          ],
        ),
      ),
    );
  }
}
