/* 2,000 sheets of paper. Same hand-written WebGL2 engine as ../blocks.js, but every sheet
   has its own width, height, thickness and rotation, so it can be a page, a letter or a tile.
   Each <section data-f="..."> picks a formation from `build` below. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const N = 2000, M = N + 1, root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
const hex = h => [1, 3, 5].map(i => lin(parseInt(h.slice(i, i + 2), 16) / 255));
const srgb = c => 'rgb(' + c.map(v => Math.round(255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055))).join(' ') + ')';
const rnd = (seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; })(3491);
const R = Float32Array.from({ length: M * 4 }, rnd);
const WORLD = { hero: ['#2f3cff', '#ffffff'], serp: ['#dfe5ff', '#0d1445'], answer: ['#2b1250', '#f3e9ff'], store: ['#ffb35c', '#2e1200'], triple: ['#0b6b48', '#eafff3'], page: ['#ff8fa8', '#36040f'], glass: ['#2f3cff', '#ffffff'] };
const PAPER = hex('#fbf8f0'), YEL = hex('#ffe14d'), LIME = hex('#c8f560');

/* ---------- formations: place, size, rotation, colour and print for every sheet ---------- */
const stacked = matchMedia('(max-width: 759px) and (max-aspect-ratio: 1/1), (max-aspect-ratio: 17/20)'); // same query as site.css
let narrow = stacked.matches, asp = innerWidth / innerHeight;
const F = {};
const make = o => Object.assign({ p: new Float32Array(M * 3), s: new Float32Array(M * 3), q: new Float32Array(M * 4).map((_, i) => i % 4 === 3 ? 1 : 0), c: new Float32Array(M * 3), k: new Float32Array(M), d: new Float32Array(M),
  yaw: 0, pitch: 0, at: [0, 0, 0], floor: 0, R: 40, tint: .5 }, o);
const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const turn = (x, y, z, a) => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; }, FLAT = turn(1, 0, 0, -Math.PI / 2), NONE = [0, 0, 0, 1];
const flat = a => qm(turn(0, 1, 0, a), FLAT); // lying on the floor, turned by a
const put = (f, i, p, s, c, q = NONE, k = 0) => { f.p.set(p, i * 3); f.s.set(s, i * 3); f.c.set(c, i * 3); f.q.set(q, i * 4); f.k[i] = k; };
const r4 = (i, k) => R[i * 4 + k] - .5;
// spread n sheets evenly over a shape
const spread = (n, inside, w, h) => { let g = 1.6, pts; do { g *= .985; pts = []; for (let y = -h; y <= h; y += g) for (let x = -w; x <= w; x += g) if (inside(x, y)) pts.push([x, y]); } while (pts.length < n); const e = pts.length / n; return Array.from({ length: n }, (_, i) => pts[Math.floor(i * e)]); };
const shingle = (f, pts, w, h, tone) => pts.forEach(([x, y], i) => { put(f, i, [x + r4(i, 0) * .5, y + r4(i, 1) * .5, R[i * 4 + 2] * 1.5 + .2], [w, h, .1], tone(i, x, y), qm(turn(0, 0, 1, r4(i, 3) * .7), turn(.8, .6, 0, r4(i, 1) * .3)), 1); });
// a line of small sheets that reads as text: returns the next free index
const words = (f, i, n, x0, y, pitch, w, h, c, z = .4, seed = 0) => { let x = x0, left = 3; for (let k = 0; k < n; k++) { if (!left--) { x += pitch * .9; left = 2 + Math.floor(R[(k * 7 + seed * 31) % R.length] * 7); } put(f, i++, [x, y, z], [w, h, .3], c); x += pitch; } return i; };

