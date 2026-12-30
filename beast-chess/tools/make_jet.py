#!/usr/bin/env python3
"""F/A-18C 모양 만들기 → carrier/assets/jet.bin + paint.jpg
원본: FableFlight (https://github.com/FableFlightTeam/FableFlight, MIT License, Copyright (c) 2026 Rolandjg)의 assets/fa18.bin.gz, fa18_paint.jpg
사용: python3 -I tools/make_jet.py fa18.bin.gz fa18_paint.jpg   (필요: numpy pillow trimesh embreex meshoptimizer)
주름진 틈의 그늘(AO)을 미리 계산하고, 날개를 접히는 곳에서 자르고, 숫자를 줄여 담아요. 결과가 저장소에 있으니 다시 만들 필요는 없어요."""
import sys, os, gzip, struct, json
import numpy as np, trimesh, ctypes as ct
from PIL import Image
import meshoptimizer as mo
from meshoptimizer import simplifier as _s
Image.MAX_IMAGE_PIXELS = None
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'carrier', 'assets'); FOLD = 3.475
b = gzip.open(sys.argv[1]).read(); at = 8; n, = struct.unpack_from('<I', b, at); at += 4; P = {}
for _ in range(n):
    l, = struct.unpack_from('<I', b, at); at += 4; nm = b[at:at+l].decode(); at += l; f = struct.unpack_from('<7f', b, at); at += 28
    nv, = struct.unpack_from('<I', b, at); at += 4; v = np.frombuffer(b, '<f4', nv*13, at).reshape(nv, 13).copy(); at += nv*52
    ni, = struct.unpack_from('<I', b, at); at += 4; ix = np.frombuffer(b, '<u4', ni, at).reshape(-1, 3).astype(int); at += ni*4
    P[nm] = dict(piv=f[:3], ax=f[3:6], ang=f[6], v=v, f=ix)
P.pop('afterburner')
# ---- 재질표: [r,g,b, 거칠기, 금속, 종류]  종류 0 그냥 1 칠(그림) 2 유리 3 불빛 4 노즐속
PAL, KEY = [], {}
def mat(r):
    k = tuple(round(float(x), 4) for x in (r[9], r[10], r[12]) ) + (() if r[9] == 15 and r[10] == 17 else tuple(round(float(x), 3) for x in r[6:9]))
    if k not in KEY:
        g, pat, ex = int(r[9]), int(r[10]), int(r[12]); c = [float(x) for x in r[6:9]]
        ro, me, kd = {15:(.62,.0,0), 10:(.9,0,0), 11:(.48,.85,0), 7:(.05,0,2), 0:(.45,0,0), 3:(.32,.9,0), 4:(.88,0,0), 8:(.4,0,3)}[g]
        if g == 15 and pat == 17: kd = 1; c = [.2,.23,.26]
        if g == 11 and ex: kd = 4
        if g == 3 and ex == 1: ro = .12
        KEY[k] = len(PAL); PAL.append([round(x, 3) for x in c] + [ro, me, kd])
    return KEY[k]
for p in P.values(): p['m'] = np.array([mat(r) for r in p['v']]); p['p'] = p['v'][:, :3].astype(float); p['n'] = p['v'][:, 3:6].astype(float)
# ---- 그늘
allv = np.concatenate([p['p'] for k, p in P.items() if k != 'canopy']); o = 0; fs = []
for k, p in P.items():
    if k != 'canopy': fs.append(p['f'] + o); o += len(p['p'])
M = trimesh.Trimesh(allv, np.concatenate(fs), process=False); R = trimesh.ray.ray_pyembree.RayMeshIntersector(M); rng = np.random.default_rng(3); K = 40
for k, p in P.items():
    N = p['n']/np.maximum(np.linalg.norm(p['n'], axis=1, keepdims=True), 1e-9); d = rng.normal(size=(len(N), K, 3)); d /= np.linalg.norm(d, axis=2, keepdims=True); d = d*.98 + N[:, None]; d /= np.linalg.norm(d, axis=2, keepdims=True)
    org = (p['p'][:, None] + N[:, None]*.012).repeat(K, 1).reshape(-1, 3); loc, ri, _ = R.intersects_location(org, d.reshape(-1, 3), multiple_hits=False); hit = np.zeros(len(org)); hit[ri] = np.clip(1 - np.linalg.norm(loc - org[ri], axis=1)/2.2, 0, 1)**.6
    p['ao'] = np.clip(1 - hit.reshape(-1, K).mean(1), 0, 1)
