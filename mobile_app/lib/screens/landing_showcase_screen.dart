import 'dart:async';
import 'package:flutter/material.dart';
import '../widgets/travel_showcase_widgets.dart';
import '../widgets/playstore_ui.dart';
import '../widgets/app_settings_modal.dart';

/// Production non-scrollable Pre-Login Home & About Experience with button-based pages
/// ('home' | 'gallery' | 'modes' | 'about') matching the website showcase.
class LandingShowcaseScreen extends StatefulWidget {
  final VoidCallback onSignInClick;
  final VoidCallback onSignUpClick;
  final String initialView; // 'home' | 'gallery' | 'modes' | 'about'
  final bool isLoggedIn;
  final VoidCallback? onBackToApp;

  const LandingShowcaseScreen({
    super.key,
    required this.onSignInClick,
    required this.onSignUpClick,
    this.initialView = 'home',
    this.isLoggedIn = false,
    this.onBackToApp,
  });

  @override
  State<LandingShowcaseScreen> createState() => _LandingShowcaseScreenState();
}

class _LandingShowcaseScreenState extends State<LandingShowcaseScreen> {
  late String _viewMode;
  int _tickerIdx = 0;
  int _chapterIdx = 0;
  String _selectedMetroLine = 'Pink';
  int _aboutSubTab = 0; // 0 = Chapters, 1 = Metro Topology
  Timer? _tickerTimer;

  static const _tickers = [
    ('BMTC DIRECT', 'Hosakerehalli → Banashankari', '₹6 – ₹12 · Live Radar', Color(0xFF38BDF8)),
    ('NAMMA METRO PURPLE', 'Majestic → Whitefield', '8 min peak headway · ₹50', Color(0xFFA855F7)),
    ('ELEVATED PINK LINE', 'Kalena Agrahara ↔ Tavarekere', '6 Elevated Stations Open', Color(0xFFEC4899)),
    ('CAB & MULTI-MODAL', 'Indiranagar → Electronic City', 'Ola · Uber · Namma Yatri · Rapido', Color(0xFF10B981)),
  ];

  static const _chapters = [
    (
      '01',
      'THE MISSION',
      'One honest dashboard instead of 5 apps.',
      'Commuters juggle BMTC timetables, 4 Metro corridors, and ride-hailing apps without seeing door-to-door totals or real fares.',
      Color(0xFFA855F7),
    ),
    (
      '02',
      'ROUTING ENGINE',
      'Frequent corridors beat rare one-bus traps.',
      'Scores trip count and headway alongside cost, prioritizing reliable frequent transfers across Outbound and Inbound routes.',
      Color(0xFF38BDF8),
    ),
    (
      '03',
      'ECONOMICS & SIM',
      'Official ₹6+ BMTC & 4-partner tariffs.',
      'Bengaluru Ordinary & Vajra slabs, 5% Smart Card Metro discount, plus Ola, Uber, Namma Yatri & Rapido Fleet Simulation.',
      Color(0xFF10B981),
    ),
    (
      '04',
      'RIAR AI & VAULT',
      'Zero-hallucination AI & Cloud Glovebox.',
      'Clarify-first RIAR assistant checks venue timings & deadlines, logs GPS calendar rides, and secures DL/RC/PUC docs.',
      Color(0xFFEC4899),
    ),
  ];

  static const _metroLines = {
    'Purple': (Color(0xFF9333EA), 'Challaghatta ↔ Whitefield (Kadugodi)', '8 min Peak · 10 min Off-Peak'),
    'Green': (Color(0xFF16A34A), 'Madavara ↔ Silk Institute', '8 min Peak · 10 min Off-Peak'),
    'Yellow': (Color(0xFFEAB308), 'Rashtriya Vidyalaya Road ↔ Bommasandra', '15 min Peak · 20 min Off-Peak'),
    'Pink': (Color(0xFFEC4899), 'Kalena Agrahara ↔ Tavarekere (6 Elevated Open)', '15 min Peak · 20 min Off-Peak'),
  };

  static const _pinkStations = [
    'Kalena Agrahara',
    'Hulimavu',
    'IIM Bangalore',
    'JP Nagar 4th Phase',
    'Jayadeva Hospital',
    'Tavarekere',
  ];

  @override
  void initState() {
    super.initState();
    _viewMode = widget.initialView;
    _tickerTimer = Timer.periodic(const Duration(seconds: 3), (_) {
      if (mounted) setState(() => _tickerIdx = (_tickerIdx + 1) % _tickers.length);
    });
  }

