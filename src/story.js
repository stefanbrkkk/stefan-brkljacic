// The story: maps scroll position to a camera, an hour and a state of the street, and runs the panels.
import './fonts.css';
import { SR, LISTS, CALL, TASKS } from './words.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const state = { ring: 0, loud: 0, focus: null };
let street = null;

/* ---------- hand-drawn frames: one wobbly path per element, measured from the element itself ---------- */
const NS = 'http://www.w3.org/2000/svg';
const chance = seed => () => (seed = (seed * 16807 + 11) % 2147483647) / 2147483647;
function outline(w, h, kind, rand) {
  const j = a => (rand() - .5) * 2 * a, f = v => v.toFixed(1);
  const side = (x0, y0, x1, y1, amp) => { // a pen stroke that drifts slightly between two corners
    const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(len / 130)), nx = -(y1 - y0) / len, ny = (x1 - x0) / len; let d = '', px = x0, py = y0;
    for (let i = 1; i <= n; i++) { const k = i / n, o = i < n ? j(amp) : 0, x = mix(x0, x1, k) + nx * o, y = mix(y0, y1, k) + ny * o, m = j(amp); d += `Q${f((px + x) / 2 + nx * m)} ${f((py + y) / 2 + ny * m)} ${f(x)} ${f(y)}`; px = x; py = y; }
    return d;
  };
  if (kind === 'sheet') return `M-20 0${side(-20, 0, w + 20, 0, 5)}L${f(w + 20)} ${f(h)}${side(w + 20, h, -20, h, 5)}Z`;
  if (kind === 'left' || kind === 'right') { // speech bubble with its tail
    const r = Math.min(20, h / 2), t = kind === 'left' ? [[34, h], [16, h + 13], [18 + r * .4, h - .5]] : [[w - 18 - r * .4, h - .5], [w - 16, h + 13], [w - 34, h]];
    return `M${r} 0L${f(w - r)} ${f(j(1))}Q${w} 0 ${w} ${r}L${f(w + j(1))} ${f(h - r)}Q${w} ${h} ${f(w - r)} ${h}L${kind === 'right' ? [...t].reverse().map(p => p.map(f).join(' ')).reverse().reverse().join('L') : t.map(p => p.map(f).join(' ')).join('L')}L${r} ${h}Q0 ${h} 0 ${f(h - r)}L${f(j(1))} ${r}Q0 0 ${r} 0Z`;
  }
  const c = [[j(1.4), j(1.4)], [w + j(1.4), j(1.4)], [w + j(1.4), h + j(1.4)], [j(1.4), h + j(1.4)]];
  return `M${f(c[0][0])} ${f(c[0][1])}` + c.map((p, i) => side(...p, ...c[(i + 1) % 4], 1.5)).join('') + 'Z';
}
let inkSeed = 5;
function draw(e, seed) { const w = e.offsetWidth, h = e.offsetHeight; if (w) e._path.setAttribute('d', outline(w, h, e.dataset.ink, chance(seed))); }
const sizes = new ResizeObserver(list => list.forEach(x => draw(x.target, x.target._seed)));
function ink(e, kind) {
  if (kind != null) e.dataset.ink = kind;
  if (e._path) return e;
  const s = document.createElementNS(NS, 'svg'); s.classList.add('ink'); s.setAttribute('aria-hidden', 'true'); e._path = s.appendChild(document.createElementNS(NS, 'path')); e.prepend(s);
  e._seed = inkSeed += 97; sizes.observe(e);
  if (!calm && e.matches('.btn,.opt')) { // the outline is redrawn a few times a second while you point at it
    let id; e.addEventListener('pointerenter', () => { clearInterval(id); let n = 0; id = setInterval(() => draw(e, e._seed + ++n % 4 * 13), 110); });
    e.addEventListener('pointerleave', () => { clearInterval(id); draw(e, e._seed); });
  }
  return e;
}

