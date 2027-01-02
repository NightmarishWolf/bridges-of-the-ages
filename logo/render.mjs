// Draws every icon from icon.svg: node logo/render.mjs (needs Playwright's Chromium)
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright'), at = f => path.join(import.meta.dirname, '..', f), svg = fs.readFileSync(at('logo/icon.svg'), 'utf8');
const b = await chromium.launch(), p = await b.newPage({ deviceScaleFactor: 1 });
// box: the part of the drawing to show. round: corners, as a share of the size. css: to hide or recolour layers
async function draw(size, { box = '0 0 512 512', round = 0, css = '' } = {}) {
  await p.setViewportSize({ width: size, height: size });
  await p.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px;border-radius:${round * 100}%}${css}</style>` + svg.replace('viewBox="0 0 512 512"', `viewBox="${box}"`));
  return p.screenshot({ omitBackground: true });
}
const save = (f, data) => { fs.mkdirSync(path.dirname(at(f)), { recursive: true }); fs.writeFileSync(at(f), data); };
save('logo/icon-512.png', await draw(512));
// Android cuts its own shape out of two layers that are half as large again
const box = '-128 -128 768 768', R = 'android/res/drawable-xxxhdpi/';
save(R + 'icon_back.png', await draw(432, { box, css: '#bridge{display:none}' })); save(R + 'icon_front.png', await draw(432, { box, css: '#back{display:none}' }));
save(R + 'icon_mono.png', await draw(432, { box, css: '#back,#bridge path:nth-child(odd){display:none}#bridge path{stroke:#fff}' }));
// Windows: small sizes come closer, so that the bridge stays readable
const sizes = [16, 24, 32, 48, 64, 128, 256], pics = []; for (const s of sizes) pics.push(await draw(s, s < 64 ? { box: '30 46 452 452', round: 0.16 } : { round: 0.2 }));
const head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4); let off = head.length;
sizes.forEach((s, i) => { const o = 6 + 16 * i; head[o] = head[o + 1] = s % 256; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(pics[i].length, o + 8); head.writeUInt32LE(off, o + 12); off += pics[i].length; });
save('desktop/icon.ico', Buffer.concat([head, ...pics])); save('desktop/icon.png', pics.at(-1));
await b.close();
