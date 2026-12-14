#!/usr/bin/env python3
"""chickenrun.src.html + lib/three.min.js → chickenrun.html (파일 하나로 합쳐요: 앱·Apps Script 모두 인터넷 없이 동작)
게임을 고친 뒤 실행:  python3 tools/make_chickenrun.py"""
import os
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(HERE, 'chickenrun.src.html'), encoding='utf-8').read()
three = open(os.path.join(HERE, 'lib', 'three.min.js'), encoding='utf-8').read()
assert src.count('<!--THREE-->') == 1
out = src.replace('<!--THREE-->', '<script>/* three.js r149 (MIT) */\n' + three.replace('</script>', '<\\/script>') + '\n</script>')
open(os.path.join(HERE, 'chickenrun.html'), 'w', encoding='utf-8').write(out)
print('chickenrun.html 만들기 완료 (%.0f KB)' % (len(out) / 1024))
