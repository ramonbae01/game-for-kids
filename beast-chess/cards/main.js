const $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms*(window.__fast || 1)));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const store = { get(k, d){ try{ const v = localStorage.getItem(k); return v == null ? d : v; }catch(e){ return d; } }, set(k, v){ try{ localStorage.setItem(k, v); }catch(e){} }, json(k, d){ try{ return JSON.parse(this.get(k, '')) || d; }catch(e){ return d; } } };
const WEB_URL = 'https://script.google.com/macros/s/AKfycbwZYsD10I_IJh5dQYUS5BCk3VQKHqPp4SZTu-MEwtZ8c9dOeJ8_4Dl2i6qS1LI3xjpBKQ/exec';
const TN = {water:'물', fire:'불', grass:'풀', mystic:'신비', power:'파워', electric:'번개'};
const TI = {water:'<path d="M12 2C8 8 5 11.500 5 15.500a7 7 0 0014 0C19 11.500 16 8 12 2z"/>', fire:'<path d="M13 1c1 5-5 7-6.500 12-1 4.500 2 9 6 9s7-3.500 6.500-8c-.4-3-2-4.500-2.500-6.500-.7 1.500-1.200 2.300-2.200 2.700C15 7 14.500 3.500 13 1z"/>', grass:'<path d="M21 3C10 2 3 7 3.500 15c.1 1.500.6 2.700 1.200 3.700L3 21.500 4.500 22.500l2-2.300c7 3 14.500-3 14.500-17.200zM7 17c2-4.500 5-7 9-9.500-5 1.500-8.500 4.500-10 8.500z"/>', mystic:'<path d="M12 1l3 7.500 8 .6-6.200 5.100 2 7.800L12 17.700 5.200 22l2-7.800L1 9.100l8-.6z"/>', power:'<path d="M5 9V6.500a2 2 0 013.500-1.300A2 2 0 0112 4.700a2 2 0 013.500.5A2 2 0 0119 6.500V14c0 3-1.500 5-3 6v2H8v-3c-2-1.500-4-4-4-7 0-2 1-3 3-3h4v3H8v1.500h5V9z"/>', electric:'<path d="M14 1L4 14h6.500L8.500 23 20 9.500h-7z"/>'};
const ty = t => `<span class="ty ${t}"><svg viewBox="0 0 24 24">${TI[t]}</svg></span>`;
const fxText = m => ({none:'', heal:`내 체력 +${m.v}`, coin:`🪙앞면 +${m.v}`, stun:'🪙앞면 얼리기', shield:`방패 ${m.v}`, poison:'독 -10씩', charge:'에너지 +1'})[m.e];

/* ---------- 서버 통신 (앱 / 웹 / PC 서버) ---------- */
const net = (() => {
  const parse = (s, res, rej) => { let d; try{ d = JSON.parse(s); }catch(e){ return rej(new Error('응답 오류')); } d.error ? rej(new Error(d.error)) : res(d); };
  if(window.AndroidNet){
    const cbs = {}; let seq = 0; window.__androidNetCb = (id, s) => { const f = cbs[id]; if(f){ delete cbs[id]; f(s); } };
    return {ok:true, call:(a, p) => new Promise((res, rej) => { const id = 'k' + (++seq), t = setTimeout(() => { delete cbs[id]; rej(new Error('인터넷 연결을 확인해 주세요')); }, /^cc(Scan|Draw)$/.test(a) ? 170000 : 30000); cbs[id] = s => { clearTimeout(t); parse(s, res, rej); }; window.AndroidNet.call(a, JSON.stringify(p || {}), id); })};
  }
  if(window.google && google.script && google.script.run) return {ok:true, gas:true, call:(a, p) => new Promise((res, rej) => google.script.run.withSuccessHandler(s => parse(s, res, rej)).withFailureHandler(e => rej(new Error('인터넷 연결을 확인해 주세요'))).api(a, p || {}))};
  if(/^https?:$/.test(location.protocol)) return {ok:true, http:true, call:(a, p) => fetch('api/cards', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({a, p:p || {}})}).then(r => { if(!r.ok) throw new Error('server.py로 실행해야 해요'); return r.text(); }).then(s => new Promise((res, rej) => parse(s, res, rej)))};
  return {ok:false, call:() => Promise.reject(new Error('앱이나 웹 주소로 열어야 해요'))};
})();
/* PC 서버로 열었을 때의 내 정보는 구글 서버 것이라 따로 보관해요 */
const K = net.http ? {id:'cc_uid', tk:'cc_utk', n:'cc_uname'} : {id:'bc_uid', tk:'bc_utk', n:'bc_uname'};
const me = { get id(){ return store.get(K.id, ''); }, get name(){ return store.get(K.n, '') || '나'; } };
const call = (a, p) => net.call(a, Object.assign({id:me.id, token:store.get(K.tk, '')}, p));

/* ---------- 소리 ---------- */
let AC, mute = store.get('cc_mute', '') === '1';
function tone(f, t, d, type, v, f2){ const o = AC.createOscillator(), g = AC.createGain(), n = AC.currentTime + t; o.type = type || 'triangle'; o.frequency.setValueAtTime(f, n); if(f2) o.frequency.exponentialRampToValueAtTime(f2, n + d); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v || .15, n + .01); g.gain.exponentialRampToValueAtTime(.001, n + d); o.connect(g).connect(AC.destination); o.start(n); o.stop(n + d + .02); }
function noise(t, d, v, f){ const n = AC.createBufferSource(), b = AC.createBuffer(1, AC.sampleRate*d, AC.sampleRate), x = b.getChannelData(0); for(let i = 0; i < x.length; i++) x[i] = (Math.random()*2 - 1)*(1 - i/x.length)**2; const q = AC.createBiquadFilter(), g = AC.createGain(); q.type = 'lowpass'; q.frequency.value = f || 900; g.gain.value = v; n.buffer = b; n.connect(q).connect(g).connect(AC.destination); n.start(AC.currentTime + t); }
function sfx(k){ if(mute) return; try{ AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if(AC.state === 'suspended') AC.resume();
  ({tap(){ tone(520, 0, .07); }, en(){ tone(500, 0, .12); tone(760, .07, .16); tone(1020, .14, .2); }, hit(){ noise(0, .3, .5); tone(170, 0, .25, 'square', .12, 50); }, big(){ noise(0, .55, .8, 1500); tone(240, 0, .5, 'sawtooth', .16, 35); }, coin(){ [1100, 1400, 1100, 1400, 1700].forEach((f, i) => tone(f, i*.09, .1, 'sine', .1)); }, ko(){ tone(420, 0, .6, 'sawtooth', .13, 60); }, turn(){ tone(660, 0, .1); tone(880, .09, .18); }, snap(){ noise(0, .07, .5, 5000); noise(.12, .06, .4, 5000); }, win(){ [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i*.13, .28, 'triangle', .2)); }, lose(){ [440, 392, 330, 262].forEach((f, i) => tone(f, i*.2, .32)); }, get(){ [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i*.08, .5, 'sine', .13)); }})[k](); }catch(e){} }

