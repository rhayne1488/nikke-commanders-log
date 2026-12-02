// Fight simulator: plays many fights through the real combat code with seeded dice and scripted strategies,
// so balance changes can be measured instead of guessed. Run: node src/OnePiece/fightsim.js
import { combatRound, knownTechniques, startCombat } from "./combat.js";
import { newGame, powerOf, randomCharacter } from "./state.js";

// Small seeded RNG (mulberry32) so every run is repeatable.
export const seeded = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// The attacks you could use this round, strongest first (support moves are left to real players).
const ready = (s) => knownTechniques(s).filter((t) => !t.support && (s.combat.used?.[t.name] || 0) < t.uses && (!t.ready || t.ready(s.combat))).sort((a, b) => b.dmg - a.dmg);
const heal = (s) => { const p = s.player; return p.hp < p.maxHp * 0.35 && ["Medical Kit", "Meat on the Bone"].find((i) => p.items.includes(i)); };

export const POLICIES = {
  // Strongest attack every round, heal when low.
  spam: (s) => { const h = heal(s); if (h) return `item:${h}`; const t = ready(s)[0]; return t ? `tech:${t.name}` : "strike"; },
  // The same, but brace when a full-power release is coming (how most players fight today).
  spamDefend: (s) => (s.combat.intent === "unleash" ? "defend" : POLICIES.spam(s)),
  // Read the foe's intent and answer it.
  react: (s) => {
    const h = heal(s); if (h) return `item:${h}`;
    const c = s.combat, ts = ready(s);
    const heavy = ts.filter((t) => t.uses < 99).map((t) => `tech:${t.name}`);
    const light = ["strike", ...ts.filter((t) => t.uses >= 99).map((t) => `tech:${t.name}`)].filter((m) => !(c.intent === "read" && m === c.readMove));
    if (c.intent === "unleash") return "defend";
    if ((c.intent === "charge" || c.open) && heavy[0] && c.intent !== "guard") return heavy[0];
    const fresh = light.filter((m) => m !== c.lastMove);
    return fresh.at(-1) || light.at(-1) || "defend";
  },
};

export function fight(policy, gap, seed, level = 8) {
  const rng = seeded(seed);
  let s = newGame({ ...randomCharacter(), fruit: "", style: "brawler", name: "Sim" });
  s.player = { ...s.player, level, haki: { armament: 1, observation: 1, conqueror: 0 }, items: ["Medical Kit", "Meat on the Bone"] };
  s.player.maxHp = 100 + 10 * level; s.player.hp = s.player.maxHp;
  s = startCombat(s, { name: "Sim Foe", power: Math.max(5, powerOf(s.player) + gap) }, "headon", rng);
  for (let i = 0; i < 60 && s.combat && !s.combat.over; i++) {
    const next = combatRound(s, POLICIES[policy](s), rng);
    if (next === s) s = combatRound(s, "strike", rng); else s = next; // an illegal pick falls back to a strike
  }
  return { won: s.combat?.over === "won", rounds: s.combat?.round || 0, hpLeft: s.player.hp / s.player.maxHp };
}

export function table(n = 1000) {
  const rows = [];
  for (const gap of [-15, 0, 15]) for (const pol of Object.keys(POLICIES)) {
    let wins = 0, rounds = 0, hp = 0;
    for (let i = 0; i < n; i++) { const r = fight(pol, gap, i + 1); wins += r.won; rounds += r.rounds; hp += r.won ? r.hpLeft : 0; }
    rows.push({ gap, policy: pol, winPct: Math.round((wins / n) * 100), avgRounds: Math.round((rounds / n) * 10) / 10, hpLeftWhenWon: wins ? `${Math.round((hp / wins) * 100)}%` : "-" });
  }
  return rows;
}

if (process.argv[1]?.endsWith("fightsim.js")) console.table(table(Number(process.argv[2]) || 1000));
