# ADR-0002 — No React Server Components; precompute at build time

**Status:** accepted

GitHub Pages is static hosting, so there is no server for RSC to run on. We use the "equivalent" the spec allowed:
- **Coastline:** a Vite plugin (`build/precompute.mjs`) simplifies the OSM coastline with Ramer–Douglas–Peucker at ε = 0.0004°, cutting it from 16,641 to 1,234 points (about 22 kB). It is served as the lazy module `virtual:coastline`.
- **Search index:** the Fuse index is built once at boot rather than serialised. With 100 records this takes under 4 ms (invariant I4, checked by a unit test), so serialising it would add bytes for no measurable gain.