/* ---------- 카드 그림 보관 (휴대폰 안에 저장해 두고 빨리 보여줘요) ---------- */
const ART = Object.assign({}, SART), DRAWN = {};
const idb = new Promise(r => { try{ const q = indexedDB.open('figurecards', 1); q.onupgradeneeded = () => q.result.createObjectStore('art'); q.onsuccess = () => r(q.result); q.onerror = () => r(null); }catch(e){ r(null); } });
const artPut = (id, d) => { ART[id] = d; idb.then(b => { try{ b && b.transaction('art', 'readwrite').objectStore('art').put(d, id); }catch(e){} }); };
const artGet = id => idb.then(b => new Promise(r => { if(!b) return r(null); try{ const q = b.transaction('art').objectStore('art').get(id); q.onsuccess = () => r(q.result || null); q.onerror = () => r(null); }catch(e){ r(null); } }));
async function needArt(cards, code){
  const miss = []; for(const c of cards) if(!ART[c.id] && !DRAWN[c.id]){ const d = await artGet(c.id); if(d){ ART[c.id] = d; paintArt(c.id); } else miss.push(c.id); }
  for(let i = 0; i < miss.length; i += 6) try{ const ids = miss.slice(i, i + 6); ids.forEach(x => DRAWN[x] = 1); const r = await call('ccArt', {ids, code}); for(const x of ids){ delete DRAWN[x]; if(r.art[x]){ artPut(x, r.art[x]); paintArt(x); } } }catch(e){ miss.forEach(x => delete DRAWN[x]); break; }
}
const paintArt = id => document.querySelectorAll(`.card[data-id="${id}"]`).forEach(e => { const m = e.querySelector('img'); if(m){ m.src = ART[id]; m.hidden = false; } e.classList.remove('wait'); });

/* ---------- 카드 모양 ---------- */
const moveRow = (c, m) => `<div class="m"><span class="co">${ty(c.t).repeat(m.c)}</span><b>${esc(m.n)}${m.e !== 'none' ? `<small>${fxText(m)}</small>` : ''}</b><em>${m.d}</em></div>`;
function cardHTML(c, cls = '', tag = 'div', extra = ''){ const a = c.art || ART[c.id];
  return `<${tag} class="card r${c.r} ${c.t} ${cls} ${a ? '' : 'wait'}" data-id="${esc(c.id)}" ${extra}><div class="in"><img alt="" ${a ? `src="${a}"` : 'hidden'}><div class="hd">${ty(c.t)}<span class="nm">${esc(c.n)}</span><span class="hpn"><small>HP</small>${c.hp}</span></div><div class="bt">${c.mv.map(m => moveRow(c, m)).join('')}<div class="ft">약점 ${ty(CE.weakOf(c.t))}+${CE.WEAK}<span class="rr">${'★'.repeat(c.r)}</span></div></div></div></${tag}>`; }

/* ---------- 화면 바꾸기·알림 ---------- */
let scr = 'home', status = null, mine = store.json('cc_mine', []), tt;
function go(id){ document.querySelectorAll('.scr').forEach(e => e.classList.toggle('on', e.id === id)); scr = id; if(id === 'home') drawHome(); if(id === 'book') drawBook(); }
function toast(s){ $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 2600); }
function modal(h, wide){ $('box').innerHTML = h; $('box').className = 'box' + (wide ? ' wide' : ''); $('modal').classList.add('on'); }
const close = () => $('modal').classList.remove('on');
$('modal').onclick = e => { if(e.target === $('modal') && !$('box').querySelector('[data-must]')) close(); };
const ask = (t, yes, no) => new Promise(r => { modal(`<h2>${t}</h2><div class="row" data-must><button class="btn g" id="qN">${no || '아니요'}</button><button class="btn" id="qY">${yes || '네'}</button></div>`); $('qN').onclick = () => { close(); r(false); }; $('qY').onclick = () => { close(); r(true); }; });
function launcher(){ if(net.gas){ const a = document.createElement('a'); a.href = WEB_URL; a.target = '_top'; document.body.appendChild(a); a.click(); } else location.href = 'index.html'; }

/* ---------- 내 정보: 대결방과 카드 보관에는 아이디가 필요해요 ---------- */
function needUser(){ if(!net.ok){ toast('앱이나 웹 주소로 열어야 해요'); return Promise.resolve(false); } if(me.id) return Promise.resolve(true);
  return new Promise(r => { modal(`<h2>내 이름 정하기</h2><p>처음 한 번만 정하면 돼요</p><input class="fld" id="uN" maxlength="8" placeholder="이름 (8글자까지)"><input class="fld" id="uH" maxlength="12" placeholder="아이디 (한글·영어·숫자)"><p id="uE" style="color:#ffb3b3"></p><div class="row" data-must><button class="btn g" id="uX">취소</button><button class="btn" id="uO">만들기</button></div>`);
    $('uX').onclick = () => { close(); r(false); }; $('uO').onclick = async () => { const n = $('uN').value.trim(), h = $('uH').value.trim(); if(!n || !h){ $('uE').textContent = '이름과 아이디를 모두 써 주세요'; return; } $('uO').disabled = true;
      try{ const d = await net.call('register', {name:n, handle:h}); store.set(K.id, d.id); store.set(K.tk, d.token); store.set(K.n, d.name); if(!net.http) store.set('bc_uh', d.h); close(); r(true); }catch(e){ $('uE').textContent = e.message; $('uO').disabled = false; } }; }); }
async function sync(){ if(!me.id || !net.ok) return; try{ const d = await call('ccMine'); mine = d.cards; status = d.status; store.set('cc_mine', JSON.stringify(mine)); if(scr === 'home') drawHome(); if(scr === 'book') drawBook(); needArt(mine); }catch(e){ if(/아이디를 찾을 수/.test(e.message)) status = {lost:1}; } }

/* ---------- 팀 ---------- */
const all = () => mine.concat(BASIC.map(i => STARTERS[i])), byId = id => all().find(c => c.id === id);
function team(){ const raw = store.json('cc_team', null), t = (raw || []).filter((x, i, a) => byId(x) && a.indexOf(x) === i), twin = raw && new Set(raw).size < raw.length; if(!raw || twin) for(const c of all()) if(t.length < 6 && !t.includes(c.id)) t.push(c.id); return t.slice(0, 6); }
const setTeam = t => store.set('cc_team', JSON.stringify(t));
function teamReady(){ const t = team(); if(t.length === 6) return t.map(byId); toast('팀에 카드 6장을 채워 주세요'); go('book'); return null; }

