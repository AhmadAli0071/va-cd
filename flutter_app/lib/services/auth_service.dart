import 'package:flutter/material.dart';
import 'api_service.dart';

class AuthService extends ChangeNotifier {
  final ApiService _apiService = ApiService();

  bool _isLoading = false;
  bool _isLoggedIn = false;
  String? _userName;
  String? _userEmail;
  String? _tenantId;
  String? _role;
  String? _error;

  bool get isLoading => _isLoading;
  bool get isLoggedIn => _isLoggedIn;
  String? get userName => _userName;
  String? get userEmail => _userEmail;
  String? get tenantId => _tenantId;
  String? get role => _role;
  String? get error => _error;

  Future<void> autoLogin() async {
    _isLoading = true;
    notifyListeners();
    try {
      final token = await _apiService.token;
      if (token != null && token.isNotEmpty) {
        await checkAuthStatus();
      }
    } catch (e) {
      print('Auto-login check failed: $e');
    }
    _isLoading = false;
    notifyListeners();
  }

  Future<void> checkAuthStatus() async {
    final token = await _apiService.token;
    if (token != null) {
      try {
        final result = await _apiService.getCurrentUser();
        final user = result['user'] as Map<String, dynamic>;
        _userName = user['name'];
        _userEmail = user['email'];
        _tenantId = user['tenantId'];
        _role = user['role'];
        _isLoggedIn = true;
        notifyListeners();
      } catch (e) {
        await _apiService.clearToken();
        _isLoggedIn = false;
        notifyListeners();
      }
    }
  }

  Future<bool> register(String name, String email, String password, String companyName) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      await _apiService.register(name, email, password, companyName);
      await _apiService.clearToken();
      _isLoading = false;
      _isLoggedIn = false;
      notifyListeners();
      return true;
    } on ApiException catch (e) {
      _error = e.message;
      _isLoading = false;
      notifyListeners();
      return false;
    } catch (e) {
      _error = 'Error: ${e.toString()}';
      _isLoading = false;
      notifyListeners();
      return false;
    }
  }

  Future<bool> login(String email, String password) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      final result = await _apiService.login(email, password);
      final user = result['user'] as Map<String, dynamic>;
      _userName = user['name'];
      _userEmail = user['email'];
      _tenantId = user['tenantId'];
      _role = user['role'];
      _isLoggedIn = true;
      _isLoading = false;
      notifyListeners();
      return true;
    } on ApiException catch (e) {
      _error = e.message;
      _isLoading = false;
      notifyListeners();
      return false;
    } catch (e) {
      _error = 'Error: ${e.toString()}';
      _isLoading = false;
      notifyListeners();
      return false;
    }
  }

  Future<void> logout() async {
    await _apiService.clearToken();
    _isLoggedIn = false;
    _userName = null;
    _userEmail = null;
    _tenantId = null;
    _role = null;
    _error = null;
    notifyListeners();
  }

  void clearError() {
    _error = null;
    notifyListeners();
  }
}
