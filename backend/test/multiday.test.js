import test from 'node:test';
import assert from 'node:assert/strict';
import { generateBatch, activeTickets, blockingTickets, statusNotice, newBatchNotice, dayStart, addDays, dayKey } from '../src/tickets.js';
import { runJob } from '../src/jobs.js';
import { demoSnapshot } from '../src/demo.js';

const tz = 'America/Mazatlan', DAY = 86_400_000;
const sel = (id, kickoff, result = 'pending') => ({ match: { id, kickoff }, result });
const ticket = (number, status, kickoffs, extra = {}) => ({ id: `t${number}`, number, status, selections: kickoffs.map((k, i) => sel(`${number}-${i}`, k)), ...extra });

test('days: la tanda abarca de 1 a 7 días locales desde el día de la tanda', () => {
  const now = Date.parse('2026-11-21T06:45:00Z'), snapshot = demoSnapshot(now); // 23:45 del 20 en Mazatlán
  const fx = (i, iso) => ({ ...snapshot.fixtures[i], id: `x-${i}`, kickoff: iso });
  // 21 (día de la tanda), 27 (7.º día) y 28 (fuera) a las 12:00 locales.
  const fixtures = [fx(0, '2026-11-21T19:00:00Z'), fx(1, '2026-11-27T19:00:00Z'), fx(2, '2026-11-28T19:00:00Z'), fx(3, '2026-11-21T06:30:00Z')];
  const window = days => {
    const b = generateBatch({ ...snapshot, fixtures }, { now, timeZone: tz, day: '2026-11-21', minProbability: 0.5, legs: 3, days });
    return b.eligibleMatches + b.rejections.length; // partidos dentro de la ventana
  };
  assert.equal(window(7), 2); // x-0 y x-1; x-2 (día 8) y x-3 (antes de la tanda) quedan fuera
  assert.equal(window(1), 1);
  const b = generateBatch({ ...snapshot, fixtures }, { now, timeZone: tz, day: '2026-11-21', minProbability: 0.5, legs: 3, days: 7 });
  assert.equal(b.days, 7);
  assert.equal(b.until, '2026-11-27');
  assert.equal(new Date(dayStart(addDays('2026-11-21', 7), tz)).toISOString(), '2026-11-28T07:00:00.000Z');
  assert.throws(() => generateBatch(snapshot, { now, days: 8 }), /Días/);
});

test('tickets activos: pendientes o en revisión hasta 4 días después de su último partido', () => {
  const now = Date.parse('2026-11-24T06:45:00Z'), iso = t => new Date(t).toISOString();
  const batch = { tickets: [
    ticket(1, 'pending', [iso(now + DAY)]),
    ticket(2, 'lost', [iso(now + DAY)]),
    ticket(3, 'won', [iso(now - DAY)]),
    ticket(4, 'review', [iso(now - 5 * DAY)], { kind: 'dreamer', name: 'La soñadora' }), // atorado: ya no bloquea
    ticket(5, 'review', [iso(now - DAY)])
  ] };
  assert.deepEqual(activeTickets(batch, now).map(t => t.number), [1, 5]);
  assert.deepEqual(activeTickets(null, now), []);
});

test('aviso diario: qué tickets siguen activos, ganados y perdidos', () => {
  const now = Date.parse('2026-11-24T06:45:00Z'), soon = new Date(now + DAY).toISOString();
  const all = { tickets: [1, 2, 3].map(n => ticket(n, 'pending', [soon])).concat(ticket(4, 'pending', [soon], { kind: 'dreamer', name: 'La soñadora' })) };
  assert.deepEqual(statusNotice(all, now), { title: 'Todos tus tickets siguen activos ✅',
    body: 'Siguen activos: ticket 1, ticket 2, ticket 3 y La soñadora. No se ha perdido ningún partido.' });
  const some = { tickets: [ticket(1, 'pending', [soon]), ticket(2, 'lost', [soon]), ticket(3, 'pending', [soon]), ticket(4, 'won', [soon])] };
  assert.deepEqual(statusNotice(some, now), { title: '2 de 4 tickets siguen activos',
    body: 'Siguen activos: ticket 1 y ticket 3. Ganado: ticket 4. Perdido: 1.' });
});

