/* 3,491 blocks, one per commit. Hand-written WebGL2: two instanced draw calls a
   frame (shadow map, then colour), a spring per block, no libraries.
   Each <section data-f="..."> picks a formation from F below. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const N = 3491, M = N + 1, root = document.documentElement, D = window.BLOCKS;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
const hex = h => [1, 3, 5].map(i => lin(parseInt(h.slice(i, i + 2), 16) / 255));
const srgb = c => 'rgb(' + c.map(v => Math.round(255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055))).join(' ') + ')';
const rnd = (seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; })(3491);
const R = Float32Array.from({ length: M * 4 }, rnd);
const fmt = n => n.toLocaleString('en-US');

/* ---------- the data ---------- */
// Commits per month from August 2024, split by app. Counted from git on 2026-12-25: my author
// emails only, no merges or stashes, and rebased copies of one commit counted once.
const REPOS = ["Bayut", "dubizzle and OLX", "Pip", "NicFree", "Imsak", "Wide Awake", "Tabs", "Blinds", "Crumbly", "Scrub"];
const MONTHS = [[10,0,0,0,0,0,0,0,0,0],[9,0,0,0,0,0,0,0,0,0],[85,1,0,0,0,0,0,0,0,0],[18,68,0,0,0,0,0,0,0,0],[0,145,0,0,0,0,0,0,0,0],[0,154,0,0,0,0,0,0,0,0],[0,202,0,0,0,0,0,0,0,0],[0,124,0,0,0,0,0,0,0,0],[34,104,0,0,0,0,0,0,0,0],[134,0,0,0,0,0,0,0,0,0],[231,0,0,0,0,0,0,0,0,0],[167,0,0,0,0,0,0,0,0,0],[143,0,0,0,0,0,0,0,0,0],[118,0,0,0,0,0,0,0,0,0],[134,0,0,0,0,0,0,0,0,0],[48,0,0,0,0,0,0,0,0,0],[103,0,0,0,0,0,0,0,0,0],[89,0,0,0,0,0,0,0,0,0],[115,0,0,0,0,0,0,0,0,0],[61,0,0,0,0,0,0,0,0,0],[89,0,0,0,0,0,0,0,0,0],[94,0,0,0,0,0,0,0,0,0],[152,0,0,0,0,0,0,0,0,0],[158,0,0,0,0,0,0,0,0,0],[73,0,0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0,0,0],[0,0,27,25,0,0,0,0,0,0],[0,0,124,78,113,42,54,0,0,0],[0,0,17,27,3,46,11,22,15,24]];
const COMMITS = MONTHS.map(m => m.reduce((a, b) => a + b));
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const month = m => MON[(m + 7) % 12] + ' ' + (2024 + Math.floor((m + 7) / 12));
const monthOf = new Uint8Array(N), repoOf = new Uint8Array(N); { let i = 0; MONTHS.forEach((r, m) => r.forEach((n, g) => { while (n--) { monthOf[i] = m; repoOf[i++] = g; } })); }
const APPS = [ // icon key, world colour, ink
  ['Pip', '#a6dfbd', '#10291c'], ['WideAwake', '#ff6a2b', '#240a00'], ['Imsak', '#0c3a30', '#f6e6c4'], ['NicFree', '#ffc985', '#2b1500'],
  ['Tabs', '#93d3c8', '#062a26'], ['Blinds', '#efc55f', '#1f1700'], ['Crumbly', '#d98a35', '#241000'], ['Scrub', '#35dcb6', '#07182c']];
const WORLD = { hero: ['#ff4a1c', '#260800'], commits: ['#ffc2d4', '#3b0614'], search: ['#06392f', '#eafff6'], spin: ['#e9e9ee', '#111114'], page: ['#ffd43b', '#1d1500'], wall: ['#ff4a1c', '#260800'] };

/* ---------- formations: fill pos/col/size/rot for every block ---------- */
const stacked = matchMedia('(max-width: 759px) and (max-aspect-ratio: 1/1), (max-aspect-ratio: 17/20)'); // same query as site.css
let narrow = stacked.matches, asp = innerWidth / innerHeight;
const F = {};
const make = o => Object.assign({ p: new Float32Array(M * 3), c: new Float32Array(M * 3), s: new Float32Array(M).fill(1), r: new Float32Array(M), d: new Float32Array(M),
  yaw: 0, pitch: 0, at: [0, 0, 0], floor: 0, R: 40, tint: .5 }, o);
const put = (f, i, x, y, z, c, s = 1, r = 0) => { f.p[i * 3] = x; f.p[i * 3 + 1] = y; f.p[i * 3 + 2] = z; f.c[i * 3] = c[0]; f.c[i * 3 + 1] = c[1]; f.c[i * 3 + 2] = c[2]; f.s[i] = s; f.r[i] = r; };

