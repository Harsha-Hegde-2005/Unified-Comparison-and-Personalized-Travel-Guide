import 'dart:async';
import 'package:flutter/material.dart';
import 'package:latlong2/latlong.dart' as ll;
import '../services/api_service.dart';
import '../theme.dart';
import '../widgets/compare_table.dart';
import '../widgets/explainable_ai_ranker.dart';
import '../widgets/google_map_view.dart';
import '../widgets/journey_context_banner.dart';
import '../widgets/linear_route_map.dart';
import '../widgets/modals.dart';
import '../widgets/result_card.dart';
import '../widgets/playstore_ui.dart';
import 'chat_screen.dart';
import 'route_details_screen.dart';

/// Button-navigated, non-bloated Results Screen matching the production web UI.
/// Pages:
///   0: Modes (interactive mode pills + focused ResultCard + pinned action bar)
///   1: AI Rank (JourneyContextBanner + ExplainableAiRankerCard)
///   2: Compare (Side-by-side comparison matrix)
///   3: Live Map (Interactive map + live BMTC radar + Linear timeline toggle)
class JourneyResultsScreen extends StatefulWidget {
  final String source;
  final String destination;
  final String time;
  final String preference;
  final int passengers;
  final Map<String, dynamic> results;
  final List<dynamic> recommendations;
  final Map<String, dynamic>? journeyMeta;
  final Map<String, dynamic>? trafficMeta;
  final Map<String, dynamic>? weatherMeta;
  final String initialSelectedMode;
  final Map<String, dynamic>? initialCabVehicle;
  final Map<String, dynamic>? initialMultimodalOption;
  final String? initialBusNo;
  final ll.LatLng? initialSrcCoord;
  final ll.LatLng? initialDstCoord;
  final ll.LatLng? liveUserGps;
  final List<Map<String, dynamic>> initialLiveBuses;
  final Map<String, dynamic>? initialNearestLiveBus;
  final void Function(String source, String destination)? onReplanFromAi;

  const JourneyResultsScreen({
    super.key,
    required this.source,
    required this.destination,
    required this.time,
    required this.preference,
    required this.passengers,
    required this.results,
    required this.recommendations,
    this.journeyMeta,
    this.trafficMeta,
    this.weatherMeta,
    required this.initialSelectedMode,
    this.initialCabVehicle,
    this.initialMultimodalOption,
    this.initialBusNo,
    this.initialSrcCoord,
    this.initialDstCoord,
    this.liveUserGps,
    this.initialLiveBuses = const [],
    this.initialNearestLiveBus,
    this.onReplanFromAi,
  });

  @override
  State<JourneyResultsScreen> createState() => _JourneyResultsScreenState();
}

class _JourneyResultsScreenState extends State<JourneyResultsScreen> {
  int _activePage = 0; // 0: Modes, 1: AI Rank, 2: Compare, 3: Live Map
  bool _mapShowTimeline = false;

  late String _selectedMode;
  Map<String, dynamic>? _selectedCabVehicle;
  Map<String, dynamic>? _selectedMultimodalOption;
  String? _selectedBusNo;

  ll.LatLng? _srcCoord;
  ll.LatLng? _dstCoord;
  List<ll.LatLng> _polylinePoints = [];
  List<Map<String, dynamic>> _segmentPolylines = [];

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
    _selectedMode = widget.initialSelectedMode;
    _selectedCabVehicle = widget.initialCabVehicle;
    _selectedMultimodalOption = widget.initialMultimodalOption;
    _selectedBusNo = widget.initialBusNo;
    _srcCoord = widget.initialSrcCoord;
    _dstCoord = widget.initialDstCoord;
    _liveBuses = List<Map<String, dynamic>>.from(widget.initialLiveBuses);
    _nearestLiveBus = widget.initialNearestLiveBus;

