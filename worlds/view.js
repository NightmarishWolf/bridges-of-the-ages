// Draws Bridges: Worlds: floating islands, the bridge, the traffic, the weather, and the marks that help to build in depth.
import * as THREE from '../vendor/three.module.min.js';
import { Kit, rng, broomModel } from '../js/models.js';
import { VEHICLES, MATERIALS } from './physics3.js';
import { STEP } from './design.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = new THREE.Color(), COLOR = Object.fromEntries(Object.entries(MATERIALS).map(([k, m]) => [k, m.color])), THIN = { rope: 0.05, balloon: 0.03, cable: 0.055, winch: 0.06 }, isThin = m => m in THIN, GREEN = new THREE.Color(0x3fae4f), YELLOW = new THREE.Color(0xf2c230), RED = new THREE.Color(0xe02f24);
const UP = V(0, 1, 0), AT = V(), BOX = new THREE.BoxGeometry(1, 1, 1), HUB = new THREE.IcosahedronGeometry(1, 1), ROD = new THREE.CylinderGeometry(1, 1, 1, 8), coarse = matchMedia('(pointer: coarse)').matches;
const solid = (color, more) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9, ...more }), ghostly = (color, o = 0.6) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false, depthTest: false, toneMapped: false });
const stressed = s => (s < 0.5 ? C.copy(GREEN).lerp(YELLOW, s * 2) : C.copy(YELLOW).lerp(RED, Math.min(1, s * 2 - 1)));

// A floating island in its own frame, a along its heading: a flat top with rounded corners, a band of grass, and rock that narrows to a point. cut keeps the side where the bridge starts straight
function island(k, { c: [cx, cy, cz], h = [1, 0], la, lw, deep, seed, cut = 0, wall = 2.6, n = 18 }) {
  const R = rng(seed), grow = cut ? 0.9 : 0.4, ring = Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = (Math.abs(c) ** 4 + Math.abs(s) ** 4) ** -0.25, j = 0.94 + R() * 0.1; return [c * q * j, s * q * j]; });
  const edge = (a, deepDown) => { if (deepDown) return a; if (cut > 0 && a > la - 1.2) return la; if ((cut < 0 || cut === 2) && a < -la + 1.2) return -la; return a; };
  const layers = [[0, 1], [-0.35, 1.0], [-0.36, 0.97], [-wall, 0.93], [-wall - deep * 0.2, 0.8], [-wall - deep * 0.5, 0.52], [-wall - deep * 0.8, 0.24], [-wall - deep, 0.03]].map(([y, s], l) => ring.map(([x, z]) => { const j = l > 3 ? 0.85 + R() * 0.3 : 1, a = edge(x * (la + grow) * s * j, l > 3), b = z * (lw + 0.4) * s * j; return [cx + h[0] * a - h[1] * b, cy + y + (l > 3 ? (R() - 0.5) * 0.7 : 0), cz + h[1] * a + h[0] * b]; }));
  const pos = [], col = [], tri = (a, b, c, color) => { pos.push(...a, ...b, ...c); C.set(color).multiplyScalar(0.94 + R() * 0.12); for (let i = 0; i < 3; i++) col.push(C.r, C.g, C.b); }, tone = [0x77c26b, 0x5aa655, 0xb98b72, 0xa97965, 0x93675c, 0x7c5653, 0x694a4d];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri([cx, cy, cz], layers[0][j], layers[0][i], 0x86cf73); for (let l = 0; l < layers.length - 1; l++) { tri(layers[l][i], layers[l][j], layers[l + 1][i], tone[l]); tri(layers[l][j], layers[l + 1][j], layers[l + 1][i], tone[l]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const p = g.attributes.position.array, q = g.attributes.normal.array, c = g.attributes.color.array; for (const [to, from] of [[k.pos, p], [k.nor, q], [k.col, c]]) for (const v of from) to.push(v);
}
const STRIPES = [0xe4572e, 0xf2b632, 0x2f8f9d, 0x7a4fb0];
// A hot air balloon, without its string. Its knot is at the joint, 0.72 below its middle
function balloon(id) { const k = new Kit(), g = new THREE.IcosahedronGeometry(0.85, 2), c = STRIPES[+String(id).slice(1) % 4 || 0], n = new Kit(); n.add(g, 0xffffff, [0, 0.12, 0], [0, 0, 0], [1, 1.1, 1]); for (let i = 0; i < n.pos.length; i += 9) { const a = Math.atan2(n.pos[i + 2] + n.pos[i + 5] + n.pos[i + 8], n.pos[i] + n.pos[i + 3] + n.pos[i + 6]); C.set(Math.floor((a + Math.PI) / (Math.PI / 4)) % 2 ? 0xfff3da : c); for (let v = 0; v < 9; v += 3) { n.col[i + v] = C.r; n.col[i + v + 1] = C.g; n.col[i + v + 2] = C.b; } } k.put(n, [0, 0, 0]); k.add(new THREE.CylinderGeometry(0.34, 0.06, 0.3, 8), c, [0, -0.76, 0]); const m = k.mesh(k.mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8 })); m.userData.own = true; return m; }
const tree = (k, x, y, z, s = 1, tint = 0x3f9c5c) => { k.rod(0x7a5136, [x, y - 0.1, z], [x, y + 0.9 * s, z], 0.13 * s, 0.1 * s); k.ball(tint, 0.75 * s, [x, y + 1.5 * s, z], [1, 1.15, 1], [0.3, x, 0], 1); k.ball(0x56b46c, 0.5 * s, [x + 0.35 * s, y + 2.05 * s, z + 0.1], 1, [0, x, 0.4], 1); };

