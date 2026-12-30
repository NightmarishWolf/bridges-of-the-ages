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
// Ties each anchor to the n nearest joints of the shape below the road
const tie = (m, shape, anchors, n = 2, far = 3.4) => {
  const road = new Set(shape.filter(b => b.m === 'deck').flatMap(b => [[b.x1, b.y1], [b.x2, b.y2]]).map(String)), low = [...new Set(shape.flatMap(b => [[b.x1, b.y1], [b.x2, b.y2]]).map(String))].filter(k => !road.has(k)).map(k => k.split(',').map(Number));
  return [...shape, ...anchors.flatMap(([x, y]) => low.map(([u, v]) => [Math.hypot(u - x, v - y), u, v]).filter(d => d[0] > 0.3 && d[0] <= far).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, n).map(d => B(m, x, y, d[1], d[2])))];
};
// Road joints up a slope from a to b, on the grid, none further apart than a road piece can span
const slope = ([ax, ay], [bx, by]) => {
  const g = (by - ay) / (bx - ax), pts = [[ax, ay]];
  while (pts[pts.length - 1][0] < bx) {
    const [x, y] = pts[pts.length - 1]; let best = null, most = -9;
    for (let dx = 0.5; dx <= 2; dx += 0.5) for (let dy = -0.5; dy <= 2; dy += 0.5) { const X = x + dx, Y = y + dy, rest = Math.hypot(bx - X, by - Y); if (Math.hypot(dx, dy) > 2 || X > bx || (X === bx && Y !== by) || (X < bx && rest < 1)) continue; const s = dx - 2 * Math.abs(Y - ay - g * (X - ax)); if (s > most) { most = s; best = [X, Y]; } }
    pts.push(best);
  }
  return pts;
};
const hang = (m, from, ...to) => to.map(([x, y]) => B(m, ...from, x, y));      // ropes from one point

// A catapult that keeps firing: the first boulder lands at time t and the rest one after another. Each number is where along the bridge
// it lands, on the near side, or on the far side if it is negative
const volley = (t, every, ...at) => at.map((x, i) => ({ t: +(t + i * every).toFixed(2), x: Math.abs(x), side: x < 0 ? -1 : 1, mass: 0.4 }));

// as() gives every piece of a shape its own material, one letter each; a dot leaves the piece out
const LETTER = { d: 'deck', t: 'timber', v: 'vine', s: 'stone', b: 'bronze', i: 'iron', c: 'chain', w: 'winch', S: 'steel', k: 'cable', C: 'carbon', r: 'rope', M: 'mast', p: 'pole' };
// The same as one compact text: a letter and x1,y1,x2,y2 for every piece
const unpack = text => text.split(' ').map(t => B(LETTER[t[0]], ...t.slice(1).split(',').map(Number)));
const as = (shape, letters) => shape.flatMap((b, i) => (letters[i] === '.' ? [] : [{ ...b, m: LETTER[letters[i]] }]));

