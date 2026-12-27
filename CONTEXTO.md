# Contexto de Buenos Momios

Última actualización: 2026-12-12 (America/Mazatlan).

## Instrucción permanente del usuario

Mantener este archivo como memoria de trabajo. Leerlo antes de cada bloque de
trabajo y actualizarlo al terminar el bloque, cambiar de tarea o encontrar un
bloqueo. Registrar lo realmente verificado y el siguiente paso concreto.

### Preferencia permanente de recursos

El usuario indica que su laptop tiene poca RAM: limitar el consumo y aceptar
mayor tiempo de ejecución. Ejecutar una tarea pesada por vez, pruebas en serie,
sin agentes paralelos ni emuladores por defecto. Antes de aumentar un límite de
memoria, revisar el fallo concreto y la disponibilidad.

- Scripts Node: heap de 512 MiB; pruebas con `--test-concurrency=1`.
- Flutter: usar `flutter test --concurrency=1`; análisis y build por separado.
- Android: heap Java de 1 GiB (antes 8 GiB), metaspace 512 MiB, caché de código
  128 MiB, un trabajador, sin paralelismo/daemons persistentes, Kotlin in-process.
- Son límites del heap; no garantizan un límite total de RAM por proceso.
- Se revisó memoria disponible antes de los cambios: aproximadamente 1.5 GiB
  disponibles y swap prácticamente llena. Evitar comprobaciones pesadas innecesarias.
- Verificado: `npm test` pasó los tres archivos en serie con el límite Node de
  512 MiB. No se ha compilado Android con el nuevo perfil; no se iniciaron
  compilaciones ni emuladores para este cambio.

## Último objetivo completado

Continuar la app existente. Mejora seleccionada tras revisar el código: guardar
tandas e historial sin exigir notificaciones ni Firebase, incluyendo demo local.
El usuario no indicó una nueva función específica; esta elección es de implementación.

## Último bloque completado: varias APIs gratuitas de fútbol

El usuario solicita buscar muchas APIs gratuitas, integrarlas para ampliar la
información de partidos y buscar específicamente BeSoccer.

- Investigar planes y documentación oficial, distinguir planes gratis, muestras
  limitadas, históricos abiertos y pruebas temporales.
- Implementar consulta de partidos y detalles con varias fuentes, caché acotada,
  consultas en serie y errores por proveedor. No mezclar IDs ni duplicar datos
  de distintos proveedores dentro del modelo de probabilidades.
- Añadir una vista Flutter para consultar esa información y documentar cómo
  configurar las claves gratuitas; no crear cuentas ni contratar planes.
- BeSoccer: API oficial en `api.besoccer.com`, pero su uso se contrata y la
  documentación de acceso requiere registro. No se confirmó ningún plan público
  gratuito. Fuentes: https://api.besoccer.com/es/presupuestos y
  https://es.besoccer.com/legal . No inventar un endpoint ni usar APIs privadas.
- Confirmados: OpenLigaDB sin clave (ODbL), OpenFootball JSON sin clave (CC0),
  football-data.org gratis con token (10/min), API-Football gratis con clave
  (100/día, temporadas limitadas), Sportmonks gratis (Dinamarca/Escocia),
  TheSportsDB con muestras muy limitadas (buscar equipos con clave 123 devuelve
  solo Arsenal), ScoreBat free-feed con token (videos de al menos 7 días).
- Football-data.co.uk restringe el uso gratuito a personal/académico y descargas
  ligeras; no habilitar su descarga automática para esta app sin resolver el uso.
- Open-Meteo es complementaria de clima, gratis sin clave para uso no comercial.
  Falta decidir su utilidad real cuando haya coordenadas verificadas del estadio.
- Implementados transporte secuencial acotado (2 MB/respuesta), normalizadores,
  ocho adaptadores y servicio con caché LRU de 4 MB. Fuentes: OpenLigaDB,
  OpenFootball, football-data.org, API-Football, Sportmonks, TheSportsDB,
  AllSportsAPI y The Odds API (dominio correcto: the-odds-api.com).
- Nuevas rutas autenticadas `/api/football/{sources,matches,match}` y transporte
  compartido con los jobs existentes de football-data.org para respetar cuota.
  No se cambiaron el modelo ni las reglas de liquidación.
- Añadidas pruebas de los ocho adaptadores, normalización de marcadores,
  namespaces, validaciones, caché, cuotas, respuestas grandes y transporte en serie.
- Añadido `npm run check:football`: consultas reales públicas por defecto;
  `--configured` incluye claves configuradas y consume la cuota correspondiente.
- Vista Flutter «Partidos» y fichas implementadas con selector de fuente,
  competición, temporada/fecha, marcadores, estadísticas, alineaciones, eventos
  y cuotas cuando existen. API HTTP compartida con el dashboard; sin imágenes
  pesadas ni polling adicional. Modo demo sigue separado de datos reales.
- Pruebas de adaptadores aprobadas (6); primer fallo fue solo la precisión ISO
  de una aserción de fecha, ya corregida. Añadidas pruebas de ficha/reintento UI.
- Comprobaciones reales aprobadas: OpenLigaDB 306 partidos, OpenFootball 380 y
  TheSportsDB 15, incluyendo ficha individual. Sin usar claves privadas.
- Documentación `docs/APIS_FUTBOL.md` creada: 14 fuentes contrastadas, ocho
  conectores implementados, límites y pasos de configuración.
- Verificación final: cinco archivos de pruebas backend aprobados, nueve pruebas
  Flutter aprobadas y análisis sin incidencias. Incluye retorno a la lista,
  reintentos, fallos de fuente y comprobaciones de los ocho adaptadores.
- Añadido indicador de cantidad mostrada/total y reconocimiento de «Match
  Finished» de TheSportsDB. Formato aplicado y auditoría de secretos aprobada.
- `backend/.env` mantiene permisos 600; solo se añadieron cinco campos vacíos,
  sin modificar Supabase. No se configuraron cuentas ni se compraron planes.
- Fuentes operativas sin clave propia: OpenLigaDB, OpenFootball y muestra de
  TheSportsDB. Otras cinco requieren claves para probar su acceso real.
- Archivos principales nuevos: `backend/src/football/{http,normalize,providers,service}.js`,
  `backend/test/football.test.js`, `backend/scripts/check-football.js`,
  `mobile/lib/{football_models,football_screen}.dart`, `mobile/test/football_test.dart`
  y `docs/APIS_FUTBOL.md`. Se actualizaron app/config/API, dashboard y README.
- No hubo migraciones de base de datos, despliegue ni servidores persistentes.

## Última conexión completada: Supabase con singleton

El usuario informa que ya creó la base de datos/proyecto en Supabase y solicita
cómo proporcionar API o cadena de conexión para integrarla usando singleton.
El usuario ya proporcionó URL, clave pública, clave secreta y URL JWKS. No copiar
sus valores a este registro. El diagnóstico confirmó acceso a las ocho tablas
esperadas, incluida `saved_batches`; no fue necesario aplicar migraciones.
Se le indicó que rote la clave privada publicada en el chat.

- Verificado en el código: Flutter inicializa Supabase una vez en `main.dart`
  y comparte `Supabase.instance.client` en autenticación, API y dashboard; ya
  utiliza el singleton del SDK. No hace falta crear clientes por pantalla.
- Para empezar se necesitan Project URL y Publishable key, disponibles en
  Connect o Settings > API Keys. No se necesita una cadena PostgreSQL para la
  arquitectura actual basada en Supabase Auth y REST.
- Las claves privadas del backend deben configurarse en un `.env` local ignorado
  por Git o en el entorno del servidor; nunca en Flutter ni en este registro.
- Documentación oficial consultada:
  https://supabase.com/docs/guides/getting-started/api-keys
  https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys
- Implementado soporte de `SUPABASE_PUBLISHABLE_KEY` y
  `SUPABASE_SECRET_KEY` manteniendo compatibilidad con los nombres antiguos.
  Las claves `sb_secret_...` se envían únicamente en `apikey`; el Bearer se
  conserva para claves JWT antiguas. Los valores reales se configuraron solo
  en archivos locales ignorados por Git.

### Resultado de la conexión

1. Backend adaptado a claves nuevas y compatible con claves antiguas.
2. `Supabase.instance.client` sigue siendo el singleton compartido en Flutter.
3. Configurados `backend/.env` privado y `mobile/config.local.json` público.
4. Comprobados Auth, JWKS y ocho tablas con consultas sin filas.
5. API de lectura puede arrancar sin token de fútbol; el proveedor se inicializa
   cuando un job lo necesita. No se generaron datos ni tokens de fútbol ficticios.
6. Pruebas y análisis completados secuencialmente con el perfil de poca RAM.

Backend adaptado a claves nuevas/antiguas y proveedor de fútbol diferido.
`backend/.env` creado con permisos 600; `mobile/config.local.json` contiene solo
datos públicos y apunta a la API local, con HTTP permitido únicamente en debug.
Diagnóstico `npm run check:supabase` implementado sin leer filas. El primer
intento fue bloqueado por DNS del sandbox; el reintento con elevación aprobó
Auth HTTP 200, JWKS HTTP 200 (una clave pública) y acceso a las ocho tablas.
Flutter acepta la variable pública moderna y mantiene el singleton del SDK.
Formato aplicado y cuatro archivos de pruebas backend aprobados con concurrencia
1 y heap de 512 MiB. Análisis Flutter sin incidencias y 7 pruebas Flutter
aprobadas con concurrencia 1. Comprobados permisos 600 y ausencia de claves
privadas en el código, la documentación y la configuración Flutter.

Archivos principales de esta conexión: `backend/src/{config,repository}.js`,
`backend/test/{api,repository}.test.js`, `backend/scripts/check-supabase.js`,
`backend/package.json`, `backend/.env.example`, `mobile/lib/{main,api}.dart`,
`mobile/lib/connection_config.dart`, `mobile/test/connection_config_test.dart`,
`mobile/config.example.json`, `.gitignore` y los README. Los archivos con valores
reales son locales e ignorados; nunca copiar sus valores a esta memoria.

## Estado encontrado

- App móvil Flutter en `mobile/`; API Node.js ESM en `backend/`.
- Integraciones previstas: Supabase (autenticación y datos), proveedor de fútbol
  y Firebase (notificaciones). Existe modo demo.
- El modelo actual estima over 2.5 goles con Poisson y suavizado; declara que sus
  probabilidades aún no están calibradas.
- Las pruebas existentes esperan cuatro tickets de cuatro partidos, sin repetir
  partidos, con controles de datos antiguos y liquidación con resultados finales.
- Archivo abierto en el IDE: `backend/test/model.test.js`.
- No había documentación de continuidad; `mobile/README.md` era el texto inicial
  de Flutter. `docs/` y `tools/` estaban vacíos.
- (Resuelto 2026-11-06) `.git/` estaba vacío; ahora es un repositorio Git con
  remoto `origin` = https://github.com/angelgomezmoreno611-spec/App-Buenos-momios
  (público), rama `main`.

## Resultado del bloque

1. Implementados `saved_batches`, RLS, RPC idempotente y POST `/api/history`.
2. Implementados botón «Guardar tanda» y persistencia local de 14 tandas demo.
3. Pruebas de API, permisos, persistencia y navegación aprobadas.
4. Añadida prueba de migración de datos existentes y README de ejecución.
5. Verificaciones finales aprobadas y documentación de continuidad actualizada.

La suscripción de avisos también guarda la tanda para conservar el comportamiento
existente. Guardar una tanda por sí solo no suscribe a notificaciones.

Archivos principales cambiados: `backend/src/{app,repository}.js`,
`backend/test/{api,database}.test.js`, `supabase/migrations/002_saved_batches.sql`,
`mobile/lib/{api,dashboard}.dart`, `mobile/test/{widget_test,history_test}.dart`,
`README.md`, `mobile/README.md`, `AGENTS.md` y este archivo.

