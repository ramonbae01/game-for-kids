/* ---------- 자동차 종류 ---------- */
const CARS = {
  avante: {name:'아반떼', desc:'날렵한 세단, 코너를 잘 돌아요', m:1250, Iz:1896, a:1.33, b:1.39, tw:0.79, cg:0.46, k:45000, c:4500, mu:1.22, rear:1.04, power:0.98, front:0.55, grass:0.6, r:0.335, gears:[3.1,2.1,1.55,1.2,.98,.82], fd:3.75},
  santafe: {name:'싼타페', desc:'크고 튼튼한 SUV, 묵직해요', m:1640, Iz:2664, a:1.38, b:1.435, tw:0.81, cg:0.58, k:52500, c:5570, mu:1.15, rear:1.05, power:1.36, front:0.45, grass:0.8, r:0.385, gears:[3.1,2.1,1.55,1.2,.98,.82], fd:4.31},
  tucson: {name:'투싼', desc:'균형 잡힌 SUV, 잔디도 문제없어요', m:1480, Iz:2303, a:1.35, b:1.405, tw:0.8, cg:0.55, k:47400, c:5030, mu:1.17, rear:1.05, power:1.2, front:0.45, grass:0.82, r:0.37, gears:[3.1,2.1,1.55,1.2,.98,.82], fd:4.14},
  creta: {name:'크레타', desc:'가볍고 야무진 소형 SUV', m:1290, Iz:1801, a:1.28, b:1.33, tw:0.77, cg:0.54, k:41300, c:4380, mu:1.17, rear:1.05, power:1.02, front:0.5, grass:0.84, r:0.355, gears:[3.1,2.1,1.55,1.2,.98,.82], fd:3.97},
  ioniq5: {name:'아이오닉 5', desc:'조용한데 힘센 전기차', m:1620, Iz:2989, a:1.47, b:1.53, tw:0.81, cg:0.46, k:58300, c:5830, mu:1.17, rear:1.05, power:1.46, front:0.3, grass:0.62, r:0.375, gears:[3.1,2.1,1.55,1.2,.98,.82], fd:4.2},
  casper: {name:'캐스퍼', desc:'작고 귀여워요. 요리조리 쏙쏙!', m:1020, Iz:1204, a:1.17, b:1.23, tw:0.695, cg:0.51, k:32600, c:3460, mu:1.2, rear:1.05, power:0.8, front:0.55, grass:0.74, r:0.325, gears:[3.1,2.1,1.55,1.2,.98,.82], fd:3.64},
  sonata: {name:'쏘나타', desc:'길고 매끈해요. 빠르고 안정적!', m:1330, Iz:2199, a:1.39, b:1.45, tw:0.8, cg:0.465, k:47900, c:4790, mu:1.21, rear:1.05, power:1.05, front:0.55, grass:0.58, r:0.345, gears:[3.1,2.1,1.55,1.2,.98,.82], fd:3.86},
  palisade: {name:'팰리세이드', desc:'제일 큰 SUV! 힘이 넘쳐요', m:1760, Iz:3183, a:1.455, b:1.515, tw:0.835, cg:0.6, k:56300, c:5970, mu:1.14, rear:1.05, power:1.48, front:0.45, grass:0.79, r:0.395, gears:[3.1,2.1,1.55,1.2,.98,.82], fd:4.42},
  grandeur: {name:'그랜저', desc:'조용하고 묵직한 고급 세단', m:1430, Iz:2457, a:1.42, b:1.475, tw:0.81, cg:0.47, k:51500, c:5150, mu:1.2, rear:1.05, power:1.15, front:0.5, grass:0.55, r:0.36, gears:[3.1,2.1,1.55,1.2,.98,.82], fd:4.03}
};
const torqueCurve = rpm => rpm < 800 ? 190 : rpm > 7300 ? 0 : 190 + 160 * Math.sin(clamp((rpm - 800) / 6100, 0, 1) * Math.PI * .82) - (rpm > 6600 ? (rpm - 6600) * .12 : 0);

