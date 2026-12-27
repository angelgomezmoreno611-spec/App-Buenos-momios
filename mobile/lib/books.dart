import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';
import 'models.dart';
import 'theme.dart';

/// Casas que se revisan: clave del backend, nombre y sitio (redirige al del país).
const bookmakers = [
  ('1xbet', '1xBet', 'https://1xbet.com'),
  ('melbet', 'Melbet', 'https://melbet.com'),
];

/// Si 1xBet y Melbet ya tienen el partido, con botón para buscarlo en cada una.
class BookAvailability extends StatelessWidget {
  final Pick pick;
  final void Function(String) onNotice;
  final Future<bool> Function(Uri) open;
  const BookAvailability({
    super.key,
    required this.pick,
    required this.onNotice,
    this.open = _launch,
  });

  static Future<bool> _launch(Uri url) =>
      launchUrl(url, mode: LaunchMode.externalApplication);

  Future<void> _search(String name, String url) async {
    await Clipboard.setData(ClipboardData(text: pick.home));
    var opened = false;
    try {
      opened = await open(Uri.parse(url));
    } catch (_) {
      // Sin navegador disponible: se avisa abajo.
    }
    onNotice(
      opened
          ? '«${pick.home}» copiado. Pégalo en el buscador de $name.'
          : 'No se pudo abrir $name. «${pick.home}» quedó copiado.',
    );
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      for (final (slug, name, url) in bookmakers)
        Row(
          children: [
            Icon(
              switch (pick.book(slug)?.listed) {
                true => Icons.check_circle,
                false => Icons.schedule,
                null => Icons.help_outline,
              },
              size: 20,
              color: pick.book(slug)?.listed == true ? cancha : tintaSuave,
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    switch (pick.book(slug)?.listed) {
                      // La fuente usa para Melbet la misma lista que 1xBet.
                      true when slug == 'melbet' =>
                        'Probablemente ya está en Melbet',
                      true => 'Ya está en $name',
                      false => 'Aún no aparece en $name',
                      null => '$name sin revisar',
                    },
                    style: const TextStyle(fontWeight: FontWeight.w600),
                  ),
                  if (pick.book(slug)?.at case final at?)
                    Text(
                      'Revisado el ${kickoffLabel(at).replaceFirst(' · ', ' a las ')}',
                      style: const TextStyle(color: tintaSuave, fontSize: 12),
                    ),
                ],
              ),
            ),
            TextButton(
              onPressed: () => _search(name, url),
              child: Semantics(
                label: 'Buscar en $name',
                excludeSemantics: true,
                child: const Text('Buscar'),
              ),
            ),
          ],
        ),
    ],
  );
}