## Validaciones

- Backend final: `npm test` aprobó los cinco archivos (API, PostgreSQL/PGlite,
  modelo, repositorio y fútbol), incluidas compatibilidad de claves y cabeceras Auth.
- Perfil de poca RAM: `npm test` con heap Node de 512 MiB y concurrencia 1
  aprobado; nueva compilación Android pendiente. No se compiló Android ni se
  iniciaron emuladores durante la conexión Supabase.
- Node/npm no están en PATH; usar el directorio Node temporal indicado arriba.
- Flutter: análisis final aprobado sin incidencias. Requiere elevación por
  actualizaciones de caché del SDK fuera del proyecto.
- Flutter final: 9 pruebas aprobadas (2 de configuración, 2 de historial, 3 de
  interfaz original y 2 de partidos); formato aplicado. Verificados guardado,
  persistencia, HTTP local, fichas, datos demo y recuperación tras fallos.
- APIs públicas de fútbol: calendario y ficha individual comprobados con
  OpenLigaDB, OpenFootball y TheSportsDB. Otras cinco fuentes: adaptadores
  comprobados con respuestas simuladas; falta acceso real de sus cuentas.
- Supabase real: Auth 200, JWKS 200 y ocho tablas accesibles con `limit=0`.
  No se crearon usuarios, no se consultaron filas ni se modificó la base real.
- Secretos: permisos 600 en el archivo privado; valores ausentes de archivos
  de código/documentación y del JSON público de Flutter; exclusiones Git presentes.
- PostgreSQL: 6 pruebas aprobadas, incluida migración del historial existente.
- Build demo web del bloque anterior aprobado: `mobile/build/web/`. Aviso de fuentes Cupertino
  no incluidas, sin impedir la compilación; la app utiliza Material Icons.
- SDK Flutter: `/tmp/buenos-momios-flutter/bin/flutter` (enlace al SDK instalado).
  Dependencias disponibles en `PUB_CACHE=/tmp/buenos-momios-pub-cache`.

## Próximo paso exacto

El bloque de investigación e integración está terminado. Para abrir la app, arrancar
`npm run dev` desde `backend/` y, en otra terminal, ejecutar desde `mobile/`:
`flutter run -d web-server --web-port=8080 --dart-define-from-file=config.local.json`.
Abrir **Partidos**. Hay tres fuentes disponibles sin claves propias; la demo
muestra solo datos inventados. Cobertura y configuración: `docs/APIS_FUTBOL.md`.
Los detalles de PATH y arranque están en `README.md`.

El siguiente paso opcional es configurar claves gratuitas de las cinco fuentes
restantes en `backend/.env` y ejecutar `npm run check:football -- --configured`.
Para generar tickets reales sigue siendo necesario `FOOTBALL_DATA_TOKEN`.
Después verificar el flujo con una cuenta de usuario. La clave Secret compartida en el
chat debe rotarse en Supabase y reemplazarse localmente; no se rotó por el agente.
No se dejaron servidores activos ni se desplegó el proyecto.

## Pendientes del producto

- Probar inicio de sesión, guardado e historial con una cuenta de usuario real.
  La conectividad y presencia de tablas ya se comprobaron; los flujos se probaron
  con API simulada y PostgreSQL embebido, sin crear cuentas reales.
- Completar `FOOTBALL_DATA_TOKEN` para habilitar jobs de generación/liquidación.
- Completar configuración nativa Firebase (incluida integración Gradle en Android)
  y probar avisos en Android/iOS. No se comprobó ningún envío real.
- Validar/calibrar el modelo con históricos temporales válidos; no hay conjunto
  real de backtest en el repositorio.
- Si se continúa sin servicios externos, siguiente mejora local sugerida:
  reforzar validación de históricos incompletos o fechas inválidas en `model.js`
  con pruebas que impidan contaminar el pronóstico.

## Historial de esta sesión

- 2026-11-05: inspección inicial; creado este registro y la instrucción persistente
  de consultar y actualizarlo en `AGENTS.md`.
- 2026-11-05: leídos modelo, generador, repositorio, proveedor, jobs, migración,
  pruebas, autenticación y servicio de avisos; localizados SDK temporales.
- 2026-11-05: pruebas iniciales del backend aprobadas; confirmado que el historial
  depende de avisos. Iniciado desarrollo del guardado independiente.
- 2026-11-05: añadidas migración 002, API de guardado y pruebas de acceso,
  idempotencia, aislamiento de usuarios y separación de avisos.
- 2026-11-06: pruebas nuevas del backend aprobadas; implementado guardado en
  Flutter, historial demo persistente (14 tandas) y pruebas de persistencia/UI.
- 2026-11-06: 5 pruebas Flutter aprobadas; añadida prueba de migración con datos
  anteriores y ajustado el texto para distinguir resultados demo de reales.
- 2026-11-06: documentados arranque, configuración, guardado, migración y límites;
  corregido el detalle de estilo indicado por Flutter.
- 2026-11-06: 6 pruebas PostgreSQL aprobadas y demo web compilada; añadida
  comprobación de guardado con los privilegios reales de service_role.
- 2026-11-06: cerrado el bloque con backend, 5 pruebas Flutter y análisis estático
  aprobados; memoria e instrucciones de ejecución actualizadas.
- 2026-11-06: usuario creó Supabase; revisada conexión existente y documentación
  oficial para indicarle los datos necesarios. Sin cambios de código ni nuevas
  pruebas; quedan pendientes URL, clave pública y estado de migraciones.
- 2026-11-06: usuario solicita bajo consumo de RAM. Registrada la preferencia en
  AGENTS y contexto; ajustados scripts Node, perfil Gradle y comandos de pruebas
  Flutter en la documentación. La integración Supabase sigue pendiente de datos.
- 2026-11-06: comprobadas pruebas backend con el perfil de poca RAM, todas
  aprobadas. Este ajuste está terminado; siguiente paso: datos de Supabase.
- 2026-11-06: recibidos datos Supabase; iniciado bloque de integración real.
  Credenciales excluidas de documentación; se recomienda rotar la clave secreta.
- 2026-11-06: creados archivos locales de configuración; adaptados backend y
  Flutter, añadido diagnóstico de solo lectura y pruebas de cabeceras/configuración.
- 2026-11-06: diagnóstico real aprobado (Auth, JWKS y ocho tablas); cuatro
  archivos de pruebas backend aprobados; actualizado README para conexión local.
- 2026-11-06: conexión completada; análisis sin incidencias, 7 pruebas Flutter
  aprobadas y comprobación de secretos aprobada. Sin despliegue ni cambios a la
  base real. Pendientes token de fútbol, prueba con cuenta y rotación de clave.
- 2026-11-06: investigadas 14 fuentes e implementados ocho conectores de fútbol,
  vista Partidos y fichas. Comprobadas tres fuentes reales, cinco archivos de
  pruebas backend y nueve pruebas Flutter. Memoria, cuotas y caché acotadas;
  documentación de BeSoccer y accesos gratuitos actualizada.
- 2026-11-06: creado `CLAUDE.md` (comandos, arquitectura y reglas de poca RAM
  resumidas de AGENTS/README). Solo documentación; sin cambios de código ni pruebas.
- 2026-11-06: inicializado Git y subido el proyecto a GitHub (repo público,
  rama `main`, commit inicial). Verificado antes de subir: `backend/.env` y
  `mobile/config.local.json` ignorados; escaneo sin claves ni valores privados.
