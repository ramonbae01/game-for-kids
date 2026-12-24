/* =========================================================
   🏙️ 도시 짓기: 보도·건물·가게·가로수·전봇대·신호등
   ========================================================= */
const CZ = {}, col3 = h => CZ[h] || (CZ[h] = (c => [c.r, c.g, c.b])(new THREE.Color(h)));
class Buf {
  constructor(){ this.m = {}; }
  b(k){ return this.m[k] || (this.m[k] = {p:[], n:[], u:[], c:[], i:[]}); }
  /* 밖에서 봤을 때 왼아래 → 오른아래 → 오른위 → 왼위 */
  quad(k, a, b, c, d, u0, v0, u1, v1, lo, hi){
    const B = this.b(k), o = B.p.length/3, ux = b[0]-a[0], uy = b[1]-a[1], uz = b[2]-a[2], vx = d[0]-a[0], vy = d[1]-a[1], vz = d[2]-a[2]; let nx = uy*vz-uz*vy, ny = uz*vx-ux*vz, nz = ux*vy-uy*vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; hi = hi || lo;
    B.p.push(...a, ...b, ...c, ...d); for(let q = 0; q < 4; q++) B.n.push(nx, ny, nz); B.u.push(u0, v0, u1, v0, u1, v1, u0, v1); B.c.push(...lo, ...lo, ...hi, ...hi); B.i.push(o, o+1, o+2, o, o+2, o+3);
  }
  /* 세로 벽: a → b (밖에서 볼 때 왼쪽 → 오른쪽) */
  wall(k, a, b, y0, y1, u0, v0, u1, v1, lo, hi){ this.quad(k, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], u0, v0, u1, v1, lo, hi); }
  /* 바닥에 놓인 네모 (위를 봐요) */
  flat(k, x0, z0, x1, z1, y, c, s){ s = s || 1; this.quad(k, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], x0/s, -z1/s, x1/s, -z0/s, c); }
  box(k, x0, y0, z0, x1, y1, z1, c, s, noTop){ s = s || 2; const W = [[x0,z1,x1,z1],[x1,z1,x1,z0],[x1,z0,x0,z0],[x0,z0,x0,z1]]; for(const [a, b, d, e] of W) this.wall(k, [a, b], [d, e], y0, y1, 0, y0/s, Math.hypot(d-a, e-b)/s, y1/s, c); if(!noTop) this.flat(k, x0, z0, x1, z1, y1, c, s); }
  geo(k, g, M, c){ const B = this.b(k), o = B.p.length/3, N = new THREE.Matrix3().getNormalMatrix(M), v = new THREE.Vector3(), P = g.attributes.position, Q = g.attributes.normal, U = g.attributes.uv; for(let i = 0; i < P.count; i++){ v.fromBufferAttribute(P, i).applyMatrix4(M); B.p.push(v.x, v.y, v.z); v.fromBufferAttribute(Q, i).applyMatrix3(N).normalize(); B.n.push(v.x, v.y, v.z); B.u.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); B.c.push(...c); } if(g.index) for(const q of g.index.array) B.i.push(o + q); else for(let i = 0; i < P.count; i++) B.i.push(o + i); }
  add(scene, M, opt){ const out = []; for(const k in this.m){ const B = this.m[k], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(B.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3)); g.setIndex(B.i); const m = new THREE.Mesh(g, M[k]); m.receiveShadow = true; m.castShadow = !(opt && opt.noCast) && !['mark','walk','grass','tact'].includes(k); if(k === 'mark') m.renderOrder = 1; m.matrixAutoUpdate = false; scene.add(m); out.push(m); } return out; }
}
const M4 = () => new THREE.Matrix4(), mat4 = (x, y, z, ry, sx, sy, sz) => M4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0), ry || 0), new THREE.Vector3(sx || 1, sy || sx || 1, sz || sx || 1));

/* 목적지: 이 길을 달리면 오른쪽에 있어요 */
const PLACES = [
  {name:'학교', icon:'🏫', b:[2,0], side:'z0', bg:'#1f6fb5', style:'tile', fl:4}, {name:'병원', icon:'🏥', b:[3,1], side:'x1', bg:'#0f8f6a', style:'office', fl:9}, {name:'큰 마트', icon:'🛒', b:[0,3], side:'z1', bg:'#e0301e', style:'tile', fl:4},
  {name:'도서관', icon:'📚', b:[4,3], side:'x0', bg:'#7a4a1e', style:'brick', fl:4}, {name:'소방서', icon:'🚒', b:[0,1], side:'x1', bg:'#c4161c', style:'brick', fl:3}, {name:'놀이공원', icon:'🎡', b:[3,2], side:'z1', bg:'#d6447a', park:1},
  {name:'우리 집', icon:'🏠', b:[1,1], side:'z0', bg:'#3d7a46', apt:1}, {name:'동물병원', icon:'🐶', b:[4,0], side:'z1', bg:'#f08a1c', style:'tile', fl:3}, {name:'기차역', icon:'🚉', b:[2,4], side:'z1', bg:'#1d3f8f', style:'office', fl:5}, {name:'수영장', icon:'🏊', b:[1,3], side:'x0', bg:'#1596c9', style:'tile', fl:3}];
const SIDEK = {z0:1, z1:3, x0:2, x1:0};
for(const p of PLACES){ const b = City.blocks.find(q => p.b[0] >= q.i && p.b[0] <= q.i2 && p.b[1] >= q.j && p.b[1] <= q.j2), [i, j] = p.b, k = SIDEK[p.side]; p.block = b;
  const nd = {z0:[i, j], z1:[i+1, b.j2+1], x0:[i, j+1], x1:[b.i2+1, j]}[p.side]; p.e = City.nodes[City.nid(...nd)].out[k]; p.s = p.e.len/2; p.o = p.e.lanes > 1 ? 5.2 : 4.3; [p.x, p.z] = City.at(p.e, p.s, p.o); }

