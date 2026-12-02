// Sound. Effects are made on the fly with Web Audio (no files). Music comes from audio files the player picks
// for each situation, kept in this browser's IndexedDB: the game ships no songs, because One Piece's
// soundtrack is copyrighted and the site is public.

// Each situation holds several songs, played in turn. Suggestions are the series' songs that fit the mood.
export const MUSIC_SLOTS = [
  { id: "menu", label: "Title & menus", suggest: ["We Are!", "Believe", "Hikari e", "We Go!"] },
  { id: "explore", label: "Exploring & sailing", suggest: ["Binks' Sake", "Kokoro no Chizu", "Share the World", "Wake up!"] },
  { id: "battle", label: "Fights", suggest: ["The Very, Very, Very Strongest", "Fight Together", "Hope", "Jungle P"] },
  { id: "boss", label: "Boss & Emperor fights", suggest: ["Overtaken", "Drums of Liberation", "Over the Top", "Us!"] },
  { id: "event", label: "Wars & world events", suggest: ["Overtaken", "One Day", "Hard Knock Days"] },
  { id: "sad", label: "Someone is dying", suggest: ["Memories", "Binks' Sake (Brook's slow version)"] },
];

const KEY = "onepiece_sound";
export function soundSettings() {
  try { return { music: 0.5, sfx: 0.6, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return { music: 0.5, sfx: 0.6 }; }
}
export function saveSoundSettings(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: settings last this session */ }
  if (audio) { clearInterval(audio.fading); audio.volume = s.music; }
}

// ── Music files (IndexedDB: localStorage is too small for audio) ──
const open = () => new Promise((res, rej) => {
  const r = indexedDB.open("onepiece_music", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("tracks");
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
});
const run = async (mode, fn) => {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction("tracks", mode);
    const req = fn(t.objectStore("tracks"));
    t.oncomplete = () => res(req.result);
    t.onerror = () => rej(t.error);
  });
};
// A slot holds a list of files (older saves stored a single file).
const loadTracks = async (id) => [].concat((await run("readonly", (st) => st.get(id))) || []);
export const addTracks = async (id, files) => { const list = [...(await loadTracks(id)), ...files]; await run("readwrite", (st) => st.put(list, id)); };
export const removeTrack = async (id, i) => { const list = (await loadTracks(id)).filter((_, k) => k !== i); await run("readwrite", (st) => (list.length ? st.put(list, id) : st.delete(id))); };
// ── Music packs: every situation's songs in one file, to move them to another device or app.
// Layout: "OPMUSIC1", a 4-byte header length, a JSON header ({ slots: { id: [{ name, type, size }] } }),
// then each song's bytes in header order. Songs are copied as they are (no base64), so big packs stay fast.
const MAGIC = "OPMUSIC1";
export async function exportMusic() {
  const slots = {}, parts = [];
  for (const m of MUSIC_SLOTS) {
    const files = await loadTracks(m.id);
    if (!files.length) continue;
    slots[m.id] = files.map((f) => ({ name: f.name || "song", type: f.type, size: f.size }));
    parts.push(...files);
  }
  if (!parts.length) return null;
  const header = new TextEncoder().encode(JSON.stringify({ slots }));
  const len = new Uint8Array(4);
  new DataView(len.buffer).setUint32(0, header.length);
  return new Blob([MAGIC, len, header, ...parts], { type: "application/octet-stream" });
}
// Adds a pack's songs to each situation, skipping any song that's already there (same name and size).
// Returns how many songs were added. Throws if the file isn't a music pack.
export async function importMusic(file) {
  const notPack = new Error("That file isn't a music pack exported from this game.");
  if (await file.slice(0, 8).text() !== MAGIC) throw notPack;
  const len = new DataView(await file.slice(8, 12).arrayBuffer()).getUint32(0);
  let head;
  try { head = JSON.parse(await file.slice(12, 12 + len).text()); } catch { throw notPack; }
  let at = 12 + len, added = 0;
  for (const [id, songs] of Object.entries(head?.slots || {})) {
    if (!Array.isArray(songs)) throw notPack;
    const have = await loadTracks(id).catch(() => []);
    const fresh = [];
    for (const { name, type, size } of songs) {
      const bytes = file.slice(at, at + size, type);
      at += size;
      if (bytes.size !== size) throw notPack; // cut off
      if (MUSIC_SLOTS.some((m) => m.id === id) && !have.some((f) => f.name === name && f.size === size)) fresh.push(new File([bytes], name, { type }));
    }
    if (fresh.length) { await addTracks(id, fresh); added += fresh.length; }
  }
  return added;
}

