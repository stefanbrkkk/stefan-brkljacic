// The street: buildings, rooms, people, weather and the ink pass. Units are metres; facades sit on z = 0 and face +z.
import { THREE, rnd, span, pick, clamp, mix, smooth, backOut, lean, paint, Batch, make, group, pill, board, fit, INK, person, stride, crown } from './kit.js';

const G = 4.4, L = 3;               // ground floor and upper floor heights
const HOUSES = [
  { x0: -36.5, x1: -25.5, up: 3, col: '#c78a93', trim: '#f4e3df', shut: '#5b4a78', roof: '#a9503f' },
  { x0: -25.5, x1: -15.5, up: 1, col: '#93b49c', trim: '#eef3e2', shut: '#8a4030', roof: '#bf5b3f', ground: 'Pekara' },
  { x0: -15.5, x1: -6.5, up: 2, col: '#f0b44a', trim: '#fff2d2', shut: '#2f6f78', roof: '#b9513a', ground: 'dentist' },
  { x0: -6.5, x1: 5.5, up: 3, col: '#e39787', trim: '#ffeadf', shut: '#3d4d86', roof: '#9c4738', ground: 'hall' },
  { x0: 5.5, x1: 16.5, up: 1, col: '#7dbcd3', trim: '#eef7f6', shut: '#c9573f', roof: '#c4623f', ground: 'shop' },
  { x0: 16.5, x1: 26.5, up: 2, col: '#e9cf95', trim: '#fff7e2', shut: '#4f7a58', roof: '#a94b3b', ground: 'Cveće' },
  { x0: 26.5, x1: 37.5, up: 3, col: '#9f98c2', trim: '#eceafb', shut: '#a5443c', roof: '#b9553c' },
];
const MILA = { x0: -1.7, x1: 3.1, y0: 7.95, y1: 10.05 };

/* Light and sky at given hours; everything between is interpolated. */
const HOURS = [
  { h: 9.25, top: '#4fa3dc', low: '#d3ecf3', sun: '#fff0cf', power: 2.75, dir: [-.62, .74, .62], fill: '#bcd6f2', earth: '#b79c94', amb: 1.55, night: 0 },
  { h: 14, top: '#4b9fdc', low: '#cfe9f2', sun: '#fff4dc', power: 2.8, dir: [.1, .9, .6], fill: '#bcd6f2', earth: '#b79c94', amb: 1.6, night: 0 },
  { h: 17.5, top: '#6a9fd0', low: '#ffd9a1', sun: '#ffcf86', power: 2.9, dir: [.8, .48, .6], fill: '#b9b6e6', earth: '#c08a72', amb: 1.45, night: .12 },
  { h: 19.67, top: '#4a4a92', low: '#ff9d78', sun: '#ff9c6a', power: 1.75, dir: [.5, .42, .75], fill: '#b7a6e2', earth: '#a5798c', amb: 1.75, night: .6 },
  { h: 22.25, top: '#101845', low: '#3d4f9a', sun: '#9fb6ff', power: 1.05, dir: [-.5, .8, .55], fill: '#5563b4', earth: '#3a3568', amb: 1.15, night: 1 },
].map(k => ({ ...k, top: new THREE.Color(k.top), low: new THREE.Color(k.low), sun: new THREE.Color(k.sun), fill: new THREE.Color(k.fill), earth: new THREE.Color(k.earth), dir: new THREE.Vector3(...k.dir).normalize() }));

