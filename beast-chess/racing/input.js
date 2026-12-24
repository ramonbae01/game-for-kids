/* ---------- 조작: 돌리는 핸들 + 휴대폰 기울이기 + 페달 버튼 + 키보드 ---------- */
const ctl = {steer:0, gas:0, brake:0, hand:0}, keys = {};
let svgN = 0;
const wheelSvg = () => { const n = ++svgN; return `<svg viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="wR${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b5158"/><stop offset=".5" stop-color="#23272c"/><stop offset="1" stop-color="#121518"/></linearGradient><linearGradient id="wS${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#aeb6be"/><stop offset="1" stop-color="#5d656d"/></linearGradient><radialGradient id="wH${n}" cx=".4" cy=".3" r=".9"><stop offset="0" stop-color="#565d65"/><stop offset="1" stop-color="#191c20"/></radialGradient></defs>
<path d="M22 88Q60 78 100 78T178 88L176 112Q150 116 128 128L114 180H86L72 128Q50 116 24 112Z" fill="url(#wS${n})" stroke="#15181b" stroke-width="2"/><path d="M34 92Q64 85 72 88L68 116Q48 108 32 106ZM166 92Q136 85 128 88L132 116Q152 108 168 106ZM90 136H110L106 174H94Z" fill="#1d2125"/>
<circle cx="100" cy="100" r="86" fill="none" stroke="#0b0d0f" stroke-width="27"/><circle cx="100" cy="100" r="86" fill="none" stroke="url(#wR${n})" stroke-width="23"/><circle cx="100" cy="100" r="78.5" fill="none" stroke="#a9b1b9" stroke-width="1.4" stroke-dasharray="4 4" opacity=".6"/><path d="M29 52A86 86 0 0 1 171 52" fill="none" stroke="#fff" stroke-width="3" opacity=".16"/>
<path d="M90.5 14.5A86 86 0 0 1 109.5 14.5" fill="none" stroke="#ffd23f" stroke-width="23"/><path d="M68 84Q100 72 132 84L126 122Q100 138 74 122Z" fill="url(#wH${n})" stroke="#0c0e10" stroke-width="2.5"/><text x="100" y="109" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="20" fill="#cfd6dc">GB</text></svg>`; };
const WMAX = 100;                                        // 이만큼(도) 돌리면 끝까지 꺾여요
const wheel = {ang:0, id:null, show:0, pa:0, tilt:false, seen:false, listen:false, raw:0, sm:0, locked:false, ask:false, wait:-1};
/* 폰을 핸들처럼 돌린 각도: 중력 방향을 화면 기준으로 바꿔서 구해요 (가로·세로 어느 쪽으로 들어도 돼요) */
function tiltAngle(beta, gamma, scr){
  const d = Math.PI/180, b = beta*d, g = gamma*d, s = scr*d, ux = -Math.cos(b)*Math.sin(g), uy = Math.sin(b); return Math.asin(clamp(uy*Math.sin(s) - ux*Math.cos(s), -1, 1))/d;
}
const tiltSteer = a => { const x = clamp((Math.abs(a) - 2.5)/30, 0, 1); return Math.sign(a)*Math.pow(x, 1.2); };
const onTilt = e => { if(e.beta == null || e.gamma == null) return; wheel.seen = true; const o = screen.orientation; wheel.raw = tiltAngle(e.beta, e.gamma, o && o.angle != null ? o.angle : window.orientation || 0); };
let toastT = 0;
function toast(t){ let el = $('toast'); if(!el){ el = document.createElement('div'); el.id = 'toast'; document.body.appendChild(el); } el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 3600); }
function drawCm(){ for(const b of document.querySelectorAll('.cm')){ b.innerHTML = `<i>${wheelSvg()}</i><span>${wheel.tilt ? '조작: 기울이기' : '조작: 핸들'}</span>`; b.setAttribute('aria-label', '조작 방법 바꾸기'); } }
function tiltFail(why){ wheel.tilt = false; drawCm(); toast(why || (window.isSecureContext === false ? '이 주소(http)에서는 기울이기를 쓸 수 없어요. 앱이나 웹앱 주소로 열어 주세요' : '이 기기에서는 기울이기를 쓸 수 없어요. 핸들을 돌려 주세요')); }
function tiltOn(hello, load){
  const D = window.DeviceOrientationEvent, go = () => { wheel.ask = false; if(!wheel.listen){ wheel.listen = true; addEventListener('deviceorientation', onTilt); } wheel.wait = 0; };
  wheel.tilt = true; drawCm(); if(hello) toast('📱 폰을 핸들처럼 들고 왼쪽·오른쪽으로 기울여요!');
  if(!D) return tiltFail(); if(D.requestPermission) D.requestPermission().then(r => { if(r === 'granted') go(); else if(!load) tiltFail('센서 사용을 허용해야 기울이기를 쓸 수 있어요'); else wheel.ask = true; }, () => { if(load) wheel.ask = true; else tiltFail(); }); else go();
}
function setTilt(on){ store.set('drive_ctl', on ? 'tilt' : 'wheel'); if(on) tiltOn(true); else { wheel.tilt = wheel.ask = false; wheel.raw = wheel.sm = 0; drawCm(); toast('핸들을 잡고 돌려요!'); } }
/* 기울이는 동안 화면이 저절로 돌아가지 않게 */
function lockScreen(on){ if(on === wheel.locked) return; wheel.locked = on; try{ if(window.AndroidScreen) AndroidScreen.lock(on); else if(screen.orientation && screen.orientation.lock){ if(on) screen.orientation.lock(screen.orientation.type).catch(() => {}); else screen.orientation.unlock(); } }catch(e){} }
/* 매 프레임: 손을 놓으면 핸들이 가운데로 돌아와요. auto = 저절로 운전할 때 보여줄 방향 */
function steerStep(dt, auto){
  const w = wheel; if(w.id === null && w.ang){ const q = (90 + Math.abs(w.ang)*7)*dt; w.ang = Math.abs(w.ang) <= q ? 0 : w.ang - Math.sign(w.ang)*q; }
  if(w.wait >= 0 && ((w.wait += dt) > 2 || w.seen)){ w.wait = -1; if(w.tilt && !w.seen) tiltFail(); }      // 2초 동안 센서 소식이 없으면 핸들로
  w.sm += (w.raw - w.sm)*Math.min(1, dt*16); const own = w.id !== null || w.ang !== 0, a = own ? w.ang/WMAX : w.tilt && w.seen ? tiltSteer(w.sm) : 0;
  ctl.steer = Math.abs(a) < .025 ? 0 : -a; const want = own || w.tilt && w.seen ? a : clamp(-(auto || 0), -1, 1); w.show += (want*WMAX - w.show)*Math.min(1, dt*(own ? 40 : 14));
  const drv = document.body.classList.contains('racing'); lockScreen(w.tilt && w.seen && drv);
  const t = `rotate(${w.show.toFixed(1)}deg)`; if(drv) $('pad').firstElementChild.style.transform = t; else if(w.tilt) for(const i of document.querySelectorAll('.cm i')) i.style.transform = t;
}
{ const pad = $('pad'), w = wheel; pad.innerHTML = wheelSvg();
  const at = e => { const r = pad.getBoundingClientRect(), x = e.clientX - r.left - r.width/2, y = e.clientY - r.top - r.height/2; return Math.hypot(x, y) < r.width*.1 ? null : Math.atan2(y, x)*180/Math.PI; };
  pad.addEventListener('pointerdown', e => { if(w.id !== null) return; w.id = e.pointerId; try{ pad.setPointerCapture(w.id); }catch(x){} w.pa = at(e); pad.classList.add('on'); audioOn(); e.preventDefault(); });
  pad.addEventListener('pointermove', e => { if(e.pointerId !== w.id) return; const a = at(e); if(a !== null && w.pa !== null){ let d = a - w.pa; d -= Math.round(d/360)*360; w.ang = clamp(w.ang + d, -WMAX, WMAX); } w.pa = a; });
  const up = e => { if(e.pointerId === w.id){ w.id = null; pad.classList.remove('on'); } }; pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up); pad.addEventListener('lostpointercapture', up);
  for(const [b, k] of [['bGas','gas'],['bBrake','brake'],['bHand','hand']]){ const el = $(b), off = () => { ctl[k] = 0; el.classList.remove('on'); }; el.addEventListener('pointerdown', e => { ctl[k] = 1; el.classList.add('on'); try{ el.setPointerCapture(e.pointerId); }catch(x){} audioOn(); e.preventDefault(); }); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('lostpointercapture', off); }
  for(const b of document.querySelectorAll('.cm')) b.addEventListener('click', () => setTilt(!wheel.tilt)); drawCm();
  if(store.get('drive_ctl') === 'tilt'){ tiltOn(false, true); addEventListener('click', () => { if(w.ask && w.tilt){ w.ask = false; tiltOn(false); } }); }      // 아이폰은 한 번 눌러야 센서를 켤 수 있어요
  addEventListener('pagehide', () => lockScreen(false));
  addEventListener('keydown', e => { keys[e.code] = 1; if(/Arrow|Space/.test(e.code)) e.preventDefault(); if(e.code === 'KeyR') rescue(me); if(e.code === 'KeyC') camMode ^= 1; }); addEventListener('keyup', e => { keys[e.code] = 0; });
  addEventListener('contextmenu', e => e.preventDefault()); }
