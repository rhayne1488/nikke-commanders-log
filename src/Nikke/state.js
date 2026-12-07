// NIKKE RPG state: new game, saves, applying the Game Master's reply, squad, bonds, Corruption, travel.
import {
  ALL_PEOPLE, BACKGROUNDS, BONDS, DEED_KINDS, DIFFICULTIES, FACTIONS, FORM_STEP, LOCATIONS, NAMED_RAPTURES, NIKKES, RANKS, RANK_MERIT, SHOP, STAT_KEYS, YOUTHFUL,
} from "./data/world.js";
import { DUTIES } from "./data/duties.js";
import { NTR_STAGES, RIVALS } from "./data/rivals.js";
import { REPUTE, reputeOf } from "./data/reputation.js";
import { SKINS } from "./data/skins.js";

export const SAVE_VERSION = 1;
const INDEX_KEY = "nikke_slots_v1";
const ACTIVE_KEY = "nikke_active_slot";
const slotKey = (id) => `nikke_save_${id}`;
const MAX = { log: 200, journal: 80, deeds: 150, news: 40, quests: 30 };
export const MAX_SQUAD = 5; // Nikkes deployed in a fight, as in the game's battles

export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
export const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const str = (v, max = 400) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const list = (v) => (Array.isArray(v) ? v : []);
const roll = (rng, n) => 1 + Math.floor(rng() * n);

const PEOPLE = new Map([...ALL_PEOPLE, ...NAMED_RAPTURES].map((p) => [p.name.toLowerCase(), p]));
export const findPerson = (name) => PEOPLE.get(String(name || "").trim().toLowerCase()) || null;
export const canonName = (name) => findPerson(name)?.name || str(name, 60);
export const isYouthful = (name) => YOUTHFUL.has(canonName(name));
PEOPLE.set("siren", findPerson("Little Mermaid")); // the wiki renamed her; old saves say Siren

// A squad Nikke's current form: every FORM_STEP power over her base unlocks her next one
// (Rapi -> Rapi: Red Hood), with that form's class, weapon, Burst and element.
export function formOf(m) {
  const p = findPerson(m.name);
  if (!p) return null;
  const i = Math.min(p.forms?.length || 0, Math.floor((m.power - p.power) / FORM_STEP));
  if (!(i > 0)) return { ...p, display: p.name, page: p.page || p.name, formIndex: 0 };
  const [form, cls, weapon, burst, element] = p.forms[i - 1];
  return { ...p, cls, weapon, burst, element, display: `${p.name}: ${form}`, page: `${p.name}: ${form}`, formIndex: i };
}
// The power a Nikke needs for her next form, or null if she has none left.
export function nextFormAt(m) {
  const f = formOf(m);
  return f && f.formIndex < (f.forms?.length || 0) ? f.power + FORM_STEP * (f.formIndex + 1) : null;
}
// ── Costumes: a squad Nikke close enough to the Commander (bond SKIN_BOND+) changes outfits when asked.
// Costumes belong to her base self, so a Nikke in a later form (Rapi: Red Hood) wears that form's look. ──
export const SKIN_BOND = 40;
export const skinsOf = (name) => SKINS[canonName(name)] || [];
export const skinOf = (m) => (m?.skin && !formOf(m)?.formIndex ? m.skin : "");
export function setSkin(state, name, skin) {
  const m = state.squad.find((x) => x.name === name);
  if (!m || (skin && (!skinsOf(name).includes(skin) || m.bond < SKIN_BOND))) return state;
  const s = structuredClone(state);
  s.squad.find((x) => x.name === name).skin = skin || "";
  return s;
}

// Corruption sets in: remember the day and how close she was, so an early memory wipe can take her back
// to then. Mutates m.
export function corrupt(m, add, day) {
  if (m.name === "Rapunzel" || m.immune || add <= 0) return;
  if (!m.corruption) { m.infectedDay = day; m.bondBefore = m.bond; }
  m.corruption = clamp(m.corruption + add, 0, 100);
}

// Raise a squad Nikke's power up to her limit; announces a new form. Mutates s.
export function growPower(s, m, by) {
  const before = formOf(m)?.formIndex;
  m.power = Math.min(m.power + by, (findPerson(m.name)?.power ?? 40) + FORM_STEP * 2 + 1);
  const f = formOf(m);
  if (f && f.formIndex !== before) {
    s.news.push({ day: s.day, text: `${m.name} has awakened a new form: ${f.display}!` });
    s.evolved = { name: m.name, display: f.display, day: s.day };
  }
}

export const statMod = (score) => Math.floor((num(score) - 10) / 2);
export const xpToNext = (level) => 100 * level;
export const MAX_LEVEL = 20;
export const difficultyOf = (s) => DIFFICULTIES.find((d) => d.id === s?.difficulty) || DIFFICULTIES[1];
export const rankOf = (s) => RANKS[s.player.rank] || RANKS[0];

// 4d6 drop the lowest, per stat.
export function rollStats(rng = Math.random) {
  return Object.fromEntries(STAT_KEYS.map((k) => {
    const d = [0, 0, 0, 0].map(() => roll(rng, 6)).sort((a, b) => a - b);
    return [k, d[1] + d[2] + d[3]];
  }));
}

const member = (name, day = 1, extra = {}) => {
  const p = findPerson(name);
  return { name: p?.name || name, power: p?.power ?? 40, hp: 100, bond: 10, morale: 70, corruption: 0, deployed: true, joined: day, sceneAt: 0, ...extra };
};

// What each background changes at the start (its flavor text is in data/world.js).
export const BG_PERKS = {
  "Academy Graduate": { stats: { tactics: 1 }, text: "+1 Tactics" },
  "Outer Rim Kid": { stats: { grit: 2 }, credits: -1500, factions: { outerrim: 20, central: -10 }, text: "+2 Grit, -1,500 credits, Outer Rim likes you, Central less" },
  "Big Three Heir": { stats: { charm: 2 }, credits: 4000, text: "+2 Charm, +4,000 credits" },
  "Disgraced Veteran": { stats: { tactics: 1, grit: 1 }, fame: 10, text: "+1 Tactics, +1 Grit, already talked about (+10 reputation)" },
};
// Squads you can start with: Ark squads of three or more adults, no stronger than 50 on average.
const FAR = ["ruins", "eden", "crystal", "outerrim", "rehab", "north"];
export const STARTER_SQUADS = Object.entries(NIKKES.reduce((a, p) => {
  if (p.squad && !p.past && !YOUTHFUL.has(p.name) && !FAR.includes(p.home)) (a[p.squad] ||= []).push(p);
  return a;
}, {})).filter(([, ms]) => ms.length >= 3 && ms.slice(0, 3).reduce((t, m) => t + m.power, 0) / 3 <= 50)
  .map(([squad, ms]) => [squad, ms.slice(0, 3).map((m) => m.name)])
  .sort(([a], [b]) => (a === "Counters" ? -1 : b === "Counters" ? 1 : a.localeCompare(b)));
