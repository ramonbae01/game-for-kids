/* ---------- 트랙: 한 바퀴 도는 부드러운 곡선 ---------- */
const ROAD_HALF = 6.5, KERB = 1.0, WALL = 12.3;
const Track = (() => {
  const P = [[0,0],[0,110],[8,205],[58,262],[128,250],[165,190],[158,122],[192,70],[258,76],[304,128],[372,146],[424,92],[408,6],[336,-44],[246,-42],[186,-98],[112,-140],[36,-124],[4,-66]];
  const n = P.length, raw = [];
  const cr = (a, b, c, d, t) => .5 * (2*b + (c - a)*t + (2*a - 5*b + 4*c - d)*t*t + (3*b - a - 3*c + d)*t*t*t);
  for(let i = 0; i < n; i++) for(let k = 0; k < 60; k++){
    const a = P[(i+n-1)%n], b = P[i], c = P[(i+1)%n], d = P[(i+2)%n], t = k/60;
    raw.push([cr(a[0],b[0],c[0],d[0],t), cr(a[1],b[1],c[1],d[1],t)]);
  }
  // 같은 간격(약 1.5m)으로 다시 나누기
  const cum = [0]; for(let i = 0; i < raw.length; i++){ const a = raw[i], b = raw[(i+1)%raw.length]; cum.push(cum[i] + Math.hypot(b[0]-a[0], b[1]-a[1])); }
  const L = cum[raw.length], N = Math.round(L / 1.5), step = L / N;
  const x = new Float64Array(N), z = new Float64Array(N), tx = new Float64Array(N), tz = new Float64Array(N), h = new Float64Array(N), k = new Float64Array(N), bank = new Float64Array(N);
  for(let i = 0, j = 0; i < N; i++){
    const s = i * step; while(cum[j+1] < s) j++;
    const u = (s - cum[j]) / (cum[j+1] - cum[j]), a = raw[j], b = raw[(j+1)%raw.length];
    x[i] = lerp(a[0], b[0], u); z[i] = lerp(a[1], b[1], u);
  }
  const at = i => (i % N + N) % N;
  for(let i = 0; i < N; i++){ const a = at(i-1), b = at(i+1), dx = x[b]-x[a], dz = z[b]-z[a], l = Math.hypot(dx, dz); tx[i] = dx/l; tz[i] = dz/l; }
  const k0 = new Float64Array(N);
  for(let i = 0; i < N; i++){ const a = at(i-2), b = at(i+2); k0[i] = (tz[a]*tx[b] - tx[a]*tz[b]) / (4*step); }   // + = 왼쪽으로 굽음
  for(let i = 0; i < N; i++){ let s = 0; for(let q = -6; q <= 6; q++) s += k0[at(i+q)]; k[i] = s / 13; }
  for(let i = 0; i < N; i++){
    let s = 0; for(let q = -14; q <= 14; q++) s += k[at(i+q)]; bank[i] = clamp(s / 29 * 2.2, -.075, .075);
    const a = i / N * Math.PI * 2, hump = Math.min(Math.abs(i/N - .118), 1) * L;
    h[i] = 6 + 4.6*Math.sin(a - 1.1) + 1.9*Math.sin(3*a + .6) + 1.5*Math.exp(-hump*hump/(18*18));   // 언덕 + 살짝 뜨는 봉우리
  }
  /* 가장 가까운 트랙 위치 (지난 위치 근처만 찾아서 빨라요) */
  function locate(px, pz, hint){
    let bi = 0, bd = 1e18;
    if(hint == null){ for(let i = 0; i < N; i++){ const d = (px-x[i])**2 + (pz-z[i])**2; if(d < bd){ bd = d; bi = i; } } }
    else for(let q = -7; q <= 7; q++){ const i = at(hint+q), d = (px-x[i])**2 + (pz-z[i])**2; if(d < bd){ bd = d; bi = i; } }
    return bi;
  }
  const out = {i:0, ds:0, d:0};
  function project(px, pz, hint){
    const i = locate(px, pz, hint), dx = px - x[i], dz = pz - z[i];
    out.i = i; out.ds = dx*tx[i] + dz*tz[i]; out.d = dx*tz[i] - dz*tx[i];        // d: + = 왼쪽
    return out;
  }
  function heightAt(i, ds, d){
    const f = ds / step, j = f >= 0 ? at(i+1) : at(i-1), t = Math.min(1, Math.abs(f));
    let y = lerp(h[i], h[j], t) - lerp(bank[i], bank[j], t) * d;
    const ad = Math.abs(d);
    if(ad > ROAD_HALF && ad <= ROAD_HALF + KERB) y += .035 + .018 * Math.sin((i*step + ds) * 7);      // 연석: 덜덜덜
    else if(ad > ROAD_HALF + KERB) y += .022 * Math.sin((i*step + ds) * 2.3 + d*1.7) + .016 * Math.sin((i*step + ds) * 5.1 - d*2.9);   // 잔디: 울퉁불퉁
    return y;
  }
  /* 레이싱 라인: 코너를 넓게 들어가 안쪽을 스치고 넓게 나가요 */
  const line = new Float64Array(N);
  for(let it = 0; it < 1400; it++) for(let i = 0; i < N; i++){
    const w = 8, a = at(i-w), b = at(i+w);
    const mx = (x[a] + tz[a]*line[a] + x[b] + tz[b]*line[b]) / 2 - x[i], mz = (z[a] - tx[a]*line[a] + z[b] - tx[b]*line[b]) / 2 - z[i];
    line[i] = clamp(lerp(line[i], mx*tz[i] - mz*tx[i], .7), -4.6, 4.6);
  }
  const lx = new Float64Array(N), lz = new Float64Array(N), v = new Float64Array(N);
  for(let i = 0; i < N; i++){ lx[i] = x[i] + tz[i]*line[i]; lz[i] = z[i] - tx[i]*line[i]; }
  for(let i = 0; i < N; i++){
    const a = at(i-8), b = at(i+8), x1 = lx[i]-lx[a], z1 = lz[i]-lz[a], x2 = lx[b]-lx[i], z2 = lz[b]-lz[i];
    const kk = Math.abs(z1*x2 - x1*z2) / (Math.hypot(x1,z1) * Math.hypot(x2,z2) * (Math.hypot(x1,z1) + Math.hypot(x2,z2)) / 2 + 1e-9);
    v[i] = Math.min(75, Math.sqrt(9.6 / Math.max(kk, 1e-4)));
  }
  for(let r = 0; r < 2; r++) for(let i = N-1; i >= 0; i--){ const b = at(i+1); v[i] = Math.min(v[i], Math.sqrt(v[b]*v[b] + 2*7.2*step)); }   // 미리 브레이크
  return {N, L, step, x, z, tx, tz, h, k, bank, line, lx, lz, v, at, locate, project, heightAt};
})();

