/* =========================================================
   🚦 게임 진행: 길 안내 · 신호 지키기 · 점수 · 사고
   ========================================================= */
class CityCar extends Car { constructor(t){ super(t); this.dim = DIMS[t]; this.input.hand = false; }
  set(x, z, yaw){ Object.assign(this, {x, z, yaw, vx:0, vz:0, vy:0, r:0, pitch:0, roll:0, pr:0, rr:0, i:0, steer:0, gear:1, rpm:900, shift:0, fwd:0, lat:0, air:0, hit:0, ax:0, ay:0, beta:0, revT:0, speed:0}); this.y = City.heightAt(x, z) + this.spec.cg; for(const w of this.w){ w.comp = 0; w.pk = null; } this.input.hand = true; for(let q = 0; q < 240; q++) this.step(1/240); this.vx = this.vz = this.r = 0; this.x = x; this.z = z; this.yaw = yaw; this.input.hand = false; } }
CityCar.prototype.T = City.Ground;
let kSteer = 0, manT = 0, hold = false, me = null, mode = 'load', camMode = 0, shake = 0, W = null, sig = [], traffic = null, parked = null, people = null, dest = null, runT = 0, pen = 0, log = [], G = null, blink = 0, tNow = 0, away = 0, zoneT = 0, stopT = 99, lastE = null, lastS = 0, redHold = null, warnT = 0, hornT = 0, still = 0, wet0 = null;
const NAMEDIR = {0:'직진', 1:'좌회전', 3:'우회전'};

/* ---------- 길 안내 ---------- */
function plan(from, s, o){
  let r; const p = dest; if(from === p.e && s < p.s - 4) r = [from]; else if(from === p.e){ let b = null, bl = 1e9; for(const f of City.nexts(from)){ const q = City.route(f, p.e); if(!q) continue; const L = q.reduce((a, e) => a + e.len, 0); if(L < bl){ bl = L; b = [from, ...q]; } } r = b; } else r = City.route(from, p.e); if(!r) return null;
  const n = r.length, lane = Array(n); lane[n-1] = r[n-1].lanes - 1; for(let i = n-2; i >= 0; i--){ const t = City.turnOf(r[i], r[i+1]); lane[i] = t === 1 ? 0 : t === 3 ? r[i].lanes - 1 : Math.min(r[i].lanes - 1, lane[i+1]); }
  const pts = [], man = []; let len = 0; const push = q => { if(pts.length){ const l = pts[pts.length-1], d = Math.hypot(q[0]-l[0], q[1]-l[1]); if(d < .02) return; len += d; } pts.push(q); };
  for(let i = 0; i < n; i++){ const e = r[i], O = e.R.off[lane[i]], a = i ? e.s0 : s, last = i === n-1, b = last ? p.s : e.s1, o0 = i ? O : o ?? O; for(let q = a; q < b; q += 3){ let w = i ? O : lerp(o0, O, smooth(a + 1, Math.min(a + (o0 - O > .8 && e.lanes < 2 ? 13 : 28), Math.max(a + 6, b - 4)), q)); if(last) w = lerp(w, p.o, smooth(p.s - 16, p.s - 4, q)); push(City.at(e, q, w)); } push(City.at(e, b, last ? p.o : O));
    if(!last){ const t = City.turnOf(e, r[i+1]); const C = City.connector(e, lane[i], r[i+1], lane[i+1]); man.push({s:len, t, e, L:C.len}); for(const q of C.p) push(q); } }
  man.push({s:len, t:9}); const P = City.polyline(pts); return {P, man, len:P.len, s:0, r, d:0};
}
function follow(c){                                                                 // 안내선에서 지금 어디쯤인지
  const P = G.P; let bs = G.s, bd = 1e9; for(let i = 1; i < P.p.length; i++){ if(P.s[i] < G.s - 8) continue; if(P.s[i-1] > G.s + 26) break; const a = P.p[i-1], b = P.p[i], dx = b[0]-a[0], dz = b[1]-a[1], l2 = dx*dx + dz*dz, t = clamp(((c.x-a[0])*dx + (c.z-a[1])*dz)/l2, 0, 1), d = Math.hypot(a[0]+dx*t-c.x, a[1]+dz*t-c.z); if(d < bd - .01){ bd = d; bs = P.s[i-1] + Math.sqrt(l2)*t; } } G.s = bs; G.d = bd;
}
function newTrip(again){
  audioOn(); const cont = again === 'next' && me && dest, old = cont ? dest : null, L = LEVELS[opt.level], pick = PLACES.filter(p => p !== old); dest = !cont && opt.dest >= 0 ? PLACES[opt.dest] : pickOf(Math.random, pick);
  let e, s, l; if(cont){ e = old.e; s = old.s; l = e.lanes - 1; } else { const c = City.edges.map(q => ({q, r:City.route(q, dest.e)})).filter(a => a.r && a.q !== dest.e).map(a => ({q:a.q, r:a.r, L:a.r.reduce((x, f) => x + f.len, 0)})).filter(a => a.L > 420 && a.L < 860 && a.r.length > 3); const a = pickOf(Math.random, c); e = a.q; s = e.s0 + 10; const f = a.r[1], t = City.turnOf(e, f); l = t === 1 ? 0 : e.lanes - 1; }
  Wild.clear(); if(!me || !cont){ setCar(); me.set(...City.at(e, s, e.R.off[l]), Math.atan2(e.dx, e.dz)); parked.reset(); Sky.set(); }
  still = 0; me.assist = {limit:L.limit, esc:L.esc}; pen = 0; log = []; runT = 0; zoneT = stopT = 0; stopT = 99; lastE = null; redHold = null; away = warnT = still = 0; G = plan(e, cont ? s : s, cont ? old.o : undefined); setTraffic(L.cars, !cont); if(!cont) for(const p of people.list) people.place(p, me.x, me.z, true);
  if(cont) for(const c of traffic.cars) if(Math.hypot(c.x-me.x, c.z-me.z) < 55 && toLocal(me, c.x-me.x, c.z-me.z)[1] < 3 && traffic.spawn(c, me.x, me.z, hiddenTo)) c.reset();      // 다시 출발할 때 뒤에서 오는 차는 멀리 보내요
  skP.fill(0); skC.fill(0); skDirty = true; mode = 'drive'; for(const id of ['menu','over','pause']) hide(id); document.body.classList.add('racing'); document.body.classList.toggle('easy', !!L.assist); if(!cont) camSnap = true; big(`${dest.icon} ${dest.name}까지!`, 'small'); $('dName').textContent = `${dest.icon} ${dest.name}`; bar(); beep(660, .3, .15, 'triangle', 990);
}
function setCar(){ if(me && me.type === opt.car){ if(me.view.color !== colorOf(opt.car)){ me.view.color = colorOf(opt.car); me.view.mesh.paint.material = paintOf(me.view.color); } me.view.reset(); return; } const o = me; me = new CityCar(opt.car); me.view = new CarView(scene, opt.car, colorOf(opt.car)); if(o){ me.set(o.x, o.z, o.yaw); o.view.dispose(); } traffic.me = me; }
function setTraffic(n, fresh){
  const ty = TYPES, cl = [4,4,5,5,9,9,10,11,0,1,2,6,3,8]; while(traffic.cars.length > n) traffic.cars.pop().view.dispose(); while(traffic.cars.length < n){ const t = pickOf(Math.random, ty), c = new Rig(t); c.view = new CarView(scene, t, t === 'santafe' ? 8 : pickOf(Math.random, cl)); c.reset = () => { c.view.reset(); c.wreck = false; }; traffic.cars.push(c); c.e = null; }
  if(fresh) for(const c of traffic.cars) c.x = 1e5; for(const c of traffic.cars) if(!c.e || fresh){ c.e = c.e || City.edges[0]; if(!traffic.spawn(c, me.x, me.z, () => true, true)) traffic.put(c, City.edges[0], 0, 20); c.reset(); }
}

