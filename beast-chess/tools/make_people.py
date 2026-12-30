#!/usr/bin/env python3
"""진짜 사람 모양 만들기 → city/people.data.js

MakeHuman(CC0) 몸·옷·머리 자료로 여러 사람을 만들고, 휴대폰에서 가볍게 돌도록 줄여서 한 파일로 묶어요.
사용:  python3 tools/make_people.py <makehuman 저장소>/makehuman/data <makehuman-data 묶음>/public/data
필요:  pip install numpy pillow opencv-python-headless meshoptimizer
게임을 고칠 때는 다시 만들 필요가 없어요 (결과 파일이 저장소에 있어요)."""
import sys, os, json, glob, base64, io
import warnings; warnings.filterwarnings('ignore')
import numpy as np, cv2
from PIL import Image
import meshoptimizer as mo, ctypes as ct
from meshoptimizer import simplifier as _s
z_, p_ = ct.c_size_t, ct.c_void_p; _f = _s.lib.meshopt_simplifyWithAttributes; _f.argtypes = [p_, p_, z_, p_, z_, z_, p_, z_, p_, z_, p_, z_, ct.c_float, ct.c_uint, p_]; _f.restype = z_      # 묶음에 빠진 형식 알려주기
MH, PK = sys.argv[1:3]; ONLY = sys.argv[3:]
OUT = os.path.join(os.path.dirname(__file__), '..', 'city', 'people.data.js')

# ---------- 몸 ----------
V0, UV, F, FT, grp = [], [], [], [], []; g = ''
for l in open(MH + '/3dobjs/base.obj'):
    a = l.split()
    if not a: continue
    if a[0] == 'v': V0.append([float(x) for x in a[1:4]])
    elif a[0] == 'vt': UV.append([float(x) for x in a[1:3]])
    elif a[0] == 'g': g = a[1]
    elif a[0] == 'f' and g == 'body': q = [p.split('/') for p in a[1:]]; F.append([int(p[0])-1 for p in q]); FT.append([int(p[1])-1 for p in q])
V0 = np.array(V0); UV = np.array(UV); F = np.array(F); FT = np.array(FT)
_t = {}
def target(name, w):
    if name not in _t:
        a = np.loadtxt(f'{MH}/targets/{name}.target', comments='#', ndmin=2).reshape(-1, 4); _t[name] = (a[:, 0].astype(int), a[:, 1:4])
    d = np.zeros_like(V0); i, o = _t[name]; d[i] = o*w; return d

# ---------- 뼈 23개로 묶기 ----------
BONES = ['pelvis','spine','chest','neck','head'] + [n+s for s in 'LR' for n in ['clav','uparm','loarm','hand','finger','thigh','shin','foot','toe']]
HEADJ = {'pelvis':'spine05____head','spine':'spine04____head','chest':'spine02____head','neck':'neck01____head','head':'head____head'}
for s in 'LR': HEADJ.update({f'clav{s}':f'clavicle.{s}____head', f'uparm{s}':f'upperarm01.{s}____head', f'loarm{s}':f'lowerarm01.{s}____head', f'hand{s}':f'wrist.{s}____head', f'finger{s}':f'finger3-1.{s}____head', f'thigh{s}':f'upperleg01.{s}____head', f'shin{s}':f'lowerleg01.{s}____head', f'foot{s}':f'foot.{s}____head', f'toe{s}':f'toe2-1.{s}____head'})
def bone(n):
    s = n[-1] if n[-2:] in ('.L', '.R') else ''; b = n[:-2] if s else n
    for k, v in [('pelvis','pelvis'),('root','pelvis'),('spine05','pelvis'),('spine04','spine'),('spine03','spine'),('spine0','chest'),('breast','chest'),('neck','neck')]:
        if b.startswith(k): return v
    for k, v in [('clavicle','clav'),('shoulder','clav'),('upperarm','uparm'),('lowerarm','loarm'),('wrist','hand'),('metacarpal','hand'),('finger','finger'),('upperleg','thigh'),('lowerleg','shin'),('foot','foot'),('toe','toe')]:
        if b.startswith(k): return v + s
    return 'head'