export class View {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true }); this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap; this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.12; this.cam = new THREE.PerspectiveCamera(30, 1, 0.5, 500); this.ray = new THREE.Raycaster();
    const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256); [[0, '#3f8fd6'], [0.45, '#8cc9ee'], [0.8, '#ffe3c2'], [1, '#ffd0b0']].forEach(s => g.addColorStop(...s)); x.fillStyle = g; x.fillRect(0, 0, 4, 256); this.sky = new THREE.CanvasTexture(c); this.sky.colorSpace = THREE.SRGBColorSpace;
  }
  // Everything that belongs to one map. The one before it is thrown away
  setLevel(level) {
    if (this.scene) this.scene.traverse(o => { if (o.geometry && o.geometry !== HUB && o.geometry !== ROD && o.geometry !== BOX) o.geometry.dispose(); for (const m of [o.material].flat()) m?.dispose?.(); o.shadow?.map?.dispose(); });
    this.level = level; this.scene = new THREE.Scene(); this.scene.background = this.sky; this.scene.fog = new THREE.Fog(0xcfe3ee, 60, 170); this.goal = { ...level.views[0] }; this.now = { ...level.views[0] }; delete this.goal.name; delete this.now.name; this.seen = 0; this.home = level.views[0]; this.arrowFor = this.lit = null; this.hints = new THREE.Group(); this.fx = []; this.balls = []; this.broom = null; this.time = 0;
    const sun = new THREE.DirectionalLight(0xfff0d8, 3), [sx, sy, sz, wide] = level.sun; sun.position.set(sx - 15, sy + 39, sz + 12); sun.target.position.set(sx, sy, sz); sun.castShadow = true; sun.shadow.mapSize.setScalar(coarse ? 1024 : 2048); sun.shadow.normalBias = 0.05; sun.shadow.bias = -0.0004; Object.assign(sun.shadow.camera, { left: -wide, right: wide, top: wide, bottom: -wide, near: 1, far: 100 }); this.scene.add(sun, sun.target, new THREE.HemisphereLight(0xe8f4ff, 0xc99f86, 1.7), this.hints);
    this.bridge = new THREE.Group(); this.marks = new THREE.Group(); this.draft = new THREE.Group(); this.scene.add(this.bridge, this.marks, this.draft); this.items = []; this.hubs = []; this.land(); this.weather(); this.cars = level.cars.map(c => this.carModel(c));
    this.sheet = new THREE.Group(); const line = new THREE.GridHelper(8, 8 / STEP, 0x1c5fa8, 0x1c5fa8); line.material.transparent = true; line.material.opacity = 0.32; line.material.depthWrite = false; const pane = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })); pane.rotation.x = Math.PI / 2; this.grid = line; this.sheet.add(line, pane); this.sheet.visible = false; this.scene.add(this.sheet); this.cube = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x1c4f8a, transparent: true, opacity: 0.24, depthWrite: false })); this.cube.visible = false; this.scene.add(this.cube);
  }
  // Red zones, the lane of the airship, rising air, wind and the places where stars fall
  weather() {
    const L = this.level, glass = (color, o) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide }); this.signs = new THREE.Group(); this.scene.add(this.signs); this.streaks = [];
    for (const { c, s } of L.zones || []) { const m = new THREE.Mesh(new THREE.BoxGeometry(s[0] * 2, 9, s[2] * 1.1), glass(0xe02f24, 0.16)); m.position.set(c[0], c[1] - 2.5, c[2]); this.signs.add(m); }
    if (L.ship) { const { c, h, r } = L.ship, m = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.15, r + 0.15, 26, 20, 1, true), glass(0x1b6fc4, 0.17)); m.rotation.set(Math.PI / 2, 0, -Math.atan2(h[0], h[1])); m.position.set(...c); this.signs.add(m); this.ship = this.airship(L.ship); this.ship.visible = false; this.scene.add(this.ship); }
    for (const z of L.updraft || []) { const m = new THREE.Mesh(new THREE.CylinderGeometry(z.r, z.r * 0.8, 16, 28, 1, true), glass(0xfff3c4, 0.13)); m.position.set(z.c[0], -1.5, z.c[1]); this.signs.add(m); for (let i = 0; i < 26; i++) { const o = new THREE.Mesh(BOX, glass(0xffffff, 0.55)), a = i * 2.4, q = z.r * Math.sqrt((i + 0.5) / 26) * 0.95; o.scale.set(0.05, 1.3, 0.05); this.streaks.push({ o, up: z, x: z.c[0] + Math.cos(a) * q, z: z.c[1] + Math.sin(a) * q, k: (i * 0.618) % 1 }); this.signs.add(o); } }
    if (L.wind) for (let i = 0; i < 40; i++) { const o = new THREE.Mesh(BOX, glass(0xffffff, 0)), w = L.sun[3]; o.scale.set(0.05, 0.05, 2.6); o.quaternion.setFromUnitVectors(V(0, 0, 1), V(...L.wind.by).normalize()); this.streaks.push({ o, wind: V(...L.wind.by).normalize(), at: V(L.sun[0] + ((i * 0.618) % 1 - 0.5) * 2 * w, -3 + (i * 0.377 % 1) * 9, L.sun[2] + ((i * 0.271) % 1 - 0.5) * 2 * w), k: (i * 0.733) % 1 }); this.scene.add(o); }
    for (const [x, y, z] of L.stars?.at || []) for (const [q, c] of [[1, 0xe02f24], [0.55, 0xffffff], [0.25, 0xe02f24]]) { const m = new THREE.Mesh(new THREE.RingGeometry(q * 0.7, q, 24), glass(c, 0.85)); m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.35 - q * 0.02, z); m.renderOrder = 4; this.signs.add(m); }
  }
  airship({ h, l, r }) {
    const k = new Kit(), g = new THREE.SphereGeometry(1, 14, 10); k.add(g, 0xe4572e, [0, 0.2, 0], [0, 0, 0], [l * 0.95, r * 0.72, r * 0.72]); for (const x of [-0.5, 0, 0.5]) k.add(new THREE.TorusGeometry(r * 0.72 * Math.sqrt(1 - x * x) * 1.01, 0.05, 5, 20), 0xfff3da, [x * l * 0.95, 0.2, 0], [0, Math.PI / 2, 0]); k.box(0x8d5a34, [1.5, 0.4, 0.55], [0, -r * 0.78, 0]); k.box(0xbfe6f5, [1.2, 0.16, 0.57], [0, -r * 0.72, 0]);
    k.box(0xf2b632, [0.8, 0.9, 0.08], [-l * 0.85, 0.6, 0]); k.box(0xf2b632, [0.8, 0.08, 1.3], [-l * 0.85, 0.2, 0]); k.rod(0x4a4f5c, [-l * 0.98, 0.2, -0.4], [-l * 0.98, 0.2, 0.4], 0.05); const m = k.mesh(); m.rotation.y = Math.atan2(-h[1], h[0]); return m;
  }
  land() {
    const k = new Kit(), L = this.level; this.far = []; this.rocks = [];
    for (const [a, b] of L.planks || []) { const d = [0, 1, 2].map(i => b[i] - a[i]), n = Math.ceil(Math.hypot(...d) / 0.55), yaw = Math.atan2(-d[2], d[0]); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, sag = Math.sin(t * Math.PI) * 0.5; k.box(i % 2 ? 0xb5793f : 0xa86d3f, [0.44, 0.1, 1.5], [a[0] + d[0] * t, a[1] + d[1] * t - sag, a[2] + d[2] * t], [0, yaw, 0]); } }
    for (const [a, b, c, d] of L.ramps || []) { const g = new THREE.BufferGeometry(), e = [...c]; e[1] = a[1]; const f = [...d]; f[1] = b[1]; g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, d, a, d, c, a, c, e, b, f, d, c, d, f, c, f, e].flat(), 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, solid(0xc9a05f, { side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; m.position.y = 0.01; this.scene.add(m); }
    for (const i of L.islands) { if (i.drift === undefined) { island(k, i.la < 2 ? { ...i, n: 11 } : i); continue; } const q = new Kit(); island(q, { ...i, c: [0, 0, 0], n: 11 }); q.rod(0x5b21a8, [0, 0, 0], [0, 0.6, 0], 0.06); q.ball(0x9a3ff0, 0.22, [0, 0.7, 0]); const o = q.mesh(); o.position.set(...i.c); o.userData.at = i.c; o.userData.drift = i.drift; this.rocks.push(o); this.scene.add(o); }
    for (const [x, y, z, r, s] of L.far) { const q = new Kit(); island(q, { c: [0, 0, 0], la: r, lw: r, deep: r * 1.6, seed: s, wall: 0.9, n: 11 }); tree(q, -r * 0.3, 0, 0, r * 0.4); const o = q.mesh(); o.castShadow = false; o.position.set(x, y, z); this.far.push(o); this.scene.add(o); }
    // The dirt road over each island
    const big = L.islands.filter(i => i.la > 3); if (!L.planks) for (const i of big) k.add(new THREE.BoxGeometry(i.la * 2 - 0.02, 0.04, 3.2), 0xd9b67f, [i.c[0], i.c[1] + 0.02, i.c[2]], [0, Math.atan2(-i.h[1], i.h[0]), 0]);
    for (const t of L.trees) tree(k, ...t);
    for (const j of L.joints) if (j.post !== undefined) { k.add(new THREE.CylinderGeometry(0.24, 0.42, j.y - j.post + 0.1, 6), 0xa9a29b, [j.x, (j.y + j.post) / 2, j.z]); k.ball(0xbcb5ac, 0.3, [j.x, j.y, j.z], 1, [0, 1, 0]); }
    for (const [x, y, z, c = 0xe4432f] of L.flags || [L.flag]) { k.rod(0x6b4a33, [x, y, z], [x, y + 3, z], 0.07); k.box(c, [0.05, 0.8, 1.2], [x, y + 2.55, z + 0.65]); }
    if (L.broom) { this.broom = broomModel(...L.broom); this.scene.add(this.broom); }
    const w = this.ground = k.mesh(); this.scene.add(w); this.clouds = new THREE.Group(); const R = rng(7), puff = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 1, emissive: 0x8fa9bd, emissiveIntensity: 0.35 });
    for (let i = 0; i < 26; i++) { const q = new Kit(), s = 1.2 + R() * 2.2; for (let n = 0; n < 5; n++) q.ball(0xffffff, s * (0.5 + R() * 0.5), [(n - 2) * s * 0.75, R() * s * 0.25, (R() - 0.5) * s], [1, 0.62, 1], [R(), R(), 0], 1); const c = q.mesh(puff); c.castShadow = c.receiveShadow = false; const a = R() * 6.28, d = 12 + R() * 46; c.position.set(L.sun[0] + Math.cos(a) * d, L.fall - 7 - R() * 5 - (d < 22 ? 2 : 0), L.sun[2] + Math.sin(a) * d); this.clouds.add(c); this.far.push(c); } this.scene.add(this.clouds);
  }
  // Cars are drawn around the middle of their wheels, facing +x
  carModel(kind) {
    const k = new Kit(), { l, w, r } = VEHICLES[kind], glass = 0xbfe6f5;
    if (kind === 'buggy') {
      k.box(0x2f8f9d, [1.9, 0.3, 1], [0, 0.2, 0]); k.box(0x36a5b5, [0.6, 0.2, 0.9], [0.66, 0.42, 0]); k.box(0x3d4350, [0.5, 0.14, 0.9], [-0.15, 0.4, 0]); k.box(0x8a4a2f, [0.14, 0.5, 0.8], [-0.42, 0.6, 0]); for (const z of [-0.44, 0.44]) { k.rod(0xfff3da, [0.3, 0.35, z], [0.12, 1.05, z], 0.04); k.rod(0xfff3da, [0.12, 1.05, z], [-0.6, 1.05, z], 0.04); k.rod(0xfff3da, [-0.6, 1.05, z], [-0.75, 0.35, z], 0.04); }
      k.box(0xe4572e, [0.8, 0.05, 1], [-0.24, 1.09, 0]); k.ball(0xf0c49a, 0.17, [-0.2, 0.82, 0]); k.box(0x2b2540, [0.3, 0.3, 0.34], [-0.22, 0.55, 0]); k.ball(0xe4572e, 0.18, [-0.21, 0.9, 0], [1, 0.6, 1]); k.box(0xd9a35c, [0.4, 0.3, 0.7], [-0.78, 0.5, 0]);
    } else if (kind === 'bus') {
      k.box(0x4a4f5c, [3.7, 0.2, 1.2], [0, 0.12, 0]); k.box(0xf2b632, [3.9, 0.62, 1.5], [0, 0.5, 0]); k.box(0xfff3da, [3.9, 0.14, 1.52], [0, 0.88, 0]); k.box(0xbfe6f5, [3.8, 0.42, 1.46], [0, 1.14, 0]); k.box(0xf2b632, [3.95, 0.12, 1.54], [0, 1.41, 0]); for (const x of [-1.85, -0.95, -0.05, 0.85, 1.8]) for (const z of [-0.74, 0.74]) k.box(0xf2b632, [0.14, 0.44, 0.04], [x, 1.14, z]); k.box(0x3d4350, [0.1, 0.16, 1.5], [1.98, 0.22, 0]); for (const z of [-0.5, 0.5]) k.box(0xfff3da, [0.05, 0.16, 0.24], [1.97, 0.5, z]); k.box(0xa8623a, [1.2, 0.3, 0.9], [-0.9, 1.6, 0]); k.box(0x2f8f9d, [0.6, 0.26, 0.7], [0.3, 1.58, 0.1]);
    } else if (kind === 'digger') {
      k.box(0x3d4350, [3.1, 0.34, 1.5], [0, 0.14, 0]); k.box(0xf2a51f, [1.9, 0.6, 1.5], [-0.45, 0.6, 0]); k.box(0xf2a51f, [0.9, 1, 0.75], [0.35, 1.2, -0.34]); k.box(glass, [0.6, 0.5, 0.79], [0.42, 1.36, -0.34]); k.box(0x3d4350, [0.5, 0.5, 1.2], [-1.3, 0.9, 0]); k.rod(0xf2a51f, [0.4, 0.9, 0.35], [1.6, 1.9, 0.35], 0.13); k.rod(0xf2a51f, [1.6, 1.9, 0.35], [2.25, 0.9, 0.35], 0.11); k.box(0x6f7f96, [0.5, 0.45, 0.8], [2.2, 0.68, 0.35]); k.rod(0xc9ced6, [0.6, 0.7, 0.35], [1.3, 1.5, 0.35], 0.05);
    } else if (kind === 'hauler') {
      const body = 0x7a4fb0; k.box(0x4a4f5c, [3.5, 0.2, 1.3], [0, 0.2, 0]); k.box(body, [0.95, 1.15, 1.6], [1.3, 0.88, 0]); k.box(0xfff3da, [1.05, 0.08, 1.7], [1.3, 1.5, 0]); k.box(glass, [0.03, 0.42, 1.3], [1.79, 1.08, 0]); for (const z of [-0.81, 0.81]) k.box(glass, [0.5, 0.38, 0.02], [1.35, 1.08, z]); k.box(0x3d4350, [0.12, 0.22, 1.6], [1.82, 0.3, 0]);
      k.box(0x8d5a34, [2.45, 0.14, 1.6], [-0.5, 0.38, 0]); for (const x of [-1.25, -0.5, 0.25]) k.add(new THREE.CylinderGeometry(0.52, 0.52, 1.5, 12), x === -0.5 ? 0xf2b632 : 0xe4572e, [x, 0.98, 0], [Math.PI / 2, 0, 0]); for (const x of [-1.25, -0.5, 0.25]) for (const z of [-0.5, 0.5]) k.add(new THREE.CylinderGeometry(0.54, 0.54, 0.09, 12), 0xfff3da, [x, 0.98, z], [Math.PI / 2, 0, 0]);
    } else {
      const body = 0xf08a24; k.box(0x4a4f5c, [2.5, 0.16, 1.15], [0, 0.12, 0]); k.box(body, [0.85, 0.78, 1.36], [0.82, 0.58, 0]); k.box(body, [0.66, 0.42, 1.28], [0.76, 1.14, 0]); k.box(glass, [0.03, 0.34, 1.1], [1.1, 1.13, 0]); for (const z of [-0.65, 0.65]) k.box(glass, [0.44, 0.28, 0.02], [0.78, 1.14, z]);
      k.box(0xfff3da, [0.72, 0.06, 1.36], [0.76, 1.37, 0]); k.box(0xf4efe4, [0.05, 0.16, 0.24], [1.26, 0.5, -0.45]); k.box(0xf4efe4, [0.05, 0.16, 0.24], [1.26, 0.5, 0.45]); k.box(0x3d4350, [0.1, 0.18, 1.4], [1.27, 0.2, 0]); k.box(0x8d5a34, [1.55, 0.12, 1.36], [-0.45, 0.26, 0]); for (const z of [-0.65, 0.65]) k.box(0xa86d3f, [1.55, 0.36, 0.07], [-0.45, 0.48, z]); k.box(0xa86d3f, [0.07, 0.36, 1.36], [-1.2, 0.48, 0]);
      k.box(0xd9a35c, [0.62, 0.55, 0.62], [-0.78, 0.6, 0.25]); k.box(0xc98f49, [0.55, 0.5, 0.55], [-0.15, 0.58, -0.28]); k.box(0xe2b673, [0.42, 0.4, 0.42], [-0.72, 0.52, -0.4]);
    }
    const body = k.mesh(), wheels = [0, 1, 2, 3].map(() => { const t = new Kit(), side = [Math.PI / 2, 0, 0]; t.add(new THREE.CylinderGeometry(r, r, 0.28, 14), 0x2c2f38, [0, 0, 0], side); t.add(new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.3, 6), 0xf3e6c8, [0, 0, 0], side); const m = t.mesh(); this.scene.add(m); return m; }); this.scene.add(body); return { body, wheels, r, spin: 0 };
  }
  poseCar(m, c, steer = 0, roll = 0) {
    const p = i => V(c[i].x, c[i].y, c[i].z), f = p(0).add(p(1)).sub(p(2)).sub(p(3)).normalize(), s = p(1).add(p(3)).sub(p(0)).sub(p(2)).normalize(), u = s.clone().cross(f).normalize(), z = f.clone().cross(u); m.spin -= roll / m.r;
    const M = new THREE.Matrix4().makeBasis(f, u, z), q = new THREE.Quaternion().setFromRotationMatrix(M); m.body.quaternion.copy(q); m.body.position.copy(p(0).add(p(1)).add(p(2)).add(p(3)).multiplyScalar(0.25));
    m.wheels.forEach((w, i) => { w.position.copy(p(i)); w.quaternion.copy(q); if (i < 2) w.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(UP, -steer)); w.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), m.spin)); });
  }
  // Drifting rocks, moved as far as the simulation says
  drift(offset) { for (const o of this.rocks) { const a = o.userData.at, d = offset?.[o.userData.drift] || [0, 0, 0]; o.position.set(a[0] + d[0], a[1] + d[1], a[2] + d[2]); } }
  float(o, n) { o.position.set(n.x, n.y + 0.72, n.z); }

  // ----- the bridge -----
  clear(g) { for (const o of [...g.children]) { g.remove(o); if (o.userData.own) o.geometry.dispose(); if (o.userData.mine !== false) o.material.dispose?.(); } }
  rod(m, color, mat) { const o = new THREE.Mesh(isThin(m) ? ROD : BOX, mat || solid(color)); o.castShadow = true; o.receiveShadow = true; return o; }
  lay(o, m, a, b, r = THIN[m] || (m === 'steel' ? 0.13 : 0.16)) { const d = V(b.x - a.x, b.y - a.y, b.z - a.z), L = d.length() || 1e-3; o.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); o.scale.set(r, L, r); o.quaternion.setFromUnitVectors(UP, d.divideScalar(L)); }
  // A road panel as planks, so that it can twist. Made again every frame from its four corners
  plank(o, [a, b, c, d]) {
    const n = 5, lift = 0.02, thick = 0.14; let g = o?.geometry; if (!o) { g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 36 * 3), 3)); o = new THREE.Mesh(g, solid(COLOR.road)); o.userData.own = true; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; }
    const P = g.attributes.position.array, at = (u, v, k) => [0, 1, 2].map(i => { const q = 'xyz'[i]; return (a[q] * (1 - v) + b[q] * v) * (1 - u) + (c[q] * (1 - v) + d[q] * v) * u + (i === 1 ? k : 0); }); let w = 0; const put = (...v) => { for (const p of v) { P[w++] = p[0]; P[w++] = p[1]; P[w++] = p[2]; } }, quad = (p, q, r, s) => put(p, q, r, p, r, s);
    for (let i = 0; i < n; i++) { const u0 = i / n + 0.012, u1 = (i + 1) / n - 0.012, [A, B, D, E] = [[u0, 0], [u0, 1], [u1, 1], [u1, 0]].map(([u, v]) => at(u, v, lift)), [a2, b2, d2, e2] = [[u0, 0], [u0, 1], [u1, 1], [u1, 0]].map(([u, v]) => at(u, v, lift - thick)); quad(A, B, D, E); quad(e2, d2, b2, a2); quad(a2, b2, B, A); quad(b2, d2, D, B); quad(d2, e2, E, D); quad(e2, a2, A, E); }
    g.attributes.position.needsUpdate = true; return o;
  }
  setDesign(d, { broke, shy } = {}) {
    this.clear(this.bridge); this.items = []; const J = i => d.joints.get(i);
    for (const b of d.beams) { const o = this.rod(b.m, COLOR[b.m]); this.lay(o, b.m, J(b.a), J(b.b)); this.add(o, 'beam', b); if (b.m === 'balloon') { const q = balloon(b.id); this.bridge.add(q); this.items.at(-1).ball = q; this.float(q, J(b.b)); } }
    this.hubs = []; const used = new Map(); for (const b of d.beams) for (const i of b.m === 'balloon' ? [b.a] : [b.a, b.b]) used.set(i, Math.max(used.get(i) || 0, isThin(b.m) ? 0.09 : 0.14)); for (const [i, r] of used) { const o = new THREE.Mesh(HUB, solid(0x5a4636)), j = J(i); o.scale.setScalar(r); o.position.set(j.x, j.y, j.z); o.castShadow = true; this.bridge.add(o); this.hubs.push([i, o]); }
    for (const p of d.panels) this.add(this.plank(null, [p.al, p.ar, p.bl, p.br].map(J)), 'panel', p);
    if (broke) { const it = this.items.find(i => i.id === broke.id); if (it) { it.o.material.color.set(0xff2a1a); it.o.material.emissive.set(0xb01208); } } if (!shy) this.paintMarks(d);
  }
  add(o, kind, piece) { this.bridge.add(o); this.items.push({ o, kind, id: piece.id, m: piece.m || 'road' }); }
  // During a test: where everything has moved to, coloured by how close it is to breaking
  follow(sim) {
    if (sim.blown) for (const [, o] of this.hubs) o.visible = false; for (const [i, o] of this.hubs) { const n = sim.at.get(i); o.position.set(n.x, n.y, n.z); }
    sim.pieces.forEach((p, i) => { const it = this.items[i]; if (!it) return; if (it.ball) this.float(it.ball, p.nodes[1]); if (p.broken) { if (p.whole) { this.lay(it.o, p.m, ...p.whole); if (it.ball) this.float(it.ball, { x: p.whole[1].x, y: p.whole[1].y + sim.since * 4, z: p.whole[1].z }); return; } if (p.kind === 'beam') { if (!it.half) { it.half = this.rod(p.m, 0x000000, it.o.material); it.half.userData.mine = false; this.bridge.add(it.half); } this.lay(it.o, p.m, ...p.halves[0]); this.lay(it.half, p.m, ...p.halves[1]); } else this.plank(it.o, p.halves); return; }
      if (p.kind === 'beam') this.lay(it.o, p.m, ...p.nodes); else this.plank(it.o, p.nodes); it.show = (it.show || 0) + (p.stress - (it.show || 0)) * 0.3; it.o.material.color.copy(this.plain ? C.set(COLOR[p.m]) : stressed(it.show)); });
    while (this.balls.length < sim.balls.length) { const q = new Kit(); q.add(new THREE.IcosahedronGeometry(0.45, 1), 0xffb13d); const o = q.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, emissive: 0xff7a1a, emissiveIntensity: 0.9 })), t = new THREE.Mesh(new THREE.ConeGeometry(0.36, 3.2, 8).translate(0, 1.9, 0), new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.5, depthWrite: false })); o.add(t); this.scene.add(o); this.balls.push(o); }
    this.balls.forEach((o, i) => { const b = sim.balls[i]; o.visible = !!b; if (b) { o.position.set(b.n.x, b.n.y, b.n.z); o.children[0].visible = !b.hit; } });
    if (this.ship) { const p = sim.ship(); this.ship.visible = !!p; if (p) this.ship.position.set(...p); } this.gust = sim.gust; this.shake = sim.shake;
  }

  // ----- marks -----
  paintMarks(d, tool = this.tool, chosen = this.chosen, reach = 0) {
    const c = reach && d.joints.get(chosen), out = j => c && Math.hypot(j.x - c.x, j.y - c.y, j.z - c.z) > reach + 0.02;      // joints the next piece cannot reach are small and faint
    this.tool = tool; this.chosen = chosen; this.clear(this.marks); this.grips = [];
    if (tool === 'road') for (const r of d.rows) { const c = d.centre(r.id), uses = d.panels.filter(p => p.a === r.id || p.b === r.id).length, open = r.fixed ? !uses : uses < 2; const o = new THREE.Mesh(new THREE.CylinderGeometry(open ? 0.34 : 0.17, open ? 0.34 : 0.17, 0.05, 20), ghostly(r.id === chosen ? 0xff7a1a : open ? 0xffd34d : 0xffffff, open || r.id === chosen ? 0.95 : 0.6)); o.position.set(c.x, c.y + 0.12, c.z); o.renderOrder = 6; o.userData.own = true; this.marks.add(o); if (open) { const q = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.04, 24), ghostly(0x2b2540, 0.9)); q.position.set(c.x, c.y + 0.1, c.z); q.renderOrder = 5; q.userData.own = true; this.marks.add(q); } this.grips.push({ row: r.id, p: c, open }); }
    const moves = new Set((this.level.drift || []).flatMap(g => g.ids));      // anchors on a rock that drifts are purple, steady ones red
    if (tool !== 'road' && tool !== 'erase' && tool !== 'look') for (const j of d.joints.values()) { const on = j.id === chosen, no = out(j), o = new THREE.Mesh(new THREE.IcosahedronGeometry(on ? 0.26 : no ? 0.08 : j.fixed ? 0.19 : 0.14, 1), ghostly(on ? 0xffd34d : moves.has(j.id) ? 0x9a3ff0 : j.fixed ? 0xe4432f : 0xffffff, no ? 0.3 : j.fixed || on ? 0.95 : 0.85)); o.position.set(j.x, j.y, j.z); o.renderOrder = 5; o.userData.own = true; this.marks.add(o); }
  }
  sketch(list, good = true) {
    this.clear(this.draft); for (const s of list) { if (s.quad) { const o = this.plank(null, s.quad); o.material.dispose(); o.material = ghostly(good ? 0xffd34d : 0xe02f24, 0.7); o.castShadow = false; this.draft.add(o); continue; } const o = this.rod(s.m, 0, ghostly(good ? 0xffd34d : 0xe02f24, 0.8)); this.lay(o, s.m, s.a, s.b, isThin(s.m) ? 0.07 : 0.17); o.castShadow = false; o.renderOrder = 6; const e = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), ghostly(0xffffff, 0.95)); e.userData.own = true; e.position.set(s.b.x, s.b.y, s.b.z); e.renderOrder = 7; if (s.m === 'balloon') { const q = balloon(0); this.float(q, s.b); this.draft.add(q); } this.draft.add(o, e); }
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
  setCube(list) { this.cube.geometry.dispose(); this.cube.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); }
  // The grid sheet: a plane through p, spanned by u and v
  showSheet(s) { this.sheet.visible = !!s; if (!s) return; this.sheet.position.set(s.p.x, s.p.y, s.p.z); this.sheet.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(...s.u), V(...s.u).cross(V(...s.v)).negate(), V(...s.v))); }
  paintPiece(it, color) { if (this.lit && this.lit.o.material) this.lit.o.material.emissive?.set(0); this.lit = it; if (it) it.o.material.emissive.set(color); }

  // Bits that fly off where something hits or breaks
  puff(at, n = 10, color = 0xfff0d0, size = 0.2) { for (let i = 0; i < n; i++) { const o = new THREE.Mesh(HUB, new THREE.MeshBasicMaterial({ color, transparent: true })); o.scale.setScalar(size * (0.5 + Math.random())); o.position.set(at.x, at.y, at.z); this.scene.add(o); this.fx.push({ o, v: V(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).multiplyScalar(7), t: 0 }); } }
  // The pieces of a worked bridge, each with the number of its material
  setHint(d, mats, colors) {
    this.hints.traverse(o => { if (o !== this.hints) { if (o.geometry && o.geometry !== ROD && o.geometry !== BOX && !o.isSprite) o.geometry.dispose(); o.material?.map?.dispose?.(); o.material?.dispose?.(); } }); this.hints.clear(); if (!d) return; const J = i => d.joints.get(i);
    for (const p of d.panels) { const o = this.plank(null, [p.al, p.ar, p.bl, p.br].map(J)); o.material.dispose(); o.material = ghostly(0xffffff, 0.22); o.castShadow = false; this.hints.add(o); }
    const tags = {}; for (const b of d.beams) { const i = mats.indexOf(b.m), c = colors[i % colors.length], o = this.rod(b.m, 0, ghostly(c, 0.65)), a = J(b.a), e = J(b.b); this.lay(o, b.m, a, e, isThin(b.m) ? 0.045 : 0.08); o.castShadow = false; o.renderOrder = 3; this.hints.add(o);
      if (!tags[i]) { const q = document.createElement('canvas'); q.width = q.height = 64; const x = q.getContext('2d'); x.fillStyle = c; x.beginPath(); x.arc(32, 32, 28, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = '800 38px Nunito, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(i + 1, 32, 35); tags[i] = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(q), depthTest: false, transparent: true, sizeAttenuation: false }); } const s = new THREE.Sprite(tags[i]); s.scale.setScalar(0.026); s.position.set((a.x + e.x) / 2, (a.y + e.y) / 2, (a.z + e.z) / 2); s.renderOrder = 9; this.hints.add(s); }
    for (const q of d.splits) { const j = J(q.j), o = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 1), ghostly(0xd6336c, 0.9)); o.position.set(j.x, j.y, j.z); this.hints.add(o); }
  }
  pick(ids, color = 0x1b6fc4) { for (const i of this.items) i.o.material.emissive?.set(ids?.has(i.id) ? color : 0); }

  // ----- looking -----
  size() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.75 : 2)); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.w = w; this.h = h; this.frameIn(this.in || [0, 0]); }
  // top and bottom: pixels covered by the panels, so that the middle of the view is the middle of what can be seen
  frameIn([top, bottom]) { this.in = [top, bottom]; const open = this.h - top - bottom, a = this.w / open; this.fit = Math.max(1, 1.28 / a) * this.h / open * 0.97; this.cam.setViewOffset(this.w, this.h, 0, (bottom - top) / 2, this.w, this.h); this.cam.updateProjectionMatrix(); }
  reset(n = 0) { this.seen = n; this.home = this.level.views[n]; const t = Math.round((this.goal.az - this.home.az) / 6.2832) * 6.2832; this.goal = { ...this.home, az: this.home.az + t }; delete this.goal.name; if (n && n === this.level.views.length - 1 && this.w < this.h) this.goal.d *= 1.2; }
  turn(dx, dy, k = 1) { this.goal.az -= dx * 0.006 * k; this.goal.el = Math.max(-1.45, Math.min(1.5, this.goal.el + dy * 0.005 * k)); }
  hold() { const g = this.goal; const [x, , z, w] = this.level.sun, e = w + 10; g.x = Math.max(x - e, Math.min(x + e, g.x)); g.y = Math.max(-14, Math.min(20, g.y)); g.z = Math.max(z - e, Math.min(z + e, g.z)); }
  // Flies over the ground the way the camera faces: side and ahead in metres, and straight up
  fly(side, ahead, up) { const g = this.goal, s = Math.sin(g.az), c = Math.cos(g.az); g.x += c * side - s * ahead; g.z += -s * side - c * ahead; g.y += up; this.hold(); }
  pan(dx, dy) { const k = 2 * Math.tan(this.cam.fov / 360 * Math.PI) * this.goal.d * this.fit / this.h, q = this.cam.quaternion, r = V(1, 0, 0).applyQuaternion(q), u = V(0, 1, 0).applyQuaternion(q), g = this.goal; for (const a of ['x', 'y', 'z']) g[a] += (-r[a] * dx + u[a] * dy) * k; this.hold(); }
  zoom(k) { this.goal.d = Math.max(3, Math.min(80, this.goal.d * k)); }
  place() { const n = this.now, d = n.d * this.fit; this.scene.fog.near = Math.max(60, d * 1.15); this.scene.fog.far = this.scene.fog.near + 120; this.cam.position.set(n.x + Math.sin(n.az) * Math.cos(n.el) * d, n.y + Math.sin(n.el) * d, n.z + Math.cos(n.az) * Math.cos(n.el) * d); this.cam.lookAt(n.x, n.y, n.z); this.cam.updateMatrixWorld(); }
  screen(p) { const v = V(p.x, p.y, p.z).project(this.cam); return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h, z: v.z }; }
  aim(x, y) { this.ray.setFromCamera({ x: x / this.w * 2 - 1, y: 1 - y / this.h * 2 }, this.cam); return this.ray; }
  on(x, y, s) { const n = V(...s.u).cross(V(...s.v)), p = new THREE.Plane().setFromNormalAndCoplanarPoint(n, V(s.p.x, s.p.y, s.p.z)); return this.aim(x, y).ray.intersectPlane(p, V()); }
  hit(x, y) { const near = (this.aim(x, y), this.ray.intersectObjects(this.items.map(i => i.o), false)[0]); if (near) return this.items.find(i => i.o === near.object); let best = null, top = coarse ? 20 : 10; for (const i of this.items) if (i.kind === 'beam') { const o = i.o, h = V(0, o.scale.y / 2, 0).applyQuaternion(o.quaternion), a = this.screen(o.position.clone().sub(h)), b = this.screen(o.position.clone().add(h)), dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x - a.x - dx * t, y - a.y - dy * t); if (d < top) { top = d; best = i; } } return best; }
  // Scenery that would come between the camera and the bridge is left out
  live(dt) {
    this.time += dt; const g = this.gust || 0; for (const s of this.streaks) { if (s.up) { const k = (s.k + this.time * 0.35) % 1; s.o.position.set(s.x, -9 + k * 14, s.z); s.o.material.opacity = Math.sin(k * Math.PI) * 0.5; } else { const k = (s.k + this.time * (0.05 + g * 1.1)) % 1; s.o.position.copy(s.at).addScaledVector(s.wind, (k - 0.5) * 26); s.o.material.opacity = Math.sin(k * Math.PI) * (0.07 + g * 0.6); } }
    this.fx = this.fx.filter(f => { f.t += dt; f.v.y -= 9 * dt; f.o.position.addScaledVector(f.v, dt); f.o.material.opacity = 1 - f.t / 1.1; if (f.t < 1.1) return true; this.scene.remove(f.o); f.o.material.dispose(); return false; });
  }
  calmDown() { this.gust = this.shake = 0; if (this.ship) this.ship.visible = false; for (const o of this.balls) o.visible = false; }
  draw(dt) { this.live(dt); const k = 1 - Math.exp(-dt * 12); for (const a in this.now) this.now[a] += (this.goal[a] - this.now[a]) * k; this.clouds.rotation.y += dt * 0.004; this.place(); if (this.shake > 0.05) { const t = this.time; this.cam.position.x += Math.sin(t * 41) * this.shake * 0.12; this.cam.position.y += Math.sin(t * 53) * this.shake * 0.1; } this.sizeArrows(); const n = V(this.now.x, this.now.y, this.now.z).distanceTo(this.cam.position) * 0.95 + 5; for (const o of this.far) o.visible = o.getWorldPosition(AT).distanceTo(this.cam.position) > n; this.r.render(this.scene, this.cam); }
}