const GROUPS = [[], ['Sleeve', 'Bypass', 'Lap band', 'Switch'], ['Hair loss', 'Energy', 'Digestion', 'Hydration', 'Bone', 'Protein', 'Nausea', 'Sleep'], ['Multivitamins', 'Calcium', 'Iron', 'B12', 'Vitamin D', 'Shakes', 'Snack bars']];
const TABS = ['#ffffff', '#2f3cff', '#c8f560', '#ff5d7d', '#fff3d6', '#0b8f6a', '#ffe14d', '#8c5bff'].map(hex);
const build = {
  hero() { // "#1"
    const bar = (x, y) => Math.abs(y) < 22 && [-7.6, 7.6].some(o => Math.abs(x + 21 - o - y * .16) < 3.5) || Math.abs(x + 21) < 20.5 && [-8, 8].some(o => Math.abs(y - o) < 3.3);
    const one = (x, y) => x > 18 && x < 28 && Math.abs(y) < 22 || x > 8 && x < 38 && y > -22 && y < -14.5 || x <= 18.5 && x > 7 && y < 22 - (18 - x) * .75 && y > 12 - (18 - x) * .55;
    const f = make({ W: narrow ? 84 : 88, H: 49, fw: narrow ? .97 : .93, fh: .6, sx: 0, sy: .2, at: [-1, 0, 0], R: 50, tint: .42 });
    shingle(f, spread(N, (x, y) => bar(x, y) || one(x, y), 44, 23), 2.1, 2.75, i => PAPER.map(v => v * (.9 + R[i * 4 + 2] * .1)));
    for (let i = 0; i < N; i++) f.d[i] = (f.p[i * 3] + 44) / 88 * .7 + R[i * 4] * .25;
    f.live = (i, t) => { const x = f.p[i * 3], y = f.p[i * 3 + 1]; return Math.max(0, Math.sin(x * .085 + y * .06 - t * .9)) ** 3 * 3; };
    return f;
  },
  serp() { // a results page; one result climbs
    const f = make({ W: 66, H: 60, fw: narrow ? .86 : .5, fh: narrow ? .46 : .86, sx: narrow ? 0 : .43, sy: 0, yaw: -.34, pitch: .1, R: 46, tint: .62 }); f.row = new Int8Array(M).fill(-1); f.y0 = new Float32Array(M);
    const blue = hex('#1f35e0'), grey = hex('#8f98c2'), green = hex('#2c7a55'), navy = hex('#0d1445');
    let i = 0; put(f, i++, [0, 26.5, 0], [62, 5.4, .6], hex('#ffffff')); put(f, i++, [0, 0, 1], [64.5, 6.7, .7], YEL); f.row[1] = 7; // search box, then the winner's card
    i = words(f, i, 32, -28, 26.5, 1.18, .95, 1.7, navy, .8);
    for (let k = 0; k < 46; k++) { const a = k * 2.39996, r = Math.sqrt(k) * .3; put(f, i++, [27.6 + Math.cos(a) * r, 26.5 + Math.sin(a) * r, .8], [.55, .55, .4], blue); }
    for (let j = 0; j < 8; j++) { const a = i; i = words(f, i, 24, -29.5, 2.1, .62, .46, .8, green, .4, j); i = words(f, i, 40, -29.5, .55, .98, .84, 1.35, blue, .5, j + 9); i = words(f, i, 88, -29.5, -.95, .54, .42, .72, grey, .4, j + 20); i = words(f, i, 88, -29.5, -2.1, .54, .42, .72, grey, .4, j + 40); for (let k = a; k < i; k++) { f.row[k] = j; f.y0[k] = f.p[k * 3 + 1]; } }
    f.rank = slot => { for (let k = 0; k < N; k++) { const j = f.row[k]; if (j < 0) continue; const at = j === 7 ? slot : j + (j >= slot ? 1 : 0); f.p[k * 3 + 1] = 19.6 - at * 6.75 + f.y0[k]; f.p[k * 3 + 2] = k === 1 ? 2.2 : j === 7 ? 3 : .4; f.d[k] = j === 7 ? 0 : .06; } };
    f.rank(7); for (let k = 0; k < N; k++) f.d[k] = Math.max(0, 26 - f.p[k * 3 + 1]) / 52 * .7 + R[k * 4] * .1; return f;
  },
  answer() { // an AI answer, typed out, with its sources
    const f = make({ W: 64, H: 60, fw: narrow ? .84 : .5, fh: narrow ? .46 : .84, sx: narrow ? 0 : .43, sy: 0, yaw: -.4, pitch: .16, R: 46, tint: .5 });
    const soft = hex('#cbb6ee'), dim = hex('#6f51a8'); let i = 0; put(f, i++, [0, 0, -.6], [62, 57, .8], hex('#43207a'));
    put(f, i++, [-20.4, -22, .6], [18, 9, .8], YEL, NONE, .8); put(f, i++, [0, -22, .3], [18, 9, .6], dim); put(f, i++, [20.4, -22, .3], [18, 9, .6], dim);
    put(f, i++, [-.6, 16.9, .15], [57, 7.2, .4], hex('#5b2fa3'));
    const lines = 22, per = Math.ceil((N - i) / lines); let y = 23.6;
    for (let l = 0; l < lines; l++) { const n = Math.min(per, N - i), hot = l >= 2 && l < 6; i = words(f, i, n, -27.6, y, .5, .39, 1.02, hot ? YEL : l < 1 ? hex('#ffffff') : soft, hot ? 1.1 : .4, l); y -= l === 0 || l === 6 || l === 14 ? 2.7 : 1.72; }
    for (let k = 0; k < N; k++) f.d[k] = clamp((26 - f.p[k * 3 + 1]) / 56) * 1.1 + (f.p[k * 3] + 30) * .003; // reading order
    f.live = (k, t) => k === 1 ? 2.4 + Math.sin(t * 2) * .8 : 0; return f;
  },
  store() { // 290 URLs in a heap, then in piles; the other sheets are the floor
    const f = make({ W: 70, H: narrow ? 40 : 46, fw: narrow ? .94 : .54, fh: narrow ? .46 : .74, sx: narrow ? 0 : .42, sy: -.04, yaw: -.42, pitch: .52, at: [0, 6, 0], floor: 1, R: 52, tint: .5 }), U = 290, wood = hex('#ffd9a0');
    for (let i = U; i < N; i++) { const k = i - U; put(f, i, [(k % 57 - 28) * 1.17, .15, (Math.floor(k / 57) - 14.5) * 1.17], [1.08, 1.08, .3], wood, FLAT); f.d[i] = R[i * 4] * .5; }
    f.sort = mode => { const g = GROUPS[mode], n = g.length, count = new Array(n).fill(0); f.labels = [];
      const spot = j => { const back = n > 4 && j < 4, cols = n > 4 ? (back ? 4 : n - 4) : n, c = n > 4 && !back ? j - 4 : j; return [(c - (cols - 1) / 2) * 15.5, n > 4 ? (back ? -9 : 8) : 0]; };
      for (let i = 0; i < U; i++) { if (!mode) { const a = R[i * 4] * 6.283, r = Math.sqrt(R[i * 4 + 1]) * 19, h = (1 - r / 20) * 13 * R[i * 4 + 2]; put(f, i, [Math.cos(a) * r, 1 + h, Math.sin(a) * r * .7], [4.6, 6, .16], PAPER, qm(turn(0, 1, 0, a * 3), qm(turn(1, 0, 0, r4(i, 3) * 1.1), FLAT)), 1); }
        else { const j = Math.floor(((i * 7919) % U) / U * n), [x, z] = spot(j), h = count[j]++; put(f, i, [x + r4(i, 0) * .7, .45 + h * .3, z + r4(i, 1) * .7], [6.6, 8.6, .24], TABS[j], flat(r4(i, 3) * .22), 1); }
        f.d[i] = R[i * 4] * .35; }
      g.forEach((t, j) => { const [x, z] = spot(j); f.labels.push([t, [x, count[j] * .3 + 2.4, z]]); }); };
    f.sort(0); return f;
  },
  triple() { // 500 sheets, then 1,500
    const f = make({ W: 62, H: 66, fw: narrow ? .8 : .48, fh: narrow ? .46 : .82, sx: narrow ? 0 : .42, sy: -.02, yaw: -.5, pitch: .26, at: [0, 23, 0], floor: 1, R: 60, tint: .5 });
    for (let i = 0; i < N; i++) { const late = i >= 500, k = late ? i - 500 : i, c = k % 9, h = Math.floor(k / 9); put(f, i, [(late ? 14 : -15) + (c % 3 - 1) * 5.6 + r4(i, 0) * .5, .2 + h * .3, (Math.floor(c / 3) - 1) * 7.2 + r4(i, 1) * .5], [5, 6.6, .24], late ? LIME.map(v => v * (.86 + R[i * 4] * .14)) : PAPER.map(v => v * (.86 + R[i * 4] * .14)), flat(r4(i, 2) * .16), 1); f.d[i] = h / 167 * 1.1 + (late ? .25 : 0); }
    f.labels = [['Before', [-15, 19.5, 0]], ['Two months later', [14, 53, 0]]]; return f;
  },
  page() { // a web page with four mistakes in it
    const f = make({ W: 60, H: 70, at: [0, -3, 0], fw: narrow ? .86 : .5, fh: narrow ? .46 : .88, sx: narrow ? 0 : .43, sy: 0, yaw: -.36, pitch: .12, R: 46, tint: .6 }); f.tag = new Int8Array(M).fill(-1); const home = [], tint = [];
    const ink = hex('#2c2a35'), grey = hex('#a5a2b0'), blue = hex('#2f3cff'), red = hex('#e0223c'); let i = 0; put(f, i++, [0, -3, -.5], [46, 67, .7], hex('#ffffff'));
    i = words(f, i, 40, -21, 27, .62, .46, .8, grey); const h1 = (y, tag) => { const a = i; for (const [n, dy] of [[24, 0], [17, -3.1]]) i = words(f, i, n, -20.5, y + dy, 1.36, 1.2, 2.3, ink, .6, n); if (tag >= 0) f.tag.fill(tag, a, i); };
    h1(22.5, -1); h1(15.4, 0);
    for (let y = 0; y < 15; y++) for (let x = 0; x < 40; x++) { f.tag[i] = 1; const hill = y > 9 - Math.sin(x * .19) * 3 - Math.sin(x * .07) * 3, sun = Math.hypot(x - 30, y - 4) < 2.8; tint[i] = hex(sun ? '#ffe14d' : hill ? '#0b8f6a' : '#8fd0ff'); put(f, i++, [(x - 19.5) * 1.06, 8.6 - y * 1.06, .3], [1, 1, .4], tint[i - 1]); }
    let y = -9.8, l = 0; while (i < N) { const n = Math.min(l % 5 === 4 ? 46 : 84, N - i), a = i, out = l >= 11 && l < 14; i = words(f, i, n, -21, y, out ? .6 : .43, .36, .9, ink, .4, l + 3); if (out) f.tag.fill(3, a, i); if (l === 3) f.tag.fill(2, a + 14, a + 44); y -= l % 5 === 4 ? 1.9 : 1.32; l++; }
    for (let k = 0; k < N; k++) { home[k] = [f.p[k * 3], f.p[k * 3 + 1]]; tint[k] ||= [f.c[k * 3], f.c[k * 3 + 1], f.c[k * 3 + 2]]; f.d[k] = (28 - f.p[k * 3 + 1]) / 56 * .6 + R[k * 4] * .1; }
    const size = f.s.slice();
    f.state = (found, fixed) => { for (let k = 0; k < N; k++) { const g = f.tag[k]; if (g < 0) continue; const bad = !(fixed >> g & 1), hot = bad && found >> g & 1; let c = tint[k], [x, yy] = home[k], s = 1;
        if (g === 0 && !bad) { s = 0; } if (g === 1 && bad) c = hex('#cfccd6'); if (g === 2) c = bad ? grey : blue; if (g === 3) x = bad ? home[k][0] : -21 + (home[k][0] + 21) * .72;
        f.c.set(hot ? red : c, k * 3); f.p[k * 3] = x; f.p[k * 3 + 2] = hot ? 3 : .4; for (let a = 0; a < 3; a++) f.s[k * 3 + a] = size[k * 3 + a] * s * (g === 3 && !bad && a === 0 ? .74 : 1); f.d[k] = R[k * 4] * .2; } };
    f.state(0, 0); for (let k = 0; k < N; k++) f.d[k] = (28 - home[k][1]) / 56 * .6 + R[k * 4] * .1; return f;
  },
  glass() { // a magnifying glass over one last sheet
    const f = make({ W: 56, H: 56, fw: narrow ? .86 : .5, fh: narrow ? .5 : .8, sx: narrow ? 0 : .42, sy: 0, yaw: -.32, pitch: .14, R: 44, tint: .42 });
    const ring = (x, y) => { const r = Math.hypot(x + 6, y - 6); return r > 13.5 && r < 20; }, u = (x, y) => [(x + 6) * .7071 - (y - 6) * .7071, (x + 6) * .7071 + (y - 6) * .7071], stick = (x, y) => { const [a, b] = u(x, y); return a > 19 && a < 44 && Math.abs(b) < 3.6; };
    shingle(f, spread(N, (x, y) => ring(x, y) || stick(x, y), 28, 28), 2, 2.6, (i, x, y) => (stick(x, y) && !ring(x, y) ? LIME : PAPER).map(v => v * (.9 + R[i * 4 + 2] * .1)));
    for (let i = 0; i < N; i++) f.d[i] = R[i * 4] * .3 + (28 - f.p[i * 3 + 1]) / 56 * .5;
    put(f, N, [-6, 6, 2], [9, 12, .3], YEL, NONE, 1);
    f.live = (i, t) => i === N ? Math.sin(t * 1.6) * 1.4 : Math.max(0, Math.sin(Math.atan2(f.p[i * 3 + 1] - 6, f.p[i * 3] + 6) - t * 1.2)) ** 10 * 1.6; return f;
  }
};
const get = k => { if (!F[k]) { F[k] = Object.assign(build[k](), { key: k }); if (k === 'page' && found) F[k].state(found, fixed); } return F[k]; };