function drawHome(){
  const t = all().slice(0, 3); $('hero').innerHTML = [t[1], t[0], t[2]].map(c => cardHTML(c)).join(''); $('bookNote').textContent = mine.length ? `내가 만든 카드 ${mine.length}장` : '기본 카드 6장'; $('hSound').textContent = mute ? '🔇' : '🔊';
}
function drawBook(){
  const t = team(); $('slots').innerHTML = [0, 1, 2, 3, 4, 5].map(i => t[i] ? cardHTML(byId(t[i]), 'mini', 'button', `data-slot="${i}"`) : '<div class="slot">+</div>').join('');
  const row = c => cardHTML(c, t.includes(c.id) ? 'in-team' : '', 'button');
  $('list').innerHTML = (mine.length ? '<h3>내가 만든 카드</h3>' + mine.map(row).join('') : '') + '<h3>기본 카드</h3>' + BASIC.map(i => row(STARTERS[i])).join('');
}
function detail(c, acts = ''){ modal(`${cardHTML(c)}<div class="side"><p>${esc(c.fl)}</p><div class="ring"><span>${ty(c.t)} ${TN[c.t]} 카드</span><span>강한 상대 ${ty(CE.TYPES[(CE.TYPES.indexOf(c.t) + 1)%6])}</span><span>교체 에너지 ${c.rt}</span></div>${acts}<button class="btn g sm" id="dX">닫기</button></div>`, 1); $('dX').onclick = close; needArt([c]); }
$('slots').onclick = e => { const b = e.target.closest('.card'); if(b) cardMenu(b.dataset.id); };
$('list').onclick = e => { const b = e.target.closest('.card'); if(b) cardMenu(b.dataset.id); };
function cardMenu(id){ sfx('tap'); const c = byId(id), t = team(), i = t.indexOf(id);
  detail(c, `<div class="row">${i < 0 ? `<button class="btn sm" id="dT">팀에 넣기</button>` : `<button class="btn sm g" id="dT">팀에서 빼기</button>${i ? '<button class="btn sm" id="dF">맨 앞으로</button>' : ''}`}${id[0] === 'k' ? '<button class="btn sm" id="dR">🎨 새로 그리기</button><button class="btn r sm" id="dD">지우기</button>' : ''}</div>`);
  $('dT').onclick = () => { if(i < 0){ if(t.length >= 6) return toast('팀이 꽉 찼어요. 먼저 한 장을 빼 주세요'); t.push(id); } else t.splice(i, 1); setTeam(t); close(); drawBook(); };
  if($('dF')) $('dF').onclick = () => { t.splice(i, 1); t.unshift(id); setTeam(t); close(); drawBook(); };
  if($('dR')) $('dR').onclick = () => { close(); redo(c); };
  if($('dD')) $('dD').onclick = async () => { if(!await ask(`‘${esc(c.n)}’ 카드를 지울까요?`, '지우기')) return; try{ await call('ccDel', {card:id}); mine = mine.filter(x => x.id !== id); store.set('cc_mine', JSON.stringify(mine)); setTeam(t.filter(x => x !== id)); drawBook(); }catch(e){ toast(e.message); } };
}
$('bAuto').onclick = () => { const s = all().slice().sort((a, b) => (b.id[0] === 'k') - (a.id[0] === 'k') || b.r - a.r), t = []; for(const c of s) if(t.length < 6 && t.filter(x => x.t === c.t).length < 2) t.push(c); for(const c of s) if(t.length < 6 && !t.includes(c)) t.push(c); setTeam(t.map(c => c.id)); drawBook(); toast('좋은 카드로 팀을 짰어요'); };

/* ---------- 피규어 찍어서 카드 만들기 ---------- */
let SC = null;
const loadImg = src => new Promise((r, j) => { const m = new Image(); m.onload = () => r(m); m.onerror = () => j(new Error('사진을 열 수 없어요')); m.src = src; });
function fit(m, w, h, cover, filter){ const c = document.createElement('canvas'); let iw = m.naturalWidth || m.width, ih = m.naturalHeight || m.height; if(cover){ c.width = w; c.height = h; const k = Math.max(w/iw, h/ih), x = c.getContext('2d'); x.filter = filter || 'none'; x.drawImage(m, (w - iw*k)/2, (h - ih*k)/2, iw*k, ih*k); } else { const k = Math.min(1, w/Math.max(iw, ih)); c.width = Math.round(iw*k); c.height = Math.round(ih*k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(m, 0, 0, c.width, c.height); } return c; }
function pack(c){ for(const q of [.86, .78, .68, .56, .42, .3]) for(const t of ['image/webp', 'image/jpeg']){ const d = c.toDataURL(t, q); if(d.startsWith('data:' + t) && d.length < 94000) return d; } return fit(c, 300, 400, true).toDataURL('image/jpeg', .5); }
function scanHome(msg){ SC = null; go('scan'); const s = status || {}; $('sLeft').textContent = `내 카드 ${mine.length}장`;
  $('sBody').innerHTML = `<div class="col"><div style="font-size:72px;line-height:1">📸</div>${msg ? `<p style="color:#ffc9c9">${esc(msg)}</p>` : '<p>가지고 있는 피규어를 찍으면<br>AI가 살펴보고 카드로 만들어 줘요!</p>'}<div class="row"><button class="btn" id="sCam">사진 찍기</button><button class="btn g" id="sGal">앨범에서 고르기</button></div></div><div class="tip">✔ 피규어 <b>하나만</b> 크게 나오게<br>✔ 밝은 곳에서, 배경은 깨끗하게<br>✔ 사람 얼굴은 나오지 않게 찍어요<br>찍은 사진은 AI(Gemini·Claude)에게 보내서 카드를 만들어요.</div>`;
  $('sCam').onclick = () => $('cam').click(); $('sGal').onclick = () => $('gal').click(); }
async function openScan(){ sfx('tap'); if(!await needUser()) return; if(!status || status.lost || !status.open) await sync(); if(!status) return toast('인터넷 연결을 확인해 주세요');
  if(status.lost) return toast('아이디를 다시 만들어야 해요. 체스의 친구 화면을 확인해 주세요');
  if(!status.ready) return modal('<h2>아직 준비 중이에요</h2><p>부모님이 AI 키와 가족 암호를 넣어야<br>카드를 만들 수 있어요.<br>기본 카드로 먼저 대결해 봐요!</p><button class="btn" onclick="close_()">알겠어요</button>');
  if(!status.open){ modal('<h2>가족 암호</h2><p>부모님께 가족 암호를 넣어 달라고 해 주세요.<br>한 번만 넣으면 돼요.</p><input class="fld" id="cC" type="password" autocomplete="off"><p id="cE" style="color:#ffb3b3"></p><div class="row" data-must><button class="btn g" id="cX">취소</button><button class="btn" id="cO">확인</button></div>'); $('cX').onclick = close; $('cO').onclick = async () => { $('cO').disabled = true; try{ status = await call('ccCode', {code:$('cC').value}); close(); scanHome(); }catch(e){ $('cE').textContent = e.message; $('cO').disabled = false; } }; return; }
  scanHome(); }
window.close_ = close;
for(const id of ['cam', 'gal']) $(id).onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if(!f) return; sfx('snap'); try{ const u = URL.createObjectURL(f), m = await loadImg(u); let q = .88, d; const c = fit(m, 1024); do{ d = c.toDataURL('image/jpeg', q); q -= .12; }while(d.length > 850000 && q > .3); URL.revokeObjectURL(u); analyze(d, c); }catch(x){ scanHome(x.message); } };
/* Claude 가 그린 캐릭터를 속성 배경 위에 올려요 */
async function stage(svg, t){
  const m = await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)).catch(() => { throw new Error('그림이 잘 안 그려졌어요. 다시 그려 보세요'); }), a = document.createElement('canvas'); a.width = a.height = 800; const x = a.getContext('2d', {willReadFrequently:true}); x.drawImage(m, 0, 0, 800, 800);
  const d = x.getImageData(0, 0, 800, 800).data; let l = 800, r = 0, u = 800, b = 0; for(let j = 0; j < 800; j += 2) for(let i = 0; i < 800; i += 2) if(d[(j*800 + i)*4 + 3] > 20){ if(i < l) l = i; if(i > r) r = i; if(j < u) u = j; if(j > b) b = j; }
  if(r - l < 120 || b - u < 120) throw new Error('그림이 잘 안 그려졌어요. 다시 그려 보세요');
  const c = fit(await loadImg(BGS[t]), 480, 640, true), g = c.getContext('2d'), k = Math.min(424/(r - l), 424/(b - u)), w = (r - l)*k, h = (b - u)*k, px = 240 - w/2, py = 258 - h/2, put = (col, bl, dy) => { g.shadowColor = col; g.shadowBlur = bl; g.shadowOffsetY = dy; g.drawImage(a, l, u, r - l, b - u, px, py, w, h); };
  put('rgba(8,4,24,.75)', 26, 16); put('rgba(255,255,255,.95)', 5, 0); put('rgba(255,255,255,.9)', 3, 0); return c; }