- 2026-11-06: despliegue en Vercel (proyecto `backend`, Root Directory `backend`,
  dominio https://backend-angelgomezmoreno611-specs-projects.vercel.app). Usuario
  desactivó Vercel Authentication. Error 500 FUNCTION_INVOCATION_FAILED en todas
  las rutas: Vercel detectaba un preset de servidor. Corregido con
  `"framework": null` en `backend/vercel.json` (commit 8a7dbba); verificado `/` 404
  y `/api/*` llegando al código. Pendiente: la API responde 503 por variables de
  entorno faltantes/incorrectas en Production; el usuario debe revisarlas y hacer
  Redeploy. Siguiente paso: comprobar `/api/health` = {"ok":true,"mode":"live"}.
- 2026-11-06: `backend/api/index.js` ahora responde en el 503 `revisar: [...]`
  con los NOMBRES de variables que faltan (nunca valores). 35/35 pruebas backend
  aprobadas; subido a GitHub. Verificado en producción: Vercel no ve ninguna de
  SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY ni CRON_SECRET aunque
  el usuario hizo Redeploy. Pendiente: que las agregue en el proyecto `backend`
  para el entorno Production y vuelva a desplegar.
- 2026-11-06: API desplegada y verificada en producción
  (https://backend-angelgomezmoreno611-specs-projects.vercel.app):
  `/api/health` 200 {"ok":true,"mode":"live"}; rutas de usuario 401 sin sesión;
  `/api/jobs/settle` 401 sin CRON_SECRET. No se ejecutaron jobs reales.
  Pendientes: rotar la clave Secret de Supabase (expuesta en el chat dos veces),
  compilar la app con API_URL de Vercel, ALLOWED_ORIGIN si se usa web,
  FOOTBALL_DATA_TOKEN y programar jobs con `supabase/schedule.example.sql`.
- 2026-11-06: `mobile/config.local.json` (ignorado por Git) apunta ahora a la API
  de Vercel; se quitó ALLOW_LOCAL_API. Para volver al backend local: API_URL
  `http://localhost:3000` + `"ALLOW_LOCAL_API": "true"`. Comprobado: el preflight
  CORS desde `http://localhost:8080` no devuelve Access-Control-Allow-Origin; para
  usar la app web local falta `ALLOWED_ORIGIN=http://localhost:8080` en Vercel
  (Production) + Redeploy. Android/iOS no necesitan CORS.
- 2026-11-06: detectado que CRON_SECRET en Vercel contenía la URL pública de
  JWKS. Con Vercel CLI (temporal en el scratchpad de la sesión, proyecto
  vinculado en `backend/.vercel/`, ignorado) se reemplazaron CRON_SECRET y
  SUPABASE_SECRET_KEY por los valores de `backend/.env` como Sensitive, se añadió
  ALLOWED_ORIGIN=http://localhost:8080 y se redesplegó. Verificado: health 200,
  CORS permite localhost:8080 y `/api/jobs/settle` rechaza la URL pública (401).
  Alias extra de Vercel: https://backend-sable-six-36.vercel.app.
  Pendiente: rotar la clave Secret de Supabase (expuesta tres veces) y probar
  inicio de sesión en la app web.
- 2026-11-06: APK release arm64 compilado (`flutter build apk --release
  --target-platform android-arm64 --dart-define-from-file=config.local.json`,
  ~5 min, 18.4 MB) con el perfil de poca RAM: Java llegó a ~2.4 GB RSS y quedaron
  ~100 MB libres (cerrar el navegador ayuda). Firmado con clave debug.
  Instalado con adb en el Poco F7 (model 25053PC47G; requirió activar
  "Instalar vía USB" en HyperOS) y la app arranca sin errores en logcat.
  Flutter migró `minSdk = 23` a `flutter.minSdkVersion` en build.gradle.kts.
  JDK: /home/angel/jdk/jdk-17.0.21+9 (configurado en Flutter); adb en
  ~/Android/Sdk/platform-tools (no está en PATH). Pendiente: el usuario debe
  probar inicio de sesión, tickets y Partidos en el teléfono.
- 2026-11-07: investigada la app Bullet (Bullet Bet Predictions, bulletpredictions.com,
  desarrollador Giovanni Pecoraro). Sin API pública ni licencia de datos; sus
  términos (/terms, sección 4) prohíben scraping/bots, copiar, redistribuir y uso
  comercial. No integrar ni extraer sus datos. Sin cambios de código.
- 2026-11-07: pasos 1-2 del plan "el modelo aprende de datos abiertos".
  Nuevo `backend/scripts/import-openfootball.js` (`npm run import:openfootball`):
  descarga en serie 2019-20..2024-25 de en.1, es.1, de.1, it.1 y fr.1 (CC0) y
  normaliza al formato del backtest en `backend/data/openfootball.json` (ignorado).
  10.687 partidos con marcador. Ids de equipo unificados (sufijos FC/CF… y tabla
  de alias por liga); auditado: 20/18 equipos por temporada y sin cortes falsos.
  Supuestos: horas como UTC (sin zona en origen) y availableAt = kickoff + 3 h.
  Prueba nueva `test/import-openfootball.test.js` (2/2 aprobadas).
  Backtest del modelo actual (27 s, heap 512 MiB), comprobado:
  8.776 evaluados; Brier 0.2455 vs 0.2471 de la tasa de la liga (mejora ~0.7%,
  señal débil); log loss 0.684. Con p>=0.65: 767 partidos, acierto 64.9%.
  Fiabilidad: bien en el centro, sobreconfiado en extremos (pred. 0.37 → real
  0.45; pred. 0.73 → real 0.66). Un ticket de 4 partidos a ~65% acierta ~18%
  (0.65^4), suponiendo independencia.
  Siguiente paso propuesto (paso 3, sin hacer): calibrar con temporadas
  2019-20..2023-24 y validar en 2024-25; ajustar umbral y mostrar el acierto
  histórico en la app.
- 2026-11-07: paso 3 (calibración). `model.js` devuelve `rawProbability` y admite
  `CALIBRATION` (Platt sobre logit); nuevo `npm run calibrate`. Ajuste con
  2019-20..2023-24 (7.276 partidos): a=0.065, b=0.672. Validación 2024-25 (1.500):
  Brier sin calibrar 0.2422 vs calibrado 0.2428 → la calibración NO mejora fuera
  de muestra; se deja `CALIBRATION = null` (modelo sin cambios de comportamiento).
  En 2024-25 sin calibrar: umbral 0.65 → 154 picks, acierto 65.6%; 0.60 → 409,
  64.1%; 0.55 → 721, 61.4%. Ticket estimado (independencia): 2 partidos ~43%,
  3 ~28%, 4 ~18.5%. Única sobreconfianza clara: pred. 0.73 → real 0.62 (42 casos).
  37/37 pruebas backend aprobadas. Siguiente paso propuesto: mejorar la
  discriminación (vida media, prior, pesos Poisson/empírico) con validación
  temporal, y mostrar en la app el acierto histórico y la probabilidad del ticket.
- 2026-11-07: búsqueda de parámetros (`npm run tune`, 36 configs × pesos,
  selección solo con 2023-24, prueba 2024-25, conjunto común de 730/796
  partidos). Mejor en validación (vida media 365 d, 38 juegos, prior 8, solo
  empírico) EMPEORÓ en prueba: Brier 0.2460 vs 0.2422 del actual. Conclusión:
  diferencias = ruido; se mantienen DEFAULT_PARAMS (90 d, 20, 8, 0.8). Mejorar de
  verdad requiere información nueva (p. ej. cuotas del mercado), no reajustar.
  `predict` acepta `params` (por defecto los actuales; sin cambio de conducta).
  Añadido `MODEL_EVIDENCE` (2024-25, 5 ligas, umbral 0.65, 154 picks, 65.6%) al
  lote solo si minProbability = 0.65; texto de aviso actualizado.
  App: tarjeta y detalle muestran "~1 de cada N"; detalle y "Cómo funciona"
  muestran la evidencia; se quitaron textos obsoletos (75%, "sin calibrar").
  Verificado: 38/38 pruebas backend, `flutter analyze` sin incidencias y 11/11
  pruebas Flutter (nuevo `test/evidence_test.dart`).
- 2026-11-07: APK con la nueva interfaz compilado (129 s) e instalado en el Poco
  F7; arranca sin errores en logcat. API en Vercel redesplegada desde GitHub y
  `/api/health` OK. adb detenido. La evidencia aparecerá en lotes generados a
  partir de ahora (requiere FOOTBALL_DATA_TOKEN para generar lotes reales); los
  lotes antiguos muestran el texto genérico.
- 2026-11-07: durante esa compilación el kernel mató Brave por falta de memoria
  (OOM 15:08) y la sesión de VS Code se reinició; el APK sí terminó (exit 0).
  Reinstalado el mismo APK (verificado que contiene los textos nuevos). Para
  compilar: cerrar el navegador antes; con caché de Gradle ya caliente tarda
  ~2 min. Si se compila de nuevo, no iniciar nada más en paralelo.
- 2026-11-07: FOOTBALL_DATA_TOKEN configurado (validado HTTP 200) en
  `backend/.env` (600) y en Vercel como Secret; redesplegado. Job generate
  ejecutado en producción: lote 2026-11-07 creado con 0 tickets. Causa
  comprobada: 32/33 partidos rechazados por "Muestra insuficiente" porque
  `provider.js` solo descarga la temporada actual (iniciada en agosto; ~5 juegos
  por condición). El backtest sí usaba la temporada anterior (ventana de 400
  días), así que producción no coincide con lo evaluado. Comprobado: el plan
  gratuito devuelve la temporada anterior (PL 2025: 380 terminados).
  Límite: 10 peticiones/min, así que no cabe descargar 16 temporadas en cada
  generación. Propuesta pendiente de aprobar: migración 003 con tabla de
  histórico + job que guarda la temporada anterior una sola vez + generador que
  combina ambos.
- 2026-11-07: implementado histórico de temporadas anteriores.
  Migración `003_match_history.sql` (tablas `match_history` e `history_seasons`,
  RLS sin políticas, solo service_role). Nuevo job `/api/jobs/history`: calcula
  la temporada anterior (`previousSeason`), descarga 1 petición por liga
  pendiente (máx. 8 por ejecución) y la guarda; la marca de temporada se escribe
  al final. `generate` lee `match_history` (ventana 400 días, ligas configuradas,
  paginación de 1000) y lo combina sin duplicar con la temporada actual.
  `schedule.example.sql` añade history a las 12:50 UTC. Verificado: 42/42
  pruebas backend (incluye migración en PGlite). PENDIENTE del usuario: aplicar
  003 en Supabase (SQL Editor) y borrar el lote vacío del 2026-11-07
  (786789d2-c527-4845-9331-28fc8fb1bb19) para regenerar hoy. Después: ejecutar
  history, esperar >70 s y ejecutar generate.
- 2026-11-07: el usuario aplicó la migración 003 y borró el lote vacío.
  Job history en producción: temporada 2025 guardada en las 8 ligas
  (PL 380, PD 380, BL1 306, SA 380, FL1 305, DED 306, PPL 306, ELC 556;
  2919 partidos, remaining 0). Job generate: lote
  c7086606-0fe6-47fb-821e-e5112abfc04c (día 2026-11-07, partidos del 08-11) con
  **1 ticket** (conjunta estimada 0.23): Cambuur-PSV 0.761, Freiburg-Union
  Berlin 0.699, Köln-Leverkusen 0.660, AZ-Groningen 0.653. 4 elegibles; de 30
  rechazados, 25 por probabilidad < 0.65 y solo 5 por muestra insuficiente
  (antes eran 32/33). Comprobado: la falta de muestra quedó resuelta; tener
  pocos tickets es el umbral 0.65 funcionando, no un fallo.
  Pendiente: programar los crons (history 12:50, generate 13:00 UTC, etc.).
- 2026-11-08 (UTC): el usuario ejecutó en Supabase el SQL de programación
  (pg_cron + pg_net + Vault con `buenos_momios_api_url` y
  `buenos_momios_cron_secret`). Activos: momios-history 12:42, momios-generate
  13:00, momios-settle :05/:20/:35/:50 (UTC). notify no se programó porque
  Firebase no está configurado. Comprobado en logs de Vercel: POST
  /api/jobs/settle a las 06:05:00 UTC respondió 200. history se movió a 12:42 en
  `schedule.example.sql` para no coincidir con settle a las 12:50 (lock de 70 s).
  El archivo temporal con el secreto se borró.
  Opciones de cobertura presentadas (sin decidir): A) añadir BSA y CLI (incluidas
  en el plan gratuito de football-data.org); B) CSV de football-data.co.uk para
  validar Brasil/México; C) Wikipedia para Honduras/Costa Rica; D) carga manual;
  E) scraping descartado por términos de uso.
- 2026-11-08: añadido Brasileirão (BSA) a football-data.org: hasta 9 ligas,
  temporada de año natural en `previousSeason(now, league)`, liga vacía = aviso.
  FOOTBALL_COMPETITIONS actualizado en Vercel y `.env`; history cargó BSA 2025
  (380). 45/45 pruebas. Libertadores NO añadida: el modelo filtra historial por
  competición y en una copa ningún equipo llega a 6 partidos por condición.
  Fuentes revisadas sin API de pago: football-data.co.uk (CSV gratis: MEX, ARG,
  USA, BRA... con resultados de todas las temporadas, con días de retraso, y
  `new_league_fixtures.csv` con próximos partidos, horas en Europe/London);
  Wikipedia ES tiene calendario y resultados de Honduras (Apertura 2026, tablas
  por jornada con rowspan); Costa Rica no tiene página de la temporada actual.
  Backtest (scratchpad, mismo modelo, umbral 0.65): Liga MX 68 picks en 14 años,
  57% acierto, Brier peor que la referencia → no apta; Argentina 2 picks (liga de
  pocos goles); Brasil 8 picks, 50% → BSA aportará muy pocos; MLS 592 picks, 67%
  (2024: 66%, 2025: 74%, 2026: 70%) → apta, pero ahora está en playoffs (posible
  prórroga) y vuelve en febrero. Módulo `src/csvleagues.js` creado y probado,
  AÚN NO conectado a config/jobs. Pendiente decisión del usuario.
- 2026-11-08: ligas extra vía CSV de football-data.co.uk. Comprobado en
  contact.php: uso solo personal/académico, NO comercial, descarga automática
  máx. 2 veces/semana. Diseño: job `/api/jobs/csv` (mar y vie 12:27 UTC) registra
  el intento en `csv_sync_runs` y se niega si ya hubo 2 en 7 días; guarda
  próximos partidos y resultados (400 días) en `csv_matches` (migración 004).
  generate/settle solo leen la tabla y toleran que no exista (aviso, sin fallo).
  Backtest por liga (2022-07 a 2026-11, umbral 0.65; script en scratchpad):
  activadas NOR 157 sel./75.8%, SWE 50/74%, CHN 149/72.5%, SWZ 149/69.8%,
  T1 71/66.2%, DNK 56/64.3%, USA 592/67.2% (MLS sin nov-dic por playoffs).
  Rechazadas: D2 55.6%, B1 53.2%, AUT 54.2%, POL 57.9%, FIN 62.9% (borde);
  muestra insuficiente: F2, I2, SP2, G1, ROU, JPN, IRL, SC0-SC3. Supuesto: hay
  sesgo de selección al elegir las mejores de 22 ligas. Liga MX, ARG y BSA
  rinden mal con este modelo (ver entrada anterior). 50/50 pruebas.
  Descargas de hoy para el backtest: ~80 archivos (manual, investigación); no se
  ejecutó el job csv para no gastar el cupo semanal: la primera descarga
  automática será el martes 2026-11-10. Comprobado: migración 004 aplicada
  (tablas vacías accesibles vía REST) y `momios-csv` activo ('27 12 * * 2,5')
  junto a generate, history y settle. Próximo paso: el martes 10 revisar
  `csv_sync_runs`, filas en `csv_matches` y la tanda de las 13:00 UTC.
