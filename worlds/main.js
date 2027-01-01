// The 3D building test: tools, touch, mouse and keys.
import { Sim, MATERIALS, VEHICLES, SUB, H } from './physics3.js';
import { MAPS } from './level.js';
import { Design, example } from './design.js';
import { sfx, wake } from '../js/audio.js';
import { View } from './view.js';
const STEP = 0.25, $ = id => document.getElementById(id), get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* not kept in a private window */ } };
const LEVEL = MAPS[get('bridges-worlds.map')] || MAPS.sky1, KEY = LEVEL.id === 'bend' ? 'bridges-worlds-test.v1' : 'bridges-worlds.' + LEVEL.id, medals = get('bridges-worlds.medals') || {};
let view; try { view = new View($('view'), LEVEL); } catch (e) { $('fail').hidden = false; throw e; }
let d; try { d = new Design(LEVEL, get(KEY)); d.cost; } catch { d = new Design(LEVEL); }
let tool = 'road', sheet = 'auto', rise = null, from = null, draft = null, sim = null, slow = false, fast = false, broke = null, undo = [], redo = [], kept = null;

// ----- state -----
const keep = () => put(KEY, d.save());
function change(f) { const was = JSON.stringify(d.save()), r = f(); if (from) from = d.joints.get(from.id) || null; if (JSON.stringify(d.save()) !== was) { undo.push(was); if (undo.length > 100) undo.shift(); redo = []; broke = null; keep(); } refresh(); return r; }
function back(a, b) { if (sim || !a.length) return; b.push(JSON.stringify(d.save())); d.load(JSON.parse(a.pop())); from = null; broke = null; keep(); refresh(); }
const TIPS = {
  road: () => !d.panels.length ? LEVEL.links.length ? 'Drag from the first yellow dot all the way to the next island. Then do the same for the climb.' : 'Drag the yellow dot all the way to the other island. The road follows your finger.' : !linked() ? 'Keep dragging from a yellow dot until every gap has a road. End on the next island’s dot.' : 'Joined. Now hold the road up with wood or rope.',
  wood: () => from ? 'Tap where the next piece goes, or drag an arrow to shift this joint.' : 'Tap a joint, then tap where the piece goes: another joint or the air. Dragging works too.', rope: () => from ? 'Tap where the rope goes, or drag an arrow to shift this joint.' : 'Rope only pulls. Tap a joint, then a stone post or another joint.',
  balloon: () => from ? 'Tap the air above this joint. The balloon pulls it up.' : 'Tap a joint, then the air above it. Good where there is nothing to hang from.',
  move: () => from ? 'Drag an arrow to move the joint one way only, or drag the joint itself.' : 'Tap a white joint to get arrows, or drag it.', erase: () => 'Tap a piece to remove it.',
  look: () => 'Drag to look around. Use the round pad to fly, and the arrows beside it to go up and down.' };
