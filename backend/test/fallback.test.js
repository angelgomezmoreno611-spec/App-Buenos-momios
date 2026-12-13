import test from 'node:test';
import assert from 'node:assert/strict';
import { sameTeam, findSameMatch } from '../src/fallback.js';
import { settleFallback, runJob } from '../src/jobs.js';

const DAY = 86_400_000, now = Date.parse('2026-12-10T20:00:00Z');
const m = (home, away, kickoff, extra = {}) => ({ home: { name: home }, away: { name: away }, kickoff, ...extra });

test('sameTeam reconoce el mismo club con nombres distintos entre fuentes', () => {
  for (const [a, b] of [['Lausanne', 'FC Lausanne-Sport'], ['Aalesund', 'Aalesunds FK'], ['Southend', 'Southend United'],
    ['Jong Utrecht', 'Jong FC Utrecht'], ['Rosenborg', 'Rosenborg BK'], ['Lech Poznan', 'Lech Poznań'], ['Forest Green', 'Forest Green Rovers']]) {
    assert.ok(sameTeam(a, b), `${a} = ${b}`);
  }
  for (const [a, b] of [['Forest Green', 'Nottingham Forest'], ['Lech Poznan W', 'Lech Poznań'], ['Hamburger SV II', 'Hamburger SV'],
    ['Jong Ajax', 'AFC Ajax'], ['St. Pauli II', 'FC St. Pauli'], ['Carlisle', 'Tamworth'], ['', 'Vaduz']]) {
    assert.ok(!sameTeam(a, b), `${a} ≠ ${b}`);
  }
});

test('findSameMatch exige local y visitante, ±36 h y un único candidato', () => {
  const k = '2026-11-24T19:45:00.000Z';
  const fg = m('Forest Green Rovers', 'Southend United', k, { status: 'FINISHED', homeGoals: 0, awayGoals: 2 });
  assert.equal(findSameMatch(m('Forest Green', 'Southend', k), [fg, m('Forest Green Rovers', 'Tamworth', '2026-11-28T15:00:00Z')]), fg);
  assert.equal(findSameMatch(m('Southend', 'Forest Green', k), [fg]), null); // local/visitante invertidos
  assert.equal(findSameMatch(m('Forest Green', 'Southend', '2026-11-27T19:45:00Z'), [fg]), null); // 3 días de diferencia
  assert.equal(findSameMatch(m('Forest Green', 'Southend', k), [fg, { ...fg }]), null); // ambiguo
});

test('settleFallback: resultado de BSD por nombres, aplazado a revisión y plazo de 3 días', async () => {
  const ago = d => new Date(now - d * DAY).toISOString();
  const pending = [
    { match_id: 'fdu-SWZ-x', market: 'OVER_2_5', result: 'pending', kickoff: ago(18), batch_id: 'b1' }, // BSD terminado
    { match_id: 'fc-holland2-y', market: 'OVER_2_5', result: 'pending', kickoff: ago(6), batch_id: 'b1' }, // BSD aplazado
    { match_id: 'af-1', market: 'OVER_2_5', result: 'pending', kickoff: ago(4), batch_id: 'b1' }, // nadie lo tiene, >3 días
    { match_id: 'af-2', market: 'OVER_2_5', result: 'pending', kickoff: ago(1), batch_id: 'b1' }, // nadie, <3 días: sigue pendiente
    { match_id: 'af-3', market: 'OVER_2_5', result: 'review', kickoff: ago(9), batch_id: 'b1' }, // ya en revisión: no se toca
    { match_id: 'fc-z', market: 'OVER_2_5', result: 'pending', kickoff: ago(5), batch_id: 'b1' } // su fuente ya lo resolvió
  ];
  const info = new Map([['fdu-SWZ-x', m('Lausanne', 'Vaduz', ago(18))], ['fc-holland2-y', m('Jong Utrecht', 'Almere City', ago(6))],
    ['af-1', m('Pardubice II', 'Horní Ředice', ago(4))], ['af-2', m('A', 'B', ago(1))], ['af-3', m('C', 'D', ago(9))]]);
  const bsd = [m('FC Lausanne-Sport', 'FC Vaduz', ago(18), { status: 'FINISHED', homeGoals: 2, awayGoals: 2 }),
    m('Jong FC Utrecht', 'Almere City FC', ago(6), { status: 'POSTPONED', homeGoals: null, awayGoals: null }),
    m('FK Pardubice', 'FC Zbrojovka Brno', ago(4), { status: 'FINISHED', homeGoals: 1, awayGoals: 1 })];
  let asked = [];
  const repo = { selectionMatches: async ids => { asked = ids; return info; }, bsdNear: async () => bsd };
  const out = await settleFallback(repo, pending, [{ matchId: 'fc-z', result: 'won' }], now);
  assert.deepEqual(asked, ['b1']);
  assert.deepEqual(out.results, [
    { matchId: 'fdu-SWZ-x', result: 'won', score: '2–2' },
    { matchId: 'fc-holland2-y', result: 'review', score: null, postponed: true }, // settle lo anula tras 48 h
    { matchId: 'af-1', result: 'review', score: null }
  ]);
  assert.deepEqual([out.found, out.review], [2, 1]);
  // Repositorios sin estos métodos (o filas sin hora): no hace nada.
  assert.deepEqual((await settleFallback({}, pending, [], now)).results, []);
});

