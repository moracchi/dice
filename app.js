/* =========================================================
   すごろく サイコロ
   - 3Dサイコロ / タップ＆シェイク / 出目ごとの演出＆効果音
   ========================================================= */
(() => {
  'use strict';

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
  const COUNT_START = 0.85;  // 「ピッ」を数えはじめる時間(秒)
  const COUNT_GAP = 0.23;    // 「ピッ」の間隔(秒)

  /* にじいろサイコロ（レア演出）が出る確率。1/30 = 約3.3% */
  const RAINBOW_CHANCE = 1 / 30;
  const RAINBOW = {
    msg: 'にじいろ ボーナス！ もういちど ふれるよ！',
    vibe: [70, 50, 70, 50, 70, 50, 260]
  };

  /* ---------------------------------------------------------
     2. 効果音（Web Audio APIで生成 : 音声ファイル不要）
  --------------------------------------------------------- */
  const Sound = {
    ctx: null, master: null, noiseBuf: null, fxBus: null, _charge: null,
    muted: localStorage.getItem('dice.sound') === 'off',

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
      } catch (e) { this.ctx = null; }
    },

    unlock() {
      this.init();
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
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
    count(n, sparkle) {
      if (!this.on) return;
      const bus = this.fxBus;
      const SEMI = [0, 2, 4, 5, 7, 9];
      for (let i = 0; i < n; i++) {
        const f = 523.25 * Math.pow(2, SEMI[i] / 12);
        const at = COUNT_START + i * COUNT_GAP;
        this.tone({ f, at, d: 0.13, type: 'sine', g: 0.24, bus });
        if (sparkle) this.tone({ f: f * 2, at, d: 0.1, type: 'triangle', g: 0.08, bus });
      }
      this.tone({
        f: 1046.5, at: COUNT_START + n * COUNT_GAP,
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

    click() {
      if (!this.on) return;
      this.tone({ f: 880, d: 0.07, type: 'triangle', g: 0.16 });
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
  const countEl = $('count'), auraEl = $('aura');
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
  let curX = -22, curY = -28, curZ = 0;
  let flickerTimer = null;
  let rollCount = 0;

  const easeOut = t => 1 - Math.pow(1 - t, 3.2);

  // 山なりのジャンプ（バウンド付き）
  const ARCS = [[0, 0.50, 1], [0.50, 0.76, 0.26], [0.76, 0.92, 0.07], [0.92, 1, 0]];
  function jumpHeight(t) {
    for (const [s, e, peak] of ARCS) {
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

  /* --- ころがす（power = 長押しの強さ 0〜1） --- */
  function roll(power) {
    if (rolling) return;
    rolling = true;
    Sound.unlock();
    Sound.newFxBus();

    const p = Math.max(0, Math.min(1, power === undefined ? TAP_POWER : power));

    // 出目そのものは長押しの強さに関係なく、いつでも 1〜6 が同じ確率
    const value = 1 + Math.floor(Math.random() * 6);
    const theme = THEMES[value];
    const rainbow = Math.random() < RAINBOW_CHANCE;

    rollBtn.disabled = true;
    resultEl.classList.add('rolling');
    msgEl.textContent = 'ころころころ…';
    msgEl.classList.remove('rainbow-msg');
    numEl.textContent = '?';
    numEl.classList.remove('rainbow-text');
    countEl.innerHTML = '';

    cube.classList.toggle('rainbow', rainbow);
    auraEl.classList.toggle('on', rainbow);

    // 数字をパラパラ切り替えてドキドキ演出
    clearInterval(flickerTimer);
    flickerTimer = setInterval(() => {
      numEl.textContent = 1 + Math.floor(Math.random() * 6);
    }, 75);

    // 長く溜めるほど、長く高く飛んで、よく回る
    const DUR = 1250 + 950 * p;
    const startX = curX, startY = curY, startZ = curZ;
    const [bx, by] = BASE[value];
    const extra = Math.round(p * 2);
    const targetX = reach(startX, bx, 2 + extra + Math.floor(Math.random() * 2));
    const targetY = reach(startY, by, 3 + extra + Math.floor(Math.random() * 2));
    const targetZ = reach(startZ, 0, 1 + Math.floor(Math.random() * 2));

    const throwH = Math.min(window.innerHeight * (0.14 + 0.11 * p), 95 + 75 * p);
    const sideX = (Math.random() < 0.5 ? -1 : 1) *
      Math.min(window.innerWidth * (0.1 + 0.1 * p), 50 + 45 * p);

    Sound.rattle(DUR / 1000);
    if (rainbow) Sound.rainbowRoll(DUR / 1000);
    vibrate([12, 40, 12, 40, 12, 40, 18 + 20 * p]);

    const impacts = [0.50, 0.76, 0.92];
    let nextImpact = 0;
    let lastImpactAt = -999;

    const t0 = performance.now();

    function frame(now) {
      const raw = Math.min(1, (now - t0) / DUR);
      const e = easeOut(raw);

      curX = startX + (targetX - startX) * e;
      curY = startY + (targetY - startY) * e;
      curZ = startZ + (targetZ - startZ) * e;
      cube.style.transform =
        'rotateX(' + curX + 'deg) rotateY(' + curY + 'deg) rotateZ(' + curZ + 'deg)';

      const h = jumpHeight(raw) * throwH;
      const x = sideX * (1 - e);

      // 着地の瞬間にスカッシュ
      if (nextImpact < impacts.length && raw >= impacts[nextImpact]) {
        const power = [1, 0.5, 0.28][nextImpact] * (0.85 + 0.4 * p);
        Sound.land(power);
        if (nextImpact === 0) vibrate(Math.round(16 + 26 * p));
        lastImpactAt = now;
        nextImpact++;
      }
      const u = Math.min(1, (now - lastImpactAt) / 120);
      const amp = 0.24 * (1 - u) * Math.cos(u * Math.PI * 2.2);
      const sy = 1 - amp;
      const sx = 1 + amp * 0.55;

      cubeWrap.style.transform =
        'translate3d(' + x.toFixed(2) + 'px,' + (-h).toFixed(2) + 'px,0) scale(' +
        sx.toFixed(3) + ',' + sy.toFixed(3) + ')';

      const k = h / throwH;
      shadowEl.style.transform =
        'translateX(' + (x * 0.8).toFixed(2) + 'px) scale(' + (1 - k * 0.42).toFixed(3) + ')';
      shadowEl.style.opacity = (1 - k * 0.55).toFixed(3);

      if (raw < 1) requestAnimationFrame(frame);
      else finish(value, theme, rainbow);
    }
    requestAnimationFrame(frame);
  }

  function finish(value, theme, rainbow) {
    curX = ((curX % 360) + 360) % 360;
    curY = ((curY % 360) + 360) % 360;
    curZ = ((curZ % 360) + 360) % 360;

    clearInterval(flickerTimer);
    cubeWrap.style.transform = 'translate3d(0,0,0) scale(1,1)';
    shadowEl.style.transform = 'translateX(0) scale(1)';
    shadowEl.style.opacity = '1';
    resultEl.classList.remove('rolling');
    setTheme(value);

    numEl.textContent = value;
    numEl.classList.toggle('rainbow-text', rainbow);
    msgEl.textContent = rainbow ? RAINBOW.msg : theme.msg;
    msgEl.classList.toggle('rainbow-msg', rainbow);
    replay(numEl, 'pop');
    replay(msgEl, 'pop');

    // サイコロの位置（演出の発生点）
    const r = cube.getBoundingClientRect();
    const origin = { x: r.left + r.width / 2, y: r.top + r.height / 2 };

    setTimeout(() => {
      Sound.jingle(theme);
      FX.celebrate(value, theme, origin);
      if (value === 6) replay(flashEl, 'on');

      if (rainbow) {
        FX.celebrate(6, THEMES[6], origin);
        Sound.rainbowHit();
        replay(flashEl, 'on');
        vibrate(RAINBOW.vibe);
      } else {
        vibrate(theme.vibe);
      }

      // 出た目のぶんだけ「ピッ、ピッ…」と数える
      countEl.innerHTML = '';
      for (let i = 0; i < value; i++) {
        const dot = document.createElement('i');
        dot.style.animationDelay = (COUNT_START + i * COUNT_GAP) + 's';
        countEl.appendChild(dot);
      }
      Sound.count(value, rainbow);
    }, 90);

    rolling = false;
    rollBtn.disabled = false;
    rollLabel.textContent = rainbow ? 'もういちど ころがす！' : 'ころがす！';
    rollCount++;
    if (rainbow) {
      hintEl.textContent = '🌈 ラッキー！ もういちど ふっていいよ';
    } else {
      const tips = ['ボタンを ながおしすると もっと とぶよ！',
        'がめんの まんなかを タップ しても ころがるよ'];
      if (shakeReady) tips.push('スマホを ふっても ころがるよ！');
      hintEl.textContent = tips[rollCount % tips.length];
    }
  }

  /* ---------------------------------------------------------
     5. 操作（タップ / シェイク / 音のON・OFF）
  --------------------------------------------------------- */
  /* --- 長押しチャージ --- */
  let charging = false;
  let chargeAt = 0;
  let chargeRaf = 0;
  let maxed = false;

  function chargeRatio() {
    const held = performance.now() - chargeAt;
    if (held < TAP_MIN) return 0;
    return Math.min(1, (held - TAP_MIN) / CHARGE_MAX);
  }

  function chargeFrame() {
    if (!charging) return;
    const q = chargeRatio();
    chargeFill.style.transform = 'scaleX(' + q.toFixed(3) + ')';
    cubeWrap.style.setProperty('--cq', (1 + q * 3.2).toFixed(2));
    if (q >= 1 && !maxed) {
      maxed = true;
      rollBtn.classList.add('maxed');
      rollLabel.textContent = 'はなして ドーン！';
      Sound.ding();
      vibrate([25, 40, 25]);
    } else if (!maxed && q > 0.05 && rollLabel.textContent !== 'ためてる…') {
      rollLabel.textContent = 'ためてる…';
    }
    chargeRaf = requestAnimationFrame(chargeFrame);
  }

  function beginCharge(e) {
    if (rolling || charging) return;
    if (e && e.button !== undefined && e.button !== 0) return;
    Sound.unlock();
    charging = true;
    maxed = false;
    chargeAt = performance.now();
    cubeWrap.classList.add('charging');
    rollBtn.classList.add('charging');
    Sound.chargeOn();
    chargeRaf = requestAnimationFrame(chargeFrame);
  }

  function endCharge() {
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
    roll(held < TAP_MIN ? TAP_POWER : Math.min(1, (held - TAP_MIN) / CHARGE_MAX));
  }

  rollBtn.addEventListener('pointerdown', e => { e.stopPropagation(); beginCharge(e); });
  stage.addEventListener('pointerdown', beginCharge);
  window.addEventListener('pointerup', endCharge);
  window.addEventListener('pointercancel', endCharge);
  window.addEventListener('blur', endCharge);
  rollBtn.addEventListener('contextmenu', e => e.preventDefault());
  stage.addEventListener('contextmenu', e => e.preventDefault());

  document.addEventListener('keydown', e => {
    if (e.code === 'Space' || e.code === 'Enter') {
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
    localStorage.setItem('dice.sound', Sound.muted ? 'off' : 'on');
    paintSound();
    if (!Sound.muted) { Sound.unlock(); Sound.click(); }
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
    if (d > 26 && now - lastShakeAt > 1100 && !rolling) {
      lastShakeAt = now;
      document.body.classList.remove('shaking');
      void document.body.offsetWidth;
      document.body.classList.add('shaking');
      setTimeout(() => document.body.classList.remove('shaking'), 450);
      Sound.unlock();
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
          if (res === 'granted') { localStorage.setItem('dice.shake', 'ok'); enableShake(); }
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
    try { wakeLock = await navigator.wakeLock.request('screen'); } catch (e) { }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && wakeLock === null) keepAwake();
  });
  document.addEventListener('click', () => keepAwake(), { once: true });

  /* --- 起動 --- */
  buildCube();
  FX.init($('fx'));
  cube.style.transform = 'rotateX(' + curX + 'deg) rotateY(' + curY + 'deg)';
})();
