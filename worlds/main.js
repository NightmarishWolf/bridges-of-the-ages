// The 3D building test: tools, touch, mouse and keys.
import { Sim, MATERIALS } from './physics3.js';
import { LEVEL } from './level.js';
import { Design, example, STEP } from './design.js';
import { View } from './view.js';
const $ = id => document.getElementById(id), KEY = 'bridges-worlds-test.v1';
let view; try { view = new View($('view'), LEVEL); } catch (e) { $('fail').hidden = false; throw e; }
const stored = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
let d; try { d = new Design(LEVEL, stored()); d.cost; } catch { d = new Design(LEVEL); }
let tool = 'road', both = true, sheet = 'auto', rise = 0, from = null, draft = null, sim = null, slow = false, broke = null, undo = [], redo = [], kept = null;

// ----- state -----
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(d.save())); } catch { /* not kept in a private window */ } };
function change(f) { const was = JSON.stringify(d.save()), r = f(); if (JSON.stringify(d.save()) !== was) { undo.push(was); if (undo.length > 100) undo.shift(); redo = []; broke = null; keep(); } refresh(); return r; }
function back(a, b) { if (sim || !a.length) return; b.push(JSON.stringify(d.save())); d.load(JSON.parse(a.pop())); from = null; broke = null; keep(); refresh(); }
const TIPS = {
  road: () => !d.panels.length ? 'Drag the yellow dot to lay road. Curve it towards the other island.' : !linked() ? 'Keep dragging from the yellow dot. End on the other island’s dot to join them.' : 'Joined. Now hold the road up with wood or rope. Drag any dot to add a branch.',
  wood: () => 'Drag from a joint, or tap one joint and then another. Each road edge needs holding up.', rope: () => 'Rope only pulls. Hang the road from the stone posts, or stop it swaying.',
  move: () => 'Drag a white joint to move it.', erase: () => 'Tap a piece to remove it.',
  look: () => 'Drag to look around. Use the round pad to fly, and the arrows beside it to go up and down.' };
const linked = () => { const s = new Set(['R0']); for (let k = -1; k !== s.size;) { k = s.size; for (const p of d.panels) if (s.has(p.a) || s.has(p.b)) { s.add(p.a); s.add(p.b); } } return s.has('R1'); };
function refresh() {
  if (!sim) { view.setDesign(d, { broke }); view.paintMarks(d, tool, from?.id || null); rest(); } $('cost').textContent = d.cost.toLocaleString('en-US'); $('undo').disabled = !undo.length || !!sim; $('redo').disabled = !redo.length || !!sim; $('example').textContent = kept ? 'Back to mine' : 'Example';
  for (const b of document.querySelectorAll('[data-tool]')) b.setAttribute('aria-pressed', b.dataset.tool === tool); $('mirror').setAttribute('aria-pressed', both); $('mirror').textContent = both ? 'Mirror on' : 'Mirror off'; $('slope').hidden = tool !== 'road'; for (const i of ['sheet', 'mirror']) $(i).hidden = !['wood', 'rope', 'move'].includes(tool);
  $('sheet').textContent = 'Sheet: ' + { auto: 'auto', side: 'side', top: 'flat', front: 'across' }[sheet]; $('rise').textContent = rise ? (rise > 0 ? 'Up ' : 'Down ') + Math.abs(rise) * 100 + ' cm' : 'Level'; $('go').textContent = sim ? 'Stop' : 'Go'; $('go').classList.toggle('stop', !!sim); document.body.classList.toggle('run', !!sim);
  tip(broke ? `Broke first: ${broke.name}, ${broke.how}. It is marked in red.` : TIPS[tool]()); fit();
}
const tip = t => { $('tip').textContent = t; };
function fit() { document.body.style.setProperty('--over', innerWidth > 1260 ? '14px' : innerHeight - $('dock').getBoundingClientRect().top + 12 + 'px'); const t = $('tip').getBoundingClientRect().bottom, b = innerHeight - $('dock').getBoundingClientRect().top; view.frameIn([t, b]); }
function rest() { const [x, y, z] = LEVEL.spawn, at = (u, v, w) => ({ x: x + u, y: y + 0.4 + v, z: z + w }); view.poseTruck([at(0.95, 0, -0.75), at(0.95, 0, 0.75), at(-0.95, 0, -0.75), at(-0.95, 0, 0.75)]); }

