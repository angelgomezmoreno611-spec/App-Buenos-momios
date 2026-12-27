import test from 'node:test';
import assert from 'node:assert/strict';
import { ensembleProbability, ensemblePredict, categoryOf, ENSEMBLE, ENSEMBLE_15, ENSEMBLE_VERSION } from '../src/ensemble.js';
import { predict } from '../src/model.js';
import { generateBatch } from '../src/tickets.js';
import { demoSnapshot } from '../src/demo.js';
import { fdCompetitionsFor } from '../src/config.js';

const now = Date.parse('2026-12-10T12:00:00Z');
const snap = demoSnapshot(now);
const fixture = snap.fixtures[0];
const team = (attack, defense, games = 30) => ({ attack, defense, games });
const input = (h, a, fittedAt = new Date(now - 3_600_000).toISOString()) => ({ mu: 1.4, home: 1.2, fittedAt, homeTeam: h, awayTeam: a });

test('ensembleProbability: aplica la logística fija, es monótona y queda en [0.05, 0.92]', () => {
  const logit = p => Math.log(p / (1 - p));
  const x = ENSEMBLE.intercept + ENSEMBLE.poisson * logit(0.7) + ENSEMBLE.strength * logit(0.6) + ENSEMBLE.leagueRate * logit(0.55);
  assert.ok(Math.abs(ensembleProbability({ poisson: 0.7, strength: 0.6, leagueRate: 0.55 }) - 1 / (1 + Math.exp(-x))) < 1e-12);
  assert.ok(ensembleProbability({ poisson: 0.7, strength: 0.7, leagueRate: 0.55 }) > ensembleProbability({ poisson: 0.7, strength: 0.6, leagueRate: 0.55 }));
  assert.equal(ensembleProbability({ poisson: 1, strength: 1, leagueRate: 1 }), 0.92);
  assert.equal(ensembleProbability({ poisson: 0, strength: 0, leagueRate: 0 }), 0.05);
});

test('ensemblePredict combina los dos modelos y explica cada probabilidad', () => {
  const main = predict(fixture, snap.history, { asOf: now });
  const p = ensemblePredict(fixture, snap.history, input(team(1.3, 1.2), team(1.2, 1.3)), { asOf: now });
  assert.equal(p.eligible, true);
  assert.equal(p.modelVersion, ENSEMBLE_VERSION);
  assert.equal(p.models.main, main.probability);
  assert.ok(Math.abs(p.probability - ensembleProbability({ poisson: main.poisson, strength: p.models.strength, leagueRate: main.leagueOverRate })) < 1e-12);
  assert.equal(p.category, categoryOf(p.probability));
  assert.ok(Math.abs(p.consensus.difference - Math.abs(main.probability - p.models.strength)) < 1e-12);
  assert.ok(Math.abs(p.expectedGoals - p.expectedHome - p.expectedAway) < 1e-12);
  assert.ok(p.reasons.some(r => r.includes('modelo de fuerza')));
});

test('ensemblePredict: sin fuerza descarta (ligas solo validadas con el ensamble) o usa el modelo principal', () => {
  const stale = input(team(1.3, 1.2), team(1.2, 1.3), new Date(now - 5 * 86_400_000).toISOString());
  const strict = ensemblePredict(fixture, snap.history, stale, { asOf: now, requireStrength: true });
  assert.equal(strict.eligible, false);
  assert.match(strict.reason, /fuerza/);
  const loose = ensemblePredict(fixture, snap.history, null, { asOf: now });
  assert.equal(loose.eligible, true);
  assert.equal(loose.probability, predict(fixture, snap.history, { asOf: now }).probability);
  const few = ensemblePredict(fixture, snap.history, input(team(1.3, 1.2, 3), team(1.2, 1.3)), { asOf: now, requireStrength: true });
  assert.equal(few.eligible, false);
});

test('ensemblePredict: over 1.5 con sus propios coeficientes; over 3.5 sigue con el modelo principal', () => {
  const ratings = input(team(1.3, 1.2), team(1.2, 1.3));
  const main = predict(fixture, snap.history, { asOf: now, line: 1.5 }), p = ensemblePredict(fixture, snap.history, ratings, { asOf: now, line: 1.5 });
  assert.equal(p.modelVersion, ENSEMBLE_VERSION);
  assert.equal(p.line, 1.5);
  assert.equal('category' in p, false); // las categorías solo se midieron en over 2.5
  assert.ok(Math.abs(p.probability - ensembleProbability({ poisson: main.poisson, strength: p.models.strength, leagueRate: main.leagueOverRate }, ENSEMBLE_15, 0.97)) < 1e-12);
  assert.deepEqual(ensemblePredict(fixture, snap.history, ratings, { asOf: now, line: 3.5 }), predict(fixture, snap.history, { asOf: now, line: 3.5 }));
});

