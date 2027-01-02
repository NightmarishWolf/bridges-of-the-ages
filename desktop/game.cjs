// The files of the game: the ones packed into the app, or newer ones fetched from the game's repository. The same rules as Game.java in android/
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { write, text } = require('./saves.cjs');
const REPO = 'nightmarishwolf/bridges-of-the-ages';
const sha = b => crypto.createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex');      // the name git gives a file with this content
const wanted = p => p === 'index.html' || /^(?!(android|desktop|logo|test|tools)\/)\w[\w-]*(\/\w[\w.-]*)+$/.test(p);
const parse = lines => new Map(lines.filter(l => l.length > 41).map(l => [l.slice(41), l.slice(0, 40)]));
const same = (a, b) => a.size === b.size && [...a].every(([k, v]) => b.get(k) === v);
class Game {
  // build: changes with every new version of the app, whose files are then newer than anything fetched before
  constructor(app, dir, build) {
    Object.assign(this, { app, dir, build, commit: '' }); fs.mkdirSync(dir, { recursive: true }); const at = n => path.join(dir, n); this.list = at('list'); this.trying = at('trying'); this.bad = at('bad');
    this.packed = this.use = parse(text(path.join(app, 'files.txt')).split('\n'));
    const l = text(this.list).split('\n'), drop = () => { for (const f of [this.list, this.trying]) fs.rmSync(f, { force: true }); };
    if (l.length < 3 || l[0] !== build) return drop();
    // A version that twice failed to reach its menu is given up, and the packed one is used until there is a newer one
    if (text(this.trying).length >= 2) { write(this.bad, l[1]); return drop(); }
    const m = parse(l.slice(2)); for (const [p, s] of m) if (s !== this.packed.get(p) && !fs.existsSync(at(s))) return drop();
    this.use = m; this.commit = l[1]; write(this.trying, text(this.trying) + 'x');
  }
  ready() { fs.rmSync(this.trying, { force: true }); }      // the game says its menu is up
  // Where the file is on this computer. Null if there is no such file
  find(p) { const s = this.use.get(p); return !s ? null : s === this.packed.get(p) ? path.join(this.app, p) : path.join(this.dir, s); }
  // Fetches what changed. True if there is a new version, which is used from the next start on. web: gives the bytes at an address, or throws
  async update(web) {
    const api = 'https://api.github.com/repos/' + REPO, json = async u => JSON.parse((await web(u)).toString()), next = (await json(api + '/commits/main')).sha;
    if (!/^[0-9a-f]{40}$/.test(next) || next === this.commit || next === text(this.bad) || next === text(this.list).split('\n')[1]) return false;
    const all = await json(`${api}/git/trees/${next}?recursive=1`); if (all.truncated) return false;
    const m = new Map(all.tree.filter(f => f.type === 'blob' && wanted(f.path) && /^[0-9a-f]{40}$/.test(f.sha)).map(f => [f.path, f.sha]));
    if (!all.tree.some(f => f.path === 'android/AndroidManifest.xml') || !m.has('index.html') || !m.has('js/main.js') || same(m, this.use)) return false;      // an older game would not save to the app's own files
    for (const [p, s] of m) {
      const f = path.join(this.dir, s); if (s === this.packed.get(p) || fs.existsSync(f)) continue;
      const b = await web(`https://raw.githubusercontent.com/${REPO}/${next}/${p}`); if (sha(b) !== s) throw new Error('Damaged: ' + p); write(f, b);
    }
    write(this.list, [this.build, next, ...[...m].map(([p, s]) => s + ' ' + p)].join('\n')); this.ready();
    const keep = new Set([...m.values(), ...this.use.values()]); for (const f of fs.readdirSync(this.dir)) if (/^[0-9a-f]{40}$/.test(f) && !keep.has(f)) fs.rmSync(path.join(this.dir, f));
    return true;
  }
}
module.exports = { Game, sha };
