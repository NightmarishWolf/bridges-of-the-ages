// What the player has built, and every way to change it. No drawing, so the tests use it too.
import { MATERIALS, PARTS, WIRED } from './physics3.js';
import { WIDE } from './level.js';
import { SOLUTIONS } from './solutions.js';
export const STEP = 0.5;
const sub = (a, b) => [a.x - b.x, a.y - b.y, a.z - b.z], len = v => Math.hypot(...v), P = (x, y, z) => ({ x, y, z });
const round = v => Math.round(v * 1000) / 1000;

// A bridge saved when the road had another width: its road edges move out to today's width, and everything else stays
function widen(d) {
  const joints = d.joints.map(j => ({ ...j })), at = new Map(joints.map(j => [j.id, j]));
  for (const r of d.rows) { const a = at.get(r.l), b = at.get(r.r); if (!a || !b) continue; const k = WIDE * 2 / (Math.hypot(b.x - a.x, b.z - a.z) || 1); for (const q of ['x', 'z']) { const m = (a[q] + b[q]) / 2, h = (b[q] - a[q]) / 2 * k; a[q] = round(m - h); b[q] = round(m + h); } }
  return { ...d, joints, wide: WIDE };
}

export class Design {
  constructor(level, data) { this.level = level; this.load(data); }
  load(data) { let d = data || {}; if (d.rows && d.wide !== WIDE) d = widen(d); this.n = d.n || 1; this.joints = new Map([...this.level.joints, ...(d.joints || [])].map(j => [j.id, { ...j }])); this.rows = [...this.level.rows, ...(d.rows || [])].map(r => ({ ...r })); this.beams = (d.beams || []).map(b => ({ ...b })); this.panels = (d.panels || []).map(p => ({ ...p })); this.splits = structuredClone(d.splits || []); this.parts = (d.parts || []).map(p => ({ ...p })); this.hubs = structuredClone(d.hubs || []); }
  save() { return { n: this.n, wide: WIDE, joints: [...this.joints.values()].filter(j => !j.fixed), rows: this.rows.filter(r => !r.fixed), beams: this.beams, panels: this.panels, ...(this.splits.length ? { splits: this.splits } : {}), ...(this.parts.length ? { parts: this.parts } : {}), ...(this.hubs.length ? { hubs: this.hubs } : {}) }; }
  plain() { return { joints: [...this.joints.values()], rows: this.rows, beams: this.beams, panels: this.panels, splits: this.splits, parts: this.parts, hubs: this.hubs }; }
  id(k) { return k + this.n++; }
  near(p, r = 0.06) { for (const j of this.joints.values()) if (len(sub(j, p)) < r) return j; return null; }
  get cost() { let c = 0; for (const b of this.beams) c += MATERIALS[b.m].lift ? MATERIALS[b.m].cost : MATERIALS[b.m].cost * len(sub(this.joints.get(b.a), this.joints.get(b.b))); for (const p of this.panels) { const a = this.centre(p.a), b = this.centre(p.b); c += MATERIALS.road.cost * len(sub(a, b)); } for (const p of this.parts) c += PARTS[p.m].costs?.[p.size || 0] ?? PARTS[p.m].cost; return Math.round(c + this.hubs.length * PARTS.hub.cost); }

