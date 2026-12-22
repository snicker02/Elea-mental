// Elea-mental — silk, fur, fire, dirt, water and storm that grow into, burn and light each other.
// MIT License, Copyright (c) 2026 Brad Stefanov (snicker02)
import { Renderer } from './engine/renderer.js?v=0.3.0';
import { sections } from './engine/params.js?v=0.3.0';
import { presets, BASE } from './engine/presets.js?v=0.3.0';
import { Sound } from './engine/audio.js?v=0.3.0';
import { encodeVideos, canRecord } from './engine/video.js?v=0.3.0';
import { ray, project } from './engine/strands.js?v=0.3.0';
import { floorAt, onLand } from './engine/ground.js?v=0.3.0';

const VERSION = '0.3.0', APP = 'Elea-mental', TAU = Math.PI * 2;
const say = (t) => { const d = document.createElement('p'); d.className = 'fatal'; d.textContent = t; document.body.append(d); };
if (!window.SnickerKit) { say('The shared controls (snicker-kit.js) did not load from snicker02.github.io. Check the connection and reload.'); throw new Error('snicker-kit.js not loaded'); }

const canvas = document.createElement('canvas'); canvas.className = 'elea-view';
const sound = new Sound();
const pick = (accept, fn) => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => i.files[0] && fn(i.files[0]); i.click(); };
const changed = new Set();
let kit, V, R, phase = 0, dirty = true, busy = false, frameNo = 0;

const resetView = () => { const cur = presets.find((p) => p.name === BASE[V.mode]).values; const o = { yaw: 0, pitch: 0, dist: 7.4, fov: 45, camRoll: 0, tx: 0, ty: 0, tz: 0, focus: 0 }; for (const k in o) if (k in cur) o[k] = cur[k]; kit.setAll(o); };
const act = {
  photo: () => pick('image/*', loadPhoto),
  mic: async () => { try { await sound.mic(); kit.toast('Listening to the microphone'); } catch (e) { kit.toast('The microphone is not available: ' + e.message); } },
  soundFile: () => pick('audio/*,video/*', async (f) => { try { kit.toast('Measuring the sound…'); await sound.file(f); kit.toast('Playing ' + f.name); } catch (e) { sound.stop(); kit.toast('That sound could not be opened: ' + e.message); } }),
  soundStop: () => { sound.stop(); dirty = true; kit.toast('Sound stopped'); },
  resetView: () => resetView()
};
async function loadPhoto(file) {
  try {
    const url = URL.createObjectURL(file), img = new Image(); img.src = url; await img.decode();
    const m = Math.min(1, 2048 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * m)); c.height = Math.max(1, Math.round(img.naturalHeight * m)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
    R.setPhoto(c); kit.set('colorMode', 'photo'); kit.commit(); dirty = true; kit.toast('The colors now come from the photo');
  } catch (e) { kit.toast('That picture could not be opened.'); }
}

