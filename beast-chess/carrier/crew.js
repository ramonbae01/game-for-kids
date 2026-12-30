/* =========================================================
   🧑‍✈️ 갑판 요원: 진짜 몸 + 뼈대. 옷 색은 실제와 같은 맡은 일 (노랑=유도, 초록=캐터펄트·줄, 하양=안전·LSO, 갈색=기장, 파랑=고임목, 보라=연료, 빨강=소방·무장)
   손짓은 NATOPS 27장(갑판 신호)과 8장(발함 순서)
   ========================================================= */
const CLIP = {}, ROWS = 420, JER = {yellow:[1.45,1.02,.09], green:[.12,.55,.17], white:[1.45,1.45,1.40], brown:[.40,.21,.10], blue:[.10,.20,.95], purple:[.42,.13,.62], red:[1.05,.09,.07]};
const POSE = (() => {      // t:0~1 한 바퀴. 반환: 뼈 회전들 + 몸 높이. 팔 각도: [앞으로 든 각, 옆으로 벌린 각], 팔꿈치 접기
  const base = (o = {}) => { const q = [], b = o.b || 0, y = o.yaw || 0, l = o.lean || 0; q[0] = qe(l*.4, y, 0); q[1] = qe(l*.7 + b*.5, y, 0); q[2] = qe(l - b*.8, y, 0); q[3] = qe(l*.6 + (o.nod || 0)*.5, y + (o.look || 0)*.5, 0); q[4] = qe((o.nod || 0) + 2, y + (o.look || 0), 0); const st = o.st == null ? 8 : o.st; for(const [s, m] of [['L',1],['R',-1]]){ const kn = o.kn || 0, fw = (o.st2 || 0)*m; q[BN['thigh'+s]] = qe(-kn*.55 - fw, 0, m*st*.55); q[BN['shin'+s]] = qe(kn*.6 - fw + Math.abs(fw)*.3, 0, m*st*.55); q[BN['foot'+s]] = q[BN['toe'+s]] = qe(0, m*10, 0); arm(q, s, 4, 6, 12, 0); } return q; };
  /* 팔: f = 앞으로 드는 각(0=차렷, 90=앞, 180=위), o = 옆으로, e = 팔꿈치 굽힘(앞쪽으로), tw = 아래팔을 몸 안쪽으로 */
  const arm = (q, s, f, o, e, tw, fi) => { const m = s === 'L' ? 1 : -1, U_ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-f*D2, 0, m*o*D2, 'ZYX')), F = U_.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-e*D2, 0, -m*(tw || 0)*D2, 'ZXY'))); q[BN['uparm'+s]] = U_; q[BN['loarm'+s]] = F; q[BN['hand'+s]] = F.clone().multiply(qe(-(fi == null ? 6 : fi*.5), 0, 0)); q[BN['finger'+s]] = F.clone().multiply(qe(-(fi == null ? 22 : fi), 0, 0)); return q; };
  const S = Math.sin, T = 2*PI, tri = t => t < .5 ? t*2 : 2 - t*2, ez = t => t*t*(3-2*t);
  return {
    idle:[60, t => { const q = base({b:S(t*T*2), look:S(t*T)*16, lean:2, st2:2}); arm(q, 'L', 5, 7, 14); arm(q, 'R', 5, 7, 14); return q; }],
    fold:[40, t => { const q = base({b:S(t*T*2), look:S(t*T)*10, lean:2}); arm(q, 'L', 28, 6, 98, 62); arm(q, 'R', 24, 6, 104, 62); return q; }],
    /* 앞으로 와요: 두 팔을 들고 손을 뒤로 젓기 */
    come:[24, t => { const e = 40 + 78*ez(tri(t)), q = base({lean:3}); arm(q, 'L', 96, 24, e, 10); arm(q, 'R', 96, 24, e, 10); return q; }],
    /* 멈춰: 두 팔을 머리 위에서 엇갈리기 */
    stop:[12, t => { const q = base({b:S(t*T), lean:-2}); arm(q, 'L', 162, 6, 34, 46, 4); arm(q, 'R', 162, 6, 34, 46, 4); return q; }],
    /* 발사 막대 내려요: 오른 팔꿈치를 왼 손바닥에, 팔뚝을 세웠다가 눕히기 */
    lbar:[32, t => { const k = ez(sat(tri(t)*1.3)), q = base({lean:4}); arm(q, 'L', 34, 4, 62, 58, 4); arm(q, 'R', 30, 4, lerp(140, 62, k), 22, 6); return q; }],
    /* 팽팽하게(Take tension): 한 팔은 앞으로 쭉, 다른 팔은 위로 */
    tens:[24, t => { const q = base({lean:6, st2:12, kn:14, b:S(t*T)}); arm(q, 'L', 172, 10, 8 + 6*S(t*T), 0, 2); arm(q, 'R', 92, 22, 6, 0, 2); return q; }],
    /* 최대 출력: 두 손가락을 머리 위에서 빠르게 흔들기 */
    runup:[20, t => { const q = base({lean:2, st2:10, kn:8}); arm(q, 'R', 150 + 7*S(t*T*2), 20 + 12*Math.cos(t*T*2), 34 + 16*S(t*T*2), 12, 3); arm(q, 'L', 10, 12, 40, 20); return q; }],
    /* 애프터버너: 손바닥을 펴서 위아래로 밀기 */
    burner:[20, t => { const k = tri(t), q = base({lean:2, st2:10, kn:8}); arm(q, 'R', 104 + 20*k, 18, lerp(96, 28, k), 8, 0); arm(q, 'L', 10, 12, 40, 20); return q; }],
    salute:[24, t => { const q = base({b:S(t*T), lean:-1, st:3}); arm(q, 'R', 62, 44, 128, 34, 2); arm(q, 'L', 2, 5, 6); return q; }],
    /* 발사!: 몸을 낮춰 갑판을 짚고 함수를 가리키기 */
    launch:[40, t => { const k = ez(sat(t*2.6)), p = ez(sat(t*2.6 - 1.15)), q = base({lean:lerp(4, 34, k), kn:lerp(10, 118, k), st2:lerp(10, 26, k), nod:-18*k}); arm(q, 'L', lerp(30, lerp(34, 100, p), k), 26, lerp(30, 4, k), 0, 0); arm(q, 'R', 24, 14, 60, 30); return q; }],
    crouch:[32, t => { const q = base({lean:26, kn:112, st2:24, nod:-14, look:S(t*T)*8, b:S(t*T*2)}); arm(q, 'L', 58, 6, 40, 20); arm(q, 'R', 52, 8, 52, 30); return q; }],
    thumb:[28, t => { const q = base({lean:2, b:S(t*T)}); arm(q, 'R', 118 + 5*S(t*T*2), 16, 30, 4, 60); arm(q, 'L', 5, 8, 16); return q; }],
    /* LSO: 한 손에 송수화기, 한 손에 불빛 스위치(pickle)를 치켜들기 */
    lso:[36, t => { const q = base({lean:3, st2:8, kn:6, look:S(t*T)*3, b:S(t*T*2)}); arm(q, 'L', 40, 14, 138, 24, 60); arm(q, 'R', 138, 14, 40, 6, 60); return q; }],
    lsoB:[20, t => { const q = base({lean:8, st2:10, look:S(t*T)*6, b:S(t*T*2)}); arm(q, 'L', 24, 8, 60, 40); arm(q, 'R', 40, 12, 120, 20, 50); return q; }]
  }; })();
