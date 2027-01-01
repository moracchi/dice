/* =========================================================
   操作・ジェスチャーコントローラー（iPhone ワンハンド最適化）
   - タップで転がす / 長押しチャージ＆ジャストリリース / 限界オーバーヒート
   - ステージ上での指フリック投げ（軌跡パーティクル＆投げ方向連動）
   - ロール中のインタラクティブ途中タップ中継
   ========================================================= */
import { TIMING } from '../config.js';
import { clamp } from '../utils/math.js';
import { AudioEngine } from '../audio/engine.js';
import { Sound } from '../audio/sfx.js';
import { Haptics } from '../utils/haptics.js';
import { FX } from '../fx/particles.js';

export class GestureControls {
  constructor({ dom, cube, roller, isModalOpen, onBeforeAction, onRoll }) {
    this.dom = dom;
    this.cube = cube;
    this.roller = roller;
    this.isModalOpen = isModalOpen;
    this.onBeforeAction = onBeforeAction;
    this.onRoll = onRoll;

    this.charging = false;
    this.chargeAt = 0;
    this.maxedAt = 0;
    this.chargeRaf = 0;
    this.chargeStep = 0;
    this.lastAbsorbAt = 0;

    // フリック判定用
    this.pointerId = null;
    this.fromStage = false;
    this.startX = 0;
    this.startY = 0;
    this.lastX = 0;
    this.lastY = 0;
    this.isFlicking = false;

    this._bindEvents();
  }

  get isBusy() {
    return this.charging || this.isFlicking;
  }

