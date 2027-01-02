// 草を摘む：雪の残る野原。急がない遊びなので、時間も失敗もない。
// 草の形は絵として作ったもの。本物を見分ける手本にはしない（画面に必ず注意を出す）。
import * as T from './three.min.js';
import { GATHER } from './config.js';
import { meadow, judgePull } from './rules.js';
import * as K from './look.js';
import { Build, WHITE, STEM } from './scene.js';

const R = Math.random, rr = (a, b) => a + R() * (b - a), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), TAU = 6.2832;
const BASKET = { x: 0, z: 3.05 };

/** 株もとから外へ、弧をえがく葉を1枚足す。u=根もとから先、elev=立ち上がり、bend=しなり */
function leaf(B, cell, a, L, W, elev, bend, y0 = 0, tone = [1, 1, 1]) {
  const nu = 11, P = [], t = rr(.78, 1.16), ca = Math.cos(a), sa = Math.sin(a), tw = rr(-.3, .3); let r = .02, y = y0;
  for (let i = 0; i <= nu; i++) { const u = i / nu; if (i) { const e = elev - bend * u; r += Math.cos(e) * L / nu; y += Math.sin(e) * L / nu; }
    for (let j = 0; j < 3; j++) { const v = (j - 1) * W / 2; P.push([ca * r - sa * v, Math.max(y0 ? -9 : .02, y + Math.abs(v) * .3 + v * tw), sa * r + ca * v, u, j / 2]); } }
  for (let i = 0; i < nu; i++) for (let j = 0; j < 2; j++) { const q = [i * 3 + j, i * 3 + j + 1, i * 3 + j + 3, i * 3 + j + 1, i * 3 + j + 4, i * 3 + j + 3].map(k => P[k]), V = k => new T.Vector3(q[k][0], q[k][1], q[k][2]);
    const n = V(1).sub(V(0)).cross(V(2).sub(V(0))).normalize(); if (n.y < 0) n.negate(); for (const p of q) { B.p.push(p[0], p[1], p[2]); B.n.push(n.x, n.y, n.z); B.c.push(t * tone[0], t * tone[1], t * tone[2]); B.u.push(...(cell < 0 ? [lerp(STEM[0], STEM[2], p[3]), lerp(STEM[1], STEM[3], p[4])] : K.cell(cell, p[3], p[4]))); } }
}
const FORM = [[10, .62, .36, 1.15, 1.25], [15, .52, .17, .42, .5], [9, .52, .3, 1.25, .9], [11, .5, .3, .85, 1.05], [14, .44, .16, .36, .42], [8, .66, .28, 1.25, 1], [10, .64, .22, 1.02, 1]];
function plant(kind, mat) {
  const B = new Build();
  if (kind < 0) for (let i = 0; i < 34; i++) leaf(B, -1, R() * TAU, rr(.3, .62), .022, rr(.7, 1.45), rr(.4, 1.5), .01, i % 6 ? [1.5, 1.02, .8] : [.8, .95, .6]);
  else {
    const [n, L, W, e, b] = FORM[kind]; for (let i = 0; i < n; i++) leaf(B, kind, i * 2.4 + rr(-.2, .2), L * rr(.8, 1.08) * (i > n * .7 ? .75 : 1), W, e + (i > n * .7 ? .25 : 0) + rr(-.1, .1), b);
    const root = (pts, c) => { const g = new T.LatheGeometry(new T.SplineCurve(pts.map(q => new T.Vector2(Math.max(.001, q[0]), q[1])).reverse()).getPoints(22), 20), k = B.p.length; B.add(g, '#fff', null, WHITE); for (let j = k; j < B.p.length; j += 3) { const q = new T.Color(c(clamp((pts[0][1] - B.p[j + 1]) / .8))); B.c[j] = q.r; B.c[j + 1] = q.g; B.c[j + 2] = q.b; } };
    if (kind === 5) root([[.03, .05], [.13, .02], [.21, -.07], [.235, -.17], [.2, -.28], [.1, -.37], [.02, -.42], [.006, -.6]], t => t < .09 ? '#dbe8b4' : '#fffdf6');
    else if (kind === 6) root([[.05, .05], [.115, .01], [.135, -.1], [.135, -.35], [.12, -.55], [.07, -.7], [.01, -.84]], t => t < .16 ? '#dcebb8' : '#fffdf6');
    else for (let i = 0; i < 9; i++) leaf(B, -1, R() * TAU, rr(.22, .38), .014, -rr(1, 1.5), rr(-.3, .3), -.001, [2.1, 1.25, 2.6]);
  }
  const m = B.mesh(mat); m.castShadow = m.receiveShadow = true; const g = new T.Group(); g.add(m); return g;
}

