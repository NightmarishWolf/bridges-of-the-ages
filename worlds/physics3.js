// Fully 3D bridge physics for Bridges: Worlds. Pure logic: no drawing, no DOM, so it also runs under Node.
// Joints are points in space, pieces are springs between them, road panels are four joints held in shape, and the truck is a
// stiff frame of eight points on four wheels that steer. Solved as XPBD at 960 Hz. Units: metres, tonnes, seconds, kilonewtons.
// The ages keep their own flat engine in ../js/physics.js.

// tens/comp: breaking force when stretched/squeezed, max: longest piece, mass: per metre (road: per square metre), give: % longer or shorter when it breaks
// taut: kilonewtons a rope already pulls with when it is placed. soft: gives way like a shock absorber (stiffness in kN/m), reel: a winch, push: a piston, kick: a spring that goes off under traffic
export const MATERIALS = {
  road: { name: 'Road', note: 'What everyone drives on', cost: 40, max: 3, mass: 0.05, tens: 150, comp: 150, give: 0.6, color: 0x8b93a5 },
  wood: { name: 'Wood', note: 'Pushes and pulls', cost: 12, max: 4.5, mass: 0.02, tens: 50, comp: 50, give: 0.5, color: 0xb5793f },
  rope: { name: 'Rope', note: 'Long and cheap, only pulls', cost: 6, max: 13.5, mass: 0.004, tens: 110, comp: 0, give: 0.9, rope: true, taut: 10, color: 0xe3c78d },
  balloon: { name: 'Balloon', note: 'Pulls its joint up, up to 4 m above it', cost: 150, max: 4, mass: 0.004, tens: 60, comp: 0, give: 0.9, rope: true, lift: 13, color: 0xf4efe4 },      // lift: kilonewtons it pulls its joint up with
  steel: { name: 'Steel', note: 'Strong, long and heavy', cost: 26, max: 6, mass: 0.05, tens: 260, comp: 260, give: 0.35, color: 0x6f7f96 },
  cable: { name: 'Cable', note: 'Very strong, only pulls', cost: 13, max: 14, mass: 0.01, tens: 300, comp: 0, give: 0.5, rope: true, taut: 10, color: 0x454c5c },
  winch: { name: 'Winch', note: 'Reels in to half its length to open a bridge', cost: 24, max: 12, mass: 0.03, tens: 320, comp: 0, give: 0.5, rope: true, reel: true, color: 0xd8a23a },
  piston: { name: 'Piston', note: 'Grows to twice its length to open a bridge', cost: 40, max: 5, mass: 0.12, tens: 300, comp: 380, give: 0.45, push: true, color: 0xe7b43c },
  pipe: { name: 'Steam pipe', note: 'Carries steam from the boiler to pistons, and holds like light steel', cost: 20, max: 5, mass: 0.035, tens: 170, comp: 170, give: 0.4, pipe: true, color: 0xb8673a },
  damper: { name: 'Shock absorber', note: 'Gives way slowly, for hard landings', cost: 24, max: 4, mass: 0.06, tens: 260, comp: 260, give: 1, soft: 420, color: 0x3f8fb5 },
  spring: { name: 'Spring', note: 'Goes off when traffic is over it', cost: 30, max: 3, mass: 0.06, tens: 320, comp: 380, give: 0.4, kick: true, color: 0xe0563a },
};
// Parts that sit on a joint (a stop sign: on a road edge) instead of between two joints. sizes: tonnes, push: kilonewtons
export const PARTS = {
  pulley: { name: 'Pulley', note: 'Rope or cable from both sides runs over it', cost: 20, mass: 0.05, color: 0xd8a23a },
  weight: { name: 'Weight', note: 'A block of iron, held until you let it go', cost: 25, costs: [25, 50, 90], sizes: [1, 2.5, 5], color: 0x4a5162 },
  hub: { name: 'Junction', note: 'A round platform where up to four roads meet', cost: 260, edge: true, color: 0xd9a441 },
  stop: { name: 'Stop sign', note: 'Holds the traffic until you let it go', cost: 15, mass: 0.02, edge: true, color: 0xd6392f },
  prop: { name: 'Propeller', note: 'Pushes its joint while it is on', cost: 80, mass: 0.15, push: 22, color: 0xb87333 },
  gyro: { name: 'Gyroscope', note: 'Keeps its joint calm. Heavy', cost: 120, mass: 0.45, color: 0xd9a441 },
};
// The level number each part arrives with, and the order on the screen. Once it is there, it works in every level
export const UNLOCK = { road: 1, wood: 1, rope: 1, balloon: 2, steel: 3, cable: 4, pulley: 5, weight: 5, winch: 6, piston: 6, stop: 6, split: 6, pipe: 7, hub: 8, damper: 9, spring: 9, prop: 10, gyro: 14 };
export const KINDS = { ...MATERIALS, ...PARTS }, ORDER = Object.keys(UNLOCK).filter(m => KINDS[m]);
// What can be worked with a number during a test
export const WIRED = ['winch', 'piston', 'weight', 'prop', 'stop', 'split'], REEL = 2.4;      // REEL: seconds for a winch or a piston to go all the way
// Which way a propeller pushes: up, ahead, right, back, left or down, seen the way the road runs at its joint
export const aimOf = (dir = 0, h = [1, 0]) => [[0, 1, 0], [h[0], 0, h[1]], [-h[1], 0, h[0]], [-h[0], 0, -h[1]], [h[1], 0, -h[0]], [0, -1, 0]][dir];
// half length and half width between the wheels, wheel radius, height of the body above the wheels, mass in tonnes, and speed
export const VEHICLES = {
  buggy: { name: 'The steam buggy', l: 0.8, w: 0.62, r: 0.36, top: 0.8, mass: 1.1, speed: 4.2 },
  truck: { name: 'The steam truck', l: 0.95, w: 0.75, r: 0.4, top: 1.1, mass: 3.2, speed: 3.6 },
  hauler: { name: 'The tank hauler', l: 1.35, w: 0.85, r: 0.5, top: 1.3, mass: 6.5, speed: 3.1 },
  bus: { name: 'The steam bus', l: 1.55, w: 0.8, r: 0.42, top: 1.5, mass: 5, speed: 3.6 },
  penny: { name: 'The penny-farthing', l: 0.5, w: 0.26, r: 0.42, top: 1.15, mass: 0.16, speed: 3.4 },
  steamer: { name: 'The steam carriage', l: 1.05, w: 0.8, r: 0.5, top: 1.4, mass: 4.5, speed: 3.2, shake: 3.5 },
  tram: { name: 'The tram', l: 1.25, w: 0.8, r: 0.38, top: 1.6, mass: 4.5, speed: 3.2 },
  tramB: { name: 'The back of the tram', l: 1.25, w: 0.8, r: 0.38, top: 1.5, mass: 3.8, speed: 3.2 },
  walker: { name: 'The brass walker', l: 1.25, w: 0.85, r: 0.5, top: 1.9, mass: 8, speed: 2.3, stomp: 20, look: 1.7 },
  clock: { name: 'The clock train', l: 1.2, w: 0.8, r: 0.46, top: 1.6, mass: 6, speed: 2.8 },
  wagon: { name: 'A wagon of the clock train', l: 0.85, w: 0.75, r: 0.36, top: 1.2, mass: 2.5, speed: 2.8 },
  digger: { name: 'The steam digger', l: 1.3, w: 0.95, r: 0.55, top: 1.3, mass: 10, speed: 2.8 },
  ironclad: { name: 'The ironclad land ship', l: 1.6, w: 0.95, r: 0.6, top: 1.7, mass: 14, speed: 2.5 },
};
// Vehicles of more than one part: each part drives after the one in front of it, on a hinge
export const TRAINS = { tram: ['tram', 'tramB'], clock: ['clock', 'wagon', 'wagon', 'wagon'] };
const HITCH = 0.8;
// Where traffic comes from and where it has to go. A level with one road says so in short: start, goal and cars
export const startsOf = L => L.starts || [{ row: L.start, p: [0, 0, 0], h: [1, 0], lead: L.lead, cars: L.cars.map(k => [k, L.goal]) }], endsOf = L => L.ends || { [L.goal]: { tail: L.tail, park: L.park } };
export const fleet = L => L.cars && !L.goal ? [] : startsOf(L).flatMap((s, si) => s.cars.flatMap(([kind, goal]) => (TRAINS[kind] || [kind]).map((k, n) => ({ kind: k, start: si, goal, tow: n > 0 }))));
const METAL = new Set(['steel', 'cable', 'winch', 'piston', 'pipe', 'damper', 'spring']);
export const G = 9.81, SUB = 16, H = 1 / 960;
export const REACH = 1.25;      // how close to a floating gear counts as touching it
const GRIP = 0.95, WAIT = 1.2, SHOCK = 12;      // SHOCK: how firmly a wheel's shock absorber works, for each tonne of vehicle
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

