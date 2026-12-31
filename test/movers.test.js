// Elevators and jumpers that players build themselves
import { LEVELS } from '../js/levels.js';
import { Sim, blockers } from '../js/physics.js';
import { machines } from '../js/movers.js';
let bad = 0; const ok = (what, v, more = '') => { console.log((v ? 'ok   ' : 'FAIL ') + what + ' ' + more); bad += v ? 0 : 1; };
const B = (m, x1, y1, x2, y2) => ({ m, x1, y1, x2, y2 }), run = (m, ...p) => p.slice(1).map((q, i) => B(m, ...p[i], ...q)), by = id => LEVELS.find(l => l.id === id);
const play = (L, beams, watch = () => {}) => { const s = new Sim(L, beams); while (s.state === 'run' && s.t < 80) { s.step(); watch(s); } return s; };
const store = by('e2n'), jump = by('e4n'), fixed = store.solution.filter(b => b.m !== 'piston');
{ const { lifts } = machines(store, store.solution); ok('a platform on pistons is an elevator, and rises by their length', lifts.length === 1 && lifts[0].move[0] === 0 && lifts[0].move[1] === 4); }
ok('joined to the road it is not', !machines(store, [...store.solution, B('deck', 4.5, 0, 5, 0)]).lifts.length);
{ let most = 0; const s = play(store, store.solution, s => { most = Math.max(most, s.vehicles.filter(v => v.nodes[0].x > 5 && v.nodes[v.axles - 1].x < 9).length); }); ok('one vehicle rides at a time', s.state === 'won' && most === 1, s.reason); }
{ const L = { ...store, vehicles: ['flivver', 'van'], anchors: [...store.anchors, [5, 8], [9, 8]] }, s = play(L, [...fixed, B('winch', 5, 8, 5, 0), B('winch', 9, 8, 9, 0), ...run('steel', [5, 0], [6, -1], [7, 0], [8, -1], [9, 0]), B('steel', 6, -1, 8, -1)]); ok('winches hoist a platform too', s.state === 'won', s.reason); }
{ const s = play({ ...store, anchors: [...store.anchors, [5, -3], [7, -3], [9, -3]] }, [...fixed, ...[5, 7, 9].map(x => B('piston', x, -3, x, 0))]); ok('one that stops too low is no use', s.state === 'lost', s.reason); }
{ const high = (type, beams) => { let y = 0; play({ ...jump, vehicles: [type] }, beams, s => { y = Math.max(y, s.vehicles[0].nodes[0].y); }); return y; };
  const car = high('flivver', jump.solution), van = high('van', jump.solution), extra = high('flivver', [...jump.solution, B('spring', 5.5, -2, 6, 0), B('spring', 6.5, -2, 6, 0)]);
  ok('light traffic flies higher, and more springs help', car > van + 0.5 && extra > car + 0.3, [car, van, extra].map(v => v.toFixed(1)).join(', ') + ' m');
  const none = play(jump, jump.solution.filter(b => b.m !== 'spring')); ok('without springs nobody gets across', none.state === 'lost', none.reason); }
ok('nothing may stick into the shaft', !blockers(store, store.solution).length && blockers(store, [...store.solution, ...run('steel', [14, 2], [11, 2.5], [8, 3.5], [11, 3])]).some(j => j.x === 8));
process.exit(bad ? 1 : 0);
