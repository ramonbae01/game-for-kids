#!/usr/bin/env python3
"""비스트 챌린지 체스 - 집 PC용 서버 (설치할 것 없음, 파이썬 3만 있으면 됨)

    python3 server.py          # 기본 8000번 포트
    python3 server.py 8080     # 다른 포트

같은 와이파이에 연결된 폰/태블릿에서 화면에 나오는 주소로 접속하세요.
"""
import json
import os
import hashlib
import random
import secrets
import re
import socket
import sys
import threading
import time
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))
LOCK = threading.Lock()
ROOMS = {}
SEEN = {}
USERS_FILE = os.path.join(ROOT, 'users.json')   # 게임 아이디 · 친구 목록 (PC에 저장)
try:
    USERS = json.load(open(USERS_FILE, encoding='utf-8'))
except (OSError, ValueError):
    USERS = {}
USEEN = {}      # 아이디별 마지막 접속 시각
CHS = {}        # 결투 신청
CH_IN = {}      # 받는 사람 아이디 → 신청 id
CH_OUT = {}     # 보낸 사람 아이디 → 신청 id
IMGS = {}       # 사진 말
CR_ROOMS = {}   # 치킨런 여럿이 달리기 방
CR_STATE = {}   # (방, pid) → 위치
CR_MAX = 6
RC_ROOMS = {}   # 친구와 같이 레이싱 방
RC_STATE = {}   # (방, pid) → 달리는 상태
ONLINE_SEC = 25
CH_SEC = 45
ROOM_TTL = 6 * 3600
LIST_AGE = 15 * 60


class ApiError(Exception):
    pass


def clean_name(n):
    n = ''.join(ch for ch in str(n or '') if ch not in '<>&"\'').strip()[:8]
    return n or '챌린저'


def clean_skin(s):
    s = s if isinstance(s, dict) else {}
    out = {}
    for k in 'KQRBNP':
        v = s.get(k)
        out[k] = v if isinstance(v, str) and re.fullmatch(r'(c\d{1,3}|u[0-9a-f]{12})', v) else None
    return out


def color_of(r, pid):
    for c in ('w', 'b'):
        if r['players'][c] and r['players'][c]['pid'] == pid:
            return c
    return None


def bump(r):
    r['ver'] += 1
    r['updated'] = time.time()


def touch(code, pid):
    if pid:
        SEEN[(code, str(pid))] = time.time()


def pub(r):
    now = time.time()
    out = json.loads(json.dumps(r))
    out['now'] = now_ms()
    out['seen'] = {}
    for c in ('w', 'b'):
        p = r['players'][c]
        t = SEEN.get((r['code'], p['pid'])) if p else None
        out['seen'][c] = round(now - t) if t else None
    return out


TC_OK = (0, 180, 300, 600)


def now_ms():
    return time.time() * 1000


def fresh_clock(r):
    return {'w': r['tc'] * 1000, 'b': r['tc'] * 1000, 'start': now_ms()} if r.get('tc') else None


def turn_of(r):
    return 'w' if len(r['moves']) % 2 == 0 else 'b'


def check_flag(r):
    """시간이 다 된 쪽이 있으면 게임 종료. 끝났으면 True"""
    ck = r.get('clock')
    if not ck or r['status'] != 'playing':
        return False
    t = turn_of(r)
    if ck[t] - (now_ms() - ck['start']) <= 0:
        ck[t] = 0
        r['status'] = 'over'
        r['result'] = {'winner': 'b' if t == 'w' else 'w', 'reason': 'time'}
        return True
    return False


def must_room(code):
    r = ROOMS.get(str(code))
    if not r:
        raise ApiError('방이 사라졌어요')
    return r