// Every row that can be reached from one over road alone
const over = id => { const s = new Set([id]); for (let k = -1; k !== s.size;) { k = s.size; for (const p of d.panels) if (s.has(p.a) || s.has(p.b)) { s.add(p.a); s.add(p.b); } } return s; };
const linked = () => LEVEL.spans.every(([a, b]) => over(a).has(b)), limit = () => LEVEL.budget && d.cost > LEVEL.budget;
function refresh() {
  if (!sim) { view.setDesign(d, { broke }); view.paintMarks(d, tool, from?.id || null, from && MATERIALS[tool] ? MATERIALS[tool].max : 0); handles(); rest(); } $('cost').textContent = d.cost.toLocaleString('en-US') + (LEVEL.budget ? ' / ' + LEVEL.budget.toLocaleString('en-US') : ''); $('money').classList.toggle('over', !!limit()); $('look').textContent = LEVEL.views[(view.seen + 1) % LEVEL.views.length].name; $('undo').disabled = !undo.length || !!sim; $('redo').disabled = !redo.length || !!sim; $('example').textContent = kept ? 'Back to mine' : 'Example';
  for (const b of document.querySelectorAll('[data-tool]')) b.setAttribute('aria-pressed', b.dataset.tool === tool); $('slope').hidden = tool !== 'road'; $('sheet').hidden = !['wood', 'rope', 'balloon', 'move'].includes(tool);
  $('sheet').textContent = 'Sheet: ' + { auto: 'auto', side: 'side', top: 'flat', front: 'across' }[sheet]; $('rise').textContent = rise === null ? 'Height: auto' : rise ? (rise > 0 ? 'Up ' : 'Down ') + Math.abs(rise) * 100 + ' cm' : 'Level'; $('go').textContent = sim ? 'Stop' : 'Go'; $('go').classList.toggle('stop', !!sim); document.body.classList.toggle('run', !!sim);
  tip(broke ? `Broke first: ${broke.name}, ${broke.how}. It is marked in red.` : TIPS[tool]()); fit();
}
const tip = t => { $('tip').textContent = t; };
function fit() { document.body.style.setProperty('--over', innerWidth > 1260 ? '14px' : innerHeight - $('dock').getBoundingClientRect().top + 12 + 'px'); $('tip').style.top = $('top').getBoundingClientRect().bottom + 8 + 'px'; const t = $('tip').getBoundingClientRect().bottom, b = innerHeight - $('dock').getBoundingClientRect().top; view.frameIn([t, b]); }
const parked = new Sim(LEVEL, new Design(LEVEL).plain());
function rest() { parked.cars.forEach((c, i) => view.poseCar(view.cars[i], c.nodes)); view.drift(null); }

