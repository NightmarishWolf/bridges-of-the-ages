// Low-poly models built in code. Every model is one merged mesh per moving part.
import * as THREE from '../vendor/three.module.min.js';
import { MATERIALS, isRoad, shipScale, ageAt } from './physics.js';

export const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const flat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 });
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), C = new THREE.Color();
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Collects coloured pieces, then bakes them into one geometry.
export class Kit {
  constructor() { this.pos = []; this.nor = []; this.col = []; }
  add(geo, color, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0], s = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(M4.compose(V(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), Array.isArray(s) ? V(...s) : V(s, s, s)));
    C.set(color);
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i++) { this.pos.push(p[i]); this.nor.push(n[i]); }
    for (let i = 0; i < p.length / 3; i++) this.col.push(C.r, C.g, C.b);
    return this;
  }
  // everything from another kit, moved to a place
  put(o, [x, y, z], s = 1) { o.pos.forEach((v, i) => this.pos.push(v * s + [x, y, z][i % 3])); for (const v of o.nor) this.nor.push(v); for (const v of o.col) this.col.push(v); return this; }
  // rod between two points
  rod(color, a, b, r = 0.06, r2 = r, sides = 6) {
    const A = V(...a), B = V(...b), d = B.clone().sub(A), L = d.length();
    const e = E.setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
    return this.add(new THREE.CylinderGeometry(r2, r, L, sides), color, A.add(B).multiplyScalar(0.5).toArray(), [e.x, e.y, e.z]);
  }
  box(color, size, at, rot, s) { return this.add(new THREE.BoxGeometry(...size), color, at, rot, s); }
  ball(color, r, at, s = 1, rot, detail = 1) { return this.add(new THREE.IcosahedronGeometry(r, detail), color, at, rot, s); }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    return g;
  }
  mesh(mat = flat) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = m.receiveShadow = true; return m; }
}
export const shade = (c, k) => C.set(c).multiplyScalar(k).getHex();

// A straw broom that stands on its bristles at a and leans so that its handle ends at b
export function broomModel(a, b) {
  const d = V(...b).sub(V(...a)), at = t => d.clone().multiplyScalar(t).toArray(), k = new Kit();
  k.rod(0x9a6b3c, at(0.24), at(1), 0.035, 0.03).rod(0xd9ae4e, at(0), at(0.26), 0.19, 0.07, 8).rod(0xc2953a, at(0.26), at(0.33), 0.07, 0.045, 8);
  for (const t of [0.17, 0.23]) k.rod(0xb3392b, at(t), at(t + 0.025), 0.2 - t * 0.38, 0.195 - t * 0.38, 8);
  const m = k.mesh(); m.position.set(...a); m.userData.way = d; return m;
}

