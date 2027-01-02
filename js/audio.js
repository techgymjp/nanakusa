import { CFG } from './config.js';
import { timeline } from './rules.js';
// 音はすべて読み込み中に計算して作る（通信なし）。手拍子と木の音が中心。
const SR = 32000;
let ctx, out, buf = {};
const samples = [];   // 画面の時計 → 音の時計 の差

function render(sec, fn) { const a = new Float32Array(SR * sec | 0); for (let i = 0; i < a.length; i++) a[i] = fn(i / SR, i); return a; }
const noise = () => Math.random() * 2 - 1;
function band(a, f, q) { // バンドパス
  const w = 2 * Math.PI * f / SR, al = Math.sin(w) / 2 / q, a0 = 1 + al, b = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < a.length; i++) { const x = a[i], y = b * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; a[i] = y; }
  return a;
}
const mix = (...p) => { const a = new Float32Array(Math.max(...p.map(x => x[0].length))); for (const [s, g] of p) for (let i = 0; i < s.length; i++) a[i] += s[i] * g; return a; };
function norm(a, peak) { let m = 0; for (const v of a) m = Math.max(m, Math.abs(v)); for (let i = 0; i < a.length; i++) a[i] *= peak / m; return a; }
// 木：倍音でない3つの響き＋当たりの音
const wood = (f, d, click = .5) => mix(
  [render(d * 6, t => Math.sin(6.283 * f * t * (1 + .05 * Math.exp(-t * 90))) * Math.exp(-t / d)), 1],
  [render(d * 4, t => Math.sin(6.283 * f * 2.57 * t) * Math.exp(-t / d * 2.1)), .45],
  [render(d * 3, t => Math.sin(6.283 * f * 4.3 * t) * Math.exp(-t / d * 3.5)), .25],
  [band(render(.03, t => noise() * Math.exp(-t * 260)), 2600, .8), click * 2]);
const clap = () => band(render(.16, t => noise() * (Math.exp(-t * 400) + (t > .009 ? Math.exp(-(t - .009) * 400) : 0) + (t > .02 ? Math.exp(-(t - .02) * 38) : 0))), 1350, 1.1);

const TOOLS = [[262, .05], [524, .03], [350, .045], [700, .025], [196, .07], [880, .02], [440, .04]]; // 台所の7つの道具
const PATTERN = [[0, 2], [1, 3], [1.5, 3.5], [.5, 2.5], [0, 1.5, 3], [.5, 1, 2.5, 3], [0, .5, 1, 1.5, 2, 2.5, 3, 3.5]];
const hz = m => 440 * 2 ** ((m - 69) / 12);
// 箏：はじいた弦の計算（Karplus-Strong）
function koto(m) {
  const f = hz(m), N = SR / f, n = N | 0, fr = N - n, a = new Float32Array(SR * 1.5 | 0), d = new Float32Array(n + 2); let p = 0, lp = 0;
  for (let i = 0; i <= n + 1; i++) { lp += (noise() - lp) * .55; d[i] = lp; }
  const L = n + 1, g = .9965 - Math.max(0, m - 60) * .00006;
  for (let i = 0; i < a.length; i++) { const x = d[p], y = d[(p + 1) % L], z = (x * (1 - fr) + y * fr), v = (z * .62 + y * .38) * g; a[i] = x * Math.min(1, (a.length - i) / 3000); d[p] = v; p = (p + 1) % L; }
  return a;
}
// 笛：息の音と、ゆれ
const flute = m => { const f = hz(m), n = band(render(2.2, () => noise()), f * 2, 2.5); let ph = 0; return render(2.2, (t, i) => { ph += 6.283 * f * (1 + .006 * Math.sin(t * 32) * Math.min(1, t * 2.2) - .03 * Math.exp(-t * 34)) / SR; return (Math.sin(ph) + .34 * Math.sin(ph * 2) + .14 * Math.sin(ph * 3) + n[i] * .55) * Math.min(1, t * 16); }); };
// 青銅の鍵盤：うなりのある、倍音でない響き
const metal = m => { const f = hz(m); return render(2, t => (Math.sin(6.283 * f * t) + .7 * Math.sin(6.283 * f * 1.006 * t)) * Math.exp(-t * 2.2) + .35 * Math.sin(6.283 * f * 2.76 * t) * Math.exp(-t * 6) + .2 * Math.sin(6.283 * f * 5.4 * t) * Math.exp(-t * 14)); };
const BASE = { koto: [45, 50, 55, 60, 65, 70, 75, 80], flute: [67, 73, 79, 85], metal: [55, 62, 69, 76, 83] };
let music, echo, grindNode, boilNode;

