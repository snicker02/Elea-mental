// The fur's ground height, on the CPU: the same formula as GROUND in shaders.js (keep both in step), used to keep
// the light and the camera above the fur. MIT License, Copyright (c) 2026 Brad Stefanov (snicker02)
const { sin, cos, abs } = Math;
export function phases(seed) {
  const f = (k) => { const x = sin((seed + 1) * k) * 43758.5453; return (x - Math.floor(x)) * 6.2831853; };
  return [f(12.9898), f(78.233), f(37.719), f(93.989)];
}
export function groundHeight(x, z, V, P, sd) {
  const a = x * V.hillFreq, b = z * V.hillFreq;
  const wx = a + 0.55 * sin(b * 0.9 + sd[0] + V.roll * sin(P)), wy = b + 0.55 * sin(a * 0.8 + sd[1] + V.roll * cos(P));
  let h = 0.6 * sin(wx + sd[0]) * sin(wy * 0.9 + sd[1]) + 0.3 * sin(wx * 1.9 + wy * 1.3 + sd[2]);
  h = h + (0.55 - 1.5 * abs(h) - h) * V.ridge;
  h += V.rough * 0.16 * sin(wx * 3.7 - wy * 2.9 + sd[3]) * sin(wy * 4.3 + sd[0]);
  return h * V.hillH;
}
/** Where the point has walked to at angle `a` of its loop (walk in shaders.js), relative to its home. */
export const walk = (a, w) => [w * (sin(a) + 0.35 * sin(3 * a + 1) - 0.2945), w * (0.8 * cos(a) + 0.3 * cos(2 * a) - 1.1)];
const frac = (x) => x - Math.floor(x), rnd = (k, seed) => frac(sin(k * 127.1 + seed * 311.7 + 1.3) * 43758.5453);
/** Lightning at angle P of the loop: which strike, how bright, and where. Never more than 2.5 strikes a second. */
export function strike(V, P, sd) {
  const n = Math.max(1, Math.min(V.strikes, Math.floor(V.loop * 2.5))), t = (frac(P / 6.283185307179586) * n) % n, k = Math.floor(t), age = (t - k) * V.loop / n;
  const s = V.seed + k * 7.13, a = rnd(1, s) * 6.2832, d = V.mode === 'storm' ? V.stormW * (0.3 + 1.6 * rnd(2, s)) : 1 + 5.5 * rnd(2, s);
  return { seed: 1 + rnd(3, s) * 40, power: Math.min(1, age / 0.03) * Math.exp(-age * 4.5), x: d * Math.cos(a), z: d * Math.sin(a) - (V.mode === 'storm' ? 0 : 2.5), lean: [(rnd(4, s) - 0.5) * 3, (rnd(5, s) - 0.5) * 2] };
}
/** Height of a flooded land's water. */
export const floodLevel = (V) => V.hillH * (-0.95 + 1.5 * V.flood);
/** What the point floats over: ground, flood water or open water. */
export function floorAt(x, z, V, P, sd) {
  if (V.mode === 'water') return 0;
  if (V.mode === 'storm' && V.pool > 0) return 0;
  const h = groundHeight(x, z, V, P, sd); return (V.mode === 'fur' || V.mode === 'dirt') && V.flood > 0 ? Math.max(h, floodLevel(V)) : h;
}
/** Elements that lie on something, so the point moves over it rather than in open space. */
export const onLand = (m) => m === 'fur' || m === 'dirt' || m === 'water' || m === 'storm';
