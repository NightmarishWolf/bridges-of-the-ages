// Bridges: Worlds, the 3D part of the game: its map, tools, touch, mouse and keys. js/main.js opens it and hands over the save and the sounds.
import { Sim, MATERIALS, SUB, H, LIFT, sideOf } from './physics3.js';
import { WORLDS, WORLD, ISLES } from './level.js';
import { Design, example } from './design.js';
import { View } from './view.js';
import { PAGE } from './ui.js';

const SLOTS = ['#8d4f1e', '#c2410c', '#1b6fc4', '#7a3fb0', '#0f766e', '#b3261a', '#a16207', '#334155', '#be185d', '#15803d'];
const LOCK = '<svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true"><path d="M3 7V5a4 4 0 0 1 8 0v2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="1" y="7" width="12" height="8" rx="2" fill="currentColor"/></svg>';
export const LEVELS3 = WORLDS;

// api: { store, save, sfx, wake, mixer, music, leave }
export function createWorlds(api) {
const { store, sfx } = api, host = document.createElement('div'); host.hidden = true; document.body.append(host); const root = host.attachShadow({ mode: 'open' }); root.innerHTML = PAGE;
const $ = id => root.getElementById(id), all = q => root.querySelectorAll(q), num = v => v.toLocaleString('en-US'), view = new View($('view'));
let active = false, screen = 'map', L = WORLDS[0], d = new Design(L), parked = null, tool = 'road', sheet = 'auto', rise = 0, edge = null, from = null, draft = null, sim = null, paused = false, speed = 1, broke = null, undo = [], redo = [], hint = false, clip = null, flip = {}, warned = 0;
// Three grids: along the road (it turns with the road), one fixed 3D grid for the whole map, or none
const cube = () => store.grid && !!store.grid3, half = v => Math.round(v * 2) / 2, onCube = p => ({ x: half(p.x), y: half(p.y), z: half(p.z) }), axis = h => !cube() ? h : Math.abs(h[0]) >= Math.abs(h[1]) ? [Math.sign(h[0]) || 1, 0] : [0, Math.sign(h[1])];
const step = () => cube() ? 0.5 : store.grid ? 0.25 : 1 / 32, isOpen = i => store.unlock || i === 0 || !!store.done[WORLDS[i].id] || !!store.done[WORLDS[i - 1].id], nextUp = () => { const i = WORLDS.findIndex((l, i) => !store.done[l.id] && isOpen(i)); return i < 0 ? WORLDS.length - 1 : i; };

// ----- the map of the world -----
let pins = [];
function show(s) { screen = host.dataset.screen = s; $('result').hidden = true; $('status').textContent = ''; }
function map(at = nextUp()) {
  sim = null; from = null; draft = null; paused = false; show('map'); view.setLevel(ISLES(WORLDS.map(l => !!store.done[l.id]))); const c = view.level.spots[at]; view.goal.x = view.now.x = c[0]; view.goal.z = view.now.z = c[2]; if (innerWidth < innerHeight) view.goal.d = view.now.d = 42; view.size(); const next = nextUp();
  $('continue').textContent = (store.done[WORLDS[0].id] ? 'Continue: ' : 'Play: ') + WORLDS[next].name; $('continue').onclick = () => play(next); $('world').textContent = `${WORLD.name}: ${WORLD.blurb.toLowerCase()}`; const n = WORLDS.filter(l => store.done[l.id]).length; $('count').textContent = `${n} of ${WORLDS.length} finished`;
  $('pins').innerHTML = WORLDS.map((l, i) => { const m = store.done[l.id]?.medals || []; return `<button class="pin ${i === next ? 'next' : ''} ${store.done[l.id] ? 'done' : ''}" ${isOpen(i) ? '' : 'disabled'}><b>${isOpen(i) ? i + 1 : LOCK}</b><span>${l.name}${isOpen(i) ? `<span class="pips" role="img" aria-label="${m.filter(Boolean).length} of 3 medals">${[0, 1, 2].map(k => `<i class="${m[k] ? 'on' : ''}"></i>`).join('')}</span>` : ''}</span></button>`; }).join('');
  pins = [...all('.pin')]; pins.forEach((b, i) => { b.onclick = () => play(i); }); view.frameIn([$('menu').getBoundingClientRect().bottom, innerHeight - $('foot').getBoundingClientRect().top]); api.music('sky');
}
const placePins = () => pins.forEach((b, i) => { const [x, y, z] = view.level.spots[i], s = view.screen({ x, y: y + 1.2, z }); b.style.transform = s.z < 1 ? `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)` : 'translate(-9999px,0)'; });

// ----- a level -----
function play(i) {
  api.wake(); L = WORLDS[i]; sim = null; try { d = new Design(L, store.designs[L.id]?.[0]); d.cost; } catch { d = new Design(L); }
  tool = 'road'; sheet = 'auto'; rise = 0; edge = from = draft = broke = clip = null; undo = []; redo = []; hint = paused = false; parked = new Sim(L, new Design(L).plain()); view.setLevel(L); show('build'); showGrid();
  $('title').innerHTML = `<span>${WORLD.name} ${i + 1}: </span>${L.name}`; root.querySelector('[data-tool=split]').hidden = !L.lift;
  $('mats').innerHTML = L.mats.map((m, n) => `<button data-tool="${m}" title="${MATERIALS[m].note} (${n + 1})"><em style="background:#${MATERIALS[m].color.toString(16).padStart(6, '0')}"></em><strong>${m === 'damper' ? 'Shock' : MATERIALS[m].name}</strong><small>${MATERIALS[m].cost}${MATERIALS[m].lift ? ' each' : ' a metre'}</small></button>`).join(''); for (const b of all('#mats button')) b.onclick = () => pick(b.dataset.tool);
  view.size(); refresh(); tip(L.tip); api.music('sky');
}
const keep = () => { store.designs[L.id] = [d.save()]; api.save(L.id); };
function change(f) { const was = JSON.stringify(d.save()), r = f(); if (from) from = d.joints.get(from.id) || null; if (JSON.stringify(d.save()) !== was) { undo.push(was); if (undo.length > 200) undo.shift(); redo = []; broke = null; keep(); } refresh(); return r; }
function back(a, b) { if (sim || !a.length) return; b.push(JSON.stringify(d.save())); d.load(JSON.parse(a.pop())); from = null; broke = null; keep(); refresh(); }
const beam = () => from ? 'Tap where the next piece goes, or drag an arrow to shift this joint.' : 'Tap a joint, then tap where the piece goes: another joint or the air. Dragging works too.';
const TIPS = {
  road: () => { if (linked()) return 'Joined. Every edge of the road needs something that holds it up.'; if (!d.panels.length && !edge) return L.tip + ` Drag from a yellow dot to place one piece of road, or hold ${matchMedia('(pointer:coarse)').matches ? 'Auto road' : 'Shift'} to lay it all the way.`; if (L.leap) return 'Build on from the far island until the landing is just behind the red zone.';
    const u = edge && ahead(edge), up = u ? Math.round((u.y - d.centre(edge).y) * 10) / 10 : 0; return (edge ? 'Tap where the next piece ends, or drag it from the orange dot.' : 'Drag from a yellow dot to place the next piece of road.') + (up ? ` The far side is ${Math.abs(up)} m ${up > 0 ? 'higher' : 'lower'}: use − and + to slope the road.` : '') + (matchMedia('(pointer:coarse)').matches ? '' : ' Hold Shift while you drag to lay it all the way.'); },
  wood: beam, steel: beam, damper: () => from ? beam() : 'A shock absorber gives way slowly. Put it under a landing.', spring: () => from ? beam() : 'A spring goes off when traffic presses on it, and throws it up.',
  piston: () => from ? beam() : 'A piston grows to twice its length while the bridge is open, and pushes.', rope: () => from ? beam() : 'Rope only pulls. Tap a joint, then a stone post or another joint.', cable: () => from ? beam() : 'Cable only pulls, but it is very strong and reaches 14 m.', winch: () => from ? beam() : 'A winch reels in to half its length when the airship comes. Hang a half of the bridge from it.',
  balloon: () => from ? 'Tap the air above this joint. The balloon pulls it up.' : 'Tap a joint, then the air above it. Good where there is nothing to hang from.',
  move: () => from ? 'Drag an arrow to move the joint one way only, or drag the joint itself.' : 'Tap a white joint to get arrows, or drag it.', erase: () => 'Tap a piece to remove it.', look: () => 'Drag to look around. Use the round pad to fly, and the arrows beside it to go up and down.',
  split: () => d.splits.length ? 'Each piece at a split joint goes with half 1 or half 2. Tap a number to change it.' : 'Tap the road joint where the bridge should open.',
  copy: () => clip ? `${clip.list.length} selected. Tap a joint to put a copy there: the yellow joint of the selection lands on it, turned along with the road.` : 'Drag a box round some pieces to select them.' };
// Every row that can be reached from one over road alone
const over = id => { const s = new Set([id]); for (let k = -1; k !== s.size;) { k = s.size; for (const p of d.panels) if (s.has(p.a) || s.has(p.b)) { s.add(p.a); s.add(p.b); } } return s; };
const linked = () => L.leap ? [...over(L.goal)].some(r => { const c = d.centre(r), z = L.zones[0]; return Math.abs(c.x - z.c[0]) < z.s[0] + 2.8; }) : L.spans.every(([a, b]) => over(a).has(b)), poor = () => d.cost > L.budget;
function refresh() {
  if (screen === 'map') return; $('cost').textContent = `${num(d.cost)} / ${num(L.budget)}`; $('budget').title = WORLD.money; $('bar').style.width = Math.min(100, d.cost / L.budget * 100) + '%'; $('budget').classList.toggle('over', poor()); if (sim) return;
  showGrid(); if (edge && (tool !== 'road' || !d.row(edge))) edge = null; view.setDesign(d, { broke }); view.paintMarks(d, tool === 'copy' || tool === 'split' ? 'move' : tool, tool === 'copy' ? clip?.from.id : from?.id || edge, from && MATERIALS[tool] ? MATERIALS[tool].max : 0); handles(); parked.cars.forEach((c, i) => view.poseCar(view.cars[i], c.nodes)); view.drift(null); view.pick(clip && new Set(clip.ids));
  for (const b of all('[data-tool]')) b.setAttribute('aria-pressed', b.dataset.tool === tool); for (const b of all('.held')) b.hidden = !clip; $('flipx').setAttribute('aria-pressed', !!flip.x); $('flipy').setAttribute('aria-pressed', !!flip.y); const mat = !!MATERIALS[tool] && tool !== 'road'; $('slope').hidden = mat || tool === 'move'; $('auto').hidden = tool !== 'road'; $('sheet').hidden = !mat && tool !== 'move';
  $('sheet').textContent = 'Sheet: ' + { auto: 'auto', side: 'side', top: 'flat', front: 'across' }[sheet]; $('rise').textContent = rise === null ? 'Height: auto' : rise ? (rise > 0 ? 'Up ' : 'Down ') + Math.abs(rise) * 100 + ' cm' : 'Level';
  $('undo').disabled = !undo.length; $('redo').disabled = !redo.length; $('clear').disabled = $('go').disabled = !d.panels.length && !d.beams.length; $('grid').textContent = 'Grid: ' + (cube() ? '3D' : store.grid ? 'road' : 'off'); $('hint').setAttribute('aria-pressed', hint); $('look').textContent = 'View: ' + L.views[(view.seen + 1) % L.views.length].name.toLowerCase();
  const model = hint && example(L); view.setHint(model || null, L.mats, SLOTS); all('#mats button').forEach((b, i) => { b.querySelector('.uses')?.remove(); const n = model ? (b.dataset.tool === 'road' ? model.panels.length : model.beams.filter(o => o.m === b.dataset.tool).length) : 0; if (n) b.insertAdjacentHTML('beforeend', `<span class="uses" title="${n} in the hint"><i style="background:${SLOTS[i]}">${i + 1}</i>${n}</span>`); });
  badges(); tip(broke ? `Broke first: ${broke.name}, ${broke.how}. It is marked in red.` : from && tool !== 'move' && L.drift?.some(g => g.ids.includes(from.id)) ? 'Purple means this rock drifts while they cross. Stiff pieces tied to it can snap.' : TIPS[tool]()); mark(); fit();
}
function tip(t, bad) { clearTimeout(warned); $('tip').textContent = t; $('tip').classList.toggle('warn', !!bad); $('tip').classList.remove('found'); }
function warn(t) { tip(t, true); sfx.nope(); warned = setTimeout(() => { if (screen === 'build') tip(TIPS[tool]()); }, 3200); }
function fit() { const box = id => $(id).getBoundingClientRect(), low = screen === 'run' ? 'run' : 'dock', h = innerHeight - box(low).top; host.style.setProperty('--over', h + 12 + 'px'); $('tip').style.top = $('status').style.top = box('top').bottom + 8 + 'px'; view.frameIn([box(screen === 'build' ? 'tip' : 'top').bottom, h]); }

// ----- split joints: a 1 or a 2 on every piece there -----
let tags = [];
function badges() {
  tags = []; const html = []; for (const q of d.splits) for (const b of d.touching(q.j)) { const n = sideOf(q, b, d.joints), ends = b.al ? [b.al, b.ar, b.bl, b.br] : [b.a, b.b], mid = ['x', 'y', 'z'].map(k => ends.reduce((s, i) => s + d.joints.get(i)[k], 0) / ends.length); tags.push({ q, b, mid }); html.push(`<button class="s${n}" aria-label="Half ${n}, tap to change">${n}</button>`); }
  $('sides').innerHTML = html.join(''); tags.forEach((t, i) => { t.el = $('sides').children[i]; t.el.onclick = () => { sfx.place('iron'); change(() => { const to = sideOf(t.q, t.b, d.joints) === 1 ? 2 : 1; for (const q of d.splits) if (d.touching(q.j).includes(t.b)) (q.sides ||= {})[t.b.id] = to; }); }; });
}
function placeBadges() { for (const t of tags) { const a = view.screen(d.joints.get(t.q.j)), c = view.screen({ x: t.mid[0], y: t.mid[1], z: t.mid[2] }), l = Math.hypot(c.x - a.x, c.y - a.y) || 1, k = Math.min(1, 34 / l); t.el.style.transform = `translate(${a.x + (c.x - a.x) * k}px,${a.y + (c.y - a.y) * k}px)`; t.el.hidden = tool !== 'split'; } }

// ----- select: copy, cut, delete, flip -----
function select(x0, y0, x1, y1) {
  const a = [Math.min(x0, x1), Math.max(x0, x1), Math.min(y0, y1), Math.max(y0, y1)], inside = i => { const s = view.screen(d.joints.get(i)); return s.z < 1 && s.x > a[0] && s.x < a[1] && s.y > a[2] && s.y < a[3]; }, beams = d.beams.filter(b => inside(b.a) && inside(b.b)), panels = d.panels.filter(p => [p.al, p.ar, p.bl, p.br].every(inside)); if (!beams.length && !panels.length) { clip = null; refresh(); return warn('Drag a box right round the pieces you want.'); }
  const J = i => ({ ...d.joints.get(i) }), ids = [...new Set(beams.flatMap(b => [b.a, b.b]))], far = i => { const s = view.screen(d.joints.get(i)); return Math.hypot(s.x - (x0 + x1) / 2, s.y - (y0 + y1) / 2) + (isRoad({ id: i }) ? 0 : 1e4); }, grip = ids.sort((p, q) => far(p) - far(q))[0];
  clip = { list: beams.map(b => ({ m: b.m, p: J(b.a), q: J(b.b) })), ids: [...beams, ...panels].map(b => b.id), from: grip ? J(grip) : { id: null } }; flip = {}; sfx.place('timber'); refresh();
}
function paste(x, y) {
  if (!clip) { findBroom(x, y); return; } const j = jointAt(x, y, 30); if (!j) return warn('Tap the joint where the copy should go.'); if (!clip.list.length) return warn('Only road is selected. Road is laid with the Road tool.'); const n = change(() => d.paste(clip.list, clip.from, j, { flip, cube: cube() })); if (n) { sfx.place('timber'); tip(`${n} ${n === 1 ? 'piece' : 'pieces'} placed.${n < clip.list.length ? ' The rest was there already or would not fit.' : ' Tap another joint for the next copy.'}`); } else warn('Those pieces are there already, or do not fit there.');
}
function drop(cut) { if (!clip) return; const ids = new Set(clip.ids), had = clip; if (!cut || !clip.list.length) clip = null; sfx.erase(); change(() => { for (const b of [...d.beams]) if (ids.has(b.id)) d.remove('beam', b.id); for (const p of [...d.panels]) if (ids.has(p.id)) d.remove('panel', p.id); }); tip(`${had.ids.length} ${had.ids.length === 1 ? 'piece' : 'pieces'} ${cut ? 'cut. Tap a joint to put them there' : 'deleted'}. Undo brings them back.`); }

// ----- building -----
const axesAt = j => { const h = axis(j.h || [1, 0]); return [[0, 1, 0], [h[0], 0, h[1]], [-h[1], 0, h[0]]]; }, inRock = p => L.solid.some(({ c, h, la, lw, low }) => { const x = p.x - c[0], z = p.z - c[2]; return p.y < c[1] - 0.05 && p.y > low && Math.abs(x * h[0] + z * h[1]) < la - 0.05 && Math.abs(z * h[0] - x * h[1]) < lw - 0.05; });
// Lines two metres apart show the 3D grid wherever something can be built. Pieces snap to every half metre
let lined = null;
function showGrid() {
  view.grid.visible = store.grid; if (cube() && lined !== L) {
    lined = L; const near = L.joints.map(j => [j.x, j.y, j.z]), D = new Design(L), seen = new Map(), out = []; for (const [a, b] of L.spans) { const A = D.centre(a), B = D.centre(b), n = Math.ceil(Math.hypot(B.x - A.x, B.y - A.y, B.z - A.z) / 2); for (let i = 0; i <= n; i++) near.push(['x', 'y', 'z'].map(k => A[k] + (B[k] - A[k]) * i / n)); }
    for (const q of near) { const c = q.map(v => Math.floor(v / 2) * 2); for (let x = -2; x <= 4; x += 2) for (let y = -2; y <= 4; y += 2) for (let z = -2; z <= 4; z += 2) { const p = [c[0] + x, c[1] + y, c[2] + z]; seen.set(p.join(), p); } }
    for (const p of seen.values()) for (let k = 0; k < 3; k++) { const e = [...p]; e[k] += 2; if (seen.has(e.join()) && ![p, e].some(v => inRock({ x: v[0], y: v[1], z: v[2] }))) out.push(...p, ...e); } view.setCube(out);
  }
  view.cube.visible = cube() && !sim && screen === 'build';
}
const isRoad = j => d.rows.some(r => r.l === j.id || r.r === j.id);
// The chosen joint shows its sheet and, if it can move, its arrows. Road edges only move with the Move tool
function handles() { const j = from && !sim ? from : null; view.arrows(j && !j.fixed && (tool === 'move' || !isRoad(j)) ? j : null, j && axesAt(j)); if (!draft) view.showSheet(j && MATERIALS[tool] ? sheetAt(j) : edge && !sim ? flat(edge) : null); }
// The sheet through a joint. It follows the road there, so straight down and straight across always stay on the grid
function sheetAt(j) {
  const h = axis(j.h || [1, 0]), f = [h[0], 0, h[1]], r = [-h[1], 0, h[0]], up = [0, 1, 0], p = cube() ? onCube(j) : j, S = { side: { p, j, u: f, v: up }, top: { p, j, u: f, v: r }, front: { p, j, u: r, v: up } }; if (sheet !== 'auto') return S[sheet];
  const c = view.cam.position, e = [c.x - j.x, c.y - j.y, c.z - j.z], l = Math.hypot(...e), face = n => Math.abs(n[0] * e[0] + n[1] * e[1] + n[2] * e[2]) / l, score = { side: face(r), front: face(f), top: face(up) * 0.75 }; return S[Object.keys(score).reduce((a, b) => score[b] > score[a] ? b : a)];
}
const reach = touch => touch ? 30 : 18;
// While drawing, rock and road joints pull the piece in from further away, wherever the sheet is. Other joints that are not on the sheet only catch the pointer from close by, because they may just happen to lie behind it
function jointAt(x, y, R, skip, m, S) { const n = S && [S.u[1] * S.v[2] - S.u[2] * S.v[1], S.u[2] * S.v[0] - S.u[0] * S.v[2], S.u[0] * S.v[1] - S.u[1] * S.v[0]]; let best = null, top = R; if (m === 'balloon') return null; for (const j of d.joints.values()) { if (j.id === skip?.id || j.balloon && tool !== 'move') continue; if (skip && m && Math.hypot(j.x - skip.x, j.y - skip.y, j.z - skip.z) > MATERIALS[m].max + 0.02) continue; const s = view.screen(j), off = S && Math.abs((j.x - S.p.x) * n[0] + (j.y - S.p.y) * n[1] + (j.z - S.p.z) * n[2]) > 0.3, e = Math.hypot(s.x - x, s.y - y) * (skip && (j.fixed || isRoad(j)) ? 0.6 : off ? 2 : 1) + (s.z > 1 ? 1e4 : 0) + s.z * 2; if (e < top + 2) { const q = e - 2; if (q < top) { top = q; best = j; } } } return best; }
const rowAt = (x, y, R) => view.grips.map(g => { const s = view.screen(g.p); return { g, e: Math.hypot(s.x - x, s.y - y) - (g.open ? 8 : 0) }; }).filter(o => o.e < R).sort((a, b) => a.e - b.e)[0]?.g;
// Where the pointer is on the sheet, on the half-metre grid and no further than the piece can reach
function spot(x, y, S, max) {
  const q = view.on(x, y, S); if (!q) return null; const e = [q.x - S.p.x, q.y - S.p.y, q.z - S.p.z]; let a = e[0] * S.u[0] + e[1] * S.u[1] + e[2] * S.u[2], b = e[0] * S.v[0] + e[1] * S.v[1] + e[2] * S.v[2];
  const l = Math.hypot(a, b); if (max && l > max) { a *= max / l; b *= max / l; } const g = v => Math.round(v / step()) * step(); let u = g(a), v = g(b); if (max) while (Math.hypot(u, v) > max) Math.abs(u) > Math.abs(v) ? u -= Math.sign(u) * step() : v -= Math.sign(v) * step();
  const at = () => ({ x: S.p.x + S.u[0] * u + S.v[0] * v, y: S.p.y + S.u[1] * u + S.v[1] * v, z: S.p.z + S.u[2] * u + S.v[2] * v }), o = S.j || S.p; let t = at();
  if (max) while ((u || v) && Math.hypot(t.x - o.x, t.y - o.y, t.z - o.z) > max + 0.02) { Math.abs(u) > Math.abs(v) ? u -= Math.sign(u) * step() : v -= Math.sign(v) * step(); t = at(); } return t;
}
// Road goes down one panel at a time. Level unless the player picks a climb, or automatic height
const ahead = id => { const on = over(id), e = L.spans.flatMap(([a, b]) => on.has(a) ? [b] : on.has(b) ? [a] : []); return e.length ? d.centre(e[0]) : null; };
const climb = (id, to, len) => { if (rise !== null && !(auto && !rise)) return rise; const goal = ahead(id); if (!goal) return 0; const c = d.centre(id), D = Math.hypot(goal.x - c.x, goal.z - c.z) * 1.08; return Math.max(-0.75, Math.min(0.75, (goal.y - c.y) * Math.min(1, len / Math.max(D, 0.5)))); };
const barred = p => { const J = i => typeof i === 'string' ? d.joints.get(i) : i; return d.banned(J(p.al), J(p.bl)) || d.banned(J(p.ar), J(p.br)) || L.limit?.road && d.panels.length >= L.limit.road; };
// Holding Shift, or the Auto road button on a phone, lays one panel after another as far as the pointer goes, with the height filled in
let auto = false, thumb = false;
function aimRoad(row, x, y, touch) { const c = d.centre(row), g = rowAt(x, y, reach(touch) + 4), onto = g && g.row !== row && g.open ? g : null, q = g?.row === row ? null : onto ? onto.p : view.on(x, y, { p: c, u: [1, 0, 0], v: [0, 0, 1] }); return q && { c, q, onto, far: Math.hypot(q.x - c.x, q.z - c.z) }; }
function planTo(row, { c, q, onto, far }, max = MATERIALS.road.max) {
  const old = d.panels.find(p => p.a === row || p.b === row), o = old && d.centre(old.a === row ? old.b : old.a); if (far <= 0.6 || o && (q.x - c.x) * (o.x - c.x) + (q.z - c.z) * (o.z - c.z) > 0.2 * far * Math.hypot(o.x - c.x, o.z - c.z)) return null;      // never back over the road that is there
  const t = far > max + 0.3 ? { x: c.x + (q.x - c.x) / far * max, y: c.y, z: c.z + (q.z - c.z) / far * max } : q, p = d.planRoad(row, t, climb(row, q, Math.min(max, far)), t === q ? onto?.row : null, cube()); return barred(p) ? null : p;
}
const planAt = (row, x, y, touch) => { const a = aimRoad(row, x, y, touch); return a && planTo(row, a); };
function stretch(x, y, touch) {
  let n = 0; for (; n < 30; n++) { const a = aimRoad(draft.row, x, y, touch), p = a && a.far > 3.3 && planTo(draft.row, a, 2.5); if (!p) break; draft.row = d.addRoad(p); } if (n) { sfx.place('deck'); view.setDesign(d, { shy: true }); view.paintMarks(d, tool, null); }
}
const sketchRoad = p => { const J = i => typeof i === 'string' ? d.joints.get(i) : i; view.sketch(p ? [{ quad: [J(p.al), J(p.ar), J(p.bl), J(p.br)] }] : []); };
const flat = id => { const h = d.heading(id); return { p: d.centre(id), u: [h[0], 0, h[1]], v: [-h[1], 0, h[0]] }; };
// The new end of the road stays chosen, so a tap adds the next panel there
const lay = p => { const r = d.addRoad(p); edge = p.onto ? null : r; sfx.place('deck'); };
function aimDraft(x, y, touch) {
  if (draft.row) { if (auto) stretch(x, y, touch); return sketchRoad(draft.plan = planAt(draft.row, x, y, touch)); }
  const j = draft.joint; if (tool === 'move') { const p = spot(x, y, draft.sheet); if (p && !inRock(p) && d.move(j.id, p, false)) moved(j); return; }
  const M = MATERIALS[tool], gap = q => Math.hypot(q.x - j.x, q.y - j.y, q.z - j.z); let to = jointAt(x, y, touch ? 16 : 13, j, tool, draft.sheet), far = null;
  // A joint under the finger that is out of reach: say so, and show the whole length in red unless the finger may mean the air in front of it
  if (!to && !M.lift) { far = jointAt(x, y, touch ? 20 : 11); if (far && (far.id === j.id || far.balloon || gap(far) <= M.max + 0.02)) far = null; const air = far && spot(x, y, draft.sheet, 0); if (far) tip(`That joint is ${gap(far).toFixed(1)} m away. ${M.name} reaches ${M.max} m.`); if (far && !(air && gap(air) <= M.max)) { draft.to = null; draft.plan = []; draft.far = true; view.sketch([{ m: tool, a: j, b: far }], false); return; } }
  if (draft.far && !far) tip(TIPS[tool]()); draft.far = !!far; draft.to = to || spot(x, y, draft.sheet, M.max); draft.plan = draft.to ? d.planBeam(tool, j, draft.to, false) : []; const ok = draft.to && (draft.to.id || !inRock(draft.to)); view.sketch((draft.plan.length || !draft.to ? draft.plan : []).map(([a, b]) => ({ m: tool, a, b })), ok); if (!ok) draft.plan = [];
}
const moved = j => { view.setDesign(d, { shy: true }); view.paintMarks(d, tool, j.id); if (from?.id === j.id) view.arrows(j, axesAt(j)); };
function endDraft(ok) {
  const q = draft; draft = null; view.sketch([]); view.showSheet(null); if (!q) return;
  if (q.was) { if (ok && q.row && q.plan) lay(q.plan); if (!ok) d.load(JSON.parse(q.was)); if (from) from = d.joints.get(from.id) || null; if (JSON.stringify(d.save()) !== q.was) { undo.push(q.was); redo = []; broke = null; keep(); } refresh(); return; }
  if (ok && q.to && q.plan.length) place(q.joint, q.to); else { from = null; refresh(); }
}
// One piece at a time. A joint made in the air stays chosen, so the next piece goes on from there
function place(a, to) { const n = d.n, made = change(() => d.addBeam(tool, a, to, false)); if (!made) return false; const j = !to.id && d.near(to); sfx.place(tool === 'wood' ? 'timber' : MATERIALS[tool].rope ? 'vine' : tool); from = j && !j.balloon && +j.id.slice(1) >= n ? j : null; refresh(); return true; }
const begin = j => { const S = sheetAt(j); draft = { joint: j, sheet: S, plan: [] }; if (tool === 'move') { draft.was = JSON.stringify(d.save()); from = j; view.arrows(j, axesAt(j)); } else view.arrows(null); view.showSheet(S); };
function wipe(x, y) { const it = view.hit(x, y); if (it) { sfx.erase(); change(() => d.remove(it.kind, it.id)); } }

// ----- pointer -----
const el = $('view'), down = new Map(), box = $('box'); let mode = null, start = null, pinch = null;
el.addEventListener('contextmenu', e => e.preventDefault());
el.addEventListener('pointerdown', e => {
  if (screen === 'map') { el.setPointerCapture(e.pointerId); down.set(e.pointerId, [e.clientX, e.clientY]); mode = 'map'; pinch = null; api.wake(); return; }
  el.setPointerCapture(e.pointerId); down.set(e.pointerId, [e.clientX, e.clientY]); el.focus?.(); api.wake(); const touch = e.pointerType !== 'mouse'; start = { x: e.clientX, y: e.clientY, moved: false, touch, button: e.button }; view.place();
  if (down.size === 2) { if (draft) endDraft(false); mode = 'pinch'; pinch = null; return; } if (down.size > 2) return; if (e.button === 1) { e.preventDefault(); mode = 'turn'; return; }
  if (e.button === 2) { mode = 'right'; if (draft) { endDraft(false); mode = null; } return; } mode = 'turn'; if (sim || tool === 'look') return; if (tool === 'copy') { mode = 'copy'; return; } if (tool === 'split') return;
  if (tool === 'road') { const g = rowAt(e.clientX, e.clientY, reach(touch) + 6); if (g) { draft = { row: g.row, was: JSON.stringify(d.save()) }; mode = 'draft'; view.showSheet(flat(g.row)); } }
  else if (tool !== 'erase') { const j = jointAt(e.clientX, e.clientY, reach(touch)); const a = from && view.arrowAt(e.clientX, e.clientY, touch ? 22 : 12); start.joint = j && !(tool === 'move' && j.fixed) ? j : null; const o = a && view.screen(from); if (a && Math.hypot(o.x - e.clientX, o.y - e.clientY) > (touch ? 17 : 11)) { const r = view.run(a), l = r.x * r.x + r.y * r.y; mode = 'arrow'; draft = { joint: from, axis: a.v, was: JSON.stringify(d.save()), at: { ...from }, px: r.x / l, py: r.y / l, arrow: true }; } else if (start.joint) mode = 'draft'; }
});
el.addEventListener('pointermove', e => {
  auto = e.shiftKey || thumb; if (mode === 'map') { const o = down.get(e.pointerId); if (!o) return; const k = view.goal.d * view.fit * 0.55 / innerHeight; if (down.size === 1) view.fly(-(e.clientX - o[0]) * k, (e.clientY - o[1]) * k * 1.3, 0); else { const other = [...down].find(([i]) => i !== e.pointerId)[1], a = Math.hypot(o[0] - other[0], o[1] - other[1]), b = Math.hypot(e.clientX - other[0], e.clientY - other[1]); view.zoom(a / b); } down.set(e.pointerId, [e.clientX, e.clientY]); return; }
  if (!down.has(e.pointerId)) { if (!sim && !draft && e.pointerType === 'mouse' && tool === 'erase') view.paintPiece(view.hit(e.clientX, e.clientY), 0xb01208); if (!sim && !draft && edge && e.pointerType === 'mouse') sketchRoad(planAt(edge, e.clientX, e.clientY, false)); return; }
  const [ox, oy] = down.get(e.pointerId), x = e.clientX, y = e.clientY; down.set(e.pointerId, [x, y]); if (!start.moved && Math.hypot(x - start.x, y - start.y) > (mode === 'arrow' ? 2 : start.touch ? 9 : 4)) start.moved = true;
  if (mode === 'pinch') { const p = [...down.values()]; if (p.length < 2) return; const q = { x: (p[0][0] + p[1][0]) / 2, y: (p[0][1] + p[1][1]) / 2, l: Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]), a: Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]) }; if (pinch) { view.pan(q.x - pinch.x, q.y - pinch.y); view.zoom(pinch.l / q.l); let w = q.a - pinch.a; if (Math.abs(w) > Math.PI) w -= Math.sign(w) * 2 * Math.PI; view.goal.az += w; } pinch = q; return; }
  if (!start.moved) return; if (mode === 'copy') { const s = start; box.hidden = false; Object.assign(box.style, { left: Math.min(x, s.x) + 'px', top: Math.min(y, s.y) + 'px', width: Math.abs(x - s.x) + 'px', height: Math.abs(y - s.y) + 'px' }); return; }
  if (mode === 'turn') view.turn(x - ox, y - oy, start.touch ? 1.5 : 1); else if (mode === 'arrow') { const q = draft, s = Math.round(((x - start.x) * q.px + (y - start.y) * q.py) / step()) * step(), p = { x: q.at.x + q.axis[0] * s, y: q.at.y + q.axis[1] * s, z: q.at.z + q.axis[2] * s }; if (cube()) ['x', 'y', 'z'].forEach((k, i) => { if (Math.abs(q.axis[i]) > 0.5) p[k] = half(p[k]); }); if (!inRock(p) && d.move(q.joint.id, p, false)) moved(q.joint); } else if (mode === 'draft') { if (!draft && start.joint) { from = null; begin(start.joint); } if (draft) aimDraft(x, y, start.touch); }
});
const up = e => {
  if (mode === 'map') { down.delete(e.pointerId); if (!down.size) mode = null; return; }
  if (!down.delete(e.pointerId)) return; const m = mode; if (down.size) { pinch = null; return; } mode = null; auto = e.shiftKey || thumb; if (e.type === 'pointercancel') { endDraft(false); return; } const x = e.clientX, y = e.clientY;
  if (m === 'right') { if (!sim && !start.moved) { if (from || edge) { from = edge = null; view.sketch([]); refresh(); } else wipe(x, y); } return; } if (m === 'pinch') return;
  if (m === 'copy') { box.hidden = true; if (start.moved) select(start.x, start.y, x, y); else paste(x, y); return; }
  if (start.moved) { if (m === 'draft' || m === 'arrow') endDraft(true); return; } if (sim) return;
  // A tap: pick a joint, then a second joint or a spot on the sheet
  draft = null; view.sketch([]); if (m === 'arrow') return refresh(); if (!from && !edge) setTimeout(findBroom, 0, x, y); if (tool === 'erase') return wipe(x, y); if (tool === 'split') { const j = jointAt(x, y, reach(start.touch)); if (!j || !d.touching(j.id).length) return warn('Tap a joint to split it. It lets go when the winches pull, and locks again after the airship.'); sfx.place('iron'); change(() => d.split(j.id)); return; } if (tool === 'road') {
    const g = rowAt(x, y, reach(start.touch) + 4), p = edge && planAt(edge, x, y, start.touch); if (p) { change(() => lay(p)); refresh(); return; } if (edge && !g) return warn('Road cannot go there. Tap a spot in front of the orange dot, outside any red zone.'); edge = g && g.row !== edge ? g.row : null; refresh(); return;
  }
  if (tool === 'look') { view.showSheet(null); refresh(); return; }
  const j = start.joint; if (tool === 'move') { from = j && from?.id !== j.id ? j : null; refresh(); return; }
  if (!from) { from = j; refresh(); return; } if (j && j.id === from.id) { from = null; refresh(); return; }
  // A joint that can be reached wins, then the spot on the sheet. One out of reach may just lie behind it, so it comes last
  const gap = p => Math.hypot(p.x - from.x, p.y - from.y, p.z - from.z), air = start.button === 0 && spot(x, y, sheetAt(from), 0), at = jointAt(x, y, start.touch ? 18 : 13, from, tool) || (air && gap(air) <= MATERIALS[tool].max + 0.02 && !inRock(air) ? air : j || air), far = at && Math.hypot(at.x - from.x, at.y - from.y, at.z - from.z) > MATERIALS[tool].max + 0.02;
  if (at?.id && far) { from = at; refresh(); warn(`Too far apart: ${MATERIALS[tool].name.toLowerCase()} reaches ${MATERIALS[tool].max} m. This joint is chosen now.`); return; } if (at && d.banned(from, at)) { warn('Nothing can be built in the red zone.'); return; } if (!at || far || !at.id && inRock(at) || !place(from, at)) { from = null; refresh(); }
};
el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
el.addEventListener('wheel', e => { e.preventDefault(); view.zoom(Math.exp(e.deltaY * 0.001)); }, { passive: false });