async function redo(c){ if(!await needUser()) return; if(!status || !status.open) return openScan(); await needArt([c]); if(!ART[c.id]) return toast('카드 그림을 아직 못 불러왔어요');
  const cv = fit(await loadImg(ART[c.id]), 1024), data = cv.toDataURL('image/jpeg', .92); go('scan'); $('sLeft').textContent = `내 카드 ${mine.length}장`; const my = SC = {img:data.split(',')[1], data, photo:ART[c.id], arts:[]}; $('sBody').innerHTML = '<p>준비하는 중…</p>';
  try{ const d = await call('ccRedo', {card:c.id, img:my.img}); if(SC !== my) return; Object.assign(my, d); my.card.id = 'new'; my.card.art = my.photo; reveal(); }catch(e){ if(SC === my){ SC = null; go('book'); toast(e.message); } } }
async function analyze(data, canvas){
  const my = SC = {img:data.split(',')[1], data, canvas}; const say = ['피규어를 살펴보는 중…', '어떤 힘을 가졌을까?', '기술을 생각하는 중…', '이름을 짓는 중…']; let k = 0;
  $('sBody').innerHTML = `<div class="shot go"><img src="${data}" alt=""></div><div class="col"><h1 style="flex:none" id="sSay">${say[0]}</h1><p>10초쯤 걸려요</p></div>`; const iv = setInterval(() => { if($('sSay')) $('sSay').textContent = say[++k%4]; }, 2600);
  try{ const d = await call('ccScan', {img:my.img}); if(SC !== my) return; Object.assign(my, d); my.photo = pack(fit(canvas, 480, 640, true, 'saturate(1.25) contrast(1.08)')); my.arts = []; my.card.id = 'new'; my.card.art = null; reveal(); }
  catch(e){ if(SC === my) scanHome(e.message); } finally{ clearInterval(iv); }
}
function reveal(){ const my = SC, c = my.card;
  $('sBody').innerHTML = `<div class="flip hid" id="fl"><div>${cardHTML(c, 'show')}<div class="card back show"><div class="in"></div></div></div></div><div class="col" id="sCol"></div>`; sfx('get'); setTimeout(() => $('fl') && $('fl').classList.remove('hid'), 500); panel(); if(my.art) draw(); else setArt(my.photo); }
function setArt(a){ SC.card.art = a; const m = document.querySelector('#fl .card img'); if(m){ m.src = a; m.hidden = false; m.closest('.card').classList.remove('wait'); } }
function panel(){ const my = SC, c = my.card, busy = my.busy; const el = $('sCol'); if(!el) return; const keep = $('sN') ? $('sN').value : c.n;
  el.innerHTML = `${my.same ? `<p style="color:#ffe08a">‘${esc(my.same)}’ 카드와 같은 피규어 같아요</p>` : ''}<p>${esc(c.fl)}</p><input class="fld" id="sN" maxlength="10" value="${esc(keep)}" aria-label="카드 이름"><p id="sMsg" style="color:#ffe08a">${busy ? '🎨 AI가 보고 그리는 중… 1분쯤 걸려요' : esc(my.msg || '')}</p><div class="row">${my.art && !busy && my.more !== 0 ? `<button class="btn g sm" id="sRe">${my.arts.length ? '다시 그리기' : '그림 그리기'}</button>` : ''}${my.arts.length && !busy ? `<button class="btn g sm" id="sPh">${c.art === my.photo ? 'AI 그림으로' : '사진으로'}</button>` : ''}<button class="btn" id="sOk" ${busy || !c.art ? 'disabled' : ''}>내 카드로 저장</button></div>`;
  $('sN').oninput = () => { const n = document.querySelector('#fl .nm'); if(n) n.textContent = $('sN').value || c.n; }; if($('sRe')) $('sRe').onclick = draw; if($('sPh')) $('sPh').onclick = () => { setArt(c.art === my.photo ? my.arts[my.arts.length - 1] : my.photo); panel(); }; $('sOk').onclick = save; }