// ---------- bridge pieces: along x, centred, length L, both sides at z = +-SIDE ----------
export const SIDE = 1.3;
// Where a piece is: on both sides, or only near (side 1) or far (side -1)
export const sidesOf = side => side ? [side * SIDE] : [-SIDE, SIDE];
// trim shortens the drawn piece at either end, without changing the joints it hangs between. An end that is a list of cuts is not
// shortened but cut at a slant, see slant().
export function beamMesh(m, full, age, seed = 1, trim = [0, 0], side = 0) {
  const cuts = trim.map(t => Array.isArray(t) ? t : []); trim = trim.map(t => Array.isArray(t) ? 0 : t);
  const L = full - trim[0] - trim[1];
  const k = new Kit(), R = rng(seed * 97 + 5), white = v => new THREE.Color(v, v, v).getHex();
  // Colours here are only light/dark variation; the material's own colour tints the whole piece.
  if (m === 'deck') {
    const mixed = age?.endsWith('*'); if (mixed) age = age.slice(0, -1);
    if (mixed && VOID_ROADS[age]) VOID_ROADS[age](k, L, R);
    else if (age === 'stone') {
      const n = Math.max(2, Math.round(L / 0.29)), w = L / n;
      for (let i = 0; i < n; i++) k.add(new THREE.CylinderGeometry(w * 0.53, w * 0.53, 2.9 + R() * 0.25, 7), white(0.72 + R() * 0.28), [-L / 2 + w * (i + 0.5), -0.13, 0], [Math.PI / 2, R(), 0]);
      for (const z of [-1, 1]) k.box(white(0.55), [L, 0.1, 0.16], [0, -0.3, z]);
    } else if (age === 'steam') {
      const n = Math.max(2, Math.round(L / 0.5)), w = L / n; k.box(0x4d525a, [L, 0.12, 2.5], [0, -0.3, 0]);
      for (let i = 0; i < n; i++) k.box(shade(0x6b4a30, 0.85 + R() * 0.3), [w * 0.5, 0.14, 2.7], [-L / 2 + w * (i + 0.5), -0.17, 0]);
      for (const z of [-0.66, 0.66]) k.box(0xaab0b8, [L, 0.12, 0.12], [0, -0.05, z]);
    } else if (age === 'electric') {               // cobbles with tram rails
      const n = Math.max(2, Math.round(L / 0.5)), w = L / n; k.box(0x57504e, [L, 0.12, 2.5], [0, -0.22, 0]);
      for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) k.box([0x857d78, 0x79716e, 0x928882][(i * 2 + j * 3 + (R() * 2 | 0)) % 3], [w * 0.94, 0.15, 0.5], [-L / 2 + w * (i + 0.5), -0.075, (j - 2) * 0.54]);
      for (const z of [-0.6, 0.6]) k.box(0xc9ced4, [L, 0.04, 0.09], [0, 0.012, z]); for (const z of [-1.4, 1.4]) k.box(0xb09a86, [L, 0.22, 0.12], [0, -0.03, z]);
    } else if (age === 'modern') {
      k.box(0x565b61, [L, 0.16, 2.7], [0, -0.07, 0]); k.box(0x9aa0a4, [L, 0.2, 2.5], [0, -0.24, 0]);
      for (const z of [-1.38, 1.38]) k.box(0xc9cdcf, [L, 0.24, 0.14], [0, -0.04, z]); k.box(0xf5f2e2, [L * 0.5, 0.02, 0.1], [0, 0.015, 0]);
    } else if (age === 'space') {
      const n = Math.max(1, Math.round(L / 1)), w = L / n; k.box(0x5a6280, [L, 0.14, 2.3], [0, -0.22, 0]);
      for (let i = 0; i < n; i++) k.box(i % 2 ? 0xd5dbea : 0xc3cbe0, [w * 0.95, 0.14, 2.75], [-L / 2 + w * (i + 0.5), -0.06, 0]);
      for (const z of [-1.36, 1.36]) k.box(0x35e0c2, [L, 0.07, 0.07], [0, -0.02, z]);
    } else if (age === 'future') {                 // white panels round a glowing strip
      const n = Math.max(1, Math.round(L / 1)), w = L / n; k.box(0x6a72bf, [L, 0.16, 2], [0, -0.24, 0]); for (let i = 0; i < n; i++) for (const s of [-1, 1]) k.box(i % 2 ? 0xffffff : 0xdfeaf0, [w * 0.96, 0.14, 1.22], [-L / 2 + w * (i + 0.5), -0.06, s * 0.76]);
      k.box(0x8ffcff, [L, 0.12, 0.2], [0, -0.06, 0]); for (const z of [-1.4, 1.4]) k.box(0x8ffcff, [L, 0.08, 0.08], [0, 0, z]);
    } else {
      const n = Math.max(2, Math.round(L / 0.4)), w = L / n;
      for (let i = 0; i < n; i++) k.box(white(0.75 + R() * 0.25), [w * 0.93, 0.12, 2.8 + R() * 0.12], [-L / 2 + w * (i + 0.5), -0.06, 0]);
      for (const z of [-1.25, 0, 1.25]) k.box(white(0.6), [L, 0.17, 0.16], [0, -0.2, z]);
    }
  } else if (m === 'gear') {                       // a rack of teeth between two brass rails. Teeth on both faces, since a wall can lean either way
    const n = Math.max(2, Math.round(L / 0.4)), w = L / n; k.box(0x3b4049, [L, 0.12, 2.5], [0, -0.09, 0]);
    for (let i = 0; i < n; i++) k.box(i % 2 ? 0x7d8694 : 0x6c7583, [w * 0.46, 0.3, 2.3], [-L / 2 + w * (i + 0.5), -0.09, 0]);
    for (const z of [-1.33, 1.33]) k.box(0xd2a03c, [L, 0.34, 0.16], [0, -0.09, z]);
  } else if (m === 'boost') {                      // dark plates with bright arrows that point where the traffic goes
    const n = Math.max(1, Math.round(L / 0.8)), w = L / n; k.box(0x2a2436, [L, 0.2, 2.7], [0, -0.1, 0]);
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) k.box(i % 2 ? 0xff7a1a : 0xffb62e, [0.2, 0.06, 1.25], [-L / 2 + w * (i + 0.5), 0.01, s * 0.5], [0, s * 0.62, 0]);
    for (const z of [-1.38, 1.38]) k.box(0xff8a1f, [L, 0.26, 0.12], [0, -0.05, z]);
  } else for (const z of sidesOf(side)) {
    if (m === 'timber') {
      k.add(new THREE.CylinderGeometry(0.1, 0.12, L, 7), white(0.95), [0, 0, z], [R(), 0, Math.PI / 2]);
      for (const x of [-L / 2 + 0.2, L / 2 - 0.2]) k.add(new THREE.CylinderGeometry(0.135, 0.135, 0.12, 7), white(1.5), [x, 0, z], [0, 0, Math.PI / 2]);
    } else if (m === 'pole') {
      k.add(new THREE.CylinderGeometry(0.13, 0.15, L, 9), white(1), [0, 0, z], [0, 0, Math.PI / 2]);
      for (const x of [-L / 2 + 0.24, L / 2 - 0.24]) { k.add(new THREE.CylinderGeometry(0.19, 0.19, 0.09, 9), 0xffffff, [x - 0.06, 0, z], [0, 0, Math.PI / 2], 1); k.add(new THREE.CylinderGeometry(0.19, 0.19, 0.09, 9), 0xe8f2ee, [x + 0.07, 0, z], [0, 0, Math.PI / 2], 1); }
    } else if (m === 'spring' || m === 'damper') {      // a coil between two plates; a shock absorber has a cylinder inside
      const turns = Math.max(4, Math.round(L * 3.2)), n = turns * 8, r = m === 'spring' ? 0.2 : 0.19, end = 0.16, at = i => { const a = i / 8 * 2 * Math.PI; return [-L / 2 + end + (L - 2 * end) * i / n, Math.cos(a) * r, z + Math.sin(a) * r]; };
      for (let i = 0; i < n; i++) k.rod(white(m === 'spring' ? 1.15 : 1.7), at(i), at(i + 1), 0.045, 0.045, 4);
      for (const s of [-1, 1]) k.add(new THREE.CylinderGeometry(0.25, 0.25, 0.09, 10), white(0.5), [s * (L / 2 - end), 0, z], [0, 0, Math.PI / 2]).rod(white(0.6), [s * L / 2, 0, z], [s * (L / 2 - end), 0, z], 0.08);
      if (m === 'damper') k.rod(white(0.75), [-L / 2 + end, 0, z], [L * 0.1, 0, z], 0.12, 0.12, 8).rod(white(2.4), [L * 0.1, 0, z], [L / 2 - end, 0, z], 0.06);
    } else if (m === 'piston') {                   // seen from its foot: the cylinder. rod() below comes out of it
      k.rod(white(1), [-L / 2 + 0.1, 0, z], [L / 2 - 0.05, 0, z], 0.17, 0.17, 10); for (const x of [-L / 2 + 0.2, 0, L / 2 - 0.22]) k.add(new THREE.CylinderGeometry(0.21, 0.21, 0.12, 10), white(0.45), [x, 0, z], [0, 0, Math.PI / 2]);
    } else if (m === 'mast') {
      k.add(new THREE.CylinderGeometry(0.11, 0.15, L, 9), white(1), [0, 0, z], [0, 0, Math.PI / 2]);
      for (let i = 0, n = Math.max(2, Math.round(L / 1.1)); i < n; i++) k.add(new THREE.CylinderGeometry(0.16, 0.16, 0.13, 9), i % 2 ? white(1.45) : white(0.45), [(i + 0.5) / n * L - L / 2, 0, z], [0, 0, Math.PI / 2]);
    } else if (m === 'stone') {
      const n = Math.max(1, Math.round(L / 0.7)), w = L / n;
      for (let i = 0; i < n; i++) k.box(white(0.78 + R() * 0.24), [w * 0.95, 0.36 + R() * 0.06, 0.42 + R() * 0.06], [-L / 2 + w * (i + 0.5), 0, z], [(R() - 0.5) * 0.12, 0, (R() - 0.5) * 0.06]);
    } else if (m === 'carbon') {
      k.add(new THREE.CylinderGeometry(0.1, 0.1, L, 8), white(1), [0, 0, z], [0, 0, Math.PI / 2]);
      for (const x of [-L / 2 + 0.22, 0, L / 2 - 0.22]) k.add(new THREE.CylinderGeometry(0.115, 0.115, 0.09, 8), 0x7ffff0, [x, 0, z], [0, 0, Math.PI / 2], 1);
    } else if (m === 'alloy') {                    // a tube with a light down its side
      k.add(new THREE.CylinderGeometry(0.115, 0.115, L, 6), white(1), [0, 0, z], [0, 0, Math.PI / 2]); for (const x of [-L / 2 + 0.25, L / 2 - 0.25]) k.add(new THREE.CylinderGeometry(0.155, 0.155, 0.16, 6), white(1.5), [x, 0, z], [0, 0, Math.PI / 2]); k.box(0xc9fbff, [Math.max(0.1, L - 0.8), 0.055, 0.05], [0, 0, z + Math.sign(z) * 0.1]);
    } else if (m === 'steel') {
      for (const y of [-0.13, 0.13]) k.box(white(1.1), [L, 0.05, 0.24], [0, y, z]);
      const n = Math.max(2, Math.round(L / 0.42)), w = (L - 0.1) / n; for (let i = 0; i < n; i++) { const x = -L / 2 + 0.05 + w * i, d = i % 2 ? 1 : -1; k.rod(white(0.9), [x, -0.11 * d, z], [x + w, 0.11 * d, z], 0.03, 0.03, 4); }
    } else if (m === 'bronze' || m === 'iron') {
      k.box(white(1), [L, 0.2, 0.07], [0, 0, z]);
      for (const y of [-0.1, 0.1]) k.box(white(1.12), [L, 0.05, 0.22], [0, y, z]);
      for (let x = -L / 2 + 0.3; x < L / 2 - 0.1; x += 0.5) k.ball(white(1.3), 0.045, [x, 0, z + 0.05 * Math.sign(z)], 1, undefined, 0);
    }
  }
  if (cuts[0].length || cuts[1].length) slant(k.pos, L, cuts);
  return k.geo().translate((trim[0] - trim[1]) / 2, 0, 0);
}
// Cuts the ends of a piece along slanted lines: at height y, a cut [d, s] leaves out the first d + s * y from that end
function slant(pos, L, cuts) {
  const gone = (list, y) => Math.min(L * 0.45, list.reduce((d, [c, s]) => Math.max(d, c + s * y), 0));
  for (let i = 0; i < pos.length; i += 3) pos[i] = Math.min(L / 2 - gone(cuts[1], pos[i + 1]), Math.max(gone(cuts[0], pos[i + 1]) - L / 2, pos[i]));
}
// The part of a piston that slides out, along x with its tip at 0
export function pistonRod(L, side) { const k = new Kit(); for (const z of sidesOf(side)) k.rod(0xffffff, [-L - 0.06, 0, z], [0, 0, z], 0.095, 0.095, 8).add(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 10), 0x777777, [-0.1, 0, z], [0, 0, Math.PI / 2]); return k.geo(); }
// Joins the two sides at a joint: a straight bar, and the ends that close the corners where pieces meet.
// A joint on one side only (side 1 or -1) has just that end, and no bar.
export function crossbar(bronze, side = 0) {
  const c = 0xf2f2f2, z = SIDE, p = bronze ? 0.12 : 0.135, ends = new Kit();
  for (const s of side ? [side] : [-1, 1]) ends.rod(c, [0, 0, s * (z - 0.17)], [0, 0, s * (z + 0.17)], p, p, 8);
  return { bar: new Kit().rod(c, [0, 0, 0.17 - z], [0, 0, z - 0.17], 0.095).geo(), ends: ends.geo() };
}
// The Void's road is patched together from all ten ages, each stretch from the next one. The later ages lend their own road; the early ones,
// wooden everywhere else, get one that shows at a glance which age it is from
const PATCHES = ['stone', 'bronze', 'iron', 'medieval', 'sail', 'steam', 'electric', 'modern', 'space', 'future'];
export const roadAge = (level, x) => level.age === 'void' ? PATCHES[(Math.floor(x / 2 + 0.01) % 10 + 10) % 10] + '*' : level.zones ? ageAt(level, x) : level.age;
const VOID_ROADS = {
  stone(k, L, R) {                                 // rough slabs with moss in the cracks
    const n = Math.max(1, Math.round(L / 0.95)), w = L / n; k.box(0x5d6b3a, [L, 0.14, 2.6], [0, -0.2, 0]);
    for (let i = 0; i < n; i++) { const cut = -0.35 + R() * 0.7; for (const [a, b] of [[-1.42, cut], [cut, 1.42]]) k.box(shade(0xa59c8b, 0.8 + R() * 0.35), [w * 0.93, 0.19 + R() * 0.03, b - a - 0.07], [-L / 2 + w * (i + 0.5), -0.1, (a + b) / 2], [0, (R() - 0.5) * 0.06, 0]); }
  },
  bronze(k, L, R) {                                // riveted bronze plates, green at the rims
    const n = Math.max(1, Math.round(L / 1)), w = L / n; k.box(0x3f8f7c, [L, 0.12, 2.86], [0, -0.13, 0]);
    for (let i = 0; i < n; i++) { const x = -L / 2 + w * (i + 0.5); k.box(shade(0xc9853c, 0.88 + R() * 0.24), [w * 0.94, 0.1, 2.6], [x, -0.05, 0]); for (const u of [-0.36, 0.36]) for (const z of [-1.12, -0.4, 0.4, 1.12]) k.box(0xf0bd6e, [0.09, 0.05, 0.09], [x + u * w, 0.005, z]); }
  },
  iron(k, L, R) {                                  // a Roman road: dark paving between pale kerbs
    const n = Math.max(1, Math.round(L / 0.66)), w = L / n; k.box(0x2e3033, [L, 0.14, 2.6], [0, -0.2, 0]);
    for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) k.add(new THREE.CylinderGeometry(0.42, 0.42, 0.17, 6), shade(0x5f646b, 0.8 + R() * 0.45), [-L / 2 + w * (i + 0.5), -0.09, (j - 1) * 0.77], [0, R() * 0.5, 0], [w / 0.84, 1, 0.92]);
    for (const z of [-1.33, 1.33]) k.box(0xd8cfba, [L, 0.26, 0.2], [0, -0.09, z]);
  },
  medieval(k, L, R) {                              // small round cobbles
    const n = Math.max(2, Math.round(L / 0.4)), w = L / n; k.box(0x6d5a48, [L, 0.15, 2.8], [0, -0.17, 0]);
    for (let i = 0; i < n; i++) for (let j = 0; j < 7; j++) k.add(new THREE.CylinderGeometry(0.13, 0.19, 0.13, 6), shade([0xb7a48e, 0x9a8672, 0xc4b7a6][R() * 3 | 0], 0.9 + R() * 0.2), [-L / 2 + w * (i + 0.5), -0.05, (j - 3) * 0.4 + (i % 2 ? 0.06 : -0.06)], [0, R() * 3, 0]);
  },
  sail(k, L, R) {                                  // a ship's deck: long pale planks, tarred seams, a painted rail
    k.box(0x2b2420, [L, 0.12, 2.6], [0, -0.11, 0]);
    for (let j = 0; j < 6; j++) k.box(shade(0xe0b878, 0.88 + R() * 0.2), [L * 0.99, 0.12, 0.38], [0, -0.06, (j - 2.5) * 0.43]);
    for (const [z, c] of [[-1.36, 0x1d3f6e], [1.36, 0x1d3f6e]]) k.box(c, [L, 0.24, 0.13], [0, -0.05, z]).box(0xf2ead6, [L, 0.05, 0.14], [0, -0.03, z]);
  }
};
const ROADS = { stone: 0xb98a55, bronze: 0xb98a55, iron: 0x9d7d58, medieval: 0x8f6138, sail: 0xb08453 };     // later roads carry their own colours
export const pieceColor = (m, age) => m === 'deck' ? ROADS[age] ?? 0xffffff : isRoad(m) ? 0xffffff : MATERIALS[m].color;      // cog road and boosters carry their own colours too
const METAL = { bronze: 1, iron: 1, steel: 1, chain: 1, cable: 1, alloy: 1, spring: 1, piston: 1, damper: 1 };
// Material for a piece of the bridge. The graphics card bends it and colours it by stress: heat = stress at one end, middle, other end;
// ends = where the two ends are (x, y, x, y); bend = see Sim.flex; len = its length, 0 for things that never bend.
export function pieceMaterial(color, m) {
  const mat = new THREE.MeshStandardMaterial({ color, vertexColors: true, flatShading: true, roughness: METAL[m] ? 0.45 : 0.9, metalness: METAL[m] ? 0.4 : 0 });
  mat.userData = { heat: { value: new THREE.Vector3() }, on: { value: 0 }, ends: { value: new THREE.Vector4(0, 0, 1, 0) }, bend: { value: new THREE.Vector3() }, twist: { value: new THREE.Vector2() }, len: { value: 0 } };
  mat.onBeforeCompile = stressShader; return mat;
}
function stressShader(shader) {
  const u = this.userData; Object.assign(shader.uniforms, { uHeat: u.heat, uOn: u.on, uEnds: u.ends, uBend: u.bend, uLen: u.len, uTwist: u.twist });
  shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
    uniform vec4 uEnds; uniform vec3 uBend; uniform float uLen; uniform vec2 uTwist; varying float vAlong;`).replace('#include <begin_vertex>', `#include <begin_vertex>
    if (uLen > 0.0) {
      float q = clamp(position.x / uLen + 0.5, 0.0, 1.0), a = uBend.x * uLen, b = uBend.y * uLen, c = 4.0 * uBend.z;
      transformed.y += ((a * (1.0 - q) - b * q) + c) * q * (1.0 - q);
      transformed.x -= position.y * (a * (1.0 - q) * (1.0 - 3.0 * q) + b * q * (3.0 * q - 2.0) + c * (1.0 - 2.0 * q)) / uLen;
      vec2 way = normalize(uEnds.zw - uEnds.xy + vec2(1e-6, 0.0)); transformed.xy += vec2(way.y, way.x) * mix(uTwist.x, uTwist.y, q) * position.z / ${SIDE.toFixed(2)};      // the two sides of the bridge twist against each other
    }
    vec2 along = uEnds.zw - uEnds.xy; vAlong = dot((modelMatrix * vec4(transformed, 1.0)).xy - uEnds.xy, along) / max(dot(along, along), 1e-4);`);
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
    uniform vec3 uHeat; uniform float uOn; varying float vAlong;
    // Calm green through yellow and orange to red, with no steps in between
    vec3 heatColor(float s) {
      vec3 c = mix(vec3(0.10, 0.36, 0.13), vec3(0.40, 0.52, 0.07), smoothstep(0.0, 0.42, s));
      c = mix(c, vec3(0.86, 0.50, 0.03), smoothstep(0.25, 0.66, s));
      c = mix(c, vec3(0.82, 0.17, 0.02), smoothstep(0.5, 0.86, s));
      return mix(c, vec3(0.66, 0.015, 0.02), smoothstep(0.72, 1.0, s));
    }`).replace('#include <color_fragment>', `#include <color_fragment>
    float t = clamp(vAlong, 0.0, 1.0), heat = t < 0.5 ? mix(uHeat.x, uHeat.y, smoothstep(0.0, 0.5, t)) : mix(uHeat.y, uHeat.z, smoothstep(0.5, 1.0, t));
    float grain = clamp(dot(vColor.rgb, vec3(0.3, 0.6, 0.1)), 0.35, 1.15);
    diffuseColor.rgb = mix(diffuseColor.rgb, heatColor(heat) * (0.35 + 0.7 * grain), uOn * mix(0.62, 0.92, smoothstep(0.0, 0.3, heat)));`);
}
// Cut long faces of a piece into short ones so that it can bend
export function sliced(g, L, n = 8) {
  const names = Object.keys(g.attributes), src = names.map(k => g.attributes[k]), out = names.map(() => []), sz = src.map(a => a.itemSize), ix = names.indexOf('position');
  const mixed = (p, q, t) => p.map((a, i) => a.map((v, j) => v + (q[i][j] - v) * t)), put = tri => tri.forEach(v => v.forEach((a, i) => out[i].push(...a)));
  for (let i = 0; i < src[0].count; i += 3) {
    let poly = [0, 1, 2].map(d => src.map((a, k) => Array.from(a.array.slice((i + d) * sz[k], (i + d + 1) * sz[k])))); const xs = poly.map(v => v[ix][0]);
    if (Math.max(...xs) - Math.min(...xs) < L / 4) { put(poly); continue; }
    for (let c = 1; c <= n && poly.length > 2; c++) {
      const x = c === n ? 1e9 : L * (c / n - 0.5), lo = [], hi = [];
      poly.forEach((v, j) => { const w = poly[(j + 1) % poly.length], a = v[ix][0] - x, b = w[ix][0] - x; (a <= 0 ? lo : hi).push(v); if (a * b < 0) { const m = mixed(v, w, a / (a - b)); lo.push(m); hi.push(m); } });
      for (let j = 2; j < lo.length; j++) put([lo[0], lo[j - 1], lo[j]]); poly = hi;
    }
  }
  const r = new THREE.BufferGeometry(); names.forEach((k, i) => r.setAttribute(k, new THREE.Float32BufferAttribute(out[i], sz[i]))); g.dispose(); return r;
}

