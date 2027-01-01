import test from 'node:test';
import assert from 'node:assert/strict';
import { CFG } from '../js/config.js';
import { judge, nearest, calibrate, brown, verdict } from '../js/rules.js';
import { LANGS, KEYS } from '../tools/i18n.mjs';

test('刻み：0.08以内は細かい、0.15超は大きい', () => {
  assert.equal(judge(0.08), 'fine'); assert.equal(judge(-0.08), 'fine');
  assert.equal(judge(0.09), 'mid'); assert.equal(judge(0.15), 'mid'); assert.equal(judge(-0.151), 'bad');
});
test('拍数は30秒で50、七草の拍数と一致', () => {
  assert.equal(CFG.beats, CFG.bpm / 60 * 30);
  assert.equal(CFG.slices.reduce((a, b) => a + b), CFG.beats);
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
