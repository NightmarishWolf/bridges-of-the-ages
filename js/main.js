// Game flow: menu, building, running, results.
import { Sim, PINS, MATERIALS, isRoad, longest, outdated, FRAME, TICK, beamLength, designCost, part, overlaps, groundY, key, blockers, headroom, LIFT, sideOf, touches as meets, farEnd, whole, crossbars, isBare, POWER, SKY } from './physics.js';
import * as ALL from './levels.js';
import { View, SLOTS } from './scene.js';
import { SIDE } from './models.js';
import { WorldMap, spans } from './map.js';
import { FINE, APART, snap, dist, closest, reach, dock } from './grid.js';
import { store, save, connect, where, here as keptHere, ready, isReady, setAside, toCode, fromCode } from './save.js';
import { sfx, wake, setMuted, setEffects } from './audio.js';
import { music, muteMusic, setMusic, playing } from './music.js';

const $ = id => document.getElementById(id);
// Which edition this is. The app on Google Play says 'ages': the ten ages and an end screen, without the Void and Worlds. Everywhere else has everything
const ONLY_AGES = (() => { try { return window.BridgesApp?.edition?.() === 'ages'; } catch { return false; } })(), here = l => !ONLY_AGES || (l.age || l.id) !== 'void';
const AGES = ALL.AGES.filter(here), LEVELS = ALL.LEVELS.filter(here);

let view;
try { view = new View($('view')); } catch (e) { $('fail').hidden = false; $('fail').textContent = 'This game needs WebGL, which this browser has switched off or does not support.'; throw e; }

const map = view.map = new WorldMap(view, LEVELS);
let screen = 'title', level = LEVELS[0], base = level, pins = [], beams = [], undo = [], redo = [], mat = 'deck', tool = 'build', hint = false, splits = [], bare = [], side = 0;
let from = null, end = null, drag = null, sim = null, paused = false, speed = 1, over = 0, tipTimer = 0;
const age = l => AGES.find(a => a.id === l.age), MAIN = LEVELS.filter(l => !l.side), ofAge = (a, side) => LEVELS.filter(l => l.age === a && !!l.side === !!side);
const past = l => [l.id].concat(l.was || []).some(k => store.done[k]);       // a level that replaced another counts what was done on the old one, so nothing locks again
const ageDone = a => ofAge(a).every(past), open = i => store.unlock || i === 0 || past(LEVELS[i]) || (LEVELS[i].side ? ageDone(LEVELS[i].age) : past(LEVELS[i - 1]) || !!LEVELS[i].after && !!(store.done[LEVELS[i].after] || store.done[LEVELS[i].after.slice(0, -1)]));      // side levels wait for the whole age

// ---------- screens ----------
// Bridges: Worlds, the 3D part behind the portal at the end of the Far Future. It is only loaded when it is opened
let worlds = null, entering = false, opened = null; const LAST = LEVELS.find(l => l.id === 'f8'), WORLDS_OPEN = true, portal = () => !ONLY_AGES && (WORLDS_OPEN || store.unlock || past(LAST));      // WORLDS_OPEN: Worlds is open to everyone for now. false: only after the Far Future
async function enterWorlds() {
  if (entering || !portal()) return; entering = true; if (!isReady()) { loading(); await ready; } wake(); sfx.warp();
  try { const m = worlds ? null : await import('../worlds/main.js'); worlds ||= m.createWorlds({ store, save, setAside, sfx, wake, mixer: () => mixer($('mixer').hidden), music, leave: () => menu(LEVELS.indexOf(LAST)), title }); sim = null; screen = document.body.dataset.screen = 'worlds'; map.on = false; worlds.open(); } catch (e) { console.error(e); menu(LEVELS.indexOf(LAST)); }
  entering = false;
}
function show(s) {
  screen = document.body.dataset.screen = s; if (s === 'menu' || s === 'title') held.clear(); if (s === 'menu') $('menu').append($('unsaved')); if (s === 'title') $('choices').append($('unsaved')); document.body.dataset.age = level.age; $('result').hidden = true; mixer(false); flyout(false);
  showBroke(null); view.marks.visible = s === 'build'; map.on = s === 'menu'; music(s === 'menu' || s === 'title' ? 'map' : level.age); layout();
}
function layout() {
  const r = id => $(id).getBoundingClientRect(); if (screen === 'menu') return;
  if (screen === 'title') { const low = innerHeight <= 560; view.inset = { left: low ? r('home').right : 0, right: 0, top: low ? 0 : r(ended() ? 'theEnd' : 'logo').bottom, bottom: low ? 0 : innerHeight - r(ended() ? 'after' : 'choices').top }; return; }
  document.body.style.setProperty('--dock', innerHeight - r(screen === 'build' ? 'dock' : 'run').top + 'px');
  // A narrow screen keeps the bridge below the message at the left. A wide one keeps it beside, if it would reach under it
  const build = screen === 'build', high = innerHeight > 560, wide = innerWidth > 900, top = build && high && !wide ? Math.max(r('tip').bottom, r('top').bottom) : r('top').bottom, bottom = innerHeight - r(build ? 'dock' : 'run').top;
  const aside = build && wide && high && view.box ? r('tip').right : 0, B = view.box; view.inset = { left: aside && B.w / B.h * (innerHeight - top - bottom) > innerWidth - 2 * aside ? aside : 0, right: 0, top, bottom };
}
// ---------- title screen ----------
// Traffic crosses a real bridge behind the title, one age after another: your own bridge where you have beaten a level of that age, otherwise a worked example
const SHOW = ['s6', 'b6', 'i6', 'm3n', 'h2', 't3n', 'e3', 'o7', 'p4n', 'f6'].map(id => LEVELS.find(l => l.id === id)), CUT = 450;      // the time the screen takes to go dark, as in the style sheet
let act = 0, cutting = 0;
// ending: the end screen of the edition that stops after the Far Future. The same scenes, from the first age to the last, under other words
const ended = () => document.body.hasAttribute('data-end');
function title(ending) {
  document.body.toggleAttribute('data-end', ending === true);
  const next = upNext(); clearTimeout(cutting); sim = null; level = LEVELS[next]; show('title'); homeText(); warn();
  act = Math.max(0, SHOW.findIndex(l => l.age === (built()[0] || LEVELS[next]).age)); if (ended()) { act = 0; endText(); } scene();      // the Void has no scene: its maps are too big to run back here
}
// Your bridges over finished levels, the newest first
const built = a => LEVELS.filter(l => (!a || l.age === a) && l.gap <= 48 && store.done[l.id] && store.designs[l.id]?.length && spans(l, whole(l, store.designs[l.id] || [])) && !outdated(l, store.designs[l.id] || [], store.when[l.id])).sort((a, b) => (store.when[b.id] || 0) - (store.when[a.id] || 0));
function endText() {
  const main = MAIN.filter(past).length, side = LEVELS.filter(l => l.side), beaten = side.filter(past).length, medals = LEVELS.reduce((n, l) => n + (store.done[l.id]?.medals || []).filter(Boolean).length, 0);
  $('endStats').innerHTML = [[main, MAIN.length, 'bridges'], [beaten, side.length, 'side bridges'], [medals, LEVELS.length * 3, 'medals'], [brooms(), LEVELS.length, 'hidden brooms']].map(([n, all, what]) => `<li><b>${n}</b> of ${all} ${what}</li>`).join('');
  $('endMore').textContent = beaten < side.length ? 'Each age still has a side road with four much harder bridges.' : brooms() < LEVELS.length ? 'You beat every level. There are still brooms to find.' : 'You did it all. There is nothing left to build, until you build it cheaper.';
  $('endHome').onclick = () => title(); $('endMap').onclick = () => menu(LEVELS.indexOf(LAST));
}
function homeText() { const next = upNext(); $('homePlay').textContent = finished() ? 'Continue: ' + LEVELS[next].name : 'Play'; $('homePlay').onclick = () => start(next);
  const b = $('homeWorlds'), on = portal(); b.disabled = !on; b.innerHTML = on ? 'Worlds' : `<span>${LOCK}Worlds</span><small>Beat the Far Future to unlock</small>`; b.setAttribute('aria-label', on ? 'Bridges: Worlds' : 'Bridges: Worlds, locked. Beat the Far Future to unlock'); b.onclick = enterWorlds; b.hidden = ONLY_AGES; layout(); }