// A seeded rng (mulberry32 over a string hash), so the same seed deals the same mission boards.
export function seeded(text) {
  let h = 1779033703;
  for (const ch of String(text)) h = Math.imul(h ^ ch.charCodeAt(0), 3432918353);
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const boardRng = (s, rng) => (s.seed ? seeded(`${s.seed}:${s.day}`) : rng);

export function newGame(form) {
  const bg = BACKGROUNDS[form.background] ? form.background : "Academy Graduate";
  const perk = BG_PERKS[bg] || {};
  const stats = { ...Object.fromEntries(STAT_KEYS.map((k) => [k, 10])), ...form.stats };
  for (const [k, v] of Object.entries(perk.stats || {})) stats[k] = (stats[k] ?? 10) + v;
  const [startSquad, members] = STARTER_SQUADS.find(([n]) => n === form.squad) || ["Counters", ["Rapi", "Anis", "Neon"]];
  const s = {
    version: SAVE_VERSION, slotId: "", day: 1, location: "outpost", turns: 0,
    difficulty: DIFFICULTIES.some((d) => d.id === form.difficulty) ? form.difficulty : "normal",
    mature: !!form.mature,
    player: {
      name: str(form.name, 40) || "Commander", gender: str(form.gender, 20) || "male", age: clamp(Math.round(num(form.age) || 24), 18, 80),
      background: bg, look: str(form.look, 200), fame: perk.fame || 0,
      stats, level: 1, xp: 0, points: 0, hp: 20 + statMod(stats.grit) * 3, maxHp: 20 + statMod(stats.grit) * 3,
      credits: 3000 + (perk.credits || 0), items: ["Repair Kit", "Repair Kit"], rank: 0, merit: 0,
    },
    allegiance: "central",
    squad: members.map((n) => member(n)), startSquad, ironman: !!form.ironman, seed: str(form.seed, 40), formation: "balanced",
    relations: {}, factions: Object.fromEntries(Object.keys(FACTIONS).map((k) => [k, 0])),
    control: {}, threat: {}, whereabouts: {}, fates: {},
    quests: [], deeds: [], news: [], journal: [], log: [], options: [], missions: [], worldLog: [], waypoints: [], present: [...members, "Shifty"],
    op: null, ops: [], combat: null, recruitTries: {}, gameOver: false,
  };
  s.factions.rapture = -100;
  s.factions.heretic = -60;
  for (const [k, v] of Object.entries(perk.factions || {})) s.factions[k] += v;
  for (const m of s.squad) s.relations[m.name] = { attitude: 20, bond: "", note: `assigned to your squad, ${startSquad}` };
  s.board = makeBoard(s, boardRng(s, Math.random));
  return s;
}

export const STORY_QUESTS = 3;
// The story may move the Commander only as far as the days it says pass: the map's travel does the rest.
// Without this, a reply that names the Outpost or the nearest landmark yanked the Commander off the marker.
export function storyMove(s, id, days) {
  if (!LOCATIONS[id] || id === s.location) return false;
  const a = placeOf(s), b = LOCATIONS[id];
  const need = tripDays(s, id, "vehicle");
  const near = a.region !== "surface" && b.region !== "surface" ? true : Math.hypot(a.x - b.x, a.y - b.y) * KM <= 10;
  return days >= need && (need > 0 || near);
}
const sameTitle = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();

// Old or hand-edited saves: fill anything missing so the game never crashes on load.
export function migrate(raw) {
  if (!raw || typeof raw !== "object" || !raw.player) throw new Error("That isn't a NIKKE save.");
  const base = newGame({ name: raw.player.name });
  const s = { ...base, ...raw, player: { ...base.player, ...raw.player } };
  for (const k of ["squad", "quests", "deeds", "news", "journal", "log", "options", "present", "ops", "missions", "worldLog", "waypoints"]) s[k] = list(s[k]);
  for (const k of ["relations", "factions", "control", "threat", "whereabouts", "fates", "recruitTries"]) s[k] = s[k] && typeof s[k] === "object" ? s[k] : {};
  s.squad = s.squad.filter((m) => m?.name).map((m) => ({ ...member(m.name), ...m, sceneAt: m.sceneAt ?? passed(m.bond ?? 10) })); // old saves: no scenes for milestones already behind them
  if (!placeOf(s)) s.location = "outpost";
  if (!s.board?.missions || s.board.missions.some((m) => !m.zone)) s.board = makeBoard(s); // boards from before danger zones
  // Story copies of an active board mission (the narrator used to re-issue them): keep the board one.
  s.quests = s.quests.filter((q) => q.mission || q.status !== "active" || !s.quests.some((x) => x.mission && x.status === "active" && sameTitle(x.title, q.title)));
  for (const q of s.quests) { // board missions accepted before steps: rebuild them from their marker
    const w = s.waypoints.find((x) => x.name === q.title);
    if (q.status !== "active" || !q.mission || q.steps || !w) continue;
    Object.assign(q.mission, { x: w.x, y: w.y, zone: w.zone || 6 });
    Object.assign(q, { steps: missionSteps({ ...q.mission }), step: 0 });
    Object.assign(w, { quest: q.title, step: 0, until: 2 });
    advanceMissions(s);
  }
  s.version = SAVE_VERSION;
  return s;
}

// ── Save slots (localStorage) ──
const ls = () => globalThis.localStorage;
const readJSON = (store, key, fallback) => { try { const r = store.getItem(key); return r ? JSON.parse(r) : fallback; } catch { return fallback; } };
export const listSlots = (store = ls()) => list(readJSON(store, INDEX_KEY, [])).sort((a, b) => b.savedAt - a.savedAt);
export function loadSlot(id, store = ls()) {
  const raw = readJSON(store, slotKey(id), null);
  return raw ? { ...migrate(raw), slotId: id } : null;
}
// Throws on storage failure (quota) so the UI can tell the player to export.
export function writeSlot(state, store = ls()) {
  const id = state.slotId || `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const s = { ...state, slotId: id };
  store.setItem(slotKey(id), JSON.stringify(s));
  const index = list(readJSON(store, INDEX_KEY, [])).filter((e) => e.id !== id);
  index.push({ id, name: s.player.name, rank: rankOf(s), day: s.day, location: s.location, savedAt: Date.now() });
  store.setItem(INDEX_KEY, JSON.stringify(index));
  store.setItem(ACTIVE_KEY, id);
  return s;
}
export function deleteSlot(id, store = ls()) {
  store.removeItem(slotKey(id));
  store.setItem(INDEX_KEY, JSON.stringify(list(readJSON(store, INDEX_KEY, [])).filter((e) => e.id !== id)));
  if (store.getItem(ACTIVE_KEY) === id) store.removeItem(ACTIVE_KEY);
}
export const activeSlotId = (store = ls()) => store.getItem(ACTIVE_KEY) || "";
export function importSave(text, store = ls()) {
  let raw;
  try { raw = JSON.parse(text); } catch { throw new Error("That file isn't valid JSON."); }
  return writeSlot({ ...migrate(raw), slotId: "" }, store);
}

// ── The world map ──
// Besides the named places, the player can stand anywhere on the surface: location "field", at s.field.
export function placeOf(s, id = s.location) {
  if (id !== "field") return LOCATIONS[id];
  const f = s.field || {};
  return { name: f.name || "The wasteland", region: "surface", x: f.x ?? 300, y: f.y ?? 100, control: "rapture", threat: f.threat ?? 40, desc: "Open surface wasteland: ruined roads, craters and Rapture patrols." };
}
export const controlOf = (s, loc) => s.control[loc] ?? placeOf(s, loc)?.control ?? null;
export const threatOf = (s, loc) => s.threat[loc] ?? placeOf(s, loc)?.threat ?? 0;
export const whereOf = (s, p) => s.whereabouts[p.name] ?? p.home;
export const inSquad = (s, name) => s.squad.some((m) => m.name === name);
export const isGone = (s, name) => ["dead", "corrupted", "wiped-away"].includes(s.fates[name]?.status);
// Canon people at a place now (not in your squad, not dead).
export const localsAt = (s, loc) => ALL_PEOPLE.filter((p) => !p.past && whereOf(s, p) === loc && !inSquad(s, p.name) && !isGone(s, p.name));
export const isSurface = (loc) => loc === "field" || LOCATIONS[loc]?.region === "surface";

// How to get around the surface: [label, km per day]. One map unit is about KM km, so the surface is
// ~2,400 km across. The Elevator between the Ark and the Outpost always takes a day; inside the Ark is the same day.
export const KM = 4;
export const MODES = { foot: ["On foot", 30], vehicle: ["Vehicle", 250], air: ["Aircraft", 1500], ship: ["Ship", 400] };
export const SEA = { x: 500, y: 215, rx: 110, ry: 45 }; // the open water around Blue Water Island
const coastal = (p) => ((p.x - SEA.x) / (SEA.rx + 30)) ** 2 + ((p.y - SEA.y) / (SEA.ry + 30)) ** 2 <= 1;
const asPlace = (s, to) => (typeof to === "string" ? placeOf(s, to) : { ...to, region: "surface" });
// Days from where the player is to `to` (a place id, or a {x, y} point on the surface) by `mode`.
export function tripDays(s, to, mode = "vehicle") {
  const a = placeOf(s), b = asPlace(s, to);
  if (!a || !b || (a.x === b.x && a.y === b.y)) return 0;
  if (a.region === "ark" && b.region === "ark") return 0;
  const leg = (p, q) => Math.max(mode === "air" ? 0 : 1, Math.round((Math.hypot(p.x - q.x, p.y - q.y) * KM) / MODES[mode][1]));
  const op = LOCATIONS.outpost;
  if (a.region === "ark") return 1 + (b.region === "outpost" ? 0 : leg(op, b));
  if (b.region === "ark") return 1 + (a.region === "outpost" ? 0 : leg(a, op));
  return leg(a, b);
}
export const travelDays = (from, to) => tripDays({ location: from }, to);
// Mission danger zones (a marker's `zone` radius, in map units): nothing but boots gets inside one.
export const zoneAround = (s, p) => (p ? list(s.waypoints).find((w) => w.zone && Math.hypot(w.x - p.x, w.y - p.y) < w.zone) || null : null);
// Where a trip by `mode` really ends: the destination, or, riding into a danger zone, its near edge.
function endOf(s, to, mode) {
  const b = asPlace(s, to);
  const z = mode !== "foot" && b?.region === "surface" ? zoneAround(s, b) : null;
  if (!z) return { to, zone: null };
  const a = placeOf(s);
  const from = a.region === "surface" ? a : LOCATIONS.outpost; // from the Ark, the drive starts at the Outpost
  const d = Math.hypot(from.x - z.x, from.y - z.y) || 1;
  const r = z.zone + 1, k = r / d;
  let x = z.x + (from.x - z.x) * k, y = z.y + (from.y - z.y) * k;
  if (y > 185) { // the edge facing the Outpost is off the land: stop where the zone's edge meets the land's southern rim
    y = 185;
    x = z.x + Math.sign(from.x - z.x || 1) * Math.sqrt(Math.max(0, r * r - (y - z.y) ** 2));
  }
  return { to: { x: Math.round(x), y: Math.round(y), name: `Edge of the danger zone: ${z.name}` }, zone: z };
}
// The ways to make this trip: [mode, label, days]. Ships only between places on the coast; inside a
// danger zone you can only walk.
export function modesFor(s, to) {
  const a = placeOf(s), b = asPlace(s, to);
  if (!a || !b || (a.region !== "surface" && b.region !== "surface")) return [["vehicle", "Travel", tripDays(s, to)]];
  const modes = zoneAround(s, a) ? ["foot"] : Object.keys(MODES).filter((m) => m !== "ship" || (coastal(a) && coastal(b)));
  return modes.map((m) => [m, endOf(s, to, m)])
    .filter(([, e]) => !e.zone || Math.hypot(a.x - e.zone.x, a.y - e.zone.y) > e.zone.zone + 2) // already at the edge: only boots go further
    .map(([m, e]) => [m, e.zone ? `${MODES[m][0]} to the zone's edge` : MODES[m][0], tripDays(s, e.to, m)]);
}
// How dangerous an open spot is: the wasteland's base danger, more near Rapture strongholds and inside danger zones.
export function fieldThreat(s, p) {
  const near = Object.keys(LOCATIONS).filter(isSurface).map((id) => threatOf(s, id) * (1 - Math.hypot(LOCATIONS[id].x - p.x, LOCATIONS[id].y - p.y) / 150));
  return clamp(Math.round(Math.max(35, zoneAround(s, p)?.danger ?? 0, ...near)), 0, 100);
}
const nearestPlace = (p) => Object.values(LOCATIONS).filter((l) => l.region === "surface").sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];

