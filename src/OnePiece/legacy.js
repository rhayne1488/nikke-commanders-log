// Things that outlive one game: the Hall of Legends (finished runs), feats and what they unlock, and the
// "Previously on…" recap. Pure JS; the storage functions take an optional Storage so tests can pass a fake.
import { ARC_STAGES } from "./events.js";
import { allPoneglyphs, isWorldGov, territories, titlesOf } from "./state.js";
import { BACKGROUNDS, LEGACY_PERKS, LOCATIONS } from "./data/world.js";

const HALL_KEY = "onepiece_legends_v1";
const MAX_RUNS = 50;

const roles = (s) => new Set(s.crew.map((m) => m.role));
// Each feat is checked against a game's state. Earned under an unbroken vow, it's gold.
export const FEATS = [
  { id: "wanted", name: "Wanted", desc: "Get your first bounty.", test: (s) => s.player.bounty > 0 },
  { id: "bounty_100m", name: "Hundred Million", desc: "Reach a ฿100,000,000 bounty.", test: (s) => s.player.bounty >= 1e8 },
  { id: "bounty_1b", name: "Billion-Berry Head", desc: "Reach a ฿1,000,000,000 bounty.", test: (s) => s.player.bounty >= 1e9 },
  { id: "crew_5", name: "A Real Crew", desc: "Sail with five crewmates.", test: (s) => s.crew.length >= 5 },
  { id: "roles", name: "Every Post Filled", desc: "Have a Navigator, Cook, Doctor and Shipwright.", test: (s) => ["Navigator", "Cook", "Doctor", "Shipwright"].every((r) => roles(s).has(r)) },
  { id: "bonded", name: "Nakama", desc: "Bond with a crewmate for life.", test: (s) => s.crew.some((m) => m.bonded) },
  { id: "island", name: "Lord of an Island", desc: "Rule your first island.", test: (s) => territories(s).length >= 1 },
  { id: "warlord", name: "Legal Pirate", desc: "Take a Warlord's seat.", test: (s) => titlesOf(s).includes("warlord") },
  { id: "emperor", name: "Emperor of the Sea", desc: "Become one of the Four Emperors.", test: (s) => titlesOf(s).includes("emperor") },
  { id: "admiral", name: "Absolute Justice", desc: "Reach the rank of Admiral.", test: (s) => isWorldGov(s) && /^(Admiral|Fleet Admiral)$/.test(s.allegiance.rank) },
  { id: "pirate_king", name: "King of the Pirates", desc: "Reach Laugh Tale.", test: (s) => titlesOf(s).includes("pirateKing") },
  { id: "poneglyph", name: "The True History", desc: "Read a Road Poneglyph.", test: (s) => Object.values(s.poneglyphs).some(Boolean) },
  { id: "all_poneglyphs", name: "The Way to Laugh Tale", desc: "Read all four Road Poneglyphs.", test: allPoneglyphs },
  { id: "haki", name: "Haki Master", desc: "Reach Armament and Observation 3.", test: (s) => s.player.haki.armament >= 3 && s.player.haki.observation >= 3 },
  { id: "conqueror", name: "Born a King", desc: "Awaken Conqueror's Haki.", test: (s) => s.player.haki.conqueror >= 1 },
  { id: "awakened", name: "Awakening", desc: "Awaken your Devil Fruit.", test: (s) => s.training.awakened },
  { id: "level_10", name: "Seasoned", desc: "Reach level 10.", test: (s) => s.player.level >= 10 },
  { id: "level_20", name: "Peak of the World", desc: "Reach level 20.", test: (s) => s.player.level >= 20 },
  { id: "visit_20", name: "Sea Wanderer", desc: "Set foot on 20 islands.", test: (s) => s.visited.length >= 20 },
  { id: "year", name: "A Year at Sea", desc: "Survive 365 days.", test: (s) => s.day >= 365 },
  { id: "inherited", name: "Inherited Will", desc: "Carry on as the heir of a fallen captain.", test: (s) => s.generation >= 2 },
  { id: "legendary", name: "The Pirate King's Road", desc: "Reach level 10 on Legendary.", test: (s) => s.difficulty === "legendary" && s.player.level >= 10 },
];
export const featName = (id) => FEATS.find((f) => f.id === id)?.name || id;

