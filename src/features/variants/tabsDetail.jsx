/**
 * E2+ detail (ADR-0010): K2 stub and key grid on top, then five tabs that each
 * answer one question — Ratings · Guests · Fit · Stay · Data. ARIA tabs with
 * roving focus (←/→/Home/End); the last tab is remembered for the session.
 */
import { useId, useMemo, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { LevelBadge, EvidenceBar } from '../../ui/Evidence.jsx';
import { StateGlyph } from './atoms.jsx';
import { AI_STATUS, DINING_LABELS, PRICE_WORDS, priceLabel, BEACH_LABELS } from '../../domain/catalog.js';
import { diningSummary } from '../../domain/profile.js';
import { evidenceDistribution } from '../../domain/insights.js';
import {
  agePolicy, categoryAverages, categoryMatrix, featureStates, guestHighlights, platformRows, reviewSpread, strengths, travellerSummary,
} from '../../domain/ratingsInsight.js';
import { RESORTS } from '../../store/useFilterStore.js';
import { STATS } from './stats.js';
import { KeyGrid, ScoreStub, Segments } from './k2.jsx';
import { hostOf } from '../../lib/url.js';
import { cn } from '../../lib/cn.js';

const AVERAGES = categoryAverages(RESORTS);
const LABEL = 'text-3xs font-semibold uppercase tracking-[0.08em] text-ink-3';
const fmt = (n) => n.toLocaleString('en-GB');
const ord = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const TAB_KEY = 'hr:v1:detail-tab';

const H3 = ({ children, aside }) => (
  <h3 className={cn(LABEL, 'mb-2 mt-5 flex items-baseline justify-between first:mt-0')}>
    <span>{children}</span>{aside && <span className="normal-case tracking-normal">{aside}</span>}
  </h3>
);
const Summary = ({ children }) => <p data-testid="tab-summary" className="mb-4 text-sm text-ink-2 [&_b]:text-ink">{children}</p>;
const Row = ({ label, value, sub, lvl }) => (
  <div className="grid grid-cols-[8rem_1fr_auto] items-baseline gap-2 border-b border-ink/[0.07] py-2 last:border-0">
    <span className="text-sm text-ink-2">{label}</span>
    <span className={cn('text-sm font-bold', value == null && 'font-medium text-ink-3')}>{value ?? '—'}{sub && value != null && <small className="ml-1.5 text-2xs font-medium text-ink-3">{sub}</small>}</span>
    <span>{value != null && <LevelBadge lvl={lvl} />}</span>
  </div>
);
/** Position dot on a track (0 = worst/smallest, 1 = best/largest). */
const Track = ({ pos, label }) => (pos == null
  ? <span aria-hidden="true" className="mx-1 h-1 rounded-full bg-[repeating-linear-gradient(90deg,currentColor_0_3px,transparent_3px_6px)] opacity-20" />
  : <span role="img" aria-label={label} className="relative mx-1.5 h-1 rounded-full bg-track">
      <span className="absolute -top-[3px] size-2.5 -translate-x-1/2 rounded-full bg-accent ring-2 ring-surface" style={{ left: `${(pos * 100).toFixed(1)}%` }} />
    </span>);

/* ------------------------------------------------------------------ Ratings */
function RatingsTab({ resort }) {
  const rows = platformRows(resort, RESORTS);
  const matrix = categoryMatrix(resort, AVERAGES);
  const st = strengths(resort);
  const trav = travellerSummary(resort);
  const spread = reviewSpread(resort);
  const award = resort.hc_detail?.award;
  return (
    <>
      <Summary>{st
        ? <>Strongest: <b>{st.best.label} {st.best.v.toFixed(1)}</b> · Weakest: <b>{st.worst.label} {st.worst.v.toFixed(1)}</b>{st.source === 'ta' && ' (Tripadvisor)'}</>
        : resort.composite_score != null ? 'No category scores yet' : 'Not rated yet'}</Summary>
      {award && <p className="-mt-2 mb-4 text-xs font-bold text-butter-ink">★ HolidayCheck Award {award.year}</p>}

      <H3 aside="rank among rated resorts">Per platform</H3>
      <div className="space-y-2">
        {rows.map((p) => (
          <div key={p.key} data-testid={`platform-${p.key}`} className="grid grid-cols-[6rem_3.25rem_1fr_3.5rem] items-center text-sm">
            <span className="text-ink-2">{p.label}</span>
            <b className="text-right num">{p.rating == null ? <span className="font-medium text-ink-3">—</span> : p.rating.toFixed(1)}<small className="text-2xs font-medium text-ink-3">/{p.max}</small></b>
            <Track pos={p.rating == null || p.unverified ? null : p.pos} label={`Top ${p.top}% of ${p.of} on ${p.label}`} />
            <span className="text-right text-2xs text-ink-3">{p.rating == null ? 'No rating' : p.unverified ? 'Unverified' : <>top <b className="text-ink-2">{p.top}%</b></>}</span>
            {(p.thin || p.unverified) && (
              <span className="col-span-4 text-2xs text-ink-3">{p.unverified ? 'Match unverified: shown, but not in the score' : `Only ${p.count} review${p.count === 1 ? '' : 's'}: treat with caution`}</span>
            )}
          </div>
        ))}
      </div>

      {matrix.length > 0 && (
        <>
          <H3>Category scores</H3>
          <div role="table" aria-label="Category scores" data-testid="category-matrix" className="text-sm">
            <div role="row" className="grid grid-cols-[6.5rem_1fr_1fr] gap-3 pb-1.5 text-2xs font-semibold text-ink-3">
              <span role="columnheader">Category</span><span role="columnheader">HolidayCheck /6</span><span role="columnheader">Tripadvisor /5</span>
            </div>
            {matrix.map((row) => (
              <div key={row.key} role="row" className="grid grid-cols-[6.5rem_1fr_1fr] items-center gap-3 border-t border-ink/[0.07] py-2">
                <span role="rowheader" className="text-ink-2">{row.label}</span>
                {[row.hc, row.ta].map((c, i) => (
                  <span key={i} role="cell" className="grid grid-cols-[1.75rem_0.75rem_1fr] items-center gap-1">
                    {c ? <>
                      <b className="num">{c.v.toFixed(1)}</b>
                      <small className={cn('text-[0.55rem]', c.vs === 'above' ? 'text-mint-ink' : 'text-coral-ink')} title={c.vs ? `${cap(c.vs)} average (${c.avg.toFixed(1)})` : undefined}>
                        {c.vs === 'above' ? '▲' : c.vs === 'below' ? '▼' : ''}<span className="sr-only">{c.vs ? ` ${c.vs} average` : ''}</span>
                      </small>
                      <Segments value={c.v} max={c.max} height="h-1" className="text-accent" />
                    </> : <span className="text-ink-3">—</span>}
                  </span>
                ))}
              </div>
            ))}
          </div>
          <p className="mt-1.5 text-2xs text-ink-3">▲ ▼ 0.2 or more above / below the average of all {RESORTS.length} resorts.</p>
        </>
      )}

      {trav && (
        <>
          <H3 aside="HolidayCheck">By traveller type</H3>
          <div data-testid="travellers" className="space-y-2">
            {trav.rows.map((t) => (
              <div key={t.key} className="grid grid-cols-[4.5rem_2rem_1fr_5.5rem] items-center gap-2 text-sm">
                <span className={cn('text-ink-2', trav.highest?.key === t.key && 'font-semibold text-ink')}>{t.label}</span>
                <b className="text-right num">{t.rating != null ? t.rating.toFixed(1) : '—'}</b>
                <Segments value={t.rating} max={6} height="h-1" className="text-accent" />
                <span className="whitespace-nowrap text-right text-2xs text-ink-3 num">{fmt(t.count)} · {t.recommend_pct ?? '—'}%</span>
              </div>
            ))}
          </div>
          <p className="mt-1.5 text-2xs text-ink-3">Score · reviews · recommend. {trav.highest ? <><b className="text-ink-2">{trav.highest.label}</b> rate it highest.</> : trav.alike ? 'All traveller types rate it within 0.1.' : ''}</p>
        </>
      )}

      {spread && (
        <>
          <H3 aside={`Tripadvisor · ${fmt(spread.total)}`}>Review spread</H3>
          <div data-testid="review-spread" className="space-y-1.5">
            {spread.rows.map((s) => (
              <div key={s.stars} className="grid grid-cols-[4.5rem_1fr_2.5rem] items-center gap-2.5 text-xs">
                <span className="text-ink-2">{s.label}</span>
                <span aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-track"><span className="block h-full rounded-full bg-accent" style={{ width: `${s.pct}%` }} /></span>
                <span className="text-right text-ink-3 num">{s.pct}%</span>
              </div>
            ))}
          </div>
          <p className="mt-1.5 text-2xs text-ink-3">
            {spread.low}% of reviews give 1–2 stars{spread.polarising && <b className="text-coral-ink"> · polarising</b>}
            {resort.hc_detail?.recommend_pct != null && ` · ${resort.hc_detail.recommend_pct}% recommend on HolidayCheck`}.
          </p>
        </>
      )}
    </>
  );
}

/* ------------------------------------------------------------------- Guests */
function GuestsTab({ resort }) {
  const highlights = guestHighlights(resort);
  const r = resort.research;
  const list = (items, tone) => (
    <ul className="space-y-2.5">
      {[...items].sort((a, b) => b.n - a.n).map((x) => (
        <li key={x.t} className="grid grid-cols-[2px_1fr] gap-x-2.5">
          <span aria-hidden="true" className={cn('rounded-full', tone === 'up' ? 'bg-mint' : 'bg-coral')} />
          <div>
            <b className="block text-sm">{x.s ?? x.t}</b>
            {x.s && <span className="block text-xs text-ink-2">{x.t}</span>}
            <span className="mt-0.5 block text-2xs text-ink-3">{x.n} source{x.n === 1 ? '' : 's'} · {[...new Set(x.src.map(hostOf))].join(' · ')}</span>
          </div>
        </li>
      ))}
      {!items.length && <li className="text-sm text-ink-3">None reported</li>}
    </ul>
  );
  return (
    <>
      <Summary>{r ? <><b>{r.upsides.length}</b> strengths and <b>{r.downsides.length}</b> weaknesses mentioned{r.period ? ` · ${r.period}` : ''}</> : highlights.length ? 'Highlights from HolidayCheck; no guest comments researched yet' : 'No guest comments researched yet'}</Summary>
      {highlights.length > 0 && (
        <>
          <H3 aside="HolidayCheck">Guests highlight</H3>
          <p data-testid="highlights" className="text-sm font-semibold">{highlights.map((h, i) => <span key={h}>{i > 0 && <span aria-hidden="true" className="mx-2 font-normal text-ink-3">·</span>}{h}</span>)}</p>
        </>
      )}
      {r && <>
        <H3><span className="text-mint-ink">Top</span></H3>{list(r.upsides, 'up')}
        <H3><span className="text-coral-ink">Flop</span></H3>{list(r.downsides, 'dn')}
      </>}
    </>
  );
}

/* ---------------------------------------------------------------------- Fit */
const FEATURE_GLYPH = { yes: 'yes', no: 'no', unknown: 'unknown' };
function FitTab({ resort }) {
  const trav = travellerSummary(resort);
  const age = agePolicy(resort);
  const feats = featureStates(resort);
  const yes = feats.filter((f) => f.state === 'yes').length;
  const beach = resort.decision_tags.beach_type;
  return (
    <>
      <Summary><b>{yes}</b> of {feats.length} features confirmed{trav && <> · mostly <b>{trav.mostly.label.toLowerCase()}</b> ({trav.mostly.share}%)</>}</Summary>
      <Row label="Mostly visited by" value={trav?.mostly.label ?? null} sub={trav ? `${trav.mostly.share}% of reviews` : null} lvl="B" />
      <Row label="Rated highest by" value={trav?.highest?.label ?? (trav?.alike ? 'All alike' : null)} sub={trav?.highest ? `${trav.highest.rating.toFixed(1)} / 6` : trav?.alike ? 'within 0.1' : null} lvl="B" />
      <Row label="Age policy" value={age?.label ?? null} lvl={age?.lvl} />
      <Row label="Beach" value={beach ? BEACH_LABELS[beach] : null} lvl={resort.levels?.beach_type} />
      <H3>Features</H3>
      <ul data-testid="features" className="grid grid-cols-2 gap-x-4 gap-y-2">
        {feats.map((f) => (
          <li key={f.key} data-feature={f.key} data-state={f.state} className={cn('flex min-w-0 items-center gap-2 text-sm', f.state !== 'yes' && 'text-ink-3')}>
            {f.state === 'not_listed'
              ? <span role="img" aria-label={`${f.label}: not listed`} title="Not listed" className="grid size-4 shrink-0 place-items-center text-ink-3">·</span>
              : <StateGlyph state={FEATURE_GLYPH[f.state]} label={f.label} />}
            <span className="truncate">{f.label}</span>
            {f.state === 'yes' && <span className="ml-auto"><LevelBadge lvl={f.lvl} label={f.lvl} /></span>}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-2xs text-ink-3">“·” Not listed: no source mentions it, which does not mean the resort lacks it. Letters show the evidence level; C = a single source such as HolidayCheck tags.</p>
    </>
  );
}

/* --------------------------------------------------------------------- Stay */
const STAY_METRICS = [['coast', 'Sea', 'closest'], ['town', 'Town', 'closest'], ['airport', 'Airport', 'closest'], ['rooms', 'Rooms', 'largest'], ['size', 'Site', 'largest']];
function StayTab({ resort }) {
  const facts = resort.research?.facts ?? {};
  const dining = diningSummary(resort);
  const known = resort.food_concept || resort.price_tier != null || facts.rooms || facts.year_built || dining;
  const unit = { coast: (v) => `${v} m`, town: (v) => `${v < 10 ? v.toFixed(1) : Math.round(v)} km`, airport: (v) => `${v < 10 ? v.toFixed(1) : Math.round(v)} km`, rooms: (v) => v, size: (v) => `${v} ha` };
  return (
    <>
      <Summary>{[resort.food_concept, facts.rooms && `${facts.rooms.v} rooms`, resort.selection?.coast_distance_m != null && `${resort.selection.coast_distance_m} m to the sea`].filter(Boolean).join(' · ') || 'Not researched yet'}</Summary>
      {known ? <>
        <Row label="Meal plan" value={resort.food_concept} lvl={resort.levels?.food_concept} />
        <Row label="Price" value={resort.price_tier != null ? `${priceLabel(resort.price_tier)} ${PRICE_WORDS[resort.price_tier]}` : null} sub={resort.levels?.price_tier === 'E' ? 'estimate' : null} lvl={resort.levels?.price_tier} />
        <Row label="Rooms" value={facts.rooms?.v ?? null} lvl={facts.rooms?.lvl} />
        <Row label="Built" value={facts.year_built?.v ?? null} sub={facts.renovation ? `renovated ${facts.renovation.v}` : null} lvl={facts.year_built?.lvl} />
        {dining && Object.entries(facts.dining.v).map(([k, { n }]) => <Row key={k} label={DINING_LABELS[k] ?? k} value={n} />)}
        {dining && <Row label="In meal plan" value={AI_STATUS[Object.values(facts.dining.v)[0].ai] ?? 'Not stated'} lvl={facts.dining.lvl} />}
      </> : <p className="text-sm text-ink-3">Meal plan, price, rooms and dining are not researched yet.</p>}
      <H3>Location and size</H3>
      <div className="space-y-2.5">
        {STAY_METRICS.map(([key, label, word]) => {
          const p = STATS.position(resort, key);
          return (
            <div key={key} className="grid grid-cols-[3.5rem_3.5rem_1fr] items-center gap-x-2 text-sm">
              <span className="text-ink-2">{label}</span>
              <b className="text-right num">{p ? unit[key](p.value) : <span className="font-medium text-ink-3">—</span>}</b>
              <Track pos={p?.pct ?? null} label={p ? `${ord(p.rank)} ${word} of ${p.of}` : 'Not known'} />
              <span className="col-start-3 pl-1.5 text-2xs text-ink-3">{p ? <><b className="text-ink-2">{ord(p.rank)}</b> {word} of {p.of}</> : 'Not known'}</span>
            </div>
          );
        })}
      </div>
      <a href={`https://www.openstreetmap.org/${resort.osm_ref}`} target="_blank" rel="noreferrer"
        className="mt-4 flex items-baseline justify-between rounded-row bg-raised/60 px-3 py-2.5 text-sm font-semibold text-accent">
        Open on map <small className="font-normal text-ink-3 num">{resort.geo.lat.toFixed(4)}, {resort.geo.lng.toFixed(4)}</small>
      </a>
    </>
  );
}

/* --------------------------------------------------------------------- Data */
function DataTab({ resort }) {
  const dist = useMemo(() => evidenceDistribution([resort]), [resort]);
  const facts = resort.research?.facts ?? {};
  const ratingLinks = [
    ['Google Maps', resort.google_url, resort.google_fetched_at],
    ['HolidayCheck', resort.hc_detail?.url, resort.hc_detail?.scraped_at],
    ['Tripadvisor', resort.ta_url, null],
  ].filter(([, u]) => u);
  const bySite = new Map();
  for (const [field, f] of Object.entries(facts)) for (const u of f.src ?? []) { const h = hostOf(u); if (!bySite.has(h)) bySite.set(h, { u, what: new Set() }); bySite.get(h).what.add(field.replace(/_/g, ' ')); }
  for (const x of [...(resort.research?.upsides ?? []), ...(resort.research?.downsides ?? [])]) for (const u of x.src) { const h = hostOf(u); if (!bySite.has(h)) bySite.set(h, { u, what: new Set() }); bySite.get(h).what.add('guest comment'); }
  const link = 'font-semibold text-accent underline-offset-2 hover:underline';
  return (
    <>
      <Summary><b>{ratingLinks.length}</b> rating source{ratingLinks.length === 1 ? '' : 's'} · <b>{bySite.size}</b> fact source{bySite.size === 1 ? '' : 's'}</Summary>
      <EvidenceBar dist={dist} />
      <H3>Ratings from</H3>
      <ul className="divide-y divide-ink/[0.07] text-sm">
        {ratingLinks.map(([n, u, at]) => (
          <li key={n} className="flex justify-between gap-3 py-1.5"><a href={u} target="_blank" rel="noreferrer" className={link}>{n}</a><span className="text-2xs text-ink-3">{at ? `read ${String(at).slice(0, 10)}` : ''}</span></li>
        ))}
        {(resort.match_unverified ?? []).length > 0 && <li className="py-1.5 text-2xs text-ink-3">Unverified match, not in the score: {resort.match_unverified.map((k) => ({ google: 'Google', hc: 'HolidayCheck', ta: 'Tripadvisor' })[k]).join(', ')}</li>}
      </ul>
      <H3>Facts from</H3>
      <ul className="divide-y divide-ink/[0.07] text-sm">
        {[...bySite].map(([h, { u, what }]) => (
          <li key={h} className="flex justify-between gap-3 py-1.5"><a href={u} target="_blank" rel="noreferrer" className={link}>{h}</a><span className="text-right text-2xs text-ink-3">{[...what].slice(0, 3).join(', ')}{what.size > 3 ? ` +${what.size - 3}` : ''}</span></li>
        ))}
      </ul>
      {resort.website && (
        <a href={resort.website} target="_blank" rel="noreferrer" data-testid="tabs-website" className="mt-4 flex items-center gap-2 rounded-row bg-raised/60 px-3 py-2.5 text-sm font-semibold text-accent">
          <ExternalLink className="size-4" aria-hidden="true" /> Official website <small className="ml-auto truncate font-normal text-ink-3">{hostOf(resort.website)}</small>
        </a>
      )}
      <p className="mt-3 text-2xs text-ink-3">Score: verified platforms on one 0–100 scale, weighted by review count; thin samples are pulled towards the average.{resort.research ? ` Researched ${resort.research.checked_at}.` : ' Not researched yet.'}</p>
    </>
  );
}

/** Always-visible provenance line under every tab (the Data tab has the detail). */
function SourcesLine({ resort, onData }) {
  const rating = [resort.google_url && 'Google', resort.hc_detail?.url && 'HolidayCheck', resort.ta_url && 'Tripadvisor'].filter(Boolean);
  const hosts = new Set();
  for (const f of Object.values(resort.research?.facts ?? {})) for (const u of f.src ?? []) hosts.add(hostOf(u));
  for (const x of [...(resort.research?.upsides ?? []), ...(resort.research?.downsides ?? [])]) for (const u of x.src) hosts.add(hostOf(u));
  return (
    <footer data-testid="sources" className="mt-6 border-t border-ink/[0.08] pt-3 text-2xs leading-relaxed text-ink-3">
      <span className="font-semibold uppercase tracking-[0.08em]">Sources</span>{' '}
      {rating.length ? rating.join(' · ') : 'No rating platform yet'}
      {' · '}{hosts.size ? <button type="button" onClick={onData} className="underline underline-offset-2">{hosts.size} fact source{hosts.size === 1 ? '' : 's'}</button> : 'facts not researched yet'}
      {' · '}<a href={`https://www.openstreetmap.org/${resort.osm_ref}`} target="_blank" rel="noreferrer" className="underline underline-offset-2">OpenStreetMap</a>
    </footer>
  );
}

const TABS = [['ratings', 'Ratings', RatingsTab], ['guests', 'Guests', GuestsTab], ['fit', 'Fit', FitTab], ['stay', 'Stay', StayTab], ['data', 'Data', DataTab]];
const isEmpty = (key, r) => (key === 'guests' ? !r.research && !guestHighlights(r).length
  : key === 'stay' ? !r.research : key === 'fit' ? !featureStates(r).some((f) => f.state === 'yes') && !travellerSummary(r)
    : key === 'ratings' ? !platformRows(r, RESORTS).some((p) => p.rating != null) : false);

const readTab = () => { try { const t = sessionStorage.getItem(TAB_KEY); return TABS.some(([k]) => k === t) ? t : 'ratings'; } catch { return 'ratings'; } };

export function TabsDetail({ resort }) {
  const uid = useId();
  const [tab, setTab] = useState(readTab);
  const select = (key, focus) => {
    setTab(key);
    try { sessionStorage.setItem(TAB_KEY, key); } catch { /* private mode */ }
    if (focus) document.getElementById(`${uid}-t-${key}`)?.focus();
  };
  const onKeyDown = (e) => {
    const i = TABS.findIndex(([k]) => k === tab);
    const next = { ArrowRight: (i + 1) % TABS.length, ArrowLeft: (i + TABS.length - 1) % TABS.length, Home: 0, End: TABS.length - 1 }[e.key];
    if (next == null) return;
    e.preventDefault();
    select(TABS[next][0], true);
  };
  const index = TABS.findIndex(([k]) => k === tab);
  const Panel = TABS[index][2];
  return (
    <div data-testid="detail-body" data-variant="tabs" className="pt-1">
      <div className="-mx-4 overflow-hidden"><ScoreStub resort={resort} wide /></div>
      <KeyGrid resort={resort} className="mt-4" />
      <div role="tablist" aria-label="Resort details" onKeyDown={onKeyDown}
        className="sticky top-0 z-10 -mx-4 mt-4 grid grid-cols-5 border-y border-ink/[0.08] bg-surface/95 px-2 backdrop-blur">
        {TABS.map(([key, label]) => {
          const empty = isEmpty(key, resort);
          return (
            <button key={key} type="button" role="tab" id={`${uid}-t-${key}`} aria-controls={`${uid}-p-${key}`} aria-selected={tab === key}
              tabIndex={tab === key ? 0 : -1} data-testid={`tab-${key}`} data-empty={empty || undefined} onClick={() => select(key)}
              className={cn('relative h-11 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent',
                tab === key ? 'text-ink' : empty ? 'text-ink-3/70' : 'text-ink-3')}>
              {label}{empty && <span className="sr-only"> (no researched data yet)</span>}
            </button>
          );
        })}
        <span aria-hidden="true" className="absolute bottom-[-1px] left-2 h-0.5 w-[calc((100%-1rem)/5)] rounded-full bg-accent transition-transform duration-200 motion-reduce:transition-none"
          style={{ transform: `translateX(${index * 100}%)` }} />
      </div>
      <section role="tabpanel" id={`${uid}-p-${tab}`} aria-labelledby={`${uid}-t-${tab}`} tabIndex={0} data-testid={`panel-${tab}`} className="pt-4 outline-none">
        <Panel resort={resort} />
      </section>
      <SourcesLine resort={resort} onData={() => select('data')} />
    </div>
  );
}
