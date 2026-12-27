import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:buenos_momios/models.dart';
import 'package:buenos_momios/theme.dart';
import 'package:buenos_momios/ticket_card.dart';

void main() {
  testWidgets('los círculos muestran los goles anotados de los necesarios', (
    tester,
  ) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Column(
          children: [
            GoalPips(needed: 3, score: '1–1', result: 'lost'),
            GoalPips(needed: 2),
          ],
        ),
      ),
    );
    expect(find.bySemanticsLabel('Necesita 3 goles, hubo 2'), findsOneWidget);
    expect(find.bySemanticsLabel('Necesita 2 goles'), findsOneWidget);
  });

  testWidgets('el boleto no se desborda en pantalla angosta con letra grande', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(320, 900);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final ticket = Ticket({
      'id': 't',
      'number': 1,
      'status': 'lost',
      'probability': 0.055,
      'threshold': 0.67,
      'selections': [
        {
          'match': {
            'home': {'name': 'Borussia Mönchengladbach'},
            'away': {'name': 'Wolverhampton Wanderers'},
            'league': {'name': 'Liga'},
            'kickoff': '2026-12-27T20:00:00Z',
          },
          'prediction': {'probability': 0.7, 'reasons': <String>[]},
          'market': 'OVER_2_5',
          'result': 'lost',
          'score': '1–1',
        },
      ],
    });
    await tester.pumpWidget(
      MaterialApp(
        theme: buenosMomiosTheme,
        home: MediaQuery(
          data: const MediaQueryData(textScaler: TextScaler.linear(1.6)),
          child: Scaffold(
            body: SingleChildScrollView(
              child: TicketCard(ticket: ticket, onTap: () {}),
            ),
          ),
        ),
      ),
    );
    expect(tester.takeException(), isNull);
  });
}
