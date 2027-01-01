import * as T from './three.min.js';
import { CFG } from './config.js';
import { brown } from './rules.js';

const R = Math.random, rr = (a, b) => a + R() * (b - a), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t;
const col = h => new T.Color(h);

// ---- 形を1つのメッシュにまとめる道具 ----
class Build {
  p = []; n = []; c = [];
  add(g, color, m) {
    g = g.index ? g.toNonIndexed() : g.clone();
    if (m) g.applyMatrix4(m);
    g.computeVertexNormals();
    const a = g.attributes.position.array, q = col(color), k = rr(.74, 1.2);
    for (let i = 0; i < a.length; i++) { this.p.push(a[i]); this.n.push(g.attributes.normal.array[i]); }
    for (let i = 0; i < a.length / 3; i++) this.c.push(q.r * k, q.g * k, q.b * k);
    return this;
  }
  mesh(mat) {
    const g = new T.BufferGeometry();
    for (const [k, v] of [['position', this.p], ['normal', this.n], ['color', this.c]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(v), 3));
    return new T.Mesh(g, mat);
  }
}
const mat4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), new T.Vector3(sx, sy, sz));

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; return t;
}
const wood = (base, dark, lines, w = 512, h = 256) => canvasTex(w, h, g => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < lines; i++) {
    g.strokeStyle = dark; g.globalAlpha = rr(.05, .28); g.lineWidth = rr(.6, 2.6);
    const y = R() * h, a = rr(2, 9), f = rr(.004, .012), p = R() * 9;
    g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * f + p) * a); g.stroke();
  }
});
const riceTex = s => canvasTex(s, s, g => {
  g.fillStyle = '#e9e2cf'; g.fillRect(0, 0, s, s);
  const n = 1500, u = s / 512;
  for (let i = 0; i < n; i++) {
    const x = R() * s, y = R() * s, a = R() * 3.14, l = rr(8, 13) * u, w = rr(4.5, 6.5) * u;
    g.save(); g.translate(x, y); g.rotate(a);
    g.globalAlpha = .28; g.fillStyle = '#a89a7c'; g.beginPath(); g.ellipse(1.5 * u, 2 * u, l, w, 0, 0, 7); g.fill();
    g.globalAlpha = rr(.55, .95); g.fillStyle = i % 3 ? '#f7f2e4' : '#fffdf4'; g.beginPath(); g.ellipse(0, 0, l, w, 0, 0, 7); g.fill();
    g.globalAlpha = .7; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-l * .2, -w * .3, l * .5, w * .25, 0, 0, 7); g.fill();
    g.restore();
  }
});

// ---- 葉の輪郭 ----
function outline(kind) {
  const P = [], side = [];
  const push = (x, y) => side.push([x, y]);
  if (kind === 'oval') for (let i = 0; i <= 6; i++) push(i / 6, Math.sin(Math.PI * i / 6) ** .8 * .3);
  if (kind === 'lance') for (let i = 0; i <= 6; i++) push(i / 6, Math.sin(Math.PI * (i / 6) ** 1.5) * .13);
  if (kind === 'broad') for (let i = 0; i <= 8; i++) push(i / 8, Math.sin(Math.PI * (i / 8) ** 1.3) * .25 + (i % 2 ? .035 : 0));
  if (kind === 'serrate') for (let i = 0; i <= 8; i++) push(i / 8, Math.sin(Math.PI * Math.min(1, i / 8 + .12)) * .27 * (i % 2 ? 1 : .68));
  if (kind === 'lobed') for (let i = 0; i <= 10; i++) push(i / 10, (i % 2 ? .1 + i * .013 : .035) * (i > 9 ? 0 : 1));
  for (const [x, y] of side) P.push(new T.Vector2(x, y));
  for (const [x, y] of side.reverse()) if (y > .001) P.push(new T.Vector2(x, -y));
  const g = new T.ShapeGeometry(new T.Shape(P)); g.rotateX(-Math.PI / 2);
  const a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i); a.setY(i, x * (1 - x) * .28 + Math.abs(z) * .35); }
  return g;
}

const GREEN = { seri: '#63b32e', nazuna: '#4f9c2c', gogyo: '#a3bd7c', hako: '#6cc03a', hotoke: '#58a636', kabu: '#57a82f', dai: '#3f9130', stem: '#b6d77e', white: '#f7f4e8', purple: '#9a6f86' };
const X0 = 1.18, LEN = 2.36;   // まな板の上の草の右端と長さ

