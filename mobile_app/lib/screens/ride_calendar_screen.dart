import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../services/api_service.dart';
import '../theme.dart';

class RideCalendarScreen extends StatefulWidget {
  final ValueChanged<Map<String, String>>? onPlanRoute;

  const RideCalendarScreen({super.key, this.onPlanRoute});

  @override
  State<RideCalendarScreen> createState() => _RideCalendarScreenState();
}

class _RideCalendarScreenState extends State<RideCalendarScreen> {
  bool _loading = true;
  List<dynamic> _completed = [];
  List<dynamic> _reminders = [];

  late DateTime _viewMonth;
  late String _selectedDate; // yyyy-MM-dd
  int _agendaTab = 0; // 0 = Day View, 1 = Upcoming Reminders, 2 = GPS History

  static const _weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  @override
  void initState() {
    super.initState();
    final now = DateTime.now();
    _viewMonth = DateTime(now.year, now.month, 1);
    _selectedDate = DateFormat('yyyy-MM-dd').format(now);
    _loadCalendar();
  }

  Future<void> _loadCalendar() async {
    setState(() => _loading = true);
    final res = await ApiService.fetchCalendar();
    if (!mounted) return;
    setState(() {
      _loading = false;
      _completed = (res?['completed_journeys'] as List<dynamic>?) ?? (res?['journeys'] as List<dynamic>?) ?? [];
      _reminders = (res?['reminders'] as List<dynamic>?) ?? [];
    });
  }

  void _shiftMonth(int delta) {
    setState(() {
      _viewMonth = DateTime(_viewMonth.year, _viewMonth.month + delta, 1);
    });
  }

  Map<String, List<Map<String, dynamic>>> _groupByDate(List<dynamic> items, String keyName, [String? altKey]) {
    final map = <String, List<Map<String, dynamic>>>{};
    for (final raw in items) {
      if (raw is! Map) continue;
      final m = Map<String, dynamic>.from(raw);
      final k = (m[keyName] ?? (altKey != null ? m[altKey] : null) ?? '').toString();
      if (k.isEmpty) continue;
      map.putIfAbsent(k, () => []).add(m);
    }
    return map;
  }

