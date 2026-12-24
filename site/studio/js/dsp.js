// Moteur de voix : portage de dsp.py (VoixLab), utilisé en direct et à l'export.
export const NOTES = ['Do', 'Do#', 'Ré', 'Ré#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];
export const SCALES = {
  'Majeur': [0, 2, 4, 5, 7, 9, 11],
  'Mineur': [0, 2, 3, 5, 7, 8, 10],
  'Penta mineure': [0, 3, 5, 7, 10],
  'Chromatique': [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};
export const MODES = {
  'Normal': 'Ta voix, avec le réglage de hauteur.',
  'Autotune': 'Recale ta voix sur les bonnes notes.',
  'Vocodeur': 'Ta voix pilote un synthé.',
  'Monstre': 'Voix très grave et sombre.',
  'Écureuil': 'Voix très aiguë.',
  'Robot': 'Voix métallique de robot.',
  'Alien': 'Voix bizarre et vibrante.',
  'Radio': 'Talkie-walkie, vieille radio.',
  'Caverne': 'Grosse réverb et écho.',
};
export const midiToHz = m => 440 * 2 ** ((m - 69) / 12);
export const hzToMidi = f => 69 + 12 * Math.log2(f / 440);
export const noteName = m => { m = Math.round(m); return NOTES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1); };
const inScale = (m, key, scale) => SCALES[scale].includes((((m - key) % 12) + 12) % 12);
export { inScale };

export function snapToScale(midi, key, scale) {
  let best = Math.round(midi), bd = 1e9;
  for (let m = Math.floor(midi) - 6; m <= Math.ceil(midi) + 6; m++) {
    if (inScale(m, key, scale) && Math.abs(m - midi) < bd) { best = m; bd = Math.abs(m - midi); }
  }
  return best;
}
export function scaleStep(note, steps, key, scale) {
  let m = note, c = 0;
  while (c < steps) { m++; if (inScale(m, key, scale)) c++; }
  return m;
}

export class FFT {
  constructor(n) {
    this.n = n; this.cos = new Float64Array(n / 2); this.sin = new Float64Array(n / 2);
    for (let i = 0; i < n / 2; i++) { this.cos[i] = Math.cos(2 * Math.PI * i / n); this.sin[i] = Math.sin(2 * Math.PI * i / n); }
    this.rev = new Uint32Array(n); const bits = Math.log2(n);
    for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b); this.rev[i] = r; }
  }
  run(re, im, inverse = false) {
    const { n, rev, cos, sin } = this;
    for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let s = 2; s <= n; s <<= 1) {
      const h = s >> 1, st = n / s;
      for (let i = 0; i < n; i += s) for (let j = 0, k = 0; j < h; j++, k += st) {
        const c = cos[k], d = inverse ? sin[k] : -sin[k], a = i + j, b = a + h;
        const xr = re[b] * c - im[b] * d, xi = re[b] * d + im[b] * c;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
      }
    }
    if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
  }
}

export class Biquad {
  constructor(b0, b1, b2, a1, a2) { this.c = [b0, b1, b2, a1, a2]; this.z1 = 0; this.z2 = 0; }
  static make(kind, sr, f, q = Math.SQRT1_2) {
    const w = 2 * Math.PI * Math.min(f, sr * 0.45) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
    const n = kind === 'low' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : [(1 + c) / 2, -(1 + c), (1 + c) / 2];
    return new Biquad(n[0] / a0, n[1] / a0, n[2] / a0, -2 * c / a0, (1 - al) / a0);
  }
  tick(x) {
    const c = this.c, y = c[0] * x + this.z1;
    this.z1 = c[1] * x - c[3] * y + this.z2; this.z2 = c[2] * x - c[4] * y; return y;
  }
}
export const butter = (kind, sr, f, order = 2) => order === 4
  ? [Biquad.make(kind, sr, f, 0.5411961), Biquad.make(kind, sr, f, 1.3065630)] : [Biquad.make(kind, sr, f)];
export const chain = (fs, x) => { for (const f of fs) x = f.tick(x); return x; };

