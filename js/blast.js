// The end of a failed bridge: every joint goes off, and the pieces fly in all directions. Only for show, so none of it touches the physics test.
import * as THREE from '../vendor/three.module.min.js';
import { MATERIALS, isRoad, groundProfile, groundY } from './physics.js';

const rand = (a, b) => a + Math.random() * (b - a), RIPPLE = 0.4, MANY = 140;      // seconds until the last joint goes off; above this many pieces they stay in one part each
const FIRE = [0xffffff, 0xffe27a, 0xffb02e, 0xff7a1c, 0x5a5148].map(c => new THREE.Color(c));

// Cuts a mesh into parts, by the group each triangle's middle belongs to, with every part centred on itself. Returns [geometry, centre]
function parts(geo, group) {
  const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, sets = new Map();
  for (let i = 0; i < P.count; i += 3) { const k = group((P.getX(i) + P.getX(i + 1) + P.getX(i + 2)) / 3, (P.getZ(i) + P.getZ(i + 1) + P.getZ(i + 2)) / 3); if (!sets.has(k)) sets.set(k, []); sets.get(k).push(i, i + 1, i + 2); }
  const out = [...sets.values()].map(list => {
    const o = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(g.attributes)) { const n = a.itemSize, to = new Float32Array(list.length * n); list.forEach((v, i) => { for (let c = 0; c < n; c++) to[i * n + c] = a.getComponent(v, c); }); o.setAttribute(name, new THREE.BufferAttribute(to, n)); }
    o.computeBoundingBox(); const c = o.boundingBox.getCenter(new THREE.Vector3()); o.translate(-c.x, -c.y, -c.z); return [o, c];
  });
  if (g !== geo) g.dispose(); return out;
}

