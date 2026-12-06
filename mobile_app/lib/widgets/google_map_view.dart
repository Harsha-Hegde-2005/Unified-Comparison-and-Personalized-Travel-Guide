import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart' as fm;
import 'package:latlong2/latlong.dart' as ll;
import '../services/map_theme_service.dart';
import '../theme.dart';

enum GoogleMapStyle { roadmap, traffic, satellite, terrain }

class GoogleMapView extends StatefulWidget {
  final List<ll.LatLng> points;
  final List<Map<String, dynamic>>? segmentPolylines;
  final ll.LatLng? srcPoint;
  final ll.LatLng? dstPoint;
  final ll.LatLng? liveGpsPoint;
  final double? liveGpsProgress;
  final List<Map<String, dynamic>> liveBuses;
  final Map<String, dynamic>? nearestLiveBus;
  final bool showLiveBuses;
  final GoogleMapStyle style;
  final Color routeColor;
  final String? startTitle;
  final String? endTitle;
  final double height;
  final bool interactive;

  const GoogleMapView({
    super.key,
    required this.points,
    this.segmentPolylines,
    this.srcPoint,
    this.dstPoint,
    this.liveGpsPoint,
    this.liveGpsProgress,
    this.liveBuses = const [],
    this.nearestLiveBus,
    this.showLiveBuses = true,
    this.style = GoogleMapStyle.roadmap,
    this.routeColor = AppTheme.bmtcColor,
    this.startTitle,
    this.endTitle,
    this.height = 220,
    this.interactive = true,
  });

  @override
  State<GoogleMapView> createState() => _GoogleMapViewState();
}

class _GoogleMapViewState extends State<GoogleMapView> {
  late fm.MapController _mapController;

  @override
  void initState() {
    super.initState();
    _mapController = fm.MapController();
    MapThemeService.mapStyleNotifier.addListener(_onMapThemeChanged);
    MapThemeService.mapProviderNotifier.addListener(_onMapThemeChanged);
  }

