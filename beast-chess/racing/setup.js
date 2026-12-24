/* =========================================================
   🏎️ 게임 진행 · 카메라 · 소리 · 조작
   ========================================================= */
const WEB_URL = 'https://script.google.com/macros/s/AKfycbwZYsD10I_IJh5dQYUS5BCk3VQKHqPp4SZTu-MEwtZ8c9dOeJ8_4Dl2i6qS1LI3xjpBKQ/exec';
const $ = id => document.getElementById(id), show = id => $(id).classList.add('show'), hide = id => $(id).classList.remove('show');
const store = { get(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }, set(k, v){ try{ localStorage.setItem(k, v); }catch(e){} } };
function goLauncher(){
  if(mp.code) net.call('rcLeave', {code:mp.code, pid:mp.pid}).catch(() => {});
  if(/googleusercontent\.com$/.test(location.hostname)){ const a = document.createElement('a'); a.href = WEB_URL; a.target = '_top'; document.body.appendChild(a); a.click(); }
  else location.href = 'index.html';
}
const fmt = t => t == null || !isFinite(t) ? '--:--.--' : `${Math.floor(t/60)}:${(t%60 < 10 ? '0' : '') + (t%60).toFixed(2)}`;
const LAPS = 3, TYPES = Object.keys(CARS), QS = new URLSearchParams(location.search);
const LEVELS = [
  {name:'쉬움', desc:'저절로 달려요. 핸들만 돌려요!', ai:[.64,.76], assist:true, limit:33, esc:1.3},
  {name:'보통', desc:'가속과 브레이크를 직접 밟아요', ai:[.77,.87], limit:0, esc:1},
  {name:'어려움', desc:'차가 진짜처럼 미끄러져요', ai:[.89,.97], limit:0, esc:.3}];
const opt = Object.assign({car:'avante', color:0, level:0, sound:true}, (() => { try{ return JSON.parse(store.get('rc_opt')) || {}; }catch(e){ return {}; } })());
if(!CARS[opt.car]) opt.car = 'avante';
/* 차마다 색을 따로 기억해요 (처음 색: 싼타페는 고동색) */
const FIRST = {avante:0, santafe:8, tucson:1, creta:6, ioniq5:2, casper:3, sonata:4, palisade:5, grandeur:5};
if(!opt.cc) opt.cc = opt.car === 'santafe' ? {} : {[opt.car]:opt.color};
const colorOf = t => PAINTS[opt.cc[t]] ? opt.cc[t] : FIRST[t]; opt.color = colorOf(opt.car);
const saveOpt = () => store.set('rc_opt', JSON.stringify(opt));

/* ---------- 화면 준비 ---------- */
const renderer = new THREE.WebGLRenderer({canvas:$('cv'), antialias:true, powerPreference:'high-performance'});
renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .15, 1500);
const RATIOS = [Math.min(devicePixelRatio || 1, 2), 1.5, 1.2, 1, .8].filter((v, i, a) => !i || v < a[0]); let qual = 0;
function resize(){ renderer.setPixelRatio(RATIOS[qual]); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
const world = buildWorld(scene, renderer);

