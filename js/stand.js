// Puts scenery on the land as it is drawn. The hills are made of large, slightly crooked triangles, so a tree that only knows
// the smooth hill behind them (View.height) would hang above one triangle and drown in the next.
import * as THREE from '../vendor/three.module.min.js';
import { Kit, props } from './models.js';

// Finds how high a surface is at a spot, from its triangles: nine numbers for each
const CELL = 3;
export class Ground {
  constructor(pos) {
    this.pos = pos; this.cells = new Map();
    for (let i = 0; i < pos.length; i += 9) {
      const xs = [pos[i], pos[i + 3], pos[i + 6]], zs = [pos[i + 2], pos[i + 5], pos[i + 8]]; if (Math.abs((xs[1] - xs[0]) * (zs[2] - zs[0]) - (xs[2] - xs[0]) * (zs[1] - zs[0])) < 1e-7) continue;      // upright
      for (let a = Math.floor(Math.min(...xs) / CELL), A = Math.max(...xs) / CELL; a <= A; a++) for (let b = Math.floor(Math.min(...zs) / CELL), B = Math.max(...zs) / CELL; b <= B; b++) { const id = a + ',' + b, c = this.cells.get(id); c ? c.push(i) : this.cells.set(id, [i]); }
    }
  }
  // The highest surface at a spot that is not above top, or null where there is none
  at(x, z, top = Infinity) {
    const p = this.pos; let best = null;
    for (const i of this.cells.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL)) || []) {
      const ax = p[i], az = p[i + 2], bx = p[i + 3] - ax, bz = p[i + 5] - az, cx = p[i + 6] - ax, cz = p[i + 8] - az, d = bx * cz - cx * bz, u = ((x - ax) * cz - cx * (z - az)) / d, v = (bx * (z - az) - (x - ax) * bz) / d;
      if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue; const y = p[i + 1] + (p[i + 4] - p[i + 1]) * u + (p[i + 7] - p[i + 1]) * v; if (y <= top && (best === null || y > best)) best = y;
    }
    return best;
  }
}

const ROUND = ['needle', 'mill', 'rocket'], BUILT = ['temple', 'house', 'tower', 'castle', 'cottage', 'villa', 'fort', 'factory', 'terrace', 'block', 'brownstone', 'deco', 'crates', 'trilith', 'clock', 'lighthouse', 'dome', ...ROUND], LOOSE = ['palisade', 'crater', 'fire'];      // what gets a stone base on a slope, and what follows the slope piece by piece
// A piece of scenery around its own middle, and the spots where it meets the ground
export function piece(name, args, R) {
  const k = new Kit(); props[name](k, 0, 0, 0, ...args, R); const feet = new Map(), p = k.pos; let low = Infinity; for (let i = 1; i < p.length; i += 3) low = Math.min(low, p[i]);
  for (let i = 0; i < p.length; i += 3) if (p[i + 1] < Math.max(0.12, low + 0.05)) feet.set(Math.round(p[i] * 4) + ',' + Math.round(p[i + 2] * 4), [p[i], p[i + 2]]);
  const f = [...feet.values()], xs = f.map(q => q[0]), zs = f.map(q => q[1]); k.name = name; k.feet = f; k.box = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  if (BUILT.includes(name)) { const [a, b, c, d] = k.box; for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) f.push([a + (b - a) * i / 4, c + (d - c) * j / 4]); }      // the land may bulge up or sag in the middle of a floor
  return k;
}
// Stands a piece at a spot. way(n) gives the nth other spot to try where the land ends under it; floor is the lowest ground that will do.
// Returns how high it stands
export function stand(k, p, ground, way, { top, floor = -Infinity, base = 0x8b8680, sink = 0.12 } = {}) {
  let best = null;
  for (let n = 0; n < 26; n++) {
    const [x, z] = way(n); let lo = Infinity, hi = -Infinity, off = 0; for (const [a, b] of p.feet) { const y = ground.at(x + a, z + b, top); if (y === null || y < floor) off++; else { lo = Math.min(lo, y); hi = Math.max(hi, y); } }
    if (lo === Infinity) continue; const bad = off; if (!best || bad < best.bad) best = { bad, x, z, lo, hi }; if (!bad) break;
  }
  if (!best || best.bad && !BUILT.includes(p.name)) return null;      // a tree with its roots in the air is left out
  const { x, z, lo, hi } = best, drop = hi - lo, built = BUILT.includes(p.name), y = (built && drop > 0.25 ? Math.max(lo + drop * 0.6, hi - 0.7) : lo) - sink;
  if (LOOSE.includes(p.name)) { for (let i = 0; i < p.pos.length; i += 3) p.pos[i + 1] += (ground.at(x + p.pos[i], z + p.pos[i + 2], top) ?? lo) - lo; }
  k.put(p, [x, y, z]);
  if (built && drop > 0.25) {
    const [a, b, c, d] = p.box, h = y + sink + 0.06 - (lo - 0.3), at = [x + (a + b) / 2, lo - 0.3 + h / 2, z + (c + d) / 2];
    if (ROUND.includes(p.name)) k.add(new THREE.CylinderGeometry(0.5, 0.54, 1, 12), base, at, [0, 0, 0], [b - a + 0.25, h, d - c + 0.25]); else k.box(base, [b - a + 0.25, h, d - c + 0.25], at);
  }
  return y;
}