/* ---------- 점수 ---------- */
const lose = () => LEVELS[opt.level].lose, left = () => Math.max(0, lose() - pen);
function bar(){ const k = left()/lose(); $('score').textContent = 100 - Math.min(100, pen); $('barIn').style.width = k*100 + '%'; $('barIn').style.background = k > .6 ? '#3ddc84' : k > .3 ? '#ffc21a' : '#ff4a3a'; }
function fault(n, t, icon){
  if(mode !== 'drive') return; pen += n; log.push([icon, t, n]); bar(); const f = document.createElement('div'); f.textContent = `${icon} ${t}  −${n}점`; $('pops').appendChild(f); setTimeout(() => f.remove(), 3000); beep(300, .22, .22, 'square', 190); setTimeout(() => beep(240, .3, .2, 'square', 150), 200); const fl = $('flash'); fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go');
  if(pen >= lose()){ mode = 'over'; setTimeout(() => finish(false), 1500); big('게임 오버', 'small'); }
}
function finish(win){
  const s = 100 - pen, n = !win ? 0 : pen === 0 ? 3 : pen <= 25 ? 2 : 1; if(win){ store.set('ct_n', (+store.get('ct_n') || 0) + 1); if(n === 3) store.set('ct_p', (+store.get('ct_p') || 0) + 1); }
  $('oTitle').textContent = win ? `${dest.icon} ${dest.name} 도착!` : '🚨 게임 오버'; $('oStars').textContent = win ? '⭐'.repeat(n) + '☆'.repeat(3-n) : `감점이 ${lose()}점을 넘었어요`; const sum = {}; for(const [i, t, p] of log){ const k = i + ' ' + t; sum[k] = sum[k] || [0, 0]; sum[k][0]++; sum[k][1] += p; }
  $('oList').innerHTML = (win ? `<div class="me"><b>점수</b><span>${Math.max(0, s)}점</span></div><div><b>걸린 시간</b><span>${Math.floor(runT/60)}분 ${Math.floor(runT%60)}초</span></div>` : '') + (Wild.good ? `<div><b>🛡️ 돌발 상황 ${Wild.good}번 피함</b><span>+${Wild.good*5}점</span></div>` : '') + (Object.keys(sum).map(k => `<div><b>${k}${sum[k][0] > 1 ? ` ×${sum[k][0]}` : ''}</b><span>−${sum[k][1]}점</span></div>`).join('') || '<div><b>💯 감점이 하나도 없어요!</b></div>');
  $('bNext').hidden = !win; $('bRetry').textContent = win ? '🔄 처음부터' : '🔄 다시 하기'; show('over'); if(win) fanfare(n > 1);
}

