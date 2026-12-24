/* =========================================================
   🚗 자동차 모양 (실제 차의 길이·폭·높이와 앞뒤 얼굴 특징을 살려 코드로 만들어요 · 가족끼리 쓰는 용도)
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
/* 단위 m. zF/zR 앞·뒤 바퀴, R 바퀴 반지름, tr 바퀴 좌우 위치, top 보닛~트렁크 높이, wid 반폭, roof 지붕선, cab 유리 시작·끝,
   cw 유리 아래/위 반폭, flat 지붕 철판 구간, pil 기둥[위치,반두께], cp 여기보다 뒤는 철판 기둥, clad 검은 플라스틱, sq 모서리 각짐 */
const SHAPES = {
  avante:{ zF:1.33, zR:-1.39, R:.335, tr:.79, len:2.21, gc:.17, sq:.5, sh:.075, fy:[.24,.80], ry:[.30,1.02],
    top:[[-2.5,.96],[-2.42,1.06],[-2.0,1.09],[-1.4,1.07],[-.4,1.0],[.5,.985],[1.0,.96],[1.6,.87],[2.0,.77],[2.21,.66]],
    wid:[[-2.5,.76],[-2.36,.84],[-1.39,.915],[-.4,.89],[.4,.885],[1.33,.91],[1.9,.84],[2.1,.76],[2.21,.68]],
    roof:[[-2.12,1.06],[-1.6,1.23],[-1.05,1.37],[-.45,1.425],[-.1,1.42],[.35,1.29],[.98,.93]], cab:[-2.1,.97], cw:[.76,.56], flat:[-1.12,.08], pil:[[-.33,.05]], cp:-1.42 },
  santafe:{ zF:1.38, zR:-1.435, R:.385, tr:.81, len:2.27, gc:.22, sq:.30, sh:.06, fy:[.30,1.05], ry:[.34,1.12], clad:1, rail:1, spo:1,
    top:[[-2.56,1.10],[-2.5,1.17],[-1.4,1.19],[-.3,1.18],[.6,1.17],[1.1,1.16],[1.8,1.13],[2.15,1.09],[2.27,1.03]],
    wid:[[-2.56,.88],[-2.44,.93],[-1.4,.95],[-.4,.935],[.4,.935],[1.38,.95],[2.0,.935],[2.18,.905],[2.27,.86]],
    roof:[[-2.54,1.16],[-2.46,1.42],[-2.34,1.64],[-2.1,1.71],[-1.2,1.745],[-.2,1.74],[.18,1.68],[.6,1.42],[.98,1.12]], cab:[-2.53,.97], cw:[.86,.73], flat:[-2.25,.16], pil:[[-.32,.05],[-1.22,.05]], cp:-2.12 },
  tucson:{ zF:1.35, zR:-1.405, R:.37, tr:.80, len:2.22, gc:.21, sq:.38, sh:.065, fy:[.28,1.0], ry:[.33,1.08], clad:1, rail:1, spo:1,
    top:[[-2.41,1.05],[-2.34,1.12],[-1.4,1.13],[-.3,1.09],[.6,1.08],[1.05,1.07],[1.7,1.02],[2.06,.95],[2.22,.85]],
    wid:[[-2.41,.84],[-2.28,.90],[-1.4,.935],[-.4,.905],[.4,.905],[1.35,.935],[1.9,.90],[2.1,.85],[2.22,.77]],
    roof:[[-2.36,1.10],[-2.2,1.36],[-2.02,1.54],[-1.75,1.61],[-1.0,1.65],[-.25,1.645],[.1,1.60],[.5,1.38],[.98,1.03]], cab:[-2.35,.97], cw:[.82,.66], flat:[-1.92,.12], pil:[[-.32,.05],[-1.16,.05]], cp:-1.72 },
  creta:{ zF:1.28, zR:-1.33, R:.355, tr:.77, len:2.10, gc:.21, sq:.33, sh:.06, fy:[.28,1.02], ry:[.33,1.10], clad:1, rail:1, spo:1,
    top:[[-2.22,1.06],[-2.16,1.13],[-1.3,1.13],[-.3,1.10],[.6,1.09],[1.0,1.08],[1.65,1.05],[1.98,1.01],[2.10,.94]],
    wid:[[-2.22,.82],[-2.1,.87],[-1.33,.90],[-.4,.875],[.4,.875],[1.28,.90],[1.85,.88],[2.0,.85],[2.10,.79]],
    roof:[[-2.18,1.11],[-2.06,1.36],[-1.92,1.54],[-1.7,1.60],[-1.0,1.63],[-.25,1.62],[.08,1.57],[.46,1.36],[.9,1.05]], cab:[-2.17,.89], cw:[.79,.65], flat:[-1.84,.08], pil:[[-.3,.05],[-1.08,.05]], cp:-1.62 },
  ioniq5:{ zF:1.47, zR:-1.53, R:.375, tr:.81, len:2.31, gc:.18, sq:.33, sh:.05, fy:[.26,.90], ry:[.32,1.06], spo:1, ev:1,
    top:[[-2.33,1.03],[-2.26,1.10],[-1.5,1.09],[-.4,1.05],[.7,1.03],[1.2,1.0],[1.8,.95],[2.15,.89],[2.31,.80]],
    wid:[[-2.33,.86],[-2.2,.91],[-1.53,.945],[-.4,.915],[.4,.915],[1.47,.945],[2.0,.92],[2.2,.88],[2.31,.81]],
    roof:[[-2.24,1.08],[-1.98,1.36],[-1.72,1.51],[-1.4,1.56],[-.6,1.595],[-.05,1.585],[.4,1.45],[1.13,1.0]], cab:[-2.23,1.12], cw:[.82,.65], flat:[-1.62,.14], pil:[[-.32,.05]], cp:-1.62 },
  casper:{ zF:1.17, zR:-1.23, R:.325, tr:.695, len:1.81, gc:.20, sq:.33, sh:.06, fy:[.27,.98], ry:[.32,1.06], clad:1, rail:1, spo:1,
    top:[[-1.79,1.03],[-1.74,1.09],[-1.2,1.10],[-.3,1.07],[.5,1.06],[.85,1.05],[1.4,1.02],[1.7,.97],[1.81,.90]],
    wid:[[-1.79,.72],[-1.68,.775],[-1.23,.805],[-.4,.78],[.4,.78],[1.17,.805],[1.6,.78],[1.73,.745],[1.81,.69]],
    roof:[[-1.76,1.08],[-1.68,1.32],[-1.56,1.50],[-1.35,1.56],[-.7,1.585],[-.1,1.575],[.14,1.52],[.46,1.32],[.80,1.02]], cab:[-1.75,.79], cw:[.70,.58], flat:[-1.48,.10], pil:[[-.27,.045]], cp:-1.02 },
  sonata:{ zF:1.39, zR:-1.45, R:.345, tr:.80, len:2.32, gc:.17, sq:.47, sh:.07, fy:[.24,.84], ry:[.30,1.04],
    top:[[-2.59,.97],[-2.5,1.07],[-2.05,1.10],[-1.4,1.08],[-.4,1.01],[.5,.995],[1.05,.97],[1.7,.88],[2.1,.80],[2.32,.70]],
    wid:[[-2.59,.79],[-2.44,.86],[-1.45,.93],[-.4,.905],[.4,.905],[1.39,.925],[1.95,.87],[2.18,.80],[2.32,.72]],
    roof:[[-2.3,1.07],[-1.8,1.21],[-1.15,1.37],[-.5,1.445],[-.1,1.44],[.36,1.31],[1.05,.94]], cab:[-2.28,1.04], cw:[.78,.57], flat:[-1.16,.08], pil:[[-.34,.05]], cp:-1.62 },
  palisade:{ zF:1.455, zR:-1.515, R:.395, tr:.835, len:2.385, gc:.22, sq:.31, sh:.06, fy:[.30,1.09], ry:[.34,1.14], clad:1, rail:1, spo:1,
    top:[[-2.675,1.10],[-2.61,1.18],[-1.5,1.20],[-.3,1.19],[.6,1.18],[1.15,1.17],[1.9,1.15],[2.26,1.11],[2.385,1.05]],
    wid:[[-2.675,.89],[-2.54,.95],[-1.515,.98],[-.4,.965],[.4,.965],[1.455,.98],[2.1,.96],[2.29,.93],[2.385,.88]],
    roof:[[-2.65,1.16],[-2.56,1.44],[-2.42,1.68],[-2.2,1.75],[-1.2,1.80],[-.2,1.79],[.18,1.73],[.62,1.46],[1.03,1.13]], cab:[-2.64,1.02], cw:[.89,.75], flat:[-2.33,.16], pil:[[-.32,.05],[-1.28,.05],[-1.98,.09]], cp:-2.38 },
  grandeur:{ zF:1.42, zR:-1.475, R:.36, tr:.81, len:2.36, gc:.17, sq:.42, sh:.065, fy:[.24,.90], ry:[.30,1.07], flush:1,
    top:[[-2.675,1.0],[-2.59,1.09],[-2.1,1.12],[-1.4,1.10],[-.4,1.04],[.5,1.03],[1.05,1.01],[1.7,.95],[2.14,.88],[2.36,.78]],
    wid:[[-2.675,.81],[-2.52,.88],[-1.475,.94],[-.4,.92],[.4,.92],[1.42,.94],[2.0,.90],[2.22,.85],[2.36,.78]],
    roof:[[-2.28,1.09],[-1.85,1.25],[-1.3,1.40],[-.55,1.46],[-.1,1.455],[.36,1.33],[1.05,.98]], cab:[-2.26,1.04], cw:[.79,.59], flat:[-1.34,.08], pil:[[-.34,.05],[-1.36,.06]], cp:-1.66 }
};
const PAINTS = [['빨강',0xc9100f],['파랑',0x0b3fc4],['노랑',0xf2b200],['초록',0x0b7a3a],['하양',0xe9edf0],['검정',0x14161a],['주황',0xee5a07],['보라',0x5a1fb0],['고동',0x4b2212]];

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
function section(z, yb, ys, yt, wBase, wTop, bulge, ns, nt, sq){
  const half = [];
  for(let q = 0; q <= ns; q++){ const t = q/ns, y = lerp(yb, ys, t); half.push([lerp(wBase, wTop, t) + bulge*Math.sin(Math.PI*clamp((y-.18)/(ys-.18), 0, 1)), y, z]); }
  const wS = half[ns][0];
  for(let q = 1; q <= nt; q++){ const a = q/nt*Math.PI/2; half.push([wS*Math.pow(Math.max(0, Math.cos(a)), sq || .55), ys + (yt-ys)*Math.pow(Math.sin(a), .75), z]); }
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
    chrome:new THREE.MeshStandardMaterial({color:0xd8dde2, roughness:.12, metalness:1, side:THREE.DoubleSide}),
    gloss:new THREE.MeshPhysicalMaterial({color:0x07080a, roughness:.12, clearcoat:1}),
    rail:new THREE.MeshStandardMaterial({color:0x9aa0a6, roughness:.35, metalness:.8}),
  });
}
/* 차마다 다른 앞·뒤 얼굴과 옆 문 선을 그려요. 좌표는 m (x: 가운데가 0, y: 땅이 0) */
function faceTextures(type, S){
  const W = 1024, H = 564, mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const T = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t; };
  const pen = (c, glow, x0, w) => { const g = c.getContext('2d'), G = glow && glow.getContext('2d'); if(G){ G.fillStyle = '#000'; G.fillRect(0, 0, W, H); }
    for(const q of [g, G]) if(q){ q.setTransform(W/w, 0, 0, -H/1.1, -x0*W/w, H*1.2/1.1); q.lineJoin = 'round'; }
    const path = (q, p, m) => { q.beginPath(); p.forEach(([x, y], i) => i ? q.lineTo(x*m, y) : q.moveTo(x*m, y)); }, ms = both => both === false ? [1] : [1, -1];
    const P = { g,
      poly(p, col, both){ for(const m of ms(both)){ path(g, p, m); g.closePath(); g.fillStyle = col; g.fill(); if(G){ path(G, p, m); G.closePath(); G.fillStyle = '#000'; G.fill(); } } },
      lamp(p, col, glowCol, both){ for(const m of ms(both)) for(const [q, k] of [[g, col], [G, glowCol || col]]) if(q){ path(q, p, m); q.closePath(); q.fillStyle = k; q.fill(); } },
      line(p, col, w, both){ for(const m of ms(both)){ path(g, p, m); g.strokeStyle = col; g.lineWidth = w; g.stroke(); } },
      led(p, w, col, glowCol, both){ for(const m of ms(both)) for(const [q, k] of [[g, col], [G, glowCol || col]]) if(q){ path(q, p, m); q.strokeStyle = k; q.lineWidth = w; q.lineCap = 'butt'; q.stroke(); } },
      rect(x, y, w, h, col, both){ P.poly([[x,y],[x+w,y],[x+w,y+h],[x,y+h]], col, both); }, lrect(x, y, w, h, col, gc, both){ P.lamp([[x,y],[x+w,y],[x+w,y+h],[x,y+h]], col, gc, both); },
      circ(x, y, r, col, lw, glowCol){ for(const m of [1, -1]) for(const [q, k] of [[g, col], [G, glowCol || (lw ? col : '#000')]]) if(q){ q.beginPath(); q.arc(x*m, y, r, 0, 7); if(lw){ q.strokeStyle = k; q.lineWidth = lw; q.stroke(); } else { q.fillStyle = k; q.fill(); } } },
      clip(p, fn){ g.save(); g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); for(const [x, y] of p.slice().reverse()) g.lineTo(-x, y); g.closePath(); g.clip(); fn(); g.restore(); },
      text(s, x, y, h, col, gap){ g.save(); g.translate(x, y); g.scale(1, -1); g.scale(.01, .01); g.font = `800 ${h*100}px Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; const n = [...s]; n.forEach((ch, i) => g.fillText(ch, (i - (n.length-1)/2)*gap*100, 0)); g.restore(); } };
    return P; };
  const BK = '#0b0c0f', GL = '#15181d', SV = '#a9aeb4', WH = '#f6faff', RD = '#b3120f', RG = '#ff2014', DR = '#3c0606';
  const mesh = (P, area, sx, sy, col, w) => P.clip(area, () => { for(let r = 0, y = .2; y < 1.1; y += sy, r++) for(let x = -1; x < 1; x += sx){ const o = r % 2 ? sx/2 : 0; P.line([[x+o, y+sy], [x+o+sx/2, y], [x+o+sx, y+sy]], col, w, false); } });
  const plate = (P, y) => { P.rect(-.26, y, .52, .115, '#f3f4f2', false); P.line([[-.255,y+.004],[.255,y+.004],[.255,y+.111],[-.255,y+.111],[-.255,y+.004]], '#20242a', .006, false); P.text('GAME 07', 0, y + .056, .085, '#16181c', .062); };

  const cf = mk(), ef = mk(), cr = mk(), er = mk(), cs = mk(), F = pen(cf, ef, -1, 2), B = pen(cr, er, -1, 2);
  if(type === 'avante'){
    const gr = [[0,.655],[.50,.655],[.66,.60],[.74,.50],[.64,.33],[0,.33]]; F.poly(gr, BK); mesh(F, gr, .085, .045, '#3a3f47', .006); F.line([[.0,.655],[.5,.655],[.66,.60]], '#5b616a', .008);
    F.poly([[.44,.665],[.62,.72],[.90,.775],[.93,.70],[.70,.60]], GL); F.led([[.47,.672],[.63,.716],[.90,.762]], .016, WH); F.lrect(.62,.645,.07,.034, WH); F.lrect(.72,.668,.07,.034, WH);
    F.poly([[.76,.50],[.90,.56],[.86,.36],[.72,.34]], BK); F.poly([[0,.30],[.7,.31],[.62,.25],[0,.25]], '#1a1c20'); plate(F, .385);
    B.led([[-.80,.905],[.80,.905]], .026, RD, RG, false); B.lamp([[.55,.93],[.90,.985],[.90,.94],[.60,.89]], RD, RG); B.lamp([[.60,.90],[.90,.87],[.90,.83],[.56,.80],[.60,.84]], RD, RG); B.poly([[.62,.885],[.9,.925],[.9,.885]], DR);
    B.text('AVANTE', 0, .825, .05, '#6d747c', .072); B.poly([[0,.50],[.74,.50],[.84,.42],[.70,.30],[0,.30]], BK); plate(B, .60); B.line([[0,.755],[.5,.755],[.60,.80]], 'rgba(0,0,0,.35)', .006);
  } else if(type === 'santafe'){
    const gr = [[0,.985],[.56,.985],[.56,.80],[0,.80]]; F.poly(gr, BK); for(let y = .83; y < .98; y += .035) F.line([[-.56,y],[.56,y]], '#33383f', .007, false);
    F.rect(.54,.75,.36,.26, GL); F.led([[-.6,.885],[.6,.885]], .014, '#dfe8f4', '#8fa0b8', false); F.led([[.63,.775],[.63,.985]], .034, WH); F.led([[.82,.775],[.82,.985]], .034, WH); F.led([[.63,.885],[.82,.885]], .034, WH);
    F.text('SANTA FE', 0, 1.018, .032, '#c9ced4', .05); F.poly([[0,.66],[.66,.66],[.76,.56],[.76,.42],[0,.42]], BK); F.led([[-.0,.54],[.6,.54]], .02, '#4a5058', '#000'); F.led([[.46,.44],[.46,.64]], .03, '#4a5058', '#000'); F.poly([[0,.40],[.62,.40],[.52,.32],[0,.32]], SV); F.rect(.80,.42,.09,.10, BK); plate(F, .475);
    B.rect(.52,.60,.42,.20, '#26080a'); B.led([[-.6,.70],[.6,.70]], .02, RD, RG, false); B.led([[.60,.615],[.60,.785]], .032, RD, RG); B.led([[.80,.615],[.80,.785]], .032, RD, RG); B.led([[.60,.70],[.80,.70]], .032, RD, RG);
    B.text('SANTA FE', 0, .95, .06, '#e6e9ec', .095); B.poly([[0,.56],[.9,.56],[.9,.34],[0,.34]], BK); B.poly([[0,.42],[.55,.42],[.48,.35],[0,.35]], SV); plate(B, .44); B.line([[.86,1.12],[.86,.82],[.0,.82]], 'rgba(0,0,0,.4)', .007);
  } else if(type === 'tucson'){
    const gr = [[0,.86],[.40,.86],[.90,.935],[.93,.82],[.76,.63],[.56,.56],[0,.56]]; F.poly(gr, BK); mesh(F, gr, .13, .07, '#3d434b', .008);
    for(const p of [[[.50,.862],[.62,.88],[.60,.80]],[[.65,.885],[.77,.90],[.74,.805]],[[.80,.905],[.90,.92],[.87,.82]],[[.60,.775],[.71,.785],[.68,.69]],[[.74,.785],[.84,.795],[.79,.70]]]) F.lamp(p, WH, '#cfe0ff');
    F.poly([[.72,.58],[.90,.64],[.88,.40],[.74,.40]], GL); F.lrect(.77,.52,.08,.045, WH); F.lrect(.77,.445,.08,.045, WH); F.poly([[0,.51],[.60,.51],[.66,.38],[0,.38]], BK); F.poly([[0,.365],[.58,.365],[.48,.30],[0,.30]], SV); plate(F, .43);
    B.led([[-.84,.945],[.84,.945]], .024, RD, RG, false); for(const p of [[[.50,.93],[.64,.93],[.60,.70]],[[.70,.93],[.88,.93],[.78,.70]]]) B.lamp(p, RD, RG); B.poly([[.65,.93],[.69,.93],[.74,.74],[.63,.74]], DR);
    B.text('TUCSON', 0, .865, .055, '#e6e9ec', .085); B.poly([[0,.56],[.78,.56],[.92,.64],[.9,.34],[0,.34]], BK); mesh(B, [[0,.55],[.76,.55],[.8,.44],[0,.44]], .11, .055, '#33383f', .006); B.poly([[0,.42],[.6,.42],[.5,.34],[0,.34]], SV); plate(B, .60);
  } else if(type === 'creta'){
    F.rect(-.86,.90,1.72,.055, BK, false); F.led([[-.84,.928],[.84,.928]], .018, WH, '#dfeaff', false); F.led([[.80,.93],[.80,.80]], .026, WH); F.led([[.68,.90],[.68,.80]], .018, WH);
    const gr = [[0,.875],[.60,.875],[.56,.60],[0,.60]]; F.poly(gr, BK); mesh(F, gr, .10, .062, '#454b54', .010); F.line([[0,.60],[.56,.60],[.60,.875]], '#6a7078', .008);
    F.poly([[.62,.74],[.88,.76],[.88,.56],[.64,.54]], GL); F.lrect(.67,.60,.075,.09, WH); F.lrect(.77,.61,.075,.09, WH); F.poly([[0,.545],[.60,.52],[.68,.40],[0,.40]], '#1c1f24'); F.poly([[0,.385],[.66,.385],[.54,.30],[0,.30]], SV); plate(F, .43);
    B.rect(-.86,.945,1.72,.05, '#2a0708', false); B.led([[-.84,.97],[.84,.97]], .022, RD, RG, false); B.led([[.79,.97],[.79,.78]], .034, RD, RG); B.led([[.79,.85],[.60,.85]], .026, RD, RG); B.led([[.62,.97],[.62,.85]], .022, RD, RG);
    B.text('CRETA', 0, .885, .06, '#e6e9ec', .10); B.poly([[0,.56],[.9,.60],[.9,.34],[0,.34]], BK); B.poly([[0,.44],[.6,.44],[.5,.35],[0,.35]], SV); plate(B, .63);
  } else if(type === 'ioniq5'){
    F.poly([[0,.80],[.90,.80],[.92,.64],[0,.64]], BK); for(const x of [.47, .68]){ F.lrect(x,.665,.17,.11, WH); F.rect(x+.028,.69,.114,.06, GL); F.lrect(x+.06,.705,.05,.03, WH); } F.led([[-.42,.785],[.42,.785]], .008, '#cfd9e6', '#5b6878', false);
    F.poly([[0,.60],[.52,.60],[.80,.42],[.70,.33],[0,.33]], '#1a1d21'); F.line([[0,.60],[.52,.60],[.84,.40]], SV, .014); for(let x = -.6; x <= .61; x += .1) F.rect(x-.03,.345,.06,.025, '#5a6067', false); plate(F, .43);
    B.rect(-.9,.80,1.8,.16, '#0d0e11', false); for(let r = 0; r < 2; r++) for(let k = 0; k < 7; k++) B.lrect(.42 + k*.066, .825 + r*.062, .05, .046, RD, RG); for(let k = -6; k <= 6; k++) B.rect(k*.062-.02,.87,.04,.02, '#2b2e34', false);
    B.text('IONIQ 5', 0, .745, .05, '#6d747c', .072); B.poly([[0,.50],[.80,.50],[.88,.42],[.80,.32],[0,.32]], '#1a1d21'); for(let x = -.6; x <= .61; x += .1) B.rect(x-.03,.36,.06,.04, '#5a6067', false); plate(B, .56);
  } else if(type === 'sonata'){
    F.poly([[0,.60],[.58,.60],[.92,.70],[.90,.42],[.66,.33],[0,.33]], BK); mesh(F, [[0,.57],[.55,.57],[.62,.36],[0,.36]], .12, .06, '#30353c', .006); F.rect(-.93,.715,1.86,.05, GL, false); F.led([[-.92,.742],[.92,.742]], .020, WH, '#e4edff', false);
    F.poly([[.64,.60],[.90,.67],[.88,.52],[.68,.47]], GL); F.lrect(.69,.535,.075,.045, WH); F.lrect(.79,.56,.075,.045, WH); F.line([[0,.33],[.66,.33],[.90,.42]], SV, .010); plate(F, .40);
    B.rect(-.9,.885,1.8,.06, '#250608', false); B.led([[-.86,.915],[.86,.915]], .026, RD, RG, false); B.led([[.66,.985],[.66,.80]], .030, RD, RG); B.led([[.86,1.0],[.86,.80]], .034, RD, RG); B.text('SONATA', 0, .83, .05, '#6d747c', .078);
    B.poly([[0,.50],[.72,.50],[.88,.44],[.74,.30],[0,.30]], BK); B.line([[0,.36],[.66,.36],[.80,.42]], SV, .012); plate(B, .60);
  } else if(type === 'grandeur'){
    F.rect(-.95,.795,1.9,.045, GL, false); F.led([[-.93,.818],[.93,.818]], .020, WH, '#e4edff', false); const gr = [[0,.755],[.58,.755],[.90,.72],[.86,.48],[.62,.34],[0,.34]]; F.poly(gr, BK); mesh(F, gr, .075, .052, '#5a626c', .008);
    F.poly([[.64,.68],[.88,.67],[.85,.50],[.66,.50]], GL); F.lrect(.68,.59,.07,.06, WH); F.lrect(.77,.59,.07,.06, WH); F.led([[.68,.545],[.84,.545]], .012, '#ffcf80', '#000'); F.line([[0,.34],[.62,.34],[.86,.48],[.90,.72]], SV, .009); plate(F, .42);
    B.rect(-.9,.925,1.8,.042, '#250608', false); B.led([[-.88,.946],[.88,.946]], .020, RD, RG, false); B.text('GRANDEUR', 0, .87, .05, '#b9bfc6', .078); B.poly([[0,.48],[.80,.48],[.86,.42],[.78,.30],[0,.30]], '#17191d'); B.lrect(.60,.40,.22,.026, RD, RG); B.line([[0,.34],[.74,.34]], SV, .016); plate(B, .60); B.line([[0,.74],[.86,.76]], 'rgba(0,0,0,.35)', .006);
  } else if(type === 'palisade'){
    const gr = [[0,1.0],[.66,1.0],[.66,.62],[.56,.56],[0,.56]]; F.poly(gr, BK); for(let y = .60; y < .99; y += .062) for(let x = -.62; x < .62; x += .125) F.rect(x, y, .10, .034, '#6c737b', false); F.line([[0,1.005],[.665,1.005],[.665,.62]], '#cfd4d9', .014);
    F.rect(.70,.56,.24,.48, GL); F.led([[.90,.58],[.90,1.03]], .032, WH); F.led([[.73,.80],[.73,1.03]], .024, WH); F.lrect(.765,.70,.095,.06, WH); F.lrect(.765,.60,.095,.06, WH); F.led([[-.66,1.032],[.66,1.032]], .012, '#dfe8f4', '#7f8fa6', false);
    F.poly([[0,.52],[.72,.52],[.80,.42],[0,.42]], BK); F.poly([[0,.40],[.66,.40],[.56,.32],[0,.32]], SV); plate(F, .435);
    B.rect(.76,.62,.20,.50, '#26080a'); B.led([[.90,.64],[.90,1.10]], .034, RD, RG); B.led([[.80,.64],[.80,1.10]], .024, RD, RG); B.text('PALISADE', 0, .97, .06, '#e6e9ec', .10); B.line([[0,.86],[.74,.86]], 'rgba(0,0,0,.4)', .007);
    B.poly([[0,.58],[.95,.58],[.95,.34],[0,.34]], BK); B.poly([[0,.44],[.62,.44],[.54,.35],[0,.35]], SV); plate(B, .68);
  } else {
    F.rect(-.70,.845,1.40,.05, BK, false); F.lrect(.50,.855,.20,.03, WH, '#ffe2b0'); const gr = [[0,.72],[.50,.72],[.44,.42],[0,.42]]; F.poly(gr, BK); mesh(F, gr, .09, .07, '#4a5058', .009);
    F.circ(.575,.60,.135, BK); F.circ(.575,.60,.108, WH, .026); F.circ(.575,.60,.055, '#eaf2ff', 0, '#eaf2ff'); F.poly([[0,.40],[.56,.40],[.46,.29],[0,.29]], SV); F.text('CASPER', 0, .795, .035, '#30343a', .06); plate(F, .47);
    B.rect(-.70,.90,1.40,.055, '#1a0607', false); for(const x of [.44,.54,.64]) B.lamp([[x-.045,.907],[x+.045,.907],[x,.948]], RD, RG); B.text('CASPER', 0, .82, .06, '#e6e9ec', .095); B.poly([[0,.62],[.72,.62],[.72,.32],[0,.32]], BK); B.circ(.55,.50,.10, '#26080a'); B.circ(.55,.50,.078, RD, .028, RG); B.circ(.55,.50,.035, '#ffb27a', 0, '#7a2a10'); B.poly([[0,.40],[.40,.40],[.34,.33],[0,.33]], SV); plate(B, .64);
  }
  /* 옆: 문 틈, 손잡이, 빛 받는 주름 */
  const L = S.len - S.top[0][0], D = pen(cs, null, 0, L), z = q => S.len - q, top = curve(S.top), bp = S.pil[0][0], ln = 'rgba(0,0,0,.62)', fz = S.zF - S.R - .13, rz = S.zR + S.R + .02, c = S.pil[1] ? S.pil[1][0] : S.cp + .12, bt = S.gc + .10, md = (S.gc + top(0))/2 + .04;
  D.line([[z(fz), top(fz)], [z(fz-.03), md], [z(fz-.02), bt], [z(rz+.08), bt], [z(rz-.02), .52], [z(c-.12), .80], [z(c-.10), top(c)]], ln, .009, false); D.line([[z(bp), top(bp)], [z(bp-.01), bt]], ln, .009, false);
  const hy = top(-.4) - (S.clad ? .15 : .13); for(const q of [bp + .20, c + .06]){ D.rect(z(q), hy, .19, .028, 'rgba(0,0,0,.45)', false); D.rect(z(q) + .008, hy + .010, .175, .016, S.ev || S.flush ? 'rgba(255,255,255,.18)' : '#c4c9cf', false); }
  const lo = 'rgba(0,0,0,.20)', hi = 'rgba(255,255,255,.16)';
  if(type === 'avante'){ D.poly([[z(1.0),.80],[z(-1.2),.50],[z(-1.0),.42],[z(.4),.40]], lo, false); D.line([[z(1.0),.80],[z(-1.2),.50]], hi, .014, false); D.line([[z(-.1),.62],[z(-1.9),.95]], hi, .014, false); }
  else if(type === 'sonata'){ D.poly([[z(fz),.66],[z(rz),.72],[z(rz),.52],[z(fz),.46]], 'rgba(0,0,0,.09)', false); D.line([[z(1.0),.84],[z(-.6),.86],[z(-2.1),.97]], hi, .014, false); D.line([[z(fz),.66],[z(rz),.72]], hi, .012, false); }
  else if(type === 'grandeur'){ D.line([[z(1.0),.86],[z(-2.2),.93]], hi, .014, false); D.poly([[z(fz),.50],[z(rz),.50],[z(rz),.42],[z(fz),.42]], lo, false); D.rect(z(fz-.1), .40, fz - rz - .2, .018, '#c4c9cf', false); }
  else if(type === 'ioniq5'){ D.poly([[z(.95),.42],[z(-.98),.80],[z(-.98),.42]], lo, false); D.line([[z(.95),.42],[z(-.98),.80]], hi, .016, false); }
  else if(type === 'tucson'){ D.poly([[z(.95),.92],[z(-1.0),.66],[z(-.9),.50],[z(.8),.50]], lo, false); D.line([[z(.95),.92],[z(-1.0),.66]], hi, .014, false); }
  else D.poly([[z(fz),md],[z(rz),md],[z(rz),md-.16],[z(fz),md-.16]], 'rgba(0,0,0,.12)', false), D.line([[z(fz),md],[z(rz),md]], hi, .012, false);
  if(S.clad) D.rect(z(fz-.15), S.gc + .13, fz - rz - .25, .022, SV, false);
  const o = {transparent:true, polygonOffset:true, polygonOffsetFactor:-2};
  return {frontMat:new THREE.MeshStandardMaterial({map:T(cf), emissiveMap:T(ef), emissive:0xffffff, emissiveIntensity:.75, roughness:.25, ...o}), rear:T(cr), rearGlow:T(er), sideMat:new THREE.MeshStandardMaterial({map:T(cs), roughness:.4, ...o})};
}
/* 차체 껍질: 한 차종은 한 번만 계산해서 같이 써요 */
const shellCache = {};
function carShell(type){
  if(shellCache[type]) return shellCache[type];
  const S = SHAPES[type], top = curve(S.top), wid = curve(S.wid), roof = curve(S.roof), z0 = S.top[0][0], z1 = S.len, Ra = S.R + .06, ay = S.R;
  const bottom = z => { let yb = S.gc + .07*smooth(z1-.45, z1, z) + .10*smooth(z0+.5, z0, z); for(const c of [S.zF, S.zR]){ const q = Math.abs(z - c); if(q < Ra) yb = Math.max(yb, ay + Math.sqrt(Ra*Ra - q*q)); } return yb; };
  const cut = z => { let fl = 0; for(const c of [S.zF, S.zR]) fl = Math.max(fl, 1 - smooth(Ra*.8, Ra*1.5, Math.abs(z - c))); const yt = top(z), w = wid(z), ys = yt - S.sh; return section(z, Math.min(bottom(z), ys-.02), ys, yt, w - .045 + fl*.035, w - .06 + fl*.012, .045, 9, 9, S.sq); };
  const zs = []; for(let i = 0; i <= 64; i++) zs.push(lerp(z0, z1, i/64)); for(const q of [.02,.045,.08]) zs.push(z0+q, z1-q);
  for(const c of [S.zF, S.zR]) for(let a = 0; a <= 16; a++) zs.push(c - Ra*Math.cos(a/16*Math.PI));
  zs.sort((a, b) => a - b); const st = zs.filter((z, i) => !i || z - zs[i-1] > .004), rows = st.map(cut);
  const cap = (r, z) => { const cy = (r[0][1] + r[18][1])/2; return [.9, .55, 0].map(s => r.map(p => [p[0]*s, cy + (p[1]-cy)*s, z + (z > 0 ? 1 : -1)*(1-s)*.035])); };
  const all = [...cap(rows[0], z0).reverse(), ...rows, ...cap(rows[rows.length-1], z1)].map(r => [...r, r[0]]), nj = rows[0].length;      // 바닥까지 막아서 닫힌 상자로
  const geo = gridGeo(all, (i, j) => i < 3 || i > all.length - 5 ? 0 : j === nj - 1 || S.clad && Math.min(j, nj - 2 - j) < 2 ? 1 : 0);
  /* 표면 위의 점 찾기 → 램프·그릴·문 그림을 차체 굴곡에 딱 붙여요 */
  const xAt = (r, y) => { if(y <= r[0][1]) return r[0][0]; for(let k = 1; k <= 18; k++) if(y <= r[k][1]) return lerp(r[k-1][0], r[k][0], (y - r[k-1][1])/Math.max(1e-6, r[k][1] - r[k-1][1])); return -1; };
  const patch = (nx, ny, at) => { const pos = [], uv = [], idx = []; for(let b = 0; b <= ny; b++) for(let a = 0; a <= nx; a++){ const q = at(a/nx, b/ny); pos.push(q[0], q[1], q[2]); uv.push(q[3], q[4]); }
    for(let b = 0; b < ny; b++) for(let a = 0; a < nx; a++){ const p = b*(nx+1)+a; idx.push(p, p+1, p+nx+1, p+1, p+nx+2, p+nx+1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const face = dir => { const end = dir > 0 ? z1 : z0, lim = dir > 0 ? S.zF + Ra + .03 : S.zR - Ra - .03, [y0, y1] = dir > 0 ? S.fy : S.ry, cuts = []; for(let k = 0; k <= 60; k++) cuts.push(cut(lerp(end, lim, k/60)));
    const e = cuts[0], cy = (e[0][1] + e[18][1])/2;
    return patch(56, 26, (a, b) => { let x = lerp(-1, 1, a)*dir, y = lerp(y0, y1, b), z; const X = Math.abs(x); let m = -1; for(const c of cuts) m = Math.max(m, xAt(c, y)); let ax = Math.min(X, m - .004), k = 0; while(k < 60 && xAt(cuts[k], y) < ax) k++;
      if(k === 0){ let lo = 0, hi = 1; for(let q = 0; q < 12; q++){ const s = (lo+hi)/2, yy = cy + (y-cy)/s; (yy < e[18][1] && yy > e[0][1] && ax/s <= xAt(e, yy)) ? hi = s : lo = s; } z = end + dir*(1-hi)*.035; }
      else { const p = xAt(cuts[k-1], y), q = xAt(cuts[k], y), t = q > p ? clamp((ax - p)/(q - p), 0, 1) : 1; z = lerp(end, lim, (k - 1 + t)/60); }
      ax += .003; x = Math.sign(x)*ax; return [x, y, z + dir*.007, (x*dir + 1)/2, (y - .1)/1.1]; }); };
  const side = s => { const a0 = z0 + .10, a1 = z1 - .10; return patch(110, 14, (a, b) => { const z = s > 0 ? lerp(a1, a0, a) : lerp(a0, a1, a), r = cut(z), y = lerp(r[0][1] + .012, r[9][1], b); return [s*(xAt(r, y) + .004), y, z, (z1 - z)/(z1 - z0), (y - .1)/1.1]; }); };
  /* 유리창과 지붕 */
  const cz = []; for(let i = 0; i <= 44; i++) cz.push(lerp(S.cab[0], S.cab[1], i/44)); for(let i = 1; i < 10; i++) cz.push(S.cab[0] + i*.031 + .004); for(const [p, w] of S.pil) cz.push(p - w, p + w); cz.push(S.flat[0], S.flat[1], S.cp); cz.sort((a, b) => a - b);
  const cs = cz.filter((z, i) => !i || z - cz[i-1] > .003), crow = cs.map(z => { const base = top(z) - .06, r = Math.max(roof(z), base + .01), ys = Math.max(base + .004, r - .06), t = clamp((r - base)/.46, 0, 1), end = smooth(S.cab[1], S.cab[1]-.4, z)*.10 + .90; return section(z, base, ys, r, S.cw[0]*end, lerp(S.cw[0], S.cw[1], t)*end, .012, 6, 9, S.sq + .05); });
  const cab = gridGeo(crow, (i, j) => { const z = (cs[i] + cs[i+1])/2, J = Math.min(j, 29 - j);
    if(J >= 6 && z > S.flat[0] && z < S.flat[1]) return 1; if(J === 5 || J === 6) return z < S.flat[1] + .05 ? 1 : 2; if(J < 5 && z < S.cp) return 1; if(J < 5 && S.pil.some(p => Math.abs(z - p[0]) < p[1])) return 2; return 0; });
  return shellCache[type] = {S, top, wid, roof, z0, z1, Ra, ay, geo, cab, front:face(1), rear:face(-1), sides:[side(1), side(-1)], tex:faceTextures(type, S)};
}
function makeCar(type, color){
  const C = carShell(type), {S, top, wid, roof, z0, z1, Ra, ay} = C, M = sharedMats(), root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const paint = new THREE.MeshPhysicalMaterial({color, metalness:.35, roughness:.3, clearcoat:1, clearcoatRoughness:.03, envMapIntensity:1.1});
  const mesh = (g, m, cast) => { const o = new THREE.Mesh(g, m); o.castShadow = !!cast; body.add(o); return o; };
  mesh(C.geo, [paint, M.dark], true); mesh(C.cab, [M.glass, paint, M.gloss], true);
  const tail = new THREE.MeshStandardMaterial({map:C.tex.rear, emissiveMap:C.tex.rearGlow, emissive:0xffffff, emissiveIntensity:.35, roughness:.25, transparent:true, polygonOffset:true, polygonOffsetFactor:-2});
  mesh(C.front, C.tex.frontMat); mesh(C.rear, tail); for(const g of C.sides) mesh(g, C.tex.sideMat);

  /* 바닥과 바퀴집 */
  for(const c of [S.zF, S.zR]) for(const s of [1, -1]){ const w = new THREE.Mesh(new THREE.CylinderGeometry(Ra+.015, Ra+.015, .34, 28), M.well); w.rotation.z = Math.PI/2; w.position.set(s*(S.tr - .16), ay, c); body.add(w); }
  for(const s of [1, -1]){
    const mz = S.cab[1] - .44, mx = S.cw[0] + .16, my = top(mz) + .10, mir = mesh(new THREE.SphereGeometry(1, 16, 12), paint, true); mir.scale.set(.115, .075, .07); mir.position.set(s*mx, my, mz);
    const gl = box(M.glass, .16, .09, .01, s*mx, my, mz - .062); body.add(gl, box(M.dark, .16, .03, .05, s*(S.cw[0] + .06), my - .05, mz));
    body.add(box(M.dark, .05, .06, S.zF - S.zR - Ra*2 - .06, s*(wid(0) - .06), S.gc, (S.zF+S.zR)/2));
    if(S.rail){ const a = S.flat[0] + .15, b = S.flat[1] - .12, n = 8; for(let q = 0; q < n; q++){ const u = lerp(a, b, q/n), v = lerp(a, b, (q+1)/n), yu = roof(u), yv = roof(v), r = box(M.rail, .035, .03, v - u + .01, s*(S.cw[1] - .03), (yu+yv)/2 + .012, (u+v)/2); r.rotation.x = -Math.atan2(yv - yu, v - u); body.add(r); } }
    if(!S.ev && type !== 'casper'){ const ex = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .12, 16, 1, true), M.chrome); ex.rotation.x = Math.PI/2; ex.position.set(s*.5, S.gc + .10, z0 + .02); body.add(ex); }
  }
  if(S.spo){ const z = S.flat[0], w = box(paint, S.cw[1]*1.72, .035, .26, 0, roof(z) + .004, z - .06); w.rotation.x = -.10; w.castShadow = true; body.add(w); }
  { const z = S.flat[0] + .22, f = box(paint, .035, .07, .17, 0, roof(z) + .025, z); f.rotation.x = .35; body.add(f); }

  /* 바퀴 4개: 핸들 방향(steer) → 굴러가기(spin) */
  const wheels = [[S.zF, 1], [S.zF, -1], [S.zR, 1], [S.zR, -1]].map(([z, s]) => {
    const g = new THREE.Group(), spin = new THREE.Group(), W = wheelGeo, sc = S.R/.342; g.position.set(s*S.tr, S.R, z); g.add(spin);
    const t = new THREE.Mesh(W.tire, M.rubber); t.castShadow = true; const bk = new THREE.Mesh(W.back, M.well); bk.castShadow = true; spin.add(t, bk);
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
