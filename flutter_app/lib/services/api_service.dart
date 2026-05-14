import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import '../utils/constants.dart';

class ApiService {
  String? _token;
  String? _refreshToken;
  bool _isRefreshing = false;

  final http.Client _client = http.Client();
  static const Duration _timeout = Duration(seconds: 30);

  Future<String?> get token async {
    if (_token != null) return _token;
    final prefs = await SharedPreferences.getInstance();
    _token = prefs.getString('auth_token');
    return _token;
  }

  Future<String?> get refreshToken async {
    if (_refreshToken != null) return _refreshToken;
    final prefs = await SharedPreferences.getInstance();
    _refreshToken = prefs.getString('refresh_token');
    return _refreshToken;
  }

  Future<void> setToken(String token) async {
    _token = token;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('auth_token', token);
  }

  Future<void> setRefreshToken(String rt) async {
    _refreshToken = rt;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('refresh_token', rt);
  }

  Future<void> clearToken() async {
    _token = null;
    _refreshToken = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('auth_token');
    await prefs.remove('refresh_token');
    await prefs.remove('user_data');
  }

  Future<Map<String, String>> _headers({bool auth = true}) async {
    final headers = <String, String>{
      'Content-Type': 'application/json',
    };
    if (auth) {
      final t = await token;
      if (t != null) {
        headers['Authorization'] = 'Bearer $t';
      }
    }
    return headers;
  }

  Future<Map<String, dynamic>> _handleResponse(http.Response response) async {
    final body = json.decode(response.body) as Map<String, dynamic>;

    if (response.statusCode >= 200 && response.statusCode < 300) {
      return body;
    }

    throw ApiException(
      statusCode: response.statusCode,
      message: body['error'] ?? 'Request failed',
    );
  }

