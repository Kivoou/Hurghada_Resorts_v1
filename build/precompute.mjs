/**
 * Build-time precompute (ADR-0002: the static-PWA equivalent of server work).
 * virtual:coastline → the OSM coastline, simplified (Ramer–Douglas–Peucker,
 * ε ≈ 40 m) and rounded to 4 decimals, as a lazily imported chunk. Used only
 * as the offline map fallback (degradation row D3).
 */
import fs from 'node:fs';

const ID = 'virtual:coastline';
const RESOLVED = `\0${ID}`;

function perpendicular([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy);
  if (len === 0) return Math.hypot(px - ax, py - ay);
  return Math.abs(dy * px - dx * py + bx * ay - by * ax) / len;
}

/** Iterative RDP (no recursion depth issues on long coastlines). */
export function simplify(points, epsilon) {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [start, end] = stack.pop();
    let maxDist = 0;
    let index = -1;
    for (let i = start + 1; i < end; i += 1) {
      const d = perpendicular(points[i], points[start], points[end]);
      if (d > maxDist) { maxDist = d; index = i; }
    }
    if (maxDist > epsilon && index > 0) {
      keep[index] = 1;
      stack.push([start, index], [index, end]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

export function precompute({ coastlinePath }) {
  return {
    name: 'hr-precompute',
    resolveId: (id) => (id === ID ? RESOLVED : null),
    load(id) {
      if (id !== RESOLVED) return null;
      this.addWatchFile(coastlinePath);
      const { lines, meta } = JSON.parse(fs.readFileSync(coastlinePath, 'utf8'));
      const round = (n) => Math.round(n * 1e4) / 1e4;
      const simplified = lines
        .map((line) => simplify(line, 0.0004).map(([lat, lng]) => [round(lat), round(lng)]))
        .filter((line) => line.length > 1);
      return `export const license = ${JSON.stringify(meta.license)};\nexport default ${JSON.stringify(simplified)};`;
    },
  };
}