// ----- building -----
// The sheet through a joint. It follows the road there, so straight down and straight across always stay on the grid
function sheetAt(j) {
  const h = j.h || [1, 0], f = [h[0], 0, h[1]], r = [-h[1], 0, h[0]], up = [0, 1, 0], S = { side: { p: j, u: f, v: up }, top: { p: j, u: f, v: r }, front: { p: j, u: r, v: up } }; if (sheet !== 'auto') return S[sheet];
  const c = view.cam.position, e = [c.x - j.x, c.y - j.y, c.z - j.z], l = Math.hypot(...e), face = n => Math.abs(n[0] * e[0] + n[1] * e[1] + n[2] * e[2]) / l, score = { side: face(r), front: face(f), top: face(up) * 0.75 }; return S[Object.keys(score).reduce((a, b) => score[b] > score[a] ? b : a)];
}
const reach = touch => touch ? 30 : 18;
// While drawing, joints that are not on the sheet only catch the pointer from close by, because they may just happen to lie behind it
function jointAt(x, y, R, skip, m, S) { const n = S && [S.u[1] * S.v[2] - S.u[2] * S.v[1], S.u[2] * S.v[0] - S.u[0] * S.v[2], S.u[0] * S.v[1] - S.u[1] * S.v[0]]; let best = null, top = R; for (const j of d.joints.values()) { if (j.id === skip?.id) continue; if (skip && m && Math.hypot(j.x - skip.x, j.y - skip.y, j.z - skip.z) > MATERIALS[m].max + 0.02) continue; const s = view.screen(j), off = S && Math.abs((j.x - S.p.x) * n[0] + (j.y - S.p.y) * n[1] + (j.z - S.p.z) * n[2]) > 0.3, e = Math.hypot(s.x - x, s.y - y) * (off ? 2 : 1) + (s.z > 1 ? 1e4 : 0) + s.z * 2; if (e < top + 2) { const q = e - 2; if (q < top) { top = q; best = j; } } } return best; }
const rowAt = (x, y, R) => view.grips.map(g => { const s = view.screen(g.p); return { g, e: Math.hypot(s.x - x, s.y - y) - (g.open ? 8 : 0) }; }).filter(o => o.e < R).sort((a, b) => a.e - b.e)[0]?.g;
// Where the pointer is on the sheet, on the half-metre grid and no further than the piece can reach
function spot(x, y, S, max) {
  const q = view.on(x, y, S); if (!q) return null; const e = [q.x - S.p.x, q.y - S.p.y, q.z - S.p.z]; let a = e[0] * S.u[0] + e[1] * S.u[1] + e[2] * S.u[2], b = e[0] * S.v[0] + e[1] * S.v[1] + e[2] * S.v[2];
  const l = Math.hypot(a, b); if (max && l > max) { a *= max / l; b *= max / l; } const g = v => Math.round(v / STEP) * STEP; let u = g(a), v = g(b); if (max) while (Math.hypot(u, v) > max) Math.abs(u) > Math.abs(v) ? u -= Math.sign(u) * STEP : v -= Math.sign(v) * STEP;
  return { x: S.p.x + S.u[0] * u + S.v[0] * v, y: S.p.y + S.u[1] * u + S.v[1] * v, z: S.p.z + S.u[2] * u + S.v[2] * v };
}
function aimDraft(x, y, touch) {
  const J = i => typeof i === 'string' ? d.joints.get(i) : i;
  if (draft.row) { const c = d.centre(draft.row), q = view.on(x, y, { p: c, u: [1, 0, 0], v: [0, 0, 1] }), g = rowAt(x, y, reach(touch) + 8); if (!q) return; draft.plan = d.planRoad(draft.row, g && g.row !== draft.row ? g.p : q, rise, g && g.row !== draft.row ? g.row : null); view.sketch([{ quad: [J(draft.plan.al), J(draft.plan.ar), J(draft.plan.bl), J(draft.plan.br)] }]); return; }
  const j = draft.joint; if (tool === 'move') { const p = spot(x, y, draft.sheet); if (p && d.move(j.id, p, both)) { view.setDesign(d, { shy: true }); view.paintMarks(d, tool, j.id); } return; }
  draft.to = jointAt(x, y, touch ? 16 : 13, j, tool, draft.sheet) || spot(x, y, draft.sheet, MATERIALS[tool].max); draft.plan = draft.to ? d.planBeam(tool, j, draft.to, both) : []; view.sketch(draft.plan.map(([a, b]) => ({ m: tool, a, b })));
}
function endDraft(ok) {
  const q = draft; draft = null; view.sketch([]); view.showSheet(null); if (!q) return; if (q.was) { const now = JSON.stringify(d.save()); if (!ok) d.load(JSON.parse(q.was)); else if (now !== q.was) { undo.push(q.was); redo = []; broke = null; keep(); } refresh(); return; }
  if (ok && q.row && q.plan) change(() => d.addRoad(q.plan)); else if (ok && q.to && q.plan.length) { change(() => d.addBeam(tool, q.joint, q.to, both)); } else refresh();
}
const begin = j => { const S = sheetAt(j); draft = { joint: j, sheet: S, plan: [] }; if (tool === 'move') draft.was = JSON.stringify(d.save()); view.showSheet(S); };
function wipe(x, y) { const it = view.hit(x, y); if (it) change(() => d.remove(it.kind, it.id)); }

