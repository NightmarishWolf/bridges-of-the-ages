// Vehicles of the Iron Age and later. Each builder draws into kit k and places moving parts with put().
// Vehicles with several bodies call k = body(n) before drawing the next one.
import * as THREE from '../vendor/three.module.min.js';
import { garage, shade } from './models.js';

const cyl = (r, R, h, n = 8) => new THREE.CylinderGeometry(r, R, h, n), WOOD = 0x7a5232, IRON = 0x4d525a, GOLD = 0xe2b144;
const axles = (V, wheel, put, wheels, w, color, z, spokes, skip = 0) => { const n = V.axles || 2; for (let i = skip; i < n; i++) for (const s of [-1, 1]) put(wheel(V.r, w, color, spokes), V.base / 2 - V.base * i / (n - 1), V.r, s * z, wheels); };
const drive = (V, wheel, put, wheels, w, color, z, b) => { for (const [x, r] of V.bodies[b].feet) for (const s of [-1, 1]) put(wheel(r, w, color), x, r, s * z, wheels); };      // the wheels of one body

garage.ram = ({ k, V, put, wheel, wheels, person }) => {
  axles(V, wheel, put, wheels, 0.22, 0x8a6542, 0.85);
  for (const z of [-0.7, 0.7]) { k.rod(WOOD, [-2.1, 0.6, z], [2.1, 0.6, z], 0.1); for (const x of [-1.7, 0, 1.7]) k.rod(WOOD, [x, 0.6, z], [x, 1.6, z], 0.08); }
  for (const s of [-1, 1]) k.box(0x8a4a30, [4.3, 0.09, 1.1], [0, 1.88, s * 0.47], [s * 0.62, 0, 0]);
  k.box(0xb3392c, [4.4, 0.1, 0.2], [0, 2.2, 0]);
  k.rod(shade(WOOD, 1.25), [-2, 1.05, 0], [2.2, 1.05, 0], 0.17); k.add(new THREE.ConeGeometry(0.26, 0.6, 6), IRON, [2.45, 1.05, 0], [0, 0, -Math.PI / 2]);
  for (const x of [-1.2, 1.1]) k.rod(0xc9b183, [x, 1.05, 0], [x, 2.1, 0], 0.03);
  person(k, -0.6, 0.35, 0.42, 0xb3392c); person(k, 0.5, 0.35, -0.42, 0xb3392c);
};
garage.knight = ({ k, put, legs, horse, person, V }) => {
  horse(0, 0xe6e0d4, 0x8f8574); const P = 0x7a2f8f;
  k.box(P, [1.1, 0.62, 0.72], [-0.15, 1.05, 0]); k.box(GOLD, [1.12, 0.08, 0.74], [-0.15, 0.78, 0]);
  person(k, -0.05, 1.42, 0, 0xaeb4bc, { sit: true }); k.ball(0xaeb4bc, 0.19, [-0.04, 2.12, 0], [1, 1.1, 1]); k.box(P, [0.3, 0.12, 0.05], [-0.16, 2.29, 0]);
  k.rod(0xd9c39a, [-0.7, 1.7, 0.3], [1.35, 1.8, 0.3], 0.045, 0.02); k.box(P, [0.06, 0.45, 0.38], [0.18, 1.75, -0.3]); k.box(GOLD, [0.07, 0.4, 0.07], [0.19, 1.75, -0.3]);
};
garage.coach = ({ k, body, V, put, wheel, wheels, horse, person }) => {
  const x = -V.base / 2; horse(V.base / 2 - 0.1, 0x3d2a20, 0x1d130d); k = body(1);
  for (const [dx, r] of [[-0.6, 1], [0.8, 0.8]]) for (const s of [-1, 1]) put(wheel(V.r * r, 0.1, GOLD, true), x + dx, V.r * r, s * 0.72, wheels);
  k.box(0x7a2f8f, [1.5, 1, 1.05], [x + 0.05, 1.25, 0]); k.box(GOLD, [1.6, 0.08, 1.12], [x + 0.05, 0.78, 0]); k.box(shade(0x7a2f8f, 0.8), [1.65, 0.14, 1.15], [x + 0.05, 1.8, 0]); k.box(GOLD, [1.62, 0.06, 1.12], [x + 0.05, 1.7, 0]);
  for (const s of [-1, 1]) { k.box(0xbfe3ee, [0.5, 0.45, 0.04], [x + 0.05, 1.38, s * 0.54]); for (const d of [-0.7, 0.8]) k.ball(GOLD, 0.09, [x + d, 1.95, s * 0.48]); }
  k.add(cyl(0.22, 0.14, 0.2, 6), GOLD, [x + 0.05, 1.97, 0]); k.ball(0xb3392c, 0.12, [x + 0.05, 2.12, 0]);
  k.box(WOOD, [0.5, 0.12, 0.8], [x + 1.05, 1, 0]); person(k, x + 1.05, 1.02, 0, 0xb3392c, { sit: true }); k = body(2); k.rod(WOOD, [x + 1, 0.8, 0], [V.base / 2, 1.1, 0], 0.05); k.rod(GOLD, [x + 1, 0.8, -0.16], [x + 1, 0.8, 0.16], 0.08); k.rod(GOLD, [V.base / 2, 1.1, -0.34], [V.base / 2, 1.1, 0.34], 0.05);
};
garage.cannon = ({ k, body, V, put, wheel, wheels, horse, person }) => {
  const x = -V.base / 2; horse(V.base / 2 - 0.1, 0x7a5636, 0x2a1b12); k = body(1); for (const s of [-1, 1]) put(wheel(V.r, 0.14, 0xa87b4c, true), x, V.r, s * 0.68, wheels);
  k.box(0x8a5a34, [1.7, 0.2, 0.75], [x - 0.05, 0.7, 0]); for (const s of [-1, 1]) k.box(0x7a4a2c, [1.25, 0.36, 0.12], [x, 0.92, s * 0.34]);
  k.rod(0x2d3036, [x - 0.6, 1.1, 0], [x + 1.15, 1.32, 0], 0.27, 0.19, 10); k.rod(0x2d3036, [x + 1.05, 1.3, 0], [x + 1.22, 1.33, 0], 0.24, 0.24, 10); k.ball(0x2d3036, 0.2, [x - 0.68, 1.08, 0]); for (const d of [-0.25, 0.4]) k.rod(GOLD, [x + d, 1.15 + d * 0.12, 0], [x + d + 0.07, 1.16 + d * 0.12, 0], 0.26, 0.26, 10);
  for (let i = 0; i < 4; i++) k.ball(0x2d3036, 0.13, [x - 0.85 + (i % 2) * 0.24, 0.9 + (i >> 1) * 0.2, i % 2 ? 0.12 : -0.12]);
  k.rod(WOOD, [x + 0.7, 0.72, 0], [V.base / 2, 1.1, 0], 0.05); k.rod(IRON, [V.base / 2, 1.1, -0.34], [V.base / 2, 1.1, 0.34], 0.06); person(k, x - 0.75, 0.8, -0.3, 0x14706f);
};
garage.treasure = ({ k, body, V, put, wheel, wheels, horse, person }) => {
  const x = -V.base / 2; horse(V.base / 2 - 0.1, 0xe6dccb, 0x8f8574); k = body(1); for (const dx of [-0.65, 0.7]) for (const s of [-1, 1]) put(wheel(V.r * 0.9, 0.12, 0xa87b4c, true), x + dx, V.r * 0.9, s * 0.72, wheels);
  k.box(0x8a5a34, [2, 0.16, 1.15], [x, 0.78, 0]); for (const s of [-1, 1]) k.box(0x7a4a2c, [2, 0.24, 0.07], [x, 0.96, s * 0.55]);
  k.box(0x6b3f24, [1.2, 0.6, 0.85], [x - 0.15, 1.15, 0]); for (const d of [-0.6, 0, 0.6]) k.box(GOLD, [0.09, 0.62, 0.88], [x - 0.15 + d * 0.92, 1.15, 0]);
  k.add(new THREE.CylinderGeometry(0.44, 0.44, 1.2, 10, 1, false, 0, Math.PI), 0x7f4c2b, [x - 0.15, 1.62, -0.4], [Math.PI / 2 - 0.5, 0, Math.PI / 2]);
  for (let i = 0; i < 16; i++) k.ball(i % 5 ? GOLD : [0xd8432f, 0x35a8d8, 0x4fb86a][i % 3], 0.12, [x - 0.62 + (i % 6) * 0.19, 1.48 + ((i * 7) % 5) * 0.05, -0.28 + (i % 4) * 0.19], [1, 0.7, 1], undefined, 0);
  person(k, x + 0.78, 0.98, 0, 0xc8352d, { sit: true }); k.box(0x26282c, [0.42, 0.09, 0.42], [x + 0.78, 1.72, 0]); k = body(2); k.rod(WOOD, [x + 0.95, 0.82, 0], [V.base / 2, 1.1, 0], 0.05); k.rod(GOLD, [x + 0.95, 0.82, -0.16], [x + 0.95, 0.82, 0.16], 0.08); k.rod(GOLD, [V.base / 2, 1.1, -0.34], [V.base / 2, 1.1, 0.34], 0.05);
};
garage.loco = ({ k, V, put, wheel, wheels, g }) => {
  axles(V, wheel, put, wheels, 0.14, 0xa8322a, 0.66, true); const D = 0x2f5d4a;
  k.box(0x26282c, [3.5, 0.22, 1.1], [0, 0.72, 0]); k.add(cyl(0.48, 0.48, 2.2, 12), D, [0.55, 1.27, 0], [0, 0, Math.PI / 2]);
  for (const x of [-0.2, 0.5, 1.2]) k.add(cyl(0.5, 0.5, 0.08, 12), GOLD, [x, 1.27, 0], [0, 0, Math.PI / 2]); k.add(cyl(0.5, 0.5, 0.14, 12), 0x26282c, [1.7, 1.27, 0], [0, 0, Math.PI / 2]);
  k.add(cyl(0.2, 0.13, 0.6), 0x26282c, [1.35, 1.98, 0]); k.add(cyl(0.24, 0.2, 0.1), GOLD, [1.35, 2.27, 0]); k.ball(GOLD, 0.21, [0.45, 1.76, 0]);
  k.box(D, [1.05, 0.75, 1.15], [-1.15, 1.15, 0]); for (const a of [-1.6, -0.72]) for (const s of [-1, 1]) k.box(D, [0.12, 0.75, 0.12], [a, 1.8, s * 0.5]); k.box(0x26282c, [1.3, 0.1, 1.3], [-1.15, 2.2, 0]);
  k.box(0xa8322a, [0.12, 0.26, 1.2], [1.78, 0.68, 0]); k.add(cyl(0.05, 0.42, 0.45, 4), 0x4d525a, [1.72, 0.36, 0], [0, Math.PI / 4, 0]); k.ball(0xfff0b8, 0.13, [1.8, 1.55, 0]);
  g.userData.chimney = [1.35, 2.35];
};
garage.wagon = ({ k, V, put, wheel, wheels, id }) => {
  axles(V, wheel, put, wheels, 0.14, 0x3a3d42, 0.66, true);
  if (id % 2) { k.box(0x5a4030, [2.7, 0.2, 1.1], [0, 0.62, 0]); for (const s of [-1, 1]) k.box(0x7a5232, [2.7, 0.6, 0.08], [0, 1, s * 0.55]); for (const x of [-1.32, 1.32]) k.box(0x7a5232, [0.08, 0.6, 1.1], [x, 1, 0]); for (let i = 0; i < 9; i++) k.ball(0x26262a, 0.32, [-1 + (i % 5) * 0.5, 1.25 + (i % 3) * 0.08, (i % 2 - 0.5) * 0.45], 1, [i, i, 0], 0); }
  else { k.box(0x26282c, [2.7, 0.2, 1.1], [0, 0.62, 0]); k.box(0x9c3b22, [2.6, 0.85, 1.15], [0, 1.12, 0]); k.box(0xf0e0b8, [2.62, 0.08, 1.17], [0, 1.05, 0]); k.box(0x4d4a48, [2.75, 0.14, 1.28], [0, 1.62, 0]); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) k.box(0xfbe3a0, [0.4, 0.35, 0.03], [-0.95 + i * 0.63, 1.32, s * 0.58]); }
};
garage.tram = ({ k, V, put, wheel, wheels, id, person }) => {
  axles(V, wheel, put, wheels, 0.14, 0x3a3d42, 0.6); const c = [0xb0331f, 0x2f6f5c, 0xd99a2b][id % 3], C = 0xf6e6c2;
  k.box(0x33302f, [4.2, 0.24, 1.1], [0, 0.48, 0]); k.box(c, [4.7, 0.62, 1.4], [0, 0.88, 0]); k.box(0xe2b144, [4.72, 0.06, 1.42], [0, 1.2, 0]); k.box(0xffe39a, [3.9, 0.62, 1.26], [0, 1.52, 0]); for (let i = 0; i < 8; i++) for (const s of [-1, 1]) k.box(C, [0.12, 0.66, 0.1], [-2.02 + i * 0.577, 1.52, s * 0.64]);
  for (const x of [-2.28, 2.28]) for (const s of [-1, 1]) k.box(C, [0.1, 0.66, 0.1], [x, 1.52, s * 0.62]); k.box(C, [4.8, 0.14, 1.5], [0, 1.9, 0]); k.box(c, [3.6, 0.2, 0.9], [0, 2.06, 0]); k.box(C, [3.7, 0.07, 1], [0, 2.2, 0]);
  k.rod(0x33302f, [-0.5, 2.24, 0], [0.45, 2.75, 0], 0.045); k.rod(0x33302f, [0.45, 2.75, -0.3], [0.45, 2.75, 0.3], 0.04); k.ball(0xfff3c4, 0.17, [2.37, 0.95, 0], 1, undefined, 1); person(k, 2, 0.75, 0, 0x2f3d6a);
};
garage.flivver = ({ k, V, put, wheel, wheels, id, person }) => {
  axles(V, wheel, put, wheels, 0.12, 0xd8c08a, 0.62, true); const c = [0x26282c, 0x1f4f66, 0x7c2012, 0x3f5a34][id % 4];
  k.box(0x26282c, [2.4, 0.1, 0.8], [0, 0.5, 0]); k.box(c, [0.85, 0.42, 0.72], [0.72, 0.78, 0]); k.box(c, [1.3, 0.5, 1.05], [-0.42, 0.8, 0]); k.box(0xe2b144, [0.07, 0.46, 0.66], [1.17, 0.8, 0]); k.box(0x26282c, [1.45, 0.09, 1.15], [-0.4, 1.66, 0]);
  for (const x of [-1, 0.22]) for (const s of [-1, 1]) k.rod(0x26282c, [x, 1, s * 0.5], [x, 1.64, s * 0.5], 0.035); k.box(0xbfe0e8, [0.04, 0.5, 0.95], [0.24, 1.32, 0]); for (const s of [-1, 1]) { k.ball(0xfff3c4, 0.13, [1.18, 0.98, s * 0.42], 1, undefined, 1); for (const x of [-V.base / 2, V.base / 2]) k.box(c, [0.85, 0.07, 0.22], [x, 0.9, s * 0.62]); k.box(0x33302f, [1, 0.06, 0.2], [0, 0.48, s * 0.6]); }
  person(k, -0.2, 0.72, 0, [0xd99a2b, 0x7a2f8f, 0x2f6f5c][id % 3], { sit: true });
};
garage.van = ({ k, V, put, wheel, wheels, id }) => {
  axles(V, wheel, put, wheels, 0.14, 0xb0331f, 0.62, true); const c = id % 2 ? 0x2f6f8f : 0xf6f1e4, t = id % 2 ? 0xf6f1e4 : 0x2f6f8f;
  k.box(0x26282c, [3, 0.12, 0.85], [0, 0.52, 0]); k.box(c, [2.1, 1.25, 1.3], [-0.6, 1.25, 0]); k.box(t, [2.12, 0.22, 1.32], [-0.6, 1.15, 0]); k.box(c, [2.75, 0.1, 1.4], [-0.3, 1.95, 0]); k.box(t, [0.75, 0.5, 0.75], [1.15, 0.85, 0]); k.box(0xe2b144, [0.07, 0.5, 0.7], [1.55, 0.87, 0]);
  k.box(0xbfe0e8, [0.04, 0.6, 1.1], [0.85, 1.55, 0]); for (const s of [-1, 1]) { k.rod(c, [0.85, 1.1, s * 0.6], [0.95, 1.92, s * 0.6], 0.04); k.ball(0xfff3c4, 0.13, [1.55, 1.08, s * 0.42], 1, undefined, 1); k.rod(0xffffff, [-0.95, 1.35, s * 0.67], [-0.95, 1.6, s * 0.67], 0.1); k.rod(0xffffff, [-0.95, 1.6, s * 0.67], [-0.95, 1.74, s * 0.67], 0.06); }
};
garage.car = ({ k, V, put, wheel, wheels, id }) => {
  axles(V, wheel, put, wheels, 0.2, 0x2a2c30, 0.58); const c = [0xe2553c, 0xf2b632, 0x3d8fd0, 0xf0f0ea][id % 4];
  k.box(c, [2.4, 0.42, 1.2], [0, 0.58, 0]); k.box(c, [1.25, 0.08, 1], [-0.12, 1.2, 0]); k.box(0x9fd0e4, [1.3, 0.4, 1.02], [-0.12, 0.96, 0]); for (const x of [-0.72, 0.48]) for (const s of [-1, 1]) k.rod(c, [x + (x > 0 ? 0.1 : -0.06), 0.78, s * 0.52], [x, 1.2, s * 0.48], 0.045);
  for (const s of [-1, 1]) { k.box(0xfff3c4, [0.05, 0.13, 0.24], [1.21, 0.64, s * 0.4]); k.box(0xb3221a, [0.05, 0.12, 0.22], [-1.21, 0.64, s * 0.42]); }
};
garage.bus = ({ k, V, put, wheel, wheels }) => {
  axles(V, wheel, put, wheels, 0.24, 0x2a2c30, 0.62); const c = 0xf2b632;
  k.box(c, [4.4, 0.75, 1.35], [-0.05, 0.85, 0]); k.box(0x7fb8d0, [4.35, 0.6, 1.32], [-0.05, 1.5, 0]); k.box(c, [4.4, 0.32, 1.35], [-0.05, 1.95, 0]); k.box(0x26282c, [4.42, 0.07, 1.37], [-0.05, 1, 0]);
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) k.box(c, [0.1, 0.62, 0.06], [-2.1 + i * 0.68, 1.5, s * 0.66]); for (const s of [-1, 1]) k.box(0xfff3c4, [0.05, 0.16, 0.26], [2.16, 0.72, s * 0.45]);
};
garage.truck = ({ k, body, V, put, wheel, wheels, id }) => {
  drive(V, wheel, put, wheels, 0.26, 0x2a2c30, 0.6, 0); const c = id % 2 ? 0x3d8fd0 : 0xd8432f;
  k.box(0x3a3d42, [2.75, 0.2, 0.9], [1.15, 0.6, 0]); k.add(cyl(0.34, 0.4, 0.14, 10), 0x26282c, [0.2, 0.76, 0]); k.box(c, [1.25, 1.3, 1.3], [1.9, 1.35, 0]); k.box(0x9fd0e4, [0.1, 0.5, 1.12], [2.5, 1.6, 0]); for (const s of [-1, 1]) { k.box(0x9fd0e4, [0.5, 0.45, 0.04], [2.05, 1.6, s * 0.65]); k.box(0xfff3c4, [0.05, 0.16, 0.24], [2.54, 0.95, s * 0.45]); }
  k = body(1); drive(V, wheel, put, wheels, 0.26, 0x2a2c30, 0.6, 1); k.box(0x3a3d42, [1.9, 0.18, 0.8], [-1.6, 0.76, 0]); k.box(0xeef0f0, [3.4, 1.42, 1.4], [-0.85, 1.59, 0]); k.box(c, [3.42, 0.25, 1.42], [-0.85, 1.35, 0]);
};
garage.rover = ({ k, V, put, wheel, wheels, person }) => {
  axles(V, wheel, put, wheels, 0.3, 0x5a6072, 0.78); const c = 0xeef1f8;
  k.box(c, [2.7, 0.3, 1.1], [0, 0.72, 0]); k.box(0xf08a3c, [2.72, 0.09, 1.12], [0, 0.72, 0]); k.ball(0x6fd8ee, 0.55, [0.65, 1.0, 0], [1.05, 0.95, 0.9]); k.box(c, [1.2, 0.45, 1], [-0.6, 1.05, 0]);
  k.rod(0x9aa3b5, [-1, 1.2, 0.3], [-1, 1.7, 0.3], 0.03); k.ball(c, 0.2, [-1, 1.68, 0.3], [0.45, 1, 1]); k.box(0x2f4f9c, [0.9, 0.04, 1.3], [-0.45, 1.34, 0], [0, 0, 0.1]); k.ball(0x35e0c2, 0.08, [1.35, 0.8, 0]);
};
garage.hauler = ({ k, body, V, put, wheel, wheels }) => {
  drive(V, wheel, put, wheels, 0.34, 0x5a6072, 0.8, 0); const c = 0xeef1f8;
  k.box(0x8f9bb8, [2.3, 0.22, 1.1], [1.55, 0.66, 0]); k.box(c, [0.95, 0.95, 1.2], [2.25, 1.3, 0]); k.box(0x6fd8ee, [0.1, 0.42, 1.02], [2.74, 1.45, 0]); k.box(0x35e0c2, [2.32, 0.07, 1.12], [1.55, 0.66, 0]); k.add(cyl(0.34, 0.4, 0.14, 10), 0x35e0c2, [0.7, 0.82, 0]);
  k = body(1); drive(V, wheel, put, wheels, 0.34, 0x5a6072, 0.8, 1); k.box(0x8f9bb8, [3.9, 0.14, 1.2], [-0.8, 0.95, 0]);
  k.add(cyl(0.52, 0.52, 3, 10), c, [-0.75, 1.5, 0], [0, 0, Math.PI / 2]); k.add(new THREE.ConeGeometry(0.52, 0.9, 10), 0xe2553c, [1.18, 1.5, 0], [0, 0, -Math.PI / 2]); k.add(cyl(0.35, 0.5, 0.4, 10), 0x555c70, [-2.4, 1.5, 0], [0, 0, -Math.PI / 2]);
  for (const x of [-1.6, -0.1]) { k.box(0xf08a3c, [0.14, 1.12, 1.12], [x, 1.45, 0]); } for (const [a, b] of [[0.75, 0], [0, 0.65], [0, -0.65]]) k.box(0xe2553c, [0.7, a ? 0.5 : 0.08, b ? 0.45 : 0.08], [-2, 1.5 + a * 0.75, b]);
};
// Hover traffic glides on glowing pads instead of wheels
const pads = (k, V, c = 0x8ffcff) => { for (const x of [-V.base / 2, V.base / 2]) for (const s of [-1, 1]) { k.add(cyl(0.34, 0.22, 0.16, 10), 0x5b63b8, [x, 0.34, s * 0.55]); k.add(cyl(0.24, 0.1, 0.2, 10), c, [x, 0.17, s * 0.55]); } };
garage.pod = ({ k, V, id }) => {
  pads(k, V); const c = [0xff6f91, 0xffc145, 0x3fc9b8, 0xf4f7fa][id % 4];
  k.ball(c, 0.62, [0, 0.72, 0], [2.1, 0.55, 1.05], undefined, 2); k.ball(0x9fe8f4, 0.55, [0.1, 1.02, 0], [1.35, 0.85, 0.85], undefined, 2); k.box(0xffffff, [2.3, 0.06, 1.34], [0, 0.66, 0]);
  for (const s of [-1, 1]) { k.box(c, [0.7, 0.34, 0.06], [-0.95, 1.02, s * 0.5], [0, 0, 0.5]); k.ball(0xfff6d0, 0.1, [1.2, 0.74, s * 0.34], 1, undefined, 1); } k.box(0xff5fc8, [0.06, 0.1, 0.8], [-1.28, 0.74, 0]);
};
garage.glider = ({ k, V, id }) => {
  pads(k, V); const W = 0xf4f7fa, c = [0x0b9aa2, 0xff6f91, 0x5b63b8][id % 3];
  k.box(0x5b63b8, [4, 0.18, 1.1], [0, 0.5, 0]); k.add(cyl(0.66, 0.66, id ? 4.2 : 3, 12), W, [id ? 0 : -0.6, 1.16, 0], [0, 0, Math.PI / 2], [1, 1, 1]); if (!id) k.ball(W, 0.66, [0.9, 1.16, 0], [2, 1, 1], undefined, 2);
  k.box(c, [id ? 4.22 : 3.4, 0.2, 1.36], [id ? 0 : -0.42, 0.92, 0]); for (const s of [-1, 1]) k.box(0x7fe3f0, [id ? 3.7 : 2.9, 0.34, 0.06], [id ? 0 : -0.5, 1.32, s * 0.63]); if (!id) k.ball(0x7fe3f0, 0.5, [1.25, 1.34, 0], [1.4, 0.6, 1], undefined, 2);
  k.box(c, [id ? 3.6 : 2.6, 0.12, 0.3], [id ? 0 : -0.7, 1.83, 0]); if (!id) k.ball(0xfff6d0, 0.12, [2.12, 1.02, 0], 1, undefined, 1);
};
garage.robot = ({ k, V, put, leg, legs, id }) => {
  const W = 0xe9eef4, D = 0x4a5198, c = id % 2 ? 0xffc145 : 0xff6f91, y = 1.75;
  for (const [s, ph] of [[-1, 0], [1, Math.PI]]) { put(leg(D, y, 0.24, W), 0, y, s * 0.42, legs, ph); k.ball(W, 0.34, [0, y, s * 0.42]); }
  k.box(D, [0.8, 0.4, 1], [0, y + 0.18, 0]); k.box(W, [1.15, 1.25, 1.35], [0, y + 1.05, 0]); k.box(c, [1.2, 0.3, 1.4], [0, y + 1.5, 0]); k.add(cyl(0.3, 0.3, 0.12, 12), 0x8ffcff, [0.6, y + 0.95, 0], [0, 0, Math.PI / 2]);
  k.box(W, [0.8, 0.62, 0.8], [0.12, y + 2.1, 0]); k.box(0x26305c, [0.1, 0.26, 0.66], [0.52, y + 2.14, 0]); for (const s of [-0.17, 0.17]) k.ball(0x8ffcff, 0.085, [0.57, y + 2.14, s], 1, undefined, 1); k.rod(D, [0, y + 2.4, 0], [0, y + 2.6, 0], 0.03); k.ball(c, 0.07, [0, y + 2.6, 0]);
  for (const [s, ph] of [[-1, Math.PI], [1, 0]]) { k.ball(c, 0.36, [0, y + 1.45, s * 0.88]); put(leg(W, 1.35, 0.2, D), 0, y + 1.35, s * 0.92, legs, ph); }
};
