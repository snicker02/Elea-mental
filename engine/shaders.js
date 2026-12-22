// Elea-mental shaders (WebGL1). Every strand is one instance of a triangle strip; the vertex shader works out where it
// lies from the settings and one looping phase, so nothing is stored between frames and any frame can be redrawn
// at any size. MIT License, Copyright (c) 2026 Brad Stefanov (snicker02)
const HEAD = `precision highp float;
uniform vec4 uSd; uniform float uP;`;

// The ground. engine/ground.js holds the same formula for the light and the camera: change both together.
export const GROUND = `
uniform float uTF, uTH, uRidge, uRough, uRoll;
float ground(vec2 q){
  q *= uTF;
  vec2 w = q + 0.55*vec2(sin(q.y*0.9 + uSd.x + uRoll*sin(uP)), sin(q.x*0.8 + uSd.y + uRoll*cos(uP)));
  float h = 0.6*sin(w.x + uSd.x)*sin(w.y*0.9 + uSd.y) + 0.3*sin(w.x*1.9 + w.y*1.3 + uSd.z);
  h = mix(h, 0.55 - 1.5*abs(h), uRidge);
  h += uRough*0.16*sin(w.x*3.7 - w.y*2.9 + uSd.w)*sin(w.y*4.3 + uSd.x);
  return h*uTH;
}
vec3 groundN(vec2 q){
  float e = 0.03, h = ground(q);
  return normalize(vec3(h - ground(q + vec2(e,0.0)), e, h - ground(q + vec2(0.0,e))));
}`;

const LIGHT = `
uniform vec3 uL, uLC, uKD, uKC, uBg; uniform float uLI, uLR, uPush, uPR, uKI, uAmb, uSpec, uFog;
float glow(vec3 p){ vec3 d = p - uL; return uLI/(1.0 + dot(d,d)/(uLR*uLR)); }`;

// The point's walk over one loop. engine/ground.js holds the same formula.
const PATH = `
uniform vec3 uPath; uniform float uTrail;                      // home x, home z, size of the walk; trail length as a share of the loop
vec2 walk(float a){ return uPath.xy + uPath.z*vec2(sin(a) + 0.35*sin(3.0*a + 1.0) - 0.2945, 0.8*cos(a) + 0.3*cos(2.0*a) - 1.1); }`;
const HASH = `
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz)*q.zy); }`;

const CRACK = `
uniform float uCrack, uCrackS;
float crackD(vec2 x){                                          // distance to the nearest crack
  x = x*uCrackS + 0.12*sin(x.yx*5.0 + uSd.xy) + 0.05*sin(x.yx*17.0 + uSd.zw) + 50.0;
  vec2 n = floor(x), f = x - n; float a = 9.0, b = 9.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)); vec2 r = g + h22(n + g) - f; float d = dot(r, r); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  return (sqrt(b) - sqrt(a))/uCrackS;
}`;
// how close a spot is to where the point has been: x = strength, y = how fresh; side = which way is out
const TRAIL = `
uniform vec2 uWk[13];
vec2 trailAt(vec2 q, float r, out vec2 side){
  vec2 o = vec2(0.0); side = vec2(0.0);
  for (int i = 1; i < 13; i++) {                                 // nearest spot on each stretch of the trail
    vec2 a = uWk[i - 1], sg = uWk[i] - a; float h = clamp(dot(q - a, sg)/(dot(sg, sg) + 1e-6), 0.0, 1.0), age = (float(i) - 1.0 + h)/12.0;
    vec2 e = q - a - sg*h; float dd = dot(e, e)/(r*r), w = exp(-dd)*(1.0 - age);
    side += w*w*w*e/(length(e) + 0.05); o = max(o, vec2(w, exp(-dd*3.3)*pow(1.0 - age, 1.3)));
  }
  return o;
}`;
// The water's height above its level: peaked swells (whole waves per loop), and the wake
const WATER = `
uniform float uWH, uWF, uWD, uWV, uWake, uFreeze, uWkR;
float iceAt(vec2 q){ if (uFreeze <= 0.0) return 0.0; float n = 0.5 + 0.20*sin(q.x*0.9 + uSd.x + 1.4*sin(q.y*0.6 + uSd.z)) + 0.18*sin(q.y*1.1 + uSd.y + 1.2*sin(q.x*0.8)) + 0.09*sin(q.x*2.9 - q.y*2.3 + uSd.w); return smoothstep(-0.03, 0.03, n - 1.0 + uFreeze); }
float swell(vec2 q){
  float h = 0.0;
  for (int i = 0; i < 6; i++) { float f = float(i), an = uWD + (mod(f, 2.0) < 0.5 ? 1.0 : -1.0)*f*0.21 + 0.25*sin(uSd.x + f*2.0), k = uWF*(0.8 + 0.62*f + 0.10*f*f);
    h += (exp(sin(dot(q, vec2(cos(an), sin(an)))*k - uP*floor(uWV*(0.8 + 0.32*f) + 0.5) + f*2.4 + uSd.y) - 1.0)*1.6 - 0.72)/(1.0 + 0.85*f); }
  return h*0.62;
}
float waterH(vec2 q, vec2 tr){ return uWH*swell(q)*(1.0 - 0.94*iceAt(q)) - uWake*0.22*uWkR*(tr.x*tr.x*1.6 - tr.x*0.55); }`;