/* ---------- 부딪힘 ---------- */
const toLocal = (c, x, z) => [x*Math.cos(c.yaw) - z*Math.sin(c.yaw), x*Math.sin(c.yaw) + z*Math.cos(c.yaw)];
function dentAt(c, h, sgn, v, thin){ const [x, z] = toLocal(c, h.px - c.x, h.pz - c.z), [dx, dz] = toLocal(c, h.nx*sgn, h.nz*sgn); c.view.dent(x, z, dx, dz, v, thin); }
function sparks(h, v){ for(let q = 0; q < Math.min(26, v*3); q++) puff(h.px + (Math.random()-.5)*.6, .5 + Math.random()*.5, h.pz + (Math.random()-.5)*.6, (Math.random()-.5)*7, 1 + Math.random()*4, (Math.random()-.5)*7, .06, 1, 2, .3 + Math.random()*.4); for(let q = 0; q < Math.min(8, v); q++) puff(h.px, .5, h.pz, (Math.random()-.5)*2, .6, (Math.random()-.5)*2, .5, .25, 0, .9); }
function smash(c, h, v, thin, other){
  if(v > .7 && tNow - (c.dentT || -9) > .10){ c.dentT = tNow; dentAt(c, h, 1, v, thin); if(other) dentAt(other, h, -1, v, 0); }
  if(c === me && v > .7){ sparks(h, v); crash(v); shake = Math.min(.5, v*.05); if(navigator.vibrate) try{ navigator.vibrate(Math.min(140, v*16)); }catch(e){} }
}
function hits(){
  const A = me, sp = Math.hypot(A.vx, A.vz); let b = boxOf(A);
  for(const o of [...traffic.cars, ...parked.live]){ if(Math.abs(o.x-A.x) > 7 || Math.abs(o.z-A.z) > 7) continue; const h = hitBox(b, boxOf(o)); if(!h) continue; const was = o.free, v = bump(A, o, h); if(!o.parked && !was && v > .5){ o.free = true; o.crash = .01; } if(v > .25 || !was) carHit(o, h, v, sp); b = boxOf(A); }
  for(const s of Solid.near(A.x, A.z)){ const h = hitBox(b, s); if(!h) continue; if(s.kind === 'car'){ const r = parked.wake(s.rig), v = bump(A, r, h); carHit(r, h, v, sp); }
    else { const v = bumpWall(A, h); smash(A, h, v, s.kind !== 'wall'); if(v > 1.4 && tNow - (A.wallT || -9) > 2.5){ A.wallT = tNow; fault(v > 6 ? 20 : 10, s.kind === 'wall' ? '건물에 쾅!' : s.kind === 'tree' ? '나무에 쾅!' : '기둥에 쾅!', '💥'); } } b = boxOf(A); }
}
function carHit(o, h, v, sp){ smash(me, h, v, 0, o); if(v < .25 || tNow - (o.hitT || -9) < 3) return; o.hitT = tNow; if(v > 6) o.wreck = true; if(o.ev) o.ev.hit = true; const back = toLocal(me, h.px - me.x, h.pz - me.z)[1] < me.dim.mid - me.dim.hl*.72; if(sp < .5 || back && me.fwd > -.4){ msg(back ? '🙅 뒤차 잘못이에요! 감점 없어요' : '상대 차가 와서 부딪혔어요', 2); return; }
  if(o.ev || o.bike){ const w = o.ev ? WILD[o.ev.k] : {icon:'🏍️', hit:'오토바이와 부딪혔어요'}; fault(v < 1.2 ? 5 : v < 4.5 ? 10 : 15, w.hit, w.icon); return; }
  fault(v < 1.2 ? 5 : v < 4.5 ? 15 : 30, v < 1.2 ? '차를 콕 부딪혔어요' : v < 4.5 ? '자동차 사고!' : '큰 사고!', '🚗'); }
/* 밀려난 차가 다른 차나 벽에 또 부딪히기 */
function chain(){ const free = [...traffic.cars.filter(c => c.free), ...parked.live].filter(c => Math.hypot(c.vx, c.vz) > .25); for(const a of free){ let b = boxOf(a); for(const o of [...traffic.cars, ...parked.live]){ if(o === a || Math.abs(o.x-a.x) > 7 || Math.abs(o.z-a.z) > 7) continue; const h = hitBox(b, boxOf(o)); if(!h) continue; const v = bump(a, o, h); if(!o.parked && !o.free){ o.free = true; o.crash = .01; } if(v > .7) smash(a, h, v, 0, o); b = boxOf(a); }
    for(const s of Solid.near(a.x, a.z)){ if(s.kind === 'car' && s.rig === a) continue; const h = hitBox(b, s); if(!h) continue; if(s.kind === 'car'){ const r = parked.wake(s.rig), v = bump(a, r, h); if(v > .7) smash(a, h, v, 0, r); } else { const v = bumpWall(a, h); if(v > .7) smash(a, h, v, s.kind !== 'wall'); } b = boxOf(a); } } }

