import 'package:flutter/material.dart';
import '../services/api_service.dart';

class BusinessProfileScreen extends StatefulWidget {
  const BusinessProfileScreen({super.key});

  @override
  State<BusinessProfileScreen> createState() => _BusinessProfileScreenState();
}

class _BusinessProfileScreenState extends State<BusinessProfileScreen> {
  final ApiService _api = ApiService();
  final _form = GlobalKey<FormState>();
  bool _loading = true;
  bool _saving = false;
  Map<String, dynamic> _data = {};

  final _controllers = <String, TextEditingController>{};
  final _fields = <String, String>{};

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    for (final c in _controllers.values) { c.dispose(); }
    super.dispose();
  }

  TextEditingController _ctl(String key, [String? initial]) {
    if (!_controllers.containsKey(key)) {
      _controllers[key] = TextEditingController(text: initial ?? '');
    }
    return _controllers[key]!;
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final profile = await _api.getProfile();
      if (profile != null && mounted) {
        setState(() {
          _data = profile;
          for (final key in [
            'businessName', 'businessType', 'contactInfo', 'email', 'website',
            'location', 'workingHours', 'whatWeOffer', 'reviews',
            'verification', 'competitors', 'googleMaps', 'yelp', 'homeAdvisor',
          ]) {
            _ctl(key, (profile[key] ?? '').toString());
          }
        });
      }
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  Future<void> _save() async {
    setState(() => _saving = true);
    try {
      await _api.updateProfile({
        'businessName': _ctl('businessName').text.trim(),
        'businessType': _ctl('businessType').text.trim(),
        'contactInfo': _ctl('contactInfo').text.trim(),
        'email': _ctl('email').text.trim(),
        'website': _ctl('website').text.trim(),
        'location': _ctl('location').text.trim(),
        'workingHours': _ctl('workingHours').text.trim(),
        'whatWeOffer': _ctl('whatWeOffer').text.trim(),
        'reviews': _ctl('reviews').text.trim(),
        'verification': _ctl('verification').text.trim(),
        'competitors': _ctl('competitors').text.trim(),
        'googleMaps': _ctl('googleMaps').text.trim(),
        'yelp': _ctl('yelp').text.trim(),
        'homeAdvisor': _ctl('homeAdvisor').text.trim(),
        'services': _parseTags(_ctl('services').text),
        'serviceAreas': _parseTags(_ctl('serviceAreas').text),
        'targetKeywords': _parseTags(_ctl('targetKeywords').text),
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(_snack('Profile saved!', true));
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(_snack('Failed: $e', false));
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  List<String> _parseTags(String text) {
    return text.split(',').map((s) => s.trim()).where((s) => s.isNotEmpty).toList();
  }

  String _tags(List? list) {
    return (list ?? []).join(', ');
  }

  SnackBar _snack(String msg, bool ok) => SnackBar(
    content: Text(msg),
    backgroundColor: ok ? const Color(0xFF10B981) : const Color(0xFFEF4444),
    behavior: SnackBarBehavior.floating,
    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
    margin: const EdgeInsets.all(20),
  );

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Scaffold(body: Center(child: CircularProgressIndicator(color: Color(0xFF7C3AED))));
    }

    return Scaffold(
      backgroundColor: const Color(0xFFF5F3FF),
      body: SafeArea(
        child: Form(
          key: _form,
          child: Stack(
            children: [
              ListView(padding: const EdgeInsets.fromLTRB(20, 8, 20, 100), children: [
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 12),
                  child: Text('Business Profile', style: TextStyle(fontSize: 24, fontWeight: FontWeight.w800, color: Color(0xFF1E1B4B))),
                ),
                Text('This information helps the AI agent answer customer questions accurately.',
                  style: TextStyle(fontSize: 13, color: const Color(0xFF6B7280).withOpacity(0.7))),
                const SizedBox(height: 16),

                _section('Basic Info', Icons.business_rounded, [
                  _tf('businessName', 'Business Name'),
                  _tf('businessType', 'Category (e.g. Truck Repair)'),
                  _tf('contactInfo', 'Phone'),
                  _tf('email', 'Email', keyboard: TextInputType.emailAddress),
                  _tf('website', 'Website', keyboard: TextInputType.url),
                  _tf('location', 'Address', maxLines: 2),
                  _tf('serviceAreas', 'Service Areas (comma separated)'),
                ]),

                _section('Services', Icons.miscellaneous_services, [
                  _tf('services', 'Services (comma separated)', hint: 'Truck Repair, Towing, Oil Change'),
                  _tf('whatWeOffer', 'What We Offer', maxLines: 2, hint: 'GBP Optimization, 24/7 Support'),
                ]),

                _section('Target Keywords', Icons.key, [
                  _tf('targetKeywords', 'Keywords (comma separated)', hint: 'truck repair, towing, diesel mechanic, mobile repair'),
                ]),

                _section('Business Details', Icons.info_outline, [
                  _tf('workingHours', 'Business Hours'),
                  _tf('reviews', 'Reviews'),
                  _tf('verification', 'Verification Status'),
                  _tf('competitors', 'Competitors'),
                  _tf('googleMaps', 'Google Maps URL'),
                  _tf('yelp', 'Yelp URL'),
                  _tf('homeAdvisor', 'Home Advisor URL'),
                ]),
              ]),

              Positioned(
                bottom: 20, left: 20, right: 20,
                child: SizedBox(
                  height: 56,
                  child: ElevatedButton(
                    onPressed: _saving ? null : _save,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFF7C3AED),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                      elevation: 8,
                    ),
                    child: _saving
                        ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white))
                        : const Text('Save Profile', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _section(String title, IconData icon, List<Widget> children) {
    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(24), boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.04), blurRadius: 20)]),
      child: ExpansionTile(
        initiallyExpanded: true,
        leading: Container(
          width: 40, height: 40,
          decoration: BoxDecoration(
            gradient: const LinearGradient(colors: [Color(0xFF7C3AED), Color(0xFFA78BFA)]),
            borderRadius: BorderRadius.circular(12),
          ),
          child: Icon(icon, color: Colors.white, size: 20),
        ),
        title: Text(title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: Color(0xFF1E1B4B))),
        children: [Padding(padding: const EdgeInsets.fromLTRB(16, 0, 16, 16), child: Column(children: children))],
      ),
    );
  }

  Widget _tf(String key, String label, {int maxLines = 1, TextInputType? keyboard, String? hint}) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: TextFormField(
        controller: _ctl(key),
        maxLines: maxLines,
        keyboardType: keyboard,
        decoration: InputDecoration(
          labelText: label,
          hintText: hint,
          hintStyle: TextStyle(color: const Color(0xFF9CA3AF).withOpacity(0.6), fontSize: 13),
          border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
          contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        ),
      ),
    );
  }
}
