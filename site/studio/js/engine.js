import { reverbIR, voiceLatency } from './dsp.js';
import { drumBuffer, playNote } from './sounds.js';

export const FIGURES = { 'Double croche': 0.25, 'Croche': 0.5, 'Croche pointée': 0.75, 'Noire': 1, 'Noire pointée': 1.5 };
export const FINISH = { 'Aucune': null, 'Chaleur': { low: 2.5, high: 0.5, gain: 2, a: 0.25 }, 'Clarté': { low: 0.5, high: 3, gain: 2.5, a: 0.25 }, 'Fort': { low: 1.5, high: 1.5, gain: 6, a: 0.45 } };
export const FX = { mode: 'Normal', pitch: 0, retune: 0, harmonies: false, carrier: 'Suit ma voix', cut: false, low: 0, mid: 0, high: 0, comp: 0, delay: 0, fig: 'Croche', fb: 0.35, reverb: 0 };
const LIM = 240 / 48000, irs = new Map();
const voiceOn = f => f.mode !== 'Normal' || f.pitch !== 0;
export const beat = p => 60 / p.bpm;
export const clipStart = (p, c) => (c.notes ? c.start * beat(p) : c.start);
export const clipDur = (p, c) => (c.notes ? c.len * beat(p) : c.dur);
export const projectEnd = p => Math.max(0, ...p.tracks.flatMap(t => t.clips.map(c => clipStart(p, c) + clipDur(p, c))));

class Strip {
  constructor(ctx, out) {
    this.ctx = ctx; const g = v => { const n = ctx.createGain(); if (v !== undefined) n.gain.value = v; return n; }, bq = (t, f, q) => { const n = ctx.createBiquadFilter(); n.type = t; n.frequency.value = f; if (q) n.Q.value = q; return n; };
    this.in = g(); this.post = g(); this.cut = bq('highpass', 10); this.low = bq('lowshelf', 160); this.mid = bq('peaking', 1200, 0.8); this.high = bq('highshelf', 5500);
    this.dyn = ctx.createDynamicsCompressor(); this.dyn.attack.value = 0.005; this.dyn.release.value = 0.12; this.dyn.knee.value = 8;
    this.pre = g(); this.dl = ctx.createDelay(2.5); this.fb = g(0); this.dw = g(0); this.sum = g(); this.dry = g(); this.rw = g(0);
    const id = ctx.sampleRate; if (!irs.has(id)) irs.set(id, reverbIR(id));
    this.rev = ctx.createConvolver(); this.rev.normalize = false; const b = ctx.createBuffer(2, irs.get(id)[0].length, id); irs.get(id).forEach((c, i) => b.copyToChannel(c, i)); this.rev.buffer = b;
    this.pan = ctx.createStereoPanner(); this.fader = g(0); this.meter = ctx.createAnalyser(); this.meter.fftSize = 1024;
    this.post.connect(this.cut).connect(this.low).connect(this.mid).connect(this.high);
    this.pre.connect(this.sum); this.pre.connect(this.dl).connect(this.dw).connect(this.sum); this.dl.connect(this.fb).connect(this.dl);
    this.sum.connect(this.dry).connect(this.pan); this.sum.connect(this.rev).connect(this.rw).connect(this.pan);
    this.pan.connect(this.fader).connect(this.meter); this.fader.connect(out);
  }
  voiceNode(p, live, params) { const n = new AudioWorkletNode(this.ctx, 'voice', { numberOfInputs: 1, outputChannelCount: [1], processorOptions: { live, params } }); n.port.onmessage = e => { this.note = e.data; }; return n; }
  apply(p, t, audible) {
    const f = t.fx, now = this.ctx.currentTime, set = (a, v) => (this.ready ? a.setTargetAtTime(v, now, 0.015) : (a.value = v));
    const params = this.params = { mode: f.mode, pitch: f.pitch, retune: f.retune, harmonies: f.harmonies, carrier: f.carrier, key: p.key, scale: p.scale }, on = voiceOn(f) && t.type === 'audio';
    if (on !== this.von) {
      this.in.disconnect(); if (this.voice) { this.voice.port.postMessage('stop'); this.voice.disconnect(); this.voice = null; } this.note = null;
      if (on) { this.voice = this.voiceNode(p, false, params); this.in.connect(this.voice).connect(this.post); } else this.in.connect(this.post);
      this.von = on;
    } else if (on) this.voice.port.postMessage(params);
    set(this.cut.frequency, f.cut ? 100 : 10); set(this.low.gain, f.low); set(this.mid.gain, f.mid); set(this.high.gain, f.high);
    const c = f.comp > 0;
    if (c !== this.con) { this.high.disconnect(); this.dyn.disconnect(); if (c) this.high.connect(this.dyn).connect(this.pre); else this.high.connect(this.pre); this.con = c; }
    if (c) { set(this.dyn.threshold, -10 - 26 * f.comp); set(this.dyn.ratio, 1.5 + 4.5 * f.comp); }
    let ms = beat(p) * FIGURES[f.fig]; while (ms > 2.4) ms /= 2;
    set(this.dl.delayTime, ms); set(this.dw.gain, f.delay); set(this.fb.gain, f.delay ? f.fb : 0); set(this.dry.gain, 1 - 0.4 * f.reverb); set(this.rw.gain, f.reverb * 3);
    set(this.pan.pan, t.pan); set(this.fader.gain, audible ? t.vol ** 2 * 1.5625 : 0); // 0,8 = 0 dB
    this.lat = (on ? voiceLatency(params) / this.ctx.sampleRate : 0) + (c ? 0.006 : 0); this.ready = true;
  }
}
const audible = (p, t) => !t.mute && (t.solo || !p.tracks.some(o => o.solo));

