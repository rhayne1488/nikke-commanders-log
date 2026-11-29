// Turn-based dice combat, resolved locally so fights follow the power scale instead of the AI's mood.
// The AI only narrates the aftermath. rng is injectable for tests.
import { FRUIT_TECHNIQUES, SPECIAL_TECHNIQUES, STYLE_TECHNIQUES } from "./data/techniques.js";
import { TACTICS } from "./data/world.js";
import { FACTIONS } from "./data/world.js";
import { clamp, findCharacter, gainXp, isWorldGov, powerOf, statMod } from "./state.js";

const d20 = (rng) => 1 + Math.floor(rng() * 20);
const oppMaxHp = (power) => Math.round(60 + power * 1.5);
const baseDamage = (pPow) => 8 + pPow / 4;

export const MOVES = [
  { id: "strike", label: "Strike", hint: "Basic attack." },
  { id: "conqueror", label: "Conqueror's Haki", hint: "Knocks out much weaker foes instantly.", needs: (p) => p.haki.conqueror >= 1 },
  { id: "defend", label: "Defend", hint: "Halve damage, recover a little." },
  { id: "flee", label: "Flee", hint: "Speed check to escape." },
];

// Named attacks the player knows right now (style, fruits, Haki, and ones learned in the story).
// Tier i: damage ×(1.2 + 0.35·i), +(1 + i) to hit, uses per fight: unlimited / 2 / 1.
const tier = (name, i, source, desc = "") => ({ name, source, desc, dmg: 1.2 + 0.35 * i, hit: 1 + i, uses: i === 0 ? 99 : i === 1 ? 2 : 1 });
const SPECIAL_TIER = { "Hardened Fist": 0, "Ryuo: Emission": 1, "Internal Destruction": 2, "Conqueror's Coating": 2, "Divine Departure": 4 };

export function knownTechniques(state) {
  const p = state.player;
  const out = [];
  (STYLE_TECHNIQUES[p.style] || []).forEach(([n, lvl], i) => { if (p.level >= lvl) out.push(tier(n, i, "style")); });
  for (const fruit of [p.fruit, ...(p.extraFruits || [])].filter(Boolean)) {
    const short = fruit.split(" (")[0].replace(/ no Mi.*$/, "");
    const list = FRUIT_TECHNIQUES[fruit] || [[`${short} Strike`, 1], [`${short} Burst`, 5], [`${short}: Full Power`, 10]];
    list.forEach(([n, lvl], i) => { if (p.level >= lvl) out.push(tier(n, i, "fruit")); });
    if (state.training?.awakened && fruit === p.fruit) out.push(tier(`Awakened ${short}`, 3, "fruit"));
  }
  for (const [n, ok, desc] of SPECIAL_TECHNIQUES) if (ok(p)) out.push(tier(n, SPECIAL_TIER[n] ?? 1, "haki", desc));
  for (const t of p.techniques || []) out.push(tier(t.name, 1, "custom", t.desc));
  return out;
}

// Starts a fight. The chosen battle preparation is rolled first: d20 + stat modifier + half level
// against 10 + foe power / 8. It helps on success and hurts on failure; the foe's power never changes.
export function startCombat(state, { name, power }, tacticId = "headon", rng = Math.random) {
  const s = structuredClone(state);
  const pw = clamp(Math.round(Number(power) || 20), 1, 100);
  const pl = s.player;
  const pPow = powerOf(pl);
  const c = { opponent: name, oppPower: pw, startPower: pPow, oppHp: oppMaxHp(pw), oppMaxHp: oppMaxHp(pw), round: 1, foresight: 0, used: {}, oppHit: 0, oppHitRounds: 0, ally: null, log: [`⚔ ${name} (power ${pw}) squares off against you!`], over: null };
  const t = TACTICS.find((x) => x.id === tacticId && (!x.needsCrew || s.crew.length)) || TACTICS[0];
  if (t.stat) {
    const roll = d20(rng) + statMod(pl.stats[t.stat]) + Math.floor(pl.level / 2);
    const dc = 10 + Math.floor(pw / 8);
    const ok = roll >= dc;
    const head = `🎲 ${t.label}: ${roll} vs ${dc} — ${ok ? "success!" : "failed."}`;
    const ally = [...s.crew].sort((a, b) => (findCharacter(b.name, s.era)?.power || 20) - (findCharacter(a.name, s.era)?.power || 20))[0];
    if (t.id === "flank" && ok) { c.ally = { name: ally.name, power: findCharacter(ally.name, s.era)?.power || 20, rounds: 3 }; c.log.push(`${head} ${ally.name} circles around to their flank.`); }
    if (t.id === "flank" && !ok) { ally.morale = clamp(ally.morale - 10, 0, 100); c.log.push(`${head} ${ally.name} is spotted and knocked aside.`); }
    if (t.id === "ambush" && ok) { const d = Math.round(baseDamage(pPow) * 1.5); c.oppHp -= d; c.log.push(`${head} You strike from hiding for ${d}!`); }
    if (t.id === "ambush" && !ok) { const d = Math.round(6 + pw / 4); pl.hp = Math.max(1, pl.hp - d); c.log.push(`${head} They saw you coming and hit you for ${d}.`); }
    if (t.id === "trap" && ok) { const d = Math.round(c.oppMaxHp * 0.2); c.oppHp -= d; c.log.push(`${head} The trap springs for ${d}!`); }
    if (t.id === "trap" && !ok) c.log.push(`${head} They walk right past it.`);
    if (t.id === "study" && ok) { c.foresight = 3; c.log.push(`${head} You've read their rhythm.`); }
    if (t.id === "study" && !ok) c.log.push(`${head} Their style gives nothing away.`);
    if (t.id === "taunt") { c.oppHit = ok ? -3 : 2; c.oppHitRounds = 3; c.log.push(`${head} ${ok ? "They're furious and swinging wild." : "They just smile and focus."}`); }
    c.tactic = `${t.label} (${ok ? "succeeded" : "failed"})`;
  }
  s.combat = c;
  return s;
}