// Move there now: a place id, or a {x, y, name?} point on the surface. Vehicles are the default; riding
// into a danger zone stops at its edge. Surface trips can be ambushed on the way (the longer and the more
// dangerous, the likelier; Raptures rule the sky). Returns the new state and a line for the Game Master.
export function travel(state, to, mode = "vehicle", rng = Math.random) {
  const opts = modesFor(state, to);
  if (!opts.some(([m]) => m === mode)) mode = opts[0][0];
  const { to: dest, zone } = endOf(state, to, mode);
  const days = tripDays(state, dest, mode);
  const s = structuredClone(state);
  const start = placeOf(s);
  const from = start.name;
  const wasSurface = isSurface(s.location);
  if (typeof dest === "string") s.location = dest;
  else {
    const p = { x: clamp(Math.round(num(dest.x)), 5, 595), y: clamp(Math.round(num(dest.y)), 5, 185) };
    s.field = { ...p, name: str(dest.name, 80) || `Wasteland near ${nearestPlace(p).name}`, threat: fieldThreat(s, p) };
    s.location = "field";
    delete s.threat.field; delete s.control.field;
  }
  passDays(s, days, rng);
  const t = threatOf(s, s.location);
  const odds = { foot: 1, vehicle: 0.7, air: 1.5, ship: 0.4 }[mode];
  const risk = (wasSurface || isSurface(s.location)) && !s.ntr?.on ? Math.min(0.85, (t / 200) * Math.sqrt(Math.max(1, days)) * odds) : 0;
  const how = { foot: "on foot", vehicle: "by vehicle", air: "by aircraft", ship: "by ship" }[mode];
  const when = days ? ` (${days} day${days > 1 ? "s" : ""})` : "";
  const edge = zone ? ` We can't ${mode === "air" ? "fly" : mode === "ship" ? "sail" : "drive"} into the danger zone around ${zone.name}, so we're dropped at its edge, about ${Math.round(zone.zone * KM)} km out; the rest is on foot.` : "";
  const ambush = rng() < risk ? " [EVENT: Raptures ambush us on the way. Use combat_start.]" : "";
  // Story markers that aren't part of a quest are done once the Commander gets there.
  if (s.location === "field") s.waypoints = list(s.waypoints).filter((w) => w.quest || !at(s, w.x, w.y, 1.5));
  const notes = advanceMissions(s);
  const end = placeOf(s);
  // For the travel panel: what we used, how long, from where to where. Shown until the story answers.
  s.trip = { from, to: end.name, mode: wasSurface || isSurface(s.location) ? mode : "transit", days, edge: !!zone, km: wasSurface || isSurface(s.location) ? Math.round(Math.hypot(end.x - start.x, end.y - start.y) * KM) : 0, turn: s.turns, day: s.day };
  return { state: s, text: `We travel ${wasSurface || isSurface(s.location) ? `${how} ` : ""}from ${from} to ${placeOf(s).name}${when}.${edge}${ambush}${notes.length ? ` ${notes.join(" ")}` : ""}` };
}

// Time passing: Corruption creeps in untreated Nikkes; at 100 they turn Irregular and leave.
export function passDays(s, days, rng = Math.random) {
  for (let i = 0; i < days; i++) {
    s.day += 1;
    worldTick(s, rng);
    ntrTick(s, rng);
    for (const m of [...s.squad]) {
      if (m.corruption > 0 && m.name !== "Rapunzel" && !m.immune) m.corruption = clamp(m.corruption + 4, 0, 100);
      if (m.corruption >= 100) {
        s.squad = s.squad.filter((x) => x !== m);
        s.fates[m.name] = { status: "corrupted", day: s.day };
        s.whereabouts[m.name] = "crystal";
        s.news.push({ day: s.day, text: `${m.name} has been lost to Corruption and fled to the surface as an Irregular.` });
      }
    }
  }
}

// ── The world without you: every squad keeps its duty post and sets out on missions (data/duties.js). ──
const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];
// Where off-duty squad Nikkes spend their days (the Ark, but not its prison).
export const ARK_SPOTS = Object.keys(LOCATIONS).filter((id) => LOCATIONS[id].region === "ark" && id !== "rehab");
// Where a squad Nikke is: with the Commander when deployed, else wherever her day off took her.
export const squadSpot = (s, m) => (m.deployed ? s.location : s.whereabouts[m.name] || "central");
// The mission a character is on right now, if any.
export const missionOf = (s, name) => s.missions.find((x) => x.members.includes(name)) || null;
function worldNote(s, text, secret, rng, quiet) {
  push(s.worldLog, { day: s.day, text, secret: !!secret }, 30);
  if (quiet) return; // routine work (concerts, audits) stays off the news feed
  if (!secret) push(s.news, { day: s.day, text }, MAX.news);
  else if (rng() < 0.25) push(s.news, { day: s.day, text: `Rumor: ${text}` }, MAX.news); // confidential work leaks now and then
}
function endMission(s, ms, rng) {
  const d = DUTIES[ms.squad] || {};
  const alive = ms.members.filter((n) => !isGone(s, n) && !inSquad(s, n));
  for (const n of alive) delete s.whereabouts[n];
  if (!alive.length) return;
  const who = d.solo ? alive[0] : ms.squad;
  const power = alive.reduce((a, n) => a + (findPerson(n)?.power ?? 40), 0) / alive.length;
  const threat = threatOf(s, ms.location);
  const hostile = ms.squad === "Heretic";
  const won = rng() < clamp(0.55 + (power - threat) / 100, 0.15, 0.95);
  if (isSurface(ms.location)) {
    s.threat[ms.location] = clamp(threat + (won === hostile ? 4 : -2 - Math.floor(rng() * 5)), 0, 100);
  }
  const place = LOCATIONS[ms.location].name;
  worldNote(s, `Mission ${won ? "done" : "failed"}: ${who}, ${ms.text} (${place}).`, ms.secret, rng, !ms.risk);
  if (!won && (d.risk ?? 0) >= 3 && rng() < 0.03) { // only the most dangerous work costs a life, and rarely
    const lost = pick(alive, rng);
    const corrupted = isSurface(ms.location) && rng() < 0.5;
    s.fates[lost] = { status: corrupted ? "corrupted" : "dead", day: s.day };
    if (corrupted) s.whereabouts[lost] = "crystal";
    push(s.news, { day: s.day, text: ms.secret ? `${lost} of ${ms.squad} has gone missing.` : `${lost} of ${ms.squad} was ${corrupted ? "lost to Corruption" : "killed"} on a mission at ${place}.` }, MAX.news);
  }
}
// One day of the world: finish due missions, post everyone on duty, start new missions. Mutates s.
export function worldTick(s, rng = Math.random) {
  s.missions = list(s.missions);
  s.worldLog = list(s.worldLog);
  for (const ms of s.missions.filter((x) => x.end <= s.day)) endMission(s, ms, rng);
  s.missions = s.missions.filter((x) => x.end > s.day);
  if (!s.board || s.day - s.board.day >= 3) s.board = makeBoard(s, boardRng(s, rng));
  for (const q of s.quests.filter((x) => x.status === "active" && x.mission?.due < s.day)) { // ran out of time
    finishQuest(s, q, "failed");
    push(s.worldLog, { day: s.day, text: `The Commander missed the deadline on "${q.title}"; Shifty marks it failed.` }, 30);
  } // fresh missions every few days
  // Squad Nikkes on standby don't follow the Commander: off duty, each spends the day somewhere in the Ark.
  for (const m of s.squad) if (!m.deployed) s.whereabouts[m.name] = pick(ARK_SPOTS, rng);
  const away = new Set(s.missions.flatMap((x) => x.members));
  for (const [squad, d] of Object.entries(DUTIES)) {
    // On duty = at one of the squad's posts; anyone the story sent elsewhere stays where the story put her.
    const free = NIKKES.filter((n) => n.squad === squad && !inSquad(s, n.name) && !isGone(s, n.name) && !away.has(n.name)
      && !s.present.includes(n.name) && (!s.whereabouts[n.name] || d.stay.includes(s.whereabouts[n.name])));
    if (!free.length) continue;
    for (const n of free) if (d.stay.length > 1) s.whereabouts[n.name] = pick(d.stay, rng);
    for (const group of d.solo ? free.map((n) => [n]) : [free]) {
      if (!d.go.length || rng() >= d.rate) continue;
      const [text, places] = pick(d.go, rng);
      const location = pick(places, rng);
      const members = group.map((n) => n.name);
      for (const n of members) s.whereabouts[n] = location;
      s.missions.push({ squad, members, text, location, start: s.day, end: s.day + d.days[0] + Math.floor(rng() * (d.days[1] - d.days[0] + 1)), secret: !!d.secret, risk: d.risk ?? 0 });
    }
  }
}

