import 'package:flutter/material.dart';
import '../theme.dart';
import 'modals.dart';
import 'playstore_ui.dart';

/// Rich Transit Result Card matching ResultCard in App.jsx
class ResultCard extends StatelessWidget {
  final String modeKey;
  final Map<String, dynamic> data;
  final bool isSelected;
  final VoidCallback onSelect;
  final String? source;
  final String? destination;
  final Map<String, dynamic>? selectedCabVehicle;
  final ValueChanged<Map<String, dynamic>>? onSelectCabVehicle;
  final Map<String, dynamic>? selectedMultimodalOption;
  final ValueChanged<Map<String, dynamic>>? onSelectMultimodalOption;
  final VoidCallback? onSaveJourney;
  final VoidCallback? onNavigate;
  final VoidCallback? onViewTimeline;
  final ValueChanged<String>? onSelectBus;
  final String? selectedBusNo;

  const ResultCard({
    super.key,
    required this.modeKey,
    required this.data,
    required this.isSelected,
    required this.onSelect,
    this.source,
    this.destination,
    this.selectedCabVehicle,
    this.onSelectCabVehicle,
    this.selectedMultimodalOption,
    this.onSelectMultimodalOption,
    this.onSaveJourney,
    this.onNavigate,
    this.onViewTimeline,
    this.onSelectBus,
    this.selectedBusNo,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = AppTheme.getCard(isDark);
    final borderCol = isSelected
        ? AppTheme.getModeColor(modeKey)
        : AppTheme.getBorder(isDark);
    final textColor = AppTheme.getText(isDark);
    final mutedColor = AppTheme.getMuted(isDark);
    final modeColor = AppTheme.getModeColor(modeKey);

    var time = data['time'] ?? 0;
    var cost = data['cost'] ?? 0;
    var costMax = data['cost_max'] as int?;
    var distance = (data['distance'] as num?)?.toDouble() ?? 0.0;
    final transfers = data['transfers'] ?? 0;
    final emissions = (data['emissions'] as num?)?.toDouble() ?? 0.0;

    // Apply cab sub-selection override
    if (modeKey == 'cab' && selectedCabVehicle != null) {
      cost = selectedCabVehicle!['cost'] ?? cost;
      costMax = selectedCabVehicle!['cost_max'] as int?;
      time = selectedCabVehicle!['time'] ?? time;
      distance = (selectedCabVehicle!['distance'] as num?)?.toDouble() ?? distance;
    }

    // Apply multimodal sub-selection override
    if (modeKey == 'multimodal' && selectedMultimodalOption != null) {
      cost = selectedMultimodalOption!['cost'] ?? cost;
      costMax = selectedMultimodalOption!['cost_max'] as int?;
      time = selectedMultimodalOption!['time'] ?? time;
      distance = (selectedMultimodalOption!['distance'] as num?)?.toDouble() ?? distance;
    }

    // Apply BMTC bus selection override
    if (modeKey == 'bmtc' && selectedBusNo != null && selectedBusNo!.isNotEmpty) {
      data['bus_number'] = selectedBusNo;
      data['route'] = selectedBusNo;
    }

    final bool isAvailable = data['available'] != false && data['operational'] != false;
    final bool isClosed = data['service_status'] == 'closed' ||
        data['reason'] == 'outside_service_hours' ||
        data['service_status'] == 'service_ended_today' ||
        (!isAvailable && (modeKey == 'bmtc' || modeKey == 'metro' || modeKey == 'multimodal'));
    final String? nextService = data['next_service']?.toString();
    final String? closeReason = data['error']?.toString() ?? data['message']?.toString();

    return Container(
      margin: const EdgeInsets.symmetric(vertical: 8),
      decoration: BoxDecoration(
        color: cardBg,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: borderCol,
          width: isSelected ? 2 : 1,
        ),
        boxShadow: [
          BoxShadow(
            color: isSelected
                ? modeColor.withValues(alpha: isDark ? 0.25 : 0.12)
                : Colors.black.withValues(alpha: isDark ? 0.15 : 0.03),
            blurRadius: isSelected ? 12 : 6,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onSelect,
          borderRadius: BorderRadius.circular(16),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // 1. Header with Icon, Title, and Badges
                Row(
                  children: [
                    ClipRRect(
                      borderRadius: BorderRadius.circular(13),
                      child: Stack(
                        children: [
                          Image.asset(
                            PlayStoreUI.artworkForMode(modeKey),
                            width: 48,
                            height: 48,
                            fit: BoxFit.cover,
                          ),
                          Positioned.fill(
                            child: Container(
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(13),
                                border: Border.all(color: modeColor.withValues(alpha: 0.55), width: 1.4),
                                gradient: LinearGradient(
                                  colors: [Colors.transparent, Colors.black.withValues(alpha: 0.45)],
                                  begin: Alignment.topCenter,
                                  end: Alignment.bottomCenter,
                                ),
                              ),
                            ),
                          ),
                          Positioned(
                            right: 3,
                            bottom: 3,
                            child: Icon(AppTheme.getModeIcon(modeKey), color: Colors.white, size: 14),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Text(
                                AppTheme.getModeLabel(modeKey),
                                style: TextStyle(
                                  fontSize: 16,
                                  fontWeight: FontWeight.w800,
                                  color: textColor,
                                ),
                              ),
                              const SizedBox(width: 8),
                              if (isSelected)
                                PillBadge(
                                  text: 'SELECTED',
                                  color: modeColor,
                                  isSmall: true,
                                ),
                            ],
                          ),
                          const SizedBox(height: 2),
                          Text(
                            _getModeSubtitle(modeKey, data),
                            style: TextStyle(
                              fontSize: 11,
                              color: mutedColor,
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                        ],
                      ),
                    ),
                    // Status or Transfers badge
                    PillBadge(
                      text: isClosed
                          ? 'CLOSED NOW'
                          : (transfers == 0 ? 'DIRECT' : '$transfers TRANSFERS'),
                      color: isClosed
                          ? AppTheme.red
                          : (transfers == 0 ? AppTheme.green : AppTheme.yellow),
                      isSmall: true,
                    ),
                  ],
                ),

                const SizedBox(height: 14),

                if (isClosed) ...[
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: AppTheme.red.withValues(alpha: isDark ? 0.18 : 0.08),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: AppTheme.red.withValues(alpha: 0.35)),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            const Icon(Icons.nightlight_round, color: Colors.amber, size: 20),
                            const SizedBox(width: 8),
                            Text(
                              'Service Closed at Selected Departure Time',
                              style: TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w800,
                                color: textColor,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text(
                          closeReason ?? 'Transit services do not operate during late-night hours (operational window: 05:00 AM – 11:30 PM).',
                          style: TextStyle(
                            fontSize: 11,
                            color: mutedColor,
                            height: 1.35,
                          ),
                        ),
                        if (nextService != null && nextService.isNotEmpty) ...[
                          const SizedBox(height: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                            decoration: BoxDecoration(
                              color: const Color(0xFF10B981).withValues(alpha: 0.15),
                              borderRadius: BorderRadius.circular(8),
                              border: Border.all(color: const Color(0xFF10B981).withValues(alpha: 0.3)),
                            ),
                            child: Text(
                              '🌅 Next service resumes at $nextService',
                              style: const TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w800,
                                color: Color(0xFF10B981),
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                  const SizedBox(height: 10),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 4),
                    child: Row(
                      children: [
                        const Icon(Icons.info_outline_rounded, size: 14, color: AppTheme.yellow),
                        const SizedBox(width: 6),
                        Expanded(
                          child: Text(
                            'Consider Cab / Auto or Personal Vehicle for 24/7 late-night commute.',
                            style: TextStyle(fontSize: 11, color: mutedColor, fontWeight: FontWeight.w600),
                          ),
                        ),
                      ],
                    ),
                  ),
                ] else ...[
                  // 2. Metrics Bar (Time, Cost, Distance, Emissions)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                    decoration: BoxDecoration(
                      color: isDark ? const Color(0xFF161822) : const Color(0xFFF8FAFC),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: AppTheme.getBorder(isDark)),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceAround,
                      children: [
                        _buildMetricItem(
                          icon: Icons.access_time_rounded,
                          value: '$time min',
                          label: 'TRAVEL TIME',
                          color: modeColor,
                          textColor: textColor,
                          mutedColor: mutedColor,
                        ),
                        Container(width: 1, height: 28, color: AppTheme.getBorder(isDark)),
                        _buildMetricItem(
                          icon: Icons.currency_rupee_rounded,
                          value: (costMax != null && costMax > cost)
                              ? '₹$cost – ₹$costMax'
                              : (cost == 0 ? 'FREE' : '₹$cost'),
                          label: 'EST. FARE',
                          color: AppTheme.green,
                          textColor: textColor,
                          mutedColor: mutedColor,
                        ),
                        Container(width: 1, height: 28, color: AppTheme.getBorder(isDark)),
                        _buildMetricItem(
                          icon: Icons.directions_walk_rounded,
                          value: '$distance km',
                          label: 'DISTANCE',
                          color: AppTheme.blue,
                          textColor: textColor,
                          mutedColor: mutedColor,
                        ),
                        if (emissions > 0) ...[
                          Container(width: 1, height: 28, color: AppTheme.getBorder(isDark)),
                          _buildMetricItem(
                            icon: Icons.eco_rounded,
                            value: '${emissions.toInt()}g',
                            label: 'CO2',
                            color: AppTheme.green,
                            textColor: textColor,
                            mutedColor: mutedColor,
                          ),
                        ],
                      ],
                    ),
                  ),

                  const SizedBox(height: 14),

                  // 3. Mode Specific Details
                  if (modeKey == 'cab' ||
                      modeKey == 'namma_yatri' ||
                      modeKey == 'nammayatri' ||
                      modeKey == 'uber' ||
                      modeKey == 'ola' ||
                      modeKey == 'rapido') ...[
                    _buildCabOptions(context, isDark, textColor, mutedColor),
                  ] else if (modeKey == 'multimodal') ...[
                    _buildMultimodalOptions(context, isDark, textColor, mutedColor),
                  ] else if (modeKey == 'bmtc') ...[
                    _buildBmtcDetails(context, isDark, textColor, mutedColor),
                  ] else if (modeKey == 'metro') ...[
                    _buildMetroDetails(isDark, textColor, mutedColor),
                  ] else if (modeKey == 'car') ...[
                    _buildCarDetails(isDark, textColor, mutedColor),
                  ] else if (modeKey == 'bicycle' || modeKey == 'walk') ...[
                    _buildEcoDetails(isDark, textColor, mutedColor),
                  ],

                  const SizedBox(height: 14),

                  // 4. Action Buttons (Timeline, Navigation, Save)
                  Row(
                    children: [
                      if (onViewTimeline != null)
                        Expanded(
                          child: OutlinedButton.icon(
                            style: OutlinedButton.styleFrom(
                              foregroundColor: modeColor,
                              side: BorderSide(color: modeColor.withValues(alpha: 0.4)),
                              padding: const EdgeInsets.symmetric(vertical: 8),
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                            ),
                            onPressed: onViewTimeline,
                            icon: const Icon(Icons.linear_scale_rounded, size: 16),
                            label: const Text('Timeline', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold)),
                          ),
                        ),
                      const SizedBox(width: 8),
                      if (onNavigate != null)
                        Expanded(
                          child: ElevatedButton.icon(
                            style: ElevatedButton.styleFrom(
                              backgroundColor: modeColor,
                              foregroundColor: Colors.white,
                              padding: const EdgeInsets.symmetric(vertical: 8),
                              elevation: 0,
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                            ),
                            onPressed: onNavigate,
                            icon: const Icon(Icons.navigation_rounded, size: 16),
                            label: const Text('🚀 Start Nav', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w900)),
                          ),
                        ),
                      const SizedBox(width: 8),
                      if (onSaveJourney != null)
                        IconButton.filledTonal(
                          style: IconButton.styleFrom(
                            backgroundColor: modeColor.withValues(alpha: 0.12),
                            foregroundColor: modeColor,
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                          ),
                          onPressed: onSaveJourney,
                          icon: const Icon(Icons.bookmark_add_outlined, size: 18),
                          tooltip: 'Save Route',
                        ),
                    ],
                  ),
                ]
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildMetricItem({
    required IconData icon,
    required String value,
    required String label,
    required Color color,
    required Color textColor,
    required Color mutedColor,
  }) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 13, color: color),
            const SizedBox(width: 3),
            Text(
              value,
              style: TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w800,
                color: textColor,
              ),
            ),
          ],
        ),
        const SizedBox(height: 2),
        Text(
          label,
          style: TextStyle(
            fontSize: 9,
            fontWeight: FontWeight.w700,
            color: mutedColor,
            letterSpacing: 0.3,
          ),
        ),
      ],
    );
  }

  String _getModeSubtitle(String mode, Map<String, dynamic> d) {
    switch (mode) {
      case 'bmtc':
        final allDirect = (d['all_direct'] as List<dynamic>?)?.map((e) => e.toString()).toList() ?? [];
        final busNo = selectedBusNo ?? d['bus_number'] ?? d['route'] ?? (allDirect.isNotEmpty ? allDirect.take(3).join(' / ') : 'BMTC Bus');
        return 'Bus Route: ${_cleanBusNo(busNo)}';
      case 'metro':
        final line = d['line'] ?? (d['segments'] is List && (d['segments'] as List).isNotEmpty ? d['segments'][0]['route'] : null);
        final stns = d['stations_crossed'] ?? (d['segments'] is List && (d['segments'] as List).isNotEmpty && d['segments'][0]['stops'] is List ? (d['segments'][0]['stops'] as List).length - 1 : null);
        final lineStr = line != null ? line.toString() : 'Purple / Green Line';
        final stnStr = (stns != null && stns > 0) ? ' · $stns Stations' : '';
        return '$lineStr$stnStr';
      case 'cab':
        return 'NammaMove · GoRide · SwiftCab · SwiftGo';
      case 'namma_yatri':
      case 'nammamove':
        return 'Auto · Auto Priority · AC Cab · Sedan Premium';
      case 'uber':
      case 'swiftcab':
        return 'SwiftCab Auto · SwiftCab Moto · SwiftCab Go · Premier · XL';
      case 'ola':
      case 'goride':
        return 'GoRide Auto · GoRide Bike · GoRide Mini · Prime Sedan · SUV';
      case 'rapido':
      case 'swiftgo':
        return 'SwiftGo Bike Taxi · SwiftGo Auto · SwiftGo Cab';
      case 'car':
        final carRoute = d['route'] ?? (d['segments'] is List && (d['segments'] as List).isNotEmpty ? d['segments'][0]['route'] : null);
        if (carRoute == null) return 'Fuel + Estimated Parking';
        final rawR = carRoute.toString().trim();
        return rawR.toLowerCase().startsWith('via ') ? rawR : 'Via $rawR';
      case 'multimodal':
        final firstOpt = d['all_options'] is List && (d['all_options'] as List).isNotEmpty ? d['all_options'][0] : null;
        final label = firstOpt?['combination_label'] ?? firstOpt?['route_summary'] ?? 'Auto ➔ Bus ➔ Metro ➔ Walk';
        return label.toString();
      case 'bicycle':
        return 'Cycle Highway · Shared Docking Station';
      case 'walk':
        return 'Pedestrian Walkway · Footpath';
      default:
        return 'Transit Option';
    }
  }



  // ── Cab multi-provider options ─────────────────────────────────────────────
  Widget _buildCabOptions(BuildContext context, bool isDark, Color textColor, Color mutedColor) {
    final estimates = (data['all_estimates'] as List<dynamic>?) ??
        (data['estimates'] as List<dynamic>?) ??
        (data['vehicle_options'] as List<dynamic>?) ??
        [data];
    if (estimates.isEmpty) return const SizedBox.shrink();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(
              'COMPARE CAB & AUTO PROVIDERS',
              style: TextStyle(
                fontSize: 10,
                fontWeight: FontWeight.w800,
                color: mutedColor,
                letterSpacing: 0.5,
              ),
            ),
            Text(
              'Live Price Estimates',
              style: TextStyle(fontSize: 10, color: AppTheme.cabColor, fontWeight: FontWeight.bold),
            ),
          ],
        ),
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: estimates.map((est) {
            if (est is! Map<String, dynamic>) return const SizedBox.shrink();
            final rawProv = (est['provider'] ?? est['name'] ?? 'Cab').toString();
            final provider = AppTheme.formatProviderName(rawProv);
            final rawVehicle = (est['vehicle'] ?? est['vehicle_name'] ?? provider).toString();
            final vehicleName = AppTheme.sanitizeVehicleName(rawVehicle);
            final cost = est['cost'] ?? 0;
            final costMax = est['cost_max'] as int?;
            final time = est['time'] ?? 0;
            final isCurrent = (selectedCabVehicle?['provider_key'] == est['provider_key'] &&
                selectedCabVehicle?['vehicle_key'] == est['vehicle_key']) ||
                (selectedCabVehicle?['provider'] == provider &&
                 (selectedCabVehicle?['vehicle'] == vehicleName ||
                  selectedCabVehicle?['vehicle_name'] == vehicleName));

            // Provider specific colors matching website
            Color badgeBg = isDark ? const Color(0xFF1E293B) : const Color(0xFFF1F5F9);
            Color badgeText = textColor;
            final provLower = provider.toLowerCase();
            if (provLower.contains('namma') || provLower.contains('move')) {
              badgeBg = const Color(0xFFEAB308);
              badgeText = Colors.black;
            } else if (provLower.contains('uber') || provLower.contains('swiftcab')) {
              badgeBg = const Color(0xFF374151);
              badgeText = Colors.white;
            } else if (provLower.contains('ola') || provLower.contains('goride')) {
              badgeBg = const Color(0xFF84CC16);
              badgeText = Colors.black;
            } else if (provLower.contains('rapido') || provLower.contains('swiftgo')) {
              badgeBg = const Color(0xFFEA580C);
              badgeText = Colors.white;
            }

            final priceStr = (costMax != null && costMax > cost)
                ? '₹$cost - ₹$costMax'
                : '₹$cost';

            final isAuto = vehicleName.toLowerCase().contains('auto') || provLower.contains('auto');
            final isBike = vehicleName.toLowerCase().contains('bike') || vehicleName.toLowerCase().contains('moto');

            return InkWell(
              onTap: () {
                if (onSelectCabVehicle != null) onSelectCabVehicle!(est);
              },
              borderRadius: BorderRadius.circular(10),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                decoration: BoxDecoration(
                  color: isCurrent
                      ? AppTheme.cabColor.withValues(alpha: isDark ? 0.25 : 0.12)
                      : (isDark ? const Color(0xFF161822) : const Color(0xFFF8FAFC)),
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(
                    color: isCurrent ? AppTheme.cabColor : AppTheme.getBorder(isDark),
                    width: isCurrent ? 1.5 : 1,
                  ),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                      decoration: BoxDecoration(
                        color: badgeBg,
                        borderRadius: BorderRadius.circular(6),
                      ),
                      child: Text(
                        provider,
                        style: TextStyle(
                          fontSize: 9,
                          fontWeight: FontWeight.w900,
                          color: badgeText,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Icon(
                      isAuto
                          ? Icons.electric_rickshaw_rounded
                          : (isBike ? Icons.two_wheeler_rounded : Icons.local_taxi_rounded),
                      size: 15,
                      color: isCurrent ? AppTheme.cabColor : mutedColor,
                    ),
                    const SizedBox(width: 6),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          vehicleName,
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w800,
                            color: isCurrent ? AppTheme.cabColor : textColor,
                          ),
                        ),
                        Text(
                          '$priceStr · $time min',
                          style: TextStyle(
                            fontSize: 10,
                            color: isCurrent ? textColor : mutedColor,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            );
          }).toList(),
        ),
      ],
    );
  }

  // ── Multimodal combo options ───────────────────────────────────────────────
  Widget _buildMultimodalOptions(BuildContext context, bool isDark, Color textColor, Color mutedColor) {
    final allOpts = data['all_options'] as List<dynamic>? ?? [];
    if (allOpts.isEmpty) return const SizedBox.shrink();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'MULTIMODAL TRANSIT COMBINATIONS',
          style: TextStyle(
            fontSize: 10,
            fontWeight: FontWeight.w800,
            color: mutedColor,
            letterSpacing: 0.5,
          ),
        ),
        const SizedBox(height: 8),
        Column(
          children: allOpts.map((opt) {
            if (opt is! Map<String, dynamic>) return const SizedBox.shrink();
            final summary = opt['combination_label']?.toString() ??
                opt['route_summary']?.toString() ??
                opt['title']?.toString() ??
                'Transit Option';
            final c = opt['cost'] ?? 0;
            final t = opt['time'] ?? 0;
            final tr = opt['transfers'] ?? 0;
            final isCurrent = selectedMultimodalOption?['combination_label'] == summary ||
                selectedMultimodalOption?['route_summary'] == summary ||
                selectedMultimodalOption?['title'] == summary;

            return InkWell(
              onTap: () {
                if (onSelectMultimodalOption != null) onSelectMultimodalOption!(opt);
              },
              borderRadius: BorderRadius.circular(10),
              child: Container(
                margin: const EdgeInsets.only(bottom: 6),
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                decoration: BoxDecoration(
                  color: isCurrent
                      ? AppTheme.multimodalColor.withValues(alpha: isDark ? 0.25 : 0.12)
                      : (isDark ? const Color(0xFF161822) : const Color(0xFFF1F5F9)),
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(
                    color: isCurrent ? AppTheme.multimodalColor : AppTheme.getBorder(isDark),
                    width: isCurrent ? 1.5 : 1,
                  ),
                ),
                child: Row(
                  children: [
                    Icon(
                      isCurrent ? Icons.radio_button_checked : Icons.radio_button_off,
                      size: 16,
                      color: isCurrent ? AppTheme.multimodalColor : mutedColor,
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        summary,
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: isCurrent ? AppTheme.multimodalColor : textColor,
                        ),
                      ),
                    ),
                    Text(
                      '₹$c · $t min ($tr trans)',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                        color: isCurrent ? textColor : mutedColor,
                      ),
                    ),
                  ],
                ),
              ),
            );
          }).toList(),
        ),
      ],
    );
  }

  String _cleanBusNo(dynamic raw) {
    if (raw == null) return 'BMTC Bus';
    final s = raw.toString().trim();
    final clean = s.replaceAll(RegExp(r'\s*\([^)]*\)'), '').trim();
    return clean.isNotEmpty ? clean : 'BMTC Bus';
  }

  // ── BMTC Bus details ───────────────────────────────────────────────────────
  Widget _buildBmtcDetails(BuildContext context, bool isDark, Color textColor, Color mutedColor) {
    final wait = data['waiting_time'] ?? 5;
    final freq = data['frequency'] ?? 'Every 10-15 mins';
    final rawAllDirect = (data['all_direct'] as List<dynamic>?)?.map((e) => e.toString()).toList() ?? [];
    final allDirect = rawAllDirect
        .map((b) => b.replaceAll(RegExp(r'\s*\([^)]*\)'), '').trim())
        .where((b) => b.isNotEmpty)
        .toSet()
        .toList();
    final rawBus = selectedBusNo ?? data['bus_number'] ?? data['route'] ?? (allDirect.isNotEmpty ? allDirect.take(3).join(' / ') : 'BMTC Bus');
    final busNo = _cleanBusNo(rawBus);
    final cost = data['cost'] ?? 0;
    final isVajra = busNo.toUpperCase().startsWith('V-') ||
        busNo.toUpperCase().startsWith('KIA') ||
        busNo.toUpperCase().contains('VAJRA');

    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: isDark ? const Color(0xFF161822) : const Color(0xFFF8FAFC),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppTheme.getBorder(isDark)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              PillBadge(
                text: isVajra ? 'VAJRA AC' : 'BMTC ORDINARY',
                color: isVajra ? AppTheme.blue : AppTheme.bmtcColor,
                isSmall: true,
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Bus No: $busNo',
                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: textColor),
                  overflow: TextOverflow.ellipsis,
                ),
              ),
              const SizedBox(width: 6),
              Text(
                'Wait: ~$wait min',
                style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: AppTheme.bmtcColor),
              ),
            ],
          ),
          if (allDirect.isNotEmpty) ...[
            const SizedBox(height: 8),
            Row(
              children: [
                Text('Direct Buses: ', style: TextStyle(fontSize: 10, color: mutedColor, fontWeight: FontWeight.bold)),
                Expanded(
                  child: Wrap(
                    spacing: 4,
                    runSpacing: 4,
                    children: allDirect.take(8).map((b) {
                      final bStr = b.toString();
                      final isV = bStr.toUpperCase().startsWith('V-') || bStr.toUpperCase().startsWith('KIA');
                      final isChosen = _cleanBusNo(busNo) == _cleanBusNo(bStr);
                      final byRoute = (data['live_tracking'] as Map<String, dynamic>?)?['by_route'] as Map<String, dynamic>?;
                      final rLive = byRoute?[bStr] as Map<String, dynamic>?;
                      final hasLiveEta = (rLive?['approaching_count'] ?? 0) > 0 && rLive?['eta_minutes'] != null;
                      return InkWell(
                        onTap: () {
                          data['bus_number'] = bStr;
                          data['route'] = bStr;
                          onSelectBus?.call(bStr);
                        },
                        borderRadius: BorderRadius.circular(6),
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: isChosen
                                ? (isV ? AppTheme.blue : AppTheme.bmtcColor)
                                : (hasLiveEta ? AppTheme.green : (isV ? AppTheme.blue : AppTheme.bmtcColor)).withValues(alpha: 0.12),
                            borderRadius: BorderRadius.circular(6),
                            border: Border.all(
                              color: isChosen
                                  ? (isV ? AppTheme.blue : AppTheme.bmtcColor)
                                  : (hasLiveEta ? AppTheme.green : (isV ? AppTheme.blue : AppTheme.bmtcColor)).withValues(alpha: 0.45),
                              width: isChosen ? 1.5 : 1.0,
                            ),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              if (isChosen) ...[
                                const Icon(Icons.check_circle_rounded, size: 10, color: Colors.white),
                                const SizedBox(width: 3),
                              ] else if (hasLiveEta) ...[
                                Container(
                                  width: 5,
                                  height: 5,
                                  margin: const EdgeInsets.only(right: 4),
                                  decoration: const BoxDecoration(color: AppTheme.green, shape: BoxShape.circle),
                                ),
                              ],
                              Text(
                                hasLiveEta ? '$bStr · ${rLive!['eta_minutes']}m' : bStr,
                                style: TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.w800,
                                  color: isChosen ? Colors.white : (hasLiveEta ? AppTheme.green : (isV ? AppTheme.blue : AppTheme.bmtcColor)),
                                ),
                              ),
                            ],
                          ),
                        ),
                      );
                    }).toList(),
                  ),
                ),
              ],
            ),
          ],
          const SizedBox(height: 8),
          // Live BMTC Bus Radar & Nearest Approaching Recommendation
          if (data['live_tracking'] is Map<String, dynamic>) ...[
            Builder(builder: (context) {
              final lt = data['live_tracking'] as Map<String, dynamic>;
              final rec = lt['nearest_approaching_bus'] as Map<String, dynamic>?;
              final isApproaching = rec != null && rec['direction_status'] == 'approaching';
              final recRoute = (rec?['matched_plan_route'] ?? rec?['route_short_name'] ?? busNo).toString();
              final etaVal = rec?['eta_minutes'];
              final stopsAway = rec?['stops_away'];
              final curStop = rec?['current_stop_name']?.toString() ?? '';
              final plate = rec?['vehicle_label']?.toString() ?? '';
              return Container(
                margin: const EdgeInsets.only(bottom: 8),
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: (isApproaching ? AppTheme.green : mutedColor).withValues(alpha: 0.10),
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(
                    color: (isApproaching ? AppTheme.green : mutedColor).withValues(alpha: 0.4),
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Row(
                          children: [
                            Container(
                              width: 7,
                              height: 7,
                              decoration: BoxDecoration(
                                color: isApproaching ? AppTheme.green : mutedColor,
                                shape: BoxShape.circle,
                              ),
                            ),
                            const SizedBox(width: 6),
                            Text(
                              isApproaching ? 'LIVE BUS RADAR · NEAREST APPROACHING' : 'LIVE BUS RADAR',
                              style: TextStyle(
                                fontSize: 9.5,
                                fontWeight: FontWeight.w800,
                                letterSpacing: 0.4,
                                color: isApproaching ? AppTheme.green : mutedColor,
                              ),
                            ),
                          ],
                        ),
                        if (lt['feed_age_sec'] != null)
                          Text(
                            'GTFS-RT · ${lt['feed_age_sec']}s ago',
                            style: TextStyle(fontSize: 9.5, color: mutedColor, fontWeight: FontWeight.w600),
                          ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    if (rec != null) ...[
                      Row(
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                            decoration: BoxDecoration(
                              color: isApproaching ? AppTheme.green : const Color(0xFF64748B),
                              borderRadius: BorderRadius.circular(6),
                            ),
                            child: Text(
                              recRoute,
                              style: const TextStyle(color: Colors.white, fontSize: 10.5, fontWeight: FontWeight.w800),
                            ),
                          ),
                          if (plate.isNotEmpty) ...[
                            const SizedBox(width: 6),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                              decoration: BoxDecoration(
                                color: AppTheme.getCard(isDark),
                                borderRadius: BorderRadius.circular(5),
                                border: Border.all(color: AppTheme.getBorder(isDark)),
                              ),
                              child: Text('🚌 $plate', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: textColor)),
                            ),
                          ],
                          const SizedBox(width: 6),
                          Expanded(
                            child: Text(
                              isApproaching && etaVal != null
                                  ? (etaVal <= 1 ? 'Arriving now' : '$etaVal min away')
                                  : (rec['direction_status'] == 'passed_boarding' ? 'Last passed stop' : 'En route'),
                              style: TextStyle(
                                fontSize: 11.5,
                                fontWeight: FontWeight.w900,
                                color: isApproaching ? AppTheme.green : mutedColor,
                              ),
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 3),
                      Text(
                        '${stopsAway != null ? '$stopsAway stops away' : (rec['distance_to_board_km'] != null ? '${rec['distance_to_board_km']} km away' : '')}'
                        '${curStop.isNotEmpty ? ' · Near $curStop' : ''}',
                        style: TextStyle(fontSize: 10.5, color: mutedColor, fontWeight: FontWeight.w500),
                        overflow: TextOverflow.ellipsis,
                      ),
                      if (isApproaching && _cleanBusNo(recRoute) != _cleanBusNo(busNo)) ...[
                        const SizedBox(height: 6),
                        SizedBox(
                          height: 26,
                          child: ElevatedButton(
                            style: ElevatedButton.styleFrom(
                              backgroundColor: AppTheme.green,
                              foregroundColor: Colors.white,
                              padding: const EdgeInsets.symmetric(horizontal: 10),
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(7)),
                            ),
                            onPressed: () {
                              data['bus_number'] = recRoute;
                              data['route'] = recRoute;
                              onSelectBus?.call(recRoute);
                            },
                            child: Text('Board $recRoute ✓', style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w800)),
                          ),
                        ),
                      ],
                    ] else
                      Text(
                        'No active GPS ping on this route right now · Using schedule ETA.',
                        style: TextStyle(fontSize: 10.5, color: mutedColor),
                      ),
                  ],
                ),
              );
            }),
          ],
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Text(
                  cost >= 70
                      ? 'Pass Option: Daily Pass ₹70 (Vajra ₹120)'
                      : 'Ticket Fare: ₹$cost per passenger',
                  style: TextStyle(fontSize: 11, color: mutedColor, fontWeight: FontWeight.w500),
                  overflow: TextOverflow.ellipsis,
                ),
              ),
              const SizedBox(width: 8),
              Text(
                freq.toString(),
                style: TextStyle(fontSize: 11, color: mutedColor, fontWeight: FontWeight.w600),
              ),
            ],
          ),
          const SizedBox(height: 10),
          SizedBox(
            width: double.infinity,
            child: OutlinedButton.icon(
              icon: const Icon(Icons.list_alt_rounded, size: 14),
              label: const Text('See All Direct & Transfer Buses', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold)),
              style: OutlinedButton.styleFrom(
                foregroundColor: AppTheme.bmtcColor,
                side: const BorderSide(color: AppTheme.bmtcColor, width: 1.2),
                padding: const EdgeInsets.symmetric(vertical: 6),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
              ),
              onPressed: () async {
                final chosen = await showModalBottomSheet<Map<String, dynamic>>(
                  context: context,
                  isScrollControlled: true,
                  backgroundColor: Colors.transparent,
                  builder: (_) => AllBusesModal(
                    source: source ?? data['source']?.toString() ?? '',
                    destination: destination ?? data['destination']?.toString() ?? '',
                    onSelectBus: (busNo) {
                      data['bus_number'] = busNo;
                      data['route'] = busNo;
                      onSelectBus?.call(busNo);
                    },
                  ),
                );
                if (chosen != null && chosen['bus_number'] != null) {
                  final busNo = chosen['bus_number'].toString();
                  data['bus_number'] = busNo;
                  data['route'] = busNo;
                  onSelectBus?.call(busNo);
                }
              },
            ),
          ),
        ],
      ),
    );
  }

  // ── Metro details ──────────────────────────────────────────────────────────
  Widget _buildMetroDetails(bool isDark, Color textColor, Color mutedColor) {
    final costToken = data['cost'] ?? 35;
    final costSmart = data['cost_smart'] ?? ((costToken * 0.9).toInt());
    final stations = data['stations_crossed'] ??
        (data['segments'] is List && (data['segments'] as List).isNotEmpty && data['segments'][0]['stops'] is List
            ? (data['segments'][0]['stops'] as List).length - 1
            : 7);
    final interchanges = data['interchanges'] as List<dynamic>? ?? [];
    final lineName = (data['line'] ??
        (data['segments'] is List && (data['segments'] as List).isNotEmpty ? data['segments'][0]['route'] : null) ??
        'Purple Line').toString();
    final isGreen = lineName.toLowerCase().contains('green');
    final isYellow = lineName.toLowerCase().contains('yellow');
    final isPink = lineName.toLowerCase().contains('pink');
    final lineColor = isGreen ? const Color(0xFF22C55E) : (isYellow ? const Color(0xFFEAB308) : (isPink ? const Color(0xFFEC4899) : const Color(0xFF8B5CF6)));

    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: isDark ? const Color(0xFF161822) : const Color(0xFFF8FAFC),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppTheme.getBorder(isDark)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: [
                  PillBadge(text: lineName.toUpperCase(), color: lineColor, isSmall: true),
                  const SizedBox(width: 8),
                  Text(
                    '$stations Stations Crossed',
                    style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: textColor),
                  ),
                ],
              ),
              Text(
                'Freq: 5-8 min',
                style: TextStyle(fontSize: 11, color: lineColor, fontWeight: FontWeight.bold),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: [
                  Text('Token: ₹$costToken', style: TextStyle(fontSize: 11, color: textColor, fontWeight: FontWeight.w600)),
                  const SizedBox(width: 10),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                    decoration: BoxDecoration(
                      color: AppTheme.green.withValues(alpha: 0.15),
                      borderRadius: BorderRadius.circular(6),
                      border: Border.all(color: AppTheme.green.withValues(alpha: 0.3)),
                    ),
                    child: Text(
                      'Smart Card: ₹$costSmart',
                      style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w900, color: AppTheme.green),
                    ),
                  ),
                ],
              ),
              Text(
                interchanges.isEmpty ? 'Direct · No Interchange' : '${interchanges.length} Interchange(s)',
                style: TextStyle(fontSize: 10.5, color: interchanges.isEmpty ? AppTheme.green : AppTheme.yellow, fontWeight: FontWeight.w700),
              ),
            ],
          ),
          if (interchanges.isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(
              'Interchange at ${interchanges.join(", ")} Station',
              style: TextStyle(fontSize: 11, color: AppTheme.yellow, fontWeight: FontWeight.bold),
            ),
          ],
        ],
      ),
    );
  }

  // ── Car / Two-Wheeler details ──────────────────────────────────────────────
  Widget _buildCarDetails(bool isDark, Color textColor, Color mutedColor) {
    final fuel = data['fuel_cost'] ?? data['cost'] ?? 0;
    final parking = data['parking_cost'] ?? 0;
    final vehicleName = data['vehicle']?.toString();
    final vtype = (data['vtype'] ?? '').toString().toLowerCase();
    final routingProfile = (data['routing_profile'] ?? '').toString().toLowerCase();
    final isTwoWheeler = vtype == 'bike' || vtype == 'scooter' || routingProfile == 'two_wheeler';
    final routeLabel = data['route_label']?.toString() ??
        (isTwoWheeler ? '2-Wheeler Shortcut Route' : '4-Wheeler Arterial Route');
    final mileage = (data['mileage'] as num?)?.toDouble();
    final fuelNeeded = (data['fuel_needed'] as num?)?.toDouble() ??
        (data['fuel_breakdown']?['litres'] as num?)?.toDouble();
    final costPerKm = (data['cost_per_km'] as num?)?.toDouble();

    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: isDark ? const Color(0xFF161822) : const Color(0xFFF8FAFC),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppTheme.getBorder(isDark)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (vehicleName != null && vehicleName.isNotEmpty) ...[
            Row(
              children: [
                Icon(
                  isTwoWheeler ? Icons.two_wheeler_rounded : Icons.directions_car_rounded,
                  size: 16,
                  color: AppTheme.carColor,
                ),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    vehicleName,
                    style: TextStyle(fontSize: 12, fontWeight: FontWeight.w900, color: textColor),
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
                if (mileage != null)
                  Text(
                    '${mileage.toStringAsFixed(1)} km/L',
                    style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: mutedColor),
                  ),
              ],
            ),
            const SizedBox(height: 6),
          ],
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
            decoration: BoxDecoration(
              color: (isTwoWheeler ? AppTheme.green : AppTheme.blue).withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(6),
            ),
            child: Text(
              routeLabel,
              style: TextStyle(
                fontSize: 10,
                fontWeight: FontWeight.w800,
                color: isTwoWheeler ? AppTheme.green : AppTheme.blue,
              ),
            ),
          ),
          const SizedBox(height: 8),
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            runAlignment: WrapAlignment.center,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: 8,
            runSpacing: 4,
            children: [
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(Icons.local_gas_station_rounded, size: 16, color: AppTheme.carColor),
                  const SizedBox(width: 6),
                  Text(
                    'Fuel: ₹$fuel',
                    style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: textColor),
                  ),
                  if (fuelNeeded != null) ...[
                    const SizedBox(width: 6),
                    Text('(${fuelNeeded.toStringAsFixed(2)}L)', style: TextStyle(fontSize: 11, color: mutedColor)),
                  ],
                ],
              ),
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(Icons.local_parking_rounded, size: 15, color: AppTheme.blue),
                  const SizedBox(width: 4),
                  Text(
                    'Parking: ₹$parking',
                    style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: mutedColor),
                  ),
                ],
              ),
            ],
          ),
          if (costPerKm != null) ...[
            const SizedBox(height: 6),
            Text(
              'Running cost: ~₹${costPerKm.toStringAsFixed(2)} per km',
              style: TextStyle(fontSize: 10.5, color: mutedColor, fontWeight: FontWeight.w500),
            ),
          ],
        ],
      ),
    );
  }

  // ── Eco (Bicycle & Walk) details ───────────────────────────────────────────
  Widget _buildEcoDetails(bool isDark, Color textColor, Color mutedColor) {
    final calories = ((data['distance'] ?? 2.0) * 45).toInt();

    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: isDark ? const Color(0xFF161822) : const Color(0xFFF8FAFC),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            children: [
              const Icon(Icons.local_fire_department_rounded, size: 14, color: AppTheme.red),
              const SizedBox(width: 4),
              Text(
                '~$calories kcal burned',
                style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: textColor),
              ),
            ],
          ),
          const PillBadge(text: '100% ZERO CARBON', color: AppTheme.green, isSmall: true),
        ],
      ),
    );
  }
}
