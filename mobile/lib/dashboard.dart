import 'dart:async';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'api.dart';
import 'models.dart';
import 'notifications.dart';
import 'package:url_launcher/url_launcher.dart';
import 'updater.dart';
import 'football_screen.dart';
import 'performance.dart';
import 'theme.dart';
import 'ticket_card.dart';
import 'books.dart';

class Dashboard extends StatefulWidget {
  const Dashboard({super.key});
  @override
  State<Dashboard> createState() => _DashboardState();
}

class _DashboardState extends State<Dashboard> with WidgetsBindingObserver {
  final _api = Api();
  final _updater = Updater();
  AppRelease? _update;
  bool _updateBusy = false;
  late final PushService _push = PushService(_api);
  Batch? _batch;
  List<Batch> _batches = [];
  List<Batch> _history = [];
  bool _loading = false, _historyLoading = false, _alertBusy = false;
  bool _saveBusy = false;
  String? _savedBatchId;
  int _tab = 0;
  String? _error, _historyError, _pushError;
  StreamSubscription<RemoteMessage>? _foreground, _opened;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _start();
  }

  Future<void> _start() async {
    try {
      await _push.initialize();
      if (!mounted) return;
      if (!Api.demo && PushService.enabled && PushService.supported) {
        _foreground = FirebaseMessaging.onMessage.listen((message) {
          _notice(message.notification?.body ?? 'Se actualizó un ticket.');
          _load();
        });
        _opened = FirebaseMessaging.onMessageOpenedApp.listen(
          _openNotification,
        );
        final initial = await FirebaseMessaging.instance.getInitialMessage();
        if (initial != null && mounted) unawaited(_openNotification(initial));
      }
    } catch (_) {
      _pushError =
          'No se pudo iniciar Firebase. Revisa su configuración para activar avisos.';
    }
    if (!mounted) return;
    await _load();
    // Búsqueda silenciosa de una versión nueva de la app (solo datos reales).
    if (mounted && !Api.demo) unawaited(_checkUpdate(silent: true));
    if (mounted && !Api.demo) {
      _timer = Timer.periodic(const Duration(seconds: 90), (_) {
        if (WidgetsBinding.instance.lifecycleState ==
            AppLifecycleState.resumed) {
          _load();
        }
      });
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) _load();
  }

  Future<void> _checkUpdate({bool silent = false}) async {
    if (_updateBusy) return;
    setState(() => _updateBusy = true);
    try {
      final release = await _updater.available();
      if (!mounted) return;
      setState(() => _update = release);
      if (release == null) {
        if (!silent) {
          _notice('Ya tienes la versión más reciente (v${Updater.build}).');
        }
      } else if (!silent) {
        await _offerUpdate(release);
      }
    } catch (_) {
      if (!silent && mounted) {
        _notice('No se pudo buscar actualizaciones. Revisa tu conexión.');
      }
    } finally {
      if (mounted) setState(() => _updateBusy = false);
    }
  }

  Future<void> _offerUpdate(AppRelease release) async {
    final accept = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text('Versión ${release.build} disponible'),
        content: Text(
          [
            if (release.notes.trim().isNotEmpty) release.notes.trim(),
            'Se descargará el APK; al terminar, ábrelo y confirma la instalación.',
          ].join('\n\n'),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Después'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Actualizar'),
          ),
        ],
      ),
    );
    if (accept != true || !mounted) return;
    final opened = await launchUrl(
      release.apkUrl,
      mode: LaunchMode.externalApplication,
    );
    if (!opened && mounted) _notice('No se pudo abrir la descarga.');
  }

  Future<void> _load() async {
    if (_loading || !mounted) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final batches = await _api.ticketBatches();
      if (!mounted) return;
      // Conserva la tanda elegida si sigue en la lista; si no, la más reciente.
      final selected = _batch?.id;
      final batch = batches.isEmpty
          ? null
          : batches.firstWhere((b) => b.id == selected, orElse: () => batches.first);
      setState(() {
        _batches = batches;
        _batch = batch;
      });
      if (batch != null) {
        try {
          await _push.follow(batch.id);
          if (mounted) setState(() {}); // la campana refleja el registro automático
        } catch (_) {
          _notice(
            'No se pudo actualizar el registro de avisos. Vuelve a intentarlo.',
          );
        }
      }
    } catch (_) {
      if (mounted) {
        setState(
          () => _error =
              'No se pudieron actualizar los tickets. Revisa tu conexión y vuelve a intentar.',
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _loadHistory() async {
    if (_historyLoading || !mounted) return;
    setState(() {
      _historyLoading = true;
      _historyError = null;
    });
    try {
      final history = await _api.history();
      if (mounted) setState(() => _history = history);
    } catch (_) {
      if (mounted) {
        setState(() => _historyError = 'No se pudo cargar el historial.');
      }
    } finally {
      if (mounted) setState(() => _historyLoading = false);
    }
  }

  Future<void> _openNotification(RemoteMessage message) async {
    await _loadHistory();
    if (!mounted) return;
    final id = message.data['ticketId'];
    for (final batch in [_batch, ..._history].whereType<Batch>()) {
      for (final ticket in batch.tickets) {
        if (ticket.id == id) {
          _showTicket(ticket);
          return;
        }
      }
    }
    _notice('Consulta el historial para ver el resultado del ticket.');
  }

  void _notice(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(SnackBar(content: Text(message)));
  }

  Future<void> _saveBatch() async {
    final batch = _batch;
    if (_saveBusy || batch == null || batch.tickets.isEmpty) return;
    setState(() => _saveBusy = true);
    try {
      await _api.saveBatch(batch);
      if (!mounted) return;
      setState(() => _savedBatchId = batch.id);
      _notice(
        Api.demo
            ? 'Tanda demo guardada en este dispositivo.'
            : 'Tanda guardada en tu historial.',
      );
      if (_tab == 1) await _loadHistory();
    } catch (_) {
      _notice('No se pudo guardar la tanda. Vuelve a intentarlo.');
    } finally {
      if (mounted) setState(() => _saveBusy = false);
    }
  }

  Future<void> _toggleAlerts() async {
    if (_alertBusy) return;
    if (_pushError != null) {
      _notice(_pushError!);
      return;
    }
    final batch = _batch;
    if (batch == null) {
      _notice('Espera a que se publique una tanda de tickets.');
      return;
    }
    setState(() => _alertBusy = true);
    try {
      if (_push.active) {
        await _push.deactivate();
        _notice('Avisos desactivados en este teléfono.');
      } else {
        await _push.activate(batch.id);
        _savedBatchId = batch.id;
        _notice('Te avisaremos cuando se confirme un ticket acertado.');
      }
    } catch (e) {
      _notice(e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _alertBusy = false);
    }
  }

  Future<void> _logout() async {
    try {
      await _push.deactivate();
      await Supabase.instance.client.auth.signOut();
    } catch (_) {
      _notice(
        'No se pudo cerrar la sesión. Inténtalo de nuevo para desvincular los avisos.',
      );
    }
  }

  void _showTicket(Ticket ticket) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: papel,
      builder: (context) => DraggableScrollableSheet(
        expand: false,
        initialChildSize: 0.88,
        maxChildSize: 0.95,
        minChildSize: 0.4,
        builder: (context, controller) => ListView(
          controller: controller,
          padding: const EdgeInsets.all(24),
          children: [
            Center(
              child: Container(
                width: 36,
                height: 4,
                decoration: BoxDecoration(
                  color: tintaSuave,
                  borderRadius: BorderRadius.circular(4),
                ),
              ),
            ),
            const SizedBox(height: 24),
            Row(
              children: [
                Expanded(
                  child: Text(
                    ticket.title,
                    style: titulo,
                  ),
                ),
                StatusPill(ticket.status),
              ],
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: SelectableText(
                    ticket.id,
                    style: const TextStyle(fontSize: 11, color: tintaSuave),
                  ),
                ),
                IconButton(
                  tooltip: 'Copiar ID',
                  onPressed: () {
                    Clipboard.setData(ClipboardData(text: ticket.id));
                    _notice('ID copiado.');
                  },
                  icon: const Icon(Icons.copy, size: 18),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Text(
              '${percent(ticket.probability)} de probabilidad conjunta estimada',
              style: const TextStyle(color: cancha, fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 6),
            Text(
              'Equivale a acertar aproximadamente ${oneIn(ticket.probability)} veces.',
              style: const TextStyle(fontWeight: FontWeight.w600),
            ),
            const SizedBox(height: 6),
            Text(
              [
                'Supone independencia entre partidos.',
                if (_batch?.evidence != null) _batch!.evidence!.summary,
                ticket.isRisky
                    ? 'Ticket de alto riesgo: 2 over 3.5 (4 goles o más) y 2 over 2.5 (3 goles o más) en 90 minutos más descuento.'
                    : ticket.lineLabel == 'mixto'
                    ? 'Ticket con respaldo: cada over 2.5 que faltó se cambió por 2 over 1.5. Over 2.5 = 3 goles o más; over 1.5 = 2 goles o más, en 90 minutos más descuento.'
                    : ticket.isDreamer
                    ? 'Ticket soñador de alto riesgo: ${ticket.legs} partidos over ${ticket.lineLabel} (${ticket.picks.first.goalsNeeded} goles o más) en 90 minutos más descuento.'
                    : 'Over ${ticket.lineLabel} significa ${ticket.picks.isEmpty ? 2 : ticket.picks.first.goalsNeeded} goles o más en 90 minutos más descuento.',
              ].join(' '),
              style: const TextStyle(color: tintaSuave, height: 1.5),
            ),
            const SizedBox(height: 24),
            for (final pick in ticket.picks) ...[
              Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  color: boleto,
                  borderRadius: BorderRadius.circular(4),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '${pick.league} · ${kickoffLabel(pick.kickoff)}',
                      style: const TextStyle(color: tintaSuave, fontSize: 12),
                    ),
                    const SizedBox(height: 12),
                    Text(
                      '${pick.home}\nvs ${pick.away}',
                      style: const TextStyle(
                        fontSize: 21,
                        fontWeight: FontWeight.w700,
                        height: 1.4,
                      ),
                    ),
                    const SizedBox(height: 16),
                    Wrap(
                      spacing: 12,
                      runSpacing: 10,
                      children: [
                        GoalPips(
                          needed: pick.goalsNeeded,
                          score: pick.score,
                          result: pick.result,
                          size: 16,
                        ),
                        Label('Over ${pick.lineLabel}', color: cancha),
                        Label(percent(pick.probability)),
                        if (pick.category != null)
                          Label('Nivel ${pick.category}'),
                        StatusPill(pick.result),
                        if (pick.score != null) Label(pick.score!),
                      ],
                    ),
                    if (pick.result == 'pending' &&
                        pick.kickoff.isAfter(DateTime.now())) ...[
                      const SizedBox(height: 16),
                      BookAvailability(pick: pick, onNotice: _notice),
                    ],
                    const SizedBox(height: 16),
                    for (final reason in pick.reasons)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 10),
                        child: Text(
                          '• $reason',
                          style: const TextStyle(color: tintaSuave, height: 1.5),
                        ),
                      ),
                    if (pick.result == 'void')
                      const Text(
                        'Partido aplazado o cancelado que no se jugó en 48 h: queda anulado y el ticket se decide con los demás partidos.',
                        style: TextStyle(color: tintaSuave),
                      ),
                    if (pick.result == 'review')
                      const Text(
                        'Aplazamiento, cancelación o marcador incompleto: revisar las reglas de la casa de apuestas.',
                        style: TextStyle(color: roja),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
            ],
            const Text(
              'El estado refleja los resultados del proveedor. La liquidación económica depende de tu casa de apuestas.',
              style: TextStyle(color: tintaSuave, fontSize: 12, height: 1.5),
            ),
            const SizedBox(height: 24),
          ],
        ),
      ),
    );
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _timer?.cancel();
    _foreground?.cancel();
    _opened?.cancel();
    _push.dispose();
    _api.close();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      backgroundColor: papel,
      centerTitle: false,
      toolbarHeight: 60,
      title: Text(
        'Buenos Momios',
        overflow: TextOverflow.ellipsis,
        style: titulo.copyWith(fontSize: 26, color: cancha),
      ),
      actions: [
        IconButton(
          tooltip: _update != null
              ? 'Actualizar a la versión ${_update!.build}'
              : 'Buscar actualización de la app',
          onPressed: _updateBusy
              ? null
              : () => _update != null ? _offerUpdate(_update!) : _checkUpdate(),
          icon: Badge(
            isLabelVisible: _update != null,
            backgroundColor: cancha,
            smallSize: 9,
            child: Icon(
              Icons.system_update_outlined,
              color: _update != null ? cancha : tintaSuave,
            ),
          ),
        ),
        IconButton(
          tooltip: _push.active ? 'Desactivar avisos' : 'Activar avisos',
          onPressed: _alertBusy ? null : _toggleAlerts,
          icon: Icon(
            _push.active
                ? Icons.notifications_active_outlined
                : Icons.notifications_none_rounded,
            color: _push.active ? cancha : tintaSuave,
          ),
        ),
        const SizedBox(width: 4),
      ],
    ),
    body: Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 1080),
        child: switch (_tab) {
          1 => _historyView(),
          2 => _aboutView(),
          3 => FootballScreen(api: _api),
          _ => _todayView(),
        },
      ),
    ),
    bottomNavigationBar: NavigationBar(
      selectedIndex: _tab,
      onDestinationSelected: (index) {
        setState(() => _tab = index);
        if (index == 1) _loadHistory();
      },
      destinations: const [
        NavigationDestination(
          icon: Icon(Icons.confirmation_number_outlined),
          selectedIcon: Icon(Icons.confirmation_number),
          label: 'Mis tickets',
        ),
        NavigationDestination(icon: Icon(Icons.history), label: 'Historial'),
        NavigationDestination(
          icon: Icon(Icons.insights_outlined),
          label: 'El análisis',
        ),
        NavigationDestination(
          icon: Icon(Icons.sports_soccer_outlined),
          label: 'Partidos',
        ),
      ],
    ),
  );

  Widget _todayView() => RefreshIndicator(
    onRefresh: _load,
    color: cancha,
    child: ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(22, 12, 22, 32),
      children: [
        if (Api.demo)
          const Notice(
            'MODO DEMOSTRACIÓN · Datos inventados',
            icon: Icons.science_outlined,
          ),
        if (_batches.length > 1) ...[
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            children: [
              for (final b in _batches)
                ChoiceChip(
                  label: Text('Tanda del ${b.dayShort}'),
                  selected: b.id == _batch?.id,
                  onSelected: (_) => setState(() => _batch = b),
                ),
            ],
          ),
        ],
        const SizedBox(height: 16),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: Text(
                _batch == null
                    ? 'Tus tickets'
                    : _batch!.dayLabel.startsWith('Del')
                    ? 'Tickets ${_batch!.dayLabel.toLowerCase()}'
                    : 'Tickets del ${_batch!.dayLabel}',
                style: titulo,
              ),
            ),
            IconButton(
              tooltip: 'Actualizar tickets',
              onPressed: _loading ? null : _load,
              icon: const Icon(Icons.refresh, color: tintaSuave),
            ),
          ],
        ),
        if (_batch != null) ...[
          const SizedBox(height: 8),
          Text(
            _summary(_batch!),
            style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
          ),
          const SizedBox(height: 14),
          const Row(
            children: [
              GoalPips(needed: 3),
              SizedBox(width: 10),
              Expanded(
                child: Text(
                  'Un círculo por cada gol que necesita el partido. Se rellenan con el resultado.',
                  style: TextStyle(color: tintaSuave, height: 1.35),
                ),
              ),
            ],
          ),
        ],
        const SizedBox(height: 18),
        if (_batch != null && _batch!.tickets.isNotEmpty) ...[
          OutlinedButton.icon(
            onPressed: _saveBusy || _savedBatchId == _batch!.id
                ? null
                : _saveBatch,
            icon: Icon(
              _savedBatchId == _batch!.id
                  ? Icons.bookmark_added
                  : Icons.bookmark_add_outlined,
            ),
            label: Text(
              _saveBusy
                  ? 'Guardando…'
                  : _savedBatchId == _batch!.id
                  ? 'Tanda guardada'
                  : 'Guardar tanda',
            ),
          ),
          const SizedBox(height: 18),
        ],
        if (_loading)
          const Padding(
            padding: EdgeInsets.only(bottom: 18),
            child: LinearProgressIndicator(color: cancha),
          ),
        if (_error != null) ...[
          Notice(_error!, icon: Icons.wifi_off),
          const SizedBox(height: 20),
        ],
        if (_batch == null && !_loading && _error == null)
          const Notice(
            'Todavía no se ha publicado ninguna tanda de tickets. Actualiza más tarde.',
            icon: Icons.hourglass_empty,
          ),
        if (_batch != null) ...[
          LayoutBuilder(
            builder: (context, constraints) {
              final width = constraints.maxWidth > 700
                  ? (constraints.maxWidth - 18) / 2
                  : constraints.maxWidth;
              return Wrap(
                spacing: 18,
                runSpacing: 18,
                children: [
                  for (final ticket in _batch!.regularTickets)
                    SizedBox(
                      width: width,
                      child: TicketCard(
                        ticket: ticket,
                        onTap: () => _showTicket(ticket),
                      ),
                    ),
                  for (
                    var i = _batch!.regularTickets.length;
                    i < _batch!.maxTickets;
                    i++
                  )
                    SizedBox(width: width, child: _emptyTicket(i + 1)),
                  // Los especiales van aparte, al final, para no confundirlos.
                  for (final special in _batch!.specialTickets)
                    SizedBox(
                      width: width,
                      child: TicketCard(
                        ticket: special,
                        onTap: () => _showTicket(special),
                      ),
                    ),
                ],
              );
            },
          ),
          if (_batch!.missing > 0)
            Padding(
              padding: const EdgeInsets.only(top: 18),
              child: Notice(
                'Faltan ${_batch!.missing} partidos que superen los filtros para completar ${_batch!.maxTickets} tickets de ${_batch!.legs}. No se bajó el umbral.',
                icon: Icons.filter_alt_outlined,
              ),
            ),
          const SizedBox(height: 22),
          Text(
            _batch!.source,
            style: const TextStyle(color: tintaSuave, fontSize: 11),
          ),
        ],
        const SizedBox(height: 18),
        const Text(
          'Las probabilidades son estimaciones y suponen que los partidos son independientes. Ningún ticket tiene una ganancia garantizada.',
          style: TextStyle(color: tintaSuave, fontSize: 13, height: 1.5),
        ),
      ],
    ),
  );

  /// Estado de la tanda en una frase: "1 acertado, 2 en juego, 1 no acertado".
  String _summary(Batch batch) {
    int count(List<String> status) =>
        batch.tickets.where((t) => status.contains(t.status)).length;
    final won = count(['won']), lost = count(['lost']);
    final live = batch.tickets.length - won - lost;
    if (batch.tickets.isEmpty) return 'Sin tickets en esta tanda';
    return [
      if (won > 0) won == 1 ? '1 acertado' : '$won acertados',
      if (live > 0) '$live en juego',
      if (lost > 0) lost == 1 ? '1 no acertado' : '$lost no acertados',
    ].join(', ');
  }

  Widget _emptyTicket(int number) => Container(
    padding: const EdgeInsets.all(20),
    decoration: BoxDecoration(
      borderRadius: BorderRadius.circular(4),
      border: Border.all(color: linea, width: 1.5),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Ticket 0$number',
          style: titulo.copyWith(fontSize: 26, color: tintaSuave),
        ),
        const SizedBox(height: 6),
        Text(
          'No se formó: faltaron partidos con probabilidad suficiente para sus ${_batch?.legs ?? 4} lugares.',
          style: const TextStyle(color: tintaSuave, height: 1.4),
        ),
      ],
    ),
  );

  Widget _historyView() => RefreshIndicator(
    onRefresh: _loadHistory,
    child: ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.all(22),
      children: [
        const Text(
          'Tandas guardadas',
          style: titulo,
        ),
        const SizedBox(height: 18),
        Text(
          Api.demo
              ? 'Últimas 14 tandas demo guardadas en este dispositivo. Conservan la selección de ejemplo.'
              : 'Últimas 14 tandas guardadas. El ID conserva la selección original y los resultados se actualizan al consultar.',
          style: const TextStyle(color: tintaSuave, height: 1.5),
        ),
        const SizedBox(height: 24),
        if (Api.demo) ...[
          const Notice(
            'MODO DEMOSTRACIÓN · Historial local con datos inventados',
            icon: Icons.science_outlined,
          ),
          const SizedBox(height: 18),
        ],
        if (_historyLoading) const LinearProgressIndicator(color: cancha),
        if (_historyError != null)
          Notice(_historyError!, icon: Icons.error_outline),
        if (!_historyLoading && _historyError == null && _history.isEmpty)
          Notice(
            Api.demo
                ? 'Guarda una tanda demo desde Mis tickets para verla aquí. Se conserva en este dispositivo.'
                : 'Guarda una tanda desde Mis tickets para verla aquí.',
            icon: Icons.history,
          ),
        for (final batch in _history) ...[
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 20),
            child: Text(
              batch.day,
              style: titulo.copyWith(fontSize: 24),
            ),
          ),
          for (final ticket in batch.tickets)
            Padding(
              padding: const EdgeInsets.only(bottom: 16),
              child: TicketCard(
                ticket: ticket,
                onTap: () => _showTicket(ticket),
              ),
            ),
        ],
      ],
    ),
  );

  Widget _aboutView() => ListView(
    padding: const EdgeInsets.all(24),
    children: [
      const Text('Cómo nos ha ido', style: titulo),
      const SizedBox(height: 16),
      PerformancePanel(load: _api.performance),
      const Text('Cómo se elige cada partido', style: titulo),
      const SizedBox(height: 20),
      const _Explanation(
        'Goles y forma reciente',
        'El modelo analiza lo que cada equipo anota y concede. Los partidos recientes pesan más que los antiguos.',
      ),
      const _Explanation(
        'Local y visitante',
        'Compara al local jugando en casa y al visitante jugando fuera. Suaviza las muestras con los promedios de su liga.',
      ),
      const _Explanation(
        'Dos modelos y una mezcla medida',
        'La probabilidad combina el modelo de la liga, la fuerza de ataque y defensa de cada equipo y la frecuencia de goles de la liga. En partidos que no usó para ajustarse, los over 2.5 de 67% o más acertaron alrededor de 7 de cada 10.',
      ),
      _Explanation(
        'Filtros antes que cantidad',
        'Exige historial suficiente, actividad reciente y una probabilidad mínima. Un ticket normal tiene ${_batch?.legs ?? 4} lugares y ninguna tanda repite un encuentro.',
      ),
      const _Explanation(
        'Resultados confirmados',
        'Un ticket acierta cuando todos sus partidos llegan a los goles que necesitan. Los aplazados pasan a revisión y, si no se juegan en 48 h, se anulan.',
      ),
      Notice(
        _batch?.evidence != null
            ? '${_batch!.evidence!.summary} No es una garantía futura: ${_batch!.legs} selecciones de ${percent(_batch!.evidence!.hitRate)} acertarían juntas ${oneIn(_batch!.evidence!.ticketPicks(_batch!.legs))} veces.'
            : 'Un porcentaje histórico no es una garantía futura. Seis selecciones de 85% acertarían juntas 1 de cada 3 veces si fueran independientes.',
        icon: Icons.info_outline,
      ),
      const SizedBox(height: 24),
      const Text(
        'Lo que todavía falta validar',
        style: TextStyle(fontSize: 20, fontWeight: FontWeight.w700),
      ),
      const SizedBox(height: 12),
      const Text(
        'El modelo solo aprende de marcadores: no conoce cuotas, lesiones, alineaciones ni goles esperados (xG), y no calcula si una apuesta ofrece buen valor.',
        style: TextStyle(color: tintaSuave, height: 1.6),
      ),
      if (_batch != null) ...[
        const SizedBox(height: 18),
        for (final warning in _batch!.warnings)
          Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Text(
              '• $warning',
              style: const TextStyle(color: tintaSuave, height: 1.5),
            ),
          ),
      ],
      const SizedBox(height: 20),
      OutlinedButton.icon(
        onPressed: _alertBusy ? null : _toggleAlerts,
        icon: const Icon(Icons.notifications_outlined),
        label: Text(
          _push.active ? 'Desactivar avisos' : 'Activar avisos de tickets',
        ),
      ),
      if (!Api.demo)
        TextButton(onPressed: _logout, child: const Text('Cerrar sesión')),
      const SizedBox(height: 20),
    ],
  );
}

class Notice extends StatelessWidget {
  final String text;
  final IconData icon;
  const Notice(this.text, {super.key, required this.icon});
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(16),
    decoration: BoxDecoration(
      color: const Color(0xFFCFE0D3),
      borderRadius: BorderRadius.circular(4),
    ),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 19, color: cancha),
        const SizedBox(width: 12),
        Expanded(
          child: Text(
            text,
            style: const TextStyle(color: tintaSuave, fontSize: 13, height: 1.5),
          ),
        ),
      ],
    ),
  );
}

class _Explanation extends StatelessWidget {
  final String title, description;
  const _Explanation(this.title, this.description);
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 22),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          title,
          style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: 6),
        Text(
          description,
          style: const TextStyle(color: tintaSuave, height: 1.5),
        ),
      ],
    ),
  );
}
