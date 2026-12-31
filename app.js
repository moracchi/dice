/* =========================================================
   すごろく サイコロ
   - 3Dサイコロ / タップ＆シェイク / 出目ごとの演出＆効果音
   - 声：VOICEVOX:ずんだもん / VOICEVOX:四国めたん（voice/ フォルダ）
   - すごろくの進みかた（もう一回・○マス進む など）には 口を出さない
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

  /* へんしんサイコロが出る割合（せっていの「えんしゅつ」）。見ためだけで、出る目の確率は変わらない */
  const SHOW_RATE = { few: 0.25, mid: 0.6, max: 1 };
  /* スマホを振ったと みなす強さ(m/s²)。小さいほど 軽く振っても反応する */
  const SHAKE_POWER = { soft: 4.5, mid: 7, hard: 12 };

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
        Object.values(V).forEach(v => v.attach(this.ctx));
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

    /* へんしんサイコロの音 */
    ping(i) {
      this.tone({ f: [988, 1175, 1318, 1568][i % 4], d: 0.22, type: 'square', g: 0.08 });
      this.tone({ f: 2637, d: 0.1, type: 'sine', g: 0.08 });
    },
    squeak() { this.tone({ f: 1500, d: 0.09, type: 'sine', g: 0.14, glide: 2600 }); },
    shing() { this.noise({ d: 0.4, g: 0.12, f: 5200, f2: 2600, q: 5 }); this.tone({ f: 2093, d: 0.3, g: 0.06, glide: 2349 }); },
    crackle() { this.noise({ d: 0.05, g: 0.16, f: 700 + Math.random() * 1400, q: 1 }); },
    whoosh(sec) { this.noise({ d: sec, g: 0.3, f: 260, f2: 2400, q: 0.6 }); },
    spook() {
      this.tone({ f: 520, d: 0.9, type: 'sine', g: 0.14, glide: 980 });
      this.tone({ f: 980, at: 0.8, d: 1.1, type: 'sine', g: 0.14, glide: 440 });
    },
    poof() { this.noise({ d: 0.28, g: 0.24, f: 1200, f2: 260, q: 0.5 }); },
    coin(at = 0) {
      this.tone({ f: 1976, at, d: 0.09, type: 'square', g: 0.07 });
      this.tone({ f: 2637, at: at + 0.07, d: 0.35, type: 'square', g: 0.07 });
    },
    crack() { for (let i = 0; i < 4; i++) this.noise({ at: i * 0.025, d: 0.03, g: 0.24, f: 2600, q: 2 }); },
    pop() { this.noise({ d: 0.09, g: 0.5, f: 1700, f2: 500, q: 0.4 }); },
    blip(i) { this.tone({ f: 700 + (i % 3) * 180, d: 0.12, type: 'sine', g: 0.12, glide: 1300 - (i % 3) * 250 }); },
    suck(sec) { this.tone({ f: 620, d: sec, type: 'sawtooth', g: 0.07, glide: 60 }); this.noise({ d: sec, g: 0.2, f: 1600, f2: 90, q: 0.7 }); },
    tick() { this.tone({ f: 1200, d: 0.035, type: 'square', g: 0.09 }); },
    note(f) { this.tone({ f, d: 0.42, type: 'triangle', g: 0.26 }); this.tone({ f: f * 2, d: 0.25, type: 'sine', g: 0.08 }); },
    koto(i) { this.tone({ f: [330, 349, 440, 494, 523, 659, 698, 880][i % 8], d: 0.7, type: 'triangle', g: 0.22 }); },
    taiko(p) { this.tone({ f: 130, d: 0.35, type: 'sine', g: 0.5 * p, glide: 62 }); this.noise({ d: 0.05, g: 0.16 * p, f: 500 }); },
    clap() { this.noise({ d: 0.07, g: 0.5, f: 1500, q: 0.7 }); this.noise({ at: 0.012, d: 0.06, g: 0.3, f: 1100, q: 0.7 }); },
    cup() { this.noise({ d: 0.05, g: 0.3, f: 900 + Math.random() * 900, q: 2.5 }); this.noise({ at: 0.04, d: 0.04, g: 0.18, f: 1600, q: 3 }); },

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
     2.5 ずんだもんと 四国めたんの声
     voice/zunda.mp3・metan.mp3 に それぞれのセリフが1本で入っていて、
     voice/voice.js の表（はじまり・長さ・字幕）を見て 切り出して鳴らす。
     声が読みこめなくても、字幕と効果音だけで そのまま遊べる
  --------------------------------------------------------- */
  /* だれがしゃべるか： duo=ふたり z=ずんだもん m=四国めたん none=なし */
  let cast = { duo: 'duo', z: 'z', m: 'm', none: 'none', off: 'none' }[store.get('voice')] || 'duo';
  const inCast = who => cast === 'duo' || cast === who;

  function makeVoice(who) {
    const info = (window.VOICES || {})[who] || { lines: {} };
    return {
      lines: info.lines,
      buf: null, raw: null, asked: false, shift: 0, ctx: null, bus: null, ana: null, wave: null,
      live: [], endAt: 0,

      get ready() { return Sound.on && inCast(who) && !!this.buf; },

      load() {
        if (this.asked || !info.file || !window.fetch) return;
        this.asked = true;
        fetch(info.file)
          .then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); })
          .then(raw => {
            this.raw = raw;
            const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
            let oc = null;
            try { oc = new OC(1, 1, 24000); } catch (e) { }
            this.decode(oc || this.ctx);
          })
          .catch(() => { this.asked = false; });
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
        const v = this.lines[key];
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
        talkLoop();
      },

      stop() {
        this.live.forEach(s => { try { s.stop(); } catch (e) { } });
        this.live = [];
        this.endAt = 0;
      },

      /* いまの声の大きさ 0〜1（コマの口パク用） */
      level() {
        if (!this.ana || this.ctx.currentTime >= this.endAt) return 0;
        this.ana.getByteTimeDomainData(this.wave);
        let m = 0;
        for (const x of this.wave) m = Math.max(m, Math.abs(x - 128));
        return Math.min(1, m / 60);
      }
    };
  }
  const V = { z: makeVoice('z'), m: makeVoice('m') };
  const loadVoices = () => Object.keys(V).forEach(w => { if (inCast(w)) V[w].load(); });
  function stopVoices() {
    Object.values(V).forEach(v => v.stop());
    if (!Sound.ctx) return;
    const g = Sound.master.gain;
    g.cancelScheduledValues(0);
    g.setTargetAtTime(0.85, Sound.t, 0.03);
  }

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

        case 'text':
          c.font = '900 ' + (s * 2) + 'px sans-serif';
          c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText(p.txt, 0, 0);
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
        shape: o.shape || 'circle', txt: o.txt || '',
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
  const diceArea = $('diceArea'), prop = $('prop'), propBack = $('propBack');
  const resultEl = $('result'), numEl = $('resultNum'), msgEl = $('resultMsg');
  const rollBtn = $('rollBtn'), shakeBtn = $('shakeBtn'), hintEl = $('hint');
  const chargeFill = $('chargeFill'), rollLabel = $('rollLabel');
  const auraEl = $('aura'), trackEl = $('track'), toastEl = $('toast');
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
  let modal = null;         // ひらいている画面（せってい・カード・ずかん）
  let curX = -22, curY = -28, curZ = 0;
  let flickerTimer = null;
  let rollCount = 0;
  let lastValue = 0, streak = 0;
  let guess = 0, stars = 0;

  const rnd = n => Math.floor(Math.random() * n);
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const span = (t, a, b) => clamp((t - a) / (b - a));          // a〜b の間を 0〜1 に
  const hump = u => 4 * u * (1 - u);                            // 0→1→0 の山
  const easeOut = t => 1 - Math.pow(1 - t, 3.2);
  const smooth = t => t * t * (3 - 2 * t);
  const spring = u => 1 - Math.pow(1 - u, 2) * Math.cos(u * Math.PI * 3);

  // 山なりのジャンプ（バウンド付き） [はじまり, おわり, 高さ]
  const ARCS = [[0, 0.50, 1], [0.50, 0.76, 0.26], [0.76, 0.92, 0.07], [0.92, 1, 0]];
  const MOCHI_ARCS = [[0, 0.30, 1], [0.30, 0.53, 0.6], [0.53, 0.70, 0.34],
    [0.70, 0.83, 0.18], [0.83, 0.93, 0.08], [0.93, 1, 0]];
  const TUNE_ARCS = [...Array(7)].map((_, i) => [i * 0.133, (i + 1) * 0.133, 0.5]).concat([[0.931, 1, 0]]);
  const TUNE = [523, 523, 784, 784, 880, 880, 784];   // きらきらぼし
  const NO_ARCS = [[0, 1, 0]];

  function jumpHeight(arcs, t) {
    for (const [s, e, peak] of arcs) if (t >= s && t <= e) return peak * hump((t - s) / (e - s));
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
  let lead = 'z';           // いま 話を進めている人

  const other = () => (cast === 'duo' ? (lead === 'z' ? 'm' : 'z') : lead);
  function nextLead() {
    if (cast === 'duo') lead = lead === 'z' ? 'm' : 'z';
    else lead = cast === 'm' ? 'm' : 'z';
  }

  function later(fn, sec) { timers.push(setTimeout(fn, sec * 1000)); }

  function hush() {
    timers.forEach(clearTimeout);
    timers = [];
    showUntil = 0;
    stopVoices();
  }

  function setMsg(text, who) {
    msgEl.textContent = text;
    msgEl.dataset.who = cast === 'duo' && who || '';
    replay(msgEl, 'pop');
  }

  // セリフを at 秒後に言う（字幕も出す）。声の長さを返す
  function say(key, at = 0, who = lead) {
    const v = V[who].lines[key];
    if (!v) return 0;
    V[who].play(key, at);
    if (at > 0) later(() => setMsg(v[2], who), at); else setMsg(v[2], who);
    return v[1];
  }

  // 同じセリフが つづかないように えらぶ
  const lastPick = {};
  function pick(name, keys) {
    let k = keys[rnd(keys.length)];
    if (k === lastPick[name]) k = keys[(keys.indexOf(k) + 1) % keys.length];
    return (lastPick[name] = k);
  }

  /* --- コマ（しゃべって、数にあわせて進む）。ふたりのときは ゴールに めたんのコマ --- */
  const mainPawn = $('pawnBtn'), subPawn = $('pawnBtn2');
  const pawnOf = who => (cast === 'duo' && who === 'm' ? subPawn : mainPawn);
  function pawnGo(i) {
    trackEl.style.setProperty('--i', i);
    for (let n = 1; n <= 6; n++) $('tile' + n).classList.toggle('lit', n <= i);
  }
  const pawnHop = btn => replay(btn.querySelector('.pawn'), 'hop');
  const pawnSleep = on => [mainPawn, subPawn].forEach(b => b.querySelector('.pawn').classList.toggle('sleep', on));

  let mouthRaf = 0;
  function talkLoop() {
    if (mouthRaf) return;
    const loop = () => {
      let busy = false;
      for (const w of ['z', 'm']) {
        if (!inCast(w)) continue;
        busy = busy || (V[w].ctx && V[w].ctx.currentTime < V[w].endAt);
        pawnOf(w).querySelector('.mouth').setAttribute('ry', (1.6 + V[w].level() * 5.4).toFixed(1));
      }
      mouthRaf = busy ? requestAnimationFrame(loop) : 0;
    };
    mouthRaf = requestAnimationFrame(loop);
  }

  function paintCast() {
    if (!inCast(lead) || cast === 'none') lead = cast === 'm' ? 'm' : 'z';
    document.body.dataset.cast = cast;
  }

  /* --- お正月・年末 --- */
  function season() {
    const d = new Date(), m = d.getMonth() + 1, day = d.getDate();
    if (m === 1 && day <= 7) return 'ny';
    if (m === 12 && day >= 28) return 'eve';
    return '';
  }

  /* ---------------------------------------------------------
     5. へんしんサイコロ（ずかんに のる 20しゅるい）
     どれも見ためだけ。出る目は 先に決まっていて、演出では変わらない

     dur   ころがる時間(ms)       arcs  はずみかた       spin 回転数 [x,y,z]
     move  コマごとの動き (t:0〜1, s:{x,y,k:大きさ,a:見えぐあい,shadow}, env)
     land  着地のたび (何回目, 強さ, env)          tick  つぶを出す
     at    [[時刻, やること]…]   turn  回転の進みかた   keep  止まっても prop を残す
  --------------------------------------------------------- */
  const puff = (env, o) => FX.add(FX.make(Object.assign({ x: env.px, y: env.py }, o)));
  const burst = (env, n, o) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 2 + Math.random() * 7;
      puff(env, Object.assign({ vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, size: 4 + Math.random() * 6, maxLife: 55 },
        typeof o === 'function' ? o(i) : o));
    }
  };
  const some = a => a[rnd(a.length)];

  const EGG = '<svg viewBox="0 0 100 110"><g class="shell-b"><path d="M8 62 L22 54 L34 64 L48 53 L62 65 L76 54 L92 62 C92 92 74 108 50 108 C26 108 8 92 8 62Z" fill="#fff3d6" stroke="#e3c890" stroke-width="2"/></g>' +
    '<g class="shell-t"><path d="M8 63 C8 30 28 2 50 2 C72 2 92 30 92 63 L76 55 L62 66 L48 54 L34 65 L22 55Z" fill="#fff3d6" stroke="#e3c890" stroke-width="2"/><circle cx="34" cy="30" r="6" fill="#ffc46b"/><circle cx="64" cy="22" r="4.5" fill="#ff9ab5"/><circle cx="70" cy="44" r="6.500" fill="#8fd7ff"/></g>' +
    '<path class="crack" d="M8 62 L22 54 L34 64 L48 53 L62 65 L76 54 L92 62" fill="none" stroke="#7a5a2a" stroke-width="3"/></svg>';
  const UFO = '<svg viewBox="0 0 160 200"><path class="beam" d="M58 62 L102 62 L134 196 L26 196Z" fill="#fff6a0" opacity=".55"/><ellipse cx="80" cy="34" rx="32" ry="28" fill="#bdf1ff"/><circle cx="80" cy="32" r="13" fill="#9be15d"/><circle cx="75" cy="30" r="3" fill="#20301a"/><circle cx="85" cy="30" r="3" fill="#20301a"/><ellipse cx="80" cy="52" rx="76" ry="20" fill="#b9bfd6"/><ellipse cx="80" cy="47" rx="58" ry="11" fill="#dfe4f5"/><circle cx="30" cy="55" r="5" fill="#ff5a7a"/><circle cx="62" cy="62" r="5" fill="#ffe14d"/><circle cx="98" cy="62" r="5" fill="#5fe08a"/><circle cx="130" cy="55" r="5" fill="#5fb8ff"/></svg>';
  const BALLOON = '<svg viewBox="0 0 100 190"><path d="M50 108 Q42 140 50 186" fill="none" stroke="#fff" stroke-width="2.500"/><path d="M43 112 L57 112 L50 102Z" fill="#d63b56"/><ellipse cx="50" cy="54" rx="42" ry="50" fill="#ff5a78"/><ellipse cx="35" cy="34" rx="8" ry="14" fill="#ffb3c1" transform="rotate(24 35 34)"/></svg>';
  const EARS = '<svg viewBox="0 0 100 100"><path d="M8 14 L14 -22 L44 2Z M92 14 L86 -22 L56 2Z" fill="#f6a94a" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><path d="M17 4 L19 -11 L32 0Z M83 4 L81 -11 L68 0Z" fill="#ffd0d8"/><g stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M-16 46 L4 50 M-16 64 L4 62 M116 46 L96 50 M116 64 L96 62"/></g></svg>';

  const KINDS = [
    { id: 'mochi', name: 'ずんだもち', icon: '🍡', star: 1, dur: 2600, arcs: MOCHI_ARCS, squash: 0.62,
      land(i, p) { Sound.boing(p); } },
    { id: 'mini', name: 'ミニミニ', icon: '🐜', star: 1, dur: 2300, arcs: NO_ARCS,
      move(t, s, env) {
        const w = Math.sin(t * Math.PI * 6);
        s.k = 1 - 0.66 * Math.min(1, t / 0.12) * Math.min(1, (1 - t) / 0.12);
        s.x = w * env.W * 0.34 * (1 - t);
        s.y = -Math.abs(Math.sin(t * Math.PI * 9)) * env.D * 0.5 * (1 - t) + env.D * (1 - s.k) * 0.5;
      },
      at: [0.08, 0.25, 0.42, 0.58, 0.75, 0.92].map(t => [t, () => Sound.squeak()]) },
    { id: 'ice', name: 'つるつる こおり', icon: '🧊', star: 1, dur: 2500, arcs: NO_ARCS, spin: [0, 3, 0],
      move(t, s, env) { s.x = Math.sin(t * Math.PI * 4) * (env.W / 2 - env.D * 0.55) * Math.pow(1 - t, 0.8); },
      tick(env) { puff(env, { y: env.py + env.D * 0.5, vx: (Math.random() - 0.5) * 3, vy: -1 - Math.random() * 2, g: 0.08, size: 5 + rnd(5), color: some(['#fff', '#bfeaff']), shape: 'spark', maxLife: 40 }); },
      at: [0.02, 0.13, 0.37, 0.62, 0.87].map(t => [t, () => Sound.shing()]) },
    { id: 'fire', name: 'メラメラ ほのお', icon: '🔥', star: 1, dur: 2100,
      tick(env) {
        Sound.crackle();
        for (let i = 0; i < 4; i++) puff(env, { x: env.px + (Math.random() - 0.5) * env.D, y: env.py + env.D * 0.3, vx: (Math.random() - 0.5) * 1.5, vy: -2 - Math.random() * 4, g: -0.06, size: 9 + rnd(12), color: some(['#ff5a1f', '#ff9a1f', '#ffe14d']), maxLife: 30 });
      } },
    { id: 'balloon', name: 'ふわふわ ふうせん', icon: '🎈', star: 1, dur: 3300, arcs: NO_ARCS, spin: [0, 1, 0], prop: BALLOON,
      turn: t => smooth(span(t, 0.56, 0.86)),
      move(t, s, env) {
        // 風船が画面に入るように、とんでいる間は すこし小さくする
        s.k = 1 - 0.4 * span(t, 0, 0.1) * (1 - span(t, 0.62, 0.78));
        if (t < 0.58) { const u = smooth(t / 0.58); s.y = env.D * (0.2 * span(t, 0, 0.1) - 0.38 * u); s.x = Math.sin(t * 14) * env.D * 0.4 * u; }
        else if (t < 0.72) { const u = (t - 0.58) / 0.14; s.y = -env.D * 0.18 * (1 - u * u); s.x = Math.sin(0.58 * 14) * env.D * 0.4 * (1 - u); }
        else s.y = -env.D * 0.16 * hump(span(t, 0.72, 0.9));
        prop.style.transform = 'translate(' + s.x + 'px,' + (s.y - env.D * 0.78) + 'px) rotate(' + Math.sin(t * 14 + 1) * 5 + 'deg) scale(' + Math.min(0.5, t * 6) + ')';
      },
      at: [[0.58, env => { Sound.pop(); prop.innerHTML = ''; const y = env.py; env.py -= env.D; burst(env, 16, { color: '#ff5a78', shape: 'triangle' }); env.py = y; }],
        [0.72, () => Sound.land(1)], [0.9, () => Sound.land(0.4)]] },
    { id: 'neko', name: 'ねこ', icon: '🐱', star: 1, dur: 2100, keep: true,
      land(i, p, env) { Sound.land(p * 0.7); puff(env, { txt: '🐾', shape: 'text', y: env.py + env.D * 0.4, vx: (i - 1) * 2, vy: -2, g: 0.02, size: 13, vr: 0, rot: 0, maxLife: 80 }); },
      end(env) { prop.innerHTML = EARS; prop.style.transform = ''; replay(prop, 'pop'); return 'nya'; } },
    { id: 'music', name: 'きらきら おんがく', icon: '🎵', star: 1, dur: 2900, arcs: TUNE_ARCS, squash: 0.3,
      land(i, p, env) {
        Sound.note(TUNE[i]);
        puff(env, { txt: some(['♪', '♫']), shape: 'text', vx: (i % 2 ? 1 : -1) * (2 + Math.random() * 2), vy: -5, g: 0.05, size: 16, color: some(['#ffe14d', '#8bf6a8', '#7fe3ff', '#ff9ad5']), vr: 0, rot: 0, maxLife: 80 });
      } },
    { id: 'giant', name: 'きょだい', icon: '🦣', star: 2, dur: 2300,
      move(t, s) { s.k = 1 + 0.7 * Math.min(1, t / 0.2) * Math.min(1, (1 - t) / 0.1); s.y *= 0.35; },
      land(i, p) { Sound.quake(p); if (i < 2) quakeScreen(); if (!i) vibrate([120, 30, 60]); } },
    { id: 'pinball', name: 'ピンボール', icon: '🎯', star: 2, dur: 2700, arcs: NO_ARCS, fly: true, turn: t => t,
      move(t, s, env) {
        const P = [[0, 0], [env.left, env.up * 0.35], [env.right, env.up * 0.8], [env.left * 0.3, env.up], [env.left, env.D * 0.4], [env.right, env.up * 0.3], [0, env.up * 0.9], [0, 0]];
        const q = Math.min(6.999, t * 7), i = Math.floor(q), u = q - i;
        s.x = P[i][0] + (P[i + 1][0] - P[i][0]) * u;
        s.y = P[i][1] + (P[i + 1][1] - P[i][1]) * u;
        s.k = 1 - 0.35 * Math.min(1, t * 8) * Math.min(1, (1 - t) * 8);
        s.shadow = 0;
      },
      at: [1, 2, 3, 4, 5, 6, 7].map(i => [i / 7 - 0.001, env => { Sound.ping(i); burst(env, 9, { shape: 'star', color: some(['#ffe14d', '#ff9ad5', '#7fe3ff']) }); vibrate(12); }]) },
    { id: 'ghost', name: 'ヒュ〜ドロ おばけ', icon: '👻', star: 2, dur: 2800, arcs: NO_ARCS,
      move(t, s, env) {
        const gone = span(t, 0.3, 0.42) * (1 - span(t, 0.58, 0.72));
        s.a = (0.55 + 0.45 * span(t, 0.8, 1)) * (1 - gone);
        s.x = Math.sin(t * Math.PI * 3) * env.W * 0.26 * (1 - t);
        s.y = -env.D * 0.45 * Math.sin(t * Math.PI) - Math.sin(t * 26) * 8 * (1 - t);
        s.shadow = 0.3;
      },
      at: [[0, () => Sound.spook()]] },
    { id: 'bunshin', name: 'ぶんしんの じゅつ', icon: '🥷', star: 2, dur: 2700,
      begin(env) {
        Sound.poof();
        env.clones = [0, 1, 2, 3].map(() => {
          const c = cubeWrap.cloneNode(true);
          c.removeAttribute('id'); c.classList.add('clone');
          c.firstElementChild.removeAttribute('id');
          diceArea.appendChild(c);
          return c;
        });
      },
      move(t, s, env) {
        s.k = 1 - 0.35 * Math.sin(Math.min(1, t * 1.15) * Math.PI);
        const R = Math.min(env.D * 0.95, env.W / 2 - env.D * 0.35) * Math.sin(Math.min(1, t / 0.84) * Math.PI);
        env.clones.forEach((c, i) => {
          const a = t * 11 + i * Math.PI / 2;
          c.style.transform = 'translate3d(' + (Math.cos(a) * R).toFixed(1) + 'px,' + (Math.sin(a) * R * 0.55 - env.D * 0.1).toFixed(1) + 'px,0) scale(.5)';
          c.firstElementChild.style.transform = 'rotateX(' + (curX + i * 70) + 'deg) rotateY(' + (curY * (i % 2 ? -1 : 1)) + 'deg)';
        });
      },
      at: [[0.84, env => { env.clones.forEach(c => c.remove()); Sound.poof(); burst(env, 18, { color: '#fff', shape: 'circle' }); }]],
      end(env) { env.clones.forEach(c => c.remove()); } },
    { id: 'egg', name: 'たまごから うまれた', icon: '🥚', star: 2, dur: 3100, arcs: NO_ARCS, prop: EGG,
      move(t, s, env) {
        const y = -env.D * (0.55 * hump(span(t, 0, 0.3)) + 0.2 * hump(span(t, 0.3, 0.48)));
        const shake = t > 0.52 && t < 0.8 ? Math.sin(t * 190) * 7 : Math.sin(t * 16) * 14 * (1 - span(t, 0.3, 0.5));
        prop.style.transform = 'translateY(' + y + 'px) rotate(' + shake + 'deg) scale(1.12)';
        s.x = s.y = 0;
        s.k = t < 0.8 ? 0.001 : Math.max(0.001, spring(span(t, 0.8, 1)));
      },
      at: [[0.3, () => Sound.land(0.9)], [0.48, () => Sound.land(0.5)],
        [0.56, () => { Sound.crack(); prop.classList.add('c1'); }], [0.68, () => { Sound.crack(); prop.classList.add('c2'); }],
        [0.8, env => { Sound.crack(); Sound.pop(); prop.classList.add('open'); burst(env, 18, { shape: 'spark', color: '#ffe14d' }); }]] },
    { id: 'roulette', name: 'ドキドキ ルーレット', icon: '🎰', star: 2, dur: 3000, arcs: NO_ARCS, spin: [6, 0, 0], turn: t => 1 - Math.pow(1 - t, 3.6),
      begin(env) { env.q = Math.floor(curX / 90); },
      move(t, s, env) { const q = Math.floor((curX + 45) / 90); if (q !== env.q) { env.q = q; Sound.tick(); } s.x = s.y = 0; },
      end() { Sound.ding(); } },
    { id: 'gold', name: 'おうごん', icon: '👑', star: 3, dur: 2300, party: true,
      land(i, p, env) {
        Sound.land(p); Sound.coin(); Sound.coin(0.09);
        burst(env, 14, () => ({ color: some(['#ffd23c', '#fff0a0', '#ffb400']), size: 6 + rnd(5), g: 0.3, maxLife: 70 }));
      } },
    { id: 'rocket', name: 'ロケット', icon: '🚀', star: 3, dur: 3500, arcs: NO_ARCS, fly: true,
      turn: t => smooth(span(t, 0.5, 0.9)),
      move(t, s, env) {
        const H = window.innerHeight * 1.1;
        s.x = 0; s.y = 0;
        if (t < 0.5) s.x = Math.sin(t * 400) * 5 * t;
        else if (t < 0.66) { const u = (t - 0.5) / 0.16; s.y = -H * u * u; }
        else if (t < 0.76) s.y = -H;
        else if (t < 0.86) { const u = (t - 0.76) / 0.1; s.y = -H * (1 - u); }
        else s.y = -env.D * 0.35 * hump(span(t, 0.86, 0.97));
      },
      tick(env, t) {
        if (t > 0.66) return;
        for (let i = 0; i < 4; i++) puff(env, { x: env.px + (Math.random() - 0.5) * env.D * 0.6, y: env.py + env.D * 0.55, vx: (Math.random() - 0.5) * 5, vy: 2 + Math.random() * 4, g: 0, size: 8 + rnd(12), color: some(t < 0.45 ? ['#fff', '#d8d8e8'] : ['#ff7a1f', '#ffd23c', '#fff']), maxLife: 34 });
      },
      at: [[0.48, () => { Sound.whoosh(0.9); vibrate(300); }], [0.86, env => { Sound.quake(1.1); quakeScreen(); burst(env, 20, { color: '#e8dccb', size: 9 }); }], [0.97, () => Sound.land(0.5)]] },
    { id: 'ufo', name: 'ユーフォー', icon: '🛸', star: 3, dur: 3500, arcs: NO_ARCS, prop: UFO, fly: true,
      turn: t => span(t, 0.1, 0.82),
      move(t, s, env) {
        const top = -env.D * 0.42, inn = smooth(span(t, 0, 0.14)), out = Math.pow(span(t, 0.8, 0.98), 2);
        const x = env.W * 0.7 * (1 - inn) - env.W * out + (t > 0.36 && t < 0.62 ? Math.sin(t * 60) * env.D * 0.25 : 0);
        prop.style.transform = 'translate(' + x + 'px,' + (top - env.D * 0.6 * out) + 'px) rotate(' + Math.sin(t * 22) * 6 + 'deg) scale(1.05)';
        prop.classList.toggle('beam-on', (t > 0.14 && t < 0.36) || (t > 0.62 && t < 0.76));
        const lift = t < 0.62 ? smooth(span(t, 0.16, 0.36)) : 1 - Math.pow(span(t, 0.62, 0.76), 2);
        s.x = lift > 0.98 ? x : 0;
        s.y = -env.D * 0.86 * lift - env.D * 0.14 * hump(span(t, 0.76, 0.9));
        s.k = Math.max(0.001, 1 - lift);
      },
      at: [0.02, 0.1, 0.18, 0.26, 0.34, 0.42, 0.5, 0.58, 0.66, 0.84].map((t, i) => [t, () => Sound.blip(i)]).concat([[0.76, () => Sound.land(1.1)]]) },
    { id: 'hole', name: 'ブラックホール', icon: '🌀', star: 3, dur: 3200, arcs: NO_ARCS, back: '<i class="vortex"></i>', turn: t => t,
      move(t, s, env) {
        const open = smooth(span(t, 0, 0.16)) * (1 - span(t, 0.72, 0.88));
        propBack.style.transform = 'scale(' + (open * (1.9 + 0.12 * Math.sin(t * 60))).toFixed(3) + ') rotate(' + (-t * 1500) + 'deg)';
        s.x = 0;
        const u = span(t, 0.62, 0.84);
        s.k = Math.max(0.001, t < 0.62 ? 1 - Math.pow(span(t, 0.12, 0.46), 1.6) : smooth(span(t, 0.62, 0.74)));
        s.y = -env.D * 0.5 * hump(u) - env.D * 0.12 * hump(span(t, 0.84, 0.95));
        s.shadow = t < 0.6 ? 0 : 1;
      },
      at: [[0.1, () => Sound.suck(1.2)], [0.62, env => { Sound.boing(1); burst(env, 24, { shape: 'spark', color: some(['#c9a4ff', '#7fe3ff']) }); }], [0.84, () => Sound.land(1)], [0.95, () => Sound.land(0.4)]] },
    { id: 'rainbow', name: 'にじいろ', icon: '🌈', star: 3, dur: 2000, party: true,
      begin() { Sound.rainbowRoll(2); auraEl.classList.add('on'); } },
    { id: 'shogatsu', name: 'おしょうがつ', icon: '🎍', star: 3, dur: 2600, arcs: MOCHI_ARCS, party: true, only: 'ny', note: '1がつ 1〜7にち だけ',
      land(i, p, env) {
        Sound.taiko(p); Sound.koto(i * 2); Sound.koto(i * 2 + 1);
        puff(env, { txt: some(['🎍', '🌅', '🧧', '🎴']), shape: 'text', vx: (i % 2 ? 1 : -1) * 3, vy: -6, g: 0.12, size: 15, vr: 0, rot: 0, maxLife: 90 });
      } },
    { id: 'fake', name: 'みせかけ', icon: '🎭', star: 2 }
  ];
  const kindOf = id => KINDS.find(k => k.id === id);

  /* --- ずかん --- */
  let zukan = {};
  try { zukan = JSON.parse(store.get('zukan')) || {}; } catch (e) { }
  let nextKind = '';        // ずかんで「つぎに ころがす」に えらんだもの
  let lastKind = '';
  let showRate = SHOW_RATE[store.get('show')] ? store.get('show') : 'mid';
  const found = () => KINDS.filter(k => zukan[k.id]).length;

  function chooseKind(value, tenth) {
    const can = k => (k.id !== 'fake' || value > 1) && (!k.only || k.only === season());
    if (nextKind) {
      const k = kindOf(nextKind);
      if (k.id === 'fake' && value === 1) return null;   // 1より小さい目は ないので、つぎに持ちこし
      nextKind = '';
      return k;
    }
    let list = KINDS.filter(can);
    if (tenth) {
      const fresh = list.filter(k => !zukan[k.id]);
      if (fresh.length) list = fresh;                    // 10かいごとに、まだ見ていないものが 必ず出る
    } else if (Math.random() >= SHOW_RATE[showRate]) return null;
    list = list.filter(k => k.id !== lastKind || list.length === 1);
    const w = k => [0, 6, 3.5, 1.6][k.star] * (zukan[k.id] ? 1 : 1.6) * (k.only ? 3 : 1);
    let r = Math.random() * list.reduce((n, k) => n + w(k), 0);
    for (const k of list) if ((r -= w(k)) < 0) return k;
    return list[0];
  }

  /* --- ころがす（power = 長押し・振りの強さ 0〜1） --- */
  const GO = ['go1', 'go2', 'go3', 'go4', 'go5', 'go6'];
  const DRESS = KINDS.map(k => k.id);

  function roll(power, opening) {
    if (rolling || modal || shaking) return;
    passTurn();
    rolling = true;
    hush();
    awake();
    nextLead();
    Sound.unlock();
    Sound.newFxBus();

    const p = clamp(power === undefined ? TAP_POWER : power);

    // 出目そのものは長押しの強さや演出に関係なく、いつでも 1〜6 が同じ確率
    const value = 1 + Math.floor(Math.random() * 6);
    const year = String(new Date().getFullYear());
    const first = season() === 'ny' && store.get('ny') !== year;
    const tenth = (rollCount + 1) % 10 === 0;
    const kind = first ? kindOf('shogatsu') : chooseKind(value, tenth);
    lastKind = kind ? kind.id : '';

    rollBtn.disabled = true;
    resultEl.classList.add('rolling');
    numEl.classList.remove('rainbow-text');
    toastEl.classList.remove('show');
    pawnGo(0);

    // その年さいしょの1回（1/1〜1/7）だけ、ごあいさつしてから投げる
    let wait = 0;
    if (first) {
      store.set('ny', year);
      say('ny_roll');
      if (V[lead].ready) wait = 2300;
    } else {
      say(opening || (kind && kind.id !== 'fake' ? 'k_' + kind.id : pick('go', GO)));
    }

    const start = () => {
      cubeWrap.classList.remove('charging');
      DRESS.forEach(id => cube.classList.toggle(id, !!kind && kind.id === id));
      auraEl.classList.remove('on');
      prop.className = 'prop'; prop.innerHTML = ''; prop.style.transform = '';
      propBack.innerHTML = '';

      // 数字をパラパラ切り替えてドキドキ演出
      numEl.textContent = '?';
      clearInterval(flickerTimer);
      flickerTimer = setInterval(() => { numEl.textContent = 1 + rnd(6); }, 75);

      const end = voice => finish(value, kind, first, tenth, voice);
      if (kind && kind.id === 'fake') {
        // いちど 小さい目で止まって、ほんとうの目へ コロンと転ぶ
        const lows = [];
        for (let n = 1; n < value; n++) if (n !== 7 - value) lows.push(n);
        const fake = lows[rnd(lows.length)];
        throwDice(fake, p, null, () => tip(fake, value, end));
      } else {
        throwDice(value, p, kind, end);
      }
    };
    if (wait) { cubeWrap.classList.add('charging'); setTimeout(start, wait); } else start();
  }

  function throwDice(face, p, kind, done) {
    const K = kind || {};
    const arcs = K.arcs || ARCS;
    const DUR = Math.max(K.dur || 0, 1250 + 950 * p);   // 長く溜めるほど、長く高く飛んで、よく回る

    const startX = curX, startY = curY, startZ = curZ;
    const [bx, by] = BASE[face];
    const extra = Math.round(p * 2);
    const spin = K.spin || [2 + extra + rnd(2), 3 + extra + rnd(2), 1 + rnd(2)];
    const targetX = reach(startX, bx, spin[0]);
    const targetY = reach(startY, by, spin[1]);
    const targetZ = reach(startZ, 0, spin[2]);

    const throwH = Math.min(window.innerHeight * (0.14 + 0.11 * p), 95 + 75 * p);
    const sideX = (Math.random() < 0.5 ? -1 : 1) *
      Math.min(window.innerWidth * (0.1 + 0.1 * p), 50 + 45 * p);

    // サイコロが止まる場所と、画面のはしまでの きょり
    const D = cube.offsetWidth, box = diceArea.getBoundingClientRect(), W = stage.clientWidth;
    const cx = box.left + box.width / 2, cy = shadowEl.offsetTop + box.top - D * 0.42;
    const env = { D, W, px: cx, py: cy, left: -(cx - D * 0.36), right: window.innerWidth - cx - D * 0.36, up: -(cy - D * 0.36) };

    if (K.prop) prop.innerHTML = K.prop;
    if (K.back) propBack.innerHTML = K.back;
    stage.classList.toggle('fly', !!K.fly);
    const events = (K.at || []).slice();
    if (arcs !== NO_ARCS) Sound.rattle(DUR / 1000);
    if (K.begin) K.begin(env);
    vibrate([12, 40, 12, 40, 12, 40, 18 + 20 * p]);

    let nextImpact = 0, lastImpactAt = -999, lastPower = 0, tickAt = 0;
    const t0 = performance.now();

    function frame(now) {
      const raw = clamp((now - t0) / DUR);
      const e = (K.turn || easeOut)(raw);

      curX = startX + (targetX - startX) * e;
      curY = startY + (targetY - startY) * e;
      curZ = startZ + (targetZ - startZ) * e;
      cube.style.transform =
        'rotateX(' + curX + 'deg) rotateY(' + curY + 'deg) rotateZ(' + curZ + 'deg)';

      const s = { x: arcs === NO_ARCS ? 0 : sideX * (1 - e), y: -jumpHeight(arcs, raw) * throwH, k: 1, a: 1, shadow: 1 };
      if (K.move) K.move(raw, s, env);
      env.px = cx + s.x; env.py = cy + s.y;

      // 着地の瞬間にスカッシュ
      if (nextImpact < arcs.length - 1 && raw >= arcs[nextImpact][1]) {
        const root = Math.sqrt(arcs[nextImpact][2]);
        const hit = root * (0.85 + 0.4 * p);
        if (K.land) K.land(nextImpact, hit, env); else Sound.land(hit);
        if (nextImpact === 0 && K.id !== 'giant') vibrate(Math.round(16 + 26 * p));
        lastImpactAt = now;
        lastPower = K.squash ? K.squash * root : 0.24;
        nextImpact++;
      }
      while (events.length && raw >= events[0][0]) events.shift()[1](env);
      if (K.tick && now - tickAt > 45 && raw < 0.95) { tickAt = now; K.tick(env, raw); }

      const u = Math.min(1, (now - lastImpactAt) / (K.squash ? 260 : 120));
      const amp = lastPower * (1 - u) * Math.cos(u * Math.PI * 2.2);
      cubeWrap.style.transform =
        'translate3d(' + s.x.toFixed(2) + 'px,' + s.y.toFixed(2) + 'px,0) scale(' +
        ((1 + amp * 0.55) * s.k).toFixed(3) + ',' + ((1 - amp) * s.k).toFixed(3) + ')';
      cube.style.setProperty('--ga', s.a.toFixed(3));

      const k = clamp(-s.y / throwH);
      shadowEl.style.transform =
        'translateX(' + (s.x * 0.8).toFixed(2) + 'px) scale(' + ((1 - k * 0.42) * s.k).toFixed(3) + ')';
      shadowEl.style.opacity = ((1 - k * 0.55) * s.shadow).toFixed(3);

      if (raw < 1) { requestAnimationFrame(frame); return; }
      settle();
      const voice = K.end && K.end(env);
      if (!K.keep) prop.innerHTML = '';
      propBack.innerHTML = '';
      stage.classList.remove('fly');
      done(typeof voice === 'string' ? voice : '');
    }
    requestAnimationFrame(frame);
  }

  function settle() {
    curX = ((curX % 360) + 360) % 360;
    curY = ((curY % 360) + 360) % 360;
    curZ = ((curZ % 360) + 360) % 360;
    cubeWrap.style.transform = 'translate3d(0,0,0) scale(1,1)';
    cube.style.setProperty('--ga', 1);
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
        const raw = clamp((now - t0) / D);
        const e = smooth(raw);
        curX = sx + (tx - sx) * e;
        curY = sy + (ty - sy) * e;
        cube.style.transform = 'rotateX(' + curX + 'deg) rotateY(' + curY + 'deg) rotateZ(' + curZ + 'deg)';
        cubeWrap.style.transform = 'translate3d(0,' + (-H * hump(raw)).toFixed(1) + 'px,0)';
        if (raw < 1) requestAnimationFrame(frame);
        else { Sound.land(1); settle(); done(''); }
      };
      requestAnimationFrame(frame);
    }, 1650);
  }

  /* 出た目に あわせた セリフ */
  const TALK = {
    1: ['r1a', 'r1b', 'r1c'], 2: ['r2a', 'r2b'], 3: ['r3a', 'r3b'],
    4: ['r4a', 'r4b'], 5: ['r5a', 'r5b'], 6: ['r6a', 'r6b', 'r6c']
  };

  function finish(value, kind, first, tenth, voice) {
    const theme = THEMES[value];
    const rainbow = !!kind && kind.id === 'rainbow';
    streak = value === lastValue ? streak + 1 : 1;
    lastValue = value;
    const hit = guess === value;
    const near = guess && Math.abs(guess - value) === 1;

    clearInterval(flickerTimer);
    resultEl.classList.remove('rolling');
    setTheme(value);
    numEl.textContent = value;
    numEl.classList.toggle('rainbow-text', rainbow);
    replay(numEl, 'pop');

    const line = hit ? pick('hit', ['hit1', 'hit2'])
      : streak === 3 ? 'triple'
        : streak >= 2 ? (value === 1 ? 'twice1' : 'twice')
          : near ? 'near'
            : pick('r' + value, TALK[value]);

    // ずかんに のせて、名前を出す
    let isNew = false, all = false;
    if (kind) {
      isNew = !zukan[kind.id];
      zukan[kind.id] = (zukan[kind.id] || 0) + 1;
      store.set('zukan', JSON.stringify(zukan));
      all = isNew && found() === KINDS.length;
      toastEl.innerHTML = '';
      toastEl.append(kind.icon + ' ' + kind.name + ' ');
      const st = document.createElement('b');
      st.textContent = '★'.repeat(kind.star);
      toastEl.append(st);
      toastEl.classList.toggle('new', isNew);
      replay(toastEl, 'show');
      paintBadge();
    }

    // サイコロの位置（演出の発生点）
    const r = cube.getBoundingClientRect();
    const origin = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    const party = () => FX.celebrate(6, THEMES[6], origin);

    later(() => {
      Sound.jingle(theme);
      FX.celebrate(value, theme, origin);
      if (value === 6) replay(flashEl, 'on');
      if (hit || streak >= 3 || first || (kind && kind.party)) party();
      vibrate(theme.vibe);
    }, 0.09);

    // セリフ → 出た目のぶんだけ「いち、に、さん…」とコマが進む
    const talk = V[lead].ready;
    let at = talk ? 0.2 : 0;
    if (voice && talk) at += say(voice, at) + 0.05;
    const len = say(line, at);
    if (!V[lead].lines[line]) setMsg(theme.msg);   // セリフの表が読めないときの予備
    const start = talk ? at + len + 0.12 : COUNT_START;
    const gap = talk ? VOICE_GAP : COUNT_GAP;
    for (let i = 1; i <= value; i++) {
      const t = start + (i - 1) * gap;
      const who = i % 2 ? lead : other();          // ふたりのときは かわりばんこに 数える
      V[who].play('n' + i, t);
      later(() => { pawnGo(i); pawnHop(mainPawn); if (pawnOf(who) !== mainPawn) pawnHop(subPawn); }, t);
    }
    Sound.count(value, rainbow, start, gap);
    let end = start + value * gap + 0.3;

    // よそうの こたえあわせ
    if (hit) { stars++; $('stars').textContent = '⭐' + stars; replay($('stars'), 'pop'); }
    setGuess(0);

    rolling = false;
    rollBtn.disabled = false;
    rollCount++;
    lastRoller = turn;
    turnSent = false;
    coolUntil = performance.now() + 700;

    // しめの ひとこと
    const pal = other();
    if (all) { later(party, end); end += say('comp', end, pal) + 0.2; }
    else if (tenth) { later(party, end); end += say('ten', end, pal) + 0.2; }
    else if (isNew) end += say('new', end, pal) + 0.2;
    else if (cast === 'duo' && Math.random() < (players ? 0.2 : 0.5)) {
      const mood = kind && Math.random() < 0.6 ? 'kind' : value <= 2 ? 'low' : value <= 4 ? 'mid' : 'high';
      end += say(pick('re_' + mood, ['re_' + mood + '1', 're_' + mood + '2']), end, pal) + 0.2;
    }
    if (players) { later(nextTurn, end); end += 1.9; }
    showUntil = performance.now() + end * 1000;

    const left = 10 - rollCount % 10;
    const tips = ['あと ' + left + 'かいで おいわい！', '📖 で みつけた サイコロを みられるよ',
      'ボタンを ながおしすると もっと とぶよ！', 'あと ' + left + 'かいで おいわい！',
      'でる かずを よそうして タップしてみよう', 'コマを つつくと しゃべるよ'];
    if (motionSeen) tips.push('スマホを シャカシャカ しても ころがるよ！');
    hintEl.textContent = tips[rollCount % tips.length];
  }

  /* ---------------------------------------------------------
     6. よそう・じゅんばん・コマの おしゃべり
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
  function chat(key, who) {
    resetIdle();
    if (rolling || charging || shaking || performance.now() < showUntil) return false;
    hush();
    say(key, 0, who);
    return true;
  }

  /* --- じゅんばん --- */
  const TEAMS = [['あか', '#ff5a5f'], ['あお', '#3f9dff'], ['きいろ', '#ffcf33'],
    ['みどり', '#43c873'], ['ピンク', '#ff86cb'], ['むらさき', '#a874ff']];
  let players = clamp(parseInt(store.get('players'), 10) || 0, 0, 6);
  let turn = 0, lastRoller = 0, turnSent = true;

  function paintTurn() {
    const el = $('turnBtn');
    el.classList.toggle('hidden', !players);
    const [name, color] = TEAMS[turn];
    el.style.setProperty('--team', color);
    $('turnName').textContent = name + 'の ばん';
    if (players) mainPawn.style.setProperty('--pawn', color); else mainPawn.style.removeProperty('--pawn');
  }
  // 数え終わる前に つぎの操作をしたときは、番だけ だまって送る
  function passTurn() {
    if (players && !rolling && !turnSent) { turnSent = true; turn = (turn + 1) % players; paintTurn(); }
  }
  function nextTurn() {
    turnSent = true;
    turn = (turn + 1) % players;
    paintTurn();
    replay($('turnBtn'), 'pop');
    say('t' + turn);
  }
  // ふだを タップすると、手動でも つぎの人に送れる
  $('turnBtn').addEventListener('click', () => {
    if (rolling || modal) return;
    Sound.unlock();
    hush();
    resetIdle();
    nextTurn();
  });

  /* --- コマを つつく --- */
  let pokes = 0, pokeAt = 0;
  const greeted = {};
  [mainPawn, subPawn].forEach(btn => btn.addEventListener('click', () => {
    const who = btn === subPawn ? 'm' : cast === 'm' ? 'm' : 'z';
    Sound.unlock();
    Sound.hop();
    pawnHop(btn);
    const now = performance.now();
    pokes = now - pokeAt < 2500 ? pokes + 1 : 1;
    pokeAt = now;
    const wasAsleep = btn.querySelector('.pawn').classList.contains('sleep');
    awake();
    const h = new Date().getHours(), s = season();
    if (wasAsleep) chat('wake', who);
    else if (pokes >= 5) { pokes = 0; if (chat('poke5', who)) quakeScreen(); }
    else if (!greeted[who]) greeted[who] = chat(s === 'ny' ? 'ny_poke' : 'hello', who);
    else {
      const keys = ['poke1', 'poke2', 'poke3', 'poke4'];
      if (s) keys.push(s + '_poke');
      if (h >= 21 || h < 5) keys.push('late');
      chat(pick('poke' + who, keys), who);
    }
  }));

  /* --- ほったらかしにすると、ぼやいて、ねる --- */
  let idleTimers = [];
  function resetIdle() {
    idleTimers.forEach(clearTimeout);
    idleTimers = [];
    if (!rollCount) return;
    const quiet = () => document.visibilityState !== 'visible' || modal || charging || rolling || shaking;
    idleTimers.push(setTimeout(() => {
      if (quiet()) return;
      hush(); nextLead(); say(pick('idle', ['idle1', 'idle2', 'idle3']));
    }, 30000));
    idleTimers.push(setTimeout(() => {
      if (quiet()) return;
      pawnSleep(true); hush(); say('sleep');
    }, 75000));
  }
  function awake() { pawnSleep(false); resetIdle(); }

  /* ---------------------------------------------------------
     7. おたのしみカード
     みんなで やって楽しむだけ。すごろくの進みかたは 変えない。
     声の セリフが そのまま カードの文になる
  --------------------------------------------------------- */
  const CARDS = [
    { key: 'c_omikuji', icon: '🎋', game: omikuji }, { key: 'c_janken', icon: '✊', game: janken },
    { key: 'c_daruma', icon: '👹', game: daruma }, { key: 'c_clap', icon: '👏', game: clap },
    { key: 'c_q1', icon: '🍞', game: riddle('a1', '🍳') }, { key: 'c_q2', icon: '👀', game: riddle('a2', '👓') },
    { key: 'c_q3', icon: '🎂', game: riddle('a3', '🥞') }, { key: 'c_q4', icon: '🐜', game: riddle('a4', '💖') },
    { key: 'c_gobi', icon: '💬' }, { key: 'c_face', icon: '🤪' }, { key: 'c_leg', icon: '🦩' },
    { key: 'c_nama', icon: '🥚' }, { key: 'c_animal', icon: '🦁' }, { key: 'c_praise', icon: '💐' },
    { key: 'c_high5', icon: '🙌' }, { key: 'c_robot', icon: '🤖' }, { key: 'c_stare', icon: '😤' }
  ];
  const HANDS = ['✊', '✌️', '✋'];   // となりどうしで 左が 勝ち（✊ > ✌️ > ✋ > ✊）
  const cardEl = $('card'), cardIcon = $('cardIcon'), cardText = $('cardText');
  const cardClose = $('cardClose'), cardGame = $('cardGame');
  let deck = [], card = null;

  function openModal(el) {
    modal = el;
    el.classList.remove('hidden');
  }
  function closeModal() {
    if (!modal) return;
    modal.classList.add('hidden');
    modal = null;
    coolUntil = performance.now() + 700;
    resetIdle();
  }

  // 「！ 」のあとで行をかえて 読みやすくする
  const cardLines = text => text.replace(/([！？…]) /g, '$1\n');
  // カードの中のセリフ（字幕はカードに出す）
  function cardSay(key, at = 0) {
    const v = V[lead].lines[key];
    if (!v) return 0;
    V[lead].play(key, at);
    later(() => { cardText.textContent = cardLines(v[2]); }, at);
    return V[lead].ready ? v[1] : 1.6;
  }
  const middle = () => ({ x: window.innerWidth / 2, y: window.innerHeight / 2 });

  function drawCard() {
    if (rolling || charging || shaking || modal) return;
    passTurn();
    Sound.unlock();
    hush();
    awake();
    nextLead();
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
    V[lead].play('draw');
    Sound.drum(1.2);
    vibrate([15, 30, 15, 30, 15, 30, 15]);
    later(() => { cardEl.classList.add('open'); Sound.flip(); }, 1.25);
    const len = cardSay(card.key, 1.6);
    later(() => cardClose.classList.remove('hidden'), 2);
    if (card.game) card.game(1.6 + len);
  }

  cardClose.addEventListener('click', () => {
    hush();
    closeModal();
    Sound.click();
    setMsg(players ? TEAMS[turn][0] + 'の ばん！' : 'つぎ、いってみよう！');
  });
  $('cardBtn').addEventListener('click', drawCard);

  function gameButton(label, fn, cls) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.textContent = label;
    b.addEventListener('click', fn);
    cardGame.appendChild(b);
    return b;
  }
  const again = fn => () => { hush(); cardClose.classList.remove('hidden'); cardGame.innerHTML = ''; fn(0.3); };

  function janken(at) {
    later(() => {
      cardGame.innerHTML = '';
      HANDS.forEach((h, me) => gameButton(h, () => {
        cardGame.querySelectorAll('button').forEach((b, i) => { b.disabled = true; b.classList.toggle('mine', i === me); });
        cardClose.classList.add('hidden');
        hush();
        const you = rnd(3);
        cardSay('pon');
        Sound.drum(0.4);
        cardIcon.textContent = '❔';
        later(() => { cardIcon.textContent = HANDS[you]; replay(cardIcon, 'pop'); Sound.flip(); }, 0.35);
        later(() => {
          if (you === me) { cardSay('jan_even'); janken(1.2); return; }
          const win = (me + 1) % 3 === you;
          cardSay(win ? 'jan_win' : 'jan_lose');
          if (win) { Sound.fanfare(); FX.celebrate(6, THEMES[6], middle()); } else Sound.sad();
          later(() => cardClose.classList.remove('hidden'), 0.8);
        }, 1.15);
      }, 'hand'));
    }, Math.min(at, 2.2));
  }

  // 「だーるーまーさーんーが…」のあと、いつ「ころんだ！」が来るかは 毎回ちがう
  function daruma(at) {
    const len = cardSay('daruma1', at + 0.5);
    const drop = at + 0.7 + len + Math.random() * 2.6;
    cardSay('daruma2', drop);
    later(() => { replay(flashEl, 'on'); quakeScreen(); Sound.quake(0.6); vibrate(120); }, drop);
    later(() => { cardGame.innerHTML = ''; gameButton('もういっかい', again(daruma), 'pill'); }, drop + 1);
  }

  function clap(at) {
    let n = 0;
    [3, 3, 7].forEach(k => {
      for (let i = 0; i < k; i++, n++) {
        later(() => { Sound.clap(); replay(cardIcon, 'pop'); vibrate(15); }, at + 0.15 + n * 0.27);
      }
      n++;
    });
    later(() => { Sound.fanfare(); FX.celebrate(5, THEMES[5], middle()); gameButton('もういっかい', again(clap), 'pill'); }, at + 0.15 + n * 0.27);
  }

  function omikuji() {
    later(() => gameButton('ひく！', () => {
      hush();
      cardGame.innerHTML = '';
      cardText.textContent = 'ガラガラガラ…';
      cardEl.classList.add('rattle');
      Sound.drum(1.3);
      vibrate([30, 30, 30, 30, 30, 30, 30, 30, 30]);
      later(() => {
        cardEl.classList.remove('rattle');
        const r = Math.random(), i = r < 0.3 ? 1 : r < 0.65 ? 2 : r < 0.88 ? 3 : 4;
        cardIcon.textContent = ['🎉', '😊', '🍵', '🌟'][i - 1];
        replay(cardIcon, 'pop');
        cardSay('o' + i);
        Sound.fanfare();
        if (i === 1 || i === 4) FX.celebrate(6, THEMES[6], middle());
      }, 1.4);
    }, 'pill'), 2);
  }

  function riddle(answer, icon) {
    return at => later(() => gameButton('こたえを みる', () => {
      hush();
      cardGame.innerHTML = '';
      Sound.drum(0.7);
      cardText.textContent = 'こたえは…';
      later(() => { cardIcon.textContent = icon; replay(cardIcon, 'pop'); Sound.fanfare(); cardSay(answer); }, 0.85);
    }, 'pill'), at);
  }

  /* ---------------------------------------------------------
     8. ずかん・せってい
  --------------------------------------------------------- */
  function paintBadge() { $('zukanBadge').textContent = found(); }

  function paintZukan() {
    $('zukanCount').textContent = 'みつけた かず ' + found() + ' / ' + KINDS.length;
    const box = $('zukanList');
    box.innerHTML = '';
    KINDS.forEach(k => {
      const n = zukan[k.id];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dex' + (n ? '' : ' unknown');
      const add = (tag, text) => { const e = document.createElement(tag); e.textContent = text; b.appendChild(e); };
      add('i', n ? k.icon : '？');
      add('b', n ? k.name : k.note || '？？？');
      add('small', '★'.repeat(k.star) + (n ? ' ×' + n : ''));
      b.addEventListener('click', () => {
        if (!n) { Sound.sad(); replay(b, 'no'); return; }
        nextKind = k.id;
        Sound.click();
        hush();
        closeModal();
        hintEl.textContent = 'つぎは ' + k.icon + ' ' + k.name + ' が でるよ！';
        say('next');
      });
      box.appendChild(b);
    });
  }
  $('zukanBtn').addEventListener('click', () => {
    if (rolling || charging || shaking || modal) return;
    Sound.unlock();
    passTurn();
    hush();
    Sound.click();
    paintZukan();
    openModal($('zukanModal'));
  });

  function paintSettings() {
    const now = { voice: cast, players: String(players), show: showRate, sens: shakeSens };
    document.querySelectorAll('.seg button').forEach(b => {
      const on = now[b.parentNode.dataset.set] === b.dataset.v;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
    });
  }
  document.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => {
    const set = b.parentNode.dataset.set, v = b.dataset.v;
    Sound.unlock();
    stopVoices();
    Sound.click();
    store.set(set, v);
    if (set === 'voice') {
      cast = v;
      paintCast();
      loadVoices();
      if (v !== 'none') V[lead].play('on', 0.1);
      if (v === 'duo') V[other()].play('on', 0.2 + (V[lead].lines.on || [0, 0])[1]);
    }
    if (set === 'show') showRate = v;
    if (set === 'sens') shakeSens = v;
    if (set === 'players') { players = +v; turn = lastRoller = 0; turnSent = true; paintTurn(); }
    paintSettings();
  }));
  $('setBtn').addEventListener('click', () => {
    if (rolling || charging || shaking || modal) return;
    Sound.unlock();
    passTurn();
    hush();
    Sound.click();
    paintSettings();
    paintMotion();
    openModal($('setModal'));
  });
  [['setModal', 'setClose'], ['zukanModal', 'zukanClose']].forEach(([m, c]) => {
    const close = () => { stopVoices(); Sound.click(); closeModal(); };
    $(c).addEventListener('click', close);
    $(m).addEventListener('click', e => { if (e.target === $(m)) close(); });
  });

  /* ---------------------------------------------------------
     9. 操作（タップ / 長押し / キーボード / 音のON・OFF）
  --------------------------------------------------------- */
  let charging = false;
  let chargeAt = 0;
  let chargeRaf = 0;
  let chargeStep = 0;   // 0:まだ 1:ためるのだ 2:はなすのだ 3:もうげんかい

  function chargeFrame() {
    if (!charging) return;
    const held = performance.now() - chargeAt - TAP_MIN;
    const q = clamp(held / CHARGE_MAX);
    const over = clamp((held - CHARGE_MAX) / 5000);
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
      rollLabel.textContent = 'はなして！';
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
    if (rolling || charging || shaking || modal) return;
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
  rollBtn.addEventListener('contextmenu', e => e.preventDefault());
  stage.addEventListener('contextmenu', e => e.preventDefault());

  // キーボードで別のボタンを選んでいるときや 画面がひらいているときは、そのボタンの操作を優先
  const isRollKey = e => (e.code === 'Space' || e.code === 'Enter') && !modal &&
    !(e.target !== rollBtn && e.target.matches && e.target.matches('button:focus-visible'));
  document.addEventListener('keydown', e => {
    if (e.code === 'Escape' && modal && modal !== $('cardModal')) closeModal();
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
    if (Sound.muted) { stopVoices(); Sound.newFxBus(); }
    else { Sound.unlock(); Sound.click(); }
  });
  paintSound();

  /* ---------------------------------------------------------
     10. スマホを振る
     「行って・戻って」を3回つづけて感じたら シャカシャカ開始、
     手を止めると ポンと飛びだす。長く振るほど 遠くまで転がる
  --------------------------------------------------------- */
  let shakeSens = SHAKE_POWER[store.get('sens')] ? store.get('sens') : 'mid';
  let shaking = false;
  let coolUntil = 0;           // 止まった直後の 手ぶれで 転がらないように
  let motionSeen = false;      // うごきのデータが 1回でも届いたか
  let motionState = '';        // '' / granted / denied / none
  let gravity = null, dir = null, swings = 0, swingAt = 0, bigAt = 0, shakeAt = 0, eventAt = 0, watch = 0;

  const canMotion = typeof DeviceMotionEvent !== 'undefined';
  const needsPerm = canMotion && typeof DeviceMotionEvent.requestPermission === 'function';
  const touchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

  function onMotion(ev) {
    const now = performance.now();
    let a = ev.acceleration, x, y, z;
    if (a && a.x !== null) { x = a.x; y = a.y; z = a.z; }
    else {
      // 重力こみの値しか くれない端末では、ゆっくり変わる分（重力）を引く
      a = ev.accelerationIncludingGravity;
      if (!a || a.x === null) return;
      if (!gravity) gravity = [a.x, a.y, a.z];
      gravity = [gravity[0] * 0.9 + a.x * 0.1, gravity[1] * 0.9 + a.y * 0.1, gravity[2] * 0.9 + a.z * 0.1];
      x = a.x - gravity[0]; y = a.y - gravity[1]; z = a.z - gravity[2];
    }
    eventAt = now;
    if (!motionSeen) { motionSeen = true; motionState = 'granted'; paintMotion(); }

    const m = Math.hypot(x, y, z), th = SHAKE_POWER[shakeSens];
    if (modal === $('setModal')) {
      $('meterFill').style.transform = 'scaleX(' + clamp(m / 24).toFixed(2) + ')';
      $('meterFill').classList.toggle('over', m > th);
    }

    // 向きが 反対になったら 1スイング
    let swung = false;
    if (m > th && (!dir || (x * dir[0] + y * dir[1] + z * dir[2] < 0 && now - swingAt > 50))) {
      swings = now - swingAt < 450 ? swings + 1 : 1;
      dir = [x, y, z];
      swingAt = now;
      swung = true;
    } else if (now - swingAt > 450 && !shaking) { swings = 0; dir = null; }

    if (shaking) {
      if (m > th * 0.55) bigAt = now;
      cubeWrap.style.transform = 'translate3d(' + clamp(-x * 3, -70, 70).toFixed(1) + 'px,' + clamp(y * 3 - 20, -90, 30).toFixed(1) + 'px,0)';
      if (swung) {
        curX += 50 + rnd(60); curY += 40 + rnd(70);
        cube.style.transform = 'rotateX(' + curX + 'deg) rotateY(' + curY + 'deg) rotateZ(' + curZ + 'deg)';
        Sound.cup();
        vibrate(12);
      }
      if (now - bigAt > 260 || now - shakeAt > 6000) endShake();
      return;
    }
    if (swings >= 3 && !rolling && !charging && !modal && now > coolUntil) beginShake(now);
  }

  function beginShake(now) {
    shaking = true;
    shakeAt = bigAt = now;
    Sound.unlock();
    passTurn();
    hush();
    awake();
    rollLabel.textContent = 'シャカシャカ…';
    say('shake');
    // うごきのデータが 急に来なくなっても 止まったままにしない
    watch = setInterval(() => { if (performance.now() - eventAt > 500) endShake(); }, 250);
  }

  function endShake() {
    if (!shaking) return;
    clearInterval(watch);
    const power = clamp(0.35 + (performance.now() - shakeAt) / 3000);
    shaking = false;
    swings = 0; dir = null;
    rollLabel.textContent = 'ころがす！';
    roll(power);
  }

  function listenMotion() {
    window.removeEventListener('devicemotion', onMotion);
    window.addEventListener('devicemotion', onMotion);
  }

  function paintMotion() {
    const text = motionSeen ? '✅ つかえます。ふると バーが うごきます'
      : motionState === 'denied' ? '⚠️ きょかされていません。このページを とじて ひらきなおし、「許可」を えらんでください'
        : motionState === 'none' ? '⚠️ うごきが とどきません。Safari か Chrome で ひらいてみてください'
          : !canMotion || !touchDevice ? 'この きかいでは つかえません'
            : 'まだ つかえません。したの ボタンを おしてください';
    $('motionText').textContent = text;
    const ask = canMotion && touchDevice && !motionSeen;
    $('motionBtn').classList.toggle('hidden', !ask);
    shakeBtn.classList.toggle('hidden', !ask);
  }

  // iPhone は「許可」が必要で、しかも タップの中でしか 聞けない
  let asking = false;
  function askMotion(byButton) {
    if (!canMotion || motionSeen || asking) return;
    if (!byButton && motionState) return;      // 自動で聞くのは 1回だけ
    asking = true;
    const p = needsPerm ? DeviceMotionEvent.requestPermission() : Promise.resolve('granted');
    p.then(res => {
      asking = false;
      motionState = res;
      if (res === 'granted') {
        listenMotion();
        setTimeout(() => {
          if (!motionSeen) motionState = 'none';
          paintMotion();
          if (byButton && !motionSeen) hintEl.textContent = 'うごきが とどきません。⚙️ を みてください';
        }, 1500);
      } else if (byButton) hintEl.textContent = 'きょかが いります。⚙️ を みてください';
      paintMotion();
    }).catch(() => { asking = false; });       // タップと みなされなかったときは、つぎのタップで もう一度
  }

  [shakeBtn, $('motionBtn')].forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    Sound.unlock();
    askMotion(true);
  }));
  window.addEventListener('touchend', () => { Sound.unlock(); if (needsPerm) askMotion(false); }, { passive: true });
  if (canMotion) listenMotion();               // 許可のいらない端末は これだけで動く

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
    if (document.visibilityState !== 'visible') { stopVoices(); return; }
    if (wakeLock === null) keepAwake();
  });
  document.addEventListener('click', () => keepAwake(), { once: true });

  /* --- 起動 --- */
  buildCube();
  FX.init($('fx'));
  cube.style.transform = 'rotateX(' + curX + 'deg) rotateY(' + curY + 'deg)';
  paintCast();
  paintTurn();
  paintBadge();
  paintMotion();
  if (season() === 'ny') {
    document.body.classList.add('newyear');
    msgEl.textContent = 'おしょうがつサイコロ、ころがそう！';
  }
  loadVoices();
})();
