/* =========================================================
   🚗 자동차 모양 (직접 만든 오리지널 디자인: 실제 브랜드가 아니에요)
   모델의 앞 = +z, 왼쪽 = +x, 바닥 = y 0
   ========================================================= */
THREE.ColorManagement.legacyMode = false;      // 색을 실제 눈에 보이는 색 그대로
/* 점들을 부드럽게 잇기 */
function curve(pts){
  const n = pts.length, m = pts.map((p, i) => i === 0 ? (pts[1][1]-p[1])/(pts[1][0]-p[0]) : i === n-1 ? (p[1]-pts[n-2][1])/(p[0]-pts[n-2][0])
    : ((pts[i+1][1]-p[1])/(pts[i+1][0]-p[0]) + (p[1]-pts[i-1][1])/(p[0]-pts[i-1][0])) / 2);
  return x => {
    if(x <= pts[0][0]) return pts[0][1]; if(x >= pts[n-1][0]) return pts[n-1][1];
    let i = 0; while(x > pts[i+1][0]) i++;
    const h = pts[i+1][0]-pts[i][0], t = (x-pts[i][0])/h, t2 = t*t, t3 = t2*t;
    return (2*t3-3*t2+1)*pts[i][1] + (t3-2*t2+t)*h*m[i] + (3*t2-2*t3)*pts[i+1][1] + (t3-t2)*h*m[i+1];
  };
}
const SHAPES = {
  sport:{ zF:1.27, zR:-1.33, R:.335, tr:.80, len:2.18,
    top:[[-2.2,.66],[-2.05,.84],[-1.5,.93],[-.9,.93],[-.2,.88],[.5,.86],[1.0,.83],[1.45,.75],[1.9,.62],[2.18,.47]],
    wid:[[-2.2,.78],[-2.0,.88],[-1.33,.96],[-.6,.90],[.3,.88],[1.27,.94],[1.8,.86],[2.05,.74],[2.18,.60]],
    roof:[[-1.72,.88],[-1.2,1.05],[-.7,1.19],[-.25,1.235],[.1,1.20],[.55,1.02],[1.0,.80]], cab:[-1.7,.98], cw:[.70,.52], flat:[-.78,.16], bpil:-.42, wing:1 },
  rally:{ zF:1.24, zR:-1.28, R:.345, tr:.78, len:2.05,
    top:[[-1.98,.80],[-1.9,1.0],[-1.5,1.03],[-.6,1.0],[.4,.98],[.95,.95],[1.5,.87],[1.85,.76],[2.05,.58]],
    wid:[[-1.98,.78],[-1.8,.88],[-1.28,.93],[-.5,.87],[.4,.87],[1.24,.92],[1.75,.86],[1.95,.76],[2.05,.66]],
    roof:[[-1.93,.98],[-1.78,1.2],[-1.6,1.40],[-1.2,1.47],[-.5,1.49],[.05,1.45],[.45,1.24],[.98,.92]], cab:[-1.92,.96], cw:[.73,.56], flat:[-1.55,.1], bpil:-.5, wing:2 },
  muscle:{ zF:1.33, zR:-1.38, R:.35, tr:.81, len:2.32,
    top:[[-2.3,.72],[-2.2,.92],[-1.6,.97],[-.9,.96],[-.1,.93],[.7,.95],[1.4,.93],[2.0,.88],[2.24,.80],[2.32,.62]],
    wid:[[-2.3,.82],[-2.1,.91],[-1.38,.97],[-.5,.91],[.4,.90],[1.33,.95],[1.95,.91],[2.2,.86],[2.32,.78]],
    roof:[[-1.85,.93],[-1.4,1.10],[-.9,1.27],[-.45,1.32],[-.05,1.29],[.3,1.13],[.68,.90]], cab:[-1.83,.66], cw:[.72,.55], flat:[-.98,.0], bpil:-.55, wing:0 }
};
const PAINTS = [['빨강',0xc9100f],['파랑',0x0b3fc4],['노랑',0xf2b200],['초록',0x0b7a3a],['하양',0xe9edf0],['검정',0x14161a],['주황',0xee5a07],['보라',0x5a1fb0]];

