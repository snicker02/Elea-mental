// Per-strand data and small vector helpers. MIT License, Copyright (c) 2026 Brad Stefanov (snicker02)
export function rng(seed) {
  let a = (seed * 2654435761 + 1013904223) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** One strip: `n` points along the strand, two vertices each. */
export function strip(n) {
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const s = i / (n - 1); a.set([s, -1, s, 1], i * 4); }
  return a;
}
/** Silk: [across -0.5..0.5, sheet, 0, 0 | r r r r]. Evenly spaced across each sheet, moved by `uneven`. */
export function silkData(count, sheets, uneven, seed) {
  const r = rng(seed), out = new Float32Array(count * 8), per = Math.ceil(count / sheets);
  for (let i = 0; i < count; i++) {
    const sh = i % sheets, j = (i / sheets) | 0, v = (j + 0.5 + (r() - 0.5) * uneven * 4) / per - 0.5;
    out.set([v, sh, 0, 0, r(), r(), r(), r()], i * 8);
  }
  return out;
}
/** Fur: [root x, root z, r, r | to clump centre x, z, clump r, r]. Any first part of the list covers the ground evenly. */
export function furData(count, clumps, seed) {
  const r = rng(seed), out = new Float32Array(count * 8), g = Math.max(2, Math.round(Math.sqrt(clumps)));
  const cx = new Float32Array(g * g), cz = new Float32Array(g * g), cr = new Float32Array(g * g);
  for (let i = 0; i < g * g; i++) { cx[i] = ((i % g) + r()) / g - 0.5; cz[i] = (((i / g) | 0) + r()) / g - 0.5; cr[i] = r(); }
  const warp = (q) => Math.sign(q) * Math.pow(Math.abs(q) * 2, 1.3) * 0.5;   // denser in the middle, where the camera looks
  const o1 = r(), o2 = r();
  for (let i = 0; i < count; i++) {
    const x = warp((i * 0.7548776662466927 + o1) % 1 - 0.5), z = warp((i * 0.5698402909980532 + o2) % 1 - 0.5);
    const gx = Math.min(g - 1, ((x + 0.5) * g) | 0), gz = Math.min(g - 1, ((z + 0.5) * g) | 0);
    let bd = 9, b = 0;
    for (let a = Math.max(0, gx - 1); a <= Math.min(g - 1, gx + 1); a++) for (let c = Math.max(0, gz - 1); c <= Math.min(g - 1, gz + 1); c++) {
      const k = c * g + a, d = (cx[k] - x) ** 2 + (cz[k] - z) ** 2; if (d < bd) { bd = d; b = k; }
    }
    out.set([x, z, r(), r(), cx[b] - x, cz[b] - z, cr[b], r()], i * 8);
  }
  return out;
}
/** Fire: [tongue x, z (-0.5..0.5), r, r | angle and radius inside the tongue, tongue r, r]. Any first part covers every tongue. */
export function fireData(count, tongues, seed) {
  const r = rng(seed + 31), out = new Float32Array(count * 8), t = [];
  for (let i = 0; i < tongues; i++) { const a = r() * 6.283, d = Math.pow(r(), 0.6) * 0.5; t.push([Math.cos(a) * d, Math.sin(a) * d, r()]); }
  for (let i = 0; i < count; i++) { const k = t[i % tongues]; out.set([k[0], k[1], r(), r(), r(), Math.sqrt(r()), k[2], r()], i * 8); }
  return out;
}
/** Dirt: the fur's even spread of roots with four random numbers in place of the clump. */
export function grainData(count, seed) { const o = furData(count, 4, seed), r = rng(seed + 5); for (let i = 0; i < count; i++) for (let k = 4; k < 8; k++) o[i * 8 + k] = r(); return o; }
/** Lightning: one main channel drawn three times, then branches [number, start 0..1, length, r | r r r r]. */
export function boltData(count, seed) { const r = rng(seed + 9), o = new Float32Array(count * 8); for (let i = 0; i < count; i++) o.set([i < 3 ? 0 : i - 2, 0.05 + 0.8 * r(), 0.10 + 0.35 * r() * r(), r(), r(), r(), r(), r()], i * 8); return o; }
export function dustData(count, seed) { const r = rng(seed + 77), o = new Float32Array(count * 8); for (let i = 0; i < o.length; i++) o[i] = r(); return o; }
/** Copy the first n strands of `src` ordered far to near along (dx, dz), so nearer hairs draw over farther ones. */
export function sortFur(src, n, dx, dz, out) {
  const B = 2048, head = new Int32Array(B + 1), key = new Uint16Array(n);
  const m = Math.abs(dx) + Math.abs(dz) || 1;
  for (let i = 0; i < n; i++) { const d = (src[i * 8] * dx + src[i * 8 + 1] * dz) / m; const k = Math.max(0, Math.min(B - 1, ((0.5 + d) * B) | 0)); key[i] = k; head[k + 1]++; }
  for (let i = 0; i < B; i++) head[i + 1] += head[i];
  for (let i = 0; i < n; i++) { const t = head[key[i]]++ * 8, s = i * 8; for (let q = 0; q < 8; q++) out[t + q] = src[s + q]; }
  return out;
}
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** Camera from orbit values: position, axes and the view-projection matrix (column-major). */
export function camera(eye, target, rollDeg, fovDeg, aspect) {
  const f = norm(sub(target, eye)); let r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
  const a = rollDeg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  [r, u] = [r.map((x, i) => x * c + u[i] * s), u.map((x, i) => x * c - r[i] * s)];
  const F = 1 / Math.tan(fovDeg * Math.PI / 360), n = 0.1, fa = 200;
  const A = (fa + n) / (n - fa), B = 2 * fa * n / (n - fa), sx = F / aspect;
  const tx = -dot(r, eye), ty = -dot(u, eye), tz = dot(f, eye);
  const vp = new Float32Array([
    sx * r[0], F * u[0], -A * f[0], f[0],
    sx * r[1], F * u[1], -A * f[1], f[1],
    sx * r[2], F * u[2], -A * f[2], f[2],
    sx * tx, F * ty, A * tz + B, -tz]);
  return { eye, f, r, u, F, aspect, vp };
}
export function project(cam, p) {
  const d = sub(p, cam.eye), w = dot(d, cam.f);
  return [dot(d, cam.r) * cam.F / cam.aspect / w * 0.5 + 0.5, dot(d, cam.u) * cam.F / w * 0.5 + 0.5, w];
}
/** Ray direction through view position (x, y), each 0..1 from the bottom left. */
export const ray = (cam, x, y) => norm([0, 1, 2].map((i) => cam.f[i] + cam.r[i] * (x * 2 - 1) * cam.aspect / cam.F + cam.u[i] * (y * 2 - 1) / cam.F));
