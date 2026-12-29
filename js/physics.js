// Bridge physics. Pure logic: no drawing, no DOM, so it also runs under Node.
// Joints are point masses, beams are damped springs, solved as XPBD at 960 Hz.
// The same design always gives the same result.

// ea: stiffness, tens/comp: breaking force in tension/compression, max: longest piece (m)
export const MATERIALS = {
  deck:   { name: 'Log road', note: 'Things cross on this',            cost: 20, max: 2,   mass: 0.25,  ea: 7000,  tens: 120, comp: 120,  color: 0xb98a55, floats: true },
  timber: { name: 'Timber',   note: 'Cheap all-rounder',               cost: 10, max: 2.5, mass: 0.12, ea: 6000,  tens: 95,  comp: 95,  color: 0x96633a, floats: true },
  vine:   { name: 'Vine',     note: 'Only pulls, goes slack if pushed', cost: 6, max: 9,   mass: 0.04, ea: 5000,  tens: 130, comp: 0,   color: 0x5f8f3a, rope: true, floats: true },
  stone:  { name: 'Stone',    note: 'Loves a squeeze, hates a stretch', cost: 16, max: 2.5, mass: 0.5,  ea: 16000, tens: 22,  comp: 480, color: 0x9b978e },
  bronze: { name: 'Bronze',   note: 'Strong, long and pricey',         cost: 28, max: 3.5, mass: 0.22,  ea: 13000, tens: 260, comp: 260, color: 0xc9853c },
};

// base: axle spacing, r: wheel radius, tall: height of the body above the axles,
// hull: solid boxes [back, front, top] measured from the middle of the axles, which must clear the crossbars,
// room: headroom to leave, from the road to the centre of a crossbar
export const VEHICLES = {
  cart:     { name: 'Foot cart',  mass: 3,   base: 1.9, r: 0.42, speed: 3.0, tall: 0.7, room: 2, hull: [[-1.35, 1.35, 0.85], [-0.95, 0.8, 1.85]] },
  mammoth:  { name: 'Mammoth',    mass: 7,  base: 2.0, r: 0.45, speed: 2.2, tall: 1.2, room: 3.5, hull: [[-1.5, 2, 2.95], [-0.3, 0.35, 3.35]] },
  oxcart:   { name: 'Ox cart',    mass: 6,   base: 2.8, r: 0.5,  speed: 2.4, tall: 0.8, room: 2, hull: [[-2.3, 2.5, 1.7]] },
  chariot:  { name: 'Chariot',    mass: 3.5, base: 2.3, r: 0.48, speed: 5.5, tall: 0.6, room: 2, hull: [[-1.7, 2.2, 1.85]] },
  colossus: { name: 'Colossus',   mass: 11,  base: 3.4, r: 0.4,  speed: 1.7, tall: 1.0, room: 3.5, hull: [[-2.3, 3.2, 1.65], [-1.7, 0, 3.35]], axles: 3 },
};

const G = 9.81, SUB = 16, H = 1 / 60 / SUB;
export const FRAME = 1 / 60;

// Ground outline as a list of [x, y]. Piers are rocks standing in the river.
export function groundProfile(level, withPiers = true) {
  const { gap: W, yR = 0, water = -5 } = level, bed = water - 1.8;
  const p = [[-90, 0], [0, 0], [0.2, water - 0.4], [1.4, bed]];
  if (withPiers) for (const q of level.piers || []) {
    p.push([q.x - q.w / 2 - 0.3, bed], [q.x - q.w / 2, q.top], [q.x + q.w / 2, q.top], [q.x + q.w / 2 + 0.3, bed]);
  }
  p.push([W - 1.4, bed], [W - 0.2, water - 0.4], [W, yR], [W + 90, yR]);
  return p;
}
export function groundY(profile, x) {
  for (let i = 1; i < profile.length; i++) {
    const a = profile[i - 1], b = profile[i];
    if (x <= b[0]) return a[1] + (b[1] - a[1]) * Math.max(0, (x - a[0]) / (b[0] - a[0] || 1));
  }
  return profile[profile.length - 1][1];
}

