// The maps of Bridges: Worlds. Everything is in metres: x and z lie flat, y is up, and a heading [x, z] is the way the road runs.
// Rows are road edges: l and r are the joints left and right when you drive the way the row points.
import { GEARS } from './gears.js';
export const WIDE = 1.6;
const S = Math.SQRT1_2, at = ([x, y, z], [u, w], a, b, up = 0) => [x + u * a - w * b, y + up, z + w * a + u * b];      // a metres along the heading, b metres to its right

// Where a road leaves or reaches an island: its edge, two anchors below it, and with posts two more on stone posts beside it
function bank(row, p, h, { posts = 0, inland = -1 } = {}) {
  const pair = (k, a, up, w) => [[k + 'l', -w, k + 'r'], [k + 'r', w, k + 'l']].map(([id, b, mate]) => { const [x, y, z] = at(p, h, a, b, up); return { id: row + id, x, y, z, mate: row + mate, h, fixed: true, ...(k === 'p' ? { post: p[1] } : {}) }; });
  return { row: { id: row, l: row + 'l', r: row + 'r', fixed: true }, joints: [...pair('', 0, 0, WIDE), ...pair('u', 0, -2, WIDE), ...(posts ? pair('p', inland * 0.6, posts, 2.3) : [])] };
}
// Four anchors on top of a rock
const four = (k, p, h, a, b) => [[1, -a, -b], [2, -a, b], [3, a, -b], [4, a, b]].map(([n, u, v]) => { const [x, y, z] = at(p, h, u, v); return { id: k + n, x, y, z, mate: k + [2, 1, 4, 3][n - 1], h, fixed: true }; });

const make = m => {
  // The boiler stands beside the first road, on the side away from the hidden broom. Steam pipes start there
  const s0 = m.starts?.[0] || { p: m.banks[0].joints[0], row: m.start }, edge = m.banks.find(b => b.row.id === s0.row).joints, mid = ['x', 'y', 'z'].map(k => (edge[0][k] + edge[1][k]) / 2), h0 = edge[0].h, side = [1, -1].map(q => at(mid, h0, -1.3, q * 3.5, 0.5)).sort((a, b) => m.broom ? Math.hypot(b[0] - m.broom[0][0], b[2] - m.broom[0][2]) - Math.hypot(a[0] - m.broom[0][0], a[2] - m.broom[0][2]) : 0)[0]; m = { ...m, boiler: { c: side, h: h0 }, rocks: [...m.rocks, { id: 'boiler', x: side[0], y: side[1], z: side[2], h: h0, fixed: true }] };
  const flat = m.islands.filter(i => i.drift === undefined), quad = ({ c, h, la, lw }) => [[-la, -lw], [-la, lw], [la, -lw], [la, lw]].map(([a, b]) => at(c, h, a, b));
  return { ...m, joints: [...m.banks.flatMap(b => b.joints), ...m.rocks], rows: m.banks.map(b => b.row), ground: [...flat.map(quad), ...(m.ramps || [])], solid: m.islands.map(i => ({ c: i.c, h: i.h, la: i.la, lw: i.lw, low: i.c[1] - (i.wall || 4) })) };
};

// ----- helpers for the maps below -----
// Where an arc ends that starts at p along h, turns this far to the right (radians) and is this long
const arc = (p, h, turn, L, up) => { const a = turn / 2, c = turn ? L * Math.sin(a) / a : L, d = spin(h, a); return { p: [p[0] + d[0] * c, p[1] + up, p[2] + d[1] * c], h: spin(h, turn) }; };
const spin = ([u, w], a) => [u * Math.cos(a) - w * Math.sin(a), w * Math.cos(a) + u * Math.sin(a)];
const rngOf = s => () => ((s = Math.imul(s ^ s >>> 15, 2246822519) + 1013904223 | 0) >>> 8) / 16777216;
// An island that starts or ends at a road edge: behind: 1 if the road leaves from it, -1 if the road comes in
const isle = (p, h, la, lw, side, seed, more) => ({ c: at(p, h, -side * la, 0), h, la, lw, cut: side, deep: la * 0.55 + 3.5, seed, ...more });
const stone = (c, h, seed, more) => ({ c, h, la: 1.5, lw: 1.5, deep: 3, seed, wall: 0.8, ...more }), spire = (c, seed, wall = 7, la = 1.35) => ({ c, h: [1, 0], la, lw: la, deep: 7, seed, wall, spire: true });
// Fills in what every map needs: trees beside the road, a flag, scenery around it, the light, camera views, and the hidden broom
function dress(m, { seed, dz = 0 }) {
  const R = rngOf(seed), big = m.islands.filter(i => i.la > 3 && i.drift === undefined), trees = []; for (const i of big) { const n = Math.round(i.la * 0.7); for (let k = 0; k < n; k++) { const side = k % 2 ? 1 : -1; trees.push([...at(i.c, i.h, (k + 0.5) / n * i.la * 1.7 - i.la * 0.85, side * (i.lw - 1.1 - R() * 0.7)), 0.8 + R() * 0.5]); } }
  const row = id => m.banks.find(b => b.row.id === id).joints.slice(0, 2), mid = id => { const [a, b] = row(id); return [(a.x + b.x) / 2, a.y, (a.z + b.z) / 2]; }, goal = mid(m.goal), gh = row(m.goal)[0].h;
  const xs = m.islands.flatMap(i => [i.c[0] - i.la, i.c[0] + i.la]), zs = m.islands.flatMap(i => [i.c[2] - i.la, i.c[2] + i.la]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2, size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) / 2;
  const names = m.spans.length > 1 ? ['First gap', 'Second gap', 'Third gap', 'Fourth gap'] : ['The gap'], views = m.spans.map(([a, b], i) => { const p = mid(a), q = mid(b), u = q[0] - p[0], w = q[2] - p[2], L = Math.hypot(u, w); return { name: names[i], az: Math.atan2(-w / L, u / L) - 0.35 + dz, el: 0.6, d: L * 0.95 + 11, x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2 - 0.5, z: (p[2] + q[2]) / 2 }; });
  views.push({ name: 'Whole map', az: views[0].az + 0.25, el: 0.75, d: size * 2.3 + 6, x: cx, y: goal[1] / 2, z: cz }); const far = Array.from({ length: 8 }, (_, i) => { const a = i / 8 * 6.28 + R() * 0.5, d = size + 12 + R() * 12, r = 2.4 + R() * 2.6; return [cx + Math.cos(a) * d, -10 + R() * 16, cz + Math.sin(a) * d, r, seed * 10 + i]; });
  const t = trees[Math.floor(R() * trees.length)], v = views[0].az, back = [-Math.sin(v) * 0.5, -Math.cos(v) * 0.5];
  return make({ ...m, trees, far, views, sun: [cx, 0, cz, size + 4], flag: at(goal, gh, 3, 2.6), ...(m.ends ? { flags: Object.entries(m.ends).map(([id, e]) => [...at(mid(id), row(id)[0].h, 3, 2.6), e.color]) } : {}), broom: [[t[0] + back[0], t[1], t[2] + back[1]], [t[0] + back[0] * 0.3, t[1] + 0.95, t[2] + back[1] * 0.3]] });
}
const X = [1, 0], O = [0, 0, 0], lead = [[-40, 0, 0], [-5, 0, 0]], tail = (p, h) => [at(p, h, 4, 0), at(p, h, 80, 0)];