class Car {
  constructor(type){
    this.spec = CARS[type]; this.type = type;
    this.w = [0,1,2,3].map(i => ({fx:i<2 ? this.spec.a : -this.spec.b, ly:i%2 ? -this.spec.tw : this.spec.tw, comp:0, y:0, load:0, spin:0, slide:0, surf:0, lock:false}));   // 앞왼 앞오 뒤왼 뒤오
    this.input = {gas:0, brake:0, steer:0, hand:false};
    this.assist = {limit:0, esc:1}; this.wx = 1;
    if(!this.T) this.place(0, 0);
  }
  place(i, d){
    const T = Track; i = T.at(i);
    this.x = T.x[i] + T.tz[i]*d; this.z = T.z[i] - T.tx[i]*d; this.yaw = Math.atan2(T.tx[i], T.tz[i]);
    this.vx = this.vz = this.vy = 0; this.r = 0; this.pitch = 0; this.roll = 0; this.pr = 0; this.rr = 0;
    this.i = i; this.d = d; this.y = T.heightAt(i, 0, d) + this.spec.cg;
    this.steer = 0; this.gear = 1; this.rpm = 900; this.shift = 0; this.fwd = 0; this.lat = 0; this.air = 0; this.hit = 0; this.ax = 0; this.ay = 0; this.beta = 0; this.revT = 0;
  }
  step(dt){
    const S = this.spec, I = this.input, T = this.T || Track, C = T.city, wx = this.wx;      // T.city: 도시 땅 (신호등 도시 모드), wx: 비·눈 때 노면이 잡아주는 힘
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), lx = fz, lz = -fx;           // 앞·왼쪽 방향
    let u = this.vx*fx + this.vz*fz, v = this.vx*lx + this.vz*lz;
    const speed = Math.hypot(u, v), moving = speed > 5 && u > 0;
    this.beta = speed > 2 ? Math.atan2(v, Math.abs(u)) : 0;

    /* 핸들: 빠를수록 조금만 꺾이고, 미끄러지면 스스로 살짝 풀어줘요 */
    const maxS = Math.min(.56, (S.a + S.b) * 11.5 / Math.max(u*u, 1) + .085);
    let want = clamp(I.steer, -1, 1) * maxS; if(moving) want += clamp(this.beta * .55, -.3, .3);
    this.steer += clamp(want - this.steer, -3.4*dt, 3.4*dt);

    /* 엔진과 자동 변속기 */
    const wr = Math.max(0, u) / S.r;
    let reverse = false, brake = I.brake;
    if(I.brake > .1 && I.gas < .1 && u < .8){ this.revT += dt; if(this.revT > .25){ reverse = true; brake = 0; } } else if(I.brake < .1) this.revT = 0;
    if(u < -.5 && I.gas > .1) brake = 1;
    const ratio = S.gears[this.gear-1] * S.fd, target = Math.max(950 + I.gas*1700, wr * ratio * 9.549);
    this.rpm += (Math.min(target, 7400) - this.rpm) * Math.min(1, dt*16);
    if(this.shift > 0) this.shift -= dt;
    else if(wr*ratio*9.549 > 6700 && this.gear < 6){ this.gear++; this.shift = .16; }
    else if(this.gear > 1 && wr*S.gears[this.gear-2]*S.fd*9.549 < 4600){ this.gear--; this.shift = .1; }
    let drive = this.shift > 0 ? 0 : I.gas * torqueCurve(this.rpm) * S.power * ratio * .88 / S.r;
    if(this.assist.limit && u > this.assist.limit) drive *= clamp(1 - (u - this.assist.limit) * .5, 0, 1);
    if(reverse) drive = u > -8 ? -4200 * I.brake : 0;
    const engBrake = I.gas < .05 && u > 1 ? 420 + u*9 : 0;

