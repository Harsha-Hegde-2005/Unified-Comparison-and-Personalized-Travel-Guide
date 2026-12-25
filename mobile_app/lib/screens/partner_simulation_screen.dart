import 'package:flutter/material.dart';
import '../services/api_service.dart';
import '../theme.dart';
import '../widgets/app_settings_modal.dart';
import '../widgets/playstore_ui.dart';

class PartnerSimulationScreen extends StatefulWidget {
  final String? initialSource;
  final String? initialDestination;

  const PartnerSimulationScreen({
    super.key,
    this.initialSource,
    this.initialDestination,
  });

  @override
  State<PartnerSimulationScreen> createState() => _PartnerSimulationScreenState();
}

class _PartnerSimulationScreenState extends State<PartnerSimulationScreen> {
  String _partner = 'uber';
  late final TextEditingController _srcCtrl;
  late final TextEditingController _dstCtrl;
  int _passengers = 1;
  bool _loading = false;
  int _activeTab = 0; // 0: Fleet, 1: Drivers, 2: Triggers, 3: Tariffs

  Map<String, dynamic>? _simData;
  Map<String, dynamic>? _catalog;
  String? _error;

  static const _partners = [
    ('uber', 'Uber', Color(0xFF38BDF8)),
    ('ola', 'Ola', Color(0xFF84CC16)),
    ('namma_yatri', 'Namma Yatri', Color(0xFFEAB308)),
    ('rapido', 'Rapido', Color(0xFFEA580C)),
  ];

  @override
  void initState() {
    super.initState();
    _srcCtrl = TextEditingController(text: widget.initialSource ?? 'Hosakerehalli Petrol Bunk');
    _dstCtrl = TextEditingController(text: widget.initialDestination ?? 'Central Silk Board');
    _runSimulation();
    _loadCatalog();
  }

  @override
  void dispose() {
    _srcCtrl.dispose();
    _dstCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadCatalog() async {
    final c = await ApiService.fetchPricingCatalog();
    if (mounted && c != null) setState(() => _catalog = c);
  }

  Future<void> _runSimulation() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    final res = await ApiService.fetchPartnerSimulation(
      promotedPartner: _partner,
      source: _srcCtrl.text.trim().isEmpty ? 'Majestic' : _srcCtrl.text.trim(),
      destination: _dstCtrl.text.trim().isEmpty ? 'Silk Board' : _dstCtrl.text.trim(),
      passengers: _passengers,
    );
    if (!mounted) return;
    setState(() {
      _loading = false;
      _simData = res;
      if (res == null) {
        _error = 'Unable to reach server for Partner Simulation. Please retry.';
      }
    });
  }

  /// Safely converts backend `fleet_summary` whether it comes as List or Map.
  Map<String, Map<String, dynamic>> _parseFleetSummaryMap() {
    final raw = _simData?['fleet_summary'];
    final out = <String, Map<String, dynamic>>{};
    if (raw is Map) {
      raw.forEach((k, v) {
        if (v is Map) out[k.toString()] = Map<String, dynamic>.from(v);
      });
    } else if (raw is List) {
      for (final item in raw) {
        if (item is Map) {
          final key = (item['provider'] ?? item['provider_key'] ?? item['key'] ?? '').toString();
          if (key.isNotEmpty) {
            out[key] = Map<String, dynamic>.from(item);
          }
        }
      }
    }
    return out;
  }

  /// Safely extracts `driver_markers` / `vehicles` list.
  List<Map<String, dynamic>> _parseDriversList() {
    final raw = _simData?['driver_markers'] ?? _simData?['vehicles'];
    if (raw is List) {
      return raw.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
    }
    return const [];
  }

  /// Safely extracts `conversion_triggers` / legacy `walk_promo_popup`.
  List<Map<String, dynamic>> _parseTriggersList() {
    final raw = _simData?['conversion_triggers'];
    if (raw is List) {
      return raw.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
    }
    final legacy = _simData?['walk_promo_popup'];
    if (legacy is Map && legacy['triggered'] == true) {
      return [
        {
          'badge': legacy['badge'] ?? 'SMART WALK-TO-RIDE PROMO',
          'title': legacy['headline'] ?? '',
          'popup_headline': legacy['headline'] ?? '',
          'popup_subtext': legacy['subtext'] ?? '',
          'active': true,
        }
      ];
    }
    return const [];
  }

