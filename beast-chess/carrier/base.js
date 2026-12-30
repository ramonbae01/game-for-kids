/* =========================================================
   ⚓ 항공모함 F/A-18C — 기본 도구, 단위, 압축 풀기
   축: x 오른쪽(우현), y 위, -z 앞(함수). 배는 늘 원점에 있고 바다가 뒤로 흘러요(그래서 배 가까이에서 아주 정밀해요).
   ========================================================= */
const $ = id => document.getElementById(id), PI = Math.PI, D = PI/180, KT = .514444, FT = .3048, NM = 1852, LB = .45359237, G0 = 9.80665;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a)*t, sat = x => clamp(x, 0, 1), smooth = (a, b, x) => { const t = sat((x - a)/(b - a)); return t*t*(3 - 2*t); };
const V = (x, y, z) => new THREE.Vector3(x || 0, y || 0, z || 0), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), damp = (a, b, k, dt) => a + (b - a)*(1 - Math.exp(-k*dt));
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0)/4294967296; };
const tab = (T, x) => { if(x <= T[0][0]) return T[0][1]; for(let i = 1; i < T.length; i++) if(x <= T[i][0]){ const [a, p] = T[i-1], [b, q] = T[i]; return lerp(p, q, (x - a)/(b - a)); } return T[T.length-1][1]; };
const b64 = s => { s = atob(s); const u = new Uint8Array(s.length); for(let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); return u; };
/* 작은 gzip 풀개 (오래된 브라우저에서도 되게 직접) */
function gunzip(u){
  let p = 10; const fl = u[3]; if(fl & 4) p += 2 + u[p] + u[p+1]*256; if(fl & 8){ while(u[p++]); } if(fl & 16){ while(u[p++]); } if(fl & 2) p += 2;
  const n = u.length, size = u[n-4] | u[n-3] << 8 | u[n-2] << 16 | u[n-1] << 24, out = new Uint8Array(size); let o = 0, bit = 0, buf = 0;
  const bits = c => { while(bit < c){ buf |= u[p++] << bit; bit += 8; } const v = buf & (1 << c) - 1; buf >>>= c; bit -= c; return v; };
  const tree = L => { const cnt = new Uint16Array(16), off = new Uint16Array(16), sym = new Uint16Array(L.length); for(const l of L) cnt[l]++; cnt[0] = 0; for(let i = 1; i < 16; i++) off[i] = off[i-1] + cnt[i-1]; for(let i = 0; i < L.length; i++) if(L[i]) sym[off[L[i]]++] = i; return [cnt, sym]; };
  const dec = ([cnt, sym]) => { let c = 0, f = 0, i = 0; for(let l = 1; l < 16; l++){ if(!bit){ buf = u[p++]; bit = 8; } c |= buf & 1; buf >>>= 1; bit--; const k = cnt[l]; if(c - f < k) return sym[i + c - f]; i += k; f = f + k << 1; c <<= 1; } return -1; };
  const LB_ = [3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258], LE = [0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0], DB = [1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577], DE = [0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
  let fin = 0, fixed; while(!fin){ fin = bits(1); const t = bits(2); if(t === 0){ bit = buf = 0; const l = u[p] | u[p+1] << 8; p += 4; out.set(u.subarray(p, p + l), o); p += l; o += l; continue; }
    let lt, dt; if(t === 1){ if(!fixed){ const a = new Uint8Array(288).fill(8, 0, 144).fill(9, 144, 256).fill(7, 256, 280).fill(8, 280); fixed = [tree(a), tree(new Uint8Array(30).fill(5))]; } [lt, dt] = fixed; }
    else { const hl = bits(5) + 257, hd = bits(5) + 1, hc = bits(4) + 4, cl = new Uint8Array(19), Z = [16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15]; for(let i = 0; i < hc; i++) cl[Z[i]] = bits(3); const ct = tree(cl), L = new Uint8Array(hl + hd); let i = 0; while(i < hl + hd){ const s = dec(ct); if(s < 16) L[i++] = s; else { let r, v = 0; if(s === 16){ v = L[i-1]; r = 3 + bits(2); } else r = s === 17 ? 3 + bits(3) : 11 + bits(7); while(r--) L[i++] = v; } } lt = tree(L.subarray(0, hl)); dt = tree(L.subarray(hl)); }
    for(;;){ const s = dec(lt); if(s < 256) out[o++] = s; else if(s === 256) break; else { const l = LB_[s-257] + bits(LE[s-257]), d = dec(dt), q = DB[d] + bits(DE[d]); for(let i = 0; i < l; i++, o++) out[o] = out[o-q]; } } }
  return out;
}
/* 값·무늬 잡음 (CPU) */
const h2 = (x, y) => { const s = Math.sin(x*127.1 + y*311.7)*43758.5453; return s - Math.floor(s); };
const n2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f*f*(3-2*f); g = g*g*(3-2*g); return lerp(lerp(h2(i, j), h2(i+1, j), f), lerp(h2(i, j+1), h2(i+1, j+1), f), g); };
const fb2 = (x, y) => n2(x, y)*.5 + n2(x*2.1+7, y*2.1+7)*.28 + n2(x*4.3+19, y*4.3+19)*.15 + n2(x*8.9+3, y*8.9+3)*.07;
/* 여러 조각을 한 덩어리로 (색 포함) */
function mergeG(list){ let nv = 0, ni = 0; for(const g of list){ nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const names = ['position', 'normal', 'uv', 'color'].filter(k => list.some(g => g.attributes[k])), S = {position:3, normal:3, uv:2, color:3}, out = new THREE.BufferGeometry(), A = {}; for(const k of names) A[k] = new Float32Array(nv*S[k]).fill(k === 'color' ? 1 : 0); const I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, q = 0;
  for(const g of list){ const c = g.attributes.position.count; for(const k of names) if(g.attributes[k]) A[k].set(g.attributes[k].array.subarray ? g.attributes[k].array : Float32Array.from(g.attributes[k].array), v*S[k]); if(g.index) for(let i = 0; i < g.index.count; i++) I[q++] = g.index.array[i] + v; else for(let i = 0; i < c; i++) I[q++] = v + i; v += c; }
  for(const k of names) out.setAttribute(k, new THREE.BufferAttribute(A[k], S[k])); out.setIndex(new THREE.BufferAttribute(I, 1)); return out; }
const tint = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n*3); for(let i = 0; i < n; i++) a.set(c, i*3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const boxG = (w, h, d, x, y, z, c) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x || 0, y || 0, z || 0); return c ? tint(g, c) : g; };
const cylG = (r, R, h, n, x, y, z, c) => { const g = new THREE.CylinderGeometry(r, R, h, n || 12); g.translate(x || 0, y || 0, z || 0); return c ? tint(g, c) : g; };
/* 두 점을 잇는 막대 */
const rodG = (a, b, r, n, c) => { const d = b.clone().sub(a), l = d.length(), g = new THREE.CylinderGeometry(r, r, l, n || 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0), d.divideScalar(l))); g.translate((a.x+b.x)/2, (a.y+b.y)/2, (a.z+b.z)/2); return c ? tint(g, c) : g; };
/* 모서리가 둥근 판 상자: 판(가로 w, 세로 h, 두께 d), 모서리 r, 앞쪽 깎임 b */
function plateG(w, h, d, r, b, c){ const s = new THREE.Shape(), x = w/2 - b, y = h/2 - b; r = Math.min(r, x, y); s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -PI/2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, PI/2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, PI/2, PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, PI, PI*1.5);
  const g = new THREE.ExtrudeGeometry(s, {depth:Math.max(1e-5, d - b), bevelEnabled:b > 0, bevelThickness:b, bevelSize:b, bevelSegments:1, curveSegments:3}); g.deleteAttribute('uv'); return c ? tint(g, c) : g; }