// ----- pointer -----
const el = $('view'), down = new Map(); let mode = null, start = null, pinch = null;
el.addEventListener('contextmenu', e => e.preventDefault());
el.addEventListener('pointerdown', e => {
  el.setPointerCapture(e.pointerId); down.set(e.pointerId, [e.clientX, e.clientY]); el.focus?.(); const touch = e.pointerType !== 'mouse'; start = { x: e.clientX, y: e.clientY, moved: false, touch, button: e.button }; view.place();
  if (down.size === 2) { if (draft) endDraft(false); mode = 'pinch'; pinch = null; return; } if (down.size > 2) return; if (e.button === 1) { e.preventDefault(); mode = 'turn'; return; }
  if (e.button === 2) { mode = 'right'; if (draft) { endDraft(false); mode = null; } return; } mode = 'turn'; if (sim || tool === 'look') return;
  if (tool === 'road') { const g = rowAt(e.clientX, e.clientY, reach(touch) + 6); if (g) { draft = { row: g.row, sheet: true }; mode = 'draft'; view.showSheet({ p: g.p, u: [d.heading(g.row)[0], 0, d.heading(g.row)[1]], v: [-d.heading(g.row)[1], 0, d.heading(g.row)[0]] }); } }
  else if (tool !== 'erase') { const j = jointAt(e.clientX, e.clientY, reach(touch)); if (j && !(tool === 'move' && j.fixed)) { start.joint = j; mode = 'draft'; if (!from || from.id === j.id || tool === 'move') begin(j); } }
});
el.addEventListener('pointermove', e => {
  if (!down.has(e.pointerId)) { if (!sim && !draft && e.pointerType === 'mouse' && tool === 'erase') view.paintPiece(view.hit(e.clientX, e.clientY), 0xb01208); return; }
  const [ox, oy] = down.get(e.pointerId), x = e.clientX, y = e.clientY; down.set(e.pointerId, [x, y]); if (!start.moved && Math.hypot(x - start.x, y - start.y) > (start.touch ? 9 : 4)) start.moved = true;
  if (mode === 'pinch') { const p = [...down.values()]; if (p.length < 2) return; const q = { x: (p[0][0] + p[1][0]) / 2, y: (p[0][1] + p[1][1]) / 2, l: Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]), a: Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]) }; if (pinch) { view.pan(q.x - pinch.x, q.y - pinch.y); view.zoom(pinch.l / q.l); let w = q.a - pinch.a; if (Math.abs(w) > Math.PI) w -= Math.sign(w) * 2 * Math.PI; view.goal.az += w; } pinch = q; return; }
  if (!start.moved) return; if (mode === 'turn') view.turn(x - ox, y - oy, start.touch ? 1.5 : 1); else if (mode === 'draft') { if (!draft && start.joint) { from = null; begin(start.joint); } if (draft) aimDraft(x, y, start.touch); }
});
const up = e => {
  if (!down.delete(e.pointerId)) return; const m = mode; if (down.size) { pinch = null; return; } mode = null; if (e.type === 'pointercancel') { endDraft(false); return; } const x = e.clientX, y = e.clientY;
  if (m === 'right') { if (!sim && !start.moved) { if (from) { from = null; refresh(); } else wipe(x, y); } return; } if (m === 'pinch') return;
  if (start.moved) { if (m === 'draft') endDraft(true); return; } if (sim) return;
  // A tap: pick a joint, then a second joint or a spot on the sheet
  if (draft) { const q = draft; draft = null; view.sketch([]); if (q.row || tool === 'move') { view.showSheet(null); refresh(); return; } if (from?.id === q.joint.id) { from = null; view.showSheet(null); } else from = q.joint; refresh(); return; }
  if (tool === 'erase') return wipe(x, y);
  if (from && MATERIALS[tool]) { const to = start.joint || (start.button === 0 ? spot(x, y, sheetAt(from), 0) : null), n = to ? change(() => d.addBeam(tool, from, to, both)) : 0; if (n) { from = null; view.showSheet(null); refresh(); } else if (start.joint) { from = null; view.showSheet(null); refresh(); tip(`Too far apart. ${MATERIALS[tool].name} reaches ${MATERIALS[tool].max} m.`); } else { from = null; view.showSheet(null); refresh(); } }
};
el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
el.addEventListener('wheel', e => { e.preventDefault(); view.zoom(Math.exp(e.deltaY * 0.001)); }, { passive: false });