// The wind never stands still: it grows and fades evenly, a full turn every `every` seconds. Gives its strength, 0 to 1, and its side. Wind that turns blows from the other side each time
export const swell = (w, t) => { const on = Math.min(1, t / 2); return w.turn ? [Math.abs(Math.sin(t / w.every * Math.PI)) * on, Math.sin(t / w.every * Math.PI) < 0 ? -1 : 1] : [(0.55 - 0.45 * Math.cos(t / w.every * 2 * Math.PI)) * on, 1]; };
// Rising and sinking air does the same more gently, each column in its own time
export const breath = (z, t) => 0.8 - 0.2 * Math.cos(t * 0.8 + z.c[0]);
export class Sim {
  // level: see level.js. design: { joints: [{ id, x, y, z, fixed }], beams: [{ id, m, a, b }], panels: [{ id, a, b, al, ar, bl, br }], rows: [{ id, l, r }] }
  constructor(level, design) {
    this.level = level; this.t = 0; this.state = 'run'; this.events = []; this.first = null; this.ticks = 0; this.peak = 0;
    this.at = new Map(design.joints.map(j => [j.id, Object.assign(node(j.x, j.y, j.z, 0), { id: j.id, fixed: !!j.fixed, m: 0.01 })]));
    this.got = new Set(); this.links = []; this.pieces = []; this.start = level.lift ? LIFT.go : WAIT;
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
    for (const q of design.hubs || []) {
      const n = q.j.map(i => this.at.get(i)), c = this.at.get(q.c), low = this.at.get(q.low), M = MATERIALS.road, S = { ...MATERIALS.steel, tens: 190, comp: 190 }, all = []; for (const k of [...n, c]) { k.m += 0.14; k.area = (k.area || 0) + 3; } low.m += 0.1;
      for (let i = 0; i < 4; i++) { const p = { kind: 'panel', id: q.id, hub: i, m: 'road', nodes: [c, n[i * 2], n[(i * 2 + 2) % 8], n[i * 2 + 1]], stress: 0, rows: [] }; p.links = [[0, 1], [0, 3], [1, 3], [3, 2]].map(([a, b]) => this.link(p.nodes[a], p.nodes[b], M, p)); p.links.push(this.link(low, n[i * 2], S, p), this.link(low, n[i * 2 + 1], S, p)); if (!i) p.links.push(this.link(low, c, S, p)); all.push(p); this.pieces.push(p); } for (const p of all) p.whole4 = all;
    }
    this.parts = (design.parts || []).map(q => { const K = PARTS[q.m], p = { ...q, on: !!q.on, go: q.on ? 1 : 0 }; if (K.edge) return p; p.n = this.at.get(q.j); p.load = q.m === 'weight' ? K.sizes[q.size || 0] : K.mass; p.n.m += p.load; if (q.m === 'weight') p.held = !!q.key && !q.on; if (q.m === 'prop') p.way = aimOf(q.dir, J.get(q.j)?.h); return p; }); this.string(design);
    this.keys = {}; for (const p of [...this.parts, ...(this.movers || []), ...this.locks]) if (p.key) (this.keys[p.key] ||= []).push(p); this.props = this.parts.filter(p => p.m === 'prop'); this.gyros = this.parts.filter(p => p.m === 'gyro'); this.held = this.parts.filter(p => p.held);
    this.nodes = [...this.at.values()]; this.machines = this.movers || []; this.balls = []; this.gust = 0; this.shake = 0; for (const n of this.nodes) n.w = n.fixed ? 0 : 1 / n.m;
    this.drift = (level.drift || []).map(d => ({ ...d, nodes: d.ids.map(i => { const n = this.at.get(i); return { n, x: n.x, y: n.y, z: n.z }; }) })); this.offset = this.drift.map(() => [0, 0, 0]);
    this.ground = level.ground.map(q => ({ nodes: q.map(([x, y, z]) => node(x, y, z, 0)) }));
    // A whole island that moves takes its ground along
    this.solid = level.solid.map(q => ({ ...q, c: [...q.c] })); level.islands?.forEach((q, i) => { if (q.drift === undefined || q.la < 3) return; const g = { nodes: [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => node(q.c[0] + q.h[0] * q.la * a - q.h[1] * q.lw * b, q.c[1], q.c[2] + q.h[1] * q.la * a + q.h[0] * q.lw * b, 0)) }; this.ground.push(g); const d = this.drift[q.drift]; (d.deck ||= []).push({ g: g.nodes.map(n => ({ n, x: n.x, y: n.y, z: n.z })), s: this.solid[i], c: q.c, low: q.c[1] - (q.wall || 4) }); });
    this.row = new Map(design.rows.map(r => [r.id, [this.at.get(r.l), this.at.get(r.r)]])); this.pipes(design); this.spawn(design);
    // A row of road that nothing holds up gives way at once, as in the ages
    const held = new Set(design.beams.flatMap(b => [b.a, b.b])); this.loose = design.rows.filter(r => ![r.l, r.r].some(i => this.at.get(i)?.fixed || held.has(i))).map(r => r.id);
  }
  // Steam goes from the boiler through every pipe that hangs together, to the pistons at its joints. With steam a piston is quick and twice as strong. When a pipe on the way breaks, the pistons behind it stop where they are
  pipes() {
    const pipe = this.pieces.filter(p => MATERIALS[p.m]?.pipe && p.kind === 'beam' && !p.broken), hot = new Set([...this.at.values()].filter(n => n.id === 'boiler')); for (let k = -1; k !== hot.size;) { k = hot.size; for (const p of pipe) if (p.nodes.some(n => hot.has(n))) for (const n of p.nodes) hot.add(n); } this.hot = hot;
    for (const p of this.movers || []) if (p.m === 'piston') { const on = p.nodes.some(n => hot.has(n)); if (this.t === 0) { p.steam = on; if (on) { const l = p.links[0]; l.M = { ...l.M, tens: l.M.tens * 2, comp: l.M.comp * 2 }; l.c /= 2; } } else if (p.steam && !on && !p.cold) { p.cold = true; this.events.push({ type: 'hiss', at: p.nodes[0] }); } } for (const p of pipe) p.hot = p.nodes.some(n => hot.has(n));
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
  link(a, b, M, piece) { const L = dist(a, b), l = { a, b, L: L * (1 - (M.taut || 0) / M.tens * M.give / 100), M, piece, rope: !!M.rope, c: L * M.give / 100 / M.tens, f: 0, on: true }; this.links.push(l); return l; }

  // The way over the road for one start and one goal: the middle of every row the traffic crosses, over panels, junctions and the islands in between
  plan(d, from0, goal, { lead }, { tail }) {
    const L = this.level, links = L.links, ways = [...d.panels.flatMap(p => [[p.a, p.b], [p.b, p.a]]), ...(d.hubs || []).flatMap(h => h.rows.flatMap(a => h.rows.filter(b => b !== a).map(b => [a, b]))), ...links], P = { leapLeg: -1 }; let land = null;
    const mids = new Map(d.rows.map(r => [r.id, this.middle(d, r.id)])), flat = (a, b) => Math.hypot(mids.get(a)[0] - mids.get(b)[0], mids.get(a)[2] - mids.get(b)[2]);
    // A leap: from the end of the run-up to the nearest end of the road that leads on to the goal
    if (L.leap) { const on = new Set([goal]); for (let k = -1; k !== on.size;) { k = on.size; for (const [u, v] of ways) if (on.has(u)) on.add(v); } let best = null, top = 99; for (const i of on) { const e = flat(L.leap, i); if (e < top) { top = e; best = i; } } if (best && top < 16) { ways.push([L.leap, best]); land = best; } }
    const next = new Map(); for (const [u, v] of ways) (next.get(u) || next.set(u, []).get(u)).push(v);
    const search = more => { const cost = new Map([[from0, 0]]), back = new Map([[from0, null]]), shut = new Set(); for (;;) { let r = null; for (const [k, c] of cost) if (!shut.has(k) && (r === null || c < cost.get(r))) r = k; if (r === null) return back; shut.add(r); const go = (v, c) => { if (!shut.has(v) && cost.get(r) + c < (cost.get(v) ?? 1e9)) { cost.set(v, cost.get(r) + c); back.set(v, r); } }; for (const v of next.get(r) || []) go(v, flat(r, v) + 0.01); more?.(r, go); } };
    let from = search();
    // A platform that hangs free, on winches or propellers, is part of the way too: traffic drives off one end of the road and on to the next. Stop signs hold it back until the platform is there
    if (!from.has(goal) && (Object.keys(this.keys).length || this.chains.length)) {
      const body = new Map(), rows = [...mids.keys()]; for (const r of rows) { if (body.has(r)) continue; const all = [r]; body.set(r, r); for (const q of all) for (const v of next.get(q) || []) if (!body.has(v)) { body.set(v, r); all.push(v); } }
      const firm = new Set(d.rows.filter(r => r.fixed).map(r => body.get(r.id))), uses = r => d.panels.filter(p => p.a === r || p.b === r).length + (d.hubs || []).filter(h => h.rows.includes(r)).length, tips = new Set(rows.filter(r => uses(r) < 2)), ok = (a, b) => body.get(a) !== body.get(b) && (!firm.has(body.get(a)) || !firm.has(body.get(b)) || this.locks.some(l => l.key)) && flat(a, b) < 30;
      const back = search((r, go) => { if (tips.has(r)) for (const v of tips) if (ok(r, v)) go(v, 20 + flat(r, v) * 3); }); if (back.has(goal)) { from = back; P.ferry = this.ferry = true; }
    }
    // Without a way to the goal, traffic still drives as far as there is a way towards it
    P.joined = from.has(goal); let end = goal; if (!P.joined) end = L.starts ? [...from.keys()].sort((a, b) => flat(a, goal) - flat(b, goal))[0] : [...links.map(l => l[1])].reverse().find(r => from.has(r)) || from0;
    const ids = []; for (let r = end; r !== null; r = from.get(r)) ids.unshift(r);
    // Across a junction they drive in a curve, so there is a bend between the two edges
    const hubOf = (a, b) => (d.hubs || []).find(h => h.rows.includes(a) && h.rows.includes(b)), at = new Map(), bend = (a, b, c) => { const o = {}; for (const k of 'xyz') Object.defineProperty(o, k, { get: () => c[k] + ((a[0][k] + a[1][k] + b[0][k] + b[1][k]) / 2 - 2 * c[k]) * 0.27 }); return [o, o]; };
    const mid = ids.flatMap((i, n) => { const q = this.row.get(i), h = n && hubOf(ids[n - 1], i), out = h ? [bend(this.row.get(ids[n - 1]), q, this.at.get(h.c)), q] : [q]; at.set(i, (n ? at.get(ids[n - 1]) : -1) + out.length); return out; }), fix = p => { const n = node(...p, 0); return [n, n]; }, [l, r] = mid.at(-1), w = Math.hypot(r.x - l.x, r.z - l.z); let on = [(l.x + r.x) / 2 + (r.z - l.z) / w * 40, l.y, (l.z + r.z) / 2 - (r.x - l.x) / w * 40]; if (L.starts && ids.length > 1) { const a = mids.get(ids.at(-2)), b = mids.get(end), q = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; on = [b[0] + (b[0] - a[0]) / q * 40, b[1], b[2] + (b[2] - a[2]) / q * 40]; }
    P.way = [...lead.map(fix), ...mid, ...(P.joined ? tail : [on]).map(fix)]; P.goalLeg = lead.length + mid.length - 1; if (land) P.leapLeg = lead.length + at.get(L.leap); P.signs = this.parts.filter(p => p.m === 'stop' && ids.includes(p.r)).map(p => ({ p, leg: lead.length + at.get(p.r) })); return P;
  }
  middle(d, id) { const r = d.rows.find(r => r.id === id), a = this.at.get(r.l), b = this.at.get(r.r); return [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2]; }
  // They queue up on their island, facing the way the road leaves it
  spawn(design) {
    const S = startsOf(this.level), E = endsOf(this.level), all = fleet(this.level), tails = []; this.paths = new Map();
    this.cars = all.map(({ kind, start, goal, tow }, i) => {
      const V = VEHICLES[kind], s = S[start], [hx, hz] = s.h, key = start + goal; if (!this.paths.has(key)) this.paths.set(key, this.plan(design, s.row, goal, s, E[goal])); let x = tails[start]; x = x === undefined ? (this.level.queue || -3.4) : x - V.l - (tow ? HITCH : 1.5); tails[start] = x - V.l;
      const nodes = body(V).map(([u, y, w], k) => node(s.p[0] + hx * (x + u) - hz * w, s.p[1] + V.r + y, s.p[2] + hz * (x + u) + hx * w, 8 / V.mass / (k < 4 ? 1.35 : 0.65))), links = []; for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) links.push({ a: nodes[a], b: nodes[b], L: dist(nodes[a], nodes[b]), c: 1 / 6000, on: true });
      return { kind, V, i, nodes, links, start, goal, tow, path: this.paths.get(key), wait: s.wait || 0, park: E[goal].park, leg: 0, steer: 0, speed: 0, far: -99, best: -99, bestT: 0, want: 0 };
    }); this.hits = []; this.here = {}; const first = [...this.paths.values()]; this.joined = first.every(p => p.joined); this.route = first[0]?.way; this.leapLeg = first[0]?.leapLeg ?? -1; this.signs = first.flatMap(p => p.signs); this.hitches = this.cars.filter(c => c.tow).map(c => [this.cars[c.i - 1], c]);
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
    const { f, r, at } = this.axes(car), P = car.path, R = P.way.map(([a, b]) => [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2]), size = i => Math.hypot(R[i + 1][0] - R[i][0], R[i + 1][2] - R[i][2]);
    const along = i => { const a = R[i], b = R[i + 1], dx = b[0] - a[0], dz = b[2] - a[2], l = dx * dx + dz * dz; return l < 1e-4 ? 2 : ((at[0] - a[0]) * dx + (at[2] - a[2]) * dz) / l; };
    while (car.leg < R.length - 2 && along(car.leg) > 1) car.leg++;
    let i = car.leg, t = Math.max(0, along(i)), left = car.V.look || 1.15 + car.V.l, p;
    for (;; i++, t = 0) { const a = R[i], b = R[i + 1], l = size(i); if (l * (1 - t) >= left && l > 0.01 || i === R.length - 2) { const s = t + left / l; p = [a[0] + (b[0] - a[0]) * s, a[2] + (b[2] - a[2]) * s]; break; } left -= l * (1 - t); }
    const dx = p[0] - at[0], dz = p[1] - at[2], d2 = dx * dx + dz * dz || 1, side = dx * r[0] + dz * r[2];
    car.steer += (Math.max(-0.62, Math.min(0.62, Math.atan(2 * side / d2 * car.V.l * 2))) - car.steer) * 0.25;
    let run = 0, goal = 0; for (let k = 0; k < Math.max(car.leg, P.goalLeg); k++) { if (k < car.leg) run += size(k); if (k < P.goalLeg) goal += size(k); } car.far = run + along(car.leg) * size(car.leg); car.goalAt = goal; car.goalY = P.way[P.goalLeg][0].y;
    car.head = f; car.right = r; car.at = at; car.speed = ['x', 'y', 'z'].reduce((s, k, i) => s + (car.nodes[0]['v' + k] + car.nodes[3]['v' + k]) / 2 * f[i], 0);
    if (car.tow) { const a = this.cars[car.i - 1]; car.want = a.want; car.held = a.held; car.behind = null; return; }
    const fast = this.level.leap && car.leg <= P.leapLeg; let want = this.t < this.start + car.wait ? 0 : fast ? this.level.speed : car.V.speed; car.fast = fast; car.behind = null; const next = this.cars[car.i - 1], same = next && next.start === car.start && next.goal === car.goal;
    const keep = (o, gap) => { want = Math.min(want, Math.max(0, (gap - 1.5) * 1.6)); if (gap < 3) car.behind = o; }; if (same) keep(next, next.far - car.far - next.V.l - car.V.l); if (next && this.level.leap && next.leg <= P.leapLeg + 1) want = 0;      // one at a time over a leap
    // Whoever is ahead on this way goes first, wherever they came from
    if (this.level.starts) for (const o of this.cars) if (o !== car && o.at && !(same && o.i <= next.i && o.start === car.start && o.goal === car.goal) && o.behind !== car && !(o.tow && o.i === car.i + 1)) { let f = run, hit = null; for (let k = car.leg; k < R.length - 1 && f < car.far + 9; f += size(k++)) { const a = R[k], l = size(k), dx = (R[k + 1][0] - a[0]) / (l || 1), dz = (R[k + 1][2] - a[2]) / (l || 1), u = (o.at[0] - a[0]) * dx + (o.at[2] - a[2]) * dz, v = (o.at[2] - a[2]) * dx - (o.at[0] - a[0]) * dz; if (u >= 0 && u <= l && Math.abs(v) < 1.5 && Math.abs(o.at[1] - at[1]) < 2) { hit = f + u; break; } } if (hit !== null && hit > car.far + 0.2) keep(o, hit - car.far - o.V.l - car.V.l); }
    const come = this.here[car.goal] ||= []; if (P.joined && car.far > goal && !come.includes(car)) come.push(car); const mine = come.indexOf(car), first = this.cars.filter(c => c !== car && c.goal === car.goal && !(c.tow && c.i > car.i && this.cars.slice(car.i + 1, c.i + 1).every(q => q.tow)) && (c.start === car.start ? c.i < car.i : come.includes(c) && (mine < 0 || come.indexOf(c) < mine))), stop = goal + car.park - first.reduce((s, c) => s + c.V.l * 2 + 1.5, 0); if (P.joined) want = Math.min(want, Math.max(0, (stop - car.far) * 1.5));
    // A stop sign: stand still just before that edge of the road, for as long as it is on
    car.held = false; for (const { p, leg } of P.signs) if (p.on && leg > car.leg) { let to = 0; for (let k = 0; k < leg; k++) to += size(k); const gap = to - car.far - car.V.l - 0.45; if (gap < -0.3) continue; const v = Math.max(0, gap * 1.5); if (v < want) { want = v; car.held = gap < 1.5; } } car.want = want;
  }

