# ADR-0005 — OpenStreetMap standard tiles; Dusk dims them with a CSS filter

**Status:** accepted · supersedes the CARTO Voyager tiles

- **Why we switched:** CARTO's basemaps now answer keyless requests with an "API KEY REQUIRED" watermark tile, whether or not a Referer is sent (verified during this work).
- **What we use:** `tile.openstreetmap.org` under the OSMF tile usage policy, with attribution shown. This app's traffic is low-volume and interactive.
- **Dusk theme:** a single GPU filter (`brightness .62 saturate .5`) dims the tile pane. Tiles are not inverted, so the colours of water and land keep their meaning.
- **Offline:** the service worker caches up to 500 viewed tiles for 7 days. When tiles fail (offline, or ≥ 3 errors), the bundled coastline is drawn instead (D3).
- **Follow-up:** before heavy public traffic, move to a keyed provider or a self-hosted tile source.