const build = {
  hero() {
    const b = narrow ? D.tall : D.wide, cells = [], cream = hex('#fff3e4');
    for (let i = 0; i < b.w * b.h; i++) if (parseInt(b.bits[i >> 2], 16) >> (3 - i % 4) & 1) cells.push([i % b.w, i / b.w | 0]);
    if (!narrow) cells.sort((a, c) => a[0] - c[0] || a[1] - c[1]);
    const H = b.h, k = (narrow ? 50 : 96) / b.w;
    const f = make({ W: b.w * k + 2, H: H * k + 2, fw: narrow ? .9 : .93, fh: narrow ? .56 : .6, sx: 0, sy: narrow ? .3 : .2, R: narrow ? 42 : 56, yaw: .0, pitch: .0, tint: .42 });
    cells.forEach(([x, y], i) => { put(f, i, (x - b.w / 2 + .5) * k, (H / 2 - y - .5) * k, 0, cream, .97 * k); f.d[i] = x / b.w * .7 + R[i * 4] * .25; });
    f.live = (i, t, o) => { // a slow swell runs through the letters
      const x = f.p[i * 3], y = f.p[i * 3 + 1], w = Math.max(0, Math.sin(x * .085 + y * .06 - t * .9)) ** 3, v = Math.sin(x * .21 - y * .17 + t * .7) * .5 + .5;
      o[0] = w * 3.4 + v * .7; o[1] = 0; };
    return f;
  },
  commits() { // one tower per month, coloured by app
    const k = .8, pitch = 3.35, f = make({ W: narrow ? 88 : 96, H: narrow ? 50 : 51, fw: narrow ? .98 : .74, fh: narrow ? .46 : .74, sx: narrow ? 0 : .25, sy: .04, yaw: narrow ? -.72 : -.32, pitch: .3, at: [0, 17, 0], floor: 1, R: 64, tint: .55, labels: [] });
    const cols = ['#e3203a', '#2456ff', '#ffc21a'].map(hex); let i = 0;
    COMMITS.forEach((n, m) => { const x = (m - 14) * pitch; f.labels.push([x, narrow && !m ? -5.5 : Math.ceil(n / 9) * k + 2, 0]);
      for (let q = 0; q < n; q++, i++) { put(f, i, x + (q % 3 - 1) * k * 1.02, ((q / 9 | 0) + .5) * k * 1.02, ((q / 3 | 0) % 3 - 1) * k * 1.02, cols[Math.min(2, repoOf[i])], k); f.d[i] = m * .03 + q / 411 * .6; } });
    return f;
  },
  search() {
    const f = make({ W: 78, H: narrow ? 42 : 52, fw: narrow ? 1.16 : .56, fh: narrow ? .5 : .8, sx: narrow ? 0 : .4, sy: narrow ? .42 : -.02, yaw: -.3, pitch: .72, at: [0, 0, 0], floor: 1, R: 52, tint: .4 });
    const cells = []; // listings on a made-up stretch of coast
    for (let q = 0; q < 90; q++) for (let r = 0; r < 54; r++) { if (q % 15 === 14 || r % 12 === 11) continue; const x = (q - 44.5) * .74, z = r * .74 - 20, coast = 15 + Math.sin(x * .11) * 3 + Math.sin(x * .31) * 1.2; cells.push([Math.max(z - coast, Math.abs(x) / 33 * 6 - 6 + (-z - 12) * .35), x, z]); }
    cells.sort((a, b) => a[0] - b[0]); const use = cells.slice(0, N).sort((a, b) => a[1] - b[1]);
    f.tag = new Uint8Array(N);
    use.forEach(([, x, z], i) => { const mar = Math.hypot(x + 20, z - 8) < 11.5, dif = Math.hypot(x - 15, (z + 2) * 1.1) < 15.5 || (x < 15 && x > -24 && Math.abs(z - 4 - Math.sin(x * .1) * 2) < 4.4);
      f.tag[i] = (R[i * 4] < .34) | mar << 1 | (R[i * 4 + 1] < .42) << 2 | dif << 3; put(f, i, x * 1.08, .5, z * 1.08, [0, 0, 0]); f.d[i] = R[i * 4 + 2] * .35 + (x + 33) * .008; });
    f.labels = [[-20 * 1.08, 15, 2 * 1.08], [15 * 1.08, 9, -2 * 1.08]];
    f.paint = mask => { let n = 0; const on = hex('#ffd84a'), off = hex('#0f5a49'), all = hex('#3fae8c');
      for (let i = 0; i < N; i++) { const ok = (f.tag[i] & mask) === mask; n += ok; const c = !mask ? all : ok ? on : off; f.c.set(c, i * 3); f.p[i * 3 + 1] = !mask ? .5 + R[i * 4 + 3] * .5 : ok ? 1.2 + popcount(mask) * 1.1 : .28; f.s[i] = !mask ? .68 : ok ? .78 + popcount(mask) * .12 : .42; f.d[i] = Math.hypot(f.p[i * 3] + 22, f.p[i * 3 + 2] - 8) * .006; }
      return n; };
    f.paint(0); return f;
  },
  spin() {
    const f = make({ W: 60, H: 60, fw: narrow ? .84 : .5, fh: narrow ? .46 : .8, sx: narrow ? 0 : .42, sy: narrow ? .42 : 0, yaw: -.34, pitch: .16, R: 46, tint: .62 }); f.k = new Uint8Array(M);
    for (let i = 0; i < N; i++) { const k = i % 12, j = i / 12 | 0, a = -k * Math.PI / 6, k0 = .75, w = j % 7, l = (j / 7 | 0) % 20, h = j / 140 | 0; // 7 wide, 20 long, 2 deep, the spares tucked behind
      const lx = (w - 3) * 1.02 * k0, ly = 13 + l * 1.02 * k0, z = h > 1 ? 0 : h * 1.02 * k0;
      put(f, i, lx * Math.cos(a) - ly * Math.sin(a), lx * Math.sin(a) + ly * Math.cos(a), z, [.05, .05, .06], h > 1 ? k0 * .9 : k0, a); f.k[i] = k; f.d[i] = k * .05 + R[i * 4] * .15; }
    f.live = (i, t, o) => { const g = ((phase * 12 - f.k[i]) % 12 + 12) % 12 / 12, v = (1 - g) ** 1.6; o[0] = v * 5; o[1] = 1; const q = Math.sqrt(v); o[2] = o[3] = mix(.6, .003, q); o[4] = mix(.64, .004, q); };
    return f;
  },
  app(a) {
    const [name, bg] = APPS[a], raw = atob(D.icons[name]), at = D.cells.split(' '), f = make({ W: 47, H: 47, fw: narrow ? .84 : .46, fh: narrow ? .46 : .78, sx: narrow ? 0 : .42, sy: narrow ? .4 : -.02, yaw: a % 2 ? -.42 : -.3, pitch: a % 2 ? .1 : .2, R: 36, tint: .5 });
    const g = 61, k = 45 / g, px = i => [0, 1, 2].map(k => raw.charCodeAt(i * 3 + k) / 255), base = px(700).map((_, k) => (px(20)[k] + px(260)[k]) / 2);
    for (let i = 0; i < N; i++) { const c = px(i), y = at[i] / g | 0, x = at[i] % g, d = Math.hypot(c[0] - base[0], c[1] - base[1], c[2] - base[2]); // relief follows the artwork
      put(f, i, (x - 30) * k, (30 - y) * k, Math.min(d, .8) * 3, c.map(lin), .985 * k); f.d[i] = (x + y) / 122 * .55 + R[i * 4] * .1; }
    f.world = [bg, APPS[a][2]]; return f;
  },
  page() { // paragraphs of blocks
    const f = make({ W: 62, H: 60, fw: narrow ? .9 : .48, fh: narrow ? .46 : .86, sx: narrow ? 0 : .44, sy: narrow ? .4 : -.02, yaw: -.46, pitch: .3, R: 46, tint: .6 }), ink = hex('#1d1500'), red = hex('#ff4a1c');
    const spots = []; let row = 0;
    const words = (len, s, c, h) => { let x = 0; while (x < len) { const w = 3 + Math.floor(rnd() * 7); for (let k = 0; k < w && x < len; k++, x++) for (let q = 0; q < h; q++) spots.push([x, row + q, s, c]); x += h > 1 ? 2 : 1; } row += h + 1; };
    const k = .745; words(58, 1, red, 5); words(40, 1, red, 5); row += 1; let line = 0;
    while (spots.length < N + 80) { line++; words(line % 7 === 0 ? 34 : 76 + Math.floor(rnd() * 5), 1, ink, 1); if (line % 7 === 0) row += 1; }
    const tall = spots[N - 1][1]; for (let i = 0; i < N; i++) { const [x, y, , c] = spots[i]; put(f, i, (x - 40) * k, (tall / 2 - y) * k, 0, c, .94 * k); f.d[i] = y / tall * .7 + x * .004; }
    f.H = tall * k + 4; f.live = (i, t, o) => { const y = f.p[i * 3 + 1]; o[0] = Math.max(0, Math.sin(y * .16 + f.p[i * 3] * .03 + t * 1.1)) ** 6 * 2.4; o[1] = 0; };
    return f;
  },
  wall() { // an app icon of 3,492 cells with one block missing
    const g = 61, k = 47 / g, f = make({ W: 48, H: 48, fw: narrow ? .9 : .5, fh: narrow ? .5 : .8, sx: narrow ? 0 : .42, sy: narrow ? .4 : 0, yaw: -.36, pitch: .14, R: 40, tint: .42 }), cream = hex('#fff3e4');
    const cells = []; for (let y = 0; y < g; y++) for (let x = 0; x < g; x++) cells.push([(Math.abs(x - 30) / 30.5) ** 5 + (Math.abs(y - 30) / 30.5) ** 5, x, y]);
    let i = 0; for (const [, x, y] of cells.sort((a, b) => a[0] - b[0]).slice(0, N + 1).sort((a, b) => b[2] - a[2] || a[1] - b[1])) { const X = (x - 30) * k * 1.02, Y = (30 - y) * k * 1.02; if (x === 37 && y === 25) { f.gap = [X, Y]; continue; } put(f, i, X, Y, 0, cream, k); f.d[i] = (g - y) / g * .6 + R[i * 4] * .2; i++; }
    f.k1 = k; put(f, N, f.gap[0], f.gap[1], 9, hex('#ffd43b'), 2.6);
    f.live = (i, t, o) => { if (i === N) { o[0] = drop ? -9 : Math.sin(t * 1.8) * 1.2; o[1] = 0; return; } const d = Math.hypot(f.p[i * 3] - f.gap[0], f.p[i * 3 + 1] - f.gap[1]); o[0] = Math.max(0, Math.sin(d * .42 - t * 2)) ** 4 * 1.5 * Math.exp(-d * .06); o[1] = 0; };
    return f;
  }
};
const popcount = m => (m & 1) + (m >> 1 & 1) + (m >> 2 & 1) + (m >> 3 & 1);
const get = k => F[k] ||= Object.assign(k.startsWith('app') ? build.app(+k.slice(3)) : build[k](), { key: k });

