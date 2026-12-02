// Sound. Effects are made on the fly with Web Audio (no files). Music comes from audio files the player picks
// for each situation, kept in this browser's IndexedDB: the game ships no songs, because One Piece's
// soundtrack is copyrighted and the site is public.

export const MUSIC_SLOTS = [
  { id: "menu", label: "Title & menus", suggest: "We Are! (instrumental)" },
  { id: "explore", label: "Exploring & sailing", suggest: "Binks' Sake" },
  { id: "battle", label: "Fights", suggest: "The Very, Very, Very Strongest" },
  { id: "boss", label: "Boss & Emperor fights", suggest: "Overtaken (or Drums of Liberation for an Emperor)" },
];

const KEY = "onepiece_sound";
export function soundSettings() {
  try { return { music: 0.5, sfx: 0.6, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return { music: 0.5, sfx: 0.6 }; }
}
export function saveSoundSettings(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: settings last this session */ }
  if (audio) audio.volume = s.music;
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
export const saveTrack = (id, file) => run("readwrite", (st) => st.put(file, id));
export const clearTrack = (id) => run("readwrite", (st) => st.delete(id));
const loadTrack = (id) => run("readonly", (st) => st.get(id));
export const trackNames = async () => Object.fromEntries(await Promise.all(MUSIC_SLOTS.map(async (m) => [m.id, (await loadTrack(m.id))?.name || ""])));

// ── Music player: one looping track for the current situation ──
let audio = null, current = "", url = "";
export async function playMusic(slot) {
  if (slot === current) return;
  current = slot;
  const file = await loadTrack(slot).catch(() => null);
  if (slot !== current) return; // the situation changed while loading
  if (!audio) { audio = new Audio(); audio.loop = true; }
  audio.pause();
  if (url) URL.revokeObjectURL(url);
  url = "";
  if (!file) return;
  url = URL.createObjectURL(file);
  audio.src = url;
  audio.volume = soundSettings().music;
  const mine = url;
  // Browsers block sound until the player touches the page: start on the first tap.
  audio.play().catch(() => window.addEventListener("pointerdown", () => { if (url === mine) audio.play().catch(() => {}); }, { once: true }));
}
export const refreshMusic = () => { const s = current; current = ""; return playMusic(s); };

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
};
export function sfx(name) {
  if (!SFX[name] || !soundSettings().sfx) return;
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    SFX[name]();
  } catch { /* no audio on this device */ }
}
