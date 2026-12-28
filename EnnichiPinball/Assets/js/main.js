/* main.js : 操作・画面の切り替え・全体のループ。 */
(function (root) {
  'use strict';
  const SP = root.SP, T = SP.table, A = SP.audio, C = SP.color, nf = SP.nf;
  const $ = id => document.getElementById(id);

  // ---- 端末に残す設定（使えない環境では、その回だけ有効） ----
  const store = {
    get(k, d) { try { const v = localStorage.getItem('ennichi.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('ennichi.' + k, JSON.stringify(v)); } catch (e) { /* 保存できなくても続行 */ } }
  };

  const game = new SP.Game(SP.config);
  const view = new SP.Renderer($('bg'), $('fg'), game);
  view.best = store.get('best', 0);
  A.on = store.get('sound', true); A.vibrate = store.get('vibrate', true);
  let paused = false, touchMode = root.matchMedia && root.matchMedia('(pointer: coarse)').matches;

  function resize() {
    const w = root.innerWidth, h = root.innerHeight;
    if (!w || !h) return;
    view.resize(w, h);
    document.documentElement.style.setProperty('--u', view.unit + 'px');
  }
  root.addEventListener('resize', resize);
  resize();

  // ---- 画面の切り替え ----
  const screens = ['title', 'help', 'pause', 'over'];
  function show(id) {
    screens.forEach(s => { $(s).hidden = s !== id; });
    $('pauseBtn').hidden = !!id || game.state === 'title';
    document.body.classList.toggle('playing', !id);
    const b = id && $(id).querySelector('[data-focus]');
    if (b) b.focus({ preventScroll: true });
  }
  function begin() {
    A.unlock(); paused = false; view.shown = 0; view.banner = null;
    release(); game.start(); show(null);
  }
  function pause() {
    if (paused || (game.state !== 'play' && game.state !== 'bonus')) return;
    paused = true; release(); show('pause');
  }
  function resume() { paused = false; A.unlock(); show(null); }
  function toTitle() {
    paused = false; release(); game.reset(); game.state = 'title'; view.banner = null; view.hint = null;
    $('bestTitle').textContent = nf(view.best); show('title');
  }
  let helpFrom = 'title';
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-do]'); if (!b) return;
    A.unlock();
    ({
      start: begin, resume, title: toTitle, pause,
      help() { helpFrom = paused ? 'pause' : 'title'; show('help'); },
      back() { show(helpFrom); },
      sound() { A.on = !A.on; store.set('sound', A.on); labels(); if (A.on) A.play.lane(); },
      vibrate() { A.vibrate = !A.vibrate; store.set('vibrate', A.vibrate); labels(); A.buzz(40); }
    })[b.dataset.do]();
  });
  function labels() {
    document.querySelectorAll('[data-do=sound]').forEach(b => { b.textContent = '音 ' + (A.on ? 'オン' : 'オフ'); b.setAttribute('aria-pressed', A.on); });
    document.querySelectorAll('[data-do=vibrate]').forEach(b => { b.textContent = '振動 ' + (A.vibrate ? 'オン' : 'オフ'); b.setAttribute('aria-pressed', A.vibrate); });
  }

  // ---- 操作：タッチ・マウス ----
  const PULL = 150;                       // この距離（盤面座標）引くと最大
  const pointers = new Map();             // 指ごとの役割 0:左 1:右 'pull':発射
  function release() {   // 押しっぱなしの状態をすべて解除
    pointers.clear(); keys.clear(); charging = false; game.pull = 0;
    game.flip(0, false); game.flip(1, false);
  }
  function syncFlippers() {
    const held = [false, false];
    pointers.forEach(p => { if (p.role !== 'pull') held[p.role] = true; });
    if (keys.has('L')) held[0] = true; if (keys.has('R')) held[1] = true;
    game.flip(0, held[0]); game.flip(1, held[1]);
  }
  const stage = $('stage');
  stage.addEventListener('pointerdown', e => {
    if (paused || e.target.closest('button')) return;
    e.preventDefault(); A.unlock();
    if (e.pointerType === 'touch') touchMode = true;
    const right = e.clientX > root.innerWidth / 2;
    const role = right && game.canPlunge() && !charging ? 'pull' : right ? 1 : 0;
    pointers.set(e.pointerId, { role, y0: e.clientY });
    syncFlippers();
  });
  root.addEventListener('pointermove', e => {
    const p = pointers.get(e.pointerId);
    if (p && p.role === 'pull') game.pull = SP.clamp((e.clientY - p.y0) / view.unit / PULL, 0, 1);
  });
  function up(e) {
    const p = pointers.get(e.pointerId); if (!p) return;
    pointers.delete(e.pointerId);
    if (p.role === 'pull') {
      if (e.type === 'pointerup' && game.pull > .06) game.launch(game.pull);
      game.pull = 0;
    }
    syncFlippers();
  }
  root.addEventListener('pointerup', up);
  root.addEventListener('pointercancel', up);
  root.addEventListener('contextmenu', e => e.preventDefault());

  // ---- 操作：キーボード（PC確認用） ----
  const keys = new Set(); let charging = false;
  const KEY = { ArrowLeft: 'L', KeyZ: 'L', KeyA: 'L', ArrowRight: 'R', Slash: 'R', KeyL: 'R', KeyM: 'R' };
  root.addEventListener('keydown', e => {
    if (e.repeat) { if (e.code === 'Space' && !paused && game.state === 'play') e.preventDefault(); return; }
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (!$('help').hidden) show(helpFrom); else if (paused) resume(); else pause();
      return;
    }
    if (paused || game.state === 'title' || game.state === 'over') return;
    A.unlock();
    if (KEY[e.code]) { touchMode = false; keys.add(KEY[e.code]); syncFlippers(); e.preventDefault(); }
    if (e.code === 'Space' || e.code === 'ArrowDown') { touchMode = false; if (game.canPlunge()) charging = true; e.preventDefault(); }
  });
  root.addEventListener('keyup', e => {
    if (KEY[e.code]) { keys.delete(KEY[e.code]); syncFlippers(); }
    if ((e.code === 'Space' || e.code === 'ArrowDown') && charging) { charging = false; game.launch(Math.max(.05, game.pull)); game.pull = 0; }
  });

  // ---- 出来事ごとの音と演出 ----
  const P = A.play, fl = view.flash;
  const FIRE = [C.gold, C.red, C.pink, C.teal, C.paper];
  const on = {
    bumper(d) { P.bumper(d.i); fl.bumper[d.i] = 1; view.burst(d.x, d.y, 5, [C.gold, C.paper], 240); A.buzz(12); },
    sling(d) { P.sling(); fl.sling[d.i] = 1; A.buzz(10); },
    flip() { P.flip(); },
    wall(d) { P.wall(d.p); },
    spin() { P.spin(); },
    lane(d) { P.lane(d.again); fl.lane[d.i] = 1; },
    lanesAll(d) { P.bank(); fl.lane = [1.8, 1.8, 1.8]; view.say('夏祭り 完成', 'ボーナス×' + d.mult + '　スロット1回', 1.6, 'blue'); },
    target(d) { P.target(); fl[d.bank][d.i] = 1; A.buzz(12); },
    bank(d) {
      P.bank(); fl[d.bank] = [2, 2, 2];
      if (d.bank === 'bankL') view.say('大当り 完成', 'スロット1回', 1.5, 'blue');
      else view.say('福 完成', 'ボールセーブ', 1.5, 'blue');
    },
    hole() { P.hole(); fl.hole = 1.4; A.buzz(25); },
    kick() { P.kick(); fl.hole = 1; A.buzz(20); },
    launch(d) { P.launch(d.power); view.hint = null; A.buzz(18); },
    points(d) { view.pop('+' + nf(d.v), d.x, d.y, d.v >= 3000); },
    slotStart() { P.start(); },
    reelStop(d) { P.stop(d.i); },
    reach() { P.reach(); view.say('リーチ！', null, 1.0); },
    slotMiss() { P.miss(); },
    slotWin(d) {
      const c = SP.config, m = {
        seven: ['七 揃い', 'ジャックポット ' + nf(d.v) + '　球が1つ増えます'],
        hanabi: ['花火 揃い', 'マルチボール'],
        daruma: ['だるま 揃い', 'ボールセーブ ' + c.darumaSaveSec + '秒'],
        suzu: ['鈴 揃い', '得点2倍 ' + c.suzuSec + '秒'],
        kingyo: ['金魚 揃い', '+' + nf(d.v)]
      }[d.win];
      P.win(d.win); view.say(m[0], m[1], d.win === 'seven' ? 3.2 : 2.1, d.win === 'seven' ? 'gold' : 'red');
      const n = d.win === 'seven' ? 6 : d.win === 'hanabi' ? 5 : 2;
      for (let i = 0; i < n; i++) setTimeout(() => view.burst(90 + Math.random() * 310, 260 + Math.random() * 260, 30, FIRE, 330), i * 190);
      if (d.win === 'seven') view.shake = .7;
      A.buzz(d.win === 'seven' ? [60, 40, 60, 40, 160] : [40, 40, 60]);
    },
    saved() { P.saved(); view.say('ボールセーブ', 'もう一度打ち出します', 1.3, 'blue'); },
    drain() { P.drain(); A.buzz(30); },
    bonus(d) { P.bonus(); view.say('ボーナス ' + nf(d.v), d.hits + '回 × 100 × ' + d.mult, 2.0, 'blue'); },
    ballReady() {
      view.hint = touchMode ? ['画面の右側を下に引いて、離すと発射', '左右のタップでフリッパー']
                            : ['スペースキーを長押しして、離すと発射', '← → キーでフリッパー'];
    },
    over(d) {
      P.over(); release();
      const best = d.score > view.best;
      if (best) { view.best = d.score; store.set('best', d.score); }
      $('overScore').textContent = nf(d.score);
      $('overBest').textContent = best ? '最高得点を更新しました' : '最高 ' + nf(view.best);
      show('over');
    }
  };
  game.on((type, data) => { if (on[type]) on[type](data); });

  // ---- 遊び方の表（絵柄は盤面と同じ図形を使う） ----
  $('pay').innerHTML = Object.keys(SP.symbols).map(id =>
    '<li><canvas data-sym="' + id + '" width="96" height="96" aria-hidden="true"></canvas><b>' + SP.symbols[id].name + '</b><span>' + SP.symbols[id].effect + '</span></li>').join('');
  document.querySelectorAll('[data-sym]').forEach(c => {
    const g = c.getContext('2d'); g.scale(.92, .92); g.translate(52, 52); SP.symbolArt[c.dataset.sym](g);
  });

  // ---- ループ ----
  let last = 0, slow = 0, lastPos = 0;
  function tick(now) {
    root.requestAnimationFrame(tick);
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    if (paused || document.hidden) return;
    if (charging) game.pull = Math.min(1, game.pull + dt / 1.1);
    game.update(dt);
    if (game.slot.spinning) {
      const p = Math.floor(game.slot.reels[2].pos);
      if (p !== lastPos) { lastPos = p; P.tick(); }
    }
    view.frame(dt);
    // 描画が重い端末では解像度を下げる
    slow = dt > .024 ? slow + 1 : Math.max(0, slow - 2);
    if (slow > 90 && view.quality > 1.25) { view.quality -= .375; slow = 0; resize(); }
  }

  // ---- アプリの切り替え時は自動で一時停止（MainActivity.cs からも呼ばれる） ----
  root.EnnichiApp = { pause() { pause(); A.sleep(); }, resume() { A.wake(); } };
  document.addEventListener('visibilitychange', () => { document.hidden ? root.EnnichiApp.pause() : root.EnnichiApp.resume(); });

  SP.app = { game, view, store };         // 動作確認用
  labels();
  $('bestTitle').textContent = nf(view.best);
  show('title');
  root.requestAnimationFrame(tick);
})(window);