def handle(a, p):
    with LOCK:
        now = time.time()
        for code in [c for c, r in ROOMS.items() if now - r['updated'] > ROOM_TTL]:
            del ROOMS[code]
        pid = str(p.get('pid', ''))

        if a == 'list':
            rooms = [{'code': r['code'], 'name': r['players']['w']['name'],
                      'king': (r['players']['w'].get('skin') or {}).get('K'),
                      'tc': r.get('tc') or 0}
                     for r in ROOMS.values()
                     if r['status'] == 'waiting' and now - r['updated'] < LIST_AGE]
            return {'rooms': rooms[::-1]}

        if a == 'create':
            while True:
                code = str(random.randint(1000, 9999))
                if code not in ROOMS:
                    break
            r = {'code': code, 'gid': 1, 'ver': 0, 'status': 'waiting', 'updated': now,
                 'players': {'w': {'pid': pid, 'name': clean_name(p.get('name')),
                                   'skin': clean_skin(p.get('skin'))}, 'b': None},
                 'moves': [], 'result': None, 'rematch': {}, 'clock': None,
                 'tc': int(p.get('tc') or 0) if int(p.get('tc') or 0) in TC_OK else 0}
            bump(r)
            ROOMS[code] = r
            touch(code, pid)
            return {'room': pub(r)}

        if a == 'join':
            r = ROOMS.get(str(p.get('code')))
            if not r:
                raise ApiError('그 번호의 방을 찾을 수 없어요')
            if not color_of(r, pid):
                if r['status'] != 'waiting' or r['players']['b']:
                    raise ApiError('이미 게임 중인 방이에요')
                r['players']['b'] = {'pid': pid, 'name': clean_name(p.get('name')),
                                     'skin': clean_skin(p.get('skin'))}
                r['status'] = 'playing'
                r['clock'] = fresh_clock(r)
                bump(r)
            touch(r['code'], pid)
            return {'room': pub(r)}

        if a == 'get':
            r = must_room(p.get('code'))
            touch(r['code'], pid)
            return {'room': pub(r)}

        if a == 'move':
            r = must_room(p.get('code'))
            c = color_of(r, pid)
            if not c:
                raise ApiError('이 방의 선수가 아니에요')
            if r['status'] != 'playing':
                raise ApiError('게임이 끝났어요')
            if int(p.get('gid', -1)) != r['gid'] or int(p.get('n', -1)) != len(r['moves']):
                raise ApiError('순서가 맞지 않아요')
            if c != ('w' if len(r['moves']) % 2 == 0 else 'b'):
                raise ApiError('상대 차례예요')
            m = p.get('move') or {}
            fr, to = int(m.get('from', -1)), int(m.get('to', -1))
            if not (0 <= fr < 64 and 0 <= to < 64):
                raise ApiError('잘못된 수예요')
            promo = m.get('promo') if m.get('promo') in ('Q', 'R', 'B', 'N') else None
            if check_flag(r):  # 시간 초과로 이미 짐
                bump(r)
                return {'room': pub(r)}
            if r.get('clock'):
                r['clock'][c] -= now_ms() - r['clock']['start']
                r['clock']['start'] = now_ms()
            r['moves'].append({'from': fr, 'to': to, 'promo': promo})
            r['rematch'] = {}
            bump(r)
            touch(r['code'], pid)
            return {'room': pub(r)}

        if a == 'flag':
            r = must_room(p.get('code'))
            if check_flag(r):
                bump(r)
            return {'room': pub(r)}

        if a == 'resign':
            r = must_room(p.get('code'))
            c = color_of(r, pid)
            if c and r['status'] == 'playing':
                r['status'] = 'over'
                r['result'] = {'winner': 'b' if c == 'w' else 'w', 'reason': 'resign'}
                bump(r)
            return {'room': pub(r)}

        if a == 'rematch':
            r = must_room(p.get('code'))
            if not color_of(r, pid):
                raise ApiError('이 방의 선수가 아니에요')
            if r['status'] == 'left':
                raise ApiError('상대가 나갔어요')
            r['rematch'][pid] = True
            P = r['players']
            if P['w'] and P['b'] and P['w']['pid'] in r['rematch'] and P['b']['pid'] in r['rematch']:
                P['w'], P['b'] = P['b'], P['w']   # 색 바꾸기
                r['gid'] += 1
                r['moves'] = []
                r['status'] = 'playing'
                r['result'] = None
                r['rematch'] = {}
                r['clock'] = fresh_clock(r)
            bump(r)
            return {'room': pub(r)}

        if a == 'leave':
            r = ROOMS.get(str(p.get('code')))
            if r:
                if r['status'] == 'waiting':
                    del ROOMS[r['code']]
                elif color_of(r, pid):
                    r['status'] = 'left'
                    r['leftBy'] = pid
                    bump(r)
            return {'ok': True}

        s = social(a, p)
        if s is not None:
            return s
        c = chicken_race(a, p)
        if c is None:
            c = car_race(a, p)
        if c is not None:
            return c

    raise ApiError('알 수 없는 요청: ' + a)


