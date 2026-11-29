// Game-side events the AI Game Master must weave in: island story arcs, Devil Fruit rumors,
// crew backstory moments and rare world-shaking events. Code rolls the dice (rng injectable for
// tests); the AI only narrates. Pure JS.
import { CHARACTERS } from "./data/characters.js";
import { LOCATIONS, RANDOM_FRUITS } from "./data/world.js";
import { applyResult, clamp, fameOf, gainXp, isWorldGov, num, pursuitEvent, whereOf, worldTickDue } from "./state.js";

export const ARC_STAGES = ["Setup", "Rising Tension", "Climax", "Resolution"];
const MAX_RUMORS = 3;

export const BIG_EVENTS = [
  { id: "bustercall", local: true, title: "Buster Call", desc: "Five Vice Admirals and ten battleships are ordered to wipe the player's current island off the map.", when: (s) => fameOf(s).score >= 45 && !isWorldGov(s) },
  { id: "war", title: "War of the Best", desc: "The Marines and an Emperor's fleet clash in an all-out war. Everyone must choose a side.", when: () => true },
  { id: "emperors", title: "Clash of Emperors", desc: "Two Emperors' crews collide. The seas shake and territories change hands.", when: (s) => LOCATIONS[s.location]?.sea === "newworld" },
  { id: "reverie", title: "The Reverie", desc: "The world's kings gather at Mary Geoise. Plots, assassinations and revelations spread across the seas.", when: () => true },
  { id: "breakout", title: "Impel Down Breakout", desc: "A mass escape from Impel Down floods the seas with legendary criminals.", when: () => true },
  { id: "celestial", local: true, title: "A Celestial Dragon Visits", desc: "A Celestial Dragon arrives on the player's island with an Admiral escort, enslaving anyone who displeases them.", when: (s) => s.location !== "maryGeoise" },
  { id: "festival", local: true, title: "Pirates Festival", desc: "A grand pirate festival: crews from every sea race for a legendary treasure while the Marines close in.", when: (s) => !isWorldGov(s) },
];

const pickWith = (arr, rng) => arr[Math.floor(rng() * arr.length)];

function spawnRumor(s, rng) {
  if (s.fruitRumors.length >= MAX_RUMORS) return "";
  const taken = new Set([s.player.fruit, ...s.fruitRumors.map((r) => r.fruit), ...s.player.items]);
  const fruits = RANDOM_FRUITS.filter((f) => !taken.has(f) && !taken.has(`Devil Fruit: ${f}`));
  if (!fruits.length) return "";
  const places = Object.keys(LOCATIONS).filter((id) => id !== "laughtale" && id !== s.location);
  const seekers = CHARACTERS.filter((c) => c.power >= 40 && c.power <= 85 && !["deceased", "unknown"].includes(whereOf(s, c))
    && ["blackbeard", "bigmom", "donquixote", "worstgen", "kid", "beasts", "crossguild"].includes(c.faction));
  const rumor = { fruit: pickWith(fruits, rng), location: pickWith(places, rng), seeker: pickWith(seekers, rng)?.name || "", day: s.day };
  s.fruitRumors.push(rumor);
  return `DEVIL FRUIT RUMOR: word spreads that the ${rumor.fruit} is hidden at ${LOCATIONS[rumor.location].name}${rumor.seeker ? `, and ${rumor.seeker} is already hunting for it` : ""}. Let the player hear it (news or gossip).`;
}

// Rolls this turn's events. Returns the updated state and hints for the GM prompt.
export function rollEvents(state, rng = Math.random) {
  const s = structuredClone(state);
  const hints = [];
  const pursuit = pursuitEvent(s, rng);
  if (pursuit) hints.push(`EVENT: ${pursuit}`);

  const tick = worldTickDue(s);
  if (tick) {
    hints.push("WORLD TICK: a week or more has passed. Add 1-2 news headlines about canon world events and move 1-3 canon characters (character_moves) as fits the story.");
    if (rng() < 0.6) { const r = spawnRumor(s, rng); if (r) hints.push(r); }
  }

  // Island arc: every island gets one; the climax is the villain fight.
  if (!s.arc && !s.arcs.some((a) => a.location === s.location)) {
    hints.push("ISLAND ARC: this island has no story arc yet. When it fits, start one with arc_start: a local conflict with a villain (canon or original) that fits the island and era.");
  } else if (s.arc?.stage === 2) {
    hints.push(`ARC CLIMAX: ${s.arc.villain} confronts the player now. Start the fight with combat_start {name: "${s.arc.villain}", power: ${s.arc.villainPower}}.`);
  }

  // Crew backstory: a happy, loyal crewmate opens up once.
  const ready = s.crew.filter((m) => m.story !== "told" && m.morale >= 60 && m.loyalty >= 50);
  if (ready.length && rng() < 0.15) {
    const m = pickWith(ready, rng);
    m.story = "told";
    hints.push(`CREW MOMENT: ${m.name} opens up about their past and their dream in an emotional scene. Give them a personal quest (quests_new with giver "${m.name}") tied to that dream.`);
  }

  // Rare world-shaking event, at most one at a time and 20+ days apart.
  if (!s.bigEvent && s.day >= 10 && s.day - num(s.lastBigEventDay) >= 20 && rng() < 0.04) {
    const options = BIG_EVENTS.filter((e) => e.when(s));
    const e = pickWith(options, rng);
    if (e) {
      s.bigEvent = { id: e.id, title: e.title, desc: e.desc, day: s.day, location: s.location };
      hints.push(`BIG EVENT BEGINS: ${e.title} — ${e.desc} Make it dramatic and let the player's choices shape how it ends.`);
    }
  }

  if (s.bountyJump && !s.bountyJump.told) {
    hints.push(`NEW WANTED POSTER: the player's bounty rose from ${s.bountyJump.from.toLocaleString()} to ${s.bountyJump.to.toLocaleString()} berries and the posters are out. Have people react (crew celebrating, locals staring, hunters taking note).`);
    s.bountyJump.told = true;
  }
  return { state: s, hints, tick };
}

