import test from 'node:test';
import assert from 'node:assert/strict';
import { isListed, syncBooks, attachBooks, oddsPapiGet } from '../src/books.js';
import { runJob } from '../src/jobs.js';

const now = Date.parse('2026-12-31T07:00:00Z'), kickoff = '2027-01-02T15:00:00.000Z';
const match = (id, home, away) => ({ id, kickoff, home: { name: home }, away: { name: away } });
const fx = (a, b, startTime = kickoff, short = {}) => ({ startTime, participant1Name: a, participant2Name: b, ...short });

test('isListed: mismos equipos y hora; no confunde filiales, localía ni otra fecha', () => {
  const m = match('1', 'Man Utd', 'Liverpool');
  assert.equal(isListed(m, [fx('Manchester United', 'Liverpool FC', kickoff, { participant1ShortName: 'Man Utd' })]), true);
  assert.equal(isListed(m, [fx('Liverpool FC', 'Man Utd')]), false);
  assert.equal(isListed(m, [fx('Man Utd', 'Liverpool U21')]), false);
  assert.equal(isListed(m, [fx('Man Utd', 'Liverpool', '2027-01-04T15:00:00Z')]), false);
});

function fakeRepo(stored = new Map()) {
  const saved = [];
  return { saved, acquireLock: async () => 'l', releaseLock: async () => {},
    upcomingSelections: async () => [{ match_id: 'a', kickoff, batch_id: 'b' }, { match_id: 'c', kickoff, batch_id: 'b' }],
    selectionMatches: async () => new Map([['a', match('a', 'Roma', 'Frosinone')], ['c', match('c', 'Lazio', 'Torino')]]),
    bookListings: async () => stored, storeBookListings: async rows => saved.push(...rows) };
}

test('job books: una consulta por casa; si una falla conserva su dato anterior', async () => {
  const before = { listed: true, at: '2026-12-30T22:55:00.000Z' }, repo = fakeRepo(new Map([['a', { melbet: before }]])), calls = [];
  const get = async (path, params) => { calls.push(params.bookmakers); if (params.bookmakers === 'melbet') throw new Error('OddsPapi: HTTP 429'); return [fx('AS Roma', 'Frosinone Calcio')]; };
  const result = await runJob('books', { repo, books: { get }, now });
  assert.deepEqual(calls, ['1xbet', 'melbet']);
  assert.deepEqual(result, { matches: 2, listed: { '1xbet': 1 }, failed: { melbet: 'OddsPapi: HTTP 429' } });
  const row = id => repo.saved.find(r => r.match_id === id).books;
  assert.equal(row('a')['1xbet'].listed, true);
  assert.deepEqual(row('a').melbet, before);
  assert.equal(row('c')['1xbet'].listed, false);
  assert.equal('melbet' in row('c'), false);
});

test('job books: sin clave, sin partidos o con lista vacía no guarda nada', async () => {
  const repo = fakeRepo();
  assert.equal((await runJob('books', { repo, now })).skipped, true);
  await syncBooks({ repo, get: async () => [], now });
  repo.upcomingSelections = async () => [];
  assert.equal((await syncBooks({ repo, get: async () => assert.fail('no debe consultar'), now })).skipped, true);
  assert.equal(repo.saved.length, 0);
});

test('attachBooks añade la disponibilidad y tolera una base sin la tabla', async () => {
  const batches = [{ tickets: [{ selections: [{ match: { id: 'a' } }, { match: { id: 'z' } }] }] }];
  await attachBooks({ bookListings: async () => { throw new Error('404'); } }, batches, now);
  assert.equal('books' in batches[0].tickets[0].selections[0], false);
  await attachBooks({ bookListings: async () => new Map([['a', { '1xbet': { listed: true } }]]) }, batches, now);
  assert.equal(batches[0].tickets[0].selections[0].books['1xbet'].listed, true);
  assert.equal('books' in batches[0].tickets[0].selections[1], false);
});

test('oddsPapiGet nunca incluye la clave en los errores', async () => {
  for (const fetcher of [async url => { throw new Error(`fallo ${url}`); }, async () => new Response('', { status: 401 })]) {
    await assert.rejects(oddsPapiGet('clave-secreta', fetcher)('/fixtures', {}), e => !e.message.includes('clave-secreta') && /OddsPapi/.test(e.message));
  }
});

test('isListed: un equipo reconocido basta solo a la misma hora', () => {
  const m = { kickoff: '2026-12-30T19:30:00Z', home: { name: 'Man United' }, away: { name: 'Sunderland' } };
  const f = startTime => [{ startTime, participant1Name: 'Manchester United', participant2Name: 'Sunderland AFC' }];
  assert.equal(isListed(m, f('2026-12-30T19:30:00Z')), true);
  assert.equal(isListed(m, f('2026-12-30T21:30:00Z')), false);
  assert.equal(isListed({ ...m, away: { name: 'Leeds' } }, f('2026-12-30T19:30:00Z')), false);
});
