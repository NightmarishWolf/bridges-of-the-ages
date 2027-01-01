// The maps of Bridges: Worlds. Everything is in metres: x and z lie flat, y is up, and a heading [x, z] is the way the road runs.
// Rows are road edges: l and r are the joints left and right when you drive the way the row points.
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

// ----- 1: one curve between two islands -----
const MID = [5.66, -3.5, 2.34];
export const BEND = make({
  id: 'w1', name: 'Round the bend', start: 'R0', goal: 'R1', spans: [['R0', 'R1']], fall: -7, cars: ['truck'], budget: 1700, thrifty: 1050,
  tip: 'Curve a road to the other island and get the truck across. Joints can go anywhere, in every direction.',
  banks: [bank('R0', [0, 0, 0], [1, 0], { posts: 3.6 }), bank('R1', [8, 1, 8], [0, 1], { posts: 3.6, inland: 1 })], rocks: four('m', MID, [S, S], 0.8, 0.8),
  islands: [{ c: [-6.5, 0, 0], h: [1, 0], la: 6.5, lw: 5, cut: 1, deep: 6.5, seed: 4 }, { c: [8, 1, 14.5], h: [0, 1], la: 6.5, lw: 5, cut: -1, deep: 7, seed: 9 }, { c: MID, h: [S, S], la: 1.5, lw: 1.5, deep: 3, seed: 21, wall: 0.8 }],
  lead: [[-20, 0, 0], [-5, 0, 0]], links: [], tail: [[8, 1, 12], [8, 1, 40]], park: 11,
  views: [{ name: 'The bend', az: -0.72, el: 0.78, d: 25, x: 4.6, y: -0.2, z: 3.2 }, { name: 'Far side', az: 2.4, el: 0.7, d: 25, x: 4.6, y: -0.2, z: 3.2 }],
  trees: [[-10, 0, -3.4, 1.3], [-7.2, 0, 3.6, 0.9], [-3.4, 0, -3.9, 1], [-11.5, 0, 3.2, 1.1], [4.6, 1, 17.5, 1.25], [11.4, 1, 12, 0.95], [11.6, 1, 18.5, 1.2], [4.4, 1, 12.4, 0.8]], flag: [10.6, 1, 11],
  far: [[-17, -5, -16, 3, 31], [23, -3, -9, 2.6, 32], [-12, 3, -30, 4.5, 33], [27, 6, 13, 2.2, 34], [14, -8, -32, 5, 35], [-20, -7, 15, 2.4, 36]], sun: [4, 0, 4, 19], broom: [[5.1, 1, 17.95], [4.75, 1.95, 17.6]],
});

// ----- 2: First flight -----
// A short hop over a steady rock to the middle island, then a climb that curls around a spire to the high island, past a rock that drifts
const M1 = [22 - 7 * S, 1, -5 - 7 * S], M0 = [M1[0] - 8.5 * S, 1, M1[2] + 8.5 * S], HIGH = [29, 4.5, -5], SPIRE = [22, 7.5, -5], R1 = [5.9, -2.8, -0.9], R2 = [24.9, -1.2, -12], along2 = [0.924, 0.383];
export const SKY1 = make({
  id: 'w2', name: 'First flight', start: 'R0', goal: 'R1', spans: [['R0', 'M0'], ['M1', 'R1']], fall: -11, cars: ['buggy', 'truck', 'hauler'], budget: 3800, thrifty: 2900,
  tip: 'The rock with purple anchors drifts, so stiff wood tied to it snaps. Balloons hold up what nothing else reaches.',
  banks: [bank('R0', [0, 0, 0], [1, 0], { posts: 3.6 }), bank('M0', M0, [S, -S]), bank('M1', M1, [S, -S], { posts: 3.6 }), bank('R1', HIGH, [0, 1], { posts: 3.2, inland: 1 })],
  rocks: [...four('a', R1, [0.94, -0.34], 0.8, 0.8), ...four('b', R2, along2, 0.8, 0.8), ...four('t', SPIRE, [1, 0], 0.7, 0.7)],
  islands: [
    { c: [-8.5, 0, 0], h: [1, 0], la: 8.5, lw: 5.5, cut: 1, deep: 8, seed: 4 }, { c: [(M0[0] + M1[0]) / 2, 1, (M0[2] + M1[2]) / 2], h: [S, -S], la: 4.25, lw: 5.5, cut: 2, deep: 7, seed: 12 }, { c: [29, 4.5, 4], h: [0, 1], la: 9, lw: 5.5, cut: -1, deep: 9, seed: 9 },
    { c: SPIRE, h: [1, 0], la: 1.35, lw: 1.35, deep: 7, seed: 51, wall: 7, spire: true }, { c: R1, h: [0.94, -0.34], la: 1.5, lw: 1.5, deep: 3, seed: 21, wall: 0.8 }, { c: R2, h: along2, la: 1.5, lw: 1.5, deep: 3, seed: 23, wall: 0.8, drift: 0 },
  ],
  // Rocks that drift: the anchors on them move this far each way, and there and back takes this many seconds
  drift: [{ ids: ['b1', 'b2', 'b3', 'b4'], by: [0.12, 0.35, 0], time: 9 }],
  lead: [[-24, 0, 0], [-5, 0, 0]], links: [['M0', 'M1']], tail: [[29, 4.5, -1], [29, 4.5, 60]], park: 15,
  views: [{ name: 'First gap', az: -0.25, el: 0.62, d: 26, x: 5.5, y: -0.4, z: -1.6 }, { name: 'The climb', az: 0.75, el: 0.6, d: 29, x: 23.5, y: 2, z: -8 }, { name: 'Whole map', az: 0.05, el: 0.72, d: 57, x: 13, y: 0, z: -3 }],
  trees: [[-13, 0, -3.8, 1.3], [-8.2, 0, 4, 0.9], [-3.6, 0, -4.3, 1.05], [-14.5, 0, 3.6, 1.15], [-4.2, 0, 4.4, 0.8], [11, 1, -8.6, 1.1], [16.6, 1, -4.6, 0.95], [25, 4.5, 8, 1.25], [32.6, 4.5, 2, 0.95], [32.8, 4.5, 9.5, 1.2], [25, 4.5, 1.2, 0.8]], flag: [31.6, 4.5, -1],
  far: [[-20, -6, -20, 3.4, 31], [42, -2, -14, 3, 32], [4, 4, -36, 5, 33], [45, 9, 12, 2.6, 34], [24, -9, -38, 5.5, 35], [-22, -8, 18, 2.8, 36], [13, -11, 16, 2.6, 37]], sun: [13, 0, -3, 30],
  broom: [[-15.3, 0, 4.25], [-15, 0.95, 3.95]],
});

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

