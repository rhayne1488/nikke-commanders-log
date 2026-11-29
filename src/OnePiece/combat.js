// Turn-based dice combat, resolved locally so fights follow the power scale instead of the AI's mood.
// The AI only narrates the aftermath. rng is injectable for tests.
import { clamp, gainXp, powerOf, statMod } from "./state.js";

const d20 = (rng) => 1 + Math.floor(rng() * 20);
const oppMaxHp = (power) => Math.round(60 + power * 1.5);

export const MOVES = [
  { id: "strike", label: "Strike", hint: "Basic attack with your fighting style." },
  { id: "fruit", label: "Devil Fruit", hint: "+3 to hit, +40% damage.", needs: (p) => !!p.fruit },
  { id: "armament", label: "Armament Haki", hint: "Big damage; hits Logia users.", needs: (p) => p.haki.armament >= 1 },
  { id: "observation", label: "Observation Haki", hint: "Read their next move: dodge much more for 2 rounds.", needs: (p) => p.haki.observation >= 1 },
  { id: "conqueror", label: "Conqueror's Haki", hint: "Can knock out much weaker foes instantly.", needs: (p) => p.haki.conqueror >= 1 },
  { id: "defend", label: "Defend", hint: "Halve damage, recover a little." },
  { id: "flee", label: "Flee", hint: "Speed check to escape." },
];

export function startCombat(state, { name, power }) {
  const p = clamp(Math.round(Number(power) || 20), 1, 100);
  return {
    ...state,
    combat: { opponent: name, oppPower: p, startPower: powerOf(state.player), oppHp: oppMaxHp(p), oppMaxHp: oppMaxHp(p), round: 1, foresight: 0, log: [`⚔ ${name} (power ${p}) squares off against you!`], over: null },
  };
}

// One round: the player's move, then the opponent's counter. Returns a new state.
export function combatRound(state, moveId, rng = Math.random) {
  const s = structuredClone(state);
  const c = s.combat;
  const pl = s.player;
  if (!c || c.over) return s;
  const pPow = powerOf(pl);
  const log = [];
  const move = MOVES.find((m) => m.id === moveId);
  if (!move || (move.needs && !move.needs(pl))) return s;

  if (moveId === "flee") {
    const ok = d20(rng) + statMod(pl.stats.speed) + pl.level / 2 >= d20(rng) + c.oppPower / 8;
    log.push(ok ? "You break away and escape!" : "You try to run, but they cut you off!");
    if (ok) c.over = "fled";
  } else if (moveId === "conqueror" && pPow >= c.oppPower + 20) {
    log.push(`Your will crashes over ${c.opponent} — they collapse, foaming at the mouth!`);
    c.oppHp = 0;
  } else if (moveId === "observation") {
    c.foresight = 2;
    log.push(`You read ${c.opponent}'s killing intent before it moves.`);
  } else if (moveId === "defend") {
    pl.hp = Math.min(pl.maxHp, pl.hp + 3);
    log.push("You brace yourself and catch your breath.");
  } else {
    const bonus = { strike: 0, fruit: 3, armament: 2, conqueror: 1 }[moveId] ?? 0;
    const atk = d20(rng) + pPow / 5 + bonus;
    const def = d20(rng) + c.oppPower / 5;
    if (atk >= def) {
      let dmg = 8 + pPow / 4;
      if (moveId === "fruit") dmg *= 1.4;
      if (moveId === "armament") dmg *= 1.3 + pl.haki.armament * 0.1;
      if (moveId === "conqueror") dmg *= 1.2 + pl.haki.conqueror * 0.15;
      dmg = Math.round(dmg);
      c.oppHp = Math.max(0, c.oppHp - dmg);
      log.push(`${move.label} lands for ${dmg} damage!`);
    } else {
      log.push(`${move.label} misses — ${c.opponent} is too quick.`);
    }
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
    const dodge = c.foresight > 0 ? 6 : 0;
    const guard = moveId === "defend";
    const atk = d20(rng) + c.oppPower / 5;
    const def = d20(rng) + pPow / 5 + dodge + (guard ? 3 : 0);
    if (atk >= def) {
      let dmg = Math.round(6 + c.oppPower / 4);
      if (guard) dmg = Math.round(dmg / 2);
      pl.hp = Math.max(0, pl.hp - dmg);
      log.push(`${c.opponent} hits you for ${dmg}!`);
    } else {
      log.push(dodge ? `You see it coming and slip past ${c.opponent}'s attack.` : `You dodge ${c.opponent}'s attack.`);
    }
    if (c.foresight > 0) c.foresight -= 1;
    if (pl.hp <= 0) { c.over = "lost"; log.push("Everything goes black…"); }
  }

  c.round += 1;
  c.log = [...c.log, ...log].slice(-40);
  return s;
}

// Text handed to the Game Master after the fight so it narrates consequences.
export function combatSummary(state) {
  const c = state.combat;
  const outcome = { won: `I defeated ${c.opponent}`, lost: `I was defeated by ${c.opponent}`, fled: `I escaped from ${c.opponent}` }[c.over] || `The fight with ${c.opponent} was interrupted`;
  return `[FIGHT RESULT — already resolved with dice; my HP is already applied, so use hp_change 0] ${outcome} after ${c.round - 1} rounds. ${c.opponent} ended at ${c.oppHp}/${c.oppMaxHp} HP. Narrate the aftermath and its consequences (deeds, relationships, bounty, how onlookers react).`;
}
