// What the player has built and beaten. Kept in this browser, in the phone or computer app's own files, and in their Claude account where the page has one.
// It is one JSON text with everything in it: bridges, finished levels with medals and best cost, brooms, unlocks and settings. It lives in localStorage, and in IndexedDB once it is too big for that.
// Saves are always merged, never just replaced: a finished level stays finished whichever copy of the game saves last.
const KEY = 'bridges-of-the-ages.v1', SPARE = KEY + '.spare';
const START = { designs: {}, splits: {}, bare: {}, pins: {}, when: {}, done: {}, found: {}, gears: {}, olds: {}, met: null, tried: {}, at: 0, last: 0, mute: false, music: 50, effects: 50, unlock: false, stress: true, grid: true };
const SETTINGS = ['last', 'mute', 'music', 'effects', 'unlock', 'stress', 'grid', 'grid3', 'nogears'];      // at is when one of these last changed
const parse = t => { try { const o = JSON.parse(t); return o && typeof o === 'object' ? o : null; } catch { return null; } };
const read = k => { try { return parse(localStorage.getItem(k)); } catch { return null; } };

// Adds what b knows to a: every finished level with its best result, and the newer of two designs. True if a changed
export function merge(a, b) {
  let changed = false; if (!b) return changed;
  for (const [id, d] of Object.entries(b.done || {})) {
    if (!d || typeof d !== 'object') continue; const o = a.done[id], m = [0, 1, 2].map(i => !!(o?.medals?.[i] || d.medals?.[i])), cost = Math.min(o?.cost ?? 1e9, d.cost ?? 1e9);
    if (!o || o.cost !== cost || m.some((v, i) => v !== !!o.medals?.[i])) { a.done[id] = { cost, medals: m }; changed = true; }
  }
  for (const [id, beams] of Object.entries(b.designs || {})) if (Array.isArray(beams) && (!a.designs[id] || (b.when?.[id] || 0) > (a.when[id] || 0))) {
    a.designs[id] = beams; for (const k of ['splits', 'bare', 'pins']) if (b[k]?.[id]) (a[k] ||= {})[id] = b[k][id]; else if (a[k]) delete a[k][id]; a.when[id] = b.when?.[id] || 0; changed = true;
  }
  a.found ||= {}; for (const id of Object.keys(b.found || {})) if (!a.found[id]) { a.found[id] = 1; changed = true; }      // hidden brooms
  // Floating gears collected in Worlds: three yes or no for each level
  a.gears ||= {}; for (const [id, g] of Object.entries(b.gears || {})) if (Array.isArray(g)) { const o = a.gears[id] || [], n = [0, 1, 2].map(i => !!(o[i] || g[i])); if (n.some((v, i) => v !== !!o[i])) { a.gears[id] = n; changed = true; } }
  // Bridges put aside because their map was redrawn: the newest of each level
  a.olds ||= {}; for (const [id, o] of Object.entries(b.olds || {})) if (o && (!a.olds[id] || (o.when || 0) > (a.olds[id].when || 0))) { a.olds[id] = o; changed = true; }
  // Parts the player has been shown in Worlds, and how far they were when they last tried a level there
  if (b.met) { a.met ||= {}; for (const m of Object.keys(b.met)) if (!a.met[m]) { a.met[m] = 1; changed = true; } }
  a.tried ||= {}; for (const [id, n] of Object.entries(b.tried || {})) if (n > (a.tried[id] || 0)) { a.tried[id] = n; changed = true; }
  return changed;
}