/** 七草の1種を、拍ごとの輪切りに分けて作る */
function herb(kind, n, mat, LEAF) {
  const S = Array.from({ length: n }, () => new Build()), w = LEN / n;
  const at = x => S[clamp(Math.floor((X0 - x) / w), 0, n - 1)];
  const leaf = (k, x, z, ry, s, c, y = .03, tilt = 0) => at(x + Math.cos(ry) * s * .5).add(LEAF[k], c, mat4(x, y, z, 0, ry, tilt, s));
  const cyl = new T.CylinderGeometry(1, 1, 1, 5, 1, true);
  // 茎は輪切りの幅ごとに分けて、切った所だけ消えるようにする
  const stem = (xa, za, xb, zb, r, c, y = .03) => {
    const m = Math.max(1, Math.ceil(Math.abs(xb - xa) / w * 1.01));
    for (let i = 0; i < m; i++) {
      const x1 = lerp(xa, xb, i / m), z1 = lerp(za, zb, i / m), x2 = lerp(xa, xb, (i + 1) / m), z2 = lerp(za, zb, (i + 1) / m), L = Math.hypot(x2 - x1, z2 - z1);
      at((x1 + x2) / 2).add(cyl, c, mat4((x1 + x2) / 2, y, (z1 + z2) / 2, 0, -Math.atan2(z2 - z1, x2 - x1), Math.PI / 2, r, L * 1.02, r));
    }
  };
  const root = (xa, xb, f, c = GREEN.white) => { // f(x)=半径
    for (let i = 0; i < n; i++) {
      const hi = Math.min(xb, X0 - i * w), lo = Math.max(xa, X0 - (i + 1) * w);
      if (hi <= lo) continue;
      const q = 3; for (let j = 0; j < q; j++) {
        const a = lerp(lo, hi, j / q), b = lerp(lo, hi, (j + 1) / q), g = new T.CylinderGeometry(Math.max(.004, f(a)), Math.max(.004, f(b)), b - a, 14, 1, j > 0 && j < q - 1);
        S[i].add(g, c, mat4((a + b) / 2, f((xa + xb) / 2) * .9, 0, 0, 0, Math.PI / 2));
      }
    }
  };
  if (kind === 0) for (let i = 0; i < 9; i++) { // せり：長い茎、先に三つ葉
    const z = (i - 4) * .075; stem(X0, z * .5, -.5, z * 1.5, .018, GREEN.stem, .03 + (i % 3) * .03);
    for (const [d, s] of [[0, .42], [.75, .32], [-.75, .32]]) leaf('serrate', -.42 - (i % 3) * .2, z * 1.9, Math.PI + d, s, GREEN.seri, .05 + R() * .08);
    leaf('serrate', .15 - (i % 4) * .14, z * 1.6, Math.PI + (i % 2 ? .9 : -.9), .26, GREEN.seri, .08);
  }
  if (kind === 1 || kind === 4) for (let i = 0; i < 17; i++) { // なずな・ほとけのざ（コオニタビラコ）：切れこむ葉が株から広がる
    const a = (i - 8) * .085, s = rr(1.5, 1.95), c = kind === 1 ? GREEN.nazuna : GREEN.hotoke;
    const g = LEAF[kind === 1 ? 'lobed' : 'lobed2'], sl = 5;
    stem(X0, 0, X0 - .5, a * .6, .016, kind === 1 ? GREEN.purple : GREEN.stem);
    for (let j = 0; j < sl; j++) leaf(kind === 1 ? 'lobed' : 'oval', X0 - .2 - j * s / sl * 1.05, a * (.4 + j * .13), Math.PI + a + (kind === 4 ? (j % 2 ? .5 : -.5) : 0), s / sl * (1.5 - (kind === 4 ? .35 : 0)), c, .04 + R() * .09);
  }
  if (kind === 2) for (let i = 0; i < 7; i++) { // ごぎょう：白い毛の細い葉
    const z = (i - 3) * .1; stem(X0, z * .6, -1, z * 1.2, .022, '#c5d3a6', .05);
    for (let j = 0; j < 11; j++) leaf('lance', X0 - .1 - j * .2, z * (.6 + j * .06), Math.PI + (j % 2 ? .7 : -.7), .42, GREEN.gogyo, .06 + R() * .08);
    at(-1.1).add(new T.SphereGeometry(.05, 6, 4), '#e0cf6a', mat4(-1.06, .09, z * 1.2));
  }
  if (kind === 3) for (let i = 0; i < 8; i++) { // はこべら：小さな丸い葉が対につく
    const z = (i - 3.5) * .095, b = rr(-.1, .1); stem(X0, z, -1.1, z * 1.2 + b, .014, GREEN.stem, .05);
    for (let j = 0; j < 10; j++) for (const d of [.9, -.9]) leaf('oval', X0 - .12 - j * .225, z + b * j / 10, Math.PI + d, .24, GREEN.hako, .05 + R() * .1);
  }
  if (kind === 5) { // すずな（かぶ）
    root(.28, X0 - .02, x => Math.sqrt(Math.max(0, 1 - ((x - .72) / .44) ** 2)) * .4);
    for (let i = 0; i < 9; i++) { const a = (i - 4) * .1; stem(.34, 0, -.25, a * 1.1, .028, GREEN.stem, .2); for (let j = 0; j < 3; j++) leaf('broad', .02 - j * .32 - R() * .06, a * (.7 + j * .25), Math.PI + a * .8 + (j % 2 ? .35 : -.3), .5, i % 2 ? GREEN.kabu : GREEN.hako, .08 + R() * .2); }
  }
  if (kind === 6) { // すずしろ（大根）
    root(-.28, X0, x => x > .9 ? .2 * Math.sqrt(Math.max(.01, (X0 - x) / .28)) : lerp(.235, .2, (x + .28) / 1.18));
    for (let i = 0; i < 9; i++) { const a = (i - 4) * .1; for (let j = 0; j < 4; j++) leaf('lobed', -.22 - j * .21, a * (.3 + j * .36), Math.PI + a * 1.1, .46, GREEN.dai, .1 + R() * .16); stem(-.2, 0, -.95, a * 1.3, .024, GREEN.stem, .13); }
  }
  return S.map(b => b.mesh(mat));
}
// 切れはしの色：草の種類ごと、根の部分は白
const PIECE = [GREEN.seri, GREEN.nazuna, GREEN.gogyo, GREEN.hako, GREEN.hotoke, GREEN.kabu, GREEN.dai];
const isRoot = (k, i) => k === 5 ? i < 3 : k === 6 ? i < 5 : false;

