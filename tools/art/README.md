# 米と葉の絵の作り方

ゲームの実行には要らない。`assets/tex/*.webp` を作り直す時だけ使う。

1. `pip install bpy numpy scipy pillow`
2. 作業用のフォルダに `src/` と `out/` を作り、写真素材（どれも CC0）を `src/` に置く
   - ambientCG（1K-PNG を `src/z_<名前>/` に展開）：LeafSet020、LeafSet022、LeafSet024、LeafSet026
   - Poly Haven（1k の diff と nor_gl を `src/<名前>__<ファイル名>` で保存）：dandelion_01、nettle_plant、withered_grass、snow_02
3. `python3 rice.py 1 1024 40 out/r1`（開いた米）と `python3 rice.py 0 1024 40 out/r0`（芯の残る米）。1枚に10分ほど
4. `python3 leaves.py`、続けて `python3 grade.py r`
5. `python3 kitchen.py`（窓の外・薪・泡）。`src/` に Poly Haven の stierberg_sunrise（表示用の絵を `st.png`）と sakura_bark の diff（`sakura_bark.jpg`）を置く
6. `python3 icons.py`（アプリのアイコンと起動画面）。`src/icon-src.png` は、結果画面の椀を真上から撮った1400×1400の絵

葉は写真を組み合わせた絵で、本物の七草の写真ではない。見分け方の手本にはしない。