  // ----- road -----
  row(id) { return this.rows.find(r => r.id === id); }
  centre(id) { const r = this.row(id), a = this.joints.get(r.l), b = this.joints.get(r.r); return P((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); }
  heading(id) { const r = this.row(id), a = this.joints.get(r.l), b = this.joints.get(r.r), l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [(b.z - a.z) / l, -(b.x - a.x) / l]; }
  // A new panel from a row towards a point. It turns evenly, so panels in a line make a clean curve. Ends on another row if the point is on one
  planRoad(id, to, rise = 0, onto = null, cube = false) {
    const A = this.centre(id), r = this.row(id); let h = this.heading(id), [l, q] = [r.l, r.r]; const M = MATERIALS.road;
    let dx = to.x - A.x, dz = to.z - A.z; if (dx * h[0] + dz * h[1] < 0) { h = [-h[0], -h[1]]; [l, q] = [q, l]; }
    if (onto && onto !== id) {
      const B = this.centre(onto), o = this.row(onto), k = this.heading(onto); let [bl, br] = [o.l, o.r]; const cx = B.x - A.x, cz = B.z - A.z; if (k[0] * cx + k[1] * cz < 0) [bl, br] = [br, bl];
      const L = len(sub(B, A)), e = [[l, bl], [q, br]].map(([a, b]) => len(sub(this.joints.get(a), this.joints.get(b)))), taken = this.panels.some(p => p.a === id && p.b === onto || p.b === id && p.a === onto);
      if (L <= M.max + 0.6 && Math.min(...e) > 0.35 && Math.max(...e) < 4.6 && !taken) return { from: id, onto, al: l, ar: q, bl, br, to: B };
    }
    // On the 3D grid the middle of the new edge goes to a grid point, and the edge faces the way the panel runs, so a straight road lies straight on the grid
    if (cube) {
      const k = Math.min(1, M.max / (Math.hypot(dx, dz) || 1)), g = [Math.round((A.x + dx * k) * 2) / 2, Math.round((A.z + dz * k) * 2) / 2], y = Math.round((A.y + rise) * 4) / 4; let best = null, top = 1e9;
      for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const x = g[0] + i / 2, z = g[1] + j / 2, u = x - A.x, v = z - A.z, f = u * h[0] + v * h[1], s = -u * h[1] + v * h[0], L = Math.hypot(u, v), off = Math.hypot(u - dx * k, v - dz * k); if (L < 0.95 || L > M.max + 0.02 || f <= 0 || Math.abs(Math.atan2(s, f)) > Math.PI / 4.5 || off >= top) continue; const e = [u / L, v / L], bl = P(x + e[1] * WIDE, y, z - e[0] * WIDE), br = P(x - e[1] * WIDE, y, z + e[0] * WIDE); if (Math.min(len(sub(bl, this.joints.get(l))), len(sub(br, this.joints.get(q)))) < 0.5 || Math.max(len(sub(bl, this.joints.get(l))), len(sub(br, this.joints.get(q)))) > 4.5) continue; top = off; best = { from: id, al: l, ar: q, to: P(x, y, z), h: e, bl, br }; }
      if (best) return best;
    }
    const fwd = dx * h[0] + dz * h[1], lat = -dx * h[1] + dz * h[0], L = Math.max(1, Math.min(M.max, Math.round(Math.hypot(fwd, lat) / STEP) * STEP)), most = Math.min(Math.PI / 6, Math.asin(L / 4.8)), D = Math.PI / 72;
    let t = Math.round(Math.atan2(lat, fwd) / D) * D; t = Math.max(-most, Math.min(most, t));
    const turn = (a) => [h[0] * Math.cos(a) - h[1] * Math.sin(a), h[1] * Math.cos(a) + h[0] * Math.sin(a)], c = turn(t), e = turn(2 * t), B = P(A.x + c[0] * L, A.y + rise, A.z + c[1] * L);
    return { from: id, al: l, ar: q, to: B, h: e, bl: P(B.x + e[1] * WIDE, B.y, B.z - e[0] * WIDE), br: P(B.x - e[1] * WIDE, B.y, B.z + e[0] * WIDE) };
  }
  addRoad(plan) {
    let { onto: b, bl, br } = plan;
    if (!b) { const il = this.id('j'), ir = this.id('j'); for (const [i, p, m] of [[il, bl, ir], [ir, br, il]]) this.joints.set(i, { id: i, x: round(p.x), y: round(p.y), z: round(p.z), mate: m, h: plan.h.map(round) }); b = this.id('r'); this.rows.push({ id: b, l: il, r: ir }); bl = il; br = ir; }
    this.panels.push({ id: this.id('p'), a: plan.from, b, al: plan.al, ar: plan.ar, bl, br }); return b;
  }

