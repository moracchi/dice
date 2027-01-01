/* =========================================================
   ずんだもん＆四国めたん 音声エンジン + リアルタイム Voice DSP
   - VOICEVOX スプライトMP3 の 0.1秒基準マーカー自動補正
   - ギミック連動DSP（こだま・うちゅう無線・デカ声・ミニ声・キラキラ・ビリビリ等）
   - ふたりモード時のステレオ定位（ずんだもん左 / めたん右）
   - リアルタイム5バンド波形 & 口パク振幅出力
   ========================================================= */
import { VOICES } from '../../voice/voice.js';
import { AudioEngine } from './engine.js';
import { store } from '../storage.js';

export const VOICE_FX_META = {
  clean:   { label: '', rate: 1.0 },
  giant:   { label: '🏔️ デカ声', rate: 0.87 },
  mini:    { label: '🐜 ミニ声', rate: 1.22 },
  ghost:   { label: '👻 こだま', rate: 0.96 },
  space:   { label: '📡 うちゅう', rate: 1.0 },
  hole:    { label: '🌀 じくう', rate: 1.0 },
  ice:     { label: '❄️ キラキラ', rate: 1.03 },
  thunder: { label: '⚡ ビリビリ', rate: 1.05 },
  stadium: { label: '✨ ホール', rate: 1.0 },
  slowmo:  { label: '⏱️ スロー', rate: 0.88 }
};

class CharacterVoice {
  constructor(who, pan) {
    this.who = who;
    this.pan = pan;
    const info = VOICES[who] || { name: who, lines: {} };
    this.name = info.name;
    this.file = info.file;
    this.lines = info.lines;

    this.buf = null;
    this.raw = null;
    this.asked = false;
    this.shift = 0;

    this.ctx = null;
    this.bus = null;
    this.panner = null;
    this.ana = null;
    this.wave = null;
    this.freq = null;

    this.live = [];
    this.endAt = 0;
  }

  load() {
    if (this.asked || !this.file || !window.fetch) return;
    this.asked = true;
    fetch(this.file)
      .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
      .then(raw => {
        this.raw = raw;
        const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
        let oc = null;
        try { oc = new OC(1, 1, 24000); } catch { /* noop */ }
        this.decode(oc || this.ctx);
      })
      .catch(() => { this.asked = false; });
  }

  decode(ctx) {
    if (!ctx || !this.raw || this.buf) return;
    const done = buf => {
      this._locateMarker(buf);
      this.buf = buf;
      this.raw = null;
    };
    const fail = () => {
      if (ctx !== this.ctx) this.decode(this.ctx);
    };
    try {
      const p = ctx.decodeAudioData(this.raw.slice(0), done, fail);
      if (p && p.catch) p.catch(fail);
    } catch {
      fail();
    }
  }

  /** 先頭0.1秒に入れた1000Hzマーカーを検出し、iPhone/ブラウザ固有のMP3デコードズレを補正 */
  _locateMarker(buf) {
    const d = buf.getChannelData(0);
    const end = Math.min(d.length, Math.floor(buf.sampleRate * 0.35));
    for (let i = 0; i < end; i++) {
      if (Math.abs(d[i]) > 0.25) {
        this.shift = i / buf.sampleRate - 0.1;
        return;
      }
    }
  }

  attach(ctx) {
    this.ctx = ctx;
    // 声の明瞭度を上げるスタジオEQ（iPhoneスピーカーで聞きやすく）
    const eq = ctx.createBiquadFilter();
    eq.type = 'peaking';
    eq.frequency.value = 2800;
    eq.Q.value = 1.0;
    eq.gain.value = 2.2;

    this.ana = ctx.createAnalyser();
    this.ana.fftSize = 256;
    this.wave = new Uint8Array(this.ana.fftSize);
    this.freq = new Uint8Array(this.ana.frequencyBinCount);

    this.bus = ctx.createGain();
    this.bus.gain.value = 1.28;

    this.bus.connect(eq);
    eq.connect(this.ana);

    if (ctx.createStereoPanner) {
      this.panner = ctx.createStereoPanner();
      this.panner.pan.value = 0;
      this.ana.connect(this.panner);
      this.panner.connect(AudioEngine.master);
    } else {
      this.ana.connect(AudioEngine.master);
    }

    this.decode(ctx);
  }

  setStereoPan(duoMode) {
    if (!this.panner || !this.ctx) return;
    this.panner.pan.setTargetAtTime(duoMode ? this.pan : 0, this.ctx.currentTime, 0.04);
  }