export const store = structuredClone(START);
// The apps (see android/ and desktop/) keep the save in files that no browser can clear: the last one and the one before
const app = globalThis.BridgesApp, filed = n => { try { return parse(app.load(n)); } catch { return null; } };
{ const all = [app && filed(0), app && filed(1), read(KEY), read(SPARE)].filter(Boolean), best = [...all].sort((a, b) => (b.at || 0) - (a.at || 0))[0]; Object.assign(store, best, { designs: {}, splits: {}, bare: {}, pins: {}, when: {}, done: {}, found: {}, gears: {}, olds: {}, met: null, tried: {} }); for (const c of all) merge(store, c); }
const since = store.at || 0, settings = () => JSON.stringify(SETTINGS.map(k => store[k])); let was = settings();
// Takes a whole other copy: its progress is merged, and its settings are used if they are newer than the ones this page started with
function take(o, than = since) { let news = merge(store, o); if (o && (o.at || 0) > than && o.at > (take.at || 0)) { take.at = o.at; for (const k of SETTINGS) if (o[k] !== undefined && o[k] !== store[k]) { store[k] = o[k]; news = true; } store.at = o.at; was = settings(); } return news; }
// Puts a bridge aside when its map has changed and it no longer fits, so that building a new one does not destroy it
export function setAside(id) {
  const design = store.designs[id]; if (!design?.length || store.olds[id]?.when >= (store.when[id] || 1)) return;
  store.olds[id] = { design, when: store.when[id] || 1, ...Object.fromEntries(['splits', 'bare', 'pins'].filter(k => store[k][id]?.length).map(k => [k, store[k][id]])) };
}

// IndexedDB has far more room than localStorage. Used only when that is full
const big = mode => new Promise((yes, no) => { const q = indexedDB.open(KEY, 1); q.onupgradeneeded = () => q.result.createObjectStore('save'); q.onerror = () => no(q.error); q.onsuccess = () => yes([q.result, q.result.transaction('save', mode).objectStore('save')]); });
const fromBig = async () => { try { const [db, box] = await big('readonly'); return await new Promise(yes => { const q = box.get('all'); q.onsuccess = () => { db.close(); yes(parse(q.result)); }; q.onerror = () => yes(null); }); } catch { return null; } };
const toBig = async text => { try { const [db, box] = await big('readwrite'); await new Promise((yes, no) => { box.put(text, 'all'); box.transaction.oncomplete = yes; box.transaction.onerror = box.transaction.onabort = no; }); db.close(); return true; } catch { return false; } };
let kept = true, line = Promise.resolve(); export const here = () => kept;      // false when this browser could not keep the last save at all
function write() {
  const text = JSON.stringify(store); let ok = true;
  try { localStorage.setItem(KEY, text); } catch { try { localStorage.removeItem(SPARE); localStorage.setItem(KEY, text); } catch { ok = false; } }      // the spare goes first when room runs out
  if (ok) { try { localStorage.setItem(SPARE, text); } catch { /* the main copy is enough */ } if (!kept) { kept = true; tell(); } }
  else line = line.then(async () => { merge(store, await fromBig()); return toBig(JSON.stringify(store)); }).then(good => { if (good !== kept) { kept = good; tell(); } });
}

const fresh = new Set();      // levels built on before the account answered
let cloud = null, timer = 0, sent = {}, busy = false, state = 'waiting', tell = () => {}, tries = 0;
// 'app' once the app has it in a file, 'waiting' while the account has not answered, 'account' once a save there is confirmed, 'browser' when there is no account that can keep it
function set(s) { if (s !== state) { state = s; tell(); } }
const later = n => Math.min(60000, 3000 * 2 ** n);
// touched: the level whose design just changed
function file() { if (!app) return; let ok = false; try { ok = app.save(JSON.stringify(store)); } catch { /* tried again at the next save */ } set(ok ? 'app' : 'browser'); }
export function save(touched) {
  if (touched) { store.when[touched] = Date.now(); if (!cloud) fresh.add(touched); }
  merge(store, read(KEY));                         // another copy of the game may have saved since
  if (settings() !== was) { was = settings(); store.at = Date.now(); }
  write();
  file();
  if (cloud) { clearTimeout(timer); timer = setTimeout(push, 1500); }
}
// One document for the results and one per design, each as text; only those that changed are sent
const pack = () => ({ results: JSON.stringify({ done: store.done, found: store.found, gears: store.gears, met: store.met, tried: store.tried, at: store.at, ...Object.fromEntries(SETTINGS.map(k => [k, store[k]])) }), ...Object.fromEntries(Object.entries(store.designs).map(([id, b]) => ['level-' + id, JSON.stringify({ designs: { [id]: b }, splits: { [id]: store.splits[id] || [] }, bare: { [id]: store.bare[id] || [] }, ...(store.pins[id]?.length ? { pins: { [id]: store.pins[id] } } : {}), when: { [id]: store.when[id] || 0 } })])),
  ...Object.fromEntries(Object.entries(store.olds).map(([id, o]) => ['old-' + id, JSON.stringify({ olds: { [id]: o } })])) });
