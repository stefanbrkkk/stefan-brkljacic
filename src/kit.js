// Drawing kit: geometry batches, the painted material, people, trees and lettering.
import * as THREE from 'three';
export { THREE };

/* ---------- small maths ---------- */
let seed = 20;
export const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const span = (a, b) => a + rnd() * (b - a);
export const pick = list => list[Math.floor(rnd() * list.length)];
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
export const backOut = k => { const c = 1.9; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; };

/* Nothing on an old street is perfectly straight. Every static vertex leans a few centimetres. */
export const lean = (x, y, z) => [
  x + .06 * Math.sin(y * .5 + x * .21) + .02 * Math.sin(y * 1.7 + x),
  y + .05 * Math.sin(x * .55 + z * .2) * clamp(y * .25),
  z + .035 * Math.sin(x * .7 + y * .45) * clamp(y * .4),
];

/* ---------- materials ---------- */
const steps = new Uint8Array(64).map((_, i) => (i < 31 ? 0 : i < 37 ? 135 : 255));
const ramp = new THREE.DataTexture(steps, 64, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;

const NOISE = `
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

/** Flat gouache: three light steps plus a broad, dry brush variation. */
export function paint(options = {}) {
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, ...options });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;' + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float br=n3(vP*vec3(.9,.7,.9))*.6+n3(vP*vec3(5.,1.3,5.)+7.)*.4;
        diffuseColor.rgb*=.93+.13*smoothstep(.35,.65,br);`);
  };
  m.customProgramCacheKey = () => 'paint' + (options.map ? 'm' : '');
  return m;
}
export const PAINT = paint();

/* ---------- geometry batches ---------- */
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), C = new THREE.Color();
const one = new THREE.Vector3(1, 1, 1);
let part = 1;

/** Collects primitives into a single mesh. Each primitive gets its own id, which the ink pass outlines. */
export class Batch {
  constructor() { this.p = []; this.n = []; this.c = []; this.a = []; }
  geo(g, x, y, z, col, r = [0, 0, 0], s = one, id = null) {
    if (g.index) g = g.toNonIndexed();
    M.compose(V.set(x, y, z), Q.setFromEuler(E.set(...r)), Array.isArray(s) ? new THREE.Vector3(...s) : s);
    g = g.clone().applyMatrix4(M);
    const tag = id ?? (part++ * .61803) % 1;
    C.set(col);
    const { position: P, normal: N } = g.attributes;
    for (let i = 0; i < P.count; i++) {
      this.p.push(P.getX(i), P.getY(i), P.getZ(i));
      this.n.push(N.getX(i), N.getY(i), N.getZ(i));
      this.c.push(C.r, C.g, C.b);
      this.a.push(tag);
    }
    return tag;
  }
  /** x and z are the centre, y is the bottom. */
  box(x, y, z, w, h, d, col, r, id) {
    const n = v => Math.max(1, Math.min(14, Math.ceil(v / 1.1)));
    return this.geo(new THREE.BoxGeometry(w, h, d, n(w), n(h), n(d)), x, y + h / 2, z, col, r, one, id);
  }
  cyl(x, y, z, top, bottom, h, col, r, seg = 14, id) { return this.geo(new THREE.CylinderGeometry(top, bottom, h, seg, Math.ceil(h / 1.1)), x, y + h / 2, z, col, r, one, id); }
  ball(x, y, z, rad, col, s = [1, 1, 1], id, r) { const n = rad < .06 ? 8 : rad < .2 ? 13 : 20; return this.geo(new THREE.SphereGeometry(rad, n, Math.ceil(n * .7)), x, y, z, col, r, s, id); }
  lathe(x, y, z, pts, col, seg = 18, id) { return this.geo(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg), x, y, z, col, undefined, one, id); }
  tube(pts, rad, col, seg = 24, id) {
    const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
    return this.geo(new THREE.TubeGeometry(c, seg, rad, 7), 0, 0, 0, col, undefined, one, id);
  }
  /** Extrudes a closed outline [x,y] by depth d, centred on z. */
  slab(x, y, z, pts, d, col, r, bevel = 0, id) {
    const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p)));
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 8 });
    g.translate(0, 0, -d / 2);
    return this.geo(g, x, y, z, col, r, one, id);
  }
  build(leaning = false) {
    if (leaning) for (let i = 0; i < this.p.length; i += 3) [this.p[i], this.p[i + 1], this.p[i + 2]] = lean(this.p[i], this.p[i + 1], this.p[i + 2]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aid', new THREE.Float32BufferAttribute(this.a, 1));
    return g;
  }
  /** The same batch as n leaning meshes, sliced along x so each can be culled. */
  chunks(n) {
    const lo = -40, wide = 80 / n, parts = Array.from({ length: n }, () => new Batch());
    for (let t = 0; t < this.a.length; t += 3) {
      const x = (this.p[t * 3] + this.p[t * 3 + 3] + this.p[t * 3 + 6]) / 3, q = parts[clamp(Math.floor((x - lo) / wide), 0, n - 1)];
      for (let i = t * 3; i < t * 3 + 9; i++) { q.p.push(this.p[i]); q.n.push(this.n[i]); q.c.push(this.c[i]); }
      q.a.push(this.a[t], this.a[t], this.a[t]);
    }
    return parts.filter(q => q.a.length).map(q => q.mesh(true));
  }
  mesh(leaning = false, material = PAINT) {
    const m = new THREE.Mesh(this.build(leaning), material);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
}
export const make = (draw, leaning, material) => { const b = new Batch(); draw(b); return b.mesh(leaning, material); };
export const group = (...kids) => { const g = new THREE.Group(); g.add(...kids); return g; };

/** Rounded rectangle outline, for slab(). */
export function pill(w, h, r, x0 = -w / 2, y0 = 0) {
  const pts = [], arc = (cx, cy, a) => { for (let i = 0; i <= 5; i++) { const t = a + i / 5 * Math.PI / 2; pts.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); } };
  arc(x0 + w - r, y0 + r, -Math.PI / 2); arc(x0 + w - r, y0 + h - r, 0); arc(x0 + r, y0 + h - r, Math.PI / 2); arc(x0 + r, y0 + r, Math.PI);
  return pts;
}