// A way through the air, step by step: each step is so many metres long, turns so many degrees to the right (in fives) and climbs so much. Gives every place on it with its heading
const walk = ({ p, h }, steps) => { const out = [{ p, h }]; for (const [L, deg, up = 0] of steps) { const e = spin(h, deg * Math.PI / 360); p = [p[0] + e[0] * L, p[1] + up, p[2] + e[1] * L]; h = spin(h, deg * Math.PI / 180); out.push({ p, h }); } return steps.of ? Array.from({ length: steps.of + 1 }, (_, i) => out[Math.round(i * steps.length / steps.of)]) : out; };
// The same way, but this many times as long: it bends and climbs as much in all, in more steps. Numbered places on it (W[3]) stay at the same part of the way
const wide = (steps, k = 1.7) => { const L = steps[0][0], n = steps.length, m = Math.round(steps.reduce((t, q) => t + q[0], 0) * k / L), sum = (f, i) => { const u = i * n / m, e = Math.min(n - 1, Math.floor(u)); return steps.slice(0, e).reduce((t, q) => t + (q[f] || 0), 0) + (steps[e][f] || 0) * (u - e); }, cut = (f, g, i) => Math.round(sum(f, i + 1) / g) * g - Math.round(sum(f, i) / g) * g; return Object.assign(Array.from({ length: m }, (_, i) => [L, cut(1, 5, i), cut(2, 0.25, i)]), { of: n }); };
// Air that rises (up) or sinks (up below 0) in a round column, in kilonewtons for each square metre of road
const draft = (q, r, up) => ({ c: [q.p[0], q.p[2]], y: q.p[1], r, up });
const HOME = { p: O, h: X }, back = ({ p, h }) => ({ p, h: [-h[0], -h[1]] }), beside = (q, b, up = 0, a = 0) => at(q.p, q.h, a, b, up), rock = (k, q, drop, side = 0, w = 0.8) => ({ joints: four(k, beside(q, side, -drop), q.h, w, w), c: beside(q, side, -drop), h: q.h });
// The other three sides of a junction that ends a road
const cross = ({ p, h }) => ({ mid: { p: at(p, h, 3, 0), h }, far: { p: at(p, h, 6, 0), h }, left: { p: at(p, h, 3, -3), h: [h[1], -h[0]] }, right: { p: at(p, h, 3, 3), h: [-h[1], h[0]] } });
const look = (name, q, az, el, d) => ({ name, az, el, d, x: q.p[0], y: q.p[1], z: q.p[2] }), leave = (row, q, posts) => bank(row, q.p, q.h, { posts }), reach = (row, q, posts) => bank(row, q.p, q.h, { posts, inland: 1 });

// ----- 1: one curve between two islands -----
const S1 = [[2.5, 0, 0], [2.5, 10, 0], [2.5, 15, 0.25], [2.5, 15, 0.25], [2.5, 20, 0.25], [2.5, 15, 0.25], [2.5, 15, 0], [2.5, 0, 0]], W1 = walk(HOME, S1), Z1 = W1.at(-1), MID = rock('m', W1[4], 3.6);
export const BEND = dress({
  id: 'w1', rev: 3, budget: 1700, thrifty: 1400, name: 'Round the bend', start: 'R0', goal: 'R1', spans: [['R0', 'R1']], fall: -9, cars: ['truck'], ways: [{ a: 'R0', steps: S1, b: 'R1' }],
  tip: 'Curve a road to the other island and get the truck across. Lean on the rock in the middle, and hang the road from the stone posts. Floating gears are extra stars: drive through one and get everyone across.',
  banks: [leave('R0', HOME, 4.2), reach('R1', Z1, 4.2)], rocks: MID.joints,
  islands: [isle(O, X, 8, 5.5, 1, 4), isle(Z1.p, Z1.h, 8, 5.5, -1, 9), stone(MID.c, MID.h, 21)], lead: [[-20, 0, 0], [-5, 0, 0]], links: [], tail: tail(Z1.p, Z1.h), park: 11,
}, { seed: 1 });

// ----- 2: First flight -----
// Over a steady rock to the middle island, then a climb that curls around a spire to the high island, past a rock that drifts
const S2A = [[2.5, 0, 0], [2.5, -5, 0.25], [2.5, -10, 0.25], [2.5, -10, 0.25], [2.5, -10, 0.25], [2.5, -5, 0], [2.5, 0, 0]], W2A = walk(HOME, S2A), M0 = W2A.at(-1), M1 = { p: beside(M0, 0, 0, 8.5), h: M0.h }, S2B = [[2.5, 0, 0.25], [2.5, 15, 0.25], [2.5, 15, 0.5], [2.5, 15, 0.5], [2.5, 20, 0.5], [2.5, 15, 0.5], [2.5, 15, 0.5], [2.5, 10, 0.25], [2.5, 0, 0.25]], W2B = walk(M1, S2B), R1 = W2B.at(-1), STEADY = rock('a', W2A[4], 3.6), LOOSE = rock('b', W2B[7], 4.2), HOLD = rock('c', W2B[5], 3.8), SPIRE = beside(W2B[4], 6, 4.5);
export const SKY1 = dress({
  id: 'w2', rev: 3, budget: 5800, thrifty: 4700, name: 'First flight', start: 'R0', goal: 'R1', spans: [['R0', 'M0'], ['M1', 'R1']], fall: -11, cars: ['buggy', 'truck', 'truck'], ways: [{ a: 'R0', steps: S2A, b: 'M0' }, { a: 'M1', steps: S2B, b: 'R1' }],
  tip: 'The rock with purple anchors drifts, so stiff wood tied to it snaps. Balloons hold up what nothing else reaches.',
  // Rocks that drift: the anchors on them move this far each way, and there and back takes this many seconds
  drift: [{ ids: ['b1', 'b2', 'b3', 'b4'], by: [0.12, 0.35, 0], time: 9 }],
  banks: [leave('R0', HOME, 4.2), reach('M0', M0, 4.2), leave('M1', M1, 4.2), reach('R1', R1, 4.2)], rocks: [...STEADY.joints, ...LOOSE.joints, ...HOLD.joints, ...four('t', SPIRE, X, 0.7, 0.7)],
  islands: [isle(O, X, 8.5, 5.5, 1, 4), { c: beside(M0, 0, 0, 4.25), h: M0.h, la: 4.25, lw: 5.5, cut: 2, deep: 7, seed: 12 }, isle(R1.p, R1.h, 9, 5.5, -1, 9), spire(SPIRE, 51), stone(STEADY.c, STEADY.h, 21), stone(HOLD.c, HOLD.h, 24), stone(LOOSE.c, LOOSE.h, 23, { drift: 0 })], lead: [[-24, 0, 0], [-5, 0, 0]], links: [['M0', 'M1']], tail: tail(R1.p, R1.h), park: 15,
}, { seed: 2 });

// ----- 3: Crosswind -----
const S3 = wide([[2.5, 0, 0], [2.5, 15, 0.25], [2.5, 15, 0.5], [2.5, 15, 0.5], [2.5, 0, 0.5], [2.5, -15, 0.5], [2.5, -20, 0.5], [2.5, -20, 0.25], [2.5, 0, 0]]), W3 = walk(HOME, S3), Z3 = W3.at(-1), A3 = rock('a', W3[3], 3, -5.2), B3a = rock('b', W3[6], 3.4, 5.2);
const WIND = dress({
  id: 'w3', rev: 3, budget: 12600, thrifty: 10200, name: 'Crosswind', start: 'R0', goal: 'R1', spans: [['R0', 'R1']], fall: -10, cars: ['buggy', 'bus', 'hauler'], ways: [{ a: 'R0', steps: S3, b: 'R1' }],
  tip: 'The road bends twice on its way up, and the wind swells and fades from one side. Tie it to the rocks left and right of it.', wind: { every: 6, by: [0, 0, 5.25] },
  banks: [leave('R0', HOME, 4.6), reach('R1', Z3, 4.6)], rocks: [...A3.joints, ...B3a.joints],
  islands: [isle(O, X, 9, 5.5, 1, 61), isle(Z3.p, Z3.h, 9, 5.5, -1, 62), stone(A3.c, A3.h, 63), stone(B3a.c, B3a.h, 64)], lead, links: [], tail: tail(Z3.p, Z3.h), park: 15,
}, { seed: 3 });

