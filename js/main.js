// Game flow: menu, building, running, results.
import { Sim, MATERIALS, FRAME, TICK, beamLength, designCost, groundY, key, blockers, headroom, LIFT, sideOf, touches as meets, farEnd } from './physics.js';
import { AGES, LEVELS } from './levels.js';
import { View } from './scene.js';
import { WorldMap } from './map.js';
import { store, save, connect, inAccount, toCode, fromCode } from './save.js';
import { sfx, wake, setMuted } from './audio.js';

const $ = id => document.getElementById(id), GRID = 0.5;

let view;
try { view = new View($('view')); } catch (e) { $('fail').hidden = false; $('fail').textContent = 'This game needs WebGL, which this browser has switched off or does not support.'; throw e; }

const map = view.map = new WorldMap(view, LEVELS);
let screen = 'menu', level = LEVELS[0], beams = [], undo = [], redo = [], mat = 'deck', tool = 'build', hint = false, splits = [];
let from = null, end = null, drag = null, sim = null, paused = false, speed = 1, over = 0, tipTimer = 0;
const age = l => AGES.find(a => a.id === l.age), MAIN = LEVELS.filter(l => !l.side), ofAge = (a, side) => LEVELS.filter(l => l.age === a && !!l.side === !!side);
const ageDone = a => ofAge(a).every(l => store.done[l.id]), open = i => store.unlock || i === 0 || store.done[LEVELS[i].id] || (LEVELS[i].side ? ageDone(LEVELS[i].age) : store.done[LEVELS[i - 1].id]);      // side levels wait for the whole age