const L0 = () => LEVELS[opt.level];
/* ---------- 신호와 교통 규칙 ---------- */
function rules(dt){
  const at = City.locate(me.x, me.z, me.yaw); traffic.meAt = at && !at.wrong ? at : null; if(me.speed < .35) stopT = 0; else stopT += dt;
  if(at && !at.wrong){ const e = at.e, S = sig[e.b.id];
    if(lastE === e && lastS < e.s1 + .4 && at.s >= e.s1 + .4 && me.fwd > 0 && S.on){ const l = S.look(e.k), m = G && G.man.find(q => q.e === e && q.s > G.s - 12), right = m && m.t === 3;
      if(l === 'r'){ if(right){ if(stopT > 7) fault(10, '빨간불 우회전은 멈췄다 가요', '🛑'); redHold = {e, right:true}; } else { fault(20, '신호 위반!', '🚦'); redHold = null; } } else redHold = null; }
    if(redHold && e !== redHold.e && at.s > e.s0 - 4){ if(City.turnOf(redHold.e, e) !== 3 && e.a === redHold.e.b) fault(20, '신호 위반!', '🚦'); redHold = null; }
    lastE = e; lastS = at.s; }
  if(at && at.wrong && me.speed > 3 && at.s > at.e.s0 && at.s < at.e.s1){ away += dt; if(away > 1.2 && tNow - warnT > 3){ warnT = tNow; msg('↪️ 오른쪽 차선으로 가요!', 2); beep(500, .2, .12); } } else away = 0;
  if(me.speed > 17.5 && tNow - warnT > 4){ warnT = tNow; msg('🐢 너무 빨라요! 제한 속도 50', 2); }
  for(const p of people.list) if(p.jump > .4 && me.speed > 2 && tNow - (people.t || -9) > 4){ people.t = tNow; fault(20, '보행자를 먼저 보내요!', '🚸'); }
  /* 길을 벗어나면 다시 찾기 */
  follow(me); if(manT > 0 && L0().assist && at && !at.wrong){ const p = City.along(G.P, G.s), l = Math.hypot(p[2], p[3]) || 1, fx = Math.sin(me.yaw), fz = Math.cos(me.yaw);      // 쉬움: 직접 꺾은 쪽으로 바로 새 길
    if((p[2]*fx + p[3]*fz)/l < .75 && at.e.dx*fx + at.e.dz*fz > .75 && G.from !== at.e){ const g = plan(at.e, clamp(at.s, 0, at.e.len), at.o); if(g){ G = g; G.from = at.e; manT = 0; msg('🧭 새 길을 찾았어요', 1.6); } } }
  if(G.d > 5.2 || (G.s > G.len - 1 && G.d > 4)){ G.off = (G.off || 0) + dt; if(G.off > .8 && at && !at.wrong){ const g = plan(at.e, clamp(at.s, 0, at.e.len), at.o); if(g){ G = g; msg('🧭 새 길을 찾았어요', 1.6); } } } else G.off = 0;
  const q = City.at(dest.e, dest.s, dest.o), rx = me.x-q[0], rz = me.z-q[1], al = Math.abs(rx*dest.e.dx + rz*dest.e.dz), la = Math.abs(rx*dest.e.rx + rz*dest.e.rz); if(al < 6.5 && la < 2.5){ if(me.speed < .5) zoneT += dt; else { zoneT = 0; if(tNow - warnT > 2){ warnT = tNow; msg('🅿️ 여기에 멈춰요!', 1.6); } } if(zoneT > .5){ mode = 'done'; big('🎉 도착!'); fanfare(true); setTimeout(() => { if(mode === 'done') finish(true); }, 1900); } } else zoneT = 0;
  /* 가속을 밟아도 못 움직이면 (어딘가에 끼었으면) 도로로 돌려놓아요 */
  still = me.speed < .8 && (ctl.gas || keys.ArrowUp || keys.KeyW) && !ctl.brake && !keys.ArrowDown && ahead(me, 0) > 4 || G.off > 1.5 && me.speed < 2 ? still + dt : Math.max(0, still - dt*3); if(still > 4){ still = 0; rescue(me); msg('↺ 도로로 돌아왔어요', 1.8); }
  const m = G.man.find(a => a.s > G.s - 9 && a.t !== 0 && a.t !== 9); blink = m && m.s - G.s < 34 ? m.t : 0;
}

/* ---------- 운전 ---------- */
function driveCity(dt){
  const c = me, k = (keys.ArrowLeft || keys.KeyA ? 1 : 0) - (keys.ArrowRight || keys.KeyD ? 1 : 0); kSteer += clamp(k - kSteer, -dt*5, dt*5); let steer = ctl.steer || kSteer, gas = Math.max(ctl.gas, keys.ArrowUp || keys.KeyW ? 1 : 0), brake = Math.max(ctl.brake, keys.ArrowDown || keys.KeyS ? 1 : 0); const L = LEVELS[opt.level], mu = Sky.mu; gas *= .46;
  if(mode !== 'drive'){ gas = 0; brake = 1; if(c.speed < .3){ c.input.hand = true; brake = 0; } } else c.input.hand = !!keys.Space;
  if(L.assist && mode === 'drive' && c.fwd > -.5 && !(brake && c.fwd < .8)){                 // 쉬움: 핸들이 안내선을 따라가요
    const u = Math.max(0, c.fwd), P = City.along(G.P, Math.min(G.len, G.s + 3.6 + u*.55)), l = Math.hypot(P[2], P[3]) || 1, side = -clamp(steer, -.5, .5)*1.7, tx = P[0] - P[3]/l*side*1, tz = P[1] + P[2]/l*side, bx = c.x - Math.sin(c.yaw)*c.spec.b, bz = c.z - Math.cos(c.yaw)*c.spec.b, [x, z] = toLocal(c, tx-bx, tz-bz), B = c.spec.a + c.spec.b, need = Math.atan2(2*B*x, x*x + z*z), mx = Math.min(.56, B*11.5/Math.max(u*u, 1) + .085); own = smooth(.3, .65, Math.abs(steer)); manT = own > .5 ? 1.6 : manT - dt; if(G.d < 7) steer = lerp(clamp(need*1.1/mx, -1, 1), steer, own);      // 핸들을 크게 돌리면 내가 운전해요 (그동안은 천천히)
    let lim = L.limit*(mu < .6 ? .65 : 1); const t = G.man.find(m => m.s + m.L*.85 > G.s && (m.t === 1 || m.t === 3)); if(t) lim = Math.min(lim, Math.sqrt((mu < .6 ? 3.6 : 5.2)**2 + 2*1.5*mu*Math.max(0, t.s - G.s))); lim = Math.min(lim, Math.sqrt(2*1.7*mu*Math.max(0, G.len - G.s - .4)) + (G.len - G.s > 1.5 ? .7 : -.4)); lim = lerp(lim, Math.min(lim, mu < .6 ? 3.6 : 5.4), own); lim = Math.max(lim, .02); c.assist.limit = lim; if(u > lim + .5 && !brake){ gas = 0; brake = clamp((u - lim)*.22, 0, .8); }
    const f = ahead(c, u); if(G.len - G.s < .8 || f < .9){ gas = 0; brake = 1; } if(f < u*u/(2*6.5*mu) + 1.2 && u > 1){ gas = 0; brake = 1; if(tNow - warnT > 2.5){ warnT = tNow; msg('⚠️ 앞차 조심!', 1.3); } }
  } else c.assist.limit = L.limit;
  if(brake > .1){ if(c.fwd > .8) hold = true; if(hold){ c.revT = 0; if(c.fwd < .8) c.input.hand = true; } } else hold = false;      // 밟고 있으면 그대로 서 있고, 떼었다 다시 밟으면 후진
  Object.assign(c.input, {steer, gas:brake > .1 ? 0 : gas, brake});
}
/* 바로 앞 차까지 거리 */
function ahead(c, u){ let b = 99; for(const o of [...traffic.cars, ...parked.live]){ const [x, z] = toLocal(c, o.x-c.x, o.z-c.z); if(z < 2 || z > 40) continue; const q = City.along(G.P, Math.min(G.len, G.s + z)), d = Math.hypot(q[0]-o.x, q[1]-o.z); if(d < 2.2 && G.len > G.s + z) b = Math.min(b, z - c.dim.hl - o.dim.hl); } return b; }
function rescue(c){ if(!c || mode !== 'drive') return; const s = Math.min(G.s, G.len - 1), p = City.along(G.P, s), q = City.along(G.P, Math.max(0, s - .5)); c.set(p[0], p[1], Math.atan2(p[2], p[3])); for(const o of traffic.cars) if(Math.hypot(o.x-c.x, o.z-c.z) < 7){ if(o.temp) o.gone = true; else { traffic.spawn(o, c.x, c.z, () => true); o.reset(); } } camSnap = true; }

