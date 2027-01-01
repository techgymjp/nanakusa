import { CFG } from './config.js';
import { judge, nearest, calibrate, verdict } from './rules.js';
import * as snd from './audio.js';
import { createScene } from './scene.js';

const $ = id => document.getElementById(id), D = JSON.parse($('data').textContent), t = D.t;
const pc = matchMedia('(hover:hover) and (pointer:fine)').matches;
const spb = 60 / CFG.bpm;
const stage = $('stage'), sc = createScene(stage, !pc);
sc.resize(); addEventListener('resize', sc.resize);

// パソコンの操作は、パソコンで開いた時だけ遊び方に足す
if (pc) { const p = document.createElement('p'); p.textContent = t.pc; $('snd').after(p); }

const view = v => { document.body.dataset.view = v; };
const hint = s => { $('hint').textContent = s; };
let phase = 'idle', start = 0, next = 0, cuts = [], judged = -1, taps = [], calUntil = 0, offset = 0, lastTap = -1, served = 0, timers = [];
const later = (s, f) => timers.push({ s, f });

function begin() {
  snd.unlock(); sc.reset(); sc.setMode('chop'); sc.view('play'); view('play');
  cuts = []; judged = -1; taps = []; timers = []; lastTap = -1; start = 0; next = 0; calUntil = 0;
  phase = 'cal'; hint(t.cal); dots(0); $('dots').className = 'on'; $('swipe').className = '';
  sc.showHerb(0);
}
const dots = n => [...$('dots').children].forEach((e, i) => e.className = i < n ? 'full' : '');

// ---- 拍 ----
function schedule() {
  if (!snd.running() || (phase !== 'cal' && phase !== 'chop')) return;
  const now = snd.now();
  if (!start) { start = now + .9; next = 0; }
  while (start + next * spb < now + .25) {
    const at = start + next * spb;
    if (phase === 'cal') {
      if (calUntil && next >= calUntil) { // ここから刻む
        start = at; next = 0; phase = 'chop'; later(Math.max(0, at - now - .2), () => { $('dots').className = ''; hint(D.herbs[0]); }); continue;
      }
      snd.beat(next, Math.max(at, 0), spb, 0);
    } else {
      if (next >= CFG.beats) return;
      let k = 0, n = 0; while (n + CFG.slices[k] <= next) n += CFG.slices[k++];
      snd.beat(next, at, spb, k, next === CFG.beats - 1);
    }
    next++;
  }
}
setInterval(schedule, 60);

function chopAt(i, grade) { // 抜けた拍は、大きな切れはしになる
  while (judged < i) {
    judged++; const g = judged === i ? grade : 'bad';
    cuts.push(g);
    if (sc.cut(g) && judged < CFG.beats - 1) { const k = sc.S.herb + 1; later(.12, () => { sc.showHerb(k); hint(D.herbs[k]); }); }
  }
  if (judged === CFG.beats - 1) hush();
}

function tap(ms) {
  if (phase !== 'cal' && phase !== 'chop') return;
  const at = snd.timeAt(ms);
  sc.chop();
  if (phase === 'cal') {
    snd.play('mid'); if (!start || calUntil) return;
    taps.push(nearest(at, start, spb).diff);
    const last = taps.slice(-CFG.calTaps); dots(Math.min(CFG.calTaps, taps.length));
    if (last.length < CFG.calTaps) return;
    const r = calibrate(last, spb);
    if (r.spread <= CFG.calSpread || taps.length >= CFG.calMaxTaps) { offset = r.offset; calUntil = Math.ceil((next + 2) / 4) * 4; }
    return;
  }
  const { i, diff } = nearest(at - offset, start, spb);
  if (i < 0 || i >= CFG.beats) return;
  if (i <= judged) { snd.play('bad', 0, .5); return; } // 同じ拍を2回たたいても、よくならない
  const g = judge(diff); snd.play(g); lastTap = i;
  // 草の入れ替わり中なら先に済ませる
  flush(); chopAt(i, g);
}
const flush = () => { const q = timers; timers = []; q.forEach(x => x.f()); };