SK = json.load(open(MH + '/rigs/default.mhskel')); WJ = json.load(open(MH + '/rigs/default_weights.mhw'))['weights']
WT = np.zeros((len(V0), len(BONES)))
for n, l in WJ.items():
    a = np.array(l)
    if len(a): np.add.at(WT[:, BONES.index(bone(n))], a[:, 0].astype(int), a[:, 1])
WT[WT.sum(1) == 0, 4] = 1; WT /= WT.sum(1, keepdims=True); DOM = WT.argmax(1)

def proxy(kind, name):
    j = json.load(open(f'{PK}/proxies/{kind}/{name}/{name}.json')); m = j['metadata']; fs, ft = [], []; a = j['faces']; i = 0
    while i < len(a):
        t = a[i]; n = 4 if t & 1 else 3; i += 1; fs.append((a[i:i+n]*2)[:4] if n == 4 else a[i:i+3] + [a[i+2]]); i += n + (1 if t & 2 else 0)
        ft.append(a[i:i+n] if n == 4 else a[i:i+3] + [a[i+2]]); i += n
        if t & ~11: raise SystemExit(('모르는 면', name, t))
    return dict(f=np.array(fs), ft=np.array(ft), uv=np.array(j['uvs'][0]).reshape(-1, 2), ref=np.array(m['ref_vIdxs']), w=np.array(m['weights']), o=np.array(m['offsets']), dele=np.array(m['deleteVerts'] or [0]*len(V0)).astype(bool))
def tex(path, rgba=False): return np.array(Image.open(path).convert('RGBA')).astype(np.float32)
def pic(kind, name, tag='diff'): q = glob.glob(f'{PK}/proxies/{kind}/{name}/textures/*{tag}*.png') or glob.glob(f'{PK}/proxies/{kind}/{name}/textures/*.png'); return tex(sorted(q)[0])

# ---------- 누구를 만들까 ----------
A = 'averagemuscle'; N = 'averageweight'
def who(sex, ages, muscle=A, weight=N, tall=0, ideal=.5, extra=None):
    V = V0.copy()
    for age, w in ages.items():
        V += target(f'macrodetails/asian-{sex}-{age}', w) + target(f'macrodetails/universal-{sex}-{age}-{muscle}-{weight}', w)
        if tall and age != "baby": V += target(f'macrodetails/height/{sex}-{age}-{muscle}-{weight}-{"max" if tall > 0 else "min"}height', w*abs(tall))
        if ideal and age in ("young", "child"): V += target(f'macrodetails/proportions/{sex}-{age}-{muscle}-{weight}-{"ideal" if ideal > 0 else "uncommon"}proportions', w*abs(ideal))
    for k, w in (extra or {}).items(): V += target(k, w)
    kid = 'child' in ages; SM = {'mouth-corner-puller':.42, 'eyebrows-left-inner-up':.55, 'eyebrows-right-inner-up':.55}      # 살짝 웃는 얼굴
    for k, w in SM.items():
        if w: V += target('expression/units/asian/' + k, w)
    for s in 'lr': V += target(f'eyes/{s}-eye-height2-incr', .45) + target(f'eyes/{s}-eye-scale-incr', .5 if kid else .25)
    return V
