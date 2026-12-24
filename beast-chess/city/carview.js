/* =========================================================
   💥 차 보여주기와 찌그러짐: 차마다 부품을 5덩어리로 합쳐 가볍게 그리고,
   부딪히면 닿은 자리의 철판을 진짜로 밀어 넣어요
   ========================================================= */
const baked = {}, paintCache = {}, trimMat = weather(new THREE.MeshStandardMaterial({vertexColors:true, roughness:.42, metalness:.35})), PARTS = ['paint','glass','trim','front','rear','side'];
const glassMat = weather(new THREE.MeshPhysicalMaterial({color:0x0a0f14, roughness:.04, metalness:.15, clearcoat:1, clearcoatRoughness:.02, envMapIntensity:1.6, vertexColors:true}));
const paintOf = c => paintCache[c] || (paintCache[c] = weather(new THREE.MeshPhysicalMaterial({color:PAINTS_CITY[c], metalness:.35, roughness:.3, clearcoat:1, clearcoatRoughness:.03, envMapIntensity:1.15, vertexColors:true})));
const PAINTS_CITY = [...PAINTS.map(p => p[1]), 0x8d9298, 0x3b4148, 0xc9cdd0];          // 거리에는 은색·회색 차도 많아요
function bake(type){
  if(baked[type]) return baked[type]; const root = makeCar(type, 0xffffff), {body, paint, tail} = root.userData, C = carShell(type), S = sharedMats(), out = {}; root.updateMatrixWorld(true);
  const acc = {}, v = new THREE.Vector3(), nm = new THREE.Matrix3(), put = (key, g, mtx, col, from, count) => { const A = acc[key] || (acc[key] = {p:[], n:[], u:[], c:[], i:[]}), map = {}, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, ix = g.index; nm.getNormalMatrix(mtx); for(let q = from; q < from + count; q++){ const k = ix ? ix.getX(q) : q; if(map[k] === undefined){ map[k] = A.p.length/3; v.fromBufferAttribute(P, k).applyMatrix4(mtx); A.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, k).applyMatrix3(nm).normalize(); A.n.push(v.x, v.y, v.z); A.u.push(U ? U.getX(k) : 0, U ? U.getY(k) : 0); A.c.push(...col); } A.i.push(map[k]); } };
  body.traverse(o => { if(!o.isMesh) return; const g = o.geometry, ms = Array.isArray(o.material) ? o.material : [o.material], gs = Array.isArray(o.material) ? g.groups : [{start:0, count:(g.index || g.attributes.position).count, materialIndex:0}]; for(const q of gs){ const m = ms[q.materialIndex]; if(!m) continue; const key = m === paint ? 'paint' : m === S.glass ? 'glass' : m === tail ? 'rear' : m === C.tex.frontMat ? 'front' : m === C.tex.sideMat ? 'side' : 'trim'; put(key, g, o.matrixWorld, key === 'trim' ? [m.color.r, m.color.g, m.color.b] : [1,1,1], q.start, q.count); } });
  for(const k of PARTS){ const A = acc[k], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(A.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3)); g.setIndex(A.i); out[k] = g; }
  const dec = m => { m.vertexColors = true; return weather(m, 'gen'); }, on = tail.clone(), off = tail; on.emissiveIntensity = 2.6; off.emissiveIntensity = .3;
  const lo = {}; for(const k of PARTS) lo[k] = simplify(out[k], k === 'trim' ? .06 : k === 'glass' ? .13 : .11);
  return baked[type] = {geo:out, lo, front:dec(C.tex.frontMat), side:dec(C.tex.sideMat), on:dec(on), off:dec(off), S:SHAPES[type]};
}
/* 멀리 있는 차는 점을 합쳐 가볍게 */
function simplify(g, cell){
  const P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv && g.attributes.uv.array, C = g.attributes.color.array, ix = g.index.array, map = new Map(), own = new Int32Array(P.length/3), p = [], n = [], u = [], c = [], i2 = [], cnt = [];
  for(let i = 0; i < own.length; i++){ const a = i*3, key = [Math.round(P[a]/cell), Math.round(P[a+1]/cell), Math.round(P[a+2]/cell), Math.round(N[a]*1.2), Math.round(N[a+1]*1.2), Math.round(N[a+2]*1.2), C[a] > .02 ? 1 : 0].join(); let k = map.get(key); if(k === undefined){ k = cnt.length; map.set(key, k); p.push(0,0,0); n.push(0,0,0); u.push(0,0); c.push(C[a], C[a+1], C[a+2]); cnt.push(0); } own[i] = k; cnt[k]++; for(let q = 0; q < 3; q++){ p[k*3+q] += P[a+q]; n[k*3+q] += N[a+q]; } if(U){ u[k*2] += U[i*2]; u[k*2+1] += U[i*2+1]; } }
  cnt.forEach((m, k) => { for(let q = 0; q < 3; q++) p[k*3+q] /= m; u[k*2] /= m; u[k*2+1] /= m; const l = Math.hypot(n[k*3], n[k*3+1], n[k*3+2]) || 1; for(let q = 0; q < 3; q++) n[k*3+q] /= l; }); for(let i = 0; i < ix.length; i += 3){ const a = own[ix[i]], b = own[ix[i+1]], d = own[ix[i+2]]; if(a !== b && b !== d && a !== d) i2.push(a, b, d); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); o.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); o.setIndex(i2); return o;
}
/* 모든 차의 바퀴는 한꺼번에 그려요 */
const Wheels = (() => { const n = 280, W = wheelGeo, S = sharedMats(), B = {p:[], n:[], c:[], i:[]}, add = (g, m, c) => { const P = g.attributes.position, N = g.attributes.normal, v = new THREE.Vector3(), o = B.p.length/3, k = new THREE.Matrix3().getNormalMatrix(m); for(let i = 0; i < P.count; i++){ v.fromBufferAttribute(P, i).applyMatrix4(m); B.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(k).normalize(); B.n.push(v.x, v.y, v.z); B.c.push(...c); } for(const q of g.index.array) B.i.push(o + q); }; const I = new THREE.Matrix4(), rot = (a, x) => new THREE.Matrix4().makeRotationX(a).setPosition(x, 0, 0), cc = m => [m.color.r, m.color.g, m.color.b], tex = g => { if(g.index) return g; g = g.clone(); g.setIndex([...Array(g.attributes.position.count).keys()]); return g; };
  add(W.tire, I, [.009,.009,.010]); add(W.back, I, [.003,.003,.003]); add(W.lip, I, cc(S.rim)); add(W.hub, rot(0, .075), cc(S.rim)); add(W.disc, rot(0, .03), cc(S.disc)); for(let q = 0; q < 10; q++) add(tex(W.spoke), rot((Math.floor(q/2) + (q % 2 ? .13 : -.13))*Math.PI*2/5, .068), cc(S.rim));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3)); g.setIndex(B.i);
  const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({vertexColors:true, roughness:.45, metalness:.55}), n); m.frustumCulled = false; m.castShadow = true;
  const l = new THREE.InstancedMesh(simplify(g, .06), m.material, n); l.frustumCulled = false; l.castShadow = true;
  const sc = document.createElement('canvas'); sc.width = sc.height = 128; const x = sc.getContext('2d'), im = x.createImageData(128, 128); for(let a = 0; a < 128; a++) for(let b = 0; b < 128; b++){ const u = Math.abs(a-63.5)/63.5, w = Math.abs(b-63.5)/63.5; im.data[(a*128+b)*4+3] = 215*(1 - smooth(.42, 1, u))*(1 - smooth(.55, 1, w)); } x.putImageData(im, 0, 0);
  const pg = new THREE.PlaneGeometry(1, 1); pg.rotateX(-Math.PI/2); const s = new THREE.InstancedMesh(pg, new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(sc), transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-3, polygonOffsetUnits:-3}), 200); s.frustumCulled = false; s.renderOrder = 2;
  return {m, l, s, n:0, f:0, k:0, begin(){ this.n = this.k = this.f = 0; }, end(){ m.count = this.n; l.count = this.f; l.instanceMatrix.needsUpdate = true; s.count = this.k; m.instanceMatrix.needsUpdate = s.instanceMatrix.needsUpdate = true; }}; })();

