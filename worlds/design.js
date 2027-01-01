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
    const q = m && X.flip(p), put = (o, v) => Object.assign(o, { x: round(v.x), y: round(v.y), z: round(v.z) }); put(j, p); if (m) put(m, q);
    const L = (a, b) => len(sub(this.joints.get(a), this.joints.get(b))), ok = this.beams.every(b => { const l = L(b.a, b.b); return l > 0.2 && l <= MATERIALS[b.m].max + 0.02; }) && this.panels.every(k => [[k.al, k.bl], [k.ar, k.br]].every(([a, b]) => { const l = L(a, b); return l > 0.35 && l < 4.6; }) && [[k.al, k.ar], [k.bl, k.br]].every(([a, b]) => { const l = L(a, b); return l > WIDE * 1.5 && l < WIDE * 2.6; }));
    if (!ok) for (const [o, v] of old) Object.assign(o, v); return ok;
  }
}

// One worked bridge for each map, made by tools/worlds.js
export const example = level => new Design(level, SOLUTIONS[level.id]);