// ----- 4: Hold it down -----
const S4 = [[2.5, 0, 0], [2.5, 5, 0], [2.5, 5, -0.25], [2.5, 5, -0.25], [2.5, 10, -0.25], [2.5, 10, -0.25], [2.5, 10, -0.25], [2.5, 5, -0.25], [2.5, 5, 0], [2.5, 5, 0], [2.5, 0, 0], [2.5, 0, 0]], W4 = walk(HOME, S4), Z4 = W4.at(-1), A4 = rock('a', W4[4], 4.6, 1.5), B4 = rock('b', W4[8], 4.6, -1.5);
const RISE = dress({
  id: 'w4', rev: 3, budget: 6100, thrifty: 4950, name: 'Hold it down', start: 'R0', goal: 'R1', spans: [['R0', 'R1']], fall: -12, cars: ['buggy', 'truck', 'hauler', 'buggy'], ways: [{ a: 'R0', steps: S4, b: 'R1' }],
  tip: 'Warm air rises here, strong enough to lift the road away. Tie it down to the rocks below.', updraft: [{ c: [W4[6].p[0], W4[6].p[2]], r: 8, up: 2.8 }],
  banks: [leave('R0', HOME, 4), reach('R1', Z4, 4)], rocks: [...A4.joints, ...B4.joints],
  islands: [isle(O, X, 10.5, 5.5, 1, 71), isle(Z4.p, Z4.h, 10.5, 5.5, -1, 72), stone(A4.c, A4.h, 73), stone(B4.c, B4.h, 74)], lead, links: [], tail: tail(Z4.p, Z4.h), park: 18,
}, { seed: 4 });

// ----- 5: The slow wheel -----
// The only rock in the middle sits on the rim of a big brass gear, and goes round with it in a slow circle
const S9 = wide([[2, 0, 0], [2, 5, 0.25], [2, 10, 0.25], [2, 10, 0.5], [2, 10, 0.5], [2, 10, 0.5], [2, 10, 0.5], [2, 10, 0.25], [2, 5, 0.25], [2, 0, 0]]), W9 = walk(HOME, S9), Z9 = W9.at(-1), HALF9 = W9[5], RIM = beside(HALF9, 0, -4.2);
const WHEEL = dress({
  id: 'w9', rev: 3, budget: 9400, thrifty: 7550, name: 'The slow wheel', start: 'R0', goal: 'R1', spans: [['R0', 'R1']], fall: -11, cars: ['penny', 'penny', 'buggy', 'penny'], ways: [{ a: 'R0', steps: S9, b: 'R1' }],
  tip: 'A long bend uphill, and the only rock sits on a turning gear. Let a counterweight on a pulley keep the rope tight, or leave the rock alone.',
  drift: [{ ids: ['a1', 'a2', 'a3', 'a4'], by: [0.45 * HALF9.h[0], 0, 0.45 * HALF9.h[1]], and: [0, 0.45, 0], time: 14 }], gears: [{ c: [RIM[0], RIM[1] - 2.95, RIM[2]], h: HALF9.h, r: 2.6, time: 14 }],
  banks: [leave('R0', HOME, 5.5), reach('R1', Z9, 5.5)], rocks: four('a', RIM, HALF9.h, 0.8, 0.8),
  islands: [isle(O, X, 10, 5.5, 1, 121), isle(Z9.p, Z9.h, 10, 5.5, -1, 122), stone(RIM, HALF9.h, 123, { drift: 0, rod: 3.4 })], lead, links: [], tail: tail(Z9.p, Z9.h), park: 15,
}, { seed: 9 });

// ----- 6: The airship lane -----
// The lane runs straight across the middle of the road, whichever way that lies
// Two stone towers, one on each side of the road: four anchors on top
const gate = (k, q, up, b = 3) => [['l', -b], ['r', b]].map(([s, w]) => ({ joints: four(k + s, beside(q, w, up), q.h, 0.5, 0.5), c: beside(q, w, up) }));
const lane = (q, up, l, r) => ({ c: beside(q, 0, up), h: [-q.h[1], q.h[0]], l, r });
const S5 = wide([[2.5, 0, 0.25], [2.5, 10, 0.25], [2.5, 15, 0.5], [2.5, 15, 0.5], [2.5, 10, 0.5], [2.5, 0, 0.5]]), W5 = walk(HOME, S5), Z5 = W5.at(-1), F5 = walk(HOME, [...S5]), G5 = [...gate('p', F5[2], 7.5), ...gate('q', F5.at(-3), 7.5)];
const LANE = dress({
  id: 'w5', rev: 3, budget: 5800, thrifty: 4650, name: 'The airship lane', start: 'R0', goal: 'R1', spans: [['R0', 'R1']], fall: -10, cars: ['truck', 'bus', 'buggy'], ways: [{ a: 'R0', steps: S5, b: 'R1' }],
  tip: 'An airship crosses first. Split a road joint in the middle, and hang each half from winches so that it swings up out of the way.', lift: true, ship: lane(W5[3], 1.5, 3.4, 1.5),
  banks: [leave('R0', HOME, 5), reach('R1', Z5, 5)], rocks: G5.flatMap(q => q.joints),
  islands: [isle(O, X, 9, 5.5, 1, 81), isle(Z5.p, Z5.h, 9, 5.5, -1, 82), ...G5.map((q, i) => spire(q.c, 83 + i, 12, 0.9))], lead, links: [], tail: tail(Z5.p, Z5.h), park: 15,
}, { seed: 5 });

// ----- 7: Under pressure -----
const S10 = wide([[3, 0, 0], [3, -15, -0.25], [3, -15, -0.5], [3, -15, -0.5], [3, -10, -0.5], [3, 0, -0.5]]), W10 = walk(HOME, S10), Z10 = W10.at(-1), A10 = rock('a', W10[1], 4.5, 5), B10 = rock('b', W10[5], 4.5, -5), F10 = walk(HOME, [...S10]), G10 = [...gate('p', F10[2], 9), ...gate('q', F10.at(-3), 9)];
const STEAM = dress({
  id: 'w10', rev: 3, budget: 6400, thrifty: 5200, name: 'Under pressure', start: 'R0', goal: 'R1', spans: [['R0', 'R1']], fall: -12, cars: ['steamer', 'truck', 'steamer'], ways: [{ a: 'R0', steps: S10, b: 'R1' }],
  tip: 'A bigger ship, and the road falls away to the left. Open it with winches, or lead a steam pipe from the boiler to pistons: steam makes them quick and strong.', lift: true, ship: lane(W10[3], 1.9, 4.6, 2.05),
  banks: [leave('R0', HOME, 5), reach('R1', Z10, 5)], rocks: [...A10.joints, ...B10.joints, ...G10.flatMap(q => q.joints)],
  islands: [isle(O, X, 10, 5.5, 1, 131), isle(Z10.p, Z10.h, 10, 5.5, -1, 132), stone(A10.c, A10.h, 133), stone(B10.c, B10.h, 134), ...G10.map((q, i) => spire(q.c, 135 + i, 14, 0.9))], lead, links: [], tail: tail(Z10.p, Z10.h), park: 17,
}, { seed: 10 });

// ----- 8: Tick tock -----
// Two roads to one flag, and a clock's pendulum that swings straight through the short way
const from = (row, p, h, cars, wait) => ({ row, p, h, lead: [at(p, h, -40, 0), at(p, h, -5, 0)], cars, wait }), to = (p, h, park, color) => ({ tail: tail(p, h), park, color }), RED1 = 0xe4432f, BLUE1 = 0x2f7fc1, GOLD1 = 0xf2b632;
const TG = { p: [50, 0.5, 8], h: X }, PAD11 = { p: [47, 0.5, 8], h: [-1, 0] }, X11 = cross(PAD11), S11 = wide([[3, -30, 0.25], [3, -30, 0.25], [3, -30, 0.25], [3, 0, 0.25], [3, 20, 0.25], [3, 20, 0.25], [3, -10, 0.25], [3, -15, 0.25], [3, 0, 0]]), U11 = wide([[3, 30, -0.25], [3, 30, -0.25], [3, 30, -0.25], [3, 0, -0.5], [3, 0, -0.5], [3, -15, -0.5], [3, 0, -0.5], [3, 10, -0.25], [3, 0, 0]]);
const L11 = walk(X11.right, S11), K11 = walk(X11.left, U11), T0 = back(L11.at(-1)), T1 = back(K11.at(-1)), R11 = [rock('a', L11[6], 3.4), rock('b', K11[6], 3.4), rock('c', L11[3], 3.6), rock('d', K11[3], 3.6), rock('e', X11.mid, 5)];
const TICK = dress({
  id: 'w11', rev: 3, updraft: [draft(L11[6], 6.5, 2.2), draft(K11[6], 6.5, -1.5)], budget: 23900, thrifty: 19300, name: 'Tick tock', start: 'R0', goal: 'R1', spans: [['R0', 'R1'], ['S0', 'R1']], fall: -13, ways: [{ a: 'R1', steps: [[3, 0, 0]], hub: 'A' }, { a: 'A.right', steps: S11, b: 'R0' }, { a: 'A.left', steps: U11, b: 'S0' }],
  starts: [from('R0', T0.p, T0.h, [['steamer', 'R1'], ['bus', 'R1']]), from('S0', T1.p, T1.h, [['steamer', 'R1'], ['buggy', 'R1']], 3)], ends: { R1: to(TG.p, X, 24, RED1) },
  tip: 'One road comes from above, one from below, and they share a flag. Lead both round the pendulum to a junction. Warm air lifts the upper road, and cold air presses the lower one down.', pendulum: { at: [24, 12, 8], h: [0, 1], len: 11, amp: 0.46, time: 6.5, r: 1.15 },
  banks: [leave('R0', T0, 4.6), leave('S0', T1, 4.6), reach('R1', TG, 4.6)], rocks: R11.flatMap(q => q.joints),
  islands: [isle(T0.p, T0.h, 9, 5, 1, 141), isle(T1.p, T1.h, 9, 5, 1, 142), isle(TG.p, X, 13, 5.5, -1, 143), ...R11.map((q, i) => stone(q.c, q.h, 144 + i))], links: [],
}, { seed: 11 });
TICK.views = [{ name: 'Front road', az: -0.5, el: 0.65, d: 46, x: 24, y: 0, z: -2 }, { name: 'Back road', az: 2.6, el: 0.65, d: 46, x: 24, y: 0, z: 18 }, { name: 'Junction', az: 0.7, el: 0.7, d: 28, x: 40, y: 0, z: 8 }, TICK.views.at(-1)];

