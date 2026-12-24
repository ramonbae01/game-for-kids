/* ---------- 차 만들기 / 화면에 옮기기 ---------- */
const NAMES = ['번개','토끼','호랑이','거북이','독수리','다람쥐'];
let cars = [], me = null, mode = 'menu', raceT = 0, countT = 0, trial = false, camMode = 0, shake = 0, autoT = 0, finishN = 0;
function addCar(type, color, num, name){
  const c = new Car(type), mdl = makeCar(type, PAINTS[color][1]), U = mdl.userData, pivot = new THREE.Group();
  mdl.add(pivot); pivot.position.y = c.spec.cg; pivot.add(U.body); U.body.position.y = -c.spec.cg; U.pivot = pivot; scene.add(mdl);
  Object.assign(c, {mdl, name, color, prog:0, lap:0, lapT:0, laps:[], best:null, done:null, stuck:0, off:0, skill:.8}); cars.push(c); return c;
}
/* 다 쓴 차는 메모리에서 지워요 (차종끼리 같이 쓰는 껍질과 바퀴는 남겨요) */
const KEEP = new Set(Object.values(wheelGeo));
function removeCar(c){ scene.remove(c.mdl); const U = c.mdl.userData; U.paint.dispose(); U.tail.dispose(); c.mdl.traverse(o => { if(o.isSprite){ o.material.map.dispose(); o.material.dispose(); } else if(o.isMesh && /^(Box|Sphere|Cylinder)/.test(o.geometry.type) && !KEEP.has(o.geometry)) o.geometry.dispose(); }); }
function clearCars(){ for(const c of cars) removeCar(c); cars = []; me = null; }
function putOnGrid(c, slot){ const [i, d] = world.grid[slot]; c.place(i, d); c.prog = i; for(let q = 0; q < 240; q++) c.step(1/240); c.vx = c.vz = 0; for(const w of c.w) w.pk = null; }
const qv = new THREE.Vector3();
function syncCar(c, dt){
  const m = c.mdl, U = m.userData, S = c.spec, base = c.y - S.cg, stat = S.m*G9/4/S.k; m.position.set(c.x, base, c.z); m.rotation.y = c.yaw;
  U.pivot.rotation.set(-c.pitch, 0, c.roll);
  // 바퀴는 땅에 붙어 있고 차체만 흔들려요 (눈에 잘 보이게 조금 더 크게)
  let gl = 0, gp = 0; c.w.forEach((w, n) => { gl += w.y*(n%2 ? -1 : 1)/(4*S.tw); gp += w.y*(n<2 ? 1 : -1)/(2*(S.a+S.b)); });
  if(!c.air){ U.pivot.rotation.x = -(gp + (c.pitch-gp)*1.7); U.pivot.rotation.z = gl + (c.roll-gl)*1.7; }
  c.w.forEach((w, n) => { const g = U.wheels[n], cor = base + c.pitch*w.fx + c.roll*w.ly; g.g.position.y = Math.max(w.y, cor - stat - .02) - base + U.S.R; g.g.rotation.y = n < 2 ? c.steer : 0; g.spin.rotation.x = w.spin; });
  U.tail.emissiveIntensity = c.input.brake > .1 ? 2.6 : .35;
  const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
  if(dt) c.w.forEach((w, n) => {
    const x = c.x + fx*w.fx + fz*w.ly, z = c.z + fz*w.fx - fx*w.ly, dirt = w.surf === 2, a = w.load > 0 ? (dirt ? clamp(c.speed/22, 0, .55) : w.slide) : 0;
    skid(w, x, w.y, z, fz, -fx, a, dirt);
    if(w.load > 0 && Math.random() < dt*(dirt ? c.speed*.9 : w.slide*34)) puff(x, w.y+.18, z, c.vx*.25 + (Math.random()-.5)*1.5, .7 + Math.random()*.8, c.vz*.25 + (Math.random()-.5)*1.5, dirt ? .5 : .75, dirt ? .30 : .26*Math.max(.3, w.slide), dirt ? 1 : 0, .6 + Math.random()*.7);
  });
  if(c.hit > 1.5){ const p = c.hit; for(let q = 0; q < Math.min(18, p*2.4); q++) puff(c.x + (Math.random()-.5)*2.4, c.y + (Math.random()-.3)*.5, c.z + (Math.random()-.5)*2.4, c.vx*.5 + (Math.random()-.5)*7, 1 + Math.random()*3.5, c.vz*.5 + (Math.random()-.5)*7, .07, 1, 2, .3 + Math.random()*.4);
    if(c === me){ crash(p); shake = Math.min(.5, p*.05); if(navigator.vibrate) try{ navigator.vibrate(Math.min(120, p*14)); }catch(e){} } else if(me && Math.hypot(c.x-me.x, c.z-me.z) < 30) crash(p*.4); }
  c.hit = 0;
}

