import { MODES, NOTES, SCALES, noteName, inScale } from './dsp.js';
import { Engine, FX, FIGURES, FINISH, beat, clipStart, clipDur, projectEnd, drumSound } from './engine.js';
import { STYLES, PROGS, FEELS, base, chord, progression, idea } from './ideas.js';
import { DRUMS, KITS, GROOVES, KEYS, playNote } from './sounds.js';
import * as db from './store.js';

const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), copy = o => JSON.parse(JSON.stringify(o)), uid = db.uid;
const COLORS = ['#6389D0', '#94BA75', '#D08060', '#D3B25E', '#6FA3C3', '#8E6CC0', '#CF5E6D', '#CF9B5C', '#5F9EA0', '#9A948C'];
const TYPES = { audio: 'Voix', drums: 'Beat', keys: 'Clavier' };
const I = (d, f) => `<svg class="i${f ? ' f' : ''}" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const IC = {
  play: I('<path d="M6 3.5v17l14.5-8.5z"/>', 1), pause: I('<path d="M6 4h4.5v16H6zM13.5 4H18v16h-4.5z"/>', 1), rec: I('<circle cx="12" cy="12" r="7.5"/>', 1), stop: I('<path d="M5 5h14v14H5z"/>', 1), start: I('<path d="M5 4h3v16H5zM20 4v16L9 12z"/>', 1),
  loop: I('<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 013-3h15M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 01-3 3H3"/>'), metro: I('<path d="M8 3h8l4 18H4zM12 15l6-9M6 15h12"/>'), undo: I('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>'), redo: I('<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 000 12h3"/>'),
  out: I('<path d="M12 15V3M7 8l5-5 5 5M4 15v5h16v-5"/>'), gear: I('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'), plus: I('<path d="M12 5v14M5 12h14"/>'), minus: I('<path d="M5 12h14"/>'), mic: I('<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v4"/>'),
  file: I('<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>'), drum: I('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'), keys: I('<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M9 4v9M15 4v9M9 13v7M15 13v7"/>'),
  cut: I('<path d="M12 3v18M8 7L4 12l4 5M16 7l4 5-4 5"/>'), dup: I('<rect x="8" y="8" width="13" height="13" rx="1"/><path d="M16 8V3H3v13h5"/>'), del: I('<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15"/>'), more: I('<circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/>', 1), down: I('<path d="M5 9l7 7 7-7"/>'), up: I('<path d="M5 15l7-7 7 7"/>'), spk: I('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 010 6M19 6a8 8 0 010 12"/>'), drop: I('<path d="M12 3v12M7 10l5 5 5-5M4 17v4h16v-4"/>'), fx: I('<path d="M5 3v8M5 15v6M12 3v3M12 10v11M19 3v10M19 17v4M2 13h6M9 8h6M16 15h6"/>'), bulb: I('<path d="M9 18h6M10 21h4M8 14a6 6 0 118 0c-1 .8-1 1.500-1 2.500H9c0-1 0-1.700-1-2.500z"/>'), chord: I('<path d="M4 6h9M4 12h9M4 18h9"/><path d="M18 5v14"/>'), snap: I('<path d="M4 3v18M12 3v18M20 3v18M4 12h16"/>'), ear: I('<path d="M4 14v-2a8 8 0 0116 0v2"/><rect x="3" y="14" width="4" height="6" rx="1"/><rect x="17" y="14" width="4" height="6" rx="1"/>'),
};
const LOGO = `<svg viewBox="0 0 132 88"><rect x="4" y="4" width="84" height="46" rx="6" fill="#FF2D87"/><rect x="44" y="38" width="84" height="46" rx="6" fill="#8B5CF6"/><path d="M44 38h44v12H44z" fill="#FF79FB"/><circle cx="24" cy="27" r="7" fill="#0B0B0F"/><circle cx="108" cy="61" r="7" fill="#0B0B0F"/></svg>`;
function tint(hex, l = 0.15) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, L = (mx + mn) / 2;
  const s = d ? d / (1 - Math.abs(2 * L - 1)) : 0, h = !d ? 0 : mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return `hsl(${h * 60} ${Math.min(s, 0.38) * 100}% ${l * 100}%)`;
}
const cv = c => `--c:${c};--t:${tint(c)}`;

const E = new Engine(), peaks = new Map();
let installer = null, P = null, sel = { t: null, c: null }, tab = 'fx', pps = 60, undo = [], redo = [], recording = null, panelOpen = innerWidth > 860, clipboard = null, curOct = 60, busy = false;
const store = (k, d) => { const v = localStorage.getItem(k); return v === null || Number.isNaN(+v) ? d : +v; };
const GRIDS = { 'Mesure': 4, 'Temps': 1, '1/2 temps': 0.5, '1/4 de temps': 0.25, '1/8 de temps': 0.125, 'Libre': 0 };
let grid = localStorage.getItem('mt-grille') in GRIDS ? localStorage.getItem('mt-grille') : 'Temps', rowH = clamp(store('mt-piste', 98), 60, 240), panH = store('mt-panneau', 0);
const KIND = t => (t.kind === 'Son' ? ['Son importé', IC.file] : { audio: ['Voix', IC.mic], drums: ['Beat', IC.drum], keys: ['Clavier', IC.keys] }[t.type]);
/** Position en mesure.temps.quart, par exemple 2.3.1 */
const place = s => { const q = Math.floor(s / beat(P) * 4 + 0.02); return `${Math.floor(q / 16) + 1}.${Math.floor(q % 16 / 4) + 1}.${q % 4 + 1}`; };
const fine = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(3).padStart(6, '0').replace('.', ',')}`;
const mobile = () => innerWidth <= 860;
const track = () => P?.tracks.find(t => t.id === sel.t), clip = () => track()?.clips.find(c => c.id === sel.c);
window.mt = { E, get P() { return P; }, get rec() { return recording; }, flush: () => flush() };

