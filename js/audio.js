// 音效（Kenney CC0 取樣＋即時合成）與程式生成配樂
let ac, out, sfxBus, musBus, noise, mv = 1, sv = 1; const buf = {};
const NAMES = 'arc eshot boom boom2 bigboom hit1 hit2 hit3 zap tide thrust door click ok pick err sw mag'.split(' ');
export const raw = {};
export const loadList = NAMES.map(n => ['sfx/' + n + '.mp3', n]);
export function start(vol) {
  if (ac) { ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.connect(ac.destination);
  out = ac.createGain(); out.gain.value = vol; out.connect(comp);
  sfxBus = ac.createGain(); sfxBus.gain.value = sv; sfxBus.connect(out); musBus = ac.createGain(); musBus.gain.value = .5 * mv; musBus.connect(out);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  for (const n in raw) ac.decodeAudioData(raw[n].slice(0)).then(b => buf[n] = b, () => {});
  next = ac.currentTime + .1; setInterval(sched, 60);
}
export const volume = v => { if (out) out.gain.value = v; };
export const mix = (m, s) => { mv = m; sv = s; if (musBus) { musBus.gain.value = .5 * m; sfxBus.gain.value = s; } };
export const suspend = on => { if (ac) on ? ac.suspend() : ac.resume(); };
function chain(vol, pan) { const g = ac.createGain(); g.gain.value = vol; if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(sfxBus); } else g.connect(sfxBus); return g; }
export function play(n, vol = 1, rate = 1, pan = 0, dur) {
  if (!ac || !buf[n] || vol < .01) return; const s = ac.createBufferSource(); s.buffer = buf[n]; s.playbackRate.value = rate * (.96 + Math.random() * .08);
  const g = chain(vol, pan); s.connect(g); s.start(); if (dur) { g.gain.setTargetAtTime(0, ac.currentTime + dur, .15); s.stop(ac.currentTime + dur + .8); }
}
export function burst(freq, q, dur, vol, type = 'lowpass', pan = 0) {
  if (!ac) return; const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = chain(0, pan); s.buffer = noise; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * .18), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f); f.connect(g); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
}
export function tone(f0, f1, dur, vol, type = 'sine', bus = sfxBus, at = 0) {
  if (!ac) return; const t = at || ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + .02);
}
export const gun = { signal() { burst(2600, .5, .2, .7); tone(170, 38, .24, .85, 'triangle'); tone(700, 2100, .28, .07, 'sine'); }, anchor() { burst(1900, 1.6, .08, .34, 'bandpass'); tone(320, 95, .11, .36, 'triangle'); tone(1450, 520, .06, .09, 'square'); }, saw() { burst(3600, 2.2, .13, .34, 'bandpass'); tone(880, 1900, .11, .07, 'sawtooth'); tone(210, 70, .09, .5, 'triangle'); }, gate() { burst(700, .7, .34, .75); burst(2600, .6, .22, .32, 'bandpass'); tone(130, 34, .26, .8, 'sine'); tone(300, 90, .09, .2, 'square'); }, swarm() { burst(6200, .9, .06, .22); tone(330, 90, .05, .22, 'triangle'); }, torch() { burst(1500, .5, .16, .20); burst(420, .7, .18, .16); }, jet() { burst(7800, 1.2, .11, .17, 'bandpass'); tone(1250, 1180, .09, .025, 'sawtooth'); }, burst() { burst(4300, 1, .08, .34); tone(260, 60, .08, .4, 'triangle'); }, net() { burst(1300, .9, .2, .5); tone(150, 60, .18, .6, 'triangle'); }, rescue() { burst(3000, 1.6, .12, .3, 'bandpass'); tone(520, 880, .14, .16); }, moon() { burst(600, .6, .5, .7); tone(92, 30, .6, .9); tone(392, 196, .5, .14, 'triangle'); }, winch() { burst(4200, .8, .07, .3); tone(150, 48, .08, .42, 'triangle'); }, depth() { burst(900, .7, .22, .6); tone(170, 42, .26, .8, 'sine'); tone(420, 160, .06, .1, 'square'); }, harpoon() { burst(2400, 1.4, .16, .5, 'bandpass'); tone(240, 46, .2, .7, 'triangle'); tone(1500, 500, .12, .1, 'sawtooth'); }, rivet() { burst(5200, .8, .09, .34); tone(210, 55, .09, .42, 'triangle'); tone(1900, 700, .03, .06, 'square'); }, breaker() { burst(3000, .5, .30, .75); tone(130, 34, .24, .8, 'triangle'); }, arc() { play('arc', .42, 1.25); burst(7000, 3, .16, .22, 'bandpass'); tone(880, 90, .2, .16, 'sawtooth'); } };

