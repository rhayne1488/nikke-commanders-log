// Turn-based dice combat, resolved locally so fights follow the power scale instead of the AI's mood.
// The AI only narrates the aftermath. rng is injectable for tests.
import { FRUIT_TECHNIQUES, RACE_TECHNIQUES, SPECIAL_TECHNIQUES, STYLE_SUPPORT, STYLE_TECHNIQUES } from "./data/techniques.js";
import { TACTICS } from "./data/world.js";
import { FRUIT_PASSIVES } from "./data/fruitPassives.js";
import { CANON_FRUITS, FACTIONS, LOOT } from "./data/world.js";
import { FRUIT_BOOK, autoTakeOver, fleetOfficers, HAKI_KEYS, shipGuns, subordinates, allAllies, fruitId, addHakiXp, isAway, awardVictory, claimIsland, claimSeats, emperorGuard, clamp, difficultyOf, findCharacter, gainXp, gearBonus, isWorldGov, itemDef, powerOf, statMod } from "./state.js";

const d20 = (rng) => 1 + Math.floor(rng() * 20);
const oppMaxHp = (power) => Math.round(40 + power * 2.5); // keeps pace with player HP (100 + 10/level)
const baseDamage = (pPow) => 8 + pPow / 4;
// The power gap decides fights (canon: a rookie can't scratch an Admiral). Each point of gap scales
// damage both ways: a foe 10 stronger takes 0.74× from you and deals 1.34×. Tuned by simulation:
// +10 is a real risk, +20 almost always a loss, +30 hopeless, at every level.
const GAP_K = 1.03;
const enemyBase = (p) => 2 + p / 2.5; // grows as fast as player HP (100 + 10/level), so a stronger foe stays dangerous at any level
const ENEMY_DMG = 1.6;
const UNLEASH = 2.5; // a full-power release, if you don't brace for it
const gapScale = (gap) => Math.min(3, Math.max(0.2, GAP_K ** gap));

export const MOVES = [
  { id: "strike", label: "Strike", hint: "Light: quick, breaks a guard." },
  { id: "conqueror", label: "Conqueror's Haki", hint: "Knocks out much weaker foes instantly.", needs: (p) => p.haki.conqueror >= 1 },
  { id: "defend", label: "Defend", hint: "Brace: halve damage, take a full-power release on the chin." },
  { id: "flee", label: "Flee", hint: "Speed check to escape." },
];

// Named attacks the player knows right now (style, fruits, Haki, and ones learned in the story).
// Tier i: damage ×(1.2 + 0.35·i), +(1 + i) to hit, uses per fight: unlimited / 2 / 1.
const tier = (name, i, source, desc = "") => ({ name, source, desc, dmg: 1.2 + 0.35 * i, hit: 1 + i, uses: i === 0 ? 99 : i === 1 ? 2 : 1 });
const SPECIAL_TIER = { "Hardened Fist": 0, "Ryuo: Emission": 1, "Internal Destruction": 2, "Conqueror's Coating": 2, "Divine Departure": 4 };

export function knownTechniques(state) {
  const p = state.player;
  const out = [];
  (STYLE_TECHNIQUES[p.style] || []).forEach(([n, lvl, effect], i) => { if (p.level >= lvl) out.push({ ...tier(n, i, "style", effect ? `50% chance to ${EFFECTS[effect].label.toLowerCase()} on a hit.` : ""), effect }); });
  for (const [n, lvl, effect, desc] of STYLE_SUPPORT[p.style] || []) if (p.level >= lvl) out.push({ name: n, source: "style", desc, effect, support: true, dmg: 0, hit: 0, uses: 2 });
  for (const fruit of [p.fruit, ...(p.extraFruits || [])].filter(Boolean)) {
    const short = fruit.split(" (")[0].replace(/ no Mi.*$/, "");
    const list = FRUIT_TECHNIQUES[fruit] || [[`${short} Strike`, 1], [`${short} Burst`, 5], [`${short}: Full Power`, 10]];
    list.forEach(([n, lvl], i) => { if (p.level >= lvl) out.push({ ...tier(n, i, "fruit"), fruit }); });
    if (state.training?.awakened && fruit === p.fruit) out.push({ ...tier(`Awakened ${short}`, 3, "fruit"), fruit });
  }
  for (const [n, ok, desc] of SPECIAL_TECHNIQUES) if (ok(p)) out.push(tier(n, SPECIAL_TIER[n] ?? 1, "haki", desc));
  (RACE_TECHNIQUES[p.race] || []).forEach(([n, lvl, desc], i) => { if (p.level >= lvl) out.push(tier(n, i, "race", desc)); });
  for (const t of p.techniques || []) out.push(tier(t.name, 1, "custom", t.desc));
  return out;
}

