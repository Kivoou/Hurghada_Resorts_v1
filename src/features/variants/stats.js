import { createStats } from '../../domain/profile.js';
import { RESORTS } from '../../store/useFilterStore.js';

/** Ranks against the loaded dataset, built once. */
export const STATS = createStats(RESORTS);

/** Ordinal ranking text: "#3 of 95 · #2 of 16 in Makadi Bay". */
export const rankText = (p, zone) => (p ? `#${p.rank} of ${p.of} · #${p.zoneRank} of ${p.zoneOf} in ${zone}` : 'Unknown');
