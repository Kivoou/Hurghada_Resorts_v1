/**
 * Layout math from the specification (debate resolutions C1 and C5).
 * Pure functions; unit-tested at every text size and width.
 */

/**
 * C5 — column fit for Dynamic Type. Columns are added in priority order while
 * their summed minimum widths fit. If priority 1–2 columns do not all fit, the
 * table switches to stacked two-line rows.
 * @param {number} containerPx  available width
 * @param {number} chPx         width of one `ch` at the current text size
 * @param {{key:string,minCh:number,priority:number}[]} columns
 * @param {number} gapPx        horizontal gap between columns
 */
export function fitColumns(containerPx, chPx, columns, gapPx = 12) {
  const ordered = [...columns].sort((a, b) => a.priority - b.priority);
  const visible = [];
  let used = 0;
  for (const col of ordered) {
    const need = col.minCh * chPx + (visible.length ? gapPx : 0);
    if (used + need > containerPx) break;
    visible.push(col.key);
    used += need;
  }
  const core = ordered.filter((c) => c.priority <= 2).map((c) => c.key);
  const mode = core.every((k) => visible.includes(k)) ? 'table' : 'stacked';
  // Keep source order for rendering.
  return { mode, visible: columns.filter((c) => visible.includes(c.key)).map((c) => c.key), usedPx: used };
}

/** C1 — glass budget: Σ (area share × blur radius²) must stay ≤ 400 (one full-screen layer at 20 px). */
export const GLASS_BUDGET = 400;
export const glassCost = (layers) => layers.reduce((sum, { area, radius }) => sum + area * radius * radius, 0);
export const withinGlassBudget = (layers) => glassCost(layers) <= GLASS_BUDGET;

/** C3 — whitespace ratio W = 1 − ink area / component area. */
export const whitespaceRatio = (inkArea, componentArea) => (componentArea > 0 ? 1 - inkArea / componentArea : 1);