test('sin fuerza: requireStrength "all" descarta también el over 1.5; true solo el over 2.5', () => {
  const run = requireStrength => generateBatch({ ...snap, fixtures: snap.fixtures.map(f => ({ ...f, ensembleInput: null, requireStrength })) },
    { now, legs: 3, maxTickets: 1, ticketThresholds: [0.5], dreamer: false }).tickets.flatMap(t => t.selections);
  assert.equal(run('all').length, 0);
  assert.ok(run(true).every(x => x.market === 'OVER_1_5'));
});

test('categoryOf: solo A, B y C (nada medido por encima de ~80%)', () => {
  assert.deepEqual([0.8, 0.75, 0.7, 0.65, 0.64].map(categoryOf), ['A', 'A', 'B', 'B', 'C']);
});

test('generateBatch usa el ensamble con ensembleInput y no publica datos internos', () => {
  const fixtures = snap.fixtures.map(f => ({ ...f, ensembleInput: input(team(1.4, 1.3), team(1.3, 1.4)), requireStrength: true }));
  const batch = generateBatch({ ...snap, fixtures }, { now, legs: 3, maxTickets: 1, ticketThresholds: [0.5], dreamer: false });
  const sel = batch.tickets.flatMap(t => t.selections);
  assert.ok(sel.length > 0);
  assert.ok(sel.every(s => s.prediction.modelVersion === ENSEMBLE_VERSION));
  assert.ok(sel.every(s => !('ensembleInput' in s.match) && !('requireStrength' in s.match)));
});

test('config: con BSD activo, Bundesliga y Eredivisie salen de football-data', () => {
  assert.equal(fdCompetitionsFor('PL,BL1,DED,SA', ['bsd-5', 'bsd-10']), 'PL,SA');
  assert.equal(fdCompetitionsFor('PL,BL1,DED,SA', ['bsd-5']), 'PL,DED,SA');
  assert.equal(fdCompetitionsFor(undefined, []), 'PL,PD,BL1,SA,FL1,DED,PPL,ELC,BSA');
  assert.equal(fdCompetitionsFor('', ['bsd-5', 'bsd-10']), 'PL,PD,SA,FL1,PPL,ELC,BSA');
});

test('generate: ligas de BSD usan el ensamble con la fuerza guardada y el nombre actual de la liga', async () => {
  const { runJob } = await import('../src/jobs.js');
  const relabel = m => m.league.id === 'demo-liga-0' ? { ...m, id: `bsd-${m.id}`, league: { id: 'bsd-18', name: 'BSD 18' }, cup: false, neutral: false } : null;
  const rows = [...snap.history, ...snap.fixtures].map(relabel).filter(Boolean);
  const teams = [...new Set(rows.flatMap(m => [m.home.id, m.away.id]))];
  let asked = [];
  const repo = { acquireLock: async () => 'l', releaseLock: async () => {}, getBatch: async () => null, usedMatches: async () => [], history: async () => [],
    batchesSince: async () => [], bsdMatches: async (since, f) => f.leagues ? rows : [],
    ratings: async ids => { asked.push(...ids); return { mu: 1.4, home: 1.2, fittedAt: new Date(now - 3_600_000).toISOString(),
      teams: new Map(teams.map(t => [t, { team: t, attack: 1.4, defense: 1.3, games: 30 }])) }; },
    publish: async b => { repo.published = b; return b.id; } };
  const provider = { competitions: () => [], snapshot: async () => ({ ...snap, fixtures: [], history: [] }) };
  await runJob('generate', { repo, provider, now, timeZone: 'America/Mazatlan', legs: 3, days: 7, ticketThresholds: [0.5], dreamer: false, bsd: { leagues: ['bsd-18'] } });
  const sel = repo.published.tickets.flatMap(t => t.selections);
  assert.ok(sel.length > 0);
  assert.ok(sel.every(s => s.prediction.modelVersion === ENSEMBLE_VERSION && s.match.league.name === 'MLS'));
  assert.ok(asked.length > 0);
});
