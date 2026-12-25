import 'package:flutter/material.dart';
import '../services/api_service.dart';
import '../theme.dart';
import '../utils/geolocation_helper.dart';
import '../utils/web_helper/web_helper.dart';
import 'travel_showcase_widgets.dart';

class ExploreCategoryMeta {
  final String id;
  final String label;
  final IconData icon;
  final Color color;
  final String imageAsset;

  const ExploreCategoryMeta({
    required this.id,
    required this.label,
    required this.icon,
    required this.color,
    required this.imageAsset,
  });
}

const List<ExploreCategoryMeta> kExploreCategories = [
  ExploreCategoryMeta(id: 'for_you', label: 'For You', icon: Icons.auto_awesome_rounded, color: Color(0xFFA855F7), imageAsset: 'assets/images/card_ai_copilot.jpg'),
  ExploreCategoryMeta(id: 'malls', label: 'Malls', icon: Icons.shopping_bag_rounded, color: Color(0xFFEC4899), imageAsset: 'assets/images/hero.jpg'),
  ExploreCategoryMeta(id: 'restaurants', label: 'Food', icon: Icons.restaurant_rounded, color: Color(0xFFF97316), imageAsset: 'assets/images/travel_bmtc_boulevard.jpg'),
  ExploreCategoryMeta(id: 'hospitals', label: 'Hospitals', icon: Icons.local_hospital_rounded, color: Color(0xFF10B981), imageAsset: 'assets/images/card_ride_mode.jpg'),
  ExploreCategoryMeta(id: 'tourist', label: 'Tourist', icon: Icons.temple_hindu_rounded, color: Color(0xFF06B6D4), imageAsset: 'assets/images/travel_bengaluru_landmarks.jpg'),
  ExploreCategoryMeta(id: 'trending', label: 'Trending', icon: Icons.local_fire_department_rounded, color: Color(0xFFF59E0B), imageAsset: 'assets/images/card_partner_fleet.jpg'),
  ExploreCategoryMeta(id: 'events', label: 'Events', icon: Icons.event_available_rounded, color: Color(0xFF38BDF8), imageAsset: 'assets/images/travel_bengaluru_landmarks.jpg'),
  ExploreCategoryMeta(id: 'movies', label: 'Movies', icon: Icons.movie_creation_rounded, color: Color(0xFFE11D48), imageAsset: 'assets/images/travel_metro_skyline.jpg'),
  ExploreCategoryMeta(id: 'concerts', label: 'Concerts', icon: Icons.music_note_rounded, color: Color(0xFF8B5CF6), imageAsset: 'assets/images/card_ai_copilot.jpg'),
];

class ExploreBengaluruSection extends StatefulWidget {
  final ValueChanged<Map<String, String>> onNavigateToPlanWithRoute;

  const ExploreBengaluruSection({
    super.key,
    required this.onNavigateToPlanWithRoute,
  });

  @override
  State<ExploreBengaluruSection> createState() => _ExploreBengaluruSectionState();
}

class _ExploreBengaluruSectionState extends State<ExploreBengaluruSection> {
  String _selectedCat = 'for_you';
  bool _loading = true;
  bool _refreshing = false;
  Map<String, dynamic>? _feed;
  double? _lat;
  double? _lng;

  @override
  void initState() {
    super.initState();
    _initLocationAndLoad();
  }

  Future<void> _initLocationAndLoad() async {
    try {
      final pos = await GeolocationHelper.getCurrentPosition().timeout(const Duration(seconds: 2), onTimeout: () => null);
      if (pos != null) {
        _lat = pos.latitude;
        _lng = pos.longitude;
      }
    } catch (_) {}
    await _loadCategory(_selectedCat, refresh: false);
  }

  Future<void> _loadCategory(String cat, {bool refresh = false}) async {
    if (!mounted) return;
    setState(() {
      _selectedCat = cat;
      if (refresh) {
        _refreshing = true;
      } else {
        _loading = true;
      }
    });

    final res = await ApiService.fetchExploreDiscover(
      category: cat,
      lat: _lat,
      lng: _lng,
      refresh: refresh,
    );
    if (!mounted) return;
    setState(() {
      _loading = false;
      _refreshing = false;
      if (res != null) _feed = res;
    });
  }

