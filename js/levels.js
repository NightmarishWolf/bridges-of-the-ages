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
// Truss along any road: pts are the road's joints, h how far above (or below, if negative) the second chord runs.
// low ties it to anchors at that height on both banks.
const rib = (pts, h, chord, web, low) => {
  const half = v => Math.round(v * 2) / 2, tops = pts.slice(1).map(([x, y], i) => [half((x + pts[i][0]) / 2), (h < 0 ? Math.min : Math.max)(y, pts[i][1]) + h]), end = pts[pts.length - 1];
  return [...run('deck', ...pts), ...run(chord, ...tops), ...tops.flatMap((t, i) => run(web, pts[i], t, pts[i + 1])),
    ...(low === undefined ? [] : [B(chord, 0, low, ...tops[0]), B(chord, ...tops[tops.length - 1], end[0], end[1] + low)])];
};
const flat = (a, b) => range(a, b).map(x => [x, 0]);
const hang = (m, from, ...to) => to.map(([x, y]) => B(m, ...from, x, y));      // ropes from one point

export const AGES = [
  { id: 'stone', name: 'Stone Age', money: 'shells', blurb: 'Logs, vines and very big rocks', road: 'Log road' },
  { id: 'bronze', name: 'Bronze Age', money: 'ingots', blurb: 'Metal beams, and ships in the way', road: 'Plank road' },
  { id: 'iron', name: 'Iron Age', money: 'denarii', blurb: 'Catapults fire while you cross', road: 'Plank road' },
  { id: 'medieval', name: 'Middle Ages', money: 'crowns', blurb: 'Drawbridges, and ships that will not wait', road: 'Oak road' },
  { id: 'steam', name: 'Age of Steam', money: 'pounds', blurb: 'Trains that shake the bridge, and steamers under it', road: 'Railway' },
  { id: 'modern', name: 'Modern Age', money: 'dollars', blurb: 'Rush hour, freighters and earthquakes', road: 'Asphalt' },
  { id: 'space', name: 'Space Age', money: 'credits', blurb: 'Hover barges, and gravity that changes its mind', road: 'Deck plate' },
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

  { id: 'b5', age: 'bronze', name: "Olive terraces", gap: 10, water: -4,
    yR: 1, anchors: [[0, 0], [10, 1], [0, -2], [10, -1]], vehicles: ['oxcart', 'oxcart'], mats: ['deck', 'timber', 'vine', 'stone', 'bronze'], budget: 1440, thrifty: 1140,
    tip: "The far terrace is higher. Climb gently, and keep the triangles going all the way.",
    solution: rib([[0, 0], [2, 0], [3.5, 0.5], [5, 1], [6.5, 1], [8, 1], [10, 1]], -1.5, 'bronze', 'bronze', -2) },

  { id: 'b6', age: 'bronze', name: "Two ships", gap: 18, water: -5,
    piers: [{ x: 9, w: 1.6, top: -2 }], noBuild: [[2, -5, 7, -0.5], [11, -5, 16, -0.5]], ship: [{ x: 4.5, mast: 3.9 }, { x: 13.5, mast: 3.9 }], anchors: [[0, 0], [18, 0], [8.5, -2], [9.5, -2]], vehicles: ['chariot', 'oxcart'], mats: ['deck', 'timber', 'vine', 'stone', 'bronze'], budget: 2850, thrifty: 2260,
    tip: "Nothing fits under the road here except on the rock. Two bridges, back to back.",
    solution: [...truss(0, 18, 2, 'bronze', 'bronze'), B('bronze', 8.5, -2, 8, 0), B('bronze', 8.5, -2, 10, 0), B('bronze', 9.5, -2, 8, 0), B('bronze', 9.5, -2, 10, 0)] },

  { id: 'b7', age: 'bronze', name: "Harbour race", gap: 20, water: -6,
    anchors: [[0, 0], [20, 0], [-1, 5], [21, 5]], vehicles: ['chariot', 'chariot', 'chariot', 'chariot'], spacing: 2, mats: ['deck', 'timber', 'vine', 'stone', 'bronze'], budget: 3120, thrifty: 2475,
    tip: "The widest gap yet, with towers to hang from. Vines are cheap, so use plenty.",
    solution: [...truss(0, 20, 2, 'bronze', 'bronze'), ...hang('vine', [-1, 5], [3, 2], [5, 2], [7, 2]), ...hang('vine', [21, 5], [17, 2], [15, 2], [13, 2])] },

  { id: 'b8', age: 'bronze', name: "Road of giants", gap: 12, water: -6,
    anchors: [[0, 0], [12, 0], [0, -3], [12, -3]], vehicles: ['colossus', 'colossus'], mats: ['deck', 'timber', 'vine', 'stone', 'bronze'], budget: 1760, thrifty: 1395,
    tip: "Two statues, back to back. Stone where it is squeezed, bronze where it is not.",
    solution: rib(flat(0, 12), -2, 'bronze', 'bronze', -3) },

  // ----- Iron Age: boulders are [{ t: when it lands, x: where }] -----
  { id: 'i1', age: 'iron', name: 'Incoming', gap: 8, water: -4,
    anchors: [[0, 0], [8, 0]], vehicles: ['oxcart'], boulders: [{ t: 3, x: 4 }], mats: ['deck', 'timber', 'iron', 'chain'], budget: 1020, thrifty: 805,
    tip: 'A catapult is aiming at the red target. Put something strong there, and leave spare strength in the pieces around it.',
    solution: truss(0, 8, 2, 'iron', 'iron') },

  { id: 'i2', age: 'iron', name: 'Hung on chains', gap: 14, water: -5,
    anchors: [[0, 0], [14, 0], [-1, 5], [15, 5]], vehicles: ['oxcart', 'chariot'], boulders: [{ t: 3, x: 5 }, { t: 6, x: 9 }], mats: ['deck', 'timber', 'iron', 'chain'], budget: 1550, thrifty: 1225,
    tip: 'Chain is long and strong but only pulls. Two boulders this time, and the second lands during the crossing.',
    solution: [...truss(0, 14, 2, 'iron'), ...run('chain', [3, 2], [-1, 5], [5, 2]), ...run('chain', [9, 2], [15, 5], [11, 2])] },

  { id: 'i3', age: 'iron', name: 'The siege', gap: 12, water: -6,
    anchors: [[0, 0], [12, 0], [0, -2], [12, -2]], vehicles: ['ram', 'ram'], boulders: [{ t: 3, x: 3 }, { t: 5.5, x: 9 }, { t: 8, x: 6 }], mats: ['deck', 'timber', 'iron', 'chain', 'stone'], budget: 1630, thrifty: 1290,
    tip: 'Two siege rams and three boulders. With nothing above the road, the boulders hit the road itself.',
    solution: [...truss(0, 12, -2, 'iron', 'iron'), B('iron', 0, -2, 1, -2), B('iron', 11, -2, 12, -2)] },

  { id: 'i4', age: 'iron', name: "Forest road", gap: 10, water: -6,
    yR: -1, anchors: [[0, 0], [10, -1], [0, -2], [10, -3]], boulders: [{ t: 3, x: 4 }, { t: 5, x: 7 }], vehicles: ['chariot', 'chariot'], mats: ['deck', 'timber', 'iron', 'chain', 'stone'], budget: 1500, thrifty: 1185,
    tip: "Downhill and in a hurry. The boulders land just ahead of the chariots.",
    solution: [...run('deck', [0, 0], [2, 0], [3.5, -0.5], [5, -1], [6.5, -1], [8, -1], [10, -1]),
      ...run('iron', [0, -2], [1, -2], [3, -2.5], [4, -2.5], [5.5, -3], [7.5, -3], [9, -3], [10, -3]),
      ...run('iron', [0, 0], [1, -2], [2, 0], [3, -2.5], [3.5, -0.5], [4, -2.5], [5, -1], [5.5, -3], [6.5, -1], [7.5, -3], [8, -1], [9, -3], [10, -1])] },

  { id: 'i5', age: 'iron', name: "Broken aqueduct", gap: 18, water: -6,
    piers: [{ x: 6, w: 1.4, top: -2 }, { x: 12, w: 1.4, top: -2 }], anchors: [[0, 0], [18, 0], [0, -2], [18, -2], [5.5, -2], [6.5, -2], [11.5, -2], [12.5, -2]], boulders: [{ t: 3, x: 3 }, { t: 5.5, x: 9 }, { t: 8, x: 15 }], vehicles: ['oxcart', 'ram'], mats: ['deck', 'timber', 'iron', 'chain', 'stone'], budget: 2430, thrifty: 1920,
    tip: "Two old pillars still stand. One boulder for every span.",
    solution: [...[0, 6, 12].flatMap(o => [...truss(o, o + 6, -1.5, 'iron', 'iron'), B('iron', o ? o + 0.5 : 0, -2, o + 1, -1.5), B('iron', o + 5, -1.5, o === 12 ? 18 : o + 5.5, -2)]), ...[6, 12].flatMap(x => hang('iron', [x, 0], [x - 0.5, -2], [x + 0.5, -2]))] },

  { id: 'i6', age: 'iron', name: "Under fire", gap: 12, water: -5,
    anchors: [[0, 0], [12, 0], [-1, 5], [13, 5]], boulders: [{ t: 2.6, x: 3 }, { t: 3.8, x: 9 }, { t: 5, x: 5 }, { t: 6.2, x: 8 }, { t: 7.4, x: 4 }], vehicles: ['chariot', 'chariot', 'chariot'], spacing: 2.5, mats: ['deck', 'timber', 'iron', 'chain', 'stone'], budget: 1930, thrifty: 1525,
    tip: "Five boulders, one after another. Spare pieces are cheaper than a hole in the road.",
    solution: [...truss(0, 12, 2, 'iron', 'iron'), ...hang('chain', [-1, 5], [3, 2], [5, 2]), ...hang('chain', [13, 5], [9, 2], [7, 2])] },

  { id: 'i7', age: 'iron', name: "Hill fort", gap: 10, water: -5,
    yR: 2, anchors: [[0, 0], [10, 2], [0, -2], [10, 0]], boulders: [{ t: 3, x: 6 }, { t: 5.5, x: 3 }], vehicles: ['ram'], mats: ['deck', 'timber', 'iron', 'chain', 'stone'], budget: 1400, thrifty: 1105,
    tip: "Haul the ram up to the gate. It is slow, so everything has time to land on you.",
    solution: rib([[0, 0], [2, 0], [3.5, 0.5], [5, 1], [6.5, 1.5], [8, 2], [10, 2]], -1.5, 'iron', 'iron', -2) },

  { id: 'i8', age: 'iron', name: "The long siege", gap: 20, water: -7,
    anchors: [[0, 0], [20, 0], [0, -2], [20, -2], [-1, 6], [21, 6]], boulders: [{ t: 3, x: 5 }, { t: 5, x: 15 }, { t: 7, x: 10 }, { t: 9, x: 13 }, { t: 11, x: 17 }], vehicles: ['ram', 'ram'], mats: ['deck', 'timber', 'iron', 'chain', 'stone'], budget: 3240, thrifty: 2570,
    tip: "Twenty metres, two rams and five boulders. Hold it from above and below.",
    solution: [...rib(flat(0, 20), -2, 'iron', 'iron', -2), ...hang('chain', [-1, 6], [4, 0], [6, 0]), ...hang('chain', [21, 6], [16, 0], [14, 0])] },

  // ----- Middle Ages: lift.zone must be empty while the ship passes; latch is the joint that the solution splits -----
  { id: 'm1', age: 'medieval', name: 'Drawbridge', gap: 8, water: -4,
    anchors: [[0, 0], [8, 0], [-1, 6]], latch: [8, 0], lift: { zone: [5.3, -4, 7.8, 4.5] }, vehicles: ['knight'], mats: ['deck', 'timber', 'iron', 'winch'], budget: 780, thrifty: 620,
    tip: 'A ship needs the blue zone. Tap Split, then the joint where the road should open. A winch lifts the rest, so build it as one stiff piece.',
    solution: [...truss(0, 8, -1.5), B('winch', -1, 6, 4, 0)] },

  { id: 'm2', age: 'medieval', name: 'Twin leaves', gap: 14, water: -5,
    anchors: [[0, 0], [14, 0], [-1, 6], [15, 6]], latch: [7, 0], lift: { zone: [5, -5, 9, 5.5] }, vehicles: ['knight', 'knight'], mats: ['deck', 'timber', 'iron', 'winch', 'chain'], budget: 1430, thrifty: 1130,
    tip: 'Too wide for one leaf. Split the joint in the middle and lift both halves away from it.',
    solution: [...run('deck', [0, 0], [2, 0], [4, 0], [6, 0], [7, 0], [8, 0], [10, 0], [12, 0], [14, 0]),
      ...run('timber', [0, 0], [1, -1.5], [2, 0], [3, -1.5], [4, 0], [5, -1.5], [6, 0]), ...run('timber', [1, -1.5], [3, -1.5], [5, -1.5]), B('timber', 5, -1.5, 7, 0),
      ...run('timber', [14, 0], [13, -1.5], [12, 0], [11, -1.5], [10, 0], [9, -1.5], [8, 0]), ...run('timber', [13, -1.5], [11, -1.5], [9, -1.5]), B('timber', 9, -1.5, 7, 0),
      B('winch', -1, 6, 4, 0), B('winch', 15, 6, 10, 0)] },

  { id: 'm3', age: 'medieval', name: 'The royal coach', gap: 14, water: -5,
    piers: [{ x: 6, w: 1.4, top: -1.5 }], anchors: [[0, 0], [14, 0], [0, -2], [5.5, -1.5], [6.5, -1.5], [6, 6]], latch: [14, 0], lift: { zone: [11.4, -5, 13.8, 4.5] }, vehicles: ['knight', 'coach'], mats: ['deck', 'timber', 'iron', 'winch', 'chain'], budget: 1360, thrifty: 1075,
    tip: 'Half fixed, half drawbridge. The part on the rock has to hold still while the other half swings.',
    solution: [...truss(0, 6, -1.5), B('timber', 0, -2, 1, -1.5), B('timber', 5, -1.5, 5.5, -1.5), B('iron', 5.5, -1.5, 6, 0), B('iron', 6.5, -1.5, 6, 0),
      ...truss(6, 14, -1.5, 'iron'), B('winch', 6, 6, 10, 0)] },

  { id: 'm4', age: 'medieval', name: "Market day", gap: 10, water: -5,
    anchors: [[0, 0], [10, 0], [-1, 6]], latch: [10, 0], lift: { zone: [6.8, -5, 9.8, 4.5] }, vehicles: ['knight', 'knight', 'knight'], mats: ['deck', 'timber', 'iron', 'winch', 'chain'], budget: 1360, thrifty: 1075,
    tip: "A longer leaf is a heavier leaf. A chain further out helps to carry it, and goes slack when it lifts.",
    solution: [...deck(0, 10), ...run('iron', [1, -1.5], [3, -1.5], [5, -1.5]), ...run('timber', [5, -1.5], [7, -1.5], [9, -1.5]),
      ...run('iron', [0, 0], [1, -1.5], [2, 0], [3, -1.5], [4, 0], [5, -1.5], [6, 0]), ...run('timber', [6, 0], [7, -1.5], [8, 0], [9, -1.5], [10, 0]),
      B('winch', -1, 6, 4, 0), B('chain', -1, 6, 6, 0)] },

  { id: 'm5', age: 'medieval', name: "Mill stream", gap: 16, water: -5,
    piers: [{ x: 4, w: 1.4, top: -1.5 }, { x: 12, w: 1.4, top: -1.5 }], anchors: [[0, 0], [16, 0], [0, -2], [16, -2], [3.5, -1.5], [4.5, -1.5], [11.5, -1.5], [12.5, -1.5], [4, 5], [12, 5]], latch: [8, 0], lift: { zone: [6.7, -5, 9.3, 4.5] }, vehicles: ['knight', 'coach'], mats: ['deck', 'timber', 'iron', 'winch', 'chain'], budget: 1640, thrifty: 1295,
    tip: "Two short leaves in the middle, two fixed spans at the sides.",
    solution: [...[0, 12].flatMap(o => [...truss(o, o + 4, -1.5), B('timber', o ? 12.5 : 0, o ? -1.5 : -2, o + 1, -1.5), B('timber', o + 3, -1.5, o ? 16 : 3.5, o ? -2 : -1.5)]), ...hang('iron', [4, 0], [3.5, -1.5], [4.5, -1.5]), ...hang('iron', [12, 0], [11.5, -1.5], [12.5, -1.5]), ...truss(4, 8, -1), ...truss(8, 12, -1), B('winch', 4, 5, 7, -1), B('winch', 12, 5, 9, -1)] },

  { id: 'm6', age: 'medieval', name: "The other bank", gap: 8, water: -4,
    anchors: [[0, 0], [8, 0], [9, 6]], latch: [0, 0], lift: { zone: [0.2, -4, 2.7, 4.5] }, vehicles: ['coach', 'coach'], mats: ['deck', 'timber', 'iron', 'winch', 'chain'], budget: 910, thrifty: 720,
    tip: "This time the tower is on the far side, so the road opens at your feet.",
    solution: [...truss(0, 8, -1.5, 'iron'), B('winch', 9, 6, 4, 0)] },

  { id: 'm7', age: 'medieval', name: "Harbour gate", gap: 18, water: -6,
    piers: [{ x: 5, w: 1.4, top: -2 }, { x: 10, w: 1.4, top: -2 }], anchors: [[0, 0], [18, 0], [0, -2], [4.5, -2], [5.5, -2], [9.5, -2], [10.5, -2], [10, 6]], latch: [18, 0], lift: { zone: [15.4, -6, 17.8, 4.5] }, vehicles: ['coach', 'knight', 'coach'], mats: ['deck', 'timber', 'iron', 'winch', 'chain'], budget: 1680, thrifty: 1335,
    tip: "A long fixed road out to the last rock, then the gate.",
    solution: [...truss(0, 10, -1.5), B('timber', 0, -2, 1, -1.5), ...hang('iron', [5, -1.5], [4.5, -2], [5.5, -2]), ...hang('iron', [10, 0], [9.5, -2], [10.5, -2]), ...truss(10, 18, -1.5, 'iron'), B('winch', 10, 6, 14, 0)] },

  { id: 'm8', age: 'medieval', name: "The king's crossing", gap: 18, water: -6,
    anchors: [[0, 0], [18, 0], [-1, 6], [19, 6]], latch: [9, 0], lift: { zone: [7, -6, 11, 5.5] }, vehicles: ['knight', 'coach', 'knight'], mats: ['deck', 'timber', 'iron', 'winch', 'chain'], budget: 2130, thrifty: 1690,
    tip: "Two great leaves meeting in mid-air. Let the winches lift, and chains carry the king.",
    solution: [...[0, 1].flatMap(f => { const X = x => f ? 18 - x : x, P = a => a.map(([x, y]) => [X(x), y]); return [...run('deck', ...P([[0, 0], [2, 0], [4, 0], [6, 0], [8, 0], [9, 0]])), ...run('iron', ...P([[1, -1.5], [3, -1.5], [5, -1.5]])), ...run('timber', ...P([[5, -1.5], [7, -1.5], [9, 0]])), ...run('timber', ...P([[0, 0], [1, -1.5], [2, 0], [3, -1.5], [4, 0], [5, -1.5], [6, 0], [7, -1.5], [8, 0]])), B('winch', X(-1), 6, X(4), 0), B('chain', X(-1), 6, X(6), 0)]; })] },

  // ----- Age of Steam -----
  { id: 't1', age: 'steam', name: 'The first train', gap: 10, water: -5,
    anchors: [[0, 0], [10, 0], [0, -2], [10, -2]], vehicles: ['loco', 'wagon'], coupled: true, spacing: 1.4, mats: ['deck', 'timber', 'iron', 'steel'], budget: 1360, thrifty: 1075,
    tip: 'The engine pounds the rails as it goes. A bridge that only just holds will be shaken to bits.',
    solution: [...truss(0, 10, -2, 'iron', 'iron'), B('iron', 0, -2, 1, -2), B('iron', 9, -2, 10, -2)] },

  { id: 't2', age: 'steam', name: 'Viaduct', gap: 20, water: -7,
    piers: [{ x: 7, w: 1.6, top: -3 }, { x: 13, w: 1.6, top: -3 }], anchors: [[0, 0], [20, 0], [0, -2], [20, -2], [6.5, -3], [7.5, -3], [12.5, -3], [13.5, -3]], vehicles: ['loco', 'wagon', 'wagon'], coupled: true, spacing: 1.4, mats: ['deck', 'timber', 'iron', 'steel', 'stone'], budget: 3020, thrifty: 2390,
    tip: 'Two rocks, three spans, one long train. It loads several spans at the same time.',
    solution: [...deck(0, 20), ...run('iron', [0, -2], [1, -2], [3, -2], [5, -2], [6.5, -3]), ...run('iron', [0, 0], [1, -2], [2, 0], [3, -2], [4, 0], [5, -2], [6, 0], [6.5, -3], [8, 0], [7.5, -3]),
      ...run('iron', [7.5, -3], [9, -2], [11, -2], [12.5, -3]), ...run('iron', [8, 0], [9, -2], [10, 0], [11, -2], [12, 0]),
      ...run('iron', [20, -2], [19, -2], [17, -2], [15, -2], [13.5, -3]), ...run('iron', [20, 0], [19, -2], [18, 0], [17, -2], [16, 0], [15, -2], [14, 0], [13.5, -3], [12, 0], [12.5, -3])] },

  { id: 't3', age: 'steam', name: 'Night express', gap: 16, water: -7,
    anchors: [[0, 0], [16, 0], [-1, 6], [17, 6]], vehicles: ['loco', 'wagon', 'wagon', 'wagon'], coupled: true, spacing: 1.4, mats: ['deck', 'iron', 'steel', 'chain'], budget: 2740, thrifty: 2175,
    tip: 'Nothing to stand on. Hang it from the towers, but keep it stiff: chains let a pounding train bounce.',
    solution: [...truss(0, 16, -2, 'steel', 'iron'), ...run('chain', [4, 0], [-1, 6], [6, 0]), ...run('chain', [12, 0], [17, 6], [10, 0])] },

  { id: 't4', age: 'steam', name: "Coal line", gap: 12, water: -5,
    noBuild: [[4, -5, 8, -0.5]], ship: { x: 6, mast: 3.9 }, anchors: [[0, 0], [12, 0], [0, -2], [12, -2]], coupled: true, spacing: 1.4, vehicles: ['loco', 'wagon', 'wagon', 'wagon'], mats: ['deck', 'timber', 'iron', 'steel', 'chain'], budget: 2230, thrifty: 1760,
    tip: "A coal barge is moored under the middle. Go over the top there, and leave the engine its headroom.",
    solution: [...truss(0, 12, 2.5, 'steel', 'steel'), ...hang('iron', [0, -2], [2, 0]), ...hang('iron', [12, -2], [10, 0])] },

  { id: 't5', age: 'steam', name: "The incline", gap: 10, water: -5,
    yR: 1, anchors: [[0, 0], [10, 1], [0, -2], [10, -1]], coupled: true, spacing: 1.4, vehicles: ['loco', 'wagon'], mats: ['deck', 'timber', 'iron', 'steel', 'chain'], budget: 1350, thrifty: 1070,
    tip: "Trains hate steep hills. Spread the climb out.",
    solution: rib([[0, 0], [2, 0], [3.5, 0.5], [5, 0.5], [6.5, 1], [8, 1], [10, 1]], -1.5, 'iron', 'iron', -2) },

  { id: 't6', age: 'steam', name: "Mill town", gap: 14, water: -6,
    latch: [7, 0], lift: { zone: [5, -6, 9, 5.5] }, anchors: [[0, 0], [14, 0], [-1, 6], [15, 6]], coupled: true, spacing: 1.4, vehicles: ['loco', 'wagon', 'wagon'], mats: ['deck', 'timber', 'iron', 'steel', 'winch', 'chain'], budget: 2500, thrifty: 1970,
    tip: "The paddle steamer goes first, then the train. Split the middle and lift both halves, but make them fit for an engine.",
    solution: [...[0, 1].flatMap(f => { const X = x => f ? 14 - x : x, P = a => a.map(([x, y]) => [X(x), y]); return [...run('deck', ...P([[0, 0], [2, 0], [4, 0], [6, 0], [7, 0]])), ...run('steel', ...P([[1, -1.5], [3, -1.5], [5, -1.5], [7, 0]])), ...run('iron', ...P([[0, 0], [1, -1.5], [2, 0], [3, -1.5], [4, 0], [5, -1.5], [6, 0]])), B('winch', X(-1), 6, X(4), 0), B('chain', X(-1), 6, X(6), 0)]; })] },

  { id: 't7', age: 'steam', name: "Double header", gap: 16, water: -6,
    piers: [{ x: 8, w: 1.6, top: -3 }], anchors: [[0, 0], [16, 0], [0, -2], [16, -2], [7.5, -3], [8.5, -3]], coupled: true, spacing: 1.6, vehicles: ['loco', 'loco', 'wagon', 'wagon'], mats: ['deck', 'timber', 'iron', 'steel', 'chain'], budget: 2920, thrifty: 2315,
    tip: "Two engines, pounding together.",
    solution: [...rib(flat(0, 16), -2, 'steel', 'steel', -2), ...run('steel', [7, -2], [7.5, -3], [8, 0], [8.5, -3], [9, -2])] },

  { id: 't8', age: 'steam', name: "Grand viaduct", gap: 32, water: -8,
    piers: [{ x: 8, w: 1.6, top: -3 }, { x: 16, w: 1.6, top: -3 }, { x: 24, w: 1.6, top: -3 }], noBuild: [[18, -8, 22, -0.5]], ship: { x: 20, mast: 6.9 }, anchors: [[0, 0], [32, 0], [0, -2], [32, -2], [7.5, -3], [8.5, -3], [15.5, -3], [16.5, -3], [23.5, -3], [24.5, -3]], coupled: true, spacing: 1.4, vehicles: ['loco', 'wagon', 'wagon', 'wagon', 'wagon'], mats: ['deck', 'timber', 'iron', 'steel', 'chain'], budget: 5050, thrifty: 3980,
    tip: "The longest bridge in the land, and someone has moored in the third arch.",
    solution: [...rib(flat(0, 16), -2, 'iron', 'iron', -2), ...truss(16, 24, 2.5, 'iron', 'iron'), ...truss(24, 32, -2, 'iron', 'iron'), B('iron', 31, -2, 32, -2), ...[8, 16, 24].flatMap(x => [...hang('iron', [x, 0], [x - 0.5, -3], [x + 0.5, -3]), ...(x < 24 ? [B('iron', x - 1, -2, x - 0.5, -3)] : []), ...(x !== 16 ? [B('iron', x + 1, -2, x + 0.5, -3)] : [])])] },

  // ----- Modern Age: quake shakes the ground sideways from one time to another -----
  { id: 'o1', age: 'modern', name: 'Tremor', gap: 12, water: -5,
    anchors: [[0, 0], [12, 0], [0, -2], [12, -2]], vehicles: ['car', 'truck', 'car'], quake: { amp: 5, hz: 1.6, from: 3, to: 9 }, mats: ['deck', 'steel', 'cable'], budget: 1930, thrifty: 1530,
    tip: 'The ground is going to shake sideways. Triangles keep the road from swaying.',
    solution: [...truss(0, 12, -2, 'steel', 'steel'), B('steel', 0, -2, 1, -2), B('steel', 11, -2, 12, -2)] },

  { id: 'o2', age: 'modern', name: 'Cable-stayed', gap: 20, water: -7,
    anchors: [[0, 0], [20, 0], [-1, 7], [21, 7]], vehicles: ['car', 'bus', 'car'], quake: { amp: 4, hz: 1.2, from: 4, to: 11 }, mats: ['deck', 'steel', 'cable'], budget: 3500, thrifty: 2775,
    tip: 'Cables reach a long way. Give the road some stiffness of its own, because slack cables do nothing in a quake.',
    solution: [...truss(0, 20, -1.5, 'steel', 'steel'), ...run('cable', [4, 0], [-1, 7], [8, 0]), ...run('cable', [16, 0], [21, 7], [12, 0])] },

  { id: 'o3', age: 'modern', name: 'Rush hour', gap: 24, water: -8,
    piers: [{ x: 12, w: 2, top: -3 }], anchors: [[0, 0], [24, 0], [0, -2], [24, -2], [11.5, -3], [12.5, -3], [-1, 7], [25, 7]], vehicles: ['truck', 'bus', 'truck'], quake: { amp: 5.5, hz: 1.4, from: 3, to: 14 }, mats: ['deck', 'steel', 'cable'], budget: 4930, thrifty: 3910,
    tip: 'Heavy trucks and the big one, together.',
    solution: [...truss(0, 24, -2, 'steel', 'steel'), B('steel', 0, -2, 1, -2), B('steel', 23, -2, 24, -2), ...run('steel', [11, -2], [11.5, -3], [12, 0], [12.5, -3], [13, -2]),
      ...run('cable', [4, 0], [-1, 7], [8, 0]), ...run('cable', [20, 0], [25, 7], [16, 0])] },

  { id: 'o4', age: 'modern', name: "School run", gap: 10, water: -5,
    noBuild: [[2, -5, 8, -0.5]], ship: { x: 5, mast: 3.9 }, anchors: [[0, 0], [10, 0]], quake: { amp: 4, hz: 1.5, from: 3, to: 9 }, vehicles: ['car', 'bus'], mats: ['deck', 'steel', 'cable'], budget: 1690, thrifty: 1340,
    tip: "A yacht has moored underneath, so build upwards. The bus is tall: leave it some headroom.",
    solution: truss(0, 10, 2.5, 'steel', 'steel') },

  { id: 'o5', age: 'modern', name: "Overpass", gap: 14, water: -5,
    yR: 1, anchors: [[0, 0], [14, 1], [0, -2], [14, -1]], quake: { amp: 2.5, hz: 1.6, from: 3, to: 10 }, vehicles: ['car', 'truck', 'car'], mats: ['deck', 'steel', 'cable'], budget: 2700, thrifty: 2135,
    tip: "Uphill, with a truck, in an earthquake.",
    solution: [...run('deck', [0, 0], [2, 0], [3.5, 0.5], [5.5, 0.5], [7.5, 0.5], [9, 1], [10.5, 1], [12.5, 1], [14, 1]),
      ...run('steel', [0, -2], [1, -2], [3, -2], [4.5, -2], [6.5, -2], [8.5, -2], [10, -1.5], [11.5, -1.5], [13, -1.5], [14, -1]),
      ...run('steel', [0, 0], [1, -2], [2, 0], [3, -2], [3.5, 0.5], [4.5, -2], [5.5, 0.5], [6.5, -2], [7.5, 0.5], [8.5, -2], [9, 1], [10, -1.5], [10.5, 1], [11.5, -1.5], [12.5, 1], [13, -1.5], [14, 1])] },

  { id: 'o6', age: 'modern', name: "Aftershock", gap: 18, water: -7,
    latch: [9, 0], lift: { zone: [7, -7, 11, 5.5] }, anchors: [[0, 0], [18, 0], [-1, 6], [19, 6]], quake: { amp: 4, hz: 1, from: 13.5, to: 24 }, vehicles: ['truck', 'car', 'car'], mats: ['deck', 'steel', 'winch', 'cable'], budget: 3270, thrifty: 2580,
    tip: "The freighter gets through just in time. The ground shakes as soon as the road closes.",
    solution: [...[0, 1].flatMap(f => { const X = x => f ? 18 - x : x, P = a => a.map(([x, y]) => [X(x), y]); return [...run('deck', ...P([[0, 0], [2, 0], [4, 0], [6, 0], [8, 0], [9, 0]])), ...run('steel', ...P([[1, -1.5], [3, -1.5], [5, -1.5], [7, -1.5], [9, 0]])), ...run('steel', ...P([[0, 0], [1, -1.5], [2, 0], [3, -1.5], [4, 0], [5, -1.5], [6, 0], [7, -1.5], [8, 0]])), B('winch', X(-1), 6, X(4), 0), B('cable', X(-1), 6, X(6), 0)]; })] },

  { id: 'o7', age: 'modern', name: "Shipping lane", gap: 22, water: -7,
    noBuild: [[6, -7, 16, -0.5]], ship: { x: 11, mast: 5.6 }, anchors: [[0, 0], [22, 0], [0, -2], [22, -2], [-1, 7], [23, 7]], quake: { amp: 3.5, hz: 1.2, from: 4, to: 12 }, vehicles: ['bus', 'car', 'car'], mats: ['deck', 'steel', 'cable'], budget: 4550, thrifty: 3600,
    tip: "Keep the shipping lane clear. All the strength has to be at the ends or above.",
    solution: [...truss(0, 22, 2.5, 'steel', 'steel'), ...hang('cable', [-1, 7], [5, 2.5], [9, 2.5]), ...hang('cable', [23, 7], [17, 2.5], [13, 2.5])] },

  { id: 'o8', age: 'modern', name: "The big one", gap: 28, water: -8,
    piers: [{ x: 9, w: 1.6, top: -3 }, { x: 19, w: 1.6, top: -3 }], anchors: [[0, 0], [28, 0], [0, -2], [28, -2], [-1, 7], [29, 7], [8.5, -3], [9.5, -3], [18.5, -3], [19.5, -3]], quake: { amp: 4.5, hz: 1.4, from: 3, to: 16 }, vehicles: ['bus', 'truck', 'truck'], mats: ['deck', 'steel', 'cable'], budget: 5000, thrifty: 3960,
    tip: "Three spans, thirty tons of traffic, and the worst quake on record.",
    solution: [...rib(flat(0, 28), -2, 'steel', 'steel', -2), ...[9, 19].flatMap(x => hang('steel', [x, -2], [x - 0.5, -3], [x + 0.5, -3])), ...hang('cable', [-1, 7], [4, 0]), ...hang('cable', [29, 7], [24, 0])] },

  // ----- Space Age: gravity flips; wheels are magnetic -----
  { id: 'p1', age: 'space', name: 'Which way is up?', gap: 10, water: -5,
    anchors: [[0, 0], [10, 0], [0, -2], [10, -2]], vehicles: ['rover'], flip: { first: 3.5, every: 2.5 }, mats: ['deck', 'carbon', 'cable'], budget: 1780, thrifty: 1410,
    tip: 'Gravity flips every few seconds. Magnetic wheels hold on, so your bridge gets pulled up as hard as it was pushed down.',
    solution: [...truss(0, 10, -2, 'carbon', 'carbon'), B('carbon', 0, -2, 1, -2), B('carbon', 9, -2, 10, -2)] },

  { id: 'p2', age: 'space', name: 'Tied down', gap: 16, water: -6,
    anchors: [[0, 0], [16, 0], [-1, 6], [17, 6], [0, -4], [16, -4]], vehicles: ['rover', 'rover'], flip: { first: 3, every: 2 }, mats: ['deck', 'carbon', 'cable'], budget: 3280, thrifty: 2595,
    tip: 'Cables from above go slack when gravity flips. Cables from below hold on when it does.',
    solution: [...truss(0, 16, 2, 'carbon', 'carbon'), ...run('cable', [5, 2], [-1, 6]), ...run('cable', [11, 2], [17, 6]), ...run('cable', [0, -4], [6, 0]), ...run('cable', [16, -4], [10, 0])] },

  { id: 'p3', age: 'space', name: 'Launch day', gap: 18, water: -7,
    noBuild: [[6, -7, 12, -0.5]], ship: { x: 9, mast: 5.9 }, anchors: [[0, 0], [18, 0], [0, -3], [18, -3], [-1, 6], [19, 6]], vehicles: ['rover', 'hauler'], flip: { first: 3, every: 2.2 }, mats: ['deck', 'carbon', 'cable'], budget: 3860, thrifty: 3050,
    tip: "A hover barge is loading for the launch. Keep clear of it, whichever way is down.",
    solution: [...truss(0, 18, 2.5, 'carbon', 'carbon'), ...hang('cable', [-1, 6], [5, 2.5]), ...hang('cable', [19, 6], [13, 2.5]), ...hang('cable', [0, -3], [4, 0]), ...hang('cable', [18, -3], [14, 0])] },

  { id: 'p4', age: 'space', name: "Crater rim", gap: 12, water: -6,
    yR: 1, anchors: [[0, 0], [12, 1], [0, -2], [12, -1]], flip: { first: 3, every: 2 }, vehicles: ['rover', 'rover'], mats: ['deck', 'carbon', 'cable'], budget: 2090, thrifty: 1650,
    tip: "Uphill or downhill? Depends when you ask.",
    solution: rib([[0, 0], [2, 0], [3.5, 0.5], [5, 0.5], [6.5, 1], [8, 1], [10, 1], [12, 1]], -1.5, 'carbon', 'carbon', -2) },

  { id: 'p5', age: 'space', name: "No floor", gap: 12, water: -7,
    latch: [12, 0], lift: { zone: [8.8, -7, 11.8, 4.5] }, anchors: [[0, 0], [12, 0], [0, 6], [13, 6]], flip: { first: 14, every: 2.4 }, vehicles: ['hauler'], mats: ['deck', 'carbon', 'winch', 'cable'], budget: 2290, thrifty: 1800,
    tip: "Lift the whole road for the barge. Once it locks, gravity starts flipping and the winch is no help at all.",
    solution: [...truss(0, 12, -2, 'carbon', 'carbon'), B('winch', 0, 6, 4, 0)] },

  { id: 'p6', age: 'space', name: "Flutter", gap: 12, water: -6,
    anchors: [[0, 0], [12, 0], [0, -2], [12, -2]], flip: { first: 2.5, every: 1.2 }, vehicles: ['hauler', 'rover'], mats: ['deck', 'carbon', 'cable'], budget: 2130, thrifty: 1690,
    tip: "Gravity flips faster here. The bridge never gets time to settle.",
    solution: rib(flat(0, 12), -2, 'carbon', 'carbon', -2) },

  { id: 'p7', age: 'space', name: "Meteor shower", gap: 14, water: -6,
    anchors: [[0, 0], [14, 0], [0, -2], [14, -2], [-1, 6], [15, 6]], flip: { first: 4, every: 2.5 }, boulders: [{ t: 3, x: 4 }, { t: 5, x: 10 }, { t: 7, x: 7 }], vehicles: ['rover', 'rover'], mats: ['deck', 'carbon', 'cable'], budget: 2770, thrifty: 2195,
    tip: "Meteors on the way down, gravity on the way up.",
    solution: [...rib(flat(0, 14), -2, 'carbon', 'carbon', -2), ...hang('cable', [-1, 6], [4, 0]), ...hang('cable', [15, 6], [10, 0])] },

  { id: 'p8', age: 'space', name: "The last crossing", gap: 24, water: -8,
    piers: [{ x: 12, w: 1.8, top: -3 }], noBuild: [[16, -8, 20, -0.5]], ship: { x: 18, mast: 6.9 }, anchors: [[0, 0], [24, 0], [0, -2], [24, -2], [-1, 7], [25, 7], [11.5, -3], [12.5, -3]], flip: { first: 3, every: 2.2 }, boulders: [{ t: 4, x: 6 }, { t: 7, x: 18 }, { t: 10, x: 14 }], vehicles: ['rover', 'hauler', 'rover'], mats: ['deck', 'carbon', 'cable'], budget: 5440, thrifty: 4300,
    tip: "From stone wheels to this. Meteors above, a barge below, and one more bridge.",
    solution: [...rib(flat(0, 12), -2, 'carbon', 'carbon', -2).slice(0, -1), ...truss(12, 24, 3, 'carbon', 'carbon'), ...run('carbon', [11, -2], [11.5, -3], [12, 0], [12.5, -3]), ...hang('cable', [-1, 7], [4, 0], [6, 0]), ...hang('cable', [25, 7], [19, 3]), ...hang('cable', [24, -2], [20, 0])] },
];
export { B, run, deck, truss, range };
