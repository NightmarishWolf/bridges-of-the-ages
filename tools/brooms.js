// Finds a hiding place for the broom on every level, and checks the ones in js/brooms.js.
//   node tools/brooms.js           hides one on each level that has none, or whose hiding place no longer works
//   node tools/brooms.js --check   only checks (part of npm test)
// A good place is on land, leaning on the back of something, out of sight in the views the game opens with
// (also when sliding along the bridge or riding along with a test), yet in plain sight from somewhere a player can turn the camera to.
import { writeFileSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
const ink = { createLinearGradient: () => ({ addColorStop() {} }), fillRect() {} };
globalThis.document = { createElement: () => ({ getContext: () => ink }) }; globalThis.devicePixelRatio = 1;
const THREE = await import('../vendor/three.module.min.js'), { View } = await import('../js/scene.js'), { rng } = await import('../js/models.js'), { LEVELS } = await import('../js/levels.js'), { BROOMS } = await import('../js/brooms.js');
const WIDE = 1280, HIGH = 720, LENGTH = 1.4, SPOTS = [0.04, 0.2, 0.36, 0.52, 0.68, 0.84, 0.98];

// The game's own landscape and camera, without a screen
function open(level) {
  const v = Object.create(View.prototype), G = () => new THREE.Group();
  Object.assign(v, { r: { domElement: { clientWidth: WIDE, clientHeight: HIGH }, setPixelRatio() {}, setSize() {}, render() {} }, scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(28, 1, 0.5, 400), now: { az: 0, el: 0, x: 0, y: 0, d: 30 }, goal: {}, world: G(), bridge: G(), marks: G(), fx: G(), hemi: new THREE.HemisphereLight(), sun: new THREE.DirectionalLight(), pieces: new Map(), bars: new Map(), t: 0, bits: [], inset: { left: 0, right: 0, top: 0, bottom: 0 } });
  const kept = BROOMS[level.id]; delete BROOMS[level.id]; v.setLevel(level); if (kept) BROOMS[level.id] = kept; return v;
}
// Every solid triangle that stays where it is, as corner + two edges
function solid(v) {
  const out = [], p = new THREE.Vector3(); v.world.updateMatrixWorld(true); const skip = new Set([v.surface, v.tide, v.spume, v.breeze, v.sailor, v.flag, v.ship, ...v.clouds, ...v.puffs, ...v.discs]);
  const walk = o => { if (skip.has(o)) return; if (o.isMesh && !o.material.transparent) { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, a = g.attributes.position; for (let i = 0; i + 2 < a.count; i += 3) { const q = [0, 1, 2].map(j => p.fromBufferAttribute(a, i + j).applyMatrix4(o.matrixWorld).toArray()); if (Math.min(q[0][2], q[1][2], q[2][2]) > -45) out.push(...q[0], ...q[1].map((n, j) => n - q[0][j]), ...q[2].map((n, j) => n - q[0][j])); } } o.children.forEach(walk); };
  walk(v.world); return new Float64Array(out);
}
// How far a ray gets, up to max
function cast(T, o, d, max, any) {
  let best = max; const [ox, oy, oz] = o, [dx, dy, dz] = d;
  for (let i = 0; i < T.length; i += 9) {
    const ax = T[i + 3], ay = T[i + 4], az = T[i + 5], bx = T[i + 6], by = T[i + 7], bz = T[i + 8], px = dy * bz - dz * by, py = dz * bx - dx * bz, pz = dx * by - dy * bx, det = ax * px + ay * py + az * pz; if (det > -1e-9 && det < 1e-9) continue;
    const sx = ox - T[i], sy = oy - T[i + 1], sz = oz - T[i + 2], u = (sx * px + sy * py + sz * pz) / det; if (u < 0 || u > 1) continue;
    const qx = sy * az - sz * ay, qy = sz * ax - sx * az, qz = sx * ay - sy * ax, w = (dx * qx + dy * qy + dz * qz) / det; if (w < 0 || u + w > 1) continue;
    const t = (bx * qx + by * qy + bz * qz) / det; if (t > 1e-4 && t < best) { best = t; if (any) return t; }
  }
  return best;
}
// Only the triangles near a spot on the ground
function close(T, x, z, r = 1.8) {
  const out = []; for (let i = 0; i < T.length; i += 9) { const a = T[i] - x, b = T[i + 2] - z; if (Math.min(a, a + T[i + 3], a + T[i + 6]) < r && Math.max(a, a + T[i + 3], a + T[i + 6]) > -r && Math.min(b, b + T[i + 5], b + T[i + 8]) < r && Math.max(b, b + T[i + 5], b + T[i + 8]) > -r) for (let j = 0; j < 9; j++) out.push(T[i + j]); }
  return out;
}
const sub = (a, b) => a.map((n, i) => n - b[i]), len = a => Math.hypot(...a), unit = a => { const l = len(a); return a.map(n => n / l); }, along = (b, t) => [0, 1, 2].map(i => b[i] + (b[i + 3] - b[i]) * t);
const look = v => { v.snap = true; v.render(0); v.cam.updateMatrixWorld(); return { at: v.cam.position.toArray(), m: new THREE.Matrix4().multiplyMatrices(v.cam.projectionMatrix, v.cam.matrixWorldInverse) }; };

// The views nobody has to look for: building, and watching a test, at every place along the bridge
function plainViews(v) {
  const V = [], { gap } = v.level; v.frame('build'); const far = v.long ? gap - 36 : 0;
  for (const zoom of [1, 0.6]) for (let x = v.long ? -10 : -8; x <= far + (v.long ? 14 : 8); x += 8) { v.goal.zoom = zoom; v.goal.px = 0; v.goal.py = 0; v.goal.px = x; V.push(look(v)); }
  v.frame('run'); if (!v.long) V.push(look(v)); else for (let x = 2; x <= gap + 4; x += 6) { v.box.x = x; v.box.y = v.rise(x) - 2.5; V.push(look(v)); }
  return V;
}
// Views a player can reach by turning, sliding and zooming in, held to the game's own limits
function turnedViews(v) {
  const V = [], { gap } = v.level; v.frame('build'); const zoom = v.goal.zoom = v.long ? 0.3 : 0.45, lim = [-1e6, 1e6].map(d => { v.pan(-d, 0); return v.goal.px; }), n = Math.max(4, Math.ceil((lim[1] - lim[0]) / 7));
  for (const az of [-1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2]) for (const el of [0.08, 0.35, 0.7, 1.1]) for (let i = 0; i <= n; i++) for (const py of [0, 5]) { Object.assign(v.goal, { az, el, zoom, px: lim[0] + (lim[1] - lim[0]) * i / n, py }); V.push(look(v)); }
  return V;
}
const P = new THREE.Vector3(), onScreen = (c, p) => { P.set(...p).applyMatrix4(c.m); return Math.abs(P.x) < 0.97 && Math.abs(P.y) < 0.95 && P.z < 1 ? [P.x * WIDE / 2, P.y * HIGH / 2] : null; };
// The share of the broom that a view shows
const seen = (T, c, b, enough = 1) => { let n = 0; for (const t of SPOTS) { const p = along(b, t); if (!onScreen(c, p)) continue; const d = sub(p, c.at), l = len(d); if (cast(T, c.at, d.map(q => q / l), l - 0.07, true) >= l - 0.07 && ++n / SPOTS.length >= enough) break; } return n / SPOTS.length; };
const tall = (c, b) => { const p = onScreen(c, along(b, 0)), q = onScreen(c, along(b, 1)); return p && q ? Math.hypot(p[0] - q[0], p[1] - q[1]) : 0; };
// Still on the ground, and still leaning on something: the landscape may have changed since
const stands = (T, b) => { const a = cast(T, [b[0], b[1] + 0.4, b[2]], [0, -1, 0], 2), d = unit([b[3] - b[0], 0, b[5] - b[2]]); return Math.abs(a - 0.4) < 0.1 && cast(T, [b[3] - d[0] * 0.2, b[1] + LENGTH * 0.93, b[5] - d[2] * 0.2], d, 1) < 0.45; };
const hidden = (T, plain, b) => plain.every(c => seen(T, c, b, 0.1) === 0);
const shows = (T, c, b) => tall(c, b) >= 34 && seen(T, c, b, 0.7) >= 0.7;

function hide(v, T, plain, turned, R) {
  const { gap: W } = v.level, found = [], all = T;
  for (let n = 0; n < (found.length ? 12000 : 90000) && found.length < 6; n++) {
    const far = n < 12000 ? 1 : 1.7, z = -3.4 - R() * 18 * far, d = 1.5 + R() * 17 * far, u = R() < 0.5 ? -d : W + d, x = u + v.river(z); if (u > W + 9 && z > -6 && v.catapult) continue;
    const T = close(all, x, z);
    const drop = cast(T, [x, 60, z], [0, -1, 0], 200), y = 60 - drop; if (Math.abs(y - v.height(u, z)) > 0.7) continue;      // open ground, not a roof or a treetop
    const a = -Math.PI / 2 + (R() - 0.5) * 2.4, dir = [Math.cos(a), 0, -Math.sin(a)], wall = cast(T, [x, y + LENGTH * 0.93, z], dir, 1); if (wall < 0.18 || wall > 0.75) continue;      // something to lean on
    const h = Math.sqrt(LENGTH ** 2 - (wall - 0.04) ** 2), b = [x, y, z, x + dir[0] * (wall - 0.04), y + h, z + dir[2] * (wall - 0.04)].map(n => Math.round(n * 100) / 100);
    const side = [dir[2] * 0.13, 0, -dir[0] * 0.13], way = unit(sub(b.slice(3), b)), clear = [-1, 0, 1].every(s => { const o = [0, 1, 2].map(i => b[i] + side[i] * s + (i === 1 ? 0.12 : 0)); return cast(T, o, way, LENGTH * 0.85, true) >= LENGTH * 0.85; }); if (!clear) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([p, q]) => cast(T, [b[0], b[1] + 0.2, b[2]], [p, 0, q], 0.17, true) < 0.17) || !hidden(all, plain, b)) continue;
    const near = turned.filter(c => tall(c, b) >= 34), good = near.filter(c => shows(all, c, b)).length; if (good < (n < 12000 ? 4 : 2)) continue;
    found.push({ b, open: good / near.length });
  }
  return found.sort((p, q) => p.open - q.open)[Math.floor(found.length / 4)]?.b;      // hard to find, but not the very hardest
}

