// Game-side events the AI Game Master must weave in: island story arcs, Devil Fruit rumors,
// crew backstory moments and rare world-shaking events. Code rolls the dice (rng injectable for
// tests); the AI only narrates. Pure JS.
import { FRUIT_MOTIVES, LOCATIONS, MISSIONS, RANDOM_FRUITS, ROAD_PONEGLYPHS, WG_MEMBERS, seaFoes } from "./data/world.js";
import { fruitTier } from "./data/fruitPassives.js";
import { applyResult, canonName, fruitId, clamp, hasPoneglyphReader, controlOf, difficultyOf, isWarlord, powerOf, runEmperorWeek, emperorDue, crownEmperor, runFleetWeek, warlordOfferDue, ROAD_LOCS, findCharacter, rosterFor, fameOf, gainXp, isWorldGov, newMap, num, tidyFruits, pursuitEvent, whereOf, wgTruce, worldTickDue, captives, hasKeel, regionOf, roamWeek, sendOnTheWay, claimFruit } from "./state.js";

export const ARC_STAGES = ["Setup", "Rising Tension", "Climax", "Resolution"];
const MAX_RUMORS = 3;
const EVENT_DAYS = 7; // an active big event ends on its own after this many days

// Big events brew for a few days (omens, rumors) before they begin, and only happen where they
// make sense for whoever rules the island.
const ruler = (s) => controlOf(s, s.location);
export const BIG_EVENTS = [
  { id: "bustercall", local: true, title: "Buster Call", desc: "Five Vice Admirals and ten battleships are ordered to wipe the player's current island off the map.",
    omen: "Marine battleships are massing on the horizon; News Coos whisper of an order from the Five Elders.",
    when: (s) => fameOf(s).score >= 45 && !isWorldGov(s) && !wgTruce(s) && !["marines", "celestial", "worldgov"].includes(ruler(s)) },
  { id: "war", title: "War of the Best", desc: "The Marines and an Emperor's fleet clash in an all-out war. Everyone must choose a side.",
    omen: "Marine fleets and an Emperor's armada are gathering; the papers talk of nothing else.",
    when: (s) => s.day >= 180 && !s.warDone }, // world-changing: once a game, like Marineford
  { id: "emperors", title: "Clash of Emperors", desc: "Two Emperors' crews collide. The seas shake and territories change hands.",
    omen: "Two Emperors' crews have been spotted on a collision course in the New World.", when: (s) => LOCATIONS[s.location]?.sea === "newworld" },
  { id: "reverie", title: "The Reverie", desc: "The world's kings gather at Mary Geoise. Plots, assassinations and revelations spread across the seas.",
    omen: "Royal ships sail toward the Holy Land; rumors of secret agendas fill the papers.", when: () => true },
  { id: "breakout", title: "Impel Down Breakout", desc: "A mass escape from Impel Down floods the seas with legendary criminals.",
    omen: "Strange riots and quakes are reported from deep inside Impel Down.", when: () => true },
  { id: "celestial", local: true, title: "A Celestial Dragon Visits", desc: "A Celestial Dragon arrives on the player's island with an Admiral escort, enslaving anyone who displeases them.",
    omen: "Marines are clearing the streets and posting notices: a Celestial Dragon is coming.",
    when: (s) => WG_MEMBERS.has(ruler(s)) && s.location !== "maryGeoise" },
  { id: "festival", local: true, title: "Pirates Festival", desc: "A grand pirate festival: crews from every sea race for a legendary treasure while the Marines close in.",
    omen: "Posters announce a legendary Pirates Festival; crews are flocking in.",
    when: (s) => !isWorldGov(s) && !WG_MEMBERS.has(ruler(s)) },
];

const pickWith = (arr, rng) => arr[Math.floor(rng() * arr.length)];

