// Fully 3D bridge physics for Bridges: Worlds. Pure logic: no drawing, no DOM, so it also runs under Node.
// Joints are points in space, pieces are springs between them, road panels are four joints held in shape, and the truck is a
// stiff frame of eight points on four wheels that steer. Solved as XPBD at 960 Hz. Units: metres, tonnes, seconds, kilonewtons.
// The ages keep their own flat engine in ../js/physics.js.

// tens/comp: breaking force when stretched/squeezed, max: longest piece, mass: per metre (road: per square metre), give: % longer or shorter when it breaks
// soft: gives way like a shock absorber (stiffness in kN/m), reel: a winch, push: a piston, kick: a spring that goes off under traffic
export const MATERIALS = {
  road: { name: 'Road', note: 'What everyone drives on', cost: 40, max: 3, mass: 0.05, tens: 150, comp: 150, give: 0.5, color: 0x8b93a5 },
  wood: { name: 'Wood', note: 'Pushes and pulls', cost: 12, max: 4.5, mass: 0.02, tens: 95, comp: 95, give: 0.5, color: 0xb5793f },
  rope: { name: 'Rope', note: 'Long and cheap, only pulls', cost: 6, max: 9, mass: 0.004, tens: 110, comp: 0, give: 0.9, rope: true, color: 0xe3c78d },
  balloon: { name: 'Balloon', note: 'Pulls its joint up, up to 4 m above it', cost: 60, max: 4, mass: 0.004, tens: 60, comp: 0, give: 0.9, rope: true, lift: 13, color: 0xf4efe4 },      // lift: kilonewtons it pulls its joint up with
  steel: { name: 'Steel', note: 'Strong, long and heavy', cost: 26, max: 6, mass: 0.05, tens: 260, comp: 260, give: 0.35, color: 0x6f7f96 },
  cable: { name: 'Cable', note: 'Very strong, only pulls', cost: 13, max: 14, mass: 0.01, tens: 300, comp: 0, give: 0.5, rope: true, color: 0x454c5c },
  winch: { name: 'Winch', note: 'Reels in to half its length to open a bridge', cost: 24, max: 12, mass: 0.03, tens: 320, comp: 0, give: 0.5, rope: true, reel: true, color: 0xd8a23a },
  piston: { name: 'Piston', note: 'Grows to twice its length to open a bridge', cost: 40, max: 5, mass: 0.12, tens: 300, comp: 380, give: 0.45, push: true, color: 0xe7b43c },
  damper: { name: 'Shock absorber', note: 'Gives way slowly, for hard landings', cost: 24, max: 4, mass: 0.06, tens: 260, comp: 260, give: 1, soft: 420, color: 0x3f8fb5 },
  spring: { name: 'Spring', note: 'Goes off when traffic is over it', cost: 30, max: 3, mass: 0.06, tens: 320, comp: 380, give: 0.4, kick: true, color: 0xe0563a },
};
// Parts that sit on a joint (a stop sign: on a road edge) instead of between two joints. sizes: tonnes, push: kilonewtons
export const PARTS = {
  pulley: { name: 'Pulley', note: 'Rope or cable from both sides runs over it', cost: 20, mass: 0.05, color: 0xd8a23a },
  weight: { name: 'Weight', note: 'A block of iron, held until you let it go', cost: 25, costs: [25, 50, 90], sizes: [1, 2.5, 5], color: 0x4a5162 },
  stop: { name: 'Stop sign', note: 'Holds the traffic until you let it go', cost: 15, mass: 0.02, edge: true, color: 0xd6392f },
  prop: { name: 'Propeller', note: 'Pushes its joint while it is on', cost: 80, mass: 0.15, push: 22, color: 0xb87333 },
};
// The level number each part arrives with, and the order on the screen. Once it is there, it works in every level
export const UNLOCK = { road: 1, wood: 1, rope: 1, balloon: 2, steel: 3, cable: 4, pulley: 5, weight: 5, winch: 6, piston: 6, stop: 6, split: 6, damper: 9, spring: 9, prop: 10 };
export const KINDS = { ...MATERIALS, ...PARTS }, ORDER = Object.keys(UNLOCK).filter(m => KINDS[m]);
// What can be worked with a number during a test
export const WIRED = ['winch', 'piston', 'weight', 'prop', 'stop', 'split'], REEL = 2.4;      // REEL: seconds for a winch or a piston to go all the way
// Which way a propeller pushes: up, ahead, right, back, left or down, seen the way the road runs at its joint
export const aimOf = (dir = 0, h = [1, 0]) => [[0, 1, 0], [h[0], 0, h[1]], [-h[1], 0, h[0]], [-h[0], 0, -h[1]], [h[1], 0, -h[0]], [0, -1, 0]][dir];
// half length and half width between the wheels, wheel radius, height of the body above the wheels, mass in tonnes, and speed
export const VEHICLES = {
  buggy: { name: 'The buggy', l: 0.8, w: 0.62, r: 0.36, top: 0.8, mass: 1.1, speed: 4.2 },
  truck: { name: 'The truck', l: 0.95, w: 0.75, r: 0.4, top: 1.1, mass: 2.48, speed: 3.6 },
  hauler: { name: 'The cargo hauler', l: 1.35, w: 0.85, r: 0.5, top: 1.3, mass: 4.6, speed: 3.1 },
  bus: { name: 'The bus', l: 1.55, w: 0.8, r: 0.42, top: 1.5, mass: 3.6, speed: 3.6 },
  penny: { name: 'The penny-farthing', l: 0.5, w: 0.26, r: 0.42, top: 1.15, mass: 0.16, speed: 3.4 },
  digger: { name: 'The digger', l: 1.3, w: 0.95, r: 0.55, top: 1.3, mass: 7.5, speed: 2.8 },
};
export const G = 9.81, SUB = 16, H = 1 / 960;
const GRIP = 0.95, WAIT = 1.2;
// Levels with an airship (seconds): winches pull, the airship passes, winches let out, the road locks, traffic goes
export const LIFT = { up: 0.6, open: 3, down: 5.8, shut: 8.2, go: 8.8 };
const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t), opened = t => ease((t - LIFT.up) / (LIFT.open - LIFT.up)) - ease((t - LIFT.down) / (LIFT.shut - LIFT.down));
// The side of a split joint a piece goes with, 1 or 2: what the player chose, otherwise the side of the joint it lies on, seen the way the road runs
export function sideOf(split, piece, joints) {
  if (split.sides?.[piece.id]) return split.sides[piece.id]; const j = joints.get(split.j), h = j.h || [1, 0], ids = piece.al ? [piece.al, piece.ar, piece.bl, piece.br] : [piece.a, piece.b]; let x = 0, z = 0; for (const i of ids) { const k = joints.get(i); x += k.x / ids.length; z += k.z / ids.length; }
  return (x - j.x) * h[0] + (z - j.z) * h[1] > 0.02 ? 2 : 1;
}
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
    this.links = []; this.pieces = []; this.start = level.lift ? LIFT.go : WAIT;
    // A split joint is two joints held together by a lock, which opens while the winches pull
    const J = new Map(design.joints.map(j => [j.id, j])); this.locks = []; const other = new Map();
    for (const q of design.splits || []) { if (!level.lift && !q.key) continue; const a = this.at.get(q.j); if (!a) continue; const b = Object.assign(node(a.x, a.y, a.z, 0), { id: q.j + '*', m: 0.01 }); this.at.set(b.id, b); other.set(q.j, q); this.locks.push({ a, b, on: !(q.key && q.on), key: q.key, m: 'split', open: !!q.on, id: q.j }); }
    const end = (i, piece) => other.has(i) && sideOf(other.get(i), piece, J) === 2 ? this.at.get(i + '*') : this.at.get(i);
    for (const b of design.beams) {
      const M = MATERIALS[b.m], p = { kind: 'beam', id: b.id, m: b.m, nodes: [end(b.a, b), end(b.b, b)], stress: 0 }, L = dist(...p.nodes);
      for (const n of p.nodes) n.m += L * M.mass / 2; p.links = [this.link(p.nodes[0], p.nodes[1], M, p)]; if (M.lift) { p.nodes[1].m += 0.06; p.nodes[1].area = 2; p.lift = M.lift; } const l = p.links[0]; if (M.soft) { l.c = 1 / M.soft; l.soft = true; } if (M.reel || M.push || M.kick) { l.L0 = L; p.move = M.reel ? -0.5 : M.push ? 1 : 0; p.key = b.key; p.on = !!b.on; p.go = p.key && b.on ? 1 : 0; if (M.reel || M.push) l.L0 = L / (1 + p.move * p.go); (this.movers ||= []).push(p); } this.pieces.push(p);
    }
    for (const q of design.panels) {
      const M = MATERIALS.road, n = [q.al, q.ar, q.bl, q.br].map(i => end(i, q)), p = { kind: 'panel', id: q.id, m: 'road', nodes: n, stress: 0, rows: [q.a, q.b] };
      const area = (dist(n[0], n[2]) + dist(n[1], n[3])) / 2 * dist(n[0], n[1]); for (const k of n) { k.m += area * M.mass / 4; k.area = (k.area || 0) + area / 4; }
      p.links = [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2]].map(([i, j]) => this.link(n[i], n[j], M, p)); this.pieces.push(p);
    }
    this.parts = (design.parts || []).map(q => { const K = PARTS[q.m], p = { ...q, on: !!q.on, go: q.on ? 1 : 0 }; if (K.edge) return p; p.n = this.at.get(q.j); p.load = q.m === 'weight' ? K.sizes[q.size || 0] : K.mass; p.n.m += p.load; if (q.m === 'weight') p.held = !!q.key && !q.on; if (q.m === 'prop') p.way = aimOf(q.dir, J.get(q.j)?.h); return p; }); this.string(design);
    this.keys = {}; for (const p of [...this.parts, ...(this.movers || []), ...this.locks]) if (p.key) (this.keys[p.key] ||= []).push(p); this.props = this.parts.filter(p => p.m === 'prop'); this.held = this.parts.filter(p => p.held);
    this.nodes = [...this.at.values()]; this.machines = this.movers || []; this.balls = []; this.gust = 0; this.shake = 0; for (const n of this.nodes) n.w = n.fixed ? 0 : 1 / n.m;
    this.drift = (level.drift || []).map(d => ({ ...d, nodes: d.ids.map(i => { const n = this.at.get(i); return { n, x: n.x, y: n.y, z: n.z }; }) })); this.offset = this.drift.map(() => [0, 0, 0]);
    this.ground = level.ground.map(q => ({ nodes: q.map(([x, y, z]) => node(x, y, z, 0)) }));
    this.row = new Map(design.rows.map(r => [r.id, [this.at.get(r.l), this.at.get(r.r)]])); this.route = this.plan(design); this.spawn(level.cars);
    // A row of road that nothing holds up gives way at once, as in the ages
    const held = new Set(design.beams.flatMap(b => [b.a, b.b])); this.loose = design.rows.filter(r => ![r.l, r.r].some(i => this.at.get(i)?.fixed || held.has(i))).map(r => r.id);
  }
  // Ropes that meet at a pulley run on over it, two by two in the order they were placed: one long rope, pulled equally everywhere
  string(design) {
    const ropes = this.pieces.filter(p => p.kind === 'beam' && MATERIALS[p.m].rope && !p.lift), mate = new Map(); this.chains = [];
    for (const q of this.parts) if (q.m === 'pulley') { const on = ropes.filter(p => p.nodes.includes(q.n)); for (let i = 0; i + 1 < on.length; i += 2) { mate.set(on[i].id + q.j, on[i + 1]); mate.set(on[i + 1].id + q.j, on[i]); } }
    if (!mate.size) return; const done = new Set();
    for (const p of ropes) { if (done.has(p)) continue; let list = [p], n = [...p.nodes]; done.add(p); for (const end of [1, 0]) for (;;) { const last = end ? list.at(-1) : list[0], tip = end ? n.at(-1) : n[0], next = mate.get(last.id + tip.id); if (!next || done.has(next)) break; done.add(next); const far = next.nodes[0] === tip ? next.nodes[1] : next.nodes[0]; if (end) { list.push(next); n.push(far); } else { list.unshift(next); n.unshift(far); } } if (list.length > 1) { const ch = { list, n, on: true, L: 0 }; for (const k of list) k.links[0].chain = ch; this.chains.push(ch); } }
  }
  // The player taps a number: everything with that number switches over. A weight only ever falls once
  press(k) { const list = this.keys[k]; if (!list || this.state !== 'run') return; for (const p of list) { if (p.m === 'split') { p.open = !p.open; if (p.open) this.unlock(p); } else p.on = p.m === 'weight' ? true : !p.on; if (p.held) { p.held = false; this.held = this.held.filter(o => o !== p); this.events.push({ type: 'latch' }); } } this.events.push({ type: 'press', key: k, on: this.lit(k) }); }
  lit(k) { return this.keys[k].some(p => p.m === 'split' ? p.open : p.on); }
  unlock(l) { if (l.on) { l.on = false; this.events.push({ type: 'latch' }); } }
  link(a, b, M, piece) { const L = dist(a, b), l = { a, b, L, M, piece, rope: !!M.rope, c: L * M.give / 100 / M.tens, f: 0, on: true }; this.links.push(l); return l; }

  // The way over the road: the middle of every row the traffic crosses, over panels and over the islands in between
  plan(d) {
    const from = new Map([[this.level.start, null]]), queue = [this.level.start], ways = [...d.panels.flatMap(p => [[p.a, p.b], [p.b, p.a]]), ...this.level.links];
    // A leap: from the end of the run-up to the nearest end of the road that leads on to the goal
    if (this.level.leap) { const on = new Set([this.level.goal]); for (let k = -1; k !== on.size;) { k = on.size; for (const [u, v] of ways) if (on.has(u)) on.add(v); } const a = this.middle(d, this.level.leap); let best = null, top = 99; for (const i of on) { const m = this.middle(d, i), e = Math.hypot(m[0] - a[0], m[2] - a[2]); if (e < top) { top = e; best = i; } } if (best && top < 16) { ways.push([this.level.leap, best]); this.land = best; } }
    while (queue.length) { const r = queue.shift(); for (const [u, v] of ways) if (u === r && !from.has(v)) { from.set(v, r); queue.push(v); } }
    // A platform that hangs free, on winches or propellers, is part of the way too: traffic drives off one end of the road and on to the next. Stop signs hold it back until the platform is there
    if (!from.has(this.level.goal) && (Object.keys(this.keys).length || this.chains.length)) {
      const body = new Map(), rows = d.rows.map(r => r.id); for (const r of rows) { if (body.has(r)) continue; const all = [r]; body.set(r, r); for (const q of all) for (const [u, v] of ways) if (u === q && !body.has(v)) { body.set(v, r); all.push(v); } }
      const firm = new Set(d.rows.filter(r => r.fixed).map(r => body.get(r.id))), uses = r => d.panels.filter(p => p.a === r || p.b === r).length, tips = rows.filter(r => uses(r) < 2), far = (a, b) => { const p = this.middle(d, a), q = this.middle(d, b); return Math.hypot(p[0] - q[0], p[2] - q[2]); };
      const cost = new Map([[this.level.start, 0]]), back = new Map([[this.level.start, null]]), shut = new Set(); for (;;) { let r = null; for (const [k, c] of cost) if (!shut.has(k) && (r === null || c < cost.get(r))) r = k; if (r === null) break; shut.add(r); const go = (v, c) => { if (!shut.has(v) && cost.get(r) + c < (cost.get(v) ?? 1e9)) { cost.set(v, cost.get(r) + c); back.set(v, r); } }; for (const [u, v] of ways) if (u === r) go(v, 0.01); if (tips.includes(r)) for (const v of tips) if (body.get(v) !== body.get(r) && (!firm.has(body.get(v)) || !firm.has(body.get(r)) || this.locks.some(l => l.key)) && far(r, v) < 30) go(v, 1 + far(r, v)); }
      if (back.has(this.level.goal)) { from.clear(); for (const [k, v] of back) from.set(k, v); this.ferry = true; }
    }
    // Without a way to the goal, traffic still drives as far as there is a way towards it
    this.joined = from.has(this.level.goal); let end = this.level.goal; if (!this.joined) end = [...this.level.links.map(l => l[1])].reverse().find(r => from.has(r)) || this.level.start;
    const ids = []; for (let r = end; r !== null; r = from.get(r)) ids.unshift(r);
    const rows = new Map(d.rows.map(r => [r.id, r])), mid = ids.map(i => [this.at.get(rows.get(i).l), this.at.get(rows.get(i).r)]), fix = p => { const n = node(...p, 0); return [n, n]; }, [l, r] = mid.at(-1), w = Math.hypot(r.x - l.x, r.z - l.z), on = [(l.x + r.x) / 2 + (r.z - l.z) / w * 40, l.y, (l.z + r.z) / 2 - (r.x - l.x) / w * 40];
    const way = [...this.level.lead.map(fix), ...mid, ...(this.joined ? this.level.tail : [on]).map(fix)]; this.goalLeg = this.level.lead.length + mid.length - 1; this.leapLeg = this.land ? this.level.lead.length + ids.indexOf(this.level.leap) : -1; this.signs = this.parts.filter(p => p.m === 'stop' && ids.includes(p.r)).map(p => ({ p, leg: this.level.lead.length + ids.indexOf(p.r) })); return way;
  }
  middle(d, id) { const r = d.rows.find(r => r.id === id), a = this.at.get(r.l), b = this.at.get(r.r); return [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2]; }
  spawn(kinds) {
    let x = this.level.queue || -3.4; this.cars = kinds.map((kind, i) => {      // they queue up on the first island and always start facing +x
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
    const along = i => { const a = R[i], b = R[i + 1], dx = b[0] - a[0], dz = b[2] - a[2], l = dx * dx + dz * dz; return l < 1e-4 ? 2 : ((at[0] - a[0]) * dx + (at[2] - a[2]) * dz) / l; };
    while (car.leg < R.length - 2 && along(car.leg) > 1) car.leg++;
    let i = car.leg, t = Math.max(0, along(i)), left = 1.15 + car.V.l, p;
    for (;; i++, t = 0) { const a = R[i], b = R[i + 1], l = size(i); if (l * (1 - t) >= left && l > 0.01 || i === R.length - 2) { const s = t + left / l; p = [a[0] + (b[0] - a[0]) * s, a[2] + (b[2] - a[2]) * s]; break; } left -= l * (1 - t); }
    const dx = p[0] - at[0], dz = p[1] - at[2], d2 = dx * dx + dz * dz || 1, side = dx * r[0] + dz * r[2];
    car.steer += (Math.max(-0.62, Math.min(0.62, Math.atan(2 * side / d2 * car.V.l * 2))) - car.steer) * 0.25;
    let run = 0, goal = 0; for (let k = 0; k < Math.max(car.leg, this.goalLeg); k++) { if (k < car.leg) run += size(k); if (k < this.goalLeg) goal += size(k); } car.far = run + along(car.leg) * size(car.leg); this.goalAt = goal;
    car.head = f; car.right = r; car.at = at; car.speed = ['x', 'y', 'z'].reduce((s, k, i) => s + (car.nodes[0]['v' + k] + car.nodes[3]['v' + k]) / 2 * f[i], 0);
    const fast = this.level.leap && car.leg <= this.leapLeg; let want = this.t < this.start ? 0 : fast ? this.level.speed : car.V.speed; car.fast = fast; const next = this.cars[car.i - 1]; if (next) want = Math.min(want, Math.max(0, (next.far - car.far - next.V.l - car.V.l - 1.5) * 1.6)); if (next && this.level.leap && next.leg <= this.leapLeg + 1) want = 0;      // one at a time over a leap
    const stop = goal + this.level.park - this.cars.slice(0, car.i).reduce((s, c) => s + c.V.l * 2 + 1.5, 0); if (this.joined) want = Math.min(want, Math.max(0, (stop - car.far) * 1.5));
    // A stop sign: stand still just before that edge of the road, for as long as it is on
    car.held = false; for (const { p, leg } of this.signs) if (p.on && leg > car.leg) { let to = 0; for (let k = 0; k < leg; k++) to += size(k); const gap = to - car.far - car.V.l - 0.45; if (gap < -0.3) continue; const v = Math.max(0, gap * 1.5); if (v < want) { want = v; car.held = gap < 1.5; } } car.want = want;
  }

  sub() {
    if (this.ticks++ % SUB === 0) for (const c of this.cars) this.aim(c);
    this.t += H; const ease = Math.min(1, this.t / 0.8), g = G * ease * H; if (this.level.lift || this.machines.length) this.work(); if (this.parts.length || this.locks.length) this.turn(ease); this.weather();
    const cars = this.cars.map(c => c.nodes);      // gravity eases in, so nothing jolts at the start
    for (const p of this.pieces) if (p.lift && !p.broken) p.nodes[1].vy += p.lift * ease * p.nodes[1].w * H;
    for (const list of [this.nodes, ...cars]) for (const n of list) if (n.w) { n.vy -= g; n.px = n.x; n.py = n.y; n.pz = n.z; n.x += n.vx * H; n.y += n.vy * H; n.z += n.vz * H; }
    this.drift.forEach((d, i) => { const a = this.t * 2 * Math.PI / d.time, s = Math.sin(a) * Math.min(1, this.t / 2), q = 1 - Math.cos(a), o = this.offset[i] = d.by.map((v, k) => v * s + (d.and ? d.and[k] * q : 0)); for (const k of d.nodes) { k.n.x = k.x + o[0]; k.n.y = k.y + o[1]; k.n.z = k.z + o[2]; } });
    for (const l of this.links) if (l.on && !l.chain) pull(l); for (const c of this.chains) if (c.on) draw(c);
    for (const l of this.locks) if (l.on) hold(l);
    for (const c of this.cars) for (const l of c.links) pull(l);
    this.hits.length = 0; for (const c of this.cars) for (let i = 0; i < 8; i++) { for (const p of this.pieces) if (p.kind === 'panel' && !p.broken) this.roll(c, i, p); for (const p of this.ground) this.roll(c, i, p); }
    for (const c of this.cars) { for (const p of this.pieces) if (p.kind === 'beam' && !p.broken) this.bump(c, p); for (const n of c.nodes) this.wall(n); }
    for (const list of [this.nodes, ...cars]) for (const n of list) if (n.w) { n.vx = (n.x - n.px) / H; n.vy = (n.y - n.py) / H; n.vz = (n.z - n.pz) / H; }
    // In the air over a leap a driver keeps the vehicle from tumbling
    if (this.leapLeg >= 0) for (const c of this.cars) if (c.leg >= this.leapLeg && !this.hits.some(h => h.car === c)) { const m = { vx: 0, vy: 0, vz: 0 }; let W = 0; for (const n of c.nodes) { W += 1 / n.w; for (const k in m) m[k] += n[k] / n.w; } for (const n of c.nodes) for (const k in m) n[k] += (m[k] / W - n[k]) * 0.012; }
    for (const h of this.hits) this.grip(h);
    for (const c of this.chains) if (c.on && c.now) slow(c, 0.06); for (const l of this.links) if (l.on && !l.chain && !(l.rope && !l.now)) calm(l, l.soft ? 0.25 : 0.06);
    for (const c of this.cars) for (const l of c.links) calm(l, 0.1);
    for (const n of this.nodes) if (n.w) { n.vx *= 0.9997; n.vy *= 0.9997; n.vz *= 0.9997; } for (const p of this.pieces) if (p.lift) { const n = p.nodes[1]; n.vx *= 0.997; n.vy *= 0.997; n.vz *= 0.997; }      // air holds a balloon back
    this.crack();
  }
  // Winches and pistons follow the timetable of the airship. A spring goes off once when it is pressed, and folds back after
  // Propellers push, and a weight that is still held does not pull yet
  turn(ease) {
    for (const l of this.locks) if (l.key) { if (!l.open && !l.on && dist(l.a, l.b) < 0.25) { l.on = true; l.from = this.t; this.events.push({ type: 'latch' }); } l.c = l.from ? Math.max(0, 1 / 40 * (1 - (this.t - l.from) / 0.5)) : 0; }      // a split that is closed again catches as soon as its halves meet
    for (const p of this.held) p.n.vy += G * ease * H * p.load * p.n.w;
    for (const p of this.props) { p.go += (p.on ? 1 : -1) * H / 0.7; p.go = Math.max(0, Math.min(1, p.go)); if (!p.go || !p.n.w) continue; const n = p.n, [x, y, z] = p.way, v = n.vx * x + n.vy * y + n.vz * z, F = PARTS.prop.push * p.go * Math.max(0, Math.min(1.2, 1 - v / 5)) * H * n.w; n.vx += x * F; n.vy += y * F; n.vz += z * F; }
  }
  work() {
    const t = this.t, k = this.level.lift ? opened(t) : 0;
    for (const p of this.machines) {
      const l = p.links[0]; if (p.broken) continue; if (p.move) { if (p.key) { p.go = Math.max(0, Math.min(1, p.go + (p.on ? H : -H) / REEL)); } l.L = l.L0 * (1 + p.move * (p.key ? p.go * p.go * (3 - 2 * p.go) : k)); continue; }
      if (!p.fired && t > 1 && -l.f > 14) { p.fired = t; this.events.push({ type: 'boing', at: p.nodes[1] }); } const q = p.fired ? t - p.fired : -1; l.L = l.L0 * (1 + 0.8 * (q < 0 ? 0 : q < 0.12 ? q / 0.12 : q < 0.5 ? 1 : Math.max(0, 1.5 - q))); if (q > 2.5) p.fired = 0;
    }
    if (!this.level.lift) return; const open = t > LIFT.up && t < LIFT.shut; for (const l of this.locks) { if (l.key) continue; if (l.on === open) { l.on = !open; this.events.push({ type: 'latch' }); } l.c = l.on && t > LIFT.shut ? 1 / 40 * (1 - (t - LIFT.shut) / 0.5) : 0; if (l.c < 0) l.c = 0; }
  }
  // Wind, rising air, earthquakes and falling stars
  weather() {
    const L = this.level, t = this.t, blow = (n, F) => { const a = H * n.w * (n.area || 0); if (!a) return; n.vx += F[0] * a; n.vy += F[1] * a; n.vz += F[2] * a; };
    if (L.wind) { const q = (t - L.wind.first) % L.wind.every; this.gust = t > L.wind.first && q < L.wind.len ? Math.sin(q / L.wind.len * Math.PI) ** 2 : 0; if (this.gust) { const F = L.wind.by.map(v => v * this.gust); for (const n of this.nodes) blow(n, F); for (const c of this.cars) if (!c.home && this.out(c)) for (const n of c.nodes) for (const [k, i] of [['vx', 0], ['vy', 1], ['vz', 2]]) n[k] += F[i] * 0.1 * H * n.w; } }
    for (const z of L.updraft || []) { const up = Math.min(1, t / 1.5) * z.up, inside = n => Math.hypot(n.x - z.c[0], n.z - z.c[1]) < z.r; for (const n of this.nodes) if (n.w && inside(n)) blow(n, [0, up, 0]); for (const c of this.cars) for (const n of c.nodes) if (inside(n)) n.vy += up * 0.25 * H * n.w; }
    if (L.quake) { const a = Math.sin(Math.max(0, Math.min(1, (t - L.quake.from) / L.quake.len)) * Math.PI); this.shake = a; if (a > 0) { const F = [Math.sin(t * 13), Math.sin(t * 9 + 1) * 0.5, Math.sin(t * 11 + 2)].map(v => v * a * L.quake.by * H); for (const n of this.nodes) if (n.w) { n.vx += F[0]; n.vy += F[1]; n.vz += F[2]; } } }
    if (L.stars) { const S = L.stars, i = Math.floor((t - S.first) / S.every); if (t > S.first && i !== this.fallen && this.state === 'run') { this.fallen = i; const [x, y, z] = S.at[i % S.at.length], n = node(x, y + 16, z, 1 / S.mass); n.vy = -12; this.balls.push({ n, V: { r: 0.45, mass: S.mass }, nodes: [n], at: [x, y, z] }); this.events.push({ type: 'fling' }); } }
    for (const b of this.balls) { const n = b.n; n.vy -= G * H; n.px = n.x; n.py = n.y; n.pz = n.z; n.x += n.vx * H; n.y += n.vy * H; n.z += n.vz * H; const was = this.hits; this.hits = []; for (const p of this.pieces) if (!p.broken) { if (p.kind === 'panel') this.roll(b, 0, p); else if (!p.lift) this.knock(b, p); } for (const p of this.ground) this.roll(b, 0, p); if (this.hits.length && !b.hit) { b.hit = t; this.events.push({ type: 'hit', at: { x: n.x, y: n.y, z: n.z } }); } this.hits = was; n.vx = (n.x - n.px) / H; n.vy = (n.y - n.py) / H; n.vz = (n.z - n.pz) / H; }
    if (this.balls.length) this.balls = this.balls.filter(b => !(b.hit && t - b.hit > 0.3) && b.n.y > L.fall - 6);
  }
  out(c) { return !this.level.solid.some(({ c: p, h, la, lw }) => { const x = c.nodes[0].x - p[0], z = c.nodes[0].z - p[2]; return Math.abs(x * h[0] + z * h[1]) < la && Math.abs(z * h[0] - x * h[1]) < lw; }); }
  // A falling star against a piece
  knock(ball, p) {
    const [a, b] = p.nodes, n = ball.n, R = ball.V.r + 0.12, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, k = Math.max(0, Math.min(1, ((n.x - a.x) * dx + (n.y - a.y) * dy + (n.z - a.z) * dz) / (dx * dx + dy * dy + dz * dz))), ex = n.x - a.x - dx * k, ey = n.y - a.y - dy * k, ez = n.z - a.z - dz * k, d = Math.hypot(ex, ey, ez); if (d >= R || d < 1e-6) return;
    const lam = (R - d) / (n.w + a.w * (1 - k) ** 2 + b.w * k * k + 1 / 800 / H / H) / d; n.x += ex * lam * n.w; n.y += ey * lam * n.w; n.z += ez * lam * n.w; for (const [m, q] of [[a, 1 - k], [b, k]]) { m.x -= ex * lam * q * m.w; m.y -= ey * lam * q * m.w; m.z -= ez * lam * q * m.w; } this.hits.push(1);
  }
  // Where the airship is: it flies straight across the road, and is only there while the bridge should be open
  ship() { const S = this.level.ship; if (!S || this.t < LIFT.open - 1.2 || this.t > LIFT.down + 1.2) return null; const q = (this.t - LIFT.open) / (LIFT.down - LIFT.open) * 2 - 1, go = q * 10; return [S.c[0] + S.h[0] * go, S.c[1], S.c[2] + S.h[1] * go]; }
  crash() {
    const s = this.ship(); if (!s) return; const { h, l, r } = this.level.ship;
    for (const p of this.pieces) { if (p.broken) continue; const n = p.nodes; for (let i = 0; i <= 6; i++) { const t = i / 6, q = p.kind === 'panel' ? [['x', 'y', 'z'].map(k => n[0][k] * (1 - t) + n[1][k] * t), ['x', 'y', 'z'].map(k => n[2][k] * (1 - t) + n[3][k] * t)] : [['x', 'y', 'z'].map(k => n[0][k] * (1 - t) + n[1][k] * t)]; for (const v of q) { const x = v[0] - s[0], y = v[1] - s[1], z = v[2] - s[2], a = (x * h[0] + z * h[1]) / l, b = (z * h[0] - x * h[1]) / r; if (a * a + b * b + (y / r) ** 2 < 1) { this.snap(p, 'hit by the airship'); this.state = 'lost'; this.why = 'The airship ran into the bridge'; return; } } } }
  }
  // Just for show: a lost bridge comes apart at every joint
  explode() {
    for (const p of this.pieces) if (!p.broken) { p.broken = true; for (const l of p.links) l.on = false; const n = p.nodes.map(k => { const m = Object.assign(node(k.x, k.y, k.z, 12), { vx: k.vx, vy: k.vy, vz: k.vz }); this.nodes.push(m); return m; }), M = { ...MATERIALS[p.m], rope: false, tens: 1e6, comp: 1e6, give: 50 }; for (let i = 0; i < n.length; i++) for (let j = i + 1; j < n.length; j++) this.link(n[i], n[j], M, p).c = 1 / 3000; const s = Math.sin(this.pieces.indexOf(p) * 12.9898) * 43758.5453, q = k => ((s * (k + 1)) % 1 + 1) % 1 - 0.5, v = [q(1) * 12, 5 + q(2) * 9, q(3) * 12]; for (const m of n) { m.vx += v[0] + q(4) * 4; m.vy += v[1] + q(m.x) * 4; m.vz += v[2] + q(5) * 4; } if (p.kind === 'beam') p.whole = n; else p.halves = n; }
    for (const l of this.locks) l.on = false; for (const c of this.cars) if (!c.home && this.out(c)) for (const n of c.nodes) n.vy += 5;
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
      this.hits.push(car.n ? 1 : { car, i, n, on: [[a, ka], [b, kb], [c, kc]], nx, ny, nz, N: lam / H, W }); return;      // one contact per panel
    }
  }
  // Tyres drive forward and refuse to slide sideways, up to what their load allows. Whatever they do, the road feels the opposite
  grip({ car, i, n, on, nx, ny, nz, N, W }) {
    const s = i < 2 ? car.steer : 0, c = Math.cos(s), q = Math.sin(s), F = car.head, R = car.right; let f = [F[0] * c + R[0] * q, F[1] * c + R[1] * q, F[2] * c + R[2] * q];
    const d = f[0] * nx + f[1] * ny + f[2] * nz; f = [f[0] - d * nx, f[1] - d * ny, f[2] - d * nz]; const l = Math.hypot(...f) || 1; f = f.map(v => v / l); const r = [f[1] * nz - f[2] * ny, f[2] * nx - f[0] * nz, f[0] * ny - f[1] * nx];
    let vx = n.vx, vy = n.vy, vz = n.vz; for (const [m, k] of on) { vx -= m.vx * k; vy -= m.vy * k; vz -= m.vz * k; }
    const POWER = car.fast ? 9 : 2.2, want = i > 3 ? 0 : car.want, vf = vx * f[0] + vy * f[1] + vz * f[2], vr = vx * r[0] + vy * r[1] + vz * r[2];
    let jf = (want - vf) / W * 0.2, jr = -vr / W * 0.3; jf = Math.max(-(this.leapLeg < 0 ? POWER : 0.9) * car.V.mass * H, Math.min(POWER * car.V.mass * H, jf)); const top = GRIP * N, m = Math.hypot(jf, jr); if (m > top) { jf *= top / m; jr *= top / m; }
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
    if (p.broken) return; p.broken = true; for (const l of p.links) l.on = false; const cut = p.links[0].chain; this.first ||= { id: p.id, kind: p.kind, how, name: MATERIALS[p.m].name }; this.events.push({ type: 'snap', piece: p }); if (cut?.on) { cut.on = false; for (const k of cut.list) this.snap(k, how); }
    const bit = (k, m) => { const n = Object.assign(node(k.x, k.y, k.z, 1 / m), { vx: k.vx, vy: k.vy, vz: k.vz }); this.nodes.push(n); return n; }, M = { ...MATERIALS[p.m], tens: 1e6, comp: 1e6, give: 50 }, tie = (a, b) => { const l = this.link(a, b, M, p); l.c = 1 / 3000; };
    if (p.kind === 'beam') { const [a, b] = p.nodes, mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, vx: (a.vx + b.vx) / 2, vy: (a.vy + b.vy) / 2, vz: (a.vz + b.vz) / 2 }, u = bit(mid, 0.03), v = bit(mid, 0.03); tie(a, u); tie(v, b); p.halves = [[a, u], [v, b]]; return; }
    const [a, b, c, d] = p.nodes, n = [a, b, bit(c, 0.08), bit(d, 0.08)]; for (const [i, j] of [[0, 2], [1, 3], [2, 3], [0, 3], [1, 2]]) tie(n[i], n[j]); p.halves = n;
  }
  judge() {
    if (this.state !== 'run') return; if (this.level.ship) { this.crash(); if (this.state !== 'run') return; } let all = true;
    if (this.level.lift && !this.locked && this.t > LIFT.go - 0.05) { this.locked = true; if (this.locks.some(l => !l.key && dist(l.a, l.b) > 0.2)) { this.state = 'lost'; this.why = 'The two halves did not meet again, so the road stayed open'; return; } }
    for (const c of this.cars) {
      const the = c.V.name; if (c.far > c.best + 0.3) { c.best = c.far; c.bestT = this.t; } c.home = this.joined && c.far - c.V.l > this.goalAt + 0.6; if (c.home) continue; all = false;
      if (c.at[1] < this.level.fall) { this.state = 'lost'; this.why = !this.joined ? 'The road does not reach the other side' : this.first ? the + ' fell' : the + ' drove off the side'; return; }
      if (c.held) c.bestT = this.t; const next = this.cars[c.i - 1], waits = next && !next.home && next.far - c.far < next.V.l + c.V.l + 3; if (!waits && this.t > Math.max(c.bestT, this.start) + 7) { this.state = 'lost'; this.why = the + (c.nodes[4].y < c.nodes[0].y ? ' tipped over' : c.bumped ? ' is stuck behind a piece' : ' got stuck'); return; }
    }
    if (all) this.state = 'won';
  }
}
function pull(l) {
  const { a, b } = l, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz), C = d - l.L, W = a.w + b.w; l.now = 0; if (!W || d < 1e-9 || l.rope && C <= 0) return;
  const lam = C / (W + l.c / H / H), s = lam / d; l.now = lam / H / H; a.x += dx * s * a.w; a.y += dy * s * a.w; a.z += dz * s * a.w; b.x -= dx * s * b.w; b.y -= dy * s * b.w; b.z -= dz * s * b.w;
}
// A rope over pulleys: its whole length counts, so it slides until both ends pull equally hard
function draw(ch) {
  const n = ch.n; let d = 0, L = 0, c = 0; for (const o of n) o.gx = o.gy = o.gz = 0;
  ch.list.forEach((p, i) => { const a = n[i], b = n[i + 1], x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, e = Math.hypot(x, y, z), l = p.links[0]; d += e; L += l.L; c += l.c; if (e < 1e-6) return; a.gx -= x / e; a.gy -= y / e; a.gz -= z / e; b.gx += x / e; b.gy += y / e; b.gz += z / e; });
  let W = 0; for (const o of new Set(n)) W += o.w * (o.gx ** 2 + o.gy ** 2 + o.gz ** 2); ch.W = W; ch.now = 0; const C = d - L; if (W < 1e-9 || C <= 0) { for (const p of ch.list) p.links[0].now = 0; return; }
  const lam = C / (W + c / H / H); ch.now = lam / H / H; for (const p of ch.list) p.links[0].now = ch.now; for (const o of new Set(n)) { o.x -= o.gx * lam * o.w; o.y -= o.gy * lam * o.w; o.z -= o.gz * lam * o.w; }
}
function slow(ch, k) { const all = new Set(ch.n); let v = 0; for (const o of all) v += o.gx * o.vx + o.gy * o.vy + o.gz * o.vz; const j = k * v / ch.W; for (const o of all) { o.vx -= o.gx * j * o.w; o.vy -= o.gy * j * o.w; o.vz -= o.gz * j * o.w; } }
// A lock: two joints kept in the same place
function hold({ a, b, c = 0 }) { const W = a.w + b.w; if (!W) return; const k = 1 / (W + c / H / H); for (const q of ['x', 'y', 'z']) { const d = (b[q] - a[q]) * k; a[q] += d * a.w; b[q] -= d * b.w; } }
// Takes the ringing out of a piece without slowing down anything that moves as a whole
function calm({ a, b }, k) {
  const W = a.w + b.w; if (!W) return; const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d2 = dx * dx + dy * dy + dz * dz || 1, j = k * ((b.vx - a.vx) * dx + (b.vy - a.vy) * dy + (b.vz - a.vz) * dz) / d2 / W;
  a.vx += dx * j * a.w; a.vy += dy * j * a.w; a.vz += dz * j * a.w; b.vx -= dx * j * b.w; b.vy -= dy * j * b.w; b.vz -= dz * j * b.w;
}
