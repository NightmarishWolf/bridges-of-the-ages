// Bridges: Worlds, the 3D part of the game: its map, tools, touch, mouse and keys. js/main.js opens it and hands over the save and the sounds.
import { Sim, MATERIALS, PARTS, KINDS, ORDER, UNLOCK, SUB, H, LIFT, sideOf, swell } from './physics3.js';
import { WORLDS, WORLD, ISLES, PLACES, PARTS_OF } from './level.js';
import { Design, example } from './design.js';
import { View } from './view.js';
import { PAGE, ICON, COG } from './ui.js';

const SLOTS = ['#8d4f1e', '#c2410c', '#1b6fc4', '#7a3fb0', '#0f766e', '#b3261a', '#a16207', '#334155', '#be185d', '#15803d', '#4d7c0f', '#6d28d9', '#9f1239', '#0e7490', '#854d0e'];
const LOCK = '<svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true"><path d="M3 7V5a4 4 0 0 1 8 0v2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="1" y="7" width="12" height="8" rx="2" fill="currentColor"/></svg>';
export const LEVELS3 = WORLDS;

// api: { store, save, setAside, sfx, wake, mixer, music, leave }
export function createWorlds(api) {
const { store, sfx } = api, host = document.createElement('div'); host.hidden = true; document.body.append(host); const root = host.attachShadow({ mode: 'open' }); root.innerHTML = PAGE;
const $ = id => root.getElementById(id), all = q => root.querySelectorAll(q), num = v => v.toLocaleString('en-US'), view = new View($('view'));
let active = false, screen = 'map', L = WORLDS[0], d = new Design(L), parked = null, tool = 'road', sheet = 'auto', rise = 0, edge = null, from = null, draft = null, sim = null, paused = false, speed = 1, broke = null, undo = [], redo = [], hint = false, clip = null, flip = {}, warned = 0, shut = false, read = '', guide = null, traced = 'wood', pieces = 0, both = false, made = null, opened = null, free = false;
// Three grids: along the road (it turns with the road), one fixed 3D grid for the whole map, or none
const cube = () => store.grid && !!store.grid3, half = v => Math.round(v * 2) / 2, onCube = p => ({ x: half(p.x), y: half(p.y), z: half(p.z) }), axis = h => !cube() ? h : Math.abs(h[0]) >= Math.abs(h[1]) ? [Math.sign(h[0]) || 1, 0] : [0, Math.sign(h[1])];
const step = () => cube() ? 0.5 : store.grid ? 0.25 : 1 / 32, isDone = i => !!store.done[WORLDS[i]?.id],
  // A level opens after the one before it, and stays open when new levels come in between: w5 to w8 once followed straight on w4 to w7
  reached = i => store.unlock || i === 0 || isDone(i - 1) || WORLDS.some((_, k) => k >= i && isDone(k)), isOpen = i => reached(i) || { w5: 'w4', w6: 'w5', w7: 'w6', w8: 'w7' }[WORLDS[i].id] in store.done,
  have = m => store.unlock || UNLOCK[m] <= Math.max(L.no, ...WORLDS.filter((_, i) => reached(i)).map(l => l.no)), nextUp = () => { const i = WORLDS.findIndex((l, i) => !store.done[l.id] && isOpen(i)); return i < 0 ? WORLDS.length - 1 : i; };

const flyout = on => { $('tools').hidden = !on; $('options').setAttribute('aria-expanded', on); };

// Floating gears: which of the three of a level the player has
const kept = l => [0, 1, 2].map(k => !!store.gears?.[l.id]?.[k]), cogs = g => `<span class="cog3" role="img" aria-label="${g.filter(Boolean).length} of 3 gears">${g.map(v => `<i class="${v ? 'on' : ''}">${COG}</i>`).join('')}</span>`, stars = l => (store.done[l.id]?.medals || []).filter(Boolean).length + kept(l).filter(Boolean).length;
// ----- the map of the world -----
let pins = [], shown = [], chosen = null, nums = [];
function show(s) { flyout(false); screen = host.dataset.screen = s; $('result').hidden = true; $('status').textContent = ''; }
function map(at = nextUp()) {
  sim = null; from = null; draft = null; paused = false; show('map'); $('wire').hidden = $('card').hidden = true; view.setLevel(ISLES(WORLDS.map(l => !!store.done[l.id]))); const c = view.level.spots[at]; view.goal.x = view.now.x = c[0]; view.goal.z = view.now.z = c[2]; if (innerWidth < innerHeight) view.goal.d = view.now.d = 42; view.size(); const next = nextUp();
  $('continue').textContent = (store.done[WORLDS[0].id] ? 'Continue: ' : 'Play: ') + WORLDS[next].name; $('continue').onclick = () => play(next); $('world').textContent = `${WORLD.name}: ${WORLD.blurb.toLowerCase()}`; const n = WORLDS.filter(l => store.done[l.id]).length; $('count').textContent = `${n} of ${WORLDS.length} finished${WORLDS.length < PLACES ? `. ${PLACES - WORLDS.length} more are being built` : ''}. ${WORLDS.reduce((s, l) => s + stars(l), 0)} of ${WORLDS.length * 6} stars`; const top = Math.max(...WORLDS.filter((_, i) => reached(i)).map(l => l.no)), fresh = l => store.done[l.id] && ORDER.some(m => UNLOCK[m] > Math.max(l.no, store.tried?.[l.id] || 0) && UNLOCK[m] <= top);
  document.body.style.setProperty('--dock', innerHeight - $('foot').getBoundingClientRect().top + 'px');
  $('pins').innerHTML = WORLDS.map((l, i) => { const m = store.done[l.id]?.medals || []; return `<button class="pin ${i === next ? 'next' : ''} ${store.done[l.id] ? 'done' : ''}" ${isOpen(i) ? '' : 'disabled'}><b>${isOpen(i) ? l.no : LOCK}</b>${fresh(l) ? '<i class="new" title="New parts to try here"></i>' : ''}<span>${l.name}${isOpen(i) ? `<span class="pips" role="img" aria-label="${m.filter(Boolean).length} of 3 medals">${[0, 1, 2].map(k => `<i class="${m[k] ? 'on' : ''}"></i>`).join('')}</span>${cogs(kept(l))}` : ''}</span></button>`; }).join('');
  pins = [...all('.pin')]; pins.forEach((b, i) => { b.onclick = () => play(i); }); view.frameIn([$('menu').getBoundingClientRect().bottom, innerHeight - $('foot').getBoundingClientRect().top]); api.music('sky');
}
const placePins = () => pins.forEach((b, i) => { const [x, y, z] = view.level.spots[i], s = view.screen({ x, y: y + 1.2, z }); b.style.transform = s.z < 1 ? `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)` : 'translate(-9999px,0)'; });

// ----- a level -----
// Free play has no budget and no medals, only gears. It opens once the level is finished within budget, and keeps a bridge of its own that starts as a copy of the real one
const slot = () => L.id + (free ? '-free' : '');
function load() {
  const id = slot(), mine = store.designs[id]?.[0]; if (mine && (mine.rev || 1) !== (L.rev || 1)) { api.setAside(id); delete store.designs[id]; }      // the map was drawn anew since: the old bridge no longer fits it, so it is put aside
  try { d = new Design(L, structuredClone((store.designs[id] || free && store.designs[L.id] || [])[0])); d.cost; } catch { api.setAside(id); d = new Design(L); } opened = store.designs[id];
  guide = made = edge = from = draft = broke = clip = null; pieces = 0; undo = []; redo = []; chosen = null; undone = null; settle();
}
function freely() { if (sim || !store.done[L.id]) return; endDraft(false); view.sketch([]); view.showSheet(null); free = !free; load(); refresh(); }
function play(i, loose = false) {
  api.wake(); L = WORLDS[i]; sim = null; free = loose && !!store.done[L.id]; load();
  both = false; tool = 'road'; sheet = 'auto'; rise = 0; hint = paused = false; (store.tried ||= {})[L.id] = Math.max(...WORLDS.filter((_, i) => reached(i)).map(l => l.no)); parked = new Sim(L, new Design(L).plain()); view.setLevel(L); view.keepGears(kept(L), store.nogears); show('build'); showGrid();
  $('title').innerHTML = `<span>${PARTS_OF.filter(([n]) => n <= L.no).at(-1)[1]} ${L.no}: </span>${L.name}`; root.querySelector('[data-tool=split]').hidden = !have('split'); shown = ORDER.filter(have); const more = ORDER.filter(m => !have(m));
  const price = m => PARTS[m] ? (PARTS[m].costs || [PARTS[m].cost]).join(' / ') : MATERIALS[m].cost + (MATERIALS[m].lift ? ' each' : ' a metre');
  const key = n => n < 9 ? ` data-key="${n + 1}"` : '';
  $('mats').innerHTML = shown.map((m, n) => `<button data-tool="${m}" title="${KINDS[m].note}${n < 9 ? ` (${n + 1})` : ''}">${PARTS[m] ? `<span class="row">${ICON[m]}<strong${key(n)}>${KINDS[m].name}</strong></span>` : `<em style="background:#${KINDS[m].color.toString(16).padStart(6, '0')}"></em><strong${key(n)}>${m === 'damper' ? 'Shock' : KINDS[m].name}</strong>`}<small>${price(m)}</small></button>`).join('') + more.map(m => `<button class="lock" title="${KINDS[m].name}: arrives at level ${UNLOCK[m]}" aria-label="Locked until level ${UNLOCK[m]}" data-lock="${m}">${ICON[m]}<small>Level ${UNLOCK[m]}</small></button>`).join('');
  for (const b of all('#mats button')) b.onclick = () => b.dataset.lock ? warn(`${KINDS[b.dataset.lock].name}: arrives when you reach level ${UNLOCK[b.dataset.lock]}. After that it works in every level.`) : pick(b.dataset.tool); $('mats').scrollLeft = 0;
  shut = false; read = ''; view.size(); refresh(); tip(L.tip); api.music('sky'); cards();
}
// A card for every part that is new since the last time. Players who were further along already know the materials of the levels they have seen
function cards() {
  store.met ||= Object.fromEntries(['road', 'wood', 'rope', ...Object.keys(UNLOCK).filter(m => !PARTS[m] && WORLDS.some(l => UNLOCK[m] <= l.no && store.done[l.id]))].map(m => [m, 1])); const list = Object.keys(UNLOCK).filter(m => have(m) && !store.met[m]); if (!list.length) return; for (const m of list) store.met[m] = 1; api.save();
  const SPLIT = { name: 'Split joints', note: 'A joint that comes apart and closes again' }; $('card').innerHTML = `<h2 id="cardT">${list.length > 1 ? 'New parts' : 'A new part'}</h2><p>${list.length > 1 ? 'They work' : 'It works'} in every level from now on, also in the ones before this.</p><ul>${list.map(m => `<li>${ICON[m]}<span><strong>${(KINDS[m] || SPLIT).name}</strong>${(KINDS[m] || SPLIT).note}.</span></li>`).join('')}</ul><button class="primary">Build</button>`; $('card').hidden = false; $('card').querySelector('button').onclick = () => { $('card').hidden = true; }; $('card').querySelector('button').focus({ preventScroll: true }); sfx.win();
}
// ----- machines and their numbers -----
const NAMES = { winch: 'Winch', piston: 'Piston', weight: 'Weight', prop: 'Propeller', stop: 'Stop sign', split: 'Split joint' }, STARTS = { winch: ['Starts let out', 'Starts reeled in'], piston: ['Starts short', 'Starts long'], weight: ['Held at the start', 'Falls at the start'], prop: ['Starts off', 'Starts on'], stop: ['Starts on go', 'Starts on stop'], split: ['Starts closed', 'Starts open'] }, WAYS = ['up', 'ahead', 'right', 'back', 'left', 'down'];
const edit = more => { const p = d.thing(chosen); if (!p) return; sfx.place('iron'); change(() => d.set(p, more)); };
function wire() {
  const p = d.thing(chosen), w = $('wire'); w.hidden = !p; if (!p) { chosen = null; return; } const auto = L.lift && (MATERIALS[p.m] || p.m === 'split');
  w.innerHTML = `<h3>${NAMES[p.m]}</h3><div id="pickKey" role="group" aria-label="Number">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-n="${n}" aria-pressed="${p.key === n}">${n}</button>`).join('')}${auto || p.m === 'weight' ? `<button class="wide" data-n="0" aria-pressed="${!p.key}">${auto ? 'With the airship' : 'Always loose'}</button>` : ''}</div><div>${p.key ? `<button id="wOn">${STARTS[p.m][p.on ? 1 : 0]}</button>` : ''}${p.m === 'prop' ? `<button id="wWay">Pushes ${WAYS[p.dir || 0]}</button>` : ''}${p.m === 'weight' ? `<button id="wSize">${PARTS.weight.sizes[p.size || 0]} tonnes</button>` : ''}<button id="wGone">Remove</button><button id="wDone" class="primary" style="min-height:44px;font-size:18px">Done</button></div>`;
  for (const b of w.querySelectorAll('[data-n]')) b.onclick = () => edit({ key: +b.dataset.n || undefined }); const on = (id, f) => { const b = w.querySelector('#' + id); if (b) b.onclick = f; };
  on('wOn', () => edit({ on: !p.on })); on('wWay', () => edit({ dir: ((p.dir || 0) + 1) % 6 })); on('wSize', () => edit({ size: ((p.size || 0) + 1) % 3 })); on('wDone', () => { chosen = null; refresh(); });
  on('wGone', () => { sfx.erase(); const q = p; chosen = null; change(() => p.m === 'split' ? d.split(q.j) : d.remove(q.a ? 'beam' : 'part', q.id)); });
}
function numbers() {
  const twin = new Set(), list = d.wired().filter(p => { if (p.m !== 'split') return true; const r = d.rows.find(r => r.l === p.j || r.r === p.j); if (!r) return true; if (twin.has(r.id)) return false; twin.add(r.id); return true; });
  $('nums').innerHTML = list.map(p => `<button aria-pressed="${p.id === chosen}" aria-label="${NAMES[p.m]}, number ${p.key || 'none'}">${p.key || '·'}</button>`).join(''); nums = list.map((p, i) => ({ p, el: $('nums').children[i] })); for (const { p, el } of nums) el.onclick = e => { if (draft) return; const x = e.clientX, y = e.clientY;      // a joint or a dot right under the finger goes before a number that lies over it
    if (e.detail && PARTS[tool]) { const at = PARTS[tool].edge ? rowAt(x, y, 14)?.p : jointAt(x, y, 14), c = el.getBoundingClientRect(), s = at && view.screen(at); if (s && Math.hypot(s.x - x, s.y - y) < Math.hypot(c.x + 17 - x, c.y + 17 - y)) return fix(x, y, true); } from = edge = null; chosen = chosen === p.id ? null : p.id; refresh(); };
}
// A tap with a part chosen: put it on this joint or road edge, or take up the one that is there
function fix(x, y, touch) {
  if (tool === 'hub') { const g = rowAt(x, y, reach(touch) + 6); if (!g) return warn('Tap a yellow dot at the end of a road.'); const q = d.planHub(g.row, rise || 0); if (!q || d.panels.filter(p => p.a === g.row || p.b === g.row).length > 1) return warn('A junction goes on the open end of a road.'); if ([...q.rim, q.low].some(p => inRock(p) || d.banned(p, p))) return warn('There is no room for a junction there.'); change(() => d.addHub(q)); sfx.place('deck'); refresh(); return; }
  const edge1 = PARTS[tool].edge, at = edge1 ? rowAt(x, y, reach(touch) + 6)?.row : jointAt(x, y, reach(touch))?.id; if (!at) { if (chosen) { chosen = null; refresh(); } else warn(edge1 ? 'Tap a yellow dot, in the middle of a road edge.' : 'Tap a joint to put it there.'); return; }
  const there = d.parts.find(p => p.m === tool && (p.r || p.j) === at); if (there) { chosen = there.id; refresh(); return; } if (!edge1 && tool !== 'pulley' && d.joints.get(at).fixed) return warn('That joint is fixed to the rock, so this would do nothing there.');
  let p; change(() => { p = d.addPart(tool, at, tool === 'weight' ? { size: 1 } : {}); }); sfx.place('iron'); chosen = WIREDS.has(tool) ? p.id : null; refresh();
}
const WIREDS = new Set(Object.keys(NAMES));
const keep = () => { store.designs[slot()] = [{ ...d.save(), ...(L.rev ? { rev: L.rev } : {}) }]; api.save(slot()); };
// Edits of the trace guide are undone before the last change to the bridge, which they always came after. bends, unbent: how the guide was, for Undo and Redo
let bends = [], unbent = [], seen = '', quiet = false, undone = null;
const shape = () => guide ? JSON.stringify([guide, pieces, traced]) : '', canUndo = () => { const t = tool === 'trace'; $('undo').disabled = !undo.length && !(t && bends.length); $('redo').disabled = !redo.length && !(t && unbent.length); };
const settle = (u = [], r = []) => { bends = u; unbent = r; seen = shape(); canUndo(); }, hush = f => { quiet = true; try { return f(); } finally { quiet = false; } };
function note() { const s = shape(); if (draft || sim || quiet || s === seen) return; bends.push(seen); if (bends.length > 200) bends.shift(); unbent = []; redo = []; seen = s; }
function change(f) { const was = JSON.stringify(d.save()), r = f(); if (from) from = d.joints.get(from.id) || null; if (JSON.stringify(d.save()) !== was) { undo.push(was); if (undo.length > 200) undo.shift(); redo = []; broke = null; keep(); hush(refresh); settle(); } else refresh(); return r; }
function back(a, b) {
  if (sim) return; if (draft && tool === 'trace') endDraft(false); const [g, h] = a === undo ? [bends, unbent] : [unbent, bends];
  if (tool === 'trace' && g.length) { h.push(shape()); const q = g.pop(); if (q) [guide, pieces, traced] = JSON.parse(q); else { guide = null; pieces = 0; } hush(refresh); return settle(bends, unbent); }
  if (!a.length) return; let was = [], m = null; if (a === undo && made?.at === a.length) { m = made; made = null; tool = 'trace'; traced = m.m; guide = m.guide; pieces = m.pieces; was = m.bends; undone = { ...m, back: b.length + 1 }; } else if (a === redo && undone?.back === a.length) { guide = null; made = undone; undone = null; }
  b.push(JSON.stringify(d.save())); d.load(JSON.parse(a.pop())); from = null; broke = null; keep(); hush(refresh); settle([...was]);
}
const number = t => () => from ? beam() : t + ' The number beside it is its button during the test. Tap it to change it.';
const beam = () => from ? 'Tap where the next piece goes, or drag an arrow to shift this joint.' : 'Tap a joint, then tap where the piece goes: another joint or the air. Dragging works too.';
const TIPS = {
  road: () => { if (linked()) return 'Joined. Every edge of the road needs something that holds it up.'; if (!d.panels.length && !edge) return L.tip + ` Drag from a yellow dot to place one piece of road, or hold ${matchMedia('(pointer:coarse)').matches ? 'Auto road' : 'Shift'} to lay it all the way.`; if (L.leap) return 'Build on from the far island until the landing is just behind the red zone.';
    const u = edge && ahead(edge), up = u ? Math.round((u.y - d.centre(edge).y) * 10) / 10 : 0; return (edge ? 'Tap where the next piece ends, or drag it from the orange dot.' : 'Drag from a yellow dot to place the next piece of road.') + (up ? ` The far side is ${Math.abs(up)} m ${up > 0 ? 'higher' : 'lower'}: use ${matchMedia('(pointer:coarse)').matches ? '− and +' : 'the scroll wheel'} to slope the road.` : '') + (matchMedia('(pointer:coarse)').matches ? '' : ' Scroll to raise or lower it. Hold Shift while you drag to lay it all the way.'); },
  wood: beam, steel: beam, damper: () => from ? beam() : 'A shock absorber gives way slowly. Put it under a landing.', spring: () => from ? beam() : 'A spring goes off when traffic presses on it, and throws it up.',
  piston: () => L.lift ? from ? beam() : 'A piston grows to twice its length while the bridge is open, and pushes.' : number('A piston grows to twice its length.')(),
  hub: () => 'Tap the dot at the end of a road to put a junction there. Roads can leave it on the other three sides. Use − and + for its height.', pipe: () => from ? beam() : 'Start at the boiler and lead pipes to a piston. With steam a piston is quick and twice as strong.', pulley: () => 'Tap a joint where two ropes or cables meet. They run over the wheel as one.', weight: () => 'Tap a joint to hang an iron weight on it. It is held until you tap its number in the test.', stop: () => 'Tap the dot on a road edge. Traffic waits there until you tap its number.', gyro: () => 'Tap a joint to put a gyroscope on it. It spins all the time and keeps that joint from swinging.', prop: () => 'Tap a joint to put a propeller on it. Its number turns it on and off in the test.', rope: () => from ? beam() : 'Rope only pulls. Tap a joint, then a stone post or another joint.', cable: () => from ? beam() : 'Cable only pulls, but it is very strong and reaches 14 m.', winch: () => !L.lift ? number('A winch reels in to half its length.')() : from ? beam() : 'A winch reels in to half its length when the airship comes. Hang a half of the bridge from it.',
  balloon: () => from ? 'Tap the air above this joint. The balloon pulls it up.' : 'Tap a joint, then the air above it. Good where there is nothing to hang from.',
  move: () => from ? 'Drag an arrow to move the joint one way only, or drag the joint itself.' : 'Tap a white joint to get arrows, or drag it.', erase: () => 'Tap a piece to remove it.', look: () => 'Drag to look around. Use the round pad to fly, and the arrows beside it to go up and down.',
  split: () => !L.lift ? 'Tap a joint so that it comes apart when you tap its number, and closes when both halves meet again.' : d.splits.length ? 'Each piece at a split joint goes with half 1 or half 2. Tap a number to change it.' : 'Tap the road joint where the bridge should open.',
  trace: () => { const fine = matchMedia('(pointer:coarse)').matches, road = traced === 'road'; if (!guide) return road ? 'Trace a road path: drag from a yellow dot to the one on the other side, or to any spot.' : 'Trace an arch: drag from a joint to another joint, or to a spot in the air.'; if (!guide.b) return road ? 'Now tap the yellow dot where the road should end, or any spot.' : 'Now tap the joint where the guide should end, or a spot in the air.';
    const t = traces(), c = t.reduce((s, q) => s + q.long, 0) * MATERIALS[traced].cost; return t[0].why || `Drag a blue grip to bend it, or a small dot to add a grip. ${fine ? 'Double tap a grip to remove it' : 'Right click the line to add one there, or a grip to remove it'}. ${fine ? 'Fill' : 'Fill, or Enter,'} builds ${t.reduce((s, q) => s + q.n, 0)} pieces of ${MATERIALS[traced].name.toLowerCase()} for about ${num(Math.round(c))}.`; },
  copy: () => clip ? `${clip.list.length} selected. Tap a joint to put a copy there: the yellow joint of the selection lands on it, turned along with the road.` : 'Drag a box round some pieces to select them.' };
// Every row that can be reached from one over road alone
const over = id => { const s = new Set([id]); for (let k = -1; k !== s.size;) { k = s.size; for (const [a, b] of [...d.ways(), ...L.links]) if (s.has(a) || s.has(b)) { s.add(a); s.add(b); } } return s; };
const linked = () => L.starts ? L.starts.every(q => { const on = over(q.row); return q.cars.every(([, g]) => on.has(g)); }) : L.leap ? [...over(L.goal)].some(r => { const c = d.centre(r), z = L.zones[0]; return Math.abs(c.x - z.c[0]) < z.s[0] + 2.8; }) : L.spans.every(([a, b]) => over(a).has(b)), poor = () => !free && d.cost > L.budget;
function refresh() {
  if (screen === 'map') return; $('cost').textContent = free ? `${num(d.cost)}, free play` : `${num(d.cost)} / ${num(L.budget)}`; $('budget').title = WORLD.money; $('bar').style.width = free ? 0 : Math.min(100, d.cost / L.budget * 100) + '%'; $('budget').classList.toggle('over', poor()); if (sim) return;
  showGrid(); if (edge && (tool !== 'road' || !d.row(edge))) edge = null; view.setDesign(d, { broke }); view.paintMarks(d, tool === 'trace' ? traced === 'road' ? 'road' : 'move' : tool === 'copy' || tool === 'split' ? 'move' : tool, tool === 'trace' ? guide && (guide.a.j || guide.a.row) : tool === 'copy' ? clip?.from.id : from?.id || edge, from && MATERIALS[tool] ? MATERIALS[tool].max : 0); handles(); parked.cars.forEach((c, i) => view.poseCar(view.cars[i], c.nodes)); view.drift(null); view.pick(clip && new Set(clip.ids));
  for (const b of all('[data-tool]')) b.setAttribute('aria-pressed', b.dataset.tool === tool || tool === 'trace' && b.dataset.tool === traced); for (const b of all('.held')) b.hidden = !clip; $('flipx').setAttribute('aria-pressed', !!flip.x); $('flipy').setAttribute('aria-pressed', !!flip.y); const mat = !!MATERIALS[tool] && tool !== 'road'; $('slope').hidden = mat || tool === 'move' || PARTS[tool] && tool !== 'hub'; $('auto').hidden = tool !== 'road'; $('sheet').hidden = !mat && tool !== 'move' && tool !== 'trace'; const tr = tool === 'trace'; $('dock').toggleAttribute('data-trace', tr); $('fill').hidden = !tr; $('both').hidden = !tr || traced === 'road'; $('both').setAttribute('aria-pressed', both); $('both').textContent = both ? 'Both sides' : 'One side'; $('less').setAttribute('aria-label', tr ? 'Fewer pieces' : 'Lower'); $('more').setAttribute('aria-label', tr ? 'More pieces' : 'Higher'); $('rise').title = tr ? 'Tap for as few as will do' : 'Tap for automatic height';
  $('sheet').textContent = 'Plane: ' + { auto: 'auto', side: 'side', top: 'flat', front: 'across' }[sheet]; const ts = tr && traces(); $('fill').disabled = tr && (!ts || !!ts[0].why); $('less').disabled = tr && (!ts || ts[0].n <= ts[0].least); $('more').disabled = tr && (!ts || ts[0].n >= ts[0].most); $('rise').textContent = tr ? ts ? `${ts[0].n} ${ts[0].n === 1 ? 'piece' : 'pieces'}` : 'Pieces' : rise === null ? 'Height: auto' : rise ? (rise > 0 ? 'Up ' : 'Down ') + Math.abs(rise) * 100 + ' cm' : 'Level';
  note(); canUndo(); $('clear').disabled = $('go').disabled = !d.panels.length && !d.beams.length && !d.hubs.length; $('grid').textContent = 'Grid: ' + (cube() ? '3D' : store.grid ? 'road' : 'off'); $('cogs').textContent = 'Gears: ' + (store.nogears ? 'hidden' : 'shown'); $('free').disabled = !store.done[L.id]; $('free').title = store.done[L.id] ? 'Build without a budget to collect the gears, on a copy of your bridge (N)' : 'Opens once you finish this level within budget'; $('free').setAttribute('aria-pressed', free); $('hint').setAttribute('aria-pressed', hint); $('look').textContent = 'View: ' + L.views[(view.seen + 1) % L.views.length].name.toLowerCase();
  $('using').textContent = [root.querySelector(`#tools [data-tool=${tool}]`)?.textContent, hint && 'Hint', free && 'Free play'].filter(Boolean).join(', ');
  const model = hint && example(L); view.setHint(model || null, shown, SLOTS); all('#mats button').forEach((b, i) => { b.querySelector('.uses')?.remove(); const n = model ? (b.dataset.tool === 'road' ? model.panels.length : PARTS[b.dataset.tool] ? b.dataset.tool === 'hub' ? model.hubs.length : model.parts.filter(o => o.m === b.dataset.tool).length : model.beams.filter(o => o.m === b.dataset.tool).length) : 0; if (n) b.insertAdjacentHTML('beforeend', `<span class="uses" title="${n} in the hint"><i style="background:${SLOTS[i]}">${i + 1}</i>${n}</span>`); });
  badges(); numbers(); wire(); tip(broke ? `Broke first: ${broke.name}, ${broke.how}. It is marked in red.` : from && tool !== 'move' && L.drift?.some(g => g.ids.includes(from.id)) ? 'Purple means this rock drifts while they cross. Stiff pieces tied to it can snap.' : TIPS[tool](), false, !broke); mark(); fit();
}
// Once closed, the standing advice (`calm`) stays away until the map is opened again, and so does the message that was closed. Other messages still come up
function tip(t, bad, calm) { clearTimeout(warned); $('tip').hidden = shut && calm || !bad && t === read; $('tip').firstElementChild.textContent = t; $('tip').classList.toggle('warn', !!bad); $('tip').classList.remove('found'); }
function warn(t) { tip(t, true); sfx.nope(); warned = setTimeout(() => { if (screen === 'build') tip(TIPS[tool](), false, true); }, 3200); }
$('tipClose').onclick = () => { shut = true; read = $('tip').firstElementChild.textContent; clearTimeout(warned); $('tip').hidden = true; if (screen === 'build') fit(); };
function fit(fresh) { const box = id => $(id).getBoundingClientRect(), low = screen === 'run' ? 'run' : 'dock', h = innerHeight - box(low).top; host.style.setProperty('--over', h + 12 + 'px'); document.body.style.setProperty('--dock', h + 'px');
  // Go never moves the picture, although the bars of a test have another height
  // A narrow or low screen has the message right under the name, a wide one at the left edge
  const wide = innerWidth > 900 && innerHeight > 560, under = box('top').bottom + 8 + 'px'; $('status').style.top = under; $('tip').style.top = wide ? '' : under; $('tip').style.translate = wide ? '' : 'none'; if (screen !== 'run' || fresh) view.frameIn([screen === 'build' && !wide ? Math.max(box('tip').bottom, box('top').bottom) : box('top').bottom, h]); }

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
  clip = { list: beams.map(b => ({ m: b.m, p: J(b.a), q: J(b.b), key: b.key, on: b.on })), ids: [...beams, ...panels].map(b => b.id), parts: d.parts.filter(p => p.j && beams.some(b => b.a === p.j || b.b === p.j)).map(({ id, j, ...q }) => ({ ...q, at: J(j) })), from: grip ? J(grip) : { id: null } }; flip = {}; sfx.place('timber'); refresh();
}
function paste(x, y) {
  if (!clip) { findBroom(x, y); return; } const j = jointAt(x, y, 30); if (!j) return warn('Tap the joint where the copy should go.'); if (!clip.list.length) return warn('Only road is selected. Road is laid with the Road tool.'); const n = change(() => d.paste(clip.list, clip.from, j, { flip, cube: cube(), parts: clip.parts })); if (n) { sfx.place('timber'); tip(`${n} ${n === 1 ? 'piece' : 'pieces'} placed.${n < clip.list.length ? ' The rest was there already or would not fit.' : ' Tap another joint for the next copy.'}`); } else warn('Those pieces are there already, or do not fit there.');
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
function handles() { if (tool === 'trace') { view.arrows(null); view.showSheet(null); return sketchGuide(); } view.setGuide(); const j = from && !sim ? from : null; view.arrows(j && !j.fixed && (tool === 'move' || !isRoad(j)) ? j : null, j && axesAt(j)); if (!draft) view.showSheet(j && MATERIALS[tool] ? reachOn(j) : edge && !sim ? flat(edge) : null); }
// The sheet through a joint. It follows the road there, so straight down and straight across always stay on the grid
function sheetAt(j) {
  const h = axis(j.h || [1, 0]), f = [h[0], 0, h[1]], r = [-h[1], 0, h[0]], up = [0, 1, 0], p = cube() ? onCube(j) : j, S = { side: { p, j, u: f, v: up }, top: { p, j, u: f, v: r }, front: { p, j, u: r, v: up } }; if (sheet !== 'auto') return S[sheet];
  const c = view.cam.position, e = [c.x - j.x, c.y - j.y, c.z - j.z], l = Math.hypot(...e), face = n => Math.abs(n[0] * e[0] + n[1] * e[1] + n[2] * e[2]) / l, score = { side: face(r), front: face(f), top: face(up) * 0.75 }; return S[Object.keys(score).reduce((a, b) => score[b] > score[a] ? b : a)];
}
// The sheet a new piece is drawn on, with how far its material goes
const reachOn = j => ({ ...sheetAt(j), j, reach: MATERIALS[tool].max });
const reach = touch => touch ? 30 : 18;
// While drawing, rock and road joints pull the piece in from further away, wherever the sheet is. Other joints that are not on the sheet only catch the pointer from close by, because they may just happen to lie behind it
const steamy = t => t === 'pipe' || t === 'piston' || t === 'trace' && traced === 'pipe'; view.steamy = () => steamy(tool);
function jointAt(x, y, R, skip, m, S) { const n = S && [S.u[1] * S.v[2] - S.u[2] * S.v[1], S.u[2] * S.v[0] - S.u[0] * S.v[2], S.u[0] * S.v[1] - S.u[1] * S.v[0]]; let best = null, top = R; if (m === 'balloon') return null; for (const j of d.joints.values()) { if (j.id === skip?.id || j.balloon && tool !== 'move' || j.id === 'boiler' && !steamy(tool)) continue; if (skip && m && Math.hypot(j.x - skip.x, j.y - skip.y, j.z - skip.z) > MATERIALS[m].max + 0.02) continue; const s = view.screen(j), off = S && Math.abs((j.x - S.p.x) * n[0] + (j.y - S.p.y) * n[1] + (j.z - S.p.z) * n[2]) > 0.3, e = Math.hypot(s.x - x, s.y - y) * (skip && (j.fixed || isRoad(j)) ? 0.6 : off ? 2 : 1) + (s.z > 1 ? 1e4 : 0) + s.z * 2; if (e < top + 2) { const q = e - 2; if (q < top) { top = q; best = j; } } } return best; }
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
  if (draft.row) { if (auto) stretch(x, y, touch); sketchRoad(draft.plan = planAt(draft.row, x, y, touch)); return measure(d.centre(draft.row), draft.plan?.to, touch); }
  const j = draft.joint; if (tool === 'move') { const p = spot(x, y, draft.sheet), S = draft.sheet, c = { ...j }, e = p && [p.x - c.x, p.y - c.y, p.z - c.z], on = v => e[0] * v[0] + e[1] * v[1] + e[2] * v[2]; if (p) shiftTo(j, p, k => { const [a, b] = [S.u, S.v].map(v => Math.round(on(v) * k / step()) * step()); return { x: c.x + S.u[0] * a + S.v[0] * b, y: c.y + S.u[1] * a + S.v[1] * b, z: c.z + S.u[2] * a + S.v[2] * b }; }); return; }
  const M = MATERIALS[tool], gap = q => Math.hypot(q.x - j.x, q.y - j.y, q.z - j.z); let to = jointAt(x, y, touch ? 16 : 13, j, tool, draft.sheet), far = null;
  // A joint under the finger that is out of reach: say so, and show the whole length in red unless the finger may mean the air in front of it
  if (!to && !M.lift) { far = jointAt(x, y, touch ? 20 : 11); if (far && (far.id === j.id || far.balloon || gap(far) <= M.max + 0.02)) far = null; const air = far && spot(x, y, draft.sheet, 0); if (far) tip(`That joint is ${gap(far).toFixed(1)} m away. ${M.name} reaches ${M.max} m.`); if (far && !(air && gap(air) <= M.max)) { draft.to = null; draft.plan = []; draft.far = true; view.sketch([{ m: tool, a: j, b: far }], false); return measure(j, far, touch); } }
  if (draft.far && !far) tip(TIPS[tool](), false, true); draft.far = !!far; draft.to = to || spot(x, y, draft.sheet, M.max); draft.plan = draft.to ? d.planBeam(tool, j, draft.to, false) : []; const ok = draft.to && (draft.to.id || !inRock(draft.to)); view.sketch((draft.plan.length || !draft.to ? draft.plan : []).map(([a, b]) => ({ m: tool, a, b })), ok); if (!ok) draft.plan = []; measure(j, draft.to, touch);
}
// How long the piece being drawn is, out of how long it can be
let ruler = null;
function measure(a, b, touch) {
  const M = MATERIALS[tool], l = b && Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), put = v => String(Math.round(v * 10) / 10); ruler = b ? { p: b, up: touch ? 74 : 40 } : null; if (!b) return; $('len').textContent = `${put(l)} / ${put(M.max)} m`; $('len').className = l > M.max + 0.02 ? 'over' : l > M.max - 0.15 ? 'full' : '';
}
function placeRuler() { const on = !!(draft && ruler) && tool !== 'move' && tool !== 'trace'; if (!on) ruler = null; $('len').hidden = !on; if (!on) return; const s = view.screen(ruler.p); $('len').style.transform = `translate(${Math.max(50, Math.min(innerWidth - 50, s.x))}px,${Math.max(70, s.y - ruler.up)}px) translate(-50%,-50%)`; }
// Moves a joint to p or, when a piece would get too long or rock is in the way, as far towards it as it can go. part(k): the spot on the grid that is k of the way there
function shiftTo(j, p, part) {
  const ok = q => !inRock(q) && d.move(j.id, q, false); if (ok(p)) { if (draft.far) { draft.far = false; tip(TIPS[tool](), false, true); } return moved(j); } const at = { ...j }, rock = inRock(p); draft.far = true;
  for (let k = 0.95; k > 0.02; k -= 0.05) { const q = part(k); if (Math.hypot(q.x - at.x, q.y - at.y, q.z - at.z) < 0.01) break; if (ok(q)) { moved(j); break; } }
  const b = d.beams.filter(b => b.a === j.id || b.b === j.id).map(b => ({ M: MATERIALS[b.m], l: Math.hypot(...['x', 'y', 'z'].map(k => p[k] - d.joints.get(b.a === j.id ? b.b : b.a)[k])) })).find(o => o.l > o.M.max + 0.02); tip(rock ? 'This joint cannot go further: there is rock in the way.' : b ? `This joint cannot go further: a piece of ${b.M.name.toLowerCase()} on it would be longer than ${b.M.max} m.` : isRoad(j) ? 'This joint cannot go further: the road on it would stretch too far.' : 'This joint cannot go there.', true);
}
const moved = j => { view.setDesign(d, { shy: true }); view.paintMarks(d, tool, j.id); if (from?.id === j.id) view.arrows(j, axesAt(j)); };
function endDraft(ok) {
  const q = draft; draft = null; if (tool === 'trace') { if (q && !ok) guide = q.old || null; view.showSheet(null); refresh(); return; } view.sketch([]); view.showSheet(null); if (!q) return;
  if (q.was) { if (ok && q.row && q.plan) lay(q.plan); if (!ok) d.load(JSON.parse(q.was)); if (from) from = d.joints.get(from.id) || null; if (JSON.stringify(d.save()) !== q.was) { undo.push(q.was); redo = []; broke = null; keep(); } refresh(); return; }
  if (ok && q.to && q.plan.length) place(q.joint, q.to); else { from = null; refresh(); }
}
// One piece at a time. A joint made in the air stays chosen, so the next piece goes on from there
function place(a, to) { const n = d.n, made = change(() => d.addBeam(tool, a, to, false)); if (!made) return false; const j = !to.id && d.near(to); sfx.place(tool === 'wood' ? 'timber' : MATERIALS[tool].rope ? 'vine' : tool); from = j && !j.balloon && +j.id.slice(1) >= n ? j : null; refresh(); return true; }
// The sheet to move a joint on. The free end of a single piece moves on one that the piece lies in, so that dragging towards its other end makes it shorter
function moveSheet(j) {
  const on = d.touching(j.id), q = on.length === 1 && on[0].m && sheet === 'auto' && d.joints.get(on[0].a === j.id ? on[0].b : on[0].a); if (!q) return sheetAt(j); const e = [j.x - q.x, j.y - q.y, j.z - q.z], l = Math.hypot(...e) || 1, f = e.map(v => v / l), c = view.cam.position, w = [c.x - j.x, c.y - j.y, c.z - j.z], X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const [up, along, across] = axesAt(j), p = cube() ? onCube(j) : j, flat = [[along, up], [along, across], [across, up]].map(([u, v]) => ({ p, j, u, v, n: X(u, v) })).filter(S => Math.abs(dot(S.n, f)) < 0.03).sort((a, b) => Math.abs(dot(b.n, w)) - Math.abs(dot(a.n, w)))[0]; if (flat) return flat;
  const v = X(w, f), k = Math.hypot(...v); return cube() || k < 0.01 ? sheetAt(j) : { p, j, u: f, v: v.map(a => a / k) };
}
const begin = j => { const S = tool === 'move' ? moveSheet(j) : MATERIALS[tool] ? reachOn(j) : sheetAt(j); draft = { joint: j, sheet: S, plan: [] }; if (tool === 'move') { draft.was = JSON.stringify(d.save()); from = j; view.arrows(j, axesAt(j)); } else view.arrows(null); view.showSheet(S); };
function wipe(x, y) { const it = view.hit(x, y); if (it) { sfx.erase(); change(() => d.remove(it.kind, it.id)); } }

