// The 3D test of Bridges: Worlds: the example bridge holds, and bridges that should fail do.
import assert from 'node:assert';
import { Sim } from '../worlds/physics3.js';
import { BEND as LEVEL, SKY1 } from '../worlds/level.js';
import { Design, example } from '../worlds/design.js';
const play = d => { const s = new Sim(LEVEL, d.plain()); while (s.state === 'run' && s.t < 90) s.step(); return s; }, fly = d => { const s = new Sim(SKY1, d.plain()); while (s.state === 'run' && s.t < 90) s.step(); return s; };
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
const map = example(SKY1), up = fly(map); say('first flight ' + map.cost, up);
assert.equal(up.state, 'won'); assert.equal(up.first, null); assert.ok(map.cost <= SKY1.budget);
// Stiff wood tied to the drifting rock snaps, and a balloon only goes above its joint
const stiff = new Design(SKY1, map.save()), low2 = [...stiff.joints.values()].filter(j => !j.fixed).sort((a, b) => Math.hypot(a.x - 24.9, a.y + 1.2, a.z + 12) - Math.hypot(b.x - 24.9, b.y + 1.2, b.z + 12))[0]; for (const i of ['b1', 'b2', 'b3', 'b4']) stiff.addBeam('wood', stiff.joints.get(i), low2, false); const torn = fly(stiff); say('tied to the drift', torn); assert.ok(torn.first);
const e = map.joints.get(map.row(map.rows[6].id).l); assert.equal(map.planBeam('balloon', e, { x: e.x, y: e.y - 2, z: e.z }, false).length, 0); assert.equal(map.planBeam('balloon', e, { x: e.x + 0.3, y: e.y + 2, z: e.z }, false).length, 1);
// A vehicle that falls against a rock drops past it instead of being thrown away
const naked = new Design(SKY1, map.save()); naked.beams.length = 0; const drop = fly(naked); say('bare road', drop); assert.equal(drop.state, 'lost'); assert.ok(Math.abs(drop.cars[0].nodes[0].z) < 15, 'thrown away');
console.log('worlds ok');
