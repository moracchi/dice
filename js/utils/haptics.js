/* =========================================================
   iPhone ハプティクス（iOS 17.4+ Taptic Switch + vibrate）& WakeLock
   ========================================================= */
import { store } from '../storage.js';

let enabled = store.getBool('haptic', true);
let triggerEl = null;
let wakeLock = null;

export const Haptics = {
  init(labelEl) {
    triggerEl = labelEl;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && wakeLock === null) {
        this.requestWakeLock();
      }
    });
    document.addEventListener('pointerdown', () => this.requestWakeLock(), { once: true });
  },

  get enabled() {
    return enabled;
  },

  setEnabled(val) {
    enabled = !!val;
    store.setBool('haptic', enabled);
  },

  /**
   * ユーザージェスチャー内で呼ぶと iPhone (iOS 17.4+ Safari) の
   * Taptic Engine による心地よいクリック振動を発生させる
   */
  tap() {
    if (!enabled) return;
    if (triggerEl) {
      try { triggerEl.click(); } catch { /* noop */ }
    }
    if (navigator.vibrate) {
      try { navigator.vibrate(12); } catch { /* noop */ }
    }
  },

  /** パターン振動（Android 等 vibrate 対応端末 + ジェスチャー時は iOS Taptic） */
  vibrate(pattern) {
    if (!enabled) return;
    if (navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch { /* noop */ }
    }
  },

  async requestWakeLock() {
    if (!('wakeLock' in navigator)) return;
    try {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } catch {
      // 低電力モードや未対応時は黙ってスキップ
    }
  }
};
