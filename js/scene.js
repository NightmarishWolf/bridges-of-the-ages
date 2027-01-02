// Everything you see: landscape, water, bridge, vehicles, camera.
import * as THREE from '../vendor/three.module.min.js';
import { MATERIALS, isRoad, VEHICLES, poses, spot, hinged, groundProfile, groundY, beamLength, upright, key, openJoints, isBare, clearance, impact, drift, shipZ, shipSize, wiring, surge, surgeAge, TORRENT, SKY, ageAt } from './physics.js';
import { machines } from './movers.js';
import { Kit, props, rng, shade, SIDE, sidesOf, beamMesh, roadAge, sliced, crossbar, pistonRod, pieceMaterial, pieceColor, vehicleModel, shipModel, catapultModel, cannonModel, flagModel, broomModel, flat } from './models.js';
import { BROOMS } from './brooms.js';
import { Ground, piece, stand } from './stand.js';
import { LOOK, LANDMARK, setPieces, skyline } from './scenery.js';
import { Blast } from './blast.js';
import './vehicles.js';

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// The colours of the numbers in a hint, in the order of the material buttons. They are made to differ from each other, unlike the materials' own
// How close the camera gets, in metres before the bridge
const CLOSE = 3.5;
export const SLOTS = ['#4d5763', '#1f66cf', '#c2540a', '#25803a', '#8e3fc4', '#c72c48', '#0b7f86', '#b3197f', '#806200', '#3b3fae'];
// The numbers 1 to 32 on rounded squares with a white edge, 8 in a row: white where red is 1, the material's colour where it is 0
function digits() {
  const c = document.createElement('canvas'), S = 64; c.width = S * 8; c.height = S * 4; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let i = 0; i < 32; i++) { const X = i % 8 * S, Y = Math.floor(i / 8) * S; x.fillStyle = '#fff'; x.beginPath(); x.roundRect(X + 3, Y + 3, S - 6, S - 6, 16); x.fill(); x.fillStyle = '#000'; x.beginPath(); x.roundRect(X + 9, Y + 9, S - 18, S - 18, 11); x.fill(); x.fillStyle = '#fff'; x.font = `900 ${i < 9 ? 44 : 34}px sans-serif`; x.fillText(i + 1, X + S / 2, Y + S / 2 + 3); }
  const t = new THREE.CanvasTexture(c); t.flipY = false; return t;
}
const FRONT = 3.4, frontPlane = () => [new THREE.Plane(new THREE.Vector3(0, 0, -1), FRONT)];
// Pieces on one side only get a line in these colours while building; the same as on the button
const NEAR = 0xff5fae, FAR = 0x3fd0ff;