- 2026-11-08: backtests de rentabilidad con cuotas de cierre (CSV ya descargados,
  sin descargas nuevas; scripts en scratchpad `bt-dc.mjs` y `bt-ou.mjs`).
  Doble oportunidad (25 ligas, 60 867 predicciones): Brier modelo 0.2086 vs
  mercado 0.1990; ROI −5% a −7% en todos los umbrales; cuando el modelo difiere
  ≥5 pt del mercado, ROI −12%. Ticket de 4 a ≥0.80: ~53% de acierto, ~−14%.
  Decisión recomendada: NO añadir doble oportunidad.
  Over 2.5 (11 divisiones "main" con cuotas: B1, D2, F2, G1, I2, SC0-3, SP2, T1;
  10 796 predicciones desde 2022-07): Brier modelo 0.2483 vs mercado 0.2411.
  Selecciones ≥0.65: 350, acierto 60.6% (el mercado ya esperaba 61.9%), cuota
  media 1.54, ROI −8.5% (−5.0% con la mejor cuota). T1 (activada): ROI −7.2%.
  Tickets de 4 simulados: 87, acertados 11.5%, ROI −44%. Seleccionar por
  probabilidad del mercado ≥0.65 acierta más (71.8%) pero ROI −2.4%.
  Comprobado: el modelo no tiene ventaja sobre las casas en estas ligas.
  NO medido: las 8 ligas de producción (PL, PD, BL1, SA, FL1, DED, PPL, ELC)
  porque no hay cuotas en disco; supuesto razonable: mercados aún más eficientes.
- 2026-11-08: cambio de producto pedido por el usuario: over 1.5 y tickets de 6.
  Backtest over 1.5 (2022-07 a hoy, umbral 0.80; script `bt-o15.mjs` en
  scratchpad): PL 522 sel./85.1%, BL1 575/84.7%, FL1 239/86.2%, LaLiga 76/76.3%,
  Serie A 80/70.0% (excluidas), Brasil 57/82.5%. Brier ≈ referencia de liga: el
  modelo aporta poco sobre la tasa base; elige sobre todo ligas goleadoras.
  Sin cuotas de over 1.5 en las fuentes: NO se pudo medir rentabilidad. Con
  6 partidos de ~85%: ~38% de tickets acertados (si fueran independientes).
  Ligas CSV para over 1.5 (≥100 sel. y ≥80%): USA, NOR, SWZ, CHN, T1, B1, MEX,
  SWE, DNK, SC0, FIN, SC2, SC3, POL (Liga MX entra en over 1.5).
  Código: `overLine`/`predict(..., {line})`, `MARKETS` y `MARKET_BLOCKED` en
  tickets.js, `resultOf(match, market)`, settle lee `market` de cada selección,
  config `TICKET_MARKET` (OVER_1_5), `TICKET_LEGS` (6), umbral por defecto según
  mercado. Eliminado MIN_PROBABILITY=0.65 de Vercel y `.env`. Migración 005:
  `tickets.legs` (4|6), mercado OVER_1_5, publish/apply_results por tamaño.
  App: lee `line`/`legs` del lote (lotes antiguos: 2.5 y 4). 53/53 backend,
  12/12 Flutter, analyze limpio. PENDIENTE: usuario aplica 005 ANTES de las
  13:00 UTC del 2026-11-09 (si no, publish_batch rechaza el lote de 6); compilar
  e instalar la app nueva en el Poco F7.
- 2026-11-08: comprobado que la migración 005 está aplicada (columna
  `tickets.legs` accesible vía REST). APK release arm64 recompilado con Brave
  cerrado (~23 s con caché caliente, 18.4 MB) e instalado en el Poco F7
  (lastUpdateTime 2026-11-08 10:07:47, app abierta). El primer lote over 1.5 / 6
  partidos se generará el 2026-11-09 a las 13:00 UTC.
- 2026-11-08: lote del día regenerado (el de over 2.5 tenía 0 tickets; el
  usuario autorizó borrarlo): b8d47d65… con 0 tickets en over 1.5/6 porque solo
  había 7 partidos en las próximas 72 h (domingo tarde + parón de selecciones
  9-17 nov). API-Football: clave del usuario guardada en `backend/.env`
  (API_FOOTBALL_KEY; quedó escrita en el chat, recomendar regenerarla). Plan Free
  comprobado: 100/día y SIN temporada actual ("Free plans do not have access to
  this season, try from 2022 to 2024") → no sirve para tickets. Backtest con
  2022-2024 (12 consultas, script `bt-af.mjs`): tasas over 1.5/over 2.5 y
  selecciones ≥0.80 en over 1.5: Honduras 72.4%/48.2%, 57 sel. 71.9%; Costa Rica
  72.7%/48.9%, 91 sel. 79.1%; Guatemala 67.7%/44.6%, 23 sel. 73.9%; El Salvador
  70.2%/42.8%, 23 sel. 73.9%. Ninguna alcanza el criterio (≥80%); son ligas de
  menos goles que las europeas activadas. No se recomienda pagar Pro para ellas.
- 2026-11-08: el usuario pidió actualizar los tickets a medianoche de Mazatlán
  (UTC-7 fijo). Nuevo horario: momios-generate '1 7 * * *' (00:01 local, para que
  `dayKey` ya sea el día nuevo) y momios-history '42 6 * * *' (23:42 local).
  settle y csv sin cambios. Actualizado `schedule.example.sql`; el usuario debe
  aplicar el cambio con `cron.alter_job` en Supabase.
- 2026-11-08: fuentes gratuitas extra. OpenFootball 2026-27 solo tiene ligas ya
  cubiertas (no añade partidos), pero sirvió para validar ligas de producción sin
  medir, over 1.5 ≥0.80 (script `bt-extra.mjs`): Championship 193 sel./80.8%,
  Eredivisie 617/87.7%, Portugal 163/81.6% → se mantienen. 3. Liga (OpenLigaDB,
  2021-2026): over 1.5 437 sel./81.2% → activada; over 2.5 118/57.6% → no.
  Implementado `src/openliga.js` (ODbL con atribución en la tanda), generate y
  settle con fallo tolerante. 56/56 pruebas. Prueba real: 411 partidos de
  historial; la 3. Liga vuelve el 20-22 nov tras el parón.
- 2026-11-08: pedido del usuario: usar todas las fuentes gratuitas y añadir "El
  arriesgado del día" (2 over 3.5 + 2 over 2.5). Backtest over 3.5 (30 ligas,
  2022-07 en adelante, `bt-o35.mjs`): ≥0.40 3246 sel./42.1%, ≥0.45 1143/47.1%,
  ≥0.50 334/48.8% (modelo algo sobreconfiado). Elegido mínimo 0.40 para 3.5 y
  0.65 para 2.5; el ticket toma los 2 mejores de cada mercado entre los partidos
  libres tras los tickets normales. Estimación ≈ 0.45²·0.63² ≈ 8% (1 de cada 12).
  Modelo: línea 3.5; MARKETS con OVER_3_5; migración 006 (tickets.kind, ordinal
  hasta 5, mercado OVER_3_5, máx. 4 normales + 1 arriesgado). Si publish falla con
  el arriesgado, se reintenta sin él. Ligas CSV over 1.5: añadidas G1 (77/89.6%) e
  IRL (43/83.7%) bajando el mínimo de selecciones a 40. No añadidas: CL/WC/EC de
  football-data.org (copas: el modelo usa historial de la misma competición),
  2. Bundesliga (79.4%, bajo el corte). App: ticket arriesgado aparte con borde
  naranja. 59/59 backend, 13/13 Flutter, analyze limpio. PENDIENTE: usuario aplica
  006 y se recompila la app.
- 2026-11-08: comprobado que la migración 006 está aplicada (`tickets.kind`
  accesible). APK recompilado con Brave cerrado (24 s) e instalado en el Poco F7
  con soporte del ticket arriesgado.
- 2026-11-08: descubrimiento de partidos con API-Football gratis. Comprobado:
  `fixtures?date=` funciona solo de ayer a mañana (1242 partidos hoy, 330 ligas);
  `last`, temporadas actuales y fechas viejas bloqueados; `predictions?fixture=`
  SÍ funciona (promedios casa/fuera de la temporada + últimos 5). Límites: 10/min,
  100/día. Método "forma reciente" (70% temporada casa/fuera + 30% últimos 5,
  Poisson) medido en 25 660 partidos de 30 ligas (`bt-form.mjs`): over 1.5 ≥0.80
  82.0%, ≥0.85 2135 sel./84.7%; over 2.5 ≥0.65 63.2%; over 3.5 ≥0.45 43.0%.
  Umbrales para ligas nuevas (no validadas): 0.85 / 0.65 / 0.45.
  Implementado: `src/apifootball.js`, `src/discover.js` (job sin lock, ≤6
  consultas por ejecución con 6.5 s entre ellas, presupuesto 85/día en
  `af_usage`, listas una vez por día, prioriza ligas por `af_league_rates`),
  migración 007 (`af_matches`, `af_usage`, vista `af_league_rates`), generate y
  settle integrados, excluye las 26 ligas ya cubiertas (ids verificados con
  /leagues?current=true), copas, amistosos, juveniles y eliminatorias.
  API_FOOTBALL_KEY añadida a Vercel (sensible). 65/65 pruebas. Consultas AF
  gastadas hoy en pruebas: ~22. PENDIENTE usuario: migración 007 y cron
  `momios-discover`.
- 2026-11-15: pedido del usuario: solo 4 tickets al día, 3 over 2.5 de 4 partidos +
  "La soñadora" (6 over 2.5). Implementado: por defecto `TICKET_MARKET=OVER_2_5`,
  `TICKET_LEGS=4`, nuevo `TICKET_COUNT=3` (1-4); `dreamerTicket` (kind `dreamer`,
  6 selecciones ≥0.65 con partidos libres; `TICKET_DREAMER=false` la apaga). "El
  arriesgado del día" ya no se genera (la base y la app siguen leyendo tandas
  antiguas con `risky`). Al pasar a over 2.5 cambian solas las ligas: CSV las
  validadas para 2.5 y la 3. Liga (OpenLigaDB) queda fuera (solo validada en 1.5).
  Migración `008_dreamer_ticket.sql` (kind `dreamer`, 6 partidos, máx. 1 ticket
  especial por tanda); sin ella, generate publica sin La soñadora. Comprobado:
  66/66 backend, 14/14 Flutter, analyze limpio. Demo: 3 tickets + soñadora 12%.
  Estimación real: ≈0.63^6 ≈ 6% (1 de cada 16), supuesto según backtest over 2.5.
  PENDIENTE: aplicar 008 en Supabase; revisar que Vercel no tenga
  TICKET_MARKET/TICKET_LEGS viejos (OVER_1_5/6) que anulen el nuevo valor por
  defecto; subir a GitHub para que Vercel despliegue; recompilar el APK.
- 2026-11-15: StatArena: el usuario dio una clave (guardada como
  STATARENA_API_KEY en `backend/.env`, 600; quedó escrita en el chat, conviene
  regenerarla). Comprobado en su documentación pública: API en "early access", el
  host es un marcador (`https://{endpoint}.statarena-api.com/v1`, cabecera
  `X-API-Key`), partidos por fecha requieren plan Basic. No integrada: falta que el
  usuario dé el host exacto y su plan desde su panel.
- 2026-11-15: `/tmp` se había borrado (Node y Flutter perdidos). Reinstalados en
  `~/.local/opt`: Node 22.23.4, Flutter 3.35.7 (3.47 cambiaba `pubspec.lock` y
  rompía 2 pruebas de widgets por un shader) y Supabase CLI 2.122.0
  (`~/.local/bin/supabase`, checksums verificados). PENDIENTE usuario:
  `supabase login` y `supabase link` (contraseña de la base); ojo: las
  migraciones 001-007 se aplicaron a mano, así que hay que marcarlas con
  `supabase migration repair --status applied` antes de `db push`.