/* ---------- language ---------- */
const EN = Object.fromEntries($$('[data-t]').map(e => [e.dataset.t, e.textContent]));
let lang = 'en'; try { if (localStorage.getItem('lang') === 'sr') lang = 'sr'; } catch {}
const L = () => LISTS[lang], at = pair => pair[lang === 'en' ? 0 : pair.length - 1];

function write() {
  document.documentElement.lang = lang === 'en' ? 'en' : 'sr-Latn';
  $$('[data-t]').forEach(e => { const text = lang === 'en' ? EN[e.dataset.t] : SR[e.dataset.t]; const node = [...e.childNodes].find(n => n.nodeType === 3); node ? node.nodeValue = text : e.append(text); });
  $('#gPlans').replaceChildren(...L().gPlans.map(([n, p, per, items]) => { const d = el('div'), u = el('ul'); u.append(...items.map(i => el('li', '', i))); d.append(el('h3', '', n), el('div', 'big', p), el('span', '', per), u); return d; }));
  $('#sPlans').replaceChildren(...L().sPlans.map(([n, p, note]) => { const d = el('div', 'fee'); d.append(el('h3', '', n), el('div', 'big', p), el('p', '', note)); return d; }));
  $('#freeText').textContent = Date.now() < Date.parse('2027-01-04T00:00:00+01:00') ? L().free : L().later;
  $('#pName').textContent = L().shop; $('#pHours').replaceChildren(...L().hours.map(h => el('div', '', h)));
  $$('#lang button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === lang));
  $$('#paints button').forEach((b, i) => b.setAttribute('aria-label', `${L().paint} ${i + 1}`));
  setLabel($('#bCopy'), L().copy);
  street?.language(lang); call(); task(); sign();
}
function setLabel(b, text) { [...b.childNodes].forEach(n => n.nodeType === 3 && n.remove()); b.append(text); }
$$('#lang button').forEach(b => b.onclick = () => {
  if (b.dataset.l === lang) return;
  const secs = $$('main>section'), cur = secs.filter(s => s.getBoundingClientRect().top <= 80).pop() || secs[0], r = cur.getBoundingClientRect(), k = -r.top / r.height;
  lang = b.dataset.l; try { localStorage.setItem('lang', lang); } catch {}
  tall = 0; write(); measure();
  scrollTo({ top: cur.getBoundingClientRect().top + scrollY + k * cur.offsetHeight, behavior: 'instant' }); // stay on the same spot
});

/* ---------- the call ---------- */
let lines = null, waiting = false, timer, tall = 0;
function call() {
  lines ??= [{ ai: true, text: L().hello }, { text: CALL[1].say }, { ai: true, text: CALL[1].reply }];
  const shown = lines.slice(-3);
  $('#log').replaceChildren(...shown.map(l => { const d = el('div', 'say' + (l.ai ? ' ai' : '') + (l.fresh ? ' new' : ''), l.text[0]); if (lang === 'en') d.append(el('i', '', l.text[1])); l.fresh = false; return ink(d, l.ai ? 'left' : 'right'); }));
  const log = $('#log'); log.style.minHeight = ''; tall = Math.max(tall, log.offsetHeight); log.style.minHeight = tall + 'px'; // the panel never shrinks or jumps mid-call
  $('#asks').replaceChildren(...L().asks.map((q, i) => { const b = ink(el('button', 'btn' + (i ? ' alt' : ''), q), ''); b.type = 'button'; b.setAttribute('aria-disabled', waiting); b.onclick = () => speak(i); return b; }));
}
function speak(i) {
  if (waiting) return;
  const c = CALL[i]; waiting = true; lines.push({ text: c.say, fresh: true }); state.loud = .35; call(); $$('#asks button')[i].focus({ preventScroll: true });
  timer = setTimeout(() => { lines.push({ ai: true, text: c.reply, fresh: true }); waiting = false; state.loud = 1; if (c.book) street?.book(true); call(); timer = setTimeout(() => state.loud = 0, 2200); }, 1000);
}

/* ---------- the workbook ---------- */
let no = 0, chosen = null; const marks = [null, null, null];
function task() {
  const q = TASKS[no]; $('#qSub').textContent = at(q.sub); $('#qText').textContent = at(q.q);
  $('#marks').replaceChildren(...marks.map(m => el('span', '', m === null ? '' : m ? '✓' : '×')));
  $('#opts').replaceChildren(...q.a.map((a, i) => { const b = ink(el('button', 'opt' + (chosen !== null && i === q.ok ? ' ok' : chosen === i ? ' no' : ''), at(a)), ''); b.type = 'button'; b.disabled = chosen !== null; b.onclick = () => { chosen = i; marks[no] = i === q.ok; if (marks[no]) { street?.launch(); setTimeout(() => street?.launch(), 260); } task(); $('#why .btn').focus({ preventScroll: true }); }; return b; }));
  $('#why').replaceChildren(...(chosen === null ? [el('span', 'calm', L().calm)] : []));
  if (chosen !== null) { const b = ink(el('button', 'btn', no < 2 ? L().next : L().again), ''); b.type = 'button'; b.onclick = () => { if (no < 2) no++; else { no = 0; marks.fill(null); } chosen = null; task(); }; $('#why').append(el('span', '', at(q.why)), b); }
}

/* ---------- the shop sign ---------- */
const COLOURS = ['#e0432f', '#2b50c8', '#3f8a5a', '#ffc02e', '#7d5bb5']; let colour = COLOURS[0];
$('#paints').append(...COLOURS.map((c, i) => { const b = el('button'); b.type = 'button'; b.style.setProperty('--c', c); b.setAttribute('aria-pressed', !i); b.onclick = () => { colour = c; $$('#paints button').forEach(x => x.setAttribute('aria-pressed', x === b)); sign(); }; return b; }));
const message = () => L().request($('#bName').value.trim(), $('#bWork').value.trim());
function sign() {
  street?.shop({ name: $('#bName').value.trim() || L().shop, colour, hours: L().hours });
  $('#bSend').href = `mailto:stefanbrkk@gmail.com?subject=${encodeURIComponent(L().subject)}&body=${encodeURIComponent(message())}`;
}
$('#bName').oninput = $('#bWork').oninput = sign;
$('#bCopy').onclick = async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(`${message()}\nstefanbrkk@gmail.com`); setLabel(b, L().copied); } catch { setLabel(b, L().blocked); } setTimeout(() => setLabel(b, L().copy), 2200); };
$('#pWork').innerHTML = [['#e0432f', '#bfe1e2'], ['#2b50c8', '#ffe9bd'], ['#a8693c', '#f3c6b9'], ['#c98f00', '#d9d4f0']].map(([c, b]) => `<svg viewBox="0 0 40 34"><path fill="${b}" d="M0 0h40v34H0z"/><path d="M14 30V6m0 12h12v12M14 8h4M14 13h4" stroke="${c}" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`).join('');
$$('#doors a').forEach((a, i) => { a.addEventListener('pointerenter', () => state.focus = i); a.addEventListener('focus', () => state.focus = i); a.addEventListener('pointerleave', () => state.focus = null); a.addEventListener('blur', () => state.focus = null); });

