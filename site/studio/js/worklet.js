import { Voice, LOOK } from './dsp.js';

class VoiceNode extends AudioWorkletProcessor {
  constructor({ processorOptions: o }) {
    super(); this.live = !!o.live; this.on = true; this.x = new Float64Array(128); this.y = new Float64Array(128); this.quiet = 0; this.n = 0;
    this.set(o.params);
    this.port.onmessage = ({ data }) => { if (data === 'stop') this.on = false; else this.set(data); };
  }
  set(p) { if (!this.p || p.mode !== this.p.mode) this.v = new Voice(sampleRate, p.mode, this.live ? 0 : LOOK); this.p = p; }
  process([inp], [out]) {
    const { x, y } = this, c = inp.length; let e = 0;
    for (let i = 0; i < 128; i++) { let s = 0; for (let k = 0; k < c; k++) s += inp[k][i]; x[i] = c ? s / c : 0; e += Math.abs(x[i]); }
    this.quiet = e > 1e-6 ? 0 : this.quiet + 1;
    if (this.quiet > 3000) return this.on;
    this.v.process(x, y, this.p);
    for (const ch of out) ch.set(y);
    if (++this.n % 24 === 0) this.port.postMessage(this.v.info());
    return this.on;
  }
}
registerProcessor('voice', VoiceNode);

class Recorder extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(2048); this.i = 0; this.on = true; this.port.onmessage = () => { this.on = false; }; }
  process([inp]) {
    if (!this.i) this.at = currentFrame;
    const c = inp.length;
    for (let i = 0; i < 128; i++) { let s = 0; for (let k = 0; k < c; k++) s += inp[k][i]; this.b[this.i++] = c ? s / c : 0; }
    if (this.i === 2048) { this.port.postMessage({ at: this.at, data: this.b }, [this.b.buffer]); this.b = new Float32Array(2048); this.i = 0; }
    return this.on;
  }
}
registerProcessor('recorder', Recorder);

/** Limiteur du master : regarde 5 ms en avance, aucune crête au-dessus de -1 dB. */
class Limiter extends AudioWorkletProcessor {
  constructor() {
    super(); this.L = 240; this.d = [new Float32Array(240), new Float32Array(240)]; this.i = 0; this.t = 0;
    this.qv = new Float64Array(256); this.qt = new Float64Array(256); this.h = 0; this.e = 0; // file des minimums
    this.box = new Float64Array(240).fill(1); this.sum = 240;
  }
  process([inp], [out]) {
    if (!inp.length) { for (const o of out) o.fill(0); }
    const top = 0.891, L = this.L;
    for (let i = 0; i < 128; i++) {
      const l = inp[0] ? inp[0][i] : 0, r = inp[1] ? inp[1][i] : l, pk = Math.max(Math.abs(l), Math.abs(r)), w = pk > top ? top / pk : 1;
      while (this.e > this.h && this.qv[(this.e - 1) & 255] >= w) this.e--;
      this.qv[this.e & 255] = w; this.qt[this.e++ & 255] = this.t;
      while (this.qt[this.h & 255] <= this.t - L) this.h++;
      const m = this.qv[this.h & 255]; this.sum += m - this.box[this.i]; this.box[this.i] = m;
      const g = Math.min(1, this.sum / L);
      const a = this.d[0][this.i], b = this.d[1][this.i]; this.d[0][this.i] = l; this.d[1][this.i] = r;
      out[0][i] = a * g; if (out[1]) out[1][i] = b * g;
      this.i = (this.i + 1) % L; this.t++;
      if (!(this.t % 48000)) { let s = 0; for (const v of this.box) s += v; this.sum = s; }
    }
    return true;
  }
}
registerProcessor('limiter', Limiter);
