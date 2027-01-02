// The world map: every level's river, laid end to end along one road from the Stone Age to the Far Future.
// Stretches of land are built as they come into view and dropped again behind.
import * as THREE from '../vendor/three.module.min.js';
import { isRoad, VEHICLES, whole, groundProfile, beamLength, upright } from './physics.js';
import { Kit, props, rng, shade, beamMesh, roadAge, pieceColor, vehicleModel, flagModel, SIDE, sidesOf, shipKit } from './models.js';
import { LOOK, setPieces, mountain } from './scenery.js';

const EDGE = 10, PORT = 26, BACK = 30, VOID = 84, FADE = 26;         // land beside each river, land at a spaceport, land where a side road leaves, empty space between the two ports, how far each side of a border the ages mix
const POND = [2.9, 1.35];             // half the length and width of a pond that a side road crosses
const part = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t), ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

// A level's button floats just above the middle of its road, clear of whatever stands right there. Towers off to the side don't count
export const pinHeight = l => Math.max((l.yR || 0) / 2 + 3.6, ...[...l.anchors, ...l.solution.flatMap(b => [[b.x1, b.y1], [b.x2, b.y2]])].filter(p => Math.abs(p[0] - l.gap / 2) < 3).map(p => p[1] + 1.4));
// A bridge from before its river was changed no longer reaches the far road, and would hang in the rocks
export const spans = (l, beams) => beams.some(b => isRoad(b.m) && [[b.x1, b.y1], [b.x2, b.y2]].some(p => Math.hypot(p[0] - l.gap, p[1] - (l.yR || 0)) < 0.3));