function scene(safe) {
  const sample = SHOW[act], own = !safe && built(sample.age)[0];
  level = base = own || sample; view.setLevel(level); view.marks.visible = false; view.frame('title', true); document.body.dataset.age = level.age;
  if (own) try { sim = new Sim(level, store.designs[own.id], store.splits[own.id] || [], store.bare[own.id] || []); } catch { return scene(true); }      // a save from long ago must never keep the game from starting
  else sim = new Sim(level, level.solution, level.latch ? [level.latch] : []);
  over = acc = 0; paused = false;
  $('scene').textContent = `${own ? 'Your bridge: ' : ''}${level.name}, ${age(level).name}`; $('veil').classList.remove('on'); layout();
}
function nextScene() {
  if ($('veil').classList.contains('on')) return; $('veil').classList.add('on'); clearTimeout(cutting);
  cutting = setTimeout(() => { if (screen === 'title') { act = (act + 1) % SHOW.length; scene(); } }, CUT);
}
// ---------- world map ----------
const upNext = () => { const n = LEVELS.findIndex((l, i) => !store.done[l.id] && open(i)); return n < 0 ? Math.min(store.last, LEVELS.length - 1) : n; };
const LOCK = '<svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true"><path d="M3 7V5a4 4 0 0 1 8 0v2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="1" y="7" width="12" height="8" rx="2" fill="currentColor"/></svg>';
function menu(from) {
  const next = upNext(), at = typeof from === 'number' ? from : next; sim = null; from = null; level = LEVELS[at];
  show('menu'); map.open(store.done, store.designs, at); drawMap(next); warn();
}
function drawMap(next = upNext()) {
  $('continue').textContent = Object.keys(store.done).length ? 'Continue: ' + LEVELS[next].name : 'Play'; $('continue').onclick = () => start(next); $('unlockAll').checked = store.unlock;
  $('pins').innerHTML = LEVELS.map((l, i) => `<button class="pin ${l.side ? 'side' : ''} ${i === next ? 'next' : ''} ${store.done[l.id] ? 'done' : ''}" data-i="${i}" data-age="${l.age}" ${open(i) ? '' : 'disabled'}>${l.fresh ? STAR : ''}<b>${open(i) ? ofAge(l.age, l.side).indexOf(l) + 1 : LOCK}</b><span>${l.name}${open(i) ? pips(l) : ''}</span></button>`).join('')
    + AGES.map(a => `<h2 class="sign" data-age="${a.id}">${a.name}<small>${a.blurb}</small></h2>`).join('')
    + AGES.filter(a => ofAge(a.id, 1).length).map(a => `<div class="fork" data-age="${a.id}">${ageDone(a.id) || store.unlock ? '' : LOCK}Side road<small>${ofAge(a.id, 1).filter(l => store.done[l.id]).length} of 4</small></div>`).join('');
  forkEls = [...$('pins').querySelectorAll('.fork')];
  pinEls = [...$('pins').querySelectorAll('.pin')]; signEls = [...$('pins').querySelectorAll('.sign')];
  for (const b of pinEls) { b.onclick = () => { if (!moved) start(+b.dataset.i); }; b.onfocus = () => { if (b.matches(':focus-visible')) map.goTo(+b.dataset.i); }; }
  $('ages').innerHTML = AGES.map(a => { const own = ofAge(a.id); return `<button data-age="${a.id}">${a.name}<small>${own.filter(l => store.done[l.id]).length} of ${own.length}</small></button>`; }).join('');
  if (ONLY_AGES) { $('portal').hidden = !past(LAST); $('portal').innerHTML = 'The end<small>See it again</small>'; $('portal').onclick = () => title(true); map.noPortal = true; }
  else $('portal').disabled = !portal(), $('portal').innerHTML = (portal() ? '' : LOCK) + 'Bridges: Worlds<small>' + (portal() ? 'Step through the portal' : 'Finish the Far Future') + '</small>', $('portal').onclick = enterWorlds; map.portalOpen = portal();
  for (const b of $('ages').querySelectorAll('[data-age]')) b.onclick = () => { if (!map.flight) map.goTo(LEVELS.findIndex(l => l.age === b.dataset.age)); };
}
const STAR = '<svg class="star" width="30" height="30" viewBox="0 0 24 24" role="img" aria-label="New version"><path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3l-5.3-5 7.2-.9z" fill="#ffd34d" stroke="#35231a" stroke-width="1.6" stroke-linejoin="round"/></svg>';
let pinEls = [], forkEls = [], signEls = [], shownAge = '', moved = false;
const put = (el, p) => { const v = p ? `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)` : 'translate(-9999px,0)'; if (el && el.at !== v) { el.at = v; el.style.transform = v; } };
map.onPins = (pins, signs, forks, gate) => {
  put($('portal'), gate);
  forks.forEach((p, i) => put(forkEls[i], p));
  pins.forEach((p, i) => put(pinEls[i], p)); signs.forEach((p, i) => put(signEls[i], p));
  if (map.age !== shownAge) { shownAge = map.age; document.body.dataset.age = shownAge; for (const b of $('ages').querySelectorAll('[data-age]')) { const on = b.dataset.age === shownAge; b.setAttribute('aria-current', on); if (on) b.scrollIntoView({ block: 'nearest', inline: 'center' }); } }
};
{ // the left button or a finger, the wheel, the arrow keys, and holding A or D move along the road
  let last = null, total = 0; const el = $('pins');
  addEventListener('pointerdown', e => { if (screen !== 'menu' || e.target.closest('#menu, #ages, #foot, #backup, #mixer')) return; if (map.skip() || e.button) return; last = e.clientX; total = 0; moved = false; });
  addEventListener('pointermove', e => { if (!(e.buttons & 1)) last = null; /* let go where the page could not see it */ if (last === null || screen !== 'menu') return; const d = e.clientX - last; last = e.clientX; total += Math.abs(d); if (total > 6) moved = true; map.scroll(-d * 64 / innerWidth * Math.max(1, innerWidth / innerHeight / 1.7)); });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { last = null; });
  addEventListener('wheel', e => { if (screen === 'menu' && !e.target.closest('#ages')) map.scroll((Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode ? 1.6 : 0.055)); }, { passive: true });
  addEventListener('keydown', e => { if (screen !== 'menu' || !$('backup').hidden || !$('mixer').hidden) return; const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); map.scroll(d * 14); } const k = e.key.toLowerCase(); if ('ad'.includes(k) && !e.ctrlKey && !e.metaKey && !e.altKey) held.add(k); });
}
const pips = l => { const m = store.done[l.id]?.medals || []; return `<span class="pips" role="img" aria-label="${m.filter(Boolean).length} of 3 medals">${[0, 1, 2].map(i => `<i class="${m[i] ? 'on' : ''}"></i>`).join('')}</span>`; };

const loading = () => { for (const id of ['continue', 'homePlay']) $(id).textContent = 'Loading your progress…'; };
function start(i) {
  if (!isReady()) { const s = screen; loading(); ready.then(() => { if (screen === s) start(i); }); return; }      // a bridge begun before the account answers could take the place of the one saved there
  wake(); broke = null; level = base = LEVELS[i]; store.last = i; sim = null; from = null; hint = false; undo = []; redo = []; tool = 'build'; mat = 'deck'; side = 0;
  const old = outdated(level, store.designs[level.id] || [], store.when[level.id]);      // from before the river changed: start afresh
  beams = (old ? [] : store.designs[level.id] || []).filter(b => MATERIALS[b.m] && level.mats.includes(b.m));
  splits = !old && store.splits[level.id] || (beams.length && level.latch && level.age === 'medieval' ? [level.latch] : []);      // older saves had the split built in
  bare = !old && store.bare[level.id] || [];
  document.querySelector('[data-tool=split]').hidden = !level.lift; const fast = $('speed').lastElementChild; fast.hidden = level.gap <= 200; if (fast.hidden && speed === 3) $('speed').children[1].click();
  $('pin').hidden = level.age !== 'void'; view.setLevel(level); pinned(!old && level.age === 'void' && store.pins[level.id] || []); const fit = beams.filter(b => !problem(b));      // a level may have changed since the design was saved
  if (fit.length < beams.length && (store.when[level.id] || 0) < level.changed) { beams = []; bare = []; pinned([]); } else beams = fit;
  if (beams.length < (store.designs[level.id] || []).length) setAside(level.id); opened = store.designs[level.id];
  $('title').innerHTML = `<span>${age(level).name}${level.side ? ', side road' : ''}: </span>${level.name}`;
  $('mats').innerHTML = level.mats.map((m, n) => `<button data-mat="${m}"${MATERIALS[m].name.length > 12 ? ' class="long"' : ''} title="${MATERIALS[m].note} (${n + 1})"><em style="background:${m === 'deck' && level.age === 'void' ? 'linear-gradient(90deg,#a59c8b 20%,#c9853c 0 40%,#5f646b 0 60%,#e0b878 0 80%,#8ffcff 0)' : '#' + (m === 'deck' ? { sail: 0xb08453, steam: 0x6b4a30, electric: 0x857d78, modern: 0x565b61, space: 0xc3cbe0, future: 0xe9f3f5 }[level.age] ?? MATERIALS.deck.color : MATERIALS[m].color).toString(16).padStart(6, '0')}"></em><strong${n < 9 ? ` data-key="${n + 1}"` : ''}>${m === 'deck' ? age(level).road : MATERIALS[m].name}</strong><small>${MATERIALS[m].note}. ${MATERIALS[m].cost} a metre</small>${level.limit?.[m] !== undefined ? '<span class="left"></span>' : ''}</button>`).join('');
  for (const b of $('mats').children) b.onclick = () => { mat = b.dataset.mat; tool = 'build'; from = null; refresh(); };
  $('mats').classList.toggle('many', level.mats.length > 8);
  clip = null; shut = false; tip(level.tip); show('build'); view.frame('build', true); layout(); refresh(); save();
}
// Once closed, what a map says about itself stays away until the map is opened again. Other messages still come up
let shut = false;
function tip(text, warn) {
  $('tip').hidden = shut && text === level.tip; $('tip').firstElementChild.textContent = text; $('tip').classList.toggle('warn', !!warn); $('tip').classList.remove('found', 'gone'); clearTimeout(tipTimer); clearTimeout(tip.fade); tip.fade = setTimeout(() => $('tip').classList.add('gone'), 8000);      // only a low screen hides it then, to keep room for the bridge
 
  if (warn) { sfx.nope(); tipTimer = setTimeout(() => tip(level.tip), 2600); }
}

