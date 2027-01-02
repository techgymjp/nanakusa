// Web 版とアプリ（Android）に使うファイルを www/ にまとめる。アプリ用は --app を付ける
import fs from 'node:fs';
import path from 'node:path';
import { LANGS } from '../tools/i18n.mjs';

const root = path.join(import.meta.dirname, '..'), out = path.join(root, 'www'), app = process.argv.includes('--app');
const langs = Object.keys(LANGS), pages = langs.map(l => (l === 'ja' ? '' : l + '/') + 'index.html');
fs.rmSync(out, { recursive: true, force: true });
for (const item of ['index.html', ...langs.filter(l => l !== 'ja'), 'style.css', 'js', 'assets']) fs.cpSync(path.join(root, item), path.join(out, item), { recursive: true });
// Google Play 用のビルドでは本番の広告を使う
const mode = process.env.ADMOB_MODE === 'production' ? 'production' : 'test';
const version = process.env.VERSION_CODE ? `v${process.env.VERSION_NAME || JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version} (build ${process.env.VERSION_CODE})` : 'dev';
if (app) {
  const edit = (file, reps) => { const f = path.join(out, file); let s = fs.readFileSync(f, 'utf8'); for (const [a, b] of reps) { if (!s.includes(a)) throw new Error(`${file} に「${a}」が見つかりません`); s = s.replace(a, () => b); } fs.writeFileSync(f, s); };
  for (const f of ['ogp.jpg', 'ogp-ja.jpg']) fs.rmSync(path.join(out, 'assets', f)); // シェア用の画像は Web 版だけ
  fs.writeFileSync(path.join(out, 'js', 'ads-config.js'), `// ビルド時に生成\nwindow.AD_MODE = '${mode}';\n`);
  fs.writeFileSync(path.join(out, 'js', 'build-info.js'), `// ビルド時に生成\nwindow.APP_VERSION = '${version}';\n`);
  // アプリの中では、フォルダ名だけでは言語のページを開けないので、ファイル名まで書く
  edit('index.html', [["location.replace(to + '/' + location.hash /*page*/)", "location.replace(to + '/index.html')"]]);
  edit('js/game.js', [["const PAGE = '';", "const PAGE = 'index.html';"]]);
  // 題名の画面に、ビルド番号・プライバシーポリシー・広告の設定を足す（アプリだけ）
  langs.forEach((l, i) => {
    const t = LANGS[l], base = l === 'ja' ? './' : '../', url = `https://techgym.jp/privacy-policy${l === 'ja' ? '' : '-en'}/`;
    edit(pages[i], [
      ['</select>\n', `</select>\n  <p id="legal"><span>${version}</span><a href="${url}" target="_blank" rel="noopener">${t.privacy}</a><button id="adset" hidden>${t.adset}</button></p>\n`],
      [`<script type="module" src="${base}js/game.js">`, `<script src="${base}js/ads-config.js"></script>\n<script src="${base}js/build-info.js"></script>\n<script type="module" src="${base}js/game.js">`],
    ]);
  });
  // 撮影・テスト用の window.dev は入れない（手元での確認だけ KEEP_DEV=1 で残す）
  if (!process.env.KEEP_DEV) { const f = path.join(out, 'js', 'game.js'), L = fs.readFileSync(f, 'utf8').split('\n'), K = L.filter(x => !x.includes('@web-only')); if (K.length === L.length) throw new Error('@web-only が見つかりません'); fs.writeFileSync(f, K.join('\n')); }
}
console.log(`built www/ (${app ? 'app' : 'web'}, ads: ${mode}, version: ${version})`);
