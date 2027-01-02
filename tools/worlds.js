// Builds the worked bridge of each Worlds map, takes out what it can do without, and writes worlds/solutions.js.
// node tools/worlds.js w3        build and play one map, and say what happened
// node tools/worlds.js w3 save   the same, then prune it and save it
import fs from 'node:fs';
import { Sim, MATERIALS } from '../worlds/physics3.js';
import { WORLDS } from '../worlds/level.js';
import { Design } from '../worlds/design.js';
import { SOLUTIONS } from '../worlds/solutions.js';
const P = (x, y, z) => ({ x, y, z }), D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const play = (level, d, most = 120) => { const s = new Sim(level, d.plain()); while (s.state === 'run' && s.t < most) s.step(); return s; };
// Lays road from one row to another in even steps along an arc. lift: extra height per row in the middle
function sweep(d, a, b, n, turn = 0) {
  const from = d.centre(a), to = d.centre(b), rows = [a], chord = Math.hypot(to.x - from.x, to.z - from.z), step = turn / n / 2, L = turn ? chord / Math.sin(Math.abs(turn) / 2) * Math.sin(Math.abs(step)) : chord / n; let r = a;
  for (let i = 1; i < n; i++) { const c = d.centre(r), h = d.heading(r).map((v, k, q) => r === a && d.row(a).fixed ? d.joints.get(d.row(a).l).h[k] : v), t = [h[0] * Math.cos(step) - h[1] * Math.sin(step), h[1] * Math.cos(step) + h[0] * Math.sin(step)]; r = d.addRoad(d.planRoad(r, P(c.x + t[0] * L, 0, c.z + t[1] * L), (to.y - from.y) / n)); rows.push(r); }
  d.addRoad(d.planRoad(r, to, 0, b)); rows.push(b); return rows;
}
// detour: { way, at, wide, up, side }: this road leaves its usual line round the place `at` metres along it, by so much at most
function bow(A, h, w, { at, wide, up, side }) {
  const fine = [], n = 10; let p = { ...A }, s = 0; fine.push({ ...p, h, s }); for (const [L, deg, climb = 0] of w.steps) for (let i = 0; i < n; i++) { const t = deg * Math.PI / 180 / n / 2, e = [h[0] * Math.cos(t) - h[1] * Math.sin(t), h[1] * Math.cos(t) + h[0] * Math.sin(t)]; h = [h[0] * Math.cos(2 * t) - h[1] * Math.sin(2 * t), h[1] * Math.cos(2 * t) + h[0] * Math.sin(2 * t)]; s += L / n; p = P(p.x + e[0] * L / n, p.y + climb / n, p.z + e[1] * L / n); fine.push({ ...p, h, s }); }
  const off = s => { const u = (s - at) / wide; return Math.abs(u) < 1 ? Math.cos(u * Math.PI / 2) ** 2 : 0; }, line = fine.map(q => { const k = off(q.s); return { x: q.x - q.h[1] * side * k, y: q.y + up * k, z: q.z + q.h[0] * side * k, s: q.s }; });
  return { line, spot: line.reduce((a, b) => Math.abs(b.s - at) < Math.abs(a.s - at) ? b : a) };
}
// Road edges along such a line, square to it
function follow(d, a, line, b, even) {
  const sum = [0]; for (let i = 1; i < line.length; i++) sum.push(sum[i - 1] + D(line[i], line[i - 1])); const L = sum.at(-1), n = even ? Math.ceil(L / 5.6) * 2 : Math.ceil(L / 2.7), at = s => { let i = 1; while (i < line.length - 1 && sum[i] < s) i++; const f = (s - sum[i - 1]) / (sum[i] - sum[i - 1]), p = line[i - 1], q = line[i]; return P(p.x + (q.x - p.x) * f, p.y + (q.y - p.y) * f, p.z + (q.z - p.z) * f); }, rows = [a];
  for (let i = 1; i <= n; i++) { const from = rows.at(-1), A = d.centre(from), p = at(L * i / n), u = at(Math.min(L, L * (i + 0.5) / n)), v = at(L * (i - 0.5) / n), l = Math.hypot(u.x - v.x, u.z - v.z), h = [(u.x - v.x) / l, (u.z - v.z) / l]; if (b && i === n) { d.addRoad(d.planRoad(from, d.centre(b), 0, b)); rows.push(b); break; }
    const plan = d.planRoad(from, p, 0), side = WIDE2 => P(p.x - h[1] * WIDE2, p.y, p.z + h[0] * WIDE2); rows.push(d.addRoad({ ...plan, onto: null, to: p, h, bl: side(-1.6), br: side(1.6) })); } return rows;
}
function kit(level) {
  const d = new Design(level), J = i => d.joints.get(i), left = r => J(d.row(r).l), right = r => J(d.row(r).r), put = (m, a, b) => d.addBeam(m, a, b, false), W = (a, b, m = 'wood') => { put(m, left(a.row ?? a), b); put(m, right(a.row ?? a), b); };
  // A three-sided truss under a road: one joint under the middle of each row. a, b: the anchors it ends on, or null
  const truss = (rows, a, b, { depth = 1.5, m = 'wood', open = 0 } = {}) => {
    const keel = [], n = rows.length; for (let i = a ? 1 : 0; i < n - (b ? 1 : 0); i++) { const c = d.centre(rows[i]), k = P(c.x, c.y - depth, c.z); W(rows[i], k, m); keel[i] = d.near(k, 0.1); }
    for (let i = 0; i < n - 1; i++) if (keel[i] && keel[i + 1]) { put(m, keel[i], keel[i + 1]); W(rows[i], keel[i + 1], m); }
    if (a) { put(m, J(a + 'ul'), keel[1]); put(m, J(a + 'ur'), keel[1]); } if (b) { put(m, J(b + 'ul'), keel[n - 2]); put(m, J(b + 'ur'), keel[n - 2]); } return keel.filter(Boolean);
  };
  // From each of these anchors to the nearest few of these joints
  const tie = (ids, list, m, n = 1) => { for (const i of ids) for (const k of [...list].sort((p, q) => D(J(i), p) - D(J(i), q)).slice(0, n)) put(m, J(i), k); };
  const edges = (rows, side) => rows.filter(r => !d.row(r).fixed).map(side === 'l' ? left : right);
  // Road from one row on, panel by panel: each is so long and turns so much
  const along = (a, list, rise = 0) => { const rows = [a]; for (const [L, turn, up = rise] of list) { const c = d.centre(a), q = d.row(a), h = q.fixed ? d.joints.get(q.l).h.map(v => d.level.ends?.[a] || a === d.level.goal ? -v : v) : d.heading(a), t = turn / 2, e = [h[0] * Math.cos(t) - h[1] * Math.sin(t), h[1] * Math.cos(t) + h[0] * Math.sin(t)]; a = d.addRoad(d.planRoad(a, P(c.x + e[0] * L, 0, c.z + e[1] * L), up)); rows.push(a); } return rows; };
  const lay = (start, w) => { const c = k0.detour; if (!c || d.level.ways.indexOf(w) !== c.way) { const rows = along(start, (w.b ? w.steps.slice(0, -1) : w.steps).map(turned)); if (w.b) { d.addRoad(d.planRoad(rows.at(-1), d.centre(w.b), 0, w.b)); rows.push(w.b); } return rows; }
    const q = d.row(start), h = q.fixed ? J(q.l).h.map(v => d.level.ends?.[start] || start === d.level.goal ? -v : v) : d.heading(start), o = bow(d.centre(start), h, w, c); k0.spot = o.spot; return follow(d, start, o.line, w.b, d.level.lift); };
  const hub = (row, rise = 0) => { const h = d.addHub(d.planHub(row, rise)); return { h, low: J(h.low), rim: h.j.map(J), to: (x, z) => h.rows.slice(1).sort((i, j) => Math.hypot(d.centre(i).x - x, d.centre(i).z - z) - Math.hypot(d.centre(j).x - x, d.centre(j).z - z))[0] }; };
  // A steel truss from an island out over these rows, hung from its posts as well, and tied to the foot of a junction at the far end
  const frame = (rows, a, b, low, swap) => { let e = []; if (rows.length > 1) e = truss(rows, a, b, { m: 'steel' }); else { const c = d.centre(rows[0]), p = P(c.x, c.y - 1.5, c.z); W(rows[0], p, 'steel'); e = [d.near(p, 0.1)]; if (a) { put('steel', J(a + 'ul'), e[0]); put('steel', J(a + 'ur'), e[0]); } } if (low) put('steel', e.at(-1), low); if (a) for (const s of ['l', 'r']) for (const i of rows) if (!d.row(i).fixed) { const P0 = J(a + 'p' + s), [p, q] = [left(i), right(i)]; put('cable', P0, D(P0, p) < D(P0, q) ? p : q); } return e; };
  const k0 = { d, J, left, right, put, W, truss, tie, edges, along, lay, hub, frame, road: (...a) => sweep(d, ...a) }; return k0;
}
const turned = ([L, deg, up = 0]) => [L, deg * Math.PI / 180, up];
const four = k => [1, 2, 3, 4].map(n => k + n);
// Builds every road the map's own way (level.ways): a steel frame under each, hung from the posts at its ends, standing on the rocks beneath it, with a junction where one is asked for
// free: these roads hold on to their islands only by the edge of the road. hold: tie everything to the nearest rocks
function ways(k, { m = 'steel', hang = 'cable', far = 3, free, hold = true, depth = 1.5, skip = '' } = {}) {
  const d = k.d, out = {}, hubs = {}, side = { right: 1, far: 2, left: 3 }, loose = a => free === true || free?.includes(a);
  for (const w of d.level.ways) {
    const [h, s] = w.a.split('.'), start = s ? hubs[h].h.rows[side[s]] : w.a, rows = k.lay(start, w);
    const A = s || loose(w.a) ? null : w.a, B = w.b && !loose(w.a) ? w.b : null, n = rows.length;
    if (loose(w.a) && n > 3 && w.a !== 'A2' && free !== true) { const near = rows.slice(0, 2), kn = k.truss(near, null, null, { m, depth }), fa = rows.slice(2), kf = k.truss(fa, null, w.b, { m, depth }); out[w.a] = { rows, keel: [...kn, ...kf] }; if (s) k.put(m, kn[0], hubs[h].low); hangs(k, fa, w.b, hang, far); continue; }
    if (w.a === 'A2' && n === 2) { hubs[w.hub] = k.hub(rows.at(-1)); out.A2 = { rows, keel: [] }; continue; }
    const keel = n === 2 && A ? [] : k.truss(rows, A, B, { m, depth }); out[w.a] = { rows, keel }; if (s) k.put(m, keel[0], hubs[h].low); if (w.hub) { hubs[w.hub] = k.hub(rows.at(-1)); const q = hubs[w.hub]; if (keel.length) k.put(m, keel.at(-1), q.low); else for (const e of ['ul', 'ur']) k.put(m, k.J(w.a + e), q.low); }
    if (A) hangs(k, rows, A, hang, far); if (B) hangs(k, rows, B, hang, far);
  }
  const all = Object.values(out).flatMap(w => w.keel), lows = Object.values(hubs).map(h => h.low), rims = Object.values(hubs).flatMap(h => h.rim);
  const moves = c => d.level.drift?.some(q => q.ids.includes(c + 1)); if (hold) for (const c of 'abcdef') if (k.J(c + 1) && !moves(c) && !skip.includes(c) && !(d.level.id === 'w20' && c === 'd')) { const j = k.J(c + 1), at = lows.find(l => D(l, j) < 5.5); k.tie(four(c), at ? [at] : all, 'steel', at || free ? 1 : 3); if (at) k.tie(four(c), rims, 'steel', 3); } return { ...out, hubs };
}
// From the posts beside a road's end to the first few edges of it
function hangs(k, rows, a, m, far) { const list = rows[0] === a ? rows.slice(1) : rows.slice(0, -1).reverse(); for (const s of ['l', 'r']) { const p = k.J(a + 'p' + s); if (p) for (const i of list.slice(0, far)) if (!k.d.row(i).fixed) { const [x, y] = [k.left(i), k.right(i)]; k.put(m, p, D(p, x) < D(p, y) ? x : y); } } }
// A road that parts in the middle: a fixed piece from each island to between its two towers, and from there a leaf that hangs on winches
function drawbridge(k, deep, { near = 1 } = {}) {
  const d = k.d, w = d.level.ways[0], r = k.lay('R0', w), n = r.length - 1, mid = n / 2;
  const half = (rows, a, t) => {
    const at = i => d.centre(rows[i]), under = i => { const c = at(i), p = P(c.x, c.y - deep, c.z); k.W(rows[i], p, 'steel'); return d.near(p, 0.1); }, pick = (c, n) => [...four(c)].sort((x, y) => D(k.J(x), n) - D(k.J(y), n));
    const f = under(1); for (const e of ['ul', 'ur']) { k.put('steel', k.J(a + e), f); } k.W(rows[2], f, 'steel'); k.W(rows[1], f, 'steel');
    for (const c of ['l', 'r']) { const J0 = k.J(t + c + 1), side = i => { const [x, y] = [k.left(rows[i]), k.right(rows[i])]; return D(J0, x) < D(J0, y) ? x : y; }; for (const i of [1, 2]) for (const q of pick(t + c, side(i)).slice(0, 2)) k.put('cable', k.J(q), side(i)); for (const q of pick(t + c, side(mid - 1)).slice(0, near)) k.put('winch', k.J(q), side(mid - 1)); }
    const keel = []; for (let i = 3; i < mid; i++) keel.push(under(i)); k.W(rows[2], keel[0], 'steel'); keel.forEach((q, i) => { if (i) { k.put('steel', keel[i - 1], q); k.W(rows[i + 2], q, 'steel'); } }); k.W(rows[mid], keel.at(-1), 'steel');
  };
  half(r.slice(0, mid + 1), 'R0', 'p'); half(r.slice(mid).reverse(), 'R1', 'q'); const q0 = d.centre(r[mid]), h = d.heading(r[mid]), on = p => (p.x - q0.x) * h[0] + (p.z - q0.z) * h[1] > 0; d.split(d.row(r[mid]).l); for (const q of d.splits) { q.sides = {}; for (const b of d.touching(q.j)) { const o = b.al ? { x: (d.centre(b.a).x + d.centre(b.b).x) / 2, z: (d.centre(b.a).z + d.centre(b.b).z) / 2 } : d.joints.get(b.a === q.j ? b.b : b.a); q.sides[b.id] = on(o) ? 2 : 1; } }
}
// The strongest bridge of one material that stands on nothing but its two islands: a box of two deep trusses side by side, braced across, with a second layer under it if asked for.
// Used to check that wood alone does not cross the later maps
export function alone(id, { m = 'wood', depth = 3, layers = 1, hang } = {}) {
  const k = kit(WORLDS.find(l => l.id === id)), d = k.d, side = { right: 1, far: 2, left: 3 }, hubs = {};
  for (const w of d.level.ways) {
    const [h, s] = w.a.split('.'), rows = k.along(s ? hubs[h].h.rows[side[s]] : w.a, (w.b ? w.steps.slice(0, -1) : w.steps).map(turned)); if (w.b) { d.addRoad(d.planRoad(rows.at(-1), d.centre(w.b), 0, w.b)); rows.push(w.b); } if (w.hub) hubs[w.hub] = k.hub(rows.at(-1));
    const A = s ? null : w.a, n = rows.length, put = (a, b) => a && b && k.put(m, a, b); let up = rows.map(r => [k.left(r), k.right(r)]), foot = [A, w.b].map(a => a && [k.J(a + 'ul'), k.J(a + 'ur')]);
    for (let layer = 0; layer < layers; layer++) {
      const low = rows.map((r, i) => { if ((A && !i) || (w.b && i === n - 1)) return null; return up[i] && [0, 1].map(q => { const j = up[i][q], p = P(j.x, j.y - depth, j.z); put(j, p); return d.near(p, 0.1); }); });
      for (let i = 0; i < n; i++) { if (low[i]) { put(low[i][0], low[i][1]); put(up[i][0], low[i][1]); } if (i < n - 1 && low[i] && low[i + 1]) { put(low[i][0], low[i + 1][1]); for (const q of [0, 1]) { put(low[i][q], low[i + 1][q]); put(i < n / 2 ? low[i][q] : up[i]?.[q], i < n / 2 ? up[i + 1]?.[q] : low[i + 1][q]); put(i < n / 2 ? up[i]?.[q] : low[i][q], i < n / 2 ? low[i + 1][q] : up[i + 1]?.[q]); } } }
      for (const q of [0, 1]) { if (foot[0]) { put(foot[0][q], low[1]?.[q]); put(foot[0][q], up[1]?.[q]); } if (foot[1]) { put(foot[1][q], low[n - 2]?.[q]); put(foot[1][q], up[n - 2]?.[q]); } if (w.hub && low[n - 1]) put(low[n - 1][q], hubs[w.hub].low); if (s && low[0]) put(low[0][q], hubs[h].low); } up = low; foot = [null, null];
    }
    if (hang) for (const a of [A, w.b]) if (a) hangs(k, rows, a, hang, 3);
  } return d;
}
const BUILD = {
  w1(k) { const w = ways(k, { m: 'wood', hang: 'rope', hold: false }).R0; k.tie(four('m'), w.keel, 'wood', 2); },
  w2(k) { const w = ways(k, { m: 'wood', hang: 'rope', hold: false, far: 4, depth: 2 }); k.tie(four('a'), w.R0.keel, 'wood', 3); k.tie(four('c'), w.M1.keel, 'wood', 3); k.tie(four('t'), k.edges(w.M1.rows, 'r'), 'rope', 4); for (const s of ['l', 'r']) for (const i of [2, 3, 4, 5, 6, 7]) { const j = k.J(k.d.row(w.M1.rows[i])[s]); k.put('balloon', j, P(j.x, j.y + 3.5, j.z)); } for (const e of ['l', 'r']) k.put('wood', k.J('R1u' + e), k.J(k.d.row(w.M1.rows.at(-2))[e])); },
  w4(k) { const w = ways(k, { hold: false }).R0; for (const a of 'ab') k.tie(four(a), w.keel, 'steel', 2); },
  w7(k) { const w = ways(k, { hold: false, depth: 2 }).R0, e = [...k.edges(w.rows, 'l'), ...k.edges(w.rows, 'r')]; for (const c of 'cdef') k.tie(four(c), k.edges(w.rows, 'r'), 'cable', 4); for (const c of 'ab') k.tie(four(c), w.keel, 'steel', 3); },
  w12(k) { const w = ways(k, { far: 4 }); for (const c of 'cde') k.tie(four(c), k.edges(w[c === 'c' ? 'R0' : 'A.far'].rows, 'r'), 'cable', 3); },
  w8(k) { const w = ways(k, { far: 5, depth: 2.2 }); k.tie(four('t'), k.edges(w.A2.rows, 'r'), 'cable', 3); },
  w3(k) { const w = ways(k, { hang: 'rope', hold: false, depth: 2.3, far: 5 }).R0; k.tie(four('a'), [...k.edges(w.rows, 'l'), ...w.keel], 'steel', 3); k.tie(four('b'), [...k.edges(w.rows, 'r'), ...w.keel], 'steel', 3); },
  w9(k) { ways(k, { far: 4, hold: false, depth: 2 }); },
  w14(k) { ways(k); const j = k.J('R1pl'), t = P(j.x, j.y + 2.5, j.z); k.put('cable', j, t); k.put('balloon', k.d.near(t), P(j.x, j.y + 4, j.z)); },
  w15(k) { ways(k); }, w13(k) { ways(k, { depth: 1.5, far: 4 }); }, w16(k) { ways(k); for (let i = 0, s; i < 12 && (s = play(k.d.level, k.d)).first?.kind === 'beam'; i++) k.d.remove('beam', s.first.id); },      // without the pieces the cannonballs would hit
  w18(k) { ways(k); }, w11(k) { ways(k, { far: 2 }); },
  w17(k) { ways(k, { free: true, depth: 2.6 }); },
  w19(k) { const { rows } = ways(k, { far: 8, depth: 3 }).R0; for (const s of ['l', 'r']) for (const i of [7, 8, 9, 10, 11, 12, 13, 14]) { const j = k.J(k.d.row(rows[i])[s]); k.put('balloon', j, P(j.x, j.y + 3.5, j.z)); } },
  w6(k) { const w = ways(k, { hold: false }).R1; k.tie(four('a'), w.keel, 'damper', 2); k.tie(four('b'), w.keel, 'steel', 3); },
  w5(k) { drawbridge(k, 1); }, w10(k) { drawbridge(k, 1); },
  // In the last one a panel stays free between the stiff road from the junction and the part that hangs on the moving island
  w20(k) { const w = ways(k, { free: ['A.far', 'A2'] }); k.tie(four('d'), [...k.edges(w['B.far'].rows, 'r')], 'cable', 2); },
};
export const build = (id, detour) => { const k = kit(WORLDS.find(l => l.id === id)); k.detour = detour; BUILD[id](k); if (detour) detour.spot = k.spot; return k.d; };
const say = (n, d, s) => console.log(n, s.state, s.t.toFixed(1) + ' s', 'cost ' + d.cost, 'peak ' + (s.peak * 100).toFixed(0) + '%', s.why || '', s.first ? `${s.first.name} ${s.first.how} ${s.first.id}` : '', 'pieces ' + d.beams.length);
if (process.argv[1].endsWith('worlds.js') && process.argv[2] && !process.argv[1].includes('test')) {
  const [id, mode] = process.argv.slice(2), level = WORLDS.find(l => l.id === id); let d;
  if (BUILD[id] && mode !== 'prune') { const k = kit(level); BUILD[id](k); d = k.d; } else d = new Design(level, SOLUTIONS[id]);
  let s = play(level, d); say(id, d, s);
  if (mode && s.state === 'won' && !s.first) {
    const MOST = (+process.argv[5] || 55) * 1000, t0 = Date.now(), cap = +process.argv[4] || 0.85, good = q => { const r = play(level, q); return r.state === 'won' && !r.first && r.peak < cap; }, pairs = () => { const seen = new Set(), out = []; const load = new Map(s.pieces.map(p => [p.id, p])); for (const b of d.beams) { if (seen.has(b.id)) continue; out.push([b.id]); } return out.sort(([a], [b]) => cost(b) - cost(a)); }, cost = i => { const b = d.beams.find(b => b.id === i), l = D(d.joints.get(b.a), d.joints.get(b.b)); return MATERIALS[b.m].cost * (b.m === 'balloon' ? 1 : l); };
    // Take pieces out in batches first, then one at a time
    for (let size = Math.ceil(d.beams.length / (+process.argv[6] || 6)); size >= 1 && Date.now() - t0 < MOST; size = size > 1 ? Math.floor(size / 2) : 0) for (let list = pairs().flat(), i = 0; i < list.length && Date.now() - t0 < MOST; i += size) { const q = new Design(level, d.save()); for (const b of list.slice(i, i + size)) q.remove('beam', b); if (good(q)) d = q; }
    s = play(level, d); say(id + ' pruned', d, s);
    if (mode === 'try') process.exit();
    const file = new URL('../worlds/solutions.js', import.meta.url), now = (await import(file.href + '?' + Date.now())).SOLUTIONS; now[id] = d.save(); fs.writeFileSync(file, '// Written by tools/worlds.js: one bridge that works for each map.\nexport const SOLUTIONS = {\n' + Object.keys(now).sort().map(i => `  ${i}: ${JSON.stringify(now[i])},`).join('\n') + '\n};\n');
  }
}
