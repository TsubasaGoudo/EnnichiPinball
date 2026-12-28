/* rules.js : 得点・球数・スロットの役など、ゲームの進行。 */
(function (root) {
  'use strict';
  const SP = root.SP = root.SP || {};
  const T = SP.table;

  class Game {
    constructor(cfg, rand) {
      this.cfg = cfg;
      this.rand = rand || Math.random;
      this.world = new SP.World(cfg);
      T.build(this.world);
      this.slot = new SP.Slot(cfg, this.rand);
      this.listeners = [];
      this.pull = 0;                 // プランジャーの引き量 0..1
      this.world.onHit = (s, b, p) => this.hit(s, b, p);
      this.world.onStep = dt => this.sensors(dt);
      this.slot.onStart = () => this.emit('slotStart');
      this.slot.onReelStop = i => this.emit('reelStop', { i });
      this.slot.onReach = sym => this.emit('reach', { sym });
      this.slot.onResult = r => this.slotResult(r);
      this.reset();
      this.state = 'title';
    }

    on(fn) { this.listeners.push(fn); }
    emit(type, data) { for (const f of this.listeners) f(type, data || {}); }

    reset() {
      this.score = 0;
      this.ballsLeft = this.cfg.balls;     // これから使う球（今の球を含む）
      this.ballNo = 0;
      this.jackpot = this.cfg.score.jackpotStart;
      this.world.balls.length = 0;
      this.slot.reset();
      this.slotPrizes = 0;
      this.resetBall();
    }

    resetBall() {
      this.bonusHits = 0; this.bonusMult = 1;
      this.lanes = [false, false, false];
      this.bankL = [false, false, false];
      this.bankR = [false, false, false];
      this.saveT = 0; this.doubleT = 0;
      this.toLaunch = 0; this.autoT = 0; this.feedT = 0;
      this.holdBall = null; this.holdT = 0; this.holeCool = 0;
      this.spin = [0, 0]; this.spinV = [0, 0]; this.spinAcc = [0, 0];
      this.pending = 0;
    }

    start() {
      this.reset();
      this.state = 'play';
      this.nextBall();
    }

    nextBall() {
      this.ballNo++;
      this.resetBall();
      this.spawn();
      this.fresh = true;                   // まだ発射していない球
      this.emit('ballReady', { no: this.ballNo });
    }

    spawn() { return this.world.addBall(T.laneC, T.plungerY - 40, 0, 0); }

    /* 発射レーンの底で止まっている球 */
    laneBall() {
      return this.world.balls.find(b => b.x > T.laneX && b.y > T.plungerY - 30 && Math.abs(b.vy) < 60) || null;
    }
    laneBusy() { return this.world.balls.some(b => b.x > T.laneX && b.y > 330); }

    /* 自分で引いて打つ場面か */
    canPlunge() { return this.state === 'play' && this.toLaunch === 0 && !!this.laneBall(); }

    launch(power) {
      const b = this.laneBall();
      if (!b) return false;
      const p = SP.clamp(power, 0, 1);
      b.vy = -(this.cfg.plungerMin + (this.cfg.plungerMax - this.cfg.plungerMin) * p);
      this.pull = 0;
      if (this.fresh) { this.fresh = false; this.saveT = Math.max(this.saveT, this.cfg.ballSaveSec); }
      this.emit('launch', { power: p });
      return true;
    }

    flip(side, on) {
      const f = this.world.flippers[side];
      if (f.on === on) return;
      f.on = on;
      if (this.state !== 'play') return;
      if (on) {
        // 点灯中の上レーンを、押した側へずらす
        const l = this.lanes;
        this.lanes = side === 0 ? [l[1], l[2], l[0]] : [l[2], l[0], l[1]];
        this.emit('flip', { side });
      }
    }

    mult() { return this.doubleT > 0 ? 2 : 1; }
    add(pts, x, y) {
      const v = pts * this.mult();
      this.score += v;
      if (x !== undefined) this.emit('points', { v, x, y });
      return v;
    }
    bonus(n) { this.bonusHits += n || 1; }

    addStock(x, y) {
      if (this.slot.request()) this.emit('stock', { x, y });
      else this.add(2000, x, y);           // 保留が満杯なら得点に替える
    }

    hit(s, b, p) {
      if (this.state !== 'play') return;
      const sc = this.cfg.score;
      switch (s.tag) {
        case 'bumper':
          this.add(sc.bumper, s.x, s.y - 34);
          this.jackpot += sc.jackpotPerHit; this.bonus();
          this.emit('bumper', { i: s.i, x: s.x, y: s.y });
          break;
        case 'sling':
          if (p > 70) { this.add(sc.sling); this.emit('sling', { i: s.i }); }
          break;
        case 'targetL': case 'targetR':
          if (p > 40) this.target(s.tag === 'targetL' ? 'bankL' : 'bankR', s.i);
          break;
        default:
          if (p > 160) this.emit('wall', { p });
      }
    }

    target(bank, i) {
      const sc = this.cfg.score, arr = this[bank], pos = T[bank];
      if (arr[i]) { this.add(50); this.emit('wall', { p: 200 }); return; }
      arr[i] = true;
      this.bonus();
      this.add(sc.target, pos.x + (bank === 'bankL' ? 34 : -34), pos.ys[i]);
      this.emit('target', { bank, i });
      if (!arr.every(Boolean)) return;
      this[bank] = [false, false, false];
      const mx = bank === 'bankL' ? 100 : 390;
      if (bank === 'bankL') {
        this.add(sc.bankLeft, mx, 640);
        this.addStock(mx, 670);
      } else {
        this.add(sc.bankRight, mx, 640);
        this.saveT = Math.max(this.saveT, this.cfg.ballSaveSec);
      }
      this.emit('bank', { bank });
    }

    /* 通過判定（毎ステップ） */
    sensors(dt) {
      if (this.state !== 'play') return;
      const sc = this.cfg.score;
      this.holeCool -= dt;
      const balls = this.world.balls;
      for (let k = balls.length - 1; k >= 0; k--) {
        const b = balls[k];
        // プランジャーの台
        if (b.x > T.laneX) {
          const floor = T.plungerY + this.pull * 44;
          if (b.y > floor) { b.y = floor; if (b.vy > 0) b.vy = b.vy > 120 ? -b.vy * 0.25 : 0; b.vx *= 0.9; }
          continue;
        }
        if (b.held) continue;
        // 上の3レーン
        if ((b.py - T.laneY) * (b.y - T.laneY) < 0) {
          for (let i = 0; i < 3; i++) if (Math.abs(b.x - T.lanes[i]) < 20) this.lane(i);
        }
        // 風車
        for (let i = 0; i < 2; i++) {
          const o = T.orbits[i];
          if (b.x > o.x0 && b.x < o.x1 && (b.py - o.y) * (b.y - o.y) < 0) {
            this.spinV[i] = SP.clamp(b.vy / 55, -26, 26);
            this.emit('spinner', { i });
          }
        }
        // スロット穴
        const h = T.hole;
        if (!this.holdBall && this.holeCool <= 0 && Math.hypot(b.x - h.x, b.y - h.y) < h.r - 2
            && Math.hypot(b.vx, b.vy) < 1500) {
          b.held = true; b.vx = b.vy = 0; b.x = h.x; b.y = h.y;
          this.holdBall = b; this.holdT = 0;
          this.add(sc.hole, h.x, h.y - 26); this.bonus(2);
          this.emit('hole', {});
          this.addStock(h.x, h.y - 50);
          this.holdSpins = this.slot.stock + (this.slot.spinning ? 1 : 0);
          continue;
        }
        if (b.y > T.drainY) { balls.splice(k, 1); this.drained(b); }
      }
    }

    lane(i) {
      const sc = this.cfg.score;
      this.add(sc.lane, T.lanes[i], T.divTop - 14);
      if (this.lanes[i]) { this.emit('lane', { i, again: true }); return; }
      this.lanes[i] = true; this.bonus();
      this.emit('lane', { i });
      if (this.lanes.every(Boolean)) {
        this.lanes = [false, false, false];
        this.bonusMult = Math.min(5, this.bonusMult + 1);
        this.add(sc.lanesAll, 245, 240);
        this.addStock(245, 350);
        this.emit('lanesAll', { mult: this.bonusMult });
      }
    }

    drained(b) {
      this.emit('drain', { x: b.x });
      if (this.saveT > 0) {                // ボールセーブ中は打ち直し
        this.toLaunch++;
        this.emit('saved', {});
        return;
      }
      if (this.world.balls.length + this.toLaunch > 0) return;
      this.endBall();
    }

    endBall() {
      const v = this.bonusHits * this.cfg.score.bonusPerHit * this.bonusMult;
      this.score += v;
      this.ballsLeft--;
      this.state = 'bonus'; this.pending = 2.0;
      this.saveT = this.doubleT = 0;
      this.slot.stock = 0;
      this.emit('bonus', { v, hits: this.bonusHits, mult: this.bonusMult });
    }

    slotResult(r) {
      const sc = this.cfg.score, sx = 245, sy = 540;
      if (this.state !== 'play') return;
      let v = 0;
      if (!r.win) {
        v = this.add(r.pair ? sc.slotPair : sc.slotMiss, sx, sy);
        this.emit('slotMiss', { v, pair: r.pair });
        return;
      }
      this.slotPrizes++;
      const c = this.cfg;
      switch (r.win) {
        case 'seven':
          v = this.add(this.jackpot);
          this.jackpot = sc.jackpotStart;
          this.ballsLeft++;
          break;
        case 'hanabi':
          this.toLaunch += Math.max(0, Math.min(c.hanabiBalls,
            c.maxBalls - this.world.balls.length - this.toLaunch));
          this.saveT = Math.max(this.saveT, c.hanabiSaveSec);
          break;
        case 'daruma': this.saveT = Math.max(this.saveT, c.darumaSaveSec); break;
        case 'suzu': this.doubleT = Math.max(this.doubleT, 0) + c.suzuSec; break;
        case 'kingyo': v = this.add(sc.kingyo); break;
      }
      this.emit('slotWin', { win: r.win, v });
    }

    releaseHold() {
      const b = this.holdBall;
      this.holdBall = null; this.holeCool = 0.7;
      if (!b) return;
      const dir = this.rand() < 0.5 ? -1 : 1;
      const a = 0.38 + this.rand() * 0.42;              // 真上からの角度
      const v = 820 + this.rand() * 160;
      b.held = false; b.still = 0;
      b.vx = dir * Math.sin(a) * v; b.vy = -Math.cos(a) * v;
      this.emit('kick', {});
    }

    update(dt) {
      if (this.state === 'title' || this.state === 'over') return;
      if (this.state === 'bonus') {
        this.pending -= dt;
        this.slot.update(dt);
        if (this.pending <= 0) {
          this.slot.reset();
          if (this.ballsLeft > 0) { this.state = 'play'; this.nextBall(); }
          else { this.state = 'over'; this.emit('over', { score: this.score }); }
        }
        return;
      }
      this.world.update(dt);
      if (this.state !== 'play') return;
      this.slot.update(dt);

      if (!this.fresh) this.saveT = Math.max(0, this.saveT - dt);
      this.doubleT = Math.max(0, this.doubleT - dt);

      // 穴に入った球は、スロットが終わるまで待ってから打ち出す
      if (this.holdBall) {
        this.holdT += dt;
        const idle = !this.slot.spinning && (this.slot.stock === 0 || this.holdT > 4);
        if ((idle && this.holdT > 0.8 && this.slot.cool < 0.25) || this.holdT > 9) this.releaseHold();
      }

      // 追加の球・セーブした球を自動で打ち出す
      if (this.toLaunch > 0) {
        const lb = this.laneBall();
        if (lb) {
          this.autoT += dt;
          if (this.autoT > 0.45) {
            this.autoT = 0; this.toLaunch--;
            this.launch(0.55 + this.rand() * 0.45);
          }
        } else if (!this.laneBusy()) {
          this.feedT += dt;
          if (this.feedT > 0.35) { this.feedT = 0; this.spawn(); }
        }
      }

      // 風車の回転と得点
      for (let i = 0; i < 2; i++) {
        const v = this.spinV[i];
        if (Math.abs(v) < 0.6) { this.spinV[i] = 0; continue; }
        this.spin[i] += v * dt;
        this.spinAcc[i] += Math.abs(v) * dt;
        this.spinV[i] = v * Math.pow(0.32, dt);
        if (this.spinAcc[i] > Math.PI) {
          this.spinAcc[i] -= Math.PI;
          this.add(this.cfg.score.spinner); this.emit('spin', { i });
        }
      }

      this.unstick(dt);
    }

    /* 球が引っかかって動かないときの救済 */
    unstick(dt) {
      for (const b of this.world.balls) {
        if (b.held || b.x > T.laneX) { b.still = 0; b.sx = b.x; b.sy = b.y; continue; }
        if (Math.hypot(b.x - b.sx, b.y - b.sy) > 7) { b.still = 0; b.sx = b.x; b.sy = b.y; continue; }
        const onFlipper = b.y > 960 && this.world.flippers.some(f => f.on);
        if (onFlipper) { b.still = 0; continue; }
        b.still += dt;
        if (b.still > 1.6) {
          b.still = 0;
          b.vx += (this.rand() - 0.5) * 420; b.vy -= 260 + this.rand() * 200;
          this.emit('nudge', { x: b.x, y: b.y });
        }
      }
    }
  }
  SP.Game = Game;
})(typeof window !== 'undefined' ? window : globalThis);
