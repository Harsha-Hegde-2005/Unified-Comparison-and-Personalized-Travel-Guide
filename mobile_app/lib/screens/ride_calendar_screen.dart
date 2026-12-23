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
  final _noteCtrl = TextEditingController();
  final _fromCtrl = TextEditingController();
  final _toCtrl = TextEditingController();
  String _selectedDate = DateFormat('yyyy-MM-dd').format(DateTime.now().add(const Duration(days: 1)));
  String _selectedTime = '09:00';
  final String _selectedMode = 'bmtc';

  @override
  void initState() {
    super.initState();
    _loadCalendar();
  }

  @override
  void dispose() {
    _noteCtrl.dispose();
    _fromCtrl.dispose();
    _toCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadCalendar() async {
    setState(() => _loading = true);
    final res = await ApiService.fetchCalendar();
    if (!mounted) return;
    setState(() {
      _loading = false;
      _completed = (res?['completed_journeys'] as List<dynamic>?) ?? [];
      _reminders = (res?['reminders'] as List<dynamic>?) ?? [];
    });
  }

  Future<void> _addReminder() async {
    final note = _noteCtrl.text.trim();
    if (note.isEmpty) return;
    final res = await ApiService.addCalendarReminder(
      rideDate: _selectedDate,
      rideTime: _selectedTime,
      fromStop: _fromCtrl.text.trim(),
      toStop: _toCtrl.text.trim(),
      mode: _selectedMode,
      note: note,
    );
    if (res != null && mounted) {
      _noteCtrl.clear();
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Ride reminder saved to Calendar ✓')),
      );
      _loadCalendar();
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = AppTheme.getCard(isDark);
    final textColor = AppTheme.getText(isDark);
    final mutedColor = AppTheme.getMuted(isDark);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Ride Calendar & Reminders', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 17)),
        actions: [
          IconButton(icon: const Icon(Icons.refresh_rounded), onPressed: _loadCalendar),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                // Add Future Ride Reminder Card
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: cardBg,
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(color: AppTheme.getBorder(isDark)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('SCHEDULE FUTURE RIDE NOTE', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, letterSpacing: 0.7)),
                      const SizedBox(height: 10),
                      Row(
                        children: [
                          Expanded(
                            child: OutlinedButton.icon(
                              icon: const Icon(Icons.calendar_today_rounded, size: 15),
                              label: Text(_selectedDate, style: const TextStyle(fontSize: 12)),
                              onPressed: () async {
                                final picked = await showDatePicker(
                                  context: context,
                                  initialDate: DateTime.tryParse(_selectedDate) ?? DateTime.now(),
                                  firstDate: DateTime.now(),
                                  lastDate: DateTime.now().add(const Duration(days: 365)),
                                );
                                if (picked != null && mounted) {
                                  setState(() => _selectedDate = DateFormat('yyyy-MM-dd').format(picked));
                                }
                              },
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: OutlinedButton.icon(
                              icon: const Icon(Icons.access_time_rounded, size: 15),
                              label: Text(_selectedTime, style: const TextStyle(fontSize: 12)),
                              onPressed: () async {
                                final picked = await showTimePicker(context: context, initialTime: const TimeOfDay(hour: 9, minute: 0));
                                if (picked != null && mounted) {
                                  setState(() => _selectedTime = '${picked.hour.toString().padLeft(2, '0')}:${picked.minute.toString().padLeft(2, '0')}');
                                }
                              },
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      TextField(
                        controller: _noteCtrl,
                        decoration: InputDecoration(
                          labelText: 'Reminder note (e.g. Morning Metro to Whitefield)',
                          isDense: true,
                          border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                        ),
                      ),
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          Expanded(
                            child: TextField(
                              controller: _fromCtrl,
                              decoration: InputDecoration(
                                labelText: 'From (optional)',
                                isDense: true,
                                border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: TextField(
                              controller: _toCtrl,
                              decoration: InputDecoration(
                                labelText: 'To (optional)',
                                isDense: true,
                                border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      SizedBox(
                        width: double.infinity,
                        child: ElevatedButton.icon(
                          onPressed: _addReminder,
                          style: ElevatedButton.styleFrom(
                            backgroundColor: const Color(0xFF7C3AED),
                            foregroundColor: Colors.white,
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                            padding: const EdgeInsets.symmetric(vertical: 12),
                          ),
                          icon: const Icon(Icons.notifications_active_rounded, size: 17),
                          label: const Text('Save Reminder', style: TextStyle(fontWeight: FontWeight.w800)),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 18),

                // Scheduled Reminders Section
                Text('UPCOMING REMINDERS (${_reminders.length})', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: mutedColor)),
                const SizedBox(height: 8),
                if (_reminders.isEmpty)
                  Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(color: cardBg, borderRadius: BorderRadius.circular(14), border: Border.all(color: AppTheme.getBorder(isDark))),
                    child: Text('No future ride reminders scheduled yet.', style: TextStyle(color: mutedColor, fontSize: 12.5)),
                  )
                else
                  ..._reminders.map((r) {
                    final m = r as Map<String, dynamic>;
                    return Container(
                      margin: const EdgeInsets.only(bottom: 8),
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(color: cardBg, borderRadius: BorderRadius.circular(14), border: Border.all(color: const Color(0xFFF59E0B).withValues(alpha: 0.4))),
                      child: Row(
                        children: [
                          const Icon(Icons.event_note_rounded, color: Color(0xFFF59E0B)),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text('${m['ride_date']} · ${m['ride_time'] ?? ''}', style: const TextStyle(color: Color(0xFFF59E0B), fontSize: 11, fontWeight: FontWeight.w800)),
                                Text(m['note']?.toString() ?? '', style: TextStyle(color: textColor, fontWeight: FontWeight.w800, fontSize: 13.5)),
                                if ((m['from_stop'] ?? '').toString().isNotEmpty && (m['to_stop'] ?? '').toString().isNotEmpty)
                                  Text('${m['from_stop']} → ${m['to_stop']}', style: TextStyle(color: mutedColor, fontSize: 11.5)),
                              ],
                            ),
                          ),
                          IconButton(
                            icon: const Icon(Icons.delete_outline, color: Colors.redAccent, size: 18),
                            onPressed: () async {
                              final ok = await ApiService.deleteCalendarReminder(m['id'] as int);
                              if (ok) _loadCalendar();
                            },
                          ),
                        ],
                      ),
                    );
                  }),
                const SizedBox(height: 18),

                // GPS-Completed Rides Section
                Text('GPS-VERIFIED COMPLETED RIDES (${_completed.length})', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: mutedColor)),
                const SizedBox(height: 8),
                if (_completed.isEmpty)
                  Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(color: cardBg, borderRadius: BorderRadius.circular(14), border: Border.all(color: AppTheme.getBorder(isDark))),
                    child: Text('Only real GPS-verified source-to-destination rides appear here (searches are excluded).', style: TextStyle(color: mutedColor, fontSize: 12.5)),
                  )
                else
                  ..._completed.map((j) {
                    final m = j as Map<String, dynamic>;
                    return Container(
                      margin: const EdgeInsets.only(bottom: 8),
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(color: cardBg, borderRadius: BorderRadius.circular(14), border: Border.all(color: const Color(0xFF10B981).withValues(alpha: 0.4))),
                      child: Row(
                        children: [
                          const Icon(Icons.verified_rounded, color: Color(0xFF10B981)),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text('${m['from_stop']} → ${m['to_stop']}', style: TextStyle(color: textColor, fontWeight: FontWeight.w800, fontSize: 13.5)),
                                Text('${AppTheme.getModeLabel((m['mode'] ?? 'bmtc').toString())} · ${m['date'] ?? ''}', style: TextStyle(color: mutedColor, fontSize: 11.5)),
                              ],
                            ),
                          ),
                          Text('₹${m['cost'] ?? 0}', style: const TextStyle(color: Color(0xFF10B981), fontWeight: FontWeight.w900, fontSize: 14)),
                        ],
                      ),
                    );
                  }),
              ],
            ),
    );
  }
}
