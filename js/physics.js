// Bridge physics. Pure logic: no drawing, no DOM, so it also runs under Node.
// Joints are point masses, beams are damped springs, solved as XPBD at 960 Hz.
// The same design always gives the same result.

import { machines, KICK, RISE, TRAVEL } from './movers.js';

// tens/comp: breaking force in tension/compression, max: longest piece (m), ea: stiffness against twisting
// give: how much longer or shorter a piece gets, in %, by the time it breaks. As in real life: wood and stone hardly give before they
// snap, metal gives more, and rope and vine stretch. flex: how far a piece visibly curves (1 = fully) with the bridge around it.
// yields: bends out of shape when it is squeezed close to its limit, as metal does, instead of snapping without warning
// push: grows when it is powered, kick: a loaded spring that goes off, soft: gives way and swallows a shock (its stiffness in N/m and its inner friction in s)
export const MATERIALS = {
  deck:   { name: 'Log road', note: 'Things cross on this',            cost: 20, max: 2,   mass: 0.25,  ea: 7000, give: 0.25, flex: 0.35,  tens: 120, comp: 120,  color: 0xb98a55, floats: true, road: true },
  gear:   { name: 'Cog road', note: 'Its teeth hold every wheel, so traffic drives straight up a wall', cost: 60, max: 2, mass: 0.3, ea: 9000, give: 0.25, flex: 0.35, tens: 150, comp: 150, color: 0x7d8694, road: true, grip: 5 },
  boost:  { name: 'Booster', note: 'Shoots traffic forward at high speed. Point it where they should fly', cost: 90, max: 2, mass: 0.3, ea: 9000, give: 0.25, flex: 0.35, tens: 150, comp: 150, color: 0xff8a1f, road: true, boost: 20 },
  timber: { name: 'Timber',   note: 'Cheap all-rounder',               cost: 10, max: 2.5, mass: 0.12, ea: 6000, give: 0.22, flex: 0.1,  tens: 95,  comp: 95,  color: 0x96633a, floats: true },
  vine:   { name: 'Vine',     note: 'Only pulls, goes slack if pushed', cost: 6, max: 9,   mass: 0.04, ea: 5000, give: 0.4, flex: 0,  tens: 130, comp: 0,   color: 0x5f8f3a, rope: true, floats: true },
  stone:  { name: 'Stone',    note: 'Loves a squeeze, hates a stretch', cost: 16, max: 2.5, mass: 0.5,  ea: 16000, give: 0.25, flex: 0, tens: 22,  comp: 480, color: 0x9b978e },
  bronze: { name: 'Bronze',   note: 'Strong, long and pricey',         cost: 28, max: 3.5, mass: 0.22,  ea: 13000, give: 0.32, flex: 0.3, yields: true, tens: 260, comp: 260, color: 0xc9853c },
  iron:   { name: 'Iron',     note: 'Stiff and strong both ways',      cost: 26, max: 3.5, mass: 0.26, ea: 15000, give: 0.34, flex: 0.3, yields: true, tens: 320, comp: 320, color: 0x6f7680 },
  chain:  { name: 'Chain',    note: 'Only pulls, but pulls hard',      cost: 12, max: 10,  mass: 0.08, ea: 12000, give: 0.37, flex: 0, tens: 280, comp: 0,   color: 0x7c828b, rope: true },
  rope:   { name: 'Rope',     note: 'Long and cheap, only pulls',     cost: 8,  max: 12,  mass: 0.05, ea: 9000, give: 0.38, flex: 0,  tens: 210, comp: 0,   color: 0xd2b27a, rope: true, floats: true },
  mast:   { name: 'Mast',     note: 'A very long pole of wood',       cost: 19, max: 5,   mass: 0.17, ea: 11000, give: 0.28, flex: 0.12, tens: 210, comp: 190, color: 0xb07a45, floats: true },
  pole:   { name: 'Pole',     note: 'Strong wood. Carries no current', cost: 24, max: 4,   mass: 0.2,  ea: 12000, give: 0.31, flex: 0.1, tens: 260, comp: 260, color: 0x9a6238, floats: true },
  winch:  { name: 'Winch',    note: 'Reels in to half its length, to lift a road or a platform', cost: 30, max: 8, mass: 0.06, ea: 9000, give: 0.48, flex: 0, tens: 280, comp: 0, color: 0xd8b26a, rope: true },
  spring: { name: 'Spring',   note: 'Put it under a road joint. Goes off when traffic is over it', cost: 34, max: 2.5, mass: 0.12, ea: 9000, give: 0.35, flex: 0, tens: 260, comp: 320, color: 0xe0563a, kick: true },
  piston: { name: 'Piston',   note: 'Pushes out to twice its length to lift a platform', cost: 44, max: 12, mass: 0.2, ea: 14000, give: 0.45, flex: 0, tens: 300, comp: 380, color: 0xe7b43c, push: true },
  damper: { name: 'Shock absorber', note: 'Gives way slowly, to soften hard landings', cost: 26, max: 3, mass: 0.12, ea: 0, give: 1, flex: 0, tens: 260, comp: 300, color: 0x3f8fb5, soft: [420, 0.12] },
  steel:  { name: 'Steel',    note: 'Longer and stronger than iron',   cost: 32, max: 4,   mass: 0.24, ea: 18000, give: 0.43, flex: 0.3, yields: true, tens: 430, comp: 430, color: 0x8f3f35 },
  cable:  { name: 'Cable',    note: 'Very long, only pulls',           cost: 14, max: 14,  mass: 0.05, ea: 17000, give: 0.45, flex: 0, tens: 420, comp: 0,   color: 0xd9dde2, rope: true },
  carbon: { name: 'Carbon',   note: 'Feather-light, strong both ways', cost: 36, max: 5,   mass: 0.07, ea: 15000, give: 0.4, flex: 0.06, tens: 340, comp: 340, color: 0x3b4252 },
  alloy:  { name: 'Star alloy', note: 'The strongest beam ever made', cost: 46, max: 5.5, mass: 0.1,  ea: 17000, give: 0.5, flex: 0.3, yields: true, tens: 440, comp: 440, color: 0x5b63b8 },
  tether: { name: 'Light tether', note: 'A rope of light. Only pulls', cost: 14, max: 16,  mass: 0.01, ea: 9000, give: 0.7, flex: 0,  tens: 330, comp: 0,   color: 0xffd6f4, rope: true },
};

// Everything that traffic can drive on
export const isRoad = m => !!MATERIALS[m]?.road;
// Roads get sturdier with the ages: this multiplies the breaking force of every road
export const ROAD = { iron: 1.15, medieval: 1.6, sail: 1.65, steam: 1.7, electric: 1.9, modern: 2.1, space: 2.2, future: 2.4, void: 4 };

// base: axle spacing, r: wheel radius, tall: height of the body above the axles,
// hull: solid boxes [back, front, top] measured from the middle of the axles, which must clear the crossbars,
// room: headroom to leave, from the road to the centre of a crossbar
// bodies: a team and what it pulls are separate bodies, front one first, each with its part of the mass, its feet (x, or [x, radius]) and its hull.
// They turn about a shared point (hinge: [x, y]), or are joined by a loose pole (pole: [end on the front one, end on the back one]).
// All positions are measured from the ground in the middle of the vehicle when it stands on a flat road
export const VEHICLES = {
  cart:     { name: 'Foot cart',  mass: 3,   base: 1.9, r: 0.42, speed: 3.0, tall: 0.7, room: 2, hull: [[-1.35, 1.35, 0.85], [-0.95, 0.8, 1.85]] },
  mammoth:  { name: 'Mammoth',    mass: 7,  base: 2.0, r: 0.45, speed: 2.2, tall: 1.2, room: 3.5, hull: [[-1.5, 2, 2.95], [-0.3, 0.35, 3.35]] },
  oxcart:   { name: 'Ox cart',    mass: 6,   base: 2.8, r: 0.5,  speed: 2.4, tall: 0.8, room: 2, axles: 3,
    hinge: [1.6, 1.3], bodies: [{ part: 0.5, feet: [1.7, 0.7], hull: [[0.35, 2.5, 1.7]] }, { part: 0.5, feet: [-1.4], hull: [[-2.3, 0.35, 1.7]] }] },
  chariot:  { name: 'Chariot',    mass: 3.5, base: 2.3, r: 0.48, speed: 5.5, tall: 0.6, room: 2, axles: 3,
    hinge: [1.3, 1.2], bodies: [{ part: 0.5, feet: [1.45, 0.55], hull: [[0.1, 2.2, 1.85]] }, { part: 0.5, feet: [-1.15], hull: [[-1.7, 0.1, 1.85]] }] },
  colossus: { name: 'Colossus',   mass: 11,  base: 3.4, r: 0.4,  speed: 1.7, tall: 1.0, room: 3.5, axles: 5,
    pole: [[2.5, 1.3], [0.7, 0.9]], bodies: [{ part: 0.42, feet: [2.4, 1.4], hull: [[1, 3.2, 1.65]] }, { part: 0.58, feet: [0.4, -0.6, -1.7], hull: [[-2.3, 1, 1.65], [-1.7, 0, 3.35]] }] },
  ram:      { name: 'Siege ram',   mass: 8,   base: 3.2, r: 0.45, speed: 2.0, tall: 1.0, room: 2.5, hull: [[-2.4, 2.7, 2.3]] },
  knight:   { name: 'Knight',      mass: 3,   base: 1.3, r: 0.4,  speed: 3.6, tall: 0.8, room: 2.5, hull: [[-1.1, 1.5, 1.9], [-0.5, 0.4, 2.35]] },
  coach:    { name: 'Royal coach', mass: 6,   base: 3.2, r: 0.5,  speed: 2.8, tall: 0.9, room: 2.5, axles: 4,
    pole: [[1.6, 1.1], [-0.6, 0.8]], bodies: [{ part: 0.5, feet: [1.9, 1], hull: [[0.2, 2.9, 1.85]] }, { part: 0.5, feet: [[-0.8, 0.4], -2.2], hull: [[-2.6, 0.2, 1.85], [-2.5, -0.6, 2.35]] }] },
  cannon:   { name: 'Cannon',      mass: 7,   base: 2.6, r: 0.5,  speed: 2.4, tall: 0.7, room: 2.5, axles: 3,
    hinge: [1.3, 1.1], bodies: [{ part: 0.5, feet: [1.7, 0.7], hull: [[0.2, 2.3, 1.95]] }, { part: 0.5, feet: [-1.3], hull: [[-2.2, 0.2, 1.95]] }] },
  treasure: { name: 'Treasure wagon', mass: 6, base: 3.2, r: 0.5, speed: 2.8, tall: 0.9, room: 2.5, axles: 4,
    pole: [[1.6, 1.1], [-0.65, 0.82]], bodies: [{ part: 0.5, feet: [1.9, 1], hull: [[0.1, 2.9, 2.3]] }, { part: 0.5, feet: [[-0.9, 0.45], [-2.2, 0.45]], hull: [[-2.5, 0.1, 2.3]] }] },
  tram:     { name: 'Tram',        mass: 9,   base: 3.4, r: 0.36, speed: 3.2, tall: 1.0, room: 3, hull: [[-2.4, 2.4, 2.3], [-0.5, 0.5, 2.85]] },
  flivver:  { name: 'Motor car',   mass: 3,   base: 1.8, r: 0.42, speed: 4.2, tall: 0.7, room: 2, hull: [[-1.3, 1.3, 1.7]] },
  van:      { name: 'Milk van',    mass: 5,   base: 2.2, r: 0.42, speed: 3.6, tall: 0.8, room: 2.5, hull: [[-1.7, 1.6, 2.1]] },
  loco:     { name: 'Engine',      mass: 8,   base: 2.6, r: 0.45, speed: 3.0, tall: 1.0, axles: 3, room: 2.5, hull: [[-1.8, 1.9, 2.35]], pound: [6, 2.4] },
  wagon:    { name: 'Wagon',       mass: 5,   base: 1.9, r: 0.38, speed: 3.0, tall: 0.8, room: 2,   hull: [[-1.4, 1.4, 1.8]] },
  car:      { name: 'Car',         mass: 2.5, base: 1.7, r: 0.33, speed: 4.6, tall: 0.6, room: 1.5, hull: [[-1.25, 1.25, 1.35]] },
  bus:      { name: 'Bus',         mass: 7,   base: 3.0, r: 0.4,  speed: 3.6, tall: 1.0, room: 2.5, hull: [[-2.3, 2.2, 2.3]] },
  truck:    { name: 'Truck',       mass: 10,  base: 3.6, r: 0.42, speed: 3.0, tall: 1.0, room: 2.5, axles: 3,
    hinge: [0.2, 0.9], bodies: [{ part: 0.65, feet: [1.8, 0.2], hull: [[1.15, 2.6, 2.35]] }, { part: 0.35, feet: [-1.8], hull: [[-2.6, 1.15, 2.35]] }] },
  rover:    { name: 'Rover',       mass: 4,   base: 2.3, r: 0.42, speed: 2.8, tall: 0.7, axles: 3, room: 2,   hull: [[-1.6, 1.6, 1.85]], magnet: true },
  hauler:   { name: 'Rocket hauler', mass: 8, solid: 9, base: 4.2, r: 0.42, speed: 2.2, tall: 0.9, room: 2.5, magnet: true, axles: 4,
    hinge: [0.7, 1], bodies: [{ part: 0.5, feet: [2.1, 0.7], hull: [[1.6, 3, 2.35]] }, { part: 0.5, feet: [-0.7, -2.1], hull: [[-2.8, 1.6, 2.35]] }] },
  pod:      { name: 'Hover pod',   mass: 3,   base: 1.8, r: 0.4,  speed: 4.4, tall: 0.7, room: 2, hull: [[-1.4, 1.4, 1.6]] },
  glider:   { name: 'Hover train', mass: 8,   base: 3.2, r: 0.36, speed: 4,   tall: 0.9, room: 2.6, hull: [[-2.2, 2.2, 2]] },
  robot:    { name: 'Giant robot', mass: 15,  base: 2.4, r: 0.4,  speed: 3,   tall: 2.2, room: 5, hull: [[-1.1, 1.1, 4.4]] },
};