// ----- 3: Crosswind -----
const W3 = arc(O, X, 0, 18, 1);
const WIND = dress({
  id: 'w3', budget: 2700, thrifty: 2100, name: 'Crosswind', start: 'R0', goal: 'R1', spans: [['R0', 'R1']], fall: -10, cars: ['buggy', 'bus', 'truck'],
  tip: 'Gusts push hard from one side. Tie the road to the rocks left and right of it, not only to the ones below.', wind: { first: 3, every: 6, len: 2.6, by: [0, 0, 8] },
  banks: [bank('R0', O, X, { posts: 3.6 }), bank('R1', W3.p, W3.h, { posts: 3.6, inland: 1 })], rocks: [...four('a', [6.5, -2.6, -6.5], X, 0.8, 0.8), ...four('b', [11.5, -2.2, 6.5], X, 0.8, 0.8)],
  islands: [isle(O, X, 9, 5.5, 1, 61), isle(W3.p, W3.h, 9, 5.5, -1, 62), stone([6.5, -2.6, -6.5], X, 63), stone([11.5, -2.2, 6.5], X, 64)], lead, links: [], tail: tail(W3.p, W3.h), park: 15,
}, { seed: 3 });

// ----- 4: Hold it down -----
const W4 = arc(O, X, Math.PI / 3, 18, -1.5), UPAT = arc(O, X, Math.PI / 6, 9, 0).p;
const RISE = dress({
  id: 'w4', budget: 2900, thrifty: 2300, name: 'Hold it down', start: 'R0', goal: 'R1', spans: [['R0', 'R1']], fall: -12, cars: ['buggy', 'truck', 'hauler', 'buggy'],
  tip: 'Warm air rises here, strong enough to lift the road away. Tie it down to the rocks below.', updraft: [{ c: [UPAT[0], UPAT[2]], r: 6.5, up: 2.8 }],
  banks: [bank('R0', O, X, { posts: 3.2 }), bank('R1', W4.p, W4.h, { posts: 3.2, inland: 1 })], rocks: [...four('a', [5, -5, 3], X, 0.8, 0.8), ...four('b', [12.6, -5.4, 1.6], W4.h, 0.8, 0.8)],
  islands: [isle(O, X, 10.5, 5.5, 1, 71), isle(W4.p, W4.h, 10.5, 5.5, -1, 72), stone([5, -5, 3], X, 73), stone([12.6, -5.4, 1.6], W4.h, 74)], lead, links: [], tail: tail(W4.p, W4.h), park: 18,
}, { seed: 4 });

// ----- 5: The slow wheel -----
// The only rock in the middle sits on the rim of a big brass gear, and goes round with it in a slow circle
const TURN9 = 0.5, W9 = arc(O, X, TURN9, 20, 1), HALF9 = arc(O, X, TURN9 / 2, 10, 0), RIM = [HALF9.p[0], -3.2, HALF9.p[2]];
const WHEEL = dress({
  id: 'w9', budget: 2700, thrifty: 2100, name: 'The slow wheel', start: 'R0', goal: 'R1', spans: [['R0', 'R1']], fall: -11, cars: ['penny', 'penny', 'buggy', 'penny'],
  tip: 'The only rock sits on a turning gear. Let a counterweight on a pulley keep the rope tight, or leave the rock alone.',
  drift: [{ ids: ['a1', 'a2', 'a3', 'a4'], by: [0.45 * HALF9.h[0], 0, 0.45 * HALF9.h[1]], and: [0, 0.45, 0], time: 14 }], gears: [{ c: [RIM[0], RIM[1] - 2.95, RIM[2]], h: HALF9.h, r: 2.6, time: 14 }],
  banks: [bank('R0', O, X, { posts: 4.2 }), bank('R1', W9.p, W9.h, { posts: 4.2, inland: 1 })], rocks: four('a', RIM, HALF9.h, 0.8, 0.8),
  islands: [isle(O, X, 10, 5.5, 1, 121), isle(W9.p, W9.h, 10, 5.5, -1, 122), stone(RIM, HALF9.h, 123, { drift: 0, rod: 3.4 })], lead, links: [], tail: tail(W9.p, W9.h), park: 15,
}, { seed: 9 });

// ----- 6: The airship lane -----
const W5 = arc(O, X, 0, 15, 0);
const LANE = dress({
  id: 'w5', budget: 3300, thrifty: 2650, name: 'The airship lane', start: 'R0', goal: 'R1', spans: [['R0', 'R1']], fall: -10, cars: ['truck', 'bus', 'buggy'],
  tip: 'An airship crosses first. Split a road joint in the middle, and hang each half from winches so that it swings up out of the way.', lift: true, ship: { c: [7.5, 1.5, 0], h: [0, 1], l: 3.4, r: 1.5 },
  banks: [bank('R0', O, X, { posts: 8 }), bank('R1', W5.p, W5.h, { posts: 8, inland: 1 })], rocks: [],
  islands: [isle(O, X, 9, 5.5, 1, 81), isle(W5.p, W5.h, 9, 5.5, -1, 82)], lead, links: [], tail: tail(W5.p, W5.h), park: 15,
}, { seed: 5 });