// ----- building -----
const axesAt = j => { const h = j.h || [1, 0]; return [[0, 1, 0], [h[0], 0, h[1]], [-h[1], 0, h[0]]]; }, inRock = p => LEVEL.solid.some(({ c, h, la, lw, low }) => { const x = p.x - c[0], z = p.z - c[2]; return p.y < c[1] - 0.05 && p.y > low && Math.abs(x * h[0] + z * h[1]) < la - 0.05 && Math.abs(z * h[0] - x * h[1]) < lw - 0.05; });
const isRoad = j => d.rows.some(r => r.l === j.id || r.r === j.id);
// The chosen joint shows its sheet and, if it can move, its arrows. Road edges only move with the Move tool
function handles() { const j = from && !sim ? from : null; view.arrows(j && !j.fixed && (tool === 'move' || !isRoad(j)) ? j : null, j && axesAt(j)); if (!draft) view.showSheet(j && MATERIALS[tool] ? sheetAt(j) : null); }
// The sheet through a joint. It follows the road there, so straight down and straight across always stay on the grid
function sheetAt(j) {
  const h = j.h || [1, 0], f = [h[0], 0, h[1]], r = [-h[1], 0, h[0]], up = [0, 1, 0], S = { side: { p: j, u: f, v: up }, top: { p: j, u: f, v: r }, front: { p: j, u: r, v: up } }; if (sheet !== 'auto') return S[sheet];
  const c = view.cam.position, e = [c.x - j.x, c.y - j.y, c.z - j.z], l = Math.hypot(...e), face = n => Math.abs(n[0] * e[0] + n[1] * e[1] + n[2] * e[2]) / l, score = { side: face(r), front: face(f), top: face(up) * 0.75 }; return S[Object.keys(score).reduce((a, b) => score[b] > score[a] ? b : a)];
}
const reach = touch => touch ? 30 : 18;
// While drawing, rock and road joints pull the piece in from further away, wherever the sheet is. Other joints that are not on the sheet only catch the pointer from close by, because they may just happen to lie behind it
function jointAt(x, y, R, skip, m, S) { const n = S && [S.u[1] * S.v[2] - S.u[2] * S.v[1], S.u[2] * S.v[0] - S.u[0] * S.v[2], S.u[0] * S.v[1] - S.u[1] * S.v[0]]; let best = null, top = R; if (m === 'balloon') return null; for (const j of d.joints.values()) { if (j.id === skip?.id || j.balloon && tool !== 'move') continue; if (skip && m && Math.hypot(j.x - skip.x, j.y - skip.y, j.z - skip.z) > MATERIALS[m].max + 0.02) continue; const s = view.screen(j), off = S && Math.abs((j.x - S.p.x) * n[0] + (j.y - S.p.y) * n[1] + (j.z - S.p.z) * n[2]) > 0.3, e = Math.hypot(s.x - x, s.y - y) * (skip && (j.fixed || isRoad(j)) ? 0.6 : off ? 2 : 1) + (s.z > 1 ? 1e4 : 0) + s.z * 2; if (e < top + 2) { const q = e - 2; if (q < top) { top = q; best = j; } } } return best; }
const rowAt = (x, y, R) => view.grips.map(g => { const s = view.screen(g.p); return { g, e: Math.hypot(s.x - x, s.y - y) - (g.open ? 8 : 0) }; }).filter(o => o.e < R).sort((a, b) => a.e - b.e)[0]?.g;
// Where the pointer is on the sheet, on the half-metre grid and no further than the piece can reach
function spot(x, y, S, max) {
  const q = view.on(x, y, S); if (!q) return null; const e = [q.x - S.p.x, q.y - S.p.y, q.z - S.p.z]; let a = e[0] * S.u[0] + e[1] * S.u[1] + e[2] * S.u[2], b = e[0] * S.v[0] + e[1] * S.v[1] + e[2] * S.v[2];
  const l = Math.hypot(a, b); if (max && l > max) { a *= max / l; b *= max / l; } const g = v => Math.round(v / STEP) * STEP; let u = g(a), v = g(b); if (max) while (Math.hypot(u, v) > max) Math.abs(u) > Math.abs(v) ? u -= Math.sign(u) * STEP : v -= Math.sign(v) * STEP;
  return { x: S.p.x + S.u[0] * u + S.v[0] * v, y: S.p.y + S.u[1] * u + S.v[1] * v, z: S.p.z + S.u[2] * u + S.v[2] * v };
}
// One long drag lays one panel after another, so the road follows the finger
const climb = (id, to, L) => { if (rise !== null) return rise; const on = over(id), ends = LEVEL.spans.flatMap(([a, b]) => on.has(a) ? [b] : on.has(b) ? [a] : []); if (!ends.length) return 0; const goal = d.centre(ends[0]), c = d.centre(id), D = Math.hypot(goal.x - c.x, goal.z - c.z) * 1.08; return Math.max(-0.75, Math.min(0.75, (goal.y - c.y) * Math.min(1, L / Math.max(D, 0.5)))); };
function drawRoad(x, y, touch) {
  for (let i = 0; i < 8; i++) {
    const c = d.centre(draft.row), g = rowAt(x, y, reach(touch) + 4), onto = g && g.row !== draft.row && g.open ? g : null, q = onto ? onto.p : view.on(x, y, { p: c, u: [1, 0, 0], v: [0, 0, 1] }); if (!q) break; const far = Math.hypot(q.x - c.x, q.z - c.z), h = d.heading(draft.row), back = draft.laid && (q.x - c.x) * draft.dir[0] + (q.z - c.z) * draft.dir[1] < 0.3;
    if (back) { draft.plan = null; break; } const L = Math.min(2.5, far); draft.plan = d.planRoad(draft.row, far > 3.3 ? { x: c.x + (q.x - c.x) / far * 2.5, y: c.y, z: c.z + (q.z - c.z) / far * 2.5 } : q, climb(draft.row, q, L), onto && far <= 3.3 ? onto.row : null); if (far <= 3.3) break;
    const was = draft.row; draft.row = d.addRoad(draft.plan); draft.laid = true; const e = draft.plan.h; draft.dir = e; draft.plan = null; sfx.place('deck'); view.setDesign(d, { shy: true }); view.paintMarks(d, tool, null);
  }
  const J = i => typeof i === 'string' ? d.joints.get(i) : i; view.sketch(draft.plan ? [{ quad: [J(draft.plan.al), J(draft.plan.ar), J(draft.plan.bl), J(draft.plan.br)] }] : []);
}
function aimDraft(x, y, touch) {
  if (draft.row) return drawRoad(x, y, touch);
  const j = draft.joint; if (tool === 'move') { const p = spot(x, y, draft.sheet); if (p && !inRock(p) && d.move(j.id, p, false)) moved(j); return; }
  const M = MATERIALS[tool], gap = q => Math.hypot(q.x - j.x, q.y - j.y, q.z - j.z); let to = jointAt(x, y, touch ? 16 : 13, j, tool, draft.sheet), far = null;
  // A joint under the finger that is out of reach: say so, and show the whole length in red unless the finger may mean the air in front of it
  if (!to && !M.lift) { far = jointAt(x, y, touch ? 20 : 11); if (far && (far.id === j.id || far.balloon || gap(far) <= M.max + 0.02)) far = null; const air = far && spot(x, y, draft.sheet, 0); if (far) tip(`That joint is ${gap(far).toFixed(1)} m away. ${M.name} reaches ${M.max} m.`); if (far && !(air && gap(air) <= M.max)) { draft.to = null; draft.plan = []; draft.far = true; view.sketch([{ m: tool, a: j, b: far }], false); return; } }
  if (draft.far && !far) tip(TIPS[tool]()); draft.far = !!far; draft.to = to || spot(x, y, draft.sheet, M.max); draft.plan = draft.to ? d.planBeam(tool, j, draft.to, false) : []; const ok = draft.to && (draft.to.id || !inRock(draft.to)); view.sketch((draft.plan.length || !draft.to ? draft.plan : []).map(([a, b]) => ({ m: tool, a, b })), ok); if (!ok) draft.plan = [];
}
const moved = j => { view.setDesign(d, { shy: true }); view.paintMarks(d, tool, j.id); if (from?.id === j.id) view.arrows(j, axesAt(j)); };
function endDraft(ok) {
  const q = draft; draft = null; view.sketch([]); view.showSheet(null); if (!q) return;
  if (q.was) { if (ok && q.row && q.plan) { d.addRoad(q.plan); sfx.place('deck'); } if (!ok) d.load(JSON.parse(q.was)); if (from) from = d.joints.get(from.id) || null; if (JSON.stringify(d.save()) !== q.was) { undo.push(q.was); redo = []; broke = null; keep(); } refresh(); return; }
  if (ok && q.to && q.plan.length) place(q.joint, q.to); else { from = null; refresh(); }
}
// One piece at a time. A joint made in the air stays chosen, so the next piece goes on from there
function place(a, to) { const n = d.n, made = change(() => d.addBeam(tool, a, to, false)); if (!made) return false; const j = !to.id && d.near(to); sfx.place(tool === 'wood' ? 'timber' : 'vine'); from = j && !j.balloon && +j.id.slice(1) >= n ? j : null; refresh(); return true; }
const begin = j => { const S = sheetAt(j); draft = { joint: j, sheet: S, plan: [] }; if (tool === 'move') { draft.was = JSON.stringify(d.save()); from = j; view.arrows(j, axesAt(j)); } else view.arrows(null); view.showSheet(S); };
function wipe(x, y) { const it = view.hit(x, y); if (it) { sfx.erase(); change(() => d.remove(it.kind, it.id)); } }