  Future<bool> _tryRefreshToken() async {
    if (_isRefreshing) return false;
    _isRefreshing = true;

    try {
      final rt = await refreshToken;
      if (rt == null) return false;

      final response = await http.post(
        Uri.parse('${ApiConstants.baseUrl}${ApiConstants.refresh}'),
        headers: {'Content-Type': 'application/json'},
        body: json.encode({'refreshToken': rt}),
      );

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        await setToken(data['token']);
        await setRefreshToken(data['refreshToken']);
        return true;
      }
      return false;
    } catch (e) {
      return false;
    } finally {
      _isRefreshing = false;
    }
  }

  Future<http.Response> _authenticatedRequest(
    Future<http.Response> Function() requestFn,
  ) async {
    var response = await requestFn();
    if (response.statusCode == 401) {
      final refreshed = await _tryRefreshToken();
      if (refreshed) {
        response = await requestFn();
      }
    }
    return response;
  }

  // ---------- Auth API ----------

  Future<Map<String, dynamic>> post(String path, Map<String, dynamic> body) async {
    final response = await http.post(
      Uri.parse('${ApiConstants.baseUrl}$path'),
      headers: await _headers(auth: false),
      body: json.encode(body),
    ).timeout(_timeout);
    return _handleResponse(response);
  }

  Future<Map<String, dynamic>> login(String email, String password) async {
    final response = await http.post(
      Uri.parse('${ApiConstants.baseUrl}${ApiConstants.login}'),
      headers: await _headers(auth: false),
      body: json.encode({'email': email, 'password': password}),
    ).timeout(_timeout);
    final result = await _handleResponse(response);
    await setToken(result['token']);
    if (result['refreshToken'] != null) {
      await setRefreshToken(result['refreshToken']);
    }
    return result;
  }

  Future<Map<String, dynamic>> register(String name, String email, String password, String companyName) async {
    final response = await http.post(
      Uri.parse('${ApiConstants.baseUrl}${ApiConstants.register}'),
      headers: await _headers(auth: false),
      body: json.encode({
        'name': name,
        'email': email,
        'password': password,
        'companyName': companyName,
      }),
    ).timeout(_timeout);
    final result = await _handleResponse(response);
    await setToken(result['token']);
    if (result['refreshToken'] != null) {
      await setRefreshToken(result['refreshToken']);
    }
    return result;
  }

  Future<Map<String, dynamic>> getCurrentUser() async {
    final response = await _authenticatedRequest(() async {
      return http.get(
        Uri.parse('${ApiConstants.baseUrl}${ApiConstants.me}'),
        headers: await _headers(),
      );
    });
    return _handleResponse(response);
  }

  Future<Map<String, dynamic>> forgotPassword(String email) async {
    final response = await http.post(
      Uri.parse('${ApiConstants.baseUrl}${ApiConstants.forgotPassword}'),
      headers: await _headers(auth: false),
      body: json.encode({'email': email}),
    );
    return _handleResponse(response);
  }

  Future<Map<String, dynamic>> resetPassword(String email, String token, String newPassword) async {
    final response = await http.post(
      Uri.parse('${ApiConstants.baseUrl}${ApiConstants.resetPassword}'),
      headers: await _headers(auth: false),
      body: json.encode({
        'email': email,
        'token': token,
        'newPassword': newPassword,
      }),
    );
    return _handleResponse(response);
  }

  // ---------- Appointments API ----------

  Future<Map<String, dynamic>> getAppointments({
    String? status,
    String? search,
    String? startDate,
    String? endDate,
    int page = 1,
    int limit = 20,
    String sort = '-date',
  }) async {
    final params = <String, String>{
      'page': page.toString(),
      'limit': limit.toString(),
      'sort': sort,
    };
    if (status != null) params['status'] = status;
    if (search != null) params['search'] = search;
    if (startDate != null) params['startDate'] = startDate;
    if (endDate != null) params['endDate'] = endDate;

    final uri = Uri.parse('${ApiConstants.baseUrl}${ApiConstants.appointments}')
        .replace(queryParameters: params);

    final response = await _authenticatedRequest(() async {
      return http.get(uri, headers: await _headers());
    });
    return _handleResponse(response);
  }

  Future<Map<String, dynamic>> getAppointmentStats() async {
    final response = await _authenticatedRequest(() async {
      return http.get(
        Uri.parse('${ApiConstants.baseUrl}${ApiConstants.appointmentStats}'),
        headers: await _headers(),
      );
    });
    return _handleResponse(response);
  }

  Future<Map<String, dynamic>> getAppointment(String id) async {
    final response = await _authenticatedRequest(() async {
      return http.get(
        Uri.parse('${ApiConstants.baseUrl}${ApiConstants.appointments}/$id'),
        headers: await _headers(),
      );
    });
    return _handleResponse(response);
  }

  Future<Map<String, dynamic>> updateAppointmentStatus(
    String id,
    String status,
  ) async {
    final response = await _authenticatedRequest(() async {
      return http.put(
        Uri.parse(
          '${ApiConstants.baseUrl}${ApiConstants.appointments}/$id/status',
        ),
        headers: await _headers(),
        body: json.encode({'status': status}),
      );
    });
    return _handleResponse(response);
  }

  // ---------- Call Logs API ----------

  Future<Map<String, dynamic>> getCallLogs({
    String? status,
    bool? appointmentBooked,
    int page = 1,
    int limit = 20,
  }) async {
    final params = <String, String>{
      'page': page.toString(),
      'limit': limit.toString(),
    };
    if (status != null) params['status'] = status;
    if (appointmentBooked != null) {
      params['appointmentBooked'] = appointmentBooked.toString();
    }

    final uri = Uri.parse('${ApiConstants.baseUrl}${ApiConstants.callLogs}')
        .replace(queryParameters: params);

    final response = await _authenticatedRequest(() async {
      return http.get(uri, headers: await _headers());
    });
    return _handleResponse(response);
  }

  Future<Map<String, dynamic>> getCallLog(String callSid) async {
    final response = await _authenticatedRequest(() async {
      return http.get(
        Uri.parse('${ApiConstants.baseUrl}${ApiConstants.callLogs}/$callSid'),
        headers: await _headers(),
      );
    });
    return _handleResponse(response);
  }

  // ---------- Settings API ----------

  Future<Map<String, dynamic>> getSettings() async {
    final response = await _authenticatedRequest(() async {
      return http.get(
        Uri.parse('${ApiConstants.baseUrl}${ApiConstants.settings}'),
        headers: await _headers(),
      );
    });
    return _handleResponse(response);
  }

  Future<Map<String, dynamic>> updateSettings(
    Map<String, dynamic> settings,
  ) async {
    final response = await _authenticatedRequest(() async {
      return http.put(
        Uri.parse('${ApiConstants.baseUrl}${ApiConstants.settings}'),
        headers: await _headers(),
        body: json.encode(settings),
      );
    });
    return _handleResponse(response);
  }

  Future<Map<String, dynamic>> updateForwarding({
    required bool forwardingEnabled,
    String? ownerPhoneNumber,
  }) async {
    final body = <String, dynamic>{
      'forwardingEnabled': forwardingEnabled,
    };
    if (ownerPhoneNumber != null) {
      body['ownerPhoneNumber'] = ownerPhoneNumber;
    }

    final response = await _authenticatedRequest(() async {
      return http.put(
        Uri.parse('${ApiConstants.baseUrl}${ApiConstants.forwarding}'),
        headers: await _headers(),
        body: json.encode(body),
      );
    });
    return _handleResponse(response);
  }

  Future<Map<String, dynamic>?> getProfile() async {
    try {
      final response = await _authenticatedRequest(() async {
        return http.get(
          Uri.parse('${ApiConstants.baseUrl}${ApiConstants.profile}'),
          headers: await _headers(),
        );
      });
      final data = await _handleResponse(response);
      return data == null ? null : data;
    } catch (e) {
      return null;
    }
  }

  Future<Map<String, dynamic>> updateProfile(
    Map<String, dynamic> profile,
  ) async {
    final response = await _authenticatedRequest(() async {
      return http.put(
        Uri.parse('${ApiConstants.baseUrl}${ApiConstants.profile}'),
        headers: await _headers(),
        body: json.encode(profile),
      );
    });
    return _handleResponse(response);
  }

  // ---------- Notifications ----------

  Future<Map<String, dynamic>> getUnreadCount() async {
    final response = await _authenticatedRequest(() async {
      return http.get(
        Uri.parse('${ApiConstants.baseUrl}${ApiConstants.appointments}/unread-count'),
        headers: await _headers(),
      );
    });
    return _handleResponse(response);
  }

  Future<Map<String, dynamic>> markAllRead() async {
    final response = await _authenticatedRequest(() async {
      return http.put(
        Uri.parse('${ApiConstants.baseUrl}${ApiConstants.appointments}/mark-read'),
        headers: await _headers(),
      );
    });
    return _handleResponse(response);
  }
}

class ApiException implements Exception {
  final int statusCode;
  final String message;

  ApiException({required this.statusCode, required this.message});

  @override
  String toString() => message;
}
