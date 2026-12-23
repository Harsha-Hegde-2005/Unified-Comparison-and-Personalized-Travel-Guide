import 'package:flutter/material.dart';
import 'screens/dashboard_screen.dart';
import 'screens/map_screen.dart';
import 'screens/login_screen.dart';
import 'screens/chat_screen.dart';
import 'screens/plan_journey_screen.dart';
import 'screens/transit_hub_screen.dart';
import 'screens/landing_showcase_screen.dart';
import 'screens/partner_simulation_screen.dart';
import 'widgets/travel_showcase_widgets.dart';
import 'widgets/playstore_ui.dart';
import 'services/api_service.dart';
import 'theme.dart';

void main() {
  runApp(const MyApp());
}

class MyApp extends StatefulWidget {
  const MyApp({super.key});

  @override
  State<MyApp> createState() => _MyAppState();
}

class _MyAppState extends State<MyApp> {
  final ValueNotifier<ThemeMode> themeNotifier = ValueNotifier(ThemeMode.dark);
  final ValueNotifier<String> mapStyleNotifier = ValueNotifier('dark');
  final ValueNotifier<String> mapProviderNotifier = ValueNotifier('google');

  bool _isLoggedIn = true;
  bool _showAuthScreen = false;
  bool _bootBuffering = true;
  String _currentUsername = 'Commuter';

  @override
  void initState() {
    super.initState();
    _loadSavedUser();
    Future.delayed(const Duration(milliseconds: 1400), () {
      if (mounted) setState(() => _bootBuffering = false);
    });
  }

  Future<void> _triggerTransition(VoidCallback fn) async {
    setState(() => _bootBuffering = true);
    await Future.delayed(const Duration(milliseconds: 350));
    if (mounted) {
      fn();
      await Future.delayed(const Duration(milliseconds: 220));
      if (mounted) setState(() => _bootBuffering = false);
    }
  }

  Future<void> _loadSavedUser() async {
    final savedUser = await ApiService.loadSavedSession();
    if (savedUser != null && mounted) {
      setState(() {
        _isLoggedIn = true;
        _currentUsername = savedUser;
      });
    }
    ApiService.checkHealth();
  }

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<ThemeMode>(
      valueListenable: themeNotifier,
      builder: (context, currentThemeMode, child) {
        return MaterialApp(
          title: 'BengaluruGo',
          debugShowCheckedModeBanner: false,
          themeMode: currentThemeMode,
          theme: AppTheme.lightThemeData,
          darkTheme: AppTheme.darkThemeData,
          builder: (context, childWidget) {
            return LayoutBuilder(
              builder: (context, constraints) {
                final isDark = Theme.of(context).brightness == Brightness.dark;
                final screenWidth = constraints.maxWidth;
                final screenHeight = constraints.maxHeight;

                if (screenWidth > 500) {
                  return Container(
                    width: double.infinity,
                    height: double.infinity,
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        colors: isDark
                            ? [const Color(0xFF0B0D14), const Color(0xFF151824)]
                            : [const Color(0xFFE2E8F0), const Color(0xFFEEF2F6)],
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                      ),
                    ),
                    child: Center(
                      child: Container(
                        width: 412,
                        height: screenHeight > 880 ? 860 : screenHeight - 32,
                        margin: const EdgeInsets.symmetric(vertical: 16),
                        decoration: BoxDecoration(
                          color: isDark ? AppTheme.darkBg : AppTheme.lightBg,
                          borderRadius: BorderRadius.circular(42),
                          border: Border.all(
                            color: isDark ? const Color(0xFF2A2D3D) : const Color(0xFFCBD5E1),
                            width: 10,
                          ),
                          boxShadow: [
                            BoxShadow(
                              color: Colors.black.withValues(alpha: isDark ? 0.6 : 0.25),
                              blurRadius: 35,
                              spreadRadius: 2,
                              offset: const Offset(0, 15),
                            ),
                          ],
                        ),
                        clipBehavior: Clip.antiAlias,
                        child: Column(
                          children: [
                            // Sleek phone speaker / notch bar
                            Container(
                              height: 24,
                              color: isDark ? AppTheme.darkCard : AppTheme.lightCard,
                              child: Center(
                                child: Container(
                                  width: 90,
                                  height: 4,
                                  decoration: BoxDecoration(
                                    color: isDark ? Colors.grey.shade700 : Colors.grey.shade400,
                                    borderRadius: BorderRadius.circular(2),
                                  ),
                                ),
                              ),
                            ),
                            // Pushed screens and active view
                            Expanded(child: childWidget ?? const SizedBox()),
                          ],
                        ),
                      ),
                    ),
                  );
                }
                return childWidget ?? const SizedBox();
              },
            );
          },
          home: Stack(
            children: [
              _isLoggedIn
                  ? AppNavigationWrapper(
                      themeNotifier: themeNotifier,
                      mapStyleNotifier: mapStyleNotifier,
                      mapProviderNotifier: mapProviderNotifier,
                      username: _currentUsername,
                      onOpenLogin: () async {
                        await ApiService.logoutSession();
                        if (mounted) {
                          _triggerTransition(() {
                            _isLoggedIn = false;
                            _showAuthScreen = false;
                          });
                        }
                      },
                    )
                  : _showAuthScreen
                      ? LoginScreen(
                          onLoginSuccess: (user) {
                            _triggerTransition(() {
                              _currentUsername = user;
                              _isLoggedIn = true;
                              _showAuthScreen = false;
                            });
                          },
                          onBackToHome: () => _triggerTransition(() => _showAuthScreen = false),
                        )
                      : LandingShowcaseScreen(
                          initialView: 'home',
                          isLoggedIn: false,
                          onSignInClick: () => _triggerTransition(() => _showAuthScreen = true),
                          onSignUpClick: () => _triggerTransition(() => _showAuthScreen = true),
                        ),
              JourneyBufferingOverlay(
                visible: _bootBuffering,
                title: 'Launching BengaluruGo Transit',
                subtitle: 'Syncing live BMTC & Namma Metro network…',
              ),
            ],
          ),
        );
      },
    );
  }
}

