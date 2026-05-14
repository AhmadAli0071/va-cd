import 'package:flutter/material.dart';
import '../services/api_service.dart';

class ResetPasswordScreen extends StatefulWidget {
  const ResetPasswordScreen({super.key});

  @override
  State<ResetPasswordScreen> createState() => _ResetPasswordScreenState();
}

class _ResetPasswordScreenState extends State<ResetPasswordScreen> {
  final _passwordController = TextEditingController();
  final _confirmController = TextEditingController();
  final _api = ApiService();
  bool _loading = false;
  bool _done = false;
  String? _error;
  String? _token;
  String? _email;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final args = ModalRoute.of(context)?.settings.arguments;
      if (args is Map && mounted) {
        _token = args['token'] as String?;
        _email = args['email'] as String?;
        setState(() {});
      }
    });
  }

  Future<void> _submit() async {
    if (_passwordController.text.length < 6) {
      setState(() => _error = 'Minimum 6 characters');
      return;
    }
    if (_passwordController.text != _confirmController.text) {
      setState(() => _error = 'Passwords do not match');
      return;
    }
    setState(() { _loading = true; _error = null; });
    try {
      await _api.post('/api/auth/reset-password', {
        'email': _email,
        'token': _token,
        'newPassword': _passwordController.text,
      });
      setState(() { _done = true; _loading = false; });
    } catch (e) {
      setState(() { _error = 'Invalid or expired link.'; _loading = false; });
    }
  }

  @override
  void dispose() { _passwordController.dispose(); _confirmController.dispose(); super.dispose(); }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Container(
        decoration: const BoxDecoration(gradient: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFFF5F3FF), Color(0xFFFDF2F8)])),
        child: SafeArea(
          child: Center(
            child: SingleChildScrollView(padding: const EdgeInsets.all(28), child: _done ? _buildDone() : _buildForm()),
          ),
        ),
      ),
    );
  }

  Widget _buildForm() => Column(children: [
    Container(width: 80, height: 80, decoration: BoxDecoration(gradient: const LinearGradient(colors: [Color(0xFF7C3AED), Color(0xFFA78BFA)]), borderRadius: BorderRadius.circular(24)), child: const Icon(Icons.lock_rounded, size: 36, color: Colors.white)),
    const SizedBox(height: 24),
    const Text('Reset Password', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w800, color: Color(0xFF1E1B4B))),
    const SizedBox(height: 8),
    Text('Enter your new password.', style: TextStyle(fontSize: 14, color: Colors.grey[500])),
    const SizedBox(height: 32),
    if (_error != null) Container(padding: const EdgeInsets.all(12), margin: const EdgeInsets.only(bottom: 16), decoration: BoxDecoration(color: const Color(0xFFFEE2E2), borderRadius: BorderRadius.circular(12)), child: Text(_error!, style: const TextStyle(color: Color(0xFFDC2626), fontSize: 13))),
    TextFormField(controller: _passwordController, obscureText: true, decoration: const InputDecoration(labelText: 'New Password', prefixIcon: Icon(Icons.lock_outlined, color: Color(0xFF9CA3AF)))),
    const SizedBox(height: 16),
    TextFormField(controller: _confirmController, obscureText: true, decoration: const InputDecoration(labelText: 'Confirm Password', prefixIcon: Icon(Icons.lock_outlined, color: Color(0xFF9CA3AF)))),
    const SizedBox(height: 24),
    SizedBox(width: double.infinity, height: 52, child: ElevatedButton(onPressed: _loading ? null : _submit, style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF7C3AED), foregroundColor: Colors.white, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14))), child: _loading ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white)) : const Text('Reset Password', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)))),
  ]);

  Widget _buildDone() => Column(children: [
    Container(width: 80, height: 80, decoration: const BoxDecoration(shape: BoxShape.circle, gradient: LinearGradient(colors: [Color(0xFF10B981), Color(0xFF34D399)])), child: const Icon(Icons.check_rounded, color: Colors.white, size: 40)),
    const SizedBox(height: 24),
    const Text('Password Reset!', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w800, color: Color(0xFF1E1B4B))),
    const SizedBox(height: 8),
    const Text('Your password has been changed successfully.', textAlign: TextAlign.center, style: TextStyle(fontSize: 14, color: Color(0xFF6B7280))),
    const SizedBox(height: 24),
    SizedBox(width: double.infinity, height: 52, child: ElevatedButton(onPressed: () => Navigator.pushNamedAndRemoveUntil(context, '/login', (_) => false), style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF7C3AED), foregroundColor: Colors.white, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14))), child: const Text('Go to Login', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)))),
  ]);
}