export const beamLength = b => Math.hypot(b.x2 - b.x1, b.y2 - b.y1);
export const designCost = beams => Math.round(beams.reduce((s, b) => s + beamLength(b) * MATERIALS[b.m].cost, 0));
// The same piece running left to right, so that road never ends up drawn upside down
export const upright = b => b.x2 < b.x1 ? { ...b, x1: b.x2, y1: b.y2, x2: b.x1, y2: b.y1 } : b;
export const headroom = level => Math.max(...level.vehicles.map(v => VEHICLES[v].room));
export const BAR = 0.095;              // crossbar radius

// Joints that carry a crossbar from one side of the bridge to the other: all but the road's own and those set in rock.
export function crossbars(level, beams) {
  const joints = new Map(), P = groundProfile(level);
  for (const b of beams) for (const [x, y] of [[b.x1, b.y1], [b.x2, b.y2]]) { const k = key(x, y), j = joints.get(k) || { k, x, y, mats: new Set() }; j.mats.add(b.m); joints.set(k, j); }
  return [...joints.values()].filter(j => !j.mats.has('deck') && !(level.anchors.some(a => a[0] === j.x && a[1] === j.y) && j.y < groundY(P, j.x) + 0.6));
}
// Heights of the road (or bank) at x
export function roadsAt(level, beams, x) {
  const h = x <= 0 ? [0] : x >= level.gap ? [level.yR || 0] : [];
  for (const b of beams) if (b.m === 'deck' && b.x1 !== b.x2) { const t = (x - b.x1) / (b.x2 - b.x1); if (t >= 0 && t <= 1) h.push(b.y1 + (b.y2 - b.y1) * t); }
  return h;
}
// Drives every vehicle's outline along the unloaded road. Gives the crossbars it would hit, and the line they must stay
// above as [x, y] points (y is null where there is no road yet). Slopes tilt the vehicle, so they need extra room.
export function clearance(level, beams) {
  const bars = crossbars(level, beams), bad = new Set(), STEP = 0.1, x0 = -9, n = Math.round((level.gap + 18) / STEP), road = [], line = [];
  for (let i = 0, last = 0; i <= n; i++) {
    const h = roadsAt(level, beams, x0 + i * STEP).filter(y => Math.abs(y - last) < 0.6).sort((a, b) => Math.abs(a - last) - Math.abs(b - last))[0];
    road.push(h ?? null); if (h !== undefined) last = h;
    line.push([x0 + i * STEP, null]);
  }
  for (const type of new Set(level.vehicles)) {
    const V = VEHICLES[type], span = Math.round(V.base / STEP);
    for (let i = 0; i + span <= n; i++) {
      const a = road[i], b = road[i + span]; if (a === null || b === null) continue;
      const d = Math.hypot(span * STEP, b - a), ux = span * STEP / d, uy = (b - a) / d, cx = x0 + (i + span / 2) * STEP, cy = (a + b) / 2;
      for (const [h0, h1, top] of V.hull) {
        for (const j of bars) { const x = (j.x - cx) * ux + (j.y - cy) * uy, y = (j.y - cy) * ux - (j.x - cx) * uy; if (x > h0 - BAR && x < h1 + BAR && y > 0.2 && y < top + BAR + 0.02) bad.add(j); }
        for (let k = Math.max(0, Math.ceil((cx + h0 * ux - top * uy - x0) / STEP)), e = Math.min(n, (cx + h1 * ux - top * uy - x0) / STEP); k <= e; k++) line[k][1] = Math.max(line[k][1] ?? -99, cy + (line[k][0] - cx) * uy / ux + (top + BAR) / ux);
      }
    }
  }
  return { bad: [...bad], line };
}
export const blockers = (level, beams) => clearance(level, beams).bad;
export const key = (x, y) => x + ',' + y;

