import { Mp3Encoder } from './lame.js';
self.onmessage = ({ data: { l, r, sr, kbps } }) => {
  const enc = new Mp3Encoder(2, sr, kbps), N = 1152, i16 = a => Int16Array.from(a, v => Math.max(-1, Math.min(1, v)) * 32767), out = [];
  for (let i = 0; i < l.length; i += N) { const b = enc.encodeBuffer(i16(l.subarray(i, i + N)), i16(r.subarray(i, i + N))); if (b.length) out.push(new Uint8Array(b)); }
  const b = enc.flush(); if (b.length) out.push(new Uint8Array(b)); self.postMessage(new Blob(out, { type: 'audio/mpeg' }));
};
