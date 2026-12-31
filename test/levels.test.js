// Every level must be winnable by its own worked solution, within budget, and must not be won by doing nothing.
import { LEVELS } from '../js/levels.js';
import { Sim, MATERIALS, longest, designCost, beamLength, groundProfile, groundY, blockers, crossbars, looseRoad, impact, whole, wiring, along } from '../js/physics.js';

function play(level, beams, limit = level.gap > 200 ? 600 : 90, splits) {
  const sim = new Sim(level, beams, splits);
  while (sim.state === 'run' && sim.t < limit) sim.step();
  return sim;
}
const cuts = (b, [x1, y1, x2, y2]) => {
  for (let i = 0; i <= 40; i++) {
    const x = b.x1 + (b.x2 - b.x1) * i / 40, y = b.y1 + (b.y2 - b.y1) * i / 40;
    if (x > x1 + 0.01 && x < x2 - 0.01 && y > y1 + 0.01 && y < y2 - 0.01) return true;
  }
  return false;
};
// npm test -- 1/4 runs only the first quarter of the levels, so that four can run side by side
const [part, parts] = (process.argv.find(a => /^\d+\/\d+$/.test(a)) || '1/1').split('/').map(Number);
let bad = 0;
for (const L of LEVELS.filter((_, i) => i % parts === part - 1)) {
  const why = [];
  const cost = designCost(L.solution), sim = play(L, L.solution), prof = groundProfile(L);
  const anchors = new Set(L.anchors.map(String));
  for (const b of L.solution) {
    if (!L.mats.includes(b.m)) why.push('uses ' + b.m);
    if (beamLength(b) > longest(L, b.m) + 1e-6) why.push(`${b.m} too long at ${b.x1},${b.y1}`);
    if ((L.noBuild || []).some(z => !(z[4] && MATERIALS[b.m].rope) && cuts(b, z))) why.push(`enters no-build zone at ${b.x1},${b.y1}`);
    for (let i = 0; i <= 24; i++) {                                   // the game refuses pieces that run into rock
      const t = i / 24, x = b.x1 + (b.x2 - b.x1) * t, y = b.y1 + (b.y2 - b.y1) * t;
      if (y < groundY(prof, x, y) - 0.12 && !((i === 0 || i === 24) && anchors.has(x + ',' + y)) && Math.min(...L.anchors.map(a => Math.hypot(a[0] - x, a[1] - y))) > 0.3) { why.push(`${b.m} runs into rock at ${x.toFixed(1)},${y.toFixed(1)}`); break; }
    }
    for (const [x, y] of [[b.x1, b.y1], [b.x2, b.y2]]) {
      const n = L.free ? 32 : 2; if ((x * n) % 1 || (y * n) % 1) why.push(`off grid ${x},${y}`);
      if (!anchors.has(x + ',' + y) && y < groundY(prof, x, y) - 0.05) why.push(`underground ${x},${y}`);
    }
  }
  for (const [m, n] of Object.entries(L.limit || {})) if (L.solution.filter(b => b.m === m).length > n) why.push('over the limit of ' + m);
  if (blockers(L, whole(L, L.solution)).length) why.push('crossbar too low');
  if (sim.state !== 'won') why.push(sim.state + ' ' + sim.reason);
  if (sim.broken) why.push(sim.broken + ' broke');
  // Positions are read once a frame, and on wide levels boulders fly fast. Boulders must hit where the target is drawn, on this bridge and on nothing
  for (const [on, beams] of [['', L.solution], [' on empty air', []]]) for (const b of L.boulders || []) {
    const at = L.gap > 200 ? Math.min(b.t, 6) : b.t, one = new Sim({ ...L, boulders: [{ ...b, t: at }], vehicles: [], ...(L.gap > 200 ? { quake: undefined, crumble: undefined } : {}) }, beams), aim = impact(L, b, beams); let hit = null;
    while (!hit && one.t < at + 1) { one.state = 'run'; one.step(); const q = one.balls[0]; if (q && (q.hit || one.t >= at)) hit = q; }
    if (!hit || Math.hypot(hit.x - aim.x, hit.y - aim.y) > (L.gap > 30 ? 0.5 : 0.35)) why.push(`boulder for ${b.x} lands ${hit ? hit.x.toFixed(1) + ',' + hit.y.toFixed(1) : 'nowhere'} not ${aim.x.toFixed(1)},${aim.y.toFixed(1)}${on}`);
  }
  if (cost > L.thrifty) why.push('misses the thrifty target');
  // Which end a piece was drawn from must not matter. The Void's maps take a minute each to play, so they are played once
  const back = L.gap > 200 ? sim : play(L, L.solution.map(b => ({ ...b, x1: b.x2, y1: b.y2, x2: b.x1, y2: b.y1 })));
  if (back.state !== 'won' || back.broken) why.push('fails when drawn right to left');
  if (play(L, []).state !== 'lost') why.push('no bridge still wins');
  if (play(L, L.solution.filter(b => MATERIALS[b.m].road)).state !== 'lost') why.push('bare road still wins');
  console.log(`${why.length ? 'FAIL' : 'ok  '} ${L.id} ${L.name.padEnd(20)} cost ${cost}/${L.thrifty}/${L.budget} peak ${(sim.peak * 100).toFixed(0)}% ${sim.t.toFixed(1)}s ${why.join('; ')}`);
  if (process.argv.includes('-v')) for (const b of [...sim.beams].sort((a, c) => c.stress - a.stress).slice(0, 4)) console.log('     ', b.m, b.a.x.toFixed(1), b.a.y.toFixed(1), b.b.x.toFixed(1), b.b.y.toFixed(1), (b.pull ? '+' : '-') + b.stress.toFixed(2));
  bad += why.length ? 1 : 0;
}
// A bridge that holds but whose crossbars are too low must stop the cart
{
  const L = LEVELS.find(l => l.id === 's3'), low = L.solution.map(b => ({ ...b, y1: b.y1 === 2 ? 1.5 : b.y1, y2: b.y2 === 2 ? 1.5 : b.y2 })), sim = play(L, low);
  const ok = sim.state === 'lost' && /crossbar/.test(sim.reason) && blockers(L, low).length === 4;
  console.log(`${ok ? 'ok  ' : 'FAIL'} low crossbars stop the cart: ${sim.state}, ${sim.reason}`); bad += ok ? 0 : 1;
}
// Without its crossbars the same bridge lets the cart through, but its joints there hold much less
if (part === 1) {
  const L = LEVELS.find(l => l.id === 's3'), low = L.solution.map(b => ({ ...b, y1: b.y1 === 2 ? 1.5 : b.y1, y2: b.y2 === 2 ? 1.5 : b.y2 })), bare = blockers(L, low).map(j => [j.x, j.y]);
  const run = (V, off) => { const sim = new Sim({ ...L, vehicles: V }, low, undefined, off); while (sim.state === 'run' && sim.t < 60) sim.step(); return sim; };
  const none = run([], bare), all = run([], []), sim = run(L.vehicles, bare), ok = !blockers(L, low, bare).length && !/crossbar/.test(sim.reason) && none.bars.length === all.bars.length - 4 && none.beams.some(b => b.weak < 1) && all.beams.every(b => b.weak === 1);
  console.log(`${ok ? 'ok  ' : 'FAIL'} a joint without its crossbar cannot be hit, but is weaker: ${sim.state} ${sim.reason}, peak ${(sim.peak * 100).toFixed(0)}%`); bad += ok ? 0 : 1;
}
// Bracing one side: it costs half, only helps on the side that gets hit, needs no crossbar, and one on each side equals a normal brace
if (part === 1) {
  const S = (m, side, ...p) => p.slice(1).map((q, i) => ({ m, x1: p[i][0], y1: p[i][1], x2: q[0], y2: q[1], ...(side ? { side } : {}) })), M = [1, 3, 5, 7, 9, 11], N = [2, 4, 6, 8, 10];
  const base = [...S('deck', 0, ...[0, 2, 4, 6, 8, 10, 12].map(x => [x, 0])), ...S('iron', 0, ...M.map(x => [x, -1.5])), ...M.flatMap(x => S('iron', 0, [x - 1, 0], [x, -1.5], [x + 1, 0]))], brace = side => [...N.flatMap(x => S('iron', side, [x - 1, -1.5], [x, -3], [x + 1, -1.5])), ...S('iron', side, ...N.map(x => [x, -3]))];
  const L = { id: 'test', age: 'iron', gap: 12, water: -6, anchors: [[0, 0], [12, 0]], vehicles: ['oxcart'], boulders: [5, 7, 3, 9, 5].map((x, i) => ({ t: 3 + 1.7 * i, x, side: 1, mass: 0.4 })) };
  const tilt = (...more) => { const sim = new Sim(L, [...base, ...more.flat()]); let most = 0; while (sim.state === 'run' && sim.t < 60) { sim.step(); for (const v of sim.vehicles) most = Math.max(most, Math.abs(v.tilt || 0)); } return sim.state === 'won' ? most : 9; };
  const none = tilt(), near = tilt(brace(1)), far = tilt(brace(-1)), both = tilt(brace(0)), halves = tilt(brace(1), brace(-1)), price = b => designCost([...base, ...b]) - designCost(base);
  const top = side => S('iron', side, [4, 0], [5, 2.5], [6, 0]), ball = { x: 5, side: 1 }, high = side => impact(L, ball, [...base, ...top(side)]).y > 1;
  const checks = { 'steadies its own side': near < none * 0.85 && far > near * 1.2, 'two halves are a whole': Math.abs(halves - both) < both * 0.2, 'half the price': Math.abs(price(brace(1)) * 2 - price(brace(0))) <= 1, 'no crossbar': crossbars(L, [...base, ...top(1)]).length === crossbars(L, base).length && crossbars(L, [...base, ...top(1), ...top(-1)]).length === crossbars(L, base).length + 1, 'boulders fly past the other side': high(1) && high(0) && !high(-1) };
  for (const [what, ok] of Object.entries(checks)) { console.log(`${ok ? 'ok  ' : 'FAIL'} bracing one side: ${what}`); bad += ok ? 0 : 1; } console.log(`      road tilts ${[none, near, far, both, halves].map(v => (v * 100).toFixed(1)).join(', ')} cm (no brace, hit side, other side, normal, two halves)`);
}
// The first piece to fail is remembered, with what did it, and later breaks do not replace it
if (part === 1) {
  const by = id => LEVELS.find(l => l.id === id), far = id => by(id).solution.map(b => b.m === 'deck' ? b : { ...b, side: -1 }), swap = (id, a, m) => by(id).solution.map(b => b.m === a ? { ...b, m } : b);
  for (const [what, level, beams, how] of [['bare road', by('s3'), by('s3').solution.filter(b => b.m === 'deck'), /loose/], ['weak strut', by('i4n'), far('i4n'), /pushed/], ['weak chain', by('i7n'), far('i7n'), /pulled/], ['short circuit', by('e1'), swap('e1', 'pole', 'steel'), /burned/], ['nothing broke', LEVELS[0], LEVELS[0].solution, null]]) {
    const sim = new Sim(level, beams); let seen = null, at = 0; while (sim.state === 'run' && sim.t < 60) { sim.step(); if (!seen && sim.broken) { seen = sim.first; at = sim.broken; } }
    const f = sim.first, ok = how ? !!f && f === seen && how.test(f.how) && beams.includes(f.plan) : !f && !sim.broken; console.log(`${ok ? 'ok  ' : 'FAIL'} what broke first, ${what}: ${f ? `${f.plan.m} at ${f.plan.x1},${f.plan.y1} ${f.how} after ${f.t.toFixed(1)} s, ${at} then, ${sim.broken} in all` : 'nothing'}`); bad += ok ? 0 : 1;
  }
}
// Road is not a rope: planks that hang on each other break at once, also with two cables, while every properly held bridge passes the check
{
  const L = LEVELS.find(l => l.id === 'o4'), line = (...p) => p.slice(1).map((q, i) => ({ m: 'deck', x1: p[i][0], y1: p[i][1], x2: q[0], y2: q[1] })), C = (m, x1, y1, x2, y2) => ({ m, x1, y1, x2, y2 });
  const sag = line([0, 0], [1.5, -0.5], [3, -1], [4.5, -1], [6, -1], [7, -1], [8.5, -0.5], [10, 0]), arch = sag.map(b => ({ ...b, y1: -2 * b.y1, y2: -2 * b.y2 }));
  for (const [what, beams] of [['sagging road', sag], ['arched road', arch], ['road on two cables', [...sag, C('cable', 10, 0, 7, -1), C('cable', 0, 0, 3, -1)]]]) {
    const sim = play(L, beams), ok = sim.state === 'lost' && /nothing holding it up/.test(sim.reason) && sim.t < 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what} breaks at once: ${sim.t.toFixed(1)}s ${sim.reason}`); bad += ok ? 0 : 1;
  }
  const flat = line([0, 0], [2, 0], [4, 0]), T = { ...L, anchors: [[0, 0], [0, -2], [0, 5]] }, loose = (...more) => looseRoad(T, [...flat, ...more]).length;
  const checks = { 'two loose joints': loose() === 2, 'a rope from above holds': loose(C('cable', 0, 5, 2, 0)) === 1, 'a rope from below does not': loose(C('cable', 0, -2, 2, 0)) === 2, 'a strut from below holds': loose(C('steel', 0, -2, 2, 0)) === 1,
    'a loose stick does not': loose(C('steel', 2, 0, 3, -1)) === 2, 'a truss under the road holds': loose(C('steel', 2, 0, 3, -1), C('steel', 3, -1, 4, 0)) === 0, 'every solution is held': LEVELS.every(l => !looseRoad(l, whole(l, l.solution)).length) };
  for (const [what, ok] of Object.entries(checks)) { console.log(`${ok ? 'ok  ' : 'FAIL'} road support: ${what}`); bad += ok ? 0 : 1; }
}
// A failed bridge blows up: every piece is gone, and what follows runs on without errors, also halfway through what its age does
for (const [id, t] of [['s5n', 4], ['m1', 5], ['m4n', 6], ['e1', 4], ['f1', 4]]) {
  const L = LEVELS.find(l => l.id === id), sim = new Sim(L, L.solution); while (sim.t < t && sim.state === 'run') sim.step();
  sim.lose('test'); sim.explode(); for (let i = 0; i < 180; i++) sim.step();
  const ok = sim.state === 'lost' && !sim.beams.length && sim.vehicles.every(v => v.nodes.every(n => Number.isFinite(n.x + n.y) && Math.abs(n.y) < 200));
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${id} explodes`); bad += ok ? 0 : 1;
}
// Steel from a live anchor to an ordinary one must burn through; the same bridge with wood in between holds
{
  const L = LEVELS.find(l => l.id === 'e1'), all = L.solution.map(b => (b.m === 'pole' ? { ...b, m: 'steel' } : b)), sim = play(L, all), ok = sim.state === 'lost' && /short circuit/.test(sim.reason) && wiring(L, all).short.length > 0 && !wiring(L, L.solution).short.length;
  console.log(`${ok ? 'ok  ' : 'FAIL'} a short circuit burns the bridge: ${sim.reason}`); bad += ok ? 0 : 1;
}
// A portal hands a whole coupled train over without a jolt: same speed, and no part of it stretched
{
  const L = LEVELS.find(l => l.id === 'f5'), sim = new Sim(L, L.solution), last = new Map(); let jolt = 0, stretch = 0, both = 0;
  while (sim.state === 'run' && sim.t < 60) { sim.step(); for (const v of sim.vehicles) { const n = v.nodes[0]; if (last.has(v)) jolt = Math.max(jolt, Math.abs(n.vx - last.get(v))); last.set(v, n.vx); both += v.gate ? 1 : 0; for (const l of v.links) stretch = Math.max(stretch, Math.abs(Math.hypot(along(l.a) - along(l.b), l.a.y - l.a.oy - l.b.y + l.b.oy) - l.L)); } }
  const ok = sim.state === 'won' && both > 60 && jolt < 1 && stretch < 0.02 && sim.vehicles.every(v => v.off[1] === 4);
  console.log(`${ok ? 'ok  ' : 'FAIL'} a train goes through a portal in one piece: speed changes by ${jolt.toFixed(2)} at most, ${stretch.toFixed(4)} m of stretch`); bad += ok ? 0 : 1;
}
// Leaves that lean into the blue zone but stay clear of the ship itself are fine; ones that reach its mast or yard are not
if (part === 1) {
  const L = LEVELS.find(l => l.id === 't6'), leaf = tip => [0, 1].flatMap(f => { const X = x => f ? 14 - x : x, S = (m, ...p) => p.slice(1).map((q, i) => ({ m, x1: X(p[i][0]), y1: p[i][1], x2: X(q[0]), y2: q[1] }));
    return [...S('deck', [0, 0], [2, 0], [4, 0], [6, 0], [7, 0]), ...S('steel', [1, -1.5], [3, -1.5], [5, -1.5], tip, [7, 0]), ...S('iron', [0, 0], [1, -1.5], [2, 0], [3, -1.5], [4, 0], [5, -1.5], [6, 0], tip), ...S('winch', [-1, 6], [4, 0]), ...S('chain', [-1, 6], [6, 0])]; });
  for (const [what, tip, want] of [['a leaf beside the ship is no hit', [6.5, -2.5], 'won'], ['a leaf in the way of the ship is', [6.5, -4], 'lost']]) {
    const sim = new Sim(L, leaf(tip)); let inZone = false; const [x1, , x2, y2] = L.lift.zone;
    while (sim.state === 'run' && sim.t < 60) { sim.step(); if (sim.t > 5.9 && sim.t < 7.5) inZone ||= sim.nodes.some(n => n.x > x1 + 0.05 && n.x < x2 - 0.05 && n.y > 0 && n.y < y2 - 0.05); }
    const ok = sim.state === want && inZone && (want === 'won' || /ship hit/.test(sim.reason));
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${sim.state} ${sim.reason}${inZone ? '' : ' (never leaned into the zone)'}`); bad += ok ? 0 : 1;
  }
}
// A flood takes what is below its line, not before the wave gets there, and leaves everything above it alone
if (part === 1) for (const O of LEVELS.filter(l => l.flood)) {
  const y = O.water + O.flood.rise, L = O.anchors.some(a => a[1] < y - 0.2) ? O : { ...O, anchors: [...O.anchors, [O.gap / 2, y - 1], [O.gap / 2 + 1, y - 1]] };      // a place for the low piece
  const [ax, ay] = L.anchors.filter(a => a[1] < y - 0.2)[0] || [0, 0], near = L.anchors.find(a => a[1] === ay && a[0] > ax && a[0] - ax <= 1), low = near ? { m: 'timber', x1: ax, y1: ay, x2: near[0], y2: ay } : { m: 'timber', x1: ax, y1: ay, x2: ax + (ax < L.gap / 2 ? 1 : -1) * 0.5, y2: Math.min(ay, y) - 0.5 };
  const sim = new Sim({ ...L, vehicles: [] }, [...L.solution, low]); let at = null, high = -99;
  while (sim.t < L.flood.t + 10) { sim.state = 'run'; sim.step(); if (sim.swept && at === null) at = sim.t; for (let x = 0; x <= L.gap; x += 0.5) high = Math.max(high, sim.waterAt(x)); }
  const ok = at !== null && at >= L.flood.t && at < L.flood.t + 0.8 && sim.swept === 1 && !sim.broken && high <= y + 1e-9 && sim.waterAt(L.gap / 2) === y;
  console.log(`${ok ? 'ok  ' : 'FAIL'} the flood in ${L.id} takes only the low piece, ${at === null ? 'never' : (at - L.flood.t).toFixed(2) + ' s after it arrives'}${sim.broken ? ', ' + sim.broken + ' broke' : ''}, swept ${sim.swept}`); bad += ok ? 0 : 1;
}
// Fragile cargo: a sound bridge passes even when it gives a little, one that sags without breaking does not
if (part === 1) {
  const under = (W, h, chord, web, tied) => { const M = Array.from({ length: W / 2 }, (_, i) => i * 2 + 1), S = (m, ...p) => p.slice(1).map((q, i) => ({ m, x1: p[i][0], y1: p[i][1], x2: q[0], y2: q[1] }));
    return [...S('deck', ...M.map(x => [x - 1, 0]), [W, 0]), ...S(chord, ...(tied ? [[0, -h]] : []), ...M.map(x => [x, -h]), ...(tied ? [[W, -h]] : [])), ...M.flatMap(x => S(web, [x - 1, 0], [x, -h], [x + 1, 0]))]; };
  const chains = [-1, 17].flatMap(x => [[4, 12], [6, 10]].map(p => ({ m: 'chain', x1: x, y1: 6, x2: p[x < 0 ? 0 : 1], y2: 0 }))), oil = LEVELS.find(l => l.id === 'b5n'), china = LEVELS.find(l => l.id === 'm3n');
  for (const [what, L, beams, want] of [
    ['oil survives a bronze truss that gives 5 cm', oil, under(12, 2, 'bronze', 'bronze'), /^won/],
    ['oil spills on a timber truss that gives way', oil, under(12, 1.5, 'timber', 'timber'), /cargo broke/],
    ['china survives a timber truss on two chains', china, [...under(16, 2, 'timber', 'timber'), chains[0], chains[2]], /^won/],
    ['china cracks on a sagging truss with no chains', china, under(16, 2, 'iron', 'iron'), /cargo broke/],
  ]) { const sim = play(L, beams), got = `${sim.state} ${sim.reason}`, ok = want.test(got); console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${got}, moved ${(sim.shift * 100).toFixed(1)} cm`); bad += ok ? 0 : 1; }
}
// Each gimmick has to matter: these bridges are fine without it, or fail because of it
const by = id => LEVELS.find(l => l.id === id), swap = (L, a, b) => L.solution.map(o => (o.m === a ? { ...o, m: b } : o));
for (const [what, L, beams, want, splits] of [
  ...(part > 1 ? [] : [1]).flatMap(() => [
  ['timber survives with no catapult', { ...by('i1'), boulders: [] }, swap(by('i1'), 'iron', 'timber'), /^won/],
  ['a boulder smashes timber', by('i1'), swap(by('i1'), 'iron', 'timber'), /^lost/],
  ['a drawbridge needs its winch', by('m1'), by('m1').solution.filter(b => b.m !== 'winch'), /drawbridge did not close|ship hit/],
  ['a fixed bridge is hit by the ship', { ...by('m1'), latch: null }, by('m1').solution.filter(b => b.m !== 'winch'), /ship hit/],
  ['a drawbridge with no split cannot open', by('m2'), by('m2').solution, /^lost/, []],
  ['pieces all on one side of a split do not part', by('m2'), by('m2').solution, /^lost/, [[7, 0, Object.fromEntries(by('m2').solution.flatMap(b => [[b.x1 + ',' + b.y1, 1], [b.x2 + ',' + b.y2, 1]]))]]],
  ['splitting both ends of a road drops it', by('m2'), by('m2').solution, /^lost/, [[7, 0], [0, 0]]],
  ['the engine shakes timber apart', by('t1'), swap(by('t1'), 'iron', 'timber'), /^lost/],
  ])
]) {
  const sim = play(L, beams, 60, splits), got = `${sim.state} ${sim.reason}`, ok = want.test(got);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${got}`); bad += ok ? 0 : 1;
}
process.exit(bad ? 1 : 0);
