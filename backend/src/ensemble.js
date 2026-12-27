import { predict } from './model.js';
import { strengthPredict } from './strength.js';

// Ensamble over 2.5 para ligas de BSD: regresión logística sobre
//   logit(Poisson del modelo principal), logit(modelo de fuerza), logit(tasa over de la liga).
// Coeficientes ajustados UNA vez con partidos de liga de BSD 2023-07 a 2025-06 (28 393
// predicciones, cada una solo con datos previos al partido) y medidos sin tocar en
// 2025-07 a 2026-11 (19 538). Script: backend/scripts/backtest-ensemble.js.
// Resultado (todas las ligas BSD, umbral 0.67): ajuste 72.2% (457), prueba 73.9% (483);
// modelo principal solo: 66.7% (833) y 69.3% (797). Brier prueba 0.2430 vs 0.2456.
// Calibración en prueba: predice 0.67 → acierta 0.735; 0.72 → 0.747; 0.77 → 0.735.
// Probados y descartados en el mismo backtest (no mejoraron fuera de muestra):
// - exigir consenso entre modelos (diferencia ≤10 o ≤15 pp) → igual o peor acierto;
// - recortar goleadas (máx. 3 o 4 goles por equipo en el historial) → Brier peor;
// - el componente empírico (frecuencia over de cada equipo) → peso 0 en la logística.
export const ENSEMBLE_VERSION = 'ensemble-logit-v1';
export const ENSEMBLE = Object.freeze({ intercept: 0.035, poisson: 0.132, strength: 0.426, leagueRate: 0.359 });
export const ENSEMBLE_EVIDENCE = Object.freeze({
  period: '2025-07 a 2026-11', fitted: '2023-07 a 2025-06', source: 'Bzzoiro Sports Data (ligas)', market: 'OVER_2_5',
  threshold: 0.67, picks: 483, hitRate: 0.739
});
// Over 1.5: misma forma y mismo periodo de ajuste (BSD 2023-07 a 2025-06, 2026-12-27). Prueba BSD
// 2025-07 a 2026-11, ≥0.82: 86.0% (1848) frente a 83.9% (2867) del Poisson principal.
export const ENSEMBLE_15 = Object.freeze({ intercept: 0.138, poisson: 0.200, strength: 0.354, leagueRate: 0.336 });
export const ENSEMBLE_EVIDENCE_15 = Object.freeze({ ...ENSEMBLE_EVIDENCE, market: 'OVER_1_5', threshold: 0.82, picks: 1848, hitRate: 0.86 });
// Fuera de BSD (coeficientes ajustados sin esos datos), over 2.5 ≥0.67, ensamble frente al modelo anterior:
// Football Charts, 58 ligas 2024-2026: 71.6% (595) frente a 67.2% (863) del modelo de forma;
// OpenFootball, 5 grandes ligas hasta 2023-06: 67.8% (171) frente a 63.1% (260) del principal;
// CSV, 9 ligas hasta 2023-06: 72.5% (120) frente a 62.7% (204) del principal.
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const logit = p => { const q = clamp(p, 0.001, 0.999); return Math.log(q / (1 - q)); };

// Probabilidad calibrada de la línea de `c`. Entradas: probabilidades ya calculadas para esa línea.
export function ensembleProbability({ poisson, strength, leagueRate }, c = ENSEMBLE, max = 0.92) {
  const x = c.intercept + c.poisson * logit(poisson) + c.strength * logit(strength) + c.leagueRate * logit(leagueRate);
  return clamp(1 / (1 + Math.exp(-x)), 0.05, max);
}
// Categorías solo sobre probabilidad calibrada. En el backtest nada pasó de ~0.80, así
// que S/S+ no se usan: mostrarlas sería prometer algo no medido.
export const categoryOf = p => p >= 0.75 ? 'A' : p >= 0.65 ? 'B' : 'C';
const consensusOf = diff => diff < 0.05 ? 'alto' : diff < 0.10 ? 'aceptable' : diff < 0.15 ? 'bajo' : 'muy bajo';
const pct = p => `${Math.round(p * 100)}%`;

// fixture con `ensembleInput` (ratings de fuerza, mismo formato que strengthPredict).
// Over 2.5 y over 1.5; otras líneas: modelo principal sin cambios. Si falta la fuerza de algún
// equipo, se descarta (`requireStrength`) o se usa solo el modelo principal.
export function ensemblePredict(fixture, history, input, { requireStrength = false, ...opts } = {}) {
  const main = predict(fixture, history, opts);
  const line = opts.line ?? 2.5, coefficients = { 2.5: ENSEMBLE, 1.5: ENSEMBLE_15 }[line];
  if (!main.eligible || !coefficients) return main;
  const strength = strengthPredict(fixture, input, opts);
  if (!strength.eligible) {
    if (requireStrength) return { eligible: false, matchId: fixture.id, reason: `Sin modelo de fuerza: ${strength.reason}` };
    return { ...main, reasons: [...main.reasons, `Sin modelo de fuerza (${strength.reason}): solo modelo principal.`] };
  }
  const probability = ensembleProbability({ poisson: main.poisson, strength: strength.probability, leagueRate: main.leagueOverRate }, coefficients, line === 1.5 ? 0.97 : 0.92);
  const evidence = line === 1.5 ? ENSEMBLE_EVIDENCE_15 : ENSEMBLE_EVIDENCE;
  const diff = Math.abs(main.probability - strength.probability);
  const expectedHome = (main.expectedHome + strength.expectedHome) / 2, expectedAway = (main.expectedAway + strength.expectedAway) / 2;
  return {
    ...main, probability, rawProbability: main.rawProbability, calibrated: true, ...(line === 2.5 ? { category: categoryOf(probability) } : {}),
    expectedHome, expectedAway, expectedGoals: expectedHome + expectedAway,
    models: { main: main.probability, poisson: main.poisson, strength: strength.probability, ensemble: probability },
    consensus: { difference: diff, level: consensusOf(diff) },
    modelVersion: ENSEMBLE_VERSION, componentVersions: [main.modelVersion, strength.modelVersion],
    reasons: [
      ...main.reasons.slice(0, 2),
      `Goles esperados: ${expectedHome.toFixed(2)} + ${expectedAway.toFixed(2)} = ${(expectedHome + expectedAway).toFixed(2)} (promedio de los dos modelos).`,
      `Modelo de la liga ${pct(main.probability)}, modelo de fuerza ${pct(strength.probability)}, combinado ${pct(probability)} (consenso ${consensusOf(diff)}).`,
      `Combinado calibrado con 47 931 partidos de BSD: con ≥${pct(evidence.threshold)} acertó ${pct(evidence.hitRate)} en prueba (${evidence.picks} selecciones).`,
      'Sin ajuste por alineaciones, lesiones, clima o motivación (no hay datos verificables para medirlo).'
    ]
  };
}
