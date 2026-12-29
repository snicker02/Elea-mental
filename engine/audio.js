// Sound in: the microphone (live), or a sound file measured once on load so any moment can be looked up again,
// which keeps video export in step with it. MIT License, Copyright (c) 2026 Brad Stefanov (snicker02)
const RATE = 60, N = 1024;
const BANDS = [[30, 180], [250, 2200], [3500, 12000]];
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -2 * Math.PI / len, h = len >> 1;
    for (let k = 0; k < h; k++) { const c = Math.cos(a * k), s = Math.sin(a * k);
      for (let i = k; i < n; i += len) { const q = i + h, x = re[q] * c - im[q] * s, y = re[q] * s + im[q] * c; re[q] = re[i] - x; im[q] = im[i] - y; re[i] += x; im[i] += y; } }
  }
}
/** Loudness of the three bands, RATE times a second, each scaled so its loud moments reach about 1. */
export async function measure(data, rate, onStep) {
  const n = Math.max(1, Math.floor(data.length / rate * RATE)), out = [0, 1, 2].map(() => new Float32Array(n));
  const win = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)), re = new Float32Array(N), im = new Float32Array(N);
  for (let f = 0; f < n; f++) {
    const at = Math.floor(f / RATE * rate) - N / 2; im.fill(0);
    for (let i = 0; i < N; i++) re[i] = (data[at + i] || 0) * win[i];
    fft(re, im);
    BANDS.forEach(([lo, hi], b) => { let s = 0, c = 0; for (let k = Math.max(1, Math.floor(lo * N / rate)); k <= Math.min(N / 2 - 1, Math.ceil(hi * N / rate)); k++) { s += Math.hypot(re[k], im[k]); c++; } out[b][f] = c ? s / c : 0; });
    if (f % 400 === 399) { if (onStep) onStep(f / n); await new Promise((r) => setTimeout(r)); }
  }
  for (const e of out) {
    const top = Float32Array.from(e).sort()[Math.floor(n * 0.97)] || 0; let v = 0;
    for (let i = 0; i < n; i++) { const x = top > 1e-6 ? Math.min(1.3, e[i] / top) : 0; v = x > v ? v + (x - v) * 0.6 : v + (x - v) * 0.12; e[i] = v; }
  }
  return out;
}
export class Sound {
  constructor() { this.kind = ''; this.now = { bass: 0, mid: 0, high: 0 }; this.peak = [0.05, 0.05, 0.05]; }
  get ctx() { return this._c || (this._c = new (window.AudioContext || window.webkitAudioContext)()); }
  stop() {
    if (this.node) { try { this.node.stop && this.node.stop(); } catch (e) { /* already stopped */ } this.node.disconnect(); this.node = null; }
    if (this.stream) { this.stream.getTracks().forEach((t) => t.stop()); this.stream = null; }
    this.kind = ''; this.buf = null; this.now = { bass: 0, mid: 0, high: 0 };
  }
  async mic() {
    const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    this.stop(); this.stream = st; await this.ctx.resume();
    this.an = this.ctx.createAnalyser(); this.an.fftSize = 2048; this.an.smoothingTimeConstant = 0.5;
    this.node = this.ctx.createMediaStreamSource(st); this.node.connect(this.an); this.kind = 'mic'; this.bins = new Uint8Array(this.an.frequencyBinCount);
  }
  async file(f, onStep) {
    this.stop(); await this.ctx.resume();
    const b = await this.ctx.decodeAudioData(await f.arrayBuffer()), m = new Float32Array(b.length);
    for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) m[i] += d[i] / b.numberOfChannels; }
    this.env = await measure(m, b.sampleRate, onStep); this.dur = b.duration;
    this.node = this.ctx.createBufferSource(); this.node.buffer = b; this.node.loop = true; this.node.connect(this.ctx.destination); this.t0 = this.ctx.currentTime; this.node.start(); this.kind = 'file'; this.buf = b;
  }
  /** The first `seconds` of the file as it is heard (repeating if it is shorter), at 48 kHz, for a video's sound track. */
  async clip(seconds) {
    const n = Math.max(1, Math.round(seconds * 48000)), c = new OfflineAudioContext(Math.min(2, this.buf.numberOfChannels), n, 48000), s = c.createBufferSource(), g = c.createGain(), f = Math.min(0.4, seconds / 4);
    s.buffer = this.buf; s.loop = true; s.connect(g); g.connect(c.destination);
    if (Math.abs(seconds - this.dur) > 0.05) { g.gain.setValueAtTime(1, seconds - f); g.gain.linearRampToValueAtTime(0, seconds); }   // cut off mid-song: a short fade instead of a click
    s.start(); return c.startRendering();
  }
  /** Bands at `t` seconds into the file. */
  at(t) { const e = this.env, i = Math.floor((t % this.dur) * RATE) % e[0].length; return { bass: e[0][i], mid: e[1][i], high: e[2][i] }; }
  read() {
    if (this.kind === 'file') return (this.now = this.at(this.ctx.currentTime - this.t0));
    if (this.kind !== 'mic') return this.now;
    this.an.getByteFrequencyData(this.bins); const r = this.ctx.sampleRate / 2048;
    const v = BANDS.map(([lo, hi], b) => { let s = 0, c = 0; for (let k = Math.max(1, Math.floor(lo / r)); k <= hi / r; k++) { s += this.bins[k] / 255; c++; } s /= c; this.peak[b] = Math.max(this.peak[b] * 0.9985, s, 0.05); return s < 0.02 ? 0 : s / this.peak[b]; });
    const o = this.now, m = (a, x) => a + (x - a) * (x > a ? 0.6 : 0.12);
    return (this.now = { bass: m(o.bass, v[0]), mid: m(o.mid, v[1]), high: m(o.high, v[2]) });
  }
}
