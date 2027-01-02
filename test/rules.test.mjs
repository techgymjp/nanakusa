import test from 'node:test';
import assert from 'node:assert/strict';
import { CFG, FIRE, RECIPES } from '../js/config.js';
import { meadow, judgePull, judgeRoast, judgeRub, judgeTrace, judgeStir, judgeLump, judge, nearest, calibrate, brown, verdict, timeline, stepFoam, daily } from '../js/rules.js';
import { LANGS, KEYS } from '../tools/i18n.mjs';

test('刻み：0.064以内は細かい、0.12超は大きい', () => {
  assert.equal(judge(0.064), 'fine'); assert.equal(judge(-0.064), 'fine');
  assert.equal(judge(0.07), 'mid'); assert.equal(judge(0.12), 'mid'); assert.equal(judge(-0.121), 'bad');
});
test('刻みは全部で50回。たたく数は切れはしの数と一致し、型は区切りに収まる', () => {
  assert.equal(CFG.slices.reduce((a, b) => a + b), 50);
  CFG.chops.forEach((c, k) => { assert.equal(c.length, CFG.slices[k]); assert.ok(c.at(-1) < CFG.slices[k]); });
});
test('一番近い拍', () => {
  const r = nearest(10 + 0.6 * 3 - 0.05, 10, 0.6);
  assert.equal(r.i, 3); assert.ok(Math.abs(r.diff + 0.05) < 1e-9);
});
test('遅れの補正。拍の境目をまたいでも平均できる', () => {
  assert.ok(Math.abs(calibrate([0.1, 0.12, 0.08, 0.1], 0.6).offset - 0.1) < 1e-3);
  const r = calibrate([0.29, -0.29, 0.28, 0.27], 0.6);
  assert.ok(r.offset > 0.27); assert.ok(r.spread < 0.1);
  assert.ok(calibrate([0, 0.25, -0.2, 0.1], 0.6).spread > CFG.calSpread);
});
test('色：6秒まで最良、18秒で茶色', () => {
  assert.equal(brown(6), 0); assert.equal(brown(12), 0.5); assert.equal(brown(18), 1);
});
test('椀の出来', () => {
  const good = Array(50).fill('fine');
  assert.equal(verdict(4, good).rank, 'best');
  assert.deepEqual(verdict(1.9, good), { rank: 'fail', why: ['early'] });
  assert.deepEqual(verdict(15, good), { rank: 'fail', why: ['late'] });
  assert.deepEqual(verdict(7, good), { rank: 'mid', why: ['fade'] });
  assert.deepEqual(verdict(4, Array(50).fill('bad')), { rank: 'fail', why: ['coarse'] });
});
test('20言語に全部の文がそろう', () => {
  assert.equal(Object.keys(LANGS).length, 20);
  for (const [l, s] of Object.entries(LANGS)) for (const k of KEYS) assert.ok(s[k], `${l}.${k}`);
  assert.equal(LANGS.ja.fail, '今年も、草の味がします');
});

