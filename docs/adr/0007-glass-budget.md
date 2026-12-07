# ADR-0007 — Glass budget and material tiers

**Status:** accepted

Backdrop blur costs GPU time in proportion to the blurred area × blur radius².

- **Materials:** four fixed tiers, ultraThin 12 / thin 20 / regular 28 / thick 36 px. The radius is never animated (C2).
- **Budget:** Σ area × r² ≤ 400 (area as a viewport fraction, r in px), computed by `glassCost` / `withinGlassBudget` in `src/domain/layoutMath.js` and unit-tested.
  - The spec's worked examples come out at **118 and 159**, not the 119 and 158 it printed (rounding slips in the spec, recorded here).
- **Fallbacks:** under Reduce Transparency or Increase Contrast, every material becomes a solid surface.
- **CSS:** `.material` sets `position: relative` through `:where()`, so its specificity is 0 and positioning utilities still apply. Without this, the stuck header glass and the floating intent menu break.