// ----- 7: Under pressure -----
const W10 = arc(O, X, 0, 18, 0);
const STEAM = dress({
  id: 'w10', budget: 3500, thrifty: 2800, name: 'Under pressure', start: 'R0', goal: 'R1', spans: [['R0', 'R1']], fall: -11, cars: ['steamer', 'truck', 'steamer'],
  tip: 'A bigger ship. Open the road with winches, or lead a steam pipe from the boiler to pistons: steam makes them quick and strong.', lift: true, ship: { c: [9, 1.9, 0], h: [0, 1], l: 4.6, r: 2.05 },
  banks: [bank('R0', O, X, { posts: 9.5 }), bank('R1', W10.p, W10.h, { posts: 9.5, inland: 1 })], rocks: [...four('a', [1.5, -4.5, -5], X, 0.8, 0.8), ...four('b', [16.5, -4.5, 5], X, 0.8, 0.8)],
  islands: [isle(O, X, 10, 5.5, 1, 131), isle(W10.p, W10.h, 10, 5.5, -1, 132), stone([1.5, -4.5, -5], X, 133), stone([16.5, -4.5, 5], X, 134)], lead, links: [], tail: tail(W10.p, W10.h), park: 17,
}, { seed: 10 });

// ----- 8: Tick tock -----
// Two roads to one flag, and a clock's pendulum that swings straight through the short way
const from = (row, p, h, cars, wait) => ({ row, p, h, lead: [at(p, h, -40, 0), at(p, h, -5, 0)], cars, wait }), to = (p, h, park, color) => ({ tail: tail(p, h), park, color }), RED1 = 0xe4432f, BLUE1 = 0x2f7fc1, GOLD1 = 0xf2b632;
const T0 = [0, 0, 0], T1 = [0, 0, 16], TG = [29, 0.5, 8];
const TICK = dress({
  id: 'w11', budget: 12000, thrifty: 9600, name: 'Tick tock', start: 'R0', goal: 'R1', spans: [['R0', 'R1'], ['S0', 'R1']], fall: -12,
  starts: [from('R0', T0, X, [['steamer', 'R1'], ['bus', 'R1']]), from('S0', T1, X, [['steamer', 'R1'], ['buggy', 'R1']], 3)], ends: { R1: to(TG, X, 24, RED1) },
  tip: 'Two roads, one flag. Lead both round the pendulum, and let them meet on a junction in front of the far island.', pendulum: { at: [12, 12, 8], h: [0, 1], len: 11, amp: 0.46, time: 6.5, r: 1.15 },
  banks: [bank('R0', T0, X, { posts: 3.8 }), bank('S0', T1, X, { posts: 3.8 }), bank('R1', TG, X, { posts: 3.8, inland: 1 })], rocks: [...four('a', [9.5, -3.2, -0.5], X, 0.8, 0.8), ...four('b', [9.5, -3.2, 16.5], X, 0.8, 0.8), ...four('c', [19.5, -3.4, 0.5], [S, S], 0.8, 0.8), ...four('d', [19.5, -3.4, 15.5], [S, -S], 0.8, 0.8), ...four('e', [22.5, -4.6, 8], X, 0.8, 0.8)],
  islands: [isle(T0, X, 9.5, 5, 1, 141), isle(T1, X, 9.5, 5, 1, 142), isle(TG, X, 13, 5.5, -1, 143), stone([9.5, -3.2, -0.5], X, 144), stone([9.5, -3.2, 16.5], X, 145), stone([19.5, -3.4, 0.5], [S, S], 146), stone([19.5, -3.4, 15.5], [S, -S], 147), stone([22.5, -4.6, 8], X, 148)], links: [],
}, { seed: 11 });
TICK.views = [{ name: 'Front road', az: -0.5, el: 0.65, d: 34, x: 12, y: 0, z: 2 }, { name: 'Back road', az: 2.6, el: 0.65, d: 34, x: 12, y: 0, z: 14 }, { name: 'Junction', az: 0.7, el: 0.7, d: 26, x: 20, y: 0, z: 8 }, TICK.views.at(-1)];

// ----- 9: Leap of faith -----
const W6 = arc(O, X, 0, 19, -2.5);
const LEAP = dress({
  id: 'w6', budget: 2800, thrifty: 2150, name: 'Leap of faith', start: 'R0', goal: 'R1', spans: [['R0', 'R1']], fall: -13, cars: ['buggy', 'truck', 'buggy'],
  tip: 'Nothing can be built in the red zone, so they jump it. Build a landing from the far island towards them, lower than the take-off.', leap: 'R0', speed: 9.5, zones: [{ c: [3, 0, 0], s: [2.8, 12, 9] }],
  ramps: [[[-6, 0, -1.9], [-6, 0, 1.9], [0, 1.1, -1.9], [0, 1.1, 1.9]]], queue: -9,
  banks: [bank('R0', [0, 1.1, 0], X), bank('R1', W6.p, W6.h, { posts: 3.6, inland: 1 })], rocks: four('a', [10, -5.6, 0], X, 0.8, 1.2),
  islands: [isle(O, X, 13.5, 5.5, 1, 91), isle(W6.p, W6.h, 11, 5.5, -1, 92), stone([10, -5.6, 0], X, 93, { lw: 1.9 })], lead, links: [], tail: tail(W6.p, W6.h), park: 18,
}, { seed: 6 });
LEAP.views = [{ ...LEAP.views[0], name: 'The gap', d: 27, x: 10, y: -1.5, z: 0, az: -0.3, el: 0.5 }, LEAP.views[0]];