// ----- trace: a guide that is bent into an arch or a road path, and filled with one material -----
const TRACED = ['road', 'wood', 'rope', 'steel', 'cable', 'pipe'];
// What the guide would build now, on one side of the road or on both. null without a whole guide
function traces() {
  if (!guide?.b) return null; if (!d.tip(guide.a) || !d.tip(guide.b)) { guide = null; return null; } const one = d.trace(guide, traced, pieces), two = both && !guide.road && d.twin(guide), out = [one, ...(two ? [d.trace(guide, traced, one.n, two)] : [])];
  if (both && !guide.road && !two) one.why ||= 'There is no other side here: start the guide at the edge of a road.'; for (const t of out) { one.why ||= t.why; if (t.pts.slice(1, -1).some(p => !p.id && inRock(p)) || !t.pts.at(-1).id && !guide.b.row && inRock(t.pts.at(-1))) one.why ||= 'The guide runs into the rock.'; } return out;
}
// The grips: one blue one that bends an arch, or a node for each bend (guide.way) once there are more. The small dots in between each become a node when they are dragged
const MOST = 20, middle = () => d.curve(guide)(0.5), ends = () => {
  const at = d.curve(guide), w = guide.way, ks = at.knots || [0, 0.5, 1], dots = (w?.length || 1) < MOST ? ks.slice(1).map((k, i) => ({ k: 'add', add: i, p: at((k + ks[i]) / 2) })) : [];
  return [...(w ? w.map((p, i) => ({ k: i, mid: true, p })) : [{ k: 'mid', mid: true, p: middle() }]), { k: 'a', p: d.tip(guide.a) }, { k: 'b', p: d.tip(guide.b) }, ...dots];
};
const gripAt = (x, y, touch) => ends().map(q => { const s = view.screen(q.p), e = Math.hypot(s.x - x, s.y - y), dot = q.k === 'add'; return { q, e: e + (dot ? 4 : 0), ok: e < (touch ? dot ? 22 : 30 : dot ? 12 : 16) }; }).filter(o => o.ok).sort((a, b) => a.e - b.e)[0]?.q;
// Puts a node on the line where it is clicked. false if the line is not there
function pin(x, y) {
  const at = d.curve(guide), ks = at.knots || [0, 0.5, 1], w = guide.way || [middle()]; let best = 14, s = null; for (let i = 1; i < 300; i++) { const q = view.screen(at(i / 300)), e = Math.hypot(q.x - x, q.y - y); if (e < best) { best = e; s = i / 300; } } if (s === null) return false;
  if (w.length >= MOST) warn(`A guide has room for ${MOST} nodes.`); else { const i = ks.slice(1, -1).filter(k => k < s).length; guide = { ...guide, way: [...w.slice(0, i), at(s), ...w.slice(i)] }; refresh(); } return true;
}
// Moves a node. On a road it only goes as high or low as the road can climb, seen from its neighbours
function level(i, p) {
  const put = y => ({ ...guide, way: guide.way.map((o, k) => k === i ? { x: p.x, y, z: p.z } : o) }); if (!guide.road) { guide = put(p.y); return; }
  const a = guide.way[i - 1] || d.tip(guide.a), b = guide.way[i + 1] || d.tip(guide.b), l = Math.hypot(p.x - a.x, p.z - a.z), r = Math.hypot(b.x - p.x, b.z - p.z), mid = a.y + (b.y - a.y) * l / (l + r || 1), steep = k => d.trace(put(mid + (p.y - mid) * k), 'road', pieces).steep;
  let lo = 0, hi = 1; if (steep(1) > 1e-6) { const least = steep(0) + 1e-6; for (let n = 0; n < 6; n++) { const k = (lo + hi) / 2; if (steep(k) <= least) lo = k; else hi = k; } } else lo = 1; guide = put(mid + (p.y - mid) * lo);
}
// Takes a node out of the guide. Without any the guide is straight
function unbend(k) { const w = (guide.way || []).filter((_, i) => i !== k); guide = { ...guide, up: 0, side: 0, way: w.length ? w : undefined }; refresh(); }
function sketchGuide() {
  if (guide && !d.tip(guide.a)) guide = null; if (!guide?.b) { view.setGuide(); view.sketch([]); if (guide && !draft) view.showSheet(guideSheet()); return; } const t = traces(); if (!t) return sketchGuide(); const good = !t[0].why, J = i => typeof i === 'string' ? d.joints.get(i) : i;
  const part = t[0].list.some(p => p.bad);      // only the pieces that are wrong are red, if it is down to a few
  view.setGuide(t.map(q => q.line), ends(), good || part); view.sketch(t.flatMap(q => q.list.map(p => guide.road ? { quad: [J(p.al), J(p.ar), J(p.bl), J(p.br)], good: part ? !p.bad : good } : { m: traced, a: p[0], b: p[1] })), good);
}
// The sheet an end is drawn on: for road flat, unless the player turns it
const guideSheet = () => { if (!guide.road) return sheetAt(d.joints.get(guide.a.j)); const c = d.tip(guide.b) || d.tip(guide.a), h = d.leaves(guide.a.row, { x: c.x + 1e-3, y: 0, z: c.z }); return sheet === 'side' ? { p: c, u: [h[0], 0, h[1]], v: [0, 1, 0] } : { p: c, u: [h[0], 0, h[1]], v: [-h[1], 0, h[0]] }; };
// Where an end of the guide goes: onto a joint or a road edge if one is near, otherwise onto the sheet
function endAt(x, y, touch, k) {
  const other = guide[k === 'a' ? 'b' : 'a']; if (guide.road) { const g = rowAt(x, y, reach(touch) + 4); if (g && g.open && g.row !== other?.row) return { row: g.row }; } else { const o = other?.j && d.joints.get(other.j), j = jointAt(x, y, touch ? 18 : 13, o || undefined); if (j && !j.balloon) return { j: j.id }; }
  if (k === 'a') return null; const S = guideSheet(), p = spot(x, y, S, 45); return p && !(Math.hypot(p.x - d.tip(guide.a).x, p.y - d.tip(guide.a).y, p.z - d.tip(guide.a).z) < 0.9) ? { p } : null;
}
// The blue grip bends the guide square to its line: up and down, or sideways, whichever sheet faces the player
function bend(x, y, S) {
  const q = view.on(x, y, S); if (!q) return; const B = d.bends(guide), c = d.curve({ ...guide, up: 0, side: 0 })(0.5), e = [q.x - c.x, q.y - c.y, q.z - c.z], dot = v => Math.max(-20, Math.min(20, Math.round((e[0] * v[0] + e[1] * v[1] + e[2] * v[2]) / step()) * step())); if (S.up) guide.up = dot(B.v); if (S.side) guide.side = dot(B.r);
}
function bendSheet(p = middle()) {
  const { f, v, r } = d.bends(guide), c = view.cam.position, e = [c.x - p.x, c.y - p.y, c.z - p.z], l = Math.hypot(...e), face = n => Math.abs(n[0] * e[0] + n[1] * e[1] + n[2] * e[2]) / l, way = sheet !== 'auto' ? sheet : guide.road ? 'top' : face(r) > face(v) * 0.6 ? 'side' : 'top';
  return way === 'front' ? { p, u: r, v, up: true, side: true } : way === 'top' ? { p, u: f, v: r, side: true } : { p, u: f, v, up: true };
}
function guideDown(x, y, touch) {
  if (guide?.b && traces()) { const q = gripAt(x, y, touch); if (q) { draft = { grip: q.k, add: q.add, p: q.p, sheet: q.mid || q.k === 'add' ? bendSheet({ ...q.p }) : null, old: { ...guide } }; if (draft.sheet) view.showSheet(draft.sheet); return true; } }
  const on = traced === 'road' ? rowAt(x, y, reach(touch) + 6) : jointAt(x, y, reach(touch)); if (!on || traced === 'road' && !on.open) return false; draft = { start: traced === 'road' ? { row: on.row } : { j: on.id }, old: guide && { ...guide } }; return true;
}
const begun = a => { pieces = 0; return { a, b: null, up: 0, side: 0, road: traced === 'road' }; };
function guideMove(x, y, touch) {
  if (draft.start) { guide = begun(draft.start); draft.grip = 'b'; draft.start = null; draft.fresh = true; view.showSheet(guideSheet()); }
  if (draft.grip === 'add') { const w = guide.way || [middle()]; guide = { ...guide, way: [...w.slice(0, draft.add), draft.p, ...w.slice(draft.add)] }; draft.grip = draft.add; }
  if (draft.grip === 'mid') bend(x, y, draft.sheet); else if (typeof draft.grip === 'number') { const p = spot(x, y, draft.sheet, 45); if (p) level(draft.grip, p); } else { const e = endAt(x, y, touch, draft.grip); if (e) guide[draft.grip] = e; else if (draft.fresh) guide.b = null; } sketchGuide(); tip(TIPS.trace(), false, true);
}
// A tap starts a guide at a joint, or ends the one that was started. A double tap on a node takes it out
let poked = {};
function guideTap(x, y, touch) {
  const q = draft; draft = null; if (q && q.grip !== undefined) { const now = performance.now(), k = q.grip; if (k === 'mid' || typeof k === 'number') { if (poked.k === k && now - poked.t < 450) { poked = {}; return unbend(k); } poked = { k, t: now }; } return refresh(); } if (guide && !guide.b) { const same = q?.start && (q.start.j || q.start.row) === (guide.a.j || guide.a.row), e = !same && endAt(x, y, touch, 'b'); if (e) guide.b = e; else if (same) guide = null; return refresh(); } if (q?.start) guide = begun(q.start); refresh();
}
function fill() {
  const t = !sim && tool === 'trace' && traces(); if (!t) return; if (t[0].why) return warn(t[0].why); const g = guide, was = bends, many = pieces; guide = null; const n = hush(() => change(() => t.reduce((s, q) => s + d.fill(q, g, traced), 0))); if (!n) { guide = g; hush(refresh); settle(was, unbent); return warn('Those pieces are there already.'); }
  made = { at: undo.length, guide: g, m: traced, pieces: many, bends: was }; pick('trace'); sfx.place(traced === 'road' ? 'deck' : traced === 'wood' ? 'timber' : MATERIALS[traced].rope ? 'vine' : traced); tip(`${n} ${n === 1 ? 'piece' : 'pieces'} placed. Undo brings the guide back to change it.`);
}
$('fill').onclick = fill; $('both').onclick = () => { both = !both; refresh(); };

