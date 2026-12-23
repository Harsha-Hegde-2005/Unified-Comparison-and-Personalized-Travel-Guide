import 'package:flutter/material.dart';
import '../theme.dart';

/// Shared Play Store-grade creative UI primitives & mode artwork mapping.
class PlayStoreUI {
  static String artworkForMode(String mode) {
    switch (mode.toLowerCase()) {
      case 'bmtc':
      case 'bus':
        return 'assets/images/travel_bmtc_boulevard.jpg';
      case 'metro':
        return 'assets/images/travel_metro_skyline.jpg';
      case 'cab':
      case 'auto':
      case 'ola':
      case 'uber':
      case 'namma_yatri':
      case 'nammayatri':
      case 'rapido':
        return 'assets/images/card_partner_fleet.jpg';
      case 'multimodal':
      case 'multi':
        return 'assets/images/travel_bengaluru_landmarks.jpg';
      case 'ride':
      case 'radar':
        return 'assets/images/card_ride_mode.jpg';
      case 'ai':
      case 'riar':
        return 'assets/images/card_ai_copilot.jpg';
      case 'vault':
      case 'garage':
        return 'assets/images/card_vault_garage.jpg';
      default:
        return 'assets/images/hero.jpg';
    }
  }
}

/// Full-bleed Play Store studio artwork card with crisp dark gradient scrim,
/// top badge & live dot/action, and neatly aligned typography.
class PlayStoreImageFeatureCard extends StatelessWidget {
  final String imageAsset;
  final String badge;
  final String title;
  final String subtitle;
  final Color accent;
  final String? trailingTag;
  final VoidCallback onTap;

  const PlayStoreImageFeatureCard({
    super.key,
    required this.imageAsset,
    required this.badge,
    required this.title,
    required this.subtitle,
    required this.accent,
    this.trailingTag,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      borderRadius: BorderRadius.circular(18),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Container(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: accent.withValues(alpha: 0.45), width: 1.2),
            boxShadow: [
              BoxShadow(
                color: accent.withValues(alpha: 0.22),
                blurRadius: 14,
                offset: const Offset(0, 6),
              ),
            ],
          ),
          clipBehavior: Clip.antiAlias,
          child: Stack(
            fit: StackFit.expand,
            children: [
              Image.asset(imageAsset, fit: BoxFit.cover),
              Container(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      const Color(0xFF060812).withValues(alpha: 0.25),
                      const Color(0xFF060812).withValues(alpha: 0.72),
                      const Color(0xFF060812).withValues(alpha: 0.95),
                    ],
                    stops: const [0.0, 0.55, 1.0],
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.all(12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: const Color(0xFF090D1A).withValues(alpha: 0.85),
                            borderRadius: BorderRadius.circular(999),
                            border: Border.all(color: accent.withValues(alpha: 0.65)),
                          ),
                          child: Text(
                            badge,
                            style: TextStyle(color: accent, fontSize: 8.5, fontWeight: FontWeight.w900, letterSpacing: 0.5),
                          ),
                        ),
                        if (trailingTag != null)
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2.5),
                            decoration: BoxDecoration(
                              color: accent,
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Text(
                              trailingTag!,
                              style: const TextStyle(color: Colors.white, fontSize: 8.5, fontWeight: FontWeight.w900),
                            ),
                          ),
                      ],
                    ),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          title,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 14.5,
                            fontWeight: FontWeight.w900,
                            letterSpacing: -0.2,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          subtitle,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(color: Color(0xFFCBD5E1), fontSize: 10.5, fontWeight: FontWeight.w500),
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
    );
  }
}

/// Compact artwork-backed Play Store utility card for bento/grid layouts.
class PlayStoreArtworkToolTile extends StatelessWidget {
  final String title;
  final String subtitle;
  final String imageAsset;
  final Color accent;
  final IconData badgeIcon;
  final VoidCallback onTap;