// Ages where hinges turn. Elsewhere, and on levels with stiff: true (tight jumps that a hinged team does not clear yet), every hinge is locked
export const HINGED = ['bronze', 'iron', 'medieval', 'sail', 'steam', 'electric', 'modern', 'space', 'future', 'void'], hinged = level => HINGED.includes(level.age) && !level.stiff;
const LOCKED = Object.fromEntries(Object.entries(VEHICLES).filter(([, V]) => V.bodies).map(([k, V]) => [k, { ...V, mass: V.solid || V.mass, bodies: null, hinge: null, pole: null, axles: { colossus: 3, truck: 3, hauler: 4 }[k] || 2, hull: V.bodies.flatMap(b => b.hull) }]));
export const vehicleOf = (level, type) => !hinged(level) && LOCKED[type] || VEHICLES[type];
// The bodies of a vehicle, also for those that are all one piece. grip: two points that say where a body is, foot or hinge
for (const V of [...Object.values(VEHICLES), ...Object.values(LOCKED)]) {
  const n = V.axles ||= 2, hb = V.base / 2; V.tyre = V.mass * (V.bodies ? Math.min(1, (V.base > 3.3 ? n > 4 ? 3 : n : 2) / n) : 1);
  V.bodies ||= [{ part: 1, feet: Array.from({ length: n }, (_, i) => hb - V.base * i / (n - 1)), hull: V.hull }]; V.hull ||= V.bodies.flatMap(b => b.hull);
  V.bodies.forEach((b, i) => {
    b.feet = b.feet.map(f => (Array.isArray(f) ? f : [f, V.r])); const front = b.feet[0], back = b.feet.at(-1), len = front[0] - back[0], end = V.pole?.[i];
    b.tops = V.bodies.length < 2 || len > 1.2 ? [0.15, 0.85].map(f => [front[0] - len * f, V.r + V.tall]) : [[(front[0] + back[0]) / 2, V.r + V.tall]];
    if (end) b.tops.push(end);
    b.grip = [len ? front : V.hinge, back];
  });
  V.nose = V.bodies[0].feet[0][0] - hb; V.tail = -hb - V.bodies.at(-1).feet.at(-1)[0];       // how far the feet stick out past base
}
// Where a body is when its grips p and q are at P and Q: [x, y, angle] of the vehicle's own origin
export function pose([p, q], [px, py], [qx, qy]) {
  const a = Math.atan2(py - qy, px - qx) - Math.atan2(p[1] - q[1], p[0] - q[0]), c = Math.cos(a), s = Math.sin(a), mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
  return [(px + qx) / 2 - mx * c + my * s, (py + qy) / 2 - mx * s - my * c, a];
}
export const spot = ([x, y, a], [u, v]) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)];
// The same for every body of a moving vehicle, front one first, and then for its pole
export const poses = v => v.grips.map(([p, q, P, Q]) => pose([p, q], [P.x - P.ox, P.y - P.oy], [Q.x - Q.ox, Q.y - Q.oy]));

// Timetable for levels with a ship (seconds): winches pull, the ship passes, winches let out, the road locks, traffic goes
const DRAG = 10;                 // how much a hinge resists turning, so a team in the air does not tumble
export const SWING = 0.65;        // how far a hinge between two bodies can turn either way (radians)
export const LIFT = { up: 1.4, open: 4.9, ship: [5.9, 7.5], down: 7.9, shut: 11.7, go: 12.9, pull: 0.5 };

// The passing ship. Its middle is this far in front of the bridge (z) at time t
export const shipZ = t => (t - (LIFT.ship[0] + LIFT.ship[1]) / 2) * 5.2;
// Size of the ship on a drawbridge level: where it sails, mast height, half the width of its yard, and scale (tall ships are bigger all round)
export function shipSize({ lift: { zone: [x0, , x1, y1] }, water = -5 }) {
  const mast = y1 - water - 0.35; return { x: (x0 + x1) / 2, mast, yard: Math.min(1.5, (x1 - x0) / 2 - 0.35), f: shipScale(mast) };
}
export const shipScale = mast => Math.max(1, Math.min(1.45, mast / 5));
// What a bridge can actually hit: the ship as boxes [x1, x2, y1, y2, z1, z2], in metres. They follow shipParts() in models.js, so change both together
export function shipBoxes(level) {
  const { x, mast, yard, f } = shipSize(level), m = mast / f, w = yard / f, F = Math.min(m, 3.1), box = (h, y1, y2, z1, z2) => [-h, h, y1, y2, z1, z2];
  const parts = {
    steam: () => [box(0.78, -0.2, 0.7, -2.2, 2.2), box(0.93, -0.1, 1.17, -0.62, 0.62), box(0.63, 0.7, 1.39, -1.2, 1.2), box(0.32, 1.3, F, -0.68, -0.02), box(0.09, 0.6, m, 1.16, 1.34), box(w * 0.7, m - 0.65, m - 0.55, 1.2, 1.3), [0.03, 0.53, m - 0.26, m - 0.02, 1.2, 1.3]],
    sail: () => [box(0.8, -0.2, 0.81, -2.2, 2.2), box(0.65, 0.7, 1.53, -2.12, -1.18), box(0.09, 0.6, 1.4, 2, 2.9), ...[[-0.35, m, w], [1.1, m * 0.82, w * 0.85]].flatMap(([z, h, y]) => [box(0.09, 0.5, h, z - 0.09, z + 0.09), box(y, Math.max(1.75, h * 0.42), h - 0.26, z - 0.05, z + 0.24)]), [0.03, 0.53, m - 0.24, m, -0.37, -0.33]],
    modern: () => [box(0.8, -0.2, 0.72, -2.25, 2.25), box(0.53, 0.72, 1.64, 0.26, 1.56), box(0.63, 0.72, 1.9, -1.51, -0.69), box(0.1, 1.8, m + 0.1, -1.2, -1), box(Math.min(1.3, w * 1.3) / 2, m - 0.5, m - 0.4, -1.16, -1.04)],
    space: () => [box(0.84, 0, 0.71, -2.1, 2.1), box(0.44, 0.7, 1.56, -0.65, 1.31), box(0.5, 0.7, 1.4, -1.7, -0.6), box(0.1, 0.8, m, -0.75, -0.55), box(Math.min(0.6, w * 0.5) + 0.05, m - 0.75, m - 0.65, -1.3, 0)],
  }[level.age] || (() => [box(0.8, -0.2, 0.81, -2.2, 2.2), box(0.16, 0.6, 1.67, -2.6, 2.6), box(0.09, 0.5, m, -0.09, 0.09), box(w, m - 0.92, m - 0.54, -0.17, 0.17), [0.03, 0.53, m - 0.23, m - 0.01, -0.05, 0.05]]);
  return parts().map(([x1, x2, y1, y2, z1, z2]) => [x + x1 * f, x + x2 * f, (level.water ?? -5) + y1 * f, (level.water ?? -5) + y2 * f, z1 * f, z2 * f]);
}

const G = 9.81, SUB = 16, H = 1 / 60 / SUB;
// How fast movement dies out. LAG: seconds a piece takes to give under a load (its inner friction), AIR: drag on every joint (1/s)
const LAG = 0.03, AIR = 0.8;
// Stress is steadied over about 0.1 s. Stiff pieces pass on every little knock, which should not count as a load
const STEADY = 0.0085;
// Twisting, where the bridge's two sides move up and down against each other. TWIST: stiffness against it, OPEN: how much of it a joint without a crossbar passes on, TILT: how far (m) a road may tilt before traffic slides off
const TWIST = 0.5, OPEN = 0.12, TILT = 0.4;
// How strongly a piece on one side is tied to the twist. One on each side together do about as much as a normal piece, and one alone does more for its price, on its own side
const ARM = 0.65;
// How hard a boulder that hits off centre twists the bridge
const KNOCK = 2.5;
export const FRAME = 1 / 60, TICK = H;

// ----- floods -----
// A wall of water comes down the river and reaches the bridge (z = 0) at level.flood.t. z is negative upstream, and TORRENT is its speed in m/s
export const TORRENT = 14, CREST = 0.24, CALM = 7;
// Seconds since the front passed this spot, negative before it does. The front is ragged: at some x it comes a little later
export function surgeAge({ flood, gap: W }, x, z, t) {
  x = Math.max(0, Math.min(W, x)); const wide = W / Math.max(1, Math.round(W / 16));
  return t - flood.t - z / TORRENT - 0.1 * (1 + Math.cos(x / wide * 2 * Math.PI)) - 0.03 * (1 + Math.sin(x * 1.7));
}
// How far the water stands above the river then: a steep front, a dip behind it, and then high water. Never above the blue line
export function surge({ flood }, age) {
  if (age <= 0) return 0; if (age > CALM) return flood.rise;
  const a = Math.min(1, age / CREST), b = Math.max(0, age - CREST);
  return flood.rise * a * a * (3 - 2 * a) * (1 - 0.12 * Math.exp(-0.9 * b) * (1 - Math.cos(4 * b)));
}

// The first part of an outline that ends at x or beyond it, found by halving: an outline on a huge map has a lot of corners
function within(profile, x) { let a = 1, b = profile.length - 1; while (a < b) { const m = a + b >> 1; if (profile[m][0] >= x) b = m; else a = m + 1; } return a; }
// Ground outline as a list of [x, y]. Piers are rocks standing in the river.
export function groundProfile(level, withPiers = true) {
  const { gap: W, yR = 0, water = -5 } = level, bed = water - 1.8;
  const far = Math.max(90, 40 + (level.vehicles || []).length * 8);        // room for everyone to queue up
  // cliffs: { l, r } gives the banks other sides than plain walls, and edge does that for an island: [how far out, height] from the top down
  const C = level.cliffs, p = [[-far, 0], [0, 0], ...(C ? C.l : [[0.2, water - 0.4], [1.4, bed]])];
  if (withPiers) for (const q of level.piers || []) {
    if (q.edge) { const a = q.x - q.w / 2, b = q.x + q.w / 2; p.push(...q.edge.l.map(([o, y]) => [a - o, y]).reverse(), [a, q.top], [b, q.top], ...q.edge.r.map(([o, y]) => [b + o, y])); continue; }
    p.push([q.x - q.w / 2 - 0.3, bed], [q.x - q.w / 2, q.top], [q.x + q.w / 2, q.top], [q.x + q.w / 2 + 0.3, bed]);
  }
  p.push(...(C ? C.r.map(([o, y]) => [W - o, y]).reverse() : [[W - 1.4, bed], [W - 0.2, water - 0.4]]), [W, yR], [W + far, yR]);
  // land: [{ p: [[x, y], ...] }], outlines of any shape, clockwise: floating, with overhangs, whatever. Kept as edges, filed by where they are
  if (withPiers && level.land) {
    p.land = level.land.map(({ p: q }) => ({ q, a: Math.min(...q.map(v => v[0])), b: Math.max(...q.map(v => v[0])) })); p.edges = new Map();
    for (const { q } of p.land) q.forEach((v, i) => { const u = q[(i + 1) % q.length]; for (let k = Math.floor((Math.min(u[0], v[0]) - 1) / 4), e = Math.floor((Math.max(u[0], v[0]) + 1) / 4); k <= e; k++) p.edges.has(k) ? p.edges.get(k).push([v, u]) : p.edges.set(k, [[v, u]]); });
  }
  return p;
}
// The ground at x. Where land hangs over, y tells which ground is meant: what is under an overhang does not count from below it. Without y it is the highest
export function groundY(profile, x, y = Infinity) {
  if (!profile.land) return baseY(profile, x);
  let top = baseY(profile, x);
  for (const { q, a, b } of profile.land) if (x >= a && x <= b) for (const [lo, hi] of slices(q, x)) if (lo < y - 1e-6 && hi > top) top = hi;
  return top;
}
// From where to where an outline is solid along the upright line at x
export function slices(q, x) {
  const ys = []; for (let i = 0, n = q.length; i < n; i++) { const [ax, ay] = q[i], [bx, by] = q[(i + 1) % n]; if (ax <= x !== bx <= x) ys.push(ay + (by - ay) * (x - ax) / (bx - ax)); }
  ys.sort((a, b) => a - b); const out = []; for (let i = 1; i < ys.length; i += 2) out.push([ys[i - 1], ys[i]]); return out;
}
function baseY(profile, x) {
  let first = 1; if (profile.length > 60) first = within(profile, x);
  for (let i = first; i < profile.length; i++) {
    const a = profile[i - 1], b = profile[i];
    if (x <= b[0]) return a[1] + (b[1] - a[1]) * Math.max(0, (x - a[0]) / (b[0] - a[0] || 1));
  }
  return profile[profile.length - 1][1];
}

// The longest piece allowed: a level can give a material more, with reach: { winch: 20 }
export const longest = (level, m) => level.reach?.[m] ?? MATERIALS[m].max;
export const beamLength = b => Math.hypot(b.x2 - b.x1, b.y2 - b.y1);
// A piece is on both sides of the bridge, or with side: 1 only on the near one (the foreground) and with side: -1 only on the far one (the background).
// One side is half of everything: price, weight, stiffness and strength
export const part = b => b.side ? 0.5 : 1;
// Would two pieces along the same line be in each other's way?
export const overlaps = (a, b) => !a.side || !b.side || a.side === b.side;
export const designCost = beams => Math.round(beams.reduce((s, b) => s + beamLength(b) * MATERIALS[b.m].cost * part(b), 0));
// The same piece running left to right, so that road never ends up drawn upside down
export const upright = b => b.x2 < b.x1 ? { ...b, x1: b.x2, y1: b.y2, x2: b.x1, y2: b.y1 } : b;
export const headroom = level => Math.max(...level.vehicles.map(v => VEHICLES[v].room));
export const BAR = 0.095;              // crossbar radius