/* ---------- shots ---------- */
// aim: what the camera looks at. from: direction to the camera. box: metres that must stay visible in the free part of the screen.
const SHOTS = {
  hero: { aim: [0, 7.3, 0], from: [-.05, .13, 1], box: [26, 18.6], fov: 30, hour: 9, reach: 27, tram: -19, ring: 0 },
  ring: { aim: [-11.3, 2.15, 0], from: [.12, .06, 1], box: [7.6, 4.6], fov: 38, hour: 9.25, reach: 13, tram: 48, ring: 1, lift: [0, 1.5, 2] },
  miss: { aim: [-12.35, 1.75, -1.7], from: [.1, .1, 1], box: [4.4, 2.9], fov: 40, hour: 9.3, reach: 10, tram: 48, ring: 1 },
  answer: { aim: [-12.6, 2, -1.8], from: [-.12, .08, 1], box: [3.3, 2.7], fov: 40, hour: 9.4, reach: 10, tram: 48, ring: 0, voice: 1, lift: [0, 2, 9] },
  up: { aim: [.7, 8.7, 0], from: [.12, .05, 1], box: [9.4, 5.6], fov: 34, hour: 17.5, reach: 14, tram: -48, voice: 1 },
  desk: { aim: [.75, 8.75, -1], from: [.06, .2, 1], box: [4.7, 2.5], fov: 38, hour: 17.55, reach: 10, tram: -48 },
  study: { aim: [.7, 8.95, -1.1], from: [-.14, .15, 1], box: [3.9, 2.6], fov: 38, hour: 17.8, reach: 10, tram: -48, study: 1, lift: [0, 1, 13] },
  shut: { aim: [11.2, 2.7, 0], from: [-.2, -.02, 1], box: [9.6, 5.8], fov: 38, hour: 19.6, reach: 14, tram: 50, study: 1 },
  shop: { aim: [11.75, 2.75, .2], from: [-.02, .02, 1], box: [10.2, 6], fov: 36, hour: 19.7, reach: 14, tram: 50, study: 1 },
  yours: { aim: [11.6, 2.75, .2], from: [.1, .03, 1], box: [10, 5.4], fov: 36, hour: 19.95, reach: 14, tram: 50, study: 1, quiet: 1, lift: [0, 3, 6] },
  night: { aim: [0, 7.3, 0], from: [.04, .12, 1], box: [26, 18.6], fov: 30, hour: 22.25, reach: 27, tram: -16, study: 1, quiet: 1 },
};
const DOORS = [[-11.3, 2.6], [.7, 8.4], [11.2, 2.7]];
let beats = [], sheets = [], stops = [], build, vh = 1, vw = 1, head = 60, tallScene = 1; // the scene starts under the header