/* ---------- page state ---------- */
const secs = $$('[data-f]'), opaque = $$('[data-cover]');
let cur = null, curKey = '';

/* ---------- WebGL ---------- */
const cv = $('#stage'), gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
if (!gl) { root.classList.add('nogl'); }
const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const sh = gl.createShader(t); gl.shaderSource(sh, '#version 300 es\nprecision highp float;precision highp sampler2DShadow;\n' + s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh)); gl.attachShader(p, sh); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p, u }; };
const INST = `layout(location=0)in vec3 C;layout(location=1)in vec3 Nn;layout(location=2)in vec4 iP;layout(location=3)in vec4 iQ;layout(location=4)in vec3 iS;layout(location=5)in vec3 iC;
vec3 rq(vec3 v){return v+2.*cross(iQ.xyz,cross(iQ.xyz,v)+iQ.w*v);}
vec3 at(){float r=min(.14,min(iS.x,min(iS.y,iS.z))*.5);return C*(iS*.5-r)+Nn*r;}`;
const SH = `uniform sampler2DShadow S;uniform float px;float lit(vec3 q,float b){q=q*.5+.5;if(any(lessThan(q,vec3(0)))||any(greaterThan(q,vec3(1))))return 1.;float s=0.;for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++)s+=texture(S,vec3(q.xy+vec2(x,y)*px*1.3,q.z-b));vec2 e=smoothstep(vec2(.5),vec2(.4),abs(q.xy-.5));return mix(1.,s/25.,e.x*e.y);}
vec3 enc(vec3 c){c=clamp(c,0.,1.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}`;
let pBlock, pShade, pGround, vao, vaoS, buf, idxN, idxS, sm, fbo, SMAP;
const inst = new Float32Array(M * 16);
function box(n, soft) { // each vertex is a corner sign plus a normal, so the corners stay round at any size
  const v = [], ix = []; for (let a = 0; a < 3; a++) for (const s of [1, -1]) { const o = v.length / 6; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const side = k => k < n / 2 ? -1 : 1, amt = k => soft ? Math.abs(k - (n - 1) / 2) > n / 2 - 1 ? 1 : 0 : 0, c = [0, 0, 0], d = [0, 0, 0], w = j * 1;
        c[a] = s; c[(a + 1) % 3] = side(i); c[(a + 2) % 3] = side(w) * s; d[a] = s; d[(a + 1) % 3] = side(i) * amt(i); d[(a + 2) % 3] = side(w) * amt(w) * s; const l = soft ? Math.hypot(...d) : 1; v.push(...c, ...(soft ? d.map(k => k / l) : c)); }
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < n - 1; j++) { const k = o + i * n + j; ix.push(k, k + n, k + 1, k + 1, k + n, k + n + 1); } } return [new Float32Array(v), new Uint16Array(ix)]; }
function initGL() {
  pBlock = prog(INST + `uniform mat4 V,L;out vec3 n,w,c,o;out vec4 l;out vec3 pr;
void main(){vec3 a=at();n=rq(Nn);w=iP.xyz+rq(a);o=rq(C*.5);c=iC;pr=vec3(a.xy/max(iS.xy,vec2(.001)),Nn.z>.9?iP.w:0.);l=L*vec4(w+n*.12,1);gl_Position=V*vec4(w,1);}`, SH + `
in vec3 n,w,c,o,pr;in vec4 l;uniform vec3 eye,sun,bg,up;out vec4 f;
void main(){vec3 N=normalize(n),E=normalize(eye-w),r=reflect(-E,N);float d=max(dot(N,sun),0.),s=d>0.?lit(l.xyz,.0012):0.;
float row=(pr.y+.5)*10.,fw=fwidth(row),line=smoothstep(.3,.38,fract(row))*smoothstep(.82,.74,fract(row)),id=floor(row);
float wide=id>7.5?.1:id<1.5?-.05:.36-.1*fract(sin(id*12.9)*43.7);line*=step(-.36,pr.x)*step(pr.x,wide)*step(1.,id)*step(id,8.);line=mix(line,.3*step(abs(pr.x),.36),smoothstep(.35,1.1,fw));
vec3 k0=mix(c,c*.32,line*pr.z*.8);
float ao=mix(.55,1.,smoothstep(-.55,.5,dot(o,up)+max(dot(N,up),0.)*.5));float sky=dot(N,vec3(0,.8,.6))*.5+.5;
vec3 amb=mix(bg*.55+k0*.12,vec3(.92,.96,1.),sky*.72)*ao;vec3 k=k0*(amb*.74+vec3(1.,.965,.9)*d*s*.82);
float fr=pow(1.-max(dot(N,E),0.),4.);k+=smoothstep(.62,.9,dot(r,normalize(vec3(-.35,.75,.55))))*.04*mix(.35,1.,s)+fr*bg*.12*ao;
k=mix(k,1.-(1.-.8)*exp(-(k-.8)/.2),step(.8,k));f=vec4(enc(k),1);}`);
  pShade = prog(INST + `uniform mat4 L;void main(){gl_Position=L*vec4(iP.xyz+rq(at()),1);}`, `void main(){}`);
  pGround = prog(`uniform mat4 V,L;uniform float fl;out vec4 l;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec3 w=fl>.5?vec3(q.x,0,-q.y)*400.:vec3(q*400.,-.5);l=L*vec4(w,1);gl_Position=V*vec4(w,1);}`,
    SH + `in vec4 l;uniform vec3 bg;uniform float k,tint;out vec4 f;void main(){float s=mix(1.,lit(l.xyz,.0008),k);f=vec4(enc(bg*mix(mix(vec3(tint),bg,.25)*.9,vec3(1),s)),1);}`);
  buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW);
  const mesh = ([v, ix]) => { const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); for (const k of [0, 1]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 3, gl.FLOAT, false, 24, k * 12); }
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (const k of [2, 3, 4, 5]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, k < 4 ? 4 : 3, gl.FLOAT, false, 64, (k - 2) * 16); gl.vertexAttribDivisor(k, 1); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); return [a, ix.length]; };
  [vao, idxN] = mesh(box(4, true)); [vaoS, idxS] = mesh(box(2, false)); gl.bindVertexArray(null);
  SMAP = narrow ? 1536 : 2048; sm = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, sm); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SMAP, SMAP);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, sm, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
}