export async function load() {
  const AC = window.AudioContext || window.webkitAudioContext;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  ctx = new AC({ latencyHint: 'interactive' });
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.connect(ctx.destination);
  out = ctx.createGain(); out.gain.value = .71; out.connect(comp);
  music = ctx.createGain(); music.gain.value = .67; music.connect(comp);
  echo = ctx.createDelay(.5); echo.delayTime.value = .19; const fb = ctx.createGain(), lp = ctx.createBiquadFilter(), wet = ctx.createGain(); fb.gain.value = .34; lp.frequency.value = 2100; wet.gain.value = .3; music.connect(echo); echo.connect(lp).connect(fb).connect(echo); lp.connect(wet).connect(comp);
  const make = {
    clap: () => norm(clap(), .42),
    fine: () => norm(mix([wood(392, .055, .9), 1], [band(render(.05, t => noise() * Math.exp(-t * 90)), 5200, .7), .9]), .9),
    mid: () => norm(wood(310, .06, .6), .8),
    bad: () => norm(wood(150, .1, .15), .8),
    ...Object.fromEntries(TOOLS.map(([f, d], i) => ['tool' + i, () => norm(wood(f, d, .3), .26)])),
    taiko: () => norm(render(.7, t => Math.sin(6.283 * (62 * t + 34 * (1 - Math.exp(-t * 26)) / 26)) * Math.exp(-t * 7) + noise() * .25 * Math.exp(-t * 160)), .75),
    ...Object.fromEntries(Object.entries(BASE).flatMap(([k, v]) => v.map(m => [k + m, () => norm({ koto, flute, metal }[k](m), k === 'flute' ? .3 : .5)]))),
    // 粥に落ちる：やわらかい粒の音と、木琴のようなひと重なり
    bloom: () => {
      const a = new Float32Array(SR * 2.4), add = (s, at, g) => { const o = at * SR | 0; for (let i = 0; i < s.length && o + i < a.length; i++) a[o + i] += s[i] * g; };
      for (let i = 0; i < 26; i++) { const f = 240 + Math.random() * 420; add(render(.09, t => Math.sin(6.283 * f * t * (1 + t * 5)) * Math.exp(-t * 45)), Math.random() ** 1.3 * .7, .16); }
      [62, 67, 69, 74, 79, 81, 86].forEach((m, i) => add(koto(m), .06 + i * .085, .5));
      add(band(render(1.5, t => noise() * Math.sin(Math.min(1, t / .5) * 1.57) * Math.exp(-t * 2.2)), 1800, .5), 0, .22);
      return norm(a, .8);
    },
    pour: () => norm(band(render(.7, t => noise() * Math.sin(t / .7 * 3.14) * (1 + .5 * Math.sin(t * 90))), 520, 1.2), .35),
    sigh: () => norm(band(render(1.3, t => noise() * Math.sin(Math.min(1, t / .25) * 1.57) * Math.exp(-Math.max(0, t - .25) * 3.2)), 720, 1.6), .5),
    low: () => norm(mix([wood(165, .12, .1), 1], [Float32Array.from([...new Float32Array(SR * .28 | 0), ...wood(124, .16, .1)]), 1]), .6),
    hiss: () => norm(band(render(1.1, t => noise() * Math.min(1, t * 30) * Math.exp(-t * 3.4)), 3800, .5), .5),
    drop: () => norm(mix([wood(520, .03, .8), .6], [band(render(.1, t => noise() * Math.exp(-t * 50)), 3000, .6), 1]), .6),
    // 雪をなでる、さくっという音。根が抜ける音
    snow: () => norm(band(render(.2, t => noise() * (.4 + .6 * Math.random() ** 3) * Math.sin(Math.min(1, t / .2) * 3.14)), 2400, .45), .3),
    root: () => norm(mix([band(render(.28, t => noise() * (Math.random() < .12 ? 2.5 : .35) * Math.exp(-t * 11)), 700, .6), 1], [render(.16, t => Math.sin(6.283 * (190 * t + 420 * t * t)) * Math.exp(-t * 26)), .5]), .6),
    grind: () => { const n = band(render(.48, () => noise()), 950, .9); return norm(n.map((v, i) => v * (.35 + .65 * Math.abs(Math.sin(i / n.length * 12.566)))), .5); },
    boil: () => { const a = new Float32Array(SR * 2); for (let k = 0; k < 90; k++) { const f = rnd(110, 330), o = Math.random() * a.length | 0, d = rnd(25, 60); for (let i = 0; i < SR * .12; i++) a[(o + i) % a.length] += Math.sin(6.283 * f * i / SR * (1 + i / SR * 6)) * Math.exp(-i / SR * d) * Math.min(1, i / 60); } return norm(a, .5); },
  };
  for (const k in make) {
    const a = make[k](), b = ctx.createBuffer(1, a.length, SR);
    b.getChannelData(0).set(a); buf[k] = b;
    await new Promise(r => setTimeout(r)); // 画面を止めない
  }
  const loop = name => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[name]; s.loop = true; g.gain.value = 0; s.connect(g).connect(out); s.start(); return g.gain; };
  grindNode = loop('grind'); boilNode = loop('boil');
}
const rnd = (a, b) => a + Math.random() * (b - a);
export const grind = on => grindNode.setTargetAtTime(on ? .8 : 0, ctx.currentTime, .025);
export const boil = v => boilNode.setTargetAtTime(v, ctx.currentTime, .08);

