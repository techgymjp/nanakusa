import { CFG } from './config.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** 拍とのずれ → 切れはしの種類 */
export function judge(diff) {
  const d = Math.abs(diff);
  return d <= CFG.fine ? 'fine' : d > CFG.coarse ? 'bad' : 'mid';
}

/** 一番近い拍の番号と、ずれ */
export function nearest(t, start, spb) {
  const i = Math.round((t - start) / spb);
  return { i, diff: t - start - i * spb };
}

/** 4回のずれから端末の遅れを出す。拍をまたぐずれも正しく平均する */
export function calibrate(diffs, spb) {
  let s = 0, c = 0;
  for (const d of diffs) { s += Math.sin(d / spb * 2 * Math.PI); c += Math.cos(d / spb * 2 * Math.PI); }
  const mean = Math.atan2(s, c) / (2 * Math.PI) * spb;
  const spread = Math.max(...diffs.map(d => { const e = d - mean; return Math.abs(e - Math.round(e / spb) * spb); })) * 2;
  return { offset: clamp(mean, CFG.offsetMin, CFG.offsetMax), spread };
}

/** 放ってからの秒数 → 茶色さ 0〜1 */
export const brown = t => clamp((t - CFG.greenUntil) / CFG.fade, 0, 1);

/** 椀の出来。数字は画面に出さない */
export function verdict(t, cuts) {
  const n = cuts.length || 1;
  const fine = cuts.filter(c => c === 'fine').length / n, bad = cuts.filter(c => c === 'bad').length / n;
  const why = [];
  if (t < CFG.softAt) why.push('early');
  else if (brown(t) > CFG.paleUntil) why.push('late');
  if (bad > CFG.coarseBad) why.push('coarse');
  if (why.length) return { rank: 'fail', why };
  if (t > CFG.greenUntil) why.push('fade');
  if (fine < CFG.evenFine || bad > CFG.evenBad) why.push('uneven');
  return { rank: why.length ? 'mid' : 'best', why };
}