// kind: 0 silk, 1 fur, 2 dust, 3 fire, 4 threads on water, 5 storm, 6 lightning
export const strandVS = (kind) => `#define KIND ${kind}
${HEAD}
attribute vec2 aC;            // position along the strand 0..1, side -1 / 1
attribute vec4 aA, aB;        // per strand
uniform mat4 uVP; uniform vec2 uRes; uniform float uFocal, uW, uBright, uDof, uFocus;
uniform float uColorBy; uniform vec3 uEye;
varying float vS, vHw, vSoft, vA, vT, vG; varying vec3 vLit, vAdd; varying vec2 vUV; varying float vF, vAsh; varying vec3 vMark; varying float vMk;
uniform float uFlip, uPool, uSea, uLevel; uniform vec4 uBolt; uniform vec3 uBoltC, uBoltA, uBoltB;
${LIGHT}
#if KIND == 0
uniform float uLen, uSheetW, uAmp, uWaves, uTwist, uPinch, uFold, uFoldF, uBunch, uFray, uSpread, uMove, uSheets, uForm, uBurn;
uniform vec2 uKn; uniform vec3 uSym;                           // knot numbers; turn (cos, sin) and mirror (-1 / 1) of this copy
// how far behind the burning edge this spot is, as a share of the loop
float burnt(float s, float v, float r){ return fract(uP/6.2831853 - s + 0.055*sin(v*8.0 + uSd.x) + 0.03*sin(v*21.0 + uSd.y) + 0.014*sin(v*67.0 + uSd.z) + 0.02*r); }
// the line each closed or braided ribbon follows
vec3 spine(float t, float sh){
  float o = 6.2831853*sh/max(uSheets, 1.0), z = uLen/11.0, a = uAmp;
  if (uForm < 1.5) { float q = uKn.y*t + o, rr = 1.75 + 0.62*a*cos(q); return z*vec3(rr*cos(uKn.x*t), rr*sin(uKn.x*t), 0.78*a*sin(q)); }          // torus knot
  if (uForm < 2.5) { float rr = 0.75 + 1.7*(sh + 0.6)/uSheets, g = sh*0.8 + uP*(mod(sh, 2.0) < 0.5 ? 1.0 : -1.0), y = rr*sin(t); return z*vec3(rr*cos(t), y*cos(g), y*sin(g) + 0.12*a*sin(uKn.y*t)); }   // gimbal rings
  if (uForm < 3.5) { float x = (t/6.2831853 - 0.5)*uLen, q = x*uWaves*2.0 + o - uP; return vec3(x, 0.95*a*sin(q), 0.55*a*sin(2.0*q)); }         // braid
  float q = uKn.y*t + o + uP, rr = 1.85 + 0.55*a*sin(q); return z*vec3(rr*cos(t), rr*sin(t), 0.42*a*sin(2.0*q));                                // wreath: a braid closed into a ring
}
vec3 silk(float s, float v, float sh, vec4 r){
  float k = sh*2.399, x = (s - 0.5)*uLen;
  float a = uSd.x + k, b = uSd.y + k*1.7, c = uSd.z + k*0.6;
  float m = uMove, f = uFoldF, g = uFold, bx = uForm < 0.5 ? x : 0.0;
  float w = v + uBunch*(0.050*sin(v*17.0 + bx*0.6 + a) + 0.028*sin(v*41.0 - bx*0.9 + b) + 0.012*sin(v*97.0 + bx*0.5 + c) + 0.0035*sin(v*311.0 + bx*0.4 + a));   // threads gather in uneven bundles
  vec3 p;
  if (uForm < 0.5) {                                             // veil
    p = vec3(x, uAmp*(0.7*sin(x*uWaves + a + m*sin(uP + k)) + 0.35*sin(x*uWaves*1.83 + b - m*1.3*sin(uP + 1.0))),
                uAmp*0.8*sin(x*uWaves*0.77 + c + m*sin(uP + 2.0 + k)));
    float cs = uSheets > 1.5 ? sh/(uSheets - 1.0) - 0.5 : 0.0;
    p.yz += uSpread*vec2(cs, 0.7*sin(k*1.3))*2.0;
    float th = uTwist*(1.6*sin(x*0.55 + b + m*0.6*sin(uP + k)) + 0.8*sin(x*1.1 + c)) + k*0.8;
    float wd = w*uSheetW*(1.0 - uPinch*(0.5 + 0.5*sin(x*0.95 + c + m*0.7*sin(uP))));
    p.yz += wd*vec2(cos(th), sin(th));
  } else {                                                       // a ribbon wound around a spine; whole turns, so closed forms close
    float t = s*6.2831853; p = spine(t, sh);
    vec3 tg = normalize(spine(t + 0.01, sh) - p), e = uForm > 2.5 && uForm < 3.5 ? vec3(0.0,1.0,0.0) : normalize(p + vec3(0.0,0.0,0.001));
    vec3 n1 = normalize(e - tg*dot(e, tg) + vec3(1e-4)), n2 = cross(tg, n1);
    float th = floor(uTwist + 0.5)*t + k*0.8 + 0.7*m*sin(uP + k);
    float wd = w*uSheetW*0.27*(1.0 - uPinch*(0.5 + 0.5*sin(t*floor(uKn.x + 1.5) + c + m*0.7*sin(uP))));
    p += wd*(n1*cos(th) + n2*sin(th)) + uSpread*0.25*(n2*sin(k*1.9 + v*3.0));
    g *= 0.30;
  }
  // folding: each step bends space with a sine of the last result, so neighbours stay neighbours
  p += g*0.60*sin(p.yzx*f*vec3(1.0,0.8,1.1) + vec3(a,b,c) + m*sin(uP + vec3(0.0,2.0,4.0)));
  p += g*0.34*sin(p.zxy*f*1.75 + vec3(b,c,a) + m*0.9*sin(uP + vec3(1.0,3.0,5.0)));
  p += g*0.17*sin(p.yzx*f*3.1 + vec3(c,a,b) + m*0.8*sin(2.0*uP + vec3(2.0,4.0,0.0)));
  float loose = step(1.0 - uFray*0.5, r.x);
  float lx = uForm < 0.5 ? x*(1.0 + r.y*2.0) : s*6.2831853*floor(1.0 + r.y*4.0);
  p += loose*uFray*0.5*(r.yzw - 0.5)*(1.0 + sin(lx + r.z*6.28 + m*sin(uP + r.w*6.28)));
  p.x *= uSym.z; p.xy = vec2(uSym.x*p.x - uSym.y*p.y, uSym.y*p.x + uSym.x*p.y);
  if (uBurn > 0.0) { float d = burnt(s, v, r.x)/uBurn; if (d < 1.0) p += d*d*vec3(0.5*sin(p.y*2.1 + r.y*5.0 + uP*2.0), 1.7 + 1.3*r.z, 0.5*sin(p.x*2.3 + r.w*5.0 - uP)); }   // ash lifts off
  vec3 d = p - uL; float q = dot(d,d)/(uPR*uPR);
  p += d/(sqrt(dot(d,d)) + 0.05)*uPush*uPR*0.7*exp(-q);
  return p;
}
uniform float uPulse, uPulseN, uPulseV, uPulseL; uniform vec3 uBurnC;
#endif
#if KIND == 1
${GROUND}
uniform float uSize, uHLen, uLenVar, uLift, uLean, uComb, uSwirl, uDroop, uClump, uMess, uFrizz, uWind, uWindF, uUnder, uRootDark, uRecomb, uCover, uSinge, uFurrow, uWhorl, uWhorlR, uMarks, uMarkS, uMarkA, uMarkE; uniform vec3 uMarkC, uBurnC;
${HASH}${TRAIL}
// coat markings, 0..1 at a root: stripes and maze are sums of waves of one length, spots and rosettes grow around scattered points
float coat(vec2 q){
  if (uMarks < 0.5) return 0.0;
  q *= uMarkS;
  if (uMarks < 2.5) {
    float spread = uMarks < 1.5 ? 0.42 : 3.1416, sum = 0.0, base = uSd.w;
    q += 0.25*sin(q.yx*0.55 + uSd.xy);
    for (int i = 0; i < 7; i++) { float fi = float(i), an = base + spread*(fi/3.0 - 1.0); sum += cos(dot(q, vec2(cos(an), sin(an)))*4.2 + uSd.x*(fi + 1.0) + fi*fi*1.7); }
    return smoothstep(-uMarkE, uMarkE, sum*0.45 + 0.05);
  }
  vec2 n = floor(q + 40.0), f = q + 40.0 - n, at = vec2(0.0); float d1 = 9.0, id = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), h = h22(n + g + floor(uSd.x*9.0)), r = g + 0.15 + 0.7*h - f; float d = dot(r, r); if (d < d1) { d1 = d; at = r; id = h.x; } }
  float d = sqrt(d1), an = atan(at.y, at.x), rad = (0.30 + 0.12*id)*(1.0 + 0.14*sin(an*3.0 + id*40.0) + 0.08*sin(an*5.0 + id*90.0)), e = 0.06*(0.4 + uMarkE);
  if (uMarks < 3.5) return 1.0 - smoothstep(rad - e, rad + e, d);
  float ring = 1.0 - smoothstep(0.075, 0.075 + 2.0*e, abs(d - rad)); ring *= smoothstep(-0.75, -0.35, sin(an*3.0 + id*60.0));      // broken ring
  return max(ring, (1.0 - smoothstep(0.04, 0.04 + e, abs(d)))*step(0.5, id));
}
#endif
#if KIND == 3
uniform float uBedX, uBedZ, uFireH, uTongue, uGather, uTurb, uTurbF, uRise, uFlick, uBreak, uCurl, uOnLand, uWalk;
${GROUND}${PATH}
vec3 flame(float s, float hgt, vec2 base){
  float y = s*hgt, k = clamp(y/uFireH, 0.0, 1.3);
  vec2 c = base*(1.0 - (1.0 - uWalk)*uGather*smoothstep(0.0, 0.9, k));
  float prof = pow(s + 0.02, 0.35)*pow(max(0.0, 1.0 - s), 0.75)*1.5, an = aB.x*6.283 + uCurl*y;
  vec3 p = vec3(c.x + cos(an)*aB.y*uTongue*prof, y, c.y + sin(an)*aB.y*uTongue*prof);
  float am = uTurb*smoothstep(0.0, 0.9, k), f = uTurbF, q = uP*floor(uRise + 0.5);   // whole waves per loop keep it seamless
  if (uOnLand > 0.5) p.y += ground(base);
  p.x += am*(0.50*sin(y*1.7*f - q + c.y*1.6 + uSd.x) + 0.30*sin(y*3.4*f - q*2.0 + c.x*2.3 + c.y + uSd.y) + 0.14*sin(y*6.9*f - q*3.0 + aB.z*6.283));
  p.z += am*(0.45*sin(y*1.5*f - q + c.x*1.7 + uSd.z) + 0.30*sin(y*3.1*f - q*2.0 + c.y*2.1 + uSd.w) + 0.12*sin(y*7.3*f - q*3.0 + aB.z*9.0));
  vec3 d = p - uL; float qd = dot(d,d)/(uPR*uPR);
  p += d*vec3(1.0,0.35,1.0)/(sqrt(dot(d,d)) + 0.05)*uPush*uPR*0.7*exp(-qd);
  return p;
}
#endif
#if KIND == 4
uniform float uSize, uLineL, uLineC, uLineV, uFurrow;
${HASH}${TRAIL}${WATER}
vec2 current(float s, float al, float be){                     // neighbouring lines bend together, like a real current
  al += (s - 0.5)*uLineL*(0.4 + 1.2*aB.y);
  float z = be + uLineC*(sin(al*0.7 + be*0.5 + uSd.x) + 0.5*sin(al*1.6 - be*0.9 + uSd.y) + 0.28*sin(al*3.1 + be*1.7 + uSd.z));
  al += uLineC*0.5*sin(be*1.1 + uSd.w);
  vec2 d = vec2(cos(uWD), sin(uWD)); return d*al + vec2(-d.y, d.x)*z;
}
#endif
#if KIND == 5
uniform float uStH, uStW, uArc, uTurn, uUpV, uBend, uDebris, uWisp; uniform vec2 uHome;
${GROUND}
vec3 twister(float s, float y0, float rs, float turn, bool bit){
  float k = clamp(y0 + (s - 0.5)*(bit ? 0.004 : 0.10 + 0.12*aB.w), 0.0, 1.0);
  float rd = uStW*(0.09 + 0.24*k + 0.95*k*k*k*k)*rs, an = aA.y*6.2831853 + turn*uP + (s - 0.5)*(bit ? 0.05 : uArc)*(0.6 + 0.8*aA.z)/(0.55 + 0.45*rs) + k*5.0;
  vec2 ax = uBend*k*(0.35 + 0.65*k)*vec2(sin(k*3.2 + uP + uSd.x) + 0.4*sin(k*7.0 - uP*2.0), cos(k*2.6 - uP + uSd.y));
  vec2 c = mix(uL.xz, uHome, k*0.75) + ax;
  return vec3(c.x + cos(an)*rd, k*uStH + (uSea > 0.5 ? 0.0 : ground(uL.xz)*(1.0 - k)) + 0.05*uStW*sin(an*2.0 + aB.y*6.0), c.y + sin(an)*rd);
}
#endif
#if KIND == 6
${HASH}
float jag(float x, float id){ float i = floor(x), f = x - i; return mix(h22(vec2(i, id)).x, h22(vec2(i + 1.0, id)).x, f) - 0.5; }
vec3 boltAt(float u, float id){
  float pin = min(1.0, min(u, 1.0 - u)*7.0), z = uBolt.z*13.0 + id;
  vec3 n = vec3(jag(u*4.0, z), 0.0, jag(u*4.0, z + 7.0))*1.5 + vec3(jag(u*13.0, z + 1.0), 0.3*jag(u*11.0, z + 3.0), jag(u*13.0, z + 8.0))*0.62 + vec3(jag(u*41.0, z + 2.0), 0.0, jag(u*41.0, z + 9.0))*0.20;
  return mix(uBoltA, uBoltB, u) + n*pin*length(uBoltA - uBoltB)*0.19;
}
vec3 zap(float s){
  if (aA.x < 0.5) return boltAt(s, 0.0);
  float u0 = aA.y, L = aA.z; vec3 b = boltAt(clamp(u0 + s*L*0.6, 0.0, 1.0), aA.x*3.7), o = boltAt(u0, 0.0), o2 = boltAt(u0, aA.x*3.7);
  return o + (b - o2) + vec3(cos(aB.x*6.283), -0.25, sin(aB.x*6.283))*s*L*length(uBoltA - uBoltB)*0.55;
}
#endif
#if KIND == 2
uniform vec3 uBox, uDrift, uCtr; uniform float uStreak, uSway;
#endif

void main(){
  float s = aC.x, wid = uW, fade = 1.0, colT = 0.0;
  vec3 p, p2, T, N = vec3(0.0,1.0,0.0);
#if KIND == 0
  vec4 r = aB;
  p = silk(s, aA.x, aA.y, r); p2 = silk(s + 0.004, aA.x, aA.y, r);
  T = normalize(p2 - p);
  bool open_ = uForm < 0.5 || (uForm > 2.5 && uForm < 3.5);
  fade = (open_ ? smoothstep(0.0,0.10,s)*smoothstep(1.0,0.90,s) : 1.0)*(0.45 + 0.6*r.y + 1.8*pow(r.z, 9.0));
  float k2 = aA.y*2.399;
  colT = uColorBy < 0.5 ? (open_ ? s : 0.5 - 0.5*cos(s*6.2831853)) : uColorBy < 1.5 ? aA.x + 0.5 : uColorBy < 2.5 ? 0.5 + 0.5*sin(k2*1.9 + uSd.w + (open_ ? s*2.6 : 0.0) + aA.x*1.4) : r.z;
  vUV = vec2(s, aA.x + 0.5);
  float ks = 1.0;
#endif
#if KIND == 1
  vec2 xz = aA.xy*uSize;
  N = groundN(xz);
  vec3 root = vec3(xz.x, ground(xz), xz.y);
  float a = uComb + uSwirl*(sin(xz.x*0.55 + uSd.x + uRecomb*sin(uP)) + sin(xz.y*0.7 + uSd.y + uRecomb*cos(uP)) + 0.6*sin((xz.x + xz.y)*1.1 + uSd.z + uRecomb*sin(uP*2.0 + 1.0)));
  vec3 t = vec3(cos(a), 0.0, sin(a)); t = normalize(t - N*dot(t,N));
  // whorls: the coat turns around a few points, like a crown of hair
  vec2 q2 = xz/uWhorlR + 20.0, cw = floor(q2), fw = q2 - cw; vec2 turn = vec2(0.0); float tw = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), h = h22(cw + g + floor(uSd.y*7.0)), e = fw - g - 0.2 - 0.6*h; float w = exp(-dot(e, e)*5.0), sgn = h.x > 0.5 ? 1.0 : -1.0; turn += w*(e*0.55 + sgn*vec2(-e.y, e.x))/(length(e) + 0.05); tw = max(tw, w); }
  vec3 tw3 = vec3(turn.x, 0.0, turn.y); tw3 -= N*dot(tw3, N); t = normalize(mix(t, tw3 + 1e-4, clamp(uWhorl*tw*1.6, 0.0, 1.0)) + 1e-5);
  // the furrow left by the wandering point: hair parts to both sides of where it has been, and closes again
  vec2 sd2, tr = trailAt(xz, uPR, sd2); vec3 rad = vec3(sd2.x, 0.0, sd2.y); float near = tr.x, fresh = tr.y;
  rad -= N*dot(rad, N); rad /= length(rad) + 0.02;
  float mk = coat(xz)*uMarkA, burn = clamp(near*uSinge*1.4, 0.0, 1.0);
  float gn = 0.5 + 0.21*sin(xz.x*1.1 + uSd.x + 1.3*sin(xz.y*0.7 + uSd.z)) + 0.19*sin(xz.y*1.3 + uSd.y + 1.1*sin(xz.x*0.9)) + 0.10*sin(xz.x*3.1 - xz.y*2.7 + uSd.w);
  float grow = uCover > 0.995 ? 1.0 : smoothstep(-0.13, 0.13, gn - 1.0 + uCover*1.0 + (aA.z - 0.5)*0.10);
  float wv = dot(xz, vec2(cos(uComb), sin(uComb)))*uWindF;
  float wind = uWind*(0.6*sin(wv - uP*2.0 + sin(xz.y*0.9 + uSd.z)*1.3) + 0.35*sin(wv*2.3 - uP*3.0 + xz.x*0.6) + 0.18*sin(uP*5.0 + aA.z*6.283));
  vec3 mess = (vec3(aA.z, aB.w, aA.w) - 0.5)*uMess;
  vec3 lean = mix(t*uLean, rad*1.1, clamp(near*uPush, 0.0, 1.0)) + t*wind + rad*near*uPush*0.7 + mess;
  vec3 d0 = normalize(N*uLift + lean*0.55 + mess*0.4);
  vec3 d1 = normalize(N*uLift*0.45 + lean*1.4 - vec3(0.0, uDroop, 0.0));
  float patchy = 0.5 + 0.5*sin(xz.x*1.3 + uSd.w)*sin(xz.y*1.1 + uSd.x);
  float len = uHLen*(1.0 - uLenVar*(0.55*aA.w + 0.45*patchy))*(0.05 + 0.95*grow)*(1.0 - 0.72*burn)*(1.0 + 0.12*mk);
  float fz = (uFrizz + burn*3.0)*len*0.12;
  vec3 sd = normalize(cross(N, t));
  vec3 wob = (sd*sin(s*9.0 + aA.z*6.283) + N*cos(s*7.0 + aB.w*6.283))*fz*s;
  p = root + len*(d0*(s - 0.5*s*s) + d1*0.5*s*s) + vec3(aB.x, 0.0, aB.y)*uSize*uClump*s*s + wob;
  T = normalize(mix(d0, d1, s)*len + vec3(aB.x, 0.0, aB.y)*uSize*uClump*2.0*s + (sd*cos(s*9.0 + aA.z*6.283)*9.0 - N*sin(s*7.0 + aB.w*6.283)*7.0)*fz*s + 1e-5);
  wid *= (0.7 + 0.6*aB.w)*pow(1.0 - s*0.97, 0.55);
  vec2 ed = abs(aA.xy)*2.0;
  fade = smoothstep(1.0, 0.8, max(ed.x, ed.y))*(0.55 + 0.9*aB.z*aA.w + 0.25*aA.z)*step(0.04, grow);
  float ks = mix(1.0, pow(s, 1.6), uRootDark);
  colT = uColorBy < 0.5 ? s : uColorBy < 1.5 ? aA.x + 0.5 : uColorBy < 2.5 ? aB.z : aA.z;
  vUV = vec2(aA.x + 0.5, 0.5 - aA.y);
#endif
#if KIND == 3
  vec2 base = aA.xy*vec2(uBedX, uBedZ); float env = 1.0;
  if (uWalk > 0.5) {                                             // wildfire: each tongue stands where the point passes, flares up behind it and dies down
    float ph = fract(aB.z*17.31); base = walk(ph*6.2831853) + aA.xy*uTongue*3.2;
    float age = fract(uP/6.2831853 - ph)/max(uTrail, 0.02); env = smoothstep(0.0, 0.10, age)*(1.0 - smoothstep(0.35, 1.0, age));
  }
  float hgt = uFireH*(0.35 + 0.85*aB.z)*(uWalk > 0.5 ? env : 1.0 - 0.6*dot(aA.xy, aA.xy)*4.0*0.8)*(0.75 + 0.35*aA.z)*(1.0 + uFlick*0.4*sin(uP*floor(5.0 + aB.z*11.0) + aB.z*40.0));
  hgt = max(hgt, 0.1);
  p = flame(s, hgt, base); p2 = flame(s + 0.01, hgt, base); T = normalize(p2 - p + vec3(0.0,1e-5,0.0));
  float lick = 0.5 + 0.5*sin(s*hgt*2.4*uTurbF - uP*floor(uRise + 0.5) + aB.z*50.0 + aA.w*1.5);
  float body = 1.0 - uBreak*smoothstep(0.25, 0.8, s)*(1.0 - smoothstep(0.35, 0.75, lick));
  fade = smoothstep(0.0, 0.32, s)*pow(1.0 - s, 0.8)*body*(0.25 + 1.5*aA.w*aA.w)*(0.35 + 1.1*lick)*(0.4 + 1.1*fract(aB.z*7.31))*smoothstep(0.0, 0.25, env);
  float heat = clamp((1.0 - s*(0.8 + 0.4*aA.z))*(1.0 - 0.6*aB.y*aB.y)*(0.72 + 0.4*lick), 0.0, 1.0);
  colT = uColorBy < 0.5 ? heat : uColorBy < 1.5 ? aA.x + 0.5 : uColorBy < 2.5 ? aB.z : aA.z;
  wid *= mix(1.3, 0.5, s)*(0.6 + 0.8*aB.w); vUV = vec2(aA.x + 0.5, s); float ks = 1.0;
#endif
#if KIND == 4
  float t_ = uP/6.2831853, run = fract(aA.x + t_*floor(uLineV*(0.5 + aB.x) + 0.5)), zz = (aA.y - 0.5)*2.0;
  float al = (run - 0.5)*uSize, be = sign(zz)*pow(abs(zz), 1.25)*0.5*uSize;
  vec2 q0 = current(s, al, be), q1 = current(s + 0.02, al, be), sd2, sd3; vec2 tr = trailAt(q0, uWkR, sd2), tr1 = trailAt(q1, uWkR, sd3);
  q0 += sd2/(length(sd2) + 0.02)*tr.x*uWkR*0.45*uWake; q1 += sd3/(length(sd3) + 0.02)*tr1.x*uWkR*0.45*uWake;
  float hh0 = waterH(q0, tr);
  p = vec3(q0.x, uLevel + hh0 + 0.012, q0.y); p2 = vec3(q1.x, uLevel + waterH(q1, tr1) + 0.012, q1.y); T = normalize(p2 - p + vec3(1e-5));
  fade = smoothstep(0.0, 0.2, s)*smoothstep(1.0, 0.7, s)*smoothstep(0.0, 0.1, run)*smoothstep(1.0, 0.9, run)*(1.0 - 0.92*iceAt(q0))*(0.3 + 1.4*aB.z*aB.z);
  float crest = clamp(0.35 + hh0/(uWH + 0.02)*0.9, 0.0, 1.3); fade *= 0.15 + crest*crest;
  colT = uColorBy < 0.5 ? clamp(crest*0.8 + 0.15, 0.0, 1.0) : uColorBy < 1.5 ? aA.y : uColorBy < 2.5 ? 0.5 + 0.5*sin(be*1.7 + uSd.w) : aB.w;
  vUV = vec2(run, aA.y); float ks = 1.0; float fresh = tr.y;
#endif
#if KIND == 5
  bool bit = aA.w < uDebris; float y0 = fract(aA.x + uP/6.2831853*floor(uUpV*(0.5 + aB.x) + 0.5));
  float turn = floor(uTurn*(0.65 + 0.7*aB.y) + 0.5), rs = aB.z < uWisp ? 1.15 + 1.3*aA.z : 0.80 + 0.26*aA.z; if (bit) { rs = 0.9 + 2.2*aA.z*aA.z; y0 *= 0.45; }
  p = twister(s, y0, rs, turn, bit); p2 = twister(s + 0.01, y0, rs, turn, bit); T = normalize(p2 - p + vec3(1e-5));
  float kk = clamp((p.y)/uStH, 0.0, 1.0);
  fade = smoothstep(0.0, 0.25, s)*smoothstep(1.0, 0.75, s)*(1.0 - smoothstep(0.72, 1.0, y0/(bit ? 0.45 : 1.0)))*smoothstep(0.0, 0.03, y0)*(rs > 1.1 && !bit ? 0.8 : 1.0)*(0.12 + 1.9*pow(aB.w, 4.0))*mix(0.30, 1.0, smoothstep(0.0, 0.7, kk));   // few strong strands over many faint ones; thinner where they crowd
  if (bit) { wid *= 2.0 + 3.0*aB.w; fade = 1.4*smoothstep(0.0, 0.02, y0); }
  colT = uColorBy < 0.5 ? kk : uColorBy < 1.5 ? 0.5 + 0.5*sin(aA.y*6.283) : uColorBy < 2.5 ? (bit ? 0.0 : rs > 1.1 ? 1.0 : 0.5) : aB.w;
  vUV = vec2(aA.y, kk); float ks = 1.0;
#endif
#if KIND == 6
  p = zap(s); p2 = zap(s + 0.004); T = normalize(p2 - p + vec3(0.0,-1e-5,0.0));
  bool mainB = aA.x < 0.5; fade = (mainB ? smoothstep(0.0, 0.16, s) : 0.55*(1.0 - s)*(1.0 - s))*uBolt.w; wid *= mainB ? 1.6 : 0.8*(1.0 - 0.7*s);
  vUV = vec2(s, 0.0); float ks = 1.0;
#endif
#if KIND == 2
  vec3 cyc = floor(uDrift*(0.6 + aB.xyz*1.4) + 0.5);          // whole laps per loop, so the dust loops too
  vec3 f = fract(aA.xyz + cyc*uP/6.2831853);
  p = uCtr + (f - 0.5)*uBox;
  p += uSway*0.35*sin(uP*vec3(1.0,2.0,1.0) + aB.wxy*6.283);
  T = normalize(uDrift*uBox + vec3(0.0001,0.001,0.0));
  float sz = 0.35 + 1.3*aA.w*aA.w;
  p += T*(s - 0.5)*(wid*sz + uStreak*0.25*sz);
  wid *= sz;
  vec3 e = min(f, 1.0 - f); fade = smoothstep(0.0, 0.12, min(e.x, min(e.y, e.z)))*(0.55 + 0.45*sin(uP*floor(2.0 + aB.w*7.0) + aB.x*6.283));
  fade *= smoothstep(0.25, 0.6, distance(p, uEye)/uBox.y);     // none right in front of the lens
  float ks = 1.0; colT = 1.0; vUV = vec2(aA.x, aA.y);
#endif

  if (uPool > 0.5) {                                             // over water: what is below the surface goes, and the mirror pass is drawn upside down
    float dy = p.y - uLevel; fade *= smoothstep(0.0, 0.06, dy);
    if (uFlip > 0.5) { p.y = uLevel - dy; float sh = 0.10*min(dy, 1.5); p.x += sh*sin(dy*7.0 - uP*9.0 + p.z*2.0) + 0.4*sh*sin(dy*17.0 + uP*14.0 + p.x*3.0); T.y = -T.y; }
  }
  // strand lighting (Kajiya-Kay): a thread is brightest where the light strikes it side-on
  vec3 V = normalize(uEye - p);
  float tk = dot(T, uKD), sk = sqrt(max(0.0, 1.0 - tk*tk));
  float th = dot(T, normalize(uKD + V)), hh = pow(sqrt(max(0.0, 1.0 - th*th)), 40.0);
#if KIND == 1
  float wrap = clamp(dot(N, uKD)*0.95 + 0.12, 0.03, 1.0);
#else
  float wrap = 1.0;
#endif
  vec3 toL = normalize(uL - p); float tl = dot(T, toL), sl = sqrt(max(0.0, 1.0 - tl*tl));
#if KIND == 1
  float sheen = 0.10 + 0.90*pow(sk, 5.0);                       // bands that follow the comb direction
#else
  float sheen = 0.25 + 0.75*sk*sk;
#endif
  vLit = (vec3(uAmb) + uKC*uKI*wrap*sheen)*ks;
  float g = glow(p);
#if KIND == 1
  float face = clamp(dot(N, toL)*1.3 + 0.05, 0.0, 1.0); face *= 0.25 + 0.75*sl*sl;        // the light catches slopes that face it
  g *= face; 
#endif
  vAsh = 0.0; vMark = vec3(0.0); vMk = 0.0;
  vLit += uLC*g*(0.35 + 0.65*sl)*mix(0.45, 1.0, ks);
  vAdd = (uKC*uKI*wrap*hh*uSpec*0.7 + uLC*g*uSpec*0.35*pow(sl, 12.0))*ks;

#if KIND == 0
  if (uPulse > 0.0) {                                            // light runs along the threads: a bright head and a fading tail
    float dirn = mod(aA.y, 2.0) < 0.5 ? 1.0 : -1.0, x = fract(dirn*s*uPulseN - uP/6.2831853*uPulseV + 0.10*sin(aA.x*9.0 + uSd.x) + 0.10*(r.w - 0.5) + aA.y*0.37);
    float hd = exp(-(1.0 - x)/(0.02 + 0.30*uPulseL))*smoothstep(1.0, 0.985, x);
    vAdd += uLC*uPulse*hd*(0.5 + r.y)*2.2; vLit += uLC*uPulse*hd*0.8;
  }
  if (uBurn > 0.0) {
    float bd = burnt(s, aA.x, aB.x), bk = bd/uBurn, in_ = step(bk, 1.0);
    float hot = exp(-bd*70.0) + 0.55*exp(-(1.0 - bd)*110.0);
    vAsh = in_*smoothstep(0.02, 0.30, bk); fade *= mix(1.0, 1.0 - smoothstep(0.35, 0.95, bk), in_); fade *= 1.0 + 1.5*hot;
    fade *= smoothstep(uBurn, uBurn*1.0 + 0.10, bd) + in_;
    vLit *= mix(1.0, 0.12, in_*smoothstep(0.0, 0.12, bk)); vAdd += uBurnC*(hot*3.2 + in_*1.5*exp(-bk*3.5));
  }
#endif
#if KIND == 1
  vMark = uMarkC; vMk = mk*(1.0 - burn);
  vAdd *= 1.0 - 0.9*vMk;                                          // dark markings stay dark, without a grey shine
  vAdd += uLC*uFurrow*fresh*(0.10 + 0.9*(1.0 - s)*(1.0 - s))*(0.35 + 0.65*aA.z);   // the furrow glows from its roots
  vLit *= 1.0 - 0.93*burn; vAdd += uBurnC*burn*smoothstep(0.75, 1.0, s)*step(0.55, aB.w)*1.6;
#endif
#if KIND == 4
  vAdd += uLC*uFurrow*fresh*(0.4 + 0.9*aB.w);                    // the wake glows, like plankton
#endif
#if KIND == 5
  { float side = 0.45 + 0.55*clamp(dot(normalize(vec3(p.x - uL.x, 0.3, p.z - uL.z)), uKD), -0.6, 1.0); vLit *= side; vec3 bd = p - mix(uBoltA, uBoltB, clamp((uBoltA.y - p.y)/(uBoltA.y - uBoltB.y + 0.01), 0.0, 1.0)); vLit += uBoltC*uBolt.w*1.6/(1.0 + dot(bd, bd)*0.9); }
#endif
#if KIND == 6
  vLit = vec3(0.0); vAdd = uBoltC*7.0 + vec3(3.0);
#endif
#if KIND == 3
  vLit = vec3(0.35 + 0.9*heat) + uLC*glow(p)*0.6; vAdd = uLC*glow(p)*uSpec*0.05;   // fire is its own light
#endif
  vec4 c0 = uVP*vec4(p, 1.0), c1 = uVP*vec4(p + T*0.01, 1.0);
  float w0 = max(c0.w, 0.02), w1 = max(c1.w, 0.02);
  vec2 dir = (c1.xy/w1 - c0.xy/w0)*uRes; float dl = length(dir);
  dir = dl > 1e-6 ? dir/dl : vec2(1.0, 0.0);
  float px = wid*uFocal*uRes.y*0.25/w0;                        // half width in pixels
  float hw = max(px, 0.5), cov = min(1.0, px/0.5);
  float coc = min(uDof*abs(c0.w - uFocus)/w0*uRes.y*0.012, uRes.y*0.02);
  float hf = hw + coc; cov *= hw/hf;
  float e2 = hf + 0.8 + coc*0.4;
  vS = aC.y*e2; vHw = hf; vSoft = 0.5 + coc*0.4;
#if KIND == 1
  vA = cov*fade*smoothstep(0.5, 1.7, c0.w);                    // hairs brushing the lens fade out
#else
  vA = cov*fade*smoothstep(0.03, 0.45, c0.w);
#endif
  vT = clamp(colT, 0.0, 1.0); vG = s;
  vF = exp(-uFog*max(c0.w, 0.0)*0.12);
  vLit *= uBright; vAdd *= uBright;
#if KIND == 4
  c0.z -= 0.004*c0.w;                                            // just in front of the surface it lies on
#endif
  c0.xy += vec2(-dir.y, dir.x)*aC.y*e2/uRes*2.0*c0.w;
  gl_Position = c0;
}`;