/** Passe-bande de Butterworth d'ordre 2 (4 pôles), comme scipy.signal.butter(2, [lo, hi]). */
export function bandpass(sr, lo, hi) {
  const w = f => 2 * sr * Math.tan(Math.PI * f / sr), w1 = w(lo), w2 = w(hi), bw = w2 - w1, w0 = w1 * w2;
  const pr = -Math.SQRT1_2 * bw / 2, pi = Math.SQRT1_2 * bw / 2;
  const qr = pr * pr - pi * pi - w0, qi = 2 * pr * pi, mod = Math.hypot(qr, qi);
  const sr1 = Math.sqrt((mod + qr) / 2), si1 = Math.sign(qi || 1) * Math.sqrt((mod - qr) / 2);
  const out = [], wc = 2 * Math.PI * Math.sqrt(lo * hi) / sr;
  for (const s of [1, -1]) {
    const a = pr + s * sr1, b = pi + s * si1, k = 2 * sr;
    const dr = 1 - a / k, di = -b / k, nr = 1 + a / k, ni = b / k, d = dr * dr + di * di;
    const zr = (nr * dr + ni * di) / d, zi = (ni * dr - nr * di) / d;
    const a1 = -2 * zr, a2 = zr * zr + zi * zi;
    const hn = Math.hypot(1 - Math.cos(2 * wc), Math.sin(2 * wc));
    const hd = Math.hypot(1 + a1 * Math.cos(wc) + a2 * Math.cos(2 * wc), a1 * Math.sin(wc) + a2 * Math.sin(2 * wc));
    const g = hd / hn; out.push(new Biquad(g, 0, -g, a1, a2));
  }
  return out;
}

/** Détection de la note chantée (YIN). */
export class Pitch {
  constructor(sr, frame = 2048, fmin = 70, fmax = 1000, threshold = 0.15) {
    Object.assign(this, { sr, frame, threshold });
    this.tmin = Math.floor(sr / fmax); this.tmax = Math.min(Math.floor(sr / fmin), frame >> 1);
    this.L = frame - this.tmax; this.nfft = 1 << Math.ceil(Math.log2(frame + this.L));
    this.fft = new FFT(this.nfft); this.re = new Float64Array(this.nfft); this.im = new Float64Array(this.nfft);
    this.pr = new Float64Array(this.nfft); this.pi = new Float64Array(this.nfft);
    this.ring = new Float64Array(frame); this.w = 0; this.x = new Float64Array(frame);
    this.sq = new Float64Array(frame + 1); this.d = new Float64Array(this.tmax + 1);
  }
  push(v) { this.ring[this.w] = v; this.w = (this.w + 1) % this.frame; }
  detect() {
    const { frame, L, tmax, nfft: N, re, im, pr, pi, x, sq, d } = this;
    for (let i = 0; i < frame; i++) { x[i] = this.ring[(this.w + i) % frame]; sq[i + 1] = sq[i] + x[i] * x[i]; }
    if (Math.sqrt(sq[frame] / frame) < 0.006) return 0;
    re.fill(0); im.fill(0); re.set(x); for (let i = 0; i < L; i++) im[i] = x[i];
    this.fft.run(re, im); // deux FFT réelles en une
    for (let k = 0; k < N; k++) {
      const m = (N - k) % N, xr = (re[k] + re[m]) / 2, xi = (im[k] - im[m]) / 2, yr = (im[k] + im[m]) / 2, yi = (re[m] - re[k]) / 2;
      pr[k] = xr * yr + xi * yi; pi[k] = xi * yr - xr * yi;
    }
    this.fft.run(pr, pi, true);
    let cum = 0; d[0] = 1;
    for (let t = 1; t <= tmax; t++) { const v = sq[L] + sq[t + L] - sq[t] - 2 * pr[t]; cum += v; d[t] = v * t / Math.max(cum, 1e-12); }
    for (let t = this.tmin; t < tmax; t++) if (d[t] < this.threshold) {
      while (t + 1 < tmax && d[t + 1] < d[t]) t++;
      const a = d[t - 1], b = d[t], c = d[t + 1], den = a - 2 * b + c;
      return this.sr / (Math.abs(den) > 1e-12 ? t + 0.5 * (a - c) / den : t);
    }
    return 0;
  }
}

