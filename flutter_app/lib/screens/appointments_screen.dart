import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';
import '../services/api_service.dart';
import '../services/notification_service.dart';
import '../models/appointment.dart';
import '../widgets/appointment_card.dart';
import '../utils/constants.dart';

class AppointmentsScreen extends StatefulWidget {
  const AppointmentsScreen({super.key});

  @override
  State<AppointmentsScreen> createState() => _AppointmentsScreenState();
}

class _AppointmentsScreenState extends State<AppointmentsScreen> {
  final ApiService _apiService = ApiService();
  final TextEditingController _searchController = TextEditingController();

  List<Appointment> _appointments = [];
  String? _statusFilter;
  bool _isLoading = true;
  bool _isLoadingMore = false;
  int _page = 1;
  int _totalPages = 1;
  String? _error;
  bool _exporting = false;

  @override
  void initState() {
    super.initState();
    _loadAppointments();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _loadAppointments({bool refresh = false}) async {
    if (refresh) { setState(() { _page = 1; _isLoading = true; }); }
    if (_page > _totalPages && !refresh) return;
    try {
      final result = await _apiService.getAppointments(status: _statusFilter, search: _searchController.text.isNotEmpty ? _searchController.text : null, page: refresh ? 1 : _page);
      final appointments = (result['appointments'] as List).map((json) => Appointment.fromJson(json)).toList();
      _totalPages = result['totalPages'] ?? 1;
      if (mounted) { setState(() {
        if (refresh || _page == 1) { _appointments = appointments; } else { _appointments.addAll(appointments); }
        _isLoading = false; _isLoadingMore = false; _error = null;
      });}
      // Mark as read
      if (refresh) context.read<NotificationService>().markAllRead();
    } catch (e) {
      if (mounted) { setState(() { _error = e.toString(); _isLoading = false; _isLoadingMore = false; }); }
    }
  }

  Future<void> _loadMore() async {
    if (_isLoadingMore || _page >= _totalPages) return;
    setState(() { _page++; _isLoadingMore = true; });
    await _loadAppointments();
  }

  Future<void> _exportCSV() async {
    setState(() => _exporting = true);
    try {
      final url = '${ApiConstants.baseUrl}${ApiConstants.appointments}/export?format=csv';
      if (await canLaunchUrl(Uri.parse(url))) {
        await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
      }
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Export failed: $e'), backgroundColor: const Color(0xFFEF4444), behavior: SnackBarBehavior.floating, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)), margin: const EdgeInsets.all(20)));
    } finally {
      setState(() => _exporting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Appointments'),
        actions: [
          IconButton(icon: _exporting ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Color(0xFF7C3AED))) : const Icon(Icons.download_rounded), onPressed: _exporting ? null : _exportCSV, tooltip: 'Export CSV'),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 4),
            child: TextField(
              controller: _searchController,
              decoration: InputDecoration(
                hintText: 'Search by name, phone, or purpose...',
                prefixIcon: const Icon(Icons.search),
                suffixIcon: _searchController.text.isNotEmpty ? IconButton(icon: const Icon(Icons.clear), onPressed: () { _searchController.clear(); _loadAppointments(refresh: true); }) : null,
                border: OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: BorderSide.none),
                filled: true, fillColor: const Color(0xFFF5F3FF),
                contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              ),
              onSubmitted: (_) => _loadAppointments(refresh: true),
            ),
          ),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
            child: Row(children: [
              _buildFilterChip('All', null),
              _buildFilterChip('Confirmed', 'confirmed'),
              _buildFilterChip('Pending', 'pending'),
              _buildFilterChip('Completed', 'completed'),
              _buildFilterChip('Cancelled', 'cancelled'),
            ]),
          ),
          const Divider(height: 1),
          Expanded(
            child: _isLoading
                ? const Center(child: CircularProgressIndicator(color: Color(0xFF7C3AED)))
                : _error != null
                    ? Center(child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [Text('Error loading', style: TextStyle(color: Colors.grey[600])), const SizedBox(height: 8), ElevatedButton(onPressed: () => _loadAppointments(refresh: true), child: const Text('Retry'))]))
                    : _appointments.isEmpty
                        ? Center(child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [Icon(Icons.event_busy, size: 64, color: Colors.grey[300]), const SizedBox(height: 16), Text('No appointments found', style: TextStyle(fontSize: 16, color: Colors.grey[500]))]))
                        : RefreshIndicator(
                            onRefresh: () => _loadAppointments(refresh: true),
                            child: NotificationListener<ScrollNotification>(
                              onNotification: (n) { if (n is ScrollEndNotification && n.metrics.pixels >= n.metrics.maxScrollExtent - 100) _loadMore(); return false; },
                              child: ListView.builder(
                                padding: const EdgeInsets.symmetric(vertical: 8),
                                itemCount: _appointments.length + (_isLoadingMore ? 1 : 0),
                                itemBuilder: (context, index) {
                                  if (index >= _appointments.length) return const Padding(padding: EdgeInsets.all(16), child: Center(child: CircularProgressIndicator()));
                                  final a = _appointments[index];
                                  return AppointmentCard(appointment: a, onTap: () { Navigator.pushNamed(context, '/appointment-detail', arguments: a.id).then((_) => _loadAppointments(refresh: true)); });
                                },
                              ),
                            ),
                          ),
          ),
        ],
      ),
    );
  }

  Widget _buildFilterChip(String label, String? status) {
    final isSelected = _statusFilter == status;
    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: FilterChip(
        label: Text(label), selected: isSelected,
        onSelected: (s) { setState(() { _statusFilter = s ? status : null; }); _loadAppointments(refresh: true); },
        selectedColor: const Color(0xFF7C3AED).withOpacity(0.15),
        checkmarkColor: const Color(0xFF7C3AED),
        side: BorderSide(color: isSelected ? const Color(0xFF7C3AED) : (Colors.grey[300] ?? Colors.grey)),
      ),
    );
  }
}
