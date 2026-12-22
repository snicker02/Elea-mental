// WebGL1 renderer: strands into a half-float target, bloom chain, finishing pass.
// MIT License, Copyright (c) 2026 Brad Stefanov (snicker02)
import * as S from './shaders.js?v=0.3.0';
import { strip, silkData, furData, fireData, grainData, boltData, dustData, sortFur, camera, norm } from './strands.js?v=0.3.0';
import { phases, floorAt, walk, strike, floodLevel, onLand } from './ground.js?v=0.3.0';

const GRID = 180;
const lin = (c) => [1, 3, 5].map((i) => Math.pow(parseInt(c.slice(i, i + 2), 16) / 255, 2.2));
const AT = { aC: 0, aA: 1, aB: 2, aG: 0, aQ: 0 };

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });
    if (!this.gl) throw new Error('WebGL is not available in this browser.');
    this.photo = null;
    this.init();
  }
  init() {
    const gl = this.gl;
    this.inst = gl.getExtension('ANGLE_instanced_arrays');
    if (!this.inst) throw new Error('This browser lacks instanced drawing (ANGLE_instanced_arrays).');
    const hf = gl.getExtension('OES_texture_half_float'); gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_half_float_linear');
    this.type = hf ? hf.HALF_FLOAT_OES : gl.UNSIGNED_BYTE;
    const probe = hf && this.target(4, 4, true); this.hdr = !!(probe && probe.ok); if (probe) this.drop(probe);
    if (!this.hdr) this.type = gl.UNSIGNED_BYTE;
    this.maxSize = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), ...gl.getParameter(gl.MAX_VIEWPORT_DIMS));
    this.P = {
      silk: this.program(S.strandVS(0), S.strandFS), fur: this.program(S.strandVS(1), S.strandFS), dust: this.program(S.strandVS(2), S.strandFS),
      fire: this.program(S.strandVS(3), S.strandFS), grain: this.program(S.grainVS, S.grainFS), dirt: this.program(S.dirtVS, S.dirtFS),
      lines: this.program(S.strandVS(4), S.strandFS), storm: this.program(S.strandVS(5), S.strandFS), bolt: this.program(S.strandVS(6), S.strandFS), water: this.program(S.waterVS, S.waterFS),
      ground: this.program(S.groundVS, S.groundFS), down: this.program(S.quadVS, S.downFS), up: this.program(S.quadVS, S.upFS), post: this.program(S.quadVS, S.postFS)
    };
    this.quad = this.buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
    const g = new Float32Array(GRID * GRID * 2), ix = new Uint16Array((GRID - 1) * (GRID - 1) * 6); let k = 0;
    for (let i = 0; i < GRID * GRID; i++) { g[i * 2] = (i % GRID) / (GRID - 1) - 0.5; g[i * 2 + 1] = ((i / GRID) | 0) / (GRID - 1) - 0.5; }
    for (let y = 0; y < GRID - 1; y++) for (let x = 0; x < GRID - 1; x++) { const a = y * GRID + x; ix.set([a, a + 1, a + GRID, a + 1, a + GRID + 1, a + GRID], k); k += 6; }
    this.grid = this.buf(g); this.gridIx = gl.createBuffer(); this.gridN = k;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.gridIx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
    this.strips = {}; this.data = {}; this.luts = {}; this.photoTex = this.tex();
    this.pixel(this.photoTex); this.rt = null; this.chain = []; this.ups = null;
    if (this.photo) this.setPhoto(this.photo);
  }
  buf(d) { const gl = this.gl, b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; }
  program(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o);
    }
    for (const a in AT) if (vs.includes(' ' + a) || vs.includes(',' + a)) gl.bindAttribLocation(p, AT[a], a);
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = [gl.getUniformLocation(p, a.name), a.type]; }
    return { p, u };
  }
  set(P, vals) {
    const gl = this.gl;
    for (const k in vals) { const u = P.u[k]; if (!u) continue; const v = vals[k];
      if (u[1] === gl.FLOAT) gl.uniform1f(u[0], v); else if (u[1] === gl.FLOAT_VEC2) gl.uniform2fv(u[0], v); else if (u[1] === gl.FLOAT_VEC3) gl.uniform3fv(u[0], v);
      else if (u[1] === gl.FLOAT_VEC4) gl.uniform4fv(u[0], v); else if (u[1] === gl.FLOAT_MAT4) gl.uniformMatrix4fv(u[0], false, v); else gl.uniform1i(u[0], v); }
  }
  tex() {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    return t;
  }
  pixel(t) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([200, 200, 200, 255])); }
  target(w, h, depth) {
    const gl = this.gl, t = this.tex(), f = gl.createFramebuffer(); let d = null;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, this.type, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    if (depth) { d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); }
    return { t, f, d, w, h, ok: gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE };
  }
  drop(o) { const gl = this.gl; gl.deleteTexture(o.t); gl.deleteFramebuffer(o.f); if (o.d) gl.deleteRenderbuffer(o.d); }
  size(w, h) {
    if (this.rt && this.rt.w === w && this.rt.h === h) return;
    if (this.rt) this.drop(this.rt); this.chain.forEach((o) => this.drop(o));
    const gl = this.gl; while (gl.getError() && !gl.isContextLost());
    this.rt = this.target(w, h, true); this.chain = []; this.fine = 0;
    let a = w, b = h; while (Math.min(a, b) > 1100) { a = Math.ceil(a / 2); b = Math.ceil(b / 2); this.chain.push(this.target(a, b)); this.fine++; }
    const m = Math.min(1, 512 / Math.min(a, b)); a *= m; b *= m;      // the bloom proper starts at a fixed size, so it looks the same at any output size
    for (let i = 0; i < 7; i++) { this.chain.push(this.target(Math.max(1, Math.round(a)), Math.max(1, Math.round(b)))); a /= 2; b /= 2; }
    if (!this.rt.ok || gl.getError()) { this.drop(this.rt); this.rt = null; throw new Error('This size needs more graphics memory than is free. Try a smaller one.'); }
  }
  setPhoto(src) {
    const gl = this.gl; this.photo = src; if (!src) { this.pixel(this.photoTex); return; }
    gl.bindTexture(gl.TEXTURE_2D, this.photoTex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  }
  /** Strand data, rebuilt only when a setting that shapes it changes. */
  ensure(kind, key, make) {
    const gl = this.gl; let d = this.data[kind];
    if (!d) d = this.data[kind] = { b: gl.createBuffer(), key: '' };
    if (d.key !== key) { d.key = key; d.src = make(); d.sort = ''; gl.bindBuffer(gl.ARRAY_BUFFER, d.b); gl.bufferData(gl.ARRAY_BUFFER, d.src, gl.DYNAMIC_DRAW); }
    return d;
  }
  strands(P, d, n, points) {
    const gl = this.gl, st = this.strips[points] || (this.strips[points] = this.buf(strip(points)));
    gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2);
    gl.bindBuffer(gl.ARRAY_BUFFER, st); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, d.b);
    for (const i of [1, 2]) { gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, (i - 1) * 16); this.inst.vertexAttribDivisorANGLE(i, 1); }
    this.inst.drawArraysInstancedANGLE(gl.TRIANGLE_STRIP, 0, points * 2, n);
    for (const i of [1, 2]) { this.inst.vertexAttribDivisorANGLE(i, 0); gl.disableVertexAttribArray(i); }
  }
  /** Where the light and the camera are for these settings at phase P. */
  scene(V, P, aspect) {
    const sd = phases(V.seed), land = onLand(V.mode), w = V.wander;
    const o = walk(P, w), L = [V.lx + o[0], V.ly + (land ? 0 : w * 0.6 * Math.sin(2 * P)), V.lz + o[1]];
    if (land) L[1] = floorAt(L[0], L[2], V, P, sd) + V.lh;
    const yaw = (V.yaw + V.sway * 12 * Math.sin(P) + V.turns * P * 180 / Math.PI) * Math.PI / 180, pit = (V.pitch + V.sway * 4 * Math.sin(P + 1)) * Math.PI / 180;
    const T = [V.tx, V.ty, V.tz], c = Math.cos(pit);
    const eye = [T[0] + V.dist * Math.sin(yaw) * c, T[1] + V.dist * Math.sin(pit), T[2] + V.dist * Math.cos(yaw) * c];
    if (land) eye[1] = Math.max(eye[1], floorAt(eye[0], eye[2], V, P, sd) + (V.mode === 'fur' ? V.hairLen * 0.6 : V.mode === 'water' ? 0.15 + V.waveH : 0.25) + 0.1);
    else if (V.mode === 'fire') eye[1] = Math.max(eye[1], V.pool > 0 ? 0.3 : V.coals > 0 ? 0.45 : -2);
    else if (V.pool > 0) eye[1] = Math.max(eye[1], V.poolY + 0.3);
    return { L, sd, cam: camera(eye, T, V.camRoll, V.fov, aspect) };
  }
  /** A 256-color strip texture, rebuilt when its key changes. */
  lut(name, key, make) {
    const gl = this.gl; let l = this.luts[name]; if (!l) l = this.luts[name] = { t: this.tex(), key: null };
    if (l.key !== key) { l.key = key; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, l.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, make()); }
    return l.t;
  }
  /** Draw one frame. o: { w, h, P phase, n strand share 0..1, frame, snd {bass, mid, high}, stops, lut(stops) -> RGBA 256 } */
  draw(V, o) {
    const gl = this.gl, { w, h, P } = o, snd = o.snd || { bass: 0, mid: 0, high: 0 }, M = V.mode, fire = M === 'fire';
    const sea = M === 'water', storm = M === 'storm', pool = (M === 'silk' || fire || storm) && V.pool > 0;
    const mix = { soil: M === 'fur' ? V.soil : pool ? 0 : M === 'fire' ? V.coals : storm ? 1 : 0, sprout: M === 'dirt' ? V.sprout : 0, wild: M === 'fur' || M === 'dirt' || sea ? V.wild : 0, flood: (M === 'fur' || M === 'dirt') && V.flood > 0 };
    const land = M === 'fur' || M === 'dirt' || mix.soil > 0, dirt = M === 'dirt' || mix.soil > 0, fur = M === 'fur' || mix.sprout > 0;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.size(w, h);
    const st4 = [[0, V.waterA], [1, V.waterB]], L4 = this.lut('water', JSON.stringify(st4), () => o.lut(st4));
    const L1 = this.lut('main', JSON.stringify(o.stops), () => o.lut(o.stops)), st2 = [[0, V.mixA], [1, V.mixB]], L2 = this.lut('second', JSON.stringify(st2), () => o.lut(st2));
    const st3 = [[0, '#200402'], [0.35, V.burnCol], [0.75, '#ffc868'], [1, '#fff6dc']], L3 = this.lut('burn', V.burnCol, () => o.lut(st3));
    const sc = this.scene(V, P, w / h), cam = sc.cam, rad = Math.PI / 180;
    const kd = norm([Math.cos(V.keyAng * rad) * Math.cos(V.keyEl * rad), Math.sin(V.keyEl * rad), Math.sin(V.keyAng * rad) * Math.cos(V.keyEl * rad)]);
    const bg = lin(V.bg), beat = 1 + snd.bass * V.sLight * 2.5, li = V.lightOn ? V.lInt * beat : 0, push = V.lightOn ? V.push * (1 + snd.bass * V.sPush * 2) : 0;
    const share = Math.max(0.02, o.n == null ? 1 : o.n), flick = 1 + 0.12 * Math.sin(P * 23) + 0.09 * Math.sin(P * 41 + 1);
    const U = {
      uSd: sc.sd, uP: P, uVP: cam.vp, uRes: [w, h], uFocal: cam.F, uEye: cam.eye, uL: sc.L, uLC: lin(V.lCol), uLI: li, uLR: V.lRad, uPush: push, uPR: V.pushR,
      uKD: kd, uKC: lin(V.keyCol), uKI: V.keyInt, uAmb: V.ambient, uSpec: V.spec, uFog: V.fog, uBg: bg, uDof: V.dof, uFocus: V.focus > 0 ? V.focus : V.dist,
      uColorBy: +V.colorBy, uGrad: 0, uPhoto: 1, uUsePhoto: 0, uCrop: [1, 1, 0, 0], uGrain: 0, uDust: 0,
      uTF: V.hillFreq, uTH: V.hillH, uRidge: V.ridge, uRough: V.rough, uRoll: V.roll, uSize: V.patch, uHLen: V.hairLen, uUnder: V.under,
      uPath: [V.lx, V.lz, V.wander], uTrail: V.trail, uBurnC: lin(V.burnCol), uCrack: V.crack, uCrackS: V.crackS, uCrackG: V.crackG * beat
    };
    // lightning also lights up everything else for a moment
    const zap = V.bolt > 0 && M !== 'silk' ? strike(V, P, sc.sd) : null, power = zap ? zap.power * V.bolt * (1 + snd.bass * V.sLight) : 0, bc = lin(V.boltCol);
    if (zap) {
      const cx = storm ? sc.L[0] : V.lx, cz = storm ? sc.L[2] : V.lz, x = cx + zap.x, z = cz + zap.z, top = storm ? V.stormH * 1.05 : 8;
      Object.assign(U, { uBolt: [x, z, zap.seed, power], uBoltC: bc, uBoltA: [x + zap.lean[0], top, z + zap.lean[1]], uBoltB: [x, fire ? 0 : floorAt(x, z, V, P, sc.sd), z] });
      const f = power * 1.3, k = f / (f + V.keyInt + 0.05); U.uKC = U.uKC.map((c, i) => c * (1 - k) + bc[i] * k); U.uKI = V.keyInt + f;
    } else Object.assign(U, { uBolt: [0, 0, 0, 0], uBoltC: bc, uBoltA: [0, 9, 0], uBoltB: [0, 0, 0] });
    const wk = new Float32Array(26); for (let i = 0; i < 13; i++) { const q = walk(P - i / 12 * V.trail * 6.2831853, V.wander); wk[i * 2] = V.lx + q[0]; wk[i * 2 + 1] = V.lz + q[1]; }
    const level = mix.flood ? floodLevel(V) : M === 'silk' ? V.poolY : 0;
    Object.assign(U, { uWk: wk, uWkR: V.pushR, uLevel: level, uPool: pool ? 1 : 0, uFlip: 0, uSea: sea || pool ? 1 : 0, uWH: V.waveH * (mix.flood ? 0.12 : pool ? 0.3 : 1) * (1 + snd.mid * V.sWave), uWF: V.waveF * (mix.flood || pool ? 1.6 : 1), uWD: V.waveD * rad, uWV: V.waveV, uWake: V.lightOn && (sea || mix.flood) ? V.wake : 0, uFreeze: V.freeze, uFurrow: V.lightOn && !fire && M !== 'silk' && !storm ? V.furrow * beat : 0 });
    const photo = V.colorMode === 'photo' && this.photo ? 1 : 0;
    if (fire && land) Object.assign(U, { uTH: 0.22, uRough: 0.9, uRidge: 0, uRoll: 0, uSize: 16, uL: [0, V.fireH * 0.22, 0], uLC: lin(V.burnCol), uLI: 1.7 * V.bright * flick, uLR: V.fireH * 0.32 + V.bedX * 0.25, uPush: 0, uCrack: 0.42 * mix.soil, uCrackS: 1.7, uCrackG: 1.1 });
    const ramp = (t) => { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.photoTex); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); };
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.rt.f); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.depthMask(true);
    gl.clearColor(bg[0], bg[1], bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const surface = (ground_) => { gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enableVertexAttribArray(0); gl.bindBuffer(gl.ARRAY_BUFFER, this.grid); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.gridIx); gl.drawElements(gl.TRIANGLES, this.gridN, gl.UNSIGNED_SHORT, 0); };
    if (land) {
      const G = dirt ? this.P.dirt : this.P.ground; ramp(M === 'dirt' ? L1 : L2); gl.useProgram(G.p); this.set(G, U);
      this.set(G, { uBright: V.bright * (dirt ? 1.5 : 1), uLumpy: V.lumpy });
      surface();
    } else gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (sea || pool || mix.flood) {
      const W = this.P.water; ramp(sea ? L1 : L4); gl.useProgram(W.p); this.set(W, U);
      this.set(W, { uSize: mix.flood ? V.patch : 70, uPw: mix.flood ? 1.3 : 2.3, uBright: V.bright * (M === 'silk' ? 2.2 : 1.5), uRipple: V.ripple, uFoam: V.foam * (pool ? 0.3 : 1), uClear: V.clear, uRain: V.rain, uFlood: mix.flood ? 1 : 0, uIceS: V.iceS, uCrackS: 1, uLI: li * (M === 'silk' ? 0 : 1),
        uFireL: fire ? V.bright * 1.6 * flick : 0, uFireC: lin(V.burnCol) });
      surface();
    }
    gl.depthMask(false);
    // over water: first the upside-down reflection (nothing hides it), then the thing itself
    const mirrored = (F, fn, b, on = pool) => { if (on) { gl.disable(gl.DEPTH_TEST); this.set(F, { uFlip: 1, uBright: b * V.mirrorB }); fn(); gl.enable(gl.DEPTH_TEST); this.set(F, { uFlip: 0, uBright: b }); } fn(); };
    // the first n strands, far to near for this view (re-sorted every couple of degrees)
    const sorted = (d, N, n) => {
      const dx = -cam.f[0], dz = -cam.f[2], sk = [n, Math.round(Math.atan2(dx, dz) * 24)].join();
      if (d.sort !== sk) { d.sort = sk; if (!d.out || d.out.length !== N * 8) d.out = new Float32Array(N * 8);
        gl.bindBuffer(gl.ARRAY_BUFFER, d.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, sortFur(d.src, n, dx, dz, d.out).subarray(0, n * 8)); }
    };
    if (dirt) {
      const N = Math.round(V.grains * (M === 'dirt' ? 1 : storm ? 0.8 : 0.6)), n = Math.max(100, Math.round(N * share)), F = this.P.grain, d = this.ensure('dirt', [N, V.seed].join(), () => grainData(N, V.seed));
      sorted(d, N, n); ramp(M === 'dirt' ? L1 : L2); gl.useProgram(F.p); this.set(F, U);
      this.set(F, { uUsePhoto: M === 'dirt' ? photo : 0, uRt: cam.r, uUp: cam.u, uFw: cam.f, uGrainS: V.grainS / Math.sqrt(Math.sqrt(share)), uClods: V.clods, uLoose: M === 'dirt' ? V.loose : 0, uHop: V.hop * (1 + snd.mid * V.sWave * 2), uHopN: V.hopN,
        uFloat: M === 'dirt' ? V.floatUp * (1 + snd.bass * V.sPush) : 0, uBlow: M === 'dirt' ? V.blow : 0, uComb: V.comb * rad, uBright: V.bright * 1.5 });
      this.strands(F, d, n, 2);
    }
    if (fur) {
      const N = Math.round(V.hairs), n = Math.max(100, Math.round(N * share)), F = this.P.fur, main = M === 'fur';
      const d = this.ensure('fur', [N, V.clumps, V.seed].join(), () => furData(N, V.clumps, V.seed));
      sorted(d, N, n); ramp(main ? L1 : L2);
      gl.useProgram(F.p); this.set(F, U);
      this.set(F, { uUsePhoto: main ? photo : 0, uColorBy: main ? +V.colorBy : 0, uW: V.hairW * 0.01 / Math.sqrt(share), uBright: V.bright * 1.5, uOpac: V.hairOp, uLenVar: V.lenVar, uLift: V.lift, uLean: V.lean, uComb: V.comb * rad,
        uSwirl: V.swirl, uDroop: V.droop, uClump: V.clump, uMess: V.mess, uFrizz: V.frizz, uWind: V.wind * (1 + snd.mid * V.sWave * 3), uWindF: V.windF, uRecomb: V.recomb, uRootDark: V.rootDark,
        uCover: main ? 1 - V.soil : V.sprout, uSinge: mix.wild > 0 ? Math.min(1, mix.wild) : 0, uFurrow: V.lightOn && main ? V.furrow * beat : 0, uWhorl: V.whorl, uWhorlR: V.whorlR,
        uMarks: +V.marks, uMarkS: V.markS, uMarkA: V.markA, uMarkE: V.markE, uMarkC: lin(V.markCol) });
      this.strands(F, d, n, Math.round(V.hairSeg) + 1);
    }
    if (fire || mix.wild > 0) {
      const walkF = !fire, N = Math.round(V.flames), n = Math.max(100, Math.round(N * share)), tg = walkF ? Math.max(90, V.tongues * 2) : V.tongues, F = this.P.fire, d = this.ensure('fire', [N, tg, V.seed].join(), () => fireData(N, Math.round(tg), V.seed));
      ramp(walkF ? L3 : L1); gl.useProgram(F.p); this.set(F, U);
      this.set(F, { uUsePhoto: fire ? photo : 0, uL: sc.L, uLC: lin(V.lCol), uLI: fire ? li : 0, uPush: fire ? push : 0, uColorBy: fire ? +V.colorBy : 0, uW: V.flameW * 0.01 * (walkF ? 0.6 : 1), uBright: V.bright * (walkF ? 0.32 : 0.2) / share, uOpac: V.flameOp, uBedX: V.bedX, uBedZ: V.bedZ,
        uFireH: (walkF ? 1.5 * mix.wild : V.fireH) * (1 + snd.bass * V.sWave * 0.7), uTongue: walkF ? 0.16 : V.tongueW, uGather: V.gather,
        uTurb: (walkF ? 0.45 : V.turb) * (1 + snd.mid * V.sWave), uTurbF: walkF ? 1.7 : V.turbF, uRise: V.rise, uFlick: V.flick, uBreak: V.breakup, uCurl: V.curl, uOnLand: land || (sea && walkF) ? 1 : 0, uWalk: walkF ? 1 : 0, ...(sea ? { uTH: 0, uPool: 1 } : null) });
      mirrored(F, () => this.strands(F, d, n, 40), V.bright * (walkF ? 0.32 : 0.2) / share, pool || sea);
    }
    if (M === 'silk') {
      const copies = Math.round(V.copies), n = Math.max(20, Math.round(V.threads * share / copies)), F = this.P.silk;
      const d = this.ensure('silk', [n, V.sheets, V.uneven, V.seed].join(), () => silkData(n, V.sheets, V.uneven, V.seed));
      ramp(L1); gl.useProgram(F.p); this.set(F, U);
      this.set(F, { uUsePhoto: photo, uGrain: V.grainy, uW: V.threadW * 0.01, uBright: V.bright * 0.42 * Math.min(6, 2400 / (n * copies)), uOpac: V.threadOp, uLen: V.length, uSheetW: V.sheetW, uAmp: V.amp * (1 + snd.mid * V.sWave), uWaves: V.waves,
        uTwist: V.twist, uPinch: V.pinch, uFold: V.fold * (1 + snd.mid * V.sWave * 0.8), uFoldF: V.foldF, uBunch: V.bunch, uFray: V.fray, uSpread: V.spread, uMove: V.move, uSheets: V.sheets,
        uForm: +V.form, uKn: [V.knotP, V.knotQ], uBurn: V.burn, uPulse: V.pulse * beat, uPulseN: V.pulseN, uPulseV: V.pulseV, uPulseL: V.pulseL });
      for (let i = 0; i < copies; i++) {
        const a = i * 2 * Math.PI / copies, flip = V.mirror && copies > 1 && i % 2 ? -1 : 1;
        this.set(F, { uSym: [Math.cos(a), Math.sin(a), flip] }); mirrored(F, () => this.strands(F, d, n, Math.round(V.detail)), V.bright * 0.42 * Math.min(6, 2400 / (n * copies)));
      }
    }
    if (sea && V.lines > 0) {
      const N = Math.round(V.lines), n = Math.max(50, Math.round(N * share)), F = this.P.lines, d = this.ensure('lines', [N, V.seed].join(), () => dustData(N, V.seed + 3));
      ramp(L1); gl.useProgram(F.p); this.set(F, U);
      this.set(F, { uUsePhoto: photo, uW: V.lineW * 0.01, uBright: V.bright * V.lineB * 1.6 / Math.sqrt(share), uOpac: 0.1, uSize: 26, uLineL: V.lineL, uLineC: V.lineC, uLineV: V.lineV });
      this.strands(F, d, n, 40);
    }
    if (storm) {
      const N = Math.round(V.winds), n = Math.max(100, Math.round(N * share)), F = this.P.storm, d = this.ensure('storm', [N, V.seed].join(), () => dustData(N, V.seed + 4)), b = V.bright * 0.5 / Math.sqrt(share);
      ramp(L1); gl.useProgram(F.p); this.set(F, U);
      this.set(F, { uUsePhoto: photo, uW: V.windW * 0.01, uBright: b, uOpac: V.stormOp, uStH: V.stormH, uStW: V.stormW * (1 + snd.bass * V.sPush * 0.4), uArc: V.arc, uTurn: V.spin, uUpV: V.updraft, uBend: V.bend * (1 + snd.mid * V.sWave), uDebris: V.debris, uWisp: V.wisps, uHome: [V.lx, V.lz] });
      mirrored(F, () => this.strands(F, d, n, 28), b);
    }
    if (power > 0.004) {
      const F = this.P.bolt, d = this.ensure('bolt', [V.seed].join(), () => boltData(26, V.seed));
      ramp(L1); gl.useProgram(F.p); this.set(F, U); this.set(F, { uW: 0.035 * (0.6 + 0.4 * Math.min(1, power)), uBright: 1, uOpac: 0, uPool: sea || pool ? 1 : 0, uLevel: level });
      const fn = () => this.strands(F, d, 26, 90); if (sea || pool) { gl.disable(gl.DEPTH_TEST); this.set(F, { uFlip: 1, uBright: 0.35 }); fn(); gl.enable(gl.DEPTH_TEST); this.set(F, { uFlip: 0, uBright: 1 }); } fn();
    }
    if (V.rain > 0) {
      const n = Math.round(V.rain * 7000 * Math.max(0.3, share)), D = this.P.dust, d = this.ensure('rain', [n, V.seed].join(), () => dustData(n, V.seed + 6)), b = V.dist * 1.5 + 2;
      ramp(L1); gl.useProgram(D.p); this.set(D, U);
      this.set(D, { uW: 0.0035, uBright: 0.5 * (0.35 + U.uKI), uOpac: 0, uDust: 1, uDustC: U.uKC.map((c) => c * 0.8), uBox: [b * 1.6, b, b * 1.3], uDrift: [0, -Math.max(2, Math.round(V.loop * 8 / b)), 0], uCtr: [V.tx, V.ty + b * 0.2, V.tz], uStreak: 1.6, uSway: 0, uSpec: 0, uPool: 0 });
      this.strands(D, d, n, 2);
    }
    if (V.dust > 0) {
      const n = Math.round(V.dust), D = this.P.dust, d = this.ensure('dust', [n, V.seed].join(), () => dustData(n, V.seed)), b = V.dist * 1.5 + 2;
      ramp(L1); gl.useProgram(D.p); this.set(D, U);
      this.set(D, { uW: V.dustSize * 0.01, uBright: V.dustB * (1 + snd.high * V.sSpark * 4), uOpac: 0, uDust: 1, uDustC: lin(V.dustCol), uBox: [b * 1.6, b, b * 1.3], uDrift: [V.dustX, V.dustY, 0],
        uCtr: [V.tx, V.ty + (land || sea ? b * 0.25 : 0), V.tz], uStreak: V.dustStreak, uSway: 1, uSpec: 0, uPool: 0 });
      this.strands(D, d, n, 2);
    }
    // bloom: shrink step by step, then blend each level back into the one above
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.enableVertexAttribArray(0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const pass = (Pg, dst, src, vals, second) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.f : null); gl.viewport(0, 0, dst ? dst.w : w, dst ? dst.h : h); gl.useProgram(Pg.p);
      if (second) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, second.t); } gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.t);
      this.set(Pg, { uT: 0, uB: 1, ...vals }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    const C = this.chain, f0 = this.fine, top = C.length - 1;
    let bl = C[f0];
    if (V.bloom > 0) {
      let src = this.rt; for (const t of C) { pass(this.P.down, t, src, { uPx: [1 / src.w, 1 / src.h] }); src = t; }
      if (!this.ups || this.ups.key !== C) { if (this.ups) this.ups.forEach((x) => this.drop(x)); this.ups = C.slice(f0, top).map((c) => this.target(c.w, c.h)); this.ups.key = C; }
      let s = C[top]; for (let i = top - 1; i >= f0; i--) { const u = this.ups[i - f0]; pass(this.P.up, u, s, { uPx: [1 / s.w, 1 / s.h], uWide: V.bloomR }, C[i]); s = u; }
      bl = s;
    }
    pass(this.P.post, null, this.rt, { uRes: [w, h], uBloom: V.bloom, uExpo: V.expo, uContrast: V.contrast, uSat: V.sat, uVig: V.vig, uNoise: V.noise, uChroma: V.chroma, uFrame: (o.frame || 0) % 97 }, bl);
  }
}
