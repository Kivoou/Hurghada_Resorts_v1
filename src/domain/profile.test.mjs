import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checklist, createStats, diningSummary, facilityStates, prosCons, ratingSummary } from './profile.js';

const RESORTS = JSON.parse(readFileSync(new URL('../data/resorts_master.json', import.meta.url), 'utf8'));
const stats = createStats(RESORTS);

test('facility states mirror the researched facts and never invent a yes', () => {
  for (const r of RESORTS) {
    for (const f of facilityStates(r)) {
      const v = r.research?.facts?.[f.key]?.v;
      assert.equal(f.state, v === true ? 'yes' : v === false ? 'no' : 'unknown', `${r.id} ${f.key}`);
    }
  }
});

test('dining summary sums every outlet exactly once', () => {
  for (const r of RESORTS) {
    const d = diningSummary(r);
    const fact = r.research?.facts?.dining;
    if (!fact) { assert.equal(d, null); continue; }
    const sum = Object.values(fact.v).reduce((n, x) => n + x.n, 0);
    assert.equal(d.total, sum);
    assert.equal(d.restaurants + d.bars, sum);
    assert.ok(d.included <= sum);
  }
});

test('rating summary: unrated stays unrated; HolidayCheck on its 6-point scale', () => {
  for (const r of RESORTS) {
    const s = ratingSummary(r);
    if (r.composite_score == null) assert.equal(s.band.tone, 'unrated');
    if (r.hc_rating != null) assert.equal(s.hc.max, 6);
    else assert.equal(s.hc, null);
  }
});

test('pros and cons are sorted by number of sources', () => {
  for (const r of RESORTS) {
    const { pros, cons } = prosCons(r);
    for (const list of [pros, cons]) for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].n >= list[i].n);
  }
});

test('stats: best score ranks 1 with pct 1; nearest airport ranks 1; unknown returns null', () => {
  const best = RESORTS.filter((r) => r.composite_score != null).sort((a, b) => b.composite_score - a.composite_score)[0];
  assert.equal(stats.position(best, 'score').rank, 1);
  assert.equal(stats.position(best, 'score').pct, 1);
  const nearest = [...RESORTS].sort((a, b) => a.distances.airport_km - b.distances.airport_km)[0];
  assert.equal(stats.position(nearest, 'airport').rank, 1);
  const unrated = RESORTS.find((r) => r.composite_score == null);
  if (unrated) assert.equal(stats.position(unrated, 'score'), null);
  for (const r of RESORTS) {
    const p = stats.position(r, 'airport');
    assert.ok(p.zoneRank >= 1 && p.zoneRank <= p.zoneOf && p.rank <= p.of && p.pct >= 0 && p.pct <= 1);
  }
});

test('checklist never claims yes without data', () => {
  const STATUSES = new Set(['yes', 'no', 'unknown', 'info']);
  for (const r of RESORTS) {
    const rows = checklist(r);
    assert.equal(rows.length, 10);
    for (const row of rows) {
      assert.ok(STATUSES.has(row.status), `${r.id} ${row.key}`);
      if (row.key === 'aqua' && row.status === 'yes') assert.equal(r.research.facts.aqua_park.v, true);
      if (row.key === 'rating' && r.composite_score == null) assert.equal(row.status, 'unknown');
    }
  }
});