class Crew {
  constructor(ship, q){ this.ship = ship; this.P = PEOPLE.map(openPerson); this.kinds = this.P.slice(0, 3); this.list = []; let r = 0; if(!CLIP.idle){ for(const k in POSE){ CLIP[k] = [r, POSE[k][0]]; r += POSE[k][0]; } CLIP.walk = [r, 32]; r += 32; CLIP.run = [r, 24]; }
    const max = 30; for(const c of this.kinds){ const sheet = this.sheet(c); c.lod = [c.I0, c.I1].map((I, l) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(c.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(c.nor, 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(c.uv, 2, true)); g.setAttribute('aM', new THREE.BufferAttribute(c.msk, 1, true)); g.setAttribute('aJ', new THREE.BufferAttribute(c.ji, 3)); g.setAttribute('aW', new THREE.BufferAttribute(c.jw, 3, true)); g.setIndex(new THREE.BufferAttribute(I, 1)); for(const k of ['iRow', 'iTint']) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(max*3), 3)); const mk = () => new THREE.MeshStandardMaterial({map:c.map, roughness:.82, side:THREE.DoubleSide}); const mat = boned(mk(), sheet, true); wx(mat, {key:'crew'}); const m = new THREE.InstancedMesh(g, mat, max); m.count = 0; m.frustumCulled = false; m.castShadow = l === 1 || true; m.receiveShadow = true; m.customDepthMaterial = boned(new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking}), sheet, false); ship.g.add(m); return m; }); }
    this.R = rng(17); this.ready = Promise.all(this.P.map(c => c.ready)); }
  sheet(c){ const d = new Float32Array(NB*3*ROWS*4), S = c.sk, put = r => { for(let b = 0; b < NB; b++){ const e = S.M[b].elements, o = (r*NB*3 + b*3)*4; for(let k = 0; k < 3; k++){ d[o+k*4] = e[k]; d[o+k*4+1] = e[4+k]; d[o+k*4+2] = e[8+k]; d[o+k*4+3] = e[12+k]; } } };
    for(const k in POSE){ const [n, f] = POSE[k]; for(let i = 0; i < n; i++){ const q = f(i/(k === 'launch' ? n-1 : n)); S.solve(q); S.solve(q, V3(0, -S.low(), 0)); put(CLIP[k][0] + i); } } for(const k of ['walk', 'run']){ let zl = 0, zr = 0; for(let i = 0; i < CLIP[k][1]; i++){ S.gait(k, i/CLIP[k][1]); put(CLIP[k][0] + i); const z = S.P[BN.footL].z; zl = Math.max(zl, z); zr = Math.min(zr, z); } c[k === 'run' ? 'strideR' : 'stride'] = (zl - zr)*2*(k === 'run' ? 1.25 : 1/1.16); }
    const t = new THREE.DataTexture(d, NB*3, ROWS, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; }
  add(col, x, z, yaw, clip = 'idle', o = {}){ const p = Object.assign({c:this.kinds[this.list.length % 3], tint:JER[col].map(v => v*(.88 + this.R()*.2)), x, z, yaw, wy:yaw, clip, old:clip, w:0, t:this.R(), y:DK, sp:.85 + this.R()*.3, to:null, dur:{idle:9, fold:7, come:1.1, lbar:1.9, tens:2.4, runup:.85, burner:.9, launch:1.5, crouch:5, thumb:2.2, stop:2.4, salute:3, lso:5, lsoB:4, walk:1, run:1}}, o); this.list.push(p); return p; }
  play(p, clip, once){ if(p.clip === clip) return; p.old = p.clip; p.ot = p.t; p.w = 1; p.clip = clip; p.t = 0; p.once = once; }
  go(p, x, z, run, then){ p.to = [x, z]; p.rn = run; p.then = then; this.play(p, run ? 'run' : 'walk'); }
  step(dt){ for(const p of this.list){ p.w = Math.max(0, p.w - dt*3.6); if(p.to){ const dx = p.to[0] - p.x, dz = p.to[1] - p.z, l = Math.hypot(dx, dz), v = p.rn ? 3.6 : 1.45; p.wy = Math.atan2(dx, dz); if(l < v*dt + .05){ p.x = p.to[0]; p.z = p.to[1]; p.to = null; const f = p.then; p.then = null; if(p.clip === 'walk' || p.clip === 'run') this.play(p, 'idle'); if(f) f(p); } else { p.x += dx/l*v*dt; p.z += dz/l*v*dt; p.t += v*dt/(p.rn ? p.c.strideR : p.c.stride); } } else if(p.once) p.t = Math.min(.999, p.t + dt/p.dur[p.clip]); else p.t = (p.t + dt*p.sp/p.dur[p.clip]) % 1; p.yaw += wrap(p.wy - p.yaw)*Math.min(1, dt*7); } }
  draw(cam){ const M = this.dm || (this.dm = new THREE.Matrix4()), e = this.de || (this.de = V()); e.copy(cam).applyMatrix4(this.ship.im); for(const c of this.kinds) c.k0 = c.k1 = 0;
    for(const p of this.list){ if(p.hide) continue; const d = Math.hypot(p.x - e.x, p.z - e.z), c = p.c; if(d > 700) continue; const near = d < 22, m = c.lod[near ? 0 : 1]; if((near ? c.k0 : c.k1) >= 30) continue; const i = near ? c.k0++ : c.k1++, row = (k, t) => { const [a, n] = CLIP[k]; return a + Math.floor((t % 1)*n) % n; }; M.makeRotationY(p.yaw).setPosition(p.x, p.y, p.z); m.setMatrixAt(i, M); const A = m.geometry.attributes; A.iRow.setXYZ(i, row(p.clip, p.t), row(p.old, p.ot || 0), p.w*p.w*(3 - 2*p.w)); A.iTint.setXYZ(i, ...p.tint); }
    for(const c of this.kinds) c.lod.forEach((m, l) => { m.count = l ? c.k1 : c.k0; if(m.count){ m.instanceMatrix.needsUpdate = m.geometry.attributes.iRow.needsUpdate = m.geometry.attributes.iTint.needsUpdate = true; } }); }
}