- 2026-11-15: Supabase CLI vinculada (`supabase link`, proyecto
  vbxnbhajqcohgpzyeeli; `supabase/.temp/` ignorado). `db dump` no sirve (pide
  Docker), pero `migration list/repair` y `db push` sí. Comprobado: la base no
  tenía historial de migraciones y la 007 estaba a medias (tablas sí, vista
  `af_league_rates` no). 007 hecha idempotente (prueba nueva que la reaplica).
  Con autorización del usuario: `migration repair --status applied 001-006` y
  `db push` de 007 y 008. Verificado: historial 001-008 aplicado, vista 200,
  anon sin acceso a af_matches (42501), publish_batch rechaza una soñadora de 4
  ("La soñadora necesita seis partidos") sin dejar lote. Desde ahora las
  migraciones nuevas se aplican con `supabase db push --linked`.
  PENDIENTE: revisar TICKET_* en Vercel, commit + push, recompilar APK.
- 2026-11-15: botón "Actualizar" en la app (`mobile/lib/updater.dart`): consulta
  los releases `app-vN` de GitHub (repo público), compara N con `APP_BUILD`
  (dart-define) y abre la descarga del APK con url_launcher (Android pide
  confirmar la instalación). Búsqueda silenciosa al abrir (solo modo real) y
  manual con el ícono de la barra; insignia verde si hay versión nueva.
  `tools/release-apk.sh "notas"` compila arm64 con build N+1, publica el release
  con `gh` y, si el Poco F7 está por USB, lo instala con adb. Firma: clave debug
  de ~/.android/debug.keystore (debe ser la misma siempre, o Android rechaza la
  actualización). Título de la barra flexible (con dos íconos se desbordaba en
  390 px). Comprobado: 17/17 Flutter, analyze limpio.
- 2026-11-15: Vercel CLI 65.9.0 (`~/.local/bin/vercel`, envoltorio con Node 22 y
  heap 512 MiB); ya había sesión del usuario y `backend/.vercel` vinculado.
  Comprobado: en Production NO existen TICKET_* (rige el valor por defecto
  nuevo) y el despliegue del commit 2239ef6 está Ready.
- 2026-11-15: StatArena: el usuario regeneró la clave (plan Free); reemplazada en
  `backend/.env` (600). Comprobado: statarena-api.com y www responden con la web
  (HTML), api.statarena-api.com no existe; la documentación solo da el host de
  ejemplo `{endpoint}.statarena-api.com`. Precios (página oficial): Free = 100
  consultas/hora, 8 competiciones elegidas, solo temporada actual; sin partidos
  por fecha ni partido por id (Basic, $69/mes). Conclusión (supuesto razonado): en
  Free no sirve para el modelo (sin historial) ni para liquidar (sin resultado
  por partido); solo valdría si sus 8 ligas no están ya cubiertas. PENDIENTE: el
  usuario debe dar el host ("endpoint") que muestra su panel y la lista de 8 ligas.
- 2026-11-15 23:35 (Mazatlán): corrección del usuario: los tickets normales son
  de 3 partidos (no 4). Por defecto TICKET_LEGS=3 (se admiten 3, 4 o 6); 3
  tickets de 3 over 2.5 + La soñadora de 6. Estimación por ticket ≈0.63^3 ≈ 25%
  (supuesto según backtest). Migración 009 (tickets.legs 3/4/6 y publish_batch)
  aplicada con `supabase db push` y verificada (rechaza 5 partidos sin dejar
  lote). 68/68 backend. La app no necesita APK nuevo: lee `legs` de cada tanda.
- 2026-11-15: StatArena resuelto. Host real: `https://live.statarena-api.com`
  (encontrado por DNS; sin clave responde 401 `missing_api_key`). Guardado como
  STATARENA_BASE_URL en `backend/.env`. Comprobado con 3 consultas: plan free,
  100/hora y 1/segundo (cabeceras x-ratelimit-*), 8 competiciones: Champions,
  Premier, Bundesliga, Serie A, LaLiga, Liga MX (816732), MLS, Nations League.
  La tabla en vivo trae goles a favor/en contra en casa/fuera por equipo; los
  próximos partidos por liga traen equipos y hora. Conclusión: no aporta a los
  tickets. Todas sus ligas ya están cubiertas (football-data.org o CSV); Liga MX
  no pasó backtest en over 2.5 y MLS está en playoffs. Sin historial ni partido
  por id en Free. No integrada; opción futura: marcadores en vivo en "Partidos".
- 2026-11-15/16: generación a las 23:45 de Mazatlán. Backend (593c729): desde
  23:40 generate usa la fecha de mañana (`batchDay`) y /api/tickets muestra esa
  tanda si existe. Migración 010: cron `momios-generate-early` '45 6 * * *'
  (UTC); momios-generate 00:01 queda de respaldo. Comprobado: a las 06:45:13 UTC
  se creó la tanda del 2026-11-16, pero con 0 tickets (6 partidos, todos <0.65;
  fecha FIFA). Causa extra comprobada: el cron `momios-discover` NUNCA existió en
  producción (af_usage vacío). Migración 011 lo crea de 04:00 a 05:55 UTC
  (21:00-22:55 Mazatlán). discover lanzado a mano: 782 partidos guardados.
  Con permiso del usuario: aplicada 011 y se borra la tanda vacía del 16
  (sin tickets ni guardados) para regenerarla.
- 2026-11-16 00:00 (Mazatlán): discover a mano gastó 85/85 consultas AF: 782
  partidos guardados, 82 analizados. Tanda vacía del 16 borrada (con permiso) y
  regenerada: 3aff9fef…, 3 tickets de 3 (34-38% cada uno), 11 elegibles, sin
  La soñadora (quedaron 2 libres, necesita 6). Todas las selecciones vienen de
  API-Football (forma reciente; ligas no validadas una por una): no league
  inglesa, Irlanda del Norte, Druha Liga ucraniana, CFL checa. 47 rechazos por
  probabilidad y 30 por muestra insuficiente. Se liquidan con la lista de "ayer"
  de discover (ahora programado).
- 2026-11-16: método nuevo para el modelo de forma (API-Football): encogimiento
  hacia la media de la liga (`shrinkFeatures`, k=2; media de liga = λ Poisson
  desde la tasa de over 1.5 de `af_league_rates` con ≥10 partidos, si no 2.7) y
  mínimo 2 partidos en casa/fuera (antes 4). Script `npm run backtest:form` (15 201
  partidos: openfootball 5 ligas 2019-2025 + 4 514 CSV de 16 ligas; validación
  <2023-07, prueba después). Comprobado, over 2.5 ≥0.65: original 787 sel./64.9%
  → encogido 904/65.0% en prueba (validación 542/64.2% → 678/64.6%); Brier
  mejor; over 1.5 ≥0.85: 720/85.1% → 827/85.6%. Media global (sin liga) encoge de
  más (pocas selecciones). Con datos reales de hoy: 11 → 10 selecciones (entran 4
  de CONCACAF con 2/2 partidos; salen 5 que estaban en el límite). El cuello de
  botella real es la cuota: 82 analizados de 782 partidos encontrados.
  Umbral con el método nuevo (validación / prueba): 0.62 → 1080 sel. 62.0% /
  1434 sel. 64.9%; 0.60 → 1405 sel. 60.6% / 1859 sel. 63.9%. Sin decidir: el
  usuario elige si baja FORM_MIN de over 2.5 (hoy 0.65).
- 2026-11-16: decisión del usuario: tickets normales en 0.65 y La soñadora en
  0.62 (DREAMER.min), aplicado también a partidos de API-Football (La soñadora ya
  no usa FORM_MIN). Prueba nueva: 6 partidos de forma entre 0.62 y 0.65 llenan
  La soñadora y ningún ticket normal. 70/70 backend.
- 2026-11-16 00:14: con permiso del usuario, tanda del 16 regenerada con el
  método encogido y La soñadora en 0.62 (nadie la había guardado):
  b107dd68…, 3 tickets de 3 (30-33%) + La soñadora (6.7%). Entran 5 partidos de
  la Liga B de CONCACAF (selecciones con 2/2 partidos, no validadas).
- 2026-11-16: pedido del usuario: tickets solo con partidos del día de la tanda
  (00:00-23:59 Mazatlán, `dayStart`), no ventana de 72 h. Opción `sameDay` en
  generateBatch, activa en producción (TICKET_SAME_DAY=false la apaga); demo con
  72 h. 71/71 backend.
- 2026-11-16 00:23: tanda del 16 regenerada con sameDay (con permiso; nadie la
  había guardado): eebe1bd1…, 1 ticket de 3 (30.4%): Dinaz Vyshhorod-Bratslav,
  Guadalupe-Bermudas, Guyana-Puerto Rico. 3 elegibles, faltan 6, sin soñadora
  (fecha FIFA). El primer intento chocó con el lock de settle (:20); reintento OK.
- 2026-11-16: idea del usuario: tickets escalonados. Ticket 01 ≥0.65, 02 ≥0.63,
  03 ≥0.62 por partido; La soñadora ≥0.60. Backtest del modelo principal (8 776
  partidos openfootball; `npm run backtest` ahora da `byThreshold`): ≥0.65 767
  sel. 64.9%; ≥0.63 1200/64.3%; ≥0.62 1442/63.9%; ≥0.60 1956/62.8%.
  Implementado: `ticketThresholds` en generateBatch (cada ticket toma los 3
  mejores libres si todos llegan a su umbral; si no, bajan al siguiente nivel;
  numeración consecutiva y `threshold` en cada ticket), TICKET_THRESHOLDS
  (por defecto 0.65,0.63,0.62 en over 2.5), FORM_MIN over 2.5 = 0.62,
  DREAMER.min = 0.60. App: "cada partido ≥ X%" en la tarjeta. 72/72 backend,
  18/18 Flutter. PENDIENTE: APK v3 (con Brave cerrado).
- 2026-11-16 00:33: tanda del 16 regenerada con tickets escalonados (nadie la
  había guardado): dc5a5ac6…, sigue en 1 ticket (5 elegibles ≥0.62; faltan 4).
  APK v3 publicado (release app-v3) para instalar con el botón "Actualizar"
  (el teléfono no estaba por USB).
- 2026-11-16: respaldo over 1.5 (idea del usuario): en cada ticket escalonado,
  cada over 2.5 que falta se cambia por 2 over 1.5 con probabilidad ≥ √umbral
  (0.81 / 0.79 / 0.79), solo de partidos que no son candidatos a over 2.5 (si
  no, el Ticket 01 se los quitaba a los siguientes: lo detectó una prueba). Sin
  over 2.5 → 6 over 1.5. La soñadora (opción 1 del usuario): igual, 2 over 1.5
  con ≥ √0.60 ≈ 0.78 por cada over 2.5 que falta, hasta 12 partidos.
  FORM_MIN over 1.5 bajado de 0.85 a 0.79: backtest:form over 1.5 ≥0.79 →
  82.3% validación / 82.7% prueba; con 0.85 el respaldo no servía (en Poisson
  over 1.5 ≥0.85 implica over 2.5 ≥0.66). Migración 012 (normales 3-6, soñadora
  6-12) aplicada con `db push` y verificada. 74/74 backend, analyze limpio.
- 2026-11-16 01:00: tanda del 16 regenerada con respaldo over 1.5 (nadie la había
  guardado): fecd19ff…, 1 ticket (nivel 0.63, 3 over 2.5 de CONCACAF). Hoy (lunes,
  fecha FIFA) API-Football solo tiene 47 partidos del día, los 47 analizados; 35
  bajo el umbral y 6 sin muestra. Ningún over 1.5 ≥0.79 que no fuera candidato a
  over 2.5. APK v4 publicado: la subida con `gh release create` se congeló 9 min;
  se subió con `gh release upload` y se publicó. release-apk.sh ahora crea el
  release como borrador, sube con timeout y 3 reintentos, y luego publica.