async function draw(){ const my = SC; my.busy = 1; my.msg = ''; panel(); const cd = document.querySelector('#fl .card'); cd.classList.add('wait');
  try{ const d = await call('ccDraw', {ticket:my.ticket, img:my.img}); const a = pack(d.svg ? await stage(d.svg, my.card.t) : fit(await loadImg(d.art), 480, 640, true)); if(SC !== my) return; my.more = d.more; my.arts.push(a); setArt(a); sfx('get'); }
  catch(e){ if(SC !== my) return; my.msg = e.message + (my.arts.length ? '' : ' · 찍은 사진을 넣었어요'); if(/3번까지/.test(e.message)) my.more = 0; if(!my.arts.length) setArt(my.photo); } finally{ my.busy = 0; if(SC === my){ cd.classList.remove('wait'); panel(); } } }
async function save(){ const my = SC; $('sOk').disabled = true; $('sMsg').textContent = '저장하는 중…';
  try{ const d = await call('ccSave', {ticket:my.ticket, name:$('sN').value.trim(), art:my.card.art}); artPut(d.card.id, my.card.art); const oi = d.old ? mine.findIndex(x => x.id === d.old) : -1, ot = d.old ? store.json('cc_team', []).indexOf(d.old) : -1; if(oi >= 0) mine[oi] = d.card; else mine.unshift(d.card); store.set('cc_mine', JSON.stringify(mine)); const t = team(), b = t.findIndex(x => x[0] === 's'); if(d.old){ if(ot >= 0) t.splice(ot, 0, d.card.id); } else if(t.includes(d.card.id)); else if(t.length < 6) t.push(d.card.id); else if(b >= 0) t[b] = d.card.id; setTeam(t); SC = null; sfx('win'); confetti();
    modal(`${cardHTML(d.card)}<div class="side"><h2>${d.old ? '새 그림 완성!' : '새 카드 등장!'}</h2><p>${d.old ? `‘${esc(d.card.n)}’ 카드의 그림을 바꿨어요.` : `‘${esc(d.card.n)}’ 카드가 팀에 들어갔어요.`}</p>${d.warn ? '<p style="color:#ffe08a">그림은 이 휴대폰에만 저장됐어요. 부모님께 알려 주세요.</p>' : ''}<div class="row"><button class="btn g" id="nM">또 찍기</button><button class="btn" id="nB">내 카드 보기</button></div></div>`, 1); $('nM').onclick = () => { close(); scanHome(); }; $('nB').onclick = () => { close(); go('book'); }; go('book'); }
  catch(e){ my.msg = e.message; if(SC === my) panel(); } }
$('sBack').onclick = async () => { if(SC && SC.card && !await ask('만들던 카드를 버릴까요?', '버리기')) return; SC = null; go('home'); };

/* ---------- 대결 ---------- */
let B = null; const other = w => 1 - w;
const toState = (cards, sn) => ({turn:sn.turn, n:sn.n, ph:sn.ph, pick:sn.pick, att:sn.att, ret:sn.ret, win:sn.win, p:sn.p.map((P, w) => ({a:P.a, pt:P.pt, b:P.b.map((x, i) => ({c:cards[w][i], hp:x[0], en:x[1], stun:x[2], sh:x[3], po:x[4]}))}))});
function newBattle(o){ B = Object.assign({q:[], run:false, busy:false, mode:null}, o); for(const k of ['oSpot', 'mSpot', 'oBench', 'mBench', 'banner']) $(k).innerHTML = ''; document.querySelectorAll('#battle .num').forEach(e => e.remove()); go('battle'); $('oName').textContent = B.names[other(B.me)]; $('mName').textContent = B.names[B.me];
  B.el = B.cards.map((cs, w) => cs.map((c, i) => { const d = document.createElement('div'); d.innerHTML = cardHTML(c, 'bcard', 'button'); const e = d.firstChild, s = document.createElement('div'); s.className = 'st'; s.innerHTML = '<div class="en"></div><div class="bar"><i></i></div>'; e.querySelector('.in').append(s); const b = document.createElement('div'); b.className = 'bad'; e.querySelector('.in').append(b); e.onclick = () => tapCard(w, i); return e; }));
  paint(B.snap); resize(); needArt(B.cards[0].concat(B.cards[1]), B.code); const b = B; banner(B.snap.turn === B.me ? '내가 먼저!' : '상대가 먼저!').then(() => { if(B === b) next(); }); }
function paint(sn){ B.snap = sn; const s = B.s = toState(B.cards, sn), L = CE.legal(s, B.me), my = !B.run && !B.busy && L.length > 0; if(s.ph === 'pick' && s.pick === B.me) B.mode = 'pick'; else if(!my) B.mode = null; else if(B.mode === 'pick') B.mode = null;
  if(my && B.mode == null && !B.touched && L.some(a => a.k === 'en')) B.mode = 'en';
  s.p.forEach((P, w) => { const mm = w === B.me; P.b.forEach((x, i) => { const e = B.el[w][i], act = P.a === i && (x.hp > 0 || B.keep === w), box = act ? $(mm ? 'mSpot' : 'oSpot') : $(mm ? 'mBench' : 'oBench'); if(e.parentNode !== box){ box.append(e); e.classList.remove('die'); e.classList.add('pop'); setTimeout(() => e.classList.remove('pop'), 420); }
      e.classList.toggle('mini', !act); e.classList.toggle('ko', x.hp <= 0 && !act); e.classList.toggle('frz', !!x.stun); e.classList.toggle('can', my && mm && !!B.mode && L.some(a => a.k === B.mode && a.i === i)); e.querySelector('.hpn').innerHTML = `<small>HP</small>${x.hp}`;
      const r = x.hp/x.c.hp, bar = e.querySelector('.bar'); bar.className = 'bar' + (r <= .25 ? ' low' : r <= .5 ? ' mid' : ''); bar.firstChild.style.width = r*100 + '%'; const en = e.querySelector('.en'); if(+en.dataset.n !== x.en){ en.dataset.n = x.en; en.innerHTML = ty(x.c.t).repeat(x.en); } e.querySelector('.bad').innerHTML = (x.stun ? '<span>❄️</span>' : '') + (x.po ? '<span>☠️</span>' : '') + (x.sh ? `<span>🛡️${act ? x.sh : ''}</span>` : ''); });
    const box = $(mm ? 'mBench' : 'oBench'); B.el[w].forEach(e => { if(e.parentNode === box) box.append(e); }); $(mm ? 'mPts' : 'oPts').innerHTML = [0, 1, 2].map(k => `<i class="${P.pt > k ? 'on' : ''}"></i>`).join(''); });
  $('tn').textContent = `${s.n}번째 턴`; const A = s.p[B.me].b[s.p[B.me].a], D = s.p[other(B.me)].b[s.p[other(B.me)].a], can = k => my && L.some(a => a.k === k);
  $('aEn').innerHTML = `⚡ 에너지 ${s.att && s.turn === B.me ? '✓' : ''}`; $('aEn').disabled = !can('en'); $('aEn').classList.toggle('sel', my && B.mode === 'en'); $('aRet').innerHTML = `🔄 교체 <small>(${A.c.rt})</small>`; $('aRet').disabled = !can('ret'); $('aRet').classList.toggle('sel', my && B.mode === 'ret'); $('aEnd').textContent = '턴 끝내기'; $('aEnd').disabled = !can('end');
  [0, 1].forEach(i => { const b = $('aM' + i), m = A.c.mv[i], wk = CE.beats(A.c.t, D.c.t); b.className = 'mv ' + A.c.t; b.disabled = !(my && L.some(a => a.k === 'atk' && a.i === i)); b.innerHTML = `<b>${esc(m.n)}</b><small>${ty(A.c.t).repeat(m.c)}&nbsp;${fxText(m) || '세게 때리기'}</small><em>${m.d + (wk ? CE.WEAK : 0)}${wk ? '<span style="font-size:15px">▲</span>' : ''}</em>`; });
  $('hint').textContent = s.win >= 0 ? '' : B.busy ? '보내는 중…' : B.run ? '' : s.ph === 'pick' ? (s.pick === B.me ? '새로 나올 카드를 눌러요' : '상대가 카드를 고르는 중…') : s.turn !== B.me ? '상대가 생각하는 중…' : B.mode === 'en' ? '에너지를 줄 카드를 눌러요' : B.mode === 'ret' ? '바꿀 카드를 눌러요' : s.n <= 1 ? '첫 턴은 공격 못 해요. 턴 끝내기!' : A.stun ? '얼어서 공격을 못 해요' : can('atk') ? '기술을 눌러 공격!' : '턴 끝내기를 눌러요'; }
