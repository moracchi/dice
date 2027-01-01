/* =========================================================
   3D サイコロレンダラー（ソリッド内部コア＋リアルタイム法線ライティング）
   ========================================================= */
import { clamp } from '../utils/math.js';

const PIPS = {
  1: [5],
  2: [1, 9],
  3: [1, 5, 9],
  4: [1, 3, 7, 9],
  5: [1, 3, 5, 7, 9],
  6: [1, 3, 4, 6, 7, 9]
};

const FACE_TF = {
  1: 'translateZ(HALF)',
  6: 'rotateY(180deg) translateZ(HALF)',
  3: 'rotateY(90deg) translateZ(HALF)',
  4: 'rotateY(-90deg) translateZ(HALF)',
  2: 'rotateX(90deg) translateZ(HALF)',
  5: 'rotateX(-90deg) translateZ(HALF)'
};

// 各面のローカル法線ベクトル（ライティング計算用）
const FACE_NORMALS = {
  1: [0, 0, 1],
  6: [0, 0, -1],
  3: [1, 0, 0],
  4: [-1, 0, 0],
  2: [0, -1, 0],
  5: [0, 1, 0]
};

export const BASE_ROT = {
  1: [0, 0],
  2: [-90, 0],
  3: [0, -90],
  4: [0, 90],
  5: [90, 0],
  6: [0, 180]
};

const DEG = Math.PI / 180;

export class DiceCube {
  constructor({ cubeEl, wrapEl, shadowEl, areaEl }) {
    this.cubeEl = cubeEl;
    this.wrapEl = wrapEl;
    this.shadowEl = shadowEl;
    this.areaEl = areaEl;
    this.faces = {};

    this.x = -22;
    this.y = -28;
    this.z = 0;
    this.tiltX = 0;
    this.tiltY = 0;

    this.build();
    this.renderRotation(this.x, this.y, this.z);
  }

  build() {
    this.cubeEl.innerHTML = '';
    this.faces = {};

    // 回転時に角丸エッジのすき間が透けないようにする3枚直交コア
    ['xy', 'yz', 'xz'].forEach(cls => {
      const core = document.createElement('div');
      core.className = 'cube-core ' + cls;
      this.cubeEl.appendChild(core);
    });

    for (let n = 1; n <= 6; n++) {
      const face = document.createElement('div');
      face.className = `face face-${n}`;
      face.style.transform = FACE_TF[n].replace('HALF', 'calc(var(--dice) / 2)');
      for (let cell = 1; cell <= 9; cell++) {
        const d = document.createElement('div');
        if (PIPS[n].includes(cell)) d.className = 'pip';
        face.appendChild(d);
      }
      this.faces[n] = face;
      this.cubeEl.appendChild(face);
    }
  }

  setSkins(allSkinIds, activeId) {
    allSkinIds.forEach(id => this.cubeEl.classList.toggle(id, activeId === id));
  }

  /** 回転角度と法線ライティングを一括反映 */
  renderRotation(rx, ry, rz) {
    this.x = rx;
    this.y = ry;
    this.z = rz;
    this.cubeEl.style.transform =
      `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`;
    this._updateLighting(rx, ry, rz);
  }

  /** 静止中にiPhoneジャイロ傾きを反映して立体光沢を演出 */
  applyIdleTilt(tx, ty, active) {
    this.tiltX = tx;
    this.tiltY = ty;
    if (!active) return;
    const rx = this.x - ty * 12;
    const ry = this.y + tx * 14;
    this.cubeEl.style.transform =
      `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${this.z.toFixed(2)}deg)`;
    this._updateLighting(rx, ry, this.z);
  }

  /** iPhoneシェイク中のカップ内ガタガタ演出 */
  applyShakeJitter(power, ax = 0, ay = 0) {
    const jx = clamp(ax * 2.2, -18, 18) + (Math.random() - 0.5) * 18 * power;
    const jy = -12 - power * 26 + clamp(ay * 1.4, -14, 14);
    this.renderRotation(
      this.x + 28 + Math.random() * 55,
      this.y + 34 + Math.random() * 62,
      this.z + (Math.random() - 0.5) * 35
    );
    this.wrapEl.style.transform = `translate3d(${jx.toFixed(1)}px, ${jy.toFixed(1)}px, 0) scale(${(1 + power * 0.08).toFixed(3)})`;
    this.shadowEl.style.transform = `translateX(${(jx * 0.7).toFixed(1)}px) scale(${(0.82 - power * 0.14).toFixed(3)})`;
    this.shadowEl.style.opacity = (0.72 - power * 0.25).toFixed(2);
  }

  setPose({ x = 0, y = 0, scaleX = 1, scaleY = 1, alpha = 1, shadowX = 0, shadowScale = 1, shadowAlpha = 1 }) {
    this.wrapEl.style.transform =
      `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;
    this.cubeEl.style.setProperty('--ga', alpha.toFixed(3));
    this.shadowEl.style.transform = `translateX(${shadowX.toFixed(2)}px) scale(${shadowScale.toFixed(3)})`;
    this.shadowEl.style.opacity = shadowAlpha.toFixed(3);
  }

  settle() {
    this.x = ((this.x % 360) + 360) % 360;
    this.y = ((this.y % 360) + 360) % 360;
    this.z = ((this.z % 360) + 360) % 360;
    this.renderRotation(this.x, this.y, this.z);
    this.setPose({});
  }

  getCenter() {
    const r = this.cubeEl.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  /** 各面の3D法線を回転させ、左上光源との内積から自然な陰影とハイライトを算出 */
  _updateLighting(rxDeg, ryDeg, rzDeg) {
    const rx = rxDeg * DEG, ry = ryDeg * DEG, rz = rzDeg * DEG;
    const cx = Math.cos(rx), sx = Math.sin(rx);
    const cy = Math.cos(ry), sy = Math.sin(ry);
    const cz = Math.cos(rz), sz = Math.sin(rz);

    // ジャイロ傾きに応じて光源もわずかに移動させる
    const lx = -0.34 + this.tiltX * 0.28;
    const ly = -0.42 + this.tiltY * 0.25;
    const lz = 0.84;

    for (let n = 1; n <= 6; n++) {
      const [nx0, ny0, nz0] = FACE_NORMALS[n];
      // CSS transform: rotateX(rx) rotateY(ry) rotateZ(rz) の右から左適用
      const x1 = nx0 * cz - ny0 * sz;
      const y1 = nx0 * sz + ny0 * cz;
      const z1 = nz0;

      const x2 = x1 * cy + z1 * sy;
      const y2 = y1;
      const z2 = -x1 * sy + z1 * cy;

      const x3 = x2;
      const y3 = y2 * cx - z2 * sx;
      const z3 = y2 * sx + z2 * cx;

      const dot = clamp(x3 * lx + y3 * ly + z3 * lz, -1, 1);
      const shade = clamp(1 - (dot + 0.25) / 1.1, 0, 1);
      const spec = clamp((dot - 0.58) / 0.42, 0, 1);

      const face = this.faces[n];
      face.style.setProperty('--shade', shade.toFixed(2));
      face.style.setProperty('--spec', spec.toFixed(2));
    }
  }
}
