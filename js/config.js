/* =========================================================
   定数・出目テーマ・チームカラー・タイミング設定
   ========================================================= */

export const THEMES = {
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
    accent: '#8bf6a8', bgA: '#1a9e63', bgB: '#0f3d2d', pip: '#159158',
    effect: 'twins',
    vibe: [25, 60, 25],
    notes: [
      { f: 523, at: 0.00, d: 0.13, type: 'triangle', g: 0.22 },
      { f: 659, at: 0.12, d: 0.30, type: 'triangle', g: 0.24 }
    ]
  },
  3: {
    msg: 'さんかく くるくる！',
    accent: '#ffd95e', bgA: '#e08a12', bgB: '#5a3105', pip: '#d98218',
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
    accent: '#ff9ad5', bgA: '#d2377f', bgB: '#4d0f30', pip: '#cc3d80',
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
    accent: '#c9a4ff', bgA: '#6f34d8', bgB: '#2b0f5e', pip: '#7038d6',
    effect: 'starburst',
    vibe: [40, 40, 40, 40, 90],
    notes: [
      { f: 659, at: 0.00, d: 0.09, type: 'square', g: 0.13 },
      { f: 784, at: 0.08, d: 0.09, type: 'square', g: 0.14 },
      { f: 880, at: 0.16, d: 0.09, type: 'square', g: 0.15 },
      { f: 1046, at: 0.24, d: 0.09, type: 'square', g: 0.16 },
      { f: 1318, at: 0.32, d: 0.46, type: 'triangle', g: 0.25 }
    ]
  },
  6: {
    msg: 'やったー！ だいばくはつ！',
    accent: '#ffe14d', bgA: '#ff4d6d', bgB: '#5c0d3a', pip: '#e03a5c',
    effect: 'fireworks',
    vibe: [60, 70, 60, 70, 200],
    notes: [
      { f: 784, at: 0.00, d: 0.12, type: 'sawtooth', g: 0.13 },
      { f: 784, at: 0.14, d: 0.10, type: 'sawtooth', g: 0.13 },
      { f: 784, at: 0.25, d: 0.13, type: 'sawtooth', g: 0.14 },
      { f: 1046, at: 0.40, d: 0.55, type: 'sawtooth', g: 0.16 },
      { f: 1318, at: 0.40, d: 0.55, type: 'triangle', g: 0.12 },
      { f: 1568, at: 0.58, d: 0.70, type: 'triangle', g: 0.19 },
      { f: 2093, at: 0.72, d: 0.50, type: 'triangle', g: 0.10 }
    ]
  }
};

export const TIMING = {
  CHARGE_MAX: 1300,       // 長押しMAXまでの時間(ms)
  SWEET_WINDOW: 720,      // MAX直後のジャストリリース受付時間(ms)
  TAP_MIN: 170,           // これ未満は通常タップ(ms)
  TAP_POWER: 0.32,        // 通常タップの飛び具合(0〜1)
  COUNT_START: 0.85,      // 声なしのカウント開始(秒)
  COUNT_GAP: 0.23,        // 声なしのカウント間隔(秒)
  VOICE_GAP: 0.40         // 声ありの「いち・に・さん」間隔(秒)
};

export const SHOW_RATE = { few: 0.25, mid: 0.65, max: 1.0 };

export const TEAMS = [
  ['あか', '#ff5a5f'],
  ['あお', '#3f9dff'],
  ['きいろ', '#ffcf33'],
  ['みどり', '#43c873'],
  ['ピンク', '#ff86cb'],
  ['むらさき', '#a874ff']
];

export const TALK_KEYS = {
  1: ['r1a', 'r1b', 'r1c'],
  2: ['r2a', 'r2b'],
  3: ['r3a', 'r3b'],
  4: ['r4a', 'r4b'],
  5: ['r5a', 'r5b'],
  6: ['r6a', 'r6b', 'r6c']
};

export const GO_KEYS = ['go1', 'go2', 'go3', 'go4', 'go5', 'go6'];

export const ARCS = {
  NORMAL: [[0, 0.50, 1], [0.50, 0.76, 0.26], [0.76, 0.92, 0.07], [0.92, 1, 0]],
  MOCHI: [
    [0, 0.30, 1], [0.30, 0.53, 0.60], [0.53, 0.70, 0.34],
    [0.70, 0.83, 0.18], [0.83, 0.93, 0.08], [0.93, 1, 0]
  ],
  TUNE: [...Array(7)].map((_, i) => [i * 0.133, (i + 1) * 0.133, 0.5]).concat([[0.931, 1, 0]]),
  DISCO: [...Array(8)].map((_, i) => [i * 0.118, (i + 1) * 0.118, 0.42]).concat([[0.944, 1, 0]]),
  NONE: [[0, 1, 0]]
};

export const TUNE_NOTES = [523.25, 523.25, 783.99, 783.99, 880, 880, 783.99];
export const DISCO_NOTES = [261.63, 329.63, 392, 523.25, 392, 440, 523.25, 659.25];

export function getSeason() {
  const d = new Date();
  const m = d.getMonth() + 1;
  const day = d.getDate();
  if (m === 1 && day <= 7) return 'ny';
  if (m === 12 && day >= 28) return 'eve';
  return '';
}