export const unlock = () => { samples.length = 0; return ctx.resume().catch(() => {}); };
export const pause = () => { samples.length = 0; ctx?.suspend().catch(() => {}); };
export const running = () => ctx.state === 'running';
export const latency = () => Math.min(.3, ctx.outputLatency || ctx.baseLatency || 0);

export function play(name, at = 0, gain = 1) {
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = buf[name]; g.gain.value = gain; s.connect(g).connect(out); s.start(at);
}

// currentTime は飛び飛びに進むので、最近の値のうち一番進んだものを使ってならす
export function tick() { if (ctx.state !== 'running') return; samples.push(ctx.currentTime - performance.now() / 1000); if (samples.length > 90) samples.shift(); }
export const timeAt = ms => samples.length ? Math.max(...samples) + ms / 1000 : ctx.currentTime;
export const now = () => timeAt(performance.now());

/** 音楽の1音。beat は次の拍からのずれ（拍） */
function tone(inst, m, at, gain, len) {
  if (inst === 'taiko') { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf.taiko; g.gain.value = gain; s.connect(g).connect(music); s.start(Math.max(at, 0)); return; }
  const b = BASE[inst].reduce((x, y) => Math.abs(y - m) < Math.abs(x - m) ? y : x), s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = buf[inst + b]; s.playbackRate.value = 2 ** ((m - b) / 12); g.gain.setValueAtTime(gain, Math.max(at, 0)); s.connect(g).connect(music); s.start(Math.max(at, 0));
  if (inst === 'flute') { g.gain.setValueAtTime(gain, at + len * .8); g.gain.linearRampToValueAtTime(0, at + len + .06); s.stop(at + len + .1); }
}

