import * as T from './three.min.js';
import { CFG, RECIPES } from './config.js';
import { brown } from './rules.js';
import * as K from './look.js';

const R = Math.random, rr = (a, b) => a + R() * (b - a), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t, TAU = 6.2832;
const col = h => new T.Color(h), V2 = (x, y) => new T.Vector2(x, y);
const mat4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), new T.Vector3(sx, sy, sz));

// ---- 形を1つのメッシュにまとめる ----
export class Build {
  p = []; n = []; c = []; u = [];
  add(g, color, m, uv) { // uv: 葉の絵の中の1点か、[x0,y0,x1,y1]
    g = g.index ? g.toNonIndexed() : g.clone(); if (m) g.applyMatrix4(m);
    const A = g.attributes, q = col(color), [x0, y0, x1, y1] = uv;
    for (let i = 0; i < A.position.count; i++) {
      this.p.push(A.position.getX(i), A.position.getY(i), A.position.getZ(i)); this.n.push(A.normal.getX(i), A.normal.getY(i), A.normal.getZ(i));
      this.c.push(q.r, q.g, q.b); this.u.push(lerp(x0, x1, A.uv.getX(i)), lerp(y0, y1, A.uv.getY(i)));
    }
  }
  mesh(mat) {
    const g = new T.BufferGeometry();
    for (const [k, v, s] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['uv', this.u, 2]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(v), s));
    return new T.Mesh(g, mat);
  }
}
export const WHITE = [...K.cell(7, .05, .1), ...K.cell(7, .45, .9)];
export const STEM = [...K.cell(7, .55, .1), ...K.cell(7, .95, .9)];
const X0 = 1.18, LEN = 2.36, BOARD_Y = .22;

/** 七草の1種を、拍ごとの輪切りに分けて作る */
function herb(kind, n, mat) {
  const S = Array.from({ length: n }, () => new Build()), w = LEN / n, at = x => S[clamp(Math.floor((X0 - x) / w), 0, n - 1)];
  // 葉1枚：根もと(x,z)から左へ伸びる、反りのある面。切る位置ごとに分ける
  const leaf = (k, x, z, ang, L, W, y, arch = .2, fold = .25) => {
    const nu = 16, P = [], tint = rr(.72, 1.18), warm = rr(.9, 1.15), tw = rr(-.25, .25), ca = Math.cos(ang), sa = Math.sin(ang), wob = rr(0, 6);
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= 2; j++) {
      const u = i / nu, v = j / 2 - .5, a = u * L, b = v * W, h = y + Math.sin(u * 2.6) * arch * L * .5 + Math.abs(v) * W * fold + v * W * tw + Math.sin(u * 9 + wob + j * 2) * .012;
      P.push([x - a * ca - b * sa, Math.max(.012, h), z + a * sa - b * ca, u, v + .5]);
    }
    for (let i = 0; i < nu; i++) { const mid = (P[i * 3 + 1][0] + P[i * 3 + 4][0]) / 2, B = at(mid);
      for (let j = 0; j < 2; j++) { const q = [i * 3 + j, i * 3 + j + 1, i * 3 + j + 3, i * 3 + j + 1, i * 3 + j + 4, i * 3 + j + 3].map(t => P[t]);
        const e1 = new T.Vector3(q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]), e2 = new T.Vector3(q[2][0] - q[0][0], q[2][1] - q[0][1], q[2][2] - q[0][2]), N = e1.cross(e2).normalize(); if (N.y < 0) N.negate();
        for (const t of q) { B.p.push(t[0], t[1], t[2]); B.n.push(N.x, N.y, N.z); B.c.push(tint * warm, tint, tint * .9); B.u.push(...K.cell(k, t[3], t[4])); } } }
  };
  const cyl = new T.CylinderGeometry(1, 1, 1, 7, 1, true);
  const stem = (xa, za, xb, zb, r, c = '#fff', y = .03) => { const m = Math.max(1, Math.ceil(Math.abs(xb - xa) / w * 1.01));
    for (let i = 0; i < m; i++) { const x1 = lerp(xa, xb, i / m), z1 = lerp(za, zb, i / m), x2 = lerp(xa, xb, (i + 1) / m), z2 = lerp(za, zb, (i + 1) / m), L = Math.hypot(x2 - x1, z2 - z1); at((x1 + x2) / 2).add(cyl, c, mat4((x1 + x2) / 2, y, (z1 + z2) / 2, 0, -Math.atan2(z2 - z1, x2 - x1), Math.PI / 2, r, L * 1.02, r), STEM); } };
  // 根：なめらかな丸みの面を、切る位置ごとに分ける。首のあたりは緑にぼかす
  const root = (xa, xb, f, neck) => { const Y = f((xa + xb) / 2) * .95, w1 = col('#fffdf6'), g1 = col('#c3da8c'), c = new T.Color(), N = 26, rad = (x, a) => Math.max(.003, f(x)) * (1 + .014 * Math.sin(a * 3 + x * 5) + .008 * Math.sin(x * 23 + a * 2)); let B;
    const put = (x, a, r, n) => { const t = clamp((neck + .2 - x + .03 * Math.sin(a * 5)) / .3); c.lerpColors(w1, g1, t * t * (3 - 2 * t)); B.p.push(x, Y + Math.cos(a) * r, Math.sin(a) * r); B.n.push(...n); B.c.push(c.r, c.g, c.b); B.u.push(lerp(WHITE[0], WHITE[2], Math.abs(1 - a / 3.1416)), lerp(WHITE[1], WHITE[3], (x + 1.2) / 2.4)); };
    const side = (x, a) => { const d = clamp((f(x + .008) - f(x - .008)) / .016, -4, 4), l = 1 / Math.hypot(d, 1); return [-d * l, Math.cos(a) * l, Math.sin(a) * l]; };
    for (let i = 0; i < n; i++) { const hi = Math.min(xb, X0 - i * w), lo = Math.max(xa, X0 - (i + 1) * w), q = 9; if (hi <= lo) continue; B = S[i];
      for (let k = 0; k < N; k++) { const a = k / N * TAU, b = (k + 1) / N * TAU;
        for (let j = 0; j < q; j++) { const x = lerp(lo, hi, j / q), y = lerp(lo, hi, (j + 1) / q); for (const [u, t] of [[x, a], [x, b], [y, a], [x, b], [y, b], [y, a]]) put(u, t, rad(u, t), side(u, t)); }
        for (const [x, m] of [[lo, -1], [hi, 1]]) for (const [t, r] of m > 0 ? [[a, 0], [a, 1], [b, 1]] : [[a, 0], [b, 1], [a, 1]]) put(x, t, r && rad(x, t), [m, 0, 0]); } } };
  if (kind === 0) for (let i = 0; i < 9; i++) { const z = (i - 4) * .07; stem(X0, z * .5, .1, z * 1.2, .017, '#e6f5cf', .03 + (i % 3) * .03); leaf(0, .35 - (i % 3) * .22, z * 1.15, z * .5 + rr(-.1, .1), 1.2, .66, .05 + (i % 4) * .035); }
  if (kind === 1) for (let i = 0; i < 12; i++) leaf(1, X0 - R() * .08, (i - 5.5) * .012, (i - 5.5) * .062, rr(1.75, 2.25), rr(.34, .44), .03 + (i % 4) * .035, .14);
  if (kind === 2) for (let i = 0; i < 8; i++) { const z = (i - 3.5) * .085; leaf(2, X0 - R() * .15, z * .7, z * .22, rr(2, 2.25), .6, .04 + (i % 3) * .05, .1); }
  if (kind === 3) for (let i = 0; i < 9; i++) { const z = (i - 4) * .085; leaf(3, X0 - R() * .15, z * .8, z * .3 + rr(-.06, .06), rr(1.9, 2.25), .62, .04 + (i % 3) * .05, .12); }
  if (kind === 4) for (let i = 0; i < 12; i++) leaf(4, X0 - R() * .08, (i - 5.5) * .012, (i - 5.5) * .062, rr(1.7, 2.2), rr(.36, .46), .03 + (i % 4) * .035, .14);
  if (kind === 5) { root(.3, X0 - .02, x => Math.sqrt(Math.max(0, 1 - ((x - .73) / .435) ** 2)) * .42, .34); for (let i = 0; i < 10; i++) { const a = (i - 4.5) * .1; leaf(5, .4, a * .25, a * .85, rr(1.35, 1.55), rr(.5, .62), .22 + R() * .1, .08, .32); } }
  if (kind === 6) { root(-.3, X0, x => x > .88 ? .23 * Math.sqrt(Math.max(.01, (X0 - x) / .3)) : lerp(.27, .23, (x + .3) / 1.18), .02); for (let i = 0; i < 11; i++) { const a = (i - 5) * .1; leaf(6, -.2, a * .25, a * 1.1, rr(.95, 1.12), rr(.4, .5), .18 + R() * .16, .1, .3); } }
  return S.map(b => { const m = b.mesh(mat); m.castShadow = m.receiveShadow = true; return m; });
}
const TINT = ['#6fb23a', '#5f9c33', '#aec08c', '#7cbf45', '#6bad3f', '#579c2e', '#4c8f2c'];
const isRoot = (k, i, n) => k === 5 ? (i + .5) / n < .42 : k === 6 ? (i + .5) / n < .62 : false;

// 鍋の中で仕上げる粥と、フライパンを使う粥
const IN_POT = ['congee', 'oats', 'hobak', 'uji', 'polenta'], IN_PAN = ['caldo', 'kasha', 'khichdi'];
// 椀の色 [外, 内]、汁の色、なめらかさ [混ぜる前, 後]
const LOOK = {
  nana: [['#9c1a0c', '#8f180a'], '#ffffff'], azuki: [['#9c1a0c', '#8f180a'], '#ffffff'], bubur: [['#1f5a62', '#cfdcd6'], '#ffffff'],
  congee: [['#23407f', '#b9cbe2'], '#ffffff', [0, .75]], caldo: [['#4a2c18', '#8a5a34'], '#fff3d6'], oats: [['#3e4d58', '#8b989c'], '#dcc294', [0, .1]],
  hobak: [['#5f7f70', '#b9ccbc'], '#fff6e4', [.1, .88]], kasha: [['#17110e', '#b8791c'], '#e6cfae'], uji: [['#5b3520', '#a06a3c'], '#c39a7c', [.45, .95]],
  khichdi: [['#b9bec2', '#aab0b5'], '#fff2d0'], polenta: [['#c9b894', '#efe6d2'], '#f3c64e', [.35, .7]],
};
const POT = { y: 1.46, z: -1.9, r: 1.22 }, BOWL = { y: .56, z: 2 }, MAP = 128;

