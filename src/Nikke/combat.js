// Squad combat: the Commander gives orders, the deployed Nikkes fight. Dice, Code Chip elements,
// and the Burst chain (I → II → III, never skipping a stage) decide it.
import { BEATS, ELEMENTS } from "./data/world.js";
import { clamp, difficultyOf, findPerson, formOf, gainXp, growPower, statMod } from "./state.js";

export const MOVES = [
  { id: "fire", name: "Open Fire", desc: "Everyone shoots. Builds the Burst gauge." },
  { id: "core", name: "Target the Core", desc: "Tactics check: hit the core for heavy damage, or waste the volley." },
  { id: "cover", name: "Take Cover", desc: "Halve incoming fire; shoot less." },
  { id: "burst", name: "Burst!", desc: "Needs a full gauge. Burst I, II and III in the squad means Full Burst." },
  { id: "retreat", name: "Retreat", desc: "Tactics check to break off and get out." },
];

// What the enemy will do next round, shown before you pick an order. Each has an answer.
export const INTENTS = {
  volley: { label: "Taking aim", hint: "A normal attack on one Nikke." },
  charge: { label: "Charging a heavy shot", hint: "Double damage to one Nikke — Take Cover." },
  sweep: { label: "Winding up a sweep", hint: "Hits the whole squad — Take Cover." },
  exposed: { label: "Core exposed", hint: "Target the Core can't miss and hits harder; it barely fights back." },
  shield: { label: "Raising a shield", hint: "Gunfire barely scratches it. Burst breaks through; Take Cover to regroup and charge the gauge." },
};
const INTENT_WEIGHTS = [["volley", 35], ["charge", 20], ["sweep", 15], ["exposed", 15], ["shield", 15]];
function pickIntent(s, rng) {
  const team = deployed(s);
  let r = rng() * 100;
  const kind = INTENT_WEIGHTS.find(([, w]) => (r -= w) < 0)?.[0] || "volley";
  // Defenders draw fire.
  const target = team.find((m) => formOf(m)?.cls === "Defender" && rng() < 0.5) || team[Math.floor(rng() * team.length)];
  s.combat.intent = { kind, target: target?.name || "" };
}
// Who fires on a Burst: the first deployed Nikke of each stage, in chain order.
export const bursters = (s) => ["I", "II", "III"].map((b) => deployed(s).find((m) => formOf(m)?.burst === b)).filter(Boolean);

const d20 = (rng) => 1 + Math.floor(rng() * 20);
const deployed = (s) => s.squad.filter((m) => m.deployed && m.hp > 0);
export const avgPower = (team) => (team.length ? team.reduce((a, m) => a + m.power, 0) / team.length : 0);
// Each point of power gap makes the stronger side hit harder and shrug off more.
const gapFactor = (gap) => 1.035 ** gap;
export const fullBurstReady = (s) => ["I", "II", "III"].every((b) => deployed(s).some((m) => formOf(m)?.burst === b));

export function startCombat(state, { name, power, element, others = [] }, rng = Math.random) {
  const s = structuredClone(state);
  const p = findPerson(name);
  s.combat = {
    enemy: name, power: clamp(Math.round(p?.power ?? power ?? 20), 1, 100),
    element: ELEMENTS.includes(element) ? element : p?.element || ELEMENTS[Math.floor(rng() * ELEMENTS.length)],
    others: others.map((o) => `${o.name}${o.power ? ` (${o.power})` : ""}`).join(", "),
    hp: 100, gauge: 0, fullBurst: 0, round: 0, log: [`${name} engages! (power ${Math.round(p?.power ?? power ?? 20)})`], over: "",
  };
  delete s.pendingFight;
  pickIntent(s, rng);
  if (!deployed(s).length) s.combat.log.push("No Nikke is fit to fight — retreat or be torn apart.");
  return s;
}

