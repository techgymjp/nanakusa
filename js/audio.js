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

export async function load() {
  const AC = window.AudioContext || window.webkitAudioContext;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  ctx = new AC({ latencyHint: 'interactive' });
  const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
  out = ctx.createGain(); out.gain.value = .9; out.connect(comp);
  const make = {
    clap: () => norm(clap(), .5),
    fine: () => norm(mix([wood(392, .055, .9), 1], [band(render(.05, t => noise() * Math.exp(-t * 90)), 5200, .7), .9]), .9),
    mid: () => norm(wood(310, .06, .6), .8),
    bad: () => norm(wood(150, .1, .15), .8),
    ...Object.fromEntries(TOOLS.map(([f, d], i) => ['tool' + i, () => norm(wood(f, d, .3), .3)])),
    // 粥に落ちる：やわらかい粒の音と、木琴のようなひと重なり
    bloom: () => {
      const a = new Float32Array(SR * 2.4), add = (s, at, g) => { const o = at * SR | 0; for (let i = 0; i < s.length && o + i < a.length; i++) a[o + i] += s[i] * g; };
      for (let i = 0; i < 26; i++) { const f = 240 + Math.random() * 420; add(render(.09, t => Math.sin(6.283 * f * t * (1 + t * 5)) * Math.exp(-t * 45)), Math.random() ** 1.3 * .7, .16); }
      [262, 330, 392, 524, 660, 784, 1048].forEach((f, i) => add(wood(f, .28, .04), .06 + i * .085, .32));
      add(band(render(1.5, t => noise() * Math.sin(Math.min(1, t / .5) * 1.57) * Math.exp(-t * 2.2)), 1800, .5), 0, .22);
      return norm(a, .8);
    },
    pour: () => norm(band(render(.7, t => noise() * Math.sin(t / .7 * 3.14) * (1 + .5 * Math.sin(t * 90))), 520, 1.2), .35),
    sigh: () => norm(band(render(1.3, t => noise() * Math.sin(Math.min(1, t / .25) * 1.57) * Math.exp(-Math.max(0, t - .25) * 3.2)), 720, 1.6), .5),
    low: () => norm(mix([wood(165, .12, .1), 1], [Float32Array.from([...new Float32Array(SR * .28 | 0), ...wood(124, .16, .1)]), 1]), .6),
  };
  for (const k in make) {
    const a = make[k](), b = ctx.createBuffer(1, a.length, SR);
    b.getChannelData(0).set(a); buf[k] = b;
    await new Promise(r => setTimeout(r)); // 画面を止めない
  }
}

export const unlock = () => { samples.length = 0; return ctx.resume().catch(() => {}); };
export const pause = () => { samples.length = 0; ctx?.suspend().catch(() => {}); };
export const running = () => ctx.state === 'running';
export const latency = () => Math.min(.3, ctx.outputLatency || ctx.baseLatency || 0);

export function play(name, at = 0, gain = 1) {
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = buf[name]; g.gain.value = gain; s.connect(g).connect(out); s.start(at);
}

// currentTime は飛び飛びに進むので、最近の値のうち一番進んだものを使ってならす
export function tick() { samples.push(ctx.currentTime - performance.now() / 1000); if (samples.length > 90) samples.shift(); }
export const timeAt = ms => samples.length ? Math.max(...samples) + ms / 1000 : ctx.currentTime;
export const now = () => timeAt(performance.now());

/** 1拍ぶんの伴奏。level は鳴っている道具の数 */
export function beat(i, at, spb, level, last) {
  play('clap', at, i % 4 === 0 ? .9 : .55);
  if (last) return; // 放つ前の静けさのため、最後の拍は余韻を残さない
  const b = i % 4;
  for (let k = 0; k < level; k++) for (const p of PATTERN[k]) if (Math.floor(p) === b) play('tool' + k, at + (p - b) * spb, .75);
}
