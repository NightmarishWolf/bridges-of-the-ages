// The player's progress as files of the app's own, so no browser can clear it. The save before the last one is kept too.
const fs = require('fs'), path = require('path');
function write(file, data) { const tmp = file + '.part', f = fs.openSync(tmp, 'w'); try { fs.writeFileSync(f, data); fs.fsyncSync(f); } finally { fs.closeSync(f); } fs.renameSync(tmp, file); }
const text = file => { try { return fs.readFileSync(file, 'utf8'); } catch { return ''; } };
module.exports = { write, text, Saves: class {
  constructor(dir) { fs.mkdirSync(dir, { recursive: true }); this.now = path.join(dir, 'progress.json'); this.old = path.join(dir, 'progress-old.json'); }
  load(n) { return text(n ? this.old : this.now); }
  // The new save is wholly on disk before it takes the place of the last one, so a power cut cannot leave half a file
  save(t) { try { if (text(this.now)) fs.copyFileSync(this.now, this.old); write(this.now, t); return true; } catch { return false; } }
} };
