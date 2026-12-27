import { sameTeam, sameSquad } from './fallback.js';

// ¿La casa de apuestas ya tiene el partido? OddsPapi v4 (plan gratuito: 250 consultas/mes) da en
// una sola consulta todos los partidos de fútbol con cuotas en una casa (rango menor de 10 días).
// OJO (comprobado 2026-12-27): su lista «melbet» es la de 1xBet (mismos ids y cuotas, enlaces a 22bet.com);
// por eso la app dice «Probablemente» en Melbet.
// Solo informa de disponibilidad: no guarda ni usa cuotas, y no altera el modelo.
export const ODDSPAPI_BASE = 'https://api.oddspapi.io/v4';
export const BOOKS = Object.freeze({ '1xbet': '1xBet', melbet: 'Melbet' });
const DAY = 86_400_000, NEAR = 3 * 3_600_000, EXACT = 15 * 60_000;

export const oddsPapiGet = (key, fetcher = fetch) => {
  let last = 0;
  return async (path, params) => {
    // Mínimo 0.5 s entre consultas (límite del proveedor).
    const wait = last + 700 - Date.now();
    if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
    last = Date.now();
    let response;
    // La clave viaja en la URL: ningún error debe incluirla.
    try { response = await fetcher(`${ODDSPAPI_BASE}${path}?${new URLSearchParams({ ...params, apiKey: key })}`, { signal: AbortSignal.timeout(15_000) }); }
    catch { throw new Error('OddsPapi: sin respuesta'); }
    if (!response.ok) { await response.body?.cancel(); throw new Error(`OddsPapi: HTTP ${response.status}`); }
    return response.json();
  };
};

// El partido está en la lista de la casa: mismos equipos (nombre largo o corto) y hora parecida, o
// un solo equipo reconocido a la misma hora (el otro suele venir escrito distinto: Man United, Al-Hazem).
export function isListed(match, fixtures) {
  const t = Date.parse(match.kickoff);
  const same = (team, f, n) => sameTeam(team?.name, f[`participant${n}Name`]) || sameTeam(team?.name, f[`participant${n}ShortName`]);
  return fixtures.some(f => {
    const gap = Math.abs(Date.parse(f.startTime) - t);
    if (!(gap <= NEAR)) return false;
    const home = same(match.home, f, 1), away = same(match.away, f, 2);
    return (home && away) || ((home || away) && gap <= EXACT
      && sameSquad(match.home?.name, f.participant1Name) && sameSquad(match.away?.name, f.participant2Name));
  });
}

export async function syncBooks({ repo, get, now = Date.now() }) {
  const picks = (await repo.upcomingSelections(now)).filter(x => Date.parse(x.kickoff) < now + 9 * DAY);
  if (!picks.length) return { skipped: true, reason: 'No hay partidos publicados por jugarse' };
  const info = await repo.selectionMatches([...new Set(picks.map(x => x.batch_id))]);
  const matches = picks.map(x => info.get(x.match_id)).filter(Boolean);
  const stored = await repo.bookListings(now), next = new Map(matches.map(m => [m.id, { ...stored.get(m.id) }]));
  const at = new Date(now).toISOString(), out = { matches: matches.length, listed: {}, failed: {} };
  for (const slug of Object.keys(BOOKS)) {
    try {
      const fixtures = await get('/fixtures', { sportId: 10, statusId: 0, hasOdds: true, bookmakers: slug,
        from: at.slice(0, 19) + 'Z', to: new Date(now + 9 * DAY).toISOString().slice(0, 19) + 'Z' });
      // Una lista vacía sería "ninguna casa tiene nada": casi seguro un fallo, no se guarda.
      if (!Array.isArray(fixtures) || !fixtures.length) throw new Error('OddsPapi: lista vacía');
      for (const m of matches) next.get(m.id)[slug] = { listed: isListed(m, fixtures), at };
      out.listed[slug] = matches.filter(m => next.get(m.id)[slug].listed).length;
    } catch (error) { out.failed[slug] = error.message; } // se conserva lo de la vuelta anterior
  }
  if (Object.keys(out.listed).length) await repo.storeBookListings(matches.map(m => ({ match_id: m.id, books: next.get(m.id), kickoff: m.kickoff })), now - DAY);
  return out;
}

// Añade `books` a cada selección por jugarse. Si falla, los tickets salen igual.
export async function attachBooks(repo, batches, now = Date.now()) {
  if (!repo.bookListings || !batches.length) return;
  const listings = await repo.bookListings(now).catch(() => null);
  if (!listings?.size) return;
  for (const b of batches) for (const t of b.tickets) for (const x of t.selections) {
    const books = listings.get(x.match.id);
    if (books) x.books = books;
  }
}
