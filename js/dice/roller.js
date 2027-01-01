/* =========================================================
   ロール制御＆演出コレオグラフィーエンジン
   - 1〜6は完全等確率（チャージ・フリック・ギミック・途中タップで確率は絶対変わらない）
   - デルタタイム駆動 + スローモーション + ヒットストップ + 途中タップギミック対応
   - VOICEVOX（ずんだもん・四国めたん）掛け合い＆交互カウント制御
   ========================================================= */
import { ARCS, GO_KEYS, SHOW_RATE, TALK_KEYS, THEMES, TIMING, getSeason } from '../config.js';
import { store } from '../storage.js';
import { clamp, easeOut, hump, jumpHeight, nearAngle, quakeScreen, reach, replay, rnd, smooth, some } from '../utils/math.js';
import { Haptics } from '../utils/haptics.js';
import { AudioEngine } from '../audio/engine.js';
import { Sound } from '../audio/sfx.js';
import { VoiceSystem } from '../audio/voice.js';
import { FX } from '../fx/particles.js';
import { BASE_ROT } from './cube.js';
import { ALL_SKIN_IDS, GIMMICKS, gimmickById } from './gimmicks.js';

export class DiceRoller {
  constructor({ dom, cube, pawns, onStateChange }) {
    this.dom = dom;
    this.cube = cube;
    this.pawns = pawns;
    this.onStateChange = onStateChange;

    this.rolling = false;
    this.rollCount = 0;
    this.lastValue = 0;
    this.streak = 0;
    this.guess = 0;
    this.stars = 0;

    this.zukan = store.getJson('zukan', {});
    this.nextKindId = '';
    this.lastKindId = '';
    this.showRate = SHOW_RATE[store.get('show')] ? store.get('show') : 'mid';

    this.flickerTimer = null;
    this.timers = [];
    this.showUntil = 0;
    this.lastPick = {};

    this.activeEnv = null;
    this.activeGimmick = null;
  }

  get discoveredCount() {
    return GIMMICKS.filter(k => this.zukan[k.id]).length;
  }

  setShowRate(rate) {
    if (!SHOW_RATE[rate]) return;
    this.showRate = rate;
    store.set('show', rate);
  }

  pinNextKind(id) {
    this.nextKindId = id;
  }