// ── Mission board: random surface missions, sized to the Commander and the deployed squad. ──
const OBJECTIVES = [
  ["Rescue a stranded squad", "Find the survivors of a squad cut off by Raptures and bring them home."],
  ["Recover a black box", "A transport went down here; retrieve its flight recorder before the Raptures strip the wreck."],
  ["Destroy a Rapture nest", "Raptures are massing here. Wipe out the nest and its guards."],
  ["Hunt a rogue Rapture", "A Rapture has been ambushing patrols on this route. Hunt it down."],
  ["Escort a supply convoy", "Get a supply convoy safely through Rapture ground to its stop here."],
  ["Scout Rapture movements", "Get eyes on Rapture movements here and report back."],
  ["Salvage pre-war tech", "An old research site holds pre-war tech the Ark wants. Get in, get it, get out."],
  ["Clear a supply route", "Clear Raptures off a road the Outpost needs open."],
  ["Find a missing Nikke", "A Nikke stopped answering her radio near here. Find out what happened to her."],
];
// [grade, enemy power vs your strength, danger zone radius in map units (x KM km)]
const GRADES = [["Easy", 0.75, 5], ["Fair", 0.9, 8], ["Hard", 1.05, 12], ["Deadly", 1.2, 18]];
const enemyAt = (p) => (p >= 80 ? "a Tyrant-class Rapture" : p >= 60 ? "a Lord-class Rapture and its escort" : p >= 40 ? "a Master-class Rapture with Servants" : "a pack of Servant-class Raptures");
// How strong the Commander's side is: the deployed squad's average power, plus the Commander's level and rank.
export function commandStrength(s) {
  const team = s.squad.filter((m) => m.deployed);
  return Math.round((team.length ? team.reduce((a, m) => a + m.power, 0) / team.length : 20) + s.player.level + s.player.rank * 3);
}
// Four missions, one of each grade, each a random objective at a random spot on the surface.
export function makeBoard(s, rng = Math.random) {
  const strength = commandStrength(s);
  const places = Object.values(LOCATIONS).filter((l) => l.region === "surface");
  const used = new Set(list(s.quests).map((q) => q.title.toLowerCase()));
  return { day: s.day, missions: GRADES.map(([grade, f, zone], i) => {
    let what, goal, l;
    for (let tries = 0; tries < 20; tries++) { // a mission you've already had (or one just dealt) isn't dealt again
      [what, goal] = pick(OBJECTIVES, rng);
      l = pick(places, rng);
      if (!used.has(`${what} near ${l.name}`.toLowerCase())) break;
    }
    used.add(`${what} near ${l.name}`.toLowerCase());
    const power = clamp(Math.round(strength * (f + rng() * 0.1)), 5, 100);
    return {
      id: `${s.day}-${i}`, title: `${what} near ${l.name}`, goal, grade, power, enemy: enemyAt(power), zone,
      x: clamp(Math.round(l.x + (rng() - 0.5) * 120), 5, 595), y: clamp(Math.round(l.y + (rng() - 0.5) * 80), 5, 185),
      credits: power * 40 + i * 400, merit: 5 + i * 10, xp: 20 + i * 20,
    };
  }) };
}
// Take a mission: it becomes a request with a marker on the map; finishing it pays its reward.
export function acceptMission(state, id) {
  const m = state.board?.missions.find((x) => x.id === id);
  if (!m || state.quests.some((q) => q.status === "active" && q.title === m.title)) return state;
  const s = structuredClone(state);
  s.board.missions = s.board.missions.filter((x) => x.id !== id);
  push(s.quests, { title: m.title, giver: "Shifty", goal: `${m.goal} Expect ${m.enemy}.`, reward: `${m.credits.toLocaleString()} credits, ${m.merit} merit`, status: "active", day: s.day,
    mission: { grade: m.grade, power: m.power, enemy: m.enemy, credits: m.credits, merit: m.merit, xp: m.xp, x: m.x, y: m.y, zone: m.zone, due: s.day + tripDays(s, m, "foot") * 2 + 3 }, // time to walk there and back, with a few days spare
    steps: missionSteps(m), step: 0 }, MAX.quests);
  s.waypoints = list(s.waypoints).filter((w) => w.name !== m.title);
  push(s.waypoints, { name: m.title, x: m.x, y: m.y, zone: m.zone, danger: m.power, note: `${m.goal} Expect ${m.enemy} (power ${m.power}).`, day: s.day, quest: m.title, step: 0, until: 2 }, 8);
  return s;
}

// A board mission's steps. The game checks each one off itself (see advanceMissions).
const missionSteps = (m) => [
  { kind: "zone", text: `Reach the danger zone (${m.zone * KM} km around the marker)` },
  { kind: "point", text: "Go in on foot to the objective" },
  { kind: "fight", text: `Defeat ${m.enemy} (power ${m.power})` },
  { kind: "return", text: "Return to the Outpost to report" },
].map((st) => ({ ...st, done: false }));

// Is the Commander standing at this spot (within `r` map units)?
const at = (s, x, y, r) => s.location === "field" && Math.hypot(s.field.x - x, s.field.y - y) <= r;
// A quest's markers show only while their step is the current one ("until": the last step they cover).
export const markerLive = (s, w) => {
  if (!w.quest) return true;
  const q = s.quests.find((x) => x.title === w.quest && x.status === "active");
  return !!q && (q.step ?? 0) >= (w.step ?? 0) && (q.step ?? 0) <= (w.until ?? w.step ?? 0);
};
// Finish a quest: pay what it promised and clear its markers. Mutates s.
// Working a mission together brings the deployed squad closer to the Commander.
export const TEAMWORK = { step: 1, done: 4, attitude: 5 };
function teamwork(s, bond, attitude = 0) {
  for (const m of s.squad.filter((x) => x.deployed)) {
    m.bond = clamp(m.bond + bond, 0, 100);
    if (attitude) { const r = (s.relations[m.name] ||= { attitude: 0, bond: "", note: "" }); r.attitude = clamp(r.attitude + attitude, -100, 100); }
  }
}
function finishQuest(s, q, status) {
  q.status = status;
  s.waypoints = list(s.waypoints).filter((w) => w.name !== q.title && w.quest !== q.title);
  if (status !== "completed") return;
  if (q.mission) { s.player.credits += q.mission.credits; s.player.merit += q.mission.merit; promote(s); }
  gainXp(s, q.mission?.xp ?? 60);
  teamwork(s, TEAMWORK.done, TEAMWORK.attitude);
  if (q.giver) s.relations[q.giver] = { ...(s.relations[q.giver] || { bond: "", note: "" }), attitude: clamp((s.relations[q.giver]?.attitude ?? 0) + 15, -100, 100) };
}
// Check off whatever board-mission steps the Commander has done; returns lines for the Game Master. Mutates s.
export function advanceMissions(s) {
  const notes = [];
  for (const q of s.quests.filter((x) => x.status === "active" && x.mission && x.steps)) {
    const m = q.mission;
    for (let st = q.steps[q.step]; st; st = q.steps[q.step]) {
      const ok = st.kind === "zone" ? at(s, m.x, m.y, m.zone + 2)
        : st.kind === "point" ? at(s, m.x, m.y, 1.5)
        : st.kind === "fight" ? !!m.won
        : st.kind === "return" ? s.location === "outpost" : false;
      if (!ok) break;
      st.done = true;
      teamwork(s, TEAMWORK.step);
      q.step += 1;
      if (st.kind === "point") notes.push(`[MISSION "${q.title}": the squad reaches the objective. ${m.enemy} (power ${m.power}) is here; the game starts the fight when the player engages.]`);
      if (st.kind === "fight") notes.push(`[MISSION "${q.title}": objective secured. Next: return to the Outpost to report.]`);
    }
    if (q.step >= q.steps.length) {
      finishQuest(s, q, "completed");
      notes.push(`[MISSION COMPLETE: "${q.title}". Shifty logs it; the game paid ${m.credits.toLocaleString()} credits and ${m.merit} merit.]`);
    }
  }
  return notes;
}
// The fight at a board mission's objective, if the squad is standing there now.
export const missionFight = (s) => {
  const q = s.quests.find((x) => x.status === "active" && x.mission && x.steps?.[x.step]?.kind === "fight" && at(s, x.mission.x, x.mission.y, 1.5));
  return q ? { name: q.mission.enemy.replace(/^a /, ""), power: q.mission.power, quest: q.title } : null;
};
// Give up a quest: it fails and its markers go.
export function abandonQuest(state, title) {
  const s = structuredClone(state);
  const q = s.quests.find((x) => x.title === title && x.status === "active");
  if (q) finishQuest(s, q, "failed");
  return s;
}

