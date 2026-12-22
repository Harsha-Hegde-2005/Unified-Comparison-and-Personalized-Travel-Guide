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
                      value: fuelType,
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
      body: RefreshIndicator(
        onRefresh: _loadData,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(14, 10, 14, 28),
          children: [
            // 0. Account Profile Bar (Database Sync)
            Container(
              margin: const EdgeInsets.only(bottom: 12),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              decoration: BoxDecoration(
                color: cardBg,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppTheme.getBorder(isDark)),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Row(
                    children: [
                      CircleAvatar(
                        radius: 14,
                        backgroundColor: widget.username != 'Guest'
                            ? AppTheme.green.withValues(alpha: 0.2)
                            : Colors.grey.withValues(alpha: 0.2),
                        child: Icon(
                          widget.username != 'Guest' ? Icons.person_rounded : Icons.person_outline_rounded,
                          size: 16,
                          color: widget.username != 'Guest' ? AppTheme.green : mutedColor,
                        ),
                      ),
                      const SizedBox(width: 10),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            widget.username != 'Guest' ? widget.username : 'Guest User',
                            style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13, color: textColor),
                          ),
                          Text(
                            widget.username != 'Guest' ? 'Synced with Transit DB' : 'Not signed in',
                            style: TextStyle(fontSize: 10, color: mutedColor),
                          ),
                        ],
                      ),
                    ],
                  ),
                  TextButton.icon(
                    style: TextButton.styleFrom(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      visualDensity: VisualDensity.compact,
                    ),
                    onPressed: widget.onOpenLogin,
                    icon: Icon(
                      widget.username != 'Guest' ? Icons.logout_rounded : Icons.login_rounded,
                      size: 14,
                      color: widget.username != 'Guest' ? AppTheme.red : AppTheme.bmtcColor,
                    ),
                    label: Text(
                      widget.username != 'Guest' ? 'Log Out' : 'Sign In / Register',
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

            // 1. Hero Greeting Banner
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [Color(0xFF7C3AED), Color(0xFF5B21B6)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.circular(18),
                boxShadow: [
                  BoxShadow(
                    color: const Color(0xFF7C3AED).withValues(alpha: 0.35),
                    blurRadius: 12,
                    offset: const Offset(0, 5),
                  ),
                ],
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        _getGreeting(),
                        style: const TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.w800),
                      ),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.2),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Text(
                          _timeString,
                          style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 12),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(_dateString, style: const TextStyle(color: Colors.white70, fontSize: 12)),
                  const SizedBox(height: 14),

                  // Quick search action
                  ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: Colors.white,
                      foregroundColor: const Color(0xFF7C3AED),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                      elevation: 0,
                    ),
                    onPressed: () {
                      widget.onNavigateToPlanWithRoute({});
                    },
                    icon: const Icon(Icons.directions_rounded, size: 18),
                    label: const Text('Plan New Journey', style: TextStyle(fontWeight: FontWeight.w800)),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),

            // 1.5 Prominent Feature Action Cards: Ride Mode & AI Chatbot
            Row(
              children: [
                // Ride Mode Action Card
                Expanded(
                  child: InkWell(
                    onTap: () {
                      showModalBottomSheet(
                        context: context,
                        isScrollControlled: true,
                        backgroundColor: Colors.transparent,
                        builder: (context) => const RideModeModal(),
                      );
                    },
                    borderRadius: BorderRadius.circular(16),
                    child: Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        gradient: const LinearGradient(
                          colors: [Color(0xFF059669), Color(0xFF10B981)],
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                        ),
                        borderRadius: BorderRadius.circular(16),
                        boxShadow: [
                          BoxShadow(
                            color: const Color(0xFF10B981).withValues(alpha: 0.3),
                            blurRadius: 10,
                            offset: const Offset(0, 4),
                          ),
                        ],
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Container(
                                padding: const EdgeInsets.all(6),
                                decoration: BoxDecoration(
                                  color: Colors.white.withValues(alpha: 0.2),
                                  borderRadius: BorderRadius.circular(8),
                                ),
                                child: const Icon(Icons.rocket_launch_rounded, color: Colors.white, size: 18),
                              ),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                decoration: BoxDecoration(
                                  color: Colors.white,
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: const Text('LIVE GPS', style: TextStyle(color: Color(0xFF059669), fontSize: 9, fontWeight: FontWeight.w900)),
                              ),
                            ],
                          ),
                          const SizedBox(height: 10),
                          const Text(
                            'Ride Mode 🚀',
                            style: TextStyle(color: Colors.white, fontWeight: FontWeight.w900, fontSize: 14),
                          ),
                          const SizedBox(height: 2),
                          const Text(
                            'In bus or metro? Live stop alarms & tracker',
                            style: TextStyle(color: Colors.white70, fontSize: 10.5),
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 10),

                // AI Transit Assistant Card
                Expanded(
                  child: InkWell(
                    onTap: widget.onNavigateToChat,
                    borderRadius: BorderRadius.circular(16),
                    child: Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        gradient: const LinearGradient(
                          colors: [Color(0xFF7C3AED), Color(0xFF9333EA)],
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                        ),
                        borderRadius: BorderRadius.circular(16),
                        boxShadow: [
                          BoxShadow(
                            color: const Color(0xFF7C3AED).withValues(alpha: 0.3),
                            blurRadius: 10,
                            offset: const Offset(0, 4),
                          ),
                        ],
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Container(
                                padding: const EdgeInsets.all(6),
                                decoration: BoxDecoration(
                                  color: Colors.white.withValues(alpha: 0.2),
                                  borderRadius: BorderRadius.circular(8),
                                ),
                                child: const Icon(Icons.smart_toy_rounded, color: Colors.white, size: 18),
                              ),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                decoration: BoxDecoration(
                                  color: Colors.white,
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: const Text('GEMINI AI', style: TextStyle(color: Color(0xFF7C3AED), fontSize: 9, fontWeight: FontWeight.w900)),
                              ),
                            ],
                          ),
                          const SizedBox(height: 10),
                          const Text(
                            'AI Assistant 💬',
                            style: TextStyle(color: Colors.white, fontWeight: FontWeight.w900, fontSize: 14),
                          ),
                          const SizedBox(height: 2),
                          const Text(
                            'Ask routes, fares, stops & delays',
                            style: TextStyle(color: Colors.white70, fontSize: 10.5),
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 14),

            // 2. GPS-Completed Journeys & Mode Spend + Eco Impact Card
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: cardBg,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: AppTheme.getBorder(isDark)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: AppTheme.green.withValues(alpha: 0.15),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: const Icon(Icons.verified_rounded, color: AppTheme.green, size: 24),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'GPS Completed: $totalCompleted rides · ₹$totalSpent spent',
                              style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.bold, color: textColor),
                            ),
                            const SizedBox(height: 3),
                            Text(
                              'Saved ${totalCO2.toStringAsFixed(1)} kg CO2 (~$trees trees equiv.) on completed trips',
                              style: TextStyle(fontSize: 11.5, color: mutedColor),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  if (spentByMode.isNotEmpty) ...[
                    const SizedBox(height: 10),
                    Wrap(
                      spacing: 8,
                      runSpacing: 6,
                      children: spentByMode.entries.map((e) => Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          color: AppTheme.getModeColor(e.key).withValues(alpha: 0.12),
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: AppTheme.getModeColor(e.key).withValues(alpha: 0.35)),
                        ),
                        child: Text(
                          '${e.key.toUpperCase()}: ₹${e.value}',
                          style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: AppTheme.getModeColor(e.key)),
                        ),
                      )).toList(),
                    ),
                  ],
                ],
              ),
            ),
            const SizedBox(height: 16),

            // 3. Quick Transit Tools Grid (Expanded with Ride Mode & AI Chatbot)
            Text('QUICK TRANSIT TOOLS', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: mutedColor, letterSpacing: 0.5)),
            const SizedBox(height: 10),
            GridView.count(
              crossAxisCount: 4,
              crossAxisSpacing: 8,
              mainAxisSpacing: 8,
              childAspectRatio: 0.95,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              children: [
                _buildToolTile('Route Lookup', Icons.alt_route_rounded, AppTheme.bmtcColor, isDark, () {
                  if (widget.onNavigateToTransitWithTab != null) {
                    widget.onNavigateToTransitWithTab!(0);
                  } else {
                    widget.onNavigateToTransit();
                  }
                }),
                _buildToolTile('Timetables', Icons.schedule_rounded, AppTheme.metroColor, isDark, () {
                  if (widget.onNavigateToTransitWithTab != null) {
                    widget.onNavigateToTransitWithTab!(1);
                  } else {
                    widget.onNavigateToTransit();
                  }
                }),
                _buildToolTile('Ride Mode', Icons.rocket_launch_rounded, AppTheme.green, isDark, () {
                  showModalBottomSheet(context: context, isScrollControlled: true, backgroundColor: Colors.transparent, builder: (context) => const RideModeModal());
                }),
                _buildToolTile('AI Chat', Icons.smart_toy_rounded, const Color(0xFF7C3AED), isDark, () {
                  widget.onNavigateToChat();
                }),
                _buildToolTile('Stops Info', Icons.pin_drop_rounded, AppTheme.blue, isDark, () {
                  if (widget.onNavigateToTransitWithTab != null) {
                    widget.onNavigateToTransitWithTab!(3);
                  } else {
                    widget.onNavigateToTransit();
                  }
                }),
                _buildToolTile('Fare Calc', Icons.calculate_outlined, AppTheme.carColor, isDark, () {
                  showModalBottomSheet(context: context, isScrollControlled: true, backgroundColor: Colors.transparent, builder: (context) => const FareCalculatorModal());
                }),
                _buildToolTile('Weather', Icons.wb_sunny_outlined, Colors.amber, isDark, () {
                  showModalBottomSheet(context: context, isScrollControlled: true, backgroundColor: Colors.transparent, builder: (context) => const WeatherReportModal());
                }),
                _buildToolTile('Fare Guide', Icons.menu_book_rounded, AppTheme.multimodalColor, isDark, () {
                  showModalBottomSheet(context: context, isScrollControlled: true, backgroundColor: Colors.transparent, builder: (context) => const FareGuideModal());
                }),
              ],
            ),
            const SizedBox(height: 18),

            // 3.5 Recent Journeys (Recent 5)
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text('RECENT JOURNEYS (RECENT 5)', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: mutedColor, letterSpacing: 0.5)),
                if (displayRecent.isNotEmpty)
                  Text('${displayRecent.length} Recent', style: TextStyle(fontSize: 11, color: mutedColor)),
              ],
            ),
            const SizedBox(height: 10),
            if (displayRecent.isEmpty)
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: cardBg,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppTheme.getBorder(isDark)),
                ),
                child: Center(
                  child: Text('No recent search journeys found.', style: TextStyle(fontSize: 12, color: mutedColor)),
                ),
              )
            else
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: displayRecent.map((rs) {
                  final src = rs['source'] ?? '';
                  final dst = rs['destination'] ?? '';
                  if (src.isEmpty || dst.isEmpty) return const SizedBox.shrink();

                  return InkWell(
                    onTap: () {
                      widget.onNavigateToPlanWithRoute({'source': src, 'destination': dst});
                    },
                    borderRadius: BorderRadius.circular(12),
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                      decoration: BoxDecoration(
                        color: cardBg,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: AppTheme.getBorder(isDark)),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(Icons.history_rounded, size: 14, color: AppTheme.bmtcColor),
                          const SizedBox(width: 6),
                          Text(
                            '$src ➔ $dst',
                            style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: textColor),
                          ),
                          const SizedBox(width: 4),
                          const Icon(Icons.chevron_right_rounded, size: 14, color: AppTheme.bmtcColor),
                        ],
                      ),
                    ),
                  );
                }).toList(),
              ),
            const SizedBox(height: 20),

            // 4. Saved Journeys
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text('SAVED JOURNEYS', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: mutedColor, letterSpacing: 0.5)),
                if (savedJourneys.isNotEmpty)
                  Text('${savedJourneys.length} Saved', style: TextStyle(fontSize: 11, color: mutedColor)),
              ],
            ),
            const SizedBox(height: 10),

            if (savedJourneys.isEmpty)
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: cardBg,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppTheme.getBorder(isDark)),
                ),
                child: Center(
                  child: Text('No saved journeys yet. Save your favorite routes from search!', style: TextStyle(fontSize: 12, color: mutedColor)),
                ),
              )
            else
              ...savedJourneys.map((j) {
                final from = j['from_stop'] ?? j['from'] ?? 'Majestic';
                final to = j['to_stop'] ?? j['to'] ?? 'Indiranagar';
                final mode = j['mode'] ?? 'bmtc';
                final customName = j['custom_name'] ?? '$from ➔ $to';
                final cost = j['cost'] ?? 0;
                final dur = j['duration'] ?? 0;

                return Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: cardBg,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: AppTheme.getBorder(isDark)),
                  ),
                  child: Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(8),
                        decoration: BoxDecoration(
                          color: AppTheme.getModeColor(mode).withValues(alpha: 0.15),
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: Icon(AppTheme.getModeIcon(mode), color: AppTheme.getModeColor(mode), size: 18),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(customName.toString(), style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13, color: textColor)),
                            Text('$from ➔ $to · ₹$cost · $dur min', style: TextStyle(fontSize: 11, color: mutedColor)),
                          ],
                        ),
                      ),
                      IconButton(
                        icon: const Icon(Icons.arrow_forward_rounded, size: 18),
                        color: AppTheme.getAccent(isDark),
                        tooltip: 'Plan This Journey',
                        onPressed: () {
                          widget.onNavigateToPlanWithRoute({'source': from.toString(), 'destination': to.toString()});
                        },
                      ),
                      IconButton(
                        icon: const Icon(Icons.delete_outline_rounded, size: 18, color: Colors.grey),
                        tooltip: 'Delete Saved Journey',
                        onPressed: () async {
                          final jId = j['id'];
                          if (jId != null) {
                            await ApiService.deleteJourney(jId as int);
                            _loadData();
                          }
                        },
                      ),
                    ],
                  ),
                );
              }),
            const SizedBox(height: 20),

            // 5. User Garage (Personal Vehicles)
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text('MY GARAGE (VEHICLES)', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: mutedColor, letterSpacing: 0.5)),
                TextButton.icon(
                  onPressed: _showAddVehicleDialog,
                  icon: const Icon(Icons.add, size: 14),
                  label: const Text('Add Vehicle', style: TextStyle(fontSize: 11)),
                ),
              ],
            ),
            const SizedBox(height: 6),

            if (_vehicles == null || _vehicles!.isEmpty)
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: cardBg,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppTheme.getBorder(isDark)),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.directions_car_filled_rounded, color: AppTheme.carColor),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text('Add your car or two-wheeler to get exact fuel & parking estimates in journey comparisons.',
                          style: TextStyle(fontSize: 12, color: mutedColor)),
                    ),
                  ],
                ),
              )
            else
              ..._vehicles!.map((v) {
                final vId = v['id'];
                final vName = v['name'] ?? 'Car';
                final vFuel = v['fuel_type'] ?? 'Petrol';
                final vEff = v['efficiency'] ?? 15.0;

                return Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: cardBg,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: AppTheme.getBorder(isDark)),
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.directions_car_rounded, color: AppTheme.carColor),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(vName.toString(), style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13, color: textColor)),
                            Text('$vFuel · $vEff km/l', style: TextStyle(fontSize: 11, color: mutedColor)),
                          ],
                        ),
                      ),
                      IconButton(
                        icon: const Icon(Icons.delete_outline, size: 18, color: Colors.grey),
                        onPressed: () async {
                          if (vId != null) {
                            await ApiService.deleteVehicle(vId as int);
                            _loadData();
                          }
                        },
                      ),
                    ],
                  ),
                );
              }),
            // 6. Glovebox (Cloud Document Vault with Reserved User Quota)
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text('MY GLOVEBOX (CLOUD VAULT)', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: mutedColor, letterSpacing: 0.5)),
                TextButton.icon(
                  onPressed: _showAddDocumentDialog,
                  icon: const Icon(Icons.add, size: 14),
                  label: const Text('Add Document', style: TextStyle(fontSize: 11)),
                ),
              ],
            ),
            if (_docQuota != null)
              Container(
                margin: const EdgeInsets.only(bottom: 8),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: const Color(0xFF3B82F6).withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: const Color(0xFF3B82F6).withValues(alpha: 0.3)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text('☁️ Cloud Synced (Web & App)', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: Color(0xFF3B82F6))),
                        Text(
                          '${_docQuota!['used_mb'] ?? 0} / ${_docQuota!['reserved_mb'] ?? 10} MB Used',
                          style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: textColor),
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    LinearProgressIndicator(
                      value: (((_docQuota!['used_percent'] as num?)?.toDouble() ?? 0.0) / 100.0).clamp(0.0, 1.0),
                      minHeight: 5,
                      borderRadius: BorderRadius.circular(4),
                    ),
                  ],
                ),
              ),
            const SizedBox(height: 6),

            if (_documents == null || _documents!.isEmpty)
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: cardBg,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppTheme.getBorder(isDark)),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.folder_shared_outlined, color: Color(0xFF7C3AED)),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text('Digital document vault ready for DL, RC, bus passes, and vehicle insurance.',
                          style: TextStyle(fontSize: 12, color: mutedColor)),
                    ),
                  ],
                ),
              )
            else
              ..._documents!.map((d) {
                final dId = d['id'];
                final dType = d['doc_type'] ?? d['name'] ?? d['document_type'] ?? 'Document';
                final dNum = d['doc_number'] ?? d['number'] ?? '';
                final dExpiry = d['expiry_date']?.toString();
                final status = _getDocExpiryStatus(dExpiry);

                return InkWell(
                  onTap: () => _openDocumentFile(d as Map<String, dynamic>),
                  borderRadius: BorderRadius.circular(12),
                  child: Container(
                    margin: const EdgeInsets.only(bottom: 6),
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: cardBg,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: AppTheme.getBorder(isDark)),
                    ),
                    child: Row(
                      children: [
                        const Icon(Icons.description_rounded, size: 18, color: Color(0xFF7C3AED)),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(dType.toString(), style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: textColor)),
                              if (dNum.isNotEmpty || dExpiry != null)
                                Text('${dNum.isNotEmpty ? "No: $dNum" : ""} ${dExpiry != null ? "· Exp: $dExpiry" : ""}',
                                    style: TextStyle(fontSize: 10, color: mutedColor)),
                            ],
                          ),
                        ),
                        PillBadge(text: status['label'] as String, color: status['color'] as Color, isSmall: true),
                        IconButton(
                          icon: const Icon(Icons.open_in_new_rounded, size: 18, color: Color(0xFF7C3AED)),
                          tooltip: 'Open / View Document',
                          onPressed: () => _openDocumentFile(d as Map<String, dynamic>),
                        ),
                        IconButton(
                          icon: const Icon(Icons.delete_outline, size: 18, color: Colors.grey),
                          tooltip: 'Delete Document',
                          onPressed: () async {
                            if (dId != null) {
                              await ApiService.deleteDocument(dId as int);
                              _loadData();
                            }
                          },
                        ),
                      ],
                    ),
                  ),
                );
              }),
            const SizedBox(height: 20),

            // 7. Popular Transit Hubs in Bengaluru
            Text('POPULAR BENGALURU HUBS', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: mutedColor, letterSpacing: 0.5)),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                _buildHubChip('Majestic (KBS)', 'Majestic', textColor, cardBg, isDark),
                _buildHubChip('Indiranagar 100ft', 'Indiranagar', textColor, cardBg, isDark),
                _buildHubChip('Whitefield ITPL', 'Whitefield', textColor, cardBg, isDark),
                _buildHubChip('Electronic City Phase 1', 'Electronic City', textColor, cardBg, isDark),
                _buildHubChip('Silk Board Junction', 'Silk Board', textColor, cardBg, isDark),
                _buildHubChip('Kempegowda Airport', 'Kempegowda International Airport', textColor, cardBg, isDark),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildToolTile(String title, IconData icon, Color color, bool isDark, VoidCallback onTap) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 6),
        decoration: BoxDecoration(
          color: color.withValues(alpha: isDark ? 0.12 : 0.08),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: color.withValues(alpha: 0.25)),
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, color: color, size: 22),
            const SizedBox(height: 4),
            Text(
              title,
              textAlign: TextAlign.center,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.bold, color: color),
            ),
          ],
        ),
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
