/* =========================================================
   ずんだもん＆四国めたん コマ制御・吹き出し・リアルタイム波形・口パク
   ========================================================= */
import { VoiceSystem } from '../audio/voice.js';
import { AudioEngine } from '../audio/engine.js';
import { Sound } from '../audio/sfx.js';
import { Haptics } from '../utils/haptics.js';
import { getSeason } from '../config.js';
import { quakeScreen, replay } from '../utils/math.js';

const MOOD_CLASSES = ['mood-happy', 'mood-shock', 'mood-angry', 'mood-sparkle'];

export class PawnController {
  constructor({ dom, isBusy, onChat, onIdleSpeak }) {
    this.dom = dom;
    this.isBusy = isBusy;
    this.onChat = onChat;
    this.onIdleSpeak = onIdleSpeak;

    this.mouthRaf = 0;
    this.idleTimers = [];
    this.pokes = 0;
    this.pokeAt = 0;
    this.greeted = {};
    this.waveBars = Array.from(dom.voiceWave.querySelectorAll('i'));

    this._bindPokes();
  }

  pawnBtnOf(who) {
    return VoiceSystem.cast === 'duo' && who === 'm' ? this.dom.subPawn : this.dom.mainPawn;
  }

  pawnSvgOf(who) {
    return this.pawnBtnOf(who).querySelector('.pawn');
  }

  paintCast() {
    document.body.dataset.cast = VoiceSystem.cast;
    this.dom.speechBox.dataset.who = VoiceSystem.cast === 'none' ? 'none' : VoiceSystem.lead;
    this.dom.speakerTag.textContent = VoiceSystem.lead === 'm' ? '四国めたん' : 'ずんだもん';
  }

  showSpeech(text, who = VoiceSystem.lead, fxBadge = '') {
    const activeWho = VoiceSystem.cast === 'none' ? 'none' : who;
    this.dom.speechBox.dataset.who = activeWho;
    if (activeWho !== 'none') {
      this.dom.speakerTag.textContent = activeWho === 'm' ? '四国めたん' : 'ずんだもん';
    }
    this.dom.voiceFxBadge.textContent = fxBadge || '';
    this.dom.voiceFxBadge.classList.toggle('hidden', !fxBadge);
    this.dom.msgEl.textContent = text;
    this.dom.msgEl.dataset.who = VoiceSystem.cast === 'duo' && who ? who : '';
    replay(this.dom.msgEl, 'pop');
  }

  setMood(who, mood = 'normal') {
    const svg = this.pawnSvgOf(who);
    if (!svg) return;
    svg.classList.remove(...MOOD_CLASSES);
    if (mood && mood !== 'normal') svg.classList.add('mood-' + mood);
  }

  goTile(i) {
    this.dom.trackEl.style.setProperty('--i', i);
    for (let n = 1; n <= 6; n++) {
      this.dom.tiles[n - 1].classList.toggle('lit', n <= i);
    }
  }

  hop(who) {
    replay(this.dom.mainPawn.querySelector('.pawn'), 'hop');
    const target = this.pawnBtnOf(who);
    if (target !== this.dom.mainPawn) {
      replay(target.querySelector('.pawn'), 'hop');
    }
  }

  setSleep(asleep) {
    [this.dom.mainPawn, this.dom.subPawn].forEach(btn => {
      btn.querySelector('.pawn').classList.toggle('sleep', asleep);
    });
  }

  /** AnalyserNode からリアルタイム音量を取得し口パク＆5バンド波形を駆動 */
  startTalkLoop() {
    if (this.mouthRaf) return;
    const loop = () => {
      let busy = false;
      let peakBands = [0, 0, 0, 0, 0];

      for (const w of ['z', 'm']) {
        if (!VoiceSystem.inCast(w)) continue;
        const v = VoiceSystem.voices[w];
        const speaking = v.isSpeaking();
        if (speaking) {
          busy = true;
          const b = v.bands();
          for (let i = 0; i < 5; i++) peakBands[i] = Math.max(peakBands[i], b[i]);
        }
        const level = v.level();
        const mouth = this.pawnBtnOf(w).querySelector('.mouth');
        if (mouth) mouth.setAttribute('ry', (1.6 + level * 5.6).toFixed(1));
      }

      this.dom.voiceWave.classList.toggle('speaking', busy);
      for (let i = 0; i < this.waveBars.length; i++) {
        const h = busy ? 4 + peakBands[i] * 11 : 4;
        this.waveBars[i].style.height = h.toFixed(1) + 'px';
      }

      this.mouthRaf = busy ? requestAnimationFrame(loop) : 0;
    };
    this.mouthRaf = requestAnimationFrame(loop);
  }

  resetIdle(hasRolled) {
    this.idleTimers.forEach(clearTimeout);
    this.idleTimers = [];
    if (!hasRolled) return;

    const isQuiet = () => document.visibilityState !== 'visible' || this.isBusy();
    this.idleTimers.push(setTimeout(() => {
      if (isQuiet()) return;
      this.onIdleSpeak('idle');
    }, 30000));

    this.idleTimers.push(setTimeout(() => {
      if (isQuiet()) return;
      this.setSleep(true);
      this.onIdleSpeak('sleep');
    }, 75000));
  }

  awake(hasRolled = true) {
    this.setSleep(false);
    this.resetIdle(hasRolled);
  }

  _bindPokes() {
    [this.dom.mainPawn, this.dom.subPawn].forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const who = btn === this.dom.subPawn ? 'm' : (VoiceSystem.cast === 'm' ? 'm' : 'z');
        AudioEngine.unlock();
        Haptics.tap();
        Sound.hop();
        replay(btn.querySelector('.pawn'), 'hop');

        const now = performance.now();
        this.pokes = now - this.pokeAt < 2500 ? this.pokes + 1 : 1;
        this.pokeAt = now;

        const wasAsleep = btn.querySelector('.pawn').classList.contains('sleep');
        this.awake(true);

        const hour = new Date().getHours();
        const season = getSeason();
        if (wasAsleep) {
          this.onChat('wake', { who, mood: 'shock' });
        } else if (this.pokes >= 5) {
          this.pokes = 0;
          if (this.onChat('poke5', { who, mood: 'angry' })) quakeScreen();
        } else if (!this.greeted[who]) {
          this.greeted[who] = this.onChat(season === 'ny' ? 'ny_poke' : 'hello', { who, mood: 'happy' });
        } else {
          const keys = ['poke1', 'poke2', 'poke3', 'poke4'];
          if (season) keys.push(season + '_poke');
          if (hour >= 21 || hour < 5) keys.push('late');
          this.onChat(keys, { who, mood: 'happy' });
        }
      });
    });
  }
}
