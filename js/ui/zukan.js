/* =========================================================
   サイコロずかん UI（全26種・フィルター・次回予約＆声プレビュー）
   ========================================================= */
import { GIMMICKS } from '../dice/gimmicks.js';
import { AudioEngine } from '../audio/engine.js';
import { Sound } from '../audio/sfx.js';
import { Haptics } from '../utils/haptics.js';
import { replay } from '../utils/math.js';

export class ZukanModal {
  constructor({ dom, roller, onOpen, onClose }) {
    this.dom = dom;
    this.roller = roller;
    this.onOpen = onOpen;
    this.onClose = onClose;
    this.filter = 'all';

    this._bind();
    this.paintBadge();
  }

  paintBadge() {
    this.dom.zukanBadge.textContent = String(this.roller.discoveredCount);
  }

  open() {
    AudioEngine.unlock();
    Haptics.tap();
    Sound.click();
    this.render();
    this.onOpen(this.dom.zukanModal);
  }

  render() {
    const found = this.roller.discoveredCount;
    const total = GIMMICKS.length;
    this.dom.zukanCount.textContent = `みつけた かず ${found} / ${total}`;
    this.dom.zukanBarFill.style.width = `${Math.round((found / total) * 100)}%`;

    const list = GIMMICKS.filter(k => {
      if (this.filter === 'found') return !!this.roller.zukan[k.id];
      if (this.filter === 'interactive') return !!k.interactive;
      if (this.filter === 'new') return !!k.isNew;
      return true;
    });

    const box = this.dom.zukanList;
    box.innerHTML = '';

    list.forEach(k => {
      const count = this.roller.zukan[k.id] || 0;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dex' + (count ? '' : ' unknown') + (this.roller.nextKindId === k.id ? ' pinned' : '');

      if (k.isNew) {
        const tag = document.createElement('span');
        tag.className = 'dex-tag';
        tag.textContent = 'NEW';
        btn.appendChild(tag);
      }
      if (k.interactive && count) {
        const t2 = document.createElement('span');
        t2.className = 'dex-tag touch';
        t2.textContent = '👆さわれる';
        btn.appendChild(t2);
      }

      const icon = document.createElement('i');
      icon.textContent = count ? k.icon : '？';
      const name = document.createElement('b');
      name.textContent = count ? k.name : (k.note || '？？？');
      const stars = document.createElement('small');
      stars.textContent = '★'.repeat(k.star) + (count ? ` ×${count}` : '');

      btn.append(icon, name, stars);
      btn.addEventListener('click', () => {
        if (!count) {
          Sound.sad();
          Haptics.tap();
          replay(btn, 'no');
          return;
        }
        this.roller.pinNextKind(k.id);
        Sound.click();
        Haptics.tap();
        this.roller.hush();
        this.onClose();
        this.dom.hintEl.textContent = `つぎは ${k.icon} ${k.name} が でるよ！`;
        this.roller.say('next', { mood: 'happy' });
      });

      box.appendChild(btn);
    });
  }

  _bind() {
    this.dom.zukanBtn.addEventListener('click', () => this.open());
    this.dom.zukanClose.addEventListener('click', () => this._close());
    this.dom.zukanDone.addEventListener('click', () => this._close());
    this.dom.zukanModal.addEventListener('click', e => {
      if (e.target === this.dom.zukanModal) this._close();
    });

    this.dom.zukanTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        this.filter = tab.dataset.filter;
        this.dom.zukanTabs.forEach(t => t.classList.toggle('on', t === tab));
        Sound.click();
        Haptics.tap();
        this.render();
      });
    });
  }

  _close() {
    Haptics.tap();
    Sound.click();
    this.onClose();
  }
}
