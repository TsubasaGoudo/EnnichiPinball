/* table.js : 盤面の形。座標は 幅540 x 高さ1200、左上が原点。 */
(function (root) {
  'use strict';
  const SP = root.SP = root.SP || {};

  const T = SP.table = {
    W: 540, H: 1200,
    left: 20, right: 520, top: 172, arcR: 150,
    laneX: 474,               // 発射レーンの左の壁
    laneC: 497,               // 発射レーンの中心
    plungerY: 1112,           // 球が待機する高さ
    drainY: 1165,             // これより下に落ちたら終了
    cx: 245,                  // 盤面中央
    bumpers: [{ x: 172, y: 418, r: 28 }, { x: 318, y: 418, r: 28 }, { x: 245, y: 496, r: 28 }],
    dividers: [167, 219, 271, 323], divTop: 268, divBottom: 312,
    lanes: [193, 245, 297], laneY: 290,
    orbits: [{ x: 44, y: 432, x0: 20, x1: 68 }, { x: 448, y: 432, x0: 422, x1: 474 }],
    slot: { x: 122, y: 556, w: 246, h: 128 },
    hole: { x: 245, y: 738, r: 17 },
    bankL: { x: 36, ys: [628, 670, 712], h: 36 },
    bankR: { x: 458, ys: [628, 670, 712], h: 36 },
    slings: [
      { p: [[100, 862], [100, 948], [152, 984]], face: [[100, 862], [152, 984]] },
      { p: [[390, 862], [390, 948], [338, 984]], face: [[390, 862], [338, 984]] }
    ],
    rails: [
      [[55, 868], [55, 973], [146, 1028]],
      [[435, 868], [435, 973], [344, 1028]]
    ],
    flip: { lx: 151, rx: 339, y: 1041, len: 81, rest: 0.53, up: -0.50 }
  };

  T.build = function (world) {
    const S = world.solids, c = world.cfg;
    const seg = (ax, ay, bx, by, o) => {
      const s = Object.assign({ type: 'seg', ax, ay, bx, by, r: 3, e: 0.42 }, o); S.push(s); return s;
    };
    const circ = (x, y, r, o) => {
      const s = Object.assign({ type: 'circ', x, y, r, e: 0.5 }, o); S.push(s); return s;
    };

    // 外枠（上は円弧、下は開いていて落ちる）
    const yArc = T.top + T.arcR;
    S.push({ type: 'arc', x: T.right - T.arcR, y: yArc, r: T.arcR, qx: 1, qy: -1, e: 0.25 });
    S.push({ type: 'arc', x: T.left + T.arcR, y: yArc, r: T.arcR, qx: -1, qy: -1, e: 0.25 });
    seg(T.left + T.arcR, T.top - 3, T.right - T.arcR, T.top - 3, { e: 0.25 });
    seg(T.right + 3, yArc, T.right + 3, T.H + 60, { e: 0.3 });
    seg(T.left - 3, yArc, T.left - 3, T.H + 60, { e: 0.3 });

    // 発射レーンの壁と、戻り防止ゲート
    seg(T.laneX, 348, T.laneX, T.H + 60, { e: 0.3 });
    const gl = Math.hypot(46, 46);
    seg(T.laneX, 346, T.right, 300, { r: 2, e: 0.25, one: [-46 / gl, -46 / gl], tag: 'gate' });

    // 上の3レーンの仕切り
    for (const x of T.dividers) seg(x, T.divTop, x, T.divBottom, { r: 5, e: 0.45 });

    // 風車レーンの内壁
    seg(68, 372, 68, 492, { r: 4 });
    seg(422, 372, 422, 492, { r: 4 });

    // 提灯バンパー
    T.bumpers.forEach((b, i) => circ(b.x, b.y, b.r, { e: 0.6, kick: c.bumperKick, tag: 'bumper', i }));

    // 左右の的。壁を張り出させて、球が裏に挟まらないようにする
    const bank = (bk, wall, tag) => {
      const y0 = bk.ys[0] - bk.h / 2 - 2, y1 = bk.ys[2] + bk.h / 2 + 2;
      seg(wall, y0 - 22, bk.x, y0, { e: 0.4 });
      bk.ys.forEach((y, i) => seg(bk.x, y - bk.h / 2 - 3, bk.x, y + bk.h / 2 + 3, { e: 0.55, tag, i }));
      seg(bk.x, y1, wall, y1 + 22, { e: 0.4 });
    };
    bank(T.bankL, T.left - 3, 'targetL');
    bank(T.bankR, T.laneX, 'targetR');

    // 三角ゴム（スリングショット）
    T.slings.forEach((s, i) => {
      const p = s.p;
      seg(p[0][0], p[0][1], p[1][0], p[1][1], { r: 5, e: 0.4 });
      seg(p[1][0], p[1][1], p[2][0], p[2][1], { r: 5, e: 0.4 });
      seg(s.face[0][0], s.face[0][1], s.face[1][0], s.face[1][1],
        { r: 5, e: 0.5, kick: c.slingKick, kickMin: 70, tag: 'sling', i });
    });

    // 内側レーンの受け
    for (const r of T.rails) {
      seg(r[0][0], r[0][1], r[1][0], r[1][1], { e: 0.3 });
      seg(r[1][0], r[1][1], r[2][0], r[2][1], { e: 0.1 });
    }

    // フリッパー
    const f = T.flip;
    world.flippers.push(new SP.Flipper(1, f.lx, f.y, f.len, f.rest, f.up));
    world.flippers.push(new SP.Flipper(-1, f.rx, f.y, f.len, f.rest, f.up));
  };
})(typeof window !== 'undefined' ? window : globalThis);