- 2026-11-16: tareas para llenar tickets (seguimiento en `TAREAS.md`). (1) discover
  analiza solo partidos del día de la próxima tanda (`targetDay` = fecha local de
  now+5 h). (2) En over 2.5 se cargan también las ligas CSV/OpenLigaDB validadas
  solo en over 1.5, como `backupOnly`: solo respaldo over 1.5, nunca over 2.5
  (B1, MEX, SC0, FIN, SC2, SC3, POL, G1, IRL, BL3). 76/76 backend.
- 2026-11-16: (3) forma propia `featuresFromHistory` desde resultados FINISHED de
  af_matches (repo.afFinished): temporada = desde la última pausa >45 días, mín. 2
  casa/fuera y 5 recientes por equipo (como backtest-form.js). generate la usa en
  partidos de API-Football sin análisis; discover no gasta /predictions en ellos
  (`localFeatures` en su respuesta). Comprobado hoy: 88 próximos, 63 resultados
  guardados, 0 con forma propia (empieza a rendir en ~5-6 semanas). 79/79.
- 2026-11-16: (5) re-validación de las 9 ligas CSV sin usar (`npm run import:csv`,
  descarga única 2021-07+, 24 438 partidos en backend/data, ignorado; backtest.js
  acepta --line=1.5; backtest-form.js --summary). Modelo principal: over 2.5 ≥0.62
  ninguna (37-59% o <40 sel.); over 1.5 ≥0.79 solo D2 543/80.3%. Forma: over 2.5
  todas <62% (D2 60.9, AUT 58.6, resto 25-50%); over 1.5 D2 80.8, AUT 80.1, resto
  <80. Aplicado: D2 en CSV_VALIDATION.OVER_1_5 (respaldo CSV) y af-79 cubierta;
  MARKET_BLOCKED over 2.5 = las 9 ligas en API-Football; over 1.5 bloquea 7 (no
  AUT ni D2); AF_ANALYSIS_SKIP evita gastar /predictions en esas 7. Ids AF
  confirmados con 1 consulta /leagues?current=true. 80/80.
- 2026-11-16: (6) Football Charts integrado (con permiso del usuario): clave en
  backend/.env y Vercel (sensible); backtest de 58 ligas (descarga única 116
  consultas, `npm run import:fc`): pasan 22 con el modelo de forma
  (FC_VALIDATION: 15 en over 2.5 ≥0.62/≥62%, 19 en over 1.5 ≥0.79/≥80%; sesgo de
  selección). Migraciones 013 (fc_matches, fc_sync) y 014 (cron momios-fc
  '8,11,14,17 3,15 * * *' UTC) aplicadas. Job fc ≤10 ligas/vuelta, 2 consultas por
  liga, ~94/día de 200. Sus ids AF en COVERED_LEAGUES (sin duplicados). Atribución
  en la tanda. 86/86.
- 2026-11-16: primer job fc en producción falló con HTTP 500 de la base: ids
  repetidos en el mismo upsert (29 de 9277 resultados: mismos equipos y día). Como
  no se marcaba la sincronización, 4 vueltas repitieron 10 ligas y se agotó la cuota
  de 200 (se reinicia 00:00 UTC). Corregido: storeFcMatches deduplica (gana el
  FINISHED), get se detiene con ≤5 consultas restantes, el job no sigue sin
  catálogo. 87/87. Primera carga: cron 03:08 UTC del 17.
- 2026-11-17: el usuario pide aviso al ganar un ticket e icono de la app.
  Comprobado: el servidor ya encolaba avisos al liquidar ("won" → `notification_outbox`)
  pero nunca llegaban: Firebase sin configurar (Android y Vercel), job notify sin
  programar y aviso solo a suscritos de esa tanda (abrir la app ese día).
  Hecho: migración 015 (avisa a todo teléfono en `devices` = avisos activos; crea
  cron `momios-notify` :07/:22/:37/:52), texto del aviso genérico (antes decía
  "4 selecciones… 2.5"), plugin google-services en Gradle solo si existe
  `mobile/android/app/google-services.json` (ignorado por Git), release-apk.sh pasa
  `ENABLE_PUSH=true` solo con ese archivo, icono nuevo (balón lima sobre fondo
  oscuro; adaptativo, legacy, web e `ic_notification` para la barra de estado).
  Verificado: 87/87 backend, `db push --dry-run` muestra solo 015, APK release compila.
  PENDIENTE (usuario): aplicar 015 en producción; crear proyecto Firebase, app
  Android `com.buenosmomios.buenos_momios`, bajar google-services.json; cuenta de
  servicio → `FIREBASE_SERVICE_ACCOUNT_JSON` en Vercel; publicar APK y pulsar la
  campana "Activar avisos" una vez. No se ha comprobado ningún envío real.
  Hecho después (con confirmación del usuario): google-services.json copiado
  (ignorado), cuenta de servicio en `backend/.env` y Vercel Production
  (`FIREBASE_SERVICE_ACCOUNT_JSON`; token OAuth de Google comprobado), 015 aplicada
  en producción, commit cf5b3ed desplegado (`/api/jobs/notify` → {"sent":0,"failed":0},
  ya no disabled) y release app-v5 con APK (18.7 MB; la subida a GitHub se congeló
  varias veces). Pendiente: instalar v5, activar la campana y ver el primer aviso real.
- 2026-11-20: el usuario pide umbral 0.67 (no bajarlo), tickets de 1 a 7 días, aviso
  diario a las 23:45 con los tickets que siguen activos, tickets nuevos cuando ya no
  quede ninguno activo (eligió esa opción; también si alguno ganó) con aviso "Tus nuevos
  tickets ya están listos", y reporta que no le llega el aviso de ticket ganado.
  Diagnóstico comprobado (consulta de solo lectura a producción): `devices` vacía (ningún
  teléfono registrado) y `notification_outbox` vacía, aunque hubo tickets ganados el
  16 y 17. El servidor sí marcaba "won"; no había a quién enviarlo. Causa probable: la
  app solo registra el teléfono al pulsar la campana (o falló al hacerlo).
  Hecho (sin commit ni despliegue todavía): umbral por defecto 0.67,0.67,0.67 (respaldo
  over 1.5 ≥ √0.67 ≈ 0.82; La soñadora sigue en 0.60); `TICKET_DAYS` (1–7, por defecto 7)
  reemplaza a `TICKET_SAME_DAY`; generate conserva la tanda mientras tenga tickets
  activos (`activeTickets`: pendiente/revisión con último partido hace <4 días) y solo
  encola/envía el estado (`status:<día>`); si no queda ninguno, crea la tanda y avisa
  (`new:<id>`). Los avisos se envían en la misma ejecución de las 23:45. Migración 016
  (`notification_outbox`: ticket_id opcional, title/body/dedupe_key, función
  `enqueue_notice`). `/api/tickets` devuelve la tanda más reciente (`latestBatch`).
  App: avisos activados automáticamente la primera vez (pide permiso), rango "Del dd/mm
  al dd/mm" en la tanda. Verificado: backend 95/95, flutter analyze sin problemas,
  flutter test 19/19 (una prueba de pantalla necesitó `ensureVisible`).
  Hecho después (con confirmación del usuario): 016 aplicada en producción, commit
  7a773f1 en main (Vercel Production "Ready"), release app-v6 publicado con APK (la
  subida se congeló 3 veces; se subió a mano con `gh release upload`).
  PENDIENTE (usuario): instalar v6 con "Actualizar", abrir la app y aceptar el permiso.
  Luego comprobar que `devices` tenga un registro y que llegue el aviso de las 23:45.
  Supuesto: la API-Football solo da partidos hasta mañana, así que los partidos de días
  3–7 vienen de football-data.org, CSV, OpenLigaDB y Football Charts.
- 2026-11-21 (20:10 Mazatlán): comprobado en producción: el aviso de estado de las
  23:45 del 20 se envió ("3 de 4 tickets siguen activos") y el teléfono está en
  `devices`. El ticket 3 de la tanda 2026-11-20 ganó (15:20 UTC) pero su aviso quedó
  pendiente con 0 intentos: el cron momios-notify falla SIEMPRE desde pg_net con
  "Error in the HTTP2 framing layer" (net._http_response), mientras settle/fc con el
  mismo formato responden 200; reproducido con net.http_post manual. Desde curl local
  /api/jobs/notify funciona (se envió a mano: sent 1). Causa exacta no identificada.
  Arreglo: settle entrega los avisos al terminar de liquidar (notify queda de respaldo).
  96/96. La tanda del 20 ya está resuelta (1 ganado, 3 perdidos): generate de las
  23:45 del 21 debe crear la primera tanda de 7 días y avisar.
- 2026-11-21 20:25 Mazatlán: a pedido del usuario se lanzó generate a mano (2.º intento,
  el 1.º chocó con el lock): tanda 2026-11-21 (96a18f33…), days 7 hasta el 27/11, 3
  tickets 0.67 (prob. 50/46/39%) + La soñadora (6 over 2.5, 12%), aviso "nuevos tickets"
  enviado (sent 1). El generate de las 23:45 ya no crea tanda: debe enviar el estado.
- 2026-11-21: el usuario pregunta por Champions, Europa y Conference League y pide
  tickets de 4 partidos y La soñadora de 8.
  Copas (comprobado): el modelo filtra historial por competición (en copas nadie llega a
  6 partidos por condición). Backtest de Champions con la liga local de cada equipo
  (descarga única a backend/data/cl, ignorado: CL 2023-2026 y PL/PD/BL1/SA/FL1/DED/PPL
  2023-2026; temporadas ≤2022 dan 403 en el plan gratuito; script en scratchpad):
  289 partidos evaluables de 566 (240 con equipos de ligas no cubiertas). Base over 2.5
  61.2%; ≥0.60 66.4% (122), ≥0.65 64.7% (51), ≥0.67 58.8% (34); Brier 0.237 = sin
  capacidad. Over 1.5 ≈81% en todo umbral (= base). Decisión: no incluir copas; se
  revirtió la función de prueba. Europa League (EL) y Conference (UCL) dan 403 en
  football-data gratis; API-Football no tiene partidos de ligas 2/3/848 guardados.
  Tamaños: TICKET_LEGS por defecto 4 (respaldo: hasta 8 partidos), DREAMER.picks 8
  (hasta 16); migración 017 (legs 3-16, normal 3-8, soñadora 6-16). 96/96. La tanda
  en juego (3 de 3 + soñadora de 6) no cambia; el tamaño nuevo aplica a la próxima.
- 2026-11-22 (03:40 UTC): búsqueda de APIs con Europa/Conference/CONCACAF. Comprobado:
  Football Charts (98 competiciones) no tiene copas; football-data gratis da 403 en EL y
  UCL. API-Football (3 consultas manuales): "Your account is suspended" en 2 de 3, y en
  la otra "Free plans do not have access to this season, try from 2022 to 2024".
  af_matches no se actualiza desde 2026-11-18 04:00 UTC (último synced/analyzed): la
  fuente API-Football está caída desde entonces aunque af_usage siga contando ~24
  consultas/día. PENDIENTE (usuario): revisar dashboard.api-football.com.
  Web: sin API gratis permanente para Conference ni CONCACAF Champions Cup; Sportmonks
  las cubre con prueba de 14 días; API-Ninjas tiene UCL/UEL gratis no comercial;
  openfootball/champions-league (Football.TXT, CC0) tiene CL/EL históricos.
  Sigue pendiente la confirmación del usuario para aplicar 017 y subir 4/8 partidos.
