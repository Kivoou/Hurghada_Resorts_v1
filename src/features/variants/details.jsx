/**
 * Detail layouts (5 alternatives to Classic). Each renders inside the shared
 * detail sheet (header, actions) and ends with SourcesBlock (provenance is
 * never optional). Unknown values are shown as unknown, grouped where the
 * layout is about density.
 */
import { BedDouble, Building2, CircleMinus, Info, Plane, Ruler, Star, ThumbsDown, ThumbsUp, Utensils, Wallet, Waves } from 'lucide-react';
import { BEACH_LABELS, BOARD_MONOGRAM, GUEST_LABELS, PRICE_WORDS, SEA_ENTRY, formatCount, priceLabel } from '../../domain/catalog.js';
import { METRICS, checklist, diningSummary, facilityStates, prosCons, ratingSummary } from '../../domain/profile.js';
import { LevelBadge } from '../../ui/Evidence.jsx';
import { MicroBar, PriceText, ScoreBadge, SourcesBlock, StateGlyph } from './atoms.jsx';
import { STATS, rankText } from './stats.js';
import { cn } from '../../lib/cn.js';

const km = (v) => `${v < 10 ? v.toFixed(1) : Math.round(v)} km`;
const H = ({ children, className }) => <h3 className={cn('mb-1.5 text-2xs font-semibold uppercase tracking-[0.08em] text-ink-3', className)}>{children}</h3>;
const Body = ({ variant, children }) => <div data-testid="detail-body" data-variant={variant} className="pt-2">{children}</div>;

/** Short, readable facts used by several layouts. */
function useFacts(resort) {
  const facts = resort.research?.facts ?? {};
  return {
    facts,
    rooms: facts.rooms ?? null,
    built: facts.year_built ?? null,
    renovated: facts.renovation ?? null,
    sea: facts.sea_entry ?? null,
    minAge: facts.min_age ?? null,
    dining: diningSummary(resort),
    facilities: facilityStates(resort),
    rating: ratingSummary(resort),
    talk: prosCons(resort),
  };
}

function PointList({ items, positive, limit = 3, weighted = false }) {
  if (!items.length) return <p className="text-sm text-ink-3">{positive ? 'No praise recorded' : 'No criticism recorded'}</p>;
  const max = Math.max(...items.map((i) => i.n));
  const Icon = positive ? ThumbsUp : ThumbsDown;
  return (
    <ul className="space-y-1" aria-label={positive ? 'Guests praise' : 'Guests criticise'}>
      {items.slice(0, limit).map((item) => (
        <li key={item.t} className="text-sm leading-snug">
          <span className="flex items-start gap-1.5">
            <Icon className={cn('mt-0.5 size-3.5 shrink-0', positive ? 'text-mint-ink' : 'text-coral-ink')} aria-hidden="true" />
            <span className="min-w-0 flex-1">{item.t}</span>
            <span className="shrink-0 text-2xs text-ink-3 num" aria-label={`${item.n} sources`}>{item.n}×</span>
          </span>
          {weighted && <MicroBar pct={item.n / max} tone={positive ? 'bg-mint' : 'bg-coral'} className="ml-5 mt-0.5" />}
        </li>
      ))}
      {items.length > limit && <li className="pl-5 text-2xs text-ink-3">+{items.length - limit} more</li>}
    </ul>
  );
}

/* ================================================================ Dashboard */
const Tile = ({ className, children, label }) => (
  <div role="group" aria-label={label} className={cn('min-w-0 rounded-row bg-raised/70 p-2', className)}>{children}</div>
);
const TileLabel = ({ icon: Icon, children }) => (
  <p className="flex items-center gap-1 text-3xs font-semibold uppercase tracking-wider text-ink-3">{Icon && <Icon className="size-3" aria-hidden="true" />}{children}</p>
);
const TileValue = ({ children, unknown, className }) => (
  <p className={cn('mt-0.5 truncate text-base font-semibold num', unknown && 'text-ink-3', className)}>{children}</p>
);