// ---- 曲（このゲームのために書いたもの）----
// 七草：7拍でひと節。箏だけで始まり、節ごとに音が増える。[拍, 高さ, 長さ]
const N_ROOT = [[50, 57], [50, 57], [55, 62], [52, 59], [50, 57], [55, 62], [50, 57]];
const N_ARP = [[62, 69, 74, 69, 71, 69, 67, 62, 69, 74, 76, 74, 71, 69], [62, 69, 74, 69, 71, 74, 76, 74, 71, 69, 67, 69, 71, 69], [67, 74, 79, 74, 76, 74, 71, 67, 74, 79, 81, 79, 76, 74], [64, 71, 76, 71, 74, 71, 69, 64, 71, 76, 74, 71, 69, 67], [62, 69, 74, 76, 74, 69, 67, 69, 74, 79, 76, 74, 71, 69], [67, 71, 74, 79, 76, 74, 71, 74, 79, 83, 81, 79, 76, 79], [74, 69, 74, 76, 79, 76, 74, 79, 81, 83, 81, 79, 76, 79, 81, 86]];
const N_TUNE = [[], [[0, 74, 1], [1, 76, .5], [1.5, 79, .5], [2, 81, 1.5], [3.5, 79, .5], [4, 76, 1], [5, 74, 1.8]], [[0, 79, 1], [1, 81, .5], [1.5, 83, .5], [2, 81, 1], [3, 79, 1], [4, 76, 1], [5, 79, 1.8]], [[0, 83, 1.5], [1.5, 81, .5], [2, 79, 1], [3, 76, 1], [4, 79, .5], [4.5, 76, .5], [5, 74, 1.8]],
  [[0, 74, .5], [.5, 76, .5], [1, 79, 1], [2, 81, 1], [3, 83, 1], [4, 86, 1.5], [5.5, 83, 1.3]], [[0, 86, 1], [1, 83, .5], [1.5, 81, .5], [2, 79, 1], [3, 81, 1], [4, 83, .5], [4.5, 81, .5], [5, 79, 1.8]], [[0, 81, .5], [.5, 83, .5], [1, 86, 1], [2, 83, 1], [3, 81, 1], [4, 79, .5], [4.5, 81, .5], [5, 83, 1], [6, 81, .5], [6.5, 79, .5], [7, 86, .5]]];
