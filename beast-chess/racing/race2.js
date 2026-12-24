let kSteer = 0;
function drive(c, dt){
  const k = (keys.ArrowLeft || keys.KeyA ? 1 : 0) - (keys.ArrowRight || keys.KeyD ? 1 : 0); kSteer += clamp(k - kSteer, -dt*6, dt*6);
  let steer = ctl.steer || kSteer, gas = Math.max(ctl.gas, keys.ArrowUp || keys.KeyW ? 1 : 0), brake = Math.max(ctl.brake, keys.ArrowDown || keys.KeyS ? 1 : 0); const hand = !!(ctl.hand || keys.Space), L = LEVELS[opt.level];
  if(L.assist){                                                          // 쉬움: 가속·브레이크는 저절로, 핸들도 살짝 도와줘요
    // 핸들은 '도로 위 어느 쪽으로 갈지'를 정해요. 도로 밖으로 나가려고 하면 부드럽게 막아줘요
    const line = Track.line[Track.at(c.i + 6)], side = clamp(line + steer*5.2, -5, 5) - line, p = pilot(c, gas ? .92 : .78, side), room = 1 - smooth(2.5, 5.2, c.d*Math.sign(steer));
    steer = clamp(p.steer + steer*.22*room, -1, 1);
    if(!brake){ gas = p.gas; brake = p.brake; } else gas = 0;
  }
  Object.assign(c.input, {steer, gas:brake > .1 && !L.assist ? 0 : gas, brake, hand});
}
function rescue(c){ if(!c || mode !== 'race' || c.done) return; const p = c.prog; c.place(c.i, clamp(c.d, -3, 3)); c.prog = p; c.stuck = 0; for(const w of c.w) w.pk = null; }