function tapCard(w, i){ if(!B) return; const s = B.s; if(w === B.me && B.mode && !B.run && !B.busy && CE.legal(s, B.me).some(a => a.k === B.mode && a.i === i)){ const k = B.mode; B.mode = null; B.touched = 1; return doAct({k, i}); } sfx('tap'); detail(B.cards[w][i]); }
$('aEn').onclick = () => { B.touched = 1; B.mode = B.mode === 'en' ? null : 'en'; sfx('tap'); paint(B.snap); }; $('aRet').onclick = () => { B.touched = 1; B.mode = B.mode === 'ret' ? null : 'ret'; sfx('tap'); paint(B.snap); };
$('aM0').onclick = () => doAct({k:'atk', i:0}); $('aM1').onclick = () => doAct({k:'atk', i:1}); $('aEnd').onclick = () => doAct({k:'end'});
async function doAct(a){ if(!B || B.run || B.busy) return; const b = B; B.mode = null;
  if(!b.code){ let ev; try{ ev = CE.act(b.S, b.me, a); }catch(e){ return toast(e.message); } return play(ev); }
  b.busy = true; paint(b.snap); try{ const d = await call('cbAct', {code:b.code, gid:b.gid, end:b.end, act:a}); b.busy = false; if(B === b) netView(d.room); }catch(e){ b.busy = false; if(B === b){ toast(e.message); paint(b.snap); } } }
async function play(ev){ const b = B; b.q.push(...ev); if(b.run) return; b.run = true; while(b.q.length && B === b) await show(b.q.shift()); if(B !== b) return; b.run = false; next(); }
function next(){ if(!B) return; if(B.snap.win >= 0) return over(); paint(B.snap); if(B.code) return; const w = B.s.ph === 'pick' ? B.s.pick : B.s.turn; if(w === B.me) return; const b = B; B.run = true; paint(B.snap); $('hint').textContent = '상대가 생각하는 중…';
  setTimeout(() => { if(B !== b) return; b.run = false; play(CE.act(b.S, w, CE.ai(b.S, w, b.lv))); }, 750*(window.__fast || 1)); }
const center = e => { const r = e.getBoundingClientRect(), f = $('battle').getBoundingClientRect(); return [r.left - f.left + r.width/2, r.top - f.top + r.height/2, r.width]; };
function num(e, t, sub, col){ const [x, y] = center(e), d = document.createElement('div'); d.className = 'num'; d.style.cssText = `left:${x}px;top:${y}px;color:${col || '#ff6a5c'};position:absolute`; d.innerHTML = t + (sub ? `<small>${sub}</small>` : ''); $('battle').append(d); setTimeout(() => d.remove(), 1100); }
function banner(t, ms){ $('banner').innerHTML = `<div>${t}</div>`; return wait(ms || 1150).then(() => { $('banner').innerHTML = ''; }); }
const COL = {water:['#6fd6ff', '#fff', '#1673d1'], fire:['#ffb13d', '#ff5a1f', '#fff2b0'], grass:['#9be04f', '#2fae4f', '#eaffb0'], mystic:['#e79bff', '#fff', '#8a3fe0'], power:['#ffc078', '#8a4a2a', '#fff'], electric:['#ffe95c', '#fff', '#ffb300']};
async function show(e){ const w = e.w, mm = w === B.me, before = B.s, aEl = B.el[w][before.p[w].a], dEl = B.el[other(w)][before.p[other(w)].a], c = B.cards[w][before.p[w].a], b = B;
  if(e.k === 'en'){ sfx('en'); paint(e.s); burst(...center(B.el[w][e.i]), COL[B.cards[w][e.i].t], 16, 2.4); await wait(mm ? 260 : 650); }
  else if(e.k === 'atk'){ const m = c.mv[e.i]; $('banner').innerHTML = ''; await banner(esc(m.n) + '!', 700); if(B !== b) return;
    if(e.coin != null){ sfx('coin'); $('banner').innerHTML = `<p class="coin ${e.coin ? '' : 'no'}">${e.coin ? '앞' : '뒤'}</p>`; await wait(1150); $('banner').innerHTML = ''; if(B !== b) return; }
    aEl.classList.add(mm ? 'atkU' : 'atkD'); beam(center(aEl), center(dEl), COL[c.t]); await wait(330); if(B !== b) return; sfx(e.d >= 60 ? 'big' : 'hit'); dEl.classList.add('hit'); burst(...center(dEl), COL[c.t], e.d >= 60 ? 60 : 32, e.d >= 60 ? 7 : 4.5); if(e.d >= 60 && navigator.vibrate) try{ navigator.vibrate(60); }catch(x){}
    num(dEl, e.d ? '-' + e.d : '막음!', e.sh ? `🛡️ ${e.sh} 막음` : e.wk ? '약점 공격!' : ''); const av = before.p[w].b[before.p[w].a].hp, nv = e.s.p[w].b[e.s.p[w].a][0]; if(nv > av) num(aEl, '+' + (nv - av), '', '#8dff8a'); B.keep = other(w); paint(e.s); B.keep = null; await wait(620); aEl.classList.remove('atkU', 'atkD'); dEl.classList.remove('hit'); }
  else if(e.k === 'poison'){ sfx('hit'); num(aEl, '-' + e.d, '독', '#c98bff'); B.keep = w; paint(e.s); B.keep = null; await wait(600); }
  else if(e.k === 'ko'){ sfx('ko'); aEl.classList.add('die'); await wait(700); if(B !== b) return; paint(e.s); await banner(mm ? '내 카드가 쓰러졌어요' : '쓰러뜨렸다!', 950); }
  else if(e.k === 'turn'){ B.touched = 0; paint(e.s); if(w === B.me) sfx('turn'); await banner(w === B.me ? '내 차례!' : '상대 차례', 800); }
  else if(e.k === 'win') B.snap = e.s;
  else { sfx('tap'); paint(e.s); await wait(450); } }
