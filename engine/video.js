// Frame-accurate video encoding: frames are rendered one by one (as slowly as they need),
// encoded with WebCodecs and written into an MP4 (H.264) or WebM (VP9 / VP8) container built here — no libraries.
// An AudioBuffer passed along becomes a sound track: AAC in MP4 (Opus where the browser has no AAC encoder), Opus in WebM.
// Browsers without WebCodecs fall back to MediaRecorder, fed one frame at a time and without sound.

const u8 = a => new Uint8Array(a);
const be32 = v => u8([(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]);
const be16 = v => u8([(v >> 8) & 255, v & 255]);
const ascii = s => u8([...s].map(c => c.charCodeAt(0)));
function cat(parts) {
  let n = 0; for (const p of parts) n += p.length;
  const o = new Uint8Array(n); let k = 0; for (const p of parts) { o.set(p, k); k += p.length; } return o;
}

// ------------------------------------------------------------------ MP4 (ISO BMFF): a video track, and a sound track if there is one
function box(type, ...parts) { const body = cat(parts); return cat([be32(8 + body.length), ascii(type), body]); }
const full = (type, ver, flags, ...parts) => box(type, u8([ver, (flags >> 16) & 255, (flags >> 8) & 255, flags & 255]), ...parts);
const MATRIX = cat([0x00010000, 0, 0, 0, 0x00010000, 0, 0, 0, 0x40000000].map(be32));
const runs = (list) => { const o = []; for (const v of list) { const l = o[o.length - 1]; if (l && l[1] === v) l[0]++; else o.push([1, v]); } return o; };

// the sound format's own description box: AAC (esds) or Opus (dOps)
function soundEntry(a) {
  const head = [u8(6), be16(1), u8(8), be16(a.channels), be16(16), be16(0), be16(0), be32(a.rate * 65536)];
  if (a.codec === 'aac') {
    const d = (tag, ...p) => { const b = cat(p); return cat([u8([tag, 0x80, 0x80, 0x80, b.length]), b]); };
    return box('mp4a', ...head, full('esds', 0, 0, d(3, be16(2), u8([0]), d(4, u8([0x40, 0x15, 0, 0, 0]), be32(a.bitrate), be32(a.bitrate), d(5, a.desc)), d(6, u8([2])))));
  }
  return box('Opus', ...head, box('dOps', u8([0, a.channels]), be16(a.skip), be32(a.rate), be16(0), u8([0])));
}

export function mp4(chunks, avcC, w, h, fps, audio) {
  const ts = Math.round(fps * 1000), delta = 1000, n = chunks.length, dur = n * delta, durMs = Math.round(n * 1000 / fps);
  const ftyp = box('ftyp', ascii('isom'), be32(0x200), ascii('isom'), ascii('iso2'), ascii('avc1'), ascii('mp41'));
  // about a second of picture, then the second of sound that goes with it, so players and uploads can read straight through
  const tracks = [{ list: chunks, len: () => 1 / fps }]; if (audio) tracks.push({ list: audio.chunks, len: (c) => c.dur / audio.rate });
  for (const t of tracks) Object.assign(t, { i: 0, time: 0, per: [], at: [] });
  const data = []; let pos = 0;
  for (let end = 1; tracks.some((t) => t.i < t.list.length); end++) for (const t of tracks) {
    const from = t.i; const start = pos;
    while (t.i < t.list.length && t.time < end - 1e-9) { const c = t.list[t.i++]; t.time += t.len(c); data.push(c.data); pos += c.data.length; }
    if (t.i > from) { t.per.push(t.i - from); t.at.push(start); }
  }
  const mdatHead = cat([be32(8 + pos), ascii('mdat')]), dataStart = ftyp.length + mdatHead.length;
  const tables = (t, entry, durs, extra = []) => {
    const r = runs(durs), sc = []; t.per.forEach((k, i) => { if (!i || t.per[i - 1] !== k) sc.push(be32(i + 1), be32(k), be32(1)); });
    return box('stbl', full('stsd', 0, 0, be32(1), entry), full('stts', 0, 0, be32(r.length), ...r.flatMap(([k, d]) => [be32(k), be32(d)])), ...extra,
      full('stsc', 0, 0, be32(sc.length / 3), ...sc), full('stsz', 0, 0, be32(0), be32(t.list.length), ...t.list.map((c) => be32(c.data.length))), full('stco', 0, 0, be32(t.at.length), ...t.at.map((x) => be32(dataStart + x))));
  };
  const track = (id, scale, length, showMs, kind, name, mediaHead, stbl, volume, tw, th, edit) => box('trak',
    full('tkhd', 0, 3, be32(0), be32(0), be32(id), be32(0), be32(showMs), u8(8), be16(0), be16(volume ? 1 : 0), be16(volume), be16(0), MATRIX, be32(tw * 65536), be32(th * 65536)), ...edit,
    box('mdia', full('mdhd', 0, 0, be32(0), be32(0), be32(scale), be32(length), be16(0x55c4), be16(0)), full('hdlr', 0, 0, be32(0), ascii(kind), u8(12), ascii(name + '\0')),
      box('minf', mediaHead, box('dinf', full('dref', 0, 0, be32(1), full('url ', 0, 1))), stbl)));
  const avc1 = box('avc1',
    u8(6), be16(1), u8(16), be16(w), be16(h), be32(0x00480000), be32(0x00480000), be32(0), be16(1),
    u8(32), be16(0x18), be16(0xffff), box('avcC', avcC));
  const keys = []; chunks.forEach((c, i) => c.key && keys.push(i + 1));
  const traks = [track(1, ts, dur, durMs, 'vide', 'Elea-mental video', full('vmhd', 0, 1, u8(8)),
    tables(tracks[0], avc1, chunks.map(() => delta), [full('stss', 0, 0, be32(keys.length), ...keys.map(be32))]), 0, w, h, [])];
  if (audio) {
    const total = audio.chunks.reduce((t, c) => t + c.dur, 0), edit = [box('edts', full('elst', 0, 0, be32(1), be32(durMs), be32(audio.skip), be32(0x00010000)))];   // skip the encoder's lead-in, end with the picture
    traks.push(track(2, audio.rate, total, durMs, 'soun', 'Elea-mental sound', full('smhd', 0, 0, be32(0)), tables(tracks[1], soundEntry(audio), audio.chunks.map((c) => c.dur)), 0x0100, 0, 0, edit));
  }
  const mvhd = full('mvhd', 0, 0, be32(0), be32(0), be32(1000), be32(durMs), be32(0x00010000), be16(0x0100), u8(10), MATRIX, u8(24), be32(traks.length + 1));
  return new Blob([ftyp, mdatHead, ...data, box('moov', mvhd, ...traks)], { type: 'video/mp4' });
}

// ------------------------------------------------------------------ WebM (Matroska subset)
const ebmlId = id => { const b = []; while (id > 0) { b.unshift(id & 255); id = Math.floor(id / 256); } return u8(b); };
const vsize = n => { const b = new Uint8Array(8); b[0] = 1; for (let i = 7; i >= 1; i--) { b[i] = n % 256; n = Math.floor(n / 256); } return b; };
const el = (id, ...parts) => { const body = cat(parts); return cat([ebmlId(id), vsize(body.length), body]); };
const uint = (id, v) => { const b = []; do { b.unshift(v % 256); v = Math.floor(v / 256); } while (v > 0); return el(id, u8(b)); };
const str = (id, s) => el(id, ascii(s));
const f64 = (id, v) => { const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, v); return el(id, b); };

