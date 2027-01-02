// The brass works of Bridges: Worlds: the air screws that hold the islands up, cogs, gauges, pipes and engines. Only for show: nothing here touches the bridge.
import * as THREE from '../vendor/three.module.min.js';
import { Kit as Plain, rng } from '../js/models.js';
import { buildMat, edgeAt, local, glow } from './nature.js';
// Everything that is built gets the material that knows paint from metal
export class Kit extends Plain { mesh(mat = buildMat()) { return super.mesh(mat); } }
export const BRASS = 0xd9a441, COPPER = 0xb8673a, IRON = 0x4a4f5c, DARK = 0x3a3236;
const BRICK = 0x8b4a38, CREAM = 0xfff3da, TAU = Math.PI * 2, pipe = (r, l, n = 14, r2 = r) => new THREE.CylinderGeometry(r, r2, l, n), hoop = (r, t, n = 28) => new THREE.TorusGeometry(r, t, 6, n), FLAT = [Math.PI / 2, 0, 0];
// A gear lying in the plane across its axis z: a disc with teeth, spokes cut in, and a hub
export function gear(k, r, n = 10, color = BRASS, thick = 0.24, spokes = 3, hub = COPPER) { k.add(new THREE.TorusGeometry(r * 0.82, r * 0.17, 5, 20), color, [0, 0, 0], [0, 0, 0], [1, 1, thick / r / 0.3]); for (let i = 0; i < n; i++) { const a = i / n * TAU; k.box(color, [r * 0.24, r * 0.26 * Math.min(1, 12 / n), thick], [Math.cos(a) * r, Math.sin(a) * r, 0], [0, 0, a]); } for (let i = 0; i < spokes; i++) k.box(color, [r * 1.7, r * 0.16, thick * 0.6], [0, 0, 0], [0, 0, i * Math.PI / spokes]); k.add(pipe(r * 0.24, thick * 1.5, 10), hub, [0, 0, 0], FLAT); }
// Leonardo's air screw: a sail of starched linen that winds round a wooden mast, held by spars and ropes. It hangs from the rock and turns as a whole. The top is at 0, r is how wide it gets, h how high it is It turns so that the sail winds down and pushes the air down, which holds the island up
const LINEN = 0xf6d898, SEAM = 0xc9a877, OAK = 0x8a5a33, DARKOAK = 0x5f3c22, ROPE = 0xd8bd84;
function screw(r, h, turns = 1.6, fine = 1) {
  const k = new Kit(), N = Math.round(44 * fine), M = 5, TURN = turns * TAU, R = u => r * (0.5 + 0.5 * Math.sin(Math.min(1, u * 1.25 + 0.1) * Math.PI / 2)), at = (u, v, sag = 1) => { const a = u * TURN, q = 0.05 * r + (R(u) - 0.05 * r) * v, panel = Math.abs(Math.sin(u * turns * 8 * Math.PI / 2 * 2)); return [Math.cos(a) * q, -h * (0.08 + 0.84 * u) - v * r * 0.1 + sag * Math.sin(v * Math.PI) * panel * r * 0.07, Math.sin(a) * q]; };
  const cloth = (color, from, to) => { const p = []; for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const v = q => from + (to - from) * q / M, a = at(i / N, v(j)), b = at((i + 1) / N, v(j)), c = at(i / N, v(j + 1)), d = at((i + 1) / N, v(j + 1)); p.push(...a, ...c, ...b, ...b, ...c, ...d); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); k.add(g, color); k.add(flip(g), color); };
  cloth(LINEN, 0, 0.9); cloth(SEAM, 0.9, 1);
  // Spars under the sail, the bent rim, and the seams
  const spars = Math.round(turns * 8); for (let i = 0; i <= spars; i++) { const u = i / spars, e = at(u, 1.03, 0), m = at(u, 0, 0); k.rod(OAK, [m[0], m[1] - 0.03 * r, m[2]], [e[0], e[1] - 0.02 * r, e[2]], 0.022 * r, 0.013 * r); }
  for (let i = 0; i < N; i++) k.rod(DARKOAK, at(i / N, 1), at((i + 1) / N, 1), 0.017 * r, 0.017 * r, 5);
  // The mast with its brass bands, and a wooden wheel at the foot where the crew once walked round
  k.rod(OAK, [0, h * 0.14, 0], [0, -h * 1.1, 0], 0.055 * r, 0.05 * r, 10); for (const u of [0.02, 0.5, 1]) k.add(pipe(0.072 * r, 0.06 * r, 12), BRASS, [0, -h * u, 0]); const foot = -h * 1.06, W = r * 0.62; for (const [q, t, c] of [[W, 0.035, OAK], [W * 0.5, 0.025, DARKOAK]]) k.add(hoop(q, t * r, 30), c, [0, foot, 0], FLAT); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; k.rod(i % 2 ? OAK : DARKOAK, [0, foot, 0], [Math.cos(a) * W, foot, Math.sin(a) * W], 0.024 * r); }
  k.ball(BRASS, 0.09 * r, [0, -h * 1.12, 0], [1, 1.2, 1], [0, 0, 0], 2);
  // Ropes from the top of the mast to the rim, and from the rim to the wheel
  for (let i = 0; i < 6; i++) { const a = at(0.62 + i * 0.07, 1), b = i / 6 * TAU + 0.62 * TURN; k.rod(ROPE, a, [Math.cos(b) * W, foot, Math.sin(b) * W], 0.008 * r, 0.008 * r, 4); } for (let i = 1; i < 5; i++) k.rod(ROPE, [0, h * 0.05, 0], at(i * 0.09, 1), 0.008 * r, 0.008 * r, 4);
  const m = k.mesh(); m.castShadow = false; return m;
}
// The same workshop's propeller with two blades: each a twisted wing of linen over wooden ribs, stayed with ropes to the mast. Same measures as the air screw
function wings(r, h, fine = 1) {
  const k = new Kit(), hub = -h * 0.5, N = Math.round(14 * fine), M = 4, W = u => r * (0.13 + 0.3 * Math.sin(Math.min(1, 0.12 + u * 0.95) * Math.PI) ** 0.8);
  for (const s of [1, -1]) {
    // u runs out along the blade, v from its front edge (0) to its back edge (1). Steep near the mast, flatter at the tip
    const at = (u, v, lift = 0) => { const t = 0.72 - u * 0.48, w = (v - 0.32) * W(u), c = Math.sin(v * Math.PI) * W(u) * 0.11 + lift, x = r * (0.1 + 0.9 * u); return [s * x, hub + r * 0.05 * u - w * Math.sin(t) + c * Math.cos(t), s * (w * Math.cos(t) + c * Math.sin(t))]; };
    const cloth = (color, a, b) => { const p = []; for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const u = q => 0.06 + 0.94 * q / N, v = q => a + (b - a) * q / M, A = at(u(i), v(j)), B = at(u(i + 1), v(j)), C = at(u(i), v(j + 1)), D = at(u(i + 1), v(j + 1)); p.push(...A, ...C, ...B, ...B, ...C, ...D); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); k.add(g, color); k.add(flip(g), color); };
    cloth(LINEN, 0, 0.88); cloth(SEAM, 0.88, 1);
    for (let i = 0; i < N; i++) { const a = 0.06 + 0.94 * i / N, b = 0.06 + 0.94 * (i + 1) / N; k.rod(DARKOAK, at(a, 0), at(b, 0), 0.028 * r, 0.026 * r, 6); k.rod(OAK, at(a, 1), at(b, 1), 0.012 * r, 0.012 * r, 5); }
    for (let i = 0; i <= 6; i++) { const u = 0.1 + i * 0.15; for (let j = 0; j < 3; j++) k.rod(OAK, at(u, j / 3, -0.012 * r), at(u, (j + 1) / 3, -0.012 * r), 0.014 * r, 0.014 * r, 5); }
    k.rod(OAK, [0, hub, 0], at(0.93, 0.32, -0.03 * r), 0.045 * r, 0.018 * r, 8); k.rod(BRASS, at(0.985, 0), at(0.985, 1), 0.03 * r, 0.03 * r, 6);
    for (const u of [0.4, 0.68, 0.92]) for (const y of [-h * 0.02, -h * 0.98]) k.rod(ROPE, [0, y, 0], at(u, 0.32), 0.008 * r, 0.008 * r, 4);
  }
  k.rod(OAK, [0, h * 0.14, 0], [0, -h * 1.02, 0], 0.055 * r, 0.05 * r, 10); k.add(pipe(0.12 * r, 0.26 * r, 14), DARKOAK, [0, hub, 0]); for (const y of [hub - 0.11 * r, hub + 0.11 * r, -h * 0.02, -h * 0.98]) k.add(pipe(y === hub - 0.11 * r || y === hub + 0.11 * r ? 0.13 * r : 0.072 * r, 0.05 * r, 14), BRASS, [0, y, 0]); k.ball(BRASS, 0.09 * r, [0, -h * 1.04, 0], [1, 1.3, 1], [0, 0, 0], 2);
  const m = k.mesh(); m.castShadow = false; return m;
}
// What holds the mast: a collar of beams against the rock, and wooden cogs that drive it
function collar(k, [x, y, z], r, up) { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.3, c = Math.cos(a), s = Math.sin(a); k.rod(OAK, [x + c * r * 0.3, y, z + s * r * 0.3], [x + c * r * 0.52, y + up, z + s * r * 0.52], 0.045 * r, 0.045 * r, 6); } k.add(hoop(r * 0.3, 0.05 * r, 20), DARKOAK, [x, y, z], FLAT); k.rod(DARKOAK, [x, y + up, z], [x, y - 0.1 * r, z], 0.07 * r, 0.07 * r, 10); }
const flip = g => { const q = g.index ? g.toNonIndexed() : g.clone(), p = q.attributes.position, n = q.attributes.normal; for (let i = 0; i < p.count; i += 3) for (const a of [p, n]) for (let c = 0; c < 3; c++) { const t = a.getComponent(i + 1, c); a.setComponent(i + 1, c, a.getComponent(i + 2, c)); a.setComponent(i + 2, c, t); } for (let i = 0; i < n.array.length; i++) n.array[i] *= -1; return q; };

