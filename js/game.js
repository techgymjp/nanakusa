import { CFG, FIRE, LUMP, TOSS, MASH, ROAST, RUB, RECIPES } from './config.js';
import { judge, nearest, calibrate, timeline, stepFoam, judgeStir, judgeLump, judgeRoast, judgeRub, judgeTrace, eight, verdict, daily } from './rules.js';
import * as snd from './audio.js';
import { createScene } from './scene.js';
import { createField } from './field.js';
import { Ads, hooks } from './ads.js';

const $ = id => document.getElementById(id), D = JSON.parse($('data').textContent), t = D.t;
const pc = matchMedia('(hover:hover) and (pointer:fine)').matches, stage = $('stage');
const store = { get(k) { try { return localStorage.getItem('nanakusa.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('nanakusa.' + k, v); } catch {} } };
// パソコンの操作は、パソコンで開いた時だけ遊び方に足す
if (pc) { const p = document.createElement('p'); p.textContent = t.pc; $('snd').after(p); }

const PAGE = ''; // アプリでは、ページの名前（index.html）まで書く。scripts/build-web.js が入れる
const plugin = name => window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins?.[name] : null;
let sc, view = v => { document.body.dataset.view = v; Ads.setBanner(['title', 'guide', 'pause', 'result'].includes(v)); };
const hint = s => { $('hint').firstElementChild.textContent = s; }, swipe = on => { $('swipe').className = on ? 'on' : ''; };
// 結果の文は「。」「、」のあとで改行する
const setLine = s => $('line').replaceChildren(...s.split(/(?<=[。！？、])/).map(x => { const e = document.createElement('span'); e.textContent = x; return e; }));
const NAME = { nana: t.n1, azuki: t.n2, bubur: t.n3, congee: t.n4, caldo: t.n5, oats: t.n6, hobak: t.n7, kasha: t.n8, uji: t.n9, khichdi: t.n10, polenta: t.n11, gather: t.n12 }, LINE = { nana: [t.best, t.fail], azuki: [t.bestA, t.failA], bubur: [t.bestB, t.failB], congee: [t.best4, t.failB], caldo: [t.best5, t.failB], oats: [t.best6, t.failB], hobak: [t.best7, t.failB], kasha: [t.best8, t.failB], uji: [t.best9, t.failB], khichdi: [t.best10, t.failB], polenta: [t.best11, t.failB] };
const POUR = { nana: t.pour, azuki: t.pourA, caldo: t.pourG, kasha: t.pourG, khichdi: t.pourG }, SERVE = { nana: t.serve, azuki: t.serveA, caldo: t.serveG, congee: t.serveC, oats: t.serveC, hobak: t.serveC, kasha: t.serveC, uji: t.serveC, khichdi: t.serveG, polenta: t.serveC };
const HINT = { grind: t.grind, stir: t.stir, lump: t.lump, toss: t.toss, top: t.top, mash: t.mash, roast: t.roast, rub: t.rub, tala: t.tala, eight: t.eight };
const IN_POT = ['congee', 'oats', 'uji', 'polenta', 'hobak'], POTSIDE = ['stir', 'lump', 'mash', 'rub', 'eight'], FREE = ['congee', 'oats', 'uji', 'polenta', 'kasha']; // 拍をたたかない粥は、遅れの調整をしない
let phase = 'idle', game = { recipe: 'nana' }, spb = 60 / CFG.bpm, tl, start = 0, next = 0, ni = 0, si = -1, held = null, cuts = [], taps = [], calUntil = 0, offset = 0, served = 0, timers = [], rice, fire = null, photo = null, lumps = [], flick = null, turn = { a: null, sum: 0 }, shown = 0, pan = null;
let field = null, paused = false, redos = 0;
const later = (s, f) => timers.push({ s, f });

// ---- 草を摘む ----
function gather() {
  game = { recipe: 'gather' }; timers = []; paused = false; redos = 0; grab = held = fire = photo = null; snd.unlock(); snd.musicOff(.1); later(.3, () => snd.calm(true));
  field ||= createField(sc, (e, k, pic) => {
    if (e === 'want') { $('leaf').src = pic; $('leafName').textContent = D.herbs[k]; hint(k ? '' : t.seek); }
    if (e === 'snow') { snd.play('snow'); if ($('hint').textContent !== t.seek) hint(''); } if (e === 'hold') { snd.play('tool2', 0, 1.2); hint(t.pull); } if (e === 'let') hint(t.pull); if (e === 'other') snd.play('tool4', 0, .9);
    if (e === 'slip') { snd.play('snow', 0, .8); hint(t.slip); } if (e === 'free') { snd.play('root'); hint(''); } if (e === 'basket') snd.play('fine', 0, .45);
    if (e === 'done') { setLine(t.full); $('why').textContent = t.wild; $('again').textContent = t.cook; snd.play('bloom', 0, .7); phase = 'result'; view('result'); document.body.dataset.mode = 'gather'; later(.5, makePhoto); $('again').focus({ preventScroll: true }); }
  });
  phase = 'gather'; $('dots').className = $('strip').className = $('sway').className = ''; swipe(0); document.body.dataset.mode = 'gather'; $('redo').className = ''; view('play'); field.start();
}
function leaveField() { document.body.dataset.mode = ''; $('again').textContent = t.again; }

function begin(g = game) {
  leaveField(); if (g.recipe === 'gather') g = { recipe: 'nana' };
  game = g; tl = timeline(g.recipe); rice = { over: 0, hold: 0, n: 0, time: 0 };
  snd.calm(false); snd.musicOff(.06); snd.unlock(); sc.reset(g.recipe, g.order); sc.S.total = tl.notes.length; sc.setMode('chop'); sc.view('play'); view('play');
  paused = false; redos = 0; cuts = []; taps = []; timers = []; start = next = ni = calUntil = 0; si = -1; held = fire = photo = null; snd.grind(0); snd.boil(0);
  makeLane(); phase = 'cal'; hint(t.cal); dots(0); $('dots').className = 'on'; $('redo').className = $('strip').className = ''; swipe(0);
  lumps = []; flick = pan = null; shown = 0; turn = { a: null, sum: 0 };
  if (g.recipe === 'nana') sc.showHerb(0);
  if (IN_POT.includes(g.recipe)) { sc.view('stir'); sc.S.stirring = true; }
  if (FREE.includes(g.recipe)) { calUntil = 4; $('dots').className = ''; hint(HINT[tl.sections[0].type]); }
}
const dots = n => [...$('dots').children].forEach((e, i) => e.className = i < n ? 'full' : '');

// ---- 拍と音楽 ----
function schedule() {
  snd.calmTick();
  if (!snd.running() || (phase !== 'cal' && phase !== 'play')) return;
  const now = snd.now(); if (!start) { start = now + .9; next = 0; }
  while (start + next * spb < now + .25) {
    const at = start + next * spb;
    if (phase === 'cal') {
      if (calUntil && next >= calUntil) { start = at; next = 0; phase = 'play'; snd.musicOn(.01); later(Math.max(0, at - now - .15), () => { $('dots').className = ''; }); continue; }
      if (calUntil && next >= calUntil - 4) snd.count(next - calUntil + 4, at); else snd.play('clap', at, next % 4 ? .6 : 1);
    } else {
      if (next >= tl.total) return;
      const s = tl.sections.find(q => next < q.from + q.len), last = next === tl.total - 1, prog = tl.sections.indexOf(s) / tl.sections.length;
      snd.beat(game.recipe, s, next - s.from, at, spb, game.recipe === 'nana' ? s.k : game.recipe === 'bubur' && s.type === 'top' ? 1 : prog * 6 | 0, last); if (last) snd.hush(at + spb * .5);
      for (const n of tl.notes) if (n.demo !== undefined && Math.floor(n.demo) === next) snd.play('tool3', at + (n.demo - next) * spb, 3);
    }
    next++;
  }
}
setInterval(schedule, 60);

// ---- 区切り ----
const beatNow = () => (snd.now() - snd.latency() - start) / spb;
function sections() {
  const b = beatNow(), q = tl.sections[si + 1]; if (q?.type === 'ready') { if (b >= q.from - 1.6) enter(tl.sections[si + 2], si += 2); } else if (q && b >= q.from - (q.type === 'fire' ? .3 : tl.sections[si]?.type === 'fire' ? 1.6 : q.type === 'chop' ? 1.2 : .35)) enter(q, ++si);
  strip(b);
}
function enter(s) {
  if (fire) endFire();
  sc.S.mark = null; sc.S.stirring = POTSIDE.includes(s.type); turn = { a: null, sum: 0 }; flick = finger && s.type === 'toss' ? { min: finger.x, max: finger.x, x: finger.x, ms: 0, last: 0 } : null; // 指を置いたままでも、次の動きに引きつぐ
  grab = !finger ? null : s.type === 'fire' ? { x: finger.x, h: FIRE.heat } : s.type === 'roast' ? { roast: 1 } : POTSIDE.includes(s.type) && s.type !== 'mash' ? { free: 1 } : s.type === 'toss' ? { toss: 1 } : null; if (grab?.free) stirTo(finger.x, finger.y);
  if (s.type === 'fire') { const k = s.k; sc.view('fire', .5); sc.S.foam = FIRE.start; sc.S.heat = FIRE.heat; fire = { s, over: 0, t: 0, in: 0, seed: (game.seed || Math.random() * 6) + k * 2.1, gust: 1 + k * .25 }; hint(t.fire); $('sway').className = 'on'; return; }
  if (sc.S.view === 'fire') sc.view(POTSIDE.includes(s.type) ? 'stir' : 'play', .6);
  if (s.type === 'chop') { sc.showHerb(s.k); hint(D.herbs[sc.S.order[s.k]]); }
  if (HINT[s.type]) hint(HINT[s.type]);
  if (s.type === 'toss') sc.ingredient(s.k);
  if (s.type === 'ladle') { hint(''); sc.view('play', .4); sc.showBowl(); later(.35, () => { sc.serve(-1); snd.play('pour', snd.now() + .5); }); }
  if (s.type === 'top') { sc.S.sector = s.k; }
}
function endFire() { snd.boil(0); $('sway').className = ''; const held = fire.in / Math.max(.1, fire.t); rice.n++; rice.hold += held; if (!fire.over) sc.S.tOpen = Math.min(1, sc.S.tOpen + .1 + .2 * Math.min(1, held / FIRE.good)); fire = null; }
function burn(dt) {
  const S = sc.S, b = beatNow() - fire.s.from; if (b < 0) return;
  if (b > FIRE.play) { S.foam *= Math.exp(-dt * 5); S.heat += (.35 - S.heat) * Math.min(1, dt * 5); snd.boil(0); return; }
  if (fire.out > 0) { fire.out -= dt; S.foam *= Math.exp(-dt * 4); if (fire.out <= 0) { S.lit = 1; S.heat = .6; S.foam = .3; } return; }
  S.foam = stepFoam(S.foam, S.heat, rice.time += dt, dt, fire.gust, fire.seed); snd.boil(.15 + Math.min(1, S.foam) * .75);
  if (b * spb > 1) { fire.t += dt; if (S.foam >= FIRE.band && S.foam <= 1) fire.in += dt; }
  fire.hot = S.foam > 1 ? (fire.hot || 0) + dt : 0;
  if (fire.hot > FIRE.over) { rice.over++; fire.over++; fire.hot = 0; fire.out = .8; S.lit = 0; S.tOpen = 0; snd.play('hiss'); }
}
/** 拍の帯：止まっている白い線へ、印が右から流れてくる。線に重なった時が拍 */
const LANES = ['chop', 'grind', 'top', 'toss', 'rub', 'tala'], STEP = 19, LINE_X = 22; // 1拍の幅と、線の場所（帯の幅に対する%）
let lane = [];
function makeLane() {
  const track = $('track'), add = (b, cls, txt = '') => { const e = document.createElement('i'); e.className = cls; e.textContent = txt; e.style.left = LINE_X + b * STEP + '%'; track.append(e); return e; };
  track.textContent = ''; lane = []; let k = -1;
  tl.sections.forEach((s, i) => { if (LANES.includes(s.type) && (!i || tl.sections[i - 1].type === 'ready')) for (const n of [3, 2, 1]) add(s.from - n, 'count', n); });
  tl.notes.forEach((n, i) => {
    const s = tl.sections.find(q => n.b < q.from + q.len); if (!LANES.includes(s.type) || n.go === 0) return; const first = n.k !== k ? ' first' : ''; k = n.k;
    if (n.demo !== undefined) add(n.demo, s.type + ' demo' + first); const e = lane[i] = add(n.b, s.type + first + (n.dir ? n.dir > 0 ? ' r' : ' l' : '')); if (n.dur) e.style.width = n.dur * STEP - 2 + '%';
  });
}
function strip(b) {
  const s = tl.sections[Math.max(0, si)], on = !fire && LANES.includes(s?.type) && b < s.from + s.len; $('strip').className = on ? 'on' : ''; if (on) $('track').style.transform = `translate3d(${-b * STEP}%,0,0)`;
}

// ---- たたく・押す ----
const when = n => start + n.b * spb, gap = i => tl.notes[i + 1] ? (tl.notes[i + 1].b - tl.notes[i].b) * spb / 2 : .3;
const worse = (a, b) => ['fine', 'mid', 'bad'][Math.max(['fine', 'mid', 'bad'].indexOf(a), ['fine', 'mid', 'bad'].indexOf(b))];
function done(i, g) { cuts.push(g); if (lane[i]) lane[i].classList.add(g === 'bad' ? 'miss' : 'hit'); sc.note(g, tl.notes[i], i); if (cuts.length === tl.notes.length) hush(); }
function tap(ms) {
  const at = snd.timeAt(ms);
  if (phase === 'cal') {
    sc.chop(); sc.S.hold = true; later(.12, () => { sc.S.hold = false; }); snd.play('mid'); if (!start || calUntil) return;
    taps.push(nearest(at, start, spb).diff); const last = taps.slice(-CFG.calTaps); dots(Math.min(CFG.calTaps, taps.length)); if (last.length < CFG.calTaps) return;
    const r = calibrate(last, spb); if (r.spread <= CFG.calSpread || taps.length >= CFG.calMaxTaps) { offset = r.offset; calUntil = Math.ceil((next + 4) / 4) * 4; const q = tl.sections[0]; hint(q.type === 'chop' ? D.herbs[sc.S.order[0]] : HINT[q.type] || ''); } return;
  }
  if (phase !== 'play' || fire || held || ['caldo', ...FREE].includes(game.recipe)) return;
  if (game.recipe !== 'hobak') strike(at);
}
/** かぼちゃ：場所と拍の両方が合った時だけ、つぶれる */
function mash(x, y, ms) {
  const [px, pz] = sc.potPoint(x, y), at = snd.timeAt(ms) - offset; sc.spoonTo(px, pz); sc.S.spoonHit = .12; let i = -1, best = .3;
  for (let j = ni; j < tl.notes.length && j < ni + 3; j++) { const n = tl.notes[j], d = Math.abs(at - when(n)); if (d < best && Math.hypot(px - n.x, pz - n.z) < MASH.reach) { best = d; i = j; } }
  if (i < 0) return snd.play('bad', 0, .25); const g = judge(best); while (ni < i) done(ni++, 'bad'); ni = i + 1; snd.play(g === 'bad' ? 'bad' : 'drop'); if (g === 'fine') snd.play('fine', 0, .4); done(i, g);
}
/** 一番近い拍に、たたいた（払った）結果をつける */
function strike(at, w = 1) {
  let i = ni; while (i + 1 < tl.notes.length && Math.abs(at - offset - when(tl.notes[i + 1])) < Math.abs(at - offset - when(tl.notes[i]))) i++;
  const n = tl.notes[i], diff = n ? at - offset - when(n) : 9, before = tl.notes[i - 1]; if (before && at - offset - when(before) < Math.min(-diff, .2)) { sc.chop(); return; } // 速い連打の余分な1回で、次の拍をつぶさない
  if (game.recipe === 'nana' || Math.abs(diff) < .32) sc.chop();
  if (Math.abs(diff) > .32) { if (tl.sections[si]?.type === 'chop' && beatNow() > tl.sections[si].from) snd.play('bad', 0, .5); return; } // 同じ拍を2回たたいても、よくならない
  const g = judge(diff, w); while (ni < i) done(ni, 'bad'), ni++; ni = i + 1;
  if (n.dur) { held = { i, g }; sc.S.hold = true; snd.grind(1); snd.play(g === 'bad' ? 'bad' : 'mid', 0, .5); return; }
  if (game.recipe === 'caldo') { snd.play('hiss', 0, g === 'bad' ? .2 : .5); snd.play(g === 'bad' ? 'bad' : 'drop', 0, .6); } else snd.play((game.recipe === 'bubur' || game.recipe === 'khichdi') && g !== 'bad' ? 'drop' : g); if (game.recipe === 'khichdi') snd.play('hiss', 0, .3); done(i, g);
}
function lift(ms) {
  if (grab?.roast && pan?.r > .05) roasted();
  if (!held) return; const { i, g } = held, n = tl.notes[i], d = snd.timeAt(ms) - offset - start - (n.b + n.dur) * spb; held = null; sc.S.hold = false; snd.grind(0);
  const r = worse(g, judge(d, 1.3)); if (r !== 'bad') snd.play('fine', 0, .35); done(i, r);
}
/** そばの実：押している間だけ火が通る。きつね色で離す */
function roasted() { const g = judgeRoast(pan.r), i = pan.i; pan = null; snd.play(g === 'bad' ? 'bad' : 'fine'); snd.play('hiss', 0, .25); ni = i + 1; done(i, g); }
function roasting(dt) {
  const b = beatNow(), n = tl.notes[ni]; if (!pan && n && b > n.b - .3) { pan = { i: ni, r: 0 }; sc.grains(ni); snd.play('drop', 0, .7); }
  if (!pan) return fire || snd.boil(0); const q = tl.notes[pan.i]; if (grab?.roast && b > q.b) { pan.r += dt / (q.T * spb); sc.roast(pan.r); snd.boil(.2 + pan.r * .3); } else if (!fire) snd.boil(0);
  if (pan.r >= ROAST.burn || b > q.b + q.slot) { if (pan.r >= ROAST.burn) grab = null; roasted(); }
}
/** 鍋の中を混ぜる粥 */
function potWork(dt) {
  const b = beatNow(), N = tl.notes, s = tl.sections[si];
  if (game.recipe === 'congee') {
    sc.S.mark = s?.type === 'stir' && b < s.from + s.len - .2 ? [Math.cos((b - s.from) / 4 * Math.PI * 2 - 1.57) * .78, Math.sin((b - s.from) / 4 * Math.PI * 2 - 1.57) * .78] : null;
    sc.S.spin *= Math.exp(-dt * 3); while (phase === 'play' && ni < N.length && b > N[ni].b + 2) { const g = N[ni].first && turn.sum > .5 ? 'fine' : judgeStir(turn.sum / Math.PI); turn.sum = 0; if (g === 'bad') snd.play('bad', 0, .35); done(ni++, g); }
  } else if (game.recipe === 'uji') { // 太鼓の間だけこする
    const n = N[ni]; if (n && b < n.b + RUB.grace) turn.d = 0; while (phase === 'play' && ni < N.length && b > N[ni].b + 1.95) { const q = N[ni], g = judgeRub(q.go, turn.d || 0); turn.d = 0; snd.play(g === 'bad' ? 'bad' : q.go ? 'drop' : 'mid', 0, .35); done(ni++, g); }
  } else if (game.recipe === 'polenta') { // 8の字の光をなぞる
    const on = s?.type === 'eight' && b >= s.from - .3 && b < s.from + s.len - .1, m = on ? eight(Math.max(0, b - s.from), s.k) : null, n = N[ni]; sc.S.mark = m;
    if (n && b < n.b + (n.first ? .8 : .1)) turn.e = turn.w = 0; else if (m) { turn.e = (turn.e || 0) + (turn.a ? Math.hypot(sc.S.sx - m[0], sc.S.sz - m[1]) : 1.2) * dt; turn.w = (turn.w || 0) + dt; }
    while (phase === 'play' && ni < N.length && b > N[ni].b + 1.95) { const g = judgeTrace(turn.w ? turn.e / turn.w : 9); turn.e = turn.w = 0; snd.play(g === 'bad' ? 'bad' : 'drop', 0, .35); done(ni++, g); }
  } else {
    while (ni < N.length && b > N[ni].b) { sc.lump(ni, N[ni]); lumps.push(ni++); snd.play('tool4', 0, 1.6); }
    for (const i of lumps.slice()) { const n = N[i], age = b - n.b, hit = turn.a && Math.hypot(sc.S.sx - n.x, sc.S.sz - n.z) < LUMP.reach; if (!hit && age < LUMP.life) continue; lumps.splice(lumps.indexOf(i), 1); const g = hit ? judgeLump(age) : 'bad'; snd.play(hit ? 'drop' : 'bad', 0, hit ? 1 : .4); done(i, g); if (phase !== 'play') break; }
  }
  snd.grind(0); if (sc.S.stirring && !fire && turn.v > .2) snd.boil(.22); else if (!fire) snd.boil(0); turn.v = (turn.v || 0) * Math.exp(-dt * 5);
}
function stirTo(x, y) {
  const [px, pz] = sc.potPoint(x, y), a = Math.atan2(pz, px); if (turn.a) { let d = a - turn.a.a; d -= Math.round(d / 6.2832) * 6.2832; turn.d = (turn.d || 0) + Math.hypot(px - turn.a.x, pz - turn.a.z); if (Math.hypot(px, pz) > .2) { turn.sum += d; sc.S.spin += d * 1.2; } turn.v = Math.min(2, (turn.v || 0) + Math.hypot(px - turn.a.x, pz - turn.a.z)); } turn.a = { a, x: px, z: pz }; sc.spoonTo(px, pz);
}
/** 左右に払う：向きが変わってから、少し動いた時を1回と数える */
function sweep(x, ms) {
  if (!flick) { flick = { min: x, max: x, x, ms, last: 0 }; return; } const f = flick; if (ms - f.ms > 250) { f.min = f.max = f.x; f.last = 0; } f.x = x; f.ms = ms; // 指が止まったあとは、どちら向きでも新しい1回
  f.min = Math.min(f.min, x); f.max = Math.max(f.max, x);
  const dir = x - f.min > TOSS.px && f.last !== 1 ? 1 : f.max - x > TOSS.px && f.last !== -1 ? -1 : 0; if (!dir) return;
  f.last = dir; f.min = f.max = x; if (phase === 'play' && !fire && tl.sections[si]?.type === 'toss') strike(snd.timeAt(ms) - .03, TOSS.window);
}
function misses(dt) {
  if (game.recipe === 'kasha') return roasting(dt);
  if (FREE.includes(game.recipe)) return potWork(dt);
  if (game.recipe === 'hobak') { const b = beatNow(), N = tl.notes; while (shown < N.length && b > N[shown].b - 2) { sc.chunk(shown, N[shown]); shown++; } const n = N[ni]; sc.S.mark = n && !fire && b > n.b - 2 ? [n.x, n.z] : null; if (n) sc.S.markK = 1.15 + Math.max(0, n.b - b) * .7; } // 輪が縮みきった時が拍
  const now = snd.now() - offset;
  if (held && now > start + (tl.notes[held.i].b + tl.notes[held.i].dur) * spb + .3) { lift(performance.now()); }
  while (phase === 'play' && ni < tl.notes.length && now > when(tl.notes[ni]) + Math.min(.3, gap(ni))) { const i = ni++; done(i, 'bad'); }
}

// ---- 放つ前は、音が消える ----
function hush() {
  phase = 'hush'; hint(''); $('strip').className = ''; sc.S.sector = -1; snd.boil(0);
  if (game.recipe === 'bubur') return later(.7, () => { sc.krupukIn(); snd.play('drop'); phase = 'present'; hint(t.serveB); swipe(1); });
  if (IN_POT.includes(game.recipe)) { sc.S.stirring = false; sc.S.markK = 1; sc.S.mark = null; grab = null; return later(.6, () => { sc.settle(); sc.view('play', .7); sc.showBowl(); snd.play('bloom'); phase = 'serve'; hint(SERVE[game.recipe]); swipe(1); }); }
  later(.85, () => { phase = 'pour'; grab = null; sc.setMode('pour'); hint(POUR[game.recipe]); swipe(1); });
}
function pour() {
  phase = 'green'; hint(''); swipe(0); sc.release(); snd.play('bloom', snd.now() + .4);
  later(.95, () => { sc.showBowl(); phase = 'serve'; });
  later(1.9, () => { if (phase === 'serve') { hint(SERVE[game.recipe]); swipe(1); } });
}
function serve() {
  const b = game.recipe === 'bubur'; served = Math.max(0, b ? sc.S.kr : sc.S.soak); phase = 'served'; hint(''); swipe(0);
  if (b) { sc.S.frozen = served; sc.S.sent = true; sc.setDrag(0); later(.25, () => sc.view('bowl')); } else { sc.serve(served); snd.play('pour', snd.now() + .55); }
  later(b ? 1.6 : 2.4, missed() ? offer : finish);
}
/** よそう瞬間を外した時だけ、広告を見てよそい直せる（アプリだけ。1杯に5回まで） */
const REDO_MAX = 5, missed = () => { const c = RECIPES[game.recipe]; return Ads.canReward && redos < REDO_MAX && (served < c.softAt || served > c.greenUntil); };
let offerN = 0;
function offer() { phase = 'offer'; $('redo').className = 'on'; const n = ++offerN; later(8, () => { if (phase === 'offer' && n === offerN) decline(); }); }
function decline() { if (phase !== 'offer') return; $('redo').className = ''; finish(); }
async function redo() {
  if (phase !== 'offer') return; phase = 'ad'; $('redo').className = ''; const r = await Ads.showRewarded(); if (phase !== 'ad') return; if (r !== 'rewarded') return finish();
  redos++; sc.unserve(); if (game.recipe === 'bubur') phase = 'present'; else phase = 'serve'; grab = null; hint(game.recipe === 'bubur' ? t.serveB : SERVE[game.recipe]); swipe(1);
}
function finish() {
  const v = verdict(served, cuts, game.recipe, { over: rice.over, hold: rice.n ? rice.hold / rice.n : 1 }), L = LINE[game.recipe];
  setLine(v.rank === 'best' ? L[0] : v.rank === 'mid' ? t.mid : L[1]); $('why').textContent = [...v.why.map(w => t[w]), redos && `${t.redoN} ${redos}`].filter(Boolean).join('\n');
  snd.play(v.rank === 'fail' ? 'low' : 'sigh'); phase = 'result'; view('result'); later(.5, () => { makePhoto(); snd.calm(true); }); $('again').focus({ preventScroll: true });
}
/** 共有用の1枚：真上から見た椀 */
function makePhoto() {
  const s = 1080, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = s; c.height = 1280; g.fillStyle = '#17202b'; g.fillRect(0, 0, s, 1280); g.drawImage(game.recipe === 'gather' ? field.photo(s) : sc.photo(s), 0, 0);
  g.fillStyle = '#f6f1e4'; g.textAlign = 'center'; g.direction = document.documentElement.dir; const f = getComputedStyle($('line')).fontFamily; let z = 64; do g.font = `${z}px ${f}`; while (g.measureText($('line').textContent).width > 980 && --z > 20); g.fillText($('line').textContent, s / 2, 1172);
  g.font = `32px system-ui,sans-serif`; g.globalAlpha = .8; g.fillText([NAME[game.recipe], game.today, '#techgym'].filter(Boolean).join('  '), s / 2, 1234);
  c.toBlob(b => { photo = b && new File([b], `nanakusa-${game.today || game.recipe}.jpg`, { type: 'image/jpeg' }); }, 'image/jpeg', .9);
}

// ---- 指 ----
let grab = null, keys = 0, finger = null;
stage.addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button) return; e.preventDefault(); if (paused) return; if (!snd.running()) snd.unlock();
  finger = { x: e.clientX, y: e.clientY }; try { stage.setPointerCapture(e.pointerId); } catch {}
  if (phase === 'gather') return field.down(e.clientX, e.clientY, e.timeStamp);
  if (['pour', 'serve', 'present'].includes(phase)) { grab = { y: e.clientY }; swipe(0); } else if (fire) { grab = { x: e.clientX, h: sc.S.heat }; $('sway').className = ''; }
  else if (phase === 'play' && game.recipe === 'kasha') grab = { roast: 1 };
  else if (phase === 'play' && game.recipe === 'hobak') mash(e.clientX, e.clientY, e.timeStamp);
  else if (phase === 'play' && FREE.includes(game.recipe)) { grab = { free: 1 }; turn.a = null; stirTo(e.clientX, e.clientY); }
  else { tap(e.timeStamp); if (phase === 'play' && game.recipe === 'caldo') { grab = { toss: 1 }; flick = null; sweep(e.clientX, e.timeStamp); } }
});
stage.addEventListener('pointermove', e => {
  if (phase === 'gather') { if (finger && e.isPrimary) field.move(e.clientX, e.clientY, e.timeStamp); return; }
  if (finger && e.isPrimary) finger = { x: e.clientX, y: e.clientY }; if (!grab || !e.isPrimary) return;
  if (grab.free) { if (phase === 'play' && !fire) stirTo(e.clientX, e.clientY); return; }
  if (grab.roast) return;
  if (grab.toss) return sweep(e.clientX, e.timeStamp);
  if (grab.x !== undefined) { if (fire && !(fire.out > 0)) sc.S.heat = Math.min(1, Math.max(0, grab.h + (e.clientX - grab.x) / Math.min(420, innerWidth) * 1.5)); return; }
  const d = (grab.y - e.clientY) * sc.perPixel(); sc.setDrag(d); if (d >= CFG.drag) { grab = null; reach(); }
});
for (const k of ['pointerup', 'pointercancel']) stage.addEventListener(k, e => { if (phase === 'gather') { finger = null; return field.up(); } lift(e.timeStamp); turn.a = finger = null; if (grab) { if (grab.y !== undefined) sc.setDrag(0); grab = null; } });
function reach() { if (phase === 'pour') pour(); else if (phase === 'serve' || phase === 'present') serve(); }
addEventListener('keydown', e => {
  if (document.body.dataset.view !== 'play' || paused || e.target === $('quit')) return;
  if (e.code === 'ArrowLeft') keys = -1; if (e.code === 'ArrowRight') keys = 1; if (e.repeat) return e.code === 'Space' && e.preventDefault();
  if (/Arrow(Left|Right)/.test(e.code) && phase === 'play' && !fire && game.recipe === 'caldo') strike(snd.timeAt(e.timeStamp));
  if (e.code === 'Space') { e.preventDefault(); if (game.recipe === 'kasha' && phase === 'play' && !fire) grab = { roast: 1 }; tap(e.timeStamp); } if (e.code === 'ArrowUp') { e.preventDefault(); reach(); }
});
addEventListener('keyup', e => { if (e.code === 'Space') { lift(e.timeStamp); if (grab?.roast) grab = null; } if (/Arrow(Left|Right)/.test(e.code)) keys = 0; });
addEventListener('contextmenu', e => { if (e.target === stage) e.preventDefault(); });

// ---- 画面 ----
function toTitle() { paused = false; snd.unlock(); $('redo').className = ''; leaveField(); game = { recipe: 'nana' }; phase = 'idle'; timers = []; grab = held = fire = null; snd.grind(0); snd.boil(0); snd.musicOff(.05); later(.4, () => snd.calm(true)); sc.reset('nana'); sc.setMode('title'); sc.view('title'); view('title'); $('dots').className = $('strip').className = $('sway').className = ''; swipe(0); }
$('play').onclick = () => { view('pick'); snd.unlock(); }; $('again').onclick = () => withAd(() => begin()); $('quit').onclick = () => phase === 'offer' ? decline() : pause(); $('home').onclick = $('pauseHome').onclick = () => withAd(toTitle);
$('resume').onclick = () => withAd(resume); $('redoYes').onclick = redo; $('redoNo').onclick = decline;
$('how').onclick = () => { view('guide'); $('guide').scrollTop = 0; }; $('guideBack').onclick = $('guideX').onclick = () => withAd(() => view('title')); $('pickBack').onclick = () => view('title');
$('today').onclick = () => withAd(() => { const d = daily(); begin({ recipe: d.recipe, order: d.order, seed: d.seed, today: d.key }); });
document.querySelectorAll('[data-recipe]').forEach(b => b.onclick = () => withAd(() => begin({ recipe: b.dataset.recipe })));
$('gather').onclick = () => withAd(gather);
$('lang').onchange = e => { const l = e.target.value; store.set('lang', l); location.href = (D.lang === 'ja' ? './' : '../') + (l === 'ja' ? '' : l + '/') + PAGE; };
$('share').onclick = async () => {
  const text = `${$('line').textContent} | ${NAME[game.recipe]}${game.today ? ' ' + game.today : ''}${redos ? ` (${t.redoN} ${redos})` : ''} #techgym`;
  if (plugin('Share')) return shareApp(text);
  if (!pc && navigator.share) { try { if (photo && navigator.canShare?.({ files: [photo] })) await navigator.share({ files: [photo], text: text + '\n' + D.url }); else await navigator.share({ text, url: D.url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  window.open('https://x.com/intent/post?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(D.url), '_blank', 'noopener');
};
$('save').onclick = () => { if (!photo) return; const a = document.createElement('a'); a.href = URL.createObjectURL(photo); a.download = photo.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); };
/** アプリでは、端末の共有メニューを出す。写真はいったん端末の一時置き場に書く */
async function shareApp(text) {
  const o = { text: text + '\n' + D.url, dialogTitle: t.share };
  try { if (photo) { const data = await new Promise((ok, ng) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = ng; r.readAsDataURL(photo); }); o.files = [(await plugin('Filesystem').writeFile({ path: photo.name, data, directory: 'CACHE' })).uri]; } } catch (e) { console.warn(e); }
  try { await plugin('Share').share(o); } catch {} // 共有をやめた時も、ここに来る
}

// ---- ひと休みと広告 ----
const PLAYING = ['cal', 'play', 'hush', 'pour', 'green', 'serve', 'served', 'present', 'gather'];
function pause() {
  if (document.body.dataset.view !== 'play') return; if (phase === 'offer') return decline(); if (!PLAYING.includes(phase) || paused && paused !== 'count') return;
  paused = true; $('three').textContent = ''; lift(performance.now()); if (phase === 'gather' && finger) field.up(); finger = grab = null; keys = 0; snd.pause(); view('pause'); $('resume').focus({ preventScroll: true });
}
/** 3・2・1と数えてから、止めた所のつづきへ */
async function resume() {
  if (paused !== true) return; paused = 'count'; view('play');
  if (['cal', 'play'].includes(phase)) for (const n of [3, 2, 1]) { $('three').textContent = n; await new Promise(r => setTimeout(r, 500)); if (paused !== 'count') return; }
  $('three').textContent = ''; paused = false; snd.unlock();
}
let waiting = false;
/** 画面が変わる時の全画面広告（アプリだけ）。ウェブ版では、そのまま進む */
async function withAd(f) { if (!Ads.available) return f(); if (waiting) return; waiting = true; try { await Ads.showInterstitial(3000); } finally { waiting = false; } f(); }
hooks.suspend = () => snd.pause(); hooks.resume = () => { if (!paused) snd.unlock(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { lift(performance.now()); pause(); snd.pause(); } else if (!paused && !Ads.showing) snd.unlock(); });
addEventListener('pointerdown', () => { if (!snd.running() && !paused && !Ads.showing) snd.unlock(); }, true);
plugin('App')?.addListener('backButton', () => {
  const v = document.body.dataset.view; if (waiting || Ads.showing) return;
  if (v === 'play') pause(); else if (v === 'pause') withAd(resume); else if (v === 'guide') withAd(() => view('title')); else if (v === 'pick') view('title'); else plugin('App').exitApp();
});

// ---- 毎フレーム ----
let prev = 0, slow = 0, n = 0;
function frame(ms) {
  requestAnimationFrame(frame);
  const raw = (ms - prev) / 1000; prev = ms; const v = document.body.dataset.view; if (raw > 1 || paused) return; // 裏に回っていた時間は進めない
  const dt = Math.min(raw, .25); snd.tick();
  for (const x of timers.slice()) if ((x.s -= dt) <= 0) { const i = timers.indexOf(x); if (i >= 0) { timers.splice(i, 1); x.f(); } }
  if (v === 'guide') return;
  let bp = -1;
  if ((phase === 'cal' || phase === 'play') && start && snd.running()) {
    const b = beatNow(); bp = b - Math.floor(b);
    if (phase === 'cal' && calUntil) { if (!FREE.includes(game.recipe)) $('dots').className = ''; strip(b - calUntil); } // 始まる前から、最初の型が流れてくる
    if (phase === 'play' && game.recipe === 'nana' && !fire) { const a = tl.notes[ni - 1], z = tl.notes[ni]; if (z) bp = Math.min(1, Math.max(0, a ? (b - a.b) / (z.b - a.b) : 1 - (z.b - b))); } // 包丁は、次に刻む拍へ向けて振り上げる
    if (phase === 'play') { misses(dt); if (phase === 'play') sections(); if (fire) { if (keys && !(fire.out > 0)) sc.S.heat = Math.min(1, Math.max(0, sc.S.heat + keys * dt * 1.3)); burn(dt); } }
  }
  if (game.recipe === 'gather') { field.update(dt); field.render(); return quality(raw); }
  if (!fire) { sc.S.foam *= Math.exp(-dt * 5); sc.S.heat += (.32 - sc.S.heat) * Math.min(1, dt * 3); sc.S.lit = 1; }
  sc.update(dt, bp); sc.render();
  quality(raw);
}
/** 重い端末では、描く細かさを下げる */
function quality(raw) { n++; if (raw > .024) slow++; if (n === 60) { if (slow > 30 && sc.lowerQuality() === 'shadow') field?.noShadow(); n = slow = 0; } }

// ---- 準備：音と絵をすべて作ってから、始められるようにする ----
try { [sc] = await Promise.all([createScene(stage, !pc), snd.load(), document.fonts?.ready]); sc.warm(); } catch (e) { console.error(e); $('play').textContent = '⚠'; throw e; }
addEventListener('resize', () => { sc.resize(); field?.resize(); }); snd.calm(true);
requestAnimationFrame(m => { prev = m; frame(m); });
$('play').disabled = $('today').disabled = false; $('play').textContent = t.play; document.body.classList.add('ready'); view('title');
if (plugin('App')) { document.body.dataset.app = '1'; Ads.initDone.then(() => { if (Ads.privacyOptionsRequired && $('adset')) $('adset').hidden = false; }); if ($('adset')) $('adset').onclick = () => Ads.showPrivacyOptions(); }
if (location.hash === '#dev') window.dev = { get field() { return field; }, sc, snd, begin, finish, hush, pour, serve, get: () => ({ phase, start, offset, cuts, ni, served, spb, tl, rice, fire, held, soak: sc.S.soak, kr: sc.S.kr, photo, sec: tl?.sections[si] }) }; // @web-only