  const PlayStoreArtworkToolTile({
    super.key,
    required this.title,
    required this.subtitle,
    required this.imageAsset,
    required this.accent,
    required this.badgeIcon,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Material(
      color: Colors.transparent,
      borderRadius: BorderRadius.circular(16),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Container(
          decoration: BoxDecoration(
            color: AppTheme.getCard(isDark),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: accent.withValues(alpha: 0.32)),
          ),
          clipBehavior: Clip.antiAlias,
          child: Stack(
            fit: StackFit.expand,
            children: [
              Opacity(
                opacity: isDark ? 0.34 : 0.24,
                child: Image.asset(imageAsset, fit: BoxFit.cover),
              ),
              Container(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      (isDark ? const Color(0xFF0A0D18) : Colors.white).withValues(alpha: 0.35),
                      (isDark ? const Color(0xFF0A0D18) : Colors.white).withValues(alpha: 0.92),
                    ],
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Container(
                      padding: const EdgeInsets.all(6),
                      decoration: BoxDecoration(
                        color: accent.withValues(alpha: 0.22),
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: accent.withValues(alpha: 0.5)),
                      ),
                      child: Icon(badgeIcon, color: accent, size: 16),
                    ),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          title,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w900,
                            color: AppTheme.getText(isDark),
                          ),
                        ),
                        Text(
                          subtitle,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 9.2,
                            color: AppTheme.getMuted(isDark),
                            fontWeight: FontWeight.w600,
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
    );
  }
}

/// Custom floating/docked Play Store bottom navigation bar with active glow pill.
class PlayStoreNavBar extends StatelessWidget {
  final int currentIndex;
  final ValueChanged<int> onTap;

  const PlayStoreNavBar({
    super.key,
    required this.currentIndex,
    required this.onTap,
  });

  static const _items = [
    (Icons.home_rounded, Icons.home_outlined, 'Home', Color(0xFF7C3AED)),
    (Icons.explore_rounded, Icons.explore_outlined, 'Plan', Color(0xFFF97316)),
    (Icons.directions_transit_rounded, Icons.directions_transit_outlined, 'Transit', Color(0xFF10B981)),
    (Icons.hub_rounded, Icons.hub_outlined, 'Fleet', Color(0xFF38BDF8)),
    (Icons.auto_awesome_rounded, Icons.auto_awesome_outlined, 'AI Chat', Color(0xFFEC4899)),
  ];

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      decoration: BoxDecoration(
        color: isDark ? const Color(0xFF0C0E18) : Colors.white,
        border: Border(
          top: BorderSide(
            color: isDark ? Colors.white.withValues(alpha: 0.08) : const Color(0xFFE5E7EB),
          ),
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: isDark ? 0.35 : 0.06),
            blurRadius: 16,
            offset: const Offset(0, -4),
          ),
        ],
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
          child: Row(
            children: List.generate(_items.length, (i) {
              final item = _items[i];
              final active = i == currentIndex;
              final accent = item.$4;
              return Expanded(
                child: InkWell(
                  onTap: () => onTap(i),
                  borderRadius: BorderRadius.circular(14),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 220),
                    padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 4),
                    decoration: BoxDecoration(
                      gradient: active
                          ? LinearGradient(
                              colors: [
                                accent.withValues(alpha: 0.22),
                                accent.withValues(alpha: 0.08),
                              ],
                              begin: Alignment.topCenter,
                              end: Alignment.bottomCenter,
                            )
                          : null,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(
                        color: active ? accent.withValues(alpha: 0.55) : Colors.transparent,
                      ),
                    ),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          active ? item.$1 : item.$2,
                          size: 20,
                          color: active ? accent : AppTheme.getMuted(isDark),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          item.$3,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 10,
                            fontWeight: active ? FontWeight.w900 : FontWeight.w600,
                            color: active ? accent : AppTheme.getMuted(isDark),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              );
            }),
          ),
        ),
      ),
    );
  }
}