// Everything on and under the islands of a level. v: the view, which turns and moves what is in v.turns
export function decorate(v, L) {
  const big = L.islands.filter(i => i.la > 3);
  for (const [n, i] of big.entries()) {
    const k = new Kit(), host = new THREE.Group(), put = (a, b, y) => [i.c[0] + i.h[0] * a - i.h[1] * b, i.c[1] + y, i.c[2] + i.h[1] * a + i.h[0] * b], yaw = Math.atan2(-i.h[1], i.h[0]), S = i.seed + n, map = !!L.planks, front = i.cut === 2 ? 0 : Math.sign(i.cut || 1), turn = (o, at, more) => { o.position.set(...at); o.castShadow = false; host.add(o); v.turns.push({ o, yaw: 0, ...more }); return o; };
    if (i.drift !== undefined) { host.userData = { at: [0, 0, 0], drift: i.drift }; v.rocks.push(host); } v.scene.add(host);
    // Under the island: one giant air screw, with a wooden cog on the mast that a smaller one drives
    if (!i.spire) { const r = i.lw * (map ? 0.68 : 0.74), h = r * 1.05, deep = (i.deep || 7) * 1.08, y = -deep - r * 0.3; collar(k, put(0, 0, y), r, r * 0.75); const two = (n + (L.no || 0)) % 2 === 1, w = two ? wings(r * 1.2, h) : screw(r, h, 1.5 + S % 3 * 0.25); const g = new Kit(); gear(g, r * 0.26, 14, OAK, 0.2, 2, BRASS); const c = g.mesh(); c.rotation.x = Math.PI / 2; c.position.y = 0.02 * r; w.add(c); turn(w, put(0, 0, y - r * 0.12), { flat: true, v: two ? 1.7 : 0.9 }); }
    // Works along the sides, towards the gap
    for (const side of [-1, 1]) {
      const a0 = (front || 1) * i.la * 0.34, [e0, bend] = edgeAt(i, a0, side), face = yaw - bend, out = (a, o) => e0 + side * o + (a - a0) * Math.tan(bend), G = Math.min(1.5, i.la * 0.17), cog = (r, a, y, w, o = 0.14, color = BRASS, spokes = 3) => { const q = new Kit(); gear(q, r, Math.max(8, Math.round(r * 10)), color, 0.24, spokes, color === BRASS ? COPPER : BRASS); return turn(q.mesh(), put(a, out(a, o), y), { yaw: face, v: w }); };
      const what = (S * 2 + (side > 0 ? 3 : 0)) % 6;
      if (what === 0) { const r2 = G * 0.6, r3 = G * 0.42, w = 0.5 * side; cog(G, a0 - G * 0.5, -2.1, w / G); cog(r2, a0 - G * 0.5 + G + r2, -2.3, -w / r2, 0.14, COPPER, 2); cog(r3, a0 - G * 0.5 - (G + r3) * 0.8, -2.1 - (G + r3) * 0.6, -w / r3, 0.14, IRON, 2); }
      else if (what === 1) { const q = new Kit(), r = G * 1.05; q.add(hoop(r, 0.13, 30), 0xa8322c); for (let j = 0; j < 3; j++) q.box(BRASS, [r * 2, 0.1, 0.1], [0, 0, 0], [0, 0, j * Math.PI / 3]); q.add(pipe(0.24, 0.4, 12), BRASS, [0, 0, 0], FLAT); q.ball(COPPER, 0.14, [r * 0.6, 0, 0.15]); turn(q.mesh(), put(a0, out(a0, 0.25), -2.2), { yaw: face, v: side * 1.6 }); for (const d of [-1, 1]) { const a = a0 + d * (r + 0.6); k.add(pipe(0.3, 1.3), COPPER, put(a, out(a, 0.15), -2.6)); for (const y of [-3.1, -2.6, -2.1]) k.add(hoop(0.31, 0.05, 16), BRASS, put(a, out(a, 0.15), y), FLAT); const p = new Kit(); p.rod(0xd9dde2, [0, -0.5, 0], [0, 0.6, 0], 0.1); p.ball(BRASS, 0.19, [0, 0.66, 0]); turn(p.mesh(), put(a, out(a, 0.15), -1.8), { bob: 0.28, v: 3.2, a: d }); } }
      else if (what === 2) for (const [j, r] of [0.62, 0.44, 0.34].entries()) { const a = a0 + [-0.7, 0.6, 1.5][j] * 1.05, y = [-2, -1.9, -2.3][j], at = put(a, out(a, 0.12), y), q = new Kit(); k.add(pipe(r, 0.2, 24), BRASS, at, [Math.PI / 2, 0, bend - yaw]); const dial = new Kit(); dial.add(pipe(r * 0.84, 0.04, 24), CREAM, [0, 0, side * 0.12], FLAT); for (let t = 0; t < 7; t++) { const z = -2.1 + t * 0.7; dial.box(t > 4 ? 0xe02f24 : DARK, [0.05, r * 0.18, 0.02], [Math.sin(z) * r * 0.68, Math.cos(z) * r * 0.68, side * 0.15], [0, 0, -z]); } const m = dial.mesh(); m.position.set(...at); m.rotation.y = face; host.add(m); q.box(0xa8322c, [0.06, r * 0.72, 0.03], [0, r * 0.26, side * 0.18]); q.ball(BRASS, 0.07, [0, 0, side * 0.18]); turn(q.mesh(), at, { yaw: face, rock: 1.1, v: 0.7 + j * 0.35, a: j * 2 }); k.rod(COPPER, at, put(a, out(a, 0), -3.6), 0.07); }
      else if (what === 3) { cog(G * 1.15, a0, -1.6, side * 0.35, 0.12, COPPER, 4); cog(G * 0.7, a0, -1.6, -side * 0.6, 0.42, BRASS, 2); k.rod(IRON, put(a0, out(a0, -0.6), -1.6), put(a0, out(a0, 0.75), -1.6), 0.12); k.ball(BRASS, 0.2, put(a0, out(a0, 0.75), -1.6)); }
      else if (what === 4) for (let j = 0; j < 5; j++) { const a = a0 + (j - 2) * 0.52, h = [0.1, 0.45, 0.8, 0.45, 0.1][j]; k.add(pipe(0.19, 3 + h, 12), j % 2 ? BRASS : COPPER, put(a, out(a, 0.22), -2.1 + h / 2)); k.add(pipe(0.25, 0.14, 12), BRASS, put(a, out(a, 0.22), -0.6 + h)); k.ball(DARK, 0.19, put(a, out(a, 0.22), -3.6), [1, 1, 1], [0, 0, 0], 2); if (j === 2 && !map) v.stack(put(a, out(a, 0.22), -0.4 + h), 0.6); }
      else { k.add(pipe(0.55, 2.2, 18), COPPER, put(a0, out(a0, 0.2), -2.1), [0, face, Math.PI / 2]); for (const d of [-1.1, -0.4, 0.4, 1.1]) { const q = new Kit(); k.add(hoop(0.57, 0.07, 20), BRASS, put(a0 + d, out(a0 + d, 0.2), -2.1), [0, face + Math.PI / 2, 0]); } k.ball(BRASS, 0.5, put(a0 + 1.15, out(a0 + 1.15, 0.2), -2.1), [0.7, 1, 1], [0, face, 0], 3); cog(0.5, a0 - 1.45, -2.1, side * 1.2, 0.2, BRASS, 2); cog(0.34, a0 - 1.45, -2.9, -side * 1.8, 0.2, IRON, 2); }
    }
    const m = k.mesh(); host.add(m);
  }
  // The little rocks hang on an air screw of their own
  for (const i of L.islands) if (i.la < 3 && !i.spire && !i.rod) { const r = i.la * 0.84, y = -(i.deep || 3) * 1.1 - r * 0.25, k = new Kit(), host = new THREE.Group(), two = i.seed % 2 === 1, o = two ? wings(r * 1.2, r * 1.1, 0.6) : screw(r, r * 1.1, 1.5, 0.6); host.position.set(...i.c); host.userData = { at: i.c, drift: i.drift }; if (i.drift !== undefined) v.rocks.push(host); collar(k, [0, y, 0], r, r * 0.8); o.position.y = y - r * 0.12; host.add(k.mesh(), o); v.turns.push({ o, flat: true, v: two ? 2.6 : 1.5 }); v.scene.add(host); }
  // So do the islands in the distance
  v.far.forEach((o, n) => { const f = L.far[n]; if (!f) return; const r = f[3] * 0.64, w = n % 2 ? wings(r * 1.2, r * 1.1, 0.6) : screw(r, r * 1.1, 1.5, 0.6); w.position.y = -f[3] * 1.9 - r * 0.1; o.add(w); v.turns.push({ o: w, flat: true, v: n % 2 ? 1.8 : 1 }); });
}
// What stands between the trees. Each fits in a circle of a metre. v.stack gives it smoke
export function works(v, k, [x, y, z, s], q) {
  const spin = (o, at, more) => { o.position.set(...at); v.scene.add(o); v.turns.push({ o, yaw: 0.6, ...more }); }, lit = (at, size) => v.scene.add(glow(at, 0xffc868, v.level.sky === 'night' ? size * 2 : size, v.level.sky === 'night' ? 0.75 : v.level.sky === 'storm' ? 0.6 : 0.35));
  if (q === 0) { k.box(BRICK, [1, 0.7, 1], [x, y + 0.35, z]); k.add(pipe(0.24, 2.1 * s, 8, 0.36), 0xa4573f, [x, y + 0.7 + s, z]); k.add(pipe(0.31, 0.2, 8), BRASS, [x, y + 0.72 + 2 * s, z]); v.stack([x, y + 1 + 2 * s, z]); }
  else if (q === 2) { k.add(pipe(0.5, 1.5, 12), COPPER, [x, y + 0.62, z], [0, 0.5, Math.PI / 2]); for (const o of [-0.5, 0, 0.5]) k.add(pipe(0.54, 0.09, 12), BRASS, [x + o * Math.cos(0.5), y + 0.62, z - o * Math.sin(0.5)], [0, 0.5, Math.PI / 2]); k.rod(COPPER, [x, y + 1, z], [x, y + 1.9, z], 0.09); k.add(pipe(0.16, 0.16, 8, 0.1), BRASS, [x, y + 1.95, z]); v.stack([x, y + 2.1, z], 0.5); }
  else if (q === 3) { // Two cogs on a stand, one driving the other
    k.box(BRICK, [1.2, 0.3, 0.7], [x, y + 0.15, z], [0, 0.6, 0]); const c = Math.cos(0.6), n = Math.sin(0.6); for (const d of [-0.22, 0.22]) k.rod(IRON, [x + n * d, y + 0.3, z + c * d], [x + n * d, y + 1.15, z + c * d], 0.07); const a = new Kit(), b = new Kit(); gear(a, 0.72, 12, BRASS, 0.18); gear(b, 0.4, 8, COPPER, 0.18, 2, BRASS); spin(a.mesh(), [x, y + 1.15, z], { v: 0.7 }); spin(b.mesh(), [x + c * 0.72, y + 1.98, z - n * 0.72], { v: -1.26 }); k.rod(IRON, [x + c * 0.5, y + 0.3, z - n * 0.5], [x + c * 0.72, y + 1.98, z - n * 0.72], 0.05); }
  else if (q === 5) { // A beam engine: the beam rocks, one end over a cylinder
    k.box(BRICK, [1.3, 0.25, 0.8], [x, y + 0.12, z], [0, 0.6, 0]); k.rod(IRON, [x, y + 0.2, z], [x, y + 1.6, z], 0.12); const c = Math.cos(0.6), n = Math.sin(0.6); k.add(pipe(0.22, 0.8, 12), COPPER, [x + c * 0.65, y + 0.55, z - n * 0.65]); for (const u of [0.2, 0.9]) k.add(pipe(0.26, 0.08, 12), BRASS, [x + c * 0.65, y + u, z - n * 0.65]); const b = new Kit(); b.box(0xa8322c, [1.7, 0.2, 0.16], [0, 0, 0]); b.ball(BRASS, 0.16, [0, 0, 0]); for (const e of [-0.72, 0.72]) b.rod(0xd9dde2, [e, 0, 0], [e, -0.65, 0], 0.045); spin(b.mesh(), [x, y + 1.65, z], { rock: 0.2, v: 1.9 }); }
  else if (q === 6) { // A wind wheel on a lattice mast
    for (const [u, w] of [[-0.35, -0.35], [0.35, -0.35], [0.35, 0.35], [-0.35, 0.35]]) k.rod(IRON, [x + u, y, z + w], [x, y + 2.5, z], 0.045); for (const h of [0.7, 1.4]) k.add(hoop(0.46 * (1 - h / 2.6), 0.03, 4), BRASS, [x, y + h, z], [Math.PI / 2, 0, Math.PI / 4]); const w = new Kit(); w.add(hoop(0.8, 0.035, 24), BRASS); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; w.box(i % 2 ? CREAM : 0xe4572e, [0.5, 0.22, 0.03], [Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0], [0.4, 0, a]); } w.ball(BRASS, 0.13, [0, 0, 0.05]); spin(w.mesh(), [x + Math.sin(0.6) * 0.2, y + 2.55, z + Math.cos(0.6) * 0.2], { v: 1.5 }); k.box(0xe4572e, [0.04, 0.35, 0.5], [x - Math.sin(0.6) * 0.6, y + 2.55, z - Math.cos(0.6) * 0.6], [0, 0.6, 0]); k.rod(IRON, [x - Math.sin(0.6) * 0.5, y + 2.55, z - Math.cos(0.6) * 0.5], [x, y + 2.55, z], 0.04); }
  else if (q === 7) { // An orrery: brass planets on arms round a small sun
    k.add(pipe(0.42, 0.2, 16), BRICK, [x, y + 0.1, z]); k.rod(BRASS, [x, y + 0.2, z], [x, y + 1.5, z], 0.07); const sun = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 2), new THREE.MeshBasicMaterial({ color: 0xffdf8a })); sun.position.set(x, y + 1.6, z); v.scene.add(sun); lit([x, y + 1.6, z], 1.5); for (const [r, c, b, w] of [[0.5, 0x2f8f9d, 0.11, 1.1], [0.85, 0xe4572e, 0.14, -0.6]]) { const o = new Kit(); o.add(hoop(r, 0.025, 30), BRASS, [0, 0, 0], FLAT); o.ball(c, b, [r, 0, 0], 1, [0, 0, 0], 2); o.ball(BRASS, b * 0.6, [-r, 0, 0], 1, [0, 0, 0], 2); spin(o.mesh(), [x, y + 1.6, z], { flat: true, v: w }); } }
  else { k.rod(DARK, [x, y, z], [x, y + 1.9, z], 0.06); k.box(BRASS, [0.4, 0.07, 0.4], [x, y + 1.9, z]); k.box(BRASS, [0.3, 0.1, 0.3], [x, y + 2.35, z]); const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.38, 0.26), new THREE.MeshBasicMaterial({ color: 0xffdf8a })); lamp.position.set(x, y + 2.12, z); v.scene.add(lamp); lit([x, y + 2.12, z], 1.7); }
}

