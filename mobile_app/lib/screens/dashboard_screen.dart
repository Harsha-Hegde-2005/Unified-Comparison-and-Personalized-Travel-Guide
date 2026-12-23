import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../utils/web_helper/web_helper.dart';
import '../services/api_service.dart';
import '../services/recent_searches_store.dart';
import '../theme.dart';
import '../widgets/modals.dart';
import '../widgets/app_settings_modal.dart';
import '../widgets/travel_showcase_widgets.dart';
import '../widgets/playstore_ui.dart';
import 'partner_simulation_screen.dart';
import 'ride_calendar_screen.dart';
import 'landing_showcase_screen.dart';

class DashboardScreen extends StatefulWidget {
  final ValueNotifier<ThemeMode> themeNotifier;
  final ValueNotifier<String> mapStyleNotifier;
  final ValueNotifier<String> mapProviderNotifier;
  final String username;
  final VoidCallback onOpenLogin;
  final VoidCallback onNavigateToChat;
  final VoidCallback onNavigateToMap;
  final ValueChanged<Map<String, String>> onNavigateToPlanWithRoute;
  final VoidCallback onNavigateToTransit;
  final ValueChanged<int>? onNavigateToTransitWithTab;

  const DashboardScreen({
    super.key,
    required this.themeNotifier,
    required this.mapStyleNotifier,
    required this.mapProviderNotifier,
    required this.username,
    required this.onOpenLogin,
    required this.onNavigateToChat,
    required this.onNavigateToMap,
    required this.onNavigateToPlanWithRoute,
    required this.onNavigateToTransit,
    this.onNavigateToTransitWithTab,
  });

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  late String _timeString;
  late String _dateString;
  late Timer _timer;

  Map<String, dynamic>? _dashboardData;
  List<dynamic>? _vehicles;
  List<dynamic>? _documents;
  Map<String, dynamic>? _docQuota;
  int _dashPage = 0; // 0: Overview, 1: Tools, 2: Trips, 3: Vault, 4: Explore
  int _tripsSubTab = 0; // 0: Recent, 1: Saved
  int _vaultSubTab = 0; // 0: Garage, 1: Cloud Glovebox

  @override
  void initState() {
    super.initState();
    _timeString = _formatDateTime(DateTime.now(), 'hh:mm a');
    _dateString = _formatDateTime(DateTime.now(), 'EEE, MMM d, yyyy');
    _timer = Timer.periodic(const Duration(seconds: 1), (_) => _getTime());
    _loadData();
  }

  @override
  void dispose() {
    _timer.cancel();
    super.dispose();
  }

  void _getTime() {
    final now = DateTime.now();
    if (mounted) {
      setState(() {
        _timeString = _formatDateTime(now, 'hh:mm a');
        _dateString = _formatDateTime(now, 'EEE, MMM d, yyyy');
      });
    }
  }

  String _formatDateTime(DateTime dt, String format) => DateFormat(format).format(dt);

  String _getGreeting() {
    final h = DateTime.now().hour;
    if (h < 12) return 'Good Morning';
    if (h < 17) return 'Good Afternoon';
    return 'Good Evening';
  }

  Future<void> _loadData() async {
    final dashboard = await ApiService.fetchDashboard();
    final vehicles = await ApiService.fetchVehicles();
    final documents = await ApiService.fetchDocuments();
    final docQuota = await ApiService.fetchDocumentQuota();

    if (dashboard != null) {
      final recentList = dashboard['recent'] as List<dynamic>?;
      if (recentList != null && recentList.isNotEmpty) {
        RecentSearchesStore.loadFromBackendList(recentList);
      }
    }

    if (mounted) {
      setState(() {
        _dashboardData = dashboard;
        _vehicles = vehicles;
        _documents = documents;
        _docQuota = docQuota;
      });
    }
  }

  static const List<Map<String, dynamic>> _popularVehicles = [
    {'name': 'Toyota Innova Crysta', 'fuel': 'Diesel', 'eff': 12.0},
    {'name': 'Toyota Innova Hycross', 'fuel': 'Petrol', 'eff': 16.1},
    {'name': 'Toyota Innova Hycross Hybrid', 'fuel': 'Petrol', 'eff': 23.2},
    {'name': 'Toyota Fortuner', 'fuel': 'Diesel', 'eff': 10.5},
    {'name': 'Toyota Fortuner Petrol', 'fuel': 'Petrol', 'eff': 9.0},
    {'name': 'Toyota Urban Cruiser Hyryder', 'fuel': 'Petrol', 'eff': 21.1},
    {'name': 'Toyota Urban Cruiser Hyryder Hybrid', 'fuel': 'Petrol', 'eff': 27.9},
    {'name': 'Toyota Glanza', 'fuel': 'Petrol', 'eff': 22.3},
    {'name': 'Toyota Glanza CNG', 'fuel': 'CNG', 'eff': 30.6},
    {'name': 'Toyota Rumion', 'fuel': 'Petrol', 'eff': 20.5},
    {'name': 'Toyota Hilux', 'fuel': 'Diesel', 'eff': 10.0},
    {'name': 'Toyota Camry Hybrid', 'fuel': 'Petrol', 'eff': 19.1},
    {'name': 'Maruti Suzuki Swift', 'fuel': 'Petrol', 'eff': 24.8},
    {'name': 'Maruti Suzuki Baleno', 'fuel': 'Petrol', 'eff': 22.3},
    {'name': 'Maruti Suzuki Brezza', 'fuel': 'Petrol', 'eff': 17.3},
    {'name': 'Maruti Suzuki Grand Vitara', 'fuel': 'Petrol', 'eff': 21.1},
    {'name': 'Hyundai Creta', 'fuel': 'Petrol', 'eff': 17.4},
    {'name': 'Hyundai Venue', 'fuel': 'Petrol', 'eff': 17.5},
    {'name': 'Tata Nexon', 'fuel': 'Petrol', 'eff': 17.4},
    {'name': 'Tata Nexon EV', 'fuel': 'Electric', 'eff': 7.2},
    {'name': 'Tata Punch', 'fuel': 'Petrol', 'eff': 20.0},
    {'name': 'Mahindra Thar', 'fuel': 'Diesel', 'eff': 15.2},
    {'name': 'Mahindra XUV700', 'fuel': 'Diesel', 'eff': 16.5},
    {'name': 'Mahindra Scorpio-N', 'fuel': 'Diesel', 'eff': 15.0},
    {'name': 'Kia Seltos', 'fuel': 'Petrol', 'eff': 17.0},
    {'name': 'Honda City', 'fuel': 'Petrol', 'eff': 17.8},
    {'name': 'Honda Elevate', 'fuel': 'Petrol', 'eff': 16.9},
    {'name': 'Honda Activa 6G', 'fuel': 'Petrol', 'eff': 50.0},
    {'name': 'Royal Enfield Classic 350', 'fuel': 'Petrol', 'eff': 37.0},
    {'name': 'Ather 450X EV', 'fuel': 'Electric', 'eff': 28.0},
    {'name': 'Ola S1 Pro EV', 'fuel': 'Electric', 'eff': 26.0},
  ];

