#!/usr/bin/env python3
"""무전 목소리 만들기 → carrier/assets/radio.mp3 + radio.json
목소리: Piper (joe=CC0, john·norman·bryce·kristin=public domain 녹음). 필요: pip install "sherpa-onnx<2" numpy, ffmpeg
실행:  python3 tools/make_radio.py <목소리 폴더>"""
import json, os, subprocess, sys
import numpy as np, sherpa_onnx
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); VD = sys.argv[1]; SR = 22050; rng = np.random.default_rng(3)
W = {'L': ('joe', 1.12), 'P': ('bryce', 1.10), 'B': ('norman', 1.0), 'M': ('john', 1.05), 'A': ('kristin', 1.0), 'T': ('norman', 1.06), 'D': ('joe', 1.06)}   # T=급유기, D=편대장
T = '''rb|L|Roger ball.|로저 볼 (볼 확인, 계속 오세요)
rba|L|Roger ball, auto.|로저 볼, 자동 출력
contact|L|Paddles contact.|패들즈(착함 신호장교)가 유도합니다
high|L|You're high.|높아요
lhigh|L|You're a little high.|조금 높아요
low|L|You're low.|낮아요
llow|L|You're a little low.|조금 낮아요
ghigh|L|You're going high.|높아지고 있어요
glow|L|You're going low.|낮아지고 있어요
ll|L|You're lined up left.|왼쪽으로 치우쳤어요
lr|L|You're lined up right.|오른쪽으로 치우쳤어요
slow|L|You're slow.|느려요
fast|L|You're fast.|빨라요
settle|L|Don't settle.|가라앉지 마세요
climb|L|Don't climb.|올라가지 마세요
golow|L|Don't go low.|낮아지지 마세요
easy|L|Easy with it.|부드럽게
nose|L|Easy with your nose.|기수를 살살
wings|L|Easy with your wings.|날개를 살살
alp|L|A little power.|출력 조금 더
pwr|L|Power.|출력!
pwr2|L|Power! Power!|출력! 출력!
burner|L|Burner! Burner!|애프터버너!
att|L|Attitude.|기수를 조금 드세요
rfl|L|Right for line up.|오른쪽으로 맞추세요
cl|L|Come left.|왼쪽으로
bolter|L|Bolter! Bolter! Bolter!|볼터! 줄을 못 걸었어요. 다시 이륙!
wo|L|Wave off! Wave off! Wave off!|웨이브오프! 착함 중지, 올라가세요!
wofd|L|Wave off! Foul deck! Wave off! Foul deck!|웨이브오프! 갑판이 비지 않았어요!
hook|L|Three zero five, drop your hook.|305, 후크를 내리세요
gear|L|Three zero five, drop your gear.|305, 바퀴를 내리세요
flaps|L|Three zero five, drop your flaps.|305, 플랩을 내리세요
ftb|L|Fly the ball.|볼을 보고 조종하세요
cyl|L|Check your line up.|중심선을 확인하세요
kti|L|Keep your turn in.|선회를 계속하세요
deck|L|The deck is moving a little.|갑판이 조금 흔들립니다
p35|P|Three zero five, Hornet, ball, three point five, auto.|305, 호넷, 볼, 연료 3.5
p40|P|Three zero five, Hornet, ball, four point zero, auto.|305, 호넷, 볼, 연료 4.0
p45|P|Three zero five, Hornet, ball, four point five, auto.|305, 호넷, 볼, 연료 4.5
p50|P|Three zero five, Hornet, ball, five point zero, auto.|305, 호넷, 볼, 연료 5.0
p55|P|Three zero five, Hornet, ball, five point five, auto.|305, 호넷, 볼, 연료 5.5
p60|P|Three zero five, Hornet, ball, six point zero, auto.|305, 호넷, 볼, 연료 6.0
q35|P|Three zero five, Hornet, ball, three point five.|305, 호넷, 볼, 연료 3.5 (수동)
q40|P|Three zero five, Hornet, ball, four point zero.|305, 호넷, 볼, 연료 4.0 (수동)
q45|P|Three zero five, Hornet, ball, four point five.|305, 호넷, 볼, 연료 4.5 (수동)
q50|P|Three zero five, Hornet, ball, five point zero.|305, 호넷, 볼, 연료 5.0 (수동)
q55|P|Three zero five, Hornet, ball, five point five.|305, 호넷, 볼, 연료 5.5 (수동)
q60|P|Three zero five, Hornet, ball, six point zero.|305, 호넷, 볼, 연료 6.0 (수동)
clara|P|Three zero five, clara.|305, 볼이 안 보입니다
airb|P|Departure, three zero five, airborne.|이함 관제, 305 이륙했습니다
see|P|Three zero five, see you at five.|305, 5마일에서 항모가 보입니다
init|P|Three zero five, initial.|305, 이니셜(진입점) 통과
comm|P|Three zero five, commencing, altimeter two niner niner two.|305, 접근 시작, 고도계 29.92
plat|P|Three zero five, platform.|305, 플랫폼(5,000피트) 통과
rog|P|Three zero five, roger.|305, 알겠습니다
suspend|B|Suspend! Suspend!|발함 중지! 발함 중지!
start|B|On the flight deck. Aircrews have manned up for the launch. Check chocks, tie downs, fire bottles, and all loose gear about the deck. Check helmets buckled, goggles down, and sleeves rolled down. Stand clear of intakes, exhausts, and rotor blades. Launch the aircraft.|비행갑판에 알림: 발함 준비. 고임목과 고정 사슬, 헬멧과 고글을 확인하고 흡입구와 배기구에서 물러나세요
green|B|Green deck. Launch aircraft.|갑판 이상 없음. 발함하세요
charlie|B|Ninety nine, signal is charlie.|모두에게: 착함을 시작하세요
land|B|Recover aircraft. Land aircraft on the angle deck.|비행기를 받으세요. 경사 갑판 착함 준비
foul|B|Foul deck. Foul deck.|갑판 비지 않음
clear|B|Clear deck.|갑판 비었음
dep|M|Three zero five, departure, radar contact. Cleared case one departure.|305, 레이더에 보입니다. 케이스 1 이함을 허가합니다
dep3|M|Three zero five, departure, radar contact. Cleared case three departure.|305, 레이더에 보입니다. 케이스 3 이함을 허가합니다
c3|M|Ninety nine, case three recovery. C V one approach. Expected final bearing three five one. Altimeter two niner niner two.|모두에게: 케이스 3 착함. 최종 방위 351, 고도계 29.92
app|M|Three zero five, approach, radar contact, one four miles. Final bearing three five one.|305, 레이더에 보입니다. 14마일, 최종 방위 351
dirty|M|Three zero five, one zero miles. Dirty up.|305, 10마일. 바퀴와 플랩을 내리세요
six|M|Three zero five, six miles. Final controller. Fly your needles.|305, 6마일. 계기 바늘을 따라 오세요
tip|M|Three zero five, three miles. Approaching glide path. Begin descent.|305, 3마일. 이제 내려오세요
two|M|Two miles.|2마일
onon|M|On glide path. On course.|강하로와 방향 모두 정확합니다
above|M|Slightly above glide path.|강하로보다 조금 높아요
below|M|Slightly below glide path.|강하로보다 조금 낮아요
loc|M|Slightly left of course.|왼쪽으로 조금 벗어났어요
roc|M|Slightly right of course.|오른쪽으로 조금 벗어났어요
one|M|One mile.|1마일
callb|M|Three quarter mile. Call the ball.|3/4마일. 볼을 불러 주세요
miss|M|Three zero five, climb straight ahead, angels one point two.|305, 곧장 1,200피트로 올라가세요
alt|A|Altitude. Altitude.|고도! 고도!
bingo|A|Bingo. Bingo.|연료가 돌아갈 만큼만 남았어요
pull|A|Pull up. Pull up.|기수를 드세요!
bettyp|A|Power. Power.|출력! 출력!
cyin|M|Three zero five, low level route is hot. Cleared in. Watch the terrain.|305, 저고도 비행로에 들어가도 좋습니다. 지형을 조심하세요
cyhalf|M|Three zero five, halfway. Looking good.|305, 절반 지났습니다. 좋아요
cyout|M|Three zero five, route complete. Nice flying.|305, 비행로를 마쳤습니다. 멋진 비행이었어요
tkhi|T|Three zero five, Texaco. Cleared to pre contact.|305, 여기는 급유기 텍사코. 급유 준비 위치로 오세요
tkcl|T|Three zero five, cleared to plug.|305, 바구니에 연결해도 좋습니다
tkcon|T|Contact. Push it in.|연결됐어요. 조금 더 앞으로 미세요
tkflow|T|Good flow.|연료가 잘 들어갑니다
tkhalf|T|One thousand pounds passed.|1,000파운드 들어갔습니다
tkdone|T|Two thousand pounds passed. Cleared to disconnect.|2,000파운드 완료. 연결을 풀어도 좋습니다
tkback|T|Back it out slowly.|천천히 뒤로 빠지세요
tkmiss|T|Missed. Back out and try again.|빗나갔어요. 뒤로 물러났다가 다시
tkbye|T|Clear of the basket. See you next time.|바구니에서 떨어졌습니다. 다음에 또 봐요
fmhi|D|Dash two, lead. Join on my right wing.|2번기, 여기는 편대장. 내 오른쪽 날개로 오세요
fmin|D|Two's in position. Looking good.|2번기 제자리. 좋아요
fmleft|D|Lead's turning left.|편대장, 왼쪽으로 돕니다
fmright|D|Lead's turning right.|편대장, 오른쪽으로 돕니다
fmup|D|Lead's climbing.|편대장, 올라갑니다
fmdown|D|Lead's descending.|편대장, 내려갑니다
fmout|D|Rolling out.|수평으로 돌아옵니다
fmwide|D|Two, you're wide. Move in.|2번기, 너무 멀어요. 가까이
fmclose|D|Two, too close. Back off.|2번기, 너무 가까워요. 떨어지세요
fmend|D|Nice work, two. Break, break.|잘했어요, 2번기. 편대 해산!'''
M = {}
def tts(w):
    if w not in M:
        d = f'{VD}/vits-piper-en_US-{w}-medium'; M[w] = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(vits=sherpa_onnx.OfflineTtsVitsModelConfig(model=f'{d}/en_US-{w}-medium.onnx', tokens=f'{d}/tokens.txt', data_dir=f'{d}/espeak-ng-data', noise_scale=.75, noise_scale_w=.85), num_threads=4)))
    return M[w]
