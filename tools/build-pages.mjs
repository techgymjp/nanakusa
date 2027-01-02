// node tools/build-pages.mjs : 20言語ぶんの HTML を tools/template.html から作る。
// シェア先（Xなど）は JavaScript を動かさないので、OGP は言語ごとに HTML へ書き込む。
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { LANGS, RTL, HERBS, URL_BASE } from './i18n.mjs';
const root = new URL('../', import.meta.url), T = readFileSync(new URL('template.html', import.meta.url), 'utf8');
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const href = l => URL_BASE + (l === 'ja' ? '' : l + '/');
const OG = { ja: 'ja_JP', en: 'en_US', es: 'es_ES', pt: 'pt_BR', de: 'de_DE', fr: 'fr_FR', it: 'it_IT', ko: 'ko_KR', 'zh-Hant': 'zh_TW', id: 'id_ID', ru: 'ru_RU', vi: 'vi_VN', tr: 'tr_TR', th: 'th_TH', ar: 'ar_AR', hi: 'hi_IN', bn: 'bn_BD', ur: 'ur_PK', sw: 'sw_KE', ta: 'ta_IN' };
const alts = Object.keys(LANGS).map(l => `<link rel="alternate" hreflang="${l}" href="${href(l)}">`).join('\n') + `\n<link rel="alternate" hreflang="x-default" href="${href('en')}">`;
for (const [l, s] of Object.entries(LANGS)) {
  const data = { lang: l, url: href(l), herbs: HERBS[l] || HERBS.xx, t: s };
  const v = {
    lang: l, dir: RTL.includes(l) ? 'rtl' : 'ltr', base: l === 'ja' ? './' : '../', url: href(l), alts, locale: OG[l],
    image: URL_BASE + 'assets/' + (l === 'ja' ? 'ogp-ja.jpg' : 'ogp.jpg'), full: esc(`${s.title} | ${s.genre}`),
    options: Object.entries(LANGS).map(([k, x]) => `<option value="${k}"${k === l ? ' selected' : ''}>${x.name}</option>`).join(''),
    json: JSON.stringify(data).replace(/</g, '\\u003c'),
    redirect: l === 'ja' ? readFileSync(new URL('redirect.js', import.meta.url), 'utf8').replace('LANGS', JSON.stringify(Object.keys(LANGS))) : '',
    ...Object.fromEntries(Object.entries(s).map(([k, x]) => ['t.' + k, esc(x)])),
    ...Object.fromEntries(Object.entries(s).filter(([k]) => /^n\d+$/.test(k)).map(([k, x]) => ['w.' + k, esc(x).replace(/・/g, '・<wbr>')])), // 名前は「・」のあとだけで改行
  };
  const html = T.replace(/\{\{([\w.]+)\}\}/g, (_, k) => { if (!(k in v)) throw Error(k); return v[k]; });
  const dir = l === 'ja' ? root : new URL(l + '/', root);
  mkdirSync(dir, { recursive: true }); writeFileSync(new URL('index.html', dir), html);
}
console.log(Object.keys(LANGS).length, 'pages');