/* ---------- maths ---------- */
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const norm = v => { const l = Math.hypot(...v); return v.map(k => k / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const view = (e, z, x, y) => new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]);
const FOV = Math.tan(28 * Math.PI / 360), SUN = norm([-.42, .78, .72]);
const cam = { yaw: 0, pitch: 0, dist: 120, x: 0, y: 0, z: 0, sx: 0, sy: 0, R: 50, fl: 0, tint: .5, px: 0, py: 0 }; let camSet = false, VP, eye, basis, bg = hex('#2f3cff');

/* ---------- sheets ---------- */
const V3 = () => new Float32Array(M * 3), pos = V3(), vel = V3(), col = V3(), siz = V3(), axis = V3(), tgt = V3(), tc = V3(), ts = V3(), rot = new Float32Array(M * 4), tr = new Float32Array(M * 4), wait = new Float32Array(M).fill(-1), print = new Float32Array(M), tk = new Float32Array(M), arrived = new Uint8Array(M);
for (let i = 0; i < M; i++) { axis.set(norm([r4(i, 0), r4(i, 1), r4(i, 2)]), i * 3); const a = R[i * 4] * 6.283, r = 60 + R[i * 4 + 1] * 60; pos.set([Math.cos(a) * r, Math.sin(a) * r, 20 + R[i * 4 + 2] * 50], i * 3); rot[i * 4 + 3] = tr[i * 4 + 3] = 1; }
function adopt(f, soft) { // hand every sheet its next place; it leaves after its own delay
  for (let i = 0; i < M; i++) { wait[i] = still ? 0 : soft ? f.d[i] * .7 : f.d[i]; if (!soft && !still) { vel[i * 3] += r4(i, 0) * 16; vel[i * 3 + 1] += r4(i, 1) * 16; vel[i * 3 + 2] += R[i * 4 + 2] * 26; } } }