// 配樂：94 BPM、D 調式的低音脈動，戰況越激烈疊越多層
let next = 0, st = 0; export const music = { level: 0 };
const BASS = [38, 0, 38, 0, 0, 41, 0, 38, 36, 0, 36, 0, 0, 43, 0, 41], ARP = [62, 69, 65, 72, 69, 64, 67, 60], hz = m => 440 * 2 ** ((m - 69) / 12);
function sched() {
  if (ac.state !== 'running') return; if (next < ac.currentTime - .5) next = ac.currentTime + .05;
  while (next < ac.currentTime + .18) {
    const s = st % 16, bar = (st / 16 | 0) % 8, sh = [0, 0, -2, -2, 3, 3, -4, -2][bar], L = music.level, t = next;
    if (s === 0) for (const n of [50, 57, 64]) pad(hz(n + sh), t, 2.7);
    if (L > 0 && BASS[s]) synth(hz(BASS[s] + sh), t, .2, .24, 260 + L * 260);
    if (L > 0 && s % 8 === 0) tone(120, 38, .22, .55, 'sine', musBus, t);
    if (L > 1 && s % 8 === 4) nz(t, 1700, .15, .2, 'bandpass');
    if (L > 1 && s % 2 === 1) nz(t, 8000, .035, .06, 'highpass');
    if (L > 1 && bar > 3 && s % 2 === 0) synth(hz(ARP[(s / 2 + bar) % 8] + sh), t, .13, .055, 2200);
    if (L > 2) { if (s % 4 === 2) tone(90, 40, .16, .4, 'sine', musBus, t); if (s % 4 === 0) synth(hz(26 + sh), t, .3, .22, 500); }
    next += 60 / 94 / 4; st++;
  }
}
function synth(f, t, d, v, cut) { const o = ac.createOscillator(), l = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = f; l.frequency.setValueAtTime(cut * 2.4, t); l.frequency.exponentialRampToValueAtTime(cut * .6, t + d); l.Q.value = 5; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(l); l.connect(g); g.connect(musBus); o.start(t); o.stop(t + d + .02); }
function pad(f, t, d) { const o = ac.createOscillator(), l = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = Math.random() * 14 - 7; l.frequency.value = 900; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05, t + .8); g.gain.linearRampToValueAtTime(0, t + d); o.connect(l); l.connect(g); g.connect(musBus); o.start(t); o.stop(t + d); }
function nz(t, f, d, v, type) { const s = ac.createBufferSource(), l = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; l.type = type; l.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(l); l.connect(g); g.connect(musBus); s.start(t, Math.random() * .6); s.stop(t + d + .02); }

