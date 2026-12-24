/* =========================================================
   🗺️ 도시 지도: 길·차선·신호등·길 찾기 (화면과 분리되어 있어서 따로 시험할 수 있어요)
   방향 0:+z 1:+x 2:-z 3:-x · 왼쪽으로 돌면 +1, 오른쪽으로 돌면 -1 · 우측통행
   ========================================================= */
const DIR = [[0,1],[1,0],[0,-1],[-1,0]], RC = 5.5, CURB = .13;            // RC: 모퉁이 둥근 반지름, CURB: 보도 턱 높이
const XL = [0,100,188,292,386,492], XT = 'AssAsA', ZL = [0,92,196,288,378,480], ZT = 'AsAssA', NX = XL.length, NZ = ZL.length;
const ROAD = {A:{half:7.1, lanes:2, off:[1.75,5.2]}, s:{half:6.0, lanes:1, off:[1.85]}};       // A 큰길(왕복 4차선), s 작은 길(주차 칸 있음)
function rng(a){ return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const City = (() => {
  const nid = (i, j) => i*NZ + j, nodes = [], edges = [], GONE = new Set([nid(2,1) + '-' + nid(2,2), nid(3,3) + '-' + nid(4,3)]);   // 없앤 길: 큰 단지와 공원이 돼요
  for(let i = 0; i < NX; i++) for(let j = 0; j < NZ; j++) nodes.push({id:nid(i,j), i, j, x:XL[i], z:ZL[j], hx:ROAD[XT[i]].half, hz:ROAD[ZT[j]].half, out:[null,null,null,null], inn:[null,null,null,null]});
  const has = (a, b) => !GONE.has(Math.min(a,b) + '-' + Math.max(a,b));
  for(const n of nodes) for(let k = 0; k < 4; k++){
    const i = n.i + DIR[k][0], j = n.j + DIR[k][1]; if(i < 0 || j < 0 || i >= NX || j >= NZ || !has(n.id, nid(i,j))) continue;
    const m = nodes[nid(i,j)], R = ROAD[k % 2 ? ZT[n.j] : XT[n.i]], [dx, dz] = DIR[k], cr = q => k % 2 ? q.hx : q.hz, L = Math.hypot(m.x-n.x, m.z-n.z);
    const e = {id:edges.length, a:n, b:m, k, dx, dz, rx:-dz, rz:dx, len:L, R, half:R.half, lanes:R.lanes, s0:cr(n) + 9.7, s1:L - cr(m) - 9.7, box:L - cr(m)}; edges.push(e); n.out[k] = e; m.inn[k] = e;   // inn[k]: k 방향으로 달려서 들어오는 길
  }
  for(const e of edges) e.rev = e.b.out[(e.k+2)%4];
  const at = (e, s, o) => [e.a.x + e.dx*s + e.rx*o, e.a.z + e.dz*s + e.rz*o];
  const turnOf = (e, f) => (f.k - e.k + 4) % 4;                               // 0 직진, 1 왼쪽, 3 오른쪽
  const nexts = e => [0,1,3].map(t => e.b.out[(e.k+t)%4]).filter(Boolean);
  /* 이 차선에서 갈 수 있는 길: 왼쪽 차선은 직진·좌회전, 오른쪽 차선은 직진·우회전 */
  function allowed(e, lane){
    const all = nexts(e), ok = all.filter(f => { const t = turnOf(e, f); return t === 0 || (t === 1 && lane === 0) || (t === 3 && lane === e.lanes-1); });
    return ok.length ? ok : all;
  }
  const laneFor = (e, f) => { const t = f ? turnOf(e, f) : 3; return t === 1 ? 0 : t === 3 ? e.lanes - 1 : e.lanes - 1; };

  /* 교차로 안에서 도는 길 (직선 → 둥근 호 → 직선) */
  const cc = {};
  function connector(e, l, f, m){
    const key = `${e.id},${l},${f.id},${m}`; if(cc[key]) return cc[key];
    const p = at(e, e.s1, e.R.off[l]), q = at(f, f.s0, f.R.off[m]), t = turnOf(e, f), pts = [p];
    if(t === 0) pts.push(q);
    else { const sg = t === 1 ? 1 : -1, dp = Math.abs((q[0]-p[0])*e.dx + (q[1]-p[1])*e.dz), dq = Math.abs((q[0]-p[0])*f.dx + (q[1]-p[1])*f.dz);
      const r = t === 3 ? RC + Math.min(e.half - e.R.off[l], f.half - f.R.off[m]) : Math.min(dp, dq, 14) - 1.5, a = [p[0] + e.dx*(dp-r), p[1] + e.dz*(dp-r)], c = [a[0] - e.rx*sg*r, a[1] - e.rz*sg*r];
      for(let i = 0; i <= 12; i++){ const g = i/12*Math.PI/2; pts.push([c[0] + e.rx*sg*r*Math.cos(g) + e.dx*r*Math.sin(g), c[1] + e.rz*sg*r*Math.cos(g) + e.dz*r*Math.sin(g)]); }
      pts.push(q); }
    return cc[key] = polyline(pts);
  }
  function polyline(pts){ const P = [pts[0]]; for(const p of pts) if(Math.hypot(p[0]-P[P.length-1][0], p[1]-P[P.length-1][1]) > .05) P.push(p); const s = [0]; for(let i = 1; i < P.length; i++) s.push(s[i-1] + Math.hypot(P[i][0]-P[i-1][0], P[i][1]-P[i-1][1])); return {p:P, s, len:s[s.length-1]}; }
  function along(P, d){ let i = 1; const n = P.p.length - 1; while(i < n && P.s[i] < d) i++; const a = P.p[i-1], b = P.p[i], t = (d - P.s[i-1]) / (P.s[i] - P.s[i-1]); return [a[0] + (b[0]-a[0])*t, a[1] + (b[1]-a[1])*t, b[0]-a[0], b[1]-a[1]]; }

  /* 블록(보도로 둘러싸인 섬) */
  const blocks = [], cell = [...Array(NX-1)].map(() => Array(NZ-1).fill(null));
  for(let i = 0; i < NX-1; i++) for(let j = 0; j < NZ-1; j++){ if(cell[i][j]) continue; let i2 = i, j2 = j;
    if(i + 1 < NX-1 && !has(nid(i+1,j), nid(i+1,j+1))) i2++; else if(j + 1 < NZ-1 && !has(nid(i,j+1), nid(i+1,j+1))) j2++;
    const b = {id:blocks.length, x0:XL[i] + ROAD[XT[i]].half, x1:XL[i2+1] - ROAD[XT[i2+1]].half, z0:ZL[j] + ROAD[ZT[j]].half, z1:ZL[j2+1] - ROAD[ZT[j2+1]].half, i, j, i2, j2}; blocks.push(b);
    for(let a = i; a <= i2; a++) for(let c = j; c <= j2; c++) cell[a][c] = b; }
  const X0 = -ROAD.A.half, X1 = XL[NX-1] + ROAD.A.half, Z0 = -ROAD.A.half, Z1 = ZL[NZ-1] + ROAD.A.half;
  /* 보도 안쪽으로 얼마나 들어왔는지 (음수면 도로) */
  function inside(x, z){
    if(x < X0 || x > X1 || z < Z0 || z > Z1) return Math.max(X0 - x, x - X1, Z0 - z, z - Z1);
    let i = 0, j = 0; while(i < NX-2 && x > XL[i+1]) i++; while(j < NZ-2 && z > ZL[j+1]) j++;
    const b = cell[i][j], hx = (b.x1-b.x0)/2 - RC, hz = (b.z1-b.z0)/2 - RC, qx = Math.abs(x - (b.x0+b.x1)/2) - hx, qz = Math.abs(z - (b.z0+b.z1)/2) - hz;
    return RC - (qx > 0 && qz > 0 ? Math.hypot(qx, qz) : Math.max(qx, qz));
  }
  const heightAt = (x, z) => CURB * smooth(0, .22, inside(x, z));
  const R0 = {i:0, ds:0, d:0};
  const Ground = {city:{surf:(x, z) => inside(x, z) > .1 ? 1 : 0}, step:1, h:[0], bank:[0], tx:[0], tz:[1], at:() => 0, project(x, z){ R0.ds = x; R0.d = z; return R0; }, heightAt:(i, x, z) => heightAt(x, z)};

  /* 지금 있는 길 찾기: 위치와 방향이 맞는 길 */
  function locate(x, z, yaw){
    let best = null, bs = 1e9; const fx = Math.sin(yaw), fz = Math.cos(yaw);
    for(const e of edges){ const px = x - e.a.x, pz = z - e.a.z, s = px*e.dx + pz*e.dz, o = px*e.rx + pz*e.rz; if(s < -2 || s > e.len + 2 || Math.abs(o) > e.half + 1) continue;
      const q = Math.abs(o - e.half/2) + (1 - (fx*e.dx + fz*e.dz))*20; if(q < bs){ bs = q; best = {e, s, o, wrong:o < -.4}; } }
    return best;
  }
  /* 가장 짧은 길 (유턴은 하지 않아요). 신호를 기다리는 시간만큼 교차로마다 조금 더해요 */
  function route(from, to){
    if(from === to) return [from]; const D = new Map([[from, 0]]), prev = new Map(), open = [from];
    while(open.length){ let bi = 0; for(let i = 1; i < open.length; i++) if(D.get(open[i]) < D.get(open[bi])) bi = i; const e = open.splice(bi, 1)[0]; if(e === to) break;
      for(const f of nexts(e)){ const d = D.get(e) + f.len + (turnOf(e, f) ? 25 : 10); if(d < (D.get(f) ?? 1e9)){ if(!D.has(f)) open.push(f); D.set(f, d); prev.set(f, e); } } }
    if(!prev.has(to)) return null; const r = [to]; while(r[0] !== from) r.unshift(prev.get(r[0])); return r;
  }
  return {nodes, edges, blocks, at, turnOf, nexts, allowed, laneFor, connector, polyline, along, inside, heightAt, Ground, locate, route, X0, X1, Z0, Z1, nid};
})();

/* ---------- 신호등 ----------
   한 방향씩 돌아가며 '직진+좌회전' 동시 신호 → 마주 오는 차와 부딪힐 일이 없어요. 기다리는 차가 있는 쪽을 먼저 켜주는 똑똑한 신호예요. */
class Signal {
  constructor(n, seed){ this.n = n; this.app = [0,1,2,3].filter(k => n.inn[k]); this.on = this.app.length > 2; this.cur = seed % this.app.length; this.st = 'g'; this.t = 0; this.walkAsk = 0; this.since = 0; this.dem = [0,0,0,0]; this.age = [0,0,0,0]; }
  /* 방향 k로 들어오는 차가 보는 불: g y r */
  look(k){ return !this.on ? 'g' : this.st === 'w' || this.st === 'a' ? 'r' : this.app[this.cur] === k ? this.st : 'r'; }
  get walk(){ return this.st === 'w' && this.t < 7.5 ? 1 : this.st === 'w' ? .5 : 0; }
  step(dt){
    if(!this.on) return false; this.t += dt; this.since += dt; const k = this.app[this.cur], others = this.app.some(q => q !== k && this.dem[q]) || this.walkAsk; for(const q of this.app) this.age[q] = this.dem[q] && q !== k ? this.age[q] + dt : 0;
    if(this.st === 'g' && others && (this.t > 11 || (this.t > 4.5 && !this.dem[k]))){ this.st = 'y'; this.t = 0; return true; }
    if(this.st === 'y' && this.t > 2.6){ this.st = 'a'; this.t = 0; return true; }
    if(this.st === 'a' && this.t > 1.8){ this.t = 0; if(this.walkAsk && this.since > 16){ this.st = 'w'; this.walkAsk = 0; return true; } this.next(); return true; }
    if(this.st === 'w' && this.t > 11){ this.t = 0; this.since = 0; this.next(); return true; }
    return false;
  }
  next(){ let b = -1, q = -1; this.app.forEach((k, i) => { if(i !== this.cur && this.age[k] > b && this.dem[k]){ b = this.age[k]; q = i; } }); this.cur = q >= 0 ? q : (this.cur + (this.walkAsk ? 1 : 0)) % this.app.length; this.st = 'g'; }
}

/* ---------- 네모난 차끼리, 차와 건물·기둥 부딪히기 ---------- */
const boxOf = c => { const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), o = c.dim.mid; return {x:c.x + fx*o, z:c.z + fz*o, fx, fz, hl:c.dim.hl, hw:c.dim.hw}; };
const corners = b => [[1,1],[1,-1],[-1,-1],[-1,1]].map(([a, s]) => [b.x + b.fx*a*b.hl + b.fz*s*b.hw, b.z + b.fz*a*b.hl - b.fx*s*b.hw]);
/* 두 네모가 겹치면 {n: B→A 방향, pen: 겹친 깊이, p: 닿은 곳} */
function hitBox(A, B){
  const dx = A.x - B.x, dz = A.z - B.z; if(dx*dx + dz*dz > (Math.hypot(A.hl, A.hw) + Math.hypot(B.hl, B.hw))**2) return null;
  let pen = 1e9, nx = 0, nz = 0; const dot = Math.abs(A.fx*B.fx + A.fz*B.fz), crs = Math.abs(A.fx*B.fz - A.fz*B.fx);
  for(const [ax, az, r] of [[A.fx, A.fz, A.hl + B.hl*dot + B.hw*crs], [A.fz, -A.fx, A.hw + B.hl*crs + B.hw*dot], [B.fx, B.fz, B.hl + A.hl*dot + A.hw*crs], [B.fz, -B.fx, B.hw + A.hl*crs + A.hw*dot]]){
    const d = dx*ax + dz*az, o = r - Math.abs(d); if(o <= 0) return null; if(o < pen - .001){ pen = o; const s = d < 0 ? -1 : 1; nx = ax*s; nz = az*s; } }
  const ins = (p, b) => { const x = p[0]-b.x, z = p[1]-b.z; return Math.abs(x*b.fx + z*b.fz) <= b.hl + .02 && Math.abs(x*b.fz - z*b.fx) <= b.hw + .02; };
  const ps = [...corners(A).filter(p => ins(p, B)), ...corners(B).filter(p => ins(p, A))]; let px = 0, pz = 0; if(ps.length){ for(const p of ps){ px += p[0]; pz += p[1]; } px /= ps.length; pz /= ps.length; } else { px = (A.x+B.x)/2; pz = (A.z+B.z)/2; }
  return {nx, nz, pen, px, pz};
}
/* 움직이는 두 차: 밀치고 돌아가게. 부딪힌 빠르기를 돌려줘요 */
function bump(A, B, h){
  const ma = 1/A.spec.m, mb = 1/B.spec.m, q = h.pen/(ma+mb); A.x += h.nx*q*ma; A.z += h.nz*q*ma; B.x -= h.nx*q*mb; B.z -= h.nz*q*mb;
  const ra = [h.px-A.x, h.pz-A.z], rb = [h.px-B.x, h.pz-B.z], va = A.velAt(...ra), vb = B.velAt(...rb), rx = va[0]-vb[0], rz = va[1]-vb[1], vn = rx*h.nx + rz*h.nz; if(vn >= 0) return 0;
  const j = -1.12*vn / (A.invMass(h.nx, h.nz, ...ra) + B.invMass(h.nx, h.nz, ...rb)), tx = -h.nz, tz = h.nx, vt = rx*tx + rz*tz, jt = clamp(-vt/(A.invMass(tx, tz, ...ra) + B.invMass(tx, tz, ...rb)), -.35*j, .35*j);
  A.impulse(h.nx*j + tx*jt, h.nz*j + tz*jt, ...ra); B.impulse(-h.nx*j - tx*jt, -h.nz*j - tz*jt, ...rb); return -vn;
}
function bumpWall(A, h){
  A.x += h.nx*h.pen; A.z += h.nz*h.pen; const r = [h.px-A.x, h.pz-A.z], v = A.velAt(...r), vn = v[0]*h.nx + v[1]*h.nz; if(vn >= 0) return 0;
  const j = -1.1*vn / A.invMass(h.nx, h.nz, ...r), tx = -h.nz, tz = h.nx, jt = clamp(-(v[0]*tx + v[1]*tz)/A.invMass(tx, tz, ...r), -.4*j, .4*j); A.impulse(h.nx*j + tx*jt, h.nz*j + tz*jt, ...r); return -vn;
}
/* 가만히 있는 것들: 칸으로 나눠 가까운 것만 찾아요 */
const Solid = { g:new Map(), key:(x, z) => Math.floor(x/12)*4096 + Math.floor(z/12),
  add(b){ const r = Math.hypot(b.hl, b.hw); for(let x = Math.floor((b.x-r)/12); x <= Math.floor((b.x+r)/12); x++) for(let z = Math.floor((b.z-r)/12); z <= Math.floor((b.z+r)/12); z++){ const k = x*4096 + z; (this.g.get(k) || this.g.set(k, []).get(k)).push(b); } return b; },
  pole(x, z, r, kind){ return this.add({x, z, fx:0, fz:1, hl:r, hw:r, kind:kind || 'pole'}); },
  near(x, z){ const out = new Set(); for(let a = -4; a <= 4; a += 8) for(let b = -4; b <= 4; b += 8) for(const s of this.g.get(this.key(x+a, z+b)) || []) if(!s.off) out.add(s); return out; } };