// Pieces that meet at a joint without its crossbar break at this part of their normal load
export const BARE = 0.5;
export const isBare = (bare, x, y) => bare.some(b => b[0] === x && b[1] === y);

// Joints that carry a crossbar from one side of the bridge to the other: all but the road's own, those set in rock, those that are
// only on one side, and those in bare, a list of joints [x, y] whose crossbar was taken off.
export const crossbars = (level, beams, bare = []) => openJoints(level, beams).filter(j => !j.side && !isBare(bare, j.x, j.y));
// Every joint that nothing but its pieces holds in place. side is 1 or -1 if all of those are on that side, otherwise 0
export function openJoints(level, beams) {
  const joints = new Map(), P = groundProfile(level);
  for (const b of beams) for (const [x, y] of [[b.x1, b.y1], [b.x2, b.y2]]) { const k = key(x, y), j = joints.get(k) || { k, x, y, mats: new Set(), side: b.side || 0 }; j.mats.add(b.m); if (j.side !== (b.side || 0)) j.side = 0; joints.set(k, j); }
  return [...joints.values()].filter(j => ![...j.mats].some(isRoad) && !(level.anchors.some(a => a[0] === j.x && a[1] === j.y) && j.y < groundY(P, j.x, j.y) + 0.6));
}
// Heights of the rock at x, only where it can be driven on. The rock never changes, so each answer is kept: this is asked for thousands of points whenever a piece is placed
const RISES = new WeakMap();
function landAt(level, x) {
  let seen = RISES.get(level.land); if (!seen) RISES.set(level.land, seen = new Map());
  let h = seen.get(x); if (h) return h; h = []; seen.set(x, h);
  for (const { p } of level.land) { const near = slices(p, x + 0.06).map(s => s[1]); for (const [, y] of slices(p, x)) if (near.some(v => Math.abs(v - y) < 0.06)) h.push(y); }
  return h;
}
// Heights of the road (or bank) at x
export function roadsAt(level, beams, x) {
  const h = x <= 0 ? [0] : x >= level.gap ? [level.yR || 0] : [];
  for (const p of level.piers || []) if (p.land && x >= p.x - p.w / 2 && x <= p.x + p.w / 2) h.push(p.top);      // islands that traffic drives over
  if (level.land) h.push(...landAt(level, x));
  for (const b of beams) if (isRoad(b.m) && b.x1 !== b.x2) { const t = (x - b.x1) / (b.x2 - b.x1); if (t >= 0 && t <= 1) h.push(b.y1 + (b.y2 - b.y1) * t); }
  return h;
}
// Drives every vehicle's outline along the unloaded road. Gives the crossbars it would hit, and the line they must stay
// above as [x, y] points (y is null where there is no road yet). Slopes tilt the vehicle, so they need extra room.
export function clearance(level, beams, bare) {
  const allBars = crossbars(level, beams, bare), bad = new Set(), STEP = 0.1, all = [], gates = level.portals || [], OUT = 4;
  // The way from bank to bank, or on a level with portals one stretch for each part between two of them: [from x, to x, height it starts at]
  const ways = [-9, ...gates.map(p => p.to[0])].map((x, i) => [x, i < gates.length ? gates[i].from[0] : level.gap + 9, i ? gates[i - 1].to[1] : 0]);
  const moving = machines(level, beams).lifts;
  // Bars and road by where they are, so that a huge bridge does not take long
  const shelf = new Map(), planks = new Map(), file = (m, i, v) => m.has(i) ? m.get(i).push(v) : m.set(i, [v]), none = [];
  for (const j of allBars) for (let i = Math.floor(j.x / 8) - 1, e = i + 2; i <= e; i++) file(shelf, i, j);
  for (const b of beams) if (isRoad(b.m)) for (let i = Math.floor(Math.min(b.x1, b.x2) / 4 - 0.01), e = Math.floor(Math.max(b.x1, b.x2) / 4 + 0.01); i <= e; i++) file(planks, i, b);
  // Nothing may stick into the shaft that a platform and what stands on it travel through
  for (const l of moving) { const tall = Math.max(...level.vehicles.flatMap(t => vehicleOf(level, t).hull.map(h => h[2]))), lo = Math.min(l.y0, l.y0 + l.move[1]) + 0.2, hi = Math.max(l.y1, l.y1 + l.move[1]) + tall + BAR; for (const j of allBars) if (!l.joints.has(j.k) && j.x > l.x0 - BAR && j.x < l.x1 + BAR && j.y > lo && j.y < hi) bad.add(j); }
  const leaps = level.convoy && level.leap || [];
  for (const [W, [from, to, y0]] of ways.entries()) {
    const cut = [W > 0, W < gates.length], x0 = from - (cut[0] ? OUT : 0), n = Math.round((to + (cut[1] ? OUT : 0) - x0) / STEP), road = [], line = [], inside = x => (!cut[0] || x >= from - 0.05) && (!cut[1] || x <= to + 0.05);
    for (let i = 0, last = y0; i <= n; i++) {
      const x = x0 + i * STEP; for (const l of moving) if (x > l.x1 && x - STEP <= l.x1 && Math.abs(last - l.y1) < 0.6) last += l.move[1];      // the road goes on where the platform stops
      for (const [, h0, u, h1] of leaps) if (x > u && x - STEP <= u && Math.abs(last - h0) < 2.5) last = h1;       // or where the jump ends
      const beyond = cut[0] && x < from || cut[1] && x > to, h = beyond ? last : roadsAt(level, planks.get(Math.floor(x / 4)) || none, Math.round(x * 1e6) / 1e6).filter(y => Math.abs(y - last) < 0.6).sort((a, b) => Math.abs(a - last) - Math.abs(b - last))[0];
      road.push(h ?? null); if (h !== undefined) last = h;
      line.push([x, null]);
    }
    for (const type of new Set(level.vehicles)) {
      const V = vehicleOf(level, type), hb = V.base / 2, at = f => Math.round((f[0] + hb) / STEP);
      for (let i = 0; i <= n; i++) {
        const stand = f => { const h = road[i + at(f)]; return h === null || h === undefined ? null : [x0 + (i + at(f)) * STEP, h]; }; let last = null;
        for (const B of V.bodies) {
          const [p, q] = B.grip, hung = p === V.hinge, P = hung ? last && spot(last, p) : stand(p), Q = stand(q); if (!P || !Q) { last = null; continue; }
          const [cx, cy, a] = last = pose([hung ? p : [p[0], 0], [q[0], 0]], P, Q), ux = Math.cos(a), uy = Math.sin(a), bars = shelf.get(Math.floor(cx / 8)) || none;
          for (const [h0, h1, top] of B.hull) {
            for (const j of bars) { if (!inside(j.x)) continue; const x = (j.x - cx) * ux + (j.y - cy) * uy, y = (j.y - cy) * ux - (j.x - cx) * uy; if (x > h0 - BAR && x < h1 + BAR && y > 0.2 && y < top + BAR + 0.02) bad.add(j); }
            for (let k = Math.max(0, Math.ceil((cx + h0 * ux - top * uy - x0) / STEP)), e = Math.min(n, (cx + h1 * ux - top * uy - x0) / STEP); k <= e; k++) line[k][1] = Math.max(line[k][1] ?? -99, cy + (line[k][0] - cx) * uy / ux + (top + BAR) / ux);
          }
        }
      }
    }
    if (W) all.push(...Array(5).fill([from, null])); all.push(...(gates.length ? line.filter(p => inside(p[0])) : line));
  }
  return { bad: [...bad], line: all };
}
export const blockers = (level, beams, bare) => clearance(level, beams, bare).bad;
export const key = (x, y) => x + ',' + y;
// On a map that goes through several ages, zones lists where each begins: [[x, age], ...]
export const ageAt = (level, x) => level.zones ? level.zones.findLast(z => x >= z[0])?.[1] || level.zones[0][1] : level.age;
// Your pieces together with what already stood there
// When a level's river has changed (level.changed, a time), a bridge saved before that no longer fits: some of it hangs on nothing
export function outdated(level, beams, when = 0) {
  if (!(when < level.changed)) return false; const on = new Set(level.anchors.map(a => key(...a))), left = new Set(beams), ends = b => [key(b.x1, b.y1), key(b.x2, b.y2)];
  for (let more = true; more;) { more = false; for (const b of left) if (ends(b).some(k => on.has(k))) { for (const k of ends(b)) on.add(k); left.delete(b); more = true; } }
  return left.size > 0;
}
export const whole = (level, beams) => (level.old ? [...level.old.map(b => ({ ...b, old: true })), ...beams] : beams);

// ----- electricity -----
// Floating anchors a player may add on each map of the Void. While building there, level is a copy whose anchors include them, and level.pins lists them
export const PINS = 5;
// level.live: anchors that carry current. level.wires: live lines [x1, y1, x2, y2] through the air. Metal that touches either is live too, and so is
// every metal piece joined to it. Where live metal reaches an ordinary anchor there is a short circuit. Wood, rope and road carry nothing.
export const CONDUCTS = { bronze: 1, iron: 1, chain: 1, winch: 1, spring: 1, piston: 1, damper: 1, steel: 1, cable: 1, carbon: 1, alloy: 1 }, POWER = 1.6;
const crosses = ([a, b, c, d], [e, f, g, h]) => { const s = (p, q, r, t, u, v) => Math.sign(Math.round(((r - p) * (v - q) - (t - q) * (u - p)) * 1e6)), A = s(a, b, c, d, e, f), B = s(a, b, c, d, g, h), C = s(e, f, g, h, a, b), D = s(e, f, g, h, c, d); return A * B <= 0 && C * D <= 0 && !(A === 0 && B === 0); };
// pieces: { m, line: [x1, y1, x2, y2], ends: [name, name] }. Returns the numbers of the live pieces, and of those along the shortest path to the ground
export function circuit(level, pieces) {
  const live = new Set((level.live || []).map(p => key(...p))), loose = new Set((level.pins || []).map(p => key(...p))), earth = new Set(level.anchors.map(p => key(p[0], p[1])).filter(k => !live.has(k) && !loose.has(k))), at = new Map(), from = new Map(), queue = [];
  pieces.forEach((p, i) => { if (CONDUCTS[p.m]) for (const e of p.ends) at.has(e) ? at.get(e).push(i) : at.set(e, [i]); });
  const reach = (i, by) => { if (!from.has(i)) { from.set(i, by); queue.push(i); } };
  for (const k of live) for (const i of at.get(k) || []) reach(i, -1);
  pieces.forEach((p, i) => { if (CONDUCTS[p.m] && (level.wires || []).some(w => crosses(w, p.line))) reach(i, -1); });
  let end = -1; for (let q = 0; q < queue.length; q++) { const i = queue[q]; for (const e of pieces[i].ends) { if (earth.has(e)) { if (end < 0) end = i; continue; } for (const j of at.get(e)) reach(j, i); } }
  const short = []; for (let i = end; i >= 0; i = from.get(i)) short.push(i);
  return { live: queue, short };
}
export const wiring = (level, beams) => circuit(level, beams.map(b => ({ m: b.m, line: [b.x1, b.y1, b.x2, b.y2], ends: [key(b.x1, b.y1), key(b.x2, b.y2)] })));

// Road joints with nothing to hold them up, as [x, y]. A joint counts as held by a bank or a rock, or by pieces that lead from it to one of those or to
// another road joint. Roads are not ropes: two planks that only hang on each other do not count, nor does a piece that runs along the road. A rope holds only from above
export function looseRoad(level, beams) {
  const fixed = new Set(level.anchors.map(a => key(a[0], a[1]))), road = new Map(), next = new Map(), planks = new Map(), floats = level.flip || (level.gravity ?? 1) <= 0;
  for (const b of beams) for (const [x, y, X, Y] of [[b.x1, b.y1, b.x2, b.y2], [b.x2, b.y2, b.x1, b.y1]]) {
    const k = key(x, y); const L = Math.hypot(X - x, Y - y), way = [(X - x) / L, (Y - y) / L]; if (isRoad(b.m)) { road.set(k, [x, y]); planks.set(k, [...planks.get(k) || [], way]); continue; }
    if (!next.has(k)) next.set(k, []); next.get(k).push({ to: key(X, Y), way, slack: MATERIALS[b.m].rope && !floats && Y <= y });
  }
  return [...road].filter(([k]) => {
    if (fixed.has(k)) return false; const seen = new Set([k]), go = [k];
    while (go.length) { const j = go.pop(); for (const { to, way, slack } of next.get(j) || []) { if (seen.has(to) || j === k && (slack || planks.get(k).some(p => Math.abs(p[0] * way[1] - p[1] * way[0]) < 0.12))) continue; if (fixed.has(to) || road.has(to)) return false; seen.add(to); go.push(to); } }
    return true;
  }).map(([, p]) => p);
}

