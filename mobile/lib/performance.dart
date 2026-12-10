import 'package:flutter/material.dart';
import 'models.dart';

const _lime = Color(0xFFC4F566);
const _muted = Color(0xFF9BAAB9);
const _border = Color(0xFF283340);
const _warn = Color(0xFFF3BD74);

/// Resumen de una agrupación del panel (`/api/performance`).
class PerfGroup {
  final Json data;
  PerfGroup(this.data);
  String get key => '${data['key'] ?? ''}';
  int get settled => (data['settled'] as num?)?.toInt() ?? 0;
  int get won => (data['won'] as num?)?.toInt() ?? 0;
  int get pending => (data['pending'] as num?)?.toInt() ?? 0;
  double? get hitRate => (data['hitRate'] as num?)?.toDouble();
  double? get meanProbability => (data['meanProbability'] as num?)?.toDouble();
  double? get gap => (data['gap'] as num?)?.toDouble();
  List<double>? get ci95 => (data['ci95'] as List?)
      ?.map((x) => (x as num).toDouble())
      .toList();
}

/// Rendimiento real de lo publicado: aciertos, fallos y lo que se prometió.
class PerformancePanel extends StatefulWidget {
  final Future<Json> Function() load;
  const PerformancePanel({super.key, required this.load});
  @override
  State<PerformancePanel> createState() => _PerformancePanelState();
}

class _PerformancePanelState extends State<PerformancePanel> {
  late Future<Json> _future = widget.load();

  @override
  Widget build(BuildContext context) => FutureBuilder<Json>(
    future: _future,
    builder: (context, snapshot) {
      if (snapshot.connectionState != ConnectionState.done) {
        return const Padding(
          padding: EdgeInsets.all(24),
          child: Center(child: CircularProgressIndicator(color: _lime)),
        );
      }
      if (snapshot.hasError) {
        return _box([
          const Text(
            'No se pudo cargar el rendimiento.',
            style: TextStyle(color: _muted),
          ),
          TextButton(
            onPressed: () => setState(() => _future = widget.load()),
            child: const Text('Reintentar'),
          ),
        ]);
      }
      final data = snapshot.data!;
      final overall = PerfGroup(data['overall'] as Json);
      if (overall.settled == 0) {
        return _box([
          const Text(
            'Todavía no hay partidos liquidados para medir el rendimiento.',
            style: TextStyle(color: _muted, height: 1.5),
          ),
        ]);
      }
      List<PerfGroup> groups(String k) => ((data[k] as List?) ?? [])
          .map((x) => PerfGroup(Map<String, dynamic>.from(x as Map)))
          .where((g) => g.settled > 0)
          .toList();
      final last7 = PerfGroup(data['last7Days'] as Json);
      final last30 = PerfGroup(data['last30Days'] as Json);
      final tickets = (data['tickets'] as Map?) ?? {};
      return _box([
        Text(
          overall.hitRate == null ? '-' : percent(overall.hitRate!),
          style: const TextStyle(
            fontSize: 40,
            fontWeight: FontWeight.w900,
            color: _lime,
          ),
        ),
        Text(
          '${overall.won} de ${overall.settled} partidos acertados'
          '${overall.pending > 0 ? ' · ${overall.pending} pendientes' : ''}',
          style: const TextStyle(fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: 6),
        Text(
          _promise(overall),
          style: const TextStyle(color: _muted, height: 1.5),
        ),
        if (overall.ci95 != null)
          Text(
            'Con tan pocos partidos, el acierto real puede estar entre '
            '${percent(overall.ci95![0])} y ${percent(overall.ci95![1])} (95%).',
            style: const TextStyle(color: _muted, fontSize: 12, height: 1.5),
          ),
        const SizedBox(height: 8),
        Text(
          'Últimos 7 días: ${_short(last7)} · Últimos 30: ${_short(last30)}',
          style: const TextStyle(color: _muted, fontSize: 12),
        ),
        Text(
          'Tickets: ${tickets['won'] ?? 0} ganados, ${tickets['lost'] ?? 0} perdidos, ${tickets['active'] ?? 0} en juego.',
          style: const TextStyle(color: _muted, fontSize: 12),
        ),
        _section('Por probabilidad publicada', groups('byBand')),
        _section('Por modelo', groups('byModel')),
        _section('Por fuente de datos', groups('bySource')),
        _section('Por mes', groups('byMonth')),
        _section('Por liga', groups('byLeague').take(10).toList()),
        const SizedBox(height: 8),
        const Text(
          'Incluye todos los partidos publicados, también los fallados. La probabilidad es la que se publicó antes del partido.',
          style: TextStyle(color: _muted, fontSize: 12, height: 1.5),
        ),
      ]);
    },
  );

  static String _short(PerfGroup g) => g.settled == 0 || g.hitRate == null
      ? 'sin datos'
      : '${percent(g.hitRate!)} (${g.settled})';

  static String _promise(PerfGroup g) {
    if (g.meanProbability == null || g.gap == null) return '';
    final diff = (g.gap! * 100).abs().toStringAsFixed(1);
    final verdict = g.gap!.abs() < 0.03
        ? 'casi exacto'
        : g.gap! > 0
        ? 'acertó $diff puntos más'
        : 'acertó $diff puntos menos';
    return 'Probabilidad media publicada: ${percent(g.meanProbability!)} ($verdict).';
  }

  Widget _section(String title, List<PerfGroup> rows) {
    if (rows.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: 18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title.toUpperCase(),
            style: const TextStyle(
              color: _lime,
              fontSize: 12,
              fontWeight: FontWeight.w800,
              letterSpacing: 1,
            ),
          ),
          const SizedBox(height: 8),
          for (final r in rows)
            Padding(
              padding: const EdgeInsets.only(bottom: 6),
              child: Row(
                children: [
                  Expanded(
                    child: Text(r.key, overflow: TextOverflow.ellipsis),
                  ),
                  Text(
                    '${r.won}/${r.settled}  ',
                    style: const TextStyle(color: _muted),
                  ),
                  SizedBox(
                    width: 58,
                    child: Text(
                      r.hitRate == null ? '-' : percent(r.hitRate!),
                      textAlign: TextAlign.right,
                      style: TextStyle(
                        fontWeight: FontWeight.w700,
                        color: (r.gap ?? 0) < -0.05 ? _warn : null,
                      ),
                    ),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }

  Widget _box(List<Widget> children) => Container(
    width: double.infinity,
    padding: const EdgeInsets.all(20),
    margin: const EdgeInsets.only(bottom: 24),
    decoration: BoxDecoration(
      border: Border.all(color: _border),
      borderRadius: BorderRadius.circular(20),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: children,
    ),
  );
}
