// Progress must survive two open copies, a lost browser copy, and an account copy that is behind or ahead
const disk = new Map(); globalThis.localStorage = { getItem: k => disk.get(k) ?? null, setItem: (k, v) => disk.set(k, v) };
const docs = new Map(); let bad = 0; const ok = (what, v) => { console.log((v ? 'ok   ' : 'FAIL ') + what); bad += v ? 0 : 1; }, wait = ms => new Promise(r => setTimeout(r, ms));
const col = { get: async () => ({ metadata: {}, docs: [...docs].map(([id, d]) => ({ id, data: () => d })) }), doc: id => ({ get: async () => ({ data: () => docs.get(id) }), set: async d => { docs.set(id, d); } }) };
let n = 0; const copy = () => import('../js/save.js?' + n++), won = c => ({ cost: c, medals: [true, false, false] }), KEY = 'bridges-of-the-ages.v1';
disk.set(KEY, JSON.stringify({ designs: { s1: [{ m: 'deck' }] }, done: { s1: won(100) }, last: 3 }));
const a = await copy(), b = await copy(); ok('an older save still loads', a.store.done.s1.cost === 100 && a.store.designs.s1.length === 1 && a.store.last === 3);
a.store.done.s2 = won(200); a.save(); b.store.done.s3 = won(300); b.save();
const c = await copy(); ok('two open copies keep each other\'s levels', c.store.done.s1 && c.store.done.s2 && c.store.done.s3);
globalThis.claude = { use: async k => (k === 'db' ? { collection: () => col } : { id: async () => 'me' }) };
c.store.designs.s2 = [{ m: 'timber' }]; c.save('s2'); await c.connect(() => {}); await wait(1700); ok('progress reaches the account', docs.has('results') && docs.has('level-s2'));
disk.clear(); const d = await copy(); let told = false; ok('an empty browser starts empty', !Object.keys(d.store.done).length); await d.connect(() => { told = true; });
ok('and gets everything back from the account', told && d.store.done.s1 && d.store.done.s2 && d.store.done.s3 && d.store.designs.s2.length === 1);
globalThis.claude = { use: async () => null }; const e = await copy(); await e.connect(() => {}); e.store.done.s4 = won(1); e.save(); ok('works without an account', JSON.parse(disk.get(KEY)).done.s4);
const code = await d.toCode(); disk.clear(); globalThis.claude = undefined; const f = await copy(); ok('a backup code restores everything', await f.fromCode(code) && f.store.done.s3 && f.store.designs.s2.length === 1 && !(await f.fromCode(code.slice(0, 40))) && !(await f.fromCode('hello')));
{ const { merge } = await copy(), x = { designs: {}, splits: {}, bare: {}, when: {}, done: {}, gears: { w1: [true, false, false] } }; ok('gears are kept from both copies', merge(x, { gears: { w1: [false, false, true] } }) && x.gears.w1.join() === 'true,false,true' && !merge(x, { gears: { w1: [true, false, false] } })); }
{ const { merge } = await copy(), x = { designs: {}, splits: {}, bare: {}, when: {}, done: {} }; merge(x, { designs: { s1: [1] }, bare: { s1: [[2, 1]] }, when: { s1: 5 } }); const kept = x.bare.s1?.[0][0] === 2; merge(x, { designs: { s1: [2] }, when: { s1: 9 } }); ok('missing crossbars are saved with their design', kept && !x.bare.s1); }
{ const { merge } = await copy(), x = { designs: {}, splits: {}, bare: {}, when: {}, done: {} }; ok('found brooms are kept from both copies', merge(x, { found: { s1: 1 } }) && merge(x, { found: { s2: 1 } }) && x.found.s1 && x.found.s2 && !merge(x, { found: { s1: 1 } })); }
{ // only a save the account confirmed may be called saved there
  const use = c => { globalThis.claude = { use: async k => (k === 'db' ? { collection: () => c } : { id: async () => 'me' }) }; }, no = code => ({ get: async () => ({ data: () => undefined }), set: async () => { throw { code }; } }), said = [];
  use({ get: async () => ({ metadata: {}, docs: [] }), doc: () => no('invalid_argument') }); const g = await copy(); await g.connect(() => {}, () => said.push(g.where())); await wait(1700); ok('an account that may not save is not called saved', g.where() === 'browser' && said.join() === 'browser');
  let asked = 0, set = 0; use({ get: async () => ({ metadata: { fromCache: !asked++ }, docs: [] }), doc: () => ({ get: async () => ({ data: () => undefined }), set: async () => { if (!set++) throw { code: 'unavailable' }; } }) });
  const h = await copy(); await h.connect(() => {}); ok('a cached answer is asked for again', asked === 2 && h.where() === 'waiting'); await wait(5000); ok('a failed save is tried again', set > 1 && h.where() === 'account');
  globalThis.claude = undefined; const i = await copy(); await i.connect(() => {}); ok('no account is noticed', i.where() === 'browser');
}
{ // inside the Android app
  const files = ['', '']; let full = false; globalThis.BridgesApp = { load: n => files[n], save: t => { if (full) return false; files[1] = files[0]; files[0] = t; return true; } }; disk.clear();
  const j = await copy(); await j.connect(() => {}); j.store.done.s1 = won(5); j.store.designs.s1 = [{ m: 'deck' }]; j.store.music = 20; j.save('s1'); ok('the app keeps a save in its own file', j.where() === 'app' && JSON.parse(files[0]).done.s1);
  disk.clear(); const k = await copy(); ok('and has it back when the browser part is empty', k.store.done.s1 && k.store.designs.s1.length === 1 && k.store.music === 20);
  disk.clear(); files[0] = files[0].slice(0, 30); files[1] = JSON.stringify(k.store); const l = await copy(); ok('a damaged file falls back to the one before', l.store.done.s1); await l.connect(() => {});
  full = true; l.save(); ok('a failed save is noticed', l.where() === 'browser'); delete globalThis.BridgesApp;
}
{ // two devices on one account, and a browser whose own save was cleared
  docs.clear(); disk.clear(); globalThis.claude = { use: async k => (k === 'db' ? { collection: () => col } : { id: async () => 'me' }) }; const say = id => JSON.parse(docs.get(id).text);
  const a = await copy(); await a.connect(() => {}); disk.clear(); const b = await copy(); await b.connect(() => {});
  a.store.done.s1 = won(1); a.store.unlock = true; a.store.met = { deck: 1 }; a.store.designs.w2 = [{ n: 1, rev: 1 }]; a.save('w2'); a.setAside('w2'); a.save(); await wait(1700); disk.clear(); b.store.done.s2 = won(2); b.save(); await wait(1700);
  ok('two devices add to the account, neither replaces it', say('results').done.s1 && say('results').done.s2);
  disk.clear(); const c = await copy(); await c.connect(() => {}); ok('settings, unlocks and put-aside bridges come back from the account', c.store.unlock && c.store.met.deck && c.store.olds.w2.design[0].n === 1);
  disk.clear(); const e = await copy(); e.store.designs.w2 = [{ n: 2 }]; e.save('w2'); await e.connect(() => {}); await wait(1700); ok('a bridge begun too early does not destroy the one in the account', e.store.designs.w2[0].n === 2 && e.store.olds.w2.design[0].n === 1 && say('old-w2').olds.w2.design[0].n === 1);
  globalThis.claude = undefined; const code = await c.toCode(); disk.clear(); const f = await copy(); ok('and from a backup code', await f.fromCode(code) && f.store.unlock && f.store.olds.w2);
}
process.exit(bad ? 1 : 0);