export class Sim {
  // splits: joints [x, y, sides] that let go when the winches pull, see sideOf(). Without a list, the level's own worked solution is used
  // bare: joints [x, y] without a crossbar. Nothing can hit those, but the pieces there are much weaker
  constructor(level, own, splits = level.latch ? [level.latch] : [], bare = level.bare || []) {
    const beams = whole(level, own);
    this.level = level; this.design = beams; this.bare = bare; this.road = ROAD[level.age] || 1;
    this.t = 0;
    this.state = 'run';            // run | won | lost
    this.reason = '';
    this.events = [];              // {type: 'break'|'splash', x, y, m}; the caller empties it
    this.peak = 0;                 // highest stress seen, 1 = broke
    this.broken = 0;
    this.first = null;             // the first piece that failed, see fault()
    this.river = level.water ?? -5; this.top = this.river + (level.flood?.rise || 0); this.wave = 0;      // wave: 0 before the flood arrives, 1 while it rushes in, 2 at high water
    this.falls = [...(level.crumble || [])];
    this.profile = groundProfile(level);
    this.flagX = level.gap + 5; this.big = level.gap > 200;      // on a huge map everything looks only at what is near it
    this.nodes = []; this.beams = [];
    const at = new Map();
    const node = (x, y) => {
      const k = key(x, y);
      if (!at.has(k)) { const n = mkNode(x, y); n.key = k; at.set(k, n); this.nodes.push(n); }
      return at.get(k);
    };
    for (const [x, y] of level.anchors) node(x, y).fixed = true;
    for (const b of beams) if (isRoad(b.m)) for (const n of [node(b.x1, b.y1), node(b.x2, b.y2)]) { n.x0 = n.x; n.y0 = n.y; }
    for (const b of beams.map(upright)) this.addBeam(b.m, node(b.x1, b.y1), node(b.x2, b.y2), beamLength(b), b.side);
    beams.forEach((b, i) => { this.beams[i].old = b.old; this.beams[i].plan = b; });
    for (const n of this.nodes) n.w = n.fixed ? 0 : 1 / Math.max(n.mass, 0.08);
    for (const j of openJoints(level, beams)) if (j.side) at.get(j.k).lone = true;      // it is only on one side, so there is nothing to twist
    for (const j of crossbars(level, beams)) if (isBare(bare, j.x, j.y)) at.get(j.k).open = true;
    for (const b of this.beams) if (b.a.open || b.b.open) b.weak = BARE;
    this.twists = !!level.wind || (level.boulders || []).some(b => b.side) || this.nodes.some(n => n.open) || beams.some(b => b.side); this.gust = 0; this.sided = beams.some(b => b.side);
    this.bars = crossbars(level, beams, bare).map(j => at.get(j.k));
    this.loose = looseRoad(level, beams); this.balls = []; this.pins = []; this.locked = !level.lift; this.goAt = level.lift ? LIFT.go : 1.4;
    this.gx = 0; this.gy = level.gravity ?? 1; this.pulled = 0; this.splits = splits.map(p => ({ n: at.get(key(p[0], p[1])), side: new Map(beams.map((b, i) => [this.beams[i], touches(b, p) ? sideOf(level, beams, p, b) : 0])) })).filter(s => s.n);
    this.vehicles = []; this.steep = beams.some(b => MATERIALS[b.m].grip || MATERIALS[b.m].boost); this.machines(beams);
    let x = level.speed ? -12 : -5;
    level.vehicles.forEach((type, i) => { const v = mkVehicle(type, x, i, vehicleOf(level, type)); if (level.speed) v.top = v.speed = level.speed; this.vehicles.push(v); x -= VEHICLES[type].base + (level.spacing ?? 3); });
    if (level.coupled) for (let i = 1; i < this.vehicles.length; i++) { const u = this.vehicles[i - 1], v = this.vehicles[i]; this.pins.push({ a: v.nodes[0], b: u.nodes[u.axles - 1], L: level.spacing, k: 6000, c: 120 }); }
  }

  addBeam(m, a, b, L, side = 0) {
    const M = MATERIALS[m], part = side ? 0.5 : 1, half = M.mass * L / 2 * part;
    a.mass += half; b.mass += half;
    if (M.floats) { a.floats = b.floats = true; }
    const hard = Math.max(M.tens, M.comp) / M.give * 100, beam = new Piece(m, M, a, b, L, side, part, (M.soft ? M.soft[0] : hard / L) * part, (M.soft ? M.soft[0] * M.soft[1] : hard / L * LAG) * part, this.road ? 0.0005 * M.flex * L * L / this.road : 0);
    this.beams.push(beam);
    return beam;
  }

  // One 60 Hz frame.
  step() { this.advance(SUB); }
  // How far the last wheel of u is ahead of the first of v. On cog road one can be right above the other
  ahead(u, v) { const a = u.nodes[u.axles - 1], b = v.nodes[0], dx = along(a) - along(b); return this.steep ? Math.max(dx, Math.hypot(dx, a.y - a.oy - b.y + b.oy)) : dx; }
  // Any number of TICKs. Slow motion draws in between frames, and still ends up exactly the same.
  advance(n) { for (; n > 0; n--) { this.sub(); this.ticks = (this.ticks || 0) + 1; if (this.ticks % SUB === 0) this.frame(); } }
  frame() {
    this.t += FRAME; if (this.big) this.sort();
    // On long levels the road has its own speeds: pace lists [x, speed] from there on
    if (this.level.pace) for (const v of this.vehicles) for (const [x, s] of this.level.pace) if (along(v.nodes[0]) >= x) v.top = s;
    // Nobody drives into the one ahead
    this.vehicles.forEach((v, i) => { const u = this.vehicles[i - 1]; v.waits = false; v.speed = u && !(this.big && u.home) && !this.level.coupled && this.ahead(u, v) + u.V.tail + v.V.nose < 2.8 ? Math.min(v.top, u.speed * 0.95) : v.top; });
    if (this.loose.length) this.crack();
    this.drive(); this.flex(); if ((this.level.live || this.level.wires) && this.t > POWER && this.state === 'run' && Math.round(this.t * 60) % 9 === 0) this.shorts();
    this.judge(); if (this.twists) this.tilted();
  }

  // Which road, and which crossbars, are near what. Kept with room to spare, and made again every frame and when something breaks
  sort() {
    this.shelf = new Map(); for (const b of this.beams) if (b.deck) for (let i = Math.floor((Math.min(b.a.x, b.b.x) - 3) / 4), e = Math.floor((Math.max(b.a.x, b.b.x) + 3) / 4); i <= e; i++) { const s = this.shelf.get(i); s ? s.push(b) : this.shelf.set(i, [b]); }
    for (const v of this.vehicles) { if (v.home) { v.near = []; continue; } const x = v.nodes[0].x, g = v.gate, by = (b, x) => b.x - x < 11 && x - b.x < 11; v.near = this.bars.filter(b => by(b, x) || g && (by(b, g.from[0]) || by(b, g.to[0]))); }
  }
  roadNear(x) { if (!this.big) return this.beams; if (!this.shelf) this.sort(); return this.shelf.get(Math.floor(x / 4)) || []; }

  // Pieces are straight springs between joints, but real ones bend: a joint turns as its pieces turn, and every piece leaves
  // the joint at that angle, so a sagging road is one smooth curve. bend = [slope at a, slope at b, bow in the middle]
  flex() {
    for (const b of this.beams) b.show += ((b.whole ? Math.min(1, b.stress) : 0) - b.show) * 0.18;       // steadied, for drawing
    for (const n of this.nodes) { n.turn = 0; n.grip = n.fixed ? 0.6 : 0; }
    const turned = b => { const d = Math.atan2(b.b.y - b.a.y, b.b.x - b.a.x) - b.angle; return d - Math.round(d / 2 / Math.PI) * 2 * Math.PI; };
    for (const b of this.beams) if (b.whole && b.stiff) { const w = (isRoad(b.m) ? 3 : 1) / b.L; b.turned = turned(b); for (const n of [b.a, b.b]) { n.turn += b.turned * w; n.grip += w; } }
    const ease = (b, s) => b.M.flex * s / (1 + (s / 0.2) ** 4);      // an open drawbridge is a hinge, not a bend
    for (const b of this.beams) {
      if (!b.whole || !b.stiff) continue;
      const s = b.show, bent = Math.max(0, (s - 0.55) / 0.45);
      b.aim = [ease(b, b.a.turn / b.a.grip - b.turned), ease(b, b.b.turn / b.b.grip - b.turned), b.deck || b.pull ? 0 : b.M.yields ? -0.06 * b.L * bent * bent * (3 - 2 * bent) : -0.01 * b.M.flex * b.L * s * s];
    }
  }