const ls = () => globalThis.localStorage;
export function readHall(store = ls()) {
  let h;
  try { h = JSON.parse(store.getItem(HALL_KEY) || "null"); } catch { h = null; }
  return { runs: Array.isArray(h?.runs) ? h.runs : [], feats: h?.feats && typeof h.feats === "object" ? h.feats : {} };
}
const writeHall = (h, store) => store.setItem(HALL_KEY, JSON.stringify(h));

export const vowsKept = (s) => Object.entries(s.vows || {}).filter(([, v]) => v).map(([k]) => k);

// Marks every feat this game has now earned. A feat earned again under a vow turns gold.
// Returns the feats that are new (or newly gold), for a toast.
export function earnFeats(state, store = ls()) {
  const hall = readHall(store);
  const gold = vowsKept(state).length > 0;
  const fresh = [];
  for (const f of FEATS) {
    const had = hall.feats[f.id];
    if ((had && (had.gold || !gold)) || !f.test(state)) continue;
    hall.feats[f.id] = { day: state.day, by: state.player.name, gold, at: Date.now() };
    fresh.push({ ...f, gold });
  }
  if (fresh.length) writeHall(hall, store);
  return fresh;
}
export const unlocked = (id, hall) => !id || !!hall.feats[id];
export const lockedBackground = (name, hall) => !unlocked(BACKGROUNDS[name]?.unlock, hall);
export const perksFor = (hall) => LEGACY_PERKS.filter((p) => unlocked(p.unlock, hall));

// How a game ended, in a few words.
export function endingOf(s) {
  if (!s.gameOver) return s.seats.pirateKing?.includes(s.player.name) ? "Became the Pirate King" : "Still sailing";
  return s.player.hp <= 0 ? `Died on Day ${s.day}` : `Journey ended on Day ${s.day}`;
}

// The numbers on the epilogue card and in the Hall.
export function runStats(s) {
  const count = (kind) => s.deeds.filter((d) => d.kind === kind).length;
  return {
    days: s.day, level: s.player.level, bounty: s.player.bounty, islands: s.visited.length, ruled: territories(s).length,
    crew: s.crew.length, defeated: count("defeated"), lost: count("lost_to"), turns: s.turns, undos: s.undos,
    titles: titlesOf(s), fruit: s.player.fruit,
  };
}
// The deeds worth retelling: the most notorious, newest first among equals.
export const topDeeds = (s, n = 5) => [...s.deeds].map((d, i) => ({ d, i })).sort((a, b) => b.d.notoriety - a.d.notoriety || b.i - a.i).slice(0, n).map((x) => x.d);

// Saves (or updates) this captain's entry in the Hall. One entry per captain of a game.
export function recordRun(s, store = ls()) {
  const hall = readHall(store);
  const id = `${s.slotId}:${s.generation}`;
  const entry = {
    id, name: s.player.name, epithet: s.player.epithet, ending: endingOf(s), era: s.era, difficulty: s.difficulty,
    vows: vowsKept(s), heirOf: s.predecessors.at(-1)?.name || "", at: Date.now(), ...runStats(s),
  };
  hall.runs = [...hall.runs.filter((r) => r.id !== id), entry].sort((a, b) => b.bounty - a.bounty).slice(0, MAX_RUNS);
  writeHall(hall, store);
  return entry;
}

// "Previously on…": where you are, the arc, the last few deeds and open quests. No AI call.
export function recapOf(s) {
  const lines = [];
  lines.push(`Day ${s.day} at ${LOCATIONS[s.location]?.name || s.location}.`);
  if (s.arc) lines.push(`${s.arc.title}: ${ARC_STAGES[s.arc.stage] || "underway"} against ${s.arc.villain}.`);
  const last = s.journal.at(-1);
  if (last) lines.push(last.text);
  return {
    lines,
    deeds: s.deeds.slice(-3).reverse().map((d) => `Day ${d.day}: ${d.text}`),
    quests: s.quests.filter((q) => q.status === "active").slice(-3).map((q) => q.title),
  };
}
