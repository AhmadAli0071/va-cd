import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'screens/home_screen.dart';
import 'screens/appointments_screen.dart';
import 'screens/appointment_detail_screen.dart';
import 'screens/call_logs_screen.dart';
import 'screens/settings_screen.dart';
import 'screens/business_profile_screen.dart';
import 'screens/login_screen.dart';
import 'screens/signup_screen.dart';
import 'screens/forgot_password_screen.dart';
import 'screens/reset_password_screen.dart';
import 'services/auth_service.dart';
import 'services/notification_service.dart';

void main() {
  runApp(
    MultiProvider(
      providers: [
        ChangeNotifierProvider(create: (_) => AuthService()),
        ChangeNotifierProvider(create: (_) => NotificationService()),
        ChangeNotifierProvider(create: (_) => ThemeProvider()),
      ],
      child: const AppointmentAgentApp(),
    ),
  );
}

class AppointmentAgentApp extends StatefulWidget {
  const AppointmentAgentApp({super.key});
  @override
  State<AppointmentAgentApp> createState() => _AppointmentAgentAppState();
}

class _AppointmentAgentAppState extends State<AppointmentAgentApp> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<AuthService>().autoLogin();
    });
  }

  @override
  Widget build(BuildContext context) {
    final themeProvider = context.watch<ThemeProvider>();
    final auth = context.watch<AuthService>();
    return MaterialApp(
      title: 'Appointment Agent',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true, colorSchemeSeed: const Color(0xFF7C3AED), brightness: Brightness.light,
        scaffoldBackgroundColor: const Color(0xFFFAFAFA),
        cardTheme: CardTheme(elevation: 0, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)), color: Colors.white, surfaceTintColor: Colors.transparent),
        appBarTheme: const AppBarTheme(centerTitle: false, elevation: 0, scrolledUnderElevation: 0, backgroundColor: Colors.transparent, titleTextStyle: TextStyle(color: Color(0xFF1E1B4B), fontSize: 24, fontWeight: FontWeight.w700)),
        inputDecorationTheme: InputDecorationTheme(filled: true, fillColor: const Color(0xFFF5F3FF), border: OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: BorderSide.none), enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: BorderSide.none), focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: const BorderSide(color: Color(0xFF7C3AED), width: 2)), contentPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16)),
        elevatedButtonTheme: ElevatedButtonThemeData(style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF7C3AED), foregroundColor: Colors.white, elevation: 0, padding: const EdgeInsets.symmetric(vertical: 16), shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)))),
      ),
      themeMode: themeProvider.themeMode,
      home: auth.isLoading
          ? const SplashScreen()
          : auth.isLoggedIn
              ? const MainShell()
              : const LoginScreen(),
      routes: {
        '/home': (_) => const HomeScreen(),
        '/appointments': (_) => const AppointmentsScreen(),
        '/call-logs': (_) => const CallLogsScreen(),
        '/settings': (_) => const SettingsScreen(),
        '/business-profile': (_) => const BusinessProfileScreen(),
        '/login': (_) => const LoginScreen(),
        '/signup': (_) => const SignupScreen(),
        '/forgot-password': (_) => const ForgotPasswordScreen(),
        '/reset-password': (_) => const ResetPasswordScreen(),
      },
      onGenerateRoute: (settings) {
        if (settings.name == '/appointment-detail') {
          final id = settings.arguments as String;
          return PageRouteBuilder(transitionDuration: const Duration(milliseconds: 200), pageBuilder: (c, a, s) => AppointmentDetailScreen(appointmentId: id));
        }
        return null;
      },
    );
  }
}

class MainShell extends StatefulWidget {
  const MainShell({super.key});
  @override
  State<MainShell> createState() => _MainShellState();
}

class _MainShellState extends State<MainShell> {
  int _idx = 0;
  final _pages = const [HomeScreen(), AppointmentsScreen(), CallLogsScreen(), SettingsScreen()];

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => context.read<NotificationService>().startPolling());
  }

  @override
  void dispose() {
    context.read<NotificationService>().stopPolling();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final unread = context.watch<NotificationService>().unreadCount;
    return Scaffold(
      body: IndexedStack(index: _idx, children: _pages),
      bottomNavigationBar: Container(
        decoration: BoxDecoration(color: Colors.white, boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.05), blurRadius: 20, offset: const Offset(0, -4))]),
        child: SafeArea(child: Padding(padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8), child: Row(mainAxisAlignment: MainAxisAlignment.spaceAround, children: [
          _nav(0, Icons.dashboard_rounded, 'Dashboard'), _nav(1, Icons.calendar_month_rounded, 'Appts', badge: unread), _nav(2, Icons.phone_in_talk_rounded, 'Calls'), _nav(3, Icons.settings_rounded, 'Settings'),
        ]))),
      ),
    );
  }

  Widget _nav(int i, IconData icon, String label, {int badge = 0}) {
    final sel = _idx == i;
    return GestureDetector(
      onTap: () => setState(() => _idx = i),
      child: AnimatedContainer(duration: const Duration(milliseconds: 200), padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 10), decoration: BoxDecoration(gradient: sel ? const LinearGradient(colors: [Color(0xFF7C3AED), Color(0xFFA78BFA)]) : null, borderRadius: BorderRadius.circular(16)),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          Stack(clipBehavior: Clip.none, children: [
            Icon(icon, color: sel ? Colors.white : const Color(0xFF9CA3AF), size: 22),
            if (badge > 0) Positioned(right: -10, top: -6, child: Container(padding: const EdgeInsets.all(4), decoration: const BoxDecoration(color: Color(0xFFEF4444), shape: BoxShape.circle), child: Text(badge > 99 ? '99+' : badge.toString(), style: const TextStyle(color: Colors.white, fontSize: 9, fontWeight: FontWeight.w800)))),
          ]),
          const SizedBox(height: 2),
          Text(label, style: TextStyle(fontSize: 10, fontWeight: sel ? FontWeight.w700 : FontWeight.w500, color: sel ? Colors.white : const Color(0xFF9CA3AF))),
        ]),
      ),
    );
  }
}

class ThemeProvider extends ChangeNotifier {
  ThemeMode _mode = ThemeMode.light;
  ThemeMode get themeMode => _mode;
}

class SplashScreen extends StatelessWidget {
  const SplashScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [Color(0xFFF5F3FF), Color(0xFFFDF2F8), Color(0xFFF0F9FF)],
          ),
        ),
        child: const Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.calendar_month_rounded, size: 64, color: Color(0xFF7C3AED)),
              SizedBox(height: 16),
              CircularProgressIndicator(color: Color(0xFF7C3AED)),
            ],
          ),
        ),
      ),
    );
  }
}
