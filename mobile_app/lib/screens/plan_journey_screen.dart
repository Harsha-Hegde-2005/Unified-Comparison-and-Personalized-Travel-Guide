import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart' as fm;
import 'package:latlong2/latlong.dart' as ll;
import '../services/api_service.dart';
import '../theme.dart';
import '../widgets/places_autocomplete_field.dart';
import '../widgets/google_map_view.dart';
import '../widgets/modals.dart';
import '../widgets/app_settings_modal.dart';
import '../utils/geolocation_helper.dart';
import 'package:geolocator/geolocator.dart';
import '../services/recent_searches_store.dart';
import 'journey_results_screen.dart';
import 'chat_screen.dart';
import '../widgets/travel_showcase_widgets.dart';

class PlanJourneyScreen extends StatefulWidget {
  final String? initialSource;
  final String? initialDestination;

  const PlanJourneyScreen({
    super.key,
    this.initialSource,
    this.initialDestination,
  });

  @override
  State<PlanJourneyScreen> createState() => _PlanJourneyScreenState();
}

class _PlanJourneyScreenState extends State<PlanJourneyScreen> {
  final _formKey = GlobalKey<FormState>();
  final _sourceController = TextEditingController();
  final _destController = TextEditingController();
  final _timeController = TextEditingController();

  String _preference = 'cost';
  int _passengers = 1;
  String? _selectedVehicle;
  List<dynamic> _userVehicles = [];

  bool _isLoading = false;
  bool _isFetchingLocation = false;
  Map<String, dynamic>? _results;
  List<dynamic> _recommendations = [];
  Map<String, dynamic>? _journeyMeta;
  Map<String, dynamic>? _trafficMeta;
  Map<String, dynamic>? _weatherMeta;
  String? _errorMessage;

  String? _selectedMode;
  Map<String, dynamic>? _selectedCabVehicle;
  Map<String, dynamic>? _selectedMultimodalOption;
  String? _selectedBusNo;

  int _plannerPreviewTab = 0; // 0: Live Map Preview, 1: Corridor Scenes

  // Map state
  final fm.MapController _mapController = fm.MapController();
  List<ll.LatLng> _mapPolylinePoints = [];
  List<Map<String, dynamic>> _mapSegmentPolylines = [];

  ll.LatLng? _srcCoord;
  ll.LatLng? _dstCoord;
  ll.LatLng? _liveUserGps;
  StreamSubscription<ll.LatLng>? _gpsSubscription;
  List<Map<String, dynamic>> _liveBuses = [];
  Map<String, dynamic>? _nearestLiveBus;
  Timer? _liveBusTimer;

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
    if (widget.initialSource != null) _sourceController.text = widget.initialSource!;
    if (widget.initialDestination != null) _destController.text = widget.initialDestination!;

    final now = DateTime.now();
    _timeController.text = "${now.hour.toString().padLeft(2, '0')}:${now.minute.toString().padLeft(2, '0')}";

