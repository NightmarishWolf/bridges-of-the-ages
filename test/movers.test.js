// Elevators and jumpers that players build themselves
import { LEVELS } from '../js/levels.js';
import { Sim, blockers, outdated } from '../js/physics.js';
import { machines } from '../js/movers.js';
import { pinHeight, small } from '../js/map.js';
let bad = 0; const ok = (what, v, more = '') => { console.log((v ? 'ok   ' : 'FAIL ') + what + ' ' + more); bad += v ? 0 : 1; };
const B = (m, x1, y1, x2, y2) => ({ m, x1, y1, x2, y2 }), run = (m, ...p) => p.slice(1).map((q, i) => B(m, ...p[i], ...q)), by = id => LEVELS.find(l => l.id === id);
const play = (L, beams, watch = () => {}) => { const s = new Sim(L, beams); while (s.state === 'run' && s.t < 80) { s.step(); watch(s); } return s; };
const store = by('e2n'), jump = by('e4n'), fixed = store.solution.filter(b => b.m !== 'piston');
{ const { lifts } = machines(store, store.solution); ok('a platform on pistons is an elevator, and rises by their length', lifts.length === 1 && lifts[0].move[0] === 0 && lifts[0].move[1] === 11); }
ok('joined to the road it is not', !machines(store, [...store.solution, B('deck', 2.5, 0, 3, 0)]).lifts.length);
{ let most = 0; const s = play(store, store.solution, s => { most = Math.max(most, s.vehicles.filter(v => v.nodes[0].x > 3 && v.nodes[v.axles - 1].x < 7).length); }); ok('one vehicle rides at a time', s.state === 'won' && most === 1, s.reason); }
{ const L = { ...store, vehicles: ['flivver', 'van'], reach: { winch: 22 }, anchors: [...store.anchors, [3, 22], [7, 22]] }, s = play(L, [...fixed, B('winch', 3, 22, 3, 0), B('winch', 7, 22, 7, 0), ...run('steel', [3, 0], [4, -1], [5, 0], [6, -1], [7, 0]), B('steel', 4, -1, 6, -1)]); ok('winches hoist a platform too', s.state === 'won', s.reason); }
{ const s = play({ ...store, anchors: [...store.anchors, [3, -9], [5, -9], [7, -9]] }, [...fixed, ...[3, 5, 7].map(x => B('piston', x, -9, x, 0))]); ok('one that stops too low is no use', s.state === 'lost', s.reason); }
{ const high = (type, beams) => { let y = 0; play({ ...jump, vehicles: [type] }, beams, s => { y = Math.max(y, s.vehicles[0].nodes[0].y); }); return y; };
  const car = high('flivver', jump.solution), van = high('van', jump.solution), extra = high('flivver', [...jump.solution, B('spring', 5.5, -2, 6, 0), B('spring', 6.5, -2, 6, 0)]);
  ok('light traffic flies higher, and more springs help', car > van + 0.5 && extra > car + 0.3, [car, van, extra].map(v => v.toFixed(1)).join(', ') + ' m');
  const none = play(jump, jump.solution.filter(b => b.m !== 'spring')); ok('without springs nobody gets across', none.state === 'lost', none.reason); }
ok('nothing may stick into the shaft', !blockers(store, store.solution).length && blockers(store, [...store.solution, ...run('steel', [9, 9], [7.5, 8], [5, 7], [7.5, 7.5])]).some(j => j.x === 5));
// Neither level can be crossed without a machine, not even on road that is held up perfectly everywhere
const ideal = (L, ...paths) => { const pts = paths.map(([a, ...rest]) => rest.reduce((o, b) => { const p = o.at(-1), n = Math.ceil(Math.hypot(b[0] - p[0], b[1] - p[1]) / 1.9); for (let k = 1; k <= n; k++) o.push([p[0] + (b[0] - p[0]) * k / n, p[1] + (b[1] - p[1]) * k / n]); return o; }, [a])); return play({ ...L, anchors: [...L.anchors, ...pts.flat()] }, pts.flatMap(p => run('deck', ...p))).state; };
ok('no ramp climbs to the department store or uptown', ideal(store, [[0, 0], [9, 11]]) === 'lost' && ideal(by('e7n'), [[0, 0], [8, 10]], [[13, 10], [18, 10]], [[24, 9], [32, 9], [47, 7]]) === 'lost');
ok('no ramp jumps the spring sale', [0, -3].every(y => ideal(jump, [[0, 0], [6, 0], [8, 0.5]], [[13.5, y], [18, y], [26, 0]]) === 'lost'));
// The map: buttons stay near the road, and bridges from before a level was changed are put away
ok('map buttons stay close to their road', LEVELS.filter(l => !l.side).map(small).every(l => pinHeight(l) - (l.yR || 0) / 2 < 10));
{ const l = by('e7n'), junk = [...l.solution, B('deck', 30, 1, 32, 1)]; ok('an old bridge with loose ends is put away, a new one is not', outdated(l, junk, 1) && !outdated(l, junk, l.changed + 1) && !outdated(l, l.solution, 1)); }
process.exit(bad ? 1 : 0);