// Why someone would hunt a fruit (blank: they wouldn't). See FRUIT_MOTIVES.
export const motiveOf = (c) => FRUIT_MOTIVES[c.name] || FRUIT_MOTIVES[c.faction] || "";
// Who would go after a fruit at an island: people with a reason to hunt fruits, free to sail, and close by —
// in the same part of the world, unless the fruit is A tier or better and worth the voyage.
export function fruitHunters(s, location, fruit) {
  const worthIt = ["S+", "S", "A"].includes(fruitTier(fruit));
  const busy = new Set(s.fruitRumors.map((r) => r.seeker));
  const held = new Set(captives(s));
  return rosterFor(s.era).filter((c) => {
    if (!motiveOf(c) || c.power < 40 || c.power > 85 || busy.has(c.name) || held.has(c.name) || s.crew.some((m) => m.name === c.name)) return false;
    const where = whereOf(s, c);
    if (!LOCATIONS[where] || (where === "impeldown" && c.faction !== "impeldown")) return false; // dead, unknown, or a prisoner
    return worthIt || regionOf(where) === regionOf(location);
  });
}

function spawnRumor(s, rng) {
  if (s.fruitRumors.length >= MAX_RUMORS) return "";
  const taken = new Set([s.player.fruit, ...s.fruitRumors.map((r) => r.fruit), ...s.player.items, ...(s.fruitsForSale || []).map((f) => f.fruit)]);
  const fruits = RANDOM_FRUITS.filter((f) => !taken.has(f) && !taken.has(`Devil Fruit: ${f}`));
  if (!fruits.length) return "";
  const places = Object.keys(LOCATIONS).filter((id) => !["laughtale", "maryGeoise"].includes(id) && id !== s.location); // Mary Geoise: a fruit there is out of anyone's reach
  const fruit = pickWith(fruits, rng);
  const location = pickWith(places, rng);
  const seeker = pickWith(fruitHunters(s, location, fruit), rng);
  const rumor = { fruit, location, seeker: seeker?.name || "", why: seeker ? motiveOf(seeker) : "", day: s.day, expires: s.day + 21 };
  s.fruitRumors.push(rumor);
  if (seeker) sendOnTheWay(s, seeker.name, whereOf(s, seeker), location);
  return `DEVIL FRUIT RUMOR: word spreads that the ${rumor.fruit} is hidden at ${LOCATIONS[rumor.location].name}${rumor.seeker ? `, and ${rumor.seeker} is already hunting for it ${rumor.why}` : ""}. Let the player hear it (news or gossip).`;
}

// Crew missions whose day has come: roll success from the base odds plus the team's power, apply the
// reward, and bring the crew home. Returns GM hints. Mutates s.
export function resolveMissions(s, rng = Math.random) {
  const hints = [];
  for (const m of s.missions.filter((x) => s.day >= x.until)) {
    const def = MISSIONS.find((d) => d.id === m.kind);
    const team = s.crew.filter((c) => m.crew.includes(c.name));
    const chance = clamp(def.odds + team.reduce((n, c) => n + (c.power || 0), 0) / 250, 0.1, 0.9);
    const ok = rng() < chance;
    const who = m.crew.join(" & ");
    let result = "";
    if (ok && m.kind === "fruit") {
      const rumor = s.fruitRumors[0];
      const taken = new Set([s.player.fruit, ...s.player.items]);
      const pool = RANDOM_FRUITS.filter((f) => !taken.has(f) && !taken.has(`Devil Fruit: ${f}`));
      const fruit = rumor?.fruit || pool[Math.floor(rng() * pool.length)];
      if (rumor) s.fruitRumors = s.fruitRumors.filter((r) => r !== rumor);
      if (fruit) { s.player.items.push(`Devil Fruit: ${fruit}`); result = `they bring back the ${fruit}! It's in your items.`; }
    } else if (ok && m.kind === "poneglyph" && m.target in s.poneglyphs) {
      s.poneglyphRubbings[m.target] = true;
      if (hasPoneglyphReader(s)) { s.poneglyphs[m.target] = true; delete s.poneglyphRubbings[m.target]; }
      result = `they bring back a rubbing of ${ROAD_PONEGLYPHS.find((r) => r.id === m.target)?.name}!`;
    } else if (ok && m.kind === "treasure") {
      const loot = Math.round((5e6 + team.reduce((n, c) => n + (c.power || 0), 0) * 4e5) * (0.6 + rng()));
      s.player.berries += loot;
      result = `they come back with ฿${loot.toLocaleString()} in treasure.`;
    } else if (ok && m.kind === "scout") {
      const rumor = spawnRumor(s, rng);
      result = "they bring back fresh intelligence.";
      if (rumor) hints.push(rumor);
    }
    for (const c of team) c.morale = clamp(c.morale + (ok ? 6 : -8), 0, 100);
    const line = ok && result ? `${who} returned: ${result}` : `${who} returned empty-handed from "${m.goal}".`;
    s.news.push({ day: s.day, text: `Crew: ${line}` });
    hints.push(`CREW MISSION RETURN (resolved by the game): ${who} came back from their mission "${m.goal}" — ${ok && result ? `SUCCESS: ${result}` : "it FAILED; they're tired and a bit bruised"}. They're back with the player now. Narrate their return and what happened out there.`);
  }
  s.missions = s.missions.filter((x) => s.day < x.until);
  return hints;
}