/* ---------- page state ---------- */
let phase = 0, drop = false, frozen = false, frozeAt = 0, debt = 0;
const secs = $$('[data-f]'), opaque = $$('[data-cover]');
let cur = null, curKey = '';

/* ---------- WebGL ---------- */
const cv = $('#stage'), gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
if (!gl) { root.classList.add('nogl'); }
const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const sh = gl.createShader(t); gl.shaderSource(sh, '#version 300 es\nprecision highp float;precision highp sampler2DShadow;\n' + s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh)); gl.attachShader(p, sh); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p, u }; };
const INST = `layout(location=0)in vec3 P;layout(location=1)in vec3 Nn;layout(location=2)in vec4 iP;layout(location=3)in vec4 iA;layout(location=4)in vec4 iC;
vec3 rot(vec3 v,vec3 a,float g){float c=cos(g),s=sin(g);return v*c+cross(a,v)*s+a*dot(a,v)*(1.-c);}
vec3 rz(vec3 v,float g){float c=cos(g),s=sin(g);return vec3(v.x*c-v.y*s,v.x*s+v.y*c,v.z);}`;
const SH = `uniform sampler2DShadow S;uniform float px;float lit(vec3 q,float b){q=q*.5+.5;if(any(lessThan(q,vec3(0)))||any(greaterThan(q,vec3(1))))return 1.;float s=0.;for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++)s+=texture(S,vec3(q.xy+vec2(x,y)*px*1.3,q.z-b));vec2 e=smoothstep(vec2(.5),vec2(.4),abs(q.xy-.5));return mix(1.,s/25.,e.x*e.y);}
vec3 enc(vec3 c){c=clamp(c,0.,1.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}`;
let pBlock, pShade, pGround, vao, vaoS, buf, idxN, idxS, sm, fbo, SMAP;
const inst = new Float32Array(M * 12);
function box(cuts, r) { // rounded cube; cuts are grid lines across each face
  const v = [], ix = [], h = .5; for (let a = 0; a < 3; a++) for (const s of [1, -1]) { const o = v.length / 6, n = cuts.length; for (const u of cuts) for (const w of cuts) { const p = [0, 0, 0]; p[a] = s * h; p[(a + 1) % 3] = u; p[(a + 2) % 3] = w * s; const q = p.map(k => clamp(k, r - h, h - r)), d = p.map((k, j) => k - q[j]), l = Math.hypot(...d) || 1; const nn = r ? d.map(k => k / l) : [0, 1, 2].map(j => j === a ? s : 0); v.push(...(r ? q.map((k, j) => k + nn[j] * r) : p), ...nn); }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < n - 1; j++) { const k = o + i * n + j; ix.push(k, k + n, k + 1, k + 1, k + n, k + n + 1); } } return [new Float32Array(v), new Uint16Array(ix)]; }
