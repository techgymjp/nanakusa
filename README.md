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

## Android アプリ（Google Play 配布用）

[Capacitor](https://capacitorjs.com/) でゲームのファイルをアプリに同梱しているので、通信がなくても遊べる（広告とシェアだけ通信を使う）。パッケージ名は `jp.techgym.nanakusa`（Google Play に一度公開すると変えられない）。縦画面固定。

動作確認用の APK（デバッグ版）は、main に push するたびに GitHub Actions が作り、Release に載せる。Android 端末で下の QR コードを読み取り、`nanakusa.apk` を開く。

https://github.com/techgymjp/nanakusa/releases/tag/android-latest

<img src="docs/apk-qr.png" alt="APK ダウンロード用 QR コード" width="180">

「提供元不明のアプリ」のインストールを許可すると入れられる。確認用の署名鍵（`android/app/debug.keystore`）は固定なので、次のビルドも上書きで入る。

### 広告（Google AdMob）

Web 版には広告を出さない。広告の処理は `js/ads.js`。

| 広告 | 出る時 |
| --- | --- |
| バナー | 題名・遊び方・ひと休み・結果の画面の下だけ。遊んでいる間は出さない |
| 全画面 | 始める時、題名へ戻る時、ひと休みからつづける時、もう一杯の時 |
| リワード | よそう瞬間を外した時だけ「広告を見て、よそい直す」。1杯に5回まで。8秒で自動で消える。最後まで見た時だけ効き、回数は結果とシェアの文に出る |

- 動作確認用の APK は、いつも Google のテスト広告を出す。本番の広告を自分でタップしないこと（アカウント停止の対象）
- AdMob の ID が届いたら、広告ユニット3つを `js/ads.js` の `production` に、アプリ ID を `android/app/src/main/res/values/strings.xml` の `admob_app_id` に入れる。空のままなら、Google Play 用のビルドには広告が出ない
- 同意が必要な地域では、初回に Google の同意画面が出る。題名の「広告の設定」からいつでも変えられる

### Google Play 用の .aab

1. アップロード鍵を作る（なくさない場所に保管。チャットやリポジトリには絶対に入れない）
   ```bash
   keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
   ```
2. リポジトリの Settings → Secrets and variables → Actions に `ANDROID_KEYSTORE_BASE64`（upload.jks を base64 にしたもの）、`ANDROID_KEYSTORE_PASSWORD`、`ANDROID_KEY_ALIAS`（`upload`）、`ANDROID_KEY_PASSWORD` を登録する
3. Actions の「Android build」を実行すると、署名済みの .aab ができる

バージョン番号は Actions の実行回数、表示用のバージョン名は `package.json` の `version`。掲載文と画像は `docs/store/`（`listing.md`）。アイコンと起動画面は `tools/art/icons.py` で作る。

手元で作る時（Android Studio が必要）：

```bash
npm ci
```

```bash
npm run android:sync
```

```bash
npm run android:open
```

## ライセンス

All rights reserved. 著作権はテックジム株式会社に帰属します。無断での複製・改変・再配布、Web サイトやアプリとしての公開を禁止します。ただし、テックジムの受講生が学習目的で複製・改変することは許可します（商用利用は不可。詳しくは `LICENSE`）。

使っているもの：three.js（MIT、`js/THREE_LICENSE`）、Yuji Syuku（SIL OFL 1.1、`assets/yuji-OFL.txt`）、木と土壁の写真は Poly Haven の wood_table_worn / oak_veneer_01 / clay_plaster（CC0）、葉・枯れ草・雪の写真は ambientCG の LeafSet020 / 022 / 024 / 026 と Poly Haven の dandelion_01 / nettle_plant / withered_grass / snow_02（CC0）、薪の木肌と窓の外の雪景色は Poly Haven の sakura_bark / stierberg_sunrise（CC0）、泡は計算で描いた絵（`tools/art`）。米は Blender で計算して描いた絵（`tools/art`）