const POT = { x: 0, y: .98, z: -1.5, r: 1.26 }, BOWL = { x: 0, y: .54, z: 2, r: .8 }, BOARD_Y = .2;
const MAP = 128; // にじみの地図の細かさ

export function createScene(canvas, phone) {
  const gl = new T.WebGLRenderer({ canvas, antialias: !phone, powerPreference: 'high-performance', alpha: false });
  let dpr = Math.min(devicePixelRatio || 1, phone ? CFG.dprPhone : CFG.dprPC);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(45, 1, .5, 40);
  scene.background = col('#17202b');
  const sky = new T.HemisphereLight('#9db4d8', '#4a2f1e', 1.3), sun = new T.DirectionalLight('#ffe2b8', 1.2), hearth = new T.DirectionalLight('#ff9a4a', .8);
  sun.position.set(-3, 7, -2.5); hearth.position.set(2, 3, 5); scene.add(sky, sun, hearth);
  const L = o => new T.MeshLambertMaterial(o), add = (g, m, x = 0, y = 0, z = 0, p = scene) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };

  // 台所
  const ct = wood('#5b3d28', '#1d110a', 90); ct.wrapS = ct.wrapT = T.RepeatWrapping; ct.repeat.set(3, 3);
  add(new T.PlaneGeometry(26, 16), L({ map: ct }), 0, 0, 2.5).rotation.x = -Math.PI / 2;
  const wall = L({ color: '#40485a' }); add(new T.PlaneGeometry(26, 14), wall, 0, 6, -5);
  const beam = L({ color: '#2a1c14' }); add(new T.BoxGeometry(26, .5, .3), beam, 0, .25, -4.8);
  const skyMat = new T.MeshBasicMaterial({ color: '#2c4468' }); add(new T.PlaneGeometry(4.2, 3), skyMat, 0, 4.3, -4.95);
  const hill = new T.MeshBasicMaterial({ color: '#5f7596' });
  { const s = new T.Shape(); s.moveTo(-2.1, -1.5); s.lineTo(-2.1, -.5); s.quadraticCurveTo(-1.1, .1, -.2, -.45); s.quadraticCurveTo(1, -.95, 2.1, -.2); s.lineTo(2.1, -1.5); add(new T.ShapeGeometry(s, 10), hill, 0, 4.3, -4.93); }
  for (const x of [-2.1, -.7, .7, 2.1]) add(new T.BoxGeometry(.13, 3.1, .14), beam, x, 4.3, -4.85);
  for (const y of [-1.5, 0, 1.5]) add(new T.BoxGeometry(4.35, .13, .14), beam, 0, 4.3 + y, -4.84);
  // 窓から差す光（影は計算せず、絵で置く）
  const beamTex = canvasTex(128, 128, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.filter = 'blur(3px)'; g.fillStyle = '#fff'; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) g.fillRect(10 + i * 38, 12 + j * 54, 32, 48); });
  const ray = new T.MeshBasicMaterial({ map: beamTex, color: '#ffcf90', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
  { const m = add(new T.PlaneGeometry(4.6, 4.2), ray, 1.6, .012, 1.2); m.rotation.set(-Math.PI / 2, 0, -.35); }
  const shTex = canvasTex(64, 64, g => { const q = g.createRadialGradient(32, 32, 8, 32, 32, 32); q.addColorStop(0, 'rgba(8,4,2,.75)'); q.addColorStop(1, 'rgba(8,4,2,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
  const shade = (w, h, x, z, p = scene, y = .006) => { const m = add(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false }), x, y, z, p); m.rotation.x = -Math.PI / 2; return m; };

  // 鍋
  const lathe = (pts, seg) => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), seg);
  const seg = phone ? 32 : 48, clay = L({ color: '#5a4438', side: T.DoubleSide }), glaze = L({ color: '#2b2321', side: T.DoubleSide });
  shade(4.6, 4.3, .1, -1.3);
  add(lathe([[.7, .02], [1.1, .08], [1.42, .42], [1.5, .85]], seg), clay, 0, 0, POT.z);
  add(lathe([[1.5, .85], [1.52, 1.1], [1.5, 1.19], [1.42, 1.19], [1.36, 1.08], [1.3, .9]], seg), glaze, 0, 0, POT.z);
  for (const s of [-1, 1]) { const h = add(new T.TorusGeometry(.24, .085, 6, 12, Math.PI), glaze, s * 1.47, .92, POT.z); h.rotation.set(Math.PI / 2, 0, -s * Math.PI / 2); h.scale.z = .8; }

  // 粥：草の1枚1枚から緑がにじむ。届く時刻を1枚の絵に前もって計算し、描く時は読むだけ
  const rice = riceTex(phone ? 512 : 1024), mapData = new Uint8Array(MAP * MAP * 4), map = new T.DataTexture(mapData, MAP, MAP);
  map.minFilter = map.magFilter = T.LinearFilter;
  const U = { rice: { value: rice }, map: { value: map }, t: { value: -1 }, age: { value: 0 }, light: { value: col('#fff') } };
  const soup = zoom => new T.ShaderMaterial({
    uniforms: { ...U, zoom: { value: zoom } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D rice,map;uniform float t,age,zoom;uniform vec3 light;varying vec2 u;
void main(){vec2 p=(u-.5)*zoom+.5;vec3 r=texture2D(rice,p).rgb;vec4 m=texture2D(map,p);
float a=m.r*2.,g=smoothstep(a,a+.22,t)*m.g;
vec3 dye=mix(vec3(.36,.78,.09),vec3(.36,.2,.06),age);
vec3 c=r*mix(vec3(1.),dye,g);
float f=exp(-abs(t-a-.08)*13.)*step(0.,t)*m.g;c+=vec3(.25,.6,.06)*f*.55;
float e=length(u-.5)*2.;c*=1.-.35*smoothstep(.82,1.,e);
gl_FragColor=vec4(c*light,1.);
#include <colorspace_fragment>
}` });
  const potSoup = add(new T.CircleGeometry(1.33, seg), soup(1), POT.x, POT.y - .03, POT.z); potSoup.rotation.x = -Math.PI / 2;
  const bubbles = Array.from({ length: phone ? 5 : 9 }, () => { const m = add(new T.SphereGeometry(.07, 8, 4, 0, 6.3, 0, 1.57), new T.MeshBasicMaterial({ color: '#f3ecdb', transparent: true, opacity: .8 }), 0, -5, 0); m.userData = { p: R() }; return m; });

  // まな板と包丁
  const table = new T.Group(); scene.add(table);
  shade(4, 2.7, .05, 1.85, table);
  const bw = wood('#d9b382', '#8a5a2c', 46); add(new T.BoxGeometry(3.1, BOARD_Y, 1.95), [L({ color: '#a9794a' }), L({ color: '#a9794a' }), L({ map: bw }), L({ color: '#a9794a' }), L({ color: '#9a6c40' }), L({ color: '#a9794a' })], 0, BOARD_Y / 2, 1.8, table);
  const knife = new T.Group(); table.add(knife);
  { const s = new T.Shape(); s.moveTo(-.62, 0); s.lineTo(.62, 0); s.lineTo(.62, .42); s.quadraticCurveTo(-.5, .46, -.62, .3); // 菜切り包丁
    const b = add(new T.ShapeGeometry(s), L({ color: '#cfd8dc', side: T.DoubleSide, emissive: '#2c3338' }), 0, 0, 0, knife); b.rotation.y = -Math.PI / 2;
    add(new T.BoxGeometry(.025, .05, 1.24), L({ color: '#7c878c' }), 0, .42, 0, knife);
    const h = add(new T.CylinderGeometry(.055, .065, .8, 8), L({ color: '#c9a06a' }), 0, .36, 1.02, knife); h.rotation.x = Math.PI / 2;
    const k = add(new T.CylinderGeometry(.064, .064, .12, 8), L({ color: '#231a16' }), 0, .36, .66, knife); k.rotation.x = Math.PI / 2; }

  // 七草
  const leafMat = L({ vertexColors: true, side: T.DoubleSide }), LEAF = {};
  for (const k of ['oval', 'lance', 'broad', 'serrate', 'lobed']) LEAF[k] = outline(k); LEAF.lobed2 = LEAF.lobed;
  const herbs = CFG.slices.map((n, k) => { const g = new T.Group(); herb(k, n, leafMat, LEAF).forEach(m => g.add(m)); g.position.set(0, BOARD_Y, 2.05); g.visible = false; table.add(g); return g; });

  // 切れはし（まとめて描く）
  const bit = (() => { const g = new T.BufferGeometry(), v = [-.5, 0, -.3, .1, .12, -.36, .5, .02, -.1, .42, .03, .3, -.1, .13, .34, -.48, 0, .2], o = []; for (const [a, b, c] of [[0, 1, 5], [1, 4, 5], [1, 3, 4], [1, 2, 3]]) for (const i of [a, c, b]) o.push(v[i * 3], v[i * 3 + 1], v[i * 3 + 2]); g.setAttribute('position', new T.BufferAttribute(new Float32Array(o), 3)); g.computeVertexNormals(); return g; })();
  const stick = new T.CylinderGeometry(.5, .42, 1, 6); stick.rotateZ(Math.PI / 2);
  const chip = new T.CylinderGeometry(.5, .5, .34, 10, 1, false, 0, Math.PI);
  const bitMat = L({ side: T.DoubleSide }), stickMat = L({}), chipMat = L({ transparent: true, emissive: '#4c4b42' });
  const inst = [[bit, bitMat, 260], [stick, stickMat, 130], [chip, chipMat, 130]].map(([g, m, n]) => { const o = new T.InstancedMesh(g, m, n); o.frustumCulled = false; o.userData.n = 0; o.setColorAt(0, col('#fff')); scene.add(o); return o; });
  let pieces = [], busy = false;
  const dummy = new T.Object3D(); dummy.rotation.order = 'YXZ';
  const put = p => { dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(p.rx, p.ry, p.rz); dummy.scale.set(p.sx * p.k, p.sy * p.k, p.sz * p.k); dummy.updateMatrix(); inst[p.m].setMatrixAt(p.i, dummy.matrix); inst[p.m].instanceMatrix.needsUpdate = true; };
  function piece(m, cut, size, color, o) {
    const I = inst[m]; if (I.userData.n >= I.instanceMatrix.count) return;
    const i = I.userData.n++; I.count = I.userData.n;
    const c = col(color).multiplyScalar(rr(.82, 1.15)); I.setColorAt(i, c); I.instanceColor.needsUpdate = true;
    const p = { m, i, cut, size, k: 1, rx: 0, rz: 0, ry: R() * 6.3, sx: size, sy: size, sz: size, ...o }; pieces.push(p); return p;
  }

  // 椀としゃもじ
  const bowl = new T.Group(); scene.add(bowl);
  const shu = L({ color: '#c8371f', side: T.DoubleSide, emissive: '#3a0a04' }), shuIn = L({ color: '#a82a16', side: T.DoubleSide, emissive: '#2c0703' });
  shade(2.9, 2.7, .05, .1, bowl);
  add(lathe([[.44, .0], [.44, .1], [.5, .12], [.8, .34], [.96, .7], [.98, .76]], seg), shu, 0, 0, 0, bowl);
  add(lathe([[.98, .76], [.93, .76], [.86, .55], [.66, .3], [.3, .21], [0, .2]], seg), shuIn, 0, 0, 0, bowl);
  const bowlSoup = add(new T.CircleGeometry(.855, seg), soup(.66), 0, BOWL.y, 0, bowl); bowlSoup.rotation.x = -Math.PI / 2;
  const ladle = new T.Group(); scene.add(ladle);
  { const w = L({ color: '#b98a55', side: T.DoubleSide }); add(new T.SphereGeometry(.3, 12, 6, 0, 6.3, 1.57, 1.57), w, 0, 0, 0, ladle); const h = add(new T.CylinderGeometry(.035, .045, 1.7, 6), w, .78, .42, 0, ladle); h.rotation.z = -1.05; const q = add(new T.CircleGeometry(.28, 14), new T.MeshBasicMaterial({ map: rice }), 0, -.02, 0, ladle); q.rotation.x = -Math.PI / 2; }

  // 湯気
  const puff = canvasTex(64, 64, g => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
  const steam = Array.from({ length: phone ? 4 : 8 }, (_, i) => { const m = add(new T.PlaneGeometry(1.5, 2), new T.MeshBasicMaterial({ map: puff, transparent: true, opacity: 0, depthWrite: false })); m.userData = { p: i / (phone ? 4 : 8), x: rr(-.7, .7) }; return m; });

  // ---- 状態 ----
  const S = { mode: 'title', dawn: 0, tDawn: 0, time: 0, herb: -1, cut: 0, slide: 1, chop: 9, kx: X0, lift: 0, drag: 0, soak: -1, serveT: -1, frozen: 0, camT: 1, from: null, to: null };
  const VIEW = {
    title: [[0, 3.3, 9.6], [0, 2.1, -1]], play: [[0, 8.3, 6.1], [0, .2, .1]], bowl: [[0, 5.6, 3.1], [0, .5, 2.72]],
  };
  const cp = new T.Vector3(...VIEW.title[0]), ct2 = new T.Vector3(...VIEW.title[1]);
  function view(name, now) { S.view = name; S.camT = now ? 1 : 0; S.from = [cp.clone(), ct2.clone()]; S.to = VIEW[name].map(v => new T.Vector3(...v)); }
  view('title', true);

  let W = 0, H = 0;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    W = w; H = h; gl.setPixelRatio(dpr); gl.setSize(w, h, false);
    cam.aspect = w / h; cam.fov = 2 * Math.atan(Math.max(.212 / cam.aspect, .37)) * 180 / Math.PI; cam.updateProjectionMatrix();
  }

  function reset() {
    pieces = []; for (const I of inst) { I.userData.n = 0; I.count = 0; }
    herbs.forEach(g => { g.visible = false; g.children.forEach(m => m.visible = true); });
    Object.assign(S, { herb: -1, cut: 0, slide: 1, chop: 9, kx: X0 + .25, drag: 0, soak: -1, serveT: -1, dawn: 0, tDawn: 0 });
    U.t.value = -1; U.age.value = 0; table.visible = true; bowl.visible = ladle.visible = false; bowlSoup.visible = false; busy = false;
    bitMat.emissive.set('#000'); stickMat.emissive.set('#000'); bitMat.color.set('#fff'); stickMat.color.set('#fff'); chipMat.color.set('#fff'); chipMat.opacity = 1;
  }
  function showHerb(k) { S.herb = k; S.cut = 0; S.slide = 0; herbs.forEach((g, i) => g.visible = i === k); }

  /** 1拍ぶん切る。grade: fine / mid / bad */
  function cut(grade) {
    const k = S.herb, n = CFG.slices[k], i = S.cut++; if (i >= n) return;
    herbs[k].children[i].visible = false;
    const w = LEN / n, x = X0 - (i + .5) * w, white = isRoot(k, i), id = pieces.length ? pieces[pieces.length - 1].cut + 1 : 0;
    S.kx = X0 - (i + 1) * w; S.tDawn = Math.min(1, id / CFG.beats * .6);
    const count = { fine: 7, mid: 4, bad: 1 }[grade], s = CFG.size[grade];
    for (let j = 0; j < count; j++) {
      let m = white ? 2 : j % 4 === 3 ? 1 : 0, o = {};
      const z = s * rr(.85, 1.15);
      if (grade === 'bad' && !white) { m = j ? 0 : 1; o = { sy: .075, sz: .075, sx: z }; }        // 茎が1本そのまま
      else if (m === 1) o = { sy: .035, sz: .035, sx: z * 1.1 };
      const p = piece(m, id, z, m === 1 ? GREEN.stem : white ? GREEN.white : PIECE[k], o); if (!p) continue;
      fly(p, x + rr(-.1, .1), 1.05, j, grade);
    }
    if (grade === 'bad' && !white) for (const d of [.5, -.5]) { const p = piece(0, id, s * .62, PIECE[k], { sz: s * .5, tail: d }); if (p) fly(p, x, 1.05, 0, grade); }
    return S.cut >= n;
  }
  function fly(p, x, z, j, grade) {
    const h = pieces.length;
    Object.assign(p, { x, y: BOARD_Y + .1, z: 2.05 + rr(-.25, .25) });
    p.a = { t: 0, d: 0, T: rr(.2, .32), x0: p.x, y0: p.y, z0: p.z, x1: clamp(x * .8 + rr(-.22, .22), -1.3, 1.3), y1: BOARD_Y + .03 + R() * h * .0007, z1: z + rr(-.15, .2), h: rr(.15, .4), rx: rr(-.35, .35), rz: rr(-.35, .35) }; busy = true;
  }

  /** にじみの地図を作る。r=届く時刻(2秒で255) g=濃さ */
  function bakeMap() {
    const src = pieces.filter(p => p.m !== 2).filter((p, i, a) => i % Math.ceil(a.length / 90) === 0).map(p => [(p.a.x1 - POT.x) / 1.33 * .5 + .5, .5 - (p.a.z1 - POT.z) / 1.33 * .5, p.a.d, .6 + p.size]);
    const ph = [R() * 9, R() * 9, R() * 9];
    for (let y = 0; y < MAP; y++) for (let x = 0; x < MAP; x++) {
      const u = (x + .5) / MAP, v = (y + .5) / MAP, nz = Math.sin(u * 31 + ph[0] + Math.sin(v * 17) * 2) * Math.sin(v * 29 + ph[1] + Math.sin(u * 19) * 2) * .5 + Math.sin(u * 71 + v * 53 + ph[2]) * .22;
      let t = 9, g = 0;
      for (const s of src) { const d = Math.hypot(u - s[0], v - s[1]) * (1 + nz * .35), a = s[2] + d * 5.2; if (a < t) t = a; g += Math.exp(-d * d * 900) * s[3]; }
      const o = (y * MAP + x) * 4; mapData[o] = clamp(t, 0, CFG.spread - .22) / 2 * 255; mapData[o + 1] = clamp(.3 + nz * .16 + g * .75, .12, .97) * 255; mapData[o + 3] = 255;
    }
    map.needsUpdate = true;
  }
  /** 草を鍋へ放つ */
  function release() {
    S.drag = 0; const back = table.position.z;
    pieces.forEach((p, i) => {
      const a = R() * 6.283, r = Math.sqrt((i * .618 + .01) % 1) * (POT.r - .14 - (p.size > .4 ? .2 : 0)) * rr(.9, 1.03);
      p.z += back; p.a = { t: 0, d: R() * .3, T: .42, x0: p.x, y0: p.y, z0: p.z, x1: POT.x + Math.cos(a) * r, y1: POT.y + .01, z1: POT.z + Math.sin(a) * r, h: rr(.9, 1.5), rx: rr(-.9, .9), rz: rr(-.9, .9), pour: true };
    });
    bakeMap(); S.soak = -.42; busy = true; S.tDawn = 1;
  }
  function showBowl() { bowl.visible = true; S.mode = 'serve'; bowl.position.set(0, 0, 5.4); S.bowlIn = 0; }

  /** よそう。t は放ってからの秒数 */
  function serve(t) { S.frozen = t; S.serveT = 0; S.drag0 = bowl.position.z; ladle.visible = true; S.filled = false; }
  function fill() {
    S.filled = true; bowlSoup.visible = true;
    // 拍ごとの出来を、そのまま椀に移す
    const by = new Map(), seen = [];
    for (const p of pieces) { const n = by.get(p.cut) || 0, max = p.size > .28 ? 3 : p.size > .15 ? 2 : 3; if (p.m === 1 && p.size < .3 && p.cut % 2) { p.k = 0; put(p); } else if (n < max) { by.set(p.cut, n + 1); seen.push(p); } else { p.k = 0; put(p); } }
    const big = seen.filter(p => p.size > .28 && p.m !== 2), cuts = [...new Set(big.map(p => p.cut))], step = Math.ceil(cuts.length / 12) || 1, kept = new Set(cuts.filter((c, i) => i % step === 0)), keep = new Set(big.filter(p => kept.has(p.cut))), nth = c => cuts.indexOf(c) / step;
    let j = 0; S.hard = S.frozen < CFG.softAt;
    for (const p of seen) {
      const isBig = big.includes(p); if (isBig && !keep.has(p)) { p.k = 0; put(p); continue; }
      const a = isBig ? nth(p.cut) * 2.39996 : R() * 6.283, r = isBig ? .52 : Math.sqrt((j * .618 + .01) % 1) * .75; j++;
      Object.assign(p, { k: isBig ? .95 : 1, x: Math.cos(a) * r, z: Math.sin(a) * r, y: BOWL.y + (isBig ? .1 : .025), rx: S.hard ? rr(-1.1, 1.1) : rr(-.25, .25), rz: S.hard ? rr(-1.1, 1.1) : isBig ? .22 : rr(-.2, .2), ry: isBig ? -a : R() * 6.3, inBowl: true });
      if (p.tail) { p.x = Math.cos(a + p.tail * .3) * .74; p.z = Math.sin(a + p.tail * .3) * .74; p.y += .07; p.ry = -a - p.tail; }
      if (S.hard) p.y += .05;
    }
    S.inBowl = seen.filter(p => p.k); 
  }

  const cA = col('#fff'), cB = new T.Color(.72, .32, .33), eA = col('#000'), eB = new T.Color(.15, .075, .015), sA = col('#2c4468'), sB = col('#ffd9a0'), lA = col('#a9b6cc'), lB = col('#fff6e6'), wA = col('#40485a'), wB = col('#a58a70'), hA = col('#5f7596'), hB = col('#eef0ee');
  function update(dt, beatPhase) {
    S.time += dt; const t = S.time;
    S.dawn += (S.tDawn - S.dawn) * Math.min(1, dt * .9); const d = S.dawn;
    skyMat.color.lerpColors(sA, sB, d); hill.color.lerpColors(hA, hB, d); wall.color.lerpColors(wA, wB, d); U.light.value.lerpColors(lA, lB, d * .8 + .2);
    sky.intensity = 1.35 + d * .75; sun.intensity = .9 + d * 1.5; hearth.intensity = 1 - d * .35; ray.opacity = d * .3;

    // 包丁：拍の前にすっと上がり、たたくと落ちる
    S.chop += dt; const down = S.chop < .07 ? 1 - S.chop / .07 * 0 : Math.max(0, 1 - (S.chop - .07) / .12);
    const up = beatPhase < 0 ? .25 : .2 + .32 * Math.sin(Math.PI * clamp(beatPhase)) ** .8;
    S.kxs = lerp(S.kxs ?? S.kx, S.kx, Math.min(1, dt * 22));
    knife.position.set(S.kxs, BOARD_Y + lerp(up + .1, .005, down), 2.05); knife.rotation.x = -(1 - down) * (.12 + up * .25);
    knife.visible = S.mode === 'chop';
    if (S.herb >= 0 && S.slide < 1) { S.slide = Math.min(1, S.slide + dt * 5); herbs[S.herb].position.x = -(1 - ease(S.slide)) * 3; }

    // まな板を引き寄せる／片づける
    if (S.mode === 'pour') { table.position.z = lerp(table.position.z, -S.drag * .62, Math.min(1, dt * 20)); table.rotation.x = 0; for (const p of pieces) if (!p.a) { dummy.position.set(p.x, p.y, p.z + table.position.z - S.drag * .25); dummy.rotation.set(p.rx, p.ry, p.rz); dummy.scale.set(p.sx, p.sy, p.sz); dummy.updateMatrix(); inst[p.m].setMatrixAt(p.i, dummy.matrix); inst[p.m].instanceMatrix.needsUpdate = true; } }
    else if (S.mode === 'serve' || S.soak > -1) { table.position.z += dt * 9 * Math.min(1, 1 + S.soak); if (table.position.z > 6) table.visible = false; }
    else table.position.z = 0;

    // 飛ぶ切れはし
    if (busy) {
      let any = false;
      for (const p of pieces) { const a = p.a; if (!a || a.done) continue;
        a.t += dt; const q = clamp((a.t - a.d) / a.T); any = true;
        p.x = lerp(a.x0, a.x1, q); p.z = lerp(a.z0, a.z1, q); p.y = lerp(a.y0, a.y1, q) + Math.sin(q * Math.PI) * a.h; p.rx = a.rx * q; p.rz = a.rz * q; put(p);
        if (q >= 1) { if (a.pour) { a.done = true; } else p.a = null; }
      }
      busy = any;
    }
    // にじみと、草がやわらかくなる動き
    if (S.soak > -1) {
      if (S.serveT < 0) S.soak += dt; const s = S.serveT < 0 ? S.soak : S.frozen, b = brown(s);
      U.t.value = s < 0 ? -1 : s; U.age.value = b;
      const k = ease(b); bitMat.color.lerpColors(cA, cB, k); stickMat.color.lerpColors(cA, cB, k); bitMat.emissive.lerpColors(eA, eB, k); stickMat.emissive.copy(bitMat.emissive); chipMat.color.lerpColors(cA, col('#d8c39a'), k); chipMat.opacity = 1 - .42 * clamp(s / CFG.softAt);
      if (s > .7 && s < CFG.softAt + .2 && S.serveT < 0) { const q = Math.pow(.1, dt / .9); for (const p of pieces) { p.rx *= q; p.rz *= q; put(p); } }
    }
    for (const m of bubbles) { const u = m.userData; u.p += dt * .7; if (u.p > 1) { u.p = 0; const a = R() * 6.3, r = Math.sqrt(R()) * 1.1; m.position.set(Math.cos(a) * r, POT.y - .03, POT.z + Math.sin(a) * r); } const q = u.p < .85 ? ease(u.p / .85) : 0; m.scale.setScalar(q * 1.1 + .001); }

    // 椀
    if (S.mode === 'serve' && S.serveT < 0) { S.bowlIn = Math.min(1, S.bowlIn + dt * 2.2); const z = lerp(5.4, BOWL.z, ease(S.bowlIn)) - S.drag; bowl.position.z = lerp(bowl.position.z, z, Math.min(1, dt * 22)); ladle.visible = false; }
    if (S.serveT >= 0) {
      S.serveT += dt; const q = S.serveT, a = ease(clamp(q / .35)), b = ease(clamp((q - 1.05) / .7));
      bowl.position.set(0, lerp(lerp(0, .75, a), 0, b), lerp(lerp(S.drag0, .75, a), BOWL.z, b));
      const s1 = ease(clamp(q / .4)), s2 = ease(clamp((q - .45) / .3)), s3 = ease(clamp((q - .95) / .3));
      ladle.position.set(lerp(.1, 0, s2) + s3 * 2.5, POT.y + .15 + s1 * .9 + Math.sin(s2 * 3.14) * .2 + s3 * 1, lerp(POT.z, .75, s2)); ladle.rotation.z = Math.sin(clamp((q - .7) / .4) * 3.14) * .7; ladle.visible = q < 1.3;
      const f = ease(clamp((q - .75) / .3)); if (f > 0 && !S.filled) { fill(); view('bowl'); }
      if (S.filled) { bowlSoup.position.y = lerp(.25, BOWL.y, f); bowlSoup.scale.setScalar(lerp(.6, 1, f));
        if (q < 2.2) for (const p of S.inBowl) { dummy.position.set(bowl.position.x + p.x * lerp(.6, 1, f), bowl.position.y + p.y - BOWL.y + bowlSoup.position.y, bowl.position.z + p.z * lerp(.6, 1, f)); dummy.rotation.set(p.rx, p.ry, p.rz); dummy.scale.set(p.sx * p.k, p.sy * p.k, p.sz * p.k); dummy.updateMatrix(); inst[p.m].setMatrixAt(p.i, dummy.matrix); inst[p.m].instanceMatrix.needsUpdate = true; } }
    }

    // 湯気
    const inB = S.view === 'bowl';
    for (const m of steam) { const u = m.userData; u.p = (u.p + dt * .16) % 1; m.position.set(u.x * (inB ? .6 : 1) + Math.sin(t * .7 + u.x * 9) * .15, (inB ? .8 : 1.3) + u.p * (inB ? 1.6 : 2.6), (inB ? 1.9 : POT.z) - u.p * .5); m.material.opacity = Math.sin(u.p * Math.PI) * (inB ? .13 : S.view === 'title' ? .5 : .22); m.scale.setScalar(.7 + u.p); m.quaternion.copy(cam.quaternion); }

    if (S.camT < 1) { S.camT = Math.min(1, S.camT + dt / 1.1); const e = ease(S.camT); cp.lerpVectors(S.from[0], S.to[0], e); ct2.lerpVectors(S.from[1], S.to[1], e); }
    cam.position.copy(cp); cam.lookAt(ct2);
  }
  reset();
  return {
    S, cam, VIEW, resize, update, reset, view, showHerb, cut, release, showBowl, serve, render: () => gl.render(scene, cam),
    chop() { S.chop = 0; },
    setMode(m) { S.mode = m; },
    setDrag(v) { S.drag = clamp(v, 0, 1.4); },
    lowerQuality() { if (dpr <= .9) return false; dpr = Math.max(.85, dpr - .25); resize(); return true; },
    /** 画面の高さ方向1pxが、台の上のどれだけか */
    perPixel: () => 2 * Math.tan(cam.fov * Math.PI / 360) * 9.6 / H * 1.25,
    async warm() { gl.compile(scene, cam); bowl.visible = ladle.visible = bowlSoup.visible = true; herbs.forEach(h => h.visible = true); gl.render(scene, cam); reset(); },
  };
}
