import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:buenos_momios/performance.dart';

Map<String, dynamic> group(String key, int won, int settled, double p) => {
  'key': key,
  'won': won,
  'settled': settled,
  'pending': 0,
  'hitRate': won / settled,
  'meanProbability': p,
  'gap': won / settled - p,
  'ci95': [0.61, 0.78],
};

void main() {
  testWidgets('muestra aciertos, falladas y lo prometido', (tester) async {
    final data = <String, dynamic>{
      'overall': {...group('', 76, 108, 0.712), 'pending': 26},
      'last7Days': group('', 5, 7, 0.7),
      'last30Days': group('', 27, 36, 0.73),
      'byBand': [group('65-70%', 26, 33, 0.68), group('75-80%', 13, 19, 0.77)],
      'byModel': [group('Ensamble (liga + fuerza)', 4, 5, 0.75)],
      'bySource': [],
      'byMonth': [],
      'byLeague': [group('MLS', 7, 9, 0.72)],
      'tickets': {'won': 5, 'lost': 18, 'active': 8},
    };
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(
            child: PerformancePanel(load: () async => data),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('70.4%'), findsOneWidget);
    expect(find.textContaining('76 de 108 partidos acertados'), findsOneWidget);
    expect(find.textContaining('26 pendientes'), findsOneWidget);
    expect(find.textContaining('casi exacto'), findsOneWidget);
    expect(find.text('Ensamble (liga + fuerza)'), findsOneWidget);
    expect(find.textContaining('5 ganados, 18 perdidos'), findsOneWidget);
  });

  testWidgets('sin partidos liquidados lo dice', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: PerformancePanel(
            load: () async => {
              'overall': {'settled': 0},
            },
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.textContaining('Todavía no hay partidos'), findsOneWidget);
  });
}
