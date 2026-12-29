// Elea-mental — silk, fur, fire, dirt, water and storm that grow into, burn and light each other.
// MIT License, Copyright (c) 2026 Brad Stefanov (snicker02)
import { Renderer } from './engine/renderer.js?v=0.4.1';
import { sections } from './engine/params.js?v=0.4.1';
import { presets, BASE } from './engine/presets.js?v=0.4.1';
import { Sound } from './engine/audio.js?v=0.4.1';
import { encodeVideos, canRecord } from './engine/video.js?v=0.4.1';
import { ray, project } from './engine/strands.js?v=0.4.1';
import { floorAt, onLand } from './engine/ground.js?v=0.4.1';
import { randomLook, evolveLook, DEF, NOT_LOOK } from './engine/random.js?v=0.4.1';
import { h, buildBar, Gallery, MutationGrid, look, apart } from './ui/simple.js?v=0.4.1';

const VERSION = '0.4.1', APP = 'Elea-mental', TAU = Math.PI * 2;
const say = (t) => { const d = document.createElement('p'); d.className = 'fatal'; d.textContent = t; document.body.append(d); };
if (!window.SnickerKit) { say('The shared controls (snicker-kit.js) did not load. Check the connection and reload.'); throw new Error('snicker-kit.js not loaded'); }

const canvas = document.createElement('canvas'); canvas.className = 'elea-view';
const sound = new Sound();
const pick = (accept, fn) => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => i.files[0] && fn(i.files[0]); i.click(); };
const changed = new Set();
let kit, V, R, gallery, grid, phase = 0, dirty = true, busy = false, frameNo = 0;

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

/* ---------------- looks: loading one, changing one a little ---------------- */
const VIEW = ['yaw', 'pitch', 'dist', 'fov', 'camRoll', 'tx', 'ty', 'tz', 'focus'];
const lookNow = () => { const o = {}; for (const k in DEF) if (!NOT_LOOK.includes(k)) o[k] = V[k]; return o; };
let calm = false, stopped = 0, warned = false, view0 = null, scene = 'Trefoil';
try { calm = localStorage.getItem('elea.calm') === '1'; } catch (e) { /* private mode */ }
// every look the picture's own buttons load comes through here: with Lightning switched off it stays off
function load(o, home) {
  o = { ...o }; if (home === true) stepBack(o); stopped = 0; if (calm && o.bolt > 0) { stopped = o.bolt; o.bolt = 0; }
  kit.setAll(o); if (home) view0 = Object.fromEntries(VIEW.map((k) => [k, V[k]]));
  if (V.bolt > 0 && V.mode !== 'silk' && !warned && document.body.matches('.sk-simple, .sk-mysetup')) { warned = true; kit.toast('This scene has lightning flashes. The Lightning button turns them off.'); }
  syncBar();
}
// an upright phone is narrower than the scenes were framed for: silk is seen from further away there, so it fits
function stepBack(o) { const a = cssW / cssH; if ((o.mode || V.mode) === 'silk' && a < 0.9 && o.dist) o.dist = Math.min(30, o.dist * Math.min(1.8, 0.95 / a)); }
const surprise = () => { scene = null; load(randomLook(V.mode)); };
function lightning() {
  if (V.bolt > 0) { stopped = V.bolt; calm = true; kit.set('bolt', 0); } else { calm = false; kit.set('bolt', stopped || 1); stopped = 0; }
  kit.commit(); try { localStorage.setItem('elea.calm', calm ? '1' : '0'); } catch (e) { /* private mode */ } syncBar();
}
// a small, quick drawing of a look, to see whether it is worth showing
const probe = h('canvas'), sketch = (o, cv, w, hh) => { cv.width = w; cv.height = hh; paint(w, hh, phase, 0.35, undefined, { ...V, ...o }); cv.getContext('2d').drawImage(canvas, 0, 0, w, hh); return look(cv); };
const worth = (a, b) => a.off >= Math.min(0.05, b.off * 0.5) && a.mean < 0.85 && a.hot < Math.max(0.35, b.hot * 1.5) && apart(a, b) > 0.012;
function evolve() {
  if (busy || lost) return; const cur = lookNow(), was = sketch(cur, probe, 160, 100); let o;
  for (let i = 0; i < 6; i++) { o = evolveLook(cur, 0.4 + i * 0.05); if (worth(sketch(o, probe, 160, 100), was)) break; }
  dirty = true; load(o);
}