    _updateMapPoints();
    _startLiveBusPolling();
  }

  @override
  void dispose() {
    _liveBusTimer?.cancel();
    super.dispose();
  }

  ll.LatLng? _lookupKnownCoord(String query) {
    final lower = query.toLowerCase().trim();
    for (final e in _knownCoords.entries) {
      if (lower.contains(e.key) || e.key.contains(lower)) return e.value;
    }
    return null;
  }

  String _cleanStop(String s) => s.replaceAll(RegExp(r'\s*\([^)]*\)'), '').trim();

  void _startLiveBusPolling() {
    _liveBusTimer?.cancel();
    final routeNo = _selectedBusNo ??
        widget.results['bmtc']?['bus_number']?.toString() ??
        widget.results['bmtc']?['route']?.toString();
    if (routeNo == null || routeNo.isEmpty) return;
    final cleanRoute = routeNo.split('/').first.trim();

    Future<void> poll() async {
      final bmtc = widget.results['bmtc'] as Map<String, dynamic>?;
      final res = await ApiService.fetchLiveBusRoute(
        cleanRoute,
        boardStop: bmtc?['board_stop']?.toString() ?? _cleanStop(widget.source),
        alightStop: bmtc?['alight_stop']?.toString() ?? _cleanStop(widget.destination),
      );
      if (res != null && mounted) {
        final buses = (res['buses'] as List<dynamic>?)?.whereType<Map<String, dynamic>>().toList() ?? [];
        final rec = res['recommended_bus'] as Map<String, dynamic>?;
        setState(() {
          if (buses.isNotEmpty) _liveBuses = buses;
          if (rec != null) _nearestLiveBus = rec;
        });
      }
    }

    poll();
    _liveBusTimer = Timer.periodic(const Duration(seconds: 15), (_) => poll());
  }

  Future<void> _updateMapPoints() async {
    final rawModeData = widget.results[_selectedMode] as Map<String, dynamic>?;
    final modeData = (_selectedMode == 'cab' && _selectedCabVehicle != null)
        ? {
            ...?rawModeData,
            ..._selectedCabVehicle!,
            'segments': _selectedCabVehicle!['segments'] ?? rawModeData?['segments'],
          }
        : (_selectedMode == 'multimodal' && _selectedMultimodalOption != null)
            ? {
                ...?rawModeData,
                ..._selectedMultimodalOption!,
                'segments': _selectedMultimodalOption!['segments'] ?? rawModeData?['segments'],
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
    if (_srcCoord != null) {
      points.add(_srcCoord!);
    } else if (widget.source.isNotEmpty) {
      _srcCoord = await ApiService.geocodeHighPrecision(widget.source) ??
          _lookupKnownCoord(widget.source) ??
          const ll.LatLng(12.9767, 77.5713);
      points.add(_srcCoord!);
    }

    for (final s in uniqueStops) {
      final c = coords[s];
      if (c is Map<String, dynamic>) {
        final lat = (c['lat'] as num?)?.toDouble();
        final lng = (c['lng'] as num?)?.toDouble();
        if (lat != null && lng != null) {
          points.add(ll.LatLng(lat, lng));
        }
      }
    }

    if (_dstCoord != null) {
      points.add(_dstCoord!);
    } else if (widget.destination.isNotEmpty) {
      _dstCoord = await ApiService.geocodeHighPrecision(widget.destination) ??
          _lookupKnownCoord(widget.destination) ??
          const ll.LatLng(12.9784, 77.6408);
      points.add(_dstCoord!);
    }

    final List<Map<String, dynamic>> segPolylines = [];
    if (modeData != null && modeData['segments'] is List) {
      for (final seg in modeData['segments']) {
        if (seg is! Map<String, dynamic>) continue;
        final segType = seg['type']?.toString() ?? '';
        final routeName = seg['route']?.toString() ?? '';
        final isWalk = segType == 'walk' || routeName.toLowerCase().contains('walk');
        final isMetro = segType == 'metro' || routeName.toLowerCase().contains('line');
        final isCar = segType == 'car' || _selectedMode == 'car' || _selectedMode == 'two_wheeler';

        Color segColor = AppTheme.getModeColor(_selectedMode);
        if (isMetro) {
          final r = routeName.toLowerCase();
          if (r.contains('green')) {
            segColor = AppTheme.green;
          } else if (r.contains('purple')) {
            segColor = AppTheme.metroPurple;
          } else if (r.contains('yellow')) {
            segColor = AppTheme.yellow;
          } else if (r.contains('pink')) {
            segColor = const Color(0xFFEC4899);
          } else {
            segColor = AppTheme.metroColor;
          }
        } else if (isWalk) {
          segColor = Colors.grey.shade500;
        } else if (isCar) {
          segColor = AppTheme.blue;
        }

        final pts = <ll.LatLng>[];
        if (seg['from'] != null && coords[seg['from']] is Map) {
          final f = coords[seg['from']];
          final lat = (f['lat'] as num?)?.toDouble();
          final lng = (f['lng'] as num?)?.toDouble();
          if (lat != null && lng != null) pts.add(ll.LatLng(lat, lng));
        }
        if (seg['stops'] is List) {
          for (final s in seg['stops']) {
            final c = coords[s.toString()];
            if (c is Map) {
              final lat = (c['lat'] as num?)?.toDouble();
              final lng = (c['lng'] as num?)?.toDouble();
              if (lat != null && lng != null) pts.add(ll.LatLng(lat, lng));
            }
          }
        }
        if (seg['to'] != null && coords[seg['to']] is Map) {
          final t = coords[seg['to']];
          final lat = (t['lat'] as num?)?.toDouble();
          final lng = (t['lng'] as num?)?.toDouble();
          if (lat != null && lng != null) pts.add(ll.LatLng(lat, lng));
        }
        if (pts.length >= 2) {
          segPolylines.add({'points': pts, 'color': segColor, 'isWalk': isWalk});
        }
      }
    }

    if (mounted) {
      setState(() {
        _polylinePoints = points;
        _segmentPolylines = segPolylines;
      });
    }
  }

  List<String> _getAvailableModes() {
    final standard = ['bmtc', 'metro', 'cab', 'namma_yatri', 'uber', 'ola', 'rapido', 'car', 'multimodal', 'bicycle', 'walk'];
    for (final k in widget.results.keys) {
      if (!standard.contains(k) && widget.results[k]?['available'] == true) {
        standard.add(k);
      }
    }
    final ordered = <String>[];
    for (final r in widget.recommendations) {
      if (r is Map && r['mode'] != null) {
        final m = r['mode'].toString();
        if (widget.results[m]?['available'] == true && !ordered.contains(m)) {
          ordered.add(m);
        }
      }
    }
    for (final m in standard) {
      if (widget.results[m]?['available'] == true && !ordered.contains(m)) {
        ordered.add(m);
      }
    }
    return ordered;
  }

  Map<String, dynamic> _buildResolvedModeData(String mode, Map<String, dynamic> rawModeData) {
    if (mode == 'cab' && _selectedCabVehicle != null) {
      return {
        ...rawModeData,
        ..._selectedCabVehicle!,
        'mode': mode,
        'segments': _selectedCabVehicle!['segments'] ?? rawModeData['segments'],
        'guide': _selectedCabVehicle!['guide'] ?? rawModeData['guide'],
      };
    }
    if (mode == 'multimodal' && _selectedMultimodalOption != null) {
      return {
        ...rawModeData,
        ..._selectedMultimodalOption!,
        'mode': mode,
        'segments': _selectedMultimodalOption!['segments'] ?? rawModeData['segments'],
        'guide': _selectedMultimodalOption!['guide'] ?? rawModeData['guide'],
      };
    }
    if (mode == 'bmtc' && _selectedBusNo != null) {
      return {
        ...rawModeData,
        'mode': mode,
        'bus_number': _selectedBusNo,
        'route': _selectedBusNo,
      };
    }
    return {...rawModeData, 'mode': mode};
  }

  void _openDetailsScreen() {
    final raw = widget.results[_selectedMode] as Map<String, dynamic>?;
    if (raw == null) return;
    final resolved = _buildResolvedModeData(_selectedMode, raw);
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => RouteDetailsScreen(
          source: widget.source,
          destination: widget.destination,
          option: resolved,
          srcCoord: _srcCoord,
          dstCoord: _dstCoord,
        ),
      ),
    );
  }

  Future<void> _saveCurrentJourney() async {
    final raw = widget.results[_selectedMode] as Map<String, dynamic>?;
    if (raw == null) return;
    final resolved = _buildResolvedModeData(_selectedMode, raw);

    final nameCtrl = TextEditingController(text: '${widget.source} ➔ ${widget.destination}');
    final String? customName = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Save Route'),
        content: TextField(
          controller: nameCtrl,
          autofocus: true,
          decoration: const InputDecoration(
            labelText: 'Route Name',
            border: OutlineInputBorder(),
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
          ElevatedButton(onPressed: () => Navigator.pop(context, nameCtrl.text.trim()), child: const Text('Save')),
        ],
      ),
    );
    if (customName == null || customName.isEmpty) return;

    final success = await ApiService.saveJourney(
      fromStop: widget.source,
      toStop: widget.destination,
      mode: _selectedMode,
      cost: (resolved['cost'] as num?)?.toInt() ?? 0,
      duration: (resolved['time'] as num?)?.toInt() ?? 15,
      distance: (resolved['distance'] as num?)?.toDouble() ?? 5.0,
      isSaved: true,
      customName: customName,
    );
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(success ? 'Route saved to Saved Journeys!' : 'Please sign in to save routes.'),
          backgroundColor: success ? AppTheme.green : AppTheme.red,
        ),
      );
    }
  }

  void _openAllBusesModal() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => AllBusesModal(
        source: _cleanStop(widget.source),
        destination: _cleanStop(widget.destination),
        time: widget.time,
        onSelectBus: (busNo) {
          setState(() {
            _selectedBusNo = busNo;
            widget.results['bmtc']?['bus_number'] = busNo;
            widget.results['bmtc']?['route'] = busNo;
            _selectedMode = 'bmtc';
            _activePage = 0;
          });
          _updateMapPoints();
          _startLiveBusPolling();
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('Selected BMTC $busNo!'), backgroundColor: AppTheme.bmtcColor),
          );
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = AppTheme.getCard(isDark);
    final textColor = AppTheme.getText(isDark);
    final mutedColor = AppTheme.getMuted(isDark);
    final borderCol = AppTheme.getBorder(isDark);

    final modes = _getAvailableModes();
    if (!modes.contains(_selectedMode) && modes.isNotEmpty) {
      _selectedMode = modes.first;
    }

    final rawActive = widget.results[_selectedMode] as Map<String, dynamic>?;
    final distKm = (widget.results['car']?['distance'] as num?)?.toDouble() ??
        (widget.results['cab']?['distance'] as num?)?.toDouble() ??
        (widget.results['bmtc']?['distance'] as num?)?.toDouble() ??
        10.0;
    final busWait = (widget.results['bmtc']?['waiting_time'] as num?)?.toInt() ?? 5;

    return Scaffold(
      appBar: AppBar(
        leadingWidth: 78,
        leading: TextButton.icon(
          onPressed: () => Navigator.pop(context),
          icon: const Icon(Icons.arrow_back_ios_new_rounded, size: 14),
          label: const Text('Edit', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800)),
        ),
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              '${_cleanStop(widget.source)} → ${_cleanStop(widget.destination)}',
              style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
            Text(
              '${widget.time} · ${widget.preference.toUpperCase()} · ${widget.passengers} pax',
              style: TextStyle(fontSize: 10, color: mutedColor, fontWeight: FontWeight.w600),
            ),
          ],
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.access_time_rounded, size: 20, color: AppTheme.metroPurple),
            tooltip: 'Timetable',
            onPressed: () {
              showModalBottomSheet(
                context: context,
                isScrollControlled: true,
                backgroundColor: Colors.transparent,
                builder: (_) => TimetableModal(
                  initialSource: _cleanStop(widget.source),
                  initialDestination: _cleanStop(widget.destination),
                ),
              );
            },
          ),
          IconButton(
            icon: const Icon(Icons.bookmark_add_outlined, size: 20),
            tooltip: 'Save Route',
            onPressed: _saveCurrentJourney,
          ),
          IconButton(
            icon: const Icon(Icons.smart_toy_rounded, size: 20, color: Color(0xFF7C3AED)),
            tooltip: 'AI Copilot',
            onPressed: () {
              Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (_) => ChatScreen(
                    onPlanJourney: (route) {
                      Navigator.pop(context);
                      if (widget.onReplanFromAi != null) {
                        Navigator.pop(context);
                        widget.onReplanFromAi!(route['source'] ?? '', route['destination'] ?? '');
                      }
                    },
                  ),
                ),
              );
            },
          ),
        ],
      ),
      body: Column(
        children: [
          // Top 4-Page Navigation Switcher (Modes · AI Rank · Compare · Live Map)
          Container(
            padding: const EdgeInsets.fromLTRB(12, 8, 12, 8),
            decoration: BoxDecoration(
              color: cardBg,
              border: Border(bottom: BorderSide(color: borderCol)),
            ),
            child: Row(
              children: [
                _pageBtn(0, 'Modes', Icons.directions_transit_rounded, AppTheme.bmtcColor, isDark, textColor),
                const SizedBox(width: 6),
                _pageBtn(1, 'AI Rank', Icons.auto_awesome_rounded, const Color(0xFF8B5CF6), isDark, textColor),
                const SizedBox(width: 6),
                _pageBtn(2, 'Compare', Icons.table_chart_rounded, AppTheme.blue, isDark, textColor),
                const SizedBox(width: 6),
                _pageBtn(3, 'Live Map', Icons.map_rounded, AppTheme.green, isDark, textColor),
              ],
            ),
          ),

          // Active Sub-Page Viewport
          Expanded(
            child: IndexedStack(
              index: _activePage,
              children: [
                // PAGE 0: MODES (No endless vertical wall of stacked cards!)
                _buildModesPage(modes, rawActive, distKm, busWait, isDark, cardBg, textColor, mutedColor, borderCol),

                // PAGE 1: AI RANK
                SingleChildScrollView(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    children: [
                      JourneyContextBanner(
                        journey: widget.journeyMeta,
                        traffic: widget.trafficMeta,
                        weather: widget.weatherMeta,
                      ),
                      const SizedBox(height: 12),
                      ExplainableAiRankerCard(
                        recommendations: widget.recommendations,
                        results: widget.results,
                        selectedMode: _selectedMode,
                        onSelectMode: (m) {
                          setState(() {
                            _selectedMode = m;
                            _activePage = 0;
                          });
                          _updateMapPoints();
                        },
                      ),
                    ],
                  ),
                ),

                // PAGE 2: COMPARE MATRIX
                SingleChildScrollView(
                  padding: const EdgeInsets.all(14),
                  child: CompareTable(
                    results: widget.results,
                    selectedMode: _selectedMode,
                    onSelectMode: (m) {
                      setState(() {
                        _selectedMode = m;
                        _activePage = 0;
                      });
                      _updateMapPoints();
                    },
                  ),
                ),

                // PAGE 3: LIVE MAP + LINEAR TIMELINE TOGGLE
                _buildLiveMapPage(rawActive, isDark, cardBg, textColor, mutedColor, borderCol),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _pageBtn(int idx, String label, IconData icon, Color accent, bool isDark, Color textColor) {
    final active = _activePage == idx;
    return Expanded(
      child: InkWell(
        onTap: () => setState(() => _activePage = idx),
        borderRadius: BorderRadius.circular(12),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          padding: const EdgeInsets.symmetric(vertical: 8),
          decoration: BoxDecoration(
            color: active ? accent.withValues(alpha: 0.16) : Colors.transparent,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: active ? accent : Colors.transparent),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icon, size: 14, color: active ? accent : Colors.grey),
              const SizedBox(width: 4),
              Flexible(
                child: Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: active ? FontWeight.w900 : FontWeight.w600,
                    color: active ? accent : textColor,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildModesPage(
    List<String> modes,
    Map<String, dynamic>? rawActive,
    double distKm,
    int busWait,
    bool isDark,
    Color cardBg,
    Color textColor,
    Color mutedColor,
    Color borderCol,
  ) {
    final activeColor = AppTheme.getModeColor(_selectedMode);

    return Column(
      children: [
        // Horizontal Mode Switcher Strip (replaces stacking 7 cards vertically)
        SizedBox(
          height: 56,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.fromLTRB(12, 10, 12, 6),
            itemCount: modes.length,
            separatorBuilder: (_, _) => const SizedBox(width: 8),
            itemBuilder: (_, i) {
              final m = modes[i];
              final d = widget.results[m] as Map<String, dynamic>?;
              final selected = _selectedMode == m;
              final mc = AppTheme.getModeColor(m);
              final isBikeVeh = m == 'car' &&
                  ((d?['vtype']?.toString().toLowerCase() == 'bike') ||
                      (d?['routing_profile']?.toString() == 'two_wheeler'));
              final label = m == 'bmtc'
                  ? 'BMTC'
                  : (m == 'multimodal'
                      ? 'Multi'
                      : (isBikeVeh ? '2-WHEELER' : m.replaceAll('_', ' ').toUpperCase()));
              final cost = d?['cost'];

              return InkWell(
                onTap: () {
                  setState(() => _selectedMode = m);
                  _updateMapPoints();
                },
                borderRadius: BorderRadius.circular(20),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 180),
                  padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 6),
                  decoration: BoxDecoration(
                    gradient: selected ? LinearGradient(colors: [mc, mc.withValues(alpha: 0.78)]) : null,
                    color: selected ? null : cardBg,
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(color: selected ? mc : borderCol),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      ClipOval(
                        child: Image.asset(
                          PlayStoreUI.artworkForMode(m),
                          width: 22,
                          height: 22,
                          fit: BoxFit.cover,
                        ),
                      ),
                      const SizedBox(width: 6),
                      Text(
                        label,
                        style: TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w800,
                          color: selected ? Colors.white : textColor,
                        ),
                      ),
                      if (cost != null) ...[
                        const SizedBox(width: 6),
                        Text(
                          '₹$cost',
                          style: TextStyle(
                            fontSize: 10.5,
                            fontWeight: FontWeight.w700,
                            color: selected ? Colors.white.withValues(alpha: 0.92) : mutedColor,
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              );
            },
          ),
        ),

        // Smart Proactive Banner (Walk / Short Hop / Bus Headway)
        if (distKm > 0 && distKm <= 1.5)
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 4, 12, 4),
            child: _proactiveBanner(
              'Walkable Corridor (${distKm.toStringAsFixed(2)} km)',
              'Skip boarding waits — walk free with turn-by-turn street guide.',
              Icons.directions_walk_rounded,
              AppTheme.green,
              () {
                showModalBottomSheet(
                  context: context,
                  isScrollControlled: true,
                  backgroundColor: Colors.transparent,
                  builder: (_) => WalkNavigationModal(
                    instruction: 'Walk to ${_cleanStop(widget.destination)}',
                    fromLocation: _cleanStop(widget.source),
                    toLocation: _cleanStop(widget.destination),
                    fromCoord: _srcCoord,
                    toCoord: _dstCoord,
                  ),
                );
              },
              'Walk Guide',
            ),
          )
        else if (distKm > 1.5 && distKm <= 3.5 && busWait >= 10)
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 4, 12, 4),
            child: _proactiveBanner(
              'Next BMTC in ~$busWait min',
              'Short ${distKm.toStringAsFixed(1)} km hop — Namma Yatri Auto / Rapido arrives faster.',
              Icons.electric_rickshaw_rounded,
              AppTheme.cabColor,
              () {
                if (widget.results['cab']?['available'] == true) {
                  setState(() => _selectedMode = 'cab');
                  _updateMapPoints();
                }
              },
              'Switch Cab',
            ),
          ),

        // Active Mode ResultCard (contained cleanly inside viewport)
        Expanded(
          child: rawActive == null
              ? Center(child: Text('No route data for $_selectedMode', style: TextStyle(color: mutedColor)))
              : SingleChildScrollView(
                  padding: const EdgeInsets.fromLTRB(12, 4, 12, 8),
                  child: ResultCard(
                    modeKey: _selectedMode,
                    data: rawActive,
                    isSelected: true,
                    selectedBusNo: _selectedMode == 'bmtc' ? _selectedBusNo : null,
                    source: widget.source,
                    destination: widget.destination,
                    onSelect: () {},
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
                    onSaveJourney: _saveCurrentJourney,
                    onNavigate: _openDetailsScreen,
                    onViewTimeline: () => setState(() {
                      _mapShowTimeline = true;
                      _activePage = 3;
                    }),
                    onSelectBus: (busNo) {
                      setState(() {
                        _selectedBusNo = busNo;
                        widget.results['bmtc']?['bus_number'] = busNo;
                        widget.results['bmtc']?['route'] = busNo;
                        _selectedMode = 'bmtc';
                      });
                      _updateMapPoints();
                      _startLiveBusPolling();
                    },
                  ),
                ),
        ),

        // Pinned Action Bar
        Container(
          padding: const EdgeInsets.fromLTRB(12, 8, 12, 12),
          decoration: BoxDecoration(
            color: cardBg,
            border: Border(top: BorderSide(color: borderCol)),
          ),
          child: Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: _openAllBusesModal,
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AppTheme.bmtcColor,
                    side: BorderSide(color: AppTheme.bmtcColor.withValues(alpha: 0.4)),
                    padding: const EdgeInsets.symmetric(vertical: 11),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  icon: const Icon(Icons.directions_bus_rounded, size: 16),
                  label: const Text('All Buses', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800)),
                ),
              ),
              const SizedBox(width: 8),
              IconButton.filledTonal(
                onPressed: () {
                  showModalBottomSheet(
                    context: context,
                    isScrollControlled: true,
                    backgroundColor: Colors.transparent,
                    builder: (_) => RideModeModal(
                      initialData: {
                        'bus_number': _selectedBusNo ?? widget.results['bmtc']?['bus_number'],
                        'all_direct': widget.results['bmtc']?['all_direct'],
                        'source': widget.source,
                        'destination': widget.destination,
                        'mode': _selectedMode,
                      },
                    ),
                  );
                },
                icon: const Icon(Icons.rocket_launch_rounded, color: AppTheme.green),
                tooltip: 'Ride Mode',
              ),
              const SizedBox(width: 8),
              Expanded(
                flex: 2,
                child: ElevatedButton.icon(
                  onPressed: _openDetailsScreen,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: activeColor,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 11),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  icon: const Icon(Icons.navigation_rounded, size: 16),
                  label: const Text('Guide & Navigate', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w900)),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildLiveMapPage(
    Map<String, dynamic>? rawActive,
    bool isDark,
    Color cardBg,
    Color textColor,
    Color mutedColor,
    Color borderCol,
  ) {
    final activeColor = AppTheme.getModeColor(_selectedMode);
    final resolved = rawActive != null ? _buildResolvedModeData(_selectedMode, rawActive) : null;

    return Padding(
      padding: const EdgeInsets.all(12),
      child: Column(
        children: [
          // Toggle Map vs Linear Station Strip + Nearest Bus Telemetry
          Row(
            children: [
              Expanded(
                child: SegmentedButton<bool>(
                  segments: const [
                    ButtonSegment(value: false, icon: Icon(Icons.map_rounded, size: 14), label: Text('Live Map', style: TextStyle(fontSize: 11))),
                    ButtonSegment(value: true, icon: Icon(Icons.linear_scale_rounded, size: 14), label: Text('Stops Strip', style: TextStyle(fontSize: 11))),
                  ],
                  selected: {_mapShowTimeline},
                  onSelectionChanged: (s) => setState(() => _mapShowTimeline = s.first),
                  style: const ButtonStyle(visualDensity: VisualDensity.compact),
                ),
              ),
              const SizedBox(width: 8),
              ElevatedButton.icon(
                style: ElevatedButton.styleFrom(
                  backgroundColor: activeColor,
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                ),
                onPressed: _openDetailsScreen,
                icon: const Icon(Icons.navigation_rounded, size: 14),
                label: const Text('Navigate', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w900)),
              ),
            ],
          ),
          if (_nearestLiveBus != null) ...[
            const SizedBox(height: 8),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: AppTheme.bmtcColor.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: AppTheme.bmtcColor.withValues(alpha: 0.35)),
              ),
              child: Row(
                children: [
                  const Icon(Icons.radar_rounded, size: 16, color: AppTheme.bmtcColor),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Nearest Bus ${_nearestLiveBus!['vehicle_no'] ?? _nearestLiveBus!['route_no'] ?? ''} · ${_nearestLiveBus!['eta_text'] ?? '${_nearestLiveBus!['distance_km'] ?? '--'} km'} away',
                      style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: textColor),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 8),
          Expanded(
            child: _mapShowTimeline
                ? SingleChildScrollView(
                    child: LinearRouteMap(
                      segments: resolved?['segments'] as List<dynamic>?,
                      activeMode: _selectedMode,
                    ),
                  )
                : ClipRRect(
                    borderRadius: BorderRadius.circular(18),
                    child: LayoutBuilder(
                      builder: (context, constraints) => GoogleMapView(
                        points: _polylinePoints,
                        segmentPolylines: _segmentPolylines,
                        srcPoint: _srcCoord,
                        dstPoint: _dstCoord,
                        liveGpsPoint: widget.liveUserGps,
                        liveBuses: _liveBuses,
                        nearestLiveBus: _nearestLiveBus,
                        routeColor: activeColor,
                        startTitle: _cleanStop(widget.source),
                        endTitle: _cleanStop(widget.destination),
                        height: constraints.maxHeight,
                      ),
                    ),
                  ),
          ),
        ],
      ),
    );
  }

  Widget _proactiveBanner(
    String title,
    String subtitle,
    IconData icon,
    Color color,
    VoidCallback onTap,
    String cta,
  ) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: color.withValues(alpha: 0.35)),
      ),
      child: Row(
        children: [
          Icon(icon, color: color, size: 18),
          const SizedBox(width: 8),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: color)),
                Text(subtitle, style: const TextStyle(fontSize: 10, color: Colors.grey), maxLines: 1, overflow: TextOverflow.ellipsis),
              ],
            ),
          ),
          TextButton(
            style: TextButton.styleFrom(
              backgroundColor: color,
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              minimumSize: const Size(0, 28),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
            ),
            onPressed: onTap,
            child: Text(cta, style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w900)),
          ),
        ],
      ),
    );
  }
}
