// Fuzzing: 1,000 turns of random, sloppy narrator replies (loose spellings, impossible moves, odd values)
// through the real turn pipeline, checking the save's invariants after every turn.
import test from "node:test";
import assert from "node:assert/strict";
import { FACTIONS, LOCATIONS } from "./data/world.js";
import { CHARACTERS } from "./data/characters.js";
import { FRUIT_BOOK, applyResult, newGame, randomCharacter } from "./state.js";
import { applyEventResult, applyVoyage, rollEvents } from "./events.js";
import { checkSave } from "./invariants.js";

function rngFrom(seed) { // mulberry32
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function fuzzReply(r, s) {
  const pick = (a) => a[Math.floor(r() * a.length)];
  const num = (n) => Math.round((r() * 2 - 1) * n);
  const locs = Object.keys(LOCATIONS);
  const someone = () => pick([...CHARACTERS.slice(0, 120).map((c) => c.name), "Luffy", "Black Leg Sanji", "Nami (Cat Burglar)", "Nobody", s.player.name, ...s.crew.map((m) => m.name)]);
  const fruit = () => { const f = pick(FRUIT_BOOK).name; return pick([f, `Devil Fruit: ${f}`, f.toLowerCase(), `${f} (Paramecia)`]); };
  const res = { narration: "x" };
  const maybe = (p, k, v) => { if (r() < p) res[k] = v(); };
  maybe(0.3, "location", () => pick([...locs, "Wano Country", "nowhere", s.location]));
  maybe(0.3, "day_advance", () => num(10));
  maybe(0.3, "hp_change", () => num(400));
  maybe(0.3, "berries_change", () => num(5e8));
  maybe(0.15, "bounty", () => Math.abs(num(3e9)));
  maybe(0.2, "training", () => ({ armament: Math.abs(num(60)), observation: Math.abs(num(60)), conqueror: Math.abs(num(60)) }));
  maybe(0.1, "haki_changes", () => ({ armament: num(3), conqueror: num(2) }));
  maybe(0.1, "devil_fruit", fruit);
  maybe(0.1, "fruit_found", fruit);
  maybe(0.05, "fruit_lost", fruit);
  maybe(0.15, "items_gained", () => [fruit(), "Log Pose", "Den Den Mushi"]);
  maybe(0.1, "items_lost", () => [pick(s.player.items.length ? s.player.items : ["x"])]);
  maybe(0.2, "crew_join", () => [{ name: someone(), role: pick(["Navigator", "Cook", "Doctor", "Captain"]) }]);
  maybe(0.1, "crew_leave", () => [someone()]);
  maybe(0.15, "crew_changes", () => [{ name: someone(), morale: num(80), loyalty: num(80) }]);
  maybe(0.1, "allegiance_change", () => ({ faction: pick([...Object.keys(FACTIONS), "own", "marines", "pirates"]), rank: pick(["Captain", "Director", "Admiral", ""]) }));
  maybe(0.15, "merit_change", () => num(80));
  maybe(0.15, "character_moves", () => [{ name: someone(), location: pick([...locs, "captured", "deceased", "unknown"]) }]);
  maybe(0.05, "character_deaths", () => [someone()]);
  maybe(0.05, "captives_released", () => [someone()]);
  maybe(0.1, "control_changes", () => [{ location: pick(locs), faction: pick(["own", "none", "marines", "bigmom", "bogus"]) }]);
  maybe(0.05, "warlord_revoked", () => true);
  maybe(0.1, "arc_start", () => ({ title: "Trouble", villain: someone(), villain_power: Math.abs(num(100)), hook: "x" }));
  maybe(0.1, "arc_end", () => pick(["won", "lost"]));
  maybe(0.1, "ship_type", () => pick(["sloop", "battleship", "adam", "galleon"]));
  maybe(0.1, "relationship_changes", () => [{ name: someone(), change: num(150), bond: pick(["nakama", "rival", ""]) }]);
  maybe(0.05, "body_examined", () => true);
  return res;
}

test("1,000 fuzzed narrator turns never break a save's invariants", () => {
  let broken = [];
  for (let run = 0; run < 10 && !broken.length; run++) {
    const r = rngFrom(1234 + run);
    let s = newGame({ ...randomCharacter(), twoFruits: run % 2 === 0 });
    for (let turn = 0; turn < 100; turn++) {
      if (s.gameOver || s.pendingDeath) break;
      const { state: pre } = rollEvents(s, r);
      const reply = fuzzReply(r, pre);
      s = applyVoyage(applyEventResult(applyResult(pre, reply, "I act"), reply), pre.location, r);
      s.combat = null; // fights are resolved elsewhere; keep the story moving
      const errs = checkSave(s);
      if (errs.length) broken = [`run ${run}, turn ${turn}: ${errs.join("; ")}`, `reply: ${JSON.stringify(reply)}`];
      if (broken.length) break;
    }
  }
  assert.deepEqual(broken, []);
});