  sub() {
    this.clock = (this.clock || 0) + H;
    this.forces(this.clock);
    const g = G * this.gy * Math.min(1, this.t / 0.8);    // ease gravity in so nothing jolts at the start
    const move = (n, grav) => {
      n.px = n.x; n.py = n.y;
      if (!n.w) return;
      n.vy -= grav * H; n.vx += this.gx * H;
      const sea = n.y < this.top ? this.waterAt(n.x) : -1e9;
      if (n.y < sea) {
        if (!n.wet) { n.wet = true; if (n.vy < -1.5) this.events.push({ type: 'splash', x: n.x, y: sea, big: n.big }); }
        n.vy += (n.floats ? 14 : 5) * H * Math.min(1, (sea - n.y) * 2);
        n.vx *= 0.996; n.vy *= 0.994;
      }
      n.x += n.vx * H; n.y += n.vy * H;
    };
    if (this.sided) this.twist(H); else if (this.twists && this.ticks & 1) this.twist(H * 2);
    const lift = this.gust && this.level.wind.lift ? Math.abs(this.gust) * this.level.wind.lift : 0; if (lift) for (const b of this.beams) if (b.deck) for (const n of [b.a, b.b]) n.vy += lift * b.L / 2 * n.w * H;       // a gust gets under the road
    for (const n of this.nodes) { move(n, g); if (!n.fixed) { n.x -= n.vx * AIR * H * H; n.y -= n.vy * AIR * H * H; } }
    for (const b of this.beams) {
      if (b.rope) continue;
      const e = b.bend, to = b.aim; e[0] += (to[0] - e[0]) * 0.02; e[1] += (to[1] - e[1]) * 0.02;
      if (b.deck) { e[2] += (-Math.min(0.09 * b.M.flex, b.load * b.dip) - e[2]) * 0.015; b.load = 0; } else e[2] += (to[2] - e[2]) * 0.02;       // a road plank dips under the wheel
    }
    for (const v of this.vehicles) { if (v.parked) continue; const p = v.V.pound, grav = G * this.gy + (p && v.go && this.t > this.goAt ? p[0] * Math.sin(this.clock * p[1] * 2 * Math.PI) : 0); for (const n of v.nodes) move(n, grav); if (this.level.portals) this.warp(v); }
    for (const b of this.balls) move(b, G);

    for (const b of this.beams) b.side ? springSide(b) : spring(b, b.rope);
    for (const p of this.pins) spring(p, false);
    for (const l of this.lifts) for (const g of l.guides) if (g.b.whole) guide(g);
    // convoy: drivers of jumping vehicles do the same
    if (this.level.convoy) for (const v of this.vehicles) if (!v.parked && !v.sprung) { v.air = v.nodes.some(p => p.wheel && p.touch) ? 0 : (v.air || 0) + 1; if (v.air > 40) v.sprung = this.t - 0.9; }
    // Whatever leaves the end of a booster flies off at the booster's speed, heavy or light, so that everybody lands in the same place
    if (this.steep) for (const v of this.vehicles) v.clock = this.clock;
    if (this.steep) for (const v of this.vehicles) if (v.shot && !v.nodes.some(n => n.touch)) {
      let x = 0, y = 0; for (const n of v.nodes) { x += n.vx * n.mass / v.V.mass; y += n.vy * n.mass / v.V.mass; } const [a, b, at] = v.shot; v.shot = null; if (x * a + y * b < 0 || v.clock - at > 0.1) continue;
      for (const n of v.nodes) { n.vx += a - x; n.vy += b - y; n.x += (a - x) * H; n.y += (b - y) * H; }
    }
    for (const v of this.vehicles) if (v.sprung) this.steady(v); else if (this.level.flow && !v.parked && !v.cog && v.lean !== undefined) { const f = v.nodes[0].touch, b = v.nodes[v.axles - 1].touch; if (f !== b) this.steady(v, v.lean); }      // flow: after a hard landing they lean until all wheels are down
    for (const v of this.vehicles) {
      if (v.parked) continue;
      for (const l of v.links) spring(l, false);
      for (const l of v.stops) stop(l);
      const go = this.t > this.goAt && v.go;
      for (const n of v.nodes) this.collide(n, n.r, v, go);
      for (const n of v.near || this.bars) this.bump(v, n);
    }
    if (this.profile.land) for (const n of this.nodes) {        // far from any rock: look again only once it has moved that far
      if (!n.w || n.tip || Math.abs(n.x - n.gx) + Math.abs(n.y - n.gy) < n.gd) continue;
      if (n.y < groundY(this.profile, n.x, n.y) - 0.03) this.unground(n); n.gx = n.x; n.gy = n.y; n.gd = this.clear(n);
    } else for (const n of this.nodes) if (n.w && !n.tip && n.y < groundY(this.profile, n.x, n.y) - 0.03) this.unground(n);

    const done = n => { if (n.w) { n.vx = (n.x - n.px) / H * 0.99985; n.vy = (n.y - n.py) / H * 0.99985; } };
    for (const b of this.balls) this.strike(b);
    this.nodes.forEach(done);
    for (const b of this.balls) { b.vx = (b.x - b.px) / H; b.vy = (b.y - b.py) / H; }      // no drag, so they land where flight() says
    for (const v of this.vehicles) v.nodes.forEach(done);

    this.beams.forEach(calm);

    // Stress and breaking
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      if (!b.whole) { b.stress *= 0.99; continue; }
      const dx = b.b.x - b.a.x, dy = b.b.y - b.a.y + lean(b), f = ((Math.sqrt(dx * dx + dy * dy) - b.L) * b.k + b.rub) / (b.deck ? this.road : 1) / b.part;
      const s = ((f >= 0 ? f / b.tens : b.rope ? 0 : -f / b.comp) + (b.tw || 0)) / b.weak;
      b.pull = f >= 0;
      b.stress += (s - b.stress) * STEADY; b.net += (f - b.net) * STEADY;
      if (b.stress > this.peak) this.peak = b.stress;
      if (b.stress >= 1) this.snap(b, i);
    }
  }

  // Gimmicks that change over time: quakes, flipping gravity, winches
  forces(t) {
    const { quake: K, flip: F, lift, flood: W } = this.level;
    if (W) {
      if (!this.roared && t > W.t - 2.4) { this.roared = true; this.events.push({ type: 'roar', len: 2.4 }); }
      if (!this.wave && t > W.t) { this.wave = 1; this.events.push({ type: 'surge' }); }
      if (this.wave === 1 && t > W.t + CALM + 0.5) this.wave = 2;
      if (this.wave) this.sweep();
    }
    while (this.falls.length && t > this.falls[0].t) this.crumble(this.falls.shift());
    if (this.level.wind) this.gust = gustAt(this.level.wind, t);
    if (K) { const on = Math.max(0, Math.min(1, (t - K.from) * 2, (K.to - t) * 2)), a = t * K.hz * 2 * Math.PI; this.gx = K.amp * on * Math.sin(a); this.gy = 1 + K.amp * 0.045 * on * Math.sin(a * 1.31); this.shake = on; }
    if (F) this.gy = t < F.first ? 1 : Math.max(-1, Math.min(1, 4 * Math.cos((t - F.first) / F.every * Math.PI + 0.25)));
    if (lift) {
      const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
      this.pulled = t < LIFT.down ? ease((t - LIFT.up) / (LIFT.open - LIFT.up)) : 1 - ease((t - LIFT.down) / (LIFT.shut - LIFT.down));
      for (const b of this.beams) if (TRAVEL[b.m] && b.whole) b.L = (b.L0 ||= b.L) * (1 + TRAVEL[b.m] * this.pulled);
      if (t > LIFT.up && !this.freed) { this.freed = true; this.unlatch(); }
      for (const p of this.pins) if (p.closing) p.L = Math.max(0, p.L - 0.8 * H);
      if (t > LIFT.shut && !this.locked && this.state === 'run') this.relatch(t);
    }
  }
  // ----- machines: platforms that move and springs that go off, see movers.js -----
  machines(beams) {
    const { lifts, kicks } = machines(this.level, beams), of = i => this.beams[i], near = b => [b.a, b.b].sort((p, q) => p.x - q.x);
    this.lifts = lifts.map(l => {
      const parts = l.parts.map(of), roads = l.roads.map(of), foot = l.parts.map((i, n) => { const b = of(i), [x, y] = l.foot[n] === 1 ? [beams[i].x1, beams[i].y1] : [beams[i].x2, beams[i].y2]; return b.a.key === key(x, y) ? b.a : b.b; });
      const guides = this.level.free ? [] : parts.map((b, n) => { const p = foot[n], q = p === b.a ? b.b : b.a; return { b, p, q, ux: (q.x - p.x) / b.L, uy: (q.y - p.y) / b.L, k: b.M.push ? 9000 : 250, c: b.M.push ? 260 : 25 }; });
      const ends = roads.flatMap(near).sort((p, q) => p.x - q.x);
      return { ...l, parts, roads, guides, from: ends[0], to: ends.at(-1), out: 0, state: 'home', rider: null, wait: 0, time: Math.max(1.6, Math.hypot(...l.move) / (this.level.convoy ? RISE * 2.6 : RISE) * 1.5) };
    });
    this.kicks = kicks.map(g => ({ ...g, parts: g.parts.map(of), state: 'home', last: null, at: 0 })); this.built = { lifts: lifts.length, kicks: kicks.length };
  }
  // Drivers look where they are going: they wait for a platform or spring that is still busy, stop in the middle of a platform, and drive on once it has arrived
  drive() {
    if (!this.lifts.length && !this.kicks.length && !this.level.convoy) return;
    const ease = x => x * x * (3 - 2 * x), hold = (v, d, a = 3.5) => { v.speed = Math.min(v.speed, Math.sqrt(2 * a * Math.max(0, d))); }, busy = [];
    const seen = v => { const [f, b] = [v.nodes[0], v.nodes[v.axles - 1]]; return { f, b, mid: (f.x + b.x) / 2, low: Math.min(f.y, b.y) - f.r }; };
    for (const l of this.lifts) {
      const sound = l.parts.every(b => b.whole) && l.roads.every(b => b.whole); if (!sound) l.dead = true;
      if (this.level.convoy) this.board(l, hold); else for (const v of this.vehicles) {
        if (v.home) continue; const { f, b, mid, low } = seen(v);
        if (l.rider === v) {
          const c = (l.from.x + l.to.x) / 2;
          if (l.dead) { l.rider = null; continue; }
          if (l.state === 'home') {
            hold(v, c - mid, 2.5); if (c - mid < 0.12) { v.speed = 0; if (b.x < l.from.x - 0.05 || f.x > l.to.x + 0.05) { this.lose(v.name + ' does not fit on that platform'); return; } l.wait += FRAME; if (l.wait > 0.35) { l.state = 'go'; this.events.push({ type: 'hoist', x: c, y: l.from.y, len: l.time }); } }
          } else if (l.state === 'go') v.speed = 0;
          else if (l.state === 'top' && b.x > l.to.x + b.r + 0.2) { l.rider = null; l.state = 'back'; }
        } else if (mid < l.from.x && Math.abs(low - l.y0) < 2 && f.x < l.from.x + 0.4) {
          if (!l.rider && l.state === 'home' && !l.dead) { if (f.x > l.from.x - 0.8) { l.rider = v; l.wait = 0; } } else { hold(v, l.x0 - 0.35 - f.r - f.x); if (l.x0 - f.x < 6 && !l.dead) v.waits = true; }
        }
      }
      if (l.state === 'go') { l.out = Math.min(1, l.out + FRAME / l.time); if (l.out === 1) { l.state = 'top'; this.events.push({ type: 'latch', x: l.from.x, y: l.from.y }); } }
      if (l.state === 'back') { l.out = Math.max(0, l.out - FRAME / l.time * (this.level.convoy ? 1.8 : 1)); l.late = l.out ? 0 : (l.late || 0) + FRAME; if (!l.out && (!this.level.convoy || Math.abs(l.from.y - l.y0) < (l.late < 3 ? 0.12 : 0.4))) l.state = 'home'; }      // a hoisted one comes down no faster than it falls
      if (!l.dead) { if (this.level.convoy || l.state === 'go' || l.state === 'back') busy.push(l); for (const b of l.parts) b.L = (b.L0 ||= b.L) * (1 + TRAVEL[b.m] * ease(l.out)); }
    }
    for (const g of this.kicks) {
      const live = g.parts.filter(b => b.whole); if (!live.length) g.dead = true;
      if (g.state === 'home') for (const b of live) if (b.L0) b.L += Math.max(-0.003, Math.min(0.003, b.L0 - b.L));       // settles the last bit
      if (!g.dead && g.state !== 'home') {
        g.at += FRAME; busy.push(g);
        if (g.state === 'out' && g.at > KICK.hold) { g.state = 'back'; g.at = 0; for (const b of live) { b.L1 = Math.min(b.L, Math.hypot(b.a.x - b.b.x, b.a.y - b.b.y)); b.damp = 12; } }
        if (g.state === 'back') { const t = Math.min(1, g.at / KICK.back); for (const b of live) b.L = b.L1 + (b.L0 - b.L1) * ease(t); if (t === 1) { g.state = 'home'; for (const b of live) { b.L = Math.hypot(b.a.x - b.b.x, b.a.y - b.b.y); b.k = b.k0; b.damp = b.damp0; } } }
      }
      for (const v of this.vehicles) {
        if (v.home || g.last === v) continue; const { f, mid, low } = seen(v); if (Math.abs(low - g.y) > 1.5 || mid > g.mid + 1.5) continue;
        // One at a time, and whoever waits stands back to take a run-up
        const queue = this.vehicles.some(u => u !== v && !u.home && u.id < v.id && g.last !== u && seen(u).mid < g.mid && Math.abs(seen(u).low - g.y) < 1.5);
        if (g.state !== 'home' || queue) { if (!g.dead && f.x < g.x0) { hold(v, g.x0 - KICK.run - f.x, 4); if (g.x0 - f.x < 11) v.waits = true; } continue; }
        if (g.dead) continue;
        if (mid >= g.mid && this.t > this.goAt) {
          g.state = 'out'; g.at = 0; g.last = v; v.sprung = this.t; v.pace = v.top; this.events.push({ type: 'boing', x: g.mid, y: g.y });
          for (const b of live) { b.L0 ||= b.L; b.k0 ||= b.k; b.damp0 ||= b.damp; b.L = b.L0 * (1 + KICK.out); b.k = KICK.k / b.L0 * b.part; b.damp = 1.5; }
        }
      }
    }
    // convoy: nobody jumps (unless the level lets them flow) while the one in front is still taking off, or when the landing is full. They wait far enough back to take a run-up
    if (this.level.convoy && !this.level.flow) for (const [x0, , x1] of this.level.leap || []) for (const [i, v] of this.vehicles.entries()) {
      const f = v.nodes[0].x, at = x0 - RUNUP, back = u => !u || u.home ? 1e9 : u.nodes[u.axles - 1].x; if (v.home || f > at + 0.5) continue;
      if (back(this.vehicles[i - 1]) < (x0 + x1) / 2 || back(this.vehicles[i - 2]) < x1 + 18) { hold(v, at - f, 4); if (at - f < 6) { v.waits = true; if (!busy.length) busy.push(0); } } break;
    }
    // In a queue everyone keeps their distance
    this.vehicles.forEach((v, i) => { const u = this.vehicles[i - 1]; if (u && !u.home && !v.home) { const d = (this.steep ? this.ahead(u, v) : u.nodes[u.axles - 1].x - v.nodes[0].x) + u.V.tail - v.V.nose - 2.2; if (d < 5) { hold(v, d, this.level.flow ? 40 : this.level.convoy ? 5 : 3); if (u.waits || u.speed < 0.1) v.waits = true; } if (this.level.flow) v.speed = Math.max(v.speed, 4); } });      // flow: traffic closes up, but never stops
    // Nobody keeps the pedal down while the front wheels are off the ground and the nose points at the sky
    if (this.level.convoy) for (const v of this.vehicles) { const f = v.nodes[0], b = v.nodes[v.axles - 1], x = f.x - b.x, y = f.y - b.y; if (!v.home && !v.sprung && !v.cog && !f.touch && y > x * 0.6 && x * x + y * y < 30) v.speed = 0; }
    if (busy.length) for (const v of this.vehicles) if (v.waits || busy.some(m => m && (m.rider === v || m.riders?.includes(v) && (m.state !== 'top' || m.riders[0] !== v)))) v.bestT = this.t;
  }
  // convoy: a platform takes as many vehicles as fit on it, nose to tail, and goes when it is full or nobody follows
  board(l, hold) {
    const on = l.riders ||= [], end = v => v.nodes[v.axles - 1], rear = v => end(v).x + v.V.tail, room = v => (on.length ? rear(on.at(-1)) - 2.3 - v.V.nose : l.to.x - 0.8) - v.nodes[0].x;
    if (l.dead) { on.length = 0; return; }
    let still = true, more = false;
    on.forEach((v, i) => {
      if (l.state === 'go') { v.speed = 0; return; } if (l.state !== 'home') return;
      const d = (i ? rear(on[i - 1]) - 2.3 - v.V.nose : l.to.x - 0.8) - v.nodes[0].x; hold(v, d - 0.05, 5); if (d < 0.35) v.speed = 0; else still = false;
      if (d < 0.35 && !i && end(v).x < l.from.x - 0.05) this.lose(v.name + ' does not fit on that platform');
    });
    if (this.state !== 'run') return;
    if (l.state === 'top') { l.riders = on.filter(v => !v.home && end(v).x < l.to.x + end(v).r + 0.2); if (!l.riders.length) l.state = 'back'; }
    for (const v of this.vehicles) {
      const f = v.nodes[0], b = end(v); if (v.home || v.parked || l.riders.includes(v) || (f.x + b.x) / 2 >= l.from.x || f.x >= l.from.x + 0.4 || Math.abs(Math.min(f.y, b.y) - f.r - l.y0) >= 2) continue;
      const fits = l.state === 'home' && (!on.length || room(v) + b.x > l.from.x + 0.1);
      if (fits) { more = l.from.x - f.x < 12; if (f.x > l.from.x - 0.8) { on.push(v); l.wait = 0; still = false; } }
      else { hold(v, l.x0 - 0.9 - f.r - f.x); if (l.x0 - f.x < 6) v.waits = true; }
      break;
    }
    if (l.state === 'home' && on.length && still) { l.wait += FRAME; if (l.wait > (more ? 6 : 0.3)) { l.state = 'go'; this.events.push({ type: 'hoist', x: (l.from.x + l.to.x) / 2, y: l.from.y, len: l.time }); } }
    for (const v of on) if (l.state !== 'top' || v !== l.riders[0]) v.waits = true;      // the first one off has no excuse for standing still
  }
  // A driver that a spring has thrown into the air leans to come down the way the vehicle is flying
  steady(v, lean) {
    const n = v.nodes, m = v.V.mass; let x = 0, y = 0, vx = 0, vy = 0; for (const p of n) { x += p.x * p.mass; y += p.y * p.mass; vx += p.vx * p.mass; vy += p.vy * p.mass; } x /= m; y /= m; vx /= m; vy /= m;
    const f = n[0], b = n[v.axles - 1], a = Math.atan2(f.y - b.y, f.x - b.x); let L = 0, I = 0; for (const p of n) { const dx = p.x - x, dy = p.y - y; L += p.mass * (dx * (p.vy - vy) - dy * (p.vx - vx)); I += p.mass * (dx * dx + dy * dy); }
    const w = L / I, to = Math.max(-0.35, Math.min(0.35, Math.atan2(vy, Math.max(1, vx)) * 0.5)), d = Math.max(-70, Math.min(70, ((lean ?? to) - a) * 40 - w * 12)) * H;
    const on = v.sprung && this.t < v.sprung + 0.8 ? Math.max(0, v.pace - vx) * 8 * H : 0;      // and keeps the speed of the run-up, whichever way the road kicks
    for (const p of n) { p.vx += on; p.x += on * H; p.vx -= d * (p.y - y); p.vy += d * (p.x - x); p.x -= d * (p.y - y) * H; p.y += d * (p.x - x) * H; }
    if (v.sprung && this.t > v.sprung + 0.5 && n.some(p => p.wheel && p.touch)) v.sprung = 0;
  }
  // The two sides of the bridge move against each other: n.twist is how much higher the near side is at a joint than its middle (m).
  // Wind catches every piece and the traffic. Each piece hands the twist on to its neighbours, a joint without a crossbar hardly
  // does (n.open), and anchors do not move at all. A piece between two joints that twist differently is strained by it (b.tw)
  twist(dt) {
    const W = this.level.wind, blow = W ? this.gust * W.push : 0; for (const n of this.nodes) n.tf = 0;
    for (const b of this.beams) {
      if (!b.whole) { b.tw = 0; continue; }
      const { a, b: c } = b, up = (c.y - a.y) / b.L, wind = blow * b.L * (b.deck ? 0.5 : b.rope ? 0.04 : 0.16) * b.part;
      if (b.side) { a.tf += wind; c.tf += wind; b.tw = 0; continue; }      // springSide() does the rest
      let k = TWIST * b.ea / b.L * (b.rope ? (b.pull || this.level.convoy && b.m === 'winch' ? up * up : 0) : 0.25 + 0.75 * up * up) * (a.open || c.open ? OPEN : 1) * (!this.level.convoy ? 1 : b.M.push ? 5 : b.m === 'winch' ? 12 : 1);      // the posts of a big platform keep it level
      if (this.steep) k = Math.min(k, 7000 / (a.w + c.w || 1));      // the short pieces in a tight curve would be stiffer than one step in time can take
      const f = k * ((c.twist || 0) - (a.twist || 0)) + k * 0.012 * ((c.tv || 0) - (a.tv || 0));
      a.tf += f + wind; c.tf += wind - f; b.tw = Math.abs(f) * 0.45 / ((b.comp || b.tens) > b.tens ? b.tens : b.comp || b.tens) / (b.deck ? this.road : 1);
    }
    for (const [i, v] of this.vehicles.entries()) {        // traffic catches the wind too, and never stands quite in the middle
      const x = (v.nodes[0].x + v.nodes[v.axles - 1].x) / 2, on = this.roadNear(x).find(b => b.deck && b.whole && b.a.x <= x && b.b.x > x); if (!on || v.home) continue;
      const f = blow * v.V.hull[0][2] * 0.6 + v.V.mass * 0.5 * Math.sin(this.clock * 1.9 + i * 2); on.a.tf += f / 2; on.b.tf += f / 2;
    }
    for (const n of this.nodes) { if (!n.w || n.lone) { n.twist = n.tv = 0; continue; } n.tv = ((n.tv || 0) + (n.tf - 6 * (n.twist || 0)) * n.w * dt) * (1 - 2.5 * dt); n.twist = Math.max(-1.1, Math.min(1.1, (n.twist || 0) + n.tv * dt)); }
  }
  // How far the road tilts under each vehicle
  tilted() {
    for (const v of this.vehicles) {
      const x = (v.nodes[0].x + v.nodes[v.axles - 1].x) / 2, y = v.nodes[0].y, on = this.roadNear(x).find(b => b.deck && b.whole && b.a.x <= x && b.b.x > x && Math.abs(b.a.y - y) < 2), to = on ? (on.a.twist || 0) + ((on.b.twist || 0) - (on.a.twist || 0)) * (x - on.a.x) / (on.b.x - on.a.x) : 0;
      v.tilt = (v.tilt || 0) + (to - (v.tilt || 0)) * 0.3; if (Math.abs(v.tilt) > TILT && this.state === 'run' && !v.home) { v.slid = Math.sign(v.tilt); v.go = false; this.lose(v.name + ' slid off the tilting road'); }
    }
  }
  // A short circuit burns through every piece along it
  shorts() {
    const on = this.beams.filter(b => b.whole), { short } = circuit(this.level, on.map(b => ({ m: b.m, line: [b.a.x, b.a.y, b.b.x, b.b.y], ends: [b.a.key ?? b.a, b.b.key ?? b.b] })));
    for (const i of short) { const b = on[i]; this.events.push({ type: 'zap', x: (b.a.x + b.b.x) / 2, y: (b.a.y + b.b.y) / 2, m: b.m }); this.zapped = true; this.snap(b, this.beams.indexOf(b), false, 'burned'); }
  }
  // Height of the water under the bridge at x
  waterAt(x) { return this.wave === 1 ? this.river + surge(this.level, surgeAge(this.level, x, 0, this.clock)) : this.wave ? this.top : this.river; }
  // The flood tears away every piece it reaches, a few at a time
  sweep() {
    if ((this.ticks || 0) % 16) return;
    const i = this.beams.findIndex(b => b.whole && (b.a.y < this.top && b.a.y < this.waterAt(b.a.x) - 0.12 || b.b.y < this.top && b.b.y < this.waterAt(b.b.x) - 0.12)); if (i >= 0) this.snap(this.beams[i], i, true);
  }
  // A crumbling anchor lets go of everything tied to it
  crumble({ at: [x, y] }) {
    const n = this.nodes.find(n => n.key === key(x, y)); this.events.push({ type: 'break', x, y, m: 'stone' }, { type: 'break', x: x + (x > 0 ? -0.4 : 0.4), y: y - 0.3, m: 'stone' });
    if (n) { n.fixed = false; n.tip = true; n.w = 1 / Math.max(n.mass, 0.08); }
  }
  // Split joints come apart into side 1 and side 2. An anchor always is side 1
  unlatch() {
    for (const s of this.splits) {
      const n = s.n, sides = [[], []]; s.halves = n.fixed ? [n] : [];
      for (const b of this.beams) if (b.a === n || b.b === n) sides[(s.side.get(b) || s.side.get(b.from?.[0])) === 2 ? 1 : 0].push(b);
      sides.forEach((side, i) => {
        if (!side.length || n.fixed && i === 0) return;
        const c = mkNode(n.x, n.y, { key: n.key, floats: n.floats, open: n.open, lone: !!side[0].side && side.every(b => b.side === side[0].side), tip: true }); Object.assign(c, { px: n.px, py: n.py, vx: n.vx, vy: n.vy });
        for (const b of side) { c.mass += MATERIALS[b.m].mass * b.L / 2 * b.part; if (b.a === n) b.a = c; else b.b = c; }
        c.w = 1 / Math.max(c.mass, 0.08); this.nodes.push(c); s.halves.push(c);
      });
      if (!n.fixed) this.nodes.splice(this.nodes.indexOf(n), 1);
      this.bars = this.bars.flatMap(b => b === n ? s.halves : [b]);
    }
  }
  relatch(t) {
    const near = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) < 0.6;
    for (const s of this.splits) {
      const [a, b] = s.halves || []; if (s.shut || !a || !b) { s.shut = true; continue; }
      if (near(a, b)) {
        s.shut = true; this.events.push({ type: 'latch', x: a.x, y: a.y });
        this.pins.push({ a, b, L: Math.hypot(a.x - b.x, a.y - b.y), k: 9000, c: 60, closing: true });
      }
    }
    this.locked = this.splits.every(s => s.shut);
    if (!this.locked && t > LIFT.go) this.lose('The drawbridge did not close');
  }

  // A boulder that comes down on one side of the bridge pushes that side down and so twists it
  knock(b, s) {
    if (!b.side) return; const dx = s.b.x - s.a.x, dy = s.b.y - s.a.y, t = Math.max(0, Math.min(1, ((b.x - s.a.x) * dx + (b.y - s.a.y) * dy) / (dx * dx + dy * dy || 1))), p = KNOCK * b.side * b.mass * Math.hypot(b.vx, b.vy);
    for (const [n, k] of [[s.a, 1 - t], [s.b, t]]) if (n.w) n.tv = (n.tv || 0) - p * k * n.w;
  }
  // Boulder against the bridge: it hits any solid piece, then shatters. It flies between chains and other ropes
  strike(b) {
    if (b.gone) return;
    for (const s of this.beams) if (!s.rope && !misses(b, s) && Math.min(s.a.x, s.b.x) < b.x + b.r && Math.max(s.a.x, s.b.x) > b.x - b.r && contact(b, b.r, s.a.x, s.a.y, s.b.x, s.b.y, s.a, s.b, null, false) && !b.hit) { b.hit = this.clock; this.knock(b, s); }
    if (b.y < groundY(this.profile, b.x, b.y) + b.r * 0.5) b.hit ||= this.clock - 1;
    const sea = this.waterAt(b.x);
    if (b.hit && this.clock - b.hit > 0.06 || b.y < sea) { b.gone = true; this.events.push(b.y < sea ? { type: 'splash', x: b.x, y: sea, big: true } : { type: 'break', x: b.x, y: b.y, m: 'stone' }); }
  }

  // Road that nothing holds up breaks as soon as the test starts
  crack() {
    if (this.state !== 'run' || this.t < 0.3) return;
    if (!this.cracked) { this.cracked = true; const at = new Set(this.loose.map(p => key(...p))); for (const b of this.beams.filter(b => b.deck && b.whole && (at.has(b.a.key) || at.has(b.b.key)))) this.snap(b, this.beams.indexOf(b), false, 'loose'); }
    if (this.t > 0.8) this.lose('Part of the road has nothing holding it up');
  }

  // Remembers what failed first, as it was at that moment. plan: the piece as the player drew it, at: where it was, how: what did it.
  // When several give way in the same tick, the one furthest over its limit counts
  fault(b, how) {
    const F = this.first, tick = this.ticks || 0; if (F && (F.how !== 'pulled' && F.how !== 'pushed' && F.how !== 'twisted' || F.tick !== tick || F.stress >= b.stress)) return;
    how ||= (b.tw || 0) / b.weak > b.stress / 2 ? 'twisted' : b.net >= 0 ? 'pulled' : 'pushed';
    this.first = { beam: b, plan: b.plan, at: [b.a.x, b.a.y, b.b.x, b.b.y], how, bare: b.weak < 1, t: this.t, tick, stress: b.stress };
  }
  snap(b, i, swept, how) {
    this.fault(b, swept ? 'swept' : how); this.beams.splice(i, 1); this.shelf = null;
    if (swept) this.swept = (this.swept || 0) + 1; else { this.broken++; this.peak = 1; }
    const mid = () => {
      const n = mkNode((b.a.x + b.b.x) / 2, (b.a.y + b.b.y) / 2);
      n.vx = (b.a.vx + b.b.vx) / 2; n.vy = (b.a.vy + b.b.vy) / 2; n.lone = !!b.side;
      this.nodes.push(n); return n;
    };
    for (const [p, end] of [[b.a, 0], [b.b, 1]]) {
      const n = mid(), old = p.mass;
      const h = end ? this.addBeam(b.m, n, p, b.L / 2, b.side) : this.addBeam(b.m, p, n, b.L / 2, b.side);
      p.mass = old;                            // the joint already carried this half
      h.whole = false; h.from = [b, end]; h.stress = h.show = 1; h.pull = b.pull;
      n.w = 1 / Math.max(n.mass, 0.08);
    }
    this.events.push({ type: 'break', x: (b.a.x + b.b.x) / 2, y: (b.a.y + b.b.y) / 2, m: b.m });
  }

  // A wheel rests on one surface at a time, the one it presses into most. A second one only counts if it faces another way, like a step.
  collide(n, r, v, go) {
    const P = this.profile, hits = [], lo = n.x - r - 0.6, hi = n.x + r + 0.6, near = (a, b, c, d, A, B, road) => { const h = touch(n, a, b, c, d, road); if (h.d < r + 0.55) { h.A = A; h.B = B; h.road = road; hits.push(h); } }, up = n.y + r + 3, low = n.y - r - 3;
    for (let i = this.big ? within(P, lo) : 1; i < P.length && (!this.big || P[i - 1][0] <= hi); i++) if (P[i][0] >= lo && P[i - 1][0] <= hi && (P[i][1] < up || P[i - 1][1] < up) && (P[i][1] > low || P[i - 1][1] > low)) near(P[i - 1][0], P[i - 1][1], P[i][0], P[i][1], null, null, null);
    if (P.edges) for (const [a, b] of P.edges.get(Math.floor(n.x / 4)) || []) if ((a[0] >= lo || b[0] >= lo) && (a[0] <= hi || b[0] <= hi) && (a[1] >= n.y - r - 0.6 || b[1] >= n.y - r - 0.6) && (a[1] <= n.y + r + 0.6 || b[1] <= n.y + r + 0.6)) near(a[0], a[1], b[0], b[1], null, null, null);
    for (const b of this.roadNear(n.x)) if (b.deck && (b.a.x >= lo || b.b.x >= lo) && (b.a.x <= hi || b.b.x <= hi) && (b.a.y < up || b.b.y < up) && (b.a.y > low || b.b.y > low)) near(b.a.x, b.a.y, b.b.x, b.b.y, b.a, b.b, b);
    // A resting platform for several vehicles has a flap at each end, so that no wheel drops into the gap
    if (this.level.convoy) for (const l of this.lifts) if (!l.dead && (l.state === 'top' || l.state === 'home')) { if (Math.abs(n.x - l.to.x) < 1.5) near(l.to.x, l.to.y, l.to.x + 0.75, l.to.y, null, null, null); if (Math.abs(n.x - l.from.x) < 1.5) near(l.from.x - 0.75, l.from.y, l.from.x, l.from.y, null, null, null); }
    if (hits.length > 1) hits.sort((a, b) => a.d - b.d); const one = hits[0]; n.touch = !!one && one.d < r + 0.02; if (!one) return;
    press(n, r, one, v, go);
    const two = hits.find(h => h.nx * one.nx + h.ny * one.ny < 0.8); if (two) press(n, r, two, v, go);
  }

  // Portals: { from: [x, y], to: [x, y] }, both at road height. Every wheel goes through on its own, so a vehicle can be half here and half there. It keeps
  // its speed. n.ox and n.oy are how far a part has been moved by portals so far, and v.off is that for the last part of the vehicle
  warp(v) {
    for (const p of this.level.portals) { if (v.gate) break; const [x, y] = p.from; if (v.nodes.some(n => n.px < x && n.x >= x && n.y > y - 0.3 && n.y < y + GATE)) { v.gate = p; for (const n of v.nodes) n.through = false; this.events.push({ type: 'warp', x, y: y + 1.5 }); } }
    const p = v.gate; if (!p) return; const dx = p.to[0] - p.from[0], dy = p.to[1] - p.from[1];
    for (const n of v.nodes) if (!n.through && n.x >= p.from[0]) { n.through = true; n.x += dx; n.px += dx; n.y += dy; n.py += dy; n.ox += dx; n.oy += dy; }
    if (v.nodes.every(n => n.through)) { v.gate = null; v.off = [v.nodes[0].ox, v.nodes[0].oy]; }
  }

  // Vehicle against a crossbar: both are pushed apart, and anything more than a scrape ends the run
  bump(v, n) {
    if (v.gate) { const p = v.gate, [ox, oy] = v.off, d = [p.to[0] - p.from[0], p.to[1] - p.from[1]]; if (n.x < p.from[0] + 0.05) this.bumpAt(v, n, ox, oy); if (n.x > p.to[0] - 0.05) this.bumpAt(v, n, ox + d[0], oy + d[1]); }
    else this.bumpAt(v, n, v.off[0], v.off[1]);
  }
  bumpAt(v, n, ox, oy) {
    const at = poses(v); v.V.bodies.forEach((B, i) => this.bumpBody(v, B, v.groups[i], at[i], n, ox, oy));
  }
  bumpBody(v, B, group, [x0, y0, a], n, ox, oy) {
    const dx = n.x - x0 - ox, dy = n.y - y0 - oy; if (Math.abs(dx) > 5) return;
    const ux = Math.cos(a), uy = Math.sin(a), x = dx * ux + dy * uy, y = dy * ux - dx * uy;       // in the body's own frame, y up from the road
    for (const [x0, x1, top] of B.hull) {
      const front = x1 + BAR - x, back = x - x0 + BAR, up = top + BAR - y;
      if (front <= 0 || back <= 0 || up <= 0 || y < 0.25) continue;
      const m = Math.min(front, back, up), [lx, ly] = m === up ? [0, 1] : m === front ? [1, 0] : [-1, 0], nx = lx * ux - ly * uy, ny = lx * uy + ly * ux;
      const wv = 1 / (v.V.mass * B.part), l = m / (wv + n.w);
      for (const q of group) { q.x -= nx * l * wv; q.y -= ny * l * wv; }
      n.x += nx * l * n.w; n.y += ny * l * n.w;
      if ((m !== up || m > 0.03) && this.state === 'run' && !v.home) { v.go = false; this.events.push({ type: 'bump', x: n.x, y: n.y, m: 'timber' }); this.lose(v.name + (this.broken ? ' got caught in the collapse' : ' hit a crossbar')); }
    }
  }

  // How far a joint is from the nearest rock, up to 3 m
  clear(n) {
    const P = this.profile; let d = 3; const see = (a, b) => { const [x, y] = closest(n.x, n.y, a[0], a[1], b[0], b[1]); d = Math.min(d, Math.hypot(n.x - x, n.y - y)); };
    for (let i = within(P, n.x - 3); i < P.length && P[i - 1][0] <= n.x + 3; i++) see(P[i - 1], P[i]);
    for (let k = Math.floor((n.x - 3) / 4), e = Math.floor((n.x + 3) / 4); k <= e; k++) for (const [a, b] of P.edges.get(k) || []) see(a, b);
    return d;
  }
  unground(n) {
    let best = 1e9, bx = 0, by = 0;
    const P = this.profile;
    for (let i = 1; i < P.length; i++) {
      const [cx, cy] = closest(n.x, n.y, P[i - 1][0], P[i - 1][1], P[i][0], P[i][1]);
      const d = Math.hypot(n.x - cx, n.y - cy);
      if (d < best) { best = d; bx = cx; by = cy; }
    }
    if (P.edges) for (const [a, b] of P.edges.get(Math.floor(n.x / 4)) || []) { const [cx, cy] = closest(n.x, n.y, a[0], a[1], b[0], b[1]), d = Math.hypot(n.x - cx, n.y - cy); if (d < best) { best = d; bx = cx; by = cy; } }
    n.x = bx; n.y = by;
    n.px += (n.x - n.px) * 0.5; n.py = n.y;    // friction, no bounce
  }

  judge() {
    this.balls = this.balls.filter(b => !b.gone);
    for (const s of this.level.boulders || []) if (this.t >= s.t - 2.4 && this.t - FRAME < s.t - 2.4) {       // fly for 2.4 s, land at x at time t
      const f = flight(this.level, s);
      this.balls.push(mkNode(f.x, f.y, { r: ROCK, mass: s.mass ?? 0.5, w: 1 / (s.mass ?? 0.5), vx: f.vx, vy: f.vy, x0: f.x, big: true, side: s.side || 0, sky: s.sky }));
      this.events.push({ type: this.level.cannon ? 'shot' : 'fling', x: f.x, y: f.y });
    }
    if (this.state !== 'run') return;
    if (this.level.lift && this.shipHits()) return this.lose('The ship hit the bridge');
    const soft = this.level.gentle; if (soft && this.t > this.goAt) for (const n of this.nodes) if (n.x0 !== undefined && !n.fixed) { const d = Math.hypot(n.x - n.x0, n.y - n.y0); if (d > (this.shift || 0)) this.shift = d; if (d > soft) return this.lose('The road moved too much and the cargo broke'); }
    let all = true;
    for (const v of this.vehicles) {
      const [front, back] = [v.nodes[0], v.nodes[v.axles - 1]], x = (front.x + back.x) / 2, far = (along(front) + along(back)) / 2;
      if (front.x > this.flagX) v.home = true;
      if (v.home) { if (x > this.flagX + (this.big ? 14 : 26)) { v.go = false; v.parked = this.big; } continue; }
      all = false;
      if (front.y < this.waterAt(front.x) || back.y < this.waterAt(back.x)) return this.lose(v.name + ' went for a swim');
      if (front.y > 16 + Math.max(0, this.level.yR || 0, ...(this.level.piers || []).map(p => p.land ? p.top : 0), ...(this.level.land || []).map(l => (l.top ??= Math.max(...l.p.map(q => q[1])))))) return this.lose(v.name + ' drifted off into space');
      if (v.cog) { v.cog--; const up = Math.max(front.y, back.y); if (up > (v.high ?? -1e9) + 0.1) { v.high = up; v.bestT = this.t; } }
      v.flip = !v.cog && poses(v).some(p => Math.cos(p[2]) < 0) ? v.flip + 1 : 0;
      if (v.flip > 60) return this.lose(v.name + ' tipped over');
      if (far > v.best + 0.15) { v.best = far; v.bestT = this.t; }
      if (this.t - Math.max(v.bestT, this.goAt) > 5) return this.lose(v.name + ' got stuck');
    }
    if (all) this.state = 'won';
  }
  // Only the parts of the ship that are at the bridge right now count, not the whole blue zone
  shipHits() {
    const z = shipZ(this.t), HALF = 1.4, THICK = 0.06;      // half the width of the bridge, half the thickness of a piece
    if (Math.abs(z) > 6) return false;
    return (this.hull ||= shipBoxes(this.level)).some(([x1, x2, y1, y2, z1, z2]) => z + z2 > -HALF && z + z1 < HALF
      && this.beams.some(b => (!b.side || (b.side > 0 ? z + z2 > 1.15 : z + z1 < -1.15)) && meetsBox(b.a.x, b.a.y, b.b.x, b.b.y, x1 - THICK, y1 - THICK, x2 + THICK, y2 + THICK)));
  }
  // The whole bridge is gone at once, and what was on it is thrown up. Only for show, once the level is lost
  explode() {
    this.shelf = null; this.beams = []; this.bars = []; this.lifts = []; this.kicks = []; this.pins = this.pins.filter(p => !p.closing);
    for (const v of this.vehicles) if (!v.home && v.nodes[0].x > 0 && v.nodes[0].x < this.level.gap) { v.go = false; const up = 3 + Math.random() * 4, side = Math.random() * 4 - 2, turn = Math.random() * 3 - 1.5, x = v.nodes[0].x; for (const n of v.nodes) { n.vy += up + (n.x - x) * turn; n.vx += side - (n.y - v.nodes[0].y) * turn; } }
  }
  lose(why) { this.state = 'lost'; this.reason = this.zapped ? 'A short circuit burned through the bridge. ' + why : why; }
}