  play(key, { at = 0, fx = 'clean', fxEnabled = true, onStart = null } = {}) {
    const v = this.lines[key];
    if (!v || !AudioEngine.on || !this.buf || !this.ctx) return 0;

    const mode = fxEnabled && VOICE_FX_META[fx] ? fx : 'clean';
    const meta = VOICE_FX_META[mode];
    const rate = meta.rate || 1.0;
    const t0 = this.ctx.currentTime + at;
    const actualDur = v[1] / rate;

    const src = this.ctx.createBufferSource();
    src.buffer = this.buf;
    src.playbackRate.setValueAtTime(rate, t0);

    // ブラックホール時は再生中にピッチがぐにゃっと歪む
    if (mode === 'hole') {
      src.playbackRate.setValueAtTime(1.06, t0);
      src.playbackRate.exponentialRampToValueAtTime(0.76, t0 + actualDur * 0.55);
      src.playbackRate.exponentialRampToValueAtTime(1.02, t0 + actualDur);
    }

    const cleanupNodes = this._connectDsp(src, mode, t0, actualDur);
    src.start(t0, Math.max(0, v[0] + this.shift), v[1]);

    this.live.push(src);
    src.onended = () => {
      this.live = this.live.filter(s => s !== src);
      setTimeout(() => {
        cleanupNodes.forEach(n => { try { n.disconnect(); } catch { /* noop */ } });
      }, 950);
    };

    AudioEngine.duckSfx(t0, actualDur);
    this.endAt = Math.max(this.endAt, t0 + actualDur + (mode === 'ghost' || mode === 'stadium' ? 0.25 : 0));
    onStart?.();
    return actualDur;
  }

  _connectDsp(src, mode, t0, dur) {
    const ctx = this.ctx;
    const dst = this.bus;
    const nodes = [src];

    if (mode === 'clean') {
      src.connect(dst);
      return nodes;
    }

    if (mode === 'giant') {
      const low = ctx.createBiquadFilter();
      low.type = 'lowshelf';
      low.frequency.value = 240;
      low.gain.value = 4.5;
      src.connect(low);
      low.connect(dst);
      nodes.push(low, ...this._sendReverb(low, AudioEngine.hallIR, 0.34, dst));
      return nodes;
    }

    if (mode === 'mini') {
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 280;
      const hi = ctx.createBiquadFilter();
      hi.type = 'highshelf';
      hi.frequency.value = 3400;
      hi.gain.value = 3.2;
      src.connect(hp);
      hp.connect(hi);
      hi.connect(dst);
      nodes.push(hp, hi);
      return nodes;
    }

    if (mode === 'ghost') {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1400;
      bp.Q.value = 0.7;
      const delay = ctx.createDelay(0.5);
      delay.delayTime.value = 0.19;
      const fb = ctx.createGain();
      fb.gain.value = 0.36;
      const wet = ctx.createGain();
      wet.gain.value = 0.42;

      src.connect(bp);
      bp.connect(dst);
      bp.connect(delay);
      delay.connect(fb);
      fb.connect(delay);
      delay.connect(wet);
      wet.connect(dst);
      nodes.push(bp, delay, fb, wet, ...this._sendReverb(bp, AudioEngine.shimmerIR, 0.25, dst));
      return nodes;
    }

    if (mode === 'space' || mode === 'thunder') {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = mode === 'space' ? 1650 : 2100;
      bp.Q.value = mode === 'space' ? 1.15 : 0.9;
      const delay = ctx.createDelay(0.3);
      delay.delayTime.value = mode === 'space' ? 0.11 : 0.07;
      const wet = ctx.createGain();
      wet.gain.value = 0.30;

      src.connect(bp);
      bp.connect(dst);
      bp.connect(delay);
      delay.connect(wet);
      wet.connect(dst);
      nodes.push(bp, delay, wet);
      return nodes;
    }

    if (mode === 'hole') {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(3800, t0);
      lp.frequency.exponentialRampToValueAtTime(650, t0 + dur * 0.55);
      lp.frequency.exponentialRampToValueAtTime(4200, t0 + dur);
      src.connect(lp);
      lp.connect(dst);
      nodes.push(lp, ...this._sendReverb(lp, AudioEngine.hallIR, 0.32, dst));
      return nodes;
    }

    if (mode === 'ice') {
      src.connect(dst);
      nodes.push(...this._sendReverb(src, AudioEngine.shimmerIR, 0.36, dst));
      return nodes;
    }

    if (mode === 'stadium' || mode === 'slowmo') {
      src.connect(dst);
      nodes.push(...this._sendReverb(src, AudioEngine.hallIR, mode === 'slowmo' ? 0.44 : 0.28, dst));
      return nodes;
    }

    src.connect(dst);
    return nodes;
  }