// ---------- vehicles: origin on the ground, midway between the axles, facing +x ----------
const HIDE = 0xb07a4a, SKIN = 0xd9a07a, LOG = 0x8a5a34, ROCK = 0x9a958b, HAIR = 0x3a261a, BRONZE = 0xc9853c;

function person(k, x, y, z, tunic, { sit = false, club = false } = {}) {
  k.add(new THREE.CylinderGeometry(0.13, 0.2, 0.45, 6), tunic, [x, y + 0.32, z]);
  k.ball(SKIN, 0.15, [x + 0.02, y + 0.68, z]);
  k.ball(HAIR, 0.16, [x - 0.04, y + 0.75, z], [1, 0.8, 1.05]);
  k.rod(SKIN, [x + 0.05, y + 0.46, z + 0.16], [x + 0.32, y + 0.36, z + 0.14], 0.045);
  k.rod(SKIN, [x + 0.05, y + 0.46, z - 0.16], [x + 0.32, y + 0.36, z - 0.14], 0.045);
  if (sit) for (const s of [-1, 1]) k.rod(SKIN, [x, y + 0.12, z + 0.1 * s], [x + 0.28, y + 0.08, z + 0.1 * s], 0.055);
  if (club) k.rod(LOG, [x + 0.3, y + 0.3, z + 0.15], [x + 0.42, y + 0.75, z + 0.2], 0.04, 0.1);
}
function wheel(r, w, color, spokes) {
  const k = new Kit();
  if (spokes) {
    k.add(new THREE.TorusGeometry(r * 0.88, r * 0.12, 4, 14), color, [0, 0, 0], [0, 0, 0], [1, 1, w / (r * 0.24)]);
    for (let i = 0; i < 3; i++) k.box(shade(color, 0.85), [r * 1.75, 0.06, 0.06], [0, 0, 0], [0, 0, i * Math.PI / 3]);
    k.add(new THREE.CylinderGeometry(0.1, 0.1, w * 1.6, 6), BRONZE, [0, 0, 0], [Math.PI / 2, 0, 0]);
  } else {
    k.add(new THREE.CylinderGeometry(r, r, w, 11), color, [0, 0, 0], [Math.PI / 2, 0, 0]);
    k.add(new THREE.CylinderGeometry(r * 0.3, r * 0.3, w * 1.25, 6), LOG, [0, 0, 0], [Math.PI / 2, 0, 0]);
    k.box(shade(color, 0.72), [r * 0.3, r * 0.24, w * 1.04], [r * 0.6, r * 0.2, 0]);
  }
  return k.mesh();
}
function leg(color, h, r, foot = shade(color, 0.6)) {
  const k = new Kit();
  k.add(new THREE.CylinderGeometry(r, r * 0.8, h, 6), color, [0, -h / 2, 0]);
  k.add(new THREE.CylinderGeometry(r * 0.85, r * 0.95, h * 0.14, 6), foot, [0, -h * 0.93, 0]);
  return k.mesh();
}