// How far along its way a part of a vehicle is, as if there were no portals
const RUNUP = 14;
export const along = n => n.x - n.ox, GATE = 4.8;

// Strength of the wind at time t, from -1 to 1. Gusts come every so often, from either side in turn, and flutter
export function gustAt({ first, every, last = 1.6 }, t) {
  const i = Math.floor((t - first) / every), u = t - first - i * every; if (t < first || u > last) return 0;
  return (i % 2 ? -1 : 1) * Math.sin(Math.PI * u / last) ** 0.7 * (0.85 + 0.15 * Math.sin(u * 14));
}
export const touches = (b, [x, y]) => b.x1 === x && b.y1 === y || b.x2 === x && b.y2 === y;
export const farEnd = (b, [x, y]) => b.x1 === x && b.y1 === y ? [b.x2, b.y2] : [b.x1, b.y1];
// Which side of a split joint a piece belongs to, 1 or 2. The player's own choice is in split[2], by the piece's far end.
// Otherwise: pieces on the left are 1 and on the right 2; an upright piece goes with whatever its other end is tied to;
// at an anchor, which is always 1, every piece starts as 2 and so comes off the bank.
export function sideOf(level, beams, split, b) {
  const far = farEnd(b, split), own = split[2]?.[key(...far)]; if (own) return own;
  if (level.anchors.some(a => a[0] === split[0] && a[1] === split[1])) return 2;
  let dx = far[0] - split[0]; if (Math.abs(dx) < 0.3) dx = beams.filter(o => touches(o, far)).reduce((v, o) => v + Math.sign(farEnd(o, far)[0] - split[0]), 0) || dx;
  return dx < 0 ? 1 : 2;
}
// A boulder's launch: in the air for 2.4 s, on the road (a straight line from bank to bank) at s.x
export const ROCK = 0.32;      // radius
export const SKY = { space: 1, future: 1, void: 1 };      // ages where meteors fall instead of boulders
// How far to the side a boulder is, as a part of the way from the middle to the edge of the bridge (1 is the near side), once it has flown d metres. It starts beside the catapult
export const drift = (side, d) => { const f = Math.min(1, d / 6); return -2.54 * (1 - f) + (side || 0) * f; };
export function flight(level, s) {
  // from: [x, y] where it comes from and y the road's height at s.x, for maps with catapults and meteors in the middle
  if (s.from) { const [x, y] = s.from, T = 2.4, vx = (s.x - x) / T, vy = (s.y + ROCK - y) / T + G * T / 2; return { x, y, vx, vy, T, at: t => [x + vx * t, y + vy * t - G * t * t / 2] }; }
  const x = level.gap + 11, y = (level.yR || 0) + (SKY[level.age] ? 14 : 2), T = 2.4, land = (level.yR || 0) * s.x / level.gap + ROCK, vx = (s.x - x) / T, vy = (land - y) / T + G * T / 2;
  return { x, y, vx, vy, T, at: t => [x + vx * t, y + vy * t - G * t * t / 2] };
}
// A boulder that comes down on one side flies past pieces that are only on the other
export const misses = (boulder, piece) => !!boulder.side && !overlaps(boulder, piece);
// Where a boulder first meets this design: often a piece above the road. Time in the air and position.
export function impact(level, s, beams) {
  const f = flight(level, s), solid = beams.filter(b => !MATERIALS[b.m].rope && !misses(s, b)).map(b => ({ b, lo: Math.min(b.x1, b.x2) - ROCK, hi: Math.max(b.x1, b.x2) + ROCK, top: Math.max(b.y1, b.y2) + ROCK, low: Math.min(b.y1, b.y2) - ROCK }));
  let near = [], n = 0;      // the pieces it can reach within the next 20 steps
  for (let t = 0; t < f.T; t += 0.005) {
    const [x, y] = f.at(t); if (n++ % 20 === 0) { const X = f.at(t + 0.1)[0], a = Math.min(x, X) - 0.01, b = Math.max(x, X) + 0.01; near = solid.filter(s => s.lo <= b && s.hi >= a); }
    for (const { b, lo, hi, top, low } of near) { if (x < lo || x > hi || y > top || y < low) continue; const [cx, cy] = closest(x, y, b.x1, b.y1, b.x2, b.y2); if (Math.hypot(x - cx, y - cy) < ROCK) return { t, x, y, f }; }
  }
  const [x, y] = f.at(f.T); return { t: f.T, x, y, f };
}
// Does the line from a to b touch the box? Exact, so a thin mast is not missed
export function meetsBox(ax, ay, bx, by, x1, y1, x2, y2) {
  let from = 0, to = 1;
  for (const [p, d, lo, hi] of [[ax, bx - ax, x1, x2], [ay, by - ay, y1, y2]]) {
    if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return false; continue; }
    const s = (lo - p) / d, e = (hi - p) / d; from = Math.max(from, Math.min(s, e)); to = Math.min(to, Math.max(s, e));
  }
  return from <= to;
}

