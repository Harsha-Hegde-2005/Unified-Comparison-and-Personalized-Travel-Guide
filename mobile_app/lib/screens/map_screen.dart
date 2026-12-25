import 'dart:async';
import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart' as fm;
import 'package:geolocator/geolocator.dart';
import 'package:latlong2/latlong.dart' as ll;
import '../services/api_service.dart';
import '../services/live_bus_service.dart';
import '../services/map_theme_service.dart';
import '../theme.dart';
import '../widgets/app_settings_modal.dart';

class MapScreen extends StatefulWidget {
  final ValueNotifier<String> mapStyleNotifier;
  final ValueNotifier<String> mapProviderNotifier;

  const MapScreen({
    super.key,
    required this.mapStyleNotifier,
    required this.mapProviderNotifier,
  });

  @override
  State<MapScreen> createState() => _MapScreenState();
}

class _MapScreenState extends State<MapScreen> {
  final fm.MapController _mapController = fm.MapController();
  final TextEditingController _busSearchCtrl = TextEditingController();
  final FocusNode _searchFocus = FocusNode();

  ll.LatLng _centerLL = const ll.LatLng(12.9716, 77.5946);
  ll.LatLng? _userGps;

  String _activeBusFilter = ''; // empty => nearby mode; non-empty => strictly buses for this bus number
  List<Map<String, dynamic>> _liveBuses = [];
  List<ll.LatLng> _corridorPolyline = [];
  List<String> _routeSuggestions = [];
  Map<String, dynamic>? _selectedBus;

  bool _loading = false;
  bool _autoRefresh = true;
  int? _feedAgeSec;
  String? _statusMessage;
  Timer? _pollTimer;
  Timer? _suggestDebounce;

  static const List<String> _popularBuses = [
    '500-D',
    '335-E',
    '410-AB',
    'KIA-8',
    '600-F',
    'V-335E',
    '365',
    '201',
  ];

  @override
  void initState() {
    super.initState();
    widget.mapStyleNotifier.addListener(_onStyleChanged);
    widget.mapProviderNotifier.addListener(_onStyleChanged);
    MapThemeService.mapStyleNotifier.addListener(_onStyleChanged);
    MapThemeService.mapProviderNotifier.addListener(_onStyleChanged);

    LiveBusService.ensureIndexLoaded();
    _initLocationAndLoad();
    _pollTimer = Timer.periodic(const Duration(seconds: 10), (_) {
      if (_autoRefresh && mounted) {
        _refreshRadar(silent: true);
      }
    });
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    _suggestDebounce?.cancel();
    _busSearchCtrl.dispose();
    _searchFocus.dispose();
    widget.mapStyleNotifier.removeListener(_onStyleChanged);
    widget.mapProviderNotifier.removeListener(_onStyleChanged);
    MapThemeService.mapStyleNotifier.removeListener(_onStyleChanged);
    MapThemeService.mapProviderNotifier.removeListener(_onStyleChanged);
    super.dispose();
  }

  void _onStyleChanged() {
    if (mounted) setState(() {});
  }

  Future<void> _initLocationAndLoad() async {
    try {
      final enabled = await Geolocator.isLocationServiceEnabled();
      if (enabled) {
        var perm = await Geolocator.checkPermission();
        if (perm == LocationPermission.denied) {
          perm = await Geolocator.requestPermission();
        }
        if (perm == LocationPermission.always || perm == LocationPermission.whileInUse) {
          final pos = await Geolocator.getCurrentPosition(
            locationSettings: const LocationSettings(
              accuracy: LocationAccuracy.high,
              timeLimit: Duration(seconds: 6),
            ),
          );
          if (mounted) {
            _userGps = ll.LatLng(pos.latitude, pos.longitude);
            _centerLL = _userGps!;
          }
        }
      }
    } catch (_) {}

    await _refreshRadar();
  }

  Future<void> _onSearchChanged(String raw) async {
    _suggestDebounce?.cancel();
    final q = raw.trim();
    if (q.isEmpty) {
      setState(() => _routeSuggestions = []);
      return;
    }
    _suggestDebounce = Timer(const Duration(milliseconds: 140), () async {
      final list = await LiveBusService.suggestRouteNumbers(q);
      if (!mounted) return;
      setState(() {
        _routeSuggestions = _searchFocus.hasFocus ? list : [];
      });
    });
  }

