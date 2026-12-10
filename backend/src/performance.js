// Panel de rendimiento: lo que de verdad pasó con cada selección publicada.
// Se calcula con lo guardado antes del partido (probabilidad y versión del modelo no
// cambian después) y su resultado. Las falladas cuentan igual que las acertadas;
// "review" y "pending" no entran en el porcentaje.
const SOURCES = { fd: 'football-data.org', fdu: 'CSV football-data.co.uk', oldb: 'OpenLigaDB', af: 'API-Football', fc: 'Football Charts', bsd: 'Bzzoiro (BSD)' };
const MODELS = { 'goals-poisson-shrinkage-v1': 'Modelo de la liga', 'strength-v1': 'Modelo de fuerza', 'ensemble-logit-v1': 'Ensamble (liga + fuerza)',
  'form-af-v1-shrink': 'Modelo de forma (API-Football)' };
const BANDS = [0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9];

// Intervalo de Wilson al 95% para el porcentaje de aciertos.
export function wilson(k, n) {
  if (!n) return null;
  const z = 1.96, p = k / n, d = 1 + z * z / n, c = p + z * z / (2 * n), h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
  return [Math.max(0, (c - h) / d), Math.min(1, (c + h) / d)];
}
function group(rows, keyOf) {
  const map = new Map();
  for (const r of rows) { const k = keyOf(r); if (k == null) continue; if (!map.has(k)) map.set(k, []); map.get(k).push(r); }
  return [...map].map(([key, list]) => ({ key, ...summary(list) }));
}
function summary(rows) {
  const settled = rows.filter(r => r.result === 'won' || r.result === 'lost');
  const won = settled.filter(r => r.result === 'won').length, withP = settled.filter(r => Number.isFinite(r.probability));
  const meanProbability = withP.length ? withP.reduce((s, r) => s + r.probability, 0) / withP.length : null;
  const hitRate = settled.length ? won / settled.length : null;
  return { total: rows.length, settled: settled.length, won, lost: settled.length - won,
    pending: rows.filter(r => r.result === 'pending').length, review: rows.filter(r => r.result === 'review').length,
    hitRate, ci95: wilson(won, settled.length), meanProbability,
    // Positivo: acertó más de lo que prometía. Negativo: el modelo prometió de más.
    gap: hitRate != null && meanProbability != null ? hitRate - meanProbability : null };
}
const bandOf = p => {
  if (!Number.isFinite(p)) return null;
  const lo = [...BANDS].reverse().find(b => p >= b);
  return lo == null ? '<60%' : `${Math.round(lo * 100)}-${Math.round(lo * 100) + 5}%`;
};

// rows: [{ matchId, market, result, probability, modelVersion, kickoff, league }]
// tickets: [{ status, kind }]
export function performanceReport(rows, tickets = [], now = Date.now()) {
  const sortDesc = list => list.sort((a, b) => b.settled - a.settled || String(a.key).localeCompare(String(b.key)));
  const month = r => r.kickoff?.slice(0, 7) ?? null;
  const since = days => rows.filter(r => Date.parse(r.kickoff) >= now - days * 86_400_000 && Date.parse(r.kickoff) <= now);
  const ticketCount = s => tickets.filter(t => t.status === s).length;
  return {
    generatedAt: new Date(now).toISOString(),
    overall: summary(rows),
    last7Days: summary(since(7)), last30Days: summary(since(30)),
    byMarket: sortDesc(group(rows, r => r.market)),
    bySource: sortDesc(group(rows, r => SOURCES[r.matchId?.split('-')[0]] ?? 'Otra')),
    byModel: sortDesc(group(rows, r => MODELS[r.modelVersion] ?? r.modelVersion ?? 'Sin versión')),
    byBand: group(rows, r => bandOf(r.probability)).sort((a, b) => String(a.key).localeCompare(String(b.key))),
    byMonth: group(rows, month).sort((a, b) => String(b.key).localeCompare(String(a.key))),
    byLeague: sortDesc(group(rows, r => r.league ?? null)).slice(0, 30),
    tickets: { won: ticketCount('won'), lost: ticketCount('lost'), active: tickets.filter(t => ['pending', 'review'].includes(t.status)).length },
    note: 'Todas las selecciones publicadas, incluidas las falladas. La probabilidad es la que se publicó antes del partido.'
  };
}