// ---------- design ----------
const all = () => whole(level, beams), used = m => beams.filter(b => b.m === m).length;
function nodes() {
  if (nodes.level === level && nodes.beams === beams) return nodes.list;      // asked for with every move of the pointer
  const m = new Map(level.anchors.map(([x, y]) => [key(x, y), { x, y, fixed: true }]));
  for (const { at: [x, y] } of level.crumble || []) if (m.has(key(x, y))) m.get(key(x, y)).loose = true;
  for (const p of level.live || []) if (m.has(key(...p))) m.get(key(...p)).live = true;
  for (const p of pins) m.get(key(...p)).pin = true;
  for (const b of all()) for (const [x, y] of [[b.x1, b.y1], [b.x2, b.y2]]) { const n = m.get(key(x, y)); if (!n) m.set(key(x, y), { x, y, old: b.old, side: b.side || 0 }); else if (n.side && n.side !== b.side) n.side = 0; }
  nodes.level = level; nodes.beams = beams; return nodes.list = [...m.values()];
}
// While the hint is on, each material button shows its number in the hint and how many pieces of it the hint has
function showUses() {
  [...$('mats').children].forEach((b, i) => {
    let s = b.querySelector('.uses'); const n = hint ? level.solution.filter(o => o.m === b.dataset.mat).length : 0; if (!n) { s?.remove(); return; }
    if (!s) { s = document.createElement('span'); s.className = 'uses'; b.append(s); } s.innerHTML = `<i style="background:${SLOTS[i % SLOTS.length]}">${i + 1}</i>${n}`; s.title = `${n} in the hint`;
  });
}
function refresh() {
  if (screen !== 'build') return;
  view.setFar(side < 0); view.showDesign(all(), nodes(), hint && level.latch && !isSplit(...level.latch) ? [...splits, level.latch] : splits, hint ? [...bare, ...(level.bare || []).filter(([x, y]) => !isBare(bare, x, y))] : bare); view.setHint(hint ? level.solution : null, level.mats, tool === 'build' ? mat : ''); showUses();
  if (view.shorted && !refresh.shorted) tip('Short circuit! Live metal reaches the ground along the red pieces. Swap one of them for wood or rope.'); refresh.shorted = view.shorted;
  const c = designCost(beams); $('cost').textContent = `${c} / ${level.budget} ${age(level).money}`; $('bar').style.width = Math.min(100, c / level.budget * 100) + '%'; $('budget').classList.toggle('over', c > level.budget);
  for (const b of $('mats').children) { b.setAttribute('aria-pressed', tool === 'build' && b.dataset.mat === mat); const n = level.limit?.[b.dataset.mat], c = b.querySelector('.left'); if (n !== undefined) c.textContent = `${n - used(b.dataset.mat)} left`; }
  for (const b of document.querySelectorAll('[data-tool]')) b.setAttribute('aria-pressed', b.dataset.tool === tool);
  $('undo').disabled = !undo.length; $('redo').disabled = !redo.length; $('clear').disabled = !beams.length && !pins.length; $('pin').textContent = `Anchor (${PINS - pins.length})`; $('hint').setAttribute('aria-pressed', hint); $('grid').textContent = store.grid ? 'Grid on' : 'Grid off'; view.grid.visible = store.grid;
  $('side').textContent = side > 0 ? 'Foreground' : side ? 'Background' : 'Both sides'; $('side').dataset.side = side;
  $('using').textContent = [tool !== 'build' && document.querySelector(`[data-tool=${tool}]`).textContent, side && $('side').textContent, hint && 'Hint'].filter(Boolean).join(', ');      // what is switched on inside the closed panel
  for (const b of $('mats').children) { const m = b.dataset.mat; b.querySelector('small').textContent = `${MATERIALS[m].note}. ${MATERIALS[m].cost * part(isRoad(m) ? {} : { side })} a metre`; }
  const bad = broke && all().find(b => twin(b, broke.plan)); showBroke(bad && [[bad.x1, bad.y1, bad.x2, bad.y2]], bad?.side);
  $('go').disabled = !beams.length; ghost(); light(); for (const b of document.querySelectorAll('.held')) b.hidden = !clip; $('cut').disabled = $('wipe').disabled = !mine().length; drawBadges();
}
const isSplit = (x, y) => splits.some(s => s[0] === x && s[1] === y);
function keep() { store.designs[level.id] = beams; store.splits[level.id] = splits; store.bare[level.id] = bare; if (pins.length) store.pins[level.id] = pins; else delete store.pins[level.id]; save(level.id); refresh(); }
function change(next, cuts = splits, off = bare, fixed = pins) {
  undo.push([beams, splits, bare, pins]); if (undo.length > 200) undo.shift(); redo = []; beams = next; if (fixed !== pins) pinned(fixed);
  splits = cuts.filter(([x, y]) => beams.some(b => meets(b, [x, y]))); const bars = off.length ? crossbars(level, all()) : []; bare = off.filter(([x, y]) => bars.some(j => j.x === x && j.y === y)); keep();
}
function swap(a, b) { if (!a.length) return; b.push([beams, splits, bare, pins]); let fixed; [beams, splits, bare, fixed] = a.pop(); pinned(fixed); from = null; keep(); }
// Floating anchors, only in the Void and only a few: a last resort. The level in play is then a copy that has them as anchors too
function pinned(next) { pins = next; level = next.length ? { ...base, anchors: [...base.anchors, ...next], pins: next } : base; view.level = level; view.showPins(); }
const pinProblem = (x, y) => y < groundY(view.solid, x, y) - 0.05 ? 'There is rock there. An anchor floats in open air.' : (level.noBuild || []).some(z => !z[4] && x > z[0] && x < z[2] && y > z[1] && y < z[3]) ? 'Nothing can be fixed in the red zone.' : '';
function unpin(n) { if (!n?.pin) return; sfx.erase(); change(beams, splits, bare, pins.filter(p => p[0] !== n.x || p[1] !== n.y)); return n; }
function pin(p, e) {
  const n = nearest(p, close(e)); if (n?.pin) return unpin(n); if (n?.fixed) return tip('There is an anchor there already.', true);
  const q = n || { x: snap(p.x, step()), y: snap(p.y, step()) }, why = pins.length >= PINS ? `You only get ${PINS} floating anchors on each map. Tap one to take it back.` : pinProblem(q.x, q.y); if (why) return tip(why, true);
  sfx.place('iron'); change(beams, splits, bare, [...pins, [q.x, q.y]]);
}
function split(n) {
  if (!n) return tip('Tap a joint to split it. It lets go when the winches pull, and locks again after the ship. The numbers show which side each piece goes with.', true);
  if (!beams.some(b => meets(b, [n.x, n.y]))) return tip('Nothing is attached to that joint yet.', true);
  sfx.place('iron'); change(beams, isSplit(n.x, n.y) ? splits.filter(s => s[0] !== n.x || s[1] !== n.y) : [...splits, [n.x, n.y]]);
}
// Takes the crossbar off a joint, or puts it back
function toggleBar(n) {
  if (n?.side) return tip(`That joint is only in the ${SIDES[n.side]}, so there is no crossbar on it.`, true);
  if (!n) return tip('Tap a joint to take its crossbar off, or to put it back. Nothing can hit it there, but its pieces hold only half as much and the bridge can twist.', true);
  if (!crossbars(level, all()).some(j => j.x === n.x && j.y === n.y)) return tip('There is no crossbar on that joint: the road or the rock holds its two sides together.', true);
  const off = isBare(bare, n.x, n.y); off ? sfx.place('timber') : sfx.erase(); change(beams, splits, off ? bare.filter(b => b[0] !== n.x || b[1] !== n.y) : [...bare, [n.x, n.y]]);
}
// The 1 or 2 on every piece at a split joint. With the Split tool, tap one to change it
let badges = [], rings = [];
function drawBadges() {
  const box = $('sides'), html = []; badges = [];
  if (screen === 'build') splits.forEach((s, i) => {
    const bank = level.anchors.some(a => a[0] === s[0] && a[1] === s[1]);
    if (bank) { badges.push({ s, to: [s[0] + (s[0] > level.gap / 2 ? 1 : -1), s[1]] }); html.push('<i class="s1" title="The bank is always 1">1</i>'); }
    for (const b of beams) if (meets(b, s)) { const n = sideOf(level, beams, s, b), to = farEnd(b, s); badges.push({ s, to }); html.push(`<button class="s${n}" data-split="${i}" data-far="${key(...to)}" data-n="${n}" aria-label="${MATERIALS[b.m].name}: side ${n}, tap to change">${n}</button>`); }
  });
  box.innerHTML = html.join(''); box.classList.toggle('on', tool === 'split'); box.hidden = hint && tool !== 'split'; badges.forEach((b, i) => { b.el = box.children[i]; b.way = Math.atan2(b.s[1] - b.to[1], b.to[0] - b.s[0]); });
  // Their order round the joint is settled here, from the design. Taken from the screen it would change with tiny camera moves, and the numbers would swap places
  rings = splits.map(s => badges.filter(b => b.s === s).sort((a, b) => a.way - b.way));
}
$('sides').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; sfx.place('iron');
  change(beams, splits.map((s, i) => i === +b.dataset.split ? [s[0], s[1], { ...s[2], [b.dataset.far]: b.dataset.n === '1' ? 2 : 1 }] : s));
};
function placeBadges() {
  const big = tool === 'split', r = big ? 40 : 28, gap = 2 * Math.asin((big ? 17 : 12) / r), round = 2 * Math.PI;
  for (const set of rings) {            // fan them out where pieces lie close together
    set.forEach((b, i) => { const a = view.toScreen(b.s[0], b.s[1]), c = view.toScreen(...b.to), last = set[i - 1]; b.at = a; b.turn = b.dir = Math.atan2(c[1] - a[1], c[0] - a[0]); if (last) b.turn = last.turn + (((b.dir - last.dir + 0.5) % round + round) % round) - 0.5; });
    for (let k = 0; k < 12 && set.length > 1; k++) set.forEach((a, i) => { const b = set[(i + 1) % set.length], d = b.turn - a.turn + (i === set.length - 1 ? round : 0); if (d < gap) { a.turn -= (gap - d) / 2; b.turn += (gap - d) / 2; } });
    for (const b of set) b.el.style.transform = `translate(${(b.at[0] + Math.cos(b.turn) * r).toFixed(1)}px,${(b.at[1] + Math.sin(b.turn) * r).toFixed(1)}px)`;
  }
}

