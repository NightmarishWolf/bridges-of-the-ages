// What the player has built, and every way to change it. No drawing, so the tests use it too.
import { MATERIALS } from './physics3.js';
import { WIDE } from './level.js';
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
  load(data) { let d = data || {}; if (d.rows && d.wide !== WIDE) d = widen(d); this.n = d.n || 1; this.joints = new Map([...this.level.joints, ...(d.joints || [])].map(j => [j.id, { ...j }])); this.rows = [...this.level.rows, ...(d.rows || [])].map(r => ({ ...r })); this.beams = (d.beams || []).map(b => ({ ...b })); this.panels = (d.panels || []).map(p => ({ ...p })); }
  save() { return { n: this.n, wide: WIDE, joints: [...this.joints.values()].filter(j => !j.fixed), rows: this.rows.filter(r => !r.fixed), beams: this.beams, panels: this.panels }; }
  plain() { return { joints: [...this.joints.values()], rows: this.rows, beams: this.beams, panels: this.panels }; }
  id(k) { return k + this.n++; }
  near(p, r = 0.06) { for (const j of this.joints.values()) if (len(sub(j, p)) < r) return j; return null; }
  get cost() { let c = 0; for (const b of this.beams) c += MATERIALS[b.m].lift ? MATERIALS[b.m].cost : MATERIALS[b.m].cost * len(sub(this.joints.get(b.a), this.joints.get(b.b))); for (const p of this.panels) { const a = this.centre(p.a), b = this.centre(p.b); c += MATERIALS.road.cost * len(sub(a, b)); } return Math.round(c); }

  // ----- road -----
  row(id) { return this.rows.find(r => r.id === id); }
  centre(id) { const r = this.row(id), a = this.joints.get(r.l), b = this.joints.get(r.r); return P((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); }
  heading(id) { const r = this.row(id), a = this.joints.get(r.l), b = this.joints.get(r.r), l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [(b.z - a.z) / l, -(b.x - a.x) / l]; }
  // A new panel from a row towards a point. It turns evenly, so panels in a line make a clean curve. Ends on another row if the point is on one
  planRoad(id, to, rise = 0, onto = null) {
    const A = this.centre(id), r = this.row(id); let h = this.heading(id), [l, q] = [r.l, r.r]; const M = MATERIALS.road;
    let dx = to.x - A.x, dz = to.z - A.z; if (dx * h[0] + dz * h[1] < 0) { h = [-h[0], -h[1]]; [l, q] = [q, l]; }
    if (onto && onto !== id) {
      const B = this.centre(onto), o = this.row(onto), k = this.heading(onto); let [bl, br] = [o.l, o.r]; const cx = B.x - A.x, cz = B.z - A.z; if (k[0] * cx + k[1] * cz < 0) [bl, br] = [br, bl];
      const L = len(sub(B, A)), e = [[l, bl], [q, br]].map(([a, b]) => len(sub(this.joints.get(a), this.joints.get(b)))), taken = this.panels.some(p => p.a === id && p.b === onto || p.b === id && p.a === onto);
      if (L <= M.max + 0.6 && Math.min(...e) > 0.35 && Math.max(...e) < 4.6 && !taken) return { from: id, onto, al: l, ar: q, bl, br, to: B };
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

  // ----- pieces -----
  // The mirror stands in the middle of the road between a joint and its twin on the other side, so it turns with the curve
  mirror(j) { const m = j.mate && this.joints.get(j.mate); if (!m) return null; const d = sub(m, j), L = len(d), n = d.map(v => v / L), c = P((j.x + m.x) / 2, (j.y + m.y) / 2, (j.z + m.z) / 2); const off = p => (p.x - c.x) * n[0] + (p.y - c.y) * n[1] + (p.z - c.z) * n[2]; return { off, flip: (p, k = 2) => { const o = off(p) * k; return P(p.x - n[0] * o, p.y - n[1] * o, p.z - n[2] * o); } }; }
  // from: a joint. to: a joint, or a point in the air. Gives the pieces that would be placed, each as [from, to]
  planBeam(m, from, to, both = true) {
    if (MATERIALS[m].lift && (to.id || this.near(to) || to.y < from.y + 0.9 || from.balloon)) return [];      // a balloon goes on a string, above its joint
    if (from.balloon || to.balloon) return [];
    to = to.id ? to : this.near(to) || to; if (to === from) return []; const out = [[from, to]], X = both && (this.mirror(from) || to.id && this.mirror(to)); if (!X) return this.fits(m, out);
    const twin = p => { if (p.mate) return this.joints.get(p.mate); if (p.mid || Math.abs(X.off(p)) < 0.08) return p; const q = X.flip(p); return this.near(q, 0.12) || (p.id ? null : q); };
    if (!to.id && Math.abs(X.off(to)) < STEP * 0.55) { const c = X.flip(to, 1); out[0][1] = to = this.near(c) || { ...c, mid: true }; }      // under the middle of the road: a joint that both sides share, also further along a curve
    const a = twin(from), b = twin(to); if (a && b && a !== b && !(a === from && b === to) && !(a === to && b === from)) out.push([a, b]); return this.fits(m, out);
  }
  fits(m, list) { return list.filter(([a, b]) => { const L = len(sub(a, b)); return L > 0.2 && L <= MATERIALS[m].max + 0.02 && !(a.id && b.id && this.beams.some(k => k.a === a.id && k.b === b.id || k.a === b.id && k.b === a.id)); }); }
  addBeam(m, from, to, both) {
    const plan = this.planBeam(m, from, to, both), made = [];
    for (const [a, b] of plan) { const ids = [a, b].map(p => { if (p.id) return p.id; const have = this.near(p); if (have) return have.id; const i = this.id('j'); this.joints.set(i, { id: i, x: round(p.x), y: round(p.y), z: round(p.z), h: from.h, ...(p.mid ? { mid: true } : {}), ...(MATERIALS[m].lift ? { balloon: true } : {}) }); made.push(i); return i; }); this.beams.push({ id: this.id('b'), m, a: ids[0], b: ids[1] }); }
    if (made.length === 2) { this.joints.get(made[0]).mate = made[1]; this.joints.get(made[1]).mate = made[0]; } return plan.length;
  }
  remove(kind, id) {
    const list = kind === 'panel' ? 'panels' : 'beams'; this[list] = this[list].filter(p => p.id !== id);
    this.rows = this.rows.filter(r => r.fixed || this.panels.some(p => p.a === r.id || p.b === r.id)); const used = new Set([...this.beams.flatMap(b => [b.a, b.b]), ...this.rows.flatMap(r => [r.l, r.r])]);
    for (const [i, j] of this.joints) if (!j.fixed && !used.has(i)) { const m = this.joints.get(j.mate); if (m) delete m.mate; this.joints.delete(i); }
  }
  // Moves a joint, and its twin the same way on the other side. Refused if any piece would get too long
  move(id, p, both) {
    const j = this.joints.get(id); if (!j || j.fixed) return false; const X = both && this.mirror(j), m = X && this.joints.get(j.mate), old = [[j, { ...j }], ...(m ? [[m, { ...m }]] : [])]; if (m && m.fixed) return false;
    const q = m && X.flip(p), put = (o, v) => Object.assign(o, { x: round(v.x), y: round(v.y), z: round(v.z) }); put(j, p); if (m) put(m, q);
    const L = (a, b) => len(sub(this.joints.get(a), this.joints.get(b))), ok = this.beams.every(b => { const l = L(b.a, b.b); return l > 0.2 && l <= MATERIALS[b.m].max + 0.02; }) && this.panels.every(k => [[k.al, k.bl], [k.ar, k.br]].every(([a, b]) => { const l = L(a, b); return l > 0.35 && l < 4.6; }) && [[k.al, k.ar], [k.bl, k.br]].every(([a, b]) => { const l = L(a, b); return l > WIDE * 1.5 && l < WIDE * 2.6; }));
    if (!ok) for (const [o, v] of old) Object.assign(o, v); return ok;
  }
}

// Lays road from one row to another in even steps, the way one long drag does
function sweep(d, a, b, n, turn) {
  const from = d.centre(a), to = d.centre(b), rows = [a]; let r = a; const step = turn / n / 2, R = Math.hypot(to.x - from.x, to.z - from.z) / 2 / Math.sin(Math.abs(turn) / 2), L = 2 * R * Math.sin(Math.abs(step));
  for (let i = 1; i < n; i++) { const c = d.centre(r), h = d.heading(r), t = [h[0] * Math.cos(step) - h[1] * Math.sin(step), h[1] * Math.cos(step) + h[0] * Math.sin(step)]; r = d.addRoad(d.planRoad(r, P(c.x + t[0] * L, 0, c.z + t[1] * L), (to.y - from.y) / n)); rows.push(r); }
  d.addRoad(d.planRoad(r, to, 0, b)); rows.push(b); return rows;
}
// Map 1 of the Sky islands: a three-sided truss under each road, rocks below, ropes from the spire and balloons on the outside
function flight(level) {
  const d = new Design(level), J = i => d.joints.get(i), left = r => J(d.row(r).l), right = r => J(d.row(r).r), W = (a, b) => d.addBeam('wood', a, b, true);
  const truss = (rows, a, b) => { const keel = [null], n = rows.length - 1; for (let i = 1; i < n; i++) { const c = d.centre(rows[i]), k = P(c.x, c.y - 1.5, c.z); W(left(rows[i]), k); keel.push(d.near(k, 0.1)); } for (let i = 1; i < n - 1; i++) { d.addBeam('wood', keel[i], keel[i + 1], false); W(left(rows[i]), keel[i + 1]); } W(J(a + 'ul'), keel[1]); W(J(b + 'ul'), keel[n - 1]); return keel; };
  const A = truss(sweep(d, 'R0', 'M0', 5, -Math.PI / 4), 'R0', 'M0'), rows = sweep(d, 'M1', 'R1', 7, Math.PI * 3 / 4), B = truss(rows, 'M1', 'R1');
  for (let i = 1; i < 5; i++) { const a = J('a' + i); d.addBeam('wood', a, A.slice(1).reduce((q, k) => len(sub(a, k)) < len(sub(a, q)) ? k : q), false); }
  const near = (p, list) => list.map(J).reduce((a, k) => len(sub(p, k)) < len(sub(p, a)) ? k : a);
  for (const i of [2, 3, 4, 5]) { const r = right(rows[i]), l = left(rows[i]); d.addBeam('rope', r, near(r, ['t1', 't2', 't3', 't4']), false); d.addBeam('balloon', l, P(l.x, l.y + 3, l.z), false); }
  for (const [i, k] of [[1, 'M1'], [2, 'M1'], [5, 'R1'], [6, 'R1']]) { d.addBeam('rope', right(rows[i]), J(k + 'pr'), false); if (i === 1 || i === 6) d.addBeam('rope', left(rows[i]), J(k + 'pl'), false); }
  return d;
}

// A bridge that holds, built with the same tools the player has
export function example(level) {
  if (level.id === 'sky1') return flight(level);
  const d = new Design(level), rad = 7.5 * Math.PI / 180; let r = 'R0'; const rows = ['R0'];
  for (let i = 0; i < 5; i++) { const c = d.centre(r), h = d.heading(r), t = [h[0] * Math.cos(rad) - h[1] * Math.sin(rad), h[1] * Math.cos(rad) + h[0] * Math.sin(rad)]; r = d.addRoad(d.planRoad(r, P(c.x + t[0] * 2, 0, c.z + t[1] * 2), i % 2 || i === 0 ? 0.25 : 0)); rows.push(r); }
  d.addRoad(d.planRoad(r, d.centre('R1'), 0, 'R1')); rows.push('R1');
  const keel = [null], J = i => d.joints.get(i), left = i => J(d.row(rows[i]).l);
  for (let i = 1; i <= 5; i++) { const c = d.centre(rows[i]), k = P(c.x, c.y - 1.5, c.z); d.addBeam('wood', left(i), k, true); keel.push(d.near(k, 0.1)); }
  for (let i = 1; i < 5; i++) { d.addBeam('wood', keel[i], keel[i + 1], false); d.addBeam('wood', left(i), keel[i + 1], true); }
  d.addBeam('wood', J('R0ul'), keel[1], true); d.addBeam('wood', J('R1ul'), keel[5], true); d.addBeam('wood', J('m1'), keel[3], true); d.addBeam('wood', J('m3'), keel[3], true);
  return d;
}
