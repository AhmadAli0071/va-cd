class ConversationItem {
  final String speaker;
  final String message;
  final DateTime timestamp;

  ConversationItem({
    required this.speaker,
    required this.message,
    required this.timestamp,
  });

  factory ConversationItem.fromJson(Map<String, dynamic> json) {
    return ConversationItem(
      speaker: json['speaker'] ?? 'ai',
      message: json['message'] ?? '',
      timestamp: DateTime.parse(json['timestamp']),
    );
  }

  bool get isAi => speaker == 'ai';
  bool get isCustomer => speaker == 'customer';
}

class CallLog {
  final String id;
  final String callSid;
  final String fromNumber;
  final String? toNumber;
  final int duration;
  final String status;
  final String? transcript;
  final List<ConversationItem> conversation;
  final bool appointmentBooked;
  final Map<String, String>? appointment;
  final DateTime createdAt;

  CallLog({
    required this.id,
    required this.callSid,
    required this.fromNumber,
    this.toNumber,
    required this.duration,
    required this.status,
    this.transcript,
    required this.conversation,
    required this.appointmentBooked,
    this.appointment,
    required this.createdAt,
  });

  factory CallLog.fromJson(Map<String, dynamic> json) {
    List<ConversationItem> conversationList = [];
    if (json['conversation'] != null) {
      conversationList = (json['conversation'] as List)
          .map((item) => ConversationItem.fromJson(item))
          .toList();
    }

    Map<String, String>? appointment;
    if (json['appointmentId'] != null && json['appointmentId'] is Map) {
      appointment = {
        'name': json['appointmentId']['customerName'] ?? '',
        'purpose': json['appointmentId']['purpose'] ?? '',
        'date': json['appointmentId']['date'] ?? '',
        'time': json['appointmentId']['time'] ?? '',
        'status': json['appointmentId']['status'] ?? '',
      };
    }

    return CallLog(
      id: json['_id'] ?? '',
      callSid: json['callSid'] ?? '',
      fromNumber: json['fromNumber'] ?? '',
      toNumber: json['toNumber'],
      duration: json['duration'] ?? 0,
      status: json['status'] ?? 'in-progress',
      transcript: json['transcript'],
      conversation: conversationList,
      appointmentBooked: json['appointmentBooked'] ?? false,
      appointment: appointment,
      createdAt: DateTime.parse(json['createdAt']),
    );
  }

  String get formattedDuration {
    final minutes = duration ~/ 60;
    final seconds = duration % 60;
    if (minutes == 0) return '${seconds}s';
    return '${minutes}m ${seconds}s';
  }

  String get formattedDate {
    final now = DateTime.now();
    final diff = now.difference(createdAt);
    if (diff.inMinutes < 1) return 'Just now';
    if (diff.inMinutes < 60) return '${diff.inMinutes}m ago';
    if (diff.inHours < 24) return '${diff.inHours}h ago';
    if (diff.inDays < 7) return '${diff.inDays}d ago';
    return '${createdAt.month}/${createdAt.day}/${createdAt.year}';
  }
}