  void _openAddReminderSheet() {
    final noteCtrl = TextEditingController();
    final fromCtrl = TextEditingController();
    final toCtrl = TextEditingController();
    String rideTime = '09:00';
    String mode = 'bmtc';
    bool saving = false;

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) {
        return StatefulBuilder(
          builder: (ctx, setModalState) {
            final isDark = Theme.of(ctx).brightness == Brightness.dark;
            return Container(
              decoration: BoxDecoration(
                color: isDark ? const Color(0xFF101322) : Colors.white,
                borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
              ),
              padding: EdgeInsets.fromLTRB(18, 14, 18, MediaQuery.of(ctx).viewInsets.bottom + 20),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Center(child: Container(width: 40, height: 4, decoration: BoxDecoration(color: Colors.grey.shade500, borderRadius: BorderRadius.circular(2)))),
                  const SizedBox(height: 12),
                  Text('Schedule Ride on $_selectedDate', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: AppTheme.getText(isDark))),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton.icon(
                          icon: const Icon(Icons.access_time_rounded, size: 15),
                          label: Text(rideTime),
                          onPressed: () async {
                            final t = await showTimePicker(context: ctx, initialTime: const TimeOfDay(hour: 9, minute: 0));
                            if (t != null) {
                              setModalState(() => rideTime = '${t.hour.toString().padLeft(2, '0')}:${t.minute.toString().padLeft(2, '0')}');
                            }
                          },
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: DropdownButtonFormField<String>(
                          initialValue: mode,
                          isDense: true,
                          decoration: InputDecoration(
                            labelText: 'Mode',
                            border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                            contentPadding: const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
                          ),
                          items: const [
                            DropdownMenuItem(value: 'bmtc', child: Text('BMTC Bus', style: TextStyle(fontSize: 12))),
                            DropdownMenuItem(value: 'metro', child: Text('Namma Metro', style: TextStyle(fontSize: 12))),
                            DropdownMenuItem(value: 'cab', child: Text('Cab / Auto', style: TextStyle(fontSize: 12))),
                            DropdownMenuItem(value: 'multimodal', child: Text('Multi-Modal', style: TextStyle(fontSize: 12))),
                          ],
                          onChanged: (v) {
                            if (v != null) setModalState(() => mode = v);
                          },
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: noteCtrl,
                    autofocus: true,
                    decoration: InputDecoration(
                      labelText: 'Reminder note (e.g. Metro to Indiranagar)',
                      isDense: true,
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: fromCtrl,
                          decoration: InputDecoration(
                            labelText: 'From (optional)',
                            isDense: true,
                            border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: TextField(
                          controller: toCtrl,
                          decoration: InputDecoration(
                            labelText: 'To (optional)',
                            isDense: true,
                            border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  ElevatedButton.icon(
                    onPressed: saving
                        ? null
                        : () async {
                            final note = noteCtrl.text.trim();
                            if (note.isEmpty) return;
                            setModalState(() => saving = true);
                            final res = await ApiService.addCalendarReminder(
                              rideDate: _selectedDate,
                              rideTime: rideTime,
                              fromStop: fromCtrl.text.trim(),
                              toStop: toCtrl.text.trim(),
                              mode: mode,
                              note: note,
                            );
                            if (ctx.mounted) Navigator.pop(ctx);
                            if (res != null && mounted) {
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(content: Text('Reminder saved for $_selectedDate ✓')),
                              );
                              _loadCalendar();
                            }
                          },
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFF7C3AED),
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 13),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                    icon: const Icon(Icons.notifications_active_rounded, size: 17),
                    label: Text(saving ? 'Saving...' : 'Save Reminder', style: const TextStyle(fontWeight: FontWeight.w800)),
                  ),
                ],
              ),
            );
          },
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = AppTheme.getCard(isDark);
    final textColor = AppTheme.getText(isDark);
    final mutedColor = AppTheme.getMuted(isDark);
    final borderCol = AppTheme.getBorder(isDark);

    final remindersByDate = _groupByDate(_reminders, 'ride_date');
    final completedByDate = _groupByDate(_completed, 'iso_date', 'date');
    final todayIso = DateFormat('yyyy-MM-dd').format(DateTime.now());

    final firstDay = DateTime(_viewMonth.year, _viewMonth.month, 1);
    final startOffset = firstDay.weekday % 7; // Sun=0 .. Sat=6
    final daysInMonth = DateTime(_viewMonth.year, _viewMonth.month + 1, 0).day;
    final totalCells = ((startOffset + daysInMonth + 6) ~/ 7) * 7;

    final dayReminders = remindersByDate[_selectedDate] ?? [];
    final dayCompleted = completedByDate[_selectedDate] ?? [];

    return Scaffold(
      appBar: AppBar(
        title: const Text('Ride Calendar', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 17)),
        actions: [
          TextButton.icon(
            onPressed: _openAddReminderSheet,
            icon: const Icon(Icons.add_alert_rounded, size: 16, color: Color(0xFFA855F7)),
            label: const Text('+ Add', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 12, color: Color(0xFFA855F7))),
          ),
          IconButton(icon: const Icon(Icons.refresh_rounded), onPressed: _loadCalendar),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : Column(
              children: [
                // 1. REAL INTERACTIVE MONTHLY CALENDAR UI RIGHT ON TOP
                Container(
                  margin: const EdgeInsets.fromLTRB(12, 8, 12, 8),
                  padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
                  decoration: BoxDecoration(
                    color: cardBg,
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(color: const Color(0xFFA855F7).withValues(alpha: 0.3)),
                  ),
                  child: Column(
                    children: [
                      // Month switcher
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          IconButton(
                            onPressed: () => _shiftMonth(-1),
                            icon: const Icon(Icons.chevron_left_rounded),
                            visualDensity: VisualDensity.compact,
                          ),
                          Text(
                            DateFormat('MMMM yyyy').format(_viewMonth),
                            style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w900, color: textColor),
                          ),
                          IconButton(
                            onPressed: () => _shiftMonth(1),
                            icon: const Icon(Icons.chevron_right_rounded),
                            visualDensity: VisualDensity.compact,
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),

                      // Weekday Labels
                      Row(
                        children: _weekdays
                            .map((w) => Expanded(
                                  child: Text(
                                    w,
                                    textAlign: TextAlign.center,
                                    style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: mutedColor),
                                  ),
                                ))
                            .toList(),
                      ),
                      const SizedBox(height: 6),

                      // Day Cells Grid
                      GridView.builder(
                        shrinkWrap: true,
                        physics: const NeverScrollableScrollPhysics(),
                        itemCount: totalCells,
                        gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                          crossAxisCount: 7,
                          childAspectRatio: 1.15,
                          mainAxisSpacing: 4,
                          crossAxisSpacing: 4,
                        ),
                        itemBuilder: (_, idx) {
                          final dayNum = idx - startOffset + 1;
                          if (dayNum < 1 || dayNum > daysInMonth) {
                            return const SizedBox.shrink();
                          }
                          final dt = DateTime(_viewMonth.year, _viewMonth.month, dayNum);
                          final iso = DateFormat('yyyy-MM-dd').format(dt);
                          final isSelected = iso == _selectedDate;
                          final isToday = iso == todayIso;
                          final hasRem = remindersByDate.containsKey(iso);
                          final hasDone = completedByDate.containsKey(iso);

                          return InkWell(
                            onTap: () => setState(() {
                              _selectedDate = iso;
                              _agendaTab = 0;
                            }),
                            borderRadius: BorderRadius.circular(10),
                            child: AnimatedContainer(
                              duration: const Duration(milliseconds: 160),
                              decoration: BoxDecoration(
                                gradient: isSelected
                                    ? const LinearGradient(colors: [Color(0xFF7C3AED), Color(0xFFEC4899)])
                                    : null,
                                color: isSelected
                                    ? null
                                    : (isToday ? const Color(0xFF7C3AED).withValues(alpha: 0.14) : Colors.transparent),
                                borderRadius: BorderRadius.circular(10),
                                border: Border.all(
                                  color: isSelected
                                      ? Colors.transparent
                                      : (isToday ? const Color(0xFFA855F7) : borderCol.withValues(alpha: 0.5)),
                                ),
                              ),
                              child: Column(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  Text(
                                    '$dayNum',
                                    style: TextStyle(
                                      fontSize: 12,
                                      fontWeight: (isSelected || isToday) ? FontWeight.w900 : FontWeight.w600,
                                      color: isSelected ? Colors.white : textColor,
                                    ),
                                  ),
                                  if (hasRem || hasDone) ...[
                                    const SizedBox(height: 2),
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.center,
                                      children: [
                                        if (hasDone)
                                          Container(
                                            width: 5,
                                            height: 5,
                                            margin: const EdgeInsets.symmetric(horizontal: 1),
                                            decoration: const BoxDecoration(color: Color(0xFF10B981), shape: BoxShape.circle),
                                          ),
                                        if (hasRem)
                                          Container(
                                            width: 5,
                                            height: 5,
                                            margin: const EdgeInsets.symmetric(horizontal: 1),
                                            decoration: const BoxDecoration(color: Color(0xFFF59E0B), shape: BoxShape.circle),
                                          ),
                                      ],
                                    ),
                                  ],
                                ],
                              ),
                            ),
                          );
                        },
                      ),
                      const SizedBox(height: 6),

                      // Compact Legend Row
                      Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          _legendDot(const Color(0xFF10B981), 'GPS Ride', mutedColor),
                          const SizedBox(width: 14),
                          _legendDot(const Color(0xFFF59E0B), 'Reminder', mutedColor),
                          const SizedBox(width: 14),
                          _legendDot(const Color(0xFFA855F7), 'Selected', mutedColor),
                        ],
                      ),
                    ],
                  ),
                ),

                // 2. Selected Date Action Strip + Sub-Tabs
                Padding(
                  padding: const EdgeInsets.fromLTRB(12, 2, 12, 8),
                  child: Column(
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              'Agenda · $_selectedDate',
                              style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w900, color: textColor),
                            ),
                          ),
                          ElevatedButton.icon(
                            onPressed: _openAddReminderSheet,
                            style: ElevatedButton.styleFrom(
                              backgroundColor: const Color(0xFF7C3AED),
                              foregroundColor: Colors.white,
                              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                              minimumSize: const Size(0, 32),
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                            ),
                            icon: const Icon(Icons.add_rounded, size: 15),
                            label: const Text('Schedule Ride', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          _tabPill(0, 'Selected Day (${dayReminders.length + dayCompleted.length})', const Color(0xFFA855F7), cardBg, borderCol, textColor),
                          const SizedBox(width: 6),
                          _tabPill(1, 'Reminders (${_reminders.length})', const Color(0xFFF59E0B), cardBg, borderCol, textColor),
                          const SizedBox(width: 6),
                          _tabPill(2, 'GPS Rides (${_completed.length})', const Color(0xFF10B981), cardBg, borderCol, textColor),
                        ],
                      ),
                    ],
                  ),
                ),

                // 3. Expanded Agenda List (Fills bottom space cleanly!)
                Expanded(
                  child: _buildAgendaList(
                    dayReminders: dayReminders,
                    dayCompleted: dayCompleted,
                    cardBg: cardBg,
                    borderCol: borderCol,
                    textColor: textColor,
                    mutedColor: mutedColor,
                  ),
                ),
              ],
            ),
    );
  }

  Widget _buildAgendaList({
    required List<Map<String, dynamic>> dayReminders,
    required List<Map<String, dynamic>> dayCompleted,
    required Color cardBg,
    required Color borderCol,
    required Color textColor,
    required Color mutedColor,
  }) {
    final List<Widget> cards = [];
    if (_agendaTab == 0) {
      for (final m in dayReminders) {
        cards.add(_reminderCard(m, cardBg, textColor, mutedColor));
      }
      for (final m in dayCompleted) {
        cards.add(_completedCard(m, cardBg, textColor, mutedColor));
      }
    } else if (_agendaTab == 1) {
      for (final r in _reminders) {
        if (r is Map) cards.add(_reminderCard(Map<String, dynamic>.from(r), cardBg, textColor, mutedColor));
      }
    } else {
      for (final c in _completed) {
        if (c is Map) cards.add(_completedCard(Map<String, dynamic>.from(c), cardBg, textColor, mutedColor));
      }
    }

    if (cards.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(Icons.event_available_rounded, size: 36, color: mutedColor.withValues(alpha: 0.5)),
              const SizedBox(height: 8),
              Text(
                _agendaTab == 2
                    ? 'Only real GPS-verified completed rides appear here.'
                    : 'No rides scheduled for $_selectedDate yet.\nTap "+ Schedule Ride" to add a ride reminder.',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 12, color: mutedColor),
              ),
            ],
          ),
        ),
      );
    }

    return ListView(
      padding: const EdgeInsets.fromLTRB(12, 0, 12, 16),
      children: cards,
    );
  }

  Widget _reminderCard(Map<String, dynamic> m, Color cardBg, Color textColor, Color mutedColor) {
    final from = (m['from_stop'] ?? '').toString();
    final to = (m['to_stop'] ?? '').toString();
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(13),
      decoration: BoxDecoration(
        color: cardBg,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: const Color(0xFFF59E0B).withValues(alpha: 0.4)),
      ),
      child: Row(
        children: [
          const Icon(Icons.event_note_rounded, color: Color(0xFFF59E0B), size: 20),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('${m['ride_date']} · ${m['ride_time'] ?? ''}', style: const TextStyle(color: Color(0xFFF59E0B), fontSize: 10.5, fontWeight: FontWeight.w800)),
                Text(m['note']?.toString() ?? '', style: TextStyle(color: textColor, fontWeight: FontWeight.w800, fontSize: 13)),
                if (from.isNotEmpty && to.isNotEmpty)
                  Text('$from → $to', style: TextStyle(color: mutedColor, fontSize: 11)),
              ],
            ),
          ),
          if (from.isNotEmpty && to.isNotEmpty && widget.onPlanRoute != null)
            IconButton(
              icon: const Icon(Icons.directions_rounded, color: AppTheme.bmtcColor, size: 18),
              onPressed: () {
                Navigator.pop(context);
                widget.onPlanRoute!({'source': from, 'destination': to});
              },
            ),
          IconButton(
            icon: const Icon(Icons.delete_outline, color: Colors.redAccent, size: 18),
            onPressed: () async {
              final id = m['id'];
              if (id is int && await ApiService.deleteCalendarReminder(id)) _loadCalendar();
            },
          ),
        ],
      ),
    );
  }

  Widget _completedCard(Map<String, dynamic> m, Color cardBg, Color textColor, Color mutedColor) {
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(13),
      decoration: BoxDecoration(
        color: cardBg,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: const Color(0xFF10B981).withValues(alpha: 0.4)),
      ),
      child: Row(
        children: [
          const Icon(Icons.verified_rounded, color: Color(0xFF10B981), size: 20),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('${m['from_stop'] ?? m['from']} → ${m['to_stop'] ?? m['to']}', style: TextStyle(color: textColor, fontWeight: FontWeight.w800, fontSize: 13)),
                Text('${AppTheme.getModeLabel((m['mode'] ?? 'bmtc').toString())} · ${m['date'] ?? m['iso_date'] ?? ''}', style: TextStyle(color: mutedColor, fontSize: 11)),
              ],
            ),
          ),
          Text('₹${m['cost'] ?? 0}', style: const TextStyle(color: Color(0xFF10B981), fontWeight: FontWeight.w900, fontSize: 13.5)),
        ],
      ),
    );
  }

  Widget _tabPill(int idx, String label, Color accent, Color cardBg, Color borderCol, Color textColor) {
    final active = _agendaTab == idx;
    return Expanded(
      child: InkWell(
        onTap: () => setState(() => _agendaTab = idx),
        borderRadius: BorderRadius.circular(10),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 7, horizontal: 4),
          decoration: BoxDecoration(
            color: active ? accent.withValues(alpha: 0.16) : cardBg,
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: active ? accent : borderCol),
          ),
          child: Text(
            label,
            textAlign: TextAlign.center,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(fontSize: 10, fontWeight: active ? FontWeight.w900 : FontWeight.w600, color: active ? accent : textColor),
          ),
        ),
      ),
    );
  }

  Widget _legendDot(Color c, String label, Color mutedColor) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(width: 7, height: 7, decoration: BoxDecoration(color: c, shape: BoxShape.circle)),
        const SizedBox(width: 4),
        Text(label, style: TextStyle(fontSize: 10, color: mutedColor, fontWeight: FontWeight.w600)),
      ],
    );
  }
}
