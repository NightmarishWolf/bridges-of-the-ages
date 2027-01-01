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
  const along = (a, list, rise = 0) => { const rows = [a]; for (const [L, turn, up = rise] of list) { const c = d.centre(a), q = d.row(a), h = q.fixed ? d.joints.get(q.l).h : d.heading(a), t = turn / 2, e = [h[0] * Math.cos(t) - h[1] * Math.sin(t), h[1] * Math.cos(t) + h[0] * Math.sin(t)]; a = d.addRoad(d.planRoad(a, P(c.x + e[0] * L, 0, c.z + e[1] * L), up)); rows.push(a); } return rows; };
  const hub = (row, rise = 0) => { const h = d.addHub(d.planHub(row, rise)); return { h, low: J(h.low), rim: h.j.map(J), to: (x, z) => h.rows.slice(1).sort((i, j) => Math.hypot(d.centre(i).x - x, d.centre(i).z - z) - Math.hypot(d.centre(j).x - x, d.centre(j).z - z))[0] }; };
  // A steel truss from an island out over these rows, hung from its posts as well, and tied to the foot of a junction at the far end
  const frame = (rows, a, b, low, swap) => { let e = []; if (rows.length > 1) e = truss(rows, a, b, { m: 'steel' }); else { const c = d.centre(rows[0]), p = P(c.x, c.y - 1.5, c.z); W(rows[0], p, 'steel'); e = [d.near(p, 0.1)]; if (a) { put('steel', J(a + 'ul'), e[0]); put('steel', J(a + 'ur'), e[0]); } } if (low) put('steel', e.at(-1), low); if (a) for (const s of ['l', 'r']) for (const i of rows) if (!d.row(i).fixed) { const P0 = J(a + 'p' + s), [p, q] = [left(i), right(i)]; put('cable', P0, D(P0, p) < D(P0, q) ? p : q); } return e; };
  return { d, J, left, right, put, W, truss, tie, edges, along, hub, frame, road: (...a) => sweep(d, ...a) };
}
const four = k => [1, 2, 3, 4].map(n => k + n);
const BUILD = {
  w3(k) { const r = k.road('R0', 'R1', 9), q = k.truss(r, 'R0', 'R1'); k.tie(four('a'), [...k.edges(r, 'l'), ...q], 'steel', 2); k.tie(four('b'), [...k.edges(r, 'r'), ...q], 'steel', 2); for (const s of ['l', 'r']) { for (const i of [1, 2, 3]) k.put('rope', k.J('R0p' + s), k.J(k.d.row(r[i])[s])); for (const i of [6, 7, 8]) k.put('rope', k.J('R1p' + s), k.J(k.d.row(r[i])[s])); } },
  w4(k) { const r = k.road('R0', 'R1', 9, Math.PI / 3), q = k.truss(r, 'R0', 'R1'); for (const a of ['a', 'b']) { k.tie(four(a), q, 'steel', 2); k.tie(four(a), [...k.edges(r, 'l'), ...k.edges(r, 'r')], 'cable', 2); } for (const s of ['l', 'r']) { for (const i of [1, 2, 3]) k.put('rope', k.J('R0p' + s), k.J(k.d.row(r[i])[s])); for (const i of [6, 7, 8]) k.put('rope', k.J('R1p' + s), k.J(k.d.row(r[i])[s])); } },
  w9(k) { const r = k.road('R0', 'R1', 10, 0.5); k.truss(r, 'R0', 'R1'); for (const s of ['l', 'r']) { for (const i of [1, 2, 3, 4]) k.put('cable', k.J('R0p' + s), k.J(k.d.row(r[i])[s])); for (const i of [6, 7, 8, 9]) k.put('cable', k.J('R1p' + s), k.J(k.d.row(r[i])[s])); } },
  w10(k) {
    const r = k.road('R0', 'R1', 6), d = k.d, half = (rows, a) => { const keel = rows.slice(1, 3).map(i => { const c = d.centre(i), p = P(c.x, c.y - 1, c.z); k.W(i, p, 'steel'); return d.near(p, 0.1); }); k.W(rows[0], keel[0], 'steel'); k.put('steel', keel[0], keel[1]); k.W(rows[1], keel[1], 'steel'); k.W(rows[3], keel[1], 'steel'); for (const s of ['l', 'r']) for (const i of [2, 3]) k.put('winch', k.J(a + 'p' + s), k.J(d.row(rows[i])[s])); };
    half(r.slice(0, 4), 'R0'); half(r.slice(3).reverse(), 'R1'); d.split(d.row(r[3]).l); const mid = d.joints.get(d.row(r[3]).l).x; for (const q of d.splits) { q.sides = {}; for (const b of d.touching(q.j)) { const o = b.al ? (d.centre(b.a).x + d.centre(b.b).x) / 2 : d.joints.get(b.a === q.j ? b.b : b.a).x; q.sides[b.id] = o > mid ? 2 : 1; } }
  },
  w11(k) {
    const d = k.d, pad = d.addRoad(d.planRoad('R1', P(26, 0, 8), 0)), hub = d.addHub(d.planHub(pad)); k.W(pad, d.joints.get(hub.low), 'steel'); for (const s of ['l', 'r']) k.put('steel', k.J('R1u' + s), k.J(d.row(pad)[s])); const legs = [['R0', 1, 'a', 'c', 0], ['S0', -1, 'b', 'd', 16]].map(([a, s, p, q, z]) => { const r = k.along(a, [[3, 0], [3, 0], [3, 0], [3, 0], [3, 0], [3, 0]]); const end = hub.rows.slice(1).sort((i, j) => Math.abs(d.centre(i).z - z) - Math.abs(d.centre(j).z - z))[0]; const more = k.road(r.at(-1), end, 3, s * Math.PI / 2); return [[...r, ...more.slice(1)], a, p, q]; });
    for (const [r, a, p, q] of legs) { const keel = k.truss(r, a, null, { m: 'steel' }); k.tie([1, 2, 3, 4].map(n => p + n), keel, 'steel', 2); k.tie([1, 2, 3, 4].map(n => q + n), keel, 'steel', 2); for (const s of ['l', 'r']) for (const i of [1, 2]) k.put('cable', k.J(a + 'p' + s), k.J(d.row(r[i])[s])); }
    k.tie(['e1', 'e2', 'e3', 'e4'], [d.joints.get(hub.low), ...hub.j.map(i => d.joints.get(i))], 'steel', 3); k.tie(['R1pl', 'R1pr'], hub.j.map(i => d.joints.get(i)), 'cable', 1);
  },
  w12(k) {
    const d = k.d, r = k.along('R0', [0.25, 0.5, 0.25, 0.5, 0.5, 0.5].map(u => [2, Math.PI / 12, u])), at = r.at(-1), hub = d.addHub(d.planHub(at)), side = hub.rows.slice(1).sort((i, j) => d.centre(j).x - d.centre(i).x)[0], far = hub.rows.slice(1).sort((i, j) => d.centre(j).z - d.centre(i).z)[0];
    const out = k.road(side, 'R1', 2), up = k.road(far, 'R2', 6, Math.PI / 2), keel = k.truss(r, 'R0', null, { m: 'steel' }), keel2 = k.truss(up, null, 'R2', { m: 'steel' }), rim = hub.j.map(i => d.joints.get(i)), low = d.joints.get(hub.low);
    k.tie([1, 2, 3, 4].map(n => 'a' + n), keel, 'steel', 2); k.tie([1, 2, 3, 4].map(n => 'b' + n), [low, ...rim], 'steel', 3); k.tie([1, 2, 3, 4].map(n => 'f' + n), keel2, 'steel', 2); k.tie([1, 2, 3, 4].map(n => 'c' + n), [...k.edges(r, 'l'), ...k.edges(r, 'r')], 'cable', 2); k.tie([1, 2, 3, 4].map(n => 'd' + n), rim, 'cable', 3); k.tie([1, 2, 3, 4].map(n => 'e' + n), [...k.edges(up, 'l'), ...k.edges(up, 'r')], 'cable', 3); k.tie(['R1ul', 'R1ur'], [low, ...k.edges(out, 'l'), ...k.edges(out, 'r')], 'steel', 2); for (const s of ['l', 'r']) { k.put('cable', k.J('R1p' + s), k.J(d.row(out[1])[s])); for (const i of [4, 5]) k.put('cable', k.J('R2p' + s), k.J(d.row(up[i])[s])); for (const i of [1, 2, 3]) k.put('cable', k.J('R0p' + s), k.J(d.row(r[i])[s])); }
  },
  w13(k) {
    const d = k.d, r = k.along('R0', [[2.5, 0], [2.5, 0], [2.5, 0], [2.5, 0]]), hub = d.addHub(d.planHub(r.at(-1))), rim = hub.j.map(i => d.joints.get(i)), low = d.joints.get(hub.low), by = (x, z) => hub.rows.slice(1).sort((i, j) => Math.hypot(d.centre(i).x - x, d.centre(i).z - z) - Math.hypot(d.centre(j).x - x, d.centre(j).z - z))[0];
    const keel = k.truss(r, 'R0', null, { m: 'steel' }); k.put('steel', keel.at(-1), low); k.tie(four('a'), [...keel, low], 'steel', 3); k.tie(four('a'), rim, 'steel', 2);
    for (const [a, x, z] of [['R1', 13, -13], ['R2', 26, 0], ['R3', 13, 13]]) { const q = k.road(by(x, z), a, 4), e = k.truss(q, null, a, { m: 'steel' }); k.put('steel', e[0], low); for (const s of ['l', 'r']) { for (const i of q.slice(0, -1)) k.put('cable', k.J(a + 'p' + s), k.J(d.row(i)[s])); } k.tie([a + 'pl', a + 'pr'], rim, 'cable', 1); }
    for (const s of ['l', 'r']) for (const i of [1, 2, 3, 4]) k.put('cable', k.J('R0p' + s), k.J(d.row(r[i])[s]));
  },
  w14(k) { const r = k.road('R0', 'R1', 10, 0.8), q = k.truss(r, 'R0', 'R1', { m: 'steel' }); k.tie(four('a'), q, 'steel', 3); for (const s of ['l', 'r']) { for (const i of [1, 2, 3]) k.put('cable', k.J('R0p' + s), k.J(k.d.row(r[i])[s])); for (const i of [7, 8, 9]) k.put('cable', k.J('R1p' + s), k.J(k.d.row(r[i])[s])); } const j = k.J('R1pl'), t = P(j.x, j.y + 2.5, j.z); k.put('cable', j, t); k.put('balloon', k.d.near(t), P(j.x, j.y + 4, j.z)); },
  w15(k) { const r = k.road('R0', 'R1', 11), q = k.truss(r, 'R0', 'R1', { m: 'steel' }); k.tie(four('a'), q, 'steel', 3); k.tie(four('b'), q, 'steel', 3); for (const s of ['l', 'r']) { for (const i of [1, 2, 3]) k.put('cable', k.J('R0p' + s), k.J(k.d.row(r[i])[s])); for (const i of [8, 9, 10]) k.put('cable', k.J('R1p' + s), k.J(k.d.row(r[i])[s])); } },
  w16(k) {
    const d = k.d, r = k.along('R0', [[2.5, 0], [2.5, 0], [2.5, 0], [2.5, 0]]), hub = d.addHub(d.planHub(r.at(-1))), rim = hub.j.map(i => d.joints.get(i)), low = d.joints.get(hub.low), by = (x, z) => hub.rows.slice(1).sort((i, j) => Math.hypot(d.centre(i).x - x, d.centre(i).z - z) - Math.hypot(d.centre(j).x - x, d.centre(j).z - z))[0];
    const keel = k.truss(r, 'R0', null, { m: 'steel' }), out = k.road(by(27, 0), 'R1', 4), e = k.truss(out, null, 'R1', { m: 'steel' }), b = k.road('S0', by(13, -13), 4), f = k.truss(b, 'S0', null, { m: 'steel' }); for (const q of [keel.at(-1), e[0], f.at(-1)]) k.put('steel', q, low);
    k.tie(four('a'), keel, 'steel', 3); k.tie(four('e'), [low], 'steel', 1); k.tie(four('e'), rim, 'steel', 3); k.tie(four('b'), e, 'steel', 3); for (const [a, q] of [['R0', r.slice(1)], ['S0', b.slice(1, -1)], ['R1', out.slice(0, -1)]]) for (const s of ['l', 'r']) for (const i of q) k.put('cable', k.J(a + 'p' + s), k.J(d.row(i)[s]));
  },
  w17(k) { for (const [a, b] of [['R0', 'A1'], ['A2', 'B1'], ['B2', 'R1']]) k.truss(k.road(a, b, 4), null, null, { m: 'steel' }); },
  w18(k) {
    const d = k.d, r = k.along('R0', [[2.67, 0], [2.5, 0], [3, 0]]), A = k.hub(r.at(-1)), far = A.to(30, 0), m = k.along(far, [[2.5, 0], [2.5, 0]]), B = k.hub(m.at(-1)); k.frame(r, 'R0', null, A.low); const e = k.truss(m, null, null, { m: 'steel' }); k.put('steel', e[0], A.low); k.put('steel', e.at(-1), B.low);
    for (const [a, H, x, z, n, out] of [['S0', A, 11, -13, 4, 0], ['U0', A, 11, 13, 4, 0], ['R1', B, 33, 0, 3, 1], ['R2', B, 22, -13, 4, 1], ['R3', B, 22, 13, 4, 1]]) { const q = k.road(H.to(x, z), a, n); k.frame(q.reverse(), a, null, H.low, !out); }
    for (const [H, q] of [[A, 'a'], [B, 'b']]) { k.tie(four(q), [H.low], 'steel', 1); k.tie(four(q), H.rim, 'steel', 3); }
  },
  w19(k) { const r = k.road('R0', 'R1', 14), q = k.truss(r, 'R0', 'R1', { m: 'steel' }); for (const s of ['l', 'r']) { for (const i of [1, 2, 3, 4]) k.put('cable', k.J('R0p' + s), k.J(k.d.row(r[i])[s])); for (const i of [10, 11, 12, 13]) k.put('cable', k.J('R1p' + s), k.J(k.d.row(r[i])[s])); for (const i of [5, 6, 7, 8, 9]) { const j = k.J(k.d.row(r[i])[s]); k.put('balloon', j, P(j.x, j.y + 3.5, j.z)); } } },
  w20(k) {
    const d = k.d, r = k.along('R0', [[2.5, 0], [2.5, 0], [3, 0]]), A = k.hub(r.at(-1)), m = k.road(A.to(25, 0), 'A1', 4), n = k.along('A2', [[3, 0]]), B = k.hub(n.at(-1)), up = k.road(B.to(50, 0), 'R1', 7, Math.PI / 2), out = k.road(B.to(39, -13), 'R2', 4), side = k.road(A.to(11, -13), 'S0', 4);
    k.frame(r, 'R0', null, A.low); k.frame(side.reverse(), 'S0', null, A.low, true); k.frame(out.reverse(), 'R2', null, B.low); // Two stiff halves and a free panel between them, because the middle island moves
    const foot = [14, 17].map((x, i) => { const p = P(x, -1.5, 0); k.W(m[i], p, 'steel'); return d.near(p, 0.1); }); k.put('steel', A.low, foot[0]); k.put('steel', foot[0], foot[1]); k.W(m[0], foot[1], 'steel'); k.W(m[1], foot[0], 'steel'); k.frame(m.slice(2).reverse(), 'A1', null); k.tie(four('e'), [foot[1]], 'steel', 1);
    const q = k.truss(up, null, 'R1', { m: 'steel' }); k.put('steel', q[0], B.low); k.tie(four('c'), q, 'steel', 3); k.tie(four('c'), [...k.edges(up, 'l'), ...k.edges(up, 'r')], 'steel', 2); const near = s => Math.hypot(k.J(d.row(up[3])[s]).x - 42, k.J(d.row(up[3])[s]).z - 9); k.tie(four('d'), k.edges(up, near('l') < near('r') ? 'l' : 'r'), 'cable', 2); for (const s of ['l', 'r']) for (const i of [5, 6]) k.put('cable', k.J('R1p' + s), k.J(d.row(up[i])[s]));
    for (const [H, z] of [[A, 'a'], [B, 'b']]) { k.tie(four(z), [H.low], 'steel', 1); k.tie(four(z), H.rim, 'steel', 3); }
  },
  w5(k) {
    const r = k.road('R0', 'R1', 6), d = k.d, half = (rows, a) => { const keel = rows.slice(1).map(i => { const c = d.centre(i), p = P(c.x, c.y - 1, c.z); return [i, p]; }).slice(0, -1).map(([i, p]) => { k.W(i, p, 'steel'); return d.near(p, 0.1); }); k.W(rows[0], keel[0], 'steel'); k.put('steel', keel[0], keel[1]); k.W(rows[1], keel[1], 'steel'); k.W(rows[3], keel[1], 'steel'); k.W(rows[0], keel[0]); for (const s of ['l', 'r']) { k.put('winch', k.J(a + 'p' + s), k.J(d.row(rows[3])[s])); k.put('winch', k.J(a + 'p' + s), k.J(d.row(rows[2])[s])); } };
    half(r.slice(0, 4), 'R0'); half(r.slice(3).reverse(), 'R1'); d.split(d.row(r[3]).l); const mid = d.joints.get(d.row(r[3]).l).x; for (const q of d.splits) { q.sides = {}; for (const b of d.touching(q.j)) { const o = b.al ? (d.centre(b.a).x + d.centre(b.b).x) / 2 : d.joints.get(b.a === q.j ? b.b : b.a).x; q.sides[b.id] = o > mid ? 2 : 1; } }
  },
  w6(k) { const d = k.d; let r = 'R1'; const rows = ['R1']; for (let i = 0; i < 5; i++) { const c = d.centre(r); r = d.addRoad(d.planRoad(r, P(c.x - 2.5, 0, 0), [0, 0.15, 0.4, 0.65, 0.7][i])); rows.push(r); } const q = k.truss(rows, 'R1', null, { depth: 1.5, m: 'steel' }); k.tie(four('a'), q, 'damper', 2); for (const s of ['l', 'r']) for (const i of [1, 2, 3, 4, 5]) k.put('cable', k.J('R1p' + s), k.J(d.row(rows[i])[s])); },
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
