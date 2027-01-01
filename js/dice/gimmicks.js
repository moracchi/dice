/* =========================================================
   ギミックサイコロ図鑑データ（全26種：クラシック20種＋新ギミック6種）
   - どれも見ため・演出・声DSP・操作ギミックのみ。出目の公平性(1〜6等確率)は不変
   - インタラクティブギミック（egg / balloon / roulette / bunshin / pinball / thunder）は
     転がっている途中に画面をタップして遊べる！
   ========================================================= */
import { ARCS, DISCO_NOTES, TUNE_NOTES } from '../config.js';
import { FX } from '../fx/particles.js';
import { Sound } from '../audio/sfx.js';
import { Haptics } from '../utils/haptics.js';
import { hump, quakeScreen, replay, rnd, smooth, some, span, spring } from '../utils/math.js';

const EGG_SVG =
  '<svg viewBox="0 0 100 110">' +
  '<g class="shell-b"><path d="M8 62 L22 54 L34 64 L48 53 L62 65 L76 54 L92 62 C92 92 74 108 50 108 C26 108 8 92 8 62Z" fill="#fff3d6" stroke="#e3c890" stroke-width="2"/></g>' +
  '<g class="shell-t"><path d="M8 63 C8 30 28 2 50 2 C72 2 92 30 92 63 L76 55 L62 66 L48 54 L34 65 L22 55Z" fill="#fff3d6" stroke="#e3c890" stroke-width="2"/>' +
  '<circle cx="34" cy="30" r="6" fill="#ffc46b"/><circle cx="64" cy="22" r="4.5" fill="#ff9ab5"/><circle cx="70" cy="44" r="6.5" fill="#8fd7ff"/></g>' +
  '<path class="crack" d="M8 62 L22 54 L34 64 L48 53 L62 65 L76 54 L92 62" fill="none" stroke="#7a5a2a" stroke-width="3"/></svg>';

const UFO_SVG =
  '<svg viewBox="0 0 160 200">' +
  '<path class="beam" d="M58 62 L102 62 L134 196 L26 196Z" fill="#fff6a0" opacity=".55"/>' +
  '<ellipse cx="80" cy="34" rx="32" ry="28" fill="#bdf1ff"/>' +
  '<circle cx="80" cy="32" r="13" fill="#9be15d"/>' +
  '<circle cx="75" cy="30" r="3" fill="#20301a"/><circle cx="85" cy="30" r="3" fill="#20301a"/>' +
  '<ellipse cx="80" cy="52" rx="76" ry="20" fill="#b9bfd6"/>' +
  '<ellipse cx="80" cy="47" rx="58" ry="11" fill="#dfe4f5"/>' +
  '<circle cx="30" cy="55" r="5" fill="#ff5a7a"/><circle cx="62" cy="62" r="5" fill="#ffe14d"/>' +
  '<circle cx="98" cy="62" r="5" fill="#5fe08a"/><circle cx="130" cy="55" r="5" fill="#5fb8ff"/></svg>';

const BALLOON_SVG =
  '<svg viewBox="0 0 100 190">' +
  '<path d="M50 108 Q42 140 50 186" fill="none" stroke="#fff" stroke-width="2.5"/>' +
  '<path d="M43 112 L57 112 L50 102Z" fill="#d63b56"/>' +
  '<ellipse cx="50" cy="54" rx="42" ry="50" fill="#ff5a78"/>' +
  '<ellipse cx="35" cy="34" rx="8" ry="14" fill="#ffb3c1" transform="rotate(24 35 34)"/></svg>';

const EARS_SVG =
  '<svg viewBox="0 0 100 100">' +
  '<path d="M8 14 L14 -22 L44 2Z M92 14 L86 -22 L56 2Z" fill="#f6a94a" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>' +
  '<path d="M17 4 L19 -11 L32 0Z M83 4 L81 -11 L68 0Z" fill="#ffd0d8"/>' +
  '<g stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M-16 46 L4 50 M-16 64 L4 62 M116 46 L96 50 M116 64 L96 62"/></g></svg>';

const SNOWCAP_SVG =
  '<svg viewBox="0 0 100 100">' +
  '<path d="M10 18 Q50 -24 90 18 L86 28 Q50 16 14 28Z" fill="#ff4d6d" stroke="#fff" stroke-width="3"/>' +
  '<rect x="8" y="16" width="84" height="14" rx="7" fill="#ffffff"/>' +
  '<circle cx="50" cy="-10" r="10" fill="#ffffff"/></svg>';

const WARP_BACK = '<div class="warp-pair"><i class="portal portal-a"></i><i class="portal portal-b"></i></div>';