function buildCity(scene, M, I){
  const R = rng(2024), W = {lamps:[], trees:[], park:[], anim:[]}, white = [1,1,1], AO = c => c.map(v => v*.55);
  const swA = 4.6, swS = 3.3, CR = 0x9b978e;
  const isDest = (x, z, r) => PLACES.some(p => Math.hypot(p.x-x, p.z-z) < r);

  /* ---------- 도로 바닥 ---------- */
  { const g = new THREE.PlaneGeometry(1400, 1400); g.rotateX(-Math.PI/2); g.translate(246, 0, 240); const uv = g.attributes.uv, p = g.attributes.position; for(let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i)/7, p.getZ(i)/7); const m = new THREE.Mesh(g, M.road); m.receiveShadow = true; scene.add(m); W.road = m; }

  /* ---------- 보도 (둥근 모퉁이) ---------- */
  const ringPts = (b, d) => { const r = Math.max(.3, RC - d), out = [], x0 = b.x0+d, x1 = b.x1-d, z0 = b.z0+d, z1 = b.z1-d; for(const [cx, cz, a] of [[x1-r, z1-r, 0],[x0+r, z1-r, 1],[x0+r, z0+r, 2],[x1-r, z0+r, 3]]) for(let q = 0; q <= 8; q++){ const t = (a + q/8)*Math.PI/2; out.push([cx + Math.cos(t)*r, cz + Math.sin(t)*r]); } return out; };
  const band = (B, k, b, d0, d1, y0, y1, c, s) => { const p = ringPts(b, d0), q = ringPts(b, d1); let u = 0; for(let i = 0; i < p.length; i++){ const j = (i+1) % p.length, l = Math.hypot(p[j][0]-p[i][0], p[j][1]-p[i][1]); if(l < .001) continue; B.quad(k, [p[j][0], y0, p[j][1]], [p[i][0], y0, p[i][1]], [q[i][0], y1, q[i][1]], [q[j][0], y1, q[j][1]], u/s, 0, (u+l)/s, Math.max(Math.hypot(d1-d0, y1-y0)/s, .05), c); u += l; } };
  const curb = (B, b) => { band(B, 'plain', b, 0, .02, -.02, CURB, col3(0xb9b6ad), 1); band(B, 'plain', b, .02, .28, CURB, CURB + .005, col3(0xc9c6bd), 1); };
  const top = (B, k, b, d, y, c, s) => { const p = ringPts(b, d), cx = (b.x0+b.x1)/2, cz = (b.z0+b.z1)/2, Q = B.b(k), o = Q.p.length/3; Q.p.push(cx, y, cz); Q.n.push(0,1,0); Q.u.push(cx/s, cz/s); Q.c.push(...c); for(const [x, z] of p){ Q.p.push(x, y, z); Q.n.push(0,1,0); Q.u.push(x/s, z/s); Q.c.push(...c); } for(let i = 0; i < p.length; i++) Q.i.push(o, o + 1 + (i+1) % p.length, o + 1 + i); };

  /* ---------- 건물 한 채 ----------
     f: 길에 닿는 면 {z0,z1,x0,x1}. 1층은 가게, 위층은 창문 */
  const CELL = {glass:[12, 3.7, 4], brick:[12.8, 3.2, 4], office:[14, 3.5, 4], tile:[13, 3.2, 4], apt:[14, 2.9, 4]};
  const TINT = {glass:[0xffffff,0xdfeaf0,0xcfe0dc,0xd9d6e6], brick:[0xffffff,0xe6cfc0,0xd8c0b4,0xb9a294], office:[0xffffff,0xe6ddcc,0xc9ccd0,0xd9c9b4], tile:[0xffffff,0xf0dcc8,0xd6dede,0xe9e2b8,0xd9b9a0], apt:[0xffffff,0xf6ecd8,0xe6ecf0]};
  function building(B, x0, z0, x1, z1, fl, style, f, o){
    o = o || {}; const [tw, fh] = CELL[style], g0 = o.ground ?? 4.1, h = g0 + fl*fh, tint = col3(o.tint ?? pickOf(R, TINT[style])), ru = Math.floor(R()*4)/4, rv = Math.floor(R()*4)/4, base = CURB;
    const sides = [['z1', [x0,z1], [x1,z1], [0,1]], ['x1', [x1,z1], [x1,z0], [1,0]], ['z0', [x1,z0], [x0,z0], [0,-1]], ['x0', [x0,z0], [x0,z1], [-1,0]]];
    for(const [s, a, b, n] of sides){ const L = Math.hypot(b[0]-a[0], b[1]-a[1]), nb = Math.max(1, Math.round(L/tw*4))/4, dx = (b[0]-a[0])/L, dz = (b[1]-a[1])/L, at = (t, out) => [a[0] + dx*t + n[0]*out, a[1] + dz*t + n[1]*out];
      if(o.blind && o.blind.includes(s)) B.wall('plain', a, b, base, h, 0, 0, L/3.2, h/3.2, tint.map(v => v*.8), tint);
      else { B.wall(style, a, b, g0, h, ru, rv, ru + nb, rv + fl/4, tint.map(v => v*(g0 < 1 ? .6 : .9)), tint);
        if(g0 > 1){ if(f[s] && !o.special){ const ns = Math.max(1, Math.round(L/5)), sw = L/ns; let pc = -1; for(let q = 0; q < ns; q++){ const k = Math.floor(R()*16), u = (k % 4)/4, v = 1 - ((k >> 2) + 1)/4; B.wall('shop', at(q*sw, 0), at((q+1)*sw, 0), base, 3.25, u + .002, v + .003, u + .248, v + .247, [.62,.62,.62], white); let c = Math.floor(R()*32); if(c === pc) c = (c+7) % 32; pc = c; const su = (c % 4)/4, sv = 1 - ((c >> 2) + 1)/8, w0 = q*sw + .16, w1 = (q+1)*sw - .16, y0 = 3.12, y1 = 4.12, d = style === 'office' ? .42 : .24;
              B.wall('sign', at(w0, d), at(w1, d), y0, y1, su + .002, sv + .003, su + .248, sv + .122, white); const dk = col3(0x3a3d40), e = (p, q2) => [p[0], q2, p[1]]; B.quad('flat', e(at(w0, d), y1), e(at(w1, d), y1), e(at(w1, 0), y1), e(at(w0, 0), y1), 0,0,1,1, dk); B.quad('flat', e(at(w0, 0), y0), e(at(w1, 0), y0), e(at(w1, d), y0), e(at(w0, d), y0), 0,0,1,1, dk); B.quad('flat', e(at(w0, 0), y0), e(at(w0, d), y0), e(at(w0, d), y1), e(at(w0, 0), y1), 0,0,1,1, dk); B.quad('flat', e(at(w1, d), y0), e(at(w1, 0), y0), e(at(w1, 0), y1), e(at(w1, d), y1), 0,0,1,1, dk);
              if(R() < .34 && style !== 'glass'){ const yy = g0 + 1 + Math.floor(R()*Math.min(2, fl-1))*fh, c2 = Math.floor(R()*32), a0 = at(q*sw + .1, .1), a1 = at(q*sw + .1, 1.35), uu = (c2 % 4)/4, vv = 1 - ((c2 >> 2) + 1)/8; for(const [p1, p2, t] of [[a0, a1, .12], [a1, a0, -.12]]){ const q1 = [p1[0] + dx*t, p1[1] + dz*t], q2 = [p2[0] + dx*t, p2[1] + dz*t]; const flip = t > 0; B.wall('sign', flip ? q2 : q2, flip ? q1 : q1, yy, yy + .42, uu + .002, vv + .003, uu + .248, vv + .122, white); } B.box('flat', Math.min(a0[0], a1[0]) - .1, yy - .05, Math.min(a0[1], a1[1]) - .1, Math.max(a0[0], a1[0]) + .1, yy + .47, Math.max(a0[1], a1[1]) + .1, col3(0x2c2f33)); }
              if(R() < .3){ const ac = col3(pickOf(R, [0xb8352a,0x2f6f4a,0xd9b13a,0x35507a])); B.quad('flat', e(at(w0, 1.15), 2.62), e(at(w1, 1.15), 2.62), e(at(w1, .02), 3.1), e(at(w0, .02), 3.1), 0,0,1,1, ac); B.quad('flat', e(at(w1, 1.15), 2.62), e(at(w0, 1.15), 2.62), e(at(w0, .02), 3.1), e(at(w1, .02), 3.1), 0,0,1,1, ac.map(v => v*.5)); } } B.wall('plain', a, b, 3.25, g0, 0, 0, L/3, .3, tint.map(v => v*.7)); }
          else B.wall('plain', a, b, base, g0, 0, 0, L/3.2, 1.25, tint.map(v => v*.5), tint.map(v => v*.85)); }
        /* 벽에서 튀어나온 기둥과 띠: 가까이서 봐도 입체로 보여요 */
        if(f[s] && style === 'office'){ const n2 = Math.round(nb*4); for(let q = 0; q <= n2; q++){ const t = clamp(q*L/n2, .28, L - .28), p = at(t - .28, 0), q2 = at(t + .28, .34); B.box('plain', Math.min(p[0],q2[0]), base, Math.min(p[1],q2[1]), Math.max(p[0],q2[0]), h, Math.max(p[1],q2[1]), tint, 3, true); } }
        if(f[s] && (style === 'tile' || style === 'brick')) for(let q = 0; q <= fl; q++){ const y = g0 + q*fh - .12, p = at(-.06, 0), q2 = at(L + .06, .2); B.box('plain', Math.min(p[0],q2[0]), y, Math.min(p[1],q2[1]), Math.max(p[0],q2[0]), y + .22, Math.max(p[1],q2[1]), tint.map(v => v*.95), 3); B.wall('flat', at(0, .02), at(L, .02), y - .5, y, 0,0,1,1, [0,0,0], [0,0,0]) ; }
        if(style === 'apt') for(let q = 1; q < Math.round(nb*4); q += 2){ const p = at(q*L/Math.round(nb*4) - .1, 0), q2 = at(q*L/Math.round(nb*4) + .1, .5); B.box('plain', Math.min(p[0],q2[0]), base, Math.min(p[1],q2[1]), Math.max(p[0],q2[0]), h, Math.max(p[1],q2[1]), tint, 3, true); }
      } }
    /* 옥상: 초록 방수 바닥, 난간벽, 물탱크, 실외기, 옥탑 */
    const gr = style === 'glass' || style === 'apt' ? 0x8f8d88 : pickOf(R, [0x4f8a5e, 0x4a7f58, 0x8d8a82]); B.flat('plain', x0, z0, x1, z1, h, col3(gr), 3); const pr = tint.map(v => v*.9), t = .28, ph = h + 1.05;
    B.box('plain', x0 - .1, h - .3, z0 - .1, x1 + .1, ph, z0 + t, pr, 3); B.box('plain', x0 - .1, h - .3, z1 - t, x1 + .1, ph, z1 + .1, pr, 3); B.box('plain', x0 - .1, h - .3, z0 + t, x0 + t, ph, z1 - t, pr, 3); B.box('plain', x1 - t, h - .3, z0 + t, x1 + .1, ph, z1 - t, pr, 3);
    const w = x1-x0, d = z1-z0; if(w > 9 && d > 9){ const a = x0 + 2 + R()*(w-8), b = z0 + 2 + R()*(d-8); B.box('plain', a, h, b, a + 4, h + 2.9, b + 3.6, tint.map(v => v*.92), 3); for(let q = 0; q < 3; q++){ const c = x0 + 1.5 + R()*(w-4), e = z0 + 1.5 + R()*(d-3); B.box('metal', c, h, e, c + 1.3, h + 1.2, e + .8, col3(0xc3c7c8)); } if(R() < .5) B.geo('flat', CYL, mat4(x0 + 3 + R()*(w-6), h + 1.6, z0 + 3 + R()*(d-6), 0, 1.3, 2.2, 1.3), col3(pickOf(R, [0xe0b23a, 0x3f79b5]))); }
    Solid.add({x:(x0+x1)/2, z:(z0+z1)/2, fx:0, fz:1, hl:d/2, hw:w/2, kind:'wall'}); return h;
  }
  const CYL = new THREE.CylinderGeometry(1, 1, 1, 10);
  const bigSign = (B, p, x, y, z, ry, w) => { const c = document.createElement('canvas'); c.width = 1024; c.height = 200; const g = c.getContext('2d'); g.fillStyle = p.bg; g.fillRect(0, 0, 1024, 200); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 8; g.strokeRect(12, 12, 1000, 176); g.fillStyle = '#fff'; g.font = `900 124px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`${p.icon} ${p.name}`, 512, 106, 940); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.BoxGeometry(w, w*.195, .3), [0,0,0,0,1,0].map(q => q ? new THREE.MeshStandardMaterial({map:t, emissiveMap:t, emissive:0xffffff, emissiveIntensity:.3, roughness:.5}) : new THREE.MeshStandardMaterial({color:0x33373b}))); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; scene.add(m); };
  const SR = {z0:Math.PI, z1:0, x0:-Math.PI/2, x1:Math.PI/2};

  /* ---------- 블록마다 채우기 ---------- */
  const mid = [246, 240];
  for(const b of City.blocks){
    const B = new Buf(), park = PLACES.some(p => p.park && p.block === b), apt = PLACES.some(p => p.apt && p.block === b); curb(B, b); top(B, 'walk', b, .28, CURB + .005, white, 1.6); band(B, 'tact', b, 1.35, 1.65, CURB + .012, CURB + .012, white, .3);
    const sw = {x0:XT[b.i] === 'A' ? swA : swS, x1:XT[b.i2+1] === 'A' ? swA : swS, z0:ZT[b.j] === 'A' ? swA : swS, z1:ZT[b.j2+1] === 'A' ? swA : swS}, x0 = b.x0 + sw.x0, x1 = b.x1 - sw.x1, z0 = b.z0 + sw.z0, z1 = b.z1 - sw.z1, cx = (x0+x1)/2, cz = (z0+z1)/2; b.in = {x0, x1, z0, z1};
    const signFor = (p, y, w, off) => { const u = (p.side[0] === 'z') ? p.x : p.z; const pos = {z0:[u, z0 - off], z1:[u, z1 + off], x0:[x0 - off, u], x1:[x1 + off, u]}[p.side]; bigSign(B, p, pos[0], y, pos[1], SR[p.side], w); };
    if(park){
      const g = {x0:x0, x1:x1, z0:z0, z1:z1}; top(B, 'grass', b, sw.z0 + .3, CURB + .02, white, 3); band(B, 'plain', b, 13, 15.4, CURB + .03, CURB + .03, col3(0xc9b690), 2);
      for(let i = 0; i < 70; i++){ const x = lerp(g.x0+2, g.x1-2, R()), z = lerp(g.z0+2, g.z1-2, R()), d = Math.min(x-b.x0, b.x1-x, z-b.z0, b.z1-z); if((d > 11.6 && d < 16.8) || Math.hypot(x-cx, z-cz) < 20) continue; W.trees.push([x, z, .9 + R()*.5]); }
      W.ferris = ferris(scene, cx, cz, M); Solid.add({x:cx, z:cz, fx:0, fz:1, hl:4, hw:9, kind:'wall'}); const p = PLACES.find(q => q.park); signFor(p, 5.6, 11, -.6); const P0 = {z1:[p.x, z1 - .6]}[p.side]; for(const s of [-5, 5]) B.box('flat', P0[0]+s-.25, 0, P0[1]-.25, P0[0]+s+.25, 6.6, P0[1]+.25, col3(0xe06a9a));
      for(let i = 0; i < 10; i++){ const x = lerp(b.x0+20, b.x1-20, i/9); for(const z of [b.z0 + 11.5, b.z1 - 11.5]) bench(B, x, z); }
    } else if(apt){
      top(B, 'grass', b, sw.z0 + .3, CURB + .02, white, 3); const n = 3; let num = 101; for(let i = 0; i < n; i++) for(let j = 0; j < 2; j++){ const w = 32, X = lerp(x0 + 22, x1 - 22, i/(n-1)) - w/2, Z = lerp(z0 + 20, z1 - 12, j) - 5.5, fl = 15 + Math.floor(R()*7), h = building(B, X, Z, X + w, Z + 11, fl, 'apt', {z0:1, z1:1}, {ground:.6, blind:['x0','x1'], tint:[0xffffff,0xf6ecd8,0xe9eef2][i]}); B.box('plain', X + 12, h, Z + 2, X + 20, h + 3.4, Z + 9, col3(0xe6ddca), 3); numSign(scene, `${num++}`, X - .06, h - 6, Z + 5.5, -Math.PI/2); numSign(scene, `${num-1}`, X + w + .06, h - 6, Z + 5.5, Math.PI/2); }
      B.flat('plain', x0 + 3, cz - 3.4, x1 - 3, cz + 3.4, CURB + .03, col3(0x7f7d79), 4); for(let i = 0; i < 46; i++){ const x = lerp(x0+2, x1-2, R()), z = pickOf(R, [z0 + 3 + R()*4, z1 - 3 - R()*1.5, cz - 7 - R()*4, cz + 7 + R()*4]); if(Math.abs(x - PLACES.find(q => q.apt).x) < 8 && z < z0 + 8) continue; W.trees.push([x, z, .7 + R()*.35]); }
      const p = PLACES.find(q => q.apt); signFor(p, 4.7, 9, -.4); for(const s of [-4.8, 4.8]){ B.box('plain', p.x+s-.5, 0, z0 - .1, p.x+s+.5, 5.8, z0 + .9, col3(0xcabf9f), 2); Solid.pole(p.x+s, z0 + .4, .6); }
    } else {
      B.flat('plain', x0, z0, x1, z1, CURB + .012, col3(0x9a9790), 4); const D = 15 + R()*3, H = (x, z, big) => { const d = Math.hypot(x-mid[0], z-mid[1]); return big ? 5 + Math.floor(R()*5 + clamp(1 - d/260, 0, 1)*9) : 2 + Math.floor(R()*3.4); };
      const line = (side, u0, u1) => { const pl = PLACES.filter(p => p.block === b && p.side === side), big = (side === 'x0' ? XT[b.i] : side === 'x1' ? XT[b.i2+1] : side === 'z0' ? ZT[b.j] : ZT[b.j2+1]) === 'A', cut = []; let u = u0;
        const one = (a, c, p) => { const v = side === 'z0' ? [a, z0, c, z0 + D] : side === 'z1' ? [a, z1 - D, c, z1] : side === 'x0' ? [x0, a, x0 + D, c] : [x1 - D, a, x1, c], f = {[side]:1}; if(side[0] === 'z'){ if(a - x0 < .5) f.x0 = 1; if(x1 - c < .5) f.x1 = 1; }
          if(p){ const h = building(B, ...v, p.fl, p.style, f, {special:1, ground:4.6, tint:0xffffff}); signFor(p, Math.min(4.6 + 2.2, h - 1.4), Math.min(12, c - a - 2), .32); entrance(B, p, side, x0, x1, z0, z1); }
          else { const st = big ? pickOf(R, ['glass','office','office','tile','glass']) : pickOf(R, ['brick','brick','tile','tile','office']); let fl = H((v[0]+v[2])/2, (v[1]+v[3])/2, big); if(st === 'glass') fl = Math.max(7, Math.round(fl*1.35)); building(B, ...v, fl, st, f); } };
        const fill = (a, c) => { const L = c - a; if(L < 7) return; const n = Math.max(1, Math.round(L/(big ? 21 : 15))), ws = [...Array(n)].map(() => .8 + R()*.4), S = ws.reduce((q, w) => q + w, 0); let q = a; for(const w of ws){ const e = q + w/S*L; one(q, e - (e < c - .1 ? .25 + R()*.6 : 0)); q = e; } };
        for(const p of pl){ const c = side[0] === 'z' ? p.x : p.z, hw = p.name === '학교' ? 19 : 12; fill(u, c - hw - .4); one(c - hw, c + hw, p); u = c + hw + .4; } fill(u, u1); };
      line('z0', x0, x1); line('z1', x0, x1); if(z1 - z0 - 2*D > 9){ line('x0', z0 + D + .6, z1 - D - .6); line('x1', z0 + D + .6, z1 - D - .6); }
      for(let i = 0; i < 5; i++){ const x = lerp(x0+D+3, x1-D-3, R()), z = lerp(z0+D+3, z1-D-3, R()); if(x1-x0 > 2*D+8 && z1-z0 > 2*D+8) W.trees.push([x, z, .8]); }
    }
    B.add(scene, M);
  }
  /* ---------- 도시 바깥쪽 보도와 건물 ---------- */
  { const {X0, X1, Z0, Z1} = City, E = 120, S = [[X0-E, Z0-E, X1+E, Z0, 'z1'], [X0-E, Z1, X1+E, Z1+E, 'z0'], [X0-E, Z0, X0, Z1, 'x1'], [X1, Z0, X1+E, Z1, 'x0']];
    for(const [a, c, d, e, f] of S){ const B = new Buf(); B.flat('walk', a, c, d, e, CURB + .005, white, 1.6); const q = {z1:[[X0,Z0],[X1,Z0]], z0:[[X1,Z1],[X0,Z1]], x1:[[X0,Z1],[X0,Z0]], x0:[[X1,Z0],[X1,Z1]]}[f]; B.wall('plain', q[0], q[1], -.02, CURB + .005, 0, 0, 400, .1, col3(0xb9b6ad)); const T = {z1:[X0, Z0-1.65, X1, Z0-1.35], z0:[X0, Z1+1.35, X1, Z1+1.65], x1:[X0-1.65, Z0-1.35, X0-1.35, Z1+1.35], x0:[X1+1.35, Z0-1.35, X1+1.65, Z1+1.35]}[f]; B.flat('tact', ...T, CURB + .012, white, .3); B.add(scene, M);
      const long = f[0] === 'z', u0 = long ? X0 - 40 : Z0 - 4, u1 = long ? X1 + 40 : Z1 + 4; let u = u0, C = new Buf(), n = 0; while(u < u1 - 8){ const w = Math.min(16 + R()*14, u1 - u), dp = 18, s = swA, v = f === 'z1' ? [u, Z0-s-dp, u+w, Z0-s] : f === 'z0' ? [u, Z1+s, u+w, Z1+s+dp] : f === 'x1' ? [X0-s-dp, u, X0-s, u+w] : [X1+s, u, X1+s+dp, u+w]; const st = pickOf(R, ['glass','office','tile','office','apt']); building(C, ...v, st === 'apt' ? 14 + Math.floor(R()*6) : 5 + Math.floor(R()*9), st, {[f]:1}, st === 'apt' ? {ground:4.1} : {}); u += w + .4; if(++n % 5 === 0){ C.add(scene, M); C = new Buf(); } } C.add(scene, M); }
    /* 멀리 보이는 도시와 산 */
    const F = new Buf(); for(let i = 0; i < 130; i++){ const a = R()*7, r = 430 + R()*190, x = mid[0] + Math.cos(a)*r, z = mid[1] + Math.sin(a)*r, w = 14 + R()*16, d = 14 + R()*16, st = pickOf(R, ['glass','office','apt','apt']), h = (st === 'apt' ? 48 : 30) + R()*50, [tw, fh] = CELL[st], c = col3(pickOf(R, TINT[st])); for(const [p, q] of [[[x,z+d],[x+w,z+d]],[[x+w,z+d],[x+w,z]],[[x+w,z],[x,z]],[[x,z],[x,z+d]]]) F.wall(st, p, q, 0, h, 0, 0, Math.round(w/tw*4)/4, Math.round(h/fh)/4, c); F.flat('plain', x, z, x+w, z+d, h, col3(0x8a8880), 4); }
    F.add(scene, M, {noCast:true});
    const mt = [], mi = [], mc = []; for(let i = 0; i <= 160; i++){ const a = i/160*Math.PI*2, h = 74 + 44*Math.sin(a*4+1) + 24*Math.sin(a*9+2) + 13*Math.sin(a*21) + 6*Math.sin(a*43); mt.push(mid[0]+Math.cos(a)*690, -5, mid[1]+Math.sin(a)*690, mid[0]+Math.cos(a)*760, Math.max(18, h), mid[1]+Math.sin(a)*760); mc.push(.16,.22,.17, .13,.19,.15); if(i < 160) mi.push(i*2, i*2+1, i*2+2, i*2+1, i*2+3, i*2+2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(mt, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(mc, 3)); g.setIndex(mi); g.computeVertexNormals(); scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({vertexColors:true, side:THREE.DoubleSide}))); }

  /* ---------- 차선·정지선·횡단보도 ---------- */
  const K = new Buf(), WHT = col3(0xe9e9e4), YEL = col3(0xe8b21c), Y = .008;
  const strip = (e, s0, s1, o0, o1, c) => { const p = City.at(e, s0, o0), q = City.at(e, s1, o1); K.flat('mark', Math.min(p[0],q[0]), Math.min(p[1],q[1]), Math.max(p[0],q[0]), Math.max(p[1],q[1]), Y, c); };
  const arrowS = t => { const s = new THREE.Shape(), P = (a) => a.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); if(t === 0) P([[-.09,0],[.09,0],[.09,2.6],[.34,2.6],[0,4],[-.34,2.6],[-.09,2.6]]); else P([[-.09,0],[.09,0],[.09,1.7],[.62,2.15],[.62,1.75],[1.25,2.45],[.62,3.15],[.62,2.75],[-.09,2.15]]); const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI/2); if(t === 1){ g.scale(-1, 1, 1); const ix = g.index.array; for(let i = 0; i < ix.length; i += 3){ const q = ix[i]; ix[i] = ix[i+1]; ix[i+1] = q; } g.computeVertexNormals(); } return g; }, AR = [arrowS(0), arrowS(1), null, arrowS(3)];
  const box3 = new THREE.BoxGeometry(1,1,1), sigAt = [];
  for(const e of City.edges){
    const n = City.nexts(e).length, sig = e.b.out.filter(Boolean).length > 2;
    if(e.id < e.rev.id){ if(e.lanes > 1){ strip(e, e.s0, e.s1, -.22, -.08, YEL); strip(e, e.s0, e.s1, .08, .22, YEL); } else strip(e, e.s0, e.s1, -.07, .07, YEL); }
    if(e.lanes > 1){ for(let s = e.s0; s < e.s1 - 22; s += 8) strip(e, s, s + 3, 3.42, 3.56, WHT); strip(e, e.s1 - 20, e.s1, 3.42, 3.56, WHT); strip(e, e.s0, e.s1, 6.72, 6.84, YEL); }
    else for(let s = e.s0 + 3; s < e.s1 - 5; s += 5.8){ strip(e, s, s + .1, 3.6, 5.95, WHT); strip(e, s, Math.min(s + 5.8, e.s1 - 3), 3.6, 3.7, WHT); }
    if(sig){ strip(e, e.s1, e.s1 + .45, .2, e.half - .25, WHT); for(let o = -e.half + .35; o < e.half - .5; o += .95) strip(e, e.s1 + 1.5, e.s1 + 5.2, o, o + .48, WHT); 
      for(let l = 0; l < e.lanes; l++) for(const s of [e.s1 - 9, e.s1 - 24]){ const T = [...new Set(City.allowed(e, l).map(f => City.turnOf(e, f)))]; for(const t of T){ const [x, z] = City.at(e, s, e.R.off[l]); K.geo('mark', AR[t], mat4(x, Y, z, Math.atan2(-e.dx, -e.dz)), WHT); } } }
  }
  /* 목적지 앞 하늘색 주차 자리 */
  for(const p of PLACES){ const a = p.o - 1.35, b = p.o + 1.35, c = col3(0x37b6ff); for(const [s0, s1, o0, o1] of [[-6,6,a,a+.16],[-6,6,b-.16,b],[-6,-5.8,a,b],[5.8,6,a,b]]) strip(p.e, p.s+s0, p.s+s1, o0, o1, c); }
  K.add(scene, M);

  /* ---------- 길가: 나무·가로등·전봇대·세워둔 차 ---------- */
  const S = new Buf(), pole = (x, z, h, r, c, k) => S.geo(k || 'metal', CYL, mat4(x, h/2, z, 0, r, h, r), col3(c)), wires = [];
  for(const e of City.edges){ const at = (s, o) => City.at(e, s, o); let q = 0;
    if(e.lanes > 1){ for(let s = e.s0 - 1; s < e.s1 + 2; s += 9, q++){ const [x, z] = at(s, e.half + .95); if(isDest(x, z, 9)) continue; if(q % 4 === 1){ pole(x, z, 8.6, .085, 0x55606a); const [a, b] = at(s, e.half - 1.4), L = 2.35, m = [(x+a)/2, (z+b)/2]; S.box('metal', Math.min(x,a)-.04, 8.5, Math.min(z,b)-.04, Math.max(x,a)+.04, 8.6, Math.max(z,b)+.04, col3(0x55606a)); S.box('flat', a-.3, 8.42, b-.3, a+.3, 8.52, b+.3, col3(0xf2f2ea)); W.lamps.push([a, 8.4, b]); Solid.pole(x, z, .14); } else { W.trees.push([x, z, 1 + R()*.22, 1]); Solid.pole(x, z, .2, 'tree'); } } 
      if(e.id % 7 === 3){ const s = e.s0 + 14; busStop(S, e, s); } }
    else { for(let s = e.s0 + 1; s < e.s1; s += 15, q++){ const [x, z] = at(s, e.half + .95); if(isDest(x, z, 9)) continue; if(e.id < e.rev.id){ if(q % 2 === 0){ pole(x, z, 9.4, .15, 0x8d8a84, 'plain'); Solid.pole(x, z, .18); const ax = e.rx*.9, az = e.rz*.9; S.box('metal', x-Math.abs(ax)-.05, 8.7, z-Math.abs(az)-.05, x+Math.abs(ax)+.05, 8.8, z+Math.abs(az)+.05, col3(0x4a4f54)); if(R() < .6) S.geo('metal', CYL, mat4(x + e.dx*.42, 7.2, z + e.dz*.42, 0, .26, .9, .26), col3(0x9aa0a2)); wires.push([e, x, z]); } } else if(q % 2){ W.trees.push([x, z, .82 + R()*.2, 1]); Solid.pole(x, z, .18, 'tree'); } }
      for(let s = e.s0 + 8; s < e.s1 - 8; s += 5.8) if(R() < .66 && Math.abs(s - (e.len/2)) > -1 && !PLACES.some(p => p.e === e && s > p.s - 22 && s < p.s + 25)){ const [x, z] = at(s, 4.72 + (R()-.5)*.16); W.park.push({x, z, yaw:Math.atan2(e.dx, e.dz) + (R()-.5)*.03}); } }
    /* 신호등: 교차로 건너편 오른쪽 기둥에서 팔이 뻗어 나와요 */
    if(e.b.out.filter(Boolean).length > 2){ const ch = e.k % 2 ? e.b.hx : e.b.hz, far = e.len + ch + 2.5, [x, z] = at(far, e.half + 2.3), o = e.lanes > 1 ? 3.3 : 1.7, [a, b] = at(far, o - .8); pole(x, z, 6.9, .12, 0x6a7076); Solid.pole(x, z, .16); S.box('metal', Math.min(x,a)-.06, 6.3, Math.min(z,b)-.06, Math.max(x,a)+.06, 6.44, Math.max(z,b)+.06, col3(0x6a7076)); const [cx, cz] = at(far - .1, o); S.box('flat', cx - (e.rx ? .95 : .14), 5.74, cz - (e.rz ? .95 : .14), cx + (e.rx ? .95 : .14), 6.28, cz + (e.rz ? .95 : .14), col3(0x17191b)); 
      sigAt.push({n:e.b.id, k:e.k, e, x:cx, z:cz, ped:0});
      /* 보행자 신호 */
      for(const s of [1, -1]){ const [px, pz] = at(e.s1 + 3.3, s*(e.half + 1.25)); pole(px, pz, 3, .055, 0x6a7076); Solid.pole(px, pz, .08); S.box('flat', px-.17, 2.35, pz-.17, px+.17, 3.05, pz+.17, col3(0x17191b)); sigAt.push({n:e.b.id, k:e.k, e, x:px - e.rx*s*.18, z:pz - e.rz*s*.18, ped:s}); } }
  }
  for(let i = 1; i < wires.length; i++){ const [e, x, z] = wires[i], [f, a, b] = wires[i-1]; if(e !== f) continue; for(const o of [-.8, 0, .8]) for(let q = 0; q < 5; q++){ const y = t => 8.85 - 1.0*(1 - (2*t-1)**2), t0 = q/5, t1 = (q+1)/5, p = t => [lerp(a, x, t) + e.rx*o, y(t), lerp(b, z, t) + e.rz*o], A = p(t0), C = p(t1), w = .018; S.quad('flat', [A[0], A[1]-w, A[2]], [C[0], C[1]-w, C[2]], [C[0], C[1]+w, C[2]], [A[0], A[1]+w, A[2]], 0,0,1,1, col3(0x111214)); S.quad('flat', [C[0], C[1]-w, C[2]], [A[0], A[1]-w, A[2]], [A[0], A[1]+w, A[2]], [C[0], C[1]+w, C[2]], 0,0,1,1, col3(0x111214)); } }
  S.add(scene, M);
  function bench(B, x, z){ B.box('flat', x-.9, .5, z-.22, x+.9, .56, z+.22, col3(0x8a5a32)); B.box('flat', x-.9, .75, z+.2, x+.9, 1.05, z+.25, col3(0x8a5a32)); for(const s of [-.7,.7]) B.box('metal', x+s-.04, .1, z-.2, x+s+.04, .5, z+.2, col3(0x4a4f54)); }
  function busStop(B, e, s){ const [x, z] = City.at(e, s, e.half + 2.6), L = 4.6, a = Math.abs(e.dx)*L/2 + Math.abs(e.rx)*.8, b = Math.abs(e.dz)*L/2 + Math.abs(e.rz)*.8; B.box('metal', x-a, 2.55, z-b, x+a, 2.68, z+b, col3(0x3b4650)); const [bx, bz] = City.at(e, s, e.half + 3.35), p = Math.abs(e.dx)*L/2 + .04, q = Math.abs(e.dz)*L/2 + .04; B.box('glass', bx-p, .4, bz-q, bx+p, 2.5, bz+q, col3(0xbfd4dc), 9); for(const t of [-L/2, L/2]) for(const o of [1.9, 3.3]){ const [c, d] = City.at(e, s+t, e.half + o); B.box('metal', c-.05, 0, d-.05, c+.05, 2.6, d+.05, col3(0x3b4650)); Solid.pole(c, d, .06); } const [c, d] = City.at(e, s, e.half + 2.9), u = Math.abs(e.dx)*1.5 + .2, v = Math.abs(e.dz)*1.5 + .2; B.box('flat', c-u, .48, d-v, c+u, .54, d+v, col3(0x8a5a32)); }
  function entrance(B, p, side, x0, x1, z0, z1){ const u = side[0] === 'z' ? p.x : p.z, d = 2.2, r = {z0:[u-3.4, z0-d, u+3.4, z0], z1:[u-3.4, z1, u+3.4, z1+d], x0:[x0-d, u-3.4, x0, u+3.4], x1:[x1, u-3.4, x1+d, u+3.4]}[side]; B.box('metal', r[0], 3.6, r[1], r[2], 3.85, r[3], col3(0xdfe3e4)); const n = {z0:[0,-1], z1:[0,1], x0:[-1,0], x1:[1,0]}[side], c = {z0:[u,z0], z1:[u,z1], x0:[x0,u], x1:[x1,u]}[side], t = [n[1], -n[0]]; for(const k of [1, 2]){ const o = (k-1.5)*3.1; const L = [c[0] + t[0]*(o-1.5) + n[0]*.04, c[1] + t[1]*(o-1.5) + n[1]*.04], Q = [c[0] + t[0]*(o+1.5) + n[0]*.04, c[1] + t[1]*(o+1.5) + n[1]*.04]; B.wall('glass', L, Q, CURB, 3.4, 0, .27, .25, .49, white); } }

  /* ---------- 신호등 불 (한꺼번에 그려요) ---------- */
  { const veh = sigAt.filter(s => !s.ped), ped = sigAt.filter(s => s.ped), disc = new THREE.CircleGeometry(.165, 20), sh = new THREE.Shape(); [[-.14,0],[.0,.13],[.0,.045],[.14,.045],[.14,-.045],[0,-.045],[0,-.13]].forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y)); const ag = new THREE.ShapeGeometry(sh), mk = (g, n) => { const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({toneMapped:false}), n); m.frustumCulled = false; scene.add(m); return m; };
    const D = mk(disc, veh.length*3), A = mk(ag, veh.length), Q = mk(new THREE.PlaneGeometry(.22, .24), ped.length*2), OFF = {r:0x2a0806, y:0x2a1e04, g:0x06240f}, ON = {r:0xff2a18, y:0xffc21a, g:0x1cff7a}, c = new THREE.Color(); W.glow = [];
    veh.forEach((s, i) => { const ry = Math.atan2(-s.e.dx, -s.e.dz), px = o => [s.x + s.e.rx*o - s.e.dx*.05, s.z + s.e.rz*o - s.e.dz*.05]; s.i = i; s.lp = []; [-.69, -.23, .69].forEach((o, q) => { const [x, z] = px(o); D.setMatrixAt(i*3+q, mat4(x - s.e.dx*.02, 6.01, z - s.e.dz*.02, ry)); s.lp.push([x - s.e.dx*.1, 6.01, z - s.e.dz*.1]); }); const [x, z] = px(.23); A.setMatrixAt(i, mat4(x - s.e.dx*.02, 6.01, z - s.e.dz*.02, ry)); });
    ped.forEach((s, i) => { const ry = Math.atan2(-s.e.rx*s.ped, -s.e.rz*s.ped); s.i = i; Q.setMatrixAt(i*2, mat4(s.x, 2.87, s.z, ry)); Q.setMatrixAt(i*2+1, mat4(s.x, 2.54, s.z, ry)); });
    W.setSignals = sig => { W.glow.length = 0; const nw = Math.floor(performance.now()/350) % 2; for(const s of veh){ const l = sig[s.n].look(s.k); ['r','y','g'].forEach((q, j) => D.setColorAt(s.i*3+j, c.setHex(l === q ? ON[q] : OFF[q]))); A.setColorAt(s.i, c.setHex(l === 'g' ? ON.g : OFF.g)); const p = s.lp['ryg'.indexOf(l)]; W.glow.push([...p, ON[l]]); }
      for(const s of ped){ const w = sig[s.n].walk; Q.setColorAt(s.i*2, c.setHex(w ? OFF.r : ON.r)); Q.setColorAt(s.i*2+1, c.setHex(w === 1 || (w && nw) ? ON.g : OFF.g)); } for(const m of [D, A, Q]) m.instanceColor.needsUpdate = true; };
  }
  plantTrees(scene, W.trees, R); return W;
}
function numSign(scene, t, x, y, z, ry){ const c = document.createElement('canvas'); c.width = 256; c.height = 160; const g = c.getContext('2d'); g.fillStyle = '#3f5f86'; g.font = '900 130px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 128, 84); const T = new THREE.CanvasTexture(c); T.encoding = THREE.sRGBEncoding; const m = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 4), new THREE.MeshStandardMaterial({map:T, transparent:true, roughness:.9, polygonOffset:true, polygonOffsetFactor:-2})); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); }

/* 관람차 */
function ferris(scene, x, z, M){
  const g = new THREE.Group(), w = new THREE.Group(), st = weather(new THREE.MeshStandardMaterial({color:0xf1f3f5, roughness:.4, metalness:.5})), rd = 13; g.position.set(x, 0, z); w.position.y = 16; g.add(w);
  for(const s of [-1.1, 1.1]){ const t = new THREE.Mesh(new THREE.TorusGeometry(rd, .16, 8, 48), st); t.position.z = s; w.add(t); for(let i = 0; i < 12; i++){ const b = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, rd*2, 6), st); b.position.z = s; b.rotation.z = i*Math.PI/12; w.add(b); } for(const q of [-1, 1]){ const l = new THREE.Mesh(new THREE.CylinderGeometry(.22, .32, 17.6, 8), st); l.position.set(q*3.7, 8, s*1.7); l.rotation.z = q*.45; g.add(l); } }
  const cabs = []; for(let i = 0; i < 12; i++){ const c = new THREE.Group(), m = weather(new THREE.MeshStandardMaterial({color:[0xe23b3b,0xf0a51c,0x2f8ad8,0x37a95a,0x9a4fd0,0xf06aa0][i%6], roughness:.35})); const b = new THREE.Mesh(new THREE.CylinderGeometry(.95, .8, 1.0, 12), m), r = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 6, 0, 7, 0, 1.4), m), v = new THREE.Mesh(new THREE.CylinderGeometry(.85, .9, .9, 12), new THREE.MeshStandardMaterial({color:0x1a262e, roughness:.08, metalness:.6})); b.position.y = -1.7; v.position.y = -.8; r.position.y = -.5; c.add(b, v, r); c.userData.a = i*Math.PI/6; w.add(c); cabs.push(c); }
  g.traverse(o => { if(o.isMesh) o.castShadow = true; }); scene.add(g); return {w, cabs, rd, step(t){ w.rotation.z = t; for(const c of cabs){ c.position.set(Math.cos(c.userData.a)*rd, Math.sin(c.userData.a)*rd, 0); c.rotation.z = -t; } }};
}
/* 나무: 진짜 줄기 + 잎 뭉치 카드 여러 장 (둥근 잎 모양의 빛) */
function plantTrees(scene, list, R){
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); for(let i = 0; i < 430; i++){ const a = R()*7, q = Math.sqrt(R())*112, x = 128 + Math.cos(a)*q, y = 128 + Math.sin(a)*q, l = 24 + i/430*14 + R()*14; g.fillStyle = `hsl(${74 + R()*24},${32 + R()*18}%,${l}%)`; g.save(); g.translate(x, y); g.rotate(R()*7); g.beginPath(); g.ellipse(0, 0, 8 + R()*4, 4 + R()*2.2, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1; g.stroke(); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
  const p = [], n = [], u = [], ix = [], cl = [], v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(); for(let i = 0; i < 58; i++){ const a = i*2.39996, y = 1 - 2*(i + .5)/58, rr = Math.sqrt(1-y*y), k = .55 + R()*.5, cx = Math.cos(a)*rr*k*1.45, cy = 4.5 + y*k*1.55, cz = Math.sin(a)*rr*k*1.45, s = .62 + R()*.35, o = p.length/3; q.setFromEuler(e.set(R()*7, R()*7, R()*7)); for(const [ax, ay] of [[-1,-1],[1,-1],[1,1],[-1,1]]){ v.set(ax*s, ay*s, 0).applyQuaternion(q); p.push(cx + v.x, cy + v.y, cz + v.z); u.push((ax+1)/2, (ay+1)/2); const N = new THREE.Vector3(cx + v.x*.7, (cy - 4.3 + v.y*.7), cz + v.z*.7).normalize(); n.push(N.x, N.y*.8 + .25, N.z); const sh = clamp(.78 + (cy - 4.5)*.20 + k*.12, .55, 1.12); cl.push(sh, sh, sh); } ix.push(o, o+1, o+2, o, o+2, o+3); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); G.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); G.setIndex(ix);
  const lm = new THREE.MeshStandardMaterial({map:t, alphaTest:.45, side:THREE.DoubleSide, roughness:.85, vertexColors:true, envMapIntensity:1.1, color:0xc2c8b4}); lm.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);'); }; weather(lm, 'leaf'); lm.customProgramCacheKey = () => 'wxleaf';
  const B = new Buf(), seg = (x0, y0, z0, x1, y1, z1, r0, r1) => { const d = new THREE.Vector3(x1-x0, y1-y0, z1-z0), L = d.length(), cy = new THREE.CylinderGeometry(r1, r0, L, 7, 1, true); B.geo('t', cy, M4().compose(new THREE.Vector3((x0+x1)/2, (y0+y1)/2, (z0+z1)/2), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), d.normalize()), new THREE.Vector3(1,1,1)), [1,1,1]); };
  seg(0, 0, 0, .05, 2.7, 0, .15, .10); for(let i = 0; i < 6; i++){ const a = i*1.05; seg(.05, 2.4 + i*.12, 0, Math.cos(a)*.95, 4 + (i%3)*.4, Math.sin(a)*.95, .06, .025); } const tm = weather(new THREE.MeshStandardMaterial({color:0x5a4a3c, roughness:.95, vertexColors:true})), tr = B.add(new THREE.Group(), {t:tm})[0].geometry;
  /* 구역마다 나눠서, 안 보이는 곳은 그리지 않아요 */
  const cells = {}; for(const a of list){ const k = Math.floor(a[0]/170) + ',' + Math.floor(a[1]/170); (cells[k] = cells[k] || []).push(a); }
  for(const k in cells){ const L = cells[k], a = new THREE.InstancedMesh(tr, tm, L.length), b = new THREE.InstancedMesh(G, lm, L.length), co = new THREE.Color(); let cx = 0, cz = 0; for(const q of L){ cx += q[0]/L.length; cz += q[1]/L.length; } L.forEach(([x, z, s], i) => { const m = mat4(x, CURB, z, R()*7, s*(.95 + R()*.15), s*(.95 + R()*.25), s*(.95 + R()*.15)); a.setMatrixAt(i, m); b.setMatrixAt(i, m); b.setColorAt(i, co.setHSL(.17 + R()*.09, .30, .74 + R()*.2)); });
    for(const m of [a, b]){ m.geometry = m.geometry.clone(); m.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, 4, cz), 130); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); } }
}
