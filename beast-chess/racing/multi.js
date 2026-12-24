/* =========================================================
   👥 친구와 같이 레이싱 (2~6명, 각자 자기 휴대폰으로)
   - 내 차 상태(어디를 얼마나 빨리 달리는지)를 계속 보내고, 친구 차 상태를 받아요
   - 친구 차도 내 화면에서 진짜 물리로 달리면서 받은 위치를 따라가요 → 인터넷이 조금 느려도 부드러워요
   ========================================================= */
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const net = (() => {
  if(window.AndroidNet){
    const cbs = {}; let seq = 0; window.__androidNetCb = (id, s) => { const f = cbs[id]; if(f){ delete cbs[id]; f(s); } };
    return {ok:true, call:(a, p) => new Promise((res, rej) => { const id = 'r' + (++seq), timer = setTimeout(() => { if(cbs[id]){ delete cbs[id]; rej(new Error('인터넷 연결을 확인해 주세요')); } }, 20000);
      cbs[id] = s => { clearTimeout(timer); let d; try{ d = JSON.parse(s); }catch(e){ return rej(new Error('응답 오류')); } d.error ? rej(new Error(d.error)) : res(d); }; window.AndroidNet.call(a, JSON.stringify(p || {}), id); })};
  }
  if(window.google && google.script && google.script.run) return {ok:true, call:(a, p) => new Promise((res, rej) => google.script.run
    .withSuccessHandler(s => { let d; try{ d = JSON.parse(s); }catch(e){ return rej(new Error('응답 오류')); } d.error ? rej(new Error(d.error)) : res(d); }).withFailureHandler(e => rej(e instanceof Error ? e : new Error(String(e)))).api(a, p || {}))};
  if(/^https?:$/.test(location.protocol)) return {ok:true, http:true, call:(a, p) => fetch('api/' + a, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(p || {})})
    .then(r => { if(!r.ok) throw new Error('server.py로 실행해야 같이 달릴 수 있어요'); return r.json(); }).then(d => { if(d.error) throw new Error(d.error); return d; })};
  return {ok:false, call:() => Promise.reject(new Error('앱이나 웹 주소로 열어야 같이 달릴 수 있어요'))};
})();
const mp = {pid:null, code:null, room:null, on:false, round:0, startAt:0, off:0, rtt:1e9, watch:null, over:false, timer:null, lt:null, busy:false, doneAt:0};
try{ mp.pid = sessionStorage.getItem('rc_pid'); }catch(e){}
if(!mp.pid){ mp.pid = Math.random().toString(36).slice(2, 10) + Date.now().toString(36); try{ sessionStorage.setItem('rc_pid', mp.pid); }catch(e){} }
const mpClock = () => (Date.now() + mp.off - mp.startAt)/1000;      // 모두 같은 시계로 재요 (출발 = 0초)
const hex = i => '#' + (PAINTS[i] || PAINTS[0])[1].toString(16).padStart(6, '0');
/* 서버 시계 맞추기: 가장 빨리 다녀온 신호를 믿어요 */
function rcall(a, p){
  const t0 = Date.now(); return net.call(a, Object.assign({code:mp.code, pid:mp.pid}, p)).then(d => {
    const t1 = Date.now(), q = t1 - t0; if(d.room && q <= mp.rtt*1.05){ mp.rtt = q; mp.off = d.room.now - (t0 + t1)/2; } else mp.rtt *= 1.01; return d; });
}
const myInfo = () => ({name:nick(), k:TYPES.indexOf(opt.car), c:opt.color, l:opt.level});
function nick(){ const v = ($('nick').value.trim() || '레이서').slice(0, 8); store.set('rc_nick', v); return v; }