# ---------------------------------------------------------------- 게임 아이디 · 친구 · 결투 신청 · 사진 말
def save_users():
    tmp = USERS_FILE + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(USERS, f, ensure_ascii=False)
    os.replace(tmp, USERS_FILE)


def hash_tok(t):
    return hashlib.sha256(str(t or '').encode()).hexdigest()


def auth(p):
    u = USERS.get(str(p.get('id', '')))
    if not u or u['tk'] != hash_tok(p.get('token')):
        raise ApiError('아이디를 찾을 수 없어요. 다시 만들어 주세요')
    return u


def is_online(uid):
    return time.time() - USEEN.get(uid, 0) < ONLINE_SEC


def ch_view(ch):
    if not ch:
        return None
    if ch['status'] == 'pending' and time.time() - ch['t'] > CH_SEC:
        ch['status'] = 'expired'
    return {k: ch.get(k) for k in ('id', 'from', 'fromName', 'to', 'tc', 'skin', 'status', 'room', 'reason')}


HANDLE_RE = re.compile(r'[0-9A-Za-z가-힣_]{2,12}')


def clean_handle(x):
    x = str(x or '').strip()
    if not HANDLE_RE.fullmatch(x):
        raise ApiError('아이디는 한글·영문·숫자·밑줄(_)로 2~12자예요')
    return x


def id_by_handle(x):
    x = str(x or '').lower()
    for uid, u in USERS.items():
        if u.get('h', '').lower() == x:
            return uid
    return None


def user_view(uid):
    t = USERS.get(uid)
    return {'id': t['id'], 'n': t['n'], 'h': t.get('h', '')} if t else None


def add_friend(u, f):
    u['fr'] = [x for x in u.get('fr', []) if x['id'] != f['id']] + [{'id': f['id'], 'n': f['n']}]
    u['rq'] = [x for x in u.get('rq', []) if x != f['id']]