- 2026-11-22: el usuario pide más APIs gratuitas y la mejor. Investigadas (solo páginas
  de los proveedores, sin cuentas): Bzzoiro/BSD, Highlightly, GOAL API, SportAPI, Big
  Balls Data, ClubElo → añadidas a docs/APIS_FUTBOL.md. Recomendada: BSD (gratis
  permanente, 7500/día, copas europeas y Liga MX, licencia permite backtesting), sin
  comprobar con clave. La clave nueva de API-Football que pegó el usuario también da
  "account is suspended" (no se guardó). Causa probable: IP compartida de Vercel
  (API-Football suspende cuentas gratis por "multicuenta" en la misma IP).
- 2026-11-22: con confirmación del usuario se aplicó 017 en producción y se suben los
  tickets de 4 partidos y La soñadora de 8 (aplican desde la próxima tanda). Clave BSD
  comprobada (103 competiciones con EL 8, Conference 83, CL 7, Libertadores 32,
  Sudamericana 33, Liga MX 19/20, MLS 18; sin Concachampions; historial desde 2022;
  límite 7500/día, 200 por página) y guardada en backend/.env como BSD_TOKEN (no en
  Vercel). Descarga única en backend/data/bsd (ignorado) para backtest de copas.
- 2026-11-22: backtests con BSD (descarga 2022-07 a 2026-11, 22 MB, scripts en
  scratchpad bt-bsd-cups.mjs / bt-bsd-leagues.mjs; evaluación desde 2023-07, "prueba" =
  desde 2025-07; umbral fijo, no ajustado). Copas con liga local de cada equipo: CL o2.5
  ≥0.67 59.6% (57) y o1.5 ≥0.82 81.1% (206, = base 80.5%); EL o2.5 ≥0.67 65.5% (29,
  inestable) y o1.5 ≥0.82 86.5% (111; prueba 90.5%/42) → candidata a respaldo o1.5;
  Conference, Libertadores y Sudamericana no pasan. Ligas (modelo principal; pasa o2.5 =
  ≥40 sel, ≥67% y prueba ≥62%): China SL 72.0/93, Suiza SL 71.3/87, National League
  70.7/75, NPL Queensland 70.2/141, MLS 69.8/192, Eredivisie 69.7/145, Premier 69.0/84,
  Eliteserien 68.4/79, Liga F (fem.) 81.7/60. Pasan o1.5 ≥0.82 (≥82%): además Portugal,
  Turquía 1. Lig, Allsvenskan, Liga MX, Bundesliga, Dinamarca, Championship, Grecia,
  Eslovaquia, Arabia, Polonia, Bélgica. Sin selecciones: Argentina, Chequia, A-League,
  Colombia, etc. Conclusión: BSD puede reemplazar a API-Football; falta integrarla.
  Soporte de API-Football confirmó: suspensión por IP compartida de Vercel; soluciones:
  IP de salida dedicada o plan de pago.
- 2026-11-22: BSD integrada (con aprobación del usuario; incluye Liga F y NPL Queensland,
  desactivables con BSD_COMPETITIONS). src/bsd.js, migración 018 (bsd_matches + cron
  momios-bsd '12 * * * *') aplicada, carga inicial `npm run import:bsd` = 32 908 partidos
  (BSD trae marcador -1 en la final de la Copa África 2025 → normalizeBsd lo deja UNKNOWN),
  BSD_TOKEN en Vercel Production (sensible). generate: ligas BSD_VALIDATION (o2.5: China,
  Suiza, National League, NPL Queensland, MLS, Eliteserien, Liga F; solo o1.5: Liga MX,
  Grecia, Bélgica, Polonia, Arabia, Europa League con crossPredict). Quitadas de CSV:
  CHN, SWZ, USA, NOR, MEX, G1, B1, POL; de Football Charts: national, saudi1. settle lee
  bsd_matches. 105/105.
  Verificado en producción: job bsd → {"stored":1096,"finished":293,"upcoming":777}.
  Generación de prueba local con datos reales SIN publicar (publish interceptado):
  19 s, 3 tickets de 4 + soñadora de 8, 10 selecciones de BSD (Eliteserien, MLS, Suiza,
  National League, Liga F). La próxima tanda real sale cuando se resuelva la actual.
- 2026-11-22: el usuario pide considerar bajas y contexto (final cerrada, ida/vuelta,
  quien va abajo en el global). Medido con BSD (CL, EL, Conference, Libertadores,
  Sudamericana 2022-2026, 5438 partidos): o2.5 finales 40.9% (22), ida 46.4% (1502),
  vuelta 55.7% (1502), vuelta con visitante abajo 58.9% (438). Ajuste del modelo por
  contexto (factor sobre goles esperados, ajustado <2025-07 y probado después, script
  scratchpad bt-context.mjs): inestable (vuelta local abajo 0.86 → 1.15, definida 0.87
  → 1.29); CL o2.5 ≥0.67 59.6% → 64.9% (74) y prueba 61.5% → 67.6% (34) pero ≥0.70
  empeora; EL o1.5 prueba baja 90.5% → 84%. Decisión: NO se usa en el modelo.
  Bajas: BSD /teams/{id}/squad/ (availability injured/doubtful/suspended, tipo y
  regreso) solo del momento actual, sin historia → se empieza a guardar: migración 019
  (bsd_absences) aplicada, job bsd guarda ≤40 equipos/vuelta de partidos en ≤30 h (ligas
  activas + CL y Conference). Revisar su efecto en ~2-3 meses (febrero 2027). 107/107.
  Verificado en producción: job bsd → absences {"recorded":40,"pending":18} (el resto en
  las siguientes horas). Un `git add -A` metió por error backend/api/AplicacionInclusign
  (copia de ~/AplicacionInclusign, otro repo): se quitó del índice (6b6b048) y, a pedido
  del usuario, se borró la carpeta (mismo commit b9a75cb y archivos idénticos a la copia
  principal; lo no versionado era solo un .venv). Usar `git add` con rutas, no `-A`.
- 2026-11-22: modelo de fuerza para la Champions (el usuario eligió la opción 2). Cuotas y
  pronósticos de BSD descartados para backtest: se actualizan después del inicio (fuga);
  sí existen antes del partido. Backtest (scratchpad bt-strength.mjs, reajuste semanal
  con partidos previos, ventana 400 días, todas las competiciones BSD): CL o2.5 ≥0.67 =
  69.4% (72) ajuste 2023-08/2025-06 y 80.7% (88) prueba 2025-07/2026-11 con vida media
  365 y prior 3 (elegidos por el ajuste; todas las combinaciones dan 75-81% en prueba);
  o1.5 ≥0.82 81.1%/88.5%. EL y Conference no mejoran. Implementado: src/strength.js,
  job ratings, migración 020 (neutral en bsd_matches, bsd_ratings, bsd_rating_meta, cron
  06:30 UTC), BSD_VALIDATION bsd-7. 112/112. Con confirmación del usuario: 020 aplicada,
  push 061b449, `npm run import:bsd` (32 908, rellena neutral), job ratings en producción
  {"teams":4366,"matches":30898,"mu":1.467,"home":1.204} en 17.6 s. Generación de prueba
  local SIN publicar: 18 s, 7 partidos de Champions en los tickets (Leipzig-Lens 81%,
  Sabah-Barcelona 79%, Real Madrid-PSV 75%, Brujas-Liverpool 73%, Galatasaray-Villa 70%,
  PSG-Roma 70%, Lille-Bayern 68%); Arsenal-Dortmund 40%, Como-AEK 48%. La tanda real sale
  cuando se resuelva la actual (probablemente después del 27/11).
- 2026-11-22: el usuario pide "solo 2 tandas máximo por semana" (para que entre la
  Champions del 24-25 sin esperar a que se resuelva la tanda del 21). Implementado:
  máximo 2 tandas en 7 días móviles (TICKET_WEEKLY_MAX); con cupo se genera aunque otra
  siga en juego; sin cupo, aviso de estado de todas las tandas en juego o de cuándo sale
  la próxima. repo.batchesSince, /api/tickets con `batches`, app con selector de tanda
  (ChoiceChip). Backend 114/114, Flutter 19/19, analyze limpio. Tandas en 7 días hoy: 1
  (la del 21) → el generate de las 23:45 del 22 (Mazatlán) debe crear la segunda.
- 2026-12-10: el usuario trae un prompt largo de "motor predictivo avanzado over 2.5" y pide usar lo
  mejor de él. Elegido lo que se puede comprobar con datos reales; sin LightGBM/XGBoost (sin
  dependencias, poca RAM, y las variables disponibles son solo marcadores), sin Monte Carlo (la
  distribución de Poisson tiene solución exacta), sin clima/tácticas/motivación (no hay datos
  verificables). Cuotas y Platt ya se habían medido antes (no ayudan).
  Backtest con la descarga BSD (98 543 partidos, 47 931 predicciones de liga sin fuga, ajuste
  2023-07/2025-06, prueba 2025-07/2026-11; `npm run backtest:ensemble`, ~4 min, 512 MiB):
  · Comprobado que NO mejora: recortar goleadas (tope 3 o 4 goles) → Brier peor; exigir consenso
    entre modelos (≤10 o ≤15 pp) → igual o peor acierto; frecuencia over de cada equipo → peso 0.
  · Comprobado que SÍ mejora: regresión logística sobre Poisson del modelo principal + modelo de
    fuerza + tasa de la liga. Todas las ligas, ≥0.67: ajuste 72.2% (457) / prueba 73.9% (483), contra
    66.7% (833) / 69.3% (797) del principal; Brier prueba 0.2430 vs 0.2456; calibrada (0.67→0.735,
    0.72→0.747, 0.77→0.735). Ligas validadas (con las 3 nuevas), prueba ≥0.67: 74.6% (394) vs 70.2% (594):
    menos selecciones, más acierto.
  · Por liga (ensamble ≥0.67, ajuste/prueba): Bundesliga 76% (51)/81% (42) vs principal 64%/64%;
    Eredivisie 76% (58)/76% (42); Saudi 82% (33)/92% (12) vs principal 58%/57%. OJO: estas tres ligas
    se eligieron mirando también la prueba (Saudi solo tiene 33 en ajuste); los coeficientes no.
    Over 1.5 con el principal ≥0.82: Bundesliga 84.1%/85.6%, Eredivisie 84.5%/88.0%.
  Implementado (código local, SIN commit ni despliegue): src/ensemble.js (ensemble-logit-v1, con
  `models`, `consensus`, `category` A/B/C y razones), generate pide ratings de todos los equipos BSD
  (en bloques de 100) y marca `ensembleInput`; Bundesliga/Eredivisie/Saudi entran en over 2.5 por BSD
  (descartadas si falta la fuerza); BL1 y DED salen de football-data (`fdCompetitionsFor`); nombres de
  liga BSD actualizados al leer. Panel de rendimiento: src/performance.js + GET /api/performance
  (caché 10 min) y sección "Rendimiento real" en "El análisis" (lib/performance.dart). Corregido bug:
  newBatchNotice usaba el reloj del sistema (fallaba una prueba según la fecha).
  Rendimiento real en producción hoy (selecciones over 2.5 liquidadas): 76/108 = 70.4% (IC 61-78%),
  probabilidad media publicada 71.2% → calibrado en conjunto. BSD 21/27, Football Charts 28/41,
  API-Football 12/17, football-data 14/22 (Eredivisie por football-data 9/15). Tickets: 5 ganados,
  18 perdidos, 8 en juego.
  Generación de prueba con datos reales SIN publicar (lock, publish y avisos interceptados): 25 s,
  3 tickets + soñadora; 9 de 20 selecciones con el ensamble (Eliteserien, Bundesliga, Eredivisie,
  Suiza). Backend 126/126, Flutter 21/21, analyze limpio.
  PENDIENTE (usuario): aprobar commit + push (Vercel despliega a producción) y APK nueva para ver el
  panel. Revisar en ~4 semanas el panel por modelo (ensamble vs resto) antes de tocar umbrales.