/* ---------- 방 고르기 ---------- */
function openLobby(){ audioOn(); hide('menu'); show('lobby'); $('nick').value = store.get('rc_nick') || (store.get('bc_uname') || store.get('bc_nick') || '레이서').slice(0, 8); $('lobbyMsg').textContent = net.ok ? '' : '앱이나 웹 주소로 열어야 같이 달릴 수 있어요'; refreshRooms(); }
const lobbyErr = e => { $('lobbyMsg').textContent = '⚠️ ' + e.message; };
function refreshRooms(){
  clearTimeout(mp.lt); if(!$('lobby').classList.contains('show') || !net.ok) return;
  net.call('rcList', {}).then(d => { $('rooms').innerHTML = (d.rooms || []).map(r => `<div><em>${esc(r.name)}의 방</em><small>${esc(r.code)}번 · ${+r.n}명${r.racing ? ' · 경주 중' : ''}</small><button class="go-b b" data-code="${esc(r.code)}">들어가기</button></div>`).join('') || '<p>아직 열린 방이 없어요.<br>새 방을 만들고 친구를 불러요!</p>'; })
    .catch(lobbyErr).finally(() => { mp.lt = setTimeout(refreshRooms, 2500); });
}
function enter(a, p){ if(mp.busy) return; mp.busy = true; $('lobbyMsg').textContent = '연결하는 중…'; mp.rtt = 1e9;
  rcall(a, Object.assign(myInfo(), p)).then(d => { clearTimeout(mp.lt); $('lobbyMsg').textContent = ''; hide('lobby'); mp.code = d.room.code; mp.round = d.room.status === 'racing' ? d.room.round : 0; mp.on = false; show('room'); onRoom(d.room); poll(); }).catch(lobbyErr).finally(() => { mp.busy = false; }); }
$('bFriends').onclick = openLobby;
$('bLobbyBack').onclick = () => { clearTimeout(mp.lt); hide('lobby'); show('menu'); };
$('bCreate').onclick = () => enter('rcCreate', {});
const join = code => /^\d{4}$/.test(code) ? enter('rcJoin', {code}) : lobbyErr(new Error('방 번호 4자리를 써 주세요'));
$('bJoin').onclick = () => join($('codeIn').value); $('codeIn').oninput = e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4); };
$('rooms').addEventListener('click', e => { const b = e.target.closest('[data-code]'); if(b) join(b.dataset.code); });
function leaveRoom(why){
  if(mp.code) net.call('rcLeave', {code:mp.code, pid:mp.pid}).catch(() => {}); clearTimeout(mp.timer);
  Object.assign(mp, {code:null, room:null, on:false, round:0, watch:null, over:false}); hide('room'); hide('spect'); $('rk').innerHTML = ''; toMenu(); if(typeof why === 'string'){ msg(why, 3); setTimeout(() => { if(mode === 'menu') $('msg').textContent = ''; }, 3000); }
}
$('bLeave').onclick = $('bSpLeave').onclick = () => leaveRoom();
function startRound(){ for(const b of ['bGo','bAgain']) $(b).disabled = true; rcall('rcStart', {}).then(d => onRoom(d.room)).catch(e => { $('bGo').disabled = $('bAgain').disabled = false; $('roomMsg').textContent = $('rBest').textContent = '⚠️ ' + e.message; }); }
$('bGo').onclick = startRound;

