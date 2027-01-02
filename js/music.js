// Background music: one track per place, faded in and out. Add a line here to give an age its own track.
const TRACKS = { map: 'audio/map.mp3', stone: 'audio/stone.mp3', bronze: 'audio/bronze.mp3', iron: 'audio/iron.mp3', medieval: 'audio/medieval.mp3', sail: 'audio/sail.mp3', steam: 'audio/steam.mp3', modern: 'audio/modern.mp3', space: 'audio/space.mp3', electric: 'audio/electric.mp3', future: 'audio/future.mp3', sky: 'audio/sky.mp3' };
let loud = 0.4;
const FADE = 1.5, TAIL = 1.5;      // seconds to fade, and how long before the end the next round starts
const players = {}; let want = null, muted = false, awake = false, timer = 0, last = 0;

const round = id => { const a = new Audio(TRACKS[id]); a.preload = 'auto'; return a; };
const start = a => { a.play()?.catch(() => {}); };      // refused until the first tap: the next tap tries again
function sync() {
  const on = awake && !muted && !document.hidden && TRACKS[want] ? want : null;
  if (on) { const p = players[on] ||= { a: round(on), old: null, gain: 0 }; if (p.a.error) p.a = round(on); if (p.a.paused) start(p.a); if (p.old?.paused && !p.old.ended) start(p.old); }
  if (!timer && Object.values(players).some(p => !p.a.paused || on)) { last = performance.now(); timer = setInterval(() => tick(), 50); }
}
function tick() {
  const now = performance.now(), dt = (now - last) / 1000; last = now; let busy = false;
  for (const [id, p] of Object.entries(players)) {
    const on = id === want && awake && !muted && !document.hidden; p.gain = document.hidden ? 0 : Math.max(0, Math.min(1, p.gain + (on ? dt : -dt) / FADE));
    // The last notes ring out under the first ones of the next round
    if (on && p.a.duration && p.a.currentTime > p.a.duration - TAIL) { const next = p.old || round(id); next.currentTime = 0; p.old = p.a; p.a = next; start(next); }
    for (const a of [p.a, p.old]) if (a) { a.volume = p.gain * loud; if (!on && !p.gain) a.pause(); }
    busy ||= on || p.gain > 0;
  }
  if (!busy) { clearInterval(timer); timer = 0; }
}
// place: 'map' or an age. A place without a track is quiet. A track carries on from where it was left
export const music = place => { want = place; sync(); };
// v: 0 to 100, where 50 is the normal volume
export const setMusic = v => { loud = v / 125; for (const p of Object.values(players)) for (const a of [p.a, p.old]) if (a) a.volume = p.gain * loud; };
export const muteMusic = m => { muted = m; sync(); };
for (const t of ['pointerup', 'keydown', 'click']) addEventListener(t, () => { awake = true; sync(); }, { capture: true, passive: true });      // browsers allow sound only after a tap or key
document.addEventListener('visibilitychange', () => { if (document.hidden && timer) tick(); sync(); });
export const playing = () => Object.entries(players).map(([id, p]) => ({ id, gain: p.gain, paused: p.a.paused, at: p.a.currentTime, src: p.a.error?.message || p.a.currentSrc }));