// ── Leveling: experience comes from real achievements (fights, operations, quests), granted by the game. ──
export function gainXp(s, amount) {
  const p = s.player;
  if (p.level >= MAX_LEVEL) return;
  p.xp += Math.max(0, Math.round(amount));
  while (p.level < MAX_LEVEL && p.xp >= xpToNext(p.level)) {
    p.xp -= xpToNext(p.level);
    p.level += 1;
    p.points += 1;
    p.maxHp += 2 + Math.max(0, statMod(p.stats.grit));
    p.hp = p.maxHp;
  }
}
export function spendPoint(state, key) {
  if (!state.player.points || !STAT_KEYS.includes(key) || state.player.stats[key] >= 20) return state;
  const s = structuredClone(state);
  s.player.stats[key] += 1;
  s.player.points -= 1;
  return s;
}
// Enikk promotes by merit.
function promote(s) {
  const p = s.player;
  while (p.rank < RANKS.length - 1 && p.merit >= RANK_MERIT[p.rank + 1] && s.allegiance === "central") {
    p.rank += 1;
    s.news.push({ day: s.day, text: `Enikk promotes ${p.name} to ${RANKS[p.rank]}.` });
  }
}

// ── Bonds ──
export const bondLevel = (m) => 1 + Math.floor(clamp(m.bond, 0, 100) / 10); // Bond Lv 1-11
const LOVE = /lover|love|romance|partner|devoted/i;
export const lovers = (s) => Object.entries(s.relations).filter(([n, r]) => LOVE.test(r?.bond || "") && !isYouthful(n)).map(([n]) => n);
// How a lover acts toward the Commander. It shapes her behavior with you, never her personality.
export const TENDENCIES = ["yandere", "easily jealous", "clingy", "possessive", "protective", "shy about it in public", "openly affectionate", "playfully teasing", "insecure and needs reassurance"];

// ── Reputation: how well the Ark knows the Commander — public deeds, rank, finished missions and operations. ──
const INFAMY = ["betrayed", "insulted", "executed"];
export function reputationOf(s) {
  const fame = list(s.deeds).reduce((a, d) => a + (INFAMY.includes(d.kind) ? 0 : num(d.notoriety)), 0);
  const done = list(s.quests).filter((q) => q.status === "completed").length;
  const ops = list(s.ops).filter((o) => o.outcome === "won").length;
  return clamp(Math.round(fame * 3 + done * 4 + ops * 8 + s.player.rank * 10 + num(s.player.fame)), 0, 100);
}
export const REP_LEVELS = [[0, "Unknown"], [15, "Noticed"], [35, "Known"], [60, "Renowned"], [85, "Famous"]];
export const repLabel = (rep) => REP_LEVELS.filter(([from]) => rep >= from).pop()[1];
// What the Commander's fame does to a Nikke's willingness to join, by her personality (data/reputation.js).
export function repEffect(s, name) {
  const rep = reputationOf(s);
  const kind = reputeOf(canonName(name));
  return Math.round(kind === "drawn" ? rep * 0.3 : kind === "scornful" ? -rep * 0.25 : kind === "shy" ? (rep >= 60 ? -8 : 0) : 0);
}
// Who on the Ark has heard of the Commander, for the Game Master.
export const fameNote = (s) => {
  const rep = reputationOf(s);
  if (rep < 15) return `Reputation: ${repLabel(rep)} (${rep}/100): hardly anyone in the Ark knows the Commander's name.`;
  return `Reputation: ${repLabel(rep)} (${rep}/100): Nikkes who haven't met the Commander may have heard of them. Fame draws ${REPUTE.drawn.join(", ")}; puts off ${REPUTE.scornful.join(", ")}; makes ${REPUTE.shy.join(", ")} nervous. Everyone else judges the Commander in person.`;
};