// ----- pointer -----
const el = $('view'), down = new Map(); let mode = null, start = null, pinch = null;
el.addEventListener('contextmenu', e => e.preventDefault());
el.addEventListener('pointerdown', e => {
  el.setPointerCapture(e.pointerId); down.set(e.pointerId, [e.clientX, e.clientY]); el.focus?.(); wake(); const touch = e.pointerType !== 'mouse'; start = { x: e.clientX, y: e.clientY, moved: false, touch, button: e.button }; view.place();
  if (down.size === 2) { if (draft) endDraft(false); mode = 'pinch'; pinch = null; return; } if (down.size > 2) return; if (e.button === 1) { e.preventDefault(); mode = 'turn'; return; }
  if (e.button === 2) { mode = 'right'; if (draft) { endDraft(false); mode = null; } return; } mode = 'turn'; if (sim || tool === 'look') return;
  if (tool === 'road') { const g = rowAt(e.clientX, e.clientY, reach(touch) + 6); if (g) { draft = { row: g.row, was: JSON.stringify(d.save()) }; mode = 'draft'; view.showSheet({ p: g.p, u: [d.heading(g.row)[0], 0, d.heading(g.row)[1]], v: [-d.heading(g.row)[1], 0, d.heading(g.row)[0]] }); } }
  else if (tool !== 'erase') { const j = jointAt(e.clientX, e.clientY, reach(touch)); const a = from && view.arrowAt(e.clientX, e.clientY, touch ? 22 : 12); start.joint = j && !(tool === 'move' && j.fixed) ? j : null; const o = a && view.screen(from); if (a && Math.hypot(o.x - e.clientX, o.y - e.clientY) > (touch ? 17 : 11)) { const r = view.run(a), l = r.x * r.x + r.y * r.y; mode = 'arrow'; draft = { joint: from, axis: a.v, was: JSON.stringify(d.save()), at: { ...from }, px: r.x / l, py: r.y / l, arrow: true }; } else if (start.joint) mode = 'draft'; }
});
el.addEventListener('pointermove', e => {
  if (!down.has(e.pointerId)) { if (!sim && !draft && e.pointerType === 'mouse' && tool === 'erase') view.paintPiece(view.hit(e.clientX, e.clientY), 0xb01208); return; }
  const [ox, oy] = down.get(e.pointerId), x = e.clientX, y = e.clientY; down.set(e.pointerId, [x, y]); if (!start.moved && Math.hypot(x - start.x, y - start.y) > (mode === 'arrow' ? 2 : start.touch ? 9 : 4)) start.moved = true;
  if (mode === 'pinch') { const p = [...down.values()]; if (p.length < 2) return; const q = { x: (p[0][0] + p[1][0]) / 2, y: (p[0][1] + p[1][1]) / 2, l: Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]), a: Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]) }; if (pinch) { view.pan(q.x - pinch.x, q.y - pinch.y); view.zoom(pinch.l / q.l); let w = q.a - pinch.a; if (Math.abs(w) > Math.PI) w -= Math.sign(w) * 2 * Math.PI; view.goal.az += w; } pinch = q; return; }
  if (!start.moved) return; if (mode === 'turn') view.turn(x - ox, y - oy, start.touch ? 1.5 : 1); else if (mode === 'arrow') { const q = draft, s = Math.round(((x - start.x) * q.px + (y - start.y) * q.py) / STEP) * STEP, p = { x: q.at.x + q.axis[0] * s, y: q.at.y + q.axis[1] * s, z: q.at.z + q.axis[2] * s }; if (!inRock(p) && d.move(q.joint.id, p, false)) moved(q.joint); } else if (mode === 'draft') { if (!draft && start.joint) { from = null; begin(start.joint); } if (draft) aimDraft(x, y, start.touch); }
});
const up = e => {
  if (!down.delete(e.pointerId)) return; const m = mode; if (down.size) { pinch = null; return; } mode = null; if (e.type === 'pointercancel') { endDraft(false); return; } const x = e.clientX, y = e.clientY;
  if (m === 'right') { if (!sim && !start.moved) { if (from) { from = null; refresh(); } else wipe(x, y); } return; } if (m === 'pinch') return;
  if (start.moved) { if (m === 'draft' || m === 'arrow') endDraft(true); return; } if (sim) return;
  // A tap: pick a joint, then a second joint or a spot on the sheet
  draft = null; view.sketch([]); if (m === 'arrow') return refresh(); if (!from) setTimeout(sweep, 0, x, y); if (tool === 'erase') return wipe(x, y); if (tool === 'road' || tool === 'look') { view.showSheet(null); refresh(); return; }
  const j = start.joint; if (tool === 'move') { from = j && from?.id !== j.id ? j : null; refresh(); return; }
  if (!from) { from = j; refresh(); return; } if (j && j.id === from.id) { from = null; refresh(); return; }
  // A joint that can be reached wins, then the spot on the sheet. One out of reach may just lie behind it, so it comes last
  const gap = p => Math.hypot(p.x - from.x, p.y - from.y, p.z - from.z), air = start.button === 0 && spot(x, y, sheetAt(from), 0), at = jointAt(x, y, start.touch ? 18 : 13, from, tool) || (air && gap(air) <= MATERIALS[tool].max + 0.02 && !inRock(air) ? air : j || air), far = at && Math.hypot(at.x - from.x, at.y - from.y, at.z - from.z) > MATERIALS[tool].max + 0.02;
  if (at?.id && far) { from = at; refresh(); sfx.nope(); tip(`Too far apart: ${MATERIALS[tool].name.toLowerCase()} reaches ${MATERIALS[tool].max} m. This joint is chosen now.`); return; } if (!at || far || !at.id && inRock(at) || !place(from, at)) { from = null; refresh(); }
};
el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
el.addEventListener('wheel', e => { e.preventDefault(); view.zoom(Math.exp(e.deltaY * 0.001)); }, { passive: false });

