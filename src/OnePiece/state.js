// One Piece RPG state: save slots, character generation, reputation, applying AI turn results.
// Pure JS (node-testable): the storage functions take an optional Storage so tests can pass a fake.
import { CHARACTERS } from "./data/characters.js";
import { ERA_CHANGES } from "./data/eras.js";
import { cleanLook } from "./sprites.js";
import { fruitTier } from "./data/fruitPassives.js";
import { cleanFlag, flagFromSeed } from "./data/flags.js";
import { castIn, speakersIn } from "./story.js";
import {
  AFFILIATION_START, AFFILIATIONS, BACKGROUNDS, LEGACY_PERKS, BONDS, CANON_FRUITS, CREW_ROLES, DREAMS, FACTIONS, LOCATIONS, ORIGINS, RACES,
  ROAMERS, FRUIT_MOTIVES, TIES, ANCIENT_WEAPONS, MISSIONS, CAPTAINS, CREW_MEMBERS, SUBORDINATES, CHARACTER_LOYALTY, CONTROL, FLEET_ORDERS, ORGS, DIFFICULTIES, LOYALTY_RULES, PONEGLYPH_READERS, SEATS, SHOP, WARLORD_ERAS, RANDOM_FRUITS, RANDOM_FRUIT_DESC, RANKS, ROAD_PONEGLYPHS, SHIP_UPGRADES, SHIPS, STYLES, TREASURE, WG_MEMBERS, WG_SIDE, seaFoes, LOOT,
} from "./data/world.js";

export const SAVE_VERSION = 3;
const LEGACY_KEY = "onepiece_save_v1";
const INDEX_KEY = "onepiece_slots_v1";
const ACTIVE_KEY = "onepiece_active_slot";
const slotKey = (id) => `onepiece_slot_${id}`;
export const STAT_KEYS = ["strength", "speed", "durability", "intellect", "charisma"];
export const HAKI_KEYS = ["armament", "observation", "conqueror"];
export const DEED_KINDS = ["defeated", "lost_to", "spared", "helped", "saved", "betrayed", "insulted", "robbed", "recruited", "allied", "trained_with", "freed", "other"];
const MAX_LOG = 200;
const MAX_JOURNAL = 80;
const MAX_DEEDS = 150;
const MAX_NEWS = 40;
const MAX_QUESTS = 30;
export const QUEST_STATUSES = ["active", "completed", "failed"];

// The roster as it is in an era: who's alive, unborn, a child, on which crew, where.
const ROSTERS = new Map();
export function rosterFor(era = "present") {
  if (!ROSTERS.has(era)) {
    const changes = ERA_CHANGES[era] || {};
    const list = CHARACTERS.filter((c) => changes[c.name]?.loc !== "unborn").map((c) => (changes[c.name] ? { ...c, ...changes[c.name] } : c));
    ROSTERS.set(era, { list, byName: new Map(list.map((c) => [c.name.toLowerCase(), c])) });
  }
  return ROSTERS.get(era).list;
}
// The AI often writes names loosely ("Nami (Cat Burglar)", "Black Leg Sanji"). Map them to the roster
// name when exactly one character clearly matches; otherwise keep what it wrote.
const nameKey = (n) => String(n || "").toLowerCase().replace(/\(.*?\)|["“”]/g, " ").replace(/[^a-z0-9.' -]+/g, " ").replace(/\s+/g, " ").trim();
export function canonName(name, era = "present") {
  const raw = String(name || "").trim();
  if (!raw) return raw;
  const direct = findCharacter(raw, era);
  if (direct) return direct.name;
  const key = nameKey(raw);
  if (key.length < 3) return raw;
  const roster = rosterFor(era);
  const exact = roster.find((c) => nameKey(c.name) === key);
  if (exact) return exact.name;
  // A unique epithet or code name is a name too: "Mr. 3" is Galdino (shared titles like "Vice Admiral" aren't).
  const byEpithet = roster.filter((c) => c.epithet && nameKey(c.epithet) === key);
  if (byEpithet.length === 1) return byEpithet[0].name;
  const words = new Set(key.split(" "));
  // Every word of a roster name appears in what the AI wrote ("Black Leg Sanji" ⊇ "Sanji" fails on
  // "Vinsmoke", so also accept the roster name's last word when it's distinctive).
  // Strongest matches first: "Buggy the Clown" is Buggy (every word of his name is there), not
  // Caesar Clown (only his last name is).
  const tiers = [
    (parts) => parts.every((w) => words.has(w)),
    (parts) => words.size >= 2 && [...words].every((w) => parts.includes(w)), // "Trafalgar Law" ⊆ "Trafalgar D. Water Law"
    (parts) => parts.length > 1 && parts.at(-1).length > 3 && words.has(parts.at(-1)) && key.split(" ").length <= 4,
  ];
  for (const fits of tiers) {
    const hits = roster.filter((c) => fits(nameKey(c.name).split(" ")));
    if (hits.length) return hits.length === 1 ? hits[0].name : raw;
  }
  return raw;
}

export const findCharacter = (name, era = "present") => {
  rosterFor(era);
  return ROSTERS.get(era).byName.get(String(name || "").toLowerCase()) || null;
};
export const findCanonFruit = (name) => CANON_FRUITS.find(([n]) => n.toLowerCase() === String(name || "").toLowerCase()) || null;

// ── The Devil Fruit codex: every fruit the game knows. `id` is the name the game stores (items, p.fruit).
const baseFruit = (f) => String(f || "").replace(/^devil fruit:\s*/i, "").replace(/\s*\([^)]*\)\s*$/, "").trim();
export const FRUIT_BOOK = [
  ...CANON_FRUITS.map(([name, type, owner, power]) => ({ id: name, name, type, owner, power })),
  ...RANDOM_FRUITS.filter((f) => !findCanonFruit(baseFruit(f))).map((f) => {
    const [, type = "", power = ""] = f.match(/\(([^:)]*)(?::\s*([^)]*))?\)$/) || [];
    return { id: f, name: baseFruit(f), type, owner: "", power: RANDOM_FRUIT_DESC[baseFruit(f)] || power };
  }),
];
// Any spelling of a fruit → the stored name: "Devil Fruit: Shio Shio no Mi" → "Shio Shio no Mi (Paramecia: …)".
// The AI sometimes garbles one ("Nami Kusa no Mi"): a mixed name whose first word doubled is a known
// fruit becomes that fruit. Unknown fruits keep their own name.
export function fruitId(raw) {
  const base = baseFruit(raw).toLowerCase();
  const doubled = base.replace(/^(\w+) \w+ no mi/, "$1 $1 no mi");
  const hit = FRUIT_BOOK.find((f) => f.name.toLowerCase() === base) || FRUIT_BOOK.find((f) => f.name.toLowerCase() === doubled);
  return hit ? hit.id : String(raw || "").replace(/^devil fruit:\s*/i, "").trim();
}
const isFruitItem = (i) => /^devil fruit:/i.test(i) || /\bno Mi\b/.test(i);
// Mutates p: every fruit item gets its stored name, and nobody holds two of one fruit (or one they ate).
export function tidyFruits(p) {
  // A fruit you ate once can't be eaten again: drop extra copies of it (older saves compared spellings).
  if (Array.isArray(p.extraFruits)) {
    const ate = new Set(p.fruit ? [fruitId(p.fruit)] : []);
    p.extraFruits = p.extraFruits.filter((f) => !ate.has(fruitId(f)) && ate.add(fruitId(f)));
  }
  const seen = new Set([p.fruit, ...(p.extraFruits || [])].filter(Boolean).map((f) => fruitId(f)));
  p.items = p.items.filter((i) => {
    if (!isFruitItem(i)) return true;
    const id = fruitId(i);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  }).map((i) => (isFruitItem(i) ? `Devil Fruit: ${fruitId(i)}` : i));
  return p;
}
export const hasFruit = (p, id) => [p.fruit, ...(p.extraFruits || []), ...p.items.filter(isFruitItem)].some((f) => f && fruitId(f) === id);

// Starting island per origin sea.
const ORIGIN_START = {
  east: "dawn", north: "spidermiles", west: "ilusia", south: "baterilla",
  paradise: "water7", newworld: "dressrosa", sky: "skypiea", fishman: "fishman",
};

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// Islands you can start on for a home sea (Fish-Man Island sits under the Red Line).
export const islandsFor = (origin) => (origin === "fishman" ? ["fishman"]
  : Object.values(LOCATIONS).filter((l) => l.sea === origin && l.id !== "laughtale").map((l) => l.id));
export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
export const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const strList = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim()) : []);

// Stats are D&D-style ability scores: 10 is average, 18 exceptional, 20 the limit.
export const DEFAULT_BASE = Object.fromEntries(STAT_KEYS.map((k) => [k, 11]));
export const statMod = (score) => Math.floor((num(score) - 10) / 2);

// 4d6, drop the lowest, for each stat.
export function rollStats(rng = Math.random) {
  const d6 = () => 1 + Math.floor(rng() * 6);
  return Object.fromEntries(STAT_KEYS.map((k) => {
    const dice = [d6(), d6(), d6(), d6()].sort((a, b) => a - b);
    return [k, dice[1] + dice[2] + dice[3]];
  }));
}

// The race bonuses before races became canon-distinct, so old saves can be moved over exactly once.
const OLD_RACE_BONUS = { human: { charisma: 1 }, fishman: { strength: 2 }, merfolk: { speed: 2 }, mink: { speed: 1, strength: 1 }, giant: { strength: 3, speed: -1 },
  dwarf: { speed: 2, durability: -1 }, longarm: { strength: 1 }, longleg: { speed: 1 }, skypiean: { intellect: 1 }, lunarian: { durability: 3 }, snakeneck: { speed: 1 },
  threeeye: { intellect: 2 }, halfgiant: { strength: 2 }, cyborg: { durability: 2 } };

export function computeStats(raceId, styleId, base = DEFAULT_BASE) {
  const stats = Object.fromEntries(STAT_KEYS.map((k) => [k, clamp(num(base[k]) || 11, 3, 18)]));
  for (const src of [RACES.find((r) => r.id === raceId), STYLES.find((s) => s.id === styleId)]) {
    for (const [k, v] of Object.entries(src?.bonus || {})) stats[k] = clamp(stats[k] + v, 1, 20);
  }
  return stats;
}

// Power is led by level (which only real achievements raise). Stats count through their D&D
// modifiers, Haki and fruits add on top. Rookie ≈ 15-20; 100 needs a high level.
export function powerOf(player) {
  const mods = STAT_KEYS.reduce((s, k) => s + statMod(player.stats?.[k] ?? 10), 0);
  const race = RACES.find((r) => r.id === player.race)?.power || 0; // a Lunarian or Giant starts ahead of a human
  const haki = HAKI_KEYS.reduce((s, k) => s + num(player.haki?.[k]), 0);
  const fruits = (player.fruit ? 1 : 0) + (player.extraFruits?.length || 0);
  return clamp(Math.round(10 + race + (player.level || 1) * 2.5 + mods * 1.5 + haki * 1.5 + fruits * 3 + (player.awakened ? 6 : 0)), 1, 100);
}

// ── Levels (1-20). XP comes only from achievements: fights against strong foes, arcs, quests, events. ──
export const MAX_LEVEL = 20;
export const xpToNext = (level) => 100 * level;
// A level-1 rookie can only reach Haki 1; Haki 5 needs level 16.
export const hakiCap = (level) => Math.min(5, 1 + Math.floor((level || 1) / 4));

// Every Haki at 100 XP that can still rise is ready; they're all taken together in one trial.
// s.hakiTrial is that list (or null), worked out from XP so a Haki at 100 is never left without its trial.
export const readyTrials = (s) => HAKI_KEYS.filter((k) => s.training?.[k] >= 100 && s.player.haki[k] < hakiCap(s.player.level) && (k !== "conqueror" || s.player.haki.conqueror >= 1));
export function syncTrial(s) { const r = readyTrials(s); s.hakiTrial = r.length ? r : null; }

// Adds Haki training XP; 100 opens a trial. At the level cap it holds at 99 until you level up. Mutates s.
export function addHakiXp(s, k, xp) {
  const p = s.player;
  if (p.haki[k] >= 5 || (k === "conqueror" && p.haki.conqueror < 1)) return;
  const open = p.haki[k] < hakiCap(p.level);
  s.training[k] = Math.min(open ? 100 : 99, s.training[k] + xp);
  syncTrial(s);
}

// Adds XP and levels up as needed (+10 max HP and one stat point per level). Mutates s.
// Danger pays: XP grows with how dangerous the current sea is (East Blue ×1, Paradise ×1.25, New World ×1.6).
export const dangerXp = (s) => 1 + Math.max(0, seaFoes(s.location)[1] - 20) / 100;
// Starting somewhere harsher than the Blues gives stat points to survive it (Paradise +2, New World +4).
export const hardStartPoints = (loc) => Math.max(0, Math.round((seaFoes(loc)[1] - 25) / 14));
// Training only takes you a little past the toughest fighters around (or as far as your strongest crewmate);
// past that you have to fight stronger foes or sail to a harsher sea.
export const trainingCeiling = (s) => Math.max(seaFoes(s.location)[1] + 10, ...s.crew.map((m) => m.power ?? 0));

export function gainXp(s, amount) {
  const p = s.player;
  if (amount <= 0 || p.level >= MAX_LEVEL) return 0;
  p.xp += Math.round(amount * difficultyOf(s).xp * dangerXp(s));
  let gained = 0;
  while (p.level < MAX_LEVEL && p.xp >= xpToNext(p.level)) {
    p.xp -= xpToNext(p.level);
    p.level += 1;
    p.maxHp += 10;
    p.hp = Math.min(p.maxHp, p.hp + 10);
    p.statPoints += 1;
    gained += 1;
  }
  if (p.level >= MAX_LEVEL) p.xp = 0;
  return gained;
}

export function spendStatPoint(state, key) {
  const s = structuredClone(state);
  const p = s.player;
  if (p.statPoints > 0 && STAT_KEYS.includes(key) && p.stats[key] < 20) { p.stats[key] += 1; p.statPoints -= 1; }
  return s;
}

