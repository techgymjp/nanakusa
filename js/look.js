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

// ---- 葉と米の絵。葉は写真、米は立体を計算して描いたもの（作り方は tools/art） ----
const load = f => new Promise((ok, ng) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ng(Error(f)); i.src = new URL('../assets/tex/' + f, import.meta.url).href; });
const plain = (i, srgb, flip = true) => { const t = new T.CanvasTexture(i); if (srgb) t.colorSpace = T.SRGBColorSpace; t.flipY = flip; t.anisotropy = 4; t.needsUpdate = true; return t; };
const pixels = i => { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
const W = 768, HH = 384; let leafPx;
export async function pictures() {
  const [leaf, alpha, leafN, bits, r1, n1, r0, n0] = await Promise.all(['leaf.webp', 'leaf-a.webp', 'leaf-n.webp', 'bits.webp', 'rice1.webp', 'rice1-n.webp', 'rice0.webp', 'rice0-n.webp'].map(load));
  leafPx = pixels(leaf); const a = pixels(alpha), b = pixels(bits), out = new Uint8Array(leafPx.buffer); for (let i = 0; i < out.length; i += 4) out[i + 3] = a[i];
  const cut = new Uint8Array(b.length); for (let i = 0; i < b.length; i += 4) { cut[i] = cut[i + 1] = cut[i + 2] = b[i]; cut[i + 3] = b[i + 1]; } // 赤=明るさ、緑=形
  return { leaf: data(out, W * 2, HH * 4, true), leafN: plain(leafN, 0, false), bits: data(cut, bits.width, bits.height, true), rice: [[r0, n0], [r1, n1]].map(([c, n]) => ({ map: plain(c, 1), normal: plain(n) })) };
}
/** 手本にする葉の絵 */
export function leafPicture(k) { const c = document.createElement('canvas'); c.width = W; c.height = HH; const g = c.getContext('2d'), d = g.createImageData(W, HH), x = k % 2 * W, y = (k >> 1) * HH; for (let j = 0; j < HH; j++) d.data.set(leafPx.subarray(((y + j) * W * 2 + x) * 4, ((y + j) * W * 2 + x + W) * 4), j * W * 4); g.putImageData(d, 0, 0); return c.toDataURL(); }
/** 根菜の切り口：中心から外へ走る筋と、皮の下の輪 */
export const slice = () => canvasTex(128, 128, g => { g.fillStyle = '#efebdd'; g.fillRect(0, 0, 128, 128); g.translate(64, 64); for (let i = 0; i < 150; i++) { const a = R() * 6.283, r = rr(4, 40); g.globalAlpha = rr(.15, .5); g.strokeStyle = R() < .5 ? '#fff' : '#cfc9b4'; g.lineWidth = rr(.6, 2); g.beginPath(); g.moveTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(a + rr(-.06, .06)) * 56, Math.sin(a) * 56); g.stroke(); } for (const [r, w, c, o] of [[54, 3, '#bfb99f', .6], [60, 7, '#ffffff', .9]]) { g.globalAlpha = o; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); } });
/** 実や茎の肌：白に近いむら（色はあとで掛ける）。line=1 は縦の筋 */
export const skin = line => canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#eeeeea'; g.fillRect(0, 0, w, h); for (let i = 0; i < (line ? 220 : 420); i++) { g.globalAlpha = rr(.08, .3); g.fillStyle = R() < .5 ? '#ffffff' : '#b9b4a6'; g.beginPath(); if (line) g.rect(R() * w, -4, rr(.6, 2.4), h + 8); else g.ellipse(R() * w, R() * h, rr(1, 7), rr(.6, 3.5), R() * 3, 0, 7); g.fill(); } });
/** かごの編み目 */
export const weave = () => canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#3c2815'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 16; x++) { const over = (x + y) % 2, c = rr(-12, 12), q = g.createLinearGradient(0, y * 16, 0, y * 16 + 16); q.addColorStop(0, '#6b4a28'); q.addColorStop(.4, over ? `rgb(${206 + c},${166 + c},${108 + c})` : `rgb(${160 + c},${120 + c},${72 + c})`); q.addColorStop(1, '#553a1f'); g.fillStyle = q; g.fillRect(x * 16 + (over ? -1 : 3), y * 16 + 1, over ? 18 : 10, 14); } });
/** k番の葉の絵の中の位置 */
export const cell = (k, u, v) => [(k % 2 + .004 + u * .992) / 2, ((k >> 1) + .01 + v * .98) / 4];
/** 窓の外：雪の里山。昼の色で描き、夜は色を掛けて暗くする */
export const outside = () => canvasTex(512, 384, (g, w, h) => {
  const q = g.createLinearGradient(0, 0, 0, h * .7); q.addColorStop(0, '#b9cfe8'); q.addColorStop(.7, '#fbe6cf'); q.addColorStop(1, '#ffd9b0'); g.fillStyle = q; g.fillRect(0, 0, w, h);
  const ridge = (y, a, c, f) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 4) g.lineTo(x, y - Math.abs(Math.sin(x * f + y)) * a - Math.sin(x * f * 3.3 + y) * a * .22 + R() * 1.5); g.lineTo(w, h); g.fill(); };
  ridge(235, 80, '#a9bdd3', .009); ridge(265, 50, '#8da3bb', .014);
  for (let i = 0; i < 90; i++) { const x = R() * w, y = 275 + R() * 22, t = rr(16, 36); g.fillStyle = ['#50647a', '#5d7288', '#45586c'][i % 3]; g.beginPath(); g.moveTo(x, y - t); g.lineTo(x + t * .3, y); g.lineTo(x - t * .3, y); g.fill(); g.fillStyle = 'rgba(245,249,255,.75)'; g.beginPath(); g.moveTo(x, y - t); g.lineTo(x + t * .16, y - t * .4); g.lineTo(x - t * .2, y - t * .45); g.fill(); }
  const s = g.createLinearGradient(0, 285, 0, h); s.addColorStop(0, '#f6f4f5'); s.addColorStop(1, '#cfdcec'); g.fillStyle = s; g.beginPath(); g.moveTo(0, 292); g.quadraticCurveTo(w * .3, 268, w * .55, 296); g.quadraticCurveTo(w * .8, 318, w, 284); g.lineTo(w, h); g.lineTo(0, h); g.fill();
});
export const flame = () => canvasTex(64, 128, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 64, 128); g.filter = 'blur(3px)'; for (const [w, h, c] of [[24, 112, '#a02c04'], [17, 86, '#f07a12'], [9, 54, '#ffd873']]) { g.fillStyle = c; g.beginPath(); g.moveTo(32, 124 - h); g.bezierCurveTo(32 + w * .4, 124 - h * .6, 32 + w, 124 - h * .35, 32 + w * .7, 122 - h * .08); g.quadraticCurveTo(32, 128, 32 - w * .7, 122 - h * .08); g.bezierCurveTo(32 - w, 124 - h * .35, 32 - w * .3, 124 - h * .55, 32, 124 - h); g.fill(); } });
