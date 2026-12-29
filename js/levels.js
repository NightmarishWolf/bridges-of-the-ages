// Ages, levels and one worked solution per level (used for the in-game hint and by the tests).
// To add an age: add a material in physics.js, an entry in AGES, and levels that name it.
//
// Level: gap (river width, m), yR (height of the far bank), water (height of the river),
// anchors (fixed points), piers (rocks in the river), noBuild ([x1,y1,x2,y2] boxes),
// vehicles (in driving order), mats, budget, thrifty (cost for the third medal).

const B = (m, x1, y1, x2, y2) => ({ m, x1, y1, x2, y2 });
// A run of pieces through the given points
const run = (m, ...pts) => pts.slice(1).map((p, i) => B(m, ...pts[i], ...p));
const range = (a, b, s = 2) => { const r = []; for (let x = a; x <= b + 1e-9; x += s) r.push(x); return r; };
const deck = (a, b, y = 0) => run('deck', ...range(a, b).map(x => [x, y]));
// Zigzag truss: road joints every 2 m, a chord h above (or below if negative)
const truss = (a, b, h, chord = 'timber', web = 'timber', y = 0) => {
  const tops = range(a + 1, b - 1).map(x => [x, y + h]);
  return [...deck(a, b, y), ...run(chord, ...tops), ...tops.flatMap(([x, t]) => [B(web, x - 1, y, x, t), B(web, x, t, x + 1, y)])];
};

export const AGES = [
  { id: 'stone', name: 'Stone Age', money: 'shells', blurb: 'Logs, vines and very big rocks', road: 'Log road' },
  { id: 'bronze', name: 'Bronze Age', money: 'ingots', blurb: 'Metal beams, and ships in the way', road: 'Plank road' },
  { id: 'iron', name: 'Iron Age', soon: true },
  { id: 'medieval', name: 'Middle Ages', soon: true },
  { id: 'steam', name: 'Age of Steam', soon: true },
  { id: 'modern', name: 'Modern Age', soon: true },
  { id: 'future', name: 'Space Age', soon: true },
];