export const GIMMICKS = [
  /* ===================== クラシック 20種（演出・声DSP強化） ===================== */
  {
    id: 'mochi', name: 'ずんだもち', icon: '🍡', star: 1,
    voiceKey: 'k_mochi', voiceFx: 'clean',
    dur: 2600, arcs: ARCS.MOCHI, squash: 0.62,
    land(i, p, env) {
      Sound.boing(p);
      FX.ring({ x: env.px, y: env.py + env.D * 0.4, color: '#b7eb78', r0: 12, r1: 72 * p, maxLife: 20 });
    }
  },
  {
    id: 'mini', name: 'ミニミニ', icon: '🐜', star: 1,
    voiceKey: 'k_mini', voiceFx: 'mini',
    dur: 2300, arcs: ARCS.NONE,
    move(t, s, env) {
      const w = Math.sin(t * Math.PI * 6);
      s.k = 1 - 0.66 * Math.min(1, t / 0.12) * Math.min(1, (1 - t) / 0.12);
      s.x = w * env.W * 0.34 * (1 - t);
      s.y = -Math.abs(Math.sin(t * Math.PI * 9)) * env.D * 0.5 * (1 - t) + env.D * (1 - s.k) * 0.5;
    },
    at: [0.08, 0.25, 0.42, 0.58, 0.75, 0.92].map(t => [t, () => Sound.squeak()])
  },
  {
    id: 'ice', name: 'つるつる こおり', icon: '🧊', star: 1,
    voiceKey: 'k_ice', voiceFx: 'ice',
    dur: 2500, arcs: ARCS.NONE, spin: [0, 3, 0],
    move(t, s, env) {
      s.x = Math.sin(t * Math.PI * 4) * (env.W / 2 - env.D * 0.55) * Math.pow(1 - t, 0.8);
    },
    tick(env) {
      FX.puff(env.px, env.py + env.D * 0.5, {
        vx: (Math.random() - 0.5) * 3, vy: -1 - Math.random() * 2,
        g: 0.08, size: 5 + rnd(5), color: some(['#fff', '#bfeaff']), shape: 'spark', maxLife: 40
      });
    },
    at: [0.02, 0.13, 0.37, 0.62, 0.87].map(t => [t, () => Sound.shing()])
  },
  {
    id: 'fire', name: 'メラメラ ほのお', icon: '🔥', star: 1,
    voiceKey: 'k_fire', voiceFx: 'clean',
    dur: 2100,
    tick(env) {
      Sound.crackle();
      for (let i = 0; i < 4; i++) {
        FX.puff(env.px + (Math.random() - 0.5) * env.D, env.py + env.D * 0.3, {
          vx: (Math.random() - 0.5) * 1.6, vy: -2 - Math.random() * 4,
          g: -0.06, size: 9 + rnd(12), color: some(['#ff5a1f', '#ff9a1f', '#ffe14d']), maxLife: 30
        });
      }
    }
  },
  {
    id: 'balloon', name: 'ふわふわ ふうせん', icon: '🎈', star: 1,
    interactive: true, cue: '👆 タップで ふうせんを われ！',
    voiceKey: 'k_balloon', voiceFx: 'clean',
    dur: 3300, arcs: ARCS.NONE, spin: [0, 1, 0], prop: BALLOON_SVG,
    turn: t => smooth(span(t, 0.56, 0.86)),
    move(t, s, env) {
      s.k = 1 - 0.4 * span(t, 0, 0.1) * (1 - span(t, 0.62, 0.78));
      if (t < 0.58) {
        const u = smooth(t / 0.58);
        s.y = env.D * (0.2 * span(t, 0, 0.1) - 0.38 * u);
        s.x = Math.sin(t * 14) * env.D * 0.4 * u;
      } else if (t < 0.72) {
        const u = (t - 0.58) / 0.14;
        s.y = -env.D * 0.18 * (1 - u * u);
        s.x = Math.sin(0.58 * 14) * env.D * 0.4 * (1 - u);
      } else {
        s.y = -env.D * 0.16 * hump(span(t, 0.72, 0.9));
      }
      env.propEl.style.transform =
        `translate(${s.x}px, ${s.y - env.D * 0.78}px) rotate(${Math.sin(t * 14 + 1) * 5}deg) scale(${Math.min(0.5, t * 6)})`;
    },
    onTap(env) {
      if (env.progress < 0.57) {
        env.jumpTo(0.58);
        env.hideCue();
        return true;
      }
      return false;
    },
    at: [
      [0.58, env => {
        Sound.pop();
        Haptics.tap();
        env.hideCue();
        env.propEl.innerHTML = '';
        FX.ring({ x: env.px, y: env.py - env.D, color: '#ff5a78', r0: 10, r1: 95, maxLife: 20 });
        FX.burst(env.px, env.py - env.D, 18, { color: '#ff5a78', shape: 'triangle' });
      }],
      [0.72, env => { Sound.land(1); FX.ring({ x: env.px, y: env.py + env.D * 0.4, color: '#fff', r0: 10, r1: 65 }); }],
      [0.90, () => Sound.land(0.4)]
    ]
  },
  {
    id: 'neko', name: 'ねこ', icon: '🐱', star: 1,
    voiceKey: 'k_neko', voiceFx: 'clean',
    dur: 2100, keep: true,
    land(i, p, env) {
      Sound.land(p * 0.7);
      FX.puff(env.px, env.py + env.D * 0.4, {
        txt: '🐾', shape: 'text', vx: (i - 1) * 2, vy: -2, g: 0.02, size: 13, vr: 0, rot: 0, maxLife: 80
      });
    },
    end(env) {
      env.propEl.innerHTML = EARS_SVG;
      env.propEl.style.transform = '';
      replay(env.propEl, 'pop');
      return 'nya';
    }
  },
  {
    id: 'music', name: 'きらきら おんがく', icon: '🎵', star: 1,
    voiceKey: 'k_music', voiceFx: 'stadium',
    dur: 2900, arcs: ARCS.TUNE, squash: 0.3,
    land(i, p, env) {
      Sound.note(TUNE_NOTES[i]);
      FX.puff(env.px, env.py, {
        txt: some(['♪', '♫']), shape: 'text',
        vx: (i % 2 ? 1 : -1) * (2 + Math.random() * 2), vy: -5, g: 0.05, size: 16,
        color: some(['#ffe14d', '#8bf6a8', '#7fe3ff', '#ff9ad5']), vr: 0, rot: 0, maxLife: 80
      });
    }
  },
  {
    id: 'giant', name: 'きょだい', icon: '🦣', star: 2,
    voiceKey: 'k_giant', voiceFx: 'giant',
    dur: 2300,
    move(t, s) {
      s.k = 1 + 0.72 * Math.min(1, t / 0.2) * Math.min(1, (1 - t) / 0.1);
      s.y *= 0.35;
    },
    land(i, p, env) {
      Sound.quake(p);
      FX.ring({ x: env.px, y: env.py + env.D * 0.4, color: '#ffe14d', r0: 25, r1: 150, width: 7, maxLife: 28 });
      if (i < 2) { quakeScreen(i === 0); env.hitstop(38); }
      if (i === 0) Haptics.vibrate([120, 30, 60]);
    }
  },
  {
    id: 'pinball', name: 'ピンボール', icon: '🎯', star: 2,
    interactive: true, cue: '👆 タップで バンパー加速！',
    voiceKey: 'k_pinball', voiceFx: 'clean',
    dur: 2700, arcs: ARCS.NONE, fly: true, turn: t => t,
    move(t, s, env) {
      const P = [
        [0, 0], [env.left, env.up * 0.35], [env.right, env.up * 0.8],
        [env.left * 0.3, env.up], [env.left, env.D * 0.4], [env.right, env.up * 0.3],
        [0, env.up * 0.9], [0, 0]
      ];
      const q = Math.min(6.999, t * 7), i = Math.floor(q), u = q - i;
      s.x = P[i][0] + (P[i + 1][0] - P[i][0]) * u;
      s.y = P[i][1] + (P[i + 1][1] - P[i][1]) * u;
      s.k = 1 - 0.35 * Math.min(1, t * 8) * Math.min(1, (1 - t) * 8);
      s.shadow = 0;
    },
    onTap(env) {
      Sound.ping(rnd(4));
      Haptics.tap();
      FX.ring({ x: env.px, y: env.py, color: some(['#ffe14d', '#ff9ad5', '#7fe3ff']), r0: 14, r1: 95, width: 5 });
      FX.burst(env.px, env.py, 10, { shape: 'star', color: some(['#ffe14d', '#7fe3ff', '#ff9ad5']) });
      return true;
    },
    at: [1, 2, 3, 4, 5, 6, 7].map(i => [i / 7 - 0.001, env => {
      Sound.ping(i);
      FX.ring({ x: env.px, y: env.py, color: some(['#ffe14d', '#ff9ad5', '#7fe3ff']), r0: 12, r1: 80 });
      FX.burst(env.px, env.py, 9, { shape: 'star', color: some(['#ffe14d', '#ff9ad5', '#7fe3ff']) });
      Haptics.vibrate(12);
    }])
  },
  {
    id: 'ghost', name: 'ヒュ〜ドロ おばけ', icon: '👻', star: 2,
    voiceKey: 'k_ghost', voiceFx: 'ghost',
    dur: 2800, arcs: ARCS.NONE,
    begin(env) { env.vignette(true); },
    move(t, s, env) {
      const gone = span(t, 0.3, 0.42) * (1 - span(t, 0.58, 0.72));
      s.a = (0.55 + 0.45 * span(t, 0.8, 1)) * (1 - gone);
      s.x = Math.sin(t * Math.PI * 3) * env.W * 0.26 * (1 - t);
      s.y = -env.D * 0.45 * Math.sin(t * Math.PI) - Math.sin(t * 26) * 8 * (1 - t);
      s.shadow = 0.3;
    },
    at: [[0, () => Sound.spook()]],
    end(env) { env.vignette(false); }
  },
  {
    id: 'bunshin', name: 'ぶんしんの じゅつ', icon: '🥷', star: 2,
    interactive: true, cue: '👆 ぶんしんを タップで けせ！',
    voiceKey: 'k_bunshin', voiceFx: 'clean',
    dur: 2700,
    begin(env) {
      Sound.poof();
      env.clones = [0, 1, 2, 3].map(() => {
        const c = env.wrapEl.cloneNode(true);
        c.removeAttribute('id');
        c.classList.add('clone');
        c.firstElementChild.removeAttribute('id');
        env.areaEl.appendChild(c);
        return c;
      });
    },
    move(t, s, env) {
      s.k = 1 - 0.35 * Math.sin(Math.min(1, t * 1.15) * Math.PI);
      const R = Math.min(env.D * 0.95, env.W / 2 - env.D * 0.35) * Math.sin(Math.min(1, t / 0.84) * Math.PI);
      env.clones.forEach((c, i) => {
        if (c.classList.contains('popped')) return;
        const a = t * 11 + i * Math.PI / 2;
        const ox = Math.cos(a) * R;
        const oy = Math.sin(a) * R * 0.55 - env.D * 0.1;
        c.style.transform = `translate3d(${ox.toFixed(1)}px, ${oy.toFixed(1)}px, 0) scale(.5)`;
        c.firstElementChild.style.transform =
          `rotateX(${env.curX + i * 70}deg) rotateY(${env.curY * (i % 2 ? -1 : 1)}deg)`;
      });
    },
    onTap(env) {
      const alive = (env.clones || []).find(c => !c.classList.contains('popped'));
      if (!alive) return false;
      alive.classList.add('popped');
      const r = alive.getBoundingClientRect();
      Sound.poof();
      Haptics.tap();
      FX.burst(r.left + r.width / 2, r.top + r.height / 2, 12, { color: '#fff', shape: 'circle' });
      if ((env.clones || []).every(c => c.classList.contains('popped'))) env.hideCue();
      return true;
    },
    at: [[0.84, env => {
      env.hideCue();
      env.clones.forEach(c => c.remove());
      Sound.poof();
      FX.burst(env.px, env.py, 18, { color: '#fff', shape: 'circle' });
    }]],
    end(env) { env.clones.forEach(c => c.remove()); }
  },
  {
    id: 'egg', name: 'たまごから うまれた', icon: '🥚', star: 2,
    interactive: true, cue: '👆 タップで たまごを われ！',
    voiceKey: 'k_egg', voiceFx: 'clean',
    dur: 3100, arcs: ARCS.NONE, prop: EGG_SVG,
    move(t, s, env) {
      const y = -env.D * (0.55 * hump(span(t, 0, 0.3)) + 0.2 * hump(span(t, 0.3, 0.48)));
      const shake = t > 0.52 && t < 0.8
        ? Math.sin(t * 190) * 7
        : Math.sin(t * 16) * 14 * (1 - span(t, 0.3, 0.5));
      env.propEl.style.transform = `translateY(${y}px) rotate(${shake}deg) scale(1.12)`;
      s.x = s.y = 0;
      s.k = t < 0.8 ? 0.001 : Math.max(0.001, spring(span(t, 0.8, 1)));
    },
    onTap(env) {
      if (env.progress >= 0.8) return false;
      Sound.crack();
      Haptics.tap();
      FX.burst(env.px, env.py, 7, { shape: 'spark', color: '#ffe14d' });
      const next = env.progress < 0.55 ? 0.57 : env.progress < 0.67 ? 0.69 : 0.805;
      env.jumpTo(next);
      return true;
    },
    at: [
      [0.30, () => Sound.land(0.9)],
      [0.48, () => Sound.land(0.5)],
      [0.56, env => { Sound.crack(); env.propEl.classList.add('c1'); }],
      [0.68, env => { Sound.crack(); env.propEl.classList.add('c2'); }],
      [0.80, env => {
        env.hideCue();
        Sound.crack(); Sound.pop();
        env.propEl.classList.add('open');
        FX.ring({ x: env.px, y: env.py, color: '#ffe14d', r0: 15, r1: 110 });
        FX.burst(env.px, env.py, 20, { shape: 'spark', color: '#ffe14d' });
      }]
    ]
  },
  {
    id: 'roulette', name: 'ドキドキ ルーレット', icon: '🎰', star: 2,
    interactive: true, cue: '👆 タップで ストップ！',
    voiceKey: 'k_roulette', voiceFx: 'clean',
    dur: 3200, arcs: ARCS.NONE, spin: [6, 0, 0],
    turn: t => 1 - Math.pow(1 - t, 3.6),
    begin(env) { env.q = Math.floor(env.curX / 90); env.braked = false; },
    move(t, s, env) {
      const q = Math.floor((env.curX + 45) / 90);
      if (q !== env.q) { env.q = q; Sound.tick(); }
      s.x = s.y = 0;
    },
    onTap(env) {
      if (env.braked || env.progress > 0.85) return false;
      env.braked = true;
      env.hideCue();
      env.setTimeScale(2.35);
      Sound.brakeStop();
      Haptics.tap();
      FX.ring({ x: env.px, y: env.py, color: '#ffe14d', r0: 16, r1: 95, width: 5 });
      return true;
    },
    end(env) { env.hideCue(); Sound.ding(); }
  },
  {
    id: 'gold', name: 'おうごん', icon: '👑', star: 3,
    voiceKey: 'k_gold', voiceFx: 'stadium',
    dur: 2300, party: true,
    land(i, p, env) {
      Sound.land(p); Sound.coin(); Sound.coin(0.09);
      FX.ring({ x: env.px, y: env.py + env.D * 0.35, color: '#ffd23c', r0: 18, r1: 115 });
      FX.burst(env.px, env.py, 15, () => ({
        color: some(['#ffd23c', '#fff0a0', '#ffb400']), size: 6 + rnd(5), g: 0.3, maxLife: 70
      }));
    }
  },
  {
    id: 'rocket', name: 'ロケット', icon: '🚀', star: 3,
    voiceKey: 'k_rocket', voiceFx: 'space',
    dur: 3500, arcs: ARCS.NONE, fly: true,
    turn: t => smooth(span(t, 0.5, 0.9)),
    move(t, s, env) {
      const H = window.innerHeight * 1.1;
      s.x = 0; s.y = 0;
      if (t < 0.5) s.x = Math.sin(t * 400) * 5 * t;
      else if (t < 0.66) { const u = (t - 0.5) / 0.16; s.y = -H * u * u; }
      else if (t < 0.76) s.y = -H;
      else if (t < 0.86) { const u = (t - 0.76) / 0.1; s.y = -H * (1 - u); }
      else s.y = -env.D * 0.35 * hump(span(t, 0.86, 0.97));
    },
    tick(env, t) {
      if (t > 0.66) return;
      for (let i = 0; i < 4; i++) {
        FX.puff(env.px + (Math.random() - 0.5) * env.D * 0.6, env.py + env.D * 0.55, {
          vx: (Math.random() - 0.5) * 5, vy: 2 + Math.random() * 4, g: 0,
          size: 8 + rnd(12), color: some(t < 0.45 ? ['#fff', '#d8d8e8'] : ['#ff7a1f', '#ffd23c', '#fff']), maxLife: 34
        });
      }
    },
    at: [
      [0.48, () => { Sound.whoosh(0.9); Haptics.vibrate(300); }],
      [0.86, env => {
        Sound.quake(1.1); quakeScreen(true); env.hitstop(42);
        FX.ring({ x: env.px, y: env.py + env.D * 0.4, color: '#ffe14d', r0: 20, r1: 160, width: 7 });
        FX.burst(env.px, env.py, 22, { color: '#e8dccb', size: 9 });
      }],
      [0.97, () => Sound.land(0.5)]
    ]
  },
  {
    id: 'ufo', name: 'ユーフォー', icon: '🛸', star: 3,
    voiceKey: 'k_ufo', voiceFx: 'space',
    dur: 3500, arcs: ARCS.NONE, prop: UFO_SVG, fly: true,
    turn: t => span(t, 0.1, 0.82),
    move(t, s, env) {
      const top = -env.D * 0.42;
      const inn = smooth(span(t, 0, 0.14));
      const out = Math.pow(span(t, 0.8, 0.98), 2);
      const x = env.W * 0.7 * (1 - inn) - env.W * out + (t > 0.36 && t < 0.62 ? Math.sin(t * 60) * env.D * 0.25 : 0);
      env.propEl.style.transform =
        `translate(${x}px, ${top - env.D * 0.6 * out}px) rotate(${Math.sin(t * 22) * 6}deg) scale(1.05)`;
      env.propEl.classList.toggle('beam-on', (t > 0.14 && t < 0.36) || (t > 0.62 && t < 0.76));
      const lift = t < 0.62 ? smooth(span(t, 0.16, 0.36)) : 1 - Math.pow(span(t, 0.62, 0.76), 2);
      s.x = lift > 0.98 ? x : 0;
      s.y = -env.D * 0.86 * lift - env.D * 0.14 * hump(span(t, 0.76, 0.9));
      s.k = Math.max(0.001, 1 - lift);
    },
    at: [0.02, 0.1, 0.18, 0.26, 0.34, 0.42, 0.5, 0.58, 0.66, 0.84]
      .map((t, i) => [t, () => Sound.blip(i)])
      .concat([[0.76, env => { Sound.land(1.1); FX.ring({ x: env.px, y: env.py + env.D * 0.3, color: '#fff6a0', r0: 14, r1: 95 }); }]])
  },
  {
    id: 'hole', name: 'ブラックホール', icon: '🌀', star: 3,
    voiceKey: 'k_hole', voiceFx: 'hole',
    dur: 3200, arcs: ARCS.NONE, back: '<i class="vortex"></i>', turn: t => t,
    begin(env) { env.vignette(true); },
    move(t, s, env) {
      const open = smooth(span(t, 0, 0.16)) * (1 - span(t, 0.72, 0.88));
      env.propBackEl.style.transform =
        `scale(${(open * (1.95 + 0.12 * Math.sin(t * 60))).toFixed(3)}) rotate(${-t * 1500}deg)`;
      s.x = 0;
      const u = span(t, 0.62, 0.84);
      s.k = Math.max(0.001, t < 0.62 ? 1 - Math.pow(span(t, 0.12, 0.46), 1.6) : smooth(span(t, 0.62, 0.74)));
      s.y = -env.D * 0.5 * hump(u) - env.D * 0.12 * hump(span(t, 0.84, 0.95));
      s.shadow = t < 0.6 ? 0 : 1;
    },
    at: [
      [0.10, () => Sound.suck(1.2)],
      [0.62, env => {
        Sound.boing(1);
        FX.ring({ x: env.px, y: env.py, color: '#b28cff', r0: 12, r1: 130, width: 6 });
        FX.burst(env.px, env.py, 24, { shape: 'spark', color: some(['#c9a4ff', '#7fe3ff']) });
      }],
      [0.84, () => Sound.land(1)],
      [0.95, () => Sound.land(0.4)]
    ],
    end(env) { env.vignette(false); }
  },
  {
    id: 'rainbow', name: 'にじいろ', icon: '🌈', star: 3,
    voiceKey: 'k_rainbow', voiceFx: 'stadium',
    dur: 2000, party: true,
    begin(env) { Sound.rainbowRoll(2); env.auraEl.classList.add('on'); }
  },
  {
    id: 'shogatsu', name: 'おしょうがつ', icon: '🎍', star: 3,
    voiceKey: 'k_shogatsu', voiceFx: 'stadium',
    dur: 2600, arcs: ARCS.MOCHI, party: true, only: 'ny', note: '1がつ 1〜7にち だけ',
    land(i, p, env) {
      Sound.taiko(p); Sound.koto(i * 2); Sound.koto(i * 2 + 1);
      FX.puff(env.px, env.py, {
        txt: some(['🎍', '🌅', '🧧', '🎴']), shape: 'text',
        vx: (i % 2 ? 1 : -1) * 3, vy: -6, g: 0.12, size: 15, vr: 0, rot: 0, maxLife: 90
      });
    }
  },
  {
    id: 'fake', name: 'みせかけ', icon: '🎭', star: 2,
    voiceKey: null, voiceFx: 'clean'
  },

  /* ===================== NEW ギミック 6種 ===================== */
  {
    id: 'thunder', name: 'ビリビリ かみなり', icon: '⚡', star: 2, isNew: true,
    interactive: true, cue: '👆 タップで かみなり おとせ！',
    voiceKey: 'go2', voiceFx: 'thunder',
    dur: 2450,
    begin(env) { env.auraEl.classList.add('thunder-glow'); },
    land(i, p, env) {
      Sound.thunderZap();
      env.flash('bolt', true);
      if (i === 0) { quakeScreen(); env.hitstop(32); }
      FX.lightning(env.px + (Math.random() - 0.5) * 90, 0, env.px, env.py, '#9ef4ff');
      FX.ring({ x: env.px, y: env.py, color: '#9ef4ff', r0: 14, r1: 125, width: 6 });
      FX.burst(env.px, env.py, 14, { color: some(['#ffe84d', '#9ef4ff', '#ffffff']), shape: 'spark' });
    },
    onTap(env) {
      Sound.thunderZap();
      Haptics.tap();
      env.flash('bolt', true);
      FX.lightning(Math.random() * window.innerWidth, 0, env.px, env.py, '#ffe84d');
      FX.burst(env.px, env.py, 10, { color: '#ffe84d', shape: 'spark' });
      return true;
    },
    tick(env) {
      if (Math.random() < 0.32) {
        FX.puff(env.px + (Math.random() - 0.5) * env.D, env.py + (Math.random() - 0.5) * env.D, {
          vx: (Math.random() - 0.5) * 5, vy: (Math.random() - 0.5) * 5,
          g: 0, size: 5 + rnd(4), color: some(['#9ef4ff', '#ffe84d']), shape: 'spark', maxLife: 18
        });
      }
    },
    end(env) { env.auraEl.classList.remove('thunder-glow'); env.hideCue(); }
  },
  {
    id: 'magnet', name: 'びたっと じしゃく', icon: '🧲', star: 2, isNew: true,
    voiceKey: 'go6', voiceFx: 'clean',
    dur: 2500, arcs: ARCS.NONE, back: '<div class="mag-ring"></div>',
    turn: t => smooth(span(t, 0, 0.72)),
    move(t, s, env) {
      const hover = smooth(span(t, 0, 0.25)) * (1 - span(t, 0.68, 0.78));
      const snap = span(t, 0.68, 0.78);
      s.x = t < 0.68 ? Math.sin(t * 28) * 10 * hover : 0;
      s.y = -env.D * 0.62 * hover + (t >= 0.78 ? -env.D * 0.08 * hump(span(t, 0.78, 0.90)) : 0);
      if (t >= 0.68 && t < 0.78) s.y = -env.D * 0.62 * (1 - snap * snap * snap);
      env.propBackEl.style.transform = `scale(${(hover * 1.15).toFixed(3)})`;
      env.propBackEl.style.opacity = hover.toFixed(2);
    },
    tick(env, t) {
      if (t > 0.1 && t < 0.68) {
        FX.absorb(env.px, env.py, some(['#ff5a6e', '#5fa8ff', '#ffffff']));
      }
    },
    at: [
      [0.12, () => Sound.magnetHum()],
      [0.78, env => {
        Sound.magnetSnap();
        quakeScreen();
        env.hitstop(35);
        FX.ring({ x: env.px, y: env.py + env.D * 0.35, color: '#7fe3ff', r0: 15, r1: 120, width: 6 });
        FX.burst(env.px, env.py, 16, { color: some(['#ff5a6e', '#5fa8ff', '#fff']), shape: 'spark' });
      }]
    ]
  },
  {
    id: 'warp', name: 'じくう ワープ', icon: '🌌', star: 3, isNew: true,
    voiceKey: 'go3', voiceFx: 'space',
    dur: 3000, arcs: ARCS.NONE, back: WARP_BACK, fly: true,
    turn: t => span(t, 0.05, 0.88),
    begin(env) { env.vignette(true); },
    move(t, s, env) {
      const pa = env.propBackEl.querySelector('.portal-a');
      const pb = env.propBackEl.querySelector('.portal-b');
      pa?.classList.toggle('open', t > 0.06 && t < 0.45);
      pb?.classList.toggle('open', t > 0.44 && t < 0.84);

      if (t < 0.32) {
        const u = smooth(t / 0.32);
        s.x = env.W * 0.34 * u;
        s.y = -env.D * 0.18 * hump(u);
        s.k = 1 - 0.88 * span(t, 0.20, 0.32);
      } else if (t < 0.50) {
        s.x = -env.W * 0.34;
        s.y = -env.D * 1.1;
        s.k = 0.001;
        s.shadow = 0;
      } else if (t < 0.78) {
        const u = smooth((t - 0.50) / 0.28);
        s.x = -env.W * 0.34 * (1 - u);
        s.y = -env.D * 1.1 * (1 - u * u);
        s.k = Math.max(0.001, span(t, 0.50, 0.62));
      } else {
        s.x = 0;
        s.y = -env.D * 0.26 * hump(span(t, 0.78, 0.94));
      }
    },
    at: [
      [0.24, env => {
        Sound.warpJump(false);
        FX.ring({ x: env.px, y: env.py, color: '#3bf2ff', r0: 10, r1: 95 });
        FX.burst(env.px, env.py, 14, { color: '#3bf2ff', shape: 'spark' });
      }],
      [0.52, env => {
        Sound.warpJump(true);
        FX.ring({ x: env.px, y: env.py, color: '#ff5ce1', r0: 10, r1: 110 });
        FX.burst(env.px, env.py, 16, { color: '#ff5ce1', shape: 'spark' });
      }],
      [0.78, env => { Sound.land(1.1); FX.ring({ x: env.px, y: env.py + env.D * 0.35, color: '#3bf2ff', r0: 14, r1: 95 }); }],
      [0.94, () => Sound.land(0.45)]
    ],
    end(env) { env.vignette(false); }
  },
  {
    id: 'snow', name: 'ふぶき ゆきだるま', icon: '❄️', star: 2, isNew: true,
    voiceKey: 'go4', voiceFx: 'ice',
    dur: 2450, keep: true,
    tick(env) {
      for (let i = 0; i < 3; i++) {
        FX.add(FX.make({
          x: Math.random() * window.innerWidth,
          y: -14,
          vx: -2.2 - Math.random() * 2.5,
          vy: 2.2 + Math.random() * 2.6,
          g: 0.02, drag: 0.998,
          size: 5 + Math.random() * 6,
          color: some(['#ffffff', '#d4f3ff', '#a8e3ff']),
          shape: 'snowflake',
          wob: 0.8, maxLife: 115
        }));
      }
    },
    land(i, p, env) {
      Sound.land(p * 0.8);
      Sound.snowChime(i);
      FX.ring({ x: env.px, y: env.py + env.D * 0.38, color: '#bfeaff', r0: 12, r1: 88 });
      FX.burst(env.px, env.py, 10, { color: '#ffffff', shape: 'snowflake', size: 6 });
    },
    end(env) {
      env.propEl.innerHTML = SNOWCAP_SVG;
      env.propEl.style.transform = '';
      replay(env.propEl, 'pop');
    }
  },
  {
    id: 'disco', name: 'ミラーボール ディスコ', icon: '🪩', star: 3, isNew: true,
    voiceKey: 'k_music', voiceFx: 'stadium',
    dur: 2900, arcs: ARCS.DISCO, squash: 0.34, party: true,
    begin(env) { env.disco(true); env.auraEl.classList.add('on'); },
    land(i, p, env) {
      Sound.discoBeat(i, DISCO_NOTES[i % DISCO_NOTES.length]);
      FX.ring({
        x: env.px, y: env.py,
        color: some(['#ff5fd8', '#5fe8ff', '#ffe84d', '#8bf6a8']),
        r0: 14, r1: 110, width: 4
      });
      FX.burst(env.px, env.py, 10, {
        color: some(['#ff5fd8', '#5fe8ff', '#ffe84d', '#ffffff']),
        shape: 'spark'
      });
    },
    end(env) { setTimeout(() => env.disco(false), 1800); }
  },
  {
    id: 'slowmo', name: 'ドラマチック スロー', icon: '⏱️', star: 3, isNew: true,
    voiceKey: 'go5', voiceFx: 'slowmo',
    dur: 2450, party: true,
    begin(env) { env._beatCount = 0; },
    move(t, s, env) {
      if (t > 0.56 && t < 0.87) {
        env.setTimeScale(0.28);
        env.vignette(true, true);
        s.k = 1 + 0.14 * Math.sin(span(t, 0.56, 0.87) * Math.PI);
      } else {
        env.setTimeScale(t >= 0.87 ? 1.45 : 1.0);
        if (t >= 0.87) env.vignette(false);
      }
    },
    tick(env, t) {
      if (t > 0.56 && t < 0.87) {
        FX.puff(env.px + (Math.random() - 0.5) * env.D * 1.4, env.py + (Math.random() - 0.5) * env.D, {
          vx: (Math.random() - 0.5) * 0.6, vy: -0.6, g: 0, size: 4 + rnd(4),
          color: '#ffe14d', shape: 'spark', maxLife: 45
        });
      }
    },
    at: [
      [0.58, () => Sound.heartbeat()],
      [0.73, () => Sound.heartbeat()],
      [0.88, env => {
        Sound.quake(0.95);
        env.flash('gold', true);
        quakeScreen(true);
        env.hitstop(45);
        FX.ring({ x: env.px, y: env.py, color: '#ffe14d', r0: 20, r1: 170, width: 8 });
      }]
    ],
    end(env) { env.vignette(false); env.setTimeScale(1); }
  }
];

export const ALL_SKIN_IDS = GIMMICKS.map(k => k.id);

export function gimmickById(id) {
  return GIMMICKS.find(k => k.id === id) || null;
}