// ----- test drive -----
function go() {
  $('result').hidden = true; if (sim) { broke = sim.first; stop(); return; } endDraft(false); from = null; view.showSheet(null); broke = null; view.setDesign(d, { shy: true }); view.clear(view.marks); view.paintPiece(null); sim = new Sim(LEVEL, d.plain()); wake(); sfx.go(); debt = 0; if (LEVEL.links.length && view.seen < LEVEL.views.length - 1) ride = { from: { ...view.goal }, last: { ...view.goal } }; view.arrows(null); refresh(); tip('Green is relaxed, red is about to break.');
}
function stop() { if (ride && !sim.first) view.goal = { ...ride.from }; ride = null; sim = null; refresh(); }
// The camera rides along with the convoy until the player moves it, and is put back afterwards
let ride = null; const same = (a, b) => ['x', 'y', 'z', 'az', 'el', 'd'].every(k => a[k] === b[k]);
function chase(dt) {
  if (!ride || sim.state === 'won') return; const g = view.goal; if (!same(g, ride.last)) { ride = null; return; }
  const out = sim.cars.filter(c => !c.home), spots = LEVEL.views.slice(0, -1), k = 1 - Math.exp(-dt * (slow ? 0.6 : 1.6)); if (!out.length) return;
  // Halfway between the front car and the middle of the convoy; after a fall, the car that fell
  const at = (c, q) => (c.nodes[0][q] + c.nodes[3][q]) / 2, low = [...out].sort((a, b) => at(a, 'y') - at(b, 'y'))[0], mid = q => sim.state === 'lost' ? Math.max(at(low, q), q === 'y' ? -4 : -1e9) : (at(out[0], q) + out.reduce((s, c) => s + at(c, q), 0) / out.length) / 2, p = ride.fell || { x: mid('x'), y: mid('y'), z: mid('z') }; if (sim.state === 'lost') ride.fell = p;
  let w = 0, az = 0, el = 0, d = 0; for (const v of spots) { const q = 1 / (Math.hypot(v.x - p.x, v.z - p.z) + 2) ** 3; w += q; az += v.az * q; el += v.el * q; d += v.d * q; }
  for (const q of 'xyz') g[q] += (p[q] - g[q]) * k;
  const turn = az / w - g.az, t = turn - Math.round(turn / 6.2832) * 6.2832; g.az += t * k * 0.6; g.el += (el / w - g.el) * k * 0.6; g.d += (d / w * 0.9 - g.d) * k * 0.6; ride.last = { ...g };
}
function done() {
  const won = sim.state === 'won', within = won && !limit(), got = [within, within && !sim.first, within && d.cost <= LEVEL.thrifty]; if (within) sfx.win(); else sfx.bump(); const num = v => v.toLocaleString('en-US');
  if (LEVEL.budget && !kept && within) { const old = medals[LEVEL.id] || []; medals[LEVEL.id] = got.map((v, i) => v || !!old[i]); put('bridges-worlds.medals', medals); }
  $('verdict').textContent = !won ? 'Down it goes' : within ? LEVEL.cars.length > 1 ? 'They made it!' : 'It made it!' : 'Over budget'; $('detail').textContent = won ? `The hardest-working piece reached ${Math.round(Math.min(1, sim.peak) * 100)}% of its limit.` : sim.why + '. ' + (sim.first ? `Broke first: ${sim.first.name}, ${sim.first.how}.` : 'Nothing broke.');
  $('medals').hidden = !LEVEL.budget; $('medals').innerHTML = LEVEL.budget ? [[`Everyone crossed for ${num(LEVEL.budget)} or less`, got[0]], ['Nothing broke', got[1]], [`Spent ${num(LEVEL.thrifty)} or less`, got[2]]].map(([t, on]) => `<li class="${on ? 'on' : ''}">${t}</li>`).join('') : '';
  $('again').textContent = won ? 'Keep building' : 'Fix the bridge'; $('result').hidden = false; $('again').focus({ preventScroll: true });
}

