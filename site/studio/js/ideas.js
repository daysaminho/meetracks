// Idées de départ par style et suites d'accords. Tout est composé ici, à partir de la gamme du projet.
import { SCALES } from './dsp.js';

const rnd = a => a[Math.floor(Math.random() * a.length)], chance = p => Math.random() < p;
const H8 = [0, 2, 4, 6, 8, 10, 12, 14], H16 = [...Array(16).keys()];
// batterie : une mesure de 16 cases par ligne ; plusieurs versions au choix
export const STYLES = {
  'Trap': { about: 'Lourd et sombre', bpm: [132, 150], kit: 'Trap', bass: 'Basse 808', lead: ['Cloche', 'Pluck', 'Piano électrique'], pad: 'Nappe', chords: 'long', kick: [[0, 7, 10], [0, 3, 10], [0, 6, 11]], back: { 2: [8] }, hat: H8, roll: 0.55, open: 0.3, notes: 5 },
  'Drill': { about: 'Nerveux, saccadé', bpm: [138, 145], kit: 'Trap', bass: 'Basse 808', lead: ['Piano électrique', 'Cordes', 'Cloche'], pad: 'Cordes', chords: 'long', kick: [[0, 10], [0, 3, 10], [0, 7, 13]], back: { 1: [6, 14] }, hat: [0, 3, 6, 8, 11, 14], roll: 0.5, perc: [5], notes: 6 },
  'Boom bap': { about: 'Old school, posé', bpm: [84, 94], kit: 'Boom bap', bass: 'Basse 808', lead: ['Piano électrique', 'Pluck'], pad: 'Piano électrique', chords: 'pose', kick: [[0, 7, 10], [0, 2, 10], [0, 9, 10]], back: { 1: [4, 12] }, hat: H8, roll: 0.1, open: 0.35, notes: 5 },
  'Afro': { about: 'Dansant, ensoleillé', bpm: [98, 108], kit: 'Électro', bass: 'Basse 808', lead: ['Pluck', 'Cloche'], pad: 'Piano électrique', chords: 'contre', kick: [[0, 4, 8, 12], [0, 8, 14], [0, 6, 8]], back: { 1: [3, 6, 11, 14] }, hat: [2, 6, 10, 14], roll: 0.15, perc: [0, 3, 7, 10], notes: 7 },
  'R&B': { about: 'Doux, pour chanter', bpm: [68, 82], kit: 'Boom bap', bass: 'Basse 808', lead: ['Piano électrique', 'Cloche'], pad: 'Piano électrique', chords: 'pose', kick: [[0, 7], [0, 10], [0, 3, 10]], back: { 2: [4, 12] }, hat: H8, roll: 0.35, notes: 4 },
  'Club': { about: 'Quatre temps, énergie', bpm: [122, 130], kit: 'Électro', bass: 'Lead', lead: ['Pluck', 'Lead'], pad: 'Nappe', chords: 'contre', kick: [[0, 4, 8, 12]], back: { 2: [4, 12] }, hat: [2, 6, 10, 14], roll: 0.1, open: 0.2, hat16: true, notes: 7 },
};
export const PROGS = {
  Mineur: { 'Triste': [0, 5, 2, 6], 'Sombre': [0, 0, 5, 4], 'Planant': [5, 6, 0, 0], 'Tendu': [0, 3, 5, 4], 'Épique': [0, 6, 5, 6] },
  Majeur: { 'Joyeux': [0, 4, 5, 3], 'Doux': [0, 5, 3, 4], 'Nostalgique': [5, 3, 0, 4], 'Lumineux': [0, 3, 0, 4], 'Rêveur': [3, 4, 2, 5] },
};
export const FEELS = { 'Longs': 'long', 'Posés': 'pose', 'Rythmés': 'contre', 'Arpège': 'arp' };
/** Les accords demandent une gamme de 7 notes : penta mineure et chromatique empruntent la mineure. */
export const base = scale => (scale === 'Majeur' ? 'Majeur' : 'Mineur');
const note = (key, scale, deg) => key + SCALES[base(scale)][((deg % 7) + 7) % 7] + 12 * Math.floor(deg / 7);
/** Accord de trois notes, placé au plus près du précédent pour que ça coule. */
export function chord(key, scale, deg, near = 62) {
  const pcs = [0, 2, 4].map(d => ((note(key, scale, deg + d) % 12) + 12) % 12); let best = null, bd = 1e9;
  for (let root = near - 12; root <= near + 6; root++) if (pcs.includes(((root % 12) + 12) % 12)) {
    const c = pcs.map(p => root + (((p - root) % 12) + 12) % 12).sort((a, b) => a - b), d = Math.abs(c.reduce((s, v) => s + v) / 3 - near); if (d < bd) { bd = d; best = c; }
  }
  return best;
}
export function progression(key, scale, prog, feel, near = 62) {
  const out = [], hits = { long: [[0, 16]], pose: [[0, 6], [6, 4], [10, 6]], contre: [[2, 2], [6, 2], [10, 2], [14, 2]] }[feel];
  prog.forEach((deg, b) => {
    const c = chord(key, scale, deg, near);
    if (feel === 'arp') [0, 1, 2, 1, 0, 1, 2, 1].forEach((k, i) => out.push({ p: c[k] + (i > 3 && k === 0 ? 12 : 0), t: b * 16 + i * 2, l: 2, v: i ? 0.7 : 0.85 }));
    else for (const [t, l] of hits) for (const p of c) out.push({ p, t: b * 16 + t, l, v: 0.7 });
  });
  return out;
}
function drums(S) {
  const n = [], k = rnd(S.kick), k2 = chance(0.6) ? rnd(S.kick) : k, put = (p, t, v = 0.9) => { if (!n.some(q => q.p === p && q.t === t)) n.push({ p, t, l: 1, v }); }, kicks = [];
  for (let b = 0; b < 4; b++) {
    const kk = b % 2 ? k2 : k; kk.forEach(t => { put(0, b * 16 + t); kicks.push(b * 16 + t); });
    for (const [p, a] of Object.entries(S.back)) a.forEach(t => put(+p, b * 16 + t));
    (S.hat16 && b % 2 ? H16 : S.hat).forEach(t => put(3, b * 16 + t, t % 4 ? 0.55 : 0.8));
    if (chance(S.roll)) { const s = rnd([4, 6, 12, 13]); for (let i = 0; i < 3; i++) if (s + i < 16) put(3, b * 16 + s + i, 0.5 + i * 0.12); }
    if (S.perc) S.perc.forEach(t => put(5, b * 16 + t, 0.6)); if (S.open && chance(S.open + b * 0.1)) put(4, b * 16 + 14, 0.6);
  }
  if (chance(0.6)) [60, 62, 63].forEach((t, i) => put(+rnd(Object.keys(S.back)), t, 0.6 + i * 0.12)); // petite relance avant de repartir
  return { n, kicks };
}
function bassline(key, scale, prog, kicks, club) {
  const out = [], low = p => { while (p > 43) p -= 12; while (p < 32) p += 12; return p; };
  prog.forEach((deg, b) => {
    const r = low(note(key, scale, deg)), f = low(note(key, scale, deg + 4)), at = club ? [2, 6, 10, 14] : kicks.filter(t => t >= b * 16 && t < b * 16 + 16).map(t => t % 16); if (!club && !at.includes(0)) at.unshift(0);
    at.forEach((t, i) => out.push({ p: i === at.length - 1 && at.length > 2 && chance(0.35) ? f : r, t: b * 16 + t, l: Math.min(club ? 2 : 8, (at[i + 1] ?? 16) - t), v: 0.85 }));
  });
  return out;
}
function melody(key, scale, prog, count) {
  // un motif de deux mesures, repris avec une autre fin : c'est ce qui le rend facile à retenir
  const slots = [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14], rh = [0, 1].map(() => { const s = new Set([rnd([0, 0, 2])]); while (s.size < count) s.add(rnd(slots)); return [...s].sort((a, b) => a - b); }), steps = rh.map(r => r.map(() => rnd([-2, -1, -1, 1, 1, 2, 0]))), out = [];
  const pcs = SCALES[scale === 'Chromatique' ? 'Mineur' : scale].map(d => (key + d) % 12), inS = p => pcs.includes(p % 12), move = (p, d) => { const s = Math.sign(d); for (let k = Math.abs(d); k > 0;) { p += s; if (inS(p)) k--; } return p; };
  let p = chord(key, scale, prog[0], 74)[1];
  prog.forEach((deg, b) => {
    const c = chord(key, scale, deg, 74), r = rh[b % 2], all = [...c.map(v => v - 12), ...c, ...c.map(v => v + 12)];
    r.forEach((t, i) => {
      p = b === 3 && i > r.length - 3 ? move(p, rnd([-1, 1])) : move(p, steps[b % 2][i]); while (!inS(p)) p++;
      if (t % 8 === 0 || i === r.length - 1) p = all.reduce((a, v) => (Math.abs(v - p) < Math.abs(a - p) ? v : a)); // temps forts : une note de l'accord
      if (p > 86) p -= 12; if (p < 64) p += 12; out.push({ p, t: b * 16 + t, l: Math.max(1, Math.min(6, (r[i + 1] ?? 16) - t)), v: t % 8 ? 0.7 : 0.85 });
    });
  });
  return out;
}
export function idea(style, { key, scale, bpm } = {}) {
  const S = STYLES[style]; scale ??= style === 'Afro' && chance(0.4) || style === 'R&B' && chance(0.4) ? 'Majeur' : 'Mineur'; key ??= Math.floor(Math.random() * 12);
  bpm ??= S.bpm[0] + Math.floor(Math.random() * (S.bpm[1] - S.bpm[0] + 1)); const prog = rnd(Object.values(PROGS[base(scale)])), d = drums(S);
  return { key, scale, bpm, tracks: [
    { type: 'drums', name: 'Batterie', kit: S.kit, vol: S.kit === 'Électro' ? 0.44 : 0.5, notes: d.n }, { type: 'keys', name: 'Basse', inst: S.bass, vol: S.bass === 'Lead' ? 0.62 : 0.52, notes: bassline(key, scale, prog, d.kicks, style === 'Club') },
    { type: 'keys', name: 'Accords', inst: S.pad, vol: S.pad === 'Piano électrique' ? 0.56 : 0.7, fx: { reverb: 0.2, low: -4 }, notes: progression(key, scale, prog, S.chords) }, { type: 'keys', name: 'Mélodie', inst: rnd(S.lead), vol: 0.68, fx: { reverb: 0.18, delay: 0.18 }, notes: melody(key, scale, prog, S.notes) }] };
}