const h3 = (x, y, z) => { let n = Math.sin(x*12.9898 + y*78.233 + z*37.719)*43758.5453; return n - Math.floor(n); };
function n3(x, y, z){ const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), u = x-a, v = y-b, w = z-c; let r = 0; for(let i = 0; i < 8; i++){ const p = i&1, q = i>>1&1, s = i>>2&1; r += h3(a+p, b+q, c+s)*(p ? u : 1-u)*(q ? v : 1-v)*(s ? w : 1-w); } return r; }
class CarView {
  constructor(scene, type, color){ const b = this.b = bake(type), g = this.g = new THREE.Group(); this.color = color; this.mesh = {}; g.rotation.order = 'YXZ';
    for(const k of PARTS){ const m = new THREE.Mesh(b.geo[k], k === 'paint' ? paintOf(color) : k === 'glass' ? glassMat : k === 'trim' ? trimMat : k === 'rear' ? b.off : b[k]); m.castShadow = k === 'paint' || k === 'glass' || k === 'trim'; g.add(m); this.mesh[k] = m; } this.dmg = 0; this.bust = [0,0,0,0]; this.scene = scene; scene.add(g); }
  brake(on){ this.mesh.rear.material = on ? this.b.on : this.b.off; }
  reset(){ if(this.own){ for(const k of PARTS){ this.mesh[k].geometry.dispose(); this.mesh[k].geometry = this.b.geo[k]; } this.own = null; this.isFar = false; } this.dmg = 0; this.bust = [0,0,0,0]; }
  dispose(){ this.reset(); this.scene.remove(this.g); }
  /* (x,z) 닿은 자리, (dx,dz) 밀린 방향 (차 기준: x 왼쪽, z 앞), v 부딪힌 빠르기(m/s), thin 기둥처럼 가늘면 1 */
  dent(x, z, dx, dz, v, thin){
    this.far(false);
    if(!this.own){ this.own = {}; for(const k of PARTS){ const g = this.b.geo[k].clone(); this.mesh[k].geometry = g; this.own[k] = {g, o:this.b.geo[k].attributes.position.array}; } }
    const S = this.b.S, deep = clamp(.045 + v*.030, .05, .52)*(thin ? 1.15 : 1), R = (thin ? .42 : .72) + deep*(thin ? 1 : 1.7), yc = .62, seed = Math.random()*50; x = clamp(x, -1.02, 1.02);
    for(const k of PARTS){ const {g, o} = this.own[k], P = g.attributes.position, p = P.array, C = g.attributes.color, c = C.array; let hit = false;
      for(let i = 0; i < p.length; i += 3){ const ax = p[i]-x, ay = (p[i+1]-yc)*(thin ? .28 : .55), az = p[i+2]-z, d = Math.sqrt(ax*ax + ay*ay + az*az); if(d > R*1.5) continue; hit = true;
        const X = o[i], Y = o[i+1], Z = o[i+2], w = 1 - smooth(R*.12, R*1.5, d), big = n3(X*3.1 + seed, Y*3.1, Z*3.1), fine = n3(X*9 + seed, Y*9 + 5, Z*9), glass = k === 'glass' ? .45 : 1, f = deep*w*(.62 + .62*big)*glass, cr = deep*w*.34*glass;
        p[i] += dx*f + (fine-.5)*cr*(.5 + Math.abs(dz)); p[i+1] += (big-.38)*cr*1.1*(Y > .75 ? 1.5 : .5) - (Y > 1.15 ? f*.16 : 0); p[i+2] += dz*f + (n3(X*8, Y*8 + seed, Z*8) - .5)*cr*(.5 + Math.abs(dx));
        const ex = p[i]-X, ey = p[i+1]-Y, ez = p[i+2]-Z, L = Math.sqrt(ex*ex + ey*ey + ez*ez); if(L > .62){ const q = .62/L; p[i] = X + ex*q; p[i+1] = Y + ey*q; p[i+2] = Z + ez*q; } if(p[i+1] < .07 && Y > .07) p[i+1] = .07;
        /* 긁혀서 칠이 벗겨지고 때가 묻어요 */
        const sc = w*clamp(v/7, .15, 1)*smooth(.42, .62, n3(X*14 + 3, Y*30, Z*14 + seed)); const m = 1 - sc*.72; c[i] *= m; c[i+1] *= m; c[i+2] *= m; }
      if(hit){ P.needsUpdate = C.needsUpdate = true; g.computeVertexNormals(); } }
    this.dmg += v; if(v > 3){ if(z > 1.1) this.bust[x > 0 ? 0 : 1] = 1; if(z < -1.1) this.bust[x > 0 ? 2 : 3] = 1; }
  }
  /* 화면에 놓기. c: 위치를 가진 차 */
  far(on){ if(on === this.isFar || this.own) return; this.isFar = on; for(const k of PARTS) this.mesh[k].geometry = on ? this.b.lo[k] : this.b.geo[k]; }
  put(c, y, pitch, roll, ws){
    const g = this.g, S = this.b.S; g.position.set(c.x, y, c.z); g.rotation.set(pitch, c.yaw, roll);
    if(Wheels.n < 276 && Wheels.f < 276){ const sc = S.R/.342, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); for(let i = 0; i < 4; i++){ const z = i < 2 ? S.zF : S.zR, s = i % 2 ? -1 : 1, x = s*S.tr, wy = ws ? ws[i] : 0; WE.set(c.wspin ? c.wspin[i]*s : c.spin*s, 0, 0, 'YXZ'); WE.y = c.yaw + (i < 2 ? c.steer : 0) + (s > 0 ? 0 : Math.PI); WM.compose(WV.set(c.x + fx*z + fz*x, y + S.R + wy, c.z + fz*z - fx*x), WQ.setFromEuler(WE), WS.setScalar(sc)); this.isFar ? Wheels.l.setMatrixAt(Wheels.f++, WM) : Wheels.m.setMatrixAt(Wheels.n++, WM); } }
    shadowAt(c, S, y);
  }
}
const WE = new THREE.Euler(), WM = new THREE.Matrix4(), WV = new THREE.Vector3(), WQ = new THREE.Quaternion(), WS = new THREE.Vector3();
function shadowAt(c, S, y){ if(Wheels.k >= 200) return; const D = DIMS[c.type], m = D.mid; WM.compose(WV.set(c.x + Math.sin(c.yaw)*m, (y || 0) + .014, c.z + Math.cos(c.yaw)*m), WQ.setFromEuler(WE.set(0, c.yaw, 0)), WS.set(D.hw*2 + .75, 1, D.hl*2 + .75)); Wheels.s.setMatrixAt(Wheels.k++, WM); }