// Replies often repeat their options at the end of the narration; they already show as buttons.
export function stripOptions(text, options = []) {
  let t = String(text || "");
  const heading = t.match(/\n[ \t*_#>]*(?:options|choices|suggested actions|possible actions|next actions|what (?:do|will) you do(?: next)?)\b[^\n]*(?:\n[ \t]*(?:[-*•]|\d+[.)])[^\n]*)+\s*$/i);
  if (heading) return t.slice(0, heading.index).trimEnd();
  const plain = (x) => x.replace(/^[\s>*_-]*(?:\d+[.)]|•)?\s*/, "").replace(/[*_]/g, "").trim().toLowerCase();
  const opts = new Set(options.map(plain));
  for (let lines = t.split("\n"); opts.size && lines.length && opts.has(plain(lines.at(-1))); lines = t.split("\n")) t = lines.slice(0, -1).join("\n").trimEnd();
  return t;
}

// ── Intimacy (mature mode only). Each action needs enough closeness, and fits only some bodies:
// you / them = "male" or "female" when the act needs it, "" when it works either way. ──
// [label, closeness needed, you, them, what the player proposes]
export const INTIMATE = [
  ["Kiss deeply", 40, "", "", (n) => `kiss ${n} deeply`],
  ["Grope", 50, "", "", (n, o) => `slide my hands over ${n}'s body and grope ${o}`],
  ["Undress each other", 55, "", "", (n) => `undress ${n} while ${n} undresses me`],
  ["Bathe together", 55, "", "", (n) => `share a bath with ${n}`],
  ["Eat her out", 65, "", "female", (n) => `go down on ${n} and eat her out`],
  ["Suck his dick", 65, "", "male", (n) => `go down on ${n} and suck his dick`],
  ["Have her suck my dick", 65, "male", "", (n) => `have ${n} suck my dick`],
  ["Get eaten out", 65, "female", "", (n) => `have ${n} go down on me`],
  ["Titjob", 70, "male", "female", (n) => `have ${n} give me a titjob`],
  ["Ride him", 70, "female", "male", (n) => `climb on top of ${n} and ride him`],
  ["Scissor", 70, "female", "female", (n) => `scissor with ${n}`],
  ["Have sex", 70, "", "", (n) => `have sex with ${n}`],
  ["Strap-on", 75, "female", "", (n) => `put on a strap-on and fuck ${n} with it`],
  ["Facesit", 75, "female", "", (n) => `sit on ${n}'s face`],
  ["Spend the night", 75, "", "", (n) => `spend the whole night in bed with ${n}`],
  ["Anal", 80, "", "", (n) => `have anal sex with ${n}`],
  ["Cum on her face", 80, "male", "", (n) => `finish on ${n}'s face`],
  ["Creampie", 80, "male", "female", (n) => `finish inside ${n}`],
  ["Rough sex", 85, "", "", (n) => `have rough sex with ${n}`],
  ["Bukkake", 95, "male", "", (n) => `set up a bukkake scene for ${n} with other willing men`],
];
// How close a character is to the Commander: the better of attitude and squad bond, more for a lover.
export function closeness(s, name) {
  const r = s.relations[name];
  const m = s.squad.find((x) => x.name === name);
  return Math.max(r?.attitude ?? 0, m ? m.bond : -100) + (LOVE.test(r?.bond || "") ? 20 : 0);
}
// The intimate actions on offer with this character: [] unless mature mode is on and they're an adult
// with a body. Each comes back with `ok` (close enough) and the text to send.
export function intimateActions(s, name) {
  const p = findPerson(name);
  if (!s.mature || !p || isYouthful(name) || p.ai || p.past || p.kind === "rapture") return [];
  const them = p.sex || (p.kind === "nikke" || p.kind === "npc" ? "female" : "");
  if (!them) return [];
  const you = s.player.gender; // "nonbinary" matches only the either-way acts
  const near = closeness(s, name);
  const obj = them === "male" ? "him" : "her";
  const owner = ntrOwner(s, name); // she's secretly a rival's now and only does this with him
  return INTIMATE.filter(([, , y, t]) => (!y || y === you) && (!t || t === them)).map(([label, need, , , fn]) => ({
    label, need, owner, ok: near >= need && !owner,
    text: `I make a move: I want to ${fn(p.name, obj)}. ${p.name} decides for ${obj}self whether ${them === "male" ? "he" : "she"} wants this right now.`,
  }));
}

// ── Cheats: instant, and undoable like any other change. `name` is the person a cheat acts on. ──
export const CHEATS = [
  ["love", "Max relation", true], ["closer", "+25 relation", true], ["power", "+12 power (next form)", true], ["join", "Join squad", true],
  ["cure", "Cure all Corruption"], ["heal", "Heal everyone"], ["credits", "+10,000 credits"], ["level", "Level up"], ["revive", "Revive the lost"],
];
export function cheat(state, kind, name) {
  const s = structuredClone(state);
  const m = s.squad.find((x) => x.name === name);
  const rel = (by) => {
    const r = (s.relations[name] ||= { attitude: 0, bond: "", note: "" });
    r.attitude = clamp(by === "max" ? 100 : r.attitude + by, -100, 100);
    if (m) m.bond = clamp(by === "max" ? 100 : m.bond + by, 0, 100);
  };
  if (kind === "love" && name) rel("max");
  else if (kind === "closer" && name) rel(25);
  else if (kind === "power" && m) growPower(s, m, FORM_STEP);
  else if (kind === "join" && name) { delete s.fates[name]; addToSquad(s, canonName(name)); }
  else if (kind === "cure") for (const x of s.squad) x.corruption = 0;
  else if (kind === "heal") { for (const x of s.squad) x.hp = 100; s.player.hp = s.player.maxHp; }
  else if (kind === "credits") s.player.credits += 10000;
  else if (kind === "level") gainXp(s, xpToNext(s.player.level) - s.player.xp);
  else if (kind === "conceive") { if (!conceive(s, canonName(name), false, () => 0)) return state; } // test the pregnancy now
  else if (kind === "sure") s.sureConceive = !s.sureConceive; // every reported scene conceives, protected or not
  else if (kind === "revive") for (const n of Object.keys(s.fates)) { delete s.fates[n]; delete s.whereabouts[n]; }
  else return state;
  return s;
}

// ── NTR mode (mature only): the rivals in data/rivals.js each pursue a woman the Commander has met, and win
// her over bit by bit, willingly. Once won she stays in the squad but saves herself for him in secret, and
// helps him win the next one. Turning it off undoes all of it. ──
const herSex = (p) => p.sex || (p.kind === "nikke" || p.kind === "npc" ? "female" : "");
export const ntrStage = (heat) => NTR_STAGES.filter(([at]) => heat >= at).pop()[1];
// The rival a woman secretly belongs to, if any.
export const ntrOwner = (s, name) => (s.ntr?.on && Object.entries(s.ntr.rivals).find(([, r]) => r.won?.includes(name))?.[0]) || null;
// Who a rival may go after: adult women the Commander has met, not already pursued or won by any rival.
export function ntrTargets(s) {
  const taken = new Set(Object.values(s.ntr?.rivals || {}).flatMap((r) => [r.target, ...(r.won || [])]));
  return ALL_PEOPLE.filter((p) => !p.past && !p.ai && !isYouthful(p.name) && herSex(p) === "female" && !isGone(s, p.name)
    && !taken.has(p.name) && (inSquad(s, p.name) || s.relations[p.name])).map((p) => p.name);
}
const rivalOf = (s, rival) => { const r = (s.ntr.rivals[rival] ||= { target: null, heat: 0 }); r.won ||= []; return r; };
// The rivals' pursuit: scale 1 = one day, less for a single story turn. The rival being watched (focus)
// gets further, since the scene plays out. Mutates s.
export function ntrTick(s, rng = Math.random, scale = 1, focus = null) {
  if (!s.ntr?.on || !s.mature) return;
  for (const [rival, , , , drive] of RIVALS) {
    const r = rivalOf(s, rival);
    if (r.off) continue; // the player took him out of play
    if (r.target && isGone(s, r.target)) r.target = null;
    if (!r.target) {
      const pool = ntrTargets(s);
      if (!pool.length) continue;
      Object.assign(r, { target: pick(pool, rng), heat: 0 });
      push(s.news, { day: s.day, text: r.won.length ? `${r.won.at(-1)} is nudging ${r.target} toward ${rival}.` : `${rival} has his eye on ${r.target}.` }, MAX.news);
    }
    const before = ntrStage(r.heat);
    // the closer she is to you, the slower he goes; every woman he has already won talks the next one round
    r.heat = clamp(r.heat + scale * (3 + rng() * drive * 2 + 2 * r.won.length - closeness(s, r.target) / 50) + (rival === focus ? 8 : 0), 0, 100);
    const now = ntrStage(r.heat);
    if (now === before) continue;
    const t = r.target;
    if (now !== "stolen") { push(s.news, { day: s.day, text: `${t} ${now === "seducing" ? `can't stop blushing around ${rival}` : `is sneaking off to see ${rival}`}.` }, MAX.news); continue; }
    (s.ntr.prev ||= {})[t] = s.relations[t] ? { ...s.relations[t] } : null;
    s.relations[t] = { ...(s.relations[t] || { attitude: 0 }), bond: `secretly ${rival}'s`, note: `still in the squad, but saves herself for ${rival} in secret` };
    r.won.push(t);
    Object.assign(r, { target: null, heat: 0 });
    push(s.news, { day: s.day, text: `Rumor: ${t} has been seen leaving ${rival}'s place at dawn.` }, MAX.news);
  }
}
export function setNtr(state, on) {
  if (on && !state.mature) return state;
  const s = structuredClone(state);
  if (!on) for (const [n, rel] of Object.entries(s.ntr?.prev || {})) { if (rel) s.relations[n] = rel; else delete s.relations[n]; }
  s.ntr = on ? { on: true, rivals: s.ntr?.rivals || {}, prev: s.ntr?.prev || {} } : { on: false, rivals: {}, prev: {} };
  if (!on) dropRivalBabies(s);
  if (on) delete s.pendingFight; // no encounters in NTR mode
  return s;
}
// The player picks who a rival goes after ("" = nobody); she starts at the beginning.
export function ntrSetTarget(state, rival, name) {
  if (!state.ntr?.on || (name && !ntrTargets(state).includes(name))) return state;
  const s = structuredClone(state);
  Object.assign(rivalOf(s, rival), { target: name || null, heat: 0 });
  return s;
}
// Put a rival in or out of play. Out: he stops, and the women he won go back to how they were with you.
export function ntrSetRival(state, rival, on) {
  if (!state.ntr?.on) return state;
  const s = structuredClone(state);
  for (const n of s.ntr.rivals[rival]?.won || []) {
    const rel = s.ntr.prev?.[n];
    if (rel) s.relations[n] = rel; else delete s.relations[n];
    delete s.ntr.prev[n];
  }
  if (on) delete s.ntr.rivals[rival];
  else { s.ntr.rivals[rival] = { off: true, target: null, heat: 0, won: [] }; dropRivalBabies(s, rival); }
  return s;
}
// Step in before a rival gets any further with her.
export function ntrIntervene(state, rival) {
  const r = state.ntr?.rivals?.[rival];
  if (!r?.target) return state;
  const s = structuredClone(state);
  s.ntr.rivals[rival].heat = Math.max(0, r.heat - 20);
  return s;
}

// Recruiting a Nikke into your command. The dice decide; the Game Master narrates.
export const RECRUIT_COOLDOWN = 3;
export function recruitChance(state, name) {
  const p = findPerson(name);
  if (!p || p.kind !== "nikke" || p.faction === "heretic") return 0;
  const att = state.relations[p.name]?.attitude ?? 0;
  let c = 20 + att * 0.6 + statMod(state.player.stats.charm) * 4 + state.player.rank * 5 + repEffect(state, p.name);
  if (p.faction === "pilgrim") c -= 30; // Pilgrims don't take orders from the Ark
  if (p.faction === "outerrim") c -= 10;
  if (state.allegiance !== "central") c += p.faction === "pilgrim" ? 25 : -20;
  return clamp(Math.round(c), 2, 95);
}
export const recruitWait = (s, name) => Math.max(0, (s.recruitTries[name] ?? -99) + RECRUIT_COOLDOWN - s.day);
export function attemptRecruit(state, name, rng = Math.random) {
  const chance = recruitChance(state, name);
  const s = structuredClone(state);
  s.recruitTries[canonName(name)] = s.day;
  const ok = rng() * 100 < chance;
  if (ok) addToSquad(s, canonName(name));
  return { state: s, ok, chance, text: `[RECRUIT ${ok ? "SUCCESS" : "FAILED"} (${chance}% chance): ${canonName(name)} ${ok ? "agrees to join the Commander's command" : "turns the Commander down for now"}. Narrate it in character.]` };
}
function addToSquad(s, name) {
  if (inSquad(s, name) || isGone(s, name)) return;
  s.squad.push(member(name, s.day, { deployed: s.squad.filter((m) => m.deployed).length < MAX_SQUAD }));
  delete s.whereabouts[name];
  s.deeds.push({ day: s.day, text: `recruited ${name}`, kind: "recruited", targets: [name], notoriety: 1 });
}

export function toggleDeploy(state, name) {
  const s = structuredClone(state);
  const m = s.squad.find((x) => x.name === name);
  if (!m) return state;
  if (!m.deployed && s.squad.filter((x) => x.deployed).length >= MAX_SQUAD) return state;
  m.deployed = !m.deployed;
  if (m.deployed) delete s.whereabouts[name]; // called back: she rejoins the Commander
  else s.whereabouts[name] = ARK_SPOTS.includes(s.location) ? s.location : "central"; // back to the Ark, off duty
  return s;
}

// ── Shop & items ──
export const canShop = (s) => ["outpost", "central", "tetra", "elysion", "missilis", "coinrush"].includes(s.location);
export function buyItem(state, id) {
  const it = SHOP.find((x) => x.id === id);
  if (!it || state.player.credits < it.cost) return state;
  const s = structuredClone(state);
  s.player.credits -= it.cost;
  s.player.items.push(it.name);
  return s;
}
// Use an item on a squad member. Returns null if it can't be used.
export function applyItem(state, item, name) {
  const s = structuredClone(state);
  const m = s.squad.find((x) => x.name === name);
  const at = s.player.items.indexOf(item);
  if (!m || at < 0) return null;
  if (item === "Repair Kit") m.hp = 100;
  else if (item === "Battle Data Set") growPower(s, m, 2);
  else if (item === "Gift Box") m.bond = clamp(m.bond + 8, 0, 100);
  else if (item === "Surface Rations") m.morale = clamp(m.morale + 15, 0, 100);
  else if (item === "Vapaus") { m.corruption = 0; m.immune = true; }
  else return null;
  s.player.items.splice(at, 1);
  return s;
}
// Caught early (Corruption under EARLY_WIPE), a memory wipe in the Ark only has to erase the days since she
// was infected: she's back to how she was with you then. Later, only a full wipe works (below).
export const EARLY_WIPE = 40;
export const EARLY_WIPE_COST = 600;
export function earlyWipe(state, name) {
  const m = state.squad.find((x) => x.name === name);
  if (!m || !m.corruption || m.corruption >= EARLY_WIPE || state.location !== "central" || state.player.credits < EARLY_WIPE_COST) return state;
  const s = structuredClone(state);
  const x = s.squad.find((y) => y.name === name);
  const days = s.day - (x.infectedDay ?? s.day);
  x.corruption = 0;
  x.bond = Math.min(x.bond, x.bondBefore ?? x.bond);
  delete x.infectedDay; delete x.bondBefore;
  s.player.credits -= EARLY_WIPE_COST;
  s.deeds.push({ day: s.day, text: `had ${name}'s last ${days || "few"} day${days === 1 ? "" : "s"} of memories wiped to stop her Corruption`, kind: "other", targets: [name], notoriety: 0 });
  return s;
}
// A memory wipe in the Ark ends Corruption if caught early, but the Nikke forgets you.
export const WIPE_COST = 1500;
export function memoryWipe(state, name) {
  const m = state.squad.find((x) => x.name === name);
  if (!m || state.location !== "central" || state.player.credits < WIPE_COST) return state;
  const s = structuredClone(state);
  const x = s.squad.find((y) => y.name === name);
  x.corruption = 0;
  x.bond = 0;
  x.morale = 50;
  delete x.infectedDay; delete x.bondBefore;
  s.player.credits -= WIPE_COST;
  s.relations[name] = { attitude: 0, bond: "", note: "memory wiped; doesn't remember you" };
  s.deeds.push({ day: s.day, text: `had ${name}'s memory wiped to stop her Corruption`, kind: "other", targets: [name], notoriety: 0 });
  return s;
}

// ── Applying the Game Master's JSON. Everything from the model is untrusted: coerce, clamp, ignore unknowns. ──
const push = (arr, item, max) => { arr.push(item); if (arr.length > max) arr.splice(0, arr.length - max); };
// Some replies come back as prose with tags like [QUESTS_NEW: {...}] instead of JSON. Read the tags of known
// fields into a result and keep the rest as the narration; null if there are none.
const LIST_FIELDS = ["items_gained", "items_lost", "squad_join", "squad_leave", "squad_changes", "relationship_changes", "faction_changes", "quests_new", "quests_update",
  "character_moves", "character_fates", "control_changes", "threat_changes", "deeds", "news", "present_characters", "options", "waypoints"];
const OTHER_FIELDS = ["location", "day_advance", "hp_change", "credits_change", "merit_change", "xp", "allegiance_change", "combat_start", "op_start", "op_advance", "op_end", "journal", "game_over"];
// Index of the "]" closing a tag whose value starts at `from`, skipping nested brackets and strings; -1 if none.
function tagEnd(t, from) {
  let depth = 0, quoted = false;
  for (let j = from; j < t.length; j++) {
    const c = t[j];
    if (quoted) { if (c === "\\") j++; else if (c === '"') quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === "{" || c === "[") depth++;
    else if (c === "}" || c === "]") { if (!depth) return c === "]" ? j : -1; depth--; }
  }
  return -1;
}
export function tagsToResult(text) {
  const t = String(text || "");
  const out = {};
  let prose = "", at = 0;
  const re = /\[([A-Z][A-Z_]+):\s*/g;
  for (let m; (m = re.exec(t));) {
    const key = m[1].toLowerCase();
    const end = tagEnd(t, re.lastIndex);
    if (end < 0 || ![...LIST_FIELDS, ...OTHER_FIELDS].includes(key)) continue;
    const body = t.slice(re.lastIndex, end).trim();
    let v;
    try { v = JSON.parse(body); } catch { v = body; }
    out[key] = LIST_FIELDS.includes(key) ? [...(out[key] || []), ...(Array.isArray(v) ? v : [v])] : v;
    prose += t.slice(at, m.index);
    at = re.lastIndex = end + 1;
  }
  return at ? { ...out, narration: (prose + t.slice(at)).trim() } : null;
}

export function applyResult(state, r, actionText, rng = Math.random) {
  const s = structuredClone(state);
  const p = s.player;
  const options = list(r.options).map((o) => str(o, 140)).filter(Boolean).slice(0, 4);
  if (actionText) push(s.log, { role: "player", text: str(actionText, 2000) }, MAX.log);
  push(s.log, { role: "gm", text: stripOptions(str(r.narration, 12000), options) || "…" }, MAX.log);
  s.turns += 1;
  s.bondScenes = []; // the last prompt already asked for them

  const days = clamp(Math.round(num(r.day_advance)), 0, 30);
  if (storyMove(s, r.location, days)) s.location = r.location;
  // Mission spots anywhere on the surface: markers on the map the player can travel to.
  // Quest updates first, so a marker given for a quest's next step lands on that step.
  // One new story quest per reply, from someone who gave it, and never more than STORY_QUESTS open at once.
  for (const q of list(r.quests_new).slice(0, 1)) {
    if (!str(q?.giver, 60) || s.quests.filter((x) => x.status === "active" && !x.mission).length >= STORY_QUESTS) continue;
    if (!str(q?.title, 80) || s.quests.some((x) => sameTitle(x.title, q.title))) continue; // the story re-issuing a quest already on, or already done
    const steps = list(q.steps).map((t) => str(t, 140)).filter(Boolean).slice(0, 6).map((text) => ({ kind: "story", text, done: false }));
    push(s.quests, { title: str(q.title, 80), giver: canonName(q.giver), goal: str(q.goal, 240), reward: str(q.reward, 120), status: "active", day: s.day, ...(steps.length ? { steps, step: 0 } : {}) }, MAX.quests);
  }
  for (const u of list(r.quests_update)) {
    const q = s.quests.find((x) => x.status === "active" && x.title.toLowerCase() === String(u?.title || "").toLowerCase());
    if (!q) continue;
    if (u.step_done && q.steps && !q.mission && q.steps[q.step]) { q.steps[q.step].done = true; q.step += 1; teamwork(s, TEAMWORK.step); } // board missions check their own steps
    if (u.status === "failed" || (u.status === "completed" && !(q.mission && q.steps))) finishQuest(s, q, u.status); // the game completes board missions
    else if (q.steps && !q.mission && q.step >= q.steps.length) finishQuest(s, q, "completed");
  }
  for (const w of list(r.waypoints).slice(0, 3)) {
    if (!w?.name || !Number.isFinite(Number(w.x)) || !Number.isFinite(Number(w.y))) continue;
    if (s.quests.some((x) => x.status !== "active" && (sameTitle(x.title, w.name) || sameTitle(x.title, w.quest)))) continue; // no markers for finished quests
    const q = s.quests.find((x) => x.status === "active" && x.title.toLowerCase() === String(w.quest || "").toLowerCase());
    s.waypoints = list(s.waypoints).filter((x) => x.name !== str(w.name, 60));
    push(s.waypoints, { name: str(w.name, 60), x: clamp(Math.round(Number(w.x)), 5, 595), y: clamp(Math.round(Number(w.y)), 5, 185), note: str(w.note, 200), day: s.day,
      zone: clamp(Math.round(num(w.danger_km) / KM) || 6, 2, 25), danger: clamp(Math.round(num(w.danger)) || 50, 0, 100),
      ...(q ? { quest: q.title, step: q.step ?? 0 } : {}) }, 8);
  }
  passDays(s, days);
  p.hp = clamp(p.hp + clamp(Math.round(num(r.hp_change)), -p.maxHp, p.maxHp), 0, p.maxHp);
  p.credits = Math.max(0, p.credits + clamp(Math.round(num(r.credits_change)), -100000, 100000));
  if (num(r.merit_change)) { p.merit = Math.max(0, p.merit + clamp(Math.round(num(r.merit_change)), -200, 200)); promote(s); }
  if (num(r.xp)) gainXp(s, clamp(num(r.xp), 0, 150));

  for (const it of list(r.items_gained).slice(0, 6)) if (str(it, 60)) p.items.push(str(it, 60));
  for (const it of list(r.items_lost)) { const i = p.items.indexOf(str(it, 60)); if (i >= 0) p.items.splice(i, 1); }

  for (const j of list(r.squad_join).slice(0, 3)) addToSquad(s, canonName(j?.name ?? j));
  for (const n of list(r.squad_leave)) {
    const name = canonName(n);
    if (inSquad(s, name)) { s.squad = s.squad.filter((m) => m.name !== name); s.whereabouts[name] = s.location; }
  }
  for (const c of list(r.squad_changes)) {
    const m = s.squad.find((x) => x.name === canonName(c?.name));
    if (!m) continue;
    m.bond = clamp(m.bond + clamp(num(c.bond), -30, 15), 0, 100);
    m.morale = clamp(m.morale + clamp(num(c.morale), -40, 40), 0, 100);
    const dc = clamp(num(c.corruption), -100, 40);
    if (dc > 0) corrupt(m, dc, s.day);
    else if (m.name !== "Rapunzel" && !m.immune) m.corruption = clamp(m.corruption + dc, 0, 100);
    m.hp = clamp(m.hp + clamp(num(c.hp), -100, 100), 0, 100);
  }
  for (const c of list(r.relationship_changes).slice(0, 12)) {
    const name = canonName(c?.name);
    if (!name) continue;
    const cur = s.relations[name] || { attitude: 0, bond: "", note: "" };
    let bond = BONDS.includes(c.bond) ? c.bond : cur.bond;
    if (bond === "lover" && isYouthful(name)) bond = "friend";
    // A new lover settles into a way of being with the Commander; it stays even if the bond changes later.
    const tendency = cur.tendency || (LOVE.test(bond) ? pick(TENDENCIES, rng) : "");
    s.relations[name] = { attitude: clamp(cur.attitude + clamp(Math.round(num(c.change)), -60, 30), -100, 100), bond, note: str(c.note, 120) || cur.note, ...(tendency ? { tendency } : {}) };
  }
  for (const f of list(r.faction_changes)) if (FACTIONS[f?.faction] && f.faction !== "rapture") s.factions[f.faction] = clamp(s.factions[f.faction] + clamp(num(f.change), -40, 20), -100, 100);
  if (["central", "rogue", "eden"].includes(r.allegiance_change)) s.allegiance = r.allegiance_change;

  for (const mv of list(r.character_moves).slice(0, 8)) {
    const name = canonName(mv?.name);
    if (findPerson(name) && LOCATIONS[mv.location] && !inSquad(s, name)) s.whereabouts[name] = mv.location;
  }
  for (const f of list(r.character_fates).slice(0, 6)) {
    const name = canonName(f?.name);
    if (!name || !["dead", "corrupted", "captured", "freed"].includes(f.status)) continue;
    s.fates[name] = { status: f.status, day: s.day };
    if (f.status === "dead" || f.status === "corrupted") s.squad = s.squad.filter((m) => m.name !== name);
  }
  for (const c of list(r.control_changes)) {
    if (LOCATIONS[c?.location] && (FACTIONS[c.faction] || c.faction === "player")) s.control[c.location] = c.faction;
  }
  for (const t of list(r.threat_changes)) if (LOCATIONS[t?.location]) s.threat[t.location] = clamp(threatOf(s, t.location) + clamp(num(t.change), -50, 50), 0, 100);

  if (r.op_start?.title && !s.op) s.op = { title: str(r.op_start.title, 80), villain: str(r.op_start.villain, 60), villainPower: clamp(num(r.op_start.villain_power) || 55, 5, 100), hook: str(r.op_start.hook, 240), location: s.location, stage: 0, day: s.day };
  if (r.op_advance && s.op) s.op.stage = Math.min(3, s.op.stage + 1);
  if (["won", "lost"].includes(r.op_end) && s.op) endOp(s, r.op_end);

  for (const d of list(r.deeds).slice(0, 6)) {
    const text = str(d?.text, 200);
    if (text) push(s.deeds, { day: s.day, text, kind: DEED_KINDS.includes(d.kind) ? d.kind : "other", targets: list(d.targets).map(canonName).slice(0, 5), notoriety: clamp(Math.round(num(d.notoriety)), 0, 3) }, MAX.deeds);
  }
  for (const n of list(r.news).slice(0, 3)) if (str(n, 200)) push(s.news, { day: s.day, text: str(n, 200) }, MAX.news);
  if (str(r.journal, 300)) push(s.journal, { day: s.day, text: str(r.journal, 300) }, MAX.journal);
  if (Array.isArray(r.present_characters)) s.present = r.present_characters.map(canonName).filter(Boolean).slice(0, 10); // omitted = nobody came or went
  s.options = options;
  const fight = r.combat_start?.name && !s.combat && !s.ntr?.on
    ? { name: str(r.combat_start.name, 60), power: clamp(num(r.combat_start.power) || 20, 1, 100), element: str(r.combat_start.element, 10), others: list(r.combat_start.others).slice(0, 3) } : null;
  // A board mission's enemy waits at its objective: the story can't bring it to the squad anywhere else.
  const cls = (t) => String(t).match(/Servant|Master|Lord|Tyrant/i)?.[0].toLowerCase() || "";
  const elsewhere = (q) => q.status === "active" && q.mission && q.steps && Math.abs(q.mission.power - fight.power) <= 3
    && cls(fight.name) === cls(q.mission.enemy) && !at(s, q.mission.x, q.mission.y, 1.5);
  if (fight && !s.quests.some(elsewhere)) s.pendingFight = fight;
  advanceMissions(s); // the story may have moved the Commander (back to the Outpost, say)
  // Crossing a bond milestone earns her a personal scene next turn.
  for (const m of s.squad) {
    const hit = BOND_SCENES.filter((b) => b > (m.sceneAt ?? 0) && m.bond >= b).at(-1); // also counts bond won while traveling
    if (hit) { s.bondScenes.push({ name: m.name, bond: hit }); m.sceneAt = hit; }
  }
  for (const it of list(r.intimacy).slice(0, 4)) conceive(s, canonName(it?.name), it?.protected === true, rng, rivalName(it?.with));
  if (r.game_over === true || p.hp <= 0) s.gameOver = true;
  return s;
}

// Now and then someone in the scene notices how the Commander looks (the Appearance field).
export const LOOKS_CHANCE = 0.25;
export function looksHint(s, rng = Math.random) {
  if (!str(s.player.look, 200) || !list(s.present).length || rng() >= LOOKS_CHANCE) return "";
  return `LOOKS: this turn, someone in the scene notices the Commander's appearance ("${s.player.look}") and reacts in character: a comment, a question, a stare, a blush or open interest.`;
}

const rivalName = (n) => RIVALS.find(([r]) => r.toLowerCase() === String(n || "").trim().toLowerCase())?.[0] || "";
// Taking a rival out of play undoes what he did, pregnancies included.
const dropRivalBabies = (s, rival) => { for (const [n, v] of Object.entries(s.pregnant || {})) if (v.father && (!rival || v.father === rival)) delete s.pregnant[n]; };

export const BOND_SCENES = [25, 50, 75, 100];
const passed = (bond) => BOND_SCENES.filter((b) => b <= bond).at(-1) || 0;
// Sex with the Commander can make a Nikke pregnant: a real risk unprotected, almost none with protection.
// Adults only, mature mode only, never childlike characters; the game rolls it, not the story.
export const CONCEIVE = { unprotected: 0.25, protected: 0.02 };
// father: "" for the Commander, or an NTR rival's name (only while NTR mode is on and he's in play).
export function conceive(s, name, safe, rng = Math.random, father = "") {
  const p = findPerson(name);
  if (!s.mature || !["nikke", "npc"].includes(p?.kind) || p.ai || p.past || isYouthful(name)) return false;
  if (father ? !s.ntr?.on || s.ntr.rivals[father]?.off || !RIVALS.some(([n]) => n === father) : s.player.gender === "female") return false;
  s.pregnant = s.pregnant || {};
  if (s.pregnant[name] || ["dead", "corrupted"].includes(s.fates[name]?.status)) return false;
  if (!s.sureConceive && rng() >= (safe ? CONCEIVE.protected : CONCEIVE.unprotected)) return false;
  s.pregnant[name] = { day: s.day, ...(father ? { father } : {}) };
  s.conception = { name, turn: s.turns, ...(father ? { father } : {}) }; // the screen plays the conception cut-in for this turn
  return true;
}

// An operation (a four-stage story arc) ends. Winning on Rapture ground reclaims it.
export const OP_STAGES = ["Briefing", "Deployment", "Showdown", "Extraction"];
function endOp(s, outcome) {
  const op = s.op;
  s.ops.push({ ...op, outcome, end: s.day });
  s.op = null;
  if (outcome === "won") {
    gainXp(s, 120);
    s.player.merit += 60;
    promote(s);
    if (controlOf(s, op.location) === "rapture") {
      s.control[op.location] = "central";
      s.news.push({ day: s.day, text: `${LOCATIONS[op.location].name} reclaimed from the Raptures by ${s.player.name}'s squad.` });
    }
    s.threat[op.location] = clamp(threatOf(s, op.location) - 25, 0, 100);
  }
}

// What a character knows about the player.
export function memoryOf(s, name) {
  return { relation: s.relations[name] || null, deeds: s.deeds.filter((d) => d.targets.includes(name)).slice(-5) };
}

// Small events the code rolls each turn and hands to the Game Master as hints.
export function rollEvents(state, rng = Math.random) {
  const s = structuredClone(state);
  const hints = [];
  if (!s.ntr?.on && isSurface(s.location) && rng() * 100 < threatOf(s, s.location) * 0.5) { // no encounters in NTR mode
    const t = threatOf(s, s.location);
    const cls = t > 80 ? "a Lord-class Rapture" : t > 55 ? "a Master-class Rapture with an escort" : "a pack of Servant-class Raptures";
    hints.push(`EVENT: ${cls} closes in. If the squad engages, use combat_start.`);
  }
  for (const m of s.squad) if (m.corruption >= 60) hints.push(`EVENT: ${m.name} shows Corruption (${m.corruption}/100): red eyes, repeated words. Untreated she turns Irregular at 100.`);
  if (s.day - (s.lastDirective ?? -99) >= 6 && s.allegiance === "central" && rng() < 0.5) {
    s.lastDirective = s.day;
    hints.push("EVENT: Shifty relays new orders from the Central Government (Andersen or Enikk) — offer it as quests_new.");
  }
  if (rng() < 0.04) hints.push("EVENT: a Heretic is sighted somewhere on the surface — rumors spread; nobody sane goes near.");
  return { state: s, hints };
}

// The source game's Commander is a man, so models default to "he" unless told every turn.
const PRONOUNS = { male: "he/him", female: "she/her", nonbinary: "they/them" };
export const commanderPronouns = (s) => `The Commander is ${s.player.gender === "nonbinary" ? "nonbinary" : `a ${s.player.gender === "female" ? "woman" : "man"}`}: everyone refers to the Commander as ${PRONOUNS[s.player.gender] || "they/them"}${s.player.gender === "female" ? ", never he/him or \"sir\"" : s.player.gender === "nonbinary" ? ", never he or she" : ""}.`;
