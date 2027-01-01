// 質感づくり：米、葉、泡などの絵と凹凸を、読み込み中に計算して作る
import * as T from './three.min.js';
const R = Math.random, rr = (a, b) => a + R() * (b - a), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', { willReadFrequently: true }), w, h);
  const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
function data(px, w, h, srgb) {
  const t = new T.DataTexture(px, w, h); if (srgb) t.colorSpace = T.SRGBColorSpace;
  t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
/** 高さの表から、凹凸（法線）の絵を作る */
function normals(H, s, k) {
  const px = new Uint8Array(s * s * 4);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const a = (H[y * s + Math.min(s - 1, x + 1)] - H[y * s + Math.max(0, x - 1)]) * k, b = (H[Math.min(s - 1, y + 1) * s + x] - H[Math.max(0, y - 1) * s + x]) * k, l = 1 / Math.hypot(a, b, 1), o = (y * s + x) * 4;
    px[o] = (-a * l * .5 + .5) * 255; px[o + 1] = (-b * l * .5 + .5) * 255; px[o + 2] = (l * .5 + .5) * 255; px[o + 3] = 255;
  }
  return data(px, s, s, false);
}
function blob(H, s, cx, cy, a, b, ang, top, sq = 2) { // だ円の粒を置く
  const c = Math.cos(ang), n = Math.sin(ang), r = Math.ceil(Math.max(a, b)), x0 = Math.max(0, cx - r | 0), x1 = Math.min(s - 1, cx + r | 0), y0 = Math.max(0, cy - r | 0), y1 = Math.min(s - 1, cy + r | 0);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x - cx, dy = y - cy, u = (dx * c + dy * n) / a, v = (-dx * n + dy * c) / b, d = u * u + v * v; if (d >= 1) continue;
    const h = top - b * .9 + Math.sqrt(1 - d) * b * .9, i = y * s + x; if (h > H[i]) H[i] = h;
  }
}
/** 粥の表面。open=1 は花のように開いた米、0 は芯の残る細い米 */
export function rice(s, open) {
  const H = new Float32Array(s * s).fill(0), u = s / 1024, n = open ? 2700 : 3200;
  for (let i = 0; i < n; i++) {
    const x = R() * s, y = R() * s, a = R() * 6.3, top = (rr(0, 12) + Math.sin(x / s * 19 + Math.sin(y / s * 13) * 2) * 2.2 + Math.sin(y / s * 23 + x / s * 7) * 1.6) * u; // とろみの上に、まばらに顔を出す
    if (open) { // ふくらんで、端が割れた粒
      const l = rr(17, 25) * u, w = rr(10, 14) * u; blob(H, s, x, y, l, w, a, top);
      for (const q of [-1, 1]) if (R() < .4) { const b = a + q * .35; blob(H, s, x + Math.cos(b) * l * .6, y + Math.sin(b) * l * .6, l * .55, w * .8, b + .3 * q, top - 1.5 * u); }
    } else blob(H, s, x, y, rr(17, 21) * u, rr(5.5, 7) * u, a, top);
  }
  const level = (open ? 6.2 : 4.6) * u, px = new Uint8Array(s * s * 4);
  for (let i = 0; i < H.length; i++) {
    const wet = H[i] < level, k = clamp(H[i] / (15 * u)), m = clamp((H[i] - level) / (5 * u)), o = i * 4; // とろみの下の米は、うっすら見える
    px[o] = 236 + 14 * m + 5 * k; px[o + 1] = 230 + 16 * m + 7 * k; px[o + 2] = 211 + 24 * m + 14 * k; px[o + 3] = 255 * clamp(H[i] / (19 * u));
    if (wet) { H[i] = level * .88 + H[i] * .12; }
  }
  return { map: data(px, s, s, true), normal: normals(H, s, .5 / u * .9) };
}
export function foam(s) {
  const H = new Float32Array(s * s), px = new Uint8Array(s * s * 4);
  for (let i = 0; i < 3000; i++) { const r = rr(2, 7) * (R() < .07 ? 2.2 : 1) * s / 512; blob(H, s, R() * s, R() * s, r, r, 0, r * .9 + R()); }
  for (let i = 0; i < H.length; i++) { const k = clamp(H[i] / 9), o = i * 4; px[o] = 226 + 27 * k; px[o + 1] = 221 + 29 * k; px[o + 2] = 207 + 38 * k; px[o + 3] = 255; }
  return { map: data(px, s, s, true), normal: normals(H, s, .6) };
}
/** 焼き物のざらつき */
export function clay(s, a, b, rough) {
  const H = new Float32Array(s * s), A = new T.Color(a), B = new T.Color(b), px = new Uint8Array(s * s * 4), c = new T.Color();
  for (let i = 0; i < 900; i++) { const r = rr(2, 12); blob(H, s, R() * s, R() * s, r, r * .6, R() * 6, R() * rough); }
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const i = y * s + x; H[i] += R() * .35 + Math.sin(y * .55 + Math.sin(x * .03) * 2) * .25; c.lerpColors(A, B, clamp(.35 + Math.sin(y * .09 + Math.sin(x * .02) * 2) * .25 + R() * .35 - H[i] * .05)).convertLinearToSRGB(); px.set([c.r * 255, c.g * 255, c.b * 255, 255], i * 4); }
  const o = { map: data(px, s, s, true), normal: normals(H, s, .55) }; for (const t of Object.values(o)) t.wrapS = t.wrapT = T.RepeatWrapping; return o;
}
/** ろくろの目の代わりに、木目の細い影を入れた湯気 */
export const puff = () => canvasTex(128, 128, g => {
  for (let i = 0; i < 26; i++) { const x = 64 + rr(-26, 26), y = 64 + rr(-26, 26), r = rr(16, 36), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.09)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }
});