export class View {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.r.localClippingEnabled = true; this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.12;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(28, 1, 0.5, 400);
    this.now = { az: 0, el: 0.12, zoom: 1, x: 0, y: 0, d: 30 };
    this.goal = { ...this.now };
    this.ray = new THREE.Raycaster();
    this.world = new THREE.Group(); this.bridge = new THREE.Group(); this.marks = new THREE.Group(); this.fx = new THREE.Group();
    this.scene.add(this.world, this.bridge, this.marks, this.fx);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1.5);
    this.sun = new THREE.DirectionalLight(0xffffff, 3.1);
    this.sun.castShadow = true; this.sun.shadow.mapSize.setScalar(matchMedia('(pointer: coarse)').matches ? 1024 : 2048); this.sun.shadow.normalBias = 0.05; this.sun.shadow.bias = -0.0004;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.pieces = new Map(); this.bars = new Map(); this.t = 0; this.bits = [];
    this.inset = { left: 0, right: 0, bottom: 0, top: 0 };
  }

  // ----- level -----
  setLevel(level) {
    this.blast?.dispose(); this.blast = null; this.level = level; const L = this.look = LOOK[level.age];
    for (const g of [this.world, this.bridge, this.marks, this.fx]) { g.traverse(o => { if (o.geometry && o.geometry !== this.shared && o.geometry !== this.steamGeo && o.geometry !== this.bitGeo) o.geometry.dispose(); }); g.clear(); }
    this.pieces.clear(); this.bars.clear(); this.barsFor = null; this.bits = []; this.vehicles = []; this.links = []; this.twins = null; this.discs = [];
    const c = document.createElement('canvas'); c.width = L.stars ? 512 : 4; c.height = L.stars ? 512 : 256;
    const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, c.height);
    L.sky.forEach((s, i) => gr.addColorStop([0, 0.32, 0.62][i], s)); x.fillStyle = gr; x.fillRect(0, 0, c.width, c.height);
    if (L.stars) for (let i = 0, R = rng(5); i < 260; i++) { x.fillStyle = `rgba(255,255,255,${0.35 + R() * 0.65})`; const s = R() < 0.12 ? 2 : 1; x.fillRect(R() * 512, R() * 330, s, s); }
    this.scene.background?.dispose?.();
    this.scene.background = new THREE.CanvasTexture(c); this.scene.background.colorSpace = THREE.SRGBColorSpace;
    this.scene.fog = new THREE.Fog(L.fog, 48, 150);
    this.sun.color.set(L.sun); this.hemi.color.set(L.ambient[0]); this.hemi.groundColor.set(L.ambient[1]);
    const W = level.gap, m = W / 2;
    this.sun.position.set(m - 14, 26, 17); this.sun.target.position.set(m, -1, -2);
    this.long = W > 48; this.big = W > 200; this.cam.far = this.big ? 1600 : 400; const s = this.sun.shadow.camera, e = this.long ? 42 : W / 2 + 15; Object.assign(s, { left: -e, right: e, top: e, bottom: -e, near: 1, far: this.long ? 110 : 80 }); s.updateProjectionMatrix();
    this.water = level.water ?? -5; this.profile = groundProfile(level, false); this.solid = groundProfile(level);
    this.buildLand(); this.buildProps(); this.buildMarks();
    this.placeVehicles(); this.calm();
    this.frame('build', true);
  }

  river(z) { const d = Math.max(0, -z - 5); return Math.sin(d * 0.11) * 6 * smooth(0, 16, d); }
  noise(x, z) { return Math.sin(x * 0.21 + z * 0.13) * 0.5 + Math.sin(x * 0.09 - z * 0.17 + 2) * 0.6 + Math.sin(x * 0.4 + z * 0.33 + 1) * 0.22; }
  // height at river-relative u (0 = left bank edge)
  height(u, z) {
    const W = this.level.gap, y = groundY(this.profile, u), away = Math.max(-u, u - W);
    if (away <= 0) return y;
    const back = smooth(4, 30, -z);
    const jag = this.look.jag && away > 3.5 && z < -4 ? (v => Math.floor(v / 1.7) * 1.7 + ((v / 1.7 % 1) > 0.82 ? 0.9 : 0) + Math.sin(u * 0.8 + z) * 0.35) : v => v;      // broken into slanted steps in the Void
    const hill = this.hill ?? this.look.hill, g = u + (this.off || 0);        // the world map joins stretches of land, so its hills use world positions
    return y + jag(smooth(1.5, 14, away) * back * hill * 0.55 * (1 + this.noise(g, z)) + smooth(3, 9, away) * smooth(3.5, 9, -z) * (0.5 + this.noise(g * 2, z * 2) * 0.5));
  }

  // Stands a piece of scenery on the land, a little further on where the bank of this river, or on the map the next one, falls away under it
  plant(k, f, u, z, a, R) { const dir = u < this.level.gap / 2 ? -1 : 1; return stand(k, piece(f, a, R), this.turf, n => [u + dir * (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 0.5 + this.river(z), z], { floor: this.water, base: shade(this.look.rock, 0.9) }); }
  // The lowest land under something w wide, which is the river bed where it stands in the water. Past the edges of the land it goes by the nearest land
  foot(x, z, w) { let y = Infinity; for (const a of [-0.5, 0, 0.5]) for (const b of [-0.5, 0, 0.5]) { const q = this.turf.at(x + a * w, Math.max(-74, z + b * w)); if (q !== null) y = Math.min(y, q); } return y === Infinity ? this.water : y; }

  // Cuts the land into small triangles near a side road, moves those to fit it, and leaves the rest alone. An edge is cut by its own length
  // and place only, so that the triangles on both sides of it agree
  reshape(pos, col, { near, lift }, tri) {
    const old = pos.splice(0), tint = col.splice(0), memo = new Map(), long = (a, b) => { const id = a < b ? a + '|' + b : b + '|' + a; let v = memo.get(id); if (v === undefined) { const L = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); v = false; if (L > 0.9) for (let i = 0, n = Math.ceil(L); i <= n && !v; i++) v = near(a[0] + (b[0] - a[0]) * i / n, a[2] + (b[2] - a[2]) * i / n); memo.set(id, v); } return v; };
    const cut = (T, C, deep) => {
      const far = T.map((p, i) => Math.hypot(...p.map((v, j) => v - T[(i + 1) % 3][j]))), e = far.indexOf(Math.max(...far));
      if (!T.some((p, i) => long(p, T[(i + 1) % 3]))) { if (!deep) { pos.push(...T.flat()); col.push(...C); } else { const M = T.map(([x, y, z]) => [x, lift(x, y, z), z]); if (M.every((p, i) => Math.abs(p[1] - T[i][1]) < 0.01)) { pos.push(...M.flat()); col.push(...C); } else tri(...M, undefined, 0.6, 0.99); } return; }
      const a = T[e], b = T[(e + 1) % 3], c = T[(e + 2) % 3], m = [0, 1, 2].map(i => (a[i] + b[i]) / 2); cut([a, m, c], C, 1); cut([m, b, c], C, 1);
    };
    for (let i = 0; i < old.length; i += 9) cut([0, 3, 6].map(j => old.slice(i + j, i + j + 3)), tint.slice(i, i + 9), 0);
    this.turf = new Ground(pos.slice());
  }

  buildLand() {
    const { level, look: L } = this, W = level.gap, R = rng(level.gap * 31 + level.name.length), w = this.water;
    const yR = level.yR || 0, cliff = (y, k) => y + (w - 0.4 - y) * k;
    const us = [];
    const steps = [1.4, 3, 5, 7.5, 10.5, 14, 18.5, 24, 31, 40, 52, 70], [spanL, spanR] = this.span || [70, 70], reach = m => [...steps.filter(d => d < m - 0.8), m], off = this.off || 0;
    for (const d of reach(spanL).reverse()) us.push([-d, 0]);
    if (level.cliffs) { const { l, r } = level.cliffs; us.push([0, 0], ...l); for (let u = Math.ceil(l.at(-1)[0]) + 2; u < W - r.at(-1)[0] - 1.5; u += 4) us.push([u, w - 1.8]); us.push(...r.map(([o, y]) => [W - o, y]).reverse(), [W, yR]); }
    else {
      for (const k of [0, 0.3, 0.62, 1]) us.push([k * 0.2, cliff(0, k)]);
      us.push([1.4, w - 1.8]); for (let u = 3.4; u < W - 2.6; u += 2.2) us.push([u, w - 1.8]); us.push([W - 1.4, w - 1.8]);
      for (const k of [1, 0.62, 0.3, 0]) us.push([W - k * 0.2, cliff(yR, k)]);
    }
    for (const d of reach(spanR)) us.push([W + d, yR]);
    const zs = [FRONT, 1.5, -1.5, -3.2, -5, -7.5, -10.5, -14, -18, -23, -29, -37, -47, -60, -78];
    const P = zs.map((z, j) => us.map(([u, y0]) => {
      const isCliff = u > 0 && u < W && y0 > w - 0.5, bank = u <= 0 || u >= W, far = -z / 20;
      let y = bank ? this.height(u, z) : y0, x = u + this.river(z), zz = z;
      if (this.span && (u === -spanL || u === W + spanR)) return [x, y, zz];       // seams must meet
      if (j > 3) { zz += (R() - 0.5) * 1.6; if (isCliff || !bank) { x += (R() - 0.5) * (isCliff ? 1.1 : 0.5); y += (R() - 0.5) * 0.4; } else if (u < -1 || u > W + 1) { x += (R() - 0.5) * (this.span && Math.max(-u, u - W) < 3.5 ? 0.2 : 1.5); y += (R() - 0.5) * 0.5 * (1 + far); } }
      return [x, y, zz];
    }));
    const pos = [], col = [], A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3(), C = new THREE.Color(), D = new THREE.Color();
    // Colours are given as a pick from the age's look, so that the map can blend two ages (this.blend) corner by corner
    const tint = (pick, x) => { C.set(pick(L)); const t = this.blend?.at(x) || 0; return t ? C.lerp(D.set(pick(this.blend.look)), t) : C; };
    const tri = (a, b, c, pick, steep = 0.72, even) => {
      pos.push(...a, ...b, ...c);
      let glint = 1;
      if (pick === undefined) {
        A.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); B.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); N.crossVectors(A, B).normalize();
        const y = (a[1] + b[1] + c[1]) / 3, z = (a[2] + b[2] + c[2]) / 3;
        if (y < w - 0.3) pick = l => l.sand;
        else if (N.y < steep) { const n = Math.abs(Math.floor(y * 0.9 + 20)); pick = l => l.strata[n % l.strata.length]; }
        else pick = Math.abs(z) < 1.4 ? l => l.path : l => l.grass;
        glint = even || 0.93 + R() * 0.12;
      }
      for (const v of [a, b, c]) { tint(pick, v[0]).multiplyScalar(glint); col.push(C.r, C.g, C.b); }
    };
    for (let j = 1; j < zs.length; j++) for (let i = 1; i < us.length; i++) {
      const a = P[j - 1][i - 1], b = P[j - 1][i], c = P[j][i], d = P[j][i - 1];
      tri(a, b, c); tri(a, c, d);
    }
    this.turf = new Ground(pos.slice());
    if (this.shape) this.reshape(pos, col, this.shape(), tri);
    // Cut-away front with layers of earth
    const top = P[0], up = (yR > 1 ? -Math.ceil(yR / 1.25) : 0) - (L.jag ? 5 : 0), n = L.strata.length, warp = L.jag ? x => Math.sin((x + off) * 0.13) * 2.4 + Math.abs((x + off) * 0.21 % 2 - 1) * 2.2 : () => 0, layer = (x, k) => k === up ? 99 : warp(x) + 0.1 - k * 1.25 + Math.sin((x + off) * 0.33 + k * 1.7) * 0.28 + Math.sin((x + off) * 0.9 + k) * 0.09;
    const xs = []; for (let i = 1; i < top.length; i++) { const a = top[i - 1], b = top[i], n = Math.max(1, Math.ceil((b[0] - a[0]) / 2)); for (let q = 0; q < n; q++) xs.push([a, b, q / n, (q + 1) / n]); }
    const at = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    for (const [a, b, t0, t1] of xs) {
      const p = at(a, b, t0), q = at(a, b, t1);
      for (let k = up, deep = Math.max(20, Math.ceil(-w / 1.25) + (L.jag ? 9 : 3)); k < deep; k++) {
        const hi0 = Math.min(p[1], layer(p[0], k)), lo0 = Math.min(p[1], layer(p[0], k + 1)), hi1 = Math.min(q[1], layer(q[0], k)), lo1 = Math.min(q[1], layer(q[0], k + 1));
        if (hi0 - lo0 < 1e-4 && hi1 - lo1 < 1e-4) continue;
        const c = l => l.strata[(k % n + n) % n];
        tri([p[0], lo0, FRONT], [q[0], lo1, FRONT], [q[0], hi1, FRONT], c); tri([p[0], lo0, FRONT], [q[0], hi1, FRONT], [p[0], hi0, FRONT], c);
      }
      if (Math.max(p[1], q[1]) > w && (p[0] < -0.01 || p[0] >= W)) { const e = 0.17, z = FRONT + 0.02; tri([p[0], p[1] - e, z], [q[0], q[1] - e, z], [q[0], q[1], z], l => shade(l.grass, 0.9)); tri([p[0], p[1] - e, z], [q[0], q[1], z], [p[0], p[1], z], l => shade(l.grass, 0.9)); }
    }
    // Side walls where the land simply ends
    (this.walls || []).forEach((on, side) => { if (on) for (let j = 1; j < zs.length; j++) { const a = P[j - 1][side ? us.length - 1 : 0], b = P[j][side ? us.length - 1 : 0]; for (let k = 0; k < 18; k++) { const y0 = -k * 1.4, y1 = y0 - 1.4, top = k ? null : 1, A = [a[0], top ? a[1] : y0, a[2]], B = [b[0], top ? b[1] : y0, b[2]], D = [a[0], y1, a[2]], E = [b[0], y1, b[2]], c = l => l.strata[k % l.strata.length]; if (side) { tri(D, E, B, c); tri(D, B, A, c); } else { tri(E, D, A, c); tri(E, A, B, c); } } } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const land = new THREE.Mesh(g, flat); land.receiveShadow = true; land.castShadow = true; this.world.add(land);

    // Water: moving surface plus the cut face at the front
    const wet = tint(l => l.water, W / 2).getHex();
    const wm = new THREE.MeshStandardMaterial({ color: wet, transparent: true, opacity: 0.86, roughness: 0.22, metalness: 0.1, flatShading: true, emissive: wet, emissiveIntensity: L.glow || 0 });
    const wide = this.span ? 12 : 26, sg = new THREE.PlaneGeometry(W + wide, FRONT + 75, this.span ? 8 : Math.round((W + 26) / (W > 200 ? 3 : 1.3)), this.span ? 12 : level.flood ? 72 : 50); sg.rotateX(-Math.PI / 2); sg.translate(W / 2, w, (FRONT - 75) / 2);
    if (level.flood && !this.span) {         // foam is painted on, as a multiple of the water's own colour
      wm.vertexColors = true; sg.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(sg.attributes.position.count * 3).fill(1), 3)); this.foamy = false;
      this.froth = ((c, f) => [f.r / Math.max(c.r, 0.05), f.g / Math.max(c.g, 0.05), f.b / Math.max(c.b, 0.05)])(new THREE.Color(wet), new THREE.Color(0xf2fbfb));
    }
    this.surface = new THREE.Mesh(sg, wm); this.surface.receiveShadow = true; this.surface.userData.own = true; this.world.add(this.surface);
    if (this.span) { const p = sg.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setX(i, p.getX(i) + this.river(z)); if (z < FRONT - 0.1) p.setY(i, w + Math.sin(i * 2.4) * 0.06); } }
    const sh = new THREE.Shape(); sh.moveTo(0.18, w); sh.lineTo(0.2, w - 0.4); sh.lineTo(1.4, w - 1.8); sh.lineTo(W - 1.4, w - 1.8); sh.lineTo(W - 0.2, w - 0.4); sh.lineTo(W - 0.18, w);
    const face = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ color: shade(wet, 0.8), transparent: true, opacity: 0.8, roughness: 0.4 })); face.position.z = FRONT - 0.01; face.userData.own = true; this.world.add(face);

    // Rocks standing in the river
    const k = new Kit();
    for (const p of level.piers || []) if (p.edge) this.crag(k, p, R); else if (p.land) this.island(k, p, tint, R); else if (level.zones && !this.span) this.pillar(k, p, R); else {
      const h = p.top - (w - 1.9), n = Math.ceil(h / 1.1);
      for (let i = 0; i < n; i++) k.add(new THREE.CylinderGeometry(0.5, 0.53, h / n * 1.02, 8), shade(level.zones ? LOOK[ageAt(level, p.x)].rock : tint(l => l.rock, p.x).getHex(), (0.88 + R() * 0.2) * (level.zones ? this.gloom(p.top - h + h / n * (i + 0.5)) : 1)), [p.x + (i === n - 1 ? 0 : (R() - 0.5) * 0.12), w - 1.9 + h / n * (i + 0.5), 0], [0, Math.PI / 8, 0], [p.w * 1.08, 1, 3.7]);
    }
    for (const l of level.land || []) this.mass(k, l, R);
    const held = (x, y) => (level.land || []).some(({ p }) => p.some((a, i) => { const b = p[(i + 1) % p.length], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y) < 0.6; }));
    // Anchors above ground stand on tall stones
    for (const [x, y] of level.anchors) if (!held(x, y) && y > groundY(this.solid, x) + 0.6) for (const z of [-SIDE, SIDE]) {
      const y0 = groundY(this.solid, x, y);
      const post = { iron: [0x86623f, 0x6a4c30], medieval: [0xb3b0a6, 0x8f8c84], sail: [0x8a5a34, 0xe9d6a8], steam: [0x9c5238, 0x4d525a], electric: [0x6f5a56, 0xe0c9a4], modern: [0xd5d8d8, 0xe2553c], space: [0xdfe6f5, 0x35e0c2], future: [0xe6eef4, 0x5b63b8] }[ageAt(level, x)];
      if (this.floats(x)) continue;          // these float, see gates()
      if (post) { k.box(post[0], [0.55, y - y0 + 0.25, 0.55], [x, (y + y0) / 2, z]); k.box(post[1], [0.7, 0.2, 0.7], [x, y + 0.22, z]); k.box(post[1], [0.8, 0.3, 0.8], [x, y0 + 0.12, z]); if (z > 0) for (const h of [0.3, y - y0 - 0.1]) if (h > 2.8) k.box(post[0], [0.35, 0.35, SIDE * 2], [x, y0 + h, 0]); }
      else if (ageAt(level, x) === 'stone') props.menhir(k, x - 0.02, y0, z, y - y0 + 0.35, R);
      else { k.box(0xe6d8bb, [0.62, y - y0 + 0.2, 0.62], [x, (y + y0) / 2, z]); k.box(0xc4532f, [0.76, 0.2, 0.76], [x, y + 0.2, z]); k.box(0xcbb58c, [0.85, 0.3, 0.85], [x, y0 + 0.12, z]); }
    }
    this.current(k); this.gates(k); if (k.pos.length) this.world.add(k.mesh());
  }
  // The player's own floating anchors: a hover pad with a ring round it at each side of the bridge
  showPins() {
    const g = this.pinned ||= this.scene.add(new THREE.Group()).children.at(-1), pins = this.level.pins || [], now = JSON.stringify(pins); if (g.userData.now === now) return; g.userData.now = now;
    g.traverse(o => o.geometry?.dispose()); g.clear(); if (!pins.length) return; const k = new Kit(), glow = new Kit();
    for (const [x, y] of pins) for (const s of [-1, 1]) { const z = s * (SIDE + 0.36); k.box(0x4b3a78, [0.7, 0.46, 0.4], [x, y - 0.05, z]).add(new THREE.CylinderGeometry(0.34, 0.1, 0.5, 8), 0x2c2250, [x, y - 0.5, z]); glow.add(new THREE.TorusGeometry(0.56, 0.06, 6, 20), 0xff5fc8, [x, y, z]).add(new THREE.ConeGeometry(0.15, 0.7, 8), 0xff9fe0, [x, y - 1.05, z], [Math.PI, 0, 0]); }
    g.add(k.mesh(), new THREE.Mesh(glow.geo(), this.pinGlow ||= new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, fog: false })));
  }
  // Do anchors at x hang in the air on hover pads? All in the Far Future do, and those at a portal
  floats(x) { return this.level.age === 'future' || !!this.level.portals?.some(p => p.from[0] === x || p.to[0] === x); }
  // The Void swallows the light: rock gets darker on the way down
  gloom(y) { return 0.22 + 0.78 * smooth(this.water, this.water + 26, y); }
  // Live anchors sit on stacks of white insulators, live lines run along both sides of the bridge, and both glow
  current(k) {
    const { live = [], wires = [] } = this.level; if (!live.length && !wires.length) return; const g = new Kit();
    for (const [x, y] of live) for (const z of [-SIDE, SIDE]) { const s = Math.sign(z); for (let i = 0; i < 3; i++) k.rod(i % 2 ? 0xd9e6e2 : 0xffffff, [x, y, z + s * (0.24 + i * 0.13)], [x, y, z + s * (0.34 + i * 0.13)], 0.3 - i * 0.05, 0.3 - i * 0.05, 10); g.ball(0xffd83d, 0.17, [x, y, z + s * 0.68], 1, undefined, 1); }
    for (const [a, b, c, d] of wires) for (const z of [-SIDE, SIDE]) { const Z = z + Math.sign(z) * 0.02; g.rod(0xffd83d, [a, b, Z], [c, d, Z], 0.05, 0.05, 6); for (const [x, y] of [[a, b], [c, d]]) for (let i = 0; i < 3; i++) k.ball(0xffffff, 0.2, [x + (x < (a + c) / 2 ? 1 : -1) * (0.12 + i * 0.24), y, Z], [0.45, 1, 1], undefined, 1); }
    const m = new THREE.Mesh(g.geo(), new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, fog: false })); m.userData.own = true; this.world.add(m);
  }

  // Portals, one colour for each pair, and the hover pads that carry anchors in mid-air
  gates(k) {
    const { portals = [], anchors, age } = this.level; if (age !== 'future' && !portals.length) return; const glow = new Kit(), lit = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, fog: false }), at = new Set(portals.flatMap(p => [p.from, p.to]).map(String));
    for (const [x, y] of anchors) if (y > groundY(this.solid, x) + 0.6 && this.floats(x)) for (const s of [-1, 1]) {
      const z = s * (SIDE + (at.has(x + ',' + y) ? 0.62 : 0.36)); k.box(0xe6eef4, [0.75, 0.5, 0.42], [x, y - 0.05, z]); k.add(new THREE.CylinderGeometry(0.36, 0.12, 0.5, 8), 0x5b63b8, [x, y - 0.52, z]); glow.add(new THREE.ConeGeometry(0.17, 0.75, 8), 0x8ffcff, [x, y - 1.1, z], [Math.PI, 0, 0]); glow.box(0x8ffcff, [0.8, 0.07, 0.44], [x, y + 0.02, z]);
    }
    this.discs = [];
    const doors = this.big ? [...portals, { from: [this.level.gap + 15, this.level.yR || 0], to: [-16, 0] }] : portals;      // everyone comes out of one at the start, and leaves through one at the end
    for (const [i, p] of doors.entries()) for (const [end, [x, y]] of [p.from, p.to].entries()) {
      const c = [0xff5fc8, 0xffb52e, 0x7dff8a, 0x9a8bff][i % 4], H = 2.45, m = y + H - 0.35;
      for (const [r, t, q] of [[1, 0.16, 0xf3f7fa], [1.07, 0.1, 0x5b63b8]]) k.add(new THREE.TorusGeometry(H * r, t, 6, 28), q, [x, m, 0], [0, Math.PI / 2, 0], [0.76, 1, 1]); glow.add(new THREE.TorusGeometry(H * 0.94, 0.07, 6, 28), c, [x, m, 0], [0, Math.PI / 2, 0], [0.76, 1, 1]);
      for (const a of [0.7, 2.44, 3.84, 5.58]) k.box(0x5b63b8, [0.5, 0.55, 0.4], [x, m + Math.sin(a) * H * 1.04, Math.cos(a) * H * 0.8], [-a, 0, 0]);
      for (let n = 0; n < 2; n++) glow.add(new THREE.ConeGeometry(0.26, 0.42, 4), c, [x + (end ? 0.6 : -1.1) + n * 0.5, m + H + 0.55, 0], [0, 0, -Math.PI / 2]);
      // The veil: a disc with a spiral on it that turns
      const v = new Kit(), col = shade(c, 0.75); v.add(new THREE.CircleGeometry(1, 28), col, [0, 0, 0]); const veil = new THREE.Mesh(v.geo(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, fog: false }));
      const a = new Kit(); for (let arm = 0; arm < 4; arm++) for (let q = 0; q < 9; q++) { const f = t => { const r = 0.08 + t * 0.1, w = arm * Math.PI / 2 + t * 0.36; return [Math.cos(w) * r, Math.sin(w) * r, 0]; }; a.rod(0xffffff, f(q), f(q + 1), 0.022, 0.022, 4); }
      const spin = new THREE.Mesh(a.geo(), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).lerp(new THREE.Color(0xffffff), 0.45), transparent: true, opacity: 0.8, depthWrite: false, fog: false })); const g = new THREE.Group(); g.add(veil, spin); g.rotation.y = Math.PI / 2; g.scale.set(H * 0.76 * 0.94, H * 0.94, 1); g.position.set(x, m, 0); veil.userData.own = spin.userData.own = true; spin.userData.way = end ? -1 : 1; this.world.add(g); this.discs.push(spin);
    }
    if (glow.pos.length) { const o = new THREE.Mesh(glow.geo(), lit); o.userData.own = true; this.world.add(o); }
  }

  // A rock in the Void: a crooked stack of slanted blocks. The top is straight, because bridges stand on it
  pillar(k, p, R) {
    const w = this.water, rock = LOOK[ageAt(this.level, p.x)].rock, h = p.top - w + 1.9, n = Math.ceil(h / 2.1); let dx = 0, dz = 0;
    for (let i = n - 1; i >= 0; i--) {
      const y = w - 1.9 + h / n * (i + 0.5), low = n - 1 - i, c = shade(rock, (0.86 + R() * 0.24) * this.gloom(y)); if (low) { dx = Math.max(-0.45, Math.min(0.45, dx + (R() - 0.5) * 0.6)); dz += (R() - 0.6) * 0.5; }
      k.add(new THREE.CylinderGeometry(0.5 + low * 0.008, 0.52 + R() * 0.12 + low * 0.01, h / n * (low ? 1.12 : 1.02), low ? 5 + (R() * 3 | 0) : 8), c, [p.x + dx, y, dz], low ? [(R() - 0.5) * 0.16, R() * 3, (R() - 0.5) * 0.22] : [0, Math.PI / 8, 0], [p.w * (low ? 1.02 : 1.08), 1, 3.6]);
      if (low > 1 && R() < 0.4) k.box(shade(c, 1.1), [0.5 + R() * 0.8, 0.4 + R() * 1.4, 0.6 + R()], [p.x + dx + (R() < 0.5 ? -1 : 1) * 0.8, y, 0.6 + R() * 0.9], [R() * 0.6, R() * 3, (R() - 0.5) * 1.2]);
    }
  }
  // An island in the Void. Its sides follow p.edge: slants, ledges and spikes. The layers of earth are bent, some blocks have slipped sideways as in a broken picture, and bits have come loose
  // The building of an age, far enough forward to have land under all of it
  landmark(k, turf, x, z, age, W, R, on) { const [f, a] = LANDMARK(age, W); stand(k, piece(f, a, R), turf, n => [x, z + n * 0.3], on); }
  crag(k, p, R) {
    const first = k.pos.length;
    const { x, w: W, top, edge } = p, a = x - W / 2, b = x + W / 2, age = ageAt(this.level, x), look = LOOK[age], bed = this.water - 1.8, back = -11.5 - R() * 2, tilt = (R() - 0.5) * 0.7, ph = R() * 6, wild = 0.7 + R() * 1.4;
    const out = (E, y) => { let q = [0, top]; for (const e of E) { if (y >= e[1]) { const f = (q[1] - y) / (q[1] - e[1] || 1); return q[0] + (e[0] - q[0]) * f; } q = e; } return q[0]; };
    const C = new THREE.Color(), face = (c, ...v) => { C.set(c); for (const i of [0, 1, 2, 0, 2, 3]) { k.pos.push(...v[i]); k.nor.push(0, 0, 1); k.col.push(C.r, C.g, C.b); } };
    const bent = (u, y) => Math.floor((y + (u - x) * tilt + Math.sin(u * 0.9 + ph) * wild * 0.6 + Math.sin(u * 0.37 + y * 0.12) * wild) / 1.15);
    let y1 = top - 0.02, z1 = back, s1 = 0;
    while (y1 > bed) {
      const deep = top - y1, h = 0.55 + R() * 0.9, y0 = Math.max(bed, y1 - h), slip = deep > 4.5 && R() < 0.3 ? (R() - 0.5) * 1.5 : 0, front = deep > 2.4 ? FRONT - R() * 0.7 : FRONT, zb = back - deep * 0.05 - R() * 2.2, g = this.gloom((y0 + y1) / 2);
      const L0 = a - out(edge.l, y0) + slip, L1 = a - out(edge.l, y1) + slip, R0 = b + out(edge.r, y0) + slip, R1 = b + out(edge.r, y1) + slip, n = Math.max(3, Math.round((R0 - L0) / 1.5)), at = (p, q, i) => p + (q - p) * i / n;
      for (let i = 0; i < n; i++) { const m = (at(L0, R0, i) + at(L0, R0, i + 1)) / 2, t = ((bent(m, (y0 + y1) / 2) % 60) + 60) % look.strata.length; face(shade(look.strata[t], (0.93 + R() * 0.14) * g), [at(L0, R0, i), y0, front], [at(L0, R0, i + 1), y0, front], [at(L1, R1, i + 1), y1, front], [at(L1, R1, i), y1, front]); }
      const side = shade(look.strata[(bent(a, y0) % 60 + 60) % look.strata.length], 0.82 * g); face(side, [L0, y0, zb], [L0, y0, front], [L1, y1, front], [L1, y1, zb]); face(side, [R0, y0, front], [R0, y0, zb], [R1, y1, zb], [R1, y1, front]);
      face(shade(look.grass, 0.55 * g), [L1, y1, front], [R1, y1, front], [R1, y1, zb], [L1, y1, zb]);          // ledges
      if (slip) for (const [u, c] of [[slip > 0 ? R1 : L1, 0x3fe8ff], [slip > 0 ? L1 : R1, 0xff3fa8]]) k.box(shade(c, 0.35 + 0.65 * g), [0.14, y1 - y0, 0.14], [u, (y0 + y1) / 2, front + 0.02]);
      if (deep > 5 && R() < 0.35) { const s = R() < 0.5 ? -1 : 1, d = 0.9 + R() * 2.4, q = 0.4 + R() * 1.3; k.box(shade(look.strata[R() * look.strata.length | 0], g), [q * 1.4, q, q], [s > 0 ? R0 + d : L0 - d, y0 + R(), -3 - R() * 6], [R() * 0.5, R(), (R() - 0.5) * 0.9]); if (R() < 0.5) k.box(R() < 0.5 ? 0x3fe8ff : 0xff3fa8, [q * 1.5, 0.07, q], [(s > 0 ? R0 + d : L0 - d) + 0.3, y0 + q + R(), -3 - R() * 6]); }
      y1 = y0;
    }
    // Grass with a torn, slanting back edge, higher and lower in turn
    k.box(look.grass, [W + 0.02, 0.24, FRONT + 3.4], [x, top - 0.13, (FRONT - 3.4) / 2]); k.box(look.path, [W + 0.03, 0.04, 2.7], [x, top - 0.012, 0]);
    for (let i = 0, m = Math.max(3, Math.round(W / 2)); i < m; i++) { const u = a + (i + 0.5) * W / m, lift = (R() - 0.35) * 1.1, z = back - R() * 1.5; k.box(shade(look.grass, 0.88 + R() * 0.2), [W / m + 0.05, 0.6 + Math.max(0, lift), -3.2 - z], [u, top - 0.3 + lift / 2, (z - 3.2) / 2], [0, 0, (R() - 0.5) * 0.12]); }
    const turf = new Ground(k.pos.slice(first)), on = { top: top + 1.5, floor: top - 1.5, base: shade(look.rock, 0.9) }; this.landmark(k, turf, x, -8, age, W, R, on);
    for (let i = 0, m = Math.max(2, Math.round(W / 2)); i < m; i++) { const px = a + 0.9 + (W - 1.8) * (i + R() * 0.8) / m, f = look.trees[R() * look.trees.length | 0], z = -3.6 - R() * 1.8; stand(k, piece(f, [0.6 + R() * 0.4], R), turf, n => [px, z + n * 0.2], on); }
  }

  // Land of any shape, from its outline: bent layers of earth in front, its edges run back into the picture, and grass lies on whatever faces up
  mass(k, { p: Q, bare }, R) {
    const first = k.pos.length, trees = [];
    const xs = Q.map(q => q[0]), ys = Q.map(q => q[1]), a = Math.min(...xs), b = Math.max(...xs), lo = Math.min(...ys), hi = Math.max(...ys), mid = (a + b) / 2, age = ageAt(this.level, mid), look = LOOK[age], small = Math.min(1, (b - a) / 16), back = -4 - 8 * small - R() * 2, tilt = (R() - 0.5) * 0.9, ph = R() * 6, wild = 0.7 + R() * 1.6;
    const C = new THREE.Color(), tri = (c, n, ...v) => { C.set(c); for (const p of v) { k.pos.push(...p); k.nor.push(...n); k.col.push(C.r, C.g, C.b); } };
    const bent = (u, y) => Math.floor((y + (u - mid) * tilt + Math.sin(u * 0.9 + ph) * wild * 0.6 + Math.sin(u * 0.37 + y * 0.12) * wild) / 1.15), earth = (u, y) => look.strata[((bent(u, y) + (R() < 0.05 ? 2 : 0)) % 60 + 60) % look.strata.length];
    const cut = (P, d, at, s) => { const o = []; P.forEach((p, i) => { const q = P[(i + 1) % P.length], f = (p[d] - at) * s, g = (q[d] - at) * s; if (f >= 0) o.push(p); if (f >= 0 !== g >= 0) { const t = f / (f - g); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }); return o; };
    // Front, cut into slanting blocks. Triangulated first, since the outline can fold back on itself
    const V = Q.map(q => new THREE.Vector2(...q)), T = THREE.ShapeUtils.triangulateShape(V, []).map(t => t.map(i => Q[i])), H = 1.05, U = 1.7, seen = new Map();
    for (const t of T) for (let i = Math.floor(Math.min(...t.map(p => p[1])) / H), e = Math.max(...t.map(p => p[1])) / H; i < e; i++) {
      const row = cut(cut(t, 1, i * H, 1), 1, i * H + H, -1); if (row.length < 3) continue; const off = (i * 0.61 % 1 + 1) % 1 * U;
      for (let j = Math.floor((Math.min(...row.map(p => p[0])) - off) / U), g = (Math.max(...row.map(p => p[0])) - off) / U; j < g; j++) {
        const P = cut(cut(row, 0, j * U + off, 1), 0, j * U + off + U, -1); if (P.length < 3) continue; const u = j * U + off + U / 2, y = i * H + H / 2, id = i + ',' + j; if (!seen.has(id)) seen.set(id, shade(earth(u, y), (0.92 + R() * 0.15) * this.gloom(y)));
        for (let n = 2; n < P.length; n++) tri(seen.get(id), [0, 0, 1], [...P[0], FRONT], [...P[n], FRONT], [...P[n - 1], FRONT]), tri(seen.get(id), [0, 0, 1], [...P[0], FRONT], [...P[n - 1], FRONT], [...P[n], FRONT]);
      }
      }
    for (const t of T) for (const v of [t, [t[0], t[2], t[1]]]) tri(shade(look.strata[0], 0.5 * this.gloom(hi)), [0, 0, -1], ...v.map(p => [...p, back]));
    // Edges
    const ring = Q.flatMap((p, i) => { const q = Q[(i + 1) % Q.length], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 1.6)); return Array.from({ length: n }, (_, j) => [p[0] + (q[0] - p[0]) * j / n, p[1] + (q[1] - p[1]) * j / n, i]); });
    const A = new THREE.Vector3(), B = new THREE.Vector3(), zs = [FRONT, -3.4, (back - 3.4) / 2, back], rim = ring.map(p => zs.map((z, i) => i < 2 ? [p[0], p[1], z] : [p[0] + (R() - 0.5) * 0.9 * small, p[1] + (i === 3 ? 0 : (R() - 0.3) * 1.1 * small), z]));
    ring.forEach((p, i) => { const o = (i + 1) % ring.length, q = ring[o], len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, up = (q[0] - p[0]) / len, green = up > 0.72 && !bare, m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      for (let z = 1; z < 4; z++) { const [e, f, g, h] = [rim[i][z - 1], rim[o][z - 1], rim[o][z], rim[i][z]]; A.set(f[0] - e[0], f[1] - e[1], f[2] - e[2]); B.set(h[0] - e[0], h[1] - e[1], h[2] - e[2]); A.cross(B).normalize(); const c = green ? shade(look.grass, 0.92 + R() * 0.14) : shade(earth(...m), (up > 0 ? 0.95 : 0.75) * this.gloom(m[1])); tri(c, A.toArray(), e, f, g, e, g, h); tri(c, A.toArray(), e, g, f, e, h, g); }
      if (!green) return; const t = Math.atan2(q[1] - p[1], q[0] - p[0]), n = [-Math.sin(t), Math.cos(t)];
      k.box(look.path, [len + 0.03, 0.04, 2.7], [m[0] + n[0] * 0.004, m[1] - 0.008 * n[1], 0], [0, 0, t]); k.box(shade(look.grass, 0.88 + R() * 0.1), [len + 0.04, 0.2 + R() * 0.16, 0.05], [m[0] + 0.1 * Math.sin(t), m[1] - 0.12, FRONT + 0.03], [0, 0, t]);
      if (R() < 0.55 * small) { const f = look.trees[R() * look.trees.length | 0], z = -4.6 - R() * 3 * small; trees.push([piece(f, [0.5 + R() * 0.55], R), m, z]); } });
    const turf = new Ground(k.pos.slice(first)), base = shade(look.rock, 0.9); for (const [q, m, z] of trees) stand(k, q, turf, n => [m[0], z + n * 0.25], { top: m[1] + 1.5, floor: m[1] - 1.5, base });
    // The widest flat part carries a building of its age, and some pieces are out of place
    let best = null; ring.forEach((p, i) => { const q = Q[(p[2] + 1) % Q.length], o = Q[p[2]], w = q[0] - o[0]; if (w > 9 && Math.abs(q[1] - o[1]) < w * 0.12 && (!best || w > best[0])) best = [w, (o[0] + q[0]) / 2, (o[1] + q[1]) / 2]; }); if (best && !bare) this.landmark(k, turf, best[1], -8, age, best[0], R, { top: best[2] + 2, floor: best[2] - 2, base });
    for (let i = 0, n = Math.round((b - a) / 7); i < n; i++) { const p = ring[R() * ring.length | 0], s = 0.3 + R() * 0.7, y = p[1] - 1.5 - R() * 3; if (p[1] > hi - 2) continue; k.box(shade(look.strata[R() * look.strata.length | 0], this.gloom(y)), [s * 1.4, s, s], [p[0] + (p[0] < mid ? -1.4 : 1.4), y, -3 - R() * 5], [R(), R() * 3, R()]); k.box(R() < 0.5 ? 0x3fe8ff : 0xff3fa8, [0.12, 0.7 + R(), 0.12], [p[0], p[1], FRONT + 0.02]); }
  }

  // An island in the river that the road runs over: layers of earth in front, grass and trees on top
  island(k, { x, w: W, top }, tint, R) {
    const first = k.pos.length;
    const many = this.level.zones, age = ageAt(this.level, x), look = many ? LOOK[age] : this.look, bed = this.water - 1.8, pick = f => many ? f(look) : tint(f, x).getHex(), n = Math.ceil((top - bed) / 1.15), back = (many ? -11.5 : -5.5) - R() * 2;
    for (let i = 0; i < n; i++) { const h = (top - 0.22 - bed) / n, y = bed + h * (i + 0.5), low = 1 - i / n, z0 = back - 1.8 * low - R() * 0.7, s = look.strata, e = i === n - 1 ? 0 : (R() - 0.3) * 0.12; k.box(shade(pick(l => l.strata[(i * 5 + s.length) % l.strata.length]), (0.94 + R() * 0.1) * (many ? this.gloom(y) : 1)), [W + 0.5 * low + e, h * 1.01, FRONT - z0], [x, y, (FRONT + z0) / 2]); }
    k.box(pick(l => l.grass), [W + 0.02, 0.24, FRONT - back], [x, top - 0.13, (FRONT + back) / 2]); k.box(pick(l => l.path), [W + 0.03, 0.04, 2.7], [x, top - 0.012, 0]);
    if (many) this.landmark(k, new Ground(k.pos.slice(first)), x, -8, age, W, R, { top: top + 1, base: shade(look.rock, 0.9) });
    for (let i = 0, m = Math.max(2, Math.round(W / 2)); i < m; i++) { const px = x - W / 2 + 0.9 + (W - 1.8) * (i + R() * 0.8) / m, f = look.trees[R() * look.trees.length | 0]; props[f](k, px, top - 0.1, -2.9 - R() * 2, 0.6 + R() * 0.45, R); if (R() < 0.5) props[SKY[age] ? 'rock' : 'bush'](k, px + 0.5, top - 0.1, 2.2, 0.35, R); }
  }

  buildProps() {
    const { level, look: L } = this, W = level.gap, R = rng(level.id.charCodeAt(0) * 13 + level.id.charCodeAt(1) * 77 + 3), k = new Kit();
    const put = (f, u, z, ...a) => this.plant(k, f, u, z, a, R);
    const smoke = setPieces(level.age, W, put).map(([u, h, z, s, c, y]) => [[u + this.river(z), (y ?? this.height(u, z) - 0.12) + 0.12 + h, z], s, c]);
    for (let i = 0; i < 150; i++) {
      const left = R() < 0.5, d = 2.2 + R() ** 1.3 * 46, z = -5 - R() ** 1.4 * 48, u = left ? -d : W + d;
      if (z > -14 && d > 3.5 && d < 20) continue;
      const f = L.trees[R() * L.trees.length | 0]; put(f, u, z, (0.8 + R() * 0.7) * (f === 'rock' ? 1.1 : 1));
    }
    const space = SKY[level.age];
    for (let i = 0; i < 16; i++) { const d = 2 + R() * 22, u = R() < 0.5 ? -d : W + d; put(R() < 0.6 && !space ? 'bush' : 'rock', u, R() < 0.5 ? 2.4 + R() * 0.5 : -2.5 - R(), 0.35 + R() * 0.3, ...(space ? [R] : [])); }
    for (let i = 0; i < 9; i++) { const z = -6 - R() * 30, u = 1 + R() * (W - 2); if (level.lift && Math.abs(u - (level.lift.zone[0] + level.lift.zone[2]) / 2) < 2.2) continue; props.rock(k, u + this.river(z), this.water - 0.2, z, 0.5 + R() * 0.7, R, L.rock); }
    this.volcano = skyline(level.age, W, k, R, (...a) => this.foot(...a));
    this.world.add(k.mesh());
    const at = BROOMS[level.id]; this.broom = at ? broomModel(at.slice(0, 3), at.slice(3)) : null; this.joy = 0; if (at) this.world.add(this.broom);      // well hidden, see js/brooms.js
    this.clouds = [];
    this.tide = this.spume = this.moored = null; this.flood = 0;
    if (level.flood) {                       // the cut face of the flood at the front, and the foam that tumbles along its crest
      const n = Math.ceil(W / 0.7), g = new THREE.PlaneGeometry(W - 0.36, 1, n, 1); g.translate(W / 2, this.water, FRONT - 0.01);
      this.tide = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: shade(new THREE.Color(L.water).getHex(), 0.8), transparent: true, opacity: 0.8, roughness: 0.4 })); this.tide.frustumCulled = false; this.tide.visible = false; this.world.add(this.tide);
      const f = this.spume = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 0), new THREE.MeshStandardMaterial({ color: 0xf4fbfb, flatShading: true, roughness: 0.9 }), Math.min(260, Math.round(50 + W * 3.2)));
      f.userData.seed = [...Array(f.count)].map(() => [R(), R(), R(), R()]); f.frustumCulled = false; f.visible = false; this.world.add(f);
    }
    for (let i = 0; i < (space ? 0 : 7); i++) { const c = new Kit(); for (let j = 0; j < 4; j++) c.ball(0xffffff, 1.6 + R() * 1.3, [j * 2.1 - 3, R() * 0.7, R()], [1.2, 0.65, 0.9], undefined, 1); const m = c.mesh(new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, emissive: 0xffffff, emissiveIntensity: 0.25, fog: false })); m.castShadow = m.receiveShadow = false; m.position.set(-40 + i * 15 + R() * 6, 17 + R() * 9, -48 - R() * 25); this.world.add(m); this.clouds.push(m); }
    this.flag = flagModel(L.flag); this.flag.position.set(W + 5, level.yR || 0, -1.75); this.world.add(this.flag);
    this.ship = null; this.sailor = null; this.catapult = null;
    if (level.lift) {                        // sails down the river and out through the cut-away front
      const S = shipSize(level); this.sailor = shipModel(S.mast, S.yard, level.age); this.sailX = S.x;
      this.sailor.material = this.sailor.material.clone(); Object.assign(this.sailor.material, { side: THREE.DoubleSide, clippingPlanes: [new THREE.Plane(new THREE.Vector3(0, 0, -1), FRONT)] }); this.world.add(this.sailor); this.sail(0);
    }
    if (level.boulders && !space) { this.catapult = level.cannon ? cannonModel() : catapultModel(); this.catapult.position.set(W + (level.cannon ? 12.8 : 11.5), level.yR || 0, -3.3); this.catapult.rotation.y = 0.25; this.world.add(this.catapult); }
    this.engines = []; if (level.zones) for (const b of level.boulders || []) if (!b.sky) {      // catapults on the islands
      let e = this.engines.find(e => e.at === key(...b.from)); if (!e) { const m = catapultModel(); m.position.set(b.from[0] + 0.5, b.from[1] - 2, -3.3); m.rotation.y = 0.25; this.world.add(m); this.engines.push(e = { at: key(...b.from), arm: m.userData.arm, shots: [] }); } e.shots.push(b.t); }
    if (level.ship) { this.ship = new THREE.Group(); for (const s of [level.ship].flat()) { const m = shipModel(s.mast, s.age ? 2.2 : 1.5, s.age || level.age); m.position.x = s.x; this.ship.add(m); } this.ship.position.y = this.water; this.world.add(this.ship); }
    if (level.age === 'sail' && !level.lift) { const m = shipModel(6.5, 1.9, 'sail'), z = -24; m.scale.setScalar(1.25); m.position.set(W / 2 + this.river(z), this.water, z); m.rotation.set(0, 0.5, 0, 'YXZ'); this.world.add(m); this.moored = m; }       // at anchor upstream
    this.breeze = null;
    if (level.wind) {                        // streaks that show the gusts
      const g = this.breeze = new THREE.Group(), geo = new THREE.BoxGeometry(0.05, 0.05, 1), mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false });
      for (let i = 0, n = Math.min(120, 26 + W * 1.3); i < n; i++) { const m = new THREE.Mesh(geo, mat); m.userData = { x: -4 + R() * (W + 8), y: -2.4 + R() * 6.5 + (level.yR || 0) * 0.5, o: R(), l: 1.4 + R() * 2.6 }; g.add(m); }
      g.visible = false; this.world.add(g); g.userData.mat = mat;
    }
    this.puffs = [];
    const pg = new THREE.IcosahedronGeometry(1, 0);
    const puff = (at, s, life, c) => { const m = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ color: c, flatShading: true, transparent: true, fog: false })); m.userData = { at, s, life, o: R() }; this.world.add(m); this.puffs.push(m); };
    if (this.volcano) for (let i = 0; i < 9; i++) puff(this.volcano, 4, 26, 0xd9cdc4);
    for (const [at, size, c] of smoke) for (let i = 0; i < 6; i++) puff(at, size, 5 + size * 4, c);
  }

  // Grid, joints, no-build zones; only shown while building
  buildMarks() {
    const { level } = this, W = level.gap, pts = [], w = this.water, z = SIDE + 0.25;
    const top = Math.max(6, ...level.anchors.map(a => a[1] + 2)), x0 = Math.min(-2, ...level.anchors.map(a => a[0] - 1)), x1 = W - x0;
    for (let x = x0; x <= x1; x++) pts.push(x, Math.max(w, Math.ceil(groundY(level.land ? this.profile : this.solid, x + (x === 0 ? 0.3 : x === W ? -0.3 : 0)))), z, x, top, z);
    for (let y = Math.ceil(w); y <= top; y++) pts.push(y < 0 ? 0 : x0, y, z, y < (level.yR || 0) ? W : x1, y, z);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.grid = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, fog: false, depthWrite: false })); this.marks.add(this.grid);
    for (const [a, b, c, d] of level.noBuild || []) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(c - a, d - b), new THREE.MeshBasicMaterial({ color: 0xd8382b, transparent: true, opacity: 0.26, fog: false, depthWrite: false })); m.position.set((a + c) / 2, (b + d) / 2, z); this.marks.add(m);
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: 0xd8382b, fog: false })); e.position.copy(m.position); this.marks.add(e);
    }
    const flatMat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, fog: false, depthWrite: false });
    if (level.lift) { const [a, b, c, d] = level.lift.zone, m = new THREE.Mesh(new THREE.PlaneGeometry(c - a, d - b), flatMat(0x2f7fe0, 0.24)); m.position.set((a + c) / 2, (b + d) / 2, z); const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: 0x2f7fe0, fog: false })); e.position.copy(m.position); this.marks.add(m, e); }
    if (level.flood) {                       // how high the water will come
      const y1 = w + level.flood.rise, m = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.4, level.flood.rise), flatMat(0x2f7fe0, 0.2)); m.position.set(W / 2, w + level.flood.rise / 2, z);
      const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([...Array(Math.ceil(W))].map((_, i) => new THREE.Vector3(0.2 + i * (W - 0.4) / Math.ceil(W) + (i % 2 ? 0.12 : 0), y1, z))), new THREE.LineBasicMaterial({ color: 0x9fd0ff, fog: false })); this.marks.add(m, l);
    }
    if (level.leap) {                        // roughly how the leap goes
      for (const [x0, y0, x1, y1] of Array.isArray(level.leap[0]) ? level.leap : [level.leap]) { const k = new Kit(), top = Math.max(y0, y1) + 1.1; for (let i = 0; i <= 14; i++) { const t = i / 14; k.ball(0xffffff, 0.09, [x0 + (x1 - x0) * t, (1 - t) ** 2 * y0 + 2 * t * (1 - t) * (2 * top - (y0 + y1) / 2) + t * t * y1 + 0.5, z], 1, undefined, 0); }
      const m = new THREE.Mesh(k.geo(), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, transparent: true, opacity: 0.8 })); this.marks.add(m); }
    }
    this.aimZ = z; this.aims = new THREE.Group(); this.marks.add(this.aims); this.aimMat = new THREE.MeshBasicMaterial({ color: 0xff3b28, fog: false, depthTest: false, transparent: true, opacity: 0.9 }); this.showAim([]);
    this.room = new THREE.Group(); this.marks.add(this.room); this.hint = new THREE.Group(); this.ghost = new THREE.Group(); this.marks.add(this.hint, this.ghost);
    this.clip = new THREE.Group(); this.picked = new THREE.Group(); this.marks.add(this.picked); this.box2 = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.3, fog: false, depthTest: false })); this.box2.visible = false; this.marks.add(this.clip, this.box2);
    this.ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([...Array(64)].map((_, i) => new THREE.Vector3(Math.cos(i / 32 * Math.PI), Math.sin(i / 32 * Math.PI), 0))), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, fog: false, depthTest: false })); this.ring.position.z = z; this.ring.visible = false; this.marks.add(this.ring);
    this.cursor = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 6, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, depthTest: false })); this.cursor.position.z = z; this.cursor.visible = false; this.cursor.renderOrder = 9; this.marks.add(this.cursor);
    const glow = (geo, color, opacity, order) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, opacity, transparent: true, toneMapped: false, fog: false, depthTest: false })); m.renderOrder = order; return m; };
    this.link = new THREE.Group(); this.link.add(glow(new THREE.CircleGeometry(0.62, 32), 0x1fe070, 0.38, 9), glow(new THREE.RingGeometry(0.5, 0.62, 32), 0xffffff, 1, 10), glow(new THREE.CircleGeometry(0.27, 24), 0x1fe070, 1, 10)); this.link.position.z = z; this.link.visible = false; this.marks.add(this.link);
    this.shared ||= new THREE.SphereGeometry(0.17, 10, 8);
    this.jointMat ||= new THREE.MeshStandardMaterial({ color: 0xf6d25a, roughness: 0.6 });
    this.anchorMat ||= new THREE.MeshStandardMaterial({ color: 0xe2402c, roughness: 0.6, emissive: 0x7a1208, emissiveIntensity: 0.5 });
    // While building, joints draw on top of everything so that none hides behind a bank
    this.looseMat ||= new THREE.MeshStandardMaterial({ color: 0xff9a1f, roughness: 0.6, emissive: 0x8a4200, emissiveIntensity: 0.6 });
    this.mats = [this.jointMat, this.anchorMat, this.looseMat];
    this.topMats ||= this.mats.map(m => { const c = m.clone(); c.depthTest = false; c.transparent = true; c.fog = false; return c; });
    this.sideMats ||= [NEAR, FAR].map(c => { const m = this.topMats[0].clone(); m.color.set(c); return m; });
    this.joints = [];
  }
  joint(i) {
    if (!this.joints[i]) { const g = new THREE.Group(); for (const z of [-SIDE, SIDE]) { const m = new THREE.Mesh(this.shared, this.jointMat); m.position.z = z; m.castShadow = true; g.add(m); } this.joints[i] = g; this.bridge.add(g); }
    return this.joints[i];
  }
  setJoints(nodes) {                      // nodes: {x, y, fixed}; none while testing
    nodes.forEach((n, i) => { const g = this.joint(i); g.visible = true; g.position.set(n.x, n.y, 0); const s = n.fixed ? 1.35 : 1; g.scale.set(s, s, 1); g.children.forEach((m, j) => { m.visible = j === (n.side < 0 || !n.side && this.far ? 0 : 1); m.renderOrder = 6; m.material = n.live ? this.liveMat ||= new THREE.MeshBasicMaterial({ color: 0xffd400, fog: false, depthTest: false, transparent: true }) : n.side ? this.sideMats[n.side > 0 ? 0 : 1] : this.topMats[n.loose ? 2 : n.fixed ? 1 : 0]; m.scale.z = s; }); });
    for (let i = nodes.length; i < this.joints.length; i++) this.joints[i].visible = false;
  }

  // ----- pieces -----
  piece(id, m, L, trim, old, side, len, x) {
    let p = this.pieces.get(id);
    if (p) return p;
    const M = MATERIALS[m], age = roadAge(this.level, x);
    if (M.rope) {                          // drawn in short links so that it can hang
      p = new THREE.Group(); p.userData.links = [];
      const mat = pieceMaterial(M.color, m), kit = new Kit();
      if (m === 'chain') kit.add(new THREE.TorusGeometry(0.1, 0.035, 5, 8), 0xffffff, [-0.25, 0, 0], [0, 0, 0], [2.6, 1, 1]).add(new THREE.TorusGeometry(0.1, 0.035, 5, 8), 0xd8d8d8, [0.25, 0, 0], [Math.PI / 2, 0, 0], [2.6, 1, 1]);
      else kit.rod(0xffffff, [-0.5, 0, 0], [0.5, 0, 0], m === 'cable' ? 0.045 : m === 'winch' ? 0.07 : 0.055, undefined, 5);
      if (m === 'vine') kit.ball(0xc8ffb0, 0.11, [0, 0.03, 0], [0.5, 0.7, 1.3], undefined, 0); if (m === 'winch') kit.box(0xb08a58, [0.12, 0.17, 0.17], [0, 0, 0]);
      const g = kit.geo(), n = Math.max(5, Math.round(L * 1.6));
      for (const z of sidesOf(side)) for (let i = 0; i < n; i++) { const q = new THREE.Mesh(g, mat); q.castShadow = true; q.position.z = z; p.add(q); p.userData.links.push([q, i, n]); }
      p.userData.mat = mat;
    } else { const mat = pieceMaterial(pieceColor(m, age), m); p = new THREE.Mesh(sliced(beamMesh(m, L, age, this.pieces.size + 1, trim, side), L), mat); mat.userData.len.value = L; p.castShadow = p.receiveShadow = true; p.userData.mat = mat; }
    if (M.push && p.isMesh && L === (len ?? L)) { const r = pieceMaterial(0xdfe5ea, m); r.userData = p.userData.mat.userData; r.onBeforeCompile = p.userData.mat.onBeforeCompile; r.userData.len.value = 0; p.userData.rod = new THREE.Mesh(pistonRod(L, side), r); p.userData.rod.castShadow = true; p.add(p.userData.rod); }
    if (old) p.userData.mat.color.lerp(new THREE.Color(0x34353b), 0.75);      // weathered
    p.userData.color = new THREE.Color(pieceColor(m, age)); p.userData.L = L;
    if (this.level.flood) Object.assign(p.userData.mat, { clippingPlanes: this.cutaway ||= frontPlane(), clipShadows: true });       // wreckage is carried out through the cut-away front
    this.pieces.set(id, p); this.bridge.add(p); return p;
  }
  poseLine(p, ax, ay, bx, by, ta = 0, tb = 0) {
    const d = Math.hypot(bx - ax, by - ay), L = p.userData.L;
    if (p.userData.links) {
      const slack = Math.max(0, L - d), sag = slack > 0.01 ? Math.sqrt(slack * Math.max(d, 0.5) * 3 / 8) : 0;
      const f = t => [ax + (bx - ax) * t, ay + (by - ay) * t - sag * 4 * t * (1 - t)];
      for (const [q, i, n] of p.userData.links) { const a = f(i / n), b = f((i + 1) / n), w = (ta + (tb - ta) * (i + 0.5) / n) * Math.sign(q.position.z); q.position.x = (a[0] + b[0]) / 2; q.position.y = (a[1] + b[1]) / 2 + w; q.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]); q.scale.x = Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.04; }
    } else if (p.userData.rod) {              // the cylinder stays at the lower end and the rod slides out of it
      const low = p.userData.low ??= ay <= by ? 1 : -1, a = Math.atan2((by - ay) * low, (bx - ax) * low), [x, y] = low > 0 ? [ax, ay] : [bx, by];
      p.position.set(x + Math.cos(a) * L / 2, y + Math.sin(a) * L / 2, 0); p.rotation.z = a; p.userData.rod.position.x = d - L / 2;
    } else { p.position.set((ax + bx) / 2, (ay + by) / 2, 0); p.rotation.z = Math.atan2(by - ay, bx - ax); p.scale.x = d / L; p.userData.mat.userData.twist.value.set(ta, tb); }
  }
  // Colour a piece by the stress at one end, in the middle and at the other end; with no stress it keeps its own colour
  tint(mat, a = 0, mid = a, b = a) { mat.userData.heat.value.set(a, mid, b); mat.userData.on.value = this.heat || 0; }
  prune(keep) { for (const [id, p] of this.pieces) if (!keep.has(id)) { this.bridge.remove(p); p.geometry?.dispose(); p.userData.mat.dispose(); if (p.userData.rod) { p.userData.rod.geometry.dispose(); p.userData.rod.material.dispose(); } this.pieces.delete(id); } }

  // Pieces that come up to the road from below stop at its underside instead of poking through. Stone is so thick that stopping short
  // would leave a gap before the joint, so its end is cut along the road instead
  trims(beams) {
    const roads = new Map(), size = { timber: 0.14, mast: 0.16, stone: 0.22, bronze: 0.13, iron: 0.13, steel: 0.17, carbon: 0.12, alloy: 0.14 };
    for (const b of beams) if (isRoad(b.m)) for (const [x, y, X, Y] of [[b.x1, b.y1, b.x2, b.y2], [b.x2, b.y2, b.x1, b.y1]]) { const k = key(x, y), L = beamLength(b); roads.set(k, [...roads.get(k) || [], [(X - x) / L, (Y - y) / L]]); }
    return beams.map(b => {
      if (!size[b.m]) return [0, 0];
      const L = beamLength(b);
      return [[b.x1, b.y1, b.x2, b.y2], [b.x2, b.y2, b.x1, b.y1]].map(([x, y, X, Y], end) => {
        const at = roads.get(key(x, y)), ux = (X - x) / L, uy = (Y - y) / L; if (!at) return 0;
        if (b.m === 'stone') {
          const cuts = uy < 0 ? [[0.05, 0]] : [], turn = end ? -1 : 1;      // the piece's own "up" is the same at both ends
          for (const [dx, dy] of at) { const s = Math.sign(dx || 1), dot = dx * ux + dy * uy, cross = (dx * uy - dy * ux) * s; if (dot > 0 && cross < -0.05) cuts.push([0.04 / -cross, dot * s * turn / -cross]); }
          return cuts;
        }
        let need = uy < 0 ? 0.05 : 0;
        for (const [dx, dy] of at) { const dot = dx * ux + dy * uy, cross = (dx * uy - dy * ux) * Math.sign(dx || 1); if (dot > 0 && cross < 0) need = Math.max(need, (size[b.m] * dot + 0.04) / -cross); }
        return Math.min(need, L * 0.4);
      });
    });
  }

  // One crossbar per joint that is not itself part of the road
  setBars(beams, bare = []) {
    const keep = new Set(); this.barAt = new Map();
    for (const { k, x, y, mats, side } of openJoints(this.level, beams)) {
      const type = ['timber', 'iron', 'bronze', 'steel', 'carbon', 'alloy'].find(m => mats.has(m)) || { modern: 'steel', space: 'carbon', future: 'alloy' }[this.level.age] || 'timber', bronze = type !== 'timber', id = k + '|' + type + side; keep.add(id);
      let m = this.bars.get(id);
      if (!m) {
        const { bar, ends } = crossbar(bronze, side), mesh = g => { const mat = pieceMaterial(MATERIALS[type].color, type), o = new THREE.Mesh(g, mat); o.castShadow = o.receiveShadow = true; o.userData = { mat, color: mat.color.clone() }; return o; };
        m = new THREE.Group(); m.add(mesh(bar), mesh(ends)); this.bars.set(id, m); this.bridge.add(m);
      }
      m.position.set(x, y, 0); m.rotation.x = 0; m.visible = true; if (this.level.flood) for (const o of m.children) Object.assign(o.material, { clippingPlanes: this.cutaway ||= frontPlane(), clipShadows: true }); for (const o of m.children) this.tint(o.material); m.children[0].visible = !side && !isBare(bare, x, y); this.barAt.set(k, m);
    }
    for (const [id, m] of this.bars) if (!keep.has(id)) { this.bridge.remove(m); for (const o of m.children) { o.geometry.dispose(); o.material.dispose(); } this.bars.delete(id); }
  }
  // Dotted path of every boulder, with a target on the first thing it will hit
  showAim(beams) {
    if (!this.level.boulders) return; const z = this.aimZ, old = this.aims.children.slice();
    for (const [i, b] of this.level.boulders.entries()) {
      const { t, x, y, f } = impact(this.level, b, beams), k = new Kit(), was = old[i]; if (was?.userData.t === t) continue;      // still hits the same spot
      for (let i = 1; i < 36 && f.T * i / 36 < t - 0.03; i++) { const p = f.at(f.T * i / 36); k.ball(0xffffff, 0.075, [...p, b.side ? drift(b.side, f.x - p[0]) * SIDE : z], 1, undefined, 0); }
      // A full target is on the near side of the bridge, an empty one on the far side
      const at = [x, y, b.side ? b.side * SIDE : z]; for (const r of b.side < 0 ? [0.42] : [0.42, 0.16]) k.add(new THREE.TorusGeometry(r, 0.05, 6, 24), 0xffffff, at);
      if (b.side > 0) k.ball(0xffffff, 0.2, at, 1, undefined, 1);
      const m = new THREE.Mesh(k.geo(), this.aimMat); m.renderOrder = 6; m.userData.t = t; if (was) { was.geometry.dispose(); m.parent = this.aims; this.aims.children[i] = m; } else this.aims.add(m);
    }
  }
  // While building: a dashed line at the height traffic needs, and a red ring on every joint whose crossbar is in the way
  showHeadroom(beams, bare) {
    this.room.traverse(o => o.geometry?.dispose()); this.room.clear();
    const roads = beams.filter(b => isRoad(b.m)), z = SIDE + 0.26; if (!roads.length) return [];
    const { bad, line: path } = clearance(this.level, beams, bare);
    const k = new Kit(), at = i => path[i] && path[i][1] !== null && path[i][0] > -3 && path[i][0] < this.level.gap + 3;
    for (let i = 0; i < path.length; i += 5) if (at(i) && at(i + 3) && Math.abs(path[i + 3][1] - path[i][1]) < 1.6 * Math.abs(path[i + 3][0] - path[i][0])) k.rod(0xffffff, [...path[i], z], [...path[i + 3], z], 0.035, 0.035, 4);
    if (k.pos.length) { const line = new THREE.Mesh(k.geo(), this.roomMat ||= new THREE.MeshBasicMaterial({ color: 0xffe14d, fog: false, depthTest: false, transparent: true })); line.renderOrder = 5; this.room.add(line); }
    for (const j of bad) { const m = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.07, 6, 22), this.badMat ||= new THREE.MeshBasicMaterial({ color: 0xe0261a, fog: false, depthTest: false, transparent: true })); m.position.set(j.x, j.y, z); m.renderOrder = 8; this.room.add(m); }
    return bad;
  }

  // While building: live pieces glow yellow, and a short circuit is drawn in red
  showCurrent(beams) {
    this.flowing ||= this.scene.add(new THREE.Group()).children.at(-1); this.flowing.traverse(o => o.geometry?.dispose()); this.flowing.clear(); this.shorted = false; if (!this.level.live && !this.level.wires) return;
    const { live, short } = wiring(this.level, beams), z = SIDE + 0.2; this.shorted = short.length > 0;
    for (const [list, c, r] of [[live.filter(i => !short.includes(i)), 0xffe14d, 0.06], [short, 0xff2a1a, 0.1]]) { if (!list.length) continue; const k = new Kit(); for (const i of list) { const b = beams[i]; k.rod(0xffffff, [b.x1, b.y1, z], [b.x2, b.y2, z], r, r, 5); } const m = new THREE.Mesh(k.geo(), new THREE.MeshBasicMaterial({ color: c, fog: false, depthTest: false, transparent: true, opacity: 0.9 })); m.renderOrder = 5; this.flowing.add(m); }
  }
  showDesign(beams, nodes, splits = [], bare = []) {
    this.showCurrent(beams); if (this.flowing) this.flowing.visible = true;
    this.heat = 0; this.showSides(beams); this.showSplits(splits); this.showBare(bare);
    this.calm(); this.showAim(beams); this.setBars(beams, bare); this.blocked = this.showHeadroom(beams, bare); this.barsFor = null;
    const keep = new Set();
    beams = beams.map(upright); const trims = this.trims(beams);
    for (const [i, b] of beams.entries()) { const id = [b.old ? 'old' : '', b.side || 0, b.m, b.x1, b.y1, b.x2, b.y2, ...trims[i].flat(2).map(t => t.toFixed(3))].join(); keep.add(id); const p = this.piece(id, b.m, beamLength(b), trims[i], b.old, b.side, undefined, b.x1); this.poseLine(p, b.x1, b.y1, b.x2, b.y2); this.tint(p.userData.mat); p.userData.mat.userData.bend.value.set(0, 0, 0); }
    this.prune(keep); this.setJoints(nodes); this.placeVehicles(); this.showMoves(beams);
  }
  showSim(sim, stress) {
    if (this.flowing) this.flowing.visible = false;
    if (this.barsFor !== sim) { this.setBars(sim.design, sim.bare); this.barsFor = sim; this.trims(sim.design.map(upright)).forEach((t, i) => { if (sim.beams[i]) sim.beams[i].trim = t; }); }
    // Each joint takes a blend of its pieces' stress, so that the colour flows through it from one piece to the next
    this.heat = (this.heat || 0) + ((stress ? 1 : 0) - (this.heat || 0)) * 0.12;
    const load = new Map(), at = n => { const j = load.get(n); return j ? (j[0] / j[1] + j[2]) / 2 : 0; };
    for (const b of sim.beams) if (b.whole) for (const n of [b.a, b.b]) { const j = load.get(n) || [0, 0, 0]; load.set(n, [j[0] + b.show, j[1] + 1, Math.max(j[2], b.show)]); }
    for (const n of sim.nodes) { const m = n.key && this.barAt.get(n.key); if (!m) continue;
      if (sim.wave) { if (!load.has(n) && n.y < sim.waterAt(n.x) + 0.2) n.gone = (n.gone || 0) + Math.max(0, sim.clock - (n.seen ?? sim.clock)) * (2.5 + (n.gone || 0) * 1.2); n.seen = sim.clock; } m.visible = !(n.gone > FRONT + SIDE + 0.3);
      m.position.set(n.x, n.y, n.gone || 0); m.rotation.x = -Math.atan((n.twist || 0) / SIDE); for (const o of m.children) this.tint(o.material, at(n));
    }
    const keep = new Set();
    for (const b of sim.beams) {
      b.id ||= 'sim' + (this.uid = (this.uid || 0) + 1); keep.add(b.id); if (!b.trim) { const [whole, end] = b.from || [{}, 0], t = whole.trim || [0, 0]; b.trim = end ? [0, t[1]] : [t[0], 0]; }
      b.home ??= b.from ? b.from[0].home : b.a.x;      // broken halves keep the look of the whole
      const p = this.piece(b.id, b.m, b.L, b.trim, b.old, b.side, b.whole ? b.L : 0, b.home), mat = p.userData.mat; if (b.L0 && b.rope) p.userData.L = b.L; this.poseLine(p, b.a.x, b.a.y, b.b.x, b.b.y, b.a.twist, b.b.twist);
      if (b.whole) this.tint(mat, at(b.a), b.show, at(b.b)); else { this.tint(mat, b.show); mat.userData.on.value *= b.show; }       // broken: cools back to its own colour
      if (sim.wave && !b.whole) {            // the current carries wreckage downstream
        if (Math.max(b.a.y - sim.waterAt(b.a.x), b.b.y - sim.waterAt(b.b.x)) < 0.35) b.gone = (b.gone || 0) + Math.max(0, sim.clock - (b.seen ?? sim.clock)) * (2.5 + (b.gone || 0) * 1.2);
        b.seen = sim.clock; p.position.z = b.gone || 0; p.visible = p.position.z < FRONT + SIDE + 0.3;
      }
      mat.userData.ends.value.set(b.a.x, b.a.y, b.b.x, b.b.y); mat.userData.bend.value.fromArray(b.bend);
    }
    this.prune(keep); this.setJoints([]); this.extras(sim); if (this.mode === 'run') this.follow(sim);
    sim.vehicles.forEach((v, i) => {
      const at = poses(v);
      const g = this.vehicles[i], w = v.tilt || 0; this.poseVehicle(g, at, v.V); if (this.level.portals) this.split(v, i, g, at); if (this.big) g.visible = v.nodes[0].x > -24 && !v.parked; if (v.slid) g.userData.slip = Math.min(9, (g.userData.slip || 0) + 0.02 + (g.userData.slip || 0) * 0.06);
      const off = (g.userData.slip || 0) * (v.slid || 0); g.rotation.x = -Math.atan(w / SIDE) + 0; g.position.z = -off; g.position.y -= Math.max(0, Math.abs(off) - 1.2) ** 2 * 0.5;       // tilts with the road, and slides off it
    });
    if (this.links.length) this.couple(sim.vehicles.map(v => ({ at: poses(v)[0], V: v.V, off: v.off, cut: v.gate || v.slid })));
  }
  // A vehicle in a portal is drawn twice, cut off at each end's plane
  split(v, i, g, at) {
    const p = v.gate, [ox, oy] = v.off, twin = this.twins[i]; this.poseVehicle(twin, at, v.V); twin.visible = !!p;
    g.position.x += ox; g.position.y += oy; g.userData.cut.constant = p ? p.from[0] : 1e5;       // keeps what is left of the way in
    if (p) { twin.position.x += ox + p.to[0] - p.from[0]; twin.position.y += oy + p.to[1] - p.from[1]; twin.userData.cut.constant = -p.to[0]; }
  }
  // Position of the passing ship at time t
  sail(t) {
    const S = this.sailor, z = Math.max(-34, shipZ(t)), at = d => (this.river(z + d) - this.river(z - d)) / (2 * d);
    S.position.set(this.sailX + this.river(z), this.water + this.swell(this.sailX, z), z); S.visible = z < 6.5;
    S.rotation.set(0, Math.atan(at(1.8)), (at(1.8) - (this.river(z - 1.2) - this.river(z - 4.8)) / 3.6) * 0.12, 'YXZ');      // bow along the river, leaning a little in the bends
  }
  extras(sim) {
    if (this.breeze) {
      const g = this.breeze, a = Math.abs(sim.gust); g.visible = a > 0.02; g.userData.mat.opacity = Math.min(0.75, a * 0.8); this.gust = sim.gust;
      for (const m of g.children) { const { x, y, o, l } = m.userData, u = (o + sim.t * 1.15) % 1; m.scale.z = l * (0.4 + a); m.position.set(x + (u - 0.5) * 2, y + Math.sin(u * 6 + o * 9) * 0.25, (u - 0.5) * 26 * (sim.gust < 0 ? -1 : 1)); m.rotation.y = 0.08 * (sim.gust < 0 ? -1 : 1); }
    }
    if (this.sailor) this.sail(sim.t); if (this.tide) { this.flood = sim.clock || 0; const near = this.flood - this.level.flood.t; this.quiver = near > -1.2 && near < 1.6 ? 0.45 * (near < 0 ? 1 + near / 1.2 : 1 - near / 1.6) : 0; }
    if (this.catapult) { const gone = Math.min(9, ...(this.level.boulders || []).map(b => sim.t - (b.t - 2.4)).filter(d => d >= 0)), arm = this.catapult.userData.arm; if (this.level.cannon) arm.position.x = gone < 0.06 ? gone * 12 : Math.max(0, 0.72 - (gone - 0.06) * 1.1); else arm.rotation.z = gone < 0.12 ? -0.45 + gone / 0.12 * 1.9 : Math.max(-0.45, 1.45 - (gone - 0.12) * 2.6); }
    for (const e of this.engines) { const gone = Math.min(9, ...e.shots.map(t => sim.t - t + 2.4).filter(d => d >= 0)); e.arm.rotation.z = gone < 0.12 ? -0.45 + gone / 0.12 * 1.9 : Math.max(-0.45, 1.45 - (gone - 0.12) * 2.6); }
    this.rocks ||= []; this.rockGeo ||= new THREE.IcosahedronGeometry(0.34, 0); this.rockMat ||= new THREE.MeshStandardMaterial({ color: 0x8b8680, flatShading: true });
    sim.balls.forEach((b, i) => { let m = this.rocks[i]; if (!m) { m = this.rocks[i] = new THREE.Mesh(this.rockGeo, this.rockMat); m.castShadow = true; this.scene.add(m); } m.material.color.set(this.level.cannon ? 0x2d3036 : 0x8b8680); m.visible = true; m.position.set(b.x, b.y, drift(b.side, b.x0 - b.x) * SIDE); m.rotation.set(sim.t * 5, sim.t * 3, 0); });
    this.rocks.forEach((m, i) => { if (i >= sim.balls.length) m.visible = false; });
    this.pull = sim.gy; this.tremble = Math.max(sim.shake || 0, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : (this.blast?.shake || 0) * 3, this.tide ? this.quiver : 0);
    sim.vehicles.forEach((v, i) => { const g = this.vehicles[i], c = g.userData.chimney; if (c && v.go && sim.t > sim.goAt && sim.t - (g.userData.puffed || 0) > 0.13) { g.userData.puffed = sim.t; const p = new THREE.Vector3(c[0], c[1], 0).applyMatrix4(g.matrixWorld); this.steam(p); } });
  }
  // Muzzle flash and smoke
  shot({ x, y }) {
    const m = new THREE.Mesh(this.bitGeo ||= new THREE.TetrahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color: 0xffd35a, fog: false })); m.scale.setScalar(9); m.position.set(x - 0.6, y, -3.3); m.userData = { v: [-4, 0, 0], life: 0.12 }; this.fx.add(m); this.bits.push(m);
    for (let i = 0; i < 9; i++) { this.steam(new THREE.Vector3(x - 0.3 - i * 0.28, y + (Math.random() - 0.5) * 0.5, -3.3 + (Math.random() - 0.5) * 0.6)); this.bits.at(-1).userData.v = [-3.5 + Math.random() * 2.5, 0.4 + Math.random(), (Math.random() - 0.5) * 1.2]; }
  }
  steam(p) { this.steamGeo ||= new THREE.IcosahedronGeometry(0.24, 0); const m = new THREE.Mesh(this.steamGeo, new THREE.MeshStandardMaterial({ color: 0xeeeae2, flatShading: true, transparent: true, opacity: 0.9 })); m.position.copy(p); m.userData = { v: [-0.6 + Math.random() * 0.4, 1.8, (Math.random() - 0.5) * 0.4], life: 1.5, steam: true }; this.fx.add(m); this.bits.push(m); }
  // How far the flood lifts the water at river-relative u. It swells up in the first second, far upstream
  swell(u, z) { return this.tide && this.flood ? surge(this.level, surgeAge(this.level, u, z, this.flood)) * smooth(0, 1, this.flood) : 0; }
  // The flood on screen: the surface with its foam, the cut face at the front, and the lumps of foam on the crest
  rush(t) {
    const { level, tide, spume, froth } = this, since = this.flood - level.flood.t, on = this.flood > 0 && since > -80 / TORRENT, W = level.gap, p = this.surface.geometry.attributes.position, c = this.surface.geometry.attributes.color;
    if (on && since > 14) { for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + level.flood.rise); }      // calm again: only the height is left
    else if (on || this.foamy) {
      // Where each corner of the surface lies and when the front gets there never changes, so work it out once
      const at = this.surface.userData.at ||= Float32Array.from({ length: p.count * 2 }, (_, k) => { const i = k >> 1, z = p.getZ(i), u = p.getX(i) - this.river(z); return k & 1 ? -surgeAge(level, u, z, level.flood.t) : u; }), grow = smooth(0, 1, this.flood), calm = 0.12 * (1 - smooth(7, 13, since));
      for (let i = 0; i < p.count; i++) {
        const u = at[i * 2], age = on ? since - at[i * 2 + 1] : -1; if (u < -3 || u > W + 3) continue;       // under the banks
        let f = 0;
        if (age > 0) {
          p.setY(i, p.getY(i) + surge(level, age) * grow); const z = p.getZ(i);
          if (age < 5) f = Math.max(0, Math.min(1, age * 8) * Math.exp(-Math.max(0, age - 0.3) * 1.1) * (0.75 + 0.35 * Math.sin(u * 2.3 + z * 0.9) * Math.sin(z * 1.7 - this.flood * 3 + u)));
          f = Math.min(1, f + calm * smooth(0.4, 1, Math.sin(u * 1.1 + z * 0.35 - this.flood * 4.5) * Math.sin(u * 0.7 - z * 0.2)));
        }
        c.setXYZ(i, 1 + (froth[0] - 1) * f, 1 + (froth[1] - 1) * f, 1 + (froth[2] - 1) * f);
      }
      c.needsUpdate = true; this.foamy = on;
    }
    tide.visible = on && this.swell(W / 2, FRONT) > 0.001;
    if (tide.visible) { const q = tide.geometry.attributes.position, n = q.count / 2; for (let i = 0; i < n; i++) q.setY(i, this.water + this.swell(q.getX(i), FRONT)); q.needsUpdate = true; tide.geometry.computeBoundingSphere(); }
    const lead = since * TORRENT; spume.visible = on && lead < FRONT + 6 && lead > -76;
    if (spume.visible) {
      const m = this.tmpM ||= new THREE.Matrix4(), o = this.tmpO ||= new THREE.Object3D();
      spume.userData.seed.forEach(([a, b, d, e], i) => {
        const u = 0.4 + a * (W - 0.8), back = 0.4 + b * b * 4.5, z = lead - (since - surgeAge(level, u, 0, this.flood)) * TORRENT - back, hop = Math.abs(Math.sin(this.flood * (5 + e * 4) + d * 6.3));
        o.position.set(u + this.river(z), this.water + this.swell(u, z) + hop * 0.45 * (1 - b * 0.6) - 0.08, z); o.rotation.set(this.flood * 6 + d * 6, e * 6, a * 6); o.scale.setScalar(z > FRONT - 0.3 || z < -74 ? 0 : (0.45 + e * 0.75) * (1 - b * 0.55) * smooth(0, 1, this.flood)); o.updateMatrix(); m.copy(o.matrix); spume.setMatrixAt(i, m);
      });
      spume.instanceMatrix.needsUpdate = true;
    }
  }
  calm() { this.tremble = this.gust = 0; if (this.breeze) this.breeze.visible = false; this.flood = 0; for (const m of this.rocks || []) m.visible = false; if (this.sailor) this.sail(0); if (this.catapult) this.level.cannon ? this.catapult.userData.arm.position.x = 0 : this.catapult.userData.arm.rotation.z = -0.45; for (const g of this.vehicles) g.userData.puffed = 0; }
  placeVehicles() {
    if (!this.vehicles.length) for (const type of this.level.vehicles) { const g = vehicleModel(type, VEHICLES[type], this.vehicles.length); this.world.add(g); this.vehicles.push(g); }
    if (this.level.portals && !this.twins) { const ends = this.big ? [new THREE.Plane(new THREE.Vector3(1, 0, 0), 16), new THREE.Plane(new THREE.Vector3(-1, 0, 0), this.level.gap + 15)] : [], cut = (g, way) => { const plane = g.userData.cut = new THREE.Plane(new THREE.Vector3(way, 0, 0), 1e5), own = new Map(); g.traverse(o => { if (o.material) { if (!own.has(o.material)) { const m = o.material.clone(); m.clippingPlanes = [plane, ...ends]; m.side = THREE.DoubleSide; own.set(o.material, m); } o.material = own.get(o.material); } }); return g; }; this.twins = this.level.vehicles.map((type, i) => { cut(this.vehicles[i], -1); const g = cut(vehicleModel(type, VEHICLES[type], i), 1); this.world.add(g); return g; }); }
    for (const g of this.twins || []) { g.visible = false; g.userData.x = undefined; g.userData.roll = 0; } if (this.twins) for (const g of this.vehicles) g.userData.cut.constant = 1e5;
    let x = -5; const at = [];
    this.vehicles.forEach((g, i) => { const V = VEHICLES[this.level.vehicles[i]]; g.userData.x = undefined; g.userData.roll = g.userData.slip = g.rotation.x = 0; this.poseVehicle(g, [[x - V.base / 2, 0, 0]], V); if (this.big) g.visible = x > -24; at.push({ at: [x - V.base / 2, 0, 0], V, off: [0, 0] }); x -= V.base + (this.level.spacing ?? 3); });
    if (this.level.coupled && hinged(this.level)) this.couple(at);
  }
  // The bars between the cars of a train: each hangs between two pins, so you can see the train bend there
  couple(cars) {
    for (let i = this.links.length; i < cars.length - 1; i++) { const k = new Kit(); k.rod(0x26282c, [-0.5, 0, 0], [0.5, 0, 0], 0.07); const m = k.mesh(), p = new Kit(); p.rod(0x9aa0a8, [0, 0, -0.14], [0, 0, 0.14], 0.1); m.userData.pins = [0, 1].map(() => { const o = p.mesh(); this.world.add(o); return o; }); this.world.add(m); this.links.push(m); }
    this.links.forEach((m, i) => {
      const u = cars[i], v = cars[i + 1], [ax, ay] = spot(u.at, [Math.min(...u.V.hull.map(h => h[0])) + 0.12, 0.55]), [bx, by] = spot(v.at, [Math.max(...v.V.hull.map(h => h[1])) - 0.12, 0.55]), d = Math.hypot(ax - bx, ay - by), show = !u.cut && !v.cut && u.off[0] === v.off[0] && u.off[1] === v.off[1] && d < 2;
      const [ox, oy] = u.off; m.visible = show; m.position.set((ax + bx) / 2 + ox, (ay + by) / 2 + oy, 0); m.rotation.z = Math.atan2(ay - by, ax - bx); m.scale.x = Math.max(0.05, d);
      m.userData.pins.forEach((p, k) => { p.visible = show; p.position.set((k ? bx : ax) + ox, (k ? by : ay) + oy, 0); });
    });
  }
  // at: where each body is, see poses(). The front one places the whole model, the others are turned against it
  poseVehicle(g, at, V) {
    const u = g.userData, [x, y, a] = at[0]; u.roll = (u.roll || 0) + (u.x === undefined ? 0 : (x - u.x)); const moving = u.x !== undefined && Math.abs(x - u.x) > 0.002; u.x = x;
    g.rotation.z = a; g.position.set(x, y, 0);
    u.parts.forEach((p, i) => { if (!i) return; const [px, py, b] = at[i] || at[0], c = Math.cos(a), s = Math.sin(a), dx = px - x, dy = py - y; p.position.set(dx * c + dy * s, dy * c - dx * s, 0); p.rotation.z = b - a; });
    for (const w of u.wheels) w.rotation.z = -u.roll / V.r;
    const st = 0.8 + V.r; u.swing = (u.swing || 0) + ((moving ? 1 : 0) - (u.swing || 0)) * 0.15;
    for (const l of u.legs) l.rotation.z = Math.sin(u.roll / st * 2.6 + l.userData.phase) * 0.5 * u.swing;
  }

  // Where a point of the bridge is on the screen, in pixels
  toScreen(x, y, z = SIDE) { const v = (this.tmpV ||= new THREE.Vector3()).set(x, y, z).project(this.cam), r = this.r.domElement; return [(v.x + 1) / 2 * r.clientWidth, (1 - v.y) / 2 * r.clientHeight]; }

  // ----- editor helpers -----
  pick(cx, cy, z = this.far ? -SIDE : SIDE) {
    const b = this.r.domElement.getBoundingClientRect(), v = new THREE.Vector2((cx - b.left) / b.width * 2 - 1, 1 - (cy - b.top) / b.height * 2);
    this.ray.setFromCamera(v, this.cam); const { origin: o, direction: d } = this.ray.ray, t = (z - o.z) / d.z;
    return t > 0 ? [o.x + d.x * t, o.y + d.y * t] : null;
  }
  // Is the pointer on the hidden broom, with nothing in front of it? slack: how far off the pointer may be, in pixels
  onBroom(cx, cy, slack) {
    const o = this.broom; if (!o || this.joy) return false; const r = this.r.domElement.getBoundingClientRect(), p = new THREE.Vector3(), things = [...this.world.children, this.bridge].filter(m => m !== o && !m.material?.transparent && m.visible);
    for (let i = 0; i <= 12; i++) {
      p.copy(o.position).addScaledVector(o.userData.way, i / 12); const far = p.distanceTo(this.cam.position), q = p.clone().project(this.cam); if (q.z > 1 || Math.hypot((q.x + 1) / 2 * r.width + r.left - cx, (1 - q.y) / 2 * r.height + r.top - cy) > slack) continue;
      this.ray.set(this.cam.position, p.sub(this.cam.position).normalize()); this.ray.far = far - 0.07; const hit = this.ray.intersectObjects(things, true).some(h => h.object.visible && !h.object.material.transparent); this.ray.far = Infinity; if (!hit) return true;
    }
    return false;
  }
  // A found broom hops and spins
  cheer() { this.joy = 1.6; }
  // Building in the background: joints, grid and pointer move to that side of the bridge
  setFar(on) { this.far = on; this.grid.position.z = on ? -2 * SIDE : 0; this.ring.position.z = this.cursor.position.z = this.link.position.z = on ? -SIDE : this.aimZ; }
  // Lights up the joint (n) that a piece would connect to. Under a finger it is bigger, or the finger would hide it
  setLink(n, touch) { this.link.visible = !!n; if (n) { this.link.position.x = n.x; this.link.position.y = n.y; this.link.userData.px = touch ? 30 : 11; } }
  setGhost(b, ok) {
    this.ghost.traverse(o => o.geometry?.dispose()); this.ghost.clear(); if (!b) return;
    b = upright(b); const L = beamLength(b); if (L < 0.1) return;
    const g = MATERIALS[b.m].rope ? new Kit().rod(0xffffff, [-L / 2, 0, b.side < 0 ? -SIDE : SIDE], [L / 2, 0, b.side < 0 ? -SIDE : SIDE], 0.07).geo() : beamMesh(b.m, L, roadAge(this.level, b.x1), 1, [0, 0], b.side);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: !ok ? 0xff4632 : b.side ? b.side > 0 ? NEAR : FAR : 0xffffff, transparent: true, opacity: ok ? 0.62 : 0.5, fog: false, depthTest: false }));
    m.position.set((b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2, 0); m.rotation.z = Math.atan2(b.y2 - b.y1, b.x2 - b.x1); this.ghost.add(m);
  }
  // While building: a line along every piece that is only on one side, whole in the foreground and dashed in the background
  showSides(beams) {
    this.lone ||= new THREE.Group(); if (this.lone.parent !== this.marks) this.marks.add(this.lone); for (const o of this.lone.children) o.geometry.dispose(); this.lone.clear();
    for (const side of [-1, 1]) {
      const set = beams.filter(b => b.side === side); if (!set.length) continue; const k = new Kit(), z = side * SIDE;
      for (const b of set) { const n = side > 0 ? 1 : Math.max(2, Math.round(beamLength(b) / 0.5)), at = t => [b.x1 + (b.x2 - b.x1) * t, b.y1 + (b.y2 - b.y1) * t, z]; for (let i = 0; i < n; i++) k.rod(0xffffff, at((i + (side > 0 ? 0 : 0.2)) / n), at((i + (side > 0 ? 1 : 0.8)) / n), 0.055, 0.055, 5); }
      const m = new THREE.Mesh(k.geo(), (this.loneMats ||= [FAR, NEAR].map(color => new THREE.MeshBasicMaterial({ color, fog: false, depthTest: false, transparent: true })))[side > 0 ? 1 : 0]); m.renderOrder = side > 0 ? 5 : 4; this.lone.add(m);
    }
  }
  // While building: where a platform will stop, with an arrow to it, and an arrow over every spring that will throw something
  showMoves(beams) {
    this.moves ||= new THREE.Group(); if (this.moves.parent !== this.marks) this.marks.add(this.moves); this.moves.traverse(o => o.geometry?.dispose()); this.moves.clear();
    const { lifts, kicks } = machines(this.level, beams), k = new Kit(), z = SIDE + 0.24, arrow = (x, y, dx, dy) => { const d = Math.hypot(dx, dy); if (d < 0.6) return; const u = dx / d, v = dy / d, X = x + dx, Y = y + dy; k.rod(0xffffff, [x, y, z], [X, Y, z], 0.05, 0.05, 5); for (const s of [-1, 1]) k.rod(0xffffff, [X, Y, z], [X - u * 0.45 - v * 0.3 * s, Y - v * 0.45 + u * 0.3 * s, z], 0.05, 0.05, 5); };
    for (const l of lifts) {
      const [dx, dy] = l.move; for (const i of l.roads) { const b = beams[i]; for (const e of [-0.12, 0.02]) k.rod(0xffffff, [b.x1 + dx, b.y1 + dy + e, z], [b.x2 + dx, b.y2 + dy + e, z], 0.04, 0.04, 4); }
      arrow((l.x0 + l.x1) / 2, (l.y0 + l.y1) / 2 + Math.sign(dy) * 0.3, dx, dy - Math.sign(dy) * 0.6);
    }
    for (const g of kicks) arrow(g.mid, g.y + 0.3, 0, 1.1);
    if (k.pos.length) { const m = new THREE.Mesh(k.geo(), this.moveMat ||= new THREE.MeshBasicMaterial({ color: 0x35d8ff, fog: false, depthTest: false, transparent: true, opacity: 0.85 })); m.renderOrder = 5; this.moves.add(m); }
  }
  // Split joints: a blue ring in two halves
  showSplits(list) {
    this.cuts ||= new THREE.Group(); if (this.cuts.parent !== this.marks) this.marks.add(this.cuts); this.cuts.clear();
    this.cutGeo ||= new THREE.TorusGeometry(0.42, 0.1, 6, 18, Math.PI * 0.84); this.cutMat ||= new THREE.MeshBasicMaterial({ color: 0x1f74e0, fog: false, depthTest: false, transparent: true });
    for (const [x, y] of list) for (const side of [0, 1]) { const m = new THREE.Mesh(this.cutGeo, this.cutMat); m.position.set(x + (side ? -0.08 : 0.08), y, SIDE + 0.27); m.rotation.z = Math.PI * (side + 0.07 - 0.5); m.renderOrder = 7; this.cuts.add(m); }
  }
  // Joints without a crossbar: a white ring with nothing in it
  showBare(list) {
    this.bareMarks ||= new THREE.Group(); if (this.bareMarks.parent !== this.marks) this.marks.add(this.bareMarks); this.bareMarks.clear();
    this.bareGeo ||= new THREE.TorusGeometry(0.31, 0.055, 6, 24); this.bareMat ||= new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, depthTest: false, transparent: true });
    this.holeGeo ||= new THREE.CircleGeometry(0.25, 20); this.holeMat ||= new THREE.MeshBasicMaterial({ color: 0x35231a, fog: false, depthTest: false, transparent: true });
    for (const [x, y] of list) { const g = new THREE.Group(), ring = new THREE.Mesh(this.bareGeo, this.bareMat), hole = new THREE.Mesh(this.holeGeo, this.holeMat); ring.renderOrder = hole.renderOrder = 7; g.add(hole, ring); g.position.set(x, y, SIDE + 0.27); this.bareMarks.add(g); }
  }
  // The Select tool's box, and the outline of what is about to be put down
  setBox(a, b) { if (!a) { this.box2.visible = false; return; } this.box2.visible = true; this.box2.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, this.aimZ); this.box2.scale.set(Math.abs(b.x - a.x) || 0.01, Math.abs(b.y - a.y) || 0.01, 1); }
  // Lights up the pieces that are being copied, or in red the one that Erase would remove
  setPicked(beams = [], color = 0xffd34d) {
    const id = JSON.stringify(beams) + (beams.length ? color : ''); if (this.picked.userData.key === id) return; this.picked.userData.key = id;
    for (const o of this.picked.children) o.geometry.dispose(); this.picked.clear(); if (!beams.length) return;
    const k = new Kit(), z = SIDE + 0.2; for (const b of beams) { const r = isRoad(b.m) ? 0.2 : 0.16; k.rod(0xffffff, [b.x1, b.y1, z], [b.x2, b.y2, z], r); for (const [x, y] of [[b.x1, b.y1], [b.x2, b.y2]]) k.ball(0xffffff, r, [x, y, z], 1, undefined, 1); }
    const m = new THREE.Mesh(k.geo(), this.pickMat ||= new THREE.MeshBasicMaterial({ color: 0xffd34d, fog: false, depthTest: false, transparent: true, opacity: 0.95 })); this.pickMat.color.setHex(color); m.renderOrder = 5; this.picked.add(m);
  }
  setClip(beams) {
    for (const o of this.clip.children) o.geometry.dispose(); this.clip.clear(); if (!beams) return;
    const k = new Kit(); for (const b of beams) k.rod(0xffffff, [b.x1, b.y1, SIDE + 0.3], [b.x2, b.y2, SIDE + 0.3], isRoad(b.m) ? 0.1 : 0.06);
    const m = new THREE.Mesh(k.geo(), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, fog: false, depthTest: false })); m.renderOrder = 7; this.clip.add(m);
  }
  // The hint: every piece of one working bridge in its material's colour, with that material's number on it. mats: the level's materials in the order
  // of their buttons, chosen: the one in hand, drawn thicker
  setHint(beams, mats = [], chosen) {
    const now = beams && beams.length + chosen + this.level.id; if (now === this.hinted && (!beams || this.hint.children.length)) return; this.hinted = now;
    this.hint.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); this.hint.clear(); this.tags = null; if (!beams) return;
    const k = new Kit(), z = SIDE + 0.3, at = [], slot = [], col = [], c = new THREE.Color();
    for (const b of beams) {
      const n = mats.indexOf(b.m), color = SLOTS[n % SLOTS.length]; k.rod(new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.12), [b.x1, b.y1, z], [b.x2, b.y2, z], (isRoad(b.m) ? 0.1 : 0.065) * (b.m === chosen ? 1.6 : 1));
      at.push((b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2, z); slot.push(n); c.set(color).convertLinearToSRGB(); col.push(c.r, c.g, c.b);
    }
    const lines = new THREE.Mesh(k.geo(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, fog: false, depthTest: false })); lines.renderOrder = 5;
    const g = new THREE.BufferGeometry(); for (const [name, a, n] of [['position', at, 3], ['slot', slot, 1], ['tint', col, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, n));
    this.tags = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthTest: false, uniforms: { size: { value: 16 }, map: { value: this.digits ||= digits() } },
      vertexShader: 'attribute float slot; attribute vec3 tint; uniform float size; varying float vSlot; varying vec3 vTint; void main() { vSlot = slot; vTint = tint; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = size; }',
      fragmentShader: 'uniform sampler2D map; varying float vSlot; varying vec3 vTint; void main() { vec2 p = gl_PointCoord; float s = floor(vSlot + 0.5); vec4 t = texture2D(map, (vec2(mod(s, 8.0), floor(s / 8.0)) + p) / vec2(8.0, 4.0)); gl_FragColor = vec4(mix(vTint, vec3(1.0), t.r), t.a); }' }));
    this.tags.renderOrder = 8; this.tags.frustumCulled = false; this.hint.add(lines, this.tags);
  }

  // ----- effects -----
  burst(e) {
    if (e.type === 'surge') { const W = this.level.gap, n = Math.min(14, Math.ceil(W / 2.5)); for (let i = 0; i < n; i++) this.burst({ type: 'splash', x: (i + 0.5) / n * W, y: this.water + this.level.flood.rise * 0.8 }); return; }
    const splash = e.type === 'splash', zap = e.type === 'zap', n = splash ? (e.big ? 22 : 7) : zap ? 16 : 9, c = zap ? 0xffe14d : splash ? 0xe8f6f7 : MATERIALS[e.m].color;
    this.bitGeo ||= new THREE.TetrahedronGeometry(0.16);
    for (let i = 0; i < n && this.bits.length < 220; i++) { const m = new THREE.Mesh(this.bitGeo, zap ? new THREE.MeshBasicMaterial({ color: i % 3 ? c : 0xffffff, fog: false }) : new THREE.MeshStandardMaterial({ color: c, flatShading: true })); m.position.set(e.x, e.y, (Math.random() - 0.5) * 2.6); const s = splash && e.big ? 1.5 : 1; m.scale.setScalar(s * (0.6 + Math.random())); m.userData = { v: [(Math.random() - 0.5) * 4 * s, (splash ? 3 + Math.random() * 4 : 1 + Math.random() * 3) * s, (Math.random() - 0.5) * 3], life: 1.6 }; this.fx.add(m); this.bits.push(m); }
  }
  // The failed bridge flies apart. It hands its pieces over to the blast, starting at x
  explode(sim, x) {
    this.blast?.dispose(); const joints = [...new Set(sim.beams.flatMap(b => [b.a, b.b]))].map(n => ({ x: n.x, y: n.y })), pieces = sim.beams.map(b => ({ mesh: this.pieces.get(b.id), m: b.m })).filter(p => p.mesh?.visible), bars = [...this.bars.values()].filter(m => m.visible);
    for (const b of sim.beams) if (this.pieces.get(b.id)?.visible) this.pieces.delete(b.id); for (const [k, m] of this.bars) if (m.visible) this.bars.delete(k);
    this.barAt = new Map(); this.blast = new Blast(this.level, this.water, pieces, bars, joints, x, (x, y) => this.burst({ type: 'splash', x, y }));
    for (const p of [...pieces.map(p => p.mesh), ...bars]) this.bridge.remove(p); this.fx.add(this.blast.group);
  }
  // Marks the piece that failed first, in red with a white edge: lines [x1, y1, x2, y2], one while it is whole and one for each half once it broke
  setFault(lines, side = 0) {
    if (!this.fault) {
      const g = new THREE.CylinderGeometry(1, 1, 1, 10).rotateZ(Math.PI / 2), mat = color => new THREE.MeshBasicMaterial({ color, fog: false, depthTest: false, transparent: true }), out = mat(0xffffff), red = mat(0xe0162b);
      this.fault = new THREE.Group(); for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(g, i % 2 ? red : out); m.renderOrder = 9 + i % 2; this.fault.add(m); } this.scene.add(this.fault);
    }
    this.fault.visible = !!lines; if (!lines) return;
    this.fault.children.forEach((m, i) => {
      const l = lines[i >> 1]; m.visible = !!l; if (!l) return; const [a, b, c, d] = l, edge = i % 2 ? 0 : 0.14;
      m.position.set((a + c) / 2, (b + d) / 2, side < 0 ? -SIDE : SIDE + 0.2); m.rotation.z = Math.atan2(d - b, c - a); m.userData.r = i % 2 ? 0.12 : 0.21; m.scale.set(Math.hypot(c - a, d - b) + edge, m.userData.r, m.userData.r);
    });
  }
  clearFx() { this.blast?.dispose(); this.blast = null; for (const b of this.bits) { this.fx.remove(b); b.material.dispose(); } this.bits = []; }

  // ----- camera -----
  frame(mode, snap) {
    const { gap: W, yR = 0 } = this.level, hi = Math.max(3.5, ...this.level.anchors.map(a => a[1] + 1)), lo = this.water - 0.5;
    this.box = mode === 'build' ? { x: W / 2, y: (hi + lo) / 2, w: W + 7, h: hi - lo + 1.5 } : { x: W / 2, y: -0.4 + yR / 2, w: W + (mode === 'title' ? 13 : 9), h: hi - lo };
    if (mode === 'run' && this.level.lift) { this.box.y += 1.6; this.box.h += 3; }        // room for the raised road
    Object.assign(this.goal, mode === 'title' ? { az: -0.62, el: 0.26 } : { az: 0, el: 0.1 }, { zoom: 1, px: 0, py: 0 });
    if (this.long && mode !== 'title') { this.box.w = 46; this.box.x = mode === 'build' ? 18 : 4; this.box.h = Math.min(this.box.h, 17); this.level0 = this.box.y = Math.min(this.box.y, 0.5) - 0.8; if (mode === 'build') this.box.y += this.rise(this.box.x); }      // too long to see at once
    this.mode = mode; if (snap) this.snap = true;
  }
  orbit(dx, dy) { this.goal.az = Math.max(-1.25, Math.min(1.25, this.goal.az - dx * 0.005)); this.goal.el = Math.max(0.02, Math.min(1.2, this.goal.el + dy * 0.005)); }
  pan(dx, dy, s = this.now.d * 0.0012) { const side = this.long ? 14 : Math.min(14, this.level.gap / 2 + 6), tall = this.box.h / 2; const W = this.long && this.mode === 'build' ? this.level.gap - 18 : 0; this.goal.px = Math.max(-side - (W && 10), Math.min(side + W, this.goal.px - dx * s)); this.goal.py = Math.max(Math.min(-tall, -6 - (this.big ? 60 : this.long ? 14 : 0)), Math.min(Math.max(tall, 8 + (this.big ? 60 : this.long ? 12 : 0)), this.goal.py + dy * s)); }
  // at: a spot on the bridge that stays where it is on the screen, so that the camera goes to what is under the pointer
  zoomBy(k, at) {
    const G = this.goal, was = G.zoom; G.zoom = Math.max(Math.min(this.long ? 0.3 : 0.45, CLOSE / (this.fit || 1)), Math.min(this.long ? Math.max(1.8, this.level.gap / (this.big ? 60 : 38)) : 1.8, was * k));
    if (!at || this.long && this.mode !== 'build') return; const part = 1 - (this.fit * G.zoom + 1.3) / (this.fit * was + 1.3); const near = this.far ? -SIDE : SIDE;      // the view is aimed at the middle of the road, and the spot is on one side of it
    this.slide((at.x - this.box.x - G.px - near * Math.tan(G.az)) * part, (at.y - this.box.y - G.py - near * Math.tan(G.el) / Math.cos(G.az)) * part);
  }
  // Moves the view by so many metres. On a long bridge render() lifts the view along with the land, which is taken off again here
  slide(x, y) { const land = () => this.long && this.mode === 'build' ? this.rise(this.box.x + this.goal.px) : 0, was = land(); this.pan(-x, y, 1); const up = land() - was; if (up) this.pan(0, -up, 1); }
  // The same by hand: in the straight view, what is under the pointer stays under it. The camera then lags less than it does otherwise
  drag(dx, dy) { const m = this.metre(this.fit * this.goal.zoom + 1.3); this.slide(-dx * m, dy * m); this.held = 0.3; }
  // While building a long bridge: brings this spot into view, also when it is far above or below the road
  showSpot(x, y) {
    if (!this.long) return; this.goal.px = Math.max(0, Math.min(this.level.gap - 36, x - 18));
    const off = y - this.level0 - this.rise(18 + this.goal.px), most = this.big ? 60 : 12; if (Math.abs(off) > 5) this.goal.py = Math.max(-most, Math.min(most, off));
  }
  // Height of the land around x: a line from bank to bank over the islands
  rise(x) {
    const { gap: W, yR = 0, piers = [], trail } = this.level, P = trail || [[0, 0], ...piers.filter(p => p.land).flatMap(p => [[p.x - p.w / 2, p.top], [p.x + p.w / 2, p.top]]), [W, yR]], i = P.findIndex(p => p[0] >= x); if (i < 0) return yR; if (!i) return 0;
    const [a, b] = [P[i - 1], P[i]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0] || 1);
  }
  // On a long bridge the camera rides along with whoever is in front
  follow(sim) {
    const go = sim.vehicles.filter(v => !v.home), v = go[0] || sim.vehicles.at(-1), x = v.nodes[0].x - 3, y = v.nodes[0].y; if (!this.long) return;
    this.box.x = Math.max(2, Math.min(this.level.gap + 4, x)); this.box.y = y - 2.5;
  }

  // The length of one pixel at the bridge, in metres
  metre(d = this.now.d) { return 2 * Math.tan(this.cam.fov * Math.PI / 360) * d / (this.r.domElement.clientHeight || 1); }
  // Huge maps are drawn a little less sharp when the screen can not keep up, until it can. dt is the time since the last frame, busy the part the simulation took
  sharpness(dt) {
    const most = Math.min(devicePixelRatio || 1, 2); if (!this.big || this.map?.on) return most;
    this.lag = (this.lag || 0) * 0.96 + (dt * 1000 - (this.busy || 0)) * 0.04; this.calmFor = (this.calmFor || 0) + 1;
    if (this.lag > 30 && this.calmFor > 90 && most * (this.soft || 1) > 1) { this.soft = Math.max(1 / most, (this.soft || 1) - 0.2); this.calmFor = 0; }
    return most * (this.soft || 1);
  }
  render(dt) {
    this.t += dt; const t = this.t, el = this.r.domElement, w = el.clientWidth, h = el.clientHeight, pr = this.sharpness(dt);
    if (this.size !== w + 'x' + h + pr) { this.size = w + 'x' + h + pr; this.r.setPixelRatio(pr); this.r.setSize(w, h, false); }
    if (this.map?.on) { if (w && h) this.map.render(dt, w, h, this.map.onPins); return; }
    if (!this.level || !w || !h) return;
    // Fit the bridge in the part of the screen that the panels leave free
    const I = this.inset, fw = Math.max(80, w - I.left - I.right), fh = Math.max(80, h - I.top - I.bottom), tan = Math.tan(this.cam.fov * Math.PI / 360);
    if (this.long && this.mode === 'build') this.box.y = this.level0 + this.rise(this.box.x + (this.goal.px || 0));
    const G = this.goal, B = this.box; this.fit = Math.max(B.w / (2 * tan * (fw / h)), B.h / (2 * tan * (fh / h))); const d = this.fit * G.zoom + 1.3;
    const to = { az: G.az, el: G.el, d, x: B.x + (G.px || 0), y: B.y + (G.py || 0) }, k = this.snap ? 1 : 1 - Math.exp(-dt * (this.held > 0 ? 25 : 6)); this.snap = false; this.held -= dt;
    for (const q in to) this.now[q] += (to[q] - this.now[q]) * k;
    const N = this.now, c = Math.cos(N.el);
    this.cam.aspect = w / h; this.cam.setViewOffset(w, h, (I.right - I.left) / 2, (I.bottom - I.top) / 2, w, h);
    // It turns around the bridge, at road height, at the spot nearest the middle of the view. Whatever the view was panned away from there stays a shift
    // across the screen, so the bridge turns in place. The shift shrinks where it would carry the camera round behind the bridge
    const { gap, yR = 0 } = this.level, X = Math.max(0, Math.min(gap, N.x)), Y = this.long ? this.rise(X) : yR * X / gap, D = N.d + SIDE, sa = Math.sin(N.az), ca = Math.cos(N.az), se = Math.sin(N.el);
    const ox = N.x - X, oy = N.y - Y, back = -ox * sa - oy * ca * se, s = back < 0 ? Math.max(0, Math.min(1, (ca * c * D - 1) / -back)) : 1, P = this.cam.position;
    P.set(X + sa * c * D + s * (ox * ca - oy * sa * se), Y + se * D + s * oy * c, ca * c * D + s * back);
    this.cam.lookAt(P.x - sa * c, P.y - se, P.z - ca * c); if (this.tremble) { this.cam.position.x += Math.sin(t * 41) * 0.07 * this.tremble; this.cam.position.y += Math.sin(t * 53) * 0.05 * this.tremble; } this.cam.updateProjectionMatrix();
    if (this.link.visible) this.link.scale.setScalar(Math.max(0.68, this.link.userData.px * this.metre() / 0.62));
    if (this.tags) this.tags.material.uniforms.size.value = Math.max(15, Math.min(24, h / (2 * N.d * tan) * 0.55)) * pr;
    if (this.long) { this.sun.position.x = N.x - 14; this.sun.target.position.x = N.x; if (this.big) { this.sun.position.y = N.y + 27; this.sun.target.position.y = N.y; } }
    this.scene.fog.near = N.d + 18; this.scene.fog.far = N.d + 125;

    const p = this.surface.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, this.water + (z > FRONT - 0.1 ? 0 : Math.sin(x * 1.1 + t * 1.3 + z * 0.4) * 0.06 + Math.sin(z * 1.3 - t * 1.1 + x * 0.5) * 0.06)); } p.needsUpdate = true;
    if (this.tide) this.rush(t);
    if (this.tide && this.moored) { const z = this.moored.position.z, u = this.level.gap / 2, h = this.swell(u, z); this.moored.position.y = this.water + h; this.moored.rotation.x = Math.max(-0.3, Math.min(0.3, (this.swell(u, z - 3) - this.swell(u, z + 3)) * 0.12)); }
    if (this.fault?.visible) { const k = 1 + (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 0.18 * Math.sin(t * 5)); for (const m of this.fault.children) if (m.visible) m.scale.y = m.scale.z = m.userData.r * k; }
    const f = this.flag.userData.cloth.geometry.attributes.position; for (let i = 0; i < f.count; i++) { const x = f.getX(i); f.setZ(i, Math.sin(x * 3.5 - t * 5) * 0.13 * x); } f.needsUpdate = true;
    if (this.joy) { this.joy = Math.max(0, this.joy - dt); const a = 1 - this.joy / 1.6, [x, y, z] = BROOMS[this.level.id]; this.broom.position.set(x, y + Math.sin(Math.PI * a) * 1.1 + Math.abs(Math.sin(Math.PI * 3 * a)) * 0.25, z); this.broom.rotation.y = this.joy ? smooth(0, 1, a) * Math.PI * 6 : 0; }
    for (const o of this.discs) o.rotation.z = -t * 1.6 * o.userData.way;
    for (const c of this.clouds) { c.position.x += dt * 0.35; if (c.position.x > Math.max(75, this.level.gap + 50)) c.position.x = -65; }
    for (const m of this.puffs) { const u = m.userData, a = (t / u.life + u.o) % 1; m.position.set(u.at[0] + a * a * u.s * 3, u.at[1] + a * u.s * 5, u.at[2]); m.scale.setScalar(u.s * (0.4 + a * 0.9)); m.material.opacity = Math.min(1, a * 6) * (1 - a) * 0.85; m.rotation.y = u.o * 6 + t * 0.2; }
    if (this.ship) { this.ship.position.y = this.water + this.swell(this.level.gap / 2, 0) + Math.sin(t * 1.2) * 0.05; this.ship.rotation.x = Math.sin(t * 0.9) * 0.012; }
    const fdt = dt * (this.pace ?? 1);       // debris slows down with the test
    if (fdt) this.blast?.step(fdt, this.pull);
    for (let i = this.bits.length - 1; i >= 0; i--) { const b = this.bits[i], v = b.userData.v; if (b.userData.steam) { b.scale.addScalar(fdt * 1.4); b.material.opacity = b.userData.life * 0.55; } else v[1] -= 9.8 * fdt; b.position.x += v[0] * fdt; b.position.y += v[1] * fdt; b.position.z += v[2] * fdt; b.rotation.x += fdt * 7; b.rotation.y += fdt * 5; if ((b.userData.life -= fdt) < 0) { this.fx.remove(b); b.material.dispose(); this.bits.splice(i, 1); } }
    this.r.render(this.scene, this.cam);
  }
}