  _sendReverb(sourceNode, ir, wetAmount, dst) {
    if (!ir) return [];
    const conv = this.ctx.createConvolver();
    conv.buffer = ir;
    const wet = this.ctx.createGain();
    wet.gain.value = wetAmount;
    sourceNode.connect(conv);
    conv.connect(wet);
    wet.connect(dst);
    return [conv, wet];
  }

  stop() {
    this.live.forEach(s => { try { s.stop(); } catch { /* noop */ } });
    this.live = [];
    this.endAt = 0;
  }

  isSpeaking() {
    return !!(this.ctx && this.ctx.currentTime < this.endAt);
  }

  /** 口パク用 0〜1 */
  level() {
    if (!this.ana || !this.isSpeaking()) return 0;
    this.ana.getByteTimeDomainData(this.wave);
    let max = 0;
    for (const x of this.wave) max = Math.max(max, Math.abs(x - 128));
    return Math.min(1, max / 56);
  }

  /** 5バンドミニ波形用（各 0〜1） */
  bands() {
    if (!this.ana || !this.isSpeaking()) return [0, 0, 0, 0, 0];
    this.ana.getByteFrequencyData(this.freq);
    const idxs = [2, 6, 12, 20, 32];
    return idxs.map(i => Math.min(1, (this.freq[i] || 0) / 185));
  }
}

export const VoiceSystem = {
  cast: { duo: 'duo', z: 'z', m: 'm', none: 'none', off: 'none' }[store.get('voice')] || 'duo',
  fxEnabled: store.getBool('voiceFx', true),
  lead: 'z',
  voices: {
    z: new CharacterVoice('z', -0.24),
    m: new CharacterVoice('m', 0.24)
  },
  _onSpeechStart: null,

  init(onSpeechStart) {
    this._onSpeechStart = onSpeechStart;
    AudioEngine.onInit(ctx => {
      Object.values(this.voices).forEach(v => {
        v.attach(ctx);
        v.setStereoPan(this.cast === 'duo');
      });
    });
    this.syncCast();
    this.preload();
  },

  inCast(who) {
    return this.cast === 'duo' || this.cast === who;
  },

  other(who = this.lead) {
    return this.cast === 'duo' ? (who === 'z' ? 'm' : 'z') : who;
  },

  nextLead() {
    if (this.cast === 'duo') {
      this.lead = this.lead === 'z' ? 'm' : 'z';
    } else {
      this.lead = this.cast === 'm' ? 'm' : 'z';
    }
    return this.lead;
  },

  syncCast() {
    if (!this.inCast(this.lead) || this.cast === 'none') {
      this.lead = this.cast === 'm' ? 'm' : 'z';
    }
    Object.values(this.voices).forEach(v => v.setStereoPan(this.cast === 'duo'));
  },

  setCast(nextCast) {
    this.cast = nextCast;
    store.set('voice', nextCast);
    this.syncCast();
    this.preload();
  },

  setFxEnabled(enabled) {
    this.fxEnabled = !!enabled;
    store.setBool('voiceFx', this.fxEnabled);
  },

  preload() {
    Object.keys(this.voices).forEach(w => {
      if (this.inCast(w)) this.voices[w].load();
    });
  },

  ready(who = this.lead) {
    return AudioEngine.on && this.inCast(who) && !!this.voices[who]?.buf;
  },

  lineInfo(key, who = this.lead) {
    return this.voices[who]?.lines[key] || null;
  },

  play(key, { at = 0, who = this.lead, fx = 'clean' } = {}) {
    if (!this.inCast(who)) return 0;
    const v = this.voices[who];
    if (!v) return 0;
    return v.play(key, {
      at,
      fx,
      fxEnabled: this.fxEnabled,
      onStart: this._onSpeechStart
    });
  },

  stopAll() {
    Object.values(this.voices).forEach(v => v.stop());
    AudioEngine.resetDucking();
  },

  fxLabel(fx) {
    if (!this.fxEnabled || !fx || fx === 'clean') return '';
    return VOICE_FX_META[fx]?.label || '';
  }
};
