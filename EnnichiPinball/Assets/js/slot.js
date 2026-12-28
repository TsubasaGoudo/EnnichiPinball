/* slot.js : 3リールスロットの抽選と回転。 */
(function (root) {
  'use strict';
  const SP = root.SP = root.SP || {};

  SP.symbols = {
    seven:  { name: '七',     effect: 'ジャックポット＋球1つ' },
    hanabi: { name: '花火',   effect: 'マルチボール' },
    daruma: { name: 'だるま', effect: 'ボールセーブ' },
    suzu:   { name: '鈴',     effect: '得点2倍' },
    kingyo: { name: '金魚',   effect: '10,000点' }
  };

  // リールの並び（3本とも同じ絵柄を1つずつ持つ）
  const STRIPS = [
    ['seven', 'suzu', 'kingyo', 'daruma', 'hanabi'],
    ['kingyo', 'hanabi', 'seven', 'suzu', 'daruma'],
    ['daruma', 'kingyo', 'hanabi', 'seven', 'suzu']
  ];
  const N = 5;
  const SPEED = 17;         // 回転中の速さ（絵柄/秒）
  const SLOWDOWN = 0.32;    // 停止にかける時間（秒）

  class Slot {
    constructor(cfg, rand) {
      this.cfg = cfg;
      this.rand = rand || Math.random;
      this.reels = STRIPS.map((strip, i) => ({ strip, pos: i, state: 'stop', from: 0, to: 0, t: 0 }));
      this.onStart = this.onReelStop = this.onReach = this.onResult = null;
      this.reset();
    }

    reset() {
      this.stock = 0; this.spinning = false; this.t = 0; this.cool = 0;
      this.misses = 0; this.result = null; this.reach = false; this.flash = 0;
      this.reels.forEach(r => { r.pos = Math.round(r.pos) % N; r.state = 'stop'; });
    }

    /* 回転を1回予約する。保留がいっぱいなら false */
    request() {
      if (this.stock >= this.cfg.maxStock) return false;
      this.stock++;
      return true;
    }

    /* 抽選：絵柄3つと役を決める */
    draw() {
      const ids = Object.keys(this.cfg.slotOdds), odds = this.cfg.slotOdds;
      let pick = null;
      if (this.misses >= this.cfg.slotCeiling) {
        let r = this.rand() * ids.reduce((s, k) => s + odds[k], 0);
        for (const k of ids) { r -= odds[k]; if (r < 0) { pick = k; break; } }
        pick = pick || ids[ids.length - 1];
      } else {
        let r = this.rand() * 100;
        for (const k of ids) { r -= odds[k]; if (r < 0) { pick = k; break; } }
      }
      if (pick) return { win: pick, pair: false, syms: [pick, pick, pick] };

      const any = () => ids[Math.floor(this.rand() * ids.length)];
      const a = any();
      if (this.rand() * 100 < this.cfg.slotPairRate) {
        let c = any(); while (c === a) c = any();
        return { win: null, pair: true, syms: [a, a, c] };
      }
      let b = any(); while (b === a) b = any();
      return { win: null, pair: false, syms: [a, b, any()] };
    }

    start() {
      this.stock--; this.spinning = true; this.t = 0; this.flash = 0;
      this.result = this.draw();
      this.reach = this.result.syms[0] === this.result.syms[1];
      this.reachSaid = false;
      this.stopAt = [0.65, 1.05, this.reach ? 2.6 : 1.5];
      this.reels.forEach(r => { r.state = 'spin'; });
      if (this.onStart) this.onStart();
    }

    update(dt) {
      if (this.flash > 0) this.flash -= dt;
      if (!this.spinning) {
        this.cool -= dt;
        if (this.stock > 0 && this.cool <= 0) this.start();
        return;
      }
      this.t += dt;
      let allStop = true;
      this.reels.forEach((r, i) => {
        if (r.state === 'spin') {
          const slow = i === 2 && this.reach && this.t > 1.3 ? 0.45 : 1;
          r.pos += SPEED * slow * dt;
          if (this.t >= this.stopAt[i]) {
            const goal = r.strip.indexOf(this.result.syms[i]);
            const base = r.pos + 1.5;
            r.from = r.pos;
            r.to = Math.ceil((base - goal) / N) * N + goal;
            r.dur = SLOWDOWN + (r.to - r.from) * 0.05;
            r.t = 0; r.state = 'slow';
          }
        } else if (r.state === 'slow') {
          r.t += dt;
          const k = Math.min(1, r.t / r.dur);
          r.pos = r.from + (r.to - r.from) * (1 - Math.pow(1 - k, 2.2));
          if (k >= 1) {
            r.pos = r.to % N; r.state = 'stop';
            if (this.onReelStop) this.onReelStop(i);
            if (i === 1 && this.reach && !this.reachSaid) {
              this.reachSaid = true;
              if (this.onReach) this.onReach(this.result.syms[0]);
            }
          }
        }
        if (r.state !== 'stop') allStop = false;
      });
      if (allStop) {
        this.spinning = false;
        this.cool = this.result.win ? 1.1 : 0.5;
        this.flash = this.result.win ? 1.6 : 0;
        this.misses = this.result.win ? 0 : this.misses + 1;
        if (this.onResult) this.onResult(this.result);
      }
    }

    /* リール i の、中央から row 段ずれた位置の絵柄 */
    symbolAt(i, row) {
      const s = this.reels[i].strip;
      return s[(((Math.floor(this.reels[i].pos) + row) % N) + N) % N];
    }
  }
  SP.Slot = Slot;
})(typeof window !== 'undefined' ? window : globalThis);
