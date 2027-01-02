// Small synthesised sounds, so there are no audio files to load.
let ac, out, level = 1, muted = false, noiseBuf;
export const setMuted = m => { muted = m; };
// v: 0 to 100, where 50 is the normal volume. The limiter keeps loud crashes from crackling at the top
export const setEffects = v => { level = v / 50; if (out) out.gain.value = level; };
export function wake() { try { if (!ac) { const c = new (window.AudioContext || window.webkitAudioContext)(), lim = c.createDynamicsCompressor(); out = c.createGain(); out.gain.value = level; lim.threshold.value = -4; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; out.connect(lim).connect(c.destination); ac = c; } ac.resume?.().catch?.(() => {}); } catch { /* no sound then */ } }
function tone(f0, f1, len, gain, type = 'sine', delay = 0) {
  if (!ac || muted) return;
  const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(out); o.start(t); o.stop(t + len);
}
function noise(freq, len, gain, q = 1, delay = 0) {
  if (!ac || muted) return;
  if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.4, len);
}
// A rumble that swells up over len seconds and dies away after it
function swell(freq, len, gain, q) {
  if (!ac || muted) return; noise(freq, 0.01, 0.0001);
  const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(freq * 0.5, t); f.frequency.linearRampToValueAtTime(freq, t + len);
  g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(gain, t + len); g.gain.exponentialRampToValueAtTime(0.0001, t + len + 1.6);
  s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + len + 1.6);
}
export const sfx = {
  place(m) { if (m === 'stone') { tone(150, 90, 0.12, 0.3); noise(900, 0.06, 0.25); } else if (['bronze', 'iron', 'steel', 'chain', 'cable', 'carbon', 'alloy', 'tether', 'spring', 'piston', 'damper'].includes(m)) { tone(820, 780, 0.35, 0.09, 'triangle'); tone(1230, 1200, 0.25, 0.05); } else if (m === 'vine' || m === 'winch') noise(1800, 0.09, 0.2, 2); else { tone(300, 170, 0.08, 0.28, 'triangle'); noise(1200, 0.04, 0.2); } },
  erase() { noise(600, 0.1, 0.25, 0.8); },
  nope() { tone(170, 120, 0.14, 0.16, 'square'); },
  snap(m) { noise(m === 'stone' ? 500 : 1500, 0.18, 0.6, 0.7); tone(['bronze', 'iron', 'steel', 'carbon', 'alloy'].includes(m) ? 700 : 220, 60, 0.2, 0.3, 'triangle'); },
  splash(big) { noise(700, big ? 0.9 : 0.35, big ? 0.6 : 0.18, 0.5); if (big) tone(120, 50, 0.4, 0.3); },
  boom() { noise(140, 1.6, 1.1, 0.4); tone(95, 24, 1.1, 0.8); for (let i = 0; i < 7; i++) noise(300 + Math.random() * 1400, 0.25, 0.45, 0.6, i * 0.06); for (let i = 0; i < 6; i++) tone(180 + Math.random() * 500, 60, 0.15, 0.12, 'triangle', 0.5 + Math.random() * 0.9); },
  shot() { noise(180, 0.7, 0.9, 0.5); noise(1200, 0.15, 0.4, 0.6); tone(110, 32, 0.5, 0.6); },
  fling() { noise(500, 0.35, 0.35, 0.6); tone(90, 200, 0.2, 0.3, 'triangle'); },
  warp() { tone(240, 980, 0.32, 0.16); tone(360, 1470, 0.32, 0.08, 'triangle', 0.04); noise(2400, 0.3, 0.12, 2); },
  hoist(len) { tone(70, 130, len, 0.16, 'sawtooth'); tone(141, 262, len, 0.05, 'square'); noise(500, 0.3, 0.2, 1.5); },
  boing() { [0, 0.09, 0.18].forEach((d, i) => tone(170 + i * 60, 520 - i * 90, 0.28, 0.26 - i * 0.07, 'triangle', d)); noise(1300, 0.09, 0.3, 1); },
  zap() { tone(95, 60, 0.4, 0.3, 'sawtooth'); noise(3200, 0.3, 0.5, 0.6); noise(5200, 0.12, 0.4, 0.8, 0.1); },
  roar(len) { swell(170, len, 0.7, 0.6); swell(600, len, 0.25, 0.5); },
  surge() { noise(320, 1.6, 0.7, 0.5); noise(1100, 1.1, 0.35, 0.5); tone(75, 35, 0.8, 0.4); },
  gust() { noise(420, 1.5, 0.3, 0.7); noise(900, 1.1, 0.14, 1.2, 0.2); },
  bump() { tone(140, 55, 0.25, 0.5, 'triangle'); noise(400, 0.15, 0.5, 0.8); },
  gear() { [784, 1047, 1319, 1568].forEach((f, i) => tone(f, f, 0.3, 0.12, 'triangle', i * 0.07)); noise(5200, 0.08, 0.2, 1.5, 0); },
  sweep() { for (const d of [0, 0.22, 0.44]) noise(2600, 0.2, 0.35, 0.7, d); [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.4, 0.1, 'triangle', 0.25 + i * 0.09)); },
  go() { for (const d of [0, 0.16]) tone(130, 70, 0.2, 0.4, 'sine', d); },
  win() { [0, 0.15, 0.3, 0.38, 0.46].forEach((d, i) => tone(i < 3 ? 120 : 170, 65, 0.22, 0.45, 'sine', d)); [392, 494, 587, 784].forEach((f, i) => tone(f, f, 0.5, 0.09, 'triangle', 0.5 + i * 0.11)); },
};
