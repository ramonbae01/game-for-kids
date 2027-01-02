#!/usr/bin/env python3
"""characters/ 의 장난감 그림에 속성별 배경을 입혀 cards/art/*.webp 를 만들어요 (한 번만 돌리면 돼요).
필요: pip install pillow numpy"""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); W, H = 420, 588
Y, X = np.mgrid[0:H, 0:W].astype(np.float32); U, V = X / W, Y / H
def fbm(rs, n=5, sx=3, sy=4):
    o = np.zeros((H, W), np.float32); a = .5
    for i in range(n):
        g = Image.fromarray((rs.rand(sy * 2 ** i + 2, sx * 2 ** i + 2) * 255).astype('uint8')).resize((W, H), Image.BICUBIC)
        o += np.asarray(g, np.float32) / 255 * a; a *= .5
    return np.clip((o - .2) / .6, 0, 1)
def ramp(t, cs):
    t = np.clip(t, 0, 1)[..., None] * (len(cs) - 1); i = np.minimum(t.astype(int), len(cs) - 2); c = np.array(cs, np.float32); f = t - i
    return c[i[..., 0]] * (1 - f) + c[i[..., 0] + 1] * f
def rays(rs, cx, cy, n=14):
    a = np.arctan2(V * 1.4 - cy, U - cx); p = rs.rand(3) * 6.3
    return np.clip(.5 + .5 * np.sin(a * n + p[0]) * np.sin(a * (n * .43) + p[1]), 0, 1) ** 2
