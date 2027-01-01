// Draws the test: two floating islands, the bridge, the truck, and the marks that help to build in depth.
import * as THREE from '../vendor/three.module.min.js';
import { Kit, rng, flat } from '../js/models.js';
import { WHEEL } from './physics3.js';
import { STEP } from './design.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = new THREE.Color(), COLOR = { wood: 0xb5793f, rope: 0xe3c78d, road: 0x8b93a5 }, GREEN = new THREE.Color(0x3fae4f), YELLOW = new THREE.Color(0xf2c230), RED = new THREE.Color(0xe02f24);
const UP = V(0, 1, 0), AT = V(), BOX = new THREE.BoxGeometry(1, 1, 1), HUB = new THREE.IcosahedronGeometry(1, 1), ROD = new THREE.CylinderGeometry(1, 1, 1, 8), coarse = matchMedia('(pointer: coarse)').matches;
const solid = (color, more) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9, ...more }), ghostly = (color, o = 0.6) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false, depthTest: false, toneMapped: false });
const stressed = s => (s < 0.5 ? C.copy(GREEN).lerp(YELLOW, s * 2) : C.copy(YELLOW).lerp(RED, Math.min(1, s * 2 - 1)));

// A floating island: a flat top with rounded corners, a band of grass, and rock that narrows to a point. cut keeps the side where the bridge starts straight
function island(k, { at: [cx, cy, cz], rx, rz, deep, seed, cut = v => v, wall = 2.6, n = 18 }) {
  const R = rng(seed), ring = Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = (Math.abs(c) ** 4 + Math.abs(s) ** 4) ** -0.25, j = 0.94 + R() * 0.1; return [c * q * j, s * q * j]; });
  const layers = [[0, 1], [-0.35, 1.0], [-0.36, 0.97], [-wall, 0.93], [-wall - deep * 0.2, 0.8], [-wall - deep * 0.5, 0.52], [-wall - deep * 0.8, 0.24], [-wall - deep, 0.03]].map(([y, s], l) => ring.map(([x, z]) => { const j = l > 3 ? 0.85 + R() * 0.3 : 1, p = cut([cx + x * rx * s * j, cy + y + (l > 3 ? (R() - 0.5) * 0.7 : 0), cz + z * rz * s * j], y); return p; }));
  const pos = [], col = [], tri = (a, b, c, color) => { pos.push(...a, ...b, ...c); C.set(color).multiplyScalar(0.94 + R() * 0.12); for (let i = 0; i < 3; i++) col.push(C.r, C.g, C.b); }, tone = [0x77c26b, 0x5aa655, 0xb98b72, 0xa97965, 0x93675c, 0x7c5653, 0x694a4d];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri([cx, cy, cz], layers[0][j], layers[0][i], 0x86cf73); for (let l = 0; l < layers.length - 1; l++) { tri(layers[l][i], layers[l][j], layers[l + 1][i], tone[l]); tri(layers[l][j], layers[l + 1][j], layers[l + 1][i], tone[l]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const p = g.attributes.position.array, q = g.attributes.normal.array, c = g.attributes.color.array; for (const [to, from] of [[k.pos, p], [k.nor, q], [k.col, c]]) for (const v of from) to.push(v);
}
const tree = (k, x, y, z, s = 1, tint = 0x3f9c5c) => { k.rod(0x7a5136, [x, y - 0.1, z], [x, y + 0.9 * s, z], 0.13 * s, 0.1 * s); k.ball(tint, 0.75 * s, [x, y + 1.5 * s, z], [1, 1.15, 1], [0.3, x, 0], 1); k.ball(0x56b46c, 0.5 * s, [x + 0.35 * s, y + 2.05 * s, z + 0.1], 1, [0, x, 0.4], 1); };

export class View {
  constructor(canvas, level) {
    this.level = level; this.r = new THREE.WebGLRenderer({ canvas, antialias: true }); this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap; this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.12;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1, 0.5, 400); this.ray = new THREE.Raycaster(); this.home = { az: -0.72, el: 0.78, d: 25, x: 4.6, y: -0.2, z: 3.2 }; this.goal = { ...this.home }; this.now = { ...this.home };
    const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256); [[0, '#3f8fd6'], [0.45, '#8cc9ee'], [0.8, '#ffe3c2'], [1, '#ffd0b0']].forEach(s => g.addColorStop(...s)); x.fillStyle = g; x.fillRect(0, 0, 4, 256); this.scene.background = new THREE.CanvasTexture(c); this.scene.background.colorSpace = THREE.SRGBColorSpace; this.scene.fog = new THREE.Fog(0xcfe3ee, 60, 170);
    const sun = new THREE.DirectionalLight(0xfff0d8, 3); sun.position.set(-6, 26, 12); sun.target.position.set(4, 0, 4); sun.castShadow = true; sun.shadow.mapSize.setScalar(coarse ? 1024 : 2048); sun.shadow.normalBias = 0.05; sun.shadow.bias = -0.0004; Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 60 }); this.scene.add(sun, sun.target, new THREE.HemisphereLight(0xe8f4ff, 0xc99f86, 1.7));
    this.bridge = new THREE.Group(); this.marks = new THREE.Group(); this.draft = new THREE.Group(); this.scene.add(this.bridge, this.marks, this.draft); this.items = []; this.land(); this.truck();
    this.sheet = new THREE.Group(); const line = new THREE.GridHelper(8, 8 / STEP, 0x1c5fa8, 0x1c5fa8); line.material.transparent = true; line.material.opacity = 0.32; line.material.depthWrite = false; const pane = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })); pane.rotation.x = Math.PI / 2; this.sheet.add(line, pane); this.sheet.visible = false; this.scene.add(this.sheet);
  }
  land() {
    const k = new Kit(), L = this.level, m = L.mid;
    island(k, { at: [-6.5, 0, 0], rx: 7.4, rz: 5.4, deep: 6.5, seed: 4, cut: ([x, y, z], l) => [l > -3 ? Math.min(0, x > -1.2 ? 0 : x) : x, y, z] });
    island(k, { at: [8, 1, 14.5], rx: 5.4, rz: 7.4, deep: 7, seed: 9, cut: ([x, y, z], l) => [x, y, l > -3 ? Math.max(8, z < 9.2 ? 8 : z) : z] });
    island(k, { at: [m[0], m[1], m[2]], rx: 1.9, rz: 1.9, deep: 3, seed: 21, wall: 0.8, n: 11 });
    k.box(0xd9b67f, [13, 0.04, 3.2], [-6.5, 0.02, 0]); k.box(0xd9b67f, [3.2, 0.04, 13], [8, 1.02, 14.5]);
    for (const [x, y, z, s] of [[-10, 0, -3.4, 1.3], [-7.2, 0, 3.6, 0.9], [-3.4, 0, -3.9, 1], [-11.5, 0, 3.2, 1.1], [4.6, 1, 17.5, 1.25], [11.4, 1, 12, 0.95], [11.6, 1, 18.5, 1.2], [4.4, 1, 12.4, 0.8]]) tree(k, x, y, z, s);
    for (const id of ['s5', 's6', 'e5', 'e6']) { const j = L.joints.find(q => q.id === id), g = id[0] === 's' ? 0 : 1; k.add(new THREE.CylinderGeometry(0.24, 0.42, j.y - g + 0.1, 6), 0xa9a29b, [j.x, (j.y + g) / 2, j.z]); k.ball(0xbcb5ac, 0.3, [j.x, j.y, j.z], 1, [0, 1, 0]); }
    k.rod(0x6b4a33, [10.6, 1, 11], [10.6, 4, 11], 0.07); k.box(0xe4432f, [0.05, 0.8, 1.2], [10.6, 3.55, 11.65]);
    this.far = [];
    for (const [x, y, z, r, s] of [[-17, -5, -16, 3, 31], [23, -3, -9, 2.6, 32], [-12, 3, -30, 4.5, 33], [27, 6, 13, 2.2, 34], [14, -8, -32, 5, 35], [-20, -7, 15, 2.4, 36]]) { const q = new Kit(); island(q, { at: [0, 0, 0], rx: r, rz: r, deep: r * 1.6, seed: s, wall: 0.9, n: 11 }); tree(q, -r * 0.3, 0, 0, r * 0.4); const o = q.mesh(); o.castShadow = false; o.position.set(x, y, z); this.far.push(o); this.scene.add(o); }
    const w = k.mesh(); this.scene.add(w); this.clouds = new THREE.Group(); const R = rng(7), puff = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 1, emissive: 0x8fa9bd, emissiveIntensity: 0.35 });
    for (let i = 0; i < 26; i++) { const q = new Kit(), s = 1.2 + R() * 2.2; for (let n = 0; n < 5; n++) q.ball(0xffffff, s * (0.5 + R() * 0.5), [(n - 2) * s * 0.75, R() * s * 0.25, (R() - 0.5) * s], [1, 0.62, 1], [R(), R(), 0], 1); const c = q.mesh(puff); c.castShadow = c.receiveShadow = false; const a = R() * 6.28, d = 12 + R() * 46; c.position.set(4 + Math.cos(a) * d, -14 - R() * 5 - (d < 22 ? 2 : 0), 4 + Math.sin(a) * d); this.clouds.add(c); this.far.push(c); } this.scene.add(this.clouds);
  }
  truck() {
    const k = new Kit(), body = 0xf08a24; k.box(0x4a4f5c, [2.5, 0.16, 1.15], [0, 0.12, 0]); k.box(body, [0.85, 0.78, 1.36], [0.82, 0.58, 0]); k.box(body, [0.66, 0.42, 1.28], [0.76, 1.14, 0]); k.box(0xbfe6f5, [0.03, 0.34, 1.1], [1.1, 1.13, 0]); for (const z of [-0.65, 0.65]) k.box(0xbfe6f5, [0.44, 0.28, 0.02], [0.78, 1.14, z]);
    k.box(0xfff3da, [0.72, 0.06, 1.36], [0.76, 1.37, 0]); k.box(0xf4efe4, [0.05, 0.16, 0.24], [1.26, 0.5, -0.45]); k.box(0xf4efe4, [0.05, 0.16, 0.24], [1.26, 0.5, 0.45]); k.box(0x3d4350, [0.1, 0.18, 1.4], [1.27, 0.2, 0]); k.box(0x8d5a34, [1.55, 0.12, 1.36], [-0.45, 0.26, 0]); for (const z of [-0.65, 0.65]) k.box(0xa86d3f, [1.55, 0.36, 0.07], [-0.45, 0.48, z]); k.box(0xa86d3f, [0.07, 0.36, 1.36], [-1.2, 0.48, 0]);
    k.box(0xd9a35c, [0.62, 0.55, 0.62], [-0.78, 0.6, 0.25]); k.box(0xc98f49, [0.55, 0.5, 0.55], [-0.15, 0.58, -0.28]); k.box(0xe2b673, [0.42, 0.4, 0.42], [-0.72, 0.52, -0.4]);
    this.body = k.mesh(); this.wheels = [0, 1, 2, 3].map(() => { const w = new Kit(); w.add(new THREE.CylinderGeometry(WHEEL, WHEEL, 0.28, 14), 0x2c2f38, [0, 0, 0], [Math.PI / 2, 0, 0]); w.add(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 8), 0xf3e6c8, [0, 0, 0], [Math.PI / 2, 0, 0]); const m = w.mesh(); this.scene.add(m); return m; }); this.scene.add(this.body); this.spin = 0;
  }
  poseTruck(c, steer = 0, roll = 0) {
    const p = i => V(c[i].x, c[i].y, c[i].z), f = p(0).add(p(1)).sub(p(2)).sub(p(3)).normalize(), s = p(1).add(p(3)).sub(p(0)).sub(p(2)).normalize(), u = s.clone().cross(f).normalize(), z = f.clone().cross(u); this.spin -= roll / WHEEL;
    const M = new THREE.Matrix4().makeBasis(f, u, z), q = new THREE.Quaternion().setFromRotationMatrix(M); this.body.quaternion.copy(q); this.body.position.copy(p(0).add(p(1)).add(p(2)).add(p(3)).multiplyScalar(0.25));
    this.wheels.forEach((w, i) => { w.position.copy(p(i)); w.quaternion.copy(q); if (i < 2) w.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(UP, -steer)); w.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), this.spin)); });
  }

  // ----- the bridge -----
  clear(g) { for (const o of [...g.children]) { g.remove(o); if (o.userData.own) o.geometry.dispose(); if (o.userData.mine !== false) o.material.dispose?.(); } }
  rod(m, color, mat) { const o = new THREE.Mesh(m === 'rope' ? ROD : BOX, mat || solid(color)); o.castShadow = true; o.receiveShadow = true; return o; }
  lay(o, m, a, b, r = m === 'rope' ? 0.05 : 0.16) { const d = V(b.x - a.x, b.y - a.y, b.z - a.z), L = d.length() || 1e-3; o.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); o.scale.set(r, L, r); o.quaternion.setFromUnitVectors(UP, d.divideScalar(L)); }
  // A road panel as planks, so that it can twist. Made again every frame from its four corners
  plank(o, [a, b, c, d]) {
    const n = 5, lift = 0.02, thick = 0.14; let g = o?.geometry; if (!o) { g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 36 * 3), 3)); o = new THREE.Mesh(g, solid(COLOR.road)); o.userData.own = true; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; }
    const P = g.attributes.position.array, at = (u, v, k) => [0, 1, 2].map(i => { const q = 'xyz'[i]; return (a[q] * (1 - v) + b[q] * v) * (1 - u) + (c[q] * (1 - v) + d[q] * v) * u + (i === 1 ? k : 0); }); let w = 0; const put = (...v) => { for (const p of v) { P[w++] = p[0]; P[w++] = p[1]; P[w++] = p[2]; } }, quad = (p, q, r, s) => put(p, q, r, p, r, s);
    for (let i = 0; i < n; i++) { const u0 = i / n + 0.012, u1 = (i + 1) / n - 0.012, [A, B, D, E] = [[u0, 0], [u0, 1], [u1, 1], [u1, 0]].map(([u, v]) => at(u, v, lift)), [a2, b2, d2, e2] = [[u0, 0], [u0, 1], [u1, 1], [u1, 0]].map(([u, v]) => at(u, v, lift - thick)); quad(A, B, D, E); quad(e2, d2, b2, a2); quad(a2, b2, B, A); quad(b2, d2, D, B); quad(d2, e2, E, D); quad(e2, a2, A, E); }
    g.attributes.position.needsUpdate = true; return o;
  }
  setDesign(d, { broke, shy } = {}) {
    this.clear(this.bridge); this.items = []; const J = i => d.joints.get(i);
    for (const b of d.beams) { const o = this.rod(b.m, COLOR[b.m]); this.lay(o, b.m, J(b.a), J(b.b)); this.add(o, 'beam', b); }
    this.hubs = []; const used = new Map(); for (const b of d.beams) for (const i of [b.a, b.b]) used.set(i, Math.max(used.get(i) || 0, b.m === 'rope' ? 0.09 : 0.14)); for (const [i, r] of used) { const o = new THREE.Mesh(HUB, solid(0x5a4636)), j = J(i); o.scale.setScalar(r); o.position.set(j.x, j.y, j.z); o.castShadow = true; this.bridge.add(o); this.hubs.push([i, o]); }
    for (const p of d.panels) this.add(this.plank(null, [p.al, p.ar, p.bl, p.br].map(J)), 'panel', p);
    if (broke) { const it = this.items.find(i => i.id === broke.id); if (it) { it.o.material.color.set(0xff2a1a); it.o.material.emissive.set(0xb01208); } } if (!shy) this.paintMarks(d);
  }
  add(o, kind, piece) { this.bridge.add(o); this.items.push({ o, kind, id: piece.id, m: piece.m || 'road' }); }
  // During a test: where everything has moved to, coloured by how close it is to breaking
  follow(sim) {
    for (const [i, o] of this.hubs) { const n = sim.at.get(i); o.position.set(n.x, n.y, n.z); }
    sim.pieces.forEach((p, i) => { const it = this.items[i]; if (!it) return; if (p.broken) { if (p.kind === 'beam') { if (!it.half) { it.half = this.rod(p.m, 0x000000, it.o.material); it.half.userData.mine = false; this.bridge.add(it.half); } this.lay(it.o, p.m, ...p.halves[0]); this.lay(it.half, p.m, ...p.halves[1]); } else this.plank(it.o, p.halves); return; }
      if (p.kind === 'beam') this.lay(it.o, p.m, ...p.nodes); else this.plank(it.o, p.nodes); it.show = (it.show || 0) + (p.stress - (it.show || 0)) * 0.3; it.o.material.color.copy(stressed(it.show)); });
  }

  // ----- marks -----
  paintMarks(d, tool = this.tool, chosen = this.chosen, reach = 0) {
    const c = reach && d.joints.get(chosen), out = j => c && Math.hypot(j.x - c.x, j.y - c.y, j.z - c.z) > reach + 0.02;      // joints the next piece cannot reach are small and faint
    this.tool = tool; this.chosen = chosen; this.clear(this.marks); this.grips = [];
    if (tool === 'road') for (const r of d.rows) { const c = d.centre(r.id), uses = d.panels.filter(p => p.a === r.id || p.b === r.id).length, open = r.fixed ? !uses : uses < 2; const o = new THREE.Mesh(new THREE.CylinderGeometry(open ? 0.34 : 0.17, open ? 0.34 : 0.17, 0.05, 20), ghostly(open ? 0xffd34d : 0xffffff, open ? 0.95 : 0.6)); o.position.set(c.x, c.y + 0.12, c.z); o.renderOrder = 6; o.userData.own = true; this.marks.add(o); if (open) { const q = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.04, 24), ghostly(0x2b2540, 0.9)); q.position.set(c.x, c.y + 0.1, c.z); q.renderOrder = 5; q.userData.own = true; this.marks.add(q); } this.grips.push({ row: r.id, p: c, open }); }
    else if (tool !== 'erase' && tool !== 'look') for (const j of d.joints.values()) { const on = j.id === chosen, no = out(j), o = new THREE.Mesh(new THREE.IcosahedronGeometry(on ? 0.26 : no ? 0.08 : j.fixed ? 0.19 : 0.14, 1), ghostly(on ? 0xffd34d : j.fixed ? 0xe4432f : 0xffffff, no ? 0.3 : j.fixed || on ? 0.95 : 0.85)); o.position.set(j.x, j.y, j.z); o.renderOrder = 5; o.userData.own = true; this.marks.add(o); }
  }
  sketch(list, good = true) {
    this.clear(this.draft); for (const s of list) { if (s.quad) { const o = this.plank(null, s.quad); o.material.dispose(); o.material = ghostly(good ? 0xffd34d : 0xe02f24, 0.7); o.castShadow = false; this.draft.add(o); continue; } const o = this.rod(s.m, 0, ghostly(good ? 0xffd34d : 0xe02f24, 0.8)); this.lay(o, s.m, s.a, s.b, s.m === 'rope' ? 0.07 : 0.17); o.castShadow = false; o.renderOrder = 6; const e = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), ghostly(0xffffff, 0.95)); e.userData.own = true; e.position.set(s.b.x, s.b.y, s.b.z); e.renderOrder = 7; this.draft.add(o, e); }
  }
  // Three arrows on a joint, to move it one way at a time: up, along the road, and across it. They keep the same size on the screen
  arrows(j, axes) {
    if (this.arrowFor) { this.clear(this.arrowFor); this.scene.remove(this.arrowFor); } this.arrowFor = null; this.axes = null; if (!j) return; const g = this.arrowFor = new THREE.Group(); g.position.set(j.x, j.y, j.z); this.axes = axes.map((a, i) => ({ v: a, j, i }));
    axes.forEach((a, i) => { const q = new THREE.Quaternion().setFromUnitVectors(UP, V(...a)), mat = ghostly([0x2f9e44, 0x1b6fc4, 0xd6336c][i], 0.95), s = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.72, 6).translate(0, 0.56, 0), mat), c = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.32, 10).translate(0, 1.06, 0), mat); c.userData.mine = false; for (const o of [s, c]) { o.userData.own = true; o.quaternion.copy(q); o.renderOrder = 8; g.add(o); } }); this.scene.add(g); this.sizeArrows();
  }
  sizeArrows() { const g = this.arrowFor; if (g) { const d = this.cam.position.distanceTo(g.position); g.scale.setScalar(this.span = 2 * Math.tan(this.cam.fov / 360 * Math.PI) * d / this.h * 64); } }
  // Which way an arrow runs on the screen, in pixels for each metre
  run(a) { const o = this.screen(a.j), k = this.span, p = this.screen({ x: a.j.x + a.v[0] * k, y: a.j.y + a.v[1] * k, z: a.j.z + a.v[2] * k }); return { o, x: (p.x - o.x) / k, y: (p.y - o.y) / k, tip: p, long: Math.hypot(p.x - o.x, p.y - o.y) }; }
  arrowAt(x, y, R) { let best = null, top = R; for (const a of this.axes || []) { const r = this.run(a); if (r.long < 18) continue; const t = Math.max(0.45, Math.min(1.25, ((x - r.o.x) * (r.tip.x - r.o.x) + (y - r.o.y) * (r.tip.y - r.o.y)) / r.long ** 2)), d = Math.hypot(x - r.o.x - (r.tip.x - r.o.x) * t, y - r.o.y - (r.tip.y - r.o.y) * t); if (d < top) { top = d; best = a; } } return best; }
  // The grid sheet: a plane through p, spanned by u and v
  showSheet(s) { this.sheet.visible = !!s; if (!s) return; this.sheet.position.set(s.p.x, s.p.y, s.p.z); this.sheet.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(...s.u), V(...s.u).cross(V(...s.v)).negate(), V(...s.v))); }
  paintPiece(it, color) { if (this.lit && this.lit.o.material) this.lit.o.material.emissive?.set(0); this.lit = it; if (it) it.o.material.emissive.set(color); }

  // ----- looking -----
  size() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.75 : 2)); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.w = w; this.h = h; this.frameIn(this.in || [0, 0]); }
  // top and bottom: pixels covered by the panels, so that the middle of the view is the middle of what can be seen
  frameIn([top, bottom]) { this.in = [top, bottom]; const open = this.h - top - bottom, a = this.w / open; this.fit = Math.max(1, 1.28 / a) * this.h / open * 0.97; this.cam.setViewOffset(this.w, this.h, 0, (bottom - top) / 2, this.w, this.h); this.cam.updateProjectionMatrix(); }
  reset() { const t = Math.round((this.goal.az - this.home.az) / 6.2832) * 6.2832; this.goal = { ...this.home, az: this.home.az + t }; }
  turn(dx, dy, k = 1) { this.goal.az -= dx * 0.006 * k; this.goal.el = Math.max(-1.45, Math.min(1.5, this.goal.el + dy * 0.005 * k)); }
  hold() { const g = this.goal; g.x = Math.max(-26, Math.min(32, g.x)); g.y = Math.max(-14, Math.min(18, g.y)); g.z = Math.max(-26, Math.min(38, g.z)); }
  // Flies over the ground the way the camera faces: side and ahead in metres, and straight up
  fly(side, ahead, up) { const g = this.goal, s = Math.sin(g.az), c = Math.cos(g.az); g.x += c * side - s * ahead; g.z += -s * side - c * ahead; g.y += up; this.hold(); }
  pan(dx, dy) { const k = 2 * Math.tan(this.cam.fov / 360 * Math.PI) * this.goal.d * this.fit / this.h, q = this.cam.quaternion, r = V(1, 0, 0).applyQuaternion(q), u = V(0, 1, 0).applyQuaternion(q), g = this.goal; for (const a of ['x', 'y', 'z']) g[a] += (-r[a] * dx + u[a] * dy) * k; this.hold(); }
  zoom(k) { this.goal.d = Math.max(3, Math.min(70, this.goal.d * k)); }
  place() { const n = this.now, d = n.d * this.fit; this.cam.position.set(n.x + Math.sin(n.az) * Math.cos(n.el) * d, n.y + Math.sin(n.el) * d, n.z + Math.cos(n.az) * Math.cos(n.el) * d); this.cam.lookAt(n.x, n.y, n.z); this.cam.updateMatrixWorld(); }
  screen(p) { const v = V(p.x, p.y, p.z).project(this.cam); return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h, z: v.z }; }
  aim(x, y) { this.ray.setFromCamera({ x: x / this.w * 2 - 1, y: 1 - y / this.h * 2 }, this.cam); return this.ray; }
  on(x, y, s) { const n = V(...s.u).cross(V(...s.v)), p = new THREE.Plane().setFromNormalAndCoplanarPoint(n, V(s.p.x, s.p.y, s.p.z)); return this.aim(x, y).ray.intersectPlane(p, V()); }
  hit(x, y) { const near = (this.aim(x, y), this.ray.intersectObjects(this.items.map(i => i.o), false)[0]); if (near) return this.items.find(i => i.o === near.object); let best = null, top = coarse ? 20 : 10; for (const i of this.items) if (i.kind === 'beam') { const o = i.o, h = V(0, o.scale.y / 2, 0).applyQuaternion(o.quaternion), a = this.screen(o.position.clone().sub(h)), b = this.screen(o.position.clone().add(h)), dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x - a.x - dx * t, y - a.y - dy * t); if (d < top) { top = d; best = i; } } return best; }
  // Scenery that would come between the camera and the bridge is left out
  draw(dt) { const k = 1 - Math.exp(-dt * 12); for (const a in this.now) this.now[a] += (this.goal[a] - this.now[a]) * k; this.clouds.rotation.y += dt * 0.004; this.place(); this.sizeArrows(); const n = V(this.now.x, this.now.y, this.now.z).distanceTo(this.cam.position) * 0.95 + 5; for (const o of this.far) o.visible = o.getWorldPosition(AT).distanceTo(this.cam.position) > n; this.r.render(this.scene, this.cam); }
}