/**
 * Changement de hauteur. VoixLab croisait en permanence deux têtes de lecture, ce qui brouille la voix.
 * Ici une seule tête lit, et quand elle doit sauter, elle saute d'un nombre entier de périodes de la voix.
 */
export class Shifter {
  constructor(sr, look = 0) {
    this.sr = sr; this.look = look; this.buf = new Float64Array(16384); this.w = 0;
    this.d = 3 + look; this.d2 = 0; this.fade = 0; this.F = 1; this.last = 0;
  }
  read(d) {
    const p = this.w - d, i = Math.floor(p), f = p - i, b = this.buf, m = 16383;
    const y0 = b[(i - 1) & m], y1 = b[i & m], y2 = b[(i + 1) & m], y3 = b[(i + 2) & m];
    const c1 = 0.5 * (y2 - y0), c2 = y0 - 2.5 * y1 + 2 * y2 - 0.5 * y3, c3 = 0.5 * (y3 - y0) + 1.5 * (y1 - y2);
    return ((c3 * f + c2) * f + c1) * f + y1;
  }
  process(x, out, semis, period) {
    const n = x.length, s0 = this.last; this.last = semis;
    const base = this.sr * 0.01, J = period > 0 ? Math.max(1, Math.round(base / period)) * period : base;
    for (let i = 0; i < n; i++) {
      this.buf[this.w & 16383] = x[i];
      const r = 2 ** ((s0 + (semis - s0) * (i + 1) / n) / 12), step = 1 - r;
      this.d += step; if (this.fade > 0) this.d2 += step;
      if (this.fade <= 0 && step !== 0) {
        const F = Math.max(16, Math.min(256, 0.5 * J / Math.abs(step))), dmin = 3 + this.look + (step < 0 ? F * -step : 0);
        if (step < 0 && this.d < dmin) this.d2 = this.d + J;
        else if (step > 0 && this.d > dmin + J) this.d2 = this.d - J;
        else this.d2 = -1;
        if (this.d2 >= 0) this.fade = this.F = Math.round(F);
      }
      let y = this.read(Math.max(3, this.d));
      if (this.fade > 0) {
        const g = 1 - this.fade / this.F; y = y * (1 - g) + this.read(Math.max(3, this.d2)) * g;
        if (--this.fade === 0) this.d = this.d2;
      }
      out[i] = y; this.w++;
    }
  }
}

class Echo {
  constructor(sr, ms, fb) { this.buf = new Float64Array(Math.floor(sr * ms / 1000)); this.i = 0; this.fb = fb; }
  tick(x, mix) { const d = this.buf[this.i]; this.buf[this.i] = x + this.fb * d; this.i = (this.i + 1) % this.buf.length; return x + mix * d; }
}
export class Reverb {
  constructor(sr, room = 0.84, damp = 0.25, spread = 0) {
    const k = sr / 44100, mk = d => new Float64Array(Math.floor((d + spread) * k));
    this.c = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map(mk); this.a = [556, 441, 341, 225].map(mk);
    this.ci = new Uint32Array(8); this.ai = new Uint32Array(4); this.lp = new Float64Array(8); this.room = room; this.damp = damp;
  }
  tick(x) {
    const inp = x * 0.015; let acc = 0;
    for (let k = 0; k < 8; k++) {
      const b = this.c[k], i = this.ci[k], v = b[i];
      this.lp[k] = (1 - this.damp) * v + this.damp * this.lp[k];
      b[i] = inp + this.lp[k] * this.room; acc += v; this.ci[k] = (i + 1) % b.length;
    }
    for (let k = 0; k < 4; k++) {
      const b = this.a[k], i = this.ai[k], v = b[i];
      b[i] = acc + v * 0.5; acc = v - acc; this.ai[k] = (i + 1) % b.length;
    }
    return acc;
  }
}
/** La réverb de VoixLab, en stéréo, sous forme de réponse impulsionnelle. */
export function reverbIR(sr, seconds = 2.6) {
  const n = Math.floor(sr * seconds), out = [];
  for (const spread of [0, 23]) {
    const r = new Reverb(sr, 0.84, 0.25, spread), y = new Float32Array(n);
    for (let i = 0; i < n; i++) y[i] = r.tick(i ? 0 : 1) * Math.min(1, (n - i) / (sr * 0.3));
    out.push(y);
  }
  return out;
}
const drive = (x, a) => Math.tanh(x * a) / Math.tanh(a);

