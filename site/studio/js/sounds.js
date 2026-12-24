// Sons fabriqués par calcul : aucun sample externe, donc libres de droits.
import { midiToHz } from './dsp.js';

export const DRUMS = ['Kick', 'Snare', 'Clap', 'Charley', 'Charley ouvert', 'Perc', 'Tom', '808'];
export const KITS = {
  'Trap': { kick: [150, 45, 0.28, 2.2], snare: [200, 0.17, 0.75], hat: 0.045, open: 0.28, tom: 110, sub: 0.9 },
  'Boom bap': { kick: [110, 55, 0.2, 3], snare: [175, 0.22, 0.6], hat: 0.07, open: 0.35, tom: 95, sub: 0.4 },
  'Électro': { kick: [220, 50, 0.32, 3.5], snare: [240, 0.14, 0.85], hat: 0.035, open: 0.2, tom: 140, sub: 0.6 },
};
export const GROOVES = {
  'Trap': { bpm: 140, kit: 'Trap', bars: 2, p: { 0: [0, 7, 10, 16, 23, 26], 2: [8, 24], 3: [0, 2, 4, 6, 8, 10, 12, 13, 14, 16, 18, 20, 21, 22, 24, 26, 28, 29, 30, 31], 4: [15], 7: [0, 10, 16, 26] } },
  'Drill': { bpm: 142, kit: 'Trap', bars: 2, p: { 0: [0, 10, 16, 19, 26], 1: [6, 14, 22, 30], 3: [0, 3, 6, 8, 11, 14, 16, 19, 22, 24, 27, 28, 29, 30], 5: [5, 21], 7: [0, 7, 16, 23, 28] } },
  'Boom bap': { bpm: 90, kit: 'Boom bap', bars: 2, p: { 0: [0, 7, 10, 16, 18, 26], 1: [4, 12, 20, 28], 3: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28], 4: [30] } },
  'Afro': { bpm: 104, kit: 'Électro', bars: 2, p: { 0: [0, 4, 8, 12, 16, 20, 24, 28], 1: [3, 6, 11, 14, 19, 22, 27, 30], 3: [2, 6, 10, 14, 18, 22, 26, 30], 5: [0, 3, 7, 10, 16, 19, 23, 26], 6: [29, 31] } },
};

function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; }; }
function hp(x, a) { let p = 0, q = 0; return x.map(v => { q = a * (q + v - p); p = v; return q; }); }
const cache = new Map();
export function drumBuffer(ctx, kit, i) {
  const id = kit + i + ctx.sampleRate; if (cache.has(id)) return cache.get(id);
  const K = KITS[kit] || KITS.Trap, sr = ctx.sampleRate, r = rng(77 + i * 13), T = Math.PI * 2;
  const mk = (sec, f) => { const n = Math.floor(sec * sr), a = new Float32Array(n); for (let k = 0; k < n; k++) a[k] = f(k / sr) * Math.min(1, (n - k) / (sr * 0.01)); return a; };
  const sweep = (f0, f1, tau) => t => T * (f1 * t + (f0 - f1) * tau * (1 - Math.exp(-t / tau)));
  let x;
  if (i === 0) { const ph = sweep(K.kick[0], K.kick[1], 0.03); x = mk(0.5, t => Math.tanh(K.kick[3] * Math.sin(ph(t)) * Math.exp(-t / K.kick[2] * 1.6)) * 0.85 + r() * 0.25 * Math.exp(-t / 0.003)); }
  if (i === 1) { const n = hp(mk(0.4, () => r()), 0.85); x = mk(0.4, t => 0).map((_, k) => { const t = k / sr; return (n[k] * K.snare[2] * Math.exp(-t / K.snare[1] * 2.4) + 0.6 * Math.sin(T * K.snare[0] * t + 2 * Math.exp(-t / 0.01)) * Math.exp(-t / 0.055)) * 0.7; }); }
  if (i === 2) { const n = hp(mk(0.35, () => r()), 0.8); x = n.map((v, k) => { const t = k / sr; let e = 0; for (const d of [0, 0.011, 0.022]) if (t >= d) e = Math.max(e, Math.exp(-(t - d) / 0.006)); if (t > 0.03) e = Math.max(e, 0.9 * Math.exp(-(t - 0.03) / 0.07)); return v * e * 0.75; }); }
  if (i === 3 || i === 4) { const d = i === 3 ? K.hat : K.open, m = [3, 4.16, 5.43, 6.79, 8.21, 10.3]; x = hp(hp(mk(d * 4, t => (m.reduce((s, f) => s + Math.sign(Math.sin(T * f * 1000 * t)), 0) / 6 * 0.6 + r() * 0.6) * Math.exp(-t / d * 1.4)), 0.55), 0.6).map(v => v * 0.55); }
  if (i === 5) x = mk(0.25, t => (Math.sin(T * 820 * t) + 0.5 * Math.sin(T * 1240 * t)) * Math.exp(-t / 0.035) * 0.45);
  if (i === 6) { const ph = sweep(K.tom * 1.9, K.tom, 0.05); x = mk(0.5, t => Math.sin(ph(t)) * Math.exp(-t / 0.14) * 0.75); }
  if (i === 7) { const ph = sweep(90, 43.65, 0.035); x = mk(1.4, t => Math.tanh(1.8 * Math.sin(ph(t))) * Math.exp(-t / K.sub) * 0.7); }
  const b = ctx.createBuffer(1, x.length, sr); b.copyToChannel(Float32Array.from(x), 0); cache.set(id, b); return b;
}

