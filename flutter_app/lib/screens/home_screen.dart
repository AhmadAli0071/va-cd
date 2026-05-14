import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:fl_chart/fl_chart.dart';
import '../services/auth_service.dart';
import '../services/api_service.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> with SingleTickerProviderStateMixin {
  final ApiService _apiService = ApiService();
  Map<String, dynamic>? _stats;
  bool _isLoading = true;
  String? _error;
  String? _phoneNumber;
  late AnimationController _fadeAnim;

  @override
  void initState() {
    super.initState();
    _fadeAnim = AnimationController(vsync: this, duration: const Duration(milliseconds: 600));
    _loadAll();
  }

  Future<void> _loadAll() async {
    await Future.wait([_loadStats(), _loadSettings()]);
  }

  Future<void> _loadStats() async {
    try {
      final stats = await _apiService.getAppointmentStats();
      if (mounted) {
        setState(() { _stats = stats; _isLoading = false; });
        _fadeAnim.forward(from: 0);
      }
    } catch (e) {
      if (mounted) { setState(() { _error = e.toString(); _isLoading = false; }); }
    }
  }

  Future<void> _loadSettings() async {
    try {
      final result = await _apiService.getSettings();
      if (mounted) setState(() => _phoneNumber = result['twilioPhoneNumber']);
    } catch (_) {}
  }

  @override
  void dispose() {
    _fadeAnim.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthService>();

    return Scaffold(
      body: Container(
        decoration: const BoxDecoration(gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Color(0xFFF5F3FF), Color(0xFFFAFAFA)], stops: [0.0, 0.3])),
        child: SafeArea(
          child: RefreshIndicator(
            onRefresh: _loadAll,
            child: _isLoading
                ? const Center(child: CircularProgressIndicator(color: Color(0xFF7C3AED)))
                : _error != null
                    ? _buildError()
                    : _buildDashboard(auth),
          ),
        ),
      ),
    );
  }

  Widget _buildError() => Center(
    child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
      Container(padding: const EdgeInsets.all(24), decoration: BoxDecoration(color: const Color(0xFFFEE2E2), borderRadius: BorderRadius.circular(20)), child: const Icon(Icons.cloud_off, size: 48, color: Color(0xFFEF4444))),
      const SizedBox(height: 16),
      const Text('Failed to load', style: TextStyle(fontSize: 16, color: Color(0xFF6B7280))),
      const SizedBox(height: 12),
      ElevatedButton(onPressed: _loadAll, child: const Text('Retry')),
    ]),
  );

  Widget _buildDashboard(AuthService auth) {
    final stats = _stats;
    if (stats == null) return const Center(child: CircularProgressIndicator(color: Color(0xFF7C3AED)));
    final total = stats['total'] ?? 0;
    final confirmed = stats['confirmed'] ?? 0;
    final pending = stats['pending'] ?? 0;
    final cancelled = stats['cancelled'] ?? 0;
    final completed = stats['completed'] ?? 0;

    final monthlyData = (stats['monthlyData'] as List?)?.map((e) {
      final id = e['_id'] as Map<String, dynamic>;
      return MapEntry('${id['year']}-${id['month'].toString().padLeft(2, '0')}', e['count'] as int);
    }).toList() ?? [];

    return FadeTransition(
      opacity: _fadeAnim,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
        children: [
          // Stylish greeting card
          Container(
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              gradient: const LinearGradient(colors: [Color(0xFF1E1B4B), Color(0xFF312E81), Color(0xFF4C1D95)], begin: Alignment.topLeft, end: Alignment.bottomRight),
              borderRadius: BorderRadius.circular(28),
              boxShadow: [BoxShadow(color: const Color(0xFF1E1B4B).withOpacity(0.3), blurRadius: 30, offset: const Offset(0, 10))],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text('Hello, ${auth.userName ?? "Owner"}', style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w800, color: Colors.white)),
                        const SizedBox(height: 6),
                        Text(auth.userEmail ?? '', style: TextStyle(fontSize: 13, color: Colors.white.withOpacity(0.7))),
                      ]),
                    ),
                    GestureDetector(
                      onTap: () {
                        auth.logout();
                        Navigator.pushNamedAndRemoveUntil(context, '/login', (_) => false);
                      },
                      child: Container(
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(color: Colors.white.withOpacity(0.15), borderRadius: BorderRadius.circular(14)),
                        child: const Icon(Icons.logout_rounded, size: 20, color: Colors.white70),
                      ),
                    ),
                  ],
                ),
                if (_phoneNumber != null) ...[
                  const SizedBox(height: 20),
                  Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(color: Colors.white.withOpacity(0.1), borderRadius: BorderRadius.circular(16), border: Border.all(color: Colors.white.withOpacity(0.15))),
                    child: Row(children: [
                      Container(width: 44, height: 44, decoration: BoxDecoration(gradient: const LinearGradient(colors: [Color(0xFF10B981), Color(0xFF34D399)]), borderRadius: BorderRadius.circular(14)), child: const Icon(Icons.phone_rounded, color: Colors.white, size: 22)),
                      const SizedBox(width: 14),
                      Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(_phoneNumber!, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700, color: Colors.white, letterSpacing: 1.5)),
                        const Text('Your Business Number', style: TextStyle(fontSize: 11, color: Color(0xFFA78BFA))),
                      ]),
                    ]),
                  ),
                ],
              ],
            ),
          ),

          const SizedBox(height: 24),

          Row(children: [
            Expanded(child: _statCard('Total', total.toString(), Icons.calendar_month_rounded, const Color(0xFF7C3AED))),
            const SizedBox(width: 12),
            Expanded(child: _statCard('Confirmed', confirmed.toString(), Icons.check_circle_rounded, const Color(0xFF10B981))),
          ]),
          const SizedBox(height: 12),
          Row(children: [
            Expanded(child: _statCard('Pending', pending.toString(), Icons.pending_rounded, const Color(0xFFF59E0B))),
            const SizedBox(width: 12),
            Expanded(child: _statCard('Cancelled', cancelled.toString(), Icons.cancel_rounded, const Color(0xFFEF4444))),
          ]),

          if (total > 0) ...[
            const SizedBox(height: 24),
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(24), boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.04), blurRadius: 20)]),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Status Distribution', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: Color(0xFF1E1B4B))),
                  const SizedBox(height: 20),
                  SizedBox(
                    height: 180,
                    child: PieChart(
                      PieChartData(
                        sectionsSpace: 3,
                        centerSpaceRadius: 45,
                        sections: _buildPieSections(confirmed, pending, completed, cancelled, total),
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  Wrap(spacing: 16, runSpacing: 8, children: [
                    _legendDot(const Color(0xFF10B981), 'Confirmed'),
                    _legendDot(const Color(0xFFF59E0B), 'Pending'),
                    _legendDot(const Color(0xFF7C3AED), 'Completed'),
                    _legendDot(const Color(0xFFEF4444), 'Cancelled'),
                  ]),
                ],
              ),
            ),
          ],

          if (monthlyData.isNotEmpty) ...[
            const SizedBox(height: 24),
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(24), boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.04), blurRadius: 20)]),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Monthly Appointments', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: Color(0xFF1E1B4B))),
                  const SizedBox(height: 20),
                  SizedBox(
                    height: 180,
                    child: BarChart(
                      BarChartData(
                        alignment: BarChartAlignment.spaceAround,
                        maxY: monthlyData.map((e) => e.value.toDouble()).reduce((a, b) => a > b ? a : b) * 1.4,
                        barGroups: monthlyData.asMap().entries.map((e) => BarChartGroupData(
                          x: e.key,
                          barRods: [BarChartRodData(
                            toY: e.value.value.toDouble(),
                            gradient: const LinearGradient(colors: [Color(0xFF7C3AED), Color(0xFFA78BFA)], begin: Alignment.bottomCenter, end: Alignment.topCenter),
                            width: 22,
                            borderRadius: const BorderRadius.vertical(top: Radius.circular(6)),
                          )],
                        )).toList(),
                        titlesData: FlTitlesData(
                          topTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
                          rightTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
                          bottomTitles: AxisTitles(sideTitles: SideTitles(showTitles: true, getTitlesWidget: (v, m) {
                            final idx = v.toInt();
                            if (idx < monthlyData.length) {
                              final parts = monthlyData[idx].key.split('-');
                              return Padding(padding: const EdgeInsets.only(top: 8), child: Text('${parts[1]}/${parts[0].substring(2)}', style: const TextStyle(fontSize: 10, color: Color(0xFF9CA3AF))));
                            }
                            return const SizedBox.shrink();
                          })),
                          leftTitles: AxisTitles(sideTitles: SideTitles(showTitles: true, reservedSize: 30, getTitlesWidget: (v, m) {
                            if (v == 0) return const SizedBox.shrink();
                            return Text(v.toInt().toString(), style: const TextStyle(fontSize: 10, color: Color(0xFF9CA3AF)));
                          })),
                        ),
                        gridData: FlGridData(show: true, drawVerticalLine: false, horizontalInterval: 1, getDrawingHorizontalLine: (_) => FlLine(color: const Color(0xFFF3F4F6), strokeWidth: 1)),
                        borderData: FlBorderData(show: false),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],

          const SizedBox(height: 20),
        ],
      ),
    );
  }

  List<PieChartSectionData> _buildPieSections(int confirmed, int pending, int completed, int cancelled, int total) {
    final items = [
      if (confirmed > 0) (confirmed, const Color(0xFF10B981), 'confirmed'),
      if (pending > 0) (pending, const Color(0xFFF59E0B), 'pending'),
      if (completed > 0) (completed, const Color(0xFF7C3AED), 'completed'),
      if (cancelled > 0) (cancelled, const Color(0xFFEF4444), 'cancelled'),
    ];
    return items.map((i) {
      final val = i.$1; final color = i.$2;
      return PieChartSectionData(
        color: color,
        value: val.toDouble(),
        title: '${((val / total) * 100).round()}%',
        radius: 28,
        titleStyle: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: Colors.white),
      );
    }).toList();
  }

  Widget _statCard(String label, String value, IconData icon, Color color) => Container(
    padding: const EdgeInsets.all(18),
    decoration: BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(20),
      boxShadow: [BoxShadow(color: color.withOpacity(0.08), blurRadius: 15)],
    ),
    child: Row(children: [
      Container(
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(color: color.withOpacity(0.1), borderRadius: BorderRadius.circular(14)),
        child: Icon(icon, color: color, size: 22),
      ),
      const SizedBox(width: 14),
      Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(value, style: TextStyle(fontSize: 26, fontWeight: FontWeight.w800, color: color)),
        Text(label, style: const TextStyle(fontSize: 12, color: Color(0xFF9CA3AF), fontWeight: FontWeight.w500)),
      ]),
    ]),
  );

  Widget _legendDot(Color color, String label) => Row(mainAxisSize: MainAxisSize.min, children: [
    Container(width: 10, height: 10, decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(3))),
    const SizedBox(width: 6),
    Text(label, style: const TextStyle(fontSize: 12, color: Color(0xFF6B7280))),
  ]);
}
