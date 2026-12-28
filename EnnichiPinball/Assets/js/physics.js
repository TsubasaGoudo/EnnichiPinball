/* physics.js : 球・壁・フリッパーの衝突計算。画面には依存しません。 */
(function (root) {
  'use strict';
  const SP = root.SP = root.SP || {};
  const STEP = 1 / 720;     // 1回の計算で進める時間。小さいほど、すり抜けにくい

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* 線分上で点 p に最も近い位置の割合 (0..1) */
  function closestT(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const l2 = dx * dx + dy * dy;
    return l2 ? clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
  }

  class Flipper {
    /* side: 左=+1, 右=-1。角度は水平から下向きが正 */
    constructor(side, px, py, len, rest, up) {
      this.side = side; this.px = px; this.py = py; this.len = len;
      this.r0 = 11; this.r1 = 7;
      this.rest = rest; this.up = up;
      this.a = rest; this.w = 0; this.on = false;
    }
    tip() {
      return [this.px + this.side * Math.cos(this.a) * this.len,
              this.py + Math.sin(this.a) * this.len];
    }
    step(dt, cfg) {
      const target = this.on ? this.up : this.rest;
      const sp = this.on ? -cfg.flipperUpSpeed : cfg.flipperDownSpeed;
      const next = this.a + sp * dt;
      const done = this.on ? next <= target : next >= target;
      if (this.a === target) { this.w = 0; return; }
      if (done) { this.w = (target - this.a) / dt; this.a = target; }
      else { this.w = sp; this.a = next; }
    }
  }

  class World {
    constructor(cfg) {
      this.cfg = cfg;
      this.solids = [];
      this.flippers = [];
      this.balls = [];
      this.time = 0;
      this.acc = 0;
      this.onHit = null;      // (solid, ball, 衝突の速さ)
      this.onStep = null;     // (dt) 1ステップごと
    }

    addBall(x, y, vx, vy) {
      const b = { x, y, px: x, py: y, vx: vx || 0, vy: vy || 0,
                  r: this.cfg.ballRadius, held: false, still: 0, sx: x, sy: y, id: World.nextId++ };
      this.balls.push(b);
      return b;
    }

    update(dt) {
      this.acc = Math.min(this.acc + dt, 0.05);
      while (this.acc >= STEP) { this.step(STEP); this.acc -= STEP; }
    }

    step(dt) {
      this.time += dt;
      for (const f of this.flippers) f.step(dt, this.cfg);
      for (const b of this.balls) {
        b.px = b.x; b.py = b.y;
        if (b.held) continue;
        b.vy += this.cfg.gravity * dt;
        const damp = 1 - 0.06 * dt;
        b.vx *= damp; b.vy *= damp;
        const s = Math.hypot(b.vx, b.vy);
        if (s > this.cfg.maxSpeed) { const k = this.cfg.maxSpeed / s; b.vx *= k; b.vy *= k; }
        b.x += b.vx * dt; b.y += b.vy * dt;
        for (const s2 of this.solids) this.hitSolid(b, s2);
        for (const f of this.flippers) this.hitFlipper(b, f);
      }
      this.hitBalls();
      if (this.onStep) this.onStep(dt);
    }

    /* 法線方向の跳ね返り。戻り値は衝突の速さ（離れる向きなら 0） */
    bounce(b, nx, ny, e, svx, svy) {
      const rvx = b.vx - svx, rvy = b.vy - svy;
      const vn = rvx * nx + rvy * ny;
      if (vn >= 0) return 0;
      const rest = -vn < 45 ? 0 : e;          // ごく遅い接触は弾ませず、転がす
      const j = -(1 + rest) * vn;
      b.vx += j * nx; b.vy += j * ny;
      return -vn;
    }

    hitSolid(b, s) {
      if (s.off) return;
      let nx, ny, pen;
      if (s.type === 'seg') {
        const minX = Math.min(s.ax, s.bx) - 30, maxX = Math.max(s.ax, s.bx) + 30;
        if (b.x < minX || b.x > maxX) return;
        const t = closestT(b.x, b.y, s.ax, s.ay, s.bx, s.by);
        const dx = b.x - (s.ax + (s.bx - s.ax) * t);
        const dy = b.y - (s.ay + (s.by - s.ay) * t);
        const d = Math.hypot(dx, dy), reach = b.r + s.r;
        if (d >= reach || d === 0) return;
        nx = dx / d; ny = dy / d; pen = reach - d;
        if (s.one) {                          // 一方通行のゲート
          if (nx * s.one[0] + ny * s.one[1] <= 0) return;
          if (b.vx * nx + b.vy * ny >= 0) return;
        }
      } else if (s.type === 'circ') {
        const dx = b.x - s.x, dy = b.y - s.y;
        const d = Math.hypot(dx, dy), reach = b.r + s.r;
        if (d >= reach || d === 0) return;
        nx = dx / d; ny = dy / d; pen = reach - d;
      } else {                                // 'arc' : 円弧の内側を転がる壁
        const dx = b.x - s.x, dy = b.y - s.y;
        if (dx * s.qx < 0 || dy * s.qy < 0) return;
        const d = Math.hypot(dx, dy), lim = s.r - b.r;
        if (d <= lim) return;
        nx = -dx / d; ny = -dy / d; pen = d - lim;
      }
      b.x += nx * pen; b.y += ny * pen;
      const power = this.bounce(b, nx, ny, s.e, 0, 0);
      if (power > 0) {
        if (s.kick && power > (s.kickMin || 0)) {
          const vn = b.vx * nx + b.vy * ny;
          if (vn < s.kick) { b.vx += (s.kick - vn) * nx; b.vy += (s.kick - vn) * ny; }
        }
        if (this.onHit) this.onHit(s, b, power);
      }
    }

    hitFlipper(b, f) {
      const tip = f.tip();
      const t = closestT(b.x, b.y, f.px, f.py, tip[0], tip[1]);
      const cx = f.px + (tip[0] - f.px) * t, cy = f.py + (tip[1] - f.py) * t;
      const dx = b.x - cx, dy = b.y - cy;
      const fr = f.r0 + (f.r1 - f.r0) * t;
      const d = Math.hypot(dx, dy), reach = b.r + fr;
      if (d >= reach || d === 0) return;
      const nx = dx / d, ny = dy / d;
      b.x += nx * (reach - d); b.y += ny * (reach - d);
      const rx = cx + nx * fr - f.px, ry = cy + ny * fr - f.py;
      const w = f.w * f.side;
      const power = this.bounce(b, nx, ny, 0.32, -ry * w, rx * w);
      if (power > 0 && this.onHit) this.onHit(f, b, power);
    }

    hitBalls() {
      const n = this.balls.length;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const a = this.balls[i], b = this.balls[j];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d >= a.r + b.r || d === 0) continue;
        const nx = dx / d, ny = dy / d, pen = a.r + b.r - d;
        const wa = a.held ? 0 : 1, wb = b.held ? 0 : 1, w = wa + wb;
        if (!w) continue;
        a.x -= nx * pen * wa / w; a.y -= ny * pen * wa / w;
        b.x += nx * pen * wb / w; b.y += ny * pen * wb / w;
        const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (vn >= 0) continue;
        const imp = -1.85 * vn / w;
        a.vx -= imp * nx * wa; a.vy -= imp * ny * wa;
        b.vx += imp * nx * wb; b.vy += imp * ny * wb;
      }
    }
  }
  World.nextId = 1;

  SP.World = World;
  SP.Flipper = Flipper;
  SP.clamp = clamp;
})(typeof window !== 'undefined' ? window : globalThis);