  void _onMapThemeChanged() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    MapThemeService.mapStyleNotifier.removeListener(_onMapThemeChanged);
    MapThemeService.mapProviderNotifier.removeListener(_onMapThemeChanged);
    super.dispose();
  }

  @override
  void didUpdateWidget(covariant GoogleMapView oldWidget) {
    super.didUpdateWidget(oldWidget);
    final allPoints = <ll.LatLng>[];
    allPoints.addAll(widget.points);

    if (widget.segmentPolylines != null) {
      for (final seg in widget.segmentPolylines!) {
        final segPts = (seg['points'] as List<dynamic>?)?.cast<ll.LatLng>() ?? [];
        allPoints.addAll(segPts);
      }
    }

    if (widget.srcPoint != null) allPoints.add(widget.srcPoint!);
    if (widget.dstPoint != null) allPoints.add(widget.dstPoint!);
    if (widget.liveGpsPoint != null) allPoints.add(widget.liveGpsPoint!);

    if (widget.liveGpsPoint != null && widget.liveGpsPoint != oldWidget.liveGpsPoint) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        try {
          _mapController.move(widget.liveGpsPoint!, _mapController.camera.zoom < 14 ? 16.0 : _mapController.camera.zoom);
        } catch (_) {}
      });
      return;
    }

    // Do not refit camera when only live bus markers refresh every 15s
    if (oldWidget.points == widget.points &&
        oldWidget.srcPoint == widget.srcPoint &&
        oldWidget.dstPoint == widget.dstPoint &&
        oldWidget.segmentPolylines == widget.segmentPolylines) {
      return;
    }

    if (allPoints.length >= 2) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        try {
          final bounds = fm.LatLngBounds.fromPoints(allPoints);
          _mapController.fitCamera(
            fm.CameraFit.bounds(bounds: bounds, padding: const EdgeInsets.all(32), maxZoom: 17),
          );
        } catch (_) {}
      });
    }
  }

  String _getTileUrl(bool isDark) {
    final style = MapThemeService.mapStyle;
    final provider = MapThemeService.mapProvider;

    final effectiveStyle = style.isNotEmpty
        ? style
        : (widget.style == GoogleMapStyle.satellite
            ? 'satellite'
            : (widget.style == GoogleMapStyle.terrain
                ? 'terrain'
                : (isDark ? 'dark' : 'standard')));

    if (provider == 'osm') {
      if (effectiveStyle == 'dark') {
        return 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}';
      } else if (effectiveStyle == 'satellite') {
        return 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
      } else if (effectiveStyle == 'terrain') {
        return 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png';
      } else {
        return 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
      }
    }

    if (effectiveStyle == 'dark') {
      return 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}';
    } else if (effectiveStyle == 'satellite') {
      return 'https://mt1.google.com/vt/lyrs=s,h&x={x}&y={y}&z={z}&scale=2&hl=en';
    } else if (effectiveStyle == 'terrain') {
      return 'https://mt1.google.com/vt/lyrs=p&x={x}&y={y}&z={z}&scale=2&hl=en';
    } else {
      return 'https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}&scale=2&hl=en';
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = AppTheme.getCard(isDark);
    final borderCol = AppTheme.getBorder(isDark);
    final textColor = AppTheme.getText(isDark);

    ll.LatLng initialCenter = const ll.LatLng(12.9716, 77.5946);
    if (widget.liveGpsPoint != null) {
      initialCenter = widget.liveGpsPoint!;
    } else if (widget.srcPoint != null) {
      initialCenter = widget.srcPoint!;
    } else if (widget.points.isNotEmpty) {
      initialCenter = widget.points.first;
    }

    final markers = <fm.Marker>[];
    final mapPolylines = <fm.Polyline>[];

    // Process Segment Polylines and Station Dots
    if (widget.segmentPolylines != null && widget.segmentPolylines!.isNotEmpty) {
      for (final seg in widget.segmentPolylines!) {
        final pts = (seg['points'] as List<dynamic>?)?.cast<ll.LatLng>() ?? [];
        final col = (seg['color'] as Color?) ?? widget.routeColor;
        final isWalk = seg['isWalk'] == true;

        if (pts.length >= 2) {
          mapPolylines.add(
            fm.Polyline(
              points: pts,
              strokeWidth: isWalk ? 4.0 : 6.0,
              color: col,
              isDotted: isWalk,
            ),
          );

        }
      }
    }

    if (mapPolylines.isEmpty && widget.points.length >= 2) {
      mapPolylines.add(
        fm.Polyline(
          points: widget.points,
          strokeWidth: 5.0,
          color: widget.routeColor,
        ),
      );
    }

    // Source Pin (Green) - Connected directly to polyline start
    final src = (mapPolylines.isNotEmpty && mapPolylines.first.points.isNotEmpty)
        ? mapPolylines.first.points.first
        : (widget.points.isNotEmpty ? widget.points.first : widget.srcPoint);
    if (src != null) {
      markers.add(
        fm.Marker(
          point: src,
          width: 32,
          height: 32,
          child: Container(
            decoration: BoxDecoration(
              color: AppTheme.green,
              shape: BoxShape.circle,
              border: Border.all(color: Colors.white, width: 2),
              boxShadow: const [BoxShadow(color: Colors.black26, blurRadius: 4)],
            ),
            child: const Icon(Icons.trip_origin_rounded, color: Colors.white, size: 16),
          ),
        ),
      );
    }

    // Destination Pin (Red) - Connected directly to polyline end
    final dst = (mapPolylines.isNotEmpty && mapPolylines.last.points.isNotEmpty)
        ? mapPolylines.last.points.last
        : (widget.points.isNotEmpty ? widget.points.last : widget.dstPoint);
    if (dst != null && dst != src) {
      markers.add(
        fm.Marker(
          point: dst,
          width: 32,
          height: 32,
          child: Container(
            decoration: BoxDecoration(
              color: AppTheme.red,
              shape: BoxShape.circle,
              border: Border.all(color: Colors.white, width: 2),
              boxShadow: const [BoxShadow(color: Colors.black26, blurRadius: 4)],
            ),
            child: const Icon(Icons.location_on_rounded, color: Colors.white, size: 18),
          ),
        ),
      );
    }

    // Live GPS Marker (Directional Navigation Arrow)
    if (widget.liveGpsPoint != null) {
      double arrowBearing = 0.0;
      if (widget.points.length >= 2) {
        final p1 = widget.liveGpsPoint!;
        final p2 = widget.dstPoint ?? widget.points.last;
        final dLng = (p2.longitude - p1.longitude) * 0.017453292519943295;
        final lat1 = p1.latitude * 0.017453292519943295;
        final lat2 = p2.latitude * 0.017453292519943295;
        final y = math.sin(dLng) * math.cos(lat2);
        final x = math.cos(lat1) * math.sin(lat2) - math.sin(lat1) * math.cos(lat2) * math.cos(dLng);
        arrowBearing = (math.atan2(y, x) * 57.29577951308232 + 360) % 360;
      }
      markers.add(
        fm.Marker(
          point: widget.liveGpsPoint!,
          width: 44,
          height: 44,
          child: Stack(
            alignment: Alignment.center,
            children: [
              Container(
                width: 42,
                height: 42,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: AppTheme.blue.withValues(alpha: 0.2),
                ),
              ),
              Transform.rotate(
                angle: arrowBearing * (3.141592653589793 / 180),
                child: Container(
                  width: 34,
                  height: 34,
                  decoration: BoxDecoration(
                    color: AppTheme.blue,
                    shape: BoxShape.circle,
                    border: Border.all(color: Colors.white, width: 2.2),
                    boxShadow: [
                      BoxShadow(
                        color: AppTheme.blue.withValues(alpha: 0.5),
                        blurRadius: 8,
                        spreadRadius: 2,
                      )
                    ],
                  ),
                  child: const Center(
                    child: Icon(Icons.navigation_rounded, color: Colors.white, size: 18),
                  ),
                ),
              ),
            ],
          ),
        ),
      );
    }

    // 4b. Live BMTC Bus Pins (approaching buses only — never plot wrong-direction clutter)
    final approachingLiveBuses = widget.liveBuses
        .where((b) => b['direction_status'] == 'approaching' || b['direction_status'] == 'en_route')
        .take(5)
        .toList();

    if (widget.showLiveBuses && approachingLiveBuses.isNotEmpty) {
      final recId = (widget.nearestLiveBus?['vehicle_id'] ?? widget.nearestLiveBus?['vehicle_label'])?.toString();
      for (final bus in approachingLiveBuses) {
        final bLat = (bus['lat'] as num?)?.toDouble();
        final bLng = (bus['lng'] as num?)?.toDouble();
        if (bLat == null || bLng == null) continue;
        final vid = (bus['vehicle_id'] ?? bus['vehicle_label'])?.toString();
        final isRec = bus['recommended'] == true || (recId != null && vid == recId);
        final Color pinColor = isRec ? const Color(0xFF059669) : AppTheme.bmtcColor;
        final routeLabel = (bus['route_short_name']?.toString() ?? 'BUS').split(' ').first;
        final etaVal = bus['eta_minutes'];
        final badgeTxt = etaVal != null ? '${isRec ? '★ ' : ''}$routeLabel · ${etaVal}m' : routeLabel;

        markers.add(
          fm.Marker(
            point: ll.LatLng(bLat, bLng),
            width: 118,
            height: 36,
            child: Center(
              child: GestureDetector(
                onTap: () {
                  final plate = bus['vehicle_label']?.toString() ?? 'Live';
                  final curStop = bus['current_stop_name']?.toString() ?? '';
                  final headsign = bus['headsign']?.toString() ?? '';
                  final stopsAway = bus['stops_away'];
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(
                      behavior: SnackBarBehavior.floating,
                      backgroundColor: pinColor,
                      duration: const Duration(seconds: 4),
                      content: Text(
                        '🚌 Bus $routeLabel ($plate) · ${etaVal != null ? '$etaVal min away' : 'Live'}'
                        '${stopsAway != null ? ' ($stopsAway stops)' : ''}'
                        '${curStop.isNotEmpty ? '\nNear: $curStop' : ''}'
                        '${headsign.isNotEmpty ? ' · Towards $headsign' : ''}',
                        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Colors.white),
                      ),
                    ),
                  );
                },
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  decoration: BoxDecoration(
                    color: pinColor,
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(color: Colors.white, width: 2.0),
                    boxShadow: [
                      BoxShadow(
                        color: pinColor.withValues(alpha: isRec ? 0.5 : 0.32),
                        blurRadius: isRec ? 10 : 5,
                        spreadRadius: isRec ? 2 : 0,
                      ),
                    ],
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(Icons.directions_bus_rounded, size: 12, color: Colors.white),
                      const SizedBox(width: 4),
                      Flexible(
                        child: Text(
                          badgeTxt,
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 10,
                            fontWeight: FontWeight.w800,
                          ),
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        );
      }
    }

    return ClipRRect(
      borderRadius: BorderRadius.circular(16),
      child: Container(
        height: widget.height,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: borderCol),
        ),
        child: Stack(
          children: [
            fm.FlutterMap(
              mapController: _mapController,
              options: fm.MapOptions(
                initialCenter: initialCenter,
                initialZoom: 13.0,
                interactionOptions: fm.InteractionOptions(
                  flags: widget.interactive ? fm.InteractiveFlag.all : fm.InteractiveFlag.none,
                ),
              ),
              children: [
                fm.TileLayer(
                  urlTemplate: _getTileUrl(isDark),
                  userAgentPackageName: 'com.google.maps.bmtc',
                  maxZoom: 20,
                  minZoom: 3,
                  maxNativeZoom: 19,
                  retinaMode: fm.RetinaMode.isHighDensity(context),
                ),
                if (mapPolylines.isNotEmpty)
                  fm.PolylineLayer(
                    polylines: mapPolylines,
                  ),
                if (markers.isNotEmpty) fm.MarkerLayer(markers: markers),
              ],
            ),

            // Google Maps Branding Badge
            Positioned(
              bottom: 8,
              left: 8,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: cardBg.withValues(alpha: 0.92),
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: borderCol),
                  boxShadow: const [BoxShadow(color: Colors.black12, blurRadius: 4)],
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Image.network(
                      'https://upload.wikimedia.org/wikipedia/commons/3/39/Google_Maps_icon_%282020%29.svg',
                      width: 14,
                      height: 14,
                      errorBuilder: (ctx, err, st) => const Icon(Icons.map_rounded, size: 14, color: AppTheme.blue),
                    ),
                    const SizedBox(width: 6),
                    const Text(
                      'Google Maps',
                      style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, letterSpacing: 0.2),
                    ),
                  ],
                ),
              ),
            ),

            // Live Navigation % Progress Indicator Bar
            if (widget.liveGpsProgress != null)
              Positioned(
                top: 8,
                left: 8,
                right: 8,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  decoration: BoxDecoration(
                    color: cardBg.withValues(alpha: 0.95),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: borderCol),
                    boxShadow: const [BoxShadow(color: Colors.black26, blurRadius: 6)],
                  ),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          const Row(
                            children: [
                              Icon(Icons.navigation_rounded, color: AppTheme.blue, size: 14),
                              SizedBox(width: 6),
                              Text('LIVE RIDE TRACKING', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: AppTheme.blue)),
                            ],
                          ),
                          Text(
                            '${widget.liveGpsProgress!.toStringAsFixed(0)}% COMPLETED',
                            style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w900, color: AppTheme.green),
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      ClipRRect(
                        borderRadius: BorderRadius.circular(4),
                        child: LinearProgressIndicator(
                          value: (widget.liveGpsProgress! / 100).clamp(0.0, 1.0),
                          backgroundColor: Colors.grey.shade300,
                          color: AppTheme.green,
                          minHeight: 6,
                        ),
                      ),
                    ],
                  ),
                ),
              ),

            // Interactive Floating Zoom & Recenter Control Buttons
            if (widget.interactive)
              Positioned(
                top: 8,
                right: 8,
                child: Column(
                  children: [
                    Container(
                      decoration: BoxDecoration(
                        color: cardBg.withValues(alpha: 0.95),
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: borderCol),
                        boxShadow: const [BoxShadow(color: Colors.black26, blurRadius: 4)],
                      ),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          IconButton(
                            constraints: const BoxConstraints(minWidth: 32, minHeight: 32),
                            padding: EdgeInsets.zero,
                            icon: const Icon(Icons.add_rounded, size: 18),
                            tooltip: 'Zoom In',
                            onPressed: () {
                              final currentZoom = _mapController.camera.zoom;
                              _mapController.move(_mapController.camera.center, currentZoom + 1.0);
                            },
                          ),
                          const Divider(height: 1, indent: 4, endIndent: 4),
                          IconButton(
                            constraints: const BoxConstraints(minWidth: 32, minHeight: 32),
                            padding: EdgeInsets.zero,
                            icon: const Icon(Icons.remove_rounded, size: 18),
                            tooltip: 'Zoom Out',
                            onPressed: () {
                              final currentZoom = _mapController.camera.zoom;
                              _mapController.move(_mapController.camera.center, currentZoom - 1.0);
                            },
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 6),
                    InkWell(
                      onTap: () {
                        if (widget.liveGpsPoint != null) {
                          _mapController.move(widget.liveGpsPoint!, 16.5);
                        } else if (widget.srcPoint != null) {
                          _mapController.move(widget.srcPoint!, 15.5);
                        } else if (widget.points.isNotEmpty) {
                          _mapController.move(widget.points.first, 15.5);
                        }
                      },
                      child: Container(
                        padding: const EdgeInsets.all(7),
                        decoration: BoxDecoration(
                          color: cardBg.withValues(alpha: 0.95),
                          shape: BoxShape.circle,
                          border: Border.all(
                            color: widget.liveGpsPoint != null ? AppTheme.blue : borderCol,
                            width: widget.liveGpsPoint != null ? 1.5 : 1.0,
                          ),
                          boxShadow: const [BoxShadow(color: Colors.black26, blurRadius: 4)],
                        ),
                        child: Icon(
                          Icons.my_location_rounded,
                          size: 18,
                          color: widget.liveGpsPoint != null ? AppTheme.blue : textColor,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            if (widget.showLiveBuses && approachingLiveBuses.isNotEmpty)
              Positioned(
                bottom: 10,
                left: 10,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                  decoration: BoxDecoration(
                    color: const Color(0xFF059669).withValues(alpha: 0.94),
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(color: Colors.white, width: 1.2),
                    boxShadow: const [BoxShadow(color: Colors.black26, blurRadius: 6)],
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(Icons.radar_rounded, size: 13, color: Colors.white),
                      const SizedBox(width: 5),
                      Text(
                        'LIVE · ${approachingLiveBuses.length} approaching',
                        style: const TextStyle(color: Colors.white, fontSize: 10.5, fontWeight: FontWeight.w800),
                      ),
                    ],
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
