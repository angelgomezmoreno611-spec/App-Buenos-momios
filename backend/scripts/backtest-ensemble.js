import { readFile, readdir } from 'node:fs/promises';
import { predict, overLine } from '../src/model.js';
import { fitStrength } from '../src/strength.js';
import { BSD_CUPS, bsdLeague, BSD_VALIDATION } from '../src/bsd.js';
import { ENSEMBLE, ensembleProbability } from '../src/ensemble.js';

// Backtest del ensamble over 2.5 (src/ensemble.js) con la descarga única de BSD en
// data/bsd (events-AAAA-MM.json). Sin fuga: cada predicción usa solo partidos previos;
// la fuerza se reajusta cada semana con los 400 días anteriores (ligas y copas).
// Ajusta la logística SOLO con [desde, prueba) y la mide una vez en [prueba, …).
// Uso: npm run backtest:ensemble -- [AAAA-MM-DD desde] [AAAA-MM-DD prueba]   (~4 min, ~300 MB)
const [from = '2023-07-01', testFrom = '2025-07-01'] = process.argv.slice(2);
const START = Date.parse(from), TEST = Date.parse(testFrom), DAY = 86_400_000;
const dir = new URL('../data/bsd/', import.meta.url);
const all = [];
for (const f of (await readdir(dir)).filter(f => f.startsWith('events-')).sort()) {
  for (const e of JSON.parse(await readFile(new URL(f, dir), 'utf8'))) {
    if (e.status !== 'finished' || !Number.isInteger(e.hs) || !Number.isInteger(e.as) || e.hs < 0 || e.as < 0 || e.home === e.away) continue;
    const kickoff = new Date(e.date).toISOString();
    all.push({ id: `bsd-${e.id}`, league: { id: bsdLeague(e.league) }, kickoff, status: 'FINISHED',
      availableAt: new Date(Date.parse(kickoff) + 3 * 3_600_000).toISOString(), // como en producción
      home: { id: `bsd-${e.home}` }, away: { id: `bsd-${e.away}` }, homeGoals: e.hs, awayGoals: e.as, cup: BSD_CUPS.has(e.league), neutral: Boolean(e.neutral) });
  }
}
const matches = [...new Map(all.map(m => [m.id, m])).values()].sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff));
const byLeague = new Map();
for (const m of matches) if (!m.cup) (byLeague.get(m.league.id) ?? byLeague.set(m.league.id, []).get(m.league.id)).push(m);
const rows = [];
let fit = null, week = null;
for (const m of matches.filter(m => !m.cup && Date.parse(m.kickoff) >= START)) {
  const t = Date.parse(m.kickoff), wk = Math.floor(t / (7 * DAY)) * 7 * DAY;
  if (wk !== week) {
    week = wk;
    const f = fitStrength(matches.filter(x => { const k = Date.parse(x.kickoff); return k < wk && k >= wk - 400 * DAY; }), wk);
    fit = { mu: f.mu, home: f.home, teams: new Map(f.teams.map(x => [x.team, x])) };
    if (!rows.length || rows.length % 2000 < 40) console.error(new Date(wk).toISOString().slice(0, 10), rows.length);
  }
  const base = predict({ ...m, status: 'TIMED' }, byLeague.get(m.league.id), { asOf: t - 60_000 });
  const H = fit.teams.get(m.home.id), A = fit.teams.get(m.away.id);
  if (!base.eligible || !H || !A || H.games < 8 || A.games < 8) continue;
  const xg = fit.mu * (m.neutral ? 1 : fit.home) * H.attack * A.defense + fit.mu * A.attack * H.defense;
  rows.push({ league: m.league.id, test: t >= TEST, y: Number(m.homeGoals + m.awayGoals >= 3), main: base.probability,
    poisson: base.poisson, strength: Math.min(0.92, Math.max(0.05, overLine(xg, 2.5))), leagueRate: base.leagueOverRate });
}