// ---------- screens ----------
function show(s) {
  screen = document.body.dataset.screen = s; document.body.dataset.age = level.age; $('result').hidden = true;
  view.marks.visible = s === 'build'; map.on = s === 'menu'; layout();
}
function layout() {
  const r = id => $(id).getBoundingClientRect(); if (screen === 'menu') return;
  view.inset = { left: 0, right: 0, top: screen === 'build' ? r('tip').bottom : r('top').bottom, bottom: innerHeight - r(screen === 'build' ? 'dock' : 'run').top };
}
// ---------- world map ----------
const upNext = () => { const n = LEVELS.findIndex((l, i) => !store.done[l.id] && open(i)); return n < 0 ? store.last : n; };
const LOCK = '<svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true"><path d="M3 7V5a4 4 0 0 1 8 0v2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="1" y="7" width="12" height="8" rx="2" fill="currentColor"/></svg>';
function menu(from) {
  const next = upNext(), at = typeof from === 'number' ? from : next; sim = null; from = null; level = LEVELS[at];
  show('menu'); map.open(store.done, store.designs, at); drawMap(next);
}
function drawMap(next = upNext()) {
  $('continue').textContent = Object.keys(store.done).length ? 'Continue: ' + LEVELS[next].name : 'Play'; $('continue').onclick = () => start(next); $('unlockAll').checked = store.unlock;
  $('pins').innerHTML = LEVELS.map((l, i) => `<button class="pin ${l.side ? 'side' : ''} ${i === next ? 'next' : ''} ${store.done[l.id] ? 'done' : ''}" data-i="${i}" data-age="${l.age}" ${open(i) ? '' : 'disabled'}>${l.fresh ? STAR : ''}<b>${open(i) ? ofAge(l.age, l.side).indexOf(l) + 1 : LOCK}</b><span>${l.name}${open(i) ? pips(l) : ''}</span></button>`).join('')
    + AGES.map(a => `<h2 class="sign" data-age="${a.id}">${a.name}<small>${a.blurb}</small></h2>`).join('')
    + AGES.map(a => `<h2 class="sign" data-age="${a.id}">${a.name}: side road<small>${ageDone(a.id) || store.unlock ? 'Four much harder bridges, in any order' : 'Opens once all 8 levels of this age are done'}</small></h2>`).join('')
    + AGES.map(a => `<button class="fork" data-age="${a.id}">${ageDone(a.id) || store.unlock ? '' : LOCK}Side road<small>${ofAge(a.id, 1).filter(l => store.done[l.id]).length} of 4</small></button>`).join('');
  forkEls = [...$('pins').querySelectorAll('.fork')]; for (const b of forkEls) b.onclick = () => { if (!moved) lane(b.dataset.age); };
  pinEls = [...$('pins').querySelectorAll('.pin')]; signEls = [...$('pins').querySelectorAll('.sign')];
  for (const b of pinEls) { b.onclick = () => { if (!moved) start(+b.dataset.i); }; b.onfocus = () => { if (b.matches(':focus-visible')) map.goTo(+b.dataset.i); }; }
  $('ages').innerHTML = AGES.map(a => { const own = ofAge(a.id); return `<button data-age="${a.id}">${a.name}<small>${own.filter(l => store.done[l.id]).length} of ${own.length}</small></button>`; }).join('');
  for (const b of $('ages').children) b.onclick = () => { if (!map.flight) map.goTo(LEVELS.findIndex(l => l.age === b.dataset.age)); };
}
const STAR = '<svg class="star" width="30" height="30" viewBox="0 0 24 24" role="img" aria-label="New version"><path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3l-5.3-5 7.2-.9z" fill="#ffd34d" stroke="#35231a" stroke-width="1.6" stroke-linejoin="round"/></svg>';
// Over to an age's side road, or back to where it leaves the main road
function lane(a) {
  if (map.flight) return; $('pins').classList.remove('fade'); void $('pins').offsetWidth; $('pins').classList.add('fade');
  if (a) { map.goTo(LEVELS.findIndex(l => l.age === a && l.side)); map.x = map.goal -= 9; } else { map.goTo(LEVELS.indexOf(ofAge(map.lane).at(-1))); }
}
$('road').onclick = () => lane(map.lane ? null : map.age);
let pinEls = [], forkEls = [], shownLane = 0, signEls = [], shownAge = '', moved = false;
const put = (el, p) => { const v = p ? `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)` : 'translate(-9999px,0)'; if (el && el.at !== v) { el.at = v; el.style.transform = v; } };
map.onPins = (pins, signs, forks) => {
  forks.forEach((p, i) => put(forkEls[i], p)); if (shownLane !== map.lane) { shownLane = map.lane; $('road').textContent = map.lane ? 'Main road' : 'Side road'; }
  pins.forEach((p, i) => put(pinEls[i], p)); signs.forEach((p, i) => put(signEls[i], p));
  if (map.age !== shownAge) { shownAge = map.age; document.body.dataset.age = shownAge; for (const b of $('ages').children) { const on = b.dataset.age === shownAge; b.setAttribute('aria-current', on); if (on) b.scrollIntoView({ block: 'nearest', inline: 'center' }); } }
};
{ // drag, wheel and arrow keys move along the road
  let last = null, total = 0; const el = $('pins');
  addEventListener('pointerdown', e => { if (screen !== 'menu' || e.target.closest('#menu, #ages, #foot, #backup')) return; if (map.skip()) return; last = e.clientX; total = 0; moved = false; });
  addEventListener('pointermove', e => { if (last === null || screen !== 'menu') return; const d = e.clientX - last; last = e.clientX; total += Math.abs(d); if (total > 6) moved = true; map.scroll(-d * 64 / innerWidth * Math.max(1, innerWidth / innerHeight / 1.7)); });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { last = null; });
  addEventListener('wheel', e => { if (screen === 'menu' && !e.target.closest('#ages')) map.scroll((Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode ? 1.6 : 0.055)); }, { passive: true });
  addEventListener('keydown', e => { if (screen !== 'menu' || !$('backup').hidden) return; const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); map.scroll(d * 14); } });
}
const pips = l => { const m = store.done[l.id]?.medals || []; return `<span class="pips" role="img" aria-label="${m.filter(Boolean).length} of 3 medals">${[0, 1, 2].map(i => `<i class="${m[i] ? 'on' : ''}"></i>`).join('')}</span>`; };

