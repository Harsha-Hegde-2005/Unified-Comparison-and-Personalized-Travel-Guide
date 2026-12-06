import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart' as fm;
import 'package:latlong2/latlong.dart' as ll;
import '../services/api_service.dart';
import '../theme.dart';
import '../widgets/result_card.dart';
import '../widgets/explainable_ai_ranker.dart';
import '../widgets/compare_table.dart';
import '../widgets/linear_route_map.dart';
import '../widgets/places_autocomplete_field.dart';
import '../widgets/google_map_view.dart';
import '../widgets/modals.dart';
import '../widgets/app_settings_modal.dart';
import '../utils/geolocation_helper.dart';
import 'package:geolocator/geolocator.dart';
import '../services/recent_searches_store.dart';
import 'route_details_screen.dart';
import 'chat_screen.dart';
import '../widgets/journey_context_banner.dart';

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

  String _viewType = 'cards'; // 'cards' | 'table'

  // Map state
  final fm.MapController _mapController = fm.MapController();
  List<ll.LatLng> _mapPolylinePoints = [];
  List<Map<String, dynamic>> _mapSegmentPolylines = [];
  bool _showMap = true;

  // Proactive Offers
  bool _showWalkOffer = false;
  Map<String, dynamic>? _walkOfferData;
  bool _showBicycleOffer = false;
  Map<String, dynamic>? _bicycleOfferData;
  bool _showDelayOffer = false;
  Map<String, dynamic>? _delayOfferData;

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
            if (rec != null) 'nearest_approaching_bus': rec,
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
      _showWalkOffer = false;
      _showBicycleOffer = false;
      _showDelayOffer = false;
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
    final busWait = resultsMap['bmtc']?['waiting_time'] ?? 5;

    setState(() {
      _isLoading = false;
      _results = resultsMap;
      _recommendations = recs;
      _journeyMeta = finalRes['journey'] as Map<String, dynamic>?;
      _trafficMeta = finalRes['traffic'] as Map<String, dynamic>?;
      _weatherMeta = finalRes['weather'] as Map<String, dynamic>?;
      final validFallback = resultsMap['cab']?['available'] == true
          ? 'cab'
          : (resultsMap['car']?['available'] == true
              ? 'car'
              : (resultsMap['bmtc']?['available'] == true && resultsMap['bmtc']?['operational'] != false ? 'bmtc' : 'cab'));
      _selectedMode = topMode ?? validFallback;
      _selectedCabVehicle = cabEst;
      _selectedMultimodalOption = multiOpt;
      _selectedBusNo = resultsMap['bmtc']?['bus_number']?.toString() ??
          resultsMap['bmtc']?['route']?.toString() ??
          ((resultsMap['bmtc']?['all_direct'] as List?)?.isNotEmpty == true
              ? (resultsMap['bmtc']?['all_direct'] as List).first.toString()
              : null);
      _errorMessage = null;
      _showWalkOffer = dist > 0 && dist <= 1.5;
      _walkOfferData = {'dist': dist};
      _showDelayOffer = dist > 1.5 && dist <= 3.5 && busWait >= 10;
      _delayOfferData = {'dist': dist, 'wait': busWait};
      _showBicycleOffer = dist > 0 && dist <= 3.0;
      _bicycleOfferData = {'dist': dist};
      final bmtcLt = resultsMap['bmtc']?['live_tracking'] as Map<String, dynamic>?;
      _liveBuses = (bmtcLt?['live_buses'] as List<dynamic>?)?.whereType<Map<String, dynamic>>().toList() ?? [];
      _nearestLiveBus = bmtcLt?['nearest_approaching_bus'] as Map<String, dynamic>?;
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
  }

  Future<void> _saveCurrentJourney(String modeKey, Map<String, dynamic> data) async {
    final src = _sourceController.text.trim();
    final dst = _destController.text.trim();
    if (src.isEmpty || dst.isEmpty) return;

    final nameCtrl = TextEditingController(text: '$src ➔ $dst');
    final String? customName = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Save Route'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Enter a custom name for this route:'),
            const SizedBox(height: 10),
            TextField(
              controller: nameCtrl,
              autofocus: true,
              decoration: const InputDecoration(
                labelText: 'Route Name',
                border: OutlineInputBorder(),
                hintText: 'e.g. Daily Office Commute',
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, null),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(context, nameCtrl.text.trim()),
            child: const Text('Save'),
          ),
        ],
      ),
    );

    if (customName == null || customName.isEmpty) return;

    final cost = (data['cost'] as num?)?.toInt() ?? 0;
    final duration = (data['time'] as num?)?.toInt() ?? 15;
    final distance = (data['distance'] as num?)?.toDouble() ?? 5.0;

    final success = await ApiService.saveJourney(
      fromStop: src,
      toStop: dst,
      mode: modeKey,
      cost: cost,
      duration: duration,
      distance: distance,
      isSaved: true,
      customName: customName,
    );

    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(success ? '✅ Route saved to your Saved Journeys!' : '❌ Failed to save journey. Please log in.'),
          backgroundColor: success ? AppTheme.bmtcColor : Colors.redAccent,
        ),
      );
    }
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

  void _openTimelineModal(Map<String, dynamic> rawModeData, String mode) {
    Map<String, dynamic> modeData;
    if (mode == 'cab' && _selectedCabVehicle != null) {
      modeData = {
        ...rawModeData,
        ..._selectedCabVehicle!,
        'segments': _selectedCabVehicle!['segments'] ?? rawModeData['segments'],
        'guide': _selectedCabVehicle!['guide'] ?? rawModeData['guide'],
      };
    } else if (mode == 'multimodal' && _selectedMultimodalOption != null) {
      modeData = {
        ...rawModeData,
        ..._selectedMultimodalOption!,
        'segments': _selectedMultimodalOption!['segments'] ?? rawModeData['segments'],
        'guide': _selectedMultimodalOption!['guide'] ?? rawModeData['guide'],
      };
    } else if (mode == 'bmtc' && _selectedBusNo != null) {
      final rawGuide = (rawModeData['guide'] as List<dynamic>?) ?? [];
      final updatedGuide = rawGuide.map((step) {
        if (step is String) {
          return step.replaceAll(
            RegExp(r'(?:BMTC Bus|Bus)\\s+[A-Za-z0-9\\-]+', caseSensitive: false),
            'BMTC Bus ',
          );
        } else if (step is Map) {
          final copy = Map<String, dynamic>.from(step);
          if (copy['instruction'] != null) {
            copy['instruction'] = copy['instruction'].toString().replaceAll(
              RegExp(r'(?:BMTC Bus|Bus)\\s+[A-Za-z0-9\\-]+', caseSensitive: false),
              'BMTC Bus ',
            );
          }
          if (copy['text'] != null) {
            copy['text'] = copy['text'].toString().replaceAll(
              RegExp(r'(?:BMTC Bus|Bus)\\s+[A-Za-z0-9\\-]+', caseSensitive: false),
              'BMTC Bus ',
            );
          }
          return copy;
        }
        return step;
      }).toList();

      final rawSegments = (rawModeData['segments'] as List<dynamic>?) ?? [];
      final updatedSegments = rawSegments.map((seg) {
        if (seg is Map<String, dynamic>) {
          final copy = Map<String, dynamic>.from(seg);
          if (copy['type'] == 'bus' || copy['route'] != null) {
            copy['route'] = _selectedBusNo;
            copy['bus_number'] = _selectedBusNo;
          }
          return copy;
        }
        return seg;
      }).toList();

      modeData = {
        ...rawModeData,
        'bus_number': _selectedBusNo,
        'route': _selectedBusNo,
        'guide': updatedGuide,
        'segments': updatedSegments,
      };
    } else {
      modeData = rawModeData;
    }

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) {
        return Container(
          height: MediaQuery.of(context).size.height * 0.65,
          decoration: BoxDecoration(
            color: Theme.of(context).scaffoldBackgroundColor,
            borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
          ),
          padding: const EdgeInsets.all(16),
          child: Column(
            children: [
              Container(width: 40, height: 4, decoration: BoxDecoration(color: Colors.grey.shade400, borderRadius: BorderRadius.circular(2))),
              const SizedBox(height: 16),
              Expanded(
                child: SingleChildScrollView(
                  child: LinearRouteMap(
                    segments: modeData['segments'] as List<dynamic>?,
                    activeMode: mode,
                  ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  void _openDetailsScreen(Map<String, dynamic> rawModeData, String mode) {
    Map<String, dynamic> modeData;
    if (mode == 'cab' && _selectedCabVehicle != null) {
      modeData = {
        ...rawModeData,
        ..._selectedCabVehicle!,
        'mode': mode,
        'segments': _selectedCabVehicle!['segments'] ?? rawModeData['segments'],
        'guide': _selectedCabVehicle!['guide'] ?? rawModeData['guide'],
      };
    } else if (mode == 'multimodal' && _selectedMultimodalOption != null) {
      modeData = {
        ...rawModeData,
        ..._selectedMultimodalOption!,
        'mode': mode,
        'segments': _selectedMultimodalOption!['segments'] ?? rawModeData['segments'],
        'guide': _selectedMultimodalOption!['guide'] ?? rawModeData['guide'],
      };
    } else if (mode == 'bmtc' && _selectedBusNo != null) {
      final rawGuide = (rawModeData['guide'] as List<dynamic>?) ?? [];
      final updatedGuide = rawGuide.map((step) {
        if (step is String) {
          return step.replaceAll(
            RegExp(r'(?:BMTC Bus|Bus)\\s+[A-Za-z0-9\\-]+', caseSensitive: false),
            'BMTC Bus ',
          );
        } else if (step is Map) {
          final copy = Map<String, dynamic>.from(step);
          if (copy['instruction'] != null) {
            copy['instruction'] = copy['instruction'].toString().replaceAll(
              RegExp(r'(?:BMTC Bus|Bus)\\s+[A-Za-z0-9\\-]+', caseSensitive: false),
              'BMTC Bus ',
            );
          }
          if (copy['text'] != null) {
            copy['text'] = copy['text'].toString().replaceAll(
              RegExp(r'(?:BMTC Bus|Bus)\\s+[A-Za-z0-9\\-]+', caseSensitive: false),
              'BMTC Bus ',
            );
          }
          return copy;
        }
        return step;
      }).toList();

      final rawSegments = (rawModeData['segments'] as List<dynamic>?) ?? [];
      final updatedSegments = rawSegments.map((seg) {
        if (seg is Map<String, dynamic>) {
          final copy = Map<String, dynamic>.from(seg);
          if (copy['type'] == 'bus' || copy['route'] != null) {
            copy['route'] = _selectedBusNo;
            copy['bus_number'] = _selectedBusNo;
          }
          return copy;
        }
        return seg;
      }).toList();

      modeData = {
        ...rawModeData,
        'mode': mode,
        'bus_number': _selectedBusNo,
        'route': _selectedBusNo,
        'guide': updatedGuide,
        'segments': updatedSegments,
      };
    } else {
      modeData = {
        ...rawModeData,
        'mode': mode,
      };
    }

    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => RouteDetailsScreen(
          source: _sourceController.text.trim(),
          destination: _destController.text.trim(),
          option: modeData,
          srcCoord: _srcCoord,
          dstCoord: _dstCoord,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = AppTheme.getCard(isDark);
    final textColor = AppTheme.getText(isDark);
    final mutedColor = AppTheme.getMuted(isDark);
    final modeColor = _selectedMode != null ? AppTheme.getModeColor(_selectedMode!) : AppTheme.bmtcColor;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Plan Journey', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 18)),
        actions: [
          // Ride Mode Companion Modal Button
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
          // Live Bengaluru Weather Modal Button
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
            icon: Icon(_showMap ? Icons.map : Icons.map_outlined, color: _showMap ? AppTheme.bmtcColor : null),
            tooltip: 'Toggle Route Map',
            onPressed: () => setState(() => _showMap = !_showMap),
          ),
          IconButton(
            icon: const Icon(Icons.settings_outlined),
            tooltip: 'App Settings',
            onPressed: () => showAppSettingsModal(context),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _doSearch,
        child: LayoutBuilder(
          builder: (context, constraints) {
            final hasResults = _results != null ||
                _errorMessage != null ||
                _isLoading ||
                _showWalkOffer ||
                _showBicycleOffer ||
                _showDelayOffer;

            final formEstimatedHeight = _userVehicles.isNotEmpty ? 290.0 : 245.0;
            final calculatedMapHeight =
                (constraints.maxHeight - formEstimatedHeight - 38.0).clamp(220.0, 1200.0);
            final dynamicMapHeight = hasResults ? 240.0 : calculatedMapHeight;

            return ListView(
              padding: const EdgeInsets.fromLTRB(14, 10, 14, 14),
              children: [
                // 1. Search Box with Google Places & Stops Autocomplete
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: cardBg,
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(color: AppTheme.getBorder(isDark)),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: isDark ? 0.2 : 0.04),
                        blurRadius: 10,
                        offset: const Offset(0, 4),
                      ),
                    ],
                  ),
                  child: Form(
                    key: _formKey,
                    child: Column(
                      children: [
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.center,
                          children: [
                            Expanded(
                              child: Column(
                                children: [
                                  // Source Autocomplete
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
                                  const SizedBox(height: 4),
                                  Align(
                                    alignment: Alignment.centerLeft,
                                    child: InkWell(
                                      onTap: _isFetchingLocation ? null : _fetchCurrentLocation,
                                      child: Padding(
                                        padding: const EdgeInsets.symmetric(vertical: 2),
                                        child: Row(
                                          mainAxisSize: MainAxisSize.min,
                                          children: [
                                            if (_isFetchingLocation)
                                              const SizedBox(
                                                width: 12,
                                                height: 12,
                                                child: CircularProgressIndicator(strokeWidth: 1.5, color: AppTheme.blue),
                                              )
                                            else
                                              const Icon(Icons.my_location_rounded, size: 12, color: AppTheme.blue),
                                            const SizedBox(width: 4),
                                            Text(
                                              _isFetchingLocation ? 'Fetching Live GPS Location...' : 'Use Current Location',
                                              style: const TextStyle(fontSize: 10, fontWeight: FontWeight.bold, color: AppTheme.blue),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ),
                                  ),
                                  const SizedBox(height: 8),
                                  // Destination Autocomplete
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
                            // Swap button
                            IconButton.filledTonal(
                              style: IconButton.styleFrom(
                                backgroundColor: AppTheme.getAccent(isDark).withValues(alpha: 0.12),
                                foregroundColor: AppTheme.getAccent(isDark),
                                shape: const CircleBorder(),
                                padding: const EdgeInsets.all(12),
                              ),
                              onPressed: _swapStops,
                              icon: const Icon(Icons.swap_vert_rounded, size: 20),
                              tooltip: 'Swap locations',
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),

                        // Filter Row: Time & Preference
                        Row(
                          children: [
                            // Time
                            Expanded(
                              child: InkWell(
                                onTap: () async {
                                  final time = await showTimePicker(
                                    context: context,
                                    initialTime: TimeOfDay.now(),
                                  );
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
                                    decoration: InputDecoration(
                                      labelText: 'TIME',
                                      isDense: true,
                                      contentPadding: const EdgeInsets.symmetric(horizontal: 8, vertical: 10),
                                      prefixIcon: const Icon(Icons.access_time_rounded, size: 16),
                                      suffixIcon: TextButton(
                                        style: TextButton.styleFrom(
                                          padding: const EdgeInsets.symmetric(horizontal: 4),
                                          minimumSize: const Size(36, 30),
                                        ),
                                        onPressed: () {
                                          final now = DateTime.now();
                                          setState(() {
                                            _timeController.text =
                                                "${now.hour.toString().padLeft(2, '0')}:${now.minute.toString().padLeft(2, '0')}";
                                          });
                                        },
                                        child: const Text('Now', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold)),
                                      ),
                                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                                    ),
                                  ),
                                ),
                              ),
                            ),
                            const SizedBox(width: 8),

                            // Preference
                            Expanded(
                              child: DropdownButtonFormField<String>(
                                initialValue: _preference,
                                isDense: true,
                                decoration: InputDecoration(
                                  labelText: 'PREFERENCE',
                                  contentPadding: const EdgeInsets.symmetric(horizontal: 8, vertical: 10),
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
                        const SizedBox(height: 10),

                        // Search Button (Full-width, eliminates all horizontal overflow)
                        SizedBox(
                          width: double.infinity,
                          height: 46,
                          child: ElevatedButton.icon(
                            style: ElevatedButton.styleFrom(
                              backgroundColor: AppTheme.bmtcColor,
                              foregroundColor: Colors.white,
                              elevation: 2,
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                              padding: const EdgeInsets.symmetric(horizontal: 16),
                            ),
                            onPressed: _isLoading ? null : _doSearch,
                            icon: _isLoading
                                ? const SizedBox(
                                    width: 18,
                                    height: 18,
                                    child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2),
                                  )
                                : const Icon(Icons.search_rounded, size: 20),
                            label: Text(
                              _isLoading ? 'FINDING ROUTES...' : 'SEARCH ROUTES',
                              style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w900, letterSpacing: 0.5),
                            ),
                          ),
                        ),

                        // User Vehicle Selector
                        if (_userVehicles.isNotEmpty) ...[
                          const SizedBox(height: 10),
                          Row(
                            children: [
                              const Icon(Icons.garage_rounded, size: 16, color: AppTheme.carColor),
                              const SizedBox(width: 6),
                              Text('Personal Vehicle:', style: TextStyle(fontSize: 11, color: mutedColor)),
                              const SizedBox(width: 8),
                              Expanded(
                                child: DropdownButton<String>(
                                  isExpanded: true,
                                  value: _selectedVehicle ?? (_userVehicles.isNotEmpty ? _userVehicles.first['name']?.toString() : null),
                                  underline: const SizedBox.shrink(),
                                  items: [
                                    ..._userVehicles.map((v) => DropdownMenuItem(
                                          value: v['name']?.toString(),
                                          child: Text('${v['name']} (${v['fuel_type']})', style: const TextStyle(fontSize: 12)),
                                        )),
                                  ],
                                  onChanged: (val) {
                                    setState(() => _selectedVehicle = val);
                                    _doSearch();
                                  },
                                ),
                              ),
                            ],
                          ),
                        ],
                      ],
                    ),
                  ),
                ),

                const SizedBox(height: 14),

                // 2. Interactive Google Route Map Display (Always Visible - Scaled to fill space down to bottom tabs)
                if (_showMap) ...[
                  GoogleMapView(
                    points: _mapPolylinePoints,
                    segmentPolylines: _mapSegmentPolylines,
                    srcPoint: _srcCoord,
                    dstPoint: _dstCoord,
                    liveGpsPoint: _liveUserGps,
                    liveBuses: _selectedMode == 'bmtc' ? _liveBuses : const [],
                    nearestLiveBus: _selectedMode == 'bmtc' ? _nearestLiveBus : null,
                    routeColor: modeColor,
                    height: dynamicMapHeight,
                  ),
                  if (hasResults) const SizedBox(height: 14),
                ],

            // 3. Proactive Smart Offers (< 1.5km Walk & < 3.0km Bicycle)
            if (_showWalkOffer)
              _buildProactiveOffer(
                'Distance is short (${_walkOfferData?['dist']} km). Want to walk?',
                'Zero emissions, 100% healthy pedestrian route directly to destination',
                Icons.directions_walk_rounded,
                AppTheme.walkColor,
                buttonText: 'YES, WALK! 🚶',
                onAccept: () {
                  showModalBottomSheet(
                    context: context,
                    isScrollControlled: true,
                    backgroundColor: Colors.transparent,
                    builder: (context) => WalkNavigationModal(
                      instruction: 'Walk to ${_destController.text.trim()}',
                      fromLocation: _sourceController.text.trim(),
                      toLocation: _destController.text.trim(),
                      fromCoord: _srcCoord,
                      toCoord: _dstCoord,
                    ),
                  );
                },
              ),
            if (_showBicycleOffer)
              _buildProactiveOffer(
                'Distance is short (${_bicycleOfferData?['dist']} km). Want to travel in bicycle?',
                'Your bicycle in garage is ready for quick cycling navigation!',
                Icons.pedal_bike_rounded,
                AppTheme.bicycleColor,
                buttonText: 'YES, CYCLE! 🚲',
                onAccept: () {
                  showModalBottomSheet(
                    context: context,
                    isScrollControlled: true,
                    backgroundColor: Colors.transparent,
                    builder: (context) => WalkNavigationModal(
                      instruction: 'Cycle to ${_destController.text.trim()}',
                      fromLocation: _sourceController.text.trim(),
                      toLocation: _destController.text.trim(),
                      fromCoord: _srcCoord,
                      toCoord: _dstCoord,
                    ),
                  );
                },
              ),
            if (_showDelayOffer)
              _buildProactiveOffer(
                'Transit Headway (~${_delayOfferData?['wait']} min)',
                'Consider Auto or Cab for faster departure today.',
                Icons.electric_rickshaw_rounded,
                AppTheme.cabColor,
              ),

            // Results Toolbar & JourneyContextBanner
            if (_results != null) ...[
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    // See All Buses button
                    ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: isDark ? const Color(0xFF1E2235) : const Color(0xFFEFF6FF),
                        foregroundColor: AppTheme.bmtcColor,
                        elevation: 0,
                        side: BorderSide(color: AppTheme.bmtcColor.withValues(alpha: 0.3)),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                      ),
                      icon: const Icon(Icons.directions_bus_rounded, size: 15),
                      label: const Text('See All Buses', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.bold)),
                      onPressed: () {
                        final cleanSrc = _sourceController.text.replaceAll(RegExp(r'\s*\([^)]*\)'), '').trim();
                        final cleanDst = _destController.text.replaceAll(RegExp(r'\s*\([^)]*\)'), '').trim();
                        showModalBottomSheet(
                          context: context,
                          isScrollControlled: true,
                          backgroundColor: Colors.transparent,
                          builder: (context) => AllBusesModal(
                            source: cleanSrc,
                            destination: cleanDst,
                            time: _timeController.text.trim(),
                            onSelectBus: (busNo) {
                              setState(() {
                                _selectedBusNo = busNo;
                                _results?['bmtc']?['bus_number'] = busNo;
                                _results?['bmtc']?['route'] = busNo;
                                _selectedMode = 'bmtc';
                              });
                              _updateMapPoints();
                              _startLiveBusPolling();
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(
                                  content: Text('Selected BMTC bus $busNo! Route updated.'),
                                  backgroundColor: AppTheme.bmtcColor,
                                  duration: const Duration(seconds: 2),
                                ),
                              );
                            },
                          ),
                        );
                      },
                    ),
                    const SizedBox(width: 8),

                    // Route Lookup button
                    ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: isDark ? const Color(0xFF1E2235) : const Color(0xFFEFF6FF),
                        foregroundColor: AppTheme.blue,
                        elevation: 0,
                        side: BorderSide(color: AppTheme.blue.withValues(alpha: 0.3)),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                      ),
                      icon: const Icon(Icons.search_rounded, size: 15),
                      label: const Text('Route Lookup', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.bold)),
                      onPressed: () {
                        showModalBottomSheet(
                          context: context,
                          isScrollControlled: true,
                          backgroundColor: Colors.transparent,
                          builder: (context) => const RouteLookupModal(),
                        );
                      },
                    ),
                    const SizedBox(width: 8),

                    // Timetable button
                    ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: isDark ? const Color(0xFF1E2235) : const Color(0xFFEFF6FF),
                        foregroundColor: AppTheme.metroPurple,
                        elevation: 0,
                        side: BorderSide(color: AppTheme.metroPurple.withValues(alpha: 0.3)),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                      ),
                      icon: const Icon(Icons.access_time_rounded, size: 15),
                      label: const Text('Timetable', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.bold)),
                      onPressed: () {
                        final cleanSrc = _sourceController.text.replaceAll(RegExp(r'\s*\([^)]*\)'), '').trim();
                        final cleanDst = _destController.text.replaceAll(RegExp(r'\s*\([^)]*\)'), '').trim();
                        showModalBottomSheet(
                          context: context,
                          isScrollControlled: true,
                          backgroundColor: Colors.transparent,
                          builder: (context) => TimetableModal(
                            initialSource: cleanSrc,
                            initialDestination: cleanDst,
                          ),
                        );
                      },
                    ),
                    const SizedBox(width: 8),

                    // Cards vs Table switcher
                    SegmentedButton<String>(
                      segments: const [
                        ButtonSegment(value: 'cards', icon: Icon(Icons.grid_view_rounded, size: 13), label: Text('Cards', style: TextStyle(fontSize: 11))),
                        ButtonSegment(value: 'table', icon: Icon(Icons.table_rows_rounded, size: 13), label: Text('Table', style: TextStyle(fontSize: 11))),
                      ],
                      selected: {_viewType},
                      onSelectionChanged: (set) => setState(() => _viewType = set.first),
                      style: const ButtonStyle(visualDensity: VisualDensity.compact),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),

              // Journey Context Banner (matching website)
              if (_viewType == 'cards') ...[
                JourneyContextBanner(
                  journey: _journeyMeta,
                  traffic: _trafficMeta,
                  weather: _weatherMeta,
                ),
                const SizedBox(height: 12),
              ],
            ],

            // 4. Explainable AI & Top-K Routing Smart Ranker (Matching Website)
            if (_results != null && _recommendations.isNotEmpty) ...[
              ExplainableAiRankerCard(
                recommendations: _recommendations,
                results: _results!,
                selectedMode: _selectedMode,
                onSelectMode: (m) {
                  setState(() => _selectedMode = m);
                  _updateMapPoints();
                },
              ),
            ],

            // 6. Results Content
            if (_isLoading)
              const Center(child: Padding(padding: EdgeInsets.all(40), child: CircularProgressIndicator()))
            else if (_errorMessage != null)
              Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  color: AppTheme.red.withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppTheme.red.withValues(alpha: 0.3)),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.error_outline_rounded, color: AppTheme.red),
                    const SizedBox(width: 12),
                    Expanded(child: Text(_errorMessage!, style: TextStyle(fontSize: 13, color: textColor))),
                  ],
                ),
              )
            else if (_results != null) ...[
              if (_viewType == 'table')
                CompareTable(
                  results: _results!,
                  selectedMode: _selectedMode,
                  onSelectMode: (m) {
                    setState(() {
                      _selectedMode = m;
                      _viewType = 'cards';
                    });
                    _updateMapPoints();
                  },
                )
              else ...[
                ..._getSortedModes().map((m) {
                  final d = _results![m] as Map<String, dynamic>?;
                  if (d == null || d['available'] != true) return const SizedBox.shrink();

                  return ResultCard(
                    modeKey: m,
                    data: d,
                    isSelected: _selectedMode == m,
                    selectedBusNo: m == 'bmtc' ? _selectedBusNo : null,
                    source: _sourceController.text.trim(),
                    destination: _destController.text.trim(),
                    onSelect: () {
                      setState(() => _selectedMode = m);
                      _updateMapPoints();
                    },
                    selectedCabVehicle: _selectedCabVehicle,
                    onSelectCabVehicle: (v) {
                      setState(() => _selectedCabVehicle = v);
                      if (_selectedMode == 'cab') _updateMapPoints();
                    },
                    selectedMultimodalOption: _selectedMultimodalOption,
                    onSelectMultimodalOption: (opt) {
                      setState(() => _selectedMultimodalOption = opt);
                      if (_selectedMode == 'multimodal') _updateMapPoints();
                    },
                    onSaveJourney: () => _saveCurrentJourney(m, d),
                    onNavigate: () => _openDetailsScreen(d, m),
                    onViewTimeline: () => _openTimelineModal(d, m),
                    onSelectBus: (busNo) {
                      setState(() {
                        _selectedBusNo = busNo;
                        _results?['bmtc']?['bus_number'] = busNo;
                        _results?['bmtc']?['route'] = busNo;
                        _selectedMode = 'bmtc';
                      });
                      _updateMapPoints();
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Text('Selected BMTC bus $busNo! Route updated.'),
                          backgroundColor: AppTheme.bmtcColor,
                          duration: const Duration(seconds: 2),
                        ),
                      );
                    },
                  );
                }),
              ],
            ],
          ],
        );
      },
    ),
  ),
  floatingActionButton: FloatingActionButton.extended(
    backgroundColor: const Color(0xFF7C3AED),
    foregroundColor: Colors.white,
    elevation: 4,
    icon: const Icon(Icons.smart_toy_rounded, size: 20),
    label: const Text('AI Assistant', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 12)),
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
  ),
);
  }

  List<String> _getSortedModes() {
    final standard = ['bmtc', 'metro', 'cab', 'namma_yatri', 'uber', 'ola', 'rapido', 'car', 'multimodal', 'bicycle', 'walk'];
    if (_results != null) {
      for (final k in _results!.keys) {
        if (!standard.contains(k) && _results![k]?['available'] == true) {
          standard.add(k);
        }
      }
    }
    if (_recommendations.isEmpty) return standard;

    final sorted = <String>[];
    for (final r in _recommendations) {
      if (r is Map<String, dynamic> && r['mode'] != null) {
        sorted.add(r['mode'].toString());
      }
    }
    for (final s in standard) {
      if (!sorted.contains(s)) sorted.add(s);
    }
    return sorted;
  }

  Widget _buildProactiveOffer(String title, String subtitle, IconData icon, Color color, {String? buttonText, VoidCallback? onAccept}) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: color.withValues(alpha: 0.3)),
      ),
      child: Row(
        children: [
          Icon(icon, color: color, size: 24),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: TextStyle(fontSize: 13, fontWeight: FontWeight.bold, color: color)),
                const SizedBox(height: 2),
                Text(subtitle, style: const TextStyle(fontSize: 11, color: Colors.grey)),
              ],
            ),
          ),
          if (buttonText != null && onAccept != null) ...[
            const SizedBox(width: 8),
            ElevatedButton(
              style: ElevatedButton.styleFrom(
                backgroundColor: color,
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                elevation: 0,
              ),
              onPressed: onAccept,
              child: Text(
                buttonText,
                style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w900),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
