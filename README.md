# 七草粥

歌の拍で七草を刻み、白い粥に放ち、いちばん緑の瞬間によそう料理ゲーム。11の粥と、今日の一杯。題名は言語ごとに、その土地で一番近い粥・雑炊の名にしている（`title`。七草粥そのものの名は `n1`）。

遊ぶ：https://techgymjp.github.io/nanakusa/

- **数字の調整**：すべて `js/config.js`（拍の判定、火加減、色の時間）
- **草を摘む**：`js/field.js`。時間も失敗もない遊び。遊んでいる間と結果には「本物の野草は、詳しい人と一緒に」（`wild`）を必ず出す。サーバーは使わない
- **曲**：`js/audio.js` の `N_TUNE` など（このゲームのために書いたもの。[拍, 高さ, 長さ]）
- **文と翻訳**：`tools/i18n.mjs` と `tools/i18n-more.mjs` を直して `node tools/build-pages.mjs`（20言語の HTML を作り直す。`index.html` と各言語のフォルダは直接直さない）
- **テスト**：`node --test`
- **手元で動かす**：`python3 -m http.server` を実行して開く
- **和文フォント**：日本語の文を変えたら `tools/font.sh <YujiSyuku の ttf>`
- **three.js**：`npx esbuild tools/three-entry.js --bundle --minify --format=esm --outfile=js/three.min.js`（three 0.180.0）
- **シェア画像**：`assets/ogp-ja.jpg`（日本語）、`assets/ogp.jpg`（ほかの言語）

音は読み込み中に計算して作った仮の音。本物の木の音を録ったら `js/audio.js` の `make` を差し替える。

使っているもの：three.js（MIT）、Yuji Syuku（SIL OFL 1.1、`assets/yuji-OFL.txt`）、木と土壁の写真は Poly Haven の wood_table_worn / oak_veneer_01 / clay_plaster（CC0）、葉・枯れ草・雪の写真は ambientCG の LeafSet020 / 022 / 024 / 026 と Poly Haven の dandelion_01 / nettle_plant / withered_grass / snow_02（CC0）。米は Blender で計算して描いた絵（`tools/art`）
