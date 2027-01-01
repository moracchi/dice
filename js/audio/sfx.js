/* =========================================================
   プロシージャル効果音（Web Audio API）
   - リアルな木・アクリル製サイコロの転がり音と着地衝撃音
   - 26種のギミック専用SE（雷・磁石・ワープ・吹雪・ディスコ・スロー等）
   - おたのしみカード専用SEは削除済み
   ========================================================= */
import { AudioEngine } from './engine.js';
import { TIMING } from '../config.js';

export const Sound = {
  _charge: null,

  get on() { return AudioEngine.on; },
  get ctx() { return AudioEngine.ctx; },
  get t() { return AudioEngine.t; },

  tone({ f, at = 0, d = 0.2, type = 'sine', g = 0.2, glide = null, bus = null }) {
    if (!this.on) return;
    const t0 = this.t + at;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f, t0);
    if (glide) osc.frequency.exponentialRampToValueAtTime(glide, t0 + d * 0.85);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(g, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    osc.connect(gain);
    gain.connect(bus || AudioEngine.sfxGain);
    osc.start(t0);
    osc.stop(t0 + d + 0.05);
  },

  noise({ at = 0, d = 0.06, g = 0.15, f = 1400, f2 = null, q = 1.2, bus = null }) {
    if (!this.on || !AudioEngine.noiseBuf) return;
    const t0 = this.t + at;
    const src = this.ctx.createBufferSource();
    src.buffer = AudioEngine.noiseBuf;
    src.playbackRate.value = 0.85 + Math.random() * 0.45;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.Q.value = q;
    filt.frequency.setValueAtTime(f, t0);
    if (f2) filt.frequency.exponentialRampToValueAtTime(f2, t0 + d);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(g, t0 + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    src.connect(filt);
    filt.connect(gain);
    gain.connect(bus || AudioEngine.sfxGain);
    src.start(t0, Math.random() * 0.5);
    src.stop(t0 + d + 0.05);
  },

  /** カップの中で振る音（iPhoneシェイク中） */
  cupShake(power = 0.5) {
    if (!this.on) return;
    const base = 1100 + Math.random() * 900;
    this.noise({ d: 0.028, g: 0.12 + power * 0.08, f: base, q: 4.2 });
    this.tone({ f: 340 + Math.random() * 240, d: 0.026, type: 'triangle', g: 0.11 });
    this.noise({ at: 0.032, d: 0.022, g: 0.09, f: base * 1.35, q: 3.5 });
  },

  /** リアルな木・アクリルサイコロの転がり音 */
  rattle(sec) {
    if (!this.on) return;
    this.noise({ at: 0, d: 0.24, g: 0.1, f: 480, f2: 2600, q: 0.8 });
    const hits = Math.max(8, Math.round(sec * 13));
    for (let i = 0; i < hits; i++) {
      const p = i / hits;
      const at = Math.pow(p, 1.08) * sec * 0.92 + Math.random() * 0.016;
      const freq = 1050 + Math.random() * 1900;
      const amp = 0.13 * (1 - p * 0.52);
      this.noise({ at, d: 0.028, g: amp, f: freq, q: 3.8 });
      // 木製の「コロン」とした共鳴を少しだけ混ぜる
      if (i % 2 === 0) {
        this.tone({ at, f: 320 + Math.random() * 240, d: 0.032, type: 'triangle', g: amp * 0.48 });
      }
    }
  },

  /** 着地のコツン（立体的な木胴鳴り＋表面タップ） */
  land(power = 1) {
    if (!this.on) return;
    const p = Math.min(1.4, power);
    this.tone({ f: 220 * p, d: 0.15, type: 'sine', g: 0.34 * p, glide: 58 });
    this.tone({ f: 680 + Math.random() * 180, d: 0.038, type: 'triangle', g: 0.11 * p, glide: 280 });
    this.noise({ d: 0.045, g: 0.12 * p, f: 420, f2: 180, q: 1.4 });
  },

  /** 空中タップ・インタラクティブ小ギミック反応音 */
  sparkTap() {
    if (!this.on) return;
    const f = 880 + Math.random() * 520;
    this.tone({ f, d: 0.11, type: 'sine', g: 0.14, glide: f * 1.45 });
  },

  /** 出目ごとのジングル */
  jingle(theme) {
    if (!this.on) return;
    const bus = AudioEngine.fxBus;
    theme.notes.forEach(n => this.tone({ ...n, bus }));
    if (theme.effect === 'fireworks') {
      for (let i = 0; i < 3; i++) {
        this.noise({ at: 0.35 + i * 0.22, d: 0.4, g: 0.16, f: 260, f2: 70, q: 0.6, bus });
      }
      [1568, 1760, 2093, 2637].forEach((f, i) =>
        this.tone({ f, at: 0.85 + i * 0.07, d: 0.3, type: 'sine', g: 0.09, bus })
      );
    }
    if (theme.effect === 'starburst') {
      [1318, 1568, 2093].forEach((f, i) =>
        this.tone({ f, at: 0.5 + i * 0.06, d: 0.26, type: 'sine', g: 0.07, bus })
      );
    }
  },

  /** カウント音（声と調和するマリンバ風伴奏） */
  count(n, sparkle, start, gap, quiet = false) {
    if (!this.on) return;
    const bus = AudioEngine.fxBus;
    const scale = [0, 2, 4, 5, 7, 9];
    const vol = quiet ? 0.15 : 0.24;
    for (let i = 0; i < n; i++) {
      const f = 523.25 * Math.pow(2, scale[i] / 12);
      const at = start + i * gap;
      this.tone({ f, at, d: 0.13, type: 'sine', g: vol, bus });
      if (sparkle) this.tone({ f: f * 2, at, d: 0.1, type: 'triangle', g: 0.08, bus });
    }
    this.tone({
      f: 1046.5, at: start + n * gap,
      d: 0.36, type: 'triangle', g: quiet ? 0.18 : 0.26, bus
    });
  },

  /** 長押しチャージ音（倍音ハーモニクス付き） */
  chargeOn() {
    if (!this.on) return;
    this.chargeOff();
    const t0 = this.t;
    const dur = TIMING.CHARGE_MAX / 1000;

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(195, t0);
    osc.frequency.linearRampToValueAtTime(1120, t0 + dur);

    const harm = this.ctx.createOscillator();
    harm.type = 'sine';
    harm.frequency.setValueAtTime(390, t0);
    harm.frequency.linearRampToValueAtTime(1680, t0 + dur);

    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(14, t0);
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.setValueAtTime(0, t0);
    lfoGain.gain.linearRampToValueAtTime(52, t0 + dur);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.13, t0 + 0.12);

    const harmGain = this.ctx.createGain();
    harmGain.gain.value = 0.04;

    osc.connect(gain);
    harm.connect(harmGain);
    harmGain.connect(gain);
    gain.connect(AudioEngine.sfxGain);

    osc.start(t0);
    harm.start(t0);
    lfo.start(t0);
    this._charge = { osc, harm, lfo, gain };
  },

  chargeOff() {
    const c = this._charge;
    if (!c) return;
    this._charge = null;
    try {
      const t0 = this.t;
      c.gain.gain.cancelScheduledValues(t0);
      c.gain.gain.setValueAtTime(Math.max(0.0001, c.gain.gain.value), t0);
      c.gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.05);
      c.osc.stop(t0 + 0.09);
      c.harm.stop(t0 + 0.09);
      c.lfo.stop(t0 + 0.09);
    } catch { /* noop */ }
  },

  ding() {
    if (!this.on) return;
    this.tone({ f: 1568, d: 0.2, type: 'sine', g: 0.18 });
    this.tone({ f: 2093, at: 0.06, d: 0.24, type: 'sine', g: 0.13 });
  },

  /** ジャストリリース！ キラキラ和音 */
  perfectRelease() {
    if (!this.on) return;
    [1046.5, 1318.5, 1568, 2093].forEach((f, i) => {
      this.tone({ f, at: i * 0.035, d: 0.34, type: 'triangle', g: 0.15 });
    });
    this.noise({ d: 0.18, g: 0.12, f: 3200, f2: 6000, q: 1.5 });
  },

  /** フリック投げの風切り音 */
  flickWhoosh(power = 0.6) {
    if (!this.on) return;
    this.noise({ d: 0.2, g: 0.14 + power * 0.1, f: 350, f2: 2400 + power * 1200, q: 0.9 });
  },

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

  /* ---- クラシック変身ギミックSE ---- */
  ping(i) {
    this.tone({ f: [988, 1175, 1318, 1568][i % 4], d: 0.22, type: 'square', g: 0.08 });
    this.tone({ f: 2637, d: 0.1, type: 'sine', g: 0.08 });
  },
  squeak() { this.tone({ f: 1500, d: 0.09, type: 'sine', g: 0.14, glide: 2600 }); },
  shing() { this.noise({ d: 0.4, g: 0.12, f: 5200, f2: 2600, q: 5 }); this.tone({ f: 2093, d: 0.3, g: 0.06, glide: 2349 }); },
  crackle() { this.noise({ d: 0.05, g: 0.15, f: 700 + Math.random() * 1400, q: 1 }); },
  whoosh(sec) { this.noise({ d: sec, g: 0.28, f: 260, f2: 2400, q: 0.6 }); },
  spook() {
    this.tone({ f: 520, d: 0.9, type: 'sine', g: 0.14, glide: 980 });
    this.tone({ f: 980, at: 0.8, d: 1.1, type: 'sine', g: 0.14, glide: 440 });
  },
  poof() { this.noise({ d: 0.26, g: 0.24, f: 1200, f2: 260, q: 0.5 }); },
  coin(at = 0) {
    this.tone({ f: 1976, at, d: 0.09, type: 'square', g: 0.07 });
    this.tone({ f: 2637, at: at + 0.07, d: 0.35, type: 'square', g: 0.07 });
  },
  crack() { for (let i = 0; i < 4; i++) this.noise({ at: i * 0.025, d: 0.03, g: 0.22, f: 2600, q: 2 }); },
  pop() { this.noise({ d: 0.09, g: 0.46, f: 1700, f2: 500, q: 0.4 }); },
  blip(i) { this.tone({ f: 700 + (i % 3) * 180, d: 0.12, type: 'sine', g: 0.12, glide: 1300 - (i % 3) * 250 }); },
  suck(sec) { this.tone({ f: 620, d: sec, type: 'sawtooth', g: 0.07, glide: 60 }); this.noise({ d: sec, g: 0.2, f: 1600, f2: 90, q: 0.7 }); },
  tick() { this.tone({ f: 1200, d: 0.035, type: 'square', g: 0.09 }); },
  note(f) { this.tone({ f, d: 0.42, type: 'triangle', g: 0.25 }); this.tone({ f: f * 2, d: 0.25, type: 'sine', g: 0.08 }); },
  koto(i) { this.tone({ f: [330, 349, 440, 494, 523, 659, 698, 880][i % 8], d: 0.7, type: 'triangle', g: 0.22 }); },
  taiko(p) { this.tone({ f: 130, d: 0.35, type: 'sine', g: 0.48 * p, glide: 62 }); this.noise({ d: 0.05, g: 0.16 * p, f: 500 }); },
  boing(p) {
    this.tone({ f: 150, d: 0.32, type: 'sine', g: 0.34 * p + 0.06, glide: 430 });
    this.noise({ d: 0.09, g: 0.09 * p, f: 700, f2: 250, q: 0.8 });
  },
  quake(p) {
    this.tone({ f: 110, d: 0.7, type: 'sine', g: 0.52 * p, glide: 34 });
    this.noise({ d: 0.6, g: 0.28 * p, f: 240, f2: 60, q: 0.5 });
  },

  /* ---- NEW ギミック専用SE（6種） ---- */
  thunderZap() {
    if (!this.on) return;
    this.noise({ d: 0.16, g: 0.34, f: 4200, f2: 700, q: 1.8 });
    this.tone({ f: 1650, d: 0.12, type: 'sawtooth', g: 0.14, glide: 220 });
    this.tone({ f: 95, at: 0.05, d: 0.42, type: 'sine', g: 0.36, glide: 38 });
  },
  magnetHum() {
    if (!this.on) return;
    this.tone({ f: 140, d: 0.65, type: 'triangle', g: 0.18, glide: 420 });
    this.tone({ f: 282, d: 0.65, type: 'sine', g: 0.10, glide: 840 });
  },
  magnetSnap() {
    if (!this.on) return;
    this.tone({ f: 1800, d: 0.05, type: 'square', g: 0.14, glide: 420 });
    this.tone({ f: 280, d: 0.14, type: 'sine', g: 0.32, glide: 70 });
    this.noise({ d: 0.04, g: 0.26, f: 2400, q: 2.5 });
  },
  warpJump(out = false) {
    if (!this.on) return;
    this.tone({ f: out ? 280 : 1200, d: 0.28, type: 'sine', g: 0.18, glide: out ? 1480 : 240 });
    this.tone({ f: out ? 560 : 1800, d: 0.24, type: 'triangle', g: 0.10, glide: out ? 2200 : 380 });
    this.noise({ d: 0.22, g: 0.14, f: out ? 800 : 3200, f2: out ? 3800 : 600, q: 1.8 });
  },
  snowChime(i = 0) {
    if (!this.on) return;
    const notes = [1318.5, 1568, 1975.5, 2093, 2637];
    const f = notes[i % notes.length];
    this.tone({ f, d: 0.45, type: 'sine', g: 0.14 });
    this.tone({ f: f * 1.5, at: 0.04, d: 0.32, type: 'triangle', g: 0.06 });
  },
  discoBeat(i, freq) {
    if (!this.on) return;
    // キック＋ファンキーシンセ
    this.tone({ f: 135, d: 0.12, type: 'sine', g: 0.28, glide: 48 });
    this.tone({ f: freq, d: 0.22, type: 'sawtooth', g: 0.09, glide: freq * 1.02 });
    this.tone({ f: freq * 2, at: 0.04, d: 0.18, type: 'triangle', g: 0.11 });
    if (i % 2 === 1) this.noise({ at: 0.02, d: 0.05, g: 0.11, f: 6500, q: 2.5 });
  },
  heartbeat() {
    if (!this.on) return;
    this.tone({ f: 78, d: 0.14, type: 'sine', g: 0.36, glide: 42 });
    this.tone({ f: 68, at: 0.18, d: 0.18, type: 'sine', g: 0.28, glide: 36 });
  },
  brakeStop() {
    if (!this.on) return;
    this.noise({ d: 0.12, g: 0.22, f: 3000, f2: 900, q: 2.4 });
    this.tone({ f: 980, d: 0.14, type: 'triangle', g: 0.18, glide: 520 });
  },

  /* ---- UI / コマ基本音 ---- */
  hop() { this.tone({ f: 440, d: 0.11, type: 'sine', g: 0.10, glide: 890 }); },
  sad() { this.tone({ f: 420, d: 0.50, type: 'triangle', g: 0.15, glide: 170 }); },
  click() {
    if (!this.on) return;
    this.tone({ f: 920, d: 0.06, type: 'triangle', g: 0.14 });
  }
};