def social(a, p):
    if a == 'register':
        while True:
            uid = str(random.randint(100000, 999999))
            if uid not in USERS:
                break
        hd = clean_handle(p.get('handle'))
        if id_by_handle(hd):
            raise ApiError('이미 누가 쓰고 있는 아이디예요. 다른 아이디로 해 주세요')
        token = secrets.token_hex(24)
        USERS[uid] = {'id': uid, 'n': clean_name(p.get('name')), 'h': hd, 'tk': hash_tok(token),
                      'fr': [], 'rq': [], 't': time.time()}
        save_users()
        return {'id': uid, 'token': token, 'name': USERS[uid]['n'], 'h': hd}

    if a == 'me':
        u = auth(p)
        USEEN[u['id']] = time.time()
        friends = [dict(user_view(f['id']) or {'id': f['id'], 'n': f['n'], 'h': ''}, on=is_online(f['id']))
                   for f in u.get('fr', [])]
        requests = [user_view(r) for r in u.get('rq', []) if r in USERS]
        inc = ch_view(CHS.get(CH_IN.get(u['id'])))
        if inc and inc['status'] != 'pending':
            inc = None
        out = ch_view(CHS.get(CH_OUT.get(u['id'])))
        return {'id': u['id'], 'name': u['n'], 'h': u.get('h', ''), 'friends': friends, 'requests': requests,
                'challenge': inc, 'outgoing': out}

    if a == 'friendReq':
        u = auth(p)
        t = USERS.get(id_by_handle(p.get('handle')) if p.get('handle') else str(p.get('target', '')))
        if not t:
            raise ApiError('그 아이디의 친구를 찾을 수 없어요')
        if t['id'] == u['id']:
            raise ApiError('내 아이디예요! 친구 아이디를 입력해 주세요')
        if any(f['id'] == t['id'] for f in u.get('fr', [])):
            raise ApiError('이미 친구예요')
        if t['id'] in u.get('rq', []):
            add_friend(u, t)
            add_friend(t, u)
            save_users()
            return {'status': 'friends'}
        if u['id'] not in t.setdefault('rq', []):
            t['rq'] = (t['rq'] + [u['id']])[-30:]
            save_users()
        return {'status': 'sent'}

    if a == 'friendAns':
        u = auth(p)
        tid = str(p.get('target', ''))
        u['rq'] = [x for x in u.get('rq', []) if x != tid]
        t = USERS.get(tid)
        if p.get('accept') and t:
            add_friend(u, t)
            add_friend(t, u)
        save_users()
        return {'ok': True}

    if a == 'unfriend':
        u = auth(p)
        tid = str(p.get('target', ''))
        u['fr'] = [f for f in u.get('fr', []) if f['id'] != tid]
        t = USERS.get(tid)
        if t:
            t['fr'] = [f for f in t.get('fr', []) if f['id'] != u['id']]
        save_users()
        return {'ok': True}

    if a == 'challenge':
        u = auth(p)
        tid = str(p.get('target', ''))
        f = next((x for x in u.get('fr', []) if x['id'] == tid), None)
        if not f:
            raise ApiError('친구에게만 결투를 신청할 수 있어요')
        if not is_online(tid):
            raise ApiError('친구가 지금 접속해 있지 않아요')
        cur = ch_view(CHS.get(CH_IN.get(tid)))
        if cur and cur['status'] == 'pending' and cur['from'] != u['id']:
            raise ApiError('친구가 다른 신청을 보고 있어요. 잠시 뒤에 다시 해요!')
        tc = int(p.get('tc') or 0)
        ch = {'id': secrets.token_hex(6), 'from': u['id'], 'fromName': u['n'], 'to': tid, 'toName': f['n'],
              'tc': tc if tc in TC_OK else 0, 'pid': str(p.get('pid', '')), 'skin': clean_skin(p.get('skin')),
              'status': 'pending', 't': time.time(), 'room': None, 'reason': ''}
        CHS[ch['id']] = ch
        CH_IN[tid] = ch['id']
        CH_OUT[u['id']] = ch['id']
        return {'ch': ch_view(ch)}

    if a == 'chAnswer':
        u = auth(p)
        ch = CHS.get(str(p.get('chId', '')))
        if not ch or ch['to'] != u['id']:
            raise ApiError('결투 신청을 찾을 수 없어요')
        v = ch_view(ch)
        if v['status'] != 'pending':
            raise ApiError('친구가 신청을 취소했어요' if v['status'] == 'canceled' else '결투 신청 시간이 지났어요')
        room = None
        if p.get('accept'):
            while True:
                code = str(random.randint(1000, 9999))
                if code not in ROOMS:
                    break
            room = {'code': code, 'gid': 1, 'ver': 0, 'status': 'playing', 'updated': time.time(),
                    'players': {'w': {'pid': ch['pid'], 'name': ch['fromName'], 'skin': ch['skin']},
                                'b': {'pid': str(p.get('pid', '')), 'name': u['n'], 'skin': clean_skin(p.get('skin'))}},
                    'moves': [], 'result': None, 'rematch': {}, 'tc': ch['tc'], 'clock': None}
            room['clock'] = fresh_clock(room)
            bump(room)
            ROOMS[code] = room
            ch['status'] = 'accepted'
            ch['room'] = code
        else:
            ch['status'] = 'declined'
            ch['reason'] = 'busy' if p.get('busy') else ''
        CH_IN.pop(u['id'], None)
        return {'ch': ch_view(ch), 'room': pub(room) if room else None}

    if a == 'chCancel':
        u = auth(p)
        ch = CHS.get(str(p.get('chId', '')))
        if ch and ch['from'] == u['id'] and ch['status'] == 'pending':
            ch['status'] = 'canceled'
            CH_IN.pop(ch['to'], None)
        return {'ok': True}

    if a == 'setHandle':
        u = auth(p)
        hd = clean_handle(p.get('handle'))
        owner = id_by_handle(hd)
        if owner and owner != u['id']:
            raise ApiError('이미 누가 쓰고 있는 아이디예요. 다른 아이디로 해 주세요')
        u['h'] = hd
        save_users()
        return {'h': hd}

    if a == 'search':
        me = auth(p)
        q = str(p.get('q', '')).strip().lower()
        if len(q) < 2:
            raise ApiError('아이디를 2글자 이상 입력해 주세요')
        exact = [uid for uid, x in USERS.items() if x.get('h', '').lower() == q]
        pre = [uid for uid, x in USERS.items() if x.get('h', '').lower().startswith(q) and uid not in exact]
        out = []
        for uid in (exact + pre)[:6]:
            if uid == me['id']:
                continue
            t = USERS[uid]
            rel = ('friend' if any(f['id'] == uid for f in me.get('fr', [])) else
                   'sent' if me['id'] in t.get('rq', []) else
                   'incoming' if uid in me.get('rq', []) else 'none')
            out.append({'id': uid, 'n': t['n'], 'h': t.get('h', ''), 'rel': rel})
        return {'results': out[:5]}

    if a == 'deleteMe':
        u = auth(p)
        for t in USERS.values():
            t['fr'] = [f for f in t.get('fr', []) if f['id'] != u['id']]
            t['rq'] = [x for x in t.get('rq', []) if x != u['id']]
        USERS.pop(u['id'], None)
        USEEN.pop(u['id'], None)
        CH_IN.pop(u['id'], None)
        CH_OUT.pop(u['id'], None)
        save_users()
        return {'ok': True}

    if a == 'putimg':
        hsh, data = str(p.get('hash', '')), str(p.get('data', ''))
        if not re.fullmatch(r'u[0-9a-f]{12}', hsh) or not data.startswith('data:image/') or len(data) > 95000:
            raise ApiError('사진을 올릴 수 없어요')
        IMGS[hsh] = data
        if len(IMGS) > 500:
            IMGS.pop(next(iter(IMGS)))
        return {'ok': True}

    if a == 'getimg':
        return {'data': IMGS.get(str(p.get('hash', '')))}

    return None


