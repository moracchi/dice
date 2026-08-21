# -*- coding: utf-8 -*-
"""アプリアイコン(PNG)を生成するスクリプト。通常は実行不要。"""
from PIL import Image, ImageDraw

SS = 4  # スーパーサンプリング倍率


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def make(size, pad_ratio=0.0):
    S = size * SS
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))

    # 背景グラデーション（紫 → ピンク）
    grad = Image.new("RGBA", (S, S))
    gd = ImageDraw.Draw(grad)
    top, bottom = (123, 63, 242), (255, 77, 109)
    for y in range(S):
        gd.line([(0, y), (S, y)], fill=lerp(top, bottom, y / S) + (255,))

    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.22), fill=255)
    img.paste(grad, (0, 0), mask)

    # サイコロ本体（白い角丸を回転して貼る）
    d = int(S * 0.62)
    dice = Image.new("RGBA", (d, d), (0, 0, 0, 0))
    dd = ImageDraw.Draw(dice)
    dd.rounded_rectangle([0, 0, d - 1, d - 1], radius=int(d * 0.22),
                         fill=(255, 253, 244, 255), outline=(255, 255, 255, 255),
                         width=max(1, int(d * 0.02)))
    # 5の目
    pip_r = int(d * 0.085)
    pip_col = (43, 35, 80, 255)
    for fx, fy in [(0.27, 0.27), (0.73, 0.27), (0.5, 0.5), (0.27, 0.73), (0.73, 0.73)]:
        cx, cy = int(d * fx), int(d * fy)
        dd.ellipse([cx - pip_r, cy - pip_r, cx + pip_r, cy + pip_r], fill=pip_col)

    dice = dice.rotate(-14, resample=Image.BICUBIC, expand=True)
    ox = (S - dice.width) // 2
    oy = (S - dice.height) // 2
    img.paste(dice, (ox, oy), dice)

    return img.resize((size, size), Image.LANCZOS)


for s, name in [(180, "icon-180.png"), (192, "icon-192.png"), (512, "icon-512.png")]:
    make(s).save(name)
    print("wrote", name)