export const LEVELS = [
  { id: 's1', age: 'stone', name: 'First crossing', gap: 4, water: -4,
    anchors: [[0, 0], [4, 0], [0, -1], [4, -1]], vehicles: ['cart'], mats: ['deck', 'timber'], budget: 170, thrifty: 130,
    tip: 'Drag from a red anchor to lay log road across the gap. Then prop up the middle with timber from the lower anchors.',
    solution: [...deck(0, 4), B('timber', 0, -1, 2, 0), B('timber', 4, -1, 2, 0)] },

  { id: 's2', age: 'stone', name: 'Triangles', gap: 6, water: -4,
    anchors: [[0, 0], [6, 0], [0, -2], [6, -2]], vehicles: ['cart'], mats: ['deck', 'timber'], budget: 320, thrifty: 255,
    tip: 'Squares fold up. Triangles do not. Brace every road joint with one.',
    solution: [...deck(0, 6), ...run('timber', [0, -2], [1, -1], [3, -1], [5, -1], [6, -2]),
      ...run('timber', [1, -1], [2, 0], [3, -1], [4, 0], [5, -1])] },

  { id: 's3', age: 'stone', name: 'Nothing below', gap: 8, water: -3,
    anchors: [[0, 0], [8, 0]], vehicles: ['cart'], mats: ['deck', 'timber'], budget: 520, thrifty: 415,
    tip: 'No low anchors here, so build the triangles above the road. Crossbars join the two sides: keep them above the dashed line, or carts will hit them.',
    solution: truss(0, 8, 2) },

  { id: 's4', age: 'stone', name: 'Hanging vines', gap: 10, water: -5,
    anchors: [[0, 0], [10, 0], [-1, 4], [11, 4]], vehicles: ['cart', 'cart'], mats: ['deck', 'timber', 'vine'], budget: 440, thrifty: 350,
    tip: 'Vines are cheap and long, but only pull. Hang the road from the standing stones.',
    solution: [...deck(0, 10), ...run('vine', [2, 0], [-1, 4], [4, 0]), ...run('vine', [6, 0], [11, 4], [8, 0])] },

  { id: 's5', age: 'stone', name: 'Up the hill', gap: 8, yR: 2, water: -4,
    anchors: [[0, 0], [8, 2], [0, -2], [8, 0]], vehicles: ['cart', 'cart'], mats: ['deck', 'timber', 'vine'], budget: 540, thrifty: 430,
    tip: 'The far bank is higher. The road can slope, as long as it stays smooth.',
    solution: [...run('deck', [0, 0], [1.5, 0.5], [3, 1], [4.5, 1.5], [6, 2], [8, 2]),
      ...run('timber', [0, -2], [1, -1], [3, -0.5], [5, 0], [7, 0.5], [8, 0]),
      ...run('timber', [0, 0], [1, -1], [1.5, 0.5], [3, -0.5], [3, 1], [5, 0]), ...run('timber', [4.5, 1.5], [5, 0], [6, 2], [7, 0.5], [8, 2])] },

  { id: 's6', age: 'stone', name: 'Mammoth', gap: 8, water: -5,
    anchors: [[0, 0], [8, 0], [0, -3], [8, -3]], vehicles: ['mammoth'], mats: ['deck', 'timber', 'stone'], budget: 580, thrifty: 455,
    tip: 'Mammoths are heavy. Stone snaps when stretched but barely notices being squeezed, so build an arch.',
    solution: [...deck(0, 8), ...run('stone', [0, -3], [2, -1.5], [4, -1], [6, -1.5], [8, -3]),
      ...run('timber', [0, 0], [2, -1.5], [2, 0], [4, -1], [4, 0]), ...run('timber', [8, 0], [6, -1.5], [6, 0], [4, -1])] },

  { id: 's7', age: 'stone', name: 'Stepping stone', gap: 16, water: -5,
    piers: [{ x: 8, w: 1.6, top: -2 }], anchors: [[0, 0], [16, 0], [0, -2], [16, -2], [7.5, -2], [8.5, -2]],
    vehicles: ['cart', 'mammoth'], mats: ['deck', 'timber', 'vine', 'stone'], budget: 1050, thrifty: 835,
    tip: 'Use the rock in the middle. Two short bridges are easier than one long one.',
    solution: [...deck(0, 16), ...[0, 8].flatMap(o => [
      ...run('timber', [o, 0], [o + 1, -1.5], [o + 2, 0], [o + 3, -1.5], [o + 4, 0], [o + 5, -1.5], [o + 6, 0], [o + 7, -1.5], [o + 8, 0]),
      ...run('timber', [o + 1, -1.5], [o + 3, -1.5], [o + 5, -1.5], [o + 7, -1.5]),
      B('timber', o ? 8.5 : 0, -2, o + 1, -1.5), B('timber', o + 7, -1.5, o ? 16 : 7.5, -2)]),
      B('timber', 7.5, -2, 8, 0), B('timber', 8.5, -2, 8, 0)] },

  { id: 's8', age: 'stone', name: 'The great herd', gap: 14, water: -6,
    anchors: [[0, 0], [14, 0], [0, -3], [14, -3], [-1, 4], [15, 4]],
    vehicles: ['mammoth', 'mammoth', 'mammoth'], mats: ['deck', 'timber', 'vine', 'stone'], budget: 1160, thrifty: 920,
    tip: 'Three mammoths, one bridge. Squeeze the stone, stretch the vines.',
    solution: [...deck(0, 14), ...run('stone', [0, -3], [2, -1.5], [4, -1]), ...run('stone', [14, -3], [12, -1.5], [10, -1]),
      ...run('timber', [4, -1], [6, -1], [8, -1], [10, -1]),
      ...[2, 4, 6, 8, 10, 12].map(x => B('timber', x, 0, x, x === 2 || x === 12 ? -1.5 : -1)),
      ...run('timber', [0, 0], [2, -1.5]), ...run('timber', [14, 0], [12, -1.5]),
      B('timber', 2, 0, 4, -1), B('timber', 4, 0, 6, -1), B('timber', 6, 0, 8, -1), B('timber', 10, 0, 8, -1), B('timber', 12, 0, 10, -1),
      ...run('vine', [4, 0], [-1, 4], [6, 0]), ...run('vine', [8, 0], [15, 4], [10, 0])] },

  { id: 'b1', age: 'bronze', name: 'First metal', gap: 10, water: -4,
    anchors: [[0, 0], [10, 0]], vehicles: ['oxcart'], mats: ['deck', 'timber', 'vine', 'bronze'], budget: 850, thrifty: 670,
    tip: 'Bronze takes both push and pull. It costs a lot, so save it for the pieces that glow red.',
    solution: truss(0, 10, 2, 'bronze', 'timber') },

  { id: 'b2', age: 'bronze', name: 'Mind the mast', gap: 10, water: -4,
    anchors: [[0, 0], [10, 0], [0, -2], [10, -2]], noBuild: [[3, -4, 7, 1]], ship: { x: 5, mast: 4.6 },
    vehicles: ['chariot', 'oxcart'], mats: ['deck', 'timber', 'vine', 'bronze', 'stone'], budget: 1300, thrifty: 1025,
    tip: 'A ship is moored in the way. Nothing can go through the red zone, so take the road over it. Carts tilt on a slope and need extra headroom there.',
    solution: [...run('deck', [0, 0], [1.5, 0.5], [3, 1], [5, 1], [7, 1], [8.5, 0.5], [10, 0]),
      ...run('bronze', [0, 0], [1.5, 3], [4, 3.5], [6, 3.5], [8.5, 3], [10, 0]), ...run('bronze', [3, 1], [4, 3.5], [5, 1], [6, 3.5], [7, 1]),
      ...run('timber', [1.5, 0.5], [1.5, 3], [3, 1]), ...run('timber', [7, 1], [8.5, 3], [8.5, 0.5])] },

  { id: 'b3', age: 'bronze', name: 'Chariot run', gap: 16, water: -5,
    anchors: [[0, 0], [16, 0], [-1, 5], [17, 5]], vehicles: ['chariot', 'chariot', 'chariot'], spacing: 2,
    mats: ['deck', 'timber', 'vine', 'bronze'], budget: 1250, thrifty: 990,
    tip: 'Chariots are light but fast. Keep the road stiff or they will bounce it apart.',
    solution: [...truss(0, 16, 2), ...run('vine', [3, 2], [-1, 5], [5, 2]), ...run('vine', [11, 2], [17, 5], [13, 2])] },

  { id: 'b4', age: 'bronze', name: 'Moving the colossus', gap: 14, water: -6,
    anchors: [[0, 0], [14, 0], [0, -3], [14, -3], [-1, 4], [15, 4]], vehicles: ['oxcart', 'colossus'],
    mats: ['deck', 'timber', 'vine', 'stone', 'bronze'], budget: 1700, thrifty: 1345,
    tip: 'One giant stone statue. Everything you have learned, all at once.',
    solution: [...deck(0, 14), ...run('stone', [0, -3], [2, -1.5], [4, -1]), ...run('stone', [14, -3], [12, -1.5], [10, -1]),
      ...run('bronze', [4, -1], [6, -1], [8, -1], [10, -1]),
      ...[2, 4, 6, 8, 10, 12].map(x => B(x === 6 || x === 8 ? 'timber' : 'bronze', x, 0, x, x === 2 || x === 12 ? -1.5 : -1)),
      ...run('bronze', [0, 0], [2, -1.5]), ...run('bronze', [14, 0], [12, -1.5]),
      B('bronze', 2, 0, 4, -1), B('bronze', 4, 0, 6, -1), B('timber', 6, 0, 8, -1), B('bronze', 10, 0, 8, -1), B('bronze', 12, 0, 10, -1),
      B('vine', -1, 4, 2, 0), B('vine', -1, 4, 4, 0), B('vine', 15, 4, 12, 0), B('vine', 15, 4, 10, 0)] },
];
export { B, run, deck, truss, range };
