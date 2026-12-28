/* audio.js : 効果音。音声ファイルは使わず、その場で合成します。 */
(function (root) {
  'use strict';
  const SP = root.SP = root.SP || {};

  const A = SP.audio = { on: true, vibrate: true, ctx: null, last: {} };

  /* 最初に画面へ触れたときに呼ぶ（それまで音を出せないため） */
  A.unlock = function () {
    if (!A.ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return;
      try { A.ctx = new AC(); } catch (e) { return; }
      const c = A.ctx;
      A.out = c.createGain(); A.out.gain.value = .55;
      const comp = c.createDynamicsCompressor();
      A.out.connect(comp); comp.connect(c.destination);
      const n = c.createBuffer(1, c.sampleRate * .5, c.sampleRate), d = n.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      A.noiseBuf = n;
    }
    if (A.ctx.state === 'suspended') A.ctx.resume();
  };
  A.sleep = function () { if (A.ctx && A.ctx.state === 'running') A.ctx.suspend(); };
  A.wake = function () { if (A.ctx && A.ctx.state === 'suspended') A.ctx.resume(); };

  function ready(key, gap) {
    if (!A.on || !A.ctx || A.ctx.state !== 'running') return false;
    const t = A.ctx.currentTime;
    if (key && t - (A.last[key] || -1) < gap) return false;
    if (key) A.last[key] = t;
    return true;
  }
  function tone(f0, f1, dur, type, vol, delay) {
    const c = A.ctx, t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .004);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(A.out); o.start(t); o.stop(t + dur + .02);
  }
  function noise(freq, q, dur, vol, delay) {
    const c = A.ctx, t = c.currentTime + (delay || 0), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = A.noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(A.out); s.start(t); s.stop(t + dur + .02);
  }
  const taiko = (vol, pitch, d) => { tone(190 * pitch, 58 * pitch, .26, 'sine', vol, d); noise(900, .8, .04, vol * .5, d); };
  const pluck = (f, vol, d) => { tone(f, f, .32, 'triangle', vol, d); tone(f * 2.01, f * 2, .12, 'square', vol * .14, d); };
  const bell = (f, vol, d) => { tone(f, f, .7, 'sine', vol, d); tone(f * 2.76, f * 2.76, .35, 'sine', vol * .4, d); };
  const PENTA = [329.6, 370, 440, 493.9, 587.3, 659.3, 740, 880, 987.8, 1174.7];   // 祭囃子ふうの音階

  A.play = {
    bumper(i) { if (ready('bumper', .03)) taiko(.75, [1, 1.18, .86][i] || 1); },
    sling() { if (ready('sling', .04)) { noise(1700, 1.2, .06, .5); tone(320, 180, .08, 'triangle', .35); } },
    flip() { if (ready('flip', .02)) { noise(700, 1, .035, .5); tone(120, 70, .06, 'sine', .4); } },
    wall(p) { if (ready('wall', .07)) noise(2600, 2, .025, Math.min(.18, p / 6000)); },
    spin() { if (ready('spin', .03)) tone(1500, 1300, .03, 'square', .06); },
    lane(again) { if (ready()) bell(again ? 740 : 988, .28); },
    target() { if (ready()) { tone(980, 860, .07, 'square', .16); noise(1500, 4, .05, .4); } },
    bank() { if (ready()) [4, 6, 7, 9].forEach((n, i) => pluck(PENTA[n], .32, i * .07)); },
    hole() { if (ready()) { tone(420, 90, .3, 'sine', .45); taiko(.5, .8, .08); } },
    kick() { if (ready()) { noise(500, .7, .12, .6); tone(110, 330, .12, 'sine', .4); } },
    launch(p) { if (ready()) { noise(600 + 900 * p, .8, .28, .3 + .3 * p); tone(150, 420 + 500 * p, .22, 'sine', .25); } },
    tick() { if (ready('tick', .045)) tone(720, 640, .022, 'square', .045); },
    start() { if (ready()) [0, 2, 4].forEach((n, i) => pluck(PENTA[n], .2, i * .05)); },
    stop(i) { if (ready()) { tone(560 + i * 120, 380, .09, 'square', .2); taiko(.4, 1.1); } },
    reach() { if (ready()) for (let i = 0; i < 9; i++) pluck(PENTA[3 + (i % 3) * 2], .16 + i * .012, i * .13); },
    miss() { if (ready()) tone(300, 190, .22, 'triangle', .22); },
    win(kind) {
      if (!ready()) return;
      const seq = kind === 'seven'
        ? [4, 5, 7, 9, 7, 9, 5, 7, 9, 9, 8, 9, 7, 9, 9] : [2, 4, 5, 7, 5, 7, 9];
      seq.forEach((n, i) => pluck(PENTA[n], .36, i * .1));
      for (let i = 0; i < seq.length; i += 2) taiko(.55, i % 4 ? 1.2 : .9, i * .1);
      if (kind === 'hanabi') for (let i = 0; i < 3; i++) { tone(500, 1500, .3, 'sine', .1, i * .28); noise(420, .5, .5, .6, .3 + i * .28); }
      if (kind === 'suzu') for (let i = 0; i < 5; i++) bell(1760, .2, i * .14);
    },
    saved() { if (ready()) [5, 7].forEach((n, i) => bell(PENTA[n], .25, i * .1)); },
    drain() { if (ready()) tone(330, 70, .55, 'triangle', .4); },
    bonus() { if (ready()) for (let i = 0; i < 6; i++) pluck(PENTA[i + 2], .2, i * .08); },
    over() { if (ready()) [7, 5, 4, 2, 0].forEach((n, i) => pluck(PENTA[n], .34, i * .19)); }
  };

  A.buzz = function (ms) {
    if (A.vibrate && root.navigator && root.navigator.vibrate) {
      try { root.navigator.vibrate(ms); } catch (e) { /* 対応していない端末では何もしない */ }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