/* ---------- 매 순간 ---------- */
const hiddenTo = (x, z) => { const dx = x - camera.position.x, dz = z - camera.position.z, d = Math.hypot(dx, dz); return d > 150 || (dx*Math.sin(camYaw) + dz*Math.cos(camYaw))/d < .2; };
function tick(dt){
  tNow += dt; Sky.step(dt); me.wx = Sky.mu; traffic.mu = Sky.mu;
  if(mode === 'menu'){ me.input.hand = true; me.step(dt < .02 ? dt : .016); } else { driveCity(dt); if(mode === 'drive') runT += dt; const n = Math.max(1, Math.ceil(dt*240 - .01)), h = dt/n; for(let q = 0; q < n; q++){ me.step(h); if(q % 2 === 0) hits(); } }
  Wild.step(dt); traffic.step(dt, me.x, me.z, hiddenTo); for(const r of parked.live) r.slideStep(dt, Sky.mu); chain(); let ch = false; for(const s of sig) if(s.step(dt)) ch = true; if(ch || tNow - (W.st || 0) > .3){ W.st = tNow; W.setSignals(sig); }
  people.step(dt, me.x, me.z, me); if(mode === 'drive') rules(dt);
}
let camSnap = true, camYaw = 0, orbit = .5; const cp = new THREE.Vector3(), ct = new THREE.Vector3();
function cam(dt){
  const port = innerHeight > innerWidth, c = me; let dy = c.yaw - camYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  if(mode === 'menu'){ orbit += dt*.12; const r = port ? 11 : 7; camera.position.set(c.x + Math.sin(c.yaw + orbit)*r, 1.55, c.z + Math.cos(c.yaw + orbit)*r); camYaw = c.yaw + orbit + Math.PI; ct.set(c.x, .85, c.z); camera.lookAt(ct); camera.fov = port ? 48 : 44; const p = $('menuCard').getBoundingClientRect(); if(port) camera.setViewOffset(innerWidth, innerHeight, 0, (innerHeight - p.top)/2 - 26, innerWidth, innerHeight); else camera.setViewOffset(innerWidth, innerHeight, (innerWidth - p.left)/2, 0, innerWidth, innerHeight); camera.updateProjectionMatrix(); return; }
  if(camera.view && camera.view.enabled) camera.clearViewOffset(); camYaw += camSnap ? dy : dy*(1 - Math.exp(-dt*4.5)); if(mode === 'done') camYaw += dt*.6;
  if(camMode && mode !== 'done'){ const S = SHAPES[c.type], fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), f = S.cab[1] + .05; camera.position.set(c.x + fx*f, c.y - c.spec.cg + S.roof[4][1] - .22, c.z + fz*f); ct.set(c.x + fx*30, c.y + .7 + c.pitch*30, c.z + fz*30); camera.lookAt(ct); }
  else { const back = (port ? 8.2 : 6.6) + c.speed*.03, hi = port ? 3.3 : 2.5, sx = Math.sin(camYaw), sz = Math.cos(camYaw); cp.set(c.x - sx*back, hi, c.z - sz*back); camera.position.copy(cp); ct.set(c.x + sx*6, port ? 1.0 : 1.35, c.z + sz*6); camera.lookAt(ct); }
  if(shake > .003){ camera.position.x += (Math.random()-.5)*shake; camera.position.y += (Math.random()-.5)*shake; shake *= Math.exp(-dt*7); }
  const f = (port ? 66 : 56) + Math.min(8, c.speed*.3); camera.fov = camSnap ? f : camera.fov + (f - camera.fov)*Math.min(1, dt*3); camera.updateProjectionMatrix(); camSnap = false;
}
function carLights(c, type, brake, bl, haz){ const S = SHAPES[type], fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), on = Math.max(Sky.gray, 0), b = c.view ? c.view.bust : [0,0,0,0], y = S.ev ? .72 : S.clad ? .85 : .68, P = (x, z, h, r, g, u, s) => lightAt(c.x + fx*z + fz*x, h, c.z + fz*z - fx*x, r, g, u, s), w = S.tr*.92, zf = S.len - .06, zr = S.top[0][0] + .02, fl = tNow*1.6 % 1 < .5;
  if(on > .05) for(const s of [1,-1]) if(!b[s > 0 ? 0 : 1]) P(s*w*.92, zf, y, .75*on, .78*on, .72*on, .85); for(const s of [1,-1]) if(!b[s > 0 ? 2 : 3]){ if(brake) P(s*w*.92, zr, y + .16, .85, .06, .03, .55); else if(on > .05) P(s*w*.92, zr, y + .16, .32*on, .02, .01, .45); }
  if(fl && (bl || haz)) for(const s of [1,-1]) if(haz || (bl === 1) === (s > 0)) for(const z of [zf - .1, zr]) P(s*w*1.02, z, y, 1, .48, .04, .5); }
