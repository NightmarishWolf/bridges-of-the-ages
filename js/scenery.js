// The look of each age: colours, and what stands around the river.
// grass, path, rock, sand and strata paint the ground; hill is how tall the hills grow.
import * as THREE from '../vendor/three.module.min.js';
import { props, shade } from './models.js';

export const LOOK = {
  stone: {
    sky: ['#5fa8c9', '#a9d3d4', '#f6e3bd'], fog: 0xe6dcc0, sun: 0xfff0cf, ambient: [0xcfe6ee, 0x8d7a55],
    grass: 0x9bb355, path: 0xc7a26b, rock: 0xa9825c, sand: 0xc9ad7c, water: 0x3fa3b0, flag: 0xc8552d,
    strata: [0x8a6a48, 0xb38a5e, 0x9a7350, 0xc49c6c, 0x84644a, 0xa67d57], hill: 9, trees: ['pine', 'pine', 'pine', 'palm', 'bush', 'rock'],
  },
  bronze: {
    sky: ['#3f8fc4', '#8fc6dc', '#fbe9cc'], fog: 0xefe2c8, sun: 0xfff3dc, ambient: [0xd6ecf5, 0xa08a62],
    grass: 0xc2b56a, path: 0xe0c795, rock: 0xd6b98a, sand: 0xe4cf9f, water: 0x2f8fb8, flag: 0x2f6f8f,
    strata: [0xcaa877, 0xe6cfa0, 0xd3b181, 0xefdcb4, 0xc29d6d, 0xdcbf8e], hill: 6, trees: ['cypress', 'cypress', 'olive', 'olive', 'bush', 'rock'],
  },
  iron: {
    sky: ['#6c93ad', '#a8c0c8', '#e9dcc6'], fog: 0xd3d3c8, sun: 0xffe9cc, ambient: [0xcbdbe4, 0x77705c],
    grass: 0x87994f, path: 0xb7ab94, rock: 0x8b8680, sand: 0xa89c86, water: 0x4b8a93, flag: 0xa8231f,
    strata: [0x6f665b, 0x8c8376, 0x7b7266, 0x9c9284, 0x665e55, 0x877c6d], hill: 10, trees: ['pine', 'pine', 'pine', 'bush', 'rock', 'rock'],
  },
  medieval: {
    sky: ['#4f9bd0', '#a5d2e2', '#f3ecd0'], fog: 0xdbe5d2, sun: 0xfff2d2, ambient: [0xd4eaf3, 0x7f8a58],
    grass: 0x7fb24b, path: 0xc9b183, rock: 0x9c9a92, sand: 0xc2b48e, water: 0x3c93b5, flag: 0x7a2f8f,
    strata: [0x7b6248, 0x977b5a, 0x8a8478, 0xa79f8f, 0x745c45, 0x93866f], hill: 7, trees: ['oak', 'oak', 'oak', 'bush', 'bush', 'rock'],
  },
  sail: {
    sky: ['#2f93c9', '#86d0dc', '#fbe6b8'], fog: 0xdff0e6, sun: 0xfff1cc, ambient: [0xd2f0f5, 0x9a8f5c],
    grass: 0x8cbf4f, path: 0xead7a2, rock: 0xb09a7c, sand: 0xf0dfae, water: 0x1fb0b8, flag: 0x14706f,
    strata: [0xc9a878, 0xe6cd98, 0xd6b986, 0xf0dcae, 0xbb996b, 0xdcc391], hill: 6, trees: ['coco', 'coco', 'coco', 'palm', 'bush', 'rock'],
  },
  steam: {
    sky: ['#8c98a0', '#c2bfb0', '#efcf9f'], fog: 0xd8c6a6, sun: 0xffdcae, ambient: [0xd9d6cc, 0x7b6a50],
    grass: 0xa0a052, path: 0x8d8478, rock: 0x86766a, sand: 0xa8926f, water: 0x5d8f86, flag: 0x9c3b22,
    strata: [0x5d4a3d, 0x7f6550, 0x3d3632, 0x927559, 0x6b5545, 0x4a403a], hill: 7, trees: ['oak', 'pine', 'bush', 'rock'],
  },
  electric: {
    sky: ['#33406f', '#a9749a', '#ffc07c'], fog: 0xcfa08f, sun: 0xffc992, ambient: [0xc3b8dc, 0x86685a],
    grass: 0x7d9356, path: 0x75706c, rock: 0x8c7a78, sand: 0xa48f7c, water: 0x3f6f98, flag: 0xb0331f,
    strata: [0x6a4a42, 0x8a6256, 0x574046, 0x9c7564, 0x7a564c, 0x4d3a40], hill: 5, trees: ['oak', 'oak', 'bush', 'gaslamp', 'bush'],
  },
  modern: {
    sky: ['#3d8fd6', '#9accea', '#eef0e4'], fog: 0xdde7ea, sun: 0xfff6e4, ambient: [0xdcecf6, 0x80896c],
    grass: 0x88bd63, path: 0x5b6066, rock: 0xa9a49a, sand: 0xc6bda6, water: 0x2f9ac0, flag: 0xf0a020,
    strata: [0x8f7b66, 0xab957b, 0x9d8870, 0xbba68b, 0x857260, 0xa59078], hill: 4, trees: ['oak', 'oak', 'oak', 'bush'],
  },
  space: {
    sky: ['#0b0a24', '#241a4d', '#6a3f7d'], fog: 0x4c356b, sun: 0xffe9ff, ambient: [0xa9a4e8, 0x5c4a7a], stars: true,
    grass: 0xa28cb8, path: 0xd8dcea, rock: 0x7d6a98, sand: 0x8a76a6, water: 0x35e0c2, glow: 0.45, flag: 0x35e0c2,
    strata: [0x584a78, 0x75639a, 0x665489, 0x8874aa, 0x4d406c, 0x6f5d93], hill: 8, trees: ['crystal', 'crystal', 'rock', 'rock', 'crater'],
  },
  future: {
    sky: ['#2f58b0', '#86bdf0', '#ffd6e6'], fog: 0xe3cfe6, sun: 0xfff0e0, ambient: [0xd9e6ff, 0x9a7a90],
    grass: 0x4fc2a6, path: 0xe4eef2, rock: 0xd98a7c, sand: 0xe8a890, water: 0x9a63e6, glow: 0.3, flag: 0x0b9aa2,
    strata: [0xb85f6e, 0xd97f78, 0xc66c74, 0xe89a86, 0xa8566c, 0xd0757a], hill: 7, trees: ['glowcap', 'glowcap', 'coil', 'coil', 'bulbs', 'prism'],
  },
  void: {
    sky: ['#04020c', '#130726', '#3b1248'], fog: 0x170a26, sun: 0xe9d4ff, ambient: [0x9f8fd6, 0x4a2f63], stars: true,
    grass: 0x4a3f6b, path: 0x8f84b0, rock: 0x4b4068, sand: 0x3a3056, water: 0x7a2bd6, glow: 0.55, flag: 0xff8a3c,
    strata: [0x2c2444, 0x3d325c, 0x342a50, 0x473a69, 0x261f3c, 0x3a2f57], hill: 9, trees: ['crystal', 'rock', 'shard', 'shard', 'dead'], jag: true,
  },
};