def band(x, lo, hi):
    F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1/SR); F *= 1/(1 + (lo/np.maximum(f, 1))**6)*1/(1 + (f/hi)**8); return np.fft.irfft(F, len(x))
out = [np.zeros(int(SR*.1))]; at = {}; pos = len(out[0])
for l in T.split('\n'):
    k, v, t, ko = l.split('|'); w, sp = W[v]; a = tts(w).generate(t, sid=0, speed=sp*(1.12 if v == 'L' and '!' in t else 1)); x = np.array(a.samples, dtype=np.float64)
    if a.sample_rate != SR: x = np.interp(np.arange(0, len(x), a.sample_rate/SR), np.arange(len(x)), x)
    nz = np.where(np.abs(x) > .012)[0]; x = x[max(0, nz[0]-400):nz[-1]+1200]; x /= np.abs(x).max() + 1e-9
    if v != 'A':
        # UHF 무전기: 300~3000 Hz, 눌림, 잡음, 끝의 '칙' 소리
        x = np.concatenate([np.zeros(700), x, np.zeros(500)]); x = band(x, 420, 2900 if v != 'B' else 3600); x = np.tanh(x/np.abs(x).max()*(5.0 if v != 'P' else 3.6)); x = band(x, 340, 3100); n = band(rng.standard_normal(len(x)), 500, 3000); x = x/np.abs(x).max()*.86 + n/np.abs(n).max()*.050
        tl = band(rng.standard_normal(1500), 600, 3200); x = np.concatenate([x, tl/np.abs(tl).max()*.34*np.exp(-np.arange(1500)/520)])
        if v == 'B':                                           # 갑판 확성기(5MC): 울림
            y = np.concatenate([x, np.zeros(9000)]); [y.__iadd__(np.roll(y, d)*g) for d, g in ((1900, .34), (4100, .2))]; x = y/np.abs(y).max()*.9
    else: x = band(x, 220, 5200)*.9
    x = x/np.abs(x).max()*.9; f = 120; x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f); at[k] = [round(pos/SR, 3), round(len(x)/SR, 3), t, ko, v]; out += [x, np.zeros(int(SR*.12))]; pos += len(x) + int(SR*.12)
y = np.concatenate(out); p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-ar', '16000', '-b:a', '24k', os.path.join(HERE, 'carrier', 'assets', 'radio.mp3')], stdin=subprocess.PIPE); p.communicate((y*32000).astype('<i2').tobytes())
json.dump(at, open(os.path.join(HERE, 'carrier', 'assets', 'radio.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); print(len(at), '문장', round(len(y)/SR), '초', os.path.getsize(os.path.join(HERE, 'carrier', 'assets', 'radio.mp3'))//1024, 'KB')