def im(a): return Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
def add(a, layer, k=1.): return a + np.asarray(layer, np.float32) * k
def blank(): m = Image.new('RGB', (W, H)); return m, ImageDraw.Draw(m)
def glow(m, r): return ImageChops.add(m, m.filter(ImageFilter.GaussianBlur(r)))
def halo(c, k=1., cy=.42): d = np.hypot((U - .5) * 1.0, (V - cy) * 1.4); return np.exp(-(d / .3) ** 2)[..., None] * np.array(c, np.float32) * k
def scene(t, seed):
    rs = np.random.RandomState(seed); n = fbm(rs)
    if t == 'water':
        a = ramp(V + (n - .5) * .15, [(150, 240, 255), (30, 165, 230), (12, 80, 180), (6, 28, 90)]); a += rays(rs, .5, -.25, 22)[..., None] * (1 - V[..., None]) * np.array([120, 130, 110])
        w = np.abs(np.sin((fbm(rs, 4, 4, 5) * 9))) ** 14; a += w[..., None] * 60 * V[..., None]
        m, d = blank()
        for _ in range(46):
            x, y, r = rs.rand() * W, rs.rand() * H, 2 + rs.rand() ** 3 * 20; d.ellipse((x - r, y - r, x + r, y + r), outline=(110, 170, 190), width=max(1, int(r / 7))); d.ellipse((x - r * .5, y - r * .6, x - r * .2, y - r * .3), fill=(190, 220, 230))
        a = add(a, m.filter(ImageFilter.GaussianBlur(.6)), .8)
    elif t == 'fire':
        f = fbm(rs, 6, 4, 3); a = ramp(np.clip((V * 1.25 + (f - .5) * 1.1) - .1, 0, 1), [(45, 6, 22), (130, 16, 20), (235, 70, 14), (255, 170, 40), (255, 238, 150)])
        m, d = blank()
        for _ in range(130):
            x, y, r = rs.rand() * W, rs.rand() * H, .8 + rs.rand() ** 4 * 5; d.ellipse((x - r, y - r * 1.5, x + r, y + r * 1.5), fill=(255, 190, 80))
        a = add(a, glow(m, 5), .9)
    elif t == 'grass':
        a = ramp(V + (n - .5) * .35, [(235, 255, 170), (120, 205, 80), (36, 130, 62), (8, 56, 44)]); a += rays(rs, .2, -.3, 17)[..., None] * (1 - V[..., None]) * np.array([110, 110, 50])
        for lay in range(3):
            m = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(m)
            for _ in range(26):
                s = rs.randint(4); x, y = [(rs.rand() * W, rs.rand() * 60), (rs.rand() * W, H - rs.rand() * 170), (rs.rand() * 46, rs.rand() * H), (W - rs.rand() * 46, rs.rand() * H)][s]
                L, th = 50 + rs.rand() * 70, rs.rand() * 6.3; q = [(x + math.cos(th) * L * k + math.cos(th + 1.57) * b * L * .2 * math.sin(math.pi * k), y + math.sin(th) * L * k + math.sin(th + 1.57) * b * L * .2 * math.sin(math.pi * k)) for b, ks in ((1, np.linspace(0, 1, 9)), (-1, np.linspace(1, 0, 9))) for k in ks]
                g = rs.rand() * 50 + lay * 32; d.polygon(q, fill=(int(10 + g * .6), int(70 + g), int(40 + g * .3), 255)); d.line([q[0], q[8]], fill=(int(60 + g), int(130 + g * .8), 70, 255), width=2)
            m = m.filter(ImageFilter.GaussianBlur(2.6 - lay * 1.1)); al = np.asarray(m.split()[3], np.float32)[..., None] / 255; a = a * (1 - al) + np.asarray(m.convert('RGB'), np.float32) * al
    elif t == 'mystic':
        a = ramp(n * .9 + V * .15, [(22, 10, 62), (74, 28, 140), (170, 60, 200), (255, 150, 225)]) * (.75 + .5 * fbm(rs, 4, 2, 2)[..., None])
        m, d = blank()
        for _ in range(150):
            x, y, r = rs.rand() * W, rs.rand() * H, .5 + rs.rand() ** 6 * 3; d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 240, 255))
            if r > 1.6: d.line((x - r * 6, y, x + r * 6, y), fill=(200, 180, 255)); d.line((x, y - r * 6, x, y + r * 6), fill=(200, 180, 255))
        c = (W / 2, H * .42)
        for r, w in ((186, 4), (168, 2), (120, 2)): d.ellipse((c[0] - r, c[1] - r, c[0] + r, c[1] + r), outline=(190, 130, 255), width=w)
        for k in range(24):
            z = k / 24 * 6.283; d.line((c[0] + math.cos(z) * 170, c[1] + math.sin(z) * 170, c[0] + math.cos(z) * 184, c[1] + math.sin(z) * 184), fill=(230, 190, 255), width=3)
        pts = [(c[0] + math.cos(k * 4 * math.pi / 5 - 1.57) * 168, c[1] + math.sin(k * 4 * math.pi / 5 - 1.57) * 168) for k in range(6)]; d.line(pts, fill=(170, 110, 240), width=2)
        a = add(a, glow(m, 6), .75)
    elif t == 'power':
        a = ramp(V * 1.3, [(255, 236, 170), (255, 176, 88), (226, 98, 50), (120, 42, 40)]); a += rays(rs, .5, .5, 20)[..., None] * 46
        for lay in range(4):
            b = .36 + lay * .16; k = np.interp(np.arange(W), np.linspace(0, W, 13), b + (rs.rand(13) - .5) * .22 + .06 * np.abs(np.linspace(1, -1, 13)) * -3 + .1); mask = np.clip((V - k[None, :]) * H / 1.5, 0, 1)[..., None]
            c = np.array([(226, 132, 84), (184, 86, 58), (128, 52, 46), (70, 28, 36)][lay], np.float32); a = a * (1 - mask) + (c + (fbm(rs, 6, 8, 3)[..., None] - .5) * 70) * mask
        for _ in range(26):
            x, y, r = rs.rand() * W, rs.rand() * H, 4 + rs.rand() ** 2 * 20; q = [(x + math.cos(z) * r * (.7 + rs.rand() * .5), y + math.sin(z) * r * (.7 + rs.rand() * .5)) for z in np.linspace(0, 6.28, 7)[:-1]]
            m = im(a); d = ImageDraw.Draw(m); d.polygon(q, fill=(96, 42, 38)); d.polygon([q[3], q[4], q[5], (x, y)], fill=(214, 126, 78)); a = np.asarray(m, np.float32)
    else:
        a = ramp(n * .7 + V * .3, [(14, 16, 54), (34, 44, 120), (78, 70, 190), (40, 200, 230)]) * (.7 + .5 * (1 - V[..., None])); m, d = blank()
        def bolt(x, y, x2, y2, w, dep=0):
            p = [(x, y)]; n_ = 11
            for i in range(1, n_): p.append((x + (x2 - x) * i / n_ + (rs.rand() - .5) * 46, y + (y2 - y) * i / n_ + (rs.rand() - .5) * 20))
            p.append((x2, y2)); d.line(p, fill=(255, 226, 90) if w > 2 else (210, 190, 110), width=w, joint='curve')
            if w > 3: d.line(p, fill=(255, 255, 235), width=w // 2)
            if dep < 2:
                for i in (3, 6, 8): bolt(*p[i], p[i][0] + (rs.rand() - .5) * 240, p[i][1] + 60 + rs.rand() * 130, max(1, w // 2), dep + 1)
        bolt(W * .12, -10, W * .2, H * .95, 7); bolt(W * .9, -10, W * .78, H * .9, 7); bolt(W * .5, -10, W * .55, H * .3, 4); a = add(a, glow(glow(m, 3), 16), .95)
    return a
def figure(f):
    s = Image.open(f).convert('RGBA'); s = s.crop(s.getbbox()); k = min(372 / s.width, 372 / s.height); z = (round(s.width * k), round(s.height * k))
    al = s.split()[3].resize(z, Image.BICUBIC).filter(ImageFilter.GaussianBlur(2.2)).point(lambda v: max(0, min(255, int((v - 150) * 4))))   # 흰 테두리를 깎고 매끈하게
    c = Image.new('RGB', s.size, (128, 128, 128)); c.paste(s, (0, 0), s); c = c.resize(z, Image.LANCZOS).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.UnsharpMask(5, 130, 2)).filter(ImageFilter.UnsharpMask(1.5, 90, 2))
    c = ImageEnhance.Contrast(ImageEnhance.Color(c).enhance(1.25)).enhance(1.1); return c, al
LIGHT = dict(water=(90, 190, 230), fire=(255, 170, 60), grass=(190, 230, 90), mystic=(220, 120, 255), power=(255, 200, 120), electric=(255, 230, 110))
def card(f, t, seed):
    a = scene(t, seed) + halo(LIGHT[t], .75); c, al = figure(f); x, y = (W - c.width) // 2, int(H * .40 - c.height / 2)
    M = Image.new('L', (W, H)); M.paste(al, (x, y)); C = Image.new('RGB', (W, H)); C.paste(c, (x, y)); m = np.asarray(M, np.float32)[..., None] / 255
    sh = np.asarray(ImageChops.offset(M, 6, 16).filter(ImageFilter.GaussianBlur(13)), np.float32)[..., None] / 255; a = np.clip(a, 0, 255) * (1 - sh * .55)
    out = np.asarray(M.filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(1)), np.float32)[..., None] / 255; a = a * (1 - out) + np.array([18, 12, 32]) * out     # 굵은 외곽선
    edge = m * (1 - np.asarray(ImageChops.offset(M, 5, 7).filter(ImageFilter.GaussianBlur(3)), np.float32)[..., None] / 255)                                         # 왼쪽 위에서 비치는 빛
    low = np.clip((Y - y) / max(1, c.height), 0, 1)[..., None]; fig = np.asarray(C, np.float32) * (1.06 - .3 * low ** 2) + edge * np.array(LIGHT[t]) * .9
    a = a * (1 - m) + np.clip(fig, 0, 255) * m; vg = 1 - .45 * np.clip(np.hypot(U - .5, (V - .5)) * 1.5 - .35, 0, 1)[..., None]; return im(a * vg)
if __name__ == '__main__':
    o = os.path.join(R, 'cards/art'); os.makedirs(o, exist_ok=True); d = json.load(open(os.path.join(R, 'cards/starters.json'), encoding='utf-8'))
    for q in d['기본'] + d['상대']: card(os.path.join(R, 'characters', q[0] + '.webp'), q[2], int(q[0][1:]) + 7).resize((400, 560), Image.LANCZOS).save(os.path.join(o, 's' + q[0][1:] + '.webp'), quality=62, method=6)   # Apps Script 는 프로젝트 전체가 10MB 를 넘으면 저장이 안 돼서 작게
    os.makedirs(os.path.join(o, 'bg'), exist_ok=True)     # Claude 가 그린 캐릭터 뒤에 깔 배경
    for t in LIGHT: im(scene(t, 11) + halo(LIGHT[t], .75)).resize((400, 560), Image.LANCZOS).save(os.path.join(o, 'bg', t + '.webp'), quality=55, method=6)