// Rolls this turn's events. Returns the updated state and hints for the GM prompt.
export function rollEvents(state, rng = Math.random) {
  const s = structuredClone(state);
  const hints = [];
  // Rumors go cold after three weeks: the rival hunter got it, or the trail vanished.
  for (const r of s.fruitRumors.filter((x) => s.day >= (x.expires ?? x.day + 21))) claimFruit(s, r);
  s.fruitRumors = s.fruitRumors.filter((x) => s.day < (x.expires ?? x.day + 21));
  // A hunter sails to where the fruit is (taking the real travel time), unless dead, captured or in your crew.
  for (const r of s.fruitRumors) {
    const c = r.seeker && findCharacter(r.seeker, s.era);
    const where = c && whereOf(s, c);
    if (!c || s.crew.some((m) => m.name === c.name) || !LOCATIONS[where] || where === r.location || s.enroute[c.name]?.to === r.location) continue;
    sendOnTheWay(s, c.name, where, r.location);
  }
  hints.push(...resolveMissions(s, rng));

  // Foes left knocked out may be arrested by the Marines before they recover (5 days).
  for (const [name, f] of Object.entries(s.fates)) {
    if (f.status !== "knocked out" || !f.location) continue;
    const canon = findCharacter(name, s.era);
    if (canon && WG_MEMBERS.has(canon.faction)) { if (s.day - f.day > 5) f.status = "recovered"; continue; }
    const odds = marinePresence(s, f.location) * 0.3 * ((f.power ?? canon?.power ?? 20) >= 70 ? 0.2 : 1);
    if (rng() < odds) {
      f.status = "arrested";
      s.whereabouts[name] = "impeldown";
      s.news.push({ day: s.day, text: `Marines arrest ${name} at ${LOCATIONS[f.location]?.name || "an island"}!` });
    } else if (s.day - f.day > 5) {
      f.status = "recovered";
    }
  }

  // Trouble on one island draws an escalating Marine response.
  const heat = marineHeat(s);
  if (heat.chance > 0 && rng() < heat.chance) {
    s.heatResponses = { loc: s.location, count: (s.heatResponses?.loc === s.location ? s.heatResponses.count : 0) + 1, day: s.day };
    // Admirals are rare: only for big bounties, and even then usually a Vice Admiral comes.
    const admiral = heat.tierIndex >= 2 && s.player.bounty >= 300000000 && rng() < 0.3;
    if (heat.tierIndex >= 2 && !admiral) heat.tier = RESPONSE_TIERS[1];
    hints.push(`MARINE RESPONSE: ${heat.tier} arrives at ${LOCATIONS[s.location]?.name} because of the trouble the player has caused here (${heat.days} days, big acts on this island). Have them confront the player; use combat_start for their leader if it comes to a fight.`);
  }

  // Laying a hand on a Celestial Dragon (or freeing their slaves) brings an Admiral — always.
  const sacrilege = s.deeds.filter((d) => d.day >= s.day - 1 && d.notoriety >= 1 && (d.kind === "freed"
    || d.targets.some((t) => findCharacter(t, s.era)?.faction === "celestial") || /celestial dragon/i.test(d.text)) && ["defeated", "insulted", "freed", "robbed"].includes(d.kind));
  if (sacrilege.length && (s.celestialStruck == null || s.day - s.celestialStruck > 30) && !isWorldGov(s)) {
    s.celestialStruck = s.day;
    s.factions.celestial = clamp((s.factions.celestial || 0) - 50, -100, 100);
    s.heatResponses = { loc: s.location, count: 2, day: s.day };
    hints.push("ADMIRAL DISPATCHED: the player struck at a Celestial Dragon (or freed their slaves). An Admiral is sent to this island at once, with a fleet. This is the most dangerous thing a person can do in this world — make it feel that way.");
  }
  if (s.location === "sabaody" && s.arrivedDay === s.day && rng() < 0.5) {
    hints.push("SABAODY: the Human Auctioning House holds an auction today — Celestial Dragons in the front row, people in chains on the stage. Show it; let the player decide whether to look away.");
  }
  if (s.player.voice && !s.player.voiceKnown && ROAD_LOCS.has(s.location)) {
    s.player.voiceKnown = true;
    hints.push("VOICE OF ALL THINGS: near the Poneglyph the player suddenly HEARS it — words in their head, the voice of the stone. Like Roger and Oden, they hear the Voice of All Things. Make it a quiet, eerie moment.");
  }

  const pursuit = pursuitEvent(s, rng);
  if (pursuit) hints.push(`EVENT: ${pursuit}`);

  const tick = worldTickDue(s);
  if (tick) {
    hints.push("WORLD TICK: a week or more has passed. Add 1-2 news headlines about canon world events and move 1-3 canon characters (character_moves) as fits the story.");
    const roamed = roamWeek(s, rng);
    for (const m of roamed) s.news.push({ day: s.day, text: `Sighted: ${m.name} is sailing for ${LOCATIONS[m.to].name}.` });
    if (roamed.length) hints.push(`ON THE MOVE (decided by the game; they're travelling, not there yet): ${roamed.map((m) => `${m.name} → ${LOCATIONS[m.to].name}`).join("; ")}. Mention it if news reaches the player.`);
    if (rng() < 0.6) { const r = spawnRumor(s, rng); if (r) hints.push(r); }
    const report = runFleetWeek(s, rng);
    const emp = runEmperorWeek(s, rng);
    report.push(...emp.lines); hints.push(...emp.hints);
    if (emperorDue(s)) hints.push(crownEmperor(s));
    if (s.fleet.some((u) => u.order === "intel")) { const r = spawnRumor(s, rng); if (r) report.push("Your scouts report a Devil Fruit rumor."); if (r) hints.push(r); }
    if (report.length) {
      for (const line of report) s.news.push({ day: s.day, text: `Fleet: ${line}` });
      hints.push(`FLEET REPORT (mention briefly): ${report.join(" ")}`);
    }
    if (warlordOfferDue(s, rng)) {
      s.warlordOffer = s.day;
      hints.push("WARLORD OFFER: a World Government envoy (CP agent or Vice Admiral) arrives offering the player a seat among the Seven Warlords of the Sea — a frozen bounty and immunity from the Marines, free to sail and plunder as a licensed pirate, in exchange for answering the Government's rare summons in a true crisis. Present the offer; the player answers with the game's Accept/Refuse buttons.");
    }
  }

  // Island arc: every island gets one; the climax is the villain fight.
  if (!s.arc && !s.voyage && !s.arcs.some((a) => a.location === s.location)) {
    hints.push("ISLAND ARC: this island has no story arc yet. When it fits, start one with arc_start: a local conflict with a villain (canon or original) that fits the island and era.");
  } else if (s.arc?.stage === 2 && !s.arc.beaten) {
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
  if (s.bigEvent?.phase === "brewing" && s.day >= s.bigEvent.startsDay) {
    s.bigEvent.phase = "active";
    hints.push(`BIG EVENT BEGINS: ${s.bigEvent.title} — ${s.bigEvent.desc} Make it dramatic and let the player's choices shape how it ends.`);
  } else if (s.bigEvent?.phase === "active" && s.day - s.bigEvent.startsDay >= EVENT_DAYS) {
    // The GM forgot to close it: the event runs its course without the player.
    s.majorEvents.push({ title: s.bigEvent.title, outcome: "It ran its course.", day: s.day });
    s.news.push({ day: s.day, text: `${s.bigEvent.title.toUpperCase()} IS OVER.` });
    hints.push(`BIG EVENT OVER: ${s.bigEvent.title} has ended. Mention its aftermath briefly; don't continue it.`);
    s.lastBigEventDay = s.day;
    s.bigEvent = null;
  } else if (s.bigEvent?.phase === "active" && s.day - s.bigEvent.startsDay >= EVENT_DAYS - 2) {
    hints.push(`WRAP UP: ${s.bigEvent.title} must end now. Resolve it this turn and set big_event_end.`);
  } else if (s.bigEvent?.phase === "brewing") {
    hints.push(`BREWING (starts in about ${s.bigEvent.startsDay - s.day} days): ${s.bigEvent.omen} Drop small signs of it; don't start it yet.`);
  } else if (!s.bigEvent && s.day >= 10 && s.day - num(s.lastBigEventDay) >= 20 && rng() < 0.04) {
    const e = pickWith(BIG_EVENTS.filter((x) => x.when(s)), rng);
    if (e) {
      s.bigEvent = { id: e.id, title: e.title, desc: e.desc, omen: e.omen, day: s.day, location: s.location, phase: "brewing", startsDay: s.day + 3 + Math.floor(rng() * 4) };
      s.news.push({ day: s.day, text: e.omen });
      hints.push(`OMEN: ${e.omen} Foreshadow it — it begins in a few days.`);
      if (e.id === "war") {
        s.warDone = true;
        // The one time the Government summons its Warlords, under threat of losing their seats.
        if (isWarlord(s)) {
          s.warlordCall = { day: s.day };
          hints.push("WARLORD SUMMONS: for this war the World Government calls every Warlord to fight beside the Marines and makes clear that any Warlord who refuses loses their seat. Present the summons; the player decides. If they refuse or stay away, set warlord_revoked true.");
        }
      }
    }
  }

  if (s.bountyJump && !s.bountyJump.told) {
    hints.push(`NEW WANTED POSTER: the player's bounty rose from ${s.bountyJump.from.toLocaleString()} to ${s.bountyJump.to.toLocaleString()} berries and the new poster just came out in the newspaper. Only people who read it know yet (the crew may spot it in the paper); most of the world still knows the old figure for about a week.`);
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
    const outcome = s.bigEvent.phase === "brewing" ? `It struck ${where} after the player had left.` : `Escaped ${where} before it was over.`;
    s.majorEvents.push({ title: s.bigEvent.title, outcome, day: s.day });
    s.news.push({ day: s.day, text: `${s.bigEvent.title.toUpperCase()} AT ${where.toUpperCase()}: ${s.player.name} slipped away.` });
    s.lastBigEventDay = s.day;
    s.bigEvent = null;
  }
  const start = result?.arc_start;
  if (start && !s.arc && !s.voyage && str(start.title, 80) && !s.arcs.some((a) => a.location === s.location)) { // no arcs at stops on the way
    s.arc = {
      title: str(start.title, 80), villain: canonName(str(start.villain, 60), s.era) || "Unknown villain",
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
    s.fruitRumors = s.fruitRumors.filter((r) => fruitId(r.fruit) !== fruitId(found)); // however the story spells it
    s.player.items.push(`Devil Fruit: ${found}`);
    tidyFruits(s.player); // its proper name, and never a second copy
  }
  const lost = str(result?.fruit_lost, 80);
  const rumor = lost && s.fruitRumors.find((r) => fruitId(r.fruit) === fruitId(lost));
  if (rumor) {
    s.fruitRumors = s.fruitRumors.filter((r) => r !== rumor);
    claimFruit(s, { ...rumor, seeker: rumor.seeker || "A rival" }); // the player lost the race: someone has it
  }

  if (s.bigEvent?.phase !== "brewing" && s.bigEvent && typeof result?.big_event_end === "string" && result.big_event_end.trim()) {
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

// How strongly the Marines watch an island: their bases and member states most, pirate territory least.
const PIRATE_TERRITORY = new Set(["bigmom", "blackbeard", "crossguild", "strawhat", "kuja", "wano", "beasts", "whitebeard", "revolutionary", "redhair"]);
export function marinePresence(s, loc) {
  const who = controlOf(s, loc);
  return who === "marines" ? 1 : WG_MEMBERS.has(who) ? 0.7 : PIRATE_TERRITORY.has(who) ? 0.15 : 0.4;
}

const RESPONSE_TIERS = [
  "A Marine patrol led by a local Captain",
  "A Vice Admiral's fleet",
  "An Admiral with a full fleet",
];

// Marines only respond to a MAJOR defeat on this island (a famous name, or a newspaper-level win),
// and give the player at least a day before they arrive. 5 days between responses.
export function majorActs(s) {
  return s.deeds.filter((d) => d.location === s.location && d.day >= (s.arrivedDay ?? s.day) && (
    d.notoriety >= 3 || (d.kind === "defeated" && d.targets.some((t) => { const c = findCharacter(t, s.era); return c && (c.power >= 40 || c.bounty >= 30000000); }))
  ));
}
export function marineHeat(s) {
  const none = { chance: 0, level: "none", tier: "", tierIndex: 0, days: 0 };
  if (isWorldGov(s) || isWarlord(s) || wgTruce(s)) return none;
  const acts = majorActs(s);
  if (!acts.length) return none;
  const since = s.day - Math.min(...acts.map((d) => d.day));
  const prior = s.heatResponses?.loc === s.location ? s.heatResponses : null;
  if (since < 1 || (prior && s.day - prior.day < 5)) return { ...none, level: "low" };
  const chance = clamp(((acts.length * 25 + since * 5) * marinePresence(s, s.location) * difficultyOf(s).heat) / 200, 0, 0.5);
  const tierIndex = Math.min(RESPONSE_TIERS.length - 1, prior?.count || 0);
  const level = chance < 0.12 ? "low" : chance < 0.25 ? "rising" : "high";
  return { chance, level, tier: RESPONSE_TIERS[tierIndex], tierIndex, days: since };
}

// ── Voyages: sometimes something happens at sea (about 1 voyage in 5). Resolved in code. ──
const d20 = (rng) => 1 + Math.floor(rng() * 20);
export function applyVoyage(state, from, rng = Math.random) {
  const a = LOCATIONS[from];
  const b = LOCATIONS[state.location];
  if (!a || !b || from === state.location) return state;
  const calm = [a.sea, b.sea].includes("calmbelt");
  // Sea Kings nest in the Calm Belt and sense any hull without a seastone keel (every Government ship has one).
  const keel = hasKeel(state);
  const crossing = calm || (a.sea === "newworld") !== (b.sea === "newworld");
  const seaKingPower = () => clamp(Math.max(30, seaFoes(state.location)[0]) + Math.floor(rng() * 30), 1, 100);
  const navigator = state.crew.some((m) => m.role === "Navigator");
  // The Knock Up Stream: the only way up to Skypiea is riding a geyser of seawater into the sky. Miss it and you crash back down.
  if (from === "jaya" && b.id === "skypiea" && rng() < (navigator ? 0.15 : 0.3)) {
    const s = structuredClone(state);
    s.location = "jaya";
    s.ship.hull = Math.max(0, s.ship.hull - 20);
    s.log.push({ role: "gm", text: `_⛵ At sea: you rode the Knock Up Stream, but it threw the ship off before the clouds and you crashed back near Jaya (hull −20).${navigator ? "" : " A navigator would read the stream better."} Try again._` });
    return s;
  }
  // The dive to Fish-Man Island: downdrafts in the deep and the monsters of the Sea Forest.
  if ([from, b.id].includes("fishman") && [from, b.id].includes("sabaody") && rng() < 0.4) {
    const s = structuredClone(state);
    if (rng() < 0.5) {
      const dmg = 10 + Math.floor(rng() * 15);
      s.ship.hull = Math.max(0, s.ship.hull - dmg);
      s.log.push({ role: "gm", text: `_⛵ Undersea: a downdraft dragged the coated ship into the dark, and the bubble nearly burst against the rocks (hull −${dmg})._` });
    } else {
      s.pendingCombat = { atSea: true, name: "Kraken", power: clamp(45 + Math.floor(rng() * 20), 1, 100) };
      s.log.push({ role: "gm", text: "_⛵ Undersea: a giant Kraken wraps its arms around your bubble!_" });
    }
    return s;
  }
  if (calm && !keel && rng() < 0.7) {
    const s = structuredClone(state);
    s.pendingCombat = { atSea: true, name: "Sea King", power: seaKingPower() };
    s.log.push({ role: "gm", text: "_⛵ At sea: the Calm Belt goes still… and a Sea King senses your hull and rises beneath the ship! (A Seastone Keel would hide you from them.)_" });
    return s;
  }
  const chance = (crossing ? 0.3 : 0.2) * (difficultyOf(state).id === "easy" ? 0.6 : 1);
  if (rng() >= chance) return state;
  const s = structuredClone(state);
  const note = (text) => s.log.push({ role: "gm", text: `_⛵ At sea: ${text}_` });
  const wild = ["paradise", "newworld", "calmbelt"].includes(a.sea) || ["paradise", "newworld", "calmbelt"].includes(b.sea);
  const r = rng();
  // Weather by sea: the New World's is insane; the Calm Belt has no wind at all, so no storms.
  const stormOdds = calm ? 0 : a.sea === "newworld" || b.sea === "newworld" ? 0.5 : 0.35;
  if (r < stormOdds) {
    // Storm: a navigation check. A navigator in the crew, a Log Pose and a map room help.
    const dc = b.sea === "newworld" ? 16 : wild ? 14 : 11;
    const roll = d20(rng) + Math.floor((s.player.stats.intellect - 10) / 2)
      + (s.crew.some((m) => m.role === "Navigator") ? 5 : 0) + (s.ship.upgrades.some((u) => u === "logpose" || u === "eternal") ? 2 : 0) + (s.ship.upgrades.includes("library") ? 2 : 0) + (s.player.items.includes("Eternal Pose") ? 5 : 0);
    if (roll >= dc) note(`a violent storm hit, but you read the sky and steered through (${roll} vs ${dc}).`);
    else {
      const dmg = 10 + Math.floor(rng() * 20);
      s.ship.hull = Math.max(0, s.ship.hull - dmg);
      note(`a storm battered the ship (${roll} vs ${dc}) — hull −${dmg}.${s.crew.some((m) => m.role === "Navigator") ? "" : " A navigator would have helped."}`);
    }
  } else if (r < 0.55 && wild && s.player.voice) {
    s.player.voiceKnown = true;
    note("a Sea King rose beside the ship — and you HEARD it speak. It looked at you, and sank away. (You hear the Voice of All Things.)");
  } else if (r < 0.55 && wild && !(calm && keel)) {
    s.pendingCombat = { atSea: true, name: "Sea King", power: seaKingPower() };
    note("a Sea King rises from the deep and lunges at the ship!");
  } else if (r < 0.75) {
    const [lo, hi] = seaFoes(state.location); // the sea decides, not you: the New World doesn't go easy on rookies
    s.pendingCombat = { atSea: true, name: "Rival pirate captain", power: lo + Math.floor(rng() * (hi - lo + 1)) };
    note("a pirate ship raises its flag and closes in to board you!");
  } else if (r < 0.85 && s.player.bounty > 0 && !isWorldGov(s) && !wgTruce(s) && powerOf(s.player) < seaFoes(state.location)[1] + 10) { // a warship won't charge someone who'd sink it
    s.pendingCombat = { atSea: true, name: "Marine Captain", power: clamp(seaFoes(state.location)[1] - 5 + Math.floor(rng() * 11), 5, 100) };
    note("a Marine warship recognizes your flag and opens fire!");
  } else if (r < 0.95) {
    note("you pulled a half-drowned castaway out of the water. They're grateful — and have a story to tell.");
  } else {
    const found = 200000 + Math.floor(rng() * 1800000);
    s.player.berries += found;
    const map = rng() < 0.4 ? newMap(s, rng) : "";
    if (map) s.player.items.push(map);
    note(`you fished a sealed chest out of the waves — ฿${found.toLocaleString()} inside${map ? `, and a ${map}` : ""}!`);
  }
  return s;
}
