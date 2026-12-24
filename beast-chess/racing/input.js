/* ---------- 조작: 화면 버튼 + 키보드 ---------- */
const ctl = {steer:0, gas:0, brake:0, hand:0}, keys = {};
{ const pad = $('pad'), knob = $('knob'); let id = null;
  const mv = e => { const r = pad.getBoundingClientRect(); ctl.steer = clamp(-(e.clientX - r.left - r.width/2) / (r.width*.34), -1, 1); knob.style.transform = `translateX(${-ctl.steer*r.width*.34}px)`; };
  pad.addEventListener('pointerdown', e => { id = e.pointerId; try{ pad.setPointerCapture(id); }catch(x){} mv(e); audioOn(); e.preventDefault(); });
  pad.addEventListener('pointermove', e => { if(e.pointerId === id) mv(e); });
  const up = e => { if(e.pointerId === id){ id = null; ctl.steer = 0; knob.style.transform = ''; } }; pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
  for(const [b, k] of [['bGas','gas'],['bBrake','brake'],['bHand','hand']]){ const el = $(b), off = () => { ctl[k] = 0; el.classList.remove('on'); }; el.addEventListener('pointerdown', e => { ctl[k] = 1; el.classList.add('on'); try{ el.setPointerCapture(e.pointerId); }catch(x){} audioOn(); e.preventDefault(); }); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('lostpointercapture', off); }
  addEventListener('keydown', e => { keys[e.code] = 1; if(/Arrow|Space/.test(e.code)) e.preventDefault(); if(e.code === 'KeyR') rescue(me); if(e.code === 'KeyC') camMode ^= 1; }); addEventListener('keyup', e => { keys[e.code] = 0; });
  addEventListener('contextmenu', e => e.preventDefault()); }