class Graph {
  constructor(ctx) {
    this.ctx = ctx; this.strips = new Map(); this.bus = ctx.createGain(); this.lo = ctx.createBiquadFilter(); this.lo.type = 'lowshelf'; this.lo.frequency.value = 140;
    this.hi = ctx.createBiquadFilter(); this.hi.type = 'highshelf'; this.hi.frequency.value = 7000; this.glue = ctx.createDynamicsCompressor(); this.vol = ctx.createGain();
    this.lim = new AudioWorkletNode(ctx, 'limiter', { outputChannelCount: [2] }); this.meter = ctx.createAnalyser(); this.meter.fftSize = 1024;
    this.bus.connect(this.lo).connect(this.hi); this.vol.connect(this.lim).connect(ctx.destination); this.lim.connect(this.meter);
  }
  sync(p) {
    for (const [id, s] of this.strips) if (!p.tracks.some(t => t.id === id)) { s.fader.disconnect(); s.voice?.port.postMessage('stop'); this.strips.delete(id); }
    for (const t of p.tracks) { let s = this.strips.get(t.id); if (!s) this.strips.set(t.id, s = new Strip(this.ctx, this.bus)); s.apply(p, t, audible(p, t)); }
    const f = FINISH[p.finish]; this.lo.gain.value = f?.low || 0; this.hi.gain.value = f?.high || 0; this.vol.gain.value = p.vol ** 2 * 1.5625 * 10 ** ((f?.gain || 0) / 20);
    if (!!f !== this.fon) { this.hi.disconnect(); this.glue.disconnect(); if (f) this.hi.connect(this.glue).connect(this.vol); else this.hi.connect(this.vol); this.fon = !!f; }
    if (f) { this.glue.threshold.value = -8 - 20 * f.a; this.glue.ratio.value = 1.5 + 2 * f.a; this.glue.attack.value = 0.02; this.glue.release.value = 0.2; }
  }
}

