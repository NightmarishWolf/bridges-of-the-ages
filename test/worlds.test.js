// The 3D test of Bridges: Worlds: the example bridge holds, and bridges that should fail do.
import assert from 'node:assert';
import { Sim } from '../worlds/physics3.js';
import { LEVEL } from '../worlds/level.js';
import { Design, example } from '../worlds/design.js';
const play = d => { const s = new Sim(LEVEL, d.plain()); while (s.state === 'run' && s.t < 60) s.step(); return s; };
const say = (n, s) => console.log(n.padEnd(22), s.state, s.t.toFixed(1) + ' s', 'peak ' + (s.peak * 100).toFixed(0) + '%', s.why || '', s.first ? s.first.name + ' ' + s.first.how : '');
const good = example(LEVEL), won = play(good); say('example ' + good.cost, won); assert.equal(won.state, 'won'); assert.equal(won.first, null);
const empty = play(new Design(LEVEL)); say('no bridge', empty); assert.equal(empty.state, 'lost');
const bare = new Design(LEVEL, good.save()); for (const b of [...bare.beams]) bare.remove('beam', b.id); const fell = play(bare); say('road only', fell); assert.equal(fell.state, 'lost'); assert.equal(fell.first.how, 'nothing holds it up');
// Pieces on one side only: the bridge twists and strains far more, which the flat engine cannot work out
const half = new Design(LEVEL, good.save()); for (const b of [...half.beams]) if ([b.a, b.b].some(i => half.rows.some(r => r.r === i && !r.fixed))) half.remove('beam', b.id); const tip = play(half); say('held on one side', tip); assert.ok(tip.peak > won.peak * 1.2);
// Saving and loading gives the same bridge, and the same bridge always gives the same result
const again = play(new Design(LEVEL, JSON.parse(JSON.stringify(good.save())))); assert.equal(again.t, won.t); assert.equal(again.peak, won.peak);
// A bridge saved on the older, narrower road opens at today's width and still holds
const old = JSON.parse(JSON.stringify(good.save())); old.wide = 1.25; for (const r of old.rows) { const [a, b] = [r.l, r.r].map(i => old.joints.find(j => j.id === i)); for (const q of ['x', 'z']) { const m = (a[q] + b[q]) / 2; a[q] = m + (a[q] - m) * 0.78; b[q] = m + (b[q] - m) * 0.78; } } const grown = new Design(LEVEL, old), w = grown.row(grown.rows[2].id), [wl, wr] = [w.l, w.r].map(i => grown.joints.get(i)); assert.ok(Math.abs(Math.hypot(wl.x - wr.x, wl.z - wr.z) - 3.2) < 0.01); assert.equal(play(grown).state, 'won');
// Mirrored pieces land on the far side of the road, also in the curve
const d = new Design(LEVEL); const r = d.addRoad(d.planRoad('R0', { x: 2, y: 0, z: 0.6 })), j = d.joints.get(d.row(r).l); assert.equal(d.addBeam('wood', j, { x: j.x, y: -1, z: j.z }, true), 2); const c = d.centre(r), low = [...d.joints.values()].filter(k => !k.fixed && k.y === -1); assert.equal(low.length, 2); assert.ok(Math.abs((low[0].x + low[1].x) / 2 - c.x) < 0.01 && Math.abs((low[0].z + low[1].z) / 2 - c.z) < 0.01);
console.log('worlds ok');
