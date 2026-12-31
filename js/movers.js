// Machines that players build themselves. Nothing here is a ready-made elevator or jumper: it finds them in a design.
// An elevator is road that hangs on nothing but pistons, winches, springs and ropes. A jumper is a road joint with a spring on it.
import { MATERIALS } from './physics.js';

const at = (x, y) => x + ',' + y;
export const lifts = m => !!MATERIALS[m].push || m === 'winch';
// How far (as a part of its length) each part moves: a piston doubles, a winch reels in half
export const TRAVEL = { piston: 1, winch: -0.5 }, RISE = 1.8, KICK = { out: 0.75, k: 150, hold: 0.8, back: 1.4, run: 4.5 };

// beams: [{ m, x1, y1, x2, y2 }]. Gives { lifts: [{ parts, roads, joints, x0, x1, y0, y1, move: [dx, dy], foot }], kicks: [{ parts, x0, mid, y }] },
// where parts and roads are numbers in beams, and foot says for every part which of its ends (1 or 2) stands still
export function machines(level, beams) {
  const up = new Map(), top = k => { while (up.get(k) !== k) k = up.get(k); return k; }, add = k => { if (!up.has(k)) up.set(k, k); };
  const ends = beams.map(b => [at(b.x1, b.y1), at(b.x2, b.y2)]), free = b => MATERIALS[b.m].rope || MATERIALS[b.m].push || MATERIALS[b.m].kick || MATERIALS[b.m].soft;
  beams.forEach((b, i) => { ends[i].forEach(add); if (!free(b)) up.set(top(ends[i][0]), top(ends[i][1])); });
  const still = new Set(level.anchors.map(a => at(a[0], a[1])).filter(k => up.has(k)).map(top)), found = new Map(), road = new Set(beams.flatMap((b, i) => b.m === 'deck' ? ends[i] : []));
  if (!level.lift) beams.forEach((b, i) => {
    if (!lifts(b.m)) return; const [p, q] = ends[i].map(top); if (p === q) return;
    for (const [mine, other, foot] of [[p, q, 2], [q, p, 1]]) if (!still.has(mine) && still.has(other)) { if (!found.has(mine)) found.set(mine, { parts: [], foot: [] }); const f = found.get(mine); f.parts.push(i); f.foot.push(foot); }
  });
  const out = [];
  for (const [k, f] of found) {
    f.roads = beams.flatMap((b, i) => b.m === 'deck' && top(ends[i][0]) === k ? [i] : []); if (!f.roads.length) continue;
    const pts = f.roads.flatMap(i => [[beams[i].x1, beams[i].y1], [beams[i].x2, beams[i].y2]]).sort((a, b) => a[0] - b[0]), a = pts[0], z = pts.at(-1);
    const moves = f.parts.map((i, n) => { const b = beams[i], t = TRAVEL[b.m] * (f.foot[n] === 1 ? 1 : -1); return [(b.x2 - b.x1) * t, (b.y2 - b.y1) * t]; });
    out.push({ ...f, joints: new Set([...up.keys()].filter(j => top(j) === k)), x0: a[0], y0: a[1], x1: z[0], y1: z[1], move: [0, 1].map(d => moves.reduce((s, m) => s + m[d], 0) / moves.length) });
  }
  // Springs whose road joints are neighbours go off together
  let kicks = [];
  beams.forEach((b, i) => {
    if (!MATERIALS[b.m].kick) return; const own = [[b.x1, b.y1], [b.x2, b.y2]].filter(p => road.has(at(...p))).sort((p, q) => q[1] - p[1])[0]; if (!own) return;
    const near = beams.filter((d, n) => d.m === 'deck' && ends[n].includes(at(...own))), reach = new Set(near.flatMap(d => [at(d.x1, d.y1), at(d.x2, d.y2)]));
    const g = { parts: [i], on: [own], x0: Math.min(...near.flatMap(d => [d.x1, d.x2])) };
    kicks = kicks.filter(o => { if (!o.on.some(p => reach.has(at(...p)))) return true; g.parts.push(...o.parts); g.on.push(...o.on); g.x0 = Math.min(g.x0, o.x0); return false; }); kicks.push(g);
  });
  for (const g of kicks) { const on = [...new Map(g.on.map(p => [at(...p), p])).values()]; g.mid = on.reduce((s, p) => s + p[0], 0) / on.length; g.y = on.reduce((s, p) => s + p[1], 0) / on.length; }
  return { lifts: out, kicks };
}