/** Le son d'une ligne de batterie : celui déposé par la personne, sinon celui du kit. `at` saute le silence du début. */
const heads = new WeakMap();
export function drumSound(ctx, bufs, t, row) {
  const b = t.samples?.[row] && bufs.get(t.samples[row].id); if (!b) return { b: drumBuffer(ctx, t.kit, row), at: 0 };
  if (!heads.has(b)) { const x = b.getChannelData(0); let i = 0; while (i < x.length && Math.abs(x[i]) < 0.01) i++; heads.set(b, i < x.length ? Math.max(0, i / b.sampleRate - 0.002) : 0); } return { b, at: heads.get(b) };
}
/** Notes d'un clip entre deux temps (le motif se répète sur toute la longueur du clip). */
function* events(p, c, from, to) {
  const b = beat(p), L = c.bars * 4;
  for (let k = Math.max(0, Math.floor((from / b - c.start) / L)); k * L < c.len && (c.start + k * L) * b < to; k++) for (const n of c.notes) {
    const at = k * L + n.t / 4; if (at >= c.len) continue; const s = (c.start + at) * b; if (s >= from && s < to) yield { s, n, d: Math.min(n.l / 4, c.len - at) * b };
  }
}
function scheduleNotes(ctx, g, p, bufs, from, to, at, only, live) {
  for (const t of p.tracks) if (t.type !== 'audio' && (!only || only === t.id)) for (const c of t.clips) for (const e of events(p, c, from, to)) {
    const s = g.strips.get(t.id), when = Math.max(ctx.currentTime, at(e.s) - s.lat);
    if (t.type === 'drums') { const n = ctx.createBufferSource(); const q = drumSound(ctx, bufs, t, e.n.p); n.buffer = q.b; const v = ctx.createGain(); v.gain.value = e.n.v ?? 0.9; n.connect(v).connect(s.in); n.start(when, q.at); live?.(n, n); }
    else live ? live(playNote(ctx, s.in, t.inst, e.n.p, when, e.d, e.n.v ?? 0.8)) : playNote(ctx, s.in, t.inst, e.n.p, when, e.d, e.n.v ?? 0.8);
  }
}
function scheduleAudio(ctx, g, p, bufs, from, to, at, only, skip, live) {
  for (const t of p.tracks) if (t.type === 'audio' && t.id !== skip && (!only || only === t.id)) for (const c of t.clips) {
    const b = bufs.get(c.audio), s = Math.max(c.start, from), e = Math.min(c.start + c.dur, to); if (!b || e - s < 0.002) continue;
    const st = g.strips.get(t.id), n = ctx.createBufferSource(), v = ctx.createGain(), t0 = Math.max(ctx.currentTime, at(s) - st.lat), len = e - s, fi = Math.max(0.004, c.fi || 0), fo = Math.max(0.004, c.fo || 0);
    const lvl = x => c.gain * Math.max(0, Math.min(1, x / fi, (c.dur - x) / fo)), x0 = s - c.start, x1 = e - c.start;
    v.gain.setValueAtTime(s > c.start ? 0 : lvl(x0), t0); if (s > c.start) v.gain.linearRampToValueAtTime(lvl(x0 + 0.004), t0 + 0.004);
    for (const k of [fi, c.dur - fo]) if (k > x0 + 0.004 && k < x1) v.gain.linearRampToValueAtTime(lvl(k), t0 + k - x0);
    v.gain.linearRampToValueAtTime(e < c.start + c.dur - 0.001 ? lvl(x1) : 0, t0 + len);
    n.buffer = b; n.connect(v).connect(st.in); n.start(t0, c.off + x0, len); live?.(n);
  }
}