// What an enemy fights with: their signature move, and whether they have a Logia body (attacks pass
// through unless you use Armament Haki). Canon fruit owners use their canon moves; if the player ate
// that fruit in this timeline, the owner doesn't have it.
export function enemyProfile(state, name) {
  const c = findCharacter(name, state.era);
  const row = CANON_FRUITS.find(([fruit, , owner]) => owner.split(" / ").includes(name)
    && ![state.player.fruit, ...(state.player.extraFruits || [])].some((f) => f && fruitId(f) === fruitId(fruit)));
  const moves = row && FRUIT_TECHNIQUES[row[0]];
  const head = (c?.abilities || "").split(/[;(]/)[0].trim();
  // Their listed fruit is the one the player ate: they fight without it.
  const lostFruit = [state.player.fruit, ...(state.player.extraFruits || [])].some((f) => f && head.startsWith(f));
  const signature = moves ? moves.at(-1)[0] : head && !lostFruit ? `${head} — full power` : "Heavy Blow";
  const logia = row ? /Logia/.test(row[1]) : !lostFruit && /Logia/.test(c?.abilities || "");
  // What their attacks are made of: their fruit's element, else blades or guns from their abilities, else fists.
  const ab = c?.abilities || "";
  const dmgType = (row && FRUIT_ELEMENT[row[0]]) || (/sword|blade|katana|cutlass|iai|slash/i.test(ab) ? "slash" : /gun|rifle|pistol|sniper|cannon|bazooka|musket/i.test(ab) ? "guns" : "blunt");
  return { signature, logia, dmgType };
}
const FRUIT_ELEMENT = { "Mera Mera no Mi": "fire", "Magu Magu no Mi": "fire", "Hie Hie no Mi": "ice", "Pika Pika no Mi": "light", "Goro Goro no Mi": "lightning", "Yami Yami no Mi": "dark",
  "Kage Kage no Mi": "dark", "Gura Gura no Mi": "quake", "Zushi Zushi no Mi": "quake", "Hito Hito no Mi, Model: Daibutsu": "quake", "Doku Doku no Mi": "poison", "Ope Ope no Mi": "slash",
  "Ito Ito no Mi": "slash", "Tori Tori no Mi, Model: Phoenix": "fire", "Uo Uo no Mi, Model: Seiryu": "fire", "Inu Inu no Mi, Model: Okuchi no Makami": "ice", "Shiro Shiro no Mi": "guns" };

// ── Devil Fruit passives (data/fruitPassives.js), combined across every fruit the player has eaten. ──
export const fruitKey = (fruit) => String(fruit || "").split(" (")[0].trim();
export const fruitType = (fruit) => FRUIT_BOOK.find((b) => b.id === fruit)?.type || String(fruit || "");
export const fruitKind = (fruit) => (/Zoan/.test(fruitType(fruit)) ? "Zoan" : /Logia/.test(fruitType(fruit)) ? "Logia" : "Paramecia");
// Awakening (canon): a Paramecia's power spreads into its surroundings; a Zoan gains far greater endurance and
// recovery. The series hasn't shown an awakened Logia, so for a Logia it's full mastery: stronger attacks.
export const AWAKENED = {
  Paramecia: { desc: "Awakened: your power seizes the ground around you — harder hits, and your surroundings can pin the foe", dmg: 1.2, onHit: ["stun", 0.2] },
  Zoan: { desc: "Awakened: a Zoan's endurance and recovery — blows hurt less and you heal every round", dmg: 1.1, taken: 0.85, regen: 0.04 },
  Logia: { desc: "Awakened: total mastery of your element — every attack hits harder", dmg: 1.25 },
};
export function fruitPassive(player) {
  const out = { resist: {}, dodge: 0, regen: 0, dmg: 1, taken: 1, reflect: 0, barrier: 0, revive: false, intangible: false, hitsLogia: null, onHit: [], fx: null, desc: [] };
  const all = [player.fruit, ...(player.extraFruits || [])].filter(Boolean);
  for (const p of [...all.map((f) => FRUIT_PASSIVES[fruitKey(f)]), player.awakened && player.fruit && AWAKENED[fruitKind(player.fruit)]]) {
    if (!p) continue;
    out.taken *= p.taken || 1;
    for (const [k, v] of Object.entries(p.resist || {})) out.resist[k] = k in out.resist ? Math.min(out.resist[k], v) : v;
    out.dodge += p.dodge || 0; out.regen += p.regen || 0; out.dmg *= p.dmg || 1;
    out.reflect = Math.max(out.reflect, p.reflect || 0); out.barrier = Math.max(out.barrier, p.barrier || 0);
    out.revive ||= !!p.revive; out.intangible ||= !!p.intangible;
    if (p.hitsLogia) out.hitsLogia = out.hitsLogia === "all" ? "all" : p.hitsLogia;
    if (p.onHit) out.onHit.push(p.onHit);
    out.fx ||= p.fx; out.desc.push(p.desc);
  }
  return out;
}
// ── Transformations: a Zoan's forms, a Mink's Sulong, a Lunarian putting out their flames (canon). Switching takes
// your turn and the form lasts the fight. dmg/taken scale damage, dodge adds to defence, drain = share of max HP
// lost each round (you drop out of the form before it can knock you out). off = why it can't be used now.
// The moon is full on days 14-16 of every 30; 0 means it's full tonight.
export const fullMoonIn = (day) => (day % 30 >= 14 && day % 30 <= 16 ? 0 : (44 - (day % 30)) % 30);
export function transformations(state) {
  const p = state.player, out = [];
  const zoan = [p.fruit, ...(p.extraFruits || [])].find((f) => f && fruitKind(f) === "Zoan");
  if (zoan) {
    const animal = (zoan.match(/Model: ([^(,]+)/)?.[1] || "beast").trim();
    out.push({ id: "hybrid", name: "Hybrid Form", desc: `Half human, half ${animal}: stronger and quicker.`, dmg: 1.2, dodge: 1 });
    out.push({ id: "beast", name: "Full Beast Form", desc: `Become the ${animal}: heavier blows and a tougher hide, but a bigger target.`, dmg: 1.3, taken: 0.85, dodge: -1 });
    if (p.awakened && zoan === p.fruit) out.push({ id: "awakened", name: "Awakened Form", desc: "Your awakened Zoan's full power: crushing blows and an iron body, but it burns through your stamina.", dmg: 1.55, taken: 0.75, dodge: 1, drain: 0.03 });
  }
  if (p.race === "mink" && p.level >= 15) {
    const wait = fullMoonIn(state.day || 0);
    out.push({ id: "sulong", name: "Sulong", desc: "Look at the full moon: the white-haired beast form of legend. Enormous power and speed, but it exhausts you fast.", dmg: 1.6, dodge: 3, drain: 0.05,
      off: wait ? `Needs the full moon (in ${wait === 1 ? "1 day" : `${wait} days`})` : "" });
  }
  if (p.race === "lunarian") out.push({ id: "flamesout", name: "Put Out Your Flames", desc: "Like King: without your back-flames you're far faster, but no longer shielded by them.", dmg: 1.1, dodge: 3 });
  return out;
}

// Effects of support moves (and of style attacks that carry one). Buffs and debuffs last 3 rounds.
export const EFFECTS = {
  pump: { label: "Power up", buff: "your blows hit 35% harder" },
  brace: { label: "Guard up", buff: "you take 40% less damage" },
  focus: { label: "Focus", buff: "+4 to hit and to dodge" },
  heal: { label: "Heal" },
  blind: { label: "Blind" },
  expose: { label: "Expose" },
  weaken: { label: "Weaken" }, stun: { label: "Stun" }, freeze: { label: "Freeze" }, burn: { label: "Burn" }, poison: { label: "Poison" },
};
function applyEffect(c, kind, pl, pPow, log) {
  c.buffs ??= {};
  if (EFFECTS[kind]?.buff) { c.buffs[kind] = 4; log.push(`For the next 3 rounds ${EFFECTS[kind].buff}.`); } // 4: it ticks down after this round's enemy turn
  else if (kind === "heal") { const h = Math.round(pl.maxHp * 0.25); pl.hp = Math.min(pl.maxHp, pl.hp + h); log.push(`You recover ${h} HP.`); }
  else if (kind === "blind") { c.blind = 4; log.push(`${c.opponent} can barely see you — their attacks will miss more.`); }
  else if (kind === "expose") { c.exposed = 4; log.push(`${c.opponent}'s guard is open — they'll take 30% more damage.`); }
  else applyStatus(c, kind, 0, pl, pPow, log);
}

// What a fruit's on-hit effect does to the foe.
function applyStatus(c, kind, dmg, pl, pPow, log) {
  if (kind === "burn" || kind === "poison") { c.dot = { kind, rounds: 3, dmg: Math.round(3 + pPow / 8) }; log.push(`${c.opponent} is ${kind === "burn" ? "burning" : "poisoned"}!`); }
  else if (kind === "drain") { const h = Math.max(1, Math.round(dmg * 0.3)); pl.hp = Math.min(pl.maxHp, pl.hp + h); log.push(`You drain ${c.opponent}: +${h} HP.`); }
  else if (kind === "weaken") { c.weak = 3; log.push(`${c.opponent} is weakened — their hits will land softer.`); }
  else { c.skip = 1; log.push(`${c.opponent} is ${{ freeze: "frozen solid", stun: "pinned in place", petrify: "turned to stone" }[kind] || "stopped"}!`); }
}

// Every intent asks for an answer. Heavy moves (limited-use techniques, Conqueror's) hit hardest; light
// moves (Strike, unlimited techniques) are quick. A guard blocks and counters heavy moves but breaks under
// light ones; a heavy hit interrupts a charge; an unbraced release hurts badly; a move you keep repeating
// gets read and countered.
export const isHeavy = (moveId, tech) => moveId === "conqueror" || !!(tech && tech.uses < 99 && !tech.support);
const moveLabel = (id) => (id?.startsWith("tech:") ? id.slice(5) : MOVES.find((m) => m.id === id)?.label || id);
const INTENT_TEXT = {
  attack: () => "Getting ready to attack.",
  charge: (c) => `Gathering power for ${c.signature}… Hit them with a heavy technique to break it, or get ready to brace.`,
  unleash: (c) => `About to unleash ${c.signature}! Defend to brace for it.`,
  guard: () => "On guard — heavy techniques get blocked and countered. A quick Strike or light move breaks the guard.",
  read: (c) => `Has read your ${moveLabel(c.readMove)} — use anything else, or they'll counter it.`,
};
export const intentText = (c) => `${c.open ? "Staggered — your next hit lands harder. " : ""}${INTENT_TEXT[c.intent]?.(c) || ""}`;

// What the enemy does next round. A charge is followed by its release unless you broke it.
function nextIntent(c, rng) {
  if (c.intent === "charge" && !c.interrupted) return "unleash";
  c.interrupted = false;
  if (c.streak >= 2) { c.readMove = c.lastMove; c.streak = 0; c.lastMove = ""; return "read"; } // one read, then they need to see it again
  const r = rng();
  return r < 0.5 ? "attack" : r < 0.75 && c.intent !== "unleash" ? "charge" : "guard";
}

// A side's strength: its best fighter plus a little for each other one, less the weaker they are.
// Two 50s ≈ 58 (not 100 — that's Imu's league); a 90 with three 30s stays ≈ 90.
export function groupPower(powers) {
  const ps = powers.map(Number).filter((p) => p > 0).sort((a, b) => b - a);
  if (!ps.length) return 0;
  return clamp(Math.round(ps[0] + ps.slice(1).reduce((t, p) => t + 8 * (p / ps[0]) ** 3, 0)), 1, 100);
}
// A crewmate's odds in a one-on-one duel you send them to: even at equal power, ±4% per point.
export const duelChance = (mine, theirs) => clamp(Math.round(50 + (mine - theirs) * 4), 3, 97);

// Starts a fight. The chosen battle preparation is rolled first: d20 + stat modifier + half level
// against 10 + foe power / 8. It helps on success and hurts on failure; the foe's power never changes.
// Allies who can fight with you: on this island (or in the scene), not your crew, not on the other side, alive and free.
// What a fighter beside you brings: their Devil Fruit (from the crew record or the character's abilities)
// and a signature move to call out (their fruit, their named style, or their fighting style's first technique).
function fighterKit(name, era, fruit, style) {
  const abil = findCharacter(name, era)?.abilities || "";
  const f = fruit || abil.match(/\b([A-Z]\w+ \w+ no Mi(?:, Model: [\w' -]+)?)/)?.[1] || "";
  const move = abil.split(/[;(,]/)[0].trim();
  const special = move && move.length <= 40 && !/no Mi/.test(move) ? move : f ? fruitId(f).split(" (")[0] : STYLE_TECHNIQUES[style]?.[0]?.[0] || "a full-power strike";
  return { fruit: f ? fruitId(f) : "", special };
}
export function alliesHere(state, foes = []) {
  // Allies, and the officers of crews in your fleet: both fight beside you when they're here.
  return [...new Set([...allAllies(state), ...subordinates(state)])].filter((n) => !foes.includes(n) && !state.crew.some((m) => m.name === n)
    && !["dead", "dying", "captured"].includes(state.fates?.[n]?.status) && !["deceased", "captured"].includes(state.whereabouts?.[n])
    && (state.present.includes(n) || (() => { const c = findCharacter(n, state.era); return c && (state.whereabouts?.[n] || c.loc) === state.location; })()))
    .map((n) => ({ name: n, power: findCharacter(n, state.era)?.power ?? 30, ally: true }));
}

// Sea monsters have no ship to shoot at.
export const hasShip = (name) => !["Sea King", "Kraken"].includes(name);
// Ship to ship: three volleys before anyone boards. Your hull damage is real; sinking them leaves the foe
// fighting from the wreckage. Mutates s and c.
function shipBattle(s, c, pw, rng) {
  const theirMax = 40 + pw * 2, theirGuns = 4 + pw / 4, guns = shipGuns(s);
  let theirs = theirMax, taken = 0;
  for (let v = 0; v < 3 && theirs > 0 && s.ship.hull > 0; v++) {
    theirs -= Math.round(guns * (0.75 + rng() * 0.5));
    const hit = Math.min(s.ship.hull, Math.round(theirGuns * (0.75 + rng() * 0.5)));
    s.ship.hull -= hit; taken += hit;
  }
  c.sunk = theirs <= 0;
  if (c.sunk) { c.oppHp = Math.round(c.oppHp * 0.6); c.log.push(`Broadsides: you SINK their ship! ${c.opponent} fights on from the wreckage (−40% HP). Your hull took ${taken}.`); }
  else { const d = Math.round(c.oppHp * 0.2 * (1 - theirs / theirMax)); c.oppHp -= d; c.log.push(`Broadsides: their ship is holed (${Math.round((100 * theirs) / theirMax)}% left) and they board you (−${d} HP). Your hull took ${taken}.`); }
  if (s.ship.hull === 0) c.log.push("Your ship is crippled: get it repaired at a port.");
  c.tactic = `Ship-to-ship battle: ${c.sunk ? "I sank their ship" : "their ship stayed afloat"}, and my ship took ${taken} hull damage (already applied: use ship_damage 0)`;
}

export function startCombat(state, { name, power, others = [], duels = {}, atSea = false }, tacticId = "headon", rng = Math.random) {
  const s = structuredClone(state);
  const pw = clamp(Math.round(Number(power) || 20), 1, 100);
  const pl = s.player;
  const pPow = powerOf(pl);
  const profile = enemyProfile(s, name);
  const c = { opponent: name, oppPower: pw, startPower: pPow, oppHp: oppMaxHp(pw), oppMaxHp: oppMaxHp(pw), round: 1, foresight: 0, used: {}, oppHit: 0, oppHitRounds: 0, ally: null,
    signature: profile.signature, logia: profile.logia, dmgType: profile.dmgType, intent: "attack",
    log: [`${name} (power ${pw}) squares off against you!`, ...(profile.logia && pl.haki.armament < 1 && !((h) => h === "all" || h === profile.dmgType)(fruitPassive(pl).hitsLogia) ? [`${name} has a Logia body — your attacks will pass right through without Armament Haki.`] : [])], over: null };
  // Seastone saps Devil Fruit users, and fruit users can't swim, so a fight at sea is risky for them;
  // Fish-Men and Merfolk are at home in the water. c.dealt / c.taken scale your hits and theirs.
  const foeAbilities = findCharacter(name, s.era)?.abilities || "";
  const swimmer = ["fishman", "merfolk"].includes(pl.race) && !pl.fruit;
  c.dealt = 1; c.taken = 1;
  const edge = (cond, key, mult, text) => { if (cond) { c[key] *= mult; c.log.push(text); } };
  edge(pl.fruit && /seastone/i.test(foeAbilities), "dealt", 0.75, `${name} fights with seastone: it saps your Devil Fruit power (−25% damage).`);
  edge(/ no Mi\b/.test(foeAbilities) && Object.values(LOOT).some((x) => x.id === pl.gear?.weapon && x.cuffs), "taken", 0.75, `Your seastone weapon saps ${name}'s Devil Fruit power (they hit 25% softer).`);
  edge(atSea && pl.fruit && !swimmer, "taken", 1.15, "At sea, one fall overboard means drowning for a Devil Fruit user: you fight warily (+15% damage taken).");
  edge(atSea && swimmer, "dealt", 1.2, "At sea you're in your element (+20% damage).");
  if (atSea && s.ship.upgrades.includes("cannons") && hasShip(name) && tacticId !== "broadside") {
    c.oppHp = Math.round(c.oppHp * 0.8);
    c.log.push("Your broadside cannons batter their ship before you board (−20% of their HP).");
  }
  // Several foes: crewmates you sent duel theirs first (dice on the power gap); everyone else waits
  // their turn in your fight and gets hits in meanwhile.
  const dueling = new Set();
  const allies = alliesHere(s, [name, ...others.map((o) => o.name)]);
  c.duels = []; c.queue = []; c.downed = [];
  for (const o of others) {
    const op = { name: o.name, power: clamp(Math.round(Number(o.power) || 20), 1, 100) };
    if (!op.name || op.name === name) continue;
    // A crewmate or an ally on the island can take the duel.
    const m = s.crew.find((x) => x.name === duels[op.name] && !isAway(s, x.name) && !dueling.has(x.name)) || allies.find((a) => a.name === duels[op.name] && !dueling.has(a.name));
    if (!m) { c.queue.push(op); continue; }
    dueling.add(m.name);
    const chance = duelChance((m.power ?? 20) + (m.ally ? 0 : Math.round(gearBonus(m, s.hone).dmg * 20)), op.power);
    const won = rng() * 100 < chance;
    c.duels.push({ crew: m.name, foe: op.name, power: op.power, chance, won, ...(m.ally ? { ally: true } : {}) });
    if (!m.ally) m.morale = clamp(m.morale + (won ? 5 : -10), 0, 100);
    c.log.push(won ? `${m.name} takes on ${op.name} (${chance}% odds) — and wins!` : `${m.name} takes on ${op.name} (${chance}% odds) — and is beaten! ${op.name} joins the fight against you.`);
    if (!won) c.queue.push(op);
  }
  if (c.queue.length) c.log.push(`Also against you: ${c.queue.map((q) => `${q.name} (${q.power})`).join(", ")}. They'll get hits in while they wait their turn.`);
  // Your two strongest crewmates (not off dueling) fight alongside you.
  const crewFighters = s.crew.filter((m) => !isAway(s, m.name) && !dueling.has(m.name) && s.fates[m.name]?.status !== "dying").map((m) => ({ name: m.name, power: m.power ?? findCharacter(m.name, s.era)?.power ?? 20, haki: m.haki || {}, style: m.style || "", role: m.role || "", gearDmg: gearBonus(m, s.hone).dmg, ...fighterKit(m.name, s.era, m.fruit, m.style) }))
    .sort((a, b) => b.power - a.power).slice(0, 2);
  // Allies on the island who aren't off duelling fight beside you too (the two strongest).
  const allyFighters = allies.filter((a) => !dueling.has(a.name)).sort((a, b) => b.power - a.power).slice(0, 2)
    .map((a) => ({ ...a, haki: { armament: a.power >= 60 ? 3 : 0 }, style: "", ...fighterKit(a.name, s.era) }));
  // A fleet unit on escort duty sends its fighters too.
  const escort = (s.fleet || []).filter((u) => u.order === "escort").sort((a, b) => b.power - a.power)[0];
  const escortFighters = escort ? [{ name: `${escort.name} (${escort.leader})`, power: escort.power, haki: {}, style: "" }] : [];
  c.squad = [...crewFighters, ...allyFighters, ...escortFighters].map((m) => ({ ...m, hp: 30 + m.power, maxHp: 30 + m.power }));
  // Arc villains get back up: 2 phases, 3 for the truly strong.
  if (s.arc && name === s.arc.villain && !s.arc.beaten) { c.phase = 1; c.phases = pw >= 60 ? 3 : 2; c.log.push(`This is the arc's climax — ${name} won't go down easily.`); }
  else if (s.seats.emperor.includes(name)) { c.phase = 1; c.phases = 3; c.log.push(`${name} is an Emperor of the Sea — they'll get back up again and again.`); }
  const t = TACTICS.find((x) => x.id === tacticId && (!x.needsCrew || s.crew.length) && (!x.sea || (atSea && hasShip(name)))) || TACTICS[0];
  if (t.id === "broadside") shipBattle(s, c, pw, rng);
  if (t.stat) {
    const roll = d20(rng) + statMod(pl.stats[t.stat]) + Math.floor(pl.level / 2);
    const dc = 10 + Math.floor(pw / 8);
    const ok = roll >= dc;
    const head = `${t.label}: ${roll} vs ${dc} — ${ok ? "success!" : "failed."}`;
    const ally = s.crew.filter((m) => !isAway(s, m.name) && !dueling.has(m.name)).sort((a, b) => (findCharacter(b.name, s.era)?.power || 20) - (findCharacter(a.name, s.era)?.power || 20))[0];
    if (t.id === "flank" && !ally) c.log.push(`${head} Nobody's free to flank them.`);
    else if (t.id === "flank" && ok) { c.ally = { name: ally.name, power: findCharacter(ally.name, s.era)?.power || 20, rounds: 3 }; c.log.push(`${head} ${ally.name} circles around to their flank.`); }
    if (t.id === "flank" && ally && !ok) { ally.morale = clamp(ally.morale - 10, 0, 100); c.log.push(`${head} ${ally.name} is spotted and knocked aside.`); }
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
// Race passives in a fight (canon). Deterministic, so a fight's dice stay the only randomness.
// dealt/taken scale damage, dodge adds to your defence, electro shocks every third round,
// flames: a Lunarian takes 30% less while their back-flames burn (above half HP),
// will: a human digs deep below a third of their HP (+2 to hit, +15% damage).
export const RACE_COMBAT = {
  human: { will: true }, fishman: { dealt: 1.15 }, merfolk: { dodge: 2 }, mink: { electro: true, dodge: 1 },
  giant: { dealt: 1.25, dodge: -2 }, dwarf: { dodge: 3 }, lunarian: { flames: true }, skypiean: { dodge: 1 },
  threeeye: { dodge: 2 }, halfgiant: { dealt: 1.12, dodge: -1 }, cyborg: { taken: 0.85 }, longarm: { dealt: 1.05 }, longleg: { dodge: 1 },
};

export function combatRound(state, moveId, rng = Math.random) {
  const s = structuredClone(state);
  const c = s.combat;
  const pl = s.player;
  const pv = fruitPassive(pl);
  if (!c || c.over) return s;
  c.used ??= {};
  const pPow = powerOf(pl);
  const log = [];
  const tech = moveId.startsWith("tech:") ? knownTechniques(s).find((t) => t.name === moveId.slice(5)) : null;
  const form = moveId.startsWith("form:") ? transformations(s).find((f) => f.id === moveId.slice(5) && !f.off && f.id !== c.form?.id) : null;
  if (moveId.startsWith("form:") && !form) return state;
  const move = tech ? { label: tech.name } : form ? { label: form.name } : moveId.startsWith("item:") ? { label: moveId.slice(5) } : MOVES.find((m) => m.id === moveId);
  if (!move || (move.needs && !move.needs(pl)) || (tech && (c.used[tech.name] || 0) >= tech.uses)) return state;

  if (moveId === "flee") {
    const ok = d20(rng) + statMod(pl.stats.speed) + pl.level / 2 >= d20(rng) + c.oppPower / 8;
    log.push(ok ? "You break away and escape!" : "You try to run, but they cut you off!");
    if (ok) c.over = "fled";
  } else if (moveId === "conqueror" && pPow >= c.oppPower + (pl.haki.conqueror >= 3 ? 10 : 20)) {
    log.push(`Your will crashes over ${c.opponent} — they collapse, foaming at the mouth!`);
    c.oppHp = 0;
  } else if (moveId.startsWith("item:")) {
    // Using an item takes your turn; they still get to swing.
    const d = itemDef(moveId.slice(5));
    const i = d?.fight ? pl.items.indexOf(d.name) : -1;
    if (i >= 0) {
      pl.items.splice(i, 1);
      if (d.escape) { log.push(`You hurl the ${d.name} — by the time the smoke clears, you're gone!`); c.over = "fled"; }
      else { pl.hp = Math.min(pl.maxHp, pl.hp + d.heal); log.push(`You use the ${d.name}: +${d.heal} HP.`); }
    }
  } else if (form) {
    c.form = form;
    if (form.id === "flamesout") c.flamesOut = true;
    log.push(`You transform — ${form.name}! ${form.desc}`);
  } else if (moveId === "defend") {
    pl.hp = Math.min(pl.maxHp, pl.hp + 3);
    log.push("You brace yourself and catch your breath.");
  } else if (tech?.support) {
    c.used[tech.name] = (c.used[tech.name] || 0) + 1;
    log.push(`${tech.name}!`);
    applyEffect(c, tech.effect, pl, pPow, log);
  } else if (c.intent === "read" && c.readMove === moveId) {
    if (tech) c.used[tech.name] = (c.used[tech.name] || 0) + 1;
    log.push(`${c.opponent} saw ${move.label} coming and slips it — they counter!`);
    c.countering = true;
  } else {
    if (tech) c.used[tech.name] = (c.used[tech.name] || 0) + 1;
    const heavyMove = isHeavy(moveId, tech);
    const opening = c.open > 0;
    c.open = 0;
    const roll = d20(rng);
    const gear = gearBonus(pl, s.hone);
    const sm = statEffects(pl);
    const rc = RACE_COMBAT[pl.race] || {};
    const will = rc.will && pl.hp > 0 && pl.hp < pl.maxHp / 3;
    const atk = roll + pPow / 5 + (tech?.hit || 0) + (moveId === "conqueror" ? 1 : 0) + gear.hit + sm.hit + (will ? 2 : 0) + (opening ? 2 : 0) + (c.intent === "read" ? 3 : 0) + (c.buffs?.focus > 0 ? 4 : 0);
    const crit = roll >= sm.critOn;
    const def = d20(rng) + c.oppPower / 5;
    const hakiHit = pl.haki.armament >= 1 || tech?.source === "haki" || moveId === "conqueror" || pv.hitsLogia === "all" || (pv.hitsLogia && pv.hitsLogia === c.dmgType);
    if (roll === 1) {
      log.push(`Fumble! ${move.label} goes wide.`);
    } else if (c.logia && !hakiHit) {
      log.push(`${move.label} passes straight through ${c.opponent}'s Logia body! You need Armament Haki.`);
    } else if (crit || atk >= def) {
      let dmg = baseDamage(pPow) * (tech?.dmg || (moveId === "conqueror" ? 1.2 + pl.haki.conqueror * 0.15 : 1)) * (1 + gear.dmg);
      dmg *= sm.dmg * armamentCoat(pl) * conquerorCoat(pl) * (rc.dealt || 1) * (c.form?.dmg || 1) * (c.buffs?.pump > 0 ? 1.35 : 1) * (c.exposed > 0 ? 1.3 : 1) * (will ? 1.15 : 1) * (c.dealt || 1) * gapScale(pPow - c.oppPower);
      if (crit) dmg *= 2;
      const shock = rc.electro && c.round % 3 === 0 ? Math.round(4 + pPow / 10) : 0;
      dmg += shock;
      dmg *= pv.dmg;
      if (opening) dmg *= 2;
      const blocked = c.intent === "guard" && heavyMove;
      const broke = c.intent === "guard" && !heavyMove;
      if (blocked) { dmg *= 0.25; c.countering = true; }
      if (broke) { dmg *= 0.75; c.skip = Math.max(c.skip || 0, 1); c.open = 1; }
      const interrupt = c.intent === "charge" && heavyMove;
      if (interrupt) { c.interrupted = true; c.open = 1; }
      dmg = Math.round(dmg);
      c.oppHp = Math.max(0, c.oppHp - dmg);
      log.push(`${crit ? "CRITICAL! " : ""}${move.label} lands for ${dmg} damage${blocked ? " — but they BLOCK it and counter" : broke ? " — GUARD BROKEN, they're staggered" : opening ? " into the opening" : ""}!${interrupt ? ` You break their focus — ${c.signature} fizzles!` : ""}${conquerorCoat(pl) > 1 ? " Black lightning crackles around the blow — it's coated in Conqueror's Haki." : ""}${shock ? ` Electro crackles through it (+${shock}).` : ""}${will ? " Your will refuses to break." : ""}`);
      for (const [kind, chance] of pv.onHit) if (c.oppHp > 0 && rng() < chance) applyStatus(c, kind, dmg, pl, pPow, log);
      if (tech?.effect && c.oppHp > 0 && rng() < 0.5) applyEffect(c, tech.effect, pl, pPow, log);
    } else {
      log.push(`${move.label} misses — ${c.opponent} is too quick.`);
    }
  }

  // Repeating an attack lets the foe read it; anything else resets the count.
  const attacked = moveId === "strike" || moveId === "conqueror" || !!tech;
  c.streak = attacked && moveId === c.lastMove ? (c.streak || 1) + 1 : attacked ? 1 : 0;
  c.lastMove = attacked ? moveId : "";

  // Burns and poison eat at the foe every round.
  if (!c.over && c.dot?.rounds > 0 && c.oppHp > 0) {
    c.oppHp = Math.max(0, c.oppHp - c.dot.dmg);
    c.dot.rounds -= 1;
    log.push(`${c.opponent} takes ${c.dot.dmg} from the ${c.dot.kind === "burn" ? "flames" : "poison"}.`);
  }

  // A flanking ally strikes too.
  if (!c.over && c.ally?.rounds > 0 && c.oppHp > 0) {
    const d = Math.round(4 + c.ally.power / 5);
    c.oppHp = Math.max(0, c.oppHp - d);
    c.ally.rounds -= 1;
    log.push(`${c.ally.name} strikes from the flank for ${d}!`);
  }

  // Crewmates and allies fight as people, not shields: a doctor patches you up when you're hurt, everyone
  // hits about as hard as you would at their power, and every third round each lands their signature move
  // (with their Devil Fruit's effect) without needing to roll.
  for (const m of c.squad || []) {
    if (c.over || c.oppHp <= 0 || m.hp <= 0) continue;
    if (/doctor/i.test(m.role || "") && pl.hp < pl.maxHp * 0.6) { const h = Math.round(6 + m.power / 5); pl.hp = Math.min(pl.maxHp, pl.hp + h); log.push(`${m.name} patches you up: +${h} HP.`); continue; }
    if (c.logia && !(m.haki?.armament >= 1)) { log.push(`${m.name}'s attack passes through ${c.opponent} — no Armament Haki.`); continue; }
    const big = c.round % 3 === 0;
    if (big || d20(rng) + m.power / 5 + statEffects(pl).crewHit >= d20(rng) + c.oppPower / 5) {
      const d = Math.round((6 + m.power / 4.5) * (big ? 1.8 : 1) * (1 + 0.1 * (m.haki?.armament || 0)) * (1 + (m.gearDmg || 0)));
      c.oppHp = Math.max(0, c.oppHp - d);
      if (big) {
        log.push(`${m.name} unleashes ${m.special || "a full-power strike"} for ${d}!`);
        const on = FRUIT_PASSIVES[fruitKey(m.fruit)]?.onHit;
        if (on && c.oppHp > 0 && on[0] !== "drain" && rng() < on[1] + 0.25) applyStatus(c, on[0], d, pl, m.power, log);
      } else {
        const move = STYLE_TECHNIQUES[m.style]?.[0]?.[0];
        log.push(`${m.name} ${move ? `uses ${move}` : "hits"} for ${d}!`);
      }
    } else log.push(`${m.name}'s attack misses.`);
  }

  // A villain with phases left gets back up, enraged.
  if (!c.over && c.oppHp <= 0 && c.phase < c.phases) {
    c.phase += 1;
    c.oppHp = Math.round(c.oppMaxHp * 0.5);
    c.enraged = (c.enraged || 0) + 1;
    log.push(`${c.opponent} rises again — Phase ${c.phase}! They're angrier and stronger.`);
  }

  if (!c.over && c.oppHp <= 0 && !c.trial) {
    log.push(`${c.opponent} goes down!`);
    rewardWin(s, c, pPow, log);
    c.downed = [...(c.downed || []), { name: c.opponent, power: c.oppPower }];
    const next = c.queue?.shift();
    if (next) {
      // The next foe steps up; your HP carries over.
      const prof = enemyProfile(s, next.name);
      Object.assign(c, { opponent: next.name, oppPower: next.power, oppHp: oppMaxHp(next.power), oppMaxHp: oppMaxHp(next.power), signature: prof.signature, logia: prof.logia, intent: "attack", enraged: 0, phase: undefined, phases: undefined });
      if (s.arc && next.name === s.arc.villain && !s.arc.beaten) { c.phase = 1; c.phases = next.power >= 60 ? 3 : 2; }
      else if (s.seats.emperor.includes(next.name)) { c.phase = 1; c.phases = 3; }
      log.push(`${next.name} steps up next!${prof.logia && pl.haki.armament < 1 ? " (A Logia — you'll need Armament Haki.)" : ""}`);
    } else c.over = "won";
  }
  if (!c.over && c.oppHp <= 0) {
    c.over = "won";
    log.push(`${c.opponent} goes down!`);
    if (c.trial) {
      for (const k of c.trial) { pl.haki[k] += 1; s.training[k] = 0; }
      s.hakiTrial = null;
      c.fate = { choice: "trial", status: "passed", chance: 100 };
      log.push(`Trial passed! ${c.trial.map((k) => `${k} Haki reaches level ${pl.haki[k]}`).join(", ")}.`);
    }
    c.xp = 20;
    const levels = gainXp(s, c.xp);
    log.push(`+${c.xp} XP${levels ? ` — LEVEL UP! You are now level ${pl.level}.` : ""}`);
  }

  // Opponent's turn.
  if (!c.over) {
    // Observation Haki is passive: much weaker foes can't touch you; near your level it adds +1 dodge
    // per Haki level; only someone stronger lands hits often.
    const obs = pl.haki.observation;
    const futureSight = obs >= 4;
    const untouchable = (obs >= 1 && c.oppPower <= pPow - 10) || (futureSight && c.oppPower <= pPow);
    const dodge = c.foresight > 0 ? 6 : 0;
    const guard = moveId === "defend";
    const diff = difficultyOf(s);
    const counter = !!c.countering;
    c.countering = false;
    let intent = c.skip > 0 ? "skip" : c.intent || "attack";
    if (intent === "read" || (intent === "guard" && counter)) intent = "attack"; // they strike back
    const heavy = intent === "unleash";
    const roll = d20(rng);
    const rage = c.enraged || 0;
    const atk = roll + c.oppPower / 5 + (c.oppHitRounds > 0 ? c.oppHit : 0) + diff.enemyHit + (heavy ? 2 : 0) + rage * 2 + (counter ? 4 : 0) - (c.blind > 0 ? 4 : 0);
    const squadUp = (c.squad || []).filter((m) => m.hp > 0);
    const target = intent !== "charge" && intent !== "guard" && intent !== "skip" && squadUp.length && rng() < 0.3 ? squadUp[Math.floor(rng() * squadUp.length)] : null;
    const race = RACE_COMBAT[pl.race] || {};
    const def = d20(rng) + pPow / 5 + dodge + obs + (futureSight ? 1 : 0) + (guard ? 3 : 0) + statEffects(pl).dodge + (race.dodge || 0) + (c.form?.dodge || 0) + (c.buffs?.focus > 0 ? 4 : 0);
    if (intent === "skip") {
      c.skip -= 1;
      log.push(`${c.opponent} can't move this turn!`);
    } else if (intent === "charge") {
      log.push(`${c.opponent} gathers power for ${c.signature}…`);
    } else if (intent === "guard") {
      log.push(`${c.opponent} keeps their guard up.`);
    } else if (target) {
      if (d20(rng) + c.oppPower / 5 >= d20(rng) + target.power / 5 + (target.haki?.observation || 0) * 2) {
        const d = Math.round(enemyBase(c.oppPower) * diff.enemyDmg * (heavy ? 2 : 1) * (1 + 0.2 * rage));
        target.hp = Math.max(0, target.hp - d);
        log.push(`${c.opponent} hits ${target.name} for ${d}!${target.hp === 0 ? ` ${target.name} is knocked out!` : ""}`);
        if (target.hp === 0) { const m = s.crew.find((x) => x.name === target.name); if (m) m.morale = clamp(m.morale - 5, 0, 100); }
      } else log.push(`${target.name} dodges ${c.opponent}'s attack.`);
    } else if (untouchable) {
      log.push(futureSight ? `You see the future — ${c.opponent} can't touch you.` : `Your Observation Haki reads every move — ${c.opponent} can't touch you.`);
    } else if (roll !== 1 && (roll === 20 || atk >= def)) {
      let dmg = enemyBase(c.oppPower) * diff.enemyDmg * (heavy ? UNLEASH : 1) * (counter ? 1.6 : 1) * (roll === 20 ? 1.5 : 1) * (1 + 0.2 * rage) * gapScale(c.oppPower - pPow) * ENEMY_DMG;
      if (guard) dmg *= heavy ? 0.2 : 0.5;
      dmg *= statEffects(pl).taken * (race.taken || 1) * pv.taken * (c.form?.taken || 1) * (c.buffs?.brace > 0 ? 0.6 : 1) * (c.taken || 1);
      const burning = race.flames && pl.hp > pl.maxHp / 2 && c.form?.id !== "flamesout";
      if (burning) dmg *= 0.7;
      // Fruit passives: a Logia body lets weaker foes' hits pass through (stronger ones use Haki).
      let note = "";
      const r = pv.resist[c.dmgType] ?? 1;
      if (pv.intangible && c.oppPower < 60 && rng() < 0.75) { dmg = 0; note = `${c.opponent}'s attack passes straight through your body!`; }
      else if (pv.barrier && rng() < pv.barrier) { dmg = 0; note = "Your barrier blocks it completely!"; }
      else if (r === 0) { dmg = 0; note = `It can't hurt you — you're immune to ${c.dmgType}!`; }
      else dmg *= r * (c.weak > 0 ? 0.7 : 1);
      dmg = Math.round(dmg);
      pl.hp = Math.max(0, pl.hp - dmg);
      if (dmg > 0 && pv.reflect) { const back = Math.max(1, Math.round(dmg * pv.reflect)); c.oppHp = Math.max(1, c.oppHp - back); note = `You send ${back} back at ${c.opponent}!`; }
      if (race.flames && !burning && !c.flamesOut) { c.flamesOut = true; log.push("Your back-flames gutter out — you're no longer shielded by them."); }
      if (dmg > 0) log.push(`${roll === 20 ? "CRITICAL! " : ""}${heavy ? `${c.opponent} unleashes ${c.signature}` : counter ? `${c.opponent} counters you` : `${c.opponent} hits you`} for ${dmg}${guard && heavy ? " (you braced for it)" : ""}!${r < 1 && r > 0 ? " Your body takes the edge off it." : r > 1 ? " It hits your weak spot!" : ""}`);
      if (note) log.push(note);
    } else {
      log.push(heavy ? `${c.signature} misses you by a hair!` : dodge || obs ? `You see it coming and slip past ${c.opponent}'s attack.` : `You dodge ${c.opponent}'s attack.`);
    }
    // Foes waiting their turn get hits in too (half strength: they're circling, not all-in).
    for (const q of c.queue || []) {
      if (pl.hp <= 0) break;
      if (obs >= 1 && q.power <= pPow - 10) continue;
      if (d20(rng) + q.power / 5 >= d20(rng) + pPow / 5 + obs + (guard ? 3 : 0)) {
        const d = Math.round(enemyBase(q.power) * diff.enemyDmg * gapScale(q.power - pPow) * ENEMY_DMG * 0.5);
        pl.hp = Math.max(0, pl.hp - d);
        log.push(`${q.name} gets a hit in for ${d}!`);
      }
    }
    if (c.weak > 0) c.weak -= 1;
    if (c.blind > 0) c.blind -= 1;
    if (c.exposed > 0) c.exposed -= 1;
    for (const k of Object.keys(c.buffs || {})) if (c.buffs[k] > 0) c.buffs[k] -= 1;
    c.intent = nextIntent(c, rng);
    if (c.foresight > 0) c.foresight -= 1;
    if (c.oppHitRounds > 0) c.oppHitRounds -= 1;
    if (pl.hp <= 0 && pv.revive && !c.revived && !c.trial) {
      c.revived = true;
      pl.hp = Math.round(pl.maxHp * 0.4);
      log.push("Your soul refuses to leave — you rise again!");
    }
    if (pl.hp <= 0) {
      c.over = "lost";
      if (c.trial) {
        pl.hp = Math.max(1, Math.round(pl.maxHp * 0.3));
        for (const k of c.trial) s.training[k] = 50;
        s.hakiTrial = null;
        log.push(`You fail the ${c.trial.join(" and ")} Haki trial. Back to training (50/100).`);
      } else {
        log.push("Everything goes black…");
        if (rng() < difficultyOf(s).deathOnLoss) { c.died = true; s.pendingDeath = true; }
      }
    }
  }

  if (!c.over && pv.regen && pl.hp > 0 && pl.hp < pl.maxHp) { const h = Math.max(1, Math.round(pl.maxHp * pv.regen)); pl.hp = Math.min(pl.maxHp, pl.hp + h); log.push(`Your fruit mends you: +${h} HP.`); }
  if (!c.over && c.form?.drain && pl.hp > 0) {
    const d = Math.max(1, Math.round(pl.maxHp * c.form.drain));
    if (pl.hp <= d) { log.push(`Exhausted, you drop out of ${c.form.name}.`); c.form = null; }
    else { pl.hp -= d; log.push(`${c.form.name} burns your stamina: -${d} HP.`); }
  }
  awakenOnTheBrink(s, log);
  c.round += 1;
  c.log = [...c.log, ...log].slice(-40);
  return s;
}

// Life or death: someone secretly born with Conqueror's Haki (see rollKingly) awakens it when a fight
// drives them to a quarter of their HP or less.
function awakenOnTheBrink(s, log) {
  const pl = s.player;
  if (pl.kingly && !pl.haki.conqueror && pl.hp > 0 && pl.hp <= pl.maxHp * 0.25) {
    pl.haki.conqueror = 1;
    pl.kingSeen = true;
    log.push("On the brink of defeat, your will explodes outward — the air cracks black and red. You've awakened Conqueror's Haki!");
  }
  for (const m of s.combat.squad || []) {
    const mate = s.crew.find((x) => x.name === m.name);
    if (!mate?.kingly || mate.haki?.conqueror || m.hp <= 0 || m.hp > m.maxHp * 0.25) continue;
    mate.haki.conqueror = 1;
    mate.kingSeen = true;
    m.haki = { ...m.haki, conqueror: 1 };
    log.push(`${m.name}, beaten to the edge, unleashes a wave of will — Conqueror's Haki awakens!`);
  }
}

// ── After a win: what happens to the loser. Strong foes are hard to hold or kill even when beaten. ──
export const FATES = [
  { id: "spare", label: "Leave them beaten", status: "knocked out", desc: "They're out cold. They'll wake up — and remember." },
  { id: "capture", label: "Capture them", status: "captured", desc: "Tie them up. Bounty hunters and Marines collect the reward." },
  { id: "kill", label: "Finish them", status: "dead", desc: "A mortal wound: they die within a day unless someone's doctor gets to them. A Dead or Alive bounty still pays. Their crew and the world will react." },
];

// God's Knights regenerate from any wound unless the blow is coated in Conqueror's Haki: they can be
// beaten and captured, but only killed if you, or a crewmate fighting beside you, has Conqueror's.
export const cantKill = (state, name) => {
  if (findCharacter(name, state.era)?.faction !== "knights") return false;
  const c = state.combat;
  const fighters = [state.player, ...(c?.squad || []), ...(c?.duels || []).map((d) => state.crew.find((m) => m.name === d.crew))];
  return !fighters.some((f) => (f?.haki?.conqueror || 0) >= 1);
};

export function fateChance(state, fateId, power = state.combat.oppPower, name = state.combat.opponent) {
  const c = state.combat;
  if (fateId === "spare") return 100;
  if (fateId === "kill" && cantKill(state, name)) return 0;
  const gap = Math.max(0, power - (c.startPower ?? powerOf(state.player)));
  const legend = Math.max(0, power - 60);
  const help = fateId === "capture" ? (state.crew.length ? 10 : 0) + (gearBonus(state.player).cuffs ? 15 : 0) : 0;
  return clamp(Math.round((fateId === "capture" ? 75 : 85) - gap * 2 - legend * 1.5 + help + difficultyOf(state).odds), 5, 95);
}

// Rolls the chosen fate; failure means they escape. Records it and applies the consequences.
// Everyone beaten in a fight: by you, one after another, and by your crewmates in their duels.
export const beatenIn = (c) => [...(c.downed?.length ? c.downed : [{ name: c.opponent, power: c.oppPower }]), ...(c.duels || []).filter((d) => d.won).map((d) => ({ name: d.foe, power: d.power }))];
// Decides what happens to the beaten — one of them (`who`), or everyone not yet decided. Each is rolled.
export function decideFate(state, fateId, rng = Math.random, who = null) {
  const s = structuredClone(state);
  const c = s.combat;
  const fate = FATES.find((f) => f.id === fateId);
  if (!c || c.over !== "won" || c.fate || !fate) return state;
  c.fateAll ||= [];
  const pending = beatenIn(c).filter((b) => !c.fateAll.some((f) => f.name === b.name) && (!who || b.name === who));
  if (!pending.length) return state;
  // An unkillable foe is left beaten instead (the UI won't offer it, but never let it become an escape).
  for (const b of pending) {
    const f = fateId === "kill" && cantKill(state, b.name) ? FATES[0] : fate;
    settleFate(s, c, f, b, fateChance(state, f.id, b.power, b.name), rng);
  }
  if (beatenIn(c).every((b) => c.fateAll.some((f) => f.name === b.name))) c.fate = c.fateAll.find((f) => f.name === c.opponent) || c.fateAll[0];
  for (const n of autoTakeOver(s, pending.map((b) => b.name))) {
    c.log.push(`With ${n} beaten, their people now answer to you (auto take-over).`);
    c.takenOver = [...(c.takenOver || []), n];
  }
  return s;
}
function settleFate(s, c, fate, { name, power }, chance, rng) {
  const ok = rng() * 100 < chance;
  const status = ok ? fate.status : "escaped";
  const canon = findCharacter(name, s.era);
  const fateId = fate.id;
  const rec = { name, choice: fateId, status, chance };
  c.fateAll.push(rec);
  if (status !== "dead") c.log.push({ "knocked out": `${name} lies unconscious.`, captured: `${name} is bound and captured!`, dead: `${name} will never get up again.`, escaped: `${name} breaks free and escapes, swearing revenge!` }[status]);
  s.fates[name] = { status, day: s.day, by: fateId, location: s.location, power };
  const deed = (text, kind, notoriety) => s.deeds.push({ day: s.day, text, kind, targets: [name], notoriety, location: s.location });
  // Posters say "Dead or Alive": capturing or killing pays the bounty, if you can claim it at a Marine
  // base (Government side, or not wanted yourself — like Zoro the bounty hunter).
  const collect = () => {
    if (!canon?.bounty || !(isWorldGov(s) || s.player.bounty === 0)) return;
    s.player.berries += canon.bounty; rec.reward = canon.bounty; c.log.push(`You collect the ฿${canon.bounty.toLocaleString()} bounty.`);
  };
  // Spoils: a famous fighter beaten for good drops their signature weapon (once).
  const loot = LOOT[canon?.name];
  if (loot && status !== "escaped" && !(s.looted || []).includes(loot.id)) {
    s.looted = [...(s.looted || []), loot.id];
    s.player.items.push(loot.name);
    rec.loot = loot.name;
    c.log.push(`You take ${name}'s ${loot.name}! (In your Inventory: equip it or give it to a crewmate.)`);
  }
  if (status === "dead") {
    // Mortally wounded, not dead yet: they die when the day passes unless a doctor saves them (state.js).
    s.fates[name] = { ...s.fates[name], status: "dying", until: s.day + 1, killed: true };
    rec.status = "dying";
    c.log.push(`${name} is mortally wounded — they'll die within a day unless a doctor gets to them.`);
    deed(`Struck down ${name}`, "defeated", power >= 70 ? 3 : canon ? 2 : 1);
    collect();
  } else if (status === "captured") {
    s.whereabouts[name] = "captured";
    deed(`Captured ${name}`, "defeated", canon ? 2 : 1);
    collect();
    if (isWorldGov(s)) s.allegiance.merit += 20;
  } else if (status === "escaped") {
    // A captain who got away no longer leads the crew you took from them (an Emperor's crew comes with the seat).
    for (const u of s.fleet || []) if (u.leader === name) u.leader = fleetOfficers(s, u)[0] || s.crew[0]?.name || name;
    s.relations[name] = { ...(s.relations[name] || { attitude: 0, note: "", bond: "" }), attitude: clamp((s.relations[name]?.attitude || 0) - 20, -100, 100), note: "Escaped after you beat them — wants revenge" };
  }
}

// Rewards for one beaten foe: bounty or merit, seats, XP, Haki practice. Adds up over a group fight.
function rewardWin(s, c, pPow, log) {
  const pl = s.player;
  if (s.arc && c.opponent === s.arc.villain && !s.arc.beaten) {
    Object.assign(s.arc, { stage: 3, beaten: true });
    log.push(`The climax is won — the "${s.arc.title}" arc moves to its resolution.`);
  }
  const award = awardVictory(s, c.opponent, c.oppPower, c.startPower ?? pPow);
  c.award = { bounty: (c.award?.bounty || 0) + (award.bounty || 0), merit: (c.award?.merit || 0) + (award.merit || 0) };
  if (award.bounty > 0) log.push(s.bountyPending ? `The Government takes note: +฿${award.bounty.toLocaleString()} on your next wanted poster (฿${s.bountyPending.to.toLocaleString()}).` : `Your bounty rises by ฿${award.bounty.toLocaleString()} (now ฿${pl.bounty.toLocaleString()}).`);
  if (award.merit) log.push(`+${award.merit} merit.`);
  const held = s.seats.emperor.includes(c.opponent) && !isWorldGov(s) ? emperorGuard(s, c.opponent) : [];
  const seats = claimSeats(s, c.opponent);
  c.seats = [...(c.seats || []), ...seats];
  for (const seat of seats) log.push(`You take ${c.opponent}'s place: ${{ emperor: "Emperor of the Sea", admiral: "Admiral", fleetAdmiral: "Fleet Admiral" }[seat]}!`);
  if (held.length) { c.held = held; log.push(`${c.opponent} is down, but ${held.join(" and ")} still hold their crew together — beat them too to take the Emperor's seat and lands.`); }
  const island = claimIsland(s, c.opponent);
  if (island) { c.island = island; log.push(isWorldGov(s) ? `${island} is under your protection now (World → Territory).` : `${island} is yours now — set how you rule it under World → Territory.`); }
  // Beating someone weaker teaches little; beating someone stronger teaches a lot.
  const gap = c.oppPower - (c.startPower ?? pPow);
  const xp = clamp(Math.round(c.oppPower * 2 + gap * 8), 5, 600);
  c.xp = (c.xp || 0) + xp;
  if (gap >= -10) {
    const hx = clamp(15 + gap * 2, 5, 40);
    for (const k of HAKI_KEYS) addHakiXp(s, k, hx);
    log.push(`The fight sharpens your Haki (+${hx} training).`);
  }
  const levels = gainXp(s, xp);
  log.push(`+${xp} XP${levels ? ` — LEVEL UP! You are now level ${pl.level}.` : ""}`);
}

// Text handed to the Game Master after the fight so it narrates consequences.
export function combatSummary(state) {
  const c = state.combat;
  if (c.trial) return `[HAKI TRIAL — resolved by the game] I ${c.over === "won" ? `passed my ${c.trial.join(" and ")} Haki trial against ${c.opponent}; ${c.trial.map((k) => `my ${k} Haki is now level ${state.player.haki[k]}`).join(", ")}` : `failed my ${c.trial.join(" and ")} Haki trial against ${c.opponent} and must train more`}. Narrate it briefly (hp_change 0).`;
  const outcome = c.died ? `I was KILLED by ${c.opponent} — narrate my death and set game_over true`
    : { won: `I defeated ${c.opponent}`, lost: `I was defeated by ${c.opponent}`, fled: `I escaped from ${c.opponent}` }[c.over] || `The fight with ${c.opponent} was interrupted`;
  const used = Object.keys(c.used || {});
  return `[FIGHT RESULT — already resolved with dice; my HP is already applied, so use hp_change 0] ${outcome} after ${c.round - 1} rounds. ${c.opponent} ended at ${c.oppHp}/${c.oppMaxHp} HP.${c.tactic ? ` Battle plan: ${c.tactic}.` : ""}${used.length ? ` Techniques I used: ${used.join(", ")}.` : ""}${c.ally ? ` ${c.ally.name} fought on the flank.` : ""}${c.squad?.length ? ` My crewmates ${c.squad.map((m) => `${m.name}${m.hp === 0 ? " (knocked out)" : ""}`).join(" and ")} fought beside me.` : ""}${c.award?.bounty ? ` The game already counted this win toward my bounty (+${c.award.bounty.toLocaleString()}) — don't add more for it, and don't announce a new poster: the game issues those.` : ""}${c.seats?.length ? ` By defeating them I TOOK THEIR SEAT as ${c.seats.map((x) => ({ emperor: "one of the Four Emperors", admiral: "an Admiral", fleetAdmiral: "Fleet Admiral" }[x])).join(" and ")} — the whole world reacts.${c.seats.includes("emperor") ? " Their territory is mine, and their crew and every crew sworn under them now sail in my fleet (the game already added them)." : ""}` : ""}${c.held ? ` ${c.opponent} is beaten but KEEPS their Emperor seat and lands: their commanders ${c.held.join(" and ")} still hold the crew together, and the player must beat them too.` : ""}${c.island ? ` The game made ${c.island} the player's territory${isWorldGov(state) ? ", under their protection as a Government officer (it pays them nothing)" : ""}.` : ""}${c.phases ? ` ${c.opponent} rose again ${c.phase - 1} time(s) during the fight.` : ""}${c.fate ? ` Afterward I chose to ${FATES.find((f) => f.id === c.fate.choice)?.label.toLowerCase()} (${c.fate.chance}% chance): ${{ "knocked out": `${c.opponent} is knocked out and will wake up later`, captured: `${c.opponent} is now my captive${c.fate.reward ? ` and I collected their ${c.fate.reward.toLocaleString()} berry bounty` : ""}`, dead: `${c.opponent} is DEAD — permanently${c.fate.reward ? ` and I collected their ${c.fate.reward.toLocaleString()} berry bounty` : ""}`, dying: `${c.opponent} is MORTALLY WOUNDED and will die within a day unless a doctor saves them — don't decide it in the narration, the game does${c.fate.reward ? `; I collected their ${c.fate.reward.toLocaleString()} berry bounty` : ""}`, escaped: `${c.opponent} broke free and escaped, swearing revenge` }[c.fate.status]}.` : ""}${c.fate?.loot ? ` I took their ${c.fate.loot} as a spoil of war — they no longer have it.` : ""} ${c.downed?.length > 1 ? ` In all I beat ${c.downed.map((d) => d.name).join(", ")} one after another.` : ""}${c.queue?.length ? ` Still standing on their side: ${c.queue.map((q) => q.name).join(", ")}.` : ""}${c.duels?.length ? ` My side fought their own duels: ${c.duels.map((d) => `${d.crew}${d.ally ? " (my ally)" : ""} ${d.won ? "beat" : "lost to"} ${d.foe}`).join("; ")}.` : ""}${c.fateAll?.length > 1 ? ` Fates: ${c.fateAll.map((f) => `${f.name} ${f.status}`).join(", ")}.` : ""}${c.takenOver ? ` The game already took over the crews of ${c.takenOver.join(" and ")}: their people now sail in my fleet under my flag.` : ""} Narrate the aftermath and its consequences (deeds, relationships, bounty, how onlookers react).`;
}

// ── Haki trials: a fight against someone stronger; winning raises the Haki level. ──
const TRIALS = {
  armament: "Trial of Armament — a Haki-clad master",
  observation: "Trial of Observation — a blindfolded duel",
  conqueror: "Trial of Conqueror — a clash of wills",
};
// Several ready at once are one combined trial, a little harder: +4 power for each extra Haki.
export function startTrial(state) {
  const ks = state.hakiTrial;
  if (!ks?.length) return state;
  const name = ks.length > 1 ? `Combined Trial — ${ks.map((k) => k[0].toUpperCase() + k.slice(1)).join(" & ")}` : TRIALS[ks[0]];
  const s = startCombat(state, { name, power: powerOf(state.player) + 8 + 4 * (ks.length - 1) }, "headon");
  s.combat.trial = ks;
  s.combat.squad = []; // you face a trial alone
  s.combat.log.push(`Pass this trial to reach ${ks.map((k) => `${k} Haki level ${state.player.haki[k] + 1}`).join(" and ")}. Losing sends you back to training.`);
  return s;
}

// What your ability scores do in a fight (D&D modifiers: 10 = +0, 14 = +2, 18 = +4).
export function statEffects(player) {
  const m = (k) => statMod(player.stats?.[k] ?? 10);
  return {
    dmg: 1 + 0.08 * Math.max(-2, m("strength")),        // STR: +8% damage per point
    hit: m("speed"),                                      // SPD: to hit…
    dodge: m("speed"),                                    // …and to dodge
    taken: 1 - 0.06 * clamp(m("durability"), -2, 5),      // DUR: −6% damage taken per point
    critOn: 20 - Math.max(0, Math.floor(m("intellect") / 2)), // INT: crit on 19+ at +2, 18+ at +4
    crewHit: Math.floor(m("charisma") / 2),               // CHA: your crew fights better for you
  };
}

// Trained Armament Haki coats every attack on its own: +10% damage per level above 1.
export const armamentCoat = (player) => 1 + 0.1 * Math.max(0, (player.haki?.armament || 0) - 1);
// Conqueror's 4+ with Armament 4+: every attack is coated in Conqueror's too, like Luffy, Kaido and Shanks:
// +25% damage at 4, +35% at 5, on top of the Armament coating.
export const conquerorCoat = (player) => ((player.haki?.conqueror || 0) >= 4 && (player.haki?.armament || 0) >= 4 ? 1.15 + 0.1 * (player.haki.conqueror - 3) : 1);
