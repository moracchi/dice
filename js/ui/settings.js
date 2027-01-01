/* =========================================================
   せっていシート UI（iOSボトムシート・VOICEVOXキャラ切替・モーション許可）
   ========================================================= */
import { AudioEngine } from '../audio/engine.js';
import { Sound } from '../audio/sfx.js';
import { VoiceSystem } from '../audio/voice.js';
import { Haptics } from '../utils/haptics.js';
import { store } from '../storage.js';

export class SettingsModal {
  constructor({ dom, roller, pawns, motion, getPlayers, setPlayers, onOpen, onClose }) {
    this.dom = dom;
    this.roller = roller;
    this.pawns = pawns;
    this.motion = motion;
    this.getPlayers = getPlayers;
    this.setPlayers = setPlayers;
    this.onOpen = onOpen;
    this.onClose = onClose;

    this.showGuess = store.getBool('guessBar', true);
    this._applyGuessVisibility();
    this._bind();
    this.paint();
  }

  open() {
    AudioEngine.unlock();
    Haptics.tap();
    Sound.click();
    this.paint();
    this.onOpen(this.dom.setModal);
  }

  paint() {
    const state = {
      voice: VoiceSystem.cast,
      voiceFx: VoiceSystem.fxEnabled ? 'on' : 'off',
      show: this.roller.showRate,
      players: String(this.getPlayers())
    };

    this.dom.segButtons.forEach(btn => {
      const key = btn.parentNode.dataset.set;
      const on = state[key] === btn.dataset.v;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', String(on));
    });

    this.dom.motionToggle.setAttribute('aria-checked', String(this.motion.active));
    this.dom.guessToggle.setAttribute('aria-checked', String(this.showGuess));
    this.dom.hapticToggle.setAttribute('aria-checked', String(Haptics.enabled));
    this.dom.motionStatus.textContent = this.motion.active
      ? 'ON：iPhoneを振ると転がり、傾きで3Dが光ります'
      : 'OFF：タップしてiPhoneモーションを有効化';
  }

  _applyGuessVisibility() {
    this.dom.guessBar.classList.toggle('hidden', !this.showGuess);
  }

  _bind() {
    this.dom.setBtn.addEventListener('click', () => this.open());
    this.dom.setClose.addEventListener('click', () => this._close());
    this.dom.setDone.addEventListener('click', () => this._close());
    this.dom.setModal.addEventListener('click', e => {
      if (e.target === this.dom.setModal) this._close();
    });

    // セグメントボタン（声キャラ・声エフェクト・出やすさ・人数）
    this.dom.segButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const set = btn.parentNode.dataset.set;
        const val = btn.dataset.v;
        AudioEngine.unlock();
        VoiceSystem.stopAll();
        Haptics.tap();
        Sound.click();

        if (set === 'voice') {
          VoiceSystem.setCast(val);
          this.pawns.paintCast();
          if (val !== 'none') {
            VoiceSystem.play('on', { at: 0.08, who: VoiceSystem.lead });
            if (val === 'duo') {
              const firstLen = (VoiceSystem.lineInfo('on', VoiceSystem.lead) || [0, 1.5])[1];
              VoiceSystem.play('on', { at: 0.18 + firstLen, who: VoiceSystem.other() });
            }
          }
        } else if (set === 'voiceFx') {
          VoiceSystem.setFxEnabled(val === 'on');
          if (val === 'on' && VoiceSystem.cast !== 'none') {
            VoiceSystem.play('go1', { at: 0.06, who: VoiceSystem.lead, fx: 'stadium' });
          }
        } else if (set === 'show') {
          this.roller.setShowRate(val);
        } else if (set === 'players') {
          this.setPlayers(+val);
        }

        this.paint();
      });
    });

    // iPhone モーションセンサー トグル
    this.dom.motionToggle.addEventListener('click', async () => {
      AudioEngine.unlock();
      Haptics.tap();
      Sound.click();
      const res = await this.motion.toggle();
      if (!res.ok) {
        this.dom.motionStatus.textContent = res.reason;
      }
      this.paint();
    });

    // よそうバー表示トグル
    this.dom.guessToggle.addEventListener('click', () => {
      Haptics.tap();
      Sound.click();
      this.showGuess = !this.showGuess;
      store.setBool('guessBar', this.showGuess);
      this._applyGuessVisibility();
      this.paint();
    });

    // ハプティクストグル
    this.dom.hapticToggle.addEventListener('click', () => {
      Sound.click();
      Haptics.setEnabled(!Haptics.enabled);
      if (Haptics.enabled) Haptics.tap();
      this.paint();
    });
  }

  _close() {
    VoiceSystem.stopAll();
    Haptics.tap();
    Sound.click();
    this.onClose();
  }
}
