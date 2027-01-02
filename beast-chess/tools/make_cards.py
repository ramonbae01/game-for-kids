#!/usr/bin/env python3
"""cards/ 의 파일들을 합쳐 cards.html 을 만들고, 규칙과 서버 부분을 Code.gs 에 넣어요.
    python3 tools/make_cards.py
(기본 카드의 힘은 규칙 엔진이 계산하므로 node 가 필요해요)"""
import base64, json, os, re, subprocess
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rd = lambda p: open(os.path.join(R, p), encoding='utf-8').read()
eng, raw = rd('cards/engine.js'), json.loads(rd('cards/starters.json'))
x = [dict(id=q[0], name=q[1], type=q[2], style=q[3], rarity=q[4], move1=dict(name=q[5], effect=q[6]), move2=dict(name=q[7], effect=q[8]), flavor=q[9]) for k in ('기본', '상대') for q in raw[k]]
js = eng + ';var o={};' + json.dumps(x, ensure_ascii=False) + '.forEach(function(x){var c=CE.make(x);c.id="s"+x.id.slice(1);o[c.id]=c});console.log(JSON.stringify(o))'
cards = json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True, check=True).stdout)
basic = ['s' + q[0][1:] for q in raw['기본']]
art = {i: 'data:image/webp;base64,' + base64.b64encode(open(os.path.join(R, 'cards/art', i + '.webp'), 'rb').read()).decode() for i in cards}
bgs = {t: 'data:image/webp;base64,' + base64.b64encode(open(os.path.join(R, 'cards/art/bg', t + '.webp'), 'rb').read()).decode() for t in ('water', 'fire', 'grass', 'mystic', 'power', 'electric')}
J = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
srv = eng + '\n' + rd('cards/server.js').replace('/*STARTERS*/{}', J({i: cards[i] for i in basic}))
g = rd('Code.gs'); a, b = '/* ▼▼ 카드 배틀 (tools/make_cards.py 가 넣어요. 고칠 때는 cards/ 에서) ▼▼ */', '/* ▲▲ 카드 배틀 ▲▲ */'
g = (g[:g.index(a)] + a + '\n' + srv + b + g[g.index(b) + len(b):]) if a in g else g.rstrip() + '\n\n' + a + '\n' + srv + b + '\n'
open(os.path.join(R, 'Code.gs'), 'w', encoding='utf-8').write(g)
if os.path.exists(os.path.join(R, 'cards/page.html')):
    h = rd('cards/page.html').replace('/*CSS*/', rd('cards/style.css')).replace('/*ENGINE*/', eng).replace('/*MAIN*/', rd('cards/main.js')).replace('"STARTERS"', J(cards)).replace('"BASIC"', J(basic)).replace('"SART"', J(art)).replace('"BGS"', J(bgs))
    open(os.path.join(R, 'cards.html'), 'w', encoding='utf-8').write(h); print('cards.html', len(h.encode()) // 1024, 'KB')