// ----- 9: Leap of faith -----
const DROP6 = { p: [6.5, -0.6, 0], h: X }, S6 = wide([[2.5, 0, -0.7], [2.5, 0, -0.65], [2.5, 0, -0.4], [2.5, 0, -0.25], [2.5, 5, -0.25], [2.5, 10, -0.25], [2.5, 15, -0.25], [2.5, 15, -0.25], [2.5, 5, 0]]), W6 = walk(DROP6, S6), Z6 = W6.at(-1), B6 = rock('b', W6[6], 4.4);
const LEAP = dress({
  id: 'w6', rev: 3, budget: 9300, thrifty: 7500, name: 'Leap of faith', start: 'R0', goal: 'R1', spans: [['R0', 'R1']], fall: -14, cars: ['buggy', 'truck', 'buggy'], ways: [{ a: 'R1', steps: [...S6].reverse().map(([l, t, u]) => [l, -t, -u]) }],
  tip: 'Nothing can be built in the red zone, so they jump it. Build a landing lower than the take-off, straight ahead of it, and bend it towards the far island after that.', leap: 'R0', speed: 9.5, zones: [{ c: [3, 0, 0], s: [2.8, 12, 9] }],
  ramps: [[[-6, 0, -1.9], [-6, 0, 1.9], [0, 1.1, -1.9], [0, 1.1, 1.9]]], queue: -9,
  banks: [bank('R0', [0, 1.1, 0], X), reach('R1', Z6, 3.6)], rocks: [...four('a', [10, -5.6, 0], X, 0.8, 1.2), ...B6.joints],
  islands: [isle(O, X, 13.5, 5.5, 1, 91), isle(Z6.p, Z6.h, 11, 5.5, -1, 92), stone([10, -5.6, 0], X, 93, { lw: 1.9 }), stone(B6.c, B6.h, 94)], lead, links: [], tail: tail(Z6.p, Z6.h), park: 18,
}, { seed: 6 });
LEAP.views = [{ ...LEAP.views[0], name: 'The gap', d: 27, x: 10, y: -1.5, z: 0, az: -0.3, el: 0.5 }, LEAP.views[0]];

// ----- 10: The clock tower -----
// A quarter turn up round the tower to a junction. Trucks leave there, and the tram goes on to the top
const face = (k, p, h) => four(k, p, h, 0.7, 0.12), S12 = [[2.5, 10, 0.25], [2.5, 10, 0.25], [2.5, 15, 0.25], [2.5, 10, 0.5], [2.5, 10, 0.5], [2.5, 15, 0.25], [2.5, 10, 0.5], [2.5, 10, 0.25]], W12 = walk(HOME, S12), X12 = cross(W12.at(-1)), S12T = [[2.5, 0, 0], [2.5, -15, 0], [2.5, -15, 0.25], [2.5, 0, 0], [2.5, 0, 0]], S12U = [[2.5, 10, 0.25], [2.5, 10, 0.25], [2.5, 15, 0.5], [2.5, 10, 0.25], [2.5, 10, 0.5], [2.5, 15, 0.25], [2.5, 10, 0.25], [2.5, 10, 0.25]], W12U = walk(X12.far, S12U), C1 = walk(X12.left, S12T).at(-1), C2 = W12U.at(-1), TZ = 15.5;
const R12 = [rock('a', W12[4], 4), rock('b', X12.mid, 5, 0, 0.9), rock('f', W12U[4], 4)];
const TOWER = dress({
  id: 'w12', rev: 3, budget: 12400, thrifty: 10000, name: 'The clock tower', start: 'R0', goal: 'R2', spans: [['R0', 'R1'], ['R1', 'R2']], fall: -12, ways: [{ a: 'R0', steps: S12, hub: 'A' }, { a: 'A.left', steps: S12T, b: 'R1' }, { a: 'A.far', steps: S12U, b: 'R2' }],
  starts: [from('R0', O, X, [['truck', 'R1'], ['tram', 'R2'], ['buggy', 'R1']])], ends: { R1: to(C1.p, C1.h, 17, BLUE1), R2: to(C2.p, C2.h, 17, RED1) },
  tip: 'One road in, two flags: the trucks leave halfway up, the tram goes to the top. A junction parts them. Keep clear of the steam, or hold the road well.',
  vents: [{ id: 'v1', at: [2.1, 1.9, TZ - 5.1], dir: [S, 0, -S], first: 3, every: 7, len: 2.4, r: 1, reach: 11, push: 5 }, { id: 'v2', at: [2.1, 5.6, TZ + 5.1], dir: [S, 0, S], first: 6, every: 7, len: 2.4, r: 1, reach: 11, push: 5 }],
  banks: [leave('R0', HOME, 4.6), reach('R1', C1, 4.6), reach('R2', C2, 4.6)],
  rocks: [...face('c', [2, 6, TZ - 3.4], [S, S]), ...face('d', [3, 9, TZ], [0, 1]), ...face('e', [2, 11.5, TZ + 3.4], [S, -S]), ...R12.flatMap(q => q.joints)],
  islands: [isle(O, X, 11, 5, 1, 151), isle(C1.p, C1.h, 10, 5.5, -1, 152), isle(C2.p, C2.h, 11, 5.5, -1, 153), { c: [0, 13, TZ], h: X, la: 2.6, lw: 2.6, deep: 8, seed: 154, wall: 16, spire: true, tower: true }, ...R12.map((q, i) => stone(q.c, q.h, 155 + i))], links: [],
}, { seed: 12 });
TOWER.views = [{ name: 'The climb', az: 0.5, el: 0.6, d: 44, x: 9, y: 1.5, z: 8 }, { name: 'To the top', az: 2.2, el: 0.6, d: 44, x: 9, y: 3.5, z: 24 }, TOWER.views.at(-1)];