// A huge map is shown as a small copy of itself: x and y are how much smaller
const SMALL = [0.13, 0.22];
const shrink = e => e && e.map(([out, y]) => [out * SMALL[0] * 1.6, y * SMALL[1]]), edges = e => e && { l: shrink(e.l), r: shrink(e.r) };
export const small = l => l.gap < 200 ? l : { ...l, full: l, gap: Math.round(l.gap * SMALL[0]), yR: (l.yR || 0) * SMALL[1], water: l.water * SMALL[1], anchors: [], solution: [], boulders: null, portals: [], wind: null, flood: null, live: [], wires: [], trail: null, noBuild: null, ship: null, cliffs: edges(l.cliffs), leap: null, land: l.land?.map(q => ({ ...q, p: q.p.map(([x, y]) => [x * SMALL[0], y * SMALL[1]]) })), zones: l.zones.map(([x, a]) => [x * SMALL[0], a]), piers: l.piers.filter(p => p.land).map(p => ({ ...p, x: p.x * SMALL[0], w: p.w * SMALL[0] * 1.6, top: p.top * SMALL[1], edge: edges(p.edge) })) };
export class WorldMap {
  constructor(view, levels) {
    this.view = view; this.levels = levels; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(28, 1, 1, 500);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1.5); this.sun = new THREE.DirectionalLight(0xffffff, 3.1); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.normalBias = 0.08; this.sun.shadow.bias = -0.0005;
    Object.assign(this.sun.shadow.camera, { left: -55, right: 55, top: 45, bottom: -45, near: 1, far: 130 });
    this.scene.add(this.hemi, this.sun, this.sun.target); this.scene.fog = new THREE.Fog(0xffffff, 90, 220);
    // Where each level's river starts, and how high the road is there
    let x = 0, y = 0;
    this.spots = levels.filter(l => !l.side).map(small).map((l, i) => {
      const toSpace = levels[i + 1]?.age === 'space' && !levels[i + 1].side && l.age !== 'space', fromEarth = l.age === 'space' && levels[i - 1]?.age !== 'space';
      const fork = (levels[i + 1]?.age !== l.age || !!levels[i + 1]?.side) && levels.some(o => o.side && o.age === l.age), left = fromEarth || !i ? PORT : EDGE, right = fork ? toSpace ? BACK + 20 : BACK : EDGE, s = { i, fork, level: l, left, right, x: x + left, y, pin: pinHeight(l), first: l.age !== levels[i - 1]?.age, fromEarth, toSpace };
      x = s.x + l.gap + right; y += l.yR || 0; s.end = x;
      if (toSpace) { this.portA = [x - 9, y]; x += VOID; } if (fromEarth) this.portB = [s.x - PORT + 9, s.y];
      return s;
    });
    this.borders = this.spots.filter(s => s.first && s.i && !s.fromEarth).map(s => ({ x: s.x - s.left, a: levels[s.i - 1].age, b: s.level.age }));
    this.max = x;
    // Side roads: each age's four harder levels, along a track that winds off into the hills after its last level
    this.forks = this.spots.filter(s => s.fork).map(s => ({ s, age: s.level.age, x: s.x + s.level.gap + 5, y: s.y + (s.level.yR || 0), ids: levels.flatMap((l, i) => (l.side && l.age === s.level.age ? [i] : [])) }));
    this.x = this.goal = 0; this.y = 0; this.chunks = new Map(); this.turfs = new Map(); this.ahead = new Map(); this.done = {}; this.designs = {}; this.at = 0;
    const c = document.createElement('canvas'); c.width = c.height = 512; this.sky = c.getContext('2d'); this.scene.background = new THREE.CanvasTexture(c); this.scene.background.colorSpace = THREE.SRGBColorSpace;
    this.stars = [...Array(300)].map((_, i) => { const R = rng(i * 7 + 1); return [R() * 512, R() * 512, R() < 0.12 ? 2 : 1, 0.35 + R() * 0.65]; });
    this.space();
    // The portal to Bridges: Worlds, in the sky behind the last bridge of the Far Future
    const p = this.spots.find(s => s.level.id === 'f8'); this.gate = [p.x + p.level.gap / 2 + 12, p.y + (p.level.yR || 0) / 2 + 8, -14]; const g = this.portal = new THREE.Group(), k = new Kit(); k.add(new THREE.TorusGeometry(4.4, 0.55, 7, 28), 0xf3ead2, [0, 0, 0]); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; k.box(0xe0b23c, [0.9, 1.5, 1.5], [Math.cos(a) * 4.4, Math.sin(a) * 4.4, 0], [0, 0, a]); }
    g.add(k.mesh()); const disc = this.disc = new THREE.Mesh(new THREE.CircleGeometry(4.1, 32), new THREE.MeshBasicMaterial({ color: 0x8cd4ff, transparent: true, opacity: 0.9 })); g.add(disc); const q = new Kit(); q.ball(0xffffff, 1.1, [-1, -1.7, 0.2], [1.5, 0.6, 0.3]); q.ball(0xffffff, 0.8, [0.6, -1.9, 0.2], [1.6, 0.6, 0.3]); q.add(new THREE.ConeGeometry(1.1, 1.7, 7), 0xa97965, [0.7, 0.3, 0.2], [Math.PI, 0, 0], [1, 1, 0.3]); q.box(0x77c26b, [2.3, 0.35, 0.5], [0.7, 1.25, 0.25]); q.ball(0x3f9c5c, 0.5, [0.5, 1.9, 0.25], [1, 1.2, 0.4]); g.add(this.inside = q.mesh()); g.position.set(...this.gate); g.rotation.y = -0.2; this.scene.add(g);
  }

  // done and designs come from the save: finished rivers show the bridge you built
  open(done, designs, at) {
    this.done = done; this.designs = designs; this.at = at; this.flight = null;
    for (const [i] of this.chunks) this.drop(i);
    const s = this.spotOf(at); this.x = this.goal = this.middle(at); this.y = s.y; this.load(9);
  }
  spotOf(i) { return this.spots[i] || this.forks.find(f => f.ids.includes(i)).s; }
  middle(i) { const s = this.spots[i]; return s ? s.x + s.level.gap / 2 : this.spotOf(i).x + this.spotOf(i).level.gap + 11; }
  goTo(i, now) { this.goal = this.middle(i); if (now) this.x = this.goal; }
  scroll(d) { if (!this.flight) this.goal = Math.max(4, Math.min(this.max - 6, this.goal + d)); }
  // Ride the ship across to the Space Age
  fly(then) { this.x = this.goal = this.portA[0] - 6; this.flight = { t: 0, then }; }
  skip() { const f = this.flight; if (f) { this.flight = null; f.then(); } return !!f; }

  // How the land near a border mixes with the age on the other side: 0 = all its own, 1 = all the other
  blendFor(s) {
    const mid = s.x + s.level.gap / 2, b = [...this.borders].sort((p, q) => Math.abs(p.x - mid) - Math.abs(q.x - mid))[0], own = s.level.age;
    if (own !== b.a && own !== b.b) return { age: own, look: LOOK[own], at: () => 0 };
    const age = own === b.a ? b.b : b.a; return { age, look: LOOK[age], at: u => { const t = ease((s.x + u - b.x) / (2 * FADE) + 0.5); return own === b.a ? t : 1 - t; } };
  }

  // ----- land -----
  load(n) {
    const near = this.spots.filter(s => s.end > this.x - 62 && s.x - s.left < this.x + 62).sort((a, b) => Math.abs(a.x - this.x) - Math.abs(b.x - this.x));
    for (const s of near) if (!this.chunks.has(s.i)) { this.chunks.set(s.i, this.build(s)); if (--n <= 0) break; }
    for (const [i] of this.chunks) { const s = this.spots[i]; if (s.end < this.x - 130 || s.x > this.x + 130) this.drop(i); }
  }
  drop(i) { const g = this.chunks.get(i); g.traverse(o => { o.geometry?.dispose(); if (o.userData.own) o.material.dispose(); }); this.scene.remove(g); this.chunks.delete(i); }

  // The land of one stretch, made by the level view's own land builder. ahead is for a stretch whose turn to be shown has yet to come
  land(s, ahead) {
    const kept = this.ahead.get(s.i); if (kept) { if (!ahead) this.ahead.delete(s.i); return kept; }
    const { level, i } = s, W = level.gap, world = new THREE.Group();
    const c = Object.assign(Object.create(this.view.constructor.prototype), { level, look: LOOK[level.age], world, water: level.water, profile: groundProfile(level, false), solid: groundProfile(level), span: [s.left, s.right], off: s.x, hill: 6, blend: this.blendFor(s), walls: [s.fromEarth || !i, s.toSpace || i === this.spots.length - 1] });
    if (s.fork) c.shape = () => (c.road = this.grade(c, W, level.yR || 0));
    c.buildLand(); this.turfs.set(i, c.turf); if (ahead) this.ahead.set(i, c); return c;
  }
  build(s) {
    const { level, i } = s, W = level.gap, look = LOOK[level.age], R = rng(i * 131 + 9), space = level.age === 'space', c = this.land(s), g = c.world, blend = c.blend;
    // What stands across the edge of this stretch stands on the next one's land
    const own = c.turf, next = new Map(), beyond = d => { const n = this.spots[i + d]; if (!n) return null; if (!next.has(d)) { const q = this.turfs.get(i + d) || this.land(n, true).turf; next.set(d, { at: (x, z, top) => { const y = q.at(x + s.x - n.x, z, top); return y === null ? null : y + n.y - s.y; } }); } return next.get(d); };
    c.turf = { at: (x, z, top) => own.at(x, z, top) ?? (x < 0 ? s.fromEarth ? null : beyond(-1)?.at(x, z, top) : s.toSpace ? null : beyond(1)?.at(x, z, top)) ?? null };
    const k = new Kit(), put = (f, u, z, ...a) => c.plant(k, f, u, z, a, R), inside = u => u > -s.left + 0.5 && u < W + s.right - 0.5;
    if (i % 2 === 0) setPieces(level.age, W, (f, u, z, ...a) => { if (!(s.toSpace && u > W) && !(s.fromEarth && u < 0)) put(f, u, z, ...a); });
    for (let n = 0; n < 46; n++) {
      const z = -5 - R() ** 1.3 * 52, u = -s.left + R() * (s.left + W + s.right); if (!inside(u) || (u > -1.8 && u < W + 1.8) || (z > -13.5 && (i % 2 === 0 || s.toSpace || s.fromEarth))) continue; if (s.fork && u > W && [...Array(30)].some((_, n) => { const [a, b] = this.track(W, n / 29); return Math.abs(a - u) < 3 && b - z < 2.5 && b - z > -5; })) continue;
      const trees = (R() < blend.at(u) ? blend.look : look).trees, f = trees[R() * trees.length | 0]; put(f, u, z, 0.85 + R() * 0.75);
    }
    for (let n = 0; n < 5; n++) { const u = R() < 0.5 ? -1.5 - R() * (s.left - 2) : W + 1.5 + R() * (s.right - 2); put(space || level.age === 'void' || level.age === 'future' || R() < 0.5 ? 'rock' : 'bush', u, 2.5 + R() * 0.5, 0.4 + R() * 0.3); }
    this.horizon(level.age, k, -s.left, W + s.right, R, level.id === 's4', blend, (...a) => c.foot(...a));
    if (s.first && !s.fromEarth) { const x = -s.left + 2.2, C = look.flag, p = shade(look.rock, 0.95); for (const z of [-1.9, 1.9]) { k.box(p, [0.8, 4.6, 0.8], [x, 2.2, z]); k.box(shade(p, 0.8), [1.1, 0.4, 1.1], [x, 0.15, z]); k.box(C, [0.95, 0.35, 0.95], [x, 4.2, z]); } k.box(p, [0.9, 0.7, 5.4], [x, 4.8, 0]); k.box(C, [0.96, 0.22, 5.5], [x, 4.8, 0]); }
    if (s.fork) { const f = this.forks.find(f => f.s === s); f.stops = []; this.fork(k, c, W, look, level, f); }
    if (s.toSpace) this.pad(k, W + s.right - 9, level.yR || 0, true); if (s.fromEarth) this.pad(k, -s.left + 9, 0, false);
    for (const h of [level.ship || []].flat()) k.pos.length && this.boat(k, h.x, level.water, h.mast, 0, null, level.age);
    if (level.lift) this.boat(k, (level.lift.zone[0] + level.lift.zone[2]) / 2, level.water, level.lift.zone[3] - level.water - 0.4, -9, c, level.age);
    g.add(k.mesh());
    if (this.done[level.id]) { const f = flagModel(look.flag); f.position.set(W + 4, level.yR || 0, -1.75); g.add(f); const full = level.full || level, own = whole(full, this.designs[level.id] || []), b = (full.convoy && own.length || spans(full, own)) && this.bridge(full, own); if (b) { if (level.full) b.scale.set(...SMALL, 0.6); g.add(b); } }
    if (i === this.at) { const type = level.vehicles[0], v = vehicleModel(type, VEHICLES[type]); v.position.set(-4, 0, 0); g.add(v); }
    g.position.set(s.x, s.y, 0); this.scene.add(g); return g;
  }
  boat(k, x, y, mast, z = 0, c, age) { k.put(shipKit(mast, 1.2, age), [x + (c ? c.river(z) : 0), y, z]); }
  // The side road: a dirt track that winds into the hills, over a pond at each of its levels
  track(W, t) { return [W + 5.5 + 7 * (1 - Math.cos(Math.max(0, t - 0.06) * 13.4)), -1.6 - t * 41]; }
  stops() { return [0.294, 0.529, 0.763, 0.97]; }          // where the track is at one side or the other
  // Shapes the land to the side road: level across the track, no steeper along it than a cart can climb, and hollow where a pond lies
  grade(c, W, yR) {
    const N = 164, P = Array.from({ length: N + 1 }, (_, n) => { const [u, z] = this.track(W, n / N), x = u + c.river(z); return [x, n < 5 ? yR : c.turf.at(x, z) ?? c.height(u, z), z]; });
    for (let q = 0; q < 24; q++) { const y = P.map(p => p[1]); for (let n = 5; n <= N; n++) P[n][1] = (y[n - 2] + y[n - 1] + y[n] + y[Math.min(N, n + 1)] + y[Math.min(N, n + 2)]) / 5; }
    const ponds = this.stops().map(t => P[Math.round(t * N)]), close = z => { const n = (-1.6 - z) / 41 * N; return [Math.max(0, Math.floor(n - 28)), Math.min(N, Math.ceil(n + 28))]; };      // the track only ever goes back, so what is near a spot is near in the list too
    const round = (p, x, z) => Math.hypot((x - p[0]) / POND[0], (z - p[2]) / POND[1]), by = (x, z) => { for (let [n, e] = close(z); n <= e; n += 3) if ((P[n][0] - x) ** 2 + (P[n][2] - z) ** 2 < 49) return true; return false; };
    const near = (x, z) => x > P[0][0] - 8 && x < P[0][0] + 30 && z > -52 && z < -1.5 && (by(x, z) || ponds.some(p => round(p, x, z) < 2.6));
    const lift = (x, y0, z) => {
      const bank = part(0.8, 2.8, x - c.river(z) - W) * part(1.5, 2.6, -z); if (z > -1.5 || !bank) return y0; let y = y0, sum = 0, w = 0, d = 1e9; for (let [n, e] = close(z); n <= e; n++) { const p = P[n], q = (p[0] - x) ** 2 + (p[2] - z) ** 2, g = 1 / (q + 0.4) ** 3; d = Math.min(d, q); sum += g * p[1]; w += g; } d = Math.sqrt(d);
      if (w) y += (sum / w - y) * (1 - part(1.5, 6.5, d)); for (const p of ponds) { const e = round(p, x, z); if (e < 2.4) y += (p[1] - y) * (1 - part(1.15, 2.4, e)) - 1.1 * (1 - part(0.45, 1, e)); } return y0 + (y - y0) * bank;
    };
    return { P, ponds, near, lift };
  }
  fork(k, c, W, look, level, f) {
    const y0 = level.yR || 0, { P, ponds } = c.road, dirt = new THREE.Color(shade(look.path ?? look.rock, 0.92)), HALF = 0.92, across = [-1, -0.5, 0, 0.5, 1];
    const quad = (C, ...v) => { const n = new THREE.Vector3(...v[1].map((q, i) => q - v[0][i])).cross(new THREE.Vector3(...v[3].map((q, i) => q - v[0][i]))).normalize().toArray(); for (const i of [0, 1, 2, 0, 2, 3]) { k.pos.push(...v[i]); k.nor.push(...n); k.col.push(C.r, C.g, C.b); } };
    // A ribbon that lies on the land, with a small edge down on both sides. It stops at the ponds, where the bridges are
    const rows = P.map((p, n) => { const a = P[Math.max(0, n - 1)], b = P[Math.min(P.length - 1, n + 1)], L = Math.hypot(b[0] - a[0], b[2] - a[2]), s = [-(b[2] - a[2]) / L, (b[0] - a[0]) / L], w = HALF * (0.94 + 0.06 * Math.sin(n * 1.9)); return across.map(q => { const x = p[0] + s[0] * q * w, z = p[2] + s[1] * q * w; return [x, (c.turf.at(x, z) ?? p[1]) + 0.1, z]; }); }), down = v => [v[0], v[1] - 0.3, v[2]];
    for (let n = 1; n < rows.length; n++) {
      if (ponds.some(p => Math.abs((P[n][2] + P[n - 1][2]) / 2 - p[2]) < POND[1] * 0.96)) continue; const A = rows[n - 1], B = rows[n], C = dirt.clone().multiplyScalar(0.97 + 0.05 * Math.sin(n * 2.7));
      for (let q = 1; q < 5; q++) quad(C, A[q - 1], A[q], B[q], B[q - 1]); quad(C, down(A[0]), A[0], B[0], down(B[0])); quad(C, A[4], down(A[4]), down(B[4]), B[4]);
    }
    ponds.forEach(([x, y, z], j) => {
      const won = this.done[this.levels[f.ids[j]]?.id], wood = won ? look.flag : shade(look.rock, 0.8), LONG = POND[1] + 0.55, arch = q => y + 0.16 + 0.42 * (1 - (q / LONG) ** 2), n = 8;
      k.add(new THREE.CylinderGeometry(1, 1, 0.06, 20), look.water, [x, y - 0.34, z], [0, 0, 0], [POND[0], 1, POND[1]]);
      for (let i = 0; i < n; i++) {
        const a = -LONG + 2 * LONG * i / n, b = a + 2 * LONG / n, m = (a + b) / 2, tilt = -Math.atan2(arch(b) - arch(a), b - a); k.box(i % 2 ? wood : shade(wood, 0.9), [1.7, 0.14, (b - a) * 0.96], [x, arch(m) - 0.04, z + m], [tilt, 0, 0]);
        for (const s of [-0.8, 0.8]) { k.rod(wood, [x + s, arch(a) + 0.85, z + a], [x + s, arch(b) + 0.85, z + b], 0.07); k.rod(wood, [x + s, arch(a), z + a], [x + s, arch(a) + 0.85, z + a], 0.06); if (i === n - 1) k.rod(wood, [x + s, arch(b), z + b], [x + s, arch(b) + 0.85, z + b], 0.06); }
      }
      f.stops[j] = [x, y + 0.14, z];
    });
    const sx = W + 7.3, sy = c.turf.at(sx, -2.3) ?? y0; k.rod(0x7a5634, [sx, sy - 0.2, -2.3], [sx, sy + 2.5, -2.3], 0.1); k.box(look.flag, [1.5, 0.45, 0.1], [W + 7.5, sy + 2.1, -2.2], [0, -0.2, 0.05]);
  }
  pad(k, x, y, gantry) {
    k.add(new THREE.CylinderGeometry(4.6, 4.9, 0.3, 16), 0x9aa3ad, [x, y + 0.1, -5.6]); k.add(new THREE.CylinderGeometry(3.6, 3.6, 0.34, 16), 0x5b6066, [x, y + 0.12, -5.6]); k.add(new THREE.TorusGeometry(2.5, 0.16, 4, 24), 0xf2b632, [x, y + 0.3, -5.6], [Math.PI / 2, 0, 0]);
    k.box(0x5b6066, [2.6, 0.12, 3.4], [x, y + 0.04, -2.2]);
    if (gantry) for (let h = 0; h < 5; h++) { for (const d of [-0.6, 0.6]) k.rod(0xd8432f, [x - 3.6 + d, y + h * 1.8, -6], [x - 3.6 + d, y + h * 1.8 + 1.8, -6], 0.1); k.rod(0xd8432f, [x - 4.2, y + h * 1.8 + 0.1, -6], [x - 3, y + h * 1.8 + 1.7, -6], 0.07); if (h > 1) k.rod(0xeef0f0, [x - 3, y + h * 1.8, -6], [x - 1.2, y + h * 1.8, -6], 0.09); }
  }
  horizon(age, k, x0, x1, R, volcano, blend, foot) {
    const w = x1 - x0, hue = { stone: 0xa8937a, bronze: 0xcbb493, iron: 0x8f9a9c, medieval: 0x94a99a, sail: 0x8fb58c, steam: 0x9d9079, electric: 0x8a7590, modern: 0xa3b3a4, space: 0x6b5890, future: 0xc9808e, void: 0x2a2045 };
    if (volcano) { k.add(new THREE.CylinderGeometry(4.5, 38.4, 47, 9, 4), 0x9c7d6d, [6, -1, -96]); k.add(new THREE.CylinderGeometry(4.2, 7.4, 4.6, 9), 0xd2694a, [6, 20.6, -96]); return; }
    const share = (test, x) => { const t = blend.at(x); return (test(age) ? 1 - t : 0) + (test(blend.age) ? t : 0); };
    // The city thins out and shrinks towards the older age, while the mountains rise
    for (let n = 0; n < w / 4; n++) { const x = x0 + n * 4 + R() * 2, c = share(a => a === 'modern' || a === 'electric', x), old = share(a => a === 'electric', x) > 0.5, z = -60 - R() * 13, a = R(), b = R(), roll = R(); if (roll < c) props[old ? 'deco' : 'block'](k, x, Math.min(2, foot(x, z, 3 + a * 1.4)), z, 3 + a * 1.4, (7 + b ** 2 * 20) * (0.35 + 0.65 * c), R); }
    for (let n = 0; n < 2; n++) {
      const x = x0 + w * (n + R()) / 2, r = 13 + R() * 9, city = share(a => a === 'modern' || a === 'electric', x), h = r * (0.75 + R() * 0.35) * (1 - city * 0.6), light = 0.94 + R() * 0.12; if (city > 0.97) continue;
      mountain(k, shade(mix(hue[age], hue[blend.age], blend.at(x)).getHex(), light), r, h, x, h / 2 - 3, -92, 6, 1);
      const snow = 0.28 * share(a => a === 'iron' || a === 'medieval', x); if (snow > 0.04) k.add(new THREE.ConeGeometry(r * snow, h * snow, 6), 0xf2f5f5, [x, h - 3 - h * snow * 0.493, -92], [0, 1, 0]);
    }
    const far = share(a => a === 'future', x0 + w / 2); if (R() < far) props.isle(k, x0 + R() * w, 10 + R() * 8, -44 - R() * 14, 0.9 + R() * 0.7, R); for (let n = 0; n < w / 9; n++) { const x = x0 + n * 9 + R() * 4, a = R(), b = R(); if (R() < share(a => a === 'future', x)) { const z = -62 - R() * 12; props.needle(k, x, Math.min(1, foot(x, z, 2.6 + a * 1.4)), z, 2.6 + a * 1.4, 8 + b * b * 16, R); } }
    if (age === 'void') { const x = x0 + w / 2, y = 21; k.ball(0x000000, 8, [x, y, -84], 1, undefined, 3); for (const [a, t, c] of [[1.12, 0.4, 0xfff2cf], [1.35, 0.6, 0xffb45a], [1.65, 0.7, 0xe2552c], [2, 0.5, 0x8a2a6a]]) k.add(new THREE.TorusGeometry(8 * a, t, 4, 48), c, [x, y, -84], [1.32, 0.22, 0], [1, 1, 0.3]); k.add(new THREE.TorusGeometry(8.5, 0.28, 4, 48), 0xfff2cf, [x, y, -83]); }
    if (age !== 'space' && age !== 'void') for (let n = 0; n < 2; n++) { const x = x0 + R() * w, y = 17 + R() * 6, z = -60 - R() * 15; for (let j = 0; j < 3; j++) k.ball(0xffffff, 1.6 + R(), [x + j * 2.1, y + R() * 0.6, z], [1.3, 0.65, 0.9]); }
  }
  // A finished bridge, baked into one mesh
  bridge(level, beams) {
    if (!beams?.length) return null; const pos = [], nor = [], col = [], c = new THREE.Color(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), Z = new THREE.Vector3(0, 0, 1);
    for (const b of beams.map(upright)) {
      const L = beamLength(b), rope = beamMesh(b.m, L, roadAge(level, b.x1), 1, [0, 0], b.side), g0 = rope.attributes.position ? rope : null; let g = g0;
      if (!g || !g.attributes.position.count) g = sidesOf(b.side).reduce((k, z) => k.rod(0xffffff, [-L / 2, 0, z], [L / 2, 0, z], 0.07), new Kit()).geo();
      g.applyMatrix4(m.compose(new THREE.Vector3((b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2, 0), q.setFromAxisAngle(Z, Math.atan2(b.y2 - b.y1, b.x2 - b.x1)), one)); c.set(pieceColor(b.m, roadAge(level, b.x1)));
      const p = g.attributes.position.array, n = g.attributes.normal.array, k = g.attributes.color.array; for (let i = 0; i < p.length; i += 3) { pos.push(p[i], p[i + 1], p[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); col.push(k[i] * c.r, k[i + 1] * c.g, k[i + 2] * c.b); } g.dispose();
    }
    const k = new Kit(); Object.assign(k, { pos, nor, col }); return k.mesh();
  }

  // ----- the gap between Earth and the Moon -----
  space() {
    const [ax, ay] = this.portA, [bx, by] = this.portB, mid = (ax + bx) / 2, k = new Kit();
    this.trip = t => { const e = ease(t); return [ax + (bx - ax) * e, ay + (by - ay) * e + Math.sin(Math.PI * Math.min(1, Math.max(0, t))) * 5 + 0.3]; };
    for (let i = 2; i < 40; i++) k.ball(0xffffff, 0.13, [...this.trip(i / 41), -5.6], 1, undefined, 0);
    k.ball(0x3d8fd0, 9, [mid - 20, by - 17, -48], 1, [0.3, 0, 0.3], 2); for (let i = 0, R = rng(4); i < 16; i++) { const a = R() * 6.3, b = R() * 1.5, r = 8.7; k.ball(i % 4 ? 0x6fae55 : 0xffffff, 1.6 + R() * 1.6, [mid - 20 + Math.cos(a) * Math.cos(b) * r, by - 17 + Math.sin(b) * r, -48 + Math.sin(a) * Math.cos(b) * r], [1.2, 0.55, 1.2], undefined, 1); }
    k.ball(0xe8a56a, 5, [mid + 24, by + 17, -62], 1, [0.4, 0, 0.3], 2); k.add(new THREE.TorusGeometry(8, 0.7, 3, 36), 0xf3d9b0, [mid + 24, by + 17, -62], [1.25, 0.25, 0], [1, 1, 0.25]);
    for (let i = 0, R = rng(8); i < 26; i++) props.rock(k, ax + 14 + R() * (bx - ax - 28), by - 12 + R() * 8, -6 - R() * 30, 0.5 + R() * 1.1, R, 0x8f86a0);
    const sky = this.planets = k.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: true, fog: false })); sky.castShadow = sky.receiveShadow = false; this.scene.add(sky);
    const r = new Kit(); props.rocket(r, 0, -3.4, 0, 1.05); this.ship = new THREE.Group(); const body = r.mesh();
    // props.rocket brings its own gantry; the ship flies without it
    { const p = body.geometry.attributes.position; for (let i = 0; i < p.count; i += 3) if (Math.max(p.getX(i), p.getX(i + 1), p.getX(i + 2)) < -0.55 && Math.min(p.getX(i), p.getX(i + 1), p.getX(i + 2)) < -1.6) for (let j = 0; j < 3; j++) p.setXYZ(i + j, 0, 0, 0); }
    const f = new Kit().add(new THREE.ConeGeometry(0.62, 3, 8), 0xffb03a, [0, -4.7, 0], [Math.PI, 0, 0]).add(new THREE.ConeGeometry(0.34, 1.9, 8), 0xfff3c0, [0, -4.2, 0.1], [Math.PI, 0, 0]).mesh(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); f.castShadow = false;
    this.ship.add(body, f); this.flame = f; this.scene.add(this.ship);
  }
  // The ship keeps pace with the scroll: it leaves one pad as you pass it and lands on the other
  moveShip(t) {
    const p = Math.max(0, Math.min(1, (this.x - this.portA[0] - 2) / (this.portB[0] - this.portA[0] - 4))), [x, y] = this.trip(p), out = p > 0.001 && p < 0.999;
    this.ship.position.set(x, y + 3.4, -5.6); this.ship.rotation.z = -1.25 * ease(p / 0.3) * (1 - ease((p - 0.68) / 0.3)); this.flame.visible = out; this.flame.scale.y = 0.85 + Math.sin(t * 40) * 0.15; return p;
  }

  // Colours drift from one age to the next around each border
  mood() {
    let a = this.spots[0].level.age, b = a, t = 0;
    for (const s of this.spots) if (s.first && s.i) { const mid = s.fromEarth ? this.portA[0] + 24 : s.x - s.left, w = s.fromEarth ? 20 : FADE; if (this.x > mid - w) { a = this.spots[s.i - 1].level.age; b = s.level.age; t = ease((this.x - mid + w) / (2 * w)); } }
    this.age = t > 0.5 ? b : a; const id = a + b + t.toFixed(2); if (id === this.moodId) return; this.moodId = id;
    const A = LOOK[a], B = LOOK[b], g = this.sky, gr = g.createLinearGradient(0, 0, 0, 512);
    A.sky.forEach((c, i) => gr.addColorStop([0, 0.3, 0.6][i], '#' + mix(c, B.sky[i], t).getHexString())); g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    const s = (A.stars ? 1 - t : 0) + (B.stars ? t : 0); this.planets.material.opacity = s; this.planets.visible = s > 0.02;   // planets come out with the stars
    if (s > 0.02) { g.fillStyle = '#fff'; for (const [x, y, r, o] of this.stars) { g.globalAlpha = o * s; g.fillRect(x, y, r, r); } }
    this.scene.background.needsUpdate = true; this.scene.fog.color.copy(mix(A.fog, B.fog, t)); this.sun.color.copy(mix(A.sun, B.sun, t)); this.hemi.color.copy(mix(A.ambient[0], B.ambient[0], t)); this.hemi.groundColor.copy(mix(A.ambient[1], B.ambient[1], t));
  }

  render(dt, w, h, onPins) {
    const V = this.view, now = (this.clock = (this.clock || 0) + dt), F = this.flight;
    if (F) { F.t += dt / 6; const a = this.portA[0] - 6, b = this.portB[0] + 6; this.x = this.goal = a + (b - a) * ease(F.t); if (F.t >= 1) this.skip(); }
    else this.x += (this.goal - this.x) * (1 - Math.exp(-dt * 7));
    this.load(1); this.mood(); this.moveShip(now);
    const s = this.spots.findLast(s => s.x - s.left <= this.x) || this.spots[0], f = ease((this.x - s.x) / s.level.gap), base = s.y + (s.level.yR || 0) * f; this.y += (base - this.y) * (1 - Math.exp(-dt * 4));
    const tan = Math.tan(this.cam.fov * Math.PI / 360), d = Math.max(76, 30 / (2 * tan * w / h)), az = -0.2, el = 0.27;
    this.cam.aspect = w / h; this.cam.position.set(this.x + Math.sin(az) * Math.cos(el) * d, this.y + 2 + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d); this.cam.lookAt(this.x, this.y + 2, 0); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
    this.scene.fog.near = d + 28; this.scene.fog.far = d + 170;
    this.sun.position.set(this.x - 22, this.y + 44, 30); this.sun.target.position.set(this.x, this.y, -8);
    this.portal.visible = !this.noPortal && Math.abs(this.gate[0] - this.x) < 90; this.inside.visible = !!this.portalOpen; this.disc.material.color.set(this.portalOpen ? 0x8cd4ff : 0x59636c); this.portal.position.y = this.gate[1] + Math.sin(now * 0.8) * 0.25;
    V.r.render(this.scene, this.cam);
    const P = new THREE.Vector3(), at = (x, y, z = 0) => { P.set(x, y, z).project(this.cam); return [(P.x + 1) / 2 * w, (1 - P.y) / 2 * h]; };
    const pins = this.spots.map(s => { const x = s.x + s.level.gap / 2; return Math.abs(x - this.x) > 70 ? null : at(x, s.y + s.pin); });
    for (const f of this.forks) f.ids.forEach((i, j) => { const q = f.stops?.[j]; pins[i] = q && Math.abs(f.x - this.x) < 75 ? at(f.s.x + q[0], f.s.y + q[1] + 2.4, q[2]) : null; });
    onPins?.(pins, this.spots.filter(s => s.first).map(s => Math.abs(s.x - this.x) > 80 ? null : at(s.x - s.left + 2.2, s.y + (s.fromEarth ? 13 : 8.6))), this.forks.map(f => Math.abs(f.x - this.x) > 70 ? null : at(f.x + 2.3, f.y + 3.1)), Math.abs(this.gate[0] - this.x) > 70 ? null : at(this.gate[0], this.gate[1] + 6, this.gate[2]));
  }
}
