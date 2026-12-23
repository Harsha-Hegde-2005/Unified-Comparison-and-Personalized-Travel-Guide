import 'dart:async';
import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:video_player/video_player.dart';

class TravelArtworkItem {
  final String id;
  final String assetPath;
  final String title;
  final String tag;
  final String subtitle;
  final String fromStop;
  final String toStop;
  final Color color;

  const TravelArtworkItem({
    required this.id,
    required this.assetPath,
    required this.title,
    required this.tag,
    required this.subtitle,
    required this.fromStop,
    required this.toStop,
    required this.color,
  });
}

const List<TravelArtworkItem> kBengaluruGallery = [
  TravelArtworkItem(
    id: 'metro',
    assetPath: 'assets/images/travel_metro_skyline.jpg',
    title: 'Namma Metro Twilight',
    tag: 'PURPLE · GREEN · YELLOW · PINK',
    subtitle: 'Bypass peak traffic across 4 rapid rail corridors & 6 elevated Pink Line stations.',
    fromStop: 'Kempegowda Bus Station (Majestic)',
    toStop: 'Whitefield (Kadugodi)',
    color: Color(0xFFA855F7),
  ),
  TravelArtworkItem(
    id: 'bmtc',
    assetPath: 'assets/images/travel_bmtc_boulevard.jpg',
    title: 'BMTC Electric & Vajra Fleet',
    tag: '4,000+ ROUTES · ₹6+ FARES',
    subtitle: 'Glide through Cubbon Park tree-lined boulevards with frequency-ranked bus corridors.',
    fromStop: 'Hosakerehalli Petrol Bunk',
    toStop: 'Banashankari TTMC',
    color: Color(0xFF10B981),
  ),
  TravelArtworkItem(
    id: 'landmarks',
    assetPath: 'assets/images/travel_bengaluru_landmarks.jpg',
    title: 'Vidhana Soudha & Lalbagh',
    tag: 'GARDEN CITY EXPLORER',
    subtitle: 'Plan multi-stop day trips with venue open hours & honest time-window checks.',
    fromStop: 'Lalbagh Botanical Garden',
    toStop: 'Vidhana Soudha',
    color: Color(0xFFEC4899),
  ),
  TravelArtworkItem(
    id: 'city',
    assetPath: 'assets/images/hero.jpg',
    title: 'Connected Urban Mobility',
    tag: 'DOOR-TO-DOOR COMPARE',
    subtitle: 'Compare Ola, Uber, Namma Yatri, Rapido, BMTC & Metro tariffs accurately.',
    fromStop: 'Indiranagar',
    toStop: 'Electronic City',
    color: Color(0xFF38BDF8),
  ),
];

const List<Map<String, String>> kBengaluruQuotes = [
  {
    'quote': '“A developed country is not a place where the poor have cars. It\'s where the rich use public transportation.”',
    'author': 'Enrique Peñalosa · Urban Mobility Principle',
    'vibe': 'Ride Smart in Bengaluru',
  },
  {
    'quote': '“Every quiet morning ride through Cubbon Park and Lalbagh reminds you why Namma Bengaluru moves best together.”',
    'author': 'BengaluruGo Civic Mobility Manifesto',
    'vibe': 'Cleaner Streets · Faster Commutes',
  },
  {
    'quote': '“The real voyage of discovery consists not in seeking new landscapes, but in seeing your daily city with fresh eyes.”',
    'author': 'Marcel Proust · Transit Edition',
    'vibe': 'Explore 1,000+ Corridors',
  },
  {
    'quote': '“Honest travel intelligence means knowing not just the cheapest ticket, but the bus that arrives when you need it.”',
    'author': 'BengaluruGo Routing Philosophy',
    'vibe': 'Frequency First · Zero Guesswork',
  },
];

/// Full-screen video buffering overlay playing `bengaluru_premium_journey_loading.mp4`
/// with smooth fade transitions, orbital HUD & 4-stage pipeline indicators.
class JourneyBufferingOverlay extends StatefulWidget {
  final bool visible;
  final String title;
  final String subtitle;

  const JourneyBufferingOverlay({
    super.key,
    required this.visible,
    this.title = 'Preparing Your Bengaluru Journey',
    this.subtitle = 'Syncing BMTC GTFS-RT, Namma Metro & live tariffs…',
  });

  @override
  State<JourneyBufferingOverlay> createState() => _JourneyBufferingOverlayState();
}