// ----- test drive -----
let debt = 0, ended = 0, ride = null;
function go() {
  if (sim) return stop(); if (!d.panels.length && !d.beams.length) return; endDraft(false); from = edge = clip = null; view.sketch([]); view.showSheet(null); broke = null; view.setHint(null); view.setDesign(d, { shy: true }); view.clear(view.marks); view.paintPiece(null); view.arrows(null); view.signs.visible = view.cube.visible = false; sim = new Sim(L, d.plain()); sim.since = 0; paused = false; debt = ended = 0; $('pause').textContent = 'Pause'; api.wake(); sfx.go(); show('run');
  ride = view.seen < L.views.length - 1 ? { from: { ...view.goal }, last: { ...view.goal } } : null; mark(); fit();
}
function stop() { if (!sim) return; broke = sim.first && (sim.state !== 'won' || sim.pieces.some(p => p.broken)) ? sim.first : null; if (ride && !broke) view.goal = { ...ride.from }; ride = null; sim = null; paused = false; view.calmDown(); view.signs.visible = true; show('build'); refresh(); }
// The camera rides along with the convoy until the player moves it, and is put back afterwards
const same = (a, b) => ['x', 'y', 'z', 'az', 'el', 'd'].every(k => a[k] === b[k]);
function chase(dt) {
  if (!ride || sim.state === 'won') return; const g = view.goal; if (!same(g, ride.last)) { ride = null; return; } if (sim.t < sim.start - 0.4 && L.lift) return;
  const out = sim.cars.filter(c => !c.home), spots = L.views.slice(0, -1), k = 1 - Math.exp(-dt * (speed < 1 ? 0.6 : 1.6 * speed)); if (!out.length) return;
  // Halfway between the front car and the middle of the convoy; after a fall, the car that fell
  const at = (c, q) => (c.nodes[0][q] + c.nodes[3][q]) / 2, low = [...out].sort((a, b) => at(a, 'y') - at(b, 'y'))[0], near = out.slice(0, 3), mid = q => sim.state === 'lost' ? Math.max(at(low, q), q === 'y' ? -4 : -1e9) : (at(out[0], q) + near.reduce((s, c) => s + at(c, q), 0) / near.length) / 2, p = ride.fell || { x: mid('x'), y: mid('y'), z: mid('z') }; if (sim.state === 'lost') ride.fell = p;
  let w = 0, az = 0, el = 0, far = 0; for (const v of spots) { const q = 1 / (Math.hypot(v.x - p.x, v.z - p.z) + 2) ** 3; w += q; az += v.az * q; el += v.el * q; far += v.d * q; }
  for (const q of 'xyz') g[q] += (p[q] - g[q]) * k; const turn = az / w - g.az, t = turn - Math.round(turn / 6.2832) * 6.2832; g.az += t * k * 0.6; g.el += (el / w - g.el) * k * 0.6; g.d += (Math.max(20, far / w * 0.85) - g.d) * k * 0.6; ride.last = { ...g };
}
function finish() {
  const cost = d.cost, won = sim.state === 'won', within = won && cost <= L.budget, got = [within, within && !sim.first, within && cost <= L.thrifty], i = WORLDS.indexOf(L), last = i === WORLDS.length - 1;
  if (within) { const old = store.done[L.id]; store.done[L.id] = { cost: Math.min(cost, old?.cost ?? 1e9), medals: got.map((v, k) => v || !!old?.medals[k]) }; api.save(); sfx.win(); }
  $('verdict').textContent = !won ? 'Down it goes' : within ? 'They made it!' : 'Over budget';
  $('detail').textContent = (won ? within && last ? 'That was the last of the Sky islands. More worlds will open from here.' : `The hardest-working piece reached ${Math.round(Math.min(1, sim.peak) * 100)}% of its limit.` : sim.why + '.') + (!won && L.lift && !d.splits.length ? ' Nothing can open yet: use Split on the joint where the road should part.' : '') + (sim.first ? sim.first.how === 'nothing holds it up' ? ' Every edge of the road needs a piece that holds it up.' : ` Broke first: ${sim.first.name.toLowerCase()}, ${sim.first.how}.` : '');
  $('medals').innerHTML = [[`Everyone crossed for ${num(L.budget)} ${WORLD.money} or less`, got[0]], ['Nothing broke', got[1]], [`Spent ${num(L.thrifty)} or less`, got[2]]].map(([t, on]) => `<li class="${on ? 'on' : ''}">${t}</li>`).join('');
  $('next').textContent = !within ? 'Try again' : last ? 'Back to the map' : 'Next level'; $('next').onclick = !within ? stop : last ? () => map(i) : () => play(i + 1); $('again').hidden = !within; $('result').hidden = false; $('next').focus({ preventScroll: true });
}
// One line on what the map is doing right now
function status() {
  const t = sim.t, out = []; if (L.lift) out.push(t < LIFT.up ? 'The airship is coming' : t < LIFT.open ? 'Winches pulling' : t < LIFT.down ? 'Airship passing' : t < LIFT.shut ? 'Closing' : t < LIFT.go ? 'Locked' : '');
  if (L.wind) { const q = (t - L.wind.first) % L.wind.every, wait = t < L.wind.first ? L.wind.first - t : L.wind.every - q; if (sim.gust > 0.03 && !sim.blew) sfx.gust(); sim.blew = sim.gust > 0.03; out.push(sim.blew ? 'Gust!' : `Gust in ${Math.max(1, Math.ceil(wait))} s`); } if (L.stars && sim.balls.length) out.push('Falling star!'); if (L.quake) { if (sim.shake > 0.1 && !sim.shook) { sim.shook = true; sfx.roar(3); } if (sim.shake > 0.1) out.push('Earthquake!'); } if (L.updraft) out.push('Warm air rising');
  if (sim.cars.length > 1) out.push(`${sim.cars.filter(c => c.home).length} of ${sim.cars.length} across`); const s = out.filter(Boolean).join('. ').replace('!.', '!'); if ($('status').textContent !== s) $('status').textContent = s;
}
// The label on the piece that broke first
let spot1 = null; function mark() { const f = sim ? sim.first : broke; $('broke').hidden = !f; spot1 = f ? sim ? sim.pieces.find(p => p.id === f.id) : f : null; if (spot1 && !sim) { const b = [...d.beams, ...d.panels].find(b => b.id === f.id), ends = b && (b.al ? [b.al, b.br] : [b.a, b.b]).map(i => d.joints.get(i)); if (ends) spot1 = { nodes: ends }; else { $('broke').hidden = true; spot1 = null; } } }
function placeMark() { if (sim?.first && !spot1) mark(); if (!spot1) return; const n = spot1.halves?.[0]?.length ? spot1.halves[0] : spot1.nodes, a = n[0], b = n.at(-1), s = view.screen({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 }); $('broke').style.transform = `translate(${Math.max(60, Math.min(innerWidth - 60, s.x))}px,${Math.max(130, Math.min(innerHeight - 90, s.y))}px)`; }