// ----- 10: The clock tower -----
// A quarter turn up round the tower to a junction. Trucks leave there, and the tram goes on to the top
const C1 = [16.6, 3, 10.6], C2 = [0, 5.5, 21.2], face = (k, p, h) => four(k, p, h, 0.7, 0.12), EAST = [1, 0];
const TOWER = dress({
  id: 'w12', budget: 8200, thrifty: 6600, name: 'The clock tower', start: 'R0', goal: 'R2', spans: [['R0', 'R1'], ['R1', 'R2']], fall: -12,
  starts: [from('R0', O, X, [['truck', 'R1'], ['tram', 'R2'], ['buggy', 'R1']])], ends: { R1: to(C1, EAST, 17, BLUE1), R2: to(C2, [-1, 0], 17, RED1) },
  tip: 'One road in, two flags: the trucks leave halfway up, the tram goes to the top. A junction parts them. Keep clear of the steam, or hold the road well.',
  vents: [{ id: 'v1', at: [2.1, 1.9, 5.9], dir: [S, 0, -S], first: 3, every: 7, len: 2.4, r: 1, reach: 7.5, push: 5 }, { id: 'v2', at: [2.1, 5.6, 16.1], dir: [S, 0, S], first: 6, every: 7, len: 2.4, r: 1, reach: 7.5, push: 5 }],
  banks: [bank('R0', O, X, { posts: 3.8 }), bank('R1', C1, EAST, { posts: 3.8, inland: 1 }), bank('R2', C2, [-1, 0], { posts: 3.8, inland: 1 })],
  rocks: [...face('c', [2, 5, 7.6], [S, S]), ...face('d', [3, 8, 11], [0, 1]), ...face('e', [2, 10.5, 14.4], [S, -S]), ...four('a', [7.4, -3, 1], [S, S], 0.8, 0.8), ...four('b', [9, -1.8, 11.5], X, 0.8, 0.8), ...four('f', [7.6, 0.6, 21], [S, -S], 0.8, 0.8)],
  islands: [isle(O, X, 11, 5, 1, 151), isle(C1, EAST, 10, 5.5, -1, 152), isle(C2, [-1, 0], 11, 5.5, -1, 153), { c: [0, 12, 11], h: X, la: 2.6, lw: 2.6, deep: 8, seed: 154, wall: 15, spire: true, tower: true }, stone([7.4, -3, 1], [S, S], 155), stone([9, -1.8, 11.5], X, 156), stone([7.6, 0.6, 21], [S, -S], 157)], links: [],
}, { seed: 12 });
TOWER.views = [{ name: 'The climb', az: 0.5, el: 0.6, d: 33, x: 6, y: 1.5, z: 6 }, { name: 'To the top', az: 2.2, el: 0.6, d: 33, x: 6, y: 3.5, z: 16 }, TOWER.views.at(-1)];

// ----- 11: Falling stars -----
const TURN7 = Math.PI * 1.5, R7 = 36 / TURN7, W7 = arc(O, X, TURN7, 36, 6), EYE = [0, 9, R7];
const around = (k, a, y) => four(k, [EYE[0] + Math.sin(a) * 1.2, y, EYE[2] - Math.cos(a) * 1.2], [Math.cos(a), Math.sin(a)], 0.6, 0.15), onArc = (a, r, y) => [EYE[0] + Math.sin(a) * r, y, EYE[2] - Math.cos(a) * r];
const STARS = dress({
  id: 'w7', budget: 6500, thrifty: 5300, name: 'Falling stars', start: 'R0', goal: 'R1', spans: [['R0', 'R1']], fall: -12, cars: ['buggy', 'truck', 'bus', 'truck'],
  tip: 'Wind the road up around the spire. Stars fall on the rings, and a hit has to go somewhere, so give those spots more than one support.', stars: { first: 4, every: 5, mass: 1.4, at: [1.2, 3.4, 2.3].map(a => onArc(a, R7, a / TURN7 * 6)) },
  banks: [bank('R0', O, X, { posts: 3.6 }), bank('R1', W7.p, W7.h, { posts: 3.6, inland: 1 })], rocks: [...[0.7, 1.9, 3.1, 4.2].flatMap((a, i) => around('cdef'[i], a, a / TURN7 * 6 + 3.5)), ...four('a', onArc(1.3, 8.9, -2.6), [Math.cos(1.3), Math.sin(1.3)], 0.8, 0.8), ...four('b', onArc(2.9, 8.9, -0.8), [Math.cos(2.9), Math.sin(2.9)], 0.8, 0.8)],
  islands: [isle(O, X, 10, 5, 1, 101), isle(W7.p, W7.h, 11, 5, -1, 102), spire([0, 9.6, R7], 103, 11, 1.2), stone(onArc(1.3, 8.9, -2.6), [Math.cos(1.3), Math.sin(1.3)], 104), stone(onArc(2.9, 8.9, -0.8), [Math.cos(2.9), Math.sin(2.9)], 105)], lead, links: [], tail: tail(W7.p, W7.h), park: 18,
}, { seed: 7 });

STARS.views = [{ name: 'The spiral', az: 1.68, el: 0.85, d: 32, x: 0, y: 2.5, z: 7 }, { name: 'Far side', az: 0.12, el: 0.8, d: 33, x: 1, y: 2.5, z: 7 }, STARS.views.at(-1)];