export class Sim {
  constructor(level, beams) {
    this.level = level; this.design = beams;
    this.t = 0;
    this.state = 'run';            // run | won | lost
    this.reason = '';
    this.events = [];              // {type: 'break'|'splash', x, y, m}; the caller empties it
    this.peak = 0;                 // highest stress seen, 1 = broke
    this.broken = 0;
    this.water = level.water ?? -5;
    this.profile = groundProfile(level);
    this.flagX = level.gap + 5;
    this.nodes = []; this.beams = [];
    const at = new Map();
    const node = (x, y) => {
      const k = key(x, y);
      if (!at.has(k)) { const n = mkNode(x, y); n.key = k; at.set(k, n); this.nodes.push(n); }
      return at.get(k);
    };
    for (const [x, y] of level.anchors) node(x, y).fixed = true;
    for (const b of beams.map(upright)) this.addBeam(b.m, node(b.x1, b.y1), node(b.x2, b.y2), beamLength(b));
    for (const n of this.nodes) n.w = n.fixed ? 0 : 1 / Math.max(n.mass, 0.08);
    this.bars = crossbars(level, beams).map(j => at.get(j.k));
    this.vehicles = [];
    let x = -5;
    level.vehicles.forEach((type, i) => { this.vehicles.push(mkVehicle(type, x, i)); x -= VEHICLES[type].base + (level.spacing ?? 3); });
  }

  addBeam(m, a, b, L) {
    const M = MATERIALS[m], half = M.mass * L / 2;
    a.mass += half; b.mass += half;
    if (M.floats) { a.floats = b.floats = true; }
    const beam = { m, a, b, L, k: M.ea / L, c: 0.12 * Math.sqrt(M.ea / L * M.mass * L) * 2, stress: 0, whole: true };
    this.beams.push(beam);
    return beam;
  }

  // One 60 Hz frame.
  step() {
    for (let i = 0; i < SUB; i++) this.sub();
    this.t += FRAME;
    this.judge();
  }

