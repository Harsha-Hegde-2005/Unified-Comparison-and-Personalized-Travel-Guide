import 'dart:async';
import 'package:flutter/material.dart';
import '../widgets/travel_showcase_widgets.dart';
import '../widgets/playstore_ui.dart';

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
      'UNIFIED PLANNER',
      'One app instead of 5 transit apps.',
      'Compare BMTC buses, 4 Metro lines, Ola, Uber, Namma Yatri & Rapido door-to-door by cost, speed, and passenger count.',
      'assets/images/hero.jpg',
      ['Door-to-door multi-modal', 'Walk & bike-safety rules', 'Live time & fare matrix'],
      Color(0xFFA855F7),
    ),
    (
      '02',
      'LIVE BUS RADAR',
      'Frequent routes beat rare bus traps.',
      'Prioritizes high-frequency transfers and tracks live approaching buses with turn-by-turn walk and metro guidance.',
      'assets/images/travel_bmtc_boulevard.jpg',
      ['Live approaching bus ETA', 'Inbound & Outbound stops', 'Walkable route detection'],
      Color(0xFF38BDF8),
    ),
    (
      '03',
      'TRUE FARES & SIM',
      '₹6+ BMTC stages & 4 cab partners.',
      'Applies official ₹6+ Ordinary & Vajra slabs, 5% Metro Smart Card discount, plus live Ola/Uber/Namma Yatri/Rapido Fleet Simulation.',
      'assets/images/card_partner_fleet.jpg',
      ['BMTC ₹6+ & Metro 5% off', 'Partner Fleet Simulator', 'Personal Car EV/Fuel cost'],
      Color(0xFF10B981),
    ),
    (
      '04',
      'AI, CALENDAR & EXPLORE',
      'Daily Explore, GPS Calendar & Vault.',
      'Ask RIAR AI for trip timing checks, log GPS-verified rides on your Calendar, store DL/RC docs in Cloud Glovebox, and discover live Bengaluru events.',
      'assets/images/card_ai_copilot.jpg',
      ['Live Events/Movies/Concerts', 'GPS-verified Ride Calendar', '10 MB Cloud Glovebox'],
      Color(0xFFEC4899),
    ),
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
    final accent = ch.$7;
    return Column(
      key: const ValueKey('page-about'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Text(
          'WHAT BENGALURUGO DOES',
          style: TextStyle(color: Color(0xFFA855F7), fontSize: 10.5, fontWeight: FontWeight.w900, letterSpacing: 1.0),
        ),
        const SizedBox(height: 8),

        // Chapter selector pills (01 .. 04)
        Row(
          children: List.generate(_chapters.length, (i) {
            final item = _chapters[i];
            final active = i == _chapterIdx;
            return Expanded(
              child: GestureDetector(
                onTap: () => setState(() => _chapterIdx = i),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 180),
                  margin: EdgeInsets.only(right: i < 3 ? 6 : 0),
                  padding: const EdgeInsets.symmetric(vertical: 8),
                  decoration: BoxDecoration(
                    color: active ? item.$7.withValues(alpha: 0.24) : const Color(0xFF11162A),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: active ? item.$7 : Colors.white.withValues(alpha: 0.08)),
                  ),
                  child: Column(
                    children: [
                      Text(item.$1, style: TextStyle(color: item.$7, fontWeight: FontWeight.w900, fontSize: 12)),
                      Text(
                        item.$2.split(' ').first,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(color: Colors.white, fontSize: 9.5, fontWeight: FontWeight.w700),
                      ),
                    ],
                  ),
                ),
              ),
            );
          }),
        ),
        const SizedBox(height: 10),

        // Rich Illustrated Story Card (Artwork Hero + What the App Does + Capability Pills)
        Expanded(
          child: AnimatedSwitcher(
            duration: const Duration(milliseconds: 240),
            child: Container(
              key: ValueKey(_chapterIdx),
              decoration: BoxDecoration(
                color: const Color(0xFF0E1326),
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: accent.withValues(alpha: 0.5)),
              ),
              clipBehavior: Clip.antiAlias,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Expanded(
                    flex: 5,
                    child: Stack(
                      fit: StackFit.expand,
                      children: [
                        Image.asset(ch.$5, fit: BoxFit.cover),
                        Container(
                          decoration: BoxDecoration(
                            gradient: LinearGradient(
                              colors: [
                                Colors.black.withValues(alpha: 0.15),
                                const Color(0xFF0E1326).withValues(alpha: 0.96),
                              ],
                              begin: Alignment.topCenter,
                              end: Alignment.bottomCenter,
                            ),
                          ),
                        ),
                        Positioned(
                          top: 12,
                          left: 14,
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                            decoration: BoxDecoration(
                              color: const Color(0xFF090D1C).withValues(alpha: 0.88),
                              borderRadius: BorderRadius.circular(999),
                              border: Border.all(color: accent.withValues(alpha: 0.65)),
                            ),
                            child: Text(
                              'FEATURE ${ch.$1} · ${ch.$2}',
                              style: TextStyle(color: accent, fontSize: 9.5, fontWeight: FontWeight.w900, letterSpacing: 0.5),
                            ),
                          ),
                        ),
                        Positioned(
                          bottom: 10,
                          left: 14,
                          right: 14,
                          child: Text(
                            ch.$3,
                            style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w900, height: 1.2),
                          ),
                        ),
                      ],
                    ),
                  ),
                  Expanded(
                    flex: 5,
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(14, 8, 14, 14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            ch.$4,
                            style: const TextStyle(color: Color(0xFFCBD5E1), fontSize: 12.5, height: 1.45),
                          ),
                          Column(
                            children: ch.$6
                                .map((hl) => Container(
                                      width: double.infinity,
                                      margin: const EdgeInsets.only(top: 6),
                                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
                                      decoration: BoxDecoration(
                                        color: accent.withValues(alpha: 0.12),
                                        borderRadius: BorderRadius.circular(10),
                                        border: Border.all(color: accent.withValues(alpha: 0.3)),
                                      ),
                                      child: Row(
                                        children: [
                                          Icon(Icons.check_circle_rounded, color: accent, size: 15),
                                          const SizedBox(width: 8),
                                          Expanded(
                                            child: Text(
                                              hl,
                                              style: const TextStyle(color: Colors.white, fontSize: 11.5, fontWeight: FontWeight.w700),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ))
                                .toList(),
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
        const SizedBox(height: 10),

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
