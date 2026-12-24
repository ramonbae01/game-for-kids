#!/usr/bin/env python3
"""racing/ 폴더(page.html + *.js) + lib/three.min.js → racing.html (파일 하나로 합쳐요: 인터넷 없이 동작)
게임을 고친 뒤 실행:  python3 tools/make_racing.py"""
import os
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rd = lambda *p: open(os.path.join(HERE, *p), encoding='utf-8').read()
page = rd('racing', 'page.html')
assert page.count('<!--SCRIPTS-->') == 1
phys = ''.join(rd('racing', f) for f in ('base.js', 'track.js', 'car.js', 'pilot.js'))
main = ''.join(rd('racing', f) for f in ('setup.js', 'fx.js', 'audio.js', 'race1.js', 'input.js', 'race2.js'))
game = '\n'.join([phys, rd('racing', 'models.js'), rd('racing', 'world.js'), main, rd('racing', 'multi.js')])
three = rd('lib', 'three.min.js').replace('</script>', '<\\/script>')
out = page.replace('<!--SCRIPTS-->', '<script>/* three.js r149 (MIT) */\n' + three + '\n</script>\n<script>\n' + game + '\n</script>')
open(os.path.join(HERE, 'racing.html'), 'w', encoding='utf-8').write(out)
print('racing.html 만들기 완료 (%.0f KB)' % (len(out) / 1024))
