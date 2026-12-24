/* =========================================================
   😈 돌발 상황: 폭주족 · 칼치기 · 제멋대로 운전 · 신호 위반 차 ·
      갑자기 나오는 주차 차 · 공 따라 뛰는 아이 · 거꾸로 오는 오토바이
   ========================================================= */
DIMS.bike = {hl:1.02, hw:.36, mid:0, base:1.36};
const BIKE = {m:270, Iz:95, r:.31};
/* 오토바이와 탄 사람 (한 덩어리로 합쳐 가볍게) */
function bikeGeo(col, suit, box, hd){
  const B = {p:[], n:[], c:[], i:[]}, M4 = (x, y, z, rx, ry, rz, sx, sy, sz) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), new THREE.Vector3(sx || 1, sy || sx || 1, sz || sx || 1));
  const add = (g, m, c) => { const P = g.attributes.position, N = g.attributes.normal, v = new THREE.Vector3(), o = B.p.length/3, k = new THREE.Matrix3().getNormalMatrix(m), q = new THREE.Color(c); for(let i = 0; i < P.count; i++){ v.fromBufferAttribute(P, i).applyMatrix4(m); B.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(k).normalize(); B.n.push(v.x, v.y, v.z); B.c.push(q.r, q.g, q.b); } for(const a of g.index.array) B.i.push(o + a); };
  const rod = (a, b, r, c, r2) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), L = d.length(), g = new THREE.CylinderGeometry(r2 || r, r, L, 9); add(g, new THREE.Matrix4().compose(A.clone().addScaledVector(d, .5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), d.normalize()), new THREE.Vector3(1,1,1)), c); };
  const ball = new THREE.SphereGeometry(1, 14, 10), tire = new THREE.TorusGeometry(.245, .068, 9, 22), rim = new THREE.TorusGeometry(.175, .014, 5, 18);
  for(const z of [.68, -.68]){ add(tire, M4(0, .31, z, 0, Math.PI/2), 0x0b0b0c); add(rim, M4(0, .31, z, 0, Math.PI/2), 0x9aa0a6); for(let q = 0; q < 5; q++){ const a = q*Math.PI*.4; rod([0,.31,z], [0, .31 + Math.sin(a)*.18, z + Math.cos(a)*.18], .012, 0x8a9096); } }
  for(const s of [1,-1]){ rod([s*.085,.31,.68], [s*.075,.86,.44], .024, 0xb9bec4); rod([s*.07,.31,-.68], [s*.09,.42,-.12], .026, 0x2a2d30); rod([s*.13,.30,-.05], [s*.17,.42,-.78], .036, 0xa8adb2, .048); rod([s*.05,.92,.42], [s*.31,.95,.32], .015, 0x1a1c1e); rod([s*.2,.94,.4], [s*.29,1.1,.46], .009, 0x1a1c1e); add(ball, M4(s*.3, 1.12, .46, 0, 0, 0, .055, .035, .02), 0x22262a); }
  const wedge = (pts, w, m, c) => { const s = new THREE.Shape(); pts.forEach(([z, y], i) => i ? s.lineTo(z, y) : s.moveTo(z, y)); const g = new THREE.ExtrudeGeometry(s, {depth:w, bevelEnabled:true, bevelThickness:.035, bevelSize:.03, bevelSegments:3, curveSegments:4}); g.translate(0, 0, -w/2); g.rotateY(-Math.PI/2); if(!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); add(g, m || M4(0,0,0), c); };
  add(new THREE.BoxGeometry(.22,.3,.4), M4(0,.45,.02), 0x34383c); add(new THREE.CylinderGeometry(.11,.11,.3,14), M4(0,.4,.12,0,0,Math.PI/2), 0x55595e);
  wedge([[.72,.80],[.60,.98],[.42,1.04],[.34,.90],[.40,.74],[.60,.70]], .16, null, col); wedge([[.52,1.0],[.42,1.17],[.37,1.16],[.40,1.02]], .11, null, 0x10151a); wedge([[.44,.78],[.36,.84],[.02,.74],[.06,.50],[.20,.34],[.36,.40]], .20, null, col); wedge([[.36,.84],[.30,.95],[.08,.96],[-.10,.82],[-.04,.74],[.24,.74]], .17, null, col); wedge([[-.06,.80],[-.12,.84],[-.42,.86],[-.46,.80],[-.2,.74]], .15, null, 0x141414); wedge([[-.40,.80],[-.46,.90],[-.86,.99],[-.80,.90],[-.52,.78]], .11, null, col); wedge([[.88,.66],[.70,.68],[.50,.60],[.66,.64]], .08, null, col); wedge([[.735,.80],[.70,.86],[.60,.82]], .13, null, 0xf4f6f2);
  add(new THREE.BoxGeometry(.18,.12,.02), M4(0,.72,-.88,.3), 0xe8ebe6); rod([0,.80,-.6], [0,.70,-.86], .02, 0x1a1c1e);
  if(box){ add(new THREE.BoxGeometry(.46,.42,.44), M4(0,1.04,-.58), box); }
  /* 헬멧: 머리 자리에 맞춰서 */
  const [hx, hy, hz] = [0, hd.y + .085, hd.z + .035]; add(new THREE.SphereGeometry(1, 22, 16), M4(hx, hy, hz, 0,0,0, .132,.148,.158), col); add(new THREE.SphereGeometry(1, 18, 10, 0, Math.PI*2, 1.35, .95), M4(hx, hy - .004, hz + .012, .12,0,0, .128,.150,.168), col); add(new THREE.SphereGeometry(1, 20, 10, .42, Math.PI - .84, 1.12, .62), M4(hx, hy, hz + .004, 0,0,0, .1365,.150,.1645), 0x0a0d12); add(new THREE.CylinderGeometry(.093, .10, .05, 16), M4(hx, hy - .128, hz - .012, .1), 0x101114);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3)); g.setIndex(B.i); return g;
}
function riderOf(col, suit, box){ const c = people.kinds.find(k => k.n === (box ? 'student' : 'jacket')), S = new THREE.Color(suit), up = [S.r, S.g, S.b].map(v => Math.pow(v, .4545)*(box ? 1.25 : 2.6) + .08), man = sitGeo(c, {sc:.97, hip:[0,.93,-.27], lean:box ? 8 : 22, head:box ? 4 : 10, foot:[.17,.42,-.10], hand:[.285,.985,.285], top:up, pants:box ? [.8,.8,.85] : [.34,.33,.36]}); if(!c.ride) c.ride = weather(new THREE.MeshStandardMaterial({map:c.map, vertexColors:true, roughness:box ? .8 : .55, side:THREE.DoubleSide, envMapIntensity:1}), 'person'); return {bike:bikeGeo(col, suit, box, man.userData.head), man, mat:c.ride}; }
const bikeLooks = {}, bikeMat = weather(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.38, metalness:.25, envMapIntensity:1.1}));
class BikeView {                                                                   // CarView와 똑같이 쓸 수 있게
  constructor(scene, look){ this.scene = scene; this.bust = [0,0,0,0]; this.dmg = 0; const [c, s, b] = look, k = look.join(); const L = bikeLooks[k] || (bikeLooks[k] = riderOf(c, s, b)); this.g = new THREE.Mesh(L.bike, bikeMat); this.man = new THREE.Mesh(L.man, L.mat); this.man.castShadow = this.g.castShadow = true; this.g.add(this.man); this.g.rotation.order = 'YXZ'; this.fall = 0; scene.add(this.g); }
  far(){} brake(){} dent(){ this.dmg = 1; } reset(){ this.fall = 0; } dispose(){ this.scene.remove(this.g); }
  put(c, y){ this.fall += ((c.free ? 1.35*(c.side || 1) : 0) - this.fall)*.12; const l = this.fall || clamp(-(c.r || 0)*c.v*.075, -.55, .55); this.g.position.set(c.x, y + Math.abs(Math.sin(this.fall))*.2, c.z); this.g.rotation.set(0, c.yaw, l); shadowAt(c, null, y); }
}
const GANG = [[0xc4161c,0x15161a],[0x1d57c9,0x20242c],[0xe8890c,0x1a1a1d],[0x139a4b,0x24262b],[0x7a1fb0,0x17171b]], POST = [0xd8262c,0x33506e,0xf2f2ee];

