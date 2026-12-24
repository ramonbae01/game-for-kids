/* =========================================================
   🚙 다른 차들: 차선을 지키고, 신호를 지키고, 앞차와 거리를 둬요
   ========================================================= */
const DIMS = {}; for(const t in SHAPES){ const S = SHAPES[t], b = S.top[0][0]; DIMS[t] = {hl:(S.len - b)/2, hw:Math.max(...S.wid.map(w => w[1])) - .02, mid:(S.len + b)/2, base:S.zF - S.zR, S}; }
class Rig {                                                                        // 물리로 밀릴 수 있는 차 (세워둔 차, 달리는 차)
  constructor(type){ this.type = type; this.spec = CARS[type]; this.dim = DIMS[type]; this.x = this.z = this.y = this.yaw = this.vx = this.vz = this.r = 0; this.pitch = this.roll = this.steer = this.spin = 0; this.brake = false; this.free = false; }
  slideStep(dt, mu){ const s = Math.hypot(this.vx, this.vz), q = Math.max(0, s - 7.5*mu*dt)/Math.max(s, 1e-6); this.vx *= q; this.vz *= q; this.r *= Math.exp(-dt*2.4*(.4 + mu)); if(s < .1) this.r *= .8; this.x += this.vx*dt; this.z += this.vz*dt; this.yaw += this.r*dt; return s; }
}
Object.assign(Rig.prototype, {velAt:Car.prototype.velAt, impulse:Car.prototype.impulse, invMass:Car.prototype.invMass});

