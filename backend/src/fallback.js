// Respaldo de liquidación: cuando la fuente de un partido no trae su resultado (la liga
// pasó a BSD y la fuente vieja ya no se actualiza, API-Football suspendida, Football
// Charts sin dato…), se busca el mismo partido en bsd_matches por nombres de equipos.
// Si nadie tiene resultado `STALE_MS` después del inicio, pasa a revisión (se corrige
// sola si el resultado aparece después: settle revisa también las de revisión).
export const STALE_MS = 3 * 86_400_000;
export const NEAR_MS = 36 * 3_600_000;

// Palabras que no identifican a un club (siglas societarias, artículos, sufijos).
const NOISE = new Set(['fc', 'cf', 'sc', 'ac', 'afc', 'bk', 'fk', 'sk', 'if', 'ik', 'cd', 'ud', 'sd', 'club', 'de', 'the', 'sv', 'vfb', 'vfl',
  'tsv', 'fsv', 'sport', 'sports', 'calcio', 'us', 'as', 'rc', 'sp', 'ca', 'cs', 'kv', 'kfc', 'rsc']);
export function teamTokens(name) {
  return String(name ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/ł/g, 'l').replace(/ø/g, 'o').replace(/æ/g, 'ae').replace(/ß/g, 'ss')
    .split(/[^a-z0-9]+/).filter(t => t && !NOISE.has(t));
}
// Mismo club: cada palabra del nombre más corto aparece en el otro (o una es prefijo de
// la otra con ≥4 letras: "Aalesund" / "Aalesunds"). "II", "U23", "W" deben coincidir.
const MARKS = ['ii', 'iii', 'b', 'u23', 'u21', 'u19', 'w', 'women', 'women\'s', 'jong'];
const markOf = t => t.filter(w => MARKS.includes(w)).sort().join(' ');
// Ambos nombres son del primer equipo o de la misma filial (II, U21, femenino…).
export const sameSquad = (a, b) => markOf(teamTokens(a)) === markOf(teamTokens(b));
export function sameTeam(a, b) {
  const x = teamTokens(a), y = teamTokens(b);
  if (!x.length || !y.length) return false;
  if (markOf(x) !== markOf(y)) return false;
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  const hit = (s, l) => s === l || (Math.min(s.length, l.length) >= 4 && (s.startsWith(l) || l.startsWith(s)));
  return short.every(s => long.some(l => hit(s, l)));
}
// El partido de BSD que corresponde (mismo local y visitante, ±36 h). Solo si es único.
export function findSameMatch(match, candidates) {
  const t = Date.parse(match?.kickoff);
  const found = candidates.filter(c => Math.abs(Date.parse(c.kickoff) - t) <= NEAR_MS
    && sameTeam(match.home?.name, c.home?.name) && sameTeam(match.away?.name, c.away?.name));
  return found.length === 1 ? found[0] : null;
}