/* ---------- lettering on boards ---------- */
/** A flat board whose face is a canvas. redraw(fn) repaints it; fn gets (ctx, width, height). */
export function board(w, h, pxPerUnit = 200, options = {}) {
  const cv = document.createElement('canvas');
  cv.width = Math.round(w * pxPerUnit); cv.height = Math.round(h * pxPerUnit);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const g = new THREE.PlaneGeometry(w, h), n = g.attributes.position.count;
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n * 3).fill(1), 3));
  g.setAttribute('aid', new THREE.Float32BufferAttribute(new Array(n).fill((part++ * .61803) % 1), 1));
  const m = new THREE.Mesh(g, options.basic
    ? new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: .4, side: THREE.DoubleSide })
    : paint({ map, alphaTest: options.cut ? .5 : 0, side: options.cut ? THREE.DoubleSide : THREE.FrontSide }));
  m.receiveShadow = true;
  m.redraw = fn => { const c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height); fn(c, cv.width, cv.height); map.needsUpdate = true; };
  return m;
}
/** Sets the largest font size that fits the text in the given width. */
export function fit(c, text, width, size, face = 'Sansita') {
  c.font = `800 ${size}px ${face}, serif`;
  const w = c.measureText(text).width;
  if (w > width) c.font = `800 ${Math.floor(size * width / w)}px ${face}, serif`;
}