  sub() {
    if (this.ticks++ % SUB === 0) { for (const c of this.cars) this.aim(c); this.around(); }
    this.t += H; const ease = Math.min(1, this.t / 0.8), g = G * ease * H; if (this.level.lift || this.machines.length) this.work(); if (this.parts.length || this.locks.length) this.turn(ease); this.weather();
    const cars = this.cars.map(c => c.nodes);      // gravity eases in, so nothing jolts at the start
    for (const p of this.pieces) if (p.lift && !p.broken) p.nodes[1].vy += p.lift * ease * p.nodes[1].w * H;
    for (const list of [this.nodes, ...cars]) for (const n of list) if (n.w) { n.vy -= g; n.px = n.x; n.py = n.y; n.pz = n.z; n.x += n.vx * H; n.y += n.vy * H; n.z += n.vz * H; }
    this.drift.forEach((d, i) => { const a = this.t * 2 * Math.PI / d.time, s = Math.sin(a) * Math.min(1, this.t / 2), q = 1 - Math.cos(a), o = this.offset[i] = d.by.map((v, k) => v * s + (d.and ? d.and[k] * q : 0)); for (const k of d.nodes) { k.n.x = k.x + o[0]; k.n.y = k.y + o[1]; k.n.z = k.z + o[2]; } for (const e of d.deck || []) { for (const k of e.g) { k.n.vx = (k.x + o[0] - k.n.x) / H; k.n.vy = (k.y + o[1] - k.n.y) / H; k.n.vz = (k.z + o[2] - k.n.z) / H; k.n.x = k.x + o[0]; k.n.y = k.y + o[1]; k.n.z = k.z + o[2]; } e.s.c = e.c.map((v, q) => v + o[q]); e.s.low = e.low + o[1]; } });
    for (const l of this.links) if (l.on && !l.chain) pull(l); for (const c of this.chains) if (c.on) draw(c);
    for (const l of this.locks) if (l.on) hold(l);
    for (const c of this.cars) for (const l of c.links) pull(l);
    for (const c of this.cars) if (c.V.shake && !c.home) { const F = Math.sin(this.t * 17) * c.V.shake * H * Math.min(1, Math.abs(c.speed)); for (const n of c.nodes) n.y += F * H; }
    for (const c of this.cars) if (c.V.stomp && !c.home) { c.walk = (c.walk || 0) + Math.abs(c.speed) * H / 1.15; const q = c.walk % 1, go = Math.min(1, Math.abs(c.speed)), F = (q < 0.16 ? -c.V.stomp : c.V.stomp * 0.16 / 0.84) * go * H * H; if (q < 0.16 && !c.down) { c.down = true; this.events.push({ type: 'stomp', at: { x: c.at[0], y: c.at[1], z: c.at[2] } }); } else if (q >= 0.16) c.down = false; // Its legs keep it upright: without this it waddles itself over on a climb
      const tilt = c.right[1], turn = (tilt - (c.tilt ?? tilt)) / H; c.tilt = tilt; const up = -(30 * tilt + 6 * Math.max(-6, Math.min(6, turn))) * H * H; for (const n of c.nodes) n.y += F + up * Math.sign((n.x - c.at[0]) * c.right[0] + (n.z - c.at[2]) * c.right[2]); }
    for (const [a, b] of this.hitches) tow(a, b); this.hits.length = 0; for (const c of this.cars) for (let i = 0; i < 8; i++) { for (const p of c.under) if (!p.broken) this.roll(c, i, p); }
    for (const c of this.cars) { for (const p of c.beside) if (!p.broken) this.bump(c, p); for (const n of c.nodes) this.wall(n); }
    for (const list of [this.nodes, ...cars]) for (const n of list) if (n.w) { n.vx = (n.x - n.px) / H; n.vy = (n.y - n.py) / H; n.vz = (n.z - n.pz) / H; }
    // In the air over a leap a driver keeps the vehicle from tumbling
    if (this.leapLeg >= 0) for (const c of this.cars) if (c.leg >= c.path.leapLeg && !this.hits.some(h => h.car === c)) { const m = { vx: 0, vy: 0, vz: 0 }; let W = 0; for (const n of c.nodes) { W += 1 / n.w; for (const k in m) m[k] += n[k] / n.w; } for (const n of c.nodes) for (const k in m) n[k] += (m[k] / W - n[k]) * 0.012; }
    for (const h of this.hits) this.grip(h);
    this.collect();
    // Pieces creak rather than ring, and a whole bridge comes to rest soon after a jolt. Once something has broken the bits fall freely, and machines are not held back much while they lift
    for (const c of this.chains) if (c.on && c.now) slow(c, 0.3); for (const l of this.links) if (l.on && !l.chain && !(l.rope && !l.now)) calm(l, l.soft ? 0.25 : l.piece.move ? 0.06 : 0.3);
    for (const c of this.cars) for (const l of c.links) calm(l, 0.1);
    const air = this.first || this.level.lift && this.t < LIFT.go ? 0.9997 : this.machines.length || this.parts.length ? 0.9992 : 0.998; for (const n of this.nodes) if (n.w) { n.vx *= air; n.vy *= air; n.vz *= air; } for (const p of this.pieces) if (p.lift) { const n = p.nodes[1]; n.vx *= 0.997; n.vy *= 0.997; n.vz *= 0.997; }      // air holds a balloon back
    this.crack();
  }
  // A floating gear is picked up by the first vehicle that touches it with any part between its wheels and its roof
  collect() { const G = this.level.loot; if (!G || this.state !== 'run') return; for (let i = 0; i < G.length; i++) if (!this.got.has(i)) { const [x, y, z] = G[i]; for (const c of this.cars) { const [a, b, e] = c.at, v = Math.max(0, y - b - c.V.top, b - y); if ((a - x) ** 2 + v * v + (e - z) ** 2 < REACH * REACH) { this.got.add(i); this.events.push({ type: 'gear', i, at: { x, y, z } }); break; } } } }
  // Winches and pistons follow the timetable of the airship. A spring goes off once when it is pressed, and folds back after
  // Propellers push, and a weight that is still held does not pull yet
  turn(ease) {
    for (const l of this.locks) if (l.key) { if (!l.open && !l.on && dist(l.a, l.b) < 0.25) { l.on = true; l.from = this.t; this.events.push({ type: 'latch' }); } l.c = l.from ? Math.max(0, 1 / 40 * (1 - (this.t - l.from) / 0.5)) : 0; }      // a split that is closed again catches as soon as its halves meet
    for (const p of this.held) p.n.vy += G * ease * H * p.load * p.n.w;
    for (const p of this.gyros) if (p.n.w) { const k = 1 - 7 * H; p.n.vx *= k; p.n.vy *= k; p.n.vz *= k; }
    for (const p of this.props) { p.go += (p.on ? 1 : -1) * H / 0.7; p.go = Math.max(0, Math.min(1, p.go)); if (!p.go || !p.n.w) continue; const n = p.n, [x, y, z] = p.way, v = n.vx * x + n.vy * y + n.vz * z, F = PARTS.prop.push * p.go * Math.max(0, Math.min(1.2, 1 - v / 5)) * H * n.w; n.vx += x * F; n.vy += y * F; n.vz += z * F; }
  }
  work() {
    const t = this.t, k = this.level.lift ? opened(t) : 0;
    for (const p of this.machines) {
      const l = p.links[0]; if (p.broken) continue; if (p.move) { if (p.key && !p.cold) { p.go = Math.max(0, Math.min(1, p.go + (p.on ? H : -H) / (p.steam ? 0.8 : REEL))); } l.L = l.L0 * (1 + p.move * (p.key ? p.go * p.go * (3 - 2 * p.go) : k)); continue; }
      if (!p.fired && t > 1 && -l.f > 14) { p.fired = t; this.events.push({ type: 'boing', at: p.nodes[1] }); } const q = p.fired ? t - p.fired : -1; l.L = l.L0 * (1 + 0.8 * (q < 0 ? 0 : q < 0.12 ? q / 0.12 : q < 0.5 ? 1 : Math.max(0, 1.5 - q))); if (q > 2.5) p.fired = 0;
    }
    if (!this.level.lift) return; const open = t > LIFT.up && t < LIFT.shut; for (const l of this.locks) { if (l.key) continue; if (l.on === open) { l.on = !open; this.events.push({ type: 'latch' }); } l.c = l.on && t > LIFT.shut ? 1 / 40 * (1 - (t - LIFT.shut) / 0.5) : 0; if (l.c < 0) l.c = 0; }
  }
  // Wind, rising air, earthquakes and falling stars
  weather() {
    const L = this.level, t = this.t, blow = (n, F) => { const a = H * n.w * (n.area || 0); if (!a) return; n.vx += F[0] * a; n.vy += F[1] * a; n.vz += F[2] * a; };
    if (L.wind) { const [k, side] = swell(L.wind, t); this.gust = k; if (k) { this.side2 = side; const F = L.wind.by.map(v => v * this.gust * side); for (const n of this.nodes) blow(n, F); for (const c of this.cars) if (!c.home && this.out(c)) for (const n of c.nodes) for (const [k, i] of [['vx', 0], ['vy', 1], ['vz', 2]]) n[k] += F[i] * 0.1 * H * n.w; } }
    for (const z of L.updraft || []) { const up = Math.min(1, t / 1.5) * z.up * breath(z, t), inside = n => Math.hypot(n.x - z.c[0], n.z - z.c[1]) < z.r; for (const n of this.nodes) if (n.w && inside(n)) blow(n, [0, up, 0]); for (const c of this.cars) for (const n of c.nodes) if (inside(n)) n.vy += up * 0.25 * H * n.w; }
    for (const v of L.vents || []) { const q = (t - v.first) % v.every, k = t > v.first && q < v.len ? Math.sin(q / v.len * Math.PI) ** 0.5 : 0; (this.steam ||= {})[v.id] = k; if (!k) continue; const on = n => { const x = n.x - v.at[0], y = n.y - v.at[1], z = n.z - v.at[2], a = x * v.dir[0] + y * v.dir[1] + z * v.dir[2]; return a > -0.5 && a < v.reach && Math.hypot(x - v.dir[0] * a, y - v.dir[1] * a, z - v.dir[2] * a) < v.r + a * 0.15; }, F = v.dir.map(d => d * v.push * k); for (const n of this.nodes) if (n.w && n.area && on(n)) blow(n, F); for (const c of this.cars) for (const n of c.nodes) if (on(n)) for (const [q, i] of [['vx', 0], ['vy', 1], ['vz', 2]]) n[q] += F[i] * 0.14 * H * n.w; }
    if (L.lightning && t > L.lightning.first && this.state === 'run') { const i = Math.floor((t - L.lightning.first) / L.lightning.every); if (i !== this.bolts) { this.bolts = i; this.strike(); } }
    if (L.pirates && this.state === 'run') { const P = L.pirates, i = Math.floor((t - P.first) / P.every); if (t > P.first && i !== this.shots) { this.shots = i; const a = this.raider(), b = P.at[i % P.at.length], d = [0, 1, 2].map(k => b[k] - a[k]), l = Math.hypot(...d), T = l / P.speed, n = node(a[0] + d[0] / l * 1.5, a[1], a[2] + d[2] / l * 1.5, 1 / P.mass); n.vx = d[0] / T; n.vy = d[1] / T + G * T / 2; n.vz = d[2] / T; this.balls.push({ n, iron: true, V: { r: 0.3, mass: P.mass }, nodes: [n], at: b }); this.events.push({ type: 'shot', at: { x: a[0], y: a[1], z: a[2] } }); } }
    if (L.pendulum) this.swing(L.pendulum);
    if (L.quake) { const a = Math.sin(Math.max(0, Math.min(1, (t - L.quake.from) / L.quake.len)) * Math.PI); this.shake = a; if (a > 0) { const F = [Math.sin(t * 13), Math.sin(t * 9 + 1) * 0.5, Math.sin(t * 11 + 2)].map(v => v * a * L.quake.by * H); for (const n of this.nodes) if (n.w) { n.vx += F[0]; n.vy += F[1]; n.vz += F[2]; } } }
    if (L.stars) { const S = L.stars, i = Math.floor((t - S.first) / S.every); if (t > S.first && i !== this.fallen && this.state === 'run') { this.fallen = i; const [x, y, z] = S.at[i % S.at.length], n = node(x, y + 16, z, 1 / S.mass); n.vy = -12; this.balls.push({ n, V: { r: 0.45, mass: S.mass }, nodes: [n], at: [x, y, z] }); this.events.push({ type: 'fling' }); } }
    for (const b of this.balls) { const n = b.n; n.vy -= G * H; n.px = n.x; n.py = n.y; n.pz = n.z; n.x += n.vx * H; n.y += n.vy * H; n.z += n.vz * H; const was = this.hits; this.hits = []; for (const p of this.pieces) if (!p.broken) { if (p.kind === 'panel') this.roll(b, 0, p); else if (!p.lift) { const n0 = this.hits.length; this.knock(b, p); if (b.iron && this.hits.length > n0 && !b.hit) { b.hit = t; this.snap(p, 'hit by a cannonball'); } } } for (const p of this.ground) this.roll(b, 0, p); if (this.hits.length && (!b.hit || b.hit === t)) { b.hit = t - 1e-9; this.events.push({ type: 'hit', at: { x: n.x, y: n.y, z: n.z } }); } this.hits = was; n.vx = (n.x - n.px) / H; n.vy = (n.y - n.py) / H; n.vz = (n.z - n.pz) / H; }
    if (this.balls.length) this.balls = this.balls.filter(b => !(b.hit && t - b.hit > 0.3) && b.n.y > L.fall - 6);
  }
  // A heavy pendulum goes to and fro on its own, and whatever stands in its path breaks
  bob(D = this.level.pendulum, t = this.t) { const a = D.amp * Math.cos(t * 2 * Math.PI / D.time + (D.phase || 0)), s = Math.sin(a) * D.len; return [D.at[0] + D.h[0] * s, D.at[1] - Math.cos(a) * D.len, D.at[2] + D.h[1] * s, a]; }
  swing(D) {
    const b = this.ball = this.bob(D), [x, y, z] = b, R = D.r, near = (n, r) => Math.hypot(n.x - x, n.y - y, n.z - z) < r; if (Math.sign(b[3]) !== this.side) { this.side = Math.sign(b[3]); this.events.push({ type: 'tick' }); }
    for (const c of this.cars) for (const n of c.nodes) if (near(n, R + 0.1)) { const d = Math.hypot(n.x - x, n.y - y, n.z - z) || 1, k = (R + 0.1 - d) / d * 0.2; n.vx += (n.x - x) * k / H * 0.1; n.vz += (n.z - z) * k / H * 0.1; }
    if (this.ticks % 4) return; for (const p of this.pieces) { if (p.broken || p.lift) continue; const n = p.nodes, m = p.kind === 'beam' ? 8 : 4; let hit = false; for (let i = 0; i <= m && !hit; i++) for (const [a, b] of p.kind === 'beam' ? [[n[0], n[1]]] : [[n[0], n[2]], [n[1], n[3]], [n[0], n[3]]]) { const t = i / m; if (near({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t }, R)) { hit = true; break; } } if (hit) this.snap(p, 'hit by the pendulum'); }
  }
  // Lightning goes for the highest joint with metal on it. Where just one piece of metal ends, such as a cable that hangs from a balloon, it does no harm. Anywhere else the metal there gives way
  peakJoint() { const all = new Map(); for (const p of this.pieces) if (p.kind === 'beam' && !p.broken && METAL.has(p.m)) for (const n of p.nodes) (all.get(n) || all.set(n, []).get(n)).push(p); let n = null; for (const k of all.keys()) if (!n || k.y > n.y + 0.01) n = k; return n && { n, on: all.get(n), rod: !n.fixed && all.get(n).length === 1 }; }
  strike() { const q = this.peakJoint(); this.events.push({ type: 'zap', at: q ? { x: q.n.x, y: q.n.y, z: q.n.z } : { x: this.level.sun[0], y: this.level.fall, z: this.level.sun[2] } }); if (q && !q.rod) for (const p of q.on) this.snap(p, 'struck by lightning'); }
  // The pirate ship sails to and fro beside the road
  raider(t = this.t) { const P = this.level.pirates, k = 0.5 - Math.cos(Math.max(0, t) * 2 * Math.PI / P.time) / 2; return [0, 1, 2].map(i => P.from[i] + (P.to[i] - P.from[i]) * k); }
  out(c) { return !this.solid.some(({ c: p, h, la, lw }) => { const x = c.nodes[0].x - p[0], z = c.nodes[0].z - p[2]; return Math.abs(x * h[0] + z * h[1]) < la && Math.abs(z * h[0] - x * h[1]) < lw; }); }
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
    for (const { c, h, la, lw, low } of this.solid) {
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
    // The shock absorber of the wheel: it takes the bounce out, and never pulls the wheel down onto the road
    const c0 = SHOCK * car.V.mass * H, jn = Math.max(-N, -(vx * nx + vy * ny + vz * nz) * c0 / (1 + c0 * W)); n.vx += nx * jn * n.w; n.vy += ny * jn * n.w; n.vz += nz * jn * n.w; for (const [o, k] of on) { o.vx -= nx * jn * k * o.w; o.vy -= ny * jn * k * o.w; o.vz -= nz * jn * k * o.w; }
    const POWER = car.fast ? 9 : 2.2, want = i > 3 ? 0 : car.want, vf = vx * f[0] + vy * f[1] + vz * f[2], vr = vx * r[0] + vy * r[1] + vz * r[2];
    let jf = (want - vf) / W * 0.2, jr = -vr / W * 0.3; jf = Math.max(-(this.leapLeg < 0 ? POWER : car.leg <= car.path.leapLeg + 1 ? 0.9 : 4.5) * car.V.mass * H, Math.min(POWER * car.V.mass * H, jf)); const top = GRIP * N, m = Math.hypot(jf, jr); if (m > top) { jf *= top / m; jr *= top / m; }
    const j = [0, 1, 2].map(k => f[k] * jf + r[k] * jr); n.vx += j[0] * n.w; n.vy += j[1] * n.w; n.vz += j[2] * n.w; for (const [o, k] of on) { o.vx -= j[0] * k * o.w; o.vy -= j[1] * k * o.w; o.vz -= j[2] * k * o.w; }
  }
  // Once a frame: the pieces each vehicle could touch before the next one, so that the rest need no look at all
  around() {
    const box = (list, m) => { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const n of list) { b[0] = Math.min(b[0], n.x - m); b[1] = Math.min(b[1], n.y - m); b[2] = Math.min(b[2], n.z - m); b[3] = Math.max(b[3], n.x + m); b[4] = Math.max(b[4], n.y + m); b[5] = Math.max(b[5], n.z + m); } return b; };
    const all = this.pieces.map(p => box(p.nodes, 0)), land = this.ground.map(p => box(p.nodes, 0));
    for (const c of this.cars) { const q = box(c.nodes, 2.5), meets = b => b[0] < q[3] && b[3] > q[0] && b[1] < q[4] && b[4] > q[1] && b[2] < q[5] && b[5] > q[2], close = this.pieces.filter((p, i) => !p.broken && meets(all[i])); c.under = [...close.filter(p => p.kind === 'panel'), ...this.ground.filter((p, i) => meets(land[i]))]; c.beside = close.filter(p => p.kind === 'beam'); }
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
    if (p.broken) return; p.broken = true; for (const l of p.links) l.on = false; const cut = p.links[0].chain; this.first ||= { id: p.id, kind: p.kind, how, name: MATERIALS[p.m].name }; this.events.push({ type: 'snap', piece: p }); if (MATERIALS[p.m].pipe) this.pipes(); if (cut?.on) { cut.on = false; for (const k of cut.list) this.snap(k, how); }
    const bit = (k, m) => { const n = Object.assign(node(k.x, k.y, k.z, 1 / m), { vx: k.vx, vy: k.vy, vz: k.vz }); this.nodes.push(n); return n; }, M = { ...MATERIALS[p.m], tens: 1e6, comp: 1e6, give: 50 }, tie = (a, b) => { const l = this.link(a, b, M, p); l.c = 1 / 3000; };
    if (p.kind === 'beam') { const [a, b] = p.nodes, mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, vx: (a.vx + b.vx) / 2, vy: (a.vy + b.vy) / 2, vz: (a.vz + b.vz) / 2 }, u = bit(mid, 0.03), v = bit(mid, 0.03); tie(a, u); tie(v, b); p.halves = [[a, u], [v, b]]; return; }
    if (p.hub !== undefined) { const n = p.nodes.map(k => bit(k, 0.1)); for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) tie(n[i], n[j]); p.halves = n; return; }
    const [a, b, c, d] = p.nodes, n = [a, b, bit(c, 0.08), bit(d, 0.08)]; for (const [i, j] of [[0, 2], [1, 3], [2, 3], [0, 3], [1, 2]]) tie(n[i], n[j]); p.halves = n;
  }
  judge() {
    if (this.state !== 'run') return; if (this.level.ship) { this.crash(); if (this.state !== 'run') return; } let all = true;
    if (this.level.lift && !this.locked && this.t > LIFT.go - 0.05) { this.locked = true; if (this.locks.some(l => !l.key && dist(l.a, l.b) > 0.2)) { this.state = 'lost'; this.why = 'The two halves did not meet again, so the road stayed open'; return; } }
    for (const c of this.cars) {
      const the = c.V.name; if (c.far > c.best + 0.3) { c.best = c.far; c.bestT = this.t; } c.home = c.path.joined && c.far - c.V.l > c.goalAt + 0.6 && c.at[1] > c.goalY - 2; if (c.home) continue; all = false;
      if (c.at[1] < this.level.fall) { this.state = 'lost'; this.why = !c.path.joined ? this.level.starts ? the + ' has no road to its own flag' : 'The road does not reach the other side' : this.first ? the + ' fell' : the + ' drove off the side'; return; }
      if (c.held) c.bestT = this.t; const waits = c.tow || c.behind && !c.behind.home; if (waits && !c.tow) c.bestT = Math.max(c.bestT, this.t - 5); if (!waits && this.t > Math.max(c.bestT, this.start + c.wait) + 7) { this.state = 'lost'; this.why = the + (c.nodes[4].y < c.nodes[0].y ? ' tipped over' : c.bumped ? ' is stuck behind a piece' : ' got stuck'); return; }
    }
    if (all) this.state = 'won';
  }
}
// The hinge between two parts of one vehicle
function tow(a, b) {
  const p = [a.nodes[2], a.nodes[3]], q = [b.nodes[0], b.nodes[1]], m = (n, k) => (n[0][k] + n[1][k]) / 2, d = ['x', 'y', 'z'].map(k => m(q, k) - m(p, k)), l = Math.hypot(...d) || 1, W = p[0].w / 2 + q[0].w / 2, lam = (l - HITCH) / (W + 1 / 3000 / H / H) / l; ['x', 'y', 'z'].forEach((k, i) => { for (const n of p) n[k] += d[i] * lam * n.w / 2; for (const n of q) n[k] -= d[i] * lam * n.w / 2; });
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