// ── 守燈：雨聲、風聲、雷、更鐘、船笛 ──
let am;
export function ambience(rain, wind) { // 0–1，持續播放的循環噪音
  if (!ac) return; if (!am) { if (rain + wind < .01) return; const mk = (type, f, q) => { const s = ac.createBufferSource(), l = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; l.type = type; l.frequency.value = f; l.Q.value = q; g.gain.value = 0; s.connect(l); l.connect(g); g.connect(sfxBus); s.start(0, Math.random()); return { l, g }; }; am = { r: mk('highpass', 2600, .4), r2: mk('bandpass', 900, .5), w: mk('bandpass', 260, 2.2) }; }
  const t = ac.currentTime, gust = .65 + .35 * Math.sin(t * .37) * Math.sin(t * .91 + 1); am.r.g.gain.setTargetAtTime(rain * .055, t, .3); am.r2.g.gain.setTargetAtTime(rain * .05, t, .3); am.w.g.gain.setTargetAtTime(wind * .30 * gust, t, .4); am.w.l.frequency.setTargetAtTime(200 + 190 * gust, t, .5);
}
export function thunder(vol = 1, delay = 0) { if (!ac) return; setTimeout(() => { burst(1400, .4, .5, .35 * vol); burst(240, .6, 2.8, .9 * vol); tone(58, 26, 2.2, .35 * vol, 'triangle'); }, delay * 1000); }
export function bell(n = 1) { if (!ac) return; for (let i = 0; i < n; i++) for (const [f, v, d] of [[523, .16, 2.6], [1306, .07, 1.5], [1862, .035, .9], [262, .07, 2.8]]) tone(f, f * .995, d, v, 'sine', sfxBus, ac.currentTime + .02 + i * .62); }
export function horn(vol = .5) { if (!ac) return; const t = ac.currentTime; for (const [f, w] of [[98, 1], [147, .6], [196, .25]]) { const o = ac.createOscillator(), l = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = f; l.frequency.value = 420; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.30 * vol * w, t + .35); g.gain.setValueAtTime(.30 * vol * w, t + 1.9); g.gain.linearRampToValueAtTime(0, t + 2.7); o.connect(l); l.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 2.8); } }

// ── 屍潮：低吼、嚎叫、血肉聲（同時最多 6 個聲音，免得整群一起叫時糊成一片） ──
let voices = 0;
const throat = (f0, f1, dur, vol, pan, rough, F) => { // 鋸齒波當聲帶，兩個共振峰當喉嚨
  if (!ac || voices > 5 || vol < .015) return; voices++; const t = ac.currentTime, o = ac.createOscillator(), n = ac.createBufferSource(), g = chain(0, pan), lf = ac.createOscillator(), lg = ac.createGain(), ng = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0 * .8, t); o.frequency.linearRampToValueAtTime(f1, t + dur * .35); o.frequency.exponentialRampToValueAtTime(f0 * .6, t + dur); lf.frequency.value = rough; lg.gain.value = f0 * .16; lf.connect(lg); lg.connect(o.frequency); n.buffer = noise; n.loop = true; ng.gain.value = .35; n.connect(ng);
  for (const [f, q, a] of F) { const b = ac.createBiquadFilter(), w = ac.createGain(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f * .7, t); b.frequency.linearRampToValueAtTime(f, t + dur * .4); b.frequency.linearRampToValueAtTime(f * .6, t + dur); w.gain.value = a; o.connect(b); ng.connect(b); b.connect(w); w.connect(g); }
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * .25); g.gain.setValueAtTime(vol, t + dur * .55); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.start(t); lf.start(t); n.start(t, Math.random() * .5); o.stop(t + dur); lf.stop(t + dur); n.stop(t + dur); o.onended = () => { voices--; };
};
export const moan = (vol = 1, pan = 0, rate = 1, dur = 1.2) => throat(82 * rate * (.9 + Math.random() * .2), 104 * rate, dur, vol * .75, pan, 17 + Math.random() * 14, [[430 + 160 * Math.random(), 5, 1], [980, 7, .5]]);
export const howl = (vol = 1, pan = 0) => { voices = Math.min(voices, 3); throat(300, 760, 2.4, vol * .55, pan, 7, [[820, 4, 1], [1700, 6, .8], [2900, 8, .3]]); throat(152, 390, 2.4, vol * .4, pan, 23, [[600, 4, 1], [1300, 6, .6]]); };
export function splat(vol = 1, pan = 0) { if (vol < .03) return; burst(900, .8, .16, .5 * vol, 'lowpass', pan); burst(2600, 1.6, .07, .22 * vol, 'bandpass', pan); }