// 小豆：低めの落ち着いた節。12拍でひとまとまり
const A_ARP = [57, 64, 69, 64, 60, 67, 72, 67], A_TUNE = [[[4, 76, 1.5], [5.5, 74, .5], [6, 72, 1], [7, 69, 1], [8, 72, 2], [10, 74, 1.8]], [[0, 76, 2], [2, 79, 1], [3, 76, 1], [4, 74, 1.5], [5.5, 72, .5], [6, 69, 2], [8, 72, 1], [9, 74, 1], [10, 69, 1.8]], [[0, 81, 1.5], [1.5, 79, .5], [2, 76, 2], [4, 79, 1], [5, 76, 1], [6, 74, 2], [8, 76, 1], [9, 74, 1], [10, 72, 1.8]], [[0, 76, 1], [1, 79, 1], [2, 81, 2], [4, 84, 1.5], [5.5, 81, .5], [6, 79, 2], [8, 76, 1], [9, 72, 1], [10, 69, 1.5]]];
// 広東・カルド・オートミール：4拍ずつの分散和音、低音、節ごとの旋律
const SONG = {
  congee: { arp: [[62, 66, 69, 74, 78, 74, 69, 66], [59, 62, 66, 71, 74, 71, 66, 62], [64, 69, 71, 76, 78, 76, 71, 69]], bass: [50, 47, 45], g: .34,
    tune: [[[4, 78, 1.5], [5.5, 76, .5], [6, 74, 2], [8, 71, 1], [9, 74, 1], [10, 76, 1.8]], [[0, 81, 2], [2, 78, 1], [3, 76, 1], [4, 74, 2], [6, 71, 2], [8, 76, 2], [10, 74, 1.8]], [[0, 83, 1], [1, 81, 1], [2, 78, 2], [4, 81, 1.5], [5.5, 78, .5], [6, 76, 2], [8, 74, 1], [9, 76, 1], [10, 69, 1.8]], [[0, 86, 2], [2, 83, 1], [3, 81, 1], [4, 78, 2], [6, 81, 2], [8, 78, 1], [9, 76, 1], [10, 74, 1.5]]] },
  caldo: { arp: [[60, 64, 67, 72, 67, 64, 72, 67], [65, 69, 72, 77, 72, 69, 77, 72], [67, 71, 74, 77, 74, 71, 67, 71]], bass: [48, 53, 55], g: .36, clave: [0, 1.5, 3],
    tune: [[[4, 72, .5], [4.5, 74, .5], [5, 76, 1], [6, 79, 1.5], [8, 77, 1], [9, 76, .5], [9.5, 74, .5], [10, 71, 1.5]], [[0, 76, 1], [1, 79, .5], [1.5, 76, 1], [3, 72, 1], [4, 77, 1], [5, 81, .5], [5.5, 77, 1], [8, 79, 1], [9, 77, 1], [10, 74, 1.5]], [[0, 84, 1], [1, 83, .5], [1.5, 79, 1.5], [4, 81, 1], [5, 79, .5], [5.5, 77, 1.5], [8, 79, .5], [8.5, 81, .5], [9, 83, 1], [10, 79, 1.5]], [[0, 84, .5], [.5, 83, .5], [1, 84, 1], [2, 79, 2], [4, 81, .5], [4.5, 79, .5], [5, 81, 1], [6, 77, 2], [8, 83, 1], [9, 81, 1], [10, 84, 1.5]]] },
  // ホバク：ゆったりした5音。鍵は長短（長い・短い）のはずみ
  hobak: { arp: [[55, 62, 67, 69, 74, 69, 67, 62], [57, 64, 69, 72, 76, 72, 69, 64], [52, 59, 64, 67, 71, 67, 64, 59]], bass: [43, 45, 40], g: .36, drum: [0, 1.5, 2, 3.5],
    tune: [[[4, 79, 1.5], [5.5, 81, .5], [6, 76, 2], [8, 74, 1], [9, 76, 1], [10, 79, 1.8]], [[0, 81, 1.5], [1.5, 84, .5], [2, 81, 2], [4, 79, 1], [5, 76, 1], [6, 74, 2], [8, 76, 1.5], [9.5, 74, .5], [10, 71, 1.8]], [[0, 86, 2], [2, 84, 1], [3, 81, 1], [4, 84, 1.5], [5.5, 81, .5], [6, 79, 2], [8, 76, 1], [9, 79, 1], [10, 83, 1.8]], [[0, 79, 1], [1, 81, 1], [2, 84, 2], [4, 86, 1.5], [5.5, 84, .5], [6, 81, 2], [8, 79, 1], [9, 76, 1], [10, 79, 1.5]]] },
  // カーシャ：短調。つま弾きの細かい音
  kasha: { arp: [[57, 69, 64, 69, 60, 69, 64, 69], [62, 69, 65, 69, 62, 74, 65, 69], [52, 68, 64, 71, 59, 68, 64, 71]], bass: [45, 50, 40], g: .36, drum: [0, 2],
    tune: [[[4, 74, 1], [5, 77, 1], [6, 76, .5], [6.5, 74, .5], [7, 72, 1], [8, 71, 1], [9, 76, 1], [10, 68, 1.8]], [[0, 69, 1], [1, 72, .5], [1.5, 76, .5], [2, 81, 2], [4, 77, 1], [5, 74, 1], [6, 77, 1], [7, 81, 1], [8, 80, 1], [9, 76, 1], [10, 71, 1.8]], [[0, 84, 1], [1, 83, .5], [1.5, 81, .5], [2, 76, 2], [4, 81, 1], [5, 79, .5], [5.5, 77, .5], [6, 74, 2], [8, 76, .5], [8.5, 77, .5], [9, 76, 1], [10, 80, 1.8]], [[0, 81, .5], [.5, 83, .5], [1, 84, 1], [2, 81, 1], [3, 76, 1], [4, 86, 1], [5, 84, .5], [5.5, 81, .5], [6, 77, 2], [8, 80, 1], [9, 83, 1], [10, 81, 1.5]]] },
  // ウジ：こする間は太鼓が走り、休みの間は止まる（下の beat）
  uji: { arp: [[60, 67, 72, 76, 67, 72, 76, 79], [57, 64, 69, 72, 64, 69, 72, 76], [55, 62, 67, 71, 62, 67, 71, 74]], bass: [48, 45, 43], g: .34, drum: [], tune: [] },
  // ポレンタ：ゆれる長調
  polenta: { arp: [[55, 67, 71, 67, 74, 71, 67, 71], [60, 67, 72, 67, 76, 72, 67, 72], [50, 66, 69, 66, 72, 69, 66, 69]], bass: [43, 48, 50], g: .34, drum: [0, 1, 2, 3],
    tune: [[[4, 79, 1], [5, 76, 1], [6, 84, 1.5], [7.5, 83, .5], [8, 81, 1], [9, 78, 1], [10, 81, 1.8]], [[0, 83, 1.5], [1.5, 86, .5], [2, 83, 1], [3, 79, 1], [4, 84, 1.5], [5.5, 83, .5], [6, 79, 2], [8, 78, 1], [9, 81, 1], [10, 74, 1.8]], [[0, 74, .5], [.5, 79, .5], [1, 83, 1], [2, 86, 2], [4, 88, 1], [5, 86, .5], [5.5, 84, .5], [6, 79, 2], [8, 81, 1], [9, 84, 1], [10, 78, 1.8]], [[0, 86, 1], [1, 83, 1], [2, 79, 1], [3, 83, 1], [4, 84, .5], [4.5, 86, .5], [5, 84, 1], [6, 79, 2], [8, 81, 1], [9, 78, 1], [10, 79, 1.5]]] },
  oats: { arp: [[62, 69, 74, 69, 78, 74, 69, 74], [60, 67, 72, 67, 76, 72, 67, 72], [62, 69, 74, 69, 78, 76, 74, 69]], bass: [50, 48, 50], g: .3, drum: [0, .5, 1, 2, 2.5, 3],
    tune: [[[4, 79, .5], [4.5, 76, .5], [5, 72, 1], [6, 76, 1], [7, 79, 1], [8, 78, .5], [8.5, 76, .5], [9, 74, 2.5]], [[0, 74, .5], [.5, 78, .5], [1, 81, 1], [2, 78, .5], [2.5, 81, .5], [3, 78, 1], [4, 79, .5], [4.5, 76, .5], [5, 79, 1], [6, 84, 1], [7, 79, 1], [8, 78, .5], [8.5, 79, .5], [9, 81, 2]], [[0, 86, 1], [1, 81, .5], [1.5, 78, .5], [2, 81, 1], [3, 86, 1], [4, 84, .5], [4.5, 83, .5], [5, 84, 1], [6, 79, 2], [8, 81, .5], [8.5, 79, .5], [9, 78, 1], [10, 76, 1]], [[0, 86, .5], [.5, 84, .5], [1, 81, 1], [2, 84, .5], [2.5, 81, .5], [3, 79, 1], [4, 76, .5], [4.5, 79, .5], [5, 84, 1], [6, 79, 1], [7, 76, 1], [8, 78, .5], [8.5, 76, .5], [9, 74, 2]]] },
};
// キチュリ：3・2・2 の7つ割り。半拍ずつ数える
const KH = [[62, 69, 74, 66, 69, 67, 69], [60, 67, 72, 64, 67, 69, 72]], KH_T = [[[7, 78, 3], [10, 76, 2], [12, 74, 2], [14, 79, 3], [17, 78, 2], [19, 76, 2], [21, 74, 6]], [[0, 74, 3], [3, 78, 2], [5, 81, 2], [7, 79, 3], [10, 78, 4], [14, 76, 3], [17, 79, 2], [19, 76, 2], [21, 74, 3], [24, 69, 4]], [[0, 81, 3], [3, 83, 2], [5, 86, 2], [7, 84, 3], [10, 81, 4], [14, 83, 3], [17, 81, 2], [19, 78, 2], [21, 79, 3], [24, 76, 4]], [[0, 86, 3], [3, 84, 2], [5, 83, 2], [7, 84, 1], [8, 83, 1], [9, 81, 1], [10, 79, 4], [14, 81, 3], [17, 78, 2], [19, 79, 2], [21, 81, 3], [24, 86, 3]]];
// ブブル：青銅の鍵盤の、からみ合う細かい音
const B_A = [72, 76, 79, 76, 81, 79, 76, 74], B_B = [60, 67, 64, 69];