const step = () => store.grid ? undefined : FINE;
// Where the pointer is on the side that a joint or piece is on
const on = (p, o) => o.side && p[o.side] || p;
// How near counts as on it, in metres. A finger needs some pixels too, or nothing could be hit on a huge map seen from far away
const finger = (e, least, px, most) => e.pointerType === 'touch' ? Math.max(least, Math.min(most, px * view.metre())) : least, close = e => finger(e, 0.7, 22, 2.2);
const nearest = (p, r = 0.45) => nodes().map(n => [dist(n, on(p, n)), n]).filter(d => d[0] < r).sort((a, b) => a[0] - b[0])[0]?.[1];
// The piece under the pointer. Where the road overlaps something else the road comes last, so that it is never removed by mistake
function beamAt(q, r = 0.35) {
  let best = r, hit = null, near = r, other = null;
  for (const b of beams) { const p = on(q, b), dx = b.x2 - b.x1, dy = b.y2 - b.y1, t = Math.max(0.12, Math.min(0.88, ((p.x - b.x1) * dx + (p.y - b.y1) * dy) / (dx * dx + dy * dy))), d = Math.hypot(p.x - b.x1 - dx * t, p.y - b.y1 - dy * t); if (d < best - 1e-6 || hit && b.side === side && d < best + 1e-6) { best = d; hit = b; }
    if (!isRoad(b.m) && (d < near - 1e-6 || other && b.side === side && d < near + 1e-6)) { near = d; other = b; } }
  return isRoad(hit?.m) && other && near < best + 0.1 ? other : hit;
}
// Where the piece being drawn ends. Without the grid, a mouse has to come closer to a joint before it clicks on; a finger is less exact
const aim = (p, e) => reach(from, p, longest(level, mat), nodes(), step(), store.grid || e.pointerType === 'touch' ? finger(e, 0.45, 12, 0.95) : APART);
function problem(b, others = beams) {
  const L = beamLength(b); if (L < 0.4) return ' ';
  if (L > longest(level, b.m) + 1e-6) return `${MATERIALS[b.m].name} only reaches ${longest(level, b.m)} m.`;
  const same = o => (o.x1 === b.x1 && o.y1 === b.y1 && o.x2 === b.x2 && o.y2 === b.y2) || (o.x1 === b.x2 && o.y1 === b.y2 && o.x2 === b.x1 && o.y2 === b.y1), clash = o => same(o) && overlaps(o, b);
  const most = level.limit?.[b.m]; if (most !== undefined && others === beams && !beams.includes(b) && used(b.m) >= most) return `You only get ${most} pieces of ${b.m === 'deck' ? 'road' : MATERIALS[b.m].name.toLowerCase()} here.`;
  if (whole(level, others).some(o => o !== b && clash(o))) return 'There is already a piece there.';
  const P = view.solid, inA = (x, y) => level.anchors.some(a => a[0] === x && a[1] === y);
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, x = b.x1 + (b.x2 - b.x1) * t, y = b.y1 + (b.y2 - b.y1) * t;
    if (y < groundY(P, x, y) - 0.12 && !((i === 0 || i === 24) && inA(x, y)) && Math.min(...level.anchors.map(a => Math.hypot(a[0] - x, a[1] - y))) > 0.3) return 'That runs into the ground.';
    if ((level.noBuild || []).some(z => !(z[4] && MATERIALS[b.m].rope) && x > z[0] + 0.02 && x < z[2] - 0.02 && y > z[1] + 0.02 && y < z[3] - 0.02)) return level.ship && !level.convoy ? 'Keep the red zone clear for the ship.' : level.convoy ? 'Nothing can be built in the red zone. ' + (level.flow ? 'Send the traffic over it or around it.' : 'Jump over it, or lift the traffic through it on a platform.') : level.leap ? 'Nothing can stand in the red zone. They have to jump it.' : 'Nothing can stand in the red zone.';
  }
  return '';
}
// Pieces go on both sides of the bridge, or on one: 1 is the foreground, -1 the background. Road always lies across both
const SIDES = { 1: 'foreground', '-1': 'background' };
const mk = (m, a, b) => ({ m, x1: a.x, y1: a.y, x2: b.x, y2: b.y, ...(side && !isRoad(m) ? { side } : {}) });
const sameLine = (o, b) => o.m === b.m && (o.x1 === b.x1 && o.y1 === b.y1 && o.x2 === b.x2 && o.y2 === b.y2 || o.x1 === b.x2 && o.y1 === b.y2 && o.x2 === b.x1 && o.y2 === b.y1);
// Half of this piece is there already and b adds the other half: together they are one ordinary piece
const otherHalf = b => beams.find(o => o.side && o.side !== b.side && sameLine(o, b));
function setSide(s) {
  side = s; end = null; refresh();
  tip(s ? `New pieces go only in the ${SIDES[s]}, for half the price and half the strength. Road still goes right across.` : 'New pieces go on both sides of the bridge again.');
}
function place() {
  let b = mk(mat, from, end); const half = otherHalf(b), rest = half ? beams.filter(o => o !== half) : beams; if (half) { b = { ...b }; delete b.side; } const why = problem(b, rest);
  if (why) { if (why !== ' ') tip(why, true); return false; }
  const before = blockers(level, all(), bare).length; sfx.place(mat); change([...rest, b]);
  if (view.blocked.length > before) tip(`That crossbar is in the way. Keep it above the dashed line, about ${headroom(level)} m over the road, or take it off with Crossbar.`, true);
  return true;
}
// The Select tool: drag a box round some pieces, then tap to put copies of them down
let clip = null;
function boxed(a, b) {
  const [x0, x1] = [Math.min(a.x, b.x) - 0.2, Math.max(a.x, b.x) + 0.2], [y0, y1] = [Math.min(a.y, b.y) - 0.2, Math.max(a.y, b.y) + 0.2], inside = (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  return all().filter(o => inside(o.x1, o.y1) && inside(o.x2, o.y2) && level.mats.includes(o.m));
}
const twin = (a, b) => a.m === b.m && (a.side || 0) === (b.side || 0) && a.x1 === b.x1 && a.y1 === b.y1 && a.x2 === b.x2 && a.y2 === b.y2;
// Lights up what the box holds so far, or else the pieces that were copied, as long as they are still there
let hover = null;      // where the mouse is, for the Erase tool: the piece it would remove turns red
const light = set => tool === 'erase' ? view.setPicked([hover && beamAt(hover)].filter(Boolean), 0xff4b33) : view.setPicked(set || clip?.src.filter(c => all().some(o => twin(o, c))));
function copyFrom(a, b) {
  const set = boxed(a, b); if (!set.length) { clip = null; view.setClip(null); refresh(); return tip('Drag a box right round the pieces you want.', true); }
  const xs = set.flatMap(o => [o.x1, o.x2]), ys = set.flatMap(o => [o.y1, o.y2]); const own = new Set(set.flatMap(o => [key(o.x1, o.y1), key(o.x2, o.y2)])); clip = { set, src: set, splits: [], turned: [], bare: bare.filter(b => own.has(key(...b))), x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
  sfx.place('timber'); view.setClip(null); refresh(); $('cut').scrollIntoView({ block: 'nearest', inline: 'start' }); tip(`${count(set.length)} selected. Tap where a copy should go, or cut, delete or flip.`);
}
// Lets go of the selected pieces. A cut that was not put down yet goes back where it was
function unclip() { const cut = clip.cut === beams; clip = null; view.setClip(null); if (cut) swap(undo, redo); refresh(); tip(cut ? 'Cancelled. What you cut is back in place.' : 'Copy cancelled.'); }
const count = n => n === 1 ? '1 piece' : n + ' pieces';
// The player's own pieces among those in the box. What belongs to the level stays, as with Erase
const mine = () => clip ? beams.filter(o => clip.src.some(c => twin(o, c))) : [];
const own = 'Nothing of yours is in the box any more. Drag a new one.';
// Takes the pieces off the bridge, to put down somewhere else. Split joints and missing crossbars go along
function cut() {
  if (!clip) return; const gone = mine(); if (!gone.length) return tip(own, true);
  clip.set = clip.set.filter((_, i) => gone.some(o => twin(o, clip.src[i]))); clip.src = clip.src.filter(c => gone.some(o => twin(o, c)));
  clip.splits = splits.filter(s => gone.some(o => meets(o, s))); for (const axis of clip.turned) clip.splits = mirror(clip.splits, axis);
  sfx.erase(); change(beams.filter(o => !gone.includes(o))); clip.cut = beams; view.setClip(clip.at ? shifted(clip.at) : clip.set);
  tip(`${count(gone.length)} cut. Tap where to put ${gone.length === 1 ? 'it' : 'them'}. Undo brings ${gone.length === 1 ? 'it' : 'them'} back.`);
}
function wipe() {
  if (!clip) return; const gone = mine(); if (!gone.length) return tip(own, true);
  clip = null; view.setClip(null); sfx.erase(); change(beams.filter(o => !gone.includes(o))); tip(`${count(gone.length)} deleted. Undo brings ${gone.length === 1 ? 'it' : 'them'} back.`);
}
// Joints [x, y, sides] of a split, moved by to(x, y)
const carry = (list, to) => list.map(([x, y, side]) => [...to(x, y), Object.fromEntries(Object.entries(side || {}).map(([k, v]) => [key(...to(...k.split(',').map(Number))), v]))]);
const mirror = (list, axis) => carry(list, (x, y) => axis === 'x' ? [clip.x * 2 - x, y] : [x, clip.y * 2 - y]);
// Turns the copy over: left to right (x), or upside down (y). A finger leaves no preview behind, so it then shows over the original
function flip(axis) {
  if (!clip) return; const c = clip[axis] * 2, a = axis + '1', b = axis + '2';
  clip.set = clip.set.map(o => ({ ...o, [a]: c - o[a], [b]: c - o[b] })); clip.bare = clip.bare.map(([x, y]) => axis === 'x' ? [c - x, y] : [x, c - y]);
  clip.turned.push(axis); clip.splits = mirror(clip.splits, axis);
  sfx.place('timber'); view.setClip(clip.at ? shifted(clip.at) : clip.set); tip(axis === 'x' ? 'Flipped left to right. Tap where to put it.' : 'Flipped upside down. Tap where to put it.');
}
// Where a copy at p would land: it clicks onto joints that are already there
function shifted(p) {
  const have = nodes(), pts = [...new Set(clip.set.flatMap(o => [key(o.x1, o.y1), key(o.x2, o.y2)]))].map(k => k.split(',').map(Number)), [dx, dy] = dock(pts, have, p.x - clip.x, p.y - clip.y, step());
  clip.to = (x, y) => { const c = { x: x + dx, y: y + dy }, n = closest(have, c, APART) || c; return [n.x, n.y]; };
  return clip.set.map(({ m, x1, y1, x2, y2, side }) => { const a = clip.to(x1, y1), b = clip.to(x2, y2); return { m, x1: a[0], y1: a[1], x2: b[0], y2: b[1], ...(side ? { side } : {}) }; });
}
function paste(p) {
  const old = beams, set = shifted(p); let next = beams, left = 0; for (const b of set) { beams = next; if (problem(b)) { if (!whole(level, next).some(o => o.x1 === b.x1 && o.y1 === b.y1 && o.x2 === b.x2 && o.y2 === b.y2 && overlaps(o, b))) left++; } else next = [...next, b]; } beams = old;
  if (next === beams) return tip('No room for a copy there.', true); sfx.place('timber'); const moving = clip.cut === beams, cuts = moving ? carry(clip.splits, clip.to).filter(s => !isSplit(s[0], s[1])) : []; change(next, [...splits, ...cuts], [...bare, ...clip.bare.map(b => clip.to(...b)).filter(([x, y]) => !isBare(bare, x, y) && !old.some(b => meets(b, [x, y])))]); if (moving) { /* cutting and putting down is one step to undo */ undo.pop(); clip.cut = null; $('undo').disabled = !undo.length; } view.setClip(null); if (left) tip(`${left} pieces of the copy did not fit there.`, true);
}
function erase(b) { if (b) { sfx.erase(); change(beams.filter(o => o !== b)); } return b; }
function ghost() {
  const on = screen === 'build' && tool === 'build' && from; view.ring.visible = !!on;
  if (on) { view.ring.position.x = from.x; view.ring.position.y = from.y; view.ring.scale.setScalar(longest(level, mat)); }
  if (on && end) { const b = mk(mat, from, end), half = otherHalf(b), ok = !problem(b, half ? beams.filter(o => o !== half) : beams); view.setGhost(b, ok); view.setLink(ok && closest(nodes(), end, 0.01), fingers); } else { view.setGhost(null); view.setLink(null); }
}

// ---------- pointer ----------
const grab = (n, base, cam) => n && (!n.fixed || n.pin) && !n.old ? { ...base, node: { x: n.x, y: n.y }, orig: beams, cuts: splits, off: bare, pins } : { ...base, cam };
const cv = $('view'), touches = new Map(); let pinch = null, fingers = false;
const spotAt = (x, y) => { const p = view.pick(x, y); return p && { x: p[0], y: p[1] }; };
const world = e => { const at = z => { const p = view.pick(e.clientX, e.clientY, z); return p && { x: p[0], y: p[1] }; }, p = at(); return p && { ...p, 1: at(SIDE), '-1': at(-SIDE) }; };
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); });      // no browser auto-scroll
// The right button acts as soon as it goes down, and never places, moves or copies: it drops the piece being drawn, or removes the one under it
function rightClick(e) {
  if (drag?.box) { view.setBox(null); light(); } if (drag?.orig) { beams = drag.orig; splits = drag.cuts; bare = drag.off; pinned(drag.pins); refresh(); }
  const busy = from || drag; drag = null; from = end = null; ghost(); if (busy) return; if (clip) return unclip();
  const p = world(e); if (p) erase(beamAt(p)) || unpin(nearest(p));
}
cv.addEventListener('pointerdown', e => {
  fingers = e.pointerType === 'touch'; wake(); try { cv.setPointerCapture(e.pointerId); } catch { /* already released */ } touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (touches.size === 2) { drag = null; from = null; ghost(); const [a, b] = [...touches.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; pinch.from = { ...pinch }; cv.style.cursor = ''; return; }
  const p = world(e), base = { sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY };
  // The camera: holding the left button or a finger anywhere that does not pick up a joint or a piece moves it. The middle button or two fingers turn it
  const cam = screen !== 'build' && screen !== 'run' ? undefined : e.button === 1 ? 'orbit' : e.button === 0 ? 'drag' : undefined;
  if (screen === 'build' && e.button === 2) return rightClick(e);
  if (screen !== 'build' || e.button > 0) { drag = { ...base, cam }; return; }
  if (!p) return;
  if (e.shiftKey && e.pointerType !== 'touch') {      // moves a joint whatever tool is on, and never builds
    const n = nearest(p, close(e)); from = end = null; view.setClip(null); drag = grab(n, base, n ? undefined : cam); ghost(); if (n && !drag.node) tip('That joint is fixed and can not be moved.', true); return;
  }
  if (tool === 'erase') { hover = e.pointerType === 'mouse' ? p : null; const gone = erase(beamAt(p, finger(e, 0.35, 14, 1.2))) || unpin(nearest(p, close(e))); drag = gone ? { ...base, wipe: true, gone } : { ...base, cam }; light(); return; }
  if (tool === 'copy') { drag = { ...base, box: p }; return; }
  if (tool === 'split') { drag = { ...base, cam, split: nearest(p, close(e)) || null }; return; }
  if (tool === 'bar') { drag = { ...base, cam, bar: nearest(p, close(e)) || null }; return; }
  if (tool === 'pin') { drag = { ...base, cam, pin: p }; return; }
  if (tool === 'move') { const n = nearest(p, close(e)); drag = grab(n, base, cam); return; }
  if (from) { end = aim(p, e); drag = { ...base, second: true }; ghost(); return; }
  const n = nearest(p, close(e));
  if (n) { from = { x: n.x, y: n.y }; end = null; drag = { ...base, first: true }; ghost(); } else drag = { ...base, cam, empty: true };
});
cv.addEventListener('pointermove', e => {
  if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch && touches.size === 2) { const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; 
    // Two fingers that slide together turn the camera; pinching zooms. Whichever comes first counts until they lift. With Select, where one finger draws the box, two always move and zoom
    const f = pinch.from, far = Math.hypot(x - f.x, y - f.y), wide = Math.abs(d - f.d); pinch.how ||= tool === 'copy' && screen === 'build' ? 'zoom' : Math.max(far, wide) < 12 ? '' : far > wide ? 'turn' : 'zoom';
    if (pinch.how === 'turn') view.orbit(x - pinch.x, y - pinch.y); else if (pinch.how) { view.zoomBy(pinch.d / d, pinch.at ||= spotAt(pinch.x, pinch.y)); view.drag(x - pinch.x, y - pinch.y); }
    Object.assign(pinch, { d, x, y }); return;
  }
  if (e.button === 2 && e.buttons & 2 && screen === 'build' && !drag?.cam) return rightClick(e);      // pressed while the left button is still down
  if (drag?.cam) { if (!drag.far && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 5) return; drag.far = true; cv.style.cursor = 'grabbing'; view[drag.cam](e.clientX - drag.x, e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; return; }
  if (screen !== 'build') return;
  const p = world(e); if (!p) return;
  if (tool === 'copy' && !drag?.node) { if (drag?.box && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) >= 7) { view.setBox(drag.box, p); view.setClip(null); light(boxed(drag.box, p)); } else if (!drag && clip && e.pointerType === 'mouse') view.setClip(shifted(clip.at = p)); return; }
  if (tool === 'erase') { hover = e.pointerType === 'mouse' ? p : null; light(); }
  if (drag?.wipe) {      // a click that wobbles removes one piece, and dragging along other pieces leaves the road under them
    if (!drag.far && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 7) return; drag.far = true;
    const b = beamAt(p, finger(e, 0.35, 9, 0.8)); if (b && !(isRoad(b.m) && drag.gone && !isRoad(drag.gone.m))) { const gone = erase(b); drag.gone ||= gone; } return;
  }
  if (drag?.node) {
    const q = { x: snap(p.x, step()), y: snap(p.y, step()) }, n = drag.node; if (q.x === n.x && q.y === n.y || closest(nodes().filter(o => o.x !== n.x || o.y !== n.y), q, APART)) return;
    const moved = [], next = beams.map(b => { const a = b.x1 === n.x && b.y1 === n.y, c = b.x2 === n.x && b.y2 === n.y; if (!a && !c) return b; const o = { ...b, ...(a ? { x1: q.x, y1: q.y } : { x2: q.x, y2: q.y }) }; moved.push(o); return o; });
    const held = pins.some(a => a[0] === n.x && a[1] === n.y), why = moved.map(b => problem(b, next)).find(Boolean) || held && pinProblem(q.x, q.y); drag.why = why; if (why) return; beams = next; if (held) pinned(pins.map(a => a[0] === n.x && a[1] === n.y ? [q.x, q.y] : a)); bare = bare.map(b => b[0] === n.x && b[1] === n.y ? [q.x, q.y] : b); splits = splits.map(s => { const at = s[0] === n.x && s[1] === n.y ? q : { x: s[0], y: s[1] }, from = key(n.x, n.y); return [at.x, at.y, Object.fromEntries(Object.entries(s[2] || {}).map(([k, v]) => [k === from ? key(q.x, q.y) : k, v]))]; }); drag.node = q; refresh(); return;
  }
  const n = nearest(p, close(e)); view.cursor.visible = e.pointerType === 'mouse' && tool !== 'erase' && !!(from ? end : n);
  if (from) { end = aim(p, e); if (end) view.cursor.position.set(end.x, end.y, view.cursor.position.z); ghost(); } else { if (n) view.cursor.position.set(n.x, n.y, view.cursor.position.z); view.setLink(tool === 'build' && e.pointerType === 'mouse' && n); }
  cv.style.cursor = tool === 'erase' ? 'crosshair' : n ? 'pointer' : '';
});
// A click that does nothing else may be on the hidden broom
const brooms3 = () => Object.keys(store.found).filter(id => /^w\d$/.test(id)).length;
const brooms = () => LEVELS.filter(l => store.found[l.id]).length;
function sweep(e) {
  if (!view.onBroom(e.clientX, e.clientY, e.pointerType === 'touch' ? 26 : 13)) return false;
  store.found[level.id] = 1; save(); view.cheer(); sfx.sweep(); const n = brooms(); tip(n === LEVELS.length ? `You found every broom, all ${n} of them!` : `You found the hidden broom! ${n} of ${LEVELS.length} found.`);
  $('tip').classList.add('found'); tipTimer = setTimeout(() => tip(level.tip), 4000); return true;
}
function lift(e) {
  touches.delete(e.pointerId); if (pinch) { if (!touches.size) pinch = null; drag = null; return; }
  const d = drag; drag = null; if (!d) return; if (d.cam) cv.style.cursor = ''; const still = Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 7;
  if (still && e.type === 'pointerup' && e.button === 0 && !clip && !['first', 'second', 'gone', 'node', 'split', 'bar', 'pin'].some(k => d[k]) && sweep(e)) { if (d.box) { view.setBox(null); light(); } return; }
  if (d.box) { view.setBox(null); light(); const p = world(e); if (!p || e.type === 'pointercancel') return; if (!still) return copyFrom(d.box, p); return clip ? paste(p) : tip('Drag a box round some pieces first.', true); }
  if (e.type === 'pointercancel') { if (d.orig) { beams = d.orig; splits = d.cuts; bare = d.off; pinned(d.pins); refresh(); } return; }
  if (screen !== 'build') return;
  if (d.orig) { if (beams !== d.orig) { const next = beams, cuts = splits, off = bare, fixed = pins; beams = d.orig; splits = d.cuts; bare = d.off; pinned(d.pins); change(next, cuts, off, fixed); sfx.place('timber'); } if (d.why?.trim()) tip(d.why, true); return; }
  if (d.pin) { if (still) pin(d.pin, e); return; }
  if (d.bar !== undefined) { if (still) toggleBar(d.bar); return; }
  if (d.split !== undefined) { if (still) split(d.split); return; }
  if (d.empty && still) return tip('Start from a joint: the red anchors, or the end of a piece.', true);
  if (d.first && still || !from || !end || !d.first && !d.second) return;      // first click only picks the joint
  const back = end.x === from.x && end.y === from.y, ok = !back && place();
  // With a mouse, carry on from the new joint. A finger lifts, so start afresh.
  from = ok && e.pointerType === 'mouse' ? { x: end.x, y: end.y } : ok || back ? null : d.second ? from : null; end = null; ghost();
}
cv.addEventListener('pointerleave', () => { hover = null; if (!from) view.setLink(null); if (tool === 'erase' && screen === 'build') light(); });
cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
cv.addEventListener('wheel', e => { e.preventDefault(); view.zoomBy(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.002), spotAt(e.clientX, e.clientY)); }, { passive: false });

