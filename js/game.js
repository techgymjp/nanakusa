import { CFG, FIRE, LEVELS } from './config.js';
import { judge, nearest, calibrate, timeline, stepFoam, verdict, daily } from './rules.js';
import * as snd from './audio.js';
import { createScene } from './scene.js';

const $ = id => document.getElementById(id), D = JSON.parse($('data').textContent), t = D.t;
const pc = matchMedia('(hover:hover) and (pointer:fine)').matches, stage = $('stage');
const store = { get(k) { try { return localStorage.getItem('nanakusa.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('nanakusa.' + k, v); } catch {} } };
// パソコンの操作は、パソコンで開いた時だけ遊び方に足す
if (pc) { const p = document.createElement('p'); p.textContent = t.pc; $('snd').after(p); }

let sc, view = v => { document.body.dataset.view = v; };
const hint = s => { $('hint').textContent = s; }, swipe = on => { $('swipe').className = on ? 'on' : ''; };
const NAME = { nana: t.title, azuki: t.n2, bubur: t.n3 }, LINE = { nana: [t.best, t.fail], azuki: [t.bestA, t.failA], bubur: [t.bestB, t.failB] };
let phase = 'idle', game = { recipe: 'nana' }, spb = .6, win = 1, tl, start = 0, next = 0, ni = 0, si = -1, held = null, cuts = [], taps = [], calUntil = 0, offset = 0, served = 0, timers = [], rice, fire = null, photo = null, level = Math.min(2, Math.max(0, +(store.get('level') ?? 1)));
const later = (s, f) => timers.push({ s, f });

function begin(g = game) {
  game = g; const L = LEVELS[g.today ? 1 : level]; spb = 60 / L.bpm; win = L.window; tl = timeline(g.recipe); rice = { over: 0, hold: 0, n: 0, time: 0 };
  snd.calm(false); snd.musicOff(.06); snd.unlock(); sc.reset(g.recipe, g.order); sc.S.total = tl.notes.length; sc.setMode('chop'); sc.view('play'); view('play');
  cuts = []; taps = []; timers = []; start = next = ni = calUntil = 0; si = -1; held = fire = photo = null; snd.grind(0); snd.boil(0);
  phase = 'cal'; hint(t.cal); dots(0); $('dots').className = 'on'; $('strip').className = ''; swipe(0);
  if (g.recipe === 'nana') sc.showHerb(0);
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
      snd.play('clap', at, next % 4 ? .6 : 1);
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
  const b = beatNow(), q = tl.sections[si + 1]; if (q && b >= q.from - (q.type === 'fire' ? .3 : tl.sections[si]?.type === 'fire' ? 1.6 : .35)) enter(q, ++si);
  strip(b);
}
function enter(s) {
  if (fire) endFire();
  if (s.type === 'fire') { const k = s.k; sc.view('fire', .5); sc.S.foam = FIRE.start; sc.S.heat = FIRE.heat; fire = { s, over: 0, t: 0, in: 0, seed: (game.seed || Math.random() * 6) + k * 2.1, gust: LEVELS[game.today ? 1 : level].gust * (1 + k * .25) }; hint(t.fire); $('sway').className = 'on'; return; }
  if (sc.S.view === 'fire') sc.view('play', .6);
  if (s.type === 'chop') { sc.showHerb(s.k); hint(D.herbs[sc.S.order[s.k]]); }
  if (s.type === 'grind') hint(t.grind);
  if (s.type === 'ladle') { hint(''); sc.view('play', .4); sc.showBowl(); later(.35, () => { sc.serve(-1); snd.play('pour', snd.now() + .5); }); }
  if (s.type === 'top') { sc.S.sector = s.k; hint(t.top); }
}
function endFire() { snd.boil(0); $('sway').className = ''; rice.n++; rice.hold += fire.in / Math.max(.1, fire.t); if (!fire.over) sc.S.tOpen = Math.min(1, sc.S.tOpen + .1 + .2 * Math.min(1, fire.in / fire.t / FIRE.good)); fire = null; }
function burn(dt) {
  const S = sc.S, b = beatNow() - fire.s.from; if (b < 0) return;
  if (b > FIRE.play) { S.foam *= Math.exp(-dt * 5); S.heat += (.35 - S.heat) * Math.min(1, dt * 5); snd.boil(0); return; }
  if (fire.out > 0) { fire.out -= dt; S.foam *= Math.exp(-dt * 4); if (fire.out <= 0) { S.lit = 1; S.heat = .6; S.foam = .3; } return; }
  S.foam = stepFoam(S.foam, S.heat, rice.time += dt, dt, fire.gust, fire.seed); snd.boil(.15 + Math.min(1, S.foam) * .75);
  if (b * spb > 1) { fire.t += dt; if (S.foam >= FIRE.band && S.foam <= 1) fire.in += dt; }
  fire.hot = S.foam > 1 ? (fire.hot || 0) + dt : 0;
  if (fire.hot > FIRE.over) { rice.over++; fire.over++; fire.hot = 0; fire.out = .8; S.lit = 0; S.tOpen = 0; snd.play('hiss'); }
}
/** すり鉢と盛りつけの、拍の見取り図 */
let stripKey = '';
function strip(b) {
  const s = tl.sections[si], on = s && (s.type === 'grind' || s.type === 'top') && b >= s.from - .4; $('strip').className = on ? 'on ' + s.type : ''; if (!on) return;
  const q = Math.max(0, b - s.from), bar = Math.min(s.len / 4 - 1, Math.floor((q + .12) / 4)), key = si + ':' + bar;
  if (key !== stripKey) { stripKey = key; $('strip').querySelectorAll('i').forEach(e => e.remove()); for (const n of tl.notes) { const x = s.type === 'top' ? n.b - 4 - s.from : n.b - s.from - bar * 4; if (n.k !== s.k || x < 0 || x >= 4) continue; const e = document.createElement('i'); e.style.left = x / 4 * 100 + '%'; if (n.dur) e.style.width = n.dur / 4 * 100 - 2 + '%'; $('strip').append(e); } $('strip').classList.toggle('demo', s.type === 'top' && !bar); }
  if (s.type === 'top' && !bar) $('strip').classList.add('demo'); $('cursor').style.left = (b - s.from - bar * 4) / 4 * 100 + '%';
}

// ---- たたく・押す ----
const when = n => start + n.b * spb, gap = i => tl.notes[i + 1] ? (tl.notes[i + 1].b - tl.notes[i].b) * spb / 2 : .3;
const worse = (a, b) => ['fine', 'mid', 'bad'][Math.max(['fine', 'mid', 'bad'].indexOf(a), ['fine', 'mid', 'bad'].indexOf(b))];
function done(i, g) { cuts.push(g); sc.note(g, tl.notes[i], i); if (i === tl.notes.length - 1) hush(); }
function tap(ms) {
  const at = snd.timeAt(ms);
  if (phase === 'cal') {
    sc.chop(); sc.S.hold = true; later(.12, () => { sc.S.hold = false; }); snd.play('mid'); if (!start || calUntil) return;
    taps.push(nearest(at, start, spb).diff); const last = taps.slice(-CFG.calTaps); dots(Math.min(CFG.calTaps, taps.length)); if (last.length < CFG.calTaps) return;
    const r = calibrate(last, spb); if (r.spread <= CFG.calSpread || taps.length >= CFG.calMaxTaps) { offset = r.offset; calUntil = Math.ceil((next + 2) / 4) * 4; } return;
  }
  if (phase !== 'play' || fire || held) return;
  let i = ni; while (i + 1 < tl.notes.length && Math.abs(at - offset - when(tl.notes[i + 1])) < Math.abs(at - offset - when(tl.notes[i]))) i++;
  const n = tl.notes[i], diff = n ? at - offset - when(n) : 9; if (game.recipe === 'nana' || Math.abs(diff) < .32) sc.chop();
  if (Math.abs(diff) > .32) { if (tl.sections[si]?.type === 'chop') snd.play('bad', 0, .5); return; } // 同じ拍を2回たたいても、よくならない
  const g = judge(diff, win); while (ni < i) done(ni, 'bad'), ni++; ni = i + 1;
  if (n.dur) { held = { i, g }; sc.S.hold = true; snd.grind(1); snd.play(g === 'bad' ? 'bad' : 'mid', 0, .5); return; }
  snd.play(game.recipe === 'bubur' && g !== 'bad' ? 'drop' : g); done(i, g);
}
function lift(ms) {
  if (!held) return; const { i, g } = held, n = tl.notes[i], d = snd.timeAt(ms) - offset - start - (n.b + n.dur) * spb; held = null; sc.S.hold = false; snd.grind(0);
  const r = worse(g, judge(d, win * 1.3)); if (r !== 'bad') snd.play('fine', 0, .35); done(i, r);
}
function misses() {
  const now = snd.now() - offset;
  if (held && now > start + (tl.notes[held.i].b + tl.notes[held.i].dur) * spb + .3) { lift(performance.now()); }
  while (phase === 'play' && ni < tl.notes.length && now > when(tl.notes[ni]) + Math.min(.3, gap(ni))) { const i = ni++; done(i, 'bad'); }
}

// ---- 放つ前は、音が消える ----
function hush() {
  phase = 'hush'; hint(''); $('strip').className = ''; sc.S.sector = -1; snd.boil(0);
  if (game.recipe === 'bubur') return later(.7, () => { sc.krupukIn(); snd.play('drop'); phase = 'present'; hint(t.serveB); swipe(1); });
  later(.85, () => { phase = 'pour'; sc.setMode('pour'); hint(game.recipe === 'azuki' ? t.pourA : t.pour); swipe(1); });
}
function pour() {
  phase = 'green'; hint(''); swipe(0); sc.release(); snd.play('bloom', snd.now() + .4);
  later(.95, () => { sc.showBowl(); phase = 'serve'; });
  later(1.9, () => { if (phase === 'serve') { hint(game.recipe === 'azuki' ? t.serveA : t.serve); swipe(1); } });
}
function serve() {
  const b = game.recipe === 'bubur'; served = Math.max(0, b ? sc.S.kr : sc.S.soak); phase = 'served'; hint(''); swipe(0);
  if (b) { sc.S.frozen = served; sc.S.sent = true; sc.setDrag(0); later(.25, () => sc.view('bowl')); } else { sc.serve(served); snd.play('pour', snd.now() + .55); }
  later(b ? 1.6 : 2.4, finish);
}
function finish() {
  const v = verdict(served, cuts, game.recipe, { over: rice.over, hold: rice.n ? rice.hold / rice.n : 1 }), L = LINE[game.recipe];
  $('line').textContent = v.rank === 'best' ? L[0] : v.rank === 'mid' ? t.mid : L[1]; $('why').textContent = v.why.map(w => t[w]).join('\n');
  snd.play(v.rank === 'fail' ? 'low' : 'sigh'); phase = 'result'; view('result'); later(.5, () => { makePhoto(); snd.calm(true); }); $('again').focus({ preventScroll: true });
}
/** 共有用の1枚：真上から見た椀 */
function makePhoto() {
  const s = 1080, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = s; c.height = 1280; g.fillStyle = '#17202b'; g.fillRect(0, 0, s, 1280); g.drawImage(sc.photo(s), 0, 0);
  g.fillStyle = '#f6f1e4'; g.textAlign = 'center'; g.direction = document.documentElement.dir; const f = getComputedStyle($('line')).fontFamily; let z = 64; do g.font = `${z}px ${f}`; while (g.measureText($('line').textContent).width > 980 && --z > 20); g.fillText($('line').textContent, s / 2, 1172);
  g.font = `32px system-ui,sans-serif`; g.globalAlpha = .8; g.fillText([NAME[game.recipe], game.today, '#techgym'].filter(Boolean).join('  '), s / 2, 1234);
  c.toBlob(b => { photo = b && new File([b], `nanakusa-${game.today || game.recipe}.jpg`, { type: 'image/jpeg' }); }, 'image/jpeg', .9);
}

// ---- 指 ----
let grab = null, keys = 0;
stage.addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button) return; e.preventDefault(); if (!snd.running()) snd.unlock();
  try { stage.setPointerCapture(e.pointerId); } catch {}
  if (['pour', 'serve', 'present'].includes(phase)) { grab = { y: e.clientY }; swipe(0); } else if (fire) { grab = { x: e.clientX, h: sc.S.heat }; $('sway').className = ''; } else tap(e.timeStamp);
});
stage.addEventListener('pointermove', e => {
  if (!grab || !e.isPrimary) return;
  if (grab.x !== undefined) { if (fire && !(fire.out > 0)) sc.S.heat = Math.min(1, Math.max(0, grab.h + (e.clientX - grab.x) / Math.min(420, innerWidth) * 1.5)); return; }
  const d = (grab.y - e.clientY) * sc.perPixel(); sc.setDrag(d); if (d >= CFG.drag) { grab = null; reach(); }
});
for (const k of ['pointerup', 'pointercancel']) stage.addEventListener(k, e => { lift(e.timeStamp); if (grab) { if (grab.y !== undefined) sc.setDrag(0); grab = null; } });
function reach() { if (phase === 'pour') pour(); else if (phase === 'serve' || phase === 'present') serve(); }
addEventListener('keydown', e => {
  if (document.body.dataset.view !== 'play' || e.target === $('quit')) return;
  if (e.code === 'ArrowLeft') keys = -1; if (e.code === 'ArrowRight') keys = 1; if (e.repeat) return e.code === 'Space' && e.preventDefault();
  if (e.code === 'Space') { e.preventDefault(); tap(e.timeStamp); } if (e.code === 'ArrowUp') { e.preventDefault(); reach(); }
});
addEventListener('keyup', e => { if (e.code === 'Space') lift(e.timeStamp); if (/Arrow(Left|Right)/.test(e.code)) keys = 0; });
addEventListener('contextmenu', e => { if (e.target === stage) e.preventDefault(); });

// ---- 画面 ----
function toTitle() { phase = 'idle'; timers = []; grab = held = fire = null; snd.grind(0); snd.boil(0); snd.musicOff(.05); later(.4, () => snd.calm(true)); sc.reset('nana'); sc.setMode('title'); sc.view('title'); view('title'); $('dots').className = $('strip').className = $('sway').className = ''; swipe(0); }
$('play').onclick = () => { view('pick'); snd.unlock(); }; $('again').onclick = () => begin(); $('quit').onclick = $('home').onclick = toTitle;
$('how').onclick = () => { view('guide'); $('guide').scrollTop = 0; }; $('guideBack').onclick = $('pickBack').onclick = () => view('title');
$('today').onclick = () => { const d = daily(); begin({ recipe: d.recipe, order: d.order, seed: d.seed, today: d.key }); };
document.querySelectorAll('[data-recipe]').forEach(b => b.onclick = () => begin({ recipe: b.dataset.recipe }));
const levels = [...document.querySelectorAll('[data-level]')], setLevel = n => { level = n; store.set('level', n); levels.forEach((b, i) => b.setAttribute('aria-pressed', i === n)); };
levels.forEach((b, i) => b.onclick = () => setLevel(i)); setLevel(level);
$('lang').onchange = e => { const l = e.target.value; store.set('lang', l); location.href = (D.lang === 'ja' ? './' : '../') + (l === 'ja' ? '' : l + '/'); };
$('share').onclick = async () => {
  const text = `${$('line').textContent} | ${NAME[game.recipe]}${game.today ? ' ' + game.today : ''} #techgym`;
  if (!pc && navigator.share) { try { if (photo && navigator.canShare?.({ files: [photo] })) await navigator.share({ files: [photo], text: text + '\n' + D.url }); else await navigator.share({ text, url: D.url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  window.open('https://x.com/intent/post?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(D.url), '_blank', 'noopener');
};
$('save').onclick = () => { if (!photo) return; const a = document.createElement('a'); a.href = URL.createObjectURL(photo); a.download = photo.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { lift(performance.now()); snd.pause(); } else snd.unlock(); });
addEventListener('pointerdown', () => { if (!snd.running()) snd.unlock(); }, true);

// ---- 毎フレーム ----
let prev = 0, slow = 0, n = 0;
function frame(ms) {
  requestAnimationFrame(frame);
  const raw = (ms - prev) / 1000; prev = ms; const v = document.body.dataset.view; if (raw > 1) return; // 裏に回っていた時間は進めない
  const dt = Math.min(raw, .25); snd.tick();
  for (const x of timers.slice()) if ((x.s -= dt) <= 0) { const i = timers.indexOf(x); if (i >= 0) { timers.splice(i, 1); x.f(); } }
  if (v === 'guide') return;
  let bp = -1;
  if ((phase === 'cal' || phase === 'play') && start && snd.running()) {
    const b = beatNow(); bp = b - Math.floor(b);
    if (phase === 'play') { misses(); if (phase === 'play') sections(); if (fire) { if (keys && !(fire.out > 0)) sc.S.heat = Math.min(1, Math.max(0, sc.S.heat + keys * dt * 1.3)); burn(dt); } }
  }
  if (!fire) { sc.S.foam *= Math.exp(-dt * 5); sc.S.heat += (.32 - sc.S.heat) * Math.min(1, dt * 3); sc.S.lit = 1; }
  sc.update(dt, bp); sc.render();
  n++; if (raw > .024) slow++; if (n === 60) { if (slow > 30) sc.lowerQuality(); n = slow = 0; } // 重い端末では、描く細かさを下げる
}

// ---- 準備：音と絵をすべて作ってから、始められるようにする ----
try { [sc] = await Promise.all([createScene(stage, !pc), snd.load(), document.fonts?.ready]); sc.warm(); } catch (e) { console.error(e); $('play').textContent = '⚠'; throw e; }
addEventListener('resize', sc.resize); snd.calm(true);
requestAnimationFrame(m => { prev = m; frame(m); });
$('play').disabled = $('today').disabled = false; $('play').textContent = t.play; document.body.classList.add('ready');
if (location.hash === '#dev') window.dev = { sc, snd, begin, finish, get: () => ({ phase, start, offset, cuts, ni, served, spb, tl, rice, fire, held, soak: sc.S.soak, kr: sc.S.kr, photo, sec: tl?.sections[si] }) };
