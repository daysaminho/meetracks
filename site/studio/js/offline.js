// Tâches longues, hors de l'interface : analyse d'une instru et nettoyage d'une voix (analysis.py et cleanup.py).
import { FFT, Biquad } from './dsp.js';

const MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MIN = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const hann = n => Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n));

function frames(x, size, hop, cb) {
  const fft = new FFT(size), w = hann(size), re = new Float64Array(size), im = new Float64Array(size), h = size / 2 + 1;
  let f = 0; const mag = new Float64Array(h);
  for (let s = 0; s + size <= x.length; s += hop) {
    for (let i = 0; i < size; i++) { re[i] = x[s + i] * w[i]; im[i] = 0; }
    fft.run(re, im); for (let k = 0; k < h; k++) mag[k] = Math.hypot(re[k], im[k]) / (size / 2);
    cb(mag, f++);
  }
  return f;
}
export function detectKey(x, sr) {
  const size = 8192, chroma = new Float64Array(12), lo = Math.ceil(55 * size / sr), hi = Math.floor(2000 * size / sr);
  const cls = k => ((Math.round(69 + 12 * Math.log2(k * sr / size / 440)) % 12) + 12) % 12;
  const c = Array.from({ length: hi + 1 }, (_, k) => k ? cls(k) : 0);
  if (!frames(x, size, size / 2, m => { for (let k = lo; k <= hi; k++) if (m[k] > m[k - 1] && m[k] >= m[k + 1]) chroma[c[k]] += Math.sqrt(m[k]); })) return null;
  const corr = (a, b) => { const ma = a.reduce((s, v) => s + v) / 12, mb = b.reduce((s, v) => s + v) / 12; let n = 0, p = 0, q = 0; for (let i = 0; i < 12; i++) { n += (a[i] - ma) * (b[i] - mb); p += (a[i] - ma) ** 2; q += (b[i] - mb) ** 2; } return n / Math.sqrt(p * q || 1e-9); };
  let best = [-2];
  for (const [scale, prof] of [['Majeur', MAJ], ['Mineur', MIN]]) for (let key = 0; key < 12; key++) {
    const s = corr(Array.from(chroma), prof.map((_, i) => prof[(i - key + 12) % 12])); if (s > best[0]) best = [s, key, scale];
  }
  return best[0] > 0 ? { key: best[1], scale: best[2] } : null;
}
export function detectBpm(x, sr) {
  const hop = 256; if (x.length < sr * 5) return null;
  let prev = null; const on = [];
  frames(x, 1024, hop, m => { const l = m.map(v => Math.log1p(10 * v)); if (prev) { let s = 0; for (let k = 0; k < l.length; k++) if (l[k] > prev[k]) s += l[k] - prev[k]; on.push(s); } prev = l; });
  const fps = sr / hop, W = Math.floor(fps), n = on.length, cum = [0]; on.forEach((v, i) => cum.push(cum[i] + v));
  let o = on.map((v, i) => { const a = Math.max(0, i - (W >> 1)), b = Math.min(n, i + (W >> 1) + 1); return Math.max(0, v - (cum[b] - cum[a]) / W); });
  const mean = o.reduce((s, v) => s + v, 0) / n; o = o.map(v => v - mean); if (!o.some(v => v)) return null;
  const lo = Math.floor(fps * 60 / 200), hi = Math.ceil(fps), ac = new Float64Array(4 * hi + 3);
  for (let l = 0; l < ac.length && l < n; l++) { let s = 0; for (let i = 0; i + l < n; i++) s += o[i] * o[i + l]; ac[l] = s / (n - l); }
  const at = l => { const i = Math.floor(l); return ac[i] + (ac[i + 1] - ac[i]) * (l - i); };
  let best = 0, bpm = null;
  for (let l = lo; l <= hi; l += 0.05) {
    const b = 60 * fps / l, s = (at(l) + 0.5 * at(2 * l) + 0.25 * at(4 * l)) * Math.exp(-0.5 * (Math.log2(b / 110) / 0.9) ** 2);
    if (s > best) { best = s; bpm = b; }
  }
  if (!bpm) return null; bpm = Math.round(bpm * 10) / 10;
  return Math.abs(bpm - Math.round(bpm)) <= 0.3 ? Math.round(bpm) : bpm;
}

