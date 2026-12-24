// Projets et sons gardés dans le navigateur (IndexedDB). Rien ne part sur Internet.
let dbp;
const db = () => dbp ||= new Promise((ok, ko) => {
  const r = indexedDB.open('meetracks', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('projects', { keyPath: 'id' }); r.result.createObjectStore('audio', { keyPath: 'id' }); };
  r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error);
});
async function tx(store, mode, fn) {
  const d = await db();
  return new Promise((ok, ko) => { const t = d.transaction(store, mode), q = fn(t.objectStore(store)); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => ko(t.error || new Error('Stockage plein')); });
}
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
export const listProjects = async () => (await tx('projects', 'readonly', s => s.getAll())).sort((a, b) => b.date - a.date);
export const saveProject = p => tx('projects', 'readwrite', s => s.put(p));
export const getProject = id => tx('projects', 'readonly', s => s.get(id));
export const putAudio = (id, blob, name) => tx('audio', 'readwrite', s => s.put({ id, blob, name }));
export const getAudio = id => tx('audio', 'readonly', s => s.get(id));
export const audioIds = p => new Set(p.tracks.flatMap(t => [...t.clips.flatMap(c => [c.audio, c.orig]), ...Object.values(t.samples || {}).map(s => s.id)].filter(Boolean)));
/** Supprime les sons qu'aucun projet n'utilise. */
export async function sweep() {
  const used = new Set((await listProjects()).flatMap(p => [...audioIds(p)])), all = await tx('audio', 'readonly', s => s.getAllKeys());
  const old = all.filter(k => !used.has(k)); if (old.length) await tx('audio', 'readwrite', s => { old.forEach(k => s.delete(k)); });
}
export async function removeProject(id) { await tx('projects', 'readwrite', s => s.delete(id)); await sweep(); }

/** Fichier .meetracks : le projet et ses sons, pour l'envoyer ou le garder ailleurs. */
export async function pack(p) {
  const items = (await Promise.all([...audioIds(p)].map(getAudio))).filter(Boolean);
  const head = new TextEncoder().encode(JSON.stringify({ project: p, audio: items.map(a => ({ id: a.id, name: a.name, type: a.blob.type, size: a.blob.size })) }));
  return new Blob(['MTRK1', new Uint32Array([head.length]), head, ...items.map(a => a.blob)], { type: 'application/octet-stream' });
}
export async function unpack(file) {
  if (await file.slice(0, 5).text() !== 'MTRK1') throw new Error("Ce fichier n'est pas un projet MeeTracks.");
  const n = new Uint32Array(await file.slice(5, 9).arrayBuffer())[0], { project: p, audio } = JSON.parse(await file.slice(9, 9 + n).text());
  if (!Array.isArray(p?.tracks) || !Array.isArray(audio)) throw new Error('Projet abîmé.');
  let at = 9 + n; const map = {};
  for (const a of audio) { map[a.id] = uid(); await putAudio(map[a.id], file.slice(at, at + a.size, a.type), a.name); at += a.size; }
  for (const t of p.tracks) for (const c of t.clips) { if (c.audio) c.audio = map[c.audio]; if (c.orig) c.orig = map[c.orig]; }
  for (const t of p.tracks) for (const s of Object.values(t.samples || {})) s.id = map[s.id];
  p.id = uid(); p.date = Date.now(); await saveProject(p); return p;
}

export function wav(channels, sr) {
  const n = channels[0].length, c = channels.length, v = new DataView(new ArrayBuffer(44 + n * c * 2)), str = (o, s) => [...s].forEach((h, i) => v.setUint8(o + i, h.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + n * c * 2, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, c, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * c * 2, true); v.setUint16(32, c * 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * c * 2, true);
  for (let i = 0, o = 44; i < n; i++) for (let k = 0; k < c; k++, o += 2) v.setInt16(o, Math.max(-1, Math.min(1, channels[k][i])) * 32767, true);
  return new Blob([v.buffer], { type: 'audio/wav' });
}