    /* 바퀴마다: 서스펜션 → 누르는 힘 → 타이어가 버티는 힘 */
    let Fx = 0, Fz = 0, Fy = 0, Mz = 0, Mp = 0, Mr = 0, down = 0, contacts = 0;
    const cosS = Math.cos(this.steer), sinS = Math.sin(this.steer), REST = .30;
    for(let n = 0; n < 4; n++){
      const w = this.w[n], px = this.x + fx*w.fx + lx*w.ly, pz = this.z + fz*w.fx + lz*w.ly;
      const p = T.project(px, pz, this.i), g = T.heightAt(p.i, p.ds, p.d), ad = Math.abs(p.d);
      w.surf = C ? C.surf(px, pz) : ad < ROAD_HALF ? 0 : ad < ROAD_HALF + KERB ? 1 : 2;
      const corner = this.y + this.pitch*w.fx + this.roll*w.ly;                          // pitch +: 앞이 들림, roll +: 왼쪽이 들림
      const stat = S.m*G9/4/S.k, comp = clamp(S.cg + g - corner + stat, 0, REST);        // 가만히 서 있으면 딱 stat 만큼 눌려요
      const cr = (comp - w.comp) / dt; w.comp = comp; w.y = g;
      let N = comp > 0 ? S.k*comp + clamp(S.c*cr, -9000, 9000) : 0; N = clamp(N, 0, 26000);
      if(comp > .24) N += (comp - .24) * 160000;                                          // 바닥까지 눌리면 단단해져요
      w.load = N; if(N <= 0){ w.slide = 0; w.spin += (Math.max(0, u)/S.r) * dt; continue; }
      contacts++;
      const cu = u - this.r*w.ly, cv = v + this.r*w.fx;                                   // 바퀴 자리의 속도
      const st = n < 2, wu = st ? cu*cosS + cv*sinS : cu, wv = st ? cv*cosS - cu*sinS : cv;
      let mu = (w.surf === 0 ? 1 : w.surf === 1 ? .94 : S.grass) * S.mu * (st ? 1 : S.rear) * (1 - .06*(N/(S.m*G9/4) - 1)) * wx;
      const cap = mu * N; let long = 0, latF;
      w.lock = !st && I.hand;
      if(w.lock){                                                                         // 핸드브레이크: 뒷바퀴가 잠겨 쭉 미끄러져요
        const sp = Math.hypot(wu, wv), q = cap * .72 * Math.min(1, sp / 1.2) / Math.max(sp, .01);
        long = -wu*q; latF = -wv*q; w.slide = Math.min(1, sp/8);
      } else {
        const share = st ? S.front/2 : (1 - S.front)/2;
        long += drive*share - (engBrake/4) - (Math.abs(wu) > .2 ? Math.sign(wu) * N * (w.surf === 2 ? .055 : .013) : 0);
        if(brake > 0) long -= Math.sign(wu) * Math.min(1, Math.abs(wu)/.6) * brake * (st ? 1.12 : .8) * S.m*G9/4 * 1.15;
        const lim = cap * (long > 0 ? (S.front === 0 ? .94 : .85) : .88);                 // 미끄럼 방지 장치 (TCS / ABS)
        const over = Math.abs(long) / lim; long = clamp(long, -lim, lim);
        const al = Math.atan2(wv, Math.max(Math.abs(wu), 2.2));
        latF = -cap * Math.sin(1.42 * Math.atan(9.5 * al)) * Math.sqrt(Math.max(.06, 1 - (long/cap)**2));
        w.slide = clamp((Math.abs(al) - .13) * 5, 0, 1) * Math.min(1, speed/7) + (over > 1.15 && speed > 1 && speed < 14 ? .35 : 0);
        w.spin += wu / S.r * dt;
      }
      const f1 = st ? long*cosS - latF*sinS : long, f2 = st ? long*sinS + latF*cosS : latF;
      Fx += f1; Fy += f2; Mz += f2*w.fx - f1*w.ly; down += N; Mp += N*w.fx; Mr += N*w.ly;
      // 비탈: 땅이 기운 만큼 앞뒤·옆으로 밀려요
      const j = T.at(p.i+2), q = T.at(p.i-2), sl = (T.h[j]-T.h[q]) / (4*T.step), bk = -T.bank[p.i];
      const gx = T.tx[p.i]*sl + T.tz[p.i]*bk, gz = T.tz[p.i]*sl - T.tx[p.i]*bk;
      Fx -= N*(gx*fx + gz*fz); Fy -= N*(gx*lx + gz*lz);
    }
    this.air = contacts === 0 ? this.air + dt : 0;
    const tireX = Fx, tireY = Fy, hcg = S.cg;
    Fx -= .40*u*Math.abs(u) + 12*u; Fy -= 1.1*v*Math.abs(v);                              // 공기 저항
    down -= .28*u*u;                                                                      // 빠를수록 바닥에 붙어요
    // 차체 자세 제어: 살짝 도와줘서 아이들도 덜 돌아요
    if(contacts && this.assist.esc && !I.hand && speed > 6){
      const ideal = clamp(u * Math.tan(this.steer) / (S.a+S.b), -11*wx/Math.max(u, 5), 11*wx/Math.max(u, 5));
      Mz += clamp((ideal - this.r) * S.Iz * 3.2 * this.assist.esc, -7000, 7000);
    }
    Mz -= this.r * S.Iz * .25;
    const ax = Fx/S.m, ay = Fy/S.m; this.ax += (ax - this.ax)*Math.min(1, dt*10); this.ay += (ay - this.ay)*Math.min(1, dt*10);
    this.vx += (fx*ax + lx*ay)*dt; this.vz += (fz*ax + lz*ay)*dt; this.r += Mz/S.Iz*dt;
    if(speed < .6 && I.gas < .05 && !reverse){ const q = Math.exp(-dt*7); this.vx *= q; this.vz *= q; this.r *= q; }
    this.x += this.vx*dt; this.z += this.vz*dt; this.yaw += this.r*dt;
    // 차체의 위아래·앞뒤·좌우 흔들림
    this.vy += (down/S.m - G9)*dt; this.y += this.vy*dt;
    this.pr += (Mp + tireX*hcg) / (S.m*1.35) * dt; this.rr += (Mr + tireY*hcg) / (S.m*.42) * dt;
    if(!contacts){ this.pr *= Math.exp(-dt*1.5); this.rr *= Math.exp(-dt*1.5); }
    this.pitch = clamp(this.pitch + this.pr*dt, -.35, .35); this.roll = clamp(this.roll + this.rr*dt, -.35, .35);
    const pr = T.project(this.x, this.z, this.i); this.i = pr.i; this.ds = pr.ds; this.d = pr.d;
    const floor = T.heightAt(pr.i, pr.ds, pr.d) + S.cg - .2; if(this.y < floor){ this.y = floor; if(this.vy < 0) this.vy *= -.1; }
    this.fwd = u; this.lat = v; this.speed = speed; this.walls();
  }
  /* 밀리는 힘(충격)을 차의 한 지점에 주기 → 자연스럽게 돌아가요 */
  velAt(rx, rz){ return [this.vx + this.r*rz, this.vz - this.r*rx]; }
  impulse(jx, jz, rx, rz){ this.vx += jx/this.spec.m; this.vz += jz/this.spec.m; this.r += (rz*jx - rx*jz) / this.spec.Iz; }
  invMass(nx, nz, rx, rz){ const c = rz*nx - rx*nz; return 1/this.spec.m + c*c/this.spec.Iz; }
  walls(){
    if(this.T) return;                                                                    // 도시에서는 건물·기둥 충돌을 따로 계산해요
    if(Math.abs(this.d) < WALL - 2.6) return;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), T = Track;
    for(let c = 0; c < 4; c++){
      const a = c < 2 ? 2.1 : -2.1, b = c % 2 ? -.88 : .88, rx = fx*a + fz*b, rz = fz*a - fx*b;
      const p = T.project(this.x + rx, this.z + rz, this.i), side = Math.sign(p.d), pen = Math.abs(p.d) - WALL; if(pen <= 0) continue;
      const nx = -side*T.tz[p.i], nz = side*T.tx[p.i];                                    // 안쪽 방향
      this.x += nx*pen; this.z += nz*pen;
      const v = this.velAt(rx, rz), vn = v[0]*nx + v[1]*nz; if(vn >= 0) continue;
      const j = -(1.28)*vn / this.invMass(nx, nz, rx, rz); this.impulse(nx*j, nz*j, rx, rz);
      const sx = T.tx[p.i], sz = T.tz[p.i], vt = v[0]*sx + v[1]*sz, jt = clamp(-vt / this.invMass(sx, sz, rx, rz), -.22*j, .22*j);
      this.impulse(sx*jt, sz*jt, rx, rz); this.hit = Math.max(this.hit, -vn);
    }
  }
}
/* 차끼리 부딪히기: 차마다 동그라미 3개 */
function collide(A, B){
  if(Math.hypot(A.x-B.x, A.z-B.z) > 5.4 || Math.abs(A.y-B.y) > 1.3) return;
  for(const a of [1.35, 0, -1.35]) for(const b of [1.35, 0, -1.35]){
    const arx = Math.sin(A.yaw)*a, arz = Math.cos(A.yaw)*a, brx = Math.sin(B.yaw)*b, brz = Math.cos(B.yaw)*b;
    let nx = A.x+arx-B.x-brx, nz = A.z+arz-B.z-brz; const d = Math.hypot(nx, nz), pen = 1.86 - d; if(pen <= 0) continue;
    if(d < .01){ nx = 1; nz = 0; } else { nx /= d; nz /= d; }
    A.x += nx*pen*.4; A.z += nz*pen*.4; B.x -= nx*pen*.4; B.z -= nz*pen*.4;
    const ra = [arx - nx*.93, arz - nz*.93], rb = [brx + nx*.93, brz + nz*.93], va = A.velAt(...ra), vb = B.velAt(...rb);
    const vn = (va[0]-vb[0])*nx + (va[1]-vb[1])*nz; if(vn >= 0) continue;
    const j = -1.25*vn / (A.invMass(nx, nz, ...ra) + B.invMass(nx, nz, ...rb));
    A.impulse(nx*j, nz*j, ...ra); B.impulse(-nx*j, -nz*j, ...rb); A.hit = Math.max(A.hit, -vn); B.hit = Math.max(B.hit, -vn);
  }
}