const args = process.argv.slice(2), only = args.filter(a => a[0] !== '-'), check = args.includes('--check'), list = LEVELS.filter(l => !only.length || only.includes(l.id));
if (args.includes('--part')) {                       // one of several workers: a line of JSON for each level that needs something
  for (const level of list) {
    const v = open(level), T = solid(v), plain = plainViews(v), turned = turnedViews(v), b = BROOMS[level.id];
    if (b && !args.includes('--new') && stands(T, b) && hidden(T, plain, b) && turned.some(c => shows(T, c, b))) continue;
    const [p, q, r = 0] = [...level.id].map(c => c.charCodeAt(0)); console.log(JSON.stringify([level.id, check ? null : hide(v, T, plain, turned, rng(p * 1009 + q * 131 + r)) || null]));
  }
  process.exit(0);
}
const n = Math.min(list.length, availableParallelism()), parts = await Promise.all([...Array(n)].map((_, i) => new Promise((done, fail) => execFile(process.execPath, [fileURLToPath(import.meta.url), '--part', ...(check ? ['--check'] : only.length ? ['--new'] : []), ...list.filter((_, j) => j % n === i).map(l => l.id)], (e, out) => (e ? fail(e) : done(out.split('\n').filter(Boolean).map(t => JSON.parse(t))))))));
let bad = 0, made = 0;
for (const [id, spot] of parts.flat()) if (spot) { BROOMS[id] = spot; made++; console.log(id, spot.join(' ')); } else { bad++; console.log(`FAIL ${id}: ${!check ? 'no hiding place found' : (BROOMS[id] ? 'its broom is in plain sight, can not be found, or no longer stands on anything' : 'has no broom') + '. Run node tools/brooms.js'}`); }
if (made) writeFileSync(new URL('../js/brooms.js', import.meta.url), `// A broom is hidden on every level. Where it stands, then where its handle leans: x, y, z twice. Made and checked by tools/brooms.js; do not edit by hand.\nexport const BROOMS = {\n${LEVELS.filter(l => BROOMS[l.id]).map(l => `  ${l.id}: [${BROOMS[l.id].join(', ')}],`).join('\n')}\n};\n`);
if (check && !bad) console.log(`ok   a broom is hidden on ${list.length} levels`);
process.exit(bad ? 1 : 0);