export const KEYS = {
  'Piano électrique': { wave: 'sine', fm: [14, 0.5, 0.12], fm2: [1, 0.7, 0.9], a: 0.003, d: 1.6, s: 0.12, r: 0.25, g: 0.3 },
  'Cloche': { wave: 'sine', fm: [3.5, 1.8, 0.7], a: 0.002, d: 2.2, s: 0, r: 0.9, g: 0.24 },
  'Nappe': { wave: 'sawtooth', det: 9, lp: [900, 1500, 0.6], a: 0.25, d: 1, s: 0.8, r: 0.7, g: 0.11 },
  'Pluck': { wave: 'sawtooth', det: 5, lp: [500, 5000, 0.09], a: 0.003, d: 0.5, s: 0.05, r: 0.2, g: 0.2 },
  'Cordes': { wave: 'sawtooth', det: 13, lp: [2200, 2600, 1], a: 0.09, d: 1, s: 0.85, r: 0.35, g: 0.1 },
  'Basse 808': { wave: 'sine', drop: 1, sat: 1, a: 0.003, d: 2.4, s: 0.2, r: 0.12, g: 0.5 },
  'Lead': { wave: 'square', det: 6, lp: [1800, 4000, 0.3], a: 0.008, d: 0.6, s: 0.7, r: 0.12, g: 0.11 },
};
let curve;
/** Joue une note. Sans durée (clavier en direct), renvoie une fonction qui la relâche. */
export function playNote(ctx, dest, inst, midi, when, dur, vel = 1) {
  const P = KEYS[inst] || KEYS['Piano électrique'], f = midiToHz(midi), out = ctx.createGain(), oscs = [];
  const g = out.gain, top = P.g * vel; g.setValueAtTime(0, when); g.linearRampToValueAtTime(top, when + P.a);
  g.setTargetAtTime(top * P.s, when + P.a, P.d / 3);
  let node = out;
  if (P.lp) { const l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.Q.value = 1; const k = Math.min(4, f / 260 + 0.6); l.frequency.setValueAtTime(Math.min(18000, P.lp[1] * k), when); l.frequency.setTargetAtTime(Math.min(16000, P.lp[0] * k), when, P.lp[2]); l.connect(out); node = l; }
  if (P.sat) { curve ||= Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 2.2)); const w = ctx.createWaveShaper(); w.curve = curve; w.connect(out); node = w; }
  for (const d of P.det ? [-P.det, P.det] : [0]) {
    const o = ctx.createOscillator(); o.type = P.wave; o.detune.value = d; o.frequency.setValueAtTime(P.drop ? f * 2 : f, when); if (P.drop) o.frequency.setTargetAtTime(f, when, 0.015);
    for (const m of [P.fm, P.fm2]) if (m) { const mo = ctx.createOscillator(), mg = ctx.createGain(); mo.frequency.value = f * m[0]; mg.gain.setValueAtTime(f * m[1] * vel * (m[0] > 5 ? 1.5 : 1), when); mg.gain.setTargetAtTime(0, when, m[2]); mo.connect(mg).connect(o.frequency); oscs.push(mo); }
    o.connect(node); oscs.push(o);
  }
  out.connect(dest); oscs.forEach(o => o.start(when));
  const release = t => { if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t); else g.cancelScheduledValues(t); g.setTargetAtTime(0, t, P.r / 4); oscs.forEach(o => o.stop(t + P.r * 1.6)); };
  oscs[0].onended = () => out.disconnect();
  if (dur != null) release(when + Math.max(dur, P.a + 0.01));
  return { release: () => release(ctx.currentTime), kill: () => { try { out.disconnect(); oscs.forEach(o => o.stop()); } catch { /* déjà fini */ } } };
}