export function combatRound(state, move, rng = Math.random) {
  const s = structuredClone(state);
  const c = s.combat;
  if (!c || c.over) return state;
  const team = deployed(s);
  const st = s.player.stats;
  c.round += 1;
  const log = [];
  const gap = c.power - avgPower(team);

  if (move === "retreat") {
    const roll = d20(rng) + statMod(st.tactics);
    if (roll >= 10 + Math.max(0, gap) / 5) { c.over = "fled"; log.push(`Retreat (${roll}): the squad breaks off and escapes.`); c.log.push(...log); return s; }
    log.push(`Retreat failed (${roll}) — they're cut off!`);
  }

  // Our volley.
  let mult = move === "cover" ? 0.5 : move === "retreat" ? 0 : 1;
  const intent = c.intent || { kind: "volley", target: "" }; // fights saved before intents
  c.burst = [];
  if (move === "core") {
    if (intent.kind === "exposed") { mult = 2.2; log.push("The core is wide open — the squad pours fire into it!"); }
    else {
      const roll = d20(rng) + statMod(st.tactics);
      mult = roll >= 12 ? 1.8 : 0.6;
      log.push(roll >= 12 ? `Core spotted (${roll})! The squad pours fire into it.` : `Missed the core (${roll}); shots spark off armor.`);
    }
  }
  let burstFired = false;
  if (move === "burst") {
    if (c.gauge < 100) log.push("The Burst gauge isn't full yet.");
    else {
      burstFired = true;
      c.burst = bursters(s).map((m) => m.name);
      c.gauge = 0;
      const chain = bursters(s).map((m) => `${formOf(m).display} (Burst ${formOf(m).burst})`).join(" → ");
      if (fullBurstReady(s)) { c.fullBurst = 3; log.push(`${chain} — FULL BURST!`); }
      else { mult = 1.6; log.push(`${chain || "The squad"} bursts, but the chain breaks: no Full Burst without Burst I, II and III.`); }
    }
  }
  if (c.fullBurst > 0) { mult *= 2.5; c.fullBurst -= 1; }
  if (intent.kind === "shield" && !burstFired && mult > 0) { mult *= 0.3; log.push("Its shield soaks up most of the fire."); }
  const accuracy = 1 + statMod(st.command) * 0.05;
  let dealt = 0;
  for (const m of team) {
    const el = formOf(m)?.element || "";
    const cls = formOf(m)?.cls;
    const hit = m.power * (0.6 + rng() * 0.6) * (BEATS[el] === c.element ? 1.3 : 1) * (cls === "Attacker" ? 1.2 : 1);
    dealt += hit;
  }
  dealt = (dealt / Math.max(1, c.power)) * 6 * mult * accuracy / gapFactor(Math.max(0, gap));
  if (team.length) {
    c.hp = clamp(c.hp - Math.round(dealt), 0, 100);
    if (mult > 0) log.push(`The squad hits for ${Math.round(dealt)}.`);
    c.gauge = clamp(c.gauge + (move === "cover" && intent.kind !== "shield" ? 10 : 25), 0, 100);
  }
  // Supporters patch the most damaged squadmate.
  if (team.some((m) => formOf(m)?.cls === "Supporter")) {
    const low = [...team].sort((a, b) => a.hp - b.hp)[0];
    low.hp = clamp(low.hp + 5, 0, 100);
  }
  if (c.hp <= 0) { c.over = "won"; log.push(`${c.enemy} goes down!`); return finish(s, log); }

  // Their attack, as announced.
  const alive = deployed(s);
  const target = alive.find((m) => m.name === intent.target) || alive[Math.floor(rng() * alive.length)];
  const raw = c.power * (0.5 + rng() * 0.6) / Math.max(10, avgPower(team)) * 10 * gapFactor(Math.max(0, gap)) * difficultyOf(s).dmg;
  const power = { volley: 1, charge: 2, sweep: 0.45, exposed: 0.4, shield: 0.5 }[intent.kind] ?? 1;
  const cover = move === "cover" ? (intent.kind === "charge" ? 0.25 : 0.4) : 1;
  const hit = intent.kind === "sweep" ? alive : target ? [target] : [];
  if (intent.kind === "charge" && target) log.push(move === "cover" ? "The squad ducks the heavy shot!" : `The heavy shot lands on ${target.name}!`);
  for (const m of hit) {
    const taken = Math.round(raw * power * cover * (formOf(m)?.cls === "Defender" ? 0.7 : 1));
    m.hp = clamp(m.hp - taken, 0, 100);
    log.push(`${c.enemy} hits ${m.name} for ${taken}${m.hp === 0 ? ` — ${m.name} is down!` : ""}.`);
    // Strong Raptures carry Corruption.
    if (c.power >= 50 && m.name !== "Rapunzel" && !m.immune && rng() < 0.25 / hit.length) {
      const add = 10 + Math.floor(rng() * 16);
      m.corruption = clamp(m.corruption + add, 0, 100);
      log.push(`A tentacle pierces ${m.name}: Corruption +${add}.`);
    }
  }
  if (!alive.length) {
    const hurt = Math.max(1, Math.round(raw / 4));
    s.player.hp = clamp(s.player.hp - hurt, 0, s.player.maxHp);
    log.push(`With no Nikke standing, the blast reaches you: −${hurt} HP.`);
  }
  if (s.player.hp <= 0) { c.over = "lost"; log.push("You fall."); }
  else if (!deployed(s).length && move !== "retreat" && c.round > 1) log.push("Every deployed Nikke is down. Retreat!");
  c.log.push(...log);
  if (!c.over) pickIntent(s, rng);
  return c.over ? finish(s, []) : s;
}

function finish(s, log) {
  const c = s.combat;
  c.log.push(...log);
  if (c.over === "won") {
    const xp = Math.round(20 + c.power * 1.2);
    gainXp(s, xp);
    s.player.merit += Math.round(c.power / 4);
    s.player.credits += Math.round(c.power * 40);
    const stronger = c.power > avgPower(deployed(s));
    for (const m of s.squad) if (m.deployed) { if (stronger) growPower(s, m, 1); m.morale = clamp(m.morale + 5, 0, 100); }
    c.log.push(`Victory: +${xp} XP, +${Math.round(c.power * 40)} credits.`);
  }
  return s;
}

// The line sent to the Game Master once a fight is over, and clearing the fight.
export function endCombat(state) {
  const c = state.combat;
  const s = structuredClone(state);
  s.combat = null;
  if (c.over === "lost") s.player.hp = Math.max(1, s.player.hp); // rescued, not killed: the story decides what it cost
  if (c.over === "won") s.deeds.push({ day: s.day, text: `destroyed ${c.enemy}`, kind: "defeated", targets: [c.enemy], notoriety: c.power >= 80 ? 2 : 1 });
  const hurt = s.squad.filter((m) => m.hp < 50).map((m) => `${m.name} ${m.hp === 0 ? "down" : `at ${m.hp}%`}`);
  const text = `[BATTLE RESULT vs ${c.enemy} (power ${c.power}): ${c.over === "won" ? "VICTORY" : c.over === "fled" ? "the squad RETREATED" : "DEFEAT — the Commander was overwhelmed and dragged out half-dead"} after ${c.round} rounds.${hurt.length ? ` Damaged: ${hurt.join(", ")}.` : ""} Narrate the aftermath; don't refight it.]`;
  return { state: s, text };
}