export async function createScene(canvas, phone) {
  const gl = new T.WebGLRenderer({ canvas, antialias: !phone || devicePixelRatio < 2, powerPreference: 'high-performance', alpha: false });
  gl.toneMapping = T.NeutralToneMapping; gl.toneMappingExposure = 1.08; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  let dpr = Math.min(devicePixelRatio || 1, phone ? CFG.dprPhone : CFG.dprPC);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(45, 1, .5, 40); scene.background = col('#0e141c');
  const Std = o => new T.MeshStandardMaterial({ roughness: .8, metalness: 0, ...o });
  const add = (g, m, x = 0, y = 0, z = 0, p = scene, sh = 3) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = !!(sh & 1); o.receiveShadow = !!(sh & 2); p.add(o); return o; };

  // 写真の素材（Poly Haven, CC0）。読めない時は色だけで続ける
  const TL = new T.TextureLoader(), tex = async (f, rx, ry, srgb, rot) => { try { const t = await TL.loadAsync(new URL('../assets/tex/' + f + '.jpg', import.meta.url).href); if (srgb) t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); if (rot) t.rotation = rot; t.anisotropy = 4; return t; } catch { return null; } };
  const [PX, tb, tbn, tbr, ok, okn, cl, cln] = await Promise.all([K.pictures(), tex('table', 8, 3, 1), tex('table-n', 8, 3), tex('table-r', 8, 3), tex('oak', .5, .5, 1, Math.PI / 2), tex('oak-n', .5, .5, 0, Math.PI / 2), tex('clay', 6, 2, 1), tex('clay-n', 6, 2)]);

  // 映りこみ：暗い台所に、明るい窓とかまどの火
  { const s = new T.Scene(), B = (c, k) => new T.MeshBasicMaterial({ color: col(c).multiplyScalar(k), side: T.DoubleSide });
    s.add(new T.Mesh(new T.BoxGeometry(20, 12, 20), B('#5a4a40', .8))); const p = (w, h, x, y, z, m) => { const o = new T.Mesh(new T.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.lookAt(0, 0, 0); s.add(o); };
    for (const i of [-1, 0, 1]) for (const j of [0, 1]) p(2.1, 2.1, i * 2.4 - 2, 2.2 + j * 2.4, -8, B('#eaf1ff', 9)); p(7, 3, 5, 5.4, 4, B('#ffdcb0', 1.5)); p(3, 1.4, 0, -2, 8, B('#ff9646', 2)); p(9, 9, 0, -5.8, 0, B('#4a2c18', .7));
    const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(s, .03).texture; pm.dispose(); }
  const sky = new T.HemisphereLight('#b8c8e2', '#5a3b26', .8), sun = new T.DirectionalLight('#ffe7c4', 2), fireL = new T.PointLight('#ff8a35', 0, 5, 1.6);
  sun.position.set(-3.4, 8, -4.2); sun.target.position.set(0, 0, .4); fireL.position.set(0, .5, .35); scene.add(sky, sun, sun.target, fireL);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -4.2, right: 4.2, top: 4.6, bottom: -4.2, near: 1, far: 17 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .025; sun.shadow.radius = phone ? 2.5 : 4;

  // 台所
  const counter = add(new T.PlaneGeometry(32, 12), Std({ map: tb, normalMap: tbn, roughnessMap: tbr, color: tb ? '#d9c7b4' : '#4a2c18', roughness: .85, envMapIntensity: .7 }), 0, 0, 1.2, scene, 2); counter.rotation.x = -Math.PI / 2;
  const wall = Std({ map: cl, normalMap: cln, color: '#e0d2bf', roughness: 1 }); add(new T.PlaneGeometry(36, 12), wall, 0, 5, -5, scene, 2);
  const lamp = new T.PointLight('#ffd9ae', 9, 9, 1.5); lamp.position.set(2.5, 4.2, -3.5); scene.add(lamp); const lamp2 = lamp.clone(); lamp2.position.x = -2.9; lamp2.intensity = 5; scene.add(lamp2); // 土壁を照らす、行灯の明かり
  const beam = Std({ map: tb, color: '#7a6350', roughness: .7 });
  const skyMat = new T.MeshBasicMaterial({ map: PX.window, color: '#2c4468', toneMapped: false }); add(new T.PlaneGeometry(4.2, 3.1), skyMat, 0, 4.5, -4.96, scene, 0);
  for (const [x, w] of [[-2.15, .2], [-.72, .07], [.72, .07], [2.15, .2]]) add(new T.BoxGeometry(w, 3.3, .2), beam, x, 4.5, -4.88, scene, 2); for (const [y, h] of [[-1.6, .22], [0, .07], [1.6, .2]]) add(new T.BoxGeometry(4.5, h, .22), beam, 0, 4.5 + y, -4.87, scene, 2); add(new T.BoxGeometry(5, .12, .5), beam, 0, 2.82, -4.75, scene, 2);
  const shTex = K.canvasTex(64, 64, g => { const q = g.createRadialGradient(32, 32, 10, 32, 32, 32); q.addColorStop(0, 'rgba(6,3,1,.7)'); q.addColorStop(1, 'rgba(6,3,1,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
  const shade = (w, h, x, z, p = scene, y = .006) => { const m = add(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false }), x, y, z, p, 0); m.rotation.x = -Math.PI / 2; return m; };

  const seg = phone ? 48 : 80, lathe = (pts, mat, x, y, z, p) => add(new T.LatheGeometry(new T.SplineCurve(pts.map(q => V2(...q))).getPoints(pts.length * 5), seg), mat, x, y, z, p);

  // かまど
  const mud = K.clay(256, '#8d7156', '#6c523c', 2); for (const t of Object.values(mud)) t.repeat.set(.55, .55);
  const soil = t => { const q = t.clone(); q.repeat.set(.3, .3); q.needsUpdate = true; return q; }, stoveM = Std({ map: cl ? soil(cl) : mud.map, normalMap: cln ? soil(cln) : mud.normal, normalScale: V2(1.6, 1.6), color: cl ? '#cfab88' : '#fff', roughness: 1 }), soot = new T.MeshBasicMaterial({ color: '#120905' });
  { const s = new T.Shape(); s.moveTo(-1.95, 0); s.lineTo(-1.95, .68); s.quadraticCurveTo(-1.95, .78, -1.85, .78); s.lineTo(1.85, .78); s.quadraticCurveTo(1.95, .78, 1.95, .68); s.lineTo(1.95, 0); s.lineTo(.7, 0); s.lineTo(.7, .2); s.quadraticCurveTo(.68, .6, 0, .62); s.quadraticCurveTo(-.68, .6, -.7, .2); s.lineTo(-.7, 0);
    add(new T.ExtrudeGeometry(s, { depth: 3.3, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 2, curveSegments: 10 }), stoveM, 0, 0, -3.6); add(new T.PlaneGeometry(1.5, .7), soot, 0, .32, -.95, scene, 0); shade(5, 4.4, 0, -1.7);
    add(new T.PlaneGeometry(2.8, .84), new T.MeshBasicMaterial({ map: K.canvasTex(280, 84, g => { g.filter = 'blur(9px)'; g.fillStyle = 'rgba(10,5,2,.8)'; g.beginPath(); g.ellipse(140, 84, 84, 74, 0, 0, 7); g.fill(); g.filter = 'none'; g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.beginPath(); g.ellipse(140, 84, 70, 62, 0, 0, 7); g.fill(); }), transparent: true, depthWrite: false }), 0, .42, -.243, scene, 0); }
  const logM = Std({ map: PX.bark, vertexColors: true, color: '#d9c3ac', roughness: .95, bumpMap: PX.bark, bumpScale: 2.5 }), endM = Std({ map: ok, vertexColors: true, color: '#e6c79a' }), log = new T.Group(); scene.add(log);
  for (const [x, y, r, a, l] of [[-.14, .1, .1, .1, 1.5], [.13, .09, .085, -.13, 1.35], [0, .24, .09, .02, 1.45]]) { const g = new T.CylinderGeometry(r, r * 1.1, l, 14, 9), q = g.attributes.position, c = []; for (let i = 0; i < q.count; i++) { const X = q.getX(i), Y = q.getY(i), Z = q.getZ(i), a = Math.atan2(Z, X), k = 1 + .09 * Math.sin(a * 2 + x * 20) + .05 * Math.sin(a * 5 + Y * 3), burnt = clamp((Y / l + .32 + .05 * Math.sin(a * 4)) / .3) * .93 + .07; q.setXYZ(i, X * k + Math.sin(Y * 3 + x * 9) * .02, Y, Z * k); c.push(burnt, burnt, burnt); } g.setAttribute('color', new T.BufferAttribute(new Float32Array(c), 3)); g.computeVertexNormals();
    const m = add(g, [logM, endM, endM], x, y, .02, log); m.rotation.set(Math.PI / 2, 0, a); }
  const FLAME = `vec2 p=vMapUv;float s=seed*7.3,q=time*1.5+s;float n1=vn(vec2(p.x*3.+s,p.y*2.4-q)),n2=vn(vec2(p.x*7.-s,p.y*5.-q*1.9)),n=n1*.65+n2*.35;p.x+=(n-.5)*.75*p.y;float w=.44*pow(max(0.,1.-p.y),.75)+.02,i=smoothstep(1.,.15,abs(p.x-.5)/w)*smoothstep(.02,.34,p.y)*smoothstep(1.,.3,p.y+(1.-n)*.45);diffuseColor.rgb*=mix(vec3(1.,.16,.01),mix(vec3(1.,.5,.08),vec3(1.,.9,.55),smoothstep(.55,1.,i)),smoothstep(.05,.6,i))*i*.62;`, burnT = { value: 0 };
  const burning = (m, seed) => { m.onBeforeCompile = s => { s.uniforms.time = burnT; s.uniforms.seed = { value: seed }; s.fragmentShader = 'uniform float time,seed;float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}\n' + s.fragmentShader.replace('#include <map_fragment>', FLAME); }; return m; };
  const em = PX.bark, flames = Array.from({ length: 7 }, (_, i) => { const m = add(new T.PlaneGeometry(.62, .9), burning(new T.MeshBasicMaterial({ map: em, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }), i), (i - 3) * .15, .3, -.42 - (i % 2) * .12, scene, 0); m.userData.p = R() * 9; return m; });
  // 熾火
  const ember = add(new T.PlaneGeometry(1.34, .9), new T.MeshBasicMaterial({ toneMapped: false, map: K.canvasTex(256, 168, (g, w, h) => { g.fillStyle = '#0c0503'; g.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { const x = R() * w, y = R() * h, k = Math.exp(-(((x - w / 2) / 80) ** 2) - ((y - h * .45) / 55) ** 2) * rr(.3, 1); g.fillStyle = R() < .45 ? '#140a07' : `rgb(${40 + 215 * k | 0},${12 + 110 * k * k | 0},${6 + 30 * k ** 3 | 0})`; g.beginPath(); g.ellipse(x, y, rr(4, 13), rr(3, 8), R() * 3, 0, 7); g.fill(); } }) }), 0, .014, -.74, scene, 0); ember.rotation.x = -Math.PI / 2;
  const glow = add(new T.PlaneGeometry(2.6, 1.9), new T.MeshBasicMaterial({ map: K.canvasTex(64, 64, g => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#ff8a30'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }), transparent: true, blending: T.AdditiveBlending, depthWrite: false }), 0, .012, .15, scene, 0); glow.rotation.x = -Math.PI / 2;

  // 土鍋
  const cy = K.clay(256, '#4b3a30', '#2e231d', 1.2); for (const t of Object.values(cy)) t.repeat.set(4, 1);
  const glaze = Std({ map: cy.map, normalMap: cy.normal, color: '#b8a89c', roughness: .34, side: T.DoubleSide }), base = POT.y - .98;
  lathe([[.8, .1], [1.15, .2], [1.4, .48], [1.49, .8], [1.5, 1.02], [1.53, 1.14], [1.5, 1.21], [1.43, 1.2], [1.37, 1.1], [1.33, .95], [1.27, .8]], glaze, 0, base, POT.z);
  for (const s of [-1, 1]) { const h = add(new T.TorusGeometry(.25, .085, 10, 20, Math.PI), glaze, s * 1.46, base + .95, POT.z); h.rotation.set(Math.PI / 2, 0, -s * Math.PI / 2); h.scale.z = .75; }

  // 粥：草の1枚1枚から色がにじむ。届く時刻は前もって計算した絵から読む
  const [B, A] = PX.rice, mapData = new Uint8Array(MAP * MAP * 4), dye = new T.DataTexture(mapData, MAP, MAP); dye.minFilter = dye.magFilter = T.LinearFilter;
  const U = { riceB: { value: B.map }, normB: { value: B.normal }, open: { value: .4 }, dye: { value: dye }, t: { value: -1 }, age: { value: 0 }, gain: { value: 1 }, flatK: { value: 0 }, smoothV: { value: 1 }, fresh: { value: col('#fff') }, old: { value: col('#fff') } };
  const C0 = [], soup = Std({ vertexColors: true, map: A.map, normalMap: A.normal, roughness: .36, envMapIntensity: .7, normalScale: V2(.85, .85) });
  soup.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.fragmentShader = 'uniform sampler2D riceB,normB,dye;uniform float open,t,age,gain,smoothV,flatK;uniform vec3 fresh,old;\nvec3 riceN(vec4 q){vec2 n=q.rg*2.-1.;return vec3(q.rg,sqrt(max(.05,1.-dot(n,n)))*.5+.5);}\n' + s.fragmentShader
      .replace('#include <map_fragment>', `vec4 rq=mix(texture2D(riceB,vMapUv),texture2D(map,vMapUv),open);rq.a=mix(texture2D(normB,vMapUv).b,texture2D(normalMap,vMapUv).b,open);vec3 rc=rq.rgb*mix(vec3(.93,.895,.82),vec3(1.),smoothstep(.2,.75,rq.a));rc=mix(rc,vec3(.93,.9,.83),flatK);float wet=max(flatK,1.-smoothstep(.28,.5,rq.a));vec4 dm=texture2D(dye,vMapUv);
float ar=dm.r*3.,dg=smoothstep(ar,ar+.3,t)*dm.g*gain;vec3 dc=mix(fresh,old,age);diffuseColor.rgb*=rc*mix(vec3(1.),dc,min(dg,1.));float fr=exp(-abs(t-ar-.1)*12.)*step(0.,t)*dm.g;`)
      .replace('#include <normal_fragment_maps>', T.ShaderChunk.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv ).xyz', 'riceN(mix(texture2D(normB,vNormalMapUv),texture2D(normalMap,vNormalMapUv),open))'))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness*1.25,roughness*.42,wet*smoothV);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*mix(vec3(.05,.044,.034),vec3(.13,.112,.08),wet)+fresh*fr*.5;');
  };
  // 粥の面：ふちが器に吸いついて少し上がり、影が落ちる
  const disc = (r, zoom, m = soup) => {
    const g = new T.BufferGeometry(), P = [], N = [], Q = [], I = [], L = [0, .35, .65, .82, .9, .94, .97, .988, 1], n = L.length;
    L.forEach((k, j) => { for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, e = clamp((k - .9) / .1), w = r * k * (1 + e * .007 * (Math.sin(a * 5 + 1) + Math.sin(a * 11))), x = Math.cos(a) * w, y = Math.sin(a) * w, d = 1 - .5 * e ** 1.6; P.push(x, y, e * e * r * .018); N.push(0, 0, 1); Q.push((x / r * .5) * zoom + .5, (y / r * .5) * zoom + .5); C0.push(d, d * lerp(1, .93, e), d * lerp(1, .82, e)); if (j < n - 1 && i < seg) { const q = j * (seg + 1) + i, t = q + seg + 1; I.push(q, t, t + 1, q, t + 1, q + 1); } } });
    for (const [k, v, z] of [['position', P, 3], ['normal', N, 3], ['uv', Q, 2], ['color', C0.splice(0), 3]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(v), z)); g.setIndex(I); g.computeVertexNormals();
    const o = new T.Mesh(g, m); o.rotation.x = -Math.PI / 2; o.receiveShadow = true; return o; };
  const potSoup = disc(1.35, 1); potSoup.position.set(0, POT.y - .03, POT.z); scene.add(potSoup);
  const fm = PX.foam, foamM = Std({ map: fm.map, normalMap: fm.normal, roughness: .2, normalScale: V2(1.15, 1.15), emissive: '#1d1a15', transparent: true, opacity: 0 }); const foam = add(new T.SphereGeometry(1.44, seg, 10, 0, TAU, 0, .62), foamM, 0, 0, POT.z, scene, 2);
  { const u = foam.geometry.attributes, p = u.position; for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)) / (1.44 * Math.sin(.62)); p.setY(i, (1 - r ** 3) * .09); p.setX(i, p.getX(i) / Math.sin(.62)); p.setZ(i, p.getZ(i) / Math.sin(.62)); u.uv.setXY(i, p.getX(i) / 1.9 + .5, p.getZ(i) / 1.9 + .5); } foam.geometry.computeVertexNormals(); }
  const drips = Array.from({ length: 9 }, (_, i) => { const a = .35 + i * .3, m = add(new T.SphereGeometry(.12, 12, 8), foamM, Math.cos(a) * 1.5, 0, POT.z + Math.sin(a) * 1.5, scene, 1); m.userData = { l: rr(.35, .8), a }; m.visible = false; return m; });
  const bubM = Std({ color: '#fffaf0', transparent: true, opacity: .45, roughness: .04, envMapIntensity: 1.6 }), bubbles = Array.from({ length: phone ? 8 : 14 }, () => { const m = add(new T.SphereGeometry(.08, 14, 7, 0, TAU, 0, 1.5), bubM, 0, -5, 0, scene, 0); m.userData = { p: .99 - R() * .01, s: 0 }; return m; });

  // まな板と菜切り包丁
  const table = new T.Group(); scene.add(table); shade(3.9, 2.7, .05, 1.9, table);
  const slab = (w, d, h, r) => { const s = new T.Shape(), x = w / 2 - .03, y = d / 2 - .03; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); const g = new T.ExtrudeGeometry(s, { depth: h - .06, bevelSize: .03, bevelThickness: .03, bevelSegments: 3, curveSegments: 6 }); g.rotateX(-Math.PI / 2); g.translate(0, .03, 0); return g; };
  const board = new T.Group(); table.add(board); add(slab(3.1, 1.95, BOARD_Y, .08), Std({ map: ok, normalMap: okn, color: '#fff0d6', roughness: .62, envMapIntensity: .6 }), 0, 0, 1.85, board);
  { const m = add(new T.PlaneGeometry(2.9, 1.8), new T.MeshBasicMaterial({ map: K.canvasTex(1024, 640, (g, w, h) => { for (let i = 0; i < 46; i++) { const x = w * (.5 + (R() + R() + R() - 1.5) * .6), y = h * (.5 + (R() - .5) * .7), l = rr(50, 260), a = rr(-.3, .3); for (const [o, c] of [[0, 'rgba(70,40,15,A)'], [1.4, 'rgba(255,235,200,A)']]) { g.strokeStyle = c.replace('A', rr(.05, .22)); g.lineWidth = rr(.7, 1.5); g.beginPath(); g.moveTo(x + o - a * l / 2, y - l / 2); g.lineTo(x + o + a * l / 2, y + l / 2); g.stroke(); } } g.filter = 'blur(22px)'; for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(60,34,14,${rr(.05, .14)})`; g.beginPath(); g.ellipse(rr(.15, .85) * w, rr(.2, .8) * h, rr(50, 170), rr(30, 90), R() * 3, 0, 7); g.fill(); } }), transparent: true, depthWrite: false }), 0, BOARD_Y + .0015, 1.85, board, 0); m.rotation.x = -Math.PI / 2; } // 使いこんだ刃のあとと、水のしみ
  const knife = new T.Group(); table.add(knife);
  { const s = new T.Shape(); s.moveTo(-.66, .03); s.quadraticCurveTo(0, -.012, .64, .02); s.lineTo(.64, .44); s.lineTo(-.5, .47); s.quadraticCurveTo(-.66, .44, -.66, .32);
    const steel = Std({ color: '#c9d0d4', metalness: .95, roughness: .24, envMapIntensity: 1.5 }), b = add(new T.ExtrudeGeometry(s, { depth: .016, bevelEnabled: false }), steel, .008, 0, 0, knife); b.rotation.y = -Math.PI / 2;
    const e = new T.Shape(); e.moveTo(-.655, .035); e.quadraticCurveTo(0, -.008, .635, .024); e.lineTo(.635, .12); e.quadraticCurveTo(.2, .075, -.1, .115); e.quadraticCurveTo(-.4, .07, -.655, .13); for (const q of [.0125, -.0095]) { const m = add(new T.ExtrudeGeometry(e, { depth: .001, bevelEnabled: false }), Std({ color: '#f2f5f6', metalness: .8, roughness: .42 }), q, 0, 0, knife, 0); m.rotation.y = -Math.PI / 2; }
    const h = add(new T.CylinderGeometry(.058, .068, .86, 16), Std({ map: ok, color: '#f3dcb2', roughness: .55 }), 0, .36, 1.08, knife); h.rotation.x = Math.PI / 2; h.scale.x = .82; const k = add(new T.CylinderGeometry(.07, .066, .16, 16), Std({ color: '#1a1512', roughness: .25 }), 0, .36, .72, knife); k.rotation.x = Math.PI / 2; k.scale.x = .85; add(new T.BoxGeometry(.03, .08, .1), steel, 0, .36, .63, knife); }

  // 七草
  const leafMat = Std({ map: PX.leaf, normalMap: PX.leafN, normalScale: V2(.9, .9), vertexColors: true, side: T.DoubleSide, alphaTest: .45, roughness: .55, envMapIntensity: .6, emissive: '#0d1a05' }), herbs = new Map();
  function makeHerbs(order) { herbs.forEach(g => { table.remove(g); g.children.forEach(m => m.geometry.dispose()); }); herbs.clear(); order.forEach((k, i) => { const g = new T.Group(); herb(k, CFG.slices[i], leafMat).forEach(m => g.add(m)); g.position.set(0, BOARD_Y, 2.1); g.visible = false; table.add(g); herbs.set(i, g); }); }

  // すり鉢とすりこぎ（小豆粥）
  const mortar = new T.Group(); table.add(mortar); mortar.position.z = 1.9; const MY = .3;
  { const r = K.clay(256, '#7a4a30', '#4e2e1e', 1); for (const t of Object.values(r)) t.repeat.set(5, 1); 
    const ins = K.canvasTex(512, 64, (g, w, h) => { g.fillStyle = '#b88a63'; g.fillRect(0, 0, w, h); for (let i = 0; i < 128; i++) { g.strokeStyle = i % 2 ? '#7c5334' : '#dab68c'; g.lineWidth = 2; g.beginPath(); g.moveTo(i * 4, 0); g.lineTo(i * 4 + (i % 16) * .6, h); g.stroke(); } });
    lathe([[.5, 0], [.62, .05], [.9, .35], [1.25, .8], [1.36, .88], [1.3, .95]], Std({ map: r.map, normalMap: r.normal, roughness: .3, side: T.DoubleSide }), 0, 0, 0, mortar); lathe([[1.3, .95], [1.22, .88], [.85, .42], [.5, .16], [.001, .12]], Std({ map: ins, roughness: .75, side: T.DoubleSide }), 0, 0, 0, mortar); shade(3.6, 3.4, 0, 0, mortar); }
  const paste = disc(.62, .6, Std({ map: fm.map, normalMap: fm.normal, color: '#7a2d22', roughness: .45 })); paste.position.y = .29; mortar.add(paste);
  const pestle = new T.Group(); mortar.add(pestle); { const m = Std({ map: ok, color: '#d8b98d', roughness: .6 }); add(new T.CylinderGeometry(.1, .15, 1.9, 16), m, 0, .95, 0, pestle); add(new T.SphereGeometry(.15, 16, 10), m, 0, .02, 0, pestle); }

  // 切れはし・豆・具（まとめて描く）
  const bit = (() => { const g = new T.PlaneGeometry(1.15, 1, 3, 2); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, .16 * x * x * 1.4 - .1 * z * z + Math.sin(x * 5 + z * 4) * .035); } g.computeVertexNormals(); return g; })(); // 反りのある小さな葉
  const warp = (g, f) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(p.getX(i), p.getY(i), p.getZ(i))); const n = g.attributes.normal.clone(); g.computeVertexNormals(); if (g.type === 'SphereGeometry') for (let i = 0; i < n.count; i++) if (p.getX(i) ** 2 + p.getZ(i) ** 2 < .003 || i % 13 === 0 || i % 13 === 12) g.attributes.normal.setXYZ(i, n.getX(i), n.getY(i), n.getZ(i)); return g; };
  // 包丁で切ったものらしく、少し曲がって不ぞろいな形
  const stick = new T.CylinderGeometry(.5, .4, 1, 9, 5); stick.rotateZ(Math.PI / 2); warp(stick, (x, y, z) => [x, y * (1 + .12 * Math.sin(x * 9)) + x * x * .5, z * (1 - .1 * Math.sin(x * 7)) + Math.sin(x * 4) * .16]);
  const chip = warp(new T.CylinderGeometry(.5, .47, .2, 18, 1, false, 0, Math.PI), (x, y, z) => { const a = Math.atan2(z, x), k = 1 + .06 * Math.sin(a * 5) - .07 * Math.sin(a * 3 + 1); return [x * k, y + x * x * .45 - z * z * .3, z * k]; });
  const ball = warp(new T.SphereGeometry(.5, 12, 9), (x, y, z) => { const k = 1 + .05 * Math.sin(x * 7 + z * 3) * Math.cos(y * 5) + .035 * Math.sin(z * 9); return [x * k, y * k * (1 - .1 * Math.exp(-(x * x + z * z) * 40)), z * k]; });
  const bitMat = Std({ map: PX.bits, side: T.DoubleSide, alphaTest: .5, roughness: .42, envMapIntensity: .8 }), stickMat = Std({ map: K.skin(1), roughness: .5 }), chipMat = Std({ map: K.slice(), transparent: true, roughness: .22, color: '#fff' }), ballMat = Std({ map: K.skin(0), roughness: .34 });
  bitMat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=(uv+vec2(float(gl_InstanceID%4),float(gl_InstanceID/4%2)))/vec2(4.,2.);'); }; // 8つのかけらを使い分ける
  const MATS = [bitMat, stickMat, chipMat, ballMat], inst = [[bit, bitMat, 300], [stick, stickMat, 170], [chip, chipMat, 150], [ball, ballMat, 260]].map(([g, m, n]) => { const o = new T.InstancedMesh(g, m, n); o.instanceMatrix.array.fill(0); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.setColorAt(0, col('#fff')); scene.add(o); return o; });
  const touchM = new T.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false, opacity: .34 }), flat = new T.PlaneGeometry(1.7, 1.7); flat.rotateX(-Math.PI / 2);
  touchM.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', 'vec3 c0=instanceMatrix[3].xyz;float s0=.5*(length(instanceMatrix[0].xyz)+length(instanceMatrix[2].xyz));vec4 mvPosition=modelViewMatrix*vec4(c0+vec3(position.x*s0+s0*.1,-.012,position.z*s0+s0*.16),1.);gl_Position=projectionMatrix*mvPosition;'); };
  const touch = inst.map(I => { const o = new T.InstancedMesh(flat, touchM, 1); o.instanceMatrix = I.instanceMatrix; o.frustumCulled = false; scene.add(o); return o; }); // 触れた所の、やわらかい影
  let pieces = [], busy = false; const D = new T.Object3D(); D.rotation.order = 'YXZ';
  const draw = (p, x, y, z, k = p.k) => { D.position.set(x, y, z); D.rotation.set(p.rx, p.ry, p.rz); D.scale.set(p.sx * k, p.sy * k, p.sz * k); D.updateMatrix(); inst[p.m].setMatrixAt(p.i, D.matrix); inst[p.m].instanceMatrix.needsUpdate = true; };
  const put = p => draw(p, p.x, p.y, p.z), tintOf = (p, c, j = .16) => { inst[p.m].setColorAt(p.i, col(c).multiplyScalar(rr(1 - j, 1 + j))); inst[p.m].instanceColor.needsUpdate = true; };
  function piece(m, cut, size, color, o) { const I = inst[m]; if (I.count >= I.instanceMatrix.count) return; const p = { m, i: I.count++, cut, size, k: 1, x: 0, y: 0, z: 0, rx: 0, rz: 0, ry: R() * TAU, sx: size * (m ? 1 : rr(.8, 1.35)), sy: size, sz: size * (m ? 1 : rr(.55, 1.05)), ...o }; tintOf(p, color); pieces.push(p); return p; }

  // 椀、しゃもじ、餅、えびせん
  const bowl = new T.Group(); scene.add(bowl); shade(2.9, 2.7, .05, .1, bowl);
  const shu = Std({ color: '#9c1a0c', roughness: .15, side: T.DoubleSide, envMapIntensity: 1.15 }), shuIn = Std({ color: '#8f180a', roughness: .2, side: T.DoubleSide });
  lathe([[.43, 0], [.45, .09], [.47, .12], [.68, .22], [.86, .44], [.95, .68], [.985, .77], [.965, .785]], shu, 0, 0, 0, bowl); lathe([[.965, .785], [.935, .75], [.87, .52], [.7, .32], [.35, .22], [.001, .2]], shuIn, 0, 0, 0, bowl);
  const bowlSoup = disc(.885, .66); bowl.add(bowlSoup);
  const mochi = add(new T.SphereGeometry(.24, 24, 14), Std({ color: '#fffdf6', roughness: .5 }), .12, BOWL.y + .01, -.08, bowl); mochi.scale.set(1.05, .42, .9);
  const krupuk = new T.Group(), krM = Std({ color: '#f3c98f', normalMap: fm.normal, normalScale: V2(.4, .4), emissive: '#3a2410', roughness: .55, side: T.DoubleSide }); bowl.add(krupuk);
  for (let i = 0; i < 3; i++) { const g = new T.CircleGeometry(.25, 22), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const x = p.getX(j), y = p.getY(j), a = Math.atan2(y, x), q = 1 + .09 * Math.sin(a * 5 + i * 2); p.setXYZ(j, x * q, y * q, Math.sin(x * 9 + i) * .05 + Math.cos(y * 8) * .05); } g.computeVertexNormals(); const m = add(g, krM, 0, 0, 0, krupuk); m.userData.i = i; }
  const egg = new T.Group(); bowl.add(egg); { const w = add(new T.SphereGeometry(.24, 24, 14), Std({ color: '#fffdf8', roughness: .35 }), 0, 0, 0, egg); w.scale.set(1.2, .5, .92); const y = add(new T.SphereGeometry(.125, 20, 10), Std({ color: '#f2a91e', roughness: .5, emissive: '#3a1c00' }), .03, .085, 0, egg); y.scale.y = .45; egg.position.set(.2, BOWL.y + .03, .12); egg.rotation.y = .5; }
  // 鉄のフライパン（アロス・カルド）
  const pan = new T.Group(); table.add(pan); pan.position.z = 1.95; { const r = K.clay(256, '#2b2a2a', '#1a1919', .6); for (const q of Object.values(r)) q.repeat.set(4, 1); const iron = Std({ map: r.map, normalMap: r.normal, normalScale: V2(.5, .5), roughness: .42, metalness: .55, side: T.DoubleSide, envMapIntensity: 1.3 });
    lathe([[.001, .05], [.6, .05], [1.02, .07], [1.18, .2], [1.34, .42], [1.37, .44], [1.35, .4], [1.16, .12], [.9, .01], [.001, .01]], iron, 0, 0, 0, pan); const h = add(new T.BoxGeometry(1.5, .06, .2), iron, 1.05, .5, 1.2, pan); h.rotation.set(0, -.85, .12, 'YXZ'); shade(3.5, 3.3, 0, 0, pan); }
  // 混ぜるへらと、追いかける光
  const spoon = new T.Group(); scene.add(spoon); { const w = Std({ map: ok, color: '#d9b483', roughness: .6 }); const b = add(new T.SphereGeometry(.2, 20, 12), w, 0, .1, 0, spoon); b.scale.set(.95, 1.5, .25); add(new T.CylinderGeometry(.045, .06, 3.2, 12), w, 0, 1.75, 0, spoon); spoon.rotation.set(.95, 0, -.5, 'YXZ'); }
  const mark = add(new T.TorusGeometry(.2, .03, 8, 36), new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), 0, 0, 0, scene, 0); add(new T.TorusGeometry(.2, .062, 8, 36), new T.MeshBasicMaterial({ color: '#4a1c08', toneMapped: false }), 0, 0, .05, mark, 0); mark.rotation.x = Math.PI / 2;
  const ladle = new T.Group(); scene.add(ladle); { const w = Std({ map: ok, color: '#dcb98a', roughness: .6, side: T.DoubleSide }); add(new T.SphereGeometry(.34, 20, 10, 0, TAU, 1.57, 1.57), w, 0, 0, 0, ladle).scale.y = .75; const h = add(new T.CylinderGeometry(.035, .05, 1.9, 10), w, .88, .5, 0, ladle); h.rotation.z = -1.05; const q = disc(.325, .28); q.position.y = -.02; ladle.add(q); }
  const ring = add(new T.TorusGeometry(.27, .012, 6, 40), new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .8 }), 0, 0, 0, bowl, 0); ring.rotation.x = Math.PI / 2;

  const puff = K.puff(), steam = Array.from({ length: phone ? 5 : 9 }, (_, i, a) => { const m = add(new T.PlaneGeometry(1.9, 2.3), new T.MeshBasicMaterial({ map: puff, transparent: true, opacity: 0, depthWrite: false }), 0, 0, 0, scene, 0); m.userData = { p: i / (phone ? 5 : 9), x: rr(-.7, .7), r: R() * 6 }; return m; });

  // ---- 状態 ----
  const S = { mode: 'title', recipe: 'nana', dawn: 0, tDawn: 0, time: 0, h: -1, cut: 0, slide: 1, chop: 9, kx: X0, drag: 0, soak: -1, serveT: -1, frozen: 0, camT: 1, heat: .3, foam: 0, lit: 1, hold: false, open: .4, tOpen: .4 };
  const VIEW = { title: [[0, 3.5, 9.8], [0, 2.3, -1]], play: [[0, 8.9, 6.5], [0, .35, .12]], fire: [[0, 5.9, 5], [0, .95, -1.05]], bowl: [[0, 6.35, 3.5], [0, .5, 3.02]], top: [[0, 5.9, 4.3], [0, .5, 2.1]], stir: [[0, 8.2, 2.5], [0, 1.1, -1.15]] };
  const WIDE = [[0, 4.15, 6.5], [0, .66, .5]]; // 横向き：低く近くから見て、まな板と鍋を大きく
  const cp = new T.Vector3(...VIEW.title[0]), ctg = new T.Vector3(...VIEW.title[1]);
  function view(name, sec = 1.1) { S.view = name; S.camT = 0; S.camS = sec; S.from = [cp.clone(), ctg.clone()]; S.to = (name === 'play' && W > H * 1.25 ? WIDE : VIEW[name]).map(v => new T.Vector3(...v)); }
  let W = 0, H = 0; view('title', .01);
  function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; W = w; H = h; gl.setPixelRatio(dpr); gl.setSize(w, h, false); const was = cam.aspect > 1.25; cam.aspect = w / h; fov(); if (S.view === 'play' && was !== cam.aspect > 1.25) view('play', .3); }
  const fov = () => { cam.fov = 2 * Math.atan(Math.max(.206 / cam.aspect, .37)) * 180 / Math.PI; cam.updateProjectionMatrix(); };

  function reset(recipe = S.recipe, order = [0, 1, 2, 3, 4, 5, 6]) {
    S.recipe = recipe; pieces = []; inst.forEach(I => I.count = 0); makeHerbs(order); S.order = order;
    Object.assign(S, { h: -1, cut: 0, slide: 1, chop: 9, kx: X0 + .25, drag: 0, soak: -1, serveT: -1, dawn: 0, tDawn: 0, heat: .3, foam: 0, lit: 1, hold: false, open: .35, tOpen: .35, filled: false, inBowl: [], pasteK: .15, tPaste: .15, grindA: 0, tip: 0, melt: 0, tMelt: 0, grades: [], stirring: false, spin: 0, mark: null, sx: .5, sz: .2, kr: 0, sector: -1 });
    const c = RECIPES[recipe]; U.fresh.value.set(c.fresh); U.old.value.set(c.old); U.t.value = -1; U.age.value = 0;
    table.visible = true; table.position.z = 0; bowl.visible = ladle.visible = bowlSoup.visible = mochi.visible = krupuk.visible = egg.visible = spoon.visible = mark.visible = ring.visible = false; busy = false; bowl.position.set(0, 0, 5.4);
    board.visible = recipe === 'nana'; { const [[a, b], c] = LOOK[recipe], steel = recipe === 'khichdi'; shu.color.set(a); shuIn.color.set(b); soup.color.set(c); for (const m of [shu, shuIn]) { m.metalness = steel ? .7 : 0; m.roughness = steel ? .36 : m === shu ? .15 : .2; } }
    mapData.fill(0); dye.needsUpdate = true; if (recipe === 'hobak') U.t.value = 99; U.gain.value = 1; S.smooth = LOOK[recipe][2] || [0, 0]; S.markK = 1; mortar.visible = recipe === 'azuki'; pan.visible = IN_PAN.includes(recipe); if (recipe === 'bubur' || IN_POT.includes(recipe)) table.visible = false;
    MATS.forEach(m => { m.color.set('#fff'); m.emissive.set('#000'); }); chipMat.opacity = 1;
    if (recipe === 'azuki') for (let i = 0; i < 150; i++) { const a = R() * TAU, r = Math.sqrt(R()) * .62, p = piece(3, -1, rr(.13, .155), i % 5 ? '#7b1f1c' : '#93312a', { sz: .115, sy: .115 }); Object.assign(p, { x: Math.cos(a) * r, z: 1.9 + Math.sin(a) * r, y: MY + .03 + r * r * .28 + R() * .12 }); put(p); }
  }
  // アロス・カルド：ショウガ、にんにくと玉ねぎ、鶏肉、米の順に入れる
  const ADD = [[1, 26, .2, '#e8cf6a', .2], [0, 26, .15, '#f0e3c2', .9], [2, 20, .2, '#ecc9a4', 1], [1, 60, .085, '#fbf6e8', .42]];
  function ingredient(k) { const [m, n, s, c, th] = ADD[k]; for (let i = 0; i < n; i++) { const p = piece(m, k * 9 + i % 9, s * rr(.85, 1.15), c, { grade: 'fine', k0: k }); if (!p) return; p.sy *= th; if (m === 1) p.sz *= th; const a = R() * TAU, r = Math.sqrt(R()) * .95; Object.assign(p, { x: Math.cos(a) * r, z: 1.95 + Math.sin(a) * r, y: 2 }); p.a = { t: 0, d: R() * .15, T: .25, x0: p.x, y0: 1.8, z0: p.z, x1: p.x, y1: .1 + R() * .06, z1: p.z, h: 0, rx: rr(-.3, .3), rz: rr(-.3, .3) }; } busy = true; }
  function toss(grade, n, id) {
    S.tip = -n.dir * (grade === 'bad' ? .5 : 1); const gold = { fine: 1, mid: .5, bad: 0 }[grade];
    for (const p of pieces) { const x = clamp(p.x + n.dir * rr(.15, .55), -.95, .95), q = Math.sqrt(Math.max(0, .92 - x * x)), z = 1.95 + clamp(p.z - 1.95 + rr(-.3, .3), -q, q); p.a = { t: 0, d: R() * .05, T: rr(.26, .36), x0: p.x, y0: p.y, z0: p.z, x1: x, y1: .1 + R() * .08, z1: z, h: grade === 'bad' ? .1 : rr(.25, .75), rx: rr(-.35, .35), rz: rr(-.35, .35) };
      if (R() < .1) { if (grade === 'bad') { tintOf(p, '#4a2c16'); p.grade = 'bad'; } else if (gold && p.grade !== 'bad' && R() < gold) tintOf(p, ['#dba83c', '#dcae5c', '#d29a58', '#f4e3b4'][p.k0]); } } busy = true;
  }
  // オートミール：だま
  function lump(i, n) { const p = piece(3, i, .27, '#cfae78', { grade: 'fine' }); if (!p) return; Object.assign(p, { x: n.x, z: POT.z + n.z, y: POT.y, sy: .2, born: S.time }); put(p); }
  // ホバクチュク：たたいた所から、黄色がにじんで広がる
  function chunk(i, n) { const p = piece(2, i, .5, '#ee8a1c', { grade: 'fine' }); if (!p) return; Object.assign(p, { x: n.x, z: POT.z + n.z, y: POT.y + .04, sy: .6, born: S.time, h0: .6, rx: rr(-.15, .15), rz: rr(-.15, .15) }); put(p); }
  function paint(x, z, r, k) { const cx = (x / 1.35 * .5 + .5) * MAP, cy = (.5 - z / 1.35 * .5) * MAP, q = r * MAP, a = R() * 9; for (let y = Math.max(0, cy - q | 0); y < Math.min(MAP, cy + q); y++) for (let X = Math.max(0, cx - q | 0); X < Math.min(MAP, cx + q); X++) { const dx = (X - cx) / q, dy = (y - cy) / q, d = Math.hypot(dx, dy) * (1 + .18 * Math.sin(Math.atan2(dy, dx) * 5 + a)); if (d < 1) { const o = (y * MAP + X) * 4 + 1; mapData[o] = Math.min(248, mapData[o] + (1 - d * d) * 255 * k); } } dye.needsUpdate = true; }
  // カーシャ：そばの実を18粒ずつ煎る
  function grains(id) { for (const p of pieces) if (!p.a) { const r = Math.hypot(p.x, p.z - 1.95), a = Math.atan2(p.z - 1.95, p.x), q = clamp(r + .3, .62, 1); p.a = { t: 0, d: 0, T: .2, x0: p.x, y0: p.y, z0: p.z, x1: Math.cos(a) * q, y1: .1 + R() * .08, z1: 1.95 + Math.sin(a) * q, h: .1, rx: R(), rz: R() }; }
    for (let i = 0; i < 18; i++) { const p = piece(3, id * 20 + i, rr(.085, .11), '#c9c48e', { grade: 'fine', batch: id }); if (!p) return; p.sx *= .8; const a = R() * TAU, r = Math.sqrt(R()) * .42; Object.assign(p, { x: Math.cos(a) * r, z: 1.95 + Math.sin(a) * r }); p.a = { t: 0, d: R() * .1, T: .22, x0: p.x, y0: 1.6, z0: p.z, x1: p.x, y1: .1 + R() * .05, z1: p.z, h: 0, rx: 0, rz: 0 }; } busy = true; S.batch = id; roast(0); }
  const RO = ['#c9c48e', '#b9793a', '#1d120b'].map(h => col(h)), ROC = new T.Color();
  function roast(r) { S.roast = r; if (r <= 1) ROC.lerpColors(RO[0], RO[1], r ** 1.3); else ROC.lerpColors(RO[1], RO[2], clamp((r - 1) / .5)); pieces.forEach((p, i) => { if (p.batch !== S.batch) return; inst[p.m].setColorAt(p.i, UC.copy(ROC).multiplyScalar(.86 + (i * .37 % 1) * .28)); if (r > 0 && !p.a && R() < .12) { p.ry += 1; p.a = { t: 0, d: 0, T: .16, x0: p.x, y0: p.y, z0: p.z, x1: p.x, y1: p.y, z1: p.z, h: rr(.02, .1), rx: R(), rz: R() }; busy = true; } }); inst[3].instanceColor.needsUpdate = true; }
  const UC = new T.Color();
  // キチュリ：拍ごとに、油の中へスパイス、しょうが、豆、米が入ってはじける
  const SPICE = [[[1, .1, '#7d4f22', .28], [3, .06, '#2b1c16', 1]], [[1, .16, '#e6cd78', .24], [1, .13, '#a8231a', .3]], [[3, .09, '#efc03a', .7]], [[1, .1, '#fbf6e6', .4]]];
  function spice(grade, n, id) { const set = SPICE[n.k], [m, s, c, th] = set[id % set.length]; for (const p of pieces) if (!p.a && R() < .4) { p.a = { t: 0, d: 0, T: .2, x0: p.x, y0: p.y, z0: p.z, x1: clamp(p.x + rr(-.06, .06), -.9, .9), y1: p.y, z1: p.z, h: rr(.05, .3), rx: rr(-.4, .4), rz: rr(-.4, .4) }; }
    for (let i = 0; i < 7; i++) { const p = piece(m, id * 9 + i, s * rr(.85, 1.15), grade === 'bad' ? '#2c1a10' : c, { grade: grade === 'bad' ? 'bad' : 'fine' }); if (!p) break; p.sy *= th; if (m === 1) p.sz *= th; const a = R() * TAU, r = Math.sqrt(R()) * .92; Object.assign(p, { x: Math.cos(a) * r, z: 1.95 + Math.sin(a) * r }); p.a = { t: 0, d: R() * .04, T: .18, x0: p.x * .4, y0: 1.5, z0: 1.95, x1: p.x, y1: .1 + R() * .06, z1: p.z, h: .1, rx: rr(-.3, .3), rz: rr(-.3, .3) }; } busy = true; S.tip = .35; }
  const UP = new T.Vector3(), RAY = new T.Vector3();
  /** 指の位置 → 粥の面の上の場所 */
  function potPoint(px, py) { UP.set(px / W * 2 - 1, 1 - py / H * 2, .5).unproject(cam); RAY.copy(UP).sub(cam.position); const k = (POT.y - cam.position.y) / RAY.y; return [cam.position.x + RAY.x * k, cam.position.z + RAY.z * k - POT.z]; }
  function spoonTo(x, z) { const r = Math.hypot(x, z), q = r > 1.02 ? 1.02 / r : 1; S.sx = x * q; S.sz = z * q; }

  function showHerb(h) { S.h = h; S.cut = 0; S.slide = 0; herbs.forEach((g, i) => g.visible = i === h); }

  /** 1拍ぶんの結果を絵にする。grade: fine / mid / bad */
  function note(grade, n, id) {
    S.tDawn = Math.min(1, id / S.total * .75);
    if (S.recipe === 'nana') return cut(grade, n, id);
    if (S.recipe === 'azuki') { // すった分だけ豆がつぶれ、赤いあんが増える
      const mine = pieces.filter(p => p.cut < 0), q = Math.ceil(150 / S.total), sc = { fine: .36, mid: .66, bad: 1 }[grade];
      mine.slice(0, q).forEach(p => { p.cut = id; if (grade !== 'bad') { const j = sc * rr(.8, 1.2); p.size *= j; p.sx *= j * 1.2; p.sz *= j; p.sy *= j * .6; tintOf(p, '#5d1a17'); p.y = Math.max(MY + .02, p.y - .05); put(p); } p.grade = grade; }); S.tPaste = Math.min(1, S.tPaste + { fine: 1, mid: .55, bad: .1 }[grade] / S.total * .9); return;
    }
    if (S.recipe === 'bubur') return topping(grade, n, id);
    S.grades.push(grade); S.tMelt = Math.min(1, S.tMelt + { fine: 1.15, mid: .6, bad: 0 }[grade] / S.total);
    if (S.recipe === 'caldo') return toss(grade, n, id);
    if (S.recipe === 'khichdi') return spice(grade, n, id);
    if (S.recipe === 'kasha') { roast({ fine: 1, mid: S.roast > 1 ? 1.2 : .7, bad: S.roast > 1 ? 1.5 : .2 }[grade]); for (const p of pieces) if (p.batch === S.batch) p.grade = grade; return; }
    if (S.recipe === 'hobak') { S.spoonHit = .12; if (grade !== 'bad') paint(n.x, n.z, grade === 'fine' ? .34 : .24, grade === 'fine' ? .75 : .45); }
    if (S.recipe === 'oats' || S.recipe === 'hobak') { const p = pieces.find(q => q.cut === id); if (!p) return; if (grade === 'bad') { p.grade = 'bad'; tintOf(p, S.recipe === 'hobak' ? '#c06a14' : '#a8834e'); } else p.gone = .001; }
  }
  function cut(grade, n, id) {
    const h = S.h, c = CFG.slices[h], i = S.cut++, k = S.order[h]; if (i >= c || h < 0) return; herbs.get(h).children[i].visible = false;
    const w = LEN / c, x = X0 - (i + .5) * w, white = isRoot(k, i, c); S.kx = X0 - (i + 1) * w; 
    const count = { fine: 7, mid: 4, bad: 1 }[grade], s = CFG.size[grade];
    for (let j = 0; j < count; j++) { const z = s * rr(.85, 1.15); let m = white ? 2 : j % 4 === 3 ? 1 : 0, o = {};
      if (grade === 'bad' && !white) { m = 1; o = { sy: .065, sz: .065, sx: z }; } else if (m === 1) o = { sy: .034, sz: .034, sx: z * 1.1 };
      const p = piece(m, id, z, m === 1 ? '#a5cf72' : white ? '#fbf9ef' : TINT[k], { ...o, grade }); if (p) fly(p, x + rr(-.1, .1)); }
    if (grade === 'bad' && !white) for (const d of [.5, -.5]) { const p = piece(0, id, s * .66, TINT[k], { sz: s * .5, tail: d, grade }); if (p) fly(p, x); }
  }
  function fly(p, x) { Object.assign(p, { x, y: BOARD_Y + .1, z: 2.1 + rr(-.25, .25) }); p.a = { t: 0, d: 0, T: rr(.2, .32), x0: p.x, y0: p.y, z0: p.z, x1: clamp(x * .8 + rr(-.24, .24), -1.25, 1.25), y1: BOARD_Y + .03 + R() * pieces.length * .0007, z1: 1.16 + rr(-.16, .24), h: rr(.15, .4), rx: rr(-.35, .35), rz: rr(-.35, .35) }; busy = true; }

  // 具：6種を、椀の6か所へ
  const TOP = [ // [形, 数, 大きさ, 色, 伸び]
    [1, 9, .3, '#e0b88a', .12], [2, 7, .2, '#dca052', .8], [3, 12, .085, '#e8c56a', 1], [0, 13, .1, '#6fae3e', 1], [0, 12, .1, '#8f4f22', .7], [1, 7, .2, '#c8502a', .16]];
  const sectorAt = k => k === 5 ? [0, 0] : [Math.cos(k / 5 * TAU - 1.57) * .5, Math.sin(k / 5 * TAU - 1.57) * .5];
  function topping(grade, n, id) {
    const k = n.k, [m, c, s, color, th] = TOP[k], [x, z] = sectorAt(k), sp = { fine: .17, mid: .27, bad: .5 }[grade];
    for (let j = 0; j < Math.ceil(c / 2.2); j++) { const a = R() * TAU, r = Math.sqrt(R()) * sp, far = grade === 'bad' && j % 2, p = piece(m, id, s * rr(.85, 1.15), color, { grade }); if (!p) return; p.sy *= th; if (m === 1) p.sz *= th;
      const ang = Math.atan2(z + .01, x), X = far ? Math.cos(ang + rr(-.5, .5)) * rr(1.05, 1.35) : x + Math.cos(a) * r, Z = far ? Math.sin(ang + rr(-.5, .5)) * rr(1.05, 1.35) : z + Math.sin(a) * r, out = Math.hypot(X, Z) > .9;
      Object.assign(p, { x: X * .9, y: 1.9, z: BOWL.z + Z, out }); p.a = { t: 0, d: j * .012, T: .24, x0: p.x, y0: 1.7, z0: p.z, x1: X, y1: out ? .04 : BOWL.y + .03 + R() * .07, z1: BOWL.z + Z, h: .05, rx: rr(-.4, .4), rz: rr(-.3, .3) }; } busy = true;
  }

  /** にじみの地図。r=届く時刻(3秒で255) g=濃さ */
  function bakeMap(spread) {
    const src = pieces.filter(p => p.m !== 2).filter((p, i, a) => i % Math.ceil(a.length / 90) === 0).map(p => [p.a.x1 / 1.35 * .5 + .5, .5 - (p.a.z1 - POT.z) / 1.35 * .5, p.a.d, .6 + p.size]), ph = [R() * 9, R() * 9, R() * 9], az = S.recipe !== 'nana';
    for (let y = 0; y < MAP; y++) for (let x = 0; x < MAP; x++) {
      const u = (x + .5) / MAP, v = (y + .5) / MAP, nz = Math.sin(u * 31 + ph[0] + Math.sin(v * 17) * 2) * Math.sin(v * 29 + ph[1] + Math.sin(u * 19) * 2) * .5 + Math.sin(u * 71 + v * 53 + ph[2]) * .22; let t = 9, g = 0;
      for (const s of src) { const d = Math.hypot(u - s[0], v - s[1]) * (1 + nz * .35), a = s[2] + d * 5.2 * spread; if (a < t) t = a; g += Math.exp(-d * d * 900) * s[3]; }
      const o = (y * MAP + x) * 4; mapData[o] = clamp(t, 0, spread - .3) / 3 * 255; mapData[o + 1] = clamp(az ? .78 + nz * .2 : .26 + nz * .16 + g * .75, .1, .97) * 255; mapData[o + 3] = 255;
    } dye.needsUpdate = true;
  }
  function release() {
    S.drag = 0; const back = table.position.z; if (S.recipe === 'azuki') pieces.slice(0, 40).forEach((p, i) => { if (p.grade !== 'bad') p.k = .8; });
    pieces.forEach((p, i) => { const a = R() * TAU, r = Math.sqrt((i * .618 + .01) % 1) * (POT.r - .14 - (p.size > .4 ? .2 : 0)) * rr(.9, 1.03); p.z += back; p.a = { t: 0, d: R() * .3, T: .42, x0: p.x, y0: p.y, z0: p.z, x1: Math.cos(a) * r, y1: POT.y + .01, z1: POT.z + Math.sin(a) * r, h: rr(.7, 1.2), rx: rr(-.9, .9), rz: rr(-.9, .9), pour: true }; });
    bakeMap(RECIPES[S.recipe].spread); S.soak = -.42; busy = true; S.tDawn = 1;
  }
  /** 混ぜ終えて、食べごろの時計を動かす */
  function settle() { for (let i = 0; i < MAP * MAP * 4; i += 4) { mapData[i] = 0; mapData[i + 1] = 235; mapData[i + 3] = 255; } dye.needsUpdate = true; S.soak = 0; S.tDawn = 1; spoon.visible = false; }
  // 仕上げにのせるもの [形, 数, 大きさ, 色, 厚み, 置き方]
  const GARNISH = {
    hobak: [[3, 6, .2, '#fffaf0', 1, -.62], [2, 5, .14, '#7c2417', .8, .16], [0, 8, .07, '#6f9a3c', 1, .2]],
    kasha: [[2, 9, .2, '#8a6242', .9, .55], [0, 26, .065, '#4d8f35', 1, .7], [2, 1, .3, '#ffe08a', .8, .05]],
    uji: [[2, 12, .1, '#d9ae78', 1, .34]],
    khichdi: [[0, 24, .08, '#4f9f35', 1, .62], [1, 4, .2, '#b3241a', .18, .5], [2, 1, .26, '#ffe9a0', .7, .05]],
    polenta: [[2, 12, .22, '#7a5236', .9, .42], [0, 20, .07, '#4d9434', 1, .6], [0, 12, .09, '#fff3cf', .6, .55]],
    congee: [[0, 26, .075, '#5fa838', 1, .42], [1, 15, .2, '#ecd98c', .13, .22], [2, 6, .24, '#cf9747', .9, -.62]],
    caldo: [[0, 20, .075, '#5fa838', 1, .75], [0, 22, .075, '#a5662a', .7, .7]],
    oats: [[3, 11, .17, '#2c3566', 1, .3], [3, 6, .2, '#c02c3c', 1, -.5], [2, 7, .17, '#a8743e', .7, .8]],
  };
  function garnish(rec) { const out = []; let g = 0; for (const [m, n, s, c, th, sp] of GARNISH[rec]) { const ba = g++ * 2.3 + .6; for (let i = 0; i < n; i++) { const p = piece(m, 900, s * rr(.85, 1.15), c, { grade: 'fine' }); if (!p) break; p.sy *= th; if (m === 1) p.sz *= th; const a = R() * TAU, r = Math.sqrt(R()) * Math.abs(sp), near = sp < 0, j = rr(-.1, .1), q = .58 + (i % 2 ? .1 : -.06) + rr(-.05, .05); Object.assign(p, { x: near ? Math.cos(ba + (i - n / 2) * .2 + j) * q : Math.cos(a) * r, z: near ? Math.sin(ba + (i - n / 2) * .2 + j) * q : Math.sin(a) * r, y: BOWL.y + (m === 3 ? .045 : .035) + R() * .03, rx: rr(-.35, .35) * (m === 3 ? 6 : 1), rz: rr(-.35, .35) }); out.push(p); } } return out; }
  const showBowl = () => { bowl.visible = true; S.mode = 'serve'; bowl.position.set(0, 0, 5.4); S.bowlIn = 0; S.serveT = -1; };
  /** よそう直前を覚えておき、よそい直す時に戻す */
  let before = null;
  function unserve() {
    S.sent = false; S.frozen = 0; S.drag = 0; if (S.recipe === 'bubur') { S.kr = .001; view('top', .6); return; }
    pieces = before.P; inst.forEach((I, i) => { I.count = before.n[i]; if (before.c[i]) { I.instanceColor.array.set(before.c[i]); I.instanceColor.needsUpdate = true; } }); pieces.forEach(put);
    S.soak = 0; S.inBowl = []; S.filled = bowlSoup.visible = mochi.visible = egg.visible = ladle.visible = false; showBowl(); view('play', .6);
  }
  function serve(t) { if (S.recipe !== 'bubur') before = { P: pieces.map(p => ({ ...p })), n: inst.map(I => I.count), c: inst.map(I => I.instanceColor?.array.slice()) }; S.frozen = t; S.serveT = 0; S.drag0 = bowl.position.z; ladle.visible = true; S.filled = false; }
  function fill() {
    S.filled = true; bowlSoup.visible = true; mochi.visible = S.recipe === 'azuki'; egg.visible = S.recipe === 'caldo';
    if (IN_POT.includes(S.recipe)) { // とけ残りやだまは、そのまま椀に入る
      const bad = S.grades.filter(g => g === 'bad').length, oats = S.recipe === 'oats'; pieces = []; inst.forEach(I => I.count = 0);
      const spread = (m, n, s, c, o) => { for (let i = 0; i < n; i++) { const a = R() * TAU, r = Math.sqrt(R()) * .76, p = piece(m, 800, s * rr(.85, 1.2), c, o(s)); if (p) Object.assign(p, { x: Math.cos(a) * r, z: Math.sin(a) * r, y: BOWL.y + .012, rx: rr(-.15, .15), rz: rr(-.15, .15) }); } };
      if (oats) { spread(0, 90, .11, '#ead3a6', () => ({})); spread(3, Math.min(14, bad), .25, '#a8834e', s => ({ sy: s * .7 })); } else if (S.recipe !== 'congee') spread(S.recipe === 'hobak' ? 2 : 3, Math.min(14, bad), S.recipe === 'hobak' ? .36 : .2, { hobak: '#d97a18', uji: '#8a5f45', polenta: '#d9a63a' }[S.recipe], s => ({ sy: s * .6 })); else spread(1, Math.min(70, bad * 5), .1, '#fffdf2', s => ({ sy: s * .4, sz: s * .4 }));
      garnish(S.recipe); S.inBowl = pieces.slice(); return; }
    const by = new Map(), seen = [], isBig = p => p.grade === 'bad' && p.m !== 2 && p.size > .28;
    for (const p of pieces) { const n = by.get(p.cut) || 0, max = isBig(p) ? 3 : p.grade === 'mid' ? 2 : 3; if (n < max && !(p.m === 1 && !isBig(p) && p.cut % 2)) { by.set(p.cut, n + 1); seen.push(p); } else { p.k = 0; put(p); } }
    const big = seen.filter(isBig), cuts = [...new Set(big.map(p => p.cut))], step = Math.ceil(cuts.length / 12) || 1, hard = S.frozen < RECIPES[S.recipe].softAt && S.recipe === 'nana'; let j = 0;
    for (const p of seen) { const b = isBig(p), nth = cuts.indexOf(p.cut) / step; if (b && nth % 1) { p.k = 0; put(p); continue; }
      const a = b ? nth * 2.39996 : R() * TAU, r = b ? .52 : Math.sqrt((j * .618 + .01) % 1) * .77; j++;
      Object.assign(p, { k: b ? .95 : 1, x: Math.cos(a) * r, z: Math.sin(a) * r, y: BOWL.y + (b ? .1 : p.m === 3 ? .0 : .025), rx: hard ? rr(-1.1, 1.1) : rr(-.25, .25), rz: hard ? rr(-1.1, 1.1) : b ? .22 : rr(-.2, .2), ry: b ? -a : R() * TAU });
      if (p.tail) { p.x = Math.cos(a + p.tail * .3) * .74; p.z = Math.sin(a + p.tail * .3) * .74; p.y += .07; p.ry = -a - p.tail; } if (hard) p.y += .05; }
    S.inBowl = seen.filter(p => p.k); if (IN_PAN.includes(S.recipe)) S.inBowl.push(...garnish(S.recipe));
  }

  const C = (a, b) => [col(a), col(b)], cSky = C('#35507e', '#ffffff'), cWall = C('#c9bfb4', '#f6e8d4'), cA = col('#fff'), cB = new T.Color(.72, .32, .33), eA = col('#000'), eB = new T.Color(.12, .06, .012);
  let tickN = 0;
  function update(dt, phase) {
    S.time += dt; const t = S.time; S.dawn += (S.tDawn - S.dawn) * Math.min(1, dt * .9); const d = S.dawn;
    skyMat.color.lerpColors(...cSky, d); wall.color.lerpColors(...cWall, d); sky.intensity = lerp(1.25, 1.45, d); sun.intensity = lerp(1.35, 2.5, d); sun.color.setRGB(lerp(.86, 1, d), lerp(.9, .89, d), lerp(1, .74, d)); scene.environmentIntensity = lerp(.7, .9, d);
    inst.forEach((I, i) => { touch[i].count = I.count; });
    S.open += (S.tOpen - S.open) * Math.min(1, dt * 1.2); U.open.value = S.open;

    // 火と泡
    const ht = S.heat * S.lit; fireL.intensity = (.7 + ht * 4.2) * (.9 + .1 * Math.sin(t * 17) * Math.sin(t * 7.3)) * S.lit; glow.material.opacity = (.12 + ht * .6) * S.lit;
    ember.material.color.setScalar((.35 + ht * .75) * (.93 + .07 * Math.sin(t * 5.1))); burnT.value = t % 900; for (const f of flames) { const q = f.userData.p + t * 7, s = (.25 + ht * 1.05) * (.8 + .2 * Math.sin(q) + .12 * Math.sin(q * 2.7)); f.scale.set(.8 + ht * .5, s, 1); f.position.y = .1 + s * .4; f.visible = S.lit > .1; f.material.opacity = .9 * S.lit; }
    log.position.set(lerp(-.42, .42, S.heat), 0, lerp(.38, -.1, S.heat));
    const f = S.foam; foam.visible = f > .03; foam.position.y = POT.y - .05 + Math.min(f, 1.12) * .25; const fs = lerp(.9, 1, clamp(f * 2)) * (f > 1 ? 1 + (f - 1) * .4 : 1); foam.scale.set(fs, 1 + Math.sin(t * 9) * .2 * f, fs); foamM.opacity = clamp(f * 2.2, 0, .97); foam.rotation.y = Math.sin(t * .8) * .05;
    for (const m of drips) { const o = clamp((f - 1) * 6) ; m.visible = o > .02; if (m.visible) { m.scale.set(1, o * m.userData.l * 4, .7); m.position.y = POT.y + .22 - o * m.userData.l * .4; } }
    for (const m of bubbles) { const u = m.userData; u.p += dt * (.5 + ht * 1.2); if (u.p > 1) { u.p = 0; const a = R() * TAU, r = Math.sqrt(R()) * 1.12; u.s = rr(.5, 1.25); m.position.set(Math.cos(a) * r, 0, POT.z + Math.sin(a) * r); } m.position.y = (f > .1 ? foam.position.y + .05 : POT.y - .03); m.scale.setScalar((u.p < .88 ? ease(u.p / .88) : 0) * (u.s || 0) + .001); m.visible = f < .4; }

    // 包丁、すりこぎ
    S.chop += dt; const down = S.chop < .07 ? 1 : Math.max(0, 1 - (S.chop - .07) / .12), up = phase < 0 ? .25 : .2 + .32 * Math.sin(Math.PI * clamp(phase)) ** .8;
    S.kxs = lerp(S.kxs ?? S.kx, S.kx, Math.min(1, dt * 22)); knife.position.set(S.kxs, BOARD_Y + lerp(up + .1, .004, down), 2.1); knife.rotation.x = -(1 - down) * (.12 + up * .25); knife.visible = S.recipe === 'nana' && S.mode === 'chop';
    if (S.h >= 0 && S.slide < 1) { S.slide = Math.min(1, S.slide + dt * 5); herbs.get(S.h).position.x = -(1 - ease(S.slide)) * 3; }
    if (S.recipe === 'azuki' && table.visible) { S.press = lerp(S.press || 0, S.hold ? 1 : 0, Math.min(1, dt * 18)); S.grindA += dt * (S.hold ? 9 : 1.2); const r = .1 + .26 * S.press, lift = (1 - S.press) * .45; pestle.visible = S.mode === 'chop'; pestle.position.set(Math.cos(S.grindA) * r, MY + .06 + lift, Math.sin(S.grindA) * r); pestle.rotation.set(.22 + Math.sin(S.grindA) * .2 * S.press, 0, -.18 - Math.cos(S.grindA) * .22 * S.press);
      S.pasteK = lerp(S.pasteK, S.tPaste, Math.min(1, dt * 4)); paste.scale.setScalar(lerp(.45, 1.16, S.pasteK)); paste.position.y = .2 + S.pasteK * .17; paste.visible = S.soak < 0;
      if (S.hold && !busy) for (let i = 0; i < 26; i++) { const p = pieces[R() * pieces.length | 0], a = Math.atan2(p.z - 1.9, p.x) + dt * 4, q = Math.hypot(p.z - 1.9, p.x); p.x = Math.cos(a) * q; p.z = 1.9 + Math.sin(a) * q; p.ry += .2; put(p); } }

    // へら、光、だま
    S.melt += (S.tMelt - S.melt) * Math.min(1, dt * 1.5); U.flatK.value = lerp(...S.smooth, S.melt); soup.normalScale.setScalar(lerp(.85, .24, U.flatK.value)); S.spoonHit = Math.max(0, (S.spoonHit || 0) - dt); pan.rotation.z = (S.tip *= Math.exp(-dt * 7)) * .16;
    spoon.visible = S.stirring; if (S.stirring) { const k = Math.min(1, dt * 24); spoon.position.set(lerp(spoon.position.x, S.sx, k), POT.y + (S.recipe === 'hobak' ? .32 - (S.spoonHit || 0) * 2.6 : .04), lerp(spoon.position.z, POT.z + S.sz, k)); if (S.recipe === 'congee') potSoup.rotation.z -= S.spin * dt * .35; }
    mark.visible = S.mark !== null; if (mark.visible) { mark.position.set(S.mark[0], POT.y + .07, POT.z + S.mark[1]); mark.scale.setScalar(S.markK * (1 + .06 * Math.sin(t * 9))); }
    if ((S.recipe === 'oats' || S.recipe === 'hobak') && S.serveT < 0) for (const p of pieces) if (p.born) { if (p.gone) { p.gone += dt; p.k = 1 + p.gone * 3; p.sy = Math.max(.001, (p.h0 || .2) * (1 - p.gone / .16)); if (p.gone > .16) { p.k = 0; p.born = 0; } } else p.k = ease(clamp((t - p.born) / .25)) * (p.grade === 'bad' ? 1.1 : .8 + .2 * clamp((t - p.born) / 1.2)); put(p); }

    if (S.mode === 'pour') { table.position.z = lerp(table.position.z, -S.drag * .55, Math.min(1, dt * 20)); for (const p of pieces) if (!p.a) draw(p, p.x, p.y, p.z + table.position.z - S.drag * .25); }
    else if ((S.recipe === 'nana' || S.recipe === 'azuki' || IN_PAN.includes(S.recipe)) && (S.mode === 'serve' || S.soak > -1)) { table.position.z += dt * 9 * Math.min(1, 1 + S.soak); if (table.position.z > 6) table.visible = false; }
    else table.position.z = 0;

    if (busy) { let any = false; for (const p of pieces) { const a = p.a; if (!a || a.done) continue; a.t += dt; const q = clamp((a.t - a.d) / a.T); any = true; p.x = lerp(a.x0, a.x1, q); p.z = lerp(a.z0, a.z1, q); p.y = lerp(a.y0, a.y1, q) + Math.sin(q * Math.PI) * a.h; p.rx = a.rx * q; p.rz = a.rz * q; put(p); if (q >= 1) { if (a.pour) a.done = true; else p.a = null; } } busy = any; }

    if (S.soak > -1) { // 色の移ろい
      if (S.serveT < 0) S.soak += dt; const s = S.serveT < 0 ? S.soak : S.frozen, rc = RECIPES[S.recipe], b = brown(s, S.recipe), k = ease(b); U.t.value = s < 0 ? -1 : IN_POT.includes(S.recipe) ? s + 10 : s; U.age.value = b; U.gain.value = S.recipe === 'azuki' || IN_PAN.includes(S.recipe) ? .35 + .65 * clamp(s / rc.softAt) : S.recipe === 'nana' || S.recipe === 'hobak' ? 1 : b;
      if (S.recipe === 'nana') { bitMat.color.lerpColors(cA, cB, k); stickMat.color.copy(bitMat.color); bitMat.emissive.lerpColors(eA, eB, k); stickMat.emissive.copy(bitMat.emissive); chipMat.color.lerpColors(cA, col('#d8c39a'), k); chipMat.opacity = 1 - .4 * clamp(s / rc.softAt);
        if (s > .7 && s < rc.softAt + .2 && S.serveT < 0) { const q = Math.pow(.1, dt / .9); for (const p of pieces) { p.rx *= q; p.rz *= q; put(p); } } }
      else if (S.recipe === 'azuki') ballMat.color.setScalar(1 - k * .55);
    }

    // 椀
    const PX = POT.y - .7;
    if (S.mode === 'serve' && S.serveT < 0) { S.bowlIn = Math.min(1, S.bowlIn + dt * 2.2); bowl.position.z = lerp(bowl.position.z, lerp(5.4, BOWL.z, ease(S.bowlIn)) - S.drag * .9, Math.min(1, dt * 22)); ladle.visible = false; }
    if (S.serveT >= 0) {
      S.serveT += dt; const q = S.serveT, a = ease(clamp(q / .35)), b = ease(clamp((q - 1.05) / .7)); if (q < 2.2) bowl.position.set(0, lerp(lerp(0, PX, a), 0, b), lerp(lerp(S.drag0, .45, a), BOWL.z, b));
      const s1 = ease(clamp(q / .4)), s2 = ease(clamp((q - .45) / .3)), s3 = ease(clamp((q - .95) / .3)); ladle.position.set(lerp(.1, 0, s2) + s3 * 2.6, POT.y + .15 + s1 * .85 + Math.sin(s2 * 3.14) * .2 + s3, lerp(POT.z, .45, s2)); ladle.rotation.z = Math.sin(clamp((q - .7) / .4) * 3.14) * .7; ladle.visible = q < 1.3;
      const fl = ease(clamp((q - .75) / .3)); if (fl > 0 && !S.filled) { fill(); view(S.recipe === 'bubur' ? 'top' : 'bowl'); }
      if (S.filled && q < 2.3) { bowlSoup.position.y = lerp(.3, BOWL.y, fl); bowlSoup.scale.setScalar(lerp(.72, 1, fl)); mochi.position.y = bowlSoup.position.y + .02; egg.position.y = bowlSoup.position.y + .03; for (const p of S.inBowl) draw(p, bowl.position.x + p.x * lerp(.6, 1, fl), bowl.position.y + p.y - BOWL.y + bowlSoup.position.y, bowl.position.z + p.z * lerp(.6, 1, fl)); }
    }
    if (S.recipe === 'bubur' && S.filled) { // 具を盛る
      ring.visible = S.sector >= 0; if (ring.visible) { const [x, z] = sectorAt(S.sector); ring.position.set(x, BOWL.y + .05, z); ring.scale.setScalar(1 + .08 * Math.sin(t * 6)); }
      if (S.mode === 'present') { const z = BOWL.z - S.drag * .9 * (S.sent ? 0 : 1), dz = (z - bowl.position.z) * Math.min(1, dt * 14); bowl.position.z += dz; for (const p of pieces) if (!p.a && !p.out) { p.z += dz; put(p); } }
      krupuk.visible = S.kr > 0; if (S.kr > 0) { S.kr += dt; const w = ease(brown(S.sent ? S.frozen : S.kr, 'bubur')), e = ease(clamp(S.kr / .3)); krM.color.setRGB(lerp(.9, .5, w), lerp(.58, .3, w), lerp(.28, .12, w)); krupuk.children.forEach((m, i) => { const a = -2.05 + i * .46; m.position.set(Math.cos(a) * .78, BOWL.y + lerp(.28, .1, w) + (1 - e) * 1.5, Math.sin(a) * .78); m.rotation.set(lerp(-.75, -1.45, w), -a * .3 - .5 + i * .25, 0, 'YXZ'); }); }
    }

    const inB = S.view === 'bowl' || S.view === 'top';
    for (const m of steam) { const u = m.userData; u.p = (u.p + dt * .15) % 1; m.position.set(u.x * (inB ? .6 : 1) + Math.sin(t * .6 + u.x * 9) * .18, (inB ? .8 : POT.y + .25) + u.p * (inB ? 1.5 : 2.6), (inB ? 1.9 : POT.z) - u.p * .5); m.material.opacity = Math.sin(u.p * Math.PI) * (inB ? .2 : S.view === 'title' ? .75 : .32 + f * .4); m.scale.setScalar(.6 + u.p); m.quaternion.copy(cam.quaternion); m.rotateZ(u.r + t * .08); }
    if (S.camT < 1) { S.camT = Math.min(1, S.camT + dt / S.camS); const e = ease(S.camT); cp.lerpVectors(S.from[0], S.to[0], e); ctg.lerpVectors(S.from[1], S.to[1], e); } cam.position.copy(cp); cam.lookAt(ctg);
    if (phone) { gl.shadowMap.autoUpdate = false; if (++tickN % 2 === 0) gl.shadowMap.needsUpdate = true; }
  }
  reset(); resize();
  const api = {
    inst, chunk, grains, roast, ingredient, lump, potPoint, spoonTo, settle, S, cam, VIEW, resize, update, reset, view, showHerb, note, release, showBowl, serve, unserve, render: () => gl.render(scene, cam),
    chop() { S.chop = 0; }, setMode(m) { S.mode = m; }, setDrag(v) { S.drag = clamp(v, 0, 1.4); }, krupukIn() { S.kr = .001; S.mode = 'present'; },
    sharp(v) { dpr = v; resize(); }, // 撮影用
    lowerQuality() { if (dpr > .9) { dpr = Math.max(.85, dpr - .25); resize(); return true; } if (sun.castShadow) { sun.castShadow = false; return 'shadow'; } return false; },
    gl, leafMat,
    perPixel: () => 2 * Math.tan(cam.fov * Math.PI / 360) * 9.6 / H * 1.25,
    /** 真上から見た椀を、正方形の絵にする */
    photo(size) { const a = cam.aspect, p = cam.position.clone(), q = cam.quaternion.clone(); gl.setPixelRatio(1); gl.setSize(size, size, false); cam.aspect = 1; cam.fov = 34; cam.updateProjectionMatrix(); cam.position.set(0, 5.2, BOWL.z + .75); cam.lookAt(0, .45, BOWL.z + .1); steam.forEach(m => m.visible = false); gl.shadowMap.needsUpdate = true; gl.render(scene, cam); const c = document.createElement('canvas'); c.width = c.height = size; c.getContext('2d').drawImage(canvas, 0, 0); steam.forEach(m => m.visible = true); cam.position.copy(p); cam.quaternion.copy(q); cam.aspect = a; resize(); gl.render(scene, cam); return c; },
    warm() { const v = [egg, pan, spoon, mark, bowl, ladle, bowlSoup, mochi, krupuk, mortar, foam, ring]; v.forEach(o => o.visible = true); herbs.forEach(h => h.visible = true); inst.forEach(I => I.count = 1); foamM.opacity = .5; gl.render(scene, cam); reset(); },
  };
  return api;
}
