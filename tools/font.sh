#!/bin/sh
# 使う文字だけの和文フォントを作る。引数：Yuji Syuku の ttf。必要：pip install fonttools brotli
set -e
cd "$(dirname "$0")/.."
node -e "import('./tools/i18n.mjs').then(m=>process.stdout.write(Object.entries(m.LANGS.ja).filter(([k])=>!/^(b\d+|pc|desc)$/.test(k)).map(x=>x[1]).join('')+m.HERBS.ja.join('')))" > /tmp/yuji.txt
pyftsubset "$1" --text-file=/tmp/yuji.txt --flavor=woff2 --layout-features='*' --output-file=assets/yuji.woff2