function over(){ const b = B, won = b.snap.win === b.me; paint(b.snap); if(b.done) return; b.done = 1; sfx(won ? 'win' : 'lose'); if(won) confetti(); const k = 'cc_rec', r = store.json(k, {w:0, l:0}); r[won ? 'w' : 'l']++; store.set(k, JSON.stringify(r)); const why = b.why ? b.why() : b.S.why, mvp = b.s.p[b.snap.win]; const c = mvp.b[mvp.a].c;
  modal(`${cardHTML(c)}<div class="side"><h2 style="font-size:34px;color:${won ? '#ffe27a' : '#b9c6ff'}">${won ? '승리!' : '아쉬워요!'}</h2><p>${why === 'quit' ? (won ? '상대가 그만뒀어요' : '대결을 그만뒀어요') : why === 'time' ? '60턴이 지나 점수로 정했어요' : `${won ? esc(c.n) + '의 멋진 활약!' : '다음엔 꼭 이길 거예요!'}`}<br>지금까지 ${r.w}승 ${r.l}패</p><div class="row" data-must><button class="btn g" id="oH">나가기</button><button class="btn" id="oA">한 판 더</button></div><p id="oM" style="color:#ffe08a"></p></div>`, 1);
  $('oH').onclick = () => { close(); leave(); }; $('oA').onclick = async () => { if(!b.code){ close(); return cpu(b.lv); } $('oA').disabled = true; $('oM').textContent = '상대를 기다리는 중…'; try{ netView((await call('cbAgain', {code:b.code})).room); }catch(e){ $('oM').textContent = e.message; } }; }
function leave(){ const b = B; B = null; if(b && b.code){ clearTimeout(NT); NC = null; store.set('cc_room', ''); call('cbLeave', {code:b.code}).catch(() => {}); } go('home'); }
$('bQuit').onclick = async () => { if(await ask('대결을 그만둘까요?', '그만하기', '계속하기')) leave(); };

const shuffle = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
function cpu(lv){ const t = teamReady(); if(!t) return; const pool = shuffle(Object.values(STARTERS).filter(c => !t.some(x => x.id === c.id))), foe = []; if(lv === 2) pool.sort((a, b) => b.r - a.r + Math.random()*2 - 1); for(const c of pool) if(foe.length < 6 && (lv || c.r < 3) && foe.filter(x => x.t === c.t).length < 2) foe.push(c);
  const S = CE.start([{n:'나', cards:t}, {n:['꼬마 로봇', '배틀 로봇', '챔피언 로봇'][lv], cards:foe}], 1 + Math.random()*4e9); newBattle({S, lv, me:0, cards:S.p.map(P => P.b.map(x => x.c)), names:[me.name, S.p[1].n], snap:CE.snap(S)}); }
$('bCpu').onclick = () => { sfx('tap'); if(!teamReady()) return; modal('<h2>누구와 대결할까요?</h2><div class="row" style="flex-direction:column;width:100%"><button class="btn" data-lv="0">🐣 꼬마 로봇 · 쉬움</button><button class="btn" data-lv="1">🤖 배틀 로봇 · 보통</button><button class="btn r" data-lv="2">👑 챔피언 로봇 · 어려움</button></div>'); $('box').onclick = e => { const b = e.target.closest('[data-lv]'); if(b){ $('box').onclick = null; close(); cpu(+b.dataset.lv); } }; };

/* ---------- 친구와 대결 ---------- */
let NC = null, NT = 0;
async function openNet(){ sfx('tap'); if(!teamReady() || !await needUser()) return; lobby(); }
async function lobby(){ NC = null; go('lobby'); $('lMe').textContent = me.name; $('lBody').innerHTML = `<button class="btn" id="lN">방 만들기</button><div class="row"><input class="fld" id="lC" inputmode="numeric" maxlength="4" placeholder="방 번호 4자리" style="width:170px"><button class="btn g" id="lJ">들어가기</button></div><p id="lM">기다리는 친구를 찾는 중…</p><div id="lR" style="display:grid;gap:8px"></div>`;
  $('lN').onclick = () => enter('cbCreate', {}); $('lJ').onclick = () => { const c = $('lC').value.trim(); /^\d{4}$/.test(c) ? enter('cbJoin', {code:c}) : toast('방 번호 4자리를 써 주세요'); };
  const tick = async () => { if(scr !== 'lobby' || NC) return; try{ const d = await call('cbList'); if(scr !== 'lobby' || NC || !$('lR')) return; $('lM').textContent = d.rooms.length ? '기다리는 친구' : '기다리는 친구가 없어요. 방을 만들어 보세요!'; $('lR').innerHTML = d.rooms.map(r => `<div class="room"><span>${esc(r.name)}</span><button class="btn sm" data-c="${r.code}">대결하기</button></div>`).join(''); $('lR').querySelectorAll('[data-c]').forEach(b => b.onclick = () => enter('cbJoin', {code:b.dataset.c})); }catch(e){ if($('lM')) $('lM').textContent = e.message; } clearTimeout(NT); NT = setTimeout(tick, 4000); }; clearTimeout(NT); tick(); }