/* 세워둔 차: 같은 차끼리 한꺼번에 그리다가, 부딪히면 진짜 차로 바뀌어요 */
class Parked {
  constructor(scene, list, R){ this.scene = scene; this.items = []; const by = {}, ty = ['avante','tucson','casper','sonata','creta','grandeur'], cl = [4,4,5,5,9,9,10,11,0,1,8]; for(const p of list){ const type = pickOf(R, ty), r = new Rig(type); Object.assign(r, {x:p.x, z:p.z, yaw:p.yaw, color:pickOf(R, cl), parked:true, idx:0}); (by[type] = by[type] || []).push(r); this.items.push(r); const b = boxOf(r); Object.assign(b, {kind:'car', rig:r}); r.solid = Solid.add(b); }
    this.im = {}; for(const t in by){ const b = bake(t), L = by[t]; this.im[t] = PARTS.map(k => { const base = k === 'paint' ? weather(new THREE.MeshPhysicalMaterial({metalness:.35, roughness:.3, clearcoat:1, clearcoatRoughness:.03, envMapIntensity:1.15, vertexColors:true})) : k === 'glass' ? glassMat : k === 'trim' ? trimMat : k === 'rear' ? b.off : b[k]; const m = new THREE.InstancedMesh(b.lo[k], base, L.length); m.frustumCulled = false; m.castShadow = k === 'paint' || k === 'glass'; scene.add(m); return m; }); }
    this.by = by; this.live = []; this.last = null; const W = Wheels.l.geometry; this.wm = new THREE.InstancedMesh(W, Wheels.m.material, 320); this.wm.frustumCulled = false; this.wm.castShadow = true; scene.add(this.wm); this.near(0, 0, true); }
  /* 가까운 차만 그리기 */
  near(x, z, force){ if(!force && this.last && Math.hypot(this.last[0]-x, this.last[1]-z) < 12) return; this.last = [x, z]; let w = 0; const co = new THREE.Color();
    for(const t in this.by){ let n = 0; const S = SHAPES[t]; for(const r of this.by[t]){ if(r.awake || Math.hypot(r.x-x, r.z-z) > 115) continue; const m = mat4(r.x, 0, r.z, r.yaw); for(const q of this.im[t]) q.setMatrixAt(n, m); this.im[t][0].setColorAt(n, co.setHex(PAINTS_CITY[r.color])); n++;
        if(w < 316 && Math.hypot(r.x-x, r.z-z) < 85) for(let i = 0; i < 4; i++) this.wm.setMatrixAt(w++, m.clone().multiply(mat4((i%2 ? -1 : 1)*S.tr, S.R, i < 2 ? S.zF : S.zR, i%2 ? Math.PI : 0, S.R/.342))); }
      for(const q of this.im[t]){ q.count = n; q.instanceMatrix.needsUpdate = true; if(q.instanceColor) q.instanceColor.needsUpdate = true; } } this.wm.count = w; this.wm.instanceMatrix.needsUpdate = true; }
  wake(r){ if(r.awake) return r; r.awake = true; r.solid.off = true; r.view = new CarView(this.scene, r.type, r.color); r.free = true; this.live.push(r); this.near(r.x, r.z, true); return r; }
  reset(){ for(const r of this.live){ r.view.dispose(); r.awake = r.free = false; r.solid.off = false; const b = r.solid; r.x = b.x - b.fx*r.dim.mid; r.z = b.z - b.fz*r.dim.mid; r.yaw = Math.atan2(b.fx, b.fz); r.vx = r.vz = r.r = 0; } this.live = []; this.last = null; for(const r of this.items) if(r.awake){ r.awake = false; r.solid.off = false; } }
}

