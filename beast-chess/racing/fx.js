/* ---------- 타이어 자국 ---------- */
const SK = 2200, skP = new Float32Array(SK*12), skC = new Float32Array(SK*16), skG = new THREE.BufferGeometry(); let skI = 0, skDirty = false;
{ const ix = new Uint16Array(SK*6); for(let i = 0; i < SK; i++) ix.set([i*4, i*4+2, i*4+1, i*4+1, i*4+2, i*4+3], i*6);
  skG.setIndex(new THREE.BufferAttribute(ix, 1)); skG.setAttribute('position', new THREE.BufferAttribute(skP, 3)); skG.setAttribute('color', new THREE.BufferAttribute(skC, 4));
  const m = new THREE.Mesh(skG, new THREE.MeshBasicMaterial({vertexColors:true, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-4, polygonOffsetUnits:-4, side:THREE.DoubleSide})); m.frustumCulled = false; m.renderOrder = 1; scene.add(m); }
function skid(w, x, y, z, rx, rz, a, dirt){
  if(w.pk && Math.hypot(x - w.pk[0], z - w.pk[2]) < .28) return;
  if(a > .06 && w.pk && w.pa > 0 && Math.hypot(x - w.pk[0], z - w.pk[2]) < 3){
    const o = w.pk, i = skI++ % SK, h = .11; skP.set([o[0]+o[3]*h, o[1]+.02, o[2]+o[4]*h, o[0]-o[3]*h, o[1]+.02, o[2]-o[4]*h, x+rx*h, y+.02, z+rz*h, x-rx*h, y+.02, z-rz*h], i*12);
    const c = dirt ? [.10,.065,.03] : [.012,.012,.013]; for(let q = 0; q < 4; q++) skC.set([c[0], c[1], c[2], (q < 2 ? w.pa : a) * .62], i*16 + q*4); skDirty = true;
  }
  w.pk = [x, y, z, rx, rz]; w.pa = a > .06 ? a : 0;
}
/* ---------- 연기와 흙먼지 ---------- */
const PN = 260, pP = new Float32Array(PN*3), pA = new Float32Array(PN*4), pV = [], pG = new THREE.BufferGeometry(); let pI = 0;
for(let i = 0; i < PN; i++) pV.push({l:0, m:1, x:0, y:0, z:0, s:1, a:0, k:0});
pG.setAttribute('position', new THREE.BufferAttribute(pP, 3)); pG.setAttribute('dat', new THREE.BufferAttribute(pA, 4));
const pM = new THREE.ShaderMaterial({transparent:true, depthWrite:false, uniforms:{h:{value:800}},
  vertexShader:'attribute vec4 dat; varying vec4 v; uniform float h; void main(){ v = dat; vec4 p = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*p; gl_PointSize = min(dat.x*h/max(.5,-p.z), 420.); }',
  fragmentShader:'precision mediump float; varying vec4 v; void main(){ vec2 q = gl_PointCoord-.5; float r = length(q), n = .5+.5*sin(q.x*19.+v.w*40.)*sin(q.y*17.+v.w*23.); float a = smoothstep(.5,.05,r)*v.y*(.72+.28*n); if(v.z > 1.5) a = step(r,.3)*v.y; vec3 c = v.z > 1.5 ? vec3(1.,.72,.25) : mix(vec3(.80,.82,.85), vec3(.45,.36,.22), v.z); gl_FragColor = vec4(c,a); }'});
const pts = new THREE.Points(pG, pM); pts.frustumCulled = false; pts.renderOrder = 3; scene.add(pts);
function puff(x, y, z, vx, vy, vz, size, a, kind, life){ Object.assign(pV[pI++ % PN], {l:life, m:life, px:x, py:y, pz:z, x:vx, y:vy, z:vz, s:size, a, k:kind, r:Math.random()}); }
function particles(dt){
  for(let i = 0; i < PN; i++){ const p = pV[i]; if(p.l <= 0){ pA[i*4+1] = 0; continue; } p.l -= dt; const t = 1 - p.l/p.m;
    if(p.k === 2) p.y -= 9*dt; else { const q = Math.exp(-dt*1.8); p.x *= q; p.y *= q; p.z *= q; }
    p.px += p.x*dt; p.py += p.y*dt; p.pz += p.z*dt; pP.set([p.px, p.py, p.pz], i*3); pA.set([p.k === 2 ? p.s : p.s*(1 + t*3.2), p.a*Math.max(0, 1-t)*(p.k === 2 ? 1 : Math.min(1, t*9)), p.k, p.r], i*4); }
  pG.attributes.position.needsUpdate = pG.attributes.dat.needsUpdate = true;
}