export function createStreet(canvas, { still = false, small = false } = {}) {
  const ren = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  ren.shadowMap.enabled = true;
  ren.shadowMap.type = THREE.PCFSoftShadowMap;
  ren.info.autoReset = false;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(35, 1, .15, 220);
  cam.layers.enable(1);               // layer 1: glows and glass, which take no ink outline

  /* ---------- lights ---------- */
  const sun = new THREE.DirectionalLight('#fff', 3), sky = new THREE.HemisphereLight('#fff', '#888', 1.5);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1536 : 2560);
  sun.shadow.normalBias = .05; sun.shadow.bias = -.0005; sun.shadow.radius = 2;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 110;
  scene.add(sun, sun.target, sky);
  const lamp = (x, y, z, col, reach) => { const l = new THREE.PointLight(col, 0, reach, 1.4); l.position.set(x, y, z); scene.add(l); return l; };
  const inDentist = lamp(-11.6, 3.5, -.7, '#fff3dc', 9), inMila = lamp(-.3, 9.75, -.6, '#ffe2a8', 7), inShop = lamp(11, 3.2, -.6, '#ffd08a', 9);
  const outA = lamp(-4.2, 4.3, 5.4, '#ffc56e', 16), outB = lamp(17.1, 4.3, 5.4, '#ffc56e', 16);

  /* ---------- static street ---------- */
  const b = new Batch(), glass = new Batch(), lit = [];
  const shutters = [];
  /** Glass pane; `at` is how dark it must be before somebody turns the light on (2 = never). */
  const pane = (x, y, z, w, h, at, d = .06) => { glass.box(x, y, z, w, h, d, '#fff'); while (lit.length < glass.a.length) lit.push(at); };

  function windowAt(x, y, w, h, house, fancy) {
    b.box(x, y - .12, .03, w + .34, h + .3, .1, house.trim);
    pane(x, y, .07, w, h, rnd() < .72 ? span(.25, .95) : 2);
    const id = b.box(x, y, .11, .07, h, .06, '#fffaf0');
    b.box(x, y + h * .64, .11, w, .07, .06, '#fffaf0', undefined, id);
    b.box(x, y - .2, .14, w + .5, .11, .34, house.trim);
    if (fancy) b.slab(x, y + h + .2, .1, [[-w / 2 - .32, 0], [w / 2 + .32, 0], [0, .42]], .22, house.trim);
    else b.box(x, y + h + .16, .1, w + .5, .13, .26, house.trim);
    for (const s of [-1, 1]) shutters.push({ x: x + s * (w / 2 + .03), y, s, w: w / 2 + .02, h, col: house.shut, a: rnd() < .5 ? 2.75 : span(.1, 1.3) });
  }
  function balcony(x, y, w, house) {
    b.box(x, y - .3, .62, w, .2, 1.24, house.trim);
    for (const s of [-1, 1]) b.slab(x + s * w * .36, y - .3, .4, [[-.09, 0], [.09, 0], [.09, -.5], [-.09, -.2]], .6, house.trim);
    const id = rnd(), n = Math.round(w / .17);
    for (let i = 0; i <= n; i++) b.box(x - w / 2 + .04 + i * (w - .08) / n, y - .1, 1.18, .026, .85, .026, '#2c2a4a', undefined, id);
    b.box(x, y + .74, 1.18, w, .05, .07, '#2c2a4a', undefined, id);
    for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) b.box(x + s * (w / 2 - .02), y - .1, .2 + i * .18, .026, .85, .026, '#2c2a4a', undefined, id); b.box(x + s * (w / 2 - .02), y + .74, .62, .05, .05, 1.15, '#2c2a4a', undefined, id); }
    for (let i = 0; i < 3; i++) pot(x - w / 2 + .35 + i * .34, y - .1, .9, .5);
  }
  function pot(x, y, z, s = 1, flower = pick(['#e0503f', '#ffd24a', '#f3a0b8'])) {
    b.lathe(x, y, z, [[0, 0], [.2 * s, 0], [.28 * s, .38 * s], [.31 * s, .38 * s], [.31 * s, .46 * s], [0, .46 * s]], '#bd5f3f');
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4, r = .2 * s;
      b.ball(x + Math.cos(a) * r, y + (.6 + rnd() * .2) * s, z + Math.sin(a) * r, .17 * s, pick(['#5f9e4c', '#4c8a4a']), [1, .9, 1]);
      if (i % 2) b.ball(x + Math.cos(a) * r * 1.2, y + .8 * s, z + Math.sin(a) * r * 1.2, .075 * s, flower);
    }
  }
  function roof(h, y) {
    const w = h.x1 - h.x0, cx = (h.x0 + h.x1) / 2, rise = 2.5, dep = 4.4, rows = 8, tilt = Math.atan(rise / dep);
    b.box(cx, y - .05, .12, w + .1, .3, .62, h.trim);
    for (let i = 0; i < rows; i++) b.box(cx, y + .22 + i * rise / rows, .5 - (i + .5) * dep / rows, w + .24 - i * .01, .13, dep / rows + .2, i % 3 === 1 ? new THREE.Color(h.roof).offsetHSL(.005, 0, .03) : h.roof, [tilt, 0, 0]);
    for (const s of [h.x0 + .04, h.x1 - .04]) b.slab(s, y, 0, [[0, 0], [4.3, 0], [4.3, 2.6]], .1, h.col, [0, Math.PI / 2, 0]);
    b.box(cx, y, -4.4, w, 2.6, .2, h.col);
    const n = w > 10.5 ? 3 : 2;
    for (let i = 0; i < n; i++) { // dormers
      const x = h.x0 + w * (i + .5) / n;
      b.box(x, y + .5, -1.35, 1.25, 1.25, 1.6, h.trim); pane(x, y + .72, -.53, .8, .82, span(.3, .9)); b.box(x, y + .72, -.49, .06, .82, .05, '#fffaf0');
      for (const s of [-1, 1]) b.box(x + s * .4, y + 1.78, -1.25, 1.0, .1, 1.95, h.roof, [0, 0, -s * .6]);
    }
    for (const t of [.12, .9]) { const x = h.x0 + w * t; b.box(x, y + 1.2, -3, .75, 2.4, .6, '#b8644c'); b.box(x, y + 3.6, -3, .92, .16, .76, h.trim); for (const s of [-.18, .18]) b.cyl(x + s, y + 3.76, -3, .1, .13, .36, '#8f4334'); }
    b.tube([[cx + 1.2, y + 2.2, -3.6], [cx + 1.2, y + 3.9, -3.6]], .03, INK, 4); for (let i = 0; i < 4; i++) b.box(cx + 1.2, y + 3.05 + i * .22, -3.6, 1.1 - i * .2, .03, .03, INK, [0, .5, 0]);
  }
  /** Wall with rectangular openings, built from the piers between them. Openings are [x0, x1, y0, y1], left to right. */
  function wall(x0, x1, y0, y1, holes, col) {
    const id = rnd(), put = (a, c, d, e) => { if (c - a > .01 && e - d > .01) b.box((a + c) / 2, d, -.18, c - a, e - d, .36, col, undefined, id); };
    let x = x0;
    for (const [a, c, d, e] of holes) { put(x, a, y0, y1); put(a, c, y0, d); put(a, c, e, y1); x = c; }
    put(x, x1, y0, y1);
  }
  function room(x0, x1, y0, y1, deep, wallCol, floorCol, side = wallCol) {
    const cx = (x0 + x1) / 2, w = x1 - x0;
    b.box(cx, y0, -deep, w, y1 - y0, .1, wallCol); b.box(cx, y0 - .02, -deep / 2 - .1, w, .06, deep, floorCol); b.box(cx, y1 - .06, -deep / 2 - .1, w, .06, deep, '#fff8ec');
    for (const x of [x0, x1]) b.box(x, y0, -deep / 2 - .1, .1, y1 - y0, deep, side);
    b.box(cx, y0 + .04, -deep + .08, w, .16, .05, '#fff8ec');
  }
  function frame(x0, x1, y0, y1, col, bar = .13) { // opening trim
    const cx = (x0 + x1) / 2, id = rnd();
    for (const x of [x0, x1]) b.box(x, y0, .02, bar, y1 - y0, .3, col, undefined, id);
    b.box(cx, y1 - bar / 2, .02, x1 - x0 + bar, bar, .3, col, undefined, id); b.box(cx, y0 - bar / 2, .1, x1 - x0 + bar + .3, bar, .5, col, undefined, id);
  }

  const signs = [];
  const letter = (m, x, y, z, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m; };

  for (const h of HOUSES) {
    const w = h.x1 - h.x0, cx = (h.x0 + h.x1) / 2, top = G + h.up * L;
    for (let l = 0; l < h.up; l++) {
      const y = G + l * L;
      if (h.ground === 'hall' && l === 1) { wall(h.x0, h.x1, y, y + L, [[MILA.x0, MILA.x1, MILA.y0, MILA.y1]], h.col); for (const x of [h.x0 + .1, h.x1 - .1]) b.box(x, y, -4, .2, L, 7.6, h.col); }
      else b.box(cx, y, -4, w, L, 8, h.col);
      const n = Math.floor(w / 2.35), gap = w / n;
      for (let i = 0; i < n; i++) {
        const x = h.x0 + gap * (i + .5);
        if (h.ground === 'hall' && l === 1 && x > MILA.x0 - .8 && x < MILA.x1 + .8) continue;
        windowAt(x, y + .62, 1.08, 1.72, h, l === 0 && h.up > 1);
        if (l > 0 && i === (h.up === 3 ? 0 : 2)) balcony(x, y + .4, 2.1, h);
        else if (rnd() < .2) { b.box(x + .1, y + .06, .28, .84, .5, .42, '#eef0f2'); b.cyl(x + .02, y + .13, .5, .18, .18, .03, '#9aa0b4', [Math.PI / 2, 0, 0]); }
      }
      b.box(cx, y - .12, .08, w, .2, .32, h.trim);
    }
    for (const x of [h.x0 + .16, h.x1 - .16]) b.box(x, 0, .05, .32, top, .16, h.trim);
    roof(h, top);

    if (h.ground === 'dentist') {
      wall(h.x0, h.x1, 0, G, [[-14.9, -9.1, .75, 3.35], [-8.4, -7.1, 0, 3]], '#e39f3b');
      room(-15.4, -6.6, 0, G - .1, 4.6, '#a9d5da', '#e9f0ee', '#bfe1e2');
      frame(-14.9, -9.1, .75, 3.35, '#fff2d2');
      frame(-8.4, -7.1, .05, 3, '#2f6f78'); b.box(-7.75, .05, 0, 1.2, .9, .1, '#2f6f78'); b.ball(-8.15, 1.25, .16, .06, '#ffd24a');
    } else if (h.ground === 'shop') {
      wall(h.x0, h.x1, 0, G, [[6.3, 7.5, 0, 2.9], [8.1, 13.9, .7, 3.05]], '#639fbd');
      room(5.6, 16.4, 0, G - .1, 4.3, '#e7b77d', '#a8704a', '#dca86e');
      frame(6.3, 7.5, .05, 2.9, '#7c3f33'); b.box(6.9, .05, 0, 1.1, 1.1, .1, '#8f4a3a'); b.ball(7.28, 1.3, .16, .06, '#ffd24a');
    } else {
      b.box(cx, 0, -4, w, G, 8, new THREE.Color(h.col).multiplyScalar(.86));
      const door = h.ground === 'hall' ? cx + .6 : h.x0 + 1.6;
      b.slab(door, 0, .06, [...pill(1.9, 3.5, .9)].map(([x, y]) => [x, Math.max(0, y)]), .18, h.trim);
      b.slab(door, 0, .12, [...pill(1.46, 3.2, .72)].map(([x, y]) => [x, Math.max(0, y)]), .14, h.shut);
      for (const s of [-1, 1]) { b.box(door + s * .35, .25, .2, .5, .8, .06, h.shut); pane(door + s * .35, 1.25, .17, .46, 1.1, .3); }
      b.ball(door + .06, 1.15, .24, .05, '#ffd24a'); b.box(door, 0, .5, 2.2, .14, .8, '#cfc8d8');
      if (h.ground === 'hall') {
        for (const x of [-4.9, -2.5, 3.9]) { frame(x - .85, x + .85, .95, 3.1, h.trim); pane(x, .95, .02, 1.7, 2.15, .4); b.box(x, .95, .08, .07, 2.15, .05, '#fffaf0'); }
      } else {
        const a = h.x0 + 3.2, c = h.x1 - .7; frame(a, c, .75, 3, h.trim); pane((a + c) / 2, .75, .02, c - a, 2.25, .2);
        for (let i = 1; i < 3; i++) b.box(a + (c - a) * i / 3, .75, .08, .08, 2.25, .06, h.trim);
        const nS = Math.round((c - a) / .5), sw = (c - a + .4) / nS;
        for (let i = 0; i < nS; i++) b.box(a - .2 + sw * (i + .5), 3.0, .72, sw, .06, 1.35, i % 2 ? '#fffaf0' : h.shut, [.36, 0, 0]);
        if (h.ground) {
          b.box((a + c) / 2, 3.5, .12, c - a, .72, .12, h.shut);
          const s = letter(board(c - a - .2, .6, 160), (a + c) / 2, 3.86, .2);
          s.redraw((g, W, H) => { g.fillStyle = h.shut; g.fillRect(0, 0, W, H); g.fillStyle = '#fff7e2'; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, h.ground, W * .8, H * .86); g.fillText(h.ground, W / 2, H * .54); });
          signs.push(s);
          for (let i = 0; i < 4; i++) pot(a + .3 + i * (c - a - .6) / 3, 0, .75, h.ground === 'Cveće' ? 1.05 : .8);
        }
      }
      b.box(cx, 0, .04, w, .55, .2, '#8f8aa3');
    }
  }

  /* gable windows and ivy, where a house stands taller than its neighbour */
  for (const [x, y, dir] of [[16.5, 9.1, -1], [-6.5, 11.7, -1], [5.5, 11.7, 1], [5.5, 8.9, 1]]) for (const z of [-2.1, -4.6]) {
    b.box(x + dir * .04, y - .1, z, .1, 1.3, 1, '#fff2df'); pane(x + dir * .1, y, z, .04, 1.1, span(.3, .9), .78); b.box(x + dir * .13, y, z, .05, 1.1, .06, '#fffaf0'); b.box(x + dir * .14, y - .16, z, .3, .1, 1.2, '#fff2df');
  }
  for (let i = 0; i < 46; i++) { const k = rnd(); b.ball(16.42, 7.9 + k * 2.9 + rnd() * .5, -.35 - rnd() * (1.3 - k) - k * .3, span(.12, .24), pick(['#5f9e4c', '#74b355', '#4c8a4a']), [.5, 1, 1]); }

  /* ground */
  b.box(0, -.5, 9, 110, .34, 10.2, '#918ca6');
  for (let x = -37; x < 38; x += 1.3) for (let z = 0; z < 3; z++) b.box(x + (z % 2) * .65, -.3, .68 + z * 1.33, 1.28, .3, 1.31, pick(['#d9d2d6', '#d2cbd2', '#ded8d9']));
  b.box(0, -.32, 4.12, 110, .34, .26, '#f0ebea');
  b.box(0, -.32, 14.1, 110, .34, .26, '#f0ebea'); b.box(0, -.35, 15.8, 110, .34, 3.2, '#d2cbd2'); b.box(0, -.33, 40, 120, .34, 45, '#7fb765');
  for (const z of [6.2, 7.7, 10, 11.5]) b.box(0, -.17, z, 110, .05, .1, '#5d5877');
  for (let i = 0; i < 7; i++) b.box(-18.2 + i * .82, -.17, 9, .5, .025, 9.2, '#f4f1f4');
  for (let x = -40; x < 40; x += 3.2) b.box(x, -.17, 8.85, 1.5, .02, .12, '#e9e5ee');
  /* lamp posts, wires, bins, benches */
  for (const x of [-28, -17.1, -5.6, 5.6, 17.1, 28]) {
    b.cyl(x, 0, 3.5, .06, .1, 4.9, '#2f5560'); b.cyl(x, 0, 3.5, .15, .2, .5, '#2f5560');
    b.tube([[x, 4.8, 3.5], [x, 5.35, 3.6], [x, 5.4, 4], [x, 5.1, 4.2]], .045, '#2f5560', 12);
    b.cyl(x, 4.95, 4.2, .1, .27, .2, '#2f5560'); glass.ball(x, 4.9, 4.2, .19, '#fff', [1, .8, 1]); while (lit.length < glass.a.length) lit.push(.3);
  }
  for (const x of [-24, 26.5]) b.tube([[x, 7.3, .2], [x, 6.75, 7], [x, 6.8, 11], [x, 7.6, 20]], .014, INK, 14); // span wires, hung from the facades
  for (const z of [6.95, 10.75]) b.tube([[-55, 6.75, z], [-30, 6.55, z], [-8, 6.75, z], [14, 6.55, z], [32, 6.75, z], [55, 6.6, z]], .018, INK, 60);
  for (const x of [-22, 9.6, 21]) { for (const z of [15.4, 15.65, 15.9]) b.box(x, .42, z, 2, .06, .18, '#c98a52'); for (const y of [.72, .98]) b.box(x, y, 16.1, 2, .18, .06, '#c98a52'); for (const s of [-.8, .8]) b.box(x + s, 0, 15.7, .08, .44, .6, '#2f5560'); }
  for (const x of [-6.4, 4.7, 18]) { b.cyl(x, 0, 3.4, .24, .2, .75, '#3f7a62'); b.cyl(x, .75, 3.4, .27, .27, .07, '#2f5560'); }
  /* parked cars */
  const car = (x, col, dir) => {
    const z = 4.95, side = [[-1.55, .3], [1.5, .3], [1.62, .55], [1.5, .8], [.95, .92], [.62, 1.38], [.2, 1.5], [-.55, 1.48], [-1, 1.2], [-1.35, .95], [-1.62, .7]].map(([a, c]) => [a * dir, c]);
    if (dir < 0) side.reverse();
    b.slab(x, -.18, z, side, 1.05, col, undefined, .14);
    const win = [[-.85, .98], [.78, .98], [.52, 1.34], [.15, 1.42], [-.5, 1.4]].map(([a, c]) => [a * dir, c]); if (dir < 0) win.reverse();
    b.slab(x, -.18, z, win, 1.36, '#33305a'); b.box(x - .02 * dir, .8, z, .08, .48, 1.4, col);
    for (const s of [-.95, .98]) { b.cyl(x + s * dir, .16 - .68, z, .33, .33, 1.36, '#2c2a4a', [Math.PI / 2, 0, 0]); b.cyl(x + s * dir, .16 - .71, z, .16, .16, 1.42, '#e9e5ee', [Math.PI / 2, 0, 0]); }
    b.box(x, .2, z, 3.35, .08, 1.38, '#e9e5ee'); b.ball(x + 1.56 * dir, .56, z + .45, .13, '#fff3c9', [.5, 1, 1]); b.ball(x + 1.56 * dir, .56, z - .45, .13, '#fff3c9', [.5, 1, 1]);
  };
  car(-1.4, '#e6e0d2', 1); car(20.6, '#d9513c', -1); car(-22.5, '#5a8fc4', 1);

  /* the city behind: rooftops, a domed church, a television tower on its tripod */
  for (const [z, col, hi, n] of [[-17, '#8fa6bd', 10.5, 22], [-30, '#9db4c9', 14.5, 20], [-46, '#abc2d4', 18, 18]]) for (let i = 0; i < n; i++) {
    const x = -62 + i * 124 / n + span(-1, 1), w = span(5, 8), h = hi * span(.6, 1.02);
    b.box(x, 0, z + span(-2, 2), w, h, 5, col); if (rnd() < .55) b.slab(x, h, z, [[-w / 2 - .2, 0], [w / 2 + .2, 0], [w * .3, 1.9], [-w * .3, 1.9]], 5, col);
  }
  b.box(19, 0, -36, 12, 20, 9, '#e3e4e2'); b.lathe(19, 20, -36, [[4.6, 0], [4.6, 2.2], [5, 2.4], [4.7, 4.2], [3.5, 6.3], [1.7, 7.7], [0, 8.2]], '#76a79c', 22); b.box(19, 28, -36, .22, 2.4, .22, '#ffd24a'); b.box(19, 29.3, -36, 1.2, .2, .2, '#ffd24a');
  for (const s of [-1, 1]) { b.cyl(19 + s * 7, 0, -33, 1.3, 1.3, 20, '#e3e4e2'); b.lathe(19 + s * 7, 20, -33, [[1.5, 0], [1.4, 1], [.8, 2], [0, 2.5]], '#76a79c', 14); }
  for (const [dx, dz] of [[-3, 0], [3, 0], [0, 3]]) b.tube([[-27 + dx, 0, -58 + dz], [-27, 17, -58]], .5, '#c9d6e0', 6);
  b.cyl(-27, 15, -58, .75, 1.1, 19, '#c9d6e0'); b.lathe(-27, 33, -58, [[1, 0], [2.6, 1], [2.6, 3.4], [1, 4.4]], '#d98a78', 16); b.cyl(-27, 37, -58, .1, .4, 13, '#c9d6e0');

  /* ---------- dentist's office ---------- */
  b.box(-13.45, 0, -3.1, 3.7, G - .1, .12, '#ffe9bd'); // partition with the calendar
  b.box(-13.3, .05, -1.55, 2.5, .95, .8, '#f7f3ea'); b.box(-13.3, 1, -1.55, 2.7, .08, .96, '#c98a52'); b.box(-13.3, .3, -1.13, 2.1, .1, .04, '#2f6f78');
  b.box(-14.15, 1.08, -1.6, .5, .05, .36, '#e0503f', [0, .3, 0]); b.box(-14.13, 1.13, -1.6, .46, .05, .34, '#fffaf0', [0, .15, 0]); // appointment books
  b.cyl(-12.25, 1.08, -1.7, .09, .08, .2, '#2f6f78'); for (let i = 0; i < 4; i++) b.tube([[-12.25, 1.2, -1.7], [-12.25 + (i - 1.5) * .06, 1.48, -1.7 + (i % 2) * .05]], .014, ['#e0503f', '#ffd24a', '#2b50c8', '#5f9e4c'][i], 3);
  b.box(-13.3, .05, -2.45, .62, .5, .55, '#2f6f78'); b.box(-13.3, .7, -2.7, .62, .75, .1, '#2f6f78'); // empty chair behind the desk
  /* treatment chair, patient, lamp */
  b.cyl(-9.75, .05, -2.35, .3, .46, .5, '#cfd6de'); b.box(-9.7, .62, -2.35, 2.15, .16, .66, '#e7674f', [0, 0, -.3]); b.box(-10.62, 1.0, -2.35, .34, .14, .42, '#d9d2d6', [0, 0, -.3]);
  b.tube([[-7.3, 0, -3.8], [-7.4, 2.9, -3.8], [-8.6, 3.5, -3.3], [-10.4, 3.05, -2.7]], .045, '#cfd6de', 24); b.lathe(-10.5, 2.72, -2.65, [[0, .22], [.12, .22], [.34, .02], [.3, 0], [0, .05]], '#fff3c9', 16);
  for (let i = 0; i < 3; i++) b.box(-7.6, 1.2 + i * .75, -4.4, 1.5, .06, .3, '#c98a52'); for (let i = 0; i < 9; i++) b.cyl(-8.15 + (i % 3) * .5, 1.26 + Math.floor(i / 3) * .75, -4.4, .08, .1, span(.18, .34), pick(['#fffaf0', '#e0503f', '#2f6f78', '#ffd24a']));
  const patient = person({ coat: '#5a8fc4', hair: '#2c2a4a', legs: '#7a5a48' });
  patient.position.set(-8.72, .62, -2.35); // on his back, head towards the desk, tilted with the chair
  patient.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -.3).multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0))));
  const dentist = person({ coat: '#fbfbf7', hair: '#6b3527', cut: 'bun', mask: true, legs: '#8fc4cc' });
  dentist.position.set(-10.3, .05, -3.0);
  scene.add(patient, dentist);

  /* telephone */
  const RED = '#e0432f', phone = new THREE.Group(), handset = make(q => {
    q.tube([[-.33, .02, 0], [-.27, .15, 0], [0, .2, 0], [.27, .15, 0], [.33, .02, 0]], .062, RED, 22);
    for (const s of [-1, 1]) { q.cyl(s * .33, -.12, 0, .1, .135, .14, RED); q.cyl(s * .33, -.15, 0, .12, .12, .04, INK); }
  });
  handset.position.y = .5;
  phone.add(make(q => {
    q.slab(0, .04, 0, [[-.3, 0], [.31, 0], [.29, .09], [.04, .29], [-.2, .33], [-.3, .28]], .58, RED, [0, -Math.PI / 2, 0], .035);
    q.cyl(0, .222, .203, .185, .185, .04, '#fffaf0', [.7, 0, 0], 26); q.cyl(0, .238, .218, .06, .06, .045, RED, [.7, 0, 0]);
    for (let i = 0; i < 10; i++) { const a = i * .55 + .5; q.ball(Math.cos(a) * .13, .262 - Math.sin(a) * .13 * .644, .217 + Math.sin(a) * .13 * .765, .025, INK, [1, 1, 1], .77); }
    for (const s of [-1, 1]) q.box(s * .2, .32, -.12, .09, .14, .28, RED);
    const cord = []; for (let i = 0; i <= 150; i++) { const k = i / 150, a = k * 95; cord.push([-.36 - Math.sin(k * 3.14) * .3 + Math.cos(a) * .035, .42 * (1 - k) + .06 - Math.sin(k * 3.14) * .1 + Math.sin(a) * .035, -.02 + k * .1]); }
    q.tube(cord, .012, INK, 420);
  }), handset);
  phone.position.set(-13.05, 1.08, -1.45); phone.scale.setScalar(1.2); phone.rotation.y = .12;
  scene.add(phone);

  const RINGS = { en: 'RRRING!', sr: 'ZRRRR!' };
  const ringSign = () => board(1.5, .72, 260, { basic: true, cut: true });
  const drawRing = (m, l) => m.redraw((g, W, H) => { g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, RINGS[l], W * .84, H * .62); g.lineJoin = 'round'; g.save(); g.translate(W / 2, H / 2); g.rotate(-.1); g.lineWidth = H * .2; g.strokeStyle = INK; g.strokeText(RINGS[l], 0, 0); g.lineWidth = H * .11; g.strokeStyle = '#fff'; g.strokeText(RINGS[l], 0, 0); g.fillStyle = RED; g.fillText(RINGS[l], 0, 0); g.restore(); });
  const ringA = letter(ringSign(), -12.35, 2.3, -.9), ringB = letter(ringSign(), 13.95, 2.2, 1.8);
  ringA.layers.set(1); ringB.layers.set(1);

  const planner = letter(board(1.7, 1.25, 320), -13.05, 2.45, -3.02);
  let lang = 'en', booked = 0;
  function drawPlanner() {
    const days = lang === 'en' ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] : ['Pon', 'Uto', 'Sre', 'Čet', 'Pet'], full = [0, 1, 3, 5, 6, 7, 9, 10, 12, 14, 15, 17, 18];
    planner.redraw((g, W, H) => {
      g.fillStyle = '#fffaf0'; g.fillRect(0, 0, W, H); g.fillStyle = '#2b50c8'; g.fillRect(0, 0, W, H * .2);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = `800 ${H * .1}px Sansita, serif`;
      days.forEach((d, i) => g.fillText(d, W * (i + .5) / 5, H * .105));
      for (let i = 0; i < 20; i++) {
        const x = W * (i % 5) / 5 + 7, y = H * (.2 + .2 * Math.floor(i / 5)) + 7, w = W / 5 - 14, h = H * .2 - 14, mine = i === 11 && booked;
        g.fillStyle = mine ? '#e0432f' : full.includes(i) ? '#bcd3ee' : '#f0ece2'; g.fillRect(x, y, w, h);
        if (mine) { g.fillStyle = '#fff'; g.font = `800 ${H * .088}px Sansita, serif`; g.fillText('16:00', x + w / 2, y + h * .54); }
      }
      g.strokeStyle = INK; g.lineWidth = 8; g.strokeRect(4, 4, W - 8, H - 8);
    });
  }

  /* the voice: three ribbons that leave the receiver and write themselves into the calendar */
  const path = new THREE.CatmullRomCurve3([[-12.7, 1.62, -1.35], [-12.15, 1.55, -.7], [-11.65, 2.05, -.6], [-11.85, 2.75, -1.2], [-12.4, 2.75, -2.1], [-12.75, 2.5, -2.96]].map(p => new THREE.Vector3(...p)));
  const RN = 110, ribbons = ['#2b50c8', '#fffaf0', '#e0432f'].map((col, k) => {
    const g = new THREE.PlaneGeometry(1, 1, RN, 1), n = g.attributes.position.count, c = new THREE.Color(col);
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
    g.setAttribute('aid', new THREE.Float32BufferAttribute(new Array(n).fill(.13 + k * .3), 1));
    g.deleteAttribute('normal'); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [0, 0, 1]).flat(), 3));
    const m = new THREE.Mesh(g, paint({ side: THREE.DoubleSide })); m.frustumCulled = false; scene.add(m); return m;
  });
  const spine = path.getSpacedPoints(RN), P = new THREE.Vector3();
  function moveRibbons(t, grow, loud) {
    ribbons.forEach((m, k) => {
      m.visible = grow > .01; if (!m.visible) return;
      const a = m.geometry.attributes.position;
      for (let i = 0; i <= RN; i++) {
        const u = i / RN, vis = clamp((grow * 1.08 - u) * 18), env = Math.sin(Math.min(1, u * 1.02) * Math.PI) ** .7;
        const wob = (Math.sin(u * 26 - t * 9 + k * 2.1) * .5 + Math.sin(u * 47 - t * 15 + k) * .5) * env * (.035 + loud * .13);
        P.copy(spine[i]); P.y += wob + (k - 1) * .09 * env; P.x += wob * .4; P.z += (k - 1) * .05;
        const w = .044 * vis * (1 + loud * .5);
        a.setXYZ(i, P.x, P.y + w, P.z); a.setXYZ(i + RN + 1, P.x, P.y - w, P.z);
      }
      a.needsUpdate = true;
    });
  }

  /* ---------- Mila's room ---------- */
  room(-2.6, 4.2, 7.4, 10.4, 4, '#f3c95c', '#b77a50', '#eebd4b');
  frame(MILA.x0, MILA.x1, MILA.y0, MILA.y1, '#ffe6d6', .16);
  { const y = 7.44;
    b.box(.7, y + .74, -1.2, 3, .08, 1.05, '#d79a5f'); b.box(.7, y + .2, -.86, 2.6, .54, .05, '#c08650'); for (const s of [-1.35, 1.35]) for (const z of [-.8, -1.6]) b.box(.7 + s, y, z, .09, .74, .09, '#a86d42');
    for (const s of [-1, 1]) { b.box(.62 + s * .235, y + .84, -1.02, .46, .025, .62, '#fffdf6', [.05, 0, s * .05], .31 + s * .1); for (let i = 0; i < 5; i++) b.box(.62 + s * .235, y + .868, -1.22 + i * .09, .34, .004, .014, '#7f9bd8', [.05, 0, s * .05], .55); }
    let sy = y + .82; for (const [w, c] of [[.62, '#e0432f'], [.56, '#2b50c8'], [.6, '#fffaf0'], [.5, '#5f9e4c'], [.54, '#ffd24a']]) { b.box(1.78 + span(-.04, .04), sy, -1.25, w, .1, .44, c, [0, span(-.25, .25), 0]); sy += .1; }
    b.cyl(1.35, y + .82, -1.5, .075, .065, .17, '#2b50c8'); for (let i = 0; i < 4; i++) b.tube([[1.35, y + .9, -1.5], [1.35 + (i - 1.5) * .05, y + 1.2, -1.5]], .013, ['#e0432f', '#ffd24a', '#5f9e4c', '#fffaf0'][i], 3);
    b.cyl(-.45, y + .82, -1.45, .16, .18, .05, '#e0432f'); b.tube([[-.45, y + .85, -1.45], [-.62, y + 1.25, -1.45], [-.3, y + 1.55, -1.4]], .022, '#e0432f', 12); b.lathe(-.22, y + 1.38, -1.35, [[.2, 0], [.18, .02], [.06, .22], [0, .22]], '#e0432f', 16);
    for (let s = 0; s < 2; s++) { const sh = y + 1.45 + s * .68; b.box(-1.3, sh, -3.75, 2.1, .07, .34, '#a86d42'); let x = -2.25; while (x < -.45) { const w = span(.07, .15); b.box(x, sh + .07, -3.76, w, span(.3, .48), .26, pick(['#e0432f', '#2b50c8', '#fffaf0', '#5f9e4c', '#e08a72', '#6b4c9a']), [0, 0, rnd() < .15 ? -.16 : 0]); x += w + .012; } }
    b.box(1.35, y + 1.3, -3.9, 1.5, 1.1, .05, '#2f6b5a'); b.box(1.35, y + 1.26, -3.84, 1.56, .06, .1, '#a86d42');
    b.box(3.3, y, -3.1, 1.5, .45, 1.6, '#6b8fd0'); b.box(3.3, y + .45, -3.6, 1.1, .16, .45, '#fffaf0');
  }
  const chalk = letter(board(1.42, 1.0, 300), 1.35, 9.24, -3.86);
  chalk.redraw((g, W, H) => { g.fillStyle = '#2f6b5a'; g.fillRect(0, 0, W, H); g.fillStyle = '#f4f7ef'; g.textAlign = 'center'; g.font = `600 ${H * .24}px Caveat, cursive`; g.fillText('a² + b² = c²', W / 2, H * .36); g.strokeStyle = '#f4f7ef'; g.lineWidth = 6; g.beginPath(); g.moveTo(W * .36, H * .5); g.lineTo(W * .36, H * .86); g.lineTo(W * .68, H * .86); g.closePath(); g.stroke(); });
  const mila = person({ coat: '#7d5bb5', hair: '#7a3b22', cut: 'tail', skin: '#f6c9a4', legs: '#3d4d86' });
  mila.position.set(.62, 7.08, -1.78);
  const pencil = make(q => { q.cyl(0, 0, 0, .016, .016, .26, '#ffd24a'); q.cyl(0, -.05, 0, .016, .002, .05, INK); }); pencil.position.set(0, -.5, .02); pencil.rotation.x = -.5; mila.userData.armR.add(pencil);
  scene.add(mila);

  /* ---------- the shop ---------- */
  function chair(col, seat = '#ffe9bd') {
    return make(q => {
      for (const x of [-.26, .26]) { q.tube([[x, 0, .25], [x * .96, .52, .23]], .034, col, 4); q.tube([[x * 1.08, 0, -.3], [x, .52, -.24], [x * .96, 1.18, -.36]], .034, col, 10); }
      q.slab(0, .5, 0, pill(.62, .58, .1, -.31, -.29), .07, col, [-Math.PI / 2, 0, 0]); q.slab(0, .56, .01, pill(.5, .46, .1, -.25, -.23), .07, seat, [-Math.PI / 2, 0, 0]);
      for (const y of [.76, .94, 1.1]) q.slab(0, y, -.3 - (y - .76) * .12, pill(.54, .1, .04), .035, col, [-.12, 0, 0]);
      q.box(0, .22, .24, .5, .035, .035, col);
    });
  }
  const chairs = [['#e0432f', 9.25], ['#2b50c8', 10.35, '#ffd24a'], ['#c98a52', 11.45, '#7fb765'], ['#ffd24a', 12.55, '#e0432f']].map(([c, x, s], i) => { const m = chair(c, s); m.position.set(x, .72, -.62); m.rotation.y = [.4, -.3, .25, -.45][i]; m.scale.setScalar(.95); scene.add(m); return m; });
  b.box(11, .5, -.6, 5.6, .22, 1.0, '#8f4a3a'); // display plinth
  for (let i = 0; i < 5; i++) b.box(9 + i * 1.05, 2.0 + (i % 2) * .25, -4.2, .5, .06 + .5, .05, pick(['#fff2d2', '#74aeb0', '#e7674f']));
  const petar = person({ coat: '#3f6f8f', apron: '#a86d42', hair: '#cfd0d6', cut: 'short', tash: true, cap: '#59606f', legs: '#4b4560' });
  petar.position.set(13.4, .12, -1.5); petar.rotation.y = -.35; scene.add(petar);

  const roller = make(q => { for (let i = 0; i < 12; i++) q.box(0, i * .2, 0, 5.75, .19, .06 + (i % 2) * .015, '#8a93a0'); }); roller.position.set(11, .72, -.03);
  const rollerBox = make(q => q.box(0, 0, 0, 6, .3, .34, '#737c8a')); rollerBox.position.set(11, 3.02, .05);
  const signBoard = group(make(q => { q.slab(0, 0, 0, pill(6.5, .92, .12), .12, '#fff2d2', undefined, .03); }), board(6.2, .72, 190));
  signBoard.children[1].position.set(0, .46, .1); scene.add(roller, rollerBox, signBoard);
  const awning = new THREE.Group(), stripes = [new Batch(), new Batch()], N = 13, SW = 6.2 / N;
  for (let i = 0; i < N; i++) { const q = stripes[i % 2], x = -3.1 + SW * (i + .5); q.box(x, -.03, .72, SW, .06, 1.44, '#ffffff'); q.slab(x, 0, 1.44, [[-SW / 2, 0], [-SW / 2, -.2], [-SW * .3, -.3], [0, -.34], [SW * .3, -.3], [SW / 2, -.2], [SW / 2, 0]], .04, '#ffffff'); }
  const tint = paint(); awning.add(stripes[0].mesh(false, tint), stripes[1].mesh(false, paint())); awning.position.set(11, 3.2, .16); scene.add(awning);
  const gooseneck = x => { const m = make(q => { q.tube([[0, 0, 0], [0, .42, .12], [0, .46, .5], [0, .3, .62]], .028, INK, 14); q.lathe(0, .1, .64, [[.2, 0], [.17, .02], [.06, .2], [0, .2]], '#e0432f', 14); }); m.position.set(x, 4.02, .1); scene.add(m); return m; };
  const necks = [gooseneck(8.8), gooseneck(11), gooseneck(13.2)];
  const planters = [8.0, 14.35].map(x => { const m = make(q => { q.slab(0, 0, 0, [[-.34, 0], [.34, 0], [.4, .62], [-.4, .62]], .66, '#fff2d2'); }); const c = crown(.42, ['#5f9e4c', '#74b355', '#4c8a4a'], 50); c.position.y = 1.02; const g = group(m, c); g.position.set(x, 0, .95); scene.add(g); return g; });
  const stand = group(make(q => { for (const s of [-1, 1]) q.box(0, 0, s * .2, .86, 1.2, .05, '#a86d42', [-s * .17, 0, 0]); }), board(.72, .98, 300)); stand.children[1].position.set(0, .62, .245); stand.children[1].rotation.x = -.17; stand.position.set(15.4, 0, 1.7); stand.rotation.y = -.22; scene.add(stand);
  const pin = group(make(q => { q.box(0, 0, -.3, .05, .05, .6, INK); q.ball(0, -.42, 0, .3, '#e0432f', [1, 1, .5]); q.cyl(0, -1.02, 0, .24, .015, .46, '#e0432f', undefined, 16); q.ball(0, -.42, .13, .12, '#fff'); })); pin.position.set(15.35, 3.6, .75); scene.add(pin);

  /* his work before the site: loose square photos drifting about in the street */
  const photos = Array.from({ length: 9 }, (_, i) => {
    const m = board(.78, .78, 230, { cut: true }), col = ['#e0432f', '#2b50c8', '#c98a52', '#ffd24a'][i % 4], bg = ['#bfe1e2', '#ffe9bd', '#f3b9a5', '#c9c4e8', '#d5e6b8'][i % 5];
    m.redraw((g, W, H) => { g.fillStyle = INK; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.fillRect(6, 6, W - 12, H - 12); g.fillStyle = bg; g.fillRect(18, 18, W - 36, H - 36); g.strokeStyle = col; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); const u = W / 10; g.moveTo(3.4 * u, 8.2 * u); g.lineTo(3.4 * u, 1.9 * u); g.moveTo(3.4 * u, 5.4 * u); g.lineTo(6.6 * u, 5.4 * u); g.lineTo(6.6 * u, 8.2 * u); g.moveTo(3.4 * u, 2.4 * u); g.lineTo(4.4 * u, 2.4 * u); g.stroke(); });
    m.castShadow = true; m.userData = { x: 8 + (i * .74) % 6.4, y: 1 + (i * 1.37) % 2.4, z: 1.3 + (i * .61) % 1.6, o: i * 1.9 }; scene.add(m); return m;
  });

  let shop = { name: '', line: '', colour: '#e0432f', hours: [] };
  function drawShop() {
    signBoard.children[1].redraw((g, W, H) => { g.fillStyle = '#fff2d2'; g.fillRect(0, 0, W, H); g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, shop.name, W * .94, H * .86); g.fillText(shop.name, W / 2, H * .55); });
    stand.children[1].redraw((g, W, H) => { g.fillStyle = '#2f6b5a'; g.fillRect(0, 0, W, H); g.fillStyle = '#f4f7ef'; g.textAlign = 'center'; shop.hours.forEach((s, i) => { g.font = `600 ${H * (i ? .15 : .19)}px Caveat, cursive`; g.fillText(s, W / 2, H * (.25 + i * .2)); }); });
    tint.color.set(shop.colour);
  }

  /* ---------- trees ---------- */
  const trees = [[-19.6, 2.9, 1.65, 4.9], [-5.9, 2.5, 1.35, 4.5], [5.0, 2.6, 1.2, 4.2], [18.9, 2.9, 1.6, 4.8], [-30, 3, 1.6, 4.9], [30, 3, 1.6, 4.9], [-17, 19, 2.6, 6.2], [17.5, 19.5, 2.8, 6.4], [-31, 21, 3, 6.6], [32, 22, 3, 6.6]].map(([x, z, r, y]) => {
    b.tube([[x, -.1, z], [x + .1, y * .4, z], [x - .06, y * .85, z + .05]], .11 + r * .05, '#7a5340', 10); b.tube([[x, y * .5, z], [x + r * .5, y * .9, z + .1]], .07, '#7a5340', 6); b.tube([[x, y * .55, z], [x - r * .5, y * .92, z]], .06, '#7a5340', 6);
    b.cyl(x, -.02, z, .55, .6, .06, '#8a6a52');
    const m = crown(r, undefined, small ? 90 : 170); m.position.set(x, y, z); m.userData = { o: rnd() * 6, shake: 0, r }; scene.add(m); return m;
  });

  for (const m of b.chunks(9)) scene.add(m); // cut along the street, so close shots draw only what they see
  const glassGeo = glass.build(true); const litAttr = new THREE.Float32BufferAttribute(lit, 1); glassGeo.setAttribute('lit', litAttr);
  const glassMat = new THREE.ShaderMaterial({ uniforms: { night: { value: 0 }, day: { value: new THREE.Color() } },
    vertexShader: 'attribute float lit,aid;varying float vL;varying vec3 vP;varying float vA;void main(){vL=lit;vA=aid;vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float night;uniform vec3 day;varying float vL,vA;varying vec3 vP;void main(){
      float glare=step(.62,fract((vP.x+vP.y*.8)*.42+vA));vec3 c=mix(vec3(.075,.1,.2),day*.55,.35+.35*glare)*(1.-.72*night);
      vec3 on=mix(vec3(1.,.62,.2),vec3(1.,.78,.38),fract(vA*7.));gl_FragColor=vec4(mix(c,on,smoothstep(vL-.04,vL+.04,night)),1.);}` });
  const panes = new THREE.Mesh(glassGeo, glassMat); scene.add(panes);

  /* shutters swing on springs, so sweeping the cursor along a facade opens them like a wave */
  const shutterGeo = make(q => { q.box(.27, 0, 0, .54, 1.72, .05, '#ffffff'); for (let i = 0; i < 9; i++) q.box(.27, .12 + i * .165, 0, .42, .1, .085, '#ffffff', undefined, .4); }).geometry;
  const wings = new THREE.InstancedMesh(shutterGeo, paint(), shutters.length); wings.castShadow = wings.receiveShadow = true; wings.frustumCulled = false; scene.add(wings);
  const O = new THREE.Object3D();
  shutters.forEach((s, i) => { s.home = s.a; s.v = 0; s.p = lean(s.x, s.y, .17); wings.setColorAt(i, new THREE.Color(s.col)); });
  function moveShutters(dt, at) {
    let moved = dt === 0;
    shutters.forEach((s, i) => {
      const near = at && Math.hypot(at.x - s.x, at.y - s.y - .86) < 2.1, goal = near ? 2.8 : s.home, a0 = s.a;
      s.v += ((goal - s.a) * 60 - s.v * 8) * dt; s.a = clamp(s.a + s.v * dt, .02, 2.95); if (s.a === .02 || s.a === 2.95) s.v *= -.35;
      if (Math.abs(s.a - a0) < 1e-4 && dt) return;
      moved = true; O.position.set(...s.p); O.rotation.set(0, s.s < 0 ? -s.a : Math.PI + s.a, 0); O.scale.set(s.w / .54, s.h / 1.72, 1); O.updateMatrix(); wings.setMatrixAt(i, O.matrix);
    });
    if (moved) wings.instanceMatrix.needsUpdate = true;
  }

  /* ---------- things that live here ---------- */
  const looks = [{ coat: '#2b50c8', hair: '#2c2a4a' }, { coat: '#e7674f', hair: '#7a3b22', cut: 'long', skirt: true }, { coat: '#5f9e4c', hair: '#cfd0d6', cap: '#7a5340', skin: '#e9b48f' }, { coat: '#ffd24a', hair: '#33223a', cut: 'bun', skirt: true, legs: '#7a3b22' }, { coat: '#6b4c9a', hair: '#4b2b22', skin: '#c98d66' }, { coat: '#f3a0b8', hair: '#d99a4a', cut: 'tail' }, { coat: '#3f7a72', hair: '#4b2b22', tash: true }, { coat: '#d9d2d6', hair: '#7a3b22', cut: 'long' }];
  const walkers = looks.map((o, i) => { const g = person(o), k = span(.9, 1.06); g.scale.setScalar(k); g.userData.go = { x: -26 + i * 6.9, z: [1.7, 2.6, 2.1, 3.0][i % 4], dir: i % 2 ? 1 : -1, speed: span(.75, 1.15), stop: 0, hop: 0, o: i }; scene.add(g); return g; });
  const dog = new THREE.Group(); {
    const D = '#a5633a', body = make(q => { q.geo(new THREE.CapsuleGeometry(.13, .62, 5, 12), 0, .3, 0, D, [0, 0, Math.PI / 2]); q.ball(.5, .47, 0, .135, D); q.ball(.63, .43, 0, .075, D, [1.4, .8, .9]); q.ball(.73, .45, 0, .03, INK); for (const s of [-1, 1]) { q.ball(.46, .44, s * .12, .08, '#7a4326', [.7, 1.5, .4]); q.ball(.58, .52, s * .06, .018, INK); } q.tube([[-.42, .36, 0], [-.6, .5, 0], [-.64, .64, 0]], .028, D, 8); q.box(.36, .36, 0, .05, .24, .26, '#e0432f'); });
    dog.add(body, ...[[.28, .08], [.28, -.08], [-.28, .08], [-.28, -.08]].map(([x, z]) => { const m = make(q => q.cyl(0, -.2, 0, .04, .045, .2, D)); m.position.set(x, .22, z); return m; })); scene.add(dog);
  }
  const cat = new THREE.Group(); {
    const K = '#2c2a4a';
    cat.add(make(q => { q.ball(0, .2, 0, .19, K, [.95, 1.15, 1.15]); q.ball(0, .1, .16, .07, K, [1.8, .8, 1]); }));
    const head = make(q => { q.ball(0, 0, 0, .15, K, [1.08, .95, .95]); for (const s of [-1, 1]) { q.cyl(s * .085, .09, 0, .004, .055, .12, K, [0, 0, -s * .2], 6); q.ball(s * .055, .025, .13, .028, '#ffd24a', [1, 1.1, .5]); } q.ball(0, -.02, .145, .014, '#f3a0b8'); }); head.position.set(0, .48, .1);
    const tail = make(q => q.tube([[0, 0, -.1], [.1, -.02, .12], [.15, -.14, .24], [.1, -.36, .25], [.19, -.5, .25]], .036, K, 16)); tail.position.set(.08, .08, 0);
    cat.add(head, tail); cat.position.set(2.55, 7.95, .16); cat.rotation.y = -.3; cat.userData = { head, tail, hop: 0 }; scene.add(cat);
  }
  const birds = Array.from({ length: small ? 6 : 10 }, (_, i) => {
    const g = new THREE.Group(), c = pick(['#8b90ad', '#a2a7bf', '#e9e5ee', '#777d9d']);
    g.add(make(q => { q.ball(0, .13, 0, .1, c, [.85, .85, 1.45]); q.ball(0, .25, .12, .058, '#5d6488'); q.cyl(0, .235, .17, .003, .018, .06, '#e7674f', [1.5, 0, 0], 6); q.box(0, .11, -.18, .08, .02, .14, '#5d6488'); for (const s of [-1, 1]) q.box(s * .035, 0, .01, .013, .07, .013, '#e7674f'); }));
    const w = [-1, 1].map(s => { const m = make(q => q.slab(0, 0, 0, [[0, -.09], [s * .2, -.08], [s * .34, .02], [s * .18, .1], [0, .09]].sort(() => 0), .014, c, [Math.PI / 2, 0, 0])); m.material = birdMat; m.position.set(s * .06, .17, 0); g.add(m); return m; });
    const home = [-4.4 + (i % 5) * .62 + span(-.2, .2), 1.5 + Math.floor(i / 5) * .75 + span(-.2, .2)];
    g.position.set(home[0], 0, home[1]); g.rotation.y = rnd() * 6; g.userData = { w, home, fly: -1, o: rnd() * 6, dir: rnd() < .5 ? 1 : -1 }; scene.add(g); return g;
  });
  const flyAway = () => birds.forEach(p => { if (p.userData.fly < 0) p.userData.fly = -span(0, .25) + .0001; });
  const washing = [['#fffaf0', .75, .9], ['#e0432f', .6, .7], ['#ffd24a', .5, .55], ['#7fb8d8', .8, .95], ['#fffaf0', .45, .6]].map(([c, w, h], i, all) => { const m = make(q => q.slab(0, -h, 0, i % 2 ? [[-w / 2, 0], [w / 2, 0], [w / 2, h * .72], [w * .72, h * .7], [w * .62, h], [-w * .62, h], [-w * .72, h * .7], [-w / 2, h * .72]] : pill(w, h, .04), .025, c)); m.position.set(-5.85 + all.slice(0, i).reduce((s, q) => s + q[1] + .16, 0) + w / 2 * .9, 7.0, .92); m.userData.o = i * .8; scene.add(m); return m; });
  scene.add(make(q => { q.tube([[-6.3, 7.03, .92], [-4.3, 6.96, .92], [-1.9, 7.03, .92]], .012, INK, 16); for (const x of [-6.3, -1.9]) q.box(x, 7, .45, .04, .05, .95, INK); }));
  const planeGeo = make(q => { const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .5, -.3, .07, -.3, -.04, .03, -.3, 0, 0, .5, -.04, .03, -.3, 0, -.13, -.3, 0, 0, .5, 0, -.13, -.3, .04, .03, -.3, 0, 0, .5, .04, .03, -.3, .3, .07, -.3], 3)); f.computeVertexNormals(); q.geo(f, 0, 0, 0, '#fffdf6'); }).geometry;
  const planes = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(planeGeo, paintBoth); m.castShadow = true; m.visible = false; m.userData = { t: -1 }; scene.add(m); return m; });
  const launch = () => { const p = planes.find(q => q.userData.t < 0) || planes[0]; p.userData = { t: 0, side: rnd() < .5 ? -1 : 1, up: span(.4, 1.6), wide: span(4, 8) }; };
  const leafGeo = make(q => { const f = new THREE.PlaneGeometry(.16, .1); q.geo(f, 0, 0, 0, '#ffffff'); }).geometry;
  const LEAVES = small ? 36 : 70, leaves = new THREE.InstancedMesh(leafGeo, paintBoth, LEAVES); leaves.frustumCulled = false; scene.add(leaves);
  const drops = Array.from({ length: LEAVES }, (_, i) => { leaves.setColorAt(i, new THREE.Color(pick(['#8cc665', '#74b355', '#ffd24a', '#5f9e4c']))); return { t: rnd() * 9, tree: pick(trees), o: rnd() * 6, d: span(7, 11) }; });

  /* tram: two articulated cars in cream and red */
  const tram = new THREE.Group(); {
    const car = q => {
      const foot = pill(7.4, 2.2, .7, -3.7, -1.1), up = [-Math.PI / 2, 0, 0], lay = (y, h, col, k = 1) => q.slab(0, y + h / 2, 0, foot.map(([x, z]) => [x * k, z * k]), h, col, up);
      lay(.42, 1.05, '#d13f2e'); lay(1.47, .1, '#fff2d2', 1.004); lay(1.57, 1.05, '#fff2d2'); lay(2.62, .34, '#d13f2e'); lay(2.96, .16, '#8f8aa3', .94);
      for (const s of [-1, 1]) { b2win(q, s); }
      q.box(0, .1, 0, 6, .34, 1.7, '#33305a'); for (const x of [-2.4, -1.5, 1.5, 2.4]) q.cyl(x, .28 - .93, 0, .28, .28, 1.86, '#4b4568', [Math.PI / 2, 0, 0]);
    };
    const b2win = (q, s) => { for (let i = 0; i < 5; i++) q.box(-2.5 + i * 1.25, 1.68, s * 1.1, 1.02, .82, .04, '#2f3a6a'); q.box(s * 3.7, 1.66, 0, .04, .86, 1.5, '#2f3a6a'); q.ball(s * 3.68, .8, .7, .12, '#fff3c9'); q.ball(s * 3.68, .8, -.7, .12, '#fff3c9'); };
    const one = make(car), two = make(car); one.position.x = -3.95; two.position.x = 3.95;
    tram.add(one, two, make(q => { q.box(0, .5, 0, .6, 2.3, 1.9, '#4b4568'); q.tube([[-4.4, 3.1, 0], [-3.6, 4.7, 0], [-4.3, 6.55, 0]], .035, INK, 12); q.box(-4.3, 6.55, 0, .06, .05, 1.3, INK); }));
    for (const s of [-1, 1]) { const n = board(.62, .5, 200); n.redraw((g, W, H) => { g.fillStyle = '#ffd24a'; g.fillRect(0, 0, W, H); g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${H * .9}px Sansita, serif`; g.fillText('2', W / 2, H * .54); }); n.position.set(s * 7.0, 2.82, 1.12); tram.add(n); }
    const g = new THREE.Mesh(new THREE.BoxGeometry(1.02, .82, .02), new THREE.MeshBasicMaterial({ color: '#ffc964', transparent: true })), lights = [];
    for (const c of [-3.95, 3.95]) for (let i = 0; i < 5; i++) { const m = g.clone(); m.position.set(c - 2.5 + i * 1.25, 2.09, 1.135); m.layers.set(1); lights.push(m); tram.add(m); }
    tram.userData.lights = g.material; tram.position.set(-60, -.18, 6.95); scene.add(tram);
  }

  /* pools of light around lamps, after dark */
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 2, 64, 64, 64); r.addColorStop(0, 'rgba(255,214,140,.95)'); r.addColorStop(.25, 'rgba(255,190,100,.4)'); r.addColorStop(1, 'rgba(255,170,80,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const glowMat = new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 });
  const glow = (x, y, z, s) => { const m = new THREE.Sprite(glowMat); m.position.set(x, y, z); m.scale.setScalar(s); m.layers.set(1); scene.add(m); return m; };
  for (const x of [-28, -17.1, -5.6, 5.6, 17.1, 28]) glow(x, 4.9, 4.3, 3.6);
  const shopGlows = necks.map(n => glow(n.position.x, 4.1, .85, 1.7));

  /* ---------- hover: everything reacts ---------- */
  const hot = [];
  const zone = (x0, x1, y0, y1, z, hit) => hot.push({ box: new THREE.Box3(new THREE.Vector3(x0, y0, z - .5), new THREE.Vector3(x1, y1, z + .5)), hit, on: false });
  zone(-5, -1.2, 0, 1, 2, flyAway);
  zone(2.1, 3.1, 7.8, 8.8, .2, () => { cat.userData.hop = 1; });
  zone(-13.7, -12.4, 1, 2.1, -1.4, () => { phoneKick = 1; });
  zone(-6.2, -1.9, 5.9, 7.1, .9, () => { gust = 1; });
  zone(-11.5, -9.9, .8, 2.2, -2.6, () => { nod = 1; });
  zone(12.8, 14, .7, 2.2, -1.4, () => { hello = 1.6; });
  zone(-.2, 1.5, 8.1, 9.1, -1.4, launch);
  trees.slice(0, 6).forEach(t => { const { x, y, z } = t.position, r = t.userData.r; zone(x - r, x + r, y - r, y + r, z, () => { t.userData.shake = 1; drops.filter(d => d.tree === t).forEach(d => d.t = rnd()); }); });
  chairs.forEach(c => zone(c.position.x - .4, c.position.x + .4, .7, 1.9, -.6, () => { c.userData.spin = 1; }));
  let phoneKick = 0, gust = 0, nod = 0, hello = 0;
  const ray = new THREE.Raycaster(), hitPoint = new THREE.Vector3(), front = new THREE.Plane(new THREE.Vector3(0, 0, 1), -.2);
  function hover(ptr) {
    if (!ptr) { hot.forEach(h => h.on = false); return { at: null, hand: false }; }
    ray.setFromCamera(ptr, cam);
    let best = null, near = 1e9;
    for (const h of hot) { const p = ray.ray.intersectBox(h.box, hitPoint); if (p) { const d = p.distanceTo(cam.position); if (d < near) { near = d; best = h; } } }
    for (const h of hot) { if (h === best && !h.on) h.hit(); h.on = h === best; }
    for (const w of walkers) { const g = w.userData.go; if (ray.ray.distanceSqToPoint(P.set(w.position.x, 1, w.position.z)) < .16) { if (!g.hop) g.hop = 1; best = best || w; } }
    const at = ray.ray.intersectPlane(front, hitPoint);
    return { at: at && at.y > G && cam.position.z > 6 ? at : null, hand: !!best };
  }

  /* ---------- ink pass: outlines, sky, haze and paper ---------- */
  const inkMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide,
    vertexShader: `attribute float aid;varying vec3 vN;varying float vI,vD;
      #include <common>
      void main(){
      #include <beginnormal_vertex>
      #include <defaultnormal_vertex>
      #include <begin_vertex>
      #include <project_vertex>
      vN=normalize(transformedNormal);vD=-mvPosition.z;vI=aid;
      #ifdef USE_INSTANCING
      vI=fract(aid+float(gl_InstanceID)*.379);
      #endif
      }`,
    fragmentShader: 'varying vec3 vN;varying float vI,vD;void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;gl_FragColor=vec4(n.xy,vI,vD);}' });
  const half = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  const rtCol = new THREE.WebGLRenderTarget(4, 4, { ...half, samples: small ? 2 : 4 });
  const rtInk = new THREE.WebGLRenderTarget(4, 4, { ...half, type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  if (!ren.extensions.has('EXT_color_buffer_float')) rtInk.texture.type = THREE.HalfFloatType;
  const U = { col: { value: rtCol.texture }, ids: { value: rtInk.texture }, res: { value: new THREE.Vector2() }, line: { value: 1 }, time: { value: 0 }, boil: { value: 0 }, night: { value: 0 }, top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sunAt: { value: new THREE.Vector3() }, look: { value: new THREE.Vector2() }, far: { value: 30 } };
  const quadScene = new THREE.Scene(), quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D col,ids;uniform vec2 res,look;uniform float line,time,boil,night,far;uniform vec3 top,low,sunAt;varying vec2 uv0;
      float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      float fbm(vec2 p){return n(p)*.5+n(p*2.03+3.)*.27+n(p*4.1+7.)*.15+n(p*8.3+1.)*.08;}
      vec3 sky(vec2 q){
        float y=q.y+look.y,asp=res.x/res.y;vec3 c=mix(low,top,smoothstep(.3,1.15,y));
        vec2 s=(q-sunAt.xy)*vec2(asp,1.);float r=length(s)*(1.+.02*sin(atan(s.y,s.x)*7.));
        vec3 disc=mix(vec3(1.,.93,.7),vec3(.96,.95,.86),night);
        c=mix(c,mix(c,disc,.35),smoothstep(.16,.155,r)*sunAt.z);c=mix(c,disc,smoothstep(.074,.0715,r)*sunAt.z);
        vec2 p=vec2(q.x*asp*1.25+look.x+time*.008,y*2.6);float f=fbm(p*1.55+2.)-.17*abs(y-.86);
        float e=1.5/res.y;vec3 lit=mix(vec3(1.),mix(low*1.25,vec3(.24,.3,.56),night),clamp(night*1.35,0.,1.));
        c=mix(c,mix(c,lit,.55),smoothstep(.5,.5+e*4.,f)*smoothstep(.3,.5,y));c=mix(c,mix(c,lit,.9),smoothstep(.565,.565+e*4.,f)*smoothstep(.35,.5,y));
        vec2 g=floor(gl_FragCoord.xy/(2.4*line));float st=h(g);c+=step(.9985,st)*(.55+.45*sin(time*1.5+st*9e3))*smoothstep(.75,1.,night)*(1.-smoothstep(.5,.55,f));
        return c;}
      float edge(vec2 u,vec2 o,out float dn){
        vec4 c=texture2D(ids,u),a=texture2D(ids,u+vec2(o.x,0.)),b=texture2D(ids,u-vec2(o.x,0.)),d=texture2D(ids,u+vec2(0.,o.y)),e=texture2D(ids,u-vec2(0.,o.y));
        float far=300.;c.w=c.w<.01?far:c.w;a.w=a.w<.01?far:a.w;b.w=b.w<.01?far:b.w;d.w=d.w<.01?far:d.w;e.w=e.w<.01?far:e.w;
        dn=min(c.w,min(min(a.w,b.w),min(d.w,e.w)));
        float dd=(abs(a.w+b.w-2.*c.w)+abs(d.w+e.w-2.*c.w))/dn;
        float nn=length(a.xy-b.xy)+length(d.xy-e.xy);
        float ii=step(.002,abs(a.z-c.z))+step(.002,abs(b.z-c.z))+step(.002,abs(d.z-c.z))+step(.002,abs(e.z-c.z));
        return clamp(max(smoothstep(.025,.07,dd),max(smoothstep(.45,.9,nn)*.8,min(ii,1.)*.85)),0.,1.);}
      void main(){
        vec2 px=1./res,w=vec2(n(gl_FragCoord.xy/line*.022+boil*7.),n(gl_FragCoord.xy/line*.022+40.-boil*5.))-.5;
        vec2 u=uv0+w*px*line*2.6,o=px*line*.62;float d0,d1,d2,d3;
        float e=(edge(u+px*vec2(.35,.15),o,d0)+edge(u+px*vec2(-.35,-.15),o,d1)+edge(u+px*vec2(-.15,.35),o,d2)+edge(u+px*vec2(.15,-.35),o,d3))*.25;
        float dn=min(min(d0,d1),min(d2,d3));
        float raw=texture2D(ids,uv0).w;vec3 c=raw<.01?sky(uv0):texture2D(col,uv0).rgb;
        vec3 air=mix(low,top,.25);
        if(raw>.01)c=mix(c,air,(1.-exp(-max(0.,raw-far-7.)*.026))*.9);
        float weight=e*mix(1.,.0,smoothstep(5.,46.,dn-far))*(.75+.35*n(gl_FragCoord.xy/line*.013+9.));
        vec3 ink=mix(c*.16+vec3(.012,.008,.035),vec3(.012,.012,.05),.45);
        c=mix(c,mix(ink,air*.55,smoothstep(3.,40.,dn-far)),clamp(weight,0.,1.));
        float paper=h(floor(gl_FragCoord.xy/max(1.,line*.6)))*.5+n(gl_FragCoord.xy/line*.28)*.5;c*=.965+.06*paper;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` })));

  /* ---------- size and adaptive resolution ---------- */
  let W = 1, H = 1, scale = 1;
  function resize(w, h) {
    W = w; H = h;
    const dpr = Math.min(window.devicePixelRatio || 1, 2), budget = small ? 1.5e6 : 3.6e6;
    const ratio = Math.min(Math.max(dpr, 1.25), Math.sqrt(budget / (w * h))) * scale;
    ren.setPixelRatio(ratio); ren.setSize(w, h, false);
    const pw = Math.floor(w * ratio), ph = Math.floor(h * ratio);
    rtCol.setSize(pw, ph); rtInk.setSize(pw, ph); U.res.value.set(pw, ph); U.line.value = Math.max(1, ratio * (small ? .95 : 1.05));
  }

  /* ---------- one frame ---------- */
  const now = { top: new THREE.Color(), low: new THREE.Color(), dir: new THREE.Vector3() }, eye = new THREE.Vector3(), aim = new THREE.Vector3(), sunPos = new THREE.Vector3();
  let time = 0;
  const ringing = (m, on, t, size) => { const k = on > .02 && (t % 1.5) < .95 ? 1 : 0; m.userData.k = mix(m.userData.k || 0, k * clamp(on * 2), .28); m.visible = m.userData.k > .03; m.scale.setScalar(size * clamp(cam.position.distanceTo(m.position) * .13, 1, 1.9) * m.userData.k * (1 + Math.sin(t * 34) * .045)); m.rotation.z = Math.sin(t * 29) * .05; m.quaternion.multiply(new THREE.Quaternion()); };

  /** s: { eye, aim, fov, shift:[x,y], reach, hour, ring, voice, loud, study, build, tram, pointer, sway:[x,y] } */
  function render(s, dt) {
    dt = Math.min(dt, .05); const live = still ? 0 : dt; time += live; const t = time, ease = 1 - Math.exp(-dt * 6);

    /* light */
    let i = 0; while (i < HOURS.length - 2 && s.hour > HOURS[i + 1].h) i++;
    const A = HOURS[i], B = HOURS[i + 1], k = clamp((s.hour - A.h) / (B.h - A.h)), night = mix(A.night, B.night, k);
    sun.color.lerpColors(A.sun, B.sun, k); sun.intensity = mix(A.power, B.power, k); sky.color.lerpColors(A.fill, B.fill, k); sky.groundColor.lerpColors(A.earth, B.earth, k); sky.intensity = mix(A.amb, B.amb, k);
    now.dir.lerpVectors(A.dir, B.dir, k).normalize(); U.top.value.lerpColors(A.top, B.top, k); U.low.value.lerpColors(A.low, B.low, k); U.night.value = glassMat.uniforms.night.value = night; glassMat.uniforms.day.value.copy(U.low.value);
    inDentist.intensity = mix(7, 14, night); inMila.intensity = mix(6, 13, night); inShop.intensity = mix(0, 17, smooth(.28, .42, s.build)) * mix(.55, 1, night) + 1.2; outA.intensity = outB.intensity = night * 21; glowMat.opacity = night * .85;
    shopGlows.forEach(g => g.visible = s.build > .62);

    /* camera */
    eye.set(...s.eye); aim.set(...s.aim); cam.position.copy(eye); cam.position.x += s.sway[0] * .02 * eye.distanceTo(aim); cam.position.y += s.sway[1] * .012 * eye.distanceTo(aim);
    cam.fov = s.fov; cam.aspect = W / H; cam.setViewOffset(W, H, -s.shift[0] * W, -s.shift[1] * H, W, H); cam.lookAt(aim); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    U.far.value = eye.distanceTo(aim); U.look.value.set(-cam.rotation.y * 1.4 + cam.position.x * .012, clamp(cam.rotation.x * 1.2, -.6, .6) + .1);
    const r = s.reach, sc = sun.shadow.camera; if (sc.right !== r) { sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.updateProjectionMatrix(); }
    sun.target.position.copy(aim); sun.position.copy(aim).addScaledVector(now.dir, 50);
    sunPos.set(mix(.2, .86, clamp((s.hour - 9) / 9)), mix(.8, .62, clamp((s.hour - 9) / 9)), 1); if (s.hour > 18) { const d = clamp((s.hour - 18) / 2.2); sunPos.set(mix(.86, .9, d), mix(.62, .1, d), 1 - smooth(.75, 1, d)); } if (s.hour > 20.4) { const d = smooth(20.4, 22, s.hour); sunPos.set(.945, mix(.4, .535, d), d); // the moon rises behind the roofs, clear of the headline
     } U.sunAt.value.copy(sunPos);

    /* pointer */
    const h = hover(s.pointer); moveShutters(live, h.at);

    /* dentist */
    phoneKick = Math.max(0, phoneKick - live * 1.1); const ring = Math.max(s.ring, phoneKick > 0 ? 1 : 0);
    ringing(ringA, ring, t, 1); const jig = ringA.userData.k; handset.position.y = .5 + jig * (.045 + Math.abs(Math.sin(t * 31)) * .05); handset.rotation.z = jig * Math.sin(t * 37) * .1; phone.rotation.z = jig * Math.sin(t * 41) * .025;
    ringA.lookAt(cam.position); ringA.rotateZ(Math.sin(t * 29) * .05);
    moveRibbons(t, s.voice, s.loud);
    nod = Math.max(0, nod - live); const D = dentist.userData; D.armL.rotation.set(-1.15 + Math.sin(t * 5) * .06, 0, -.1); D.armR.rotation.set(-1.25 + Math.sin(t * 6.3) * .07, 0, .12); D.head.rotation.set(.38 - jig * .3 - nod * .4, jig * -.75 + nod * .3, 0);
    patient.userData.legL.rotation.x = -.1 + Math.max(0, Math.sin(t * 2.1)) * .12; patient.userData.armL.rotation.x = -.35; patient.userData.armR.rotation.x = -.35;

    /* Mila */
    const Z = mila.userData, busy = clamp(s.study); Z.armR.rotation.set(-1.02 + Math.sin(t * 9) * .03 * busy, 0, .3 + Math.sin(t * 7) * .08 * busy); Z.armL.rotation.set(mix(-1.95, -.95, busy), 0, mix(-.35, -.3, busy)); Z.head.rotation.set(mix(.42, .3, busy) + Math.sin(t * 1.3) * .03, Math.sin(t * .7) * .08, mix(.24, .05, busy));

    /* shop: four moves, one per step of the story */
    const bd = s.build, w = (a, c) => clamp((bd - a) / (c - a));
    const up = smooth(0, 1, w(.02, .16)); roller.scale.y = Math.max(.02, 1 - up); roller.position.y = mix(.72, 3.05, up); roller.visible = up < .97;
    const sg = w(.08, .24); signBoard.visible = sg > 0; signBoard.position.set(11, 3.4 + (1 - backOut(sg)) * 3.2, .26 + (1 - sg) * 1.6); signBoard.rotation.set((1 - sg) * .7, 0, (1 - sg) * -.35 + Math.sin(t * 3) * .012 * (1 - w(.24, .4)));
    chairs.forEach((c, j) => { const q = w(.3 + j * .035, .42 + j * .035), u = c.userData; u.spin = Math.max(0, (u.spin || 0) - live * .9); c.visible = q > 0; c.scale.setScalar(.95 * backOut(q)); c.position.y = .72 + Math.sin(q * Math.PI) * .7 + Math.sin(u.spin * Math.PI) * .18; c.rotation.y = [.4, -.3, .25, -.45][j] + (1 - q) * 4 + u.spin * u.spin * 6.283; });
    photos.forEach((m, j) => { const u = m.userData, q = smooth(0, 1, w(.24 + j * .014, .38 + j * .014)), drift = 1 - q, target = chairs[j % 4].position; m.visible = q < .98; m.position.set(mix(u.x + Math.sin(t * .5 + u.o) * .5, target.x, q), mix(u.y + Math.sin(t * .9 + u.o * 2) * .22, 1.4, q), mix(u.z, -.5, q)); m.rotation.set(Math.sin(t * .7 + u.o) * .3 * drift, Math.sin(t * .45 + u.o * 1.7) * .7 * drift, Math.sin(t * .6 + u.o) * .3 * drift + q * 5); m.scale.setScalar(1 - q * .8); });
    const aw = w(.54, .68); awning.visible = aw > 0; awning.rotation.x = mix(1.5, .36, backOut(aw)) + Math.sin(t * 1.4) * .008; awning.scale.set(1, 1, mix(.2, 1, smooth(0, 1, aw)));
    necks.forEach((n, j) => n.scale.setScalar(Math.max(.001, backOut(w(.56 + j * .03, .66 + j * .03))))); planters.forEach((p, j) => p.scale.setScalar(Math.max(.001, backOut(w(.6 + j * .04, .7 + j * .04)))));
    stand.scale.setScalar(Math.max(.001, backOut(w(.64, .74)))); const pn = w(.66, .78); pin.scale.setScalar(Math.max(.001, backOut(pn))); pin.rotation.y = (1 - pn) * 7 + Math.sin(t * .9) * .25;
    const call = smooth(.8, .86, bd) * (1 - (s.quiet || 0)); ringing(ringB, call, t, 1.15); ringB.lookAt(cam.position); ringB.rotateZ(Math.sin(t * 29) * .05);
    hello = Math.max(0, hello - live); const wave = Math.max(smooth(.42, .5, bd) * (1 - smooth(.74, .82, bd)), hello > 0 ? 1 : 0), T = petar.userData; petar.visible = up > .1; T.armR.rotation.set(-.2, 0, -.14 - wave * (2.5 + Math.sin(t * 9) * .3)); T.armL.rotation.set(mix(-.3, -2.25, call), 0, mix(.14, -.35, call)); T.head.rotation.set(Math.sin(t * 1.1) * .04, Math.sin(t * .8) * .2, call * .12);

    /* passers-by: they hurry past an empty front, and stop once there is something to see */
    walkers.forEach((g, j) => {
      const q = g.userData.go, stopper = (j === 1 || j === 4 || j === 6), spot = [0, 8.7, 0, 0, 10.1, 0, 11.4][j]; let v = q.speed;
      if (stopper && bd > .52 && Math.abs(q.x - spot) < 7) { const d = spot - q.x; if (Math.abs(d) < .08) v = 0; else { q.dir = Math.sign(d); v = Math.min(q.speed, Math.abs(d) * 1.6 + .1); } }
      else if (stopper && bd > .52 && live) { q.x = spot + (q.x < spot ? -6.9 : 6.9); }
      q.x += v * q.dir * live; if (q.x > 29) q.x = -29; if (q.x < -29) q.x = 29; q.pace = (q.pace || 0) + v * live * 5.4; q.hop = Math.max(0, q.hop - live * 1.8);
      const lane = v === 0 ? 1.75 : q.z; q.zz = mix(q.zz ?? q.z, lane, ease * .5); g.position.set(q.x, Math.abs(Math.sin(q.hop * Math.PI * 2)) * .28, q.zz); g.visible = cam.position.z > 6.5 || cam.position.y > 5 || Math.abs(q.x - cam.position.x) > 5; // nobody walks through a close-up
      const face = v === 0 ? Math.PI : q.dir * Math.PI / 2; q.f = mix(q.f ?? face, face, ease * .7); g.rotation.y = q.f; stride(g, q.pace, v ? 1 : 0); if (q.hop) g.userData.armL.rotation.set(0, 0, 2.4); else g.userData.armL.rotation.z = .14;
    });
    { const q = walkers[2].userData.go; dog.position.set(q.x + q.dir * .95, Math.abs(Math.sin(q.pace * 2)) * .03, q.zz + .3); dog.rotation.y = q.dir > 0 ? 0 : Math.PI; dog.visible = walkers[2].visible; dog.children.forEach((l, j) => { if (j) l.rotation.z = Math.sin(q.pace * 2.2 + (j % 3 ? 0 : 3.1)) * .6; }); }

    /* cat, birds, washing, trees, leaves, paper planes */
    { const u = cat.userData; u.hop = Math.max(0, u.hop - live * 1.4); cat.position.y = 7.95 + Math.sin(u.hop * Math.PI) * .45; u.tail.rotation.z = Math.sin(t * (1.6 + u.hop * 9)) * .22; const px = s.pointer ? s.pointer.x : Math.sin(t * .4) * .5; u.head.rotation.y = mix(u.head.rotation.y, clamp(px * 1.1, -.9, .9), ease); }
    birds.forEach((g, j) => {
      const u = g.userData;
      if (u.fly >= 0 || u.fly < -.0001 && u.fly > -1) {
        u.fly += live; const q = clamp(u.fly / 9), a = u.o + q * 9 * u.dir, rad = Math.sin(q * Math.PI); if (u.fly < 0) return;
        const tx = u.home[0] + Math.cos(a) * rad * 9 - Math.cos(u.o) * rad * 2, ty = rad * (7 + j * .6), tz = u.home[1] + rad * (4 + Math.sin(a) * 4);
        g.rotation.y = Math.atan2(tx - g.position.x, tz - g.position.z) || g.rotation.y; g.position.set(tx, ty, tz); u.w.forEach((m, n) => m.rotation.z = (n ? 1 : -1) * Math.sin(t * 24 + j) * .95); if (q >= 1) u.fly = -1;
      } else { u.w.forEach((m, n) => m.rotation.z = (n ? -1 : 1) * 1.25); const peck = Math.max(0, Math.sin(t * 1.3 + u.o * 5)); g.rotation.x = peck > .85 ? Math.abs(Math.sin(t * 9)) * .45 : 0; g.position.set(u.home[0] + Math.sin(t * .23 + u.o) * .35, 0, u.home[1] + Math.cos(t * .19 + u.o) * .2); g.rotation.y += Math.sin(t * .4 + u.o) * .006; }
    });
    gust = Math.max(0, gust - live * .5); washing.forEach(m => { m.rotation.x = Math.sin(t * (1.6 + gust * 5) + m.userData.o) * (.1 + gust * .7) + gust * -.4; m.rotation.z = Math.sin(t * 1.1 + m.userData.o) * .03; });
    trees.forEach(m => { const u = m.userData; u.shake = Math.max(0, u.shake - live * .8); m.rotation.set(Math.sin(t * .8 + u.o) * .03, 0, Math.sin(t * .95 + u.o) * .035 + Math.sin(t * 24) * u.shake * .05); });
    drops.forEach((d, j) => { d.t += live; const q = (d.t % d.d) / d.d, T0 = d.tree.position, r1 = d.tree.userData.r; O.position.set(T0.x + Math.sin(d.o * 5) * r1 * .8 + q * 3.2 + Math.sin(t * 1.4 + d.o) * .4, Math.max(.03, T0.y - .4 - q * (T0.y + .2)), T0.z + Math.cos(d.o * 7) * r1 * .8); O.rotation.set(t * 1.7 + d.o, d.o * 3, t * 1.1 + d.o); O.scale.setScalar(q > .02 ? 1 : 0); O.updateMatrix(); leaves.setMatrixAt(j, O.matrix); }); leaves.instanceMatrix.needsUpdate = true;
    planes.forEach(m => { const u = m.userData; if (u.t < 0) { m.visible = false; return; } u.t += live / 7; const f = q => P.set(.62 + u.side * Math.sin(q * 4.2) * u.wide * q, 8.6 + Math.sin(q * 3.1) * u.up * 2.2 - q * q * 3.5, -1 + q * 17); const q = u.t; f(q); m.position.copy(P); f(q + .02); m.lookAt(P); m.rotateZ(Math.cos(q * 4.2) * u.side * .8); m.scale.setScalar(smooth(0, .06, q) * .95); m.visible = true; if (q >= 1) u.t = -1; });

    /* tram */
    tram.position.x = s.tram; tram.position.y = -.18 + Math.sin(s.tram * 1.7) * .012; tram.userData.lights.opacity = night * .95;

    /* draw */
    U.time.value = t; U.boil.value = still ? 0 : Math.floor(t * 5) % 7;
    ren.info.reset(); ren.setClearColor(0x000000, 0);
    ren.setRenderTarget(rtCol); ren.clear(); ren.render(scene, cam);
    const auto = ren.shadowMap.autoUpdate; ren.shadowMap.autoUpdate = false; cam.layers.disable(1); scene.overrideMaterial = inkMat;
    ren.setRenderTarget(rtInk); ren.clear(); ren.render(scene, cam);
    scene.overrideMaterial = null; cam.layers.enable(1); ren.shadowMap.autoUpdate = auto;
    ren.setRenderTarget(null); ren.render(quadScene, quadCam);
    return h.hand;
  }

  moveShutters(0, null);
  drawPlanner(); drawShop(); drawRing(ringA, lang); drawRing(ringB, lang);
  return {
    render, resize, launch, scatter: flyAway, info: ren.info,
    set quality(q) { scale = q; resize(W, H); }, get quality() { return scale; },
    language(l) { lang = l; drawPlanner(); drawRing(ringA, l); drawRing(ringB, l); },
    book(on) { booked = on; drawPlanner(); },
    shop(o) { shop = { ...shop, ...o }; drawShop(); },
  };
}
const birdMat = paint({ side: THREE.DoubleSide }), paintBoth = birdMat;