// ----- buttons and keys -----
// The hidden broom: a tap on it, when nothing stands in front of it
function findBroom(x, y) { if (!view.broom || store.found[L.id]) return; const s = view.screen(view.broom.position.clone().addScaledVector(view.broom.userData.way, 0.5)); if (s.z < 1 && Math.hypot(s.x - x, s.y - y) < 18 && view.aim(x, y).intersectObjects([view.ground, view.broom], false)[0]?.object === view.broom) { store.found[L.id] = 1; api.save(); sfx.sweep(); tip(`You found the hidden broom! ${WORLDS.filter(l => store.found[l.id]).length} of ${WORLDS.length} found in this world.`); $('tip').classList.add('found'); } }
const pick = t => { if (sim) return; endDraft(false); tool = t; from = edge = clip = null; view.sketch([]); view.showSheet(null); view.paintPiece(null); refresh(); };
for (const b of all('#tools [data-tool]')) b.onclick = () => pick(b.dataset.tool);
const turnSheet = () => { const o = ['auto', 'side', 'top', 'front']; sheet = o[(o.indexOf(sheet) + 1) % 4]; refresh(); if (from) view.showSheet(sheetAt(from)); }, slope = s => { rise = Math.max(-0.75, Math.min(0.75, (rise || 0) + s * 0.25)); refresh(); }, turned = k => { flip[k] = !flip[k]; refresh(); };
$('sheet').onclick = turnSheet; $('rise').onclick = () => { rise = rise === null ? 0 : null; refresh(); }; $('less').onclick = () => slope(-1); $('more').onclick = () => slope(1); $('undo').onclick = () => back(undo, redo); $('redo').onclick = () => back(redo, undo); $('go').onclick = go; $('stop').onclick = stop; $('again').onclick = stop; $('look').onclick = () => { view.reset((view.seen + 1) % L.views.length); refresh(); };
$('cut').onclick = () => drop(true); $('wipe').onclick = () => drop(false); $('flipx').onclick = () => turned('x'); $('flipy').onclick = () => turned('y'); $('clear').onclick = () => { from = clip = null; sfx.erase(); change(() => d.load({ n: d.n })); }; $('hint').onclick = () => { hint = !hint; refresh(); if (hint) tip('Every number is a material. You find the same numbers on the material buttons, with how many pieces it takes.'); };
$('grid').onclick = () => { [store.grid, store.grid3] = cube() ? [false, false] : store.grid ? [true, true] : [true, false]; api.save(); showGrid(); refresh(); view.sketch([]); }; $('broke').onclick = () => { if (!sim) { broke = null; refresh(); } }; $('back').onclick = () => map(WORLDS.indexOf(L)); $('home').onclick = () => close(); $('title2').onclick = () => close(api.title); $('sound').onclick = $('sound2').onclick = () => api.mixer();
const pace = () => { for (const b of $('speed').children) b.setAttribute('aria-pressed', +b.dataset.x === speed); $('stress').setAttribute('aria-pressed', store.stress); view.plain = !store.stress; }; for (const b of $('speed').children) b.onclick = () => { speed = +b.dataset.x; paused = false; $('pause').textContent = 'Pause'; pace(); }; $('stress').onclick = () => { store.stress = !store.stress; api.save(); pace(); }; $('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? 'Resume' : 'Pause'; };
for (const n of ['pointerdown', 'pointerup', 'pointercancel', 'lostpointercapture']) $('auto').addEventListener(n, e => { thumb = n === 'pointerdown'; if (thumb) $('auto').setPointerCapture(e.pointerId); $('auto').setAttribute('aria-pressed', thumb); }); $('auto').addEventListener('contextmenu', e => e.preventDefault());
// The pad: push it to fly over the ground, and hold an arrow to rise or sink. Works while building and during a test
const stick = { x: 0, y: 0, up: 0 }, pad = $('pad'), knob = $('knob');
const push = e => { const r = pad.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; knob.style.translate = `${x * R * 0.55}px ${y * R * 0.55}px`; }, letGo = () => { stick.x = stick.y = 0; knob.style.translate = ''; };
pad.addEventListener('pointerdown', e => { pad.setPointerCapture(e.pointerId); push(e); }); pad.addEventListener('pointermove', e => { if (pad.hasPointerCapture(e.pointerId)) push(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, letGo);
for (const [i, s] of [['rise1', 1], ['sink', -1]]) { const b = $(i); b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); stick.up = s; }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { stick.up = 0; }); b.addEventListener('contextmenu', e => e.preventDefault()); }
const held = new Set(); addEventListener('keydown', e => {
  if (!active || e.defaultPrevented) return; const k = e.key.toLowerCase(), build = screen === 'build'; if (screen === 'map') { if (k === 'escape') close(); else if ('wasd'.includes(k)) held.add(k); return; }
  if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) { e.preventDefault(); k === 'y' || e.shiftKey ? back(redo, undo) : back(undo, redo); return; } if ((e.ctrlKey || e.metaKey) && k === 'x' && clip) { e.preventDefault(); drop(true); return; } if (e.ctrlKey || e.metaKey || e.altKey) return; if (k === ' ') { if (!$('result').hidden) return; e.preventDefault(); if (!e.repeat) go(); return; }
  if ('wasd'.includes(k)) held.add(k); else if (k === 'escape') { if (!build) stop(); else if (clip) { clip = null; refresh(); } else { endDraft(false); from = edge = null; view.sketch([]); view.showSheet(null); refresh(); } } else if (k === 'r') view.reset(view.seen); else if (k === 't') $('stress').click(); else if (!build) { if ('123'.includes(k)) $('speed').children[k - 1].click(); }
  else if (+k >= 1 && +k <= L.mats.length) pick(L.mats[k - 1]); else if ({ m: 1, c: 1, l: 1, e: 1, j: L.lift }[k]) pick({ m: 'move', c: 'copy', l: 'look', e: 'erase', j: 'split' }[k]); else if (k === 'b') pick('road'); else if (k === 'q') turnSheet(); else if (k === 'g') $('grid').click(); else if (k === 'h') $('hint').click(); else if (clip && (k === 'delete' || k === 'backspace')) drop(false); else if (clip && (k === 'f' || k === 'v')) turned(k === 'f' ? 'x' : 'y');
});
addEventListener('keyup', e => held.delete(e.key.toLowerCase())); addEventListener('blur', () => { held.clear(); letGo(); stick.up = 0; });
root.addEventListener('pointerup', e => { const b = e.target.closest?.('button'); if (b && screen !== 'map') setTimeout(() => b.blur(), 0); });
addEventListener('resize', () => { if (!active) return; view.size(); if (screen !== 'map') fit(); });