test('aviso de tanda nueva: días de los partidos y resumen de la anterior', () => {
  const batch = { day: '2026-11-21', tickets: [
    ticket(1, 'pending', ['2026-11-21T19:00:00Z', '2026-11-24T03:00:00Z']), ticket(2, 'pending', ['2026-11-26T19:00:00Z'])] };
  const previous = { tickets: [ticket(1, 'lost', []), ticket(2, 'won', [])] };
  // 03:00 UTC del 24 = 20:00 del 23 en Mazatlán.
  assert.deepEqual(newBatchNotice(batch, previous, tz), { title: 'Tus nuevos tickets ya están listos 🎟️',
    body: 'Tu tanda anterior terminó con 1 ticket ganado. Aquí están tus nuevos tickets: 2. Partidos del 21/11 al 26/11.' });
  assert.equal(newBatchNotice(batch, { tickets: [ticket(1, 'lost', [])] }, tz).body.startsWith('Tus tickets anteriores ya se resolvieron.'), true);
  assert.equal(newBatchNotice({ day: '2026-11-21', tickets: [] }, null, tz).title, 'Sin tickets nuevos por ahora');
});

function fakeRepo(latest) {
  const calls = { notices: [], published: null, delivered: 0 };
  const repo = { calls, acquireLock: async () => 'l', releaseLock: async () => {}, getBatch: async () => null, usedMatches: async () => [],
    history: async () => [], latestBatch: async () => latest,
    publish: async b => { calls.published = b; return b.id; },
    enqueueNotice: async (key, batchId, notice) => { calls.notices.push({ key, batchId, ...notice }); return 1; },
    claimNotifications: async () => { calls.delivered++; return []; } };
  return repo;
}

test('generate: con tickets activos no crea tanda y solo avisa su estado', async () => {
  const now = Date.parse('2026-11-24T06:45:00Z'), soon = new Date(now + DAY / 2).toISOString(), past = new Date(now - DAY / 4).toISOString();
  // Tanda del 23 (23 y 24): a las 23:45 del 23 todavía falta el segundo día.
  const b = { id: 'b-23', day: '2026-11-23', until: '2026-11-24', tickets: [ticket(1, 'pending', [soon]), ticket(2, 'lost', [past])] };
  const repo = { ...fakeRepo(null), batchesSince: async since => { assert.equal(since, '2026-11-12'); return [b]; } };
  const provider = { competitions: () => [], snapshot: async () => { throw new Error('no debe consultar partidos'); } };
  const out = await runJob('generate', { repo, provider, push: { configured: true }, now, timeZone: tz, legs: 3, days: 2, ticketThresholds: [0.67] });
  assert.equal(out.kept, true);
  assert.deepEqual(out.active, [{ day: '2026-11-23', tickets: [1] }]);
  assert.equal(out.nextBatch, '2026-11-25'); // a más tardar
  assert.equal(repo.calls.published, null);
  assert.deepEqual(repo.calls.notices.map(n => [n.key, n.title]), [['status:2026-11-24', '1 de 2 tickets siguen activos']]);
  assert.equal(repo.calls.delivered, 1); // se envía en la misma ejecución (23:45)
  // Si todos se resolvieron el primer día, la nueva sale esa misma noche.
  b.tickets[0].status = 'lost';
  await assert.rejects(runJob('generate', { repo, provider, now, timeZone: tz, legs: 3, days: 2 }), /no debe consultar/);
});

test('generate: la noche del segundo día sale tanda nueva aunque falten resultados, y lo avisa', async () => {
  const now = Date.parse('2026-11-25T06:45:00Z'), snapshot = demoSnapshot(now), past = new Date(now - DAY / 4).toISOString();
  const b = { id: 'b-23', day: '2026-11-23', until: '2026-11-24', tickets: [ticket(1, 'pending', [past])] };
  const repo = { ...fakeRepo(null), batchesSince: async () => [b] };
  const out = await runJob('generate', { repo, provider: { competitions: () => [], snapshot: async () => snapshot }, now, timeZone: tz, legs: 3, days: 2,
    minProbability: 0.5, ticketThresholds: [0.5] });
  const batch = repo.calls.published;
  assert.equal(batch.day, '2026-11-25');
  assert.equal(batch.until, '2026-11-26');
  assert.equal(out.batchId, batch.id);
  assert.equal(repo.calls.notices[0].title, 'Tus nuevos tickets ya están listos 🎟️');
  assert.match(repo.calls.notices[0].body, /^Aún no se actualizan los resultados de tu tanda del 23\/11\. Aquí están tus nuevos tickets: 1\. Partidos del /);
});