// ----- 12: Propeller bay -----
// Three islands round one junction, no rock to lean on beyond it, and wind that blows first from one side and then from the other
const B1 = [13, 0.5, -13], B2 = [26, 0.5, 0], B3 = [13, 0.5, 13];
const BAY = dress({
  id: 'w13', budget: 9500, thrifty: 7600, name: 'Propeller bay', start: 'R0', goal: 'R2', spans: [['R0', 'R2'], ['R0', 'R1'], ['R0', 'R3']], fall: -12,
  starts: [from('R0', O, X, [['steamer', 'R1'], ['hauler', 'R2'], ['steamer', 'R3']])], ends: { R1: to(B1, [0, -1], 15, BLUE1), R2: to(B2, X, 15, RED1), R3: to(B3, [0, 1], 15, GOLD1) },
  tip: 'Three flags, one junction, and wind that keeps changing sides. Propellers can push back, and balloons hold up what nothing else reaches.', wind: { first: 3, every: 5, len: 2.6, by: [0, 0, 5], turn: true },
  banks: [bank('R0', O, X, { posts: 4.2 }), bank('R1', B1, [0, -1], { posts: 4.2, inland: 1 }), bank('R2', B2, X, { posts: 4.2, inland: 1 }), bank('R3', B3, [0, 1], { posts: 4.2, inland: 1 })], rocks: four('a', [9.2, -4.2, 0], X, 0.9, 0.9),
  islands: [isle(O, X, 11, 5, 1, 161), isle(B1, [0, -1], 9.5, 5, -1, 162), isle(B2, X, 9.5, 5, -1, 163), isle(B3, [0, 1], 9.5, 5, -1, 164), stone([9.2, -4.2, 0], X, 165)], links: [],
}, { seed: 13 });
BAY.views = [{ name: 'Junction', az: -0.6, el: 0.75, d: 38, x: 12, y: 0, z: 0 }, { name: 'Far side', az: 2.5, el: 0.7, d: 38, x: 13, y: 0, z: 0 }, BAY.views.at(-1)];

// ----- 13: Thunderhead -----
const W14 = arc(O, X, 0.8, 24, 2), HALF14 = arc(O, X, 0.4, 12, 0);
const THUNDER = dress({
  id: 'w14', budget: 5200, thrifty: 4200, name: 'Thunderhead', start: 'R0', goal: 'R1', spans: [['R0', 'R1']], fall: -12, cars: ['bus', 'truck', 'steamer'],
  tip: 'Lightning strikes the highest joint with metal on it, and breaks what hangs there. Fly a balloon from a single cable, higher than all the rest: it takes the strike without harm.', lightning: { first: 4, every: 5 },
  banks: [bank('R0', O, X, { posts: 4.6 }), bank('R1', W14.p, W14.h, { posts: 4.6, inland: 1 })], rocks: four('a', [HALF14.p[0], -4, HALF14.p[2]], HALF14.h, 0.8, 0.8),
  islands: [isle(O, X, 10, 5.5, 1, 171), isle(W14.p, W14.h, 10.5, 5.5, -1, 172), stone([HALF14.p[0], -4, HALF14.p[2]], HALF14.h, 173)], lead, links: [], tail: tail(W14.p, W14.h), park: 17,
}, { seed: 14 });

// ----- 14: Heavy steps -----
const W15 = arc(O, X, 0, 27.5, 0.5);
const STEPS = dress({
  id: 'w15', budget: 6600, thrifty: 5300, name: 'Heavy steps', start: 'R0', goal: 'R1', spans: [['R0', 'R1']], fall: -12, cars: ['walker', 'walker'],
  tip: 'Every step of a brass walker hits the road like a hammer. Spread the blows, or keep a joint calm with a gyroscope or a shock absorber.',
  banks: [bank('R0', O, X, { posts: 5 }), bank('R1', W15.p, W15.h, { posts: 5, inland: 1 })], rocks: [...four('a', [9, -5, 1], X, 0.8, 0.8), ...four('b', [18, -5, -1], X, 0.8, 0.8)],
  islands: [isle(O, X, 9, 5.5, 1, 181), isle(W15.p, W15.h, 9, 5.5, -1, 182), stone([9, -5, 1], X, 183), stone([18, -5, -1], X, 184)], lead, links: [], tail: tail(W15.p, W15.h), park: 14,
}, { seed: 15 });

// ----- 15: Sky pirates -----
const P1 = [13, 0, -14], PG = [27, 0.5, 0];
const PIRATE = dress({
  id: 'w16', budget: 7100, thrifty: 5700, name: 'Sky pirates', start: 'R0', goal: 'R1', spans: [['R0', 'R1'], ['S0', 'R1']], fall: -12,
  starts: [from('R0', O, X, [['tram', 'R1']]), from('S0', P1, [0, 1], [['steamer', 'R1'], ['steamer', 'R1']], 4)], ends: { R1: to(PG, X, 23, RED1) },
  tip: 'Pirates fire at the side of the road where the red rings are. Build so that it still stands with a few pieces missing.', pirates: { from: [-2, 1.5, 15], to: [29, 1.5, 15], time: 24, first: 3, every: 3.5, mass: 1, speed: 22, at: [[5, -0.6, 1.6], [13, -0.6, 3], [21, -0.4, 1.6]] },
  banks: [bank('R0', O, X, { posts: 4.2 }), bank('S0', P1, [0, 1], { posts: 4.2 }), bank('R1', PG, X, { posts: 4.2, inland: 1 })], rocks: [...four('a', [5.5, -4.2, -1], X, 0.8, 0.8), ...four('e', [13, -4.8, 0], X, 0.9, 0.9), ...four('b', [21, -4.2, -1], X, 0.8, 0.8)],
  islands: [isle(O, X, 9.5, 5, 1, 191), isle(P1, [0, 1], 9.5, 5, 1, 192), isle(PG, X, 13, 5.5, -1, 193), stone([5.5, -4.2, -1], X, 194), stone([13, -4.8, 0], X, 195), stone([21, -4.2, -1], X, 196)], links: [],
}, { seed: 16 });
PIRATE.views = [{ name: 'Junction', az: -0.5, el: 0.7, d: 37, x: 13, y: 0, z: -2 }, { name: 'Pirate side', az: 0.3, el: 0.35, d: 37, x: 13, y: 0, z: 0 }, PIRATE.views.at(-1)];