// ---------------------------------------------------------------- petits outils
function toast(msg, kind = '') { const d = document.createElement('div'); d.className = 'toast'; const c = kind === 'err' ? '#EF4444' : kind === 'ok' ? '#FF2D87' : '#8E8C96'; d.style = cv(c); d.innerHTML = `<div class="tr"></div><span>${esc(msg)}</span>`; $('#toasts').append(d); setTimeout(() => d.remove(), kind === 'err' ? 7000 : 3200); }
function dialog(html, on = {}) {
  const o = document.createElement('div'); o.className = 'ov'; o.innerHTML = `<div class="dlg" role="dialog" aria-modal="true">${html}</div>`; const back = document.activeElement;
  const close = () => { o.remove(); removeEventListener('keydown', k, true); on.close?.(); back?.focus?.(); }, k = e => { if (e.key === 'Escape' && !on.lock) { e.stopPropagation(); close(); } else if (!e.target.closest?.('.ov')) e.stopPropagation(); };
  addEventListener('keydown', k, true); o.onclick = e => { const b = e.target.closest('[data-d]'); if (e.target === o && !on.lock) close(); else if (b) { if (b.dataset.d === 'close') close(); else on[b.dataset.d]?.(o, close, b); } };
  document.body.append(o); (o.querySelector('input,select,.btn') || o).focus?.(); return { o, close };
}
const ask = (title, text, yes) => new Promise(ok => { let r = false; dialog(`<h2 class="disp">${esc(title)}</h2><p>${esc(text)}</p><div class="foot"><button class="btn" data-d="close">Annuler</button><button class="btn pk" data-d="yes">${esc(yes)}</button></div>`, { yes: (_, c) => { r = true; c(); }, close: () => ok(r) }); });
const wait = msg => dialog(`<h2 class="disp">${esc(msg)}</h2><p style="margin:0">Ça prend quelques secondes.</p>`, { lock: true });
const pick = (accept, multi) => new Promise(ok => { const f = $('#file'); f.value = ''; f.accept = accept; f.multiple = !!multi; f.onchange = () => ok([...f.files]); f.oncancel = () => ok([]); f.click(); });
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name.replace(/[\\/:*?"<>|]/g, ' ').trim(); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
let worker, jobs = new Map();
function job(name, x, sr) { worker ||= Object.assign(new Worker(new URL('./offline.js', import.meta.url), { type: 'module' }), { onmessage: ({ data }) => { const j = jobs.get(data.id); jobs.delete(data.id); data.err ? j[1](new Error(data.err)) : j[0](data.r); } }); const id = uid(); return new Promise((ok, ko) => { jobs.set(id, [ok, ko]); worker.postMessage({ id, job: name, x, sr }, [x.buffer]); }); }
const mono = b => { const a = Float32Array.from(b.getChannelData(0)); if (b.numberOfChannels > 1) { const r = b.getChannelData(1); for (let i = 0; i < a.length; i++) a[i] = (a[i] + r[i]) / 2; } return a; };
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ---------------------------------------------------------------- projet
const newProject = o => ({ id: uid(), name: 'Sans titre', date: Date.now(), color: COLORS[Math.floor(Math.random() * COLORS.length)], bpm: 90, key: 0, scale: 'Mineur', vol: 0.8, finish: 'Aucune', loop: { on: false, a: 0, b: 60 / 90 * 16 }, tracks: [], ...o });
function newTrack(type, name) {
  const n = P.tracks.filter(t => t.type === type && !t.kind).length + 1, used = P.tracks.map(t => t.color);
  return { id: uid(), type, name: name || `${TYPES[type]} ${n}`, color: COLORS.find(c => !used.includes(c)) || COLORS[P.tracks.length % COLORS.length], vol: 0.8, pan: 0, mute: false, solo: false, fx: { ...FX }, clips: [], ...(type === 'drums' ? { kit: 'Trap' } : type === 'keys' ? { inst: 'Piano électrique' } : {}) };
}
const emptyClip = (start, bars = 1) => ({ id: uid(), start, len: bars * 4, bars, notes: [] });
let saveT; const save = () => { clearTimeout(saveT); saveT = setTimeout(flush, 400); };
async function flush() { clearTimeout(saveT); if (!P) return; P.date = Date.now(); try { await db.saveProject(copy(P)); } catch (e) { toast("Impossible d'enregistrer le projet : le stockage du navigateur est peut-être plein.", 'err'); console.error(e); } }
addEventListener('pagehide', flush); document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
function mark() { undo.push(JSON.stringify(P)); if (undo.length > 80) undo.shift(); redo = []; }
/** Modifie le projet, avec retour en arrière possible. */
function edit(fn, { notes = false } = {}) { mark(); fn(); after(notes); }
function after() { save(); E.sync(P); E.refresh(); render(); }
function travel(from, to) { if (!from.length || recording) return; to.push(JSON.stringify(P)); P = JSON.parse(from.pop()); if (!track()) sel = { t: P.tracks[0]?.id, c: null }; loadAudio().then(after); }

async function loadAudio() {
  const ids = [...db.audioIds(P)].filter(i => !E.bufs.has(i)); let lost = 0;
  for (const id of ids) { const a = await db.getAudio(id); try { E.bufs.set(id, await E.decode(a.blob)); } catch { lost++; } } if (lost) toast(`${lost} son(s) introuvable(s) dans ce projet.`, 'err');
}
async function openProject(id, first) {
  P = copy(await db.getProject(id)); undo = []; redo = []; E.stop(); E.pos0 = 0; sel = { t: P.tracks[0]?.id || null, c: P.tracks[0]?.clips[0]?.id || null }; tab = track()?.type === 'audio' || !track() ? 'fx' : 'ed'; const w = wait('Ouverture du projet');
  try { await loadAudio(); E.sync(P); } finally { w.close(); } pps = clamp((innerWidth - 300) / Math.max(12, projectEnd(P) * 1.15), 12, 90); studio(); if (first) await first();
}
async function start(kind, file) {
  if (kind === 'inst') { const f = file || (await pick('audio/*,.mp3,.wav,.flac,.m4a,.ogg'))[0]; if (!f) return; const p = newProject({ name: f.name.replace(/\.\w+$/, '') }); await db.saveProject(p); return openProject(p.id, async () => { await importFiles([f], true); const t = newTrack('audio'); P.tracks.push(t); sel = { t: t.id, c: null }; after(); }); }
  const p = newProject(kind === 'beat' ? { name: 'Nouveau beat' } : {}); P = p; if (kind === 'voix') { p.name = 'Ma voix'; p.tracks.push(newTrack('audio')); }
  await db.saveProject(copy(p)); await openProject(p.id); if (kind === 'beat') ideaDialog();
}
function groove(t, name, start, len) { const g = GROOVES[name]; t.kit = g.kit; return { ...emptyClip(start, g.bars), len: len || g.bars * 4, notes: Object.entries(g.p).flatMap(([p, a]) => a.map(s => ({ p: +p, t: s, l: 1, v: p === '3' && s % 4 ? 0.6 : 0.9 }))) }; }

async function importFiles(files, first) {
  for (const f of files) {
    const w = wait('Import de ' + f.name); try {
      const b = await E.decode(f), id = uid(); await db.putAudio(id, f, f.name); E.bufs.set(id, b); const only = !P.tracks.some(t => t.clips.length);
      edit(() => { const t = newTrack('audio', f.name.replace(/\.\w+$/, '')); t.kind = 'Son'; t.clips.push({ id: uid(), start: first || only ? 0 : E.pos, off: 0, dur: b.duration, audio: id, gain: 1, name: t.name }); P.tracks.push(t); sel = { t: t.id, c: t.clips[0].id }; }); if (only) zoomFit();
      const r = await job('analyse', mono(b), b.sampleRate); w.close(); const parts = [r.bpm && `${r.bpm} BPM`, r.key && `${NOTES[r.key.key]} ${r.key.scale.toLowerCase()}`].filter(Boolean);
      if (parts.length && only) { const set = await ask('Instru analysée', `Résultat : ${parts.join(', ')}. L'analyse peut se tromper (tempo double, moitié) : tu pourras corriger en haut.`, 'Utiliser ces réglages'); if (set) edit(() => { if (r.bpm) P.bpm = r.bpm; if (r.key) { P.key = r.key.key; P.scale = r.key.scale; } }); } else if (parts.length) toast(parts.join(', '));
    } catch (e) { console.error(e); toast(`Impossible de lire ${f.name}. Essaie en MP3 ou en WAV.`, 'err'); } finally { w.close(); }
  }
}

// ---------------------------------------------------------------- accueil
async function home() {
  if (recording) await stopRecord(); E.stop(); E.closeMic(); await flush(); P = null; E.sync({ tracks: [], vol: 0.8, bpm: 90, loop: {} }); const all = await db.listProjects(); db.sweep(); E.bufs.clear(); peaks.clear();
  const sh = Array.from({ length: 17 }, (_, i) => `<i style="--w:${[5, 8, 4, 6, 5, 9, 5, 5, 8, 4, 6, 5, 9, 5, 5, 8, 4][i]};--h:${[100, 88, 92, 96, 100, 100, 85, 94, 97, 100, 100, 88, 92, 96, 100, 100, 85][i]}%;--c:${all[i]?.color || COLORS[(i * 3) % 10]}"></i>`).join('');
  $('#app').innerHTML = `<div class="home"><div><div class="logo" style="font-size:24px">${LOGO}<div>meetracks</div></div><div class="shelf" aria-hidden="true">${sh}</div>
  <h1 class="disp">Par quoi tu commences ?</h1>
  <button class="dz big" data-new="inst">${IC.drop}<span><b>Dépose ton instru ici</b><small>ou clique pour la choisir. MP3, WAV, FLAC, M4A</small></span></button>
  <div class="starts">${[['voix', 'Enregistrer ma voix', 'Sans instru, juste le micro', '#CF5E6D', IC.mic], ['beat', 'Partir d\'une idée', 'Choisis un style, le beat se crée', '#D08060', IC.bulb], ['vide', 'Projet vide', 'Tout construire toi-même', '#8E6CC0', IC.plus]].map(([k, a, b, c, l]) => `<button class="card" data-new="${k}" style="${cv(c)}"><span class="tr">${l}</span><span class="b"><b>${a}</b><small>${b}</small></span></button>`).join('')}</div>
  ${all.length ? `<h2 class="disp">Reprendre un projet</h2><div class="plist">${all.map(p => `<div class="card" style="${cv(p.color)}"><span class="tr">${IC.file}</span><button class="open b" data-open="${p.id}"><b>${esc(p.name)}</b><small>${p.tracks.length} piste${p.tracks.length > 1 ? 's' : ''}, ${fmt(projectEnd(p))}, ${p.bpm} BPM, ${new Date(p.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</small></button><span class="acts"><button class="ic" data-pm="${p.id}" aria-label="Options de ${esc(p.name)}">${IC.more}</button></span></div>`).join('')}</div>` : ''}
  <footer><button class="btn sm" data-new="ouvrir">Ouvrir un fichier .meetracks</button>${installer ? `<button class="btn sm" id="pwa">${IC.drop}Installer l'appli</button>` : ''}<span>Tes projets restent sur cet appareil. MeeTracks fait partie de MeeTunes.</span></footer></div></div>`;
}
const busyDo = fn => async (...a) => { if (busy) return; busy = true; try { await fn(...a); } catch (e) { console.error(e); toast(e.message || 'Quelque chose a raté.', 'err'); } finally { busy = false; } };
const startSafe = busyDo(start), openSafe = busyDo(openProject);
async function openFile(file) { const f = file || (await pick('.meetracks'))[0]; if (f) { try { const p = await db.unpack(f); await openSafe(p.id); } catch (e) { toast(e.message, 'err'); } } }
const packName = p => p.name + '.meetracks';

function menu(at, items) { $('.menu')?.remove(); const m = document.createElement('div'); m.className = 'menu'; m.innerHTML = items.map(([t, , i], k) => `<button data-k="${k}">${i || ''}${esc(t)}</button>`).join(''); document.body.append(m); const r = at.getBoundingClientRect(); m.style.left = clamp(r.left, 8, innerWidth - m.offsetWidth - 8) + 'px'; m.style.top = (r.bottom + m.offsetHeight + 8 > innerHeight ? r.top - m.offsetHeight - 4 : r.bottom + 4) + 'px'; m.onclick = e => { const b = e.target.closest('button'); if (b) { m.remove(); items[b.dataset.k][1](); } }; setTimeout(() => addEventListener('pointerdown', e => { if (!m.contains(e.target)) m.remove(); }, { once: true, capture: true })); }

// ---------------------------------------------------------------- studio
function studio() {
  const tb = (id, ic, txt, tip, cls = '') => `<button class="tb ${cls}" id="${id}" title="${tip || txt}">${ic}<span>${txt}</span></button>`;
  $('#app').innerHTML = `<div class="studio"><header class="top"><button class="tb" id="home" title="Retour à l'accueil"><span class="logo">${LOGO}</span><span>Accueil</span></button><input class="name" id="pname" aria-label="Nom du projet" title="Nom du projet" value="${esc(P.name)}" maxlength="80">
  ${tb('undo', IC.undo, 'Annuler', 'Annuler (Ctrl+Z)')}${tb('redo', IC.redo, 'Rétablir', 'Rétablir (Ctrl+Y)')}<span class="gap"></span>
  <div class="trans">${tb('zero', IC.start, 'Début', 'Revenir au début')}<button class="play" id="play" title="Espace">${IC.play}</button><button class="rec" id="rec" title="Touche R">${IC.rec}</button><button class="time" id="goto" title="Aller à une mesure précise"><b id="tb">1.1.1</b><span id="ts">0:00,000</span></button>
  ${tb('loop', IC.loop, 'Boucle', 'Répéter un passage')}${tb('metro', IC.metro, 'Métro<i class="dk">nome</i>', 'Métronome (M)')}<label class="cap"><span class="fld"><input id="bpm" type="number" min="40" max="240" step="0.1"></span><span>Tempo</span></label><span class="cap dk"><span class="fld"><select id="key" aria-label="Note">${NOTES.map((n, i) => `<option value="${i}">${n}</option>`).join('')}</select><select id="scale" aria-label="Gamme">${Object.keys(SCALES).map(q => `<option>${q}</option>`).join('')}</select></span><span>Tonalité</span></span></div>
  <span class="gap"></span>${tb('opts', IC.gear, 'Réglages', 'Micro et réglages')}<button class="btn pk" id="exp">${IC.out}<span class="dk">Exporter</span></button></header>
  <div class="bar"><button class="btn sm idea" id="idea" title="Crée batterie, basse, accords et mélodie">${IC.bulb}Idée</button><span class="lb2 dk">Ajouter</span><button class="btn sm" data-add="audio">${IC.mic}Voix</button><button class="btn sm" data-add="import">${IC.file}Son</button><button class="btn sm" data-add="drums">${IC.drum}Beat</button><button class="btn sm" data-add="keys">${IC.keys}Clavier</button><span class="gap"></span>
  <label class="ctl" title="Les clips et le curseur se calent sur cette grille">Grille<select class="sel" id="grid">${Object.keys(GRIDS).map(k => `<option${k === grid ? ' selected' : ''}>${k}</option>`).join('')}</select></label><span class="ctl">Zoom<button class="ic" id="zo" aria-label="Dézoomer">${IC.minus}</button><input type="range" id="zoom" min="0" max="100" step="0.5" aria-label="Zoom"><button class="ic" id="zi" aria-label="Zoomer">${IC.plus}</button></span><label class="ctl">Hauteur des pistes<input type="range" id="rowh" min="60" max="240" step="2" value="${rowH}"></label></div>
  <div class="arr" id="arr"></div><section class="panel" id="panel"></section><div id="tip" hidden></div></div>`;
  $('#arr').addEventListener('scroll', () => requestAnimationFrame(paint), { passive: true }); render();
}
const X = s => s * pps;
function render() { if (!P) return; renderTop(); renderArr(); renderPanel(); }
function renderTop() {
  const q = $('#play'); if (!q) return; q.innerHTML = E.playing ? IC.pause + '<span>Pause</span>' : IC.play + '<span>Lecture</span>'; $('#rec').className = 'rec' + (recording ? ' on' : ''); $('#rec').innerHTML = recording ? IC.stop + '<span>Arrêter</span>' : IC.rec + '<span>Enregistrer</span>';
  $('#loop').classList.toggle('on', P.loop.on); $('#metro').classList.toggle('on', E.metro); $('#undo').disabled = !undo.length || !!recording; $('#redo').disabled = !redo.length || !!recording;
  if (document.activeElement !== $('#bpm')) $('#bpm').value = P.bpm; $('#key').value = P.key; $('#scale').value = P.scale; if (document.activeElement !== $('#pname')) $('#pname').value = P.name;
}
const width = () => X(Math.max(projectEnd(P) + 16 * beat(P), 32 * beat(P))) + 200;
function renderArr() {
  const a = $('#arr'); if (!a) return; const sx = a.scrollLeft, sy = a.scrollTop, bar = X(beat(P) * 4), solo = P.tracks.some(t => t.solo);
  $('#zoom').value = Math.log(pps / 6) / Math.log(250) * 100; for (const i of $$('.bar input')) i.style.setProperty('--p', fill(+i.value, +i.min, +i.max));
  let sub = bar / 4 * (GRIDS[grid] || 0.25); while (sub < 8) sub *= 2; const h = t => t.h || rowH;
  a.innerHTML = `<div class="inner" style="--W:${width()};--bar:${bar};--bt:${bar / 4 < 8 ? bar : bar / 4};--sb:${Math.min(sub, bar)}"><div class="rulr"><div class="corner">Mesures</div><canvas id="ruler"></canvas>${P.loop.on ? `<div class="loop" style="--a:${X(P.loop.a)};--w:${X(P.loop.b - P.loop.a)}"><i data-lp="a"></i><i data-lp="b"></i></div>` : ''}</div>
  ${P.tracks.map(t => `<div class="row${t.id === sel.t ? ' sel' : ''}${h(t) < 94 ? ' s1' : ''}${h(t) < 74 ? ' s0' : ''}" data-t="${t.id}" style="${cv(t.color)};--row:${h(t)}px"><div class="th"><button class="tr" data-a="sel" title="${KIND(t)[0]}" aria-label="Choisir ${esc(t.name)}">${KIND(t)[1]}</button><div class="m"><div class="l1"><button class="nm" data-a="sel" title="${esc(t.name)}">${esc(t.name)}<small>${KIND(t)[0]}</small></button><button class="ic" data-a="tmenu" aria-label="Nom, couleur, supprimer" title="Nom, couleur, supprimer">${IC.more}</button></div><div class="l2"><button class="ms m${t.mute ? ' on' : ''}" data-a="mute" aria-pressed="${t.mute}" title="Couper le son de cette piste">Muet</button><button class="ms s${t.solo ? ' on' : ''}" data-a="solo" aria-pressed="${t.solo}" title="N'écouter que cette piste">Solo</button><button class="ms" data-a="fx" title="Effets de cette piste">Effets</button></div><label class="l3" title="Volume">${IC.spk}<input class="vol" type="range" min="0" max="1" step="0.01" value="${t.vol}" data-v="vol" aria-label="Volume de ${esc(t.name)}" style="--p:${t.vol * 100}%"></label><div class="vu"><i></i></div></div><div class="rz" data-rz title="Glisse pour changer la hauteur"></div></div>
  <div class="lane">${t.type === 'audio' && t.kind !== 'Son' && !t.clips.length ? `<button class="here" data-here>${IC.rec}Enregistrer ma voix ici</button>` : ''}${t.clips.map(c => `<div class="clip${c.id === sel.c ? ' sel' : ''}${t.mute || solo && !t.solo ? ' mut' : ''}" data-c="${c.id}" style="--x:${X(clipStart(P, c))};--w:${X(clipDur(P, c))}"><span>${esc(c.name || '')}</span><canvas></canvas><div class="h l"></div><div class="h r"></div></div>`).join('')}</div></div>`).join('')}
  <button class="dz in" data-add="import">${IC.drop}<span><b>Dépose un fichier audio ici</b><small>ou clique pour le choisir. Il arrive sur une nouvelle piste.</small></span></button><div class="ph" id="ph"></div></div>`;
  a.scrollLeft = sx; a.scrollTop = sy; paint(); head();
}
function peakOf(id) {
  if (peaks.has(id)) return peaks.get(id); const b = E.bufs.get(id); if (!b) return null; const x = b.getChannelData(0), n = Math.ceil(x.length / 256), o = new Float32Array(n);
  for (let i = 0; i < n; i++) { let m = 0; for (let j = i * 256, e = Math.min(x.length, j + 256); j < e; j++) { const v = Math.abs(x[j]); if (v > m) m = v; } o[i] = m; } const r = { o, sr: b.sampleRate }; peaks.set(id, r); return r;
}
function wave(g, w, h, color, at) { g.fillStyle = color; const m = h / 2; for (let x = 0; x < w; x += 2) { const v = Math.max(0.5, Math.min(1, at(x)) * (m - 2)); g.fillRect(x, m - v, 1.4, v * 2); } }
function canvasFor(cn, left, w, h) { const r = devicePixelRatio || 1; cn.width = Math.max(1, w * r); cn.height = h * r; cn.style.cssText = `left:${left}px;width:${w}px;height:${h}px`; const g = cn.getContext('2d'); g.scale(r, r); return g; }
/** Dessine la règle et le contenu des clips visibles. */
function paint() {
  const a = $('#arr'), ru = $('#ruler'); if (!a || !ru || !P) return; const hw = $('.corner').offsetWidth, vw = a.clientWidth - hw, sx = a.scrollLeft, g = canvasFor(ru, 0, vw, 38); ru.style.left = hw + 'px'; const bar = X(beat(P) * 4), st = bar < 14 ? 16 : bar < 26 ? 8 : bar < 52 ? 4 : bar < 90 ? 2 : 1;
  g.fillStyle = '#0B0B0F'; g.fillRect(0, 0, vw, 38); let q = bar / 4 * (GRIDS[grid] || 0.25); while (q < 8) q *= 2; // petites graduations, selon la grille
  if (q < bar) { g.fillStyle = '#3a3a49'; for (let k = Math.floor(sx / q); k * q - sx < vw; k++) g.fillRect(k * q - sx, 32, 1, 6); }
  if (bar / 4 >= 8) for (let k = Math.floor(sx / bar * 4); k * bar / 4 - sx < vw; k++) { const x = k * bar / 4 - sx; g.fillStyle = '#6a6a80'; g.fillRect(x, 28, 1, 10); if (k % 4 && bar / 4 >= 44) { g.font = '400 11px Sora'; g.fillStyle = '#9595AB'; g.fillText(`${Math.floor(k / 4) + 1}.${k % 4 + 1}`, x + 4, 27); } }
  g.font = '700 12px Sora'; for (let b = Math.floor(sx / bar / st) * st; b * bar - sx < vw; b += st) { const x = b * bar - sx; g.fillStyle = '#ABABBC'; g.fillRect(x, 16, 1, 22); g.fillStyle = '#F4F4F8'; g.fillText(b + 1, x + 5, 27); } g.fillStyle = '#2A2A36'; g.fillRect(0, 37, vw, 1);
  for (const el of $$('.clip:not(.live)', a)) paintClip(el, sx, vw);
}
function paintClip(el, sx, vw) {
  const t = P.tracks.find(q => q.id === el.closest('.row').dataset.t), c = t?.clips.find(q => q.id === el.dataset.c); if (!c) return; const x = X(clipStart(P, c)), w = X(clipDur(P, c)), l = Math.max(0, sx - x), r = Math.min(w, sx + vw - x); if (r <= l) return;
  const h = el.clientHeight - (c.notes ? 6 : 14), g = canvasFor($('canvas', el), l, r - l, h);
  if (c.notes) {
    const bt = X(beat(P)), L = c.bars * 4, ps = c.notes.map(n => n.p), lo = t.type === 'drums' ? 0 : Math.min(...ps) - 1, hi = t.type === 'drums' ? 7 : Math.max(...ps) + 1; g.fillStyle = t.color;
    for (let k = 0; k * L < c.len; k++) { if (k) { g.globalAlpha = 0.35; g.fillRect(k * L * bt - l, 0, 1, h); g.globalAlpha = 1; } for (const n of c.notes) { const q = k * L + n.t / 4; if (q < c.len) g.fillRect(q * bt - l + (q ? 0 : 7), h - 4 - (n.p - lo) / Math.max(1, hi - lo) * (h - 12), t.type === 'drums' ? Math.max(2, Math.min(5, bt / 5)) : Math.max(2, Math.min(n.l / 4, c.len - q) * bt - 1), 3); } }
  } else { const p = peakOf(c.audio); if (!p) return; const k = p.sr / 256 / pps; wave(g, r - l, h, t.color, q => { const i = (c.off * p.sr / 256) + (q + l) * k; let m = 0; for (let j = Math.floor(i); j <= i + 2 * k && j < p.o.length; j++) m = Math.max(m, p.o[j]); return m * c.gain * 1.1; }); }
}
function zoom(f, at = null) { const a = $('#arr'), hw = $('.corner').offsetWidth, vx = at ?? (a.clientWidth - hw) / 2, s = (a.scrollLeft + vx) / pps; pps = clamp(pps * f, 6, 1500); renderArr(); $('#arr').scrollLeft = s * pps - vx; paint(); }
function zoomFit() { const a = $('#arr'); if (a) { pps = clamp((a.clientWidth - $('.corner').offsetWidth) / Math.max(8, projectEnd(P) * 1.1), 6, 90); a.scrollLeft = 0; renderArr(); } }

// ---------------------------------------------------------------- panneau du bas
const pct = v => Math.round(v * 100) + ' %', dbv = v => (v > 0 ? '+' : '') + v + ' dB';
const SL = { pitch: ['Hauteur', -12, 12, 1, v => (v > 0 ? '+' : '') + v + ' demi-ton' + (Math.abs(v) > 1 ? 's' : ''), 0], retune: ['Vitesse', 0, 100, 1, v => (v < 8 ? 'robot, ' : v < 40 ? 'net, ' : 'naturel, ') + v, 0], low: ['Graves', -12, 12, 0.5, dbv, 0], mid: ['Médiums', -12, 12, 0.5, dbv, 0], high: ['Aigus', -12, 12, 0.5, dbv, 0], comp: ['Compresseur', 0, 1, 0.01, pct, 0], delay: ['Écho', 0, 1, 0.01, pct, 0], fb: ['Répétitions', 0, 0.85, 0.01, pct, 0.35], reverb: ['Réverb', 0, 1, 0.01, pct, 0] };
const fill = (v, a, b) => `${(v - a) / (b - a) * 100}%`;
const slider = (k, v) => { const [n, a, b, s, f] = SL[k]; return `<label class="sl"><span>${n}</span><output>${f(v)}</output><input type="range" data-fx="${k}" min="${a}" max="${b}" step="${s}" value="${v}" style="--p:${fill(v, a, b)}"></label>`; };
const select = (label, k, opts, v) => `<label class="selw">${label}<select class="sel" data-fx="${k}">${opts.map(o => `<option${o === v ? ' selected' : ''}>${o}</option>`).join('')}</select></label>`;
const PRESETS = { // les quatre premiers viennent de VoixLab
  'Autotune trap': { mode: 'Autotune', retune: 3, delay: 0.2, fb: 0.3, fig: 'Croche', reverb: 0.15 }, 'Voix grave': { pitch: -4, reverb: 0.08 }, 'Ad-libs': { mode: 'Autotune', retune: 5, delay: 0.45, fb: 0.5, fig: 'Croche pointée', reverb: 0.35 }, 'Refrain': { mode: 'Autotune', retune: 15, harmonies: true, delay: 0.15, fb: 0.3, fig: 'Croche', reverb: 0.22 },
  'Voix claire': { cut: true, low: -2, high: 3, comp: 0.5, reverb: 0.08 }, 'Sans effet': {},
};
const mine = () => { try { return JSON.parse(localStorage.getItem('mt-presets')) || {}; } catch { return {}; } };
const tiles = (list, on, a) => `<div class="tiles" role="group">${list.map((m, i) => `<button data-${a}="${esc(m)}" class="${m === on ? 'on' : ''}" aria-pressed="${m === on}" style="${cv(COLORS[(i * 3 + 1) % 10])}">${esc(m)}</button>`).join('')}</div>`;
function renderPanel() {
  const el = $('#panel'); if (!el) return; const t = track(), c = clip(); if (!t) { el.innerHTML = ''; el.style.display = 'none'; return; } el.style.display = ''; el.style.cssText = cv(t.color);
  const keep = [$('.grid', el)?.scrollLeft, $('.grid', el)?.scrollTop, $('.pbody', el)?.scrollTop, el.dataset.k]; if (tab === 'ed' && !c) tab = 'fx'; el.dataset.k = tab + sel.c + sel.t;
  el.innerHTML = `<div class="split" data-split role="separator" aria-orientation="horizontal" aria-label="Hauteur du panneau" tabindex="0" title="Glisse pour agrandir ou réduire. Double-clic : taille de départ"><i></i></div><div class="ptop"><button class="tab${tab === 'fx' && panelOpen ? ' on' : ''}" data-tab="fx">Effets de ${esc(t.name)}</button>${c ? `<button class="tab${tab === 'ed' && panelOpen ? ' on' : ''}" data-tab="ed">${c.notes ? 'Notes du clip' : 'Clip choisi'}</button>` : ''}<span class="gap" style="display:block"></span>${c ? `<button class="btn sm" data-c="cut" title="Coupe le clip à l'endroit du curseur (S)">${IC.cut}<span class="dk">Couper au curseur</span></button><button class="btn sm" data-c="dup" title="Ctrl+D">${IC.dup}<span class="dk">Dupliquer</span></button><button class="btn sm" data-c="del" title="Suppr">${IC.del}<span class="dk">Supprimer</span></button>` : ''}<button class="ic" data-tab="toggle" aria-label="${panelOpen ? 'Replier le panneau' : 'Déplier le panneau'}" title="${panelOpen ? 'Replier' : 'Déplier'}">${panelOpen ? IC.down : IC.up}</button></div>${!panelOpen ? '' : tab === 'fx' ? fxPanel(t) : c.notes ? notePanel(t, c) : clipPanel(c)}`;
  const pb = $('.pbody', el); if (pb && panH) pb.style.height = panClamp(panH) + 'px';
  if (keep[3] === el.dataset.k) { const g = $('.grid', el); if (g) { g.scrollLeft = keep[0]; g.scrollTop = keep[1]; } if ($('.pbody', el)) $('.pbody', el).scrollTop = keep[2] || 0; } else if (tab === 'ed' && t.type === 'keys' && panelOpen) { const top = c.notes.length ? Math.max(...c.notes.map(n => n.p)) : 72; $('.grid', el).scrollTop = (96 - top - 2) * 18; }
}
const panClamp = v => clamp(v, 90, Math.max(120, innerHeight * 0.68));
function fxPanel(t) {
  const f = t.fx, son = t.kind === 'Son', au = t.type === 'audio' && !son;
  const left = au ? `<div class="pickc"><h3 class="lab">Réglages tout prêts</h3><div class="chips" style="margin:0 0 14px">${Object.keys(PRESETS).map(n => `<button class="chip" data-preset="${n}">${n}</button>`).join('')}${Object.keys(mine()).map(n => `<button class="chip" data-preset="${esc(n)}" data-mine="1">${esc(n)}</button>`).join('')}<button class="chip" data-preset="+">+ Garder le mien</button></div><h3 class="lab" style="margin-bottom:3px">Type de voix</h3><div class="hint" id="hint">${MODES[f.mode]}</div>${tiles(Object.keys(MODES), f.mode, 'mode')}</div>`
    : `<div class="pickc"><h3 class="lab">${t.type === 'drums' ? 'Kit de batterie' : 'Son du clavier'}</h3>${t.type === 'drums' ? tiles(Object.keys(KITS), t.kit, 'kit') : tiles(Object.keys(KEYS), t.inst, 'inst')}</div>`;
  return `<div class="pbody">${son ? `<div class="grp"><h3>Son importé</h3>${slider('pitch', f.pitch)}<p class="hint" style="margin:0 0 8px">C'est une voix ? Tu peux lui mettre l'autotune et les autres effets.</p><button class="btn sm" data-voix>Traiter comme une voix</button></div>` : left}${au ? `<div class="grp"><h3>Voix</h3>${slider('pitch', f.pitch)}${f.mode === 'Autotune' ? slider('retune', f.retune) + `<label class="tog"><input type="checkbox" data-fx="harmonies"${f.harmonies ? ' checked' : ''}>Harmonies</label>` : ''}${f.mode === 'Vocodeur' ? select('Synthé', 'carrier', ['Suit ma voix', 'Accord fixe', 'Note unique'], f.carrier) : ''}${/Auto|Voco/.test(f.mode) ? `<label class="selw mob">Note<select class="sel" data-key>${NOTES.map((n, i) => `<option value="${i}"${i === P.key ? ' selected' : ''}>${n}</option>`).join('')}</select></label><label class="selw mob">Gamme<select class="sel" data-scale>${Object.keys(SCALES).map(n => `<option${n === P.scale ? ' selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}<label class="tog"><input type="checkbox" data-fx="mon"${E.mon?.id === t.id ? ' checked' : ''}>M'entendre dans le casque</label></div>` : ''}
  <div class="grp"><h3>Égaliseur</h3>${['low', 'mid', 'high', 'comp'].map(k => slider(k, f[k])).join('')}<label class="tog"><input type="checkbox" data-fx="cut"${f.cut ? ' checked' : ''}>Enlever les bruits graves</label></div><div class="grp"><h3>Espace</h3>${slider('reverb', f.reverb)}${slider('delay', f.delay)}${slider('fb', f.fb)}${select('Rythme', 'fig', Object.keys(FIGURES), f.fig)}</div>
  <div class="grp"><h3>Piste</h3><label class="sl"><span>Volume</span><output>${pct(t.vol)}</output><input type="range" data-v="vol" min="0" max="1" step="0.01" value="${t.vol}" style="--p:${t.vol * 100}%"></label><label class="sl"><span>Gauche / droite</span><output>${panv(t.pan)}</output><input type="range" data-v="pan" min="-1" max="1" step="0.05" value="${t.pan}" style="--p:${fill(t.pan, -1, 1)}"></label></div></div>`;
}
const panv = v => (Math.abs(v) < 0.03 ? 'centre' : (v < 0 ? 'G ' : 'D ') + Math.round(Math.abs(v) * 100));
/** Position exacte d'un clip : mesure, temps, quart de temps. */
function posFields(c) {
  const b = clipStart(P, c) / beat(P) + 1e-6, v = [Math.floor(b / 4) + 1, Math.floor(b % 4) + 1, +((b % 1) * 4 + 1).toFixed(2)];
  return `<div class="pos"><span>Début</span>${[['Mesure', 1, 999, 1], ['Temps', 1, 4, 1], ['Quart', 1, 4.99, 0.01]].map(([n, a, z, st], i) => `<label><input type="number" data-pos="${i}" min="${a}" max="${z}" step="${st}" value="${v[i]}"><small>${n}</small></label>`).join('')}</div>`;
}
function clipPanel(c) {
  const s = (k, n, v, b, f) => `<label class="sl"><span>${n}</span><output>${f(v)}</output><input type="range" data-cl="${k}" min="0" max="${b}" step="0.01" value="${v}" style="--p:${v / b * 100}%"></label>`, sec = v => v.toFixed(2).replace('.', ',') + ' s', m = Math.min(5, c.dur / 2);
  return `<div class="pbody"><div class="grp" style="max-width:330px"><h3>Position exacte</h3>${posFields(c)}<p class="hint" style="margin:0 0 10px">Début ${fine(c.start)}, durée ${fine(c.dur)}</p><div class="chips" style="margin:0"><button class="chip" data-nudge="-0.01">◀ 10 ms</button><button class="chip" data-nudge="0.01">10 ms ▶</button><button class="chip" data-nudge="grid">Caler sur la grille</button></div></div><div class="grp"><h3>Volume et fondus</h3>${s('gain', 'Volume', c.gain, 2, pct)}${s('fi', 'Fondu au début', Math.min(m, c.fi || 0), m, sec)}${s('fo', 'Fondu à la fin', Math.min(m, c.fo || 0), m, sec)}</div><div class="grp" style="max-width:380px"><h3>Nettoyer la voix</h3><p style="color:var(--mu);font-size:13px;margin-bottom:12px">Enlève le souffle, adoucit les « s », baisse les silences et règle le niveau. À faire sur une voix, pas sur une instru.</p><div class="chips" style="margin:0"><button class="btn sm" data-c="clean">Nettoyer</button>${c.orig ? '<button class="btn sm" data-c="orig">Revenir à la prise d\'origine</button>' : ''}<button class="btn sm" data-c="wav">Télécharger ce son</button></div></div></div>`;
}
const cw = () => (mobile() ? 32 : 27);
function notePanel(t, c) {
  const n = c.bars * 16, bar = `<div class="edbar"><span class="fld">Motif<select class="sel" data-bars>${[1, 2, 4, 8].map(b => `<option value="${b}"${b === c.bars ? ' selected' : ''}>${b} mesure${b > 1 ? 's' : ''}</option>`).join('')}</select></span>${posFields(c)}${t.type === 'drums' ? '<span class="lb2">Rythmes prêts</span>' + Object.keys(GROOVES).map(g => `<button class="chip" data-groove="${g}">${g}</button>`).join('') : `<button class="btn sm" data-chords>${IC.chord}Suite d'accords</button><button class="chip${triad ? ' on' : ''}" data-triad aria-pressed="${triad}" title="Chaque clic pose un accord entier, toujours juste">Poser des accords : ${triad ? 'oui' : 'non'}</button><span class="hint dk" style="margin:0">Clique pour ajouter une note, reclique pour l'enlever.</span>`}<button class="chip" data-clear>Effacer</button></div>`;
  if (t.type === 'drums') { const on = new Set(c.notes.map(q => q.p + ':' + q.t)); return `<div class="pbody ed">${bar}<div class="grid">${DRUMS.map((d, r) => `<div class="drow" data-r="${r}"><span class="lb"><button data-hit="${r}" title="Écouter">${esc(t.samples?.[r]?.name || d)}</button><button class="own${t.samples?.[r] ? ' on' : ''}" data-own="${r}" title="Mettre mon propre son" aria-label="Changer le son de ${d}">${IC.file}</button></span>${Array.from({ length: n }, (_, s) => `<button class="cell${s % 8 < 4 ? ' q' : ''}${on.has(r + ':' + s) ? ' on' : ''}" data-s="${s}" aria-label="${d}, pas ${s + 1}" aria-pressed="${on.has(r + ':' + s)}"><i></i></button>`).join('')}</div>`).join('')}</div></div>`; }
  const W = cw() * 0.9, rows = []; for (let p = 96; p >= 24; p--) rows.push(p); const bg = rows.map((p, i) => (inScale(p, P.key, P.scale) ? '' : `<rect y="${i * 18}" width="${n * W}" height="18" fill="#000" opacity=".38"/>`) + `<rect y="${i * 18 + 17}" width="${n * W}" height="1" fill="#1b1b24"/>`).join('') + Array.from({ length: n }, (_, s) => `<rect x="${s * W}" width="1" height="${rows.length * 18}" fill="${s % 16 ? s % 4 ? '#1d1d27' : '#323240' : '#55556a'}"/>`).join('');
  return `<div class="pbody ed">${bar}<div class="grid"><div class="roll" style="width:${62 + n * W}px">${rows.map(p => `<button class="key${[1, 3, 6, 8, 10].includes(p % 12) ? ' bk' : ''}" data-key="${p}" tabindex="-1">${noteName(p)}</button>`).join('')}<div class="notes" style="width:${n * W}px;height:${rows.length * 18}px"><svg width="${n * W}" height="${rows.length * 18}" style="background:#15151C;display:block">${bg}</svg>${c.notes.map((q, i) => `<div class="note" data-n="${i}" style="--x:${q.t * W};--w:${q.l * W};--y:${(96 - q.p) * 18}"></div>`).join('')}<div class="now" id="now" hidden></div></div></div></div></div>`;
}

// ---------------------------------------------------------------- lecture et affichage continu
function head() { const e = $('#ph'); if (e) e.style.transform = `translateX(${X(E.pos)}px)`; }
const lv = an => { const b = lv.b ||= new Float32Array(1024); an.getFloatTimeDomainData(b); let m = 0; for (const v of b) m = Math.max(m, Math.abs(v)); return m; };
let wasPlaying = false;
function frame() {
  requestAnimationFrame(frame); if (!P || !$('#ph')) return; const s = E.pos, b = s / beat(P) + 1e-4; head(); $('#tb').textContent = place(s); $('#ts').textContent = fine(s);
  if (E.playing !== wasPlaying) { wasPlaying = E.playing; renderTop(); }
  if (E.playing) { const a = $('#arr'), x = X(s) - a.scrollLeft, vw = a.clientWidth - $('.corner').offsetWidth; if (!drag && (x > vw * 0.9 || x < 0)) a.scrollLeft = X(s) - vw * 0.12; }
  if (E.g) for (const r of $$('.row')) { const st = E.g.strips.get(r.dataset.t), v = $('.vu i', r); if (st) { let m = lv(st.meter); if (E.mic && r.dataset.t === sel.t && track()?.type === 'audio') m = Math.max(m, lv(E.mic.meter)); const k = Math.max(m, (v._m || 0) * 0.9); if (k > 0.001 || v._m > 0.001) v.style.transform = `scaleX(${Math.min(1, Math.sqrt(k))})`; v._m = k; } }
  const c = clip(); if (tab === 'ed' && panelOpen && c?.notes) { const q = b - c.start, inn = E.playing && q >= 0 && q < c.len, stp = inn ? Math.floor((q % (c.bars * 4)) * 4) : -1; const nw = $('#now'); if (nw) { nw.hidden = !inn; nw.style.transform = `translateX(${(q % (c.bars * 4)) * 4 * cw() * 0.9}px)`; } else if (stp !== frame.s) { $$('.cell.now').forEach(e => e.classList.remove('now')); if (stp >= 0) $$(`.cell[data-s="${stp}"]`).forEach(e => e.classList.add('now')); frame.s = stp; } }
  const nt = E.g?.strips.get(sel.t)?.note, h = $('#hint'); if (h && track()?.fx.mode === 'Autotune' && E.playing && nt?.[0]) h.textContent = `Tu chantes ${nt[0]}, corrigé en ${nt[1]}.`;
}
const toggle = async () => { if (recording) return stopRecord(); if (E.playing) E.stop(); else { if (E.pos0 >= projectEnd(P) && projectEnd(P) > 0) E.pos0 = 0; E.sync(P); await E.play(); } renderTop(); };
E.onend = () => { E.stop(); E.pos0 = 0; renderTop(); };
const seek = s => { s = Math.max(0, s); if (recording) return; if (E.playing) E.play(s); else { E.pos0 = s; head(); } };
const snapS = (s, e) => { if (!GRIDS[grid] || e?.altKey) return Math.max(0, s); const g = beat(P) * GRIDS[grid]; return Math.max(0, Math.round(s / g) * g); };

// ---------------------------------------------------------------- enregistrement
async function micOn() {
  try { await E.openMic(localStorage.getItem('mt-mic') || undefined); return true; } catch (e) {
    if (e.name === 'OverconstrainedError' && localStorage.getItem('mt-mic')) { localStorage.removeItem('mt-mic'); return micOn(); }
    toast(e.name === 'NotAllowedError' ? "Le micro est bloqué. Autorise-le dans la barre d'adresse du navigateur, puis réessaie." : e.name === 'NotFoundError' ? 'Aucun micro trouvé. Branche-en un, puis réessaie.' : 'Le micro ne répond pas : ' + e.message, 'err'); return false;
  }
}
const record = busyDo(async () => {
  if (recording) return stopRecord(); let t = track();
  if (t?.type === 'keys') { await E.init(); const pos = E.pos; recording = { t: t.id, keys: true, notes: [], held: new Map(), pos }; E.sync(P); await E.play(pos, { rec: 'clavier', countIn: 4 * beat(P) }); render(); return; }
  if (!await micOn()) return; if (!t || t.type !== 'audio' || t.kind === 'Son') { t = P.tracks.find(q => q.type === 'audio' && !q.kind && !q.clips.length); if (!t) { mark(); t = newTrack('audio'); P.tracks.push(t); } sel = { t: t.id, c: null }; tab = 'fx'; }
  if (!localStorage.getItem('mt-casque')) { localStorage.setItem('mt-casque', 1); toast("Mets un casque : sinon le micro enregistre aussi l'instru."); }
  const mon = E.mon?.id === t.id; E.sync(P); if (mon || localStorage.getItem('mt-mon') === '1') E.monitor(t); const pos = E.pos; recording = { t: t.id, pos, pk: [] }; await E.record(t, pos, localStorage.getItem('mt-dec') === '0' ? 0 : 4 * beat(P));
  E.cap.onpart = ({ at, data }) => { const r = recording; if (!r) return; const s = at / E.ctx.sampleRate - E.recT0 - E.latency(); if (s < 0) return; let m = 0; for (const v of data) m = Math.max(m, Math.abs(v)); r.pk.push(m); r.s0 ??= s; r.hot = Math.max(r.hot || 0, m); liveClip(); }; render();
});
function liveClip() { const r = recording, row = $(`.row[data-t="${r.t}"] .lane`); if (!row) return; let el = $('.live', row); if (!el) { el = document.createElement('div'); el.className = 'clip live'; el.innerHTML = '<span>Enregistrement</span><canvas></canvas>'; row.append(el); } const w = X(r.pk.length * 2048 / E.ctx.sampleRate), vis = Math.min(w, 2400), off = w - vis; el.style.cssText = `--x:${X(r.pos + r.s0)};--w:${w}`; const k = E.ctx.sampleRate / 2048 / pps; wave(canvasFor($('canvas', el), off, vis, el.clientHeight - 14), vis, el.clientHeight - 14, '#FF2D87', x => r.pk[Math.floor((x + off) * k)] || 0); }
/** Une nouvelle prise remplace ce qu'il y avait dessous. */
function carve(t, a, b) { t.clips = t.clips.flatMap(c => { const e = c.start + c.dur; if (e <= a || c.start >= b) return [c]; const o = []; if (c.start < a - 0.02) o.push({ ...c, dur: a - c.start, fo: 0 }); if (e > b + 0.02) o.push({ ...c, id: uid(), start: b, off: c.off + b - c.start, dur: e - b, fi: 0 }); return o; }); }
async function stopRecord() {
  const r = recording; if (!r || r.ending) return; r.ending = true;
  if (r.keys) {
    const end = E.pos; E.stop(); recording = null; for (const p of [...r.held.keys()]) keyUp(p, r, end); if (r.notes.length) edit(() => { const t = P.tracks.find(q => q.id === r.t), a = Math.floor(Math.min(...r.notes.map(n => n.a)) / 16 + 1e-6) * 16, z = Math.max(...r.notes.map(n => n.a + n.l)), bars = [1, 2, 4, 8, 16, 32, 64].find(b => b * 16 >= z - a) || 64; const c = { ...emptyClip(a / 4, bars), notes: r.notes.map(n => ({ p: n.p, t: n.a - a, l: n.l })) }; t.clips = t.clips.filter(k => k.start + k.len <= c.start || k.start >= c.start + c.len); t.clips.push(c); sel = { t: t.id, c: c.id }; tab = 'ed'; }); else render(); return;
  }
  const o = await E.finishRecord(); recording = null; if (!o) { render(); return toast('Prise trop courte.'); }
  const id = uid(), blob = db.wav([o.x], E.ctx.sampleRate); try { await db.putAudio(id, blob, 'prise'); } catch { toast("La prise n'a pas pu être gardée : il n'y a plus de place. Télécharge-la depuis l'onglet Clip.", 'err'); }
  const b = E.ctx.createBuffer(1, o.x.length, E.ctx.sampleRate); b.copyToChannel(o.x, 0); E.bufs.set(id, b);
  edit(() => { const t = P.tracks.find(q => q.id === r.t); carve(t, o.start, o.start + b.duration); const c = { id: uid(), start: o.start, off: 0, dur: b.duration, audio: id, gain: 1, name: `Prise ${t.takes = (t.takes || 0) + 1}` }; t.clips.push(c); sel = { t: t.id, c: c.id }; });
  if (!(r.hot > 0.004)) toast("Le micro n'a rien capté. Vérifie-le dans les réglages.", 'err'); else if (r.hot > 0.985) toast('Ça sature : baisse le micro ou recule un peu.', 'err'); E.pos0 = o.start; head();
}

// clavier de l'ordinateur et du piano roll
const KEYMAP = { KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7, KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11, KeyK: 12, KeyO: 13, KeyL: 14, KeyP: 15, Semicolon: 16 }, down = new Map();
async function keyDown(p) { const t = track(); if (t?.type !== 'keys' || down.has(p)) return; down.set(p, null); await E.init(); await E.ctx.resume(); E.sync(P); if (!down.has(p)) return; down.set(p, playNote(E.ctx, E.g.strips.get(t.id).in, t.inst, p, E.ctx.currentTime, null, 0.8)); $(`[data-key="${p}"]`)?.classList.add('dn'); if (recording?.keys && E.ctx.currentTime > E.t0 - 0.1) recording.held.set(p, E.pos); }
function keyUp(p, r = recording, end = null) { down.get(p)?.release(); down.delete(p); $(`[data-key="${p}"]`)?.classList.remove('dn'); if (r?.keys && r.held.has(p)) { const q = beat(P) / 4, a = Math.round(r.held.get(p) / q); r.notes.push({ p, a, l: Math.max(1, Math.round((end ?? E.pos) / q) - a) }); r.held.delete(p); } }
async function hit(r) { await E.init(); await E.ctx.resume(); E.sync(P); const t = track(), n = E.ctx.createBufferSource(), q = drumSound(E.ctx, E.bufs, t, r); n.buffer = q.b; n.connect(E.g.strips.get(t.id).in); n.start(0, q.at); }
async function hear(p) { const t = track(); await E.init(); await E.ctx.resume(); E.sync(P); playNote(E.ctx, E.g.strips.get(t.id).in, t.inst, p, E.ctx.currentTime, 0.25, 0.8); }

// ---------------------------------------------------------------- actions sur les clips
const clipAct = {
  cut() { const t = track(), c = clip(); if (!c) return; let s = E.pos; const a = clipStart(P, c), d = clipDur(P, c); if (s <= a + 0.02 || s >= a + d - 0.02) return toast('Place le curseur dans le clip pour le couper.'); edit(() => { const n = { ...copy(c), id: uid() }; if (c.notes) { const b = clamp(Math.round((s / beat(P) - c.start) * 4) / 4, 0.25, c.len - 0.25), L = c.bars * 16, sh = (b * 4) % L; n.start = c.start + b; n.len = c.len - b; n.notes = n.notes.map(q => ({ ...q, t: (q.t - sh + L) % L })); c.len = b; } else { n.start = s; n.off = c.off + s - a; n.dur = a + d - s; n.fi = 0; c.dur = s - a; c.fo = 0; } t.clips.push(n); sel.c = n.id; }); },
  dup() { const t = track(), c = clip(); if (c) edit(() => { const n = { ...copy(c), id: uid() }; n.start = c.start + (c.notes ? c.len : c.dur); t.clips.push(n); sel.c = n.id; }); },
  del() { const t = track(), c = clip(); if (c) edit(() => { t.clips = t.clips.filter(q => q !== c); sel.c = null; }); },
  async clean() { const c = clip(), w = wait('Nettoyage de la voix'); try { const b = E.bufs.get(c.audio), y = await job('clean', mono(b), b.sampleRate), id = uid(); await db.putAudio(id, db.wav([y], b.sampleRate), 'voix nettoyée'); const n = E.ctx.createBuffer(1, y.length, b.sampleRate); n.copyToChannel(y, 0); E.bufs.set(id, n); edit(() => { c.orig ||= c.audio; c.audio = id; }); toast('Voix nettoyée.', 'ok'); } catch (e) { console.error(e); toast('Le nettoyage a raté.', 'err'); } finally { w.close(); } },
  orig() { const c = clip(); edit(() => { c.audio = c.orig; delete c.orig; }); },
  wav() { const c = clip(), b = E.bufs.get(c.audio); download(db.wav(Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i)), b.sampleRate), `${P.name} - ${c.name || 'clip'}.wav`); },
};
const add = async k => {
  if (k === 'import') { const f = await pick('audio/*,.mp3,.wav,.flac,.m4a,.ogg', true); return importFiles(f); }
  edit(() => { const t = newTrack(k), at = Math.floor(E.pos / beat(P) / 4 + 1e-6) * 4; if (k === 'drums') t.clips.push(emptyClip(at, 1)); if (k === 'keys') t.clips.push(emptyClip(at, 2)); P.tracks.push(t); sel = { t: t.id, c: t.clips[0]?.id || null }; tab = k === 'audio' ? 'fx' : 'ed'; if (k !== 'audio') panelOpen = true; }); $('#arr').scrollTop = 1e6;
};
function trackDialog(t) {
  dialog(`<h2 class="disp">Piste</h2><label class="f">Nom<input id="tn" value="${esc(t.name)}" maxlength="60"></label><div class="lab">Couleur</div><div class="colors">${COLORS.map(c => `<button data-d="col" data-c="${c}" style="--c:${c}" class="${c === t.color ? 'on' : ''}" aria-label="Couleur ${c}"></button>`).join('')}</div><div class="foot"><button class="btn" data-d="del">Supprimer</button><button class="btn" data-d="dup">Dupliquer</button><button class="btn pk" data-d="ok">OK</button></div>`, {
    col: (o, _, b) => { $$('.colors button', o).forEach(x => x.classList.toggle('on', x === b)); }, ok: (o, c) => { const n = $('#tn', o).value.trim(), col = $('.colors .on', o)?.dataset.c; c(); edit(() => { t.name = n || t.name; t.color = col || t.color; }); },
    del: (_, c) => { c(); edit(() => { P.tracks = P.tracks.filter(q => q.id !== t.id); sel = { t: P.tracks[0]?.id || null, c: null }; }); }, dup: (_, c) => { c(); edit(() => { const n = copy(t); n.id = uid(); n.clips.forEach(q => { q.id = uid(); }); n.name += ' (copie)'; n.color = newTrack(t.type).color; P.tracks.splice(P.tracks.indexOf(t) + 1, 0, n); sel = { t: n.id, c: null }; }); },
  });
}
async function settings() {
  const ok = await micOn(), devs = (await navigator.mediaDevices?.enumerateDevices() || []).filter(d => d.kind === 'audioinput'), cal = +localStorage.getItem('mt-calib'); let run = true;
  const d = dialog(`<h2 class="disp">Micro et réglages</h2><label class="f">Micro<select id="mic">${devs.map(m => `<option value="${esc(m.deviceId)}"${m.deviceId === E.micId ? ' selected' : ''}>${esc(m.label || 'Micro')}</option>`).join('') || '<option>Aucun micro</option>'}</select></label><div class="vu" style="--c:var(--pk);height:8px;margin-bottom:6px"><i id="ml"></i></div><p style="font-size:13px">Parle : la barre doit bouger sans aller jusqu'au bout.</p>
  <label class="tog"><input type="checkbox" id="sm"${localStorage.getItem('mt-mon') === '1' ? ' checked' : ''}>M'entendre dans le casque quand j'enregistre</label><label class="tog"><input type="checkbox" id="sd"${localStorage.getItem('mt-dec') !== '0' ? ' checked' : ''}>Décompte d'une mesure avant d'enregistrer</label>
  <div class="lab" style="margin-top:16px">Décalage de la voix</div><p style="font-size:13px" id="ci">${cal ? `Mesuré : ${Math.round(cal * 1000)} ms.` : `Estimé : ${Math.round(E.latency() * 1000)} ms.`} Si ta voix tombe à côté du rythme, colle le casque au micro, monte un peu le son et lance la mesure.</p><button class="btn sm" data-d="cal"${ok ? '' : ' disabled'}>Mesurer</button><label class="f" style="margin-top:14px">Réglage à la main, en ms (plus = voix plus tôt)<input id="sl" type="number" step="5" value="${localStorage.getItem('mt-decal') || 0}"></label>
  <label class="f">Finition du morceau<select id="fin">${Object.keys(FINISH).map(f => `<option${f === P.finish ? ' selected' : ''}>${f}</option>`).join('')}</select></label><div class="foot"><button class="btn pk" data-d="close">Fermer</button></div>`, {
    close: () => { run = false; const s = $('#sl', d.o).value; localStorage.setItem('mt-decal', clamp(+s || 0, -500, 500)); }, cal: async (o, _, b) => { b.disabled = true; $('#ci', o).textContent = 'Mesure en cours, six clics...'; const m = await E.calibrate(); $('#ci', o).textContent = m ? `Mesuré : ${Math.round(m * 1000)} ms. C'est réglé.` : "Le micro n'entend pas les clics. Rapproche le casque du micro, monte le son et réessaie."; b.disabled = false; },
  });
  d.o.onchange = async e => { if (e.target.id === 'mic') { localStorage.setItem('mt-mic', e.target.value); localStorage.removeItem('mt-calib'); await micOn(); } if (e.target.id === 'sm') localStorage.setItem('mt-mon', e.target.checked ? 1 : 0); if (e.target.id === 'sd') localStorage.setItem('mt-dec', e.target.checked ? 1 : 0); if (e.target.id === 'fin') edit(() => { P.finish = e.target.value; }); };
  (function m() { if (!run) return; if (E.mic) $('#ml', d.o).style.transform = `scaleX(${Math.min(1, Math.sqrt(lv(E.mic.meter)))})`; requestAnimationFrame(m); })();
}
function exportDialog() {
  if (!projectEnd(P)) return toast('Il n\'y a encore rien à exporter.');
  dialog(`<h2 class="disp">Exporter</h2><p>${esc(P.name)}, ${fmt(projectEnd(P))}</p><div class="lab">Finition</div><div class="opts">${Object.keys(FINISH).map(f => `<button class="chip${f === P.finish ? ' on' : ''}" data-d="fin">${f}</button>`).join('')}</div><div style="display:grid;gap:8px"><button class="btn pk" data-d="mp3">MP3, pour envoyer</button>${/Windows/.test(navigator.userAgent) ? '<button class="btn" data-d="cut">Envoyer dans MeeCut, pour une vidéo</button>' : ''}<button class="btn" data-d="wav">WAV, qualité maximale</button><button class="btn" data-d="stems">Chaque piste en WAV</button><button class="btn" data-d="proj">Fichier du projet (.meetracks)</button></div><div class="foot"><button class="btn sm" data-d="close">Fermer</button></div>`, {
    fin: (o, _, b) => { edit(() => { P.finish = b.textContent; }); $$('.chip', o).forEach(x => x.classList.toggle('on', x === b)); }, mp3: (_, c) => { c(); doExport('mp3'); }, cut: (_, c) => { c(); doExport('cut'); }, wav: (_, c) => { c(); doExport('wav'); }, stems: (_, c) => { c(); doExport('stems'); }, proj: async (_, c) => { c(); await flush(); download(await db.pack(copy(P)), packName(P)); },
  });
}
const doExport = busyDo(async kind => {
  E.stop(); await E.init(); const w = wait('Export en cours'); try {
    if (kind === 'stems') { for (const t of P.tracks.filter(q => q.clips.length)) { download(db.wav(await E.render(P, t.id), 48000), `${P.name} - ${t.name}.wav`); await new Promise(r => setTimeout(r, 350)); } }
    else { const [l, r] = await E.render(P); if (kind === 'wav') download(db.wav([l, r], 48000), P.name + '.wav'); else { const m = new Worker(new URL('./mp3.js', import.meta.url), { type: 'module' }); const b = await new Promise((ok, ko) => { m.onmessage = e => ok(e.data); m.onerror = e => ko(new Error(e.message || 'MP3 impossible')); m.postMessage({ l, r, sr: 48000, kbps: 256 }); }); m.terminate(); download(b, P.name + '.mp3'); if (kind === 'cut') { const u = 'meecut://son?nom=' + encodeURIComponent(P.name.replace(/[\\/:*?"<>|]/g, ' ').trim() + '.mp3'); setTimeout(() => { const f = document.createElement(/Firefox/.test(navigator.userAgent) ? 'iframe' : 'a'); f.hidden = true; if (f.click && f.tagName === 'A') { f.href = u; f.click(); } else { f.src = u; document.body.append(f); setTimeout(() => f.remove(), 3000); } }, 400); return toast('Ton son part dans MeeCut. S\'il ne s\'ouvre pas, tu le retrouves dans MeeCut, « Musique ».', 'ok'); } } }
    toast('Export terminé, regarde tes téléchargements.', 'ok');
  } finally { w.close(); }
});

// ---------------------------------------------------------------- idées, accords, sons à soi
/** Compose batterie, basse, accords et mélodie. Une nouvelle idée remplace la précédente, jamais le reste du projet. */
function applyIdea(style) {
  const rest = P.tracks.filter(t => !t.idea), keep = rest.some(t => t.clips.length), r = idea(style, keep ? { key: P.key, scale: P.scale, bpm: P.bpm } : {}); P.bpm = r.bpm; P.key = r.key; P.scale = r.scale; P.tracks = rest;
  r.tracks.forEach((q, i) => { const t = { ...newTrack(q.type, q.name), idea: true, vol: q.vol, color: COLORS[[0, 1, 2, 3][i]] }; Object.assign(t.fx, q.fx); if (q.kit) t.kit = q.kit; if (q.inst) t.inst = q.inst; t.clips.push({ ...emptyClip(0, 4), len: 32, notes: q.notes, name: q.name }); P.tracks.push(t); });
  sel = { t: P.tracks.find(t => t.idea).id, c: P.tracks.find(t => t.idea).clips[0].id }; tab = 'ed';
}
function ideaDialog() {
  if (recording) return; const before = JSON.stringify(P), selB = { ...sel }; let cur = null, kept = false; E.stop();
  const go = async (o, s) => { cur = s; applyIdea(s); P.loop = { on: true, a: 0, b: 32 * beat(P), set: true }; E.sync(P); render(); if (projectEnd(P)) zoomFit(); $$('.tiles button', o).forEach(b => b.classList.toggle('on', b.dataset.s === s)); $('#again', o).disabled = $('#keep', o).disabled = false; $('#what', o).textContent = `${s}, ${P.bpm} BPM, ${NOTES[P.key]} ${P.scale.toLowerCase()}`; await E.play(0); renderTop(); };
  dialog(`<h2 class="disp">Une idée de départ</h2><p>Choisis un style : batterie, basse, accords et mélodie se créent tout seuls. ${P.tracks.some(t => !t.idea && t.clips.length) ? 'Tes pistes restent là, et ton tempo est respecté.' : ''}</p><div class="tiles two">${Object.keys(STYLES).map((s, i) => `<button data-d="style" data-s="${esc(s)}" style="${cv(COLORS[(i * 3 + 2) % 10])}">${esc(s)}<small>${STYLES[s].about}</small></button>`).join('')}</div><p id="what" style="margin:14px 0 0;min-height:21px;color:var(--tx)"></p><div class="foot"><button class="btn" data-d="close">Annuler</button><button class="btn" id="again" data-d="again" disabled>Une autre</button><button class="btn pk" id="keep" data-d="keep" disabled>Garder</button></div>`, {
    style: (o, _, b) => go(o, b.dataset.s), again: o => go(o, cur), keep: (_, c) => { kept = true; c(); },
    close: () => { E.stop(); E.pos0 = 0; if (kept) { undo.push(before); redo = []; P.loop.on = JSON.parse(before).loop.on; save(); } else { P = JSON.parse(before); sel = selB; } E.sync(P); render(); },
  });
}
function chordDialog() {
  const c = clip(), sc = base(P.scale), before = JSON.stringify(c); let mood = Object.keys(PROGS[sc])[0], feel = 'Longs', kept = false; E.stop();
  const put = async o => { c.notes = progression(P.key, P.scale, PROGS[sc][mood], FEELS[feel]); c.bars = 4; c.len = Math.max(16, c.len); $$('.chip', o).forEach(b => b.classList.toggle('on', b.textContent === mood || b.textContent === feel)); renderArr(); renderPanel(); $('#keep', o).disabled = false; await E.play(c.start * beat(P)); renderTop(); };
  dialog(`<h2 class="disp">Suite d'accords</h2><p>Quatre accords qui vont ensemble, en ${NOTES[P.key]} ${sc.toLowerCase()}. Ils remplacent les notes de ce clip.</p><div class="lab">Ambiance</div><div class="opts">${Object.keys(PROGS[sc]).map(m => `<button class="chip" data-d="mood">${m}</button>`).join('')}</div><div class="lab">Façon de jouer</div><div class="opts">${Object.keys(FEELS).map(m => `<button class="chip${m === feel ? ' on' : ''}" data-d="feel">${m}</button>`).join('')}</div><div class="foot"><button class="btn" data-d="close">Annuler</button><button class="btn pk" id="keep" data-d="keep" disabled>Garder</button></div>`, {
    mood: (o, _, b) => { mood = b.textContent; put(o); }, feel: (o, _, b) => { feel = b.textContent; put(o); }, keep: (_, x) => { kept = true; x(); },
    close: () => { E.stop(); E.pos0 = c.start * beat(P); const now = JSON.stringify(c); Object.assign(c, JSON.parse(before)); if (kept) edit(() => Object.assign(c, JSON.parse(now))); else render(); },
  });
}
async function ownSound(row, f) {
  const t = track(); f ||= (await pick('audio/*,.mp3,.wav,.flac,.m4a,.ogg'))[0]; if (!f || t?.type !== 'drums') return;
  try { const b = await E.decode(f); if (b.duration > 12) return toast('Ce son est trop long pour la boîte à rythmes (12 secondes maximum). Dépose-le plutôt sur une nouvelle piste.', 'err'); const id = uid(); await db.putAudio(id, f, f.name); E.bufs.set(id, b); edit(() => { t.samples = { ...t.samples, [row]: { id, name: f.name.replace(/\.\w+$/, '').slice(0, 40) } }; }); hit(row); } catch (e) { console.error(e); toast(`Impossible de lire ${f.name}. Essaie en WAV ou en MP3.`, 'err'); }
}
function ownMenu(b, row) { const t = track(); if (!t.samples?.[row]) return ownSound(row); menu(b, [['Choisir un autre son', () => ownSound(row), IC.file], ['Remettre le son du kit', () => edit(() => { t.samples = { ...t.samples }; delete t.samples[row]; }), IC.undo]]); }

function gotoDialog() {
  if (recording) return; const b = E.pos / beat(P) + 1e-6, go = (o, c) => { const v = $$('input', o).map(i => +i.value || 1); c(); seek(((v[0] - 1) * 4 + v[1] - 1 + (v[2] - 1) / 4) * beat(P)); const a = $('#arr'); a.scrollLeft = Math.max(0, X(E.pos) - a.clientWidth / 3); };
  const d = dialog(`<h2 class="disp">Aller à</h2><div class="pos big">${[['Mesure', Math.floor(b / 4) + 1, 999], ['Temps', Math.floor(b % 4) + 1, 4], ['Quart', Math.floor((b % 1) * 4) + 1, 4]].map(([n, v, m]) => `<label><input type="number" min="1" max="${m}" value="${v}"><small>${n}</small></label>`).join('')}</div><p style="margin:14px 0 0">Une mesure a 4 temps, un temps a 4 quarts.</p><div class="foot"><button class="btn" data-d="close">Annuler</button><button class="btn pk" data-d="ok">Y aller</button></div>`, { ok: go });
  $('input', d.o).select(); d.o.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(d.o, d.close); } };
}
function nudge(d) { const c = clip(); if (!c) return; edit(() => { const s = clipStart(P, c), g = beat(P) * (GRIDS[grid] || 0.25), n = Math.max(0, d === 'grid' ? Math.round(s / g) * g : s + d); c.start = c.notes ? n / beat(P) : n; }); }
function tip(x, y, txt) { const t = $('#tip'); if (!t) return; t.hidden = !txt; if (txt) { t.textContent = txt; t.style.left = clamp(x + 14, 8, innerWidth - 220) + 'px'; t.style.top = Math.max(8, y - 40) + 'px'; } }

// ---------------------------------------------------------------- événements
document.addEventListener('click', async e => {
  const q = s => e.target.closest(s); let b;
  if ((b = q('[data-new]'))) return b.dataset.new === 'ouvrir' ? openFile() : startSafe(b.dataset.new); if ((b = q('[data-open]'))) return openSafe(b.dataset.open);
  if ((b = q('[data-pm]'))) { const p = await db.getProject(b.dataset.pm); return menu(b, [['Dupliquer', async () => { await db.saveProject({ ...p, id: uid(), name: p.name + ' (copie)', date: Date.now() }); home(); }, IC.dup], ['Télécharger le projet', async () => download(await db.pack(p), packName(p)), IC.out], ['Supprimer', async () => { if (await ask('Supprimer ce projet ?', `« ${p.name} » et ses enregistrements seront effacés pour de bon.`, 'Supprimer')) { await db.removeProject(p.id); home(); } }, IC.del]]); }
  if (q('#pwa')) { const i = installer; installer = null; i.prompt(); await i.userChoice; return home(); }
  if (!P) return; const id = q('button[id]')?.id;
  const top = { home, undo: () => travel(undo, redo), redo: () => travel(redo, undo), zero: () => { if (!recording) { seek(0); $('#arr').scrollLeft = 0; } }, play: toggle, rec: record, metro: () => { E.metro = !E.metro; renderTop(); }, opts: () => !recording && settings(), exp: () => !recording && exportDialog(), zi: () => zoom(1.5), zo: () => zoom(1 / 1.5), goto: gotoDialog, idea: ideaDialog, loop: () => { if (recording) return; const c = clip(); edit(() => { P.loop.on = !P.loop.on; if (P.loop.on && !P.loop.set) { P.loop.a = c ? clipStart(P, c) : 0; P.loop.b = c ? clipStart(P, c) + clipDur(P, c) : 16 * beat(P); } }); } }[id]; if (top) return top();
  if (recording) return; if ((b = q('[data-here]'))) { sel = { t: b.closest('.row').dataset.t, c: null }; return record(); } if (q('[data-voix]')) return edit(() => { delete track().kind; }); if ((b = q('[data-nudge]'))) return nudge(b.dataset.nudge === 'grid' ? 'grid' : +b.dataset.nudge); if ((b = q('[data-add]'))) return add(b.dataset.add); const t = track(), c = clip();
  if ((b = q('.th [data-a]'))) { const r = P.tracks.find(x => x.id === b.closest('.row').dataset.t), a = b.dataset.a; if (a === 'mute' || a === 'solo') { mark(); r[a] = !r[a]; save(); E.sync(P); return render(); } if (sel.t !== r.id) sel = { t: r.id, c: null }; if (a === 'tmenu') { render(); return trackDialog(r); } if (a === 'fx') { tab = 'fx'; panelOpen = true; } if (a === 'sel' && mobile()) { panelOpen = true; tab = 'fx'; } if (E.mon && E.mon.id !== r.id) E.monitor(null); return render(); }
  if ((b = q('[data-tab]'))) { if (b.dataset.tab === 'toggle') panelOpen = !panelOpen; else { tab = b.dataset.tab; panelOpen = true; } renderPanel(); return paint(); }
  if ((b = q('.ptop [data-c], .pbody [data-c]'))) return clipAct[b.dataset.c](); if ((b = q('[data-mode]'))) { edit(() => { t.fx.mode = b.dataset.mode; }); return remon(); } if ((b = q('[data-kit]'))) return edit(() => { t.kit = b.dataset.kit; }); if ((b = q('[data-inst]'))) { edit(() => { t.inst = b.dataset.inst; }); return hear(t.inst === 'Basse 808' ? 36 : 64); }
  if ((b = q('[data-preset]'))) { const n = b.dataset.preset; if (n === '+') return dialog('<h2 class="disp">Garder ce réglage</h2><label class="f">Nom<input id="pn" maxlength="24" placeholder="Ma voix"></label><div class="foot"><button class="btn" data-d="close">Annuler</button><button class="btn pk" data-d="ok">Garder</button></div>', { ok: (o, cl) => { const v = $('#pn', o).value.trim(); if (!v || PRESETS[v]) return $('#pn', o).focus(); localStorage.setItem('mt-presets', JSON.stringify({ ...mine(), [v]: t.fx })); cl(); renderPanel(); } }); edit(() => { t.fx = { ...FX, ...(b.dataset.mine ? mine()[n] : PRESETS[n]) }; }); return remon(); }
  if (q('[data-triad]')) { triad = !triad; return renderPanel(); } if (q('[data-chords]')) return chordDialog(); if ((b = q('[data-own]'))) return ownMenu(b, +b.dataset.own);
  if ((b = q('[data-hit]'))) return hit(+b.dataset.hit); if ((b = q('[data-groove]'))) return edit(() => { const g = groove(t, b.dataset.groove, c.start); c.notes = g.notes; c.bars = g.bars; c.len = Math.max(c.len, g.len); }); if (q('[data-clear]')) return edit(() => { c.notes = []; });
});
document.addEventListener('contextmenu', e => { const b = e.target.closest('[data-mine]'); if (b) { e.preventDefault(); menu(b, [['Supprimer ce réglage', () => { const m = mine(); delete m[b.dataset.preset]; localStorage.setItem('mt-presets', JSON.stringify(m)); renderPanel(); }, IC.del]]); } });
const remon = () => { if (E.mon) E.monitor(track()); };
let touched = null; // un seul retour en arrière par geste sur un curseur
document.addEventListener('input', e => {
  const i = e.target; if (!P) return; if (i.id === 'zoom') { const f = 6 * 250 ** (i.value / 100) / pps; return zoom(f); } if (i.id === 'rowh') { rowH = +i.value; localStorage.setItem('mt-piste', rowH); P.tracks.forEach(t => { delete t.h; }); save(); return renderArr(); } const t = i.closest('.row') ? P.tracks.find(x => x.id === i.closest('.row').dataset.t) : track(); if (i.type !== 'range') return; if (touched !== i) { mark(); touched = i; } const v = +i.value; i.style.setProperty('--p', fill(v, +i.min, +i.max)); const o = i.parentElement.querySelector('output');
  if (i.dataset.v) { t[i.dataset.v] = v; if (o) o.textContent = i.dataset.v === 'pan' ? panv(v) : pct(v); } else if (i.dataset.fx) { t.fx[i.dataset.fx] = v; o.textContent = SL[i.dataset.fx][4](v); } else if (i.dataset.cl) { clip()[i.dataset.cl] = v; o.textContent = i.dataset.cl === 'gain' ? pct(v) : v.toFixed(2).replace('.', ',') + ' s'; paint(); return save(); } save(); E.sync(P);
});
document.addEventListener('change', async e => {
  const i = e.target; if (!P) return;
  if (i.id === 'zoom' || i.id === 'rowh') return i.blur(); if (i.id === 'grid') { grid = i.value; localStorage.setItem('mt-grille', grid); i.blur(); return renderArr(); }
  if (i.dataset.pos !== undefined) { const c = clip(), v = $$('[data-pos]').map(x => clamp(+x.value || 1, 1, +x.max)); return edit(() => { const b = (v[0] - 1) * 4 + v[1] - 1 + (v[2] - 1) / 4; c.start = c.notes ? b : b * beat(P); }); }
  if (i.type === 'range') { touched = null; if (i.dataset.cl) E.refresh(); if (i.dataset.v) { renderArr(); if (i.closest('.row')) renderPanel(); } renderTop(); if (i.dataset.fx) remon(); return; }
  if (i.id === 'pname') { const v = i.value.trim(); return edit(() => { P.name = v || 'Sans titre'; }); } if (i.id === 'bpm') { const v = clamp(Math.round(+i.value * 10) / 10 || P.bpm, 40, 240); return recording ? renderTop() : edit(() => { const k = beat(P); P.bpm = v; P.loop.a *= beat(P) / k; P.loop.b *= beat(P) / k; }); } if (i.id === 'key' || i.dataset.key !== undefined) return edit(() => { P.key = +i.value; }); if (i.id === 'scale' || i.dataset.scale !== undefined) return edit(() => { P.scale = i.value; });
  if (i.dataset.bars !== undefined) return edit(() => { const c = clip(), n = +i.value; if (n > c.bars) { const L = c.bars * 16, o = c.notes; c.notes = Array.from({ length: n / c.bars }, (_, k) => o.map(q => ({ ...q, t: q.t + k * L }))).flat(); } else c.notes = c.notes.filter(q => q.t < n * 16); c.len = Math.max(c.len, n * 4); c.bars = n; });
  if (i.dataset.fx === 'mon') { if (i.checked) { if (await micOn()) { E.sync(P); E.monitor(track()); toast('Avec un casque seulement, sinon ça siffle.'); } else i.checked = false; } else E.monitor(null); return; } if (i.dataset.fx) { edit(() => { track().fx[i.dataset.fx] = i.type === 'checkbox' ? i.checked : i.value; }); remon(); }
});
document.addEventListener('dblclick', e => { const i = e.target; if (i.closest?.('[data-split]')) { panH = 0; localStorage.removeItem('mt-panneau'); renderPanel(); return paint(); } if (i.type === 'range' && i.dataset.fx && P) { i.value = SL[i.dataset.fx][5]; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); } else if (i.closest?.('.clip')) { tab = 'ed'; panelOpen = true; renderPanel(); paint(); } });

let drag = null;
document.addEventListener('pointerdown', e => {
  if (!P || e.button || recording) return; const a = $('#arr'), q = s => e.target.closest(s); let b;
  const go = o => { drag = { x: e.clientX, y: e.clientY, before: JSON.stringify(P), ...o }; };
  if (q('#ruler')) { const f = v => seek(snapS((v.clientX - $('#ruler').getBoundingClientRect().left + a.scrollLeft) / pps, v)); f(e); return go({ move: f, free: true }); }
  if ((b = q('[data-split]'))) { e.preventDefault(); if (!panelOpen) { panelOpen = true; renderPanel(); } const pb = $('.pbody'), h0 = pb.offsetHeight; return go({ free: true, move: v => { panH = panClamp(h0 + e.clientY - v.clientY); $('.pbody').style.height = panH + 'px'; localStorage.setItem('mt-panneau', panH); paint(); } }); }
  if ((b = q('[data-rz]'))) { e.preventDefault(); const row = b.closest('.row'), t = P.tracks.find(x => x.id === row.dataset.t), h0 = row.offsetHeight; return go({ free: true, move: v => { t.h = clamp(h0 + v.clientY - e.clientY, 60, 240); row.style.setProperty('--row', t.h + 'px'); row.classList.toggle('s1', t.h < 94); row.classList.toggle('s0', t.h < 74); paint(); }, end: save }); }
  if (q('[data-here]')) return;
  if ((b = q('[data-lp]'))) { const k = b.dataset.lp, v0 = P.loop[k]; return go({ move: v => { const s = snapS(v0 + (v.clientX - e.clientX) / pps, v); P.loop[k] = k === 'a' ? Math.min(s, P.loop.b - beat(P)) : Math.max(s, P.loop.a + beat(P)); P.loop.set = true; const l = $('.loop'); l.style.setProperty('--a', X(P.loop.a)); l.style.setProperty('--w', X(P.loop.b - P.loop.a)); tip(v.clientX, v.clientY, `${k === 'a' ? 'Début' : 'Fin'} de boucle ${place(P.loop[k])}`); } }); }
  if ((b = q('.clip'))) {
    const tid = b.closest('.row').dataset.t, was = sel.c === b.dataset.c, h = q('.h'); if (e.pointerType === 'touch' && !was) return go({ tap: () => { sel = { t: tid, c: b.dataset.c }; if (tab === 'ed' || !mobile()) tab = clip().notes ? 'ed' : tab; render(); }, move() {}, free: true });
    if (!was) { sel = { t: tid, c: b.dataset.c }; if (clip().notes) tab = 'ed'; else if (tab === 'ed') tab = 'ed'; $$('.clip.sel,.row.sel').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); b.closest('.row').classList.add('sel'); renderPanel(); }
    let t = track(), c = clip(); const o = copy(c), B = beat(P), buf = E.bufs.get(c.audio), un = o.notes ? 1 / B : 1, s0 = clipStart(P, o), d0 = clipDur(P, o), side = h ? (h.classList.contains('l') ? 'l' : 'r') : null;
    return go({ move: v => {
      const dx = (v.clientX - e.clientX) / pps;
      if (!side) { c.start = Math.max(0, snapS(s0 + dx, v)) * un; const r = document.elementsFromPoint(v.clientX, v.clientY).find(x => x.classList?.contains('lane'))?.parentElement, nt = r && P.tracks.find(x => x.id === r.dataset.t); if (nt && nt !== t && nt.type === t.type) { t.clips = t.clips.filter(x => x !== c); nt.clips.push(c); t = nt; sel.t = nt.id; $('.lane', r).append(b); b.style.cssText += ';' + cv(nt.color); } }
      else if (side === 'r') { const n = snapS(s0 + d0 + dx, v) - s0; if (o.notes) c.len = Math.max(0.25, n * un); else c.dur = clamp(n, 0.05, buf.duration - o.off); }
      else { let s = snapS(s0 + dx, v); if (o.notes) { s = clamp(s * un, 0, o.start + o.len - 0.25); const sh = Math.round((s - o.start) * 4), L = o.bars * 16; c.start = o.start + sh / 4; c.len = o.len - sh / 4; c.notes = o.notes.map(n => ({ ...n, t: (((n.t - sh) % L) + L) % L })); } else { s = clamp(s, Math.max(0, o.start - o.off), o.start + o.dur - 0.05); c.start = s; c.off = o.off + s - o.start; c.dur = o.dur - (s - o.start); } }
      b.style.setProperty('--x', X(clipStart(P, c))); b.style.setProperty('--w', X(clipDur(P, c))); paintClip(b, a.scrollLeft, a.clientWidth); const S0 = clipStart(P, c), at = side === 'r' ? S0 + clipDur(P, c) : S0; tip(v.clientX, v.clientY, `${side === 'r' ? 'Fin' : 'Début'} ${place(at)}  (${fine(at)})`);
    } });
  }
  if ((b = q('.lane'))) { const tid = b.parentElement.dataset.t, r = b.getBoundingClientRect(), s = snapS((e.clientX - r.left) / pps, e), f = () => { sel = { t: tid, c: null }; seek(s); render(); }; return go({ tap: f, move() {}, free: true }); }
  if ((b = q('.cell'))) { const r = +b.parentElement.dataset.r, on = !b.classList.contains('on'), c = clip(), set = x => { if (x.classList.contains('on') === on || +x.parentElement.dataset.r !== r) return; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); const s = +x.dataset.s; if (on) c.notes.push({ p: r, t: s, l: 1 }); else c.notes = c.notes.filter(n => n.p !== r || n.t !== s); }; if (e.pointerType === 'touch') return go({ tap: () => { set(b); if (on && !E.playing) hit(r); }, move() {}, tapEdit: true }); set(b); if (on && !E.playing) hit(r); return go({ dirty: true, move: v => { const x = document.elementFromPoint(v.clientX, v.clientY)?.closest('.cell'); if (x) set(x); } }); }
  if ((b = q('.key'))) { const p = +b.dataset.key; keyDown(p); return go({ move() {}, free: true, end: () => keyUp(p) }); }
  if ((b = q('.note'))) { const c = clip(), n = c.notes[b.dataset.n], o = { ...n }, W = cw() * 0.9, edge = e.clientX > b.getBoundingClientRect().right - 8 && o.l * W > 12, max = c.bars * 16; return go({ tap: () => { c.notes.splice(c.notes.indexOf(n), 1); }, tapEdit: true, move: v => { const dx = Math.round((v.clientX - e.clientX) / W); if (edge) { n.l = clamp(o.l + dx, 1, max - n.t); lastLen = n.l; } else { n.t = clamp(o.t + dx, 0, max - n.l); const p = clamp(o.p - Math.round((v.clientY - e.clientY) / 18), 24, 96); if (p !== n.p) { n.p = p; hear(p); } } b.style.cssText = `--x:${n.t * W};--w:${n.l * W};--y:${(96 - n.p) * 18}`; } }); }
  if ((b = q('.notes'))) { const r = b.getBoundingClientRect(), W = cw() * 0.9, c = clip(), n = { p: 96 - Math.floor((e.clientY - r.top) / 18), t: Math.floor((e.clientX - r.left) / W), l: lastLen }; n.l = Math.min(n.l, c.bars * 16 - n.t); return go({ tapEdit: true, move() {}, tap: () => { const ps = triad ? triadAt(n.p) : [n.p]; for (const p of ps) { if (!c.notes.some(q => q.p === p && q.t === n.t)) c.notes.push({ ...n, p }); hear(p); } } }); }
});
let lastLen = 2, triad = false;
/** Accord de la gamme dont la note de base est la plus proche de celle cliquée. */
function triadAt(p) { const sc = SCALES[base(P.scale)]; let deg = 0, bd = 99; for (let d = 0; d < 7; d++) for (const o of [-12, 0, 12]) { const x = Math.abs(((p - P.key) % 12 + 12) % 12 - sc[d] + o); if (x < bd) { bd = x; deg = d; } } const c = chord(P.key, P.scale, deg, 62), pcs = c.map(v => v % 12), r = p + [0, -1, 1].find(k => pcs.includes(((p + k) % 12 + 12) % 12)) || p; return pcs.map(q => r + ((q - r) % 12 + 12) % 12); }
document.addEventListener('pointermove', e => { if (!drag) return; if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return; drag.moved = true; drag.move(e); });
const drop = e => {
  const d = drag; if (!d) return; drag = null; tip(); d.end?.(); if (e.type === 'pointercancel' && !d.moved) return; if (!d.moved && d.tap) d.tap(); if (d.free) return;
  if (JSON.stringify(P) !== d.before) { undo.push(d.before); redo = []; after(); } else renderTop();
};
document.addEventListener('pointerup', drop); document.addEventListener('pointercancel', drop);
document.addEventListener('wheel', e => { if (P && (e.ctrlKey || e.metaKey) && e.target.closest('#arr')) { e.preventDefault(); zoom(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX - $('#ruler').getBoundingClientRect().left); } }, { passive: false });
addEventListener('keydown', e => {
  if (!P || $('.ov') || e.target.matches('input:not([type=range]):not([type=checkbox]),select')) { if (e.key === 'Enter' && e.target.matches('.top input')) e.target.blur(); return; }
  const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(), kb = track()?.type === 'keys';
  if (c) { if (k === 'z') { e.preventDefault(); e.shiftKey ? travel(redo, undo) : travel(undo, redo); } else if (k === 'y') { e.preventDefault(); travel(redo, undo); } else if (recording) return; else if (k === 'd') { e.preventDefault(); clipAct.dup(); } else if (k === 'c' && clip()) clipboard = { type: track().type, c: copy(clip()) }; else if (k === 'v' && clipboard && track()?.type === clipboard.type) edit(() => { const n = { ...copy(clipboard.c), id: uid() }; n.start = n.notes ? Math.round(E.pos / beat(P) * 4) / 4 : E.pos; track().clips.push(n); sel.c = n.id; }); return; }
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) toggle(); return; } if ((k === 'delete' || k === 'backspace') && !recording) { e.preventDefault(); return clipAct.del(); } if (k === 'home') return top0(); if (e.target.closest?.('[data-split]') && (k === 'arrowup' || k === 'arrowdown')) { e.preventDefault(); panH = panClamp(($('.pbody')?.offsetHeight || 200) + (k === 'arrowup' ? 24 : -24)); localStorage.setItem('mt-panneau', panH); renderPanel(); paint(); return $('[data-split]').focus(); } if ((k === 'arrowleft' || k === 'arrowright') && clip() && !recording && !e.target.matches('input')) { e.preventDefault(); return nudge((k === 'arrowleft' ? -1 : 1) * (e.shiftKey || !GRIDS[grid] ? 0.01 : GRIDS[grid] * beat(P))); }
  if (kb && KEYMAP[e.code] !== undefined) { if (!e.repeat) keyDown(curOct + KEYMAP[e.code]); return; } if (kb && (e.code === 'KeyZ' || e.code === 'KeyX')) { curOct = clamp(curOct + (e.code === 'KeyX' ? 12 : -12), 24, 84); return toast('Octave ' + (curOct / 12 - 1)); }
  if (e.repeat) return; if (k === 'r') record(); else if (k === 's' && !recording) clipAct.cut(); else if (k === 'm') { E.metro = !E.metro; renderTop(); }
});
const top0 = () => { if (!recording) { seek(0); $('#arr').scrollLeft = 0; } };
addEventListener('keyup', e => { const n = KEYMAP[e.code]; if (n !== undefined) for (const p of [...down.keys()]) if ((p - n) % 12 === 0) keyUp(p); }); addEventListener('blur', () => [...down.keys()].forEach(p => keyUp(p)));
addEventListener('resize', () => { if (P) { renderPanel(); paint(); } });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installer = e; if ($('.home')) home(); }); addEventListener('appinstalled', () => { installer = null; if ($('.home')) home(); });
const files = e => e.dataTransfer?.types.includes('Files'), veil = on => { let v = $('#veil'); if (on && !v) { v = document.createElement('div'); v.id = 'veil'; v.innerHTML = `<div>${IC.drop}<b class="disp">Lâche ton fichier</b><span>${P ? 'Il arrive sur une nouvelle piste.' : 'Un projet se crée avec.'}</span></div>`; document.body.append(v); } else if (!on) v?.remove(); };
document.addEventListener('dragover', e => { if (files(e)) { e.preventDefault(); const r = e.target.closest?.('.drow'); $$('.drow.over').forEach(x => x !== r && x.classList.remove('over')); r?.classList.add('over'); if (!$('.ov')) veil(!r); } });
document.addEventListener('dragleave', e => { if (!e.relatedTarget) veil(false); });
document.addEventListener('drop', async e => {
  if (!files(e)) return; e.preventDefault(); veil(false); const dr = e.target.closest?.('.drow'); if (dr && !recording) { dr.classList.remove('over'); return ownSound(+dr.dataset.r, e.dataTransfer.files[0]); } if (recording || $('.ov')) return; const f = [...e.dataTransfer.files], proj = f.find(x => x.name.endsWith('.meetracks')), au = f.filter(x => x !== proj);
  if (proj) { if (P) return toast("Reviens à l'accueil pour ouvrir un projet."); return openFile(proj); } if (P) return importFiles(au); await startSafe('inst', au[0]); if (P && au.length > 1) importFiles(au.slice(1));
});

if (!window.AudioWorkletNode || !window.indexedDB) $('#app').innerHTML = '<div class="home"><div><h1 class="disp">Navigateur trop ancien</h1><p class="sub">Ouvre MeeTracks avec Chrome, Edge ou Safari à jour.</p></div></div>';
else { navigator.storage?.persist?.(); if ('serviceWorker' in navigator && location.protocol.startsWith('http') && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {}); document.fonts?.ready.then(() => P && paint()); home(); frame(); }