/** 始まりの合図。太鼓のあと、同じ高さの音を3つ：3・2・1 */
export function count(p, at) { play('clap', at, p ? 1 : .6); if (p) { tone('koto', 74, at, .8, .4); play('tool1', at, 1.6); } else tone('taiko', 0, at, .5, .4); }
/** 1拍ぶんの伴奏。sec=区切り、p=その中の拍、level=進み具合(0〜6) */
const UJI = [0, 1, 2, 3].map(k => timeline('uji').notes.filter(n => n.k === k).map(n => n.go));
export function beat(recipe, sec, p, at, spb, level, last) {
  const on = (i, m, d, g, l = 1) => tone(i, m, at + d * spb, g, l * spb);
  if (sec.type === 'ready') { count(p, at); return; }
  if (p === 0 && sec.type !== 'fire') on('taiko', 0, 0, .8); // 型の一拍目は、太鼓で知らせる
  if (sec.type === 'chop') { for (const q of CFG.chops[sec.k]) if (Math.floor(q) === p) play('clap', at + (q - p) * spb, q === p ? .95 : .55); } // 手本の手拍子：トトトン
  else if (sec.type === 'tala') { for (const q of [0, 1]) { const c = (p * 2 + q) % 7; if (c === 0 || c === 3 || c === 5) play('clap', at + q * spb / 2, c ? .6 : 1); } }
  else play('clap', at, p % 4 === 0 ? .9 : .5);
  if (sec.type === 'fire') { // 火加減：太鼓が詰めて、落ち着かない
    on('taiko', 0, 0, .5 + p * .05); on('taiko', 0, .5, .28 + p * .04); if (p > 4) { on('taiko', 0, .25, .25); on('taiko', 0, .75, .25); }
    const r = recipe === 'azuki' ? [57, 60, 64, 62] : recipe === 'bubur' ? [60, 64, 67, 64] : [62, 64, 67, 69], i = recipe === 'bubur' ? 'metal' : 'koto';
    for (const q of [0, .5]) on(i, r[(p * 2 + q * 2) % 4] + (p >= 4 ? 12 : 0), q, .34 + p * .03); return;
  }
  if (last) { on('taiko', 0, 0, .9); return; }
  for (let k = 0; k < Math.min(level, 7); k++) for (const q of PATTERN[k]) if (Math.floor(q) === p % 4) play('tool' + k, at + (q - p % 4) * spb, .7);
  if (recipe === 'nana') {
    const k = sec.k; for (const q of [0, 1]) on('koto', N_ARP[k][p * 2 + q], q / 2, .36); if (p === 0 || p === 4) on('koto', N_ROOT[k][p ? 1 : 0], 0, .62);
    for (const [q, m, l] of N_TUNE[k]) if (Math.floor(q) === p) on('flute', m, q - p, .5, l); if (k > 1 && p % 4 === 0) on('taiko', 0, 0, .55); if (k > 3 && p % 4 === 2) on('taiko', 0, .5, .35);
  } else if (recipe === 'azuki') {
    for (const q of [0, 1]) on('koto', A_ARP[(p * 2 + q) % 8] + (p >= 8 ? 2 * (q ? 0 : 0) : 0), q / 2, .36); if (p % 4 === 0) { on('koto', [45, 48, 50][p / 4 % 3], 0, .7); on('taiko', 0, 0, .5); }
    for (const [q, m, l] of A_TUNE[sec.k] || []) if (Math.floor(q) === p) on('flute', m, q - p, .45, l);
  } else if (recipe === 'khichdi') {
    for (const q of [0, 1]) { const h = p * 2 + q, c = h % 7, r = (h / 7 | 0) % 2; on('koto', KH[r][c], q / 2, .36); if (!c) { on('koto', r ? 48 : 50, q / 2, .7); on('taiko', 0, q / 2, .6); } if (c === 3 || c === 5) on('taiko', 0, q / 2, .34); for (const [x, m, l] of KH_T[sec.k] || []) if (x === h) on('flute', m, q / 2, .45, l / 2); }
  } else if (SONG[recipe]) {
    if (sec.type === 'rub') { const go = UJI[sec.k]?.[p >> 1]; if (!go) { if (p % 2 === 0) on('koto', 48, 0, .5); return; } for (let q = 0; q < 4; q++) on('taiko', 0, q / 4, q % 2 ? .22 : .42); on('flute', [79, 76, 74, 81, 79, 84][(p + sec.k * 2) % 6], 0, .4, .9); }
    const s = SONG[recipe], bar = p >> 2; for (const q of [0, 1]) on('koto', s.arp[bar][(p % 4) * 2 + q], q / 2, s.g); if (p % 4 === 0) on('koto', s.bass[bar], 0, .7);
    for (const q of s.drum || [0, 2.5]) if (Math.floor(q) === p % 4) on('taiko', 0, q % 1, q ? .3 : .55); for (const q of s.clave || []) if (Math.floor(q) === p % 4) play('tool1', at + (q % 1) * spb, 1.4);
    for (const [q, m, l] of s.tune[sec.k] || []) if (Math.floor(q) === p) on('flute', m, q - p, .45, l);
  } else {
    const k = sec.k, sh = [0, 2, 0, -3, 2, 0][k] || 0; for (let q = 0; q < 4; q++) if (q % 2 === 0 || k > 1) on('metal', B_A[(p * 4 + q) % 8] + sh, q / 4, q % 2 ? .13 : .22); if (p % 2 === 0) on('metal', B_B[(p / 2 + k) % 4], 0, .34); if (p === 0) on('metal', 55, 0, .6); if (p % 4 === 0 || p % 4 === 2) on('taiko', 0, p % 4 ? .5 : 0, .5);
  }
}
/** 放つ直前に、音楽を消す */
export function hush(at) { const g = music.gain; g.cancelScheduledValues(0); g.setValueAtTime(.67, at); g.linearRampToValueAtTime(0, at + .22); }
export function musicOn(sec = .3) { const g = music.gain; g.cancelScheduledValues(0); g.setTargetAtTime(.67, ctx.currentTime, sec); }
export function musicOff(sec = .1) { const g = music.gain; g.cancelScheduledValues(0); g.setTargetAtTime(0, ctx.currentTime, sec); }

