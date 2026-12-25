import 'dart:async';
import 'package:flutter/material.dart';
import '../services/api_service.dart';
import '../theme.dart';

/// Reusable Google Places & Transit Stops autocomplete search field with reliable tap selection
class PlacesAutocompleteField extends StatefulWidget {
  final TextEditingController controller;
  final String label;
  final String? hint;
  final IconData icon;
  final Color iconColor;
  final ValueChanged<String>? onChanged;
  final Function(String placeName, double? lat, double? lng)? onPlaceSelected;
  final VoidCallback? onSubmitted;

  const PlacesAutocompleteField({
    super.key,
    required this.controller,
    required this.label,
    this.hint,
    this.icon = Icons.location_on_rounded,
    this.iconColor = AppTheme.bmtcColor,
    this.onChanged,
    this.onPlaceSelected,
    this.onSubmitted,
  });

  @override
  State<PlacesAutocompleteField> createState() => _PlacesAutocompleteFieldState();
}

class _PlacesAutocompleteFieldState extends State<PlacesAutocompleteField> {
  final FocusNode _focusNode = FocusNode();
  final LayerLink _layerLink = LayerLink();
  OverlayEntry? _overlayEntry;
  List<Map<String, dynamic>> _localMatches = [];
  List<Map<String, dynamic>> _onlineMatches = [];
  List<Map<String, dynamic>> _suggestions = [];
  bool _isLoading = false;
  Timer? _debounce;
  bool _isSelecting = false;
  int _searchSeq = 0;

  @override
  void initState() {
    super.initState();
    ApiService.fetchAllStops(); // Pre-warm stop cache for instant autocomplete
    ApiService.ensureGoogleMapsKey(); // Pre-warm Google Maps key for Places search
    _focusNode.addListener(() {
      if (!_focusNode.hasFocus && !_isSelecting) {
        Future.delayed(const Duration(milliseconds: 160), () {
          if (!_isSelecting && mounted) {
            _hideOverlay();
          }
        });
      }
    });
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _hideOverlay();
    _focusNode.dispose();
    super.dispose();
  }

  void _rebuildSuggestions() {
    final seen = <String>{};
    final merged = <Map<String, dynamic>>[];

    for (final s in _localMatches.take(3)) {
      final k = (s['mainText'] ?? '').toString().toLowerCase();
      if (k.isNotEmpty && seen.add(k)) {
        merged.add(s);
      }
    }
    for (final o in _onlineMatches) {
      final main = (o['mainText'] ?? '').toString();
      final sec = (o['secondaryText'] ?? '').toString();
      final k = '${main.toLowerCase()}|${sec.toLowerCase()}';
      if (main.isNotEmpty && seen.add(k)) {
        merged.add(o);
      }
    }
    _suggestions = merged;
  }

