typedef Json = Map<String, dynamic>;

class Batch {
  final Json data;
  Batch(this.data);
  String get id => data['id'] as String;
  String get day => data['day'] as String;
  // Último día que abarca la tanda (tandas de varios días); antiguas: null.
  String? get until => data['until'] as String?;
  // Día de la tanda (dd/mm), para distinguir varias tandas en juego.
  String get dayShort => '${day.substring(8, 10)}/${day.substring(5, 7)}';
  String get dayLabel {
    String dm(String d) => '${d.substring(8, 10)}/${d.substring(5, 7)}';
    final end = until;
    return end == null || end == day ? dm(day) : 'Del ${dm(day)} al ${dm(end)}';
  }
  bool get isDemo => data['mode'] == 'demo';
  String get source => data['source'] as String;
  int get missing => data['missingMatches'] as int;
  // Lotes antiguos no traen estos campos: over 2.5 y 4 partidos.
  double get line => (data['line'] as num?)?.toDouble() ?? 2.5;
  int get legs => (data['legs'] as num?)?.toInt() ?? 4;
  // Tickets normales por tanda; lotes antiguos no lo traen (eran 4).
  int get maxTickets => (data['maxTickets'] as num?)?.toInt() ?? 4;
  String get lineLabel => line.toStringAsFixed(1);
  int get goalsNeeded => line.floor() + 1;
  List<String> get warnings => List<String>.from(data['warnings'] as List);
  Evidence? get evidence => data['evidence'] is Map
      ? Evidence(Map<String, dynamic>.from(data['evidence'] as Map))
      : null;
  List<Ticket> get tickets => (data['tickets'] as List)
      .map((t) => Ticket(Map<String, dynamic>.from(t as Map)))
      .toList();
  List<Ticket> get regularTickets =>
      tickets.where((t) => !t.isSpecial).toList();
  // Tickets especiales: las soñadoras (o "El arriesgado del día" en tandas antiguas).
  List<Ticket> get specialTickets => tickets.where((t) => t.isSpecial).toList();

  int get uniqueMatches => tickets.fold(0, (n, t) => n + t.legs);
}

/// Acierto medido del modelo en una temporada que no usó para ajustarse.
class Evidence {
  final Json data;
  Evidence(this.data);
  String get period => data['period'] as String;
  String get leagues => data['leagues'] as String;
  double get threshold => (data['threshold'] as num).toDouble();
  int get picks => data['picks'] as int;
  double get hitRate => (data['hitRate'] as num).toDouble();
  // N selecciones con ese acierto, suponiendo independencia.
  double ticketPicks(int legs) {
    var p = 1.0;
    for (var i = 0; i < legs; i++) {
      p *= hitRate;
    }
    return p;
  }

  double get fourPicks => ticketPicks(4);
  String get summary =>
      'En $period ($leagues), los partidos con ${percent(threshold)} o más '
      'acertaron el ${percent(hitRate)} de $picks.';
}

class Ticket {
  final Json data;
  Ticket(this.data);
  String get id => data['id'] as String;
  int get number => data['number'] as int;
  String get status => data['status'] as String;
  double get probability => (data['probability'] as num).toDouble();
  List<Pick> get picks => (data['selections'] as List)
      .map((p) => Pick(Map<String, dynamic>.from(p as Map)))
      .toList();
  int get legs => (data['selections'] as List).length;
  // Umbral mínimo por partido de este ticket (tandas escalonadas); null en antiguas.
  double? get threshold => (data['threshold'] as num?)?.toDouble();
  String get kind => data['kind'] as String? ?? 'regular';
  bool get isRisky => kind == 'risky';
  bool get isDreamer => kind == 'dreamer' || kind == 'dreamer15';
  bool get isSpecial => kind != 'regular';
  String get title => isSpecial
      ? (data['name'] as String? ??
            (isDreamer ? 'La soñadora' : 'El arriesgado del día'))
      : 'Ticket 0$number';
  // Un solo mercado ("1.5") o "mixto" en el ticket arriesgado.
  String get lineLabel {
    final lines = picks.map((p) => p.lineLabel).toSet();
    if (lines.isEmpty) return '2.5';
    return lines.length == 1 ? lines.first : 'mixto';
  }
}

class Pick {
  final Json data;
  Pick(this.data);
  Json get match => data['match'] as Json;
  Json get prediction => data['prediction'] as Json;
  String get home => (match['home'] as Json)['name'] as String;
  String get away => (match['away'] as Json)['name'] as String;
  String get league => (match['league'] as Json)['name'] as String;
  DateTime get kickoff => DateTime.parse(match['kickoff'] as String).toLocal();
  String get result => data['result'] as String;
  String? get score => data['score'] as String?;
  String get market => data['market'] as String? ?? 'OVER_2_5';
  String get lineLabel => switch (market) {
    'OVER_1_5' => '1.5',
    'OVER_3_5' => '3.5',
    _ => '2.5',
  };
  int get goalsNeeded => switch (market) {
    'OVER_1_5' => 2,
    'OVER_3_5' => 4,
    _ => 3,
  };
  double get probability => (prediction['probability'] as num).toDouble();
  List<String> get reasons => List<String>.from(prediction['reasons'] as List);

  /// Casas de apuestas revisadas (clave: '1xbet', 'melbet').
  BookListing? book(String slug) {
    final books = data['books'];
    final book = books is Map ? books[slug] : null;
    return book is Map ? BookListing(Map<String, dynamic>.from(book)) : null;
  }

  /// Nivel A/B/C: solo existe en probabilidades calibradas (ensamble).
  String? get category => prediction['category'] as String?;
}

/// Si una casa de apuestas ya tenía el partido en la última revisión.
class BookListing {
  final Json data;
  BookListing(this.data);
  bool get listed => data['listed'] == true;
  DateTime? get at => DateTime.tryParse('${data['at']}')?.toLocal();
}

String percent(double p) => '${(p * 100).toStringAsFixed(1)}%';

/// "1 de cada N" para explicar una probabilidad sin porcentajes.
String oneIn(double p) =>
    p <= 0 ? 'casi nunca' : '1 de cada ${(1 / p).round().clamp(1, 1000)}';
String statusLabel(String status) => switch (status) {
  'won' => 'Acertado',
  'lost' => 'No acertado',
  'review' => 'En revisión',
  'void' => 'Anulado',
  _ => 'Pendiente',
};
String kickoffLabel(DateTime d) =>
    '${d.day.toString().padLeft(2, '0')}/${d.month.toString().padLeft(2, '0')} · ${d.hour.toString().padLeft(2, '0')}:${d.minute.toString().padLeft(2, '0')}';
