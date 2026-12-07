# ADR-0004 — `@tanstack/react-virtual` window virtualiser

**Status:** accepted · replaces `react-window`

The sheet scrolls with the document, so the map parallaxes and iOS keeps native scroll physics and the status-bar tap-to-top. That needs a virtualiser that measures against the window. `useWindowVirtualizer` provides this:
- It uses a `scrollMargin` measured with a ResizeObserver.
- Rows are measured as they render, so Dynamic Type is handled.
- The size estimate comes from the shared `--row-h` token.

`react-window` was removed from the dependencies.
