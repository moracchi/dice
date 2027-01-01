/* =========================================================
   Canvas パーティクル＆視覚エフェクトエンジン
   - iPhone 120Hz ProMotion 対応デルタタイム正規化
   - 衝撃波リング・稲妻ボルト・チャージ吸収粒子・フリック軌跡
   - 出目1〜6の祝祭エフェクト
   ========================================================= */
import { some } from '../utils/math.js';

export const FX = {
  cv: null,
  ctx: null,
  list: [],
  rings: [],
  bolts: [],
  running: false,
  lastNow: 0,
  w: 0,
  h: 0,
  dpr: 1,

  init(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250));
  },

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.cv.width = Math.floor(this.w * this.dpr);
    this.cv.height = Math.floor(this.h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  },

  add(p) {
    if (this.list.length > 520) return;
    this.list.push(p);
    this.start();
  },

  /** 衝撃波リング（着地・ジャストリリース・バンパー・ワープ） */
  ring({ x, y, color = '#ffe14d', r0 = 14, r1 = 115, width = 5, maxLife = 26 }) {
    if (this.rings.length > 24) this.rings.shift();
    this.rings.push({ x, y, color, r0, r1, width, life: 0, maxLife });
    this.start();
  },

  /** 稲妻ボルト（雷ギミック） */
  lightning(x1, y1, x2, y2, color = '#9ef4ff') {
    const segs = 9;
    const pts = [{ x: x1, y: y1 }];
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const jitter = (1 - Math.abs(t - 0.5) * 1.4) * 44;
      pts.push({
        x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * jitter,
        y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * jitter * 0.5
      });
    }
    pts.push({ x: x2, y: y2 });
    this.bolts.push({ pts, color, life: 0, maxLife: 16 });
    this.start();
  },

  /** チャージ中にサイコロへ吸い込まれるエネルギー粒 */
  absorb(cx, cy, color = '#ffe14d') {
    const a = Math.random() * Math.PI * 2;
    const dist = 70 + Math.random() * 85;
    const speed = 3.2 + Math.random() * 2.8;
    this.add(this.make({
      x: cx + Math.cos(a) * dist,
      y: cy + Math.sin(a) * dist,
      vx: -Math.cos(a) * speed,
      vy: -Math.sin(a) * speed,
      g: 0,
      drag: 0.99,
      size: 3.5 + Math.random() * 4.5,
      color,
      shape: 'spark',
      maxLife: 24,
      fadeIn: true
    }));
  },

  /** 指のフリック軌跡 */
  trail(x, y, color = '#ffe14d') {
    this.add(this.make({
      x: x + (Math.random() - 0.5) * 8,
      y: y + (Math.random() - 0.5) * 8,
      vx: (Math.random() - 0.5) * 1.4,
      vy: (Math.random() - 0.5) * 1.4,
      g: 0.02,
      drag: 0.94,
      size: 4 + Math.random() * 5,
      color,
      shape: Math.random() < 0.5 ? 'spark' : 'circle',
      maxLife: 22
    }));
  },

  start() {
    if (this.running) return;
    this.running = true;
    this.lastNow = performance.now();
    requestAnimationFrame(this.loop.bind(this));
  },

  loop(now) {
    const dt = Math.min((now - this.lastNow) / 16.6667, 2.5);
    this.lastNow = now;
    const c = this.ctx;
    c.clearRect(0, 0, this.w, this.h);

    // 1. 衝撃波リング
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life += dt;
      const t = r.life / r.maxLife;
      if (t >= 1) { this.rings.splice(i, 1); continue; }
      const ease = 1 - Math.pow(1 - t, 2.6);
      const rad = r.r0 + (r.r1 - r.r0) * ease;
      c.save();
      c.globalAlpha = (1 - t) * 0.85;
      c.strokeStyle = r.color;
      c.lineWidth = Math.max(1, r.width * (1 - t * 0.7));
      c.beginPath();
      c.arc(r.x, r.y, rad, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }

    // 2. 稲妻ボルト
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life += dt;
      const t = b.life / b.maxLife;
      if (t >= 1) { this.bolts.splice(i, 1); continue; }
      c.save();
      c.globalAlpha = 1 - t;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.strokeStyle = b.color;
      c.shadowColor = b.color;
      c.shadowBlur = 16;
      c.lineWidth = 5 * (1 - t * 0.5);
      c.beginPath();
      b.pts.forEach((pt, idx) => idx === 0 ? c.moveTo(pt.x, pt.y) : c.lineTo(pt.x, pt.y));
      c.stroke();
      c.strokeStyle = '#ffffff';
      c.lineWidth = 2;
      c.stroke();
      c.restore();
    }

    // 3. 通常パーティクル（60fps正規化済み）
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life += dt;
      p.vy += p.g * dt;
      const drag = Math.pow(p.drag, dt);
      p.vx *= drag;
      p.vy *= drag;
      if (p.wob) p.x += Math.sin(p.life * p.wobF) * p.wob * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      p.phase += p.vphase * dt;

      const t = p.life / p.maxLife;
      if (t >= 1 || p.y > this.h + 100) {
        this.list.splice(i, 1);
        continue;
      }

      c.save();
      c.globalAlpha = p.fadeIn && p.life < 8 ? p.life / 8 : Math.min(1, (1 - t) * 2.5);
      c.translate(p.x, p.y);
      c.rotate(p.rot);
      c.fillStyle = p.color;
      c.strokeStyle = p.color;
      this.draw(c, p);
      c.restore();
    }

    if (this.list.length || this.rings.length || this.bolts.length) {
      requestAnimationFrame(this.loop.bind(this));
    } else {
      this.running = false;
      c.clearRect(0, 0, this.w, this.h);
    }
  },

  draw(c, p) {
    const s = p.size;
    switch (p.shape) {
      case 'circle':
        c.beginPath(); c.arc(0, 0, s, 0, Math.PI * 2); c.fill(); break;

      case 'bubble':
        c.lineWidth = Math.max(1.4, s * 0.16);
        c.globalAlpha *= 0.85;
        c.beginPath(); c.arc(0, 0, s, 0, Math.PI * 2); c.stroke();
        c.globalAlpha *= 0.35;
        c.fill();
        c.globalAlpha = 1;
        c.fillStyle = 'rgba(255,255,255,.9)';
        c.beginPath(); c.arc(-s * 0.32, -s * 0.34, s * 0.22, 0, Math.PI * 2); c.fill();
        break;

      case 'ribbon': {
        const hh = s * 1.6 * Math.abs(Math.cos(p.phase));
        c.fillRect(-s * 0.55, -hh / 2, s * 1.1, hh);
        break;
      }

      case 'triangle':
        c.beginPath();
        c.moveTo(0, -s); c.lineTo(s * 0.92, s * 0.72); c.lineTo(-s * 0.92, s * 0.72);
        c.closePath(); c.fill();
        break;

      case 'text':
        c.font = '900 ' + (s * 2) + 'px sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(p.txt, 0, 0);
        break;

      case 'star':
        this.star(c, s, 5, 0.45); c.fill(); break;

      case 'spark':
        c.beginPath();
        c.moveTo(0, -s);
        c.quadraticCurveTo(s * 0.15, -s * 0.15, s, 0);
        c.quadraticCurveTo(s * 0.15, s * 0.15, 0, s);
        c.quadraticCurveTo(-s * 0.15, s * 0.15, -s, 0);
        c.quadraticCurveTo(-s * 0.15, -s * 0.15, 0, -s);
        c.fill();
        break;

      case 'snowflake':
        c.lineWidth = Math.max(1.4, s * 0.16);
        c.lineCap = 'round';
        for (let i = 0; i < 6; i++) {
          c.save(); c.rotate((Math.PI / 3) * i);
          c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -s); c.stroke();
          c.restore();
        }
        break;

      case 'petal':
        c.beginPath();
        c.ellipse(0, 0, s * 0.62, s * Math.abs(Math.cos(p.phase)) + s * 0.2, 0, 0, Math.PI * 2);
        c.fill();
        break;

      case 'heart':
        c.beginPath();
        c.moveTo(0, s * 0.36);
        c.bezierCurveTo(-s * 1.2, -s * 0.35, -s * 0.52, -s * 1.1, 0, -s * 0.38);
        c.bezierCurveTo(s * 0.52, -s * 1.1, s * 1.2, -s * 0.35, 0, s * 0.36);
        c.fill();
        break;

      case 'clover':
        for (let i = 0; i < 4; i++) {
          c.save(); c.rotate((Math.PI / 2) * i);
          c.beginPath(); c.arc(0, -s * 0.55, s * 0.5, 0, Math.PI * 2); c.fill();
          c.restore();
        }
        break;
    }
  },

  star(c, s, pts, inner) {
    c.beginPath();
    for (let i = 0; i < pts * 2; i++) {
      const r = i % 2 === 0 ? s : s * inner;
      const a = (Math.PI / pts) * i - Math.PI / 2;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath();
  },

  make(o) {
    return {
      x: o.x, y: o.y,
      vx: o.vx || 0, vy: o.vy || 0,
      g: o.g === undefined ? 0.16 : o.g,
      drag: o.drag === undefined ? 0.995 : o.drag,
      size: o.size || 8,
      color: o.color || '#fff',
      shape: o.shape || 'circle',
      txt: o.txt || '',
      rot: o.rot === undefined ? Math.random() * Math.PI * 2 : o.rot,
      vr: o.vr === undefined ? (Math.random() - 0.5) * 0.3 : o.vr,
      phase: Math.random() * Math.PI * 2,
      vphase: o.vphase === undefined ? 0.12 + Math.random() * 0.1 : o.vphase,
      wob: o.wob || 0,
      wobF: o.wobF || 0.09,
      life: 0,
      maxLife: o.maxLife || 110,
      fadeIn: !!o.fadeIn
    };
  },

  puff(x, y, o) {
    this.add(this.make({ x, y, ...o }));
  },

  burst(x, y, n, o) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 2 + Math.random() * 7;
      const extra = typeof o === 'function' ? o(i) : o;
      this.puff(x, y, {
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 2,
        size: 4 + Math.random() * 6,
        maxLife: 55,
        ...extra
      });
    }
  },

  celebrate(n, theme, origin) {
    if (!this.w || !this.h) this.resize();
    const W = this.w, H = this.h;
    const { x: ox, y: oy } = origin;

    this.ring({ x: ox, y: oy, color: theme.accent, r0: 20, r1: 120 + n * 16, width: 5, maxLife: 28 });

    switch (theme.effect) {
      case 'bubbles': {
        const cols = ['#9ce9ff', '#6fd6ff', '#ffffff', '#bff3ff'];
        for (let i = 0; i < 18; i++) {
          this.add(this.make({
            x: ox + (Math.random() - 0.5) * W * 0.52,
            y: oy + 40 + Math.random() * 60,
            vx: (Math.random() - 0.5) * 1.2,
            vy: -(1.2 + Math.random() * 1.8),
            g: -0.012, drag: 0.998,
            size: 7 + Math.random() * 16,
            color: some(cols), shape: 'bubble',
            wob: 0.7, wobF: 0.05 + Math.random() * 0.05,
            vr: 0, maxLife: 150, fadeIn: true
          }));
        }
        this.add(this.make({
          x: ox, y: oy - 10, vx: 0, vy: -2.4, g: 0.02, drag: 0.99,
          size: 26, color: '#ffe0f0', shape: 'heart', vr: 0.01, maxLife: 110
        }));
        break;
      }

      case 'twins': {
        const cols = ['#8bf6a8', '#ffffff', '#d6ffb0', '#5ce4a0'];
        [-1, 1].forEach(dir => {
          this.add(this.make({
            x: ox + dir * 26, y: oy,
            vx: dir * 3.4, vy: -9,
            g: 0.34, drag: 0.995,
            size: 26, color: '#fff4a8', shape: 'star',
            vr: dir * 0.16, maxLife: 105
          }));
          for (let i = 0; i < 10; i++) {
            this.add(this.make({
              x: ox + dir * 26, y: oy,
              vx: dir * (1 + Math.random() * 3.6), vy: -(3 + Math.random() * 5),
              g: 0.26, size: 4 + Math.random() * 7,
              color: some(cols), shape: 'circle', maxLife: 90
            }));
          }
        });
        break;
      }

      case 'triangles': {
        const cols = ['#ffd95e', '#ff9f3c', '#fff3b8', '#ffb347'];
        for (let i = 0; i < 46; i++) {
          this.add(this.make({
            x: Math.random() * W,
            y: -30 - Math.random() * H * 0.5,
            vx: (Math.random() - 0.5) * 1.6,
            vy: 2 + Math.random() * 3,
            g: 0.07, drag: 0.999,
            size: 8 + Math.random() * 10,
            color: some(cols), shape: 'triangle',
            vr: (Math.random() - 0.5) * 0.34,
            wob: 1.1, wobF: 0.05 + Math.random() * 0.06,
            maxLife: 170
          }));
        }
        break;
      }

      case 'petals': {
        const cols = ['#ff9ad5', '#ffd0e8', '#ffffff', '#ff6fb5'];
        for (let i = 0; i < 36; i++) {
          this.add(this.make({
            x: Math.random() * W,
            y: -20 - Math.random() * H * 0.45,
            vx: (Math.random() - 0.5) * 1.4,
            vy: 1.5 + Math.random() * 2.2,
            g: 0.045, drag: 0.999,
            size: 8 + Math.random() * 9,
            color: some(cols), shape: 'petal',
            vr: (Math.random() - 0.5) * 0.2,
            wob: 1.5, wobF: 0.04 + Math.random() * 0.05,
            maxLife: 190
          }));
        }
        for (let i = 0; i < 4; i++) {
          const a = (Math.PI / 2) * i - Math.PI / 4;
          this.add(this.make({
            x: ox, y: oy,
            vx: Math.cos(a) * 6, vy: Math.sin(a) * 6 - 3,
            g: 0.22, size: 16, color: '#7ce77c', shape: 'clover',
            vr: 0.12, maxLife: 100
          }));
        }
        break;
      }

      case 'starburst': {
        const cols = ['#c9a4ff', '#ffffff', '#ffe14d', '#8ce0ff', '#ff9ad5'];
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI / 2 + (i - 2) * 0.42;
          this.add(this.make({
            x: ox, y: oy,
            vx: Math.cos(a) * 12, vy: Math.sin(a) * 12,
            g: 0.3, drag: 0.975,
            size: 22, color: '#ffe14d', shape: 'star',
            vr: (Math.random() - 0.5) * 0.4, maxLife: 100
          }));
        }
        for (let i = 0; i < 64; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 3 + Math.random() * 11;
          this.add(this.make({
            x: ox, y: oy,
            vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2,
            g: 0.2, drag: 0.972,
            size: 4 + Math.random() * 9,
            color: some(cols),
            shape: Math.random() < 0.45 ? 'spark' : 'circle',
            maxLife: 85
          }));
        }
        break;
      }

      case 'fireworks': {
        const cols = ['#ffe14d', '#ff4d6d', '#4dd2ff', '#7cff8a', '#ff9ad5', '#ffffff', '#b06bff'];
        for (let i = 0; i < 130; i++) {
          this.add(this.make({
            x: Math.random() * W,
            y: -20 - Math.random() * H * 0.7,
            vx: (Math.random() - 0.5) * 3,
            vy: 2.5 + Math.random() * 4.5,
            g: 0.1, drag: 0.999,
            size: 5 + Math.random() * 8,
            color: some(cols),
            shape: Math.random() < 0.6 ? 'ribbon' : 'star',
            vr: (Math.random() - 0.5) * 0.4,
            wob: 1.4, wobF: 0.05 + Math.random() * 0.07,
            maxLife: 200
          }));
        }
        [[0, 1], [W, -1]].forEach(([sx, dir]) => {
          for (let i = 0; i < 34; i++) {
            const a = -Math.PI / 3 + (Math.random() - 0.5) * 0.9;
            const sp = 9 + Math.random() * 12;
            this.add(this.make({
              x: sx, y: H * 0.78,
              vx: Math.cos(a) * sp * dir, vy: Math.sin(a) * sp,
              g: 0.24, drag: 0.985,
              size: 5 + Math.random() * 8,
              color: some(cols), shape: 'ribbon',
              vr: (Math.random() - 0.5) * 0.5, maxLife: 150
            }));
          }
        });
        for (let k = 0; k < 3; k++) {
          setTimeout(() => {
            const fx = W * (0.2 + Math.random() * 0.6);
            const fy = H * (0.15 + Math.random() * 0.3);
            const col = some(cols);
            this.ring({ x: fx, y: fy, color: col, r0: 10, r1: 95, width: 4, maxLife: 24 });
            for (let i = 0; i < 34; i++) {
              const a = (Math.PI * 2 / 34) * i;
              const sp = 4 + Math.random() * 5;
              this.add(this.make({
                x: fx, y: fy,
                vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
                g: 0.11, drag: 0.955,
                size: 3 + Math.random() * 4,
                color: Math.random() < 0.3 ? '#ffffff' : col,
                shape: 'spark', maxLife: 80
              }));
            }
          }, 340 + k * 220);
        }
        break;
      }
    }
  }
};