export class Blast {
  // pieces: [{ mesh, m }], where mesh is a drawn piece or a group of rope links; bars: the crossbar groups. They are taken over from the scene
  constructor(level, water, pieces, bars, joints, from, splash) {
    this.group = new THREE.Group(); this.shards = []; this.trash = []; this.t = 0; this.water = water; this.splash = splash; this.wet = 0; this.gap = level.gap; this.land = groundProfile(level);
    const far = Math.max(1, ...joints.map(j => Math.abs(j.x - from))), wait = this.wait = x => Math.abs(x - from) / far * RIPPLE;
    this.mid = joints.reduce((s, j) => s + j.x, 0) / (joints.length || 1); this.half = Math.max(4, level.gap / 2);
    const few = pieces.length < MANY;
    for (const { mesh, m } of pieces) {
      mesh.updateMatrixWorld(true);
      const { rod } = mesh.userData; if (rod) this.shatter(rod, few ? (x, z) => z > 0 : () => 0, false);      // what slid out of a piston
      if (mesh.isMesh) this.shatter(mesh, few ? isRoad(m) ? (x => x > 0) : ((x, z) => z > 0) : () => 0, MATERIALS[m].floats);
      else { const [first] = mesh.children; this.trash.push(first.geometry, first.material); this.cool(first.material); for (const q of [...mesh.children]) this.add(q, q.matrixWorld, MATERIALS[m].floats, 1.3); }
    }
    for (const b of bars) { b.updateMatrixWorld(true); b.children.forEach((o, i) => { if (o.visible) this.shatter(o, i && few ? (x, z) => z > 0 : () => 0, true); else this.trash.push(o.geometry, o.material); }); }
    this.fire(joints);
  }
  // Pieces lose their stress colour and lie straight once they are off the bridge
  cool(mat) { const u = mat.userData; if (u.on) u.on.value = 0; if (u.len) u.len.value = 0; }
  shatter(mesh, group, floats) {
    this.cool(mesh.material); this.trash.push(mesh.geometry, mesh.material);
    for (const [g, c] of parts(mesh.geometry, group)) { const o = new THREE.Mesh(g, mesh.material); o.castShadow = o.receiveShadow = true; this.trash.push(g); this.add(o, mesh.matrixWorld.clone().multiply(new THREE.Matrix4().makeTranslation(c)), floats, 1); }
  }
  add(o, matrix, floats, lively) {
    matrix.decompose(o.position, o.quaternion, o.scale); this.group.add(o); const p = o.position, away = Math.max(-1, Math.min(1, (p.x - this.mid) / this.half));
    this.shards.push({ o, floats, wait: this.wait(p.x), v: new THREE.Vector3(away * 5 + rand(-5, 5), rand(4, 12), Math.sign(p.z || rand(-1, 1)) * rand(0.5, 5) + rand(-1.5, 1.5)).multiplyScalar(lively), axis: new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(), spin: rand(3, 13) });
  }
  // A flash at every joint, with sparks, all in one drawing each so that a phone keeps up
  fire(joints) {
    const flash = joints.flatMap(j => [-1.3, 1.3].map(z => ({ p: new THREE.Vector3(j.x, j.y, z), wait: this.wait(j.x), size: rand(0.8, 1.3) }))), each = Math.max(3, Math.min(9, Math.round(500 / (flash.length || 1))));
    const many = (geo, list) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ fog: false }), list.length || 1); m.count = list.length; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < list.length; i++) m.setColorAt(i, FIRE[0]); this.trash.push(geo, m.material, m); this.group.add(m); return { m, list }; };
    this.flash = many(new THREE.IcosahedronGeometry(0.55, 1), flash);
    this.sparks = many(new THREE.TetrahedronGeometry(0.15), flash.flatMap(f => Array.from({ length: each }, () => ({ p: f.p.clone(), wait: f.wait, size: rand(0.6, 1.5), life: rand(0.6, 1.5), v: new THREE.Vector3(rand(-1, 1), rand(-0.6, 1.2), rand(-1, 1)).normalize().multiplyScalar(rand(4, 12)) }))));
    this.step(0);
  }
  // pull: which way gravity points, 1 is down
  step(dt, pull = 1) {
    this.t += dt; const g = 9.8 * pull, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), col = new THREE.Color();
    const draw = ({ m, list }, each) => { list.forEach((f, i) => { const age = this.t - f.wait, s = age < 0 ? 0 : each(f, age); m.setMatrixAt(i, M.compose(f.p, Q, S.setScalar(s))); m.setColorAt(i, col); }); m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; };
    const heat = u => { const k = Math.min(3.999, Math.max(0, u) * 4), i = Math.floor(k); col.copy(FIRE[i]).lerp(FIRE[i + 1], k - i); };
    if (this.t < 3) {
      draw(this.flash, (f, a) => { const u = a / 0.45; heat(u); return u >= 1 ? 0 : f.size * Math.sin(Math.PI * Math.sqrt(u)) * 1.5; });
      draw(this.sparks, (f, a) => { const u = a / f.life; heat(u); if (u >= 1) return 0; f.v.y -= g * dt; f.p.addScaledVector(f.v, dt); return f.size * (1 - u * 0.8); });
    } else this.flash.m.visible = this.sparks.m.visible = false;
    for (const s of this.shards) {
      if (this.t < s.wait || s.still) continue; const p = s.o.position, x = p.x;
      s.v.y -= g * dt; p.addScaledVector(s.v, dt); s.o.rotateOnWorldAxis(s.axis, s.spin * dt); if (p.y < -60 || p.y > 90) { s.o.visible = false; s.still = true; continue; }
      const top = groundY(this.land, p.x, p.y) + 0.12, sea = p.x > 0 && p.x < this.gap && p.y < this.water;
      if (p.z < 3.4 && p.y < top) {
        if (p.y < top - 0.8) { p.x = x; s.v.x *= -0.4; }                  // against the side of a cliff
        else { p.y = top; if (s.v.y < 0) s.v.y *= -0.3; s.v.x *= 0.65; s.v.z *= 0.65; s.spin *= 0.55; if (pull > 0 && s.v.lengthSq() < 0.6) s.still = true; }
      } else if (sea && p.z < 3.4) {
        if (!s.wet) { s.wet = true; s.v.multiplyScalar(0.35); if (this.wet++ < 14) this.splash(p.x, this.water); }
        const drag = Math.exp(-dt * 2.5); s.v.multiplyScalar(drag); s.spin *= drag; s.v.y += (g + (s.floats ? Math.min(6, (this.water - p.y) * 9) : -2)) * dt;
      }
    }
  }
  // How hard the camera shakes, from 1 down to 0
  get shake() { return Math.max(0, 1 - this.t / 0.9) ** 2; }
  dispose() { this.group.removeFromParent(); for (const x of new Set(this.trash)) x.dispose(); }
}