function start(i) {
  wake(); level = LEVELS[i]; store.last = i; sim = null; from = null; hint = false; undo = []; redo = []; tool = 'build'; mat = 'deck';
  beams = (store.designs[level.id] || []).filter(b => MATERIALS[b.m] && level.mats.includes(b.m));
  splits = store.splits[level.id] || (beams.length && level.latch && level.age === 'medieval' ? [level.latch] : []);      // older saves had the split built in
  document.querySelector('[data-tool=split]').hidden = !level.lift;
  view.setLevel(level); beams = beams.filter(b => !problem(b));      // a level may have changed since the design was saved
  $('title').innerHTML = `<span>${age(level).name}${level.side ? ', side road' : ''}: </span>${level.name}`;
  $('mats').innerHTML = level.mats.map((m, n) => `<button data-mat="${m}" title="${MATERIALS[m].note} (${n + 1})"><em style="background:#${(m === 'deck' ? { steam: 0x6b4a30, modern: 0x565b61, space: 0xc3cbe0 }[level.age] ?? MATERIALS.deck.color : MATERIALS[m].color).toString(16).padStart(6, '0')}"></em><strong>${m === 'deck' ? age(level).road : MATERIALS[m].name}</strong><small>${MATERIALS[m].note}. ${MATERIALS[m].cost} a metre</small></button>`).join('');
  for (const b of $('mats').children) b.onclick = () => { mat = b.dataset.mat; tool = 'build'; from = null; refresh(); };
  tip(level.tip); show('build'); view.frame('build', true); refresh(); save();
}
function tip(text, warn) {
  $('tip').textContent = text; $('tip').classList.toggle('warn', !!warn); clearTimeout(tipTimer);
  if (warn) { sfx.nope(); tipTimer = setTimeout(() => tip(level.tip), 2600); }
}

// ---------- design ----------
function nodes() {
  const m = new Map(level.anchors.map(([x, y]) => [key(x, y), { x, y, fixed: true }]));
  for (const b of beams) for (const [x, y] of [[b.x1, b.y1], [b.x2, b.y2]]) if (!m.has(key(x, y))) m.set(key(x, y), { x, y });
  return [...m.values()];
}
function refresh() {
  if (screen !== 'build') return;
  view.showDesign(beams, nodes(), hint && level.latch && !isSplit(...level.latch) ? [...splits, level.latch] : splits); view.setHint(hint ? level.solution : null);
  const c = designCost(beams); $('cost').textContent = `${c} / ${level.budget} ${age(level).money}`; $('bar').style.width = Math.min(100, c / level.budget * 100) + '%'; $('budget').classList.toggle('over', c > level.budget);
  for (const b of $('mats').children) b.setAttribute('aria-pressed', tool === 'build' && b.dataset.mat === mat);
  for (const b of document.querySelectorAll('[data-tool]')) b.setAttribute('aria-pressed', b.dataset.tool === tool);
  $('undo').disabled = !undo.length; $('redo').disabled = !redo.length; $('clear').disabled = !beams.length; $('hint').setAttribute('aria-pressed', hint);
  $('go').disabled = !beams.length; ghost(); drawBadges();
}
const isSplit = (x, y) => splits.some(s => s[0] === x && s[1] === y);
function keep() { store.designs[level.id] = beams; store.splits[level.id] = splits; save(level.id); refresh(); }
function change(next, cuts = splits) {
  undo.push([beams, splits]); if (undo.length > 200) undo.shift(); redo = []; beams = next;
  splits = cuts.filter(([x, y]) => beams.some(b => meets(b, [x, y]))); keep();
}
function swap(a, b) { if (!a.length) return; b.push([beams, splits]); [beams, splits] = a.pop(); from = null; keep(); }
function split(n) {
  if (!n) return tip('Tap a joint to split it. It lets go when the winches pull, and locks again after the ship. The numbers show which side each piece goes with.', true);
  if (!beams.some(b => meets(b, [n.x, n.y]))) return tip('Nothing is attached to that joint yet.', true);
  sfx.place('iron'); change(beams, isSplit(n.x, n.y) ? splits.filter(s => s[0] !== n.x || s[1] !== n.y) : [...splits, [n.x, n.y]]);
}
// The 1 or 2 on every piece at a split joint. With the Split tool, tap one to change it
let badges = [];
function drawBadges() {
  const box = $('sides'), html = []; badges = [];
  if (screen === 'build') splits.forEach((s, i) => {
    const bank = level.anchors.some(a => a[0] === s[0] && a[1] === s[1]);
    if (bank) { badges.push({ s, to: [s[0] + (s[0] > level.gap / 2 ? 1 : -1), s[1]] }); html.push('<i class="s1" title="The bank is always 1">1</i>'); }
    for (const b of beams) if (meets(b, s)) { const n = sideOf(level, beams, s, b), to = farEnd(b, s); badges.push({ s, to }); html.push(`<button class="s${n}" data-split="${i}" data-far="${key(...to)}" data-n="${n}" aria-label="${MATERIALS[b.m].name}: side ${n}, tap to change">${n}</button>`); }
  });
  box.innerHTML = html.join(''); box.classList.toggle('on', tool === 'split'); badges.forEach((b, i) => { b.el = box.children[i]; });
}
$('sides').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; sfx.place('iron');
  change(beams, splits.map((s, i) => i === +b.dataset.split ? [s[0], s[1], { ...s[2], [b.dataset.far]: b.dataset.n === '1' ? 2 : 1 }] : s));
};
function placeBadges() {
  const big = tool === 'split', r = big ? 40 : 28, gap = 2 * Math.asin((big ? 17 : 12) / r), byJoint = new Map();
  for (const b of badges) { const a = view.toScreen(b.s[0], b.s[1]), c = view.toScreen(...b.to); b.at = a; b.turn = Math.atan2(c[1] - a[1], c[0] - a[0]); byJoint.set(b.s, [...byJoint.get(b.s) || [], b]); }
  for (const set of byJoint.values()) {            // fan them out where pieces lie close together
    for (let k = 0; k < 12 && set.length > 1; k++) { set.sort((a, b) => a.turn - b.turn); set.forEach((a, i) => { const b = set[(i + 1) % set.length], d = b.turn - a.turn + (i === set.length - 1 ? 2 * Math.PI : 0); if (d < gap) { a.turn -= (gap - d) / 2; b.turn += (gap - d) / 2; } }); }
    for (const b of set) b.el.style.transform = `translate(${(b.at[0] + Math.cos(b.turn) * r).toFixed(1)}px,${(b.at[1] + Math.sin(b.turn) * r).toFixed(1)}px)`;
  }
}

