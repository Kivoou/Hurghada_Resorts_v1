#!/usr/bin/env node
/**
 * Golden parity fixtures (ios/docs/PLAN.md §6.4): runs the WEB engine on a seeded corpus and records what the
 * Swift port must reproduce exactly. Deterministic (mulberry32, seed 2026). Requires node_modules (fuse.js).
 *
 * Usage: node ios/Tools/bundle/fixtures.mjs [--out <file>]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Fuse from 'fuse.js';

import { createEngine } from '../../../src/domain/derive.js';
import { parseQuery, LEXICON, STOPWORDS } from '../../../src/domain/queryParser.js';
import { computeFacets, computeRelaxers } from '../../../src/domain/facets.js';
import { parseViewState, serializeViewState, defaultViewState } from '../../../src/domain/viewState.js';
import { FILTER_GROUPS, FUSE_OPTIONS, SORT_OPTIONS } from '../../../src/domain/catalog.js';
import { computeCompositeScore } from '../../../src/scoring.js';
import { featureStates, platformRows, reviewSpread } from '../../../src/domain/ratingsInsight.js';
import { compareRows } from '../../../src/domain/compare.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const DEFAULT_OUT = path.join(ROOT, 'ios/Packages/ResortCore/Tests/ResortCoreTests/Fixtures/parity.json');

/** mulberry32: tiny, well-known, identical in every JS engine. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildFixtures() {
  const resorts = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/resorts_master.json'), 'utf8'));
  const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/meta.json'), 'utf8'));
  const engine = createEngine(resorts);
  const fuse = new Fuse(resorts, FUSE_OPTIONS);
  const rand = rng(2026);
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const ids = resorts.map((r) => r.id);

  // ---- Queries -------------------------------------------------------------------------------------------
  const phrases = LEXICON.flatMap(([ps]) => ps);
  const stop = [...STOPWORDS];
  const nameWords = [...new Set(resorts.flatMap((r) => r.name.toLowerCase().split(/[^a-z0-9]+/)).filter((w) => w.length >= 4))].sort();
  const typo = (w) => {
    if (w.length < 5) return w;
    const i = 1 + Math.floor(rand() * (w.length - 2));
    return w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2); // swap two neighbours
  };
  const edge = [
    '', '   ', 'B&B', 'b & b', 'all-inclusive', 'ULTRA AI', 'Makadi, cheap!', "kids' club", 'kids club family',
    'Café', 'Café del mar', 'İstanbul', 'Straße', 'Søma bay', '🏖️ beach', 'reef🐠', 'south-hurghada',
    'reef-plateau', '5 star', 'five star luxury', 'a b c', 'near airport, top rated', 'the best resort in hurghada',
    'steigenbergeraldauresortandspamakadibayxx', 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', "o'neill", 'jaz', 'jazz',
    'sunrise', 'sunris', 'grand', 'el gouna', 'gouna', 'magawish south', '  Sahl   Hasheesh  ', 'aqua-park', 'water park kids',
  ];
  const queries = [...edge];
  for (const p of phrases) queries.push(p);
  for (let i = 0; i < 60; i += 1) queries.push(`${pick(stop)} ${pick(phrases)} ${pick(stop)}`);
  for (let i = 0; i < 260; i += 1) {
    const parts = [];
    const nP = Math.floor(rand() * 4);
    for (let j = 0; j < nP; j += 1) parts.push(pick(phrases));
    const nS = Math.floor(rand() * 3);
    for (let j = 0; j < nS; j += 1) parts.push(pick(stop));
    const nN = Math.floor(rand() * 3);
    for (let j = 0; j < nN; j += 1) parts.push(rand() < 0.4 ? typo(pick(nameWords)) : pick(nameWords));
    for (let j = parts.length - 1; j > 0; j -= 1) { const k = Math.floor(rand() * (j + 1)); [parts[j], parts[k]] = [parts[k], parts[j]]; }
    const sep = pick([' ', ', ', ' and ', '  ']);
    queries.push(rand() < 0.2 ? parts.join(sep).toUpperCase() : parts.join(sep));
  }
  const parsed = queries.map((q) => ({ q, ...parseQuery(q) }));

  // ---- Fuzzy search (raw Fuse, on every distinct free text) -----------------------------------------------
  const freeTexts = [...new Set(parsed.map((p) => p.freeText).filter(Boolean))].sort();
  const fuzzy = freeTexts.map((text) => ({ text, hits: fuse.search(text).map((h) => ({ id: h.item.id, score: h.score })) }));

  // ---- Browse states -> derive / facets / relaxers ---------------------------------------------------------
  const randomFilters = () => {
    const f = Object.fromEntries(FILTER_GROUPS.map((g) => [g.key, []]));
    for (const g of FILTER_GROUPS) {
      if (rand() < 0.22) {
        const n = 1 + Math.floor(rand() * 2);
        for (let j = 0; j < n; j += 1) {
          const v = pick(g.options).value;
          if (!f[g.key].includes(v)) f[g.key].push(v);
        }
      }
    }
    return f;
  };
  const sorts = Object.keys(SORT_OPTIONS);
  const states = [];
  for (let i = 0; i < 520; i += 1) {
    const onlyIds = rand() < 0.15 ? ids.filter(() => rand() < 0.25) : null;
    states.push({
      query: rand() < 0.35 ? pick(queries) : '',
      filters: i < 20 ? Object.fromEntries(FILTER_GROUPS.map((g) => [g.key, []])) : randomFilters(),
      sortBy: sorts[i % sorts.length],
      onlyIds,
    });
  }
  const derive = states.map((s) => {
    const { results } = engine.derive({ ...s, onlyIds: s.onlyIds ? new Set(s.onlyIds) : null });
    return { ...s, ids: results.map((r) => r.id), scores: results.map((r) => r.match_score) };
  });
  const facetCases = states.slice(0, 70).map((s) => {
    const input = { ...s, onlyIds: s.onlyIds ? new Set(s.onlyIds) : null };
    const current = engine.count(input);
    return { ...s, current, facets: computeFacets(engine, input), relaxers: computeRelaxers(engine, input, current).map(({ key, value, count }) => ({ key, value: String(value), count })) };
  });

  // ---- Links (URL grammar) ---------------------------------------------------------------------------------
  const known = new Set(ids);
  const links = [];
  for (let i = 0; i < 90; i += 1) {
    const s = defaultViewState();
    s.query = rand() < 0.5 ? pick(queries).trim() : '';
    s.filters = randomFilters();
    s.sortBy = pick(sorts);
    s.viewMode = rand() < 0.2 ? 'table' : 'rows';
    s.onlyShortlist = rand() < 0.3;
    s.selectedId = rand() < 0.4 ? pick(ids) : null;
    const search = serializeViewState(s);
    links.push({ search, parsed: parseViewState(search, known) });
  }
  for (const search of [
    '', '?', '?q=family+reef&zones=Makadi+Bay', '?zones=Atlantis,Makadi%20Bay&sort=bogus&saved=2&id=hrg-999&priceTiers=1,9,x',
    '?q=%F0%9F%8F%96%EF%B8%8F', '?airport=20,40&minRating=80&quality=renovated,researched', '?id=hrg-001&view=table&saved=1',
    '?q=a%26b%3Dc&sort=price', '?zones=Makadi Bay,,Soma Bay,Makadi Bay', '?unknown=1&q=+spaced+',
  ]) links.push({ search, parsed: parseViewState(search, known) });

  // ---- Compare (difference rule over up to three resorts) ------------------------------------------------
  const compare = [];
  for (let i = 0; i < 40; i += 1) {
    const set = [...new Set([pick(ids), pick(ids), pick(ids)])].slice(0, 1 + (i % 3));
    const byId = new Map(resorts.map((r) => [r.id, r]));
    compare.push({ ids: set, differs: Object.fromEntries(compareRows(set.map((id) => byId.get(id))).map((row) => [row.key, row.differs])) });
  }

  // ---- Scores and sentinels --------------------------------------------------------------------------------
  const composite = resorts.map((r) => ({ id: r.id, score: computeCompositeScore(r) }));
  const first = (pred) => resorts.find(pred)?.id ?? null;
  const sentinels = {
    unverified: first((r) => (r.match_unverified ?? []).length > 0),
    unrated: first((r) => r.composite_score == null),
    unresearched: first((r) => r.research == null),
    thin: first((r) => platformRows(r, resorts).some((p) => p.thin && !p.unverified)),
    polarising: first((r) => reviewSpread(r)?.polarising === true),
    notListed: first((r) => featureStates(r).some((f) => f.state === 'not_listed')),
    researched: first((r) => r.research != null && (r.research.upsides ?? []).length > 0),
  };

  return {
    format: 1,
    dataVersion: meta.data_version,
    queries: parsed,
    fuzzy,
    derive,
    facets: facetCases,
    links,
    compare,
    composite,
    sentinels,
  };
}

function main() {
  const args = process.argv.slice(2);
  const outIdx = args.indexOf('--out');
  const out = outIdx >= 0 ? path.resolve(args[outIdx + 1]) : DEFAULT_OUT;
  const fixtures = buildFixtures();
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const text = `${JSON.stringify(fixtures)}\n`;
  fs.writeFileSync(out, text);
  console.log(`fixtures: ${fixtures.queries.length} queries · ${fixtures.fuzzy.length} fuzzy · ${fixtures.derive.length} states · ${fixtures.facets.length} facet cases · ${fixtures.links.length} links · ${(text.length / 1024).toFixed(0)} kB`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
