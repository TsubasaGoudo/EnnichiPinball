/* render.js : 盤面と動くものの描画。 */
(function (root) {
  'use strict';
  const SP = root.SP = root.SP || {};
  const T = SP.table, C = SP.color, F = SP.font, TAU = Math.PI * 2;
  const { dot, poly } = SP.draw;
  const nf = n => Math.floor(n).toLocaleString('ja-JP');

  class Renderer {
    constructor(bg, fg, game) {
      this.bg = bg; this.fg = fg; this.game = game;
      this.g = fg.getContext('2d');
      this.flash = { bumper: [0, 0, 0], sling: [0, 0], lane: [0, 0, 0], bankL: [0, 0, 0], bankR: [0, 0, 0], hole: 0 };
      this.parts = []; this.pops = []; this.banner = null; this.shake = 0;
      this.shown = 0; this.time = 0; this.best = 0; this.hint = null;
      this.calm = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.quality = 2;
    }

    resize(cssW, cssH) {
      const k = Math.min(cssW / T.W, cssH / T.H);
      const dpr = Math.min(root.devicePixelRatio || 1, this.quality);
      this.unit = k; this.k = k * dpr;
      for (const c of [this.bg, this.fg]) {
        c.width = Math.round(T.W * this.k); c.height = Math.round(T.H * this.k);
        c.style.width = T.W * k + 'px'; c.style.height = T.H * k + 'px';
      }
      this.sp = SP.makeSprites(this.k);
      this.drawBoard();
    }

    // ---------------------------------------------------------------- 動かない盤面
    arch(g, d) {
      const l = T.left - d, r = T.right + d, t = T.top - d, R = T.arcR + d, y = T.top + T.arcR;
      g.beginPath(); g.moveTo(l, T.H + 20); g.lineTo(l, y);
      g.arc(T.left + T.arcR, y, R, Math.PI, Math.PI * 1.5);
      g.arc(T.right - T.arcR, y, R, Math.PI * 1.5, TAU);
      g.lineTo(r, T.H + 20);
    }

    drawBoard() {
      const g = this.bg.getContext('2d');
      g.setTransform(this.k, 0, 0, this.k, 0, 0);
      g.fillStyle = C.ink; g.fillRect(0, 0, T.W, T.H);

      // 盤面の地
      g.save(); this.arch(g, 0); g.closePath(); g.clip();
      const sky = g.createLinearGradient(0, T.top, 0, T.H);
      sky.addColorStop(0, '#111a44'); sky.addColorStop(.5, '#1f2f6b'); sky.addColorStop(1, '#2c4590');
      g.fillStyle = sky; g.fillRect(0, 0, T.W, T.H);
      this.fireworks(g, 245, 446);
      this.waves(g);
      g.restore();

      // 発射レーン
      g.fillStyle = 'rgba(8,12,36,.55)'; g.fillRect(T.laneX, 348, T.right - T.laneX, T.H - 348);

      // 穴へ向かう目印
      for (let i = 0; i < 3; i++) poly(g, [[245, 800 + i * 24], [254, 814 + i * 24], [236, 814 + i * 24]], 'rgba(243,187,61,' + (.6 - i * .16) + ')');

      // 枠（鳥居の朱と金）
      this.arch(g, 6); g.strokeStyle = C.redDark; g.lineWidth = 14; g.stroke();
      this.arch(g, 7); g.strokeStyle = C.red; g.lineWidth = 9; g.stroke();
      this.arch(g, 1); g.strokeStyle = C.gold; g.lineWidth = 2.5; g.stroke();

      const rail = (pts, w) => {
        g.lineCap = g.lineJoin = 'round';
        const line = (dx, dy, col, lw) => {
          g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0] + dx, p[1] + dy) : g.moveTo(p[0] + dx, p[1] + dy));
          g.strokeStyle = col; g.lineWidth = lw; g.stroke();
        };
        line(2, 4, 'rgba(5,8,28,.5)', w + 1); line(0, 0, C.goldDark, w); line(-.6, -.8, C.gold, w * .55);
      };
      rail([[T.laneX, 348], [T.laneX, T.H + 10]], 6);
      rail([[68, 372], [68, 492]], 8); rail([[422, 372], [422, 492]], 8);
      for (const x of T.dividers) rail([[x, T.divTop], [x, T.divBottom]], 10);
      for (const r of T.rails) rail(r, 6);

      // 的の台
      const bank = (bk, wall) => {
        const y0 = bk.ys[0] - bk.h / 2 - 2, y1 = bk.ys[2] + bk.h / 2 + 2;
        poly(g, [[wall, y0 - 22], [bk.x, y0], [bk.x, y1], [wall, y1 + 22]], C.redDark, C.gold, 2);
      };
      bank(T.bankL, T.left); bank(T.bankR, T.laneX);

      // スロットの屋台
      this.stall(g);

      // スロット穴の案内
      g.font = '700 17px ' + F.gothic; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = C.gold; g.fillText('スロット', T.hole.x, T.hole.y + 34);
    }

    fireworks(g, x, y) {
      g.lineCap = 'round';
      const cols = ['243,187,61', '255,143,168', '53,179,164'];
      for (let ring = 0; ring < 3; ring++) {
        const n = 28 + ring * 8;
        for (let i = 0; i < n; i++) {
          const a = i / n * TAU + ring * .11, r0 = 66 + ring * 62, r1 = r0 + 44;
          g.strokeStyle = 'rgba(' + cols[(i + ring) % 3] + ',' + (.26 - ring * .055) + ')';
          g.lineWidth = 2.4;
          g.beginPath(); g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
          g.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); g.stroke();
        }
      }
    }

    waves(g) {                              // 青海波
      const R = 34;
      for (let row = 0; row < 24; row++) {
        const y = 800 + row * R * .5, al = Math.min(.42, .05 + row * .035);
        for (let i = -1; i < 10; i++) {
          const x = i * R * 2 + (row % 2 ? R : 0);
          dot(g, x, y + R, R, '#22367a');
          g.strokeStyle = 'rgba(96,124,214,' + al + ')'; g.lineWidth = 2;
          for (const q of [R - 1, R * .68, R * .36]) { g.beginPath(); g.arc(x, y + R, q, Math.PI, TAU); g.stroke(); }
        }
      }
      const f = g.createLinearGradient(0, 795, 0, 930);
      f.addColorStop(0, 'rgb(34,52,115)'); f.addColorStop(1, 'rgba(34,52,115,0)');
      g.fillStyle = f; g.fillRect(0, 790, T.W, 140);
    }

    reelBox(i) { const s = T.slot; return { x: s.x + 9 + i * 77, y: s.y + 28, w: 74, h: 70 }; }

    stall(g) {
      const s = T.slot;
      g.fillStyle = 'rgba(5,8,28,.45)'; g.beginPath(); g.roundRect(s.x - 2, s.y + 8, s.w + 8, s.h + 4, 8); g.fill();
      g.fillStyle = '#5b2a1a'; g.beginPath(); g.roundRect(s.x, s.y, s.w, s.h, 6); g.fill();
      g.strokeStyle = C.gold; g.lineWidth = 2; g.stroke();
      // 看板
      g.fillStyle = '#241126'; g.beginPath(); g.roundRect(s.x + 14, s.y - 24, s.w - 28, 26, 5); g.fill();
      g.strokeStyle = C.gold; g.lineWidth = 1.5; g.stroke();
      // 紅白の屋根
      const n = 12, w = (s.w + 16) / n;
      for (let i = 0; i < n; i++) {
        const x = s.x - 8 + i * w;
        g.fillStyle = i % 2 ? C.paper : C.red;
        g.beginPath(); g.moveTo(x, s.y); g.lineTo(x + w, s.y); g.lineTo(x + w, s.y + 15);
        g.arc(x + w / 2, s.y + 15, w / 2, 0, Math.PI); g.closePath(); g.fill();
      }
    }

    // ---------------------------------------------------------------- 毎フレーム
    frame(dt) {
      const g = this.g, G = this.game;
      this.time += dt;
      const fl = this.flash;
      for (const key in fl) {
        if (Array.isArray(fl[key])) fl[key] = fl[key].map(v => Math.max(0, v - dt * 5));
        else fl[key] = Math.max(0, fl[key] - dt * 3);
      }
      this.shown += (G.score - this.shown) * Math.min(1, dt * 12);
      if (G.score - this.shown < 1) this.shown = G.score;

      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, this.fg.width, this.fg.height);
      let sx = 0, sy = 0;
      if (this.shake > 0 && !this.calm) {
        this.shake -= dt; const a = this.shake * 9;
        sx = Math.sin(this.time * 71) * a; sy = Math.cos(this.time * 83) * a;
      }
      g.setTransform(this.k, 0, 0, this.k, sx * this.k, sy * this.k);

      this.lamps(g, G); this.slot(g, G); this.hole(g);
      this.drawBanner(g, dt);              // 球より下に描き、球を隠さない
      this.sparks(g, dt);
      this.plunger(g, G);
      for (const b of G.world.balls) if (b.held) this.ball(g, b);
      this.bumpers(g); this.slings(g); this.wheels(g, G);
      this.gate(g);
      for (const f of G.world.flippers) this.flipper(g, f);
      for (const b of G.world.balls) if (!b.held) this.ball(g, b);
      this.popups(g, dt);
      this.hud(g, G);
    }

    img(g, s, x, y, scale) { const z = s.size * (scale || 1); g.drawImage(s, x - z / 2, y - z / 2, z, z); }

    text(g, str, x, y, size, col, o) {
      o = o || {};
      g.font = (o.w || 800) + ' ' + size + 'px ' + (o.serif ? F.mincho : F.gothic);
      g.textAlign = o.align || 'center'; g.textBaseline = 'middle';
      if (o.edge) { g.strokeStyle = o.edge; g.lineWidth = o.ew || 5; g.lineJoin = 'round'; g.strokeText(str, x, y); }
      g.fillStyle = col; g.fillText(str, x, y);
    }

    lamp(g, x, y, r, ch, on, fl) {
      const lit = on || fl > 0;
      if (lit) this.img(g, this.sp.glow, x, y, r / 34);
      dot(g, x, y, r, lit ? C.gold : '#17214f');
      g.strokeStyle = lit ? C.paper : '#6d7fc4'; g.lineWidth = 1.8; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
      this.text(g, ch, x, y + 1, r * 1.25, lit ? '#6a1a08' : '#c3cdf3', { serif: true });
    }

    lamps(g, G) {
      const blink = G.state === 'title' ? Math.floor(this.time * 2.2) % 3 : -1;
      ['夏', '祭', 'り'].forEach((c, i) => this.lamp(g, T.lanes[i], T.laneY, 14, c, G.lanes[i] || blink === i, this.flash.lane[i]));
      const bank = (key, bk, chars, dx) => chars.forEach((c, i) => {
        const on = G[key][i] || blink === i, f = this.flash[key][i];
        g.fillStyle = on || f ? C.gold : C.paper;
        g.fillRect(bk.x - (dx > 0 ? 9 : -1), bk.ys[i] - bk.h / 2 + 2, 8, bk.h - 4);
        this.lamp(g, bk.x + dx, bk.ys[i], 14, c, on, f);
      });
      bank('bankL', T.bankL, ['大', '当', 'り'], 24);
      bank('bankR', T.bankR, ['福', '福', '福'], -24);
      if (G.bonusMult > 1) this.text(g, 'ボーナス ×' + G.bonusMult, T.cx, 896, 18, C.paper, { edge: C.night, ew: 4 });
      // ボールセーブ
      const low = G.saveT > 0 && G.saveT < 3 && Math.floor(this.time * 6) % 2;
      if (G.saveT > 0 && G.state === 'play' && !low) {
        g.fillStyle = C.teal; g.beginPath(); g.roundRect(T.cx - 66, 1136, 132, 32, 16); g.fill();
        this.text(g, 'セーブ ' + Math.ceil(G.saveT) + '秒', T.cx, 1153, 19, '#06302c');
      }
    }

    slot(g, G) {
      const S = G.slot, s = T.slot, cell = 58;
      this.text(g, '七揃い ' + nf(G.jackpot), T.cx, s.y - 10, 16, C.gold, { w: 700 });
      for (let i = 0; i < 3; i++) {
        const b = this.reelBox(i), r = S.reels[i], frac = r.pos - Math.floor(r.pos);
        const hot = S.flash > 0 && Math.floor(this.time * 9) % 2;
        g.fillStyle = hot ? '#ffe08a' : C.paper; g.fillRect(b.x, b.y, b.w, b.h);
        g.save(); g.beginPath(); g.rect(b.x, b.y, b.w, b.h); g.clip();
        for (let row = -1; row <= 2; row++) {
          this.img(g, this.sp.sym[S.symbolAt(i, row)], b.x + b.w / 2, b.y + b.h / 2 - (row - frac) * cell);
        }
        g.fillStyle = 'rgba(60,30,20,.22)'; g.fillRect(b.x, b.y, b.w, 5); g.fillRect(b.x, b.y + b.h - 4, b.w, 4);
        g.restore();
        const reach = S.spinning && S.reach && i === 2 && S.reachSaid;
        g.strokeStyle = reach && Math.floor(this.time * 10) % 2 ? C.red : C.goldDark; g.lineWidth = reach ? 5 : 2.5;
        g.strokeRect(b.x, b.y, b.w, b.h);
      }
      for (let i = 0; i < 4; i++) this.img(g, i < S.stock ? this.sp.lampOn : this.sp.lampOff, T.cx - 36 + i * 24, s.y + s.h - 14, .86);
    }

    hole(g) {
      const h = T.hole;
      if (this.flash.hole > 0) this.img(g, this.sp.glow, h.x, h.y, .7 + this.flash.hole * .5);
      dot(g, h.x, h.y, h.r + 5, C.goldDark); dot(g, h.x, h.y - 1, h.r + 3.5, C.gold); dot(g, h.x, h.y, h.r, '#070a1e');
    }

    bumpers(g) {
      T.bumpers.forEach((b, i) => {
        const f = this.flash.bumper[i];
        g.fillStyle = 'rgba(5,8,28,.4)'; g.beginPath(); g.ellipse(b.x + 4, b.y + 9, b.r, b.r, 0, 0, TAU); g.fill();
        if (f > 0) this.img(g, this.sp.glow, b.x, b.y, .9 + f * .3);
        this.img(g, f > .25 ? this.sp.lanternLit : this.sp.lantern, b.x, b.y, 1 + f * .1);
      });
    }

    slings(g) {
      T.slings.forEach((s, i) => {
        const f = this.flash.sling[i];
        poly(g, s.p.map(p => [p[0] + 3, p[1] + 5]), 'rgba(5,8,28,.4)', 'rgba(5,8,28,.4)', 10);
        poly(g, s.p, f > 0 ? C.gold : C.red, C.paper, 10);
        poly(g, s.p, f > 0 ? C.gold : C.red);
      });
    }

    wheels(g, G) {
      T.orbits.forEach((o, i) => {
        g.save(); g.translate(o.x + (i ? -1 : 0), o.y); g.rotate(G.spin[i] + (G.state === 'title' ? this.time : 0));
        this.img(g, this.sp.wheel, 0, 0, .86); g.restore();
      });
    }

    gate(g) {
      g.lineCap = 'round'; g.strokeStyle = C.paper; g.lineWidth = 3.5;
      g.beginPath(); g.moveTo(T.laneX, 346); g.lineTo(T.right - 2, 302); g.stroke();
    }

    flipper(g, f) {
      const tip = f.tip(), s = f.side;
      const shape = (dx, dy, grow, col) => {
        const a = Math.atan2(tip[1] - f.py, tip[0] - f.px);
        g.beginPath();
        g.arc(f.px + dx, f.py + dy, f.r0 + grow, a + Math.PI / 2, a - Math.PI / 2);
        g.arc(tip[0] + dx, tip[1] + dy, f.r1 + grow, a - Math.PI / 2, a + Math.PI / 2);
        g.closePath(); g.fillStyle = col; g.fill();
      };
      shape(3, 7, 0, 'rgba(5,8,28,.45)'); shape(0, 0, .5, C.paper); shape(0, 0, -3.2, C.red);
      dot(g, f.px, f.py, 5, C.gold);
    }

    ball(g, b) {
      if (!b.held) { g.fillStyle = 'rgba(5,8,28,.38)'; g.beginPath(); g.ellipse(b.x + 4, b.y + 7, 11, 10, 0, 0, TAU); g.fill(); }
      this.img(g, this.sp.ball, b.x, b.y, b.held ? .88 : 1);
    }

    plunger(g, G) {
      const y = T.plungerY + 11 + G.pull * 44, x = T.laneC;
      g.strokeStyle = '#9aa6c8'; g.lineWidth = 3; g.beginPath();
      const n = 7, y1 = T.H + 4;
      for (let i = 0; i <= n * 2; i++) { const yy = y + 10 + (y1 - y - 10) * i / (n * 2), xx = x + (i % 2 ? 11 : -11); i ? g.lineTo(xx, yy) : g.moveTo(xx, yy); }
      g.stroke();
      g.fillStyle = C.red; g.beginPath(); g.roundRect(x - 18, y, 36, 11, 4); g.fill();
      g.fillStyle = C.gold; g.fillRect(x - 18, y + 8, 36, 3);
      if (!G.canPlunge()) return;
      // 強さの目盛り
      const h = 190, top = 880, p = G.pull;
      g.fillStyle = 'rgba(255,241,214,.16)'; g.beginPath(); g.roundRect(x - 7, top, 14, h, 7); g.fill();
      if (p > .01) { g.fillStyle = p > .8 ? C.red : C.gold; g.beginPath(); g.roundRect(x - 7, top + h * (1 - p), 14, h * p, 7); g.fill(); }
      else {
        const d = (this.time * 40) % 46;
        for (let i = 0; i < 3; i++) poly(g, [[x - 9, top + 24 + d + i * 38], [x + 9, top + 24 + d + i * 38], [x, top + 36 + d + i * 38]], C.gold);
      }
    }

    // ---------------------------------------------------------------- 演出
    burst(x, y, n, cols, sp) {
      if (this.parts.length > 260) return;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, v = (sp || 200) * (.35 + Math.random() * .75);
        this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: .5 + Math.random() * .5, c: cols[i % cols.length] });
      }
    }
    sparks(g, dt) {
      for (let i = this.parts.length - 1; i >= 0; i--) {
        const p = this.parts[i];
        p.t += dt; if (p.t > p.life) { this.parts.splice(i, 1); continue; }
        p.vx *= 1 - 1.8 * dt; p.vy = p.vy * (1 - 1.8 * dt) + 180 * dt;
        const ox = p.x, oy = p.y;
        p.x += p.vx * dt; p.y += p.vy * dt;
        g.globalAlpha = 1 - p.t / p.life; g.strokeStyle = p.c; g.lineWidth = 3.4; g.lineCap = 'round';
        g.beginPath(); g.moveTo(ox - p.vx * .02, oy - p.vy * .02); g.lineTo(p.x, p.y); g.stroke();
      }
      g.globalAlpha = 1;
    }
    pop(str, x, y, big) { if (this.pops.length < 24) this.pops.push({ str, x, y, t: 0, big }); }
    popups(g, dt) {
      for (let i = this.pops.length - 1; i >= 0; i--) {
        const p = this.pops[i]; p.t += dt;
        if (p.t > .9) { this.pops.splice(i, 1); continue; }
        g.globalAlpha = Math.min(1, (.9 - p.t) * 4);
        this.text(g, p.str, SP.clamp(p.x, 60, 430), p.y - p.t * 34, p.big ? 28 : 20, C.paper, { edge: C.ink, ew: 5 });
      }
      g.globalAlpha = 1;
    }

    say(main, sub, sec, tone) { this.banner = { main, sub, t: 0, sec: sec || 1.8, tone: tone || 'red' }; }
    drawBanner(g, dt) {
      const b = this.banner;
      if (!b) { if (this.hint) this.hintBox(g); return; }
      b.t += dt; if (b.t > b.sec) { this.banner = null; return; }
      const k = Math.min(1, b.t / .14, (b.sec - b.t) / .18), y = 838, h = (b.sub ? 92 : 62) * k;
      const x0 = T.left + 2, w = T.laneX - T.left - 5;
      g.fillStyle = b.tone === 'gold' ? C.gold : b.tone === 'blue' ? C.night : C.red;
      g.fillRect(x0, y - h / 2, w, h);
      g.fillStyle = b.tone === 'gold' ? C.redDark : C.gold;
      g.fillRect(x0, y - h / 2, w, 3); g.fillRect(x0, y + h / 2 - 3, w, 3);
      if (k < .7) return;
      const col = b.tone === 'gold' ? '#6a1208' : C.paper;
      let size = 38; g.font = '800 ' + size + 'px ' + F.mincho;
      const mw = g.measureText(b.main).width; if (mw > w - 30) size *= (w - 30) / mw;
      this.text(g, b.main, T.cx, y - (b.sub ? 16 : 0), size, col, { serif: true });
      if (b.sub) this.text(g, b.sub, T.cx, y + 24, 20, col, { w: 700 });
    }
    hintBox(g) {
      const y = 822;
      g.fillStyle = 'rgba(12,18,48,.86)'; g.beginPath(); g.roundRect(56, y - 36, 378, 72, 10); g.fill();
      this.text(g, this.hint[0], T.cx, y - 14, 20, C.paper, { w: 700 });
      this.text(g, this.hint[1], T.cx, y + 15, 17, '#c3cdf3', { w: 600 });
    }

    // ---------------------------------------------------------------- 得点表示（中央上はカメラ穴を避けて空けてある）
    hud(g, G) {
      if (G.state === 'title') return;
      this.text(g, '最高 ' + nf(Math.max(this.best, G.score)), 24, 36, 18, '#c3cdf3', { align: 'left', w: 600 });
      for (let i = 0; i < Math.min(6, G.ballsLeft); i++) this.img(g, this.sp.ball, 34 + i * 24, 66, .82);
      const str = nf(this.shown); let size = 52;
      if (str.length > 10) size = 44;
      // 桁が揺れないよう、数字ごとに幅を固定して描く
      const cw = size * .6, sw = size * .3;
      let w = 0; for (const c of str) w += c === ',' ? sw : cw;
      let x = T.W / 2 - w / 2;
      const col = G.doubleT > 0 ? C.gold : C.paper;
      for (const c of str) { const q = c === ',' ? sw : cw; this.text(g, c, x + q / 2, 116, size, col); x += q; }
      if (G.doubleT > 0) {
        g.fillStyle = C.gold; g.beginPath(); g.roundRect(424, 98, 96, 36, 6); g.fill();
        this.text(g, '2倍 ' + Math.ceil(G.doubleT) + '秒', 472, 117, 19, '#5a1a06');
      }
    }
  }
  SP.Renderer = Renderer;
  SP.nf = nf;
})(typeof window !== 'undefined' ? window : globalThis);
