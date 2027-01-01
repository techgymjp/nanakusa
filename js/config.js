// 調整する数字は、すべてここに置く。単位は秒。
export const CFG = {
  bpm: 100,
  beats: 50,               // 七草をたたく数。1分100拍 × 30秒
  slices: [7, 7, 7, 7, 7, 7, 8], // 七草それぞれの拍数（合計50）

  fine: 0.08,              // ずれがこれ以内なら細かくなる
  coarse: 0.15,            // これを超えると大きな切れはしが残る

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
  play: 6.3,               // そのうち、火を動かせる拍数
  start: 0.3, heat: 0.8,   // 始まりの泡の高さと、火の強さ
  rise: 0.95,              // 泡の上がりやすさ
  balance: 0.45,           // 泡が止まる火の強さ
  gust: 0.13,              // 風で、つり合いがゆれる大きさ
  band: 0.72,              // ここから1までが「ふち」
  over: 0.22,              // あふれてから火が消えるまで
  good: 0.42,              // ふちにいた割合の平均がこれ以上なら、米が開く
};

// 粥ごとの色と時間。spread=広がる、softAt=早すぎの境、greenUntil=一番よい色の終わり、fade=そのあと落ちきるまで
export const RECIPES = {
  nana: { spread: 1.0, softAt: 2, greenUntil: 6, fade: 12, fresh: '#9dcc5c', old: '#a07c4a' },
  azuki: { spread: 2.6, softAt: 4, greenUntil: 9, fade: 11, fresh: '#c9685a', old: '#6b3d38' },
  bubur: { spread: 1, softAt: 0, greenUntil: 6, fade: 8, fresh: '#ffffff', old: '#ffffff' },
};

// 3段階の難しさ。window は拍の判定の広さ、gust は火のゆれの倍率
export const LEVELS = [{ bpm: 84, window: 1.4, gust: .6 }, { bpm: 100, window: 1, gust: 1 }, { bpm: 120, window: .8, gust: 1.5 }];