// ---------- what broke first ----------
let broke = null, brokeAt = null;      // sim.first of the last test, and the spot its label points at
const HOW = { pulled: 'stretched too far', pushed: 'squeezed too hard', twisted: 'twisted too far', burned: 'burned through by the short circuit', swept: 'swept away by the flood' };
function why(f) {
  if (f.how === 'loose') return 'This stretch of road broke first, because nothing holds it up.';
  const m = f.plan.m, name = MATERIALS[m].name.toLowerCase();
  return `The first piece to ${f.how === 'swept' ? 'go' : 'break'} was ${m === 'deck' ? 'a stretch of road' : m === 'gear' ? 'a stretch of cog road' : (['timber', 'stone', 'bronze', 'iron', 'steel', 'carbon', 'alloy'].includes(m) ? 'a piece of ' : 'a ') + name}, ${HOW[f.how]} after ${f.t.toFixed(1)} seconds.${f.bare && HOW[f.how].includes('too') ? ' A joint without its crossbar made it weaker.' : ''}`;
}
function showBroke(lines, side) {
  view.setFault(lines || null, side); $('broke').hidden = !lines; if (!lines) return brokeAt = null;
  const [a, b, c, d] = lines[0], steep = Math.abs(d - b) > Math.abs(c - a) / 2;      // on a steep piece the label goes above its top end, so that it does not cover it
  brokeAt = [...(lines[1] ? [c, d] : !steep ? [(a + c) / 2, (b + d) / 2] : b > d ? [a, b] : [c, d]), side < 0 ? -SIDE : SIDE];
}
// During a test the mark stays on both halves as they fall. Once they are blown up or washed away, it shows where the piece was
function trackBroke() {
  const f = sim?.first; if (!f) return showBroke(null);
  const [a, b] = [0, 1].map(end => sim.beams.find(h => h.from?.[0] === f.beam && h.from[1] === end));
  showBroke(a && b && !a.gone && !b.gone ? [[a.a.x, a.a.y, a.b.x, a.b.y], [b.a.x, b.a.y, b.b.x, b.b.y]] : [f.at], f.plan.side);
}
function placeBroke() {
  if (!brokeAt || screen === 'menu') return; let [x, y] = view.toScreen(...brokeAt); if (x > 0 && x < innerWidth) x = Math.max(66, Math.min(innerWidth - 66, x));      // kept whole at the edge of a phone
  $('broke').style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
}
$('tipClose').onclick = () => { shut = true; clearTimeout(tipTimer); $('tip').hidden = true; };
$('broke').onclick = () => { broke = null; showBroke(null); tip(level.tip); };