export const strandFS = `precision highp float;
uniform sampler2D uGrad, uPhoto; uniform float uUsePhoto, uOpac, uGrain, uDust; uniform vec3 uBg, uDustC; uniform vec4 uCrop;
varying float vS, vHw, vSoft, vA, vT, vG, vF; varying vec3 vLit, vAdd, vMark; varying vec2 vUV; varying float vAsh, vMk;
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
void main(){
  float c = smoothstep(vHw + vSoft, vHw - vSoft, abs(vS))*vA;
  vec3 b = texture2D(uGrad, vec2(vT*0.996 + 0.002, 0.5)).rgb;
  if (uUsePhoto > 0.5) b = texture2D(uPhoto, vUV*uCrop.xy + uCrop.zw).rgb;
  b = pow(b, vec3(2.2)); b = mix(b, vMark, vMk);
  if (vAsh > 0.0) c *= step(vAsh*0.80, h21(floor(vec2(vG*260.0, vUV.y*3000.0))));   // burnt thread breaks into sparks
  if (uDust > 0.5) b = uDustC;
  else if (uGrain > 0.0) c *= mix(1.0, 2.2*step(0.45, h21(floor(vec2(vG*900.0, vUV.y*4000.0 + vUV.x*17.0)))), uGrain);
  c = min(c, 1.0);
  vec3 col = b*vLit + vAdd*(0.4 + 0.6*b);
  gl_FragColor = vec4((col*vF + uBg*(1.0 - vF)*uOpac)*c, c*uOpac);
}`;

