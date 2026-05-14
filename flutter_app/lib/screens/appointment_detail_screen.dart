import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../services/api_service.dart';
import '../models/appointment.dart';

class AppointmentDetailScreen extends StatefulWidget {
  final String appointmentId;

  const AppointmentDetailScreen({
    super.key,
    required this.appointmentId,
  });

  @override
  State<AppointmentDetailScreen> createState() =>
      _AppointmentDetailScreenState();
}

class _AppointmentDetailScreenState extends State<AppointmentDetailScreen> {
  final ApiService _apiService = ApiService();
  Appointment? _appointment;
  bool _isLoading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadAppointment();
  }

  Future<void> _loadAppointment() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final result = await _apiService.getAppointment(widget.appointmentId);
      if (mounted) {
        setState(() {
          _appointment = Appointment.fromJson(result);
          _isLoading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = e.toString();
          _isLoading = false;
        });
      }
    }
  }

  Future<void> _updateStatus(String newStatus) async {
    try {
      await _apiService.updateAppointmentStatus(
        widget.appointmentId,
        newStatus,
      );
      await _loadAppointment();

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Status updated to $newStatus')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to update status: $e'),
            backgroundColor: Colors.red,
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Appointment Details'),
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(child: Text('Error: $_error'))
              : _buildContent(isDark),
      bottomNavigationBar: _appointment != null ? _buildStatusBar() : null,
    );
  }

  Widget _buildContent(bool isDark) {
    final a = _appointment!;
    final statusColor = Color(int.parse(a.statusColor));

    return RefreshIndicator(
      onRefresh: _loadAppointment,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Status badge header
            Center(
              child: Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 20,
                  vertical: 8,
                ),
                decoration: BoxDecoration(
                  color: statusColor.withOpacity(0.1),
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: statusColor.withOpacity(0.3)),
                ),
                child: Text(
                  a.status.toUpperCase(),
                  style: TextStyle(
                    color: statusColor,
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 1,
                  ),
                ),
              ),
            ),

            const SizedBox(height: 24),

            // Customer info card
            _buildSectionCard([
              _buildDetailRow(
                Icons.person,
                'Customer Name',
                a.customerName,
              ),
              _buildDetailRow(
                Icons.phone,
                'Phone Number',
                a.customerPhone,
              ),
            ]),

            const SizedBox(height: 12),

            // Appointment info card
            _buildSectionCard([
              _buildDetailRow(
                Icons.assignment,
                'Purpose',
                a.purpose,
              ),
              _buildDetailRow(
                Icons.calendar_today,
                'Date',
                a.formattedDate,
              ),
              _buildDetailRow(
                Icons.access_time,
                'Time',
                a.time,
              ),
              if (a.callSid != null)
                _buildDetailRow(
                  Icons.phone_in_talk,
                  'Call SID',
                  a.callSid!,
                ),
            ]),

            // --- Add to Calendar Button ---
            const SizedBox(height: 16),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                onPressed: () => _addToCalendar(a),
                icon: const Icon(Icons.calendar_month_rounded),
                label: const Text('Add to Calendar'),
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF10B981),
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                ),
              ),
            ),

            // Transcript section
            if (a.transcript != null && a.transcript!.isNotEmpty) ...[
              const SizedBox(height: 24),
              Text(
                'Call Transcript',
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w600,
                  color: isDark ? Colors.white : Colors.black87,
                ),
              ),
              const SizedBox(height: 12),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: isDark ? Colors.grey[900] : Colors.grey[50],
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: Colors.grey[300] ?? Colors.grey),
                ),
                child: Text(
                  a.transcript!,
                  style: TextStyle(
                    fontSize: 14,
                    color: isDark ? Colors.white70 : Colors.grey[800],
                    height: 1.6,
                  ),
                ),
              ),
            ],

            // Metadata
            const SizedBox(height: 24),
            Text(
              'Created: ${_formatDateTime(a.createdAt)}',
              style: TextStyle(fontSize: 12, color: Colors.grey[400]),
            ),
            Text(
              'Updated: ${_formatDateTime(a.updatedAt)}',
              style: TextStyle(fontSize: 12, color: Colors.grey[400]),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSectionCard(List<Widget> children) {
    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: Colors.grey[200] ?? Colors.grey),
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(children: children),
      ),
    );
  }

  Widget _buildDetailRow(IconData icon, String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 20, color: const Color(0xFF4F46E5)),
          const SizedBox(width: 12),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                label,
                style: TextStyle(
                  fontSize: 12,
                  color: Colors.grey[500],
                  fontWeight: FontWeight.w500,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                value,
                style: const TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildStatusBar() {
    final currentStatus = _appointment!.status;

    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Row(
          children: [
            Expanded(
              child: _buildStatusButton(
                'Pending',
                'pending',
                currentStatus,
                const Color(0xFFF59E0B),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: _buildStatusButton(
                'Confirm',
                'confirmed',
                currentStatus,
                const Color(0xFF10B981),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: _buildStatusButton(
                'Complete',
                'completed',
                currentStatus,
                const Color(0xFF6366F1),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: _buildStatusButton(
                'Cancel',
                'cancelled',
                currentStatus,
                const Color(0xFFEF4444),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStatusButton(
    String label,
    String status,
    String current,
    Color color,
  ) {
    final isActive = current == status;

    return ElevatedButton(
      onPressed: isActive ? null : () => _updateStatus(status),
      style: ElevatedButton.styleFrom(
        backgroundColor: isActive ? Colors.grey[300] : color,
        foregroundColor: isActive ? Colors.grey[600] : Colors.white,
        padding: const EdgeInsets.symmetric(vertical: 10),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(8),
        ),
        elevation: 0,
      ),
      child: Text(
        label,
        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
      ),
    );
  }

  Future<void> _addToCalendar(Appointment a) async {
    final start = DateTime(a.date.year, a.date.month, a.date.day,
        int.tryParse(a.time.split(':')[0]) ?? 9,
        int.tryParse(a.time.split(':')[1]) ?? 0);
    final end = start.add(const Duration(minutes: 30));

    String fmt(DateTime d) => "${d.year}${d.month.toString().padLeft(2,'0')}${d.day.toString().padLeft(2,'0')}T${d.hour.toString().padLeft(2,'0')}${d.minute.toString().padLeft(2,'0')}00";

    final googleUrl = 'https://calendar.google.com/calendar/render?action=TEMPLATE'
        '&text=${Uri.encodeComponent('${a.purpose} - ${a.customerName}')}'
        '&dates=${fmt(start.toUtc())}/${fmt(end.toUtc())}'
        '&details=${Uri.encodeComponent('Customer: ${a.customerName}\nPhone: ${a.customerPhone}\nPurpose: ${a.purpose}')}';

    final iosUrl = 'calshow:$start';

    try {
      if (await canLaunchUrl(Uri.parse(googleUrl))) {
        await launchUrl(Uri.parse(googleUrl), mode: LaunchMode.externalApplication);
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Could not open calendar'), backgroundColor: Color(0xFFEF4444)),
        );
      }
    }
  }

  String _formatDateTime(DateTime dt) {
    return '${dt.year}-${dt.month.toString().padLeft(2, '0')}-${dt.day.toString().padLeft(2, '0')} '
        '${dt.hour.toString().padLeft(2, '0')}:${dt.minute.toString().padLeft(2, '0')}';
  }
}
