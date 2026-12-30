// Every level must be winnable by its own worked solution, within budget, and must not be won by doing nothing.
import { LEVELS } from '../js/levels.js';
import { Sim, MATERIALS, designCost, beamLength, groundProfile, groundY, blockers, impact } from '../js/physics.js';

function play(level, beams, limit = 60, splits) {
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
    if (beamLength(b) > MATERIALS[b.m].max + 1e-6) why.push(`${b.m} too long at ${b.x1},${b.y1}`);
    if ((L.noBuild || []).some(z => cuts(b, z))) why.push(`enters no-build zone at ${b.x1},${b.y1}`);
    for (const [x, y] of [[b.x1, b.y1], [b.x2, b.y2]]) {
      if ((x * 2) % 1 || (y * 2) % 1) why.push(`off grid ${x},${y}`);
      if (!anchors.has(x + ',' + y) && y < groundY(prof, x) - 0.05) why.push(`underground ${x},${y}`);
    }
  }
  if (blockers(L, L.solution).length) why.push('crossbar too low');
  if (sim.state !== 'won') why.push(sim.state + ' ' + sim.reason);
  if (sim.broken) why.push(sim.broken + ' broke');
  // Positions are read once a frame, and on wide levels boulders fly fast. Boulders must hit where the target is drawn, on this bridge and on nothing
  for (const [on, beams] of [['', L.solution], [' on empty air', []]]) for (const b of L.boulders || []) {
    const one = new Sim({ ...L, boulders: [b], vehicles: [] }, beams), aim = impact(L, b, beams); let hit = null;
    while (!hit && one.t < b.t + 1) { one.state = 'run'; one.step(); const q = one.balls[0]; if (q && (q.hit || one.t >= b.t)) hit = q; }
    if (!hit || Math.hypot(hit.x - aim.x, hit.y - aim.y) > (L.gap > 30 ? 0.5 : 0.35)) why.push(`boulder for ${b.x} lands ${hit ? hit.x.toFixed(1) + ',' + hit.y.toFixed(1) : 'nowhere'} not ${aim.x.toFixed(1)},${aim.y.toFixed(1)}${on}`);
  }
  if (cost > L.thrifty) why.push('misses the thrifty target');
  // Which end a piece was drawn from must not matter
  const back = play(L, L.solution.map(b => ({ ...b, x1: b.x2, y1: b.y2, x2: b.x1, y2: b.y1 })));
  if (back.state !== 'won' || back.broken) why.push('fails when drawn right to left');
  if (play(L, []).state !== 'lost') why.push('no bridge still wins');
  if (play(L, L.solution.filter(b => b.m === 'deck')).state !== 'lost') why.push('bare road still wins');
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
