// The one test gap: two floating islands that face different ways, with a small rock between them under the curve.
// Rows are road edges: l and r are the joints left and right when you drive the way the row points.
const S = Math.SQRT1_2, A = (id, x, y, z, mate, h) => ({ id, x, y, z, mate, h, fixed: true });
export const WIDE = 1.6;
const MID = [5.66, -3.5, 2.34], rock = (id, u, v, mate) => A(id, MID[0] + S * u - S * v, MID[1], MID[2] + S * u + S * v, mate, [S, S]);      // its anchors lie along the curve
export const LEVEL = {
  name: 'The bend', start: 'R0', goal: 'R1', spawn: [-5, 0, 0], fall: -7, mid: MID,
  joints: [
    A('s1', 0, 0, -WIDE, 's2', [1, 0]), A('s2', 0, 0, WIDE, 's1', [1, 0]), A('s3', 0, -2, -WIDE, 's4', [1, 0]), A('s4', 0, -2, WIDE, 's3', [1, 0]), A('s5', -0.6, 3.6, -2.3, 's6', [1, 0]), A('s6', -0.6, 3.6, 2.3, 's5', [1, 0]),
    A('e1', 8 + WIDE, 1, 8, 'e2', [0, 1]), A('e2', 8 - WIDE, 1, 8, 'e1', [0, 1]), A('e3', 8 + WIDE, -1, 8, 'e4', [0, 1]), A('e4', 8 - WIDE, -1, 8, 'e3', [0, 1]), A('e5', 10.3, 4.6, 8.6, 'e6', [0, 1]), A('e6', 5.7, 4.6, 8.6, 'e5', [0, 1]),
    rock('m1', -0.8, -0.8, 'm2'), rock('m2', -0.8, 0.8, 'm1'), rock('m3', 0.8, -0.8, 'm4'), rock('m4', 0.8, 0.8, 'm3'),
  ],
  rows: [{ id: 'R0', l: 's1', r: 's2', fixed: true }, { id: 'R1', l: 'e1', r: 'e2', fixed: true }],
  ground: [[[-13, 0, -5], [-13, 0, 5], [0, 0, -5], [0, 0, 5]], [[13, 1, 8], [3, 1, 8], [13, 1, 21], [3, 1, 21]], [[4.3, -3.5, 1], [7, -3.5, 1], [4.3, -3.5, 3.7], [7, -3.5, 3.7]]],
  solid: [[-13, 0, -5, 0, -5, 5], [3, 13, -4, 1, 8, 21], [4.2, 7.1, -5, -3.5, 0.9, 3.8]],      // rock, as boxes: x, y and z from and to
  before: [[-9, 0, 0], [-4, 0, 0]], after: [[8, 1, 12], [8, 1, 40]],
  home: (x, y, z) => z > 11 && y > 0.8,
};
