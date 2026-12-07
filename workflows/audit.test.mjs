import test from 'node:test';
import assert from 'node:assert/strict';
import { applyAudit, estimatePriceTier, providerOf } from './lib/research.mjs';

const U1 = 'https://hotels.com/a';
const fresh = () => ({ 'way/1': { facts: { board: { v: 'All Inclusive', lvl: 'C', src: [U1] }, rooms: { v: 100, lvl: 'C', src: [U1] } } } });

test('providers: Expedia-group sites are one provider', () => {
  assert.equal(providerOf('https://www.expedia.com/x'), providerOf('https://uk.hotels.com/y'));
  assert.notEqual(providerOf('https://www.tui.com/x'), providerOf('https://uk.hotels.com/y'));
});

test('agree from an independent provider upgrades C to B and keeps both sources', () => {
  const r = fresh();
  const c = applyAudit(r, { 'way/1': { board: { verdict: 'agree', src: ['https://www.tui.com/hotel'] } } });
  assert.equal(r['way/1'].facts.board.lvl, 'B');
  assert.equal(r['way/1'].facts.board.src.length, 2);
  assert.equal(c.upgraded, 1);
});

test('agree from the SAME provider group does not upgrade', () => {
  const r = fresh();
  applyAudit(r, { 'way/1': { board: { verdict: 'agree', src: ['https://www.expedia.com/b'] } } });
  assert.equal(r['way/1'].facts.board.lvl, 'C');
});

test('disagree turns the fact into a conflict with the other value; without value+source it is ignored', () => {
  const r = fresh();
  applyAudit(r, { 'way/1': { rooms: { verdict: 'disagree', other: 120, src: ['https://www.tui.com/h'], note: 'TUI says 120' } } });
  assert.equal(r['way/1'].facts.rooms.lvl, 'X');
  assert.deepEqual(r['way/1'].facts.rooms.alt, [120]);
  const r2 = fresh();
  const c = applyAudit(r2, { 'way/1': { rooms: { verdict: 'disagree', other: null, src: [] } } });
  assert.equal(r2['way/1'].facts.rooms.lvl, 'C');
  assert.equal(c.skipped, 1);
});

test('unclear changes nothing but is stamped; unknown facts are skipped', () => {
  const r = fresh();
  const c = applyAudit(r, { 'way/1': { board: { verdict: 'unclear' }, missing: { verdict: 'agree' } } });
  assert.equal(r['way/1'].facts.board.lvl, 'C');
  assert.equal(r['way/1'].facts.board.audit, 'unclear');
  assert.equal(c.skipped, 1);
});

test('price tier estimate: stars 3/4/5 map to 1/2/3, never 4, unknown stays null', () => {
  assert.deepEqual([3, 4, 5, 2, null].map(estimatePriceTier), [1, 2, 3, null, null]);
});
