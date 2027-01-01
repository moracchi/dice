/* =========================================================
   すごろく サイコロ - メインエントリーポイント
   - モジュール結線・じゅんばん管理・iPhoneモーション連携・PWA登録
   ========================================================= */
import { TEAMS, getSeason } from './config.js';
import { store } from './storage.js';
import { clamp, replay } from './utils/math.js';
import { Haptics } from './utils/haptics.js';
import { MotionController } from './utils/motion.js';
import { AudioEngine } from './audio/engine.js';
import { Sound } from './audio/sfx.js';
import { VoiceSystem } from './audio/voice.js';
import { FX } from './fx/particles.js';
import { DiceCube } from './dice/cube.js';
import { DiceRoller } from './dice/roller.js';
import { PawnController } from './ui/pawns.js';
import { GestureControls } from './ui/controls.js';
import { ZukanModal } from './ui/zukan.js';
import { SettingsModal } from './ui/settings.js';

const $ = id => document.getElementById(id);

function collectDom() {
  return {
    fx: $('fx'),
    flash: $('flash'),
    vignette: $('vignette'),
    discoBeams: $('discoBeams'),
    hapticTrigger: $('hapticTrigger'),
    stage: $('stage'),
    diceArea: $('diceArea'),
    auraEl: $('aura'),
    cubeWrap: $('cubeWrap'),
    cubeEl: $('cube'),
    shadowEl: $('shadow'),
    propEl: $('prop'),
    propBackEl: $('propBack'),
    tapCue: $('tapCue'),
    resultEl: $('result'),
    numEl: $('resultNum'),
    speechBox: $('speechBox'),
    speakerTag: $('speakerTag'),
    voiceFxBadge: $('voiceFxBadge'),
    voiceWave: $('voiceWave'),
    msgEl: $('resultMsg'),
    toastEl: $('toast'),
    streakPill: $('streakPill'),
    turnBtn: $('turnBtn'),
    turnName: $('turnName'),
    trackEl: $('track'),
    tiles: [1, 2, 3, 4, 5, 6].map(n => $('tile' + n)),
    mainPawn: $('pawnBtn'),
    subPawn: $('pawnBtn2'),
    guessBar: $('guessBar'),
    guessBtns: Array.from(document.querySelectorAll('.guess-btn')),
    starsEl: $('stars'),
    rollBtn: $('rollBtn'),
    rollLabel: $('rollLabel'),
    chargeFill: $('chargeFill'),
    hintEl: $('hint'),
    motionBtn: $('motionBtn'),
    motionIcon: $('motionIcon'),
    zukanBtn: $('zukanBtn'),
    zukanBadge: $('zukanBadge'),
    zukanModal: $('zukanModal'),
    zukanClose: $('zukanClose'),
    zukanDone: $('zukanDone'),
    zukanCount: $('zukanCount'),
    zukanBarFill: $('zukanBarFill'),
    zukanList: $('zukanList'),
    zukanTabs: Array.from(document.querySelectorAll('.zukan-tabs .tab')),
    setBtn: $('setBtn'),
    setModal: $('setModal'),
    setClose: $('setClose'),
    setDone: $('setDone'),
    segButtons: Array.from(document.querySelectorAll('.seg button')),
    motionToggle: $('motionToggle'),
    motionStatus: $('motionStatus'),
    guessToggle: $('guessToggle'),
    hapticToggle: $('hapticToggle'),
    soundBtn: $('soundBtn'),
    soundIcon: $('soundIcon')
  };
}

