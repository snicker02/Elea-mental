// node tests/check.mjs   Settings, strand data, camera and video container checks that need no browser.
import assert from 'node:assert/strict';
import { sections } from '../engine/params.js';
import { presets, BASE } from '../engine/presets.js';
import { furData, silkData, sortFur, camera, project, ray } from '../engine/strands.js';
import { phases, groundHeight, walk, strike } from '../engine/ground.js';
import { measure } from '../engine/audio.js';
const P = {}; for (const s of sections({})) for (const p of s.params) if (p.id) { assert(!P[p.id], 'duplicate id ' + p.id); P[p.id] = p; if (p.min != null) assert(p.value >= p.min && p.value <= p.max, p.id); }
for (const q of presets) for (const [k, v] of Object.entries(q.values)) { assert(P[k], q.name + ': ' + k); if (P[k].min != null) assert(v >= P[k].min && v <= P[k].max, `${q.name}: ${k} = ${v}`); }
const f = furData(5000, 400, 3), o = sortFur(f, 5000, 0.3, -0.9, new Float32Array(f.length)); let prev = -9, a = 0, b = 0;
for (let i = 0; i < 5000; i++) { const d = (o[i * 8] * 0.3 - o[i * 8 + 1] * 0.9) / 1.2; assert(d >= prev - 0.001); prev = d; a += f[i * 8 + 2]; b += o[i * 8 + 2]; assert(Math.abs(f[i * 8]) <= 0.5); }
assert(Math.abs(a - b) < 0.1); assert.equal(silkData(100, 3, 0.1, 1).length, 800);
const c = camera([1, 2, 5], [0, 0, 0], 10, 45, 1.6), pt = [0.3, -0.2, 0.4], q = project(c, pt);
const m = c.vp, cw = m[3] * pt[0] + m[7] * pt[1] + m[11] * pt[2] + m[15], cx = m[0] * pt[0] + m[4] * pt[1] + m[8] * pt[2] + m[12], cy = m[1] * pt[0] + m[5] * pt[1] + m[9] * pt[2] + m[13];
assert(Math.abs(cx / cw * 0.5 + 0.5 - q[0]) < 1e-5 && Math.abs(cy / cw * 0.5 + 0.5 - q[1]) < 1e-5);
const r = ray(c, q[0], q[1]), t = Math.hypot(...pt.map((x, i) => x - c.eye[i])); pt.forEach((x, i) => assert(Math.abs(c.eye[i] + r[i] * t - x) < 1e-6));
const V = Object.fromEntries(Object.values(P).map((p) => [p.id, p.value])), sd = phases(4);
assert(Math.abs(groundHeight(1, 2, V, 0, sd) - groundHeight(1, 2, V, 2 * Math.PI, sd)) < 1e-9);
const w0 = walk(0, 1.5), w1 = walk(2 * Math.PI, 1.5); assert(Math.hypot(w0[0] - w1[0], w0[1] - w1[1]) < 1e-9 && Math.hypot(...w0) < 1e-3);   // the walk closes, and starts at home
for (const m in BASE) { const b = presets.find((x) => x.name === BASE[m]); assert(b, m); assert((b.values.mode || 'silk') === m); }
// lightning: never more than 2.5 strikes a second, whatever the settings, and the loop closes
for (const [strikes, loop] of [[60, 3], [60, 16], [6, 16], [1, 3]]) { const Z = { ...V, strikes, loop, mode: 'storm' }; let n = 0, was = -1; for (let i = 0; i < 6000; i++) { const q = strike(Z, i / 6000 * 2 * Math.PI, sd); if (q.seed !== was) n++; was = q.seed; } assert(n / loop <= 2.5 + 1e-9, n + ' strikes in ' + loop + ' s'); assert.equal(strike(Z, 0, sd).seed, strike(Z, 2 * Math.PI, sd).seed); }
const sr = 44100, tone = Float32Array.from({ length: sr }, (_, i) => i < sr / 2 ? 0 : Math.sin(2 * Math.PI * 80 * i / sr)), e = await measure(tone, sr);
assert(e[0][10] < 0.1 && e[0][55] > 0.7);
// Surprise me and Evolve: every setting exists and stays inside its range, and what isn't part of a look is left alone
const { randomLook, evolveLook, NOT_LOOK, shiftHex, DEF } = await import('../engine/random.js');
const inside = (o, what) => { for (const [k, x] of Object.entries(o)) { const p = DEF[k]; assert(p, what + ': ' + k); if (p.min != null) assert(x >= p.min && x <= p.max && (!p.int || Number.isInteger(x)), `${what}: ${k} = ${x}`); else if (/^#/.test(String(p.value))) assert(/^#[0-9a-f]{6}$/.test(x), `${what}: ${k} = ${x}`); } };
assert(NOT_LOOK.every((k) => DEF[k]));
for (const m in BASE) { const base = { ...V, ...presets.find((x) => x.name === BASE[m]).values, mode: m }; let same = 0;
  for (let i = 0; i < 300; i++) { const r = randomLook(m); inside(r, 'random ' + m); assert(!NOT_LOOK.some((k) => k in r)); const e = evolveLook(base, i / 300); inside(e, 'evolve ' + m); assert(e.mode === m && NOT_LOOK.every((k) => e[k] === base[k])); if (JSON.stringify(e) === JSON.stringify(base)) same++; }
  assert(same < 30, m + ': evolve changes something'); }
assert.equal(shiftHex('#ff0000', 1 / 3), '#00ff00'); assert.equal(shiftHex('#808080', 0.4), '#808080');
// every scene in the gallery has its picture
const { existsSync } = await import('node:fs'); for (const p of presets) assert(existsSync(new URL('../thumbs/' + p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.jpg', import.meta.url)), 'no picture: ' + p.name);
console.log('all checks passed');