export const groundVS = `${HEAD}
attribute vec2 aG;
${GROUND}${LIGHT}
uniform mat4 uVP; uniform vec3 uEye; uniform float uSize, uUnder, uHLen;
varying vec3 vC; varying float vF, vE;
void main(){
  vec2 q = sign(aG)*pow(abs(aG)*2.0, vec2(1.3))*0.5;
  vec2 xz = q*uSize; vec3 N = groundN(xz);
  vec3 p = vec3(xz.x, ground(xz), xz.y);
  float graze = 1.0 - abs(dot(N, normalize(uEye - p)));        // sink at a grazing view, so hairs just past a crest still show over it
  p += N*uHLen*(uUnder - 0.32*graze*graze*graze);
  vec4 c = uVP*vec4(p, 1.0);
  float wrap = clamp(dot(N, uKD)*0.65 + 0.35, 0.0, 1.0);
  vec3 toL = normalize(uL - p);
  vC = uKC*uKI*wrap*0.03 + uAmb*0.02 + uLC*glow(p)*0.10*(0.25 + 0.75*max(dot(N, toL), 0.0));
  vF = exp(-uFog*max(c.w, 0.0)*0.12);
  vE = smoothstep(1.0, 0.8, max(abs(q.x), abs(q.y))*2.0);
  gl_Position = c;
}`;
export const groundFS = `precision highp float;
varying vec3 vC; varying float vF, vE; uniform vec3 uBg; uniform float uBright;
void main(){ gl_FragColor = vec4(mix(uBg, vC*uBright, vF*vE), 1.0); }`;