// ----- 11: Falling stars -----
const S7 = Array.from({ length: 24 }, (_, i) => [2.5, i % 4 === 2 ? 15 : 10, 0.25]), TURN7 = Math.PI * 1.5, R7 = 60 / TURN7, W7 = walk(HOME, S7).at(-1), EYE = [0, 9, R7];
const around = (k, a, y) => four(k, [EYE[0] + Math.sin(a) * 1.2, y, EYE[2] - Math.cos(a) * 1.2], [Math.cos(a), Math.sin(a)], 0.6, 0.15), onArc = (a, r, y) => [EYE[0] + Math.sin(a) * r, y, EYE[2] - Math.cos(a) * r];
const STARS = dress({
  id: 'w7', rev: 3, budget: 14600, thrifty: 11800, name: 'Falling stars', start: 'R0', goal: 'R1', spans: [['R0', 'R1']], fall: -12, cars: ['buggy', 'truck', 'bus', 'truck'], ways: [{ a: 'R0', steps: S7, b: 'R1' }],
  tip: 'Wind the road up around the spire. Stars fall on the rings, and a hit has to go somewhere, so give those spots more than one support.', stars: { first: 4, every: 5, mass: 1.4, at: [1.2, 3.4, 2.3].map(a => onArc(a, R7, a / TURN7 * 6)) },
  banks: [bank('R0', O, X, { posts: 4.6 }), bank('R1', W7.p, W7.h, { posts: 4.6, inland: 1 })], rocks: [...[0.7, 1.9, 3.1, 4.2].flatMap((a, i) => around('cdef'[i], a, a / TURN7 * 6 + 3.5)), ...four('a', onArc(1.3, R7 + 0.5, -2.6), [Math.cos(1.3), Math.sin(1.3)], 0.8, 0.8), ...four('b', onArc(2.9, R7 + 0.5, -0.8), [Math.cos(2.9), Math.sin(2.9)], 0.8, 0.8)],
  islands: [isle(O, X, 10, 5, 1, 101), isle(W7.p, W7.h, 11, 5, -1, 102), spire([0, 9.6, R7], 103, 11, 1.2), stone(onArc(1.3, R7 + 0.5, -2.6), [Math.cos(1.3), Math.sin(1.3)], 104), stone(onArc(2.9, R7 + 0.5, -0.8), [Math.cos(2.9), Math.sin(2.9)], 105)], lead, links: [], tail: tail(W7.p, W7.h), park: 18,
}, { seed: 7 });

STARS.views = [{ name: 'The spiral', az: 1.68, el: 0.85, d: 46, x: 0, y: 2.5, z: 12 }, { name: 'Far side', az: 0.12, el: 0.8, d: 46, x: 1, y: 2.5, z: 12 }, STARS.views.at(-1)];

// ----- 12: Propeller bay -----
// Three islands round one junction, no rock to lean on beyond it, and wind that blows first from one side and then from the other
const S13 = wide([[2.5, 0, 0], [2.5, 10, 0.25], [2.5, 15, 0.25], [2.5, 0, 0]]), X13 = cross(walk(HOME, S13).at(-1)), S13L = wide([[2.5, 0, 0.25], [2.5, 15, 0.5], [2.5, 20, 0.5], [2.5, 15, 0.5], [2.5, 0, 0.25]]), S13F = wide([[2.5, 0, -0.25], [2.5, -15, -0.5], [2.5, -20, -0.5], [2.5, 0, -0.25]]), S13R = wide([[2.5, 0, 0], [2.5, -15, -0.25], [2.5, -20, -0.5], [2.5, 0, -0.5]]);
const B1 = walk(X13.left, S13L).at(-1), B2 = walk(X13.far, S13F).at(-1), B3 = walk(X13.right, S13R).at(-1), A13 = rock('a', X13.mid, 4.6, 0, 0.9), B13 = rock('b', walk(X13.left, S13L)[3], 4.4), C13 = rock('c', walk(X13.right, S13R)[2], 4.4);
const BAY = dress({
  id: 'w13', rev: 3, updraft: [draft(walk(X13.left, S13L)[3], 5.5, 1.5), draft(walk(X13.right, S13R)[2], 5.5, -1.2)], budget: 23100, thrifty: 18600, name: 'Propeller bay', start: 'R0', goal: 'R2', spans: [['R0', 'R2'], ['R0', 'R1'], ['R0', 'R3']], fall: -13, ways: [{ a: 'R0', steps: S13, hub: 'A' }, { a: 'A.left', steps: S13L, b: 'R1' }, { a: 'A.far', steps: S13F, b: 'R2' }, { a: 'A.right', steps: S13R, b: 'R3' }],
  starts: [from('R0', O, X, [['steamer', 'R1'], ['hauler', 'R2'], ['steamer', 'R3']])], ends: { R1: to(B1.p, B1.h, 15, BLUE1), R2: to(B2.p, B2.h, 15, RED1), R3: to(B3.p, B3.h, 15, GOLD1) },
  tip: 'Three flags at three heights, one junction, and wind that keeps changing sides. Warm air lifts the left road, and cold air presses the right one down.', wind: { every: 5, by: [0, 0, 2.1], turn: true },
  banks: [leave('R0', HOME, 4.2), reach('R1', B1, 4.2), reach('R2', B2, 4.2), reach('R3', B3, 4.2)], rocks: [...A13.joints, ...B13.joints, ...C13.joints],
  islands: [isle(O, X, 11, 5, 1, 161), isle(B1.p, B1.h, 9.5, 5, -1, 162), isle(B2.p, B2.h, 9.5, 5, -1, 163), isle(B3.p, B3.h, 9.5, 5, -1, 164), stone(A13.c, A13.h, 165), stone(B13.c, B13.h, 166), stone(C13.c, C13.h, 167)], links: [],
}, { seed: 13 });
BAY.views = [look('Junction', X13.mid, -0.6, 0.75, 38), look('Far side', X13.mid, 2.5, 0.7, 38), BAY.views.at(-1)];

// ----- 13: Thunderhead -----
const S14 = wide([[2.5, 0, 0.25], [2.5, 15, 0.25], [2.5, 20, 0.5], [2.5, 20, 0.5], [2.5, 0, 0.5], [2.5, -15, 0.5], [2.5, -20, 0.5], [2.5, -15, 0.5], [2.5, -10, 0.25], [2.5, 0, 0]]), W14 = walk(HOME, S14), Z14 = W14.at(-1), A14 = rock('a', W14[5], 4.6);
const THUNDER = dress({
  id: 'w14', rev: 3, updraft: [draft(W14[7], 7, -1.5)], budget: 10600, thrifty: 8550, name: 'Thunderhead', start: 'R0', goal: 'R1', spans: [['R0', 'R1']], fall: -12, cars: ['bus', 'digger', 'steamer'], ways: [{ a: 'R0', steps: S14, b: 'R1' }],
  tip: 'Lightning strikes the highest joint with metal on it, and breaks what hangs there. Fly a balloon from a single cable, higher than all the rest: it takes the strike without harm. Cold air sinks near the far side and weighs the road down.', lightning: { first: 4, every: 5 },
  banks: [leave('R0', HOME, 5.5), reach('R1', Z14, 5.5)], rocks: A14.joints,
  islands: [isle(O, X, 10, 5.5, 1, 171), isle(Z14.p, Z14.h, 10.5, 5.5, -1, 172), stone(A14.c, A14.h, 173)], lead, links: [], tail: tail(Z14.p, Z14.h), park: 17,
}, { seed: 14 });

// ----- 14: Heavy steps -----
const S15 = wide([[2.5, 0, 0], [2.5, -15, 0.25], [2.5, -15, 0.25], [2.5, -15, 0.25], [2.5, -10, 0.25], [2.5, 0, 0.25], [2.5, 15, 0.25], [2.5, 15, 0.25], [2.5, 20, 0.25], [2.5, 15, 0.25], [2.5, 0, 0]]), W15 = walk(HOME, S15), Z15 = W15.at(-1), A15 = rock('a', W15[4], 4.8), B15 = rock('b', W15[7], 4.8);
const STEPS = dress({
  id: 'w15', rev: 3, updraft: [draft(W15[3], 6.5, 2), draft(W15[8], 6.5, -1.5)], budget: 13100, thrifty: 10600, name: 'Heavy steps', start: 'R0', goal: 'R1', spans: [['R0', 'R1']], fall: -12, cars: ['walker', 'walker'], ways: [{ a: 'R0', steps: S15, b: 'R1' }],
  tip: 'Every step of a brass walker hits the road like a hammer. Spread the blows, or keep a joint calm with a gyroscope or a shock absorber. The air rises first and sinks after that.',
  banks: [leave('R0', HOME, 5), reach('R1', Z15, 5)], rocks: [...A15.joints, ...B15.joints],
  islands: [isle(O, X, 9, 5.5, 1, 181), isle(Z15.p, Z15.h, 9, 5.5, -1, 182), stone(A15.c, A15.h, 183), stone(B15.c, B15.h, 184)], lead, links: [], tail: tail(Z15.p, Z15.h), park: 14,
}, { seed: 15 });