// ---------- running ----------
function run() {
  if (!beams.length) return; broke = null; showBroke(null); from = null; ghost(); sim = new Sim(level, beams, splits, bare); over = 0; paused = false; acc = 0; $('pause').textContent = 'Pause'; sfx.go(); show('run'); view.frame('run');
}
function stop() {
  broke = sim?.first && (sim.state !== 'won' || sim.broken) ? sim.first : null; sim = null; view.clearFx(); tip(broke ? why(broke) : level.tip); show('build'); view.frame('build'); layout();
  if (broke) view.showSpot((broke.plan.x1 + broke.plan.x2) / 2, (broke.plan.y1 + broke.plan.y2) / 2); refresh();
}
function finish() {
  const cost = designCost(beams), within = cost <= level.budget, won = sim.state === 'won', wasDone = ageDone(level.age), i = LEVELS.indexOf(base), money = age(level).money;
  const m = [won && within, won && within && !sim.broken, won && cost <= level.thrifty];
  if (m[0]) { const old = store.done[level.id]; store.done[level.id] = { cost: Math.min(cost, old?.cost ?? 1e9), medals: m.map((v, k) => v || !!old?.medals[k]) }; save(); }
  $('rTitle').textContent = !won ? (/crossbar/.test(sim.reason) ? 'Not enough room' : 'Down it goes') : within ? 'They made it!' : 'Over budget';
  $('rText').textContent = !won ? sim.reason + '.' + (sim.cracked ? ' Every joint in the road needs a piece that leads to a bank, a rock or another part of the road. Ropes hold only from above.' : '') + (level.lift && !splits.length ? ' Nothing can open yet: use Split on the joint where the road should part.' : '') + (!level.lift && !sim.built.lifts && beams.some(b => MATERIALS[b.m].push || b.m === 'winch') ? ' Nothing could move: a platform may hang on pistons, winches, springs and ropes only, so leave a gap between it and the rest of the road.' : '') + (beams.some(b => MATERIALS[b.m].kick) && !sim.built.kicks ? ' A spring only goes off with one end on a joint of the road.' : '') + (/crossbar/.test(sim.reason) ? ` It needs about ${headroom(level)} m above the road, or take that crossbar off with the Crossbar tool.` : '') : within ? `It cost ${cost} ${money}, and the most loaded piece reached ${Math.round(sim.peak * 100)}% of its limit.` : `The bridge holds, but it costs ${cost} ${money} and you have ${level.budget}. Trim ${cost - level.budget} to pass.`;
  if (sim.first && sim.first.how !== 'loose' && (!won || sim.broken)) $('rText').textContent += ' ' + why(sim.first);      // a loose road is explained already
  $('medals').innerHTML = [['Everyone crossed within budget', m[0]], ['Nothing broke', m[1]], [`Spent ${level.thrifty} ${money} or less`, m[2]]].map(([t, on]) => `<li class="${on ? 'on' : ''}">${t}</li>`).join('');
  const last = i === MAIN.length - 1 || level.side && LEVELS[i + 1]?.age !== level.age; if (m[0] && !wasDone && !level.side && ofAge(level.age, 1).length && ageDone(level.age)) $('rText').textContent += ` You finished the whole age, so its side road is open: four much harder bridges.`; if (m[0] && !wasDone && base === LAST && !ONLY_AGES) $('rText').textContent += ' And a portal has opened on the map: Bridges: Worlds, where you build in full 3D.'; $('rNext').textContent = !m[0] ? 'Try again' : last ? 'Back to the map' : LEVELS[i + 1].age !== level.age ? 'On to the ' + AGES.find(a => a.id === LEVELS[i + 1].age).name.replace('The ', '') : 'Next level';
  if (ONLY_AGES && m[0] && base === LAST) $('rNext').textContent = 'See the ending';
  $('rNext').onclick = !m[0] ? stop : ONLY_AGES && base === LAST ? () => { wake(); title(true); sfx.win(); } : last ? () => menu(i) : LEVELS[i + 1].age === 'space' && level.age !== 'space' ? () => { menu(i); map.fly(() => start(i + 1)); } : () => start(i + 1); $('rEdit').hidden = !m[0];
  $('result').hidden = false; $('rNext').focus({ preventScroll: true }); if (m[0]) sfx.win();
}