const snap = v => Math.round(v / GRID) * GRID + 0, dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const nearest = (p, r = 0.45) => nodes().map(n => [dist(n, p), n]).filter(d => d[0] < r).sort((a, b) => a[0] - b[0])[0]?.[1];
function beamAt(p) {
  let best = 0.35, hit = null;
  for (const b of beams) { const dx = b.x2 - b.x1, dy = b.y2 - b.y1, t = Math.max(0.12, Math.min(0.88, ((p.x - b.x1) * dx + (p.y - b.y1) * dy) / (dx * dx + dy * dy))), d = Math.hypot(p.x - b.x1 - dx * t, p.y - b.y1 - dy * t); if (d < best) { best = d; hit = b; } }
  return hit;
}
// Closest grid point to p that a piece starting at a can reach
function reach(a, p, max) {
  const n = nearest(p); if (n && dist(a, n) <= max + 1e-6 && dist(a, n) > 0) return n;
  const s = { x: snap(p.x), y: snap(p.y) }; if (dist(a, s) <= max + 1e-6) return s;
  const d = dist(a, p), q = { x: a.x + (p.x - a.x) / d * max, y: a.y + (p.y - a.y) / d * max }; let best = null, bd = 9;
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const c = { x: snap(q.x) + i * GRID, y: snap(q.y) + j * GRID }; if (dist(a, c) <= max + 1e-6 && dist(c, q) < bd) { bd = dist(c, q); best = c; } }
  return best;
}
function problem(b, others = beams) {
  const L = beamLength(b); if (L < 0.4) return ' ';
  if (L > MATERIALS[b.m].max + 1e-6) return `${MATERIALS[b.m].name} only reaches ${MATERIALS[b.m].max} m.`;
  const same = o => (o.x1 === b.x1 && o.y1 === b.y1 && o.x2 === b.x2 && o.y2 === b.y2) || (o.x1 === b.x2 && o.y1 === b.y2 && o.x2 === b.x1 && o.y2 === b.y1);
  if (others.some(o => o !== b && same(o))) return 'There is already a piece there.';
  const P = view.solid, inA = (x, y) => level.anchors.some(a => a[0] === x && a[1] === y);
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, x = b.x1 + (b.x2 - b.x1) * t, y = b.y1 + (b.y2 - b.y1) * t;
    if (y < groundY(P, x) - 0.12 && !((i === 0 || i === 24) && inA(x, y)) && Math.min(...level.anchors.map(a => Math.hypot(a[0] - x, a[1] - y))) > 0.3) return 'That runs into the ground.';
    if ((level.noBuild || []).some(z => x > z[0] + 0.02 && x < z[2] - 0.02 && y > z[1] + 0.02 && y < z[3] - 0.02)) return 'Keep the red zone clear for the ship.';
  }
  return '';
}
const mk = (m, a, b) => ({ m, x1: a.x, y1: a.y, x2: b.x, y2: b.y });
function place() {
  const b = mk(mat, from, end), why = problem(b);
  if (why) { if (why !== ' ') tip(why, true); return false; }
  const before = blockers(level, beams).length; sfx.place(mat); change([...beams, b]);
  if (view.blocked.length > before) tip(`That crossbar is in the way. Keep it above the dashed line, about ${headroom(level)} m over the road.`, true);
  return true;
}
function erase(b) { if (b) { sfx.erase(); change(beams.filter(o => o !== b)); } }
function ghost() {
  const on = screen === 'build' && tool === 'build' && from; view.ring.visible = !!on;
  if (on) { view.ring.position.x = from.x; view.ring.position.y = from.y; view.ring.scale.setScalar(MATERIALS[mat].max); }
  if (on && end) { const b = mk(mat, from, end); view.setGhost(b, !problem(b)); } else view.setGhost(null);
}