// ----- 15: Sky pirates -----
const S16 = wide([[2.5, 0, 0], [2.5, -15, 0.25], [2.5, -15, 0.25], [2.5, 0, 0.25]]), W16 = walk(HOME, S16), X16 = cross(W16.at(-1)), S16F = wide([[2.5, 0, 0], [2.5, 15, -0.25], [2.5, 20, -0.5], [2.5, 15, -0.5], [2.5, 0, -0.25]]), S16L = wide([[2.5, 0, 0.5], [2.5, 15, 0.5], [2.5, 15, 0.5], [2.5, 0, 0.5]]), F16 = walk(X16.far, S16F), PG = F16.at(-1), P1 = back(walk(X16.left, S16L).at(-1)), R16 = [rock('a', W16[2], 4.4), rock('e', X16.mid, 5, 0, 0.9), rock('b', F16[2], 4.4)];
const PIRATE = dress({
  id: 'w16', rev: 3, updraft: [draft(F16[3], 6.5, -1.5)], budget: 16700, thrifty: 13500, name: 'Sky pirates', start: 'R0', goal: 'R1', spans: [['R0', 'R1'], ['S0', 'R1']], fall: -12, ways: [{ a: 'R0', steps: S16, hub: 'A' }, { a: 'A.far', steps: S16F, b: 'R1' }, { a: 'A.left', steps: S16L, b: 'S0' }],
  starts: [from('R0', O, X, [['tram', 'R1']]), from('S0', P1.p, P1.h, [['steamer', 'R1'], ['steamer', 'R1']], 4)], ends: { R1: to(PG.p, PG.h, 23, RED1) },
  tip: 'Pirates fire at the side of the road where the red rings are. Build so that it still stands with a few pieces missing.', pirates: { from: [-4, 2, 14], to: [PG.p[0] - 6, 2, 17], time: 24, first: 3, every: 3.5, mass: 1, speed: 22, at: [beside(W16[2], 1.6, -0.6), beside(X16.mid, 3, -0.6), beside(F16[2], 1.6, -0.6)] },
  banks: [leave('R0', HOME, 4.2), leave('S0', P1, 4.2), reach('R1', PG, 4.2)], rocks: R16.flatMap(q => q.joints),
  islands: [isle(O, X, 9.5, 5, 1, 191), isle(P1.p, P1.h, 9.5, 5, 1, 192), isle(PG.p, PG.h, 13, 5.5, -1, 193), ...R16.map((q, i) => stone(q.c, q.h, 194 + i))], links: [],
}, { seed: 16 });
PIRATE.views = [look('Junction', X16.mid, -0.5, 0.7, 37), look('Pirate side', X16.mid, 0.3, 0.35, 37), PIRATE.views.at(-1)];

// ----- 16: The carousel -----
// Two islands ride up and down like the horses of a carousel, one up while the other is down
const S17 = wide([[3, 10, 0.5], [3, 20, 0.5], [3, 10, 0.25]]), S17B = wide([[2.5, -10, 0.25], [2.5, -20, 0.5], [2.5, -20, 0.5], [2.5, -10, 0.25]]), S17C = wide([[3, 15, 0.25], [3, 20, 0.5], [3, 15, 0.5]]), W17 = walk(HOME, S17), H1 = W17.at(-1), H1b = { p: beside(H1, 0, 0, 8), h: H1.h }, H2 = walk(H1b, S17B).at(-1), H2b = { p: beside(H2, 0, 0, 8), h: H2.h }, HG = walk(H2b, S17C).at(-1), LEAN = 0.24 * 1.25 / 15, drifting = (rows, ids = []) => [...rows.flatMap(r => bank(r, O, X, { posts: 1 }).joints.map(j => j.id)), ...ids];
const HORSES = dress({
  id: 'w17', rev: 3, budget: 11800, thrifty: 9500, name: 'The carousel', start: 'R0', goal: 'R1', spans: [['R0', 'A1'], ['A2', 'B1'], ['B2', 'R1']], fall: -12, cars: ['steamer', 'penny', 'penny', 'steamer'], ways: [{ a: 'R0', steps: S17, b: 'A1' }, { a: 'A2', steps: S17B, b: 'B1' }, { a: 'B2', steps: S17C, b: 'R1' }],
  tip: 'The two middle islands go up and down. A frame that holds on to an island only at the edge of its road can tilt along. One that is tied to the posts below as well gets torn.',
  drift: [{ ids: drifting(['A1', 'A2']), by: [-LEAN * W17[1].h[0], 0.24, -LEAN * W17[1].h[1]], time: 11 }, { ids: drifting(['B1', 'B2']), by: [LEAN * H2b.h[0], -0.24, LEAN * H2b.h[1]], time: 11 }],
  banks: [leave('R0', HOME, 3.8), reach('A1', H1, 3.8), leave('A2', H1b, 3.8), reach('B1', H2, 3.8), leave('B2', H2b, 3.8), reach('R1', HG, 3.8)], rocks: [],
  islands: [isle(O, X, 10, 5.5, 1, 201), { c: beside(H1, 0, 0, 4), h: H1.h, la: 4, lw: 5, cut: 2, deep: 6, seed: 202, drift: 0 }, { c: beside(H2, 0, 0, 4), h: H2.h, la: 4, lw: 5, cut: 2, deep: 6, seed: 203, drift: 1 }, isle(HG.p, HG.h, 10, 5.5, -1, 204)], lead, links: [['A1', 'A2'], ['B1', 'B2']], tail: tail(HG.p, HG.h), park: 17,
}, { seed: 17 });

// ----- 17: Grand junction -----
const S18 = wide([[2.5, 10, 0.25], [2.5, 15, 0.25], [3, 0, 0]], 1.4), XA = cross(walk(HOME, S18).at(-1)), S18M = wide([[3, -15, 0.25], [3, -15, 0.25], [2.5, 0, 0]], 1.4), XB = cross(walk(XA.far, S18M).at(-1)), S18A = wide([[2.5, 0, 0.5], [2.5, -15, 0.5], [2.5, -15, 0.5], [2.5, 0, 0.25]]), S18B = wide([[2.5, 0, -0.25], [2.5, 15, -0.5], [2.5, 20, -0.5], [2.5, 0, -0.25]]), S18C = wide([[2.5, 0, -0.5], [2.5, 15, -0.5], [2.5, 20, -0.5], [2.5, 0, -0.25]]), S18D = wide([[2.5, 0, 0.5], [2.5, -15, 0.5], [2.5, -20, 0.5], [2.5, 0, 0.5]]), S18E = wide([[2.5, 0, 0], [2.5, 15, 0.5], [2.5, 15, 0.5], [2.5, 0, 0]]);
const N1 = back(walk(XA.left, S18A).at(-1)), S2 = back(walk(XA.right, S18B).at(-1)), GN = walk(XB.left, S18C).at(-1), GS = walk(XB.right, S18D).at(-1), GE = walk(XB.far, S18E).at(-1), R18 = [rock('a', XA.mid, 5, 0, 0.9), rock('b', XB.mid, 5, 0, 0.9)];
const GRAND = dress({
  id: 'w18', rev: 3, updraft: [draft(walk(XA.left, S18A)[2], 5.5, 2), draft(walk(XB.right, S18D)[2], 5.5, -1.5)], budget: 28400, thrifty: 22900, name: 'Grand junction', start: 'R0', goal: 'R1', spans: [['R0', 'R1'], ['S0', 'R3'], ['U0', 'R2']], fall: -13, ways: [{ a: 'R0', steps: S18, hub: 'A' }, { a: 'A.far', steps: S18M, hub: 'B' }, { a: 'A.left', steps: S18A, b: 'S0' }, { a: 'A.right', steps: S18B, b: 'U0' }, { a: 'B.left', steps: S18C, b: 'R2' }, { a: 'B.right', steps: S18D, b: 'R3' }, { a: 'B.far', steps: S18E, b: 'R1' }],
  starts: [from('R0', O, X, [['tram', 'R1']]), from('S0', N1.p, N1.h, [['truck', 'R3'], ['truck', 'R3']], 2), from('U0', S2.p, S2.h, [['penny', 'R2'], ['penny', 'R2'], ['penny', 'R2']], 5)], ends: { R1: to(GE.p, GE.h, 13, RED1), R2: to(GN.p, GN.h, 13, BLUE1), R3: to(GS.p, GS.h, 15, GOLD1) },
  tip: 'Three roads in, three flags, all at different heights, and every way crosses the others. Let them share a road between two junctions, or lead one over the other.',
  banks: [leave('R0', HOME, 4), leave('S0', N1, 4), leave('U0', S2, 4), reach('R1', GE, 4), reach('R2', GN, 4), reach('R3', GS, 4)], rocks: R18.flatMap(q => q.joints),
  islands: [isle(O, X, 10, 5, 1, 211), isle(N1.p, N1.h, 9, 4.8, 1, 212), isle(S2.p, S2.h, 9, 4.8, 1, 213), isle(GE.p, GE.h, 9.5, 5, -1, 214), isle(GN.p, GN.h, 9.5, 4.8, -1, 215), isle(GS.p, GS.h, 10, 4.8, -1, 216), ...R18.map((q, i) => stone(q.c, q.h, 217 + i))], links: [],
}, { seed: 18 });
GRAND.views = [look('Both junctions', XA.far, -0.5, 0.85, 46), look('Far side', XA.far, 2.6, 0.7, 44), GRAND.views.at(-1)];