/* ---------- 경주 ---------- */
function startRace(isTrial){
  audioOn(); trial = isTrial; clearCars(); const L = LEVELS[opt.level];
  const n = trial ? 1 : 6, slot = trial ? 0 : 5;
  me = addCar(opt.car, opt.color, 7, '나'); me.assist = {limit:L.limit, esc:L.esc}; putOnGrid(me, slot);
  if(!trial){ const cl = PAINTS.map((p, i) => i).filter(i => i !== opt.color && i !== 8).sort(() => Math.random() - .5), rv = TYPES.filter(t => t !== opt.car).map(t => [Math.random(), t]).sort((a, b) => a[0] - b[0]).map(a => a[1]); for(let q = 0; q < 5; q++){ const c = addCar(rv[q], rv[q] === 'santafe' ? 8 : cl[q], [3,12,8,21,16][q], NAMES[q]); c.skill = lerp(L.ai[1], L.ai[0], q/4); c.assist = {limit:0, esc:1.2}; putOnGrid(c, q); } }
  resetScene();
}
function resetScene(){
  const L = LEVELS[opt.level]; mode = 'count'; countT = 0; raceT = 0; lastN = -1; finishN = 0; skP.fill(0); skC.fill(0); skDirty = true;
  for(const id of ['menu','results','pause']) hide(id); $('bAgain').hidden = $('bAgain').disabled = false; document.body.classList.remove('watch'); document.body.classList.add('racing'); document.body.classList.toggle('easy', !!L.assist); camSnap = true; $('msg').textContent = '';
}
function toMenu(){ mode = 'menu'; for(const id of ['results','pause']) hide(id); document.body.classList.remove('racing', 'watch'); clearCars(); showCar(); show('menu'); sound({type:opt.car, rpm:900, input:{gas:0}, w:[], speed:0}, false); drawMenu(); }
function big(t, cls){ const e = $('big'); e.textContent = t; e.className = 'big'; void e.offsetWidth; e.className = 'big go ' + (cls || ''); }
let lastN = -1, msgT = 0; const msg = (t, s) => { $('msg').textContent = t; msgT = s || 2; };
function progress(c, dt){
  let di = c.i - Track.at(Math.round(c.prog)); if(di < -Track.N/2) di += Track.N; if(di > Track.N/2) di -= Track.N; c.prog = Math.round(c.prog) + di;
  if(c.rem){ c.lap = Math.max(0, Math.floor(c.prog/Track.N)); return; }
  if(c.done) return; c.lapT = mp.on ? raceT - c.lap0 : c.lapT + dt;
  if(c.prog >= (c.lap + 1)*Track.N){
    c.lap++; c.laps.push(c.lapT); const t = c.lapT; if(c.best == null || t < c.best) c.best = t; c.lapT = 0; c.lap0 = raceT;
    if(c === me){ const key = 'rc_lap', old = +store.get(key) || Infinity; if(t < old){ store.set(key, t); msg(`🎉 최고 기록! ${fmt(t)}`, 3); beep(880, .3, .16, 'triangle', 1320); } else msg(`${c.lap}바퀴 ${fmt(t)}`, 2.4); if(c.lap === LAPS - 1){ big('마지막 바퀴!', 'small'); beep(740, .4, .15, 'triangle'); } }
    if(c.lap >= LAPS){ c.done = raceT; c.place_ = ++finishN; if(c === me) finish(); }
  }
}
function finish(){
  if(mp.on){ mode = 'done'; doneT = 0; mp.doneAt = Date.now(); big('🏁 완주!'); fanfare(false); return; }      // 친구 경주는 모두의 기록을 모아서 등수를 정해요
  mode = 'done'; doneT = 0; const win = me.place_ === 1; big(trial ? '완주!' : win ? '🏆 1등!' : `${me.place_}등!`); fanfare(win || trial);
  if(!trial){ store.set('rc_n', (+store.get('rc_n') || 0) + 1); if(win) store.set('rc_win', (+store.get('rc_win') || 0) + 1); }
  setTimeout(() => { if(mode === 'done') results(); }, 3200);
}
let doneT = 0;
const ranking = () => cars.slice().sort((a, b) => a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.prog - a.prog);
function results(){
  const r = ranking(), p = me.place_; $('rTitle').textContent = trial ? '⏱️ 기록 재기 끝!' : p === 1 ? '🏆 우승!' : p <= 3 ? `🏅 ${p}등! 시상대에 올랐어요` : `${p}등! 다음엔 더 빠르게!`;
  $('rList').innerHTML = trial ? me.laps.map((t, i) => `<div class="${t === me.best ? 'me' : ''}"><b>${i+1}바퀴</b><span>${fmt(t)}</span></div>`).join('') : r.map((c, i) => `<div class="${c === me ? 'me' : ''}"><b>${i+1}</b><i style="background:#${PAINTS[c.color][1].toString(16).padStart(6,'0')}"></i><em>${c.name}</em><span>${c.done ? fmt(c.done) : '달리는 중'}</span></div>`).join('');
  $('rBest').textContent = `이번 최고 바퀴 ${fmt(me.best)} · 내 최고 기록 ${fmt(+store.get('rc_lap') || null)}`; show('results');
}
/* 앞차를 피해서 옆으로 비켜 달리기 */
function avoid(c, dt){
  let want = 0; for(const o of cars){ if(o === c) continue; let ahead = (o.prog - c.prog)*Track.step; if(ahead > -4 && ahead < 8 + c.fwd*.55 && Math.abs(o.d - c.d) < 2.7) want = (c.d >= o.d ? 1 : -1)*(o.d > 3 ? -2.8 : o.d < -3 ? 2.8 : (c.d >= o.d ? 2.8 : 2.8)) * (Math.abs(o.d) > 3 ? (c.d >= o.d ? 1 : -1) : 1); }
  c.off += clamp(want - c.off, -dt*3, dt*3); return c.off;
}
function stepAll(dt){
  const run = mode === 'race' || mode === 'done';
  for(const c of cars){
    if(!run){ c.input.gas = c === me && mode === 'count' ? Math.max(ctl.gas, keys.ArrowUp ? 1 : 0)*.0 : 0; c.input.brake = 0; c.input.hand = true; c.input.steer = c === me ? ctl.steer || kSteer : 0; continue; }
    if(c === me && !c.done){ drive(c, dt); }
    else if(c.rem && !c.done) followFriend(c, dt);
    else {
      avoid(c, dt);
      const gap = me && !me.done ? clamp((me.prog - c.prog)*Track.step/260, -1, 1) : 0;                                // 너무 벌어지지 않게 살짝 맞춰줘요
      Object.assign(c.input, pilot(c, c === me ? .6 : c.skill*(1 + gap*.09), c.off), {hand:false}); if(c.done && c.done < raceT - 3) c.input.gas = Math.min(c.input.gas, .35);
    }
    // 벽에 끼거나 거꾸로 서면 도로 가운데로 다시 놓아줘요
    if(c.rem && !c.done) continue;
    const auto = c !== me || LEVELS[opt.level].assist, turned = Math.sin(c.yaw)*Track.tx[c.i] + Math.cos(c.yaw)*Track.tz[c.i] < 0;
    c.stuck = (c.speed < 2 && c.input.gas > .1 && raceT > 2) || (auto && turned) ? c.stuck + dt : Math.max(0, c.stuck - dt*2); if(c.stuck > (auto ? 2 : 3)){ const p = c.prog; c.place(c.i, 0); c.prog = p; c.stuck = 0; }
  }
  const n = Math.max(1, Math.ceil(dt*240 - .01)), h = dt/n;
  for(let q = 0; q < n; q++){ for(const c of cars) c.step(h); for(let a = 0; a < cars.length; a++) for(let b = a+1; b < cars.length; b++) collide(cars[a], cars[b]); }
  if(run) for(const c of cars) progress(c, dt);
}
function tick(dt){
  if(mode === 'pause') return;
  if(mp.on) raceT = Math.max(0, mpClock());
  if(mode === 'count'){
    countT = mp.on ? mpClock() + 3.8 : countT + dt; const n = 3 - Math.floor(countT - .8); world.lamps.forEach((l, i) => { l.material.emissive.setHex(0xff1a0a); l.material.emissiveIntensity = countT > .8 + i*.6 ? 3 : 0; });
    if(countT > .8 && n !== lastN && n > 0 && n <= 3){ lastN = n; big(n); beep(440, .25, .2, 'square'); }
    if(countT >= 3.8){ mode = 'race'; lastN = -1; big('출발!'); beep(880, .6, .2, 'square'); world.lamps.forEach(l => { l.material.emissive.setHex(0x18ff50); l.material.emissiveIntensity = 3; }); }
  } else if(!mp.on && (mode === 'race' || mode === 'done')) raceT += dt;
  if(mode !== 'menu') stepAll(dt);
}