export class Engine {
  constructor() { this.bufs = new Map(); this.playing = false; this.pos0 = 0; this.live = new Set(); this.passes = []; this.metro = false; }
  async init() {
    if (this.ctx) return; const ctx = this.ctx = new AudioContext({ latencyHint: 'interactive', sampleRate: 48000 });
    await (this.ready = ctx.audioWorklet.addModule(new URL('./worklet.js', import.meta.url))); this.g = new Graph(ctx); this.click = ctx.createGain(); this.click.gain.value = 0.35; this.click.connect(ctx.destination);
  }
  async decode(blob) { await this.init(); return this.ctx.decodeAudioData(await blob.arrayBuffer()); }
  sync(p) { this.p = p; if (this.g) this.g.sync(p); }
  keep(n) { this.live.add(n); if (n.addEventListener) n.addEventListener('ended', () => this.live.delete(n)); if (this.live.size > 900) this.live.delete(this.live.values().next().value); }
  get pos() {
    if (!this.playing) return this.pos0; const t = this.ctx.currentTime; let a = this.passes[0];
    for (const x of this.passes) if (x.t0 <= t) a = x; return Math.max(a.from, Math.min(a.to, a.from + t - a.t0));
  }
  pass(t0, from, to) {
    const x = { t0, from, to, done: from }; this.passes.push(x); if (this.passes.length > 3) this.passes.shift();
    scheduleAudio(this.ctx, this.g, this.p, this.bufs, from, to, s => t0 + s - from, null, this.recTrack, n => this.keep(n)); return x;
  }
  async play(pos = this.pos0, { rec = null, countIn = 0 } = {}) {
    await this.init(); await this.ready; await this.ctx.resume(); this.halt(); this.g.sync(this.p); this.recTrack = rec; const p = this.p, lp = !rec && p.loop.on && pos < p.loop.b ? p.loop.b : Infinity, t0 = this.ctx.currentTime + 0.12 + countIn;
    this.pos0 = pos; this.playing = true; this.t0 = t0; this.passes = []; this.pass(t0, pos, lp);
    for (let k = 0; k * beat(p) < countIn - 0.01; k++) this.tick(t0 - countIn + k * beat(p), k % 4 === 0);
    this.pump(); this.timer = setInterval(() => this.pump(), 50); return t0;
  }
  tick(t, strong) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.value = strong ? 1600 : 1050; g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05); o.connect(g).connect(this.click); o.start(t); o.stop(t + 0.06); this.keep(o); }
  pump() {
    const p = this.p, h = this.ctx.currentTime + 0.35; let x = this.passes.at(-1);
    for (let guard = 0; guard < 20; guard++) {
      const end = Math.min(x.to, x.from + h - x.t0);
      if (end > x.done) {
        const at = s => x.t0 + s - x.from; scheduleNotes(this.ctx, this.g, p, this.bufs, x.done, end, at, null, n => this.keep(n));
        if (this.metro) for (let b = Math.ceil(x.done / beat(p) - 1e-6); b * beat(p) < end - 1e-6; b++) this.tick(at(b * beat(p)), b % 4 === 0);
        x.done = end;
      }
      if (x.done < x.to || x.to === Infinity) break; const len = p.loop.b - p.loop.a; if (len < 0.1) break; x = this.pass(x.t0 + x.to - x.from, p.loop.a, p.loop.b);
    }
    if (!this.recTrack && x.to === Infinity && this.pos > Math.max(projectEnd(p), this.pos0) + 0.3) this.onend?.();
  }
  halt() { clearInterval(this.timer); for (const n of this.live) try { n.kill ? n.kill() : n.stop(); } catch { /* fini */ } this.live.clear(); this.playing = false; }
  stop() { const q = this.pos; this.halt(); this.recTrack = null; this.pos0 = q; }
  /** Après une modification pendant la lecture : reprend au même endroit. */
  refresh() { if (this.playing && !this.recTrack) this.play(this.pos); }

  // ------------------------------------------------------------ micro
  async openMic(id) {
    await this.init(); await this.ready; await this.ctx.resume(); if (this.mic && this.micId === id && this.mic.stream.active) return; this.closeMic();
    const c = { echoCancellation: false, noiseSuppression: false, autoGainControl: false }; if (id) c.deviceId = { exact: id };
    const stream = await navigator.mediaDevices.getUserMedia({ audio: c }), src = this.ctx.createMediaStreamSource(stream), meter = this.ctx.createAnalyser(); meter.fftSize = 1024; src.connect(meter); this.mic = { stream, src, meter }; this.micId = id;
  }
  closeMic() { if (this.mic) { this.monitor(null); this.mic.stream.getTracks().forEach(t => t.stop()); this.mic.src.disconnect(); this.mic = null; } }
  /** S'entendre dans le casque, avec les effets de la piste. */
  monitor(track) {
    if (this.mon) { this.mic?.src.disconnect(this.mon.in); this.mon.in.disconnect(); this.mon.v?.port.postMessage('stop'); this.mon.v?.disconnect(); this.mon = null; }
    if (!track || !this.mic) return; const s = this.g.strips.get(track.id), i = this.ctx.createGain(); this.mic.src.connect(i);
    this.mon = { in: i, id: track.id }; if (s.von) { this.mon.v = s.voiceNode(this.p, true, s.params); i.connect(this.mon.v).connect(s.post); } else i.connect(s.post);
  }
  latency() {
    const cal = +localStorage.getItem('mt-calib'), man = +(localStorage.getItem('mt-decal') || 0) / 1000; if (cal) return cal + LIM + man;
    return (this.ctx.baseLatency || 0) + (this.ctx.outputLatency || 0) + (this.mic?.stream.getAudioTracks()[0].getSettings().latency || 0.01) + LIM + man;
  }
  capture() {
    const n = new AudioWorkletNode(this.ctx, 'recorder', { numberOfOutputs: 1 }), sink = this.ctx.createGain(); sink.gain.value = 0; const c = { node: n, parts: [] };
    n.port.onmessage = e => { c.parts.push(e.data); c.onpart?.(e.data); }; this.mic.src.connect(n).connect(sink).connect(this.ctx.destination);
    c.close = () => { n.port.postMessage(0); this.mic?.src.disconnect(n); n.disconnect(); };
    c.slice = (t, len) => { const f0 = Math.round(t * this.ctx.sampleRate), out = new Float32Array(Math.max(0, Math.round(len * this.ctx.sampleRate))); for (const { at, data } of c.parts) { const o = at - f0; if (o >= out.length || o + data.length <= 0) continue; const a = Math.max(0, -o); out.set(data.subarray(a, Math.min(data.length, out.length - o)), o + a); } return out; };
    return c;
  }
  async record(track, pos, countIn) { this.cap = this.capture(); this.rec0 = pos; this.recT0 = await this.play(pos, { rec: track.id, countIn }); }
  async finishRecord() {
    const lat = this.latency(), len = this.ctx.currentTime - this.recT0; this.stop(); await new Promise(r => setTimeout(r, (lat + 0.08) * 1000)); this.cap.close();
    const x = len > 0.15 ? this.cap.slice(this.recT0 + lat, len) : null; this.cap = null; return x && { x, start: this.rec0 };
  }
  /** Joue des clics et mesure quand le micro les entend. */
  async calibrate() {
    this.stop(); const c = this.capture(), t0 = this.ctx.currentTime + 0.4, sr = this.ctx.sampleRate, d = [];
    for (let k = 0; k < 6; k++) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(), t = t0 + k * 0.5; o.frequency.value = 1800; g.gain.setValueAtTime(0.9, t); g.gain.setValueAtTime(0, t + 0.012); o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + 0.02); }
    await new Promise(r => setTimeout(r, 3800)); c.close();
    for (let k = 0; k < 6; k++) { const w = c.slice(t0 + k * 0.5, 0.42), a = w.map(Math.abs), mx = Math.max(...a), avg = a.reduce((s, v) => s + v, 0) / a.length; if (mx > 0.004 && mx > avg * 6) d.push(a.findIndex(v => v > mx * 0.4) / sr); }
    d.sort((a, b) => a - b); const m = d[d.length >> 1]; if (d.length < 4 || d.filter(v => Math.abs(v - m) < 0.006).length < 4) return null; localStorage.setItem('mt-calib', m); return m;
  }

  // ------------------------------------------------------------ export
  async render(p, only = null) {
    const sr = 48000, pre = 0.1, len = projectEnd(p) + 4, ctx = new OfflineAudioContext(2, Math.ceil((len + pre) * sr), sr); await ctx.audioWorklet.addModule(new URL('./worklet.js', import.meta.url));
    const g = new Graph(ctx), at = s => s + pre, q = only ? { ...p, finish: 'Aucune', tracks: p.tracks.map(t => ({ ...t, solo: false, mute: t.id !== only })) } : p; g.sync(q);
    scheduleAudio(ctx, g, q, this.bufs, 0, len, at, only); scheduleNotes(ctx, g, q, this.bufs, 0, len, at, only);
    const b = await ctx.startRendering(), o = Math.round((pre + LIM) * sr), ch = [0, 1].map(c => b.getChannelData(c).slice(o)); let e = ch[0].length; const min = Math.ceil(projectEnd(p) * sr);
    while (e > min && Math.abs(ch[0][e - 1]) < 4e-4 && Math.abs(ch[1][e - 1]) < 4e-4) e--; const F = Math.min(e, 2400); ch.forEach(c => { for (let i = 0; i < F; i++) c[e - 1 - i] *= i / F; });
    return ch.map(c => c.subarray(0, e));
  }
}