const mouse = { x: 0, y: 0, on: false, w: null, pw: null }, waves = [];
function hitPlane(nx, ny, h = 0) { if (!basis) return null; const [x, y, z] = basis, a = (nx - cam.sx) * FOV * asp, b = (ny - cam.sy) * FOV, d = [0, 1, 2].map(k => x[k] * a + y[k] * b - z[k]), k = cur.floor ? 1 : 2, t = (h - eye[k]) / d[k]; return t > 0 && t < 600 ? [0, 1, 2].map(j => eye[j] + d[j] * t) : null; }

function step(dt, t, last) {
  const f = cur, up = f.floor ? 1 : 2, A = f.floor ? 2 : 1, m = mouse.on && !still ? mouse.w : null, rad = 9;
  for (const w of waves) w.t += dt; while (waves.length && waves[0].t > 2.2) waves.shift();
  const damp = Math.exp(-dt * 9), snap = still ? 1 : 1 - Math.exp(-dt * 7);
  for (let i = 0; i < M; i++) { const a = i * 3, b = i * 4;
    if (wait[i] >= 0) { wait[i] -= dt; if (wait[i] < 0 || still) { tgt.set(f.p.subarray(a, a + 3), a); tc.set(f.c.subarray(a, a + 3), a); ts.set(f.s.subarray(a, a + 3), a); tr.set(f.q.subarray(b, b + 4), b); tk[i] = f.k[i]; arrived[i] = 1; wait[i] = -1; } }
    if (!arrived[i]) continue;
    let x = tgt[a], y = tgt[a + 1], z = tgt[a + 2], ang = 0; const mine = wait[i] < 0; let lift = mine && f.live ? f.live(i, still ? 1.2 : t) : 0;
    if (mine && m && !(f.key === 'store' && i >= 290)) { const dx = pos[a] - m[0], dy = pos[a + A] - m[A], d2 = dx * dx + dy * dy; if (d2 < rad * rad * 4) { const g = Math.exp(-d2 / (rad * rad) * 2.4) * (f.floor ? .5 : 1), d = Math.sqrt(d2) + .4; lift += g * 6.5; x += dx / d * g * 2.6; if (f.floor) z += dy / d * g * 2.6; else y += dy / d * g * 2.6; ang = g * 1.1; } }
    for (const w of waves) { const dx = pos[a] - w.p[0], dy = pos[a + A] - w.p[A], d = Math.hypot(dx, dy) + .01, q = d - w.t * 58, g = Math.exp(-q * q / 26) * Math.exp(-w.t * 1.5); if (g > .02) { vel[a + up] += g * 460 * dt; vel[a] += dx / d * g * 140 * dt; vel[a + A] += dy / d * g * 140 * dt; } }
    if (loose || speed) { const q = loose * loose; x += r4(i, 0) * q * 46; y += r4(i, 1) * q * 34 + (f.floor ? Math.abs(speed) : speed) * (.25 + R[b + 2]) * 3.2; z += (f.floor ? r4((i + 1) % M, 3) * 30 : 8 + R[b + 3] * 34) * q; ang += q * 1.6; }
    if (f.floor) y += lift; else z += lift;
    const K = 58 + R[b + 3] * 40;
    if (still) { pos[a] = x; pos[a + 1] = y; pos[a + 2] = z; }
    else { vel[a] = (vel[a] + (x - pos[a]) * K * dt) * damp; vel[a + 1] = (vel[a + 1] + (y - pos[a + 1]) * K * dt) * damp; vel[a + 2] = (vel[a + 2] + (z - pos[a + 2]) * K * dt) * damp; pos[a] += vel[a] * dt; pos[a + 1] += vel[a + 1] * dt; pos[a + 2] += vel[a + 2] * dt; if (f.floor && pos[a + 1] < 0) pos[a + 1] = 0; }
    for (let k = 0; k < 3; k++) { col[a + k] += (tc[a + k] - col[a + k]) * snap; siz[a + k] += (ts[a + k] - siz[a + k]) * snap; }
    print[i] += (tk[i] - print[i]) * snap; const s = rot[b] * tr[b] + rot[b + 1] * tr[b + 1] + rot[b + 2] * tr[b + 2] + rot[b + 3] * tr[b + 3] < 0 ? -1 : 1; let l = 0; for (let k = 0; k < 4; k++) { rot[b + k] += (tr[b + k] * s - rot[b + k]) * snap; l += rot[b + k] ** 2; } l = 1 / Math.sqrt(l); for (let k = 0; k < 4; k++) rot[b + k] *= l;
    if (!last) continue;
    const far = Math.hypot(pos[a] - x, pos[a + 1] - y, pos[a + 2] - z), o = i * 16; ang += still ? 0 : Math.min(far > .25 ? (far - .25) * .2 : 0, 7);
    const h = Math.sin(ang / 2), ax = axis[a] * h, ay = axis[a + 1] * h, az = axis[a + 2] * h, aw = Math.cos(ang / 2), qx = rot[b], qy = rot[b + 1], qz = rot[b + 2], qw = rot[b + 3];
    inst[o] = pos[a]; inst[o + 1] = pos[a + 1]; inst[o + 2] = pos[a + 2]; inst[o + 3] = print[i];
    inst[o + 4] = aw * qx + ax * qw + ay * qz - az * qy; inst[o + 5] = aw * qy - ax * qz + ay * qw + az * qx; inst[o + 6] = aw * qz + ax * qy - ay * qx + az * qw; inst[o + 7] = aw * qw - ax * qx - ay * qy - az * qz;
    inst[o + 8] = siz[a]; inst[o + 9] = siz[a + 1]; inst[o + 10] = siz[a + 2]; inst[o + 12] = col[a]; inst[o + 13] = col[a + 1]; inst[o + 14] = col[a + 2];
  }
}
// stacked scenes, and the hero everywhere: the blocks get whatever height the text leaves free
let room = null;
function fit(sec) { room = null; const hero = curKey === 'hero'; if (!narrow && !hero) return; const H = cv.clientHeight, b = $('.pin', sec).firstElementChild.offsetTop, top = hero ? 56 : { store: 30, triple: 34 }[curKey] || 8, h = Math.max(70, b - top - (hero && !narrow ? 34 : 14)); room = { fh: h / H * .92, sy: 1 - 2 * (top + h / 2) / H }; }
function moveCam(dt, t) {
  const f = cur, k = camSet && !still ? 1 - Math.exp(-dt * 3.2) : 1, go = { yaw: f.yaw + (f.dyaw || 0), pitch: f.pitch, x: f.at[0] + (f.dx || 0), y: f.at[1], z: f.at[2], sx: f.sx, sy: room ? room.sy : f.sy, R: f.R, tint: f.tint, dist: Math.max(f.H / (2 * FOV * (room ? room.fh : f.fh)), f.W / (2 * FOV * asp * f.fw)) };
  for (const n in go) cam[n] += (go[n] - cam[n]) * k; camSet = true;
  const j = still ? 0 : 1 - Math.exp(-dt * 4); cam.px += ((mouse.on ? mouse.x : 0) - cam.px) * j; cam.py += ((mouse.on ? mouse.y : 0) - cam.py) * j;
  const target = hex(worldNow()[0]); for (let i = 0; i < 3; i++) bg[i] += (target[i] - bg[i]) * (still ? 1 : 1 - Math.exp(-dt * 5));
  const yaw = cam.yaw + cam.px * .13 + (still ? 0 : Math.sin(t * .3) * .025), pitch = clamp(cam.pitch - cam.py * .09, f.floor ? .08 : -1, 1.3);
  const z = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)], x = norm(cross([0, 1, 0], z)), y = cross(z, x);
  eye = [cam.x + z[0] * cam.dist, cam.y + z[1] * cam.dist, cam.z + z[2] * cam.dist]; basis = [x, y, z];
  const n = Math.max(2, cam.dist * .15), fa = cam.dist * 5 + 200, P = new Float32Array([1 / (FOV * asp), 0, 0, 0, 0, 1 / FOV, 0, 0, -cam.sx, -cam.sy, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0]);
  VP = mul(P, view(eye, z, x, y));
}
function draw() {
  const r = cam.R, z = SUN, x = norm(cross([0, 1, 0], z)), y = cross(z, x), e = [cam.x + z[0] * r * 2, cam.y + z[1] * r * 2, cam.z + z[2] * r * 2];
  const L = mul(new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -.5 / r, 0, 0, 0, -1, 1]), view(e, z, x, y));
  gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst);
  gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, SMAP, SMAP); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(pShade.p); gl.uniformMatrix4fv(pShade.u.L, false, L); gl.bindVertexArray(vaoS); gl.drawElementsInstanced(gl.TRIANGLES, idxS, gl.UNSIGNED_SHORT, 0, M);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); const s = srgb(bg).match(/\d+/g).map(v => v / 255); gl.clearColor(s[0], s[1], s[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.bindTexture(gl.TEXTURE_2D, sm);
  cam.fl += ((cur.floor ? 1 : 0) - cam.fl) * (still ? 1 : .08); gl.useProgram(pGround.p); let u = pGround.u; gl.uniformMatrix4fv(u.V, false, VP); gl.uniformMatrix4fv(u.L, false, L); gl.uniform3fv(u.bg, bg); gl.uniform1f(u.px, 1 / SMAP); gl.uniform1f(u.tint, cam.tint); gl.depthMask(false); gl.disable(gl.CULL_FACE);
  const floor = cam.fl > .5; gl.uniform1f(u.fl, floor ? 1 : 0); gl.uniform1f(u.k, Math.abs(cam.fl - .5) * 2); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthMask(true); gl.enable(gl.CULL_FACE);
  gl.useProgram(pBlock.p); u = pBlock.u; gl.uniformMatrix4fv(u.V, false, VP); gl.uniformMatrix4fv(u.L, false, L); gl.uniform3fv(u.eye, eye); gl.uniform3fv(u.sun, SUN); gl.uniform3fv(u.bg, bg); gl.uniform3fv(u.up, floor ? [0, 1, 0] : [0, 0, 1]); gl.uniform1f(u.px, 1 / SMAP); gl.bindVertexArray(vao); gl.drawElementsInstanced(gl.TRIANGLES, idxN, gl.UNSIGNED_SHORT, 0, M); gl.bindVertexArray(null);
}
const project = p => { const w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15]; return [((VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12]) / w * .5 + .5) * innerWidth, (.5 - (VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13]) / w * .5) * cv.clientHeight, w]; };