  void _onTextChanged(String val) {
    if (widget.onChanged != null) widget.onChanged!(val);

    _debounce?.cancel();
    final query = val.trim();
    final seq = ++_searchSeq;

    if (query.length < 2) {
      setState(() {
        _isLoading = false;
        _localMatches = [];
        _onlineMatches = [];
        _suggestions = [];
      });
      _hideOverlay();
      return;
    }

    setState(() {
      _isLoading = true;
    });

    // 1. Instant local match from cached transit stops (< 5ms)
    ApiService.fetchAllStops().then((stopsRes) {
      if (!mounted || seq != _searchSeq) return;
      final all = (stopsRes['all'] as List<dynamic>?)?.cast<String>() ?? [];
      final qLower = query.toLowerCase();
      final prefixMatches = all.where((s) => s.toLowerCase().startsWith(qLower)).toList();
      final subMatches = all.where((s) => !s.toLowerCase().startsWith(qLower) && s.toLowerCase().contains(qLower)).toList();
      final ordered = [...prefixMatches, ...subMatches].take(3).toList();

      _localMatches = ordered
          .map((m) => {
                'mainText': m,
                'secondaryText': m.toLowerCase().contains('metro') ? 'Namma Metro Station' : 'BMTC Bus Stop',
                'placeId': 'stop_$m',
                'source': 'transit',
              })
          .toList();

      if (mounted && _focusNode.hasFocus) {
        setState(() {
          _rebuildSuggestions();
        });
        if (_suggestions.isNotEmpty) {
          _showOverlay();
        }
      }
    });

    // 2. Debounced Google Maps Places + OSM search for any landmark/place/address
    _debounce = Timer(const Duration(milliseconds: 220), () async {
      if (!mounted || seq != _searchSeq) return;
      final res = await ApiService.placesAutocomplete(query);
      if (!mounted || seq != _searchSeq) return;

      final rawList = res?['suggestions'] as List<dynamic>? ?? [];
      final List<Map<String, dynamic>> online = [];
      final List<Map<String, dynamic>> extraTransit = [];

      for (final item in rawList) {
        if (item is Map<String, dynamic>) {
          final pid = item['placeId']?.toString() ?? '';
          if (pid.startsWith('stop_')) {
            extraTransit.add(item);
          } else {
            online.add(item);
          }
        }
      }

      if (_localMatches.isEmpty && extraTransit.isNotEmpty) {
        _localMatches = extraTransit.take(3).toList();
      }
      _onlineMatches = online;

      setState(() {
        _isLoading = false;
        _rebuildSuggestions();
      });

      if (_focusNode.hasFocus && _suggestions.isNotEmpty) {
        _showOverlay();
      } else if (_suggestions.isEmpty) {
        _hideOverlay();
      }
    });
  }

  Future<void> _selectSuggestion(Map<String, dynamic> item) async {
    _isSelecting = true;
    final mainText = item['mainText']?.toString() ?? item['fullText']?.toString() ?? '';
    _hideOverlay();

    double? lat = (item['lat'] as num?)?.toDouble();
    double? lng = (item['lng'] as num?)?.toDouble();

    final placeId = item['placeId']?.toString();
    if ((lat == null || lng == null) && placeId != null && !placeId.startsWith('stop_') && !placeId.startsWith('free_')) {
      final details = await ApiService.placesDetails(placeId);
      final d = details?['details'] as Map<String, dynamic>?;
      if (d != null) {
        lat = (d['lat'] as num?)?.toDouble();
        lng = (d['lng'] as num?)?.toDouble();
      }
    }

    if (lat == null || lng == null) {
      final highRes = await ApiService.geocodeHighPrecision(mainText);
      if (highRes != null) {
        lat = highRes.latitude;
        lng = highRes.longitude;
      }
    }

    final String textToDisplay = (lat != null && lng != null)
        ? '$mainText (${lat.toStringAsFixed(6)}, ${lng.toStringAsFixed(6)})'
        : mainText;

    widget.controller.text = textToDisplay;

    if (widget.onPlaceSelected != null) {
      widget.onPlaceSelected!(textToDisplay, lat, lng);
    }
    if (widget.onSubmitted != null) {
      widget.onSubmitted!();
    }

    _isSelecting = false;
  }

