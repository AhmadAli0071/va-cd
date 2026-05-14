class Appointment {
  final String id;
  final String customerName;
  final String customerPhone;
  final String purpose;
  final DateTime date;
  final String time;
  final String status;
  final String? callSid;
  final String? transcript;
  final String? notes;
  final DateTime createdAt;
  final DateTime updatedAt;

  Appointment({
    required this.id,
    required this.customerName,
    required this.customerPhone,
    required this.purpose,
    required this.date,
    required this.time,
    required this.status,
    this.callSid,
    this.transcript,
    this.notes,
    required this.createdAt,
    required this.updatedAt,
  });

  factory Appointment.fromJson(Map<String, dynamic> json) {
    return Appointment(
      id: json['_id'] ?? '',
      customerName: json['customerName'] ?? '',
      customerPhone: json['customerPhone'] ?? '',
      purpose: json['purpose'] ?? '',
      date: DateTime.parse(json['date']),
      time: json['time'] ?? '',
      status: json['status'] ?? 'pending',
      callSid: json['callSid'],
      transcript: json['transcript'],
      notes: json['notes'],
      createdAt: DateTime.parse(json['createdAt']),
      updatedAt: DateTime.parse(json['updatedAt']),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      '_id': id,
      'customerName': customerName,
      'customerPhone': customerPhone,
      'purpose': purpose,
      'date': date.toIso8601String(),
      'time': time,
      'status': status,
      'callSid': callSid,
      'transcript': transcript,
      'notes': notes,
    };
  }

  String get formattedDate {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final appointmentDate = DateTime(date.year, date.month, date.day);

    if (appointmentDate == today) return 'Today';
    if (appointmentDate == today.add(const Duration(days: 1))) return 'Tomorrow';
    if (appointmentDate == today.subtract(const Duration(days: 1))) return 'Yesterday';

    final months = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
    ];
    return '${months[date.month - 1]} ${date.day}, ${date.year}';
  }

  String get statusColor {
    switch (status) {
      case 'confirmed':
        return '0xFF10B981';
      case 'pending':
        return '0xFFF59E0B';
      case 'cancelled':
        return '0xFFEF4444';
      case 'completed':
        return '0xFF6366F1';
      default:
        return '0xFF6B7280';
    }
  }
}