# 카드 배틀이 쓰는 구글 서버 주소 (시험할 때는 환경 변수 CARDS_URL 로 바꿔요)
CARDS_URL = os.environ.get('CARDS_URL') or 'https://script.google.com/macros/s/AKfycbwZYsD10I_IJh5dQYUS5BCk3VQKHqPp4SZTu-MEwtZ8c9dOeJ8_4Dl2i6qS1LI3xjpBKQ/exec'


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def do_GET(self):
        if self.path in ('/', '') or self.path.startswith('/?'):
            self.path = '/index.html'
        if self.path.split('?')[0] not in ('/index.html', '/chickenrun.html', '/racing.html', '/city.html', '/carrier.html', '/cards.html'):
            self.send_error(404)
            return
        super().do_GET()

    def send_cards(self):
        """피규어 카드 배틀은 앱·웹과 카드를 함께 쓰도록 구글 서버(Apps Script)로 넘겨요"""
        try:
            n = int(self.headers.get('Content-Length') or 0)
            q = json.loads(self.rfile.read(n) or b'{}') if n < 2000000 else {}
            a = str(q.get('a', ''))
            if not re.fullmatch(r'register|c[cb][A-Z][A-Za-z]{2,10}', a):
                raise ApiError('알 수 없는 요청이에요')
            req = urllib.request.Request(CARDS_URL, json.dumps({'api': a, 'p': q.get('p') or {}}).encode('utf-8'), {'Content-Type': 'application/json'})
            with urllib.request.urlopen(req, timeout=170) as f:
                body = f.read()
            if not body.lstrip().startswith(b'{'):
                raise ApiError('구글 서버가 아직 준비되지 않았어요')
        except ApiError as e:
            body = json.dumps({'error': str(e)}, ensure_ascii=False).encode('utf-8')
        except Exception:  # noqa
            body = json.dumps({'error': '인터넷 연결을 확인해 주세요'}, ensure_ascii=False).encode('utf-8')
        self.send_response(200)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        if not self.path.startswith('/api/'):
            self.send_error(404)
            return
        action = self.path[5:].split('?')[0]
        if action == 'cards':
            self.send_cards()
            return
        try:
            n = int(self.headers.get('Content-Length') or 0)
            payload = json.loads(self.rfile.read(n) or b'{}')
            out = handle(action, payload if isinstance(payload, dict) else {})
        except ApiError as e:
            out = {'error': str(e)}
        except Exception as e:  # noqa
            out = {'error': '서버 오류: %s' % e}
        body = json.dumps(out, ensure_ascii=False).encode('utf-8')
        self.send_response(200)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def log_message(self, *args):
        pass