test('流れ：11の粥とも火加減が3回、拍が重ならない', () => {
  for (const r of Object.keys(RECIPES)) { const T = timeline(r); assert.equal(T.sections.filter(s => s.type === 'fire').length, 3); let end = 0; for (const s of T.sections) { assert.equal(s.from, end); end += s.len; } assert.equal(end, T.total);
    T.notes.forEach((n, i) => { const s = T.sections.find(q => n.b >= q.from && n.b < q.from + q.len); assert.notEqual(s.type, 'fire'); assert.ok(n.b + (n.dur || 0) <= s.from + s.len); if (i) assert.ok(n.b >= T.notes[i - 1].b + (T.notes[i - 1].dur || .5)); }); }
  assert.equal(timeline('nana').notes.length, 50);
  for (const r of Object.keys(RECIPES)) if (r !== 'bubur') timeline(r).sections.forEach((s, i, A) => { if (s.type === 'fire') { assert.equal(A[i + 1].type, 'ready'); assert.ok(A[i + 1].len >= 4); } }); // 火のあとは必ず数える
});
test('火加減：放っておくとあふれ、加減すればふちで止まる', () => {
  let f = FIRE.start, max = 0; for (let t = 0; t < 3.8; t += 1 / 60) { f = stepFoam(f, FIRE.heat, t, 1 / 60, 1); max = Math.max(max, f); } assert.ok(max > 1);
  for (let seed = 0; seed < 6; seed++) { f = FIRE.start; let h = FIRE.heat, on = 0, n = 0; for (let t = 0; t < 3.8; t += 1 / 60) { h += (Math.min(1, Math.max(0, .45 + (.86 - f) * 2)) - h) * .12; f = stepFoam(f, h, t, 1 / 60, 1.5, seed); assert.ok(f < 1); if (t > 1) { n++; on += f >= FIRE.band; } } assert.ok(on / n > FIRE.good, `seed ${seed} ${on / n}`); }
});
test('米：あふれは1回で惜しい、2回で失敗', () => {
  const g = Array(50).fill('fine'); assert.deepEqual(verdict(4, g, 'nana', { over: 1, hold: 1 }).why, ['core']); assert.equal(verdict(4, g, 'nana', { over: 2, hold: 1 }).rank, 'fail'); assert.deepEqual(verdict(4, g, 'nana', { over: 0, hold: .1 }).why, ['thin']);
  assert.equal(verdict(3, g, 'azuki').why[0], 'pale'); assert.equal(verdict(6, g, 'azuki').rank, 'best'); assert.equal(verdict(1, g, 'bubur').rank, 'best'); assert.equal(verdict(13, g, 'bubur').why[0], 'soggy');
});
test('今日の一杯：同じ日は同じ、1月7日は七草粥', () => {
  const a = daily(new Date(2027, 2, 4, 0, 5)), b = daily(new Date(2027, 2, 4, 23, 55)); assert.deepEqual(a, b); assert.deepEqual([...a.order].sort(), [0, 1, 2, 3, 4, 5, 6]);
  for (const h of [0, 7, 9, 23]) { const d = daily(new Date(2027, 0, 7, h)); assert.equal(d.recipe, 'nana'); assert.equal(d.key, '2027-01-07'); } assert.notEqual(daily(new Date(2027, 0, 8, 0, 1)).key, '2027-01-07'); assert.notEqual(daily(new Date(2027, 0, 6, 23, 59)).recipe, 'nana');
  assert.equal(new Set([1, 2, 3, 4, 5, 6].map(d => daily(new Date(2027, 1, d, 7)).recipe)).size, 6);
});
test('混ぜ具合と、だま', () => {
  assert.equal(judgeStir(1), 'fine'); assert.equal(judgeStir(.4), 'mid'); assert.equal(judgeStir(0), 'bad'); assert.equal(judgeStir(3), 'bad'); assert.equal(judgeStir(-1), 'bad');
  assert.equal(judgeLump(1), 'fine'); assert.equal(judgeLump(1.5), 'mid'); assert.equal(judgeLump(2.5), 'bad');
  const g = Array(24).fill('fine'); assert.equal(verdict(3, g, 'congee').rank, 'best'); assert.equal(verdict(1, g, 'caldo').why[0], 'paleG'); assert.equal(verdict(5, g, 'caldo').rank, 'best'); assert.equal(verdict(11, g, 'oats').why[0], 'stiff');
});
test('煎る、こする、なぞる', () => {
  assert.equal(judgeRoast(1), 'fine'); assert.equal(judgeRoast(.7), 'mid'); assert.equal(judgeRoast(1.5), 'bad'); assert.equal(judgeRub(1, 2), 'fine'); assert.equal(judgeRub(1, .1), 'bad'); assert.equal(judgeRub(0, 0), 'fine'); assert.equal(judgeRub(0, 2), 'bad'); assert.equal(judgeTrace(.1), 'fine'); assert.equal(judgeTrace(1), 'bad');
});
test('題名は言語ごとに、日本語だけ七草粥', () => { assert.equal(LANGS.ja.title, '七草粥'); for (const [l, s] of Object.entries(LANGS)) assert.ok(s.n1 && (l === 'ja' || s.title !== s.n1), l); });
test('米でない粥には、米の言葉を使わない', () => { const g = Array(24).fill('fine'); assert.deepEqual(verdict(1, g, 'polenta', { over: 2, hold: 1 }).why, ['boiled']); assert.deepEqual(verdict(1, g, 'uji', { over: 0, hold: 0 }).why, ['weak']); });
test('野原：七草が必ずそろい、草どうしは重ならない', () => {
  for (let n = 0; n < 200; n++) { const P = meadow(); for (let k = 0; k < 7; k++) assert.ok(P.some(p => p.kind === k)); for (const a of P) for (const b of P) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > .7); }
  assert.equal(judgePull(.1, .3), 'hold'); assert.equal(judgePull(.2, .3), 'free'); assert.equal(judgePull(.2, 3), 'slip');
});
test('草を摘む遊びには、どの言語にも注意がある', () => { for (const [l, s] of Object.entries(LANGS)) assert.ok(s.wild && s.b15, l); });