# ---- 날개를 접는 선에서 자르기
def cut(p, s, keep_out):
    x0 = FOLD; V = {k: list(p[k]) for k in ('p', 'n', 'm', 'ao')}; out = []; D = p['p'][:, 0]*s - x0; D = D if keep_out else -D; memo = {}
    def mid(a, b):
        k = (min(a, b), max(a, b))
        if k not in memo:
            t = D[a]/(D[a]-D[b]); memo[k] = len(V['p'])
            for q in ('p', 'n', 'ao'): V[q].append(p[q][a]*(1-t) + p[q][b]*t)
            V['m'].append(p['m'][a])
        return memo[k]
    for t in p['f']:
        i = [k for k in t if D[k] >= 0]
        if len(i) == 3: out.append(list(t)); continue
        if not i: continue
        poly = []
        for a, c in zip(t, np.roll(t, -1)):
            if D[a] >= 0: poly.append(a)
            if (D[a] >= 0) != (D[c] >= 0): poly.append(mid(a, c))
        out += [[poly[0], poly[j], poly[j+1]] for j in range(1, len(poly)-1)]
    return dict(p, p=np.array(V['p']), n=np.array(V['n']), m=np.array(V['m']), ao=np.array(V['ao']), f=np.array(out))
def cap(p, s):                                                                  # 잘린 자리 막기 (접힌 날개의 속: 어두운 구조물)
    q = p['p']; e = np.abs(q[:, 0]*s - FOLD) < 1e-4; pts = q[e]; a = pts[:, 2]; o = np.argsort(a); g = pts[o]; z = np.linspace(g[0, 2], g[-1, 2], 24); up = []; dn = []
    for i in range(23):
        w = g[(g[:, 2] >= z[i]-.02) & (g[:, 2] <= z[i+1]+.02)]
        if len(w): up.append([s*FOLD, w[:, 1].max(), (z[i]+z[i+1])/2]); dn.append([s*FOLD, w[:, 1].min(), (z[i]+z[i+1])/2])
    n = len(up); V = np.array(up + dn); F = []
    for i in range(n-1): F += [[i, i+1, n+i], [n+i, i+1, n+i+1]]
    return V, np.array(F), n
W = {}
for s, L in ((-1, 'left'), (1, 'right')):
    for nm in ('wing', 'le flap'):
        p = P.pop(f'{L} {nm}'); W[f'{L} {nm} in'], W[f'{L} {nm} out'] = cut(p, s, False), cut(p, s, True)
P.update(W)
def tidy(p):
    u, inv = np.unique(p['f'].reshape(-1), return_inverse=True); return dict(p, p=p['p'][u], n=p['n'][u], m=p['m'][u], ao=p['ao'][u], f=inv.reshape(-1, 3))
def join(names):
    o = 0; r = {k: [] for k in ('p', 'n', 'm', 'ao', 'f')}
    for x in names:
        p = P.pop(x)
        for k in ('p', 'n', 'm', 'ao'): r[k].append(p[k])
        r['f'].append(p['f'] + o); o += len(p['p'])
    return dict({k: np.concatenate(v) for k, v in r.items()}, piv=(0,0,0), ax=(1,0,0), ang=0.)
import copy; P0 = copy.deepcopy(P)
G = {'body': ['radome','nose section','fuselage','tail cone','spine','left intake','right intake','left lex','right lex','left nozzle','right nozzle','left fin','right fin','tail light']}
for L in ('left', 'right'): G[f'{L} wing'] = [f'{L} wing in']; G[f'{L} tip'] = [f'{L} wing out', f'{L} tip rail', f'{L} sidewinder', f'{L} nav light']
R2 = {k: join(v) for k, v in G.items()}; R2.update(P)
R2['frame'] = R2.pop('canopy frame')
for w in ('nose wheel', 'left main wheel', 'right main wheel'):                 # 바퀴는 조금 간단히
    p = tidy(R2[w]); f = p['f'].astype(np.uint32).reshape(-1); d = np.zeros_like(f); tgt = len(f)*2//5//3*3; c = mo.simplify(d, f, p['p'].astype(np.float32), target_index_count=tgt, target_error=.02); R2[w] = dict(p, f=d[:c].reshape(-1, 3).astype(int))