function initGL() {
  pBlock = prog(INST + `uniform mat4 V,L;out vec3 n,w,c;out vec4 l;out vec3 o;out float g;
void main(){vec3 q=rz(rot(P,iA.xyz,iA.w),iC.w);n=rz(rot(Nn,iA.xyz,iA.w),iC.w);w=iP.xyz+q*iP.w;o=q;c=iC.rgb;g=iP.w;l=L*vec4(w+n*.12,1);gl_Position=V*vec4(w,1);}`, SH + `
in vec3 n,w,c,o;in vec4 l;in float g;uniform vec3 eye,sun,bg,up;out vec4 f;
void main(){vec3 N=normalize(n),E=normalize(eye-w),H=normalize(E+sun),r=reflect(-E,N);float d=max(dot(N,sun),0.),s=d>0.?lit(l.xyz,.0012):0.;
float ao=mix(.5,1.,smoothstep(-.55,.5,dot(o,up)+max(dot(N,up),0.)*.5));float sky=dot(N,vec3(0,.8,.6))*.5+.5;
vec3 amb=mix(bg*.55+c*.12,vec3(.92,.96,1.),sky*.72)*ao;vec3 k=c*(amb*.74+vec3(1.,.965,.9)*d*s*.82);
float fr=pow(1.-max(dot(N,E),0.),4.);float soft=smoothstep(.62,.9,dot(r,normalize(vec3(-.35,.75,.55))));
k+=soft*(.05+.35*fr)*mix(.35,1.,s)+pow(max(dot(N,H),0.),70.)*s*.28+fr*bg*.16*ao;
k=mix(k,1.-(1.-.8)*exp(-(k-.8)/.2),step(.8,k));f=vec4(enc(k),1);}`);
  pShade = prog(INST + `uniform mat4 L;void main(){gl_Position=L*vec4(iP.xyz+rz(rot(P,iA.xyz,iA.w),iC.w)*iP.w,1);}`, `void main(){}`);
  pGround = prog(`uniform mat4 V,L;uniform float fl;out vec4 l;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec3 w=fl>.5?vec3(q.x,0,-q.y)*400.:vec3(q*400.,-.5);l=L*vec4(w,1);gl_Position=V*vec4(w,1);}`,
    SH + `in vec4 l;uniform vec3 bg;uniform float k,tint;out vec4 f;void main(){float s=mix(1.,lit(l.xyz,.0008),k);f=vec4(enc(bg*mix(mix(vec3(tint),bg,.25)*.9,vec3(1),s)),1);}`);
  buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW);
  const mesh = ([v, ix]) => { const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); for (const k of [0, 1]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 3, gl.FLOAT, false, 24, k * 12); }
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (const k of [2, 3, 4]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 4, gl.FLOAT, false, 48, (k - 2) * 16); gl.vertexAttribDivisor(k, 1); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); return [a, ix.length]; };
  [vao, idxN] = mesh(box(narrow ? [-.5, -.36, .36, .5] : [-.5, -.44, -.34, .34, .44, .5], .16)); [vaoS, idxS] = mesh(box([-.5, .5], 0)); gl.bindVertexArray(null);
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
const cam = { yaw: 0, pitch: 0, dist: 120, x: 0, y: 0, z: 0, sx: 0, sy: 0, R: 50, fl: 0, tint: .5, px: 0, py: 0 }; let camSet = false, VP, eye, basis, bg = hex('#ff4a1c');