// ---------- pointer ----------
const cv = $('view'), touches = new Map(); let pinch = null;
const world = e => { const p = view.pick(e.clientX, e.clientY); return p && { x: p[0], y: p[1] }; };
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); });      // no browser auto-scroll
cv.addEventListener('pointerdown', e => {
  wake(); try { cv.setPointerCapture(e.pointerId); } catch { /* already released */ } touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (touches.size === 2) { drag = null; from = null; ghost(); const [a, b] = [...touches.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; return; }
  const p = world(e), base = { sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY };
  // The camera: with a mouse, middle-drag slides and turns it together, and no other button moves it; a finger on empty space on a touch screen (two fingers to pan)
  const cam = e.pointerType === 'touch' ? 'orbit' : e.button === 1 ? 'roam' : undefined;
  if (screen !== 'build' || e.button > 0) { drag = { ...base, cam, right: e.button === 2 }; return; }
  if (!p) return;
  if (tool === 'erase') { drag = { ...base, wipe: true }; erase(beamAt(p)); return; }
  if (tool === 'split') { drag = { ...base, cam, split: nearest(p, 0.7) || null }; return; }
  if (tool === 'move') { const n = nearest(p, 0.7); drag = n && !n.fixed ? { ...base, node: { x: n.x, y: n.y }, orig: beams, cuts: splits } : { ...base, cam }; return; }
  if (from) { end = reach(from, p, MATERIALS[mat].max); drag = { ...base, second: true }; ghost(); return; }
  const n = nearest(p, 0.7);
  if (n) { from = { x: n.x, y: n.y }; end = null; drag = { ...base, first: true }; ghost(); } else drag = { ...base, cam, empty: true };
});
cv.addEventListener('pointermove', e => {
  if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch && touches.size === 2) { const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; view.zoomBy(pinch.d / d); view.pan(x - pinch.x, y - pinch.y); pinch = { d, x, y }; return; }
  if (drag?.cam) { view[drag.cam](e.clientX - drag.x, e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; return; }
  if (screen !== 'build') return;
  const p = world(e); if (!p) return;
  if (drag?.wipe) return erase(beamAt(p));
  if (drag?.node) {
    const q = { x: snap(p.x), y: snap(p.y) }, n = drag.node; if (q.x === n.x && q.y === n.y || nodes().some(o => o.x === q.x && o.y === q.y)) return;
    const moved = [], next = beams.map(b => { const a = b.x1 === n.x && b.y1 === n.y, c = b.x2 === n.x && b.y2 === n.y; if (!a && !c) return b; const o = { ...b, ...(a ? { x1: q.x, y1: q.y } : { x2: q.x, y2: q.y }) }; moved.push(o); return o; });
    const why = moved.map(b => problem(b, next)).find(Boolean); drag.why = why; if (why) return; beams = next; splits = splits.map(s => { const at = s[0] === n.x && s[1] === n.y ? q : { x: s[0], y: s[1] }, from = key(n.x, n.y); return [at.x, at.y, Object.fromEntries(Object.entries(s[2] || {}).map(([k, v]) => [k === from ? key(q.x, q.y) : k, v]))]; }); drag.node = q; refresh(); return;
  }
  const n = nearest(p, 0.7); view.cursor.visible = e.pointerType === 'mouse' && tool !== 'erase' && !!(from ? end : n);
  if (from) { end = reach(from, p, MATERIALS[mat].max); if (end) view.cursor.position.set(end.x, end.y, view.cursor.position.z); ghost(); } else if (n) view.cursor.position.set(n.x, n.y, view.cursor.position.z);
  cv.style.cursor = tool === 'erase' ? 'crosshair' : n ? 'pointer' : '';
});
function lift(e) {
  touches.delete(e.pointerId); if (pinch) { if (!touches.size) pinch = null; drag = null; return; }
  const d = drag; drag = null; if (!d) return; const still = Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 7;
  if (e.type === 'pointercancel') { if (d.orig) { beams = d.orig; splits = d.cuts; refresh(); } return; }
  if (screen !== 'build') return;
  if (d.right && still) { if (from) from = null; else { const p = world(e); if (p) erase(beamAt(p)); } ghost(); return; }
  if (d.orig) { if (beams !== d.orig) { const next = beams, cuts = splits; beams = d.orig; splits = d.cuts; change(next, cuts); sfx.place('timber'); } if (d.why?.trim()) tip(d.why, true); return; }
  if (d.split !== undefined) { if (still) split(d.split); return; }
  if (d.empty && still) return tip('Start from a joint: the red anchors, or the end of a piece.', true);
  if (d.first && still || !from || !end || d.cam || d.wipe) return;      // first click only picks the joint
  const back = end.x === from.x && end.y === from.y, ok = !back && place();
  // With a mouse, carry on from the new joint. A finger lifts, so start afresh.
  from = ok && e.pointerType === 'mouse' ? { x: end.x, y: end.y } : ok || back ? null : d.second ? from : null; end = null; ghost();
}
cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
cv.addEventListener('wheel', e => { e.preventDefault(); view.zoomBy(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.002)); }, { passive: false });