// ----- 16: The carousel -----
// Two islands ride up and down like the horses of a carousel, one up while the other is down
const H1 = [9, 0, 0], H1b = [17, 0, 0], H2 = [27, 0, 0], H2b = [35, 0, 0], HG = [44, 0, 0], drifting = (rows, ids = []) => [...rows.flatMap(r => bank(r, O, X, { posts: 1 }).joints.map(j => j.id)), ...ids];
const HORSES = dress({
  id: 'w17', budget: 7300, thrifty: 5900, name: 'The carousel', start: 'R0', goal: 'R1', spans: [['R0', 'A1'], ['A2', 'B1'], ['B2', 'R1']], fall: -12, cars: ['steamer', 'penny', 'penny', 'steamer'],
  tip: 'The two middle islands go up and down. A frame that holds on to an island only at the edge of its road can tilt along. One that is tied to the posts below as well gets torn.',
  drift: [{ ids: drifting(['A1', 'A2']), by: [0, 0.35, 0], time: 11 }, { ids: drifting(['B1', 'B2']), by: [0, -0.35, 0], time: 11 }],
  banks: [bank('R0', O, X, { posts: 3.8 }), bank('A1', H1, X, { posts: 3.8, inland: 1 }), bank('A2', H1b, X, { posts: 3.8 }), bank('B1', H2, X, { posts: 3.8, inland: 1 }), bank('B2', H2b, X, { posts: 3.8 }), bank('R1', HG, X, { posts: 3.8, inland: 1 })], rocks: [],
  islands: [isle(O, X, 10, 5.5, 1, 201), { c: [13, 0, 0], h: X, la: 4, lw: 5, cut: 2, deep: 6, seed: 202, drift: 0 }, { c: [31, 0, 0], h: X, la: 4, lw: 5, cut: 2, deep: 6, seed: 203, drift: 1 }, isle(HG, X, 10, 5.5, -1, 204)], lead, links: [['A1', 'A2'], ['B1', 'B2']], tail: tail(HG, X), park: 17,
}, { seed: 17 });

// ----- 17: Grand junction -----
const N1 = [11, 0, -13], GE = [33, 0.5, 0], GN = [22, 0.5, -13], GS = [22, 0.5, 13], S2 = [11, 0, 13];
const GRAND = dress({
  id: 'w18', budget: 14500, thrifty: 11800, name: 'Grand junction', start: 'R0', goal: 'R1', spans: [['R0', 'R1'], ['S0', 'R3'], ['U0', 'R2']], fall: -12,
  starts: [from('R0', O, X, [['tram', 'R1']]), from('S0', N1, [0, 1], [['truck', 'R3'], ['truck', 'R3']], 2), from('U0', S2, [0, -1], [['penny', 'R2'], ['penny', 'R2'], ['penny', 'R2']], 5)], ends: { R1: to(GE, X, 13, RED1), R2: to(GN, [0, -1], 13, BLUE1), R3: to(GS, [0, 1], 15, GOLD1) },
  tip: 'Three roads in, three flags, and every way crosses the others. Let them share a road between two junctions, or lead one over the other.',
  banks: [bank('R0', O, X, { posts: 4 }), bank('S0', N1, [0, 1], { posts: 4 }), bank('U0', S2, [0, -1], { posts: 4 }), bank('R1', GE, X, { posts: 4, inland: 1 }), bank('R2', GN, [0, -1], { posts: 4, inland: 1 }), bank('R3', GS, [0, 1], { posts: 4, inland: 1 })], rocks: [...four('a', [11, -4.6, 0], X, 0.9, 0.9), ...four('b', [22, -4.4, 0], X, 0.9, 0.9)],
  islands: [isle(O, X, 10, 5, 1, 211), isle(N1, [0, 1], 9, 4.8, 1, 212), isle(S2, [0, -1], 9, 4.8, 1, 213), isle(GE, X, 9.5, 5, -1, 214), isle(GN, [0, -1], 9.5, 4.8, -1, 215), isle(GS, [0, 1], 10, 4.8, -1, 216), stone([11, -4.6, 0], X, 217), stone([22, -4.4, 0], X, 218)], links: [],
}, { seed: 18 });
GRAND.views = [{ name: 'Both junctions', az: -0.5, el: 0.85, d: 46, x: 16.5, y: 0, z: 0 }, { name: 'Far side', az: 2.6, el: 0.7, d: 44, x: 16.5, y: 0, z: 0 }, GRAND.views.at(-1)];