/* ---------- blocks ---------- */
const pos = new Float32Array(M * 3), vel = new Float32Array(M * 3), col = new Float32Array(M * 3), siz = new Float32Array(M), rot = new Float32Array(M), wait = new Float32Array(M), axis = new Float32Array(M * 3), tgt = new Float32Array(M * 3), tc = new Float32Array(M * 3), ts = new Float32Array(M), tr = new Float32Array(M), arrived = new Float32Array(M);
for (let i = 0; i < M; i++) { axis.set(norm([R[i * 4] - .5, R[i * 4 + 1] - .5, R[i * 4 + 2] - .5]), i * 3); const a = R[i * 4] * 6.283, r = 60 + R[i * 4 + 1] * 60; pos.set([Math.cos(a) * r, Math.sin(a) * r, 20 + R[i * 4 + 2] * 50], i * 3); wait[i] = -1; }
function adopt(f, soft) { // hand every block its next place; it leaves after its own delay
  for (let i = 0; i < M; i++) { wait[i] = still ? 0 : (soft ? f.d[i] * .7 : f.d[i]); if (!soft && !still) { vel[i * 3] += (R[i * 4] - .5) * 16; vel[i * 3 + 1] += (R[i * 4 + 1] - .5) * 16; vel[i * 3 + 2] += R[i * 4 + 2] * 26; } } }
const mouse = { x: 0, y: 0, on: false, w: null, pw: null }, waves = [];
const out = new Float32Array(5);
function hitPlane(nx, ny, h = 0) { if (!basis) return null; const [x, y, z] = basis, a = (nx - cam.sx) * FOV * asp, b = (ny - cam.sy) * FOV, d = [0, 1, 2].map(k => x[k] * a + y[k] * b - z[k]), k = cur.floor ? 1 : 2, t = (h - eye[k]) / d[k]; return t > 0 && t < 600 ? [0, 1, 2].map(j => eye[j] + d[j] * t) : null; }