/* ---------- scroll decides the formation ---------- */
const worldNow = () => WORLD[cur?.key] || WORLD.hero;
const sorts = $$('#sort button'); let slot = 7, mode = 0, manual = false;
function rank(n) { if (n === slot) return; slot = n; const f = get('serp'); f.rank(n); if (cur === f) adopt(f, true); }
function sortBy(n) { if (n === mode) return; mode = n; sorts.forEach((b, i) => b.setAttribute('aria-pressed', i + 1 === n)); const f = get('store'); f.sort(n); if (cur === f) adopt(f, true); }
// Scenes swap at a scroll position. A cover (opaque band) hides the swap: the next scene is
// already in place underneath by the time the cover has filled the screen.
let sec = null, loose = 0, lastY = scrollY, speed = 0;
const next = e => { let n = e.nextElementSibling; while (n && !n.matches('[data-f],[data-cover]')) n = n.nextElementSibling; return n; };
const prevCover = secs.map(e => e.previousElementSibling?.matches('[data-cover]') ? e.previousElementSibling : null), thenCover = secs.map(e => !!next(e)?.matches('[data-cover]')), pins = secs.map(e => $('.pin', e));
pins.forEach(p => [...p.children].forEach((e, i) => e.style.setProperty('--i', i)));
function read() {
  const y = scrollY + 2, vh = innerHeight; let n = 0; secs.forEach((e, i) => { if (y >= (prevCover[i] || e).offsetTop) n = i; });
  const s = secs[n], p = clamp((y - s.offsetTop) / Math.max(1, s.offsetHeight - (thenCover[n] || !next(s) ? vh : 0)));
  // the last stretch before the next scene, the blocks start coming apart as you scroll
  const span = Math.min(vh * .25, s.offsetHeight); loose = still || thenCover[n] || !next(s) ? 0 : clamp((y - 2 - (s.offsetTop + s.offsetHeight - span)) / span);
  if (s !== sec) { const dir = !sec || n > secs.indexOf(sec) ? 1 : -1; root.style.setProperty('--dir', dir); sec = s; pins.forEach((e, i) => { if (i !== n) e.classList.remove('on', 'pre'); }); const e = pins[n]; e.scrollTop = 0; e.classList.add('pre'); e.offsetWidth; e.classList.remove('pre'); e.classList.add('on'); root.classList.toggle('athero', n === 0); }
  pins[n].style.opacity = clamp(1.15 - loose * 2.6); // the text is gone before the blocks reach it
  const k = s.dataset.f;
if (k === 'serp') rank(7 - Math.floor(clamp((p - .06) * 1.6, 0, .999) * 8)); if (k === 'store') { if (!manual) sortBy(clamp(Math.floor(p * 4.6), 0, 3)); } else manual = false;
  if (k !== curKey) { curKey = k; cur = get(k); adopt(cur); root.style.setProperty('--ink', worldNow()[1]); root.style.setProperty('--world', worldNow()[0]); $('meta[name=theme-color]').content = worldNow()[0]; fit(s); }
  cur.dyaw = (p - .5) * (narrow ? .1 : .25);
}

