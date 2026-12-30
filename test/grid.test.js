// Placing joints with the grid on and off.
import assert from 'node:assert';
import { FINE, APART, reach, dock, dist } from '../js/grid.js';

const a = { x: 0, y: 0 }, joints = [a, { x: 2, y: 0.5 }, { x: 1.03125, y: 1.21875 }];
assert.deepEqual(reach(a, { x: 1.2, y: -0.9 }, 2.5, joints), { x: 1, y: -1 });                    // on the grid
assert.deepEqual(reach(a, { x: 1.2, y: -0.9 }, 2.5, joints, FINE), { x: 1.1875, y: -0.90625 });   // off it
assert.equal(reach(a, { x: 1.9, y: 0.6 }, 2.5, joints, FINE, 0.3), joints[1]);                    // clicks onto a joint
assert.equal(reach(a, { x: 0.01, y: 0 }, 2.5, joints, FINE), a);                                  // still on the start
for (const step of [undefined, FINE]) for (let i = 0; i < 5000; i++) {                            // never too long, never almost on a joint
  const p = { x: Math.sin(i) * 6, y: Math.cos(i * 1.7) * 6 }, c = reach(a, p, 2.5, joints, step); if (!c) continue;
  assert(dist(a, c) <= 2.5 + 1e-6); assert(joints.includes(c) || joints.every(n => dist(n, c) >= APART));
}
assert.deepEqual(dock([[0, 0], [1, 1]], [{ x: 5, y: 5 }], 5.3, 5.2), [5, 5]);
assert.deepEqual(dock([[0, 0], [1.03125, 1]], [{ x: 5.09375, y: 5 }, { x: 6.125, y: 6 }], 5.3, 5.2, FINE), [5.09375, 5]);      // both joints meet exactly
assert.deepEqual(dock([[0, 0]], [{ x: 9, y: 9 }], 5.3, 5.2, FINE), [5.3125, 5.1875]);
console.log('grid: ok');