async function enter(a, p){ const t = teamReady(); if(!t) return; document.querySelectorAll('#lBody button').forEach(b => b.disabled = true); try{ const d = await call(a, Object.assign({team:t.map(c => c.id)}, p)); netView(d.room); }catch(e){ toast(e.message); document.querySelectorAll('#lBody button').forEach(b => b.disabled = false); } }
function netView(r){ NC = r.code; store.set('cc_room', r.code);
  if(r.st === 'wait'){ if(scr !== 'lobby') go('lobby'); $('lBody').innerHTML = `<p>친구에게 이 번호를 알려 주세요</p><div class="code">${r.code}</div><p>친구를 기다리는 중…</p>`; }
  else if(!B || B.code !== r.code || B.gid !== r.gid){ if(r.cards){ close(); newBattle({code:r.code, gid:r.gid, me:r.me, cards:r.cards, names:r.names, snap:r.snap, end:r.end}); B.why = () => B.whyT; B.whyT = r.why; } }
  else { B.whyT = r.why; if(r.end > B.end){ B.end = r.end; if(r.ev) play(r.ev); else { B.q = []; B.snap = r.snap; if(!B.run) next(); } } else if(!B.run && !B.busy) paint(B.snap);
    if(r.st === 'left' && B.done && $('oM')){ $('oM').textContent = '상대가 나갔어요'; $('oA').disabled = true; }
    if(r.st === 'play' && !B.claim && r.away >= 90){ const b = B; b.claim = 1; ask('상대가 90초 넘게 안 보여요. 대결을 끝낼까요?', '내가 이긴 걸로', '더 기다리기').then(y => { if(B !== b) return; if(y) doAct({k:'claim'}); else setTimeout(() => b.claim = 0, 60000); }); } }
  clearTimeout(NT); NT = setTimeout(poll, r.st === 'play' && B && B.s && (B.s.ph === 'pick' ? B.s.pick : B.s.turn) === B.me ? 4000 : 1600); }
async function poll(){ if(!NC) return; const c = NC; try{ const d = await call('cbGet', {code:c, from:B ? B.end : -1}); if(NC === c && !(B && B.busy)) return netView(d.room); }catch(e){ if(/사라졌어요|선수가 아니/.test(e.message)){ toast(e.message); NC = null; store.set('cc_room', ''); if(B){ B = null; close(); } return go('home'); } } if(NC === c){ clearTimeout(NT); NT = setTimeout(poll, 2500); } }
$('lBack').onclick = () => { if(NC){ call('cbLeave', {code:NC}).catch(() => {}); NC = null; store.set('cc_room', ''); clearTimeout(NT); return lobby(); } clearTimeout(NT); go('home'); };

/* ---------- 번쩍 효과 ---------- */
const cv = $('fx'), g = cv.getContext('2d'); let P = [], raf = 0, DP = 1;
function resize(){ DP = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth*DP; cv.height = innerHeight*DP; } addEventListener('resize', resize);
function kick(){ if(!raf) raf = requestAnimationFrame(step); }
function burst(x, y, w, col, n, v){ for(let i = 0; i < n; i++){ const a = Math.random()*6.283, s = v*(.3 + Math.random()); P.push({x, y, vx:Math.cos(a)*s, vy:Math.sin(a)*s - 1, r:2 + Math.random()*v, c:col[i%3], l:1, d:.018 + Math.random()*.02, g:.1}); } P.push({x, y, ring:1, r:w*.2, vr:w*.05, c:col[0], l:1, d:.05}); kick(); }
function beam(a, b, col){ for(let i = 0; i < 34; i++){ const k = i/34, j = 16; P.push({x:a[0] + (Math.random() - .5)*j, y:a[1] + (Math.random() - .5)*j, tx:b[0] + (Math.random() - .5)*40, ty:b[1] + (Math.random() - .5)*40, sx:a[0], sy:a[1], t:-k*.7, r:5 + Math.random()*7, c:col[i%3], l:1, d:0}); } kick(); }
function confetti(){ resize(); const c = ['#ffd23f', '#ff6fa8', '#6fd6ff', '#9be04f', '#e79bff']; for(let i = 0; i < 140; i++) P.push({x:Math.random()*innerWidth, y:-20 - Math.random()*innerHeight*.6, vx:(Math.random() - .5)*2, vy:2 + Math.random()*3, r:5 + Math.random()*5, c:c[i%5], l:1, d:.004, g:.02, q:1, a:Math.random()*6}); kick(); }
function step(){ raf = 0; g.setTransform(DP, 0, 0, DP, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight); for(const p of P){ if(p.t != null){ p.t += .075; if(p.t >= 1){ p.l = 0; continue; } if(p.t < 0) continue; p.x = p.sx + (p.tx - p.sx)*p.t; p.y = p.sy + (p.ty - p.sy)*p.t - Math.sin(p.t*3.14)*30; } else if(p.ring) p.r += p.vr; else { p.x += p.vx; p.y += p.vy; p.vy += p.g; } p.l -= p.d; if(p.l <= 0) continue; g.globalAlpha = Math.min(1, p.l); if(p.ring){ g.strokeStyle = p.c; g.lineWidth = 7*p.l; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.3); g.stroke(); } else if(p.q){ g.save(); g.translate(p.x, p.y); g.rotate(p.a += .1); g.fillStyle = p.c; g.fillRect(-p.r/2, -p.r/4, p.r, p.r/2); g.restore(); } else { g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.r*Math.min(1, p.l + .3), 0, 6.3); g.fill(); } } P = P.filter(p => p.l > 0); g.globalAlpha = 1; if(P.length) kick(); else g.clearRect(0, 0, innerWidth, innerHeight); }

/* ---------- 메뉴 ---------- */
$('bScan').onclick = openScan; $('bNet').onclick = openNet; $('bBook').onclick = () => { sfx('tap'); go('book'); }; $('hBack').onclick = launcher; document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go)); $('hSound').onclick = () => { mute = !mute; store.set('cc_mute', mute ? '1' : ''); drawHome(); sfx('tap'); };
$('bRule').onclick = () => { sfx('tap'); modal(`<h2>게임 방법</h2><ul><li>카드 6장이 한 팀! 한 장이 싸우고 나머지는 기다려요.</li><li>내 차례마다 <b>에너지 1개</b>를 카드에 줘요.</li><li>에너지가 모이면 <b>기술</b>로 공격! 공격하면 차례가 끝나요.</li><li>에너지를 내고 싸우는 카드를 <b>교체</b>할 수 있어요.</li><li>🪙 표시 기술은 <b>동전</b>을 던져 앞면이 나오면 더 좋아요.</li><li>상대 카드 <b>3장</b>을 먼저 쓰러뜨리면 이겨요.</li></ul><div class="ring"><span>앞이 뒤를 이겨요 (+${CE.WEAK})</span>${CE.TYPES.concat(CE.TYPES[0]).map(t => `<span>${ty(t)}${TN[t]}</span>`).join('▶')}</div><button class="btn" onclick="close_()">알겠어요</button>`); };
window.__androidBack = () => { if($('modal').classList.contains('on')){ if(!$('box').querySelector('[data-must]')) close(); } else if(scr === 'battle') $('bQuit').click(); else if(scr === 'scan') $('sBack').click(); else if(scr === 'lobby') $('lBack').click(); else if(scr === 'book') go('home'); else launcher(); return true; };
go('home'); sync(); { const r = store.get('cc_room', ''); if(r && me.id && net.ok){ NC = r; poll(); } }
