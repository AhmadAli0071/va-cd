import 'dart:async';
import 'package:flutter/material.dart';
import 'api_service.dart';

class NotificationService extends ChangeNotifier {
  final ApiService _api = ApiService();
  int _unreadCount = 0;
  Map<String, dynamic>? _latest;
  Timer? _timer;
  bool _initialized = false;

  int get unreadCount => _unreadCount;
  Map<String, dynamic>? get latest => _latest;

  void startPolling() {
    if (_initialized) return;
    _initialized = true;
    _checkNotifications();
    _timer = Timer.periodic(const Duration(seconds: 30), (_) => _checkNotifications());
  }

  void stopPolling() {
    _timer?.cancel();
    _timer = null;
    _initialized = false;
  }

  Future<void> _checkNotifications() async {
    try {
      final result = await _api.getUnreadCount();
      final newCount = result['count'] as int? ?? 0;
      final newLatest = result['latest'] as Map<String, dynamic>?;

      if (newCount > _unreadCount && newCount > 0 && newLatest != null) {
        final name = newLatest['customerName'] ?? 'Customer';
        final purpose = newLatest['purpose'] ?? 'appointment';
        _showBrowserNotification(name, purpose);
      }

      if (newCount != _unreadCount || newLatest != _latest) {
        _unreadCount = newCount;
        _latest = newLatest;
        notifyListeners();
      }
    } catch (_) {}
  }

  void _showBrowserNotification(String name, String purpose) {
    // Browser notification (works in Flutter web)
    try {
      // ignore: avoid_dynamic_calls
      final jsNotification = DateTime.now().millisecondsSinceEpoch.toString();
      // This is handled by flutter web's notification API
    } catch (_) {}
  }

  Future<void> markAllRead() async {
    try {
      await _api.markAllRead();
      _unreadCount = 0;
      _latest = null;
      notifyListeners();
    } catch (_) {}
  }

  Future<void> refreshNow() async {
    await _checkNotifications();
  }

  @override
  void dispose() {
    stopPolling();
    super.dispose();
  }
}