// ---------- running ----------
function run() {
  if (!beams.length) return; from = null; ghost(); sim = new Sim(level, beams, splits); over = 0; paused = false; acc = 0; $('pause').textContent = 'Pause'; sfx.go(); show('run'); view.frame('run');
}
function stop() { sim = null; view.clearFx(); show('build'); view.frame('build'); refresh(); }
function finish() {
  const cost = designCost(beams), within = cost <= level.budget, won = sim.state === 'won', wasDone = ageDone(level.age), i = LEVELS.indexOf(level), money = age(level).money;
  const m = [won && within, won && within && !sim.broken, won && cost <= level.thrifty];
  if (m[0]) { const old = store.done[level.id]; store.done[level.id] = { cost: Math.min(cost, old?.cost ?? 1e9), medals: m.map((v, k) => v || !!old?.medals[k]) }; save(); }
  $('rTitle').textContent = !won ? (/crossbar/.test(sim.reason) ? 'Not enough room' : 'Down it goes') : within ? 'They made it!' : 'Over budget';
  $('rText').textContent = !won ? sim.reason + '.' + (level.lift && !splits.length ? ' Nothing can open yet: use Split on the joint where the road should part.' : '') + (/crossbar/.test(sim.reason) ? ` It needs about ${headroom(level)} m above the road.` : '') : within ? `It cost ${cost} ${money}, and the most loaded piece reached ${Math.round(sim.peak * 100)}% of its limit.` : `The bridge holds, but it costs ${cost} ${money} and you have ${level.budget}. Trim ${cost - level.budget} to pass.`;
  $('medals').innerHTML = [['Everyone crossed within budget', m[0]], ['Nothing broke', m[1]], [`Spent ${level.thrifty} ${money} or less`, m[2]]].map(([t, on]) => `<li class="${on ? 'on' : ''}">${t}</li>`).join('');
  const last = i === MAIN.length - 1 || level.side && LEVELS[i + 1]?.age !== level.age; if (m[0] && !wasDone && !level.side && ageDone(level.age)) $('rText').textContent += ` You finished the whole age, so its side road is open: four much harder bridges.`; $('rNext').textContent = !m[0] ? 'Try again' : last ? 'Back to the map' : LEVELS[i + 1].age !== level.age ? 'On to the ' + AGES.find(a => a.id === LEVELS[i + 1].age).name : 'Next level';
  $('rNext').onclick = !m[0] ? stop : last ? () => menu(i) : LEVELS[i + 1].age === 'space' && level.age !== 'space' ? () => { menu(i); map.fly(() => start(i + 1)); } : () => start(i + 1); $('rEdit').hidden = !m[0];
  $('result').hidden = false; $('rNext').focus({ preventScroll: true }); if (m[0]) sfx.win();
}