// ----- test drive -----
function go() {
  $('result').hidden = true; if (sim) { broke = sim.first; stop(); return; } endDraft(false); from = null; view.showSheet(null); broke = null; view.setDesign(d, { shy: true }); view.clear(view.marks); view.paintPiece(null); sim = new Sim(LEVEL, d.plain()); refresh(); tip('Green is relaxed, red is about to break.');
}
function stop() { sim = null; refresh(); }
function done() { const won = sim.state === 'won'; $('verdict').textContent = won ? 'It made it!' : sim.why; $('detail').textContent = won ? `Cost ${d.cost.toLocaleString('en-US')}. The hardest-working piece reached ${Math.round(sim.peak * 100)}% of its limit.` : sim.first ? `Broke first: ${sim.first.name}, ${sim.first.how}.` : 'Nothing broke.'; $('again').textContent = won ? 'Keep building' : 'Fix the bridge'; $('result').hidden = false; $('again').focus({ preventScroll: true }); }

// ----- buttons and keys -----
const pick = t => { if (sim) return; endDraft(false); tool = t; from = null; view.showSheet(null); view.paintPiece(null); refresh(); };
for (const b of document.querySelectorAll('[data-tool]')) b.onclick = () => pick(b.dataset.tool);
const turnSheet = () => { const o = ['auto', 'side', 'top', 'front']; sheet = o[(o.indexOf(sheet) + 1) % 4]; refresh(); if (from) view.showSheet(sheetAt(from)); }, flip = () => { both = !both; refresh(); }, slope = s => { rise = Math.max(-0.75, Math.min(0.75, rise + s * 0.25)); refresh(); };
$('sheet').onclick = turnSheet; $('mirror').onclick = flip; $('less').onclick = () => slope(-1); $('more').onclick = () => slope(1); $('undo').onclick = () => back(undo, redo); $('redo').onclick = () => back(redo, undo); $('go').onclick = go; $('look').onclick = () => view.reset(); $('slow').onclick = () => { slow = !slow; $('slow').setAttribute('aria-pressed', slow); };
$('again').onclick = () => { $('result').hidden = true; broke = sim?.first || null; stop(); }; $('clear').onclick = () => { if (!sim) { kept = null; change(() => d.load({ n: d.n })); } };
$('example').onclick = () => { if (sim) return; const was = kept; kept = was ? null : d.save(); from = null; change(() => d.load(was || example(LEVEL).save())); };
// The pad: push it to fly over the ground, and hold an arrow to rise or sink. Works while building and during a test
const stick = { x: 0, y: 0, up: 0 }, pad = $('pad'), knob = $('knob');
const push = e => { const r = pad.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; knob.style.translate = `${x * R * 0.55}px ${y * R * 0.55}px`; }, drop = () => { stick.x = stick.y = 0; knob.style.translate = ''; };
pad.addEventListener('pointerdown', e => { pad.setPointerCapture(e.pointerId); push(e); }); pad.addEventListener('pointermove', e => { if (pad.hasPointerCapture(e.pointerId)) push(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, drop);
for (const [i, s] of [['rise1', 1], ['sink', -1]]) { const b = $(i); b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); stick.up = s; }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { stick.up = 0; }); b.addEventListener('contextmenu', e => e.preventDefault()); }
const held = new Set(); addEventListener('keydown', e => {
  const k = e.key.toLowerCase(); if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) { e.preventDefault(); k === 'y' || e.shiftKey ? back(redo, undo) : back(undo, redo); return; } if (e.ctrlKey || e.metaKey || e.altKey) return; if (k === ' ') { e.preventDefault(); if (!e.repeat) { if (!$('result').hidden) $('again').onclick(); else go(); } return; }
  if ('wasd'.includes(k)) held.add(k); else if (k === 'r') view.reset(); else if (sim) return; else if ('12345'.includes(k)) pick(['road', 'wood', 'rope', 'move', 'erase'][k - 1]); else if (k === 'c') pick('look'); else if (k === 'm') pick('move'); else if (k === 'e') pick('erase'); else if (k === 'q') turnSheet(); else if (k === 'f') flip(); else if (k === 'escape') { endDraft(false); from = null; view.showSheet(null); refresh(); }
});
addEventListener('keyup', e => held.delete(e.key.toLowerCase())); addEventListener('blur', () => { held.clear(); drop(); stick.up = 0; });
for (const b of document.querySelectorAll('button')) b.addEventListener('pointerup', () => b.blur());

addEventListener('resize', () => { view.size(); fit(); }); view.size(); refresh(); document.fonts?.ready.then(fit);
let last = performance.now(), debt = 0;
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (t - last) / 1000); last = t; const p = dt * 620; if (held.size) view.pan((held.has('a') ? p : 0) - (held.has('d') ? p : 0), (held.has('w') ? p : 0) - (held.has('s') ? p : 0));
  if (stick.x || stick.y || stick.up) { const v = dt * (5 + view.goal.d * 0.4); view.fly(stick.x * v, -stick.y * v, stick.up * v * 0.7); }
  if (sim) { debt += dt * (slow ? 0.25 : 1); let n = 0; while (debt >= 1 / 60 && n++ < 4) { debt -= 1 / 60; const was = sim.state; sim.step(); if (was === 'run' && sim.state !== 'run') done(); } if (n > 4) debt = 0; view.follow(sim); view.poseTruck(sim.car, sim.steer, sim.speed * dt * (slow ? 0.25 : 1)); }
  view.draw(dt);
}
requestAnimationFrame(frame);
self.test3d = { view, get d() { return d; }, get sim() { return sim; }, refresh };      // for checks from the console