const zero = (mk, x) => { for (let p = 0; p < 2; p++) { const f = mk(); for (let i = 0; i < x.length; i++) x[i] = f.tick(x[i]); x.reverse(); } return x; };
function levels(x, hop = 480) {
  const r = []; for (let i = 0; i + hop <= x.length; i += hop) { let s = 0; for (let j = 0; j < hop; j++) s += x[i + j] ** 2; r.push(Math.sqrt(s / hop)); }
  const s = [...r].sort((a, b) => a - b), top = s[Math.floor(s.length * 0.95)] || 0, loud = r.filter(v => v > top * 0.1), quiet = r.filter(v => v < top * 0.1 && v > 1e-7);
  return { r, voice: loud.length ? Math.sqrt(loud.reduce((a, v) => a + v * v, 0) / loud.length) : 0, quiet: quiet.length >= 10 ? Math.sqrt(quiet.reduce((a, v) => a + v * v, 0) / quiet.length) : null };
}
function boxf(a, n) { // moyenne glissante centrée
  const h = n >> 1, out = new Float64Array(a.length); let s = 0;
  for (let i = -h; i < a.length; i++) { if (i + h < a.length) s += a[i + h]; if (i - h - 1 >= 0) s -= a[i - h - 1]; if (i >= 0) out[i] = s / (Math.min(a.length - 1, i + h) - Math.max(0, i - h) + 1); }
  return out;
}
function denoise(x, voice) {
  const N = 2048, H = 512, fft = new FFT(N), w = hann(N), h = N / 2 + 1, F = Math.ceil((x.length + N) / H), get = i => (i >= 0 && i < x.length ? x[i] : 0);
  const R = [], I = [], P = [], lev = [];
  for (let f = 0; f < F; f++) {
    const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = get(f * H - N / 2 + i) * w[i];
    fft.run(re, im); const p = new Float64Array(h); let s = 0; for (let k = 0; k < h; k++) { p[k] = re[k] ** 2 + im[k] ** 2; s += p[k]; }
    R.push(Float32Array.from(re.subarray(0, h))); I.push(Float32Array.from(im.subarray(0, h))); P.push(p); lev.push(Math.sqrt(s));
  }
  const rank = lev.filter(v => v > 1e-5).sort((a, b) => a - b); if (rank.length < 10) return x;
  const { r } = levels(x), share = r.filter(v => v < voice * 0.25).length / r.length, lim = rank[Math.min(rank.length - 1, Math.max(9, Math.floor(rank.length * share * 0.5)))];
  const noise = new Float64Array(h); let c = 0; P.forEach((p, f) => { if (lev[f] <= lim && lev[f] > 1e-5) { c++; for (let k = 0; k < h; k++) noise[k] += p[k]; } }); for (let k = 0; k < h; k++) noise[k] /= c || 1;
  const Pk = P.map(p => boxf(p, 3)), G = P.map((_, f) => { const g = new Float64Array(h); for (let k = 0; k < h; k++) { let s = 0, m = 0; for (let j = Math.max(0, f - 2); j <= Math.min(F - 1, f + 2); j++) { s += Pk[j][k]; m++; } g[k] = Math.max(0.2, Math.sqrt(Math.min(1, Math.max(0, 1 - 2 * noise[k] / Math.max(s / m, 1e-20))))); } return boxf(g, 3); });
  const y = new Float64Array(x.length);
  for (let f = 0; f < F; f++) {
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let k = 0; k < h; k++) { const g = (G[Math.max(0, f - 1)][k] + G[f][k] + G[Math.min(F - 1, f + 1)][k]) / 3; re[k] = R[f][k] * g; im[k] = I[f][k] * g; if (k && k < N / 2) { re[N - k] = re[k]; im[N - k] = -im[k]; } }
    fft.run(re, im, true); for (let i = 0; i < N; i++) { const t = f * H - N / 2 + i; if (t >= 0 && t < y.length) y[t] += re[i] * w[i] / 1.5; }
  }
  return y;
}
export function clean(input, sr) {
  let x = zero(() => Biquad.make('high', sr, 80), Float64Array.from(input)), { voice, quiet } = levels(x);
  if (voice < 1e-5) return Float32Array.from(x);
  if (quiet !== null && quiet > 1e-6) x = denoise(x, voice);
  // les « s » et « ch » trop forts
  const band = zero(() => Biquad.make('low', sr, 9000), zero(() => Biquad.make('high', sr, 5000), Float64Array.from(x)));
  const env = v => boxf(v.map(a => a * a), Math.floor(sr * 0.008) | 1).map(Math.sqrt), eb = env(band), ex = env(x);
  const ds = boxf(eb.map((v, i) => Math.min(1, Math.max(0.4, 0.35 / Math.max(v / Math.max(ex[i], 1e-6), 1e-6)))), Math.floor(sr * 0.006) | 1);
  for (let i = 0; i < x.length; i++) x[i] -= band[i] * (1 - ds[i]);
  // baisse les silences, sans couper le début ni la fin des mots
  const lv = levels(x, 240), th = Math.min(Math.max(lv.voice * 0.025, (lv.quiet || 0) * 2), lv.voice * 0.1), open = new Float64Array(lv.r.length).fill(0.05);
  lv.r.forEach((v, i) => { if (v > th) open.fill(1, Math.max(0, i - 12), i + 41); });
  const g = boxf(boxf(open, 9), 5); for (let i = 0; i < x.length; i++) { const p = i / 240 - 0.5, a = Math.max(0, Math.min(g.length - 1, Math.floor(p))), b = Math.min(g.length - 1, a + 1); x[i] *= g[a] + (g[b] - g[a]) * Math.max(0, Math.min(1, p - a)); }
  // niveau régulier, crêtes tenues
  const gain = Math.min(0.126 / levels(x).voice, 30), want = x.map(v => Math.min(1, 0.85 / Math.max(Math.abs(v * gain), 1e-9))), mn = new Float64Array(x.length), q = []; let hd = 0;
  for (let i = 0; i < x.length + 240; i++) { if (i < x.length) { while (q.length > hd && want[q[q.length - 1]] >= want[i]) q.pop(); q.push(i); } while (q[hd] < i - 480) hd++; if (i >= 240) mn[i - 240] = want[q[hd]]; }
  const lg = boxf(mn, 481); return Float32Array.from(x, (v, i) => v * gain * lg[i]);
}
if (typeof self !== 'undefined' && typeof window === 'undefined' && self.postMessage) self.onmessage = ({ data: { id, job, x, sr } }) => {
  try { const r = job === 'clean' ? clean(x, sr) : { bpm: detectBpm(x, sr), key: detectKey(x, sr) }; self.postMessage({ id, r }); } catch (e) { self.postMessage({ id, err: String(e) }); }
};