  _bindEvents() {
    const { rollBtn, stage } = this.dom;

    rollBtn.addEventListener('pointerdown', e => {
      e.stopPropagation();
      if (this.roller.rolling) {
        this.roller.handleMidRollTap();
        return;
      }
      this._beginPointer(e, false);
    });

    stage.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      if (this.roller.rolling) {
        this.roller.handleMidRollTap();
        return;
      }
      this._beginPointer(e, true);
    });

    window.addEventListener('pointermove', e => this._movePointer(e), { passive: true });
    window.addEventListener('pointerup', e => this._endPointer(e));
    window.addEventListener('pointercancel', e => this._endPointer(e));
    window.addEventListener('blur', () => this._cancelCharge());

    rollBtn.addEventListener('contextmenu', e => e.preventDefault());
    stage.addEventListener('contextmenu', e => e.preventDefault());

    // キーボード操作（PC確認＆アクセシビリティ）
    const isRollKey = e => (e.code === 'Space' || e.code === 'Enter') && !this.isModalOpen() &&
      !(e.target !== rollBtn && e.target.matches?.('button:focus-visible'));

    document.addEventListener('keydown', e => {
      if (isRollKey(e)) {
        e.preventDefault();
        if (this.roller.rolling) {
          this.roller.handleMidRollTap();
          return;
        }
        if (!e.repeat && !this.charging) this._startCharge();
      }
    });

    document.addEventListener('keyup', e => {
      if ((e.code === 'Space' || e.code === 'Enter') && this.charging) {
        this._finishCharge();
      }
    });

    // iPhone Safari 音声許可の確実なアンロック
    window.addEventListener('touchend', () => AudioEngine.unlock(), { passive: true });
  }

  _beginPointer(e, fromStage) {
    if (this.roller.rolling || this.charging || this.isModalOpen()) return;
    if (e.button !== undefined && e.button !== 0) return;

    AudioEngine.unlock();
    Haptics.tap();
    this.pointerId = e.pointerId;
    this.fromStage = fromStage;
    this.startX = this.lastX = e.clientX;
    this.startY = this.lastY = e.clientY;
    this.isFlicking = false;

    this._startCharge();
  }

  _movePointer(e) {
    if (!this.charging || !this.fromStage || e.pointerId !== this.pointerId) return;
    const dx = e.clientX - this.startX;
    const dy = e.clientY - this.startY;
    const dist = Math.hypot(dx, dy);

    this.lastX = e.clientX;
    this.lastY = e.clientY;

    // ステージ上で28px以上動かしたら「フリック投げモード」へシームレス遷移
    if (!this.isFlicking && dist > 28) {
      this.isFlicking = true;
      Sound.chargeOff();
      this.dom.cubeWrap.classList.remove('charging');
      this.dom.rollBtn.classList.remove('charging', 'maxed', 'sweet');
      this.dom.chargeFill.style.transform = 'scaleX(0)';
      this.dom.auraEl.classList.remove('charge-glow');
      this.dom.rollLabel.textContent = 'はなして なげる！';
    }

    if (this.isFlicking) {
      const pullX = clamp(dx * 0.35, -75, 75);
      const pullY = clamp(dy * 0.35, -65, 55);
      this.cube.setPose({ x: pullX, y: pullY, scaleX: 1.04, scaleY: 0.96, shadowX: pullX * 0.7 });
      FX.trail(e.clientX, e.clientY, getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#ffe14d');
    }
  }

  _endPointer(e) {
    if (!this.charging) return;
    if (e && e.pointerId !== undefined && this.pointerId !== null && e.pointerId !== this.pointerId) return;

    if (this.isFlicking) {
      const dx = this.lastX - this.startX;
      const dy = this.lastY - this.startY;
      const dist = Math.hypot(dx, dy);
      const power = clamp(dist / 220, 0.35, 1);

      this._resetChargeVisuals();
      Sound.flickWhoosh(power);
      Haptics.tap();
      this.onRoll({ power, flickX: dx, flickY: dy });
      return;
    }

    this._finishCharge();
  }

  _startCharge() {
    this.onBeforeAction();
    this.charging = true;
    this.chargeStep = 0;
    this.maxedAt = 0;
    this.chargeAt = performance.now();

    this.dom.cubeWrap.classList.add('charging');
    this.dom.rollBtn.classList.add('charging');
    this.dom.auraEl.className = 'aura charge-glow';
    Sound.chargeOn();
    this.chargeRaf = requestAnimationFrame(() => this._chargeLoop());
  }

  _chargeLoop() {
    if (!this.charging || this.isFlicking) return;
    const now = performance.now();
    const held = now - this.chargeAt - TIMING.TAP_MIN;
    const q = clamp(held / TIMING.CHARGE_MAX);
    const over = clamp((held - TIMING.CHARGE_MAX) / 5000);

    this.dom.chargeFill.style.transform = `scaleX(${q.toFixed(3)})`;
    this.dom.cubeWrap.style.setProperty('--cq', (1 + q * 3.2 + over * 5).toFixed(2));
    this.dom.auraEl.style.setProperty('--charge-aura', (q * 0.95).toFixed(2));

    // エネルギー吸収パーティクル
    if (q > 0.15 && now - this.lastAbsorbAt > (q >= 1 ? 55 : 95)) {
      this.lastAbsorbAt = now;
      const c = this.cube.getCenter();
      FX.absorb(c.x, c.y, q >= 1 ? '#7ef6ff' : '#ffe14d');
    }

    if (this.chargeStep < 1 && held > 200) {
      this.chargeStep = 1;
      this.dom.rollLabel.textContent = 'ためてる…';
      this.roller.say('charge', { mood: 'normal' });
    }

    if (this.chargeStep < 2 && q >= 1) {
      this.chargeStep = 2;
      this.maxedAt = now;
      this.dom.rollBtn.classList.add('maxed', 'sweet');
      this.dom.rollLabel.textContent = '✨ いま はなして！';
      Sound.ding();
      Haptics.vibrate([25, 40, 25]);
      this.roller.say('release', { mood: 'sparkle' });
    }

    // ジャストリリース受付ウィンドウ終了
    if (this.maxedAt && now - this.maxedAt > TIMING.SWEET_WINDOW) {
      this.dom.rollBtn.classList.remove('sweet');
      if (this.chargeStep === 2) this.dom.rollLabel.textContent = 'はなして！';
    }

    if (this.chargeStep < 3 && held > TIMING.CHARGE_MAX + 2600) {
      this.chargeStep = 3;
      this.roller.setVignette(true, true);
      this.roller.say('overheat', { mood: 'shock' });
      Haptics.vibrate([20, 20, 20, 20, 20, 20, 20]);
    }

    if (held > TIMING.CHARGE_MAX + 5200) {
      this._finishCharge('slip');
      return;
    }

    this.chargeRaf = requestAnimationFrame(() => this._chargeLoop());
  }

  _finishCharge(how) {
    if (!this.charging) return;
    const now = performance.now();
    const held = now - this.chargeAt;
    const inSweet = this.maxedAt > 0 && (now - this.maxedAt) <= TIMING.SWEET_WINDOW && how !== 'slip';

    this._resetChargeVisuals();
    const power = held < TIMING.TAP_MIN
      ? TIMING.TAP_POWER
      : Math.min(1, (held - TIMING.TAP_MIN) / TIMING.CHARGE_MAX);

    this.onRoll({
      power,
      opening: how === 'slip' ? 'slip' : null,
      perfect: inSweet
    });
  }

  _cancelCharge() {
    if (!this.charging) return;
    this._resetChargeVisuals();
    this.cube.settle();
  }

  _resetChargeVisuals() {
    this.charging = false;
    this.isFlicking = false;
    this.pointerId = null;
    cancelAnimationFrame(this.chargeRaf);
    Sound.chargeOff();
    this.roller.setVignette(false);
    this.dom.cubeWrap.classList.remove('charging');
    this.dom.cubeWrap.style.removeProperty('--cq');
    this.dom.rollBtn.classList.remove('charging', 'maxed', 'sweet');
    this.dom.chargeFill.style.transform = 'scaleX(0)';
    this.dom.auraEl.classList.remove('charge-glow');
    this.dom.auraEl.style.removeProperty('--charge-aura');
    this.dom.rollLabel.textContent = 'ころがす！';
  }
}
