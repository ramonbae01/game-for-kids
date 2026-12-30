#!/usr/bin/env python3
"""항공모함 갑판 요원과 조종사 → carrier/assets/crew.data.js
사용: python3 tools/make_crew.py <makehuman 저장소>/makehuman/data <makehuman-data 묶음>/public/data
make_people.py의 사람 만들기에 구명조끼(float coat)·크래니얼 헬멧·고글·조종사 헬멧을 더해요. 원본은 MakeHuman CC0 자료."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
import make_people as M
from make_people import V0, F, DOM, BONES, SK, islands, tex, PK, normals
B = BONES.index
CAST = [
 ('crewA', dict(sex='male', ages={'young':1}, muscle='maxmuscle', tall=0, ideal=.3, extra={'head/head-rectangular':.5}), 'young_asian_male', 'male_casualsuit03', 'shoes02', 'short01', (40,33,30), []),
 ('crewB', dict(sex='male', ages={'young':.75,'old':.25}, tall=-.1, extra={'head/head-oval':.4}), 'middleage_asian_male', 'male_casualsuit03', 'shoes02', 'short01', (40,33,30), []),
 ('crewC', dict(sex='female', ages={'young':1}, tall=.1, extra={'head/head-oval':.5}), 'young_asian_female', 'male_casualsuit03', 'shoes02', 'short01', (40,33,30), []),
 ('pilot', dict(sex='male', ages={'young':.85,'old':.15}, muscle='maxmuscle', tall=.05, ideal=.3, extra={'head/head-square':.4}), 'middleage_asian_male', 'male_casualsuit03', 'shoes02', 'short01', (40,33,30), []),
]
def flat(im, uvs, rgb, k=1.):                                                    # 옷: 주름 그늘만 남기고 한 색으로
    m = np.zeros(im.shape[:2], np.uint8); [cv2.fillConvexPoly(m, np.round(np.c_[q[:, 0], 1-q[:, 1]]*512).astype(np.int32), 1) for q in uvs]; m = cv2.dilate(m, np.ones((7, 7), np.uint8)).astype(bool)
    ao = tex(f'{PK}/proxies/clothes/male_casualsuit03/textures/male_casualsuit03_ao.png')[..., :3].mean(-1); g = cv2.GaussianBlur(ao, (0, 0), 1.2); g = np.clip((g/np.percentile(g[m], 80))**k, 0, 1.08); rng = np.random.default_rng(5); n = 1 + rng.normal(0, .03, g.shape); im = im.copy()
    for c in range(3): im[..., c][m] = np.clip(g*n*rgb[c], 0, 255)[m]
    return im
def grid(k, P, uv, im, j, up, s, n0, n1, wrap=False):
    f = []
    for a in range(n0-1):
        for b in range(n1-1): q = a*n1+b; f.append([q, q+1, q+n1+1, q+n1])
    f = np.array(f); im4 = np.dstack([im, np.full(im.shape[:2], 255.)]).astype(np.float32); J = np.zeros((len(P), len(BONES))); J[:, j] = 1; return dict(k=k, v=P, f=f, ft=f.copy(), uv=uv, im=im4, j=J, s=s, up=np.full(len(f), up))
def headshell(V, th0, th1, nt, np_, add, front=None):                            # 머리를 감싸는 껍질: 각도마다 머리에서 가장 먼 곳 + 두께
    H = V[(DOM == B('head'))]; c = np.array([0, np.percentile(H[:, 1], 62), np.median(H[:, 2])]); d = H - c; r = np.linalg.norm(d, axis=1); u = d/np.maximum(r[:, None], 1e-6); T = np.linspace(th0, th1, nt); PH = np.linspace(-np.pi, np.pi, np_); out = []; uv = []
    for i, t in enumerate(T):
        for j, p in enumerate(PH):
            tt = t if front is None else t*front(p); q = np.array([np.sin(tt)*np.sin(p), np.cos(tt), np.sin(tt)*np.cos(p)]); k = u@q; w = r[k > .955]; R = (w.max() if len(w) else np.percentile(r, 70)) + add; out.append(c + q*R); uv.append([j/(np_-1), 1 - i/(nt-1)])
    P = np.array(out).reshape(nt, np_, 3)
    for _ in range(3):
        P[1:-1] = P[1:-1]*.5 + (P[:-2] + P[2:])*.25; Q = np.concatenate([P[:, -2:-1], P[:, :-1], P[:, 1:2]], 1); P[:, :-1] = Q[:, 1:-1]*.5 + (Q[:, :-2] + Q[:, 2:])*.25; P[:, -1] = P[:, 0]
    return P.reshape(-1, 3), np.array(uv), c
def ball(c, r, n=9, m=13):
    P = []; U = []
    for i in range(n):
        for j in range(m): t, p = np.pi*i/(n-1), 2*np.pi*j/(m-1); P.append(c + np.array(r)*[np.sin(t)*np.cos(p), np.cos(t), np.sin(t)*np.sin(p)]); U.append([j/(m-1), 1 - i/(n-1)])
    return np.array(P), np.array(U), n, m
def dress(name, V, parts, C, S, H, waist):
    pilot = name == 'pilot'; parts = [p for p in parts if p['k'] != 'hair']; top = C['uv'][C['ft'][C['up']]]; low = C['uv'][C['ft'][~C['up']]]
    C['im'] = flat(flat(C['im'], top, (205,205,205) if not pilot else (112,118,92), 1.15), low, (46,50,62) if not pilot else (100,106,82), 1.2); S['im'][..., :3] = S['im'][..., :3].mean(-1, keepdims=True)*.34
    if pilot: C['up'][:] = False
    # ---- 구명조끼 / 조종사 생존조끼: 윗옷 몸통을 부풀려서
    n = normals(C['v'], C['f']); jd = C['j'].argmax(1); tors = np.isin(jd, [B('spine'), B('chest'), B('clavL'), B('clavR')]) | ((jd == B('pelvis')) & (C['v'][:, 1] > waist - .75)); neck = V[SK['joints']['neck01____head']].mean(0); tors &= ~((np.abs(C['v'][:, 0]) > 1.62)); f = C['f'][tors[C['f']].all(1) & C['up']] if not pilot else C['f'][tors[C['f']].all(1)]
    us, inv = np.unique(f, return_inverse=True); P = C['v'][us]; N = normals(C['v'], C['f'])[us]; hh = P[:, 1]; fat = .22 + .10*np.clip((hh-waist)/1.2, 0, 1); P = P + N*fat[:, None]
    for _ in range(4):                                                           # 매끈하게
        A = np.zeros_like(P); c = np.zeros(len(P)); g = inv.reshape(-1, 4)
        for a, b in ((0,1),(1,2),(2,3),(3,0)): np.add.at(A, g[:, a], P[g[:, b]]); np.add.at(A, g[:, b], P[g[:, a]]); np.add.at(c, g[:, a], 1); np.add.at(c, g[:, b], 1)
        P = P*.5 + A/np.maximum(c, 1)[:, None]*.5
    cz = np.median(P[:, 2]); ang = np.arctan2(P[:, 0], P[:, 2]-cz); y0, y1 = P[:, 1].min(), P[:, 1].max(); g = inv.reshape(-1, 4); q = ang[g]; q = np.where(q - q[:, :1] > np.pi, q - 2*np.pi, np.where(q - q[:, :1] < -np.pi, q + 2*np.pi, q)); uu = q/(2*np.pi)*.94 + .5; vv = (P[:, 1][g]-y0)/(y1-y0); uv = np.clip(np.stack([uu, vv], -1).reshape(-1, 2), 0, 1); uv, ui = np.unique(np.round(uv, 5), axis=0, return_inverse=True)
    W = 512; im = np.full((W, W, 3), 214., np.float32); rng = np.random.default_rng(2); im *= 1 + rng.normal(0, .02, (W, W, 1)); X = lambda a: int((a/(2*np.pi)*.94 + .5)*W); Y = lambda v: int((1-v)*W)
    if pilot: im[:] = (92, 98, 76)
    for v in (.18, .36, .54, .72): cv2.line(im, (0, Y(v)), (W, Y(v)), tuple(float(x)*.72 for x in im[0, 0]), 2)      # 누빔
    im = cv2.GaussianBlur(im, (0, 0), .9)
    if not pilot:
        for v, h in ((.30, .055), (.62, .05)): cv2.rectangle(im, (0, Y(v+h)), (W, Y(v)), (232, 236, 238), -1); [cv2.line(im, (x, Y(v+h)), (x, Y(v)), (205, 210, 214), 1) for x in range(0, W, 7)]      # 반사 띠
        cv2.rectangle(im, (X(-.055), 0), (X(.055), W), (58, 60, 62), -1); cv2.rectangle(im, (X(.32), Y(.60)), (X(.70), Y(.40)), (120, 122, 124), 2); cv2.rectangle(im, (X(-.70), Y(.60)), (X(-.32), Y(.40)), (120, 122, 124), 2)
    else:
        for a in (-.55, .55): cv2.rectangle(im, (X(a-.10), 0), (X(a+.10), W), (52, 56, 46), -1)                                  # 하네스 끈
        for a in (-.95, -.25, .25, .95): cv2.rectangle(im, (X(a-.17), Y(.48)), (X(a+.17), Y(.16)), (74, 80, 62), -1); cv2.rectangle(im, (X(a-.17), Y(.48)), (X(a+.17), Y(.16)), (50, 54, 42), 2)
        cv2.rectangle(im, (0, Y(.56)), (W, Y(.51)), (48, 52, 42), -1); cv2.rectangle(im, (X(-.03), 0), (X(.03), W), (40, 42, 36), -1)
    J = C['j'][us]; parts.append(dict(k='vest', v=P, f=g, ft=ui.reshape(-1, 4), uv=uv, im=np.dstack([im, np.full((W, W), 255.)]).astype(np.float32), j=J, s=.42, up=np.full(len(g), not pilot)))
    # ---- 머리: 크래니얼 (정수리 껍질 + 귀덮개) + 고글
    hj = B('head'); fr = lambda p: 1 - .36*np.exp(-(p/.95)**4) + .10*np.exp(-((np.abs(p)-1.57)/.5)**2)
    P, uv, c = headshell(V, .02, 2.02 if not pilot else 2.16, 12, 29, .20 if not pilot else .30, fr if not pilot else (lambda p: 1 - .40*np.exp(-(p/.92)**4) + .06*np.exp(-((np.abs(p)-1.57)/.6)**2)))
    im = np.full((128, 256, 3), 216. if not pilot else 176., np.float32); 
    if not pilot: cv2.rectangle(im, (0, 78), (256, 92), (236, 240, 242), -1); cv2.rectangle(im, (118, 0), (138, 70), (190, 192, 194), -1)
    else: cv2.rectangle(im, (0, 0), (256, 26), (168, 170, 174), -1); cv2.line(im, (0, 60), (256, 60), (140, 142, 146), 2)
    parts.append(grid('helm', P, uv, im, hj, not pilot, .5, 12, 29))
    H0 = V[DOM == hj]; ex = np.percentile(np.abs(H0[:, 0]), 97); ear = c + np.array([0, -.28, -.10])
    for sgn in (-1, 1):
        P, uv, a, b = ball(ear + [sgn*(ex+.10), 0, 0], [.20, .46, .38]); parts.append(grid('helm', P, uv, np.full((16, 16, 3), 60. if not pilot else 150., np.float32), hj, False, .8, a, b))
    ey = V[SK['joints']['eye.L____head']].mean(0) if 'eye.L____head' in SK['joints'] else c + [0.3, -.2, .8]; zf = H0[(np.abs(H0[:, 1]-ey[1]) < .12)][:, 2].max()
    # 고글(갑판 요원) / 검은 바이저 + 산소마스크(조종사)
    yy = np.linspace(.34, -.34, 6) if not pilot else np.linspace(.50, -.36, 7); aa = np.linspace(-1.12, 1.12, 13); P = []; U = []
    for i, y in enumerate(yy):
        for k, a in enumerate(aa):
            R = ex*(1.04 if not pilot else 1.16); bul = (.12 if not pilot else .20)*np.cos(y/.5*1.2) ; z0 = zf - R*.86; P.append([np.sin(a)*(R+bul), ey[1] + y*(1 - .22*(a/1.12)**2) - (0 if pilot else 0), z0 + np.cos(a)*(R+bul)]); U.append([k/12, 1-i/(len(yy)-1)])
    im = np.zeros((64, 160, 3), np.float32); im[:] = (26, 28, 30); 
    if not pilot: cv2.rectangle(im, (12, 10), (148, 54), (70, 62, 48), -1); cv2.line(im, (30, 20), (120, 16), (150, 142, 120), 5)
    else: im[:] = (22, 22, 24); cv2.line(im, (40, 16), (120, 14), (120, 126, 134), 6)
    parts.append(grid('gog', np.array(P), np.array(U), cv2.GaussianBlur(im, (0, 0), 1.5), hj, False, .8, len(yy), 13))
    if pilot:
        m = np.array([0, ey[1] - .74, zf + .02]); P, uv, a, b = ball(m, [.44, .46, .42], 9, 15); parts.append(grid('helm', P, uv, np.full((16, 16, 3), 70., np.float32), hj, False, .8, a, b)); P, uv, a, b = ball(m + [0, -.55, .05], [.17, .5, .17]); parts.append(grid('helm', P, uv, np.full((16, 16, 3), 52., np.float32), hj, False, .8, a, b))
    return parts
M.DRESS = dress; M.TRIS['cloth'] = 1500
if __name__ == '__main__':
    R = [M.build(c) for c in CAST]
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'carrier', 'assets', 'crew.data.js')
    s = '/* tools/make_crew.py 가 만든 파일이에요. 원본: MakeHuman (makehumancommunity.org) 자료, CC0 */\nconst PEOPLE = ' + json.dumps(R, separators=(',', ':'), ensure_ascii=False) + ';\n'; open(out, 'w', encoding='utf-8').write(s); print('crew.data.js', len(s)//1024, 'KB')
