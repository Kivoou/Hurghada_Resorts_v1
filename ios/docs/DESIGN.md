# iOS design spec

Source of the rules: `ios/docs/PLAN.md` §4.5–§4.7 (do not duplicate them here). This file records the implemented
inventory.

| Component | File | Notes |
|---|---|---|
| Palette (generated, Display P3, Sand/Dusk + Increase Contrast) | `ios/Packages/ResortDesign/Sources/ResortDesign/Tokens/Palette.generated.swift` | from `src/design/tokens.js`, contrast-gated |
| Tones (band, evidence, zone) | `ios/Packages/ResortDesign/Sources/ResortDesign/Tokens/Palette.swift` | mirrors the web tone maps |
| Type ramp, spacing, radii | `ios/Packages/ResortDesign/Sources/ResortDesign/Typography/Metrics.swift` | Dynamic Type text styles only |
| Score stub, badge, platform line, segments, stars | `ios/Packages/ResortDesign/Sources/ResortDesign/Components/RatingViews.swift` | |
| Key grid, tags, Top/Flop, evidence badge, feature mark | `ios/Packages/ResortDesign/Sources/ResortDesign/Components/FactViews.swift` | unknown → "—" |
| Filter chip, section card, stat tile | `ios/Packages/ResortDesign/Sources/ResortDesign/Components/ControlViews.swift` | 44 pt targets |

Liquid Glass: system chrome; custom glass only for map controls (`GlassEffectContainer`) and the message banner.