class _JourneyBufferingOverlayState extends State<JourneyBufferingOverlay>
    with TickerProviderStateMixin {
  late final AnimationController _orbitCtrl;
  VideoPlayerController? _videoCtrl;
  bool _videoReady = false;
  Timer? _stepTimer;
  int _stepIdx = 0;

  static const _steps = [
    ('Transit Graph', 'BMTC 4K+'),
    ('GTFS Radar', 'Live GPS'),
    ('Metro Sync', '4 Lines'),
    ('Smart Fares', 'Door-to-Door'),
  ];

  @override
  void initState() {
    super.initState();
    _orbitCtrl = AnimationController(vsync: this, duration: const Duration(seconds: 4))..repeat();
    _initVideo();
    _stepTimer = Timer.periodic(const Duration(milliseconds: 900), (_) {
      if (mounted && widget.visible) {
        setState(() => _stepIdx = (_stepIdx + 1) % _steps.length);
      }
    });
  }

  Future<void> _initVideo() async {
    try {
      final ctrl = VideoPlayerController.asset('assets/videos/bengaluru_premium_journey_loading.mp4');
      await ctrl.initialize();
      await ctrl.setLooping(true);
      await ctrl.setVolume(0.0);
      if (widget.visible) {
        await ctrl.play();
      }
      if (mounted) {
        setState(() {
          _videoCtrl = ctrl;
          _videoReady = true;
        });
      } else {
        ctrl.dispose();
      }
    } catch (e) {
      debugPrint('[JourneyBufferingOverlay] Video fallback active: $e');
    }
  }

  @override
  void didUpdateWidget(covariant JourneyBufferingOverlay oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.visible != oldWidget.visible && _videoCtrl != null && _videoReady) {
      if (widget.visible) {
        _videoCtrl!.seekTo(Duration.zero);
        _videoCtrl!.play();
      } else {
        _videoCtrl!.pause();
      }
    }
  }

  @override
  void dispose() {
    _stepTimer?.cancel();
    _orbitCtrl.dispose();
    _videoCtrl?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return IgnorePointer(
      ignoring: !widget.visible,
      child: AnimatedOpacity(
        opacity: widget.visible ? 1.0 : 0.0,
        duration: const Duration(milliseconds: 300),
        curve: Curves.easeOutCubic,
        child: widget.visible
            ? Container(
                width: double.infinity,
                height: double.infinity,
                decoration: const BoxDecoration(
                  gradient: LinearGradient(
                    colors: [Color(0xFF060812), Color(0xFF11152A), Color(0xFF07131E)],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  ),
                ),
                child: SafeArea(
                  child: Center(
                    child: Container(
                      margin: const EdgeInsets.symmetric(horizontal: 18),
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: const Color(0xFF0E1324).withValues(alpha: 0.94),
                        borderRadius: BorderRadius.circular(24),
                        border: Border.all(color: const Color(0xFFA855F7).withValues(alpha: 0.56), width: 1.5),
                        boxShadow: [
                          BoxShadow(
                            color: const Color(0xFF7C3AED).withValues(alpha: 0.4),
                            blurRadius: 40,
                            spreadRadius: 2,
                          ),
                        ],
                      ),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          // Top orbital badge strip
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Row(
                                children: [
                                  SizedBox(
                                    width: 28,
                                    height: 28,
                                    child: AnimatedBuilder(
                                      animation: _orbitCtrl,
                                      builder: (_, child) => Transform.rotate(
                                        angle: _orbitCtrl.value * 2 * math.pi,
                                        child: Container(
                                          decoration: BoxDecoration(
                                            shape: BoxShape.circle,
                                            border: Border.all(color: const Color(0xFFA855F7), width: 2),
                                          ),
                                          child: const Center(
                                            child: CircleAvatar(radius: 4, backgroundColor: Color(0xFF10B981)),
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),
                                  const SizedBox(width: 10),
                                  const Text(
                                    'BENGALURUGO TELEMETRY',
                                    style: TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w800, letterSpacing: 0.8),
                                  ),
                                ],
                              ),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                decoration: BoxDecoration(
                                  color: const Color(0xFF10B981).withValues(alpha: 0.16),
                                  borderRadius: BorderRadius.circular(999),
                                  border: Border.all(color: const Color(0xFF10B981).withValues(alpha: 0.5)),
                                ),
                                child: const Text(
                                  'LIVE TRANSIT ENGINE',
                                  style: TextStyle(color: Color(0xFF6EE7B7), fontSize: 9.5, fontWeight: FontWeight.w800),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 14),

                          // Cinema Video Viewport (exact MP4 from website with image poster fallback)
                          ClipRRect(
                            borderRadius: BorderRadius.circular(18),
                            child: AspectRatio(
                              aspectRatio: 16 / 9,
                              child: Stack(
                                fit: StackFit.expand,
                                children: [
                                  Image.asset(
                                    'assets/images/travel_metro_skyline.jpg',
                                    fit: BoxFit.cover,
                                  ),
                                  if (_videoReady && _videoCtrl != null)
                                    FittedBox(
                                      fit: BoxFit.cover,
                                      clipBehavior: Clip.hardEdge,
                                      child: SizedBox(
                                        width: _videoCtrl!.value.size.width,
                                        height: _videoCtrl!.value.size.height,
                                        child: VideoPlayer(_videoCtrl!),
                                      ),
                                    ),
                                  Container(
                                    decoration: BoxDecoration(
                                      gradient: LinearGradient(
                                        colors: [
                                          Colors.black.withValues(alpha: 0.1),
                                          const Color(0xFF090B12).withValues(alpha: 0.86),
                                        ],
                                        begin: Alignment.topCenter,
                                        end: Alignment.bottomCenter,
                                      ),
                                    ),
                                  ),
                                  Positioned(
                                    bottom: 10,
                                    left: 12,
                                    right: 12,
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          widget.title,
                                          style: const TextStyle(color: Colors.white, fontSize: 15.5, fontWeight: FontWeight.w900),
                                        ),
                                        const SizedBox(height: 2),
                                        Text(
                                          widget.subtitle,
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: const TextStyle(color: Color(0xFFCBD5E1), fontSize: 11.5, fontWeight: FontWeight.w500),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                          const SizedBox(height: 14),

                          // 4-step illuminated pipeline grid
                          Row(
                            children: List.generate(_steps.length, (i) {
                              final active = i == _stepIdx;
                              final done = i < _stepIdx;
                              return Expanded(
                                child: Container(
                                  margin: EdgeInsets.only(right: i < _steps.length - 1 ? 6 : 0),
                                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 8),
                                  decoration: BoxDecoration(
                                    color: active
                                        ? const Color(0xFF7C3AED).withValues(alpha: 0.3)
                                        : done
                                            ? const Color(0xFF10B981).withValues(alpha: 0.14)
                                            : Colors.white.withValues(alpha: 0.04),
                                    borderRadius: BorderRadius.circular(10),
                                    border: Border.all(
                                      color: active
                                          ? const Color(0xFFA855F7)
                                          : done
                                              ? const Color(0xFF10B981).withValues(alpha: 0.5)
                                              : Colors.white.withValues(alpha: 0.08),
                                    ),
                                  ),
                                  child: Column(
                                    children: [
                                      Text(
                                        '${done ? "✓ " : "${i + 1}. "}${_steps[i].$1}',
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: TextStyle(
                                          fontSize: 9.5,
                                          fontWeight: FontWeight.w800,
                                          color: active ? Colors.white : done ? const Color(0xFF6EE7B7) : const Color(0xFF94A3B8),
                                        ),
                                      ),
                                      const SizedBox(height: 2),
                                      Text(
                                        _steps[i].$2,
                                        style: const TextStyle(fontSize: 8.5, color: Color(0xFF64748B), fontWeight: FontWeight.w600),
                                      ),
                                    ],
                                  ),
                                ),
                              );
                            }),
                          ),
                          const SizedBox(height: 12),
                          ClipRRect(
                            borderRadius: BorderRadius.circular(999),
                            child: const LinearProgressIndicator(
                              minHeight: 4,
                              backgroundColor: Color(0xFF1E293B),
                              valueColor: AlwaysStoppedAnimation<Color>(Color(0xFFA855F7)),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              )
            : const SizedBox.shrink(),
      ),
    );
  }
}

/// Interactive Bengaluru travel gallery + inspiring urban mobility quote slider (Fits cleanly without scrolling).
class TravelGalleryQuoteSlider extends StatefulWidget {
  final ValueChanged<Map<String, String>>? onSelectCorridor;
  final bool expandImage;

  const TravelGalleryQuoteSlider({
    super.key,
    this.onSelectCorridor,
    this.expandImage = false,
  });

  @override
  State<TravelGalleryQuoteSlider> createState() => _TravelGalleryQuoteSliderState();
}

class _TravelGalleryQuoteSliderState extends State<TravelGalleryQuoteSlider> {
  int _slideIdx = 0;
  int _quoteIdx = 0;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 5), (_) {
      if (mounted) setState(() => _slideIdx = (_slideIdx + 1) % kBengaluruGallery.length);
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final slide = kBengaluruGallery[_slideIdx];
    final q = kBengaluruQuotes[_quoteIdx];

    final cardWidget = ClipRRect(
      borderRadius: BorderRadius.circular(20),
      child: Container(
        height: widget.expandImage ? null : 196,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: slide.color.withValues(alpha: 0.55)),
        ),
        child: Stack(
          fit: StackFit.expand,
          children: [
            AnimatedSwitcher(
              duration: const Duration(milliseconds: 500),
              child: Image.asset(
                slide.assetPath,
                key: ValueKey(slide.id),
                fit: BoxFit.cover,
                width: double.infinity,
                height: double.infinity,
              ),
            ),
            Container(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    Colors.black.withValues(alpha: 0.14),
                    const Color(0xFF070914).withValues(alpha: 0.94),
                  ],
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                ),
              ),
            ),
            Positioned(
              top: 12,
              left: 14,
              right: 14,
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: const Color(0xFF090D1C).withValues(alpha: 0.88),
                      borderRadius: BorderRadius.circular(999),
                      border: Border.all(color: slide.color.withValues(alpha: 0.55)),
                    ),
                    child: Text(
                      slide.tag,
                      style: TextStyle(color: slide.color, fontSize: 9.5, fontWeight: FontWeight.w800),
                    ),
                  ),
                  Row(
                    children: List.generate(kBengaluruGallery.length, (i) {
                      return GestureDetector(
                        onTap: () => setState(() => _slideIdx = i),
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 220),
                          margin: const EdgeInsets.only(left: 5),
                          width: i == _slideIdx ? 18 : 7,
                          height: 7,
                          decoration: BoxDecoration(
                            color: i == _slideIdx ? slide.color : Colors.white.withValues(alpha: 0.36),
                            borderRadius: BorderRadius.circular(999),
                          ),
                        ),
                      );
                    }),
                  ),
                ],
              ),
            ),
            Positioned(
              bottom: 12,
              left: 14,
              right: 14,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(slide.title, style: const TextStyle(color: Colors.white, fontSize: 16.5, fontWeight: FontWeight.w900)),
                  const SizedBox(height: 3),
                  Text(
                    slide.subtitle,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(color: Color(0xFFCBD5E1), fontSize: 11.5, height: 1.35),
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      if (widget.onSelectCorridor != null)
                        ElevatedButton.icon(
                          onPressed: () => widget.onSelectCorridor!({
                            'source': slide.fromStop,
                            'destination': slide.toStop,
                          }),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: slide.color,
                            foregroundColor: Colors.white,
                            padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 6),
                            minimumSize: const Size(0, 30),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                          ),
                          icon: const Icon(Icons.explore_rounded, size: 14),
                          label: Text(
                            '${slide.fromStop.split(' ').first} → ${slide.toStop.split(' ').first}',
                            style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800),
                          ),
                        ),
                      if (widget.onSelectCorridor != null) const SizedBox(width: 8),
                      OutlinedButton(
                        onPressed: () => setState(() => _slideIdx = (_slideIdx + 1) % kBengaluruGallery.length),
                        style: OutlinedButton.styleFrom(
                          foregroundColor: Colors.white,
                          side: BorderSide(color: Colors.white.withValues(alpha: 0.3)),
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                          minimumSize: const Size(0, 30),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                        ),
                        child: const Text('Next Scene →', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700)),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (widget.expandImage) Expanded(child: cardWidget) else cardWidget,
        const SizedBox(height: 10),
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: isDark ? const Color(0xFF121628) : Colors.white,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: isDark ? const Color(0xFFA855F7).withValues(alpha: 0.28) : const Color(0xFFE2E8F0),
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    '✦ ${(q['vibe'] ?? '').toUpperCase()}',
                    style: const TextStyle(color: Color(0xFFF59E0B), fontSize: 10, fontWeight: FontWeight.w800, letterSpacing: 0.8),
                  ),
                  GestureDetector(
                    onTap: () => setState(() => _quoteIdx = (_quoteIdx + 1) % kBengaluruQuotes.length),
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(
                        color: const Color(0xFFA855F7).withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: const Text(
                        'Next Quote ↻',
                        style: TextStyle(color: Color(0xFFA855F7), fontSize: 10.5, fontWeight: FontWeight.w700),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              AnimatedSwitcher(
                duration: const Duration(milliseconds: 280),
                child: Column(
                  key: ValueKey(_quoteIdx),
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      q['quote'] ?? '',
                      style: TextStyle(
                        fontSize: 12.5,
                        fontStyle: FontStyle.italic,
                        fontWeight: FontWeight.w600,
                        color: isDark ? const Color(0xFFF1F5F9) : const Color(0xFF1E293B),
                        height: 1.4,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '— ${q['author'] ?? ''}',
                      style: const TextStyle(color: Color(0xFFA855F7), fontSize: 10.5, fontWeight: FontWeight.w700),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