export const garage = {};           // later vehicles register here, see vehicles.js
export function vehicleModel(type, V, id = 0) {
  const g = new THREE.Group(), parts = [g, ...(V.bodies || []).slice(1).map(() => new THREE.Group()), ...(V.pole ? [new THREE.Group()] : [])], kits = parts.map(() => new Kit()), wheels = [], legs = [], hb = V.base / 2;
  const put = (o, x, y, z, list, phase = 0) => { o.position.set(x, y, z); o.userData.phase = phase; into.add(o); list.push(o); };
  // Hinged vehicles are drawn in parts: body(0) is the front one, body(1) what it pulls, and then the pole. Everything after body(n) moves with that part
  let into = g; const body = n => { into = parts[n]; return kits[n]; };
  const fourLegs = (color, h, r, x0, x1, z) => { let i = 0; for (const x of [x1, x0]) for (const s of [-1, 1]) put(leg(color, h, r), x, h, s * z, legs, [0, Math.PI, Math.PI, 0][i++]); };

  let k = kits[0];
  // A horse with its middle at x
  const horse = (x, F, D) => {
    k.ball(F, 0.5, [x, 1.15, 0], [1.4, 0.72, 0.62]); k.rod(F, [x + 0.5, 1.2, 0], [x + 0.85, 1.52, 0], 0.22, 0.15);
    k.box(F, [0.52, 0.24, 0.22], [x + 1.05, 1.52, 0], [0, 0, -0.45]); k.box(D, [0.1, 0.45, 0.08], [x + 0.52, 1.5, 0], [0, 0, -0.85]); k.rod(D, [x - 0.68, 1.25, 0], [x - 0.95, 0.75, 0], 0.08, 0.03);
    for (const [dx, ph] of [[0.45, 0], [-0.48, 2.2]]) for (const s of [-1, 1]) put(leg(F, 0.95, 0.09, 0x15100c), x + dx, 0.95, s * 0.17, legs, ph + s * 0.4);
  };
  if (garage[type]) garage[type]({ k, body, V, g, id, put, wheel, leg, horse, person, wheels, legs });
  else if (type === 'cart') {
    for (const x of [-hb, hb]) for (const z of [-0.72, 0.72]) put(wheel(V.r, 0.3, ROCK), x, V.r, z, wheels);
    for (const z of [-0.5, 0.5]) k.rod(LOG, [-hb - 0.3, 0.52, z], [hb + 0.35, 0.52, z], 0.09);
    for (const x of [-hb, hb]) k.rod(shade(LOG, 0.8), [x, V.r, -0.9], [x, V.r, 0.9], 0.07);
    for (const x of [-0.75, 0.6]) for (const z of [-0.5, 0.5]) k.rod(LOG, [x, 0.5, z], [x, 1.75, z], 0.055);
    k.box(HIDE, [1.75, 0.09, 1.35], [-0.08, 1.8, 0], [0, 0, 0.05]);
    k.box(shade(HIDE, 0.75), [0.35, 0.1, 1.38], [-0.4, 1.8, 0], [0, 0, 0.05]);
    k.box(shade(LOG, 1.2), [0.5, 0.12, 0.9], [-0.3, 0.68, 0]);
    person(k, -0.25, 0.68, 0, 0xc8552d, { sit: true });
  } else if (type === 'mammoth') {
    const F = 0x7a4a2c, D = 0x5c3520;
    k.ball(F, 1, [-0.25, 1.62, 0], [1.25, 0.85, 0.78]);
    k.ball(D, 0.8, [0.15, 2.05, 0], [0.95, 0.75, 0.8]);
    k.ball(F, 0.62, [1.15, 2.1, 0], [0.95, 1.1, 0.95]);
    k.ball(D, 0.42, [1.05, 2.68, 0], [1, 0.7, 0.9]);
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) k.add(new THREE.ConeGeometry(0.2, 0.6, 4), i % 2 ? D : F, [-1.15 + i * 0.32, 0.98, s * 0.62], [Math.PI, i, 0]);
    let p = [1.62, 1.85, 0];
    for (const q of [[1.9, 1.4, 0], [1.98, 0.95, 0], [2.12, 0.6, 0], [2.32, 0.5, 0]]) { k.rod(F, p, q, 0.19 - q[0] * 0.025 + 0.02, 0.15); p = q; }
    for (const s of [-1, 1]) {
      let t = [1.5, 1.7, s * 0.3], i = 0;
      for (const q of [[1.85, 1.35, s * 0.46], [2.3, 1.25, s * 0.52], [2.65, 1.5, s * 0.42], [2.75, 1.85, s * 0.28]]) { k.rod(0xf3ead6, t, q, 0.1 - i * 0.02, 0.08 - i * 0.02); t = q; i++; }
      k.box(D, [0.12, 0.5, 0.42], [0.92, 2.1, s * 0.66], [0.3 * s, 0.5 * s, 0]);
      k.ball(0x15100c, 0.06, [1.62, 2.28, s * 0.36]);
    }
    k.rod(D, [-1.4, 1.8, 0], [-1.7, 1.2, 0], 0.07, 0.03);
    k.box(0xc8552d, [0.8, 0.1, 1.15], [-0.1, 2.58, 0]); person(k, -0.1, 2.6, 0, 0xe0b04a, { sit: true, club: true });
    fourLegs(F, 1.25, 0.27, -hb + 0.05, hb - 0.25, 0.42);
  } else if (type === 'oxcart' || type === 'colossus') {
    const F = 0xa8683c, big = type === 'colossus', x0 = big ? 0.35 : 0.2;
    const ox = (x, z) => {
      k.ball(F, 0.62, [x, 1.05, z], [1.35, 0.75, 0.68]); k.ball(shade(F, 0.85), 0.42, [x + 0.45, 1.25, z], [0.9, 0.8, 0.8]);
      k.box(F, [0.5, 0.4, 0.36], [x + 1.0, 1.2, z], [0, 0, -0.35]); k.box(0xe7cdb0, [0.18, 0.28, 0.32], [x + 1.24, 1.08, z], [0, 0, -0.35]);
      for (const s of [-1, 1]) { k.rod(0xf3ead6, [x + 0.95, 1.38, z + s * 0.16], [x + 1.05, 1.62, z + s * 0.36], 0.05, 0.015); k.ball(0x15100c, 0.04, [x + 1.13, 1.28, z + s * 0.18]); }
      for (const [dx, ph] of [[0.5, 0], [-0.5, Math.PI]]) for (const s of [-1, 1]) put(leg(F, 0.85, 0.12, 0x2b1d14), x + dx, 0.85, z + s * 0.2, legs, ph + (s > 0 ? Math.PI : 0));
    };
    if (big) {
      ox(hb + 0.2, -0.5); ox(hb + 0.2, 0.5);
      k = body(1); for (const x of [-hb, -hb / 3, hb / 4]) put(wheel(V.r, 2.1, LOG), x, V.r, 0, wheels);
      k.box(shade(LOG, 1.15), [3.0, 0.2, 1.9], [-0.75, 0.9, 0]);
      const S = 0xd9cdb4, y = 0.88, x = -0.9;               // seated stone giant
      k.box(shade(S, 0.8), [1.5, 0.7, 1.35], [x, y + 0.35, 0]); k.box(shade(S, 0.8), [0.35, 1.7, 1.35], [x - 0.6, y + 1.3, 0]);
      k.box(S, [0.62, 1.1, 0.95], [x - 0.1, y + 1.25, 0]); k.box(S, [0.55, 0.55, 0.5], [x - 0.02, y + 2.1, 0]);
      k.box(BRONZE, [0.68, 0.18, 0.62], [x - 0.02, y + 2.42, 0]); k.box(shade(S, 0.9), [0.15, 0.3, 0.2], [x + 0.28, y + 1.8, 0]);
      for (const s of [-1, 1]) { k.box(S, [0.95, 0.28, 0.32], [x + 0.35, y + 0.85, s * 0.3]); k.box(S, [0.3, 0.9, 0.32], [x + 0.72, y + 0.45, s * 0.3]); k.box(S, [0.6, 0.2, 0.2], [x + 0.2, y + 1.12, s * 0.55]); }
      k = body(2); k.rod(LOG, [0.7, 0.9, 0], [hb + 1.0, 1.35, 0], 0.07); k.rod(BRONZE, [0.7, 0.9, -0.2], [0.7, 0.9, 0.2], 0.1); k.rod(LOG, [2.5, 1.3, -0.55], [2.5, 1.3, 0.55], 0.06);
    } else {
      ox(hb - x0, 0); k.rod(LOG, [1.6, 1.3, -0.4], [1.6, 1.3, 0.4], 0.07); k = body(1);
      for (const z of [-0.78, 0.78]) put(wheel(V.r, 0.14, 0x9c6b3c, true), -hb, V.r, z, wheels);
      k.box(shade(LOG, 1.15), [1.8, 0.14, 1.2], [-hb, 0.72, 0]);
      for (const z of [-0.58, 0.58]) k.box(LOG, [1.8, 0.4, 0.08], [-hb, 0.98, z]);
      for (const [x, z, c] of [[-0.5, -0.25, 0xc8552d], [-0.5, 0.28, 0xd98a4a], [0, 0.25, 0xc8552d], [0, -0.28, 0xb9532f]]) { k.add(new THREE.CylinderGeometry(0.2, 0.12, 0.55, 7), c, [-hb + x, 1.05, z]); k.add(new THREE.CylinderGeometry(0.1, 0.18, 0.18, 7), c, [-hb + x, 1.4, z]); }
      k.rod(LOG, [-hb + 0.9, 0.72, 0], [hb + 0.2, 1.3, 0.0], 0.05); k.rod(BRONZE, [1.6, 1.3, -0.12], [1.6, 1.3, 0.12], 0.1);
      person(k, -hb + 0.62, 0.8, 0, 0x2f6f8f, { sit: true });
    }
  } else if (type === 'chariot') {
    const x = hb - 0.15; horse(x, 0x4d3324, 0x1d130d); k.rod(BRONZE, [x + 0.88, 1.6, 0], [x + 0.84, 1.8, 0], 0.03, 0.08); k = body(1);
    for (const z of [-0.66, 0.66]) put(wheel(V.r, 0.1, 0xb5523a, true), -hb, V.r, z, wheels);
    k.box(LOG, [0.95, 0.1, 1.0], [-hb, 0.62, 0]); k.box(BRONZE, [0.1, 0.75, 1.0], [-hb + 0.48, 0.98, 0]);
    for (const s of [-1, 1]) k.box(0xb5523a, [0.8, 0.5, 0.07], [-hb + 0.1, 0.85, s * 0.5]);
    k.rod(LOG, [-hb + 0.4, 0.68, 0], [x + 0.3, 1.2, 0], 0.045); k.rod(BRONZE, [1.3, 1.2, -0.34], [1.3, 1.2, 0.34], 0.06);
    person(k, -hb + 0.05, 0.66, 0, 0xf0e4c8); k.ball(BRONZE, 0.17, [-hb + 0.05, 1.42, 0], [1, 0.8, 1]); k.box(0xc8352d, [0.36, 0.16, 0.06], [-hb + 0.02, 1.58, 0]);
  }
  parts.forEach((p, i) => { if (kits[i].pos.length) p.add(kits[i].mesh()); if (i) g.add(p); });
  Object.assign(g.userData, { wheels, legs, parts });
  return g;
}