/* ---------- labels ---------- */
const tags = Array.from({ length: 8 }, () => { const e = document.createElement('span'); e.className = 'g'; $('#labels').append(e); return e; });
function labels() { const L = !covered && !lost && cur?.labels || []; tags.forEach((e, i) => { const l = L[i], on = !!l && loose < .3; e.classList.toggle('on', on); if (!l) return; if (e.textContent !== l[0]) e.textContent = l[0]; const q = project(l[1]), w = e.offsetWidth / 2 + 6; e.style.transform = `translate(${clamp(q[0], w, innerWidth - w).toFixed(1)}px,${Math.max(q[1], 30).toFixed(1)}px) translate(-50%,-100%)`; }); }

/* ---------- loop ---------- */
let covered = false, lost = false, last = 0, time = 0, scale = 1, slow = 0, ready = false;
function size() { const n = stacked.matches, was = narrow; narrow = n; const h = cv.clientHeight || innerHeight; asp = innerWidth / h; const d = Math.min(devicePixelRatio || 1, narrow ? 2 : 1.75) * scale; const w = Math.round(innerWidth * d), q = Math.round(h * d); if (cv.width !== w) cv.width = w; if (cv.height !== q) cv.height = q;
  // only a new layout rebuilds the scene: a phone's toolbar sliding away also fires resize
  if (was !== n) { for (const k in F) delete F[k]; slot = mode = -1; manual = false; camSet = false; curKey = ''; } else if (sec) fit(sec); }
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; if (document.hidden) return; read();
  covered = opaque.some(e => { const r = e.getBoundingClientRect(); return r.top <= 0 && r.bottom >= innerHeight; });
  if (covered || lost) { lastY = scrollY; labels(); return; }
  const dt = clamp(raw, .001, .05); time += dt; if (!still) { const v = clamp((scrollY - lastY) / Math.max(raw, .004) / 1400, -2, 2); speed += (v - speed) * (1 - Math.exp(-dt * 14)); if (Math.abs(speed) < .004) speed = 0; } lastY = scrollY; 
  if (ready && raw < .2) { slow = slow * .96 + raw * .04; if (slow > .024 && scale > .55) { scale -= .15; slow = .016; size(); } }
  const n = Math.ceil(dt / .009); mouse.w = mouse.on ? hitPlane(mouse.x, mouse.y) : null; for (let i = 0; i < n; i++) step(dt / n, time, i === n - 1);
  moveCam(dt, time); draw(); labels();
}