export const quadVS = `attribute vec2 aQ; varying vec2 vUv; void main(){ vUv = aQ*0.5 + 0.5; gl_Position = vec4(aQ, 0.0, 1.0); }`;
export const downFS = `precision highp float; varying vec2 vUv; uniform sampler2D uT; uniform vec2 uPx;
void main(){ vec4 c = texture2D(uT, vUv)*4.0;
  c += texture2D(uT, vUv + uPx*vec2(1.0,1.0)) + texture2D(uT, vUv + uPx*vec2(-1.0,1.0)) + texture2D(uT, vUv + uPx*vec2(1.0,-1.0)) + texture2D(uT, vUv - uPx);
  gl_FragColor = min(c/8.0, vec4(400.0)); }`;
export const upFS = `precision highp float; varying vec2 vUv; uniform sampler2D uT, uB; uniform vec2 uPx; uniform float uWide;
void main(){ vec3 c = vec3(0.0);
  c += texture2D(uT, vUv + uPx*vec2(-1.0,-1.0)).rgb + texture2D(uT, vUv + uPx*vec2(1.0,-1.0)).rgb + texture2D(uT, vUv + uPx*vec2(-1.0,1.0)).rgb + texture2D(uT, vUv + uPx).rgb;
  c += 2.0*(texture2D(uT, vUv + uPx*vec2(1.0,0.0)).rgb + texture2D(uT, vUv - uPx*vec2(1.0,0.0)).rgb + texture2D(uT, vUv + uPx*vec2(0.0,1.0)).rgb + texture2D(uT, vUv - uPx*vec2(0.0,1.0)).rgb);
  c += 4.0*texture2D(uT, vUv).rgb;
  gl_FragColor = vec4(mix(texture2D(uB, vUv).rgb, c/16.0, uWide), 1.0); }`;