function boot() {
  const dom = collectDom();
  let activeModal = null;

  // じゅんばん管理
  let players = clamp(parseInt(store.get('players', '0'), 10) || 0, 0, 6);
  let turn = 0;
  let turnSent = true;

  Haptics.init(dom.hapticTrigger);
  FX.init(dom.fx);
  const cube = new DiceCube({
    cubeEl: dom.cubeEl,
    wrapEl: dom.cubeWrap,
    shadowEl: dom.shadowEl,
    areaEl: dom.diceArea
  });

  // 先に宣言してから相互参照を接続
  let roller = null;
  let controls = null;
  let zukanUI = null;
  let settingsUI = null;

  const isBusy = () => !!activeModal || !!roller?.rolling || !!controls?.isBusy;

  const pawns = new PawnController({
    dom,
    isBusy,
    onChat: (keyOrKeys, opts) => {
      if (isBusy()) return false;
      const key = Array.isArray(keyOrKeys)
        ? roller.pickLine('poke_' + opts.who, keyOrKeys)
        : keyOrKeys;
      return roller.chat(key, opts);
    },
    onIdleSpeak: mode => {
      roller.hush();
      if (mode === 'idle') {
        VoiceSystem.nextLead();
        roller.say(roller.pickLine('idle', ['idle1', 'idle2', 'idle3']));
      } else {
        roller.say('sleep');
      }
    }
  });

  VoiceSystem.init(() => pawns.startTalkLoop());

  const paintTurn = () => {
    dom.turnBtn.classList.toggle('hidden', !players);
    const [name, color] = TEAMS[turn];
    dom.turnBtn.style.setProperty('--team', color);
    dom.turnName.textContent = name + 'の ばん';
    if (players) dom.mainPawn.style.setProperty('--pawn', color);
    else dom.mainPawn.style.removeProperty('--pawn');
  };

  const passTurn = () => {
    if (players && !roller.rolling && !turnSent) {
      turnSent = true;
      turn = (turn + 1) % players;
      paintTurn();
    }
  };

  const nextTurn = () => {
    turnSent = true;
    turn = (turn + 1) % players;
    paintTurn();
    replay(dom.turnBtn, 'pop');
    roller.say('t' + turn, { mood: 'happy' });
  };

  roller = new DiceRoller({
    dom,
    cube,
    pawns,
    onStateChange: () => {
      zukanUI.paintBadge();
      pawns.resetIdle(roller.rollCount > 0);
      const left = 10 - (roller.rollCount % 10);
      const tips = [
        `あと ${left}かいで おいわい！`,
        'サイコロを フリックして なげられるよ！',
        'ボタンながおし MAXちょくごで ジャストリリース！',
        motion.active ? 'iPhoneを ふっても ころがるよ！' : '右上の 📱 で ふってころがすON！',
        '📖 ずかんから すきな ギミックを よやくできるよ',
        'コマを つつくと しゃべるよ'
      ];
      dom.hintEl.textContent = tips[roller.rollCount % tips.length];
    }
  });

  const openModal = el => {
    if (roller.rolling || controls.isBusy || activeModal) return;
    passTurn();
    roller.hush();
    activeModal = el;
    el.classList.remove('hidden');
  };

  const closeModal = () => {
    if (!activeModal) return;
    activeModal.classList.add('hidden');
    activeModal = null;
    pawns.resetIdle(roller.rollCount > 0);
  };

  const triggerRoll = opts => {
    roller.roll({
      ...opts,
      onPassTurn: passTurn,
      onAfterRoll: endSec => {
        turnSent = false;
        if (players) {
          roller.later(nextTurn, endSec);
          return 1.9;
        }
        return 0;
      }
    });
  };

  controls = new GestureControls({
    dom,
    cube,
    roller,
    isModalOpen: () => !!activeModal,
    onBeforeAction: () => {
      passTurn();
      roller.hush();
      pawns.awake(roller.rollCount > 0);
    },
    onRoll: triggerRoll
  });

  // iPhone モーションセンサー（ふってころがす＆ジャイロ3D傾き）
  const motion = new MotionController({
    onShakeTick: (power, ax, ay) => {
      if (isBusy()) return;
      AudioEngine.unlock();
      Sound.cupShake(power);
      cube.applyShakeJitter(power, ax, ay);
      const c = cube.getCenter();
      FX.absorb(c.x, c.y, '#ffe14d');
    },
    onShakeLaunch: power => {
      if (isBusy()) return;
      cube.settle();
      triggerRoll({ power });
    },
    onTilt: (tx, ty) => {
      document.documentElement.style.setProperty('--tilt-x', tx.toFixed(3));
      document.documentElement.style.setProperty('--tilt-y', ty.toFixed(3));
      cube.applyIdleTilt(tx, ty, !roller.rolling && !controls.isBusy && !motion.shaking);
    },
    onStateChange: active => {
      dom.motionBtn.classList.toggle('active', active);
      dom.motionBtn.setAttribute('aria-pressed', String(active));
      settingsUI?.paint();
    }
  });

  dom.motionBtn.addEventListener('click', async e => {
    e.stopPropagation();
    AudioEngine.unlock();
    Haptics.tap();
    Sound.click();
    const res = await motion.toggle();
    if (res.ok) {
      dom.hintEl.textContent = res.active
        ? '📱 iPhoneを ふって ころがしてみよう！'
        : '📱 ふってころがすを オフにしました';
    } else {
      dom.hintEl.textContent = res.reason;
    }
  });

  // ずかん・せってい
  zukanUI = new ZukanModal({ dom, roller, onOpen: openModal, onClose: closeModal });
  settingsUI = new SettingsModal({
    dom,
    roller,
    pawns,
    motion,
    getPlayers: () => players,
    setPlayers: val => {
      players = clamp(val, 0, 6);
      store.set('players', players);
      turn = 0;
      turnSent = true;
      paintTurn();
    },
    onOpen: openModal,
    onClose: closeModal
  });

  // よそうボタン
  dom.guessBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      if (roller.rolling || activeModal) return;
      const n = +btn.dataset.n;
      AudioEngine.unlock();
      Haptics.tap();
      Sound.click();
      roller.setGuess(roller.guess === n ? 0 : n);
      if (roller.guess) {
        pawns.resetIdle(roller.rollCount > 0);
        roller.chat('g' + n, { mood: 'happy' });
      }
    });
  });

  // じゅんばん手動送り
  dom.turnBtn.addEventListener('click', e => {
    e.stopPropagation();
    if (roller.rolling || activeModal) return;
    AudioEngine.unlock();
    Haptics.tap();
    roller.hush();
    pawns.resetIdle(roller.rollCount > 0);
    nextTurn();
  });

  // 音 ON/OFF
  const paintSound = () => {
    dom.soundIcon.textContent = AudioEngine.muted ? '🔇' : '🔊';
    dom.soundBtn.classList.toggle('muted', AudioEngine.muted);
    dom.soundBtn.setAttribute('aria-pressed', String(!AudioEngine.muted));
  };
  dom.soundBtn.addEventListener('click', e => {
    e.stopPropagation();
    Haptics.tap();
    AudioEngine.setMuted(!AudioEngine.muted);
    paintSound();
    if (AudioEngine.muted) {
      VoiceSystem.stopAll();
      AudioEngine.newFxBus();
    } else {
      AudioEngine.unlock();
      Sound.click();
    }
  });
  paintSound();

  // Escape でモーダルを閉じる / バックグラウンドで声停止
  document.addEventListener('keydown', e => {
    if (e.code === 'Escape' && activeModal) closeModal();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') VoiceSystem.stopAll();
  });

  // 初期表示
  pawns.paintCast();
  paintTurn();
  if (getSeason() === 'ny') {
    document.body.classList.add('newyear');
    pawns.showSpeech('おしょうがつサイコロ、ころがそう！', VoiceSystem.lead);
  }

  // PWA Service Worker 登録（iPhone ホーム画面追加でオフライン即起動）
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

boot();