  /// Safely converts official tariff catalog (`Map` or `List`) into Map.
  Map<String, Map<String, dynamic>> _parseTariffCatalogMap() {
    final dynamic raw = _catalog?['providers'] ??
        (_simData?['official_pricing'] is Map ? (_simData!['official_pricing'] as Map)['providers'] : null) ??
        _simData?['tariffs'];
    final out = <String, Map<String, dynamic>>{};
    if (raw is Map) {
      raw.forEach((k, v) {
        if (v is Map) out[k.toString()] = Map<String, dynamic>.from(v);
      });
    } else if (raw is List) {
      for (final item in raw) {
        if (item is Map) {
          final k = (item['key'] ?? item['provider'] ?? item['name'] ?? '').toString();
          if (k.isNotEmpty) out[k] = Map<String, dynamic>.from(item);
        }
      }
    }
    return out;
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = AppTheme.getCard(isDark);
    final textColor = AppTheme.getText(isDark);
    final mutedColor = AppTheme.getMuted(isDark);
    final borderCol = AppTheme.getBorder(isDark);

    final partnerMeta = _partners.firstWhere((e) => e.$1 == _partner, orElse: () => _partners.first);
    final accent = partnerMeta.$3;

    final fleetMap = _parseFleetSummaryMap();
    final drivers = _parseDriversList();
    final triggers = _parseTriggersList();
    final tariffs = _parseTariffCatalogMap();

    final distKm = _simData?['distance_km'];
    final durMin = _simData?['duration_min'];

    return Scaffold(
      appBar: AppBar(
        title: const Text('Partner Fleet Simulator', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 17)),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh_rounded),
            tooltip: 'Re-run Simulation',
            onPressed: _loading ? null : _runSimulation,
          ),
          IconButton(
            icon: const Icon(Icons.settings_outlined),
            tooltip: 'Preferences',
            onPressed: () => showAppSettingsModal(context),
          ),
        ],
      ),
      body: Column(
        children: [
          // 1. Compact Header + Partner Pills + Route Filter Card
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 8, 12, 8),
            child: Column(
              children: [
                SizedBox(
                  height: 92,
                  child: PlayStoreImageFeatureCard(
                    imageAsset: 'assets/images/card_partner_fleet.jpg',
                    badge: 'FLEET PROMOTION ENGINE',
                    trailingTag: distKm != null ? '$distKm km · ${durMin ?? '--'}m' : partnerMeta.$2.toUpperCase(),
                    title: '${partnerMeta.$2} Live Dispatch Radar',
                    subtitle: 'Compare nearby supply, conversion funnels & BBMP rate cards',
                    accent: accent,
                    onTap: _runSimulation,
                  ),
                ),
                const SizedBox(height: 8),

                // Partner Selector Pills (4 Equal Columns)
                Row(
                  children: _partners.map((p) {
                    final active = p.$1 == _partner;
                    return Expanded(
                      child: InkWell(
                        onTap: () {
                          setState(() => _partner = p.$1);
                          _runSimulation();
                        },
                        borderRadius: BorderRadius.circular(11),
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 180),
                          margin: const EdgeInsets.symmetric(horizontal: 2.5),
                          padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 2),
                          decoration: BoxDecoration(
                            color: active ? p.$3.withValues(alpha: 0.22) : cardBg,
                            borderRadius: BorderRadius.circular(11),
                            border: Border.all(color: active ? p.$3 : borderCol, width: active ? 1.8 : 1),
                          ),
                          child: Text(
                            p.$2,
                            textAlign: TextAlign.center,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 10.5,
                              fontWeight: active ? FontWeight.w900 : FontWeight.w600,
                              color: active ? p.$3 : textColor,
                            ),
                          ),
                        ),
                      ),
                    );
                  }).toList(),
                ),
                const SizedBox(height: 8),

                // Compact Inputs Strip
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: cardBg,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: borderCol),
                  ),
                  child: Column(
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: TextField(
                              controller: _srcCtrl,
                              style: const TextStyle(fontSize: 12),
                              decoration: InputDecoration(
                                labelText: 'Origin Hub',
                                isDense: true,
                                contentPadding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                                border: OutlineInputBorder(borderRadius: BorderRadius.circular(9)),
                              ),
                            ),
                          ),
                          const SizedBox(width: 6),
                          Expanded(
                            child: TextField(
                              controller: _dstCtrl,
                              style: const TextStyle(fontSize: 12),
                              decoration: InputDecoration(
                                labelText: 'Destination',
                                isDense: true,
                                contentPadding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                                border: OutlineInputBorder(borderRadius: BorderRadius.circular(9)),
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                            decoration: BoxDecoration(
                              color: AppTheme.getSurface(isDark),
                              borderRadius: BorderRadius.circular(9),
                              border: Border.all(color: borderCol),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text('Pax: $_passengers', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: textColor)),
                                const SizedBox(width: 4),
                                InkWell(
                                  onTap: () => setState(() => _passengers = (_passengers - 1).clamp(1, 6)),
                                  child: const Icon(Icons.remove_circle_outline, size: 17),
                                ),
                                const SizedBox(width: 4),
                                InkWell(
                                  onTap: () => setState(() => _passengers = (_passengers + 1).clamp(1, 6)),
                                  child: const Icon(Icons.add_circle_outline, size: 17),
                                ),
                              ],
                            ),
                          ),
                          const Spacer(),
                          ElevatedButton.icon(
                            onPressed: _loading ? null : _runSimulation,
                            style: ElevatedButton.styleFrom(
                              backgroundColor: accent,
                              foregroundColor: Colors.black,
                              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                              minimumSize: const Size(0, 34),
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                            ),
                            icon: _loading
                                ? const SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.black))
                                : const Icon(Icons.play_arrow_rounded, size: 16),
                            label: Text(_loading ? 'Simulating...' : 'Run Simulation', style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w900)),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),

                if (_error != null) ...[
                  const SizedBox(height: 6),
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(color: Colors.red.withValues(alpha: 0.12), borderRadius: BorderRadius.circular(10)),
                    child: Text(_error!, style: const TextStyle(color: Colors.redAccent, fontSize: 11.5)),
                  ),
                ],
                const SizedBox(height: 8),

                // 4-Page Button Switcher (Density · Drivers · Triggers · Tariffs)
                Row(
                  children: [
                    _simTabBtn(0, 'Density', Icons.grid_view_rounded, accent, cardBg, borderCol, textColor),
                    const SizedBox(width: 5),
                    _simTabBtn(1, 'Drivers (${drivers.length})', Icons.local_taxi_rounded, AppTheme.green, cardBg, borderCol, textColor),
                    const SizedBox(width: 5),
                    _simTabBtn(2, 'Funnels (${triggers.length})', Icons.bolt_rounded, const Color(0xFFA855F7), cardBg, borderCol, textColor),
                    const SizedBox(width: 5),
                    _simTabBtn(3, 'Tariffs', Icons.receipt_long_rounded, AppTheme.cabColor, cardBg, borderCol, textColor),
                  ],
                ),
              ],
            ),
          ),

          // 2. Active Sub-Page Viewport
          Expanded(
            child: _simData == null && _loading
                ? Center(child: CircularProgressIndicator(color: accent))
                : IndexedStack(
                    index: _activeTab,
                    children: [
                      // TAB 0: FLEET DENSITY 2x2 GRID
                      Padding(
                        padding: const EdgeInsets.fromLTRB(12, 0, 12, 12),
                        child: fleetMap.isEmpty
                            ? Center(child: Text('Tap Run Simulation to inspect partner supply.', style: TextStyle(color: mutedColor, fontSize: 12.5)))
                            : LayoutBuilder(
                                builder: (context, constraints) {
                                  const cols = 2;
                                  const rows = 2;
                                  const spacing = 8.0;
                                  final w = (constraints.maxWidth - spacing) / cols;
                                  final h = (constraints.maxHeight - spacing) / rows;
                                  final ratio = (w / h).clamp(0.8, 1.8);
                                  return GridView.count(
                                    crossAxisCount: cols,
                                    crossAxisSpacing: spacing,
                                    mainAxisSpacing: spacing,
                                    childAspectRatio: ratio,
                                    physics: const NeverScrollableScrollPhysics(),
                                    children: _partners.map((p) {
                                      final stats = fleetMap[p.$1] ?? <String, dynamic>{};
                                      final isPromo = stats['is_promoted'] == true || p.$1 == _partner;
                                      final vehCount = stats['vehicle_count'] ?? stats['count'] ?? 0;
                                      final eta = stats['nearest_eta_min'] ?? '--';
                                      final cheapest = stats['cheapest_fare'];
                                      final autoFare = stats['auto_fare'];

                                      return Container(
                                        padding: const EdgeInsets.all(12),
                                        decoration: BoxDecoration(
                                          color: cardBg,
                                          borderRadius: BorderRadius.circular(16),
                                          border: Border.all(color: isPromo ? p.$3 : borderCol, width: isPromo ? 2 : 1),
                                        ),
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                          children: [
                                            Row(
                                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                              children: [
                                                Flexible(
                                                  child: Text(
                                                    p.$2,
                                                    maxLines: 1,
                                                    overflow: TextOverflow.ellipsis,
                                                    style: TextStyle(fontWeight: FontWeight.w900, color: p.$3, fontSize: 13.5),
                                                  ),
                                                ),
                                                if (isPromo)
                                                  Container(
                                                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                                    decoration: BoxDecoration(
                                                      color: p.$3.withValues(alpha: 0.2),
                                                      borderRadius: BorderRadius.circular(6),
                                                    ),
                                                    child: Text('PROMO', style: TextStyle(color: p.$3, fontSize: 8.5, fontWeight: FontWeight.w900)),
                                                  ),
                                              ],
                                            ),
                                            Column(
                                              crossAxisAlignment: CrossAxisAlignment.start,
                                              children: [
                                                Text('$vehCount Drivers Nearby', style: TextStyle(color: textColor, fontWeight: FontWeight.w900, fontSize: 14)),
                                                const SizedBox(height: 2),
                                                Text('Nearest Pickup: $eta min', style: TextStyle(color: AppTheme.green, fontWeight: FontWeight.w700, fontSize: 11)),
                                              ],
                                            ),
                                            Text(
                                              cheapest != null
                                                  ? 'From ₹$cheapest${autoFare != null ? ' · Auto ₹$autoFare' : ''}'
                                                  : 'Ready in Bengaluru zone',
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                              style: TextStyle(color: mutedColor, fontSize: 10.5, fontWeight: FontWeight.w600),
                                            ),
                                          ],
                                        ),
                                      );
                                    }).toList(),
                                  );
                                },
                              ),
                      ),

                      // TAB 1: SIMULATED DRIVERS AROUND SOURCE
                      ListView.builder(
                        padding: const EdgeInsets.fromLTRB(12, 0, 12, 12),
                        itemCount: drivers.length,
                        itemBuilder: (_, idx) {
                          final m = drivers[idx];
                          final pk = (m['provider'] ?? m['provider_key'] ?? '').toString();
                          final c = AppTheme.getModeColor(pk);
                          final isPromo = m['is_promoted'] == true;
                          return Container(
                            margin: const EdgeInsets.only(bottom: 8),
                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                            decoration: BoxDecoration(
                              color: cardBg,
                              borderRadius: BorderRadius.circular(14),
                              border: Border.all(color: isPromo ? c.withValues(alpha: 0.65) : borderCol),
                            ),
                            child: Row(
                              children: [
                                Container(
                                  padding: const EdgeInsets.all(8),
                                  decoration: BoxDecoration(color: c.withValues(alpha: 0.14), borderRadius: BorderRadius.circular(10)),
                                  child: Icon(AppTheme.getModeIcon(pk), color: c, size: 18),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        '${m['provider_name'] ?? AppTheme.getModeLabel(pk)} · ${m['category'] ?? m['vehicle_type'] ?? 'Ride'}',
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: TextStyle(color: textColor, fontWeight: FontWeight.w800, fontSize: 12.5),
                                      ),
                                      Text(
                                        '${m['driver_name'] ?? 'Partner'} · ${m['vehicle_id'] ?? ''} · ★${m['rating'] ?? 4.8}',
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: TextStyle(color: mutedColor, fontSize: 10.5),
                                      ),
                                    ],
                                  ),
                                ),
                                const SizedBox(width: 8),
                                Text('${m['eta_min'] ?? 3} min', style: TextStyle(color: c, fontWeight: FontWeight.w900, fontSize: 12.5)),
                              ],
                            ),
                          );
                        },
                      ),

                      // TAB 2: SMART CONVERSION FUNNELS
                      ListView.builder(
                        padding: const EdgeInsets.fromLTRB(12, 0, 12, 12),
                        itemCount: triggers.length,
                        itemBuilder: (_, idx) {
                          final tr = triggers[idx];
                          final active = tr['active'] == true;
                          return Container(
                            margin: const EdgeInsets.only(bottom: 10),
                            padding: const EdgeInsets.all(14),
                            decoration: BoxDecoration(
                              color: cardBg,
                              borderRadius: BorderRadius.circular(16),
                              border: Border.all(color: active ? accent.withValues(alpha: 0.55) : borderCol),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  children: [
                                    Text(
                                      (tr['badge'] ?? 'SMART TRIGGER').toString().toUpperCase(),
                                      style: TextStyle(color: accent, fontSize: 9.5, fontWeight: FontWeight.w900, letterSpacing: 0.5),
                                    ),
                                    Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                                      decoration: BoxDecoration(
                                        color: (active ? AppTheme.green : Colors.grey).withValues(alpha: 0.16),
                                        borderRadius: BorderRadius.circular(8),
                                      ),
                                      child: Text(
                                        active ? 'ACTIVE' : 'STANDBY',
                                        style: TextStyle(fontSize: 9, fontWeight: FontWeight.w900, color: active ? AppTheme.green : mutedColor),
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  (tr['popup_headline'] ?? tr['title'] ?? '').toString(),
                                  style: TextStyle(color: textColor, fontSize: 13, fontWeight: FontWeight.w800),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  (tr['popup_subtext'] ?? '').toString(),
                                  style: TextStyle(color: mutedColor, fontSize: 11, height: 1.35),
                                ),
                              ],
                            ),
                          );
                        },
                      ),

                      // TAB 3: OFFICIAL BENGALURU TARIFFS
                      ListView(
                        padding: const EdgeInsets.fromLTRB(12, 0, 12, 12),
                        children: tariffs.entries.map((entry) {
                          final pData = entry.value;
                          final c = AppTheme.getModeColor(entry.key);
                          return Container(
                            margin: const EdgeInsets.only(bottom: 10),
                            padding: const EdgeInsets.all(13),
                            decoration: BoxDecoration(
                              color: cardBg,
                              borderRadius: BorderRadius.circular(15),
                              border: Border.all(color: c.withValues(alpha: 0.35)),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  pData['name']?.toString() ?? AppTheme.getModeLabel(entry.key),
                                  style: TextStyle(color: c, fontWeight: FontWeight.w900, fontSize: 14),
                                ),
                                if (pData['business_model'] != null) ...[
                                  const SizedBox(height: 2),
                                  Text(pData['business_model'].toString(), style: TextStyle(color: mutedColor, fontSize: 10.5, fontWeight: FontWeight.w600)),
                                ],
                                const SizedBox(height: 6),
                                if (pData['auto_rate'] != null)
                                  Text('Auto: ${pData['auto_rate']}', style: TextStyle(color: textColor, fontSize: 11.5)),
                                if (pData['cab_rate'] != null)
                                  Text('Cab: ${pData['cab_rate']}', style: TextStyle(color: textColor, fontSize: 11.5)),
                                if (pData['bike_rate'] != null)
                                  Text('Bike: ${pData['bike_rate']}', style: TextStyle(color: textColor, fontSize: 11.5)),
                                if (pData['night_rule'] != null) ...[
                                  const SizedBox(height: 4),
                                  Text('Night: ${pData['night_rule']}', style: const TextStyle(color: Colors.amber, fontSize: 10.5, fontWeight: FontWeight.w700)),
                                ],
                              ],
                            ),
                          );
                        }).toList(),
                      ),
                    ],
                  ),
          ),
        ],
      ),
    );
  }

  Widget _simTabBtn(int idx, String label, IconData icon, Color accent, Color cardBg, Color borderCol, Color textColor) {
    final active = _activeTab == idx;
    return Expanded(
      child: InkWell(
        onTap: () => setState(() => _activeTab = idx),
        borderRadius: BorderRadius.circular(10),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 7, horizontal: 3),
          decoration: BoxDecoration(
            color: active ? accent.withValues(alpha: 0.16) : cardBg,
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: active ? accent : borderCol),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icon, size: 12, color: active ? accent : Colors.grey),
              const SizedBox(width: 3),
              Flexible(
                child: Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontSize: 9.8, fontWeight: active ? FontWeight.w900 : FontWeight.w600, color: active ? accent : textColor),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