function step(dt, t) {
  const f = cur, up = f.floor ? 1 : 2, A = f.floor ? 2 : 1, m = mouse.on && !still ? mouse.w : null, rad = f.H > 56 || f.floor ? 9 : 8;
  for (const w of waves) w.t += dt; while (waves.length && waves[0].t > 2.2) waves.shift();
  const damp = Math.exp(-dt * 9.5), snap = still ? 1 : 1 - Math.exp(-dt * 7);
  for (let i = 0; i < M; i++) { const a = i * 3;
    if (wait[i] >= 0) { wait[i] -= dt; if (wait[i] < 0 || still) { tgt.set(f.p.subarray(a, a + 3), a); tc.set(f.c.subarray(a, a + 3), a); ts[i] = i === N && f.key !== 'wall' ? 0 : f.s[i]; tr[i] = f.r[i]; arrived[i] = 1; wait[i] = -1; } }
    if (!arrived[i]) continue;
    let x = tgt[a], y = tgt[a + 1], z = tgt[a + 2]; const mine = wait[i] < 0; let lift = 0; out[1] = 0;
    if (mine && f.live) { f.live(i, still ? 1.2 : t, out); lift = out[0]; if (out[1]) { tc[a] = out[2]; tc[a + 1] = out[3]; tc[a + 2] = out[4]; } }
    let ang = 0;
    if (mine && m) { const dx = pos[a] - m[0], dy = pos[a + A] - m[A], d2 = dx * dx + dy * dy; if (d2 < rad * rad * 4) { const g = Math.exp(-d2 / (rad * rad) * 2.4); lift += g * 6.5; const d = Math.sqrt(d2) + .4; x += dx / d * g * 2.6; if (f.floor) z += dy / d * g * 2.6; else y += dy / d * g * 2.6; ang = g * 1.1; } }
    for (const w of waves) { const dx = pos[a] - w.p[0], dy = pos[a + A] - w.p[A], d = Math.hypot(dx, dy) + .01, q = d - w.t * 58, g = Math.exp(-q * q / 26) * Math.exp(-w.t * 1.5); if (g > .02) { vel[a + up] += g * 420 * dt; vel[a] += dx / d * g * 120 * dt; vel[a + A] += dy / d * g * 120 * dt; } }
    if (i === N && f.key === 'wall') { ts[i] = drop ? f.k1 : 2.2; if (!drop) { x += 5; y += 5; } }
    if (loose || speed) { const q = loose * loose, u = R[(i * 4 + 7) % (M * 4)] - .5, v = R[i * 4 + 1] - .5; x += (R[i * 4] - .5) * q * 46; y += v * q * 34 + (f.floor ? Math.abs(speed) : speed) * (.25 + R[i * 4 + 2]) * 3.2; z += (f.floor ? u * 30 : 8 + R[i * 4 + 3] * 34) * q; ang += q * 1.6; }
    if (f.floor) y += lift; else z += lift;
    const K = f.k ? 90 : 58 + R[i * 4 + 3] * 40;
    if (still) { pos[a] = x; pos[a + 1] = y; pos[a + 2] = z; vel[a] = vel[a + 1] = vel[a + 2] = 0; }
    else { vel[a] = (vel[a] + (x - pos[a]) * K * dt) * damp; vel[a + 1] = (vel[a + 1] + (y - pos[a + 1]) * K * dt) * damp; vel[a + 2] = (vel[a + 2] + (z - pos[a + 2]) * K * dt) * damp; pos[a] += vel[a] * dt; pos[a + 1] += vel[a + 1] * dt; pos[a + 2] += vel[a + 2] * dt; }
    for (let k = 0; k < 3; k++) col[a + k] += (tc[a + k] - col[a + k]) * (f.k ? Math.max(snap, .2) : snap);
    siz[i] += (ts[i] - siz[i]) * snap; rot[i] += (tr[i] - rot[i]) * snap;
    const far = Math.hypot(pos[a] - x, pos[a + 1] - y, pos[a + 2] - z), o = i * 12; ang += still ? 0 : Math.min(far > .25 ? (far - .25) * .2 : 0, 7); if (i === N && f.key === 'wall' && !drop) ang += t * .7;
    inst[o] = pos[a]; inst[o + 1] = pos[a + 1]; inst[o + 2] = pos[a + 2]; inst[o + 3] = siz[i]; inst[o + 4] = axis[a]; inst[o + 5] = axis[a + 1]; inst[o + 6] = axis[a + 2]; inst[o + 7] = ang; inst[o + 8] = col[a]; inst[o + 9] = col[a + 1]; inst[o + 10] = col[a + 2]; inst[o + 11] = rot[i];
  }
}
// stacked scenes, and the hero everywhere: the blocks get whatever height the text leaves free
let room = null;
function fit(sec) { room = null; const hero = curKey === 'hero'; if (!narrow && !hero) return; const H = cv.clientHeight, b = $('.pin', sec).firstElementChild.offsetTop, top = hero ? 56 : { commits: 34, search: 44 }[curKey] || 8, h = Math.max(70, b - top - (hero && !narrow ? 34 : curKey === 'commits' ? 34 : 14)); room = { fh: h / H * .92, sy: 1 - 2 * (top + h / 2) / H }; }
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
const worldNow = () => cur?.world || WORLD[cur?.key] || WORLD.hero;
const panels = $$('.app'), dots = $$('#dots button'), chips = $$('#ask button'), countEl = $('#count'); let mask = 0, manual = false, shown = N, goal = N;
const reels = $$('.reel');
function filter(m) { if (m === mask) return; mask = m; chips.forEach((b, i) => b.setAttribute('aria-pressed', !!(m >> i & 1))); const f = get('search'); goal = f.paint(m); if (cur === f) adopt(f, true); if (still || !gl || lost) { shown = goal; countEl.textContent = fmt(goal); } }
// Scenes swap at a scroll position. A cover (opaque band) hides the swap: the next scene is
// already in place underneath by the time the cover has filled the screen.
let app = 0, sec = null, loose = 0, lastY = scrollY, speed = 0;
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
  let k = s.dataset.f; if (k === 'apps') k = 'app' + app;
  if (k === 'search' && !manual) filter((1 << clamp(Math.floor(p * 5.4), 0, 4)) - 1); else if (k !== 'search') manual = false;
  if (k !== curKey) { curKey = k; cur = get(k); adopt(cur); root.style.setProperty('--ink', worldNow()[1]); root.style.setProperty('--world', worldNow()[0]); $('meta[name=theme-color]').content = worldNow()[0]; drop = false; fit(s); }
  if (!still) reels.forEach((e, i) => { const b = e.getBoundingClientRect(); if (b.bottom < -200 || b.top > innerHeight + 200) return; const q = clamp((innerHeight - b.top) / (innerHeight + b.height)), room = e.scrollWidth - innerWidth; e.style.transform = `translateX(${(-(i ? 1 - q : q) * room).toFixed(1)}px)`; });
  if (k === 'commits') cur.dyaw = (p - .5) * (narrow ? .12 : .55); if (k === 'search') cur.dyaw = (p - .5) * .35;
}
function pick(i) { app = (i + 8) % 8; panels.forEach((e, n) => e.classList.toggle('on', n === app)); dots.forEach((e, n) => e.setAttribute('aria-pressed', n === app)); }
pick(0);