// One line on what the age is doing right now
function status() {
  const t = sim.t, L = level; let s = '';
  if (L.lift) s = t < LIFT.up ? '' : t < LIFT.open ? 'Winches pulling' : t < LIFT.down ? 'Ship passing' : t < LIFT.shut ? 'Closing' : sim.locked && t < LIFT.go ? 'Locked' : '';
  if (L.quake) s = sim.shake > 0.1 ? 'Earthquake!' : t < L.quake.from ? 'Quake coming' : '';
  if (L.flip) s = sim.gy > 0.3 ? 'Gravity: down' : sim.gy < -0.3 ? 'Gravity: up' : 'Gravity: none';
  if (L.boulders && sim.balls.length) s = (s && s + '. ') + (L.age === 'space' ? 'Meteor!' : 'Incoming!');
  if ($('status').textContent !== s) $('status').textContent = s;
}

let acc = 0, before = performance.now();
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(0.05, (now - before) / 1000); before = now;
  if (sim && !paused) {
    acc += dt * speed; const n = Math.min(100, Math.floor(acc / TICK)); sim.advance(n); acc = Math.min(acc - n * TICK, TICK);
    for (const e of sim.events.splice(0)) { if (e.type !== 'fling' && e.type !== 'latch') view.burst(e); if (screen === 'run') e.type === 'break' ? sfx.snap(e.m) : e.type === 'fling' ? sfx.fling() : e.type === 'latch' ? sfx.place('iron') : e.type === 'bump' ? sfx.bump() : sfx.splash(e.big); }
    view.showSim(sim, screen === 'run' && store.stress); if (screen === 'run') status();
    if (sim.state !== 'run') { over += dt * Math.max(speed, 0.5); if (screen === 'run' && over > (sim.state === 'won' ? 0.7 : 1.8) && $('result').hidden && !sim.told) { sim.told = true; finish(); } }
  }
  view.pace = !sim ? 1 : paused ? 0 : speed; view.render(dt); if (screen === 'build') placeBadges();
}

