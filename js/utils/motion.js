/* =========================================================
   iPhone モーションセンサー（ふってころがす & ジャイロ3D傾き）
   - iOS 13+ の DeviceMotionEvent / DeviceOrientationEvent 許可フロー対応
   - 振っている最中のカップ内シェイク演出と離し判定（スナップ発射）
   ========================================================= */
import { clamp } from './math.js';
import { store } from '../storage.js';

export class MotionController {
  constructor({ onShakeTick, onShakeLaunch, onTilt, onStateChange }) {
    this.onShakeTick = onShakeTick;
    this.onShakeLaunch = onShakeLaunch;
    this.onTilt = onTilt;
    this.onStateChange = onStateChange;

    this.active = false;
    this.supported = typeof window !== 'undefined' && ('DeviceMotionEvent' in window || 'DeviceOrientationEvent' in window);
    this.needsPermission = typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function';

    // シェイク計測状態
    this.shaking = false;
    this.shakePower = 0;
    this.lastPeakAt = 0;
    this.lastRattleAt = 0;
    this.settleTimer = null;

    // ジャイロ平滑化
    this.tiltX = 0;
    this.tiltY = 0;

    this._onMotion = this._handleMotion.bind(this);
    this._onOrientation = this._handleOrientation.bind(this);

    // 許可ダイアログ不要な端末で前回ONだった場合は自動復帰
    if (this.supported && !this.needsPermission && store.getBool('motion', false)) {
      this._attach();
    }
  }

  /** iPhone ユーザージェスチャー内から呼んでセンサーON/OFFを切り替える */
  async toggle() {
    if (!this.supported) {
      return { ok: false, reason: 'この端末ではモーションセンサーを使えません' };
    }
    if (this.active) {
      this.disable();
      return { ok: true, active: false };
    }

    try {
      if (this.needsPermission) {
        const mRes = await DeviceMotionEvent.requestPermission();
        if (mRes !== 'granted') {
          return { ok: false, reason: 'モーションの許可が必要です（Safari設定を確認）' };
        }
      }
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        try { await DeviceOrientationEvent.requestPermission(); } catch { /* 傾きだけ拒否でもシェイク続行 */ }
      }
    } catch {
      return { ok: false, reason: 'モーションセンサーの許可に失敗しました' };
    }

    this._attach();
    store.setBool('motion', true);
    return { ok: true, active: true };
  }

  disable() {
    if (!this.active) return;
    window.removeEventListener('devicemotion', this._onMotion);
    window.removeEventListener('deviceorientation', this._onOrientation);
    clearTimeout(this.settleTimer);
    this.active = false;
    this.shaking = false;
    this.shakePower = 0;
    this.tiltX = 0;
    this.tiltY = 0;
    this.onTilt?.(0, 0);
    store.setBool('motion', false);
    this.onStateChange?.(false);
  }

  _attach() {
    if (this.active) return;
    this.active = true;
    window.addEventListener('devicemotion', this._onMotion, { passive: true });
    window.addEventListener('deviceorientation', this._onOrientation, { passive: true });
    this.onStateChange?.(true);
  }

  _handleMotion(e) {
    if (!this.active) return;
    const acc = e.acceleration || e.accelerationIncludingGravity;
    if (!acc) return;

    const x = acc.x || 0;
    const y = acc.y || 0;
    const z = acc.z || 0;
    // accelerationIncludingGravity しか無い場合は重力 9.8 を差し引く
    const mag = e.acceleration
      ? Math.hypot(x, y, z)
      : Math.abs(Math.hypot(x, y, z) - 9.81);

    const now = performance.now();
    if (mag > 11.5) {
      this.lastPeakAt = now;
      this.shaking = true;
      this.shakePower = clamp(this.shakePower + (mag - 9) * 0.028, 0.25, 1);

      if (now - this.lastRattleAt > 78) {
        this.lastRattleAt = now;
        this.onShakeTick?.(this.shakePower, x, y);
      }

      clearTimeout(this.settleTimer);
      // 振り終わり（260ms 静止）で自然にサイコロを放つ
      this.settleTimer = setTimeout(() => {
        if (!this.shaking) return;
        const p = clamp(this.shakePower, 0.35, 1);
        this.shaking = false;
        this.shakePower = 0;
        this.onShakeLaunch?.(p);
      }, 260);
    }
  }

  _handleOrientation(e) {
    if (!this.active || e.gamma == null || e.beta == null) return;
    // 縦持ち基準の心地よい傾き範囲 (-30°..30°) を -1..1 に正規化
    const targetX = clamp(e.gamma / 32, -1, 1);
    const targetY = clamp((e.beta - 45) / 35, -1, 1);
    this.tiltX += (targetX - this.tiltX) * 0.16;
    this.tiltY += (targetY - this.tiltY) * 0.16;
    this.onTilt?.(this.tiltX, this.tiltY);
  }
}
