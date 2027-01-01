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
  const flat = m.islands.filter(i => i.drift === undefined), quad = ({ c, h, la, lw }) => [[-la, -lw], [-la, lw], [la, -lw], [la, lw]].map(([a, b]) => at(c, h, a, b));
  return { ...m, joints: [...m.banks.flatMap(b => b.joints), ...m.rocks], rows: m.banks.map(b => b.row), ground: flat.map(quad), solid: m.islands.map(i => ({ c: i.c, h: i.h, la: i.la, lw: i.lw, low: i.c[1] - (i.wall || 4) })) };
};

// ----- practice: one curve between two islands -----
const MID = [5.66, -3.5, 2.34];
export const BEND = make({
  id: 'bend', name: 'Practice', start: 'R0', goal: 'R1', spans: [['R0', 'R1']], fall: -7, cars: ['truck'], budget: 0,
  banks: [bank('R0', [0, 0, 0], [1, 0], { posts: 3.6 }), bank('R1', [8, 1, 8], [0, 1], { posts: 3.6, inland: 1 })], rocks: four('m', MID, [S, S], 0.8, 0.8),
  islands: [{ c: [-6.5, 0, 0], h: [1, 0], la: 6.5, lw: 5, cut: 1, deep: 6.5, seed: 4 }, { c: [8, 1, 14.5], h: [0, 1], la: 6.5, lw: 5, cut: -1, deep: 7, seed: 9 }, { c: MID, h: [S, S], la: 1.5, lw: 1.5, deep: 3, seed: 21, wall: 0.8 }],
  lead: [[-20, 0, 0], [-5, 0, 0]], links: [], tail: [[8, 1, 12], [8, 1, 40]], park: 11,
  views: [{ name: 'View', az: -0.72, el: 0.78, d: 25, x: 4.6, y: -0.2, z: 3.2 }],
  trees: [[-10, 0, -3.4, 1.3], [-7.2, 0, 3.6, 0.9], [-3.4, 0, -3.9, 1], [-11.5, 0, 3.2, 1.1], [4.6, 1, 17.5, 1.25], [11.4, 1, 12, 0.95], [11.6, 1, 18.5, 1.2], [4.4, 1, 12.4, 0.8]], flag: [10.6, 1, 11],
  far: [[-17, -5, -16, 3, 31], [23, -3, -9, 2.6, 32], [-12, 3, -30, 4.5, 33], [27, 6, 13, 2.2, 34], [14, -8, -32, 5, 35], [-20, -7, 15, 2.4, 36]], sun: [4, 0, 4, 19],
});

// ----- Sky islands 1: First flight -----
// A short hop over a steady rock to the middle island, then a climb that curls around a spire to the high island, past a rock that drifts
const M1 = [22 - 7 * S, 1, -5 - 7 * S], M0 = [M1[0] - 8.5 * S, 1, M1[2] + 8.5 * S], HIGH = [29, 4.5, -5], SPIRE = [22, 7.5, -5], R1 = [5.9, -2.8, -0.9], R2 = [24.9, -1.2, -12], along2 = [0.924, 0.383];
export const SKY1 = make({
  id: 'sky1', name: 'First flight', world: 'Sky islands 1', start: 'R0', goal: 'R1', spans: [['R0', 'M0'], ['M1', 'R1']], fall: -11, cars: ['buggy', 'truck', 'hauler'], balloons: true, budget: 3800, thrifty: 2900,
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
export const MAPS = { sky1: SKY1, bend: BEND };