// ---------- buttons and keys ----------
$('back').onclick = () => menu(LEVELS.indexOf(level)); $('go').onclick = run; $('stop').onclick = stop; $('rEdit').onclick = stop;
$('undo').onclick = () => swap(undo, redo); $('redo').onclick = () => swap(redo, undo);
$('clear').onclick = () => { from = null; sfx.erase(); change([]); };
$('hint').onclick = () => { hint = !hint; refresh(); };
for (const b of document.querySelectorAll('[data-tool]')) b.onclick = () => { tool = b.dataset.tool; from = null; refresh(); };
$('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? 'Resume' : 'Pause'; };
for (const b of $('speed').children) b.onclick = () => { speed = +b.dataset.x; for (const o of $('speed').children) o.setAttribute('aria-pressed', o === b); if (paused) $('pause').click(); };
const marks = () => { $('stress').setAttribute('aria-pressed', store.stress); $('sound').setAttribute('aria-pressed', !store.mute); $('sound').textContent = store.mute ? 'Sound off' : 'Sound on'; setMuted(store.mute); };
$('stress').onclick = () => { store.stress = !store.stress; marks(); save(); }; $('sound').onclick = () => { store.mute = !store.mute; marks(); save(); wake(); };
$('unlockAll').onchange = e => { store.unlock = e.target.checked; save(); drawMap(); };
addEventListener('keydown', e => {
  if (screen === 'menu' || e.altKey) return; const k = e.key.toLowerCase(), build = screen === 'build';
  if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) { e.preventDefault(); if (build) $(k === 'y' || e.shiftKey ? 'redo' : 'undo').click(); return; }
  if (e.ctrlKey || e.metaKey) return;
  if (k === ' ') { if (!$('result').hidden) return; e.preventDefault(); build ? run() : stop(); }
  else if (k === 'escape') { if (build) { from = null; ghost(); } else stop(); }
  else if (k === 's' && !build) $('stress').click();
  else if (!build && +k >= 1 && +k <= 3) $('speed').children[k - 1].click();
  else if (build && +k >= 1 && +k <= level.mats.length) $('mats').children[k - 1].click();
  else if (build && { e: 1, m: 1, b: 1, s: level.lift, j: level.lift }[k]) document.querySelector(`[data-tool=${{ e: 'erase', m: 'move', b: 'build', s: 'split', j: 'split' }[k]}]`).click();
  else if (k === 'r') view.frame(screen);      // back to the starting view
  else if (build && k === 'h') $('hint').click();
});
addEventListener('keyup', e => { if (e.key === ' ' && document.activeElement?.tagName === 'BUTTON' && $('result').hidden && screen !== 'menu') e.preventDefault(); });
addEventListener('resize', layout); document.fonts?.ready.then(layout);

// ---------- backup ----------
$('keep').onclick = async () => {
  const n = Object.keys(store.done).length; $('bWhere').textContent = `${n} ${n === 1 ? 'level' : 'levels'} finished. ` + (inAccount() ? 'Saved in this browser and in your Claude account.' : 'Saved only in this browser. Some browsers clear that when you close them, so copy the code below to be safe.');
  $('bSay').textContent = ''; $('bIn').value = ''; $('backup').hidden = false; $('bCode').value = await toCode(); $('bClose').focus();
};
$('bClose').onclick = () => { $('backup').hidden = true; $('keep').focus(); };
$('bCopy').onclick = async () => { try { await navigator.clipboard.writeText($('bCode').value); $('bSay').textContent = 'Copied. Keep it somewhere safe.'; } catch { $('bCode').select(); $('bSay').textContent = 'Press Ctrl+C, or hold the code and choose Copy.'; } };
$('bLoad').onclick = async () => { const good = await fromCode($('bIn').value); $('bSay').textContent = good ? `Loaded. ${Object.keys(store.done).length} levels finished.` : 'That is not a complete code. Copy all of it and try again.'; if (good) { menu(); $('bCode').value = await toCode(); } };
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('backup').hidden) $('bClose').click(); });

marks(); menu(); requestAnimationFrame(loop);
connect(() => { if (screen === 'menu' && !map.flight) menu(); });
window.game = { view, map, menu, store, start, state: () => ({ screen, level: level.id, beams, sim: sim && { state: sim.state, t: sim.t, broken: sim.broken, reason: sim.reason } }) };