// Every joint, wheel and boulder has the same fields from the start, and so has every piece. JavaScript is several times faster that way
class Dot {
  constructor(x, y) {
    this.x = x; this.y = y; this.px = x; this.py = y; this.ox = 0; this.oy = 0; this.vx = 0; this.vy = 0; this.mass = 0; this.w = 1; this.fixed = false;
    this.gx = this.gy = this.gd = 0; this.twist = 0; this.tv = 0; this.tf = 0; this.r = undefined; this.wheel = this.big = this.touch = this.through = this.wet = this.floats = this.lone = this.open = this.tip = undefined;
    this.key = this.x0 = this.y0 = this.turn = this.grip = this.gone = this.seen = this.hit = this.side = this.sky = undefined;
  }
}
const mkNode = (x, y, more) => { const n = new Dot(x, y); if (more) for (const k in more) n[k] = more[k]; return n; };
class Piece {
  constructor(m, M, a, b, L, side, part, k, damp, dip) {
    this.a = a; this.b = b; this.L = L; this.k = k; this.c = 0; this.damp = damp; this.stress = 0; this.net = 0; this.weak = 1; this.rub = 0; this.tw = 0; this.pull = false; this.tens = M.tens; this.comp = M.comp; this.ea = M.ea; this.part = part; this.side = side;
    this.m = m; this.M = M; this.deck = isRoad(m); this.rope = !!M.rope; this.stiff = !(M.rope || M.kick || M.push || M.soft); this.dip = dip; this.whole = true; this.angle = Math.atan2(b.y - a.y, b.x - a.x); this.bend = [0, 0, 0]; this.aim = [0, 0, 0]; this.load = 0; this.show = 0;
    this.turned = 0; this.plan = this.old = this.from = this.id = this.trim = this.gone = this.seen = this.L0 = this.L1 = this.k0 = this.damp0 = undefined;
  }
}