// One round: the player's move, then the opponent's counter. Returns a new state.
export function combatRound(state, moveId, rng = Math.random) {
  const s = structuredClone(state);
  const c = s.combat;
  const pl = s.player;
  if (!c || c.over) return s;
  c.used ??= {};
  const pPow = powerOf(pl);
  const log = [];
  const tech = moveId.startsWith("tech:") ? knownTechniques(s).find((t) => t.name === moveId.slice(5)) : null;
  const move = tech ? { label: tech.name } : MOVES.find((m) => m.id === moveId);
  if (!move || (move.needs && !move.needs(pl)) || (tech && (c.used[tech.name] || 0) >= tech.uses)) return state;

  if (moveId === "flee") {
    const ok = d20(rng) + statMod(pl.stats.speed) + pl.level / 2 >= d20(rng) + c.oppPower / 8;
    log.push(ok ? "You break away and escape!" : "You try to run, but they cut you off!");
    if (ok) c.over = "fled";
  } else if (moveId === "conqueror" && pPow >= c.oppPower + 20) {
    log.push(`Your will crashes over ${c.opponent} — they collapse, foaming at the mouth!`);
    c.oppHp = 0;
  } else if (moveId === "defend") {
    pl.hp = Math.min(pl.maxHp, pl.hp + 3);
    log.push("You brace yourself and catch your breath.");
  } else {
    if (tech) c.used[tech.name] = (c.used[tech.name] || 0) + 1;
    const atk = d20(rng) + pPow / 5 + (tech?.hit || 0) + (moveId === "conqueror" ? 1 : 0);
    const def = d20(rng) + c.oppPower / 5;
    if (atk >= def) {
      const dmg = Math.round(baseDamage(pPow) * (tech?.dmg || (moveId === "conqueror" ? 1.2 + pl.haki.conqueror * 0.15 : 1)));
      c.oppHp = Math.max(0, c.oppHp - dmg);
      log.push(`${move.label} lands for ${dmg} damage!`);
    } else {
      log.push(`${move.label} misses — ${c.opponent} is too quick.`);
    }
  }

  // A flanking ally strikes too.
  if (!c.over && c.ally?.rounds > 0 && c.oppHp > 0) {
    const d = Math.round(4 + c.ally.power / 5);
    c.oppHp = Math.max(0, c.oppHp - d);
    c.ally.rounds -= 1;
    log.push(`${c.ally.name} strikes from the flank for ${d}!`);
  }

  if (!c.over && c.oppHp <= 0) {
    c.over = "won";
    log.push(`${c.opponent} goes down!`);
    // Beating someone weaker teaches little; beating someone stronger teaches a lot.
    c.xp = clamp(Math.round(50 + (c.oppPower - (c.startPower ?? pPow)) * 5), 5, 400);
    const levels = gainXp(s, c.xp);
    log.push(`+${c.xp} XP${levels ? ` — LEVEL UP! You are now level ${pl.level}.` : ""}`);
  }

  // Opponent's turn.
  if (!c.over) {
    // Observation Haki is passive: much weaker foes can't touch you; near your level it adds +2 dodge
    // per Haki level; only someone stronger lands hits often.
    const obs = pl.haki.observation;
    const untouchable = obs >= 1 && c.oppPower <= pPow - 10;
    const dodge = c.foresight > 0 ? 6 : 0;
    const guard = moveId === "defend";
    const atk = d20(rng) + c.oppPower / 5 + (c.oppHitRounds > 0 ? c.oppHit : 0);
    const def = d20(rng) + pPow / 5 + dodge + obs * 2 + (guard ? 3 : 0);
    if (untouchable) {
      log.push(`Your Observation Haki reads every move — ${c.opponent} can't touch you.`);
    } else if (atk >= def) {
      let dmg = Math.round(6 + c.oppPower / 4);
      if (guard) dmg = Math.round(dmg / 2);
      pl.hp = Math.max(0, pl.hp - dmg);
      log.push(`${c.opponent} hits you for ${dmg}!`);
    } else {
      log.push(dodge || obs ? `You see it coming and slip past ${c.opponent}'s attack.` : `You dodge ${c.opponent}'s attack.`);
    }
    if (c.foresight > 0) c.foresight -= 1;
    if (c.oppHitRounds > 0) c.oppHitRounds -= 1;
    if (pl.hp <= 0) { c.over = "lost"; log.push("Everything goes black…"); }
  }

  c.round += 1;
  c.log = [...c.log, ...log].slice(-40);
  return s;
}