SC = 3500.
def pack(D):
    head, bod = [], b''
    for k, p in D.items():
        p = tidy(p); q = np.round(p['p']*SC).astype('<i2'); nn = np.round(p['n']/np.maximum(np.linalg.norm(p['n'], axis=1, keepdims=True), 1e-9)*127).astype('i1'); a = np.round(p['ao']*255).astype('u1'); m = p['m'].astype('u1')
        rec = np.concatenate([q.view('u1').reshape(len(q), 6), nn.view('u1'), a[:, None], m[:, None]], 1); u, inv = np.unique(rec, axis=0, return_inverse=True); f = inv.reshape(-1)[p['f']]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
        fi = mo.optimize_vertex_cache if False else None; order = np.full(len(u), -1); c = 0; seq = f.reshape(-1); first = np.sort(np.unique(seq, return_index=True)[1]); order[seq[first]] = np.arange(len(first)); f = order[f]; u = u[seq[first]]
        assert len(u) < 65536; dif = np.diff(f.reshape(-1), prepend=0).astype('<i2').astype('<u2')
        q = u[:, :6].copy().view('<i2').astype(int); dq = np.diff(q, axis=0, prepend=np.zeros((1, 3), int)).astype('<i2')
        head.append([k, [round(x, 4) for x in p['piv']], [round(x, 4) for x in p['ax']], round(p['ang'], 4), len(u), len(f)*3])
        for ch in range(3): w = dq[:, ch].astype('<u2'); bod += (w & 255).astype('u1').tobytes() + (w >> 8).astype('u1').tobytes()
        for ch in range(6, 11): bod += u[:, ch].tobytes()
        bod += (dif & 255).astype('u1').tobytes() + (dif >> 8).astype('u1').tobytes()
    return head, bod
# ---- 갑판에 세워 둘 가벼운 비행기 (날개 접은 모습)
def lod(tris):
    D = copy.deepcopy(P0); [D.pop(k, 0) for k in ('left nose door',)]; vs = {k: [] for k in ('p', 'n', 'm', 'ao')}; fs = []; o = 0
    for k, p in D.items():
        q, nn = p['p'].copy(), p['n'].copy()
        if k in ('left aileron','right aileron') or ' out' in k or 'tip rail' in k or 'sidewinder' in k or 'nav light' in k:
            s = -1 if k.startswith('left') else 1; a = np.radians(96)*s; c, z = np.cos(a), np.sin(a); T = np.array([[c, -z, 0], [z, c, 0], [0, 0, 1]]); pv = np.array([s*FOLD, .05, 0]); q = (q-pv)@T.T + pv; nn = nn@T.T
        if k.endswith('flap in') : pass
        for a_, x in zip(('p', 'n', 'm', 'ao'), (q, nn, p['m'], p['ao'])): vs[a_].append(x)
        fs.append(p['f']+o); o += len(q)
    p = tidy(dict({k: np.concatenate(v) for k, v in vs.items()}, f=np.concatenate(fs))); f = p['f'].astype(np.uint32).reshape(-1); 
    # 같은 자리·같은 재질의 점을 합쳐서 줄이기
    key = np.concatenate([np.round(p['p']*400).astype(int), p['m'][:, None]], 1); u, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); f = inv.reshape(-1)[f].astype(np.uint32); pp = p['p'][first].astype(np.float32); d = np.zeros_like(f)
    c = mo.simplify_sloppy(d, f, pp, target_index_count=tris*3, target_error=1.) if tris < 1500 else mo.simplify(d, f, pp, target_index_count=tris*3, target_error=.06, options=0); f = d[:c].reshape(-1, 3).astype(int)
    P_, ff = pp[f].reshape(-1, 3), np.arange(len(f)*3).reshape(-1, 3); fn = np.cross(P_[1::3]-P_[0::3], P_[2::3]-P_[0::3]); fl = np.linalg.norm(fn, axis=1, keepdims=True); fu = fn/np.maximum(fl, 1e-12); vn = np.zeros((len(pp), 3)); [np.add.at(vn, f[:, j], fn) for j in range(3)]
    # 35도 넘게 꺾이면 날카롭게
    N_ = np.zeros_like(P_)
    vu = vn/np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-12)
    for j in range(3): a = vu[f[:, j]]; ok = (a*fu).sum(1, keepdims=True) > .72; N_[j::3] = np.where(ok, a, fu)
    return dict(p=P_, n=N_, m=p['m'][first][f].reshape(-1), ao=p['ao'][first][f].reshape(-1), f=ff, piv=(0,0,0), ax=(1,0,0), ang=0.)
R2['park'] = lod(9000); R2['park2'] = lod(1200)
h, bod = pack(R2); hj = json.dumps(dict(pal=PAL, parts=h, sc=SC), separators=(',', ':')).encode(); raw = struct.pack('<I', len(hj)) + hj + bod
open(OUT + '/jet.bin', 'wb').write(gzip.compress(raw, 9)); print('jet.bin', len(raw), os.path.getsize(OUT + '/jet.bin'), sum(x[5]//3 for x in h), 'tris'); [print(x[0], x[4], x[5]//3, end=' | ') for x in h]
im = Image.open(sys.argv[2]).convert('RGB'); im = im.resize((4096, 1536), Image.LANCZOS); im.save(OUT + '/paint.jpg', quality=80, optimize=True, progressive=True); print('\npaint', os.path.getsize(OUT + '/paint.jpg')); print(len(PAL), 'materials')
