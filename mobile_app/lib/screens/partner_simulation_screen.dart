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
        _error = 'Unable to reach server for Partner Simulation. Check Server Settings.';
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = AppTheme.getCard(isDark);
    final textColor = AppTheme.getText(isDark);
    final mutedColor = AppTheme.getMuted(isDark);

    final partnerMeta = _partners.firstWhere((e) => e.$1 == _partner, orElse: () => _partners.first);
    final accent = partnerMeta.$3;

    final fleetSummary = (_simData?['fleet_summary'] as Map<String, dynamic>?) ?? {};
    final fleetVehicles = (_simData?['vehicles'] as List<dynamic>?) ?? [];
    final walkPromo = _simData?['walk_promo_popup'] as Map<String, dynamic>?;
    final tariffCatalog = (_catalog?['providers'] as Map<String, dynamic>?) ?? (_simData?['tariffs'] as Map<String, dynamic>? ?? {});

    return Scaffold(
      appBar: AppBar(
        title: const Text('Partner Simulation Studio', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 17)),
        actions: [
          IconButton(
            icon: const Icon(Icons.settings_outlined),
            onPressed: () => showAppSettingsModal(context),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          SizedBox(
            height: 115,
            child: PlayStoreImageFeatureCard(
              imageAsset: 'assets/images/card_partner_fleet.jpg',
              badge: 'FLEET PROMOTION ENGINE',
              trailingTag: partnerMeta.$2.toUpperCase(),
              title: '${partnerMeta.$2} Live Dispatch Simulator',
              subtitle: 'Priority fleet allocation vs competitors along Bengaluru corridors',
              accent: accent,
              onTap: _runSimulation,
            ),
          ),
          const SizedBox(height: 14),
          // Promoted Partner Selector
          const Text('SELECT PROMOTED PARTNER COMPANY', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, letterSpacing: 0.7)),
          const SizedBox(height: 8),
          Row(
            children: _partners.map((p) {
              final active = p.$1 == _partner;
              return Expanded(
                child: GestureDetector(
                  onTap: () {
                    setState(() => _partner = p.$1);
                    _runSimulation();
                  },
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 200),
                    margin: const EdgeInsets.symmetric(horizontal: 3),
                    padding: const EdgeInsets.symmetric(vertical: 10),
                    decoration: BoxDecoration(
                      color: active ? p.$3.withValues(alpha: 0.22) : cardBg,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: active ? p.$3 : AppTheme.getBorder(isDark), width: active ? 2 : 1),
                    ),
                    child: Text(
                      p.$2,
                      textAlign: TextAlign.center,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: active ? p.$3 : textColor),
                    ),
                  ),
                ),
              );
            }).toList(),
          ),
          const SizedBox(height: 14),

          // Source & Destination Controls
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: cardBg,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: AppTheme.getBorder(isDark)),
            ),
            child: Column(
              children: [
                TextField(
                  controller: _srcCtrl,
                  decoration: InputDecoration(
                    labelText: 'SOURCE HUB (PICKUP RADAR CENTER)',
                    prefixIcon: const Icon(Icons.my_location_rounded, size: 18),
                    isDense: true,
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _dstCtrl,
                  decoration: InputDecoration(
                    labelText: 'DESTINATION',
                    prefixIcon: const Icon(Icons.flag_rounded, size: 18),
                    isDense: true,
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                  ),
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Text('Passengers: $_passengers', style: TextStyle(fontWeight: FontWeight.w700, color: textColor)),
                    const Spacer(),
                    IconButton(
                      onPressed: () => setState(() => _passengers = (_passengers - 1).clamp(1, 6)),
                      icon: const Icon(Icons.remove_circle_outline),
                    ),
                    IconButton(
                      onPressed: () => setState(() => _passengers = (_passengers + 1).clamp(1, 6)),
                      icon: const Icon(Icons.add_circle_outline),
                    ),
                    ElevatedButton(
                      onPressed: _loading ? null : _runSimulation,
                      style: ElevatedButton.styleFrom(backgroundColor: accent, foregroundColor: Colors.black, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10))),
                      child: Text(_loading ? 'Simulating…' : 'Run Sim', style: const TextStyle(fontWeight: FontWeight.w800)),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),

          if (_error != null)
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(color: Colors.red.withValues(alpha: 0.12), borderRadius: BorderRadius.circular(12)),
              child: Text(_error!, style: const TextStyle(color: Colors.redAccent, fontSize: 12.5)),
            ),

          if (walkPromo != null && walkPromo['triggered'] == true) ...[
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                gradient: LinearGradient(colors: [accent.withValues(alpha: 0.22), const Color(0xFF7C3AED).withValues(alpha: 0.18)]),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: accent.withValues(alpha: 0.6)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('⚡ ${walkPromo['badge'] ?? 'SMART WALK-TO-RIDE PROMO'}', style: TextStyle(color: accent, fontSize: 10.5, fontWeight: FontWeight.w900)),
                  const SizedBox(height: 4),
                  Text(walkPromo['headline']?.toString() ?? '', style: TextStyle(color: textColor, fontSize: 14, fontWeight: FontWeight.w800)),
                  const SizedBox(height: 4),
                  Text(walkPromo['subtext']?.toString() ?? '', style: TextStyle(color: mutedColor, fontSize: 12)),
                ],
              ),
            ),
            const SizedBox(height: 14),
          ],

          // Fleet Supply Comparison Cards (Promoted vs Competitors)
          if (fleetSummary.isNotEmpty) ...[
            Text('NEARBY FLEET DENSITY (${partnerMeta.$2.toUpperCase()} PROMOTED)', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: mutedColor)),
            const SizedBox(height: 8),
            GridView.count(
              crossAxisCount: 2,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              crossAxisSpacing: 10,
              mainAxisSpacing: 10,
              childAspectRatio: 1.55,
              children: _partners.map((p) {
                final stats = (fleetSummary[p.$1] as Map<String, dynamic>?) ?? {};
                final isPromo = p.$1 == _partner;
                return Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: cardBg,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: isPromo ? p.$3 : AppTheme.getBorder(isDark), width: isPromo ? 1.8 : 1),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(p.$2, style: TextStyle(fontWeight: FontWeight.w800, color: p.$3, fontSize: 13)),
                          if (isPromo)
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                              decoration: BoxDecoration(color: p.$3.withValues(alpha: 0.2), borderRadius: BorderRadius.circular(6)),
                              child: Text('PROMO', style: TextStyle(color: p.$3, fontSize: 9, fontWeight: FontWeight.w900)),
                            ),
                        ],
                      ),
                      Text(
                        '${stats['count'] ?? 0} nearby vehicles',
                        style: TextStyle(color: textColor, fontWeight: FontWeight.w800, fontSize: 14),
                      ),
                      Text(
                        'Nearest ETA: ${stats['nearest_eta_min'] ?? '--'} min',
                        style: TextStyle(color: mutedColor, fontSize: 11),
                      ),
                    ],
                  ),
                );
              }).toList(),
            ),
            const SizedBox(height: 16),
          ],

          // Active Radar Simulated Drivers List (Top 8)
          if (fleetVehicles.isNotEmpty) ...[
            Text('LIVE SIMULATED DRIVERS AROUND SOURCE (${fleetVehicles.length})', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: mutedColor)),
            const SizedBox(height: 8),
            ...fleetVehicles.take(8).map((v) {
              final m = v as Map<String, dynamic>;
              final pk = (m['provider'] ?? '').toString();
              final c = AppTheme.getModeColor(pk);
              return Container(
                margin: const EdgeInsets.only(bottom: 8),
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                decoration: BoxDecoration(
                  color: cardBg,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: m['is_promoted'] == true ? c.withValues(alpha: 0.6) : AppTheme.getBorder(isDark)),
                ),
                child: Row(
                  children: [
                    Icon(AppTheme.getModeIcon(pk), color: c, size: 20),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('${AppTheme.getModeLabel(pk)} · ${m['vehicle_type'] ?? 'Cab'}', style: TextStyle(color: textColor, fontWeight: FontWeight.w800, fontSize: 12.5)),
                          Text('${m['driver_name'] ?? 'Partner'} · ★${m['rating'] ?? 4.8}', style: TextStyle(color: mutedColor, fontSize: 11)),
                        ],
                      ),
                    ),
                    Text('${m['eta_min'] ?? 3} min', style: TextStyle(color: c, fontWeight: FontWeight.w900, fontSize: 12.5)),
                  ],
                ),
              );
            }),
            const SizedBox(height: 14),
          ],

          // Official Bengaluru Tariff Rate Cards
          if (tariffCatalog.isNotEmpty) ...[
            Text('BENGALURU OFFICIAL TARIFF STRUCTURE', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: mutedColor)),
            const SizedBox(height: 8),
            ...tariffCatalog.entries.map((entry) {
              final pData = entry.value is Map<String, dynamic> ? entry.value as Map<String, dynamic> : <String, dynamic>{};
              return Container(
                margin: const EdgeInsets.only(bottom: 8),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: cardBg,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AppTheme.getBorder(isDark)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(AppTheme.getModeLabel(entry.key), style: TextStyle(color: AppTheme.getModeColor(entry.key), fontWeight: FontWeight.w900, fontSize: 13.5)),
                    const SizedBox(height: 4),
                    Text(pData['summary']?.toString() ?? 'Standard base + per-km Bengaluru rate card.', style: TextStyle(color: mutedColor, fontSize: 11.5)),
                  ],
                ),
              );
            }),
          ],
          const SizedBox(height: 24),
        ],
      ),
    );
  }
}
