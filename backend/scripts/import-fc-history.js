import { readFile, readdir } from 'node:fs/promises';
import { SupabaseRepository } from '../src/repository.js';
import { FC_LEAGUES, normalizeFcResult } from '../src/footballcharts.js';

// Sube a fc_matches la temporada anterior de las ligas activas de Football Charts, ya
// descargada en data/fc (npm run import:fc). No consulta Football Charts. El job fc solo guarda
// la temporada actual y el ensamble necesita ~400 días de historial.
// Uso: npm run import:fc-history            (solo cuenta)
//      npm run import:fc-history -- --write (escribe en Supabase; repetirlo no duplica)
const dir = new URL('../data/fc/', import.meta.url), since = Date.now() - 400 * 86_400_000, matches = [];
for (const file of (await readdir(dir)).filter(f => f !== 'leagues.json' && f.endsWith('.json'))) {
  const league = file.slice(0, file.lastIndexOf('_'));
  if (!FC_LEAGUES[league]) continue;
  const data = JSON.parse(await readFile(new URL(file, dir), 'utf8'));
  matches.push(...(Array.isArray(data) ? data : data.matches ?? []).map(m => normalizeFcResult(m, league)).filter(m => m && Date.parse(m.kickoff) >= since));
}
const count = {};
for (const m of matches) count[m.league.id] = (count[m.league.id] ?? 0) + 1;
console.log(count, 'total', matches.length);
if (process.argv.includes('--write')) {
  const e = process.env;
  const repo = new SupabaseRepository({ url: e.SUPABASE_URL, secretKey: e.SUPABASE_SECRET_KEY, publishableKey: e.SUPABASE_PUBLISHABLE_KEY,
    serviceKey: e.SUPABASE_SERVICE_ROLE_KEY, anonKey: e.SUPABASE_ANON_KEY });
  await repo.storeFcMatches(matches);
  console.log('guardados');
} else console.log('Sin escribir. Añadir --write para guardar en Supabase.');