// ----- 18: The sky ferry -----
const S19 = wide([[2.5, 0, 0], [2.5, 5, 0.25], [2.5, 10, 0.25], [2.5, 10, 0.25], [2.5, 10, 0.25], [2.5, 5, 0.25], [2.5, 0, 0.25], [2.5, 0, 0.25], [2.5, -5, 0.25], [2.5, -10, 0.25], [2.5, -10, 0.25], [2.5, -10, 0.25], [2.5, -5, 0.25], [2.5, 0, 0]], 1.5), W19 = walk(HOME, S19), Z19 = W19.at(-1), GEAR1 = beside(W19[4], 0, -4.6), GEAR2 = beside(W19[10], 0, -4.6), C19 = rock('c', W19[7], 4.8);
const FERRY = dress({
  id: 'w19', rev: 3, updraft: [draft(W19[3], 7, 1.8), draft(W19[11], 6, -1)], budget: 18400, thrifty: 16200, name: 'The sky ferry', start: 'R0', goal: 'R1', spans: [['R0', 'R1']], fall: -14, cars: ['ironclad', 'walker'], ways: [{ a: 'R0', steps: S19, b: 'R1' }],
  tip: 'A very wide gap for a very heavy ship on wheels. Only the rock in the middle stands still, the other two go round on gears. Hang a long bridge from cables and balloons, or build a ferry: a loose piece of road with propellers and stop signs.',
  drift: [[W19[4], 'a', 0.5], [W19[10], 'b', -0.5]].map(([q, k, v]) => ({ ids: [1, 2, 3, 4].map(n => k + n), by: [v * q.h[0], 0, v * q.h[1]], and: [0, 0.5, 0], time: 12 })), gears: [[GEAR1, W19[4]], [GEAR2, W19[10]]].map(([c, q], i) => ({ c: [c[0], c[1] - 2.9, c[2]], h: q.h, r: 3.2, time: i ? -12 : 12 })),
  banks: [leave('R0', HOME, 9), reach('R1', Z19, 9)], rocks: [...four('a', GEAR1, W19[4].h, 0.8, 0.8), ...four('b', GEAR2, W19[10].h, 0.8, 0.8), ...C19.joints],
  islands: [isle(O, X, 9.5, 5.5, 1, 221), isle(Z19.p, Z19.h, 10, 5.5, -1, 222), stone(GEAR1, W19[4].h, 223, { drift: 0, rod: 3.4 }), stone(GEAR2, W19[10].h, 224, { drift: 1, rod: 3.4 }), stone(C19.c, C19.h, 225)], lead, links: [], tail: tail(Z19.p, Z19.h), park: 15,
}, { seed: 19 });

// ----- 20: The great engine -----
const S20 = wide([[2.5, 0, 0], [2.5, 15, 0], [3, 10, 0]], 1.4), X20 = cross(walk(HOME, S20).at(-1)), S20M = wide([[3, -10, 0.25], [3, 0, 0], [2.5, -15, 0.5], [2.5, -5, 0.25]], 1.35), M20 = walk(X20.far, S20M), E1 = M20.at(-1), E1b = { p: beside(E1, 0, 0, 8), h: E1.h }, Y20 = cross(walk(E1b, [[3, 0, 0]]).at(-1)), S20V = wide([[2.5, 0, 0.5], [2.5, -15, 0.5], [2.5, -15, 0.5], [2.5, 0, 0.5]]), V0 = back(walk(X20.left, S20V).at(-1)), S20L = wide([[2.5, 0, -0.25], [2.5, -15, -0.5], [2.5, -15, -0.5], [2.5, 0, -0.25]]), EL = walk(Y20.left, S20L).at(-1), S20E = wide([[2.5, 15, 0.25], [2.5, 15, 0.25], [2.5, 15, 0.5], [2.5, 15, 0.5], [2.5, 15, 0.5], [2.5, 15, 0.25]]), U20 = walk(Y20.far, S20E), EA = U20.at(-1), EC = beside(Y20.far, 9.58), E45 = spin(Y20.far.h, -Math.PI / 4), toward = (r, y) => [EC[0] + E45[0] * r, y, EC[2] + E45[1] * r];
const R20 = [rock('a', X20.mid, 5, 0, 0.9), rock('e', M20[1], 5), rock('b', Y20.mid, 5, 0, 0.9), rock('c', U20[3], 4.6, 0, 0.9)];
const ENGINE = dress({
  id: 'w20', rev: 3, updraft: [draft(M20[2], 6, -1.5)], budget: 28700, thrifty: 23200, name: 'The great engine', start: 'R0', goal: 'R1', spans: [['R0', 'A1'], ['A2', 'R1'], ['S0', 'A1'], ['A2', 'R2']], fall: -13, ways: [{ a: 'R0', steps: S20, hub: 'A' }, { a: 'A.far', steps: S20M, b: 'A1' }, { a: 'A.left', steps: S20V, b: 'S0' }, { a: 'A2', steps: [[3, 0, 0]], hub: 'B' }, { a: 'B.far', steps: S20E, b: 'R1' }, { a: 'B.left', steps: S20L, b: 'R2' }],
  starts: [from('R0', O, X, [['walker', 'R1'], ['clock', 'R1'], ['walker', 'R1']]), from('S0', V0.p, V0.h, [['steamer', 'R2'], ['steamer', 'R2']], 14)], ends: { R1: to(EA.p, EA.h, 26, RED1), R2: to(EL.p, EL.h, 14, BLUE1) },
  tip: 'The last one. Two roads in, a pendulum beside the way, an island that rides up and down, a junction, and a steep climb round the engine through its steam. The clock train has to get to the top.',
  pendulum: { at: beside(M20[2], 7.4, 12), h: [-M20[2].h[1], M20[2].h[0]], len: 11.4, amp: 0.3, time: 6.8, r: 1.1 }, drift: [{ ids: drifting(['A1', 'A2']), by: [0, 0.3, 0], time: 12 }],
  vents: [{ id: 'v1', at: toward(2.3, EA.p[1] - 0.2), dir: [E45[0], 0, E45[1]], first: 5, every: 8, len: 2.4, r: 1, reach: 8, push: 2.5 }],
  banks: [leave('R0', HOME, 4.2), leave('S0', V0, 4.2), reach('A1', E1, 4.2), leave('A2', E1b, 4.2), reach('R1', EA, 4.2), reach('R2', EL, 4.2)],
  rocks: [...R20.flatMap(q => q.joints), ...four('d', toward(2.69, 8.5), E45, 0.7, 0.12)],
  islands: [isle(O, X, 14, 5, 1, 231), isle(V0.p, V0.h, 8, 4.8, 1, 232), { c: beside(E1, 0, 0, 4), h: E1.h, la: 4, lw: 5, cut: 2, deep: 6, seed: 233, drift: 0 }, isle(EA.p, EA.h, 15, 5, -1, 234), isle(EL.p, EL.h, 9, 4.8, -1, 235), ...R20.map((q, i) => stone(q.c, q.h, 236 + i)), { c: [EC[0], EC[1] + 9, EC[2]], h: X, la: 2.5, lw: 2.5, deep: 8, seed: 239, wall: 14, spire: true, tower: true }], links: [['A1', 'A2']],
}, { seed: 20 });
ENGINE.views = [look('Two roads in', X20.mid, -0.5, 0.7, 38), look('The engine', Y20.mid, -0.35, 0.7, 40), look('The climb', U20[3], 1, 0.6, 32), ENGINE.views.at(-1)];