/* 격자 → 매끈한 면. mat(i,j)가 재질 번호를 정해요 */
function gridGeo(rows, matOf){
  const nj = rows[0].length, ni = rows.length, pos = new Float32Array(ni*nj*3), groups = [];
  rows.forEach((r, i) => r.forEach((p, j) => pos.set(p, (i*nj + j)*3)));
  for(let i = 0; i < ni-1; i++) for(let j = 0; j < nj-1; j++){
    const m = matOf(i, j), a = i*nj+j, b = a+1, c = a+nj, d = c+1; (groups[m] = groups[m] || []).push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry(), idx = []; g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  groups.forEach((q, m) => { if(q){ g.addGroup(idx.length, q.length, m); for(const v of q) idx.push(v); } });
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
/* 한 단면: 왼쪽 바닥 → 옆면 → 둥근 어깨 → 지붕 가운데 → 오른쪽 바닥 */
function section(z, yb, ys, yt, wBase, wTop, bulge, ns, nt){
  const half = [];
  for(let q = 0; q <= ns; q++){ const t = q/ns, y = lerp(yb, ys, t); half.push([lerp(wBase, wTop, t) + bulge*Math.sin(Math.PI*clamp((y-.18)/(ys-.18), 0, 1)), y, z]); }
  const wS = half[ns][0];
  for(let q = 1; q <= nt; q++){ const a = q/nt*Math.PI/2; half.push([wS*Math.pow(Math.cos(a), .55), ys + (yt-ys)*Math.pow(Math.sin(a), .75), z]); }
  half[half.length-1][0] = 0;
  return half.concat(half.slice(0, -1).reverse().map(p => [-p[0], p[1], p[2]]));
}
const box = (m, w, h, d, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };

const wheelGeo = (() => {
  const pr = [[.20,-.115],[.285,-.122],[.322,-.112],[.338,-.085],[.342,-.03],[.342,.03],[.338,.085],[.322,.112],[.285,.122],[.20,.115]];
  const tire = new THREE.LatheGeometry(pr.map(p => new THREE.Vector2(p[0], p[1])), 40); tire.rotateZ(Math.PI/2);
  const lip = new THREE.LatheGeometry([[.205,.02],[.222,.10],[.236,.117],[.246,.112],[.24,.09]].map(p => new THREE.Vector2(p[0], p[1])), 40); lip.rotateZ(-Math.PI/2);
  const sp = new THREE.Shape(); sp.moveTo(-.028,.03); sp.lineTo(-.018,.215); sp.lineTo(.018,.215); sp.lineTo(.028,.03);
  const spoke = new THREE.ExtrudeGeometry(sp, {depth:.022, bevelEnabled:true, bevelSize:.006, bevelThickness:.006, bevelSegments:2}); spoke.rotateY(Math.PI/2);
  const disc = new THREE.CylinderGeometry(.165,.165,.02,28); disc.rotateZ(Math.PI/2);
  const hub = new THREE.CylinderGeometry(.045,.052,.05,18); hub.rotateZ(Math.PI/2);
  const back = new THREE.CylinderGeometry(.21,.21,.01,28); back.rotateZ(Math.PI/2);
  return {tire, lip, spoke, disc, hub, back};
})();
let carMats = null;
function sharedMats(){
  return carMats || (carMats = {
    glass:new THREE.MeshPhysicalMaterial({color:0x0a0f14, roughness:.04, metalness:.15, clearcoat:1, clearcoatRoughness:.02, envMapIntensity:1.5}),
    dark:new THREE.MeshStandardMaterial({color:0x101114, roughness:.65, metalness:.2}),
    well:new THREE.MeshBasicMaterial({color:0x050506}),
    rubber:new THREE.MeshStandardMaterial({color:0x17181a, roughness:.92}),
    rim:new THREE.MeshStandardMaterial({color:0xb9bec5, roughness:.22, metalness:.95, envMapIntensity:1.3}),
    disc:new THREE.MeshStandardMaterial({color:0x7d8288, roughness:.4, metalness:.9}),
    caliper:new THREE.MeshStandardMaterial({color:0xd01818, roughness:.4}),
    chrome:new THREE.MeshStandardMaterial({color:0xd8dde2, roughness:.12, metalness:1}),
    head:new THREE.MeshPhysicalMaterial({color:0xf4f8ff, emissive:0xe8f0ff, emissiveIntensity:.55, roughness:.08, clearcoat:1}),
  });
}
function numberTexture(n){
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.beginPath(); g.arc(64,64,60,0,7); g.fill(); g.lineWidth = 5; g.strokeStyle = '#111'; g.stroke();
  g.fillStyle = '#111'; g.font = 'bold 82px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 64, 70);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
}
function makeCar(type, color, num, stripe){
  const S = SHAPES[type], M = sharedMats(), root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const paint = new THREE.MeshPhysicalMaterial({color, metalness:.35, roughness:.32, clearcoat:1, clearcoatRoughness:.03, envMapIntensity:1.1});
  const lum = new THREE.Color(color).getHSL({}).l, strM = new THREE.MeshPhysicalMaterial({color:lum > .6 ? 0x1a1c22 : 0xf4f4f2, roughness:.35, clearcoat:1, clearcoatRoughness:.04});
  const tail = new THREE.MeshStandardMaterial({color:0x7a0505, emissive:0xff1208, emissiveIntensity:.35, roughness:.2});
  const top = curve(S.top), wid = curve(S.wid), roof = curve(S.roof), z0 = S.top[0][0], z1 = S.len, Ra = S.R + .065, ay = S.R;

  /* 차체: 앞뒤로 단면을 이어 붙이고 바퀴 자리는 둥글게 파내요 */
  const zs = []; for(let i = 0; i <= 64; i++) zs.push(lerp(z0, z1, i/64));
  for(const c of [S.zF, S.zR]) for(let a = 0; a <= 16; a++) zs.push(c - Ra*Math.cos(a/16*Math.PI));
  zs.sort((a, b) => a - b); const st = zs.filter((z, i) => !i || z - zs[i-1] > .004);
  const rows = st.map(z => {
    let yb = .175 + .10*smooth(1.75, z1, z) + .16*smooth(-1.8, z0, z), fl = 0;
    for(const c of [S.zF, S.zR]){ const q = Math.abs(z - c); if(q < Ra) yb = Math.max(yb, ay + Math.sqrt(Ra*Ra - q*q)); fl = Math.max(fl, 1 - smooth(Ra*.8, Ra*1.5, q)); }
    const yt = top(z), w = wid(z), ys = yt - .075;
    return section(z, Math.min(yb, ys-.02), ys, yt, w - .055 + fl*.05, w - .075 + fl*.015, .058, 9, 9);
  });
  const cap = (r, z) => { const cy = (r[0][1] + r[18][1])/2; return [0.9, .55, 0].map(s => r.map(p => [p[0]*s, cy + (p[1]-cy)*s, z + (z > 0 ? 1 : -1)*(1-s)*.035])); };
  const all = [...cap(rows[0], z0).reverse(), ...rows, ...cap(rows[rows.length-1], z1)];
  const nj = rows[0].length, mid = (nj-1)/2;
  const inS = j => stripe && Math.abs(j + .5 - mid) < 3 && Math.abs(j + .5 - mid) > .9;
  const shell = new THREE.Mesh(gridGeo(all, (i, j) => inS(j) ? 1 : 0), [paint, strM]); shell.castShadow = true; body.add(shell);

  /* 유리창과 지붕 */
  const nj2 = 30, inS2 = j => stripe && Math.abs(j + .5 - 15) < 3 && Math.abs(j + .5 - 15) > .9;
  const cz = []; for(let i = 0; i <= 44; i++) cz.push(lerp(S.cab[0], S.cab[1], i/44));
  const crow = cz.map(z => {
    const base = top(z) - .06, r = Math.max(roof(z), base + .01), ys = Math.max(base + .004, r - .05), t = clamp((r - base)/.42, 0, 1), end = smooth(S.cab[1], S.cab[1]-.35, z)*.10 + .90;
    return section(z, base, ys, r, S.cw[0]*end, lerp(S.cw[0], S.cw[1], t)*end, 0, 6, 9);
  });
  const cabin = new THREE.Mesh(gridGeo(crow, (i, j) => {
    const z = (cz[i] + cz[i+1])/2, J = Math.min(j, nj2 - 1 - j), topPart = J >= 6;
    if(topPart && z > S.flat[0] && z < S.flat[1]) return inS2(j) ? 2 : 1;                // 지붕
    if(J === 5 || J === 6) return 1;                                                     // 창틀 / 앞기둥
    if(!topPart && (Math.abs(z - S.bpil) < .045 || z < S.cab[0] + (type === 'rally' ? .35 : .62))) return 1;   // 가운데·뒤 기둥
    return 0;
  }), [M.glass, paint, strM]); cabin.castShadow = true; body.add(cabin);

  /* 바닥과 바퀴집 */
  body.add(box(M.well, 1.36, .30, z1 - z0 - .5, 0, .36, (z0+z1)/2));
  for(const c of [S.zF, S.zR]) for(const s of [1, -1]){ const w = new THREE.Mesh(new THREE.CylinderGeometry(Ra+.015, Ra+.015, .34, 28), M.well); w.rotation.z = Math.PI/2; w.position.set(s*.64, ay, c); body.add(w); }
  const wf = wid(z1-.12), wr = wid(z0+.1);
  /* 앞: 그릴, 스플리터, 헤드라이트 */
  const nose = top(z1);
  body.add(box(M.dark, wf*1.2, type === 'muscle' ? .2 : .13, .06, 0, type === 'muscle' ? .57 : .37, z1 + .015));
  const split = box(M.dark, wf*1.75, .03, .30, 0, .235, z1 - .11); split.castShadow = true; body.add(split);
  for(const s of [1, -1]){
    const hl = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), M.head), hz = z1 - (type === 'muscle' ? .04 : .16);
    if(type === 'muscle') hl.scale.set(.085, .085, .06); else if(type === 'rally') hl.scale.set(.13, .085, .16); else hl.scale.set(.15, .045, .20);
    hl.position.set(s*(wid(hz) - .20), type === 'muscle' ? nose - .02 : top(hz) - (type === 'rally' ? .10 : .055), hz); hl.rotation.y = s*.35; body.add(hl);
    body.add(box(M.dark, .24, .10, .05, s*wf*.72, .34, z1 - .05));
    const tl = box(tail, .34, type === 'sport' ? .05 : .11, .05, s*(wr - .24), top(z0 + .06) - (type === 'rally' ? .17 : .12), z0 - .015); body.add(tl);
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .14, 16, 1, true), M.chrome); ex.material.side = THREE.DoubleSide; ex.rotation.x = Math.PI/2; ex.position.set(s*.42, .30, z0 + .02); body.add(ex);
    const mir = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), paint), mz = S.cab[1] - .42; mir.scale.set(.10, .065, .075); mir.position.set(s*(S.cw[0] + .16), top(mz) + .12, mz); body.add(mir);
    body.add(box(M.dark, .12, .02, .04, s*(S.cw[0] + .06), top(mz) + .08, mz));
    body.add(box(M.dark, .05, .07, S.zF - S.zR - Ra*2 - .06, s*(wid(0) - .055), .175, (S.zF+S.zR)/2));             // 옆 치마
    const dec = new THREE.Mesh(new THREE.CircleGeometry(.19, 28), new THREE.MeshStandardMaterial({map:numberTexture(num), roughness:.4, transparent:true, polygonOffset:true, polygonOffsetFactor:-2}));
    dec.position.set(s*(wid(-.1) + .003), .56, -.1); dec.rotation.y = s*Math.PI/2; body.add(dec);
  }
  body.add(box(M.dark, wr*1.5, .13, .06, 0, .32, z0 + .015));
  if(S.wing === 1){ const y = 1.12; const w = box(M.dark, 1.62, .025, .30, 0, y, z0 + .16); w.rotation.x = .12; w.castShadow = true; body.add(w);
    for(const s of [1,-1]){ body.add(box(M.dark, .02, .14, .34, s*.81, y - .01, z0 + .16)); body.add(box(M.dark, .025, .26, .10, s*.5, y - .13, z0 + .2)); } }
  if(S.wing === 2){ const w = box(paint, 1.16, .035, .32, 0, 1.45, z0 + .20); w.rotation.x = .1; w.castShadow = true; body.add(w); }
  if(S.wing === 0){ const w = box(paint, 1.5, .045, .16, 0, top(z0+.14) + .03, z0 + .12); w.castShadow = true; body.add(w); const sc = box(M.dark, .5, .07, .55, 0, top(1.1) + .015, 1.1); body.add(sc); }

  /* 바퀴 4개: 핸들 방향(steer) → 굴러가기(spin) */
  const wheels = [[S.zF, 1], [S.zF, -1], [S.zR, 1], [S.zR, -1]].map(([z, s]) => {
    const g = new THREE.Group(), spin = new THREE.Group(), W = wheelGeo, sc = S.R/.342; g.position.set(s*S.tr, S.R, z); g.add(spin);
    const t = new THREE.Mesh(W.tire, M.rubber); t.castShadow = true; spin.add(t, new THREE.Mesh(W.back, M.well));
    const face = new THREE.Group(); face.rotation.y = s > 0 ? 0 : Math.PI; spin.add(face);
    face.add(new THREE.Mesh(W.lip, M.rim)); const hub = new THREE.Mesh(W.hub, M.rim); hub.position.x = .075; face.add(hub);
    for(let q = 0; q < 10; q++){ const p = new THREE.Mesh(W.spoke, M.rim); p.position.x = .068; p.rotation.x = (Math.floor(q/2) + (q % 2 ? .13 : -.13)) * Math.PI*2/5; face.add(p); }
    const d = new THREE.Mesh(W.disc, M.disc); d.position.x = .03; face.add(d);
    const cal = box(M.caliper, .05, .13, .07, s*.05, .02, z > 0 ? -.14 : .14); g.add(cal);
    g.scale.setScalar(sc); root.add(g); return {g, spin};
  });
  root.userData = {body, wheels, tail, paint, S};
  return root;
}
