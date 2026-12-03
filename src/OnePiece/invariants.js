// Rules a save must never break, whatever the narrator wrote. Returns a list of what's broken ([] = healthy).
// Used by the tests (real saves and fuzzed turns) to catch whole classes of bugs, not one at a time.
import { LOCATIONS } from "./data/world.js";
import { captives, fruitId, isWarlord, isWorldGov, readyTrials } from "./state.js";

const dupes = (list) => list.filter((x, i) => list.indexOf(x) !== i);

export function checkSave(s) {
  const out = [];
  const p = s.player;
  const bad = (cond, msg) => { if (cond) out.push(msg); };
  bad(!LOCATIONS[s.location], `location "${s.location}" doesn't exist`);
  bad(s.voyage && (!LOCATIONS[s.voyage.to] || s.voyage.to === s.location), `voyage to ${s.voyage?.to} from where you already are, or nowhere`);
  bad(!Number.isInteger(s.day) || s.day < 1, `day ${s.day}`);
  for (const k of ["hp", "maxHp", "berries", "bounty", "level", "xp"]) bad(!Number.isFinite(p[k]), `player.${k} is ${p[k]}`);
  bad(p.hp < 0 || p.hp > p.maxHp, `HP ${p.hp}/${p.maxHp}`);
  bad(p.berries < 0, `berries ${p.berries}`);
  const ate = [p.fruit, ...(p.extraFruits || [])].filter(Boolean).map(fruitId);
  bad(dupes(ate).length, `ate the same fruit twice: ${dupes(ate)}`);
  const held = p.items.filter((i) => /^devil fruit:/i.test(i)).map(fruitId);
  bad(held.some((f) => ate.includes(f)), "holds a fruit they already ate");
  for (const [k, v] of Object.entries(p.haki || {})) bad(!(v >= 0 && v <= 5), `haki.${k} = ${v}`);
  for (const k of ["armament", "observation", "conqueror", "fruit"]) bad(!(s.training[k] >= 0 && s.training[k] <= 100), `training.${k} = ${s.training[k]}`);
  if (!s.combat?.trial) {
    const ready = readyTrials(s);
    bad(JSON.stringify(s.hakiTrial || []) !== JSON.stringify(ready), `Haki trial ${JSON.stringify(s.hakiTrial)} but ready: ${JSON.stringify(ready)}`);
  }
  const crew = s.crew.map((m) => m.name);
  bad(dupes(crew).length, `crewmate twice: ${dupes(crew)}`);
  bad(crew.includes(p.name), "the player is in their own crew");
  bad(captives(s).some((n) => crew.includes(n)), "a crewmate is also a captive");
  for (const m of s.crew) bad(!(m.loyalty >= 0 && m.loyalty <= 100 && m.morale >= 0 && m.morale <= 100), `${m.name}: loyalty ${m.loyalty}, morale ${m.morale}`);
  bad(isWarlord(s) && isWorldGov(s), "a Warlord on the Government side");
  for (const [n, rel] of Object.entries(s.relations || {})) bad(!(rel.attitude >= -100 && rel.attitude <= 100), `${n}: attitude ${rel.attitude}`);
  bad((s.allies || []).some((a) => crew.includes(a)), `an ally is also a crewmate: ${(s.allies || []).filter((a) => crew.includes(a))}`);
  for (const [k, v] of Object.entries(p.stats || {})) bad(!Number.isFinite(v), `stats.${k} = ${v}`);
  bad(p.bounty < 0, `bounty ${p.bounty}`);
  bad(!["string", "undefined"].includes(typeof s.ship?.name) || !s.ship || !(s.ship.hull >= 0 && s.ship.hull <= s.ship.maxHull), `ship ${JSON.stringify(s.ship && { hull: s.ship.hull, max: s.ship.maxHull })}`);
  for (const [seat, names] of Object.entries(s.seats || {})) bad(dupes(names).length, `${seat} seat held twice by ${dupes(names)}`);
  const seated = Object.values(s.seats || {}).flat();
  bad(dupes(seated).length, `holds two seats at once: ${dupes(seated)}`);
  for (const [loc, who] of Object.entries(s.control || {})) bad(!LOCATIONS[loc] || who === undefined, `control of "${loc}" by ${who}`);
  return out;
}
