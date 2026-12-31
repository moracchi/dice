/* =========================================================
   すごろく サイコロ
   - 3Dサイコロ / タップ＆シェイク / 出目ごとの演出＆効果音
   - ずんだもんの声（VOICEVOX:ずんだもん。voice/ フォルダ）
   ========================================================= */
(() => {
  'use strict';

  /* 端末への保存（プライベートブラウズなどで使えなくても 止まらないように） */
  const store = {
    get(k) { try { return localStorage.getItem('dice.' + k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem('dice.' + k, v); } catch (e) { } }
  };

  /* ---------------------------------------------------------
     1. 出目ごとのテーマ（色・メッセージ・音・演出）
  --------------------------------------------------------- */
  const THEMES = {
    1: {
      msg: 'ちいさく いっぽ！',
      accent: '#7fe3ff', bgA: '#1f6fd0', bgB: '#102c56', pip: '#1a6fc4',
      effect: 'bubbles',
      vibe: [25],
      notes: [
        { f: 392, at: 0.00, d: 0.14, type: 'triangle', g: 0.22 },
        { f: 587, at: 0.10, d: 0.34, type: 'triangle', g: 0.24, glide: 660 }
      ]
    },
    2: {
      msg: 'ふたつで ぴょんぴょん！',
      accent: '#8bf6a8', bgA: '#1a9e63', bgB: '#0f3d2d',
      pip: '#159158',
      effect: 'twins',
      vibe: [25, 60, 25],
      notes: [
        { f: 523, at: 0.00, d: 0.13, type: 'triangle', g: 0.22 },
        { f: 659, at: 0.12, d: 0.30, type: 'triangle', g: 0.24 }
      ]
    },
    3: {
      msg: 'さんかく くるくる！',
      accent: '#ffd95e', bgA: '#e08a12', bgB: '#5a3105',
      pip: '#d98218',
      effect: 'triangles',
      vibe: [25, 50, 25, 50, 25],
      notes: [
        { f: 523, at: 0.00, d: 0.11, type: 'triangle', g: 0.2 },
        { f: 659, at: 0.10, d: 0.11, type: 'triangle', g: 0.21 },
        { f: 784, at: 0.20, d: 0.32, type: 'triangle', g: 0.24 }
      ]
    },
    4: {
      msg: 'よつばで ラッキー！',
      accent: '#ff9ad5', bgA: '#d2377f', bgB: '#4d0f30',
      pip: '#cc3d80',
      effect: 'petals',
      vibe: [30, 50, 30, 50, 30, 50, 30],
      notes: [
        { f: 523, at: 0.00, d: 0.10, type: 'triangle', g: 0.2 },
        { f: 659, at: 0.09, d: 0.10, type: 'triangle', g: 0.21 },
        { f: 784, at: 0.18, d: 0.10, type: 'triangle', g: 0.22 },
        { f: 1046, at: 0.27, d: 0.38, type: 'triangle', g: 0.26 }
      ]
    },
    5: {
      msg: 'ゴー！ゴー！ ファイブ！',
      accent: '#c9a4ff', bgA: '#6f34d8', bgB: '#2b0f5e',
      pip: '#7038d6',
      effect: 'starburst',
      vibe: [40, 40, 40, 40, 90],
      notes: [
        { f: 659, at: 0.00, d: 0.09, type: 'square', g: 0.14 },
        { f: 784, at: 0.08, d: 0.09, type: 'square', g: 0.15 },
        { f: 880, at: 0.16, d: 0.09, type: 'square', g: 0.16 },
        { f: 1046, at: 0.24, d: 0.09, type: 'square', g: 0.17 },
        { f: 1318, at: 0.32, d: 0.46, type: 'triangle', g: 0.26 }
      ]
    },
    6: {
      msg: 'やったー！ だいばくはつ！',
      accent: '#ffe14d', bgA: '#ff4d6d', bgB: '#5c0d3a',
      pip: '#e03a5c',
      effect: 'fireworks',
      vibe: [60, 70, 60, 70, 200],
      notes: [
        { f: 784, at: 0.00, d: 0.12, type: 'sawtooth', g: 0.14 },
        { f: 784, at: 0.14, d: 0.10, type: 'sawtooth', g: 0.14 },
        { f: 784, at: 0.25, d: 0.13, type: 'sawtooth', g: 0.15 },
        { f: 1046, at: 0.40, d: 0.55, type: 'sawtooth', g: 0.17 },
        { f: 1318, at: 0.40, d: 0.55, type: 'triangle', g: 0.12 },
        { f: 1568, at: 0.58, d: 0.70, type: 'triangle', g: 0.20 },
        { f: 2093, at: 0.72, d: 0.50, type: 'triangle', g: 0.10 }
      ]
    }
  };

  /* --- 調整しやすい数値はここにまとめてあります --- */
  const CHARGE_MAX = 1300;   // 長押しでMAXになるまでの時間(ms)
  const TAP_MIN = 170;       // これより短い長押しは「ふつうのタップ」扱い(ms)
  const TAP_POWER = 0.3;     // ふつうのタップのときの強さ(0〜1)
  const COUNT_START = 0.85;  // 声なしのとき：「ピッ」を数えはじめる時間(秒)
  const COUNT_GAP = 0.23;    // 声なしのとき：「ピッ」の間隔(秒)
  const VOICE_GAP = 0.42;    // 声ありのとき：「いち、に、さん」の間隔(秒)

  /* にじいろサイコロ（レア演出）が出る確率。1/30 = 約3.3% */
  const RAINBOW_CHANCE = 1 / 30;
  /* そのほかのレアなサイコロ。どれも見ためだけで、出る目の確率は変わらない */
  const MOCHI_CHANCE = 1 / 14;  // ずんだもち サイコロ
  const GIANT_CHANCE = 1 / 14;  // きょだい サイコロ
  const FAKE_CHANCE = 1 / 7;    // 「…と、みせかけて〜！」（小さい目 → 大きい目 にだけ転ぶ）
  const HAPPENING_CHANCE = 1 / 5; // ハプニングじどう「ときどき」のとき
  const RAINBOW = {
    msg: 'にじいろ ボーナス！ もういちど ふれるよ！',
    vibe: [70, 50, 70, 50, 70, 50, 260]
  };

  /* ---------------------------------------------------------
     2. 効果音（Web Audio APIで生成 : 音声ファイル不要）
  --------------------------------------------------------- */
  const Sound = {
    ctx: null, master: null, noiseBuf: null, fxBus: null, _charge: null,
    muted: store.get('sound') === 'off',

    init() {
      if (this.ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.85;
        this.master.connect(this.ctx.destination);
        const len = this.ctx.sampleRate * 1.2;
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        Voice.attach(this.ctx);
      } catch (e) { this.ctx = null; }
    },

    unlock() {
      this.init();
      if (this.ctx && this.ctx.state !== 'running') this.ctx.resume();
    },

    get t() { return this.ctx ? this.ctx.currentTime : 0; },
    get on() { return !!this.ctx && !this.muted; },

    tone({ f, at = 0, d = 0.2, type = 'sine', g = 0.2, glide = null, bus = null }) {
      if (!this.on) return;
      const t0 = this.t + at;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f, t0);
      if (glide) osc.frequency.exponentialRampToValueAtTime(glide, t0 + d * 0.85);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(g, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
      osc.connect(gain); gain.connect(bus || this.master);
      osc.start(t0); osc.stop(t0 + d + 0.05);
    },

    noise({ at = 0, d = 0.06, g = 0.15, f = 1400, f2 = null, q = 1.2, bus = null }) {
      if (!this.on) return;
      const t0 = this.t + at;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.playbackRate.value = 0.8 + Math.random() * 0.5;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.Q.value = q;
      filt.frequency.setValueAtTime(f, t0);
      if (f2) filt.frequency.exponentialRampToValueAtTime(f2, t0 + d);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(g, t0 + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
      src.connect(filt); filt.connect(gain); gain.connect(bus || this.master);
      src.start(t0, Math.random() * 0.4); src.stop(t0 + d + 0.05);
    },

    /* お祝いの音をまとめて流すバス。ころがし直すと前の音は消える */
    newFxBus() {
      if (!this.ctx) return;
      const old = this.fxBus;
      if (old) {
        try {
          old.gain.setTargetAtTime(0.0001, this.t, 0.02);
          setTimeout(() => { try { old.disconnect(); } catch (e) { } }, 500);
        } catch (e) { }
      }
      this.fxBus = this.ctx.createGain();
      this.fxBus.connect(this.master);
    },

    /* カラカラ…とサイコロが転がる音 */
    rattle(sec) {
      if (!this.on) return;
      this.noise({ at: 0, d: 0.28, g: 0.1, f: 500, f2: 2600, q: 0.7 }); // シュッ
      const n = Math.round(sec * 15);
      for (let i = 0; i < n; i++) {
        const p = i / n;
        this.noise({
          at: p * sec * 0.94 + Math.random() * 0.02,
          d: 0.035,
          g: 0.13 * (1 - p * 0.55),
          f: 900 + Math.random() * 1800,
          q: 3
        });
      }
    },

    /* 着地のコツン */
    land(power = 1) {
      if (!this.on) return;
      const t0 = this.t;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(200 * power, t0);
      osc.frequency.exponentialRampToValueAtTime(58, t0 + 0.16);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.35 * power, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2);
      osc.connect(gain); gain.connect(this.master);
      osc.start(t0); osc.stop(t0 + 0.26);
      this.noise({ d: 0.05, g: 0.1 * power, f: 320, q: 1 });
    },

    /* 出目ごとのジングル */
    jingle(theme) {
      if (!this.on) return;
      const bus = this.fxBus;
      theme.notes.forEach(n => this.tone(Object.assign({ bus }, n)));
      if (theme.effect === 'fireworks') {
        // 打ち上げ花火のドーン＋キラキラ
        for (let i = 0; i < 3; i++) {
          this.noise({ at: 0.35 + i * 0.22, d: 0.4, g: 0.16, f: 260, f2: 70, q: 0.6, bus });
        }
        [1568, 1760, 2093, 2637].forEach((f, i) =>
          this.tone({ f, at: 0.85 + i * 0.07, d: 0.3, type: 'sine', g: 0.09, bus }));
      }
      if (theme.effect === 'starburst') {
        [1318, 1568, 2093].forEach((f, i) =>
          this.tone({ f, at: 0.5 + i * 0.06, d: 0.26, type: 'sine', g: 0.07, bus }));
      }
    },

    /* 出た目のぶんだけ「ピッ、ピッ…」と数える（最後にポン） */
    count(n, sparkle, start, gap) {
      if (!this.on) return;
      const bus = this.fxBus;
      const SEMI = [0, 2, 4, 5, 7, 9];
      for (let i = 0; i < n; i++) {
        const f = 523.25 * Math.pow(2, SEMI[i] / 12);
        const at = start + i * gap;
        this.tone({ f, at, d: 0.13, type: 'sine', g: 0.24, bus });
        if (sparkle) this.tone({ f: f * 2, at, d: 0.1, type: 'triangle', g: 0.08, bus });
      }
      this.tone({
        f: 1046.5, at: start + n * gap,
        d: 0.36, type: 'triangle', g: 0.26, bus
      });
    },

    /* 長押しチャージ中の「キュイイイィ…」 */
    chargeOn() {
      if (!this.on) return;
      this.chargeOff();
      const t0 = this.t;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190, t0);
      osc.frequency.linearRampToValueAtTime(1150, t0 + CHARGE_MAX / 1000);
      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(13, t0);
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.setValueAtTime(0, t0);
      lfoGain.gain.linearRampToValueAtTime(55, t0 + CHARGE_MAX / 1000);
      lfo.connect(lfoGain); lfoGain.connect(osc.frequency);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.15, t0 + 0.12);
      osc.connect(gain); gain.connect(this.master);
      osc.start(t0); lfo.start(t0);
      this._charge = { osc, lfo, gain };
    },

    chargeOff() {
      const c = this._charge;
      if (!c) return;
      this._charge = null;
      try {
        const t0 = this.t;
        c.gain.gain.cancelScheduledValues(t0);
        c.gain.gain.setValueAtTime(Math.max(0.0001, c.gain.gain.value), t0);
        c.gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.06);
        c.osc.stop(t0 + 0.1); c.lfo.stop(t0 + 0.1);
      } catch (e) { }
    },

    /* チャージが満タンになった合図 */
    ding() {
      if (!this.on) return;
      this.tone({ f: 1568, d: 0.2, type: 'sine', g: 0.18 });
      this.tone({ f: 2093, at: 0.06, d: 0.22, type: 'sine', g: 0.12 });
    },

    /* にじいろサイコロが転がっている間のきらめき */
    rainbowRoll(sec) {
      if (!this.on) return;
      const steps = 16;
      for (let i = 0; i < steps; i++) {
        this.tone({
          f: 660 * Math.pow(2, (i % 8) / 8) * (1 + i / 26),
          at: i * (sec / steps), d: 0.15, type: 'sine', g: 0.055
        });
      }
    },

    /* にじいろ当たりの瞬間 */
    rainbowHit() {
      if (!this.on) return;
      const bus = this.fxBus;
      [523, 659, 784, 1046, 1318, 1568, 2093].forEach((f, i) =>
        this.tone({ f, at: i * 0.055, d: 0.55, type: 'sine', g: 0.13, bus }));
      this.noise({ d: 0.55, g: 0.13, f: 3200, f2: 700, q: 0.8, bus });
    },

    /* もちサイコロの「ぼよん」 */
    boing(p) {
      this.tone({ f: 150, d: 0.32, type: 'sine', g: 0.34 * p + 0.06, glide: 430 });
      this.noise({ d: 0.09, g: 0.09 * p, f: 700, f2: 250, q: 0.8 });
    },

    /* きょだいサイコロの「ズシーン」 */
    quake(p) {
      this.tone({ f: 110, d: 0.7, type: 'sine', g: 0.55 * p, glide: 34 });
      this.noise({ d: 0.6, g: 0.3 * p, f: 240, f2: 60, q: 0.5 });
    },

    /* コマが ぴょんと はねる */
    hop() { this.tone({ f: 420, d: 0.12, type: 'sine', g: 0.1, glide: 880 }); },

    /* カードを ひく・めくる */
    flip() {
      this.noise({ d: 0.16, g: 0.16, f: 900, f2: 4200, q: 0.8 });
      this.tone({ f: 1318, at: 0.12, d: 0.3, type: 'triangle', g: 0.14 });
    },

    drum(sec) {
      const n = Math.round(sec * 22);
      for (let i = 0; i < n; i++) this.noise({ at: i * sec / n, d: 0.05, g: 0.04 + 0.09 * i / n, f: 210, q: 1 });
    },

    fanfare() {
      [784, 1046, 1318, 1568].forEach((f, i) =>
        this.tone({ f, at: i * 0.08, d: 0.3, type: 'square', g: 0.07 }));
    },

    sad() { this.tone({ f: 420, d: 0.55, type: 'triangle', g: 0.16, glide: 170 }); },

    click() {
      if (!this.on) return;
      this.tone({ f: 880, d: 0.07, type: 'triangle', g: 0.16 });
    }
  };

  /* ---------------------------------------------------------
     2.5 ずんだもんの声
     voice/voice.mp3 に全部のセリフが1本で入っていて、
     voice/voice.js の表（はじまり・長さ・字幕）を見て 切り出して鳴らす。
     声が読みこめなくても、字幕と効果音だけで そのまま遊べる
  --------------------------------------------------------- */
  const LINES = window.ZUNDA || {};
  const Voice = {
    on: store.get('voice') !== 'off',
    buf: null, raw: null, shift: 0, ctx: null, bus: null, ana: null, wave: null,
    live: [], endAt: 0,

    get ready() { return Sound.on && this.on && !!this.buf; },

    load() {
      if (!window.ZUNDA || !window.fetch) return;
      fetch('voice/voice.mp3?v=' + window.ZUNDA_V)
        .then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); })
        .then(raw => {
          this.raw = raw;
          const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
          let oc = null;
          try { oc = new OC(1, 1, 24000); } catch (e) { }
          this.decode(oc || this.ctx);
        })
        .catch(() => { });
    },

    decode(ctx) {
      if (!ctx || !this.raw || this.buf) return;
      const done = buf => { this.locate(buf); this.buf = buf; this.raw = null; };
      const fail = () => { if (ctx !== this.ctx) this.decode(this.ctx); };
      try {
        const p = ctx.decodeAudioData(this.raw.slice(0), done, fail);
        if (p && p.catch) p.catch(() => { });
      } catch (e) { fail(); }
    },

    /* MP3は端末によって先頭が少しずれるので、0.1秒の位置に入れた目印の音を探して直す */
    locate(buf) {
      const d = buf.getChannelData(0), end = Math.min(d.length, buf.sampleRate * 0.35);
      for (let i = 0; i < end; i++) {
        if (Math.abs(d[i]) > 0.25) { this.shift = i / buf.sampleRate - 0.1; return; }
      }
    },

    attach(ctx) {
      this.ctx = ctx;
      this.ana = ctx.createAnalyser();
      this.ana.fftSize = 512;
      this.wave = new Uint8Array(512);
      this.bus = ctx.createGain();
      this.bus.gain.value = 1.25;
      this.bus.connect(this.ana);
      this.ana.connect(ctx.destination);
      this.decode(ctx);
    },

    play(key, at = 0) {
      const v = LINES[key];
      if (!this.ready || !v) return;
      const t0 = this.ctx.currentTime + at;
      const src = this.ctx.createBufferSource();
      src.buffer = this.buf;
      src.connect(this.bus);
      src.start(t0, Math.max(0, v[0] + this.shift), v[1]);
      this.live.push(src);
      src.onended = () => { this.live = this.live.filter(s => s !== src); };
      // しゃべっている間は 効果音を小さくする
      const g = Sound.master.gain;
      g.setTargetAtTime(0.42, t0, 0.03);
      g.setTargetAtTime(0.85, t0 + v[1], 0.1);
      this.endAt = Math.max(this.endAt, t0 + v[1]);
      Pawn.talk();
    },

    stop() {
      if (!this.ctx) return;
      this.live.forEach(s => { try { s.stop(); } catch (e) { } });
      this.live = [];
      this.endAt = 0;
      const g = Sound.master.gain;
      g.cancelScheduledValues(0);
      g.setTargetAtTime(0.85, this.ctx.currentTime, 0.03);
    },

    /* いまの声の大きさ 0〜1（コマの口パク用） */
    level() {
      if (!this.ana) return 0;
      this.ana.getByteTimeDomainData(this.wave);
      let m = 0;
      for (const x of this.wave) m = Math.max(m, Math.abs(x - 128));
      return Math.min(1, m / 60);
    }
  };

  /* ---------------------------------------------------------
     3. パーティクル（紙吹雪・星・シャボン玉など）
  --------------------------------------------------------- */
  const FX = {
    cv: null, ctx: null, list: [], running: false, w: 0, h: 0, dpr: 1,

    init(canvas) {
      this.cv = canvas;
      this.ctx = canvas.getContext('2d');
      this.resize();
      window.addEventListener('resize', () => this.resize());
      window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250));
    },

    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = window.innerWidth;
      this.h = window.innerHeight;
      this.cv.width = Math.floor(this.w * this.dpr);
      this.cv.height = Math.floor(this.h * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    },

    add(p) {
      if (this.list.length > 460) return;
      this.list.push(p);
      this.start();
    },

    start() {
      if (this.running) return;
      this.running = true;
      requestAnimationFrame(this.loop.bind(this));
    },

    loop() {
      const c = this.ctx;
      c.clearRect(0, 0, this.w, this.h);
      const dt = 1;
      for (let i = this.list.length - 1; i >= 0; i--) {
        const p = this.list[i];
        p.life += dt;
        p.vy += p.g;
        p.vx *= p.drag; p.vy *= p.drag;
        if (p.wob) p.x += Math.sin(p.life * p.wobF) * p.wob;
        p.x += p.vx; p.y += p.vy;
        p.rot += p.vr;
        p.phase += p.vphase;
        const t = p.life / p.maxLife;
        if (t >= 1 || p.y > this.h + 90) { this.list.splice(i, 1); continue; }
        c.save();
        c.globalAlpha = p.fadeIn && p.life < 8 ? p.life / 8 : Math.min(1, (1 - t) * 2.6);
        c.translate(p.x, p.y);
        c.rotate(p.rot);
        c.fillStyle = p.color;
        c.strokeStyle = p.color;
        this.draw(c, p);
        c.restore();
      }
      if (this.list.length) requestAnimationFrame(this.loop.bind(this));
      else { this.running = false; c.clearRect(0, 0, this.w, this.h); }
    },

    draw(c, p) {
      const s = p.size;
      switch (p.shape) {
        case 'circle':
          c.beginPath(); c.arc(0, 0, s, 0, Math.PI * 2); c.fill(); break;

        case 'bubble':
          c.lineWidth = Math.max(1.4, s * 0.16);
          c.globalAlpha *= 0.85;
          c.beginPath(); c.arc(0, 0, s, 0, Math.PI * 2); c.stroke();
          c.globalAlpha *= 0.35;
          c.fill();
          c.globalAlpha = 1;
          c.fillStyle = 'rgba(255,255,255,.9)';
          c.beginPath(); c.arc(-s * 0.32, -s * 0.34, s * 0.22, 0, Math.PI * 2); c.fill();
          break;

        case 'ribbon': {
          const hh = s * 1.6 * Math.abs(Math.cos(p.phase));
          c.fillRect(-s * 0.55, -hh / 2, s * 1.1, hh);
          break;
        }

        case 'triangle':
          c.beginPath();
          c.moveTo(0, -s); c.lineTo(s * 0.92, s * 0.72); c.lineTo(-s * 0.92, s * 0.72);
          c.closePath(); c.fill();
          break;

        case 'star': this.star(c, s, 5, 0.45); c.fill(); break;

        case 'spark':
          c.beginPath();
          c.moveTo(0, -s);
          c.quadraticCurveTo(s * 0.15, -s * 0.15, s, 0);
          c.quadraticCurveTo(s * 0.15, s * 0.15, 0, s);
          c.quadraticCurveTo(-s * 0.15, s * 0.15, -s, 0);
          c.quadraticCurveTo(-s * 0.15, -s * 0.15, 0, -s);
          c.fill();
          break;

        case 'petal':
          c.beginPath();
          c.ellipse(0, 0, s * 0.62, s * Math.abs(Math.cos(p.phase)) + s * 0.2, 0, 0, Math.PI * 2);
          c.fill();
          break;

        case 'heart':
          c.beginPath();
          c.moveTo(0, s * 0.36);
          c.bezierCurveTo(-s * 1.2, -s * 0.35, -s * 0.52, -s * 1.1, 0, -s * 0.38);
          c.bezierCurveTo(s * 0.52, -s * 1.1, s * 1.2, -s * 0.35, 0, s * 0.36);
          c.fill();
          break;

        case 'clover':
          for (let i = 0; i < 4; i++) {
            c.save(); c.rotate((Math.PI / 2) * i);
            c.beginPath(); c.arc(0, -s * 0.55, s * 0.5, 0, Math.PI * 2); c.fill();
            c.restore();
          }
          break;
      }
    },

    star(c, s, pts, inner) {
      c.beginPath();
      for (let i = 0; i < pts * 2; i++) {
        const r = i % 2 === 0 ? s : s * inner;
        const a = (Math.PI / pts) * i - Math.PI / 2;
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.closePath();
    },

    make(o) {
      return {
        x: o.x, y: o.y,
        vx: o.vx || 0, vy: o.vy || 0,
        g: o.g === undefined ? 0.16 : o.g,
        drag: o.drag === undefined ? 0.995 : o.drag,
        size: o.size || 8,
        color: o.color || '#fff',
        shape: o.shape || 'circle',
        rot: o.rot === undefined ? Math.random() * Math.PI * 2 : o.rot,
        vr: o.vr === undefined ? (Math.random() - 0.5) * 0.3 : o.vr,
        phase: Math.random() * Math.PI * 2,
        vphase: o.vphase === undefined ? 0.12 + Math.random() * 0.1 : o.vphase,
        wob: o.wob || 0, wobF: o.wobF || 0.09,
        life: 0, maxLife: o.maxLife || 110,
        fadeIn: !!o.fadeIn
      };
    },

    /* --- 出目ごとの演出 --- */
    celebrate(n, theme, origin) {
      if (!this.w || !this.h) this.resize();
      const W = this.w, H = this.h;
      const ox = origin.x, oy = origin.y;
      const pick = a => a[(Math.random() * a.length) | 0];

      switch (theme.effect) {

        /* 1 : ふわふわシャボン玉＋ハート */
        case 'bubbles': {
          const cols = ['#9ce9ff', '#6fd6ff', '#ffffff', '#bff3ff'];
          for (let i = 0; i < 16; i++) {
            this.add(this.make({
              x: ox + (Math.random() - 0.5) * W * 0.5,
              y: oy + 40 + Math.random() * 60,
              vx: (Math.random() - 0.5) * 1.2,
              vy: -(1.2 + Math.random() * 1.8),
              g: -0.012, drag: 0.998,
              size: 7 + Math.random() * 16,
              color: pick(cols), shape: 'bubble',
              wob: 0.7, wobF: 0.05 + Math.random() * 0.05,
              vr: 0, maxLife: 150, fadeIn: true
            }));
          }
          this.add(this.make({
            x: ox, y: oy - 10, vx: 0, vy: -2.4, g: 0.02, drag: 0.99,
            size: 26, color: '#ffe0f0', shape: 'heart', vr: 0.01, maxLife: 110
          }));
          break;
        }

        /* 2 : ふたつの星がぴょんぴょん */
        case 'twins': {
          const cols = ['#8bf6a8', '#ffffff', '#d6ffb0', '#5ce4a0'];
          [-1, 1].forEach(dir => {
            this.add(this.make({
              x: ox + dir * 26, y: oy,
              vx: dir * 3.4, vy: -9,
              g: 0.34, drag: 0.995,
              size: 26, color: '#fff4a8', shape: 'star',
              vr: dir * 0.16, maxLife: 105
            }));
            for (let i = 0; i < 9; i++) {
              this.add(this.make({
                x: ox + dir * 26, y: oy,
                vx: dir * (1 + Math.random() * 3.6), vy: -(3 + Math.random() * 5),
                g: 0.26, size: 4 + Math.random() * 7,
                color: pick(cols), shape: 'circle', maxLife: 90
              }));
            }
          });
          break;
        }

        /* 3 : 三角がくるくる降ってくる */
        case 'triangles': {
          const cols = ['#ffd95e', '#ff9f3c', '#fff3b8', '#ffb347'];
          for (let i = 0; i < 44; i++) {
            this.add(this.make({
              x: Math.random() * W,
              y: -30 - Math.random() * H * 0.5,
              vx: (Math.random() - 0.5) * 1.6,
              vy: 2 + Math.random() * 3,
              g: 0.07, drag: 0.999,
              size: 8 + Math.random() * 10,
              color: pick(cols), shape: 'triangle',
              vr: (Math.random() - 0.5) * 0.34,
              wob: 1.1, wobF: 0.05 + Math.random() * 0.06,
              maxLife: 170
            }));
          }
          break;
        }

        /* 4 : 四つ葉と花びらがふわり */
        case 'petals': {
          const cols = ['#ff9ad5', '#ffd0e8', '#ffffff', '#ff6fb5'];
          for (let i = 0; i < 34; i++) {
            this.add(this.make({
              x: Math.random() * W,
              y: -20 - Math.random() * H * 0.45,
              vx: (Math.random() - 0.5) * 1.4,
              vy: 1.5 + Math.random() * 2.2,
              g: 0.045, drag: 0.999,
              size: 8 + Math.random() * 9,
              color: pick(cols), shape: 'petal',
              vr: (Math.random() - 0.5) * 0.2,
              wob: 1.5, wobF: 0.04 + Math.random() * 0.05,
              maxLife: 190
            }));
          }
          for (let i = 0; i < 4; i++) {
            const a = (Math.PI / 2) * i - Math.PI / 4;
            this.add(this.make({
              x: ox, y: oy,
              vx: Math.cos(a) * 6, vy: Math.sin(a) * 6 - 3,
              g: 0.22, size: 16, color: '#7ce77c', shape: 'clover',
              vr: 0.12, maxLife: 100
            }));
          }
          break;
        }

        /* 5 : 星が放射状にシュバッ！ */
        case 'starburst': {
          const cols = ['#c9a4ff', '#ffffff', '#ffe14d', '#8ce0ff', '#ff9ad5'];
          for (let i = 0; i < 5; i++) {
            const a = -Math.PI / 2 + (i - 2) * 0.42;
            this.add(this.make({
              x: ox, y: oy,
              vx: Math.cos(a) * 12, vy: Math.sin(a) * 12,
              g: 0.3, drag: 0.975,
              size: 22, color: '#ffe14d', shape: 'star',
              vr: (Math.random() - 0.5) * 0.4, maxLife: 100
            }));
          }
          for (let i = 0; i < 60; i++) {
            const a = Math.random() * Math.PI * 2;
            const sp = 3 + Math.random() * 11;
            this.add(this.make({
              x: ox, y: oy,
              vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2,
              g: 0.2, drag: 0.972,
              size: 4 + Math.random() * 9,
              color: pick(cols),
              shape: Math.random() < 0.45 ? 'spark' : 'circle',
              maxLife: 85
            }));
          }
          break;
        }

        /* 6 : 大爆発！紙吹雪＋花火 */
        case 'fireworks': {
          const cols = ['#ffe14d', '#ff4d6d', '#4dd2ff', '#7cff8a', '#ff9ad5', '#ffffff', '#b06bff'];
          // 画面いっぱいの紙吹雪
          for (let i = 0; i < 130; i++) {
            this.add(this.make({
              x: Math.random() * W,
              y: -20 - Math.random() * H * 0.7,
              vx: (Math.random() - 0.5) * 3,
              vy: 2.5 + Math.random() * 4.5,
              g: 0.1, drag: 0.999,
              size: 5 + Math.random() * 8,
              color: pick(cols),
              shape: Math.random() < 0.6 ? 'ribbon' : 'star',
              vr: (Math.random() - 0.5) * 0.4,
              wob: 1.4, wobF: 0.05 + Math.random() * 0.07,
              maxLife: 200
            }));
          }
          // 左右からのクラッカー
          [[0, 1], [W, -1]].forEach(([sx, dir]) => {
            for (let i = 0; i < 34; i++) {
              const a = -Math.PI / 3 + (Math.random() - 0.5) * 0.9;
              const sp = 9 + Math.random() * 12;
              this.add(this.make({
                x: sx, y: H * 0.78,
                vx: Math.cos(a) * sp * dir, vy: Math.sin(a) * sp,
                g: 0.24, drag: 0.985,
                size: 5 + Math.random() * 8,
                color: pick(cols), shape: 'ribbon',
                vr: (Math.random() - 0.5) * 0.5, maxLife: 150
              }));
            }
          });
          // 打ち上げ花火（時間差）
          for (let k = 0; k < 3; k++) {
            setTimeout(() => {
              const fx = W * (0.2 + Math.random() * 0.6);
              const fy = H * (0.15 + Math.random() * 0.3);
              const col = pick(cols);
              for (let i = 0; i < 34; i++) {
                const a = (Math.PI * 2 / 34) * i;
                const sp = 4 + Math.random() * 5;
                this.add(this.make({
                  x: fx, y: fy,
                  vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
                  g: 0.11, drag: 0.955,
                  size: 3 + Math.random() * 4,
                  color: Math.random() < 0.3 ? '#ffffff' : col,
                  shape: 'spark', maxLife: 80
                }));
              }
            }, 350 + k * 230);
          }
          break;
        }
      }
    }
  };

  /* ---------------------------------------------------------
     4. サイコロ本体
  --------------------------------------------------------- */
  const $ = id => document.getElementById(id);
  const cube = $('cube'), cubeWrap = $('cubeWrap'), shadowEl = $('shadow');
  const resultEl = $('result'), numEl = $('resultNum'), msgEl = $('resultMsg');
  const rollBtn = $('rollBtn'), shakeBtn = $('shakeBtn'), hintEl = $('hint');
  const chargeFill = $('chargeFill'), rollLabel = $('rollLabel');
  const auraEl = $('aura'), trackEl = $('track'), pawnEl = $('pawn');
  const soundBtn = $('soundBtn'), soundIcon = $('soundIcon');
  const flashEl = $('flash'), stage = $('stage');

  // 面ごとのピップ配置（3×3グリッドのセル番号 1〜9）
  const PIPS = {
    1: [5],
    2: [1, 9],
    3: [1, 5, 9],
    4: [1, 3, 7, 9],
    5: [1, 3, 5, 7, 9],
    6: [1, 3, 4, 6, 7, 9]
  };
  // 各面の3D配置（1の裏は6、2の裏は5、3の裏は4）
  const FACE_TF = {
    1: 'translateZ(HALF)',
    6: 'rotateY(180deg) translateZ(HALF)',
    3: 'rotateY(90deg) translateZ(HALF)',
    4: 'rotateY(-90deg) translateZ(HALF)',
    2: 'rotateX(90deg) translateZ(HALF)',
    5: 'rotateX(-90deg) translateZ(HALF)'
  };
  // その面を正面に向けるための立方体の回転
  const BASE = { 1: [0, 0], 2: [-90, 0], 3: [0, -90], 4: [0, 90], 5: [90, 0], 6: [0, 180] };

  function buildCube() {
    cube.innerHTML = '';
    for (let n = 1; n <= 6; n++) {
      const face = document.createElement('div');
      face.className = 'face';
      face.style.transform = FACE_TF[n].replace('HALF', 'calc(var(--dice) / 2)');
      for (let cell = 1; cell <= 9; cell++) {
        const d = document.createElement('div');
        if (PIPS[n].includes(cell)) d.className = 'pip';
        face.appendChild(d);
      }
      cube.appendChild(face);
    }
  }

  /* --- 状態 --- */
  let rolling = false;
  let locked = false;       // ハプニングカードが出るまでの待ち
  let modal = null;         // ひらいている画面（せってい・カード）
  let curX = -22, curY = -28, curZ = 0;
  let flickerTimer = null;
  let rollCount = 0;
  let lastValue = 0, streak = 0;
  let guess = 0, stars = 0;

  const rnd = n => Math.floor(Math.random() * n);
  const easeOut = t => 1 - Math.pow(1 - t, 3.2);

  // 山なりのジャンプ（バウンド付き） [はじまり, おわり, 高さ]
  const ARCS = [[0, 0.50, 1], [0.50, 0.76, 0.26], [0.76, 0.92, 0.07], [0.92, 1, 0]];
  const MOCHI_ARCS = [[0, 0.30, 1], [0.30, 0.53, 0.6], [0.53, 0.70, 0.34],
    [0.70, 0.83, 0.18], [0.83, 0.93, 0.08], [0.93, 1, 0]];
  function jumpHeight(arcs, t) {
    for (const [s, e, peak] of arcs) {
      if (t >= s && t <= e) {
        const u = (t - s) / (e - s);
        return peak * 4 * u * (1 - u);
      }
    }
    return 0;
  }

  // start以上で base と360度合同になる角度＋回転数
  function reach(start, base, spins) {
    let t = base;
    while (t < start) t += 360;
    return t + spins * 360;
  }

  function setTheme(n) {
    const th = THEMES[n];
    const root = document.documentElement.style;
    root.setProperty('--accent', th.accent);
    root.setProperty('--bg-a', th.bgA);
    root.setProperty('--bg-b', th.bgB);
    root.setProperty('--pip', th.pip);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', th.bgB);
  }

  function replay(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  function vibrate(pattern) {
    if (navigator.vibrate) { try { navigator.vibrate(pattern); } catch (e) { } }
  }

  function quakeScreen() {
    replay(document.body, 'shaking');
    setTimeout(() => document.body.classList.remove('shaking'), 450);
  }

  /* --- しゃべる・あとでやる ---
     later() の予約は、つぎに ころがすと まとめて取り消される */
  let timers = [];
  let showUntil = 0;        // 結果はっぴょうが終わる時刻(ms)。それまでは ほかのおしゃべりで割りこまない

  function later(fn, sec) { timers.push(setTimeout(fn, sec * 1000)); }

  function hush() {
    timers.forEach(clearTimeout);
    timers = [];
    showUntil = 0;
    Voice.stop();
  }

  function setMsg(text) {
    msgEl.textContent = text;
    replay(msgEl, 'pop');
  }

  // セリフを at 秒後に言う（字幕も出す）。声の長さを返す
  function say(key, at = 0) {
    const v = LINES[key];
    if (!v) return 0;
    Voice.play(key, at);
    if (at > 0) later(() => setMsg(v[2]), at); else setMsg(v[2]);
    return v[1];
  }

  // 同じセリフが つづかないように えらぶ
  const lastPick = {};
  function pick(name, keys) {
    let k = keys[rnd(keys.length)];
    if (k === lastPick[name]) k = keys[(keys.indexOf(k) + 1) % keys.length];
    return (lastPick[name] = k);
  }

  /* --- コマ（しゃべって、数にあわせて進む） --- */
  const Pawn = {
    mouth: $('pawnMouth'), raf: 0,

    go(i) {
      trackEl.style.setProperty('--i', i);
      for (let n = 1; n <= 6; n++) $('tile' + n).classList.toggle('lit', n <= i);
    },
    hop() { replay(pawnEl, 'hop'); },
    sleep(on) { pawnEl.classList.toggle('sleep', on); },

    talk() {
      if (this.raf) return;
      const loop = () => {
        const speaking = Voice.ctx && Voice.ctx.currentTime < Voice.endAt;
        const q = speaking ? Voice.level() : 0;
        this.mouth.setAttribute('ry', (1.6 + q * 5.4).toFixed(1));
        this.raf = speaking ? requestAnimationFrame(loop) : 0;
      };
      this.raf = requestAnimationFrame(loop);
    }
  };

  /* --- お正月・年末 --- */
  function season() {
    const d = new Date(), m = d.getMonth() + 1, day = d.getDate();
    if (m === 1 && day <= 7) return 'ny';
    if (m === 12 && day >= 28) return 'eve';
    return '';
  }

  /* --- ころがす（power = 長押しの強さ 0〜1） --- */
  const GO = ['go1', 'go2', 'go3', 'go4', 'go5', 'go6', 'go7', 'go8'];

  function roll(power, opening) {
    if (rolling || locked || modal) return;
    passTurn();
    rolling = true;
    hush();
    awake();
    Sound.unlock();
    Sound.newFxBus();

    const p = Math.max(0, Math.min(1, power === undefined ? TAP_POWER : power));

    // 出目そのものは長押しの強さや演出に関係なく、いつでも 1〜6 が同じ確率
    const value = 1 + Math.floor(Math.random() * 6);
    const rainbow = Math.random() < RAINBOW_CHANCE;
    let special = rainbow ? 'rainbow' : '';
    if (!rainbow) {
      const r = Math.random();
      if (r < MOCHI_CHANCE) special = 'mochi';
      else if (r < MOCHI_CHANCE + GIANT_CHANCE) special = 'giant';
      else if (r < MOCHI_CHANCE + GIANT_CHANCE + FAKE_CHANCE && value > 1) special = 'fake';
    }

    rollBtn.disabled = true;
    resultEl.classList.add('rolling');
    msgEl.classList.remove('rainbow-msg');
    numEl.classList.remove('rainbow-text');
    Pawn.go(0);

    // その年さいしょの1回（1/1〜1/7）だけ、ごあいさつしてから投げる
    const year = String(new Date().getFullYear());
    const first = season() === 'ny' && store.get('ny') !== year;
    let wait = 0;
    if (first) {
      store.set('ny', year);
      say('ny_roll');
      if (Voice.ready) wait = 2300;
    } else {
      say(special === 'rainbow' ? 'rainbow_roll'
        : special === 'mochi' || special === 'giant' ? special
          : opening || pick('go', GO));
    }

    const start = () => {
      cubeWrap.classList.remove('charging');
      cube.classList.toggle('rainbow', rainbow);
      cube.classList.toggle('mochi', special === 'mochi');
      auraEl.classList.toggle('on', rainbow);

      // 数字をパラパラ切り替えてドキドキ演出
      numEl.textContent = '?';
      clearInterval(flickerTimer);
      flickerTimer = setInterval(() => { numEl.textContent = 1 + rnd(6); }, 75);

      const end = () => finish(value, special, first);
      if (special === 'fake') {
        // いちど 小さい目で止まって、ほんとうの目へ コロンと転ぶ
        const lows = [];
        for (let n = 1; n < value; n++) if (n !== 7 - value) lows.push(n);
        const fake = lows[rnd(lows.length)];
        throwDice(fake, p, '', () => tip(fake, value, end));
      } else {
        throwDice(value, p, special, end);
      }
    };
    if (wait) { cubeWrap.classList.add('charging'); setTimeout(start, wait); } else start();
  }

  function throwDice(face, p, special, done) {
    const mochi = special === 'mochi', giant = special === 'giant';
    const arcs = mochi ? MOCHI_ARCS : ARCS;

    // 長く溜めるほど、長く高く飛んで、よく回る
    let DUR = 1250 + 950 * p;
    if (mochi) DUR = Math.max(DUR, 2700);
    if (giant) DUR = Math.max(DUR, 2200);
    if (special === 'rainbow') DUR = Math.max(DUR, 1700);

    const startX = curX, startY = curY, startZ = curZ;
    const [bx, by] = BASE[face];
    const extra = Math.round(p * 2);
    const targetX = reach(startX, bx, 2 + extra + rnd(2));
    const targetY = reach(startY, by, 3 + extra + rnd(2));
    const targetZ = reach(startZ, 0, 1 + rnd(2));

    const throwH = Math.min(window.innerHeight * (0.14 + 0.11 * p), 95 + 75 * p) * (giant ? 0.35 : 1);
    const sideX = (Math.random() < 0.5 ? -1 : 1) *
      Math.min(window.innerWidth * (0.1 + 0.1 * p), 50 + 45 * p);

    Sound.rattle(DUR / 1000);
    if (special === 'rainbow') Sound.rainbowRoll(DUR / 1000);
    vibrate([12, 40, 12, 40, 12, 40, 18 + 20 * p]);

    let nextImpact = 0;
    let lastImpactAt = -999, lastPower = 0;
    const t0 = performance.now();

    function frame(now) {
      const raw = Math.max(0, Math.min(1, (now - t0) / DUR));
      const e = easeOut(raw);

      curX = startX + (targetX - startX) * e;
      curY = startY + (targetY - startY) * e;
      curZ = startZ + (targetZ - startZ) * e;
      cube.style.transform =
        'rotateX(' + curX + 'deg) rotateY(' + curY + 'deg) rotateZ(' + curZ + 'deg)';

      const h = jumpHeight(arcs, raw) * throwH;
      const x = sideX * (1 - e);

      // 着地の瞬間にスカッシュ
      if (nextImpact < arcs.length - 1 && raw >= arcs[nextImpact][1]) {
        const hit = Math.sqrt(arcs[nextImpact][2]) * (0.85 + 0.4 * p);
        if (mochi) Sound.boing(hit);
        else if (giant) { Sound.quake(hit); if (nextImpact < 2) quakeScreen(); }
        else Sound.land(hit);
        if (nextImpact === 0) vibrate(giant ? [120, 30, 60] : Math.round(16 + 26 * p));
        lastImpactAt = now;
        lastPower = mochi ? 0.62 * Math.sqrt(arcs[nextImpact][2]) : 0.24;
        nextImpact++;
      }
      const u = Math.min(1, (now - lastImpactAt) / (mochi ? 260 : 120));
      const amp = lastPower * (1 - u) * Math.cos(u * Math.PI * 2.2);
      const big = giant ? 1 + 0.7 * Math.min(1, raw / 0.2) * Math.min(1, (1 - raw) / 0.1) : 1;
      const sy = (1 - amp) * big;
      const sx = (1 + amp * 0.55) * big;

      cubeWrap.style.transform =
        'translate3d(' + x.toFixed(2) + 'px,' + (-h).toFixed(2) + 'px,0) scale(' +
        sx.toFixed(3) + ',' + sy.toFixed(3) + ')';

      const k = h / throwH;
      shadowEl.style.transform =
        'translateX(' + (x * 0.8).toFixed(2) + 'px) scale(' + ((1 - k * 0.42) * big).toFixed(3) + ')';
      shadowEl.style.opacity = (1 - k * 0.55).toFixed(3);

      if (raw < 1) requestAnimationFrame(frame);
      else { settle(); done(); }
    }
    requestAnimationFrame(frame);
  }

  function settle() {
    curX = ((curX % 360) + 360) % 360;
    curY = ((curY % 360) + 360) % 360;
    curZ = ((curZ % 360) + 360) % 360;
    cubeWrap.style.transform = 'translate3d(0,0,0) scale(1,1)';
    shadowEl.style.transform = 'translateX(0) scale(1)';
    shadowEl.style.opacity = '1';
  }

  /* 「…と、みせかけて〜！」 */
  function tip(from, to, done) {
    clearInterval(flickerTimer);
    numEl.textContent = from;
    setMsg('…あれ？');
    const near = (a, b) => b + 360 * Math.round((a - b) / 360);
    const sx = curX, sy = curY;
    const tx = near(sx, BASE[to][0]), ty = near(sy, BASE[to][1]);
    const D = 520;

    setTimeout(() => {
      say('fake');
      cubeWrap.classList.add('charging');
      cubeWrap.style.setProperty('--cq', 2);
    }, 550);
    setTimeout(() => {
      cubeWrap.classList.remove('charging');
      cubeWrap.style.removeProperty('--cq');
      numEl.textContent = '?';
      Sound.hop();
      const t0 = performance.now();
      const H = Math.min(80, window.innerHeight * 0.1);
      const frame = now => {
        const raw = Math.max(0, Math.min(1, (now - t0) / D));
        const e = raw * raw * (3 - 2 * raw);
        curX = sx + (tx - sx) * e;
        curY = sy + (ty - sy) * e;
        cube.style.transform = 'rotateX(' + curX + 'deg) rotateY(' + curY + 'deg) rotateZ(' + curZ + 'deg)';
        cubeWrap.style.transform = 'translate3d(0,' + (-H * 4 * raw * (1 - raw)).toFixed(1) + 'px,0)';
        if (raw < 1) requestAnimationFrame(frame);
        else { Sound.land(1); settle(); done(); }
      };
      requestAnimationFrame(frame);
    }, 1650);
  }

  /* 出た目に あわせた セリフ */
  const TALK = {
    1: ['r1a', 'r1b', 'r1c', 'r1d'], 2: ['r2a', 'r2b', 'r2c'], 3: ['r3a', 'r3b', 'r3c'],
    4: ['r4a', 'r4b', 'r4c'], 5: ['r5a', 'r5b', 'r5c'], 6: ['r6a', 'r6b', 'r6c', 'r6d']
  };

  function finish(value, special, first) {
    const theme = THEMES[value];
    const rainbow = special === 'rainbow';
    streak = value === lastValue ? streak + 1 : 1;
    lastValue = value;
    const hit = guess === value;
    const near = guess && Math.abs(guess - value) === 1;

    clearInterval(flickerTimer);
    resultEl.classList.remove('rolling');
    setTheme(value);
    numEl.textContent = value;
    numEl.classList.toggle('rainbow-text', rainbow);
    msgEl.classList.toggle('rainbow-msg', rainbow);
    replay(numEl, 'pop');

    const line = rainbow ? 'rainbow'
      : hit ? pick('hit', ['hit1', 'hit2'])
        : streak >= 3 ? 'triple'
          : streak === 2 ? (value === 1 ? 'twice1' : 'twice')
            : near ? 'near'
              : pick('r' + value, TALK[value]);

    // サイコロの位置（演出の発生点）
    const r = cube.getBoundingClientRect();
    const origin = { x: r.left + r.width / 2, y: r.top + r.height / 2 };

    later(() => {
      Sound.jingle(theme);
      FX.celebrate(value, theme, origin);
      if (value === 6) replay(flashEl, 'on');
      if (rainbow || hit || streak >= 3 || first) FX.celebrate(6, THEMES[6], origin);
      if (rainbow) {
        Sound.rainbowHit();
        replay(flashEl, 'on');
        vibrate(RAINBOW.vibe);
      } else {
        vibrate(theme.vibe);
      }
    }, 0.09);

    // セリフ → 出た目のぶんだけ「いち、に、さん…」とコマが進む
    const talk = Voice.ready;
    const len = say(line, talk ? 0.2 : 0);
    if (!LINES[line]) setMsg(rainbow ? RAINBOW.msg : theme.msg);   // セリフの表が読めないときの予備
    const start = talk ? 0.2 + len + 0.12 : COUNT_START;
    const gap = talk ? VOICE_GAP : COUNT_GAP;
    for (let i = 1; i <= value; i++) {
      const at = start + (i - 1) * gap;
      Voice.play('n' + i, at);
      later(() => { Pawn.go(i); Pawn.hop(); }, at);
    }
    Sound.count(value, rainbow, start, gap);
    let end = start + value * gap + 0.35;

    // よそうの こたえあわせ
    if (hit) { stars++; $('stars').textContent = '⭐' + stars; replay($('stars'), 'pop'); }
    setGuess(0);

    rolling = false;
    rollBtn.disabled = false;
    rollLabel.textContent = rainbow ? 'もういちど ころがす！' : 'ころがす！';
    rollCount++;
    lastRoller = turn;

    if (!rainbow && autoCard && Math.random() < HAPPENING_CHANCE) {
      locked = true;
      rollBtn.disabled = true;
      later(() => { locked = false; rollBtn.disabled = false; drawCard(true); }, end);
    } else if (!rainbow && players) {
      later(nextTurn, end);
      end += 1.9;
    }
    showUntil = performance.now() + end * 1000;

    if (rainbow) {
      hintEl.textContent = '🌈 ラッキー！ もういちど ふっていいよ';
    } else {
      const tips = ['ボタンを ながおしすると もっと とぶよ！',
        '「？」マスに とまったら 🃏 を ひいてみよう',
        'でる かずを よそうして タップしてみよう',
        'コマを つつくと しゃべるよ'];
      if (shakeReady) tips.push('スマホを ふっても ころがるよ！');
      hintEl.textContent = tips[rollCount % tips.length];
    }
  }

  /* ---------------------------------------------------------
     5. よそう・じゅんばん・コマの おしゃべり
  --------------------------------------------------------- */
  /* --- よそう --- */
  function setGuess(n) {
    guess = n;
    document.querySelectorAll('.guess-btn').forEach(b => {
      const on = +b.dataset.n === n;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
    });
  }
  document.querySelectorAll('.guess-btn').forEach(b => {
    b.addEventListener('click', () => {
      if (rolling || modal) return;
      const n = +b.dataset.n;
      Sound.unlock();
      Sound.click();
      setGuess(guess === n ? 0 : n);
      if (guess) chat('g' + n); else resetIdle();
    });
  });

  // 結果はっぴょうの じゃまをしない ひとこと
  function chat(key) {
    resetIdle();
    if (rolling || charging || locked || performance.now() < showUntil) return false;
    hush();
    say(key);
    return true;
  }

  /* --- じゅんばん --- */
  const TEAMS = [['あか', '#ff5a5f'], ['あお', '#3f9dff'], ['きいろ', '#ffcf33'],
    ['みどり', '#43c873'], ['ピンク', '#ff86cb'], ['むらさき', '#a874ff']];
  let players = Math.min(6, Math.max(0, parseInt(store.get('players'), 10) || 0));
  let turn = 0, lastRoller = 0;

  function paintTurn() {
    const el = $('turnBtn');
    el.classList.toggle('hidden', !players);
    const [name, color] = TEAMS[turn];
    el.style.setProperty('--team', color);
    $('turnName').textContent = name + 'の ばん';
    pawnEl.style.setProperty('--pawn', players ? color : '#ff9d3c');
  }
  // 出た目を数えている途中で、まだ「つぎの ばん」に送っていないか
  function turnOwed() {
    return !!players && !rolling && performance.now() < showUntil && turn === lastRoller &&
      !cube.classList.contains('rainbow');
  }
  // 数え終わる前に つぎの操作をしたときは、番だけ だまって送る
  function passTurn() {
    if (turnOwed()) { turn = (turn + 1) % players; paintTurn(); }
  }
  function nextTurn() {
    turn = (turn + 1) % players;
    paintTurn();
    replay($('turnBtn'), 'pop');
    say('t' + turn);
  }
  // ふだを タップすると、手動でも つぎの人に送れる
  $('turnBtn').addEventListener('click', () => {
    if (rolling || locked || modal) return;
    Sound.unlock();
    hush();
    resetIdle();
    nextTurn();
  });

  /* --- コマを つつく --- */
  let pokes = 0, pokeAt = 0, greeted = false;
  $('pawnBtn').addEventListener('click', () => {
    Sound.unlock();
    Sound.hop();
    Pawn.hop();
    const now = performance.now();
    pokes = now - pokeAt < 2500 ? pokes + 1 : 1;
    pokeAt = now;
    const wasAsleep = pawnEl.classList.contains('sleep');
    awake();
    const h = new Date().getHours(), s = season();
    if (wasAsleep) chat('wake');
    else if (pokes >= 5) { pokes = 0; if (chat('poke5')) quakeScreen(); }
    else if (!greeted) greeted = chat(s === 'ny' ? 'ny_poke' : 'hello');
    else {
      const keys = ['poke1', 'poke2', 'poke3', 'poke4'];
      if (s) keys.push(s + '_poke');
      if (h >= 21 || h < 5) keys.push('late');
      chat(pick('poke', keys));
    }
  });

  /* --- ほったらかしにすると、ぼやいて、ねる --- */
  let idleTimers = [];
  function resetIdle() {
    idleTimers.forEach(clearTimeout);
    idleTimers = [];
    if (!rollCount) return;
    const quiet = () => document.visibilityState !== 'visible' || modal || charging || rolling || locked;
    idleTimers.push(setTimeout(() => {
      if (quiet()) return;
      hush(); say(pick('idle', ['idle1', 'idle2', 'idle3', 'idle4']));
    }, 30000));
    idleTimers.push(setTimeout(() => {
      if (quiet()) return;
      Pawn.sleep(true); hush(); say('sleep');
    }, 75000));
  }
  function awake() { Pawn.sleep(false); resetIdle(); }

  /* ---------------------------------------------------------
     6. ハプニングカード
     LINES の セリフが そのまま カードの文になる
  --------------------------------------------------------- */
  const CARDS = [
    { key: 'c_fwd3', icon: '🚀' }, { key: 'c_back2', icon: '🍌' },
    { key: 'c_again', icon: '🎲', again: true }, { key: 'c_all1', icon: '🎉' },
    { key: 'c_swap', icon: '🔄' }, { key: 'c_last3', icon: '🐢' },
    { key: 'c_rest', icon: '😴' }, { key: 'c_nanoda', icon: '💬' },
    { key: 'c_face', icon: '🤪' }, { key: 'c_leg', icon: '🦩' },
    { key: 'c_nama', icon: '🥚' }, { key: 'c_animal', icon: '🦁' },
    { key: 'c_praise', icon: '💐' }, { key: 'c_high5', icon: '🙌' },
    { key: 'c_robot', icon: '🤖' }, { key: 'c_daruma', icon: '👹', game: 'daruma' },
    { key: 'c_janken', icon: '✊', game: 'janken' }
  ];
  const HANDS = ['✊', '✌️', '✋'];   // となりどうしで 左が 勝ち（✊ > ✌️ > ✋ > ✊）
  const cardEl = $('card'), cardIcon = $('cardIcon'), cardText = $('cardText');
  const cardClose = $('cardClose'), cardGame = $('cardGame');
  let deck = [], card = null, turnWaits = false;

  function openModal(el) {
    modal = el;
    el.classList.remove('hidden');
  }
  function closeModal() {
    if (!modal) return;
    modal.classList.add('hidden');
    modal = null;
    resetIdle();
  }

  // 「！ 」のあとで行をかえて 読みやすくする
  const cardLines = text => text.replace(/([！？…]) /g, '$1\n');
  // カードの中のセリフ（字幕はカードに出す）
  function cardSay(key, at) {
    const v = LINES[key];
    if (!v) return 0;
    Voice.play(key, at);
    later(() => { cardText.textContent = cardLines(v[2]); }, at);
    return Voice.ready ? v[1] : 1.6;
  }

  function drawCard(auto) {
    if (rolling || charging || locked || modal) return;
    // 数えている途中で ひいたら、まだ送っていない「つぎの ばん」は カードのあとで送る
    turnWaits = !!players && (auto || turnOwed());
    Sound.unlock();
    hush();
    awake();
    if (!deck.length) {
      deck = CARDS.slice();
      for (let i = deck.length - 1; i > 0; i--) { const j = rnd(i + 1); [deck[i], deck[j]] = [deck[j], deck[i]]; }
      if (deck[deck.length - 1] === card) deck.reverse();
    }
    card = deck.pop();
    openModal($('cardModal'));
    cardEl.classList.remove('open');
    cardClose.classList.add('hidden');
    cardGame.innerHTML = '';
    cardIcon.textContent = card.icon;
    cardText.textContent = '';
    Voice.play('draw');
    Sound.drum(0.95);
    vibrate([15, 30, 15, 30, 15, 30, 15]);
    later(() => { cardEl.classList.add('open'); Sound.flip(); }, 1.0);
    const len = cardSay(card.key, 1.35);
    later(() => cardClose.classList.remove('hidden'), 1.8);
    if (card.game === 'janken') later(janken, 1.8);
    if (card.game === 'daruma') daruma(1.35 + len + 0.5);
  }

  function closeCard() {
    hush();
    closeModal();
    Sound.click();
    if (!players) { setMsg('つぎ、いってみよう！'); return; }
    if (card.again) { turn = lastRoller; paintTurn(); setMsg(TEAMS[turn][0] + 'が もういちど ころがすのだ！'); }
    else if (turnWaits) nextTurn();
    else setMsg(TEAMS[turn][0] + 'の ばんなのだ！');
    turnWaits = false;
  }
  cardClose.addEventListener('click', closeCard);

  function gameButton(label, fn, cls) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.textContent = label;
    b.addEventListener('click', fn);
    cardGame.appendChild(b);
    return b;
  }

  function janken() {
    cardGame.innerHTML = '';
    HANDS.forEach((h, me) => gameButton(h, () => {
      cardGame.querySelectorAll('button').forEach((b, i) => { b.disabled = true; b.classList.toggle('mine', i === me); });
      cardClose.classList.add('hidden');
      hush();
      const you = rnd(3);
      cardSay('pon', 0);
      Sound.drum(0.4);
      cardIcon.textContent = '❔';
      later(() => { cardIcon.textContent = HANDS[you]; replay(cardIcon, 'pop'); Sound.flip(); }, 0.35);
      later(() => {
        if (you === me) { cardSay('jan_even', 0); later(janken, 1.2); return; }
        const win = (me + 1) % 3 === you;
        cardSay(win ? 'jan_win' : 'jan_lose', 0);
        if (win) { Sound.fanfare(); FX.celebrate(6, THEMES[6], { x: innerWidth / 2, y: innerHeight / 2 }); }
        else Sound.sad();
        later(() => cardClose.classList.remove('hidden'), 0.8);
      }, 1.15);
    }, 'hand'));
  }

  // 「だーるーまーさーんーが…」のあと、いつ「ころんだ！」が来るかは 毎回ちがう
  function daruma(at) {
    const len = cardSay('daruma1', at);
    const drop = at + len + 0.2 + Math.random() * 2.6;
    cardSay('daruma2', drop);
    later(() => { replay(flashEl, 'on'); quakeScreen(); Sound.quake(0.6); vibrate(120); }, drop);
    later(() => {
      cardGame.innerHTML = '';
      gameButton('もういっかい', () => { hush(); cardClose.classList.remove('hidden'); cardGame.innerHTML = ''; daruma(0.3); }, 'pill');
    }, drop + 1);
  }

  $('cardBtn').addEventListener('click', () => drawCard(false));

  /* ---------------------------------------------------------
     7. せってい
  --------------------------------------------------------- */
  let autoCard = store.get('auto') === 'on';

  function paintSettings() {
    const now = { voice: Voice.on ? 'on' : 'off', players: String(players), auto: autoCard ? 'on' : 'off' };
    document.querySelectorAll('.seg button').forEach(b => {
      const on = now[b.parentNode.dataset.set] === b.dataset.v;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
    });
  }
  document.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => {
    const set = b.parentNode.dataset.set, v = b.dataset.v;
    Sound.unlock();
    Voice.stop();
    Sound.click();
    store.set(set, v);
    if (set === 'voice') { Voice.on = v === 'on'; Voice.play('on', 0.1); }
    if (set === 'auto') autoCard = v === 'on';
    if (set === 'players') { players = +v; turn = lastRoller = 0; paintTurn(); }
    paintSettings();
  }));
  $('setBtn').addEventListener('click', () => {
    if (rolling || charging || locked || modal) return;
    Sound.unlock();
    passTurn();
    hush();
    Sound.click();
    paintSettings();
    openModal($('setModal'));
  });
  $('setClose').addEventListener('click', () => { Voice.stop(); Sound.click(); closeModal(); });
  $('setModal').addEventListener('click', e => { if (e.target === $('setModal')) { Voice.stop(); closeModal(); } });

  /* ---------------------------------------------------------
     8. 操作（タップ / シェイク / 音のON・OFF）
  --------------------------------------------------------- */
  /* --- 長押しチャージ --- */
  let charging = false;
  let chargeAt = 0;
  let chargeRaf = 0;
  let chargeStep = 0;   // 0:まだ 1:ためるのだ 2:はなすのだ 3:もうげんかい

  function chargeFrame() {
    if (!charging) return;
    const held = performance.now() - chargeAt - TAP_MIN;
    const q = Math.max(0, Math.min(1, held / CHARGE_MAX));
    const over = Math.max(0, Math.min(1, (held - CHARGE_MAX) / 5000));
    chargeFill.style.transform = 'scaleX(' + q.toFixed(3) + ')';
    cubeWrap.style.setProperty('--cq', (1 + q * 3.2 + over * 5).toFixed(2));
    if (chargeStep < 1 && held > 200) {
      chargeStep = 1;
      rollLabel.textContent = 'ためてる…';
      say('charge');
    }
    if (chargeStep < 2 && q >= 1) {
      chargeStep = 2;
      rollBtn.classList.add('maxed');
      rollLabel.textContent = 'はなして ドーン！';
      Sound.ding();
      vibrate([25, 40, 25]);
      say('release');
    }
    if (chargeStep < 3 && held > CHARGE_MAX + 2600) {
      chargeStep = 3;
      say('overheat');
      vibrate([20, 20, 20, 20, 20, 20, 20]);
    }
    if (held > CHARGE_MAX + 5200) { endCharge('slip'); return; }   // がまんの げんかい
    chargeRaf = requestAnimationFrame(chargeFrame);
  }

  function beginCharge(e) {
    if (rolling || charging || locked || modal) return;
    if (e && e.button !== undefined && e.button !== 0) return;
    Sound.unlock();
    passTurn();
    hush();
    awake();
    charging = true;
    chargeStep = 0;
    chargeAt = performance.now();
    cubeWrap.classList.add('charging');
    rollBtn.classList.add('charging');
    Sound.chargeOn();
    chargeRaf = requestAnimationFrame(chargeFrame);
  }

  function endCharge(how) {
    if (!charging) return;
    charging = false;
    cancelAnimationFrame(chargeRaf);
    Sound.chargeOff();
    const held = performance.now() - chargeAt;
    cubeWrap.classList.remove('charging');
    rollBtn.classList.remove('charging', 'maxed');
    cubeWrap.style.removeProperty('--cq');
    chargeFill.style.transform = 'scaleX(0)';
    rollLabel.textContent = 'ころがす！';
    roll(held < TAP_MIN ? TAP_POWER : Math.min(1, (held - TAP_MIN) / CHARGE_MAX),
      how === 'slip' ? 'slip' : undefined);
  }

  rollBtn.addEventListener('pointerdown', e => { e.stopPropagation(); beginCharge(e); });
  stage.addEventListener('pointerdown', e => { if (!e.target.closest('button')) beginCharge(e); });
  window.addEventListener('pointerup', endCharge);
  window.addEventListener('pointercancel', endCharge);
  window.addEventListener('blur', endCharge);
  window.addEventListener('touchend', () => Sound.unlock(), { passive: true });
  rollBtn.addEventListener('contextmenu', e => e.preventDefault());
  stage.addEventListener('contextmenu', e => e.preventDefault());

  // キーボードで別のボタンを選んでいるときや 画面がひらいているときは、そのボタンの操作を優先
  const isRollKey = e => (e.code === 'Space' || e.code === 'Enter') && !modal &&
    !(e.target !== rollBtn && e.target.matches && e.target.matches('button:focus-visible'));
  document.addEventListener('keydown', e => {
    if (e.code === 'Escape' && modal === $('setModal')) closeModal();
    if (isRollKey(e)) {
      e.preventDefault();
      if (!e.repeat) beginCharge();
    }
  });
  document.addEventListener('keyup', e => {
    if (e.code === 'Space' || e.code === 'Enter') endCharge();
  });

  // 音のON/OFF
  function paintSound() {
    soundIcon.textContent = Sound.muted ? '🔇' : '🔊';
    soundBtn.classList.toggle('muted', Sound.muted);
  }
  soundBtn.addEventListener('click', e => {
    e.stopPropagation();
    Sound.muted = !Sound.muted;
    store.set('sound', Sound.muted ? 'off' : 'on');
    paintSound();
    if (Sound.muted) { Voice.stop(); Sound.newFxBus(); }
    else { Sound.unlock(); Sound.click(); }
  });
  paintSound();

  /* --- シェイク --- */
  let shakeReady = false;
  let lastShakeAt = 0;
  let prev = null;

  function onMotion(ev) {
    const a = ev.accelerationIncludingGravity || ev.acceleration;
    if (!a || a.x === null) return;
    if (!prev) { prev = { x: a.x, y: a.y, z: a.z }; return; }
    const d = Math.abs(a.x - prev.x) + Math.abs(a.y - prev.y) + Math.abs(a.z - prev.z);
    prev = { x: a.x, y: a.y, z: a.z };
    const now = Date.now();
    if (d > 26 && now - lastShakeAt > 1100 && !rolling && !charging && !locked && !modal) {
      lastShakeAt = now;
      quakeScreen();
      roll(Math.min(1, 0.45 + (d - 26) / 60));
    }
  }

  function enableShake() {
    if (shakeReady) return;
    shakeReady = true;
    window.addEventListener('devicemotion', onMotion);
    shakeBtn.classList.add('hidden');
    hintEl.textContent = 'スマホを ふっても ころがるよ！';
  }

  const needsPerm = typeof DeviceMotionEvent !== 'undefined' &&
    typeof DeviceMotionEvent.requestPermission === 'function';

  if (needsPerm) {
    shakeBtn.classList.remove('hidden');
    shakeBtn.addEventListener('click', e => {
      e.stopPropagation();
      Sound.unlock();
      DeviceMotionEvent.requestPermission()
        .then(res => {
          if (res === 'granted') { store.set('shake', 'ok'); enableShake(); }
          else { hintEl.textContent = 'ボタンを タップ して あそんでね'; shakeBtn.classList.add('hidden'); }
        })
        .catch(() => { shakeBtn.classList.add('hidden'); });
    });
  } else if (typeof DeviceMotionEvent !== 'undefined' && 'ontouchstart' in window) {
    enableShake();
  }

  /* --- 画面が消えないように（対応端末のみ） --- */
  let wakeLock = null;
  async function keepAwake() {
    if (!('wakeLock' in navigator)) return;
    try {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } catch (e) { }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') { Voice.stop(); return; }
    if (wakeLock === null) keepAwake();
  });
  document.addEventListener('click', () => keepAwake(), { once: true });

  /* --- 起動 --- */
  buildCube();
  FX.init($('fx'));
  cube.style.transform = 'rotateX(' + curX + 'deg) rotateY(' + curY + 'deg)';
  paintTurn();
  if (season() === 'ny') {
    document.body.classList.add('newyear');
    msgEl.textContent = 'おしょうがつなのだ！ ころがすのだ！';
  }
  Voice.load();
})();