// One line on what the age is doing right now
function status() {
  const t = sim.t, L = level; let s = '';
  if (L.lift) s = t < LIFT.up ? '' : t < LIFT.open ? 'Winches pulling' : t < LIFT.down ? 'Ship passing' : t < LIFT.shut ? 'Closing' : sim.locked && t < LIFT.go ? 'Locked' : '';
  if (L.quake) s = sim.shake > 0.1 ? 'Earthquake!' : t < L.quake.from ? 'Quake coming' : '';
  if (L.flip) s = sim.gy > 0.3 ? 'Gravity: down' : sim.gy < -0.3 ? 'Gravity: up' : 'Gravity: none';
  if (L.flood) { const left = L.flood.t - t; s = left > 0 ? `Flood in ${Math.ceil(left)} s` : left > -2.5 ? 'Here comes the flood!' : 'High water'; }
  if (L.crumble) s = sim.falls.length ? 'Loose rock' : 'The rock gave way!';
  if (L.live || L.wires) s = sim.zapped ? 'Short circuit!' : t < POWER ? 'Power comes on' : 'Power on';
  if (L.wind) { const a = Math.abs(sim.gust), n = (t - L.wind.first) / L.wind.every, wait = n < 0 ? -n * L.wind.every : (Math.ceil(n) - n) * L.wind.every; s = a > 0.03 ? 'Gust!' : `Gust in ${Math.max(1, Math.ceil(wait))} s`; if (a > 0.03 && !sim.blew) sfx.gust(); sim.blew = a > 0.03; }
  if (L.gentle) s = `Road moved ${Math.round((sim.shift || 0) * 100)} of ${Math.round(L.gentle * 100)} cm`;
  if (L.boulders && sim.balls.length) s = (s && s + '. ') + (SKY[L.age] && sim.balls.some(b => b.sky || !L.zones) ? 'Meteor!' : 'Incoming!');
  if (L.vehicles.length > 9) s = `${sim.vehicles.filter(v => v.home).length} of ${L.vehicles.length} across` + (s && '. ' + s);
  if ($('status').textContent !== s) $('status').textContent = s;
}

// Holding W, A, S or D moves the camera up, left, down or right, without turning it. On the map A and D travel along the road
const held = new Set(), WASD = { w: [0, 1], a: [1, 0], s: [0, -1], d: [-1, 0] };
function steer(dt) {
  if (!held.size) return; let x = 0, y = 0; for (const k of held) { x += WASD[k][0]; y += WASD[k][1]; }
  if (screen === 'menu') return map.scroll(-x * 70 * dt);
  const n = 320 * dt / (Math.hypot(x, y) || 1); view.pan(x * n, y * n);
}
addEventListener('keyup', e => held.delete(e.key.toLowerCase())); addEventListener('blur', () => held.clear());
let acc = 0, before = performance.now();
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(0.05, (now - before) / 1000); before = now; if (screen === 'worlds') return;
  if (sim && !paused) {
    // Huge maps can be more than a phone can work out in time. It then plays a little slower instead of jerking: the result is the same however long a tick takes
    const rate = screen === 'title' ? 1 : speed; acc += dt * rate; const n = Math.min(100, Math.floor(acc / TICK)), t0 = performance.now(); let k = 0; while (k < n && (k === 0 || performance.now() - t0 < Math.max(20, dt * 600))) { const m = Math.min(8, n - k); sim.advance(m); k += m; }
    view.busy = performance.now() - t0; acc = Math.min(acc - n * TICK, TICK);
    for (const e of sim.events.splice(0)) { if (!['fling', 'shot', 'latch', 'roar', 'warp', 'hoist', 'boing'].includes(e.type)) view.burst(e); if (screen === 'run') e.type === 'warp' ? sfx.warp() : e.type === 'hoist' ? sfx.hoist(e.len / speed) : e.type === 'boing' ? sfx.boing() : e.type === 'roar' ? sfx.roar(e.len / speed) : e.type === 'surge' ? sfx.surge() : e.type === 'zap' ? sfx.zap() : e.type === 'break' ? sfx.snap(e.m) : e.type === 'shot' ? (sfx.shot(), view.shot(e)) : e.type === 'fling' ? sfx.fling() : e.type === 'latch' ? sfx.place('iron') : e.type === 'bump' ? sfx.bump() : sfx.splash(e.big); }
    view.showSim(sim, screen === 'run' && store.stress); if (sim.state === 'lost' && screen !== 'build' && !sim.blown) { sim.blown = true; const v = sim.vehicles.find(v => !v.home); view.explode(sim, sim.cracked ? sim.loose[0][0] : v ? v.nodes[0].x : level.gap / 2); sim.explode(); if (screen === 'run') sfx.boom(); } if (screen === 'run') { status(); trackBroke(); }
    if (screen === 'title' && (sim.state !== 'run' && (over += dt) > 2.5 || sim.t > 45)) nextScene();
    if (sim.state !== 'run' && screen === 'run') { over += dt * Math.max(speed, 0.5); if (over > (sim.state === 'won' ? 0.7 : 2.6) && $('result').hidden && !sim.told) { sim.told = true; finish(); } }
  }
  if (!sim || paused) view.busy = 0; steer(dt); view.pace = !sim || screen === 'title' ? 1 : paused ? 0 : speed; view.render(dt); placeBroke(); if (screen === 'build') placeBadges();
}