export function webm(chunks, codec, w, h, fps, audio) {
  const head = el(0x1A45DFA3, uint(0x4286, 1), uint(0x42F7, 1), uint(0x42F2, 4), uint(0x42F3, 8), str(0x4282, 'webm'), uint(0x4287, 4), uint(0x4285, 2));
  const durMs = chunks.length * 1000 / fps;
  const info = el(0x1549A966, uint(0x2AD7B1, 1000000), f64(0x4489, durMs), str(0x4D80, 'Elea-mental'), str(0x5741, 'Elea-mental'));
  const tracks = el(0x1654AE6B, el(0xAE, uint(0xD7, 1), uint(0x73C5, 1), uint(0x9C, 0), uint(0x83, 1), str(0x86, codec), el(0xE0, uint(0xB0, w), uint(0xBA, h))),
    ...(audio ? [el(0xAE, uint(0xD7, 2), uint(0x73C5, 2), uint(0x9C, 0), uint(0x83, 2), str(0x86, 'A_OPUS'), uint(0x56AA, Math.round(audio.skip / 48000 * 1e9)), uint(0x56BB, 80000000), el(0x63A2, audio.desc), el(0xE1, f64(0xB5, 48000), uint(0x9F, audio.channels)))] : []));
  const clusters = []; let cur = null, base = 0;
  const blocks = chunks.map((c, i) => ({ c, t: Math.round(i * 1000 / fps), track: 1 }));
  if (audio) { let n = 0; for (const c of audio.chunks) { blocks.push({ c, t: Math.round(n / audio.rate * 1000), track: 2 }); n += c.dur; } blocks.sort((x, y) => x.t - y.t || x.track - y.track); }
  for (const { c, t, track } of blocks) {
    if (!cur || (track === 1 && c.key) || t - base > 30000) { if (cur) clusters.push(el(0x1F43B675, ...cur)); cur = [uint(0xE7, t)]; base = t; }
    const rel = t - base, hdr = u8([0x80 | track, (rel >> 8) & 255, rel & 255, track === 2 || c.key ? 0x80 : 0]);
    cur.push(el(0xA3, hdr, c.data));
  }
  if (cur) clusters.push(el(0x1F43B675, ...cur));
  return new Blob([head, el(0x18538067, info, tracks, ...clusters)], { type: 'video/webm' });
}