/* ---------------- random: ranges that tend to look good, not the full width of every slider ---------------- */
const rr = (a, b) => a + Math.random() * (b - a), one = (a) => a[Math.floor(Math.random() * a.length)];
const hsl = (h, s, l) => { const f = (n) => { const k = (n + h * 12) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
function surprise() {
  const h = Math.random(), dh = one([0.08, 0.15, 0.33, 0.45, 0.55]), s = one([0.45, 0.7, 0.95]);
  const o = { seed: Math.floor(rr(0, 9999)), colorMode: 'two', colA: hsl(h, s, rr(0.2, 0.5)), colB: hsl((h + dh) % 1, s, rr(0.6, 0.85)), colorBy: one([0, 1, 2, 2, 3]), lCol: hsl(Math.random(), rr(0.7, 1), rr(0.52, 0.75)), keyAng: rr(0, 360), keyEl: rr(20, 70), bg: hsl(Math.random(), 0.4, rr(0.02, 0.06)) };
  if (V.mode === 'silk') {
    const form = one([0, 1, 1, 2, 3, 4, 4]), [p, q] = one([[2, 3], [3, 2], [2, 5], [3, 4], [3, 5], [5, 2], [4, 3], [5, 3]]);
    Object.assign(o, { form, knotP: p, knotQ: form === 4 ? one([5, 7, 8, 10]) : q, copies: form === 0 ? one([1, 3, 5, 6, 8]) : form === 1 ? one([1, 1, 1, 2, 3]) : 1, mirror: Math.random() < 0.7, sheets: form === 2 ? one([3, 4, 5, 6]) : form > 2 ? one([2, 3, 4]) : one([1, 2, 3]), length: form === 0 ? rr(7, 12) : form === 3 ? 13 : 11,
      sheetW: rr(1.6, 4), pinch: rr(0.1, 0.7), amp: rr(0.6, 1.3), waves: rr(0.4, 0.9), twist: rr(0, 3), fold: rr(0.2, 1.3), foldF: rr(0.45, 1.1), bunch: rr(0, 0.8), fray: rr(0, 0.12), grainy: rr(0, 0.4), pulse: one([0, rr(0.5, 2)]), pulseN: one([1, 2, 3]), pulseV: one([-4, -2, 2, 3, 5]), pulseL: rr(0.1, 0.8), burn: Math.random() < 0.25 ? rr(0.15, 0.5) : 0 });
  }
  else if (V.mode === 'fire') {
    const c = Math.random() < 0.55 ? rr(0, 0.07) : Math.random(), up = one([0.09, 0.14, -0.15]), at = (x) => ((c + up * x) % 1 + 1) % 1;
    Object.assign(o, { colorMode: 'grad', colorBy: 0, lCol: hsl(at(0.5), 1, 0.55), dustCol: hsl(at(0.7), 1, 0.6), grad: { name: 'Fire', stops: [[0, hsl(at(0), 0.9, 0.1)], [0.3, hsl(at(0.2), 0.95, 0.36)], [0.6, hsl(at(0.7), 1, 0.54)], [1, hsl(at(1.3), 1, 0.9)]] },
      tongues: Math.round(rr(12, 120)), fireH: rr(2.2, 5), tongueW: rr(0.2, 0.9), bedX: rr(0.8, 7), bedZ: rr(0.6, 2.5), gather: rr(0, 0.9), turb: rr(0.3, 1.2), turbF: rr(0.5, 1.5), curl: rr(-2, 2), breakup: rr(0.3, 1), flameW: rr(0.5, 2.5) });
  } else if (V.mode === 'water') {
    Object.assign(o, { colorBy: one([0, 0, 1, 2]), colA: hsl(h, 0.7, rr(0.05, 0.13)), colB: hsl((h + one([0, 0.08, 0.45])) % 1, 0.75, rr(0.68, 0.85)), keyAng: rr(225, 315), keyEl: rr(7, 35), waveH: rr(0.08, 0.6), waveF: rr(0.5, 1.4), waveV: one([3, 5, 7]), waveD: rr(0, 360), foam: rr(0, 0.9), ripple: rr(0.3, 1.2), wake: rr(0.4, 1.5), furrow: rr(0.4, 2.5), wander: rr(0.8, 2), trail: rr(0.25, 0.7),
      lines: Math.round(rr(3000, 18000)), lineL: rr(0.8, 4), lineC: rr(0.1, 1.2), lineV: one([-3, -1, 1, 2, 4]), freeze: Math.random() < 0.3 ? rr(0.3, 0.9) : 0, iceS: rr(0.6, 1.8), rain: Math.random() < 0.25 ? rr(0.2, 0.8) : 0, wild: Math.random() < 0.2 ? rr(0.8, 1.8) : 0 });
  } else if (V.mode === 'storm') {
    const a = h, c = (h + dh) % 1;
    Object.assign(o, { colorMode: 'grad', colorBy: one([0, 0, 1, 2]), grad: { name: 'Storm', stops: [[0, hsl(a, s * 0.7, rr(0.25, 0.75))], [0.45, hsl((a + c) / 2, s, 0.5)], [1, hsl(c, s, rr(0.55, 0.85))]] }, stormH: rr(4.5, 6.5), stormW: rr(0.9, 2.6), bend: rr(0.2, 1.5), arc: rr(0.5, 3), wisps: rr(0.03, 0.35), debris: rr(0, 0.2), spin: one([-22, -12, 10, 14, 20]), updraft: one([2, 4, 6]), windW: rr(0.25, 0.9),
      pool: Math.random() < 0.4, rain: Math.random() < 0.3 ? rr(0.2, 0.7) : 0, crack: one([0, 0, rr(0.3, 0.6)]), crackG: rr(0.5, 1.6), mixA: hsl(a, 0.3, 0.08), mixB: hsl(a, 0.3, 0.42), waterA: hsl(c, 0.6, 0.1), waterB: hsl(c, 0.6, 0.78) });
  } else if (V.mode === 'dirt') {
    const c = rr(0.02, 0.12), q = Math.random() < 0.7 ? rr(0.2, 0.45) : 0.06;
    Object.assign(o, { colA: hsl(c, q, rr(0.1, 0.22)), colB: hsl(c + 0.02, q, rr(0.45, 0.7)), keyAng: rr(5, 175), keyEl: rr(12, 45), hillH: rr(0.3, 1.6), hillFreq: rr(0.3, 0.8), ridge: rr(0, 0.7), rough: rr(0.2, 1.2), grainS: rr(1, 2.6), clods: rr(0.2, 2.5), crack: one([0, 0, rr(0.2, 0.8)]), crackS: rr(0.4, 1.4), crackG: rr(0.3, 1.6), blow: rr(0, 0.25), loose: rr(0.03, 0.3), hop: rr(0.6, 2.5), floatUp: one([0, 0, rr(0.3, 1)]), flood: Math.random() < 0.25 ? rr(0.25, 0.6) : 0, sprout: one([0, 0, rr(0.25, 0.65)]), wild: Math.random() < 0.25 ? rr(0.7, 1.8) : 0, mixA: hsl(h, 0.6, 0.12), mixB: hsl((h + 0.1) % 1, 0.7, 0.7) });
  } else Object.assign(o, { colorBy: 0, marks: one([1, 1, 2, 3, 4, 4, 0]), markCol: Math.random() < 0.7 ? hsl((h + 0.5) % 1, 0.6, 0.06) : hsl((h + 0.5) % 1, 0.8, 0.75), markS: rr(0.6, 1.7), markE: rr(0.1, 0.6), whorl: rr(0, 1.3), whorlR: rr(2, 5), keyAng: rr(20, 160), furrow: rr(0.4, 2.5), trail: rr(0.2, 0.7), wander: rr(0.7, 1.8), flood: Math.random() < 0.15 ? rr(0.25, 0.5) : 0, soil: Math.random() < 0.3 ? rr(0.2, 0.5) : 0, wild: Math.random() < 0.2 ? rr(0.6, 1.5) : 0, hairLen: rr(0.35, 1.3), lenVar: rr(0.3, 0.8), lift: rr(0.3, 1), lean: rr(0.6, 1.8), comb: rr(0, 360), swirl: rr(0.3, 1.6), droop: rr(0, 0.7), mess: rr(0.1, 0.6), frizz: rr(0, 0.5), clump: rr(0, 0.7), hillH: rr(0.4, 1.3), hillFreq: rr(0.35, 0.7), ridge: rr(0, 0.4) });
  kit.setAll(o);
}

/* ---------------- kit ---------------- */
kit = window.SnickerKit.create({
  app: APP, version: VERSION, viewer: canvas, sections: sections(act), presets,
  about: 'Six elements made of strands, grains and waves, and what happens when they meet. Silk ties itself into knots, rings and braids with light running along the threads, and can burn away and weave itself again. Fur grows stripes, spots and mazes and parts behind a wandering point. Fire burns on coals or walks across the land. Dirt cracks, glows and sprouts. Water carries threads of light, floods the land, mirrors what is above it and freezes. Storms twist over land or sea. <b>Lightning flashes:</b> it is off in most scenes, and set by Mix → Lightning. Every motion returns to its start after one Loop length, so recorded video repeats without a seam.<br><br>Created with help from Claude AI',
  actions: { open: act.photo, random: surprise, reset: () => { phase = 0; dirty = true; }, shelf: window.SnickerShelf ? () => shelfBtn.click() : null },
  export: {
    maxSize: 8192, render: (w, h, mime, q) => still(w, h, mime, q),
    extra: [{ label: 'Record MP4', run: (o) => record('mp4', o) }, { label: 'Record WebM', run: (o) => record('webm', o) }]
  },
  keys: [['Drag the ring', 'Move the hidden point that parts, pushes and kicks things. It never shows in exports'], ['Drag elsewhere', 'Orbit · Shift or right button pans · wheel zooms'], ['Double-click', 'Put the point there'], ['Space', 'Play / pause'], ['Touch', 'One finger orbits or moves the ring, pinch zooms, two fingers pan']],
  onChange: (id, v) => {
    dirty = true; if (!kit) return;
    changed.add(id); if (changed.size === 1) queueMicrotask(() => { const only = changed.size === 1 && changed.has('mode'); changed.clear(); if (only) swapLook(V.mode); else lastMode = V.mode; });
    if (['mode', 'sprout', 'wild', 'soil', 'coals', 'flood', 'pool'].includes(id)) showMode();
    if (id === 'scrub' && !scrubbing) phase = v * TAU;
    if (id === 'grad' && v && V.colorMode !== 'grad') kit.set('colorMode', 'grad');
    if (id === 'colorMode' && v === 'photo' && R && !R.photo) kit.toast('Open a photo to color the strands with it (Open, or Color → Open a photo)');
  }
});
V = kit.values;
let scrubbing = false;
function showMode() {                                       // only the sections that matter now
  const m = V.mode, land = m === 'fur' || m === 'dirt', pool = V.pool && (m === 'silk' || m === 'fire' || m === 'storm');
  const on = { silk: m === 'silk', fur: m === 'fur' || (m === 'dirt' && V.sprout > 0), fire: m === 'fire' || ((land || m === 'water') && V.wild > 0), dirt: m === 'dirt' || (m === 'fur' && V.soil > 0) || (m === 'fire' && V.coals > 0 && !pool) || (m === 'storm' && !pool),
    water: m === 'water' || pool || (land && V.flood > 0), storm: m === 'storm', ground: land || (m === 'storm' && !pool) };
  for (const k in on) kit.setSectionHidden(k, !on[k]);
}
showMode();
// Each element wants its own light, camera, color and dust. Switching by hand keeps a set for each and swaps them.
const looks = {}, baseOf = (m) => presets.find((p) => p.name === BASE[m]).values;
const shared = [...new Set(Object.keys(BASE).flatMap((m) => Object.keys(baseOf(m))))].filter((k) => k !== 'mode');
const grabLook = () => Object.fromEntries(shared.map((k) => [k, V[k]])), factory = grabLook(); let lastMode = V.mode;
function swapLook(to) { looks[lastMode] = grabLook(); lastMode = to; const v = looks[to] || { ...factory, ...baseOf(to) }; delete v.mode; kit.setAll(v); }

try { R = new Renderer(canvas); } catch (e) { say(e.message); throw e; }
if (!R.hdr) kit.toast('This device can’t draw in high precision, so faint threads may band.');
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
canvas.addEventListener('webglcontextrestored', () => { lost = false; R.init(); dirty = true; });
let lost = false;

const gradNow = () => (V.colorMode === 'grad' && V.grad) || { name: 'two', stops: [[0, V.colA], [1, V.colB]] };
function paint(w, h, P, share, snd) {
  const g = gradNow();
  R.draw(V, { w, h, P, n: share, frame: frameNo, snd, stops: g.stops, lut: (stops) => new Uint8Array(window.SnickerKit.gradLut({ name: 'x', stops }, 256).buffer) });
}

/* ---------------- loop ---------------- */
let cssW = 1, cssH = 1, share = 1, slow = 0, quick = 0, ceiling = 1, last = performance.now();
const measureView = () => { const r = kit.view.getBoundingClientRect(); cssW = Math.max(1, r.width); cssH = Math.max(1, r.height); dirty = true; };
new ResizeObserver(measureView).observe(kit.view); measureView();
function viewSize() { const s = Math.min(devicePixelRatio || 1, 2) * V.res, k = Math.min(1, R.maxSize / Math.max(cssW * s, cssH * s)); return [Math.max(2, Math.round(cssW * s * k)), Math.max(2, Math.round(cssH * s * k))]; }
function tick(now) {
  requestAnimationFrame(tick);
  const raw = now - last; last = now; if (busy || lost || document.hidden) return;
  if (ring.classList.contains('on')) placeRing();
  const live = V.play || sound.kind;
  if (V.auto && live && raw < 1000) {                      // too slow for a while: draw fewer strands. Fast again: try more, but not past a share that was slow
    slow = raw > 42 ? slow + 1 : Math.max(0, slow - 2); quick = raw < 22 ? quick + 1 : 0;
    if (slow > 14 && share > 0.12) { ceiling = Math.max(0.12, share * 0.85); share = Math.max(0.12, share * 0.7); slow = -12; }
    else if (quick > 150 && share < ceiling) { share = Math.min(ceiling, share * 1.2); quick = 0; }
  } else if (!V.auto) { share = 1; ceiling = 1; }
  if (V.play) { phase = (phase + Math.min(raw, 100) / 1000 / V.loop * TAU) % TAU; if (frameNo % 8 === 0) { scrubbing = true; kit.set('scrub', phase / TAU, { silent: true }); scrubbing = false; } dirty = true; }
  if (sound.kind) { sound.read(); dirty = true; }
  if (!dirty) return;
  dirty = false; frameNo++;
  try { const [w, h] = viewSize(); paint(w, h, phase, V.play || pts.size ? share : 1, sound.now); } catch (e) {
    if (R.gl.isContextLost()) { lost = true; return; }           // the browser took the graphics away; the restore event starts it again
    console.error(e); kit.toast(e.message); if (V.res > 0.5) kit.set('res', 0.5); else kit.set('play', false);
  }
}

/* ---------------- export ---------------- */
async function still(w, h, mime, q) {
  const k = Math.min(1, R.maxSize / Math.max(w, h)); busy = true;
  try { paint(Math.round(w * k), Math.round(h * k), phase, 1, sound.now); return await new Promise((res) => canvas.toBlob(res, mime, q)); }
  finally { busy = false; dirty = true; }
}
const bar = document.getElementById('rec'), barText = bar.querySelector('span'); let stopRec = false; bar.querySelector('button').onclick = () => { stopRec = true; };
async function record(fmt, o) {
  if (busy) return; if (!canRecord(fmt)) { kit.toast('This browser can’t record ' + fmt.toUpperCase() + '.'); return; }
  const k = Math.min(1, 3840 / Math.max(o.w, o.h), R.maxSize / Math.max(o.w, o.h)), w = Math.round(o.w * k) & ~1, h = Math.round(o.h * k) & ~1;
  const per = Math.max(2, Math.round(V.loop * V.fps)), count = per * V.laps, start = phase, from = sound.kind === 'file' ? 0 : null;
  busy = true; stopRec = false; bar.hidden = false;
  try {
    const out = await encodeVideos({ formats: [fmt], w, h, fps: V.fps, count, canvas,
      drawFrame: (i) => { frameNo = i; paint(w, h, (start + i / per * TAU) % TAU, 1, from == null ? undefined : sound.at(from + i / V.fps)); },
      onProgress: (i) => { barText.textContent = 'Recording ' + w + ' × ' + h + ' ' + fmt.toUpperCase() + ' · ' + Math.floor(i / count * 100) + '%'; }, cancelled: () => stopRec });
    if (!out) kit.toast('Recording canceled');
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(out[fmt]); a.download = APP + '.' + fmt; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 8000); kit.toast('Saved ' + (count / V.fps).toFixed(1) + ' s of ' + fmt.toUpperCase()); }
  } catch (e) { kit.toast('Recording failed: ' + e.message); }
  finally { busy = false; bar.hidden = true; dirty = true; }
}

