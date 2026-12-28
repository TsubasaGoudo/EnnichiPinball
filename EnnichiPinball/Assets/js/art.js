/* art.js : 絵柄・提灯・球などを図形で描いて、使い回せる部品にします（画像ファイルは使いません）。 */
(function (root) {
  'use strict';
  const SP = root.SP = root.SP || {};
  const C = SP.color = {
    ink: '#0c1230', night: '#16204d', indigo: '#26397c', wave: '#3b54a6',
    red: '#e23c2a', redDark: '#9c1f1c', gold: '#f3bb3d', goldDark: '#a86f14',
    paper: '#fff1d6', teal: '#35b3a4', pink: '#ff8fa8'
  };
  SP.font = {
    mincho: '"Yu Mincho","Hiragino Mincho ProN","Noto Serif CJK JP","Noto Serif JP",serif',
    gothic: '"Yu Gothic UI","Hiragino Sans","Noto Sans CJK JP","Noto Sans JP",sans-serif'
  };
  const TAU = Math.PI * 2;

  function dot(g, x, y, r, fill) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill(); }
  function ell(g, x, y, rx, ry, rot, fill) { g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, TAU); g.fillStyle = fill; g.fill(); }
  function poly(g, pts, fill, stroke, w) {
    g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath();
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = w; g.lineJoin = 'round'; g.stroke(); }
    if (fill) { g.fillStyle = fill; g.fill(); }
  }

  /* それぞれ 100x100 の枠の中央 (0,0) を基準に描く */
  const symbolArt = {
    seven(g) {
      const p = [[-32, -40], [34, -40], [34, -22], [4, 42], [-20, 42], [8, -18], [-14, -18], [-14, -8], [-32, -8]];
      poly(g, p, C.red, C.goldDark, 13);
      poly(g, p, C.red, C.gold, 7);
      poly(g, p, C.red);
      g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(-28, -36, 58, 6);
    },
    hanabi(g) {
      const cols = [C.red, C.gold, C.teal, C.pink];
      for (let ring = 0; ring < 3; ring++) {
        const n = [8, 12, 16][ring], r0 = [6, 19, 31][ring], r1 = [15, 28, 43][ring];
        for (let i = 0; i < n; i++) {
          const a = (i + ring * 0.5) / n * TAU, c = cols[(i + ring) % 4];
          g.strokeStyle = c; g.lineWidth = 3.4; g.lineCap = 'round';
          g.beginPath(); g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); g.stroke();
          if (ring === 2) dot(g, Math.cos(a) * 45, Math.sin(a) * 45, 2.8, c);
        }
      }
      dot(g, 0, 0, 5, C.red);
    },
    daruma(g) {
      ell(g, 0, 4, 41, 41, 0, C.redDark); ell(g, 0, 2, 40, 40, 0, C.red);
      ell(g, 0, -8, 27, 22, 0, C.paper);
      g.strokeStyle = '#241512'; g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-22, -19); g.quadraticCurveTo(-12, -28, -4, -18); g.stroke();
      g.beginPath(); g.moveTo(22, -19); g.quadraticCurveTo(12, -28, 4, -18); g.stroke();
      dot(g, -11, -8, 6, '#fff'); dot(g, 11, -8, 6, '#fff'); dot(g, -10, -8, 3.4, '#241512'); dot(g, 10, -8, 3.4, '#241512');
      g.lineWidth = 3; g.beginPath(); g.moveTo(-7, 6); g.quadraticCurveTo(0, 2, 7, 6); g.stroke();
      g.strokeStyle = C.gold; g.lineWidth = 4;
      g.beginPath(); g.arc(-24, 24, 9, -0.4, 1.9); g.stroke(); g.beginPath(); g.arc(24, 24, 9, 1.25, 3.5); g.stroke();
      g.beginPath(); g.moveTo(0, 21); g.lineTo(0, 37); g.moveTo(-7, 27); g.lineTo(7, 27); g.stroke();
    },
    suzu(g) {
      g.strokeStyle = C.red; g.lineWidth = 8; g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, -30); g.quadraticCurveTo(-26, -52, -28, -32); g.quadraticCurveTo(-18, -26, 0, -30); g.stroke();
      g.beginPath(); g.moveTo(0, -30); g.quadraticCurveTo(26, -52, 28, -32); g.quadraticCurveTo(18, -26, 0, -30); g.stroke();
      dot(g, 0, 8, 35, C.goldDark); dot(g, 0, 6, 34, C.gold);
      ell(g, -12, -8, 11, 7, -0.6, 'rgba(255,255,255,.6)');
      g.strokeStyle = C.goldDark; g.lineWidth = 4;
      g.beginPath(); g.moveTo(-33, 6); g.quadraticCurveTo(0, 16, 33, 6); g.stroke();
      dot(g, -14, 22, 5, '#4a2d06'); dot(g, 14, 22, 5, '#4a2d06');
      g.strokeStyle = '#4a2d06'; g.lineWidth = 5; g.beginPath(); g.moveTo(-14, 22); g.lineTo(14, 22); g.stroke();
    },
    kingyo(g) {
      g.save(); g.rotate(-0.35);
      g.fillStyle = '#ff7a4d';
      g.beginPath(); g.moveTo(10, 0); g.bezierCurveTo(26, -34, 50, -34, 46, -16); g.quadraticCurveTo(34, -4, 46, 2);
      g.quadraticCurveTo(52, 28, 34, 26); g.quadraticCurveTo(20, 18, 10, 0); g.fill();
      g.beginPath(); g.moveTo(-10, -18); g.quadraticCurveTo(2, -40, 16, -26); g.lineTo(10, -10); g.fill();
      g.beginPath(); g.moveTo(-8, 16); g.quadraticCurveTo(0, 36, 12, 30); g.lineTo(8, 12); g.fill();
      ell(g, -12, 0, 32, 21, 0, C.red);
      ell(g, -14, 9, 24, 10, 0, C.paper);
      g.strokeStyle = C.redDark; g.lineWidth = 2.5;
      for (const x of [-6, 4]) { g.beginPath(); g.arc(x, -3, 7, -1.2, 1.2); g.stroke(); }
      dot(g, -31, -5, 6, '#fff'); dot(g, -32, -5, 3.4, '#241512');
      g.restore();
    }
  };
  SP.symbolArt = symbolArt;

  function sprite(size, k, draw) {
    const c = document.createElement('canvas');
    c.width = c.height = Math.max(2, Math.ceil(size * k));
    const g = c.getContext('2d');
    g.scale(k, k); g.translate(size / 2, size / 2);
    draw(g);
    c.size = size;
    return c;
  }

  function lantern(g, r, lit) {
    const body = g.createRadialGradient(0, 2, 2, 0, 0, r);
    if (lit) { body.addColorStop(0, '#fffbe0'); body.addColorStop(.5, '#ffd15c'); body.addColorStop(1, '#ff6a3a'); }
    else { body.addColorStop(0, '#ff8a55'); body.addColorStop(.55, C.red); body.addColorStop(1, '#a8231d'); }
    dot(g, 0, 0, r, body);
    g.save(); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.clip();
    g.strokeStyle = lit ? 'rgba(160,60,10,.45)' : 'rgba(70,8,8,.5)'; g.lineWidth = 1.4;
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.ellipse(0, i * r * .34, r * 1.05, r * .16, 0, 0, Math.PI); g.stroke(); }
    g.fillStyle = '#1a1420'; g.fillRect(-r, -r, r * 2, r * .2); g.fillRect(-r, r * .8, r * 2, r * .2);
    g.fillStyle = C.gold; g.fillRect(-r, -r * .82, r * 2, 2); g.fillRect(-r, r * .76, r * 2, 2);
    g.restore();
    g.font = '800 ' + r * 1.0 + 'px ' + SP.font.mincho; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = lit ? '#7a1408' : C.paper; g.fillText('祭', 0, r * .05);
  }

  /* 画面の倍率 k に合わせて部品を作り直す */
  SP.makeSprites = function (k) {
    const s = { sym: {} };
    for (const id in symbolArt) s.sym[id] = sprite(56, k, g => { g.scale(.52, .52); symbolArt[id](g); });
    s.lantern = sprite(64, k, g => lantern(g, 28, false));
    s.lanternLit = sprite(64, k, g => lantern(g, 28, true));
    s.lampOn = sprite(26, k, g => lantern(g, 9, true));
    s.lampOff = sprite(26, k, g => { dot(g, 0, 0, 9, '#4a2a2c'); g.strokeStyle = '#7a4a3a'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, 9, 0, TAU); g.stroke(); });
    s.ball = sprite(26, k, g => {
      const r = 11, b = g.createRadialGradient(-4, -5, 1, 0, 0, r);
      b.addColorStop(0, '#fff'); b.addColorStop(.35, '#dfe6f2'); b.addColorStop(.75, '#8b97b4'); b.addColorStop(1, '#4a5474');
      dot(g, 0, 0, r, b); ell(g, -4, -5, 3.2, 2.2, -.7, '#fff');
    });
    s.glow = sprite(160, k * .5, g => {
      const b = g.createRadialGradient(0, 0, 4, 0, 0, 80);
      b.addColorStop(0, 'rgba(255,214,120,.85)'); b.addColorStop(.35, 'rgba(255,150,70,.32)'); b.addColorStop(1, 'rgba(255,120,60,0)');
      g.fillStyle = b; g.fillRect(-80, -80, 160, 160);
    });
    s.wheel = sprite(48, k, g => {
      const cols = [C.red, C.paper, C.teal, C.gold];
      for (let i = 0; i < 4; i++) {
        g.save(); g.rotate(i * Math.PI / 2);
        g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -21); g.quadraticCurveTo(17, -19, 15, -4); g.closePath(); g.fillStyle = cols[i]; g.fill();
        g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -21); g.lineTo(7, -9); g.closePath(); g.fillStyle = 'rgba(0,0,0,.2)'; g.fill();
        g.restore();
      }
      dot(g, 0, 0, 3.5, C.gold);
    });
    return s;
  };
  SP.draw = { dot, ell, poly };
})(typeof window !== 'undefined' ? window : globalThis);
