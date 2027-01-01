// What the player has built and beaten. Kept in this browser, in the Android app's own files, and in their Claude account where the page has one.
// Saves are always merged, never just replaced: a finished level stays finished whichever copy of the game saves last.
const KEY = 'bridges-of-the-ages.v1', SPARE = KEY + '.spare';
const START = { designs: {}, splits: {}, bare: {}, pins: {}, when: {}, done: {}, found: {}, last: 0, mute: false, music: 50, effects: 50, unlock: false, stress: true, grid: true };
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
  return changed;
}

export const store = structuredClone(START);
// The Android app (see android/) keeps the save in files that no browser can clear: the last one and the one before
const app = globalThis.BridgesApp, filed = n => { try { return parse(app.load(n)); } catch { return null; } };
{ const main = read(KEY), spare = read(SPARE), file = app && filed(0), older = app && filed(1); Object.assign(store, file || older || main || spare, { designs: {}, splits: {}, bare: {}, pins: {}, when: {}, done: {}, found: {} }); for (const c of [file, older, main, spare]) merge(store, c); }

let cloud = null, timer = 0, sent = {}, busy = false, state = 'waiting', tell = () => {}, tries = 0;
// 'app' once the app has it in a file, 'waiting' while the account has not answered, 'account' once a save there is confirmed, 'browser' when there is no account that can keep it
function set(s) { if (s !== state) { state = s; tell(); } }
const later = n => Math.min(60000, 3000 * 2 ** n);
// touched: the level whose design just changed
function file() { if (!app) return; let ok = false; try { ok = app.save(JSON.stringify(store)); } catch { /* tried again at the next save */ } set(ok ? 'app' : 'browser'); }
export function save(touched) {
  if (touched) store.when[touched] = Date.now();
  merge(store, read(KEY));                         // another copy of the game may have saved since
  try { const t = JSON.stringify(store); localStorage.setItem(KEY, t); localStorage.setItem(SPARE, t); } catch { /* private window: play on without saving here */ }
  file();
  if (cloud) { clearTimeout(timer); timer = setTimeout(push, 1500); }
}
// One document for the results and one per design, each as text; only those that changed are sent
const pack = () => ({ results: JSON.stringify({ done: store.done, found: store.found }), ...Object.fromEntries(Object.entries(store.designs).map(([id, b]) => ['level-' + id, JSON.stringify({ designs: { [id]: b }, splits: { [id]: store.splits[id] || [] }, bare: { [id]: store.bare[id] || [] }, ...(store.pins[id]?.length ? { pins: { [id]: store.pins[id] } } : {}), when: { [id]: store.when[id] || 0 } })])) });
async function push() {
  if (busy) { clearTimeout(timer); timer = setTimeout(push, 1000); return; } busy = true;
  try { for (const [id, text] of Object.entries(pack())) if (sent[id] !== text) { await cloud.doc(id).set({ text }); sent[id] = text; } tries = 0; set('account'); }
  catch (e) {                                      // the browser still has it. A refusal is for good: this account may look but not save. Anything else is tried again
    if (e?.code === 'invalid_argument') set('browser'); else { set('waiting'); clearTimeout(timer); timer = setTimeout(push, later(tries++)); }
  }
  busy = false;
}
// Fetches the account's copy and calls back if it added anything. changed is called whenever where() has a new answer
export async function connect(added, changed) {
  if (changed) tell = changed; if (app) return file();
  for (let n = 0; ; n++) {
    try {
      const use = globalThis.claude?.use; if (!use) return set('browser'); const [db, user] = await Promise.all([use('db'), use('user')]), id = await user?.id(); if (!db || !id) return set('browser');
      const all = db.collection('data/users/' + id), got = await all.get();
      if (!got.metadata?.fromCache) {              // a cached answer is not a sure one: ask again
        let news = false; for (const d of got.docs) { const text = d.data()?.text; if (typeof text !== 'string') continue; sent[d.id] = text; news = merge(store, parse(text)) || news; }
        cloud = all; save(); if (news) added(); return;
      }
    } catch { /* no answer: the browser's own copy carries on meanwhile */ }
    await new Promise(r => setTimeout(r, later(n)));
  }
}

export const where = () => state;

// A backup code: everything as compressed text, to paste into another browser
const squeeze = async (bytes, way) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(way)).arrayBuffer());
export async function toCode() {
  const { designs, splits, bare, pins, when, done, found } = store, z = await squeeze(new TextEncoder().encode(JSON.stringify({ designs, splits, bare, pins, when, done, found })), new CompressionStream('deflate-raw')); let t = ''; for (const c of z) t += String.fromCharCode(c); return 'BOTA1.' + btoa(t);
}
// Adds a code's progress to what is here. False if it is not a whole code
export async function fromCode(code) {
  try { const t = atob(code.replace(/\s/g, '').replace(/^BOTA1\./, '')), o = parse(new TextDecoder().decode(await squeeze(Uint8Array.from(t, c => c.charCodeAt(0)), new DecompressionStream('deflate-raw')))); if (!o?.done) return false; merge(store, o); save(); return true; } catch { return false; }
}