// ----- pointer -----
const el = $('view'), down = new Map(), box = $('box'); let mode = null, start = null, pinch = null;
el.addEventListener('contextmenu', e => e.preventDefault());
// A double click with the middle button focuses on the joint or the spot under the pointer
let mid1 = null; function aimed(e) { const t = e.timeStamp, o = mid1, x = e.clientX, y = e.clientY; if (!o || t - o.t > 400 || Math.hypot(x - o.x, y - o.y) > 8) { mid1 = { t, x, y }; return; } mid1 = null; view.focus(!sim && jointAt(x, y, 14) || view.under(x, y)); }
// While a piece of road is being placed, the wheel raises and lowers its far end. With Ctrl, and everywhere else, it zooms
let rolled = 0;
el.addEventListener('wheel', e => {
  e.preventDefault(); const row = screen === 'build' && !sim && tool === 'road' && (draft?.row || edge); if (!row || e.ctrlKey) { rolled = 0; return; } e.stopImmediatePropagation();
  const d0 = e.deltaY * (e.deltaMode ? 33 : 1); if (d0 * rolled < 0) rolled = 0; rolled += d0; if (Math.abs(rolled) < 50) return; slope(rolled < 0 ? 1 : -1); rolled = 0; if (draft) aimDraft(e.clientX, e.clientY, false); else sketchRoad(planAt(edge, e.clientX, e.clientY, false));
  tip(rise ? `This piece goes ${rise > 0 ? 'up' : 'down'} ${Math.abs(rise) * 100} cm. Scroll to change it.` : 'This piece is level. Scroll to change it.');
}, { passive: false });
el.addEventListener('pointerdown', e => {
  if (screen === 'map') { if (e.button) return; el.setPointerCapture(e.pointerId); down.set(e.pointerId, [e.clientX, e.clientY]); mode = 'map'; pinch = null; api.wake(); return; }
  el.setPointerCapture(e.pointerId); down.set(e.pointerId, [e.clientX, e.clientY]); el.focus?.(); api.wake(); const touch = e.pointerType !== 'mouse'; start = { x: e.clientX, y: e.clientY, moved: false, touch, button: e.button }; view.place();
  if (down.size === 2) { if (draft) endDraft(false); mode = 'pinch'; pinch = null; return; } if (down.size > 2) return; if (e.button === 1) { e.preventDefault(); mode = 'turn'; aimed(e); return; }
  if (e.button === 2) { mode = 'right'; if (draft) { endDraft(false); mode = null; } return; } mode = 'turn'; if (sim || tool === 'look') return; if (tool === 'trace') { if (guideDown(e.clientX, e.clientY, touch)) mode = 'draft'; return; } if (tool === 'copy') { mode = 'copy'; return; } if (tool === 'split' || PARTS[tool]) return;
  if (tool === 'road') { const g = rowAt(e.clientX, e.clientY, reach(touch) + 6); if (g) { draft = { row: g.row, was: JSON.stringify(d.save()) }; mode = 'draft'; view.showSheet(flat(g.row)); } }
  else if (tool !== 'erase') { const j = jointAt(e.clientX, e.clientY, reach(touch)); const a = from && view.arrowAt(e.clientX, e.clientY, touch ? 22 : 12); start.joint = j && !(tool === 'move' && j.fixed) ? j : null; const o = a && view.screen(from); if (a && Math.hypot(o.x - e.clientX, o.y - e.clientY) > (touch ? 17 : 11)) { const r = view.run(a), l = r.x * r.x + r.y * r.y; mode = 'arrow'; draft = { joint: from, axis: a.v, was: JSON.stringify(d.save()), at: { ...from }, px: r.x / l, py: r.y / l, arrow: true }; } else if (start.joint) mode = 'draft'; }
});
el.addEventListener('pointermove', e => {
  auto = e.shiftKey || thumb; if (mode === 'map') { const o = down.get(e.pointerId); if (!o) return; const k = view.goal.d * view.fit * 0.55 / innerHeight; if (down.size === 1) view.fly(-(e.clientX - o[0]) * k, (e.clientY - o[1]) * k * 1.3, 0); else { const other = [...down].find(([i]) => i !== e.pointerId)[1], a = Math.hypot(o[0] - other[0], o[1] - other[1]), b = Math.hypot(e.clientX - other[0], e.clientY - other[1]); view.zoom(a / b); } down.set(e.pointerId, [e.clientX, e.clientY]); return; }
  if (!down.has(e.pointerId)) { if (!sim && !draft && e.pointerType === 'mouse' && tool === 'erase') view.paintPiece(view.hit(e.clientX, e.clientY), 0xb01208); if (!sim && !draft && edge && e.pointerType === 'mouse') sketchRoad(planAt(edge, e.clientX, e.clientY, false)); return; }
  const [ox, oy] = down.get(e.pointerId), x = e.clientX, y = e.clientY; down.set(e.pointerId, [x, y]); if (!start.moved && Math.hypot(x - start.x, y - start.y) > (mode === 'arrow' ? 2 : start.touch ? 9 : 4)) start.moved = true;
  if (mode === 'pinch') { const p = [...down.values()]; if (p.length < 2) return; const q = { x: (p[0][0] + p[1][0]) / 2, y: (p[0][1] + p[1][1]) / 2, l: Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]), a: Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]) }; if (pinch) { q.at = pinch.at || view.under(pinch.x, pinch.y); view.zoom(pinch.l / q.l, pinch.x, pinch.y, q.at); view.pan(q.x - pinch.x, q.y - pinch.y, q.at); let w = q.a - pinch.a; if (Math.abs(w) > Math.PI) w -= Math.sign(w) * 2 * Math.PI; view.goal.az += w; } pinch = q; return; }
  if (!start.moved) return; if (mode === 'copy') { const s = start; box.hidden = false; Object.assign(box.style, { left: Math.min(x, s.x) + 'px', top: Math.min(y, s.y) + 'px', width: Math.abs(x - s.x) + 'px', height: Math.abs(y - s.y) + 'px' }); return; }
  if (mode === 'turn') view.turn(x - ox, y - oy, start.touch ? 1.5 : 1); else if (mode === 'arrow') { const q = draft, s = Math.round(((x - start.x) * q.px + (y - start.y) * q.py) / step()) * step(), p = { x: q.at.x + q.axis[0] * s, y: q.at.y + q.axis[1] * s, z: q.at.z + q.axis[2] * s }; if (cube()) ['x', 'y', 'z'].forEach((k, i) => { if (Math.abs(q.axis[i]) > 0.5) p[k] = half(p[k]); }); const c = { ...q.joint }; shiftTo(q.joint, p, k => { const o = { ...c }, l = ((p.x - c.x) * q.axis[0] + (p.y - c.y) * q.axis[1] + (p.z - c.z) * q.axis[2]) * k, g = Math.round(l / step()) * step(); ['x', 'y', 'z'].forEach((a, i) => { o[a] += q.axis[i] * g; }); return o; }); } else if (mode === 'draft' && tool === 'trace') { if (draft) guideMove(x, y, start.touch); } else if (mode === 'draft') { if (!draft && start.joint) { from = null; begin(start.joint); } if (draft) aimDraft(x, y, start.touch); }
});
const up = e => {
  if (mode === 'map') { down.delete(e.pointerId); if (!down.size) mode = null; return; }
  if (!down.delete(e.pointerId)) return; const m = mode; if (down.size) { pinch = null; return; } mode = null; auto = e.shiftKey || thumb; if (e.type === 'pointercancel') { endDraft(false); return; } const x = e.clientX, y = e.clientY;
  if (m === 'right') { if (!sim && !start.moved) { if (tool === 'trace' && guide) { const q = guide.b && gripAt(x, y, false); if (q?.mid) unbend(q.k); else if (guide.b && pin(x, y)) return; else { guide = null; refresh(); } } else if (from || edge) { from = edge = null; view.sketch([]); refresh(); } else wipe(x, y); } return; } if (m === 'pinch') return;
  if (m === 'copy') { box.hidden = true; if (start.moved) select(start.x, start.y, x, y); else paste(x, y); return; }
  if (start.moved) { if (m === 'draft' || m === 'arrow') endDraft(true); return; } if (sim || start.button === 1) return;      // the middle button is only for the camera
  // A tap: pick a joint, then a second joint or a spot on the sheet
  if (tool === 'trace') { if (!draft && !guide) setTimeout(findBroom, 0, x, y); return guideTap(x, y, start.touch); }
  draft = null; view.sketch([]); if (m === 'arrow') return refresh(); if (PARTS[tool]) { setTimeout(findBroom, 0, x, y); return fix(x, y, start.touch); } if (chosen) chosen = null; if (!from && !edge) setTimeout(findBroom, 0, x, y); if (tool === 'erase') return wipe(x, y); if (tool === 'split') { const j = jointAt(x, y, reach(start.touch)); if (!j || !d.touching(j.id).length) return warn(L.lift ? 'Tap a joint to split it. It lets go when the winches pull, and locks again after the airship.' : 'Tap a joint to split it.'); sfx.place('iron'); change(() => d.split(j.id)); return; } if (tool === 'road') {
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
el.addEventListener('wheel', e => { e.preventDefault(); view.zoom(Math.exp(e.deltaY * 0.001), ...(screen === 'map' ? [] : [e.clientX, e.clientY])); }, { passive: false });


// ----- test drive -----
const HUES = { 0xe4432f: 'red', 0x2f7fc1: 'blue', 0xf2b632: 'yellow' }; let asked = -1e9, debt = 0, ended = 0;
function go() {
  if (sim) return stop(); if (!d.panels.length && !d.beams.length && !d.hubs.length) return;
  // With several flags, say which one has no road yet. A second tap tests it anyway
  const bold = new Sim(L, d.plain()), lost = L.starts && bold.cars.find(c => !c.path.joined); if (lost && performance.now() - asked > 6000) { asked = performance.now(); return warn(`${lost.V.name} has no road to its ${HUES[L.ends[lost.goal].color]} flag yet. Press Go again to test anyway.`); } endDraft(false); from = edge = clip = null; view.sketch([]); view.showSheet(null); broke = null; view.setHint(null); view.setDesign(d, { shy: true }); view.clear(view.marks); view.setGuide(); view.paintPiece(null); view.arrows(null); view.signs.visible = view.cube.visible = false; sim = bold; sim.since = 0; paused = false; chosen = null; $('wire').hidden = true; keys(); debt = ended = 0; $('pause').textContent = 'Pause'; api.wake(); sfx.go(); show('run');
  mark(); fit();
}
// A round button for every number in use. They light up while on
const WORD = { winch: 'winch', piston: 'piston', weight: 'weight', prop: 'propeller', stop: 'stop', split: 'split' }; let knobs = [];
function keys() { const ks = Object.keys(sim.keys).sort(); $('keys').innerHTML = ks.map(k => `<button><b>${k}</b><small>${WORD[sim.keys[k].find(p => p.m !== 'split')?.m || 'split']}</small></button>`).join(''); knobs = ks.map((k, i) => ({ k, el: $('keys').children[i] })); for (const q of knobs) { q.el.addEventListener('pointerdown', e => { e.preventDefault(); press(q.k); }); q.el.onclick = e => { if (!e.detail) press(q.k); }; } }
function press(k) { if (!sim?.keys[k] || sim.state !== 'run') return; api.wake(); sim.press(k); sfx.place('iron'); }
const light = () => { for (const q of knobs) { const on = String(sim.lit(q.k)); if (q.on !== on) q.el.setAttribute('aria-pressed', q.on = on); } };
function stop() { if (!sim) return; view.keepGears(kept(L), store.nogears); broke = sim.first && (sim.state !== 'won' || sim.pieces.some(p => p.broken)) ? sim.first : null; sim = null; paused = false; view.calmDown(); view.signs.visible = true; show('build'); refresh(); }
function finish() {
  const cost = d.cost, won = sim.state === 'won', within = won && !free && cost <= L.budget, got = [within, within && !sim.first, within && cost <= L.thrifty], i = WORLDS.indexOf(L), last = i === WORLDS.length - 1;
  if (within) { const old = store.done[L.id]; store.done[L.id] = { cost: Math.min(cost, old?.cost ?? 1e9), medals: got.map((v, k) => v || !!old?.medals[k]) }; api.save(); sfx.win(); }
  const had = kept(L), now = [0, 1, 2].map(k => had[k] || won && sim.got.has(k)), fresh = now.filter((v, k) => v && !had[k]).length; if (fresh) { (store.gears ||= {})[L.id] = now; api.save(); view.keepGears(now, store.nogears); if (!within) sfx.win(); }
  $('verdict').textContent = !won ? 'Down it goes' : within || free ? 'They made it!' : 'Over budget';
  $('detail').textContent = (won ? within && last ? `The great engine runs, and the Brass Isles are one again. ${WORLDS.every(l => store.done[l.id]) ? 'You have crossed all 20 levels.' : 'A few levels on the map are still waiting for a bridge.'}` : `The hardest-working piece reached ${Math.round(Math.min(1, sim.peak) * 100)}% of its limit.` : sim.why + '.') + (!won && L.lift && !d.splits.length ? ' Nothing can open yet: use Split on the joint where the road should part.' : '') + (sim.first ? sim.first.how === 'nothing holds it up' ? ' Every edge of the road needs a piece that holds it up.' : ` Broke first: ${sim.first.name.toLowerCase()}, ${sim.first.how}.` : '');
  $('medals').innerHTML = (free ? [] : [[`Everyone crossed for ${num(L.budget)} ${WORLD.money} or less`, got[0]], ['Nothing broke', got[1]], [`Spent ${num(L.thrifty)} or less`, got[2]]]).map(([t, on]) => `<li class="${on ? 'on' : ''}">${t}</li>`).join('') + `<li class="cogs ${now.some(Boolean) ? 'on' : ''}">${cogs(now)}<span>${fresh ? `${fresh === 1 ? 'A new gear' : fresh + ' new gears'}! ` : ''}${now.filter(Boolean).length} of 3 floating gears${!won && sim.got.size ? '. Everyone has to get across to keep the ones you touched' : within && !now.every(Boolean) ? '. Free play, in Options, lets you get the rest without a budget' : ''}</span></li>`;
  const done = within || won && free; $('next').textContent = !done ? 'Try again' : last ? 'Back to the map' : 'Next level'; $('next').onclick = !done ? stop : last ? () => map(i) : () => play(i + 1); $('again').hidden = !done; $('result').hidden = false; $('next').focus({ preventScroll: true });
}
// One line on what the map is doing right now
function status() {
  const t = sim.t, out = []; if (L.lift) out.push(t < LIFT.up ? 'The airship is coming' : t < LIFT.open ? 'Winches pulling' : t < LIFT.down ? 'Airship passing' : t < LIFT.shut ? 'Closing' : t < LIFT.go ? 'Locked' : '');
  if (L.wind) { const g = sim.gust, up = swell(L.wind, t + 0.05)[0] >= g; if (g > 0.45 && !sim.blew) sfx.gust(); sim.blew = g > 0.45; out.push(g > 0.93 ? 'The wind is at its strongest' : g < 0.16 ? 'The wind is weak' : up ? 'The wind picks up' : 'The wind dies down'); } if (L.stars && sim.balls.length) out.push('Falling star!'); if (L.quake) { if (sim.shake > 0.1 && !sim.shook) { sim.shook = true; sfx.roar(3); } if (sim.shake > 0.1) out.push('Earthquake!'); } if (L.updraft) out.push(!L.updraft.some(z => z.up < 0) ? 'Warm air rising' : L.updraft.some(z => z.up > 0) ? 'Air rising and sinking' : 'Cold air sinking'); if (L.lightning) { const n = t < L.lightning.first ? L.lightning.first - t : L.lightning.every - (t - L.lightning.first) % L.lightning.every; out.push(`Lightning in ${Math.max(1, Math.ceil(n))} s`); } if (L.pirates) out.push('Pirates!'); if (L.vents) { const on = Object.values(sim.steam || {}).some(k => k), n = Math.min(...L.vents.map(v => t < v.first ? v.first - t : v.every - (t - v.first) % v.every)); if (on && !sim.hissed) sfx.gust(); sim.hissed = on; out.push(on ? 'Steam!' : `Steam in ${Math.max(1, Math.ceil(n))} s`); }
  const wait = sim.cars.find(c => c.held) && sim.signs.find(q => q.p.on); if (wait) out.push(`They wait at the stop sign. Tap ${wait.p.key} to let them go`); const all = sim.cars.filter(c => !c.tow); if (sim.got.size) out.push(`${sim.got.size} of 3 gears touched`); if (all.length > 1) out.push(`${all.filter(c => c.home).length} of ${all.length} across`); const s = out.filter(Boolean).join('. ').replace('!.', '!'); if ($('status').textContent !== s) $('status').textContent = s;
}
// The label on the piece that broke first
let spot1 = null; function mark() { const f = sim ? sim.first : broke; $('broke').hidden = !f; spot1 = f ? sim ? sim.pieces.find(p => p.id === f.id) : f : null; if (spot1 && !sim) { const b = [...d.beams, ...d.panels].find(b => b.id === f.id), ends = b && (b.al ? [b.al, b.br] : [b.a, b.b]).map(i => d.joints.get(i)); if (ends) spot1 = { nodes: ends }; else { $('broke').hidden = true; spot1 = null; } } }
function placeMark() { if (sim?.first && !spot1) mark(); if (!spot1) return; const n = spot1.halves?.[0]?.length ? spot1.halves[0] : spot1.nodes, a = n[0], b = n.at(-1), s = view.screen({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 }); $('broke').style.transform = `translate(${Math.max(60, Math.min(innerWidth - 60, s.x))}px,${Math.max(130, Math.min(innerHeight - 90, s.y))}px)`; }

// ----- buttons and keys -----
// The hidden broom: a tap on it, when nothing stands in front of it
function findBroom(x, y) { if (!view.broom || store.found[L.id]) return; const s = view.screen(view.broom.position.clone().addScaledVector(view.broom.userData.way, 0.5)); if (s.z < 1 && Math.hypot(s.x - x, s.y - y) < 18 && view.aim(x, y).intersectObjects([view.ground, view.broom], true)[0]?.object === view.broom) { store.found[L.id] = 1; api.save(); sfx.sweep(); tip(`You found the hidden broom! ${WORLDS.filter(l => store.found[l.id]).length} of ${WORLDS.length} found in this world.`); $('tip').classList.add('found'); } }
const pick = t => {
  if (sim) return; endDraft(false); if (tool === 'trace' && TRACED.includes(t)) { if ((t === 'road') !== (traced === 'road')) guide = null; traced = t; pieces = 0; return refresh(); }      // while tracing, a material is what the guide is filled with
  if (tool === 'trace' && t === 'trace') t = traced; else if (t === 'trace' && TRACED.includes(tool)) { if (guide && (tool === 'road') !== guide.road) guide = null; traced = tool; } tool = t; from = edge = clip = chosen = null; view.sketch([]); view.showSheet(null); view.paintPiece(null); refresh(); };
// The options panel, as in the ages: open for undo and the switches, out of the way once a tool is picked or the view is touched
$('options').onclick = () => flyout($('tools').hidden); $('tools').addEventListener('click', e => { if (e.target.closest('[data-tool], #hint, #free')) flyout(false); });
root.addEventListener('pointerdown', e => { if (!$('tools').hidden && !e.target.closest('#tools, #options')) flyout(false); }, true);
addEventListener('keydown', e => { if (!active || e.key !== 'Escape' || $('tools').hidden) return; e.stopImmediatePropagation(); flyout(false); $('options').focus({ focusVisible: false }); }, true);
for (const b of all('#tools [data-tool]')) b.onclick = () => pick(b.dataset.tool);
const turnSheet = () => { const o = ['auto', 'side', 'top', 'front']; sheet = o[(o.indexOf(sheet) + 1) % 4]; refresh(); if (from) view.showSheet(MATERIALS[tool] ? reachOn(from) : sheetAt(from)); }, slope = s => { if (tool === 'trace') { const t = traces(); if (t) pieces = Math.max(t[0].least, Math.min(t[0].most, t[0].n + s)); return refresh(); } rise = Math.max(-0.75, Math.min(0.75, (rise || 0) + s * 0.25)); refresh(); }, turned = k => { flip[k] = !flip[k]; refresh(); };
$('sheet').onclick = turnSheet; $('rise').onclick = () => { if (tool === 'trace') { pieces = 0; return refresh(); } rise = rise === null ? 0 : null; refresh(); }; $('less').onclick = () => slope(-1); $('more').onclick = () => slope(1); $('undo').onclick = () => back(undo, redo); $('redo').onclick = () => back(redo, undo); $('go').onclick = go; $('stop').onclick = stop; $('again').onclick = stop; $('look').onclick = () => { view.reset((view.seen + 1) % L.views.length); refresh(); };
$('cut').onclick = () => drop(true); $('wipe').onclick = () => drop(false); $('flipx').onclick = () => turned('x'); $('flipy').onclick = () => turned('y'); $('clear').onclick = () => { from = clip = null; sfx.erase(); change(() => d.load({ n: d.n })); }; $('hint').onclick = () => { hint = !hint; refresh(); if (hint) tip('Every number is a material. You find the same numbers on the material buttons, with how many pieces it takes.'); };
$('grid').onclick = () => { [store.grid, store.grid3] = cube() ? [false, false] : store.grid ? [true, true] : [true, false]; api.save(); showGrid(); refresh(); view.sketch([]); }; $('free').onclick = freely; $('cogs').onclick = () => { store.nogears = !store.nogears; api.save(); view.keepGears(kept(L), store.nogears); refresh(); }; $('broke').onclick = () => { if (!sim) { broke = null; refresh(); } }; $('back').onclick = () => map(WORLDS.indexOf(L)); $('home').onclick = () => close(); $('title2').onclick = () => close(api.title); $('sound').onclick = $('runSound').onclick = $('sound2').onclick = () => { flyout(false); api.mixer(); };
const SPEEDS = [[0.2, 'Slow-mo'], [1, '1x'], [2, '2x']], pace = () => { const i = SPEEDS.findIndex(q => q[0] === speed); $('speed').textContent = SPEEDS[i][1]; $('slower').disabled = !i; $('faster').disabled = i === SPEEDS.length - 1; $('stress').setAttribute('aria-pressed', store.stress); view.plain = !store.stress; }, shift = s => { const q = SPEEDS[SPEEDS.findIndex(q => q[0] === speed) + s]; if (!q) return; speed = q[0]; paused = false; $('pause').textContent = 'Pause'; pace(); }; $('slower').onclick = () => shift(-1); $('faster').onclick = () => shift(1); $('stress').onclick = () => { store.stress = !store.stress; api.save(); pace(); }; $('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? 'Resume' : 'Pause'; };
for (const n of ['pointerdown', 'pointerup', 'pointercancel', 'lostpointercapture']) $('auto').addEventListener(n, e => { thumb = n === 'pointerdown'; if (thumb) $('auto').setPointerCapture(e.pointerId); $('auto').setAttribute('aria-pressed', thumb); }); $('auto').addEventListener('contextmenu', e => e.preventDefault());
// The pad: push it to fly over the ground, and hold an arrow to rise or sink. Works while building and during a test
const stick = { x: 0, y: 0, up: 0 }, pad = $('pad'), knob = $('knob');
const push = e => { const r = pad.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; knob.style.translate = `${x * R * 0.55}px ${y * R * 0.55}px`; }, letGo = () => { stick.x = stick.y = 0; knob.style.translate = ''; };
pad.addEventListener('pointerdown', e => { pad.setPointerCapture(e.pointerId); push(e); }); pad.addEventListener('pointermove', e => { if (pad.hasPointerCapture(e.pointerId)) push(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, letGo);
for (const [i, s] of [['rise1', 1], ['sink', -1]]) { const b = $(i); b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); stick.up = s; }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { stick.up = 0; }); b.addEventListener('contextmenu', e => e.preventDefault()); }
const held = new Set(); addEventListener('keydown', e => {
  if (!active || e.defaultPrevented) return; const k = e.key.toLowerCase(), build = screen === 'build'; if (screen === 'map') { if (k === 'escape') close(); else if ('wasd'.includes(k)) held.add(k); return; }
  if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) { e.preventDefault(); k === 'y' || e.shiftKey ? back(redo, undo) : back(undo, redo); return; } if ((e.ctrlKey || e.metaKey) && k === 'x' && clip) { e.preventDefault(); drop(true); return; } if (e.ctrlKey || e.metaKey || e.altKey) return; if (k === ' ') { if (!$('result').hidden) return; e.preventDefault(); if (!e.repeat) go(); return; }
  if ('wasd'.includes(k)) held.add(k); else if (k === 'escape') { if (!build) stop(); else if (chosen) { chosen = null; refresh(); } else if (clip) { clip = null; refresh(); } else { endDraft(false); guide = null; from = edge = null; view.sketch([]); view.showSheet(null); refresh(); } } else if (k === 'r') view.reset(view.seen); else if (k === 't') $('stress').click(); else if (!build) { if (+k >= 1 && !e.repeat) press(k); else if ('+=-_'.includes(k)) shift('+='.includes(k) ? 1 : -1); }
  else if (chosen && +k >= 1) edit({ key: +k });
  else if (+k >= 1 && +k <= shown.length) pick(shown[k - 1]); else if ({ m: 1, c: 1, l: 1, e: 1, j: have('split') }[k]) pick({ m: 'move', c: 'copy', l: 'look', e: 'erase', j: 'split' }[k]); else if (k === 'b') pick('road'); else if (k === 'p') pick('trace'); else if (k === 'enter' && tool === 'trace') { e.preventDefault(); fill(); } else if (k === 'q') turnSheet(); else if (k === 'g') $('grid').click(); else if (k === 'o') $('options').click(); else if (k === 'h') $('hint').click(); else if (k === 'k') $('cogs').click(); else if (k === 'n') $('free').click(); else if (clip && (k === 'delete' || k === 'backspace')) drop(false); else if (clip && (k === 'f' || k === 'v')) turned(k === 'f' ? 'x' : 'y');
});
addEventListener('keyup', e => held.delete(e.key.toLowerCase())); addEventListener('blur', () => { held.clear(); letGo(); stick.up = 0; });
root.addEventListener('pointerup', e => { const b = e.target.closest?.('button'); if (b && screen !== 'map') setTimeout(() => b.blur(), 0); });
addEventListener('resize', () => { if (!active) return; view.size(); if (screen !== 'map') fit(true); });

const KIND = m => MATERIALS[m].rope ? 'vine' : m === 'steel' || m === 'piston' ? 'steel' : 'timber'; let last = 0;
function frame(t) {
  if (!active) return; requestAnimationFrame(frame); const dt = Math.min(0.05, (t - last) / 1000); last = t; const p = dt * 620; if (held.size) view.pan((held.has('a') ? p : 0) - (held.has('d') ? p : 0), (held.has('w') ? p : 0) - (held.has('s') ? p : 0));
  if (stick.x || stick.y || stick.up) { const v = dt * (5 + view.goal.d * 0.4); view.fly(stick.x * v, -stick.y * v, stick.up * v * 0.7); }
  if (sim && !paused) {
    // A map that is too much for a phone plays a little slower instead of jerking. The result stays the same
    debt += dt * speed; const t0 = performance.now(); let n = Math.min(SUB * 8, Math.floor(debt / H)); debt = Math.min(debt - n * H, 0.03); while (n > 0) { const k = Math.min(SUB, n); sim.run(k); n -= k; if (performance.now() - t0 > Math.max(22, dt * 700)) break; }
    if (sim.state !== 'run') { ended += dt * Math.max(speed, 0.5); sim.since += dt * speed; if (sim.state === 'lost' && !sim.blown && ended > 0.35) { sim.blown = true; for (const q of sim.pieces.slice(0, 40)) view.puff(q.nodes[0], 3, 0xffc46b, 0.22); sim.explode(); sfx.boom(); } if (ended > (sim.state === 'won' ? 0.7 : 2.4) && !sim.told) { sim.told = true; finish(); } }
    for (const e of sim.events.splice(0).slice(0, 4)) if (e.type === 'snap') { sfx.snap(KIND(e.piece.m)); view.puff(e.piece.nodes[0], 7); } else if (e.type === 'gear') { sfx.gear(); view.takeGear(e.i); view.puff(e.at, 14, 0xffd34d, 0.22); } else if (e.type === 'hit') { sfx.bump(); view.puff(e.at, 12, 0xffa63d, 0.25); } else if (e.type === 'boing') sfx.boing(); else if (e.type === 'hiss') { sfx.gust(); view.puff(e.at, 10, 0xffffff, 0.3); } else if (e.type === 'zap') { sfx.boom(); view.bolt(e.at); } else if (e.type === 'shot') { sfx.shot(); view.puff(e.at, 8, 0xe8e4de, 0.3); } else if (e.type === 'stomp') { sfx.bump(); } else if (e.type === 'tick') sfx.place('wood'); else if (e.type === 'latch') sfx.place('iron'); else if (e.type === 'fling') sfx.fling();
    view.follow(sim); light(); sim.cars.forEach((c, i) => view.poseCar(view.cars[i], c.nodes, c.steer, c.speed * dt * speed)); view.drift(sim.offset); status();
  }
  view.draw(paused ? 0.0001 + dt : dt); if (screen === 'map') placePins(); else { placeMark(); placeRuler(); if (screen === 'build') { placeBadges(); for (const { p, el } of nums) { const s = view.screen(d.spot(p)); el.style.transform = `translate(${s.x + (p.a ? 0 : 12)}px,${s.y - (p.a ? 0 : 34)}px)`; el.hidden = !!draft || s.z > 1; } } }
}
function open(i) { active = true; host.hidden = false; pace(); i === undefined ? map() : play(i); last = performance.now(); requestAnimationFrame(frame); }
function close(to = api.leave) { active = false; sim = null; host.hidden = true; held.clear(); to(); }
pace(); document.fonts?.ready.then(() => { if (active && screen !== 'map') fit(); });
// More progress came in from the account while this was open
function arrived() { if (screen === 'map') map(); else if (screen === 'build' && !undo.length && !redo.length && store.designs[slot()] !== opened) play(WORLDS.indexOf(L), free); }
// The phone's Back button
function goBack() { if (!$('tools').hidden) flyout(false); else if (sim) stop(); else if (screen === 'build') $('back').click(); else close(); }
return { open, close, goBack, play, map, arrived, view, get active() { return active; }, get d() { return d; }, get sim() { return sim; }, get screen() { return screen; }, refresh };
}