// ----- buttons and keys -----
// The map card: what this map is, who crosses, and the way to the practice gap and back
function card() { $('mapName').textContent = LEVEL.name; $('mapWorld').textContent = LEVEL.world || 'A single gap to try the tools'; $('mapText').textContent = LEVEL.id === 'sky1' ? 'Carry a buggy, a truck and a cargo hauler to the high island. The rock with the yellow knob drifts, so stiff wood tied to it will snap. Balloons can hold up what nothing else reaches.' : 'Curve a road to the other island and get the truck across. There is no budget here.'; $('mapMedals').hidden = !LEVEL.budget; $('mapMedals').innerHTML = [0, 1, 2].map(i => `<i class="${medals[LEVEL.id]?.[i] ? 'on' : ''}"></i>`).join(''); $('swap').textContent = LEVEL.id === 'sky1' ? 'Practice gap' : 'Sky islands 1'; $('card').hidden = false; }
$('title').onclick = () => { if (!sim) card(); }; $('play').onclick = () => { $('card').hidden = true; wake(); }; $('swap').onclick = () => { put('bridges-worlds.map', LEVEL.id === 'sky1' ? 'bend' : 'sky1'); location.reload(); };
$('title').textContent = LEVEL.name; if (LEVEL.world) { const w = document.createElement('span'); w.textContent = LEVEL.world + ': '; $('title').prepend(w); } document.querySelector('[data-tool=balloon]').hidden = !LEVEL.balloons; card();
// The hidden broom: a tap on it, when nothing stands in front of it
function sweep(x, y) { if (!view.broom || medals.broom) return; const s = view.screen(view.broom.position.clone().addScaledVector(view.broom.userData.way, 0.5)); if (s.z < 1 && Math.hypot(s.x - x, s.y - y) < 16 && view.aim(x, y).intersectObjects([view.ground, view.broom], false)[0]?.object === view.broom) { medals.broom = 1; put('bridges-worlds.medals', medals); sfx.sweep(); tip('You found the hidden broom!'); } }
const pick = t => { if (sim) return; endDraft(false); tool = t; from = null; view.showSheet(null); view.paintPiece(null); refresh(); };
for (const b of document.querySelectorAll('[data-tool]')) b.onclick = () => pick(b.dataset.tool);
const turnSheet = () => { const o = ['auto', 'side', 'top', 'front']; sheet = o[(o.indexOf(sheet) + 1) % 4]; refresh(); if (from) view.showSheet(sheetAt(from)); }, slope = s => { rise = Math.max(-0.75, Math.min(0.75, (rise || 0) + s * 0.25)); refresh(); };
$('sheet').onclick = turnSheet; $('rise').onclick = () => { rise = rise === null ? 0 : null; refresh(); }; $('less').onclick = () => slope(-1); $('more').onclick = () => slope(1); $('undo').onclick = () => back(undo, redo); $('redo').onclick = () => back(redo, undo); $('go').onclick = go; $('look').onclick = () => { view.reset((view.seen + 1) % LEVEL.views.length); refresh(); }; const pace = () => { $('slow').setAttribute('aria-pressed', slow); $('fast').setAttribute('aria-pressed', fast); }; $('slow').onclick = () => { slow = !slow; fast = false; pace(); }; $('fast').onclick = () => { fast = !fast; slow = false; pace(); };
$('again').onclick = () => { $('result').hidden = true; broke = sim?.first || null; stop(); }; $('clear').onclick = () => { if (!sim) { kept = null; change(() => d.load({ n: d.n })); } };
$('example').onclick = () => { if (sim) return; const was = kept; kept = was ? null : d.save(); from = null; change(() => d.load(was || example(LEVEL).save())); };
// The pad: push it to fly over the ground, and hold an arrow to rise or sink. Works while building and during a test
const stick = { x: 0, y: 0, up: 0 }, pad = $('pad'), knob = $('knob');
const push = e => { const r = pad.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; knob.style.translate = `${x * R * 0.55}px ${y * R * 0.55}px`; }, drop = () => { stick.x = stick.y = 0; knob.style.translate = ''; };
pad.addEventListener('pointerdown', e => { pad.setPointerCapture(e.pointerId); push(e); }); pad.addEventListener('pointermove', e => { if (pad.hasPointerCapture(e.pointerId)) push(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, drop);
for (const [i, s] of [['rise1', 1], ['sink', -1]]) { const b = $(i); b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); stick.up = s; }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { stick.up = 0; }); b.addEventListener('contextmenu', e => e.preventDefault()); }
const held = new Set(); addEventListener('keydown', e => {
  const k = e.key.toLowerCase(); if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) { e.preventDefault(); k === 'y' || e.shiftKey ? back(redo, undo) : back(undo, redo); return; } if (e.ctrlKey || e.metaKey || e.altKey) return; if (k === ' ' || k === 'enter' && !$('card').hidden) { e.preventDefault(); if (!e.repeat) { if (!$('card').hidden) $('play').onclick(); else if (!$('result').hidden) $('again').onclick(); else go(); } return; }
  if ('wasd'.includes(k)) held.add(k); else if (k === 'r') view.reset(view.seen); else if (sim) return; else if ('12345'.includes(k)) pick(['road', 'wood', 'rope', 'move', 'erase'][k - 1]); else if (k === 'b' && LEVEL.balloons) pick('balloon'); else if (k === 'c') pick('look'); else if (k === 'm') pick('move'); else if (k === 'e') pick('erase'); else if (k === 'q') turnSheet(); else if (k === 'escape') { endDraft(false); from = null; view.showSheet(null); refresh(); }
});
addEventListener('keyup', e => held.delete(e.key.toLowerCase())); addEventListener('blur', () => { held.clear(); drop(); stick.up = 0; });
for (const b of document.querySelectorAll('button')) b.addEventListener('pointerup', () => b.blur());