  Future<void> _applyBusFilter(String busNumber) async {
    final clean = busNumber.trim().toUpperCase();
    _searchFocus.unfocus();
    setState(() {
      _busSearchCtrl.text = clean;
      _activeBusFilter = clean;
      _routeSuggestions = [];
      _selectedBus = null;
      _corridorPolyline = [];
      _loading = true;
      _statusMessage = null;
    });

    await Future.wait([
      _refreshRadar(force: true, fitToResults: true),
      if (clean.isNotEmpty) _loadBusCorridor(clean),
    ]);
  }

  void _clearFilterToNearby() {
    _searchFocus.unfocus();
    setState(() {
      _busSearchCtrl.clear();
      _activeBusFilter = '';
      _routeSuggestions = [];
      _selectedBus = null;
      _corridorPolyline = [];
      _loading = true;
    });
    _refreshRadar(force: true, fitToResults: true);
  }

  Future<void> _loadBusCorridor(String busNo) async {
    try {
      final res = await ApiService.fetchRouteDetails(busNo);
      final stops = (res?['stops'] as List<dynamic>?)?.cast<String>() ?? [];
      if (stops.isEmpty) return;

      // Sample up to 35 stops cleanly for fast map polyline rendering
      final uniqueStops = <String>[];
      for (final s in stops) {
        if (uniqueStops.isEmpty || uniqueStops.last != s) {
          uniqueStops.add(s);
        }
      }
      final coordsRes = await ApiService.fetchStopCoords(uniqueStops.take(40).toList());
      final coords = coordsRes?['coordinates'] as Map<String, dynamic>? ?? {};

      final pts = <ll.LatLng>[];
      for (final s in uniqueStops) {
        final c = coords[s];
        if (c is Map<String, dynamic>) {
          final lat = (c['lat'] as num?)?.toDouble();
          final lng = (c['lng'] as num?)?.toDouble();
          if (lat != null && lng != null) {
            pts.add(ll.LatLng(lat, lng));
          }
        }
      }
      if (mounted && _activeBusFilter == busNo && pts.length >= 2) {
        setState(() {
          _corridorPolyline = pts;
        });
        if (_liveBuses.isEmpty) {
          _fitPoints(pts);
        }
      }
    } catch (_) {}
  }