// ---------- buttons and keys ----------
$('back').onclick = () => menu(LEVELS.indexOf(base)); $('go').onclick = run; $('stop').onclick = stop; $('rEdit').onclick = stop;
$('undo').onclick = () => swap(undo, redo); $('redo').onclick = () => swap(redo, undo);
$('clear').onclick = () => { from = null; sfx.erase(); change([], splits, bare, []); };
for (const b of document.querySelectorAll('[data-flip]')) b.onclick = () => flip(b.dataset.flip);
$('cut').onclick = cut; $('wipe').onclick = wipe;
$('grid').onclick = () => { store.grid = !store.grid; end = null; save(); refresh(); tip(store.grid ? 'Grid on. New joints go on the grid again; the ones you have stay where they are.' : 'Grid off. Joints can go anywhere, and still click onto a joint close by.'); };
$('side').onclick = () => setSide(side === 0 ? 1 : side > 0 ? -1 : 0);
$('hint').onclick = () => { hint = !hint; refresh(); tip(hint ? 'Every number in the hint is a material. You find the same numbers on the material buttons, with how many pieces it takes.' : level.tip); };
for (const b of document.querySelectorAll('[data-tool]')) b.onclick = () => { tool = b.dataset.tool; from = null; clip = null; view.setClip(null); refresh(); if (tool === 'copy') tip('Drag a box round some pieces to select them.'); if (tool === 'pin') tip(`A last resort: tap anywhere to fix an anchor in mid-air. You get ${PINS} on each map. Tap one again to take it back.`); if (tool === 'bar') tip('Tap a joint to take its crossbar off, or to put it back. Without it the joint is much weaker.'); };
$('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? 'Resume' : 'Pause'; };
for (const b of $('speed').children) b.onclick = () => { speed = +b.dataset.x; for (const o of $('speed').children) o.setAttribute('aria-pressed', o === b); if (paused) $('pause').click(); };
for (const [id, by] of [['slower', -1], ['faster', 1]]) $(id).onclick = () => { const all = [...$('speed').children].filter(b => !b.hidden), i = all.findIndex(b => b.getAttribute('aria-pressed') === 'true') + by; if (all[i]) all[i].click(); };
const SOUNDS = ['sound', 'runSound', 'mapSound', 'homeSound'];
const marks = () => { $('stress').setAttribute('aria-pressed', store.stress); for (const id of SOUNDS) { $(id).textContent = store.mute ? 'Sound off' : 'Sound'; } $('mute').textContent = store.mute ? 'Turn sound on' : 'Turn sound off'; for (const [k, id] of [['music', 'Music'], ['effects', 'Effects']]) { $('v' + id).value = store[k]; $('o' + id).textContent = store[k] ? store[k] + '%' : 'Off'; } setMusic(store.music); setEffects(store.effects); setMuted(store.mute); muteMusic(store.mute); };
$('stress').onclick = () => { store.stress = !store.stress; marks(); save(); }; 
// The sound panel: moving a slider also turns sound back on
const mixer = on => { $('mixer').hidden = !on; for (const id of SOUNDS) $(id).setAttribute('aria-expanded', on); };
$('sound').onclick = $('runSound').onclick = $('mapSound').onclick = $('homeSound').onclick = () => { wake(); const on = $('mixer').hidden; flyout(false); mixer(on); if (on) $('vMusic').focus({ focusVisible: false }); };
$('mute').onclick = () => { store.mute = !store.mute; marks(); save(); wake(); };
$('mClose').onclick = () => { mixer(false); $({ menu: 'mapSound', title: 'homeSound', run: 'runSound' }[screen] || 'options').focus({ focusVisible: false }); };
for (const [k, id] of [['music', 'vMusic'], ['effects', 'vEffects']]) { $(id).oninput = e => { store[k] = +e.target.value; store.mute = false; marks(); }; $(id).onchange = () => { save(); if (k === 'effects') { wake(); sfx.place('timber'); } }; }
addEventListener('pointerdown', e => { if (!$('mixer').hidden && !e.target.closest('#mixer, #sound, #runSound, #mapSound, #homeSound')) mixer(false); }, true);
addEventListener('keydown', e => { if ($('mixer').hidden) return; if (e.key === 'Escape') { e.stopImmediatePropagation(); $('mClose').click(); } else if (e.target.closest?.('#mixer')) e.stopImmediatePropagation(); }, true);      // keys typed here are not game keys
// The options panel stays open for undo and the switches, and makes room once a tool is picked or the view is touched
const flyout = on => { $('tools').hidden = !on; $('options').setAttribute('aria-expanded', on); };
$('options').onclick = () => flyout($('tools').hidden);
$('tools').addEventListener('click', e => { if (e.target.closest('[data-tool], #hint')) flyout(false); });
addEventListener('pointerdown', e => { if (!$('tools').hidden && !e.target.closest('#tools, #options')) flyout(false); }, true);
addEventListener('keydown', e => { if (e.key !== 'Escape' || $('tools').hidden) return; e.stopImmediatePropagation(); flyout(false); $('options').focus({ focusVisible: false }); }, true);
$('unlockAll').onchange = e => { store.unlock = e.target.checked; save(); drawMap(); };
addEventListener('keydown', e => {
  if (screen === 'menu' || screen === 'title' || screen === 'worlds' || e.altKey) return; const k = e.key.toLowerCase(), build = screen === 'build';
  if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) { e.preventDefault(); if (build) $(k === 'y' || e.shiftKey ? 'redo' : 'undo').click(); return; }
  if ((e.ctrlKey || e.metaKey) && k === 'x' && build && clip) { e.preventDefault(); cut(); return; }
  if (e.ctrlKey || e.metaKey) return;
  if (WASD[k]) { held.add(k); return; }
  if (k === ' ') { if (!$('result').hidden) return; e.preventDefault(); build ? run() : stop(); }
  else if (k === 'escape') { if (build) { from = null; ghost(); if (clip) unclip(); } else stop(); }
  else if (k === 't' && !build) $('stress').click();
  else if (!build && '+=-_'.includes(k)) $('+='.includes(k) ? 'faster' : 'slower').click();
  else if (build && +k >= 1 && +k <= level.mats.length) $('mats').children[k - 1].click();
  else if (build && { e: 1, m: 1, b: 1, c: 1, x: 1, j: level.lift, n: level.age === 'void' }[k]) document.querySelector(`[data-tool=${{ e: 'erase', m: 'move', b: 'build', c: 'copy', x: 'bar', j: 'split', n: 'pin' }[k]}]`).click();
  else if (k === 'r') view.frame(screen);      // back to the starting view
  else if (build && k === 'o') $('options').click();
  else if (build && k === 'h') $('hint').click();
  else if (build && k === 'g') $('grid').click();
  else if (build && k === 'q') $('side').click();
  else if (build && clip && (k === 'delete' || k === 'backspace')) { e.preventDefault(); wipe(); }
  else if (build && (k === 'f' || k === 'v')) flip(k === 'f' ? 'x' : 'y');
});
addEventListener('keyup', e => { if (e.key === ' ' && document.activeElement?.tagName === 'BUTTON' && $('result').hidden && screen !== 'menu' && screen !== 'title' && screen !== 'worlds') e.preventDefault(); });
addEventListener('resize', () => { if (screen !== 'worlds') layout(); }); document.fonts?.ready.then(layout);

// ---------- backup ----------
// Inside another site's page some browsers, Brave for one, erase the save when the game is closed. Say so until a code of the latest progress is copied
const FRAMED = (() => { try { return self !== top; } catch { return true; } })(), finished = () => Object.keys(store.done).length;
let backed = -1; const APP = window.BridgesApp;      // set inside the phone and computer apps
function warn() {
  $('unsaved').hidden = APP ? where() === 'app' && finished() > 0 : !((FRAMED || !keptHere()) && where() === 'browser' && finished() > backed);
  if (APP) $('unsaved').textContent = where() === 'app' ? 'Bring your progress over' : 'Progress is not being saved. Is this device full?';
}
$('unsaved').onclick = $('homeKeep').onclick = () => $('keep').click();
$('homeMap').onclick = () => { wake(); menu(); }; $('toTitle').onclick = () => title();
$('keep').onclick = async () => {
  const n = finished(); $('bWhere').textContent = `${n} ${n === 1 ? 'level' : 'levels'} finished. ` + (brooms() + brooms3() ? `Brooms found: ${brooms() + brooms3()}. ` : '') + (where() === 'app' ? 'Saved on this device, in the app itself. To bring levels over from another device, copy the code there and paste it below.' : where() === 'account' ? 'Saved in this browser and in your Claude account.' : where() === 'waiting' ? 'Saved in this browser. Your Claude account has not confirmed a save yet.' : FRAMED ? 'Saved only in this browser, which can erase it when you close the game. To save to your account, open the game signed in to the Claude account that owns it. Otherwise, copy the code below.' : 'Saved only in this browser. Copy the code below to keep a spare or to move to another browser.');
  $('bSay').textContent = ''; $('bIn').value = ''; $('backup').hidden = false; $('bCode').value = await toCode(); $('bClose').focus();
};
$('bClose').onclick = () => { $('backup').hidden = true; $(screen === 'title' ? 'homeKeep' : 'keep').focus(); };
$('bCopy').onclick = async () => { backed = finished(); warn(); try { if (APP) APP.copy($('bCode').value); else await navigator.clipboard.writeText($('bCode').value); $('bSay').textContent = 'Copied. Keep it somewhere safe.'; } catch { $('bCode').select(); $('bSay').textContent = 'Press Ctrl+C, or hold the code and choose Copy.'; } };
$('bLoad').onclick = async () => { const good = await fromCode($('bIn').value); $('bSay').textContent = good ? `Loaded. ${Object.keys(store.done).length} levels finished.` : 'That is not a complete code. Copy all of it and try again.'; if (good) { menu(); $('bWhere').textContent = $('bWhere').textContent.replace(/^\d+ levels?/, finished() + (finished() === 1 ? ' level' : ' levels')); $('bCode').value = await toCode(); } };
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('backup').hidden) $('bClose').click(); });
$('bPaste').hidden = !APP; $('bPaste').onclick = () => APP.paste();
window.pasted = text => { $('bIn').value = text; $('bLoad').click(); };
// The phone's Back button. False when there is nothing left to go back from
window.goBack = () => {
  if (!$('backup').hidden) $('bClose').click(); else if (!$('mixer').hidden) $('mClose').click(); else if (!$('tools').hidden) flyout(false);
  else if (screen === 'run') stop(); else if (screen === 'build') $('back').click(); else if (screen === 'menu' || screen === 'title' && ended()) title(); else if (screen === 'worlds') worlds.goBack(); else return false;
  return true;
};

marks(); title(); requestAnimationFrame(loop);
connect(() => {
  marks(); if (screen === 'title') homeText(); else if (screen === 'menu' && !map.flight) menu(); else if (screen === 'worlds') worlds.arrived();
  else if (screen === 'build' && !undo.length && !redo.length && store.designs[base.id] !== opened) start(LEVELS.indexOf(base));      // nothing built here yet: show the bridge that just came in
}, warn); ready.then(() => { if (screen === 'title') homeText(); }); APP?.ready();
window.game = { edition: ONLY_AGES ? 'ages' : 'all', playing, enterWorlds, get worlds() { return worlds; }, view, map, menu, title, store, start, state: () => ({ screen, level: level.id, beams, sim: sim && { state: sim.state, t: sim.t, broken: sim.broken, reason: sim.reason } }) };