// ── After a win: what happens to the loser. Strong foes are hard to hold or kill even when beaten. ──
export const FATES = [
  { id: "spare", label: "Leave them beaten", status: "knocked out", desc: "They're out cold. They'll wake up — and remember." },
  { id: "capture", label: "Capture them", status: "captured", desc: "Tie them up. Bounty hunters and Marines collect the reward." },
  { id: "kill", label: "Finish them", status: "dead", desc: "Permanent. Their crew and the world will react." },
];

export function fateChance(state, fateId) {
  const c = state.combat;
  if (fateId === "spare") return 100;
  const gap = Math.max(0, c.oppPower - (c.startPower ?? powerOf(state.player)));
  const legend = Math.max(0, c.oppPower - 60);
  const help = fateId === "capture" && state.crew.length ? 10 : 0;
  return clamp(Math.round((fateId === "capture" ? 75 : 85) - gap * 2 - legend * 1.5 + help), 5, 95);
}

// Rolls the chosen fate; failure means they escape. Records it and applies the consequences.
export function decideFate(state, fateId, rng = Math.random) {
  const s = structuredClone(state);
  const c = s.combat;
  const fate = FATES.find((f) => f.id === fateId);
  if (!c || c.over !== "won" || c.fate || !fate) return state;
  const chance = fateChance(state, fateId);
  const ok = rng() * 100 < chance;
  const status = ok ? fate.status : "escaped";
  const name = c.opponent;
  const canon = findCharacter(name, s.era);
  c.fate = { choice: fateId, status, chance };
  c.log.push({ "knocked out": `${name} lies unconscious.`, captured: `${name} is bound and captured!`, dead: `${name} will never get up again.`, escaped: `${name} breaks free and escapes, swearing revenge!` }[status]);
  s.fates[name] = { status, day: s.day, by: fateId, location: s.location, power: c.oppPower };
  const deed = (text, kind, notoriety) => s.deeds.push({ day: s.day, text, kind, targets: [name], notoriety, location: s.location });
  if (status === "dead") {
    s.whereabouts[name] = "deceased";
    deed(`Killed ${name}`, "defeated", c.oppPower >= 70 ? 3 : canon ? 2 : 1);
    if (canon && FACTIONS[canon.faction]) s.factions[canon.faction] = clamp((s.factions[canon.faction] || 0) - 40, -100, 100);
  } else if (status === "captured") {
    s.whereabouts[name] = "captured";
    deed(`Captured ${name}`, "defeated", canon ? 2 : 1);
    if (canon?.bounty && (isWorldGov(s) || s.player.bounty === 0)) { s.player.berries += canon.bounty; c.fate.reward = canon.bounty; c.log.push(`You collect the ฿${canon.bounty.toLocaleString()} bounty.`); }
    if (isWorldGov(s)) s.allegiance.merit += 20;
  } else if (status === "escaped") {
    s.relations[name] = { ...(s.relations[name] || { attitude: 0, note: "", bond: "" }), attitude: clamp((s.relations[name]?.attitude || 0) - 20, -100, 100), note: "Escaped after you beat them — wants revenge" };
  }
  return s;
}

// Text handed to the Game Master after the fight so it narrates consequences.
export function combatSummary(state) {
  const c = state.combat;
  const outcome = { won: `I defeated ${c.opponent}`, lost: `I was defeated by ${c.opponent}`, fled: `I escaped from ${c.opponent}` }[c.over] || `The fight with ${c.opponent} was interrupted`;
  const used = Object.keys(c.used || {});
  return `[FIGHT RESULT — already resolved with dice; my HP is already applied, so use hp_change 0] ${outcome} after ${c.round - 1} rounds. ${c.opponent} ended at ${c.oppHp}/${c.oppMaxHp} HP.${c.tactic ? ` Battle plan: ${c.tactic}.` : ""}${used.length ? ` Techniques I used: ${used.join(", ")}.` : ""}${c.ally ? ` ${c.ally.name} fought on the flank.` : ""}${c.fate ? ` Afterward I chose to ${FATES.find((f) => f.id === c.fate.choice)?.label.toLowerCase()} (${c.fate.chance}% chance): ${{ "knocked out": `${c.opponent} is knocked out and will wake up later`, captured: `${c.opponent} is now my captive${c.fate.reward ? ` and I collected their ${c.fate.reward.toLocaleString()} berry bounty` : ""}`, dead: `${c.opponent} is DEAD — permanently`, escaped: `${c.opponent} broke free and escaped, swearing revenge` }[c.fate.status]}.` : ""} Narrate the aftermath and its consequences (deeds, relationships, bounty, how onlookers react).`;
}