  void _openCityGalleryModal() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => Container(
        height: MediaQuery.of(context).size.height * 0.72,
        decoration: BoxDecoration(
          color: Theme.of(context).scaffoldBackgroundColor,
          borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
        ),
        padding: const EdgeInsets.fromLTRB(14, 10, 14, 18),
        child: Column(
          children: [
            Container(width: 40, height: 4, decoration: BoxDecoration(color: Colors.grey.shade500, borderRadius: BorderRadius.circular(2))),
            const SizedBox(height: 12),
            Expanded(
              child: TravelGalleryQuoteSlider(
                expandImage: true,
                onSelectCorridor: (cor) {
                  Navigator.pop(context);
                  widget.onNavigateToPlanWithRoute(cor);
                },
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = AppTheme.getCard(isDark);
    final textColor = AppTheme.getText(isDark);
    final mutedColor = AppTheme.getMuted(isDark);
    final borderCol = AppTheme.getBorder(isDark);

    final items = (_feed?['items'] as List<dynamic>?) ?? [];
    final agentStatus = (_feed?['agent_status'] as Map<String, dynamic>?) ?? {};
    final personalized = _feed?['personalized'] == true;
    final profileSummary = (_feed?['profile_summary'] as Map<String, dynamic>?) ?? {};
    final dateLabel = _feed?['date_label']?.toString() ?? 'Today';
    final totalLive = agentStatus['total_live_items'] ?? 0;
    final syncedLabel = agentStatus['last_synced']?.toString() ?? 'Online';

    final activeMeta = kExploreCategories.firstWhere((e) => e.id == _selectedCat, orElse: () => kExploreCategories.first);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Compact Personalization + Live Online Events Agent Banner
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            gradient: LinearGradient(
              colors: isDark
                  ? [const Color(0xFF1A1432), const Color(0xFF111829)]
                  : [const Color(0xFFF3E8FF), const Color(0xFFE0F2FE)],
            ),
            border: Border.all(color: activeMeta.color.withValues(alpha: 0.4)),
          ),
          child: Row(
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(11),
                child: Image.asset(activeMeta.imageAsset, width: 42, height: 42, fit: BoxFit.cover),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Flexible(
                          child: Text(
                            personalized
                                ? 'For You · $dateLabel'
                                : 'Bengaluru Daily · $dateLabel',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w900, color: textColor),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 2),
                    Text(
                      personalized
                          ? 'Trained on ${profileSummary['journeys_analyzed'] ?? 0} trips · $totalLive live events ($syncedLabel)'
                          : 'Live Events Agent: $totalLive shows · Daily rotating picks',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: 10, color: mutedColor, fontWeight: FontWeight.w600),
                    ),
                  ],
                ),
              ),
              IconButton(
                tooltip: 'Bengaluru Scenes',
                icon: const Icon(Icons.photo_library_rounded, size: 18, color: Color(0xFFEC4899)),
                visualDensity: VisualDensity.compact,
                onPressed: _openCityGalleryModal,
              ),
              IconButton(
                tooltip: 'Sync Online Events Agent',
                icon: _refreshing
                    ? SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(strokeWidth: 2, color: activeMeta.color),
                      )
                    : Icon(Icons.sync_rounded, size: 19, color: activeMeta.color),
                visualDensity: VisualDensity.compact,
                onPressed: _refreshing ? null : () => _loadCategory(_selectedCat, refresh: true),
              ),
            ],
          ),
        ),
        const SizedBox(height: 8),

        // Horizontal Explore Category Buttons (For You, Malls, Restaurants, Hospitals, Tourist, Trending, Events, Movies, Concerts)
        SizedBox(
          height: 38,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            itemCount: kExploreCategories.length,
            separatorBuilder: (_, _) => const SizedBox(width: 6),
            itemBuilder: (_, idx) {
              final cat = kExploreCategories[idx];
              final selected = cat.id == _selectedCat;
              return InkWell(
                onTap: () => _loadCategory(cat.id, refresh: false),
                borderRadius: BorderRadius.circular(18),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 180),
                  padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 6),
                  decoration: BoxDecoration(
                    color: selected ? cat.color.withValues(alpha: 0.2) : cardBg,
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(color: selected ? cat.color : borderCol, width: selected ? 1.5 : 1),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(cat.icon, size: 14, color: selected ? cat.color : mutedColor),
                      const SizedBox(width: 5),
                      Text(
                        cat.label,
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: selected ? FontWeight.w900 : FontWeight.w600,
                          color: selected ? cat.color : textColor,
                        ),
                      ),
                      if (cat.id == 'events' || cat.id == 'movies' || cat.id == 'concerts') ...[
                        const SizedBox(width: 4),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                          decoration: BoxDecoration(
                            color: cat.color.withValues(alpha: 0.22),
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: Text(
                            'SOON',
                            style: TextStyle(fontSize: 7.5, fontWeight: FontWeight.w900, color: cat.color),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              );
            },
          ),
        ),
        const SizedBox(height: 8),

        // Coming Soon Clean Empty View (No info/listings for Events, Movies & Concerts)
        Expanded(
          child: (_selectedCat == 'events' || _selectedCat == 'movies' || _selectedCat == 'concerts')
              ? Center(
                  child: Container(
                    width: double.infinity,
                    margin: const EdgeInsets.symmetric(vertical: 8),
                    padding: const EdgeInsets.all(24),
                    decoration: BoxDecoration(
                      color: cardBg,
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(color: activeMeta.color.withValues(alpha: 0.45)),
                    ),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Container(
                          padding: const EdgeInsets.all(16),
                          decoration: BoxDecoration(
                            color: activeMeta.color.withValues(alpha: 0.16),
                            shape: BoxShape.circle,
                          ),
                          child: Icon(activeMeta.icon, color: activeMeta.color, size: 36),
                        ),
                        const SizedBox(height: 14),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 5),
                          decoration: BoxDecoration(
                            color: activeMeta.color,
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: const Text(
                            'COMING SOON',
                            style: TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w900, letterSpacing: 0.8),
                          ),
                        ),
                        const SizedBox(height: 10),
                        Text(
                          activeMeta.label,
                          style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: textColor),
                        ),
                      ],
                    ),
                  ),
                )
              : _loading
                  ? Center(child: CircularProgressIndicator(color: activeMeta.color))
                  : items.isEmpty
                      ? Center(
                          child: Text(
                            'Unable to load Bengaluru recommendations. Tap sync to retry.',
                            style: TextStyle(fontSize: 12, color: mutedColor),
                          ),
                        )
                      : ListView.builder(
                          padding: const EdgeInsets.only(bottom: 6),
                          itemCount: items.length,
                          itemBuilder: (_, idx) {
                        final item = items[idx] as Map<String, dynamic>;
                        final catId = item['category']?.toString() ?? _selectedCat;
                        final meta = kExploreCategories.firstWhere((e) => e.id == catId, orElse: () => activeMeta);
                        final isLive = item['is_live'] == true;
                        final distKm = item['distance_km'];
                        final rating = item['rating'];
                        final extUrl = item['external_url']?.toString();
                        final routeStop = item['route_stop']?.toString() ?? item['name']?.toString() ?? '';

                        return Container(
                          margin: const EdgeInsets.only(bottom: 9),
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: cardBg,
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(color: meta.color.withValues(alpha: 0.35)),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  ClipRRect(
                                    borderRadius: BorderRadius.circular(10),
                                    child: Image.asset(meta.imageAsset, width: 40, height: 40, fit: BoxFit.cover),
                                  ),
                                  const SizedBox(width: 10),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Row(
                                          children: [
                                            Container(
                                              padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                                              decoration: BoxDecoration(
                                                color: meta.color.withValues(alpha: 0.16),
                                                borderRadius: BorderRadius.circular(999),
                                              ),
                                              child: Text(
                                                meta.label.toUpperCase(),
                                                style: TextStyle(fontSize: 8.5, fontWeight: FontWeight.w900, color: meta.color),
                                              ),
                                            ),
                                            const SizedBox(width: 6),
                                            if (isLive)
                                              Container(
                                                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                                decoration: BoxDecoration(
                                                  color: AppTheme.green.withValues(alpha: 0.16),
                                                  borderRadius: BorderRadius.circular(999),
                                                ),
                                                child: const Text(
                                                  '● LIVE WEB',
                                                  style: TextStyle(fontSize: 8.5, fontWeight: FontWeight.w900, color: AppTheme.green),
                                                ),
                                              )
                                            else if (rating != null)
                                              Text(
                                                '★ $rating',
                                                style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: Colors.amber),
                                              ),
                                            const Spacer(),
                                            if (distKm != null)
                                              Text(
                                                '$distKm km',
                                                style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: mutedColor),
                                              ),
                                          ],
                                        ),
                                        const SizedBox(height: 4),
                                        Text(
                                          item['name']?.toString() ?? '',
                                          maxLines: 2,
                                          overflow: TextOverflow.ellipsis,
                                          style: TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: textColor, height: 1.25),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 7),
                              Text(
                                '${item['vibe'] ?? ''} · ${item['address'] ?? 'Bengaluru'}',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(fontSize: 10.5, color: mutedColor),
                              ),
                              const SizedBox(height: 6),
                              Row(
                                children: [
                                  Expanded(
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                      decoration: BoxDecoration(
                                        color: meta.color.withValues(alpha: 0.1),
                                        borderRadius: BorderRadius.circular(8),
                                      ),
                                      child: Text(
                                        item['reason']?.toString() ?? 'Daily Bengaluru Recommendation',
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: TextStyle(fontSize: 9.5, fontWeight: FontWeight.w700, color: meta.color),
                                      ),
                                    ),
                                  ),
                                  if (extUrl != null && extUrl.isNotEmpty) ...[
                                    const SizedBox(width: 6),
                                    OutlinedButton(
                                      onPressed: () => WebHelper.openUrl(extUrl),
                                      style: OutlinedButton.styleFrom(
                                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                        minimumSize: const Size(0, 28),
                                        side: BorderSide(color: borderCol),
                                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                                      ),
                                      child: Text('Info ↗', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: textColor)),
                                    ),
                                  ],
                                  const SizedBox(width: 6),
                                  ElevatedButton(
                                    onPressed: () => widget.onNavigateToPlanWithRoute({'destination': routeStop}),
                                    style: ElevatedButton.styleFrom(
                                      backgroundColor: meta.color,
                                      foregroundColor: Colors.white,
                                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                      minimumSize: const Size(0, 28),
                                      elevation: 0,
                                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                                    ),
                                    child: const Text('Go →', style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w900)),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        );
                      },
                    ),
        ),
      ],
    );
  }
}