// ----- 18: The sky ferry -----
const W19 = arc(O, X, 0, 35, 0), GEAR1 = [11.5, -3.4, 0], GEAR2 = [23.5, -3.4, 0];
const FERRY = dress({
  id: 'w19', budget: 10000, thrifty: 8100, name: 'The sky ferry', start: 'R0', goal: 'R1', spans: [['R0', 'R1']], fall: -13, cars: ['hauler', 'walker'],
  tip: 'A very wide gap, and both rocks in it go round on gears. Hang a long bridge from cables and balloons, or build a ferry: a loose piece of road with propellers and stop signs.',
  drift: [{ ids: ['a1', 'a2', 'a3', 'a4'], by: [0.5, 0, 0], and: [0, 0.5, 0], time: 12 }, { ids: ['b1', 'b2', 'b3', 'b4'], by: [-0.5, 0, 0], and: [0, 0.5, 0], time: 12 }], gears: [GEAR1, GEAR2].map((c, i) => ({ c: [c[0], c[1] - 2.9, 0], h: X, r: 3.2, time: i ? -12 : 12 })),
  banks: [bank('R0', O, X, { posts: 9 }), bank('R1', W19.p, W19.h, { posts: 9, inland: 1 })], rocks: [...four('a', GEAR1, X, 0.8, 0.8), ...four('b', GEAR2, X, 0.8, 0.8)],
  islands: [isle(O, X, 9.5, 5.5, 1, 221), isle(W19.p, W19.h, 10, 5.5, -1, 222), stone(GEAR1, X, 223, { drift: 0, rod: 3.4 }), stone(GEAR2, X, 224, { drift: 1, rod: 3.4 })], lead, links: [], tail: tail(W19.p, W19.h), park: 15,
}, { seed: 19 });

// ----- 20: The great engine -----
const E1 = [25, 0, 0], E1b = [33, 0, 0], V0 = [11, 0, -13], EL = [39, 0.5, -13], EA = arc([42, 0, 0], X, Math.PI / 2, 14.14, 2), EC = [42, 9];
const ENGINE = dress({
  id: 'w20', budget: 16000, thrifty: 12800, name: 'The great engine', start: 'R0', goal: 'R1', spans: [['R0', 'A1'], ['A2', 'R1'], ['S0', 'A1'], ['A2', 'R2']], fall: -13,
  starts: [from('R0', O, X, [['walker', 'R1'], ['clock', 'R1'], ['walker', 'R1']]), from('S0', V0, [0, 1], [['steamer', 'R2'], ['steamer', 'R2']], 14)], ends: { R1: to(EA.p, EA.h, 26, RED1), R2: to(EL, [0, -1], 14, BLUE1) },
  tip: 'The last one. Two roads in, a pendulum beside the way, an island that rides up and down, a junction, and a steep climb round the engine through its steam. The clock train has to get to the top.',
  pendulum: { at: [19, 12, 7.2], h: [0, 1], len: 11.4, amp: 0.3, time: 6.8, r: 1.1 }, drift: [{ ids: drifting(['A1', 'A2']), by: [0, 0.3, 0], time: 12 }],
  vents: [{ id: 'v1', at: [43.6, 1.6, 7.4], dir: [S, 0, -S], first: 5, every: 8, len: 2.4, r: 1, reach: 8, push: 4 }],
  banks: [bank('R0', O, X, { posts: 4.2 }), bank('S0', V0, [0, 1], { posts: 4.2 }), bank('A1', E1, X, { posts: 4.2, inland: 1 }), bank('A2', E1b, X, { posts: 4.2 }), bank('R1', EA.p, EA.h, { posts: 4.2, inland: 1 }), bank('R2', EL, [0, -1], { posts: 4.2, inland: 1 })],
  rocks: [...four('a', [11, -4.6, 0], X, 0.9, 0.9), ...four('e', [18.5, -4.8, 0], X, 0.8, 0.8), ...four('b', [39, -4.4, 0], X, 0.9, 0.9), ...four('c', [49.8, -3.2, 3.2], [S, S], 0.9, 0.9), ...four('d', [EC[0] + 1.9, 7.5, EC[1] - 1.9], [S, S], 0.7, 0.12)],
  islands: [isle(O, X, 14, 5, 1, 231), isle(V0, [0, 1], 8, 4.8, 1, 232), { c: [29, 0, 0], h: X, la: 4, lw: 5, cut: 2, deep: 6, seed: 233, drift: 0 }, isle(EA.p, EA.h, 15, 5, -1, 234), isle(EL, [0, -1], 9, 4.8, -1, 235), stone([11, -4.6, 0], X, 236), stone([18.5, -4.8, 0], X, 240), stone([39, -4.4, 0], X, 237), stone([49.8, -3.2, 3.2], [S, S], 238), { c: [EC[0], 9, EC[1]], h: X, la: 2.5, lw: 2.5, deep: 8, seed: 239, wall: 14, spire: true, tower: true }], links: [['A1', 'A2']],
}, { seed: 20 });
ENGINE.views = [{ name: 'Two roads in', az: -0.5, el: 0.7, d: 38, x: 13, y: 0, z: -2 }, { name: 'The engine', az: -0.35, el: 0.7, d: 40, x: 42, y: 1, z: 1 }, { name: 'The climb', az: 1, el: 0.6, d: 32, x: 47, y: 2, z: 4 }, ENGINE.views.at(-1)];