const HOP = 512;
class AutoTune {
  constructor(sr, look) {
    this.sr = sr; this.det = new Pitch(sr); this.main = new Shifter(sr, look);
    this.harm = [new Shifter(sr, look), new Shifter(sr, look)]; this.tmp = new Float64Array(128);
    this.corr = 0; this.target = null; this.f0 = 0; this.count = 0; this.period = 0;
  }
  process(x, out, p) {
    for (let i = 0; i < x.length; i++) this.det.push(x[i]);
    this.count += x.length;
    if (this.count >= HOP) {
      this.count = 0; const f0 = this.f0 = this.det.detect();
      if (f0 > 0) {
        const midi = hzToMidi(f0); let t = snapToScale(midi, p.key, p.scale);
        // évite de trembler entre deux notes voisines
        if (this.target !== null && t !== this.target && inScale(this.target, p.key, p.scale)
          && Math.abs(this.target - midi) - Math.abs(t - midi) < 0.2) t = this.target;
        this.target = t; this.period = this.sr / f0;
        const tc = p.retune / 100 * 0.25, al = tc <= 0 ? 1 : 1 - Math.exp(-HOP / this.sr / tc);
        this.corr += (t - midi - this.corr) * al;
      } else { this.corr *= 0.9; this.period = 0; }
    }
    const s = Math.max(-24, Math.min(24, this.corr + p.pitch));
    this.main.process(x, out, s, this.period);
    if (p.harmonies && this.target !== null) {
      const g = [0.35, 0.3];
      for (let i = 0; i < x.length; i++) out[i] *= 0.7;
      [2, 4].forEach((st, k) => {
        this.harm[k].process(x, this.tmp, s + scaleStep(this.target, st, p.key, p.scale) - this.target, this.period);
        for (let i = 0; i < x.length; i++) out[i] += g[k] * this.tmp[i];
      });
    }
  }
}
class Vocoder {
  constructor(sr, bands = 20) {
    this.sr = sr; const e = Array.from({ length: bands + 1 }, (_, i) => 110 * (7500 / 110) ** (i / bands));
    this.m = []; this.c = []; for (let i = 0; i < bands; i++) { this.m.push(bandpass(sr, e[i], e[i + 1])); this.c.push(bandpass(sr, e[i], e[i + 1])); }
    this.env = new Float64Array(bands); this.a = Math.exp(-2 * Math.PI * 35 / sr); this.air = butter('high', sr, 5000);
    this.det = new Pitch(sr); this.count = 0; this.ph = new Float64Array(4); this.fr = new Float64Array(4).fill(midiToHz(48)); this.notes = [48, 52, 55, 36];
  }
  process(x, out, p) {
    const { key, scale } = p, st = (r, k) => scaleStep(r, k, key, scale);
    if (p.carrier === 'Suit ma voix') {
      for (let i = 0; i < x.length; i++) this.det.push(x[i]);
      if ((this.count += x.length) >= HOP) {
        this.count = 0; const f = this.f0 = this.det.detect();
        if (f > 0) { const r = snapToScale(hzToMidi(f), key, scale) + Math.round(p.pitch); this.notes = [r, st(r, 2), st(r, 4), r - 12]; }
      }
    } else if (p.carrier === 'Accord fixe') { const r = 48 + key + Math.round(p.pitch); this.notes = [r, st(r, 2), st(r, 4), r - 12]; }
    else { const r = 45 + key + Math.round(p.pitch); this.notes = [r, r, r - 12, r + 12]; }
    for (let v = 0; v < 4; v++) this.fr[v] += (midiToHz(this.notes[v]) - this.fr[v]) * 0.16;
    for (let i = 0; i < x.length; i++) {
      let car = 0; for (let v = 0; v < 4; v++) { this.ph[v] = (this.ph[v] + this.fr[v] / this.sr) % 1; car += 2 * this.ph[v] - 1; }
      car = car / 4 + 0.05 * (Math.random() - 0.5); let y = 0;
      for (let k = 0; k < this.m.length; k++) {
        const m = Math.abs(chain(this.m[k], x[i])); this.env[k] = (1 - this.a) * m + this.a * this.env[k];
        y += this.env[k] * chain(this.c[k], car);
      }
      out[i] = y * 14 + 0.5 * chain(this.air, x[i]);
    }
  }
}