/* ---------- 카메라 ---------- */
let camSnap = true, camYaw = 0, orbit = .6; const cp = new THREE.Vector3(), ct = new THREE.Vector3();
function cam(dt, now){
  const port = innerHeight > innerWidth;
  if(mode === 'menu'){
    const c = cars[0]; if(!c) return; orbit += dt*.22; const r = port ? 11 : 6.6; qv.set(c.x, c.y + .1, c.z);
    camera.position.set(c.x + Math.sin(c.yaw + orbit)*r, c.y + 1.05, c.z + Math.cos(c.yaw + orbit)*r); camera.lookAt(qv); camera.fov = port ? 48 : 40;
    const p = $('menuCard').getBoundingClientRect(); if(port) camera.setViewOffset(innerWidth, innerHeight, 0, (innerHeight - p.top)/2 - 26, innerWidth, innerHeight); else camera.setViewOffset(innerWidth, innerHeight, (innerWidth - p.left)/2, 0, innerWidth, innerHeight);
    camera.updateProjectionMatrix(); return;
  }
  if(camera.view && camera.view.enabled) camera.clearViewOffset();
  const c = (mp.on && mp.watch) || me, own = c === me, sp = c.speed; let vy = sp > 4 && c.fwd > 0 ? c.yaw + clamp(c.beta, -.7, .7)*.55 : c.yaw;
  if(camSnap) camYaw = vy; let d = vy - camYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); camYaw += d*(1 - Math.exp(-dt*6.5));
  if(mode === 'done' && own){ doneT += dt; camYaw += dt*Math.min(1.1, doneT*.5); }
  if(camMode && own && mode !== 'done'){
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); const cf = SHAPES[c.type].cab[1] + .05; camera.position.set(c.x + fx*cf, c.y - c.spec.cg + SHAPES[c.type].roof[4][1] - .22, c.z + fz*cf); ct.set(c.x + fx*30, c.y + .5 + c.pitch*30, c.z + fz*30); camera.up.set(-fz*c.roll*.6, 1, fx*c.roll*.6); camera.lookAt(ct); camera.up.set(0, 1, 0);
  } else {
    const back = (port ? 7.4 : 5.9) + clamp(c.ax, -8, 8)*.045 + sp*.012, hi = port ? 2.9 : 2.05, sx = Math.sin(camYaw), sz = Math.cos(camYaw);
    cp.set(c.x - sx*back, c.y + hi, c.z - sz*back); if(camSnap) camera.position.copy(cp); else { camera.position.x = cp.x; camera.position.z = cp.z; camera.position.y += (cp.y - camera.position.y)*(1 - Math.exp(-dt*9)); }
    ct.set(c.x + sx*4.5, c.y + (port ? .55 : .75), c.z + sz*4.5); camera.lookAt(ct);
  }
  if(shake > .003){ camera.position.x += (Math.random()-.5)*shake; camera.position.y += (Math.random()-.5)*shake; shake *= Math.exp(-dt*7); }
  if(c.w.some(w => w.surf && w.load > 0)) camera.position.y += (Math.random()-.5)*Math.min(.03, sp*.0012);
  const f = (port ? 66 : 54) + Math.min(17, sp*.30); camera.fov = camSnap ? f : camera.fov + (f - camera.fov)*Math.min(1, dt*3); camera.updateProjectionMatrix(); camSnap = false;
}

