// Fully 3D bridge physics for Bridges: Worlds. Pure logic: no drawing, no DOM, so it also runs under Node.
// Joints are points in space, pieces are springs between them, road panels are four joints held in shape, and the truck is a
// stiff frame of eight points on four wheels that steer. Solved as XPBD at 960 Hz. Units: metres, tonnes, seconds, kilonewtons.
// The ages keep their own flat engine in ../js/physics.js.

// tens/comp: breaking force when stretched/squeezed, max: longest piece, mass: per metre (road: per square metre), give: % longer or shorter when it breaks
export const MATERIALS = {
  road: { name: 'Road', cost: 40, max: 3, mass: 0.05, tens: 150, comp: 150, give: 0.5 },
  wood: { name: 'Wood', cost: 12, max: 4.5, mass: 0.02, tens: 95, comp: 95, give: 0.5 },
  rope: { name: 'Rope', cost: 6, max: 9, mass: 0.004, tens: 110, comp: 0, give: 0.9, rope: true },
  balloon: { name: 'Balloon', cost: 60, max: 4, mass: 0.004, tens: 60, comp: 0, give: 0.9, rope: true, lift: 13 },      // lift: kilonewtons it pulls its joint up with
};
// half length and half width between the wheels, wheel radius, height of the body above the wheels, mass in tonnes, and speed
export const VEHICLES = {
  buggy: { name: 'The buggy', l: 0.8, w: 0.62, r: 0.36, top: 0.8, mass: 1.1, speed: 4.2 },
  truck: { name: 'The truck', l: 0.95, w: 0.75, r: 0.4, top: 1.1, mass: 2.48, speed: 3.6 },
  hauler: { name: 'The cargo hauler', l: 1.35, w: 0.85, r: 0.5, top: 1.3, mass: 4.6, speed: 3.1 },
};
export const G = 9.81, SUB = 16, H = 1 / 960;
const GRIP = 0.95, WAIT = 1.2;
// front left, front right, rear left, rear right, then the same four above
const body = V => [0, V.top].flatMap(y => [[1, -1], [1, 1], [-1, -1], [-1, 1]].map(([u, w]) => [u * V.l * (y ? 1.05 : 1), y, w * V.w * (y ? 0.75 : 1)]));
const LUMPS = [0.15, 0.5, 0.85];      // where along the truck its body can bump into pieces