def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(('10.255.255.255', 1))  # 실제로 패킷을 보내지 않음
        return s.getsockname()[0]
    except OSError:
        return '127.0.0.1'
    finally:
        s.close()

# ---------------------------------------------------------------- 🐥 치킨런 여럿이 달리기
def cr_kind(k):
    try:
        k = int(k or 0)
    except (TypeError, ValueError):
        k = 0
    return k if 0 <= k <= 2 else 0


def cr_view(r):
    now = time.time() * 1000
    out = {k: r[k] for k in ('code', 'host', 'status', 'seed', 'startAt', 'round')}
    out['now'] = now
    out['players'] = []
    for pl in r['players']:
        st = CR_STATE.get((r['code'], pl['pid']), {})
        out['players'].append({'pid': pl['pid'], 'name': pl['name'], 'c': pl['c'], 'k': pl.get('k', 0), 'row': st.get('row', 0),
                               'x': st.get('x', 0), 'dead': bool(st.get('dead')), 'score': st.get('score', 0),
                               'round': st.get('round', 0), 'age': now - st['t'] if 't' in st else 999999})
    return out


def chicken_race(a, p):
    pid = str(p.get('pid', ''))
    if a == 'crList':
        rooms = [{'code': r['code'], 'name': r['players'][0]['name'] if r['players'] else '', 'n': len(r['players'])}
                 for r in CR_ROOMS.values()
                 if r['status'] == 'lobby' and len(r['players']) < CR_MAX and time.time() - r['t'] < 900]
        return {'rooms': rooms[::-1]}
    if a == 'crCreate':
        while True:
            code = str(random.randint(1000, 9999))
            if code not in CR_ROOMS:
                break
        r = {'code': code, 'host': pid, 'status': 'lobby', 'seed': 0, 'startAt': 0, 'round': 0, 't': time.time(),
             'players': [{'pid': pid, 'name': clean_name(p.get('name')), 'c': 0, 'k': cr_kind(p.get('k'))}]}
        CR_ROOMS[code] = r
        return {'room': cr_view(r)}
    if a in ('crJoin', 'crStart', 'crState', 'crLeave'):
        r = CR_ROOMS.get(str(p.get('code', '')))
        if not r:
            if a == 'crLeave':
                return {'ok': True}
            raise ApiError('그 번호의 방을 찾을 수 없어요' if a == 'crJoin' else '방이 사라졌어요')
        in_room = any(x['pid'] == pid for x in r['players'])
        if a == 'crJoin':
            if not in_room:
                if r['status'] != 'lobby':
                    raise ApiError('지금 달리는 중이에요. 이번 판이 끝나면 들어갈 수 있어요')
                if len(r['players']) >= CR_MAX:
                    raise ApiError('방이 꽉 찼어요 (최대 %d명)' % CR_MAX)
                used = {x['c'] for x in r['players']}
                c = next(i for i in range(CR_MAX) if i not in used)
                r['players'].append({'pid': pid, 'name': clean_name(p.get('name')), 'c': c, 'k': cr_kind(p.get('k'))})
                r['t'] = time.time()
            elif r['status'] == 'lobby':
                for x in r['players']:
                    if x['pid'] == pid:
                        x['k'] = cr_kind(p.get('k'))
            return {'room': cr_view(r)}
        if a == 'crStart':
            if r['host'] != pid:
                raise ApiError('방장만 시작할 수 있어요')
            r.update(status='racing', round=r['round'] + 1, seed=random.randint(1, 2000000000),
                     startAt=time.time() * 1000 + 4500, t=time.time())
            return {'room': cr_view(r)}
        if a == 'crState':
            if in_room:
                CR_STATE[(r['code'], pid)] = {'row': p.get('row', 0), 'x': p.get('x', 0), 'dead': bool(p.get('dead')),
                                              'score': p.get('score', 0), 'round': p.get('round', 0), 't': time.time() * 1000}
            return {'room': cr_view(r)}
        if a == 'crLeave':
            r['players'] = [x for x in r['players'] if x['pid'] != pid]
            if not r['players']:
                CR_ROOMS.pop(r['code'], None)
            elif r['host'] == pid:
                r['host'] = r['players'][0]['pid']
            return {'ok': True}
    return None


