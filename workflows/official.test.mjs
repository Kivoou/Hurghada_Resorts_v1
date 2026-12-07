import test from 'node:test';
import assert from 'node:assert/strict';
import { applyOfficial, distinctiveWord, extractFacts, htmlToText, isOfficialCandidate, looksLikeHotelPage, mentionsNamePhrase, unwrapBing, urlMatchesResort } from './lib/official.mjs';

const pad = ' lorem ipsum dolor sit amet '.repeat(40);

test('unwrapBing decodes the real address from Bing redirect links', () => {
  const u = 'https://www.bing.com/ck/a?!&&p=abc&u=a1aHR0cHM6Ly93d3cucGlja2FsYmF0cm9zLmNvbS9jaXRhZGVs&ntb=1';
  assert.equal(unwrapBing(u), 'https://www.pickalbatros.com/citadel');
});

test('aggregators and tour operators are never "official"; hotel and chain sites are', () => {
  for (const u of ['https://www.booking.com/h', 'https://uk.hotels.com/x', 'https://www.tripadvisor.com/y', 'https://www.tui.co.uk/z', 'https://www.easyjet.com/q']) assert.equal(isOfficialCandidate(u), false, u);
  for (const u of ['https://www.pickalbatros.com/citadel', 'https://movenpick.accor.com/en/hotels/x.html', 'https://www.sunrise-resorts.com/alora']) assert.equal(isOfficialCandidate(u), true, u);
});

test('urlMatchesResort needs the longest distinctive word (fort ≠ fortnite)', () => {
  assert.equal(urlMatchesResort('https://www.fortnite.com/', 'Fort Arabesque'), false);
  assert.equal(urlMatchesResort('https://www.fortarabesque.com/', 'Fort Arabesque'), true);
  assert.equal(urlMatchesResort('https://www.pickalbatros.com/citadel-resort-sahl-hasheesh', 'Pickalbatros Citadel Resort'), true);
  assert.equal(urlMatchesResort('https://www.pickalbatros.com/hotels-and-resorts', 'Pickalbatros Citadel Resort'), false);
  assert.equal(distinctiveWord('Pickalbatros Citadel Resort'), 'citadel');
});

test('menus, headers and footers are not facts about the hotel', () => {
  const text = htmlToText(`<nav>kids club spa</nav><header>aqua park</header><main>${pad} 120 rooms ${pad}</main><footer>gym</footer>`);
  assert.ok(!/kids club|aqua park|gym|spa/.test(text));
  assert.ok(text.includes('120 rooms'));
});

test('extractFacts: precise numbers and keywords; ambiguity gives nothing', () => {
  // page text reaches extractFacts lower-cased (see htmlToText)
  const f = extractFacts(`${pad} The resort has 514 rooms, 6 restaurants including 2 à la carte, 11 bars and 2 cafés. Kids club, water park, dive centre, spa and gym. Ultra All Inclusive. Opened in 2009, renovated in 2022. ${pad}`.toLowerCase());
  assert.equal(f.rooms, 514);
  assert.deepEqual(f.dining, { a_la_carte: { n: 2, ai: 'n/a' }, bars: { n: 11, ai: 'n/a' }, cafes: { n: 2, ai: 'n/a' } });
  assert.deepEqual([f.kids_club, f.aqua_park, f.dive_centre, f.spa, f.gym], [true, true, true, true, true]);
  assert.equal(f.board, 'Ultra All Inclusive');
  assert.equal(f.year_built, 2009);
  assert.equal(f.renovation, 2022);
  const ambiguous = extractFacts(`${pad} 300 rooms and 120 rooms. 4 bars and 7 bars. ${pad}`);
  assert.equal(ambiguous.rooms, undefined);
  assert.equal(ambiguous.dining, undefined);
  assert.deepEqual(extractFacts('too short'), {});
});

test('applyOfficial: confirm → A, override with note, add new, flag instead of flipping a "no"', () => {
  const U = 'https://www.hotel-own.example/page';
  const recs = { 'way/1': { checked_at: '2026-12-01', facts: {
    rooms: { v: 500, lvl: 'C', src: ['https://hotels.com/x'] },
    board: { v: 'All Inclusive', lvl: 'C', src: ['https://hotels.com/x'] },
    aqua_park: { v: false, lvl: 'C', src: ['https://hotels.com/x'] },
    dining: { v: { bars: { n: 5, ai: 'included' }, buffet: { n: 2, ai: 'included' } }, lvl: 'C', src: ['https://hotels.com/x'] },
  }, upsides: [], downsides: [], period: null } };
  const c = applyOfficial(recs, { 'way/1': { page: U, facts: { rooms: 514, board: 'All Inclusive', aqua_park: true, kids_club: true, dining: { bars: { n: 5, ai: 'n/a' } } } } });
  const f = recs['way/1'].facts;
  assert.equal(f.rooms.v, 514); assert.equal(f.rooms.lvl, 'A'); assert.match(f.rooms.note, /500/);
  assert.equal(f.board.lvl, 'A');
  assert.equal(f.aqua_park.lvl, 'X'); assert.deepEqual(f.aqua_park.alt, [true]); assert.equal(f.aqua_park.v, false);
  assert.equal(f.kids_club.v, true); assert.equal(f.kids_club.lvl, 'A');
  assert.equal(f.dining.v.bars.ai, 'included', 'keeps the all-inclusive status we had'); assert.equal(f.dining.lvl, 'B', 'official page did not cover every type');
  assert.deepEqual([c.added, c.confirmed, c.overridden], [1, 2, 2]);
});

test('applyOfficial creates a record for a resort that had none', () => {
  const recs = {};
  applyOfficial(recs, { 'way/9': { page: 'https://www.x.example/', facts: { rooms: 100 } } });
  assert.equal(recs['way/9'].facts.rooms.lvl, 'A');
});

test('looksLikeHotelPage rejects unrelated sites that share a name word', () => {
  const garden = `${pad} azalea care: plant azaleas in spring, water regularly, resort to mulch ${pad}`.toLowerCase();
  assert.equal(looksLikeHotelPage(garden, 'SUNRISE Azalea Aqua Park Resort'), false);
  const hotel = `${pad} sunrise azalea aqua park resort is a hotel in hurghada, egypt on the red sea ${pad}`.toLowerCase();
  assert.equal(looksLikeHotelPage(hotel, 'SUNRISE Azalea Aqua Park Resort'), true);
});

test('extractFacts ignores chain-wide and stray counts (30 restaurants, 1 bar)', () => {
  const f = extractFacts(`${pad} dine around 30 restaurants across our resorts, 1 bar by the beach. ${pad}`.toLowerCase());
  assert.equal(f.dining, undefined);
});

test('mentionsNamePhrase needs the name itself on the page', () => {
  assert.equal(mentionsNamePhrase(`${pad} welcome to fort arabesque resort in makadi bay`, 'Fort Arabesque'), true);
  assert.equal(mentionsNamePhrase(`${pad} fort knox and arabesque patterns`, 'Fort Arabesque'), false);
  assert.equal(mentionsNamePhrase('mercure hotel mentioned once', 'Mercure'), false, 'single-word names must appear twice');
  assert.equal(mentionsNamePhrase('mercure hotel, mercure rooms', 'Mercure'), true);
});