  sub() {
    const g = G * Math.min(1, this.t / 0.8);    // ease gravity in so nothing jolts at the start
    const move = (n, grav) => {
      n.px = n.x; n.py = n.y;
      if (!n.w) return;
      n.vy -= grav * H;
      if (n.y < this.water) {
        if (!n.wet) { n.wet = true; if (n.vy < -1.5) this.events.push({ type: 'splash', x: n.x, y: this.water, big: n.big }); }
        n.vy += (n.floats ? 14 : 5) * H * Math.min(1, (this.water - n.y) * 2);
        n.vx *= 0.996; n.vy *= 0.994;
      }
      n.x += n.vx * H; n.y += n.vy * H;
    };
    for (const n of this.nodes) move(n, g);
    for (const v of this.vehicles) for (const n of v.nodes) move(n, G);

    for (const b of this.beams) spring(b, MATERIALS[b.m].rope);
    for (const v of this.vehicles) {
      for (const l of v.links) spring(l, false);
      const go = this.t > 1.4 && v.go;
      for (const n of v.nodes) this.collide(n, n.r, v, go);
      for (const n of this.bars) this.bump(v, n);
    }
    for (const n of this.nodes) if (n.w && n.y < groundY(this.profile, n.x) - 0.03) this.unground(n);

    const done = n => { if (n.w) { n.vx = (n.x - n.px) / H * 0.99985; n.vy = (n.y - n.py) / H * 0.99985; } };
    this.nodes.forEach(done);
    for (const v of this.vehicles) v.nodes.forEach(done);

    // Stress and breaking
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      if (!b.whole) { b.stress *= 0.99; continue; }
      const M = MATERIALS[b.m], f = (Math.hypot(b.b.x - b.a.x, b.b.y - b.a.y) - b.L) * b.k;
      const s = f >= 0 ? f / M.tens : M.rope ? 0 : -f / M.comp;
      b.pull = f >= 0;
      b.stress += (s - b.stress) * 0.12;       // a few ms of smoothing
      if (b.stress > this.peak) this.peak = b.stress;
      if (b.stress >= 1) this.snap(b, i);
    }
  }

  snap(b, i) {
    this.beams.splice(i, 1);
    this.broken++; this.peak = 1;
    const mid = () => {
      const n = mkNode((b.a.x + b.b.x) / 2, (b.a.y + b.b.y) / 2);
      n.vx = (b.a.vx + b.b.vx) / 2; n.vy = (b.a.vy + b.b.vy) / 2;
      this.nodes.push(n); return n;
    };
    for (const [p, end] of [[b.a, 0], [b.b, 1]]) {
      const n = mid(), old = p.mass;
      const h = end ? this.addBeam(b.m, n, p, b.L / 2) : this.addBeam(b.m, p, n, b.L / 2);
      p.mass = old;                            // the joint already carried this half
      h.whole = false; h.from = [b, end]; h.stress = 1; h.pull = b.pull;
      n.w = 1 / Math.max(n.mass, 0.08);
    }
    this.events.push({ type: 'break', x: (b.a.x + b.b.x) / 2, y: (b.a.y + b.b.y) / 2, m: b.m });
  }

  collide(n, r, v, go) {
    const P = this.profile;
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i];
      if (n.x + r < a[0] || n.x - r > b[0]) continue;
      contact(n, r, a[0], a[1], b[0], b[1], null, null, v, go);
    }
    for (const b of this.beams) {
      if (b.m !== 'deck') continue;
      const A = b.a, B = b.b;
      if (n.x + r < Math.min(A.x, B.x) || n.x - r > Math.max(A.x, B.x)) continue;
      contact(n, r, A.x, A.y, B.x, B.y, A, B, v, go);
    }
  }

  // Vehicle against a crossbar: both are pushed apart, and anything more than a scrape ends the run
  bump(v, n) {
    const f = v.nodes[0], b = v.nodes[v.axles - 1];
    if (Math.abs(n.x - (f.x + b.x) / 2) > 5) return;
    const d = Math.hypot(f.x - b.x, f.y - b.y), ux = (f.x - b.x) / d, uy = (f.y - b.y) / d, dx = n.x - (f.x + b.x) / 2, dy = n.y - (f.y + b.y) / 2;
    const x = dx * ux + dy * uy, y = dy * ux - dx * uy + v.V.r;       // in the vehicle's own frame, y up from the road
    for (const [x0, x1, top] of v.V.hull) {
      const front = x1 + BAR - x, back = x - x0 + BAR, up = top + BAR - y;
      if (front <= 0 || back <= 0 || up <= 0 || y < 0.25) continue;
      const m = Math.min(front, back, up), [lx, ly] = m === up ? [0, 1] : m === front ? [1, 0] : [-1, 0], nx = lx * ux - ly * uy, ny = lx * uy + ly * ux;
      const wv = 1 / v.V.mass, l = m / (wv + n.w);
      for (const q of v.nodes) { q.x -= nx * l * wv; q.y -= ny * l * wv; }
      n.x += nx * l * n.w; n.y += ny * l * n.w;
      if ((m !== up || m > 0.03) && this.state === 'run' && !v.home) { v.go = false; this.events.push({ type: 'bump', x: n.x, y: n.y, m: 'timber' }); this.lose(v.name + ' hit a crossbar'); }
    }
  }

  unground(n) {
    let best = 1e9, bx = 0, by = 0;
    const P = this.profile;
    for (let i = 1; i < P.length; i++) {
      const [cx, cy] = closest(n.x, n.y, P[i - 1][0], P[i - 1][1], P[i][0], P[i][1]);
      const d = Math.hypot(n.x - cx, n.y - cy);
      if (d < best) { best = d; bx = cx; by = cy; }
    }
    n.x = bx; n.y = by;
    n.px += (n.x - n.px) * 0.5; n.py = n.y;    // friction, no bounce
  }

  judge() {
    if (this.state !== 'run') return;
    let all = true;
    for (const v of this.vehicles) {
      const [front, back] = [v.nodes[0], v.nodes[v.axles - 1]], x = (front.x + back.x) / 2;
      if (front.x > this.flagX) v.home = true;
      if (v.home) { if (x > this.flagX + 26) v.go = false; continue; }
      all = false;
      if (front.y < this.water || back.y < this.water) return this.lose(v.name + ' went for a swim');
      const up = v.nodes[v.axles].y + v.nodes[v.axles + 1].y - front.y - back.y;
      v.flip = up < 0 ? v.flip + 1 : 0;
      if (v.flip > 60) return this.lose(v.name + ' tipped over');
      if (x > v.best + 0.15) { v.best = x; v.bestT = this.t; }
      if (this.t > 2 && this.t - v.bestT > 5) return this.lose(v.name + ' got stuck');
    }
    if (all) this.state = 'won';
  }
  lose(why) { this.state = 'lost'; this.reason = why; }
}