  void _showAddVehicleDialog() {
    TextEditingController nameCtrl = TextEditingController();
    String fuelType = 'Petrol';
    final effCtrl = TextEditingController(text: '15.0');

    showDialog(
      context: context,
      builder: (context) {
        return StatefulBuilder(
          builder: (context, setDialogState) {
            return AlertDialog(
              title: const Text('Add Vehicle to Garage'),
              content: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Autocomplete<Map<String, dynamic>>(
                      displayStringForOption: (opt) => opt['name'] as String,
                      optionsBuilder: (TextEditingValue textEditingValue) {
                        if (textEditingValue.text.isEmpty) {
                          return _popularVehicles.take(6);
                        }
                        final q = textEditingValue.text.toLowerCase();
                        return _popularVehicles.where((v) =>
                            (v['name'] as String).toLowerCase().contains(q) ||
                            (v['fuel'] as String).toLowerCase().contains(q));
                      },
                      onSelected: (Map<String, dynamic> selection) {
                        setDialogState(() {
                          final f = selection['fuel'] as String;
                          fuelType = f == 'EV' ? 'Electric' : f;
                          effCtrl.text = (selection['eff'] as double).toString();
                        });
                      },
                      fieldViewBuilder: (context, textEditingController, focusNode, onFieldSubmitted) {
                        nameCtrl = textEditingController;
                        return TextField(
                          controller: textEditingController,
                          focusNode: focusNode,
                          decoration: const InputDecoration(
                            labelText: 'Vehicle Model (e.g. Toyota Innova, Swift)',
                            border: OutlineInputBorder(),
                            suffixIcon: Icon(Icons.arrow_drop_down),
                          ),
                        );
                      },
                    ),
                    const SizedBox(height: 12),
                    DropdownButtonFormField<String>(
                      initialValue: fuelType,
                      decoration: const InputDecoration(labelText: 'Fuel Type', border: OutlineInputBorder()),
                      items: const [
                        DropdownMenuItem(value: 'Petrol', child: Text('Petrol')),
                        DropdownMenuItem(value: 'Diesel', child: Text('Diesel')),
                        DropdownMenuItem(value: 'Electric', child: Text('Electric (EV)')),
                        DropdownMenuItem(value: 'CNG', child: Text('CNG')),
                      ],
                      onChanged: (v) {
                        if (v != null) {
                          setDialogState(() {
                            fuelType = v;
                          });
                        }
                      },
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: effCtrl,
                      keyboardType: TextInputType.number,
                      decoration: InputDecoration(
                        labelText: fuelType == 'Electric' ? 'Efficiency (km/kWh)' : 'Efficiency (km/L)',
                        border: const OutlineInputBorder(),
                      ),
                    ),
                  ],
                ),
              ),
              actions: [
                TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
                ElevatedButton(
                  onPressed: () async {
                    final name = nameCtrl.text.trim();
                    final eff = double.tryParse(effCtrl.text.trim()) ?? 14.0;
                    if (name.isNotEmpty) {
                      await ApiService.addVehicle(name, fuelType == 'Electric' ? 'EV' : fuelType, eff);
                      if (context.mounted) {
                        Navigator.pop(context);
                      }
                      _loadData();
                    }
                  },
                  child: const Text('Add'),
                ),
              ],
            );
          },
        );
      },
    );
  }

  void _showAddDocumentDialog() {
    showDialog(
      context: context,
      builder: (context) => _AddDocumentDialog(onSaved: _loadData),
    );
  }

  Map<String, dynamic> _getDocExpiryStatus(String? expiryStr) {
    if (expiryStr == null || expiryStr.isEmpty) {
      return {'label': 'VALID', 'color': AppTheme.green};
    }
    try {
      final expiry = DateTime.parse(expiryStr);
      final now = DateTime.now();
      final diffDays = expiry.difference(now).inDays;

      if (diffDays < 0) {
        return {'label': 'EXPIRED', 'color': AppTheme.red};
      } else if (diffDays <= 30) {
        return {'label': 'EXPIRING IN ${diffDays}d', 'color': AppTheme.yellow};
      } else {
        return {'label': 'VALID', 'color': AppTheme.green};
      }
    } catch (_) {
      return {'label': 'VALID', 'color': AppTheme.green};
    }
  }

  void _openDocumentFile(Map<String, dynamic> doc) {
    final docId = doc['id'];
    final tokenParam = ApiService.token != null && ApiService.token!.isNotEmpty ? '?token=${Uri.encodeComponent(ApiService.token!)}' : '';
    final fileUrl = '${ApiService.baseUrl}/api/user/documents/$docId/file$tokenParam';
    final filePath = (doc['file_path'] ?? fileUrl).toString();

    final dType = doc['doc_type'] ?? doc['name'] ?? doc['document_type'] ?? 'Document';
    final dNum = doc['doc_number'] ?? doc['number'] ?? '';
    final dExpiry = doc['expiry_date']?.toString();
    final status = _getDocExpiryStatus(dExpiry);

    showDialog(
      context: context,
      builder: (context) {
        final isDark = Theme.of(context).brightness == Brightness.dark;
        return AlertDialog(
          backgroundColor: AppTheme.getCard(isDark),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          title: Row(
            children: [
              const Icon(Icons.folder_special_rounded, color: Color(0xFF7C3AED), size: 24),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  dType.toString(),
                  style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16, color: AppTheme.getText(isDark)),
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ],
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (dNum.toString().isNotEmpty) ...[
                Text('Document Number:', style: TextStyle(fontSize: 11, color: AppTheme.getMuted(isDark))),
                Text(dNum.toString(), style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold, color: AppTheme.getText(isDark))),
                const SizedBox(height: 10),
              ],
              if (dExpiry != null) ...[
                Text('Expiry Date:', style: TextStyle(fontSize: 11, color: AppTheme.getMuted(isDark))),
                Row(
                  children: [
                    Text(dExpiry, style: TextStyle(fontSize: 13, fontWeight: FontWeight.bold, color: AppTheme.getText(isDark))),
                    const SizedBox(width: 8),
                    PillBadge(text: status['label'] as String, color: status['color'] as Color, isSmall: true),
                  ],
                ),
                const SizedBox(height: 14),
              ],
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: isDark ? Colors.grey.shade900 : Colors.grey.shade100,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: const Color(0xFF7C3AED).withValues(alpha: 0.3)),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.picture_as_pdf_rounded, color: Colors.redAccent, size: 28),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('Document File Link:', style: TextStyle(fontSize: 10, color: AppTheme.getMuted(isDark))),
                          Text(filePath.isNotEmpty ? filePath : '/uploads/document.pdf',
                              style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: AppTheme.getText(isDark)),
                              overflow: TextOverflow.ellipsis),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('Close'),
            ),
            ElevatedButton.icon(
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF7C3AED),
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
              ),
              onPressed: () {
                WebHelper.openUrl(fileUrl);
              },
              icon: const Icon(Icons.open_in_new_rounded, size: 16),
              label: const Text('Open & View File'),
            ),
          ],
        );
      },
    );
  }

  void _showSettingsBottomSheet() {
    showAppSettingsModal(
      context,
      themeNotifier: widget.themeNotifier,
      mapStyleNotifier: widget.mapStyleNotifier,
      mapProviderNotifier: widget.mapProviderNotifier,
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = AppTheme.getCard(isDark);
    final textColor = AppTheme.getText(isDark);
    final mutedColor = AppTheme.getMuted(isDark);

    final savedJourneys = (_dashboardData?['saved'] as List<dynamic>?) ?? (_dashboardData?['saved_journeys'] as List<dynamic>?) ?? [];

    final rawRecent = (_dashboardData?['recent'] as List<dynamic>?) ?? (_dashboardData?['recent_searches'] as List<dynamic>?);
    final List<Map<String, String>> recentJourneys = [];
    if (rawRecent != null && rawRecent.isNotEmpty) {
      for (final item in rawRecent) {
        if (item is Map) {
          final src = item['source']?.toString() ?? item['from_stop']?.toString() ?? item['from']?.toString() ?? '';
          final dst = item['destination']?.toString() ?? item['to_stop']?.toString() ?? item['to']?.toString() ?? '';
          if (src.isNotEmpty && dst.isNotEmpty) {
            recentJourneys.add({'source': src, 'destination': dst});
          }
        }
      }
    }
    if (recentJourneys.isEmpty) {
      recentJourneys.addAll(RecentSearchesStore.searches);
    }
    final displayRecent = recentJourneys.take(5).toList();

    final totalCO2 = (_dashboardData?['total_co2_saved'] as num?)?.toDouble() ?? 0.0;
    final totalCompleted = (_dashboardData?['total_completed'] as num?)?.toInt() ?? 0;
    final totalSpent = (_dashboardData?['total_spent'] as num?)?.toInt() ?? 0;
    final spentByMode = (_dashboardData?['spent_by_mode'] as Map<String, dynamic>?) ?? {};
    final trees = (totalCO2 / 20.0).toStringAsFixed(1);

    return Scaffold(
      appBar: AppBar(
        title: const Text('BengaluruGo', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 17)),
        actions: [
          // Ride Mode Companion Button (matches website header)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 4),
            child: ElevatedButton.icon(
              style: ElevatedButton.styleFrom(
                backgroundColor: AppTheme.green,
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 0),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
                elevation: 0,
              ),
              onPressed: () {
                showModalBottomSheet(
                  context: context,
                  isScrollControlled: true,
                  backgroundColor: Colors.transparent,
                  builder: (context) => const RideModeModal(),
                );
              },
              icon: const Icon(Icons.rocket_launch_rounded, size: 14),
              label: const Text('Ride Mode', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w900)),
            ),
          ),
          IconButton(
            icon: const Icon(Icons.wb_sunny_rounded, color: Colors.amber),
            tooltip: 'Live Bengaluru Weather',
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
            icon: Icon(isDark ? Icons.light_mode_rounded : Icons.dark_mode_rounded),
            tooltip: 'Toggle Theme',
            onPressed: () {
              widget.themeNotifier.value = isDark ? ThemeMode.light : ThemeMode.dark;
            },
          ),
          IconButton(
            icon: const Icon(Icons.settings_outlined),
            tooltip: 'Settings',
            onPressed: _showSettingsBottomSheet,
          ),
        ],
      ),
      body: Column(
        children: [
          // Pinned Compact Profile & Sync Strip
          Container(
            margin: const EdgeInsets.fromLTRB(12, 8, 12, 6),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            decoration: BoxDecoration(
              color: cardBg,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: AppTheme.getBorder(isDark)),
            ),
            child: Row(
              children: [
                CircleAvatar(
                  radius: 13,
                  backgroundColor: widget.username != 'Guest'
                      ? AppTheme.green.withValues(alpha: 0.2)
                      : Colors.grey.withValues(alpha: 0.2),
                  child: Icon(
                    widget.username != 'Guest' ? Icons.person_rounded : Icons.person_outline_rounded,
                    size: 15,
                    color: widget.username != 'Guest' ? AppTheme.green : mutedColor,
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        widget.username != 'Guest' ? '${_getGreeting()}, ${widget.username}' : 'Guest Commuter',
                        style: TextStyle(fontWeight: FontWeight.w800, fontSize: 12.5, color: textColor),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      Text(
                        '$_timeString · $_dateString',
                        style: TextStyle(fontSize: 10, color: mutedColor),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  tooltip: 'Refresh Data',
                  icon: Icon(Icons.refresh_rounded, size: 18, color: mutedColor),
                  visualDensity: VisualDensity.compact,
                  onPressed: _loadData,
                ),
                TextButton.icon(
                  style: TextButton.styleFrom(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    visualDensity: VisualDensity.compact,
                  ),
                  onPressed: widget.onOpenLogin,
                  icon: Icon(
                    widget.username != 'Guest' ? Icons.logout_rounded : Icons.login_rounded,
                    size: 14,
                    color: widget.username != 'Guest' ? AppTheme.red : AppTheme.bmtcColor,
                  ),
                  label: Text(
                    widget.username != 'Guest' ? 'Log Out' : 'Sign In',
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.bold,
                      color: widget.username != 'Guest' ? AppTheme.red : AppTheme.bmtcColor,
                    ),
                  ),
                ),
              ],
            ),
          ),

          // 5-Page Button Switcher (Overview · Tools · Trips · Vault · Explore)
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 0, 12, 8),
            child: Row(
              children: [
                _dashNavPill(0, 'Overview', Icons.dashboard_rounded, const Color(0xFF7C3AED), isDark, textColor),
                const SizedBox(width: 5),
                _dashNavPill(1, 'Tools', Icons.apps_rounded, AppTheme.bmtcColor, isDark, textColor),
                const SizedBox(width: 5),
                _dashNavPill(2, 'Trips', Icons.route_rounded, AppTheme.blue, isDark, textColor),
                const SizedBox(width: 5),
                _dashNavPill(3, 'Vault', Icons.folder_special_rounded, AppTheme.metroColor, isDark, textColor),
                const SizedBox(width: 5),
                _dashNavPill(4, 'Explore', Icons.auto_awesome_rounded, const Color(0xFFEC4899), isDark, textColor),
              ],
            ),
          ),

          // Active Single-Screen Viewport (Zero endless vertical scrolling)
          Expanded(
            child: IndexedStack(
              index: _dashPage,
              children: [
                // PAGE 0: OVERVIEW (Single-viewport layout)
                Padding(
                  padding: const EdgeInsets.fromLTRB(12, 2, 12, 10),
                  child: Column(
                    children: [
                      // Hero Card with Bengaluru Imagery + Plan CTA
                      Expanded(
                        flex: 5,
                        child: Container(
                          width: double.infinity,
                          clipBehavior: Clip.antiAlias,
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(18),
                            boxShadow: [
                              BoxShadow(
                                color: const Color(0xFF7C3AED).withValues(alpha: 0.25),
                                blurRadius: 12,
                                offset: const Offset(0, 5),
                              ),
                            ],
                          ),
                          child: Stack(
                            fit: StackFit.expand,
                            children: [
                              Image.asset('assets/images/hero.jpg', fit: BoxFit.cover),
                              Container(
                                decoration: BoxDecoration(
                                  gradient: LinearGradient(
                                    colors: [
                                      const Color(0xFF0A0D18).withValues(alpha: 0.88),
                                      const Color(0xFF4C1D95).withValues(alpha: 0.65),
                                      const Color(0xFF0A0D18).withValues(alpha: 0.72),
                                    ],
                                    begin: Alignment.bottomLeft,
                                    end: Alignment.topRight,
                                  ),
                                ),
                              ),
                              Padding(
                                padding: const EdgeInsets.all(14),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  children: [
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                      children: [
                                        Container(
                                          padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                                          decoration: BoxDecoration(
                                            color: Colors.white.withValues(alpha: 0.16),
                                            borderRadius: BorderRadius.circular(12),
                                          ),
                                          child: const Text(
                                            'LIVE GTFS-RT TELEMETRY',
                                            style: TextStyle(color: Colors.white, fontSize: 9.5, fontWeight: FontWeight.w800, letterSpacing: 0.5),
                                          ),
                                        ),
                                        InkWell(
                                          onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const PartnerSimulationScreen())),
                                          borderRadius: BorderRadius.circular(12),
                                          child: Container(
                                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                            decoration: BoxDecoration(
                                              color: const Color(0xFF38BDF8).withValues(alpha: 0.25),
                                              borderRadius: BorderRadius.circular(12),
                                              border: Border.all(color: const Color(0xFF38BDF8).withValues(alpha: 0.5)),
                                            ),
                                            child: const Text(
                                              'Partner Sim →',
                                              style: TextStyle(color: Colors.white, fontSize: 9.5, fontWeight: FontWeight.w800),
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                    Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        const Text(
                                          'Smarter Daily Commutes Across Bengaluru',
                                          style: TextStyle(color: Colors.white, fontWeight: FontWeight.w900, fontSize: 15.5, height: 1.15),
                                        ),
                                        const SizedBox(height: 8),
                                        SizedBox(
                                          width: double.infinity,
                                          child: ElevatedButton.icon(
                                            style: ElevatedButton.styleFrom(
                                              backgroundColor: Colors.white,
                                              foregroundColor: const Color(0xFF4C1D95),
                                              elevation: 0,
                                              padding: const EdgeInsets.symmetric(vertical: 10),
                                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                                            ),
                                            onPressed: () => widget.onNavigateToPlanWithRoute({}),
                                            icon: const Icon(Icons.explore_rounded, size: 17),
                                            label: const Text('Plan New Journey →', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 12.5)),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(height: 8),

                      // KPI Grid (2x2 compact non-scrolling telemetry cards)
                      Row(
                        children: [
                          _kpiTile('GPS Rides', '$totalCompleted', Icons.verified_rounded, AppTheme.green, cardBg, isDark, textColor, mutedColor),
                          const SizedBox(width: 8),
                          _kpiTile('Total Spent', '₹$totalSpent', Icons.payments_rounded, AppTheme.bmtcColor, cardBg, isDark, textColor, mutedColor),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          _kpiTile('CO₂ Saved', '${totalCO2.toStringAsFixed(1)} kg', Icons.eco_rounded, const Color(0xFF10B981), cardBg, isDark, textColor, mutedColor),
                          const SizedBox(width: 8),
                          _kpiTile('Trees Equiv.', trees, Icons.park_rounded, AppTheme.metroPurple, cardBg, isDark, textColor, mutedColor),
                        ],
                      ),

                      if (spentByMode.isNotEmpty) ...[
                        const SizedBox(height: 8),
                        SizedBox(
                          height: 26,
                          child: ListView(
                            scrollDirection: Axis.horizontal,
                            children: spentByMode.entries.map((e) => Container(
                              margin: const EdgeInsets.only(right: 6),
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                              decoration: BoxDecoration(
                                color: AppTheme.getModeColor(e.key).withValues(alpha: 0.14),
                                borderRadius: BorderRadius.circular(10),
                                border: Border.all(color: AppTheme.getModeColor(e.key).withValues(alpha: 0.4)),
                              ),
                              child: Text(
                                '${e.key.toUpperCase()}: ₹${e.value}',
                                style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: AppTheme.getModeColor(e.key)),
                              ),
                            )).toList(),
                          ),
                        ),
                      ],
                      const SizedBox(height: 8),

                      // Twin Spotlight Artwork Cards (Ride Mode Radar & AI Copilot)
                      Expanded(
                        flex: 4,
                        child: Row(
                          children: [
                            Expanded(
                              child: PlayStoreImageFeatureCard(
                                imageAsset: 'assets/images/card_ride_mode.jpg',
                                badge: 'GPS RADAR',
                                trailingTag: 'LIVE',
                                title: 'Ride Mode',
                                subtitle: 'Bus & Metro wake-up alarm',
                                accent: AppTheme.green,
                                onTap: () => showModalBottomSheet(
                                  context: context,
                                  isScrollControlled: true,
                                  backgroundColor: Colors.transparent,
                                  builder: (context) => const RideModeModal(),
                                ),
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: PlayStoreImageFeatureCard(
                                imageAsset: 'assets/images/card_ai_copilot.jpg',
                                badge: 'RIAR ENGINE',
                                trailingTag: 'AI',
                                title: 'AI Copilot',
                                subtitle: 'Plans, fares & schedules',
                                accent: const Color(0xFFA855F7),
                                onTap: widget.onNavigateToChat,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),

                // PAGE 1: TOOLS (Flagship Play Store Bento Layout — Zero simple flat icon boxes!)
                Padding(
                  padding: const EdgeInsets.fromLTRB(12, 2, 12, 10),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'TRANSIT SUITE & FLEET TELEMETRY',
                        style: TextStyle(fontSize: 10, fontWeight: FontWeight.w900, color: mutedColor, letterSpacing: 0.7),
                      ),
                      const SizedBox(height: 8),
                      // Top Feature Artwork Row
                      Expanded(
                        flex: 3,
                        child: Row(
                          children: [
                            Expanded(
                              child: PlayStoreImageFeatureCard(
                                imageAsset: 'assets/images/card_partner_fleet.jpg',
                                badge: 'PARTNER FLEET',
                                title: 'Live Simulation',
                                subtitle: 'Ola · Uber · Namma Yatri · Rapido',
                                accent: const Color(0xFF38BDF8),
                                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const PartnerSimulationScreen())),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: PlayStoreImageFeatureCard(
                                imageAsset: 'assets/images/travel_metro_skyline.jpg',
                                badge: '4 CORRIDORS',
                                title: 'Timetables',
                                subtitle: 'Outbound & Inbound GTFS',
                                accent: AppTheme.metroColor,
                                onTap: () {
                                  if (widget.onNavigateToTransitWithTab != null) {
                                    widget.onNavigateToTransitWithTab!(1);
                                  } else {
                                    widget.onNavigateToTransit();
                                  }
                                },
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 8),
                      // Artwork Utility Grid (4x2)
                      Expanded(
                        flex: 5,
                        child: LayoutBuilder(
                          builder: (context, constraints) {
                            const cols = 4;
                            const rows = 2;
                            const spacing = 7.0;
                            final cellW = (constraints.maxWidth - spacing * (cols - 1)) / cols;
                            final cellH = (constraints.maxHeight - spacing * (rows - 1)) / rows;
                            final ratio = (cellW / cellH).clamp(0.68, 1.45);
                            return GridView.count(
                              crossAxisCount: cols,
                              crossAxisSpacing: spacing,
                              mainAxisSpacing: spacing,
                              childAspectRatio: ratio,
                              physics: const NeverScrollableScrollPhysics(),
                              children: [
                                PlayStoreArtworkToolTile(
                                  title: 'Bus Routes',
                                  subtitle: '4,000+ lines',
                                  imageAsset: 'assets/images/travel_bmtc_boulevard.jpg',
                                  accent: AppTheme.bmtcColor,
                                  badgeIcon: Icons.alt_route_rounded,
                                  onTap: () {
                                    if (widget.onNavigateToTransitWithTab != null) {
                                      widget.onNavigateToTransitWithTab!(0);
                                    } else {
                                      widget.onNavigateToTransit();
                                    }
                                  },
                                ),
                                PlayStoreArtworkToolTile(
                                  title: 'Stops Info',
                                  subtitle: 'Nearest hubs',
                                  imageAsset: 'assets/images/hero.jpg',
                                  accent: AppTheme.blue,
                                  badgeIcon: Icons.pin_drop_rounded,
                                  onTap: () {
                                    if (widget.onNavigateToTransitWithTab != null) {
                                      widget.onNavigateToTransitWithTab!(3);
                                    } else {
                                      widget.onNavigateToTransit();
                                    }
                                  },
                                ),
                                PlayStoreArtworkToolTile(
                                  title: 'Fare Calc',
                                  subtitle: '₹6+ slabs',
                                  imageAsset: 'assets/images/card_partner_fleet.jpg',
                                  accent: AppTheme.carColor,
                                  badgeIcon: Icons.calculate_rounded,
                                  onTap: () => showModalBottomSheet(context: context, isScrollControlled: true, backgroundColor: Colors.transparent, builder: (context) => const FareCalculatorModal()),
                                ),
                                PlayStoreArtworkToolTile(
                                  title: 'Weather',
                                  subtitle: 'City forecast',
                                  imageAsset: 'assets/images/travel_bengaluru_landmarks.jpg',
                                  accent: Colors.amber,
                                  badgeIcon: Icons.wb_sunny_rounded,
                                  onTap: () => showModalBottomSheet(context: context, isScrollControlled: true, backgroundColor: Colors.transparent, builder: (context) => const WeatherReportModal()),
                                ),
                                PlayStoreArtworkToolTile(
                                  title: 'Calendar',
                                  subtitle: 'GPS rides',
                                  imageAsset: 'assets/images/card_vault_garage.jpg',
                                  accent: const Color(0xFFF59E0B),
                                  badgeIcon: Icons.calendar_month_rounded,
                                  onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => RideCalendarScreen(onPlanRoute: widget.onNavigateToPlanWithRoute))),
                                ),
                                PlayStoreArtworkToolTile(
                                  title: 'Live Radar',
                                  subtitle: 'BMTC map',
                                  imageAsset: 'assets/images/card_ride_mode.jpg',
                                  accent: AppTheme.green,
                                  badgeIcon: Icons.radar_rounded,
                                  onTap: widget.onNavigateToMap,
                                ),
                                PlayStoreArtworkToolTile(
                                  title: 'Fare Guide',
                                  subtitle: 'Tariff card',
                                  imageAsset: 'assets/images/travel_bmtc_boulevard.jpg',
                                  accent: AppTheme.multimodalColor,
                                  badgeIcon: Icons.menu_book_rounded,
                                  onTap: () => showModalBottomSheet(context: context, isScrollControlled: true, backgroundColor: Colors.transparent, builder: (context) => const FareGuideModal()),
                                ),
                                PlayStoreArtworkToolTile(
                                  title: 'About App',
                                  subtitle: 'Story & map',
                                  imageAsset: 'assets/images/card_ai_copilot.jpg',
                                  accent: const Color(0xFFA855F7),
                                  badgeIcon: Icons.auto_awesome_rounded,
                                  onTap: () => Navigator.push(
                                    context,
                                    MaterialPageRoute(
                                      builder: (ctx) => LandingShowcaseScreen(
                                        initialView: 'about',
                                        isLoggedIn: true,
                                        onBackToApp: () => Navigator.pop(ctx),
                                        onSignInClick: () => Navigator.pop(ctx),
                                        onSignUpClick: () => Navigator.pop(ctx),
                                      ),
                                    ),
                                  ),
                                ),
                              ],
                            );
                          },
                        ),
                      ),
                    ],
                  ),
                ),

                // PAGE 2: TRIPS (Recent / Saved Sub-Button Toggle)
                Padding(
                  padding: const EdgeInsets.fromLTRB(12, 4, 12, 12),
                  child: Column(
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: _subTabBtn(
                              active: _tripsSubTab == 0,
                              label: 'Recent (${displayRecent.length})',
                              color: AppTheme.blue,
                              onTap: () => setState(() => _tripsSubTab = 0),
                              isDark: isDark,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: _subTabBtn(
                              active: _tripsSubTab == 1,
                              label: 'Saved (${savedJourneys.length})',
                              color: AppTheme.bmtcColor,
                              onTap: () => setState(() => _tripsSubTab = 1),
                              isDark: isDark,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      Expanded(
                        child: _tripsSubTab == 0
                            ? (displayRecent.isEmpty
                                ? _emptyBox('No recent journeys searched yet.', Icons.history_rounded, cardBg, isDark, mutedColor)
                                : ListView.builder(
                                    itemCount: displayRecent.length,
                                    itemBuilder: (_, idx) {
                                      final item = displayRecent[idx];
                                      final s = item['source'] ?? '';
                                      final d = item['destination'] ?? '';
                                      return Card(
                                        color: cardBg,
                                        margin: const EdgeInsets.only(bottom: 8),
                                        shape: RoundedRectangleBorder(
                                          borderRadius: BorderRadius.circular(14),
                                          side: BorderSide(color: AppTheme.getBorder(isDark)),
                                        ),
                                        child: ListTile(
                                          leading: const Icon(Icons.history_rounded, color: AppTheme.blue, size: 20),
                                          title: Text('$s ➔ $d', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: textColor), maxLines: 1, overflow: TextOverflow.ellipsis),
                                          subtitle: Text('Tap to re-compare routes', style: TextStyle(fontSize: 10.5, color: mutedColor)),
                                          trailing: const Icon(Icons.arrow_forward_ios_rounded, size: 14),
                                          onTap: () => widget.onNavigateToPlanWithRoute({'source': s, 'destination': d}),
                                        ),
                                      );
                                    },
                                  ))
                            : (savedJourneys.isEmpty
                                ? _emptyBox('No saved journeys yet. Bookmark any search result!', Icons.bookmark_border_rounded, cardBg, isDark, mutedColor)
                                : ListView.builder(
                                    itemCount: savedJourneys.length,
                                    itemBuilder: (_, idx) {
                                      final j = savedJourneys[idx] as Map<String, dynamic>;
                                      final from = (j['from_stop'] ?? j['from'] ?? '').toString();
                                      final to = (j['to_stop'] ?? j['to'] ?? '').toString();
                                      final customName = j['custom_name'];
                                      final titleText = (customName != null && customName.toString().isNotEmpty) ? customName.toString() : '$from ➔ $to';
                                      final cost = j['cost'] ?? 0;
                                      final dur = j['duration'] ?? 0;
                                      return Card(
                                        color: cardBg,
                                        margin: const EdgeInsets.only(bottom: 8),
                                        shape: RoundedRectangleBorder(
                                          borderRadius: BorderRadius.circular(14),
                                          side: BorderSide(color: AppTheme.getBorder(isDark)),
                                        ),
                                        child: ListTile(
                                          leading: const Icon(Icons.bookmark_rounded, color: AppTheme.bmtcColor, size: 20),
                                          title: Text(titleText, style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: textColor), maxLines: 1, overflow: TextOverflow.ellipsis),
                                          subtitle: Text('${j['mode']?.toString().toUpperCase() ?? 'TRANSIT'} · $dur min · ₹$cost', style: TextStyle(fontSize: 10.5, color: mutedColor)),
                                          trailing: IconButton(
                                            icon: const Icon(Icons.delete_outline_rounded, size: 18, color: AppTheme.red),
                                            onPressed: () async {
                                              if (j['id'] != null) {
                                                await ApiService.deleteJourney(j['id'] as int);
                                                _loadData();
                                              }
                                            },
                                          ),
                                          onTap: () => widget.onNavigateToPlanWithRoute({'source': from, 'destination': to}),
                                        ),
                                      );
                                    },
                                  )),
                      ),
                    ],
                  ),
                ),

                // PAGE 3: VAULT (My Garage & Cloud Glovebox Sub-Button Toggle)
                Padding(
                  padding: const EdgeInsets.fromLTRB(12, 4, 12, 12),
                  child: Column(
                    children: [
                      SizedBox(
                        height: 92,
                        child: PlayStoreImageFeatureCard(
                          imageAsset: 'assets/images/card_vault_garage.jpg',
                          badge: 'ENCRYPTED CLOUD',
                          trailingTag: _vaultSubTab == 0 ? 'GARAGE' : '10 MB VAULT',
                          title: _vaultSubTab == 0 ? 'My Personal Garage' : 'Digital Glovebox Vault',
                          subtitle: _vaultSubTab == 0
                              ? 'Fuel & EV efficiency synced to journey comparisons'
                              : 'Driving License, RC & insurance synced web + app',
                          accent: const Color(0xFFA855F7),
                          onTap: _vaultSubTab == 0 ? _showAddVehicleDialog : _showAddDocumentDialog,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          Expanded(
                            child: _subTabBtn(
                              active: _vaultSubTab == 0,
                              label: 'My Garage (${_vehicles?.length ?? 0})',
                              color: AppTheme.carColor,
                              onTap: () => setState(() => _vaultSubTab = 0),
                              isDark: isDark,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: _subTabBtn(
                              active: _vaultSubTab == 1,
                              label: 'Cloud Glovebox (${_documents?.length ?? 0})',
                              color: const Color(0xFF7C3AED),
                              onTap: () => setState(() => _vaultSubTab = 1),
                              isDark: isDark,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            _vaultSubTab == 0
                                ? 'PERSONAL VEHICLES FOR MILEAGE CALCULATION'
                                : '10 MB ENCRYPTED CLOUD STORAGE',
                            style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: mutedColor),
                          ),
                          ElevatedButton.icon(
                            style: ElevatedButton.styleFrom(
                              backgroundColor: _vaultSubTab == 0 ? AppTheme.carColor : const Color(0xFF7C3AED),
                              foregroundColor: Colors.white,
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                              minimumSize: const Size(0, 30),
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                            ),
                            onPressed: _vaultSubTab == 0 ? _showAddVehicleDialog : _showAddDocumentDialog,
                            icon: const Icon(Icons.add_rounded, size: 14),
                            label: Text(_vaultSubTab == 0 ? 'Add Vehicle' : 'Add Doc', style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Expanded(
                        child: _vaultSubTab == 0
                            ? ((_vehicles == null || _vehicles!.isEmpty)
                                ? _emptyBox('No personal vehicles registered yet.', Icons.directions_car_outlined, cardBg, isDark, mutedColor)
                                : ListView.builder(
                                    itemCount: _vehicles!.length,
                                    itemBuilder: (_, idx) {
                                      final v = _vehicles![idx] as Map<String, dynamic>;
                                      return Card(
                                        color: cardBg,
                                        margin: const EdgeInsets.only(bottom: 8),
                                        shape: RoundedRectangleBorder(
                                          borderRadius: BorderRadius.circular(14),
                                          side: BorderSide(color: AppTheme.getBorder(isDark)),
                                        ),
                                        child: ListTile(
                                          leading: const Icon(Icons.directions_car_rounded, color: AppTheme.carColor),
                                          title: Text(v['name']?.toString() ?? 'Vehicle', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: textColor)),
                                          subtitle: Text('${v['fuel_type']} · ${v['efficiency']} km/l', style: TextStyle(fontSize: 11, color: mutedColor)),
                                          trailing: IconButton(
                                            icon: const Icon(Icons.delete_outline_rounded, size: 18, color: AppTheme.red),
                                            onPressed: () async {
                                              if (v['id'] != null) {
                                                await ApiService.deleteVehicle(v['id'] as int);
                                                _loadData();
                                              }
                                            },
                                          ),
                                        ),
                                      );
                                    },
                                  ))
                            : Column(
                                children: [
                                  if (_docQuota != null) ...[
                                    Container(
                                      margin: const EdgeInsets.only(bottom: 8),
                                      padding: const EdgeInsets.all(10),
                                      decoration: BoxDecoration(
                                        color: cardBg,
                                        borderRadius: BorderRadius.circular(12),
                                        border: Border.all(color: AppTheme.getBorder(isDark)),
                                      ),
                                      child: Column(
                                        children: [
                                          Row(
                                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                            children: [
                                              Text('Cloud Storage (Web & App)', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: textColor)),
                                              Text('${_docQuota!['used_mb'] ?? 0} / ${_docQuota!['reserved_mb'] ?? 10} MB', style: TextStyle(fontSize: 11, color: mutedColor)),
                                            ],
                                          ),
                                          const SizedBox(height: 5),
                                          LinearProgressIndicator(
                                            value: (((_docQuota!['used_percent'] as num?)?.toDouble() ?? 0.0) / 100.0).clamp(0.0, 1.0),
                                            backgroundColor: Colors.grey.withValues(alpha: 0.2),
                                            valueColor: const AlwaysStoppedAnimation<Color>(Color(0xFF7C3AED)),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ],
                                  Expanded(
                                    child: (_documents == null || _documents!.isEmpty)
                                        ? _emptyBox('No documents uploaded to Cloud Glovebox.', Icons.folder_open_rounded, cardBg, isDark, mutedColor)
                                        : ListView.builder(
                                            itemCount: _documents!.length,
                                            itemBuilder: (_, idx) {
                                              final d = _documents![idx] as Map<String, dynamic>;
                                              final status = _getDocExpiryStatus(d['expiry_date']?.toString());
                                              return Card(
                                                color: cardBg,
                                                margin: const EdgeInsets.only(bottom: 8),
                                                shape: RoundedRectangleBorder(
                                                  borderRadius: BorderRadius.circular(14),
                                                  side: BorderSide(color: AppTheme.getBorder(isDark)),
                                                ),
                                                child: ListTile(
                                                  leading: const Icon(Icons.description_rounded, color: Color(0xFF7C3AED)),
                                                  title: Text((d['doc_type'] ?? d['name'] ?? 'Document').toString(), style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: textColor)),
                                                  subtitle: Text('${d['doc_number'] ?? ''} · ${status['label']}', style: TextStyle(fontSize: 10.5, color: status['color'] as Color)),
                                                  onTap: () => _openDocumentFile(d),
                                                  trailing: IconButton(
                                                    icon: const Icon(Icons.delete_outline_rounded, size: 18, color: AppTheme.red),
                                                    onPressed: () async {
                                                      if (d['id'] != null) {
                                                        await ApiService.deleteDocument(d['id'] as int);
                                                        _loadData();
                                                      }
                                                    },
                                                  ),
                                                ),
                                              );
                                            },
                                          ),
                                  ),
                                ],
                              ),
                      ),
                    ],
                  ),
                ),

                // PAGE 4: EXPLORE (Full-Viewport Bengaluru Photography + Quotes + Hub Pills)
                Padding(
                  padding: const EdgeInsets.fromLTRB(12, 4, 12, 12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        child: TravelGalleryQuoteSlider(
                          expandImage: true,
                          onSelectCorridor: widget.onNavigateToPlanWithRoute,
                        ),
                      ),
                      const SizedBox(height: 10),
                      Text('POPULAR BENGALURU HUBS', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: mutedColor, letterSpacing: 0.5)),
                      const SizedBox(height: 6),
                      SizedBox(
                        height: 36,
                        child: ListView(
                          scrollDirection: Axis.horizontal,
                          children: [
                            _buildHubChip('Majestic (KBS)', 'Majestic', textColor, cardBg, isDark),
                            const SizedBox(width: 6),
                            _buildHubChip('Indiranagar', 'Indiranagar', textColor, cardBg, isDark),
                            const SizedBox(width: 6),
                            _buildHubChip('Whitefield ITPL', 'Whitefield', textColor, cardBg, isDark),
                            const SizedBox(width: 6),
                            _buildHubChip('Electronic City', 'Electronic City', textColor, cardBg, isDark),
                            const SizedBox(width: 6),
                            _buildHubChip('Silk Board', 'Silk Board', textColor, cardBg, isDark),
                            const SizedBox(width: 6),
                            _buildHubChip('Airport', 'Kempegowda International Airport', textColor, cardBg, isDark),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _dashNavPill(int idx, String label, IconData icon, Color accent, bool isDark, Color textColor) {
    final active = _dashPage == idx;
    return Expanded(
      child: InkWell(
        onTap: () => setState(() => _dashPage = idx),
        borderRadius: BorderRadius.circular(11),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          padding: const EdgeInsets.symmetric(vertical: 7, horizontal: 2),
          decoration: BoxDecoration(
            color: active ? accent.withValues(alpha: 0.16) : AppTheme.getCard(isDark),
            borderRadius: BorderRadius.circular(11),
            border: Border.all(color: active ? accent : AppTheme.getBorder(isDark)),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icon, size: 15, color: active ? accent : AppTheme.getMuted(isDark)),
              const SizedBox(height: 2),
              Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 9.5,
                  fontWeight: active ? FontWeight.w900 : FontWeight.w600,
                  color: active ? accent : textColor,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _kpiTile(String label, String value, IconData icon, Color color, Color cardBg, bool isDark, Color textColor, Color mutedColor) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
        decoration: BoxDecoration(
          color: cardBg,
          borderRadius: BorderRadius.circular(13),
          border: Border.all(color: AppTheme.getBorder(isDark)),
        ),
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(6),
              decoration: BoxDecoration(color: color.withValues(alpha: 0.14), borderRadius: BorderRadius.circular(9)),
              child: Icon(icon, size: 15, color: color),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(value, style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w900, color: textColor), maxLines: 1, overflow: TextOverflow.ellipsis),
                  Text(label, style: TextStyle(fontSize: 9.5, color: mutedColor), maxLines: 1, overflow: TextOverflow.ellipsis),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _subTabBtn({
    required bool active,
    required String label,
    required Color color,
    required VoidCallback onTap,
    required bool isDark,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 10),
        decoration: BoxDecoration(
          color: active ? color.withValues(alpha: 0.16) : AppTheme.getCard(isDark),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: active ? color : AppTheme.getBorder(isDark)),
        ),
        child: Text(
          label,
          textAlign: TextAlign.center,
          style: TextStyle(fontSize: 12, fontWeight: active ? FontWeight.w900 : FontWeight.w600, color: active ? color : AppTheme.getText(isDark)),
        ),
      ),
    );
  }

  Widget _emptyBox(String msg, IconData icon, Color cardBg, bool isDark, Color mutedColor) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        color: cardBg,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppTheme.getBorder(isDark)),
      ),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(icon, size: 32, color: mutedColor.withValues(alpha: 0.6)),
          const SizedBox(height: 8),
          Text(msg, textAlign: TextAlign.center, style: TextStyle(fontSize: 12, color: mutedColor)),
        ],
      ),
    );
  }

  Widget _buildHubChip(String label, String dest, Color textColor, Color cardBg, bool isDark) {
    return ActionChip(
      backgroundColor: cardBg,
      side: BorderSide(color: AppTheme.getBorder(isDark)),
      avatar: const Icon(Icons.place_rounded, size: 14, color: AppTheme.bmtcColor),
      label: Text(label, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: textColor)),
      onPressed: () {
        widget.onNavigateToPlanWithRoute({'destination': dest});
      },
    );
  }
}

class _AddDocumentDialog extends StatefulWidget {
  final VoidCallback onSaved;
  const _AddDocumentDialog({required this.onSaved});

  @override
  State<_AddDocumentDialog> createState() => _AddDocumentDialogState();
}

class _AddDocumentDialogState extends State<_AddDocumentDialog> {
  String _docType = 'Driving License';
  final _customDocTypeCtrl = TextEditingController();
  final _docNumCtrl = TextEditingController();
  final _expiryCtrl = TextEditingController(text: '2028-12-31');

  List<dynamic> _garageVehicles = [];
  String? _selectedGarageVehicle;

  String _attachedFileName = 'DL_Scan_2024.pdf';
  List<int>? _attachedBytes;
  bool _isUploading = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadGarageVehicles();
  }

  Future<void> _loadGarageVehicles() async {
    try {
      final vehs = await ApiService.fetchVehicles();
      if (vehs != null && mounted) {
        setState(() {
          _garageVehicles = vehs;
          if (_garageVehicles.isNotEmpty) {
            _selectedGarageVehicle = _garageVehicles.first['name']?.toString();
          }
        });
      }
    } catch (_) {}
  }

  void _pickDocumentFile() {
    if (kIsWeb) {
      WebHelper.triggerFileUpload((filename, bytes) {
        setState(() {
          _attachedFileName = filename;
          _attachedBytes = bytes;
        });
      });
      return;
    }

    final cleanType = (_docType == 'Other' ? (_customDocTypeCtrl.text.trim().isNotEmpty ? _customDocTypeCtrl.text.trim() : 'Document') : _docType)
        .replaceAll(RegExp(r'[^a-zA-Z0-9]'), '_');
    setState(() {
      _attachedFileName = '${cleanType}_Uploaded_Scan.pdf';
      _attachedBytes = [80, 68, 70, 45, 49, 46, 52, 10, 37, 195, 196, 197, 198];
    });
  }

  @override
  void dispose() {
    _customDocTypeCtrl.dispose();
    _docNumCtrl.dispose();
    _expiryCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = AppTheme.getCard(isDark);
    final textColor = AppTheme.getText(isDark);

    return AlertDialog(
      backgroundColor: cardBg,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      title: Text('Add Document to Glovebox', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 18, color: textColor)),
      content: SingleChildScrollView(
        child: SizedBox(
          width: MediaQuery.of(context).size.width * 0.85,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // 1. Garage Vehicle Selection
              DropdownButtonFormField<String>(
                isExpanded: true,
                initialValue: _selectedGarageVehicle,
                decoration: const InputDecoration(
                  labelText: 'Select Garage Vehicle',
                  border: OutlineInputBorder(borderRadius: BorderRadius.all(Radius.circular(12))),
                  contentPadding: EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                ),
                items: [
                  const DropdownMenuItem<String>(value: null, child: Text('General / All Vehicles', overflow: TextOverflow.ellipsis)),
                  ..._garageVehicles.map((v) => DropdownMenuItem<String>(
                        value: v['name']?.toString(),
                        child: Text('${v['name']} (${v['fuel_type'] ?? "Vehicle"})', overflow: TextOverflow.ellipsis),
                      )),
                ],
                onChanged: (v) {
                  setState(() => _selectedGarageVehicle = v);
                },
              ),
              const SizedBox(height: 14),

              // 2. Document Type (Includes Other option)
              DropdownButtonFormField<String>(
                isExpanded: true,
                initialValue: _docType,
                decoration: const InputDecoration(
                  labelText: 'Document Type',
                  border: OutlineInputBorder(borderRadius: BorderRadius.all(Radius.circular(12))),
                  contentPadding: EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                ),
                items: const [
                  DropdownMenuItem(value: 'Driving License', child: Text('Driving License', overflow: TextOverflow.ellipsis)),
                  DropdownMenuItem(value: 'Registration Certificate (RC)', child: Text('Registration Certificate (RC)', overflow: TextOverflow.ellipsis)),
                  DropdownMenuItem(value: 'Insurance Policy', child: Text('Insurance Policy', overflow: TextOverflow.ellipsis)),
                  DropdownMenuItem(value: 'Pollution Under Control (PUC)', child: Text('Pollution Under Control (PUC)', overflow: TextOverflow.ellipsis)),
                  DropdownMenuItem(value: 'Other', child: Text('Other (Custom Document)', overflow: TextOverflow.ellipsis)),
                ],
                onChanged: (v) {
                  if (v != null) {
                    setState(() {
                      _docType = v;
                      if (v != 'Other') {
                        _attachedFileName = '${v.replaceAll(RegExp(r'[^a-zA-Z0-9]'), '_')}_Doc.pdf';
                      }
                    });
                  }
                },
              ),
              const SizedBox(height: 14),

              // Custom Document Name field if "Other" is chosen
              if (_docType == 'Other') ...[
                TextField(
                  controller: _customDocTypeCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Custom Document Type Name',
                    hintText: 'e.g. Vehicle Permit, Road Tax Receipt',
                    border: OutlineInputBorder(borderRadius: BorderRadius.all(Radius.circular(12))),
                    contentPadding: EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                  ),
                ),
                const SizedBox(height: 14),
              ],

              // 3. Document Number
              TextField(
                controller: _docNumCtrl,
                decoration: const InputDecoration(
                  labelText: 'Document Number',
                  hintText: 'e.g. KA01-2024-00123',
                  border: OutlineInputBorder(borderRadius: BorderRadius.all(Radius.circular(12))),
                  contentPadding: EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                ),
              ),
              const SizedBox(height: 14),

              // 4. Expiry Date
              TextField(
                controller: _expiryCtrl,
                decoration: const InputDecoration(
                  labelText: 'Expiry Date (YYYY-MM-DD)',
                  border: OutlineInputBorder(borderRadius: BorderRadius.all(Radius.circular(12))),
                  contentPadding: EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                ),
              ),
              const SizedBox(height: 14),

              // 5. Document Attachment Upload Box
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: isDark ? Colors.grey.shade900 : Colors.grey.shade100,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AppTheme.bmtcColor.withValues(alpha: 0.3)),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.picture_as_pdf_rounded, color: Colors.redAccent, size: 28),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('Attached Document File:', style: TextStyle(fontSize: 10, fontWeight: FontWeight.bold, color: AppTheme.getMuted(isDark))),
                          Text(_attachedFileName, style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: textColor), overflow: TextOverflow.ellipsis),
                        ],
                      ),
                    ),
                    ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppTheme.bmtcColor.withValues(alpha: 0.15),
                        foregroundColor: AppTheme.bmtcColor,
                        elevation: 0,
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                      ),
                      icon: const Icon(Icons.upload_file_rounded, size: 16),
                      label: const Text('Browse File', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold)),
                      onPressed: _pickDocumentFile,
                    ),
                  ],
                ),
              ),

              if (_error != null) ...[
                const SizedBox(height: 10),
                Text(_error!, style: const TextStyle(color: Colors.redAccent, fontSize: 12)),
              ],
            ],
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: _isUploading ? null : () => Navigator.pop(context),
          child: const Text('Cancel'),
        ),
        ElevatedButton.icon(
          style: ElevatedButton.styleFrom(
            backgroundColor: AppTheme.bmtcColor,
            foregroundColor: Colors.white,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
          ),
          onPressed: _isUploading
              ? null
              : () async {
                  final effectiveType = _docType == 'Other'
                      ? (_customDocTypeCtrl.text.trim().isNotEmpty ? _customDocTypeCtrl.text.trim() : 'Other Document')
                      : _docType;
                  final docNum = _docNumCtrl.text.trim();
                  final expiry = _expiryCtrl.text.trim();

                  if (docNum.isEmpty || expiry.isEmpty) {
                    setState(() => _error = 'Please enter document number and expiry date.');
                    return;
                  }

                  final fullDocType = _selectedGarageVehicle != null
                      ? '$effectiveType ($_selectedGarageVehicle)'
                      : effectiveType;

                  final nav = Navigator.of(context);
                  setState(() {
                    _isUploading = true;
                    _error = null;
                  });

                  final success = await ApiService.addDocument(
                    fullDocType,
                    docNum,
                    expiry,
                    bytes: _attachedBytes,
                    filename: _attachedFileName,
                  );

                  if (mounted) {
                    setState(() => _isUploading = false);
                    if (success) {
                      nav.pop();
                      widget.onSaved();
                    } else {
                      setState(() => _error = 'Failed to upload document.');
                    }
                  }
                },
          icon: _isUploading
              ? const SizedBox(width: 14, height: 14, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2))
              : const Icon(Icons.cloud_upload_rounded, size: 16),
          label: Text(_isUploading ? 'Uploading...' : 'Upload & Save'),
        ),
      ],
    );
  }
}