/* ---------- people ---------- */
export const INK = '#1f1a38';
export function person({ skin = '#f1bf98', coat = '#d9513c', legs = '#33305a', hair = '#4b2b22', cut = 'short', apron, mask, cap, tash, skirt } = {}) {
  const g = new THREE.Group();
  const body = make(b => {
    b.lathe(0, 0, 0, skirt ? [[0, .5], [.37, .5], [.24, .92], [.21, 1.2], [.1, 1.33], [0, 1.34]] : [[0, .6], [.27, .6], [.28, .8], [.23, 1.18], [.1, 1.33], [0, 1.34]], coat);
    b.cyl(0, 1.3, 0, .075, .09, .1, skin);
    if (apron) b.slab(0, .5, .235, pill(.36, .62, .07), .05, apron, [-.09, 0, 0]);
  });
  const head = make(b => {
    b.ball(0, .24, 0, .235, skin, [1, 1.05, .96]);
    b.ball(0, .22, .235, .045, skin); // nose
    for (const s of [-1, 1]) { b.ball(s * .09, .29, .208, .02, INK, [1, 1.5, .6], .5); b.ball(s * .23, .23, 0, .05, skin, [.6, 1, 1]); }
    if (mask) b.ball(0, .15, .085, .165, '#bfe3ea', [1, .72, 1]);
    if (tash) { b.ball(.055, .165, .225, .06, hair, [1.25, .5, .6], .31, [0, 0, -.35]); b.ball(-.055, .165, .225, .06, hair, [1.25, .5, .6], .31, [0, 0, .35]); }
    if (cut !== 'bald') b.geo(new THREE.SphereGeometry(.262, 18, 12, 0, Math.PI * 2, 0, 1.75), 0, .27, -.03, hair, [-.42, 0, 0]);
    if (cut === 'bun') b.ball(0, .5, -.14, .11, hair);
    if (cut === 'long') b.ball(0, .13, -.14, .22, hair, [1, 1.35, .6]);
    if (cut === 'tail') b.tube([[0, .42, -.2], [0, .44, -.36], [.02, .2, -.42], [.0, -.02, -.36]], .07, hair, 14);
    if (cap) { b.geo(new THREE.SphereGeometry(.275, 18, 10, 0, Math.PI * 2, 0, 1.35), 0, .32, 0, cap, [-.15, 0, 0]); b.cyl(0, .4, .17, .17, .17, .035, cap, [.12, 0, 0]); }
  });
  head.position.y = 1.35;
  const limb = (x, y, len, r, col, end, endCol) => {
    const m = make(b => {
      b.geo(new THREE.CapsuleGeometry(r, len, 4, 9), 0, -len / 2, 0, col);
      if (end === 'shoe') b.ball(0, -len - .03, .05, .085, endCol, [.85, .6, 1.5]); else b.ball(0, -len - .05, 0, .065, endCol);
    });
    m.position.set(x, y, 0); return m;
  };
  const armL = limb(.24, 1.17, .4, .062, coat, 'hand', skin), armR = limb(-.24, 1.17, .4, .062, coat, 'hand', skin);
  const legL = limb(.11, .62, .5, .068, legs, 'shoe', INK), legR = limb(-.11, .62, .5, .068, legs, 'shoe', INK);
  armL.rotation.z = .14; armR.rotation.z = -.14;
  g.add(body, head, armL, armR, legL, legR);
  Object.assign(g.userData, { body, head, armL, armR, legL, legR });
  return g;
}
export function stride(g, t, amount = 1) {
  const u = g.userData, s = Math.sin(t) * amount;
  u.legL.rotation.x = s * .6; u.legR.rotation.x = -s * .6;
  u.armL.rotation.x = -s * .5; u.armR.rotation.x = s * .5;
  u.body.position.y = u.head.position.y - 1.35;
  u.head.position.y = 1.35 + Math.abs(Math.cos(t)) * .035 * amount;
  u.body.rotation.z = s * .03;
}

/* ---------- plants ---------- */
function lump(r, detail = 3) {
  const g = new THREE.IcosahedronGeometry(r, detail), P = g.attributes.position, o = span(0, 50);
  for (let i = 0; i < P.count; i++) {
    V.fromBufferAttribute(P, i);
    const k = 1 + .11 * Math.sin(V.x * 3.1 / r + o) * Math.sin(V.y * 2.7 / r + o * 2) + .09 * Math.sin(V.z * 4.3 / r + V.x * 2 / r + o);
    P.setXYZ(i, V.x * k, V.y * k * .92, V.z * k);
    V.normalize(); g.attributes.normal.setXYZ(i, V.x, V.y, V.z); // smooth, so the crown shades as one mass
  }
  return g;
}
const leafShape = (() => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, .5, .5, .1, 0, 1.3, 0, 0, 0, 0, 0, 1.3, 0, -.5, .5, .1], 3));
  g.computeVertexNormals(); return g;
})();
export function crown(size, greens = ['#5f9e4c', '#74b355', '#4c8a4a'], leaves = 170) {
  return make(b => {
    const spots = [[0, 0, 0, 1], [.75, -.2, .1, .68], [-.72, -.12, .15, .7], [.25, .62, -.1, .66], [-.32, .5, .22, .6], [.1, -.3, .6, .62]];
    spots.forEach(([x, y, z, r], i) => b.geo(lump(size * r), x * size, y * size, z * size, greens[i % greens.length]));
    for (let i = 0; i < leaves; i++) {
      const [x, y, z, r] = pick(spots), a = rnd() * 6.283, u = span(-.5, 1), q = Math.sqrt(1 - u * u), d = size * r * 1.02;
      b.geo(leafShape, x * size + Math.cos(a) * q * d, y * size + u * d * .92, z * size + Math.sin(a) * q * d, pick([...greens, '#8cc665']), [span(-1, 1), a, span(-1.2, 1.2)], [.2, .2, .2].map(v => v * span(.7, 1.3)));
    }
  });
}