class Traffic {
  constructor(signals, seed){ this.sig = signals; this.R = rng(seed || 5); this.cars = []; this.mu = 1; this.honk = null; }
  /* 차선 위에 놓기 */
  put(c, e, l, s){ c.e = e; c.l = l; c.s = s; c.seg = 0; c.path = null; const [x, z] = City.at(e, s, e.R.off[l]); c.x = x; c.z = z; c.yaw = Math.atan2(e.dx, e.dz); c.v = 0; c.vx = c.vz = c.r = 0; c.free = false; c.lat = c.latT = 0; c.wild = c.ev = null; c.wait = c.jam = c.crash = 0; c.pick = 6.5 + this.R()*3.5 + (e.lanes > 1 ? 2 : 0); this.choose(c); }
  choose(c){ const a = City.allowed(c.e, c.l), f = a[Math.floor(this.R()*a.length)]; c.f = f; c.m = f.lanes > 1 ? (City.turnOf(c.e, f) === 1 ? 0 : City.turnOf(c.e, f) === 3 ? 1 : c.l) : 0; if(c.m >= f.lanes) c.m = f.lanes-1; c.turn = City.turnOf(c.e, f); c.path = City.connector(c.e, c.l, f, c.m); }
  /* 앞으로 d만큼 간 곳 */
  ahead(c, d){ const o = c.lat || 0, off = p => { const l = Math.hypot(p[2], p[3]) || 1; return [p[0] - p[3]/l*o, p[1] + p[2]/l*o]; };      // lat: 차선 가운데에서 오른쪽으로 벗어난 만큼
    if(c.seg === 0){ const r = c.e.s1 - c.s; if(d <= r){ const p = City.at(c.e, c.s + d, c.e.R.off[c.l] + o); return [p[0], p[1]]; } d -= r; if(d <= c.path.len) return off(City.along(c.path, d)); d -= c.path.len; }
    else { const r = c.path.len - c.s; if(d <= r) return off(City.along(c.path, c.s + d)); d -= r; }
    return City.at(c.f, c.f.s0 + d, c.f.R.off[c.m] + o);
  }
  spawn(c, px, pz, hidden, first){
    for(let q = 0; q < 24; q++){ const e = City.edges[Math.floor(this.R()*City.edges.length)], l = Math.floor(this.R()*e.lanes), s = lerp(e.s0 + 2, e.s1 - 3, this.R()), [x, z] = City.at(e, s, e.R.off[l]), d = Math.hypot(x-px, z-pz);
      if(d < (first ? 28 : 55) || d > 210 || (d < 120 && !first && !hidden(x, z))) continue; if(this.all().some(o => o !== c && Math.hypot(o.x-x, o.z-z) < 13)) continue; this.put(c, e, l, s); c.v = first ? 0 : 6; return true; }
    return false;
  }
  all(){ return this.me ? [...this.cars, this.me, ...(this.extra || [])] : [...this.cars, ...(this.extra || [])]; }
  step(dt, px, pz, hidden){
    const all = this.all(), acc0 = 2.3*Math.min(1, this.mu + .15), dec0 = 3.2*clamp(this.mu*1.05, .35, 1);
    for(const s of this.sig) s.dem = [0,0,0,0];
    const ask = (e, s, v) => { if(e.s1 - s < 48 && e.s1 - s > -1) this.sig[e.b.id].dem[e.k] = 1; };
    for(const c of this.cars) if(!c.free && c.seg === 0) ask(c.e, c.s); if(this.me && this.meAt) ask(this.meAt.e, this.meAt.s + 2.5);
    for(const c of this.cars){ const w = c.wild, dec = w && !c.bike && !w.sig ? dec0*1.4 : w ? 6*clamp(this.mu*1.05, .35, 1) : dec0, acc = w && w.acc ? w.acc*Math.min(1, this.mu + .2) : acc0;
      if(c.temp){ const d = Math.hypot(c.x-px, c.z-pz); if(d > 140 || (!c.ev && d > 45 && hidden(c.x, c.z)) || c.crash > 16 && hidden(c.x, c.z) || c.crash > 24 || c.jam > 9){ c.gone = true; continue; } }
      else if(Math.hypot(c.x-px, c.z-pz) > 235 || (c.crash > 14 && hidden(c.x, c.z)) || c.crash > 26 || c.jam > 40){ if(this.spawn(c, px, pz, hidden)){ if(c.reset) c.reset(); c.crash = 0; } }
      if(c.free){                                                                   // 부딪혀서 밀리는 중 → 멈추면 비상등 켜고 잠깐 서 있기
        const s = c.slideStep(dt, this.mu); c.crash += dt; c.brake = true; c.v = 0;
        if(s < .2 && c.crash > 4 && !c.wreck && !c.bike){ const [x, z] = this.ahead(c, 5), a = Math.atan2(x-c.x, z-c.z) - c.yaw; if(Math.cos(a) > .55 && Math.hypot(x-c.x, z-c.z) < 9){ c.free = false; c.vx = c.vz = c.r = 0; } }
        continue;
      }
      if(c.crash > 0) c.crash = c.crash > 9 ? 0 : c.crash + dt;
      const sig = this.sig[c.e.b.id], front = c.dim.hl + c.dim.mid; let room = 60, limit = w ? w.v : c.pick*(this.mu < .5 ? .62 : this.mu < .85 ? .84 : 1);
      if(c.lat !== c.latT) c.lat += clamp(c.latT - c.lat, -(w ? w.rate || 2.6 : 1.5)*dt, (w ? w.rate || 2.6 : 1.5)*dt);
      if(c.seg === 0){ const left = c.e.s1 - c.s - front, look = w && w.sig ? 'g' : sig.look(c.e.k), v2 = c.v*c.v/(2*dec);
        if(look === 'r' || (look === 'y' && left > v2*.9) || (left > -.5 && left < 14 && !(w && w.sig) && !this.clear(c, all, sig))) { if(left > -1.6) room = Math.min(room, Math.max(0, left - .4)); }
        if(c.turn !== 0) limit = Math.min(limit, Math.sqrt((w && w.sig ? 7*7 : 4.2*4.2)*Math.min(1,this.mu+.2) + 2*1.6*Math.max(0, left))); }
      else if(c.turn !== 0) limit = Math.min(limit, (w && w.sig ? 7.5 : 4.6)*(this.mu < .5 ? .7 : 1));
      /* 앞에 다른 차가 있나? */
      const reach = Math.min(w ? 60 : 34, 7 + c.v*2.4 + c.v*c.v/(2*dec)); let who = null;
      const near = all.filter(o => o !== c && !(w && w.blind && o === this.me) && Math.abs(o.x-c.x) < reach+6 && Math.abs(o.z-c.z) < reach+6);
      if(near.length || this.people) for(let d = front - .4; d < front + reach && d < room + front; d += 1.7){ const [x, z] = this.ahead(c, d); let bad = null;
        for(const o of near){ const fx = Math.sin(o.yaw), fz = Math.cos(o.yaw), rx = x - o.x - fx*o.dim.mid, rz = z - o.z - fz*o.dim.mid; if(Math.abs(rx*fx + rz*fz) < o.dim.hl + .5 && Math.abs(rx*fz - rz*fx) < o.dim.hw + (c.bike ? .5 : 1.02)){ bad = o; break; } }
        if(!bad && this.people) for(const p of this.people) if(p.road && Math.abs(p.x-x) < 1.7 && Math.abs(p.z-z) < 1.7){ bad = p; break; }
        if(bad){ room = Math.min(room, Math.max(0, d - front - 1.9)); who = bad; break; } }
      const want = Math.min(limit, Math.sqrt(2*dec*.8*room)), a = clamp((want - c.v)*2.2, room < 1.2 ? -9*this.mu : -dec*1.9, acc); c.v = Math.max(0, c.v + a*dt); if(c.v < .06 && want < .2) c.v = 0; c.brake = a < -.5 || (c.v < .2 && want < .3); c.acc = a;
      if(c.v < .3){ c.wait += dt; c.jam = c.seg === 1 || (who && c.wait > 25) ? c.jam + dt : 0; if(who === this.me && this.me && c.wait > 5 && sig.look(c.e.k) === 'g' && c.wait % 6 < dt && this.honk) this.honk(c); } else c.wait = c.jam = 0;
      /* 길을 따라 움직이기: 앞쪽 점을 향해 핸들을 꺾어요 (부딪혀 비뚤어져도 스스로 돌아와요) */
      const L = c.dim.base, bx = c.x - Math.sin(c.yaw)*L*.5, bz = c.z - Math.cos(c.yaw)*L*.5, [tx, tz] = this.ahead(c, 2.4 + c.v*.28), lx = (tx-bx)*Math.cos(c.yaw) - (tz-bz)*Math.sin(c.yaw), ld = Math.hypot(tx-bx, tz-bz);
      const want2 = clamp(Math.atan2(2*L*lx, ld*ld), -.62, .62); c.steer += clamp(want2 - c.steer, -2.6*dt, 2.6*dt);
      const yr = c.v*Math.tan(c.steer)/L, nx = bx + Math.sin(c.yaw)*c.v*dt, nz = bz + Math.cos(c.yaw)*c.v*dt; c.yaw += yr*dt; c.x = nx + Math.sin(c.yaw)*L*.5; c.z = nz + Math.cos(c.yaw)*L*.5; c.r = yr; c.vx = Math.sin(c.yaw)*c.v; c.vz = Math.cos(c.yaw)*c.v; c.spin += c.v*dt/c.spec.r;
      c.s += c.v*dt; if(c.seg === 0 && c.s >= c.e.s1){ c.s -= c.e.s1; c.seg = 1; } else if(c.seg === 1 && c.s >= c.path.len){ c.s += c.f.s0 - c.path.len; c.e = c.f; c.l = c.m; c.seg = 0; this.choose(c); }
      c.pitch += (-a*.006 - c.pitch)*Math.min(1, dt*6); c.roll += (yr*c.v*.008 - c.roll)*Math.min(1, dt*6);
    }
  }
  /* 교차로에 들어가도 되는지: 나갈 길이 막혀 있거나, 아직 다른 차가 지나가는 중이면 기다려요 */
  clear(c, all, sig){
    const [ex, ez] = City.at(c.f, c.f.s0 + 3, c.f.R.off[c.m]), n = c.e.b;
    for(const o of all){ if(o === c) continue; const v = o.v !== undefined ? o.v : Math.hypot(o.vx, o.vz), rx = o.x-ex, rz = o.z-ez; if(v < 2.2 && Math.abs(rx*c.f.rx + rz*c.f.rz) < 1.5 && Math.abs(rx*c.f.dx + rz*c.f.dz) < 6.5) return false;
      if(sig.st === 'g' && sig.t < 3 && c.v < 3 && !(o.e === c.e) && Math.abs(o.x-n.x) < n.hx + 2 && Math.abs(o.z-n.z) < n.hz + 2 && o !== this.me) return false; }
    return true;
  }
}