function mkVehicle(type, x, id, V) {
  const mid = x - V.base / 2, links = [], stops = [], M = V.mass, put = ([px, py], r, more) => mkNode(mid + px, py, { r, ...more });
  const feet = V.bodies.map(b => b.feet.map(f => put(f, f[1], { wheel: true, big: true })).map((n, i) => Object.assign(n, { y: b.feet[i][1], py: b.feet[i][1] })));
  const tops = V.bodies.map(b => b.tops.map(p => put(p, 0.15))), hinge = V.hinge && put(V.hinge, 0.15), poles = V.pole && tops.map(t => t.at(-1));
  const groups = V.bodies.map((b, i) => [...feet[i], ...tops[i], ...(hinge ? [hinge] : [])]), nodes = [...feet.flat(), ...tops.flat(), ...(hinge ? [hinge] : [])];
  const join = (a, b) => links.push({ a, b, L: Math.hypot(a.x - b.x, a.y - b.y), k: M * 1500, c: M * 16 });
  groups.forEach((g, k) => { const own = g.filter(n => !k || n !== hinge); for (const n of own) n.mass += M * V.bodies[k].part / own.length; for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) join(g[i], g[j]); });
  for (const n of nodes) n.w = 1 / n.mass;
  if (poles) join(...poles);
  // A hinge turns freely up to SWING, so a team that jumps does not fold up. The distance between two points at about a right angle around it says how far it is turned
  const limit = (o, A, B) => {
    const turn = (a, b) => { const t = Math.atan2(a.y - o.y, a.x - o.x) - Math.atan2(b.y - o.y, b.x - o.x); return Math.abs(t - Math.round(t / 2 / Math.PI) * 2 * Math.PI); }; let best = null;
    for (const a of A) for (const b of B) if (a !== o && b !== o) { const t = turn(a, b); if (!best || Math.abs(t - Math.PI / 2) < Math.abs(best.t - Math.PI / 2)) best = { a, b, t }; }
    const { a, b, t } = best, p = Math.hypot(a.x - o.x, a.y - o.y), q = Math.hypot(b.x - o.x, b.y - o.y), far = u => Math.sqrt(p * p + q * q - 2 * p * q * Math.cos(u));
    stops.push({ a, b, drag: { a, b, L: 0, k: M, c: M * DRAG }, min: far(Math.max(0.05, t - SWING)), max: far(Math.min(Math.PI - 0.05, t + SWING)), k: M * 300, c: M * 8 });
  };
  if (hinge) limit(hinge, groups[0], groups[1]);
  if (poles) { limit(poles[0], groups[0], [poles[1]]); limit(poles[1], groups[1], [poles[0]]); }
  const grips = V.bodies.map((b, i) => [...b.grip, b.grip[0] === V.hinge ? hinge : feet[i][0], feet[i].at(-1)]); if (poles) grips.push([...V.pole, ...poles]);
  return { type, id, name: V.name, V, top: V.speed, nodes, groups, grips, links, stops, axles: V.axles, go: true, home: false, speed: V.speed, best: -1e9, bestT: 0, flip: 0, roll: 0, gate: null, off: [0, 0] };
}
// Holds two points between a least and a greatest distance
function stop(s) {
  const d = Math.hypot(s.b.x - s.b.ox - s.a.x + s.a.ox, s.b.y - s.b.oy - s.a.y + s.a.oy); s.drag.L = d; spring(s.drag, false); if (d >= s.min && d <= s.max) return;
  s.L = d < s.min ? s.min : s.max; spring(s, false);
}

function spring(s, rope) {
  const { a, b } = s, w = a.w + b.w;
  if (!w) return;
  const dx = b.x - b.ox - (a.x - a.ox), dy = b.y - b.oy - (a.y - a.oy), d = Math.sqrt(dx * dx + dy * dy) || 1e-6, C = d - s.L;
  if (rope && C <= 0) return;
  const nx = dx / d, ny = dy / d, al = 1 / (s.k * H * H), ga = s.c / (s.k * H);
  const dC = nx * (b.x - b.px - a.x + a.px) + ny * (b.y - b.py - a.y + a.py);
  const l = -(C + ga * dC) / ((1 + ga) * w + al);
  a.x -= nx * l * a.w; a.y -= ny * l * a.w;
  b.x += nx * l * b.w; b.y += ny * l * b.w;
}

// Keeps a piston pointing the way it was built, and steadies a platform that hangs from a winch
function guide({ p, q, ux, uy, k, c }) {
  const w = p.w + q.w; if (!w) return; const e = (q.y - p.y) * ux - (q.x - p.x) * uy, de = (q.y - q.py - p.y + p.py) * ux - (q.x - q.px - p.x + p.px) * uy, al = 1 / (k * H * H), ga = c / (k * H), l = -(e + ga * de) / ((1 + ga) * w + al);
  p.y -= ux * l * p.w; p.x += uy * l * p.w; q.y += ux * l * q.w; q.x -= uy * l * q.w;
}

// How much higher the end of a one-sided piece is than its start because the bridge twists
const lean = s => s.side ? s.side * ARM * ((s.b.twist || 0) - (s.a.twist || 0)) : 0;
// The spring of a piece on one side. It hangs off that side of its joints, so it pulls them up or down and twists them too
function springSide(s) {
  const { a, b } = s, dx = b.x - a.x, dy = b.y - a.y + lean(s), d = Math.sqrt(dx * dx + dy * dy) || 1e-6, C = d - s.L; if (s.rope && C <= 0) return;
  const nx = dx / d, ny = dy / d, z = s.side * ARM * ny, wa = a.lone ? 0 : a.w, wb = b.lone ? 0 : b.w, w = a.w + b.w + z * z * (wa + wb); if (!w) return;
  const l = -C / (w + 1 / (s.k * H * H));
  a.x -= nx * l * a.w; a.y -= ny * l * a.w; b.x += nx * l * b.w; b.y += ny * l * b.w;
  a.twist = (a.twist || 0) - z * l * wa; a.tv = (a.tv || 0) - z * l * wa / H; b.twist = (b.twist || 0) + z * l * wb; b.tv = (b.tv || 0) + z * l * wb / H;
}

// A piece's inner friction: slows its two ends down relative to each other along its length, and adds no load at rest.
// It counts towards stress (rub), so a sudden jerk or a hit still breaks things
function calm(s) {
  s.rub = 0; const { a, b } = s, dx = b.x - a.x, dy = b.y - a.y + lean(s), d = Math.sqrt(dx * dx + dy * dy); if (d < 1e-6 || s.rope && d <= s.L) return;
  const z = s.side ? s.side * ARM * dy / d : 0, wa = a.lone ? 0 : a.w, wb = b.lone ? 0 : b.w, w = a.w + b.w + z * z * (wa + wb); if (!w) return;
  const nx = dx / d, ny = dy / d, c = s.damp * H, j = ((b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (z && z * ((b.tv || 0) - (a.tv || 0)))) * c / (1 + c * w); s.rub = j / H;
  a.vx += nx * j * a.w; a.vy += ny * j * a.w; b.vx -= nx * j * b.w; b.vy -= ny * j * b.w;
  if (z) { a.tv = (a.tv || 0) + z * j * wa; b.tv = (b.tv || 0) - z * j * wb; }
}

// Height of a bent piece above the straight line between its ends, at t = 0..1
export function curve([a, b, bow], L, t) { return ((a * (1 - t) - b * t) * L + 4 * bow) * t * (1 - t); }

function closest(x, y, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return [ax + dx * t, ay + dy * t, t];
}

// Where round thing n is nearest to a surface: distance d, direction (nx, ny) away from it, position t along it
function touch(n, ax, ay, bx, by, road) {
  let [cx, cy, t] = closest(n.x, n.y, ax, ay, bx, by);
  if (road) { const h = curve(road.bend, road.L, t), dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1; cx -= dy / d * h; cy += dx / d * h; }
  const ox = n.x - cx, oy = n.y - cy, d = Math.hypot(ox, oy);
  return { d, t, nx: d > 1e-6 ? ox / d : 0, ny: d > 1e-6 ? oy / d : 1, A: null, B: null, road: null };
}
function contact(n, r, ax, ay, bx, by, A, B) { const h = touch(n, ax, ay, bx, by); return press(n, r, { ...h, A, B }, null, false); }

// Push n and the surface apart, with a driven wheel's grip. Wheels have tyres: they give a little and swallow
// the impact, so nothing is thrown back up.
function press(n, r, { d, t, nx, ny, A, B, road }, v, go) {
  const M = road && n.wheel && v ? road.M : null, shoots = M?.boost && t > 0 && t < 1, holds = n.wheel && (M?.boost ? shoots : v?.V.magnet || M?.grip);      // a booster lets go at its very end
  if (d >= r && !(holds && d < r + 0.55)) return false;
  const s = 1 - t, wa = A ? A.w * s * s : 0, wb = B ? B.w * t * t : 0, w = n.w + wa + wb;
  const push = (l, ux, uy) => {
    n.x += ux * l * n.w; n.y += uy * l * n.w;
    if (A) { A.x -= ux * l * s * A.w; A.y -= uy * l * s * A.w; B.x -= ux * l * t * B.w; B.y -= uy * l * t * B.w; }
  };
  // Magnetic wheels pull themselves and the road together
  if (M?.grip || shoots) v.cog = 30;      // for half a second its driver counts as climbing
  if (holds) push(-v.V.mass * 40 / v.axles * H * H, nx, ny);
  if (d >= r) return false;
  let l = (r - d) / w;
  if (n.wheel) {
    const k = v.V.tyre * 2500 * H * H, lag = 0.024 / H;
    let dn = (n.x - n.px) * nx + (n.y - n.py) * ny; if (A) dn -= ((A.x - A.px) * s + (B.x - B.px) * t) * nx + ((A.y - A.py) * s + (B.y - B.py) * t) * ny;
    l = Math.max(0, (r - d - lag * dn) / ((1 + lag) * w + 1 / k));
    if (road) road.load += l / H / H * 4 * t * s;
  }
  push(l, nx, ny);
  const tx = ny, ty = -nx; if (v && n.wheel) v.lean = Math.atan2(ty, tx); if (shoots && go && v.speed > 1) v.shot = [tx * M.boost, ty * M.boost, v.clock];
  let slip = (n.x - n.px) * tx + (n.y - n.py) * ty;
  if (A) slip -= ((A.x - A.px) * s + (B.x - B.px) * t) * tx + ((A.y - A.py) * s + (B.y - B.py) * t) * ty;
  if (n.wheel) slip -= (go ? shoots && v.speed > 1 ? M.boost : M?.grip ? Math.min(v.speed, M.grip) : v.speed : 0) * H;
  const lim = M?.grip ? v.V.tyre * 30 * H * H : M?.boost ? shoots ? v.V.tyre * 40 * H * H : 0 : n.wheel ? Math.min(0.9 * l, v.V.tyre * 7 * H * H) : 0.4 * l;
  push(Math.max(-lim, Math.min(lim, -slip / w)), tx, ty);
  return true;
}
