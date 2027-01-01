/* =========================================================
   安全なローカルストレージ管理（プライベートブラウズ対応）
   ========================================================= */

const PREFIX = 'dice.';

export const store = {
  get(key, fallback = null) {
    try {
      const val = localStorage.getItem(PREFIX + key);
      return val === null ? fallback : val;
    } catch {
      return fallback;
    }
  },

  set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, String(value));
    } catch {
      // プライベートブラウズや容量制限時は無視
    }
  },

  getJson(key, fallback = {}) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  },

  setJson(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      // noop
    }
  },

  getBool(key, fallback = true) {
    const val = this.get(key);
    if (val === null) return fallback;
    return val === 'on' || val === 'true' || val === '1';
  },

  setBool(key, bool) {
    this.set(key, bool ? 'on' : 'off');
  }
};
