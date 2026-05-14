class ApiConstants {
  static const String baseUrl = 'http://15.204.205.3:3000';

  // Auth
  static const String login = '/api/auth/login';
  static const String register = '/api/auth/register';
  static const String refresh = '/api/auth/refresh';
  static const String me = '/api/auth/me';
  static const String forgotPassword = '/api/auth/forgot-password';
  static const String resetPassword = '/api/auth/reset-password';

  // Appointments
  static const String appointments = '/api/appointments';
  static const String appointmentStats = '/api/appointments/stats';

  // Call Logs
  static const String callLogs = '/api/call-logs';

  // Settings
  static const String settings = '/api/settings';
  static const String forwarding = '/api/settings/forwarding';
  static const String profile = '/api/settings/profile';

  // Status Colors
  static const Map<String, int> statusColors = {
    'confirmed': 0xFF10B981,
    'pending': 0xFFF59E0B,
    'cancelled': 0xFFEF4444,
    'completed': 0xFF6366F1,
  };
}