// A floating gear to collect, with a soft ring of light round it. ghost: one the player has already
export function prize(ghost) { const k = new Kit(), g = new THREE.Group(); gear(k, 0.72, 10, 0xffc93c, 0.26, 3, COPPER); const m = ghost ? k.mesh(new THREE.MeshBasicMaterial({ color: 0xcfe0f0, transparent: true, opacity: 0.28, depthWrite: false })) : k.mesh(); m.castShadow = !ghost; g.add(m); if (!ghost) { const glow = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.05, 6, 36), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.75, depthWrite: false })); g.add(glow); g.userData.glow = glow; } g.traverse(o => o.userData.sky = true); return g; }
// ----- What flies round the map: balloons that drift and airships that make their rounds. Only for show, and never close to the camera -----
const DYES = [[0xb5452f, 0xf3deb0], [0x2f6f78, 0xf3deb0], [0x6b4a86, 0xe7b95a], [0xc9892b, 0x7a3b2a], [0x3f6b46, 0xf3deb0]];
// The bag of a balloon or a ship: turned from a profile of [radius, height], in strips of two colours, with a brass seam between
function bag(k, profile, strips, [one, two], rot) {
  const N = strips * 2, pts = profile.length - 1; for (let s = 0; s < strips; s++) { const p = []; for (let i = 0; i < pts; i++) for (let j = 0; j < 2; j++) { const a = (s * 2 + j) / N * TAU, b = (s * 2 + j + 1) / N * TAU, at = (i, a) => [Math.cos(a) * profile[i][0], profile[i][1], Math.sin(a) * profile[i][0]], A = at(i, a), B = at(i, b), C = at(i + 1, a), D = at(i + 1, b); p.push(...A, ...C, ...B, ...B, ...C, ...D); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); k.add(g, s % 2 ? two : one, [0, 0, 0], rot); }
}
function hotAir(dye) {
  const k = new Kit(), shape = Array.from({ length: 13 }, (_, i) => { const u = i / 12; return [i === 12 ? 0 : 0.42 + 1.9 * Math.sin(Math.min(1, u * 1.02) * Math.PI) ** 0.75 * (0.62 + 0.38 * u), u * 4.9]; }); shape[11][0] = 1.15; bag(k, shape, 12, dye);
  k.add(hoop(0.45, 0.06, 20), BRASS, [0, 0, 0], FLAT); k.add(hoop(2.16, 0.05, 30), BRASS, [0, 2.95, 0], FLAT); k.ball(BRASS, 0.2, [0, 4.95, 0], [1, 0.7, 1], [0, 0, 0], 2);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, c = Math.cos(a), s = Math.sin(a); k.rod(ROPE, [c * 2.17, 2.9, s * 2.17], [c * 0.62, -0.95, s * 0.62], 0.018, 0.018, 4); }
  // Basket, its rim, the burner with its flame, a lantern and sandbags
  k.add(pipe(0.66, 0.75, 14, 0.52), OAK, [0, -1.5, 0]); for (const y of [-1.12, -1.5, -1.84]) k.add(hoop(y === -1.84 ? 0.54 : y === -1.5 ? 0.61 : 0.67, 0.05, 18), y === -1.12 ? BRASS : DARKOAK, [0, y, 0], FLAT); k.add(pipe(0.16, 0.34, 10), COPPER, [0, -0.62, 0]); k.add(pipe(0.1, 0.16, 10, 0.2), BRASS, [0, -0.38, 0]); k.add(new THREE.ConeGeometry(0.13, 0.5, 8), 0xffc24a, [0, -0.06, 0]);
  for (const a of [0.4, 2.2, 4.1]) k.ball(0xc2a26b, 0.14, [Math.cos(a) * 0.74, -1.5, Math.sin(a) * 0.74], [0.9, 1.35, 0.9], [0, 0, 0], 1); k.ball(0xffe9a8, 0.1, [0.72, -1.05, 0.1], 1, [0, 0, 0], 1); const m = k.mesh(); m.castShadow = false; return m;
}
function zeppelin(dye) {
  // It sails along x
  const k = new Kit(), R = 1.45, H = 4.3; bag(k, Array.from({ length: 15 }, (_, i) => { const u = i / 14 * 2 - 1; return [R * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 2.4)), u * H]; }), 10, dye, [0, 0, -Math.PI / 2]); for (const u of [-0.72, -0.36, 0, 0.36, 0.72]) k.add(hoop(R * Math.sqrt(1 - Math.abs(u) ** 2.4) * 1.01, 0.055, 26), BRASS, [u * H, 0, 0], [0, Math.PI / 2, 0]); k.add(new THREE.ConeGeometry(0.42, 0.55, 12), COPPER, [H - 0.02, 0, 0], [0, 0, -Math.PI / 2]);
  // Fins of linen between oak spars
  for (const [y, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { k.box(LINEN, [1.3, y ? 1.25 : 0.05, z ? 1.25 : 0.05], [-H * 0.86, y * 1.15, z * 1.15]); for (const x of [-H * 0.86 - 0.66, -H * 0.86, -H * 0.86 + 0.66]) k.rod(OAK, [x, y * 0.45, z * 0.45], [x, y * 1.82, z * 1.82], 0.04, 0.03, 6); }
  // A wooden hull under it with a deck, windows, a chimney and lanterns
  const y = -R - 1.15; for (const [w, h, l, c] of [[0.95, 0.3, 3.5, OAK], [0.72, 0.28, 3.1, DARKOAK], [0.4, 0.24, 2.5, OAK]]) k.box(c, [l, h, w], [0, y - (0.95 - w) * 0.75, 0]); k.add(new THREE.ConeGeometry(0.42, 1, 4), OAK, [2.15, y - 0.02, 0], [0, 0, -Math.PI / 2]); k.box(BRASS, [3.6, 0.06, 1], [0, y + 0.17, 0]); k.box(CREAM, [1.3, 0.55, 0.7], [-0.7, y + 0.46, 0]); k.box(dye[0], [1.5, 0.08, 0.85], [-0.7, y + 0.77, 0]); for (const z of [-0.36, 0.36]) for (const x of [-1.1, -0.7, -0.3]) k.box(0xffe9a8, [0.22, 0.24, 0.03], [x, y + 0.5, z]);
  for (const x of [-1.5, -0.1, 1.5]) for (const z of [-0.45, 0.45]) k.rod(ROPE, [x, y + 0.15, z], [x * 1.25, -R * 0.72, z * 1.7], 0.022, 0.022, 4); k.rod(COPPER, [0.55, y + 0.1, 0], [0.45, y + 0.85, 0], 0.11, 0.09, 10); k.add(hoop(0.11, 0.035, 12), BRASS, [0.45, y + 0.85, 0], FLAT); k.ball(0xffe9a8, 0.13, [2.5, y + 0.12, 0], 1, [0, 0, 0], 1); for (const z of [-1, 1]) k.rod(OAK, [-1.5, y + 0.05, 0], [-1.5, y + 0.05, z * 1.15], 0.06, 0.05, 6);
  const g = new THREE.Group(), body = k.mesh(), props = new Kit(); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; props.box(i % 2 ? SEAM : LINEN, [0.05, 0.85, 0.26], [0, Math.cos(a) * 0.45, Math.sin(a) * 0.45], [a, 0.5, 0]); } props.ball(BRASS, 0.13, [0, 0, 0], 1, [0, 0, 0], 1); body.castShadow = false; g.add(body); g.userData.props = [-1, 1].map(z => { const p = props.mesh(); p.castShadow = false; p.position.set(-1.62, y + 0.05, z * 1.15); g.add(p); return p; }); return g;
}
// Each goes round the middle of the map on its own ring, outside all islands, at its own height and pace
export function flyers(v, L) {
  const R = rng(L.no * 977 + 5), [x, , z, size] = L.sun, top = Math.max(...L.islands.map(i => i.c[1])), turn = Math.floor(R() * 5);
  return Array.from({ length: 5 }, (_, i) => { const ship = i % 2 === 1, o = ship ? zeppelin(DYES[(turn + i) % 5]) : hotAir(DYES[(turn + i) % 5]), s = ship ? 1 + R() * 0.35 : 0.85 + R() * 0.45, r = size + 5 + i * 2.5 + R() * 2; o.traverse(m => m.userData.sky = true); v.scene.add(o); return { o, ship, s, x, z, r, flat: 0.78 + R() * 0.2, a: (i + R() * 0.6) / 5 * TAU, y: [-8, 1, 5, -5, 8][i] + R() * 3 + top * 0.4, v: (ship ? 1.5 : 0.55) * (i % 4 === 1 ? -1 : 1) / r, t: R() * 9 }; });
}
const AWAY = new THREE.Vector3();
// far: how far the camera is from what it looks at. What would come between the two shrinks away for that long
export function fly(list, dt, camera, far) {
  for (const f of list) { f.a += f.v * dt; f.t += dt; f.o.position.set(f.x + Math.cos(f.a) * f.r, f.y + Math.sin(f.t * 0.35) * (f.ship ? 0.5 : 1.1), f.z + Math.sin(f.a) * f.r * f.flat); const clear = AWAY.copy(f.o.position).sub(camera.position).length() > far * 0.95 + 8; f.k = Math.max(0, Math.min(1, (f.k ?? +clear) + (clear ? dt : -dt * 2))); f.o.visible = f.k > 0.02; if (!f.o.visible) continue; f.o.scale.setScalar(f.s * f.k);
    if (f.ship) { f.o.rotation.set(0, Math.atan2(-Math.cos(f.a) * f.flat * Math.sign(f.v), -Math.sin(f.a) * Math.sign(f.v)), Math.sin(f.t * 0.5) * 0.03); for (const p of f.o.userData.props) p.rotation.x += dt * 7; } else f.o.rotation.set(Math.sin(f.t * 0.4) * 0.05, f.t * 0.06, Math.cos(f.t * 0.33) * 0.05); }
}
