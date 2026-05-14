import 'package:flutter_test/flutter_test.dart';

import 'package:appointment_agent/main.dart';

void main() {
  testWidgets('App renders login screen when not logged in', (WidgetTester tester) async {
    await tester.pumpWidget(const AppointmentAgentApp());
    await tester.pumpAndSettle();

    expect(find.text('Appointment Agent'), findsOneWidget);
    expect(find.text('Sign in to manage your appointments'), findsOneWidget);
  });
}