export const trackNames = async () => Object.fromEntries(await Promise.all(MUSIC_SLOTS.map(async (m) => [m.id, (await loadTracks(m.id)).map((f) => f.name)])));

// ── Music player: the current situation's songs, one after another, starting at a random one.
// Every change crossfades: the old song fades out while the new one fades in. ──
const FADE_S = 1.5;
let audio = null, current = "", url = "", list = [], at = 0;
function fade(el, to, done) {
  const from = el.volume, t0 = performance.now();
  clearInterval(el.fading);
  el.fading = setInterval(() => { // an interval, not animation frames: it keeps going in a background tab
    const k = Math.min(1, (performance.now() - t0) / (FADE_S * 1000));
    el.volume = from + (to - from) * k;
    if (k >= 1) { clearInterval(el.fading); done?.(); }
  }, 50);
}
function startTrack() {
  const old = audio, oldUrl = url;
  if (old) fade(old, 0, () => { old.pause(); if (oldUrl) URL.revokeObjectURL(oldUrl); });
  audio = null;
  url = "";
  if (!list.length) return;
  url = URL.createObjectURL(list[at % list.length]);
  const el = new Audio(url);
  audio = el;
  el.loop = list.length === 1;
  el.volume = 0;
  // Start fading into the next song just before this one ends.
  el.ontimeupdate = () => { if (audio === el && !el.loop && el.duration - el.currentTime < FADE_S) { at += 1; startTrack(); } };
  const start = () => el.play().then(() => fade(el, soundSettings().music));
  // Browsers block sound until the player touches the page: start on the first tap.
  start().catch(() => window.addEventListener("pointerdown", () => { if (audio === el) start().catch(() => {}); }, { once: true }));
}
export async function playMusic(slot) {
  if (slot === current) return;
  current = slot;
  const files = await loadTracks(slot).catch(() => []);
  if (slot !== current) return; // the situation changed while loading
  list = files;
  at = Math.floor(Math.random() * Math.max(1, files.length));
  startTrack();
}
export const refreshMusic = () => { const s = current; current = ""; return playMusic(s); };
// Skip to the next song for this situation. Returns its name, or "" when there's nothing to play.
export function nextSong() {
  if (!list.length) return "";
  at += 1;
  startTrack();
  return list[at % list.length].name;
}

// ── Effects ──
let ctx = null;
function tone(freq, dur, { type = "square", vol = 0.2, to = 0, at = 0 } = {}) {
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol * soundSettings().sfx, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur);
}
function noise(dur, vol = 0.3, at = 0) {
  const t = ctx.currentTime + at;
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = buf;
  g.gain.value = vol * soundSettings().sfx;
  src.connect(g).connect(ctx.destination);
  src.start(t);
}
const SFX = {
  hit: () => { noise(0.12, 0.4); tone(160, 0.12, { to: 60, vol: 0.3 }); },
  crit: () => { noise(0.25, 0.5); tone(220, 0.3, { type: "sawtooth", to: 50, vol: 0.3 }); tone(880, 0.15, { at: 0.02, vol: 0.12 }); },
  hurt: () => { noise(0.15, 0.35); tone(120, 0.2, { type: "sawtooth", to: 45, vol: 0.25 }); },
  miss: () => tone(700, 0.18, { type: "sine", to: 250, vol: 0.15 }),
  heal: () => [523, 659, 784].forEach((f, i) => tone(f, 0.2, { type: "sine", vol: 0.15, at: i * 0.07 })),
  coin: () => { tone(988, 0.08, { vol: 0.12 }); tone(1319, 0.25, { vol: 0.12, at: 0.07 }); },
  level: () => [392, 523, 659, 784].forEach((f, i) => tone(f, 0.25, { vol: 0.13, at: i * 0.09 })),
  poster: () => { noise(0.08, 0.2); [262, 330, 392, 523].forEach((f, i) => tone(f, 0.35, { type: "triangle", vol: 0.2, at: 0.05 + i * 0.12 })); },
  act: () => tone(440, 0.06, { type: "triangle", vol: 0.1 }),
  block: () => { tone(1200, 0.08, { type: "square", vol: 0.12 }); tone(600, 0.2, { type: "triangle", vol: 0.15, at: 0.03 }); },
  break: () => { noise(0.3, 0.5); tone(300, 0.25, { type: "sawtooth", to: 80, vol: 0.25 }); },
};
export function sfx(name) {
  if (!SFX[name] || !soundSettings().sfx) return;
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    SFX[name]();
  } catch { /* no audio on this device */ }
}