/* ---------- little readouts ---------- */
const tip = $('#tip'), tagEls = { commits: $$('#labels .m'), search: $$('#labels .p') }; let tipOn = -1;
function labels() {
  for (const k in tagEls) { const on = curKey === k && !covered && !lost; tagEls[k].forEach((e, i) => { const f = F[k]; e.classList.toggle('on', on); if (!on) return; const q = project(f.labels[+e.dataset.i]); e.style.transform = `translate(${clamp(q[0], 66, innerWidth - 66).toFixed(1)}px,${q[1].toFixed(1)}px) translate(-50%,-100%)`; }); }
  let hit = -1; if (mouse.on && fine && !covered && /hero|commits|wall/.test(curKey) && !mouse.ui) { const px = (mouse.x * .5 + .5) * innerWidth, py = (.5 - mouse.y * .5) * cv.clientHeight; let best = 1e9; for (let i = 0; i < N; i++) { const a = i * 3, q = project([pos[a], pos[a + 1], pos[a + 2]]), d = (q[0] - px) ** 2 + (q[1] - py) ** 2 + q[2] * .5; if (d < best && (q[0] - px) ** 2 + (q[1] - py) ** 2 < 160) { best = d; hit = i; } } }
  tip.classList.toggle('on', hit >= 0); if (hit >= 0) { if (hit !== tipOn) { const m = monthOf[hit]; tip.textContent = curKey === 'commits' ? `${month(m)}: ${COMMITS[m]} commits` : `Commit ${fmt(hit + 1)}: ${REPOS[repoOf[hit]]}, ${month(m)}`; } const x = (mouse.x * .5 + .5) * innerWidth, y = (.5 - mouse.y * .5) * cv.clientHeight; tip.style.transform = `translate(${Math.min(x + 16, innerWidth - 210)}px,${Math.max(y - 40, 8)}px)`; } tipOn = hit;
  if (shown !== goal) { shown += Math.sign(goal - shown) * Math.max(1, Math.round(Math.abs(goal - shown) * .12)); countEl.textContent = fmt(shown); }
}