test('settle aplica el respaldo después de las fuentes propias', async () => {
  const applied = [];
  const repo = { acquireLock: async () => 'l', releaseLock: async () => {},
    pendingMatches: async () => [{ match_id: 'fdu-NOR-a', market: 'OVER_2_5', result: 'pending', kickoff: new Date(now - 18 * DAY).toISOString(), batch_id: 'b' }],
    csvResults: async () => [{ id: 'fdu-NOR-a', status: 'TIMED' }],
    selectionMatches: async () => new Map([['fdu-NOR-a', m('Aalesund', 'Rosenborg', new Date(now - 18 * DAY).toISOString())]]),
    bsdNear: async () => [m('Aalesunds FK', 'Rosenborg BK', new Date(now - 18 * DAY).toISOString(), { status: 'FINISHED', homeGoals: 2, awayGoals: 2 })],
    applyResults: async r => applied.push(...r) };
  const out = await runJob('settle', { repo, provider: { results: async () => [] }, now, timeZone: 'America/Mazatlan' });
  assert.deepEqual(applied.at(-1), { matchId: 'fdu-NOR-a', result: 'won', score: '2–2' });
  assert.deepEqual(out.fallback, { found: 1, review: 0 });
});

test('settle anula aplazados que siguen sin jugarse 48 h después; antes quedan en revisión', async () => {
  const applied = [], at = h => new Date(now - h * 3_600_000).toISOString();
  const repo = { acquireLock: async () => 'l', releaseLock: async () => {},
    pendingMatches: async () => [
      { match_id: 'fd-1', market: 'OVER_2_5', result: 'review', kickoff: at(150), batch_id: 'b' },
      { match_id: 'fd-2', market: 'OVER_2_5', result: 'pending', kickoff: at(20), batch_id: 'b' },
      { match_id: 'fd-3', market: 'OVER_2_5', result: 'review', kickoff: at(100), batch_id: 'b' }],
    selectionMatches: async () => new Map(), bsdNear: async () => [],
    applyResults: async r => applied.push(...r) };
  const provider = { results: async () => [{ id: 'fd-1', status: 'POSTPONED' }, { id: 'fd-2', status: 'CANCELLED' }, { id: 'fd-3', status: 'AWARDED' }] };
  const out = await runJob('settle', { repo, provider, now, timeZone: 'America/Mazatlan' });
  assert.deepEqual(applied, [
    { matchId: 'fd-1', result: 'void', score: null },
    { matchId: 'fd-2', result: 'review', score: null },   // aún no pasan 48 h
    { matchId: 'fd-3', result: 'review', score: null }]); // adjudicado: no se anula
  assert.equal(out.voided, 1);
});