const KIND = m => MATERIALS[m].rope ? 'vine' : m === 'steel' || m === 'piston' ? 'steel' : 'timber'; let last = 0;
function frame(t) {
  if (!active) return; requestAnimationFrame(frame); const dt = Math.min(0.05, (t - last) / 1000); last = t; const p = dt * 620; if (held.size) view.pan((held.has('a') ? p : 0) - (held.has('d') ? p : 0), (held.has('w') ? p : 0) - (held.has('s') ? p : 0));
  if (stick.x || stick.y || stick.up) { const v = dt * (5 + view.goal.d * 0.4); view.fly(stick.x * v, -stick.y * v, stick.up * v * 0.7); }
  if (sim && !paused) {
    // A map that is too much for a phone plays a little slower instead of jerking. The result stays the same
    debt += dt * speed; const t0 = performance.now(); let n = Math.min(SUB * 8, Math.floor(debt / H)); debt = Math.min(debt - n * H, 0.03); while (n > 0) { const k = Math.min(SUB, n); sim.run(k); n -= k; if (performance.now() - t0 > Math.max(22, dt * 700)) break; }
    if (sim.state !== 'run') { ended += dt * Math.max(speed, 0.5); sim.since += dt * speed; if (sim.state === 'lost' && !sim.blown && ended > 0.35) { sim.blown = true; for (const q of sim.pieces.slice(0, 40)) view.puff(q.nodes[0], 3, 0xffc46b, 0.22); sim.explode(); sfx.boom(); } if (ended > (sim.state === 'won' ? 0.7 : 2.4) && !sim.told) { sim.told = true; finish(); } }
    for (const e of sim.events.splice(0).slice(0, 4)) if (e.type === 'snap') { sfx.snap(KIND(e.piece.m)); view.puff(e.piece.nodes[0], 7); } else if (e.type === 'hit') { sfx.bump(); view.puff(e.at, 12, 0xffa63d, 0.25); } else if (e.type === 'boing') sfx.boing(); else if (e.type === 'latch') sfx.place('iron'); else if (e.type === 'fling') sfx.fling();
    view.follow(sim); chase(dt); sim.cars.forEach((c, i) => view.poseCar(view.cars[i], c.nodes, c.steer, c.speed * dt * speed)); view.drift(sim.offset); status();
  }
  view.draw(paused ? 0.0001 + dt * (ride ? 0 : 1) : dt); if (screen === 'map') placePins(); else { placeMark(); if (screen === 'build') placeBadges(); }
}
function open(i) { active = true; host.hidden = false; pace(); i === undefined ? map() : play(i); last = performance.now(); requestAnimationFrame(frame); }
function close(to = api.leave) { active = false; sim = null; host.hidden = true; held.clear(); to(); }
pace(); document.fonts?.ready.then(() => { if (active && screen !== 'map') fit(); });
return { open, close, play, map, view, get active() { return active; }, get d() { return d; }, get sim() { return sim; }, get screen() { return screen; }, refresh };
}