export function createField(sc, on) {
  const gl = sc.gl, scene = new T.Scene(), cam = new T.PerspectiveCamera(45, 1, .5, 60), at = new T.Vector3(); scene.background = new T.Color('#dfe8f3');
  const Std = o => new T.MeshStandardMaterial({ roughness: .9, metalness: 0, ...o }), add = (g, m, x = 0, y = 0, z = 0, p = scene) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  { const s = new T.Scene(), B = c => new T.MeshBasicMaterial({ color: c, side: T.BackSide }); s.add(new T.Mesh(new T.BoxGeometry(20, 20, 20), ['#ffe9cf', '#c9dbf2', '#9fc0ea', '#dfe6ee', '#cfdff2', '#cfdff2'].map(B))); const p = new T.PMREMGenerator(gl); scene.environment = p.fromScene(s, .05).texture; p.dispose(); scene.environmentIntensity = .55; }
  const sun = new T.DirectionalLight('#ffdcae', 2.5); sun.position.set(-5, 5.2, -3.4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -4.6, right: 4.6, top: 5, bottom: -5, near: 1, far: 16 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; sun.shadow.radius = 3; scene.add(sun, sun.target, new T.HemisphereLight('#bcd4f5', '#8a7f78', .75));

  // 土と、枯れた草
  const TL = new T.TextureLoader(), tex = (f, rx, ry, srgb) => { const t = TL.load(new URL('../assets/tex/' + f, import.meta.url).href); if (srgb) t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t; };
  const ground = add(new T.PlaneGeometry(26, 20), Std({ map: tex('grass.webp', 9, 7, 1), normalMap: tex('grass-n.webp', 9, 7), normalScale: new T.Vector2(1.6, 1.6), color: '#a88a6c', roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.castShadow = false;
  { const B = new Build(); for (let i = 0; i < 420; i++) { const k = B.p.length; leaf(B, -1, R() * TAU, rr(.12, .34), .018, rr(.1, .9), rr(.2, .9), .012, i % 5 ? [1.35, .92, .72] : [.7, .85, .5]); const x = rr(-3.4, 3.4), z = rr(-4, 3.6); for (let j = k; j < B.p.length; j += 3) { B.p[j] += x; B.p[j + 2] += z; } } const m = B.mesh(sc.leafMat); m.receiveShadow = true; scene.add(m); }

  // 雪：高さの表を指で低くして、はらう。まん中は細かく、外は粗く
  const NX = 84, NZ = 104, gx = Array.from({ length: NX + 1 }, (_, i) => { const t = i / NX * 2 - 1; return t * 2.3 + Math.sign(t) * Math.max(0, Math.abs(t) - .8) ** 2 * 240; }), gz = Array.from({ length: NZ + 1 }, (_, i) => { const t = i / NZ * 2 - 1; return t * 4.2 + Math.sign(t) * Math.max(0, Math.abs(t) - .88) ** 2 * 300; });
  const H = new Float32Array((NX + 1) * (NZ + 1)), sg = new T.PlaneGeometry(1, 1, NX, NZ), sp = sg.attributes.position, su = sg.attributes.uv, grain = tex('snow-n.webp', .55, .55);
  const snow = add(sg, Std({ color: '#f2f6fd', roughness: .62, normalMap: grain, normalScale: new T.Vector2(.9, .9), emissive: '#1c2a42', emissiveIntensity: .35 })); snow.frustumCulled = false; snow.castShadow = false;
  let dirty = true; const idx = (i, j) => j * (NX + 1) + i;
  const flush = () => { for (let n = 0; n < H.length; n++) sp.setY(n, H[n]); sp.needsUpdate = true; sg.computeVertexNormals(); dirty = false; };
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { sp.setXYZ(idx(i, j), gx[i], 0, gz[j]); su.setXY(idx(i, j), gx[i] * .9, gz[j] * .9); }
  const near = (a, v) => { let k = 0; for (let i = 1; i < a.length; i++) if (Math.abs(a[i] - v) < Math.abs(a[k] - v)) k = i; return k; }, depth = (x, z) => H[idx(near(gx, x), near(gz, z))];

  // はらった雪のかけら
  const bits = new T.InstancedMesh(new T.SphereGeometry(.5, 6, 5), Std({ color: '#f6f9ff', roughness: .7 }), 60), D = new T.Object3D(), fl = Array.from({ length: 60 }, () => ({ l: 0 })); bits.instanceMatrix.array.fill(0); bits.frustumCulled = false; scene.add(bits); let fi = 0;
  const puff = (x, y, z, dx, dz, n, s = .05) => { while (n--) Object.assign(fl[fi = (fi + 1) % 60], { l: .55, x: x + rr(-.25, .25), y: y + .05, z: z + rr(-.2, .2), vx: dx * rr(.6, 1.6) + rr(-.5, .5), vy: rr(.8, 2), vz: dz * rr(.6, 1.6) + rr(-.5, .5), s: s * rr(.5, 1.5) }); };

  // かご
  const basket = new T.Group(); scene.add(basket); basket.position.set(BASKET.x, 0, BASKET.z); basket.scale.setScalar(.9);
  { const w = K.weave(); w.wrapS = w.wrapT = T.RepeatWrapping; w.repeat.set(4, 1); const m = Std({ map: w, side: T.DoubleSide, roughness: .75 }), V = (x, y) => new T.Vector2(x, y); add(new T.LatheGeometry([V(.001, .05), V(.6, .05), V(.72, .2), V(.84, .46)], 48), m, 0, 0, 0, basket);
    const rim = add(new T.TorusGeometry(.85, .045, 8, 48), Std({ color: '#b98d55', roughness: .7 }), 0, .47, 0, basket); rim.rotation.x = Math.PI / 2; }

  let P = [], S = {}, grab = null, W = 1, HH = 1;
  const leaves = Array.from({ length: 7 }, (_, k) => K.leafPicture(k)), RAY = new T.Vector3();
  function ground2(x, y) { RAY.set(x / W * 2 - 1, 1 - y / HH * 2, .5).unproject(cam).sub(cam.position); const k = (.12 - cam.position.y) / RAY.y; return [cam.position.x + RAY.x * k, cam.position.z + RAY.z * k]; }

  function start() {
    for (const p of P) { scene.remove(p.g); p.g.children.forEach(m => m.geometry.dispose()); if (p.hole) scene.remove(p.hole); }
    P = meadow().map(q => { const g = plant(q.kind, sc.leafMat); g.position.set(q.x, 0, q.z); g.scale.setScalar(.88 * rr(.94, 1.06)); g.rotation.y = R() * TAU; scene.add(g); return { ...q, g, lift: 0, shake: 0, fly: -1 }; });
    S = { n: 0, order: [0, 1, 2, 3, 4, 5, 6], got: 0, t: 0, end: 0, slips: 0 }; grab = null; const a = R() * 9;
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const x = gx[i], z = gz[j]; let h = .13 + .1 * Math.sin(x * 1.3 + a) * Math.sin(z * 1.1 + a * 2) + .05 * Math.sin(x * 3.1 - z * 2.3 + a) + .02 * Math.sin(x * 8 + z * 7); if (Math.abs(x) > 2.3 || z < -3.3) h = Math.max(h, .1);
      for (const p of P) { const d = Math.hypot(x - p.x, z - p.z) + .05 * Math.sin(Math.atan2(z - p.z, x - p.x) * 3 + p.x * 9), k = Math.exp(-((d / .52) ** 4)); h = lerp(h, p.snow ? .3 : -.07, k); }
      const b = Math.hypot(x - BASKET.x, z - BASKET.z); h = lerp(h, .03, Math.exp(-((b / .95) ** 6))); H[idx(i, j)] = h; }
    flush(); resize(); want();
  }
  const want = () => { S.kind = S.order[S.got]; on('want', S.kind, leaves[S.kind]); };

  function brush(x, z, dx, dz) {
    const r = GATHER.brush, d = Math.hypot(dx, dz), i0 = near(gx, x - r * 1.6), i1 = near(gx, x + r * 1.6), j0 = near(gz, z - r * 1.6), j1 = near(gz, z + r * 1.6); let took = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const n = idx(i, j), ex = gx[i] - x, ez = gz[j] - z, q = Math.hypot(ex, ez); if (Math.hypot(gx[i] - BASKET.x, gz[j] - BASKET.z) < .95) continue;
      if (q < r) { const k = Math.min(H[n] + .07, (1 - (q / r) ** 2) * d * .75); if (k > 0) { H[n] -= k; took += Math.max(0, H[n]); } }
      else if (q < r * 1.6 && H[n] > .03 && ex * dx + ez * dz > 0) H[n] = Math.min(.36, H[n] + d * .05); }
    dirty = true; if (took > .15) { puff(x, .12, z, dx / (d || 1) * 1.1, dz / (d || 1) * 1.1, 2); S.rub = (S.rub || 0) + d; if (S.rub > .16) { S.rub = 0; on('snow'); } }
  }
  function down(x, y, ms) {
    if (S.end) return; const [X, Z] = ground2(x, y); let best = null, bd = GATHER.reach;
    for (const p of P) { const d = Math.hypot(p.x - X, (p.z - .08 - Z) * .9); if (!p.gone && p.kind >= 0 && d < bd) { bd = d; best = p; } }
    const bare = best && depth(best.x, best.z) < GATHER.bare;
    if (bare && best.kind === S.kind) { grab = { p: best, x, y, ly: y, ms, v: 0 }; on('hold'); return; }
    if (bare) { best.shake = 1; on('other'); } grab = { X, Z };
  }
  function move(x, y, ms) {
    if (!grab) return;
    if (!grab.p) { const [X, Z] = ground2(x, y), dx = X - grab.X, dz = Z - grab.Z, d = Math.hypot(dx, dz); if (d < .03) return; const n = Math.min(12, Math.ceil(d / .14)); for (let i = 1; i <= n; i++) brush(grab.X + dx * i / n, grab.Z + dz * i / n, dx / n, dz / n); grab.X = X; grab.Z = Z; return; }
    const dt = Math.max(.001, (ms - grab.ms) / 1000); if (dt < .012) return; // 細かすぎる間隔では、速さを測らない
    grab.v = lerp(grab.v, (grab.ly - y) / HH / dt, Math.min(1, dt / .05)); grab.ly = y; grab.ms = ms; const pulled = (grab.y - y) / HH, p = grab.p, r = judgePull(pulled, grab.v);
    if (r === 'slip') { p.shake = 1.4; p.tug = 0; grab = null; S.slips++; on('slip'); return; }
    p.tug = clamp(pulled / GATHER.pull); p.lean = clamp((x - grab.x) / HH * 5, -.6, .6);
    if (r === 'free') { grab = null; pick(p); }
  }
  const up = () => { if (grab?.p) { grab.p.tug = 0; on('let'); } grab = null; };
  function pick(p) {
    p.gone = true; p.fly = 0; p.n = S.got++; p.from = p.g.position.clone(); p.q0 = p.g.rotation.clone(); puff(p.x, .05, p.z, 0, 0, 5, .035); on('free');
    p.hole = add(new T.CircleGeometry(p.kind > 4 ? .2 : .12, 20), new T.MeshBasicMaterial({ color: '#22160d' }), p.x, .008, p.z); p.hole.rotation.x = -Math.PI / 2; p.hole.castShadow = false;
  }
  function update(dt) {
    S.t += dt; if (dirty) flush();
    for (const p of P) { const g = p.g; p.shake *= Math.exp(-dt * 4); 
      if (p.fly < 0) { p.lift = lerp(p.lift, p.tug || 0, Math.min(1, dt * (p.tug ? 16 : 7))); const k = p.lift; g.position.y = k * k * .3; g.rotation.z = Math.sin(S.t * 26) * .09 * p.shake - (p.lean || 0) * k * .5 + Math.sin(S.t * 1.3 + p.x * 3) * .015; g.rotation.x = Math.sin(S.t * 31) * .05 * k; continue; }
      if (p.fly < 1) { p.fly = Math.min(1, p.fly + dt / 1.1); const a = ease(clamp(p.fly / .35)), b = ease(clamp((p.fly - .35) / .65)), i = p.n, root = i > 4, w = root ? (i - 5.5) * 2 : i - 2, tx = BASKET.x + (root ? w * .2 : w * .22), tz = BASKET.z + (root ? .26 : -.2 - Math.abs(w) * -.05); // 葉ものは奥、根のあるものは手前
        g.position.set(lerp(p.from.x, tx, b), lerp(p.from.y + a * .95, (root ? .44 : .5) + (i % 2) * .05, b), lerp(p.from.z, tz, b)); g.rotation.set(lerp(p.q0.x, root ? -1.38 : -1.05, b), lerp(p.q0.y % TAU, i, b), lerp(p.q0.z, root ? w * .5 : -w * .2, b), 'ZXY'); g.scale.setScalar(lerp(.88, .6, b));
        if (p.fly === 1) { on('basket'); if (S.got < 7) want(); else S.end = .001; } } }
    if (S.end) { const o = S.end; S.end += dt; if (o < 1.5 && S.end >= 1.5) on('done'); }
    fl.forEach((f, i) => { if (f.l <= 0) return; f.l -= dt; f.vy -= 6 * dt; f.x += f.vx * dt; f.y = Math.max(.03, f.y + f.vy * dt); f.z += f.vz * dt; D.position.set(f.x, f.y, f.z); D.scale.setScalar(f.l > 0 ? f.s * Math.min(1, f.l * 5) : 0); D.updateMatrix(); bits.setMatrixAt(i, D.matrix); bits.instanceMatrix.needsUpdate = true; });
    const e = ease(clamp((S.end - .2) / 1.3)); cam.position.set(0, lerp(7.6, 4.3, e), lerp(6.1, 5.1, e)); at.set(0, 0, lerp(-.15, 3.95, e)); cam.lookAt(at);
  }
  function resize() { W = gl.domElement.clientWidth; HH = gl.domElement.clientHeight; if (!W || !HH) return; cam.aspect = W / HH; cam.fov = Math.max(47, 2 * Math.atan(1.95 / (9.7 * cam.aspect)) * 180 / Math.PI); cam.updateProjectionMatrix(); update(0); }
  /** 共有用：かごを真上から */
  function photo(size) { const a = cam.aspect, f = cam.fov; gl.setPixelRatio(1); gl.setSize(size, size, false); cam.aspect = 1; cam.fov = 34; cam.position.set(0, 4, BASKET.z + 1.5); cam.lookAt(0, .3, BASKET.z + .02); cam.updateProjectionMatrix(); gl.render(scene, cam); const c = document.createElement('canvas'); c.width = c.height = size; c.getContext('2d').drawImage(gl.domElement, 0, 0); cam.aspect = a; cam.fov = f; sc.resize(); resize(); gl.render(scene, cam); return c; }
  return { start, down, move, up, update, resize, photo, render: () => { if (++S.n % 2) gl.shadowMap.needsUpdate = true; gl.render(scene, cam); }, noShadow() { sun.castShadow = false; }, dev: { cam, scene, pick, get P() { return P; }, get S() { return S; }, depth } };
}