function draw(dt){
  Wheels.begin(); gN = 0; const c = me, base = c.y - c.spec.cg, stat = c.spec.m*G9/4/c.spec.k, gy = City.heightAt(c.x, c.z); let gl = 0, gp = 0; c.w.forEach((w, n) => { gl += w.y*(n%2 ? -1 : 1)/(4*c.spec.tw); gp += w.y*(n<2 ? 1 : -1)/(2*(c.spec.a+c.spec.b)); }); c.wspin = c.w.map(w => w.spin);
  c.view.put(c, base, -(gp + (c.pitch-gp)*1.5), gl + (c.roll-gl)*1.5, c.w.map(w => w.y - base)); c.view.brake(c.input.brake > .1); carLights(c, c.type, c.input.brake > .1, blink, 0);
  for(const o of traffic.cars){ if(Math.hypot(o.x-c.x, o.z-c.z) > 260){ o.view.g.visible = false; continue; } o.view.g.visible = true; o.view.far(Math.hypot(o.x-camera.position.x, o.z-camera.position.z) > 26); o.view.put(o, City.heightAt(o.x, o.z), o.pitch, o.roll); o.view.brake(o.brake); if(Math.hypot(o.x-c.x, o.z-c.z) < 130) o.bike ? bikeLights(o) : carLights(o, o.type, o.brake, o.wild && o.wild.bl !== undefined ? o.wild.bl : o.turn && ((o.seg === 0 && o.e.s1 - o.s < 28) || o.seg === 1) ? o.turn : 0, o.free && o.crash > 1); }
  for(const o of parked.live) o.view.put(o, City.heightAt(o.x, o.z), 0, 0); parked.near(c.x, c.z); for(const r of parked.items) if(!r.awake && Math.hypot(r.x-c.x, r.z-c.z) < 60) shadowAt(r, SHAPES[r.type], 0); Wheels.end();
  for(const g of W.glow){ const d = Math.hypot(g[0]-c.x, g[2]-c.z); if(d < 150){ const h = g[3]; lightAt(g[0], g[1], g[2], (h >> 16)/255*.8, (h >> 8 & 255)/255*.8, (h & 255)/255*.8, .9 + Sky.gray*.9); } } if(Sky.gray > .6) for(const l of W.lamps) if(Math.hypot(l[0]-c.x, l[2]-c.z) < 110) lightAt(l[0], l[1]-.1, l[2], .5*Sky.gray, .42*Sky.gray, .28*Sky.gray, 1.5);
  glG.setDrawRange(0, gN); glG.attributes.position.needsUpdate = glG.attributes.c.needsUpdate = true; people.draw(Sky.rain > .25);
  /* 바퀴 자국: 눈 위에는 늘 남고, 비 오는 날은 물보라 */
  if(dt && mode !== 'menu'){ const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); c.w.forEach((w, n) => { const x = c.x + fx*w.fx + fz*w.ly, z = c.z + fz*w.fx - fx*w.ly, a = Math.max(w.load > 0 ? w.slide*(1 - Sky.wet*.8) : 0, w.load > 0 ? smooth(.15, .5, Sky.snow)*.55 : 0); skid(w, x, w.y, z, fz, -fx, a, false); if(w.load > 0 && n > 1 && c.speed > 4 && Math.random() < dt*c.speed*(Sky.wet*1.6 + Sky.snow*.8)) puff(x, .12, z, c.vx*.35 + (Math.random()-.5), .8 + Math.random(), c.vz*.35 + (Math.random()-.5), .4, .16, 0, .5 + Math.random()*.4); if(w.slide > .3 && Sky.wet < .3 && Sky.snow < .2 && Math.random() < dt*w.slide*28) puff(x, .18, z, c.vx*.25, .7, c.vz*.25, .7, .22*w.slide, 0, .8); });
    if(c.view.dmg > 16 && Math.random() < dt*9) puff(c.x + fx*1.7, 1.05, c.z + fz*1.7, c.vx*.6, 1.2, c.vz*.6, .45, .3, 0, 1.4); }
  chevrons(); W.ferris.step(tNow*.09);
}
/* 길 위에 떠 있는 파란 화살표 */
let chev = null; function chevrons(){ if(!chev){ const s = new THREE.Shape(); [[-.62,0],[0,.62],[.62,0],[.62,.36],[0,.98],[-.62,.36]].forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI/2); g.rotateY(Math.PI); chev = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({color:0x1f9dff, transparent:true, opacity:.72, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-5, polygonOffsetUnits:-5, side:THREE.DoubleSide, toneMapped:false}), 18); chev.frustumCulled = false; chev.renderOrder = 2; scene.add(chev); }
  chev.visible = mode === 'drive' && !!G && opt.level < 2; if(!chev.visible) return; let n = 0; const o = (tNow*3.2) % 4.2, b = Math.ceil((G.s + 4)/4.2)*4.2; for(let q = 0; q < 14; q++){ const s = b + q*4.2 + o - 4.2; if(s > G.len || s < G.s + 3.5) continue; const p = City.along(G.P, s); chev.setMatrixAt(n++, mat4(p[0], .03, p[1], Math.atan2(p[2], p[3]))); } chev.count = n; chev.instanceMatrix.needsUpdate = true; }

