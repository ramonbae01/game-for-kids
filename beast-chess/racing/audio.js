/* ---------- 소리 ---------- */
let AC = null, eng = null;
function audioOn(){
  if(AC){ if(AC.state === 'suspended') AC.resume(); return; }
  try{
    AC = new (window.AudioContext || window.webkitAudioContext)();
    const out = AC.createGain(); out.gain.value = opt.sound ? 1 : 0; out.connect(AC.destination);
    const nb = AC.createBuffer(1, AC.sampleRate*2, AC.sampleRate), d = nb.getChannelData(0); for(let i = 0; i < d.length; i++) d[i] = Math.random()*2-1;
    const noise = (type, f, q) => { const s = AC.createBufferSource(); s.buffer = nb; s.loop = true; const b = AC.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = AC.createGain(); g.gain.value = 0; s.connect(b); b.connect(g); g.connect(out); s.start(); return {g, b}; };
    const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600; lp.Q.value = 1.2; const eg = AC.createGain(); eg.gain.value = 0;
    const ws = AC.createWaveShaper(), cv = new Float32Array(257); for(let i = 0; i < 257; i++) cv[i] = Math.tanh((i/128-1)*2.6); ws.curve = cv; ws.connect(lp); lp.connect(eg); eg.connect(out);
    const os = [[1,.5,'sawtooth'],[.5,.42,'sawtooth'],[1.5,.16,'square'],[2.01,.13,'sawtooth']].map(([m, v, t]) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = t; g.gain.value = v; o.connect(g); g.connect(ws); o.start(); return {o, m}; });
    eng = {out, lp, eg, os, wind:noise('lowpass', 500, .4), sq:noise('bandpass', 1050, 7), sq2:noise('bandpass', 1480, 9), dirt:noise('lowpass', 220, .8), nb};
  }catch(e){ AC = null; }
}
function beep(f, d, v, type, f2){ if(!AC || !opt.sound) return; const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime; o.type = type || 'sine'; o.frequency.value = f; if(f2) o.frequency.exponentialRampToValueAtTime(f2, t+d); g.gain.setValueAtTime(v || .15, t); g.gain.exponentialRampToValueAtTime(.001, t+d); o.connect(g); g.connect(eng.out); o.start(); o.stop(t+d); }
function crash(p){ if(!AC || !opt.sound) return; const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(), t = AC.currentTime; s.buffer = eng.nb; f.type = 'lowpass'; f.frequency.value = 500 + p*160; g.gain.setValueAtTime(Math.min(.55, .08 + p*.05), t); g.gain.exponentialRampToValueAtTime(.001, t+.35); s.connect(f); f.connect(g); g.connect(eng.out); s.start(t, Math.random()); s.stop(t+.4); beep(95, .2, Math.min(.4, p*.05), 'sine', 40); }
const fanfare = win => (win ? [523,659,784,1047,784,1047] : [523,587,659]).forEach((f, i) => setTimeout(() => beep(f, .3, .14, 'triangle'), i*140));
function sound(c, on){
  if(!eng) return; const t = AC.currentTime, set = (p, v) => p.setTargetAtTime(v, t, .04);
  const f = c.rpm/30*(SHAPES[c.type].ev ? 2.6 : 1), load = .35 + .65*c.input.gas;
  eng.os.forEach(o => set(o.o.frequency, f*o.m)); set(eng.lp.frequency, 260 + c.rpm*.22*load + c.input.gas*500); set(eng.eg.gain, on ? (.055 + .085*load)*(SHAPES[c.type].ev ? .28 : 1) : 0);
  let s = 0, g = 0; for(const w of c.w){ if(w.load <= 0) continue; if(w.surf < 2) s = Math.max(s, w.slide); else g += .25; }
  s *= clamp(c.speed/9, 0, 1); set(eng.sq.g.gain, on ? s*.34 : 0); set(eng.sq2.g.gain, on ? s*.2 : 0); set(eng.sq.b.frequency, 900 + s*260);
  set(eng.wind.g.gain, on ? Math.min(.2, c.speed*c.speed*.00011) : 0); set(eng.dirt.g.gain, on ? g*Math.min(.7, c.speed*.035) : 0);
}