export const AGES = [
  { id: 'stone', name: 'Stone Age', money: 'shells', blurb: 'Logs, vines and very big rocks', road: 'Log road' },
  { id: 'bronze', name: 'Bronze Age', money: 'ingots', blurb: 'Metal beams, and ships in the way', road: 'Plank road' },
  { id: 'iron', name: 'Iron Age', money: 'denarii', blurb: 'Catapults fire while you cross', road: 'Plank road' },
  { id: 'medieval', name: 'Middle Ages', money: 'crowns', blurb: 'Drawbridges, and ships that will not wait', road: 'Oak road' },
  { id: 'sail', name: 'Age of Sail', money: 'doubloons', blurb: 'Storm gusts that shake, lift and twist', road: 'Plank road' },
  { id: 'steam', name: 'Age of Steam', money: 'pounds', blurb: 'Trains that shake the bridge, and steamers under it', road: 'Railway' },
  { id: 'electric', name: 'Electric Age', money: 'dollars', blurb: 'Trams, city lights, and live wires that short out metal', road: 'Tram street' },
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

  { id: 's5n', was: 's5', fresh: true, age: 'stone', name: "Cliff path", gap: 10, speed: 2.5, yR: 3, water: -4, anchors: [[0, 0], [10, 3], [0, -2], [10, 1]], vehicles: ['cart', 'cart'], mats: ['deck', 'timber', 'vine', 'stone'], budget: 670, thrifty: 530,
    tip: "The other side is a cliff. Climb it steeply, and keep the triangles going all the way up.",
    solution: as(tie('timber', rib(slope([0, 0], [10, 3]), -1, 'timber', 'timber'), [[0, -2], [10, 1]], 1, 2.5),
      'dddddddt.tt.ttsttttttttttttss') },

  { id: 's6', age: 'stone', name: 'Mammoth', gap: 8, water: -5,
    anchors: [[0, 0], [8, 0], [0, -3], [8, -3]], vehicles: ['mammoth'], mats: ['deck', 'timber', 'stone'], budget: 580, thrifty: 455,
    tip: 'Mammoths are heavy. Stone snaps when stretched but barely notices being squeezed, so build an arch.',
    solution: [...deck(0, 8), ...run('stone', [0, -3], [2, -1.5], [4, -1], [6, -1.5], [8, -3]),
      ...run('timber', [0, 0], [2, -1.5], [2, 0], [4, -1], [4, 0]), ...run('timber', [8, 0], [6, -1.5], [6, 0], [4, -1])] },

  { id: 's7n', was: 's7', fresh: true, age: 'stone', name: "Spring flood", gap: 12, water: -5, flood: { t: 5, rise: 3.5 }, anchors: [[0, 0], [12, 0], [0, -3], [12, -3], [-1, 4], [13, 4]], vehicles: ['cart', 'mammoth', 'cart'], mats: ['deck', 'timber', 'vine', 'stone'], budget: 670, thrifty: 530,
    tip: "The river is about to rise to the blue line, and it tears away everything it touches. Stay above it.",
    solution: as([...truss(0, 12, -1), ...hang('vine', [-1, 4], [2, 0], [4, 0], [6, 0]), ...hang('vine', [13, 4], [10, 0], [8, 0])],
      'ddddddt...ttttt....tttt.vv.v') },

  { id: 's8j', was: ['s8n', 's8'], fresh: true, age: 'stone', name: "The long migration", gap: 73, yR: 1, water: -9, speed: 4, flood: {t: 19, rise: 4.8}, piers: [{x: 3, w: 1.6, top: -3.5}, {x: 10, w: 8, top: -2, land: true}, {x: 17, w: 1.6, top: -3.5}, {x: 20, w: 1.6, top: -2.5}, {x: 27, w: 8, top: 1, land: true}, {x: 45, w: 8, top: 1, land: true}, {x: 52, w: 1.6, top: -2.5}, {x: 55, w: 1.6, top: -3.5}, {x: 61, w: 6, top: -2, land: true}, {x: 67, w: 1.6, top: -3.5}, {x: 70, w: 1.6, top: -2.5}], anchors: [[0, 0], [73, 1], [0, -2], [73, -1], [6, -2], [14, -2], [6, -4], [14, -4], [23, 1], [31, 1], [23, -1], [31, -1], [41, 1], [49, 1], [41, -1], [49, -1], [58, -2], [64, -2], [58, -4], [64, -4], [2.5, -3.5], [3.5, -3.5], [16.5, -3.5], [17.5, -3.5], [19.5, -2.5], [20.5, -2.5], [51.5, -2.5], [52.5, -2.5], [54.5, -3.5], [55.5, -3.5], [66.5, -3.5], [67.5, -3.5], [69.5, -2.5], [70.5, -2.5], [30, 7], [42, 7]], vehicles: ['mammoth', 'cart', 'mammoth', 'cart', 'mammoth'], mats: ['deck', 'timber', 'vine', 'stone'], budget: 3770, thrifty: 2970,
    tip: "Down to the ledge, up to the plateau, over the canyon on vines, then down again just as the river rises. Do not build too deep.",
    solution: unpack('d0,0,1.5,-0.5 d1.5,-0.5,3,-1 d3,-1,4.5,-1.5 d4.5,-1.5,6,-2 t2.5,-2.5,4,-3 t4,-3,5.5,-3.5 t0,0,1,-2 t1,-2,1.5,-0.5 t1.5,-0.5,2.5,-2.5 t2.5,-2.5,3,-1 t3,-1,4,-3 t4,-3,4.5,-1.5 t4.5,-1.5,5.5,-3.5 t5.5,-3.5,6,-2 t0,-2,1,-2 t6,-4,5.5,-3.5 t6,-4,4,-3 t2.5,-3.5,2.5,-2.5 t2.5,-3.5,4,-3 t3.5,-3.5,4,-3 t3.5,-3.5,2.5,-2.5 d14,-2,15.5,-1.5 d15.5,-1.5,17,-1 d17,-1,18.5,-0.5 d18.5,-0.5,20,0 d20,0,21.5,0.5 d21.5,0.5,23,1 t16.5,-3,18,-2.5 t19.5,-2,21,-1.5 t21,-1.5,22.5,-1 t14,-2,15,-3.5 t15,-3.5,15.5,-1.5 t15.5,-1.5,16.5,-3 t16.5,-3,17,-1 t17,-1,18,-2.5 t18,-2.5,18.5,-0.5 t18.5,-0.5,19.5,-2 t19.5,-2,20,0 t20,0,21,-1.5 t21,-1.5,21.5,0.5 t21.5,0.5,22.5,-1 t22.5,-1,23,1 t14,-4,15,-3.5 t23,-1,22.5,-1 t23,-1,21,-1.5 t16.5,-3.5,16.5,-3 t16.5,-3.5,18,-2.5 t17.5,-3.5,16.5,-3 t17.5,-3.5,18,-2.5 t19.5,-2.5,19.5,-2 t19.5,-2.5,18,-2.5 t19.5,-2.5,21,-1.5 t20.5,-2.5,19.5,-2 t20.5,-2.5,21,-1.5 d31,1,33,1 d33,1,35,1 d35,1,37,1 d37,1,39,1 d39,1,41,1 t34,-1,36,-1 t36,-1,38,-1 t38,-1,40,-1 t31,1,32,-1 t32,-1,33,1 t33,1,34,-1 t34,-1,35,1 t35,1,36,-1 t36,-1,37,1 t37,1,38,-1 t38,-1,39,1 t39,1,40,-1 t40,-1,41,1 t31,-1,32,-1 t41,-1,40,-1 v30,7,33,1 v30,7,35,1 v42,7,39,1 v42,7,37,1 d49,1,50.5,0.5 d50.5,0.5,52,0 d52,0,53.5,-0.5 d53.5,-0.5,55,-1 d55,-1,56.5,-1.5 d56.5,-1.5,58,-2 t50,-1,51.5,-1.5 t51.5,-1.5,53,-2 t54.5,-2.5,56,-3 t56,-3,57.5,-3.5 t49,1,50,-1 t50,-1,50.5,0.5 t50.5,0.5,51.5,-1.5 t51.5,-1.5,52,0 t52,0,53,-2 t53,-2,53.5,-0.5 t53.5,-0.5,54.5,-2.5 t54.5,-2.5,55,-1 t55,-1,56,-3 t56,-3,56.5,-1.5 t56.5,-1.5,57.5,-3.5 t57.5,-3.5,58,-2 t49,-1,50,-1 t58,-4,57.5,-3.5 t58,-4,56,-3 t51.5,-2.5,51.5,-1.5 t51.5,-2.5,50,-1 t52.5,-2.5,53,-2 t52.5,-2.5,51.5,-1.5 t54.5,-3.5,54.5,-2.5 t54.5,-3.5,56,-3 t54.5,-3.5,53,-2 t55.5,-3.5,56,-3 t55.5,-3.5,54.5,-2.5 d64,-2,65.5,-1.5 d65.5,-1.5,67,-1 d67,-1,68.5,-0.5 d68.5,-0.5,70,0 d70,0,71.5,0.5 d71.5,0.5,73,1 t66.5,-3,68,-2.5 t69.5,-2,71,-1.5 t71,-1.5,72.5,-1 t64,-2,65,-3.5 t65,-3.5,65.5,-1.5 t65.5,-1.5,66.5,-3 t66.5,-3,67,-1 t67,-1,68,-2.5 t68,-2.5,68.5,-0.5 t68.5,-0.5,69.5,-2 t69.5,-2,70,0 t70,0,71,-1.5 t71,-1.5,71.5,0.5 t71.5,0.5,72.5,-1 t72.5,-1,73,1 t73,-1,72.5,-1 t73,-1,71,-1.5 t64,-4,65,-3.5 t66.5,-3.5,66.5,-3 t66.5,-3.5,68,-2.5 t67.5,-3.5,66.5,-3 t67.5,-3.5,68,-2.5 t69.5,-2.5,69.5,-2 t69.5,-2.5,68,-2.5 t69.5,-2.5,71,-1.5 t70.5,-2.5,69.5,-2 t70.5,-2.5,71,-1.5') },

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

  { id: 'b3n', was: 'b3', fresh: true, age: 'bronze', name: "Leap of faith", gap: 20, water: -6, speed: 8, piers: [{ x: 7, w: 1.6, top: -2 }, { x: 13.5, w: 1.6, top: -2 }], noBuild: [[8, -6, 12, 7]], leap: [8, 2, 12, 1.5], anchors: [[0, 0], [20, 0], [0, -2], [20, -2], [6.5, -2], [7.5, -2], [13, -2], [14, -2]], vehicles: ['chariot', 'chariot'], mats: ['deck', 'timber', 'vine', 'stone', 'bronze'], budget: 1280, thrifty: 1010,
    tip: "The middle can not be bridged, so the chariots will have to fly. Build a ramp, and something solid to land on.",
    solution: as(tie('bronze', [...rib([[0, 0], [2, 0], [3.5, 0.5], [5, 1], [6.5, 1.5], [8, 2]], -1.5, 'bronze', 'bronze'), ...rib([[12, 1.5], [13.5, 1], [15, 0.5], [16.5, 0], [18.5, 0], [20, 0]], -1.5, 'bronze', 'bronze')], [[0, -2], [6.5, -2], [7.5, -2], [13, -2], [14, -2], [20, -2]], 3),
      'dddddtt..tsttttt.ttdddddt.t.tttsbsttsts.tttt..t..st.s.') },

  { id: 'b4n', was: 'b4', fresh: true, age: 'bronze', name: "Grandfather's bridge", gap: 14, water: -6, anchors: [[0, 0], [14, 0], [0, -2], [14, -2], [-1, 5], [15, 5]], old: [...truss(0, 6, -1.5), ...truss(10, 14, -1.5)], vehicles: ['oxcart', 'oxcart', 'oxcart'], mats: ['deck', 'timber', 'vine', 'stone', 'bronze'], budget: 370, thrifty: 300,
    tip: "The dark pieces are what is left of an old bridge. They are free but you can not move them. Close the gap and take the strain off them.",
    solution: as([...deck(6, 10), ...run('bronze', [5, -1.5], [7, -1.5], [9, -1.5], [11, -1.5]), ...run('bronze', [6, 0], [7, -1.5], [8, 0], [9, -1.5], [10, 0]), B('bronze', 0, -2, 1, -1.5), B('bronze', 14, -2, 13, -1.5), ...hang('vine', [-1, 5], [2, 0], [4, 0], [6, 0]), ...hang('vine', [15, 5], [12, 0], [10, 0], [8, 0])],
      'ddtt.ttttt..v..v.') },

  { id: 'b5n', was: 'b5', fresh: true, age: 'bronze', name: "Olive oil", gap: 12, water: -5, gentle: 0.045, anchors: [[0, 0], [12, 0], [0, -2], [12, -2]], vehicles: ['oxcart', 'oxcart'], mats: ['deck', 'timber', 'vine', 'stone', 'bronze'], budget: 910, thrifty: 720,
    tip: "The jars are full to the brim. If any part of the road moves too far, they spill, so build it far stiffer than it needs to be.",
    solution: as(rib(flat(0, 12), -2, 'bronze', 'bronze', -2),
      'dddddd.ttt.bsttttttttsbss') },

  { id: 'b6', age: 'bronze', name: "Two ships", gap: 18, water: -5,
    piers: [{ x: 9, w: 1.6, top: -2 }], noBuild: [[2, -5, 7, -0.5], [11, -5, 16, -0.5]], ship: [{ x: 4.5, mast: 3.9 }, { x: 13.5, mast: 3.9 }], anchors: [[0, 0], [18, 0], [8.5, -2], [9.5, -2]], vehicles: ['chariot', 'oxcart'], mats: ['deck', 'timber', 'vine', 'stone', 'bronze'], budget: 2850, thrifty: 2260,
    tip: "Nothing fits under the road here except on the rock. Two bridges, back to back.",
    solution: [...truss(0, 18, 2, 'bronze', 'bronze'), B('bronze', 8.5, -2, 8, 0), B('bronze', 8.5, -2, 10, 0), B('bronze', 9.5, -2, 8, 0), B('bronze', 9.5, -2, 10, 0)] },

  { id: 'b7n', was: 'b7', fresh: true, age: 'bronze', name: "High tide", gap: 18, water: -6, flood: { t: 6, rise: 4 }, piers: [{ x: 9, w: 1.8, top: -3 }], anchors: [[0, 0], [18, 0], [0, -1.5], [18, -1.5], [8.5, -3], [9.5, -3], [-1, 5], [19, 5]], vehicles: ['chariot', 'oxcart', 'oxcart'], mats: ['deck', 'timber', 'vine', 'stone', 'bronze'], budget: 1050, thrifty: 830,
    tip: "The rock in the middle looks useful, until the tide comes in and takes everything off it.",
    solution: as([...rib(flat(0, 18), -1.5, 'bronze', 'bronze', -1.5), ...hang('vine', [-1, 5], [4, 0], [6, 0]), ...hang('vine', [19, 5], [14, 0], [12, 0])],
      'ddddddddd...tt..ttt....tt.ttt..ttttt.vvvv') },

  { id: 'b8j', was: ['b8n', 'b8'], fresh: true, age: 'bronze', name: "Procession of giants", gap: 89, yR: -1, water: -9, speed: 4, old: [{m: 'deck', x1: 0, y1: 0, x2: 2, y2: 0}, {m: 'deck', x1: 2, y1: 0, x2: 4, y2: 0}, {m: 'deck', x1: 4, y1: 0, x2: 6, y2: 0}, {m: 'deck', x1: 6, y1: 0, x2: 8, y2: 0}, {m: 'deck', x1: 8, y1: 0, x2: 10, y2: 0}, {m: 'deck', x1: 10, y1: 0, x2: 12, y2: 0}, {m: 'timber', x1: 1, y1: -2, x2: 3, y2: -2}, {m: 'timber', x1: 3, y1: -2, x2: 5, y2: -2}, {m: 'timber', x1: 5, y1: -2, x2: 7, y2: -2}, {m: 'timber', x1: 7, y1: -2, x2: 9, y2: -2}, {m: 'timber', x1: 9, y1: -2, x2: 11, y2: -2}, {m: 'timber', x1: 0, y1: 0, x2: 1, y2: -2}, {m: 'timber', x1: 1, y1: -2, x2: 2, y2: 0}, {m: 'timber', x1: 2, y1: 0, x2: 3, y2: -2}, {m: 'timber', x1: 3, y1: -2, x2: 4, y2: 0}, {m: 'timber', x1: 4, y1: 0, x2: 5, y2: -2}, {m: 'timber', x1: 5, y1: -2, x2: 6, y2: 0}, {m: 'timber', x1: 6, y1: 0, x2: 7, y2: -2}, {m: 'timber', x1: 7, y1: -2, x2: 8, y2: 0}, {m: 'timber', x1: 8, y1: 0, x2: 9, y2: -2}, {m: 'timber', x1: 9, y1: -2, x2: 10, y2: 0}, {m: 'timber', x1: 10, y1: 0, x2: 11, y2: -2}, {m: 'timber', x1: 11, y1: -2, x2: 12, y2: 0}], noBuild: [[46, -9, 50, 2.4]], ship: {x: 48, mast: 11}, piers: [{x: 6, w: 1.6, top: -3}, {x: 16, w: 8, top: 0, land: true}, {x: 24, w: 1.6, top: -2}, {x: 28, w: 1.6, top: -1}, {x: 36, w: 8, top: 4, land: true}, {x: 44.5, w: 1.6, top: 1.5}, {x: 51.5, w: 1.6, top: 1.5}, {x: 60, w: 8, top: 4, land: true}, {x: 67, w: 1.6, top: -1}, {x: 72, w: 1.6, top: -2}, {x: 76, w: 1.6, top: -3}, {x: 82, w: 1.6, top: -4}], anchors: [[0, 0], [89, -1], [0, -2], [89, -3], [12, 0], [20, 0], [12, -2], [20, -2], [32, 4], [40, 4], [32, 2], [40, 2], [56, 4], [64, 4], [56, 2], [64, 2], [5.5, -3], [6.5, -3], [23.5, -2], [24.5, -2], [27.5, -1], [28.5, -1], [44, 1.5], [45, 1.5], [51, 1.5], [52, 1.5], [66.5, -1], [67.5, -1], [71.5, -2], [72.5, -2], [75.5, -3], [76.5, -3], [81.5, -4], [82.5, -4]], vehicles: ['chariot', 'colossus', 'oxcart', 'colossus', 'oxcart'], mats: ['deck', 'timber', 'vine', 'stone', 'bronze'], budget: 7680, thrifty: 6060,
    tip: "Shore up the old bridge, climb to the temple hill, arch over the mast, and bring the giants down gently to the harbour.",
    solution: unpack('b0,-2,2,0 t0,-2,1,-2 b5.5,-3,4,0 b6.5,-3,8,0 b12,-2,10,0 t12,-2,11,-2 b5.5,-3,6,0 b6.5,-3,6,0 d20,0,21.5,0.5 d21.5,0.5,23,1 d23,1,24.5,1.5 d24.5,1.5,26,2 d26,2,27.5,2.5 d27.5,2.5,29,3 d29,3,30.5,3.5 d30.5,3.5,32,4 t21,-2,22.5,-1.5 t22.5,-1.5,24,-1 t24,-1,25.5,-0.5 t25.5,-0.5,27,0 t27,0,28.5,0.5 t28.5,0.5,30,1 t30,1,31.5,1.5 t20,0,21,-2 b21,-2,21.5,0.5 t21.5,0.5,22.5,-1.5 t23,1,24,-1 b24,-1,24.5,1.5 t24.5,1.5,25.5,-0.5 t26,2,27,0 b27,0,27.5,2.5 t27.5,2.5,28.5,0.5 b28.5,0.5,29,3 t29,3,30,1 b30,1,30.5,3.5 t30.5,3.5,31.5,1.5 b31.5,1.5,32,4 t20,-2,21,-2 b20,-2,22.5,-1.5 t32,2,31.5,1.5 t32,2,30,1 t23.5,-2,22.5,-1.5 t23.5,-2,24,-1 t23.5,-2,21,-2 t24.5,-2,24,-1 t24.5,-2,25.5,-0.5 t24.5,-2,22.5,-1.5 t27.5,-1,27,0 t27.5,-1,28.5,0.5 t27.5,-1,25.5,-0.5 t28.5,-1,28.5,0.5 t28.5,-1,27,0 t28.5,-1,30,1 d40,4,41.5,4.5 d41.5,4.5,43,5 d43,5,45,5 d45,5,47,5 d47,5,49,5 d49,5,51,5 d51,5,53,5 d53,5,54.5,4.5 d54.5,4.5,56,4 t41,2,42.5,2.5 t42.5,2.5,44,3 b44,3,46,3 t46,3,48,3 t48,3,50,3 t50,3,52,3 t52,3,54,2.5 t54,2.5,55.5,2 b40,4,41,2 b41,2,41.5,4.5 t41.5,4.5,42.5,2.5 b42.5,2.5,43,5 b43,5,44,3 s44,3,45,5 t45,5,46,3 s46,3,47,5 t47,5,48,3 t48,3,49,5 s49,5,50,3 t50,3,51,5 t51,5,52,3 s52,3,53,5 b53,5,54,2.5 t54,2.5,54.5,4.5 b54.5,4.5,55.5,2 t55.5,2,56,4 t40,2,41,2 b40,2,42.5,2.5 t56,2,55.5,2 t56,2,54,2.5 s44,1.5,44,3 t44,1.5,42.5,2.5 s44,1.5,46,3 t45,1.5,44,3 s45,1.5,46,3 b45,1.5,42.5,2.5 s51,1.5,50,3 t51,1.5,52,3 b51,1.5,54,2.5 s52,1.5,52,3 t52,1.5,54,2.5 t52,1.5,50,3 d64,4,65.5,3.5 d65.5,3.5,67,3 d67,3,68.5,2.5 d68.5,2.5,70,2 d70,2,71.5,1.5 d71.5,1.5,73,1 d73,1,74.5,0.5 d74.5,0.5,76,0 d76,0,77.5,-0.5 d77.5,-0.5,79,-1 d79,-1,81,-1 d81,-1,83,-1 d83,-1,85,-1 d85,-1,87,-1 d87,-1,89,-1 t65,1.5,66.5,1 b66.5,1,68,0.5 t68,0.5,69.5,0 t69.5,0,71,-0.5 t71,-0.5,72.5,-1 t72.5,-1,74,-1.5 t74,-1.5,75.5,-2 t75.5,-2,77,-2.5 t77,-2.5,78.5,-3 t78.5,-3,80,-3 t80,-3,82,-3 t82,-3,84,-3 t84,-3,86,-3 t86,-3,88,-3 b64,4,65,1.5 s65,1.5,65.5,3.5 b65.5,3.5,66.5,1 b66.5,1,67,3 b67,3,68,0.5 t68,0.5,68.5,2.5 t69.5,0,70,2 b70,2,71,-0.5 t71,-0.5,71.5,1.5 b71.5,1.5,72.5,-1 t72.5,-1,73,1 t74,-1.5,74.5,0.5 b74.5,0.5,75.5,-2 s75.5,-2,76,0 s77,-2.5,77.5,-0.5 b77.5,-0.5,78.5,-3 t78.5,-3,79,-1 s79,-1,80,-3 t80,-3,81,-1 s81,-1,82,-3 s82,-3,83,-1 t83,-1,84,-3 t84,-3,85,-1 t85,-1,86,-3 t86,-3,87,-1 t87,-1,88,-3 t88,-3,89,-1 t89,-3,88,-3 b64,2,65,1.5 b66.5,-1,66.5,1 t66.5,-1,68,0.5 b66.5,-1,65,1.5 s67.5,-1,68,0.5 s67.5,-1,66.5,1 t67.5,-1,69.5,0 t71.5,-2,72.5,-1 t71.5,-2,71,-0.5 t72.5,-2,72.5,-1 t72.5,-2,74,-1.5 t72.5,-2,71,-0.5 s75.5,-3,75.5,-2 t75.5,-3,77,-2.5 t75.5,-3,74,-1.5 s76.5,-3,77,-2.5 t76.5,-3,75.5,-2 t76.5,-3,78.5,-3 s81.5,-4,82,-3 s81.5,-4,80,-3 s82.5,-4,82,-3 s82.5,-4,84,-3') },

  // ----- Iron Age: boulders are [{ t: when it lands, x: where, side: 1 near, -1 far, 0 middle }], see volley() -----
  { id: 'i1', age: 'iron', name: 'Incoming', gap: 8, water: -4,
    anchors: [[0, 0], [8, 0]], vehicles: ['oxcart'], boulders: volley(3, 1.7, 5, -3, 3), mats: ['deck', 'timber', 'iron', 'chain'], budget: 1020, thrifty: 805,
    tip: 'The catapult keeps firing. A full target is hit on the near side, an empty one on the far side, and every hit twists the bridge. Strong pieces and crossbars hold it straight.',
    solution: truss(0, 8, 2, 'iron', 'iron') },

  { id: 'i2', age: 'iron', name: 'Hung on chains', gap: 14, water: -5,
    anchors: [[0, 0], [14, 0], [-1, 5], [15, 5]], vehicles: ['oxcart', 'chariot'], boulders: volley(3, 1.7, 5, -9, 11, -3, 7, -9), mats: ['deck', 'timber', 'iron', 'chain'], budget: 1720, thrifty: 1360,
    tip: 'Chain is long and strong but only pulls. Six boulders now, first on one side, then on the other.',
    solution: [...truss(0, 14, 2, 'iron').map(b => (b.m === 'timber' && (b.x1 < 2 || b.x2 > 12) ? { ...b, m: 'iron' } : b)), ...run('chain', [3, 2], [-1, 5], [5, 2]), ...run('chain', [9, 2], [15, 5], [11, 2])] },

  { id: 'i3n', was: 'i3', fresh: true, age: 'iron', name: "Storm the hill", gap: 12, speed: 3, yR: 5, water: -5, anchors: [[0, 0], [12, 5], [0, -2], [12, 3]], boulders: volley(3.5, 1.7, 6, -9, 4, -2.5), vehicles: ['chariot', 'oxcart'], mats: ['deck', 'timber', 'iron', 'chain', 'stone'], budget: 1390, thrifty: 1100,
    tip: "Their fort is up a very steep hill, and they saw you coming.",
    solution: as(tie('iron', rib(slope([0, 0], [12, 5]), -1.5, 'iron', 'iron'), [[0, -2], [12, 3]]),
      'ddddddddtttttt.iiiititittttiiiii.it') },

  { id: 'i4n', was: 'i4', fresh: true, age: 'iron', name: "Over the breach", gap: 24, water: -6, speed: 11, piers: [{ x: 7, w: 1.6, top: -2 }, { x: 17, w: 1.6, top: -2 }], noBuild: [[8, -6, 15, 7]], leap: [8, 2, 15, 1], anchors: [[0, 0], [24, 0], [0, -2], [24, -2], [6.5, -2], [7.5, -2], [16.5, -2], [17.5, -2]], boulders: volley(3, 1.2, 19, -21, 23), vehicles: ['chariot', 'chariot', 'chariot'], mats: ['deck', 'timber', 'iron', 'chain', 'stone'], budget: 1790, thrifty: 1420,
    tip: "Seven metres of nothing. Hold the ramp steady, because the way it points is the way they fly.",
    solution: as(tie('iron', [...rib([[0, 0], [2, 0], [3.5, 0.5], [5, 1], [6.5, 1.5], [8, 2]], -1.5, 'iron', 'iron'), ...rib([[15, 1], [16.5, 0.5], [18, 0], [20, 0], [22, 0], [24, 0]], -1.5, 'iron', 'iron')], [[0, -2], [6.5, -2], [7.5, -2], [16.5, -2], [17.5, -2], [24, -2]], 3),
      'ddddd.sttii..ttittsdddddtt.ittti.tiiits.s..t..s..ii.i.') },

  { id: 'i5n', was: 'i5', fresh: true, age: 'iron', name: "Ruined aqueduct", gap: 18, water: -6, piers: [{ x: 6, w: 1.4, top: -2 }, { x: 12, w: 1.4, top: -2 }], anchors: [[0, 0], [18, 0], [0, -2], [18, -2], [5.5, -2], [6.5, -2], [11.5, -2], [12.5, -2]], old: [...truss(0, 4, -1.5, 'iron', 'iron'), ...run('stone', [5.5, -2], [6, 0], [6.5, -2]), ...run('stone', [11.5, -2], [12, 0], [12.5, -2]), ...deck(12, 16)], boulders: volley(3, 1.7, 3, -9, 15, -8, 3, -15, 9), vehicles: ['oxcart', 'ram'], mats: ['deck', 'timber', 'iron', 'chain', 'stone'], budget: 1080, thrifty: 860,
    tip: "Time and catapults have been at this one. Use what still stands, and fill in the rest.",
    solution: as(tie('iron', [...deck(4, 12), ...deck(16, 18), ...run('iron', [3, -1.5], [5, -1.5], [7, -1.5], [9, -1.5], [11, -1.5], [13, -1.5], [15, -1.5], [17, -1.5]), ...run('iron', [4, 0], [5, -1.5], [6, 0], [7, -1.5], [8, 0], [9, -1.5], [10, 0], [11, -1.5], [12, 0], [13, -1.5], [14, 0], [15, -1.5], [16, 0], [17, -1.5], [18, 0])], [[0, -2], [18, -2], [5.5, -2], [6.5, -2], [11.5, -2], [12.5, -2]], 1),
      'dddddi.ttt...t.iiii.tit.itiitiii') },

  { id: 'i6', age: 'iron', name: "Under fire", gap: 12, water: -5,
    anchors: [[0, 0], [12, 0], [-1, 5], [13, 5]], boulders: volley(2.6, 0.9, 3, -9, 5, -8, -4, 7), vehicles: ['chariot', 'chariot', 'chariot'], spacing: 2.5, mats: ['deck', 'timber', 'iron', 'chain', 'stone'], budget: 1930, thrifty: 1525,
    tip: "Six boulders, less than a second apart. Spare pieces are cheaper than a hole in the road.",
    solution: [...truss(0, 12, 2, 'iron', 'iron'), ...hang('chain', [-1, 5], [3, 2], [5, 2]), ...hang('chain', [13, 5], [9, 2], [7, 2])] },

  { id: 'i7n', was: 'i7', fresh: true, age: 'iron', name: "Undermined", gap: 14, water: -6, anchors: [[0, 0], [14, 0], [0, -2], [14, -2], [-1, 5], [15, 5]], crumble: [{ t: 4.5, at: [0, -2] }, { t: 6.5, at: [14, -2] }], vehicles: ['ram', 'oxcart', 'ram'], mats: ['deck', 'timber', 'iron', 'chain', 'stone'], budget: 1050, thrifty: 830,
    tip: "Sappers are digging under both banks. The orange anchors will give way during the crossing, so do not count on them.",
    solution: as([...rib(flat(0, 14), -2, 'iron', 'iron', -2), ...hang('chain', [-1, 5], [2, 0], [4, 0], [6, 0]), ...hang('chain', [15, 5], [12, 0], [10, 0], [8, 0])],
      'dddddddtttt.ttttttt..tttttt...c..c.') },

  { id: 'i8j', was: ['i8n', 'i8'], fresh: true, age: 'iron', name: "The long siege", gap: 103, yR: 2, water: -9, speed: 4.5, pace: [[0, 4.5], [35, 10.8], [70, 4.5]], leap: [52, 6, 60, 5], noBuild: [[52, -9, 60, 11]], boulders: [{t: 3.92, x: 5.5, side: 1, mass: 0.4}, {t: 5.92, x: 11.5, side: -1, mass: 0.4}, {t: 7.92, x: 11.5, side: 1, mass: 0.4}, {t: 9.92, x: 9, side: -1, mass: 0.4}, {t: 17, x: 96, side: 1, mass: 0.4}, {t: 19, x: 100, side: -1, mass: 0.4}, {t: 21, x: 83, side: 1, mass: 0.4}, {t: 23, x: 95, side: -1, mass: 0.4}, {t: 25, x: 99, side: 1, mass: 0.4}, {t: 27, x: 81, side: -1, mass: 0.4}, {t: 29, x: 88, side: 1, mass: 0.4}], crumble: [{t: 16, at: [90.5, -1]}, {t: 16.6, at: [91.5, -1]}], piers: [{x: 5, w: 1.6, top: -3}, {x: 9, w: 1.6, top: -3}, {x: 18, w: 8, top: 0, land: true}, {x: 28, w: 1.6, top: -1}, {x: 39, w: 10, top: 4, land: true}, {x: 47, w: 1.6, top: 0.5}, {x: 51, w: 1.6, top: 2.5}, {x: 61.5, w: 1.6, top: 1.5}, {x: 65.5, w: 1.6, top: -0.5}, {x: 74, w: 10, top: 2, land: true}, {x: 85, w: 1.6, top: -1}, {x: 91, w: 1.6, top: -1}, {x: 97, w: 1.6, top: -1}], anchors: [[0, 0], [103, 2], [0, -2], [103, 0], [14, 0], [22, 0], [14, -2], [22, -2], [34, 4], [44, 4], [34, 2], [44, 2], [69, 2], [79, 2], [69, 0], [79, 0], [4.5, -3], [5.5, -3], [8.5, -3], [9.5, -3], [27.5, -1], [28.5, -1], [46.5, 0.5], [47.5, 0.5], [50.5, 2.5], [51.5, 2.5], [61, 1.5], [62, 1.5], [65, -0.5], [66, -0.5], [84.5, -1], [85.5, -1], [90.5, -1], [91.5, -1], [96.5, -1], [97.5, -1]], vehicles: ['ram', 'chariot', 'ram', 'oxcart', 'ram'], mats: ['deck', 'timber', 'iron', 'chain', 'stone'], budget: 9390, thrifty: 7410,
    tip: "Get through the catapults, up the wall and over the breach. On the far side sappers blow the top off one of the rocks.",
    solution: unpack('d0,0,2,0 d2,0,4,0 d4,0,6,0 d6,0,8,0 d8,0,10,0 d10,0,12,0 d12,0,14,0 t9,-2,11,-2 t0,0,1,-2 t1,-2,2,0 i3,-2,4,0 i4,0,5,-2 i5,-2,6,0 i6,0,7,-2 i7,-2,8,0 i8,0,9,-2 i9,-2,10,0 i10,0,11,-2 i11,-2,12,0 i12,0,13,-2 i13,-2,14,0 t0,-2,1,-2 i14,-2,13,-2 i14,-2,11,-2 i4.5,-3,5,-2 t4.5,-3,3,-2 i5.5,-3,5,-2 i5.5,-3,7,-2 i8.5,-3,9,-2 i8.5,-3,7,-2 i9.5,-3,9,-2 i9.5,-3,11,-2 d22,0,23.5,0.5 d23.5,0.5,25,1 d25,1,26.5,1.5 d26.5,1.5,28,2 d28,2,29.5,2.5 d29.5,2.5,31,3 d31,3,32.5,3.5 d32.5,3.5,34,4 i26,-1,27.5,-0.5 i27.5,-0.5,29,0 t29,0,30.5,0.5 i30.5,0.5,32,1 t32,1,33.5,1.5 i22,0,23,-2 i23,-2,23.5,0.5 i25,1,26,-1 i26,-1,26.5,1.5 i26.5,1.5,27.5,-0.5 i27.5,-0.5,28,2 i29,0,29.5,2.5 i29.5,2.5,30.5,0.5 i30.5,0.5,31,3 i32.5,3.5,33.5,1.5 i33.5,1.5,34,4 i22,-2,23,-2 i27.5,-1,27.5,-0.5 i27.5,-1,26,-1 i28.5,-1,29,0 d44,4,46,4 d46,4,47.5,4.5 d47.5,4.5,49,5 d49,5,50.5,5.5 d50.5,5.5,52,6 i45,2,47,2 i48.5,2.5,50,3 i44,4,45,2 i45,2,46,4 i46,4,47,2 i47,2,47.5,4.5 i48.5,2.5,49,5 i49,5,50,3 i50,3,50.5,5.5 i51.5,3.5,52,6 i44,2,45,2 i46.5,0.5,47,2 i46.5,0.5,45,2 i46.5,0.5,48.5,2.5 i47.5,0.5,47,2 i47.5,0.5,48.5,2.5 i50.5,2.5,50,3 t50.5,2.5,51.5,3.5 i51.5,2.5,51.5,3.5 d60,5,61.5,4.5 d61.5,4.5,63,4 d63,4,64.5,3.5 d64.5,3.5,66,3 d66,3,67.5,2.5 d67.5,2.5,69,2 i61,2.5,62.5,2 i62.5,2,64,1.5 i60,5,61,2.5 i61,2.5,61.5,4.5 i61.5,4.5,62.5,2 i62.5,2,63,4 i63,4,64,1.5 i64,1.5,64.5,3.5 i65.5,1,66,3 i67,0.5,67.5,2.5 i69,0,67,0.5 i61,1.5,61,2.5 i62,1.5,62.5,2 i62,1.5,61,2.5 i65,-0.5,65.5,1 i65,-0.5,64,1.5 i66,-0.5,67,0.5 i66,-0.5,65.5,1 d79,2,81,2 d81,2,83,2 d83,2,85,2 d85,2,87,2 d87,2,89,2 d89,2,91,2 d91,2,93,2 d93,2,95,2 d95,2,97,2 d97,2,99,2 d99,2,101,2 d101,2,103,2 i84,0,86,0 i92,0,94,0 i96,0,98,0 i79,2,80,0 i80,0,81,2 i81,2,82,0 i82,0,83,2 i83,2,84,0 i85,2,86,0 i86,0,87,2 i87,2,88,0 i88,0,89,2 i89,2,90,0 i91,2,92,0 i92,0,93,2 i93,2,94,0 i94,0,95,2 i95,2,96,0 i96,0,97,2 i97,2,98,0 i98,0,99,2 i99,2,100,0 i100,0,101,2 i101,2,102,0 i102,0,103,2 i103,0,102,0 i79,0,80,0 i79,0,82,0 i84.5,-1,84,0 i84.5,-1,82,0 i85.5,-1,86,0 i85.5,-1,84,0 i85.5,-1,88,0 i91.5,-1,90,0 i96.5,-1,96,0 i96.5,-1,98,0 i96.5,-1,94,0 i97.5,-1,98,0 i97.5,-1,100,0') },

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

  { id: 'm3n', was: 'm3', fresh: true, age: 'medieval', name: "The royal china", gap: 16, water: -6, gentle: 0.03, anchors: [[0, 0], [16, 0], [-1, 6], [17, 6]], vehicles: ['coach', 'coach'], mats: ['deck', 'timber', 'iron', 'chain'], budget: 1520, thrifty: 1200,
    tip: "The queen's dinner plates are in the coach. The road may hardly move at all.",
    solution: as([...truss(0, 16, -2, 'iron', 'iron'), ...hang('chain', [-1, 6], [2, 0], [4, 0], [6, 0]), ...hang('chain', [17, 6], [14, 0], [12, 0], [10, 0])],
      'ddddddddtttttttttt.tttttttt.ttt.cc.cc') },

  { id: 'm4n', was: 'm4', fresh: true, age: 'medieval', name: "The dam breaks", gap: 14, water: -5, flood: { t: 4.5, rise: 4.6 }, anchors: [[0, 0], [14, 0], [0, -2], [14, -2]], vehicles: ['knight', 'knight', 'coach'], mats: ['deck', 'timber', 'iron', 'chain'], budget: 2020, thrifty: 1590,
    tip: "The dam upstream is about to go, and the water will come up almost to the road. Nothing below will survive.",
    solution: as(truss(0, 14, 2.5, 'iron', 'iron'),
      'dddddddiiiiiiiiiiiiiiiiiiii') },

  { id: 'm5', age: 'medieval', name: "Mill stream", gap: 16, water: -5,
    piers: [{ x: 4, w: 1.4, top: -1.5 }, { x: 12, w: 1.4, top: -1.5 }], anchors: [[0, 0], [16, 0], [0, -2], [16, -2], [3.5, -1.5], [4.5, -1.5], [11.5, -1.5], [12.5, -1.5], [4, 5], [12, 5]], latch: [8, 0], lift: { zone: [6.7, -5, 9.3, 4.5] }, vehicles: ['knight', 'coach'], mats: ['deck', 'timber', 'iron', 'winch', 'chain'], budget: 1640, thrifty: 1295,
    tip: "Two short leaves in the middle, two fixed spans at the sides.",
    solution: [...[0, 12].flatMap(o => [...truss(o, o + 4, -1.5), B('timber', o ? 12.5 : 0, o ? -1.5 : -2, o + 1, -1.5), B('timber', o + 3, -1.5, o ? 16 : 3.5, o ? -2 : -1.5)]), ...hang('iron', [4, 0], [3.5, -1.5], [4.5, -1.5]), ...hang('iron', [12, 0], [11.5, -1.5], [12.5, -1.5]), ...truss(4, 8, -1), ...truss(8, 12, -1), B('winch', 4, 5, 7, -1), B('winch', 12, 5, 9, -1)] },

  { id: 'm6n', was: 'm6', fresh: true, age: 'medieval', name: "The joust", gap: 24, water: -6, speed: 11, piers: [{ x: 7, w: 1.6, top: -2 }, { x: 17, w: 1.6, top: -2 }], noBuild: [[8, -6, 15.5, 7]], leap: [8, 2, 15.5, 1], anchors: [[0, 0], [24, 0], [0, -2], [24, -2], [6.5, -2], [7.5, -2], [16.5, -2], [17.5, -2]], vehicles: ['knight', 'knight', 'knight', 'knight'], spacing: 4, mats: ['deck', 'timber', 'iron', 'chain'], budget: 1360, thrifty: 1080,
    tip: "Four knights at full gallop, and no bridge in the middle. Whoever lands last buys the drinks.",
    solution: as(tie('iron', [...rib([[0, 0], [2, 0], [3.5, 0.5], [5, 1], [6.5, 1.5], [8, 2]], -1.5, 'iron', 'iron'), ...rib([[15.5, 1], [17, 0.5], [18.5, 0], [20.5, 0], [22.5, 0], [24, 0]], -1.5, 'iron', 'iron')], [[0, -2], [6.5, -2], [7.5, -2], [16.5, -2], [17.5, -2], [24, -2]], 3),
      'ddddd..ttii..ttttttdddddi...tttitt..tti.tttt...tiii.t.') },

  { id: 'm7n', was: 'm7', fresh: true, age: 'medieval', name: "Castle climb", gap: 14, yR: 7, water: -5, anchors: [[0, 0], [14, 7], [0, -2], [14, 5], [-1, 6]], vehicles: ['knight', 'coach', 'knight'], mats: ['deck', 'timber', 'iron', 'chain'], budget: 1810, thrifty: 1430,
    tip: "Seven metres up in fourteen across. Any steeper and the horses would refuse.",
    solution: as(tie('iron', rib(slope([0, 0], [14, 7]), -1.5, 'iron', 'iron'), [[0, -2], [14, 5]]),
      'ddddddddddddddtttttttttttittiiiiitttttttttttttttiiiiiiiitit') },

  { id: 'm8j', was: ['m8n', 'm8'], fresh: true, age: 'medieval', name: "The king's progress", gap: 110, yR: 2, water: -6, speed: 5, pace: [[0, 5], [36, 10], [69, 5]], latch: [10, 0], lift: {zone: [6, -6, 9.8, 5]}, leap: [53, 7, 59, 5], noBuild: [[53, -6, 59, 12]], flood: {t: 30, rise: 3.8}, piers: [{x: 15, w: 10, top: 0, land: true}, {x: 25, w: 1.6, top: -1.5}, {x: 30, w: 1.6, top: 0}, {x: 40, w: 10, top: 5, land: true}, {x: 51.5, w: 1.6, top: 3}, {x: 60.5, w: 1.6, top: 1.5}, {x: 64.5, w: 1.6, top: 0}, {x: 73, w: 10, top: 2, land: true}, {x: 86, w: 1.6, top: -1}, {x: 96, w: 1.6, top: -1}], anchors: [[0, 0], [110, 2], [0, -2], [110, 0], [10, 0], [20, 0], [10, -2], [20, -2], [35, 5], [45, 5], [35, 3], [45, 3], [68, 2], [78, 2], [68, 0], [78, 0], [24.5, -1.5], [25.5, -1.5], [29.5, 0], [30.5, 0], [51, 3], [52, 3], [60, 1.5], [61, 1.5], [64, 0], [65, 0], [85.5, -1], [86.5, -1], [95.5, -1], [96.5, -1], [0, 6], [86, 7], [96, 7]], vehicles: ['knight', 'coach', 'coach', 'knight', 'coach'], mats: ['deck', 'timber', 'iron', 'winch', 'chain'], budget: 9360, thrifty: 7390,
    tip: "Let the ship through, climb to the castle, joust across the gap, and hang the last stretch high before the dam breaks.",
    solution: unpack('d0,0,2,0 d2,0,4,0 d4,0,6,0 d6,0,8,0 d8,0,10,0 t1,-1.5,3,-1.5 i3,-1.5,5,-1.5 t5,-1.5,7,-1.5 t7,-1.5,9,-1.5 t0,0,1,-1.5 t1,-1.5,2,0 t2,0,3,-1.5 i3,-1.5,4,0 i4,0,5,-1.5 t5,-1.5,6,0 t6,0,7,-1.5 t7,-1.5,8,0 t8,0,9,-1.5 t9,-1.5,10,0 w0,6,4,0 c0,6,6,0 d20,0,21.5,0.5 d21.5,0.5,23,1 d23,1,24.5,1.5 d24.5,1.5,26,2 d26,2,27.5,2.5 d27.5,2.5,29,3 d29,3,30.5,3.5 d30.5,3.5,32,4 d32,4,33.5,4.5 d33.5,4.5,35,5 t21,-2,22.5,-1.5 t22.5,-1.5,24,-1 t24,-1,25.5,-0.5 t25.5,-0.5,27,0 t27,0,28.5,0.5 t28.5,0.5,30,1 t30,1,31.5,1.5 t31.5,1.5,33,2 t33,2,34.5,2.5 t20,0,21,-2 i21,-2,21.5,0.5 t21.5,0.5,22.5,-1.5 i22.5,-1.5,23,1 t23,1,24,-1 i24,-1,24.5,1.5 t24.5,1.5,25.5,-0.5 i25.5,-0.5,26,2 t26,2,27,0 i27,0,27.5,2.5 t27.5,2.5,28.5,0.5 t29,3,30,1 i30,1,30.5,3.5 t30.5,3.5,31.5,1.5 i31.5,1.5,32,4 t32,4,33,2 t33.5,4.5,34.5,2.5 i34.5,2.5,35,5 t20,-2,21,-2 i20,-2,22.5,-1.5 t35,3,34.5,2.5 t35,3,33,2 t24.5,-1.5,24,-1 t24.5,-1.5,25.5,-0.5 t24.5,-1.5,22.5,-1.5 t25.5,-1.5,25.5,-0.5 t25.5,-1.5,24,-1 t25.5,-1.5,27,0 t29.5,0,28.5,0.5 t29.5,0,30,1 t29.5,0,27,0 t30.5,0,30,1 t30.5,0,31.5,1.5 t30.5,0,28.5,0.5 d45,5,47,5 d47,5,48.5,5.5 d48.5,5.5,50,6 d50,6,51.5,6.5 d51.5,6.5,53,7 t46,3,48,3 t48,3,49.5,3.5 i49.5,3.5,51,4 t51,4,52.5,4.5 i45,5,46,3 i46,3,47,5 i47,5,48,3 i48,3,48.5,5.5 i48.5,5.5,49.5,3.5 i49.5,3.5,50,6 i50,6,51,4 i51,4,51.5,6.5 t51.5,6.5,52.5,4.5 i52.5,4.5,53,7 i45,3,46,3 i45,3,48,3 i51,3,51,4 i51,3,49.5,3.5 t51,3,52.5,4.5 t52,3,51,4 t52,3,52.5,4.5 d59,5,60.5,4.5 d60.5,4.5,62,4 d62,4,63.5,3.5 d63.5,3.5,65,3 d65,3,66.5,2.5 d66.5,2.5,68,2 t60,2.5,61.5,2 t61.5,2,63,1.5 t63,1.5,64.5,1 t64.5,1,66,0.5 t66,0.5,67.5,0 i59,5,60,2.5 t60,2.5,60.5,4.5 t61.5,2,62,4 i62,4,63,1.5 i63,1.5,63.5,3.5 i63.5,3.5,64.5,1 i64.5,1,65,3 i65,3,66,0.5 t66,0.5,66.5,2.5 i66.5,2.5,67.5,0 t67.5,0,68,2 t68,0,67.5,0 t68,0,66,0.5 t60,1.5,60,2.5 t60,1.5,61.5,2 i60,1.5,63,1.5 t61,1.5,61.5,2 t61,1.5,60,2.5 t61,1.5,63,1.5 i64,0,64.5,1 i64,0,63,1.5 t64,0,66,0.5 i65,0,64.5,1 i65,0,66,0.5 t65,0,63,1.5 d78,2,80,2 d80,2,82,2 d82,2,84,2 d84,2,86,2 d86,2,88,2 d88,2,90,2 d90,2,92,2 d92,2,94,2 d94,2,96,2 d96,2,98,2 d98,2,100,2 d100,2,102,2 d102,2,104,2 d104,2,106,2 d106,2,108,2 d108,2,110,2 t79,0,81,0 t81,0,83,0 t83,0,85,0 t85,0,87,0 t87,0,89,0 t89,0,91,0 t91,0,93,0 t93,0,95,0 t95,0,97,0 t97,0,99,0 t99,0,101,0 t101,0,103,0 t103,0,105,0 t105,0,107,0 t107,0,109,0 t78,2,79,0 t79,0,80,2 t80,2,81,0 t81,0,82,2 t82,2,83,0 t83,0,84,2 t84,2,85,0 t85,0,86,2 t86,2,87,0 t87,0,88,2 t88,2,89,0 t89,0,90,2 t90,2,91,0 t91,0,92,2 t92,2,93,0 t93,0,94,2 t94,2,95,0 t95,0,96,2 t96,2,97,0 t97,0,98,2 t98,2,99,0 t99,0,100,2 t100,2,101,0 t101,0,102,2 t102,2,103,0 t103,0,104,2 t104,2,105,0 t105,0,106,2 t106,2,107,0 t107,0,108,2 i108,2,109,0 i109,0,110,2 t110,0,109,0 i110,0,107,0 t78,0,79,0 t85.5,-1,85,0 t85.5,-1,87,0 i85.5,-1,83,0 t86.5,-1,87,0 t86.5,-1,85,0 i86.5,-1,89,0 t95.5,-1,95,0 t95.5,-1,97,0 i95.5,-1,93,0 t96.5,-1,97,0 t96.5,-1,95,0 i96.5,-1,99,0 c86,7,82,2 c86,7,90,2 c96,7,90,2 c96,7,92,2 c96,7,100,2 c96,7,102,2') },

  // ----- Age of Steam -----
  // Age of Sail
  { id: 'h1', age: 'sail', name: "Sea breeze", gap: 10, water: -4, wind: { first: 2.6, every: 3, push: 9, lift: 6 }, anchors: [[0, 0], [10, 0], [0, -2], [10, -2]], vehicles: ['cart', 'cart'], mats: ['deck', 'timber', 'iron', 'rope'], budget: 620, thrifty: 490,
    tip: "Gusts blow from one side, then the other, and twist the bridge. Tie it to every anchor you have.",
    solution: as(rib(flat(0, 10), -1.5, 'timber', 'timber', -2),
      'dddddtttttttttttttttt') },

  { id: 'h2', age: 'sail', name: "Rigging", gap: 14, water: -5, wind: { first: 2.8, every: 2.8, push: 14, lift: 10 }, anchors: [[0, 0], [14, 0], [-1, 6], [15, 6]], vehicles: ['treasure', 'cart'], mats: ['deck', 'timber', 'iron', 'rope'], budget: 980, thrifty: 770,
    tip: "Rope reaches far and costs little. Hung from high up, it also keeps the road from tipping.",
    solution: as([...rib(flat(0, 14), -1.5, 'iron', 'iron'), ...hang('rope', [-1, 6], [2, 0], [4, 0], [6, 0]), ...hang('rope', [15, 6], [12, 0], [10, 0], [8, 0])],
      'dddddddttttttttttttt.tttttt.r..r.') },

  { id: 'h3', age: 'sail', name: "Harbour mouth", gap: 16, water: -5, noBuild: [[5, -5, 11, 0.8]], ship: { x: 8, mast: 5.2 }, wind: { first: 2.8, every: 2.8, push: 12, lift: 8 }, anchors: [[0, 0], [16, 0], [0, -2], [16, -2]], vehicles: ['cannon', 'cart'], mats: ['deck', 'timber', 'mast', 'iron', 'rope'], budget: 2380, thrifty: 1880,
    tip: "A tall ship lies in the way, so go over it. A mast is one long pole, but a lone pole twists.",
    solution: as([...rib([[0, 0], [1.5, 0], [3, 0.5], [4.5, 1], [6, 1], [8, 1], [10, 1], [11.5, 1], [13, 0.5], [14.5, 0], [16, 0]], 3, 'iron', 'mast'), ...run('mast', [1.5, 0], [0, -2], [3, 0.5]), ...run('mast', [14.5, 0], [16, -2], [13, 0.5])],
      'ddddddddddtttMMMtttM.MMMMMMMMMMMMMMMMMMMMM.') },

  { id: 'h4', age: 'sail', name: "The gangplank", gap: 25, water: -6, speed: 10, piers: [{ x: 7, w: 1.6, top: -2 }, { x: 17, w: 1.6, top: -2 }], noBuild: [[8, -6, 15, 7]], leap: [8, 2, 15, 1], wind: { first: 5.2, every: 2.4, push: 12, lift: 6 }, anchors: [[0, 0], [25, 0], [0, -2], [25, -2], [6.5, -2], [7.5, -2], [16.5, -2], [17.5, -2]], vehicles: ['treasure', 'treasure'], mats: ['deck', 'timber', 'mast', 'iron', 'rope'], budget: 1720, thrifty: 1360,
    tip: "The crew stole the middle of the bridge. The treasure will have to jump, and land while it blows.",
    solution: as(tie('iron', [...rib([[0, 0], [2, 0], [3.5, 0.5], [5, 1], [6.5, 1.5], [8, 2]], -1.5, 'iron', 'iron'), ...rib([[15, 1], [16.5, 0.5], [18, 0], [20, 0], [22, 0], [23.5, 0], [25, 0]], -1.5, 'iron', 'iron')], [[0, -2], [6.5, -2], [7.5, -2], [16.5, -2], [17.5, -2], [25, -2]], 4),
      'dddddt.ttMittMtttttddddddMt.t.iMtitttttttti.MMtt.MiM.it.tt') },

  { id: 'h5', age: 'sail', name: "Storm surge", gap: 16, water: -6, flood: { t: 4.5, rise: 5 }, wind: { first: 3, every: 2.4, push: 13, lift: 8 }, anchors: [[0, 0], [16, 0], [0, -3], [16, -3], [-1, 6], [17, 6]], vehicles: ['treasure', 'cart', 'treasure'], mats: ['deck', 'timber', 'mast', 'iron', 'rope'], budget: 1770, thrifty: 1400,
    tip: "The sea comes up almost to the road, and the wind comes with it. Everything has to hang from above.",
    solution: as([...rib(flat(0, 16), 3, 'iron', 'iron'), ...hang('rope', [-1, 6], [2, 0], [4, 0], [6, 0]), ...hang('rope', [17, 6], [14, 0], [12, 0], [10, 0])],
      'ddddddddtttttttM.M.M.M.MM.M.M.Mrrrrrr') },

  { id: 'h6', age: 'sail', name: "Featherweight", gap: 14, water: -5, wind: { first: 2.2, every: 2, push: 8, lift: 50 }, anchors: [[0, 0], [14, 0], [0, -4], [14, -4], [-1, 6], [15, 6]], vehicles: ['cart', 'cart', 'cart'], mats: ['deck', 'timber', 'iron', 'rope'], budget: 1610, thrifty: 1270,
    tip: "This wind blows straight up under the road. Ropes from above can not hold it down. Ropes from below can.",
    solution: as([...rib(flat(0, 14), -1.5, 'iron', 'iron'), ...hang('rope', [-1, 6], [2, 0], [4, 0], [6, 0]), ...hang('rope', [15, 6], [12, 0], [10, 0], [8, 0]), ...hang('rope', [0, -4], [3, -1.5], [5, -1.5], [7, -1.5]), ...hang('rope', [14, -4], [11, -1.5], [9, -1.5], [7, -1.5])],
      'ddddddditt.tiii.iti.titi.iirr.rr.rr.rr.') },

  { id: 'h7', age: 'sail', name: "Cliffs of the cape", gap: 14, yR: 4, piers: [{ x: 7, w: 1.6, top: -1 }], water: -6, speed: 3, wind: { first: 3, every: 2.4, push: 13, lift: 10 }, anchors: [[0, 0], [14, 4], [6.5, -1], [7.5, -1], [0, -2], [14, 2], [-1, 6]], vehicles: ['cannon', 'treasure'], mats: ['deck', 'timber', 'mast', 'iron', 'rope'], budget: 1150, thrifty: 910,
    tip: "Up to the fort on the cape, with a storm on your side. Steep and slim is a bad mix.",
    solution: as(tie('iron', rib(slope([0, 0], [14, 4]), -1.5, 'iron', 'iron'), [[0, -2], [6.5, -1], [7.5, -1], [14, 2]], 3),
      'ddddddddd.tttt.ttttt.tti.tMt.ttMMMMt.i..M.tMt.') },

  { id: 'h8', age: 'sail', name: "Islands in the storm", gap: 112, yR: 2, water: -9, speed: 5.5, pace: [[0, 5.5], [43, 10], [73, 5]], noBuild: [[28, -9, 38, 2.6], [60, -9, 66, 9]], leap: [60, 5, 66, 2], ship: {x: 33, mast: 11}, wind: {first: 4, every: 3.2, push: 13, lift: 9}, piers: [{x: 7, w: 1.6, top: -1.5}, {x: 19, w: 10, top: 3, land: true}, {x: 47, w: 10, top: 3, land: true}, {x: 58.5, w: 1.6, top: 0}, {x: 68, w: 1.6, top: -2}, {x: 77.5, w: 11, top: 0, land: true}, {x: 97, w: 1.8, top: -2}], anchors: [[0, 0], [112, 2], [0, -2], [112, 0], [14, 3], [24, 3], [14, 1], [24, 1], [42, 3], [52, 3], [42, 1], [52, 1], [72, 0], [83, 0], [72, -2], [83, -2], [6.5, -1.5], [7.5, -1.5], [58, 0], [59, 0], [67.5, -2], [68.5, -2], [96.5, -2], [97.5, -2], [23, 9], [43, 9], [82, 6], [97, 6], [113, 8]], vehicles: ['treasure', 'cart', 'treasure', 'cannon'], mats: ['deck', 'timber', 'mast', 'iron', 'rope'], budget: 9800, thrifty: 7730,
    tip: "Climb to the first island, get over the tall ship, send everyone flying down to the third, and hang the last stretch so that the storm can not twist it.",
    solution: unpack('d0,0,1.5,0.5 d1.5,0.5,3.5,0.5 d3.5,0.5,5,1 d5,1,6.5,1.5 d6.5,1.5,8.5,1.5 d8.5,1.5,10,2 d10,2,11.5,2.5 d11.5,2.5,13,3 d13,3,14,3 t1,-2,2.5,-1.5 t2.5,-1.5,4.5,-1.5 t4.5,-1.5,6,-1 t6,-1,7.5,-0.5 M7.5,-0.5,9.5,-0.5 M9.5,-0.5,11,0 M11,0,12.5,0.5 t12.5,0.5,13.5,1 i0,0,1,-2 i1,-2,1.5,0.5 M1.5,0.5,2.5,-1.5 M2.5,-1.5,3.5,0.5 M3.5,0.5,4.5,-1.5 M4.5,-1.5,5,1 i5,1,6,-1 M6,-1,6.5,1.5 t6.5,1.5,7.5,-0.5 i7.5,-0.5,8.5,1.5 t8.5,1.5,9.5,-0.5 M9.5,-0.5,10,2 t10,2,11,0 M11,0,11.5,2.5 M11.5,2.5,12.5,0.5 M12.5,0.5,13,3 M13,3,13.5,1 M13.5,1,14,3 M0,-2,1,-2 M0,-2,2.5,-1.5 t14,1,13.5,1 t14,1,12.5,0.5 i6.5,-1.5,6,-1 M6.5,-1.5,7.5,-0.5 i7.5,-1.5,7.5,-0.5 t7.5,-1.5,6,-1 d24,3,26,3 d26,3,28,3 d28,3,30,3 d30,3,32,3 d32,3,34,3 d34,3,36,3 d36,3,38,3 d38,3,40,3 d40,3,42,3 t25,6,27,6 t27,6,29,6 t29,6,31,6 t31,6,33,6 t33,6,35,6 t35,6,37,6 t37,6,39,6 t39,6,41,6 M24,3,25,6 M25,6,26,3 M26,3,27,6 M27,6,28,3 M28,3,29,6 M29,6,30,3 M30,3,31,6 M31,6,32,3 M32,3,33,6 M33,6,34,3 M34,3,35,6 M35,6,36,3 M36,3,37,6 M37,6,38,3 M38,3,39,6 M39,6,40,3 M40,3,41,6 M41,6,42,3 r23,9,26,3 r23,9,28,3 r23,9,30,3 r23,9,32,3 r43,9,40,3 r43,9,38,3 r43,9,36,3 r43,9,34,3 d52,3,54,3 d54,3,55.5,3.5 d55.5,3.5,57,4 d57,4,58.5,4.5 d58.5,4.5,60,5 t53,1,55,1 t55,1,56.5,1.5 t56.5,1.5,58,2 t58,2,59.5,2.5 i52,3,53,1 i53,1,54,3 M54,3,55,1 M55,1,55.5,3.5 M55.5,3.5,56.5,1.5 M56.5,1.5,57,4 t57,4,58,2 M58,2,58.5,4.5 t58.5,4.5,59.5,2.5 M59.5,2.5,60,5 i52,1,53,1 M52,1,55,1 M58,0,58,2 M58,0,56.5,1.5 M58,0,59.5,2.5 t59,0,58,2 M59,0,59.5,2.5 M59,0,56.5,1.5 d66,2,67.5,1.5 d67.5,1.5,69,1 d69,1,70.5,0.5 d70.5,0.5,72,0 t67,-0.5,68.5,-1 t68.5,-1,70,-1.5 t70,-1.5,71.5,-2 M66,2,67,-0.5 t67,-0.5,67.5,1.5 t68.5,-1,69,1 t70,-1.5,70.5,0.5 t71.5,-2,72,0 t72,-2,71.5,-2 t72,-2,70,-1.5 t67.5,-2,68.5,-1 t67.5,-2,67,-0.5 t68.5,-2,68.5,-1 t68.5,-2,70,-1.5 t68.5,-2,67,-0.5 d83,0,85,0 d85,0,87,0 d87,0,89,0 d89,0,91,0 d91,0,93,0 d93,0,95,0 d95,0,97,0 d97,0,99,0 d99,0,101,0 d101,0,102.5,0.5 d102.5,0.5,104,1 d104,1,105.5,1.5 d105.5,1.5,107,2 d107,2,109,2 d109,2,111,2 d111,2,112,2 t84,-2,86,-2 t86,-2,88,-2 t88,-2,90,-2 t90,-2,92,-2 t92,-2,94,-2 M94,-2,96,-2 M96,-2,98,-2 M98,-2,100,-2 t100,-2,102,-2 M102,-2,103.5,-1.5 M103.5,-1.5,105,-1 t105,-1,106.5,-0.5 t106.5,-0.5,108,0 t108,0,110,0 t110,0,111.5,0 M83,0,84,-2 M84,-2,85,0 t85,0,86,-2 t86,-2,87,0 t87,0,88,-2 t88,-2,89,0 t89,0,90,-2 t90,-2,91,0 t91,0,92,-2 t92,-2,93,0 M93,0,94,-2 t94,-2,95,0 t95,0,96,-2 t96,-2,97,0 t97,0,98,-2 t98,-2,99,0 t99,0,100,-2 M100,-2,101,0 t101,0,102,-2 M102,-2,102.5,0.5 t102.5,0.5,103.5,-1.5 M103.5,-1.5,104,1 t104,1,105,-1 M105,-1,105.5,1.5 t105.5,1.5,106.5,-0.5 M106.5,-0.5,107,2 t107,2,108,0 M108,0,109,2 M109,2,110,0 M110,0,111,2 M111,2,111.5,0 M111.5,0,112,2 M112,0,111.5,0 t112,0,110,0 M83,-2,84,-2 M83,-2,86,-2 i96.5,-2,96,-2 t96.5,-2,98,-2 i97.5,-2,98,-2 t97.5,-2,96,-2 r82,6,87,0 r82,6,89,0 r97,6,91,0 r97,6,93,0 r97,6,101,0 r113,8,109,2 r113,8,107,2 r113,8,105.5,1.5') },
  // End of the Age of Sail

  { id: 't1', after: 'm8n', age: 'steam', name: 'The first train', gap: 10, water: -5,
    anchors: [[0, 0], [10, 0], [0, -2], [10, -2]], vehicles: ['loco', 'wagon'], coupled: true, spacing: 1.4, mats: ['deck', 'timber', 'iron', 'steel'], budget: 1360, thrifty: 1075,
    tip: 'The engine pounds the rails as it goes. A bridge that only just holds will be shaken to bits.',
    solution: [...truss(0, 10, -2, 'iron', 'iron'), B('iron', 0, -2, 1, -2), B('iron', 9, -2, 10, -2)] },

  { id: 't2n', was: 't2', fresh: true, age: 'steam', name: "Rotten rock", gap: 16, water: -7, piers: [{ x: 8, w: 1.8, top: -3 }], anchors: [[0, 0], [16, 0], [0, -2], [16, -2], [7.5, -3], [8.5, -3], [-1, 6], [17, 6]], crumble: [{ t: 4.6, at: [7.5, -3] }, { t: 5.2, at: [8.5, -3] }], coupled: true, spacing: 1.4, vehicles: ['loco', 'wagon', 'wagon'], mats: ['deck', 'timber', 'iron', 'steel', 'chain'], budget: 1430, thrifty: 1130,
    tip: "The rock in the middle will crumble under the first train. Build as if it were not there.",
    solution: as([...rib(flat(0, 16), -2, 'steel', 'steel', -2), ...hang('chain', [-1, 6], [4, 0], [6, 0]), ...hang('chain', [17, 6], [12, 0], [10, 0])],
      'dddddddd.ttt...iitt....tt....tiitcccc') },

  { id: 't3n', was: 't3', fresh: true, age: 'steam', name: "The flying express", gap: 26, water: -8, speed: 10.5, piers: [{ x: 4.5, w: 1.4, top: -3 }, { x: 7.5, w: 1.4, top: -3 }, { x: 17.5, w: 1.4, top: -3 }, { x: 20.5, w: 1.4, top: -3 }], noBuild: [[8, -8, 17, 8]], leap: [8, 2, 17, 0.5], anchors: [[0, 0], [26, 0], [0, -2], [26, -2], [4, -3], [5, -3], [7, -3], [8, -3], [17, -3], [18, -3], [20, -3], [21, -3]], coupled: true, spacing: 1.4, vehicles: ['loco', 'wagon', 'wagon'], mats: ['deck', 'timber', 'iron', 'steel', 'chain'], budget: 2270, thrifty: 1790,
    tip: "The track ends here and starts again over there. The driver says that is fine, as long as you build the ramp.",
    solution: as(tie('steel', [...rib([[0,0],[2,0],[3.5,0.5],[5,1],[6.5,1.5],[8,2]], -2, 'steel', 'steel'), ...rib([[17, 0.5], [18.5, 0], [20.5, 0], [22.5, 0], [24.5, 0], [26, 0]], -2, 'steel', 'steel')], [[0, -2], [26, -2], [4, -3], [5, -3], [7, -3], [8, -3], [17, -3], [18, -3], [20, -3], [21, -3]], 3),
      'ddddd.t.tiii.iit.tidddddti..iSiSii..iii.i.ii.ttt.i...i.StS.ti..') },

  { id: 't4', age: 'steam', name: "Coal line", gap: 12, water: -5,
    noBuild: [[4, -5, 8, -0.5]], ship: { x: 6, mast: 3.9 }, anchors: [[0, 0], [12, 0], [0, -2], [12, -2]], coupled: true, spacing: 1.4, vehicles: ['loco', 'wagon', 'wagon', 'wagon'], mats: ['deck', 'timber', 'iron', 'steel', 'chain'], budget: 2230, thrifty: 1760,
    tip: "A coal barge is moored under the middle. Go over the top there, and leave the engine its headroom.",
    solution: [...truss(0, 12, 2.5, 'steel', 'steel'), ...hang('iron', [0, -2], [2, 0]), ...hang('iron', [12, -2], [10, 0])] },

  { id: 't5n', was: 't5', fresh: true, age: 'steam', name: "Mountain railway", gap: 16, speed: 4, yR: 4.5, water: -6, piers: [{ x: 8, w: 1.6, top: -1 }], anchors: [[0, 0], [7.5, -1], [8.5, -1], [16, 4.5], [0, -2], [16, 2.5], [-1, 6]], coupled: true, spacing: 1.4, vehicles: ['loco', 'wagon'], mats: ['deck', 'timber', 'iron', 'steel', 'chain'], budget: 2640, thrifty: 2090,
    tip: "The steepest line in the country. The engine can only just manage it, so do not give it any bumps.",
    solution: as(tie('steel', rib([[0, 0], [1, 0], [2.5, 0.5], [4, 1], [5.5, 1.5], [7, 2], [8.5, 2.5], [10, 3], [11.5, 3.5], [13, 4], [14.5, 4.5], [16, 4.5]], -2.5, 'steel', 'steel'), [[0, -2], [7.5, -1], [8.5, -1], [16, 2.5]]),
      'dddddddddddiiiit.t.ttiiii..iiiiiiiiiiiiii.it.i.iitt') },

  { id: 't6', age: 'steam', name: "Mill town", gap: 14, water: -6,
    latch: [7, 0], lift: { zone: [5, -6, 9, 5.5] }, anchors: [[0, 0], [14, 0], [-1, 6], [15, 6]], coupled: true, spacing: 1.4, vehicles: ['loco', 'wagon', 'wagon'], mats: ['deck', 'timber', 'iron', 'steel', 'winch', 'chain'], budget: 2500, thrifty: 1970,
    tip: "The paddle steamer goes first, then the train. Split the middle and lift both halves, but make them fit for an engine.",
    solution: [...[0, 1].flatMap(f => { const X = x => f ? 14 - x : x, P = a => a.map(([x, y]) => [X(x), y]); return [...run('deck', ...P([[0, 0], [2, 0], [4, 0], [6, 0], [7, 0]])), ...run('steel', ...P([[1, -1.5], [3, -1.5], [5, -1.5], [7, 0]])), ...run('iron', ...P([[0, 0], [1, -1.5], [2, 0], [3, -1.5], [4, 0], [5, -1.5], [6, 0]])), B('winch', X(-1), 6, X(4), 0), B('chain', X(-1), 6, X(6), 0)]; })] },

  { id: 't7n', was: ['t7'], fresh: true, age: 'steam', name: "The fallen viaduct", gap: 24, water: -8, old: [{m: 'deck', x1: 0, y1: 0, x2: 2, y2: 0}, {m: 'deck', x1: 2, y1: 0, x2: 4, y2: 0}, {m: 'deck', x1: 4, y1: 0, x2: 6, y2: 0}, {m: 'timber', x1: 1, y1: -2, x2: 3, y2: -2}, {m: 'timber', x1: 3, y1: -2, x2: 5, y2: -2}, {m: 'timber', x1: 0, y1: 0, x2: 1, y2: -2}, {m: 'timber', x1: 1, y1: -2, x2: 2, y2: 0}, {m: 'timber', x1: 2, y1: 0, x2: 3, y2: -2}, {m: 'timber', x1: 3, y1: -2, x2: 4, y2: 0}, {m: 'timber', x1: 4, y1: 0, x2: 5, y2: -2}, {m: 'timber', x1: 5, y1: -2, x2: 6, y2: 0}, {m: 'deck', x1: 18, y1: 0, x2: 20, y2: 0}, {m: 'deck', x1: 20, y1: 0, x2: 22, y2: 0}, {m: 'deck', x1: 22, y1: 0, x2: 24, y2: 0}, {m: 'timber', x1: 19, y1: -2, x2: 21, y2: -2}, {m: 'timber', x1: 21, y1: -2, x2: 23, y2: -2}, {m: 'timber', x1: 18, y1: 0, x2: 19, y2: -2}, {m: 'timber', x1: 19, y1: -2, x2: 20, y2: 0}, {m: 'timber', x1: 20, y1: 0, x2: 21, y2: -2}, {m: 'timber', x1: 21, y1: -2, x2: 22, y2: 0}, {m: 'timber', x1: 22, y1: 0, x2: 23, y2: -2}, {m: 'timber', x1: 23, y1: -2, x2: 24, y2: 0}], coupled: true, spacing: 1.4, piers: [{x: 8, w: 1.6, top: -3}, {x: 16, w: 1.6, top: -3}], anchors: [[0, 0], [24, 0], [0, -2], [24, -2], [7.5, -3], [8.5, -3], [15.5, -3], [16.5, -3]], vehicles: ['loco', 'wagon', 'wagon'], mats: ['deck', 'timber', 'iron', 'steel', 'chain'], budget: 1650, thrifty: 1310,
    tip: "The old timber viaduct was never meant for trains. Rebuild the middle and shore up what is left.",
    solution: unpack('d6,0,8,0 d8,0,10,0 d10,0,12,0 d12,0,14,0 d14,0,16,0 d16,0,18,0 t7,-2,9,-2 t11,-2,13,-2 t15,-2,17,-2 t6,0,7,-2 t7,-2,8,0 t8,0,9,-2 i9,-2,10,0 t10,0,11,-2 t11,-2,12,0 t12,0,13,-2 t13,-2,14,0 i14,0,15,-2 t15,-2,16,0 t16,0,17,-2 t17,-2,18,0 i8.5,-3,9,-2 i15.5,-3,15,-2 t0,-2,1,-2 t24,-2,23,-2 i0,-2,2,0 i24,-2,22,0 i7.5,-3,6,0 i16.5,-3,18,0 t0,-2,1,-3.5 t1,-3.5,3,-3.5 t3,-3.5,5,-3.5 i5,-3.5,7.5,-3 t24,-2,23,-3.5 t23,-3.5,21,-3.5 t21,-3.5,19,-3.5 i19,-3.5,16.5,-3') },

  { id: 't8j', was: ['t8'], fresh: true, age: 'steam', name: "Coast to coast", gap: 121, yR: 3, water: -9, speed: 6, old: [{m: 'deck', x1: 0, y1: 0, x2: 2, y2: 0}, {m: 'deck', x1: 2, y1: 0, x2: 4, y2: 0}, {m: 'deck', x1: 4, y1: 0, x2: 6, y2: 0}, {m: 'deck', x1: 6, y1: 0, x2: 8, y2: 0}, {m: 'deck', x1: 8, y1: 0, x2: 10, y2: 0}, {m: 'deck', x1: 10, y1: 0, x2: 12, y2: 0}, {m: 'timber', x1: 1, y1: -2, x2: 3, y2: -2}, {m: 'timber', x1: 3, y1: -2, x2: 5, y2: -2}, {m: 'timber', x1: 5, y1: -2, x2: 7, y2: -2}, {m: 'timber', x1: 7, y1: -2, x2: 9, y2: -2}, {m: 'timber', x1: 9, y1: -2, x2: 11, y2: -2}, {m: 'timber', x1: 0, y1: 0, x2: 1, y2: -2}, {m: 'timber', x1: 1, y1: -2, x2: 2, y2: 0}, {m: 'timber', x1: 2, y1: 0, x2: 3, y2: -2}, {m: 'timber', x1: 3, y1: -2, x2: 4, y2: 0}, {m: 'timber', x1: 4, y1: 0, x2: 5, y2: -2}, {m: 'timber', x1: 5, y1: -2, x2: 6, y2: 0}, {m: 'timber', x1: 6, y1: 0, x2: 7, y2: -2}, {m: 'timber', x1: 7, y1: -2, x2: 8, y2: 0}, {m: 'timber', x1: 8, y1: 0, x2: 9, y2: -2}, {m: 'timber', x1: 9, y1: -2, x2: 10, y2: 0}, {m: 'timber', x1: 10, y1: 0, x2: 11, y2: -2}, {m: 'timber', x1: 11, y1: -2, x2: 12, y2: 0}], pace: [[0, 6], [39, 11], [80, 6]], coupled: true, spacing: 1.4, leap: [58, 8, 67, 7], noBuild: [[58, -9, 67, 14]], crumble: [{t: 14, at: [100.5, -1]}, {t: 14.6, at: [101.5, -1]}], piers: [{x: 6, w: 1.6, top: -3}, {x: 16, w: 8, top: 0, land: true}, {x: 26, w: 1.6, top: -1.5}, {x: 32, w: 1.6, top: 0.5}, {x: 44, w: 12, top: 6, land: true}, {x: 56.5, w: 1.6, top: 4}, {x: 68.5, w: 1.6, top: 3}, {x: 74, w: 1.6, top: 1.5}, {x: 85, w: 12, top: 3, land: true}, {x: 101, w: 1.6, top: -1}, {x: 111, w: 1.6, top: -1}], anchors: [[0, 0], [121, 3], [0, -2], [121, 1], [12, 0], [20, 0], [12, -2], [20, -2], [38, 6], [50, 6], [38, 4], [50, 4], [79, 3], [91, 3], [79, 1], [91, 1], [5.5, -3], [6.5, -3], [25.5, -1.5], [26.5, -1.5], [31.5, 0.5], [32.5, 0.5], [56, 4], [57, 4], [68, 3], [69, 3], [73.5, 1.5], [74.5, 1.5], [100.5, -1], [101.5, -1], [110.5, -1], [111.5, -1], [90, 9], [122, 9]], vehicles: ['loco', 'wagon', 'wagon', 'wagon', 'wagon'], mats: ['deck', 'timber', 'iron', 'steel', 'chain'], budget: 11290, thrifty: 8910,
    tip: "Shore up the old viaduct, haul the train up the mountain and send it flying. The first rock after that is rotten, so do not lean on it.",
    solution: unpack('i0,-2,2,0 i5.5,-3,4,0 i6.5,-3,8,0 i6.5,-3,6,0 i12,-2,10,0 d20,0,21.5,0.5 d21.5,0.5,23,1 d23,1,24.5,1.5 d24.5,1.5,26,2 d26,2,27.5,2.5 d27.5,2.5,29,3 d29,3,30.5,3.5 d30.5,3.5,32,4 S24,-1,25.5,-0.5 t25.5,-0.5,27,0 t30,1,31.5,1.5 S20,0,21,-2 S21,-2,21.5,0.5 t23,1,24,-1 S24.5,1.5,25.5,-0.5 i25.5,-0.5,26,2 S27,0,27.5,2.5 t29,3,30,1 t30.5,3.5,31.5,1.5 i31.5,1.5,32,4 S20,-2,21,-2 S25.5,-1.5,25.5,-0.5 S25.5,-1.5,24,-1 S26.5,-1.5,25.5,-0.5 S26.5,-1.5,27,0 S31.5,0.5,31.5,1.5 t31.5,0.5,30,1 d32,4,33.5,4.5 d33.5,4.5,35,5 d35,5,36.5,5.5 d36.5,5.5,38,6 t31.5,1.5,33,2 S34.5,2.5,36,3 S36,3,37.5,3.5 S33,2,33.5,4.5 S33.5,4.5,34.5,2.5 S34.5,2.5,35,5 S36.5,5.5,37.5,3.5 S37.5,3.5,38,6 S31.5,0.5,33,2 S32.5,0.5,33,2 d50,6,52,6 d52,6,53.5,6.5 d53.5,6.5,55,7 d55,7,56.5,7.5 d56.5,7.5,58,8 S54.5,4.5,56,5 S50,6,51,4 S51,4,52,6 S53.5,6.5,54.5,4.5 S54.5,4.5,55,7 S55,7,56,5 S56,5,56.5,7.5 S57.5,5.5,58,8 S50,4,51,4 S56,4,56,5 S56,4,54.5,4.5 t56,4,57.5,5.5 S57,4,56,5 S57,4,57.5,5.5 d67,7,68.5,6.5 d68.5,6.5,70,6 d70,6,71.5,5.5 d71.5,5.5,73,5 d73,5,74.5,4.5 t68,4.5,69.5,4 S71,3.5,72.5,3 S67,7,68,4.5 S68,4.5,68.5,6.5 S68.5,6.5,69.5,4 S69.5,4,70,6 S70,6,71,3.5 S71,3.5,71.5,5.5 S71.5,5.5,72.5,3 S73,5,74,2.5 S74,2.5,74.5,4.5 S68,3,68,4.5 S68,3,71,3.5 S69,3,69.5,4 S69,3,71,3.5 S73.5,1.5,74,2.5 S73.5,1.5,72.5,3 S74.5,1.5,74,2.5 S74.5,1.5,72.5,3 d74.5,4.5,76,4 d76,4,77.5,3.5 d77.5,3.5,79,3 i74.5,4.5,75.5,2 t75.5,2,76,4 S77.5,3.5,78.5,1 S78.5,1,79,3 t79,1,78.5,1 t74.5,1.5,75.5,2 d91,3,93,3 d93,3,95,3 S92,1,94,1 S91,3,92,1 S92,1,93,3 t93,3,94,1 S91,1,92,1 S91,1,94,1 c90,9,95,3 c90,9,97,3 d95,3,97,3 d97,3,99,3 d99,3,101,3 d101,3,103,3 d103,3,105,3 d105,3,107,3 d107,3,109,3 d109,3,111,3 d111,3,113,3 d113,3,115,3 d115,3,117,3 d117,3,119,3 d119,3,121,3 S94,1,96,1 S96,1,98,1 t100,1,102,1 t102,1,104,1 S104,1,106,1 t106,1,108,1 S108,1,110,1 S110,1,112,1 S112,1,114,1 S114,1,116,1 S116,1,118,1 S118,1,120,1 S95,3,96,1 S96,1,97,3 S97,3,98,1 S98,1,99,3 S99,3,100,1 S100,1,101,3 t102,1,103,3 S104,1,105,3 S105,3,106,1 S106,1,107,3 S107,3,108,1 S109,3,110,1 S110,1,111,3 S112,1,113,3 S119,3,120,1 S120,1,121,3 S121,1,120,1 S100.5,-1,100,1 S100.5,-1,98,1 S101.5,-1,102,1 S101.5,-1,100,1 S101.5,-1,104,1 S110.5,-1,110,1 S110.5,-1,112,1 S110.5,-1,108,1 S111.5,-1,112,1 c122,9,117,3 c122,9,115,3') },

  // ----- Modern Age: quake shakes the ground sideways from one time to another -----
  // Electric Age
  { id: 'e1', age: 'electric', name: "Live wire", gap: 10, water: -5, live: [[0, -2]], piers: [], anchors: [[0, 0], [10, 0], [0, -2], [10, -2]], vehicles: ['flivver', 'flivver'], mats: ['deck', 'pole', 'steel'], limit: { pole: 2 }, budget: 1050, thrifty: 830,
    tip: "The yellow anchor is live. Steel that joins it to a red anchor makes a short circuit, so put a piece of wood in between.",
    solution: unpack('d0,0,2,0 d2,0,4,0 d4,0,6,0 d6,0,8,0 d8,0,10,0 S3,-2,5,-2 S5,-2,7,-2 S0,0,1,-2 S1,-2,2,0 S2,0,3,-2 S7,-2,8,0 S8,0,9,-2 S9,-2,10,0 p0,-2,1,-2 S10,-2,9,-2') },

  { id: 'e2', age: 'electric', name: "Telegraph hill", gap: 15, yR: 5, water: -6, speed: 4, live: [[-1, 6], [0, -2]], piers: [], anchors: [[0, 0], [15, 5], [0, -2], [15, 3], [-1, 6]], vehicles: ['flivver', 'van', 'flivver'], mats: ['deck', 'pole', 'steel', 'rope', 'cable'], limit: { pole: 4 }, budget: 2320, thrifty: 1830,
    tip: "Rope carries no current, so it can hang from a live tower. A steel cable can not.",
    solution: unpack('d0,0,1.5,0.5 d1.5,0.5,3,1 d3,1,4.5,1.5 d4.5,1.5,6,2 d6,2,7.5,2.5 d7.5,2.5,9,3 d9,3,10.5,3.5 d10.5,3.5,12,4 d12,4,13.5,4.5 d13.5,4.5,15,5 S2.5,-1.5,4,-1 S4,-1,5.5,-0.5 S7,0,8.5,0.5 S8.5,0.5,10,1 S10,1,11.5,1.5 S11.5,1.5,13,2 S13,2,14.5,2.5 S0,0,1,-2 S1,-2,1.5,0.5 S1.5,0.5,2.5,-1.5 S2.5,-1.5,3,1 S4.5,1.5,5.5,-0.5 S6,2,7,0 S7,0,7.5,2.5 S7.5,2.5,8.5,0.5 S8.5,0.5,9,3 S10.5,3.5,11.5,1.5 S11.5,1.5,12,4 S13.5,4.5,14.5,2.5 p0,-2,1,-2 p0,-2,2.5,-1.5 S15,3,14.5,2.5 r-1,6,4.5,1.5 r-1,6,6,2') },

  { id: 'e3', age: 'electric', name: "Under the power line", gap: 14, water: -7, wires: [[0, -1, 14, -1]], piers: [], anchors: [[0, 0], [14, 0], [0, -2], [14, -2]], vehicles: ['van', 'tram', 'van'], mats: ['deck', 'pole', 'steel', 'rope', 'cable'], limit: { pole: 16 }, budget: 1780, thrifty: 1400,
    tip: "A live line runs under the road. Whatever crosses it must be wood. Below it, steel is safe again.",
    solution: unpack('d0,0,2,0 d2,0,4,0 d4,0,6,0 d6,0,8,0 d8,0,10,0 d10,0,12,0 d12,0,14,0 S5,-2,7,-2 S7,-2,9,-2 S9,-2,11,-2 p0,0,1,-2 p1,-2,2,0 p2,0,3,-2 p3,-2,4,0 p4,0,5,-2 p5,-2,6,0 p6,0,7,-2 p7,-2,8,0 p8,0,9,-2 p9,-2,10,0 p10,0,11,-2 p11,-2,12,0 p12,0,13,-2 p13,-2,14,0 S0,-2,1,-2 S0,-2,3,-2 S14,-2,13,-2') },

  { id: 'e4', age: 'electric', name: "Tram stop", gap: 20, water: -7, live: [[-1, 7], [21, 7]], coupled: true, spacing: 1.6, piers: [], anchors: [[0, 0], [20, 0], [0, -2], [20, -2], [-1, 7], [21, 7]], vehicles: ['tram', 'tram', 'tram'], mats: ['deck', 'pole', 'steel', 'rope', 'cable'], limit: { pole: 2 }, budget: 3250, thrifty: 2560,
    tip: "Three trams on one coupling. Hang the middle from the live towers, and choose what you hang it with.",
    solution: unpack('d0,0,2,0 d2,0,4,0 d4,0,6,0 d6,0,8,0 d8,0,10,0 d10,0,12,0 d12,0,14,0 d14,0,16,0 d16,0,18,0 d18,0,20,0 S5,-2,7,-2 S7,-2,9,-2 S9,-2,11,-2 S11,-2,13,-2 S13,-2,15,-2 S0,0,1,-2 S1,-2,2,0 S2,0,3,-2 S3,-2,4,0 S4,0,5,-2 S6,0,7,-2 S7,-2,8,0 S8,0,9,-2 S9,-2,10,0 S11,-2,12,0 S12,0,13,-2 S13,-2,14,0 S15,-2,16,0 S16,0,17,-2 S17,-2,18,0 S18,0,19,-2 S19,-2,20,0 S0,-2,1,-2 S0,-2,3,-2 S20,-2,19,-2 S20,-2,17,-2 r-1,7,6,0 r-1,7,8,0 r21,7,14,0 r21,7,12,0') },

  { id: 'e5', age: 'electric', name: "After the blackout", gap: 20, water: -7, old: [{m: 'deck', x1: 0, y1: 0, x2: 2, y2: 0}, {m: 'deck', x1: 2, y1: 0, x2: 4, y2: 0}, {m: 'deck', x1: 4, y1: 0, x2: 6, y2: 0}, {m: 'steel', x1: 1, y1: -2, x2: 3, y2: -2}, {m: 'steel', x1: 3, y1: -2, x2: 5, y2: -2}, {m: 'pole', x1: 0, y1: 0, x2: 1, y2: -2}, {m: 'steel', x1: 1, y1: -2, x2: 2, y2: 0}, {m: 'steel', x1: 2, y1: 0, x2: 3, y2: -2}, {m: 'steel', x1: 3, y1: -2, x2: 4, y2: 0}, {m: 'steel', x1: 4, y1: 0, x2: 5, y2: -2}, {m: 'steel', x1: 5, y1: -2, x2: 6, y2: 0}, {m: 'steel', x1: 0, y1: -2, x2: 1, y2: -2}, {m: 'deck', x1: 14, y1: 0, x2: 16, y2: 0}, {m: 'deck', x1: 16, y1: 0, x2: 18, y2: 0}, {m: 'deck', x1: 18, y1: 0, x2: 20, y2: 0}, {m: 'steel', x1: 15, y1: -2, x2: 17, y2: -2}, {m: 'steel', x1: 17, y1: -2, x2: 19, y2: -2}, {m: 'steel', x1: 14, y1: 0, x2: 15, y2: -2}, {m: 'steel', x1: 15, y1: -2, x2: 16, y2: 0}, {m: 'steel', x1: 16, y1: 0, x2: 17, y2: -2}, {m: 'steel', x1: 17, y1: -2, x2: 18, y2: 0}, {m: 'steel', x1: 18, y1: 0, x2: 19, y2: -2}, {m: 'pole', x1: 19, y1: -2, x2: 20, y2: 0}, {m: 'steel', x1: 20, y1: -2, x2: 19, y2: -2}], live: [[0, -2], [20, -2]], piers: [{x: 10, w: 1.6, top: -3}], anchors: [[0, 0], [20, 0], [0, -2], [20, -2], [9.5, -3], [10.5, -3]], vehicles: ['tram', 'van', 'flivver', 'tram'], mats: ['deck', 'pole', 'steel', 'rope', 'cable'], limit: { pole: 6 }, budget: 1120, thrifty: 880,
    tip: "The old steel on both sides is still live. Close the gap in the middle, but do not let the current reach the rock.",
    solution: unpack('d6,0,8,0 d8,0,10,0 d10,0,12,0 d12,0,14,0 S9,-2,11,-2 p6,0,7,-2 p7,-2,8,0 S8,0,9,-2 S9,-2,10,0 S11,-2,12,0 p12,0,13,-2 p13,-2,14,0 S9.5,-3,9,-2 S10.5,-3,11,-2 S10.5,-3,9,-2 S10.5,-3,13,-2') },

  { id: 'e6', age: 'electric', name: "Lock keeper", gap: 10, water: -5, live: [[10, 0]], latch: [10, 0], lift: {zone: [6, -5, 9.8, 5]}, piers: [], anchors: [[0, 0], [10, 0], [0, -2], [10, -2], [-1, 6]], vehicles: ['tram', 'flivver', 'van'], mats: ['deck', 'pole', 'steel', 'winch', 'rope'], limit: { pole: 3 }, budget: 1700, thrifty: 1350,
    tip: "A drawbridge that closes onto a live anchor. Winches and steel carry current, so give the tip of the bridge wood.",
    solution: unpack('d0,0,2,0 d2,0,4,0 d4,0,6,0 d6,0,8,0 d8,0,10,0 S1,-1.5,3,-1.5 S3,-1.5,5,-1.5 S5,-1.5,7,-1.5 S7,-1.5,9,-1.5 S0,0,1,-1.5 S1,-1.5,2,0 S2,0,3,-1.5 S3,-1.5,4,0 S4,0,5,-1.5 S5,-1.5,6,0 S6,0,7,-1.5 S7,-1.5,8,0 S8,0,9,-1.5 p9,-1.5,10,0 w-1,6,4,0 r-1,6,6,0') },

  { id: 'e7', age: 'electric', name: "Lines down", gap: 16, water: -7, live: [[-1, 6], [16, -2]], wind: {first: 2.6, every: 2.6, push: 12, lift: 7}, piers: [], anchors: [[0, 0], [16, 0], [0, -2], [16, -2], [-1, 6], [17, 6]], vehicles: ['van', 'tram', 'van'], mats: ['deck', 'pole', 'steel', 'rope', 'cable'], limit: { pole: 4 }, budget: 2320, thrifty: 1830,
    tip: "A storm on top of everything. Hang the road so that it can not twist, and keep the live corner away from your steel.",
    solution: unpack('d0,0,2,0 d2,0,4,0 d4,0,6,0 d6,0,8,0 d8,0,10,0 d10,0,12,0 d12,0,14,0 d14,0,16,0 S5,-2,7,-2 S7,-2,9,-2 S0,0,1,-2 S1,-2,2,0 S2,0,3,-2 S3,-2,4,0 S4,0,5,-2 S5,-2,6,0 S8,0,9,-2 S9,-2,10,0 S10,0,11,-2 S11,-2,12,0 S13,-2,14,0 S14,0,15,-2 S15,-2,16,0 S0,-2,1,-2 p16,-2,15,-2 p16,-2,13,-2 r-1,6,4,0 k17,6,12,0 k17,6,10,0') },

  { id: 'e8', age: 'electric', name: "City of lights", gap: 133, yR: 1, water: -9, speed: 6, pace: [[0, 6], [43, 11], [75, 6]], live: [[14, -2], [42, 4], [84, 10], [109, 1]], wires: [[0, -1, 14, -1], [117, 2, 133, -1]], leap: [62, 8, 69.5, 6], noBuild: [[62, -9, 69, 15], [93, -9, 101, 0.6]], ship: {x: 97, mast: 8.6}, piers: [{x: 19, w: 10, top: 0, land: true}, {x: 30, w: 1.6, top: -1.5}, {x: 36, w: 1.6, top: 0.5}, {x: 48, w: 12, top: 6, land: true}, {x: 60.5, w: 1.6, top: 4}, {x: 70.5, w: 1.6, top: 2}, {x: 79, w: 12, top: 3, land: true}, {x: 113, w: 8, top: 3, land: true}, {x: 122, w: 1.6, top: -1.5}, {x: 127.5, w: 1.6, top: -2}], anchors: [[0, 0], [133, 1], [0, -2], [133, -1], [14, 0], [24, 0], [14, -2], [24, -2], [42, 6], [54, 6], [42, 4], [54, 4], [73, 3], [85, 3], [73, 1], [85, 1], [109, 3], [117, 3], [109, 1], [117, 1], [29.5, -1.5], [30.5, -1.5], [35.5, 0.5], [36.5, 0.5], [60, 4], [61, 4], [70, 2], [71, 2], [121.5, -1.5], [122.5, -1.5], [127, -2], [128, -2], [84, 10], [110, 10]], vehicles: ['tram', 'flivver', 'van', 'tram', 'flivver'], mats: ['deck', 'pole', 'steel', 'rope', 'cable'], limit: { pole: 37 }, budget: 12100, thrifty: 9550,
    tip: "All the way across town: over a power line, up to the elevated tracks, off the end of them, past a steamer, and down through the last live wire.",
    solution: unpack('d0,0,2,0 d2,0,4,0 d4,0,6,0 d6,0,8,0 d8,0,10,0 d10,0,12,0 d12,0,14,0 S5,-2,7,-2 S7,-2,9,-2 p0,0,1,-2 p1,-2,2,0 p2,0,3,-2 p3,-2,4,0 p4,0,5,-2 p5,-2,6,0 p6,0,7,-2 p7,-2,8,0 p8,0,9,-2 p9,-2,10,0 p10,0,11,-2 p11,-2,12,0 p12,0,13,-2 p13,-2,14,0 S0,-2,1,-2 S0,-2,3,-2 p14,-2,13,-2 p14,-2,11,-2 d24,0,25.5,0.5 d25.5,0.5,27,1 d27,1,28.5,1.5 d28.5,1.5,30,2 S28,-1,29.5,-0.5 S24,0,25,-2 S25,-2,25.5,0.5 S27,1,28,-1 S28.5,1.5,29.5,-0.5 S29.5,-0.5,30,2 S24,-2,25,-2 S29.5,-1.5,29.5,-0.5 S29.5,-1.5,28,-1 d30,2,31.5,2.5 d31.5,2.5,33,3 d33,3,34.5,3.5 d34.5,3.5,36,4 d36,4,37.5,4.5 d37.5,4.5,39,5 d39,5,40.5,5.5 d40.5,5.5,42,6 S29.5,-0.5,31,0 S34,1,35.5,1.5 S35.5,1.5,37,2 S38.5,2.5,40,3 S31,0,31.5,2.5 S33,3,34,1 S34,1,34.5,3.5 S34.5,3.5,35.5,1.5 S35.5,1.5,36,4 S37,2,37.5,4.5 S37.5,4.5,38.5,2.5 S38.5,2.5,39,5 S40.5,5.5,41.5,3.5 p42,4,41.5,3.5 p42,4,40,3 S29.5,-1.5,31,0 S30.5,-1.5,31,0 S35.5,0.5,35.5,1.5 S35.5,0.5,34,1 S36.5,0.5,37,2 d54,6,56,6 d56,6,57.5,6.5 d57.5,6.5,59,7 d59,7,60.5,7.5 d60.5,7.5,62,8 S55,4,57,4 S58.5,4.5,60,5 S54,6,55,4 S55,4,56,6 S56,6,57,4 S57,4,57.5,6.5 S57.5,6.5,58.5,4.5 S59,7,60,5 S60,5,60.5,7.5 S61.5,5.5,62,8 S54,4,55,4 S60,4,60,5 S60,4,58.5,4.5 S61,4,60,5 S61,4,61.5,5.5 d69.5,6,71,5.5 d71,5.5,72.5,5 d72.5,5,72,4 d72,4,73,3 S69.5,6,70.5,3.5 S72,3,72.5,5 S72,4,72.5,1 S72.5,1,73,3 S73,1,72,3 S70,2,70.5,3.5 d85,3,87,3 d87,3,89,3 d89,3,91,3 d91,3,93,3 d93,3,95,3 S88,1,90,1 S92,1,94,1 S85,3,86,1 S86,1,87,3 S87,3,88,1 S89,3,90,1 S91,3,92,1 S92,1,93,3 S93,3,94,1 S94,1,95,3 S85,1,86,1 r84,10,89,3 r84,10,91,3 r84,10,93,3 d95,3,97,3 d97,3,99,3 d99,3,101,3 d101,3,103,3 d103,3,105,3 d105,3,107,3 d107,3,109,3 S94,1,96,1 S96,1,98,1 S98,1,100,1 S102,1,104,1 S104,1,106,1 S97,3,98,1 S98,1,99,3 S99,3,100,1 S100,1,101,3 S101,3,102,1 S107,3,108,1 S108,1,109,3 p109,1,108,1 p109,1,106,1 k110,10,105,3 k110,10,103,3 k110,10,101,3 d117,3,118.5,2.5 d118.5,2.5,120,2 d120,2,121.5,1.5 d121.5,1.5,123,1 d123,1,125,1 d125,1,127,1 d127,1,129,1 d129,1,131,1 d131,1,133,1 S124,-1,126,-1 p117,3,118,0.5 p118,0.5,118.5,2.5 p120,2,121,-0.5 p121,-0.5,121.5,1.5 p121.5,1.5,122.5,-1 p122.5,-1,123,1 p123,1,124,-1 p124,-1,125,1 p125,1,126,-1 p126,-1,127,1 p127,1,128,-1 p128,-1,129,1 p131,1,132,-1 p132,-1,133,1 p133,-1,132,-1 S117,1,118,0.5 S121.5,-1.5,121,-0.5 S121.5,-1.5,122.5,-1 S122.5,-1.5,122.5,-1 S122.5,-1.5,124,-1 S127,-2,124,-1 S128,-2,128,-1') },
  // End of the Electric Age

  { id: 'o1', after: 't8j', age: 'modern', name: 'Tremor', gap: 12, water: -5,
    anchors: [[0, 0], [12, 0], [0, -2], [12, -2]], vehicles: ['car', 'truck', 'car'], quake: { amp: 5, hz: 1.6, from: 3, to: 9 }, mats: ['deck', 'steel', 'cable'], budget: 1930, thrifty: 1530,
    tip: 'The ground is going to shake sideways. Triangles keep the road from swaying.',
    solution: [...truss(0, 12, -2, 'steel', 'steel'), B('steel', 0, -2, 1, -2), B('steel', 11, -2, 12, -2)] },

  { id: 'o2n', was: 'o2', fresh: true, age: 'modern', name: "Steel shortage", gap: 16, water: -7, limit: { steel: 10 }, anchors: [[0, 0], [16, 0], [-1, 7], [17, 7], [0, -2], [16, -2]], vehicles: ['car', 'bus', 'car'], mats: ['deck', 'steel', 'cable'], budget: 1540, thrifty: 1210,
    tip: "Ten pieces of steel, and as much cable as you like. Choose where the steel goes.",
    solution: as([...deck(0, 16), ...hang('cable', [-1, 7], [2, 0], [4, 0], [6, 0], [8, 0]), ...hang('cable', [17, 7], [14, 0], [12, 0], [10, 0], [8, 0]), ...run('steel', [4, 0], [5, -1.5], [6, 0], [7, -1.5], [8, 0], [9, -1.5], [10, 0], [11, -1.5], [12, 0]), ...run('steel', [5, -1.5], [7, -1.5], [9, -1.5], [11, -1.5])],
      'ddddddddkk..kk..SS....SSSSS') },

  { id: 'o3n', was: 'o3', fresh: true, age: 'modern', name: "Landslide", gap: 18, water: -8, anchors: [[0, 0], [18, 0], [0, -2], [18, -2], [-1, 7], [19, 7]], crumble: [{ t: 5, at: [0, -2] }, { t: 6, at: [-1, 7] }], quake: { amp: 3, hz: 1.4, from: 3, to: 7 }, vehicles: ['car', 'bus', 'truck'], mats: ['deck', 'steel', 'cable'], budget: 2870, thrifty: 2260,
    tip: "The quake shakes the left bank loose: both orange anchors will go. The right side has to carry more than its share.",
    solution: as([...rib(flat(0, 18), -2.5, 'steel', 'steel', -2), ...hang('cable', [-1, 7], [4, 0]), ...hang('cable', [19, 7], [14, 0], [12, 0], [10, 0])],
      'dddddddddSSSSSSSSSSSSSS..S.SS....SS.Skkk.') },

  { id: 'o4', age: 'modern', name: "School run", gap: 10, water: -5,
    noBuild: [[2, -5, 8, -0.5]], ship: { x: 5, mast: 3.9 }, anchors: [[0, 0], [10, 0]], quake: { amp: 4, hz: 1.5, from: 3, to: 9 }, vehicles: ['car', 'bus'], mats: ['deck', 'steel', 'cable'], budget: 1690, thrifty: 1340,
    tip: "A yacht has moored underneath, so build upwards. The bus is tall: leave it some headroom.",
    solution: truss(0, 10, 2.5, 'steel', 'steel') },

  { id: 'o5n', was: 'o5', fresh: true, age: 'modern', name: "Stunt show", gap: 41, water: -8, speed: 10, piers: [{ x: 7, w: 1.6, top: -2 }, { x: 15.5, w: 1.6, top: -2 }, { x: 25.5, w: 1.6, top: -2 }, { x: 34.5, w: 1.6, top: -2 }], noBuild: [[8, -8, 14, 8], [26.5, -8, 33, 8]], leap: [8, 2, 14, 1.5], anchors: [[0, 0], [41, 0], [0, -2], [41, -2], [6.5, -2], [7.5, -2], [15, -2], [16, -2], [25, -2], [26, -2], [34, -2], [35, -2]], vehicles: ['car', 'car', 'car'], spacing: 6, mats: ['deck', 'steel', 'cable'], budget: 4520, thrifty: 3570,
    tip: "Two jumps, with an island in between that is landing and ramp at once. The crowd wants to see three cars.",
    solution: as(tie('steel', [...rib([[0,0],[2,0],[3.5,0.5],[5,1],[6.5,1.5],[8,2]], -1.5, 'steel', 'steel'), ...rib([[14, 1.5], [15.5, 1], [17, 0.5], [18.5, 0], [20.5, 0], [22, 0.5], [23.5, 1], [25, 1.5], [26.5, 2]], -1.5, 'steel', 'steel'), ...rib([[33, 1], [34.5, 0.5], [36, 0], [38, 0], [40, 0], [41, 0]], -1.5, 'steel', 'steel')], [[0, -2], [41, -2], [6.5, -2], [7.5, -2], [15, -2], [16, -2], [25, -2], [26, -2], [34, -2], [35, -2]], 3),
      'ddddd.S.SSSS.SSSS.Sdddddddd..SSS...S.SSSSSSSS.SS.SdddddS....S.S..SSSSSSSSSSS...SS.SSSSSSSS.S..SS.') },

  { id: 'o6', age: 'modern', name: "Aftershock", gap: 18, water: -7,
    latch: [9, 0], lift: { zone: [7, -7, 11, 5.5] }, anchors: [[0, 0], [18, 0], [-1, 6], [19, 6]], quake: { amp: 4, hz: 1, from: 13.5, to: 24 }, vehicles: ['truck', 'car', 'car'], mats: ['deck', 'steel', 'winch', 'cable'], budget: 3270, thrifty: 2580,
    tip: "The freighter gets through just in time. The ground shakes as soon as the road closes.",
    solution: [...[0, 1].flatMap(f => { const X = x => f ? 18 - x : x, P = a => a.map(([x, y]) => [X(x), y]); return [...run('deck', ...P([[0, 0], [2, 0], [4, 0], [6, 0], [8, 0], [9, 0]])), ...run('steel', ...P([[1, -1.5], [3, -1.5], [5, -1.5], [7, -1.5], [9, 0]])), ...run('steel', ...P([[0, 0], [1, -1.5], [2, 0], [3, -1.5], [4, 0], [5, -1.5], [6, 0], [7, -1.5], [8, 0]])), B('winch', X(-1), 6, X(4), 0), B('cable', X(-1), 6, X(6), 0)]; })] },

  { id: 'o7', age: 'modern', name: "Shipping lane", gap: 22, water: -7,
    noBuild: [[6, -7, 16, -0.5]], ship: { x: 11, mast: 5.6 }, anchors: [[0, 0], [22, 0], [0, -2], [22, -2], [-1, 7], [23, 7]], quake: { amp: 3.5, hz: 1.2, from: 4, to: 12 }, vehicles: ['bus', 'car', 'car'], mats: ['deck', 'steel', 'cable'], budget: 4550, thrifty: 3600,
    tip: "Keep the shipping lane clear. All the strength has to be at the ends or above.",
    solution: [...truss(0, 22, 2.5, 'steel', 'steel'), ...hang('cable', [-1, 7], [5, 2.5], [9, 2.5]), ...hang('cable', [23, 7], [17, 2.5], [13, 2.5])] },

  { id: 'o8j', was: ['o8'], fresh: true, age: 'modern', name: "Rush hour", gap: 139, water: -9, speed: 7, pace: [[0, 7], [48, 12], [77, 7]], leap: [62, 8, 70, 7], noBuild: [[62, -9, 70, 15], [95, -9, 107, 2.6]], ship: [{x: 98, mast: 10.5}, {x: 104, mast: 10.5}], quake: {amp: 3, hz: 1.4, from: 2.5, to: 9}, crumble: [{t: 21, at: [127.5, 1]}, {t: 21.6, at: [128.5, 1]}], piers: [{x: 21, w: 10, top: 0, land: true}, {x: 32, w: 1.6, top: -2}, {x: 37, w: 1.6, top: 0}, {x: 42, w: 1.6, top: 1.5}, {x: 52, w: 10, top: 7, land: true}, {x: 61, w: 1.6, top: 4}, {x: 71.5, w: 1.6, top: 3.5}, {x: 81, w: 10, top: 5, land: true}, {x: 120, w: 8, top: 5, land: true}, {x: 128, w: 1.6, top: 1}, {x: 133, w: 1.6, top: -1}], anchors: [[0, 0], [139, 0], [0, -2], [139, -2], [16, 0], [26, 0], [16, -2], [26, -2], [47, 7], [57, 7], [47, 5], [57, 5], [76, 5], [86, 5], [76, 3], [86, 3], [116, 5], [124, 5], [116, 3], [124, 3], [31.5, -2], [32.5, -2], [36.5, 0], [37.5, 0], [41.5, 1.5], [42.5, 1.5], [60.5, 4], [61.5, 4], [71, 3.5], [72, 3.5], [127.5, 1], [128.5, 1], [132.5, -1], [133.5, -1], [-1, 7], [17, 7], [85, 13], [117, 13]], vehicles: ['car', 'bus', 'car', 'truck', 'car', 'bus'], mats: ['deck', 'steel', 'cable'], budget: 18750, thrifty: 14790,
    tip: "An earthquake at the start, a flyover, a jump at full speed, two tall ships to clear, and a landslide on the way down. Just another Monday.",
    solution: unpack('d0,0,2,0 d2,0,4,0 d4,0,6,0 d6,0,8,0 d8,0,10,0 d10,0,12,0 d12,0,14,0 d14,0,16,0 S7,-2,9,-2 S9,-2,11,-2 S0,0,1,-2 S1,-2,2,0 S6,0,7,-2 S7,-2,8,0 S10,0,11,-2 S11,-2,12,0 S14,0,15,-2 S15,-2,16,0 S0,-2,1,-2 S16,-2,15,-2 k-1,7,4,0 k-1,7,6,0 k17,7,12,0 d26,0,27.5,0.5 d27.5,0.5,29,1 d29,1,30.5,1.5 d30.5,1.5,32,2 d32,2,33.5,2.5 S30,-1,31.5,-0.5 S26,0,27,-2 S27,-2,27.5,0.5 S29,1,30,-1 S30.5,1.5,31.5,-0.5 S31.5,-0.5,32,2 S33,0,33.5,2.5 S26,-2,27,-2 S31.5,-2,31.5,-0.5 S31.5,-2,30,-1 S32.5,-2,31.5,-0.5 S32.5,-2,33,0 d33.5,2.5,35,3 d35,3,36.5,3.5 d36.5,3.5,38,4 d38,4,39.5,4.5 d39.5,4.5,41,5 d41,5,42.5,5.5 d42.5,5.5,44,6 d44,6,45.5,6.5 d45.5,6.5,47,7 S34.5,0.5,36,1 S36,1,37.5,1.5 S37.5,1.5,39,2 S39,2,40.5,2.5 S40.5,2.5,42,3 S42,3,43.5,3.5 S43.5,3.5,45,4 S45,4,46.5,4.5 S33.5,2.5,34.5,0.5 S34.5,0.5,35,3 S35,3,36,1 S36,1,36.5,3.5 S36.5,3.5,37.5,1.5 S37.5,1.5,38,4 S38,4,39,2 S39,2,39.5,4.5 S39.5,4.5,40.5,2.5 S40.5,2.5,41,5 S41,5,42,3 S42,3,42.5,5.5 S42.5,5.5,43.5,3.5 S43.5,3.5,44,6 S44,6,45,4 S45,4,45.5,6.5 S45.5,6.5,46.5,4.5 S46.5,4.5,47,7 S47,5,46.5,4.5 S47,5,45,4 S36.5,0,36,1 S36.5,0,37.5,1.5 S36.5,0,34.5,0.5 S37.5,0,37.5,1.5 S37.5,0,36,1 S37.5,0,39,2 S41.5,1.5,40.5,2.5 S41.5,1.5,42,3 S41.5,1.5,39,2 S42.5,1.5,42,3 S42.5,1.5,40.5,2.5 S42.5,1.5,43.5,3.5 d57,7,59,7 d59,7,60.5,7.5 d60.5,7.5,62,8 S58,5,60,5 S60,5,61.5,5.5 S57,7,58,5 S58,5,59,7 S59,7,60,5 S60,5,60.5,7.5 S60.5,7.5,61.5,5.5 S61.5,5.5,62,8 S57,5,58,5 S57,5,60,5 S60.5,4,60,5 S60.5,4,61.5,5.5 S60.5,4,58,5 S61.5,4,61.5,5.5 S61.5,4,60,5 d70,7,71.5,6.5 d71.5,6.5,73,6 d73,6,74.5,5.5 d74.5,5.5,76,5 S71,4.5,72.5,4 S70,7,71,4.5 S71,4.5,71.5,6.5 S72.5,4,73,6 S73,6,74,3.5 S74,3.5,74.5,5.5 S74.5,5.5,75.5,3 S75.5,3,76,5 S71,3.5,71,4.5 S72,3.5,72.5,4 S72,3.5,71,4.5 d86,5,88,5 d88,5,90,5 d90,5,92,5 d92,5,94,5 S87,3,89,3 S86,5,87,3 S87,3,88,5 S86,3,89,3 k85,13,90,5 k85,13,92,5 k85,13,94,5 k85,13,96,5 d94,5,96,5 d96,5,98,5 d98,5,100,5 d100,5,102,5 d102,5,104,5 d104,5,106,5 d106,5,108,5 d108,5,110,5 d110,5,112,5 d112,5,114,5 d114,5,116,5 S95,3,97,3 S97,3,99,3 S99,3,101,3 S101,3,103,3 S103,3,105,3 S105,3,107,3 S107,3,109,3 S109,3,111,3 S111,3,113,3 S113,3,115,3 S95,3,96,5 S96,5,97,3 S97,3,98,5 S98,5,99,3 S99,3,100,5 S100,5,101,3 S101,3,102,5 S102,5,103,3 S103,3,104,5 S104,5,105,3 S105,3,106,5 S106,5,107,3 S107,3,108,5 S108,5,109,3 S109,3,110,5 S110,5,111,3 S111,3,112,5 S112,5,113,3 S113,3,114,5 S114,5,115,3 S115,3,116,5 S116,3,115,3 S116,3,113,3 k117,13,112,5 k117,13,110,5 k117,13,108,5 k117,13,106,5 d124,5,125.5,4.5 d125.5,4.5,127,4 d127,4,128.5,3.5 d128.5,3.5,130,3 d130,3,131.5,2.5 d131.5,2.5,133,2 d133,2,134.5,1.5 d134.5,1.5,136,1 d136,1,137.5,0.5 d137.5,0.5,139,0 S125,2.5,126.5,2 S126.5,2,128,1.5 S128,1.5,129.5,1 S129.5,1,131,0.5 S131,0.5,132.5,0 S132.5,0,134,-0.5 S134,-0.5,135.5,-1 S135.5,-1,137,-1.5 S137,-1.5,138.5,-2 S124,5,125,2.5 S125,2.5,125.5,4.5 S125.5,4.5,126.5,2 S126.5,2,127,4 S127,4,128,1.5 S128,1.5,128.5,3.5 S128.5,3.5,129.5,1 S129.5,1,130,3 S130,3,131,0.5 S131,0.5,131.5,2.5 S131.5,2.5,132.5,0 S132.5,0,133,2 S133,2,134,-0.5 S134,-0.5,134.5,1.5 S134.5,1.5,135.5,-1 S135.5,-1,136,1 S136,1,137,-1.5 S137,-1.5,137.5,0.5 S137.5,0.5,138.5,-2 S138.5,-2,139,0 S139,-2,138.5,-2 S139,-2,137,-1.5 S124,3,125,2.5 S124,3,126.5,2 S127.5,1,128,1.5 S127.5,1,126.5,2 S127.5,1,129.5,1 S128.5,1,128,1.5 S128.5,1,129.5,1 S128.5,1,126.5,2 S132.5,-1,132.5,0 S132.5,-1,134,-0.5 S132.5,-1,131,0.5 S133.5,-1,134,-0.5 S133.5,-1,132.5,0 S133.5,-1,135.5,-1') },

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

// ===== Side roads: four much harder levels per age, open once its eight are done =====

LEVELS.push(...[
  { id: 's9', age: 'stone', name: "Long shadows", gap: 16, water: -6, anchors: [[0, 0], [16, 0], [-1, 5], [17, 5]], vehicles: ['mammoth'], mats: ['deck', 'timber', 'vine', 'stone'], budget: 1050, thrifty: 940,
    tip: "Nothing to stand on, and a mammoth on the way. Vines will have to do the heavy lifting.",
    solution: as([...truss(0, 16, -1.5), ...hang('vine', [-1, 5], [2, 0], [4, 0], [6, 0]), ...hang('vine', [17, 5], [14, 0], [12, 0], [10, 0])],
      'ddddddddtttttttttttttttttttttttv.v.vv') },

  { id: 's10', age: 'stone', name: "Ice ridge", gap: 12, water: -6, anchors: [[0, 0], [12, 0], [0, -3], [12, -3]], vehicles: ['mammoth', 'mammoth', 'mammoth'], mats: ['deck', 'timber', 'stone'], budget: 720, thrifty: 650,
    tip: "Three mammoths, and no vines grow this high. Squeeze the stone and brace it with timber.",
    solution: as(rib(flat(0, 12), -2, 'timber', 'timber', -3),
      'ddddddttttt.stttttttts.ss') },

  { id: 's11', age: 'stone', name: "Two rocks", gap: 24, water: -6, piers: [{ x: 8, w: 1.6, top: -2 }, { x: 16, w: 1.6, top: -2 }], anchors: [[0, 0], [24, 0], [0, -2], [24, -2], [7.5, -2], [8.5, -2], [15.5, -2], [16.5, -2]], vehicles: ['mammoth', 'cart', 'mammoth', 'cart', 'mammoth'], mats: ['deck', 'timber', 'stone'], budget: 1540, thrifty: 1390,
    tip: "A whole tribe on the move. Every span has to carry a mammoth, and there is very little to spend.",
    solution: as([0, 8, 16].flatMap(o => [...truss(o, o + 8, -2), B('timber', o ? o + 0.5 : 0, -2, o + 1, -2), B('timber', o + 7, -2, o === 16 ? 24 : o + 7.5, -2), ...(o ? hang('stone', [o, 0], [o - 0.5, -2], [o + 0.5, -2]) : [])]),
      'ddddtttttttttttttddddtttttttttttttssddddtttttttttttttss') },

  { id: 's12', age: 'stone', name: "The great migration", gap: 16, water: -7, anchors: [[0, 0], [16, 0], [0, -3], [16, -3], [-1, 5], [17, 5]], vehicles: ['mammoth', 'mammoth', 'mammoth', 'mammoth'], mats: ['deck', 'timber', 'vine', 'stone'], budget: 1110, thrifty: 1000,
    tip: "Four mammoths, nose to tail. If you can do this with logs and vines, metal will feel easy.",
    solution: as([...rib(flat(0, 16), -2, 'timber', 'timber', -3), ...hang('vine', [-1, 5], [2, 0], [4, 0], [6, 0]), ...hang('vine', [17, 5], [14, 0], [12, 0], [10, 0])],
      'ddddddddttttttt.tt.ttttttttttt.ttvvvvv.') },

  { id: 'b9', age: 'bronze', name: "Crowded harbour", gap: 18, water: -6, noBuild: [[2, -6, 16, -0.5]], ship: [{ x: 5, mast: 4.9 }, { x: 9, mast: 4.9 }, { x: 13, mast: 4.9 }], anchors: [[0, 0], [18, 0], [-1, 6], [19, 6]], vehicles: ['oxcart', 'oxcart', 'oxcart'], mats: ['deck', 'timber', 'vine', 'stone', 'bronze'], budget: 2140, thrifty: 1930,
    tip: "Three ships and not one free spot below the road. Everything has to come from above.",
    solution: as([...truss(0, 18, 2.5, 'bronze', 'bronze'), ...hang('vine', [-1, 6], [3, 2.5], [5, 2.5], [7, 2.5]), ...hang('vine', [19, 6], [15, 2.5], [13, 2.5], [11, 2.5])],
      'dddddddddttttttttbbbbbb.b..bbbbbbbbvvvvvv') },

  { id: 'b10', age: 'bronze', name: "Hill of the gods", gap: 10, yR: 1, water: -6, anchors: [[0, 0], [10, 1], [0, -2], [10, -1]], vehicles: ['oxcart', 'colossus', 'oxcart'], mats: ['deck', 'timber', 'vine', 'stone', 'bronze'], budget: 1560, thrifty: 1400,
    tip: "A statue has to go up to the temple, with ox carts before and behind, and there is no tower to hang it from.",
    solution: as(rib([[0, 0], [2, 0], [3.5, 0.5], [5, 0.5], [6.5, 1], [8, 1], [10, 1]], -2.5, 'bronze', 'bronze', -2),
      'ddddddbbbbbbbbbbbbbbbbbss') },

  { id: 'b11', age: 'bronze', name: "Over the mast", gap: 14, water: -4, noBuild: [[5, -4, 9, 2]], ship: { x: 7, mast: 5.6 }, anchors: [[0, 0], [14, 0], [0, -2], [14, -2]], vehicles: ['oxcart', 'chariot', 'oxcart'], mats: ['deck', 'timber', 'vine', 'stone', 'bronze'], budget: 1630, thrifty: 1470,
    tip: "This mast is twice as tall. Climb over it, with room for the ox carts above.",
    solution: as([...run('deck', [0, 0], [1.5, 0.5], [3, 1], [4, 1.5], [5, 2], [7, 2], [9, 2], [10, 1.5], [11, 1], [12.5, 0.5], [14, 0]), ...run('bronze', [0, 0], [1.5, 3], [4, 4], [6, 4.5], [8, 4.5], [10, 4], [12.5, 3], [14, 0]), ...run('bronze', [1.5, 0.5], [1.5, 3], [3, 1], [4, 4], [5, 2], [6, 4.5], [7, 2], [8, 4.5], [9, 2], [10, 4], [11, 1], [12.5, 3], [12.5, 0.5]), B('bronze', 4, 1.5, 4, 4), B('bronze', 10, 1.5, 10, 4), B('bronze', 0, -2, 1.5, 0.5), B('bronze', 14, -2, 12.5, 0.5)],
      'ddddddddddbbsssbbtbbtbbbbtbtttt..') },

  { id: 'b12', age: 'bronze', name: "Triumph", gap: 24, water: -7, piers: [{ x: 12, w: 1.8, top: -3 }], noBuild: [[14, -7, 22, -0.5]], ship: [{ x: 16, mast: 5.9 }, { x: 20, mast: 5.9 }], anchors: [[0, 0], [24, 0], [0, -2], [24, -2], [11.5, -3], [12.5, -3]], vehicles: ['chariot', 'oxcart', 'oxcart', 'chariot', 'oxcart'], mats: ['deck', 'timber', 'vine', 'stone', 'bronze'], budget: 2460, thrifty: 2220,
    tip: "The whole parade, one rock, and two flagships in the way.",
    solution: as([...rib(flat(0, 12), -2, 'bronze', 'bronze', -2).slice(0, -1), ...truss(12, 24, 2.5, 'bronze', 'bronze'), ...run('bronze', [11, -2], [11.5, -3], [12, 0], [12.5, -3]), B('bronze', 12.5, -3, 14, 0), B('bronze', 24, -2, 22, 0)],
      'ddddddtttttbsbtttttttstsddddddttstt.bbbbbbbbbbbsb.bb') },

  { id: 'i9', age: 'iron', name: "No cover", gap: 14, water: -6, anchors: [[0, 0], [14, 0]], boulders: volley(3, 1.3, 5, -9, 7, -11, -4, 8, -6, 10), vehicles: ['ram', 'ram'], mats: ['deck', 'timber', 'iron', 'chain', 'stone'], budget: 1760, thrifty: 1590,
    tip: "Two banks, two rams, eight boulders. Nothing else to hold on to.",
    solution: as(truss(0, 14, 2.5, 'iron', 'iron'),
      'dddddddsiiiiiiiiiiiiiiiiiii') },

  { id: 'i10', age: 'iron', name: "Blockade", gap: 16, water: -6, noBuild: [[4, -6, 12, -0.5]], ship: [{ x: 6, mast: 4.9 }, { x: 10, mast: 4.9 }], anchors: [[0, 0], [16, 0], [0, -2], [16, -2], [-1, 5]], boulders: volley(3, 1.4, 9, -5, 12, -7, 3, -11, 14, -9), vehicles: ['oxcart', 'ram'], mats: ['deck', 'timber', 'iron', 'chain', 'stone'], budget: 1920, thrifty: 1730,
    tip: "Ships below, boulders above, and only one tower.",
    solution: as([...truss(0, 16, 2.5, 'iron', 'iron'), ...hang('chain', [-1, 5], [3, 2.5], [5, 2.5], [7, 2.5]), B('iron', 0, -2, 2, 0), B('iron', 16, -2, 14, 0)],
      'dddddddd.iiiii...iiiiiiiiiiii.....ii') },

  { id: 'i11', age: 'iron', name: "Hail of stones", gap: 12, water: -6, anchors: [[0, 0], [12, 0], [0, -2], [12, -2]], boulders: volley(2.7, 0.7, 3, -9, 6, -10, 4, -8, 11, -5, 9, -7, 3, -6, 10), vehicles: ['chariot', 'chariot', 'oxcart', 'chariot'], mats: ['deck', 'timber', 'iron', 'chain', 'stone'], budget: 1320, thrifty: 1190,
    tip: "Thirteen boulders in nine seconds. Nowhere is safe, so make everywhere strong.",
    solution: as(rib(flat(0, 12), -2, 'iron', 'iron', -2),
      'dddddd.iiitiiiiiiiiiiiiii') },

  { id: 'i12', age: 'iron', name: "Fall of the city", gap: 26, water: -8, piers: [{ x: 13, w: 1.8, top: -3 }], anchors: [[0, 0], [26, 0], [0, -2], [26, -2], [12.5, -3], [13.5, -3], [-1, 6], [27, 6]], boulders: volley(3, 1.4, 6, -20, 9, -17, 13, -22, 19, -4, 15, -8, 23, -11), vehicles: ['ram', 'ram', 'ram'], mats: ['deck', 'timber', 'iron', 'chain', 'stone'], budget: 2990, thrifty: 2690,
    tip: "The last siege: three rams, twelve boulders and one rock in the middle.",
    solution: as([...run('deck', ...[0, 2, 4, 6, 8, 10, 12, 13, 14, 16, 18, 20, 22, 24, 26].map(x => [x, 0])), ...[0, 1].flatMap(f => { const P = a => a.map(([x, y]) => [f ? 26 - x : x, y]); return [...run('iron', ...P([[0, -2], [1, -2], [3, -2], [5, -2], [7, -2], [9, -2], [11, -2], [12.5, -3]])), ...run('iron', ...P([[0, 0], [1, -2], [2, 0], [3, -2], [4, 0], [5, -2], [6, 0], [7, -2], [8, 0], [9, -2], [10, 0], [11, -2], [12, 0], [12.5, -3], [13, 0]])), ...run('chain', ...P([[-1, 6], [4, 0]])), ...run('chain', ...P([[-1, 6], [6, 0]]))]; })],
      'dddddddddddddditiiiitiiiiiiiiiiiiii.ciit.t.iii.tttitttiii.cc') },

  { id: 'm9', age: 'medieval', name: "The long arm", gap: 10, water: -5, anchors: [[0, 0], [10, 0], [0, 6]], latch: [10, 0], lift: { zone: [6, -5, 9.8, 5] }, boulders: volley(14.5, 1.3, 6, -3, 7, -5, 4), vehicles: ['coach', 'knight', 'coach'], mats: ['deck', 'timber', 'iron', 'winch', 'chain'], budget: 1150, thrifty: 1030,
    tip: "Light enough for the winch, tough enough for a catapult. Every extra log makes the arm heavier.",
    solution: as([...truss(0, 10, -1.5, 'iron', 'timber'), B('winch', 0, 6, 4, 0), B('chain', 0, 6, 6, 0)],
      'dddddiittiitititttiwc') },

  { id: 'm10', age: 'medieval', name: "The wide galley", gap: 18, water: -6, anchors: [[0, 0], [18, 0], [-1, 6], [19, 6]], latch: [9, 0], lift: { zone: [6, -6, 12, 6] }, vehicles: ['coach', 'coach', 'coach'], mats: ['deck', 'timber', 'iron', 'winch', 'chain'], budget: 1770, thrifty: 1590,
    tip: "The widest ship yet. Both halves have to stand almost upright.",
    solution: as([0, 1].flatMap(f => { const P = a => a.map(([x, y]) => [f ? 18 - x : x, y]); return [...run('deck', ...P([[0, 0], [2, 0], [4, 0], [6, 0], [8, 0], [9, 0]])), ...run('iron', ...P([[1, -1.5], [3, -1.5], [5, -1.5], [7, -1.5], [9, 0]])), ...run('iron', ...P([[0, 0], [1, -1.5], [2, 0], [3, -1.5], [4, 0], [5, -1.5], [6, 0], [7, -1.5], [8, 0]])), ...run('winch', ...P([[-1, 6], [4, 0]])), ...run('chain', ...P([[-1, 6], [6, 0]]))]; }),
      'dddddtittttttttttwcdddddtittttttttttwc') },

  { id: 'm11', age: 'medieval', name: "Castle under siege", gap: 12, water: -5, anchors: [[0, 0], [12, 0], [-1, 6], [13, 6]], latch: [6, 0], lift: { zone: [4.5, -5, 7.5, 5] }, boulders: volley(14, 1.2, 4, -8, 6, -3, 9, -5), vehicles: ['knight', 'coach', 'knight'], mats: ['deck', 'timber', 'iron', 'winch', 'chain'], budget: 1340, thrifty: 1210,
    tip: "Let the ship out, close the bridge, then hold it while the catapult finds its range.",
    solution: as([0, 1].flatMap(f => { const P = a => a.map(([x, y]) => [f ? 12 - x : x, y]); return [...run('deck', ...P([[0, 0], [2, 0], [4, 0], [6, 0]])), ...run('iron', ...P([[1, -1.5], [3, -1.5], [5, -1.5], [6, 0]])), ...run('iron', ...P([[0, 0], [1, -1.5], [2, 0], [3, -1.5], [4, 0], [5, -1.5]])), ...run('winch', ...P([[-1, 6], [4, 0]])), ...run('chain', ...P([[-1, 6], [6, 0]]))]; }),
      'dddtiiiitiiw.dddttttttttw.') },

  { id: 'm12', age: 'medieval', name: "The queen's fleet", gap: 26, water: -7, piers: [{ x: 6, w: 1.4, top: -2 }, { x: 20, w: 1.4, top: -2 }], anchors: [[0, 0], [26, 0], [0, -2], [26, -2], [5.5, -2], [6.5, -2], [19.5, -2], [20.5, -2], [6, 6], [20, 6]], latch: [13, 0], lift: { zone: [11, -7, 15, 5.5] }, boulders: volley(14.5, 1.4, 3, -23, 9, -17, 5, -20), vehicles: ['coach', 'coach', 'knight', 'coach'], mats: ['deck', 'timber', 'iron', 'winch', 'chain'], budget: 2680, thrifty: 2420,
    tip: "Two fixed spans, two great leaves, one royal fleet and an angry neighbour with a catapult.",
    solution: as([0, 1].flatMap(f => { const P = a => a.map(([x, y]) => [f ? 26 - x : x, y]); return [...run('deck', ...P([[0, 0], [2, 0], [4, 0], [6, 0], [8, 0], [10, 0], [12, 0], [13, 0]])), ...run('iron', ...P([[0, -2], [1, -1.5], [3, -1.5], [5, -1.5], [5.5, -2]])), ...run('iron', ...P([[0, 0], [1, -1.5], [2, 0], [3, -1.5], [4, 0], [5, -1.5], [6, 0]])), ...run('iron', ...P([[5.5, -2], [6, 0], [6.5, -2]])), ...run('iron', ...P([[6, 0], [7, -1.5], [8, 0], [9, -1.5], [10, 0], [11, -1.5], [12, 0]])), ...run('iron', ...P([[7, -1.5], [9, -1.5], [11, -1.5], [13, 0]])), ...run('winch', ...P([[6, 6], [10, 0]])), ...run('chain', ...P([[6, 6], [12, 0]]))]; }),
      'dddddddii.iiiiiiiiittiii.titw.dddddddiititit.i.iittiiiititw.') },

  // Sail side road
  { id: 'h9', age: 'sail', name: "Drawbridge in a gale", gap: 10, water: -5, latch: [10, 0], lift: { zone: [6.4, -5, 9.7, 4.5] }, wind: { first: 13.5, every: 2.2, push: 12, lift: 8 }, anchors: [[0, 0], [10, 0], [0, -2], [-1, 6]], vehicles: ['cart', 'treasure'], mats: ['deck', 'timber', 'mast', 'iron', 'rope', 'winch'], budget: 800, thrifty: 730,
    tip: "One long arm, a tall ship, and then the storm. Stiff enough to lift, and stiff enough not to twist.",
    solution: as([...truss(0, 10, -1.5, 'timber', 'timber'), B('winch', -1, 6, 4, 0)],
      'dddddtMttttttttttttw') },

  { id: 'h10', age: 'sail', name: "The crow’s nest", gap: 16, yR: 5, water: -6, speed: 3, wind: { first: 2.6, every: 1.8, push: 20, lift: 14 }, anchors: [[0, 0], [16, 5], [0, -2], [16, 3]], vehicles: ['cannon', 'cart'], mats: ['deck', 'timber', 'mast', 'iron', 'rope'], budget: 1800, thrifty: 1630,
    tip: "Two cannons up a mast of a hill, in the worst wind on the coast, with nothing to hang from.",
    solution: as(tie('iron', rib(slope([0, 0], [16, 5]), -2, 'iron', 'iron'), [[0, -2], [16, 3]], 4),
      'dddddddddddtttMMMMtttiiMMMMtMtMtMttMMMMMMMiMMMM.') },

  { id: 'h11', age: 'sail', name: "Sinking island", gap: 24, water: -6, piers: [{ x: 12, w: 2, top: -3 }], crumble: [{ t: 6, at: [11.5, -3] }, { t: 7, at: [12.5, -3] }], wind: { first: 3, every: 2.2, push: 14, lift: 8 }, anchors: [[0, 0], [24, 0], [0, -2], [24, -2], [11.5, -3], [12.5, -3], [-1, 7], [25, 7]], vehicles: ['treasure', 'cannon', 'treasure'], mats: ['deck', 'timber', 'mast', 'iron', 'rope'], budget: 3080, thrifty: 2780,
    tip: "The island goes under while you are on it, and the wind does not wait for you to notice.",
    solution: as([...rib(flat(0, 24), -2.5, 'iron', 'iron', -2), ...hang('rope', [-1, 7], [4, 0], [6, 0], [8, 0]), ...hang('rope', [25, 7], [20, 0], [18, 0], [16, 0])],
      'ddddddddddddi.iiiiiit.iiiiiiiiiiM..M.iiii.i.iiiiirrrrrr') },

  { id: 'h12', age: 'sail', name: "Round the Horn", gap: 126, water: -10, speed: 5.5, pace: [[0, 5.5], [51, 10.5], [82, 5.5]], noBuild: [[68, -10, 74.5, 11]], leap: [68, 6, 74.5, 3], wind: {first: 3, every: 2.4, push: 15, lift: 14}, piers: [{x: 8, w: 1.6, top: -4}, {x: 21, w: 10, top: -2, land: true}, {x: 34, w: 1.6, top: -3.5}, {x: 43, w: 1.6, top: -1.5}, {x: 55, w: 10, top: 4, land: true}, {x: 66.5, w: 1.6, top: 1}, {x: 77, w: 1.6, top: -1}, {x: 85.5, w: 9, top: 1, land: true}, {x: 102, w: 1.6, top: -4}, {x: 114, w: 1.6, top: -4}], anchors: [[0, 0], [126, 0], [0, -2], [126, -2], [16, -2], [26, -2], [16, -4], [26, -4], [50, 4], [60, 4], [50, 2], [60, 2], [81, 1], [90, 1], [81, -1], [90, -1], [7.5, -4], [8.5, -4], [33.5, -3.5], [34.5, -3.5], [42.5, -1.5], [43.5, -1.5], [66, 1], [67, 1], [76.5, -1], [77.5, -1], [101.5, -4], [102.5, -4], [113.5, -4], [114.5, -4], [102, 6], [114, 6]], vehicles: ['treasure', 'cannon', 'treasure', 'cart', 'cannon'], mats: ['deck', 'timber', 'mast', 'iron', 'rope'], budget: 10210, thrifty: 9210,
    tip: "Down to a low island, up a cliff, off the edge, and home across the worst wind in the world.",
    solution: unpack('d0,0,2,0 d2,0,3.5,-0.5 d3.5,-0.5,5.5,-0.5 d5.5,-0.5,7,-1 d7,-1,9,-1 d9,-1,11,-1 d11,-1,12.5,-1.5 d12.5,-1.5,14.5,-1.5 d14.5,-1.5,16,-2 t1,-2,3,-2.5 t3,-2.5,4.5,-2.5 t4.5,-2.5,6.5,-3 M6.5,-3,8,-3 M8,-3,10,-3 t10,-3,12,-3.5 t12,-3.5,13.5,-3.5 t13.5,-3.5,15.5,-4 i0,0,1,-2 i1,-2,2,0 i2,0,3,-2.5 M3,-2.5,3.5,-0.5 M3.5,-0.5,4.5,-2.5 M4.5,-2.5,5.5,-0.5 i5.5,-0.5,6.5,-3 M6.5,-3,7,-1 i7,-1,8,-3 M8,-3,9,-1 t9,-1,10,-3 i10,-3,11,-1 M11,-1,12,-3.5 M12,-3.5,12.5,-1.5 M12.5,-1.5,13.5,-3.5 M13.5,-3.5,14.5,-1.5 i14.5,-1.5,15.5,-4 i15.5,-4,16,-2 M0,-2,1,-2 M0,-2,3,-2.5 M16,-4,15.5,-4 M16,-4,13.5,-3.5 i7.5,-4,8,-3 i7.5,-4,6.5,-3 M7.5,-4,10,-3 M8.5,-4,8,-3 i8.5,-4,10,-3 t8.5,-4,6.5,-3 d26,-2,27.5,-1.5 d27.5,-1.5,29.5,-1.5 d29.5,-1.5,31,-1 d31,-1,32.5,-0.5 d32.5,-0.5,34,0 d34,0,35.5,0.5 d35.5,0.5,37.5,0.5 d37.5,0.5,39,1 d39,1,40.5,1.5 d40.5,1.5,42,2 d42,2,43.5,2.5 d43.5,2.5,45.5,2.5 d45.5,2.5,47,3 d47,3,48.5,3.5 d48.5,3.5,50,4 t27,-4.5,28.5,-4 M28.5,-4,30.5,-4 M30.5,-4,32,-3.5 M32,-3.5,33.5,-3 t33.5,-3,35,-2.5 M35,-2.5,36.5,-2 t36.5,-2,38.5,-2 t38.5,-2,40,-1.5 t40,-1.5,41.5,-1 M41.5,-1,43,-0.5 M43,-0.5,44.5,0 M44.5,0,46.5,0 M46.5,0,48,0.5 M48,0.5,49.5,1 i26,-2,27,-4.5 i27,-4.5,27.5,-1.5 M27.5,-1.5,28.5,-4 M28.5,-4,29.5,-1.5 M29.5,-1.5,30.5,-4 M30.5,-4,31,-1 M31,-1,32,-3.5 M32,-3.5,32.5,-0.5 i32.5,-0.5,33.5,-3 M33.5,-3,34,0 M34,0,35,-2.5 i35,-2.5,35.5,0.5 M35.5,0.5,36.5,-2 i36.5,-2,37.5,0.5 M37.5,0.5,38.5,-2 M38.5,-2,39,1 M39,1,40,-1.5 M40,-1.5,40.5,1.5 i40.5,1.5,41.5,-1 M41.5,-1,42,2 M42,2,43,-0.5 M43,-0.5,43.5,2.5 M43.5,2.5,44.5,0 i44.5,0,45.5,2.5 M45.5,2.5,46.5,0 M46.5,0,47,3 M47,3,48,0.5 M48,0.5,48.5,3.5 M48.5,3.5,49.5,1 M49.5,1,50,4 M26,-4,27,-4.5 t26,-4,28.5,-4 t50,2,49.5,1 t50,2,48,0.5 i33.5,-3.5,33.5,-3 M33.5,-3.5,32,-3.5 t33.5,-3.5,35,-2.5 t34.5,-3.5,33.5,-3 i34.5,-3.5,35,-2.5 t34.5,-3.5,32,-3.5 i42.5,-1.5,41.5,-1 i42.5,-1.5,43,-0.5 M42.5,-1.5,40,-1.5 i43.5,-1.5,43,-0.5 i43.5,-1.5,44.5,0 t43.5,-1.5,41.5,-1 d60,4,62,4 d62,4,63.5,4.5 d63.5,4.5,65,5 d65,5,66.5,5.5 d66.5,5.5,68,6 t61,2,63,2 t63,2,64.5,2.5 t64.5,2.5,66,3 t66,3,67.5,3.5 i60,4,61,2 i61,2,62,4 M62,4,63,2 M63,2,63.5,4.5 i63.5,4.5,64.5,2.5 M64.5,2.5,65,5 t65,5,66,3 M66,3,66.5,5.5 t66.5,5.5,67.5,3.5 M67.5,3.5,68,6 i60,2,61,2 M60,2,63,2 M66,1,66,3 M66,1,64.5,2.5 M66,1,67.5,3.5 t67,1,66,3 M67,1,67.5,3.5 d74.5,3,76,2.5 d76,2.5,77.5,2 d77.5,2,79,1 d79,1,81,1 t75.5,0.5,77,0 t77,0,78.5,-1 t78.5,-1,80,-1 M74.5,3,75.5,0.5 t75.5,0.5,76,2.5 t77,0,77.5,2 t78.5,-1,79,1 t79,1,80,-1 t80,-1,81,1 t81,-1,80,-1 t76.5,-1,77,0 t76.5,-1,75.5,0.5 t77.5,-1,78.5,-1 t77.5,-1,77,0 t77.5,-1,75.5,0.5 d90,1,92,1 d92,1,93.5,0.5 d93.5,0.5,95,0 d95,0,97,0 d97,0,99,0 d99,0,101,0 d101,0,103,0 d103,0,105,0 d105,0,107,0 d107,0,109,0 d109,0,111,0 d111,0,113,0 d113,0,115,0 d115,0,117,0 d117,0,119,0 d119,0,121,0 d121,0,123,0 d123,0,125,0 d125,0,126,0 t91,-1,93,-1.5 M93,-1.5,94.5,-2 M94.5,-2,96,-2 t96,-2,98,-2 t98,-2,100,-2 t100,-2,102,-2 t102,-2,104,-2 t104,-2,106,-2 t106,-2,108,-2 t108,-2,110,-2 t110,-2,112,-2 t112,-2,114,-2 t114,-2,116,-2 t116,-2,118,-2 t118,-2,120,-2 t120,-2,122,-2 t122,-2,124,-2 t124,-2,125.5,-2 i90,1,91,-1 M91,-1,92,1 M92,1,93,-1.5 M93,-1.5,93.5,0.5 M93.5,0.5,94.5,-2 M94.5,-2,95,0 M95,0,96,-2 M96,-2,97,0 t97,0,98,-2 t98,-2,99,0 M99,0,100,-2 t100,-2,101,0 t101,0,102,-2 t102,-2,103,0 t103,0,104,-2 M104,-2,105,0 t105,0,106,-2 t106,-2,107,0 t107,0,108,-2 t108,-2,109,0 t109,0,110,-2 t110,-2,111,0 t111,0,112,-2 t112,-2,113,0 t113,0,114,-2 t114,-2,115,0 t115,0,116,-2 M116,-2,117,0 t117,0,118,-2 t118,-2,119,0 t119,0,120,-2 t120,-2,121,0 t121,0,122,-2 t122,-2,123,0 t123,0,124,-2 t124,-2,125,0 M125,0,125.5,-2 M125.5,-2,126,0 t126,-2,125.5,-2 t126,-2,124,-2 M90,-1,91,-1 t101.5,-4,102,-2 M101.5,-4,100,-2 M101.5,-4,104,-2 t102.5,-4,102,-2 t102.5,-4,104,-2 M102.5,-4,100,-2 t113.5,-4,114,-2 t113.5,-4,112,-2 M113.5,-4,116,-2 t114.5,-4,114,-2 M114.5,-4,116,-2 M114.5,-4,112,-2 r102,6,97,0 r114,6,109,0 r114,6,119,0') },
  // End of the sail side road

  { id: 't9', age: 'steam', name: "The mountain mail", gap: 20, water: -8, anchors: [[0, 0], [20, 0], [-1, 6], [21, 6]], coupled: true, spacing: 1.4, vehicles: ['loco', 'loco', 'wagon', 'wagon'], mats: ['deck', 'timber', 'iron', 'steel', 'chain'], budget: 2500, thrifty: 2260,
    tip: "Twenty metres of air, two engines, and only the towers to hang from.",
    solution: as([...truss(0, 20, -2, 'steel', 'steel'), ...hang('chain', [-1, 6], [4, 0], [6, 0]), ...hang('chain', [21, 6], [16, 0], [14, 0])],
      'ddddddddddiiiSSSitiiittiiiittiiiiiittiicccc') },

  { id: 't10', age: 'steam', name: "Steep grade", gap: 12, yR: 1, water: -7, anchors: [[0, 0], [12, 1], [0, -3], [12, -2]], coupled: true, spacing: 1.4, vehicles: ['loco', 'loco', 'wagon', 'wagon'], mats: ['deck', 'timber', 'iron', 'steel', 'chain'], budget: 1800, thrifty: 1620,
    tip: "Two engines, uphill, with nothing overhead.",
    solution: as(rib([[0, 0], [2, 0], [4, 0], [5.5, 0.5], [7, 0.5], [8.5, 1], [10, 1], [12, 1]], -2.5, 'steel', 'steel', -3),
      'dddddddtiiiiiiSiiiiiiiiSSSiSS') },

  { id: 't11', age: 'steam', name: "Lift bridge", gap: 16, water: -7, anchors: [[0, 0], [16, 0], [-1, 6], [17, 6]], latch: [8, 0], lift: { zone: [6, -7, 10, 5.5] }, coupled: true, spacing: 1.4, vehicles: ['loco', 'wagon', 'wagon', 'wagon'], mats: ['deck', 'timber', 'iron', 'steel', 'winch', 'chain'], budget: 1660, thrifty: 1500,
    tip: "Light enough to lift, strong enough for a whole goods train. Those two do not like each other.",
    solution: as([0, 1].flatMap(f => { const P = a => a.map(([x, y]) => [f ? 16 - x : x, y]); return [...run('deck', ...P([[0, 0], [2, 0], [4, 0], [6, 0], [8, 0]])), ...run('steel', ...P([[1, -1.5], [3, -1.5], [5, -1.5], [7, -1.5], [8, 0]])), ...run('steel', ...P([[0, 0], [1, -1.5], [2, 0], [3, -1.5], [4, 0], [5, -1.5], [6, 0], [7, -1.5]])), ...run('winch', ...P([[-1, 6], [4, 0]])), ...run('chain', ...P([[-1, 6], [6, 0]]))]; }),
      'ddddittttttttttwcddddtitttttttttwc') },

  { id: 't12', age: 'steam', name: "Iron horizon", gap: 40, water: -9, piers: [{ x: 10, w: 1.6, top: -3 }, { x: 20, w: 1.6, top: -3 }, { x: 30, w: 1.6, top: -3 }], noBuild: [[13, -9, 17, -0.5], [23, -9, 27, -0.5]], ship: [{ x: 15, mast: 7.9 }, { x: 25, mast: 7.9 }], anchors: [[0, 0], [40, 0], [0, -2], [40, -2], [9.5, -3], [10.5, -3], [19.5, -3], [20.5, -3], [29.5, -3], [30.5, -3]], coupled: true, spacing: 1.4, vehicles: ['loco', 'loco', 'wagon', 'wagon', 'wagon', 'wagon'], mats: ['deck', 'timber', 'iron', 'steel', 'chain'], budget: 4650, thrifty: 4200,
    tip: "Forty metres, two steamers and the longest train in the land.",
    solution: as([...truss(0, 10, -2, 'steel', 'steel'), ...truss(10, 30, 2.5, 'steel', 'steel'), ...truss(30, 40, -2, 'steel', 'steel'), B('iron', 0, -2, 1, -2), B('iron', 39, -2, 40, -2), B('iron', 9, -2, 9.5, -3), B('iron', 31, -2, 30.5, -3), ...[10, 20, 30].flatMap(x => hang('steel', [x, 0], [x - 0.5, -3], [x + 0.5, -3])), ...run('steel', [18, 0], [19.5, -3]), ...run('steel', [22, 0], [20.5, -3])],
      'dddddttttiiiittiiitddddddddddiiit.tiiiiiiiiiiiiii.iiiiiiiidddddtttttiiittiiSSSSiii.i..iii') },

  // Electric side road
  { id: 'e9', age: 'electric', name: "High voltage", gap: 16, water: -7, live: [[0, -2], [16, -2]], wires: [[0, -1, 16, -1]], piers: [], anchors: [[0, 0], [16, 0], [0, -2], [16, -2]], vehicles: ['tram', 'van', 'tram'], mats: ['deck', 'pole', 'steel', 'rope', 'cable'], limit: { pole: 21 }, budget: 1760, thrifty: 1580,
    tip: "Both lower anchors are live, and so is the line between them. Only the road itself is safe to lean on.",
    solution: unpack('d0,0,2,0 d2,0,4,0 d4,0,6,0 d6,0,8,0 d8,0,10,0 d10,0,12,0 d12,0,14,0 d14,0,16,0 S5,-2,7,-2 S7,-2,9,-2 S9,-2,11,-2 p0,0,1,-2 p1,-2,2,0 p2,0,3,-2 p3,-2,4,0 p4,0,5,-2 p5,-2,6,0 p6,0,7,-2 p7,-2,8,0 p8,0,9,-2 p9,-2,10,0 p10,0,11,-2 p11,-2,12,0 p12,0,13,-2 p13,-2,14,0 p14,0,15,-2 p15,-2,16,0 p0,-2,1,-2 p0,-2,3,-2 p16,-2,15,-2 p16,-2,13,-2') },

  { id: 'e10', age: 'electric', name: "The last tram home", gap: 29.5, water: -8, speed: 11, live: [[6, -2], [19.5, -3.5], [29.5, -2]], leap: [8, 2, 15, 1.5], noBuild: [[8, -8, 15, 9]], coupled: true, spacing: 1.6, piers: [{x: 6.5, w: 1.6, top: -2}, {x: 17, w: 1.6, top: -2}, {x: 19, w: 1.6, top: -3.5}, {x: 24.5, w: 1.6, top: -3}], anchors: [[0, 0], [29.5, 0], [0, -2], [29.5, -2], [6, -2], [7, -2], [16.5, -2], [17.5, -2], [18.5, -3.5], [19.5, -3.5], [24, -3], [25, -3]], vehicles: ['tram', 'tram'], mats: ['deck', 'pole', 'steel', 'rope', 'cable'], limit: { pole: 7 }, budget: 3180, thrifty: 2870,
    tip: "The line ends in mid-air, and half of the anchors on the other side are live. Do not be late.",
    solution: unpack('d0,0,2,0 d2,0,3.5,0.5 d3.5,0.5,5,1 d5,1,6.5,1.5 d6.5,1.5,8,2 S1,-2,3,-2 S4.5,-1.5,6,-1 S6,-1,7.5,-0.5 S0,0,1,-2 S1,-2,2,0 S2,0,3,-2 S3,-2,3.5,0.5 S3.5,0.5,4.5,-1.5 S4.5,-1.5,5,1 S5,1,6,-1 S6,-1,6.5,1.5 S7.5,-0.5,8,2 S0,-2,1,-2 p6,-2,6,-1 p6,-2,4.5,-1.5 p6,-2,7.5,-0.5 d15,1.5,16.5,1 d16.5,1,18,0.5 d18,0.5,19.5,0 d19.5,0,21.5,0 d21.5,0,23.5,0 d23.5,0,25.5,0 d25.5,0,27.5,0 d27.5,0,29.5,0 S16,-1,17.5,-1.5 S19,-2,20.5,-2 S24.5,-2,26.5,-2 S15,1.5,16,-1 S16,-1,16.5,1 S17.5,-1.5,18,0.5 S19,-2,19.5,0 S19.5,0,20.5,-2 S20.5,-2,21.5,0 S21.5,0,22.5,-2 S23.5,0,24.5,-2 S24.5,-2,25.5,0 S27.5,0,28.5,-2 S28.5,-2,29.5,0 p29.5,-2,28.5,-2 S16.5,-2,16,-1 S16.5,-2,17.5,-1.5 S17.5,-2,17.5,-1.5 S18.5,-3.5,19,-2 p19.5,-3.5,19,-2 p19.5,-3.5,20.5,-2 S24,-3,24.5,-2 S24,-3,22.5,-2 S25,-3,24.5,-2 S25,-3,26.5,-2') },

  { id: 'e11', age: 'electric', name: "Substation", gap: 20, water: -8, live: [[-1, 7], [0, -2], [20, -2]], wires: [[0, -1.2, 20, -1.2], [4, 4.2, 16, 4.2]], piers: [], anchors: [[0, 0], [20, 0], [0, -2], [20, -2], [-1, 7], [21, 7]], vehicles: ['tram', 'flivver', 'tram'], mats: ['deck', 'pole', 'steel', 'rope', 'cable'], limit: { pole: 23 }, budget: 2320, thrifty: 2090,
    tip: "Live lines above and below, and the yard has only a few poles left. Spend them where the current is.",
    solution: unpack('d0,0,2,0 d2,0,4,0 d4,0,6,0 d6,0,8,0 d8,0,10,0 d10,0,12,0 d12,0,14,0 d14,0,16,0 d16,0,18,0 d18,0,20,0 S9,-2,11,-2 p0,0,1,-2 p1,-2,2,0 p2,0,3,-2 p3,-2,4,0 p4,0,5,-2 p5,-2,6,0 p6,0,7,-2 p7,-2,8,0 p8,0,9,-2 p9,-2,10,0 p10,0,11,-2 p11,-2,12,0 p12,0,13,-2 p13,-2,14,0 p14,0,15,-2 p15,-2,16,0 p16,0,17,-2 p17,-2,18,0 p18,0,19,-2 p19,-2,20,0 p0,-2,1,-2 p20,-2,19,-2 r-1,7,4,0 r-1,7,6,0 r-1,7,8,0 r21,7,16,0 r21,7,14,0 r21,7,12,0') },

  { id: 'e12', age: 'electric', name: "Grid failure", gap: 44, water: -9, live: [[10.5, -3], [22.5, -3], [32.5, -3], [44, -2], [45, 7]], crumble: [{t: 7, at: [21.5, -3]}], quake: {amp: 2.4, hz: 1.3, from: 4, to: 12}, piers: [{x: 11, w: 1.6, top: -3}, {x: 22, w: 1.6, top: -3}, {x: 33, w: 1.6, top: -3}], anchors: [[0, 0], [44, 0], [0, -2], [44, -2], [10.5, -3], [11.5, -3], [21.5, -3], [22.5, -3], [32.5, -3], [33.5, -3], [-1, 7], [45, 7]], vehicles: ['tram', 'tram', 'van', 'tram'], mats: ['deck', 'pole', 'steel', 'rope', 'cable'], limit: { pole: 9 }, budget: 5060, thrifty: 4570,
    tip: "One anchor on every rock is live, and one of the others will not last. Trust nothing that glows.",
    solution: unpack('d0,0,2,0 d2,0,4,0 d4,0,6,0 d6,0,8,0 d8,0,10,0 d10,0,12,0 d12,0,14,0 d14,0,16,0 d16,0,18,0 d18,0,20,0 d20,0,22,0 d22,0,24,0 d24,0,26,0 d26,0,28,0 d28,0,30,0 d30,0,32,0 d32,0,34,0 d34,0,36,0 d36,0,38,0 d38,0,40,0 d40,0,42,0 d42,0,44,0 S9,-2,11,-2 S11,-2,13,-2 S13,-2,15,-2 S17,-2,19,-2 S19,-2,21,-2 S21,-2,23,-2 S29,-2,31,-2 S31,-2,33,-2 S33,-2,35,-2 S0,0,1,-2 S1,-2,2,0 S2,0,3,-2 S8,0,9,-2 S10,0,11,-2 S11,-2,12,0 S13,-2,14,0 S14,0,15,-2 S15,-2,16,0 S16,0,17,-2 S17,-2,18,0 S18,0,19,-2 S19,-2,20,0 S20,0,21,-2 S21,-2,22,0 S23,-2,24,0 S24,0,25,-2 S25,-2,26,0 S28,0,29,-2 S29,-2,30,0 S30,0,31,-2 S32,0,33,-2 S33,-2,34,0 S35,-2,36,0 S42,0,43,-2 S43,-2,44,0 S0,-2,1,-2 S0,-2,3,-2 p44,-2,43,-2 p10.5,-3,11,-2 p10.5,-3,9,-2 S11.5,-3,11,-2 S11.5,-3,13,-2 S21.5,-3,21,-2 S21.5,-3,23,-2 S21.5,-3,19,-2 p22.5,-3,23,-2 p22.5,-3,21,-2 p22.5,-3,25,-2 p32.5,-3,33,-2 p32.5,-3,31,-2 S33.5,-3,33,-2 S33.5,-3,35,-2 k-1,7,4,0 k-1,7,6,0 r45,7,40,0 r45,7,38,0') },
  // End of the electric side road

  { id: 'o9', age: 'modern', name: "Fault line", gap: 22, water: -8, anchors: [[0, 0], [22, 0], [-1, 7], [23, 7]], quake: { amp: 5, hz: 1.3, from: 3, to: 16 }, vehicles: ['truck', 'bus', 'truck'], mats: ['deck', 'steel', 'cable'], budget: 3500, thrifty: 3160,
    tip: "No rocks, no low anchors, right on the fault. The shaking does not stop until they are across.",
    solution: as([...truss(0, 22, -2, 'steel', 'steel'), ...hang('cable', [-1, 7], [2, 0], [4, 0], [6, 0], [10, 0]), ...hang('cable', [23, 7], [20, 0], [18, 0], [16, 0], [12, 0])],
      'ddddddddddd.SSSSSSSS...S.SSSSS.SS.SSSSS.S.Skkkkkkkk') },

  { id: 'o10', age: 'modern', name: "Rush hour lift", gap: 16, water: -7, anchors: [[0, 0], [16, 0], [-1, 6], [17, 6]], latch: [8, 0], lift: { zone: [5.5, -7, 10.5, 6] }, quake: { amp: 4, hz: 1.5, from: 13, to: 26 }, vehicles: ['bus', 'truck', 'bus'], mats: ['deck', 'steel', 'winch', 'cable'], budget: 2640, thrifty: 2380,
    tip: "A wide freighter, then the traffic, then the ground starts to move. A split road has no stiffness to spare.",
    solution: as([0, 1].flatMap(f => { const P = a => a.map(([x, y]) => [f ? 16 - x : x, y]); return [...run('deck', ...P([[0, 0], [2, 0], [4, 0], [6, 0], [8, 0]])), ...run('steel', ...P([[1, -1.5], [3, -1.5], [5, -1.5], [7, -1.5], [8, 0]])), ...run('steel', ...P([[0, 0], [1, -1.5], [2, 0], [3, -1.5], [4, 0], [5, -1.5], [6, 0], [7, -1.5]])), ...run('winch', ...P([[-1, 6], [4, 0]])), ...run('cable', ...P([[-1, 6], [6, 0]]))]; }),
      'ddddSSSSSSSSSSSwkddddSSSSSSSSSSSwk') },

  { id: 'o11', age: 'modern', name: "Tanker lane", gap: 26, water: -8, noBuild: [[4, -8, 22, -0.5]], ship: [{ x: 8, mast: 6.9 }, { x: 13, mast: 6.9 }, { x: 18, mast: 6.9 }], anchors: [[0, 0], [26, 0], [0, -2], [26, -2], [-1, 7], [27, 7]], quake: { amp: 3, hz: 1.1, from: 4, to: 15 }, vehicles: ['bus', 'truck', 'bus'], mats: ['deck', 'steel', 'cable'], budget: 3980, thrifty: 3590,
    tip: "Twenty-six metres with nothing under it, in a quake. The widest open span in the game.",
    solution: as([...truss(0, 26, 3, 'steel', 'steel'), ...hang('cable', [-1, 7], [5, 3], [9, 3], [11, 3]), ...hang('cable', [27, 7], [21, 3], [17, 3], [15, 3]), B('steel', 0, -2, 2, 0), B('steel', 26, -2, 24, 0)],
      'ddddddddddddd.SS.SSS.S.S...SSSSSS.S.S..S.SSSSSSSS..kk.kkkSS') },

  { id: 'o12', age: 'modern', name: "Magnitude nine", gap: 12, yR: 1, water: -8, anchors: [[0, 0], [12, 1], [0, -3], [12, -2]], quake: { amp: 5.6, hz: 1.7, from: 2.5, to: 18 }, vehicles: ['truck', 'car', 'truck'], mats: ['deck', 'steel', 'cable'], budget: 1960, thrifty: 1770,
    tip: "Heavy trucks, uphill, in the strongest quake there is. No towers to hang from.",
    solution: as(rib([[0, 0], [2, 0], [4, 0], [5.5, 0.5], [7, 0.5], [8.5, 1], [10, 1], [12, 1]], -2.5, 'steel', 'steel', -3),
      'ddddddd.SSSS.SSSSSSSSSSSSSSSS') },

  { id: 'p9', age: 'space', name: "Zero patience", gap: 14, water: -7, anchors: [[0, 0], [14, 0], [0, -3], [14, -3]], flip: { first: 2.5, every: 1.1 }, vehicles: ['hauler', 'rover', 'hauler'], mats: ['deck', 'carbon', 'cable'], budget: 2200, thrifty: 1980,
    tip: "Gravity flips every second or so, two rocket haulers, and nothing above to hang from.",
    solution: as(rib(flat(0, 14), -2.5, 'carbon', 'carbon', -3),
      'dddddddCCCCCCCCCCCC..CCCCCCCC') },

  { id: 'p10', age: 'space', name: "Docking bay", gap: 18, water: -7, piers: [{ x: 6, w: 1.6, top: -2 }], anchors: [[0, 0], [18, 0], [0, -2], [5.5, -2], [6.5, -2], [6, 6]], latch: [18, 0], lift: { zone: [14.5, -7, 17.8, 5] }, boulders: [{ t: 14.5, x: 3 }, { t: 17, x: 13 }], flip: { first: 14, every: 1.8 }, vehicles: ['hauler', 'rover', 'hauler'], mats: ['deck', 'carbon', 'winch', 'cable'], budget: 2890, thrifty: 2610,
    tip: "One arm off a rock. It has to be light for the winch, stiff for the flips and tough enough for meteors.",
    solution: as([...truss(0, 6, -2, 'carbon', 'carbon'), B('carbon', 0, -2, 1, -2), B('carbon', 5, -2, 5.5, -2), ...hang('carbon', [6, 0], [5.5, -2], [6.5, -2]), ...truss(6, 18, -2, 'carbon', 'carbon'), B('winch', 6, 6, 10, 0)],
      'ddd.CCCC.CCCCCCddddddCCCCCCCCCCCCCCCCCw') },

  { id: 'p11', age: 'space', name: "Meteor storm", gap: 14, water: -7, anchors: [[0, 0], [14, 0], [0, -2], [14, -2]], flip: { first: 3.4, every: 2 }, boulders: [2.6, 3.8, 5, 6.2, 7.4, 8.6, 9.8, 11].map((t, i) => ({ t, x: [11, 7, 12, 9, 4, 12, 3, 5][i] })), vehicles: ['rover', 'hauler', 'rover'], mats: ['deck', 'carbon', 'cable'], budget: 1970, thrifty: 1780,
    tip: "Eight meteors, and no towers to hang from. Leave spare strength everywhere.",
    solution: as(rib(flat(0, 14), -2, 'carbon', 'carbon', -2),
      'dddddddCCCCC.CCCCCCC.CCCCCCCC') },

  { id: 'p12', age: 'space', name: "The edge of the map", gap: 34, water: -9, piers: [{ x: 11, w: 1.8, top: -3 }, { x: 23, w: 1.8, top: -3 }], noBuild: [[14, -9, 20, -0.5]], ship: { x: 17, mast: 7.9 }, anchors: [[0, 0], [34, 0], [0, -2], [34, -2], [10.5, -3], [11.5, -3], [22.5, -3], [23.5, -3], [-1, 7], [35, 7]], flip: { first: 3, every: 1.7 }, boulders: [{ t: 4, x: 5 }, { t: 6, x: 17 }, { t: 8, x: 29 }, { t: 10, x: 8 }, { t: 12, x: 25 }], vehicles: ['hauler', 'rover', 'hauler', 'rover'], mats: ['deck', 'carbon', 'cable'], budget: 6200, thrifty: 5590,
    tip: "Everything the Space Age has, all at once. Nobody has built further than this.",
    solution: as([...truss(0, 10, -2, 'carbon', 'carbon'), B('carbon', 0, -2, 1, -2), ...run('carbon', [9, -2], [10.5, -3], [10, 0]), ...run('deck', [10, 0], [11, 0], [12, 0]), ...run('carbon', [10, 0], [11, 3], [11, 0], [11.5, -3], [12, 0]), B('carbon', 11, 0, 10.5, -3), B('carbon', 11, 3, 12, 0), B('carbon', 11, 3, 13, 3), ...truss(12, 22, 3, 'carbon', 'carbon'), B('carbon', 21, 3, 23, 3), B('carbon', 22, 0, 23, 3), ...run('deck', [22, 0], [23, 0], [24, 0]), ...run('carbon', [24, 0], [23, 3], [23, 0], [22.5, -3], [22, 0]), B('carbon', 23, 0, 23.5, -3), ...run('carbon', [24, 0], [23.5, -3], [25, -2]), ...truss(24, 34, -2, 'carbon', 'carbon'), B('carbon', 33, -2, 34, -2), ...hang('cable', [-1, 7], [4, 0]), ...hang('cable', [35, 7], [30, 0])],
      'dddddCCCCCCCCCCCCCCCC.ddC.CCCCCdddddCCCCCCCC.CCCCC..ddCC.CCCCddddd.CCCCCCC.CCCCCCk.') },
].map(l => ({ ...l, side: true })));