// Regresión logística (Newton con L2 = 1) sobre logit de cada componente.
const logit = p => { const q = Math.min(0.999, Math.max(0.001, p)); return Math.log(q / (1 - q)); };
const feats = r => [1, logit(r.poisson), logit(r.strength), logit(r.leagueRate)];
function fitLogit(set) {
  let w = [0, 0, 0, 0];
  for (let it = 0; it < 50; it++) {
    const k = w.length, g = w.map((v, j) => (j ? v : 0)), H = w.map((_, i) => w.map((_, j) => (i === j && i ? 1 : 0)));
    for (const r of set) {
      const x = feats(r), p = 1 / (1 + Math.exp(-x.reduce((s, v, j) => s + v * w[j], 0)));
      for (let i = 0; i < k; i++) { g[i] += (p - r.y) * x[i]; for (let j = 0; j < k; j++) H[i][j] += p * (1 - p) * x[i] * x[j]; }
    }
    const M = H.map((row, i) => [...row, g[i]]);
    for (let i = 0; i < k; i++) for (let r = 0; r < k; r++) if (r !== i) { const f = M[r][i] / M[i][i]; for (let j = i; j <= k; j++) M[r][j] -= f * M[i][j]; }
    const d = M.map((row, i) => row[k] / row[i]);
    w = w.map((v, i) => v - d[i]);
    if (Math.max(...d.map(Math.abs)) < 1e-9) break;
  }
  return { intercept: w[0], poisson: w[1], strength: w[2], leagueRate: w[3] };
}
const fitted = fitLogit(rows.filter(r => !r.test));
const wilson = (k, n) => { const z = 1.96, p = k / n, d = 1 + z * z / n, c = p + z * z / (2 * n), h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)); return [+((c - h) / d).toFixed(3), +((c + h) / d).toFixed(3)]; };
function auc(set, key) {
  const s = [...set].sort((a, b) => a[key] - b[key]); let pos = 0, sum = 0;
  s.forEach((r, i) => { if (r.y) { pos++; sum += i + 1; } });
  return (sum - pos * (pos + 1) / 2) / (pos * (s.length - pos));
}
function report(set) {
  for (const r of set) { r.ensemble = ensembleProbability(r); r.refit = ensembleProbability(r, fitted); }
  const out = { matches: set.length, overRate: +(set.reduce((s, r) => s + r.y, 0) / set.length).toFixed(3) };
  for (const key of ['leagueRate', 'main', 'strength', 'ensemble', 'refit']) {
    let brier = 0, ll = 0;
    for (const r of set) { const p = Math.min(0.999, Math.max(0.001, r[key])); brier += (p - r.y) ** 2; ll -= r.y * Math.log(p) + (1 - r.y) * Math.log(1 - p); }
    const picks = [0.67, 0.7, 0.75].map(t => { const s = set.filter(r => r[key] >= t), k = s.reduce((a, r) => a + r.y, 0);
      return { threshold: t, picks: s.length, hitRate: s.length ? +(k / s.length).toFixed(3) : null, ci95: s.length ? wilson(k, s.length) : null }; });
    out[key] = { brier: +(brier / set.length).toFixed(4), logLoss: +(ll / set.length).toFixed(4), auc: +auc(set, key).toFixed(4), picks };
  }
  out.reliability = [];
  for (let b = 0.3; b < 0.85; b += 0.05) { const s = set.filter(r => r.ensemble >= b && r.ensemble < b + 0.05);
    if (s.length) out.reliability.push({ from: +b.toFixed(2), n: s.length, predicted: +(s.reduce((a, r) => a + r.ensemble, 0) / s.length).toFixed(3), actual: +(s.reduce((a, r) => a + r.y, 0) / s.length).toFixed(3) }); }
  return out;
}
const validated = new Set(Object.keys(BSD_VALIDATION.OVER_2_5));
console.log(JSON.stringify({
  fitted: Object.fromEntries(Object.entries(fitted).map(([k, v]) => [k, +v.toFixed(3)])), production: ENSEMBLE,
  fit: { from, to: testFrom, all: report(rows.filter(r => !r.test)), validatedLeagues: report(rows.filter(r => !r.test && validated.has(r.league))) },
  test: { from: testFrom, all: report(rows.filter(r => r.test)), validatedLeagues: report(rows.filter(r => r.test && validated.has(r.league))) },
  note: '"ensemble" usa los coeficientes de producción; "refit" los recién ajustados con el periodo de ajuste. Nunca elegir con "test".'
}, null, 2));
