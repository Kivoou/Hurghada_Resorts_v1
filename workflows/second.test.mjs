import test from 'node:test';
import assert from 'node:assert/strict';
import { judgeFacts, usableSnippets } from './lib/second.mjs';

const U = 'https://uk.hotels.com/x';
const facts = () => ({
  __name: 'Pickalbatros Citadel Resort',
  rooms: { v: 514, lvl: 'C', src: [U] },
  kids_club: { v: true, lvl: 'C', src: [U] },
  aqua_park: { v: false, lvl: 'C', src: [U] },
  board: { v: 'All Inclusive', lvl: 'C', src: [U] },
  dining: { v: { restaurants: { n: 6, ai: 'n/a' }, bars: { n: 11, ai: 'n/a' } }, lvl: 'C', src: [U] },
});
const snip = (url, text) => ({ url, text: text.toLowerCase() });

test('only independent providers that name the hotel count', () => {
  const s = [snip('https://www.expedia.com/a', 'citadel 514 rooms'), snip('https://www.tui.com/b', 'citadel 514 rooms'), snip('https://www.tui.com/c', 'another hotel 514 rooms'), snip('https://www.facebook.com/d', 'citadel 514 rooms')];
  const u = usableSnippets(s, [U], 'Pickalbatros Citadel Resort');
  assert.deepEqual(u.map((x) => x.url), ['https://www.tui.com/b']);
});

test('agree: same room count, kids club mention, board and dining counts', () => {
  const s = [snip('https://www.tui.com/b', 'Pickalbatros Citadel: 514 rooms, 6 restaurants, 11 bars, kids club, all inclusive')];
  const v = judgeFacts(facts(), s);
  assert.deepEqual(['rooms', 'kids_club', 'board', 'dining'].map((k) => v[k].verdict), ['agree', 'agree', 'agree', 'agree']);
  assert.ok(!v.aqua_park, 'recorded "no" is not checked');
});

test('disagree: a clearly different single number or ultra board; dining other is partial', () => {
  const s = [snip('https://www.tui.com/b', 'Pickalbatros Citadel offers 480 rooms, 5 bars and ultra all inclusive')];
  const v = judgeFacts(facts(), s);
  assert.equal(v.rooms.verdict, 'disagree'); assert.equal(v.rooms.other, 480);
  assert.equal(v.board.verdict, 'disagree'); assert.equal(v.board.other, 'Ultra All Inclusive');
  assert.equal(v.dining.verdict, 'disagree'); assert.deepEqual(v.dining.other, { bars: 5 });
});

test('unclear when nothing independent is found or numbers are ambiguous', () => {
  const none = judgeFacts(facts(), [snip('https://www.expedia.com/a', 'citadel 514 rooms')]);
  assert.ok(Object.values(none).every((r) => r.verdict === 'unclear'));
  const amb = judgeFacts(facts(), [snip('https://www.tui.com/b', 'citadel 300 rooms or 700 rooms')]);
  assert.equal(amb.rooms.verdict, 'unclear');
});