/* ---------- 화면 글자·지도 ---------- */
const mc = $('map').getContext('2d'); let msgT = 0, hudT = 0; const msg = (t, s) => { $('msg').textContent = t; msgT = s || 2; };
function big(t, cls){ const e = $('big'); e.textContent = t; e.className = 'big'; void e.offsetWidth; e.className = 'big go ' + (cls || ''); }
function hud(dt){
  if(msgT > 0 && (msgT -= dt) <= 0) $('msg').textContent = ''; hudT += dt; if(hudT < .08) return; hudT = 0; $('kmh').textContent = Math.round(me.speed*3.6); $('gear').textContent = me.fwd < -.4 ? 'R 후진' : 'km/h'; if(!G) return; const m = G.man.find(a => a.s > G.s - 3 && a.t !== 0), d = Math.max(0, m.s - G.s); $('navI').textContent = {1:'⬅️', 3:'➡️', 9:'🏁'}[m.t]; $('navD').textContent = d > 15 ? `${Math.round(d/10)*10}m` : '지금!'; $('navT').textContent = m.t === 9 ? '도착' : NAMEDIR[m.t]; $('dLeft').textContent = `남은 거리 ${Math.round(Math.max(0, G.len - G.s)/10)*10}m`;
  const a = traffic.meAt, S = a && sig[a.e.b.id], on = S && S.on && a.e.s1 - a.s < 85 && a.e.s1 - a.s > -3; $('tl4').classList.toggle('off', !on); if(on){ const l = S.look(a.e.k); $('tl4').dataset.l = l; $('tlT').textContent = l === 'g' ? '가도 돼요' : l === 'y' ? '멈출 준비!' : '멈춰요!'; } map();
}
function map(){
  const g = mc, Z = 1.15, X = x => x*Z; g.setTransform(1,0,0,1,0,0); g.clearRect(0, 0, 300, 300); g.save(); g.beginPath(); g.arc(150, 150, 146, 0, 7); g.clip(); g.fillStyle = 'rgba(28,38,46,.86)'; g.fillRect(0, 0, 300, 300); g.translate(150, 190); g.rotate(me.yaw); g.scale(-Z, -Z); g.translate(-me.x, -me.z); g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = '#66727c'; for(const e of City.edges) if(e.id < e.rev.id){ g.lineWidth = e.half*2; g.beginPath(); g.moveTo(e.a.x, e.a.z); g.lineTo(e.b.x, e.b.z); g.stroke(); }
  if(G){ g.strokeStyle = '#27a4ff'; g.lineWidth = 6.5; g.beginPath(); G.P.p.forEach((p, i) => { if(G.P.s[i] >= G.s - 3) g.lineTo(p[0], p[1]); }); g.stroke(); g.fillStyle = '#ff4a5a'; g.beginPath(); g.arc(dest.x, dest.z, 9, 0, 7); g.fill(); }
  for(const n of City.nodes){ if(!sig[n.id].on || Math.hypot(n.x-me.x, n.z-me.z) > 170) continue; const e = traffic.meAt && traffic.meAt.e, l = e && e.b === n ? sig[n.id].look(e.k) : null; if(l){ g.fillStyle = {r:'#ff3a2a', y:'#ffc21a', g:'#2be36f'}[l]; g.beginPath(); g.arc(n.x, n.z, 7, 0, 7); g.fill(); } }
  g.fillStyle = '#fff'; for(const c of traffic.cars) if(Math.hypot(c.x-me.x, c.z-me.z) < 160){ g.beginPath(); g.arc(c.x, c.z, 3, 0, 7); g.fill(); } g.restore(); g.setTransform(1,0,0,1,150,190); g.fillStyle = '#ffd23f'; g.strokeStyle = '#1a1400'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -15); g.lineTo(11, 12); g.lineTo(0, 6); g.lineTo(-11, 12); g.closePath(); g.fill(); g.stroke(); g.setTransform(1,0,0,1,0,0); g.lineWidth = 6; g.strokeStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(150, 150, 145, 0, 7); g.stroke();
}