  void _showOverlay() {
    _hideOverlay();
    final overlay = Overlay.of(context);
    final renderBox = context.findRenderObject() as RenderBox?;
    if (renderBox == null) return;
    final size = renderBox.size;

    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = AppTheme.getCard(isDark);
    final borderCol = AppTheme.getBorder(isDark);
    final textColor = AppTheme.getText(isDark);
    final mutedColor = AppTheme.getMuted(isDark);

    _overlayEntry = OverlayEntry(
      builder: (context) => Positioned(
        width: size.width,
        child: CompositedTransformFollower(
          link: _layerLink,
          showWhenUnlinked: false,
          offset: Offset(0, size.height + 4),
          child: Material(
            elevation: 10,
            color: cardBg,
            borderRadius: BorderRadius.circular(14),
            child: Container(
              constraints: const BoxConstraints(maxHeight: 230),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: borderCol),
              ),
              child: ListView.separated(
                padding: const EdgeInsets.symmetric(vertical: 4),
                shrinkWrap: true,
                itemCount: _suggestions.length,
                separatorBuilder: (context, index) => Divider(height: 1, color: borderCol),
                itemBuilder: (context, index) {
                  final item = _suggestions[index];
                  final mainText = item['mainText']?.toString() ?? '';
                  final secText = item['secondaryText']?.toString() ?? 'Bengaluru';
                  final pid = item['placeId']?.toString() ?? '';
                  final src = item['source']?.toString() ?? '';
                  final isMetro = mainText.toLowerCase().contains('metro') || secText.toLowerCase().contains('metro');
                  final isBusStop = pid.startsWith('stop_') && !isMetro;
                  final isGoogle = src == 'google_places' || (!pid.startsWith('stop_') && !pid.startsWith('free_') && pid.isNotEmpty);

                  final badgeColor = isMetro
                      ? AppTheme.metroColor
                      : (isBusStop ? AppTheme.bmtcColor : (isGoogle ? const Color(0xFF4285F4) : AppTheme.green));
                  final badgeIcon = isMetro
                      ? Icons.subway_rounded
                      : (isBusStop ? Icons.directions_bus_rounded : Icons.location_on_rounded);

                  return GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onTapDown: (_) {
                      _isSelecting = true;
                    },
                    onTap: () => _selectSuggestion(item),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                      child: Row(
                        children: [
                          Container(
                            padding: const EdgeInsets.all(6),
                            decoration: BoxDecoration(
                              color: badgeColor.withValues(alpha: 0.15),
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: Icon(
                              badgeIcon,
                              size: 16,
                              color: badgeColor,
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    Expanded(
                                      child: Text(
                                        mainText,
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: TextStyle(
                                          fontSize: 13,
                                          fontWeight: FontWeight.w700,
                                          color: textColor,
                                        ),
                                      ),
                                    ),
                                    if (isGoogle) ...[
                                      const SizedBox(width: 6),
                                      Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 2),
                                        decoration: BoxDecoration(
                                          color: const Color(0xFF4285F4).withValues(alpha: 0.15),
                                          borderRadius: BorderRadius.circular(5),
                                        ),
                                        child: const Text(
                                          'Google',
                                          style: TextStyle(fontSize: 9, fontWeight: FontWeight.w800, color: Color(0xFF4285F4)),
                                        ),
                                      ),
                                    ],
                                  ],
                                ),
                                if (secText.isNotEmpty)
                                  Text(
                                    secText,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      fontSize: 10,
                                      color: mutedColor,
                                    ),
                                  ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 4),
                          const Icon(Icons.north_west_rounded, size: 14, color: Colors.grey),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ),
          ),
        ),
      ),
    );

    overlay.insert(_overlayEntry!);
  }

  void _hideOverlay() {
    _overlayEntry?.remove();
    _overlayEntry = null;
  }

  @override
  Widget build(BuildContext context) {
    return CompositedTransformTarget(
      link: _layerLink,
      child: TextFormField(
        controller: widget.controller,
        focusNode: _focusNode,
        onChanged: _onTextChanged,
        onFieldSubmitted: (_) {
          _hideOverlay();
          if (widget.onSubmitted != null) widget.onSubmitted!();
        },
        decoration: InputDecoration(
          labelText: widget.label,
          hintText: widget.hint,
          isDense: true,
          contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
          prefixIcon: Icon(widget.icon, color: widget.iconColor, size: 18),
          suffixIcon: _isLoading
              ? const SizedBox(
                  width: 14,
                  height: 14,
                  child: Center(
                    child: SizedBox(
                      width: 14,
                      height: 14,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    ),
                  ),
                )
              : (widget.controller.text.isNotEmpty
                  ? IconButton(
                      icon: const Icon(Icons.clear, size: 16),
                      onPressed: () {
                        _searchSeq++;
                        _debounce?.cancel();
                        widget.controller.clear();
                        setState(() {
                          _isLoading = false;
                          _localMatches = [];
                          _onlineMatches = [];
                          _suggestions = [];
                        });
                        _hideOverlay();
                        if (widget.onChanged != null) widget.onChanged!('');
                      },
                    )
                  : null),
          border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
        ),
      ),
    );
  }
}