  setGuess(n) {
    this.guess = n;
    this.dom.guessBtns.forEach(b => {
      const on = +b.dataset.n === n;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }

  later(fn, sec) {
    this.timers.push(setTimeout(fn, sec * 1000));
  }

  hush() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.showUntil = 0;
    VoiceSystem.stopAll();
    this.pawns.setMood('z', 'normal');
    this.pawns.setMood('m', 'normal');
  }

  pickLine(name, keys) {
    let k = keys[rnd(keys.length)];
    if (k === this.lastPick[name]) k = keys[(keys.indexOf(k) + 1) % keys.length];
    this.lastPick[name] = k;
    return k;
  }

  /** セリフを再生し吹き出し＆表情を同期 */
  say(key, { at = 0, who = VoiceSystem.lead, fx = 'clean', mood = null } = {}) {
    const info = VoiceSystem.lineInfo(key, who);
    if (!info) return 0;

    const dur = VoiceSystem.play(key, { at, who, fx }) || info[1];
    const apply = () => {
      this.pawns.showSpeech(info[2], who, VoiceSystem.fxLabel(fx));
      if (mood) this.pawns.setMood(who, mood);
    };
    if (at > 0) this.later(apply, at);
    else apply();
    return dur;
  }

  /** 結果発表を邪魔しない一言（予想・つつき等） */
  chat(key, { who = VoiceSystem.lead, mood = null } = {}) {
    if (this.rolling || performance.now() < this.showUntil) return false;
    this.hush();
    this.say(key, { who, mood });
    return true;
  }

  flash(variant = '', fast = false) {
    const el = this.dom.flash;
    el.className = 'flash' + (variant ? ' ' + variant : '');
    void el.offsetWidth;
    el.classList.add(fast ? 'fast' : 'on');
  }

  setVignette(on, pulse = false) {
    this.dom.vignette.classList.toggle('on', on && !pulse);
    this.dom.vignette.classList.toggle('pulse', on && pulse);
  }

  setDisco(on) {
    this.dom.discoBeams.classList.toggle('on', on);
  }

  showCue(text) {
    this.dom.tapCue.textContent = text;
    this.dom.tapCue.classList.remove('hidden');
  }

  hideCue() {
    this.dom.tapCue.classList.add('hidden');
  }

  /** 転がっている最中に画面をタップしたときのインタラクティブギミック応答 */
  handleMidRollTap() {
    if (!this.rolling || !this.activeEnv) return false;
    if (this.activeGimmick?.onTap) {
      const handled = this.activeGimmick.onTap(this.activeEnv);
      if (handled) return true;
    }
    // 通常ロール中もタップで星が弾けて気持ちいい！
    Sound.sparkTap();
    Haptics.tap();
    FX.burst(this.activeEnv.px, this.activeEnv.py, 7, {
      color: some(['#ffe14d', '#ffffff', '#7fe3ff']),
      shape: 'spark',
      size: 5
    });
    return true;
  }

  /** テーマ色を適用 */
  applyTheme(n) {
    const th = THEMES[n];
    const root = document.documentElement.style;
    root.setProperty('--accent', th.accent);
    root.setProperty('--bg-a', th.bgA);
    root.setProperty('--bg-b', th.bgB);
    root.setProperty('--pip', th.pip);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', th.bgB);
  }

  _chooseKind(value, tenth) {
    const season = getSeason();
    const canUse = k => (k.id !== 'fake' || value > 1) && (!k.only || k.only === season);
    if (this.nextKindId) {
      const k = gimmickById(this.nextKindId);
      if (k && k.id === 'fake' && value === 1) return null;
      this.nextKindId = '';
      return k;
    }

    let list = GIMMICKS.filter(canUse);
    if (tenth) {
      const fresh = list.filter(k => !this.zukan[k.id]);
      if (fresh.length) list = fresh;
    } else if (Math.random() >= SHOW_RATE[this.showRate]) {
      return null;
    }

    list = list.filter(k => k.id !== this.lastKindId || list.length === 1);
    const weight = k => [0, 6, 3.6, 1.8][k.star] * (this.zukan[k.id] ? 1 : 1.7) * (k.only ? 3 : 1);
    let r = Math.random() * list.reduce((sum, k) => sum + weight(k), 0);
    for (const k of list) {
      if ((r -= weight(k)) < 0) return k;
    }
    return list[0];
  }

  /** サイコロを振る（メインエントリ） */
  roll({ power = TIMING.TAP_POWER, opening = null, flickX = 0, flickY = 0, perfect = false, onPassTurn = null, onAfterRoll = null } = {}) {
    if (this.rolling) return;
    onPassTurn?.();

    this.rolling = true;
    this.hush();
    this.pawns.awake();
    VoiceSystem.nextLead();
    AudioEngine.unlock();
    AudioEngine.newFxBus();

    const p = clamp(power, 0, 1);

    // 1〜6は常に完全等確率
    const value = 1 + Math.floor(Math.random() * 6);
    const year = String(new Date().getFullYear());
    const firstNy = getSeason() === 'ny' && store.get('ny') !== year;
    const tenth = (this.rollCount + 1) % 10 === 0;
    const kind = firstNy ? gimmickById('shogatsu') : this._chooseKind(value, tenth);
    this.lastKindId = kind ? kind.id : '';

    this.dom.rollBtn.disabled = true;
    this.dom.resultEl.classList.add('rolling');
    this.dom.numEl.classList.remove('rainbow-text');
    this.dom.toastEl.classList.remove('show');
    this.dom.streakPill.classList.add('hidden');
    this.hideCue();
    this.pawns.goTile(0);

    // ジャストリリース時の爽快演出（出目には影響なし）
    if (perfect) {
      Sound.perfectRelease();
      this.flash('gold', true);
      const c = this.cube.getCenter();
      FX.ring({ x: c.x, y: c.y, color: '#7ef6ff', r0: 20, r1: 150, width: 7 });
      FX.burst(c.x, c.y, 20, { color: some(['#ffe85e', '#7ef6ff', '#ffffff']), shape: 'spark' });
      this.dom.streakPill.textContent = '⚡ ジャストリリース！';
      this.dom.streakPill.className = 'streak-pill perfect';
    }

    let waitMs = 0;
    const fxMode = kind?.voiceFx || 'clean';
    if (firstNy) {
      store.set('ny', year);
      this.say('ny_roll', { fx: 'stadium', mood: 'happy' });
      if (VoiceSystem.ready()) waitMs = 2300;
    } else if (opening) {
      this.say(opening, { mood: opening === 'slip' ? 'shock' : 'normal' });
    } else if (kind && kind.voiceKey) {
      const mood = ['ghost', 'hole', 'giant'].includes(kind.id) ? 'shock'
        : ['gold', 'rainbow', 'disco', 'music'].includes(kind.id) ? 'sparkle' : 'happy';
      this.say(kind.voiceKey, { fx: fxMode, mood });
    } else {
      this.say(this.pickLine('go', GO_KEYS));
    }

    const startThrow = () => {
      this.dom.cubeWrap.classList.remove('charging');
      this.cube.setSkins(ALL_SKIN_IDS, kind?.id || '');
      this.dom.auraEl.className = 'aura';
      this.dom.propEl.className = 'prop';
      this.dom.propEl.innerHTML = '';
      this.dom.propEl.style.transform = '';
      this.dom.propBackEl.innerHTML = '';
      this.dom.propBackEl.style.transform = '';
      this.dom.propBackEl.style.opacity = '';
      this.setDisco(false);
      this.setVignette(false);

      this.dom.numEl.textContent = '?';
      clearInterval(this.flickerTimer);
      this.flickerTimer = setInterval(() => { this.dom.numEl.textContent = 1 + rnd(6); }, 72);

      const onDone = extraVoice => this._finish(value, kind, firstNy, tenth, extraVoice, onAfterRoll);
      if (kind && kind.id === 'fake') {
        const lows = [];
        for (let n = 1; n < value; n++) if (n !== 7 - value) lows.push(n);
        const fakeFace = lows[rnd(lows.length)];
        this._throwDice(fakeFace, p, null, flickX, flickY, () => this._tipFake(fakeFace, value, onDone));
      } else {
        this._throwDice(value, p, kind, flickX, flickY, onDone);
      }
    };

    if (waitMs) {
      this.dom.cubeWrap.classList.add('charging');
      setTimeout(startThrow, waitMs);
    } else {
      startThrow();
    }
  }

  _throwDice(face, p, kind, flickX, flickY, done) {
    const K = kind || {};
    const arcs = K.arcs || ARCS.NORMAL;
    const DUR = Math.max(K.dur || 0, 1220 + 920 * p);

    const startX = this.cube.x, startY = this.cube.y, startZ = this.cube.z;
    const [bx, by] = BASE_ROT[face];
    const extra = Math.round(p * 2);
    const spin = K.spin || [2 + extra + rnd(2), 3 + extra + rnd(2), 1 + rnd(2)];
    const targetX = reach(startX, bx, spin[0]);
    const targetY = reach(startY, by, spin[1]);
    const targetZ = reach(startZ, 0, spin[2]);

    const throwH = Math.min(window.innerHeight * (0.14 + 0.11 * p), 96 + 78 * p) + Math.min(45, Math.abs(flickY) * 0.12);
    const defaultDir = Math.random() < 0.5 ? -1 : 1;
    const sideX = Math.abs(flickX) > 25
      ? clamp(flickX * 0.55, -window.innerWidth * 0.32, window.innerWidth * 0.32)
      : defaultDir * Math.min(window.innerWidth * (0.1 + 0.1 * p), 50 + 45 * p);

    const D = this.dom.cubeEl.offsetWidth;
    const box = this.dom.diceArea.getBoundingClientRect();
    const W = this.dom.stage.clientWidth;
    const cx = box.left + box.width / 2;
    const cy = this.dom.shadowEl.offsetTop + box.top - D * 0.42;

    let progress = 0;
    let timeScale = 1;
    let hitstopMs = 0;

    const env = {
      D, W, px: cx, py: cy,
      left: -(cx - D * 0.36),
      right: window.innerWidth - cx - D * 0.36,
      up: -(cy - D * 0.36),
      curX: startX, curY: startY,
      get progress() { return progress; },
      jumpTo(t) { progress = Math.max(progress, clamp(t, 0, 0.999)); },
      setTimeScale(v) { timeScale = clamp(v, 0.22, 3.0); },
      hitstop(ms) { hitstopMs = Math.max(hitstopMs, ms); },
      propEl: this.dom.propEl,
      propBackEl: this.dom.propBackEl,
      wrapEl: this.dom.cubeWrap,
      areaEl: this.dom.diceArea,
      auraEl: this.dom.auraEl,
      flash: (v, fast) => this.flash(v, fast),
      vignette: (on, pulse) => this.setVignette(on, pulse),
      disco: on => this.setDisco(on),
      hideCue: () => this.hideCue()
    };

    this.activeEnv = env;
    this.activeGimmick = K;

    if (K.prop) this.dom.propEl.innerHTML = K.prop;
    if (K.back) this.dom.propBackEl.innerHTML = K.back;
    if (K.interactive && K.cue) this.showCue(K.cue);
    this.dom.stage.classList.toggle('fly', !!K.fly);

    const events = (K.at || []).slice();
    if (arcs !== ARCS.NONE) Sound.rattle(DUR / 1000);
    if (K.begin) K.begin(env);
    Haptics.vibrate([12, 40, 12, 40, 12, 40, 18 + 20 * p]);

    let nextImpact = 0;
    let lastImpactAt = -999;
    let lastPower = 0;
    let tickAt = 0;
    let prevNow = performance.now();

    const frame = now => {
      const dtMs = Math.min(now - prevNow, 50);
      prevNow = now;

      if (hitstopMs > 0) {
        hitstopMs = Math.max(0, hitstopMs - dtMs);
        requestAnimationFrame(frame);
        return;
      }

      progress = clamp(progress + (dtMs / DUR) * timeScale, 0, 1);
      const raw = progress;
      const e = (K.turn || easeOut)(raw);

      const curX = startX + (targetX - startX) * e;
      const curY = startY + (targetY - startY) * e;
      const curZ = startZ + (targetZ - startZ) * e;
      env.curX = curX;
      env.curY = curY;
      this.cube.renderRotation(curX, curY, curZ);

      const s = {
        x: arcs === ARCS.NONE ? 0 : sideX * (1 - e),
        y: -jumpHeight(arcs, raw) * throwH,
        k: 1,
        a: 1,
        shadow: 1
      };
      if (K.move) K.move(raw, s, env);
      env.px = cx + s.x;
      env.py = cy + s.y;

      // バウンド着地判定
      if (nextImpact < arcs.length - 1 && raw >= arcs[nextImpact][1]) {
        const root = Math.sqrt(arcs[nextImpact][2]);
        const hit = root * (0.86 + 0.42 * p);
        if (K.land) {
          K.land(nextImpact, hit, env);
        } else {
          Sound.land(hit);
          if (nextImpact === 0) {
            FX.ring({ x: env.px, y: env.py + D * 0.42, color: 'rgba(255,255,255,.7)', r0: 12, r1: 72 + 45 * p, width: 4, maxLife: 20 });
            if (p > 0.85) { quakeScreen(); hitstopMs = 28; }
          }
        }
        if (nextImpact === 0 && K.id !== 'giant') Haptics.vibrate(Math.round(16 + 26 * p));
        lastImpactAt = now;
        lastPower = K.squash ? K.squash * root : 0.24;
        nextImpact++;
      }

      while (events.length && raw >= events[0][0]) events.shift()[1](env);
      if (K.tick && now - tickAt > 45 && raw < 0.95) {
        tickAt = now;
        K.tick(env, raw);
      }

      const u = Math.min(1, (now - lastImpactAt) / (K.squash ? 260 : 120));
      const amp = lastPower * (1 - u) * Math.cos(u * Math.PI * 2.2);
      const kHeight = clamp(-s.y / throwH);

      this.cube.setPose({
        x: s.x,
        y: s.y,
        scaleX: (1 + amp * 0.55) * s.k,
        scaleY: (1 - amp) * s.k,
        alpha: s.a,
        shadowX: s.x * 0.8,
        shadowScale: (1 - kHeight * 0.42) * s.k,
        shadowAlpha: (1 - kHeight * 0.55) * s.shadow
      });

      if (raw < 1) {
        requestAnimationFrame(frame);
        return;
      }

      this.cube.settle();
      this.hideCue();
      const extraVoice = K.end ? K.end(env) : '';
      if (!K.keep) this.dom.propEl.innerHTML = '';
      this.dom.propBackEl.innerHTML = '';
      this.dom.stage.classList.remove('fly');
      this.activeEnv = null;
      this.activeGimmick = null;
      done(typeof extraVoice === 'string' ? extraVoice : '');
    };

    requestAnimationFrame(frame);
  }

  /** 「…と、みせかけて〜！」ギミック */
  _tipFake(from, to, done) {
    clearInterval(this.flickerTimer);
    this.dom.numEl.textContent = from;
    this.pawns.showSpeech('…あれ？', VoiceSystem.lead);

    const sx = this.cube.x, sy = this.cube.y;
    const tx = nearAngle(sx, BASE_ROT[to][0]);
    const ty = nearAngle(sy, BASE_ROT[to][1]);
    const D = 520;

    setTimeout(() => {
      this.say('fake', { mood: 'happy' });
      this.dom.cubeWrap.classList.add('charging');
      this.dom.cubeWrap.style.setProperty('--cq', '2');
    }, 520);

    setTimeout(() => {
      this.dom.cubeWrap.classList.remove('charging');
      this.dom.cubeWrap.style.removeProperty('--cq');
      this.dom.numEl.textContent = '?';
      Sound.hop();
      const t0 = performance.now();
      const H = Math.min(82, window.innerHeight * 0.1);
      const frame = now => {
        const raw = clamp((now - t0) / D);
        const e = smooth(raw);
        this.cube.renderRotation(sx + (tx - sx) * e, sy + (ty - sy) * e, this.cube.z);
        this.cube.setPose({ y: -H * hump(raw) });
        if (raw < 1) {
          requestAnimationFrame(frame);
        } else {
          Sound.land(1);
          this.cube.settle();
          done('');
        }
      };
      requestAnimationFrame(frame);
    }, 1600);
  }

  _finish(value, kind, firstNy, tenth, extraVoice, onAfterRoll) {
    const theme = THEMES[value];
    const rainbow = kind?.id === 'rainbow';
    this.streak = value === this.lastValue ? this.streak + 1 : 1;
    this.lastValue = value;

    const hit = this.guess === value;
    const near = this.guess && Math.abs(this.guess - value) === 1;

    clearInterval(this.flickerTimer);
    this.dom.resultEl.classList.remove('rolling');
    this.applyTheme(value);
    this.dom.numEl.textContent = value;
    this.dom.numEl.classList.toggle('rainbow-text', rainbow);
    replay(this.dom.numEl, 'pop');

    // 連続フィーバーバッジ
    if (this.streak >= 2) {
      this.dom.streakPill.textContent = this.streak >= 3
        ? `✨ ${this.streak}れんぞく ミラクル！`
        : `🔥 ${this.streak}れんぞく！`;
      this.dom.streakPill.className = 'streak-pill';
    }

    const line = hit ? this.pickLine('hit', ['hit1', 'hit2'])
      : this.streak >= 3 ? 'triple'
        : this.streak === 2 ? (value === 1 ? 'twice1' : 'twice')
          : near ? 'near'
            : this.pickLine('r' + value, TALK_KEYS[value]);

    // ずかん登録＆名札トースト
    let isNew = false, allFound = false;
    if (kind) {
      isNew = !this.zukan[kind.id];
      this.zukan[kind.id] = (this.zukan[kind.id] || 0) + 1;
      store.setJson('zukan', this.zukan);
      allFound = isNew && this.discoveredCount === GIMMICKS.length;

      this.dom.toastEl.innerHTML = '';
      this.dom.toastEl.append(`${kind.icon} ${kind.name} `);
      const st = document.createElement('b');
      st.textContent = '★'.repeat(kind.star);
      this.dom.toastEl.append(st);
      this.dom.toastEl.classList.toggle('new', isNew);
      replay(this.dom.toastEl, 'show');
    }

    const origin = this.cube.getCenter();
    const party = () => FX.celebrate(6, THEMES[6], origin);

    this.later(() => {
      Sound.jingle(theme);
      FX.celebrate(value, theme, origin);
      if (value === 6) { this.flash('gold'); quakeScreen(); }
      if (hit || this.streak >= 3 || firstNy || kind?.party) party();
      Haptics.vibrate(theme.vibe);
    }, 0.08);

    // VOICEVOX セリフ → ずんだもん＆めたん交互カウント
    const talkReady = VoiceSystem.ready();
    let at = talkReady ? 0.18 : 0;
    const resultFx = value === 6 || rainbow ? 'stadium' : 'clean';
    const resultMood = (hit || value >= 5 || this.streak >= 3) ? 'sparkle'
      : value === 1 && this.streak >= 2 ? 'shock'
        : value >= 3 ? 'happy' : 'normal';

    if (extraVoice && talkReady) {
      at += this.say(extraVoice, { at, mood: 'happy' }) + 0.06;
    }

    const lineDur = this.say(line, { at, fx: resultFx, mood: resultMood });
    if (!VoiceSystem.lineInfo(line)) {
      this.pawns.showSpeech(theme.msg, VoiceSystem.lead);
    }

    const startCount = talkReady ? at + lineDur + 0.12 : TIMING.COUNT_START;
    const gap = talkReady ? TIMING.VOICE_GAP : TIMING.COUNT_GAP;

    for (let i = 1; i <= value; i++) {
      const t = startCount + (i - 1) * gap;
      const who = i % 2 ? VoiceSystem.lead : VoiceSystem.other();
      VoiceSystem.play('n' + i, { at: t, who });
      this.later(() => {
        this.pawns.goTile(i);
        this.pawns.hop(who);
        if (i === value && value >= 5) this.pawns.setMood(who, 'happy');
      }, t);
    }
    Sound.count(value, rainbow, startCount, gap, talkReady);

    let endSec = startCount + value * gap + 0.30;

    if (hit) {
      this.stars++;
      this.dom.starsEl.textContent = '⭐' + this.stars;
      replay(this.dom.starsEl, 'pop');
    }
    this.setGuess(0);

    this.rolling = false;
    this.dom.rollBtn.disabled = false;
    this.rollCount++;

    // 相方のひとこと掛け合い（VOICEVOX ふたりモードの醍醐味！）
    const pal = VoiceSystem.other();
    if (allFound) {
      this.later(party, endSec);
      endSec += this.say('comp', { at: endSec, who: pal, fx: 'stadium', mood: 'sparkle' }) + 0.2;
    } else if (tenth) {
      this.later(party, endSec);
      endSec += this.say('ten', { at: endSec, who: pal, fx: 'stadium', mood: 'sparkle' }) + 0.2;
    } else if (isNew) {
      endSec += this.say('new', { at: endSec, who: pal, mood: 'sparkle' }) + 0.2;
    } else if (VoiceSystem.cast === 'duo' && Math.random() < 0.65) {
      const moodKey = kind && Math.random() < 0.55 ? 'kind'
        : value <= 2 ? 'low' : value <= 4 ? 'mid' : 'high';
      const reactionKey = this.pickLine('re_' + moodKey, [`re_${moodKey}1`, `re_${moodKey}2`]);
      const palMood = moodKey === 'high' ? 'sparkle' : moodKey === 'kind' ? 'shock' : 'happy';
      endSec += this.say(reactionKey, { at: endSec, who: pal, mood: palMood }) + 0.2;
    }

    const extraTurnSec = onAfterRoll ? onAfterRoll(endSec) : 0;
    this.showUntil = performance.now() + (endSec + extraTurnSec) * 1000;
    this.onStateChange?.();
  }
}
