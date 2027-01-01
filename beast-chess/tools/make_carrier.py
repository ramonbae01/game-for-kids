#!/usr/bin/env python3
"""carrier/ + 사람 움직임 코드 + lib/three.min.js → carrier.html (파일 하나로 합쳐요: 인터넷 없이 동작)
게임을 고친 뒤 실행:  python3 tools/make_carrier.py"""
import base64, json, os, re
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rd = lambda *p: open(os.path.join(HERE, *p), encoding='utf-8').read()
b64 = lambda *p: base64.b64encode(open(os.path.join(HERE, *p), 'rb').read()).decode()
page = rd('carrier', 'page.html'); assert page.count('<!--SCRIPTS-->') == 1
A = os.path.join(HERE, 'carrier', 'assets'); as_ = {'jet': b64('carrier', 'assets', 'jet.bin'), 'paint': 'data:image/jpeg;base64,' + b64('carrier', 'assets', 'paint.jpg')}
if os.path.exists(A + '/radio.mp3'): as_['radio'] = b64('carrier', 'assets', 'radio.mp3'); as_['radioAt'] = json.loads(rd('carrier', 'assets', 'radio.json'))
sk = rd('city', 'people.js').split('class People {')[0]                         # 뼈대·걸음 계산은 도시 게임과 같이 써요
sk = re.sub(r'const CLIP = .*?;\n', '', sk); sk = re.sub(r'/\* 오토바이 탄 자세.*?(?=/\* 파일에서 꺼내기)', lambda m: m.group(0), sk, flags=re.S); assert 'const CLIP' not in sk; sk = sk.replace('const D2 = Math.PI/180, V3 =', 'const D2 = Math.PI/180; const V3 =')
F = ['base.js', 'wx.js', 'clouds.js', 'sea.js', 'land.js', 'view.js', 'jet.js', 'ship.js', 'crew.js', 'fdm.js', 'pit.js', 'disp.js', 'glass.js', 'proc.js', 'sortie.js', 'audio.js', 'main.js']
have = [f for f in F if os.path.exists(os.path.join(HERE, 'carrier', f))]
game = 'const ASSET = %s;\n' % json.dumps(as_) + (rd('carrier', 'assets', 'crew.data.js') if 'crew.js' in have else '') + '\n'.join((sk + '\n' if f == 'crew.js' else '') + rd('carrier', f) for f in have)
three = rd('lib', 'three.min.js').replace('</script>', '<\\/script>')
out = page.replace('<!--SCRIPTS-->', '<script>/* three.js r149 (MIT) */\n' + three + '\n</script>\n<script>\n' + game + '\n</script>')
open(os.path.join(HERE, 'carrier.html'), 'w', encoding='utf-8').write(out)
print('carrier.html 만들기 완료 (%.0f KB)' % (len(out) / 1024), '빠진 것:', [f for f in F if f not in have])