  // A junction goes on the end of a road: a round platform with that edge as one of its four sides. Each of the other three takes a road
  planHub(id, rise = 0) {
    const r = this.row(id), A = this.centre(id), uses = this.panels.filter(p => p.a === id || p.b === id), fixed = this.joints.get(r.l); let h = r.fixed ? fixed.h : this.heading(id); if (r.fixed && this.level.ends?.[id] || r.fixed && id === this.level.goal) h = [-h[0], -h[1]];
    const o = uses[0], m = o && this.centre(o.a === id ? o.b : o.a); if (m && (A.x - m.x) * h[0] + (A.z - m.z) * h[1] < 0) h = [-h[0], -h[1]]; if (uses.length > 1 || this.hubs.some(k => k.rows.includes(id))) return null;
    const D = 3, at = (a, b, y = A.y + rise) => P(A.x + h[0] * a - h[1] * b, y, A.z + h[1] * a + h[0] * b), L = this.joints.get(r.l), onLeft = (L.x - A.x) * h[1] - (L.z - A.z) * h[0] > 0, W = WIDE;
    return { id, h, near: onLeft ? [r.l, r.r] : [r.r, r.l], rim: [at(D - W, D), at(D + W, D), at(2 * D, W), at(2 * D, -W), at(D + W, -D), at(D - W, -D)], c: at(D, 0), low: at(D, 0, A.y + rise - 1.3) };      // left, right of the edge, then round: right side, far side, left side
  }
  addHub(q) {
    const put = (p, h, mate) => { const i = this.id('j'); this.joints.set(i, { id: i, x: round(p.x), y: round(p.y), z: round(p.z), h: h.map(round), rim: true, ...(mate ? { mate } : {}) }); return i; }, h = q.h, side = [-h[1], h[0]], n = [put(q.rim[0], side), put(q.rim[1], side), put(q.rim[2], h), put(q.rim[3], h), put(q.rim[4], side), put(q.rim[5], side)], c = put(q.c, h), low = put(q.low, h), edge = (l, r) => { const i = this.id('r'); this.rows.push({ id: i, l, r }); return i; };
    const [L, R] = q.near, k = { id: this.id('h'), j: [L, R, ...n], c, low, rows: [q.id, edge(n[1], n[0]), edge(n[3], n[2]), edge(n[5], n[4])] }; this.hubs.push(k); return k;
  }
  // Every two road edges that traffic can go between
  ways() { return [...this.panels.map(p => [p.a, p.b]), ...this.hubs.flatMap(h => h.rows.flatMap((a, i) => h.rows.slice(i + 1).map(b => [a, b])))]; }