// What stands on an island that belongs to an age, and its sizes
export const LANDMARK = (age, W) => { const [f, ...a] = { stone: ['trilith', 1.1], bronze: ['temple', Math.min(1, W / 8)], iron: ['tower', 1.25], medieval: ['castle', Math.min(1.05, W / 8)], sail: ['lighthouse', 1.15], steam: ['factory', Math.min(1.05, W / 7)], electric: ['deco', 3.4, 13], modern: ['block', 3.4, 12], space: ['rocket', 1.25], future: ['needle', 2.4, 12], void: ['clock', 1] }[age]; return [f, a]; };

const box = (k, c, s, a, r) => k.box(c, s, a, r), cyl = (r, R, h, n = 7) => new THREE.CylinderGeometry(r, R, h, n);
Object.assign(props, {
  oak(k, x, y, z, s, R) { const c = shade(0x6b9c3e, 0.85 + R() * 0.35); k.rod(0x6b4a30, [x, y, z], [x, y + 1.3 * s, z], 0.17 * s, 0.12 * s, 5); for (const [a, b, d, r] of [[0, 2, 0, 1], [-0.6, 1.6, 0.3, 0.65], [0.6, 1.7, -0.1, 0.7]]) k.ball(shade(c, 0.94 + R() * 0.14), r * s, [x + a * s, y + b * s, z + d * s], [1, 0.9, 1], [0, R() * 3, 0]); },
  crystal(k, x, y, z, s, R) { for (let i = 0; i < 4; i++) { const h = (0.8 + R() * 1.7) * s; k.add(new THREE.ConeGeometry(0.22 * s, h, 5), [0x7ff0dc, 0xb79bff, 0x5cc8ff][i % 3], [x + (R() - 0.5) * 0.7 * s, y + h * 0.42, z + (R() - 0.5) * 0.7 * s], [(R() - 0.5) * 0.7, R() * 3, (R() - 0.5) * 0.7]); } },
  crater(k, x, y, z, s, R) { for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; k.ball(shade(0x8f7ba8, 0.9 + R() * 0.2), 0.42 * s, [x + Math.cos(a) * 1.3 * s, y + 0.05, z + Math.sin(a) * 1.3 * s], [1.2, 0.6, 1], [0, a, 0], 0); } },
  tower(k, x, y, z, s) { const W = 0x7d5a3a; box(k, W, [1.7 * s, 2.6 * s, 1.7 * s], [x, y + 1.2 * s, z]); box(k, shade(W, 1.2), [2.2 * s, 0.25 * s, 2.2 * s], [x, y + 2.55 * s, z]); for (const a of [-1, 1]) for (const b of [-1, 1]) k.rod(W, [x + a * 0.95 * s, y + 2.6 * s, z + b * 0.95 * s], [x + a * 0.95 * s, y + 3.7 * s, z + b * 0.95 * s], 0.08); k.add(new THREE.ConeGeometry(1.75 * s, 0.9 * s, 4), 0x9c4a30, [x, y + 4.1 * s, z], [0, Math.PI / 4, 0]); },
  palisade(k, x, y, z, n) { for (let i = 0; i < n; i++) k.add(cyl(0.02, 0.19, 0.35, 5), 0x8a6542, [x + i * 0.36, y + 1.7, z]).add(cyl(0.18, 0.2, 1.7, 5), i % 2 ? 0x7d5a3a : 0x86623f, [x + i * 0.36, y + 0.7, z]); },
  coco(k, x, y, z, s, R) {                           // coconut palm: tall, leaning, with drooping fronds
    const a0 = R() * 6.3, lean = 0.5 + R() * 0.7, dx = Math.cos(a0) * lean, dz = Math.sin(a0) * lean * 0.6, at = t => [x + dx * t * t * s, y + 3.1 * t * s, z + dz * t * t * s];
    for (let i = 0; i < 4; i++) k.rod(i % 2 ? 0x9a7650 : 0x8a6844, at(i / 4), at((i + 1) / 4), (0.17 - i * 0.02) * s, (0.15 - i * 0.02) * s, 6);
    const [X, Y, Z] = at(1); for (let i = 0; i < 9; i++) { const a = a0 + i / 9 * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), g = i % 2 ? 0x6fae48 : 0x5a963c, m = [X + c * 0.85 * s, Y + 0.3 * s, Z + d * 0.85 * s]; k.rod(g, [X, Y, Z], m, 0.07 * s, 0.17 * s, 4); k.rod(shade(g, 1.12), m, [X + c * 1.65 * s, Y - 0.45 * s, Z + d * 1.65 * s], 0.17 * s, 0.01, 4); }
    for (let i = 0; i < 3; i++) k.ball(0x6b4a2c, 0.13 * s, [X + Math.cos(i * 2.1) * 0.18 * s, Y - 0.1 * s, Z + Math.sin(i * 2.1) * 0.18 * s], 1, undefined, 0);
  },
  villa(k, x, y, z, s, R) { const c = [0xf6e3c0, 0xf2b88a, 0xbfe0d8, 0xf7f0e2][R() * 4 | 0]; box(k, c, [2.3 * s, 2.1 * s, 1.9 * s], [x, y + 0.9 * s, z]); k.add(cyl(1.35 * s, 1.35 * s, 2.6 * s, 3), 0xc9562f, [x, y + 2.35 * s, z], [0, 0, Math.PI / 2], [0.6, 1, 1.05]); for (const d of [-0.65, 0.65]) { box(k, 0x2f7f86, [0.42 * s, 0.55 * s, 0.06], [x + d * s, y + 1.4 * s, z + 0.97 * s]); } box(k, 0x7a4a2c, [0.5 * s, 0.95 * s, 0.06], [x, y + 0.45 * s, z + 0.97 * s]); box(k, 0xfaf4e6, [1.9 * s, 0.1 * s, 0.4 * s], [x, y + 1.02 * s, z + 1.1 * s]); },
  lighthouse(k, x, y, z, s) { for (let i = 0; i < 5; i++) k.add(cyl((0.95 - i * 0.1) * s, (1.05 - i * 0.1) * s, 1.25 * s, 10), i % 2 ? 0xd8432f : 0xf6f1e4, [x, y + (0.5 + i * 1.25) * s, z]); k.add(cyl(0.85 * s, 0.85 * s, 0.18 * s, 10), 0x3d3632, [x, y + 6.2 * s, z]); k.add(cyl(0.42 * s, 0.42 * s, 0.75 * s, 8), 0xffe9a0, [x, y + 6.65 * s, z]); k.add(new THREE.ConeGeometry(0.7 * s, 0.7 * s, 10), 0xd8432f, [x, y + 7.35 * s, z]); box(k, 0xf6f1e4, [2 * s, 1.1 * s, 1.5 * s], [x + 1.6 * s, y + 0.4 * s, z]); k.add(cyl(0.95 * s, 0.95 * s, 2.1 * s, 3), 0xc9562f, [x + 1.6 * s, y + 1.3 * s, z], [0, 0, Math.PI / 2], [0.6, 1, 1]); },
  crates(k, x, y, z, s, R) { for (const [a, b, c] of [[0, 0, 0], [0.85, 0, 0.1], [0.35, 0.72, 0]]) box(k, shade(0xa87b4c, 0.85 + R() * 0.3), [0.75 * s, 0.7 * s, 0.7 * s], [x + a * s, y + (0.32 + b) * s, z + c * s], [0, R() * 0.4, 0]); for (const d of [-0.85, -1.4]) { k.add(cyl(0.3 * s, 0.3 * s, 0.75 * s, 9), 0x8a5a34, [x + d * s, y + 0.35 * s, z + 0.1]); for (const h of [0.15, 0.55]) k.add(cyl(0.32 * s, 0.32 * s, 0.06 * s, 9), 0x4d525a, [x + d * s, y + h * s, z + 0.1]); } },
  fort(k, x, y, z, s) {
    const S = 0xd9c9a4; box(k, S, [7 * s, 2.6 * s, 3.2 * s], [x, y + 1 * s, z]); for (let i = 0; i < 9; i++) box(k, shade(S, 1.05), [0.5 * s, 0.45 * s, 0.4 * s], [x + (-3.2 + i * 0.8) * s, y + 2.5 * s, z + 1.4 * s]);
    for (const d of [-3.5, 3.5]) { k.add(cyl(1 * s, 1.25 * s, 3.4 * s, 9), S, [x + d * s, y + 1.4 * s, z + 0.9 * s]); k.add(cyl(1.2 * s, 1 * s, 0.4 * s, 9), shade(S, 1.05), [x + d * s, y + 3.2 * s, z + 0.9 * s]); k.add(new THREE.ConeGeometry(0.75 * s, 0.9 * s, 8), 0xc9562f, [x + d * s, y + 3.85 * s, z + 0.9 * s]); }
    for (const d of [-1.8, 0, 1.8]) { box(k, 0x4a3426, [0.6 * s, 0.5 * s, 0.06], [x + d * s, y + 1.3 * s, z + 1.62 * s]); k.rod(0x33373d, [x + d * s, y + 1.3 * s, z + 1.3 * s], [x + d * s, y + 1.4 * s, z + 2.3 * s], 0.16 * s, 0.12 * s, 8); }
    k.rod(0x6b472c, [x, y + 2.3 * s, z], [x, y + 5 * s, z], 0.06); box(k, 0x14706f, [1.3 * s, 0.8 * s, 0.05], [x + 0.7 * s, y + 4.5 * s, z]);
  },
  castle(k, x, y, z, s) {
    const S = 0xb3b0a6, T = (dx, dz, h, r = 0.85) => { k.add(cyl(r * s, r * 1.08 * s, h * s, 9), shade(S, 0.97), [x + dx * s, y + h / 2 * s - 0.3, z + dz * s]); k.add(cyl(r * 1.2 * s, r * 1.15 * s, 0.4 * s, 9), S, [x + dx * s, y + h * s - 0.2, z + dz * s]); k.add(new THREE.ConeGeometry(r * 1.2 * s, 1.7 * s, 9), 0x4f5f8f, [x + dx * s, y + (h + 1) * s - 0.2, z + dz * s]); };
    box(k, S, [6 * s, 2.7 * s, 3 * s], [x, y + 1.1 * s, z]); for (let i = 0; i < 9; i++) box(k, S, [0.38 * s, 0.4 * s, 0.35 * s], [x + (-2.8 + i * 0.7) * s, y + 2.6 * s, z + 1.4 * s]);
    T(-3, 1.4, 4.2); T(3, 1.4, 4.2); T(-3, -1.4, 4.8); T(3, -1.4, 4.8); T(0.6, -0.6, 6.4, 1.15); box(k, 0x4a3426, [1.1 * s, 1.6 * s, 0.1], [x, y + 0.6 * s, z + 1.52 * s]);
  },
  cottage(k, x, y, z, s, R) { box(k, 0xe9dfc6, [2 * s, 1.3 * s, 1.7 * s], [x, y + 0.6 * s, z]); for (const d of [-0.95, 0, 0.95]) box(k, 0x5d412b, [0.12 * s, 1.3 * s, 0.06], [x + d * s, y + 0.6 * s, z + 0.87 * s]); k.add(cyl(1.25 * s, 1.25 * s, 2.3 * s, 3), [0xb98a4e, 0xa7502f, 0xc49a5c][R() * 3 | 0], [x, y + 1.72 * s, z], [0, 0, Math.PI / 2], [0.75, 1, 1.05]); },
  mill(k, x, y, z, s) { k.add(cyl(0.7 * s, 1.1 * s, 3.4 * s, 8), 0xe5dac0, [x, y + 1.6 * s, z]); k.add(new THREE.ConeGeometry(0.95 * s, 1 * s, 8), 0x8a4a30, [x, y + 3.8 * s, z]); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; k.rod(0x6b4a30, [x, y + 3.2 * s, z + 0.95 * s], [x + Math.cos(a) * 2.1 * s, y + (3.2 + Math.sin(a) * 2.1) * s, z + 0.95 * s], 0.05); box(k, 0xf5efdf, [1.5 * s, 0.5 * s, 0.04], [x + (Math.cos(a) * 1.25 - Math.sin(a) * 0.25) * s, y + (3.2 + Math.sin(a) * 1.25 + Math.cos(a) * 0.25) * s, z + 0.98 * s], [0, 0, a]); } },
  factory(k, x, y, z, s) { const C = 0x9c5238; box(k, C, [6 * s, 2.3 * s, 3 * s], [x, y + 1 * s, z]); for (let i = 0; i < 4; i++) k.add(cyl(1 * s, 1 * s, 2.9 * s, 3), 0x5c5a5c, [x + (-2.2 + i * 1.5) * s, y + 2.4 * s, z], [Math.PI / 2, Math.PI / 6 * 0, 0], [0.85, 1, 0.6]); for (let i = 0; i < 6; i++) box(k, 0xf3cf7a, [0.55 * s, 0.75 * s, 0.05], [x + (-2.5 + i) * s, y + 1.1 * s, z + 1.51 * s]); for (const d of [-2.2, 0.4]) { k.add(cyl(0.3 * s, 0.48 * s, 5.6 * s, 8), shade(C, 0.85), [x + d * s, y + 3 * s, z - 1.2 * s]); k.add(cyl(0.38 * s, 0.38 * s, 0.3 * s, 8), 0x3d3632, [x + d * s, y + 5.7 * s, z - 1.2 * s]); } },
  terrace(k, x, y, z, n, first = 0) { for (let i = 0; i < n; i++) { box(k, (i + first) % 2 ? 0xa65d42 : 0x94503a, [1.6, 2, 1.7], [x + i * 1.6, y + 0.9, z]); k.add(cyl(1.1, 1.1, 1.62, 3), 0x55535a, [x + i * 1.6, y + 2.1, z], [0, 0, Math.PI / 2], [0.6, 1, 1]); box(k, 0x7a4231, [0.35, 0.8, 0.35], [x + i * 1.6 + 0.4, y + 2.9, z - 0.3]); box(k, 0xf3cf7a, [0.4, 0.5, 0.04], [x + i * 1.6 - 0.35, y + 1.2, z + 0.87]); box(k, 0x2f3d3a, [0.4, 0.9, 0.04], [x + i * 1.6 + 0.35, y + 0.4, z + 0.87]); } },
  block(k, x, y, z, w, h, R) { const c = [0xdfe4e6, 0xc3cfd6, 0xe8dcc8, 0x9fb4c2, 0xb9c4b4][R() * 5 | 0], g = shade(0x4f7f9c, 0.9 + R() * 0.3); box(k, c, [w, h, w], [x, y + h / 2 - 0.4, z]); for (let f = 1; f < h - 0.6; f += 1.15) box(k, g, [w * 0.86, 0.6, w * 1.02], [x, y + f, z]); box(k, shade(c, 0.85), [w * 0.4, 0.5, w * 0.4], [x, y + h - 0.2, z]); },
  gaslamp(k, x, y, z) { k.rod(0x2f3336, [x, y, z], [x, y + 2.3, z], 0.055); k.rod(0x2f3336, [x - 0.35, y + 2.2, z], [x + 0.35, y + 2.2, z], 0.035); for (const d of [-0.35, 0.35]) { k.ball(0xffe9a8, 0.19, [x + d, y + 2.42, z], 1, undefined, 1); k.box(0x2f3336, [0.16, 0.06, 0.16], [x + d, y + 2.64, z]); } k.box(0x2f3336, [0.3, 0.25, 0.3], [x, y + 0.12, z]); },
  brownstone(k, x, y, z, s, R) {
    const c = [0x9c4f3c, 0x86463c, 0xb06a4c, 0x7a4a48][R() * 4 | 0], h = (3.4 + (R() * 3 | 0)) * s; box(k, c, [2.6 * s, h, 2.2 * s], [x, y + h / 2 - 0.3, z]); box(k, 0xe0c9a4, [2.8 * s, 0.22 * s, 2.4 * s], [x, y + h - 0.25, z]); box(k, 0x3a2f33, [2.2 * s, 0.5 * s, 0.06], [x, y + 0.35 * s, z + 1.13 * s]);
    for (let f = 1.3 * s; f < h - 0.7; f += 1.05 * s) for (const d of [-0.8, 0, 0.8]) { box(k, 0xe0c9a4, [0.56 * s, 0.09, 0.1], [x + d * s, y + f - 0.36 * s, z + 1.12 * s]); box(k, R() < 0.68 ? 0xffdf8c : 0x3f3b52, [0.44 * s, 0.62 * s, 0.06], [x + d * s, y + f, z + 1.12 * s]); }
    if (R() < 0.6) { const w = 0x6b4a36, X = x + 0.5 * s, Y = y + h - 0.2; for (const a of [-0.35, 0.35]) k.rod(0x33302f, [X + a * s, Y, z], [X + a * s, Y + 0.7 * s, z], 0.05); k.add(cyl(0.6 * s, 0.6 * s, 0.9 * s, 9), w, [X, Y + 1.1 * s, z]); k.add(new THREE.ConeGeometry(0.68 * s, 0.45 * s, 9), 0x4a3630, [X, Y + 1.77 * s, z]); }
  },
  deco(k, x, y, z, w, h, R) {                        // a stepped tower with lit windows
    const c = [0xa68a86, 0x8f7a90, 0xb89a80, 0x7f7389][R() * 4 | 0]; let y0 = y - 0.5, W = w; const part = [0.55, 0.25, 0.14];
    for (const [i, p] of part.entries()) { const H = h * p; box(k, shade(c, 1 + i * 0.05), [W, H, W], [x, y0 + H / 2, z]); for (let d = -W / 2 + 0.35; d < W / 2 - 0.2; d += 0.62) for (let f = 0.7; f < H - 0.4; f += 1.05) if (R() < 0.62) box(k, R() < 0.75 ? 0xffd97e : 0xfff0bc, [0.26, 0.5, 0.05], [x + d, y0 + f, z + W / 2 + 0.02]); y0 += H; W *= 0.68; }
    k.rod(0xe6c56a, [x, y0, z], [x, y0 + h * 0.13, z], 0.16, 0.03); 
  },
  neon(k, x, y, z, s) {                              // a sign in glowing tubes: an arrow round the word EAT
    for (const d of [-1.5, 1.5]) k.rod(0x33302f, [x + d * s, y, z], [x + d * s, y + 4.4 * s, z], 0.08); box(k, 0x2a2438, [3.9 * s, 1.9 * s, 0.16], [x, y + 3.6 * s, z]);
    const L = (c, ...p) => { for (let i = 1; i < p.length; i++) k.rod(c, [x + p[i - 1][0] * s, y + p[i - 1][1] * s, z + 0.15], [x + p[i][0] * s, y + p[i][1] * s, z + 0.15], 0.07 * s); }, P = 0xff7ab8, C = 0x7df3ff;
    L(P, [-0.75, 4.05], [-1.35, 4.05], [-1.35, 3.15], [-0.75, 3.15]); L(P, [-1.35, 3.6], [-0.85, 3.6]); L(P, [-0.45, 3.15], [0, 4.05], [0.45, 3.15]); L(P, [-0.25, 3.45], [0.25, 3.45]); L(P, [0.75, 4.05], [1.45, 4.05]); L(P, [1.1, 4.05], [1.1, 3.15]);
    L(C, [-1.8, 2.82], [-1.8, 4.4], [1.8, 4.4], [1.8, 2.82], [-1.8, 2.82]);
  },
  pylon(k, x, y, z, s) { const M = 0x5d6470, h = 7 * s; for (const a of [-1, 1]) for (const b of [-1, 1]) k.rod(M, [x + a * 0.8 * s, y, z + b * 0.8 * s], [x + a * 0.2 * s, y + h, z + b * 0.2 * s], 0.06); for (let i = 0; i < 6; i++) { const f = i / 6, g = (i + 1) / 6, r = t => (0.8 - 0.6 * t) * s, d = i % 2 ? 1 : -1; for (const b of [-1, 1]) k.rod(M, [x - d * r(f), y + h * f, z + b * r(f)], [x + d * r(g), y + h * g, z + b * r(g)], 0.035); } for (const q of [0.78, 0.96]) { k.rod(M, [x - 1.7 * s, y + h * q, z], [x + 1.7 * s, y + h * q, z], 0.06); for (const a of [-1.6, 1.6]) k.ball(0xf2f0e6, 0.14 * s, [x + a * s, y + h * q - 0.2 * s, z], 1, undefined, 0); } },
  glowcap(k, x, y, z, s, R) {                        // alien mushroom
    const c = [0xff7fb0, 0xffa95e, 0xb98bff, 0xff6f91][R() * 4 | 0], h = (1.5 + R() * 1.4) * s, l = (R() - 0.5) * 0.5 * s; k.rod(0xf6ead8, [x, y - 0.1, z], [x + l, y + h, z], 0.2 * s, 0.12 * s, 7);
    k.add(new THREE.SphereGeometry(0.95 * s, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2), c, [x + l, y + h - 0.12 * s, z], [0, R() * 3, 0], [1, 0.75, 1]); k.add(cyl(0.93 * s, 0.6 * s, 0.14 * s, 10), 0xffe9d6, [x + l, y + h - 0.16 * s, z]);
    for (let i = 0; i < 5; i++) { const a = i * 1.3 + R(), r = 0.62 * s; k.ball(0xfff6d8, 0.13 * s, [x + l + Math.cos(a) * r, y + h + 0.36 * s, z + Math.sin(a) * r], [1, 0.6, 1], undefined, 0); }
  },
  coil(k, x, y, z, s, R) {                           // a tree that curls up at the top
    const c = [0x1fa79a, 0x2f8fc4, 0x3bb87a][R() * 3 | 0], d = R() < 0.5 ? -1 : 1, P = []; for (let i = 0; i <= 5; i++) P.push([0, i * 0.52]); for (let i = 1; i <= 9; i++) { const a = i * 0.62, r = 0.75 - i * 0.055; P.push([d * (0.75 - Math.cos(a) * r), 2.6 + Math.sin(a) * r]); }
    for (let i = 1; i < P.length; i++) { const f = 1 - i / P.length * 0.75; k.rod(i % 2 ? c : shade(c, 1.15), [x + P[i - 1][0] * s, y + P[i - 1][1] * s, z], [x + P[i][0] * s, y + P[i][1] * s, z], 0.23 * f * s, 0.21 * f * s, 6); } const e = P.at(-1); k.ball(0xfff0a0, 0.2 * s, [x + e[0] * s, y + e[1] * s, z], 1, undefined, 1);
  },
  bulbs(k, x, y, z, s, R) { for (let i = 0; i < 4; i++) { const a = i * 1.7 + R(), h = (0.5 + R() * 0.7) * s, X = x + Math.cos(a) * 0.45 * s, Z = z + Math.sin(a) * 0.45 * s; k.rod(0x2f9a86, [x, y, z], [X, y + h, Z], 0.06 * s, 0.05 * s, 5); k.ball([0x8ffcff, 0xffd36e, 0xff9fd0][i % 3], 0.26 * s, [X, y + h, Z], [1, 1.25, 1], undefined, 1); } },
  prism(k, x, y, z, s, R) { const h = (1.6 + R() * 1.8) * s; k.add(new THREE.CylinderGeometry(0.1 * s, 0.42 * s, h, 6), [0xc9b8ff, 0xa8e8ff][R() * 2 | 0], [x, y + h * 0.42, z], [(R() - 0.5) * 0.35, R() * 3, (R() - 0.5) * 0.35]); },
  needle(k, x, y, z, w, h, R) {                      // a tower of the far future: slim, white, with a saucer
    const c = [0xf4f7fa, 0xe3ecf6, 0xf7e6ec][R() * 3 | 0], q = 0.55 + R() * 0.3; k.add(cyl(w * 0.24, w * 0.5, h, 9), c, [x, y + h / 2 - 0.5, z]); for (let f = 1.4; f < h - 1; f += 1.5) k.add(cyl(w * (0.52 - 0.26 * f / h), w * (0.52 - 0.26 * f / h), 0.22, 9), 0x8fe6f2, [x, y + f, z]);
    k.add(cyl(w * 0.95, w * 0.5, 0.7, 12), c, [x, y + h * q, z]); k.add(cyl(w * 0.98, w * 0.98, 0.2, 12), 0x8fe6f2, [x, y + h * q + 0.25, z]); k.add(cyl(w * 0.4, w * 0.95, 0.55, 12), c, [x, y + h * q + 0.6, z]); k.add(new THREE.ConeGeometry(w * 0.24, h * 0.2, 9), 0x5b63b8, [x, y + h * 1.1 - 0.5, z]);
  },
  isle(k, x, y, z, s, R) {                           // a piece of land with a town on it, adrift in the sky
    k.add(new THREE.CylinderGeometry(3.4 * s, 2.5 * s, 0.9 * s, 9), 0xd97f78, [x, y - 0.6 * s, z]); k.add(new THREE.CylinderGeometry(2.5 * s, 1.3 * s, 1.4 * s, 8), 0xb85f6e, [x, y - 1.7 * s, z], [0, 0.4, 0]); k.add(new THREE.ConeGeometry(1.3 * s, 2.2 * s, 7), 0xa8566c, [x + 0.1 * s, y - 3.4 * s, z], [Math.PI, 0.2, 0]); k.add(new THREE.CylinderGeometry(3.5 * s, 3.45 * s, 0.28 * s, 9), 0x4fc2a6, [x, y - 0.05 * s, z]);
    for (const [a, h, w] of [[-1.7, 2.6, 0.8], [-0.4, 4.4, 1], [1, 3.4, 0.9], [2.2, 2, 0.7]]) props.needle(k, x + a * s, y + 0.3 * s, z + (R() - 0.5) * s, w * s, h * s, R); k.add(new THREE.TorusGeometry(2.7 * s, 0.09 * s, 4, 24), 0x8ffcff, [x, y - 1.2 * s, z], [Math.PI / 2, 0, 0]);
  },
  shard(k, x, y, z, s, R) { const h = (1.2 + R() * 2.6) * s, a = R() * 6; k.add(new THREE.OctahedronGeometry(0.5 * s, 0), 0x2a2145, [x, y + h * 0.5 * s - 0.1, z], [R() * 0.25, a, R() * 0.25], [0.8, h, 0.8]); k.add(new THREE.OctahedronGeometry(0.16 * s, 0), 0xc58bff, [x + 0.5 * s, y + h * s + 0.4, z], [0, a, 0], [1, 2, 1]); },
  dead(k, x, y, z, s, R) { const C = 0x3b3048, l = (R() - 0.5) * s; k.rod(C, [x, y - 0.1, z], [x + l * 0.4, y + 1.6 * s, z], 0.16 * s, 0.1 * s, 5); for (let i = 0; i < 4; i++) { const a = i * 1.7 + R(), h = (0.9 + i * 0.22) * s; k.rod(C, [x + l * 0.25, y + h, z], [x + Math.cos(a) * 0.9 * s, y + h + 0.8 * s, z + Math.sin(a) * 0.6 * s], 0.07 * s, 0.02, 4); } },
  clock(k, x, y, z, s) {                             // a broken clock, stopped at the end of time
    const F = 0xe9dcc0, M = 0xa9803a, c = y + 3.4 * s; k.add(new THREE.CylinderGeometry(3 * s, 3 * s, 0.5 * s, 28), F, [x, c, z], [Math.PI / 2, 0.2, 0]); k.add(new THREE.TorusGeometry(3.05 * s, 0.32 * s, 6, 32), M, [x, c, z]);
    for (let i = 0; i < 12; i++) { const a = i / 6 * Math.PI, u = Math.cos(a), v = Math.sin(a); k.box(0x35231a, [0.55 * s, 0.17 * s, 0.1], [x + u * 2.4 * s, c + v * 2.4 * s, z + 0.3 * s], [0, 0, a]); }
    k.rod(0x35231a, [x, c, z + 0.35 * s], [x - 0.35 * s, c + 2 * s, z + 0.35 * s], 0.1 * s); k.rod(0xb3261a, [x, c, z + 0.4 * s], [x - 0.12 * s, c + 1.3 * s, z + 0.4 * s], 0.13 * s); k.ball(M, 0.25 * s, [x, c, z + 0.4 * s]);
  },
  lamp(k, x, y, z) { k.rod(0x70767c, [x, y, z], [x, y + 2.9, z], 0.05).rod(0x70767c, [x, y + 2.9, z], [x, y + 3, z + 0.8], 0.04).box(0xfff3c4, [0.16, 0.08, 0.4], [x, y + 2.95, z + 0.85]); },
  dome(k, x, y, z, s) { k.add(new THREE.SphereGeometry(1.8 * s, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0xdfe6f5, [x, y, z]); k.add(cyl(1.9 * s, 1.95 * s, 0.35 * s, 12), 0x8f9bb8, [x, y + 0.1, z]); for (const a of [-0.6, 0, 0.6]) box(k, 0x35e0c2, [0.4 * s, 0.4 * s, 0.1], [x + Math.sin(a) * 1.72 * s, y + 0.6 * s, z + Math.cos(a) * 1.72 * s], [0, a, 0]); box(k, 0xb9c2d8, [0.9 * s, 0.95 * s, 1.1 * s], [x + 1.9 * s, y + 0.4 * s, z]); },
  rocket(k, x, y, z, s) { k.add(cyl(0.7 * s, 0.75 * s, 5 * s, 10), 0xf0f2f8, [x, y + 3.3 * s, z]); k.add(new THREE.ConeGeometry(0.7 * s, 1.7 * s, 10), 0xe2553c, [x, y + 6.6 * s, z]); k.add(cyl(0.45 * s, 0.7 * s, 0.6 * s, 10), 0x555c70, [x, y + 0.6 * s, z]); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.5; box(k, 0xe2553c, [1 * s, 1.5 * s, 0.1], [x + Math.cos(a) * 1 * s, y + 1.2 * s, z - Math.sin(a) * 1 * s], [0, a, 0]); } k.ball(0x35a8d8, 0.3 * s, [x, y + 4.6 * s, z + 0.55 * s]); for (const h of [0, 1.7, 3.4, 5.1]) { k.rod(0xc4552d, [x - 1.7 * s, y + h * s, z], [x - 1.7 * s, y + (h + 1.7) * s, z], 0.09); k.rod(0xc4552d, [x - 1.7 * s, y + (h + 1) * s, z], [x - 0.6 * s, y + (h + 1) * s, z], 0.06); } },
});