/* ---------- 보행자 ---------- */
class People {
  constructor(scene, signals, n){
    this.sig = signals; this.R = rng(99); this.list = []; const mk = (g, m, k) => { const q = new THREE.InstancedMesh(g, m, n*k); q.frustumCulled = false; q.castShadow = true; scene.add(q); return q; }, mt = o => weather(new THREE.MeshStandardMaterial(Object.assign({roughness:.85}, o)));
    const lathe = (pts, sx, sz) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 12); g.scale(sx, 1, sz); g.computeVertexNormals(); return g; };
    this.torso = mk(lathe([[0,.80],[.17,.82],[.185,.95],[.17,1.1],[.205,1.3],[.215,1.42],[.15,1.5],[.06,1.53],[0,1.53]], 1.05, .66), mt({}), 1); this.head = mk(new THREE.SphereGeometry(.112, 14, 10).scale(.9, 1.15, 1).translate(0, 1.66, .01), mt({roughness:.6}), 1); this.hair = mk(new THREE.SphereGeometry(.125, 14, 8, 0, 7, 0, 1.75).rotateX(-.35).translate(0, 1.685, -.012), mt({}), 1);
    this.leg = mk(lathe([[0,0],[.052,.01],[.05,.09],[.058,.38],[.072,.6],[.085,.84],[0,.86]].map(p => [p[0], p[1]-.84]), 1, 1.1), mt({}), 2); this.shoe = mk(new THREE.BoxGeometry(.095, .075, .25).translate(0, -.80, .045), mt({color:0x24262a}), 2); this.arm = mk(lathe([[0,0],[.034,.01],[.04,.12],[.045,.3],[.058,.55],[.03,.6],[0,.61]].map(p => [p[0], p[1]-.58]), 1, 1), mt({}), 2);
    this.umb = mk(new THREE.ConeGeometry(.62, .28, 10, 1, true).translate(0, 2.12, .1), mt({side:THREE.DoubleSide, roughness:.4}), 1);
    /* 횡단보도: 양 끝 자리와 어느 블록에 닿는지 */
    this.cross = []; for(const e of City.edges){ if(e.b.out.filter(Boolean).length < 3) continue; const f = s => City.at(e, e.s1 + 3.3, s*(e.half + 1.5)), A = f(1), B = f(-1); this.cross.push({n:e.b.id, A, B, ba:this.blockAt(A), bb:this.blockAt(B)}); }
    const C = new THREE.Color(), R = this.R; for(let i = 0; i < n; i++){ const kid = R() < .28, p = {i, h:kid ? .66 + R()*.12 : .93 + R()*.12, v:1.05 + R()*.5, ph:R()*7, road:false, st:'walk', x:0, z:0, yaw:0, jump:0}; this.list.push(p);
      this.torso.setColorAt(i, C.setHSL(R(), .25 + R()*.45, .18 + R()*.42)); const sk = C.clone().setHSL(.07, .45, .55 + R()*.15); this.head.setColorAt(i, sk); this.hair.setColorAt(i, C.setHSL(.06, .3, .03 + R()*.06)); const lg = new THREE.Color().setHSL(.6, .25, .06 + R()*.3), ar = new THREE.Color(); this.torso.getColorAt(i, ar); for(const s of [0,1]){ this.leg.setColorAt(i*2+s, lg); this.arm.setColorAt(i*2+s, ar); } this.umb.setColorAt(i, C.setHSL(R(), .7, .42)); }
  }
  blockAt([x, z]){ return City.blocks.find(b => x > b.x0-1 && x < b.x1+1 && z > b.z0-1 && z < b.z1+1); }
  /* 보도를 따라 도는 네모 길 */
  loop(b, d, u){ const x0 = b.x0+d, x1 = b.x1-d, z0 = b.z0+d, z1 = b.z1-d, w = x1-x0, h = z1-z0, L = 2*(w+h); u = ((u % L) + L) % L; if(u < w) return [x0+u, z0, 1, 0]; u -= w; if(u < h) return [x1, z0+u, 0, 1]; u -= h; if(u < w) return [x1-u, z1, -1, 0]; u -= w; return [x0, z1-u, 0, -1]; }
  place(p, px, pz, first){ for(let q = 0; q < 30; q++){ const b = City.blocks[Math.floor(this.R()*City.blocks.length)], u = this.R()*900, d = 1.9 + this.R()*1.1, [x, z] = this.loop(b, d, u), r = Math.hypot(x-px, z-pz); if(r > 120 || r < (first ? 4 : 60)) continue; Object.assign(p, {b, u, d, dir:this.R() < .5 ? 1 : -1, st:'walk', x, z, road:false, cool:this.R()*8}); return; } p.st = 'off'; }
  step(dt, px, pz, me){
    for(const p of this.list){ if(p.st === 'off' || Math.hypot(p.x-px, p.z-pz) > 135){ if(this.R() < .2) this.place(p, px, pz); if(p.st === 'off') continue; } let v = p.v; p.cool -= dt; p.jump = Math.max(0, p.jump - dt);
      if(p.st === 'walk'){ p.u += p.dir*v*dt; const [x, z, dx, dz] = this.loop(p.b, p.d, p.u); p.x = x; p.z = z; p.want = Math.atan2(dx*p.dir, dz*p.dir);
        if(p.cool < 0) for(const c of this.cross){ const s = c.ba === p.b && Math.hypot(c.A[0]-x, c.A[1]-z) < 1.5 ? 1 : c.bb === p.b && Math.hypot(c.B[0]-x, c.B[1]-z) < 1.5 ? -1 : 0; if(!s) continue; p.cool = 9; if(c.ba && c.bb && this.R() < .55){ p.st = 'wait'; p.c = c; p.from = s > 0 ? c.A : c.B; p.to = s > 0 ? c.B : c.A; p.nb = s > 0 ? c.bb : c.ba; p.off = (this.R()-.5)*2.4; } break; } }
      else if(p.st === 'wait'){ v = 0; const S = this.sig[p.c.n]; S.walkAsk = 1; p.want = Math.atan2(p.to[0]-p.from[0], p.to[1]-p.from[1]); if(S.st === 'w' && S.t > .5 && S.t < 2.4){ p.st = 'go'; p.t = 0; p.a = [p.x, p.z]; const l = Math.hypot(p.to[0]-p.from[0], p.to[1]-p.from[1]), nx = -(p.to[1]-p.from[1])/l, nz = (p.to[0]-p.from[0])/l; p.e = [p.to[0] + nx*p.off, p.to[1] + nz*p.off]; p.len = Math.hypot(p.e[0]-p.a[0], p.e[1]-p.a[1]); } }
      else if(p.st === 'go'){ v = p.fast || 1.75; const fwd = [(p.e[0]-p.a[0])/p.len, (p.e[1]-p.a[1])/p.len]; let ok = true; if(p.fast && p.t < p.len*.12){} else if(me && me.speed > .7){ const r = [me.x-p.x, me.z-p.z], d = r[0]*fwd[0] + r[1]*fwd[1], s = Math.abs(r[0]*fwd[1] - r[1]*fwd[0]); if(d > -1.4 && d < 3.6 && s < 3.6 + me.speed*.7 && !p.fast) ok = false; if(Math.hypot(...r) < 3.2){ p.t = Math.max(0, p.t - dt*4.5); p.jump = .5; } } if(ok) p.t += v*dt; else v = 0; const k = p.t/p.len; p.x = lerp(p.a[0], p.e[0], k); p.z = lerp(p.a[1], p.e[1], k); p.want = Math.atan2(...fwd); p.road = City.inside(p.x, p.z) < .1;
        if(k >= 1){ p.st = 'walk'; p.fast = 0; p.road = false; p.b = p.nb; let bu = 0, bd = 1e9; for(let u = 0; u < 900; u += 1){ const [x, z] = this.loop(p.b, p.d, u), d = Math.hypot(x-p.x, z-p.z); if(d < bd){ bd = d; bu = u; } } p.u = bu; p.cool = 12; } }
      let a = p.want - p.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); p.yaw += a*Math.min(1, dt*6); p.ph += v*dt*4.6/p.h; p.sw = v ? Math.min(.62, v*.38) : (p.sw || 0)*.8; }
  }
  draw(rain){ const T = this.T || (this.T = {a:new THREE.Matrix4(), b:new THREE.Matrix4(), c:new THREE.Matrix4()}), {a, b, c} = T, Z = this.zero || (this.zero = new THREE.Matrix4().makeScale(0,0,0)); 
    for(const p of this.list){ const i = p.i; if(p.st === 'off'){ for(const m of [this.torso, this.head, this.hair, this.umb]) m.setMatrixAt(i, Z); for(const m of [this.leg, this.shoe, this.arm]){ m.setMatrixAt(i*2, Z); m.setMatrixAt(i*2+1, Z); } continue; }
      const s = Math.sin(p.ph)*p.sw, y = (p.road ? .01 : CURB) + Math.abs(Math.cos(p.ph))*.025 + Math.sin(Math.min(1, p.jump*2)*Math.PI)*.12, h = p.h, wd = h < .8 ? h*1.14 : h; a.makeRotationY(p.yaw).scale(WS.set(wd, h, wd)).setPosition(p.x, y, p.z); for(const m of [this.torso, this.head, this.hair]) m.setMatrixAt(i, a); this.umb.setMatrixAt(i, rain ? a : Z);
      for(const q of [0,1]){ const k = q ? -1 : 1; b.makeRotationX(-s*k).setPosition(.09*k, .84, 0); c.multiplyMatrices(a, b); this.leg.setMatrixAt(i*2+q, c); this.shoe.setMatrixAt(i*2+q, c); b.makeRotationX(rain && q ? -2.2 : s*k*.8).setPosition(.235*k, 1.44, 0); c.multiplyMatrices(a, b); this.arm.setMatrixAt(i*2+q, c); } }
    for(const m of [this.torso, this.head, this.hair, this.leg, this.shoe, this.arm, this.umb]) m.instanceMatrix.needsUpdate = true; }
}
