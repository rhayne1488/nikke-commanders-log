// NIKKE RPG state: new game, saves, applying the Game Master's reply, squad, bonds, Corruption, travel.
// Pure functions (state in, new state out) so they can be tested in node.
import {
  ALL_PEOPLE, BACKGROUNDS, BONDS, DEED_KINDS, DIFFICULTIES, FACTIONS, FORM_STEP, LOCATIONS, NAMED_RAPTURES, NIKKES, RANKS, RANK_MERIT, SHOP, STAT_KEYS, YOUTHFUL,
} from "./data/world.js";
import { DUTIES } from "./data/duties.js";
import { NTR_STAGES, RIVALS } from "./data/rivals.js";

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
  return { name: p?.name || name, power: p?.power ?? 40, hp: 100, bond: 10, morale: 70, corruption: 0, deployed: true, joined: day, ...extra };
};

export function newGame(form) {
  const stats = { ...Object.fromEntries(STAT_KEYS.map((k) => [k, 10])), ...form.stats };
  const s = {
    version: SAVE_VERSION, slotId: "", day: 1, location: "outpost", turns: 0,
    difficulty: DIFFICULTIES.some((d) => d.id === form.difficulty) ? form.difficulty : "normal",
    mature: !!form.mature,
    player: {
      name: str(form.name, 40) || "Commander", gender: str(form.gender, 20) || "male", age: clamp(Math.round(num(form.age) || 24), 18, 80),
      background: BACKGROUNDS[form.background] ? form.background : "Academy Graduate", look: str(form.look, 200),
      stats, level: 1, xp: 0, points: 0, hp: 20 + statMod(stats.grit) * 3, maxHp: 20 + statMod(stats.grit) * 3,
      credits: 3000, items: ["Repair Kit", "Repair Kit"], rank: 0, merit: 0,
    },
    allegiance: "central",
    squad: ["Rapi", "Anis", "Neon"].map((n) => member(n)),
    relations: {}, factions: Object.fromEntries(Object.keys(FACTIONS).map((k) => [k, 0])),
    control: {}, threat: {}, whereabouts: {}, fates: {},
    quests: [], deeds: [], news: [], journal: [], log: [], options: [], missions: [], worldLog: [], waypoints: [], present: ["Rapi", "Anis", "Neon", "Shifty"],
    op: null, ops: [], combat: null, recruitTries: {}, gameOver: false,
  };
  s.factions.rapture = -100;
  s.factions.heretic = -60;
  for (const m of s.squad) s.relations[m.name] = { attitude: 20, bond: "", note: "assigned to your squad, Counters" };
  s.board = makeBoard(s);
  return s;
}