// Set pieces near the road. put(name, u, z, ...sizes) stands something at river-relative u: negative is the near bank, W + x the far one.
// put returns how high it stands. Returns where smoke rises: [u, height above that, z, size, colour, how high its source stands]
export function setPieces(age, W, put) {
  if (age === 'stone') { put('tent', -8.5, -7, 1.15); put('tent', -12, -9.5, 0.95); const y = put('fire', -6.6, -4.6); put('trilith', W + 9, -8.5, 1); put('trilith', W + 13.5, -10.5, 1.1); put('menhir', W + 6.3, -7.6, 1.8); put('menhir', W + 17, -9, 2.2); return [[-6.6, 0.4, -4.6, 0.32, 0xe8e2da, y]]; }
  if (age === 'bronze') { put('temple', W + 11, -10.5, 1.05); put('house', -7.5, -6.5, 1.1); put('house', -10.6, -8.2, 1.25); put('house', -13.6, -6.6, 1); put('house', -9.2, -11.5, 1.1); return []; }
  if (age === 'iron') { put('tower', -6.5, -7, 1); put('palisade', -13.5, -6.2, 17); put('tower', -14.5, -7, 1); put('tent', -10, -9.5, 0.9); put('tower', W + 16, -9, 1.1); put('palisade', W + 7, -8.6, 22); const y = put('fire', -8.6, -4.8); return [[-8.6, 0.4, -4.8, 0.3, 0xd8d4cc, y]]; }
  if (age === 'medieval') { put('castle', W + 12, -11, 1.05); const y = put('cottage', -6.5, -6.6, 1.05); put('cottage', -10, -8.4, 1.15); put('mill', -14.5, -10, 1.15); put('cottage', -13.2, -5.6, 0.95); return [[-6.2, 2.6, -6.8, 0.25, 0xe8e6e0, y]]; }
  if (age === 'sail') { put('villa', -7.2, -7, 1.05); put('villa', -10.4, -8.4, 1.2); put('villa', -13.8, -6.8, 1.1); put('crates', -4.6, -4.4, 0.9); put('coco', -12, -4.8, 1); put('fort', W + 11, -10.5, 1); put('lighthouse', W + 18.5, -9, 1); put('coco', W + 6.2, -6, 1.15); return []; }
  if (age === 'steam') { const y = put('factory', W + 12, -10.5, 1.15), row = [0, 1, 2, 3, 4, 5].map(i => put('terrace', -14.5 + i * 1.6, -7, 1, i)); return [[W + 12 - 2.53, 6.7, -11.9, 0.75, 0x8d8680, y], [W + 12.46, 6.7, -11.9, 0.75, 0x9a928a, y], [-9.3, 3.3, -7.3, 0.25, 0xb5aea4, row[3]]]; }
  if (age === 'electric') { for (const [u, z] of [[-6.4, -7], [-9.3, -7.4], [-12.2, -7]]) put('brownstone', u, z, 1.05); put('neon', W + 7.5, -7.5, 1); put('brownstone', W + 11.6, -8.5, 1.1); put('deco', W + 16, -11, 3.6, 13); put('deco', -16.5, -11, 3.4, 11); put('pylon', W + 21, -9, 1); for (const u of [-10.5, -4.6, W + 4.4, W + 10]) put('gaslamp', u, -2.7); return []; }
  if (age === 'modern') { for (const [u, z, w, h] of [[-7, -8, 2.6, 5], [-11, -10, 3, 8.5], [-15, -8, 2.6, 6], [W + 8, -9, 2.8, 7], [W + 12.5, -11, 3.2, 11], [W + 17, -9, 3, 6.5]]) put('block', u, z, w, h); for (const u of [-10, -5, W + 4, W + 10]) put('lamp', u, -2.6); return []; }
  if (age === 'future') { put('needle', -9, -9, 2, 9); put('needle', -13.5, -11, 1.7, 6.5); put('glowcap', -6.4, -6.2, 1.3); put('isle', -17, -20, 1.1); put('needle', W + 10, -9.5, 2.2, 10.5); put('coil', W + 7, -6.8, 1.2); put('needle', W + 15, -11, 1.7, 7); put('prism', W + 13, -7, 1.3); return []; }
  if (age === 'void') { put('clock', -9.5, -10, 1.15); put('trilith', -15.5, -8, 0.9); put('needle', -21, -12, 1.8, 9); put('castle', W + 12, -11.5, 0.9); put('rocket', W + 19, -9, 1); put('shard', W + 7, -6.5, 1.3); return []; }
  put('dome', -8, -7.5, 1.1); put('dome', -13.5, -9.5, 1.4); put('rocket', W + 11, -9, 1.05); put('dome', W + 17, -10, 1.1); put('crater', W + 6.5, -6.5, 0.9); return [];
}