  // ----- trace: a guide line that is bent into an arch or a road path, then filled with pieces -----
  // An end of a guide is { j: joint }, { row: road edge } or { p: point }. Gone if what it was on is gone
  tip(e) { return !e ? null : e.j ? this.joints.get(e.j) || null : e.row ? this.row(e.row) ? this.centre(e.row) : null : e.p; }
  // Which way road leaves an edge: away from the road that is there, otherwise towards a point
  leaves(id, to) { const c = this.centre(id), h = this.heading(id), o = this.panels.find(p => p.a === id || p.b === id), q = o ? this.centre(o.a === id ? o.b : o.a) : null, s = q ? (c.x - q.x) * h[0] + (c.z - q.z) * h[1] : (to.x - c.x) * h[0] + (to.z - c.z) * h[1]; return s < 0 ? [-h[0], -h[1]] : h; }
  // The directions a guide can be bent in: v up (square to the line), r sideways
  bends(g) {
    const A = this.tip(g.a), B = this.tip(g.b), c = sub(B, A), L = len(c) || 1, l = Math.hypot(c[0], c[2]), h = l > 0.1 ? [c[0] / l, c[2] / l] : A.h || [1, 0], r = [-h[1], 0, h[0]]; if (g.road) return { f: [h[0], 0, h[1]], v: [0, 1, 0], r };
    const f = c.map(v => v / L), v = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]]; return { f, v: v[1] < -1e-6 || Math.abs(v[1]) < 1e-6 && v[0] < 0 ? v.map(k => -k) : v, r };
  }
  // What the two ends of a guide look at: the nearest node, or each other. g.way: the nodes of a guide with more than one bend, as points in the air
  sights(g, twin) { const w = twin ? twin.way : g.way; return w?.length ? [w[0], w.at(-1)] : [twin ? twin.b : this.tip(g.b), twin ? twin.a : this.tip(g.a)]; }
  // A smooth line through any number of nodes. Road leaves and meets its road edges straight on. knots: where the nodes are on it, 0 to 1
  through(g, A, B, way, twin) {
    const q = [A, ...way, B].map(p => [p.x, p.y, p.z]), n = q.length - 1, t = [0]; for (let i = 0; i < n; i++) t.push(t[i] + Math.max(0.1, Math.sqrt(len(q[i + 1].map((v, k) => v - q[i][k]))))); const dt = i => t[i + 1] - t[i], go = i => q[i + 1].map((v, k) => (v - q[i][k]) / dt(i)), m = [];
    for (let i = 1; i < n; i++) { const a = go(i - 1), b = go(i), x = dt(i - 1), y = dt(i); m[i] = a.map((v, k) => (v * y + b[k] * x) / (x + y)); } const free = (a, b) => a.map((v, k) => 1.5 * v - 0.5 * b[k]); m[0] = free(go(0), m[1]); m[n] = free(go(n - 1), m[n - 1]);
    if (g.road) { const [a, b] = this.sights(g, twin), lead = (id, to, i, s) => { const h = this.leaves(id, to), v = Math.hypot(...go(i)) * s; m[i ? n : 0] = [h[0] * v, m[i ? n : 0][1], h[1] * v]; }; lead(g.a.row, a, 0, 1); if (g.b.row) lead(g.b.row, b, n - 1, -1); }
    const at = s => { s *= t[n]; let i = 0; while (i < n - 1 && t[i + 1] < s) i++; const w = dt(i), u = (s - t[i]) / w, c = [(1 + 2 * u) * (1 - u) ** 2, u * (1 - u) ** 2 * w, u * u * (3 - 2 * u), u * u * (u - 1) * w]; return P(...[0, 1, 2].map(k => q[i][k] * c[0] + m[i][k] * c[1] + q[i + 1][k] * c[2] + m[i + 1][k] * c[3])); };
    at.knots = t.map(v => v / t[n]); return at;
  }
  // The guide as a function of t, 0 to 1. Arches are parabolas, the shape that carries an even load best. A road path leaves and meets its road edges straight on
  curve(g, twin) {
    const A = twin ? twin.a : this.tip(g.a), B = twin ? twin.b : this.tip(g.b); if (g.way) return this.through(g, A, B, twin ? twin.way : g.way, twin); const { v, r } = this.bends(g), W = twin ? twin.w : [0, 1, 2].map(k => v[k] * g.up + r[k] * g.side), mix = (q, k) => P(q.x + W[0] * k, q.y + W[1] * k, q.z + W[2] * k);
    if (!g.road) return t => mix(P(A.x + (B.x - A.x) * t, A.y + (B.y - A.y) * t, A.z + (B.z - A.z) * t), 4 * t * (1 - t));
    const L = Math.hypot(B.x - A.x, B.z - A.z), ha = this.leaves(g.a.row, B), P1 = [A.x + ha[0] * L / 3, A.z + ha[1] * L / 3]; let P2; if (g.b.row) { const hb = this.leaves(g.b.row, A); P2 = [B.x + hb[0] * L / 3, B.z + hb[1] * L / 3]; } else { const Q = [A.x + ha[0] * L / 2, A.z + ha[1] * L / 2]; P2 = [B.x + (Q[0] - B.x) * 2 / 3, B.z + (Q[1] - B.z) * 2 / 3]; }
    return t => { const s = 1 - t, b = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t]; return mix(P(A.x * b[0] + P1[0] * b[1] + P2[0] * b[2] + B.x * b[3], A.y + (B.y - A.y) * t, A.z * b[0] + P1[1] * b[1] + P2[1] * b[2] + B.z * b[3]), 16 * t * t * s * s); };
  }
  // Cuts a guide into n equal pieces of material m, or as few as will do. Gives the points, the pieces to place, and what is wrong with them
  trace(g, m, n = 0, twin) {
    const at = this.curve(g, twin), N = 160 + 40 * (g.way?.length || 0), [toA, toB] = this.sights(g, twin), pts = Array.from({ length: N + 1 }, (_, i) => at(i / N)), sum = [0]; for (let i = 1; i <= N; i++) sum.push(sum[i - 1] + len(sub(pts[i], pts[i - 1]))); const L = sum[N], max = MATERIALS[m].max, A = twin ? twin.a : this.tip(g.a), B = twin ? twin.b : this.tip(g.b), out = { line: pts, long: L, pts: [], list: [], why: '', steep: 0 };
    let bent = 0; for (let i = 8; i < N; i += 8) { const p = sub(pts[i], pts[i - 8]), q = sub(pts[i + 8] || pts[N], pts[i]); bent += Math.acos(Math.max(-1, Math.min(1, (p[0] * q[0] + p[1] * q[1] + p[2] * q[2]) / (len(p) * len(q) || 1)))); }
    const min = g.road ? 1 : 0.5, least = Math.max(1, Math.ceil(L / max - 0.004)), most = Math.max(least, Math.floor(L / min)); out.n = n = Math.max(least, Math.min(most, n || Math.max(least, Math.ceil(bent / 0.35 - 0.05)))); out.least = least; out.most = most; if (L < min) return { ...out, why: 'The guide is too short.' };
    let k = 0; const where = s => { while (k < N - 1 && sum[k + 1] < s) k++; const f = (s - sum[k]) / (sum[k + 1] - sum[k] || 1), p = pts[k], q = pts[k + 1]; return P(p.x + (q.x - p.x) * f, p.y + (q.y - p.y) * f, p.z + (q.z - p.z) * f); };
    for (let i = 0; i <= n; i++) out.pts.push(i === 0 ? A : i === n ? B : where(L * i / n));
    if (!g.road) {
      // Joints that are there already, close to the guide, become part of it
      for (let i = 1; i < n; i++) { const j = this.near(out.pts[i], 0.3); if (j && !j.balloon && !out.pts.includes(j)) out.pts[i] = j; }
      for (let i = 0; i < n; i++) { const [a, b] = [out.pts[i], out.pts[i + 1]]; if (len(sub(a, b)) > max + 0.02) out.why ||= 'The pieces would be too long. Use + for more of them.'; if (this.banned(a, b)) out.why ||= 'The guide runs through a red zone.'; out.list.push([a, b]); } return out;
    }
    // Road: every edge lies square to the guide. The first and the last may be edges that are there
    const J = i => this.joints.get(i), edge = (id, h) => { const r = this.row(id), q = this.heading(id); return q[0] * h[0] + q[1] * h[1] < 0 ? [r.r, r.l] : [r.l, r.r]; }; let id = g.a.row, [al, ar] = edge(id, this.leaves(id, toA)); if (this.level.limit?.road && this.panels.length + n > this.level.limit.road) out.why = `That is more road than there is: ${this.level.limit.road} pieces on this map.`;
    for (let i = 1; i <= n; i++) {
      const p = out.pts[i], on = i === n && g.b.row, e = sub(out.pts[Math.min(n, i + 1)], out.pts[i - 1]), l = Math.hypot(e[0], e[2]) || 1; let h = [e[0] / l, e[2] / l], bl, br; if (i === n && !on) { const u = sub(pts[N], pts[N - 3]), q = Math.hypot(u[0], u[2]) || 1; h = [u[0] / q, u[2] / q]; }
      if (on) { const o = this.leaves(on, toB); h = [-o[0], -o[1]]; [bl, br] = edge(on, h); } else { bl = P(p.x + h[1] * WIDE, p.y, p.z - h[0] * WIDE); br = P(p.x - h[1] * WIDE, p.y, p.z + h[0] * WIDE); }
      const q = { from: id, al, ar, bl, br, h, to: p, ...(on ? { onto: on } : {}) }, X = v => typeof v === 'string' ? J(v) : v, e1 = len(sub(X(al), X(bl))), e2 = len(sub(X(ar), X(br))), c = this.between(X(al), X(ar));
      if (Math.min(e1, e2) < 0.4 || Math.max(e1, e2) > 4.5 || h[0] * (p.x - c.x) + h[1] * (p.z - c.z) < 0.3 * len(sub(p, c))) q.bad = 'The bend is too tight for road where it is red.'; const up = Math.abs(p.y - c.y) - 0.5 * Math.hypot(p.x - c.x, p.z - c.z); if (up > 0) { out.steep += up; q.bad ||= 'Too steep where it is red: road climbs at most 1 m in 2 m. Drag a grip there to level it.'; } if (this.banned(X(al), X(bl)) || this.banned(X(ar), X(br))) q.bad ||= 'The guide runs through a red zone.'; if (q.bad) out.why ||= q.bad;
      out.list.push(q); al = bl; ar = br; id = null;
    } return out;
  }
  between(a, b) { return P((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); }
  // The same guide on the other side of the road, if one of its ends has a twin there
  twin(g) {
    if (g.road) return null; const A = this.tip(g.a), B = this.tip(g.b), X = this.mirror(A) || g.b.j && this.mirror(B); if (!X) return null; const over = p => p.mate && this.joints.get(p.mate) || (q => this.near(q, 0.2) || q)(X.flip(p)), { v, r } = this.bends(g), w = P(...[0, 1, 2].map(k => A[['x', 'y', 'z'][k]] + v[k] * g.up + r[k] * g.side));
    const a = over(A), b = over(B), c = sub(B, A), e = sub(b, a), l = c[0] * c[0] + c[1] * c[1] + c[2] * c[2] || 1, O = X.flip(A);      // a node keeps its place along the line and its distance from it, mirrored
    const way = g.way?.map(p => { const q = sub(p, A), t = Math.max(0, Math.min(1, (q[0] * c[0] + q[1] * c[1] + q[2] * c[2]) / l)), o = sub(X.flip(P(A.x + q[0] - c[0] * t, A.y + q[1] - c[1] * t, A.z + q[2] - c[2] * t)), O); return P(a.x + e[0] * t + o[0], a.y + e[1] * t + o[1], a.z + e[2] * t + o[2]); });
    return { a, b, w: sub(X.flip(w), O), way };
  }
  // Puts the pieces of a traced guide in place. Gives how many are new
  fill({ list, pts }, g, m) {
    let n = 0; if (g.road) { let r = g.a.row, last = null; for (const q of list) { const o = { ...q, from: r }; if (last) { o.al = last.l; o.ar = last.r; } r = this.addRoad(o); last = this.row(r); n++; } return n; }
    let a = pts[0]; if (!a.id) a = this.near(a) || a; for (let i = 1; i < pts.length; i++) { if (!a.id) { const id = this.id('j'); this.joints.set(id, { id, x: round(a.x), y: round(a.y), z: round(a.z), h: this.tip(g.a).h || [1, 0] }); a = this.joints.get(id); } n += this.addBeam(m, a, pts[i], false); a = pts[i].id ? pts[i] : this.near(pts[i]) || pts[i]; } this.tidy(); return n;
  }

  // ----- pieces -----
  // The mirror stands in the middle of the road between a joint and its twin on the other side, so it turns with the curve
  mirror(j) { const m = j.mate && this.joints.get(j.mate); if (!m) return null; const d = sub(m, j), L = len(d), n = d.map(v => v / L), c = P((j.x + m.x) / 2, (j.y + m.y) / 2, (j.z + m.z) / 2); const off = p => (p.x - c.x) * n[0] + (p.y - c.y) * n[1] + (p.z - c.z) * n[2]; return { off, flip: (p, k = 2) => { const o = off(p) * k; return P(p.x - n[0] * o, p.y - n[1] * o, p.z - n[2] * o); } }; }
  // from: a joint. to: a joint, or a point in the air. Gives the pieces that would be placed, each as [from, to]
  planBeam(m, from, to, both = true) {
    if (MATERIALS[m].lift && (to.id || this.near(to) || to.y < from.y + 0.9 || from.balloon)) return [];      // a balloon goes on a string, above its joint
    if (from.balloon || to.balloon || this.banned(from, to)) return [];
    to = to.id ? to : this.near(to) || to; if (to === from) return []; const out = [[from, to]], X = both && (this.mirror(from) || to.id && this.mirror(to)); if (!X) return this.fits(m, out);
    const twin = p => { if (p.mate) return this.joints.get(p.mate); if (p.mid || Math.abs(X.off(p)) < 0.08) return p; const q = X.flip(p); return this.near(q, 0.12) || (p.id ? null : q); };
    if (!to.id && Math.abs(X.off(to)) < STEP * 0.55) { const c = X.flip(to, 1); out[0][1] = to = this.near(c) || { ...c, mid: true }; }      // under the middle of the road: a joint that both sides share, also further along a curve
    const a = twin(from), b = twin(to); if (a && b && a !== b && !(a === from && b === to) && !(a === to && b === from)) out.push([a, b]); return this.fits(m, out);
  }
  fits(m, list) { return list.filter(([a, b]) => { const L = len(sub(a, b)); return L > 0.2 && L <= MATERIALS[m].max + 0.02 && !(a.id && b.id && this.beams.some(k => k.a === a.id && k.b === b.id || k.a === b.id && k.b === a.id)); }); }
  addBeam(m, from, to, both) {
    const plan = this.planBeam(m, from, to, both), made = [];
    for (const [a, b] of plan) { const ids = [a, b].map(p => { if (p.id) return p.id; const have = this.near(p); if (have) return have.id; const i = this.id('j'); this.joints.set(i, { id: i, x: round(p.x), y: round(p.y), z: round(p.z), h: from.h, ...(p.mid ? { mid: true } : {}), ...(MATERIALS[m].lift ? { balloon: true } : {}) }); made.push(i); return i; }); this.beams.push({ id: this.id('b'), m, a: ids[0], b: ids[1], ...this.wire(m) }); }
    if (made.length === 2) { this.joints.get(made[0]).mate = made[1]; this.joints.get(made[1]).mate = made[0]; } return plan.length;
  }
  // ----- parts on a joint or a road edge, and the numbers that work them -----
  // at: a joint or, for a stop sign, a road edge. Only one of each kind in one place
  addPart(m, at, more) { const k = PARTS[m].edge ? 'r' : 'j'; if (this.parts.some(p => p.m === m && p[k] === at)) return null; const p = { id: this.id('m'), m, [k]: at, ...this.wire(m), ...more }; this.parts.push(p); return p; }
  // A new machine gets the number of the last one of its kind, or the first free one. In front of an airship, winches and pistons work by themselves unless they get a number
  wire(m) { if (!WIRED.includes(m) || this.level.lift && (MATERIALS[m] || m === 'split')) return {}; const all = this.wired(), last = all.filter(p => p.m === m && p.key).at(-1); let key = last?.key; for (let i = 1; !key && i < 10; i++) if (!all.some(p => p.key === i)) key = i; return { key: key || 9, ...(m === 'stop' ? { on: true } : {}) }; }
  wired() { return [...this.beams, ...this.parts, ...this.splits.filter(q => q.m)].filter(p => WIRED.includes(p.m)); }
  thing(id) { return this.beams.find(b => b.id === id) || this.parts.find(p => p.id === id) || this.splits.find(q => q.id === id); }
  // Both ends of a split road edge work together
  set(p, more) { const r = p.m === 'split' && this.rows.find(r => r.l === p.j || r.r === p.j); for (const q of r ? this.splits.filter(q => q.j === r.l || q.j === r.r) : [p]) Object.assign(q, more); }
  // Where a machine is: the middle of a piece, its joint, or the right-hand end of a road edge
  spot(p) { const J = i => this.joints.get(i), mid = (a, b, t) => P(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t); if (p.r) { const r = this.row(p.r); return mid(J(r.l), J(r.r), 1); } return p.j ? J(p.j) : mid(J(p.a), J(p.b), 0.5); }
  remove(kind, id) {
    if (kind === 'hub') this.hubs = this.hubs.filter(h => h.id !== id);
    if (kind === 'part') { this.parts = this.parts.filter(p => p.id !== id); return; } const list = kind === 'panel' ? 'panels' : 'beams'; this[list] = this[list].filter(p => p.id !== id);
    this.rows = this.rows.filter(r => r.fixed || this.panels.some(p => p.a === r.id || p.b === r.id) || this.hubs.some(h => h.rows.includes(r.id))); const used = new Set([...this.beams.flatMap(b => [b.a, b.b]), ...this.rows.flatMap(r => [r.l, r.r]), ...this.hubs.flatMap(h => [...h.j, h.c, h.low])]);
    for (const [i, j] of this.joints) if (!j.fixed && !used.has(i)) { const m = this.joints.get(j.mate); if (m) delete m.mate; this.joints.delete(i); } this.splits = this.splits.filter(q => this.joints.has(q.j) && this.touching(q.j).length); this.lost();
  }
  lost() { this.parts = this.parts.filter(p => p.r ? this.row(p.r) : this.joints.has(p.j)); }
  touching(j) { return [...this.hubs.filter(h => h.j.includes(j)), ...this.beams.filter(b => b.a === j || b.b === j), ...this.panels.filter(p => [p.al, p.ar, p.bl, p.br].includes(j))]; }
  // A split joint opens for the airship. On a road edge both ends of the edge open together
  split(j) { const r = this.rows.find(r => r.l === j || r.r === j), both = r ? [r.l, r.r] : [j], on = this.splits.some(q => q.j === j); this.splits = this.splits.filter(q => !both.includes(q.j)); const w = on ? null : this.wire('split'); if (!on) for (const i of both) this.splits.push({ j: i, ...(w.key ? { id: 's' + i, m: 'split', ...w } : {}) }); return !on; }
  // Nothing may be built in a red zone
  banned(a, b) { return (this.level.zones || []).some(({ c, s }) => { for (let i = 0; i <= 12; i++) { const t = i / 12; if (Math.abs(a.x + (b.x - a.x) * t - c[0]) < s[0] - 0.02 && Math.abs(a.y + (b.y - a.y) * t - c[1]) < s[1] && Math.abs(a.z + (b.z - a.z) * t - c[2]) < s[2]) return true; } return false; }); }
  // Puts copies of pieces elsewhere: from one joint to another, turned the way the road turns there. flip: 'x' left and right, 'y' upside down
  paste(list, from, to, { flip = {}, cube = false, parts = [] } = {}) {
    const A = from.h || [1, 0], B = to.h || A, c = A[0] * B[0] + A[1] * B[1], s = A[0] * B[1] - A[1] * B[0]; let n = 0;
    const put = p => { const x = p.x - from.x, y = (p.y - from.y) * (flip.y ? -1 : 1), z = p.z - from.z; let u = x * A[0] + z * A[1], v = -x * A[1] + z * A[0]; if (flip.x) v = -v; return P(to.x + B[0] * u - B[1] * v, to.y + y, to.z + B[1] * u + B[0] * v); };
    for (const b of list) { let a = put(b.p), q = put(b.q); if (cube) { const g = p => this.near(p, 0.3) || P(Math.round(p.x * 2) / 2, Math.round(p.y * 2) / 2, Math.round(p.z * 2) / 2), c = g(a), e = g(q); if (len(sub(c, e)) <= MATERIALS[b.m].max) [a, q] = [c, e]; } const ends = [a, q].map(e => this.near(e, 0.3)); if (this.banned(a, q) || ends[0] && ends[0] === ends[1]) continue; const ids = ends.map((have, i) => { if (have) return have.id; const e = [a, q][i], id = this.id('j'); this.joints.set(id, { id, x: round(e.x), y: round(e.y), z: round(e.z), h: B.map(round), ...(b.m === 'balloon' && i ? { balloon: true } : {}) }); return id; }); const ok = this.fits(b.m, [ids.map(i => this.joints.get(i))]).length; if (ok) { this.beams.push({ id: this.id('b'), m: b.m, a: ids[0], b: ids[1], ...(b.key ? { key: b.key, on: b.on } : {}) }); n++; } }
    for (const { at, ...q } of parts) { const j = this.near(put(at), 0.3); if (j && this.addPart(q.m, j.id, q)) n++; }
    this.tidy(); return n;
  }
  tidy() { const used = new Set([...this.beams.flatMap(b => [b.a, b.b]), ...this.rows.flatMap(r => [r.l, r.r]), ...this.hubs.flatMap(h => [...h.j, h.c, h.low])]); for (const [i, j] of this.joints) if (!j.fixed && !used.has(i)) this.joints.delete(i); this.lost(); }
  // Moves a joint, and its twin the same way on the other side. Refused if any piece would get too long
  move(id, p, both) {
    const j = this.joints.get(id); if (!j || j.fixed || this.hubs.some(h => h.c === id || h.low === id || h.j.includes(id))) return false; const X = both && this.mirror(j), m = X && this.joints.get(j.mate), old = [[j, { ...j }], ...(m ? [[m, { ...m }]] : [])]; if (m && m.fixed) return false;
    const q = m && X.flip(p), put = (o, v) => Object.assign(o, { x: round(v.x), y: round(v.y), z: round(v.z) }), L = (a, b) => len(sub(this.joints.get(a), this.joints.get(b))), ids = old.map(([o]) => o.id);
    // Only what hangs on this joint counts, never a piece elsewhere. What is out of bounds already, such as the outside of a sharp bend, may come closer to them
    const held = [...this.beams.map(b => [b.a, b.b, 0.2, MATERIALS[b.m].max + 0.02]), ...this.panels.flatMap(k => [[k.al, k.bl, 0.35, 4.6], [k.ar, k.br, 0.35, 4.6], [k.al, k.ar, WIDE * 1.5, WIDE * 2.6], [k.bl, k.br, WIDE * 1.5, WIDE * 2.6]])].filter(h => ids.includes(h[0]) || ids.includes(h[1])).map(h => [...h, L(h[0], h[1])]);
    put(j, p); if (m) put(m, q); const ok = held.every(([a, b, least, most, was]) => { const l = L(a, b); return l >= Math.min(least, was) && l <= Math.max(most, was); });
    if (!ok) for (const [o, v] of old) Object.assign(o, v); return ok;
  }
}

// One worked bridge for each map, made by tools/worlds.js
export const example = level => new Design(level, SOLUTIONS[level.id]);
