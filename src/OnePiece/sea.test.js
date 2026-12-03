import test from "node:test";
import assert from "node:assert/strict";
import { applyResult, migrate, newGame, routeWarnings, sailLeg, vivreCard, onlyAlive } from "./state.js";
import { applyVoyage } from "./events.js";
import { startCombat } from "./combat.js";

const fresh = (start = "dawn", race = "human") => newGame({ name: "T", origin: "east", start, race });
const withUp = (s, ...ups) => ({ ...s, ship: { ...s.ship, upgrades: [...s.ship.upgrades, ...ups] } });

test("Fish-Man Island needs a Bubble Coating, unless you can swim down", () => {
  const s = { ...fresh(), location: "sabaody" };
  const r = applyResult(s, { narration: "x", location: "fishman" }, "dive");
  assert.equal(r.location, "sabaody");
  assert.match(r.log.map((l) => l.text).join("\n"), /Bubble Coating/);
  assert.equal(applyResult(withUp(s, "coating"), { narration: "x", location: "fishman" }, "dive").location, "fishman");
  assert.ok(sailLeg({ ...s, player: { ...s.player, race: "fishman", fruit: "" } }, "sabaody", "fishman").ok);
  assert.ok(routeWarnings(s, "wano").some((w) => /Calm Belt/.test(w)), "no coating: round by the Calm Belt");
  assert.ok(routeWarnings(s, "fishman").some((w) => /Coating/.test(w)));
});

test("Log Pose: without one Grand Line voyages take twice as long; Grand Line starters get one", () => {
  const s = { ...fresh(), location: "water7", ship: { ...fresh().ship, upgrades: [] } };
  const lost = sailLeg(s, "water7", "enieslobby");
  const pose = sailLeg(withUp(s, "logpose"), "water7", "enieslobby");
  const eternal = sailLeg(withUp(s, "eternal"), "water7", "enieslobby");
  assert.equal(lost.days, (pose.days - 1) * 2);
  assert.equal(eternal.days, pose.days - 1, "an Eternal Pose needn't wait to set");
  assert.ok(newGame({ name: "T", origin: "paradise", start: "water7", race: "human" }).ship.upgrades.includes("logpose"));
  assert.ok(!fresh("dawn").ship.upgrades.includes("logpose"));
});

test("old saves: the duplicate Coup de Burst becomes the working one", () => {
  assert.deepEqual(migrate({ ...fresh(), ship: { ...fresh().ship, upgrades: ["burst"] } }).ship.upgrades, ["coupdeburst"]);
});

test("Sick Bay heals as days pass; the Galley keeps morale on long voyages", () => {
  const s = { ...fresh(), player: { ...fresh().player, hp: 10 } };
  assert.equal(applyResult(s, { narration: "x", day_advance: 5 }, "rest").player.hp, 10);
  const healed = applyResult(withUp(s, "sickbay"), { narration: "x", day_advance: 5 }, "rest").player;
  assert.equal(healed.hp, 10 + Math.round(healed.maxHp * 0.15));
  const crew = { ...s, crew: [{ name: "Nami", role: "Navigator", morale: 60, loyalty: 50 }] };
  assert.equal(applyResult(crew, { narration: "x", location: "loguetown" }, "sail").crew[0].morale, 57, "dawn → loguetown is a long voyage");
  assert.equal(applyResult(withUp(crew, "kitchen"), { narration: "x", location: "loguetown" }, "sail").crew[0].morale, 60);
});

test("Knock Up Stream can throw you back to Jaya; the dive can meet a Kraken; no storms in the Calm Belt", () => {
  const s = { ...fresh(), location: "skypiea", player: { ...fresh().player, voice: false } };
  const fell = applyVoyage(s, "jaya", () => 0.1);
  assert.equal(fell.location, "jaya");
  const deep = { ...withUp(s, "coating"), location: "fishman" };
  let k = 0;
  assert.equal(applyVoyage(deep, "sabaody", () => [0.1, 0.9, 0.5][k++]).pendingCombat?.name, "Kraken");
  const calm = { ...withUp(s, "seastone"), location: "amazonlily" };
  k = 0;
  const v = applyVoyage(calm, "shells", () => [0.01, 0.1, 0.0, 0.5][k++]); // would be a storm anywhere else
  assert.ok(!/storm/.test(v.log.at(-1)?.text || ""));
});

test("combat: seastone saps fruit users; fruit users fight warily at sea; cannons soften ships", () => {
  const s = fresh();
  const fruity = { ...s, player: { ...s.player, fruit: "Gomu Gomu no Mi" } };
  assert.equal(startCombat(fruity, { name: "Smoker", power: 60 }).combat?.dealt ?? startCombat(fruity, { name: "Smoker", power: 60 }).dealt, 0.75);
  const sea = startCombat(fruity, { name: "Rival pirate captain", power: 30, atSea: true });
  assert.equal((sea.combat || sea).taken, 1.15);
  const land = startCombat(s, { name: "Rival pirate captain", power: 30 });
  const shot = startCombat(withUp(s, "cannons"), { name: "Rival pirate captain", power: 30, atSea: true });
  assert.ok((shot.combat || shot).oppHp < (land.combat || land).oppHp);
});