/* ---------- input ---------- */
const at = e => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = 1 - e.clientY / (cv.clientHeight || innerHeight) * 2; };
addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; mouse.on = true; at(e); }, { passive: true });
document.addEventListener('pointerleave', () => mouse.on = false);
addEventListener('click', e => { if (!gl || still || e.target.closest('a,button,[data-cover]')) return; at(e); const p = hitPlane(mouse.x, mouse.y); if (e.pointerType === 'touch') mouse.on = false; if (p) waves.push({ p, t: 0 }); });
sorts.forEach((b, i) => b.addEventListener('click', () => { manual = true; sortBy(mode === i + 1 ? 0 : i + 1); }));
// the page checker: find all four, then fix them one at a time
const run = $('#run'), faults = $$('#faults li'), pause = ms => new Promise(r => setTimeout(r, ms)); const title = $('#check h2'), asked = title.textContent; let busy = false, found = 0, fixed = 0;
const show = () => { faults.forEach((e, i) => { e.classList.toggle('ok', !!(fixed >> i & 1)); e.classList.toggle('bad', !!(found >> i & 1) && !(fixed >> i & 1)); }); if (!gl) return; const f = get('page'); f.state(found, fixed); if (cur === f) adopt(f, true); };
run.addEventListener('click', async () => { if (busy) return; if (fixed) { found = fixed = 0; show(); run.textContent = 'Find and fix them'; title.textContent = asked; return; }
  busy = true; run.setAttribute('aria-disabled', 'true'); for (let i = 0; i < 4; i++) { found |= 1 << i; show(); await pause(420); } await pause(500); for (let i = 0; i < 4; i++) { fixed |= 1 << i; show(); await pause(750); } run.textContent = 'Break it again'; title.textContent = 'Now it has none'; run.removeAttribute('aria-disabled'); busy = false; });
addEventListener('focusin', e => { const p = e.target.closest('.pin'), s = p?.closest('[data-f]'); if (s && s !== sec && e.target.matches(':focus-visible')) scrollTo({ top: s.offsetTop, behavior: 'instant' }); });

if (gl) try {
  initGL(); size(); addEventListener('resize', size); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; root.classList.add('nogl'); root.classList.remove('gl'); });
  cv.addEventListener('webglcontextrestored', () => { try { initGL(); lost = false; root.classList.remove('nogl'); root.classList.add('gl'); size(); } catch (e) { console.error(e); } });
  document.fonts?.ready.then(() => sec && fit(sec));
  root.classList.add('gl'); read(); requestAnimationFrame(t => { last = t; frame(t); setTimeout(() => ready = true, 3000); });
} catch (e) { console.error(e); root.classList.add('nogl'); }
if (root.classList.contains('nogl')) { const f = () => { read(); requestAnimationFrame(f); }; f(); }
})();