export const postFS = `precision highp float; varying vec2 vUv; uniform sampler2D uT, uB; uniform vec2 uRes; uniform float uBloom, uExpo, uContrast, uSat, uVig, uNoise, uChroma, uFrame;
float h(vec2 p){ vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
void main(){
  vec2 c = vUv - 0.5; vec3 col;
  if (uChroma > 0.0) { vec2 o = c*dot(c,c)*uChroma*0.12;
    col = vec3(texture2D(uT, vUv + o).r, texture2D(uT, vUv).g, texture2D(uT, vUv - o).b); }
  else col = texture2D(uT, vUv).rgb;
  col += texture2D(uB, vUv).rgb*uBloom;
  col *= uExpo;
  col = 1.0 - exp(-max(col, 0.0));
  float vg = 1.0 - uVig*smoothstep(0.1, 0.75, dot(c,c)*1.7); col *= vg;
  col = pow(col, vec3(1.0/2.2));
  float l = dot(col, vec3(0.299,0.587,0.114)); col = mix(vec3(l), col, uSat);
  col = mix(col, col*col*(3.0 - 2.0*col), uContrast);
  float n = h(floor(vUv*uRes) + uFrame*17.0) - 0.5;
  col += n*(uNoise*0.22 + 1.0/255.0);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;


/* ---------------- dirt ---------------- */
export const dirtVS = `${HEAD}
attribute vec2 aG;
${GROUND}
uniform mat4 uVP; uniform float uSize, uFog;
varying vec3 vP, vN; varying float vF, vE;
void main(){
  vec2 q = sign(aG)*pow(abs(aG)*2.0, vec2(1.3))*0.5, xz = q*uSize;
  vN = groundN(xz); vP = vec3(xz.x, ground(xz), xz.y); vec4 c = uVP*vec4(vP, 1.0);
  vF = exp(-uFog*max(c.w, 0.0)*0.12); vE = smoothstep(1.0, 0.8, max(abs(q.x), abs(q.y))*2.0); gl_Position = c;
}`;
export const dirtFS = `${HEAD}
varying vec3 vP, vN; varying float vF, vE; uniform sampler2D uGrad; uniform float uBright, uCrackG, uLumpy;
${LIGHT}${HASH}${CRACK}
float vn(vec2 p){ vec2 i = floor(p), f = p - i; f = f*f*(3.0 - 2.0*f); return mix(mix(h22(i).x, h22(i + vec2(1.0,0.0)).x, f.x), mix(h22(i + vec2(0.0,1.0)).x, h22(i + 1.0).x, f.x), f.y); }
float lumps(vec2 p){ p += 90.0; return vn(p*3.0)*0.5 + vn(p*8.0)*0.27 + vn(p*21.0)*0.14 + vn(p*55.0)*0.08; }
void main(){
  float e = 0.012, h = lumps(vP.xz), k = crackD(vP.xz);
  vec3 N = normalize(vN + vec3(h - lumps(vP.xz + vec2(e,0.0)), 0.0, h - lumps(vP.xz + vec2(0.0,e)))/e*0.22*uLumpy);
  vec3 b = pow(texture2D(uGrad, vec2(clamp(h*1.3 - 0.25, 0.02, 0.98), 0.5)).rgb, vec3(2.2))*0.55;
  float cw = uCrack*0.16*(0.35 + 1.1*h), open_ = uCrack > 0.0 ? 1.0 - smoothstep(cw*0.55, cw, k) : 0.0;
  vec3 tl = uL - vP; float g = glow(vP);
  vec3 col = b*(uAmb + uKC*uKI*max(dot(N, uKD), 0.0) + uLC*g*max(dot(N, normalize(tl)), 0.0))*(0.35 + 0.9*h);
  col = mix(col, vec3(0.0), open_*0.95);
  float deep = uCrack > 0.0 ? 1.0 - smoothstep(0.0, cw*0.8, k) : 0.0;
  col += uLC*uCrackG*(deep*deep*1.6 + 0.10*exp(-k*9.0))*(0.35 + 0.65*sin(uP*2.0 + vP.x*1.1 + sin(vP.z*1.3 + uP))*0.5 + 0.33)*(0.3 + g);
  gl_FragColor = vec4(mix(uBg, col*uBright, vF*vE), 1.0);
}`;
// one clod or grain: a lumpy ball drawn on a square
export const grainVS = `${HEAD}
attribute vec2 aC; attribute vec4 aA, aB;
${GROUND}${LIGHT}${HASH}${CRACK}
uniform mat4 uVP; uniform vec3 uEye, uRt, uUp, uFw; uniform vec2 uRes; uniform float uFocal, uSize, uCrackG, uGrainS, uClods, uLoose, uHop, uHopN, uFloat, uBlow, uComb, uW, uDof, uFocus;
varying vec2 vQ, vUV; varying vec3 vK, vL; varying float vG, vPx, vA, vT, vF, vR, vSoft, vUp;
void main(){
  vec2 xz = aA.xy*uSize; float t = uP/6.2831853, fade = 1.0;
  float big = pow(aA.w, 14.0), sz = uGrainS*0.01*(0.5 + aA.z + big*uClods*9.0);
  float go = step(1.0 - uBlow, aB.w)*(1.0 - step(0.8, aA.w));      // some small grains stream along with the wind
  float run = fract(aB.x + t*floor(2.0 + aB.y*4.0)); vec2 wd = vec2(cos(uComb), sin(uComb));
  xz += go*wd*(run - 0.5)*7.0; xz += go*vec2(-wd.y, wd.x)*0.25*sin(run*9.0 + aB.z*6.28); fade *= mix(1.0, smoothstep(0.0, 0.15, run)*smoothstep(1.0, 0.85, run), go);
  vec3 N = groundN(xz), p = vec3(xz.x, ground(xz), xz.y) + N*sz*0.35;
  vUp = 0.0; if (uCrack > 0.0) { float ck = crackD(xz); fade *= smoothstep(uCrack*0.10, uCrack*0.17, ck - sz*0.4); vUp = uCrackG*exp(-max(0.0, ck - uCrack*0.12)*11.0)*exp(-max(0.0, p.y - ground(xz))*2.0); }
  vec3 d = p - uL; float near = exp(-dot(d,d)/(uPR*uPR)); vec3 rad = normalize(vec3(d.x, 0.0, d.z) + 1e-4);
  p += go*vec3(0.0, 0.10 + 0.25*aB.z*(0.5 + 0.5*sin(run*21.0 + aB.y*6.28)), 0.0);
  float loose = step(1.0 - uLoose, aB.z)*(1.0 - go);
  float f = fract(t*floor(1.0 + uHopN*(0.5 + aA.z)) + aB.x), arc = 4.0*f*(1.0 - f)*uHop*(0.3 + 0.9*aB.y)*(1.0 - 0.6*big)*(0.12 + near*1.3);
  p += loose*(N*arc + rad*arc*(f - 0.2)*0.9*uPush);
  float fl = near*uFloat*step(0.55, aB.y);
  p += fl*(1.0 - loose)*vec3(0.25*sin(uP + aB.x*6.28), (aB.y - 0.5)*3.0 + 0.12*sin(uP*floor(1.0 + aB.z*3.0) + aA.z*6.28), 0.25*cos(uP + aB.z*6.28));
  vec4 c = uVP*vec4(p, 1.0); float w = max(c.w, 0.02), px = sz*uFocal*uRes.y*0.5/w, r = max(px, 0.7);
  float coc = min(uDof*abs(c.w - uFocus)/w*uRes.y*0.012, uRes.y*0.02), R = r + coc;
  vec2 ed = abs(aA.xy)*2.0;
  vA = min(1.0, px*px/0.49)*r*r/(R*R)*fade*smoothstep(1.0, 0.8, max(ed.x, ed.y))*smoothstep(0.5, 1.4, c.w);
  vQ = vec2(aC.x*2.0 - 1.0, aC.y)*(1.0 + 1.2/R); vPx = R; vSoft = 1.0 + coc;
  vK = vec3(dot(uKD, uRt), dot(uKD, uUp), -dot(uKD, uFw)); vec3 l = normalize(uL - p); vL = vec3(dot(l, uRt), dot(l, uUp), -dot(l, uFw));
  vG = glow(p); vT = clamp(aB.z*0.75 + 0.2*aA.z + big*0.3, 0.02, 0.98); vR = aA.z*40.0 + aB.w*17.0; vF = exp(-uFog*max(c.w, 0.0)*0.12); vUV = vec2(aA.x + 0.5, 0.5 - aA.y);
  vec4 z = uVP*vec4(p + normalize(uEye - p)*min(sz*1.6, 0.5*w), 1.0); c.z = z.z/max(z.w, 0.02)*w;   // nearer in depth, so the ground doesn't slice the ball
  c.xy += vQ*R/uRes*2.0*w; gl_Position = c;
}`;
export const grainFS = `precision highp float;
varying vec2 vQ, vUV; varying vec3 vK, vL; varying float vG, vPx, vA, vT, vF, vR, vSoft, vUp;
uniform sampler2D uGrad, uPhoto; uniform vec3 uKC, uLC, uBg; uniform float uKI, uAmb, uSpec, uUsePhoto, uBright;
void main(){
  float a = atan(vQ.y, vQ.x), r = length(vQ)*(1.34 + 0.17*sin(a*2.0 + vR) + 0.11*sin(a*3.0 + vR*1.7) + 0.05*sin(a*5.0 + vR*2.3));
  float cov = clamp((1.0 - r)*vPx/vSoft + 0.5, 0.0, 1.0)*vA; if (cov < 0.004) discard;
  vec2 q = vQ*min(1.0, 0.98/max(r, 0.001)); vec3 n = vec3(q, sqrt(max(0.05, 1.0 - dot(q, q))));
vec2 g = vec2(0.0);                                             // chips and dents: slopes of waves in unrelated directions, turned per grain
  for (int i = 0; i < 7; i++) { float fi = float(i), an = vR + fi*2.4; vec2 dr = vec2(cos(an), sin(an)); g += dr*cos(dot(q, dr)*(2.6 + fi*2.1) + vR*(1.3 + fi) + 1.7*sin(dot(q, dr.yx)*(1.9 + fi)))*(0.36 - 0.028*fi); }
  n = normalize(n + vec3(g, 0.0)*0.75);
  vec3 b = uUsePhoto > 0.5 ? texture2D(uPhoto, vUV).rgb : texture2D(uGrad, vec2(vT, 0.5)).rgb; b = pow(b, vec3(2.2));
  float k = max(dot(n, vK), 0.0), l = max(dot(n, vL), 0.0), low = 0.18 + 0.82*smoothstep(-0.8, 0.7, vQ.y);
  vec3 col = b*(uAmb + uKC*uKI*k*low + uLC*vG*(l*1.2 + 0.05) + uLC*vUp*(0.25 + 1.3*max(-n.y, 0.0))) + (uKC*uKI*pow(k, 24.0) + uLC*vG*pow(l, 16.0))*uSpec*0.12*low;
  gl_FragColor = vec4(mix(uBg, col*uBright, vF)*cov, cov);
}`;


/* ---------------- water ---------------- */
export const waterVS = `${HEAD}
attribute vec2 aG;
${HASH}${TRAIL}${WATER}
uniform mat4 uVP; uniform float uSize, uFog, uPw, uLevel;
varying vec3 vP; varying float vF, vE;
void main(){
  vec2 q = sign(aG)*pow(abs(aG)*2.0, vec2(uPw))*0.5, xz = q*uSize, sd;
  vP = vec3(xz.x, uLevel + waterH(xz, trailAt(xz, uWkR, sd)), xz.y); vec4 c = uVP*vec4(vP, 1.0);
  vF = exp(-uFog*max(c.w, 0.0)*0.12); vE = smoothstep(1.0, 0.55, max(abs(q.x), abs(q.y))*2.0); gl_Position = c;
}`;
export const waterFS = `${HEAD}
varying vec3 vP; varying float vF, vE;
${GROUND}${LIGHT}${HASH}${TRAIL}${WATER}${CRACK}
uniform sampler2D uGrad; uniform vec3 uEye, uBoltC, uBoltB; uniform vec4 uBolt;
uniform float uBright, uRipple, uFoam, uClear, uRain, uFurrow, uFlood, uIceS, uFireL; uniform vec3 uFireC;
float vn(vec2 p){ vec2 i = floor(p), f = p - i; f = f*f*(3.0 - 2.0*f); return mix(mix(h22(i).x, h22(i + vec2(1.0,0.0)).x, f.x), mix(h22(i + vec2(0.0,1.0)).x, h22(i + 1.0).x, f.x), f.y); }
vec2 fine(vec2 q, float far){                                    // slopes of small ripples; the smallest fade with distance so they don't shimmer
  vec2 g = vec2(0.0);
  for (int i = 0; i < 7; i++) { float f = float(i), an = uWD + f*2.4 + uSd.z, k = 5.0 + f*4.6; vec2 d = vec2(cos(an), sin(an)); g += d*cos(dot(q, d)*k + 1.6*sin(dot(q, d.yx)*k*0.37 + f) - uP*floor(9.0 + f*4.0))*exp(-far*k*0.012); }
  return g*0.085*uRipple;
}
vec2 drops(vec2 q){                                              // rings where rain lands
  vec2 g = vec2(0.0);
  for (int l = 0; l < 3; l++) { vec2 c = q*(1.7 + float(l)*0.55) + float(l)*7.3 + 30.0, n = floor(c), h = h22(n + float(l)*19.0); if (h22(n + 3.7).y > uRain*1.1) continue;
    float t = fract(uP/6.2831853*floor(9.0 + h.x*12.0) + h.y); vec2 e = c - n - 0.33 - 0.34*h; float r = length(e), x = r - t*0.32; g += e/(r + 0.01)*sin(x*70.0)*exp(-x*x*420.0)*(1.0 - t); }
  return g*0.55;
}
void main(){
  vec2 q = vP.xz, sd, tr = trailAt(q, uWkR, sd); float e = 0.02, far = distance(uEye, vP);
  float h = waterH(q, tr), hx = waterH(q + vec2(e,0.0), trailAt(q + vec2(e,0.0), uWkR, sd)), hz = waterH(q + vec2(0.0,e), trailAt(q + vec2(0.0,e), uWkR, sd));
  float ice = iceAt(q); vec2 sl = vec2(hx - h, hz - h)/e + fine(q, far)*(1.0 - 0.8*ice); if (uRain > 0.0) sl += drops(q)*(1.0 - ice)*exp(-far*0.10);
  vec3 N = normalize(vec3(-sl.x, 1.0, -sl.y)), V = normalize(uEye - vP), Rf = reflect(-V, N); Rf.y = abs(Rf.y);
  float nv = max(dot(N, V), 0.0), fr = 0.03 + 0.97*pow(1.0 - nv, 5.0), up = clamp(h/(uWH + 0.03)*0.55 + 0.42, 0.0, 1.0);
  vec3 lo = pow(texture2D(uGrad, vec2(0.06, 0.5)).rgb, vec3(2.2)), hi = pow(texture2D(uGrad, vec2(0.94, 0.5)).rgb, vec3(2.2)), mid = pow(texture2D(uGrad, vec2(clamp(up, 0.03, 0.97), 0.5)).rgb, vec3(2.2));
  float kd = max(dot(N, uKD), 0.0), g = glow(vP);
  vec3 key = uKC*uKI, sky = uBg*1.4 + mix(lo, hi, 0.35)*uKI*0.32*exp(-Rf.y*2.6) + key*0.10*exp(-Rf.y*7.0);
  vec3 col = mix(lo*0.35, mid*0.75, up*up)*(uAmb + uKI*(0.18 + 0.5*kd)) + hi*uKC*uKI*0.35*pow(up, 3.0)*pow(max(dot(-V, uKD), 0.0)*0.5 + 0.5, 2.0);   // light through the crests
  col += uLC*g*0.25*mid;
  col = mix(col, sky, fr);
  float glint = max(dot(Rf, uKD), 0.0); col += key*(pow(glint, 420.0)*5.0 + pow(glint, 34.0)*0.10);
  vec3 l = uL - vP; float ll = max(dot(Rf, normalize(l)), 0.0); col += uLC*g*pow(ll, 60.0)*0.8;
  if (uFireL > 0.0) { vec3 fl = vec3(0.0, 1.1, 0.0) - vec3(vP.x, 0.0, vP.z); float fd = dot(fl, fl), fk = max(dot(normalize(vec3(Rf.x, 0.25*Rf.y, Rf.z)), normalize(vec3(fl.x, 0.25*fl.y, fl.z))), 0.0); col += uFireC*uFireL*(pow(fk, 50.0)*0.7 + 0.10*mid)/(1.0 + fd*0.10); }
  if (uBolt.w > 0.0) { vec3 bl = uBoltB + vec3(0.0, 1.5, 0.0) - vP; col += uBoltC*uBolt.w*(1.4*pow(max(dot(normalize(vec3(Rf.x, 0.15*Rf.y, Rf.z)), normalize(vec3(bl.x, 0.15*bl.y, bl.z))), 0.0), 40.0) + 0.05)/(1.0 + 0.03*dot(bl, bl)); }
  float lace = vn(q*6.0 + sl*1.5)*0.6 + vn(q*17.0)*0.4, foam = uFoam*smoothstep(0.62, 1.0, up + (lace - 0.5)*0.55)*smoothstep(0.38, 0.62, lace);
  float a = 1.0;
  if (uFlood > 0.5) { float d = vP.y - ground(q); if (d <= 0.0) discard; a = clamp(1.0 - exp(-d*(6.5 - 6.0*uClear)) + fr*0.8 + ice, 0.0, 1.0)*smoothstep(0.0, 0.02, d); foam += (0.35 + uFoam)*exp(-d*16.0)*smoothstep(0.35, 0.7, lace); }
  col += (hi*0.5 + 0.5)*foam*(uAmb + uKI*(0.25 + 0.6*kd))*0.8 + (hi*0.5 + 0.5)*foam*uLC*g*0.5; a = max(a, min(foam, 1.0));
  col += uLC*uFurrow*tr.y*tr.y*(0.20 + 0.8*lace)*0.55;            // glowing wake
  if (ice > 0.0) {                                               // plates of ice, with cracks between
    float k = crackD(q*uIceS)/uIceS, fro = vn(q*3.0)*0.5 + vn(q*11.0)*0.3 + vn(q*40.0)*0.2, line = 1.0 - smoothstep(0.012, 0.030 + 0.03*fro, k);
    vec3 NI = normalize(vec3((fro - vn(q*3.0 + vec2(0.05,0.0)))*0.5, 1.0, (fro - vn(q*3.0 + vec2(0.0,0.05)))*0.5));
    vec3 ic = mix(mid, vec3(0.75, 0.88, 0.95), 0.55 + 0.35*fro)*(uAmb + uKC*uKI*(0.12 + 0.6*max(dot(NI, uKD), 0.0)) + uLC*g*0.6)*(0.45 + 0.6*fro);
    ic += key*0.25*pow(glint, 24.0)*fro; ic = mix(ic, lo*0.25, line*0.9); ic += uLC*line*(0.10 + 0.8*g + uFurrow*0.5*tr.x);
    ic += 0.35*key*exp(-abs(ice - 0.5)*9.0)*(1.0 - step(0.999, ice)); col = mix(col, ic, ice);
    col += uBoltC*uBolt.w*ice*0.12;
  }
  gl_FragColor = vec4(mix(uBg, col*uBright, vF*vE)*a, a);
}`;