/* ---------- 계기판과 작은 지도 ---------- */
const gc = $('gauge').getContext('2d'), mc = $('map').getContext('2d'); let mapBg = null;
{ const T = Track; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for(let i = 0; i < T.N; i++){ a = Math.min(a, T.x[i]); b = Math.max(b, T.x[i]); c = Math.min(c, T.z[i]); d = Math.max(d, T.z[i]); }
  const s = Math.min(236/(b-a), 236/(d-c)); mapBg = {f:(x, z) => [150 - (x-(a+b)/2)*s, 150 - (z-(c+d)/2)*s]}; }
function gauge(c){
  const g = gc, R = 118; g.clearRect(0, 0, 260, 260); g.save(); g.translate(130, 130); g.fillStyle = 'rgba(10,13,18,.62)'; g.beginPath(); g.arc(0, 0, 126, 0, 7); g.fill();
  const A0 = Math.PI*.75, A1 = Math.PI*2.25, r = clamp(c.rpm/8000, 0, 1); g.lineWidth = 11; g.strokeStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.arc(0, 0, R-12, A0, A1); g.stroke(); g.strokeStyle = '#e02a20'; g.beginPath(); g.arc(0, 0, R-12, lerp(A0, A1, .85), A1); g.stroke();
  g.strokeStyle = r > .85 ? '#ff5040' : '#ffd23f'; g.beginPath(); g.arc(0, 0, R-12, A0, lerp(A0, A1, r)); g.stroke(); g.fillStyle = 'rgba(255,255,255,.75)'; g.font = 'bold 15px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; for(let q = 0; q <= 8; q++){ const a = lerp(A0, A1, q/8); g.fillText(q, Math.cos(a)*(R-34), Math.sin(a)*(R-34)); }
  g.fillStyle = '#fff'; g.font = '900 66px Arial'; g.fillText(Math.round(c.speed*3.6), 0, -2); g.font = 'bold 17px Arial'; g.fillStyle = 'rgba(255,255,255,.7)'; g.fillText('km/h', 0, 42); g.fillStyle = '#ffd23f'; g.font = '900 34px Arial'; g.fillText(c.fwd < -.5 ? 'R' : SHAPES[c.type].ev ? 'D' : c.gear, 0, 80); g.restore();
}
function minimap(){
  const g = mc, T = Track; g.clearRect(0, 0, 300, 300); g.lineJoin = 'round'; for(const [w, col] of [[17,'rgba(10,13,18,.6)'],[9,'#fff']]){ g.lineWidth = w; g.strokeStyle = col; g.beginPath(); for(let i = 0; i < T.N; i += 6){ const p = mapBg.f(T.x[i], T.z[i]); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.closePath(); g.stroke(); }
  for(const c of cars.slice().reverse()){ const p = mapBg.f(c.x, c.z); g.beginPath(); g.arc(p[0], p[1], c === me ? 13 : 9, 0, 7); g.fillStyle = '#' + PAINTS[c.color][1].toString(16).padStart(6, '0'); g.fill(); g.lineWidth = c === me ? 5 : 3; g.strokeStyle = c === me ? '#ffd23f' : '#111'; g.stroke(); }
}
let hudT = 0, wrongT = 0;
function hud(dt){
  gauge((mp.on && mp.watch) || me); hudT += dt; if(msgT > 0 && (msgT -= dt) <= 0) $('msg').textContent = ''; if(hudT < .1) return; hudT = 0; minimap();
  $('pos').innerHTML = trial ? '⏱️' : `${(!mp.on && me.place_) || ranking().indexOf(me) + 1}<small>/${cars.length}</small>`; $('lap').textContent = `${clamp(me.lap + 1, 1, LAPS)}/${LAPS} 바퀴`; $('time').textContent = fmt(me.done || raceT); $('lapt').textContent = '이번 바퀴 ' + fmt(me.done ? me.laps[LAPS-1] : me.lapT);
  const back = me.fwd > 3 && Math.sin(me.yaw)*Track.tx[me.i] + Math.cos(me.yaw)*Track.tz[me.i] < -.3; wrongT = back ? wrongT + .1 : 0; if(wrongT > .7 && mode === 'race') msg('↩️ 반대 방향이에요!', .5);
}

/* ---------- 메뉴 ---------- */
function showCar(){ clearCars(); const c = addCar(opt.car, opt.color, 7, '나'); putOnGrid(c, 0); c.input.hand = true; c.steer = .28; syncCar(c, 0); }
const bar = (t, v) => `<div class="st"><span>${t}</span><i><b style="width:${v}%"></b></i></div>`;
const STATS = {avante:[90,95,45], santafe:[86,66,85], tucson:[84,74,90], creta:[80,80,92], ioniq5:[96,78,50], casper:[72,90,72], sonata:[92,92,48], palisade:[88,62,84], grandeur:[93,88,42]};
function drawMenu(){
  const C = CARS[opt.car], s = STATS[opt.car]; $('cName').textContent = C.name; $('cDesc').textContent = C.desc; $('cStat').innerHTML = bar('속도', s[0]) + bar('코너', s[1]) + bar('잔디', s[2]);
  $('colors').innerHTML = PAINTS.map((p, i) => `<button data-c="${i}" aria-label="${p[0]}" class="${i === opt.color ? 'on' : ''}" style="background:#${p[1].toString(16).padStart(6,'0')}"></button>`).join('');
  $('levels').innerHTML = LEVELS.map((l, i) => `<button data-l="${i}" class="${i === opt.level ? 'on' : ''}">${['🐣','🏎️','🔥'][i]} ${l.name}</button>`).join(''); $('lDesc').textContent = LEVELS[opt.level].desc;
  $('rec').textContent = `🏆 우승 ${+store.get('rc_win') || 0}번 · ⏱️ 최고 바퀴 ${fmt(+store.get('rc_lap') || null)}`; for(const b of ['bSnd','bSnd2']) $(b).textContent = opt.sound ? '🔊' : '🔇';
  $('colors').querySelectorAll('button').forEach(b => b.onclick = () => { opt.color = opt.cc[opt.car] = +b.dataset.c; saveOpt(); showCar(); drawMenu(); });
  $('levels').querySelectorAll('button').forEach(b => b.onclick = () => { opt.level = +b.dataset.l; saveOpt(); drawMenu(); });
}
const pickCar = d => { opt.car = TYPES[(TYPES.indexOf(opt.car) + d + TYPES.length) % TYPES.length]; opt.color = colorOf(opt.car); saveOpt(); showCar(); drawMenu(); };
$('cPrev').onclick = () => pickCar(-1); $('cNext').onclick = () => pickCar(1);
$('bRace').onclick = () => startRace(false); $('bTrial').onclick = () => startRace(true); $('bHome').onclick = goLauncher;
$('bAgain').onclick = () => mp.on ? startRound() : startRace(trial); $('bMenu').onclick = $('bQuit').onclick = () => mp.code ? leaveRoom() : toMenu(); $('bCam').onclick = () => { camMode ^= 1; camSnap = true; }; $('bReset').onclick = () => rescue(me);
const sndToggle = () => { opt.sound = !opt.sound; saveOpt(); audioOn(); if(eng) eng.out.gain.value = opt.sound ? 1 : 0; drawMenu(); }; $('bSnd').onclick = $('bSnd2').onclick = sndToggle;
let held = null; function pause(){ $('pTitle').textContent = mp.on ? '친구들은 계속 달리고 있어요!' : '잠깐 멈춤'; if(mp.on){ if(mode !== 'done') show('pause'); } else if(mode === 'race' || mode === 'count'){ held = mode; mode = 'pause'; show('pause'); sound(me, false); } } $('bPause').onclick = pause;
$('bResume').onclick = () => { if(mp.on) hide('pause'); else if(mode === 'pause'){ mode = held; hide('pause'); last = performance.now(); } };
document.addEventListener('visibilitychange', () => { if(document.hidden && !mp.on) pause(); });
window.__androidBack = () => { if($('lobby').classList.contains('show')) $('bLobbyBack').click(); else if(mp.code && !mp.on) leaveRoom(); else if(mp.on && $('pause').classList.contains('show')) hide('pause'); else if(mp.on && mode === 'done') leaveRoom(); else if(mode === 'race' || mode === 'count') pause(); else if(mode === 'pause') $('bResume').click(); else if(mode === 'done') toMenu(); else goLauncher(); return true; };

/* ---------- 매 프레임 ---------- */
let last = performance.now(), fAvg = 16, fN = 0;
function frame(now){
  requestAnimationFrame(frame); const raw = now - last, dt = Math.min(.05, raw/1000); last = now; if(dt <= 0) return; steerStep(dt, me ? me.input.steer : 0);
  if(mp.on){ const r = Math.min(raw/1000, .6), n = Math.ceil(r/.05); for(let q = 0; q < n; q++) tick(r/n); } else tick(dt);
  if(mode !== 'pause'){ if(mode !== 'menu') for(const c of cars) syncCar(c, dt); particles(dt); cam(dt, now); }
  if(me && mode !== 'menu'){ hud(dt); sound((mp.on && mp.watch) || me, mode !== 'pause'); }
  const f = mode === 'menu' ? cars[0] : (mp.on && mp.watch) || me; if(f){ world.sun.target.position.set(f.x + (me ? Math.sin(camYaw)*24 : 0), f.y, f.z + (me ? Math.cos(camYaw)*24 : 0)); world.sun.position.copy(world.sun.target.position).addScaledVector(SUN, 130); }
  world.sky.position.copy(camera.position); world.balloons.forEach((b, i) => { b.rotation.y += dt*.05; b.position.y += Math.sin(now/2600 + i*2)*dt*.5; }); pM.uniforms.h.value = renderer.domElement.height / (2*Math.tan(camera.fov*Math.PI/360));
  if(skDirty){ skG.attributes.position.needsUpdate = skG.attributes.color.needsUpdate = true; skDirty = false; }
  renderer.render(scene, camera);
  // 느린 휴대폰이면 화질을 조금씩 낮춰서 부드럽게
  if(raw < 200){ fAvg += (raw - fAvg)*.05; if(++fN > 90 && !QS.has('hq')){ if(fAvg > 25){ if(qual < RATIOS.length-1){ qual++; resize(); } else if(world.sun.shadow.mapSize.x > 1024){ world.sun.shadow.mapSize.set(1024, 1024); if(world.sun.shadow.map){ world.sun.shadow.map.dispose(); world.sun.shadow.map = null; } renderer.shadowMap.type = THREE.PCFShadowMap; } } fN = 0; } }
}
