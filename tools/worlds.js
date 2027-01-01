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
  const hub = (row, rise = 0) => { const h = d.addHub(d.planHub(row, rise)); return { h, low: J(h.low), rim: h.j.map(J), to: (x, z) => h.rows.slice(1).sort((i, j) => Math.hypot(d.centre(i).x - x, d.centre(i).z - z) - Math.hypot(d.centre(j).x - x, d.centre(j).z - z))[0] }; };
  // A steel truss from an island out over these rows, hung from its posts as well, and tied to the foot of a junction at the far end
  const frame = (rows, a, b, low, swap) => { let e = []; if (rows.length > 1) e = truss(rows, a, b, { m: 'steel' }); else { const c = d.centre(rows[0]), p = P(c.x, c.y - 1.5, c.z); W(rows[0], p, 'steel'); e = [d.near(p, 0.1)]; if (a) { put('steel', J(a + 'ul'), e[0]); put('steel', J(a + 'ur'), e[0]); } } if (low) put('steel', e.at(-1), low); if (a) for (const s of ['l', 'r']) for (const i of rows) if (!d.row(i).fixed) { const P0 = J(a + 'p' + s), [p, q] = [left(i), right(i)]; put('cable', P0, D(P0, p) < D(P0, q) ? p : q); } return e; };
  return { d, J, left, right, put, W, truss, tie, edges, along, hub, frame, road: (...a) => sweep(d, ...a) };
}
const turned = ([L, deg, up = 0]) => [L, deg * Math.PI / 180, up];
const four = k => [1, 2, 3, 4].map(n => k + n);
// Builds every road the map's own way (level.ways): a steel frame under each, hung from the posts at its ends, standing on the rocks beneath it, with a junction where one is asked for
// free: these roads hold on to their islands only by the edge of the road. hold: tie everything to the nearest rocks
function ways(k, { m = 'steel', hang = 'cable', far = 3, free, hold = true } = {}) {
  const d = k.d, out = {}, hubs = {}, side = { right: 1, far: 2, left: 3 }, loose = a => free === true || free?.includes(a);
  for (const w of d.level.ways) {
    const [h, s] = w.a.split('.'), start = s ? hubs[h].h.rows[side[s]] : w.a, rows = k.along(start, (w.b ? w.steps.slice(0, -1) : w.steps).map(turned)); if (w.b) { d.addRoad(d.planRoad(rows.at(-1), d.centre(w.b), 0, w.b)); rows.push(w.b); }
    const A = s || loose(w.a) ? null : w.a, B = w.b && !loose(w.a) ? w.b : null, n = rows.length;
    if (loose(w.a) && n > 3 && w.a !== 'A2' && free !== true) { const near = rows.slice(0, 2), kn = k.truss(near, null, null, { m }), fa = rows.slice(2), kf = k.truss(fa, null, w.b, { m }); out[w.a] = { rows, keel: [...kn, ...kf] }; if (s) k.put(m, kn[0], hubs[h].low); hangs(k, fa, w.b, hang, far); continue; }
    if (w.a === 'A2' && n === 2) { hubs[w.hub] = k.hub(rows.at(-1)); out.A2 = { rows, keel: [] }; continue; }
    const keel = n === 2 && A ? [] : k.truss(rows, A, B, { m }); out[w.a] = { rows, keel }; if (s) k.put(m, keel[0], hubs[h].low); if (w.hub) { hubs[w.hub] = k.hub(rows.at(-1)); const q = hubs[w.hub]; if (keel.length) k.put(m, keel.at(-1), q.low); else for (const e of ['ul', 'ur']) k.put(m, k.J(w.a + e), q.low); }
    if (A) hangs(k, rows, A, hang, far); if (B) hangs(k, rows, B, hang, far);
  }
  const all = Object.values(out).flatMap(w => w.keel), lows = Object.values(hubs).map(h => h.low), rims = Object.values(hubs).flatMap(h => h.rim);
  if (hold) for (const c of 'abcdef') if (k.J(c + 1) && !(d.level.id === 'w20' && c === 'd')) { const j = k.J(c + 1), at = lows.find(l => D(l, j) < 5.5); k.tie(four(c), at ? [at] : all, 'steel', at || free ? 1 : 3); if (at) k.tie(four(c), rims, 'steel', 3); } return { ...out, hubs };
}
// From the posts beside a road's end to the first few edges of it
function hangs(k, rows, a, m, far) { const list = rows[0] === a ? rows.slice(1) : rows.slice(0, -1).reverse(); for (const s of ['l', 'r']) { const p = k.J(a + 'p' + s); if (p) for (const i of list.slice(0, far)) if (!k.d.row(i).fixed) { const [x, y] = [k.left(i), k.right(i)]; k.put(m, p, D(p, x) < D(p, y) ? x : y); } } }
// A road that parts in the middle, each half on winches
function drawbridge(k, deep) {
  const d = k.d, w = d.level.ways[0], r = k.along('R0', w.steps.slice(0, -1).map(turned)); d.addRoad(d.planRoad(r.at(-1), d.centre('R1'), 0, 'R1')); r.push('R1');
  const half = (rows, a) => { const keel = rows.slice(1, 3).map(i => { const c = d.centre(i), p = P(c.x, c.y - deep, c.z); k.W(i, p, 'steel'); return d.near(p, 0.1); }); k.W(rows[0], keel[0], 'steel'); k.put('steel', keel[0], keel[1]); k.W(rows[1], keel[1], 'steel'); k.W(rows[3], keel[1], 'steel'); hangs(k, rows.slice(1), a, 'winch', 0); for (const s of ['l', 'r']) { const i = 2; const p = k.J(a + 'p' + s), x = k.left(rows[i]), y = k.right(rows[i]); k.put('winch', p, D(p, x) < D(p, y) ? x : y); } };
  half(r.slice(0, 4), 'R0'); half(r.slice(3).reverse(), 'R1'); const q0 = d.centre(r[3]), h = d.heading(r[3]), on = p => (p.x - q0.x) * h[0] + (p.z - q0.z) * h[1] > 0; d.split(d.row(r[3]).l); for (const q of d.splits) { q.sides = {}; for (const b of d.touching(q.j)) { const o = b.al ? { x: (d.centre(b.a).x + d.centre(b.b).x) / 2, z: (d.centre(b.a).z + d.centre(b.b).z) / 2 } : d.joints.get(b.a === q.j ? b.b : b.a); q.sides[b.id] = on(o) ? 2 : 1; } }
}
const BUILD = {
  w3(k) { const w = ways(k, { m: 'wood', hang: 'rope', hold: false }).R0; k.tie(four('a'), [...k.edges(w.rows, 'r'), ...w.keel], 'steel', 2); k.tie(four('b'), [...k.edges(w.rows, 'l'), ...k.edges(w.rows, 'r'), ...w.keel], 'steel', 2); },
  w9(k) { ways(k, { m: 'wood', hang: 'cable', far: 4, hold: false }); },
  w14(k) { ways(k); const j = k.J('R1pl'), t = P(j.x, j.y + 2.5, j.z); k.put('cable', j, t); k.put('balloon', k.d.near(t), P(j.x, j.y + 4, j.z)); },
  w15(k) { ways(k); }, w13(k) { ways(k); }, w16(k) { ways(k); for (let i = 0, s; i < 12 && (s = play(k.d.level, k.d)).first?.kind === 'beam'; i++) k.d.remove('beam', s.first.id); },      // without the pieces the cannonballs would hit
  w18(k) { ways(k); }, w11(k) { ways(k, { far: 2 }); },
  w17(k) { ways(k, { free: true }); },
  w19(k) { const { rows } = ways(k, { far: 4, hold: false }).R0; for (const s of ['l', 'r']) for (const i of [5, 6, 7, 8, 9]) { const j = k.J(k.d.row(rows[i])[s]); k.put('balloon', j, P(j.x, j.y + 3.5, j.z)); } },
  w6(k) { const w = ways(k, { hold: false }).R1; k.tie(four('a'), w.keel, 'damper', 2); k.tie(four('b'), w.keel, 'steel', 3); },
  w5(k) { drawbridge(k, 1); }, w10(k) { drawbridge(k, 1); },
  // In the last one a panel stays free between the stiff road from the junction and the part that hangs on the moving island
  w20(k) { const w = ways(k, { free: ['A.far', 'A2'] }); k.tie(four('d'), [...k.edges(w['B.far'].rows, 'r')], 'cable', 2); },
  w4(k) { const r = k.road('R0', 'R1', 9, Math.PI / 3), q = k.truss(r, 'R0', 'R1'); for (const a of ['a', 'b']) { k.tie(four(a), q, 'steel', 2); k.tie(four(a), [...k.edges(r, 'l'), ...k.edges(r, 'r')], 'cable', 2); } for (const s of ['l', 'r']) { for (const i of [1, 2, 3]) k.put('rope', k.J('R0p' + s), k.J(k.d.row(r[i])[s])); for (const i of [6, 7, 8]) k.put('rope', k.J('R1p' + s), k.J(k.d.row(r[i])[s])); } },
  w12(k) {
    const d = k.d, r = k.along('R0', [0.25, 0.5, 0.25, 0.5, 0.5, 0.5].map(u => [2, Math.PI / 12, u])), at = r.at(-1), hub = d.addHub(d.planHub(at)), side = hub.rows.slice(1).sort((i, j) => d.centre(j).x - d.centre(i).x)[0], far = hub.rows.slice(1).sort((i, j) => d.centre(j).z - d.centre(i).z)[0];
    const out = k.road(side, 'R1', 2), up = k.road(far, 'R2', 6, Math.PI / 2), keel = k.truss(r, 'R0', null, { m: 'steel' }), keel2 = k.truss(up, null, 'R2', { m: 'steel' }), rim = hub.j.map(i => d.joints.get(i)), low = d.joints.get(hub.low);
    k.tie([1, 2, 3, 4].map(n => 'a' + n), keel, 'steel', 2); k.tie([1, 2, 3, 4].map(n => 'b' + n), [low, ...rim], 'steel', 3); k.tie([1, 2, 3, 4].map(n => 'f' + n), keel2, 'steel', 2); k.tie([1, 2, 3, 4].map(n => 'c' + n), [...k.edges(r, 'l'), ...k.edges(r, 'r')], 'cable', 2); k.tie([1, 2, 3, 4].map(n => 'd' + n), rim, 'cable', 3); k.tie([1, 2, 3, 4].map(n => 'e' + n), [...k.edges(up, 'l'), ...k.edges(up, 'r')], 'cable', 3); k.tie(['R1ul', 'R1ur'], [low, ...k.edges(out, 'l'), ...k.edges(out, 'r')], 'steel', 2); for (const s of ['l', 'r']) { k.put('cable', k.J('R1p' + s), k.J(d.row(out[1])[s])); for (const i of [4, 5]) k.put('cable', k.J('R2p' + s), k.J(d.row(up[i])[s])); for (const i of [1, 2, 3]) k.put('cable', k.J('R0p' + s), k.J(d.row(r[i])[s])); }
  },
  w7(k) { const n = 18, r = k.road('R0', 'R1', n, Math.PI * 1.5), q = k.truss(r, 'R0', 'R1'), L = k.edges(r, 'l'), R = k.edges(r, 'r'); for (const c of 'cdef') k.tie(four(c), R, 'cable', 3); k.tie([...four('a'), ...four('b')], [...q, ...L], 'steel', 2); for (let i = 2; i < n - 1; i += 2) { const j = k.left(r[i]); k.put('balloon', j, P(j.x, j.y + 3, j.z)); } for (const s of ['l', 'r']) { for (const i of [1, 2]) k.put('rope', k.J('R0p' + s), k.J(k.d.row(r[i])[s])); for (const i of [n - 2, n - 1]) k.put('rope', k.J('R1p' + s), k.J(k.d.row(r[i])[s])); } },
  w8(k) {
    const all = []; for (const [a, b, n, t] of [['R0', 'A1', 7, 0], ['A2', 'B1', 9, Math.PI / 2], ['B2', 'R1', 9, -Math.PI / 2]]) { const r = k.road(a, b, n, t), q = k.truss(r, a, b, { m: 'steel' }); all.push([r, q]); for (const s of ['l', 'r']) { for (const i of [1, 2, 3]) k.put('cable', k.J(a + 'p' + s), k.J(k.d.row(r[i])[s])); for (const i of [n - 3, n - 2, n - 1]) k.put('cable', k.J(b + 'p' + s), k.J(k.d.row(r[i])[s])); } }
    k.tie(four('a'), all[0][1], 'steel', 2); k.tie(four('t'), [...k.edges(all[1][0], 'l'), ...k.edges(all[1][0], 'r')], 'cable', 3); k.tie(four('c'), all[2][1], 'steel', 2); for (const [r] of all.slice(1)) for (const i of [3, 4, 5]) { const j = k.left(r[i]); k.put('balloon', j, P(j.x, j.y + 3, j.z)); }
  },
};
export const build = id => { const k = kit(WORLDS.find(l => l.id === id)); BUILD[id](k); return k.d; };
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