function mkNode(x, y) { return { x, y, px: x, py: y, vx: 0, vy: 0, mass: 0, w: 1, fixed: false }; }

function mkVehicle(type, x, id) {
  const V = VEHICLES[type], axles = V.axles || 2, nodes = [], links = [];
  for (let i = 0; i < axles; i++) nodes.push({ ...mkNode(x - V.base * i / (axles - 1), V.r), r: V.r, wheel: true, big: true });
  for (const f of [0.15, 0.85]) nodes.push({ ...mkNode(x - V.base * f, V.r + V.tall), r: 0.15 });
  for (const n of nodes) { n.mass = V.mass / nodes.length; n.w = 1 / n.mass; }
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
    const a = nodes[i], b = nodes[j];
    links.push({ a, b, L: Math.hypot(a.x - b.x, a.y - b.y), k: V.mass * 1500, c: V.mass * 16 });
  }
  return { type, id, name: V.name, V, nodes, links, axles, go: true, home: false, best: -1e9, bestT: 0, flip: 0, roll: 0 };
}

function spring(s, rope) {
  const { a, b } = s, w = a.w + b.w;
  if (!w) return;
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6, C = d - s.L;
  if (rope && C <= 0) return;
  const nx = dx / d, ny = dy / d, al = 1 / (s.k * H * H), ga = s.c / (s.k * H);
  const dC = nx * (b.x - b.px - a.x + a.px) + ny * (b.y - b.py - a.y + a.py);
  const l = -(C + ga * dC) / ((1 + ga) * w + al);
  a.x -= nx * l * a.w; a.y -= ny * l * a.w;
  b.x += nx * l * b.w; b.y += ny * l * b.w;
}

function closest(x, y, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return [ax + dx * t, ay + dy * t, t];
}

// Round thing n (radius r) against a surface segment, with a driven wheel's grip.
function contact(n, r, ax, ay, bx, by, A, B, v, go) {
  const [cx, cy, t] = closest(n.x, n.y, ax, ay, bx, by);
  const ox = n.x - cx, oy = n.y - cy, d = Math.hypot(ox, oy);
  if (d >= r) return;
  const nx = d > 1e-6 ? ox / d : 0, ny = d > 1e-6 ? oy / d : 1, s = 1 - t;
  const wa = A ? A.w * s * s : 0, wb = B ? B.w * t * t : 0, w = n.w + wa + wb;
  const push = (l, ux, uy) => {
    n.x += ux * l * n.w; n.y += uy * l * n.w;
    if (A) { A.x -= ux * l * s * A.w; A.y -= uy * l * s * A.w; B.x -= ux * l * t * B.w; B.y -= uy * l * t * B.w; }
  };
  const l = (r - d) / w;
  push(l, nx, ny);
  const tx = ny, ty = -nx;
  let slip = (n.x - n.px) * tx + (n.y - n.py) * ty;
  if (A) slip -= ((A.x - A.px) * s + (B.x - B.px) * t) * tx + ((A.y - A.py) * s + (B.y - B.py) * t) * ty;
  if (n.wheel) slip -= (go ? v.V.speed : 0) * H;
  const lim = n.wheel ? Math.min(0.9 * l, v.V.mass * 7 * H * H) : 0.4 * l;
  push(Math.max(-lim, Math.min(lim, -slip / w)), tx, ty);
}
