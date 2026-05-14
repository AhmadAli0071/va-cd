import 'package:flutter/material.dart';
import 'dart:io';
import 'package:permission_handler/permission_handler.dart';
import '../services/api_service.dart';
import '../services/forwarding_service.dart';

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  final ApiService _apiService = ApiService();
  final _formKey = GlobalKey<FormState>();
  final _businessNameController = TextEditingController();
  final _welcomeMessageController = TextEditingController();
  final _startTimeController = TextEditingController();
  final _endTimeController = TextEditingController();
  final _durationController = TextEditingController();
  String _timezone = 'America/New_York';
  bool _emailNotifications = true;
  bool _forwardingEnabled = false;
  String _ownerPhoneNumber = '';
  String _twilioPhoneNumber = '';
  bool _isToggling = false;
  String? _logoUrl;
  String? _plan;

  bool _isLoading = true;
  bool _isSaving = false;
  String? _error;

  final List<Map<String, String>> _timezones = [
    {'label': 'Eastern (ET)', 'value': 'America/New_York'},
    {'label': 'Central (CT)', 'value': 'America/Chicago'},
    {'label': 'Mountain (MT)', 'value': 'America/Denver'},
    {'label': 'Pacific (PT)', 'value': 'America/Los_Angeles'},
    {'label': 'London (GMT)', 'value': 'Europe/London'},
    {'label': 'Dubai (GST)', 'value': 'Asia/Dubai'},
    {'label': 'India (IST)', 'value': 'Asia/Kolkata'},
    {'label': 'Singapore (SGT)', 'value': 'Asia/Singapore'},
  ];

  @override
  void initState() {
    super.initState();
    _loadSettings();
  }

  @override
  void dispose() {
    _businessNameController.dispose();
    _welcomeMessageController.dispose();
    _startTimeController.dispose();
    _endTimeController.dispose();
    _durationController.dispose();
    super.dispose();
  }

  Future<void> _loadSettings() async {
    setState(() { _isLoading = true; _error = null; });
    try {
      final result = await _apiService.getSettings();
      if (mounted) {
        final settings = result['settings'] as Map<String, dynamic>? ?? {};
        final businessHours = settings['businessHours'] as Map<String, dynamic>?;
        setState(() {
          _businessNameController.text = result['companyName'] ?? '';
          _welcomeMessageController.text = settings['welcomeMessage'] ?? '';
          _startTimeController.text = businessHours?['start']?.toString() ?? '09:00';
          _endTimeController.text = businessHours?['end']?.toString() ?? '17:00';
          _durationController.text = (settings['appointmentDuration'] ?? 30).toString();
          _timezone = settings['timezone'] ?? 'America/New_York';
          _emailNotifications = settings['emailNotifications'] ?? true;
          _forwardingEnabled = result['forwardingEnabled'] ?? false;
          _ownerPhoneNumber = result['ownerPhoneNumber'] ?? '';
          _twilioPhoneNumber = result['twilioPhoneNumber'] ?? '';
          _logoUrl = result['logoUrl'];
          _plan = result['plan'] ?? 'free';
          _isLoading = false;
        });
      }
    } catch (e) {
      if (mounted) setState(() { _error = e.toString(); _isLoading = false; });
    }
  }

  Future<void> _toggleForwarding(bool value) async {
    setState(() => _isToggling = true);

    try {
      // 1. Update backend
      await _apiService.updateForwarding(
        forwardingEnabled: value,
        ownerPhoneNumber: _ownerPhoneNumber,
      );

      // 2. Auto-dial GSM code on Android
      if (Platform.isAndroid) {
        // Request CALL_PHONE permission if needed
        var status = await Permission.phone.status;
        if (!status.isGranted) {
          status = await Permission.phone.request();
        }

        if (status.isGranted) {
          final success = value
              ? await ForwardingService.androidAutoDial(_twilioPhoneNumber)
              : await ForwardingService.androidAutoDialDeactivate();
          if (!success && mounted) {
            ScaffoldMessenger.of(context).showSnackBar(SnackBar(
              content: const Text('Dial failed. Check if SIM is inserted.'),
              backgroundColor: const Color(0xFFF59E0B),
              behavior: SnackBarBehavior.floating,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
              margin: const EdgeInsets.all(20),
            ));
          }
        } else if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(
            content: const Text('CALL_PHONE permission required for auto-dial.'),
            backgroundColor: const Color(0xFFF59E0B),
            behavior: SnackBarBehavior.floating,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
            margin: const EdgeInsets.all(20),
          ));
        }
      } else {
        if (value) {
          await ForwardingService.iosDialerOpen(_twilioPhoneNumber);
        } else {
          await ForwardingService.iosDialerDeactivate();
        }
      }

      if (mounted) setState(() => _forwardingEnabled = value);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Failed: $e'),
          backgroundColor: const Color(0xFFEF4444),
          behavior: SnackBarBehavior.floating,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          margin: const EdgeInsets.all(20),
        ));
      }
    } finally {
      if (mounted) setState(() => _isToggling = false);
    }
  }

  Future<void> _saveSettings() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _isSaving = true);
    try {
      await _apiService.updateSettings({
        'businessName': _businessNameController.text.trim(),
        'welcomeMessage': _welcomeMessageController.text.trim(),
        'businessHours': {'start': _startTimeController.text.trim(), 'end': _endTimeController.text.trim()},
        'appointmentDuration': int.tryParse(_durationController.text) ?? 30,
        'timezone': _timezone,
        'emailNotifications': _emailNotifications,
      });
      if (mounted) {
        setState(() => _isSaving = false);
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: const Text('Settings saved!'),
          backgroundColor: const Color(0xFF10B981),
          behavior: SnackBarBehavior.floating,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          margin: const EdgeInsets.all(20),
        ));
      }
    } catch (e) {
      if (mounted) {
        setState(() => _isSaving = false);
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Failed: $e'),
          backgroundColor: const Color(0xFFEF4444),
          behavior: SnackBarBehavior.floating,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          margin: const EdgeInsets.all(20),
        ));
      }
    }
  }

  Future<void> _selectTime(TextEditingController controller, String title) async {
    final time = await showTimePicker(context: context, initialTime: TimeOfDay.now(), helpText: title);
    if (time != null) {
      controller.text = '${time.hour.toString().padLeft(2, '0')}:${time.minute.toString().padLeft(2, '0')}';
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Color(0xFFF5F3FF), Color(0xFFFAFAFA)], stops: [0.0, 0.3]),
        ),
        child: SafeArea(
          child: _isLoading
              ? const Center(child: CircularProgressIndicator(color: Color(0xFF7C3AED)))
              : _error != null
                  ? Center(child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                      Text('Error: $_error'), const SizedBox(height: 12),
                      ElevatedButton(onPressed: _loadSettings, child: const Text('Retry')),
                    ]))
                  : Form(
                      key: _formKey,
                      child: Stack(
                        children: [
                          ListView(padding: const EdgeInsets.fromLTRB(20, 8, 20, 100), children: [
                             // --- Business Profile ---
                             Container(
                               padding: const EdgeInsets.all(24),
                               margin: const EdgeInsets.only(bottom: 16),
                               decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(24), boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.04), blurRadius: 20)]),
                               child: Column(
                                 children: [
                                   Row(
                                     children: [
                                       Container(
                                         width: 72, height: 72,
                                         decoration: BoxDecoration(
                                           gradient: const LinearGradient(colors: [Color(0xFF7C3AED), Color(0xFFA78BFA)]),
                                           borderRadius: BorderRadius.circular(20),
                                         ),
                                         child: const Icon(Icons.business_rounded, size: 36, color: Colors.white),
                                       ),
                                       const SizedBox(width: 16),
                                       Expanded(
                                         child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                           const Text('Business Profile', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: Color(0xFF1E1B4B))),
                                           const SizedBox(height: 4),
                                           Text('Add your business details for AI agent', style: TextStyle(fontSize: 13, color: const Color(0xFF6B7280).withOpacity(0.7))),
                                         ]),
                                       ),
                                     ],
                                   ),
                                   const SizedBox(height: 16),
                                   SizedBox(
                                     width: double.infinity,
                                     height: 48,
                                     child: ElevatedButton.icon(
                                       onPressed: () => Navigator.pushNamed(context, '/business-profile'),
                                       icon: const Icon(Icons.edit_note_rounded, size: 20),
                                       label: const Text('Edit Business Details', style: TextStyle(fontWeight: FontWeight.w600)),
                                       style: ElevatedButton.styleFrom(
                                         backgroundColor: const Color(0xFFF5F3FF),
                                         foregroundColor: const Color(0xFF7C3AED),
                                         shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                                       ),
                                     ),
                                   ),
                                 ],
                               ),
                             ),

                             // --- AI Assistant ---
                             Container(
                               padding: const EdgeInsets.all(24),
                               margin: const EdgeInsets.only(bottom: 16),
                               decoration: BoxDecoration(
                                 gradient: _forwardingEnabled
                                     ? const LinearGradient(colors: [Color(0xFF065F46), Color(0xFF047857)])
                                     : const LinearGradient(colors: [Color(0xFF1E1B4B), Color(0xFF312E81)]),
                                 borderRadius: BorderRadius.circular(24),
                                 boxShadow: [BoxShadow(color: const Color(0xFF1E1B4B).withOpacity(0.2), blurRadius: 20)],
                               ),
                               child: Column(
                                 crossAxisAlignment: CrossAxisAlignment.start,
                                 children: [
                                   Row(
                                     children: [
                                       Container(
                                         width: 44, height: 44,
                                         decoration: BoxDecoration(
                                           color: _forwardingEnabled ? const Color(0xFF34D399).withOpacity(0.2) : const Color(0xFFEF4444).withOpacity(0.2),
                                           borderRadius: BorderRadius.circular(14),
                                         ),
                                         child: Icon(
                                           _forwardingEnabled ? Icons.smart_toy_rounded : Icons.smart_toy_outlined,
                                           color: _forwardingEnabled ? const Color(0xFF34D399) : Colors.white54,
                                           size: 24,
                                         ),
                                       ),
                                       const SizedBox(width: 14),
                                       Expanded(
                                         child: Column(
                                           crossAxisAlignment: CrossAxisAlignment.start,
                                           children: [
                                             const Text('AI Assistant', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: Colors.white)),
                                             const SizedBox(height: 2),
                                             Text(
                                               _forwardingEnabled ? 'Calls forwarded to AI Agent' : 'Calls ring your phone directly',
                                               style: TextStyle(fontSize: 12, color: Colors.white.withOpacity(0.7)),
                                             ),
                                           ],
                                         ),
                                       ),
                                       _isToggling
                                           ? const SizedBox(width: 24, height: 24, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                                           : Switch(
                                               value: _forwardingEnabled,
                                               onChanged: (v) => _toggleForwarding(v),
                                               activeColor: const Color(0xFF34D399),
                                               activeTrackColor: const Color(0xFF34D399).withOpacity(0.3),
                                               inactiveTrackColor: const Color(0xFF6B7280).withOpacity(0.3),
                                             ),
                                     ],
                                   ),
                                   if (_forwardingEnabled && _twilioPhoneNumber.isNotEmpty) ...[
                                     const SizedBox(height: 12),
                                     Container(
                                       padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                                       decoration: BoxDecoration(
                                         color: Colors.white.withOpacity(0.1),
                                         borderRadius: BorderRadius.circular(12),
                                       ),
                                       child: Row(
                                         children: [
                                           const Icon(Icons.phone_forwarded_rounded, size: 16, color: Color(0xFF34D399)),
                                           const SizedBox(width: 8),
                                           Expanded(
                                             child: Text(
                                               'Forwarding to $_twilioPhoneNumber',
                                               style: const TextStyle(color: Colors.white70, fontSize: 12),
                                             ),
                                           ),
                                         ],
                                       ),
                                     ),
                                   ],
                                   if (_forwardingEnabled) ...[
                                     const SizedBox(height: 12),
                                     TextFormField(
                                       initialValue: _ownerPhoneNumber,
                                       decoration: InputDecoration(
                                         labelText: 'Your Phone Number',
                                         hintText: '+923001234567',
                                         prefixIcon: const Icon(Icons.phone_android_rounded, color: Colors.white54, size: 20),
                                         filled: true,
                                         fillColor: Colors.white.withOpacity(0.1),
                                         border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide.none),
                                         labelStyle: const TextStyle(color: Colors.white70, fontSize: 13),
                                         hintStyle: TextStyle(color: Colors.white.withOpacity(0.4), fontSize: 13),
                                       ),
                                       style: const TextStyle(color: Colors.white, fontSize: 14),
                                       keyboardType: TextInputType.phone,
                                       onChanged: (val) => _ownerPhoneNumber = val,
                                       onFieldSubmitted: (_) async {
                                         await _apiService.updateForwarding(
                                           forwardingEnabled: true,
                                           ownerPhoneNumber: _ownerPhoneNumber,
                                         );
                                       },
                                     ),
                                   ],
                                 ],
                               ),
                             ),

                             // --- Subscription ---
                            Container(
                              padding: const EdgeInsets.all(24),
                              margin: const EdgeInsets.only(bottom: 16),
                              decoration: BoxDecoration(
                                gradient: const LinearGradient(colors: [Color(0xFF1E1B4B), Color(0xFF312E81)]),
                                borderRadius: BorderRadius.circular(24),
                                boxShadow: [BoxShadow(color: const Color(0xFF1E1B4B).withOpacity(0.2), blurRadius: 20)],
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                                    const Text('Subscription', style: TextStyle(fontSize: 14, color: Color(0xFFA78BFA), fontWeight: FontWeight.w500)),
                                    Container(padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6), decoration: BoxDecoration(color: const Color(0xFF10B981).withOpacity(0.2), borderRadius: BorderRadius.circular(20)), child: Text((_plan ?? 'free').toUpperCase(), style: const TextStyle(color: Color(0xFF34D399), fontWeight: FontWeight.w700, fontSize: 12))),
                                  ]),
                                  const SizedBox(height: 12),
                                  const Text('Manage your plan', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w700, color: Colors.white)),
                                  const SizedBox(height: 6),
                                  Text('Upgrade to unlock premium features like analytics, custom greeting, and priority support.', style: TextStyle(fontSize: 13, color: Colors.white.withOpacity(0.7))),
                                  const SizedBox(height: 16),
                                  SizedBox(
                                    width: double.infinity,
                                    height: 48,
                                    child: ElevatedButton(
                                      onPressed: () {
                                        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
                                          content: const Text('Payment gateway integration coming soon!'),
                                          behavior: SnackBarBehavior.floating,
                                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                                          margin: const EdgeInsets.all(20),
                                        ));
                                      },
                                      style: ElevatedButton.styleFrom(backgroundColor: Colors.white, foregroundColor: const Color(0xFF7C3AED), shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14))),
                                      child: const Text('Upgrade Plan', style: TextStyle(fontWeight: FontWeight.w700)),
                                    ),
                                  ),
                                ],
                              ),
                            ),

                            // --- Greeting ---
                            Container(
                              padding: const EdgeInsets.all(24),
                              margin: const EdgeInsets.only(bottom: 16),
                              decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(24), boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.04), blurRadius: 20)]),
                              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                const Text('Greeting Message', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: Color(0xFF1E1B4B))),
                                const SizedBox(height: 4),
                                Text('This is what callers hear when they call your business.', style: TextStyle(fontSize: 13, color: const Color(0xFF6B7280).withOpacity(0.7))),
                                const SizedBox(height: 16),
                                _buildTF(_welcomeMessageController, 'Welcome Message', Icons.message_rounded, maxLines: 2),
                              ]),
                            ),

                            // --- Business Hours ---
                            Container(
                              padding: const EdgeInsets.all(24),
                              margin: const EdgeInsets.only(bottom: 16),
                              decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(24), boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.04), blurRadius: 20)]),
                              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                const Text('Business Hours', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: Color(0xFF1E1B4B))),
                                const SizedBox(height: 16),
                                Row(children: [
                                  Expanded(child: _buildTF(_startTimeController, 'Start Time', Icons.access_time_rounded, readOnly: true, onTap: () => _selectTime(_startTimeController, 'Start Time'))),
                                  const SizedBox(width: 12),
                                  Expanded(child: _buildTF(_endTimeController, 'End Time', Icons.access_time_rounded, readOnly: true, onTap: () => _selectTime(_endTimeController, 'End Time'))),
                                ]),
                              ]),
                            ),

                            // --- Scheduling ---
                            Container(
                              padding: const EdgeInsets.all(24),
                              margin: const EdgeInsets.only(bottom: 16),
                              decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(24), boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.04), blurRadius: 20)]),
                              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                const Text('Scheduling', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: Color(0xFF1E1B4B))),
                                const SizedBox(height: 16),
                                _buildTF(_durationController, 'Appointment Duration (min)', Icons.timer_rounded, keyboardType: TextInputType.number),
                                const SizedBox(height: 16),
                                DropdownButtonFormField<String>(
                                  value: _timezone,
                                  decoration: const InputDecoration(labelText: 'Timezone', prefixIcon: Icon(Icons.public_rounded, color: Color(0xFF9CA3AF))),
                                  items: _timezones.map((tz) => DropdownMenuItem(value: tz['value'], child: Text(tz['label'] ?? ''))).toList(),
                                  onChanged: (value) { if (value != null) setState(() => _timezone = value); },
                                ),
                              ]),
                            ),

                            // --- Notifications ---
                            Container(
                              padding: const EdgeInsets.all(24),
                              margin: const EdgeInsets.only(bottom: 16),
                              decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(24), boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.04), blurRadius: 20)]),
                              child: SwitchListTile(
                                title: const Text('Email Notifications', style: TextStyle(fontWeight: FontWeight.w600, color: Color(0xFF1E1B4B))),
                                subtitle: const Text('Receive email when appointment is booked', style: TextStyle(fontSize: 13)),
                                value: _emailNotifications,
                                onChanged: (value) => setState(() => _emailNotifications = value),
                                activeColor: const Color(0xFF7C3AED),
                                contentPadding: EdgeInsets.zero,
                              ),
                            ),
                          ]),
                          // Save button
                          Positioned(
                            bottom: 20, left: 20, right: 20,
                            child: SizedBox(
                              height: 56,
                              child: ElevatedButton(
                                onPressed: _isSaving ? null : _saveSettings,
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: const Color(0xFF7C3AED),
                                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                                  elevation: 8,
                                  shadowColor: const Color(0xFF7C3AED).withOpacity(0.4),
                                ),
                                child: AnimatedSwitcher(
                                  duration: const Duration(milliseconds: 200),
                                  child: _isSaving
                                      ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white))
                                      : const Text('Save Changes', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
        ),
      ),
    );
  }

  Widget _buildTF(TextEditingController controller, String label, IconData icon, {int maxLines = 1, bool readOnly = false, VoidCallback? onTap, TextInputType? keyboardType}) {
    return TextFormField(
      controller: controller, readOnly: readOnly, onTap: onTap, maxLines: maxLines, keyboardType: keyboardType,
      decoration: InputDecoration(labelText: label, prefixIcon: Icon(icon, color: const Color(0xFF9CA3AF))),
    );
  }
}