/** Retard ajouté par le mode, en échantillons (compensé à la lecture). */
export const LOOK = 600;
export function voiceLatency(p) {
  if (p.mode === 'Autotune') return LOOK + 280;
  if (p.mode === 'Vocodeur') return 0;
  return ['Monstre', 'Écureuil', 'Alien'].includes(p.mode) || p.pitch ? 330 : 0;
}

export class Voice {
  constructor(sr, mode, look = 0) {
    this.sr = sr; this.mode = mode; this.sh = new Shifter(sr); this.det = new Pitch(sr); this.count = 0; this.period = 0; this.f0 = 0; this.t = 0;
    if (mode === 'Autotune') this.at = new AutoTune(sr, look);
    if (mode === 'Vocodeur') this.vo = new Vocoder(sr);
    if (mode === 'Monstre') this.lp = butter('low', sr, 2500);
    if (mode === 'Robot') this.echo = new Echo(sr, 12, 0.55);
    if (mode === 'Radio') { this.hp = butter('high', sr, 450, 4); this.lp = butter('low', sr, 3000, 4); }
    if (mode === 'Caverne') { this.echo = new Echo(sr, 320, 0.45); this.rev = new Reverb(sr, 0.93, 0.15); }
  }
  process(x, out, p) {
    const m = this.mode, n = x.length, tw = 2 * Math.PI / this.sr;
    if (m === 'Autotune') return this.at.process(x, out, p);
    if (m === 'Vocodeur') return this.vo.process(x, out, p);
    let s = p.pitch;
    if (m === 'Monstre') s -= 7; if (m === 'Écureuil') s += 8; if (m === 'Alien') s += 4 + 0.8 * Math.sin(tw * 6 * this.t);
    if (s || this.sh.last) {
      for (let i = 0; i < n; i++) this.det.push(x[i]);
      if ((this.count += n) >= HOP) { this.count = 0; const f = this.det.detect(); this.period = f ? this.sr / f : 0; }
    }
    this.sh.process(x, out, s, this.period);
    for (let i = 0; i < n; i++) {
      let y = out[i]; const t = this.t + i + 1;
      if (m === 'Monstre') y = chain(this.lp, drive(y, 1.5));
      else if (m === 'Robot') { y = 0.6 * y * Math.sin(tw * 55 * t) + 0.25 * y; y = this.echo.tick(y, 0.5) * 1.3; }
      else if (m === 'Alien') y = 0.5 * y + 0.7 * y * Math.sin(tw * 180 * t);
      else if (m === 'Radio') y = drive(chain(this.lp, chain(this.hp, y)) * 2, 3) * 0.6;
      else if (m === 'Caverne') { y = this.echo.tick(y, 0.5); y = y * 0.68 + this.rev.tick(y) * 2.4; }
      out[i] = y;
    }
    this.t += n;
  }
  info() {
    if (this.at) return this.at.f0 > 0 ? [noteName(hzToMidi(this.at.f0)), noteName(this.at.target)] : null;
    return this.vo ? [null, noteName(this.vo.notes[0])] : null;
  }
}
