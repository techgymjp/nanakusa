// 調整する数字は、すべてここに置く。単位は秒。
export const CFG = {
  bpm: 120,
  // 七草の刻み方（拍の位置）。トトトン・トトトンと、間のある型。前から順に1種ずつ
  chops: [
    [0, .5, 1, 2, 2.5, 3, 5],   // トトトン トトトン ・トン
    [0, .5, 1, 2, 2.5, 3, 5],
    [0, .5, 1, 3, 4, 4.5, 5],   // トトトン ・トン トトトン
    [0, 1, 1.5, 2, 4, 4.5, 5],  // トン トトトン ・トトトン
    [0, .5, 1, 2, 4, 4.5, 5],   // トトトン トン ・トトトン
    [0, .5, 1, 1.5, 2, 4, 5],   // トトトトン ・トン トン
    [0, .5, 1, 2, 2.5, 3, 6, 7], // トトトン トトトン ・・トン トン
  ],
  slices: [7, 7, 7, 7, 7, 7, 8], // 七草それぞれの拍数。たたく数も同じ（合計50）

  fine: 0.064,             // ずれがこれ以内なら細かくなる
  coarse: 0.12,            // これを超えると大きな切れはしが残る

  calTaps: 4,              // 最初に合わせてもらう回数
  calSpread: 0.16,         // 4回のばらつきがこれ以内なら決定
  calMaxTaps: 8,           // ばらついていても、ここで決定
  offsetMin: -0.1,
  offsetMax: 0.28,

  paleUntil: 0.35,         // 色落ちがこの割合までなら「あと少し」
  evenFine: 0.6,           // 細かい割合がこれ以上、かつ
  evenBad: 0.1,            // 大きな切れはしがこれ以下なら「そろっている」
  coarseBad: 0.3,          // 大きな切れはしがこれを超えると失敗

  size: { fine: 0.085, mid: 0.17, bad: 0.52 }, // 切れはしの大きさ
  drag: 1.05,              // 鍋へ届いたとみなす指の移動（台の上の長さ）
  dprPhone: 1.5,           // スマホの描画の細かさの上限
  dprPC: 2,
};

// 火加減：刻む合間に3回。泡の高さは 0〜1、1を超えるとあふれる
export const FIRE = {
  beats: 8,                // 1回の長さ（拍）
  ready: 4,                // 火のあと、次の一拍目までに数える拍
  play: 6.3,               // そのうち、火を動かせる拍数
  start: 0.3, heat: 0.8,   // 始まりの泡の高さと、火の強さ
  rise: 0.95,              // 泡の上がりやすさ
  balance: 0.45,           // 泡が止まる火の強さ
  gust: 0.195,              // 風で、つり合いがゆれる大きさ
  band: 0.72,              // ここから1までが「ふち」
  over: 0.22,              // あふれてから火が消えるまで
  good: 0.42,              // ふちにいた割合の平均がこれ以上なら、米が開く
};

// 粥ごとの色と時間。spread=広がる、softAt=早すぎの境、greenUntil=一番よい色の終わり、fade=そのあと落ちきるまで
export const RECIPES = {
  nana: { spread: 1.0, softAt: 2, greenUntil: 6, fade: 12, fresh: '#9dcc5c', old: '#a07c4a' },
  azuki: { spread: 2.6, softAt: 4, greenUntil: 9, fade: 11, fresh: '#c9685a', old: '#6b3d38' },
  bubur: { spread: 1, softAt: 0, greenUntil: 6, fade: 8, fresh: '#ffffff', old: '#ffffff' },
  congee: { spread: 1, softAt: 0, greenUntil: 6, fade: 9, fresh: '#ffffff', old: '#d9c59a' },
  caldo: { spread: 2.2, softAt: 3, greenUntil: 8, fade: 11, fresh: '#f0c23e', old: '#a8833c' },
  oats: { spread: 1, softAt: 0, greenUntil: 4.5, fade: 7, fresh: '#ffffff', old: '#b3966a' },
  hobak: { spread: 1, softAt: 0, greenUntil: 6, fade: 8, fresh: '#f7b32b', old: '#a8702c' },
  kasha: { spread: 2, softAt: 2.5, greenUntil: 7, fade: 9, fresh: '#a87646', old: '#5d4029' },
  uji: { spread: 1, softAt: 0, greenUntil: 5, fade: 7, fresh: '#ffffff', old: '#a58a78' },
  khichdi: { spread: 2, softAt: 3, greenUntil: 7.5, fade: 10, fresh: '#f2b81f', old: '#8f7434' },
  polenta: { spread: 1, softAt: 0, greenUntil: 4, fade: 6, fresh: '#ffffff', old: '#b89a5c' },
};

// 広東の粥：4拍で1周。2拍ごとに、進んだ角度が目標の何倍かで見る
export const STIR = { fine: [0.6, 1.6], mid: [0.3, 2.3] };
// オートミール：だまが出てからつぶすまで（拍）
export const LUMP = { fine: 1.25, mid: 1.75, life: 2.2, reach: 0.34 };
// ホバクチュク：かぼちゃをたたいたとみなす距離（鍋の中の長さ）
export const MASH = { reach: 0.46 };
// カーシャ：煎り具合。1 がきつね色、これを過ぎると焦げる
export const ROAST = { fine: [0.82, 1.14], mid: [0.6, 1.36], burn: 1.5 };
// ウジ：太鼓の間（2拍）に指が動いた長さ。休みの間は、じっとしている
export const RUB = { go: [1.5, 0.7], stop: [0.25, 0.75], grace: 0.35 };
// ポレンタ：光からの平均の離れ方
export const TRACE = { fine: 0.3, mid: 0.52 };
// アロス・カルド：払ったとみなす指の動き（画面の点）と、判定の広さ
export const TOSS = { px: 20, window: 1.4 };

// 草を摘む：速さと長さは、画面の高さを1とした割合
export const GATHER = {
  pull: 0.16,              // 抜けるまでに引く長さ
  fast: 0.8,               // 1秒にこれより速く引くと、手がすべる
  reach: 0.52,             // 草をつかめる距離（野原の長さ）
  brush: 0.44,             // 雪をはらう指の太さ
  bare: 0.09,              // 雪がこれより薄ければ、つかめる
};
