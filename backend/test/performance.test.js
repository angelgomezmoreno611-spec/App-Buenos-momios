import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { performanceReport, wilson } from '../src/performance.js';
import { createApp } from '../src/app.js';
import { SupabaseRepository } from '../src/repository.js';

const now = Date.parse('2026-12-10T12:00:00Z'), DAY = 86_400_000;
const row = (id, result, probability, daysAgo, extra = {}) => ({ matchId: id, market: 'OVER_2_5', result, probability,
  modelVersion: 'ensemble-logit-v1', kickoff: new Date(now - daysAgo * DAY).toISOString(), league: 'MLS', ...extra });

test('performanceReport cuenta falladas, excluye pendientes/revisión y mide la diferencia con lo prometido', () => {
  const rows = [row('bsd-1', 'won', 0.7, 2), row('bsd-2', 'lost', 0.7, 3), row('bsd-3', 'won', 0.8, 20), row('bsd-4', 'pending', 0.7, -1),
    row('fc-5', 'review', 0.66, 1, { modelVersion: 'form-af-v1-shrink', league: 'Eliteserien' }),
    row('fd-6', 'lost', 0.62, 40, { market: 'OVER_1_5', modelVersion: 'goals-poisson-shrinkage-v1', league: 'Premier League' })];
  const r = performanceReport(rows, [{ status: 'won' }, { status: 'lost' }, { status: 'pending' }], now);
  assert.deepEqual([r.overall.settled, r.overall.won, r.overall.lost, r.overall.pending, r.overall.review], [4, 2, 2, 1, 1]);
  assert.equal(r.overall.hitRate, 0.5);
  assert.ok(Math.abs(r.overall.meanProbability - (0.7 + 0.7 + 0.8 + 0.62) / 4) < 1e-12);
  assert.ok(r.overall.gap < 0); // prometió más de lo que acertó
  assert.deepEqual([r.last7Days.settled, r.last30Days.settled], [2, 3]);
  assert.equal(r.bySource.find(x => x.key === 'Bzzoiro (BSD)').settled, 3);
  assert.equal(r.byModel.find(x => x.key === 'Ensamble (liga + fuerza)').won, 2);
  assert.deepEqual(r.byBand.map(x => x.key), ['60-65%', '65-70%', '70-75%', '80-85%']);
  assert.deepEqual(r.byMonth.map(x => x.key), ['2026-12', '2026-11', '2026-10']);
  assert.equal(r.byLeague[0].key, 'MLS');
  assert.deepEqual(r.tickets, { won: 1, lost: 1, active: 1 });
});

test('wilson: intervalo al 95% razonable', () => {
  const [lo, hi] = wilson(70, 100);
  assert.ok(lo > 0.6 && lo < 0.62 && hi > 0.78 && hi < 0.79);
  assert.equal(wilson(0, 0), null);
});

async function request(app, path, headers = {}) {
  const req = Readable.from([]);
  Object.assign(req, { url: path, method: 'GET', headers });
  let payload;
  const res = { statusCode: 200, setHeader() {}, end(data) { payload = data ? JSON.parse(data) : null; } };
  await app(req, res);
  return { status: res.statusCode, body: payload };
}

test('/api/performance exige sesión y usa la caché', async () => {
  let calls = 0;
  const repo = { authenticate: async h => h === 'Bearer ok' ? { id: 'u' } : null,
    performanceRows: async () => { calls++; return { rows: [row('bsd-1', 'won', 0.7, 2)], tickets: [] }; } };
  const app = createApp({ mode: 'live', repo });
  assert.equal((await request(app, '/api/performance')).status, 401);
  const ok = await request(app, '/api/performance', { authorization: 'Bearer ok' });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.overall.won, 1);
  await request(app, '/api/performance', { authorization: 'Bearer ok' });
  assert.equal(calls, 1);
  const demo = await request(createApp({ mode: 'demo' }), '/api/performance');
  assert.equal(demo.body.demo, true);
  assert.equal(demo.body.overall.settled, 0);
});

test('performanceRows une selecciones con la liga del payload de la tanda', async () => {
  const fetcher = async url => {
    const u = String(url);
    const body = u.includes('/batches?') ? [{ payload: { tickets: [{ selections: [{ match: { id: 'bsd-1', league: { name: 'MLS' } } }] }] } }]
      : u.includes('/selections?') ? [{ match_id: 'bsd-1', market: 'OVER_2_5', result: 'won', kickoff: '2026-12-08T01:00:00+00:00', probability: '0.71', model: 'ensemble-logit-v1' }]
        : [{ status: 'won', kind: 'normal' }];
    return Response.json(body);
  };
  const repo = new SupabaseRepository({ url: 'https://x.supabase.co', secretKey: 'sb_secret_x', publishableKey: 'p', fetcher });
  const { rows, tickets } = await repo.performanceRows();
  assert.deepEqual(rows, [{ matchId: 'bsd-1', market: 'OVER_2_5', result: 'won', kickoff: '2026-12-08T01:00:00.000Z', probability: 0.71,
    modelVersion: 'ensemble-logit-v1', league: 'MLS' }]);
  assert.equal(tickets.length, 1);
});
