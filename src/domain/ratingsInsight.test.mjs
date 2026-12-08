import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { agePolicy, categoryAverages, categoryMatrix, featureStates, guestHighlights, platformRows, reviewSpread, strengths, travellerSummary, THIN_REVIEWS } from './ratingsInsight.js';

const RESORTS = JSON.parse(readFileSync(new URL('../data/resorts_master.json', import.meta.url), 'utf8'));
const AVG = categoryAverages(RESORTS);
const byId = (id) => RESORTS.find((r) => r.id === id);

test('platform rows: thin and unverified flags, top % within 1..100', () => {
  for (const r of RESORTS) for (const p of platformRows(r, RESORTS)) {
    if (p.rating == null) { assert.equal(p.top, null); assert.equal(p.thin, false); continue; }
    assert.ok(p.top >= 1 && p.top <= 100, `${r.id} ${p.key}`);
    assert.equal(p.thin, p.count < THIN_REVIEWS);
    assert.equal(p.unverified, (r.match_unverified ?? []).includes(p.key));
  }
  const unverified = platformRows(byId('hrg-053'), RESORTS).filter((p) => p.unverified).map((p) => p.key);
  assert.deepEqual(unverified.sort(), ['hc', 'ta']);
});

test('category matrix keeps only rows with a value and marks ▲▼ only beyond the threshold', () => {
  for (const r of RESORTS) for (const row of categoryMatrix(r, AVG)) {
    assert.ok(row.hc || row.ta);
    for (const c of [row.hc, row.ta].filter(Boolean)) {
      if (c.vs === 'above') assert.ok(c.v - c.avg >= 0.2);
      if (c.vs === 'below') assert.ok(c.avg - c.v >= 0.2);
      if (c.vs == null && c.avg != null) assert.ok(Math.abs(c.v - c.avg) < 0.2);
    }
  }
});

test('strengths: best ≥ worst and taken from one platform', () => {
  for (const r of RESORTS) { const s = strengths(r); if (s) assert.ok(s.best.v > s.worst.v); }
  assert.equal(strengths(byId('hrg-001')).source, 'hc');
});

test('traveller summary: shares sum to the total and "highest" needs a 0.1 lead', () => {
  for (const r of RESORTS) {
    const t = travellerSummary(r);
    if (!t) continue;
    assert.equal(t.total, t.rows.reduce((n, x) => n + x.count, 0));
    assert.ok(!(t.highest && t.alike));
    if (t.highest) for (const o of t.rows.filter((x) => x !== t.highest && x.count >= 20 && x.rating != null)) assert.ok(Math.round(t.highest.rating * 10) - Math.round(o.rating * 10) >= 1);
  }
  assert.equal(travellerSummary(byId('hrg-001')).mostly.label, 'Couples');
});

test('review spread: percentages near 100 and low share from 1–2 stars', () => {
  for (const r of RESORTS) {
    const s = reviewSpread(r);
    if (!s) continue;
    const sum = s.rows.reduce((n, x) => n + x.pct, 0);
    assert.ok(sum >= 97 && sum <= 103, `${r.id} ${sum}`);
    assert.equal(s.polarising, s.low >= 15);
  }
});

test('features: research wins, tags only add yes, absence of a tag is never "no"', () => {
  for (const r of RESORTS) for (const f of featureStates(r)) {
    const fact = { spa: 'spa', gym: 'gym', kids_club: 'kids_club', aqua_park: 'aqua_park', dive_centre: 'dive_centre', kite_centre: 'kite_centre' }[f.key];
    const v = fact ? r.research?.facts?.[fact]?.v : undefined;
    if (typeof v === 'boolean') assert.equal(f.state, v ? 'yes' : 'no', `${r.id} ${f.key}`);
    else assert.notEqual(f.state, 'no', `${r.id} ${f.key}`);
    if (f.from === 'tag') assert.equal(f.lvl, 'C');
  }
});

test('highlights and age policy come from data only', () => {
  assert.ok(guestHighlights(byId('hrg-001')).includes('Service'));
  assert.equal(guestHighlights(byId('hrg-008')).length, 0);
  assert.equal(agePolicy(byId('hrg-008')), null);
});
