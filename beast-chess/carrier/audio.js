/* =========================================================
   🔊 소리: 모두 여기서 만들어요 (엔진·바람·비·캐터펄트·착함 줄·경고음) + 무전 목소리(radio.mp3)
   ========================================================= */
const RAD = ASSET.radioAt || {};
class Snd {
  constructor(on){ this.on = on; this.c = null; this.q = []; this.now = null; this.left = 0; this.onSay = null; this.last = {}; }
  start(){ if(this.c){ if(this.c.state === 'suspended') this.c.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if(!A) return; let c; try{ c = this.c = new A(); }catch(e){ return; }
    const out = this.out = c.createGain(), cp = c.createDynamicsCompressor(); out.gain.value = this.on ? 1 : 0; cp.threshold.value = -16; cp.ratio.value = 5; out.connect(cp); cp.connect(c.destination); const sr = c.sampleRate, mk = (s, f) => { const b = c.createBuffer(1, Math.floor(s*sr), sr), d = b.getChannelData(0); f(d, sr); return b; }; const R = rng(8);
    this.white = mk(3.1, d => { for(let i = 0; i < d.length; i++) d[i] = R()*2 - 1; }); this.brown = mk(4.3, d => { let x = 0; const N = d.length; for(let i = 0; i < N; i++){ x = (x + (R()*2 - 1)*.06)*.985; d[i] = x*2.4; } for(let i = 0; i < 4000; i++){ const k = i/4000; d[i] = d[i]*k + d[N - 4000 + i]*(1 - k); } });
    /* 빗방울이 유리를 때리는 소리: 아주 짧은 '톡'을 수없이 */
    this.drops = mk(3.7, (d, sr) => { for(let k = 0; k < 1500; k++){ const p = Math.floor(R()*(d.length - 900)), a = Math.pow(R(), 3)*.9 + .06, f = 1500 + R()*5200, n = 160 + R()*500; for(let i = 0; i < n; i++) d[p+i] += Math.sin(i/sr*f*2*PI)*a*Math.exp(-i/n*6)*(.6 + .4*R()); } });
    const loop = (b, type, f, Q) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const g = c.createGain(); g.gain.value = 0; let n = s; if(type){ const q = c.createBiquadFilter(); q.type = type; q.frequency.value = f; q.Q.value = Q || .7; s.connect(q); n = q; g.f = q.frequency; } n.connect(g); g.connect(out); s.start(0, Math.random()*2); g.s = s; return g; }; const tone = (type, f) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.value = 0; o.connect(g); g.connect(out); o.start(); g.f = o.frequency; return g; };
    this.n = {rum:loop(this.brown, 'lowpass', 180), roar:loop(this.white, 'bandpass', 420, .5), hiss:loop(this.white, 'bandpass', 2600, .6), wind:loop(this.white, 'bandpass', 900, .45), ecs:loop(this.white, 'bandpass', 1500, .8), rain:loop(this.drops), rain2:loop(this.white, 'highpass', 3600, .5), ab:loop(this.brown, 'lowpass', 95), w1:tone('sine', 2100), w2:tone('sine', 2130), w3:tone('triangle', 780), buzz:loop(this.brown, 'lowpass', 60), steam:loop(this.white, 'highpass', 2400, .4)};
    this.crk = c.createGain(); this.crk.gain.value = 1; this.radioG = c.createGain(); this.radioG.gain.value = 1.15; this.radioG.connect(out);
    if(ASSET.radio && c.decodeAudioData) c.decodeAudioData(b64(ASSET.radio).buffer, b => this.rb = b, () => {}); }
  mute(on){ this.on = on; if(this.out) this.out.gain.setTargetAtTime(on ? 1 : 0, this.c.currentTime, .05); }
  set(g, v, k){ g.gain.setTargetAtTime(v, this.c.currentTime, k || .08); }
  hit(o){ const c = this.c; if(!c || !this.on) return; const t = c.currentTime + (o.at || 0), g = c.createGain(), d = o.d || .3; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(o.g || .3, t + (o.a || .004)); g.gain.exponentialRampToValueAtTime(.0004, t + d); g.connect(this.out); let s; if(o.n){ s = c.createBufferSource(); s.buffer = o.n === 'b' ? this.brown : this.white; s.loop = true; const f = c.createBiquadFilter(); f.type = o.t || 'lowpass'; f.Q.value = o.q || .8; f.frequency.setValueAtTime(o.f || 800, t); if(o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + d); s.connect(f); f.connect(g); s.start(t, Math.random()*2); } else { s = c.createOscillator(); s.type = o.t || 'sine'; s.frequency.setValueAtTime(o.f || 440, t); if(o.f2) s.frequency.exponentialRampToValueAtTime(o.f2, t + d); s.connect(g); s.start(t); } s.stop(t + d + .05); }
  /* 한 번씩 나는 소리 */
  fx(k, v = 1){ if(!this.c) return; const h = o => this.hit(o); switch(k){
    case 'click': h({n:'w', t:'bandpass', f:2600, q:1.4, g:.28, d:.035}); h({f:190, g:.16, d:.05}); break;
    case 'key': h({n:'w', t:'bandpass', f:1900, q:2, g:.18, d:.03}); break;
    case 'lever': h({n:'w', t:'bandpass', f:900, q:1.2, g:.42, d:.09}); h({f:110, f2:60, g:.35, d:.12}); break;
    case 'gear': h({n:'b', f:240, g:.55, d:5.0, a:.3}); h({f:92, t:'sawtooth', g:.035, d:4.8, a:.3}); h({f:70, f2:38, g:.7, d:.25, at:4.9}); h({n:'w', t:'bandpass', f:500, g:.4, d:.12, at:4.9}); break;
    case 'flap': h({f:310, f2:290, t:'triangle', g:.05, d:1.8, a:.1}); h({n:'b', f:300, g:.16, d:1.8, a:.1}); break;
    case 'thud': h({f:62, f2:30, g:Math.min(1.2, .5*v), d:.42}); h({n:'b', f:420, f2:90, g:Math.min(1.5, .7*v), d:.5}); h({n:'w', t:'bandpass', f:1400, f2:500, g:.18*v, d:.16}); break;
    case 'cat': h({n:'b', f:300, f2:760, g:1.5, d:2.9, a:.05}); h({n:'w', t:'bandpass', f:260, f2:900, q:.6, g:.40, d:2.6, a:.1}); h({f:48, f2:36, t:'sawtooth', g:.30, d:2.4}); break;
    case 'catend': h({f:74, f2:26, g:1.3, d:.5}); h({n:'b', f:900, f2:120, g:1.3, d:.7}); break;
    case 'wire': h({n:'w', t:'bandpass', f:3400, f2:320, q:1.6, g:.55, d:2.3}); h({f:540, f2:95, t:'sawtooth', g:.10, d:2.2}); h({n:'b', f:520, f2:120, g:1.3, d:1.6}); break;
    case 'scrape': h({n:'w', t:'bandpass', f:4300, f2:2500, q:1.1, g:.5, d:.5}); break;
    case 'splash': h({n:'w', f:2600, f2:300, g:1.0, d:1.8, a:.02}); h({n:'b', f:300, g:1.4, d:1.2}); break;
    case 'boom': h({n:'b', f:500, f2:60, g:1.7, d:2.2}); h({f:58, f2:24, g:1.2, d:.9}); break;
    case 'eject': h({n:'w', f:4200, f2:500, g:1.1, d:1.2}); h({n:'b', f:700, f2:90, g:1.4, d:1.4}); break;
    case 'thunder': { const at = Math.min(9, v/343), g = clamp(1800/v, .10, 1.2); h({n:'b', f:lerp(900, 160, sat(v/5000)), f2:60, g:g*1.6, d:5, a:.03 + v/16000, at}); h({n:'b', f:150, f2:50, g:g, d:4.5, a:.5, at:at + .7}); if(v < 2200) h({n:'w', t:'bandpass', f:1800, f2:300, g:g*.6, d:.5, at}); break; }
    /* 마스터 경고: '디들 디들' */
    case 'mc': for(let i = 0; i < 4; i++) h({f:i % 2 ? 1180 : 860, t:'square', g:.05, d:.085, at:i*.085}); break;
    case 'beep': h({f:1000, t:'square', g:.045, d:.11}); break; case 'ralt': for(let i = 0; i < 3; i++) h({f:1500, t:'square', g:.035, d:.05, at:i*.10}); break; case 'good': [523,659,784,1047].forEach((f, i) => h({f, t:'triangle', g:.13, d:.36, at:i*.11})); break; } }
  /* 무전: 차례대로. pri 가 크면 먼저 */
  say(k, pri = 1, gap){ const e = RAD[k]; if(!e) return; const t = performance.now()/1000; if(gap && t - (this.last[k] || -99) < gap) return; this.last[k] = t; if(pri >= 5){ this.q = this.q.filter(x => x.pri >= 5); if(this.now && this.now.pri < 5) this.cutNow(); } if(this.q.length > 3) return; this.q.push({k, pri, e}); }
  cutNow(){ if(this.src){ try{ this.src.stop(); }catch(e){} this.src = null; } this.left = 0; this.now = null; }
  hush(){ this.q.length = 0; this.cutNow(); if(this.onSay) this.onSay(null); }
  get busy(){ return !!this.now || this.q.length > 0; }
  radio(dt){ if(this.now){ this.left -= dt; if(this.left > 0) return; this.now = null; if(!this.q.length && this.onSay) this.onSay(null); } if(!this.q.length) return; const x = this.now = this.q.shift(); this.left = x.e[1] + .16; if(this.onSay) this.onSay(x.e); if(this.c && this.rb && this.on){ const s = this.src = this.c.createBufferSource(); s.buffer = this.rb; s.connect(this.radioG); s.start(0, Math.max(0, x.e[0] - .015), x.e[1] + .05); } }
  /* 매 프레임: 이어지는 소리 */
  step(dt, S){ this.radio(dt); if(!this.c) return; const n = this.n, f = S.f, off = S.quiet, t = this.c.currentTime; if(off){ for(const k in n) this.set(n[k], S.menu && k === 'wind' ? .035 : S.menu && k === 'rum' ? .10 : 0, .2); return; }
    const r = sat(((f.n2[0] + f.n2[1])/2 - 60)/40), ab = (f.ab[0] + f.ab[1])/2, ins = S.inside, far = ins ? 1 : clamp(38/Math.max(S.dist, 12), .04, 1.5), v = f.ias, m = ins ? 1 : 2.2*far;
    this.set(n.rum, (.10 + .42*r*r)*m); n.rum.f.setTargetAtTime(110 + 260*r + 200*ab, t, .1); this.set(n.roar, (.012 + .16*r*r*r)*m*(ins ? .8 : 1.4)); n.roar.f.setTargetAtTime(260 + 420*r, t, .1); this.set(n.hiss, (ins ? .010 : .05)*r*m); this.set(n.ab, ab*(ins ? .62 : 1.5*far)*(1 + .25*Math.sin(t*53)*Math.sin(t*31))); this.set(n.wind, ins ? Math.pow(v/420, 2)*.55 + .004 : .03); n.wind.f.setTargetAtTime(500 + v*2.6, t, .1); this.set(n.ecs, ins ? .034 : 0);
    n.w1.f.setTargetAtTime(1150 + f.n2[0]*22.5, t, .08); n.w2.f.setTargetAtTime(1150 + f.n2[1]*22.7, t, .08); n.w3.f.setTargetAtTime(300 + f.n2[0]*7.1, t, .08); this.set(n.w1, (ins ? .0065 : .016*far)*(.4 + r)); this.set(n.w2, (ins ? .0055 : .014*far)*(.4 + r)); this.set(n.w3, (ins ? .005 : .008*far)*r);
    const rn = S.rain; this.set(n.rain, ins ? rn*(.34 + sat(v/140)*.5) : rn*.08); this.set(n.rain2, rn*(ins ? .018 + sat(v/160)*.07 : .05)); this.set(n.buzz, ins ? sat(f.buf*2)*.8 + (S.roll || 0)*.35 : 0); this.set(n.steam, S.steam*(ins ? .03 : .10)); }
}