// What the World Government never lets the World Economy News print.
// shortcut: a name list, so the AI's own judgment (rule 11) catches the rest; add names as the story needs them.
export const CLASSIFIED = /\b(Imu|Void Century|Joy ?Boy|Ancient Weapons?|Mother Flame|Holy Knights|God's Knights|Nefertari Lili)\b/i;

// Fame: public deeds (notoriety 2-3 reach the newspapers) plus bounty.
// Fame comes mostly from your bounty (or rank, on the Government/Revolutionary side). Public deeds
// add at most 30, so headlines alone can't make an 8M rookie a legend.
export function renownOf(state) {
  const deeds = Math.min(30, state.deeds.reduce((s, d) => s + (d.notoriety >= 2 ? d.notoriety * 5 : 0), 0));
  // 10M ≈ 25, 100M ≈ 50, 400M ≈ 65, 1B ≈ 75, 4B ≈ 90.
  const bounty = state.player.bounty > 1e6 ? (Math.log10(state.player.bounty) - 6) * 25 : 0;
  const ladder = RANKS[state.allegiance?.faction];
  const rank = ladder ? Math.max(0, ladder.indexOf(state.allegiance.rank)) * 7 : 0;
  const seats = titlesOf(state);
  const title = seats.includes("pirateKing") || seats.includes("emperor") ? 60 : seats.includes("warlord") ? 20 : 0;
  return Math.round(deeds + Math.max(bounty, rank) + title);
}
const FAME_TIERS = [
  [0, "Unknown", "Nobody has heard of you."],
  [20, "Local name", "People on islands you visited know you."],
  [45, "Rising rookie", "Your name and face have appeared in the World Economy News Paper."],
  [70, "Infamous", "Sailors in every sea know your name. Marines take you seriously."],
  [95, "Supernova", "Considered one of the most dangerous people of your generation."],
  [110, "Legend", "Your name is spoken alongside the Emperors and Admirals."],
];
export function fameOf(state) {
  const r = renownOf(state);
  const [, label, desc] = [...FAME_TIERS].reverse().find(([min]) => r >= min);
  return { score: r, label, desc };
}

const FIRST = ["Rin", "Kaito", "Mira", "Sora", "Jett", "Nao", "Riku", "Hana", "Gale", "Toma", "Iris", "Bram", "Zane", "Lulu", "Oskar", "Yuki", "Remy", "Kiro", "Saki", "Dax"];
const LAST = ["Storm", "Kurogane", "Valtor", "Ashford", "Hayate", "Marlow", "Sabre", "Ironside", "Tsubaki", "Rook", "Seaward", "Brand", "Akatsuki", "Holloway"];
const LOOKS = ["scar across one eye", "wild red hair and a long coat", "tiny but broad-shouldered", "always grinning, missing a tooth", "tall, quiet, wrapped in bandages", "bright bandana and sandals", "sharp suit and sunglasses"];

export function randomCharacter() {
  const race = Math.random() < 0.55 ? RACES[0] : pick(RACES);
  const style = pick(STYLES);
  const hasD = Math.random() < 0.08;
  const roll = Math.random();
  const origin = pick(ORIGINS);
  return {
    name: `${pick(FIRST)} ${hasD ? "D. " : ""}${pick(LAST)}`,
    gender: pick(["Male", "Female", "Nonbinary"]),
    appearance: pick(LOOKS),
    race: race.id,
    origin,
    start: pick(islandsFor(origin)),
    affiliation: pick(AFFILIATIONS),
    style: style.id,
    dream: pick(DREAMS),
    fruit: roll < 0.25 ? pick(RANDOM_FRUITS) : roll < 0.35 ? pick(CANON_FRUITS)[0] : "",
    era: "present",
  };
}

const EPITHETS = ["Iron Jaw", "the Blue Fang", "Thunder Fist", "the Laughing Blade", "Crimson Wake", "the Undertow"];

export const VOWS = [
  { id: "ironman", name: "Ironman", desc: "No Undo and no checkpoints. What happens, happens." },
  { id: "nofruit", name: "Never Eat a Devil Fruit", desc: "Start without one and never eat one. Eating one breaks the vow." },
  { id: "marine", name: "Marine's Oath", desc: "Start as a Marine recruit and stay on the Government's side. Leaving it breaks the vow." },
];

export function newGame(form) {
  const vows = Object.fromEntries(VOWS.map((v) => [v.id, form.vows?.[v.id] === true]));
  // A vow fixes the start it needs: no fruit, or a Marine recruit.
  form = { ...form, ...(vows.nofruit ? { fruit: "" } : {}), ...(vows.marine ? { affiliation: "Marine Recruit" } : {}) };
  const bg = BACKGROUNDS[form.affiliation] || {};
  const start = bg.start || AFFILIATION_START[form.affiliation] || { faction: "independent", rank: "" };
  const s = migrate({
    allegiance: { faction: start.faction, rank: start.rank, captain: "", merit: 0 },
    vows,
    rival: { name: `${pick(FIRST)} ${pick(LAST)}`, epithet: pick(EPITHETS), attitude: "rival", seen: false },
    version: SAVE_VERSION,
    era: form.era || "present",
    difficulty: DIFFICULTIES.some((d) => d.id === form.difficulty) ? form.difficulty : "normal",
    day: 1,
    location: bg.loc || (islandsFor(form.origin).includes(form.start) ? form.start : ORIGIN_START[form.origin] || "dawn"),
    player: {
      name: form.name.trim() || "Nameless Rookie",
      gender: form.gender,
      appearance: form.appearance,
      look: cleanLook(form.look),
      race: form.race,
      origin: form.origin,
      affiliation: form.affiliation,
      style: form.style,
      dream: form.dream,
      fruit: form.fruit || "",
      epithet: "",
      stats: computeStats(form.race, form.style, form.base),
      statScale: 2, level: 1, xp: 0, statPoints: 0,
      haki: { armament: 0, observation: 0, conqueror: 0 },
      hp: 100 + (RACES.find((r) => r.id === form.race)?.hp || 0), maxHp: 100 + (RACES.find((r) => r.id === form.race)?.hp || 0),
      bounty: 0, berries: 5000,
      items: ["a few days of food"],
      multiFruit: form.twoFruits === true || rollMultiFruit(), bodyKnown: form.twoFruits === true, extraFruits: [],
      kingly: form.bornConqueror === true || rollKingly(), kingSeen: form.bornConqueror === true,
    },
  });
  // The background's head start.
  const p = s.player;
  if (!["east", "north", "west", "south"].includes(LOCATIONS[s.location].sea) && !s.ship.upgrades.includes("logpose")) s.ship.upgrades.push("logpose"); // born on the Grand Line

  p.statPoints += hardStartPoints(s.location);
  p.berries += bg.berries || 0;
  p.bounty = bg.bounty || 0;
  p.items.push(...(bg.items || []));
  Object.assign(p.haki, bg.haki || {});
  if (form.bornConqueror === true) p.haki.conqueror = Math.max(1, p.haki.conqueror);
  Object.assign(p.gear, bg.gear || {});
  p.poneglyphReader = !!bg.reader;
  for (const [f, v] of Object.entries(bg.factions || {})) s.factions[f] = v;
  if (bg.ship) Object.assign(s.ship, { type: bg.ship, hull: SHIPS.find((x) => x.id === bg.ship).hull, maxHull: SHIPS.find((x) => x.id === bg.ship).hull });
  // Head starts unlocked by feats in earlier games (the creator only offers the unlocked ones).
  for (const perk of LEGACY_PERKS.filter((x) => form.perks?.includes(x.id))) {
    p.items.push(...(perk.items || []));
    p.berries += perk.berries || 0;
    Object.assign(p.gear, perk.gear || {});
  }
  return s;
}

// Bring any older or hand-edited save up to the current shape. Throws if it isn't a save at all.
export function migrate(raw) {
  if (!raw || typeof raw !== "object" || !raw.player || typeof raw.player.name !== "string") {
    throw new Error("This file is not a Grand Line Saga save.");
  }
  const s = structuredClone(raw);
  const p = s.player;
  // Saves from before levels: old 0-20 "small" stats get +8 to land on the D&D scale, and a level
  // is estimated from their old power.
  if (typeof p.level !== "number") {
    const oldSum = STAT_KEYS.reduce((t, k) => t + num(p.stats?.[k]), 0);
    const oldHaki = HAKI_KEYS.reduce((t, k) => t + num(p.haki?.[k]), 0);
    const oldPower = oldSum * 0.6 + oldHaki * 4 + (p.fruit ? 6 : 0);
    p.level = clamp(Math.round(oldPower / 5), 1, MAX_LEVEL);
    p.maxHp = 100 + (p.level - 1) * 10;
  }
  if (p.statScale !== 2) {
    p.stats = Object.fromEntries(STAT_KEYS.map((k) => [k, num(p.stats?.[k]) + 8]));
    p.statScale = 2;
  }
  p.xp = Math.max(0, num(p.xp));
  p.statPoints = Math.max(0, num(p.statPoints));
  p.stats = Object.fromEntries(STAT_KEYS.map((k) => [k, clamp(num(p.stats?.[k]), 1, 20)]));
  p.haki = Object.fromEntries(HAKI_KEYS.map((k) => [k, clamp(num(p.haki?.[k]), 0, 5)]));
  p.maxHp = num(p.maxHp) || 100;
  p.hp = clamp(num(p.hp ?? p.maxHp), 0, p.maxHp);
  p.bounty = Math.max(0, num(p.bounty));
  p.berries = Math.max(0, num(p.berries));
  p.items = strList(p.items);
  for (const k of ["epithet", "fruit", "appearance", "dream", "gender", "affiliation"]) p[k] = typeof p[k] === "string" ? p[k] : "";
  if (typeof p.multiFruit !== "boolean") p.multiFruit = rollMultiFruit();
  if (typeof p.kingly !== "boolean") p.kingly = (p.haki?.conqueror || 0) >= 1 || rollKingly();
  p.kingSeen = p.kingSeen === true || (p.haki?.conqueror || 0) >= 1;
  p.bodyKnown = p.bodyKnown === true;
  p.poneglyphReader = p.poneglyphReader === true; // the Ohara Survivor background
  p.look = cleanLook(p.look);
  // Races became canon-distinct: move older characters onto the new bonuses and HP once.
  if (!s.raceV2) {
    const old = OLD_RACE_BONUS[p.race] || {};
    const now = RACES.find((r) => r.id === p.race);
    if (now && p.stats) for (const k of STAT_KEYS) p.stats[k] = clamp(num(p.stats[k]) + (now.bonus[k] || 0) - (old[k] || 0), 1, 30);
    p.maxHp = Math.max(20, num(p.maxHp) + (now?.hp || 0)); p.hp = Math.min(p.maxHp, num(p.hp) + Math.max(0, now?.hp || 0));
    s.raceV2 = true;
  }
  delete s.portraitPicks; // mood pictures were removed; old saves drop them
  pardonWorldGov(s);
  p.extraFruits = strList(p.extraFruits);
  // v2 kept the ship as a free-text string on the player.
  if (!s.ship || typeof s.ship !== "object") {
    s.ship = { name: "", type: "rowboat", note: typeof p.ship === "string" ? p.ship : "", hull: 40, maxHull: 40, upgrades: [] };
  }
  delete p.ship;
  if (!SHIPS.some((x) => x.id === s.ship.type)) s.ship.type = "rowboat";
  s.ship.maxHull = num(s.ship.maxHull) || 40;
  s.ship.hull = clamp(num(s.ship.hull ?? s.ship.maxHull), 0, s.ship.maxHull);
  s.ship.upgrades = [...new Set(strList(s.ship.upgrades).map((u) => (u === "burst" ? "coupdeburst" : u)))].filter((u) => SHIP_UPGRADES.some((x) => x.id === u));
  if (typeof s.ship.name !== "string") s.ship.name = "";
  const a = s.allegiance && typeof s.allegiance === "object" ? s.allegiance : AFFILIATION_START[p.affiliation] || {};
  s.allegiance = { faction: a.faction || "independent", rank: a.rank || "", captain: a.captain || "", merit: num(a.merit) };
  s.crewName = crewNameOk(s.crewName) ? s.crewName : ""; // older saves took the AI's "None" as a name
  s.rival = s.rival && typeof s.rival.name === "string" ? s.rival : null;
  const t = s.training || {};
  s.training = { armament: num(t.armament), observation: num(t.observation), conqueror: num(t.conqueror), fruit: clamp(num(t.fruit), 0, 100), awakened: t.awakened === true };
  if (s.training.awakened) s.player.awakened = true; // the player's own flag (power and passives) came later
  s.poneglyphs = Object.fromEntries(ROAD_PONEGLYPHS.map((r) => [r.id, s.poneglyphs?.[r.id] === true]));
  if (!s.whereabouts || typeof s.whereabouts !== "object") s.whereabouts = {};
  s.lastWorldTick = num(s.lastWorldTick) || num(s.day) || 1;
  s.combat = s.combat && !s.combat.over ? s.combat : null;
  // A fight queued against someone already dead (an old bug) is called off.
  if (s.pendingCombat && (["dead", "dying", "captured"].includes(s.fates?.[s.pendingCombat.name]?.status) || ["deceased", "captured"].includes(s.whereabouts?.[s.pendingCombat.name]))) delete s.pendingCombat;
  // An arc whose villain already lost moves on to its resolution (older saves got stuck at the climax).
  if (s.arc && s.arc.stage === 2 && ["dead", "captured", "knocked out", "escaped"].includes(s.fates?.[s.arc.villain]?.status) && s.fates[s.arc.villain].day >= s.arc.day) Object.assign(s.arc, { stage: 3, beaten: true });
  // Story arcs, fruit hunt, big events (see events.js).
  s.arc = s.arc && typeof s.arc.title === "string" ? s.arc : null;
  s.bigEvent = s.bigEvent && typeof s.bigEvent.title === "string" ? s.bigEvent : null;
  if (s.bigEvent) { s.bigEvent.phase ||= "active"; s.bigEvent.startsDay = num(s.bigEvent.startsDay ?? s.bigEvent.day); } // older saves lacked these
  s.lastBigEventDay = num(s.lastBigEventDay);
  s.hiddenBounty = Math.max(0, num(s.hiddenBounty));
  s.bountyJump = s.bountyJump && typeof s.bountyJump.to === "number" ? s.bountyJump : null;
  // Repair saves where a stale AI figure overwrote a raise that the poster already announced.
  if (s.bountyJump && s.bountyJump.to > s.player.bounty) s.player.bounty = s.bountyJump.to;
  // Saves from before the canon scale: squeeze runaway bounties once (canonBounty isn't idempotent).
  if (!s.bountyScaled) {
    s.player.bounty = Math.round(canonBounty(num(s.player.bounty)) / 1000) * 1000;
    if (s.bountyJump) s.bountyJump.to = s.player.bounty;
    s.bountyScaled = true;
  }
  if (!s.control || typeof s.control !== "object" || Array.isArray(s.control)) s.control = {};
  if (!Array.isArray(s.cast)) s.cast = [];
  if (typeof s.arrivedDay !== "number") s.arrivedDay = s.day;
  if (!DIFFICULTIES.some((d) => d.id === s.difficulty)) s.difficulty = "normal";
  p.gear = p.gear && typeof p.gear === "object" ? p.gear : {};
  if (!s.calls || typeof s.calls !== "object") s.calls = {};
  if (!Array.isArray(s.fleet)) s.fleet = [];
  if (!Array.isArray(s.hierarchy)) s.hierarchy = [];
  for (const u of s.fleet) if (ORGS[u.from]) Object.assign(u, { org: true, name: ORGS[u.from][0] }); // Baroque Works taken before organizations existed
  for (const u of s.fleet) if (s.fates?.[u.leader]?.status === "escaped" && s.crew?.[0]?.name) u.leader = s.crew[0].name; // a captain who escaped you leads nothing of yours
  if (typeof p.willOfD !== "boolean") p.willOfD = /\bD\.\s/.test(p.name);
  if (typeof p.voice !== "boolean") p.voice = Math.random() < (p.willOfD ? 0.25 : 0.03); // hidden until heard
  p.voiceKnown = p.voiceKnown === true;
  if (!s.poneglyphRubbings || typeof s.poneglyphRubbings !== "object") s.poneglyphRubbings = {};
  s.ancientWeapons = Object.fromEntries(ANCIENT_WEAPONS.map((w) => [w.id, ["rumored", "located", "claimed"].includes(s.ancientWeapons?.[w.id]) ? s.ancientWeapons[w.id] : "unknown"]));
  if (!s.seats || typeof s.seats !== "object") s.seats = structuredClone(SEATS[s.era] || SEATS.present);
  s.seats.pirateKing ??= [];
  // Older saves may hold loose AI names ("Nami (Cat Burglar)") that showed up as duplicates.
  s.present = [...new Set((Array.isArray(s.present) ? s.present : []).map((n) => canonName(n, s.era || "present")))];
  p.techniques = Array.isArray(p.techniques) ? p.techniques.filter((t) => t && typeof t.name === "string") : [];
  // Scene cards: older saves count what they already know as seen, so nothing floods in.
  if (!Array.isArray(s.visited)) s.visited = (raw.log?.length ? [s.location] : []);
  if (!Array.isArray(s.met)) s.met = [...new Set([...Object.keys(s.relations || {}), ...(Array.isArray(s.present) ? s.present : [])])];
  if (!LOCATIONS[s.location]) s.location = "dawn";
  if (!LOCATIONS[s.voyage?.to] || s.voyage.to === s.location) s.voyage = null;
  // Older saves let the narrator sign a Warlord up to the Government (and promote them): a Warlord captains their own crew.
  if (isWarlord(s) && WG_SIDE.has(s.allegiance.faction)) s.allegiance = { ...s.allegiance, faction: "own", rank: "Captain", captain: "", merit: 0 };
  s.day = Math.max(1, num(s.day) || 1);
  s.era = s.era || "present";
  for (const k of ["crew", "present", "journal", "log", "options", "deeds", "news", "allies", "quests", "arcs", "fruitRumors", "fruitsForSale", "govVault", "majorEvents", "missions"]) if (!Array.isArray(s[k])) s[k] = [];
  // Hunters with no reason to want a fruit (an old roll could pick Law) drop out of their rumor.
  for (const r of s.fruitRumors) { const c = r.seeker && findCharacter(r.seeker, s.era); if (r.seeker && !(c && (FRUIT_MOTIVES[c.name] || FRUIT_MOTIVES[c.faction]))) r.seeker = ""; }
  s.missions = s.missions.filter((x) => MISSIONS.some((d) => d.id === x?.kind) && Array.isArray(x.crew) && Number.isFinite(x.until));
  s.crew = s.crew.filter((m) => m && typeof m.name === "string").map((m) => ({
    name: m.name, joined: Math.max(1, num(m.joined) || 1), role: CREW_ROLES.includes(m.role) ? m.role : m.role || "Crewmate", // joined: unknown on old saves, so day 1
    morale: clamp(num(m.morale ?? 60), 0, 100), loyalty: clamp(num(m.loyalty ?? 50), 0, 100), story: m.story === "told" ? "told" : "untold", bonded: m.bonded === true, bounty: Math.max(0, num(m.bounty)),
    ...(typeof m.power === "number" ? { power: m.power, haki: m.haki, training: m.training || { armament: 0, observation: 0 }, style: m.style || "", trainedDay: m.trainedDay } : crewStats(s, m.name)),
    kingly: typeof m.kingly === "boolean" ? m.kingly : rollKingly(), kingSeen: m.kingSeen === true,
  }));
  if (s.crew.length) becomeCaptain(s);
  s.flagSeed = num(s.flagSeed);
  s.flag = s.flag ? cleanFlag(s.flag) : null; // null: the flag drawn from the crew name, until the player designs one
  s.autoTakeOver = !!s.autoTakeOver;
  s.wgPeaceDay = num(s.wgPeaceDay);
  if (!Array.isArray(s.bountyLog)) s.bountyLog = [];
  for (const k of ["relations", "factions", "recruitTries", "fates", "enroute", "persuade"]) if (!s[k] || typeof s[k] !== "object" || Array.isArray(s[k])) s[k] = {};
  s.gameOver = s.gameOver === true;
  s.vows = Object.fromEntries(VOWS.map((v) => [v.id, s.vows?.[v.id] === true]));
  s.generation = Math.max(1, num(s.generation) || 1);
  if (!Array.isArray(s.predecessors)) s.predecessors = [];
  if (!Array.isArray(s.pins)) s.pins = [];
  s.turns = num(s.turns);
  s.undos = num(s.undos);
  // Ties already true in an older save count as done, so only new deeds ripple.
  if (!Array.isArray(s.tiesDone)) s.tiesDone = TIES.filter((t) => tieHappened(s, t)).map(tieKey);
  s.slotId = typeof s.slotId === "string" ? s.slotId : "";
  tidyFruits(s.player);
  syncTrial(s); // a Haki already sitting at 100 gets its trial back
  // A captive who later joined your crew isn't a prisoner any more.
  for (const m of s.crew) if (s.fates[m.name]?.status === "captured") s.fates[m.name] = { ...s.fates[m.name], status: "released" };
  s.version = SAVE_VERSION;
  return s;
}

// ── Save slots (localStorage) ──
const ls = () => globalThis.localStorage;
const readJSON = (store, key, fallback) => {
  try { const raw = store.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
};

export function listSlots(store = ls()) {
  const index = readJSON(store, INDEX_KEY, []);
  // One-time move of the single v1 save into a slot.
  const legacy = readJSON(store, LEGACY_KEY, null);
  if (legacy) {
    try { writeSlot({ ...migrate(legacy), slotId: "" }, store); store.removeItem(LEGACY_KEY); return listSlots(store); } catch { store.removeItem(LEGACY_KEY); }
  }
  return Array.isArray(index) ? index.sort((a, b) => b.savedAt - a.savedAt) : [];
}

export function loadSlot(id, store = ls()) {
  const raw = readJSON(store, slotKey(id), null);
  return raw ? { ...migrate(raw), slotId: id } : null;
}

// Writes the state to its slot (creating one if needed). Returns the state with slotId set.
// Throws on storage failure (quota) so the UI can tell the player to export instead.
export function writeSlot(state, store = ls()) {
  const id = state.slotId || `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const s = { ...state, slotId: id };
  store.setItem(slotKey(id), JSON.stringify(s));
  const index = readJSON(store, INDEX_KEY, []).filter((e) => e.id !== id);
  index.push({ id, name: s.player.name, epithet: s.player.epithet, day: s.day, location: s.location, bounty: s.player.bounty, savedAt: Date.now() });
  store.setItem(INDEX_KEY, JSON.stringify(index));
  store.setItem(ACTIVE_KEY, id);
  return s;
}

export function deleteSlot(id, store = ls()) {
  store.removeItem(slotKey(id));
  store.removeItem(checkpointKey(id));
  store.setItem(INDEX_KEY, JSON.stringify(readJSON(store, INDEX_KEY, []).filter((e) => e.id !== id)));
  if (store.getItem(ACTIVE_KEY) === id) store.removeItem(ACTIVE_KEY);
}

// ── Named checkpoints: up to 3 full copies of a game, kept beside its slot ("before I fight Kaido"). ──
const checkpointKey = (id) => `onepiece_cp_${id}`;
export const MAX_CHECKPOINTS = 3;
export const listCheckpoints = (slotId, store = ls()) => {
  const list = readJSON(store, checkpointKey(slotId), []);
  return Array.isArray(list) ? list : [];
};
// Throws on storage failure (quota), like writeSlot. The oldest checkpoint makes room for a new one.
export function saveCheckpoint(state, name, store = ls()) {
  if (state.vows?.ironman) throw new Error("Ironman games have no checkpoints.");
  const list = [...listCheckpoints(state.slotId, store), { name: str(name, 40) || `Day ${state.day}`, day: state.day, savedAt: Date.now(), state }].slice(-MAX_CHECKPOINTS);
  store.setItem(checkpointKey(state.slotId), JSON.stringify(list));
  return list;
}
export function loadCheckpoint(slotId, savedAt, store = ls()) {
  const cp = listCheckpoints(slotId, store).find((c) => c.savedAt === savedAt);
  return cp ? { ...migrate(cp.state), slotId } : null;
}
export function deleteCheckpoint(slotId, savedAt, store = ls()) {
  store.setItem(checkpointKey(slotId), JSON.stringify(listCheckpoints(slotId, store).filter((c) => c.savedAt !== savedAt)));
}

export const activeSlotId = (store = ls()) => store.getItem(ACTIVE_KEY) || "";

// Import keeps the save's contents but always lands in a new slot, so it never overwrites.
export function importSave(text, store = ls()) {
  let raw;
  try { raw = JSON.parse(text); } catch { throw new Error("That file isn't valid JSON."); }
  return writeSlot({ ...migrate(raw), slotId: "" }, store);
}

// Apply the AI's JSON result to a copy of the state. Everything from the model is untrusted:
// coerce types, clamp numbers, ignore unknown locations.
export function applyResult(state, result, actionText) {
  const s = structuredClone(state);
  typedOfferAnswer(s, String(actionText || "")); // "I refuse the Warlord seat" typed in the box counts as an answer
  const p = s.player;
  const narration = String(result?.narration || "").trim() || "_The sea is quiet…_";

  // Laugh Tale can only be reached with all four Road Poneglyphs.
  // You sail one leg at a time: heading farther only takes you to the next island on the route, and the leg takes its days.
  let leg = 0, farther = null, sailNote = "";
  const target = state.voyage?.go ? state.voyage.to : result.location;
  if (s.voyage?.go) delete s.voyage.go;
  if (target && LOCATIONS[target] && target !== s.location && (target !== "laughtale" || allPoneglyphs(s))) {
    const way = route(s.location, target, s);
    const sail = sailLeg(s, s.location, way[0]);
    sailNote = sail.note;
    if (sail.ok) {
      const fromLoc = s.location;
      leg = sail.days;
      if (way.length > 1) farther = way;
      s.location = way[0];
      // Remember where you're bound, so you can just sail on next time; arriving ends the voyage.
      s.voyage = way.length > 1 ? { to: way.at(-1), from: state.voyage?.to === way.at(-1) && state.voyage.from || fromLoc } : null;
      // Long voyages wear on the crew without a proper galley.
      if (leg >= 5 && !s.ship.upgrades.includes("kitchen")) for (const m of s.crew) m.morale = clamp(m.morale - 3, 0, 100);
    }
  }
  if (s.voyage?.to === s.location) s.voyage = null; // a course for where you already are
  const dayBefore = s.day;
  s.day += Math.max(leg, clamp(Math.round(num(result.day_advance)), 0, 60));
  issuePendingBounty(s);
  if (s.bountyNews && (s.day - s.bountyNews.day >= BOUNTY_NEWS_DAYS || /news ?paper|news coo|economy news/i.test(String(actionText || "")))) s.bountyNews = null;
  p.hp = clamp(p.hp + Math.round(num(result.hp_change)), 0, p.maxHp);
  if (p.hp > 0 && s.ship.upgrades.includes("sickbay")) p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.03 * (s.day - dayBefore)));
  p.berries = Math.max(0, p.berries + Math.round(num(result.berries_change)));
  // A bounty rise pops a new wanted poster; the next turn tells the GM so people react.
  if (s.bountyJump?.told && s.bountyJump.seen) s.bountyJump = null; // keep it until the poster was shown
  // Crimes against the Government raise it even when the AI forgets to; when it does raise it, the
  // bigger of the two wins (no double count).
  const crime = crimeBounty(s, result.deeds);
  if (crime.big && crime.add > 0) s.lastBigCrime = s.day;
  const aiBounty = result.bounty !== undefined && result.bounty !== "" ? num(result.bounty) : 0;
  // Marines and other World Government agents earn merit, never bounties (unless they defect).
  if ((aiBounty > 0 || crime.add > 0) && !isWarlord(s) && !isWorldGov(s)) {
    // Bounties only go up: the AI sometimes repeats an older figure, which must not undo a raise.
    const cur = govBounty(s);
    const next = Math.round(squeezeBounty(cur, Math.max(aiBounty, cur + crime.add), bountyCeiling(s)) / 1000) * 1000;
    if (next > cur) setBounty(s, next, aiBounty > cur + crime.add ? str(result.journal, 90) || actionText : crime.why);
  }
  if ((aiBounty > 0 || crime.add > 0) && isWorldGov(s)) {
    s.hiddenBounty = Math.round(squeezeBounty(s.hiddenBounty, Math.max(aiBounty, s.hiddenBounty + crime.add), bountyCeiling(s)) / 1000) * 1000;
  }
  if (str(result.epithet, 60)) p.epithet = str(result.epithet, 60);
  const notes = []; // game-decided outcomes, shown right after this turn's narration
  if (sailNote) notes.push(sailNote);
  if (farther) notes.push(`_⛵ ${LOCATIONS[farther.at(-1)].name} is farther than one voyage. The route: ${farther.map((id) => LOCATIONS[id].name.split(" (")[0]).join(" → ")}. You've made it to **${LOCATIONS[s.location].name.split(" (")[0]}**; press **Sail On** to keep going._`);
  const ate = str(result.devil_fruit, 80);
  if (ate) {
    const outcome = eatInto(s, ate);
    if (FRUIT_OUTCOME_TEXT[outcome]) notes.push(FRUIT_OUTCOME_TEXT[outcome]);
  }
  if (result.body_examined === true && !p.bodyKnown) {
    p.bodyKnown = true;
    notes.push(p.multiFruit
      ? "_**Diagnosis:** your body is abnormal — like Blackbeard's, it could hold more than one Devil Fruit._"
      : "_**Diagnosis:** your body is normal. A second Devil Fruit would kill you._");
  }
  if (str(result.ship, 120)) s.ship.note = str(result.ship, 120);
  if (str(result.ship_name, 60)) s.ship.name = str(result.ship_name, 60);
  // Models often just describe the ship ("Sturdy Caravel"); recognise the type from that too.
  const described = String(result.ship || "");
  const newShip = SHIPS.find((x) => x.id === result.ship_type)
    || [...SHIPS].sort((a, b) => b.name.length - a.name.length).find((x) => x.id !== "rowboat" && new RegExp(`\\b${x.name}\\b`, "i").test(described));
  if (newShip && newShip.id !== s.ship.type) s.ship = { ...s.ship, type: newShip.id, hull: newShip.hull, maxHull: newShip.hull };
  if (crewNameOk(str(result.crew_name, 60))) s.crewName = str(result.crew_name, 60);
  s.ship.hull = clamp(s.ship.hull - clamp(Math.round(num(result.ship_damage)), -s.ship.maxHull, s.ship.maxHull), 0, s.ship.maxHull);

  // Stats only grow by levelling up; the story can only lower them (lasting injuries).
  for (const [k, v] of Object.entries(result.stat_changes || {})) {
    if (STAT_KEYS.includes(k)) p.stats[k] = clamp(p.stats[k] + clamp(Math.round(num(v)), -2, 0), 1, 20);
  }
  // Haki levels come from training XP. The only direct gain is a story-earned Conqueror's awakening.
  for (const [k, v] of Object.entries(result.haki_changes || {})) {
    if (!HAKI_KEYS.includes(k)) continue;
    const d = clamp(Math.round(num(v)), -1, 1);
    if (k === "conqueror" && d > 0 && p.haki.conqueror === 0 && !p.kingly) {
      // The story can test you, but only someone born with it can awaken Conqueror's Haki.
      if (!p.kingSeen) notes.push("_Your will flares in that moment — but no king's Haki comes. You weren't born with Conqueror's Haki._");
      p.kingSeen = true;
      continue;
    }
    if (d < 0 || (k === "conqueror" && p.haki.conqueror === 0)) p.haki[k] = clamp(p.haki[k] + d, 0, 5);
    if (k === "conqueror" && p.haki.conqueror >= 1) p.kingSeen = true;
  }
  { const stir = stirConqueror(p); if (stir) notes.push(stir); }

  // Known items get their catalog name ("medical kit" → "Medical Kit") so they work; each loss takes one.
  p.items.push(...strList(result.items_gained).map((x) => (/^treasure map$/i.test(x.trim()) ? newMap(s) : itemDef(x)?.name || x.slice(0, 80))));
  tidyFruits(p);
  for (const x of strList(result.items_lost)) {
    const i = p.items.findIndex((it) => it.toLowerCase() === (itemDef(x)?.name || x).toLowerCase());
    if (i >= 0) p.items.splice(i, 1);
  }

  const leaving = new Set(strList(result.crew_leave).map((x) => canonName(x, s.era).toLowerCase()));
  s.crew = s.crew.filter((m) => !leaving.has(m.name.toLowerCase()));
  for (const m of Array.isArray(result.crew_join) ? result.crew_join : []) {
    const name = canonName(str(m?.name, 60), s.era);
    if (["dead", "dying"].includes(s.fates[name]?.status)) { notes.push(`_${name} can't join — they're ${s.fates[name].status}._`); continue; }
    if (name && name.toLowerCase() !== p.name.toLowerCase() && !s.crew.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      absorbCrew(s, name);
      s.crew.push(newCrewmate(s, name, str(m.role, 40)));
    }
  }
  for (const m of Array.isArray(result.crew_changes) ? result.crew_changes : []) {
    const member = s.crew.find((c) => c.name.toLowerCase() === canonName(str(m?.name, 60), s.era).toLowerCase());
    if (!member) continue;
    member.morale = clamp(member.morale + clamp(Math.round(num(m.morale)), -30, 30), 0, 100);
    changeLoyalty(member, clamp(Math.round(num(m.loyalty)), -30, 30), s.era);
  }
  // Something big done for a crewmate (saving their life, freeing their home…) bonds them for life.
  for (const name of strList(result.crew_bonded)) {
    const member = s.crew.find((c) => c.name.toLowerCase() === canonName(name, s.era).toLowerCase());
    if (member) bond(s, member);
  }

  // Allegiance: rank/merit changes, joining another crew or organization, betrayal.
  const al = result.allegiance_change;
  if (al && typeof al === "object") {
    const next = factionId(s, al.faction);
    // A Warlord is a licensed pirate, not a Government member: the seat never puts them on the Government's side.
    const signUp = isWarlord(s) && WG_SIDE.has(next);
    if (next && next !== s.allegiance.faction && !signUp) switchSide(s, next, al.betrayal === true);
    if (str(al.rank, 40) && !signUp) s.allegiance.rank = str(al.rank, 40);
    if (typeof al.captain === "string") s.allegiance.captain = str(al.captain, 60);
  }
  s.allegiance.merit = Math.max(0, s.allegiance.merit + clamp(Math.round(num(result.merit_change)), -50, 50));
  const promoted = promoteByMerit(s);
  if (promoted) notes.push(`_**Promoted!** Your record speaks for itself: you are now **${promoted}**._`);

  // Training XP: every 100 points is one Haki level. Conqueror's can't be trained until it has awakened.
  // 25 XP per turn across all Haki (a trial about every 4 turns of training).
  let xpBudget = 25;
  for (const [k, v] of Object.entries(result.training || {})) {
    if (!HAKI_KEYS.includes(k) || (k === "conqueror" && p.haki.conqueror < 1)) continue;
    const xp = Math.min(clamp(Math.round(num(v)), 0, 40), xpBudget);
    xpBudget -= xp;
    s.training[k] += xp;
    // 100 XP doesn't level you: it opens a trial fight you have to win (see combat.js).
    s.training[k] = p.haki[k] >= 5 ? 0 : Math.min(s.training[k], p.haki[k] < hakiCap(p.level) ? 100 : 99);
  }
  syncTrial(s);
  if (p.fruit) {
    s.training.fruit = clamp(s.training.fruit + clamp(Math.round(num(result.fruit_mastery)), 0, 20), 0, 100);
    if (!s.training.awakened && s.training.fruit >= 100 && powerOf(p) >= 55) {
      s.training.awakened = true;
      p.awakened = true;
      p.hp = p.maxHp;
      s.deeds.push({ day: s.day, text: `Awakened the ${p.fruit}`, kind: "other", targets: [], notoriety: 4, location: s.location });
      const type = FRUIT_BOOK.find((b) => b.id === p.fruit)?.type || p.fruit;
      const how = /Zoan/.test(type) ? "your body surges with a beast's endurance, and a new Awakened Form is yours to take in battle"
        : /Logia/.test(type) ? "you and your element become one, and it answers you as never before"
          : "your power spills out of your body into the world around you, and the ground itself obeys you";
      notes.push(`_**AWAKENING!** The ${p.fruit} awakens: ${how}. You're fully healed, stronger (+6 power), and the fruit gains new powers in battle. Few in history ever reach this._`);
    }
  }

  for (const id of strList(result.poneglyphs_obtained)) if (id in s.poneglyphs) s.poneglyphRubbings[id] = true;
  // Rubbings only count once someone can read them (Robin, the Kozuki, the Voice of All Things...).
  if (hasPoneglyphReader(s)) for (const id of Object.keys(s.poneglyphRubbings)) { s.poneglyphs[id] = true; delete s.poneglyphRubbings[id]; }
  for (const w of Array.isArray(result.ancient_weapon_progress) ? result.ancient_weapon_progress : []) advanceWeapon(s, str(w?.id, 20), str(w?.status, 20));
  if (s.crew.some((m) => m.name === "Shirahoshi")) advanceWeapon(s, "poseidon", "claimed");
  // People who were on the way and have now arrived.
  for (const [name, r] of Object.entries(s.enroute)) if (s.day >= r.arrive) { s.whereabouts[name] = r.to; delete s.enroute[name]; }
  // Captives the story lets go, and any captive the player's own words ransom, free or hand over.
  // A captive who just refused to be won over stays in the hold whatever the GM writes.
  const said = String(actionText || "");
  const held = /\[WIN OVER/.test(said) && !/SUCCESS\]/.test(said) ? captives(s).filter((n) => said.includes(n)) : [];
  for (const raw of strList(result.captives_released)) { const n = canonName(raw, s.era); if (captives(s).includes(n) && !held.includes(n)) release(s, n); }
  if (!held.length && /\b(ransom|releas|free|let .{0,30}\bgo\b|hand(ed|ing)? .{0,30}\bover|trade|exchang)/i.test(said)) {
    const named = new Set(castIn(said, rosterFor(s.era)));
    for (const n of captives(s)) if (named.has(n) || said.includes(n)) release(s, n);
  }
  // Moves between known islands take real travel time. Captives only leave through a release above.
  for (const mv of Array.isArray(result.character_moves) ? result.character_moves : []) {
    const name = canonName(str(mv?.name, 60), s.era);
    const loc = str(mv?.location, 40);
    const c = findCharacter(name, s.era);
    const from = c ? whereOf(s, c) : null;
    if (!name || !(LOCATIONS[loc] || loc === "unknown" || loc === "deceased")) continue;
    if (captives(s).includes(name)) continue;
    if (LOCATIONS[loc] && LOCATIONS[from] && from !== loc) sendOnTheWay(s, name, from, loc);
    else s.whereabouts[name] = loc;
  }
  for (const raw of strList(result.character_deaths)) {
    const name = canonName(raw, s.era);
    if (["dead", "dying"].includes(s.fates[name]?.status)) continue;
    // God's Knights regenerate: only Conqueror's Haki (yours or a crewmate's) can finish one.
    if (findCharacter(name, s.era)?.faction === "knights" && ![p, ...s.crew].some((m) => (m.haki?.conqueror || 0) >= 1)) {
      notes.push(`_${name}'s wounds knit shut — a God's Knight can't be killed without Conqueror's Haki._`);
      continue;
    }
    if (s.crew.some((m) => m.name === name) || state.present.includes(name)) {
      s.fates[name] = { status: "dying", day: s.day, until: s.day + 1, by: "story", location: s.location, power: s.crew.find((m) => m.name === name)?.power ?? findCharacter(name, s.era)?.power ?? 0 };
      notes.push(`_${name} is mortally wounded — they'll die when the day passes unless a doctor treats them._`);
    } else s.whereabouts[name] = "deceased";
  }
  settleDying(s, notes);
  if (result.rival_seen === true && s.rival) s.rival.seen = true;

  // Quests: completing one earns the giver's trust automatically; failing costs it.
  for (const q of Array.isArray(result.quests_new) ? result.quests_new : []) {
    const title = str(q?.title, 80);
    if (!title || s.quests.some((x) => x.title === title)) continue;
    s.quests.push({ title, giver: canonName(str(q.giver, 60), s.era), goal: str(q.goal, 240), reward: str(q.reward, 120), status: "active", day: s.day });
  }
  for (const u of Array.isArray(result.quests_update) ? result.quests_update : []) {
    const q = findActiveQuest(s, u?.title);
    if (q && (u.status === "completed" || u.status === "failed")) settleQuest(s, q, u.status);
  }
  s.quests = s.quests.slice(-MAX_QUESTS);

  // Crew bounties: the story can raise them, the captain's rise lifts everyone, nobody passes the captain.
  for (const b of isWorldGov(s) ? [] : Array.isArray(result.crew_bounties) ? result.crew_bounties : []) {
    const m = s.crew.find((x) => x.name === canonName(str(b?.name, 60), s.era));
    if (m) m.bounty = Math.max(m.bounty, Math.round(num(b.bounty)));
  }
  if (s.bountyJump && !s.bountyJump.told) for (const m of s.crew) m.bounty = Math.max(m.bounty, Math.round(p.bounty * crewShare(s, m)));
  for (const m of s.crew) m.bounty = Math.min(m.bounty, crewBountyCap(s));

  const leftAllies = new Set(strList(result.allies_lost).map((x) => x.toLowerCase()));
  const alliesBefore = new Set(s.allies);
  s.allies = [...new Set([...s.allies.filter((a) => !leftAllies.has(a.toLowerCase())), ...strList(result.allies_gained).map((x) => x.slice(0, 60))])];
  if (!isWorldGov(s) && !isWarlord(s)) for (const a of s.allies) if (!alliesBefore.has(a)) mergeThreat(s, canonName(a, s.era), `an alliance with ${a}`);

  const bumpFaction = (id, change) => {
    if (FACTIONS[id]) s.factions[id] = clamp((s.factions[id] || 0) + change, -100, 100);
  };
  for (const r of Array.isArray(result.relationship_changes) ? result.relationship_changes : []) {
    const name = canonName(str(r?.name, 60), s.era);
    if (!name) continue;
    const change = clamp(Math.round(num(r.change)), -100, 100);
    const prev = s.relations[name] || { attitude: 0, note: "" };
    const bond = BONDS.includes(r.bond) ? r.bond : r.bond === "" ? "" : prev.bond || "";
    s.relations[name] = { attitude: clamp(prev.attitude + change, -100, 100), note: str(r.note, 100) || prev.note, bond };
    // Comrades notice how you treat one of their own.
    const canon = findCharacter(name, s.era);
    if (canon) bumpFaction(canon.faction, Math.trunc(change / 4));
  }
  for (const f of Array.isArray(result.faction_changes) ? result.faction_changes : []) {
    bumpFaction(str(f?.faction, 40), clamp(Math.round(num(f?.change)), -30, 30));
  }

  for (const d of Array.isArray(result.deeds) ? result.deeds : []) {
    const text = str(d?.text, 200);
    if (!text) continue;
    s.deeds.push({
      day: s.day,
      text,
      kind: DEED_KINDS.includes(d.kind) ? d.kind : "other",
      targets: strList(d.targets).slice(0, 6).map((t) => canonName(t, s.era)),
      notoriety: Math.min(clamp(Math.round(num(d.notoriety)), 0, 3), CLASSIFIED.test(text) ? 1 : 3), // the Government buries it: rumor at most
      location: s.location,
    });
  }
  s.deeds = s.deeds.slice(-MAX_DEEDS);
  for (const n of strList(result.news).filter((n) => !CLASSIFIED.test(n))) s.news.push({ day: s.day, text: n.slice(0, 240) });
  s.news = s.news.slice(-MAX_NEWS);

  // Whoever speaks in person in the narration is here (a Den Den Mushi call doesn't count): if the game had
  // them elsewhere, the story has brought them.
  const speaking = new Set(speakersIn(narration, rosterFor(s.era)));
  const arrive = (name) => { s.whereabouts[name] = s.location; delete s.enroute[name]; };
  if (Array.isArray(result.present_characters)) {
    const wanted = [...new Set(strList(result.present_characters).map((n) => canonName(n, s.era)))];
    s.present = wanted.filter((name) => {
      if (["dead", "dying"].includes(s.fates[name]?.status)) return false; // killed foes stay dead; the dying are being carried off
      const c = findCharacter(name, s.era);
      if (s.crew.some((m) => m.name === name)) return !isAway(s, name); // crewmates on a mission aren't here
      if (s.whereabouts[name] === "deceased") return false; // made-up characters stay dead too
      if (!c) return true;
      if (state.present.includes(name) && state.location !== s.location) { s.whereabouts[name] = s.location; return true; } // travelling with you
      const where = whereOf(s, c);
      if (where === "captured") return true; // your prisoner, in the hold
      if (where === "deceased") return false;
      if (where === s.location || !LOCATIONS[where]) return true; // here already, or whereabouts unknown
      if (speaking.has(name)) { arrive(name); return true; }
      if (!s.enroute[name]) notes.push(`_${name} is far away at ${LOCATIONS[where].name} — about ${sendOnTheWay(s, name, where, s.location)} days out if they come here._`);
      return false;
    }).slice(0, 12);
  }
  // The GM sometimes names people in the narration but forgets to list them. Anyone named who is
  // really on this island (or a crewmate who isn't away) is in the scene too.
  // Speakers count too, wherever the game had them (they're here now); captives are always aboard.
  for (const name of castIn(narration, rosterFor(s.era))) {
    if (s.present.includes(name) || ["dead", "dying"].includes(s.fates[name]?.status)) continue;
    const inCrew = s.crew.some((m) => m.name === name);
    const where = whereOf(s, findCharacter(name, s.era));
    if (inCrew ? !isAway(s, name) : where === s.location || where === "captured") s.present.push(name);
    else if (!inCrew && where !== "deceased" && speaking.has(name)) { arrive(name); s.present.push(name); }
  }
  s.present = s.present.slice(0, 12);
  pardonWorldGov(s); // joining the Marines (or the Cipher Pol) this turn wipes the slate
  // Who's been on screen lately, so the GM can be told to vary the cast.
  s.cast = [...s.cast, ...s.present].slice(-40);
  for (const c of Array.isArray(result.control_changes) ? result.control_changes : []) {
    const where = str(c?.location, 40);
    const who = c?.faction === null || c?.faction === "none" ? null : str(c?.faction, 40);
    // Your own islands are the game's call (won in fights, lost to revolts and raids, or released), not the story's.
    if (LOCATIONS[where] && (who === null || FACTIONS[who]) && controlOf(s, where) !== "own") s.control[where] = who;
  }
  // A named technique the player developed in the story: one more every few levels.
  const tl = result.technique_learned;
  if (tl && str(tl.name, 50) && !p.techniques.some((t) => t.name === str(tl.name, 50)) && p.techniques.length < 1 + Math.floor(p.level / 3)) {
    p.techniques.push({ name: str(tl.name, 50), desc: str(tl.desc, 160) });
  }
  s.options = strList(result.options).slice(0, 4);
  if (result.journal) s.journal = [...s.journal, { day: s.day, text: String(result.journal).slice(0, 240) }].slice(-MAX_JOURNAL);
  notes.push(...keepVows(s));
  const ripples = applyTies(s);
  if (ripples.length) notes.push(`_**Word spreads:** ${ripples.join("; ")}._`);
  s.turns += 1;
  s.gameOver = s.gameOver || result.game_over === true;
  if (s.pendingDeath) { s.gameOver = true; delete s.pendingDeath; }
  const cs = result.combat_start;
  // The dead and the captured never fight again, whoever the GM names: a main foe who's out hands the
  // lead to one who isn't.
  const dead = (n) => ["dead", "dying", "captured"].includes(s.fates[n]?.status) || ["deceased", "captured"].includes(s.whereabouts[n]);
  const fighters = cs && !s.gameOver ? [cs, ...(Array.isArray(cs.others) ? cs.others : [])]
    .map((o) => ({ name: canonName(str(o?.name, 60), s.era), raw: o?.power })).filter((o) => o.name) : [];
  const living = fighters.filter((o, i) => !dead(o.name) && fighters.findIndex((x) => x.name === o.name) === i);
  for (const o of fighters) if (dead(o.name)) notes.push(`_${o.name} is ${s.fates[o.name]?.status === "captured" || s.whereabouts[o.name] === "captured" ? "your captive" : "dead"} — they won't be fighting you._`);
  if (living.length) {
    // Famous names fight at their real power; anyone made up is at least as strong as this sea's foes.
    const powerFor = (n, raw) => findCharacter(n, s.era)?.power ?? clamp(Math.max(Math.round(num(raw) || 20), seaFoes(s.location)[0]), 1, 100);
    const [main, ...rest] = living.map((o) => ({ name: o.name, power: powerFor(o.name, o.raw) }));
    s.pendingCombat = { ...main, ...(rest.length ? { others: rest.slice(0, 6) } : {}) };
  } else delete s.pendingCombat;

  // Scene cards: a postcard on the first arrival at an island, a portrait on first meeting a famous name.
  // Warlords are legal pirates who ignore the Government's everyday orders. They only lose the seat for
  // defying the summons to the War of the Best (once a game, while it's open) or for a world-shaking crime
  // against the Government itself (like Crocodile in Alabasta).
  if (s.warlordCall && s.day - s.warlordCall.day > WARLORD_CALL_DAYS) s.warlordCall = null;
  if (result.warlord_revoked === true && isWarlord(s) && (s.warlordCall || crime.big)) {
    s.seats.warlord = s.seats.warlord.filter((n) => n !== p.name);
    s.news.push({ day: s.day, text: `The World Government REVOKES ${p.name}'s Warlord title!` });
  }
  if (s.location !== state.location) s.arrivedDay = s.day; // island heat starts over
  if (s.location === "laughtale" && !s.seats.pirateKing.includes(p.name) && !isWorldGov(s)) {
    s.seats.pirateKing = [p.name];
    s.news.push({ day: s.day, text: `${p.name.toUpperCase()} HAS REACHED LAUGH TALE — A NEW PIRATE KING!` });
    s.deeds.push({ day: s.day, text: "Reached Laugh Tale and became the Pirate King", kind: "other", targets: [], notoriety: 3, location: s.location });
  }
  const arrival = !s.visited.includes(s.location);
  if (arrival) {
    s.visited.push(s.location);
    if (state.log.length) gainXp(s, 15);
  }
  const meets = s.present.filter((n) => findCharacter(n, s.era) && !s.met.includes(n));
  s.met.push(...meets);
  s.log = [
    ...s.log,
    ...(actionText ? [{ role: "player", text: actionText }] : []),
    ...(arrival ? [{ role: "scene", kind: "arrival", loc: s.location }] : []),
    { role: "gm", text: narration },
    ...notes.map((text) => ({ role: "gm", text })),
    ...meets.map((name) => ({ role: "scene", kind: "meet", name })),
  ].slice(-MAX_LOG);
  return s;
}

// What a given character plausibly knows about the player: direct history, deeds toward them,
// deeds toward their faction-mates, and anything famous enough to be in the papers.
export function memoryOf(state, name) {
  const c = findCharacter(name, state.era);
  const lower = name.toLowerCase();
  const mates = c ? new Set(rosterFor(state.era).filter((x) => x.faction === c.faction).map((x) => x.name.toLowerCase())) : new Set();
  const personal = [];
  const toFaction = [];
  for (const d of state.deeds) {
    const targets = d.targets.map((t) => t.toLowerCase());
    if (targets.includes(lower)) personal.push(d);
    else if (targets.some((t) => mates.has(t))) toFaction.push(d);
  }
  return {
    relation: state.relations[name] || null,
    standing: c ? state.factions[c.faction] ?? 0 : null,
    personal: personal.slice(-5),
    toFaction: toFaction.slice(-4),
  };
}

// A Road Poneglyph is yours to take once you hold its island, or the crew of the one who kept it (Big Mom's
// treasury comes with the Big Mom Pirates). Settled by the game, so the story can't forget it.
export const canClaimPoneglyph = (s, id) => {
  const r = ROAD_PONEGLYPHS.find((x) => x.id === id);
  return !!r?.loc && !s.poneglyphs[id] && !s.poneglyphRubbings?.[id]
    && (controlOf(s, r.loc) === "own" || (!!r.keeper && (s.fleet || []).some((u) => u.from === r.keeper)));
};
export function claimPoneglyph(state, id) {
  if (!canClaimPoneglyph(state, id)) return { state, summary: "" };
  const s = structuredClone(state);
  const r = ROAD_PONEGLYPHS.find((x) => x.id === id);
  const read = hasPoneglyphReader(s);
  if (read) s.poneglyphs[id] = true; else s.poneglyphRubbings[id] = true;
  return { state: s, summary: `[ROAD PONEGLYPH — resolved by the game: ${r.name} is ${read ? "copied and READ" : "copied as a rubbing nobody aboard can read yet"}; don't list it in poneglyphs_obtained] With ${LOCATIONS[r.loc].name} in my hands, I claim ${r.name} and take a rubbing of it. Narrate it.` };
}
export const allPoneglyphs = (state) => Object.values(state.poneglyphs).every(Boolean);

// Where a canon character is now: moves recorded during play override the roster.
// Your captives are "captured" (held in your hold, wherever you sail), not back at their canon home.
export const whereOf = (state, c) => {
  const fate = state.fates?.[c.name]?.status;
  if (fate === "dead") return "deceased";
  if (state.crew?.some((m) => m.name === c.name)) return state.location;
  if (fate === "captured" || (state.whereabouts[c.name] === "captured" && fate !== "released")) return "captured";
  return state.whereabouts[c.name] === "captured" ? c.loc : state.whereabouts[c.name] || c.loc;
};

// Everyone you hold prisoner: captured in a fight, or saved by your doctor after you struck them down.
export const captives = (state) => [...new Set([
  ...Object.keys(state.fates || {}).filter((n) => state.fates[n]?.status === "captured"),
  ...Object.keys(state.whereabouts || {}).filter((n) => state.whereabouts[n] === "captured" && state.fates?.[n]?.status !== "released"),
])].filter((n) => state.whereabouts?.[n] !== "deceased" && !state.crew?.some((m) => m.name === n));

// Executing a captive is settled by the game, so the story can't forget it. A prepared fruit catches
// a Devil Fruit user's power, as with any death nearby.
export const executeCaptive = (state, name) => reincarnateFruit({
  ...state,
  player: { ...state.player, items: [...state.player.items] },
  deeds: [...state.deeds],
  fates: { ...state.fates, [name]: { ...state.fates?.[name], status: "dead", day: state.day, by: "execution" } },
  whereabouts: { ...state.whereabouts, [name]: "deceased" },
}, { name });

// A pirate's justice: execute one of your own subordinates. A unit they led passes to your first crewmate.
export function executeSubordinate(state, name) {
  const s = executeCaptive(state, name);
  return { ...s, fleet: s.fleet.map((u) => (u.leader === name ? { ...u, leader: s.crew[0]?.name || u.leader } : u)) };
}

// Let a captive go (ransomed, freed, handed over): no longer held, back where the story puts them. Mutates s.
function release(s, name) {
  s.fates[name] = { ...s.fates[name], status: "released", day: s.day };
  s.whereabouts[name] = s.location; // let go where you are; from here they make their own way
  delete s.persuade?.[name];
}
// What a captive fetches: half their bounty, or by strength for those with none (Marines, nobles).
export const ransomFor = (state, name) => { const c = findCharacter(name, state.era); return Math.max(Math.round((c?.bounty || 0) / 2), (c?.power ?? 20) * 1000000); };
// Ransom and release are settled by the game (the story only narrates them), so they always take.
export function ransomCaptive(state, name) {
  const s = structuredClone(state), amount = ransomFor(state, name);
  release(s, name);
  s.player.berries += amount;
  return { state: s, amount };
}
export function freeCaptive(state, name) { const s = structuredClone(state); release(s, name); return s; }

export const isWorldGov = (state) => WG_SIDE.has(state.allegiance.faction);

// Who rules an island now: story changes override the canon map. null = nobody.
export const controlOf = (state, loc) => (loc in (state.control || {}) ? state.control[loc] : CONTROL[loc] ?? null);

// Characters the story keeps reusing (4+ appearances in the last 40 scene slots).
export const overusedCast = (state) => {
  const n = {};
  for (const name of state.cast || []) n[name] = (n[name] || 0) + 1;
  return Object.keys(n).filter((k) => n[k] >= 4);
};

function spend(state, cost, what) {
  if (state.player.berries < cost) throw new Error(`You need ฿${cost.toLocaleString()} for ${what}.`);
  const s = structuredClone(state);
  s.player.berries -= cost;
  return s;
}

// A seastone keel hides a ship from Sea Kings: bought as an upgrade, built into every Navy ship, and every
// Government ship has one.
export const hasKeel = (s) => s.ship.upgrades.includes("seastone") || !!SHIPS.find((x) => x.id === s.ship.type)?.keel || isWorldGov(s);
export function buyShip(state, id) {
  const ship = SHIPS.find((x) => x.id === id);
  if (!ship || ship.id === state.ship.type) throw new Error("You already have that ship.");
  if (ship.gov && !isWorldGov(state)) throw new Error(`Only the Navy issues a ${ship.name}.`);
  if (ship.at && ship.at !== state.location) throw new Error(`${ship.name} can only be built at ${LOCATIONS[ship.at].name}.`);
  const s = spend(state, ship.cost, ship.name);
  s.ship = { ...s.ship, type: ship.id, hull: ship.hull, maxHull: ship.hull };
  s.log = [...s.log, { role: "gm", text: `_You trade up to a **${ship.name}**._` }];
  return s;
}

export function buyUpgrade(state, id) {
  const up = SHIP_UPGRADES.find((x) => x.id === id);
  if (!up || state.ship.upgrades.includes(id) || (id === "seastone" && hasKeel(state))) throw new Error("Already installed.");
  if (up.at && up.at !== state.location) throw new Error(`${up.name} is only available at ${LOCATIONS[up.at].name}.`);
  const s = spend(state, up.cost, up.name);
  s.ship.upgrades.push(id);
  s.log = [...s.log, { role: "gm", text: `_Installed **${up.name}** on your ship._` }];
  return s;
}

// Naming or renaming your ship is your call (Navy ships included), settled by the game, no turn needed.
export function renameShip(state, name) {
  const n = str(name, 60);
  if (!n) throw new Error("Give your ship a name.");
  return { ...state, ship: { ...state.ship, name: n }, log: [...state.log, { role: "gm", text: `_Your ship is now the **${n}**._` }] };
}

// Design the Jolly Roger part by part; the first change starts from the flag the crew already flies.
export const crewFlag = (s) => s.flag || flagFromSeed(s.crewName || s.player.name, s.flagSeed);
export const setFlag = (state, changes) => ({ ...state, flag: cleanFlag({ ...crewFlag(state), ...changes }) });

export function renameCrew(state, name) {
  const n = str(name, 60);
  if (!crewNameOk(n)) throw new Error("Give your crew a name.");
  return { ...state, crewName: n, log: [...state.log, { role: "gm", text: `_Your crew is now the **${n}**._` }] };
}

export const repairCost = (state) => (state.ship.maxHull - state.ship.hull) * 20000;
export function repairShip(state) {
  const s = spend(state, repairCost(state), "repairs");
  s.ship.hull = s.ship.maxHull;
  return s;
}

// The roles you can give: the standard ones, plus any the story has given a crewmate (a Vegapunk "Scientist"...).
export const crewRoles = (s) => [...new Set([...CREW_ROLES, ...s.crew.map((m) => m.role).filter(Boolean)])];
export function assignRole(state, name, role) {
  const s = structuredClone(state);
  const m = s.crew.find((c) => c.name === name);
  if (m && crewRoles(state).includes(role)) m.role = role;
  return s;
}

// Danger that follows the player: a high bounty draws Marines and hunters, grudges draw payback,
// and the rival shows up now and then. Returns a hint for the Game Master, or "".
// The game's own rival (made up at the start) is done for good once killed, captured or beaten twice.
// Returns "" while the rivalry is on, else why it ended.
export function rivalEnd(s) {
  if (!s.rival) return "none";
  const fate = Object.entries(s.fates || {}).find(([n]) => n.includes(s.rival.name))?.[1]?.status;
  if (fate === "dead" || fate === "captured") return fate;
  return (s.rival.beaten || 0) >= 2 ? "beaten twice and gave up the rivalry" : "";
}
export const rivalDone = (s) => !!rivalEnd(s);
// Government forces the player beat in the last 60 days (the Government learns from its losses).
export const wgLosses = (s) => s.deeds.filter((d) => d.kind === "defeated" && s.day - d.day <= 60
  && d.targets.some((t) => WG_SIDE.has(findCharacter(t, s.era)?.faction) || /\b(marine|admiral|vice admiral|cp\d|cipher)/i.test(t))).length;
export function pursuitEvent(state, rng = Math.random) {
  if (!rivalDone(state) && rng() < 0.05) {
    return `The player's rival ${state.rival.name} "${state.rival.epithet}" ${state.rival.seen ? "shows up again" : "appears for the first time"} — someone who keeps pace with the player's growth and wants to surpass them. Set rival_seen true.`;
  }
  // Payback from a faction you've hurt: at most every 3 weeks per faction. Cipher Pol and the
  // Government's other elites are busy with their own missions: they only come once you're a
  // world-level threat (฿1B+), at most every 2 months, and the GM is told to send Marines otherwise.
  const elite = new Set(["cp", "worldgov", "celestial", "knights"]);
  const last = state.lastPayback || {};
  const enemies = Object.entries(state.factions).filter(([f, v]) => v <= -40
    && (!elite.has(f) || state.player.bounty >= 1e9)
    && !(state.day - (last[f] ?? -999) < (elite.has(f) ? 60 : 21))).sort((a, b) => a[1] - b[1]);
  if (enemies.length && rng() < 0.06) {
    const f = enemies[0][0];
    state.lastPayback = { ...last, [f]: state.day };
    return `Agents of the ${FACTIONS[f].name} have tracked the player down seeking payback.`;
  }
  const b = state.player.bounty;
  // Rare: about 1 turn in 20 at 8M, 1 in 10 at 1B.
  const covered = state.fleet?.some((u) => u.org && u.order === "cover");
  if (!covered && !isWorldGov(state) && !isWarlord(state) && !wgTruce(state) && b > 0 && rng() < clamp(Math.log10(b) / 40 - 0.12, 0, 0.12)) {
    if (b < 50e6) return "Bounty hunters have recognized the player's wanted poster.";
    // The Government doesn't throw its people away: after losses it waits longer, never sends nameless
    // Marines at someone far beyond them, and saves its big names for when it can win.
    const wait = wgLosses(state) >= 3 ? 60 : 20;
    if (state.day - (state.lastWgSend ?? -999) < wait) return "";
    const me = powerOf(state.player);
    const force = me < 55 ? "A Marine patrol led by a Captain or Vice Admiral is closing in."
      : me < 80 || b < 1e9 ? "A Vice Admiral with an elite squad has been sent after the player — handpicked to have a real chance."
        : "An Admiral has been dispatched personally — the Government only risks one when it means to end things.";
    state.lastWgSend = state.day;
    return force;
  }
  if (isWorldGov(state) && rng() < 0.06) return "Pirates or criminals the player is assigned to hunt are spotted nearby.";
  return "";
}

// A world tick fires once a week of in-game time: news and canon characters on the move.
export const worldTickDue = (state) => state.day - state.lastWorldTick >= 7;

// ── Devil Fruits: one in twenty bodies can hold more than one fruit, like Blackbeard's. ──
// Rolled once at creation and never changes; hidden until the player survives a second fruit
// or a skilled doctor examines them.
export const MULTI_FRUIT_CHANCE = 0.05;
function rollMultiFruit() { return Math.random() < MULTI_FRUIT_CHANCE; }

// ── Conqueror's Haki: one in ten people (you, or a crewmate the series never gave it) is secretly born
// with it. Rolled once and hidden; it shows itself only when they're pushed: hard Haki training, or a
// fight that brings them to the brink. Anyone without it finds out once they've trained that far.
export const CONQUEROR_CHANCE = 0.1;
export function rollKingly() { return Math.random() < CONQUEROR_CHANCE; }
// Hard training: once Armament + Observation reach 5 levels, the truth comes out. Returns the news or "".
export function stirConqueror(m, name = "you") {
  if ((m.haki?.conqueror || 0) >= 1 || m.kingSeen || (m.haki?.armament || 0) + (m.haki?.observation || 0) < 5) return "";
  m.kingSeen = true;
  if (!m.kingly) return name === "you" ? "_You've pushed your Haki as far as training goes — and no king's will answers. You weren't born with Conqueror's Haki._" : `${name} trains to the limit, but no Conqueror's Haki stirs — they weren't born with it.`;
  m.haki.conqueror = 1;
  return name === "you" ? "_Deep in training, something wakes — a wave of will bursts out of you and the weak around you drop. **You have Conqueror's Haki!**_" : `Mid-training, ${name}'s will bursts out and everyone nearby staggers — ${name} has awakened **Conqueror's Haki**!`;
}

export const FRUIT_OUTCOME_TEXT = {
  survived: "_Your body convulses… and holds. Two powers now live inside you — just like Blackbeard. The world will never be the same._",
  died: "_The second fruit tears your body apart from the inside. Your journey ends here._",
};

// Eats a fruit (from items or the story). First fruit: you get it. More: special body = you gain it,
// normal body = you die. Returns the new state and "first" | "survived" | "died".
export function eatFruit(state, fruit) {
  const s = structuredClone(state);
  return { state: s, outcome: eatInto(s, fruit) };
}

// "already" = you have that fruit's power: it can't be eaten twice, so nothing happens (however it's spelled).
function eatInto(s, raw) {
  const p = s.player;
  const fruit = fruitId(raw);
  if ([p.fruit, ...p.extraFruits].some((f) => f && fruitId(f) === fruit)) return "already";
  p.items = p.items.filter((i) => !(isFruitItem(i) && fruitId(i) === fruit));
  if (!p.fruit) { p.fruit = fruit; return "first"; }
  const deed = (text, notoriety) => s.deeds.push({ day: s.day, text, kind: "other", targets: [], notoriety, location: s.location });
  if (p.multiFruit) {
    p.extraFruits.push(fruit);
    p.bodyKnown = true;
    deed(`Ate the ${fruit} on top of the ${p.fruit} and survived`, 3);
    return "survived";
  }
  p.hp = 0;
  s.pendingDeath = true;
  deed(`Died eating a second Devil Fruit, the ${fruit}`, 2);
  return "died";
}

export function fruitSummary(outcome, fruit) {
  return {
    first: `[DEVIL FRUIT — resolved by the game] I ate the ${fruit}. Narrate the awful taste and the first strange sign of its power. I can no longer swim.`,
    survived: `[DEVIL FRUIT — resolved by the game] I ate the ${fruit} even though I already had a Devil Fruit — and my body SURVIVED, like Blackbeard's. Narrate this shocking, world-changing moment and how witnesses react.`,
    died: `[DEVIL FRUIT — resolved by the game] I ate the ${fruit} even though I already had a Devil Fruit. My body could not hold two. Narrate my death with weight and set game_over true.`,
    already: `[DEVIL FRUIT — resolved by the game] I already have the ${fruit}'s power: one fruit can't be eaten twice, so nothing happens. Don't set devil_fruit.`,
  }[outcome];
}

// ── Loyalty: some people are slow to trust, some never fully will. ──
export function loyaltyRule(name, era = "present") {
  const c = findCharacter(name, era);
  return CHARACTER_LOYALTY[name] || (c && LOYALTY_RULES[c.faction]) || { rate: 1, cap: 100, note: "" };
}

function changeLoyalty(member, delta, era) {
  if (member.bonded) { member.loyalty = 100; return; }
  const { rate, cap } = loyaltyRule(member.name, era);
  member.loyalty = clamp(member.loyalty + (delta > 0 ? Math.round(delta * rate) : delta), 0, cap);
}

function bond(s, member) {
  if (member.bonded || loyaltyRule(member.name, s.era).cap < 100) return;
  member.bonded = true;
  member.loyalty = 100;
  s.deeds.push({ day: s.day, text: `${member.name} swore lifelong loyalty`, kind: "other", targets: [member.name], notoriety: 1, location: s.location });
}

// Models often reword quest titles ("Bram's Stolen Stash" → "Recover Bram's stolen stash"),
// so match loosely: exact, then ignoring case/punctuation, then one title containing the other.
const normTitle = (t) => String(t || "").toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
export function findActiveQuest(state, title) {
  const want = normTitle(title);
  if (!want) return null;
  const active = state.quests.filter((q) => q.status === "active");
  return active.find((q) => q.title === title)
    || active.find((q) => normTitle(q.title) === want)
    || active.filter((q) => normTitle(q.title).includes(want) || want.includes(normTitle(q.title)))
      .sort((a, b) => b.title.length - a.title.length)[0]
    || null;
}

// Marks a quest completed/failed and pays out the trust, deed and crew effects. Mutates s.
function settleQuest(s, q, status) {
  q.status = status;
  if (status === "completed") gainXp(s, 40);
  if (!q.giver) return;
  const done = status === "completed";
  const prev = s.relations[q.giver] || { attitude: 0, note: "", bond: "" };
  s.relations[q.giver] = { ...prev, attitude: clamp(prev.attitude + (done ? 15 : -10), -100, 100), note: `${done ? "Completed" : "Failed"} "${q.title}"` };
  s.deeds.push({ day: s.day, text: `${done ? "Completed" : "Failed"} ${q.giver}'s request: ${q.title}`, kind: done ? "helped" : "other", targets: [q.giver], notoriety: done ? 1 : 0, location: s.location });
  // A crewmate's personal quest is the strongest bond there is.
  const mate = s.crew.find((m) => m.name === q.giver);
  if (mate) {
    changeLoyalty(mate, done ? 25 : -15, s.era);
    if (done) bond(s, mate);
    mate.morale = clamp(mate.morale + (done ? 15 : -10), 0, 100);
  }
}

// For when the story finished a quest but the AI forgot to mark it.
export function completeQuest(state, title) {
  const s = structuredClone(state);
  const q = s.quests.find((x) => x.title === title && x.status === "active");
  if (q) settleQuest(s, q, "completed");
  return s;
}

// How one faction sees the player: general fame, plus what the player did to that faction's
// people, plus standing. Big Mom's family knows exactly who beat Cracker even if the world doesn't.
export function fameWith(state, factionId) {
  const members = new Set(rosterFor(state.era).filter((c) => c.faction === factionId).map((c) => c.name.toLowerCase()));
  const direct = state.deeds.filter((d) => d.targets.some((t) => members.has(t.toLowerCase())))
    .reduce((t, d) => t + (d.notoriety + 1) * 8, 0);
  const standing = state.factions[factionId] || 0;
  const score = Math.round(renownOf(state) + Math.min(60, direct) + Math.abs(standing) / 4);
  const [, label] = [...FAME_TIERS].reverse().find(([min]) => score >= min);
  const tone = standing >= 25 ? "admired" : standing <= -25 ? "hated" : "known";
  return { faction: factionId, score, label, tone, direct: direct > 0 };
}

// Factions with an opinion: anyone you've dealt with, plus the Marines once you're wanted.
export function factionFame(state) {
  const ids = new Set(Object.keys(state.factions).filter((id) => state.factions[id]));
  for (const d of state.deeds) for (const t of d.targets) { const c = findCharacter(t, state.era); if (c) ids.add(c.faction); }
  if (state.player.bounty > 0) ids.add("marines");
  return [...ids].filter((id) => FACTIONS[id]).map((id) => fameWith(state, id)).sort((a, b) => b.score - a.score);
}

// ── Recruiting is decided by dice, like fights. ──
// How tightly a crew holds its people (subtracted from the chance). Straw Hats and Red Hair almost
// never leave; Blackbeard's crew and small rookie crews leave easily.
export const COHESION = {
  strawhat: 95, redhair: 90, roger: 90, whitebeard: 75, heart: 80, kid: 75, kuja: 65, wano: 60, mink: 55,
  bigmom: 70, marines: 60, sword: 55, cp: 60, worldgov: 55, knights: 85, celestial: 90, revolutionary: 55,
  donquixote: 55, beasts: 40, blackbeard: 25, crossguild: 40, buggy: 25, baroque: 25, worstgen: 30,
  fishman: 40, elbaf: 45, alabasta: 50, drum: 35, skypiea: 35, dressrosa: 35, germa: 60, sunpirates: 45,
  vegapunk: 45, impeldown: 40, kamabakka: 35, thriller: 25, arlong: 30, krieg: 20, blackcat: 15, alvida: 20, baratie: 60, water7: 25, eastblue: 0, independent: 0,
};
// Your lovers: anyone whose bond with you is romantic, still alive. Just a record; it changes nothing.
const LOVE = /romance|romantic|lover|love|girlfriend|boyfriend|partner|spouse|wife|husband|beloved|fianc|sweetheart|darling/i;
export const lovers = (s) => Object.entries(s.relations || {}).filter(([n, r]) => LOVE.test(r?.bond || "")
  && s.fates?.[n]?.status !== "dead" && s.whereabouts?.[n] !== "deceased").map(([n, r]) => ({ name: n, ...r }));
const BOND_PULL = { nakama: 25, "sworn brother/sister": 25, friend: 15, romance: 15, student: 10, mentor: 5, rival: -10, "sworn enemy": -60, betrayed: -80 };
export const RECRUIT_COOLDOWN = 5;

// 0-95%: relationship + bond + fame, minus crew cohesion and how much stronger they are than you.
export function recruitChance(state, name) {
  const c = findCharacter(name, state.era);
  if (c && (c.loc === "deceased" || c.age === "child")) return 0;
  const rel = state.relations[name] || { attitude: 0, bond: "" };
  const cohesion = c ? COHESION[c.faction] ?? 30 : 0;
  const gap = c ? Math.max(0, c.power - powerOf(state.player)) : 0;
  const base = Math.round(20 + rel.attitude * 0.6 + (BOND_PULL[rel.bond] || 0) + fameOf(state).score / 4 - cohesion - gap + difficultyOf(state).odds + statMod(state.player.stats.charisma) * 3);
  return clamp(Math.max(0, base) + (persuasion(state, name)?.bonus || 0), 0, 95); // a crewmate's talks add on top, even for the most hostile
}

// A crewmate assigned to a captive talks them round a little each day: +3% a day, up to +45%.
// state.persuade = { captive: { by: crewmate, since: day } }; ignored once either has gone.
export function persuasion(state, name) {
  const p = state.persuade?.[name];
  if (!p || !state.crew.some((m) => m.name === p.by) || !captives(state).includes(name)) return null;
  return { by: p.by, since: p.since, bonus: Math.min(45, 3 * (state.day - p.since)) };
}
export function assignPersuader(state, captive, by) {
  const s = structuredClone(state);
  for (const [k, v] of Object.entries(s.persuade)) if (v.by === by) delete s.persuade[k]; // one captive per crewmate
  if (by) s.persuade[captive] = { by, since: s.day }; else delete s.persuade[captive];
  return s;
}

export const recruitWait = (state, name) => Math.max(0, (state.recruitTries[name] ?? -99) + RECRUIT_COOLDOWN - state.day);

// Rolls the recruit. Success: they leave their old crew for yours (and that crew resents it).
// Returns { state, outcome: "joined" | "refused" | "wait", chance, roll, from }.
export function attemptRecruit(state, name, rng = Math.random) {
  const chance = recruitChance(state, name);
  if (recruitWait(state, name) > 0) return { state, outcome: "wait", chance };
  const s = structuredClone(state);
  const c = findCharacter(name, s.era);
  const from = c && !["independent", "eastblue"].includes(c.faction) ? c.faction : null;
  const roll = Math.floor(rng() * 100);
  s.recruitTries[name] = s.day;
  if (roll >= chance) {
    const prev = s.relations[name] || { attitude: 0, note: "", bond: "" };
    s.relations[name] = { ...prev, attitude: clamp(prev.attitude - 5, -100, 100), note: "Turned down joining your crew" };
    return { state: s, outcome: "refused", chance, roll, from };
  }
  if (!s.crew.some((m) => m.name === name)) {
    absorbCrew(s, name);
    s.crew.push({ name, joined: s.day, role: "Crewmate", morale: 70, loyalty: Math.min(60, loyaltyRule(name, s.era).cap), story: "untold", bonded: false, bounty: Math.min(c?.bounty || 0, crewBountyCap(s)), ...crewStats(s, name) });
  }
  s.whereabouts[name] = s.location;
  if (from) {
    s.factions[from] = clamp((s.factions[from] || 0) - 15, -100, 100);
    s.deeds.push({ day: s.day, text: `Convinced ${name} to leave the ${FACTIONS[from]?.name || from} and join your crew`, kind: "recruited", targets: [name], notoriety: 2, location: s.location });
  }
  return { state: s, outcome: "joined", chance, roll, from };
}

export function recruitSummary({ outcome, chance, from }, name) {
  const old = from ? ` leaving the ${FACTIONS[from]?.name || from}` : "";
  return outcome === "joined"
    ? `[RECRUIT — decided by the game, ${chance}% chance: SUCCESS] I asked ${name} to join my crew and they said YES${old}. They are already in my crew (don't add crew_join). Narrate the moment in their voice${from ? ", what it costs them to leave, and how their old crew reacts" : ""}.`
    : `[RECRUIT — decided by the game, ${chance}% chance: REFUSED] I asked ${name} to join my crew and they said no — for now. Narrate their refusal in character with their real reason (loyalty to their crew, doubts about my strength or dream…) and hint at what might change their mind.`;
}

// Winning a captive over is rolled like recruiting. Refusing changes nothing: they stay in the hold.
// The tags in the summary ([WIN OVER … REFUSED]) keep applyResult from freeing them.
export function winOverCaptive(state, name, rng = Math.random) {
  const by = persuasion(state, name)?.by;
  const r = attemptRecruit(state, name, rng);
  if (r.outcome === "joined") release(r.state, name);
  const stays = `${name} stays my prisoner in the hold — don't list them in captives_released or character_moves.`;
  const summary = r.outcome === "joined"
    ? `[WIN OVER — decided by the game, ${r.chance}% chance: SUCCESS] My captive ${name} agrees to join my crew. They are no longer a prisoner and already in my crew (don't add crew_join). Narrate what changed their mind${by ? `, including ${by}'s days of talking with them` : ""}.`
    : r.outcome === "wait"
      ? `[WIN OVER — decided by the game: TOO SOON] I tried again to win over my captive ${name}, but they won't hear it yet (${recruitWait(state, name)} more days). ${stays} Narrate it briefly.`
      : `[WIN OVER — decided by the game, ${r.chance}% chance: REFUSED] I tried to win my captive ${name} over to my side and they refused. ${stays} Narrate the refusal in character.`;
  return { state: r.state, summary };
}

// ── Sea routes. Islands in the same sea are one leg apart; seas only meet at gateways: the Blues reach the Grand
// Line over Reverse Mountain (to Twin Cape) or across the Calm Belt; the New World is reached by diving from
// Sabaody to Fish-Man Island or across the Calm Belt.
// A gateway end is an island id or a whole sea.
const BLUES = ["east", "north", "west", "south"];
const GATES = [
  ...BLUES.map((sea) => ["reverse", sea]), ["reverse", "twincape"], ["skypiea", "jaya"],
  ["sabaody", "fishman"], ["sabaody", "maryGeoise"], ["fishman", "newworld"],
  ...[...BLUES, "paradise", "newworld"].map((sea) => ["calmbelt", sea]),
];
const fits = (id, end) => id === end || LOCATIONS[id].sea === end;
export const linked = (a, b) => a !== b && ((LOCATIONS[a].sea === LOCATIONS[b].sea && LOCATIONS[a].sea !== "redline")
  || GATES.some(([x, y]) => (fits(a, x) && fits(b, y)) || (fits(a, y) && fits(b, x))));
// One leg's days: chart distance (the chart wraps east-west around the Red Line); entering or leaving the New World
// or the Calm Belt adds days.
export function legDays(from, to) {
  const a = LOCATIONS[from];
  const b = LOCATIONS[to];
  const dx = Math.abs(a.x - b.x);
  const redLine = (a.sea === "newworld") !== (b.sea === "newworld") ? 4 : 0;
  const calm = a.sea !== b.sea && [a.sea, b.sea].includes("calmbelt") ? 6 : 0; // windless: you row past the Sea Kings
  return Math.max(1, Math.ceil(Math.hypot(Math.min(dx, 1000 - dx), a.y - b.y) / 70)) + redLine + calm;
}
// Fish-Man Island lies 10,000 m down: the legs to it from Sabaody or the New World are undersea, and a ship
// needs a Bubble Coating for them (fish-men and merfolk without a fruit just swim).
const undersea = (a, b) => [a, b].includes("fishman") && [a, b].some((id) => id === "sabaody" || LOCATIONS[id].sea === "newworld");
const canDive = (s) => s.ship.upgrades.includes("coating") || (["fishman", "merfolk"].includes(s.player.race) && !s.player.fruit);
// The quickest way from one island to another: the islands you pass, ending at `to` ([] if you're there).
// Given the player's state, it keeps to the surface (the Calm Belt) when their ship can't dive.
export function route(from, to, s = null) {
  if (!LOCATIONS[from] || !LOCATIONS[to] || from === to) return [];
  const ids = Object.keys(LOCATIONS);
  const dist = { [from]: 0 }, prev = {}, done = new Set();
  for (;;) {
    const u = ids.filter((i) => !done.has(i) && i in dist).sort((a, b) => dist[a] - dist[b])[0];
    if (!u || u === to) break;
    done.add(u);
    for (const v of ids) if (!done.has(v) && linked(u, v) && !(s && undersea(u, v) && !canDive(s)) && dist[u] + legDays(u, v) < (dist[v] ?? Infinity)) { dist[v] = dist[u] + legDays(u, v); prev[v] = u; }
  }
  const path = [];
  for (let at = to; at && at !== from; at = prev[at]) path.unshift(at);
  return path[0] && prev[path[0]] === from ? path : [to];
}
// The Grand Line: islands' magnetic fields scramble compasses, so you need a Log Pose, and it has to set on each
// island before you leave (an Eternal Pose doesn't). Without one you drift off course: twice as long.
const GRAND_LINE = new Set(["paradise", "newworld", "sky"]);
const hasLogPose = (s) => s.ship.upgrades.some((u) => u === "logpose" || u === "eternal") || s.player.items.includes("Eternal Pose");
const hasEternal = (s) => s.ship.upgrades.includes("eternal") || s.player.items.includes("Eternal Pose");
// Can you sail this one leg, and how long does it take? { ok, days, note }
export function sailLeg(s, from, to) {
  if (undersea(from, to) && !canDive(s)) {
    return { ok: false, days: 0, note: "_⛵ Fish-Man Island lies 10,000 meters underwater: your ship needs a **Bubble Coating** to sail there or back up (only Sabaody's coaters do it, in the Ship tab). Without one, go round by the Calm Belt._" };
  }
  let days = legDays(from, to);
  let note = "";
  if (GRAND_LINE.has(LOCATIONS[to].sea) && GRAND_LINE.has(LOCATIONS[from].sea)) {
    if (!hasLogPose(s)) { days *= 2; note = `_⛵ With no Log Pose, the Grand Line's magnetism threw your compass off: you drifted for ${days} days before finding ${LOCATIONS[to].name.split(" (")[0]}. Get a Log Pose (Ship tab)._`; }
    else if (!hasEternal(s)) days += 1; // waiting for the Log Pose to set
  }
  return { ok: true, days, note };
}

// The voyage under way: every island from where it started to where it's bound, and how far along you are.
// Off the planned course (a detour), it's replanned from here.
export function voyagePath(s) {
  if (!s.voyage) return null;
  const planned = LOCATIONS[s.voyage.from] ? [s.voyage.from, ...route(s.voyage.from, s.voyage.to, s)] : [];
  const path = planned.includes(s.location) ? planned : [s.location, ...route(s.location, s.voyage.to, s)];
  return { path, at: path.indexOf(s.location) };
}

// Setting a course is the game's call, not the narrator's: the next turn sails the first leg toward `to`
// whatever the story says (an arc on this island won't hold you back).
export function setCourse(state, to) {
  const s = structuredClone(state);
  s.voyage = { to, from: state.voyage?.to === to ? state.voyage.from : s.location, go: true };
  return s;
}

// The words for setting sail toward an island, so every "go there" button starts the same voyage
// (the game sails the first leg and Sail On does the rest). "" if you're already there.
export function sailOrder(s, to) {
  const way = route(s.location, to, s);
  if (!way.length) return "";
  const short = (id) => LOCATIONS[id].name.split(" (")[0];
  return way.length > 1
    ? `I set sail for ${LOCATIONS[way[0]].name}, the first leg of the voyage to ${LOCATIONS[to].name} (route: ${way.map(short).join(" → ")}).`
    : `I set sail for ${LOCATIONS[to].name}.`;
}

// What the route to an island needs that your ship doesn't have.
export function routeWarnings(s, to) {
  const way = [s.location, ...route(s.location, to, s)];
  const legs = way.slice(1).map((b, i) => [way[i], b]);
  const out = [];
  if (legs.some(([a, b]) => !sailLeg(s, a, b).ok)) out.push("Needs a Bubble Coating (only at Sabaody) to sail to or from Fish-Man Island");
  if (way.some((id) => LOCATIONS[id].sea === "calmbelt") && !hasKeel(s)) out.push("Calm Belt: Sea Kings hunt ships with no Seastone Keel");
  if (!hasLogPose(s) && legs.some(([a, b]) => GRAND_LINE.has(LOCATIONS[a].sea) && GRAND_LINE.has(LOCATIONS[b].sea))) out.push("No Log Pose: Grand Line voyages take twice as long");
  return out;
}

// A Vivre Card points toward its owner and burns down as their life does. "" if the item isn't one.
export function vivreCard(s, item) {
  const name = /^Vivre Card: (.+)$/.exec(item)?.[1];
  if (!name) return "";
  const fate = s.fates?.[name]?.status;
  if (fate === "dead") return "Burned away to ash: they're gone.";
  const where = whereOf(s, findCharacter(name, s.era) || { name });
  return `Creeps toward ${where === "captured" ? "a prison cell" : LOCATIONS[where]?.name.split(" (")[0] || "somewhere far away"}.${fate === "dying" ? " It's burning fast: they're dying!" : ""}`;
}
// The Government wants anyone who can read the Poneglyphs alive: their poster says ONLY ALIVE.
export const onlyAlive = (s) => !!(s.player.voice || s.player.poneglyphReader);

// Travel time between islands: the sum of every leg on the route.
export function travelDays(from, to, s = null) {
  if (!LOCATIONS[from] || !LOCATIONS[to] || from === to) return 0;
  let at = from;
  return route(from, to, s).reduce((sum, next) => { const d = legDays(at, next); at = next; return sum + d; }, 0);
}

// Puts a character on the way to an island; they arrive after the travel days. Mutates s.
export function sendOnTheWay(s, name, from, to) {
  const days = travelDays(from, to);
  s.enroute[name] = { to, arrive: s.day + days };
  return days;
}

// ── Crew bounties: never above the captain's. ──
export const crewBountyCap = (s) => (isWorldGov(s) ? 0 : Math.floor(s.player.bounty * 0.95));
// A crewmate's share of the captain's bounty: stronger members and those in the headlines get more.
export function crewShare(s, m) {
  const power = m.power ?? findCharacter(m.name, s.era)?.power ?? 20;
  const deeds = s.deeds.filter((d) => d.notoriety >= 2 && d.text.includes(m.name)).length;
  return clamp(0.05 + power / 200 + deeds * 0.05, 0.05, 0.9);
}

export const difficultyOf = (s) => DIFFICULTIES.find((d) => d.id === s?.difficulty) || DIFFICULTIES[1];

// ── Market ──
export const canShop = (s) => controlOf(s, s.location) !== null;
export function buyItem(state, id, qty = 1) {
  const item = SHOP.find((x) => x.id === id);
  const n = item?.slot || item?.instant ? 1 : clamp(Math.floor(num(qty)), 1, 99); // gear and feasts: one at a time
  if (!item) throw new Error("Unknown item.");
  if (!canShop(state)) throw new Error("There's no market on this island.");
  if (item.slot && (state.player.gear[item.slot] === id || state.player.items.includes(item.name))) throw new Error("You already have it.");
  let s = spend(state, item.cost * n, n > 1 ? `${n} × ${item.name}` : item.name);
  if (item.instant) for (const m of s.crew) m.morale = clamp(m.morale + 15, 0, 100);
  else for (let k = 0; k < n; k++) s.player.items.push(item.id === "map" ? newMap(s) : item.name);
  if (item.slot && !s.player.gear[item.slot]) s = equipItem(s, item.name); // first one of its kind: wear it
  s.log = [...s.log, { role: "gm", text: `_${item.instant ? `You throw a ${item.name.toLowerCase()} — the crew is in high spirits!` : `Bought: **${n > 1 ? `${n} × ` : ""}${item.name}**.`}_` }];
  return s;
}
// ── Inventory: p.items is a list of names (a repeat is another of the same); worn gear lives in
// p.gear (slot → id) instead. Catalog items do things; anything else is a story item.
export const itemDef = (name) => {
  const n = String(name || "").trim().toLowerCase();
  return SHOP.find((x) => x.name.toLowerCase() === n) || TREASURE.find((x) => x.name.toLowerCase() === n) || Object.values(LOOT).find((x) => x.name.toLowerCase() === n) || null;
};
// The AI fills an unnamed crew with "None", "N/A" or the schema's "string": that's not a name.
const crewNameOk = (v) => typeof v === "string" && !!v.trim() && !/^(none|n\/?a|null|undefined|unnamed|no name|not yet named|string|unknown|-+)$/i.test(v.trim());
export const gearDef = (id) => SHOP.find((x) => x.id === id) || Object.values(LOOT).find((x) => x.id === id) || null;
export const sellPrice = (name) => { const d = itemDef(name); return d ? d.value || Math.round(d.cost / 2) : 0; };

// A rival hunter got a rumored fruit. Only the Donquixote Family hunts fruits to sell them (see FRUIT_MOTIVES):
// theirs comes up at the next market auction. The World Government never sells: its fruits go into the vault at
// Egghead (Vegapunk's lab, where it studies them), which can be raided. Everyone else keeps theirs.
export const VAULT_AT = "egghead";
export function claimFruit(s, rumor) {
  s.news.push({ day: s.day, text: rumor.seeker ? `${rumor.seeker} has claimed the ${rumor.fruit}!` : `The trail of the ${rumor.fruit} has gone cold.` });
  const faction = rumor.seeker && findCharacter(rumor.seeker, s.era)?.faction;
  if (faction === "donquixote") {
    s.fruitsForSale = [...(s.fruitsForSale || []), { fruit: rumor.fruit, seller: "the Donquixote Family", from: rumor.seeker }];
    s.news.push({ day: s.day, text: `The Donquixote Family is selling the ${rumor.fruit} on the underworld market.` });
  } else if (WG_SIDE.has(faction)) {
    s.govVault = [...(s.govVault || []), rumor.fruit];
    s.news.push({ day: s.day, text: `The World Government has locked the ${rumor.fruit} away in its vault at ${LOCATIONS[VAULT_AT].name}.` });
  }
}

// ── Government promotions are automatic: total merit past the next rank's mark promotes you (each rank needs
// more: 25, 75, 150, ... merit). Seats aren't handed out: Admirals and the Fleet Admiral take theirs by beating
// the holder (see SEATS), and there's only one Commander-in-Chief.
const SEAT_RANKS = new Set(["Admiral", "Fleet Admiral", "Commander-in-Chief"]);
export const meritFor = (i) => 25 * i * (i + 1) / 2;
export function nextPromotion(s) {
  if (!isWorldGov(s)) return null;
  const ladder = RANKS[s.allegiance.faction] || [];
  const i = ladder.indexOf(s.allegiance.rank) + 1;
  return i < ladder.length && !SEAT_RANKS.has(ladder[i]) ? { rank: ladder[i], merit: meritFor(i) } : null;
}
// Promotes as far as the merit reaches. Returns the new rank, or "".
export function promoteByMerit(s) {
  let got = "";
  for (let next = nextPromotion(s); next && s.allegiance.merit >= next.merit; next = nextPromotion(s)) got = s.allegiance.rank = next.rank;
  if (got) s.deeds.push({ day: s.day, text: `Promoted to ${got}`, kind: "other", targets: [], notoriety: 1, location: s.location });
  return got;
}

// The Government hands fruits to its own (Lucci's, Spandam's sword's): someone on its side with a senior rank (the
// top half of their ladder) or power 60+ can ask for one from the vault, once a month, if it holds any.
export const favorWait = (s) => Math.max(0, (s.vaultFavorDay ?? -99) + 30 - s.day);
export function canAskFavor(s) {
  if (!isWorldGov(s) || !(s.govVault || []).length) return false;
  const ladder = RANKS[s.allegiance.faction] || [];
  const senior = ladder.length > 0 && ladder.indexOf(s.allegiance.rank) >= ladder.length / 2;
  return senior || powerOf(s.player) >= 60;
}
export function askVaultFruit(state, fruit) {
  if (!canAskFavor(state)) throw new Error("The Government won't hand you a fruit yet.");
  if (favorWait(state)) throw new Error(`You asked recently. Try again in ${favorWait(state)} days.`);
  const i = state.govVault.indexOf(fruit);
  if (i < 0) throw new Error("That fruit isn't in the vault.");
  const s = structuredClone(state);
  s.govVault.splice(i, 1);
  s.player.items.push(`Devil Fruit: ${fruit}`);
  s.vaultFavorDay = s.day;
  return { state: s, summary: `[GOVERNMENT FAVOR — resolved by the game] I asked my superiors for a Devil Fruit from the vault at ${LOCATIONS[VAULT_AT].name}, and they granted me the ${fruit}; it's in my items. Narrate how it's handed over and what's expected of me in return.` };
}

// Raiding the vault: one roll against its guards (Seraphim and CP0, Warlord-level and up), like the arena.
// Win: every fruit in it, and the Government's fury. Lose: badly hurt and still hunted. Once a week.
export const VAULT_GUARD = 85;
export const vaultWait = (s) => Math.max(0, (s.vaultRaidDay ?? -99) + 7 - s.day);
export const vaultChance = (s) => clamp(Math.round(50 + (powerOf(s.player) - VAULT_GUARD) * 4), 3, 95);
export const canRaidVault = (s) => s.location === VAULT_AT && (s.govVault || []).length > 0 && !isWorldGov(s);
export function raidVault(state, rng = Math.random) {
  if (!canRaidVault(state)) throw new Error("There's no Government vault to raid here.");
  if (vaultWait(state)) throw new Error(`The guards are on alert. Try again in ${vaultWait(state)} days.`);
  const s = structuredClone(state);
  const chance = vaultChance(s);
  const ok = rng() * 100 < chance;
  const angry = (n) => { for (const f of ["worldgov", "cp", "marines"]) s.factions[f] = clamp((s.factions[f] || 0) - n, -100, 100); };
  s.vaultRaidDay = s.day;
  let got = [];
  if (ok) {
    got = s.govVault;
    s.player.items.push(...got.map((f) => `Devil Fruit: ${f}`));
    s.govVault = [];
    s.player.hp = Math.max(1, s.player.hp - Math.round(s.player.maxHp * 0.3));
    angry(30);
    s.deeds.push({ day: s.day, text: `Raided the World Government's Devil Fruit vault at ${LOCATIONS[VAULT_AT].name}`, kind: "other", targets: [], notoriety: 4, location: s.location });
    gainXp(s, 150);
  } else {
    s.player.hp = Math.max(1, Math.round(s.player.maxHp * 0.2));
    angry(10);
  }
  return { state: s, ok, got, summary: `[VAULT RAID — resolved by the game] I raided the World Government's Devil Fruit vault at ${LOCATIONS[VAULT_AT].name} (${chance}% chance against its Seraphim and CP0 guards). ${ok ? `SUCCESS: I got away with ${got.join(", ")}, now in my items, though I'm hurt. The Government is furious and this is a crime against it (raise my bounty to match).` : "FAILED: the guards drove me off and I barely escaped, badly hurt; the fruits are still locked away."} Narrate the raid.` };
}

// ── Devil Fruit auctions on the underworld market. In canon a fruit sells for at least ฿100M; the tier sets the rest.
export const FRUIT_PRICE = { "S+": 3e9, S: 1.2e9, A: 500e6, B: 250e6, C: 150e6, D: 100e6, F: 100e6 };
export const fruitPrice = (fruit) => FRUIT_PRICE[fruitTier(fruit)] || FRUIT_PRICE.C;
const TIER_ORDER = ["S+", "S", "A", "B", "C", "D", "F"];
const M = (n) => Math.round(n / 1e6) * 1e6;
// Who bids: the canon fruit collectors (see FRUIT_MOTIVES), while their boss is alive and free in this era:
// [bidder, boss, how much they value fruits, the weakest tier they bother with]. CP0 only bids on dangerous fruits.
const FRUIT_BIDDERS = [
  ["the Blackbeard Pirates", "Marshall D. Teach", 1.3, "A"],
  ["the Big Mom Pirates", "Charlotte Linlin", 1.1, "C"],
  ["the Beasts Pirates", "Kaido", 1, "C"],
  ["the Donquixote Family", "Donquixote Doflamingo", 0.85, "D"], // brokers: they buy to sell on
  ["Caesar Clown", "Caesar Clown", 0.8, "F"],
  ["Germa 66", "Vinsmoke Judge", 0.8, "B"],
  ["CP0 (World Government)", null, 1.2, "A"],
];
const inBusiness = (s, boss) => !!findCharacter(boss, s.era) && !["dead", "dying", "captured"].includes(s.fates?.[boss]?.status) && !s.crew.some((m) => m.name === boss);
// The bidders for a fruit, each with the most they'll pay.
export function fruitBidders(s, fruit, rng = Math.random) {
  const tier = fruitTier(fruit) || "C";
  return FRUIT_BIDDERS.filter(([, boss, , min]) => TIER_ORDER.indexOf(tier) <= TIER_ORDER.indexOf(min) && (!boss || inBusiness(s, boss)))
    .map(([who, , want]) => ({ who, max: M(fruitPrice(fruit) * want * (0.75 + rng() * 0.5)) }));
}
const fmtB = (n) => `฿${n.toLocaleString()}`;
// Selling: the bidders outbid each other and the highest bid wins (a private collector pays 60% if nobody comes).
export function auctionFruit(state, item, rng = Math.random) {
  if (!canShop(state)) throw new Error("There's no market here to hold an auction.");
  const i = state.player.items.indexOf(item);
  if (i < 0 || !item.startsWith("Devil Fruit: ")) throw new Error("You don't have that fruit.");
  const fruit = item.slice("Devil Fruit: ".length);
  const bids = fruitBidders(state, fruit, rng).sort((a, b) => a.max - b.max);
  const top = bids.at(-1) || { who: "a private collector", max: M(fruitPrice(fruit) * 0.6) };
  const s = structuredClone(state);
  s.player.items.splice(i, 1);
  s.player.berries += top.max;
  const lines = bids.length ? bids.map((b) => `${b.who} bid ${fmtB(b.max)}`).join(", ") : "None of the fruit hunters came";
  return { state: s, bids, winner: top, summary: `[FRUIT AUCTION — resolved by the game] I auctioned the ${fruit}. ${lines}. ${top.who} won it for ${fmtB(top.max)}, already paid to me; the fruit is theirs now. Narrate the auction and who walks away with it.` };
}
// Buying: one fruit comes up each week at any market. One the Donquixote Family hunted down to sell opens 50%
// higher: they're the underworld's brokers.
export function fruitOnSale(s) {
  const week = Math.floor((s.day || 1) / 7);
  if (s.fruitAuctionWeek === week) return null; // this week's is gone
  // A fruit a broker caught comes up first.
  const caught = s.fruitsForSale?.[0];
  if (caught) return { week, fruit: caught.fruit, tier: fruitTier(caught.fruit) || "C", seller: caught.seller, price: M(fruitPrice(caught.fruit) * 1.5), step: M(fruitPrice(caught.fruit) * 0.1) };
  const taken = new Set([s.player.fruit, ...(s.player.extraFruits || []), ...s.player.items.map(fruitId), ...(s.fruitRumors || []).map((r) => r.fruit)]);
  const pool = RANDOM_FRUITS.filter((f) => !taken.has(f));
  if (!pool.length) return null;
  const n = [...`${s.player.name}-${week}`].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7) >>> 0;
  const fruit = pool[n % pool.length];
  const broker = inBusiness(s, "Donquixote Doflamingo") && !(s.beatenFoes || []).includes("Donquixote Doflamingo") && n % 2 === 0;
  return { week, fruit, tier: fruitTier(fruit) || "C", seller: broker ? "the Donquixote Family" : "a pirate crew that got lucky", price: M(fruitPrice(fruit) * (broker ? 1.5 : 1)), step: M(fruitPrice(fruit) * 0.1) };
}
export function startFruitAuction(state, rng = Math.random) {
  const offer = fruitOnSale(state);
  if (!offer || !canShop(state)) throw new Error("No Devil Fruit is up for auction here right now.");
  const s = structuredClone(state);
  // A broker selling the fruit doesn't bid on it.
  const rivals = fruitBidders(s, offer.fruit, rng).filter((r) => r.who !== offer.seller);
  s.auction = { ...offer, leader: null, rivals, log: [`${offer.seller[0].toUpperCase()}${offer.seller.slice(1)} opens the bidding on the ${offer.fruit} (${offer.tier} tier) at ${fmtB(offer.price)}.${rivals.length ? ` Bidding against you: ${rivals.map((r) => r.who).join(", ")}.` : ""}`] };
  return s;
}
// You bid (the opening price, or one step over the leader); the rival willing to pay most answers, until
// nobody tops you and the fruit is yours.
export function bidFruit(state) {
  const a = state.auction;
  if (!a || a.done) return state;
  const bid = a.leader ? a.price + a.step : a.price;
  if (state.player.berries < bid) throw new Error(`You need ${fmtB(bid)} to bid.`);
  const s = structuredClone(state);
  const au = s.auction;
  au.price = bid; au.leader = "you";
  au.log.push(`You bid ${fmtB(bid)}.`);
  for (const r of au.rivals) if (!r.out && r.max < bid + au.step) { r.out = true; au.log.push(`${r.who} drop out.`); }
  const rival = au.rivals.filter((r) => !r.out).sort((x, y) => y.max - x.max)[0];
  if (rival) {
    au.price = bid + au.step; au.leader = rival.who;
    au.log.push(`${rival.who} raise it to ${fmtB(au.price)}.`);
  } else {
    s.player.berries -= bid;
    s.player.items.push(`Devil Fruit: ${au.fruit}`);
    au.done = true; s.fruitAuctionWeek = au.week;
    s.fruitsForSale = (s.fruitsForSale || []).filter((f) => f.fruit !== au.fruit);
    au.log.push(`Nobody tops it — the ${au.fruit} is yours for ${fmtB(bid)}!`);
  }
  return s;
}
// Leave the auction. If a rival holds the top bid, the fruit goes to them.
export function leaveFruitAuction(state) {
  const s = structuredClone(state);
  if (s.auction && !s.auction.done && s.auction.leader && s.auction.leader !== "you") {
    s.fruitAuctionWeek = s.auction.week;
    s.fruitsForSale = (s.fruitsForSale || []).filter((f) => f.fruit !== s.auction.fruit);
  }
  s.auction = null;
  return s;
}
// Uses one consumable outside a fight (heal / crew morale). Returns { state, text }.
export function useItem(state, name) {
  const d = itemDef(name);
  if (!d || !(d.heal || d.morale) || !state.player.items.includes(d.name)) return { state, text: "" };
  const s = structuredClone(state);
  s.player.items.splice(s.player.items.indexOf(d.name), 1);
  if (d.heal) s.player.hp = Math.min(s.player.maxHp, s.player.hp + d.heal);
  if (d.morale) for (const m of s.crew) m.morale = clamp(m.morale + d.morale, 0, 100);
  return { state: s, text: d.heal ? `+${d.heal} HP` : `+${d.morale} crew morale` };
}
export function equipItem(state, name) {
  const d = itemDef(name);
  if (!d?.slot || !state.player.items.includes(d.name)) return state;
  const s = structuredClone(state);
  const p = s.player;
  p.items.splice(p.items.indexOf(d.name), 1);
  const old = gearDef(p.gear[d.slot]);
  if (old) p.items.push(old.name);
  p.gear[d.slot] = d.id;
  return s;
}
export function unequipItem(state, slot) {
  const old = gearDef(state.player.gear?.[slot]);
  if (!old) return state;
  const s = structuredClone(state);
  delete s.player.gear[slot];
  s.player.items.push(old.name);
  return s;
}
export function sellItem(state, name) {
  if (!canShop(state)) throw new Error("There's no market on this island.");
  const i = state.player.items.indexOf(name);
  if (i < 0 || !sellPrice(name)) throw new Error("Nobody here will buy that.");
  const s = structuredClone(state);
  s.player.items.splice(i, 1);
  s.player.berries += sellPrice(name);
  return s;
}
export function dropItem(state, name) {
  const i = state.player.items.indexOf(name);
  if (i < 0) return state;
  const s = structuredClone(state);
  s.player.items.splice(i, 1);
  return s;
}
// Gear bonuses used in combat (you or a crewmate). A smith's honing adds +5% damage per level.
export function gearBonus(holder, hone = {}) {
  const items = Object.values(holder.gear || {}).map(gearDef).filter(Boolean);
  return { dmg: items.reduce((t, x) => t + (x.dmg || 0) + 0.05 * (hone[x.id] || 0), 0), hit: items.reduce((t, x) => t + (x.hit || 0), 0), cuffs: items.some((x) => x.cuffs || x.id === "cuffs") };
}

// Crew gear: hand a weapon, dial or cuffs from your bag to a crewmate (their old one comes back).
export function giveGear(state, itemName, crewName) {
  const d = itemDef(itemName);
  const s = structuredClone(state);
  const m = s.crew.find((x) => x.name === crewName);
  const i = s.player.items.indexOf(d?.name);
  if (!d?.slot || !m || i < 0) return state;
  s.player.items.splice(i, 1);
  m.gear ||= {};
  const old = gearDef(m.gear[d.slot]);
  if (old) s.player.items.push(old.name);
  m.gear[d.slot] = d.id;
  return s;
}
export function takeGear(state, crewName, slot) {
  const s = structuredClone(state);
  const m = s.crew.find((x) => x.name === crewName);
  const old = gearDef(m?.gear?.[slot]);
  if (!old) return state;
  delete m.gear[slot];
  s.player.items.push(old.name);
  return s;
}

// The smith: hone a weapon (+5% damage a level, up to 5). Cost triples each level: 2M, 6M, 18M, 54M, 162M.
export const MAX_HONE = 5;
export const honeCost = (level) => 2000000 * 3 ** level;
export function honeWeapon(state, id) {
  const d = gearDef(id);
  if (!d || d.slot !== "weapon") throw new Error("Only weapons can be honed.");
  if (!canShop(state)) throw new Error("There's no smith on this island.");
  const lvl = state.hone?.[id] || 0;
  if (lvl >= MAX_HONE) throw new Error(`${d.name} is honed as far as it can go.`);
  const s = spend(state, honeCost(lvl), `honing ${d.name}`);
  s.hone = { ...(s.hone || {}), [id]: lvl + 1 };
  s.log = [...s.log, { role: "gm", text: `_The smith works through the night: **${d.name}** is now honed +${lvl + 1}._` }];
  return s;
}

// ── Den Den Mushi: call people who like you. A call for help sends them your way (travel time applies). ──
export const CALL_COOLDOWN = 7;
export function contacts(state) {
  return Object.entries(state.relations)
    .filter(([n, r]) => (r.attitude >= 40 || state.allies.includes(n)) && !state.crew.some((m) => m.name === n))
    .filter(([n]) => { const c = findCharacter(n, state.era); return !c || !["deceased", "captured"].includes(whereOf(state, c)); })
    .map(([n]) => n);
}
export const callWait = (state, name) => Math.max(0, (state.calls[name] ?? -99) + CALL_COOLDOWN - state.day);
export function callForHelp(state, name) {
  const s = structuredClone(state);
  s.calls[name] = s.day;
  const c = findCharacter(name, s.era);
  const from = c ? whereOf(s, c) : null;
  const days = LOCATIONS[from] && from !== s.location ? sendOnTheWay(s, name, from, s.location) : 0;
  return { state: s, days };
}

// ── Titles & seats ──
export const titlesOf = (s) => Object.entries(s.seats || {}).filter(([, list]) => list.includes(s.player.name)).map(([seat]) => seat);
export const isWarlord = (s) => (s.seats?.warlord || []).includes(s.player.name);
// The Government summons its Warlords only for the War of the Best (once a game); the call lasts this long.
export const WARLORD_CALL_DAYS = 14;
export const isEmperor = (s) => (s.seats?.emperor || []).includes(s.player.name);
// War with the World Government: the player beat one of its people in the last 30 days
// (since the last peace deal).
const lastWgStrike = (s) => Math.max(-Infinity, ...s.deeds.filter((d) => d.kind === "defeated" && d.day > num(s.wgPeaceDay)
  && d.targets.some((t) => WG_SIDE.has(findCharacter(t, s.era)?.faction))).map((d) => d.day));
export const atWarWithWG = (s) => s.day - lastWgStrike(s) <= 30;
// Peace talks open once a week has passed without a new strike.
export const peaceWait = (s) => Math.max(0, lastWgStrike(s) + 7 - s.day);
export function makePeace(state) {
  const s = structuredClone(state);
  if (!isEmperor(s) || !atWarWithWG(s) || peaceWait(s) > 0) return s;
  s.wgPeaceDay = s.day;
  s.news.push({ day: s.day, text: `TRUCE! THE WORLD GOVERNMENT AND EMPEROR ${s.player.name.toUpperCase()} END HOSTILITIES.` });
  return s;
}
// Weekly: islands you rule pay tribute; rival Emperors make moves against a player Emperor.
export function runEmperorWeek(s, rng = Math.random) {
  const lines = [], hints = [];
  const mine = territories(s);
  if (mine.length) {
    const t = mine.reduce((n, l) => n + tributeOf(s, l), 0);
    s.player.berries += t;
    lines.push(`Your ${mine.length} island${mine.length > 1 ? "s" : ""} paid ฿${t.toLocaleString()} in tribute.`);
  }
  // Tyranny breeds revolt: about 1 week in 10 for each island squeezed dry.
  for (const loc of mine) {
    if (ruleOf(s, loc) !== "tyrant" || rng() >= 0.1) continue;
    s.control[loc] = "revolutionary";
    delete s.rule[loc];
    s.news.push({ day: s.day, text: `REVOLT! THE PEOPLE OF ${LOCATIONS[loc].name.toUpperCase()} DRIVE OUT ${s.player.name.toUpperCase()}'S MEN, BACKED BY THE REVOLUTIONARY ARMY!` });
    hints.push(`REVOLT: the people of ${LOCATIONS[loc].name} rose up against the player's tyranny and drove out their men, backed by the Revolutionary Army (the game already changed control). Report it.`);
  }
  const rival = isEmperor(s) && rng() < 0.3 && s.seats.emperor.filter((n) => n !== s.player.name)[Math.floor(rng() * 3)];
  const c = rival && findCharacter(rival, s.era);
  if (c) {
    if (mine.length && rng() < 0.4 && FACTIONS[c.faction]) {
      const loc = mine[Math.floor(rng() * mine.length)];
      if (ruleOf(s, loc) === "protect" && rng() < 0.5) {
        hints.push(`RIVAL EMPEROR: ${rival}'s crew raided ${LOCATIONS[loc].name}, but its people, loyal to the player who protects them, drove them off. Report it.`);
        return { lines, hints };
      }
      s.control[loc] = c.faction;
      s.news.push({ day: s.day, text: `${rival.toUpperCase()}'S CREW SEIZES ${LOCATIONS[loc].name.toUpperCase()} FROM EMPEROR ${s.player.name.toUpperCase()}!` });
      hints.push(`RIVAL EMPEROR: ${rival}'s crew took ${LOCATIONS[loc].name} from the player (the game already changed control). Report it; the player can sail there to take it back.`);
    } else hints.push(`RIVAL EMPEROR: ${rival} reacts to the player's rise in a way true to them (${c.personality}) — a messenger, a demand, a show of force near the player's waters, or a visit. Keep it a move, not a full war.`);
  }
  return { lines, hints };
}
// Enough islands and strength and the world names you an Emperor beside the others, as it did Luffy after Wano.
export const EMPEROR_ISLANDS = 5, EMPEROR_POWER = 80;
export const emperorDue = (s) => !isEmperor(s) && !isWorldGov(s) && territories(s).length >= EMPEROR_ISLANDS && powerOf(s.player) >= EMPEROR_POWER;
// Returns a hint for the story. Mutates s.
export function crownEmperor(s) {
  s.seats.emperor.push(s.player.name);
  const nth = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh"][s.seats.emperor.length - 1] || "newest";
  raiseBounty(s, BOUNTY_SOFT, "Named an Emperor of the Sea");
  if (!s.allegiance.faction || s.allegiance.faction === "independent") s.allegiance = { ...s.allegiance, faction: "own", rank: "Captain" };
  s.news.push({ day: s.day, text: `THE ${nth.toUpperCase()} EMPEROR! ${s.player.name.toUpperCase()}, RULER OF ${territories(s).length} ISLANDS, NOW STANDS AMONG THE EMPERORS OF THE SEA!` });
  s.deeds.push({ day: s.day, text: `Named the ${nth} Emperor of the Sea`, kind: "other", targets: [], notoriety: 3, location: s.location });
  return `NEW EMPEROR: the World Economy News has named the player the ${nth} Emperor of the Sea, for their ${territories(s).length} islands and their strength (the game already gave the seat and the new poster). Show the world's reaction: the other Emperors, the Government, the crew.`;
}
// Emperors are a balancing power: the World Government leaves them alone unless at war.
export const wgTruce = (s) => isEmperor(s) && !atWarWithWG(s);

// ── Territory: islands you rule ("own") and how you rule each one. ──
export const RULE_STYLES = {
  protect: { label: "Protector", desc: "Your flag only, like Luffy: little income, but the people love you, fight off raiders and never revolt.", pay: 1e6 },
  tribute: { label: "Tribute", desc: "A fair tax for your protection.", pay: 5e6 },
  tyrant: { label: "Tyrant", desc: "Squeeze it dry: triple tribute, but the people fear and hate you and may revolt.", pay: 15e6 },
};
export const territories = (s) => Object.keys(LOCATIONS).filter((l) => controlOf(s, l) === "own");
// The Government side doesn't rule islands, it protects them: always Protector, and they pay nothing.
export const ruleOf = (s, loc) => (isWorldGov(s) ? "protect" : RULE_STYLES[s.rule?.[loc]] ? s.rule[loc] : "tribute");
export const tributeOf = (s, loc) => (isWorldGov(s) ? 0 : RULE_STYLES[ruleOf(s, loc)].pay * (isEmperor(s) ? 2 : 1));
export function setRule(state, loc, style) {
  if (controlOf(state, loc) !== "own" || !RULE_STYLES[style] || isWorldGov(state)) return state;
  return { ...state, rule: { ...state.rule, [loc]: style } };
}
export function releaseIsland(state, loc) {
  if (controlOf(state, loc) !== "own") return state;
  const s = structuredClone(state);
  s.control[loc] = "independent";
  if (s.rule) delete s.rule[loc];
  s.news.push({ day: s.day, text: `${s.player.name} gives up their claim to ${LOCATIONS[loc].name}; the island governs itself again.` });
  return s;
}
const emperorFactions = (s) => new Set(s.seats.emperor.filter((n) => n !== s.player.name).map((n) => findCharacter(n, s.era)?.faction).filter(Boolean));
// Beating whoever holds the island you're on takes it: the island arc's villain (liberation) or a strong
// member (power 50+) of the crew or group ruling it. Government islands, and an Emperor's lands (they fall
// only with the Emperor), don't change hands this way. Returns the island's name if taken. Mutates s.
// On the Government side, the island comes under the player's protection instead (no tribute).
export function claimIsland(s, foe) {
  const loc = s.location, f = controlOf(s, loc);
  if (!LOCATIONS[loc] || f === "own" || WG_MEMBERS.has(f) || emperorFactions(s).has(f)) return "";
  const c = findCharacter(foe, s.era);
  const villain = s.arc?.villain === foe && s.arc.location === loc;
  if (!villain && !(c && f && c.faction === f && c.power >= 50)) return "";
  s.control[loc] = "own";
  if (isWorldGov(s)) {
    s.rule = { ...s.rule, [loc]: "protect" };
    s.news.push({ day: s.day, text: `${LOCATIONS[loc].name.toUpperCase()} COMES UNDER THE PROTECTION OF ${s.player.name.toUpperCase()} OF THE ${(FACTIONS[s.allegiance.faction]?.name || "Marines").toUpperCase()} AFTER ${foe.toUpperCase()}'S DEFEAT!` });
    return LOCATIONS[loc].name;
  }
  becomeCaptain(s);
  s.news.push({ day: s.day, text: `${LOCATIONS[loc].name.toUpperCase()} NOW FLIES THE FLAG OF ${s.player.name.toUpperCase()} AFTER ${foe.toUpperCase()}'S DEFEAT!` });
  return LOCATIONS[loc].name;
}
// An Emperor falls only with their crew, like Kaido at Onigashima: first beat their two strongest commanders
// (power 70+; captured, dead or recruited ones count). Returns the commanders still standing.
const wasBeaten = (s, n) => (s.beatenFoes || []).includes(n) || !!s.fates?.[n] || s.crew.some((m) => m.name === n)
  || s.deeds.some((d) => d.kind === "defeated" && (d.targets || []).includes(n));
export function emperorGuard(s, name) {
  const c = findCharacter(name, s.era);
  if (!c) return [];
  return rosterFor(s.era).filter((x) => x.faction === c.faction && x.name !== name && x.power >= 70)
    .sort((a, b) => b.power - a.power).slice(0, 2).map((x) => x.name).filter((n) => !wasBeaten(s, n));
}

// After beating someone in a fight: take an Emperor's seat (pirates) or an Admiral's (Marines);
// a beaten Warlord loses their title. Returns the seats taken. Mutates s.
export function claimSeats(s, defeated) {
  const me = s.player.name;
  const marine = s.allegiance.faction === "marines";
  const pirate = !isWorldGov(s) && !isWarlord(s);
  const taken = [];
  const take = (seat) => {
    const list = s.seats[seat];
    const i = list.indexOf(defeated);
    if (i < 0 || list.includes(me)) return;
    list[i] = me;
    taken.push(seat);
  };
  if (pirate && !emperorGuard(s, defeated).length) take("emperor");
  if (marine) { take("fleetAdmiral"); if (!taken.length) take("admiral"); }
  const w = s.seats.warlord.indexOf(defeated);
  if (w >= 0) { s.seats.warlord.splice(w, 1); s.news.push({ day: s.day, text: `${defeated} stripped of the Warlord title after defeat!` }); }
  const canon = findCharacter(defeated, s.era);
  for (const seat of taken) {
    if (seat === "emperor") {
      raiseBounty(s, BOUNTY_SOFT, "Became an Emperor of the Sea"); // a new Emperor's poster: about ฿3B, like Luffy and Buggy
      // Their territory is yours now.
      if (canon) for (const loc of Object.keys(LOCATIONS)) if (controlOf(s, loc) === canon.faction) s.control[loc] = "own";
      if (!s.allegiance.faction || s.allegiance.faction === "independent") s.allegiance = { ...s.allegiance, faction: "own", rank: "Captain" };
      takeCrew(s, defeated); // and their crew, with every crew sworn under them
    }
    if (seat === "admiral" || seat === "fleetAdmiral") s.allegiance.rank = seat === "admiral" ? "Admiral" : "Fleet Admiral";
    const title = { emperor: "a new EMPEROR OF THE SEA", admiral: "the Navy's newest ADMIRAL", fleetAdmiral: "the new FLEET ADMIRAL" }[seat];
    s.news.push({ day: s.day, text: `${me.toUpperCase()} DEFEATS ${defeated.toUpperCase()} — ${title}!` });
    s.deeds.push({ day: s.day, text: `Defeated ${defeated} and took their place as ${title.replace(/^(a|the) /, "")}`, kind: "defeated", targets: [defeated], notoriety: 3, location: s.location });
  }
  return taken;
}

// The World Government courts strong pirates with a Warlord seat (only in eras that have them).
// Warlords still holding their seat: the dead and the captured have lost it.
const liveWarlords = (s) => s.seats.warlord.filter((n) => !["dead", "dying", "captured"].includes(s.fates?.[n]?.status) && !["deceased", "captured"].includes(s.whereabouts?.[n]));
// The Government only recruits when a seat is open (a Warlord fell, died, was captured or stripped).
export function warlordOfferDue(s, rng = Math.random) {
  if (!WARLORD_ERAS.has(s.era) || isWorldGov(s) || isWarlord(s) || s.warlordOffer || s.player.bounty < 100000000) return false;
  if (s.warlordRefused != null && s.day - s.warlordRefused < 60) return false; // they wait after a refusal
  if (liveWarlords(s).length >= 7) return false;
  return rng() < 0.25;
}
export function answerWarlordOffer(state, accept) {
  const s = structuredClone(state);
  answerOffer(s, accept);
  return s;
}
// Mutating version, also used when the player answers in their own words.
function answerOffer(s, accept) {
  s.warlordOffer = null;
  if (!accept) {
    s.warlordRefused = s.day;
    s.news.push({ day: s.day, text: `${s.player.name} turns down a seat among the Seven Warlords!` });
    return;
  }
  s.seats.warlord = liveWarlords(s).slice(0, 6); // you take an empty seat
  s.seats.warlord.push(s.player.name);
  s.news.push({ day: s.day, text: `${s.player.name.toUpperCase()} JOINS THE SEVEN WARLORDS OF THE SEA! Bounty frozen.` });
  s.deeds.push({ day: s.day, text: "Accepted a seat among the Seven Warlords of the Sea", kind: "allied", targets: [], notoriety: 3, location: s.location });
}
// Answering the Warlord offer by typing: it has to mention the offer and say yes or no.
const OFFER_WORDS = /warlord|offer|seat|title|government|envoy/i;
const REFUSE_WORDS = /\b(refuse|decline|reject|turn(ing)? (it|that|this|them|the offer|their offer)? ?down|no thanks|not interested|never)\b/i;
const ACCEPT_WORDS = /\b(accept|agree|i'?ll take|take the (seat|title|offer)|become a warlord|join the (seven )?warlords)\b/i;
function typedOfferAnswer(s, text) {
  if (!s.warlordOffer || !OFFER_WORDS.test(text)) return;
  if (REFUSE_WORDS.test(text)) answerOffer(s, false);
  else if (ACCEPT_WORDS.test(text)) answerOffer(s, true);
}

export const newCrewmate = (s, name, role = "") => ({ name, joined: s.day, role: role || "Crewmate", morale: 70, loyalty: Math.min(50, loyaltyRule(name, s.era).cap), story: "untold", bonded: false, bounty: Math.min(findCharacter(name, s.era)?.bounty || 0, crewBountyCap(s)), ...crewStats(s, name) });

// ── Treasure maps: "Treasure Map: <island>". Dig at that island for treasure worth its sea. ──
export const mapIsland = (item) => (String(item).match(/^Treasure Map: (.+)$/) || [])[1] || "";
export function newMap(s, rng = Math.random) {
  const isles = Object.keys(LOCATIONS).filter((id) => id !== "laughtale" && id !== s.location && id !== "maryGeoise");
  return `Treasure Map: ${LOCATIONS[isles[Math.floor(rng() * isles.length)]].name}`;
}
export function digTreasure(state, item, rng = Math.random) {
  const isle = mapIsland(item);
  if (!isle || !state.player.items.includes(item)) throw new Error("No such map.");
  if (LOCATIONS[state.location]?.name !== isle) throw new Error(`The X is on ${isle}. Sail there first.`);
  const s = structuredClone(state);
  s.player.items.splice(s.player.items.indexOf(item), 1);
  const [lo, hi] = seaFoes(s.location); // richer seas, richer hoards: East Blue ฿5-20M, New World ฿45-80M
  const berries = Math.round((lo + rng() * (hi - lo)) * 1000000);
  s.player.berries += berries;
  const extra = rng() < 0.25 ? TREASURE[Math.min(TREASURE.length - 1, Math.floor(rng() * TREASURE.length))].name : "";
  if (extra) s.player.items.push(extra);
  s.day += 1;
  return { state: s, summary: `[TREASURE — resolved by the game] Following my map, I dug at the X on ${isle} and found ฿${berries.toLocaleString()}${extra ? ` and a ${extra}` : ""}. Narrate the dig briefly (day_advance 0, the game already used the day).` };
}

// ── Davy Back Fight: three games against a pirate crew. Each game's winner takes one of the loser's crew. ──
export function davyBackFight(state, captain, rng = Math.random) {
  const cap = CAPTAINS[captain];
  if (!cap || !state.present.includes(captain)) throw new Error("Their captain has to be here to accept.");
  if (!state.crew.length) throw new Error("You need a crew to bet.");
  const s = structuredClone(state);
  const foe = findCharacter(captain, s.era);
  const theirs = () => rosterFor(s.era).filter((c) => c.faction === foe?.faction && c.name !== captain && whereOf(s, c) !== "deceased" && !s.crew.some((m) => m.name === c.name));
  const mine = [...s.crew].sort((a, b) => (b.power || 0) - (a.power || 0));
  const d20 = () => 1 + Math.floor(rng() * 20);
  const games = [
    ["Donut Race", d20() + statMod(s.player.stats.intellect) + (s.crew.some((m) => m.role === "Navigator") ? 4 : 0) + Math.floor((SHIPS.find((x) => x.id === s.ship.type)?.hull || 40) / 60), d20() + Math.floor(cap[2] / 8)],
    ["Groggy Ring", d20() + Math.round(((mine[0]?.power || 0) + (mine[1]?.power || 0)) / 10), d20() + Math.round(cap[2] / 5)],
    ["Combat", d20() + powerOf(s.player) / 5, d20() + (foe?.power || 30) / 5],
  ];
  const lines = [];
  for (const [game, a, b] of games) {
    if (a >= b) {
      const pick = theirs().sort((x, y) => y.power - x.power)[0];
      if (pick) { s.crew.push(newCrewmate(s, pick.name)); s.whereabouts[pick.name] = s.location; }
      lines.push(`${game}: won (${a} vs ${b})${pick ? ` — I take ${pick.name}` : " — they have nobody left to give"}`);
    } else {
      const lost = [...s.crew].filter((m) => !m.bonded).sort((x, y) => x.loyalty - y.loyalty)[0];
      if (lost) { s.crew = s.crew.filter((m) => m !== lost); s.whereabouts[lost.name] = s.location; }
      lines.push(`${game}: lost (${a} vs ${b})${lost ? ` — they take ${lost.name}` : " — every crewmate is bonded to me, so they take my flag's honor instead"}`);
    }
  }
  s.day += 1;
  return { state: s, lines, summary: `[DAVY BACK FIGHT — resolved by the game] I challenged ${captain}'s ${cap[0]} to a Davy Back Fight. ${lines.join(". ")}. Crewmates taken are bound by the rules of the game. Narrate the three games with spectacle (day_advance 0).` };
}

// ── The Corrida Colosseum (Dressrosa) or a Pirates Festival: three rounds of rising opponents. ──
export const arenaOpen = (s) => s.location === "dressrosa" || (s.bigEvent?.id === "festival" && s.bigEvent.phase !== "brewing");
export const arenaWait = (s) => Math.max(0, (s.arenaDay ?? -999) + 30 - s.day);
export function enterArena(state, rng = Math.random) {
  if (!arenaOpen(state)) throw new Error("There's no tournament here.");
  if (arenaWait(state)) throw new Error(`The next tournament is in ${arenaWait(state)} days.`);
  const s = structuredClone(state);
  const fee = 1000000;
  if (s.player.berries < fee) throw new Error("The entry fee is ฿1,000,000.");
  s.player.berries -= fee;
  s.arenaDay = s.day;
  const [, hi] = seaFoes(s.location);
  const me = powerOf(s.player);
  const lines = [];
  let won = 0;
  for (const foe of [hi - 10, hi, Math.min(100, hi + 10)]) {
    const chance = clamp(Math.round(50 + (me - foe) * 4), 3, 97);
    const ok = rng() * 100 < chance;
    s.player.hp = Math.max(1, s.player.hp - Math.round(s.player.maxHp * (ok ? 0.15 : 0.35)));
    lines.push(`Round ${won + 1} vs a power-${foe} fighter (${chance}%): ${ok ? "won" : "lost"}`);
    if (!ok) break;
    won += 1;
  }
  let prize = "";
  if (won === 3) {
    const taken = new Set([s.player.fruit, ...s.player.items]);
    const fruit = RANDOM_FRUITS.find((f) => !taken.has(f) && !taken.has(`Devil Fruit: ${f}`));
    if (s.location === "dressrosa" && fruit) { s.player.items.push(`Devil Fruit: ${fruit}`); prize = `the grand prize: the ${fruit}`; }
    else { s.player.berries += 50000000; prize = "the ฿50,000,000 purse"; }
    s.deeds.push({ day: s.day, text: `Won the ${s.location === "dressrosa" ? "Corrida Colosseum" : "Pirates Festival"} tournament`, kind: "other", targets: [], notoriety: 2, location: s.location });
  } else if (won) { s.player.berries += won * 5000000; prize = `฿${(won * 5000000).toLocaleString()} for the rounds won`; }
  if (won) gainXp(s, won * 60);
  s.day += 1;
  return { state: s, won, lines, summary: `[TOURNAMENT — resolved by the game] I entered the ${s.location === "dressrosa" ? "Corrida Colosseum" : "Pirates Festival tournament"}. ${lines.join(". ")}.${prize ? ` I won ${prize}.` : " I was knocked out of the tournament."} Narrate the bouts and the crowd (hp_change 0, day_advance 0).` };
}

// ── Two-year training: once per game, the crew splits up to train apart, then regroups. ──
export function twoYearTraining(state) {
  if (state.timeskipDone) throw new Error("You've already done your two years of training.");
  const s = structuredClone(state);
  s.timeskipDone = s.day;
  s.day += 730;
  const p = s.player;
  for (let i = 0; i < 4; i++) gainXp(s, xpToNext(p.level) - p.xp);
  for (const k of ["armament", "observation"]) p.haki[k] = Math.min(hakiCap(p.level), p.haki[k] + 1);
  if (p.haki.conqueror >= 1) p.haki.conqueror = Math.min(hakiCap(p.level), p.haki.conqueror + 1);
  const grew = s.crew.map((m) => {
    const before = m.power;
    m.power = Math.min(100, m.power + 12);
    for (const k of ["armament", "observation"]) if (m.power >= 40) m.haki[k] = Math.min(5, (m.haki[k] || 0) + 1);
    m.loyalty = Math.min(loyaltyRule(m.name, s.era).cap, m.loyalty + 10);
    return `${m.name} ${before}→${m.power}`;
  });
  s.missions = [];
  s.present = s.crew.map((m) => m.name);
  s.player.hp = p.maxHp;
  return { state: s, summary: `[TWO-YEAR TRAINING — resolved by the game] My crew split up and trained apart for two years, then regrouped as promised. I reached level ${p.level}; crew power: ${grew.join(", ") || "no crew"}. Two years have passed in the world: the GM should update what changed and how people react to how strong we've become. Narrate the reunion (day_advance 0).` };
}

// ── Crew growth: crewmates have their own power, Haki and style, and the captain can train them. ──
// Starting values come from canon; canon fighters at power 60+ already have Armament/Observation.
export function crewStats(s, name) {
  const c = findCharacter(name, s.era);
  const power = c?.power ?? 20;
  const ab = c?.abilities || "";
  const lvl = (re) => (re.test(ab) || power >= 60 ? clamp(Math.round(power / 20), 1, 5) : 0);
  return {
    power,
    haki: { armament: lvl(/Armament|all three Haki/i), observation: lvl(/Observation|all three Haki/i), conqueror: /Conqueror/i.test(ab) ? clamp(Math.round(power / 30), 1, 5) : 0 },
    training: { armament: 0, observation: 0 },
    style: "",
    kingly: rollKingly(),
  };
}

// One session per crewmate per day, taught by the best teacher aboard (you or a stronger crewmate).
// Strength: +2 power, up to the teacher's power + 10. Haki: only what someone aboard has, never past
// the teacher's level. Conqueror's can't be taught.
export function teacherFor(state, name, focus) {
  const p = state.player;
  const others = state.crew.filter((x) => x.name !== name);
  if (focus === "strength") {
    const best = others.sort((a, b) => b.power - a.power)[0];
    return best && best.power > powerOf(p) ? { name: best.name, level: best.power } : { name: "you", level: powerOf(p) };
  }
  const best = bestMentor(state, focus, name);
  return best && (best.haki?.[focus] || 0) > p.haki[focus] ? { name: best.name, level: best.haki[focus] } : { name: "you", level: p.haki[focus] };
}
// How far along a crewmate is compared with their teacher: below 75% training is easy (group
// sessions work); above it only focused one-on-one sessions help, and gains shrink near the top.
export function trainingBand(state, name, focus) {
  const m = state.crew.find((x) => x.name === name);
  const t = teacherFor(state, name, focus);
  const mine = focus === "strength" ? m.power : m.haki[focus];
  const ratio = t.level > 0 ? mine / t.level : 1;
  return ratio < 0.75 ? "easy" : ratio < 0.95 ? "hard" : "peak";
}
export function crewTrainBlock(state, name, focus, group = false) {
  const m = state.crew.find((x) => x.name === name);
  if (!m) return "Not in your crew.";
  if (isAway(state, name)) return "Away on a mission.";
  if (m.trainedDay === state.day) return "Already trained today.";
  if (group && TRAINABLE.has(focus) && trainingBand(state, name, focus) !== "easy" && !crewTrainBlock(state, name, focus)) return "Past 75% of their teacher: needs focused one-on-one training.";
  if (focus === "strength") return m.power >= teacherFor(state, name, focus).level + 10 ? "Nobody aboard can push them further yet." : "";
  if (!["armament", "observation"].includes(focus)) return "That can't be taught.";
  const t = teacherFor(state, name, focus);
  if (t.level < 1) return `Nobody aboard has ${focus} Haki to teach.`;
  if (m.haki[focus] >= t.level) return `They've caught up with the best ${focus} Haki aboard.`;
  return "";
}
export function trainCrew(state, name, focus) {
  const block = crewTrainBlock(state, name, focus);
  if (block) throw new Error(block);
  const s = structuredClone(state);
  return { state: s, result: trainOne(s, name, focus) };
}
// Hired sparring masters: a session costs 50,000 berries per point of the crewmate's power and gains more.
export const masterCost = (m) => 50000 * Math.max(10, m.power || 0);
// One session, mutating s. Returns the result line.
function trainOne(s, name, focus, master = false) {
  const m = s.crew.find((x) => x.name === name);
  m.trainedDay = s.day;
  m.morale = clamp(m.morale + 3, 0, 100);
  let result;
  const teacher = teacherFor(s, name, focus);
  const by = teacher.name === "you" ? "" : ` (taught by ${teacher.name})`;
  const band = trainingBand(s, name, focus);
  if (focus === "strength") {
    m.power = Math.min(teacher.level + 10, m.power + { easy: 4, hard: 2, peak: 1 }[band] + (m.bonded ? 1 : 0) + (master ? 2 : 0));
    result = `${name} grows stronger${by} (power ${m.power}${band === "peak" ? " — progress is slow at this level" : ""}).`;
  } else {
    m.training[focus] += (band === "easy" ? 40 : 20) + (master ? 20 : 0);
    if (m.training[focus] >= 100) { m.training[focus] = 0; m.haki[focus] += 1; result = `${name}'s ${focus} Haki reaches level ${m.haki[focus]}${by}!`; }
    else result = `${name} makes progress in ${focus} Haki${by} (${m.training[focus]}/100).`;
    const stir = stirConqueror(m, name);
    if (stir) result += ` ${stir}`;
  }
  return result;
}

// Trains the chosen crewmates every day until each reaches `target` (power, or Haki level) or can't
// go further, at most 60 days. With `master`, paid sparring masters join (see masterCost). Returns the
// new state and a report; the UI calls it to preview the days before committing.
const statOf = (m, focus) => (focus === "strength" ? m.power : m.haki?.[focus] || 0);
export function trainUntil(state, names, focus, target, master = false) {
  const s = structuredClone(state);
  const start = Object.fromEntries(names.map((n) => [n, statOf(s.crew.find((m) => m.name === n) || {}, focus)]));
  const stuck = {};
  let days = 0, cost = 0;
  while (days < 60) {
    const todo = names.filter((n) => !stuck[n] && s.crew.some((m) => m.name === n && statOf(m, focus) < target));
    if (!todo.length) break;
    let trained = 0;
    for (const n of todo) {
      const why = crewTrainBlock(s, n, focus);
      if (why) { stuck[n] = why; continue; }
      const m = s.crew.find((x) => x.name === n);
      const pay = master ? masterCost(m) : 0;
      if (s.player.berries < pay) { stuck[n] = "Out of money for the masters."; continue; }
      s.player.berries -= pay; cost += pay;
      trainOne(s, n, focus, master);
      trained++;
    }
    if (!trained) break;
    s.day += 1; days += 1;
  }
  const label = focus === "strength" ? "power" : `${focus} Haki`;
  const lines = names.map((n) => {
    const m = s.crew.find((x) => x.name === n);
    if (!m) return "";
    const now = statOf(m, focus);
    return `${n}: ${label} ${start[n]}→${now}${now >= target ? " ✓" : stuck[n] ? ` (stopped: ${stuck[n]})` : ""}`;
  }).filter(Boolean);
  const summary = `[CREW TRAINING — resolved by the game] Over ${days} day${days === 1 ? "" : "s"} I trained ${names.join(", ")} toward ${label} ${target}${master ? ` with hired sparring masters (${cost.toLocaleString()} berries)` : ""}. ${lines.join("; ")}. Narrate a short training montage true to each of them; the game already advanced the days (day_advance 0).`;
  return { state: s, days, cost, lines, reached: names.filter((n) => statOf(s.crew.find((m) => m.name === n) || {}, focus) >= target), summary };
}
export function setCrewStyle(state, name, style) {
  const s = structuredClone(state);
  const m = s.crew.find((x) => x.name === name);
  if (m && (style === "" || STYLES.some((x) => x.id === style))) m.style = style;
  return s;
}

// ── Poneglyphs, the Voice of All Things, Ancient Weapons ──
export const ROAD_LOCS = new Set(ROAD_PONEGLYPHS.map((r) => r.loc).filter(Boolean).concat(["alabasta", "skypiea"]));
export const hasPoneglyphReader = (s) => s.player.voice || s.player.poneglyphReader || s.crew.some((m) => PONEGLYPH_READERS.has(m.name))
  || (s.player.style === "archaeologist" && s.player.stats.intellect >= 16);

const WEAPON_STEPS = ["unknown", "rumored", "located", "claimed"];
function advanceWeapon(s, id, status) {
  const now = s.ancientWeapons?.[id];
  if (!now || !WEAPON_STEPS.includes(status) || WEAPON_STEPS.indexOf(status) <= WEAPON_STEPS.indexOf(now)) return;
  s.ancientWeapons[id] = status;
  const w = ANCIENT_WEAPONS.find((x) => x.id === id);
  if (status === "claimed") {
    s.factions.worldgov = clamp((s.factions.worldgov || 0) - 40, -100, 100);
    s.news.push({ day: s.day, text: `RUMORS: ${s.player.name} controls the Ancient Weapon ${w.name}! The World Government is on alert.` });
    s.deeds.push({ day: s.day, text: `Gained control of the Ancient Weapon ${w.name}`, kind: "other", targets: [], notoriety: 3, location: s.location });
  }
}

// ── Bounty from victories (pirates) / merit (Government side) ──
// Much weaker and unknown: nothing. Much weaker but famous: a little. Near your level: a decent raise.
// Much stronger or very famous (300M+): a big jump.
// Canon scale: Roger's ฿5,564,800,000 is the highest bounty ever; new Emperors get about ฿3B.
// Above ฿3B every raise is squeezed so the total approaches a ceiling: ฿6B, plus the bounties of
// the threats that merged with yours (like the Marines adding up Kaido and Big Mom's alliance).
const BOUNTY_SOFT = 3e9, BOUNTY_CEIL = 6e9;
// Captains whose crews joined your fleet and allies with big bounties: their threat is now yours.
export function mergedThreats(s) {
  const names = [...new Set([...(s.fleet || []).map((u) => u.from), ...(s.allies || [])])];
  return names.map((n) => findCharacter(n, s.era)).filter((c) => c && c.bounty >= 3e8).map((c) => ({ name: c.name, bounty: c.bounty }));
}
export const bountyCeiling = (s) => BOUNTY_CEIL + mergedThreats(s).reduce((n, t) => n + t.bounty, 0);
// Raise a bounty from cur toward target to. Only the part above ฿3B is squeezed, and only once:
// it eats into the room left under the ceiling, so a raise never lowers the bounty or stalls it.
export function squeezeBounty(cur, to, ceil = BOUNTY_CEIL) {
  if (to <= cur) return cur;
  if (to <= BOUNTY_SOFT) return to;
  const base = Math.max(cur, BOUNTY_SOFT);
  const extra = to - base;
  if (ceil <= base) return base;
  return base + (ceil - base) * (1 - Math.exp(-extra / (ceil - BOUNTY_SOFT)));
}
export const canonBounty = (x) => squeezeBounty(0, x);
// A bounty measures threat, not a sum of kills: beating someone worth more than you lifts you
// to about 70% of their bounty (Luffy 1.5B beat Kaido 4.6B → 3B); weaker foes add a little.
export function victoryBounty(s, foe, foePower, myPower, cur = s.player.bounty) {
  const fameB = findCharacter(foe, s.era)?.bounty || 0;
  const gap = foePower - myPower;
  const base = foePower * foePower * 8000; // power 30 ≈ 7M, 50 ≈ 20M, 80 ≈ 51M
  // Someone worth under a tenth of your bounty doesn't move it (a ฿1B pirate beating Mr. 1 at ฿75M).
  if (Math.max(fameB, base * 3) < cur * 0.1) return 0;
  if (gap <= -15) return Math.round(fameB * 0.05);
  return Math.round(Math.max(base + fameB * 0.15, fameB * 0.7 - cur));
}
// Defying or hindering the World Government (robbing, insulting, freeing its prisoners or slaves, saving
// people from it, sabotage...) is a crime with a price. Only the worst crime of a turn counts, and the
// bigger your bounty the less small crimes matter (canon: a billion-berry pirate isn't re-rated for
// a brawl with Marines):
//   local (1): ฿5M, nothing once you're past ฿100M
//   in the papers (2): ฿30M, fading to nothing at ฿1B
//   world-shaking (3, an Enies Lobby): ฿120M + 5% of your bounty, at most once every 10 days
// Defeats are left out: winning a fight already pays.
const CRIME_BASE = [0, 5e6, 3e7, 1.2e8];
const CRIME_FADE = [0, 1e8, 1e9, Infinity];
const WG_WORDS = /\b(marines?|navy|world government|government|celestial dragons?|tenryuubito|cipher pol|cp-?\d+|impel down|enies lobby|mary geoise|marineford|admirals?|vice[- ]admirals?|five elders|gorosei|holy knights?|god's knights?|pacifistas?|seraphim)\b/i;
const NOT_CRIMES = new Set(["defeated", "lost_to", "spared", "helped", "allied", "trained_with", "recruited"]);
export function crimeBounty(s, deeds) {
  const b = s.player.bounty;
  let best = { add: 0, why: "", big: false };
  for (const d of Array.isArray(deeds) ? deeds : []) {
    const text = str(d?.text, 200);
    let n = clamp(Math.round(num(d?.notoriety)), 0, 3);
    if (!text || !n || NOT_CRIMES.has(d.kind)) continue;
    const vsWG = WG_WORDS.test(text) || strList(d.targets).some((t) => WG_SIDE.has(findCharacter(t, s.era)?.faction));
    if (!vsWG) continue;
    if (n === 3 && s.lastBigCrime != null && s.day - s.lastBigCrime < 10) n = 2; // one Enies Lobby at a time
    const add = Math.round(CRIME_BASE[n] * clamp(1 - b / CRIME_FADE[n], 0, 1) + (n === 3 ? b * 0.05 : 0));
    if (add > best.add) best = { add, why: text.slice(0, 90), big: n === 3 };
  }
  return best;
}
const logBounty = (s, from, to, why) => { s.bountyLog = [...(s.bountyLog || []), { day: s.day, from, to, why: String(why || "").slice(0, 90) }].slice(-12); };
// The Government re-rates a pirate at most every BOUNTY_GAP days: raises in between wait for the next
// poster (the figure it's holding is govBounty). A new poster takes BOUNTY_NEWS_DAYS to be widely known,
// sooner for anyone who reads the newspaper.
export const BOUNTY_GAP = 14, BOUNTY_NEWS_DAYS = 7;
export const govBounty = (s) => Math.max(s.player.bounty, s.bountyPending?.to || 0);
function setBounty(s, next, why) {
  const p = s.player;
  if (s.bountyDay != null && s.day - s.bountyDay < BOUNTY_GAP) {
    s.bountyPending = { to: Math.max(next, s.bountyPending?.to || 0), why: String(why || "").slice(0, 90) };
    return;
  }
  logBounty(s, p.bounty, next, why);
  s.bountyJump = { from: p.bounty, to: next, day: s.day, told: false, seen: false };
  s.bountyNews = { from: p.bounty, day: s.day };
  p.bounty = next;
  s.bountyDay = s.day;
  s.bountyPending = null;
  for (const m of s.crew) m.bounty = Math.min(Math.max(m.bounty, Math.round(next * crewShare(s, m))), crewBountyCap(s));
}
export function issuePendingBounty(s) {
  if (s.bountyPending && s.day - (s.bountyDay ?? -Infinity) >= BOUNTY_GAP) setBounty(s, s.bountyPending.to, s.bountyPending.why);
}
// `to` is relative to the poster's figure (callers pass bounty + add); raises waiting for a poster stack on top.
export function raiseBounty(s, to, why = "") {
  const cur = govBounty(s);
  const next = Math.round(squeezeBounty(cur, to + cur - s.player.bounty, bountyCeiling(s)) / 1000) * 1000;
  if (next <= cur) return 0;
  setBounty(s, next, why);
  return next - cur;
}
export function awardVictory(s, foe, foePower, myPower) {
  s.beatenFoes = [...new Set([...(s.beatenFoes || []), foe])].slice(-200);
  if (s.rival && foe.includes(s.rival.name)) s.rival.beaten = (s.rival.beaten || 0) + 1;
  if (isWorldGov(s)) {
    // The Government keeps a quiet record of what you'd be worth; it goes public if you ever leave.
    const add = victoryBounty(s, foe, foePower, myPower, s.hiddenBounty);
    if (add > 0) s.hiddenBounty = Math.round(squeezeBounty(s.hiddenBounty, s.hiddenBounty + add, bountyCeiling(s)) / 1000) * 1000;
    const merit = Math.round(foePower / 5) + (findCharacter(foe, s.era) ? 5 : 0); s.allegiance.merit += merit; return { merit };
  }
  if (isWarlord(s)) return {};
  const add = victoryBounty(s, foe, foePower, myPower);
  // Report what was really added (near the ceiling a win adds less than its face value).
  return { bounty: add > 0 ? raiseBounty(s, s.player.bounty + add, `Defeated ${foe}`) : 0 };
}

// ── Fleet: crews of captains who joined you. Each unit has a leader and standing orders. ──
const becomeCaptain = (s) => { if (s.allegiance.faction === "independent") s.allegiance = { ...s.allegiance, faction: "own", rank: "Captain" }; };
export function absorbCrew(s, captain) {
  becomeCaptain(s); // a crew makes you its captain
  const c = CAPTAINS[captain];
  if (!c || s.fleet.some((u) => u.from === captain)) return;
  s.fleet.push({ id: `${captain}-${s.day}`, name: c[0], from: captain, leader: captain, size: c[1], power: c[2], order: "standby" });
  s.news.push({ day: s.day, text: `The ${c[0]} join ${s.player.name}'s fleet under ${captain}!` });
}
// Beat a captain (knocked out, captured or killed) and their crew can be cowed into your fleet.
const BEATEN = new Set(["knocked out", "captured", "dead", "dying"]);
export const canIntimidate = (s, name) => !!(CAPTAINS[name] || ORGS[name]) && BEATEN.has(s.fates?.[name]?.status) && !isWorldGov(s)
  && !WG_SIDE.has(findCharacter(name, s.era)?.faction)
  && !s.fleet.some((u) => u.from === name) && !s.crew.some((m) => m.name === name);
// A boss's people who'd stand with them here: same crew or organization, on this island, able to fight,
// strongest first. Fighting a crew's leader brings them all into the battle plan.
const LONERS = new Set(["independent", "civilian", "eastblue", ""]); // "East Blue folk" are villagers and loners, not a crew
// Someone's crew: their named crew if they have one, else their faction, where a kingdom's own fighters
// (Neptune's army, Riku's Dressrosa) don't include the pirate crews that share it.
const IN_NAMED_CREW = new Set(Object.values(CREW_MEMBERS).flat());
function crewRoster(s, boss) {
  const named = CREW_MEMBERS[boss.name];
  if (named) {
    const crewName = (CAPTAINS[boss.name] || ORGS[boss.name])?.[0];
    const own = Object.keys(FACTIONS).find((f) => FACTIONS[f].name === crewName); // Buggy Pirates, Baroque Works, Sun Pirates
    return rosterFor(s.era).filter((c) => named.includes(c.name) && (c.faction === boss.faction || c.faction === own));
  }
  const kingdom = /Kingdom|City/.test(FACTIONS[boss.faction]?.type || "");
  return rosterFor(s.era).filter((c) => c.faction === boss.faction && (c.name === boss.name || !kingdom || !IN_NAMED_CREW.has(c.name)));
}
export function crewOf(s, name) {
  const boss = findCharacter(name, s.era);
  if (!boss || NOT_A_CREW.has(boss.faction)) return [];
  const friends = new Set([...allAllies(s), ...subordinates(s)]);
  return crewRoster(s, boss).filter((c) => c.name !== name && c.power >= 10
    && whereOf(s, c) === s.location && !["dead", "dying", "captured"].includes(s.fates?.[c.name]?.status)
    && !s.crew.some((m) => m.name === c.name) && !friends.has(c.name))
    .sort((a, b) => b.power - a.power).slice(0, 8).map((c) => ({ name: c.name, power: c.power }));
}

// A fleet unit's officers: the living members of its captain's crew (Big Mom Pirates → Katakuri, Smoothie…),
// spared ones included. They answer to the player without being crewmates. Loose groups like the Worst
// Generation aren't one crew, so they bring no one else.
const NOT_A_CREW = new Set([...LONERS, "worstgen", "sword"]);
export const isCrew = (faction) => !!faction && !NOT_A_CREW.has(faction);
export function fleetOfficers(s, u) {
  const boss = findCharacter(u.from, s.era);
  if (!boss) return [];
  const crew = !CREW_MEMBERS[boss.name] && (NOT_A_CREW.has(boss.faction) || WG_SIDE.has(boss.faction)) ? [boss] : crewRoster(s, boss); // a loose group's captain still serves
  // Anyone who escaped you (swearing revenge) doesn't serve you, even the captain whose crew you took.
  return crew.filter((c) => c.name !== s.player.name && !s.crew.some((m) => m.name === c.name)
    && !["dead", "dying", "captured", "escaped"].includes(s.fates?.[c.name]?.status) && !["deceased", "captured"].includes(s.whereabouts?.[c.name]))
    .sort((a, b) => b.power - a.power).map((c) => c.name);
}
// The crew someone leads: if they're its strongest member (Kaido, Big Mom, Shanks…), its living members.
// Loose groups and the Government side have no leader to ally with.
export function crewLed(s, name) {
  const c = findCharacter(name, s.era);
  if (!c || NOT_A_CREW.has(c.faction) || WG_SIDE.has(c.faction)) return [];
  const crew = crewRoster(s, c);
  if (crew.some((x) => x.power > c.power)) return [];
  return crew.filter((x) => x.name !== name && x.name !== s.player.name && !s.crew.some((m) => m.name === x.name)
    && !["dead", "dying", "captured"].includes(s.fates?.[x.name]?.status) && !["deceased", "captured"].includes(s.whereabouts?.[x.name]))
    .sort((a, b) => b.power - a.power).map((x) => x.name);
}
// Ally with a crew's leader and the whole crew is allied, whatever each member thinks of you.
export const alliedCrews = (s) => (s.allies || []).map((n) => ({ leader: n, faction: findCharacter(n, s.era)?.faction, members: crewLed(s, n) })).filter((x) => x.members.length);
export const allAllies = (s) => [...new Set([...(s.allies || []), ...alliedCrews(s).flatMap((x) => x.members)])];
// The fleet unit someone serves in, if any.
export const subordinateOf = (s, name) => (s.fleet || []).find((u) => fleetOfficers(s, u).includes(name));
export const subordinates = (s) => [...new Set((s.fleet || []).flatMap((u) => fleetOfficers(s, u)))];

// ── An Emperor's hierarchy (like Kaido's All-Stars and Tobi Roppo): ranks top to bottom, the player above all.
// Anyone in the crew or a subordinate can hold one rank. ──
export const MAX_RANKS = 8;
export const rankable = (s) => [...s.crew.map((m) => m.name), ...subordinates(s).filter((n) => !s.crew.some((m) => m.name === n))];
// Ranks with only the people who can still hold them (the dead, captured or departed drop out), each in one rank.
export const hierarchyOf = (s) => {
  const ok = new Set(rankable(s)), seen = new Set();
  return (s.hierarchy || []).map((r) => ({ ...r, members: r.members.filter((n) => ok.has(n) && !seen.has(n) && seen.add(n)) }));
};
// A crewmate's or officer's power, and the day they started serving you (an officer: the day their crew joined your fleet).
export const memberPower = (s, n) => s.crew.find((m) => m.name === n)?.power ?? findCharacter(n, s.era)?.power ?? 0;
const servedSince = (s, n) => s.crew.find((m) => m.name === n)?.joined ?? (Number(subordinateOf(s, n)?.id.split("-").pop()) || s.day);
export const AUTO_RANK = [["power", "Power"], ["time", "Time served"], ["loyalty", "Loyalty"]];
// Fill the ranks automatically, best first: the top rank smallest and each one below larger, like a pyramid.
export function autoHierarchy(state, by) {
  const ranks = state.hierarchy || [];
  const score = { power: (n) => memberPower(state, n), time: (n) => -servedSince(state, n),
    loyalty: (n) => state.crew.find((m) => m.name === n)?.loyalty ?? state.relations?.[n]?.attitude ?? 0 }[by];
  if (!ranks.length || !score) return state;
  const people = [...rankable(state)].sort((a, b) => score(b) - score(a));
  const R = ranks.length, total = (R * (R + 1)) / 2;
  let at = 0;
  return { ...state, hierarchy: ranks.map((r, i) => {
    const size = i === R - 1 ? people.length - at : Math.min(people.length - at, Math.max(1, Math.round((people.length * (i + 1)) / total)));
    const members = people.slice(at, at + size);
    at += size;
    return { ...r, members };
  }) };
}
export function addRank(state, name) {
  const title = String(name || "").trim().slice(0, 30);
  const ranks = state.hierarchy || [];
  if (!title || ranks.length >= MAX_RANKS || ranks.some((r) => r.name.toLowerCase() === title.toLowerCase())) return state;
  return { ...state, hierarchy: [...ranks, { id: `r${1 + Math.max(0, ...ranks.map((r) => Number(r.id.slice(1)) || 0))}`, name: title, members: [] }] };
}
export function renameRank(state, id, name) {
  const title = String(name || "").trim().slice(0, 30);
  const ranks = state.hierarchy || [];
  if (!title || ranks.some((r) => r.id !== id && r.name.toLowerCase() === title.toLowerCase())) return state;
  return { ...state, hierarchy: ranks.map((r) => (r.id === id ? { ...r, name: title } : r)) };
}
export const removeRank = (state, id) => ({ ...state, hierarchy: (state.hierarchy || []).filter((r) => r.id !== id) });
export function moveRank(state, id, dir) {
  const ranks = [...(state.hierarchy || [])];
  const i = ranks.findIndex((r) => r.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= ranks.length) return state;
  [ranks[i], ranks[j]] = [ranks[j], ranks[i]];
  return { ...state, hierarchy: ranks };
}
// Put someone in a rank (one rank each), or take them out with rankId null.
export function assignRank(state, person, rankId) {
  if (rankId && !rankable(state).includes(person)) return state;
  return { ...state, hierarchy: (state.hierarchy || []).map((r) => ({ ...r, members: r.id === rankId ? [...r.members.filter((n) => n !== person), person] : r.members.filter((n) => n !== person) })) };
}

// What became of someone from a crew you've fought, as far as you know.
function memberStatus(s, n, subs, held) {
  const f = s.fates?.[n];
  if (s.crew.some((m) => m.name === n)) return "crewmate";
  if (f?.status === "dead") return f.by === "execution" ? "executed" : "killed";
  if (f?.status === "dying") return "dying";
  if (s.whereabouts?.[n] === "deceased") return "dead";
  if (held.has(n)) return "captive";
  if (subs.has(n)) return "subordinate";
  if (f?.status === "knocked out") return "spared";
  if (f?.status === "released" || f?.status === "escaped") return f.status;
  return (s.beatenFoes || []).includes(n) ? "beaten" : "active";
}
// Every crew you've beaten, captured or killed someone from, member by member, strongest first.
export function crewStates(s) {
  const held = new Set(captives(s)), subs = new Set(subordinates(s));
  const met = [...Object.keys(s.fates || {}), ...(s.beatenFoes || []), ...held];
  const factions = [...new Set(met.map((n) => findCharacter(n, s.era)?.faction))].filter((f) => f && FACTIONS[f] && !LONERS.has(f));
  return factions.map((f) => ({
    faction: f, name: FACTIONS[f].name,
    inFleet: (s.fleet || []).some((u) => findCharacter(u.from, s.era)?.faction === f),
    members: rosterFor(s.era).filter((c) => c.faction === f && c.name !== s.player.name).sort((a, b) => b.power - a.power)
      .map((c) => ({ name: c.name, status: memberStatus(s, c.name, subs, held) })),
  }));
}
// With auto take-over on, beating a captain or boss takes their crew at once. Returns the names taken.
export function autoTakeOver(s, names) {
  if (!s.autoTakeOver) return [];
  const taken = names.filter((n) => canIntimidate(s, n));
  for (const n of taken) { becomeCaptain(s); takeCrew(s, n); }
  return taken;
}

// Everyone beaten whose crew or organization you can take — dead bosses included (they're gone from scenes).
export const takeOverable = (s) => Object.keys(s.fates || {}).filter((n) => canIntimidate(s, n));
export const takeOverLabel = (name) => (ORGS[name] ? `Take Over the ${ORGS[name][0]}` : `Bring the ${CAPTAINS[name][0]} into Your Fleet`);
export const takeOverSummary = (name) => (ORGS[name]
  ? `[ORGANIZATION — resolved by the game] With ${name} beaten, I take over the ${ORGS[name][0]} (${ORGS[name][3]}). Its people now answer to me — not as crewmates, but as my organization in the underworld. Narrate how they take the news.`
  : `[FLEET — resolved by the game] With ${name} beaten, I stand before the ${CAPTAINS[name][0]} and make them swear to sail under my flag. They are now a unit of my fleet.${SUBORDINATES[name] ? ` The crews sworn under them (${SUBORDINATES[name].map((x) => x[0]).join(", ")}) come with them, as long as their captains still live.` : ""} Narrate the scene.`);
export function intimidateCrew(state, name) {
  const s = structuredClone(state);
  if (!canIntimidate(s, name)) return s;
  becomeCaptain(s);
  takeCrew(s, name);
  return s;
}
// A beaten captain's crew joins your fleet, and the crews sworn under them come along. Returns the crews added. Mutates s.
export function takeCrew(s, name) {
  const own = ORGS[name] || CAPTAINS[name];
  if (!own || s.fleet.some((u) => u.from === name)) return [];
  const [crewName, size, power] = own;
  const leader = ["dead", "dying"].includes(s.fates[name]?.status) ? s.crew[0]?.name || name : name;
  s.fleet.push({ id: `${name}-${s.day}`, name: crewName, from: name, leader, size, power, order: "standby", ...(ORGS[name] ? { org: true } : {}) });
  const added = [crewName];
  for (const [crew, boss, n, p] of SUBORDINATES[name] || []) {
    const gone = s.whereabouts?.[boss] === "deceased" || ["dead", "dying", "captured"].includes(s.fates?.[boss]?.status);
    if (gone || s.fleet.some((u) => u.from === boss) || s.crew.some((m) => m.name === boss) || s.player.name === boss) continue;
    s.fleet.push({ id: `${boss}-${s.day}`, name: crew, from: boss, leader: boss, size: n, power: p, order: "standby" });
    added.push(crew);
  }
  mergeThreat(s, name, `the ${crewName}`);
  s.news.push({ day: s.day, text: `THE ${crewName.toUpperCase()} BOW TO ${s.player.name.toUpperCase()} AFTER ${name.toUpperCase()}'S DEFEAT!${added.length > 1 ? ` ${added.slice(1).join(", ")} follow them.` : ""}` });
  return added;
}
// A ship's firepower: its size, Broadside Cannons, and a fleet unit on escort sailing alongside.
export const shipGuns = (s) => Math.round(s.ship.maxHull / 10 + (s.ship.upgrades.includes("cannons") ? 15 : 0) + ((s.fleet || []).some((u) => u.order === "escort") ? 8 : 0));
export function setFleetUnit(state, id, changes) {
  const s = structuredClone(state);
  const u = s.fleet.find((x) => x.id === id);
  if (!u) return state;
  if (changes.order && FLEET_ORDERS.some((o) => o.id === changes.order && (!o.org || u.org))) u.order = changes.order;
  if (changes.leader && (s.crew.some((m) => m.name === changes.leader) || changes.leader === u.from)) u.leader = changes.leader;
  return s;
}
export function dissolveUnit(state, id) {
  const s = structuredClone(state);
  const u = s.fleet.find((x) => x.id === id);
  s.fleet = s.fleet.filter((x) => x.id !== id);
  if (u) s.news.push({ day: s.day, text: `${s.player.name} disbands the ${u.name}; its members scatter.` });
  return s;
}
// ── War: like Whitebeard at Marineford, the player's whole fleet sails on Marine HQ. Once a game. ──
export const unitShips = (u) => Math.max(1, Math.round(u.size / 25));
export const marineHQ = (s) => (["present", "timeskip"].includes(s.era) ? "newmarineford" : "marineford");
// Allies with a crew of their own answer the call to war: their ships fight beside yours (their losses are theirs).
export const warAllies = (s) => (s.allies || []).filter((n) => CAPTAINS[n] && !s.fleet.some((u) => u.from === n) && !s.crew.some((m) => m.name === n)
  && !["dead", "dying", "captured"].includes(s.fates?.[n]?.status) && !["deceased", "captured"].includes(s.whereabouts?.[n]))
  .map((n) => ({ name: n, crew: CAPTAINS[n][0], size: CAPTAINS[n][1], power: CAPTAINS[n][2] }));
// Your side's ships in a war: the flagship, units called to war, and allies' crews.
export const warShips = (s) => 1 + [...s.fleet.filter((u) => u.order === "war"), ...warAllies(s)].reduce((n, u) => n + unitShips(u), 0);
export const canDeclareWar = (s) => !isWorldGov(s) && s.fleet.length > 0 && !s.bigEvent && !s.warDone;
export function declareWar(state) {
  if (!canDeclareWar(state)) throw new Error("You can't start a war now.");
  const s = structuredClone(state);
  const hq = marineHQ(s), where = LOCATIONS[hq].name;
  for (const u of s.fleet) u.order = "war";
  const allies = warAllies(s);
  for (const a of allies) { const from = whereOf(s, findCharacter(a.name, s.era)); if (LOCATIONS[from] && from !== hq) sendOnTheWay(s, a.name, from, hq); }
  const ships = warShips(s) - 1;
  s.bigEvent = {
    id: "war", title: `War at ${where}`, location: hq, day: s.day, phase: "brewing", declared: true,
    startsDay: s.day + travelDays(s.location, hq, s) + 3, // time to get there, and for the Marines to muster
    desc: `${s.player.name} has declared war on the World Government. Their fleet sails on ${where}, and the Marines meet it with every warship, Vice Admiral and Admiral they have.`,
    omen: `The Marines are recalling every warship to ${where}: ${s.player.name}'s fleet is coming.`,
    marineShips: 10 + 2 * ships,
  };
  s.bigEvent.marineMax = s.bigEvent.marineShips;
  s.warDone = true;
  s.lastBigEventDay = s.day;
  s.news.push({ day: s.day, text: `${s.player.name.toUpperCase()} DECLARES WAR ON THE WORLD GOVERNMENT!` });
  s.deeds.push({ day: s.day, text: "Declared war on the World Government", kind: "other", targets: [], notoriety: 3, location: s.location });
  return { state: s, summary: `[WAR — resolved by the game] I declare war on the World Government and call my whole fleet (${s.fleet.map((u) => u.name).join(", ")}: ${ships} ships) to sail on ${where}${allies.length ? `, and my allies answer the call with their crews (${allies.map((a) => `${a.name}'s ${a.crew}`).join(", ")})` : ""}; the battle begins there in about ${s.bigEvent.startsDay - s.day} days. Narrate the declaration and how the world reacts.` };
}
// One day of the war at sea: the flagship and every unit called to war trade broadsides with the Marine
// fleet. Ships sink, units lose men (a unit wiped out is gone), the flagship's hull takes the hits.
export function fleetBattle(state, rng = Math.random) {
  const ev = state.bigEvent;
  if (ev?.id !== "war" || ev.phase !== "active") throw new Error("There's no war on.");
  if (state.location !== ev.location) throw new Error(`The war is at ${LOCATIONS[ev.location]?.name}: sail there first.`);
  if (ev.battleDay === state.day) throw new Error("Your fleet already fought today.");
  if (ev.marineShips === 0) throw new Error("The Marine fleet is already sunk.");
  const s = structuredClone(state), e = s.bigEvent;
  const units = s.fleet.filter((u) => u.order === "war"), allies = warAllies(s);
  const ships = warShips(s);
  e.marineShips ??= 10 + 2 * (ships - 1); // a War of the Best the player didn't start
  e.marineMax ??= e.marineShips;
  e.battleDay = s.day;
  const vary = () => 0.75 + rng() * 0.5;
  const fire = shipGuns(s) + [...units, ...allies].reduce((n, u) => n + unitShips(u) * (4 + u.power / 5), 0);
  const theirFire = e.marineShips * 9;
  const sunk = Math.min(e.marineShips, Math.round((fire * vary()) / 20));
  e.marineShips -= sunk;
  const hull = Math.min(s.ship.hull, Math.round(theirFire * 0.3 * vary()));
  s.ship.hull -= hull;
  const share = theirFire / (theirFire + fire); // how much of the fight goes their way
  const losses = units.map((u) => { const lost = Math.min(u.size, Math.max(1, Math.round(u.size * share * 0.3 * vary()))); u.size -= lost; return `${u.name} lost ${lost}`; });
  const gone = units.filter((u) => u.size <= 0);
  s.fleet = s.fleet.filter((u) => u.size > 0);
  for (const u of gone) s.news.push({ day: s.day, text: `The ${u.name} is wiped out in the war at ${LOCATIONS[e.location].name}.` });
  if (!e.marineShips) {
    s.news.push({ day: s.day, text: `THE MARINE FLEET AT ${LOCATIONS[e.location].name.toUpperCase()} IS SUNK BY ${s.player.name.toUpperCase()}'S ARMADA!` });
    s.deeds.push({ day: s.day, text: `Sank the Marine fleet at ${LOCATIONS[e.location].name}`, kind: "other", targets: [], notoriety: 3, location: s.location });
  }
  return { state: s, summary: `[FLEET BATTLE — resolved by the game; the hull damage is already applied, so use ship_damage 0] My flagship and fleet${allies.length ? `, with my allies ${allies.map((a) => `${a.name}'s ${a.crew}`).join(", ")},` : ""} (${ships} ships) traded broadsides with the Marine fleet off ${LOCATIONS[e.location].name}: we sank ${sunk} Marine warships (${e.marineShips} of ${e.marineMax} left) and my ship took ${hull} hull damage (now ${s.ship.hull}/${s.ship.maxHull}${s.ship.hull ? "" : ", crippled"}).${losses.length ? ` ${losses.join("; ")}.` : ""}${gone.length ? ` Wiped out: ${gone.map((u) => u.name).join(", ")}.` : ""} ${e.marineShips ? "The Marines still hold the sea; my fleet can attack again tomorrow." : "The Marine fleet is broken: nothing stands between us and the HQ but its officers."} Narrate the battle at sea and the famous names on both sides.` };
}

// Weekly results of standing orders. Returns report lines. Mutates s.
export function runFleetWeek(s, rng = Math.random) {
  const lines = [];
  for (const u of s.fleet) {
    if (u.order === "raid") {
      const income = Math.round(u.size * 40000 * (1 + u.power / 50));
      s.player.berries += income;
      if (rng() < 0.15) { const lost = Math.max(1, Math.round(u.size * 0.1)); u.size = Math.max(1, u.size - lost); lines.push(`${u.name} raided merchant ships (+฿${income.toLocaleString()}) but lost ${lost} men to a Marine patrol.`); }
      else lines.push(`${u.name} raided merchant ships: +฿${income.toLocaleString()}.`);
    } else if (u.order === "recruit") {
      const gained = 2 + Math.floor(rng() * 4);
      u.size += gained;
      lines.push(`${u.name} recruited ${gained} new members (${u.size} strong).`);
    } else if (u.order === "intel") {
      lines.push(`${u.name} brought back intelligence from the seas.`);
    } else if (u.order === "smuggle" && u.org) {
      const income = Math.round(u.size * 60000 * (1 + u.power / 50));
      s.player.berries += income;
      if (rng() < 0.05) { const lost = Math.max(1, Math.round(u.size * 0.05)); u.size = Math.max(1, u.size - lost); lines.push(`${u.name}'s black-market deals made ฿${income.toLocaleString()}, but the Marines seized a shipment and ${lost} agents.`); }
      else lines.push(`${u.name}'s black-market deals made ฿${income.toLocaleString()}.`);
    } else if (u.order === "broker" && u.org) {
      const wanted = rosterFor(s.era).filter((c) => c.bounty >= 1e8 && !WG_SIDE.has(c.faction) && LOCATIONS[whereOf(s, c)] && !s.crew.some((m) => m.name === c.name));
      const picks = [0, 1].map(() => wanted[Math.floor(rng() * wanted.length)]).filter(Boolean);
      for (const c of [...new Set(picks)]) lines.push(`${u.name}'s informants: ${c.name} is at ${LOCATIONS[whereOf(s, c)].name}.`);
    } else if (u.order === "cover" && u.org) {
      lines.push(`${u.name} spread false trails and paid off informants: your trail has gone cold.`);
    }
  }
  return lines;
}

// ── Haki training over several days. A crewmate stronger in that Haki mentors you (+50%). ──
export const bestMentor = (s, k, exclude) => s.crew.filter((m) => m.name !== exclude)
  .sort((a, b) => (b.haki?.[k] || 0) - (a.haki?.[k] || 0))[0];
// Haki training for some days: one Haki, or several at once. Alone a Haki gains 10 XP a day (15 with a crewmate
// who's better at it to learn from); trained together each gains less (×1.2 ÷ how many), so all of them move
// but each takes longer to reach its trial. The first to hit 100 opens its trial; the rest wait at 100.
export const hakiDailyXp = (state, k, count = 1) => {
  const mentor = bestMentor(state, k);
  const helped = mentor && (mentor.haki?.[k] || 0) > state.player.haki[k];
  return 10 * (helped ? 1.5 : 1) * (count > 1 ? 1.2 / count : 1);
};
export function trainHakiDays(state, keys, days) {
  const p = state.player;
  const ks = [...new Set([].concat(keys))];
  if (!ks.length) throw new Error("Pick a Haki to train.");
  for (const k of ks) {
    if (!HAKI_KEYS.includes(k)) throw new Error("Unknown Haki.");
    if (k === "conqueror" && p.haki.conqueror < 1) throw new Error("Conqueror's Haki can't be trained until it awakens.");
    if (p.haki[k] >= hakiCap(p.level)) throw new Error(`Your ${k} Haki is at the limit for your level.`);
  }
  if (state.hakiTrial) throw new Error("Pass your Haki trial first.");
  const n = clamp(Math.round(num(days)), 1, 60);
  const s = structuredClone(state);
  s.day += n;
  const gains = ks.map((k) => {
    const xp = Math.round(n * hakiDailyXp(state, k, ks.length));
    s.training[k] = Math.min(100, s.training[k] + xp);
    const mentor = bestMentor(state, k);
    return `${k} +${xp} XP (${s.training[k]}/100)${mentor && (mentor.haki?.[k] || 0) > p.haki[k] ? ` under ${mentor.name}'s guidance` : ""}`;
  });
  syncTrial(s);
  return { state: s, summary: `[HAKI TRAINING — resolved by the game] I trained ${ks.length > 1 ? `my ${ks.join(" and ")} Haki together` : `my ${ks[0]} Haki`} for ${n} days: ${gains.join("; ")}${s.hakiTrial ? `; I'm ready for my ${s.hakiTrial.join(" and ")} trial` : ""}. Narrate the training montage briefly; don't advance days (the game already did).` };
}
// Days until the first of these Haki reaches 100 when trained together (capped at 60).
export function daysToTrial(state, keys) {
  const ks = [].concat(keys);
  return Math.min(60, ...ks.map((k) => Math.ceil((100 - (state.training[k] || 0)) / hakiDailyXp(state, k, ks.length))));
}

// Body training: drills, sparring and hard work that turn into XP (levels raise power, HP and stat points).
// 8 XP × your level a day — about 12 days a level alone, 8 with a crewmate stronger than you to spar with.
export const bodyDailyXp = (state) => 8 * state.player.level * (state.crew.some((m) => (m.power ?? 0) > powerOf(state.player)) ? 1.5 : 1);
export function trainBody(state, days) {
  if (state.player.level >= MAX_LEVEL) throw new Error("You're at the highest level.");
  if (powerOf(state.player) >= trainingCeiling(state)) throw new Error(`Nobody around here can push you further (power ${trainingCeiling(state)}). Fight stronger foes or sail to a harsher sea.`);
  const n = clamp(Math.round(num(days)), 1, 30);
  const s = structuredClone(state);
  const before = s.player.level;
  let xp = 0, levels = 0, d = 0;
  // Day by day, so training stops once you outgrow this place.
  for (; d < n && powerOf(s.player) < trainingCeiling(s) && s.player.level < MAX_LEVEL; d++) {
    const today = Math.round(bodyDailyXp(s));
    xp += today;
    levels += gainXp(s, today);
  }
  s.day += d;
  return { state: s, summary: `[BODY TRAINING — resolved by the game] I trained my body for ${d} days: +${xp} XP${levels ? `; I reached level ${s.player.level} (from ${before})` : ""}${d < n ? `; after that nobody around here could push me further (power ${trainingCeiling(s)}), so I stopped` : ""}. Narrate the training briefly; don't advance days (the game already did).` };
}

// A training day with the whole crew: everyone who can trains, morale rises, and you sharpen your
// own Haki a little (if that's the focus).
export function trainAllCrew(state, focus) {
  let s = state;
  const results = [];
  const focused = [];
  for (const m of state.crew) {
    const why = crewTrainBlock(s, m.name, focus, true);
    if (why.startsWith("Past 75%")) focused.push(m.name);
    if (why) continue;
    const r = trainCrew(s, m.name, focus);
    s = r.state;
    results.push(r.result);
  }
  s = structuredClone(s);
  for (const m of s.crew) m.morale = clamp(m.morale + 2, 0, 100);
  const k = focus === "strength" ? null : focus;
  if (k && !s.hakiTrial && s.player.haki[k] < hakiCap(s.player.level)) {
    s.training[k] = Math.min(100, s.training[k] + 10);
    syncTrial(s);
  }
  return { state: s, summary: `[CREW TRAINING DAY — resolved by the game] The whole crew trained ${focus === "strength" ? "their bodies" : `${focus} Haki`} together. ${results.join(" ") || "Nobody could gain anything from a group session."}${focused.length ? ` ${focused.join(", ")} ${focused.length > 1 ? "are" : "is"} too close to their teacher's level for group drills — they need focused training.` : ""}${k ? ` I sharpened my own ${k} Haki too.` : ""} Narrate a lively group training scene, each crewmate true to their personality (day_advance at most 1).` };
}

const TRAINABLE = new Set(["strength", "armament", "observation"]);

// ── Crew missions ──
export const missionOf = (s, name) => (s.missions || []).find((x) => x.crew.includes(name));
export const isAway = (s, name) => Boolean(missionOf(s, name));

// Sends crewmates away. They leave the scene and can't fight, train or chat until they're back;
// events.js resolves the mission when its day comes. Returns the new state and the turn text.
export function dispatchMission(state, { kind, crew, goal, target }) {
  const def = MISSIONS.find((d) => d.id === kind);
  if (!def) throw new Error("Pick a mission.");
  const names = [...new Set(strList(crew))].filter((n) => state.crew.some((m) => m.name === n));
  if (!names.length) throw new Error("Pick at least one crewmate.");
  if (names.some((n) => isAway(state, n))) throw new Error("Someone you picked is already away.");
  if (kind === "poneglyph" && (!(target in state.poneglyphs) || state.poneglyphs[target])) throw new Error("Pick a Road Poneglyph you don't have yet.");
  const s = structuredClone(state);
  const aim = str(goal, 140) || def.label.toLowerCase();
  const until = s.day + def.days;
  s.missions.push({ id: `${kind}-${s.day}-${names.join("+")}`, kind, crew: names, goal: aim, target: kind === "poneglyph" ? target : "", start: s.day, until });
  s.present = s.present.filter((n) => !names.includes(n));
  const who = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0];
  return { state: s, summary: `[CREW MISSION — set by the game] I send ${who} away: ${aim} (about ${def.days} days, back around Day ${until}). Narrate a short send-off true to them; they leave now and must NOT appear in scenes until the game says they're back. Don't advance days.` };
}

// A big name's forces joining yours: the Government re-rates you as one combined threat. Raises the
// ceiling (bountyCeiling counts them) and your bounty by about 60% of theirs. Mutates s.
export function mergeThreat(s, name, what) {
  const b = findCharacter(name, s.era)?.bounty || 0;
  if (b < 3e8 || isWorldGov(s) || isWarlord(s)) return 0;
  const added = raiseBounty(s, s.player.bounty + b * 0.6, `Merged with ${what}`);
  if (added && !s.bountyPending) s.news.push({ day: s.day, text: `WORLD GOVERNMENT RE-RATES ${s.player.name.toUpperCase()}: WITH ${what.toUpperCase()} AT THEIR SIDE, THEIR BOUNTY NOW STANDS AT ฿${s.player.bounty.toLocaleString()}!` });
  return added;
}

// A World Government agent can't be wanted by the World Government: clear any bounty (an old bug let
// the AI set one, and a pirate who enlists is pardoned). Mutates s.
function pardonWorldGov(s) {
  if (!isWorldGov(s) || !(s.player.bounty > 0)) return;
  s.news.push({ day: s.day, text: `WORLD GOVERNMENT WITHDRAWS THE ฿${s.player.bounty.toLocaleString()} BOUNTY ON ${s.player.name.toUpperCase()}, NOW IN ITS SERVICE.` });
  s.player.bounty = 0;
  s.bountyJump = null;
}

// ── Changing sides ──
// The AI often writes a faction in plain words ("None", "the Marines", "my own crew"). Map those to a
// faction id; leaving with nowhere to go means your own crew if you have one, else independent.
export function factionId(s, value) {
  const v = str(value, 60).toLowerCase().replace(/^the\s+/, "");
  if (!v) return "";
  if (FACTIONS[v] || v === "own" || v === "independent") return v;
  const named = Object.entries(FACTIONS).find(([, f]) => f.name.toLowerCase().replace(/^the\s+/, "") === v);
  if (named) return named[0];
  const free = s.crew.length || (s.fleet || []).length ? "own" : "independent";
  // Leaving words first: "severed from the Marines" means out, not in.
  if (/\b(none|no one|nobody|no faction|no affiliation|unaffiliated|independent|rogue|deserter|expelled|severed|discharged|former|ex-|freelance|cut off|left)/.test(v)) return free;
  if (/\b(marines?|navy)\b/.test(v)) return "marines";
  if (/\b(own|my) (crew|pirates?)\b|\bpirate captain\b|^pirates?$/.test(v)) return "own";
  const partial = Object.entries(FACTIONS).find(([, f]) => v.length > 3 && f.name.toLowerCase().includes(v));
  return partial ? partial[0] : "";
}

// Moves the player to another side. Betrayal costs standing with the side you left. Mutates s.
export function switchSide(s, next, betrayal = false) {
  const prev = s.allegiance.faction;
  if (betrayal && FACTIONS[prev]) {
    s.factions[prev] = clamp((s.factions[prev] || 0) - 40, -100, 100);
    s.deeds.push({ day: s.day, text: `Betrayed the ${FACTIONS[prev].name}`, kind: "betrayed", targets: [], notoriety: 2, location: s.location });
  }
  const wasWG = isWorldGov(s);
  s.allegiance = { faction: next, rank: next === "own" ? "Captain" : "", captain: "", merit: 0 };
  // Out of the Government's service: everything you did in it is now on a wanted poster.
  if (wasWG && !isWorldGov(s) && s.hiddenBounty > 0) {
    const added = raiseBounty(s, s.hiddenBounty, `Record from your ${FACTIONS[prev]?.name || "Government"} career made public`);
    if (added) s.news.push({ day: s.day, text: `FORMER ${(FACTIONS[prev]?.name || "GOVERNMENT").toUpperCase()} OFFICER ${s.player.name.toUpperCase()} NOW WANTED: ฿${s.player.bounty.toLocaleString()} FOR A CAREER'S WORTH OF DEEDS!` });
    s.hiddenBounty = 0;
  }
}

// Leaving your side from the Allegiance card: deserting (betrayal) or having been expelled (not).
// Returns the new state and the turn text for the Game Master.
export function leaveSide(state, deserted) {
  const prev = state.allegiance.faction;
  if (!FACTIONS[prev]) return { state, summary: "" };
  const s = structuredClone(state);
  const next = s.crew.length || s.fleet.length ? "own" : "independent";
  switchSide(s, next, deserted);
  const name = FACTIONS[prev].name;
  const summary = deserted
    ? `[ALLEGIANCE — resolved by the game] I desert the ${name} and betray my former comrades. I'm no longer one of them${next === "own" ? "; I lead my own crew now" : ""}. Narrate it and how they react; don't change my allegiance again.`
    : `[ALLEGIANCE — resolved by the game] I've been expelled from the ${name}; I'm no longer one of them${next === "own" ? " and lead my own crew now" : ""}. Narrate where that leaves me; don't change my allegiance again.`;
  return { state: s, summary };
}

// Coup de Burst: a ship with the upgrade blasts into the sky and escapes a fight at sea.
export const canCoupDeBurst = (s) => !!s.pendingCombat?.atSea && s.ship.upgrades.includes("coupdeburst") && s.player.berries >= 500000;
export function coupDeBurst(state) {
  if (!canCoupDeBurst(state)) throw new Error("You can't burst away from this.");
  const s = structuredClone(state);
  const foe = s.pendingCombat.name;
  delete s.pendingCombat;
  s.player.berries -= 500000;
  return { state: s, summary: `[COUP DE BURST — resolved by the game] ${foe} closed in, so I fired the Coup de Burst: the ship blasted into the sky and landed far away, leaving them behind. Narrate the escape briefly.` };
}

// ── Mortal wounds. Someone struck down (finished in a fight, or killed in the story while with you) lingers
// for a day. Only a doctor can save them — you, if you fight as a Doctor, or a crewmate with the Doctor
// role who isn't away (nobody can treat themselves). Otherwise they die when the day passes. ──
export const dyingList = (s) => Object.entries(s.fates || {}).filter(([, f]) => f.status === "dying").map(([name, f]) => ({ name, ...f }));
// Canon doctors count even without the role: Chopper, Law, Marco's flames, Dr. Kureha, Crocus.
const CANON_DOCTORS = new Set(["Tony Tony Chopper", "Trafalgar D. Water Law", "Marco", "Dr. Kureha", "Crocus"]);
export const doctorsFor = (s, name) => [
  ...(s.player.style === "doctor" && s.player.name !== name ? ["you"] : []),
  ...s.crew.filter((m) => (m.role === "Doctor" || CANON_DOCTORS.has(m.name)) && m.name !== name && !isAway(s, m.name) && s.fates[m.name]?.status !== "dying").map((m) => m.name),
];
// Mutates s: anyone whose day has run out dies.
export function settleDying(s, notes = []) {
  for (const d of dyingList(s)) if (s.day > d.until) dies(s, d, notes);
  return s;
}
// Mutates s: a dying person dies now (wounds, or finished off), and their fruit may be caught.
function dies(s, d, notes, finished = false) {
  s.fates[d.name] = { ...s.fates[d.name], status: "dead" };
  s.whereabouts[d.name] = "deceased";
  s.present = s.present.filter((n) => n !== d.name);
  const mate = s.crew.find((m) => m.name === d.name);
  if (mate) { s.crew = s.crew.filter((m) => m !== mate); s.fates[d.name].wasCrew = true; }
  const canon = findCharacter(d.name, s.era);
  if (d.killed && canon && FACTIONS[canon.faction]) s.factions[canon.faction] = clamp((s.factions[canon.faction] || 0) - 40, -100, 100);
  s.deeds.push({ day: s.day, text: finished ? `Finished off ${d.name}` : mate ? `Lost ${d.name}, who died of their wounds` : `${d.name} died of their wounds`, kind: mate ? "other" : "defeated", targets: [d.name], notoriety: (d.power || 0) >= 70 ? 3 : 2, location: s.location });
  s.news.push({ day: s.day, text: `${d.name.toUpperCase()} IS DEAD.` });
  if (!finished) notes.push(`_${d.name} didn't make it — no doctor reached them in time._`);
  reincarnateFruit(s, d, notes);
}
// Hide a dying person's prompt; nothing else changes (they still die when the day passes).
export function ignoreDying(state, name) {
  if (state.fates?.[name]?.status !== "dying") return state;
  return { ...state, fates: { ...state.fates, [name]: { ...state.fates[name], ignored: true } } };
}
// Finish off a dying foe now. A fruit they held is caught by a plain fruit you carry, as at a natural death.
export function endDying(state, name) {
  const d = state.fates?.[name];
  if (d?.status !== "dying") throw new Error(`${name} isn't dying.`);
  if (state.crew.some((m) => m.name === name)) throw new Error("You won't finish off your own crew.");
  const s = structuredClone(state);
  const notes = [];
  dies(s, { name, ...d }, notes, true);
  return { state: s, summary: `[RESOLVED by the game] I finished off ${name} as they lay dying; they are dead.${notes.length ? ` ${notes.join(" ")}` : ""} Narrate it briefly and grimly; don't bring them back.` };
}
export function saveDying(state, name, doctor) {
  const d = state.fates?.[name];
  if (d?.status !== "dying") throw new Error(`${name} isn't dying.`);
  if (!doctorsFor(state, name).includes(doctor)) throw new Error("That needs a doctor who isn't the patient.");
  const s = structuredClone(state);
  const mate = s.crew.find((m) => m.name === name);
  const by = doctor === "you" ? "I" : doctor;
  if (mate) {
    delete s.fates[name];
    mate.morale = clamp(mate.morale + 10, 0, 100);
    mate.loyalty = clamp(mate.loyalty + 15, 0, loyaltyRule(name, s.era).cap);
  } else {
    s.fates[name] = { ...d, status: "captured" }; // alive, and in your hands
    s.whereabouts[name] = "captured";
    s.deeds.push({ day: s.day, text: `Saved the life of ${name} after striking them down`, kind: "spared", targets: [name], notoriety: 1, location: s.location });
  }
  return { state: s, summary: `[MEDICAL — resolved by the game] ${name} was dying, but ${by} worked fast and saved their life${mate ? "; they'll pull through and won't forget it" : "; they're alive, weak, and our captive"}. Narrate the frantic treatment true to the doctor${doctor === "you" ? "" : ` (${doctor})`}.` };
}

// ── Bringing back the dead: the series has no true resurrection, only these. A body keeps 30 days, and
// nobody comes back twice.
//   Gecko Moria's shadow surgery: they rise as a zombie (90% of their power). He has to be here or in
//   your crew, and not hate you. ฿30,000,000.
//   Vegapunk's lab on Egghead: a clone from their lineage factor (75%). Only before the Egghead Incident
//   (not in the present era). ฿100,000,000.
export const REVIVERS = [
  { id: "moria", label: "Gecko Moria's shadow surgery", kind: "zombie", cost: 30000000, power: 0.9,
    hint: "Find Gecko Moria (Thriller Bark in earlier eras).",
    ok: (s) => { const c = findCharacter("Gecko Moria", s.era); return !!c && (s.crew.some((m) => m.name === c.name) || (whereOf(s, c) === s.location && !["dead", "dying", "captured"].includes(s.fates[c.name]?.status))) && (s.relations["Gecko Moria"]?.attitude ?? 0) > -30; } },
  { id: "vegapunk", label: "a clone from Vegapunk's lab", kind: "clone", cost: 100000000, power: 0.75,
    hint: "Reach Egghead before the Egghead Incident (not in the present era).",
    ok: (s) => s.location === "egghead" && s.era !== "present" },
];
export const revivable = (s) => Object.entries(s.fates || {}).filter(([n, f]) => f.status === "dead" && s.day - (f.day || 0) <= 30 && !s.revived?.[n]).map(([n]) => n);
export function revive(state, name, reviverId) {
  const r = REVIVERS.find((x) => x.id === reviverId);
  if (!revivable(state).includes(name)) throw new Error(`${name} can't be brought back.`);
  if (!r?.ok(state)) throw new Error(`Nobody here can do that. ${r?.hint || ""}`);
  const s = spend(state, r.cost, `${r.label}`);
  const before = s.fates[name];
  delete s.fates[name];
  s.whereabouts[name] = s.location;
  s.revived = { ...(s.revived || {}), [name]: r.kind };
  const canon = findCharacter(name, s.era);
  const power = Math.max(1, Math.floor((before.power || canon?.power || 20) * r.power)); // never quite what they were
  if (before.wasCrew) {
    s.crew.push({ ...newCrewmate(s, name), power, revived: r.kind, loyalty: Math.min(loyaltyRule(name, s.era).cap, 80) });
  } else {
    s.relations[name] = { ...(s.relations[name] || { attitude: 0, note: "", bond: "" }), attitude: clamp((s.relations[name]?.attitude || 0) + 30, -100, 100), note: `Brought back as a ${r.kind} by the player` };
    s.present = [...new Set([...s.present, name])];
  }
  s.news.push({ day: s.day, text: `RUMOURS FROM ${(LOCATIONS[s.location]?.name || "THE SEA").toUpperCase()}: ${name.toUpperCase()} SEEN ALIVE?!` });
  return { state: s, summary: `[REVIVAL — resolved by the game] I brought ${name}'s body to ${r.label}. They're back — as a ${r.kind} (${r.kind === "zombie" ? "a stolen shadow in a stitched body: their own personality, but weak to salt and to sunlight on the shadow" : "a clone grown from their lineage factor, with their memories up to their death but not quite the same"}), at about ${Math.round(r.power * 100)}% of their old strength. Narrate it, and how unsettling it is (this is the ONLY revival — never revive anyone else on your own).` };
}

// Older versions could leave a crewmate both in the crew and marked dead (e.g. killed alongside their
// captain in a group fight, then recruited in the story). The crew is the truth: clear the death.
export function markAlive(state, name) {
  if (!state.crew.some((m) => m.name === name) || state.fates?.[name]?.status !== "dead") return state;
  const s = structuredClone(state);
  delete s.fates[name];
  s.whereabouts[name] = s.location;
  s.deeds = s.deeds.filter((d) => !(d.targets?.includes(name) && /^(Killed|Struck down|.* died of their wounds)/.test(d.text)) && d.text !== `${name} died of their wounds`);
  s.news = s.news.filter((n) => n.text !== `${name.toUpperCase()} IS DEAD.`);
  return s;
}

// ── When a Devil Fruit user dies, their power is reborn in the nearest ordinary fruit. If the player
// is there with one prepared (an Ordinary Fruit, or any plain fruit the story gave them), it becomes
// that Devil Fruit. Mutates s.
export const userFruit = (s, name) => {
  const c = findCharacter(name, s.era);
  const row = CANON_FRUITS.find(([, , owner]) => owner.split(" / ").some((o) => o === name || findCharacter(o, s.era)?.name === name));
  return row?.[0] || (c?.abilities || "").match(/\b[A-Z][a-z]+ [A-Z][a-z]+ no Mi\b/)?.[0] || "";
};
export const isPlainFruit = (i) => !i.startsWith("Devil Fruit: ") && /\b(fruit|apple|orange|banana|melon|tangerine|peach|pear|grapes?|mango|lemon)s?\b/i.test(i);
export function reincarnateFruit(s, d, notes = []) {
  const fruit = userFruit(s, d.name);
  const held = [s.player.fruit, ...(s.player.extraFruits || [])];
  const plain = s.player.items.findIndex(isPlainFruit);
  if (!fruit || plain < 0 || (d.location && d.location !== s.location) || held.some((f) => f?.startsWith(fruit)) || s.player.items.includes(`Devil Fruit: ${fruit}`)) return s;
  const was = s.player.items[plain];
  s.player.items.splice(plain, 1, `Devil Fruit: ${fruit}`);
  s.deeds.push({ day: s.day, text: `Caught the ${fruit} as it was reborn after ${d.name}'s death`, kind: "other", targets: [d.name], notoriety: 2, location: s.location });
  notes.push(`_The ${was.toLowerCase()} you had ready twists and swirls with strange patterns — ${d.name}'s power was reborn in it. You have the **${fruit}**._`);
  return s;
}

// ── Vows (challenge runs): broken ones stay broken. Returns notes for the story. Mutates s. ──
export function keepVows(s) {
  const out = [];
  if (s.vows?.nofruit && (s.player.fruit || s.player.extraFruits.length)) { s.vows.nofruit = false; out.push("_**Vow broken:** you ate a Devil Fruit._"); }
  if (s.vows?.marine && !isWorldGov(s)) { s.vows.marine = false; out.push("_**Vow broken:** you left the World Government's side._"); }
  return out;
}

// ── Inherited Will: when the captain dies, a loyal or bonded crewmate can take up their will. ──
export const heirsOf = (s) => s.crew.filter((m) => (m.bonded || m.loyalty >= 50) && !["dead", "dying"].includes(s.fates[m.name]?.status));

// The heir becomes the player: their own power (as a level), Haki and canon fruit; the ship, crew, money,
// gear, territory and seats stay. Returns { state, summary } for the next turn.
export function inheritWill(state, name) {
  const m = heirsOf(state).find((x) => x.name === name);
  if (!m) throw new Error(`${name} can't take up your will.`);
  const s = structuredClone(state);
  const old = s.player;
  const c = findCharacter(name, s.era);
  const style = STYLES.some((x) => x.id === m.style) ? m.style : old.style;
  const stats = computeStats("human", style);
  const owns = (owner) => owner.split(" / ").includes(name);
  const fruit = CANON_FRUITS.find(([f, , owner]) => owns(owner) && fruitId(f) !== fruitId(old.fruit))?.[0] || "";
  const haki = { armament: num(m.haki?.armament), observation: num(m.haki?.observation), conqueror: num(m.haki?.conqueror) };
  // The level whose power is closest to what they had as a crewmate.
  const powerAt = (level) => powerOf({ stats, haki, race: "human", fruit, extraFruits: [], level });
  let level = 1;
  for (let l = 2; l <= MAX_LEVEL; l++) if (Math.abs(powerAt(l) - m.power) < Math.abs(powerAt(level) - m.power)) level = l;
  s.predecessors.push({ name: old.name, epithet: old.epithet, day: s.day, bounty: old.bounty, level: old.level });
  s.generation += 1;
  s.fates[old.name] = { status: "dead", day: s.day, by: "story", location: s.location, power: powerOf(old) };
  const hp = 100 + (level - 1) * 10;
  s.player = {
    ...old, name, epithet: c?.epithet || "", gender: "", appearance: c ? `${name}'s canon look` : old.appearance, look: undefined,
    race: "human", style, fruit, extraFruits: [], stats, level, xp: 0, statPoints: 0, haki, hp, maxHp: hp, bounty: m.bounty,
    dream: `${old.dream} — carrying on ${old.name}'s will`, techniques: [], kingly: m.kingly, kingSeen: m.kingSeen || haki.conqueror >= 1,
    multiFruit: rollMultiFruit(), bodyKnown: false, willOfD: /\bD\.\s/.test(name), voice: false, voiceKnown: false, poneglyphReader: PONEGLYPH_READERS.has(name),
  };
  s.training = { armament: num(m.training?.armament), observation: num(m.training?.observation), conqueror: 0, fruit: 0, awakened: false };
  s.crew = s.crew.filter((x) => x.name !== name).map((x) => (x.bonded ? x : { ...x, morale: clamp(x.morale - 15, 0, 100) }));
  s.missions = s.missions.map((x) => ({ ...x, crew: x.crew.filter((n) => n !== name) })).filter((x) => x.crew.length);
  s.present = s.present.filter((n) => n !== name);
  for (const k of ["relations", "whereabouts", "enroute", "fates"]) delete s[k][name];
  // The crew's seats pass to its new captain; the Pirate King stays the one who reached Laugh Tale.
  for (const seat of ["emperor", "warlord"]) if (s.seats[seat]) s.seats[seat] = s.seats[seat].map((n) => (n === old.name ? name : n));
  if (s.allegiance.faction === "own") s.allegiance.rank = "Captain";
  Object.assign(s, { gameOver: false, combat: null, hakiTrial: null, bountyJump: null, bountyNews: null, bountyLog: [], options: [] });
  delete s.pendingDeath; delete s.pendingCombat;
  s.deeds.push({ day: s.day, text: `Took up the will of ${old.name}`, kind: "other", targets: [old.name], notoriety: 2, location: s.location });
  s.journal = [...s.journal, { day: s.day, text: `${old.name} fell. ${name} took up their will.` }].slice(-MAX_JOURNAL);
  s.log = [...s.log, { role: "gm", text: `_**${old.name}'s will lives on.** ${name} takes the helm._` }].slice(-MAX_LOG);
  return {
    state: migrate(s),
    summary: `[INHERITED WILL — resolved by the game] ${old.name}${old.epithet ? ` "${old.epithet}"` : ""} is dead. I am ${name}, and I take up their will and their dream as the new leader of the crew. From now on the player character is ${name}. Narrate the farewell to ${old.name}, how the crew takes it, and my vow (day_advance 0-1).`,
  };
}

// ── Roaming: canon characters who keep moving in the series move between their haunts week by week. ──
// Parts of the world a character sails within: one Blue, Paradise (with the Calm Belt, Red Line and sky
// islands), or the New World.
const REGIONS = { calmbelt: "paradise", redline: "paradise", sky: "paradise" };
export const regionOf = (loc) => { const sea = LOCATIONS[loc]?.sea; return REGIONS[sea] || sea; };

// Where someone free to sail is, or null: not in your crew or scene, not a captive, the hurt or a prisoner,
// not already travelling, and not someone the story needs where they are (an arc villain, a fruit hunter, a foe).
function freeToRoam(s, name) {
  const c = findCharacter(name, s.era);
  if (!c || s.enroute[name] || s.present.includes(name) || s.crew.some((m) => m.name === name)) return null;
  if (name === s.arc?.villain || name === s.pendingCombat?.name || s.fruitRumors.some((r) => r.seeker === name)) return null;
  if (["dying", "knocked out", "captured"].includes(s.fates[name]?.status)) return null;
  const where = whereOf(s, c);
  if (!LOCATIONS[where] || (where === "impeldown" && c.faction !== "impeldown")) return null;
  return where;
}

// Each roamer has a 35% chance a week to set out for another haunt in their part of the world, taking
// whoever sails with them along. Returns [{ name, to }]. Mutates s.
export function roamWeek(s, rng = Math.random) {
  const moved = [];
  for (const r of ROAMERS) {
    const from = freeToRoam(s, r.lead);
    if (!from || rng() >= 0.35) continue;
    const options = r.haunts.filter((l) => l !== from && regionOf(l) === regionOf(from));
    if (!options.length) continue;
    const to = options[Math.floor(rng() * options.length)];
    const party = [r.lead, ...(r.with || []).filter((n) => freeToRoam(s, n) === from)];
    for (const n of party) sendOnTheWay(s, n, from, to);
    moved.push({ name: r.lead, to });
  }
  return moved;
}

// ── Ties: what you do ripples out to everyone connected to it, wherever they are (see TIES). ──
const tieKey = (t) => `${t.beat ? `beat:${t.beat}` : t.beatFaction ? `beatf:${t.beatFaction}` : t.claim ? `claim:${t.claim}` : `rub:${t.rubbing}`}:${t.react.map((r) => r[0]).join(",")}`;
// You beat someone: a fight you won, a defeat the story recorded, or they're your captive or dead by your hand.
const beatenByYou = (s, name) => (s.beatenFoes || []).includes(name) || s.deeds.some((d) => d.kind === "defeated" && d.targets.includes(name))
  || (["captured", "dead"].includes(s.fates[name]?.status) && s.fates[name].by !== "story");
function tieHappened(s, t) {
  if (!t.eras.includes(s.era)) return false;
  if (t.beat) return beatenByYou(s, t.beat);
  if (t.beatFaction) return (s.beatenFoes || []).some((n) => findCharacter(n, s.era)?.faction === t.beatFaction);
  if (t.claim) return controlOf(s, t.claim) === "own";
  return !!(s.poneglyphRubbings[t.rubbing] || s.poneglyphs[t.rubbing]);
}
// Applies every tie that has just happened (once each). Returns lines for the story. Mutates s.
export function applyTies(s) {
  s.tiesDone ||= [];
  const lines = [];
  for (const t of TIES) {
    const key = tieKey(t);
    if (s.tiesDone.includes(key) || !tieHappened(s, t)) continue;
    s.tiesDone.push(key);
    for (const [who, change, why] of t.react) {
      if (who.startsWith("faction:")) {
        const f = who.slice(8);
        s.factions[f] = clamp((s.factions[f] || 0) + change, -100, 100);
        lines.push(`the ${FACTIONS[f]?.name || f} ${change < 0 ? "turn against you" : "warm to you"} — ${why}`);
        continue;
      }
      const c = findCharacter(who, s.era);
      if (!c || who === s.player.name || s.crew.some((m) => m.name === who) || whereOf(s, c) === "deceased") continue;
      const prev = s.relations[who] || { attitude: 0, note: "", bond: "" };
      s.relations[who] = { ...prev, attitude: clamp(prev.attitude + change, -100, 100), note: why.replace(/ \([^)]*arc\)$/, "").slice(0, 100) };
      s.factions[c.faction] = clamp((s.factions[c.faction] || 0) + Math.trunc(change / 4), -100, 100);
      lines.push(`${who} ${change < 0 ? "turns against you" : "warms to you"} — ${why}`);
    }
  }
  return lines;
}