// ----- 19: The sky road -----
const S8A = [[2.5, 0, 0.25], [2.5, -10, 0], [2.5, -10, 0.25], [2.5, 0, 0], [2.5, 0, 0.25], [2.5, 10, 0], [2.5, 10, 0.25], [2.5, 0, 0], [2.5, 0, 0]], W8A = walk(HOME, S8A), A8 = W8A.at(-1), A8b = { p: beside(A8, 0, 0, 9), h: A8.h }, S8B = [[2.5, 0, 0], [2.5, 5, 0.25], [2.5, 10, 0.25], [2.5, 10, 0.25], [2.5, 10, 0.25], [2.5, 10, 0.25], [2.5, 15, 0.25], [2.5, 10, 0.25], [2.5, 10, 0.25], [2.5, 10, 0], [2.5, 0, 0], [2.5, 0, 0]], W8B = walk(A8b, S8B), B8 = W8B.at(-1), B8b = { p: beside(B8, 0, 0, 9), h: B8.h }, S8C = S8B.map(([l, t, u]) => [l, -t, -u]), W8C = walk(B8b, S8C), C8 = W8C.at(-1);
const A8r = rock('a', W8A[5], 4), B8r = rock('b', W8B[6], 4), C8r = rock('c', W8C[6], 4), BS = beside(W8B[6], 5.5, 6.5);
const ROAD = dress({
  id: 'w8', rev: 3, updraft: [draft(W8C[4], 7, 2.2), draft(W8A[7], 5.5, -1.5)], budget: 25100, thrifty: 20250, name: 'The sky road', start: 'R0', goal: 'R1', spans: [['R0', 'A1'], ['A2', 'B1'], ['B2', 'R1']], fall: -13, cars: ['buggy', 'truck', 'bus', 'hauler', 'digger', 'ironclad'], ways: [{ a: 'R0', steps: S8A, b: 'A1' }, { a: 'A2', steps: S8B, b: 'B1' }, { a: 'B2', steps: S8C, b: 'R1' }],
  tip: 'Everything at once: gusts, a drifting rock with purple anchors, falling stars, an earthquake at the end, rising and sinking air, and a land ship that weighs more than four trucks.', wind: { every: 9, by: [0, 0, 2.8] }, stars: { first: 9, every: 7, mass: 1.4, at: [W8C[6].p.map((v, i) => i === 1 ? 2 : v)] }, quake: { from: 20, len: 8, by: 5 },
  drift: [{ ids: ['b1', 'b2', 'b3', 'b4'], by: [0.1, 0.35, 0.1], time: 10 }],
  banks: [leave('R0', HOME, 4.6), bank('A1', A8.p, A8.h, { posts: 4.6, inland: 1 }), bank('A2', A8b.p, A8b.h, { posts: 4.6 }), bank('B1', B8.p, B8.h, { posts: 4.6, inland: 1 }), bank('B2', B8b.p, B8b.h, { posts: 4.6 }), bank('R1', C8.p, C8.h, { posts: 4.6, inland: 1 })],
  rocks: [...A8r.joints, ...B8r.joints, ...C8r.joints, ...four('t', BS, X, 0.7, 0.7)],
  islands: [isle(O, X, 14, 5.5, 1, 111), { c: at(A8.p, A8.h, 4.5, 0), h: A8.h, la: 4.5, lw: 5.5, cut: 2, deep: 7, seed: 112 }, { c: at(B8.p, B8.h, 4.5, 0), h: B8.h, la: 4.5, lw: 5.5, cut: 2, deep: 7, seed: 113 }, isle(C8.p, C8.h, 14, 5.5, -1, 114), stone(A8r.c, A8r.h, 115), stone(B8r.c, B8r.h, 116, { drift: 0 }), stone(C8r.c, C8r.h, 117), spire(BS, 118, 8)],
  lead, links: [['A1', 'A2'], ['B1', 'B2']], tail: tail(C8.p, C8.h), park: 25,
}, { seed: 8 });

export const WORLD = { id: 'sky', name: 'The Brass Isles', money: 'cogs', blurb: 'Floating islands, brass and steam' };
// Every level keeps its own number, out of the twenty this world gets. no: where it stands. The ones in between are still being built
export const PLACES = 20, PARTS_OF = [[1, 'The green isles'], [6, 'The brass works'], [11, 'The storm front'], [16, 'The great machines']];
// Every five levels are more steampunk: 1 green islands, 2 walled in with brick and brass, 3 mostly iron, 4 machines without any rock
export const stageOf = no => Math.max(1, Math.min(4, Math.ceil(no / 5)));
export const WORLDS = [[BEND, 1], [SKY1, 2], [WIND, 3], [RISE, 4], [WHEEL, 5], [LANE, 6], [STEAM, 7], [TICK, 8], [LEAP, 9], [TOWER, 10], [STARS, 11], [BAY, 12], [THUNDER, 13], [STEPS, 14], [PIRATE, 15], [HORSES, 16], [GRAND, 17], [FERRY, 18], [ROAD, 19], [ENGINE, 20]].map(([l, no]) => Object.assign(l, { no, loot: GEARS[l.id], sky: no < 6 ? 'morning' : no < 11 ? 'gold' : no < 16 ? 'storm' : 'night' }));

// The map of the world: twenty islands in a winding row, joined by plank bridges. Finished ones fly a flag, and the ones to come are bare rock
const SPOTS = Array.from({ length: PLACES }, (_, i) => [i * 9.5 - 90, i * 0.45 - 3, Math.sin(i * 1.15) * 7]);
export const ISLES = done => {
  const spots = WORLDS.map(l => SPOTS[l.no - 1]), h = [[1, 0], [S, S], [S, -S]], built = new Set(WORLDS.map(l => l.no - 1)), mine = SPOTS.filter((_, i) => built.has(i));
  return { id: 'isles', fall: -14, cars: [], joints: [], solid: [], spots, trees: mine.flatMap(([x, y, z], i) => [[x - 2.2, y, z - 1.8, 1], [x + 2, y, z - 2.2, 0.8 + (i % 3) * 0.15]]), flags: spots.flatMap(([x, y, z], i) => done[i] ? [[x + 1.9, y, z + 0.6, 0xe4432f]] : []),
    islands: SPOTS.map((c, i) => built.has(i) ? { c, h: h[i % 3], la: 3.6, lw: 3.1, deep: 4 + i % 3, seed: 200 + i } : { c: [c[0], c[1] - 0.8, c[2]], h: h[i % 3], la: 2.3, lw: 2, deep: 3, seed: 200 + i, bare: true }), works: SPOTS.filter((_, i) => !built.has(i)).map(([x, y, z]) => [x, y - 0.8, z]),
    planks: SPOTS.slice(1).flatMap((b, i) => { const a = SPOTS[i]; if (!built.has(i) || !built.has(i + 1)) return []; const d = Math.hypot(b[0] - a[0], b[2] - a[2]), u = (b[0] - a[0]) / d, w = (b[2] - a[2]) / d; return [[[a[0] + u * 3.3, a[1], a[2] + w * 3.3], [b[0] - u * 3.3, b[1], b[2] - w * 3.3]]]; }),
    far: Array.from({ length: 22 }, (_, i) => [i * 9.5 - 100, -9 + (i * 5) % 7, i % 2 ? -26 - (i * 7) % 12 : 22 + (i * 5) % 9, 2.5 + (i * 3) % 4, 240 + i]), sun: [0, 0, 0, 46], wide: 100, views: [{ name: 'Map', az: 0.12, el: 0.62, d: 48, x: 0, y: 0, z: 0 }] };
};