// ------------------------------------------------------------------ encoder
const even = v => Math.max(2, v & ~1);
async function pickConfig(format, w, h, fps, bitrate) {
  const list = format === 'mp4' ? ['avc1.640034', 'avc1.4D0034', 'avc1.640033', 'avc1.42E034', 'avc1.42E01F'] : ['vp09.00.41.08', 'vp09.00.40.08', 'vp8'];
  for (const codec of list) {
    const cfg = { codec, width: w, height: h, bitrate, framerate: fps, latencyMode: 'quality' };
    if (format === 'mp4') cfg.avc = { format: 'avc' };
    try { if ((await VideoEncoder.isConfigSupported(cfg)).supported) return cfg; } catch (e) { /* next */ }
  }
  return null;
}
/** Encode an AudioBuffer (48 kHz) for one format. Null when this browser has no encoder that fits. */
export async function encodeSound(buf, format) {
  if (typeof AudioEncoder !== 'function' || typeof AudioData !== 'function') return null;
  const rate = buf.sampleRate, channels = Math.min(2, buf.numberOfChannels), bitrate = 192000; let cfg = null, codec = '';
  for (const c of format === 'mp4' ? ['mp4a.40.2', 'opus'] : ['opus']) {
    const t = { codec: c, sampleRate: rate, numberOfChannels: channels, bitrate };
    try { if ((await AudioEncoder.isConfigSupported(t)).supported) { cfg = t; codec = c === 'opus' ? 'opus' : 'aac'; break; } } catch (e) { /* next */ }
  }
  if (!cfg) return null;
  let err = null, desc = null; const chunks = [], frame = codec === 'aac' ? 1024 : 960;
  const enc = new AudioEncoder({
    output: (c, meta) => {
      const data = new Uint8Array(c.byteLength); c.copyTo(data); chunks.push({ data, dur: c.duration ? Math.round(c.duration * rate / 1e6) : frame });
      const d = meta && meta.decoderConfig && meta.decoderConfig.description;
      if (d && !desc) desc = ArrayBuffer.isView(d) ? new Uint8Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength)) : new Uint8Array(d.slice(0));
    },
    error: (e) => { err = e; }
  });
  enc.configure(cfg);
  const step = 4800, ch = Array.from({ length: channels }, (_, c) => buf.getChannelData(c));
  for (let at = 0; at < buf.length && !err; at += step) {
    const k = Math.min(step, buf.length - at), planes = new Float32Array(k * channels); ch.forEach((d, c) => planes.set(d.subarray(at, at + k), c * k));
    const a = new AudioData({ format: 'f32-planar', sampleRate: rate, numberOfFrames: k, numberOfChannels: channels, timestamp: Math.round(at / rate * 1e6), data: planes });
    enc.encode(a); a.close(); while (enc.encodeQueueSize > 30) await new Promise((r) => setTimeout(r, 4));
  }
  if (!err) await enc.flush(); if (enc.state !== 'closed') enc.close(); if (err) throw err;
  if (!chunks.length) return null;
  let skip = codec === 'aac' ? 1024 : 0;                          // every AAC encoder starts with at least one block of lead-in
  if (codec === 'opus') {
    if (!desc || desc.length < 19) desc = cat([ascii('OpusHead'), u8([1, channels, 0x38, 1, 0x80, 0xBB, 0, 0, 0, 0, 0])]);
    skip = desc[10] | (desc[11] << 8);
  } else if (!desc) { const i = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000].indexOf(rate); desc = u8([(2 << 3) | (i >> 1), ((i & 1) << 7) | (channels << 3)]); }
  return { codec, chunks, desc, skip, rate, channels, bitrate };
}
export const webCodecs = () => typeof VideoEncoder === 'function' && typeof VideoFrame === 'function';
export function canRecord(format) {
  if (webCodecs()) return true;
  return typeof MediaRecorder === 'function' && MediaRecorder.isTypeSupported(format === 'mp4' ? 'video/mp4' : 'video/webm');
}