// Applies the AI's event fields. Untrusted input: validated like applyResult.
export function applyEventResult(state, result) {
  const s = structuredClone(state);
  const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const deed = (text, kind, targets, notoriety) => s.deeds.push({ day: s.day, text, kind, targets, notoriety, location: s.location });

  // Leaving the island abandons its arc.
  if (s.arc && s.location !== s.arc.location) {
    s.arcs.push({ title: s.arc.title, location: s.arc.location, villain: s.arc.villain, outcome: "left", day: s.day });
    s.arc = null;
  }
  // Island-bound events (Buster Call…) end when the player sails away from that island.
  const local = s.bigEvent && BIG_EVENTS.find((e) => e.id === s.bigEvent.id)?.local;
  if (local && s.location !== s.bigEvent.location) {
    const where = LOCATIONS[s.bigEvent.location]?.name || "the island";
    const outcome = `Escaped ${where} before it was over.`;
    s.majorEvents.push({ title: s.bigEvent.title, outcome, day: s.day });
    s.news.push({ day: s.day, text: `${s.bigEvent.title.toUpperCase()} AT ${where.toUpperCase()}: ${s.player.name} slipped away.` });
    s.lastBigEventDay = s.day;
    s.bigEvent = null;
  }
  const start = result?.arc_start;
  if (start && !s.arc && str(start.title, 80) && !s.arcs.some((a) => a.location === s.location)) {
    s.arc = {
      title: str(start.title, 80), villain: str(start.villain, 60) || "Unknown villain",
      villainPower: clamp(Math.round(num(start.villain_power) || 30), 1, 100),
      hook: str(start.hook, 240), location: s.location, stage: 0, day: s.day,
    };
  } else if (s.arc && result?.arc_advance === true) {
    s.arc.stage = Math.min(3, s.arc.stage + 1);
  }
  if (s.arc && ["won", "lost"].includes(result?.arc_end)) {
    const won = result.arc_end === "won";
    s.arcs.push({ title: s.arc.title, location: s.arc.location, villain: s.arc.villain, outcome: result.arc_end, day: s.day });
    if (won) gainXp(s, 100 + s.arc.villainPower * 2);
    deed(`${won ? "Ended" : "Lost"} the "${s.arc.title}" arc at ${LOCATIONS[s.arc.location]?.name}${won ? `, defeating ${s.arc.villain}` : ""}`, won ? "defeated" : "lost_to", [s.arc.villain], won ? 2 : 1);
    s.arc = null;
  }

  const found = str(result?.fruit_found, 80);
  if (found) {
    s.fruitRumors = s.fruitRumors.filter((r) => r.fruit !== found);
    if (!s.player.items.includes(`Devil Fruit: ${found}`)) s.player.items.push(`Devil Fruit: ${found}`);
  }
  const lost = str(result?.fruit_lost, 80);
  const rumor = s.fruitRumors.find((r) => r.fruit === lost);
  if (rumor) {
    s.fruitRumors = s.fruitRumors.filter((r) => r !== rumor);
    s.news.push({ day: s.day, text: `${rumor.seeker || "A rival"} has claimed the ${rumor.fruit}!` });
  }

  if (s.bigEvent && typeof result?.big_event_end === "string" && result.big_event_end.trim()) {
    const outcome = str(result.big_event_end, 200);
    s.majorEvents.push({ title: s.bigEvent.title, outcome, day: s.day });
    s.news.push({ day: s.day, text: `${s.bigEvent.title.toUpperCase()} ENDS: ${outcome}` });
    deed(`Took part in the ${s.bigEvent.title}: ${outcome}`, "other", [], 3);
    gainXp(s, 120);
    s.lastBigEventDay = s.day;
    s.bigEvent = null;
  }
  return s;
}

// Re-applies a turn whose reply was shown raw because it failed to parse at the time (now
// repairable). Its changes apply to the current state and the raw log entry is replaced in place
// by the narration.
export function applyMissedTurn(state, index, parsed) {
  const before = state.log.length;
  const next = applyEventResult(applyResult(state, parsed, ""), parsed);
  const added = next.log.slice(before);
  next.log = [...next.log.slice(0, index), ...added, ...next.log.slice(index + 1, before)];
  return next;
}