function measure() {
  vw = document.documentElement.clientWidth; vh = innerHeight;
  head = $('#bar').offsetHeight; const H = tallScene = vh - head;
  const narrow = vw <= 860, top = e => e.getBoundingClientRect().top + scrollY;
  beats = $$('[data-key]').map(e => {
    const s = SHOTS[e.dataset.key], y = top(e), h = e.offsetHeight, box = (e.querySelector('.cap,.play,.poster') || e).getBoundingClientRect(), wide = e.classList.contains('wide');
    // the free part of the screen, next to the panel (or above it on a phone, or under a headline)
    let f = { x0: 0, x1: vw, y0: 0, y1: H };
    if (wide) f.y0 = Math.min(H * (narrow ? .6 : .52), box.bottom - e.getBoundingClientRect().top - head - (narrow ? 4 : 10));
    else if (narrow) f.y1 = Math.max(H * .42, H - box.height - 48);
    else if (e.classList.contains('r')) f.x1 = box.left - 20; else f.x0 = box.right + 20;
    const uw = (f.x1 - f.x0) / vw, uh = (f.y1 - f.y0) / H, tan = Math.tan(s.fov * Math.PI / 360), n = Math.hypot(...s.from);
    const need = narrow ? (wide ? .42 : .84) : clamp((f.x1 - f.x0) / 620, .72, 1); // a phone crops tighter, and shows only the middle of the street
    const dist = Math.max(s.box[1] / (2 * tan * uh), s.box[0] * need / (2 * tan * (vw / H) * uw));
    const hold = Math.min(h, vh);
    return { ...s, key: e.dataset.key, a: y + hold / 2 - vh / 2, b: y + h - hold / 2 - vh / 2, dist, eye: s.aim.map((v, i) => v + s.from[i] / n * dist), shift: [(f.x0 + f.x1) / 2 / vw - .5, (f.y0 + f.y1) / 2 / H - .5] };
  });
  const b = $('#build'); build = [top(b), b.offsetHeight - vh];
  sheets = $$('.sheet').map(e => [top(e), e.offsetHeight, e]);
  stops = $$('#line a').map(a => ({ a, y: Math.min(top($(a.hash)), document.documentElement.scrollHeight - vh), x: a.offsetLeft + a.offsetWidth / 2 }));
  drawings();
}