/* ---------------- view interaction ---------------- */
// The point is invisible in the picture. A ring marks it while the pointer is at work in the view.
const ring = document.getElementById('ring'); let ringT = 0;
function showRing(ms) { ringT = performance.now() + (ms || 1600); placeRing(); }
function placeRing() {
  const on = !busy && V.lightOn && performance.now() < ringT; ring.classList.toggle('on', on); if (!on) return;
  const s = sceneNow(), q = project(s.cam, s.L), r = canvas.getBoundingClientRect(), x = r.left + q[0] * r.width, y = r.top + (1 - q[1]) * r.height;
  if (q[2] <= 0 || x < r.left || x > r.right || y < r.top || y > r.bottom) { ring.classList.remove('on'); return; }
  ring.style.transform = `translate(${x}px, ${y}px)`; ring.classList.toggle('grab', grab === 'light');
}
const pts = new Map(); let grab = null, lastTap = 0, tapAt = [0, 0];
const uv = (x, y) => { const r = canvas.getBoundingClientRect(); return [(x - r.left) / r.width, 1 - (y - r.top) / r.height]; };
const sceneNow = () => R.scene(V, phase, cssW / cssH);
function lightTo(x, y) {
  const s = sceneNow(), [u, v] = uv(x, y), d = ray(s.cam, u, v), e = s.cam.eye; let p;
  const off = [s.L[0] - V.lx, s.L[1] - V.ly, s.L[2] - V.lz];
  if (onLand(V.mode)) {                                     // over ground or water: walk the ray down to the height the light floats at
    let t = 0.1, prev = 0.1, hit = false;
    for (; t < 40; prev = t, t += 0.04 + t * 0.01) if (e[1] + d[1] * t < floorAt(e[0] + d[0] * t, e[2] + d[2] * t, V, phase, s.sd) + V.lh) { hit = true; break; }
    if (!hit) return;
    let a = prev, b = t; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (e[1] + d[1] * m < floorAt(e[0] + d[0] * m, e[2] + d[2] * m, V, phase, s.sd) + V.lh) b = m; else a = m; }
    p = [e[0] + d[0] * b, 0, e[2] + d[2] * b];
  } else {
    const f = s.cam.f, w = (s.L[0] - e[0]) * f[0] + (s.L[1] - e[1]) * f[1] + (s.L[2] - e[2]) * f[2], t = Math.max(0.3, w) / (d[0] * f[0] + d[1] * f[1] + d[2] * f[2]);
    p = [0, 1, 2].map((i) => e[i] + d[i] * t); kit.set('ly', p[1] - off[1]);
  }
  kit.set('lx', p[0] - off[0]); kit.set('lz', p[2] - off[2]); if (!V.lightOn) kit.set('lightOn', true);
}
function nearLight(x, y, touch) {
  if (!V.lightOn) return false; const s = sceneNow(), q = project(s.cam, s.L), r = canvas.getBoundingClientRect();
  return q[2] > 0 && Math.hypot(r.left + q[0] * r.width - x, r.top + (1 - q[1]) * r.height - y) < (touch ? 44 : 30);
}
function orbit(dx, dy) { kit.set('yaw', ((V.yaw - dx * 0.35) % 360 + 360) % 360); kit.set('pitch', V.pitch + dy * 0.25); }
function pan(dx, dy) { const c = sceneNow().cam, k = 2 * V.dist / c.F / cssH; ['tx', 'ty', 'tz'].forEach((id, i) => kit.set(id, V[id] - c.r[i] * dx * k + c.u[i] * dy * k)); }
const zoom = (f) => kit.set('dist', V.dist * f);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
  showRing(3000); if (pts.size > 1) { grab = 'two'; return; }
  const touch = e.pointerType !== 'mouse', now = performance.now();
  if (touch && now - lastTap < 320 && Math.hypot(e.clientX - tapAt[0], e.clientY - tapAt[1]) < 30) { lastTap = 0; lightTo(e.clientX, e.clientY); grab = 'light'; return; }
  if (touch) { lastTap = now; tapAt = [e.clientX, e.clientY]; }
  grab = e.button === 2 || e.shiftKey ? 'pan' : nearLight(e.clientX, e.clientY, touch) ? 'light' : 'orbit';
});
canvas.addEventListener('pointermove', (e) => {
  showRing(); const p = pts.get(e.pointerId);
  if (!p) { canvas.style.cursor = nearLight(e.clientX, e.clientY, false) ? 'move' : 'grab'; return; }
  const dx = e.clientX - p[0], dy = e.clientY - p[1];
  if (pts.size === 2) {
    const o = [...pts].find(([id]) => id !== e.pointerId)[1], d0 = Math.hypot(p[0] - o[0], p[1] - o[1]), d1 = Math.hypot(e.clientX - o[0], e.clientY - o[1]);
    if (d0 > 5 && d1 > 5) zoom(d0 / d1); pan(dx / 2, dy / 2);
  } else if (grab === 'light') lightTo(e.clientX, e.clientY); else if (grab === 'pan') pan(dx, dy); else if (grab === 'orbit') orbit(dx, dy);
  p[0] = e.clientX; p[1] = e.clientY;
});
const up = (e) => { if (!pts.delete(e.pointerId)) return; if (pts.size === 0) { grab = null; kit.commit(); dirty = true; } };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('dblclick', (e) => { if (e.pointerType && e.pointerType !== 'mouse') return; lightTo(e.clientX, e.clientY); kit.commit(); });
let wheelT = 0;
canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(e.deltaY * (e.deltaMode ? 0.05 : 0.0012))); clearTimeout(wheelT); wheelT = setTimeout(() => kit.commit(), 350); }, { passive: false });
addEventListener('keydown', (e) => { if (e.code !== 'Space' || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target.tagName) || e.target.isContentEditable) return; e.preventDefault(); kit.set('play', !V.play); kit.commit(); });

/* ---------------- shelf ---------------- */
const shelfBtn = document.createElement('button'); shelfBtn.hidden = true; document.body.append(shelfBtn);
if (window.SnickerShelf) window.SnickerShelf.mount({ app: APP, button: shelfBtn, getImage: () => { const [w, h] = viewSize(); return still(w, h, 'image/png'); }, onImage: (f) => loadPhoto(f) });

showRing(4000);
window.elea = { kit, R, paint, record, still, get share() { return share; }, set phase(p) { phase = p; dirty = true; }, get phase() { return phase; } };
requestAnimationFrame(tick);