/* ---------------- kit ---------------- */
const saveSize = () => { const k = Math.min(R.maxSize, 2560) / Math.max(cssW, cssH); return [Math.round(cssW * k), Math.round(cssH * k)]; };
const secs = sections(act); secs[0].params.splice(3, 0, { id: 'gridBtn', label: 'Mutation grid…', icon: 'layers', wide: true, keys: 'evolve variations more like this breed', tip: 'This look with 8 or 15 changed copies of it: click one to breed from it', run: () => grid.open() });
const ELEMENTS = secs[0].params[0].options;
const strip = h('div', { class: 'sb-strip', role: 'group', 'aria-label': 'Element' }, ELEMENTS.map((o) => h('button', { type: 'button', 'data-el': o.value, text: o.label, onclick: () => { if (V.mode !== o.value) { scene = null; swapLook(o.value); } } })));
const slot = document.createDocumentFragment();
const { bar: sbar, btn: B } = buildBar(slot, [
  ['scenes', 'pictures', 'Scenes', 'Pick a scene by its picture', () => gallery.open()],
  ['more', 'more', 'More like this', 'See eight variations of this and pick the one you like', () => grid.open(true)],
  ['evolve', 'evolve', 'Evolve', 'Change this a little', evolve],
  ['surprise', 'surprise', 'Surprise me', 'A brand-new look for this element', surprise],
  ['bolt', 'bolt', 'Lightning', 'Lightning flashes on or off', lightning],
  ['view', 'view', 'Reset view', 'Go back to where this scene started', () => { kit.setAll(view0); syncBar(); }]
]);
const OP = 'On the picture', levels = {
  simple: ['top.undo', 'top.export', 'bar.elements', 'bar.scenes', 'bar.more', 'bar.evolve', 'bar.surprise', 'bar.bolt', 'bar.view'],
  labels: { export: 'Save' },
  save: async (k) => { if (busy) return; k.toast('Saving…'); try { const [w, hh] = saveSize(), b = await still(w, hh, 'image/png'), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = APP + '.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 8000); k.toast('Saved ' + w + ' × ' + hh); } catch (e) { k.toast('Not saved: ' + e.message); } },
  items: [
    { id: 'bar.elements', label: 'Elements', group: OP, tip: 'Silk, fur, fire, dirt, water, storm', els: [strip] },
    { id: 'bar.scenes', label: 'Scenes', group: OP, tip: 'Every scene as a picture', els: [B.scenes] },
    { id: 'bar.more', label: 'More like this', group: OP, tip: 'Eight variations to pick from', els: [B.more] },
    { id: 'bar.evolve', label: 'Evolve', group: OP, tip: 'Change it a little', els: [B.evolve] },
    { id: 'bar.surprise', label: 'Surprise me', group: OP, tip: 'A brand-new look', els: [B.surprise] },
    { id: 'bar.bolt', label: 'Lightning', group: OP, tip: 'Turns flashes off. Shows in scenes that have them', els: [B.bolt] },
    { id: 'bar.view', label: 'Reset view', group: OP, tip: 'Shows once you have moved', els: [B.view] }
  ],
  note: false   // every scene sets dozens of values: "hidden in use" would always be on
};
kit = window.SnickerKit.create({
  app: APP, version: VERSION, viewer: canvas, sections: secs, presets, levels,
  about: 'Six elements made of strands, grains and waves, and what happens when they meet. Silk ties itself into knots, rings and braids with light running along the threads, and can burn away and weave itself again. Fur grows stripes, spots and mazes and parts behind a wandering point. Fire burns on coals or walks across the land. Dirt cracks, glows and sprouts. Water carries threads of light, floods the land, mirrors what is above it and freezes. Storms twist over land or sea. <b>Lightning flashes:</b> it is off in most scenes, and set by Mix → Lightning. Every motion returns to its start after one Loop length, so recorded video repeats without a seam.<br><br>Created with help from Claude AI',
  actions: { open: act.photo, random: surprise, reset: () => { phase = 0; dirty = true; }, shelf: window.SnickerShelf ? () => shelfBtn.click() : null },
  export: {
    maxSize: 8192, render: (w, h, mime, q) => still(w, h, mime, q),
    extra: [{ label: 'Record MP4', run: (o) => record('mp4', o) }, { label: 'Record WebM', run: (o) => record('webm', o) }]
  },
  keys: [['Drag the ring', 'Move the hidden point that parts, pushes and kicks things. It never shows in exports'], ['Drag elsewhere', 'Orbit · Shift or right button pans · wheel zooms'], ['Double-click', 'Put the point there'], ['Space', 'Play / pause'], ['Touch', 'One finger orbits or moves the ring, pinch zooms, two fingers pan']],
  onChange: (id, v) => {
    dirty = true; if (!kit) return;
    changed.add(id); if (changed.size === 1) queueMicrotask(() => { const only = changed.size === 1 && changed.has('mode'), many = changed.size > 6; changed.clear(); if (only) swapLook(V.mode); else lastMode = V.mode; if (many && kit.level === 'full') view0 = Object.fromEntries(VIEW.map((k) => [k, V[k]])); syncBar(); });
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
function swapLook(to) { looks[lastMode] = grabLook(); lastMode = to; const kept = looks[to]; load({ ...(kept || { ...factory, ...baseOf(to) }), mode: to }, kept ? 'kept' : true); }

try { R = new Renderer(canvas); } catch (e) { say(e.message); throw e; }
if (!R.hdr) kit.toast('This device can’t draw in high precision, so faint threads may band.');
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
canvas.addEventListener('webglcontextrestored', () => { lost = false; R.init(); dirty = true; });
let lost = false;

const gradOf = (v) => (v.colorMode === 'grad' && v.grad) || { name: 'two', stops: [[0, v.colA], [1, v.colB]] };
function paint(w, h, P, share, snd, v = V) {
  const g = gradOf(v);
  R.draw(v, { w, h, P, n: share, frame: frameNo, snd, stops: g.stops, lut: (stops) => new Uint8Array(window.SnickerKit.gradLut({ name: 'x', stops }, 256).buffer) });
}

/* ---------------- loop ---------------- */
let cssW = 1, cssH = 1, share = 1, slow = 0, quick = 0, ceiling = 1, last = performance.now();
const measureView = () => { const r = kit.view.getBoundingClientRect(); cssW = Math.max(1, r.width); cssH = Math.max(1, r.height); dirty = true; };
new ResizeObserver(measureView).observe(kit.view); measureView();
function viewSize() { const s = Math.min(devicePixelRatio || 1, 2) * V.res, k = Math.min(1, R.maxSize / Math.max(cssW * s, cssH * s)); return [Math.max(2, Math.round(cssW * s * k)), Math.max(2, Math.round(cssH * s * k))]; }
function tick(now) {
  requestAnimationFrame(tick);
  const raw = now - last; last = now; if (busy || lost || document.hidden || grid.isOpen) return;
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
    let audio = null; if (from != null) { barText.textContent = 'Preparing the sound…'; audio = await sound.clip(count / V.fps); }
    const out = await encodeVideos({ formats: [fmt], w, h, fps: V.fps, count, canvas, audio,
      drawFrame: (i) => { frameNo = i; paint(w, h, (start + i / per * TAU) % TAU, 1, from == null ? undefined : sound.at(from + i / V.fps)); },
      onProgress: (i) => { barText.textContent = 'Recording ' + w + ' × ' + h + ' ' + fmt.toUpperCase() + ' · ' + Math.floor(i / count * 100) + '%'; }, cancelled: () => stopRec });
    if (!out) kit.toast('Recording canceled');
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(out[fmt]); a.download = APP + '.' + fmt; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 8000); 
      const got = out.sound[fmt], note = audio ? (got === '' ? '. No sound: this browser can’t encode it. Chrome or Edge can' : got === 'opus' && fmt === 'mp4' ? ' with sound (Opus: this browser has no AAC, so some players may stay silent)' : ' with sound') : sound.kind === 'mic' ? '. The microphone is not recorded' : '';
      kit.toast('Saved ' + (count / V.fps).toFixed(1) + ' s of ' + fmt.toUpperCase() + note); }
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

/* ---------------- the controls on the picture ---------------- */
kit.view.append(slot, strip);
function syncBar() {
  if (!view0 || !kit) return;
  for (const b of strip.children) { const on = b.dataset.el === V.mode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
  B.view.hidden = !VIEW.some((k) => Math.abs(V[k] - view0[k]) > 1e-6);
  B.bolt.hidden = V.mode === 'silk' || !(V.bolt > 0 || stopped > 0); B.bolt.classList.toggle('on', V.bolt > 0); B.bolt.setAttribute('aria-pressed', String(V.bolt > 0));
}
const START = Object.fromEntries(Object.entries(DEF).filter(([k]) => !NOT_LOOK.includes(k)).map(([k, p]) => [k, p.value]));   // a scene is laid over the defaults
const fileOf = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
gallery = new Gallery({ host: kit.view, title: 'Scenes', version: VERSION, current: () => scene,
  groups: () => ELEMENTS.map((e) => [e.label, presets.filter((p) => (p.values.mode || 'silk') === e.value).map((p) => ({ key: p.name, name: p.name, file: fileOf(p.name) }))]),
  onPick: (name) => { scene = name; const v = presets.find((p) => p.name === name).values; load({ ...START, ...v }, true); if (v.loop) kit.set('loop', v.loop, { silent: true }); phase = 0; } });
grid = new MutationGrid({ host: kit.view, aspect: () => cssW / cssH, parent: lookNow, breed: (o, s) => evolveLook(o, s), apply: (o) => { scene = null; load(o); },
  begin: () => {}, end: () => { dirty = true; },
  frame: (tiles, me) => {                                      // one tile a frame, yours first
    if (lost) return; const mine = tiles.find((t) => t.mine), t = mine.done ? tiles.find((x) => !x.done) : mine; if (!t) return;
    t.seen = sketch(t.look, t.cv, me.tw, me.th);
    if (!t.mine && t.tries < 5 && !worth(t.seen, mine.seen)) { me.again(t); return; }
    t.done = true; me.ready(t);
  } });
if (kit.level === 'simple') { const o = { dist: V.dist }; stepBack(o); kit.set('dist', o.dist); kit.resetHistory(); }
view0 = Object.fromEntries(VIEW.map((k) => [k, V[k]])); syncBar();
const tipEl = h('p', { class: 'sb-hint', text: 'Drag the ring to stir it. Drag anywhere else to look around.' }); kit.view.append(tipEl);
canvas.addEventListener('pointerdown', () => tipEl.remove(), { once: true }); (function wait() { setTimeout(() => (frameNo > 10 ? setTimeout(() => tipEl.remove(), 7000) : wait()), 300); })();   // seven seconds, counted once it is drawing

showRing(4000);
window.elea = { gallery, grid, presets, fileOf, START, DEF, load, evolve, lightning, lookNow, kit, R, paint, record, still, get share() { return share; }, set phase(p) { phase = p; dirty = true; }, get phase() { return phase; } };
requestAnimationFrame(tick);