- 2026-12-10: a pedido del usuario, La soñadora sube su mínimo de 0.60 a 0.67 (igual que los tickets
  normales); su respaldo over 1.5 pasa de ≥0.78 a ≥√0.67 ≈ 0.82. El ticket guarda `threshold` y la
  app lo muestra; las tandas antiguas sin ese dato siguen mostrando "≥ 60%". En la generación de
  prueba de hoy sus 8 partidos ya estaban en 0.686-0.695, así que esa tanda se habría formado igual.
  Riesgo: algunos días puede no formarse o salir con más over 1.5. Backend 126/126, Flutter 21/21.
  Sin commit ni despliegue (junto con el ensamble).
- 2026-12-10: con aprobación del usuario, commit 20ba7b0 y push a main; Vercel desplegó a producción
  (Ready). Comprobado: /api/performance responde 401 sin sesión (ruta nueva activa). El ensamble y
  La soñadora a 0.67 aplican desde el próximo generate (23:45). APK v8 publicada (release app-v8, con el panel); falta que el usuario la instale con "Actualizar".
- 2026-12-10: a pedido del usuario, reset de tickets activos: borrada la tanda del 05/12 completa
  (incluida La soñadora que ganó 8/8; copia en backend/data/backup-tanda-2026-12-05.json, 600) y
  publicada ya la tanda del 11/12 (la de las 23:45; generada con la hora simulada 06:45 UTC, aviso
  encolado y enviado después con la hora real: sent 1). 3 tickets, partidos 11/12 al 13/12; La
  soñadora no se formó con el mínimo 0.67. El generate de las 23:45 encontrará la tanda del día.
- 2026-12-10: partidos que no se liquidaban (18 pendientes, algunos de hace ~4 semanas). Causas
  comprobadas: ligas que pasaron a BSD dejaron de actualizarse en su fuente vieja (CSV SWZ/NOR, FC
  national), aplazados jugados otro día (Eerste Divisie), Football Charts sin resultado (Regionalliga
  Nord, Tweede Divisie) y API-Football suspendida. Arreglo: settleFallback (BSD por nombres de
  equipos, aplazado → revisión, 3 días sin resultado → revisión). Prueba en seco con la base real:
  4 con resultado (Lausanne-Vaduz 2-2, Aalesund-Rosenborg 2-2, Carlisle-Tamworth 1-2 ganados; Forest
  Green-Southend 0-2 perdido) y el resto a revisión. 130/130. Subido con aprobación del usuario.
- 2026-12-12: el usuario vio partidos terminados sin resultado. Comprobado en la base (18:29
  Mazatlán): los 10 pendientes eran de Football Charts (7 Tweede Divisie, Hemel-Braintree, Winterthur-
  Kriens), `TIMED` en fc_matches; la última sincronización de esas ligas fue a las 15:08 UTC, antes de
  que terminaran, y BSD no cubre esas ligas (el respaldo no los encuentra). Arreglo: el job fc pone
  primero las ligas con selecciones terminadas hace >2 h (y <3 días) sin sincronizar desde entonces
  (o hace >3 h), aunque no hayan pasado 10 h; migración 021 añade vueltas a las 19:08 y 22:08 UTC.
  131/131. Dry-run de la 021 correcto.
- 2026-12-12: con aprobación del usuario, commit ffe024e y push (Vercel Ready) y migración 021 aplicada;
  comprobado en cron.job: momios-fc = '8,11,14,17 3,15,19,22 * * *'. Pendiente: confirmar que la vuelta
  de las 03:08 UTC liquida los 10 partidos de Football Charts del 12/12.
- 2026-12-12: el usuario esperaba aviso de un ticket ganado. Comprobado: ningún ticket está `won`; el
  ticket 0b296c14 (tanda del 04/12) tiene 3 ganados y Den Haag-Excelsior (fd-558810, 06/12) aplazado
  (`POSTPONED` en BSD) → revisión, sin aviso. Outbox sin errores (1 teléfono). Decisión del usuario:
  anular tras 48 h como las casas de apuestas. Hecho: resultado `void` (migración 022: restricción y
  apply_results), `voidPostponed` en settle, `ticketStatus`, etiqueta "Anulado" en la app. 133/133,
  flutter analyze limpio, 21/21. Al aplicarse, ese ticket pasa a ganado y llega el aviso. Orden de
  despliegue: primero la 022 (si no, la base rechaza 'void' y settle falla), luego push y APK.

- 2026-12-12: con aprobación del usuario: migración 022 aplicada, commit c88c198 y push (Vercel Ready).
  Comprobado: settle de 01:50 UTC dejó fd-558810 en `void`, el ticket 0b296c14 pasó a `won` y su aviso
  quedó `sent`. APK v9 publicada (release app-v9; la subida del script falló 3 veces y se subió a mano).
  Propuesto y no hecho: aviso de partidos que siguen sin resultado varias horas después de terminar.
- 2026-12-27: revisado y ampliado `CLAUDE.md` con `/init` (solo documentación): despliegue
  y su orden, prefijos de ID por fuente, lock de 70 s entre jobs, lista completa de jobs, `import:bsd`,
  aviso de API-Football suspendida (tomado de este archivo, no se volvió a comprobar). No se ejecutaron
  pruebas.
- 2026-12-27: a pedido del usuario, `backend/.env.example` y `README.md` puestos al día (tickets,
  fuentes, jobs, modelos, ruta de Node). Las `TICKET_*` van comentadas para que manden los valores de
  `config.js`. Comprobado: configuredApp arranca con la plantilla en demo y en live. Commit y push aprobados por el usuario.
- 2026-12-27: el usuario ve pocos aciertos y pide mejorar el modelo y el diseño. Medido en producción (solo lectura):
  144/204 partidos = 70.6% (prometido 74.7%); tickets normales 9 ganados / 25 perdidos (esperados 10.6), soñadora 0/9
  (esperados 0.6). Causa principal del desfase: modelo de forma 61/94 = 64.9% vs 72.4% prometido (Football Charts over
  2.5 42/66); football-data over 2.5 18/28 vs 72.8%. BSD 51/65 = 78.5% (cumple).
  Cambio (código local, SIN commit ni despliegue): ensamble en todas las fuentes con historial y también en over 1.5
  (coeficientes ajustados solo con BSD 2023-07/2025-06). Medido fuera del ajuste, over 2.5 ≥0.67, antes → ahora:
  Football Charts 58 ligas 67.2% (863) → 71.6% (595); 5 grandes ligas hasta 2023-06 63.1% (260) → 67.8% (171); CSV 9
  ligas hasta 2023-06 62.7% (204) → 72.5% (120). Over 1.5 ≥0.82: BSD 83.9% (2867) → 86.0% (1848). FC desde el 16/11
  (posterior a elegir ligas) con la temporada anterior: 58/89 → 40/58; SIN ella 48/75: por eso hace falta cargarla
  (`npm run import:fc-history -- --write`, 6275 filas, PENDIENTE de aprobación). Selecciona menos partidos: algunas tandas
  saldrán con menos tickets. fitStrength con arreglos tipados: mismos valores (dif. ~1e-15), 370 → 48 ms.
  Generación de prueba sin publicar: 18 s, 2 tickets de 3 y sin soñadora (parón invernal). Tras varias pruebas
  football-data respondió cuota agotada: no repetirlas seguidas (misma clave que producción).
  Diseño: skill frontend-design (ya instalada). Tema "quiniela impresa" (theme.dart, ticket_card.dart, letra Barlow OFL
  en assets/fonts), claro en vez de oscuro. Falta APK para verlo en el teléfono.
  Pruebas: backend 134/134, Flutter 23/23, analyze limpio. Con aprobación del usuario: tickets de 3 partidos por defecto (config.js; Vercel no define TICKET_*), historial cargado en fc_matches (3570 → 7034 filas, ninguna previa alterada, sin duplicados), push y APK.
- 2026-12-27: be5234a en producción (Vercel Ready, /api/health ok) y APK app-v10 publicada. Pendiente: que el usuario la instale; comprobar la
  primera tanda con el ensamble y 3 partidos (generate 23:45, si hay cupo de 2 por semana).
- 2026-12-27: a pedido del usuario, La soñadora pasa de 8 a 6 partidos (respaldo hasta 12; sin migración, la 017 admite 6-16).
  Backend 134/134. Aplica desde la próxima tanda. No requiere APK (la app muestra los partidos que traiga).
- 2026-12-27: a pedido del usuario, La soñadora 1.5 (16 over 1.5 ≥0.80, sin repetir partidos) y disponibilidad en
  1xBet/Melbet. Código local, SIN commit, migración 023 sin aplicar. Simulación sin publicar (17 s): 2 tickets de 3, soñadora
  de 6 no se forma, la de 16 sí (4.0%). Sus 16 partidos quedan usados y no pueden entrar en la tanda siguiente.
  BSD solo da cuotas por casa en su plan de $5/mes (403 bookmakers_not_entitled); OddsPapi v4 anuncia 1xbet y melbet
  gratis (250/mes). NO comprobado con clave real: formato según su documentación y emparejamiento con pruebas simuladas.
  Backend 141/141, Flutter 25/25, analyze limpio.
- 2026-12-27: a pedido del usuario, tandas de 2 días (antes 7) y sin tanda nueva mientras haya tickets activos; a las 23:45 del
  segundo día sale igual y el aviso dice que aún no se actualizan los resultados. Se quitó TICKET_WEEKLY_MAX. SIN commit.
  Backend 141/141. Producción (lectura): solo sigue activa La soñadora del 25/12 (hasta el 31/12); la próxima tanda sale al
  resolverse o, a más tardar, el 31/12 a las 23:45. Simulación con partidos reales sin publicar: tandas que empiezan del
  28 al 31/12: 0 tickets; 01/01: 2; 02/01: 3; 03/01: 0; NINGUNA forma las soñadoras de 6 ni de 16. Con 3 días: 28/12 0, 31/12 2,
  01/01 3, tampoco soñadoras. Es parón invernal: NO comprobado en semanas normales. No repetir la simulación seguido (cuota football-data).
  PRÓXIMO PASO: aprobación del usuario → migración 023 → commit y push → APK 11. Después, ODDSPAPI_KEY y probar nombres.
- 2026-12-27: ODDSPAPI_KEY recibida y guardada en backend/.env (falta en Vercel). Probada con datos reales: 374 partidos a 9 días.
  La lista «melbet» de OddsPapi es IDÉNTICA a la de 1xBet (ids y cuotas de un partido, enlaces a 22bet.com): la app dice «Probablemente»
  en Melbet. Emparejamiento: 16/18 de los publicados; corregido para aceptar un solo equipo reconocido a la misma hora.
  Filiales protegidas (sameSquad). Emparejamiento final 18/18. Backend 142/142, Flutter 25/25, analyze limpio; dry-run de la 023 correcto.
  PRÓXIMO PASO: aprobación → 023 → ODDSPAPI_KEY en Vercel → commit y push → APK 11.
- 2026-12-27: cafb1e2 EN PRODUCCIÓN: migración 023, ODDSPAPI_KEY en Vercel, push y APK app-v11 publicada (teléfono no conectado por USB: se
  instala con el botón Actualizar). Job books probado en producción: 18/18 partidos, 18 filas en book_listings.
- 2026-12-27: a pedido del usuario, soñadoras de 7 días (TICKET_DREAMER_DAYS) y normales de 2; cada tipo espera solo a los suyos. SIN push.
  Simulación 28/12-03/01 con datos reales: sin reserva, La soñadora dejaba 0 normales (en vez de 2); con la reserva de partidos
  para normales salen los 2 del 01/01 y la soñadora de 16 (4%) el 28/12; la de 6 no se forma esta semana. Backend 145/145.
  Sin migración ni APK. PRÓXIMO PASO: aprobación → commit y push.
- 2026-12-27: aprobado por el usuario; el cambio de soñadoras de 7 días se publica con este commit. PRÓXIMO PASO: revisar la tanda de las 23:45.