/* ---------- 메뉴 ---------- */
function drawMenu(){
  $('cName').textContent = CARS[opt.car].name; $('cDesc').textContent = CARS[opt.car].desc; const chips = (id, list, cur, set) => { $(id).innerHTML = list.map(([a, b], i) => `<button data-i="${i}" class="${i === cur ? 'on' : ''}"><i>${a}</i>${b}</button>`).join(''); $(id).querySelectorAll('button').forEach(b => b.onclick = () => { set(+b.dataset.i); saveOpt(); drawMenu(); }); };
  chips('skies', SKIES, opt.wx, i => { opt.wx = i; Sky.set(); }); chips('levels', LEVELS.map(l => [l.icon, l.name]), opt.level, i => opt.level = i); chips('places', [['🎲','아무 데나'], ...PLACES.map(p => [p.icon, p.name])], opt.dest + 1, i => opt.dest = i - 1); $('lDesc').textContent = LEVELS[opt.level].desc; $('rec').textContent = `🏁 도착 ${+store.get('ct_n') || 0}번 · 💯 감점 없이 ${+store.get('ct_p') || 0}번`; for(const b of ['bSnd','bSnd2']) $(b).textContent = opt.sound ? '🔊' : '🔇'; $('bColor').style.background = '#' + PAINTS[colorOf(opt.car)][1].toString(16).padStart(6, '0');
}
const pickCar = d => { opt.car = TYPES[(TYPES.indexOf(opt.car) + d + TYPES.length) % TYPES.length]; saveOpt(); setCar(); drawMenu(); };
function toMenu(){ mode = 'menu'; Wild.clear(); G = null; blink = 0; camMode = 0; for(const id of ['over','pause']) hide(id); document.body.classList.remove('racing'); setCar(); const e = City.edges.find(q => q.lanes > 1 && q.len > 100 && q.a.i === 0 && q.a.j === 2) || City.edges[0]; me.set(...City.at(e, e.len*.5, e.R.off[e.lanes-1]), Math.atan2(e.dx, e.dz)); Sky.set(); parked.reset(); setTraffic(14, true); for(const p of people.list) people.place(p, me.x, me.z, true); traffic.meAt = null; show('menu'); drawMenu(); if(eng) sound(me, false); }
function wire(){
  $('cPrev').onclick = () => pickCar(-1); $('cNext').onclick = () => pickCar(1); $('bColor').onclick = () => { opt.cc[opt.car] = (colorOf(opt.car) + 1) % PAINTS.length; saveOpt(); setCar(); drawMenu(); }; $('bStart').onclick = () => newTrip(); $('bNext').onclick = () => newTrip('next'); $('bRetry').onclick = () => newTrip(); $('bHome').onclick = goLauncher; $('bMenu').onclick = $('bQuit').onclick = toMenu; $('bCam').onclick = () => { camMode ^= 1; camSnap = true; }; $('bReset').onclick = () => rescue(me);
  $('bSnd').onclick = $('bSnd2').onclick = () => { opt.sound = !opt.sound; saveOpt(); audioOn(); if(eng) eng.out.gain.value = opt.sound ? 1 : 0; drawMenu(); }; $('bPause').onclick = pause; $('bResume').onclick = () => { if(mode === 'pause'){ mode = 'drive'; hide('pause'); last = performance.now(); } };
}
function pause(){ if(mode === 'drive'){ mode = 'pause'; show('pause'); if(eng) sound(me, false); } }
document.addEventListener('visibilitychange', () => { if(document.hidden) pause(); });
window.__androidBack = () => { if(mode === 'drive') pause(); else if(mode === 'pause') $('bResume').click(); else if(mode === 'over' || mode === 'done') toMenu(); else goLauncher(); return true; };
let rainS = null, tickT = 0; function extraSound(dt){
  if(!eng) return; if(!rainS){ const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = eng.nb; s.loop = true; f.type = 'highpass'; f.frequency.value = 1400; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(eng.out); s.start(); rainS = g; } rainS.gain.setTargetAtTime(mode === 'pause' ? 0 : Sky.rain*.075, AC.currentTime, .3);
  if(blink && mode === 'drive'){ tickT += dt; if(tickT > .31){ tickT = 0; beep(1900, .02, .05, 'square'); } }
}
const horn = c => { if(Math.hypot(c.x-me.x, c.z-me.z) < 30){ beep(415, .35, .10, 'sawtooth'); beep(523, .35, .10, 'sawtooth'); } };

/* ---------- 매 프레임 ---------- */
let last = 0, fAvg = 16, fN = 0;
function frame(now){
  requestAnimationFrame(frame); const raw = now - last, dt = Math.min(.05, raw/1000); last = now; if(dt <= 0) return; steerStep(dt, me ? me.input.steer : 0); WX.time.value = now/1000 % 1000;
  if(mode !== 'pause'){ tick(dt); particles(dt); cam(dt); draw(dt); if(mode !== 'menu'){ hud(dt); sound(me, true); } } extraSound(dt); render();
  if(raw < 200 && !QS.has('hq')){ fAvg += (raw - fAvg)*.05; if(++fN > 80){ if(fAvg > 25){ if(qual < RATIOS.length-1 && RATIOS[qual] > 1.2){ qual++; resize(); } else if(mirror){ mirror = false; } else if(sun.shadow.mapSize.x > 1024){ sun.shadow.mapSize.set(1024, 1024); if(sun.shadow.map){ sun.shadow.map.dispose(); sun.shadow.map = null; } renderer.shadowMap.type = THREE.PCFShadowMap; } else if(qual < RATIOS.length-1){ qual++; resize(); } } fN = 0; } }
}
function render(){
  const f = me, a = mode === 'menu' ? 0 : 24; sun.target.position.set(Math.round((f.x + Math.sin(camYaw)*a)*4)/4, 0, Math.round((f.z + Math.cos(camYaw)*a)*4)/4); sun.position.copy(sun.target.position).addScaledVector(SUN, 190); sky.position.copy(camera.position); dropU.cam.value.copy(camera.position); dropU.vel.value.set(me.vx, 0, me.vz); pM.uniforms.h.value = dropU.h.value = renderer.domElement.height/(2*Math.tan(camera.fov*Math.PI/360));
  if(skDirty){ skG.attributes.position.needsUpdate = skG.attributes.color.needsUpdate = true; skDirty = false; } drawMirror(); renderer.render(scene, camera);
}
async function init(){
  const I = {}; await Promise.all(Object.entries(IMGS).map(([k, u]) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { I[k] = i; ok(); }; i.onerror = no; i.src = u; }))); await new Promise(r => setTimeout(r, 30));
  ENV.clear = envFrom(I.env_clear, 1.15, .55); ENV.gray = envFrom(I.env_gray, .62, .9); const M = buildMats(I); W = buildCity(scene, M, I); W.M = M; scene.add(Wheels.m, Wheels.l, Wheels.s); sig = City.nodes.map((n, i) => new Signal(n, i)); traffic = new Traffic(sig, Date.now() % 9999); traffic.honk = horn; parked = new Parked(scene, W.park, rng(8)); people = new People(scene, sig, 34); traffic.people = people.list; wire(); toMenu(); W.setSignals(sig); $('load').remove(); last = performance.now(); requestAnimationFrame(frame);
}
init().catch(e => { $('load').textContent = '도시를 만들지 못했어요. 다시 열어 주세요.'; console.error(e); });