// ---- 葉の絵。1枚に8種を並べる。葉は左（根もと）から右（先）へ ----
const W = 512, HH = 256;
function blade(g, x, y, ang, len, wid, f, c, rib = '#c9dfa0') {
  g.save(); g.translate(x, y); g.rotate(ang);
  const N = 40, path = () => { g.beginPath(); g.moveTo(0, 0); for (let i = 0; i <= N; i++) g.lineTo(i / N * len, -f(i / N, 1) * wid); for (let i = N; i >= 0; i--) g.lineTo(i / N * len, f(i / N, -1) * wid); g.closePath(); };
  path(); const q = g.createLinearGradient(0, -wid, 0, wid); q.addColorStop(0, c[1]); q.addColorStop(.48, c[0]); q.addColorStop(.52, c[2]); q.addColorStop(1, c[1]); g.fillStyle = q; g.fill();
  g.save(); g.clip();
  for (let i = 0; i < len * wid / 60; i++) { g.globalAlpha = rr(.03, .13); g.fillStyle = R() < .5 ? '#123306' : '#d6f09a'; g.beginPath(); g.ellipse(R() * len, rr(-wid, wid), rr(1, 6), rr(1, 4), R() * 3, 0, 7); g.fill(); }
  g.strokeStyle = rib; g.lineCap = 'round';
  const nv = Math.max(4, len / 16 | 0);
  for (let i = 1; i < nv; i++) for (const s of [-1, 1]) { const a = i / nv * len, b = wid * f(i / nv, -s); g.globalAlpha = .32; g.lineWidth = Math.max(.7, wid * .025); g.beginPath(); g.moveTo(a, 0); g.quadraticCurveTo(a + b * .5, s * b * .35, a + b * .8, s * b); g.stroke(); g.globalAlpha = .22; g.strokeStyle = '#173a08'; g.beginPath(); g.moveTo(a + 2, s); g.quadraticCurveTo(a + b * .5 + 2, s * (b * .35 + 1.5), a + b * .8 + 2, s * b); g.stroke(); g.strokeStyle = rib; }
  g.restore();
  g.globalAlpha = .85; g.strokeStyle = rib; for (let i = 0; i < 8; i++) { g.lineWidth = Math.max(.8, wid * .1 * (1 - i / 8)); g.beginPath(); g.moveTo(len * i / 8, 0); g.lineTo(len * (i + 1) / 8 * .98, 0); g.stroke(); }
  g.globalAlpha = .35; g.strokeStyle = '#dcf2a8'; g.lineWidth = 1; path(); g.stroke();
  g.restore();
}
const stem = (g, pts, w, c) => { g.strokeStyle = c; g.lineCap = g.lineJoin = 'round'; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke(); g.globalAlpha = .4; g.strokeStyle = '#fff'; g.lineWidth = w * .3; g.stroke(); g.globalAlpha = 1; };
const ov = p => u => Math.sin(Math.PI * clamp(u) ** p), teeth = (fn, n, d) => u => { const v = fn(u); return v * (1 - d * ((u * n) % 1)); };
const G = { seri: ['#5da52c', '#3f8420', '#74bb3c'], naz: ['#56992f', '#37761d', '#6bb041'], gog: ['#a7bd86', '#88a067', '#bccf9c'], hak: ['#69b336', '#48912a', '#83c94e'], hot: ['#5fa63a', '#3f8526', '#79bd50'], kab: ['#4f9a2e', '#347a1c', '#66ae40'], dai: ['#478f2b', '#2c6c1a', '#5da53c'] };
const DRAW = [
  g => { // せり：羽のように分かれ、ふちがぎざぎざ
    stem(g, [[0, 128], [250, 128], [430, 128]], 8, '#9cc868');
    for (const [x, l] of [[120, 120], [235, 125], [335, 95]]) for (const s of [-1, 1]) { const a = s * 1.0, ex = x + Math.cos(a) * l * .35, ey = 128 + Math.sin(a) * l * .35; stem(g, [[x, 128], [ex, ey]], 5, '#9cc868'); blade(g, ex, ey, a * .9, l * .72, l * .27, teeth(ov(.72), 8, .3), G.seri); if (x < 300) blade(g, ex, ey, a * .15, l * .55, l * .2, teeth(ov(.72), 7, .3), G.seri); }
    blade(g, 395, 128, 0, 112, 42, teeth(ov(.7), 9, .28), G.seri);
  },
  g => { // なずな：深く切れこむ
    blade(g, 0, 128, 0, 505, 112, u => { const n = 10, q = (u * n) % 1, e = .2 + .8 * Math.sin(Math.PI * Math.min(1, u * .88)) ** .8; return u > .93 ? (1 - u) * 5 * .5 : e * (q < .62 ? .1 + .9 * (q / .62) ** 1.5 : .1 + .9 * Math.max(0, 1 - (q - .62) / .16)); }, G.naz, '#c3a0a8');
  },
  g => { // ごぎょう：白い綿毛の、へら形の葉と黄色いつぶ花
    stem(g, [[0, 128], [470, 128]], 10, '#c2cfa4'); for (let i = 0; i < 12; i++) blade(g, 20 + i * 36, 128, (i % 2 ? 1 : -1) * rr(.5, .75), rr(105, 130), 17, ov(1.6), G.gog, '#dbe5c6');
    for (let i = 0; i < 26; i++) { g.fillStyle = ['#e6c94c', '#f0dc74', '#c9a937'][i % 3]; g.beginPath(); g.arc(480 + rr(-24, 20), 128 + rr(-30, 30), rr(5, 9), 0, 7); g.fill(); }
    g.globalAlpha = .16; g.strokeStyle = '#fff'; g.lineWidth = 1; g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 1500; i++) { const x = R() * W, y = R() * HH; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rr(-7, 7), y + rr(-7, 7)); g.stroke(); } g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  },
  g => { // はこべら：小さな卵形の葉が向き合う、白い小花
    stem(g, [[0, 128], [160, 122], [330, 134], [480, 126]], 7, '#a8cf78'); for (let i = 0; i < 8; i++) for (const s of [-1, 1]) blade(g, 45 + i * 55, 128, s * rr(.75, 1.05), rr(76, 96), 27, ov(.75), G.hak); blade(g, 455, 128, 0, 55, 19, ov(.75), G.hak);
    for (const [x, y] of [[420, 70], [480, 170], [330, 210]]) for (let i = 0; i < 10; i++) { g.save(); g.translate(x, y); g.rotate(i * .628); g.fillStyle = '#fbfbf2'; g.beginPath(); g.ellipse(9, 0, 8, 2.6, 0, 0, 7); g.fill(); g.restore(); }
  },
  g => { // ほとけのざ（コオニタビラコ）：丸い裂片、先が大きい
    blade(g, 0, 128, 0, 505, 104, u => u > .72 ? Math.sin(Math.PI * (.18 + (u - .72) / .28 * .82)) * .92 : (.07 + (.3 + u * .8) * Math.max(0, Math.sin((u * 7 % 1) * Math.PI)) ** .7), G.hot, '#d3c0a8');
  },
  g => blade(g, 0, 128, 0, 508, 116, (u, s) => u < .3 ? .06 + .3 * Math.max(0, Math.sin(u * 40 + s)) * (u / .3) : ov(.9)((u - .22) / .78) * (.92 + .09 * Math.sin(u * 60 + s * 2)), G.kab, '#dcebc2'),
  g => blade(g, 0, 128, 0, 508, 112, (u, s) => u > .66 ? Math.sin(Math.PI * (.24 + (u - .66) / .34 * .76)) * (.96 + .06 * Math.sin(u * 70)) : .07 + (.34 + u * .7) * Math.max(0, Math.sin(((u * 8 + s * .08) % 1) * Math.PI)) ** .6, G.dai, '#e0ecca'),
  g => { // 左半分：白い根の肌　右半分：茎
    g.fillStyle = '#f5f2e6'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 260; i++) { g.globalAlpha = rr(.05, .2); g.strokeStyle = R() < .5 ? '#c9c2a6' : '#fff'; g.lineWidth = rr(.6, 2); const x = R() * 250; g.beginPath(); g.moveTo(x, R() * 256); g.lineTo(x + rr(-2, 2), R() * 256); g.stroke(); }
    g.globalAlpha = 1; g.fillStyle = '#a9cf74'; g.fillRect(256, 0, 256, 256); for (let i = 0; i < 160; i++) { g.globalAlpha = .18; g.strokeStyle = R() < .5 ? '#6f9f3e' : '#e3f3bf'; g.lineWidth = rr(1, 3); const y = R() * 256; g.beginPath(); g.moveTo(256, y); g.lineTo(512, y + rr(-3, 3)); g.stroke(); } g.globalAlpha = 1;
  },
];
export function atlas() {
  const w = W * 2, h = HH * 4, out = new Uint8Array(w * h * 4), c = document.createElement('canvas'); c.width = W; c.height = HH; const g = c.getContext('2d', { willReadFrequently: true });
  DRAW.forEach((d, k) => {
    g.globalAlpha = 1; g.clearRect(0, 0, W, HH); d(g); const q = g.getImageData(0, 0, W, HH).data, ox = k % 2 * W, oy = (k >> 1) * HH, e = [[78, 143, 44], [72, 128, 42], [150, 170, 118], [96, 165, 52], [84, 148, 54], [70, 133, 42], [62, 122, 40], [245, 242, 230]][k];
    for (let y = 0; y < HH; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, o = ((oy + y) * w + ox + x) * 4, a = q[i + 3] / 255; for (let j = 0; j < 3; j++) out[o + j] = q[i + j] * a + e[j] * (1 - a); out[o + 3] = q[i + 3]; } // ふちの外も緑で埋め、黒い線を防ぐ
  });
  return data(out, w, h, true);
}
/** 手本にする葉の絵 */
export function leafPicture(k) { const c = document.createElement('canvas'); c.width = W; c.height = HH; DRAW[k](c.getContext('2d')); return c.toDataURL(); }
/** 雪の粒のざらつき */
export function snowGrain(s) { const H = new Float32Array(s * s); for (let i = 0; i < s * s / 9; i++) { const r = rr(1, 3.2); blob(H, s, R() * s, R() * s, r, r, 0, r * .8 + R() * .8); } const t = normals(H, s, .55); t.wrapS = t.wrapT = T.RepeatWrapping; return t; }
/** かごの編み目 */
export const weave = () => canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#3c2815'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 16; x++) { const over = (x + y) % 2, c = rr(-12, 12), q = g.createLinearGradient(0, y * 16, 0, y * 16 + 16); q.addColorStop(0, '#6b4a28'); q.addColorStop(.4, over ? `rgb(${206 + c},${166 + c},${108 + c})` : `rgb(${160 + c},${120 + c},${72 + c})`); q.addColorStop(1, '#553a1f'); g.fillStyle = q; g.fillRect(x * 16 + (over ? -1 : 3), y * 16 + 1, over ? 18 : 10, 14); } });
/** k番の葉の絵の中の位置 */
export const cell = (k, u, v) => [(k % 2 + .004 + u * .992) / 2, ((k >> 1) + .01 + v * .98) / 4];
/** 切れはし：片側は包丁のまっすぐな切り口、片側は葉のぎざぎざ。葉脈つき（色はあとで掛ける） */
export const bitTex = () => canvasTex(256, 256, g => {
  const edge = () => { g.beginPath(); g.moveTo(34, 26); g.lineTo(214, 14); for (let i = 0; i <= 9; i++) { const a = -1.25 + i / 9 * 1.75, r = 118 * (i % 2 ? .84 : 1.02); g.lineTo(118 + Math.cos(a) * r, 128 + Math.sin(a) * r * 1.02); } g.lineTo(52, 236); g.lineTo(18, 140); g.closePath(); };
  edge(); const q = g.createLinearGradient(0, 0, 90, 256); q.addColorStop(0, '#dfeacf'); q.addColorStop(.5, '#f7fbe6'); q.addColorStop(.55, '#c5d5b0'); q.addColorStop(1, '#e4edd4'); g.fillStyle = q; g.fill(); g.save(); g.clip();
  for (let i = 0; i < 700; i++) { g.globalAlpha = rr(.06, .2); g.fillStyle = R() < .6 ? '#5f7f48' : '#fff'; g.beginPath(); g.ellipse(R() * 256, R() * 256, rr(1, 6), rr(1, 4), R() * 3, 0, 7); g.fill(); }
  const vein = (w, a, c, d) => { g.globalAlpha = a; g.strokeStyle = c; g.lineCap = 'round'; g.lineWidth = w * 2.2; g.beginPath(); g.moveTo(0, 150 + d); g.quadraticCurveTo(120, 128 + d, 256, 84 + d); g.stroke(); g.lineWidth = w; for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const x = 14 + i * 42, y = 148 - i * 11 + d; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 26, y + s * 30, x + 52, y + s * 92); g.stroke(); } };
  vein(5, .35, '#3f5f2c', 4); vein(3.4, .9, '#fffff0', 0); g.restore(); g.globalAlpha = .22; g.strokeStyle = '#6f8f58'; g.lineWidth = 3; edge(); g.stroke(); // 切り口は色が濃い
});
/** 窓の外：雪の里山。昼の色で描き、夜は色を掛けて暗くする */
export const outside = () => canvasTex(512, 384, (g, w, h) => {
  const q = g.createLinearGradient(0, 0, 0, h * .7); q.addColorStop(0, '#b9cfe8'); q.addColorStop(.7, '#fbe6cf'); q.addColorStop(1, '#ffd9b0'); g.fillStyle = q; g.fillRect(0, 0, w, h);
  const ridge = (y, a, c, f) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 4) g.lineTo(x, y - Math.abs(Math.sin(x * f + y)) * a - Math.sin(x * f * 3.3 + y) * a * .22 + R() * 1.5); g.lineTo(w, h); g.fill(); };
  ridge(235, 80, '#a9bdd3', .009); ridge(265, 50, '#8da3bb', .014);
  for (let i = 0; i < 90; i++) { const x = R() * w, y = 275 + R() * 22, t = rr(16, 36); g.fillStyle = ['#50647a', '#5d7288', '#45586c'][i % 3]; g.beginPath(); g.moveTo(x, y - t); g.lineTo(x + t * .3, y); g.lineTo(x - t * .3, y); g.fill(); g.fillStyle = 'rgba(245,249,255,.75)'; g.beginPath(); g.moveTo(x, y - t); g.lineTo(x + t * .16, y - t * .4); g.lineTo(x - t * .2, y - t * .45); g.fill(); }
  const s = g.createLinearGradient(0, 285, 0, h); s.addColorStop(0, '#f6f4f5'); s.addColorStop(1, '#cfdcec'); g.fillStyle = s; g.beginPath(); g.moveTo(0, 292); g.quadraticCurveTo(w * .3, 268, w * .55, 296); g.quadraticCurveTo(w * .8, 318, w, 284); g.lineTo(w, h); g.lineTo(0, h); g.fill();
});
export const flame = () => canvasTex(64, 128, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 64, 128); g.filter = 'blur(3px)'; for (const [w, h, c] of [[24, 112, '#a02c04'], [17, 86, '#f07a12'], [9, 54, '#ffd873']]) { g.fillStyle = c; g.beginPath(); g.moveTo(32, 124 - h); g.bezierCurveTo(32 + w * .4, 124 - h * .6, 32 + w, 124 - h * .35, 32 + w * .7, 122 - h * .08); g.quadraticCurveTo(32, 128, 32 - w * .7, 122 - h * .08); g.bezierCurveTo(32 - w, 124 - h * .35, 32 - w * .3, 124 - h * .55, 32, 124 - h); g.fill(); } });
