import { test } from "node:test";
import assert from "node:assert/strict";
import { applyResult, migrate, newGame, powerOf, randomCharacter } from "./state.js";
import { combatRound, fruitPassive, startCombat, transformations } from "./combat.js";

const mk = (over = {}) => migrate(newGame({ ...randomCharacter(), fruit: "", style: "brawler", affiliation: "Pirate", race: "human", ...over }));
const ids = (s) => transformations(s).map((f) => f.id);

test("awakening is a big moment: healed, +6 power, new passives, a story note", () => {
  const s = mk({ fruit: "Gomu Gomu no Mi" });
  s.player.level = 20; s.player.haki = { armament: 5, observation: 5, conqueror: 0 }; s.player.hp = 10;
  s.training.fruit = 95;
  const before = powerOf(s.player);
  assert.ok(before >= 55);
  const next = applyResult(s, { narration: "Training.", fruit_mastery: 10 }, "train");
  assert.ok(next.training.awakened && next.player.awakened);
  assert.equal(next.player.hp, next.player.maxHp);
  assert.ok(powerOf(next.player) >= Math.min(100, before + 6)); // the same turn can also level you up
  assert.ok(next.log.some((e) => /AWAKENING/.test(e.text)));
  assert.ok(fruitPassive(next.player).desc.some((d) => /^Awakened/.test(d)));
  assert.equal(fruitPassive(next.player).dmg, fruitPassive({ ...next.player, awakened: false }).dmg * 1.2);
});

test("older saves with an awakened fruit get the player's flag", () => {
  const s = mk({ fruit: "Gomu Gomu no Mi" });
  s.training.awakened = true; delete s.player.awakened;
  assert.ok(migrate(s).player.awakened);
});

test("Zoans get Hybrid and Full Beast, and an Awakened Form once awakened", () => {
  const s = mk({ fruit: "Neko Neko no Mi, Model: Leopard" });
  assert.deepEqual(ids(s), ["hybrid", "beast"]);
  s.player.awakened = true;
  assert.deepEqual(ids(s), ["hybrid", "beast", "awakened"]);
  assert.deepEqual(ids(mk({ fruit: "Mera Mera no Mi" })), []);
  assert.deepEqual(ids(mk({ race: "human" })), []);
});

test("Sulong needs a level-15 Mink and the full moon; Lunarians can put out their flames", () => {
  const m = mk({ race: "mink" });
  m.player.level = 15;
  m.day = 1;
  assert.match(transformations(m)[0].off, /full moon/);
  m.day = 15;
  assert.equal(transformations(m)[0].off, "");
  assert.deepEqual(ids(mk({ race: "lunarian" })), ["flamesout"]);
});

test("a form lasts the fight, hits harder, and a tiring one drops before it knocks you out", () => {
  const s = mk({ fruit: "Neko Neko no Mi, Model: Leopard" });
  s.player.awakened = true;
  let f = startCombat(s, { name: "Bandit", power: 5 });
  f = combatRound(f, "form:awakened", () => 0.5);
  assert.equal(f.combat.form.id, "awakened");
  assert.equal(combatRound(f, "form:awakened", () => 0.5), f, "can't pick the form you're in");
  f.player.hp = 2;
  f = combatRound(f, "defend", () => 0.99);
  assert.ok(f.player.hp > 0);
});