  Future<void> _refreshRadar({bool force = false, bool silent = false, bool fitToResults = false}) async {
    if (!silent && mounted) {
      setState(() {
        _loading = true;
        _statusMessage = null;
      });
    }

    try {
      Map<String, dynamic> res;
      if (_activeBusFilter.isNotEmpty) {
        res = await LiveBusService.fetchLiveBusesByNumber(
          _activeBusFilter,
          forceRefresh: force,
        );
      } else {
        final ref = _userGps ?? _centerLL;
        res = await LiveBusService.fetchNearbyBuses(
          ref.latitude,
          ref.longitude,
          radiusKm: 2.5,
          limit: 30,
          forceRefresh: force,
        );
      }

      if (!mounted) return;
      final rawBuses = (res['buses'] as List<dynamic>? ?? [])
          .whereType<Map<String, dynamic>>()
          .toList();

      setState(() {
        _liveBuses = rawBuses;
        _feedAgeSec = (res['feed_age_sec'] as num?)?.toInt();
        _loading = false;
        if (rawBuses.isEmpty) {
          _statusMessage = _activeBusFilter.isNotEmpty
              ? 'No active GPS buses currently broadcasting for $_activeBusFilter.'
              : 'No active BMTC buses detected nearby right now. Search any bus number above.';
        } else {
          _statusMessage = null;
        }
        if (_selectedBus != null) {
          final selId = _selectedBus!['vehicle_id'];
          final updated = rawBuses.where((b) => b['vehicle_id'] == selId).toList();
          _selectedBus = updated.isNotEmpty ? updated.first : null;
        }
      });

      if (fitToResults && rawBuses.isNotEmpty) {
        final pts = rawBuses
            .map((b) => ll.LatLng((b['lat'] as num).toDouble(), (b['lng'] as num).toDouble()))
            .toList();
        if (pts.length == 1) {
          _moveCamera(pts.first, 14.8);
        } else {
          _fitPoints(pts);
        }
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _loading = false;
          _statusMessage = 'Unable to refresh live feed. Tap refresh to retry.';
        });
      }
    }
  }

  void _moveCamera(ll.LatLng target, double zoom) {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      try {
        _mapController.move(target, zoom);
      } catch (_) {}
    });
  }

  void _fitPoints(List<ll.LatLng> pts) {
    if (pts.isEmpty) return;
    if (pts.length == 1) {
      _moveCamera(pts.first, 14.5);
      return;
    }
    WidgetsBinding.instance.addPostFrameCallback((_) {
      try {
        final bounds = fm.LatLngBounds.fromPoints(pts);
        _mapController.fitCamera(
          fm.CameraFit.bounds(
            bounds: bounds,
            padding: const EdgeInsets.fromLTRB(48, 175, 48, 210),
            maxZoom: 15.5,
          ),
        );
      } catch (_) {}
    });
  }

  String _getTileUrl(bool isDark) {
    final provider = MapThemeService.mapProvider;
    final style = MapThemeService.mapStyle;
    final effStyle = style.isNotEmpty ? style : (isDark ? 'dark' : 'standard');

    if (provider == 'osm') {
      if (effStyle == 'dark') {
        return 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}';
      }
      if (effStyle == 'satellite') {
        return 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
      }
      if (effStyle == 'terrain') {
        return 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png';
      }
      return 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
    }

    if (effStyle == 'dark') {
      return 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}';
    }
    if (effStyle == 'satellite') {
      return 'https://mt1.google.com/vt/lyrs=s,h&x={x}&y={y}&z={z}&scale=2&hl=en';
    }
    if (effStyle == 'terrain') {
      return 'https://mt1.google.com/vt/lyrs=p&x={x}&y={y}&z={z}&scale=2&hl=en';
    }
    return 'https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}&scale=2&hl=en';
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBgColor = isDark ? const Color(0xFF181B26) : Colors.white;
    final borderColor = AppTheme.getBorder(isDark);
    final textColor = AppTheme.getText(isDark);
    final mutedColor = AppTheme.getMuted(isDark);
    final effDark = (MapThemeService.mapStyle == 'dark') || (MapThemeService.mapStyle.isEmpty && isDark);

    final tileLayer = fm.TileLayer(
      urlTemplate: _getTileUrl(isDark),
      subdomains: const ['a', 'b', 'c'],
      userAgentPackageName: 'com.bmtc.unified',
    );

    final styledTileLayer = effDark
        ? ColorFiltered(
            colorFilter: const ColorFilter.matrix(<double>[
              -0.75, 0, 0, 0, 225,
              0, -0.75, 0, 0, 225,
              0, 0, -0.75, 0, 225,
              0, 0, 0, 1.0, 0,
            ]),
            child: tileLayer,
          )
        : tileLayer;

    final markers = <fm.Marker>[];

    // User's live GPS dot
    if (_userGps != null) {
      markers.add(
        fm.Marker(
          point: _userGps!,
          width: 26,
          height: 26,
          child: Container(
            decoration: BoxDecoration(
              color: const Color(0xFF3B82F6).withValues(alpha: 0.25),
              shape: BoxShape.circle,
            ),
            child: Center(
              child: Container(
                width: 13,
                height: 13,
                decoration: BoxDecoration(
                  color: const Color(0xFF3B82F6),
                  shape: BoxShape.circle,
                  border: Border.all(color: Colors.white, width: 2.2),
                ),
              ),
            ),
          ),
        ),
      );
    }

    // Filtered live bus markers ONLY
    for (final bus in _liveBuses) {
      final bLat = (bus['lat'] as num?)?.toDouble();
      final bLng = (bus['lng'] as num?)?.toDouble();
      if (bLat == null || bLng == null) continue;

      final vid = bus['vehicle_id']?.toString() ?? '';
      final plate = bus['vehicle_label']?.toString() ?? vid;
      final routeShort = bus['route_short_name']?.toString() ?? _activeBusFilter;
      final bearing = (bus['bearing'] as num?)?.toDouble();
      final ageSec = (bus['last_seen_sec_ago'] as num?)?.toInt() ?? 0;
      final isSelected = _selectedBus != null && _selectedBus!['vehicle_id'] == vid;
      final isStale = ageSec > 180;
      final markerColor = isSelected
          ? const Color(0xFFF59E0B)
          : (isStale ? const Color(0xFF64748B) : const Color(0xFF10B981));

      markers.add(
        fm.Marker(
          point: ll.LatLng(bLat, bLng),
          width: 112,
          height: 56,
          alignment: Alignment.center,
          child: GestureDetector(
            onTap: () {
              setState(() => _selectedBus = bus);
              _moveCamera(ll.LatLng(bLat, bLng), math.max(_mapController.camera.zoom, 14.8));
            },
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                  decoration: BoxDecoration(
                    color: isSelected ? const Color(0xFFF59E0B) : const Color(0xFF0F172A).withValues(alpha: 0.92),
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: markerColor, width: 1.2),
                    boxShadow: const [BoxShadow(color: Colors.black38, blurRadius: 4)],
                  ),
                  child: Text(
                    routeShort.isNotEmpty ? '$routeShort · $plate' : plate,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 9.5,
                      fontWeight: FontWeight.w900,
                      color: isSelected ? Colors.black : Colors.white,
                    ),
                  ),
                ),
                const SizedBox(height: 2),
                Stack(
                  alignment: Alignment.center,
                  children: [
                    if (bearing != null)
                      Transform.rotate(
                        angle: bearing * math.pi / 180.0,
                        child: Icon(
                          Icons.navigation_rounded,
                          size: isSelected ? 30 : 25,
                          color: markerColor,
                        ),
                      )
                    else
                      Container(
                        width: isSelected ? 26 : 22,
                        height: isSelected ? 26 : 22,
                        decoration: BoxDecoration(
                          color: markerColor,
                          shape: BoxShape.circle,
                          border: Border.all(color: Colors.white, width: 2),
                          boxShadow: [
                            BoxShadow(color: markerColor.withValues(alpha: 0.45), blurRadius: 8, spreadRadius: 1),
                          ],
                        ),
                        child: const Icon(Icons.directions_bus_rounded, color: Colors.white, size: 13),
                      ),
                  ],
                ),
              ],
            ),
          ),
        ),
      );
    }

    return Scaffold(
      body: Stack(
        children: [
          // ── Map Canvas ──
          Positioned.fill(
            child: fm.FlutterMap(
              mapController: _mapController,
              options: fm.MapOptions(
                initialCenter: _centerLL,
                initialZoom: 12.6,
                onTap: (_, _) {
                  if (_searchFocus.hasFocus) _searchFocus.unfocus();
                  if (_routeSuggestions.isNotEmpty) {
                    setState(() => _routeSuggestions = []);
                  }
                },
              ),
              children: [
                styledTileLayer,
                if (_corridorPolyline.length >= 2)
                  fm.PolylineLayer(
                    polylines: [
                      fm.Polyline(
                        points: _corridorPolyline,
                        color: const Color(0xFF38BDF8).withValues(alpha: 0.85),
                        strokeWidth: 4.5,
                      ),
                    ],
                  ),
                fm.MarkerLayer(markers: markers),
              ],
            ),
          ),

          // ── Top Floating Live Radar Controls ──
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            child: SafeArea(
              bottom: false,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(12, 10, 12, 0),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Row(
                      children: [
                        Material(
                          color: cardBgColor,
                          elevation: 6,
                          shape: const CircleBorder(),
                          child: IconButton(
                            icon: const Icon(Icons.arrow_back_ios_new_rounded, size: 18),
                            tooltip: 'Back to Home',
                            onPressed: () => Navigator.of(context).maybePop(),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Material(
                            color: cardBgColor,
                            elevation: 6,
                            borderRadius: BorderRadius.circular(24),
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 2),
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(24),
                                border: Border.all(
                                  color: _activeBusFilter.isNotEmpty
                                      ? const Color(0xFF10B981)
                                      : borderColor,
                                ),
                              ),
                              child: Row(
                                children: [
                                  const Icon(Icons.radar_rounded, color: Color(0xFF10B981), size: 19),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: TextField(
                                      controller: _busSearchCtrl,
                                      focusNode: _searchFocus,
                                      textCapitalization: TextCapitalization.characters,
                                      textInputAction: TextInputAction.search,
                                      style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700, color: textColor),
                                      decoration: InputDecoration(
                                        hintText: 'Enter bus no (e.g. 500-D, 335-E)...',
                                        hintStyle: TextStyle(fontSize: 12, color: mutedColor, fontWeight: FontWeight.w500),
                                        border: InputBorder.none,
                                        isDense: true,
                                        contentPadding: const EdgeInsets.symmetric(vertical: 10),
                                      ),
                                      onChanged: _onSearchChanged,
                                      onSubmitted: (val) => _applyBusFilter(val),
                                    ),
                                  ),
                                  if (_busSearchCtrl.text.isNotEmpty || _activeBusFilter.isNotEmpty)
                                    IconButton(
                                      icon: const Icon(Icons.close_rounded, size: 18),
                                      tooltip: 'Show all nearby buses',
                                      constraints: const BoxConstraints(),
                                      padding: const EdgeInsets.all(6),
                                      onPressed: _clearFilterToNearby,
                                    ),
                                  InkWell(
                                    onTap: () => _applyBusFilter(_busSearchCtrl.text),
                                    borderRadius: BorderRadius.circular(16),
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                                      decoration: BoxDecoration(
                                        color: const Color(0xFF10B981),
                                        borderRadius: BorderRadius.circular(16),
                                      ),
                                      child: const Text(
                                        'Track',
                                        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: Colors.white),
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 6),
                        Material(
                          color: cardBgColor,
                          elevation: 6,
                          shape: const CircleBorder(),
                          child: IconButton(
                            icon: _loading
                                ? const SizedBox(
                                    width: 17,
                                    height: 17,
                                    child: CircularProgressIndicator(strokeWidth: 2, color: Color(0xFF10B981)),
                                  )
                                : const Icon(Icons.refresh_rounded, size: 20, color: Color(0xFF10B981)),
                            tooltip: 'Refresh Live Feed',
                            onPressed: () => _refreshRadar(force: true),
                          ),
                        ),
                      ],
                    ),

                    // Autocomplete dropdown for Bus Route Numbers
                    if (_routeSuggestions.isNotEmpty)
                      Container(
                        margin: const EdgeInsets.only(top: 6, left: 48, right: 44),
                        constraints: const BoxConstraints(maxHeight: 200),
                        decoration: BoxDecoration(
                          color: cardBgColor,
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(color: borderColor),
                          boxShadow: const [BoxShadow(color: Colors.black26, blurRadius: 10)],
                        ),
                        child: ListView.separated(
                          shrinkWrap: true,
                          padding: const EdgeInsets.symmetric(vertical: 4),
                          itemCount: _routeSuggestions.length,
                          separatorBuilder: (_, _) => Divider(height: 1, color: borderColor),
                          itemBuilder: (_, idx) {
                            final r = _routeSuggestions[idx];
                            return ListTile(
                              dense: true,
                              leading: const Icon(Icons.directions_bus_rounded, size: 18, color: Color(0xFF10B981)),
                              title: Text(r, style: TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: textColor)),
                              trailing: const Text('Track Live →', style: TextStyle(fontSize: 11, color: Color(0xFF10B981), fontWeight: FontWeight.w700)),
                              onTap: () => _applyBusFilter(r),
                            );
                          },
                        ),
                      ),

                    // Quick Bus Number Chips + Map Controls
                    if (_routeSuggestions.isEmpty)
                      Padding(
                        padding: const EdgeInsets.only(top: 8),
                        child: SizedBox(
                          height: 34,
                          child: ListView(
                            scrollDirection: Axis.horizontal,
                            children: [
                              _RadarChip(
                                label: 'Nearby',
                                selected: _activeBusFilter.isEmpty,
                                icon: Icons.my_location_rounded,
                                onTap: _clearFilterToNearby,
                              ),
                              ..._popularBuses.map((bus) => _RadarChip(
                                    label: bus,
                                    selected: LiveBusService.normRouteKey(_activeBusFilter) ==
                                        LiveBusService.normRouteKey(bus),
                                    onTap: () => _applyBusFilter(bus),
                                  )),
                              _RadarChip(
                                label: _autoRefresh ? 'Live 10s' : 'Paused',
                                selected: _autoRefresh,
                                icon: _autoRefresh ? Icons.sensors_rounded : Icons.pause_circle_outline_rounded,
                                onTap: () => setState(() => _autoRefresh = !_autoRefresh),
                              ),
                              _RadarChip(
                                label: 'Style',
                                selected: false,
                                icon: Icons.layers_rounded,
                                onTap: () => showAppSettingsModal(context),
                              ),
                            ],
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ),

          // ── Zoom + Re-center Controls ──
          Positioned(
            bottom: _liveBuses.isNotEmpty ? 168 : 98,
            right: 12,
            child: Column(
              children: [
                FloatingActionButton.small(
                  heroTag: 'radar_center',
                  backgroundColor: cardBgColor,
                  child: const Icon(Icons.my_location_rounded, size: 18, color: Color(0xFF3B82F6)),
                  onPressed: () {
                    final target = _userGps ?? _centerLL;
                    _moveCamera(target, 14.5);
                  },
                ),
                const SizedBox(height: 6),
                FloatingActionButton.small(
                  heroTag: 'radar_zoom_in',
                  backgroundColor: cardBgColor,
                  child: const Icon(Icons.add, size: 18),
                  onPressed: () {
                    try {
                      _mapController.move(_mapController.camera.center, _mapController.camera.zoom + 1.0);
                    } catch (_) {}
                  },
                ),
                const SizedBox(height: 6),
                FloatingActionButton.small(
                  heroTag: 'radar_zoom_out',
                  backgroundColor: cardBgColor,
                  child: const Icon(Icons.remove, size: 18),
                  onPressed: () {
                    try {
                      _mapController.move(_mapController.camera.center, _mapController.camera.zoom - 1.0);
                    } catch (_) {}
                  },
                ),
              ],
            ),
          ),

          // ── Bottom Live Bus Telemetry Dock ──
          Positioned(
            left: 12,
            right: 12,
            bottom: 14,
            child: SafeArea(
              top: false,
              child: Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: cardBgColor.withValues(alpha: 0.96),
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(
                    color: _activeBusFilter.isNotEmpty
                        ? const Color(0xFF10B981).withValues(alpha: 0.45)
                        : borderColor,
                  ),
                  boxShadow: const [BoxShadow(color: Colors.black38, blurRadius: 14, offset: Offset(0, 6))],
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          width: 9,
                          height: 9,
                          decoration: BoxDecoration(
                            color: _liveBuses.isNotEmpty ? const Color(0xFF10B981) : Colors.amber,
                            shape: BoxShape.circle,
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            _activeBusFilter.isNotEmpty
                                ? 'Route $_activeBusFilter · ${_liveBuses.length} Live Bus${_liveBuses.length == 1 ? '' : 'es'}'
                                : 'Nearby BMTC Radar · ${_liveBuses.length} Active',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(fontSize: 13, fontWeight: FontWeight.w900, color: textColor),
                          ),
                        ),
                        if (_feedAgeSec != null)
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                            decoration: BoxDecoration(
                              color: const Color(0xFF10B981).withValues(alpha: 0.14),
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: Text(
                              'Feed ${_feedAgeSec}s ago',
                              style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: Color(0xFF10B981)),
                            ),
                          ),
                      ],
                    ),
                    if (_statusMessage != null) ...[
                      const SizedBox(height: 6),
                      Text(
                        _statusMessage!,
                        style: TextStyle(fontSize: 11.5, color: mutedColor, fontWeight: FontWeight.w500),
                      ),
                    ],
                    if (_liveBuses.isNotEmpty) ...[
                      const SizedBox(height: 10),
                      SizedBox(
                        height: 82,
                        child: ListView.separated(
                          scrollDirection: Axis.horizontal,
                          itemCount: _liveBuses.length,
                          separatorBuilder: (_, _) => const SizedBox(width: 8),
                          itemBuilder: (_, idx) {
                            final b = _liveBuses[idx];
                            final vid = b['vehicle_id']?.toString() ?? '';
                            final plate = b['vehicle_label']?.toString() ?? vid;
                            final rName = b['route_short_name']?.toString() ?? '';
                            final curStop = b['current_stop_name']?.toString() ?? '';
                            final longName = b['route_long_name']?.toString() ?? '';
                            final speed = (b['speed_kmh'] as num?)?.toDouble();
                            final age = (b['last_seen_sec_ago'] as num?)?.toInt() ?? 0;
                            final distKm = (b['distance_km'] as num?)?.toDouble();
                            final selected = _selectedBus != null && _selectedBus!['vehicle_id'] == vid;

                            return InkWell(
                              onTap: () {
                                setState(() => _selectedBus = b);
                                _moveCamera(
                                  ll.LatLng((b['lat'] as num).toDouble(), (b['lng'] as num).toDouble()),
                                  15.4,
                                );
                              },
                              borderRadius: BorderRadius.circular(14),
                              child: Container(
                                width: 195,
                                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                                decoration: BoxDecoration(
                                  color: selected
                                      ? const Color(0xFF10B981).withValues(alpha: 0.16)
                                      : (isDark ? const Color(0xFF0F1118) : const Color(0xFFF3F4F6)),
                                  borderRadius: BorderRadius.circular(14),
                                  border: Border.all(
                                    color: selected ? const Color(0xFF10B981) : borderColor,
                                    width: selected ? 1.5 : 1,
                                  ),
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  children: [
                                    Row(
                                      children: [
                                        Container(
                                          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                          decoration: BoxDecoration(
                                            color: AppTheme.bmtcColor,
                                            borderRadius: BorderRadius.circular(6),
                                          ),
                                          child: Text(
                                            rName.isNotEmpty ? rName : 'BMTC',
                                            style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w900, color: Colors.white),
                                          ),
                                        ),
                                        const SizedBox(width: 6),
                                        Expanded(
                                          child: Text(
                                            plate,
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                            style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: textColor),
                                          ),
                                        ),
                                      ],
                                    ),
                                    Text(
                                      curStop.isNotEmpty
                                          ? 'Near $curStop'
                                          : (longName.isNotEmpty ? longName : 'Live GPS position'),
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: mutedColor),
                                    ),
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                      children: [
                                        Text(
                                          speed != null
                                              ? '${speed.toStringAsFixed(0)} km/h'
                                              : (distKm != null ? '${distKm.toStringAsFixed(1)} km away' : 'Live ping'),
                                          style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: Color(0xFF10B981)),
                                        ),
                                        Text(
                                          '${age}s ago',
                                          style: TextStyle(fontSize: 10, color: mutedColor),
                                        ),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                            );
                          },
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _RadarChip extends StatelessWidget {
  final String label;
  final bool selected;
  final IconData? icon;
  final VoidCallback onTap;

  const _RadarChip({
    required this.label,
    required this.selected,
    this.icon,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Padding(
      padding: const EdgeInsets.only(right: 6),
      child: Material(
        color: selected
            ? const Color(0xFF10B981)
            : (isDark ? const Color(0xFF181B26).withValues(alpha: 0.94) : Colors.white),
        elevation: 4,
        borderRadius: BorderRadius.circular(18),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(18),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 6),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(18),
              border: Border.all(
                color: selected ? const Color(0xFF10B981) : AppTheme.getBorder(isDark),
              ),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (icon != null) ...[
                  Icon(icon, size: 13, color: selected ? Colors.white : const Color(0xFF10B981)),
                  const SizedBox(width: 4),
                ],
                Text(
                  label,
                  style: TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w800,
                    color: selected ? Colors.white : AppTheme.getText(isDark),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