async function push() {
  if (busy) { clearTimeout(timer); timer = setTimeout(push, 1000); return; } busy = true;
  try { let news = false;
    for (const [id, text] of Object.entries(pack())) if (sent[id] !== text) {
      const doc = cloud.doc(id), there = (await doc.get()).data()?.text; if (there && there !== sent[id]) news = take(parse(there), store.at) || news;      // another device has saved since: add to that, never replace it
      const all = pack()[id]; if (all !== there) await doc.set({ text: all }); sent[id] = all;
    }
    if (news) write(); tries = 0; set('account'); }
  catch (e) {                                      // the browser still has it. A refusal is for good: this account may look but not save. Anything else is tried again
    if (e?.code === 'invalid_argument') set('browser'); else { set('waiting'); clearTimeout(timer); timer = setTimeout(push, later(tries++)); }
  }
  busy = false;
}
// Fetches the account's copy and calls back if it added anything. changed is called whenever where() has a new answer
export async function connect(added, changed) {
  if (changed) tell = changed; const wide = await fromBig(); if (wide && take(wide)) { save(); added(); }
  if (app) { file(); return settle(); }
  for (let n = 0; ; n++) {
    try {
      const use = globalThis.claude?.use; if (!use) return none(); const [db, user] = await Promise.all([use('db'), use('user')]), id = await user?.id(); if (!db || !id) return none();
      const all = db.collection('data/users/' + id), got = await all.get();
      if (!got.metadata?.fromCache) {              // a cached answer is not a sure one: ask again
        let news = false; for (const d of got.docs) { const text = d.data()?.text; if (typeof text !== 'string') continue; sent[d.id] = text; const o = parse(text);
          for (const [id, design] of Object.entries(o?.designs || {})) if (fresh.has(id) && design?.length && JSON.stringify(design) !== JSON.stringify(store.designs[id])) merge(store, { olds: { [id]: { design, when: o.when?.[id] || 1, splits: o.splits?.[id], bare: o.bare?.[id], pins: o.pins?.[id] } } });      // built here before the account answered: keep the other bridge too
          news = take(o) || news; }
        cloud = all; save(); if (news) added(); settle(); return;
      }
    } catch { /* no answer: the browser's own copy carries on meanwhile */ }
    await new Promise(r => setTimeout(r, later(n)));
  }
}

const none = () => { set('browser'); settle(); };

export const where = () => state;
// Resolves once the account has answered, or there is none, or it takes too long. Nothing should be built before, or it could take the place of a better bridge in the account
let settle; export const ready = new Promise(r => { settle = () => { settled = true; r(); }; }); let settled = !globalThis.claude?.use; if (!settled) setTimeout(() => settle(), 10000);
export const isReady = () => settled;
// The last bridge may be a second old when the page is closed: send it now
globalThis.document?.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && cloud) { clearTimeout(timer); push(); } });

// A backup code: everything as compressed text, to paste into another browser
const squeeze = async (bytes, way) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(way)).arrayBuffer());
export async function toCode() {
  const z = await squeeze(new TextEncoder().encode(JSON.stringify(store)), new CompressionStream('deflate-raw')); let t = ''; for (const c of z) t += String.fromCharCode(c); return 'BOTA1.' + btoa(t);
}
// Adds a code's progress to what is here. False if it is not a whole code
export async function fromCode(code) {
  try { const t = atob(code.replace(/\s/g, '').replace(/^BOTA1\./, '')), o = parse(new TextDecoder().decode(await squeeze(Uint8Array.from(t, c => c.charCodeAt(0)), new DecompressionStream('deflate-raw')))); if (!o?.done) return false; take(o); save(); return true; } catch { return false; }
}