// ----- 19: The sky road -----
const A8 = arc(O, X, 0, 14, 1), A8b = arc(A8.p, A8.h, 0, 9, 0), B8 = arc(A8b.p, A8b.h, Math.PI / 2, 18, 2), B8b = arc(B8.p, B8.h, 0, 9, 0), C8 = arc(B8b.p, B8b.h, -Math.PI / 2, 18, -2);
const side8 = arc(A8b.p, A8b.h, Math.PI / 4, 9, 0), low8 = arc(B8b.p, B8b.h, -Math.PI / 4, 9, 0), BR = [side8.p[0] + 1.6, -1.4, side8.p[2] - 1.6], CR = [low8.p[0] - 1, -1.6, low8.p[2] + 1], BS = [side8.p[0] - 3.6, 8.5, side8.p[2] + 3.6];
const ROAD = dress({
  id: 'w8', budget: 14000, thrifty: 11000, name: 'The sky road', start: 'R0', goal: 'R1', spans: [['R0', 'A1'], ['A2', 'B1'], ['B2', 'R1']], fall: -13, cars: ['buggy', 'truck', 'bus', 'hauler', 'digger', 'truck'],
  tip: 'Everything at once: gusts, a drifting rock with purple anchors, falling stars, an earthquake at the end, and a digger that weighs more than three trucks.', wind: { first: 4, every: 9, len: 2.6, by: [0, 0, 4] }, stars: { first: 9, every: 7, mass: 1.4, at: [low8.p.map((v, i) => i === 1 ? 2 : v)] }, quake: { from: 20, len: 8, by: 5 },
  drift: [{ ids: ['b1', 'b2', 'b3', 'b4'], by: [0.1, 0.35, 0.1], time: 10 }],
  banks: [bank('R0', O, X, { posts: 3.6 }), bank('A1', A8.p, A8.h, { posts: 3.6, inland: 1 }), bank('A2', A8b.p, A8b.h, { posts: 3.6 }), bank('B1', B8.p, B8.h, { posts: 3.6, inland: 1 }), bank('B2', B8b.p, B8b.h, { posts: 3.6 }), bank('R1', C8.p, C8.h, { posts: 3.6, inland: 1 })],
  rocks: [...four('a', [7, -3, -1], X, 0.8, 0.8), ...four('b', BR, [S, S], 0.8, 0.8), ...four('c', CR, [S, S], 0.8, 0.8), ...four('t', BS, X, 0.7, 0.7)],
  islands: [isle(O, X, 14, 5.5, 1, 111), { c: at(A8.p, A8.h, 4.5, 0), h: X, la: 4.5, lw: 5.5, cut: 2, deep: 7, seed: 112 }, { c: at(B8.p, B8.h, 4.5, 0), h: B8.h, la: 4.5, lw: 5.5, cut: 2, deep: 7, seed: 113 }, isle(C8.p, C8.h, 14, 5.5, -1, 114), stone([7, -3, -1], X, 115), stone(BR, [S, S], 116, { drift: 0 }), stone(CR, [S, S], 117), spire(BS, 118, 8)],
  lead, links: [['A1', 'A2'], ['B1', 'B2']], tail: tail(C8.p, C8.h), park: 25,
}, { seed: 8 });

export const WORLD = { id: 'sky', name: 'The Brass Isles', money: 'cogs', blurb: 'Floating islands, brass and steam' };
// Every level keeps its own number, out of the twenty this world gets. no: where it stands. The ones in between are still being built
export const PLACES = 20, PARTS_OF = [[1, 'The green isles'], [6, 'The brass works'], [11, 'The storm front'], [16, 'The night sky']];
export const WORLDS = [[BEND, 1], [SKY1, 2], [WIND, 3], [RISE, 4], [WHEEL, 5], [LANE, 6], [STEAM, 7], [TICK, 8], [LEAP, 9], [TOWER, 10], [STARS, 11], [BAY, 12], [THUNDER, 13], [STEPS, 14], [PIRATE, 15], [HORSES, 16], [GRAND, 17], [FERRY, 18], [ROAD, 19], [ENGINE, 20]].map(([l, no]) => Object.assign(l, { no, sky: no < 6 ? 'morning' : no < 11 ? 'gold' : no < 16 ? 'storm' : 'night' }));

// The map of the world: twenty islands in a winding row, joined by plank bridges. Finished ones fly a flag, and the ones to come are bare rock
const SPOTS = Array.from({ length: PLACES }, (_, i) => [i * 9.5 - 90, i * 0.45 - 3, Math.sin(i * 1.15) * 7]);
export const ISLES = done => {
  const spots = WORLDS.map(l => SPOTS[l.no - 1]), h = [[1, 0], [S, S], [S, -S]], built = new Set(WORLDS.map(l => l.no - 1)), mine = SPOTS.filter((_, i) => built.has(i));
  return { id: 'isles', fall: -14, cars: [], joints: [], solid: [], spots, trees: mine.flatMap(([x, y, z], i) => [[x - 2.2, y, z - 1.8, 1], [x + 2, y, z - 2.2, 0.8 + (i % 3) * 0.15]]), flags: spots.flatMap(([x, y, z], i) => done[i] ? [[x + 1.9, y, z + 0.6, 0xe4432f]] : []),
    islands: SPOTS.map((c, i) => built.has(i) ? { c, h: h[i % 3], la: 3.6, lw: 3.1, deep: 4 + i % 3, seed: 200 + i } : { c: [c[0], c[1] - 0.8, c[2]], h: h[i % 3], la: 2.3, lw: 2, deep: 3, seed: 200 + i, bare: true }), works: SPOTS.filter((_, i) => !built.has(i)).map(([x, y, z]) => [x, y - 0.8, z]),
    planks: SPOTS.slice(1).flatMap((b, i) => { const a = SPOTS[i]; if (!built.has(i) || !built.has(i + 1)) return []; const d = Math.hypot(b[0] - a[0], b[2] - a[2]), u = (b[0] - a[0]) / d, w = (b[2] - a[2]) / d; return [[[a[0] + u * 3.3, a[1], a[2] + w * 3.3], [b[0] - u * 3.3, b[1], b[2] - w * 3.3]]]; }),
    far: Array.from({ length: 22 }, (_, i) => [i * 9.5 - 100, -9 + (i * 5) % 7, i % 2 ? -26 - (i * 7) % 12 : 22 + (i * 5) % 9, 2.5 + (i * 3) % 4, 240 + i]), sun: [0, 0, 0, 46], wide: 100, views: [{ name: 'Map', az: 0.12, el: 0.62, d: 48, x: 0, y: 0, z: 0 }] };
};
