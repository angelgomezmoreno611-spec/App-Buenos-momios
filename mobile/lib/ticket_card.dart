import 'package:flutter/material.dart';
import 'models.dart';
import 'theme.dart';

/// Un círculo por gol necesario; se rellenan con los goles del marcador.
class GoalPips extends StatelessWidget {
  final int needed;
  final String? score;
  final String result;
  final double size;
  const GoalPips({
    super.key,
    required this.needed,
    this.score,
    this.result = 'pending',
    this.size = 13,
  });

  int? get goals => score == null
      ? null
      : RegExp(
          r'\d+',
        ).allMatches(score!).fold<int>(0, (n, m) => n + int.parse(m[0]!));

  @override
  Widget build(BuildContext context) {
    final scored = goals ?? 0;
    final color = switch (result) {
      'won' => cancha,
      'lost' => roja,
      'void' => linea,
      _ => tintaSuave,
    };
    return Semantics(
      label:
          'Necesita $needed goles${goals == null ? '' : ', hubo $scored'}',
      excludeSemantics: true,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          for (var i = 0; i < needed; i++)
            Container(
              width: size,
              height: size,
              margin: EdgeInsets.only(left: i == 0 ? 0 : size / 4),
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: i < scored ? color : null,
                border: Border.all(color: color, width: 1.6),
              ),
            ),
        ],
      ),
    );
  }
}

/// Boleto con talón: arriba los partidos, abajo la probabilidad.
class TicketCard extends StatelessWidget {
  final Ticket ticket;
  final VoidCallback onTap;
  const TicketCard({super.key, required this.ticket, required this.onTap});

  Color get _ink => ticket.isDreamer
      ? violeta
      : ticket.isRisky
      ? roja
      : tinta;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    child: Material(
      color: boleto,
      shape: const _TicketShape(),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 18, 20, 6),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          ticket.title,
                          style: titulo.copyWith(fontSize: 30, color: _ink),
                        ),
                      ),
                      StatusPill(ticket.status),
                    ],
                  ),
                  if (ticket.threshold != null)
                    Text(
                      'Cada over ${ticket.lineLabel == '1.5' && ticket.kind == 'dreamer15' ? '1.5' : '2.5'} con ${(ticket.threshold! * 100).round()}% o más',
                      style: const TextStyle(color: tintaSuave, fontSize: 13),
                    ),
                  const SizedBox(height: 10),
                  for (final pick in ticket.picks) _PickRow(pick),
                ],
              ),
            ),
            SizedBox(
              height: _TicketShape.stub,
              child: CustomPaint(
                painter: const _Perforation(),
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 20),
                  child: Row(
                    children: [
                      // Se encoge con letra grande: el talón tiene altura fija.
                      Expanded(
                        flex: 3,
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          alignment: Alignment.centerLeft,
                          child: Row(
                            children: [
                              Text(
                                percent(ticket.probability),
                                style: titulo.copyWith(
                                  fontSize: 32,
                                  color: _ink,
                                ),
                              ),
                              const SizedBox(width: 12),
                              Text(
                                'Acertaría\n${oneIn(ticket.probability)} veces',
                                style: const TextStyle(
                                  color: tintaSuave,
                                  fontSize: 13,
                                  height: 1.2,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(width: 12),
                      const Flexible(
                        flex: 2,
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          child: Text(
                            'Ver análisis',
                            style: TextStyle(
                              color: cancha,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    ),
  );
}

class _PickRow extends StatelessWidget {
  final Pick pick;
  const _PickRow(this.pick);

  @override
  Widget build(BuildContext context) {
    final goals = RegExp(
      r'\d+',
    ).allMatches(pick.score ?? '').map((m) => m[0]!).toList();
    final scored = goals.length == 2;
    Widget team(String name, int side) => Row(
      children: [
        Expanded(
          child: Text(
            name,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.w600,
              height: 1.3,
            ),
          ),
        ),
        if (scored)
          Text(
            goals[side],
            style: titulo.copyWith(fontSize: 20, height: 1),
          ),
      ],
    );
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        children: [
          Expanded(
            child: Column(
              children: [team(pick.home, 0), team(pick.away, 1)],
            ),
          ),
          const SizedBox(width: 14),
          SizedBox(
            width: 84,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                GoalPips(
                  needed: pick.goalsNeeded,
                  score: pick.score,
                  result: pick.result,
                ),
                const SizedBox(height: 4),
                Text(
                  scored || ['void', 'review'].contains(pick.result)
                      ? statusLabel(pick.result)
                      : kickoffLabel(pick.kickoff).replaceFirst(' · ', ' '),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(color: tintaSuave, fontSize: 12),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Boleto con una mordida a cada lado, donde se corta el talón.
class _TicketShape extends ShapeBorder {
  static const stub = 72.0, _bite = 9.0;
  const _TicketShape();
  @override
  EdgeInsetsGeometry get dimensions => EdgeInsets.zero;
  @override
  Path getInnerPath(Rect rect, {TextDirection? textDirection}) =>
      getOuterPath(rect, textDirection: textDirection);
  @override
  Path getOuterPath(Rect rect, {TextDirection? textDirection}) {
    final y = rect.bottom - stub;
    return Path.combine(
      PathOperation.difference,
      Path()..addRRect(RRect.fromRectAndRadius(rect, const Radius.circular(4))),
      Path()
        ..addOval(Rect.fromCircle(center: Offset(rect.left, y), radius: _bite))
        ..addOval(
          Rect.fromCircle(center: Offset(rect.right, y), radius: _bite),
        ),
    );
  }

  @override
  void paint(Canvas canvas, Rect rect, {TextDirection? textDirection}) {}
  @override
  ShapeBorder scale(double t) => this;
}

class _Perforation extends CustomPainter {
  const _Perforation();
  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = linea
      ..strokeWidth = 2;
    for (var x = 16.0; x < size.width - 16; x += 10) {
      canvas.drawLine(Offset(x, 0), Offset(x + 5, 0), paint);
    }
  }

  @override
  bool shouldRepaint(_Perforation oldDelegate) => false;
}

class Label extends StatelessWidget {
  final String text;
  final Color color;
  const Label(this.text, {super.key, this.color = tintaSuave});
  @override
  Widget build(BuildContext context) => Text(
    text,
    style: TextStyle(color: color, fontSize: 14, fontWeight: FontWeight.w700),
  );
}

/// Estado con una tarjeta de árbitro: verde, roja, amarilla o sin color.
class StatusPill extends StatelessWidget {
  final String status;
  const StatusPill(this.status, {super.key});
  @override
  Widget build(BuildContext context) {
    final color = switch (status) {
      'won' => cancha,
      'lost' => roja,
      'review' => amarilla,
      _ => null,
    };
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Transform.rotate(
          angle: 0.14,
          child: Container(
            width: 11,
            height: 16,
            decoration: BoxDecoration(
              color: color,
              borderRadius: BorderRadius.circular(2),
              border: Border.all(color: color ?? tintaSuave, width: 1.4),
            ),
          ),
        ),
        const SizedBox(width: 8),
        Text(
          statusLabel(status),
          style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
        ),
      ],
    );
  }
}