BLACK = (40, 33, 30); GRAY = (118, 116, 114)
#      이름      몸                                                             피부                 옷                     신발      머리          머리색  윗옷 색들
TOPS = [[.86,.86,.84],[.16,.22,.38],[.62,.13,.12],[.13,.14,.15],[.28,.40,.30],[.85,.66,.22],[.46,.60,.78]]
CAST = [
 ('student', dict(sex='male', ages={'young':1}, tall=.15, extra={'head/head-oval':.6}),                  'young_asian_male',   'male_casualsuit02', 'shoes05', 'short02', BLACK, TOPS),
 ('worker',  dict(sex='male', ages={'young':1}, muscle='maxmuscle', tall=.3, ideal=.2, extra={'head/head-rectangular':.7}), 'middleage_asian_male', 'male_casualsuit06', 'shoes06', 'short04', BLACK, TOPS),
 ('office',  dict(sex='male', ages={'young':.7,'old':.3}, tall=.2, extra={'head/head-oval':.4}),         'middleage_asian_male', 'male_elegantsuit01', 'shoes03', 'short04', BLACK, [[1.6,1.6,1.7],[1.3,1.6,2.5],[2.6,2.5,2.4]]),
 ('jacket',  dict(sex='male', ages={'young':.85,'old':.15}, tall=.25, extra={'head/head-diamond':.5}),    'young_asian_male',   'male_casualsuit05', 'shoes01', 'short01', BLACK, [[1,1,1],[1.5,1.15,.8],[.75,.8,1.2],[.6,.6,.6]]),
 ('grandpa', dict(sex='male', ages={'young':.25,'old':.75}, tall=.1, extra={'head/head-square':.3}),    'old_asian_male',     'male_casualsuit03', 'shoes04', 'short02', GRAY, [[1,1,1],[.8,1.2,1.6],[1.5,1.5,1.3]]),
 ('dad',     dict(sex='male', ages={'young':.65,'old':.35}, weight='maxweight', tall=.35, ideal=0, extra={'head/head-round':.6}), 'middleage_asian_male', 'male_casualsuit04', 'shoes02', 'short01', BLACK, TOPS),
 ('girl20',  dict(sex='female', ages={'young':1}, tall=.1, extra={'head/head-oval':.6}),                  'young_asian_female', 'female_casualsuit01', 'shoes05', 'ponytail01', (48, 36, 31), TOPS),
 ('lady',    dict(sex='female', ages={'young':.85,'old':.15}, tall=.1, extra={'head/head-oval':.4}),      'young_asian_female', 'female_elegantsuit01', 'shoes03', 'bob01', BLACK, [[1,1,1],[1.5,1.5,1.6],[1.2,.9,.8]]),
 ('long',    dict(sex='female', ages={'young':1}, tall=.25, extra={'head/head-invertedtriangular':.4}),   'young_asian_female', 'male_casualsuit05', 'shoes06', 'long01', (46, 34, 29), [[1.7,1.25,.95],[1.3,1.3,1.4],[1.6,.8,.8]]),
 ('grandma', dict(sex='female', ages={'young':.25,'old':.75}, tall=0, ideal=0, extra={'head/head-round':.4}), 'old_asian_female', 'male_casualsuit03', 'shoes01', 'bob02', GRAY, [[1.3,.9,1.2],[1,1,1],[1.2,1.3,.9]]),
 ('boy',     dict(sex='male', ages={'child':.72,'baby':.28}, extra={'head/head-round':.4}),               'young_asian_male',   'male_casualsuit04', 'shoes06', 'short02', BLACK, TOPS),
 ('boy2',    dict(sex='male', ages={'child':.9,'baby':.1}, extra={'head/head-oval':.3}),                  'young_asian_male',   'male_casualsuit02', 'shoes05', 'short01', BLACK, TOPS),
 ('girl',    dict(sex='female', ages={'child':.72,'baby':.28}, extra={'head/head-round':.4}),             'young_asian_female', 'female_casualsuit01', 'shoes05', 'ponytail01', BLACK, [[.90,.52,.60],[.95,.80,.35],[.86,.86,.84],[.55,.70,.88]]),
 ('girl2',   dict(sex='female', ages={'child':.9,'baby':.1}, extra={'head/head-oval':.4}),                'young_asian_female', 'male_casualsuit02', 'shoes05', 'bob02', BLACK, [[.90,.52,.60],[.60,.50,.78],[.86,.86,.84],[.40,.66,.60]]),
]
TRIS = dict(skin=1500, eyes=60, brow=110, hair=1600, cloth=1700, shoe=360, vest=760, helm=520, gog=140)
LOWT = dict(skin=520, eyes=30, brow=0, hair=950, cloth=800, shoe=120, vest=200, helm=130, gog=40); DRESS = None      # DRESS: 옷을 더 입히는 함수 (make_crew.py가 써요)

