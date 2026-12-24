#!/usr/bin/env python3
"""city/ + racing/의 자동차 코드 + lib/three.min.js → city.html (파일 하나로 합쳐요: 인터넷 없이 동작)
게임을 고친 뒤 실행:  python3 tools/make_city.py"""
import base64, json, os, re
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rd = lambda *p: open(os.path.join(HERE, *p), encoding='utf-8').read()
page, race = rd('city', 'page.html'), rd('racing', 'page.html')
assert page.count('<!--SCRIPTS-->') == 1 and page.count('/*BASE*/') == 1
page = page.replace('/*BASE*/', re.search(r'<style>\n(.*?)</style>', race, re.S).group(1))
R = ['base.js', 'car.js', 'models.js']; A = ['map.js', 'traffic.js', 'look.js', 'build.js', 'carview.js', 'people.data.js', 'people.js', 'wild.js', 'setup.js']; F = ['fx.js', 'audio.js', 'input.js']
img = {}
for f in sorted(os.listdir(os.path.join(HERE, 'city', 'img'))):
    img[f.split('.')[0]] = 'data:image/jpeg;base64,' + base64.b64encode(open(os.path.join(HERE, 'city', 'img', f), 'rb').read()).decode()
game = '\n'.join(['const IMGS = %s;' % json.dumps(img)] + [rd('racing', f) for f in R] + [rd('city', f) for f in A] + [rd('racing', f) for f in F] + [rd('city', 'main.js')])
three = rd('lib', 'three.min.js').replace('</script>', '<\\/script>')
out = page.replace('<!--SCRIPTS-->', '<script>/* three.js r149 (MIT) */\n' + three + '\n</script>\n<script>\n' + game + '\n</script>')
open(os.path.join(HERE, 'city.html'), 'w', encoding='utf-8').write(out)
print('city.html 만들기 완료 (%.0f KB)' % (len(out) / 1024))