class AppNavigationWrapper extends StatefulWidget {
  final ValueNotifier<ThemeMode> themeNotifier;
  final ValueNotifier<String> mapStyleNotifier;
  final ValueNotifier<String> mapProviderNotifier;
  final String username;
  final VoidCallback onOpenLogin;

  const AppNavigationWrapper({
    super.key,
    required this.themeNotifier,
    required this.mapStyleNotifier,
    required this.mapProviderNotifier,
    required this.username,
    required this.onOpenLogin,
  });

  @override
  State<AppNavigationWrapper> createState() => _AppNavigationWrapperState();
}

class _AppNavigationWrapperState extends State<AppNavigationWrapper> {
  int _currentIndex = 0;
  int _transitTabIndex = 0;
  String? _prefillSource;
  String? _prefillDestination;

  void _navigateToPlanWithRoute(Map<String, String> route) {
    setState(() {
      _prefillSource = route['source'];
      _prefillDestination = route['destination'];
      _currentIndex = 1;
    });
  }

  void _navigateToTransitWithTab(int tabIndex) {
    setState(() {
      _transitTabIndex = tabIndex;
      _currentIndex = 2;
    });
  }

  @override
  Widget build(BuildContext context) {
    final screens = <Widget>[
      DashboardScreen(
        themeNotifier: widget.themeNotifier,
        mapStyleNotifier: widget.mapStyleNotifier,
        mapProviderNotifier: widget.mapProviderNotifier,
        username: widget.username,
        onOpenLogin: widget.onOpenLogin,
        onNavigateToChat: () => setState(() => _currentIndex = 4),
        onNavigateToMap: () => Navigator.push(
          context,
          MaterialPageRoute(
            builder: (context) => MapScreen(
              mapStyleNotifier: widget.mapStyleNotifier,
              mapProviderNotifier: widget.mapProviderNotifier,
            ),
          ),
        ),
        onNavigateToPlanWithRoute: _navigateToPlanWithRoute,
        onNavigateToTransit: () => _navigateToTransitWithTab(0),
        onNavigateToTransitWithTab: _navigateToTransitWithTab,
      ),
      PlanJourneyScreen(
        key: ValueKey('$_prefillSource-$_prefillDestination'),
        initialSource: _prefillSource,
        initialDestination: _prefillDestination,
      ),
      TransitHubScreen(
        key: ValueKey('transit-$_transitTabIndex'),
        initialTabIndex: _transitTabIndex,
      ),
      PartnerSimulationScreen(
        initialSource: _prefillSource,
        initialDestination: _prefillDestination,
      ),
      ChatScreen(
        onPlanJourney: _navigateToPlanWithRoute,
      ),
    ];

    return Scaffold(
      body: IndexedStack(
        index: _currentIndex,
        children: screens,
      ),
      bottomNavigationBar: PlayStoreNavBar(
        currentIndex: _currentIndex,
        onTap: (index) {
          setState(() {
            _currentIndex = index;
            if (index != 1) {
              _prefillSource = null;
              _prefillDestination = null;
            }
          });
        },
      ),
    );
  }
}