test('blockingTickets: las tandas antiguas de 7 días bloquean hasta su último día', () => {
  const now = Date.parse('2026-11-28T06:45:00Z'), t = [ticket(1, 'pending', ['2026-11-28T20:00:00Z'])];
  const old = { day: '2026-11-22', until: '2026-11-28', tickets: t }, bare = { day: '2026-11-22', tickets: t };
  for (const b of [old, bare]) {
    assert.equal(blockingTickets([b], '2026-11-28', now, tz).length, 1);
    assert.equal(blockingTickets([b], '2026-11-29', now + DAY, tz).length, 0);
  }
});

test('generate: una soñadora de 7 días en juego no frena los normales, y al revés', async () => {
  const now = Date.parse('2026-11-25T06:45:00Z'), snapshot = demoSnapshot(now), soon = new Date(now + DAY).toISOString();
  const run = async (tickets, extra = {}) => {
    const b = { id: 'b-24', day: '2026-11-24', until: '2026-11-30', tickets };
    const repo = { ...fakeRepo(null), batchesSince: async () => [b] };
    const out = await runJob('generate', { repo, provider: { competitions: () => [], snapshot: async () => structuredClone(snapshot) }, now, timeZone: tz,
      legs: 3, days: 2, dreamerDays: 7, dreamer: true, minProbability: 0.5, ticketThresholds: [0.5], ...extra });
    return { out, batch: repo.calls.published, notices: repo.calls.notices };
  };
  const both = [{ ...ticket(1, 'pending', [soon]), kind: 'dreamer', name: 'La soñadora', until: '2026-11-30' },
    { ...ticket(2, 'pending', [soon]), kind: 'dreamer15', name: 'La soñadora 1.5', until: '2026-11-30' }];
  const a = await run(both);
  assert.deepEqual(a.batch.tickets.map(t => [t.kind, t.until]), [[undefined, '2026-11-26']]);
  assert.equal(a.batch.until, '2026-11-26');
  assert.match(a.notices[0].body, /^Sigue en juego: La soñadora y La soñadora 1\.5\. Aquí están tus nuevos tickets: 1\./);
  // Normal en juego y soñadoras libres: no se crean normales ni se anuncian como faltantes.
  const c = await run([{ ...ticket(1, 'pending', [soon]), until: '2026-11-25' }]);
  assert.ok((c.batch?.tickets ?? []).every(t => t.kind?.startsWith('dreamer')));
  if (c.batch) assert.deepEqual([c.batch.maxTickets, c.batch.missingMatches], [0, 0]);
  // Toca un tipo pero no se forma nada: no se publica una tanda vacía que tape los activos.
  const d = await run(both, { ticketThresholds: [0.95], minProbability: 0.95 });
  assert.equal(d.batch, null);
  assert.equal(d.out.kept, true);
  assert.deepEqual(d.notices.map(n => n.key), ['status:2026-11-25']);
});

test('generateBatch: normales solo de 2 días y soñadoras de 7, sin repetir partidos', () => {
  const now = Date.parse('2026-11-25T06:45:00Z'), base = demoSnapshot(now), src = base.fixtures;
  const fixtures = Array.from({ length: 60 }, (_, i) => ({ ...src[i % src.length], id: `x${i}`, kickoff: new Date(now + (0.4 + (i % 6)) * DAY).toISOString() }));
  const b = generateBatch({ ...base, fixtures }, { now, timeZone: tz, day: '2026-11-25', days: 2, dreamerDays: 7, dreamer: true, legs: 3, minProbability: 0.5, ticketThresholds: [0.5, 0.5] });
  const local = x => dayKey(Date.parse(x.match.kickoff), tz);
  for (const t of b.tickets.filter(t => !t.kind)) assert.ok(t.selections.every(x => local(x) <= '2026-11-26'));
  const ids = b.tickets.flatMap(t => t.selections.map(x => x.match.id));
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(b.tickets.some(t => !t.kind));
  for (const t of b.tickets.filter(t => t.kind)) assert.equal(t.until, '2026-12-01');
  console.log('# formados', b.tickets.map(t => t.kind ?? 'normal').join());
});