/* ---------- 상태 주고받기 ---------- */
function poll(){
  clearTimeout(mp.timer); if(!mp.code) return; const p = {round:0}, code = mp.code;
  if(mp.on && me) Object.assign(p, {round:mp.round, rt:Math.round(mpClock()*1000), g:me.prog, d:+me.d.toFixed(2), v:+Math.max(0, me.fwd).toFixed(2), f:me.done || 0, b:me.best || 0});
  let gone = false;
  rcall('rcState', p).then(d => { if(mp.code === code) onRoom(d.room); }).catch(e => { if(/사라졌/.test(e.message) && mp.code === code){ gone = true; leaveRoom('방이 사라졌어요'); } else if(mp.on && mode === 'race') msg('📶 인터넷이 느려요', 1.5); })
    .finally(() => { if(!gone && mp.code === code) mp.timer = setTimeout(poll, mp.on && !mp.over ? (net.http ? 200 : 300) : 1100); });
}
const isHost = r => r.host === mp.pid || !r.players.some(p => p.pid === r.host && p.age < 15000);      // 방장이 사라지면 남은 사람이 시작할 수 있어요
function onRoom(r){
  if(!r || r.code !== mp.code) return; if(!r.players.some(p => p.pid === mp.pid)){ leaveRoom('방에서 나왔어요'); return; } mp.room = r;
  if(r.status === 'racing' && r.round !== mp.round && r.grid.includes(mp.pid)){ mp.round = r.round; mp.startAt = r.startAt; startMulti(r); }
  if(!mp.on){
    const wait = r.status === 'racing', host = isHost(r), n = r.players.filter(p => p.age < 15000 || p.pid === mp.pid).length; $('roomCode').textContent = r.code;
    $('roomPlayers').innerHTML = r.players.map(p => `<div class="${p.pid === mp.pid ? 'me' : ''}"><i style="background:${hex(p.c)}"></i><em>${esc(p.name)}${p.pid === r.host ? ' 👑' : ''}</em><span>${['🐣','🏎️','🔥'][p.l] || ''} ${CARS[TYPES[p.k]] ? CARS[TYPES[p.k]].name : ''}</span></div>`).join('');
    $('bGo').hidden = !host; $('bGo').disabled = n < 2;
    $('roomMsg').textContent = host ? (n < 2 ? '친구가 들어오면 시작할 수 있어요 (2~6명)' : `${n}명 모였어요! 출발을 눌러요`) : wait ? '친구들이 경주 중이에요. 다음 판부터 같이 달려요!' : '방장이 출발을 누르면 시작해요'; return;
  }
  syncFriends(r); mpEnd(r);
}
const tagOf = name => { const t = tex(256, 64, g => { g.font = '900 36px "Malgun Gothic","Apple SD Gothic Neo","Noto Sans CJK KR",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = Math.min(250, g.measureText(name).width + 34); g.fillStyle = 'rgba(10,14,20,.72)'; g.beginPath(); g.rect(128 - w/2, 6, w, 52); g.fill(); g.fillStyle = '#fff'; g.fillText(name, 128, 34, 236); }, false);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map:t, sizeAttenuation:false, depthWrite:false, fog:false, toneMapped:false})); s.scale.set(.19, .0475, 1); s.position.y = 2.15; s.renderOrder = 5; return s; };
function startMulti(r){
  mp.on = true; mp.over = false; mp.watch = null; trial = false; clearCars(); audioOn(); const L = LEVELS[opt.level];
  me = addCar(opt.car, opt.color, 7, '나'); me.pid = mp.pid; me.assist = {limit:L.limit, esc:L.esc}; me.lap0 = 0; putOnGrid(me, Math.max(0, r.grid.indexOf(mp.pid)));
  resetScene(); hide('room'); hide('spect'); msg('곧 출발해요! 준비!', 2.5); syncFriends(r);
}
function syncFriends(r){
  for(const p of r.players){
    const slot = r.grid.indexOf(p.pid); if(p.pid === mp.pid || slot < 0) continue; const same = p.round === mp.round, fin = same && p.f > 0; let c = cars.find(q => q.pid === p.pid);
    if(p.age > 20000 && !fin){ if(c) dropCar(c); continue; }
    if(!c){ c = addCar(TYPES[p.k] || 'sport', PAINTS[p.c] ? p.c : 0, [3,12,8,21,16,5][slot], p.name); c.pid = p.pid; c.rem = {rt:-1e9, g:0, rel:0, v:0, q:.8, eg:null, ev:0}; c.assist = {limit:0, esc:1.4}; c.mdl.add(tagOf(p.name)); putOnGrid(c, slot); }
    if(!same) continue; if(fin && !c.done){ c.done = p.f; if(c !== me && mode !== 'count') msg(`🏁 ${p.name} 완주!`, 2); }
    c.best = p.b || null; const n = c.rem; if(p.rt > n.rt){ n.rt = p.rt; n.g = p.g; n.v = p.v; n.rel = p.d - Track.line[Track.at(Math.round(p.g))]; if(p.rt > 5000) n.q += (clamp(p.v/Track.v[Track.at(Math.round(p.g))], .5, 1) - n.q)*.2; n.fresh = true; }
  }
  for(const c of cars.slice()) if(c.rem && !r.players.some(p => p.pid === c.pid)) dropCar(c);
}
function dropCar(c){ scene.remove(c.mdl); cars.splice(cars.indexOf(c), 1); msg(`${c.name} 친구가 나갔어요`, 2); if(mp.watch === c) mp.watch = null; }
/* 받은 소식은 조금 옛날 것이라, 지금쯤 어디 있을지 길 모양을 보고 짐작해요 */
function advance(n, dt){ const goal = Track.v[Track.at(Math.round(n.eg))]*n.q; if(n.ev > 1.5 || raceT < 3) n.ev = Math.max(0, n.ev + clamp(goal - n.ev, -9*dt, 5*dt)); n.eg += n.ev*dt/Track.step; }
function followFriend(c, dt){
  const n = c.rem; if(n.fresh || n.eg == null){ n.fresh = false; n.eg = n.g; n.ev = n.v; let t = clamp(raceT - Math.max(0, n.rt)/1000, 0, 4); while(t > .001){ const h = Math.min(.1, t); advance(n, h); t -= h; } } else if(raceT*1000 - n.rt < 5000) advance(n, dt); else n.ev = 0;
  const err = (n.eg - c.prog)*Track.step, i = Math.round(n.eg);
  if(Math.abs(err) > 45){ c.place(i, clamp(n.rel + Track.line[Track.at(i)], -5, 5)); c.prog = i; c.vx = Math.sin(c.yaw)*n.ev; c.vz = Math.cos(c.yaw)*n.ev; for(const w of c.w) w.pk = null; return; }
  const p = pilot(c, 1, n.rel + avoid(c, dt)), goal = Math.min(Math.max(0, n.ev + clamp(err*.6, -12, 12)), Track.v[Track.at(c.i + 6)]*1.04), e = goal - c.fwd;
  Object.assign(c.input, {steer:p.steer, gas:e > 0 ? clamp(e*.5, 0, 1) : 0, brake:goal < .5 && c.speed < 1 ? 0 : e < -1 ? clamp(-e*.16, 0, 1) : 0, hand:goal < .5 && c.speed < 2});
  if(Math.abs(err) > 3 && c.speed > 2){ const k = clamp(err*.45, -5, 5)*dt; c.x += Math.sin(c.yaw)*k; c.z += Math.cos(c.yaw)*k; }
}

/* ---------- 도착한 다음: 아직 달리는 친구 구경하기 → 모두 끝나면 결과 ---------- */
const racingNow = () => ranking().filter(c => c.rem && !c.done);
function watchNext(d){ const l = racingNow(); if(!l.length) return; mp.watch = l[(l.indexOf(mp.watch) + d + l.length) % l.length]; camSnap = true; $('spName').textContent = `👀 ${mp.watch.name} 구경 중`; show('spect'); document.body.classList.add('watch'); }
$('bSpNext').onclick = () => watchNext(1);
function mpEnd(r){
  $('rk').innerHTML = ranking().map((c, i) => `<div class="${c === me ? 'me' : ''}">${i+1} <i style="background:${hex(c.color)}"></i>${esc(c.name)}${c.done ? ' 🏁' : ''}</div>`).join('');
  if(mode !== 'done' || Date.now() - mp.doneAt < 3000) return;
  if(!mp.over && racingNow().length){ if(!mp.watch || mp.watch.done || !cars.includes(mp.watch)) watchNext(mp.watch && !cars.includes(mp.watch) ? 0 : 1); return; }
  if(!mp.over){ mp.over = true; mp.watch = null; camSnap = true; hide('spect'); document.body.classList.remove('watch'); me.place_ = ranking().indexOf(me) + 1; store.set('rc_n', (+store.get('rc_n') || 0) + 1); if(me.place_ === 1 && cars.length > 1){ store.set('rc_win', (+store.get('rc_win') || 0) + 1); fanfare(true); } results(); $('bAgain').disabled = false; }
  const h = isHost(r); $('bAgain').hidden = !h; if(!h) $('rBest').textContent = '방장이 "한 번 더"를 누르면 다시 출발해요'; else if($('bAgain').disabled === false && r.players.length < 2){ $('bAgain').disabled = true; $('rBest').textContent = '친구가 모두 나갔어요'; }
}

/* ---------- 시작! ---------- */
showCar(); drawMenu(); show('menu'); $('load').remove(); requestAnimationFrame(frame);