addEventListener('resize', () => { view.size(); fit(); }); view.size(); refresh(); document.fonts?.ready.then(fit);
let last = performance.now(), debt = 0;
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (t - last) / 1000); last = t; const p = dt * 620; if (held.size) view.pan((held.has('a') ? p : 0) - (held.has('d') ? p : 0), (held.has('w') ? p : 0) - (held.has('s') ? p : 0));
  if (stick.x || stick.y || stick.up) { const v = dt * (5 + view.goal.d * 0.4); view.fly(stick.x * v, -stick.y * v, stick.up * v * 0.7); }
  if (sim) { debt += dt * (slow ? 0.25 : fast ? 2 : 1); const n = Math.min(SUB * 4, Math.floor(debt / H)), was = sim.state; debt = n === SUB * 4 ? 0 : debt - n * H; sim.run(n); for (const e of sim.events.splice(0).slice(0, 3)) sfx.snap(e.piece.m === 'rope' || e.piece.m === 'balloon' ? 'vine' : 'timber'); if (was === 'run' && sim.state !== 'run') done(); view.follow(sim); chase(dt); sim.cars.forEach((c, i) => view.poseCar(view.cars[i], c.nodes, c.steer, c.speed * dt * (slow ? 0.25 : fast ? 2 : 1))); view.drift(sim.offset); }
  view.draw(dt);
}
requestAnimationFrame(frame);
self.test3d = { view, get d() { return d; }, get sim() { return sim; }, refresh };      // for checks from the console