    _loadUserVehicles();
    _startGpsStream();
    if (_sourceController.text.trim().isNotEmpty && _destController.text.trim().isNotEmpty) {
      _doSearch();
    }
  }

  void _startGpsStream() {
    _gpsSubscription?.cancel();
    _gpsSubscription = GeolocationHelper.watchPositionStream().listen((pos) {
      if (mounted) {
        setState(() {
          _liveUserGps = pos;
        });
      }
    });
  }

  void _startLiveBusPolling() {
    _liveBusTimer?.cancel();
    final routeNo = _selectedBusNo ?? _results?['bmtc']?['route']?.toString();
    if (routeNo == null || routeNo.isEmpty || _results?['bmtc']?['available'] != true) return;
    final cleanRoute = routeNo.split('/').first.trim();
    final segs = (_results?['bmtc']?['segments'] as List<dynamic>?) ?? const [];
    String boardStop = _sourceController.text.replaceAll(RegExp(r'\s*\([^)]*\)'), '').trim();
    String alightStop = _destController.text.replaceAll(RegExp(r'\s*\([^)]*\)'), '').trim();
    for (final s in segs) {
      if (s is Map<String, dynamic> && s['type'] == 'bmtc') {
        boardStop = s['from']?.toString() ?? boardStop;
        alightStop = s['to']?.toString() ?? alightStop;
        break;
      }
    }
    _liveBusTimer = Timer.periodic(const Duration(seconds: 15), (_) async {
      if (!mounted || _results?['bmtc']?['available'] != true) return;
      final res = await ApiService.fetchLiveBusRoute(
        cleanRoute,
        boardStop: boardStop,
        alightStop: alightStop,
      );
      if (!mounted || res == null) return;
      final buses = (res['buses'] as List<dynamic>?)?.whereType<Map<String, dynamic>>().toList() ?? [];
      final rec = res['recommended_bus'] as Map<String, dynamic>?;
      setState(() {
        if (buses.isNotEmpty) _liveBuses = buses;
        if (rec != null) _nearestLiveBus = rec;
        if (_results?['bmtc'] is Map<String, dynamic>) {
          final existingLt = (_results!['bmtc']['live_tracking'] as Map<String, dynamic>?) ?? <String, dynamic>{};
          _results!['bmtc']['live_tracking'] = {
            ...existingLt,
            'feed_age_sec': res['feed_age_sec'] ?? existingLt['feed_age_sec'],
            'nearest_approaching_bus': ?rec,
            if (buses.isNotEmpty) 'live_buses': buses,
          };
        }
      });
    });
  }

  @override
  void dispose() {
    _liveBusTimer?.cancel();
    _gpsSubscription?.cancel();
    _sourceController.dispose();
    _destController.dispose();
    _timeController.dispose();
    super.dispose();
  }

  Future<void> _loadUserVehicles() async {
    final vehs = await ApiService.fetchVehicles();
    if (vehs != null && mounted) {
      setState(() {
        _userVehicles = vehs;
        if (_userVehicles.isNotEmpty && _selectedVehicle == null) {
          _selectedVehicle = _userVehicles.first['name']?.toString();
        }
      });
    }
  }

  ll.LatLng? _lookupKnownCoord(String name) {
    final match = RegExp(r'(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)').firstMatch(name);
    if (match != null) {
      final lat = double.tryParse(match.group(1)!);
      final lng = double.tryParse(match.group(2)!);
      if (lat != null && lng != null) {
        return ll.LatLng(lat, lng);
      }
    }
    final n = name.trim().toLowerCase();
    for (final entry in _knownCoords.entries) {
      if (n.contains(entry.key) || entry.key.contains(n)) {
        return entry.value;
      }
    }
    return null;
  }

  Future<void> _fetchCurrentLocation() async {
    setState(() => _isFetchingLocation = true);

    try {
      final result = await GeolocationHelper.getPositionWithStatus();

      if (result.status == LocationCheckStatus.serviceDisabled) {
        if (mounted) {
          showDialog(
            context: context,
            builder: (ctx) => AlertDialog(
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
              title: const Row(
                children: [
                  Icon(Icons.location_off_rounded, color: AppTheme.red),
                  SizedBox(width: 8),
                  Text('Location Services Off', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                ],
              ),
              content: const Text(
                'Location services are disabled on your device. Please turn on GPS / Location in your device settings to detect your current location.',
                style: TextStyle(fontSize: 13),
              ),
              actions: [
                TextButton(
                  onPressed: () => Navigator.pop(ctx),
                  child: const Text('Cancel'),
                ),
                ElevatedButton.icon(
                  style: ElevatedButton.styleFrom(backgroundColor: AppTheme.blue, foregroundColor: Colors.white),
                  onPressed: () {
                    Navigator.pop(ctx);
                    Geolocator.openLocationSettings();
                  },
                  icon: const Icon(Icons.settings_rounded, size: 16),
                  label: const Text('Open Settings'),
                ),
              ],
            ),
          );
        }
        return;
      }

      if (result.status == LocationCheckStatus.permissionPermanentlyDenied) {
        if (mounted) {
          showDialog(
            context: context,
            builder: (ctx) => AlertDialog(
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
              title: const Row(
                children: [
                  Icon(Icons.settings_suggest_rounded, color: AppTheme.bmtcColor),
                  SizedBox(width: 8),
                  Text('Permission Required', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                ],
              ),
              content: const Text(
                'Location permissions are permanently denied. Please allow location permissions in App Settings.',
                style: TextStyle(fontSize: 13),
              ),
              actions: [
                TextButton(
                  onPressed: () => Navigator.pop(ctx),
                  child: const Text('Cancel'),
                ),
                ElevatedButton.icon(
                  style: ElevatedButton.styleFrom(backgroundColor: AppTheme.blue, foregroundColor: Colors.white),
                  onPressed: () {
                    Navigator.pop(ctx);
                    Geolocator.openAppSettings();
                  },
                  icon: const Icon(Icons.open_in_new_rounded, size: 16),
                  label: const Text('Open App Settings'),
                ),
              ],
            ),
          );
        }
        return;
      }

      if (result.status == LocationCheckStatus.permissionDenied) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Location permission was denied. Please allow location access to use your current location.'),
              backgroundColor: AppTheme.red,
            ),
          );
        }
        return;
      }

      final pos = result.position;
      if (pos != null) {
        _srcCoord = pos;

        String? placeName;
        try {
          placeName = await ApiService.reverseGeocode(pos.latitude, pos.longitude)
              .timeout(const Duration(seconds: 5));
        } catch (_) {}

        if (mounted) {
          final textLabel = placeName != null
              ? '$placeName (${pos.latitude.toStringAsFixed(6)}, ${pos.longitude.toStringAsFixed(6)})'
              : 'Current Location (${pos.latitude.toStringAsFixed(6)}, ${pos.longitude.toStringAsFixed(6)})';
          setState(() {
            _sourceController.text = textLabel;
          });
          _updateMapPoints();
          if (_destController.text.trim().isNotEmpty) {
            _doSearch();
          }
        }
      } else {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Could not obtain current GPS position. Please check your signal and retry.'),
            ),
          );
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('GPS Error: ${e.toString()}'),
          ),
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isFetchingLocation = false);
      }
    }
  }

  Future<void> _updateMapPoints() async {
    final rawModeData = (_results != null && _selectedMode != null)
        ? _results![_selectedMode] as Map<String, dynamic>?
        : null;

    final modeData = (_selectedMode == 'cab' && _selectedCabVehicle != null)
        ? {
            ...rawModeData ?? {},
            ..._selectedCabVehicle!,
            'segments': _selectedCabVehicle!['segments'] ?? rawModeData?['segments'],
            'guide': _selectedCabVehicle!['guide'] ?? rawModeData?['guide'],
          }
        : (_selectedMode == 'multimodal' && _selectedMultimodalOption != null)
            ? {
                ...rawModeData ?? {},
                ..._selectedMultimodalOption!,
                'segments': _selectedMultimodalOption!['segments'] ?? rawModeData?['segments'],
                'guide': _selectedMultimodalOption!['guide'] ?? rawModeData?['guide'],
              }
            : rawModeData;

    final List<String> intermediateStops = [];
    if (modeData != null && modeData['segments'] is List) {
      for (final seg in modeData['segments']) {
        if (seg is Map<String, dynamic>) {
          if (seg['from'] != null) intermediateStops.add(seg['from'].toString());
          if (seg['to'] != null) intermediateStops.add(seg['to'].toString());
          if (seg['stops'] is List) {
            for (final s in seg['stops']) {
              intermediateStops.add(s.toString());
            }
          }
        }
      }
    }

    final uniqueStops = intermediateStops.toSet().toList();
    Map<String, dynamic> coords = {};
    if (uniqueStops.isNotEmpty) {
      final res = await ApiService.fetchStopCoords(uniqueStops);
      coords = res?['coordinates'] as Map<String, dynamic>? ?? {};
    }

    final List<ll.LatLng> points = [];

    // 1. Source Coordinate
    if (_srcCoord != null) {
      points.add(_srcCoord!);
    } else if (_sourceController.text.trim().isNotEmpty) {
      final sFall = await ApiService.geocodeHighPrecision(_sourceController.text.trim()) ??
          _lookupKnownCoord(_sourceController.text.trim()) ??
          const ll.LatLng(12.9767, 77.5713);
      _srcCoord = sFall;
      points.add(sFall);
    }

    // 2. Intermediate Transit Stops
    for (final s in uniqueStops) {
      if (coords.containsKey(s)) {
        final c = coords[s] as Map<String, dynamic>;
        final lat = (c['lat'] as num?)?.toDouble();
        final lng = (c['lng'] as num?)?.toDouble();
        if (lat != null && lng != null) {
          final pt = ll.LatLng(lat, lng);
          if (points.isEmpty ||
              (pt.latitude - points.first.latitude).abs() > 0.0005 ||
              (pt.longitude - points.first.longitude).abs() > 0.0005) {
            points.add(pt);
          }
        }
      }
    }

    // 3. Destination Coordinate
    if (_dstCoord != null) {
      points.add(_dstCoord!);
    } else if (_destController.text.trim().isNotEmpty) {
      final dFall = await ApiService.geocodeHighPrecision(_destController.text.trim()) ??
          _lookupKnownCoord(_destController.text.trim()) ??
          const ll.LatLng(12.9784, 77.6408);
      _dstCoord = dFall;
      points.add(dFall);
    }

    // 4. Segment-by-Segment Polylines
    final List<Map<String, dynamic>> segPolylines = [];
    final bool isPersonalVehicle = _selectedMode == 'car' || _selectedMode == 'two_wheeler';

    if (modeData != null && modeData['segments'] is List) {
      final segs = modeData['segments'] as List<dynamic>;
      for (final seg in segs) {
        if (seg is Map<String, dynamic>) {
          final segType = seg['type']?.toString() ?? '';
          final routeName = seg['route']?.toString() ?? '';
          final isWalk = segType == 'walk' || routeName.toLowerCase().contains('walk');
          final isMetro = segType == 'metro' || routeName.toLowerCase().contains('line');
          final isCar = segType == 'car' || isPersonalVehicle;

          Color segColor = AppTheme.getModeColor(_selectedMode ?? 'bmtc');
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
          } else if (isCar) {
            segColor = AppTheme.carColor;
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
            }
          }

          // Fallback for personal vehicle & cab where intermediate stops array is empty
          if (segPts.isEmpty && (isCar || _selectedMode == 'cab')) {
            if (_srcCoord != null) segPts.add(_srcCoord!);
            if (_dstCoord != null && _dstCoord != _srcCoord) segPts.add(_dstCoord!);
          }

          if (segPts.length >= 2) {
            List<ll.LatLng> finalPts = segPts;
            if (!isMetro) {
              final segProfile = isWalk ? 'foot' : 'driving';
              final roadPts = await ApiService.fetchRoadPolyline(segPts, profile: segProfile);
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

    // Direct driving polyline guarantee for personal vehicle
    if (isPersonalVehicle && segPolylines.isEmpty && points.length >= 2) {
      final carRoad = await ApiService.fetchRoadPolyline(points, profile: 'driving');
      segPolylines.add({
        'points': carRoad.isNotEmpty ? carRoad : points,
        'color': AppTheme.carColor,
        'isWalk': false,
        'isMetro': false,
        'routeName': 'Drive (${_selectedVehicle ?? "Personal Vehicle"})',
      });
    }

    final profile = (_selectedMode == 'walk' || _selectedMode == 'bicycle') ? 'foot' : 'driving';
    final roadPolyline = (points.length >= 2)
        ? await ApiService.fetchRoadPolyline(points, profile: profile)
        : points;

    if (mounted) {
      setState(() {
        _mapSegmentPolylines = segPolylines;
        _mapPolylinePoints = roadPolyline.isNotEmpty ? roadPolyline : points;
      });
      final activePoints = _mapPolylinePoints.isNotEmpty
          ? _mapPolylinePoints
          : (_mapSegmentPolylines.isNotEmpty
              ? _mapSegmentPolylines.expand((s) => (s['points'] as List<ll.LatLng>)).toList()
              : points);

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

  Future<void> _doSearch() async {
    final src = _sourceController.text.trim();
    final dst = _destController.text.trim();
    if (src.isEmpty || dst.isEmpty) return;

    final cleanSrc = src.replaceAll(RegExp(r'\s*\([^)]*\)'), '').trim();
    final cleanDst = dst.replaceAll(RegExp(r'\s*\([^)]*\)'), '').trim();

    _srcCoord ??= _lookupKnownCoord(cleanSrc);
    _dstCoord ??= _lookupKnownCoord(cleanDst);

    RecentSearchesStore.addSearch(cleanSrc, cleanDst);

    setState(() {
      _isLoading = true;
      _results = null;
      _recommendations = [];
      _journeyMeta = null;
      _trafficMeta = null;
      _weatherMeta = null;
      _errorMessage = null;
    });

    final formattedTime = _timeController.text.trim().isNotEmpty
        ? _timeController.text.trim()
        : "${DateTime.now().hour.toString().padLeft(2, '0')}:${DateTime.now().minute.toString().padLeft(2, '0')}";

    final res = await ApiService.compareRoutes(
      source: cleanSrc,
      destination: cleanDst,
      time: formattedTime,
      preference: _preference,
      vehicle: _selectedVehicle,
      passengers: _passengers,
    ).timeout(const Duration(seconds: 55), onTimeout: () => null);

    Map<String, dynamic>? finalRes = res;
    if (finalRes == null || finalRes['results'] is! Map<String, dynamic>) {
      setState(() {
        _isLoading = false;
        _errorMessage = 'Unable to connect to live transit server. Please check your internet or retry.';
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: const Text('⚠️ Transit server is warming up or connection timed out.'),
            backgroundColor: Colors.redAccent,
            action: SnackBarAction(
              label: 'RETRY',
              textColor: Colors.white,
              onPressed: _doSearch,
            ),
          ),
        );
      }
      return;
    }

    final resultsMap = finalRes['results'] as Map<String, dynamic>;
    List<dynamic> recs = (finalRes['recommendations'] as List<dynamic>?) ?? [];
    if (recs.isEmpty && resultsMap.isNotEmpty) {
      recs = _buildSmartRankerFallback(resultsMap, _preference);
    }

    String? topMode;
    if (recs.isNotEmpty && recs.first is Map<String, dynamic>) {
      topMode = recs.first['mode']?.toString();
    }

    Map<String, dynamic>? cabEst;
    if (resultsMap['cab']?['all_estimates'] is List && (resultsMap['cab']['all_estimates'] as List).isNotEmpty) {
      cabEst = (resultsMap['cab']['all_estimates'] as List).first as Map<String, dynamic>;
    }

    Map<String, dynamic>? multiOpt;
    if (resultsMap['multimodal']?['all_options'] is List && (resultsMap['multimodal']['all_options'] as List).isNotEmpty) {
      multiOpt = (resultsMap['multimodal']['all_options'] as List).first as Map<String, dynamic>;
    }

    final dist = (resultsMap['car']?['distance'] as num?)?.toDouble() ??
        (resultsMap['cab']?['distance'] as num?)?.toDouble() ??
        (resultsMap['bmtc']?['distance'] as num?)?.toDouble() ??
        12.0;

    final String? initialBus = resultsMap['bmtc']?['bus_number']?.toString() ??
        resultsMap['bmtc']?['route']?.toString() ??
        ((resultsMap['bmtc']?['all_direct'] as List?)?.isNotEmpty == true
            ? (resultsMap['bmtc']?['all_direct'] as List).first.toString()
            : null);

    final validFallback = resultsMap['cab']?['available'] == true
        ? 'cab'
        : (resultsMap['car']?['available'] == true
            ? 'car'
            : (resultsMap['bmtc']?['available'] == true && resultsMap['bmtc']?['operational'] != false ? 'bmtc' : 'cab'));
    final resolvedMode = topMode ?? validFallback;
    final bmtcLt = resultsMap['bmtc']?['live_tracking'] as Map<String, dynamic>?;
    final liveBuses = (bmtcLt?['live_buses'] as List<dynamic>?)?.whereType<Map<String, dynamic>>().toList() ?? [];
    final nearestLiveBus = bmtcLt?['nearest_approaching_bus'] as Map<String, dynamic>?;

    setState(() {
      _isLoading = false;
      _results = resultsMap;
      _recommendations = recs;
      _journeyMeta = finalRes['journey'] as Map<String, dynamic>?;
      _trafficMeta = finalRes['traffic'] as Map<String, dynamic>?;
      _weatherMeta = finalRes['weather'] as Map<String, dynamic>?;
      _selectedMode = resolvedMode;
      _selectedCabVehicle = cabEst;
      _selectedMultimodalOption = multiOpt;
      _selectedBusNo = initialBus;
      _errorMessage = null;
      _liveBuses = liveBuses;
      _nearestLiveBus = nearestLiveBus;
    });

    _updateMapPoints();
    _startLiveBusPolling();

    // Persist search history to backend DB per user account
    ApiService.saveJourney(
      fromStop: src,
      toStop: dst,
      mode: topMode ?? 'multimodal',
      cost: (resultsMap['multimodal']?['cost'] as num?)?.toInt() ?? 25,
      duration: (resultsMap['multimodal']?['time'] as num?)?.toInt() ?? 20,
      distance: dist,
      isSaved: false,
    );

    if (mounted) {
      _openResultsPage();
    }
  }

  void _openResultsPage() {
    if (_results == null) return;
    final cleanSrc = _sourceController.text.replaceAll(RegExp(r'\s*\([^)]*\)'), '').trim();
    final cleanDst = _destController.text.replaceAll(RegExp(r'\s*\([^)]*\)'), '').trim();
    final formattedTime = _timeController.text.trim().isNotEmpty
        ? _timeController.text.trim()
        : "${DateTime.now().hour.toString().padLeft(2, '0')}:${DateTime.now().minute.toString().padLeft(2, '0')}";

    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => JourneyResultsScreen(
          source: cleanSrc,
          destination: cleanDst,
          time: formattedTime,
          preference: _preference,
          passengers: _passengers,
          results: _results!,
          recommendations: _recommendations,
          journeyMeta: _journeyMeta,
          trafficMeta: _trafficMeta,
          weatherMeta: _weatherMeta,
          initialSelectedMode: _selectedMode ?? 'bmtc',
          initialCabVehicle: _selectedCabVehicle,
          initialMultimodalOption: _selectedMultimodalOption,
          initialBusNo: _selectedBusNo,
          initialSrcCoord: _srcCoord,
          initialDstCoord: _dstCoord,
          liveUserGps: _liveUserGps,
          initialLiveBuses: _liveBuses,
          initialNearestLiveBus: _nearestLiveBus,
          onReplanFromAi: (s, d) {
            _sourceController.text = s;
            _destController.text = d;
            _doSearch();
          },
        ),
      ),
    );
  }

  List<Map<String, dynamic>> _buildSmartRankerFallback(Map<String, dynamic> results, String pref) {
    final list = <Map<String, dynamic>>[];
    final modes = ['bmtc', 'metro', 'cab', 'car', 'multimodal'];
    for (final m in modes) {
      final isAvailable = results.containsKey(m) &&
          results[m]?['available'] == true &&
          results[m]?['operational'] != false &&
          results[m]?['service_status'] != 'closed';
      if (isAvailable) {
        final cost = results[m]['cost'] ?? 0;
        final time = results[m]['time'] ?? 0;
        int score = 85;
        String explanation = 'Optimized transit choice based on Bengaluru corridor metrics.';
        if (m == 'bmtc') {
          score = pref == 'cost' ? 96 : 88;
          explanation = 'Most economical ride (₹$cost) along this corridor with frequent bus frequency.';
        } else if (m == 'metro') {
          score = pref == 'time' ? 97 : 93;
          explanation = 'Rapid traffic-free rail transit saving ~15 minutes during peak hours.';
        } else if (m == 'cab') {
          score = pref == 'convenience' ? 96 : 86;
          explanation = 'Door-to-door direct transit with multiple cab and auto ride-hailing options.';
        } else if (m == 'car') {
          score = 87;
          explanation = 'Independent personal vehicle driving with direct road navigation.';
        } else if (m == 'multimodal') {
          score = 90;
          explanation = 'Combined Metro and Auto first-last mile for balanced cost and speed.';
        }
        list.add({
          'mode': m,
          'score': score,
          'explanation': explanation,
          'cost': cost,
          'time': time,
          'emissions': m == 'metro' ? 0.0 : (m == 'bmtc' ? 240.0 : 1250.0),
          'data_sources': {
            'traffic': 'Live Traffic OSRM',
            'weather': 'Open-Meteo Bengaluru',
            'bmtc': 'GTFS Schedule Slabs',
            'fare': 'Dynamic Surge Engine',
          },
        });
      }
    }
    list.sort((a, b) => (b['score'] as int).compareTo(a['score'] as int));
    return list;
  }

  void _swapStops() {
    final tmp = _sourceController.text;
    _sourceController.text = _destController.text;
    _destController.text = tmp;
    final tmpCoord = _srcCoord;
    _srcCoord = _dstCoord;
    _dstCoord = tmpCoord;
    _doSearch();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = AppTheme.getCard(isDark);
    final textColor = AppTheme.getText(isDark);
    final mutedColor = AppTheme.getMuted(isDark);
    final modeColor = _selectedMode != null ? AppTheme.getModeColor(_selectedMode!) : AppTheme.bmtcColor;
    final cleanSrcDisplay = _sourceController.text.replaceAll(RegExp(r'\s*\([^)]*\)'), '').trim();
    final cleanDstDisplay = _destController.text.replaceAll(RegExp(r'\s*\([^)]*\)'), '').trim();

    return Stack(
      children: [
        Scaffold(
          resizeToAvoidBottomInset: false,
          appBar: AppBar(
            title: const Text('Plan Journey', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 18)),
            actions: [
              if (_results != null)
                TextButton.icon(
                  onPressed: _openResultsPage,
                  icon: const Icon(Icons.layers_rounded, size: 15, color: AppTheme.bmtcColor),
                  label: const Text('Results', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w900, color: AppTheme.bmtcColor)),
                ),
              IconButton(
                icon: const Icon(Icons.rocket_launch_rounded, color: AppTheme.green),
                tooltip: 'Live Ride Mode Companion',
                onPressed: () {
                  showModalBottomSheet(
                    context: context,
                    isScrollControlled: true,
                    backgroundColor: Colors.transparent,
                    builder: (context) => RideModeModal(
                      initialData: {
                        'bus_number': _selectedBusNo ?? _results?['bmtc']?['bus_number'] ?? _results?['bmtc']?['route'],
                        'all_direct': _results?['bmtc']?['all_direct'],
                        'source': _sourceController.text.trim(),
                        'destination': _destController.text.trim(),
                        'mode': _selectedMode,
                      },
                    ),
                  );
                },
              ),
              IconButton(
                icon: const Icon(Icons.wb_sunny_rounded, color: Colors.amber),
                tooltip: 'Transit Weather Report',
                onPressed: () {
                  showModalBottomSheet(
                    context: context,
                    isScrollControlled: true,
                    backgroundColor: Colors.transparent,
                    builder: (context) => const WeatherReportModal(),
                  );
                },
              ),
              IconButton(
                icon: const Icon(Icons.settings_outlined),
                tooltip: 'App Settings',
                onPressed: () => showAppSettingsModal(context),
              ),
            ],
          ),
          body: Padding(
            padding: const EdgeInsets.fromLTRB(12, 6, 12, 10),
            child: Column(
              children: [
                // 1. Compact Non-Scrollable Journey Input Cockpit
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: cardBg,
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(color: AppTheme.getBorder(isDark)),
                  ),
                  child: Form(
                    key: _formKey,
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.center,
                          children: [
                            Expanded(
                              child: Column(
                                children: [
                                  PlacesAutocompleteField(
                                    controller: _sourceController,
                                    label: 'FROM (ORIGIN)',
                                    hint: 'e.g. Majestic, Indiranagar, Electronic City',
                                    icon: Icons.trip_origin_rounded,
                                    iconColor: AppTheme.green,
                                    onPlaceSelected: (name, lat, lng) {
                                      if (lat != null && lng != null) {
                                        _srcCoord = ll.LatLng(lat, lng);
                                      }
                                      _doSearch();
                                    },
                                  ),
                                  const SizedBox(height: 3),
                                  Align(
                                    alignment: Alignment.centerLeft,
                                    child: InkWell(
                                      onTap: _isFetchingLocation ? null : _fetchCurrentLocation,
                                      child: Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          if (_isFetchingLocation)
                                            const SizedBox(width: 11, height: 11, child: CircularProgressIndicator(strokeWidth: 1.5, color: AppTheme.blue))
                                          else
                                            const Icon(Icons.my_location_rounded, size: 11, color: AppTheme.blue),
                                          const SizedBox(width: 4),
                                          Text(
                                            _isFetchingLocation ? 'Locating GPS...' : 'Use Current GPS',
                                            style: const TextStyle(fontSize: 10, fontWeight: FontWeight.bold, color: AppTheme.blue),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                  const SizedBox(height: 6),
                                  PlacesAutocompleteField(
                                    controller: _destController,
                                    label: 'TO (DESTINATION)',
                                    hint: 'e.g. Whitefield, Koramangala, Silk Board',
                                    icon: Icons.location_on_rounded,
                                    iconColor: AppTheme.red,
                                    onPlaceSelected: (name, lat, lng) {
                                      if (lat != null && lng != null) {
                                        _dstCoord = ll.LatLng(lat, lng);
                                      }
                                      _doSearch();
                                    },
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(width: 8),
                            IconButton.filledTonal(
                              style: IconButton.styleFrom(
                                backgroundColor: AppTheme.getAccent(isDark).withValues(alpha: 0.12),
                                foregroundColor: AppTheme.getAccent(isDark),
                                shape: const CircleBorder(),
                                padding: const EdgeInsets.all(10),
                              ),
                              onPressed: _swapStops,
                              icon: const Icon(Icons.swap_vert_rounded, size: 18),
                              tooltip: 'Swap locations',
                            ),
                          ],
                        ),
                        const SizedBox(height: 8),

                        // Time + Preference
                        Row(
                          children: [
                            Expanded(
                              child: InkWell(
                                onTap: () async {
                                  final time = await showTimePicker(context: context, initialTime: TimeOfDay.now());
                                  if (time != null) {
                                    setState(() {
                                      _timeController.text =
                                          "${time.hour.toString().padLeft(2, '0')}:${time.minute.toString().padLeft(2, '0')}";
                                    });
                                  }
                                },
                                child: IgnorePointer(
                                  child: TextField(
                                    controller: _timeController,
                                    style: const TextStyle(fontSize: 12),
                                    decoration: InputDecoration(
                                      labelText: 'TIME',
                                      isDense: true,
                                      contentPadding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
                                      prefixIcon: const Icon(Icons.access_time_rounded, size: 15),
                                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                                    ),
                                  ),
                                ),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: DropdownButtonFormField<String>(
                                initialValue: _preference,
                                isDense: true,
                                decoration: InputDecoration(
                                  labelText: 'PREFERENCE',
                                  contentPadding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
                                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                                ),
                                items: const [
                                  DropdownMenuItem(value: 'cost', child: Text('Cheapest', style: TextStyle(fontSize: 12))),
                                  DropdownMenuItem(value: 'time', child: Text('Fastest', style: TextStyle(fontSize: 12))),
                                  DropdownMenuItem(value: 'convenience', child: Text('Convenience', style: TextStyle(fontSize: 12))),
                                ],
                                onChanged: (v) {
                                  if (v != null) setState(() => _preference = v);
                                },
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 8),

                        // Compact Passenger Selector + Vehicle chip
                        Row(
                          children: [
                            Text('PAX:', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: mutedColor)),
                            const SizedBox(width: 6),
                            ...List.generate(5, (idx) {
                              final n = idx + 1;
                              final active = _passengers == n;
                              return Expanded(
                                child: GestureDetector(
                                  onTap: () => setState(() => _passengers = n),
                                  child: Container(
                                    margin: const EdgeInsets.only(right: 4),
                                    padding: const EdgeInsets.symmetric(vertical: 5),
                                    decoration: BoxDecoration(
                                      color: active ? AppTheme.metroColor.withValues(alpha: 0.2) : AppTheme.getSurface(isDark),
                                      borderRadius: BorderRadius.circular(8),
                                      border: Border.all(color: active ? AppTheme.metroColor : AppTheme.getBorder(isDark)),
                                    ),
                                    child: Text(
                                      '$n',
                                      textAlign: TextAlign.center,
                                      style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: active ? AppTheme.metroColor : textColor),
                                    ),
                                  ),
                                ),
                              );
                            }),
                            InkWell(
                              onTap: () => setState(() => _passengers = (_passengers >= 6 && _passengers < 12) ? _passengers + 1 : 6),
                              child: Container(
                                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
                                decoration: BoxDecoration(
                                  color: _passengers >= 6 ? AppTheme.metroColor.withValues(alpha: 0.2) : AppTheme.getSurface(isDark),
                                  borderRadius: BorderRadius.circular(8),
                                  border: Border.all(color: _passengers >= 6 ? AppTheme.metroColor : AppTheme.getBorder(isDark)),
                                ),
                                child: Text(
                                  _passengers >= 6 ? '$_passengers' : '6+',
                                  style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: _passengers >= 6 ? AppTheme.metroColor : textColor),
                                ),
                              ),
                            ),
                          ],
                        ),
                        if (_passengers > 1)
                          const Padding(
                            padding: EdgeInsets.only(top: 4),
                            child: Align(
                              alignment: Alignment.centerLeft,
                              child: Text(
                                '1-seater Bike/Moto automatically excluded for group travel',
                                style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: Color(0xFFF59E0B)),
                              ),
                            ),
                          ),
                        if (_userVehicles.isNotEmpty) ...[
                          const SizedBox(height: 6),
                          Row(
                            children: [
                              const Icon(Icons.garage_rounded, size: 14, color: AppTheme.carColor),
                              const SizedBox(width: 6),
                              Expanded(
                                child: DropdownButton<String>(
                                  isDense: true,
                                  isExpanded: true,
                                  value: _selectedVehicle ?? (_userVehicles.isNotEmpty ? _userVehicles.first['name']?.toString() : null),
                                  underline: const SizedBox.shrink(),
                                  items: _userVehicles
                                      .map((v) => DropdownMenuItem(
                                            value: v['name']?.toString(),
                                            child: Text('${v['name']} (${v['fuel_type']})', style: const TextStyle(fontSize: 11.5)),
                                          ))
                                      .toList(),
                                  onChanged: (val) => setState(() => _selectedVehicle = val),
                                ),
                              ),
                            ],
                          ),
                        ],
                        const SizedBox(height: 8),

                        // Primary CTA Row
                        Row(
                          children: [
                            Expanded(
                              flex: 3,
                              child: SizedBox(
                                height: 42,
                                child: ElevatedButton.icon(
                                  style: ElevatedButton.styleFrom(
                                    backgroundColor: AppTheme.bmtcColor,
                                    foregroundColor: Colors.white,
                                    elevation: 0,
                                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(11)),
                                  ),
                                  onPressed: _isLoading ? null : _doSearch,
                                  icon: const Icon(Icons.search_rounded, size: 18),
                                  label: Text(
                                    _isLoading ? 'SEARCHING...' : 'SEARCH ROUTES',
                                    style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w900, letterSpacing: 0.4),
                                  ),
                                ),
                              ),
                            ),
                            if (_results != null) ...[
                              const SizedBox(width: 8),
                              Expanded(
                                flex: 2,
                                child: SizedBox(
                                  height: 42,
                                  child: OutlinedButton(
                                    onPressed: _openResultsPage,
                                    style: OutlinedButton.styleFrom(
                                      foregroundColor: AppTheme.bmtcColor,
                                      side: const BorderSide(color: AppTheme.bmtcColor),
                                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(11)),
                                    ),
                                    child: const Text('Open Results →', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w900)),
                                  ),
                                ),
                              ),
                            ],
                          ],
                        ),
                      ],
                    ),
                  ),
                ),

                if (_errorMessage != null) ...[
                  const SizedBox(height: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                    decoration: BoxDecoration(
                      color: AppTheme.red.withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: AppTheme.red.withValues(alpha: 0.35)),
                    ),
                    child: Row(
                      children: [
                        const Icon(Icons.error_outline_rounded, color: AppTheme.red, size: 16),
                        const SizedBox(width: 8),
                        Expanded(child: Text(_errorMessage!, style: TextStyle(fontSize: 11, color: textColor), maxLines: 2, overflow: TextOverflow.ellipsis)),
                      ],
                    ),
                  ),
                ],
                const SizedBox(height: 8),

                // 2. Preview Switcher Buttons (Live Map vs Corridor Scenes)
                Row(
                  children: [
                    Expanded(
                      child: InkWell(
                        onTap: () => setState(() => _plannerPreviewTab = 0),
                        borderRadius: BorderRadius.circular(11),
                        child: Container(
                          padding: const EdgeInsets.symmetric(vertical: 8),
                          decoration: BoxDecoration(
                            color: _plannerPreviewTab == 0 ? AppTheme.green.withValues(alpha: 0.16) : cardBg,
                            borderRadius: BorderRadius.circular(11),
                            border: Border.all(color: _plannerPreviewTab == 0 ? AppTheme.green : AppTheme.getBorder(isDark)),
                          ),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Icon(Icons.map_rounded, size: 14, color: _plannerPreviewTab == 0 ? AppTheme.green : mutedColor),
                              const SizedBox(width: 5),
                              Text(
                                'Live Map Preview',
                                style: TextStyle(
                                  fontSize: 11,
                                  fontWeight: _plannerPreviewTab == 0 ? FontWeight.w900 : FontWeight.w600,
                                  color: _plannerPreviewTab == 0 ? AppTheme.green : textColor,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: InkWell(
                        onTap: () => setState(() => _plannerPreviewTab = 1),
                        borderRadius: BorderRadius.circular(11),
                        child: Container(
                          padding: const EdgeInsets.symmetric(vertical: 8),
                          decoration: BoxDecoration(
                            color: _plannerPreviewTab == 1 ? const Color(0xFF7C3AED).withValues(alpha: 0.16) : cardBg,
                            borderRadius: BorderRadius.circular(11),
                            border: Border.all(color: _plannerPreviewTab == 1 ? const Color(0xFF7C3AED) : AppTheme.getBorder(isDark)),
                          ),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Icon(Icons.photo_library_rounded, size: 14, color: _plannerPreviewTab == 1 ? const Color(0xFF7C3AED) : mutedColor),
                              const SizedBox(width: 5),
                              Text(
                                'Corridor Scenes',
                                style: TextStyle(
                                  fontSize: 11,
                                  fontWeight: _plannerPreviewTab == 1 ? FontWeight.w900 : FontWeight.w600,
                                  color: _plannerPreviewTab == 1 ? const Color(0xFF7C3AED) : textColor,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),

                // 3. Expanded Viewport (Zero vertical scrolling)
                Expanded(
                  child: _plannerPreviewTab == 0
                      ? ClipRRect(
                          borderRadius: BorderRadius.circular(16),
                          child: LayoutBuilder(
                            builder: (context, constraints) => GoogleMapView(
                              points: _mapPolylinePoints,
                              segmentPolylines: _mapSegmentPolylines,
                              srcPoint: _srcCoord,
                              dstPoint: _dstCoord,
                              liveGpsPoint: _liveUserGps,
                              liveBuses: _selectedMode == 'bmtc' ? _liveBuses : const [],
                              nearestLiveBus: _selectedMode == 'bmtc' ? _nearestLiveBus : null,
                              routeColor: modeColor,
                              height: constraints.maxHeight,
                            ),
                          ),
                        )
                      : TravelGalleryQuoteSlider(
                          expandImage: true,
                          onSelectCorridor: (cor) {
                            setState(() {
                              _sourceController.text = cor['source'] ?? '';
                              _destController.text = cor['destination'] ?? '';
                            });
                            _doSearch();
                          },
                        ),
                ),
              ],
            ),
          ),
          floatingActionButton: FloatingActionButton.small(
            backgroundColor: const Color(0xFF7C3AED),
            foregroundColor: Colors.white,
            elevation: 4,
            tooltip: 'AI Copilot',
            onPressed: () {
              Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (context) => ChatScreen(
                    onPlanJourney: (route) {
                      Navigator.pop(context);
                      _sourceController.text = route['source'] ?? '';
                      _destController.text = route['destination'] ?? '';
                      _doSearch();
                    },
                  ),
                ),
              );
            },
            child: const Icon(Icons.smart_toy_rounded, size: 19),
          ),
        ),
        JourneyBufferingOverlay(
          visible: _isLoading,
          title: 'Finding Smart Bengaluru Routes',
          subtitle: cleanSrcDisplay.isNotEmpty && cleanDstDisplay.isNotEmpty
              ? '$cleanSrcDisplay → $cleanDstDisplay'
              : 'Analyzing BMTC, Namma Metro, Cab & Multi-Modal telemetry...',
        ),
      ],
    );
  }
}
