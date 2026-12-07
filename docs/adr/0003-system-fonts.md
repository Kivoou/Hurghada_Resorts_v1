# ADR-0003 — System fonts, a rem type scale and Dynamic Type

**Status:** accepted

- **Fonts:** `system-ui` resolves to SF Pro on Apple platforms and `ui-rounded` to SF Pro Rounded, used for numerals. No web fonts are shipped, so there is nothing to download and no layout shift when fonts load.
- **Root size:** 17 px, which is iOS Body at the default text size. Every size is in rem.
- **Dynamic Type:** on coarse-pointer Apple devices, `font: -apple-system-body` makes the whole UI follow the user's text-size setting.
- **Wide content:** tables pick their columns with `fitColumns` and switch to stacked rows when the core columns no longer fit.
- **Deviation:** SF Symbols cannot be used on the web, so `lucide-react` icons stand in for them.