// ---------- scenery ----------
export const props = {
  pine(k, x, y, z, s, R) {
    const c = shade(0x4f7d3a, 0.85 + R() * 0.35);
    k.add(new THREE.CylinderGeometry(0.12 * s, 0.18 * s, 1 * s, 5), 0x6b472c, [x, y + 0.4 * s, z]);
    for (let i = 0; i < 3; i++) k.add(new THREE.ConeGeometry((1.05 - i * 0.26) * s, 1.35 * s, 6), shade(c, 1 + i * 0.1), [x, y + (1.35 + i * 0.75) * s, z], [0, R() * 3, 0]);
  },
  palm(k, x, y, z, s, R) {                           // cycad: stubby trunk, big fronds
    k.add(new THREE.CylinderGeometry(0.16 * s, 0.26 * s, 1.5 * s, 6), 0x7a5636, [x, y + 0.7 * s, z]);
    const n = 8, a0 = R() * 3;
    for (let i = 0; i < n; i++) { const a = a0 + i / n * Math.PI * 2, c = Math.cos(a), d = Math.sin(a); k.rod(i % 2 ? 0x6d9a3e : 0x5a8a3a, [x, y + 1.45 * s, z], [x + c * 0.7 * s, y + 1.95 * s, z + d * 0.7 * s], 0.06 * s, 0.15 * s, 4); k.rod(i % 2 ? 0x7dab48 : 0x6a9a40, [x + c * 0.7 * s, y + 1.95 * s, z + d * 0.7 * s], [x + c * 1.4 * s, y + 1.5 * s, z + d * 1.4 * s], 0.15 * s, 0.01, 4); }
  },
  bush(k, x, y, z, s, R) { k.ball(shade(0x6f9a42, 0.85 + R() * 0.3), 0.5 * s, [x, y + 0.2 * s, z], [1.2, 0.8, 1], [0, R() * 3, 0], 0); },
  rock(k, x, y, z, s, R, c = 0x9a958b) { k.ball(shade(c, 0.85 + R() * 0.25), 0.7 * s, [x, y + 0.15 * s, z], [1.1 + R() * 0.4, 0.7 + R() * 0.4, 1], [R(), R() * 3, R()], 0); },
  menhir(k, x, y, z, h, R) { k.add(new THREE.CylinderGeometry(0.26, 0.42, h + 0.5, 5), shade(0x9a958b, 0.95), [x, y + h / 2 - 0.25, z], [0, R() * 3, 0]); },
  trilith(k, x, y, z, s) { for (const d of [-0.9, 0.9]) k.box(0xa39d92, [0.6 * s, 2.6 * s, 0.6 * s], [x + d * s, y + 1.2 * s, z], [0, 0.1 * d, 0.02]); k.box(0x948e84, [2.9 * s, 0.5 * s, 0.75 * s], [x, y + 2.7 * s, z], [0, 0.03, 0.02]); },
  tent(k, x, y, z, s, R) {
    k.add(new THREE.ConeGeometry(1.2 * s, 1.9 * s, 7), 0xb98a5c, [x, y + 0.9 * s, z], [0, R(), 0]);
    k.box(0x3a261a, [0.5 * s, 0.9 * s, 0.1], [x + 0.35, y + 0.4 * s, z + 0.93 * s], [-0.55, 0.3, 0]);
    for (const a of [0, 2, 4]) k.rod(LOG, [x, y + 1.7 * s, z], [x + Math.cos(a) * 0.3 * s, y + 2.3 * s, z + Math.sin(a) * 0.3 * s], 0.04);
  },
  fire(k, x, y, z) { for (let i = 0; i < 6; i++) k.ball(0x7d786f, 0.16, [x + Math.cos(i) * 0.45, y + 0.05, z + Math.sin(i) * 0.45], 1, undefined, 0); for (const a of [0, 1, 2]) k.rod(LOG, [x + Math.cos(a) * 0.35, y + 0.08, z + Math.sin(a) * 0.35], [x - Math.cos(a) * 0.35, y + 0.2, z - Math.sin(a) * 0.35], 0.06); },
  cypress(k, x, y, z, s, R) { k.add(new THREE.CylinderGeometry(0.1 * s, 0.12 * s, 0.6 * s, 5), 0x6b472c, [x, y + 0.2 * s, z]); k.ball(shade(0x3f6b3c, 0.9 + R() * 0.25), 0.55 * s, [x, y + 2 * s, z], [0.85, 3.1, 0.85], [0, R() * 3, 0]); },
  olive(k, x, y, z, s, R) { k.rod(0x7d6a52, [x, y, z], [x + 0.15 * s, y + 1.1 * s, z], 0.17 * s, 0.1 * s, 5); for (const [a, b, c, r] of [[0.1, 1.6, 0, 0.75], [-0.5, 1.4, 0.3, 0.5], [0.65, 1.4, -0.2, 0.52]]) k.ball(shade(0x8a9a62, 0.9 + R() * 0.2), r * s, [x + a * s, y + b * s, z + c * s], [1, 0.75, 1], [0, R() * 3, 0]); },
  temple(k, x, y, z, s) {
    const S = 0xe6d8bb;
    k.box(shade(S, 0.85), [6 * s, 0.35 * s, 4 * s], [x, y + 0.1 * s, z]); k.box(S, [5.5 * s, 0.3 * s, 3.6 * s], [x, y + 0.4 * s, z]);
    for (let i = 0; i < 5; i++) for (const d of [-1.45, 1.45]) k.add(new THREE.CylinderGeometry(0.24 * s, 0.17 * s, 2.3 * s, 7), 0xc4532f, [x + (-2.3 + i * 1.15) * s, y + 1.65 * s, z + d * s]);
    k.box(S, [5.6 * s, 0.4 * s, 3.7 * s], [x, y + 3 * s, z]); k.box(0x3d7a91, [5.65 * s, 0.14 * s, 3.75 * s], [x, y + 3 * s, z]); k.box(shade(S, 0.95), [4.2 * s, 0.5 * s, 2.6 * s], [x, y + 3.4 * s, z]);
  },
  house(k, x, y, z, s, R) { const c = [0xe8dcc3, 0xdcc7a2, 0xe3b98a][R() * 3 | 0]; k.box(c, [1.8 * s, 1.5 * s, 1.6 * s], [x, y + 0.7 * s, z]); k.box(shade(c, 0.9), [2 * s, 0.16 * s, 1.8 * s], [x, y + 1.5 * s, z]); k.box(0x3d7a91, [0.4 * s, 0.8 * s, 0.06], [x + 0.3 * s, y + 0.4 * s, z + 0.81 * s]); k.box(0x4a3426, [0.3 * s, 0.3 * s, 0.06], [x - 0.4 * s, y + 0.95 * s, z + 0.81 * s]); },
};