// Old or hand-edited saves: fill anything missing so the game never crashes on load.
export function migrate(raw) {
  if (!raw || typeof raw !== "object" || !raw.player) throw new Error("That isn't a NIKKE save.");
  const base = newGame({ name: raw.player.name });
  const s = { ...base, ...raw, player: { ...base.player, ...raw.player } };
  for (const k of ["squad", "quests", "deeds", "news", "journal", "log", "options", "present", "ops", "missions", "worldLog", "waypoints"]) s[k] = list(s[k]);
  for (const k of ["relations", "factions", "control", "threat", "whereabouts", "fates", "recruitTries"]) s[k] = s[k] && typeof s[k] === "object" ? s[k] : {};
  s.squad = s.squad.filter((m) => m?.name).map((m) => ({ ...member(m.name), ...m }));
  if (!placeOf(s)) s.location = "outpost";
  if (!s.board?.missions || s.board.missions.some((m) => !m.zone)) s.board = makeBoard(s); // boards from before danger zones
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
  const from = placeOf(s).name;
  const wasSurface = isSurface(s.location);
  if (typeof dest === "string") s.location = dest;
  else {
    const p = { x: clamp(Math.round(num(dest.x)), 5, 595), y: clamp(Math.round(num(dest.y)), 5, 185) };
    s.field = { ...p, name: str(dest.name, 80) || `Wasteland near ${nearestPlace(p).name}`, threat: fieldThreat(s, p) };
    s.location = "field";
    delete s.threat.field; delete s.control.field;
  }
  passDays(s, days);
  const t = threatOf(s, s.location);
  const odds = { foot: 1, vehicle: 0.7, air: 1.5, ship: 0.4 }[mode];
  const risk = (wasSurface || isSurface(s.location)) && !s.ntr?.on ? Math.min(0.85, (t / 200) * Math.sqrt(Math.max(1, days)) * odds) : 0;
  const how = { foot: "on foot", vehicle: "by vehicle", air: "by aircraft", ship: "by ship" }[mode];
  const when = days ? ` (${days} day${days > 1 ? "s" : ""})` : "";
  const edge = zone ? ` We can't ${mode === "air" ? "fly" : mode === "ship" ? "sail" : "drive"} into the danger zone around ${zone.name}, so we're dropped at its edge, about ${Math.round(zone.zone * KM)} km out; the rest is on foot.` : "";
  const ambush = rng() < risk ? " [EVENT: Raptures ambush us on the way. Use combat_start.]" : "";
  return { state: s, text: `We travel ${wasSurface || isSurface(s.location) ? `${how} ` : ""}from ${from} to ${placeOf(s).name}${when}.${edge}${ambush}` };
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
  if (!s.board || s.day - s.board.day >= 3) s.board = makeBoard(s, rng); // fresh missions every few days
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
  return { day: s.day, missions: GRADES.map(([grade, f, zone], i) => {
    const [what, goal] = pick(OBJECTIVES, rng);
    const l = pick(places, rng);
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
    mission: { grade: m.grade, power: m.power, enemy: m.enemy, credits: m.credits, merit: m.merit, xp: m.xp } }, MAX.quests);
  s.waypoints = list(s.waypoints).filter((w) => w.name !== m.title);
  push(s.waypoints, { name: m.title, x: m.x, y: m.y, zone: m.zone, danger: m.power, note: `${m.goal} Expect ${m.enemy} (power ${m.power}).`, day: s.day }, 8);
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
  else s.ntr.rivals[rival] = { off: true, target: null, heat: 0, won: [] };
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
  let c = 20 + att * 0.6 + statMod(state.player.stats.charm) * 4 + state.player.rank * 5;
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

export function applyResult(state, r, actionText) {
  const s = structuredClone(state);
  const p = s.player;
  if (actionText) push(s.log, { role: "player", text: str(actionText, 2000) }, MAX.log);
  push(s.log, { role: "gm", text: str(r.narration, 12000) || "…" }, MAX.log);
  s.turns += 1;

  const days = clamp(Math.round(num(r.day_advance)), 0, 30);
  if (LOCATIONS[r.location] && r.location !== s.location) s.location = r.location;
  // Mission spots anywhere on the surface: markers on the map the player can travel to.
  for (const w of list(r.waypoints).slice(0, 3)) {
    if (!w?.name || !Number.isFinite(Number(w.x)) || !Number.isFinite(Number(w.y))) continue;
    s.waypoints = list(s.waypoints).filter((x) => x.name !== str(w.name, 60));
    push(s.waypoints, { name: str(w.name, 60), x: clamp(Math.round(Number(w.x)), 5, 595), y: clamp(Math.round(Number(w.y)), 5, 185), note: str(w.note, 200), day: s.day,
      zone: clamp(Math.round(num(w.danger_km) / KM) || 6, 2, 25), danger: clamp(Math.round(num(w.danger)) || 50, 0, 100) }, 8);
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
    if (m.name !== "Rapunzel" && !m.immune) m.corruption = clamp(m.corruption + clamp(num(c.corruption), -100, 40), 0, 100);
    m.hp = clamp(m.hp + clamp(num(c.hp), -100, 100), 0, 100);
  }
  for (const c of list(r.relationship_changes).slice(0, 12)) {
    const name = canonName(c?.name);
    if (!name) continue;
    const cur = s.relations[name] || { attitude: 0, bond: "", note: "" };
    let bond = BONDS.includes(c.bond) ? c.bond : cur.bond;
    if (bond === "lover" && isYouthful(name)) bond = "friend";
    s.relations[name] = { attitude: clamp(cur.attitude + clamp(Math.round(num(c.change)), -60, 30), -100, 100), bond, note: str(c.note, 120) || cur.note };
  }
  for (const f of list(r.faction_changes)) if (FACTIONS[f?.faction] && f.faction !== "rapture") s.factions[f.faction] = clamp(s.factions[f.faction] + clamp(num(f.change), -40, 20), -100, 100);
  if (["central", "rogue", "eden"].includes(r.allegiance_change)) s.allegiance = r.allegiance_change;

  for (const q of list(r.quests_new).slice(0, 3)) if (str(q?.title, 80)) push(s.quests, { title: str(q.title, 80), giver: canonName(q.giver), goal: str(q.goal, 240), reward: str(q.reward, 120), status: "active", day: s.day }, MAX.quests);
  for (const u of list(r.quests_update)) {
    const q = s.quests.find((x) => x.status === "active" && x.title.toLowerCase() === String(u?.title || "").toLowerCase());
    if (!q || !["completed", "failed"].includes(u.status)) continue;
    q.status = u.status;
    s.waypoints = list(s.waypoints).filter((w) => w.name !== q.title);
    if (u.status === "completed" && q.mission) { // a board mission pays what it promised
      s.player.credits += q.mission.credits;
      s.player.merit += q.mission.merit;
      promote(s);
    }
    if (u.status === "completed") {
      gainXp(s, q.mission?.xp ?? 60);
      if (q.giver) s.relations[q.giver] = { ...(s.relations[q.giver] || { bond: "", note: "" }), attitude: clamp((s.relations[q.giver]?.attitude ?? 0) + 15, -100, 100) };
    }
  }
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
  s.present = list(r.present_characters).map(canonName).filter(Boolean).slice(0, 10);
  s.options = list(r.options).map((o) => str(o, 140)).filter(Boolean).slice(0, 4);
  if (r.combat_start?.name && !s.combat && !s.ntr?.on) s.pendingFight = { name: str(r.combat_start.name, 60), power: clamp(num(r.combat_start.power) || 20, 1, 100), element: str(r.combat_start.element, 10), others: list(r.combat_start.others).slice(0, 3) };
  if (r.game_over === true || p.hp <= 0) s.gameOver = true;
  return s;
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