# ---------------------------------------------------------------- 🏎️ 친구와 같이 레이싱
def rc_num(v):
    try:
        v = float(v or 0)
    except (TypeError, ValueError):
        return 0
    return v if abs(v) < 1e12 else 0


def rc_player(p):
    pick = lambda v, n: int(rc_num(v)) if 0 <= rc_num(v) < n else 0
    return {'pid': str(p.get('pid', ''))[:40], 'name': clean_name(p.get('name')), 'k': pick(p.get('k'), 20), 'c': pick(p.get('c'), 20), 'l': pick(p.get('l'), 3)}


def rc_touch(code, pid, p):
    RC_STATE[(code, pid)] = dict({k: rc_num(p.get(k)) for k in ('round', 'rt', 'g', 'd', 'v', 'f', 'b')}, t=time.time() * 1000)


def rc_view(r):
    now = time.time() * 1000
    out = {k: r[k] for k in ('code', 'host', 'status', 'round', 'startAt', 'grid')}
    out['now'] = now
    out['players'] = []
    for pl in r['players']:
        st = dict(RC_STATE.get((r['code'], pl['pid']), {'round': 0}))
        st['age'] = now - st.pop('t', 0)
        out['players'].append(dict(st, **pl))
    return out


def car_race(a, p):
    pid = str(p.get('pid', ''))[:40]
    if a == 'rcList':
        return {'rooms': [{'code': r['code'], 'name': r['players'][0]['name'], 'n': len(r['players']), 'racing': r['status'] == 'racing'}
                          for r in RC_ROOMS.values() if len(r['players']) < CR_MAX and time.time() - r['t'] < 900][::-1]}
    if a == 'rcCreate':
        while True:
            code = str(random.randint(1000, 9999))
            if code not in RC_ROOMS:
                break
        r = RC_ROOMS[code] = {'code': code, 'host': pid, 'status': 'lobby', 'round': 0, 'startAt': 0, 'grid': [], 'players': [rc_player(p)], 't': time.time()}
        rc_touch(code, pid, {})
        return {'room': rc_view(r)}
    if a not in ('rcJoin', 'rcStart', 'rcState', 'rcLeave'):
        return None
    r = RC_ROOMS.get(str(p.get('code', '')))
    if not r:
        if a == 'rcLeave':
            return {'ok': True}
        raise ApiError('그 번호의 방을 찾을 수 없어요' if a == 'rcJoin' else '방이 사라졌어요')
    pids = [x['pid'] for x in r['players']]
    if a == 'rcJoin':
        if pid in pids:
            r['players'][pids.index(pid)] = rc_player(p)
        elif len(pids) >= CR_MAX:
            raise ApiError('방이 꽉 찼어요 (최대 %d명)' % CR_MAX)
        else:
            r['players'].append(rc_player(p))
        r['t'] = time.time()
        rc_touch(r['code'], pid, {})
    elif a == 'rcStart':
        here = [x['pid'] for x in rc_view(r)['players'] if x['age'] < 15000 or x['pid'] == pid]
        if pid not in here:
            raise ApiError('방에서 나왔어요')
        if r['host'] != pid and r['host'] in here:
            raise ApiError('방장만 출발시킬 수 있어요')
        if len(here) < 2:
            raise ApiError('친구가 들어와야 출발할 수 있어요')
        if r['status'] != 'racing' or time.time() * 1000 > r['startAt']:
            r.update(host=pid, status='racing', round=r['round'] + 1, startAt=time.time() * 1000 + 7500, grid=here, t=time.time())
    elif a == 'rcState':
        if pid in pids:
            rc_touch(r['code'], pid, p)
    else:
        r['players'] = [x for x in r['players'] if x['pid'] != pid]
        RC_STATE.pop((r['code'], pid), None)
        if not r['players']:
            RC_ROOMS.pop(r['code'], None)
        elif r['host'] == pid:
            r['host'] = r['players'][0]['pid']
        return {'ok': True}
    return {'room': rc_view(r)}


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    srv = ThreadingHTTPServer(('0.0.0.0', port), Handler)
    print('👑 비스트 챌린지 체스 서버 시작!')
    print('   이 PC에서:            http://localhost:%d' % port)
    print('   같은 와이파이 기기에서: http://%s:%d' % (lan_ip(), port))
    print('   (끄려면 Ctrl+C)')
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print('\n서버를 껐어요. 안녕! 👋')