export function shipKit(mast, yard = 1.5, age) {         // the bow points to +z
  if (age) { const f = shipScale(mast); if (f > 1.01) return new Kit().put(shipParts(mast / f, yard / f, age), [0, 0, 0], f); }      // tall ships are bigger all round
  return shipParts(mast, yard, age);
}
// Changing a ship's size? shipBoxes() in physics.js says what a bridge can hit
function shipParts(mast, yard, age) {
  const k = new Kit(), W = 0x8a5a34;
  const hull = (rows, sides = 10) => { for (const [y, l, w, c, h = 0.32] of rows) k.add(new THREE.CylinderGeometry(l / 2, l / 2 * 0.92, h, sides), c, [0, y, 0], [0, 0, 0], [w / l, 1, 1]); };
  if (age === 'steam' || age === 'electric') {   // paddle steamer
    hull([[0.05, 3.6, 1.15, 0x7a2f28], [0.35, 4.2, 1.45, 0x2c3138], [0.6, 4.4, 1.55, 0xf0e4c8, 0.2]]);
    k.box(0xf0e4c8, [1.05, 0.6, 2.1], [0, 1, 0]); k.box(0x7a2f28, [1.25, 0.1, 2.4], [0, 1.34, 0]);
    for (let z = -0.7; z <= 0.7; z += 0.7) for (const x of [-0.54, 0.54]) k.box(0x4a6a80, [0.03, 0.24, 0.32], [x, 1.02, z]);
    for (const x of [-0.82, 0.82]) { k.add(new THREE.CylinderGeometry(0.62, 0.62, 0.2, 12), 0xc4532f, [x, 0.55, 0], [0, 0, Math.PI / 2]); k.add(new THREE.CylinderGeometry(0.42, 0.42, 0.22, 12), 0xf0e4c8, [x, 0.55, 0], [0, 0, Math.PI / 2]); }
    const F = Math.min(mast, 3.1); k.rod(0x23272d, [0, 1.3, -0.35], [0, F - 0.4, -0.35], 0.24, 0.2, 9); k.rod(0xc4532f, [0, F - 0.85, -0.35], [0, F - 0.5, -0.35], 0.24, 0.23, 9); k.rod(0x23272d, [0, F - 0.4, -0.35], [0, F, -0.35], 0.22, 0.32, 9);
    if (mast > F + 0.3) { k.rod(0x6b472c, [0, 0.6, 1.25], [0, mast, 1.25], 0.09, 0.05); k.rod(0x6b472c, [-yard * 0.7, mast - 0.6, 1.25], [yard * 0.7, mast - 0.6, 1.25], 0.05); k.box(0xc8352d, [0.5, 0.24, 0.03], [0.28, mast - 0.14, 1.25]); }
  } else if (age === 'sail') {                   // a tall ship with two masts, sails set
    hull([0.05, 0.35, 0.65].map((y, i) => [y, [3.2, 3.9, 4.4][i], [1.1, 1.45, 1.6][i], [0x6b3f24, 0x7f4c2b, 0xe9d6a8][i]]));
    k.box(0x7f4c2b, [1.25, 0.75, 0.9], [0, 1.1, -1.65]); k.box(0xe2b144, [1.3, 0.1, 0.95], [0, 1.48, -1.65]); for (const x of [-0.4, 0, 0.4]) k.box(0xfbe3a0, [0.2, 0.25, 0.04], [x, 1.15, -2.11]);
    for (const x of [-0.79, 0.79]) for (const z of [-0.7, 0, 0.7]) k.box(0x33251b, [0.04, 0.2, 0.24], [x, 0.42, z]);
    k.rod(0x7f4c2b, [0, 0.75, 2], [0, 1.35, 2.9], 0.09, 0.04);
    for (const [z, h, w] of [[-0.35, mast, yard], [1.1, mast * 0.82, yard * 0.85]]) {
      k.rod(0x6b472c, [0, 0.6, z], [0, h, z], 0.09, 0.05); const lo = Math.max(1.75, h * 0.42), mid = (lo + h - 0.3) / 2;
      for (const [a, b, f] of [[lo, mid - 0.06, 1], [mid + 0.06, h - 0.3, 0.8]]) { k.rod(0x6b472c, [-w * f, b, z], [w * f, b, z], 0.045); for (let i = 0; i < 3; i++) k.box(i % 2 ? 0xf3e7c8 : 0xfbf3dc, [w * f * 1.86, (b - a) / 3 + 0.01, 0.05], [0, a + (b - a) * (i + 0.5) / 3, z + [0.1, 0.17, 0.08][i]], [[0.25, 0, -0.3][i], 0, 0]); }
    }
    k.box(0x14706f, [0.5, 0.24, 0.03], [0.28, mast - 0.12, -0.35]);
  } else if (age === 'modern') {                 // coaster with containers
    hull([[0.05, 3.7, 1.2, 0xa8332c], [0.4, 4.4, 1.55, 0x24506e, 0.42], [0.66, 4.5, 1.6, 0xe8ecee, 0.12]]);
    [0xd8822d, 0x3f8f5a, 0x3b78b8, 0xc8453a].forEach((c, i) => k.box(c, [1.05, 0.45, 0.62], [0, 0.95 + (i % 2) * 0.46, 1.25 - (i >> 1) * 0.68]));
    k.box(0xf2f4f4, [1.15, 1.1, 0.7], [0, 1.27, -1.1]); k.box(0x2b3a46, [1.17, 0.24, 0.72], [0, 1.6, -1.1]); k.box(0xf2f4f4, [1.25, 0.08, 0.82], [0, 1.86, -1.1]);
    k.rod(0xdfe5e8, [0, 1.8, -1.1], [0, mast, -1.1], 0.09, 0.05); k.box(0xdfe5e8, [Math.min(1.3, yard * 1.3), 0.1, 0.12], [0, mast - 0.45, -1.1]); k.ball(0xd8432f, 0.1, [0, mast, -1.1]);
  } else if (age === 'space' || age === 'future') {                  // hover barge on glowing pads
    for (const z of [-1.2, 1.2]) for (const x of [-0.5, 0.5]) k.add(new THREE.CylinderGeometry(0.34, 0.22, 0.2, 10), 0x63e6ff, [x, 0.12, z]);
    hull([[0.4, 4.2, 1.6, 0x59616e, 0.36], [0.64, 3.8, 1.45, 0xe4e8ee, 0.14]], 8);
    for (const z of [-0.2, 0.85]) { k.add(new THREE.CylinderGeometry(0.42, 0.42, 0.9, 10), 0xf2b632, [0, 1.12, z], [Math.PI / 2, 0, 0]); k.add(new THREE.CylinderGeometry(0.44, 0.44, 0.12, 10), 0x3b4252, [0, 1.12, z], [Math.PI / 2, 0, 0]); }
    k.ball(0x4fb7d8, 0.5, [0, 0.95, -1.15], [1, 0.9, 1.1], [0, 0, 0], 2);
    k.rod(0xe4e8ee, [0, 0.8, -0.65], [0, mast - 0.1, -0.65], 0.08, 0.04); k.add(new THREE.TorusGeometry(Math.min(0.6, yard * 0.5), 0.05, 5, 16), 0x63e6ff, [0, mast - 0.7, -0.65], [Math.PI / 2, 0, 0]); k.ball(0xd8432f, 0.1, [0, mast - 0.1, -0.65]);
  } else {
    hull([0.05, 0.35, 0.65].map((y, i) => [y, [3.2, 3.9, 4.4][i], [1.1, 1.45, 1.6][i], shade(W, 0.8 + y * 0.4)]));
    k.box(0xc4532f, [0.12, 0.14, 3.2], [0.72, 0.7, 0]); k.box(0xc4532f, [0.12, 0.14, 3.2], [-0.72, 0.7, 0]);
    for (const s of [-1, 1]) k.rod(W, [0, 0.6, s * 2.05], [0, 1.6, s * 2.5], 0.16, 0.07);
    k.rod(0x6b472c, [0, 0.5, 0], [0, mast, 0], 0.09, 0.06); k.rod(0x6b472c, [-yard, mast - 0.6, 0], [yard, mast - 0.6, 0], 0.05);
    k.rod(0xf0e4c8, [-yard + 0.1, mast - 0.75, 0], [yard - 0.1, mast - 0.75, 0], 0.17); k.box(0xc8352d, [0.5, 0.22, 0.03], [0.28, mast - 0.12, 0]);
  }
  return k;
}
export const shipModel = (...a) => shipKit(...a).mesh();
export function flagModel(color) {
  const pole = new Kit().rod(0x6b472c, [0, 0, 0], [0, 3.1, 0], 0.08, 0.06).ball(0xf3ead6, 0.15, [0, 3.15, 0]).mesh();
  const geo = new THREE.PlaneGeometry(1.5, 0.95, 6, 1); geo.translate(0.78, 2.5, 0);
  const cloth = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, flatShading: true }));
  cloth.castShadow = true;
  const g = new THREE.Group(); g.add(pole, cloth); g.userData.cloth = cloth; return g;
}
// Catapult: the arm turns at userData.arm
export function catapultModel() {
  const g = new THREE.Group(), W = 0x7a5232, k = new Kit();
  for (const z of [-0.6, 0.6]) { k.rod(W, [-1.3, 0.35, z], [1.3, 0.35, z], 0.12); k.rod(W, [0.7, 0.35, z], [0, 1.5, z], 0.09); k.rod(W, [-0.7, 0.35, z], [0, 1.5, z], 0.09); for (const x of [-0.95, 0.95]) k.add(new THREE.CylinderGeometry(0.36, 0.36, 0.14, 10), 0x8a6542, [x, 0.36, z * 1.3], [Math.PI / 2, 0, 0]); }
  k.rod(0x4d525a, [0, 1.45, -0.75], [0, 1.45, 0.75], 0.08);
  const arm = new Kit().rod(shade(W, 1.2), [-0.5, 0, 0], [2, 0, 0], 0.09).box(0x6f6a62, [0.5, 0.5, 0.6], [-0.65, -0.1, 0]).add(new THREE.CylinderGeometry(0.36, 0.2, 0.22, 7), W, [2.05, 0.1, 0]).mesh(); arm.position.y = 1.45; arm.rotation.z = -0.45;
  g.add(k.mesh(), arm); g.userData.arm = arm; return g;
}
// A cannon that points left
export function cannonModel() {
  const g = new THREE.Group(), k = new Kit(), W = 0x7a5232;
  for (const z of [-0.45, 0.45]) { k.box(W, [1.7, 0.5, 0.16], [0.2, 0.75, z]); for (const x of [-0.4, 0.7]) k.add(new THREE.CylinderGeometry(0.34, 0.34, 0.14, 10), 0x5d3f28, [x, 0.4, z * 1.35], [Math.PI / 2, 0, 0]); }
  const arm = new Kit().rod(0x2d3036, [0.9, 0, 0], [-1.9, 0, 0], 0.4, 0.28, 12).rod(0xc9853c, [-1.7, 0, 0], [-1.95, 0, 0], 0.36, 0.36, 12).rod(0xc9853c, [0.1, 0, 0], [-0.1, 0, 0], 0.4, 0.4, 12).ball(0x2d3036, 0.38, [0.95, 0, 0]).mesh(); arm.position.y = 1.2; arm.rotation.z = -0.3;
  g.scale.setScalar(1.35); g.add(k.mesh(), arm); g.userData.arm = arm; return g;
}
export { flat };