test("Vivre Cards point to their owner; Poneglyph readers are wanted ONLY ALIVE", () => {
  const s = { ...fresh(), whereabouts: { Shanks: "elbaf" } };
  s.player = { ...s.player, voice: false, poneglyphReader: false }; // a new game hides the Voice 3% of the time
  assert.match(vivreCard(s, "Vivre Card: Shanks"), /Elbaf/);
  assert.match(vivreCard({ ...s, fates: { Shanks: { status: "dead" } } }, "Vivre Card: Shanks"), /ash/);
  assert.equal(vivreCard(s, "Log Pose"), "");
  assert.equal(onlyAlive(s), false);
  assert.equal(onlyAlive({ ...s, player: { ...s.player, voice: true } }), true);
});

test("Navy ships: only the Government side gets them, at any port, each with a seastone keel", async () => {
  const { buyShip, hasKeel } = await import("./state.js");
  const pirate = { ...fresh(), player: { ...fresh().player, berries: 1e9 } };
  assert.throws(() => buyShip(pirate, "battleship"), /Navy/);
  const marine = { ...pirate, location: "dawn", allegiance: { ...pirate.allegiance, faction: "marines", rank: "Captain" } };
  const s = buyShip(marine, "battleship");
  assert.equal(s.ship.type, "battleship");
  assert.equal(s.ship.maxHull, 400);
  const defector = { ...s, allegiance: { ...s.allegiance, faction: "own" } };
  assert.ok(hasKeel(defector), "the keel is built into the ship");
  assert.ok(!hasKeel(pirate));
});

test("the same Devil Fruit can't be eaten twice, however it's spelled; saves that did are repaired", async () => {
  const { eatFruit, migrate } = await import("./state.js");
  const g = fresh();
  const s = { ...g, player: { ...g.player, fruit: "Kaze Kaze no Mi (Logia: wind)", multiFruit: true, extraFruits: [] } };
  const again = applyResult(s, { narration: "x", devil_fruit: "Kaze Kaze no Mi" }, "eat");
  assert.deepEqual(again.player.extraFruits, [], "no second copy");
  assert.ok(!again.pendingDeath);
  assert.equal(eatFruit(s, "Devil Fruit: Kaze Kaze no Mi").outcome, "already");
  assert.equal(eatFruit(s, "Gomu Gomu no Mi").outcome, "survived", "a different fruit still works on a special body");
  const broken = { ...s, player: { ...s.player, extraFruits: ["Kaze Kaze no Mi", "Gomu Gomu no Mi", "Gomu Gomu no Mi"] } };
  assert.equal(migrate(structuredClone(broken)).player.extraFruits.length, 1, "only the Gomu Gomu no Mi, once");
});

test("anyone can name or rename their ship, Marines on a Navy ship included", async () => {
  const { renameShip } = await import("./state.js");
  const g = fresh();
  const marine = { ...g, allegiance: { ...g.allegiance, faction: "marines", rank: "Captain" }, ship: { ...g.ship, type: "warship", name: "Old Gull" } };
  assert.equal(renameShip(marine, "  Sea Hawk  ").ship.name, "Sea Hawk");
  assert.throws(() => renameShip(marine, "   "), /name/);
});

test("a Marine who frees an island takes it under their protection: it counts as territory but pays nothing", async () => {
  const { claimIsland, territories, tributeOf, ruleOf, setRule } = await import("./state.js");
  const g = fresh();
  const s = structuredClone({ ...g, location: "shells", allegiance: { ...g.allegiance, faction: "marines", rank: "Captain" }, arc: { villain: "Axe-Hand Morgan", location: "shells", beaten: false }, control: { shells: "independent" } });
  assert.ok(claimIsland(s, "Axe-Hand Morgan"));
  assert.deepEqual(territories(s), ["shells"]);
  assert.equal(ruleOf(s, "shells"), "protect");
  assert.equal(tributeOf(s, "shells"), 0);
  assert.equal(s.allegiance.faction, "marines", "still a Marine, not a pirate captain");
  assert.equal(setRule(s, "shells", "tyrant"), s, "no tyrant Marines");
});

test("audit fixes: you can't join your own crew, rumors match any spelling, and the story can't move your islands", async () => {
  const { applyEventResult } = await import("./events.js");
  const { controlOf } = await import("./state.js");
  const g = fresh();
  const self = applyResult(g, { narration: "x", crew_join: [{ name: g.player.name, role: "Captain" }] }, "a");
  assert.ok(!self.crew.some((m) => m.name === g.player.name));
  const rumor = { ...g, fruitRumors: [{ fruit: "Raku Raku no Mi", location: "dawn", day: 1 }] };
  assert.equal(applyEventResult(rumor, { fruit_found: "Devil Fruit: raku raku no mi" }).fruitRumors.length, 0, "found it: the rumor is done");
  const mine = { ...g, control: { ...g.control, shells: "own" } };
  const r = applyResult(mine, { narration: "x", control_changes: [{ location: "shells", faction: "bigmom" }, { location: "drum", faction: "own" }] }, "a");
  assert.equal(controlOf(r, "shells"), "own", "the story can't take your island");
  assert.notEqual(controlOf(r, "drum"), "own", "or hand you one");
});