export function DashboardDetail({ resort }) {
  const { rooms, dining, facilities, rating, talk, minAge } = useFacts(resort);
  const tags = resort.decision_tags;
  const rank = STATS.position(resort, 'score');
  const dist = [
    ['airport', Plane, km(resort.distances.airport_km), 'Airport'],
    ['town', Building2, resort.distances.town_km != null ? km(resort.distances.town_km) : null, 'Town'],
    ['coast', Waves, `${resort.selection.coast_distance_m} m`, 'Sea'],
    ['size', Ruler, resort.selection.footprint_ha != null ? `${resort.selection.footprint_ha} ha` : null, 'Site'],
  ];
  return (
    <Body variant="dashboard">
      <div className="grid grid-cols-4 gap-1.5">
        <Tile className="col-span-2 flex items-center gap-2" label="Score">
          <ScoreBadge resort={resort} size="lg" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{rating.band.label}</p>
            <p className="text-2xs text-ink-3 num">{rank ? `#${rank.rank} of ${rank.of}` : 'Not ranked'}</p>
            <p className="text-2xs text-ink-3 num">{rating.reviews ? `${formatCount(rating.reviews)} reviews` : 'No reviews'}</p>
          </div>
        </Tile>
        <Tile className="col-span-2" label="HolidayCheck">
          <TileLabel>HolidayCheck</TileLabel>
          {rating.hc ? (
            <>
              <TileValue className="text-xl">{rating.hc.rating.toFixed(1)}<span className="text-sm font-normal text-ink-3">/6</span></TileValue>
              <MicroBar pct={rating.hc.normalised} className="my-1" />
              <p className="text-2xs text-ink-3 num">{formatCount(rating.hc.count)} reviews · Google, Tripadvisor pending</p>
            </>
          ) : <TileValue unknown>Not yet rated</TileValue>}
        </Tile>
        <Tile label="Stars"><TileLabel icon={Star}>Stars</TileLabel><TileValue unknown={!resort.stars}>{resort.stars ? `${resort.stars}★` : '?'}</TileValue></Tile>
        <Tile label="Price"><TileLabel icon={Wallet}>Price</TileLabel><TileValue unknown={resort.price_tier == null}><PriceText tier={resort.price_tier} /></TileValue></Tile>
        <Tile label="Board"><TileLabel icon={Utensils}>Board</TileLabel><TileValue unknown={!resort.food_concept}>{resort.food_concept ? BOARD_MONOGRAM[resort.food_concept] : '?'}</TileValue></Tile>
        <Tile label="Rooms"><TileLabel icon={BedDouble}>Rooms</TileLabel><TileValue unknown={!rooms}>{rooms?.v ?? '?'}</TileValue></Tile>
        <Tile className="col-span-2" label="Dining">
          <TileLabel icon={Utensils}>Dining</TileLabel>
          {dining ? (
            <p className="mt-0.5 text-sm num"><b className="text-base">{dining.restaurants}</b> restaurants · <b className="text-base">{dining.bars}</b> bars
              {dining.included > 0 && <span className="block text-2xs text-mint-ink">{dining.included} included in the board</span>}</p>
          ) : <TileValue unknown>Not researched</TileValue>}
        </Tile>
        <Tile className="col-span-2" label="Facilities">
          <TileLabel>Facilities</TileLabel>
          <ul className="mt-1 grid grid-cols-2 gap-x-2 gap-y-0.5">
            {facilities.map(({ key, label, state }) => (
              <li key={key} className={cn('flex items-center gap-1 text-2xs', state === 'unknown' && 'text-ink-3')}>
                <StateGlyph state={state} label={label} /><span className="truncate">{label}</span>
              </li>
            ))}
          </ul>
        </Tile>
        <Tile className="col-span-4" label="Location">
          <div className="grid grid-cols-4 gap-2">
            {dist.map(([key, Icon, value, label]) => (
              <div key={key} className="min-w-0">
                <TileLabel icon={Icon}>{label}</TileLabel>
                <p className={cn('truncate text-sm font-semibold num', value == null && 'text-ink-3')}>{value ?? '?'}</p>
                <MicroBar pct={STATS.position(resort, key)?.pct} tone={key === 'size' ? 'bg-sand' : 'bg-aqua'} className="mt-0.5" />
              </div>
            ))}
          </div>
        </Tile>
        <Tile className="col-span-2" label="Guests praise"><TileLabel icon={ThumbsUp}>Praise</TileLabel><div className="mt-1"><PointList items={talk.pros} positive limit={3} /></div></Tile>
        <Tile className="col-span-2" label="Guests criticise"><TileLabel icon={ThumbsDown}>Criticism</TileLabel><div className="mt-1"><PointList items={talk.cons} limit={3} /></div></Tile>
      </div>
      <p className="mt-2 flex flex-wrap gap-1.5 text-xs text-ink-2">
        {tags.beach_type && <span className="rounded-pill bg-raised px-2 py-0.5">{BEACH_LABELS[tags.beach_type]}</span>}
        {tags.guest_profile.map((g) => <span key={g} className="rounded-pill bg-raised px-2 py-0.5">{GUEST_LABELS[g]}</span>)}
        {minAge && <span className="rounded-pill bg-raised px-2 py-0.5">Min. age {minAge.v}+</span>}
        {!tags.beach_type && !tags.guest_profile.length && <span className="text-ink-3">Beach and guest type not yet tagged</span>}
      </p>
      <SourcesBlock resort={resort} />
    </Body>
  );
}