// Encode `count` frames into each of `formats` ('mp4', 'webm'). drawFrame(i) must leave frame i on `canvas`
// (a 2D canvas of size w × h). With WebCodecs every format is encoded in the same pass, so each frame renders once.
// onProgress(i, count, format); cancelled() → stop early. Resolves to { mp4: Blob, webm: Blob }, or null when cancelled.
// `audio`, if given, is the finished sound as a 48 kHz AudioBuffer; result.sound says what became of it per format: 'aac', 'opus' or ''.
export async function encodeVideos({ formats, w, h, fps, count, canvas, drawFrame, onProgress, cancelled, bitrate, audio }) {
  w = even(w); h = even(h);
  bitrate = bitrate || Math.round(Math.min(60e6, w * h * fps * 0.2));
  const out = { sound: {} }, wc = [], rest = [];
  for (const f of formats) {
    const cfg = webCodecs() ? await pickConfig(f, w, h, fps, bitrate) : null;
    if (cfg) wc.push({ f, cfg }); else rest.push(f);
  }
  if (wc.length) {
    const tracks = {};
    if (audio) for (const { f } of wc) { try { tracks[f] = await encodeSound(audio, f); } catch (e) { console.warn('Sound track:', e); } out.sound[f] = tracks[f] ? tracks[f].codec : ''; }
    const r = await encodeWC(wc, { tracks, w, h, fps, count, canvas, drawFrame, onProgress, cancelled });
    if (!r) return null; Object.assign(out, r);
  }
  for (const f of rest) {
    const blob = await encodeMR({ format: f, w, h, fps, count, canvas, drawFrame, onProgress, cancelled, bitrate });
    if (!blob) return null; out[f] = blob; if (audio) out.sound[f] = '';
  }
  return out;
}