def islands(ft):                                                                 # 무늬 그림에서 서로 붙은 조각끼리 묶기
    p = np.arange(ft.max()+1)
    def find(a):
        while p[a] != a: p[a] = p[p[a]]; a = p[a]
        return a
    for q in ft:
        r = find(q[0])
        for b in q[1:]:
            s = find(b)
            if s != r: p[s] = r
    return np.array([find(q[0]) for q in ft])
def tris(f): return np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]][f[:, 2] != f[:, 3]]])
def normals(V, f):
    t = tris(f); n = np.cross(V[t[:, 1]]-V[t[:, 0]], V[t[:, 2]]-V[t[:, 0]]); o = np.zeros_like(V); [np.add.at(o, t[:, k], n) for k in range(3)]; return o/np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-9)
def recolor(im, col):                                                            # 머리카락: 결은 그대로, 색만
    a = im[..., 3:]/255; l = im[..., :3].mean(-1, keepdims=True); m = (l*a).sum()/max(a.sum(), 1); return np.concatenate([np.clip((l/m)**1.25*np.array(col, np.float32), 0, 255), im[..., 3:]], -1)
def plain(im, uvmask):                                                           # 티셔츠: 그림을 지우고 회색으로 (색은 게임에서)
    rgb = im[..., :3].astype(np.uint8); hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV); bad = ((hsv[..., 0] < 32) & (hsv[..., 1] > 45) & uvmask).astype(np.uint8); bad = cv2.dilate(bad, np.ones((5, 5), np.uint8)); cs, _ = cv2.findContours(bad, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    for c in cs:                                                                 # 가슴 그림은 둘레까지 통째로
        x, y, w, h = cv2.boundingRect(c)
        if 14 < w < 110 and 14 < h < 110 and .4 < w/h < 2.5: cv2.circle(bad, (x+w//2, y+h//2), int(max(w, h)*.72), 1, -1)
    fix = cv2.inpaint(rgb, bad, 5, cv2.INPAINT_TELEA).astype(np.float32)
    l = fix.mean(-1); med = np.median(l[uvmask]); l = np.clip((l/med)**1.15*205, 0, 255); im = im.copy(); im[uvmask, :3] = l[uvmask, None]; return im

def covered(V, cl):                                                              # 옷이 바로 바깥을 덮고 있는 살 (옷 끝자락 둘레는 남겨요)
    n = normals(V, F); pts = np.concatenate([np.concatenate([P['v'], P['v'][P['f']].mean(1), (P['v'][P['f'][:, 0]]+P['v'][P['f'][:, 1]])/2]) for P in cl]); t = cv2.flann_Index(pts.astype(np.float32), dict(algorithm=1, trees=1)); i, d = t.knnSearch(V.astype(np.float32), 6, params=dict(checks=64)); v = pts[i] - V[:, None]; c = ((np.sqrt(np.maximum(d, 0)) < .32) & ((v*n[:, None]).sum(-1) > -.12)).sum(1) >= 3
    for _ in range(2):                                                           # 가장자리에서 두 줄은 남기기
        b = np.zeros(len(V), bool); f = ~c[F].all(1); b[np.unique(F[f])] = True; c = c & ~b
    return c

def build(spec):
    name, body, skin, cl, sh, hr, hcol, tints = spec; V = who(**body); parts = []; print('·', name, end=' ', flush=True)
    top = V[SK['joints']['neck01____head']].mean(0); waist = V[SK['joints']['spine05____head']].mean(0)[1]
    ratio = lambda ref: np.ptp(V[np.unique(ref)], axis=0)/np.maximum(np.ptp(V0[np.unique(ref)], axis=0), 1e-6)
    def fit(kind, nm):
        P = proxy(kind, nm); r = np.clip(ratio(P['ref']), .5, 1.6); P['v'] = (V[P['ref']]*P['w'][..., None]).sum(1) + P['o']*r; w = (WT[P['ref']]*np.clip(P['w'], 0, None)[..., None]).sum(1); P['j'] = w/np.maximum(w.sum(1, keepdims=True), 1e-9); return P
    C, S, H, E = fit('clothes', cl), fit('clothes', sh), fit('hair', hr), fit('eyes', 'Low-Poly'); B = fit('eyebrows', 'eyebrow001' if body['sex'] == 'male' else 'eyebrow002')
    hide = C['dele'] | S['dele']; nm = np.array(BONES)[DOM]; low = np.isin(nm, ['pelvis','spine','thighL','thighR']) | (np.isin(nm, ['chest','clavL','clavR']) & (V[:, 1] < top[1] - .75*(top[1]-waist)/4.6))
    if cl == 'female_elegantsuit01': ky, hy = V[SK['joints']['lowerleg01.L____head']].mean(0)[1], V[SK['joints']['upperleg01.L____head']].mean(0)[1]; leg = np.isin(nm, ['thighL','thighR','shinL','shinR']) & (V[:, 1] < ky + .42*(hy-ky)); low &= ~leg; hide &= ~leg | S['dele']      # 치마 아래로 보이는 무릎
    cov = covered(V, [C, S]); keep = ~(hide | low)[F].any(1) & ~cov[F].all(1)      # 옷 속은 아예 안 만들어요
    # 입속·눈구멍처럼 안 보이는 곳 빼기
    hd = np.isin(nm, ['head']); face = F[keep]; 
    parts.append(dict(k='skin', v=V, f=face, ft=FT[keep], uv=UV, j=WT, im=tex(glob.glob(f'{PK}/skins/{skin}/textures/*.png')[0]), s=1.))
    H['j'][:] = 0; H['j'][:, 4] = 1
    if hr in ('long01', 'ponytail01'): k = np.clip((V[SK['joints']['head____head']].mean(0)[1] - H['v'][:, 1])/1.2, 0, 1)*.75; H['j'][:, 4] = 1-k; H['j'][:, 2] = k
    him = recolor(pic('hair', hr), hcol); bim = recolor(pic('eyebrows', 'eyebrow001' if body['sex'] == 'male' else 'eyebrow002', ''), [c*.55 for c in hcol])
    cim = pic('clothes', cl); cim[..., 3] = 255; sk = 'old' in skin; parts[0]['im'][..., :3] *= [.97, 1.10, 1.16] if sk else [1.02, 1.03, 1.03]; sim = pic('clothes', sh); sim[..., 3] = 255
    for P, k, im, s in [(E, 'eyes', tex(f'{PK}/proxies/eyes/Low-Poly/textures/brown_eye.png'), .16), (B, 'brow', bim, .3), (H, 'hair', him, .5), (C, 'cloth', cim, .6), (S, 'shoe', sim, .3)]: P.update(k=k, im=im, s=s); parts.append(P)
    parts[1]['im'][..., 3] = 255; parts[0]['im'][..., 3] = 255
    # 윗옷 표시(색을 바꿀 곳)
    isl = islands(C['ft']); up = np.zeros(len(C['f']), bool)
    for i in np.unique(isl): q = isl == i; up[q] = C['v'][C['f'][q]].mean((0, 1))[1] > waist
    if cl == 'male_elegantsuit01': up[:] = True
    C['up'] = up
    if cl in ('male_casualsuit02','male_casualsuit04','male_casualsuit06','female_casualsuit01'):
        m = np.zeros(cim.shape[:2], np.uint8); [cv2.fillConvexPoly(m, np.round(np.c_[C['uv'][q][:, 0], 1-C['uv'][q][:, 1]]*512).astype(np.int32), 1) for q in C['ft'][up]]; C['im'] = plain(cim, cv2.dilate(m, np.ones((5, 5), np.uint8)).astype(bool))
    if DRESS: parts = DRESS(name, V, parts, C, S, H, waist)
    # ---------- 무늬 조각들을 512 그림 한 장에 ----------
    rects = []
    for p in parts:
        p['isl'] = islands(p['ft'])
        for i in np.unique(p['isl']):
            q = p['isl'] == i; u = p['uv'][p['ft'][q]].reshape(-1, 2)*[1, -1] + [0, 1]; a, b = u.min(0)*512, u.max(0)*512; s = p['s']
            if p['k'] == 'skin' and not np.isin(DOM[p['f'][q]], [4]).any(): s = .45
            if p['k'] == 'skin' and np.isin(DOM[p['f'][q]], [4]).any() and (b-a).max() < 90: s = .12      # 입속
            rects.append([p, i, a, b, s])
    def pack(z):
        R = [(int(np.ceil((b-a)[0]*(s if s == 1 else s*z)))+6, int(np.ceil((b-a)[1]*(s if s == 1 else s*z)))+6, n) for n, (p, i, a, b, s) in enumerate(rects)]; R.sort(key=lambda r: -r[1]); sky = np.zeros(512, int); pos = {}
        for w, h, n in R:
            if w > 512: return None
            best = min(range(0, 512-w+1), key=lambda x: (sky[x:x+w].max(), x)); y = sky[best:best+w].max()
            if y+h > 512: return None
            sky[best:best+w] = y+h; pos[n] = (best, y, w, h)
        return pos
    z = 1.5
    while (pos := pack(z)) is None: z *= .95
    atlas = np.zeros((512, 512, 4), np.float32); atlas[..., :3] = 90
    for n, (p, i, a, b, s) in enumerate(rects):
        x, y, w, h = pos[n]; k = s if s == 1 else s*z; src = p['im']; big = cv2.GaussianBlur(src, (0, 0), .45/k) if k < .75 else src      # 줄일 때 자글거리지 않게
        mx, my = np.meshgrid((np.arange(w)-3+.5)/k + a[0] - .5, (np.arange(h)-3+.5)/k + a[1] - .5); atlas[y:y+h, x:x+w] = cv2.remap(big, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        q = p['isl'] == i; vt = np.unique(p['ft'][q]); p.setdefault('nuv', np.zeros((len(p['uv']), 2))); p['nuv'][vt] = ((p['uv'][vt]*[1, -1] + [0, 1])*512 - a)*k + [x+3, y+3]
    # 투명한 곳에도 머리색을 깔아 테두리가 하얗게 뜨지 않게
    # ---------- 점 합치고 줄이기 ----------
    ground = S['v'][:, 1].min(); D = dict(p=[], n=[], u=[], m=[], j=[]); I0, I1, rng = [], [], []; base = 0
    for p in parts:
        n = normals(p['v'], p['f'] if p['k'] != 'skin' else F); up = p.get('up', np.zeros(len(p['f']), bool)); f4 = np.stack([p['f'], p['ft']], -1).reshape(-1, 4, 2); t = np.concatenate([f4[:, [0, 1, 2]], f4[:, [0, 2, 3]][p['f'][:, 2] != p['f'][:, 3]]]); tu = np.concatenate([up, up[p['f'][:, 2] != p['f'][:, 3]]])
        key = np.concatenate([t.reshape(-1, 2), np.repeat(tu, 3)[:, None]], 1); uq, inv = np.unique(key, axis=0, return_inverse=True); idx = inv.reshape(-1).astype(np.uint32); pv = p['v'][uq[:, 0]].astype(np.float32); pn = n[uq[:, 0]].astype(np.float32); pu = (p['nuv'][uq[:, 1]]/512).astype(np.float32); at = np.concatenate([pn, pu*4], 1).astype(np.float32)
        def simp(idx, want, uw=.6):
            if len(idx) <= want*3: return idx
            d = np.zeros(len(idx), np.uint32); k = mo.simplify_with_attributes(d, idx, pv, at, np.array([.35, .35, .35, uw, uw], np.float32), target_index_count=want*3, target_error=1.); return d[:k]
        a = simp(idx, TRIS[p['k']]); lo = LOWT[p['k']]; b = simp(a, lo, .6 if p['k'] == 'hair' else 1.5) if lo else a[:0]
        us = np.unique(a); re = np.zeros(len(uq), np.uint32); re[us] = np.arange(len(us)); a = mo_cache(re[a], len(us)); b = re[b]; rng.append([p['k'], sum(map(len, I0)), len(a)]); I0.append(a+base); I1.append(b+base); base += len(us)
        D['p'].append(pv[us]); D['n'].append(pn[us]); D['u'].append(pu[us]); D['m'].append(uq[us, 2]*255); D['j'].append(p['j'][uq[us, 0]])
    P, Nn, U, M, J = [np.concatenate(D[k]) for k in 'pnumj']; P = (P - [0, ground, 0])/10; joints = np.array([(V[SK['joints'][HEADJ[b]]].mean(0) - [0, ground, 0])/10 for b in BONES]); ji = np.argsort(-J, axis=1)[:, :3]; jw = np.take_along_axis(J, ji, 1); jw = np.round(jw/jw.sum(1, keepdims=True)*255); jw[:, 0] = 255 - jw[:, 1:].sum(1)
    i0, i1 = np.concatenate(I0), np.concatenate(I1); sc = float(np.abs(P).max()); raw = b''.join(x.tobytes() for x in [i0.astype('<u2'), i1.astype('<u2'), np.round(P/sc*32767).astype('<i2'), np.round(np.clip(U, 0, 1)*65535).astype('<u2'), np.round(Nn*127).astype('i1'), M.astype('u1'), ji.astype('u1'), jw.astype('u1')])
    im = Image.fromarray(np.clip(atlas, 0, 255).astype(np.uint8), 'RGBA'); f = io.BytesIO(); im.save(f, 'WEBP', quality=80, method=6, alpha_quality=70, exact=True)
    print(f'키 {P[:,1].max():.2f}m  점 {len(P)}  면 {len(i0)//3}/{len(i1)//3}  모양 {len(raw)//1024}KB  그림 {len(f.getvalue())//1024}KB  z={z:.2f}')
    return dict(n=name, kid=int(P[:, 1].max() < 1.45), h=round(float(P[:, 1].max()), 3), nv=len(P), i0=len(i0), i1=len(i1), sc=round(sc, 5), j=[[round(float(c), 4) for c in q] for q in joints], parts=rng, tint=tints, b=base64.b64encode(raw).decode(), t='data:image/webp;base64,' + base64.b64encode(f.getvalue()).decode())
def mo_cache(i, n): d = np.zeros_like(i); mo.optimize_vertex_cache(d, i, vertex_count=n); return d

if __name__ == '__main__':
    R = [build(c) for c in CAST if not ONLY or c[0] in ONLY]
    s = '/* tools/make_people.py 가 만든 파일이에요. 원본: MakeHuman (makehumancommunity.org) 자료, CC0 */\nconst PEOPLE = ' + json.dumps(R, separators=(',', ':'), ensure_ascii=False) + ';\n'; open(OUT, 'w', encoding='utf-8').write(s); print('people.data.js', len(s)//1024, 'KB')
