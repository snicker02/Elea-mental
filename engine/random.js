// Random looks, and small changes to one. MIT License, Copyright (c) 2026 Brad Stefanov (snicker02)
import { sections } from './params.js?v=0.4.0';
/* ranges that tend to look good, not the full width of every slider */
const rr = (a, b) => a + Math.random() * (b - a), one = (a) => a[Math.floor(Math.random() * a.length)];
const hsl = (h, s, l) => { const f = (n) => { const k = (n + h * 12) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
/** A new look for one element: the settings to lay over the current ones. */
export function randomLook(mode) {
  const h = Math.random(), dh = one([0.08, 0.15, 0.33, 0.45, 0.55]), s = one([0.45, 0.7, 0.95]);
  const o = { seed: Math.floor(rr(0, 9999)), colorMode: 'two', colA: hsl(h, s, rr(0.2, 0.5)), colB: hsl((h + dh) % 1, s, rr(0.6, 0.85)), colorBy: one([0, 1, 2, 2, 3]), lCol: hsl(Math.random(), rr(0.7, 1), rr(0.52, 0.75)), keyAng: rr(0, 360), keyEl: rr(20, 70), bg: hsl(Math.random(), 0.4, rr(0.02, 0.06)) };
  if (mode === 'silk') {
    const form = one([0, 1, 1, 2, 3, 4, 4]), [p, q] = one([[2, 3], [3, 2], [2, 5], [3, 4], [3, 5], [5, 2], [4, 3], [5, 3]]);
    Object.assign(o, { form, knotP: p, knotQ: form === 4 ? one([5, 7, 8, 10]) : q, copies: form === 0 ? one([1, 3, 5, 6, 8]) : form === 1 ? one([1, 1, 1, 2, 3]) : 1, mirror: Math.random() < 0.7, sheets: form === 2 ? one([3, 4, 5, 6]) : form > 2 ? one([2, 3, 4]) : one([1, 2, 3]), length: form === 0 ? rr(7, 12) : form === 3 ? 13 : 11,
      sheetW: rr(1.6, 4), pinch: rr(0.1, 0.7), amp: rr(0.6, 1.3), waves: rr(0.4, 0.9), twist: rr(0, 3), fold: rr(0.2, 1.3), foldF: rr(0.45, 1.1), bunch: rr(0, 0.8), fray: rr(0, 0.12), grainy: rr(0, 0.4), pulse: one([0, rr(0.5, 2)]), pulseN: one([1, 2, 3]), pulseV: one([-4, -2, 2, 3, 5]), pulseL: rr(0.1, 0.8), burn: Math.random() < 0.25 ? rr(0.15, 0.5) : 0 });
  }
  else if (mode === 'fire') {
    const c = Math.random() < 0.55 ? rr(0, 0.07) : Math.random(), up = one([0.09, 0.14, -0.15]), at = (x) => ((c + up * x) % 1 + 1) % 1;
    Object.assign(o, { colorMode: 'grad', colorBy: 0, lCol: hsl(at(0.5), 1, 0.55), dustCol: hsl(at(0.7), 1, 0.6), grad: { name: 'Fire', stops: [[0, hsl(at(0), 0.9, 0.1)], [0.3, hsl(at(0.2), 0.95, 0.36)], [0.6, hsl(at(0.7), 1, 0.54)], [1, hsl(at(1.3), 1, 0.9)]] },
      tongues: Math.round(rr(12, 120)), fireH: rr(2.2, 5), tongueW: rr(0.2, 0.9), bedX: rr(0.8, 7), bedZ: rr(0.6, 2.5), gather: rr(0, 0.9), turb: rr(0.3, 1.2), turbF: rr(0.5, 1.5), curl: rr(-2, 2), breakup: rr(0.3, 1), flameW: rr(0.5, 2.5) });
  } else if (mode === 'water') {
    Object.assign(o, { colorBy: one([0, 0, 1, 2]), colA: hsl(h, 0.7, rr(0.05, 0.13)), colB: hsl((h + one([0, 0.08, 0.45])) % 1, 0.75, rr(0.68, 0.85)), keyAng: rr(225, 315), keyEl: rr(7, 35), waveH: rr(0.08, 0.6), waveF: rr(0.5, 1.4), waveV: one([3, 5, 7]), waveD: rr(0, 360), foam: rr(0, 0.9), ripple: rr(0.3, 1.2), wake: rr(0.4, 1.5), furrow: rr(0.4, 2.5), wander: rr(0.8, 2), trail: rr(0.25, 0.7),
      lines: Math.round(rr(3000, 18000)), lineL: rr(0.8, 4), lineC: rr(0.1, 1.2), lineV: one([-3, -1, 1, 2, 4]), freeze: Math.random() < 0.3 ? rr(0.3, 0.9) : 0, iceS: rr(0.6, 1.8), rain: Math.random() < 0.25 ? rr(0.2, 0.8) : 0, wild: Math.random() < 0.2 ? rr(0.8, 1.8) : 0 });
  } else if (mode === 'storm') {
    const a = h, c = (h + dh) % 1;
    Object.assign(o, { colorMode: 'grad', colorBy: one([0, 0, 1, 2]), grad: { name: 'Storm', stops: [[0, hsl(a, s * 0.7, rr(0.25, 0.75))], [0.45, hsl((a + c) / 2, s, 0.5)], [1, hsl(c, s, rr(0.55, 0.85))]] }, stormH: rr(4.5, 6.5), stormW: rr(0.9, 2.6), bend: rr(0.2, 1.5), arc: rr(0.5, 3), wisps: rr(0.03, 0.35), debris: rr(0, 0.2), spin: one([-22, -12, 10, 14, 20]), updraft: one([2, 4, 6]), windW: rr(0.25, 0.9),
      pool: Math.random() < 0.4, rain: Math.random() < 0.3 ? rr(0.2, 0.7) : 0, crack: one([0, 0, rr(0.3, 0.6)]), crackG: rr(0.5, 1.6), mixA: hsl(a, 0.3, 0.08), mixB: hsl(a, 0.3, 0.42), waterA: hsl(c, 0.6, 0.1), waterB: hsl(c, 0.6, 0.78) });
  } else if (mode === 'dirt') {
    const c = rr(0.02, 0.12), q = Math.random() < 0.7 ? rr(0.2, 0.45) : 0.06;
    Object.assign(o, { colA: hsl(c, q, rr(0.1, 0.22)), colB: hsl(c + 0.02, q, rr(0.45, 0.7)), keyAng: rr(5, 175), keyEl: rr(12, 45), hillH: rr(0.3, 1.6), hillFreq: rr(0.3, 0.8), ridge: rr(0, 0.7), rough: rr(0.2, 1.2), grainS: rr(1, 2.6), clods: rr(0.2, 2.5), crack: one([0, 0, rr(0.2, 0.8)]), crackS: rr(0.4, 1.4), crackG: rr(0.3, 1.6), blow: rr(0, 0.25), loose: rr(0.03, 0.3), hop: rr(0.6, 2.5), floatUp: one([0, 0, rr(0.3, 1)]), flood: Math.random() < 0.25 ? rr(0.25, 0.6) : 0, sprout: one([0, 0, rr(0.25, 0.65)]), wild: Math.random() < 0.25 ? rr(0.7, 1.8) : 0, mixA: hsl(h, 0.6, 0.12), mixB: hsl((h + 0.1) % 1, 0.7, 0.7) });
  } else Object.assign(o, { colorBy: 0, marks: one([1, 1, 2, 3, 4, 4, 0]), markCol: Math.random() < 0.7 ? hsl((h + 0.5) % 1, 0.6, 0.06) : hsl((h + 0.5) % 1, 0.8, 0.75), markS: rr(0.6, 1.7), markE: rr(0.1, 0.6), whorl: rr(0, 1.3), whorlR: rr(2, 5), keyAng: rr(20, 160), furrow: rr(0.4, 2.5), trail: rr(0.2, 0.7), wander: rr(0.7, 1.8), flood: Math.random() < 0.15 ? rr(0.25, 0.5) : 0, soil: Math.random() < 0.3 ? rr(0.2, 0.5) : 0, wild: Math.random() < 0.2 ? rr(0.6, 1.5) : 0, hairLen: rr(0.35, 1.3), lenVar: rr(0.3, 0.8), lift: rr(0.3, 1), lean: rr(0.6, 1.8), comb: rr(0, 360), swirl: rr(0.3, 1.6), droop: rr(0, 0.7), mess: rr(0.1, 0.6), frizz: rr(0, 0.5), clump: rr(0, 0.7), hillH: rr(0.4, 1.3), hillFreq: rr(0.35, 0.7), ridge: rr(0, 0.4) });
  return o;
}

/* ---------------- evolve ---------------- */
export const DEF = {}; for (const s of sections({})) for (const p of s.params) if (p.id && !p.run) DEF[p.id] = p;
/** Not part of a look: playback, preview, recording and sound settings. */
export const NOT_LOOK = ['play', 'scrub', 'loop', 'res', 'auto', 'fps', 'laps', 'sLight', 'sPush', 'sWave', 'sSpark'];
const FORM = ['form', 'knotP', 'knotQ', 'copies', 'mirror', 'sheets', 'length'];                       // silk's shape changes as a whole
const EXTRA = ['burn', 'freeze', 'rain', 'wild', 'crack', 'flood', 'soil', 'sprout', 'floatUp', 'pool'];   // things that are there or not
const HUES = ['colA', 'colB', 'markCol', 'lCol', 'mixA', 'mixB', 'waterA', 'waterB', 'dustCol'];
export function shiftHex(hex, dh, ds = 0, dl = 0) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2;
  const hue = d ? (mx === r ? (g - b) / d + 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) / 6 : 0, s = d ? d / (1 - Math.abs(2 * l - 1)) : 0, c = (x) => Math.max(0, Math.min(1, x));
  return hsl(((hue + dh) % 1 + 1) % 1, c(s + ds), c(l + dl));
}
/** The look v (every setting) with some of it changed. strength 0..1 */
export function evolveLook(v, strength) {
  const o = { ...v }, r = randomLook(v.mode), chance = (p) => Math.random() < p;
  if (v.mode === 'silk' && chance(0.3 * strength)) for (const k of FORM) o[k] = r[k];
  if (chance(0.35 * strength)) o.seed = r.seed;
  const dh = rr(-0.16, 0.16) * strength * 2;
  if (chance(0.7)) { for (const k of HUES) o[k] = shiftHex(v[k], dh + rr(-0.03, 0.03), rr(-0.08, 0.08) * strength, k === 'lCol' ? 0 : rr(-0.04, 0.04) * strength); if (v.grad) o.grad = { name: v.grad.name, stops: v.grad.stops.map(([t, c]) => [t, shiftHex(c, dh)]) }; }
  for (const k in r) {
    const p = DEF[k]; if (!p || k === 'seed' || k === 'bg' || FORM.includes(k) || typeof r[k] === 'object' || /^#/.test(String(r[k])) || k === 'colorMode') continue;
    if (EXTRA.includes(k)) { if (chance(0.15 * strength)) o[k] = r[k]; else if (typeof v[k] === 'number' && v[k] > 0) o[k] = v[k] * rr(1 - 0.5 * strength, 1 + 0.4 * strength); }
    else if (p.options) { if (chance(0.2 * strength)) o[k] = r[k]; }
    else if (typeof v[k] === 'number' && chance(0.65)) o[k] = v[k] + (r[k] - v[k]) * strength * rr(0.15, 0.9);
    if (p.min != null && typeof o[k] === 'number') { o[k] = Math.max(p.min, Math.min(p.max, o[k])); if (p.int) o[k] = Math.round(o[k]); }
  }
  return o;
}