const node = (x, y, z, w) => ({ x, y, z, px: x, py: y, pz: z, vx: 0, vy: 0, vz: 0, w });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export class Sim {
  // level: see level.js. design: { joints: [{ id, x, y, z, fixed }], beams: [{ id, m, a, b }], panels: [{ id, a, b, al, ar, bl, br }], rows: [{ id, l, r }] }
  constructor(level, design) {
    this.level = level; this.t = 0; this.state = 'run'; this.events = []; this.first = null; this.ticks = 0; this.peak = 0;
    this.at = new Map(design.joints.map(j => [j.id, Object.assign(node(j.x, j.y, j.z, 0), { id: j.id, fixed: !!j.fixed, m: 0.01 })]));
    this.links = []; this.pieces = [];
    for (const b of design.beams) {
      const M = MATERIALS[b.m], p = { kind: 'beam', id: b.id, m: b.m, nodes: [this.at.get(b.a), this.at.get(b.b)], stress: 0 }, L = dist(...p.nodes);
      for (const n of p.nodes) n.m += L * M.mass / 2; p.links = [this.link(p.nodes[0], p.nodes[1], M, p)]; if (M.lift) { p.nodes[1].m += 0.06; p.lift = M.lift; } this.pieces.push(p);
    }
    for (const q of design.panels) {
      const M = MATERIALS.road, n = [q.al, q.ar, q.bl, q.br].map(i => this.at.get(i)), p = { kind: 'panel', id: q.id, m: 'road', nodes: n, stress: 0, rows: [q.a, q.b] };
      const area = (dist(n[0], n[2]) + dist(n[1], n[3])) / 2 * dist(n[0], n[1]); for (const k of n) k.m += area * M.mass / 4;
      p.links = [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2]].map(([i, j]) => this.link(n[i], n[j], M, p)); this.pieces.push(p);
    }
    this.nodes = [...this.at.values()]; for (const n of this.nodes) n.w = n.fixed ? 0 : 1 / n.m;
    this.drift = (level.drift || []).map(d => ({ ...d, nodes: d.ids.map(i => { const n = this.at.get(i); return { n, x: n.x, y: n.y, z: n.z }; }) })); this.offset = this.drift.map(() => [0, 0, 0]);
    this.ground = level.ground.map(q => ({ nodes: q.map(([x, y, z]) => node(x, y, z, 0)) }));
    this.route = this.plan(design); this.spawn(level.cars);
    // A row of road that nothing holds up gives way at once, as in the ages
    const held = new Set(design.beams.flatMap(b => [b.a, b.b])); this.loose = design.rows.filter(r => ![r.l, r.r].some(i => this.at.get(i)?.fixed || held.has(i))).map(r => r.id);
  }
  link(a, b, M, piece) { const L = dist(a, b), l = { a, b, L, M, piece, rope: !!M.rope, c: L * M.give / 100 / M.tens, f: 0, on: true }; this.links.push(l); return l; }

  // The way over the road: the middle of every row the traffic crosses, over panels and over the islands in between
  plan(d) {
    const from = new Map([[this.level.start, null]]), queue = [this.level.start], ways = [...d.panels.flatMap(p => [[p.a, p.b], [p.b, p.a]]), ...this.level.links];
    while (queue.length) { const r = queue.shift(); for (const [u, v] of ways) if (u === r && !from.has(v)) { from.set(v, r); queue.push(v); } }
    // Without a way to the goal, traffic still drives as far as there is a way towards it
    this.joined = from.has(this.level.goal); let end = this.level.goal; if (!this.joined) end = [...this.level.links.map(l => l[1])].reverse().find(r => from.has(r)) || this.level.start;
    const ids = []; for (let r = end; r !== null; r = from.get(r)) ids.unshift(r);
    const rows = new Map(d.rows.map(r => [r.id, r])), mid = ids.map(i => [this.at.get(rows.get(i).l), this.at.get(rows.get(i).r)]), fix = p => { const n = node(...p, 0); return [n, n]; }, [l, r] = mid.at(-1), w = Math.hypot(r.x - l.x, r.z - l.z), on = [(l.x + r.x) / 2 + (r.z - l.z) / w * 40, l.y, (l.z + r.z) / 2 - (r.x - l.x) / w * 40];
    const way = [...this.level.lead.map(fix), ...mid, ...(this.joined ? this.level.tail : [on]).map(fix)]; this.goalLeg = this.level.lead.length + mid.length - 1; return way;
  }
  spawn(kinds) {
    let x = -3.4; this.cars = kinds.map((kind, i) => {      // they queue up on the first island and always start facing +x
      const V = VEHICLES[kind]; if (i) x -= V.l + 1.5; const B = body(V), nodes = B.map(([u, y, w], k) => node(x + u, V.r + y, w, 8 / V.mass / (k < 4 ? 1.35 : 0.65))), links = []; for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) links.push({ a: nodes[a], b: nodes[b], L: dist(nodes[a], nodes[b]), c: 1 / 6000, on: true });
      x -= V.l; return { kind, V, i, nodes, links, leg: 0, steer: 0, speed: 0, far: -99, best: -99, bestT: 0, want: 0 };
    }); this.hits = [];
  }
  axes({ nodes: c }) {
    const v = (k, s) => s.reduce((t, [i, q]) => t + c[i][k] * q, 0), pick = s => { const q = ['x', 'y', 'z'].map(k => v(k, s)), l = Math.hypot(...q) || 1; return q.map(n => n / l); };
    const f = pick([[0, 1], [1, 1], [2, -1], [3, -1]]), r = pick([[1, 1], [3, 1], [0, -1], [2, -1]]); return { f, r, at: ['x', 'y', 'z'].map(k => (c[0][k] + c[1][k] + c[2][k] + c[3][k]) / 4) };
  }

  // One frame, 1/60 s
  step() { this.run(SUB); }
  // Any number of 1/960 s ticks, so the picture can keep up with any screen. The result is the same however they are split
  run(n) { for (; n > 0; n--) { this.sub(); if (this.ticks % SUB === 0) this.judge(); } }

  // Where the wheels should point: at a spot on the route a little ahead. And how fast: not into the one in front
  aim(car) {
    const { f, r, at } = this.axes(car), R = this.route.map(([a, b]) => [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2]), size = i => Math.hypot(R[i + 1][0] - R[i][0], R[i + 1][2] - R[i][2]);
    const along = i => { const a = R[i], b = R[i + 1], dx = b[0] - a[0], dz = b[2] - a[2], l = dx * dx + dz * dz; return ((at[0] - a[0]) * dx + (at[2] - a[2]) * dz) / l; };
    while (car.leg < R.length - 2 && along(car.leg) > 1) car.leg++;
    let i = car.leg, t = Math.max(0, along(i)), left = 1.15 + car.V.l, p;
    for (;; i++, t = 0) { const a = R[i], b = R[i + 1], l = size(i); if (l * (1 - t) >= left || i === R.length - 2) { const s = t + left / l; p = [a[0] + (b[0] - a[0]) * s, a[2] + (b[2] - a[2]) * s]; break; } left -= l * (1 - t); }
    const dx = p[0] - at[0], dz = p[1] - at[2], d2 = dx * dx + dz * dz || 1, side = dx * r[0] + dz * r[2];
    car.steer += (Math.max(-0.62, Math.min(0.62, Math.atan(2 * side / d2 * car.V.l * 2))) - car.steer) * 0.25;
    let run = 0, goal = 0; for (let k = 0; k < Math.max(car.leg, this.goalLeg); k++) { if (k < car.leg) run += size(k); if (k < this.goalLeg) goal += size(k); } car.far = run + along(car.leg) * size(car.leg); this.goalAt = goal;
    car.head = f; car.right = r; car.at = at; car.speed = ['x', 'y', 'z'].reduce((s, k, i) => s + (car.nodes[0]['v' + k] + car.nodes[3]['v' + k]) / 2 * f[i], 0);
    let want = this.t < WAIT ? 0 : car.V.speed; const next = this.cars[car.i - 1]; if (next) want = Math.min(want, Math.max(0, (next.far - car.far - next.V.l - car.V.l - 1.5) * 1.6));
    const stop = goal + this.level.park - this.cars.slice(0, car.i).reduce((s, c) => s + c.V.l * 2 + 1.5, 0); if (this.joined) want = Math.min(want, Math.max(0, (stop - car.far) * 1.5)); car.want = want;
  }

  sub() {
    if (this.ticks++ % SUB === 0) for (const c of this.cars) this.aim(c);
    this.t += H; const ease = Math.min(1, this.t / 0.8), g = G * ease * H, cars = this.cars.map(c => c.nodes);      // gravity eases in, so nothing jolts at the start
    for (const p of this.pieces) if (p.lift && !p.popped) p.nodes[1].vy += p.lift * ease * p.nodes[1].w * H;
    for (const list of [this.nodes, ...cars]) for (const n of list) if (n.w) { n.vy -= g; n.px = n.x; n.py = n.y; n.pz = n.z; n.x += n.vx * H; n.y += n.vy * H; n.z += n.vz * H; }
    this.drift.forEach((d, i) => { const s = Math.sin(this.t * 2 * Math.PI / d.time), o = this.offset[i] = d.by.map(v => v * s * Math.min(1, this.t / 2)); for (const k of d.nodes) { k.n.x = k.x + o[0]; k.n.y = k.y + o[1]; k.n.z = k.z + o[2]; } });
    for (const l of this.links) if (l.on) pull(l);
    for (const c of this.cars) for (const l of c.links) pull(l);
    this.hits.length = 0; for (const c of this.cars) for (let i = 0; i < 8; i++) { for (const p of this.pieces) if (p.kind === 'panel' && !p.broken) this.roll(c, i, p); for (const p of this.ground) this.roll(c, i, p); }
    for (const c of this.cars) { for (const p of this.pieces) if (p.kind === 'beam' && !p.broken) this.bump(c, p); for (const n of c.nodes) this.wall(n); }
    for (const list of [this.nodes, ...cars]) for (const n of list) if (n.w) { n.vx = (n.x - n.px) / H; n.vy = (n.y - n.py) / H; n.vz = (n.z - n.pz) / H; }
    for (const h of this.hits) this.grip(h);
    for (const l of this.links) if (l.on && !(l.rope && !l.now)) calm(l, 0.06);
    for (const c of this.cars) for (const l of c.links) calm(l, 0.1);
    for (const n of this.nodes) if (n.w) { n.vx *= 0.9997; n.vy *= 0.9997; n.vz *= 0.9997; } for (const p of this.pieces) if (p.lift) { const n = p.nodes[1]; n.vx *= 0.997; n.vy *= 0.997; n.vz *= 0.997; }      // air holds a balloon back
    this.crack();
  }
  // Traffic cannot go into the side of a cliff: it is pushed out through the nearest wall
  wall(n) {
    for (const { c, h, la, lw, low } of this.level.solid) {
      if (n.y > c[1] - 0.34 || n.y < low) continue; const x = n.x - c[0], z = n.z - c[2], a = x * h[0] + z * h[1], b = -x * h[1] + z * h[0]; if (Math.abs(a) > la || Math.abs(b) > lw) continue;
      const da = la - Math.abs(a), db = lw - Math.abs(b), ua = da <= db ? Math.sign(a) * la : a, ub = da <= db ? b : Math.sign(b) * lw; // Pushed out gently, and without gaining speed from it: a deep hit must not work like a catapult
      let px = c[0] + h[0] * ua - h[1] * ub - n.x, pz = c[2] + h[1] * ua + h[0] * ub - n.z; const l = Math.hypot(px, pz); if (l < 1e-9) continue; px /= l; pz /= l; const go = Math.min(l, 0.003), v = (n.x - n.px) * px + (n.z - n.pz) * pz; n.x += px * go; n.z += pz * go; n.px += px * (v + go); n.pz += pz * (v + go);
    }
  }
  // A wheel, or a corner of the truck's roof when it has tipped over, on a road panel, which is two triangles. The road is pushed down as hard as the wheel is pushed up
  roll(car, i, p) {
    const n = car.nodes[i], q = p.nodes, r = i < 4 ? car.V.r : 0.06; if (n.y < Math.min(q[0].y, q[1].y, q[2].y, q[3].y) - 1 || n.y > Math.max(q[0].y, q[1].y, q[2].y, q[3].y) + 1) return;
    for (const [a, b, c] of [[q[0], q[1], q[2]], [q[1], q[3], q[2]]]) {
      const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const A = Math.hypot(nx, ny, nz); if (A < 1e-6) continue;
      const s = ny < 0 ? -1 / A : 1 / A; nx *= s; ny *= s; nz *= s; const wx = n.x - a.x, wy = n.y - a.y, wz = n.z - a.z, d = wx * nx + wy * ny + wz * nz; if (d > r || d < -0.35) continue;
      const uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz, wu = wx * ux + wy * uy + wz * uz, wv = wx * vx + wy * vy + wz * vz, D = uu * vv - uv * uv;
      const kb = (vv * wu - uv * wv) / D, kc = (uu * wv - uv * wu) / D, ka = 1 - kb - kc; if (ka < -0.005 || kb < -0.005 || kc < -0.005) continue;
      if (r - d > 0.12 && (n.x - n.px) * nx + (n.y - n.py) * ny + (n.z - n.pz) * nz > 1.5 * H) continue;      // deep inside and already on its way out: no catapult
      const W = n.w + a.w * ka * ka + b.w * kb * kb + c.w * kc * kc, lam = (r - d) / (W + 1 / 500 / H / H);      // the tyre itself gives a little
      n.x += nx * lam * n.w; n.y += ny * lam * n.w; n.z += nz * lam * n.w;
      for (const [m, k] of [[a, ka], [b, kb], [c, kc]]) { m.x -= nx * lam * k * m.w; m.y -= ny * lam * k * m.w; m.z -= nz * lam * k * m.w; }
      this.hits.push({ car, i, n, on: [[a, ka], [b, kb], [c, kc]], nx, ny, nz, N: lam / H, W }); return;      // one contact per panel
    }
  }
  // Tyres drive forward and refuse to slide sideways, up to what their load allows. Whatever they do, the road feels the opposite
  grip({ car, i, n, on, nx, ny, nz, N, W }) {
    const s = i < 2 ? car.steer : 0, c = Math.cos(s), q = Math.sin(s), F = car.head, R = car.right; let f = [F[0] * c + R[0] * q, F[1] * c + R[1] * q, F[2] * c + R[2] * q];
    const d = f[0] * nx + f[1] * ny + f[2] * nz; f = [f[0] - d * nx, f[1] - d * ny, f[2] - d * nz]; const l = Math.hypot(...f) || 1; f = f.map(v => v / l); const r = [f[1] * nz - f[2] * ny, f[2] * nx - f[0] * nz, f[0] * ny - f[1] * nx];
    let vx = n.vx, vy = n.vy, vz = n.vz; for (const [m, k] of on) { vx -= m.vx * k; vy -= m.vy * k; vz -= m.vz * k; }
    const want = i > 3 ? 0 : car.want, vf = vx * f[0] + vy * f[1] + vz * f[2], vr = vx * r[0] + vy * r[1] + vz * r[2];
    let jf = (want - vf) / W * 0.2, jr = -vr / W * 0.3; jf = Math.max(-2.2 * car.V.mass * H, Math.min(2.2 * car.V.mass * H, jf)); const top = GRIP * N, m = Math.hypot(jf, jr); if (m > top) { jf *= top / m; jr *= top / m; }
    const j = [0, 1, 2].map(k => f[k] * jf + r[k] * jr); n.vx += j[0] * n.w; n.vy += j[1] * n.w; n.vz += j[2] * n.w; for (const [o, k] of on) { o.vx -= j[0] * k * o.w; o.vy -= j[1] * k * o.w; o.vz -= j[2] * k * o.w; }
  }
  // Pieces in the way of the truck's body are solid
  bump(car, p) {
    const [a, b] = p.nodes, c = car.nodes, R = car.V.w * 0.85; if (Math.min(a.y, b.y) > c[0].y + 4 && Math.min(a.y, b.y) > c[2].y + 4) return;
    for (const t of LUMPS) {
      const w = [t / 4, t / 4, (1 - t) / 4, (1 - t) / 4, t / 4, t / 4, (1 - t) / 4, (1 - t) / 4]; let x = 0, y = 0, z = 0; for (let i = 0; i < 8; i++) { x += c[i].x * w[i]; y += c[i].y * w[i]; z += c[i].z * w[i]; }
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = dx * dx + dy * dy + dz * dz, k = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy + (z - a.z) * dz) / L)), ex = x - a.x - dx * k, ey = y - a.y - dy * k, ez = z - a.z - dz * k, d = Math.hypot(ex, ey, ez); if (d >= R || d < 1e-6) continue;
      let W = a.w * (1 - k) ** 2 + b.w * k * k; for (let i = 0; i < 8; i++) W += c[i].w * w[i] * w[i]; const lam = (R - d) / (W + 1 / 800 / H / H) / d;
      for (let i = 0; i < 8; i++) { const s = lam * w[i] * c[i].w; c[i].x += ex * s; c[i].y += ey * s; c[i].z += ez * s; } for (const [m, q] of [[a, 1 - k], [b, k]]) { m.x -= ex * lam * q * m.w; m.y -= ey * lam * q * m.w; m.z -= ez * lam * q * m.w; }
      car.bumped = true;
    }
  }
  crack() {
    if (this.t > 0.25 && this.loose.length) { const L = new Set(this.loose); this.loose = []; for (const p of this.pieces) if (p.kind === 'panel' && p.rows.some(r => L.has(r))) this.snap(p, 'nothing holds it up'); }
    for (const p of this.pieces) {
      if (p.broken) continue; let top = 0, how = '';
      for (const l of p.links) { l.f += ((l.now || 0) - l.f) * 0.02; const s = l.f > 0 ? l.f / l.M.tens : l.M.comp ? -l.f / l.M.comp : 0; if (s > top) { top = s; how = l.f > 0 ? 'stretched too far' : 'squeezed too hard'; } }
      p.stress = top; if (top > this.peak) this.peak = top; if (top > 1) this.snap(p, how);
    }
  }
  // A broken piece swings on from the joints it still hangs on, in two halves
  snap(p, how) {
    p.broken = true; for (const l of p.links) l.on = false; this.first ||= { id: p.id, kind: p.kind, how, name: MATERIALS[p.m].name }; this.events.push({ type: 'snap', piece: p });
    const bit = (k, m) => { const n = Object.assign(node(k.x, k.y, k.z, 1 / m), { vx: k.vx, vy: k.vy, vz: k.vz }); this.nodes.push(n); return n; }, M = { ...MATERIALS[p.m], tens: 1e6, comp: 1e6, give: 50 }, tie = (a, b) => { const l = this.link(a, b, M, p); l.c = 1 / 3000; };
    if (p.kind === 'beam') { const [a, b] = p.nodes, mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, vx: (a.vx + b.vx) / 2, vy: (a.vy + b.vy) / 2, vz: (a.vz + b.vz) / 2 }, u = bit(mid, 0.03), v = bit(mid, 0.03); tie(a, u); tie(v, b); p.halves = [[a, u], [v, b]]; return; }
    const [a, b, c, d] = p.nodes, n = [a, b, bit(c, 0.08), bit(d, 0.08)]; for (const [i, j] of [[0, 2], [1, 3], [2, 3], [0, 3], [1, 2]]) tie(n[i], n[j]); p.halves = n;
  }
  judge() {
    if (this.state !== 'run') return; let all = true;
    for (const c of this.cars) {
      const the = c.V.name; if (c.far > c.best + 0.3) { c.best = c.far; c.bestT = this.t; } c.home = this.joined && c.far - c.V.l > this.goalAt + 0.6; if (c.home) continue; all = false;
      if (c.at[1] < this.level.fall) { this.state = 'lost'; this.why = !this.joined ? 'The road does not reach the other side' : this.first ? the + ' fell' : the + ' drove off the side'; return; }
      const next = this.cars[c.i - 1], waits = next && !next.home && next.far - c.far < next.V.l + c.V.l + 3; if (!waits && this.t > Math.max(c.bestT, WAIT) + 7) { this.state = 'lost'; this.why = the + (c.nodes[4].y < c.nodes[0].y ? ' tipped over' : c.bumped ? ' is stuck behind a piece' : ' got stuck'); return; }
    }
    if (all) this.state = 'won';
  }
}
function pull(l) {
  const { a, b } = l, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz), C = d - l.L, W = a.w + b.w; l.now = 0; if (!W || d < 1e-9 || l.rope && C <= 0) return;
  const lam = C / (W + l.c / H / H), s = lam / d; l.now = lam / H / H; a.x += dx * s * a.w; a.y += dy * s * a.w; a.z += dz * s * a.w; b.x -= dx * s * b.w; b.y -= dy * s * b.w; b.z -= dz * s * b.w;
}
// Takes the ringing out of a piece without slowing down anything that moves as a whole
function calm({ a, b }, k) {
  const W = a.w + b.w; if (!W) return; const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d2 = dx * dx + dy * dy + dz * dz || 1, j = k * ((b.vx - a.vx) * dx + (b.vy - a.vy) * dy + (b.vz - a.vz) * dz) / d2 / W;
  a.vx += dx * j * a.w; a.vy += dy * j * a.w; a.vz += dz * j * a.w; b.vx -= dx * j * b.w; b.vy -= dy * j * b.w; b.vz -= dz * j * b.w;
}