const WILD = {
  gang:{icon:'🏍️', say:'폭주족이 몰려와요! 천천히 가요', hit:'폭주족과 부딪혔어요', dur:17},
  cut:{icon:'😡', say:'난폭 운전! 갑자기 끼어들어요', hit:'끼어든 차와 부딪혔어요', dur:9},
  odd:{icon:'🤷', say:'앞차가 제멋대로예요! 거리를 둬요', hit:'제멋대로 차와 부딪혔어요', dur:22},
  run:{icon:'🚨', say:'신호를 어기고 달려오는 차!', hit:'신호 위반 차와 부딪혔어요', dur:7},
  pull:{icon:'🅿️', say:'세워둔 차가 갑자기 나와요!', hit:'튀어나온 차와 부딪혔어요', dur:7},
  kid:{icon:'⚽', say:'아이가 뛰어나와요! 멈춰요!', hit:'', dur:7},
  back:{icon:'🛵', say:'오토바이가 거꾸로 달려와요!', hit:'거꾸로 온 오토바이와 부딪혔어요', dur:9}
};
const Wild = {
  on:[], next:7, last:'', good:0, ball:null, snd:0, only:null, used:{}, late:0,
  every(){ return [15, 9, 5.5][opt.level]*(.75 + Math.random()*.5); },
  clear(){ for(const c of traffic.cars) if(c.temp) c.gone = true; for(const c of traffic.cars) c.wild = c.ev = null; this.sweep(); this.on = []; this.next = 7; this.good = 0; this.last = ''; if(this.ball) this.ball.visible = false; for(const p of people.list) if(p.fast){ p.fast = 0; p.road = false; people.place(p, me ? me.x : 0, me ? me.z : 0, true); } },
  sweep(){ if(!traffic.cars.some(c => c.gone)) return; for(const c of traffic.cars) if(c.gone) c.view.dispose(); traffic.cars = traffic.cars.filter(c => !c.gone); },
  car(type, color, e, l, s, v){ const c = new Rig(type); c.view = new CarView(scene, type, color); return this.join(c, e, l, s, v); },
  bike(look, e, l, s, v){ const c = new Rig('casper'); c.type = 'bike'; c.spec = BIKE; c.dim = DIMS.bike; c.bike = true; c.side = Math.random() < .5 ? 1 : -1; c.view = new BikeView(scene, look); return this.join(c, e, l, s, v); },
  join(c, e, l, s, v){ c.reset = () => { c.view.reset(); c.wreck = false; }; c.temp = true; traffic.put(c, e, l, s); c.v = v; c.vx = Math.sin(c.yaw)*v; c.vz = Math.cos(c.yaw)*v; traffic.cars.push(c); return c; },
  free(x, z, r){ return !traffic.all().some(o => Math.hypot(o.x-x, o.z-z) < r); },
  lane(a){ return a.e.lanes > 1 && Math.abs(a.o - a.e.R.off[0]) < Math.abs(a.o - a.e.R.off[1]) ? 0 : a.e.lanes - 1; },
  shift(c, l){ c.lat += c.e.R.off[c.l] - c.e.R.off[l]; c.l = l; traffic.choose(c); },
  z(c){ return toLocal(me, c.x - me.x, c.z - me.z)[1]; },
  go(k, cars, f, quiet){ const ev = {k, t:0, cars, f, near:99, hit:false}; for(const c of cars){ c.ev = ev; c.wild = Object.assign({v:10, rate:2.6}, c.wild); } this.on.push(ev); this.last = k; if(opt.level < 2 && !quiet) msg(`${WILD[k].icon} ${WILD[k].say}`, 2.2); return ev; },
  /* ---------- 하나씩 시작하기 (지금 할 수 없으면 false) ---------- */
  start:{
    gang(a, W, v){ const n = [2,3,5][opt.level], e = a.e, l = e.lanes - 1; if(a.s - e.s0 < 20 + n*3.2) return false; const cs = [], base = e.lanes > 1 ? (e.R.off[0] + e.R.off[1])/2 : .1;
      for(let i = 0; i < n; i++){ const s = a.s - 17 - i*3.4, o = base + (i % 2 ? .35 : -.35), [x, z] = City.at(e, s, o); if(!W.free(x, z, 2.2)) continue; const c = W.bike(GANG[(i + (W.gi = (W.gi || 0) + 1)) % 5], e, l, s, v + 6); c.lat = c.latT = o - e.R.off[l]; c.x = x; c.z = z; c.wild = {v:Math.max(v + 7, 12), sig:1, acc:6, ph:i*1.9, st:0, rate:3.4}; cs.push(c); } if(!cs.length) return false;
      return W.go('gang', cs, (ev, dt) => { for(const c of cs){ const w = c.wild; if(!w || c.free) continue; const z = W.z(c), O = c.e.R.off[c.l], mid = (c.e.lanes > 1 ? (c.e.R.off[0] + c.e.R.off[1])/2 : .1) - O;
        if(w.st === 0){ c.latT = mid + Math.sin(ev.t*2.2 + w.ph)*.25; if(z < -30) w.v = 18; else w.v = Math.max(me.fwd + 6, 11); if(z > 7.5 + w.ph){ w.st = 1; w.t = 0; } }
        else if(w.st === 1){ w.t += dt; c.latT = Math.sin(ev.t*1.9 + w.ph)*1.35; w.v = me.fwd < 2 ? 14 : clamp(me.fwd*.8, 5, 11); if(w.t > 5.5 || z < 2) w.st = 2; }
        else { w.v = 19; c.latT = mid; } } }); },
    cut(a, W, v){ const e = a.e; if(v < 4.5 || e.s1 - a.s < 38 || a.s - e.s0 < 18) return false; const two = e.lanes > 1, l = W.lane(a), ol = two ? 1 - l : 0, s = a.s - 15, side = two ? 0 : -(e.R.off[0] + 1.75), [x, z] = City.at(e, s, e.R.off[ol] + side); if(!W.free(x, z, 6)) return false;
      if(two ? traffic.cars.some(o => o.e === e && o.seg === 0 && o.l === ol && o.s > s && o.s < a.s + 15) : traffic.cars.some(o => { const p = (o.x-me.x)*e.dx + (o.z-me.z)*e.dz, q = (o.x-e.a.x)*e.rx + (o.z-e.a.z)*e.rz; return q < 0 && q > -6 && p > -16 && p < 85; })) return false;
      const c = W.car(pickOf(Math.random, ['grandeur','sonata','avante','tucson']), pickOf(Math.random, [0,5,2,6]), e, ol, s, v + 5); c.lat = c.latT = side; c.x = x; c.z = z; c.wild = {v:v + 7, acc:5, sig:1, st:0, rate:[2.4,3.2,4][opt.level], bl:0}; const gap = [5,3,2][opt.level];
      return W.go('cut', [c], (ev, dt) => { const w = c.wild; if(!w || c.free) return; const g = W.z(c) - me.dim.mid - me.dim.hl - c.dim.hl + c.dim.mid;
        if(w.st === 0){ w.v = Math.max(me.fwd + 6.5, 9); if(g > gap){ w.st = 1; w.t = 0; if(two && c.seg === 0 && c.e.lanes > 1) W.shift(c, l < c.e.lanes ? l : 0); c.latT = 0; horn2(); } }
        else if(w.st === 1){ w.t += dt; w.v = w.t < .45 ? me.fwd + 1 : me.fwd*[.5,.3,.12][opt.level]; if(w.t > 1.9) w.st = 2; } else w.v = 15; }, true); },
    odd(a, W, v){ const e = a.e, l = W.lane(a), c = traffic.cars.find(o => !o.temp && !o.free && !o.wild && o.seg === 0 && o.e === e && o.l === l && o.s - a.s > 9 && o.s - a.s < 46); if(!c) return false; c.wild = {v:7, st:0, n:2, bl:0, rate:1.9};
      return W.go('odd', [c], (ev, dt) => { const w = c.wild; if(!w) return; const q = c.e.lanes > 1 ? 1.5 : .95; c.latT = Math.sin(ev.t*1.15)*q + Math.sin(ev.t*2.7)*.35; if((w.n -= dt) < 0){ w.st = w.st ? 0 : 1; w.n = w.st ? .9 + Math.random()*1.1 : 1.8 + Math.random()*2.6; w.v = w.st ? 0 : 4 + Math.random()*7; w.bl = pickOf(Math.random, [0,1,3,1,3]); } }); },
    run(a, W, v){ const e = a.e, S = sig[e.b.id], D = e.s1 - a.s + 7, eta = D/Math.max(v, 4); const mn = G.man.find(m => m.e === e && m.s > G.s - 2); if(v < 4 || !mn || S.look(e.k) !== 'g' || eta < 2.2 || eta > 5.4) return false;
      const fs = [1,3].map(t => e.b.inn[(e.k + t) % 4]).filter(f => f && City.nexts(f).some(g => City.turnOf(f, g) === 0)); if(!fs.length) return false; const f = pickOf(Math.random, fs), vr = [10,12,14][opt.level], s = f.s1 + 7 - vr*(eta - .25), l = f.lanes - 1; if(s < f.s0 + 2) return false; const lo = Math.max(l, 0); if(traffic.cars.some(o => o.e === f && o.seg === 0 && o.l === lo && o.s > s - 7)) return false;
      const c = W.car(pickOf(Math.random, ['sonata','casper','tucson','creta']), pickOf(Math.random, [0,1,2,6]), f, lo, s, vr), g = City.nexts(f).find(q => City.turnOf(f, q) === 0); c.f = g; c.m = Math.min(lo, g.lanes-1); c.turn = 0; c.path = City.connector(f, lo, g, c.m); c.wild = {v:vr, sig:1, acc:5, blind:1};
      return W.go('run', [c], ev => { if(ev.t > .6 && !ev.h){ ev.h = 1; horn2(); } const w = c.wild; if(!w) return; if(c.seg === 0 && c.e !== f) w.blind = 0; else if(c.seg === 0){ const at = traffic.meAt, L = at && at.e === e ? e.s1 - at.s + 7 : 0; if(L > 24) w.v = clamp((f.s1 + 7 - c.s)/Math.max(.4, L/Math.max(me.fwd, 3) - .15), 6, vr + 5); } }); },
    pull(a, W, v){ const e = a.e; if(e.lanes > 1 || v < 4) return false; const T = [2.7,2.1,1.6][opt.level], want = a.s + 2.4 + v*T, r = parked.items.filter(r => !r.awake).map(r => ({r, s:(r.x-e.a.x)*e.dx + (r.z-e.a.z)*e.dz, o:(r.x-e.a.x)*e.rx + (r.z-e.a.z)*e.rz})).filter(q => q.o > 3.4 && q.o < 6 && q.s > a.s + 9 && Math.abs(q.s - want) < 5 && q.s < e.s1 - 14).sort((p, q) => Math.abs(p.s-want) - Math.abs(q.s-want))[0]; if(!r) return false;
      const p = r.r, y = p.yaw; if(traffic.cars.some(o => o.e === e && o.seg === 0 && o.s > a.s && o.s < r.s + 9)) return false; p.awake = true; p.solid.off = true; parked.near(me.x, me.z, true); const c = W.car(p.type, p.color, e, 0, r.s, 0); c.x = p.x; c.z = p.z; c.yaw = y; c.lat = r.o - e.R.off[0]; c.latT = 0; c.wild = {v:6.5, acc:4.5, rate:2.5, bl:1};
      return W.go('pull', [c], ev => { if(c.wild && ev.t > 2){ c.wild.bl = 0; c.wild.v = 8.5; } }); },
    kid(a, W, v){ const e = a.e; if(v < 4) return false; const T = [2.9,2.4,2.0][opt.level], sd = e.lanes > 1 || Math.random() < .75 ? 1 : -1, h = e.half + 1.3; let s = Math.max(a.s + 10, a.s + 2.4 + v*T + (sd < 0 ? 4 : 0)); if(e.lanes < 2) for(let q = 0; q < 6; q++){ const [x, z] = City.at(e, s, sd*4.7); if(!parked.items.some(r => !r.awake && Math.hypot(r.x + Math.sin(r.yaw)*r.dim.mid - x, r.z + Math.cos(r.yaw)*r.dim.mid - z) < 2.75)) break; s += 1.2; } if(s > e.s1 - 5) return false;
      const A = City.at(e, s, sd*h), Z = City.at(e, s, -sd*h), nb = people.blockAt(Z); if(!nb || !people.blockAt(A)) return false; const L = people.list.filter(p => !p.road && !p.fast && (p.st === 'off' || Math.hypot(p.x-me.x, p.z-me.z) > 45)), p = L.find(p => p.h < .8) || L[0]; if(!p) return false;
      Object.assign(p, {st:'go', t:0, a:A, e:Z, len:Math.hypot(Z[0]-A[0], Z[1]-A[1]), nb, x:A[0], z:A[1], yaw:Math.atan2(Z[0]-A[0], Z[1]-A[1]), fast:3.3, jump:0, road:true}); if(!W.ball){ W.ball = new THREE.Mesh(new THREE.SphereGeometry(.15, 16, 12), new THREE.MeshStandardMaterial({color:0xff5a1f, roughness:.5})); W.ball.castShadow = true; scene.add(W.ball); } W.ball.visible = true; beep(880, .25, .12, 'triangle', 1200);
      const d = [(Z[0]-A[0])/p.len, (Z[1]-A[1])/p.len]; return W.go('kid', [], ev => { const q = Math.min(p.len + 1, .8 + ev.t*4.3); W.ball.position.set(A[0] + d[0]*q, .15 + Math.abs(Math.sin(ev.t*6))*.45*Math.exp(-ev.t*.4), A[1] + d[1]*q); W.ball.rotation.x += .2; ev.near = Math.min(ev.near, Math.hypot(p.x-me.x, p.z-me.z)); if(p.jump > .4 && me.speed > 2) ev.hit = true; if(!p.fast && ev.t < 90) ev.t = 99; }); },
    back(a, W, v){ const e = a.e, f = City.edges.find(q => q.a === e.b && q.b === e.a); if(!f || v < 3) return false; const d = Math.min(78, e.s1 - a.s - 1); if(d < 46) return false; const l = 0, o = e.R.off[W.lane(a)], s = f.len - (a.s + d); if(s < f.s0) return false; const c = W.bike(POST, f, l, s, 8); c.lat = c.latT = -(f.R.off[l] + o); const [x, z] = City.at(f, s, -o); c.x = x; c.z = z; c.wild = {v:[7,8.5,10][opt.level], acc:4, rate:[4.2,3.6,3.2][opt.level], sig:1, blind:1};
      return W.go('back', [c], ev => { const w = c.wild; if(!w) return; const q = W.z(c); if(q < 11 + (me.fwd + c.v)*[.95,.75,.6][opt.level] || c.v < .5 && ev.t > 2){ c.latT = 0; if(!ev.h){ ev.h = 1; horn2(); } } }); }
  },
  step(dt){
    this.sweep(); if(mode !== 'drive') return; const a = traffic.meAt, v = Math.max(0, me.fwd);
    for(const ev of this.on){ ev.t += dt; for(const c of ev.cars) if(!c.gone) ev.near = Math.min(ev.near, Math.hypot(c.x-me.x, c.z-me.z)); ev.f(ev, dt); const far = ev.cars.length && ev.t > 2 && ev.cars.every(c => c.gone || c.free || (ev.k !== 'gang' && ev.k !== 'cut' && (this.z(c) < -9 || this.z(c) > 75)) || Math.hypot(c.x-me.x, c.z-me.z) > 60);
      if(ev.t > WILD[ev.k].dur || far || ev.hit && ev.t > 3){ ev.end = true; if(ev.k === 'kid' && this.ball) this.ball.visible = false; for(const c of ev.cars){ c.ev = null; if(c.temp){ c.wild = {v:15, sig:1, acc:4, rate:2.6}; c.latT = 0; } else { c.wild = null; c.latT = 0; } }
        if(!ev.hit && ev.near < 15){ this.good++; pen = Math.max(0, pen - 5); bar(); praise(`🛡️ 잘 피했어요!  +5점`); } } }
    this.on = this.on.filter(e => !e.end); if(this.on.some(e => e.k === 'gang') && (this.snd -= dt) < 0){ this.snd = .1; let d = 99; for(const c of traffic.cars) if(c.bike && !c.free) d = Math.min(d, Math.hypot(c.x-me.x, c.z-me.z)); if(d < 60) beep(78 + Math.random()*26, .14, .10*(1 - d/60), 'sawtooth', 64); }
    if((this.next -= dt) > 0) return; if(!a || this.on.length > (opt.level > 1 ? 1 : 0) || G.len - G.s < 45){ this.next = .6; return; }
    const ks0 = (this.only ? [this.only] : Object.keys(WILD).filter(k => k !== this.last && !this.on.some(e => e.k === k))), few = Math.min(...ks0.map(k => this.used[k] || 0)), ks = ks0.filter(k => (this.used[k] || 0) - few <= this.late/2.5).sort(() => Math.random() - .5);      // 덜 나온 것부터 골고루
    for(const k of ks) if(this.start[k](a, this, v)){ this.used[k] = (this.used[k] || 0) + 1; this.late = 0; this.next = this.every() + (opt.level > 1 ? 0 : 4); return; } this.next = .35; this.late += .35;
  }
};
const horn2 = () => { beep(392, .5, .12, 'sawtooth'); beep(494, .5, .12, 'sawtooth'); };
function praise(t){ const f = document.createElement('div'); f.className = 'ok'; f.textContent = t; $('pops').appendChild(f); setTimeout(() => f.remove(), 3000); beep(784, .16, .13, 'triangle'); setTimeout(() => beep(1047, .25, .13, 'triangle'), 130); }
function bikeLights(c){ if(c.free) return; const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); lightAt(c.x + fx*.85, .86, c.z + fz*.85, .8, .8, .72, .6); lightAt(c.x - fx*.92, .82, c.z - fz*.92, .8, .05, .03, .38); }