// ---- 放つ前は、音が消える ----
function hush() {
  phase = 'hush'; hint('');
  later(.75, () => { phase = 'pour'; sc.setMode('pour'); hint(t.pour); $('swipe').className = 'on'; });
}
function pour() {
  phase = 'green'; hint(''); $('swipe').className = '';
  sc.release(); snd.play('bloom', snd.now() + .4);
  later(.95, () => { sc.showBowl(); phase = 'serve'; });
  later(1.9, () => { if (phase === 'serve') { hint(t.serve); $('swipe').className = 'on'; } });
}
function serve() {
  served = Math.max(0, sc.S.soak); phase = 'served'; hint(''); $('swipe').className = '';
  sc.serve(served); snd.play('pour', snd.now() + .55);
  const v = verdict(served, cuts);
  later(2.3, () => {
    $('line').textContent = t[v.rank]; $('why').textContent = v.why.map(w => t[w]).join('\n');
    snd.play(v.rank === 'fail' ? 'low' : 'sigh'); phase = 'result'; view('result'); $('again').focus({ preventScroll: true });
  });
}

// ---- 指 ----
let grab = null;
stage.addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button) return; e.preventDefault();
  if (!snd.running()) snd.unlock();
  if (phase === 'pour' || phase === 'serve') { grab = e.clientY; try { stage.setPointerCapture(e.pointerId); } catch {} $('swipe').className = ''; }
  else tap(e.timeStamp);
});
stage.addEventListener('pointermove', e => {
  if (grab === null || !e.isPrimary) return;
  const d = (grab - e.clientY) * sc.perPixel(); sc.setDrag(d);
  if (d >= CFG.drag) { grab = null; reach(); }
});
for (const k of ['pointerup', 'pointercancel']) stage.addEventListener(k, () => { if (grab !== null) { grab = null; sc.setDrag(0); } });
function reach() { if (phase === 'pour') pour(); else if (phase === 'serve') serve(); }
addEventListener('keydown', e => {
  if (e.repeat || document.body.dataset.view !== 'play' || e.target === $('quit')) return;
  if (e.code === 'Space') { e.preventDefault(); tap(e.timeStamp); }
  if (e.code === 'ArrowUp') { e.preventDefault(); reach(); }
});
addEventListener('contextmenu', e => { if (e.target === stage) e.preventDefault(); });

// ---- 画面 ----
function toTitle() { phase = 'idle'; timers = []; grab = null; sc.reset(); sc.setMode('title'); sc.view('title'); view('title'); }
$('play').onclick = begin; $('again').onclick = begin; $('quit').onclick = toTitle;
$('how').onclick = () => { view('guide'); $('guide').scrollTop = 0; }; $('guideBack').onclick = () => view('title');
$('lang').onchange = e => {
  const l = e.target.value; try { localStorage.setItem('nanakusa.lang', l); } catch {}
  location.href = (D.lang === 'ja' ? './' : '../') + (l === 'ja' ? '' : l + '/');
};
$('share').onclick = async () => {
  const text = `${$('line').textContent} | ${t.title} #techgym`;
  if (!pc && navigator.share) { try { await navigator.share({ text, url: D.url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const x = 'https://x.com/intent/post?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(D.url);
  window.open(x, '_blank', 'noopener');
};
document.addEventListener('visibilitychange', () => { if (phase === 'idle' || phase === 'result') return; if (document.hidden) snd.pause(); else snd.unlock(); });

// ---- 毎フレーム ----
let prev = 0, slow = 0, n = 0;
function frame(ms) {
  requestAnimationFrame(frame);
  const raw = (ms - prev) / 1000; prev = ms;
  const v = document.body.dataset.view; if (v === 'guide' || raw > 1) return; // 裏に回っていた時間は進めない
  const dt = Math.min(raw, .25);
  snd.tick();
  for (const x of timers.slice()) if ((x.s -= dt) <= 0) { const i = timers.indexOf(x); if (i >= 0) { timers.splice(i, 1); x.f(); } }
  let bp = -1;
  if ((phase === 'cal' || phase === 'chop') && start && snd.running()) {
    const now = snd.now(), b = (now - snd.latency() - start) / spb; bp = b - Math.floor(b);
    if (phase === 'chop') { const late = Math.floor((now - offset - start) / spb - .5); if (late > judged) chopAt(Math.min(late, CFG.beats - 1), 'bad'); }
  }
  sc.update(dt, bp); sc.render();
  // 重い端末では、描く細かさを下げる
  n++; if (raw > .024) slow++; if (n === 60) { if (slow > 30) sc.lowerQuality(); n = slow = 0; }
}

// ---- 準備：音と絵をすべて作ってから、始められるようにする ----
try { await snd.load(); await sc.warm(); await document.fonts?.ready; } catch (e) { console.error(e); }
requestAnimationFrame(m => { prev = m; frame(m); });
$('play').disabled = false; $('play').textContent = t.play;
if (location.hash === '#dev') window.dev = { sc, snd, get: () => ({ phase, start, offset, cuts, judged, served, soak: sc.S.soak }), spb };