test('generateBatch: las soñadoras no gastan los partidos de los próximos tickets normales', () => {
  const now = Date.parse('2026-11-25T06:45:00Z'), base = demoSnapshot(now), opts = { now, timeZone: tz, legs: 3, minProbability: 0.5, ticketThresholds: [0.5] };
  // Todos los partidos caen el tercer día: hoy no hay normales, pero sí el día 27.
  const fixtures = Array.from({ length: 40 }, (_, i) => ({ ...base.fixtures[i % base.fixtures.length], id: `x${i}`, kickoff: new Date(now + 2.5 * DAY).toISOString() }));
  const next = generateBatch({ ...base, fixtures }, { ...opts, day: '2026-11-27', days: 2 }).tickets[0].selections.map(x => x.match.id);
  const today = generateBatch({ ...base, fixtures }, { ...opts, day: '2026-11-25', days: 2, dreamerDays: 7, dreamer: true }).tickets;
  assert.equal(next.length, 3);
  assert.ok(today.length && today.every(t => t.kind?.startsWith('dreamer')));
  assert.ok(today.every(t => t.selections.every(x => !next.includes(x.match.id))));
});

test('generate crea tanda nueva de 7 días y la avisa cuando ya no queda ningún ticket activo', async () => {
  const now = Date.parse('2026-11-24T06:45:00Z'), snapshot = demoSnapshot(now);
  const latest = { id: 'b-old', day: '2026-11-21', tickets: [ticket(1, 'lost', [new Date(now).toISOString()]), ticket(2, 'won', [new Date(now).toISOString()])] };
  const repo = fakeRepo(latest);
  const provider = { competitions: () => [], snapshot: async () => snapshot };
  const out = await runJob('generate', { repo, provider, push: { configured: false }, now, timeZone: tz, legs: 3, days: 7,
    minProbability: 0.5, ticketThresholds: [0.5, 0.5, 0.5] });
  const batch = repo.calls.published;
  assert.equal(batch.days, 7);
  assert.equal(out.batchId, batch.id);
  assert.deepEqual(repo.calls.notices.map(n => n.key), [`new:${batch.id}`]);
  assert.equal(repo.calls.notices[0].title, 'Tus nuevos tickets ya están listos 🎟️');
  assert.match(repo.calls.notices[0].body, /^Tu tanda anterior terminó con 1 ticket ganado\./);
  assert.equal(repo.calls.delivered, 0); // sin Firebase no se intenta enviar
});

test('generate publica la tanda aunque falle la cola de avisos (sin migración 016)', async () => {
  const now = Date.parse('2026-11-24T06:45:00Z');
  const repo = { ...fakeRepo(null), enqueueNotice: async () => { throw new Error('Base de datos: HTTP 404'); } };
  const provider = { competitions: () => [], snapshot: async () => demoSnapshot(now) };
  const out = await runJob('generate', { repo, provider, now, timeZone: tz, legs: 3, days: 7, minProbability: 0.5, ticketThresholds: [0.5] });
  assert.ok(repo.calls.published);
  assert.deepEqual(out.notice, { error: 'Base de datos: HTTP 404' });
});

test('settle envía en la misma ejecución los avisos de ticket ganado', async () => {
  const sent = [];
  const repo = { acquireLock: async () => 'l', releaseLock: async () => {},
    pendingMatches: async () => [{ match_id: 'af-1', market: 'OVER_2_5' }],
    afResults: async () => [{ id: 'af-1', status: 'FINISHED', homeGoals: 2, awayGoals: 1 }],
    applyResults: async () => {},
    claimNotifications: async () => sent.length ? [] : [{ id: 'n1', lease: 'x', user_id: 'u', token: 'tok', ticket_id: 't3', attempts: 1 }],
    ownsDevice: async () => true, finishNotification: async (id, lease, status) => sent.push([id, status]) };
  const push = { configured: true, send: async () => 'sent' };
  const out = await runJob('settle', { repo, push, provider: { results: async () => [] } });
  assert.equal(out.checked, 1);
  assert.deepEqual(out.notified, { sent: 1, failed: 0 });
  assert.deepEqual(sent, [['n1', 'sent']]);
});
