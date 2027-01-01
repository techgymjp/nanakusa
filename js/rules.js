import { CFG, FIRE, RECIPES, STIR, LUMP } from './config.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** 拍とのずれ → 出来。w は判定の広さの倍率 */
export function judge(diff, w = 1) {
  const d = Math.abs(diff) - 1e-9;
  return d <= CFG.fine * w ? 'fine' : d > CFG.coarse * w ? 'bad' : 'mid';
}
/** 一番近い拍の番号と、ずれ */
export function nearest(t, start, spb) { const i = Math.round((t - start) / spb); return { i, diff: t - start - i * spb }; }

/** 4回のずれから端末の遅れを出す。拍をまたぐずれも正しく平均する */
export function calibrate(diffs, spb) {
  let s = 0, c = 0;
  for (const d of diffs) { s += Math.sin(d / spb * 2 * Math.PI); c += Math.cos(d / spb * 2 * Math.PI); }
  const mean = Math.atan2(s, c) / (2 * Math.PI) * spb;
  const spread = Math.max(...diffs.map(d => { const e = d - mean; return Math.abs(e - Math.round(e / spb) * spb); })) * 2;
  return { offset: clamp(mean, CFG.offsetMin, CFG.offsetMax), spread };
}

/** 1杯の流れを作る。sections=区切り、notes=たたく（または押す）所。単位は拍 */
export function timeline(recipe) {
  const sections = [], notes = []; let b = 0;
  const sec = (type, len, k = 0) => { sections.push({ type, from: b, len, k }); b += len; }, fire = k => sec('fire', FIRE.beats, k);
  if (recipe === 'nana') CFG.slices.forEach((n, k) => { for (const i of CFG.chops[k]) notes.push({ b: b + i, k }); sec('chop', n, k); if (k % 2 && k < 6) fire(k >> 1); });
  if (recipe === 'azuki') for (let k = 0; k < 4; k++) { // 押して、のばして、離す
    for (const [i, d] of [[[0, 2], [4, 2], [8, 3]], [[0, 2], [4, 3], [8, 1], [10, 1]], [[0, 1], [2, 1], [4, 3], [8, 3]], [[0, 1], [2, 1], [4, 2], [8, 1], [10, 1]]][k]) notes.push({ b: b + i, dur: d, k });
    sec('grind', 12, k); if (k < 3) fire(k);
  }
  if (recipe === 'bubur') { // 先に炊き、椀によそってから、聞いた拍をまねて具をのせる
    for (let k = 0; k < 3; k++) fire(k); sec('ladle', 4);
    [[0, 1, 2, 3], [0, 1, 1.5, 2, 3], [0, .5, 1, 2, 3], [0, 1, 1.5, 2.5, 3], [0, .5, 1, 1.5, 2, 3], [0, .5, 1, 2, 2.5, 3]].forEach((p, k) => { for (const i of p) notes.push({ b: b + 4 + i, k, demo: b + i }); sec('top', 8, k); });
  }
  if (recipe === 'congee') for (let k = 0; k < 4; k++) { for (let i = 0; i < 12; i += 2) notes.push({ b: b + i, k, first: !i }); sec('stir', 12, k); if (k < 3) fire(k); }
  if (recipe === 'caldo') { let d = 0; for (let k = 0; k < 4; k++) { for (let i = 0; i < 12; i++) if (i % 4 !== 3) notes.push({ b: b + i, k, dir: d++ % 2 ? 1 : -1 }); sec('toss', 12, k); if (k < 3) fire(k); } }
  if (recipe === 'oats') for (let k = 0; k < 4; k++) { for (const i of [0, 2, 4, 5.5, 7, 9]) { const a = notes.length * 2.4, r = .3 + .55 * ((notes.length ** 2 * .37) % 1); notes.push({ b: b + i, k, x: Math.cos(a) * r, z: Math.sin(a) * r }); } sec('lump', 12, k); if (k < 3) fire(k); }
  return { sections, notes, total: b };
}

const within = (v, [a, b]) => v >= a && v <= b;
/** 混ぜ具合：ratio は目標の角度に対する割合 */
export const judgeStir = r => within(r, STIR.fine) ? 'fine' : within(r, STIR.mid) ? 'mid' : 'bad';
/** だまをつぶすまでの拍数 */
export const judgeLump = (b, w = 1) => b <= LUMP.fine * w ? 'fine' : b <= LUMP.mid * w ? 'mid' : 'bad';

/** 泡の動き。heat は火の強さ 0〜1 */
export function stepFoam(f, heat, t, dt, gust, seed = 0) {
  const wind = Math.sin(t * 1.9 + seed) * .7 + Math.sin(t * 3.7 + seed * 2) * .3;
  return Math.max(.02, f + (heat - FIRE.balance + wind * FIRE.gust * gust) * FIRE.rise * dt);
}

/** 秒数 → 色の落ち具合 0〜1 */
export const brown = (t, recipe = 'nana') => clamp((t - RECIPES[recipe].greenUntil) / RECIPES[recipe].fade, 0, 1);

const WHY = {
  nana: { early: 'early', late: 'late', coarse: 'coarse', fade: 'fade', uneven: 'uneven' },
  azuki: { early: 'pale', late: 'dark', coarse: 'lumpy', fade: 'dark', uneven: 'lumpy' },
  bubur: { early: 'soggy', late: 'soggy', coarse: 'off', fade: 'soggy', uneven: 'off' },
  congee: { early: 'stiff', late: 'stiff', coarse: 'grainy', fade: 'stiff', uneven: 'grainy' },
  caldo: { early: 'paleG', late: 'dark', coarse: 'burnt', fade: 'dark', uneven: 'burnt' },
  oats: { early: 'stiff', late: 'stiff', coarse: 'lumps', fade: 'stiff', uneven: 'lumps' },
};
/** 椀の出来。数字は画面に出さない。rice: { over: あふれた数, hold: ふちにいた割合 } */
export function verdict(t, cuts, recipe = 'nana', rice = { over: 0, hold: 1 }) {
  const n = cuts.length || 1, W = WHY[recipe];
  const fine = cuts.filter(c => c === 'fine').length / n, bad = cuts.filter(c => c === 'bad').length / n, why = [];
  if (t < RECIPES[recipe].softAt) why.push(W.early); else if (brown(t, recipe) > CFG.paleUntil) why.push(W.late);
  if (bad > CFG.coarseBad) why.push(W.coarse);
  if (rice.over >= 2) why.push('core');
  if (why.length) return { rank: 'fail', why };
  if (t > RECIPES[recipe].greenUntil) why.push(W.fade);
  if (fine < CFG.evenFine || bad > CFG.evenBad) why.push(W.uneven);
  if (rice.over) why.push('core'); else if (rice.hold < FIRE.good) why.push('thin');
  return { rank: why.length ? 'mid' : 'best', why };
}

/** 今日の一杯：世界中で同じ日付（UTC）なら同じ粥、同じ並び、同じ風。1月7日は七草粥 */
export function daily(date = new Date()) {
  const key = date.toISOString().slice(0, 10); let s = 2166136261; for (const c of key) s = Math.imul(s ^ c.charCodeAt(0), 16777619) >>> 0;
  const rnd = () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 1 >>> 0) / 2 ** 32, order = [0, 1, 2, 3, 4, 5, 6];
  const recipe = key.endsWith('01-07') ? 'nana' : Object.keys(RECIPES)[Math.floor(date.getTime() / 864e5) % 6];
  for (let i = 6; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return { key, recipe, order, seed: rnd() * 6.28 };
}