/* ---------- loop ---------- */
let covered = false, lost = false, last = 0, time = 0, scale = 1, slow = 0, ready = false;
function size() { const n = stacked.matches, was = narrow; narrow = n; const h = cv.clientHeight || innerHeight; asp = innerWidth / h; const d = Math.min(devicePixelRatio || 1, narrow ? 2 : 1.75) * scale; const w = Math.round(innerWidth * d), q = Math.round(h * d); if (cv.width !== w) cv.width = w; if (cv.height !== q) cv.height = q;
  // only a new layout rebuilds the scene: a phone's toolbar sliding away also fires resize
  if (was !== n) { for (const k in F) delete F[k]; mask = -1; manual = false; camSet = false; curKey = ''; } else if (sec) fit(sec); }
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; if (document.hidden) return; read();
  covered = opaque.some(e => { const r = e.getBoundingClientRect(); return r.top <= 0 && r.bottom >= innerHeight; });
  if (covered || lost) { lastY = scrollY; labels(); return; }
  if (frozen) { lastY = scrollY; holdEl.textContent = ((now - frozeAt) / 1000).toFixed(1) + ' s'; return; }
  const dt = clamp(raw, .001, .05); time += dt; if (!still) { const v = clamp((scrollY - lastY) / Math.max(raw, .004) / 1400, -2, 2); speed += (v - speed) * (1 - Math.exp(-dt * 14)); if (Math.abs(speed) < .004) speed = 0; } lastY = scrollY; phase += still ? 0 : dt * (debt > 0 ? 5 : .7); if (debt > 0) debt -= dt * 4;
  if (ready && raw < .2) { slow = slow * .96 + raw * .04; if (slow > .024 && scale > .55) { scale -= .15; slow = .016; size(); } }
  const n = Math.ceil(dt / .009); mouse.w = mouse.on ? hitPlane(mouse.x, mouse.y) : null; for (let i = 0; i < n; i++) step(dt / n, time);
  moveCam(dt, time); draw(); labels();
}

/* ---------- input ---------- */
const at = e => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = 1 - e.clientY / (cv.clientHeight || innerHeight) * 2; mouse.ui = !!e.target.closest?.('a,button,summary'); };
addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; mouse.on = true; at(e); }, { passive: true });
document.addEventListener('pointerleave', () => mouse.on = false);
addEventListener('click', e => { if (!gl || e.target.closest('a,button,summary,[data-cover]')) return; if (curKey.startsWith('app') && !e.target.closest('.pin>*')) pick(app + 1); if (still) return; at(e); const p = hitPlane(mouse.x, mouse.y); if (e.pointerType === 'touch') mouse.on = false; if (p) waves.push({ p, t: 0 }); });
chips.forEach((b, i) => b.addEventListener('click', () => { manual = true; filter(mask ^ 1 << i); }));
const hold = $('#hold'), holdEl = $('#held'), said = $('#said');
const block = () => { if (frozen) return; frozen = true; frozeAt = performance.now(); hold.classList.add('on'); }, free = () => { if (!frozen) return; frozen = false; const s = (performance.now() - frozeAt) / 1000; debt = Math.min(s * 2, 3); hold.classList.remove('on'); holdEl.textContent = ''; said.textContent = `You just hung the page for ${s.toFixed(1)} seconds. Annoying, right?`; if (!still && cur) waves.push({ p: [0, 0, 0], t: 0 }); };
hold.addEventListener('pointerdown', e => { hold.setPointerCapture(e.pointerId); block(); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) hold.addEventListener(n, free);
hold.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) block(); } }); hold.addEventListener('keyup', free); hold.addEventListener('contextmenu', e => e.preventDefault());
dots.forEach((a, i) => a.addEventListener('click', () => pick(i)));
let sx = 0, sy = 0; addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; if (!covered && curKey.startsWith('app') && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.6) pick(app - Math.sign(dx)); }, { passive: true });
addEventListener('focusin', e => { const p = e.target.closest('.pin'), s = p?.closest('[data-f]'); if (s && s !== sec && e.target.matches(':focus-visible')) scrollTo({ top: s.offsetTop, behavior: 'instant' }); });
$$('details').forEach(d => d.addEventListener('toggle', () => sec && fit(sec)));
for (const e of $$('#contact a[href^=mailto]')) { for (const n of ['pointerenter', 'focus']) e.addEventListener(n, () => drop = true); for (const n of ['pointerleave', 'blur']) e.addEventListener(n, () => drop = false); }

if (gl) try {
  initGL(); size(); addEventListener('resize', size); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; root.classList.add('nogl'); root.classList.remove('gl'); });
  cv.addEventListener('webglcontextrestored', () => { try { initGL(); lost = false; root.classList.remove('nogl'); root.classList.add('gl'); size(); } catch (e) { console.error(e); } });
  document.fonts?.ready.then(() => sec && fit(sec));
  root.classList.add('gl'); read(); requestAnimationFrame(t => { last = t; frame(t); setTimeout(() => ready = true, 3000); });
} catch (e) { console.error(e); root.classList.add('nogl'); }
if (root.classList.contains('nogl')) { const f = () => { read(); requestAnimationFrame(f); }; f(); }
})();
