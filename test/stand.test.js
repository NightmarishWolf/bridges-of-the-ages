// No building or tree hangs in the air: one level of every age, and every side road and stretch of the world map.
import { View } from '../js/scene.js';
import { WorldMap } from '../js/map.js';
import { LEVELS } from '../js/levels.js';
import { Kit, props } from '../js/models.js';
import { Ground } from '../js/stand.js';
import * as THREE from '../vendor/three.module.min.js';
const ink = { createLinearGradient: () => ({ addColorStop() {} }), fillRect() {} }; globalThis.document = { createElement: () => ({ getContext: () => ink }) };
// Every piece of scenery and where it ended up. Pieces are made round their own middle and then put in place
let log = [], deep = 0;
for (const [name, make] of Object.entries(props)) props[name] = function (k, ...a) { const from = k.pos.length; deep++; make.call(props, k, ...a); if (!--deep) log.push({ name, k, pos: k.pos.slice(from), loose: a[0] === 0 && a[2] === 0 }); };
const put = Kit.prototype.put; Kit.prototype.put = function (o, ...a) { const from = this.pos.length; put.call(this, o, ...a); const r = log.find(r => r.k === o); if (r) { r.pos = this.pos.slice(from); r.loose = false; } return this; };
const key = (p, i) => p.slice(i, i + 9).map(v => Math.round(v * 100)).join();
function floating(group, tall, ground) {
  const all = [], p = new THREE.Vector3(); group.updateMatrixWorld(true); const home = group.matrixWorld.clone().invert(); group.traverse(o => { if (!o.isMesh) return; const a = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry).attributes.position; for (let i = 0; i < a.count - a.count % 3; i++) { p.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld).applyMatrix4(home); all.push(p.x, p.y, p.z); } });
  const list = log.filter(r => r.name !== 'isle' && !r.loose), own = new Set(list.flatMap(r => Array.from({ length: r.pos.length / 9 }, (_, i) => key(r.pos, i * 9)))), rest = []; for (let i = 0; i < all.length; i += 9) if (!own.has(key(all, i))) rest.push(...all.slice(i, i + 9));
  const base = new Ground(rest), land = ground || base, bad = []; for (const { name, pos } of list) {
    let low = Infinity, gap = 0; for (let i = 1; i < pos.length; i += 3) low = Math.min(low, pos[i]);
    for (let i = 0; i < pos.length; i += 3) if (pos[i + 1] < low + 0.1) { const y = land.at(pos[i], pos[i + 2], tall ? pos[i + 1] + 2.5 : Infinity) ?? null; if (y !== null) gap = Math.max(gap, pos[i + 1] - Math.max(y, base.at(pos[i], pos[i + 2], pos[i + 1] + 2.5) ?? y)); }      // where there is no land at all, the next stretch of the map carries it
    if (gap > 0.35) bad.push(`${name} at ${pos.slice(0, 3).map(v => v.toFixed(1))} hangs ${gap.toFixed(1)} m`);
  } return bad;
}
const view = () => { const v = Object.create(View.prototype), G = () => new THREE.Group(); return Object.assign(v, { r: { domElement: { clientWidth: 1280, clientHeight: 720 } }, scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(), now: {}, goal: {}, world: G(), bridge: G(), marks: G(), fx: G(), hemi: new THREE.HemisphereLight(), sun: new THREE.DirectionalLight(), pieces: new Map(), bars: new Map(), t: 0, bits: [], inset: { left: 0, right: 0, top: 0, bottom: 0 } }); };
let fails = 0, seen = 0; const report = (what, bad) => { seen += log.length; log = []; if (bad.length) { fails++; console.log(`FAIL ${what}: ${bad.slice(0, 3).join('; ')}`); } };
for (const age of new Set(LEVELS.map(l => l.age))) { const l = LEVELS.filter(l => l.age === age).at(-1), v = view(); log = []; v.setLevel(l); report(l.id, floating(v.world, age === 'void')); }
const map = new WorldMap(view(), LEVELS); for (const s of map.spots) map.land(s, true); log = [];
for (const s of map.spots) { const g = map.build(s); report('the map at ' + s.level.id, floating(g, false, { at: (x, z) => { const y = [s.i - 1, s.i, s.i + 1].flatMap(i => { const n = map.spots[i], y = n && map.turfs.get(i).at(x + s.x - n.x, z); return y === null || y === undefined ? [] : [y + n.y - s.y]; }); const tops = (s.level.piers || []).filter(p => p.land && z > -6 && Math.abs(x - p.x) <= p.w / 2 + 0.1).map(p => p.top); return y.length || tops.length ? Math.max(...y, ...tops) : null; } })); }
if (!fails) console.log(`ok   ${seen} buildings, trees and rocks stand on the ground`);
process.exit(fails ? 1 : 0);