async function encodeWC(list, { tracks, w, h, fps, count, canvas, drawFrame, onProgress, cancelled }) {
  let err = null;
  const sinks = list.map(({ f, cfg }) => {
    const k = { f, cfg, chunks: [], desc: null };
    k.enc = new VideoEncoder({
      output: (c, meta) => {
        const data = new Uint8Array(c.byteLength); c.copyTo(data);
        k.chunks.push({ data, key: c.type === 'key' });
        const d = meta && meta.decoderConfig && meta.decoderConfig.description;
        if (d && !k.desc) k.desc = new Uint8Array(ArrayBuffer.isView(d) ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d.slice(0));
      },
      error: e => { err = e; },
    });
    k.enc.configure(cfg);
    return k;
  });
  const us = 1e6 / fps, gop = Math.max(1, Math.round(fps * 2)), label = list.map(x => x.f).join(' + ');
  for (let i = 0; i < count; i++) {
    if (err) throw err;
    if (cancelled && cancelled()) { for (const k of sinks) k.enc.close(); return null; }
    await drawFrame(i);
    if (cancelled && cancelled()) { for (const k of sinks) k.enc.close(); return null; }
    const vf = new VideoFrame(canvas, { timestamp: Math.round(i * us), duration: Math.round(us) });
    for (const k of sinks) k.enc.encode(vf, { keyFrame: i % gop === 0 });
    vf.close();
    while (sinks.some(k => k.enc.encodeQueueSize > 3)) await new Promise(r => setTimeout(r, 4));
    if (onProgress) onProgress(i + 1, count, label);
  }
  const out = {};
  for (const k of sinks) {
    await k.enc.flush(); k.enc.close();
    if (err) throw err;
    if (k.f === 'mp4') {
      if (!k.desc) throw new Error('The H.264 encoder gave no decoder configuration.');
      out.mp4 = mp4(k.chunks, k.desc, w, h, fps, tracks.mp4);
    } else out.webm = webm(k.chunks, k.cfg.codec.startsWith('vp09') ? 'V_VP9' : 'V_VP8', w, h, fps, tracks.webm);
  }
  return out;
}

// Fallback: MediaRecorder on a capture stream, one requested frame per rendered frame, paced at the frame rate.
async function encodeMR({ format, w, h, fps, count, canvas, drawFrame, onProgress, cancelled, bitrate }) {
  const types = format === 'mp4' ? ['video/mp4;codecs=avc1', 'video/mp4'] : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  const type = typeof MediaRecorder === 'function' && types.find(t => MediaRecorder.isTypeSupported(t));
  if (!type) throw new Error(`This browser can't record ${format.toUpperCase()} video.`);
  // MediaRecorder needs a canvas it can stream from; copy each frame onto a 2D canvas of the right size
  const out = document.createElement('canvas'); out.width = w; out.height = h; const cx = out.getContext('2d');
  const stream = out.captureStream(0), track = stream.getVideoTracks()[0];
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: bitrate });
  const parts = []; rec.ondataavailable = e => e.data.size && parts.push(e.data);
  const stopped = new Promise(r => { rec.onstop = r; });
  rec.start();
  const ms = 1000 / fps; let t0 = performance.now();
  for (let i = 0; i < count; i++) {
    if (cancelled && cancelled()) { rec.stop(); await stopped; return null; }
    await drawFrame(i);
    cx.drawImage(canvas, 0, 0, w, h);
    const wait = t0 + i * ms - performance.now(); if (wait > 0) await new Promise(r => setTimeout(r, wait)); else t0 -= wait;
    if (track.requestFrame) track.requestFrame();
    if (onProgress) onProgress(i + 1, count, format);
  }
  await new Promise(r => setTimeout(r, ms));
  rec.stop(); await stopped;
  return new Blob(parts, { type: type.split(';')[0] });
}
