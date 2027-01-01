/* =========================================================
   Web Audio 基盤エンジン（iPhone Safari 最適化）
   - iOS 17+ navigator.audioSession.type = 'playback'（マナーモードでも再生）
   - interrupted / suspended 状態の自動復帰と無音バッファプライミング
   - DynamicsCompressor による iPhone 小型スピーカー音割れ防止
   - リバーブ用インパルス応答（ホール / クリスタル）のオンザフライ生成
   ========================================================= */
import { store } from '../storage.js';

export const AudioEngine = {
  ctx: null,
  master: null,
  sfxGain: null,
  fxBus: null,
  noiseBuf: null,
  hallIR: null,
  shimmerIR: null,
  muted: store.get('sound') === 'off',
  _onReadyHooks: [],
  _primed: false,

  onInit(fn) {
    this._onReadyHooks.push(fn);
    if (this.ctx) fn(this.ctx);
  },

  init() {
    if (this.ctx) return;

    // iOS 17+ Safari: マナーモード中でもゲーム音が鳴るよう playback セッションを指定
    try {
      if ('audioSession' in navigator) {
        navigator.audioSession.type = 'playback';
      }
    } catch { /* noop */ }

    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;

    try {
      this.ctx = new AC();

      // マスター段に穏やかなコンプレッサーを挟み、iPhoneスピーカーで声とSEがクリアに抜けるようにする
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.004;
      comp.release.value = 0.14;
      comp.connect(this.ctx.destination);

      this.master = comp;

      // 効果音用ゲイン（キャラが喋っている間はダッキングで音量を下げる）
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.85;
      this.sfxGain.connect(this.master);

      this.noiseBuf = this._buildNoise(1.4);
      this.hallIR = this._buildImpulse(0.95, 2.6, false);
      this.shimmerIR = this._buildImpulse(0.75, 2.2, true);

      // iPhone で別アプリ切り替えや通話から戻ったときの interrupted 復帰
      this.ctx.addEventListener?.('statechange', () => {
        if (this.ctx && this.ctx.state === 'interrupted') {
          this._primed = false;
        }
      });

      this._onReadyHooks.forEach(fn => fn(this.ctx));
    } catch {
      this.ctx = null;
    }
  },

  unlock() {
    this.init();
    if (!this.ctx) return;

    if (this.ctx.state !== 'running') {
      try {
        const p = this.ctx.resume();
        if (p && p.catch) p.catch(() => {});
      } catch { /* noop */ }
    }

    // iOS Safari オーディオ出力を確実に起こすための1サンプル無音再生
    if (!this._primed) {
      try {
        const b = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
        const s = this.ctx.createBufferSource();
        s.buffer = b;
        s.connect(this.ctx.destination);
        s.start(0);
        this._primed = true;
      } catch { /* noop */ }
    }
  },

  get t() {
    return this.ctx ? this.ctx.currentTime : 0;
  },

  get on() {
    return !!this.ctx && !this.muted;
  },

  setMuted(val) {
    this.muted = !!val;
    store.set('sound', this.muted ? 'off' : 'on');
  },

  /** お祝い音・カウント音用バスを新規作成（前のロールの残響を滑らかにカット） */
  newFxBus() {
    if (!this.ctx) return;
    const old = this.fxBus;
    if (old) {
      try {
        old.gain.setTargetAtTime(0.0001, this.t, 0.02);
        setTimeout(() => { try { old.disconnect(); } catch { /* noop */ } }, 380);
      } catch { /* noop */ }
    }
    this.fxBus = this.ctx.createGain();
    this.fxBus.connect(this.sfxGain);
  },

  /** 声が喋っている間のダッキング */
  duckSfx(startAt, duration) {
    if (!this.sfxGain) return;
    const g = this.sfxGain.gain;
    g.setTargetAtTime(0.38, startAt, 0.025);
    g.setTargetAtTime(0.85, startAt + duration, 0.11);
  },

  resetDucking() {
    if (!this.sfxGain || !this.ctx) return;
    const g = this.sfxGain.gain;
    g.cancelScheduledValues(0);
    g.setTargetAtTime(0.85, this.t, 0.03);
  },

  _buildNoise(sec) {
    const len = Math.floor(this.ctx.sampleRate * sec);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  },

  _buildImpulse(duration, decay, bright) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * duration);
    const buf = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const out = buf.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        const white = Math.random() * 2 - 1;
        // bright=true なら高域強調、false なら温かみのある減衰
        const sample = bright ? (white - prev * 0.45) : (prev * 0.55 + white * 0.45);
        prev = white;
        out[i] = sample * env * 0.65;
      }
    }
    return buf;
  }
};
