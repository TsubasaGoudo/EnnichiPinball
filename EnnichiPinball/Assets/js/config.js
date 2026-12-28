/* config.js : 遊び心地と確率の調整値。ここだけ変えれば難易度を変えられます。 */
(function (root) {
  'use strict';
  const SP = root.SP = root.SP || {};

  SP.config = {
    // ---- 物理（単位：盤面座標 px, 秒。盤面は 540 x 1200） ----
    gravity: 1080,          // 盤面の傾き。大きいほど速く難しい
    ballRadius: 11,
    maxSpeed: 2100,
    flipperUpSpeed: 21,     // フリッパーが上がる速さ (rad/s)
    flipperDownSpeed: 13,
    bumperKick: 560,        // 提灯バンパーの弾く強さ
    slingKick: 360,         // 左右の三角ゴムの弾く強さ
    plungerMin: 1250,       // 発射の最小速度と最大速度
    plungerMax: 2000,

    // ---- ルール ----
    balls: 3,               // 1ゲームの球数
    ballSaveSec: 12,        // 発射直後の救済時間
    maxStock: 4,            // スロットの保留上限

    // ---- 得点 ----
    score: {
      bumper: 100, sling: 30, spinner: 150, lane: 500, target: 500,
      bankLeft: 5000, bankRight: 3000, lanesAll: 3000, hole: 1000,
      slotMiss: 300, slotPair: 1000, kingyo: 10000,
      jackpotStart: 50000, jackpotPerHit: 250, bonusPerHit: 100
    },

    // ---- スロットの役と出現率（%）。残りはハズレ ----
    slotOdds: { seven: 4, hanabi: 11, daruma: 11, suzu: 12, kingyo: 12 },
    slotPairRate: 45,       // ハズレのうち、2つ揃い（リーチ）になる割合 (%)
    slotCeiling: 4,         // この回数続けて外れたら、次は必ず揃う

    // ---- 役の効果 ----
    darumaSaveSec: 20,      // だるま揃い：ボールセーブ秒数
    suzuSec: 30,            // 鈴揃い：得点2倍の秒数
    hanabiBalls: 2,         // 花火揃い：追加される球の数
    hanabiSaveSec: 12,
    maxBalls: 4             // 同時に出る球の上限
  };
})(typeof window !== 'undefined' ? window : globalThis);
