// Where joints may go: on the half-metre grid, or anywhere with the grid switched off.
// Joints are told apart by their exact position, so "anywhere" still means steps, too small to notice. A 32nd of a metre
// is exact in binary: moving or copying joints never leaves rounding errors that would pull two of them apart.
export const GRID = 0.5, FINE = 1 / 32;
// Joints closer together than this would look like one but not hold together, so a new one becomes the old one
export const APART = 0.3;

export const snap = (v, step = GRID) => Math.round(v / step) * step + 0, dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const closest = (joints, p, r) => { let best = null, d = r; for (const n of joints) { const e = dist(n, p); if (e < d) { d = e; best = n; } } return best; };

// Where a piece that starts at a ends when the pointer is at p: a joint within pull, or else the closest free spot in reach.
// Gives a itself when the pointer is still on it, and null if nothing fits
export function reach(a, p, max, joints, step = GRID, pull = 0.45) {
  const near = q => dist(a, q) <= max + 1e-6, n = closest(joints, p, pull); if (n && near(n) && dist(a, n) > 0) return n;
  const settle = c => { const o = closest(joints, c, APART); return o ? near(o) ? o : null : near(c) ? c : null; };
  const s = settle({ x: snap(p.x, step), y: snap(p.y, step) }); if (s) return s;
  const d = dist(a, p); if (!d) return null; const k = Math.min(1, max / d), q = { x: a.x + (p.x - a.x) * k, y: a.y + (p.y - a.y) * k }; let best = null, bd = 9;
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const c = settle({ x: snap(q.x, step) + i * step, y: snap(q.y, step) + j * step }); if (c && dist(c, q) < bd) { bd = dist(c, q); best = c; } }
  return best;
}

// How far to move copied joints (pts, as [x, y]) that were dropped about [dx, dy] away, so that as many as possible land on joints that are already there
export function dock(pts, joints, dx, dy, step = GRID) {
  const X = snap(dx, step), Y = snap(dy, step), far = step === GRID ? 2 * GRID : 0.6, hits = new Map(), id = (x, y) => x + ',' + y;
  if (step === GRID) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) hits.set(id(X + i * GRID, Y + j * GRID), [X + i * GRID, Y + j * GRID, 0]);
  else hits.set(id(X, Y), [X, Y, 0]);
  for (const [x, y] of pts) for (const n of joints) { const u = n.x - x, v = n.y - y; if (Math.abs(u - X) > far || Math.abs(v - Y) > far) continue; const h = hits.get(id(u, v)); h ? h[2]++ : hits.set(id(u, v), [u, v, 1]); }
  let best = [X, Y], most = -Infinity; for (const [u, v, n] of hits.values()) { const s = n - (Math.abs(u - X) + Math.abs(v - Y)) * 0.4; if (s > most) { most = s; best = [u, v]; } }
  return best;
}