// 題名と出来上がりで流れる、ゆっくりした曲。16拍で一回り
const CALM = [[0, 'koto', 50], [0, 'koto', 62], [1, 'koto', 69], [1.5, 'koto', 71], [2, 'koto', 74], [3, 'koto', 69], [4, 'koto', 55], [4, 'koto', 67], [5, 'koto', 74], [5.5, 'koto', 76], [6, 'koto', 79], [7, 'koto', 74], [8, 'koto', 52], [8, 'koto', 64], [9, 'koto', 71], [9.5, 'koto', 74], [10, 'koto', 76], [11, 'koto', 71], [12, 'koto', 50], [12, 'koto', 62], [12.5, 'koto', 69], [13, 'koto', 74], [14, 'koto', 67], [15, 'koto', 69]];
const CALM_T = [[[0, 81, 3], [3, 79, 1], [4, 76, 2.5], [8, 74, 2], [10, 76, 1], [11, 79, 1], [12, 74, 3]], [], [[0, 74, 2], [2, 76, 1], [3, 79, 1], [4, 83, 3], [8, 81, 2], [10, 79, 1], [11, 76, 1], [12, 74, 3.5]], []];
let calmAt = 0, calmI = 0, calmOn = false;
export function calm(on) { if (on && !calmOn) { calmAt = 0; calmI = 0; musicOn(.6); } calmOn = on; }
export function calmTick() {
  if (!calmOn || ctx.state !== 'running') return; const spb = .78, t = ctx.currentTime; if (!calmAt || calmAt < t - 1) calmAt = t + .15;
  while (calmAt < t + .3) { const i = calmI % 16, r = (calmI >> 4) % 4; for (const [b, k, m] of CALM) if (Math.floor(b) === i) tone(k, m, calmAt + (b - i) * spb, .5, 1); for (const [b, m, l] of CALM_T[r]) if (Math.floor(b) === i) tone('flute', m, calmAt + (b - i) * spb, .42, l * spb); calmI++; calmAt += spb; }
}
