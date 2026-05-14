import 'package:flutter/material.dart';
import '../services/api_service.dart';

class ForgotPasswordScreen extends StatefulWidget {
  const ForgotPasswordScreen({super.key});

  @override
  State<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends State<ForgotPasswordScreen> {
  final _emailController = TextEditingController();
  final _api = ApiService();
  bool _loading = false;
  bool _sent = false;
  String? _error;

  Future<void> _submit() async {
    final email = _emailController.text.trim();
    if (email.isEmpty || !email.contains('@')) {
      setState(() => _error = 'Please enter a valid email');
      return;
    }
    setState(() { _loading = true; _error = null; });
    try {
      final result = await _api.post('/api/auth/forgot-password', {'email': email});
      final debugToken = result['debugToken'] as String?;
      final debugEmail = result['debugEmail'] as String?;
      if (debugToken != null && mounted) {
        Navigator.pushReplacementNamed(context, '/reset-password', arguments: {
          'token': debugToken,
          'email': debugEmail ?? email,
        });
        return;
      }
      setState(() { _sent = true; _loading = false; });
    } catch (e) {
      setState(() { _error = 'Failed to send. Try again.'; _loading = false; });
    }
  }

  @override
  void dispose() { _emailController.dispose(); super.dispose(); }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Container(
        decoration: const BoxDecoration(gradient: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFFF5F3FF), Color(0xFFFDF2F8)])),
        child: SafeArea(
          child: Center(
            child: SingleChildScrollView(padding: const EdgeInsets.all(28), child: _sent ? _buildSent() : _buildForm()),
          ),
        ),
      ),
    );
  }

  Widget _buildForm() => Column(children: [
    Container(width: 80, height: 80, decoration: BoxDecoration(gradient: const LinearGradient(colors: [Color(0xFF7C3AED), Color(0xFFA78BFA)]), borderRadius: BorderRadius.circular(24)), child: const Icon(Icons.lock_reset_rounded, size: 36, color: Colors.white)),
    const SizedBox(height: 24),
    const Text('Forgot Password?', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w800, color: Color(0xFF1E1B4B))),
    const SizedBox(height: 8),
    Text('Enter your email and we\'ll send a reset link.', textAlign: TextAlign.center, style: TextStyle(fontSize: 14, color: Colors.grey[500])),
    const SizedBox(height: 32),
    if (_error != null) Container(padding: const EdgeInsets.all(12), margin: const EdgeInsets.only(bottom: 16), decoration: BoxDecoration(color: const Color(0xFFFEE2E2), borderRadius: BorderRadius.circular(12)), child: Text(_error!, style: const TextStyle(color: Color(0xFFDC2626), fontSize: 13))),
    TextFormField(controller: _emailController, keyboardType: TextInputType.emailAddress, decoration: const InputDecoration(labelText: 'Email', prefixIcon: Icon(Icons.email_outlined, color: Color(0xFF9CA3AF)))),
    const SizedBox(height: 24),
    SizedBox(width: double.infinity, height: 52, child: ElevatedButton(onPressed: _loading ? null : _submit, style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF7C3AED), foregroundColor: Colors.white, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14))), child: _loading ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white)) : const Text('Send Reset Link', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)))),
    const SizedBox(height: 16),
    TextButton(onPressed: () => Navigator.pop(context), child: const Text('Back to Login', style: TextStyle(color: Color(0xFF7C3AED)))),
  ]);

  Widget _buildSent() => Column(children: [
    Container(width: 80, height: 80, decoration: const BoxDecoration(shape: BoxShape.circle, gradient: LinearGradient(colors: [Color(0xFF10B981), Color(0xFF34D399)])), child: const Icon(Icons.check_rounded, color: Colors.white, size: 40)),
    const SizedBox(height: 24),
    const Text('Email Sent!', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w800, color: Color(0xFF1E1B4B))),
    const SizedBox(height: 8),
    Text('Check ${_emailController.text} for the reset link.', textAlign: TextAlign.center, style: TextStyle(fontSize: 14, color: Colors.grey[500])),
    const SizedBox(height: 24),
    TextButton(onPressed: () => Navigator.pop(context), child: const Text('Back to Login', style: TextStyle(color: Color(0xFF7C3AED)))),
  ]);
}