  @override
  void dispose() {
    _tickerTimer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF070913),
      body: SafeArea(
        child: Column(
          children: [
            // Compact Top Header
            Container(
              padding: const EdgeInsets.fromLTRB(14, 10, 10, 10),
              decoration: BoxDecoration(
                color: const Color(0xFF0B0E1D).withValues(alpha: 0.96),
                border: Border(bottom: BorderSide(color: Colors.white.withValues(alpha: 0.08))),
              ),
              child: Column(
                children: [
                  Row(
                    children: [
                      Container(
                        width: 34,
                        height: 34,
                        decoration: BoxDecoration(
                          gradient: const LinearGradient(colors: [Color(0xFF7C3AED), Color(0xFFEC4899)]),
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: const Icon(Icons.directions_bus_rounded, color: Colors.white, size: 18),
                      ),
                      const SizedBox(width: 10),
                      const Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('BengaluruGo', style: TextStyle(color: Colors.white, fontWeight: FontWeight.w900, fontSize: 15)),
                            Text('Smart Unified Mobility', style: TextStyle(color: Color(0xFF94A3B8), fontSize: 10, fontWeight: FontWeight.w600)),
                          ],
                        ),
                      ),
                      IconButton(
                        icon: const Icon(Icons.dns_rounded, color: Color(0xFFA855F7), size: 20),
                        tooltip: 'Server Settings',
                        onPressed: () => showAppSettingsModal(context),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  // 4 Crisp Non-Scrollable Page Buttons
                  Row(
                    children: [
                      _navBtn('Home', Icons.home_rounded, _viewMode == 'home', () => setState(() => _viewMode = 'home')),
                      const SizedBox(width: 6),
                      _navBtn('Gallery', Icons.photo_library_rounded, _viewMode == 'gallery', () => setState(() => _viewMode = 'gallery')),
                      const SizedBox(width: 6),
                      _navBtn('Modes', Icons.grid_view_rounded, _viewMode == 'modes', () => setState(() => _viewMode = 'modes')),
                      const SizedBox(width: 6),
                      _navBtn('About', Icons.info_outline_rounded, _viewMode == 'about', () => setState(() => _viewMode = 'about')),
                    ],
                  ),
                ],
              ),
            ),

            // Non-Scrollable Single-Screen Active Page
            Expanded(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: AnimatedSwitcher(
                  duration: const Duration(milliseconds: 280),
                  transitionBuilder: (child, anim) => FadeTransition(
                    opacity: anim,
                    child: SlideTransition(
                      position: Tween<Offset>(begin: const Offset(0.03, 0), end: Offset.zero).animate(anim),
                      child: child,
                    ),
                  ),
                  child: _viewMode == 'home'
                      ? _buildHomePage()
                      : _viewMode == 'gallery'
                          ? _buildGalleryPage()
                          : _viewMode == 'modes'
                              ? _buildModesPage()
                              : _buildAboutPage(),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _navBtn(String label, IconData icon, bool active, VoidCallback onTap) {
    return Expanded(
      child: GestureDetector(
        onTap: onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          padding: const EdgeInsets.symmetric(vertical: 8),
          decoration: BoxDecoration(
            gradient: active ? const LinearGradient(colors: [Color(0xFF7C3AED), Color(0xFFEC4899)]) : null,
            color: active ? null : Colors.white.withValues(alpha: 0.05),
            borderRadius: BorderRadius.circular(10),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icon, size: 13, color: active ? Colors.white : const Color(0xFF94A3B8)),
              const SizedBox(width: 4),
              Text(
                label,
                style: TextStyle(color: active ? Colors.white : const Color(0xFF94A3B8), fontSize: 11.5, fontWeight: FontWeight.w800),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildHomePage() {
    final t = _tickers[_tickerIdx];
    return Column(
      key: const ValueKey('page-home'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Hero Artwork Card (Fits cleanly via Expanded)
        Expanded(
          child: ClipRRect(
            borderRadius: BorderRadius.circular(22),
            child: Stack(
              fit: StackFit.expand,
              children: [
                Image.asset('assets/images/travel_bengaluru_landmarks.jpg', fit: BoxFit.cover),
                Container(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: [
                        const Color(0xFF070913).withValues(alpha: 0.35),
                        const Color(0xFF070913).withValues(alpha: 0.96),
                      ],
                      begin: Alignment.topCenter,
                      end: Alignment.bottomCenter,
                    ),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.all(18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          color: const Color(0xFF7C3AED).withValues(alpha: 0.28),
                          borderRadius: BorderRadius.circular(999),
                          border: Border.all(color: const Color(0xFFA855F7).withValues(alpha: 0.6)),
                        ),
                        child: const Text(
                          '● BENGALURU MULTIMODAL ENGINE',
                          style: TextStyle(color: Color(0xFFE9D5FF), fontSize: 9.5, fontWeight: FontWeight.w800),
                        ),
                      ),
                      const SizedBox(height: 10),
                      const Text(
                        'Smart Routes.\nBetter Journeys.',
                        style: TextStyle(color: Colors.white, fontSize: 30, fontWeight: FontWeight.w900, height: 1.08),
                      ),
                      const SizedBox(height: 8),
                      const Text(
                        'Compare BMTC ₹6+ buses, Purple/Green/Yellow/Pink Metro, Ola · Uber · Namma Yatri · Rapido & RIAR AI.',
                        style: TextStyle(color: Color(0xFFCBD5E1), fontSize: 12.5, height: 1.4),
                      ),
                      const SizedBox(height: 14),
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: const Color(0xFF0D1326).withValues(alpha: 0.9),
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: t.$4.withValues(alpha: 0.55)),
                        ),
                        child: Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(t.$1, style: TextStyle(color: t.$4, fontSize: 9.5, fontWeight: FontWeight.w800)),
                                  const SizedBox(height: 2),
                                  Text(t.$2, style: const TextStyle(color: Colors.white, fontSize: 13.5, fontWeight: FontWeight.w800)),
                                  Text(t.$3, style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11)),
                                ],
                              ),
                            ),
                            Icon(Icons.arrow_forward_ios_rounded, size: 14, color: t.$4),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),

        // Bottom CTA Pair
        Row(
          children: [
            Expanded(
              child: ElevatedButton(
                onPressed: widget.isLoggedIn ? widget.onBackToApp : widget.onSignUpClick,
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF7C3AED),
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                ),
                child: Text(widget.isLoggedIn ? 'Return to Dashboard →' : 'Get Started →', style: const TextStyle(fontWeight: FontWeight.w800)),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: OutlinedButton(
                onPressed: widget.isLoggedIn ? () => setState(() => _viewMode = 'about') : widget.onSignInClick,
                style: OutlinedButton.styleFrom(
                  foregroundColor: Colors.white,
                  side: const BorderSide(color: Color(0xFFA855F7)),
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                ),
                child: Text(widget.isLoggedIn ? 'About Story' : 'Sign In', style: const TextStyle(fontWeight: FontWeight.w800)),
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildGalleryPage() {
    return Column(
      key: const ValueKey('page-gallery'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Expanded(
          child: TravelGalleryQuoteSlider(expandImage: true),
        ),
        const SizedBox(height: 10),
        ElevatedButton(
          onPressed: widget.isLoggedIn ? widget.onBackToApp : widget.onSignUpClick,
          style: ElevatedButton.styleFrom(
            backgroundColor: const Color(0xFF7C3AED),
            foregroundColor: Colors.white,
            padding: const EdgeInsets.symmetric(vertical: 13),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          ),
          child: Text(widget.isLoggedIn ? 'Open Live Dashboard →' : 'Start Exploring Corridors →', style: const TextStyle(fontWeight: FontWeight.w800)),
        ),
      ],
    );
  }

  Widget _buildModesPage() {
    return Column(
      key: const ValueKey('page-modes'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Text(
          'ALL BENGALURU MODES',
          style: TextStyle(color: Color(0xFFA855F7), fontSize: 11, fontWeight: FontWeight.w800, letterSpacing: 1.0),
        ),
        const SizedBox(height: 10),
        Expanded(
          child: GridView.count(
            crossAxisCount: 2,
            physics: const NeverScrollableScrollPhysics(),
            crossAxisSpacing: 10,
            mainAxisSpacing: 10,
            childAspectRatio: 1.05,
            children: [
              PlayStoreImageFeatureCard(
                imageAsset: 'assets/images/travel_bmtc_boulevard.jpg',
                badge: '4,000+ ROUTES',
                title: 'BMTC Bus',
                subtitle: '₹6+ stages & AC Vajra radar',
                accent: const Color(0xFF38BDF8),
                onTap: () => setState(() => _viewMode = 'gallery'),
              ),
              PlayStoreImageFeatureCard(
                imageAsset: 'assets/images/travel_metro_skyline.jpg',
                badge: '4 LINES · 5% OFF',
                title: 'Namma Metro',
                subtitle: 'Purple, Green, Yellow & Pink',
                accent: const Color(0xFFA855F7),
                onTap: () => setState(() => _viewMode = 'about'),
              ),
              PlayStoreImageFeatureCard(
                imageAsset: 'assets/images/card_partner_fleet.jpg',
                badge: 'OFFICIAL TARIFFS',
                title: 'Cabs & Auto',
                subtitle: 'Ola, Uber, Namma Yatri & Rapido',
                accent: const Color(0xFFF59E0B),
                onTap: widget.isLoggedIn ? (widget.onBackToApp ?? widget.onSignInClick) : widget.onSignInClick,
              ),
              PlayStoreImageFeatureCard(
                imageAsset: 'assets/images/card_ai_copilot.jpg',
                badge: 'RIAR + SMART HUB',
                title: 'Multi-Modal AI',
                subtitle: 'Feeder + trunk & honest timing',
                accent: const Color(0xFFEC4899),
                onTap: widget.isLoggedIn ? (widget.onBackToApp ?? widget.onSignUpClick) : widget.onSignUpClick,
              ),
            ],
          ),
        ),
        Container(
          padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 14),
          decoration: BoxDecoration(
            color: const Color(0xFF10162B),
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: const Color(0xFF7C3AED).withValues(alpha: 0.4)),
          ),
          child: const Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            children: [
              _StatPill('5,000+', 'Buses'),
              _StatPill('4 Lines', 'Metro'),
              _StatPill('24/7', 'RIAR AI'),
            ],
          ),
        ),
        const SizedBox(height: 10),
        ElevatedButton(
          onPressed: widget.isLoggedIn ? widget.onBackToApp : widget.onSignInClick,
          style: ElevatedButton.styleFrom(
            backgroundColor: const Color(0xFF7C3AED),
            foregroundColor: Colors.white,
            padding: const EdgeInsets.symmetric(vertical: 13),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          ),
          child: Text(widget.isLoggedIn ? 'Plan Trip Now →' : 'Sign In to Compare Live →', style: const TextStyle(fontWeight: FontWeight.w800)),
        ),
      ],
    );
  }

  Widget _buildAboutPage() {
    final ch = _chapters[_chapterIdx];
    final metro = _metroLines[_selectedMetroLine]!;
    return Column(
      key: const ValueKey('page-about'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // About Sub-Page Switch Buttons
        Row(
          children: [
            Expanded(
              child: OutlinedButton(
                onPressed: () => setState(() => _aboutSubTab = 0),
                style: OutlinedButton.styleFrom(
                  backgroundColor: _aboutSubTab == 0 ? const Color(0xFF7C3AED).withValues(alpha: 0.25) : Colors.transparent,
                  side: BorderSide(color: _aboutSubTab == 0 ? const Color(0xFFA855F7) : Colors.white.withValues(alpha: 0.18)),
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                ),
                child: const Text('Story (01–04)', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 12)),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: OutlinedButton(
                onPressed: () => setState(() => _aboutSubTab = 1),
                style: OutlinedButton.styleFrom(
                  backgroundColor: _aboutSubTab == 1 ? const Color(0xFFEC4899).withValues(alpha: 0.25) : Colors.transparent,
                  side: BorderSide(color: _aboutSubTab == 1 ? const Color(0xFFEC4899) : Colors.white.withValues(alpha: 0.18)),
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                ),
                child: const Text('Metro Network', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 12)),
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),

        Expanded(
          child: _aboutSubTab == 0
              ? Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: List.generate(_chapters.length, (i) {
                        final item = _chapters[i];
                        final active = i == _chapterIdx;
                        return Expanded(
                          child: GestureDetector(
                            onTap: () => setState(() => _chapterIdx = i),
                            child: Container(
                              margin: EdgeInsets.only(right: i < 3 ? 6 : 0),
                              padding: const EdgeInsets.symmetric(vertical: 10),
                              decoration: BoxDecoration(
                                color: active ? item.$5.withValues(alpha: 0.24) : const Color(0xFF11162A),
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(color: active ? item.$5 : Colors.white.withValues(alpha: 0.08)),
                              ),
                              child: Column(
                                children: [
                                  Text(item.$1, style: TextStyle(color: item.$5, fontWeight: FontWeight.w900, fontSize: 12)),
                                  Text(item.$2.split(' ').first, style: const TextStyle(color: Colors.white, fontSize: 9.5, fontWeight: FontWeight.w700)),
                                ],
                              ),
                            ),
                          ),
                        );
                      }),
                    ),
                    const SizedBox(height: 12),
                    Expanded(
                      child: Container(
                        padding: const EdgeInsets.all(18),
                        decoration: BoxDecoration(
                          color: const Color(0xFF10162C),
                          borderRadius: BorderRadius.circular(20),
                          border: Border.all(color: ch.$5.withValues(alpha: 0.5)),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Text('CHAPTER ${ch.$1} · ${ch.$2}', style: TextStyle(color: ch.$5, fontSize: 11, fontWeight: FontWeight.w800)),
                            const SizedBox(height: 10),
                            Text(ch.$3, style: const TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.w900)),
                            const SizedBox(height: 10),
                            Text(ch.$4, style: const TextStyle(color: Color(0xFFCBD5E1), fontSize: 13.5, height: 1.55)),
                          ],
                        ),
                      ),
                    ),
                  ],
                )
              : Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: const Color(0xFF0E1325),
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(color: metro.$1.withValues(alpha: 0.5)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('NAMMA METRO 4-LINE TOPOLOGY', style: TextStyle(color: Color(0xFFEC4899), fontSize: 11, fontWeight: FontWeight.w800)),
                      const SizedBox(height: 10),
                      Row(
                        children: _metroLines.keys.map((ln) {
                          final active = ln == _selectedMetroLine;
                          final info = _metroLines[ln]!;
                          return Expanded(
                            child: GestureDetector(
                              onTap: () => setState(() => _selectedMetroLine = ln),
                              child: Container(
                                margin: const EdgeInsets.symmetric(horizontal: 3),
                                padding: const EdgeInsets.symmetric(vertical: 8),
                                decoration: BoxDecoration(
                                  color: active ? info.$1 : const Color(0xFF171C30),
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: Text(ln, textAlign: TextAlign.center, style: TextStyle(color: active ? Colors.white : const Color(0xFFCBD5E1), fontSize: 11.5, fontWeight: FontWeight.w800)),
                              ),
                            ),
                          );
                        }).toList(),
                      ),
                      const SizedBox(height: 14),
                      Text('$_selectedMetroLine Line', style: TextStyle(color: metro.$1, fontSize: 18, fontWeight: FontWeight.w900)),
                      const SizedBox(height: 4),
                      Text(metro.$2, style: const TextStyle(color: Colors.white, fontSize: 13.5, fontWeight: FontWeight.w700)),
                      Text('Inbound & Outbound · ${metro.$3}', style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 12)),
                      if (_selectedMetroLine == 'Pink') ...[
                        const SizedBox(height: 14),
                        Wrap(
                          spacing: 6,
                          runSpacing: 6,
                          children: _pinkStations
                              .map((st) => Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                                    decoration: BoxDecoration(
                                      color: const Color(0xFFEC4899).withValues(alpha: 0.16),
                                      borderRadius: BorderRadius.circular(999),
                                      border: Border.all(color: const Color(0xFFEC4899).withValues(alpha: 0.5)),
                                    ),
                                    child: Text(st, style: const TextStyle(color: Color(0xFFFBCFE8), fontSize: 11, fontWeight: FontWeight.w700)),
                                  ))
                              .toList(),
                        ),
                      ],
                    ],
                  ),
                ),
        ),
        const SizedBox(height: 12),

        ElevatedButton(
          onPressed: widget.isLoggedIn ? widget.onBackToApp : widget.onSignUpClick,
          style: ElevatedButton.styleFrom(
            backgroundColor: const Color(0xFF7C3AED),
            foregroundColor: Colors.white,
            padding: const EdgeInsets.symmetric(vertical: 13),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          ),
          child: Text(widget.isLoggedIn ? 'Back to Live Dashboard →' : 'Launch BengaluruGo Now →', style: const TextStyle(fontWeight: FontWeight.w800)),
        ),
      ],
    );
  }
}

class _StatPill extends StatelessWidget {
  final String val;
  final String label;

  const _StatPill(this.val, this.label);

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(val, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w900, fontSize: 15)),
        Text(label, style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 10.5)),
      ],
    );
  }
}