// Far away, behind the hills. Returns a volcano's smoke position, if there is one.
// foot(x, z, w) is the lowest land under something w wide
const ROOT = 20;                                     // mountains reach this far below the land, or you would see under them across the river
export const mountain = (k, c, r, h, x, y, z, n = 7, turn = 0) => k.add(new THREE.ConeGeometry(r * (h + ROOT) / h, h + ROOT, n), c, [x, y - ROOT / 2, z], [0, turn, 0]);
export function skyline(age, W, k, R, foot) {
  const cone = (c, r, h, x, y, z, n = 7) => mountain(k, c, r, h, x, y, z, n, R() * 3);
  if (age === 'stone') { const x = W + 24, z = -84; k.add(new THREE.CylinderGeometry(4.5, 42, 50, 9, 5), 0x9c7d6d, [x, 0, z]); k.add(cyl(4.2, 7.6, 5, 9), 0xd2694a, [x, 23.2, z], [0, 0.2, 0]); cone(0xa8937a, 22, 20, -30, 6, -86); cone(0xb39f83, 17, 15, -6, 5, -92, 6); return [x, 27, z]; }
  if (age === 'electric') { for (let i = 0; i < 26; i++) { const x = -45 + i * (W + 90) / 25 + R() * 2, q = -62 - R() * 16, w = 3 + R() * 1.6, z = Math.max(q, -73 + w / 2); props.deco(k, x, Math.min(2, foot(x, z, w)), z, w, 8 + R() ** 2 * 24, R); } return null; }
  if (age === 'modern') { for (let i = 0; i < 26; i++) { const x = -45 + i * 4.6 + R() * 2, q = -62 - R() * 16, w = 3 + R() * 1.6, z = Math.max(q, -73 + w / 2); props.block(k, x, Math.min(2, foot(x, z, w)), z, w, 8 + R() ** 2 * 24, R); } return null; }
  if (age === 'future') {
    k.ball(0xffb7a0, 13, [W + 30, 34, -112], 1, [0.4, 0, 0.3], 2); k.add(new THREE.TorusGeometry(20, 1.1, 3, 44), 0xfff0dc, [W + 30, 34, -112], [1.3, -0.3, 0], [1, 1, 0.25]); k.ball(0xd9c8ff, 4, [-30, 38, -108], 1, undefined, 2);
    for (let i = 0; i < 16; i++) { const x = -50 + i * (W + 100) / 15 + R() * 3, q = -66 - R() * 14, w = 2.6 + R() * 1.4, z = Math.max(q, -73 + w / 2); props.needle(k, x, Math.min(2, foot(x, z, w)), z, w, 9 + R() ** 2 * 20, R); }
    for (let i = 0, n = Math.round(W / 26) + 3; i < n; i++) props.isle(k, -26 + i * (W + 52) / (n - 1) + R() * 5, 11 + R() * 9, -38 - R() * 16, 0.9 + R() * 0.8, R);
    for (const [x, h, r] of [[-40, 15, 16], [-10, 10, 13], [W + 12, 13, 15], [W + 46, 18, 19]]) cone(0xc9808e, r, h, x, h / 2 - 2, -90, 7); return null;
  }
  if (age === 'void') {                      // black holes with burning rings, and pieces of worlds on their way in
    for (let i = 0, n = Math.max(1, Math.round(W / 190)); i < n; i++) {
      const x = W * (i + 0.5) / n + (R() - 0.5) * 30, y = 20 + R() * 14, r = 11 + R() * 5, z = -118; k.ball(0x000000, r, [x, y, z], 1, undefined, 3);
      for (const [a, t, c] of [[1.12, 0.05, 0xfff2cf], [1.3, 0.07, 0xffb45a], [1.55, 0.09, 0xe2552c], [1.9, 0.07, 0x8a2a6a]]) k.add(new THREE.TorusGeometry(r * a, r * t, 4, 60), c, [x, y, z], [1.32, 0.22, 0], [1, 1, 0.3]); k.add(new THREE.TorusGeometry(r * 1.06, r * 0.035, 4, 60), 0xfff2cf, [x, y, z + 1]);
    }
    for (let i = 0, n = Math.round(W / 9) + 6; i < n; i++) { const x = -40 + R() * (W + 80), y = -14 + R() * 62, z = -34 - R() * 55, s = 0.6 + R() * 1.9; k.add(new THREE.ConeGeometry(1.7 * s, 3 * s, 6), 0x2c2444, [x, y - 1.5 * s, z], [Math.PI, R() * 3, (R() - 0.5) * 0.5]); k.add(cyl(1.7 * s, 1.72 * s, 0.4 * s, 6), 0x54467c, [x, y, z], [0, R(), 0]); if (R() < 0.35 && s > 1.2) { const a = Object.keys(LOOK)[R() * 10 | 0]; props[{ stone: 'trilith', bronze: 'house', iron: 'tower', medieval: 'cottage', sail: 'villa', steam: 'mill', electric: 'gaslamp', modern: 'lamp', space: 'dome', future: 'glowcap' }[a]](k, x, y + 0.2, z, s * 0.6, R); } }
    return null;
  }
  if (age === 'space') { k.ball(0xe8a56a, 11, [W + 26, 30, -105], 1, [0.4, 0, 0.3], 2); k.add(new THREE.TorusGeometry(17, 1.3, 3, 40), 0xf3d9b0, [W + 26, 30, -105], [1.25, 0.25, 0], [1, 1, 0.25]); k.ball(0x9fb8e8, 3.2, [-24, 34, -100], 1, undefined, 2); for (const [x, h, r] of [[-38, 17, 15], [-12, 11, 12], [W + 8, 14, 13], [W + 44, 20, 18]]) cone(0x6b5890, r, h, x, h / 2 - 2, -84, 5); return null; }
  const c = { bronze: 0xcbb493, iron: 0x8f9a9c, medieval: 0x94a99a, sail: 0x8fb58c, steam: 0x9d9079 }[age], snow = age === 'iron' || age === 'medieval';
  for (const [x, h, r] of [[-34, 22, 26], [-8, 15, 22], [W + 14, 17, 24], [W + 40, 25, 28]]) { const H = snow ? h * 1.25 : h; mountain(k, c, r, H, x, H / 2 - 4, -88); if (snow) k.add(new THREE.ConeGeometry(r * 0.27, H * 0.27, 7), 0xf2f5f5, [x, H - 4 - H * 0.133, -88]); }
  return null;
}