/* =============================================================== Spec sheet */
function SpecGroup({ title, rows }) {
  const known = rows.filter((r) => r.value != null);
  const unknown = rows.filter((r) => r.value == null);
  return (
    <section className="mt-3" aria-label={title}>
      <H className="mb-1">{title}</H>
      <dl className="divide-y divide-ink/[0.06] rounded-row bg-raised/50 px-2.5">
        {known.map((r) => (
          <div key={r.label} className="grid grid-cols-[7.5rem_1fr_auto] items-center gap-2 py-1 text-sm">
            <dt className="truncate text-ink-3">{r.label}</dt>
            <dd className={cn('min-w-0 truncate font-medium num', r.lvl && `ev ev-${r.lvl}`)}>{r.value}</dd>
            <dd><LevelBadge lvl={r.lvl} /></dd>
          </div>
        ))}
        {unknown.length > 0 && (
          <div className="grid grid-cols-[7.5rem_1fr] gap-2 py-1 text-sm">
            <dt className="text-ink-3">Unknown</dt>
            <dd className="text-ink-3">{unknown.map((r) => r.label).join(', ')}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}

export function SpecDetail({ resort }) {
  const { rooms, built, renovated, sea, minAge, dining, facilities, rating, talk } = useFacts(resort);
  const lv = resort.levels ?? {};
  const tags = resort.decision_tags;
  const yes = facilities.filter((f) => f.state === 'yes');
  const no = facilities.filter((f) => f.state === 'no');
  return (
    <Body variant="spec">
      <SpecGroup title="Ratings" rows={[
        { label: 'Score', value: rating.score != null ? `${Math.round(rating.score)} · ${rating.band.label}` : null },
        { label: 'HolidayCheck', value: rating.hc ? `${rating.hc.rating.toFixed(1)}/6 · ${formatCount(rating.hc.count)} reviews` : null },
        { label: 'Google', value: resort.google_rating != null ? `${resort.google_rating.toFixed(1)}/5 · ${formatCount(resort.google_count)}` : null },
        { label: 'Tripadvisor', value: resort.ta_rating != null ? `${resort.ta_rating.toFixed(1)}/5 · ${formatCount(resort.ta_count)}` : null },
        { label: 'Rank', value: STATS.position(resort, 'score') ? rankText(STATS.position(resort, 'score'), resort.zone) : null },
      ]} />
      <SpecGroup title="Stay" rows={[
        { label: 'Category', value: resort.stars ? `${resort.stars}★` : null },
        { label: 'Price', value: resort.price_tier != null ? `${priceLabel(resort.price_tier)} ${PRICE_WORDS[resort.price_tier]}` : null, lvl: lv.price_tier },
        { label: 'Board', value: resort.food_concept, lvl: lv.food_concept },
        { label: 'Rooms', value: rooms?.v ?? null, lvl: rooms?.lvl },
        { label: 'Minimum age', value: minAge ? `${minAge.v}+` : null, lvl: minAge?.lvl },
        { label: 'Built', value: built?.v ?? null, lvl: built?.lvl },
        { label: 'Renovated', value: renovated?.v ?? null, lvl: renovated?.lvl },
      ]} />
      <SpecGroup title="Dining & facilities" rows={[
        { label: 'Restaurants', value: dining ? dining.restaurants : null, lvl: dining?.lvl },
        { label: 'Bars & cafés', value: dining ? dining.bars : null, lvl: dining?.lvl },
        { label: 'Included', value: dining && dining.included ? `${dining.included} outlets in the board` : null },
        { label: 'Has', value: yes.length ? yes.map((f) => f.label).join(', ') : null },
        ...(no.length ? [{ label: 'Has not', value: no.map((f) => f.label).join(', ') }] : []),
      ]} />
      <SpecGroup title="Beach & guests" rows={[
        { label: 'Beach', value: BEACH_LABELS[tags.beach_type] ?? null, lvl: lv.beach_type },
        { label: 'Sea entry', value: sea ? SEA_ENTRY[sea.v] : null, lvl: sea?.lvl },
        { label: 'Ideal for', value: tags.guest_profile.length ? tags.guest_profile.map((g) => GUEST_LABELS[g]).join(', ') : null, lvl: lv.guest_profile },
      ]} />
      <SpecGroup title="Location" rows={[
        { label: 'Area', value: resort.zone },
        { label: 'Airport', value: km(resort.distances.airport_km) },
        { label: 'Town', value: resort.distances.town_km != null ? `${km(resort.distances.town_km)} · ${resort.distances.town}` : null },
        { label: 'To the sea', value: `${resort.selection.coast_distance_m} m` },
        { label: 'Site size', value: resort.selection.footprint_ha != null ? `${resort.selection.footprint_ha} ha` : null },
      ]} />
      <section className="mt-3 grid grid-cols-2 gap-3" aria-label="Guest comments">
        <div><H>Praise</H><PointList items={talk.pros} positive limit={4} /></div>
        <div><H>Criticism</H><PointList items={talk.cons} limit={4} /></div>
      </section>
      <SourcesBlock resort={resort} />
    </Body>
  );
}

/* ============================================================ Review digest */
export function ReviewsDetail({ resort }) {
  const { rating, talk, dining, rooms } = useFacts(resort);
  const rank = STATS.position(resort, 'score');
  const hcRank = STATS.position(resort, 'hc');
  const platforms = [
    ['HolidayCheck', rating.hc, hcRank],
    ['Google', rating.platforms.find((p) => p.key === 'google') ?? null, null],
    ['Tripadvisor', rating.platforms.find((p) => p.key === 'ta') ?? null, null],
  ];
  return (
    <Body variant="reviews">
      <section aria-label="Rating summary" className="flex items-center gap-3 rounded-row bg-raised/60 p-2.5">
        <ScoreBadge resort={resort} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="text-lg font-semibold leading-tight">{rating.band.label}</p>
          <p className="text-xs text-ink-2 num">{rating.reviews ? `${formatCount(rating.reviews)} reviews blended` : 'No platform ratings yet'}</p>
          <p className="text-xs text-ink-3 num">{rank ? `Better than ${Math.round(rank.pct * 100)} % of rated resorts` : 'Not ranked'}</p>
        </div>
      </section>
      <section aria-label="Platforms" className="mt-3 space-y-2">
        {platforms.map(([label, p, pos]) => (
          <div key={label}>
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-medium">{label}</span>
              <span className={cn('num', !p && 'text-ink-3')}>{p ? <><b>{p.rating.toFixed(1)}</b>/{p.max} · {formatCount(p.count)}</> : 'Not available yet'}</span>
            </div>
            {p && <MicroBar pct={p.normalised} className="mt-1 h-1.5" />}
            {pos && <p className="mt-0.5 text-2xs text-ink-3 num">#{pos.rank} of {pos.of} on HolidayCheck · #{pos.zoneRank} of {pos.zoneOf} in {resort.zone}</p>}
          </div>
        ))}
      </section>
      {talk.researched ? (
        <>
          <section className="mt-4" aria-label="What guests praise"><H>What guests praise · by number of sources</H><PointList items={talk.pros} positive limit={8} weighted /></section>
          <section className="mt-3" aria-label="What guests criticise"><H>What guests criticise</H><PointList items={talk.cons} limit={8} weighted /></section>
          <p className="mt-1.5 text-2xs text-ink-3">Summarised in our own words · {talk.period}</p>
        </>
      ) : <p className="mt-4 rounded-row bg-raised/50 p-3 text-sm text-ink-3">Guest comments not yet researched.</p>}
      <p className="mt-3 flex flex-wrap gap-x-2 gap-y-0.5 text-xs text-ink-2 num">
        <span>{resort.stars ? `${resort.stars}★` : '?★'}</span>·<PriceText tier={resort.price_tier} />·<span>{resort.food_concept ?? 'Board unknown'}</span>·
        <span>{rooms ? `${rooms.v} rooms` : 'Rooms unknown'}</span>·<span>{dining ? `${dining.restaurants} restaurants, ${dining.bars} bars` : 'Dining unknown'}</span>·
        <span>{km(resort.distances.airport_km)} to airport</span>
      </p>
      <SourcesBlock resort={resort} />
    </Body>
  );
}

/* =============================================================== In context */
const CONTEXT_KEYS = ['score', 'hc', 'reviews', 'rooms', 'size', 'airport', 'town', 'coast'];
const fmt = (key, v) => (key === 'reviews' ? formatCount(v) : key === 'airport' || key === 'town' ? km(v) : `${v}${METRICS[key].unit}`);

export function ContextDetail({ resort }) {
  const zoneRated = STATS.position(resort, 'score');
  const talk = prosCons(resort);
  return (
    <Body variant="context">
      <p className="text-sm text-ink-2">Each bar shows where this resort sits among all {STATS.position(resort, 'airport').of} resorts; the text adds its place in {resort.zone}.</p>
      <ul className="mt-2 space-y-2">
        {CONTEXT_KEYS.map((key) => {
          const p = STATS.position(resort, key);
          const { label, better } = METRICS[key];
          const pct = p ? `${Math.round(p.pct * 100)} %` : '';
          const phrase = !p ? null : better === 'none' ? `larger than ${pct}` : key === 'reviews' ? `more reviews than ${pct}` : better === 'low' ? `closer than ${pct}` : `better than ${pct}`;
          return (
            <li key={key} data-metric={key}>
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="font-medium">{label}</span>
                <span className={cn('num', !p && 'text-ink-3')}>{p ? fmt(key, p.value) : 'Unknown'}</span>
              </div>
              <div className="relative mt-1 h-1.5 rounded-full bg-track" aria-hidden="true">
                {p && <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-canvas bg-accent" style={{ left: `${Math.round(p.pct * 100)}%` }} />}
              </div>
              <p className="mt-0.5 text-2xs text-ink-3 num">{p ? `${phrase} · #${p.zoneRank} of ${p.zoneOf} in ${resort.zone}` : 'No data, so not ranked'}</p>
            </li>
          );
        })}
      </ul>
      {!zoneRated && <p className="mt-2 text-sm text-ink-3">Not yet rated, so not ranked on score.</p>}
      <section className="mt-3 grid grid-cols-2 gap-3" aria-label="Guest comments">
        <div><H>Praise</H><PointList items={talk.pros} positive limit={2} /></div>
        <div><H>Criticism</H><PointList items={talk.cons} limit={2} /></div>
      </section>
      <SourcesBlock resort={resort} />
    </Body>
  );
}

/* ================================================================ Checklist */
const STATUS_ORDER = { yes: 0, info: 1, no: 2, unknown: 3 };
export function ChecklistDetail({ resort }) {
  const rows = checklist(resort);
  const { talk } = useFacts(resort);
  const counts = rows.reduce((a, r) => ({ ...a, [r.status]: (a[r.status] ?? 0) + 1 }), {});
  return (
    <Body variant="checklist">
      <p className="text-sm text-ink-2 num" data-testid="checklist-summary">
        <b className="text-mint-ink">{counts.yes ?? 0} yes</b> · <b className="text-coral-ink">{counts.no ?? 0} no</b> · {counts.info ?? 0} known · <span className="text-ink-3">{counts.unknown ?? 0} unknown</span>
      </p>
      <ul className="mt-2 divide-y divide-ink/[0.06] rounded-row bg-raised/50 px-2.5">
        {[...rows].sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]).map((r) => (
          <li key={r.key} className="flex min-h-10 items-center gap-2 py-1 text-sm">
            {r.status === 'info'
              ? <Info className="size-4 shrink-0 text-sky-ink" aria-label={`${r.label}: known`} />
              : <StateGlyph state={r.status} label={r.label} size="md" />}
            <span className="w-28 shrink-0 font-medium">{r.label}</span>
            <span className={cn('min-w-0 flex-1 truncate text-right num', r.status === 'unknown' ? 'text-ink-3' : 'text-ink-2')}>{r.value}</span>
            <LevelBadge lvl={r.status === 'unknown' ? null : r.lvl} />
          </li>
        ))}
      </ul>
      <section className="mt-3 grid grid-cols-2 gap-3" aria-label="Guest comments">
        <div><H>Praise</H><PointList items={talk.pros} positive limit={2} /></div>
        <div><H>Criticism</H><PointList items={talk.cons} limit={2} /></div>
      </section>
      <p className="mt-2 flex items-center gap-1 text-2xs text-ink-3"><CircleMinus className="size-3" aria-hidden="true" /> Unknown means not yet researched, never “no”.</p>
      <SourcesBlock resort={resort} />
    </Body>
  );
}
