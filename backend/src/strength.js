import { overLine } from './model.js';

// Modelo de fuerza: cada equipo tiene un multiplicador de ataque y otro de defensa
// (goles que concede), más un promedio global y la ventaja de local:
//   goles local = mu · H · ataque(local) · defensa(visitante)
//   goles visita = mu · ataque(visitante) · defensa(local)
// Se ajusta con TODAS las competiciones de BSD a la vez (ligas y copas): las copas
// europeas conectan las ligas y así se comparan equipos de ligas distintas. Partidos
// recientes pesan más (vida media `halfLife` días) y un prior de `prior` partidos
// promedio encoge cada multiplicador hacia 1. Actualización por bloques (estable).
// Backtest 2026-11-22 (reajuste semanal solo con partidos anteriores, 400 días):
// Champions over 2.5 ≥0.67 → 69.4% (72) en 2023-08/2025-06 y 80.7% (88) en 2025-07/
// 2026-11; Brier 0.224 frente a 0.235 de la tasa base. Europa y Conference: no mejora.
export const STRENGTH_VERSION = 'strength-v1';
export const STRENGTH_PARAMS = Object.freeze({ halfLife: 365, prior: 3, iterations: 60, minGames: 8 });
const DAY = 86_400_000;

// matches: [{ home: { id }, away: { id }, kickoff, homeGoals, awayGoals, neutral }]
export function fitStrength(matches, now = Date.now(), { halfLife, prior, iterations } = STRENGTH_PARAMS) {
  const games = matches.filter(m => Number.isInteger(m.homeGoals) && Number.isInteger(m.awayGoals) && m.homeGoals >= 0 && m.awayGoals >= 0
    && m.home.id !== m.away.id && Date.parse(m.kickoff) < now);
  // Arreglos tipados e índices por equipo: generate la ejecuta en línea.
  const n = games.length, index = new Map(), H = new Int32Array(n), V = new Int32Array(n), w = new Float64Array(n);
  const idOf = t => { let i = index.get(t); if (i === undefined) index.set(t, i = index.size); return i; };
  games.forEach((m, i) => { H[i] = idOf(m.home.id); V[i] = idOf(m.away.id);
    w[i] = Math.exp(-Math.LN2 * (now - Date.parse(m.kickoff)) / (halfLife * DAY)); });
  const k = index.size, attack = new Float64Array(k).fill(1), defense = new Float64Array(k).fill(1), count = new Int32Array(k);
  for (let i = 0; i < n; i++) { count[H[i]]++; count[V[i]]++; }
  let mu = 1.35, home = 1.2;
  const obs = new Float64Array(k), exp = new Float64Array(k);
  const fieldOf = i => games[i].neutral ? 1 : home;
  for (let it = 0; it < iterations; it++) {
    obs.fill(0); exp.fill(0);
    for (let i = 0; i < n; i++) {
      obs[H[i]] += w[i] * games[i].homeGoals; exp[H[i]] += w[i] * mu * fieldOf(i) * defense[V[i]];
      obs[V[i]] += w[i] * games[i].awayGoals; exp[V[i]] += w[i] * mu * defense[H[i]];
    }
    for (let j = 0; j < k; j++) attack[j] = (obs[j] + prior * mu) / (exp[j] + prior * mu);
    obs.fill(0); exp.fill(0);
    for (let i = 0; i < n; i++) {
      obs[V[i]] += w[i] * games[i].homeGoals; exp[V[i]] += w[i] * mu * fieldOf(i) * attack[H[i]];
      obs[H[i]] += w[i] * games[i].awayGoals; exp[H[i]] += w[i] * mu * attack[V[i]];
    }
    for (let j = 0; j < k; j++) defense[j] = (obs[j] + prior * mu) / (exp[j] + prior * mu);
    let o = 0, e = 0;
    for (let i = 0; i < n; i++) if (!games[i].neutral) { o += w[i] * games[i].homeGoals; e += w[i] * mu * attack[H[i]] * defense[V[i]]; }
    if (e > 0) home = o / e;
    o = 0; e = 0;
    for (let i = 0; i < n; i++) {
      o += w[i] * (games[i].homeGoals + games[i].awayGoals);
      e += w[i] * (fieldOf(i) * attack[H[i]] * defense[V[i]] + attack[V[i]] * defense[H[i]]);
    }
    if (e > 0) mu = o / e;
  }
  const teams = [...index].map(([team, i]) => ({ team, attack: attack[i], defense: defense[i], games: count[i] }));
  return { mu, home, teams, fittedAt: new Date(now).toISOString(), matches: n };
}

// input: { mu, home, homeTeam: { attack, defense, games }, awayTeam: {...}, fittedAt }
export function strengthPredict(fixture, input, { asOf = Date.now(), line = 2.5, minGames = STRENGTH_PARAMS.minGames } = {}) {
  const reject = reason => ({ eligible: false, matchId: fixture.id, reason });
  if (!input?.homeTeam || !input?.awayTeam) return reject('Equipo sin fuerza calculada');
  if (input.homeTeam.games < minGames || input.awayTeam.games < minGames) return reject(`Menos de ${minGames} partidos recientes de algún equipo`);
  if (!(Date.parse(fixture.kickoff) > asOf)) return reject('El partido ya empezó o no tiene horario');
  // Ratings de hace más de 3 días: datos viejos, no se usan.
  if (!(asOf - Date.parse(input.fittedAt) < 3 * DAY)) return reject('Fuerza de equipos desactualizada');
  const expectedHome = input.mu * (fixture.neutral ? 1 : input.home) * input.homeTeam.attack * input.awayTeam.defense;
  const expectedAway = input.mu * input.awayTeam.attack * input.homeTeam.defense;
  const probability = Math.min(line === 1.5 ? 0.97 : 0.92, Math.max(0.05, overLine(expectedHome + expectedAway, line)));
  return { eligible: true, matchId: fixture.id, line, probability, expectedGoals: expectedHome + expectedAway, expectedHome, expectedAway,
    modelVersion: STRENGTH_VERSION, asOf: new Date(asOf).toISOString(),
    reasons: [`Goles esperados: ${expectedHome.toFixed(2)} + ${expectedAway.toFixed(2)} = ${(expectedHome + expectedAway).toFixed(2)}.`,
      'Fuerza de ataque y defensa calculada con todas las competiciones (ligas y copas) del último año.',
      'Sin ajuste por alineaciones, lesiones ni contexto de la eliminatoria.'] };
}
