import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:buenos_momios/books.dart';
import 'package:buenos_momios/models.dart';

void main() {
  testWidgets('distingue disponible, aún no y sin revisar; copia y abre', (
    tester,
  ) async {
    String? copied;
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      SystemChannels.platform,
      (call) async {
        if (call.method == 'Clipboard.setData') {
          copied = (call.arguments as Map)['text'] as String;
        }
        return null;
      },
    );
    Pick pick(Map<String, dynamic>? books) => Pick({
      'match': {
        'home': {'name': 'Roma'},
        'away': {'name': 'Frosinone'},
      },
      if (books != null) 'books': books,
    });
    final notices = <String>[], opened = <Uri>[];
    Future<void> show(Pick p) => tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: BookAvailability(
            pick: p,
            onNotice: notices.add,
            open: (url) async {
              opened.add(url);
              return true;
            },
          ),
        ),
      ),
    );
    await show(
      pick({
        '1xbet': {'listed': true, 'at': '2026-12-31T06:55:00Z'},
        'melbet': {'listed': false, 'at': '2026-12-31T06:55:00Z'},
      }),
    );
    expect(find.text('Ya está en 1xBet'), findsOneWidget);
    expect(find.text('Aún no aparece en Melbet'), findsOneWidget);
    expect(find.textContaining('Revisado el'), findsNWidgets(2));
    await tester.tap(find.text('Buscar').last);
    await tester.pumpAndSettle();
    expect(copied, 'Roma');
    expect(opened.single.host, 'melbet.com');
    expect(notices.single, contains('Melbet'));

    await show(
      pick({
        'melbet': {'listed': true, 'at': '2026-12-31T06:55:00Z'},
      }),
    );
    expect(find.text('Probablemente ya está en Melbet'), findsOneWidget);

    await show(pick(null));
    expect(find.text('1xBet sin revisar'), findsOneWidget);
  });

  test('la tanda separa las dos soñadoras', () {
    Map<String, dynamic> ticket(String kind, String market, int legs) => {
      'id': kind,
      'number': 1,
      'kind': kind,
      'name': kind,
      'status': 'pending',
      'probability': 0.06,
      'selections': List.generate(legs, (_) => {'market': market}),
    };
    final batch = Batch({
      'warnings': <String>[],
      'tickets': [
        ticket('regular', 'OVER_2_5', 3),
        ticket('dreamer', 'OVER_2_5', 6),
        ticket('dreamer15', 'OVER_1_5', 16),
      ],
    });
    expect(batch.regularTickets, hasLength(1));
    expect(batch.specialTickets.map((t) => t.legs), [6, 16]);
    expect(batch.specialTickets.every((t) => t.isDreamer), isTrue);
  });
}