/** Blends the two shots around scroll position y. */
function shotAt(y) {
  let i = 0; while (i < beats.length - 1 && y > beats[i].b) i++;
  let A = beats[Math.max(0, i - (y < beats[i].a ? 1 : 0))], B = beats[i], k = A === B ? 0 : clamp((y - A.b) / (B.a - A.b));
  const e = k * k * k * (k * (k * 6 - 15) + 10), m = (p, d = 0) => mix(A[p] ?? d, B[p] ?? d, e), v = p => A[p].map((q, n) => mix(q, B[p][n], e)), arc = 4 * e * (1 - e);
  const eye = v('eye'); (A.lift || [0, 0, 0]).forEach((q, n) => eye[n] += q * arc);
  return { eye, aim: v('aim'), fov: m('fov'), shift: v('shift'), reach: m('reach'), hour: m('hour'), tram: m('tram'), ring: k < .5 ? A.ring || 0 : B.ring || 0, voice: m('voice'), study: m('study'), quiet: m('quiet'), k: e };
}

/* ---------- pen drawings on the price sheets, drawn by scrolling ---------- */
const cord = $('#cord path'), loop = $('#free path');
function drawings() {
  const w = $('#cord').clientWidth, R = 13; let d = '', len = Math.floor((w + 60) / 11) * Math.PI * 2;
  for (let a = 0; a <= len; a += .35) { const x = a / (Math.PI * 2) * 11 - 30 + Math.cos(a) * R, y = 30 + Math.sin(a) * R + Math.sin(a * .035) * 9; d += `${a ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; }
  cord.setAttribute('d', d);
  const b = $('#free'), W = b.offsetWidth + 32, H = b.offsetHeight + 8, cx = W / 2, cy = H / 2; d = '';
  for (let a = 0; a <= 7.1; a += .12) { const g = 1 + a * .012; d += `${a ? 'L' : 'M'}${(cx + Math.cos(a - 2.2) * cx * .985 * g).toFixed(1)} ${(cy + Math.sin(a - 2.2) * cy * .94 * g + Math.sin(a * 2.3) * 1.6).toFixed(1)}`; }
  loop.setAttribute('d', d);
  for (const p of [cord, loop]) p.style.strokeDasharray = p._len = p.getTotalLength();
}
function pull(p, e, from, to) { const r = e.getBoundingClientRect(), k = calm ? 1 : clamp((vh * from - r.top) / (vh * (from - to))); p.style.strokeDashoffset = p._len * (1 - k); }

/* ---------- loop ---------- */
const bar = { tram: $('#tram'), clock: $('#clock') }, steps = $$('#steps li'), parts = [...$('#phone').children];
let y = 0, last = 0, pointer = null, sway = [0, 0], stepNow = -1, loudNow = 0, focus = [0, 0, 0], intro = calm ? 1 : 0, slow = 0, frames = 0;
addEventListener('pointermove', e => { pointer = e.target.closest?.('.solid,.sheet,#bar,footer') ? null : { x: e.clientX / vw * 2 - 1, y: 1 - (e.clientY - head) / tallScene * 2, touch: e.pointerType === 'touch' }; }, { passive: true });
addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !e.target.closest?.('.solid,.sheet,#bar')) { pointer = { x: e.clientX / vw * 2 - 1, y: 1 - (e.clientY - head) / tallScene * 2, touch: true }; setTimeout(() => pointer = null, 350); } }, { passive: true });
document.addEventListener('pointerleave', () => pointer = null);

function page(s) { // the parts of the page that follow the scroll exactly
  let i = 0; while (i < stops.length - 1 && scrollY >= stops[i + 1].y - vh * .4) i++;
  stops.forEach((q, n) => n === i ? q.a.setAttribute('aria-current', 'true') : q.a.removeAttribute('aria-current'));
  let j = 0; while (j < stops.length - 2 && scrollY > stops[j + 1].y) j++;
  const p = stops[j], q = stops[j + 1]; bar.tram.style.transform = `translateX(${mix(p.x, q.x, clamp((scrollY - p.y) / (q.y - p.y))).toFixed(1)}px)`;
  const min = Math.round(s.hour * 60 / 5) * 5; bar.clock.textContent = `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
  const b = clamp((scrollY - build[0]) / build[1]), n = Math.min(3, Math.floor(b * 4.001));
  if (n !== stepNow) { stepNow = n; steps.forEach((l, x) => { l.classList.toggle('on', x <= n); l.classList.toggle('now', x === n); }); }
  parts.forEach((e, x) => e.classList.toggle('on', calm || b > [.12, .36, .62, .84][x]));
  pull(cord, $('#cord'), .95, .25); pull(loop, $('#free'), .8, .45);
}

function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min((t - last) / 1000 || 0, .1); last = t;
  y = calm || Math.abs(scrollY - y) > vh * 6 ? scrollY : mix(y, scrollY, 1 - Math.exp(-dt * 9));
  const s = shotAt(y); page(s);
  if (!street || document.hidden || sheets.some(([a, h]) => scrollY >= a + 8 && scrollY + vh <= a + h - 8)) return;
  const ease = 1 - Math.exp(-dt * 4); loudNow = mix(loudNow, state.loud, ease * 1.4);
  sway[0] = mix(sway[0], pointer && !pointer.touch ? pointer.x : 0, ease); sway[1] = mix(sway[1], pointer && !pointer.touch ? pointer.y : 0, ease);
  s.build = clamp((y - build[0]) / build[1]); s.loud = loudNow; s.pointer = pointer; s.sway = calm ? [0, 0] : sway;
  intro = Math.min(1, intro + dt / 3.4); const rise = (1 - intro) ** 3; // opening: the camera settles as the tram pulls in
  s.eye[1] += rise * 3.5; s.eye[2] += rise * 7; s.tram -= rise * 34;
  // pointing at a door on the last screen turns the camera to that house
  const f = state.focus; focus[2] = mix(focus[2], f === null ? 0 : 1, ease); if (f !== null) { focus[0] = mix(focus[0], DOORS[f][0], ease * 1.3); focus[1] = mix(focus[1], DOORS[f][1], ease * 1.3); }
  if (focus[2] > .002 && s.hour > 21) { const k = focus[2] * .55; s.aim = [mix(s.aim[0], focus[0], k), mix(s.aim[1], focus[1], k), 0]; s.eye = [mix(s.eye[0], focus[0], k), mix(s.eye[1], focus[1] + 1, k), s.eye[2] * (1 - .5 * k)]; }
  const hand = street.render(s, dt); document.body.style.cursor = hand ? 'pointer' : '';
  if (frames++ === 1) $('#scene').classList.add('on');
  if (frames > 20 && dt < .1) { slow = mix(slow, dt, .06); if (slow > .024 && street.quality > .55) { street.quality = street.quality * .85; slow = .012; } } // keep it fluid on weaker graphics
}

$$('[data-ink]').forEach(e => ink(e));
write(); measure(); y = scrollY;
let again; new ResizeObserver(() => { clearTimeout(again); again = setTimeout(() => { measure(); street?.resize(vw, tallScene); }, 60); }).observe(document.body);
addEventListener('resize', () => { measure(); street?.resize(vw, tallScene); });
requestAnimationFrame(frame);

(async () => {
  try {
    const [{ createStreet }] = await Promise.all([import('./street.js'), Promise.race([Promise.all(['800 40px Sansita', '600 40px Caveat'].map(f => document.fonts.load(f, 'abcČđš 0123'))), new Promise(r => setTimeout(r, 2500))])]);
    const s = createStreet($('#scene'), { still: calm, small: Math.min(vw, vh) < 620 }); s.resize(vw, tallScene); street = s; s.language(lang); sign();
  } catch (e) { console.error('The street could not be drawn', e); document.body.classList.add('flat'); }
})();
