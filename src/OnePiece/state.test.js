import { test } from "node:test";
import assert from "node:assert/strict";
import { STAT_KEYS, applyResult, migrate, newGame, powerOf, randomCharacter as anyCharacter } from "./state.js";
import { BACKGROUNDS } from "./data/world.js";
// Backgrounds with a head start (Haki, a bounty, another island) would make random tests flaky:
// keep the random character on a plain background unless a test picks one.
// Test characters start fruitless: a random fruit's passive (regeneration, a revive, a Logia body) would make
// unrelated fights flaky. Tests about fruits give one explicitly.
const randomCharacter = () => { const c = { ...anyCharacter(), fruit: "" }; return BACKGROUNDS[c.affiliation] ? { ...c, affiliation: "Bounty Hunter" } : c; };
import { CHARACTERS } from "./data/characters.js";
import { FACTIONS, LOCATIONS } from "./data/world.js";

test("roster references valid factions and locations", () => {
  for (const c of CHARACTERS) {
    assert.ok(FACTIONS[c.faction], `${c.name}: bad faction ${c.faction}`);
    assert.ok(LOCATIONS[c.loc] || c.loc === "deceased" || c.loc === "unknown", `${c.name}: bad loc ${c.loc}`);
  }
  assert.equal(new Set(CHARACTERS.map((c) => c.name)).size, CHARACTERS.length, "duplicate names");
});

test("random character makes a playable game", () => {
  const s = newGame(randomCharacter());
  assert.ok(LOCATIONS[s.location]);
  assert.ok(powerOf(s.player) >= 1 && powerOf(s.player) < 40); // a Lunarian with a fruit starts a little ahead
});

test("applyResult clamps untrusted AI output", () => {
  const s = newGame(randomCharacter());
  s.player.kingly = true; // born with Conqueror's, so the story can awaken it
  const before = s.player.stats.strength;
  const next = applyResult(s, {
    narration: "Fight!", location: "not-a-place", hp_change: -9999, berries_change: "abc",
    stat_changes: { strength: 50, luck: 5 }, haki_changes: { conqueror: 3 },
    crew_join: [{ name: "Nami", role: "Navigator" }, { name: "Nami" }],
    relationship_changes: [{ name: "Buggy", change: 500 }], options: ["a", 3, "b"], journal: "x",
  }, "I attack");
  assert.equal(next.location, s.location);
  assert.equal(next.player.hp, 0);
  assert.equal(next.player.berries, s.player.berries);
  assert.equal(next.player.stats.strength, before, "the AI cannot raise stats; only level-ups can");
  assert.equal(next.player.haki.conqueror, 1);
  assert.equal(next.crew.length, 1);
  assert.equal(next.relations.Buggy.attitude, 100);
  assert.deepEqual(next.options, ["a", "b"]);
  assert.equal(next.log.filter((e) => e.role !== "scene").length, 2);
  assert.equal(s.player.hp, s.player.maxHp, "input state not mutated");
});

const fakeStore = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};

test("save slots: write, list, load, delete, import", async () => {
  const { writeSlot, listSlots, loadSlot, deleteSlot, importSave, activeSlotId } = await import("./state.js");
  const store = fakeStore();
  const a = writeSlot(newGame({ ...randomCharacter(), name: "Ann" }), store);
  const b = writeSlot(newGame({ ...randomCharacter(), name: "Bo" }), store);
  assert.notEqual(a.slotId, b.slotId);
  assert.equal(listSlots(store).length, 2);
  assert.equal(activeSlotId(store), b.slotId);
  assert.equal(loadSlot(a.slotId, store).player.name, "Ann");
  const c = importSave(JSON.stringify(a), store);
  assert.notEqual(c.slotId, a.slotId, "import never overwrites");
  assert.throws(() => importSave("{\"nope\":1}", store), /not a Grand Line Saga save/);
  deleteSlot(a.slotId, store);
  assert.equal(listSlots(store).length, 2);
  assert.equal(loadSlot(a.slotId, store), null);
});

test("legacy v1 save migrates into a slot", async () => {
  const { listSlots, loadSlot } = await import("./state.js");
  const store = fakeStore();
  const v1 = newGame(randomCharacter());
  for (const k of ["deeds", "news", "allies", "factions", "slotId"]) delete v1[k];
  v1.version = 1;
  store.setItem("onepiece_save_v1", JSON.stringify(v1));
  const slots = listSlots(store);
  assert.equal(slots.length, 1);
  const loaded = loadSlot(slots[0].id, store);
  assert.deepEqual(loaded.deeds, []);
  assert.equal(loaded.version, 3);
  assert.equal(store.getItem("onepiece_save_v1"), null);
});

test("deeds drive fame, faction standing and character memory", async () => {
  const { fameOf, memoryOf } = await import("./state.js");
  const s = newGame({ ...randomCharacter(), affiliation: "Pirate" });
  assert.equal(fameOf(s).label, "Unknown");
  const next = applyResult(s, {
    narration: "x",
    relationship_changes: [{ name: "Charlotte Cracker", change: -40, note: "beaten" }],
    deeds: [{ text: "Defeated Charlotte Cracker", kind: "defeated", targets: ["Charlotte Cracker"], notoriety: 3 }, { text: "", kind: "x" }],
    faction_changes: [{ faction: "marines", change: 99 }, { faction: "fake", change: 5 }],
    news: ["Rookie downs Sweet Commander!"],
    bounty: 100000000,
  }, "fight");
  assert.equal(next.deeds.length, 1);
  assert.equal(next.factions.bigmom, -10, "comrades notice");
  assert.equal(next.factions.marines, 30, "faction change clamped");
  assert.equal(next.factions.fake, undefined);
  assert.notEqual(fameOf(next).label, "Unknown");
  assert.equal(memoryOf(next, "Charlotte Katakuri").toFaction.length, 1, "sibling heard about it");
  assert.equal(memoryOf(next, "Charlotte Cracker").personal.length, 1);
  assert.equal(next.news.length, 1);
});

const seq = (...vals) => { let i = 0; return () => vals[i++ % vals.length]; };

test("v2 ship string migrates to a ship object", async () => {
  const { migrate } = await import("./state.js");
  const old = newGame(randomCharacter());
  delete old.ship; old.player.ship = "a battered sloop";
  const m = migrate(old);
  assert.equal(m.ship.type, "rowboat");
  assert.equal(m.ship.note, "a battered sloop");
  assert.equal(m.player.ship, undefined);
});

test("allegiance: Marine start, betrayal penalty, rank and merit", async () => {
  const s = newGame({ ...randomCharacter(), affiliation: "Marine Recruit" });
  assert.equal(s.allegiance.faction, "marines");
  const promoted = applyResult(s, { narration: "x", allegiance_change: { rank: "Seaman" }, merit_change: 20 }, "a");
  assert.equal(promoted.allegiance.rank, "Seaman");
  assert.equal(promoted.allegiance.merit, 20);
  const traitor = applyResult(promoted, { narration: "x", allegiance_change: { faction: "redhair", captain: "Shanks", betrayal: true } }, "a");
  assert.equal(traitor.allegiance.faction, "redhair");
  assert.equal(traitor.allegiance.captain, "Shanks");
  assert.equal(traitor.factions.marines, -40);
  assert.equal(traitor.deeds.at(-1).kind, "betrayed");
  const bogus = applyResult(s, { narration: "x", allegiance_change: { faction: "made-up" } }, "a");
  assert.equal(bogus.allegiance.faction, "marines");
});

test("quests: completion builds trust, bonds are validated", () => {
  const s = newGame(randomCharacter());
  const a = applyResult(s, { narration: "x", quests_new: [{ title: "Find the sake", giver: "Roronoa Zoro", goal: "Get rare sake", reward: "Zoro's respect" }] }, "a");
  assert.equal(a.quests.length, 1);
  const b = applyResult(a, { narration: "x", quests_update: [{ title: "Find the sake", status: "completed" }], relationship_changes: [{ name: "Nami", change: 5, bond: "romance" }, { name: "Usopp", change: 5, bond: "best buds" }] }, "a");
  assert.equal(b.quests[0].status, "completed");
  assert.equal(b.relations["Roronoa Zoro"].attitude, 15);
  assert.equal(b.relations.Nami.bond, "romance");
  assert.equal(b.relations.Usopp.bond, "");
  const c = applyResult(b, { narration: "x", quests_update: [{ title: "Find the sake", status: "completed" }] }, "a");
  assert.equal(c.relations["Roronoa Zoro"].attitude, 15, "no double reward");
});

test("Laugh Tale needs all four Road Poneglyphs AND someone who can read them", () => {
  const g = newGame({ ...randomCharacter(), style: "brawler" });
  const s = { ...g, player: { ...g.player, voice: false } };
  assert.equal(applyResult(s, { narration: "x", location: "laughtale" }, "a").location, s.location);
  const all = applyResult(s, { narration: "x", poneglyphs_obtained: ["zou", "wholecake", "onigashima", "fourth", "fake"] }, "a");
  assert.equal(Object.keys(all.poneglyphRubbings).length, 4, "no reader: only rubbings");
  assert.equal(applyResult(all, { narration: "x", location: "laughtale" }, "a").location, s.location);
  const robin = applyResult({ ...all, location: "alabasta" }, { narration: "x", crew_join: [{ name: "Nico Robin" }] }, "a");
  assert.equal(Object.keys(robin.poneglyphRubbings).length, 0, "Robin reads them");
  assert.equal(applyResult({ ...robin, location: "lodestar" }, { narration: "x", location: "laughtale" }, "a").location, "laughtale");
});

test("training XP levels Haki; conqueror needs awakening", () => {
  const s = newGame(randomCharacter());
  let t = s;
  for (let i = 0; i < 4; i++) t = applyResult(t, { narration: "x", training: { armament: 40, conqueror: 40 } }, "a");
  assert.equal(t.player.haki.armament, 0, "100 XP opens a trial instead of levelling");
  assert.deepEqual(t.hakiTrial, ["armament"]);
  assert.equal(t.training.armament, 100);
  assert.equal(t.player.haki.conqueror, 0);
  assert.equal(t.training.conqueror, 0);
});

test("ship: buy, upgrade gating, repair", async () => {
  const { buyShip, buyUpgrade, repairShip } = await import("./state.js");
  const s = { ...newGame(randomCharacter()), location: "dawn" };
  assert.throws(() => buyShip(s, "sloop"), /You need/);
  const rich = { ...s, player: { ...s.player, berries: 50e6 } };
  const sloop = buyShip(rich, "sloop");
  assert.equal(sloop.ship.maxHull, 100);
  assert.throws(() => buyUpgrade(sloop, "coating"), /Sabaody/);
  const dmg = applyResult(sloop, { narration: "x", ship_damage: 30 }, "a");
  assert.equal(dmg.ship.hull, 70);
  assert.equal(repairShip(dmg).ship.hull, 100);
});

test("pursuit events follow bounty, grudges and the rival", async () => {
  const { pursuitEvent } = await import("./state.js");
  const s = newGame(randomCharacter());
  assert.equal(pursuitEvent(s, () => 0.5), "");
  assert.match(pursuitEvent(s, () => 0.01), /rival/);
  const hated = { ...s, factions: { bigmom: -60 } };
  assert.match(pursuitEvent(hated, seq(0.5, 0.05)), /Big Mom/);
  const wanted = { ...s, rival: null, allegiance: { faction: "own" }, player: { ...s.player, bounty: 900e6 } };
  assert.match(pursuitEvent(wanted, () => 0.05), /Admiral|CP0/);
});

test("dice combat follows the power scale", async () => {
  const { startCombat, combatRound } = await import("./combat.js");
  const s = newGame({ ...randomCharacter(), fruit: "" }); // fruit passives (regeneration, a revive) are tested on their own
  // A rookie vs Kaido never wins over many seeded fights.
  let wins = 0;
  for (let seed = 1; seed <= 30; seed++) {
    let x = seed;
    const rng = () => ((x = (x * 16807) % 2147483647) / 2147483647);
    let c = startCombat(s, { name: "Kaido", power: 94 });
    for (let i = 0; i < 60 && !c.combat.over; i++) c = combatRound(c, "strike", rng);
    if (c.combat.over === "won") wins++;
    assert.ok(c.combat.over, "fight ends");
  }
  assert.equal(wins, 0);
  // Conqueror's Haki one-shots a much weaker foe.
  const strong = { ...s, player: { ...s.player, haki: { armament: 5, observation: 5, conqueror: 5 } } };
  const ko = combatRound(startCombat(strong, { name: "Morgan", power: 15 }), "conqueror", () => 0.5);
  assert.equal(ko.combat.over, "won");
  // Unavailable moves do nothing.
  const same = startCombat(s, { name: "Morgan", power: 15 });
  assert.deepEqual(combatRound({ ...same, player: { ...same.player, fruit: "" } }, "fruit"), { ...same, player: { ...same.player, fruit: "" } });
});

test("starting island: picked island is used, bad picks fall back", async () => {
  const { islandsFor } = await import("./state.js");
  assert.ok(islandsFor("paradise").length > 5, "Paradise offers many islands, not just Water 7");
  assert.equal(newGame({ ...randomCharacter(), origin: "paradise", start: "drum" }).location, "drum");
  assert.equal(newGame({ ...randomCharacter(), origin: "east", start: "wano" }).location, "dawn");
  for (let i = 0; i < 20; i++) {
    const f = randomCharacter();
    assert.ok(islandsFor(f.origin).includes(f.start));
  }
});

test("sea chart labels never overlap each other, dots or the edge", async () => {
  const { placeLabels, overlaps } = await import("./chartLabels.js");
  const locs = Object.values(LOCATIONS);
  assert.deepEqual(overlaps(locs, placeLabels(locs)), []);
});

test("island arcs: start, advance, climax hint, win, and leaving abandons", async () => {
  const { rollEvents, applyEventResult } = await import("./events.js");
  const s = { ...newGame(randomCharacter()), rival: null, location: "drum" };
  assert.ok(rollEvents(s, () => 0.99).hints.some((h) => h.startsWith("ISLAND ARC")));
  let a = applyEventResult(s, { arc_start: { title: "Snow Tyrant", villain: "Wapol", villain_power: 15, hook: "a cruel king returns" } });
  assert.equal(a.arc.stage, 0);
  a = applyEventResult(applyEventResult(a, { arc_advance: true }), { arc_advance: true });
  assert.equal(a.arc.stage, 2);
  assert.ok(rollEvents(a, () => 0.99).hints.some((h) => h.includes("ARC CLIMAX") && h.includes("Wapol")));
  const won = applyEventResult(a, { arc_end: "won" });
  assert.equal(won.arc, null);
  assert.equal(won.arcs[0].outcome, "won");
  assert.equal(won.deeds.at(-1).notoriety, 2);
  assert.ok(!rollEvents(won, () => 0.99).hints.some((h) => h.startsWith("ISLAND ARC")), "one arc per island");
  const left = applyEventResult({ ...a, location: "dawn" }, {});
  assert.equal(left.arcs[0].outcome, "left");
});

test("devil fruit rumors spawn on a world tick and can be found or lost", async () => {
  const { rollEvents, applyEventResult } = await import("./events.js");
  const s = { ...newGame(randomCharacter()), rival: null, day: 20, lastWorldTick: 1 };
  const { state: r, hints } = rollEvents(s, () => 0.3);
  assert.equal(r.fruitRumors.length, 1);
  assert.ok(hints.some((h) => h.startsWith("DEVIL FRUIT RUMOR")));
  const fruit = r.fruitRumors[0].fruit;
  const got = applyEventResult(r, { fruit_found: fruit });
  const { fruitId } = await import("./state.js"); // the inventory keeps the fruit's name, without the rumour's description
  assert.ok(got.player.items.includes(`Devil Fruit: ${fruitId(fruit)}`), `${fruit} -> ${got.player.items.join(", ")}`);
  assert.equal(got.fruitRumors.length, 0);
  const lost = applyEventResult(r, { fruit_lost: fruit });
  assert.equal(lost.fruitRumors.length, 0);
  assert.match(lost.news.at(-1).text, /claimed/);
});

test("bounty jump pops once and is told to the GM on the next turn", async () => {
  const { rollEvents } = await import("./events.js");
  const s = { ...newGame({ ...randomCharacter(), affiliation: "Pirate" }), rival: null }; // Marines get merit, not bounties
  const up = applyResult(s, { narration: "x", bounty: 30000000 }, "a");
  assert.deepEqual([up.bountyJump.from, up.bountyJump.to], [0, 30000000]);
  const { state: pre, hints } = rollEvents(up, () => 0.99);
  assert.ok(hints.some((h) => h.startsWith("NEW WANTED POSTER")));
  assert.ok(applyResult(pre, { narration: "y" }, "b").bountyJump, "kept until the poster is seen");
  assert.equal(applyResult({ ...pre, bountyJump: { ...pre.bountyJump, seen: true } }, { narration: "y" }, "b").bountyJump, null);
  assert.equal(applyResult(s, { narration: "x", bounty: 0 }, "a").bountyJump, null, "no pop-up without a rise");
});

test("crew moment once per crewmate; personal quest boosts loyalty", async () => {
  const { rollEvents } = await import("./events.js");
  let s = { ...newGame(randomCharacter()), rival: null };
  s = applyResult(s, { narration: "x", crew_join: [{ name: "Gin", role: "Fighter" }], crew_changes: [{ name: "Gin", loyalty: 10 }] }, "a");
  const { state: told, hints } = rollEvents(s, () => 0.1);
  assert.ok(hints.some((h) => h.startsWith("CREW MOMENT") && h.includes("Gin")));
  assert.equal(told.crew[0].story, "told");
  assert.ok(!rollEvents(told, () => 0.1).hints.some((h) => h.startsWith("CREW MOMENT")));
  const q = applyResult(told, { narration: "x", quests_new: [{ giver: "Gin", title: "Repay Krieg's debt", goal: "x", reward: "y" }] }, "a");
  const done = applyResult(q, { narration: "x", quests_update: [{ title: "Repay Krieg's debt", status: "completed" }] }, "a");
  assert.equal(done.crew[0].loyalty, 100);
  assert.equal(done.crew[0].bonded, true, "personal quest bonds for life");
});

test("big events: omen first, begin days later, one at a time, end with an outcome", async () => {
  const { rollEvents, applyEventResult } = await import("./events.js");
  const s = { ...newGame(randomCharacter()), rival: null, day: 30, location: "jaya" };
  assert.equal(rollEvents({ ...s, day: 5 }, () => 0.01).state.bigEvent, null, "not in the first days");
  const { state: e, hints } = rollEvents(s, () => 0.01);
  assert.equal(e.bigEvent.phase, "brewing");
  assert.ok(hints.some((h) => h.startsWith("OMEN")));
  assert.ok(!hints.some((h) => h.startsWith("BIG EVENT BEGINS")), "no sudden start");
  assert.equal(applyEventResult(e, { big_event_end: "too early" }).bigEvent.phase, "brewing", "can't end before it starts");
  const later = rollEvents({ ...e, day: e.bigEvent.startsDay }, () => 0.99);
  assert.equal(later.state.bigEvent.phase, "active");
  assert.ok(later.hints.some((h) => h.startsWith("BIG EVENT BEGINS")));
  const over = applyEventResult(later.state, { big_event_end: "The player held the line." });
  assert.equal(over.bigEvent, null);
  assert.equal(over.majorEvents.length, 1);
  assert.equal(rollEvents(over, () => 0.01).state.bigEvent, null, "cooldown");
});

test("second Devil Fruit: special body survives, normal body dies; exam reveals", async () => {
  const { eatFruit, fruitSummary } = await import("./state.js");
  const base = newGame({ ...randomCharacter(), fruit: "" });
  const first = eatFruit(base, "Kaze Kaze no Mi");
  assert.equal(first.outcome, "first");
  const { fruitId } = await import("./state.js");
  assert.equal(first.state.player.fruit, fruitId("Kaze Kaze no Mi"), "stored under its full name");
  const normal = { ...first.state, player: { ...first.state.player, multiFruit: false } };
  const dead = eatFruit(normal, "Oto Oto no Mi");
  assert.equal(dead.outcome, "died");
  assert.equal(applyResult(dead.state, { narration: "x" }, "a").gameOver, true, "death sticks even if the AI forgets");
  const special = { ...first.state, player: { ...first.state.player, multiFruit: true, items: ["Devil Fruit: Oto Oto no Mi"] } };
  const lived = eatFruit(special, "Oto Oto no Mi");
  assert.equal(lived.outcome, "survived");
  assert.deepEqual(lived.state.player.extraFruits, [fruitId("Oto Oto no Mi")]);
  assert.equal(lived.state.player.bodyKnown, true);
  assert.deepEqual(lived.state.player.items, []);
  assert.ok(powerOf(lived.state.player) > powerOf(special.player));
  assert.match(fruitSummary("died", "X"), /game_over true/);
  // The story path rolls the same dice.
  assert.equal(applyResult(normal, { narration: "x", devil_fruit: "Oto Oto no Mi" }, "a").gameOver, true);
  assert.equal(applyResult(normal, { narration: "x", body_examined: true }, "a").player.bodyKnown, true);
  // The trait is fixed per save.
  assert.equal(typeof base.player.multiFruit, "boolean");
});

test("loyalty: Blackbeard's crew never fully trusts you; big deeds bond for life", () => {
  let s = newGame(randomCharacter());
  s = applyResult(s, { narration: "x", crew_join: [{ name: "Van Augur" }, { name: "Gin" }] }, "a");
  const [augur, gin] = s.crew;
  assert.equal(augur.loyalty, 50);
  for (let i = 0; i < 10; i++) s = applyResult(s, { narration: "x", crew_changes: [{ name: "Van Augur", loyalty: 30 }, { name: "Gin", loyalty: 30 }] }, "a");
  assert.equal(s.crew[0].loyalty, 55, "Blackbeard Pirates cap at 55");
  assert.equal(s.crew[1].loyalty, 100);
  s = applyResult(s, { narration: "x", crew_bonded: ["Van Augur", "Gin"] }, "a");
  assert.equal(s.crew[0].bonded, false, "can't bond a Blackbeard pirate");
  assert.equal(s.crew[1].bonded, true);
  s = applyResult(s, { narration: "x", crew_changes: [{ name: "Gin", loyalty: -30 }] }, "a");
  assert.equal(s.crew[1].loyalty, 100, "bonded loyalty is permanent");
  assert.ok(augur && gin);
});

test("game-decided notes appear after the turn's narration", () => {
  const s = { ...newGame(randomCharacter()), player: { ...newGame(randomCharacter()).player, multiFruit: false, bodyKnown: false } };
  const next = applyResult(s, { narration: "Dr. Kureha examines you.", body_examined: true }, "I ask for an exam");
  const story = next.log.filter((e) => e.role !== "scene");
  assert.deepEqual(story.map((e) => e.role), ["player", "gm", "gm"]);
  assert.match(story[2].text, /Diagnosis/);
});

test("AI JSON with bare keys (notoriety: 1) is repaired, strings untouched", async () => {
  const { repairLooseJson } = await import("../Game/AI/jsonRepair.js");
  // Shape of a real broken reply from a player's game.
  const broken = `{
  "narration": "Stelle strides through District 4. Note: thieves, beware: she hits hard {really}, ok?",
  "deeds": [
    { "text": "Beat up District 4 thugs", "kind": "helped", "targets": ["Bram Marlow"], notoriety: 1 }
  ],
  game_over: false
}`;
  assert.throws(() => JSON.parse(broken));
  const fixed = JSON.parse(repairLooseJson(broken));
  assert.equal(fixed.deeds[0].notoriety, 1);
  assert.equal(fixed.game_over, false);
  assert.equal(fixed.narration, "Stelle strides through District 4. Note: thieves, beware: she hits hard {really}, ok?");
  assert.equal(repairLooseJson('{"a": "x\\\\", b: 2}'), '{"a": "x\\\\", "b": 2}', "escaped backslash before a closing quote");
  assert.equal(repairLooseJson('{"url": "http://x"}'), '{"url": "http://x"}');
});

test("quest completion matches reworded titles; manual complete pays out once", async () => {
  const { completeQuest, findActiveQuest } = await import("./state.js");
  let s = applyResult(newGame(randomCharacter()), { narration: "x", quests_new: [
    { giver: "Bram Marlow", title: "Bram's Stolen Stash", goal: "x", reward: "y" },
    { giver: "Paulie", title: "Fix the Docks", goal: "x", reward: "y" },
  ] }, "a");
  assert.equal(findActiveQuest(s, "bram's stolen stash!")?.title, "Bram's Stolen Stash");
  assert.equal(findActiveQuest(s, "Recover Bram's Stolen Stash")?.title, "Bram's Stolen Stash");
  assert.equal(findActiveQuest(s, "Something else"), null);
  const done = applyResult(s, { narration: "x", quests_update: [{ title: "BRAMS STOLEN STASH", status: "completed" }] }, "a");
  assert.equal(done.quests[0].status, "completed");
  assert.equal(done.quests[1].status, "active", "other quests untouched");
  const manual = completeQuest(s, "Fix the Docks");
  assert.equal(manual.quests[1].status, "completed");
  assert.equal(manual.relations.Paulie.attitude, 15);
  assert.equal(completeQuest(manual, "Fix the Docks").relations.Paulie.attitude, 15, "no double reward");
});

test("AI JSON with thousands separators (-50,000) is repaired; arrays and strings untouched", async () => {
  const { repairLooseJson } = await import("../Game/AI/jsonRepair.js");
  // Shape of a real broken reply from a player's game.
  const broken = '{ "narration": "Paulie wants 1,000,000 berries, -50,000 off.", "berries_change": -50,000, "bounty": 8,000,000, "list": [1,234], "day_advance": 5 }';
  assert.throws(() => JSON.parse(broken));
  const fixed = JSON.parse(repairLooseJson(broken));
  assert.equal(fixed.berries_change, -50000);
  assert.equal(fixed.bounty, 8000000);
  assert.deepEqual(fixed.list, [1, 234], "arrays of numbers are valid JSON already");
  assert.equal(fixed.narration, "Paulie wants 1,000,000 berries, -50,000 off.");
  assert.equal(fixed.day_advance, 5);
});

test("AI can change the ship type; unknown types are ignored", () => {
  const s = newGame(randomCharacter());
  const c = applyResult(s, { narration: "x", ship_type: "caravel", ship_damage: 20 }, "a");
  assert.equal(c.ship.type, "caravel");
  assert.equal(c.ship.maxHull, 180);
  assert.equal(c.ship.hull, 160, "damage applies after the upgrade");
  assert.equal(applyResult(s, { narration: "x", ship_type: "flying dutchman" }, "a").ship.type, "rowboat");
});

test("a turn that failed to parse can be applied later, in place", async () => {
  const { applyMissedTurn } = await import("./events.js");
  let s = newGame(randomCharacter());
  s = { ...s, location: "dawn", log: [{ role: "gm", text: "Start." }, { role: "player", text: "Buy a ship" }, { role: "gm", text: "{ raw json }" }, { role: "player", text: "Look around" }, { role: "gm", text: "Later." }] };
  const fixed = applyMissedTurn(s, 2, { narration: "Paulie sells you a caravel.", ship_type: "caravel", location: "shells", berries_change: -50 });
  assert.deepEqual(fixed.log.filter((e) => e.role !== "scene").map((e) => e.text), ["Start.", "Buy a ship", "Paulie sells you a caravel.", "Look around", "Later."]);
  assert.equal(fixed.ship.type, "caravel");
  assert.equal(fixed.location, "shells");
  assert.equal(fixed.player.berries, s.player.berries - 50);
});

test("a described ship ('Sturdy Caravel') becomes that ship type", () => {
  const s = newGame(randomCharacter());
  assert.equal(applyResult(s, { narration: "x", ship: "Sturdy Caravel (hull 80/80)" }, "a").ship.type, "caravel");
  assert.equal(applyResult(s, { narration: "x", ship: "a gleaming Adam Wood Brig" }, "a").ship.type, "adam");
  assert.equal(applyResult(s, { narration: "x", ship: "battered but afloat" }, "a").ship.type, "rowboat");
});

test("island-bound big events end when the player leaves; world events don't", async () => {
  const { applyEventResult } = await import("./events.js");
  const s = { ...newGame(randomCharacter()), location: "water7" };
  const buster = { ...s, bigEvent: { id: "bustercall", title: "Buster Call", desc: "x", day: 1, location: "water7" } };
  assert.ok(applyEventResult(buster, {}).bigEvent, "still on the island");
  const fled = applyEventResult({ ...buster, location: "jaya" }, {});
  assert.equal(fled.bigEvent, null);
  assert.match(fled.majorEvents[0].outcome, /Escaped Water 7/);
  const war = { ...s, location: "jaya", bigEvent: { id: "war", title: "War of the Best", desc: "x", day: 1, location: "water7" } };
  assert.ok(applyEventResult(war, {}).bigEvent, "a world war follows you");
});

test("growth per turn is capped: +2 stats, Haki only via training, one level-up", () => {
  const s = newGame({ ...randomCharacter(), race: "human", affiliation: "Pirate", fruit: "" });
  const before = powerOf(s.player);
  const greedy = applyResult(s, { narration: "x",
    stat_changes: { strength: 1, speed: 1, durability: 1, intellect: 1, charisma: 1 },
    haki_changes: { armament: 1, observation: 1 },
    training: { armament: 40, observation: 40 } }, "a");
  const statGain = STAT_KEYS.reduce((t, k) => t + greedy.player.stats[k] - s.player.stats[k], 0);
  assert.equal(statGain, 0, "stats only grow by levelling");
  assert.equal(greedy.player.haki.armament + greedy.player.haki.observation, 0, "no direct Haki levels");
  assert.equal(greedy.training.armament + greedy.training.observation, 25, "25 XP per turn total");
  assert.equal(powerOf(greedy.player), before);
  const awaken = applyResult({ ...s, player: { ...s.player, kingly: true } }, { narration: "x", haki_changes: { conqueror: 1 } }, "a");
  assert.equal(awaken.player.haki.conqueror, 1, "story awakening of Conqueror's still works");
  let t = { ...s, training: { ...s.training, armament: 90, observation: 90 } };
  t = applyResult(t, { narration: "x", training: { armament: 20, observation: 20 } }, "a");
  assert.equal(t.player.haki.armament + t.player.haki.observation, 0, "levels come from trials");
  assert.ok(t.hakiTrial?.length, "a trial opens instead");
});

test("fame follows bounty and rank, not just headlines", async () => {
  const { fameOf } = await import("./state.js");
  const s = newGame({ ...randomCharacter(), affiliation: "Rookie Pirate (own crew)" });
  const deeds = Array.from({ length: 20 }, () => ({ day: 1, text: "x", kind: "other", targets: [], notoriety: 3 }));
  assert.equal(fameOf({ ...s, deeds, player: { ...s.player, bounty: 8e6 } }).label, "Rising rookie", "8M can't be a legend");
  assert.equal(fameOf({ ...s, deeds, player: { ...s.player, bounty: 500e6 } }).label, "Supernova");
  assert.equal(fameOf({ ...s, deeds, player: { ...s.player, bounty: 3e9 } }).label, "Legend");
  const admiral = { ...s, deeds, allegiance: { faction: "marines", rank: "Admiral", captain: "", merit: 0 } };
  assert.equal(fameOf(admiral).label, "Legend");
});

test("levels: XP only from achievements, stat points on level-up, Haki capped by level", async () => {
  const { gainXp, spendStatPoint, rollStats, statMod, migrate } = await import("./state.js");
  const { startCombat, combatRound } = await import("./combat.js");
  const s = { ...newGame({ ...randomCharacter(), race: "human", affiliation: "Pirate" }), location: "dawn" };
  assert.equal(s.player.level, 1);
  // Training spam: lots of XP but Haki can't pass the level-1 cap, and no level XP at all.
  let t = s;
  for (let i = 0; i < 20; i++) t = applyResult(t, { narration: "x", training: { armament: 40 } }, "train");
  assert.equal(t.player.haki.armament, 0);
  assert.deepEqual(t.hakiTrial, ["armament"], "a trial opens at the cap, not a free level");
  assert.equal(t.player.level, 1);
  // A quest pays XP; enough XP levels you up and grants a stat point to spend.
  const lv = structuredClone(s);
  const hp0 = lv.player.maxHp; // depends on race (a Giant starts tougher than a Tontatta)
  assert.equal(gainXp(lv, 100), 1);
  assert.equal(lv.player.level, 2);
  assert.equal(lv.player.maxHp, hp0 + 10);
  const spent = spendStatPoint(lv, "strength");
  assert.equal(spent.player.stats.strength, lv.player.stats.strength + 1);
  assert.equal(spent.player.statPoints, lv.player.statPoints - 1); // a harsh starting sea gives a few extra
  assert.equal(spendStatPoint({ ...spent, player: { ...spent.player, statPoints: 0 } }, "strength").player.stats.strength, spent.player.stats.strength, "no points left");
  // Beating a stronger foe teaches more than beating a weaker one.
  const win = (power) => {
    let c = startCombat(s, { name: "Foe", power });
    c = { ...c, combat: { ...c.combat, oppHp: 1 } };
    let i = 0;
    return combatRound(c, "strike", () => (i++ % 2 ? 0 : 0.99)).combat.xp; // player rolls 20, foe rolls 1
  };
  assert.ok(win(40) > win(5));
  // D&D-style rolls and modifiers.
  const rolled = rollStats(() => 0.99);
  assert.ok(Object.values(rolled).every((v) => v === 18));
  assert.equal(statMod(10), 0);
  assert.equal(statMod(18), 4);
  assert.equal(statMod(8), -1);
  // Old saves: small stats are rescaled and a level is estimated.
  const old = structuredClone(s);
  delete old.player.level; delete old.player.statScale;
  old.player.stats = { strength: 6, speed: 5, durability: 4, intellect: 3, charisma: 4 };
  const m = migrate(old);
  assert.equal(m.player.stats.strength, 14);
  assert.ok(m.player.level >= 1 && m.player.level <= 20);
});

test("a fresh rookie is weak and power 100 needs a high level", async () => {
  const { MAX_LEVEL } = await import("./state.js");
  const s = newGame({ ...randomCharacter(), race: "human", fruit: "" });
  assert.ok(powerOf(s.player) < 25, `rookie power ${powerOf(s.player)}`);
  const { RACES } = await import("./data/world.js");
  for (const r of RACES) { // even a Lunarian rookie is far from the top
    const p = newGame({ ...randomCharacter(), race: r.id, fruit: "" }).player;
    assert.ok(powerOf(p) < 36, `${r.id} rookie power ${powerOf(p)}`);
  }
  const grinder = { ...s.player, haki: { armament: 1, observation: 1, conqueror: 0 } };
  assert.ok(powerOf(grinder) < 30, "grinding at level 1 stays weak");
  const veteran = { ...s.player, level: MAX_LEVEL, stats: { strength: 20, speed: 20, durability: 18, intellect: 16, charisma: 16 }, haki: { armament: 5, observation: 5, conqueror: 5 } };
  assert.equal(powerOf(veteran), 100);
});

test("fame differs by faction: the family you hurt knows you best", async () => {
  const { fameWith, factionFame, fameOf } = await import("./state.js");
  let s = newGame({ ...randomCharacter(), affiliation: "Pirate" });
  s = applyResult(s, { narration: "x", bounty: 5000000,
    relationship_changes: [{ name: "Charlotte Cracker", change: -60 }],
    deeds: [{ text: "Beat Cracker", kind: "defeated", targets: ["Charlotte Cracker"], notoriety: 2 }] }, "a");
  const bigmom = fameWith(s, "bigmom");
  assert.ok(bigmom.score > fameOf(s).score, "Big Mom's family knows you better than the world does");
  assert.equal(bigmom.tone, "known");
  assert.ok(fameWith(s, "bigmom").score > fameWith(s, "redhair").score);
  const ids = factionFame(s).map((f) => f.faction);
  assert.ok(ids.includes("bigmom") && ids.includes("marines"));
});

test("scene cards: arrival on first visit (+15 XP), portrait on first meeting, never twice", () => {
  let s = { ...newGame(randomCharacter()), location: "dawn" };
  s = applyResult(s, { narration: "Opening." }, "");
  assert.deepEqual(s.log.map((e) => e.role), ["scene", "gm"], "first island gets a postcard");
  const xp = s.player.xp;
  s = applyResult(s, { narration: "Sail.", location: "shells", present_characters: ["Morgan", "Some Nobody"] }, "Sail");
  assert.deepEqual(s.log.slice(-4).map((e) => e.kind || e.role), ["player", "arrival", "gm", "meet"].map((k) => k === "player" ? "player" : k === "gm" ? "gm" : k));
  assert.equal(s.log.at(-1).name, "Morgan", "only famous characters get a portrait");
  assert.equal(s.player.xp, xp + 15, "discovering an island is worth a little XP");
  s = applyResult(s, { narration: "Back.", location: "dawn", present_characters: ["Morgan"] }, "Back");
  assert.deepEqual(s.log.slice(-2).map((e) => e.role), ["player", "gm"], "no repeat cards");
});

test("events respect who rules the island", async () => {
  const { BIG_EVENTS } = await import("./events.js");
  const { controlOf } = await import("./state.js");
  const celestial = BIG_EVENTS.find((e) => e.id === "celestial");
  const base = newGame(randomCharacter());
  assert.equal(controlOf(base, "momoiro"), "revolutionary");
  assert.equal(celestial.when({ ...base, location: "momoiro" }), false, "no Celestial Dragon visits to a Revolutionary island");
  assert.equal(celestial.when({ ...base, location: "water7" }), true);
  const freed = applyResult({ ...base, location: "water7" }, { narration: "x", control_changes: [{ location: "water7", faction: "revolutionary" }, { location: "nowhere", faction: "marines" }] }, "a");
  assert.equal(controlOf(freed, "water7"), "revolutionary");
  assert.equal(celestial.when(freed), false, "control changes count");
  const buster = BIG_EVENTS.find((e) => e.id === "bustercall");
  const famous = { ...base, player: { ...base.player, bounty: 900e6 }, allegiance: { faction: "own", rank: "", captain: "", merit: 0 } };
  assert.equal(buster.when({ ...famous, location: "marineford" }), false, "no Buster Call on Marine HQ");
});

test("fruit rumors: a different hunter each (if anyone has reason to hunt it), and they expire", async () => {
  const { rollEvents } = await import("./events.js");
  let s = { ...newGame(randomCharacter()), rival: null, day: 20, lastWorldTick: 1 };
  for (let i = 0; i < 3; i++) { s = rollEvents(s, () => 0.3).state; s = { ...s, lastWorldTick: s.day - 7 }; }
  const seekers = s.fruitRumors.map((r) => r.seeker).filter(Boolean);
  assert.equal(s.fruitRumors.length, 3);
  assert.equal(new Set(seekers).size, seekers.length, `unique hunters: ${seekers}`);
  for (const r of s.fruitRumors.filter((x) => x.seeker)) assert.ok(r.why, `${r.seeker} has a reason`);
  const later = rollEvents({ ...s, day: s.day + 30, lastWorldTick: s.day + 30 }, () => 0.99).state;
  assert.equal(later.fruitRumors.length, 0, "old rumors go away");
  assert.ok(later.news.some((n) => /claimed|gone cold/.test(n.text)));
});

test("overused characters are flagged; custom techniques are limited by level", async () => {
  const { overusedCast } = await import("./state.js");
  let s = { ...newGame(randomCharacter()), location: "egghead" };
  for (let i = 0; i < 4; i++) s = applyResult(s, { narration: "x", present_characters: ["Jewelry Bonney", "Atlas"].slice(0, i < 2 ? 2 : 1) }, "a");
  assert.deepEqual(overusedCast(s), ["Jewelry Bonney"]);
  s = applyResult(s, { narration: "x", technique_learned: { name: "Storm Fang", desc: "A spinning kick" } }, "a");
  s = applyResult(s, { narration: "x", technique_learned: { name: "Second One", desc: "x" } }, "a");
  assert.deepEqual(s.player.techniques.map((t) => t.name), ["Storm Fang"], "level 1 allows one custom technique");
});

test("named techniques: unlock by level/requirements, limited uses per fight", async () => {
  const { knownTechniques, startCombat, combatRound } = await import("./combat.js");
  const base = newGame({ ...randomCharacter(), style: "swordsman", fruit: "Gomu Gomu no Mi" });
  const names = (s) => knownTechniques(s).map((t) => t.name);
  assert.ok(names(base).includes("Iai Slash") && names(base).includes("Gum-Gum Pistol"));
  assert.ok(!names(base).includes("Lion's Song"), "level-locked");
  const vet = { ...base, player: { ...base.player, level: 14, haki: { armament: 4, observation: 0, conqueror: 1 } } };
  assert.ok(names(vet).includes("Divine Departure"), "sword + Conqueror's + level 14");
  const brawler = { ...vet, player: { ...vet.player, style: "brawler" } };
  assert.ok(!names(brawler).includes("Divine Departure"), "not without a sword");
  // A tier-2 attack can be used once per fight.
  let c = startCombat({ ...vet, player: { ...vet.player, hp: 999, maxHp: 999 } }, { name: "Foe", power: 90 });
  c = combatRound(c, "tech:Lion's Song", () => 0.5);
  assert.equal(c.combat.used["Lion's Song"], 1);
  const again = combatRound(c, "tech:Lion's Song", () => 0.5);
  assert.equal(again, c, "no uses left: nothing happens");
  assert.equal(combatRound(c, "tech:Made Up", () => 0.5), c);
});

test("battle prep: tactics roll before the fight and help or hurt; foe power unchanged", async () => {
  const { startCombat } = await import("./combat.js");
  let s = newGame(randomCharacter());
  s = applyResult(s, { narration: "x", crew_join: [{ name: "Roronoa Zoro", role: "Swordsman" }] }, "a");
  const win = () => 0.99;
  const lose = () => 0;
  const flank = startCombat(s, { name: "Foe", power: 30 }, "flank", win);
  assert.equal(flank.combat.ally.name, "Roronoa Zoro");
  assert.equal(flank.combat.oppPower, 30, "enemy power unchanged");
  const badFlank = startCombat(s, { name: "Foe", power: 30 }, "flank", lose);
  assert.equal(badFlank.combat.ally, null);
  assert.ok(badFlank.crew[0].morale < s.crew[0].morale);
  const ambush = startCombat(s, { name: "Foe", power: 30 }, "ambush", win);
  assert.ok(ambush.combat.oppHp < ambush.combat.oppMaxHp);
  const caught = startCombat(s, { name: "Foe", power: 30 }, "ambush", lose);
  assert.ok(caught.player.hp < s.player.hp);
  assert.equal(startCombat(s, { name: "Foe", power: 30 }, "taunt", lose).combat.oppHit, 2);
  const solo = newGame(randomCharacter());
  assert.equal(startCombat(solo, { name: "Foe", power: 30 }, "flank", win).combat.ally, null, "no crew, no flank");
});

test("every island has a valid ruler", async () => {
  const { CONTROL } = await import("./data/world.js");
  for (const id of Object.keys(LOCATIONS)) {
    assert.ok(id in CONTROL, `${id} missing`);
    assert.ok(CONTROL[id] === null || FACTIONS[CONTROL[id]], `${id}: bad faction ${CONTROL[id]}`);
  }
});

test("era changes point at real characters, places and factions", async () => {
  const { ERA_CHANGES } = await import("./data/eras.js");
  const names = new Set(CHARACTERS.map((c) => c.name));
  for (const [era, changes] of Object.entries(ERA_CHANGES)) {
    for (const [name, ch] of Object.entries(changes)) {
      assert.ok(names.has(name), `${era}: unknown character ${name}`);
      if (ch.loc) assert.ok(LOCATIONS[ch.loc] || ["unknown", "deceased", "unborn"].includes(ch.loc), `${era}/${name}: bad loc ${ch.loc}`);
      if (ch.faction) assert.ok(FACTIONS[ch.faction], `${era}/${name}: bad faction ${ch.faction}`);
    }
  }
});

test("the era shapes the roster: Romance Dawn, timeskip, Roger", async () => {
  const { rosterFor, findCharacter } = await import("./state.js");
  // 1522: Luffy alone in Foosha; Zoro still a Pirate Hunter; Ace and Whitebeard alive.
  assert.equal(findCharacter("Roronoa Zoro", "romance").faction, "eastblue");
  assert.equal(findCharacter("Monkey D. Luffy", "romance").loc, "dawn");
  assert.notEqual(findCharacter("Portgas D. Ace", "romance").loc, "deceased");
  assert.notEqual(findCharacter("Edward Newgate", "romance").loc, "deceased");
  assert.equal(findCharacter("Portgas D. Ace", "present").loc, "deceased");
  // Kuzan: Admiral in 1522, independent after Marineford, Blackbeard Pirate by 1524.
  assert.equal(findCharacter("Kuzan", "romance").faction, "marines");
  assert.equal(findCharacter("Kuzan", "timeskip").faction, "independent");
  assert.equal(findCharacter("Kuzan", "present").faction, "blackbeard");
  // 1497: Roger alive, Luffy unborn, Robin a child, Teach a Whitebeard Pirate.
  assert.notEqual(findCharacter("Gol D. Roger", "roger").loc, "deceased");
  assert.equal(findCharacter("Gol D. Roger", "present").loc, "deceased");
  assert.equal(findCharacter("Monkey D. Luffy", "roger"), null);
  assert.ok(!rosterFor("roger").some((c) => c.name === "Monkey D. Luffy"));
  assert.equal(findCharacter("Nico Robin", "roger").age, "child");
  assert.equal(findCharacter("Marshall D. Teach", "roger").faction, "whitebeard");
  // A Romance Dawn game sees the era roster.
  const s = { ...newGame({ ...randomCharacter(), era: "romance" }), location: "shells" };
  const next = applyResult(s, { narration: "x", present_characters: ["Roronoa Zoro"] }, "a");
  assert.equal(next.met[0], "Roronoa Zoro");
});

test("recruiting is dice: crews aren't an automatic no, but loyal crews are hard", async () => {
  const { recruitChance, attemptRecruit, recruitWait, recruitSummary } = await import("./state.js");
  let s = { ...newGame(randomCharacter()), location: "egghead" };
  s = applyResult(s, { narration: "x", relationship_changes: [{ name: "Jewelry Bonney", change: 100, bond: "friend" }, { name: "Roronoa Zoro", change: 100, bond: "friend" }] }, "a");
  const bonney = recruitChance(s, "Jewelry Bonney");
  const zoro = recruitChance(s, "Roronoa Zoro");
  assert.ok(bonney >= 25, `Bonney at 100 should be a real chance, got ${bonney}%`);
  assert.ok(zoro < 10, `a Straw Hat almost never leaves, got ${zoro}%`);
  assert.ok(recruitChance({ ...s, player: { ...s.player, level: 15 } }, "Jewelry Bonney") > bonney, "a stronger captain is easier to follow");
  // Success: joins, leaves her crew, her old faction resents it.
  const yes = attemptRecruit(s, "Jewelry Bonney", () => 0);
  assert.equal(yes.outcome, "joined");
  assert.ok(yes.state.crew.some((m) => m.name === "Jewelry Bonney"));
  assert.equal(yes.state.factions.worstgen, s.factions.worstgen - 15, "her old crew resents it");
  assert.equal(yes.state.deeds.at(-1).kind, "recruited");
  assert.match(recruitSummary(yes, "Jewelry Bonney"), /SUCCESS/);
  // Refusal: small hit, then a cooldown before asking again.
  const no = attemptRecruit(s, "Jewelry Bonney", () => 0.99);
  assert.equal(no.outcome, "refused");
  assert.equal(recruitWait(no.state, "Jewelry Bonney"), 5);
  assert.equal(attemptRecruit(no.state, "Jewelry Bonney", () => 0).outcome, "wait");
  assert.equal(attemptRecruit({ ...no.state, day: no.state.day + 5 }, "Jewelry Bonney", () => 0).outcome, "joined");
  // Children and the dead can't be recruited.
  assert.equal(recruitChance({ ...s, era: "roger" }, "Nico Robin"), 0);
  assert.equal(recruitChance(s, "Portgas D. Ace"), 0);
});

test("loose AI names map to the roster; crewmates follow you", async () => {
  const { canonName, whereOf, findCharacter, migrate } = await import("./state.js");
  assert.equal(canonName("Nami (Cat Burglar)"), "Nami");
  assert.equal(canonName("nami"), "Nami");
  assert.equal(canonName("Cat Burglar Nami"), "Nami");
  assert.equal(canonName("Black Leg Sanji"), "Vinsmoke Sanji");
  assert.equal(canonName("Trafalgar Law"), "Trafalgar D. Water Law");
  assert.equal(canonName("Charlotte"), "Charlotte", "ambiguous: left alone");
  assert.equal(canonName("Some Random Pirate"), "Some Random Pirate");
  let s = { ...newGame({ ...randomCharacter(), era: "romance" }), location: "cocoyasi" };
  s = applyResult(s, { narration: "x", present_characters: ["Nami (Cat Burglar)", "Nami"], crew_join: [{ name: "Cat Burglar Nami", role: "Navigator" }], relationship_changes: [{ name: "nami", change: 30 }] }, "a");
  assert.deepEqual(s.present, ["Nami"], "one Nami, not two");
  assert.deepEqual(s.crew.map((m) => m.name), ["Nami"]);
  assert.equal(s.relations.Nami.attitude, 30);
  const moved = { ...s, location: "loguetown" };
  assert.equal(whereOf(moved, findCharacter("Nami", "romance")), "loguetown", "crewmates sail with you");
  const old = { ...s, present: ["Nami (Cat Burglar)", "Nami"] };
  assert.deepEqual(migrate(old).present, ["Nami"], "old saves are cleaned up on load");
});

test("fates after a win: strong foes resist, the dead stay dead, captures pay bounties", async () => {
  const { startCombat, fateChance, decideFate, combatSummary } = await import("./combat.js");
  const { whereOf, findCharacter } = await import("./state.js");
  const won = (s, name, power) => { const c = startCombat(s, { name, power }); return { ...c, combat: { ...c.combat, over: "won" } }; };
  const s = { ...newGame({ ...randomCharacter(), affiliation: "Bounty Hunter" }), location: "orange" };
  const weak = won(s, "Buggy", 15);
  const emperor = won(s, "Kaido", 94);
  assert.equal(fateChance(weak, "spare"), 100);
  assert.ok(fateChance(weak, "capture") >= 70);
  assert.ok(fateChance(emperor, "capture") <= 5 && fateChance(emperor, "kill") <= 5, "a rookie can't hold or kill an Emperor");
  // Capture: whereabouts change, bounty collected by a non-wanted player.
  const cap = decideFate(weak, "capture", () => 0);
  assert.equal(cap.fates.Buggy.status, "captured");
  assert.equal(whereOf(cap, findCharacter("Buggy")), "captured");
  assert.equal(cap.player.berries, s.player.berries + findCharacter("Buggy").bounty);
  assert.match(combatSummary(cap), /captive/);
  // Kill: permanent, their faction hates you.
  const struck = decideFate(weak, "kill", () => 0);
  assert.equal(struck.fates.Buggy.status, "dying", "mortally wounded first");
  const dead = applyResult({ ...struck, combat: null }, { narration: "x", day_advance: 2 }, "a"); // nobody treats him
  assert.equal(whereOf(dead, findCharacter("Buggy")), "deceased");
  assert.equal(dead.factions.crossguild, -40);
  assert.equal(dead.deeds.at(-1).text, "Buggy died of their wounds");
  // Failure: they escape and hold a grudge.
  const esc = decideFate(emperor, "kill", () => 0.99);
  assert.equal(esc.fates.Kaido.status, "escaped");
  assert.ok(esc.relations.Kaido.attitude < 0);
  assert.notEqual(whereOf(esc, findCharacter("Kaido")), "deceased");
  // Can't decide twice, or before winning.
  assert.equal(decideFate(cap, "kill", () => 0), cap);
  assert.equal(decideFate(startCombat(s, { name: "X", power: 10 }), "kill", () => 0).fates.X, undefined);
});

test("Marines: arrest knocked-out foes, and respond to trouble on one island", async () => {
  const { rollEvents, marineHeat } = await import("./events.js");
  const base = { ...newGame({ ...randomCharacter(), affiliation: "Rookie Pirate (own crew)" }), rival: null, location: "loguetown", arrivedDay: 1 };
  // Knocked out on a Marine island: likely arrested; a legend usually slips away.
  const ko = { ...base, fates: { Buggy: { status: "knocked out", day: 1, location: "loguetown", power: 15 }, Kaido: { status: "knocked out", day: 1, location: "loguetown", power: 94 } } };
  const r = rollEvents(ko, () => 0.25).state;
  assert.equal(r.fates.Buggy.status, "arrested");
  assert.equal(r.whereabouts.Buggy, "impeldown");
  assert.equal(r.fates.Kaido.status, "knocked out");
  assert.equal(rollEvents({ ...ko, day: 7 }, () => 0.99).state.fates.Kaido.status, "recovered");
  // Pirate territory: Marines rarely come.
  const wc = { ...ko, location: "wholecake", fates: { Buggy: { status: "knocked out", day: 1, location: "wholecake", power: 15 } } };
  assert.equal(rollEvents(wc, () => 0.25).state.fates.Buggy.status, "knocked out");
  // Heat: only a MAJOR defeat counts, Marines wait at least a day, reset on leaving, escalate slowly.
  assert.equal(marineHeat(base).chance, 0);
  const minor = { ...base, day: 5, deeds: [{ day: 2, text: "Beat some thugs", kind: "defeated", targets: ["Some Thug"], notoriety: 1, location: "loguetown" }] };
  assert.equal(marineHeat(minor).chance, 0, "small fights don't bring the Marines");
  const trouble = { ...base, day: 5, deeds: [{ day: 2, text: "Beat Smoker", kind: "defeated", targets: ["Smoker"], notoriety: 2, location: "loguetown" }] };
  assert.ok(marineHeat(trouble).chance > 0.1);
  assert.equal(marineHeat({ ...trouble, day: 2 }).chance, 0, "they need time to arrive");
  assert.equal(marineHeat({ ...trouble, location: "orange", arrivedDay: 5 }).chance, 0, "a new island starts cold");
  const first = rollEvents(trouble, () => 0);
  assert.ok(first.hints.some((h) => h.includes("MARINE RESPONSE") && h.includes("Captain")));
  assert.equal(marineHeat({ ...first.state, day: first.state.day + 3 }).chance, 0, "5 days between responses");
  const second = rollEvents({ ...first.state, day: first.state.day + 5 }, () => 0);
  assert.ok(second.hints.some((h) => h.includes("Vice Admiral")), "the second response is bigger");
  const third = rollEvents({ ...second.state, day: second.state.day + 5 }, () => 0);
  assert.ok(third.hints.some((h) => h.includes("Vice Admiral") && !h.includes("An Admiral")), "no Admiral for a small bounty");
  const marine = { ...trouble, allegiance: { faction: "marines", rank: "Seaman", captain: "", merit: 0 } };
  assert.equal(marineHeat(marine).chance, 0, "Marines don't hunt their own");
});

test("leaving an island resets its heat clock", () => {
  const s = { ...newGame(randomCharacter()), location: "dawn", day: 10, arrivedDay: 1 };
  assert.equal(applyResult(s, { narration: "x", location: "shells", day_advance: 2 }, "sail").arrivedDay, 12);
  assert.equal(applyResult(s, { narration: "x" }, "stay").arrivedDay, 1);
});

test("travel takes time: far-away characters are on their way, not instantly here", async () => {
  const { travelDays } = await import("./state.js");
  assert.ok(travelDays("dawn", "elbaf") > travelDays("dawn", "shells"));
  assert.ok(travelDays("water7", "wano") >= 5, "crossing the Red Line takes days");
  let s = { ...newGame(randomCharacter()), location: "dawn", day: 10 };
  s = applyResult(s, { narration: "x", present_characters: ["Shanks", "Makino"] }, "a");
  assert.deepEqual(s.present, ["Makino"], "Shanks is in Elbaf, not Foosha");
  assert.equal(s.enroute.Shanks.to, "dawn");
  assert.ok(s.log.some((e) => /Shanks is far away/.test(e.text || "")));
  const arrive = s.enroute.Shanks.arrive;
  const later = applyResult({ ...s, day: arrive }, { narration: "y", present_characters: ["Shanks"] }, "b");
  assert.deepEqual(later.present, ["Shanks"], "after the travel days, he can be here");
  // Someone already with you sails along.
  const sailing = applyResult(later, { narration: "z", location: "shells", present_characters: ["Shanks"] }, "c");
  assert.deepEqual(sailing.present, ["Shanks"]);
  // The dead can't drop by.
  assert.deepEqual(applyResult(s, { narration: "x", present_characters: ["Portgas D. Ace"] }, "a").present, []);
  // A story move between islands is delayed too.
  const moved = applyResult(s, { narration: "x", character_moves: [{ name: "Marco", location: "dawn" }] }, "a");
  assert.equal(moved.enroute.Marco.to, "dawn");
  assert.notEqual(moved.whereabouts.Marco, "dawn");
});

test("Observation Haki is passive: weak foes can't hit, near-level foes rarely, strong foes often", async () => {
  const { startCombat, combatRound, MOVES } = await import("./combat.js");
  assert.ok(!MOVES.some((m) => m.id === "observation"), "no button: it's passive");
  const base = newGame(randomCharacter());
  const seer = { ...base, player: { ...base.player, level: 6, haki: { armament: 0, observation: 2, conqueror: 0 } } };
  const pPow = powerOf(seer.player);
  const hits = (state, power) => {
    let n = 0;
    for (let seed = 1; seed <= 200; seed++) {
      let a = seed * 2654435761;
      const rng = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      const r = combatRound(startCombat(state, { name: "Foe", power }), "defend", rng);
      n += r.combat.log.some((l) => /hits you/.test(l)) ? 1 : 0;
    }
    return n;
  };
  assert.equal(hits(seer, pPow - 12), 0, "much weaker foes never land a hit");
  const near = hits(seer, pPow);
  const blind = hits({ ...seer, player: { ...seer.player, haki: { armament: 0, observation: 0, conqueror: 0 } } }, pPow);
  assert.ok(near < blind, `Haki makes near-level foes miss more (${near} vs ${blind})`);
  assert.ok(hits(seer, pPow + 30) > near, "a much stronger foe hits more often");
});

test("combat: crits, fumbles, enemy intents, Logia bodies, signature moves", async () => {
  const { startCombat, combatRound, enemyProfile, intentText } = await import("./combat.js");
  const s = newGame({ ...randomCharacter(), fruit: "" });
  // Signature moves and Logia from canon data.
  assert.deepEqual(enemyProfile(s, "Monkey D. Luffy"), { signature: "Gear Fourth: Kong Gun", logia: false, dmgType: "blunt" });
  assert.equal(enemyProfile(s, "Smoker").logia, true);
  assert.equal(enemyProfile({ ...s, player: { ...s.player, fruit: "Moku Moku no Mi" } }, "Smoker").logia, false, "you ate his fruit");
  // Logia: attacks pass through without Armament Haki.
  let c = startCombat(s, { name: "Smoker", power: 20 });
  c = combatRound(c, "strike", () => 0.99);
  assert.equal(c.combat.oppHp, c.combat.oppMaxHp);
  assert.ok(c.combat.log.some((l) => /passes straight through/.test(l)));
  const armed = { ...s, player: { ...s.player, haki: { armament: 1, observation: 0, conqueror: 0 } } };
  assert.ok(combatRound(startCombat(armed, { name: "Smoker", power: 20 }), "strike", () => 0.99).combat.oppHp < c.combat.oppMaxHp);
  // Natural 20 = critical double damage; natural 1 = fumble.
  const crit = combatRound(startCombat(s, { name: "Foe", power: 90 }), "strike", () => 0.99);
  assert.ok(crit.combat.log.some((l) => /CRITICAL/.test(l)), "a 20 always hits");
  const fumble = combatRound(startCombat(s, { name: "Foe", power: 5 }), "strike", () => 0);
  assert.ok(fumble.combat.log.some((l) => /Fumble/.test(l)));
  // A charge is telegraphed, then released; bracing takes a quarter.
  const charged = { ...startCombat(s, { name: "Foe", power: 30 }) };
  charged.combat = { ...charged.combat, intent: "charge" };
  const r1 = combatRound(charged, "defend", () => 0.5);
  assert.equal(r1.combat.intent, "unleash");
  assert.match(intentText(r1.combat), /About to unleash/);
  const hp = r1.player.hp;
  let i = 0;
  const r2 = combatRound(r1, "defend", () => [0.5, 0.95, 0.0, 0.5][i++ % 4]);
  const braced = hp - r2.player.hp;
  i = 0;
  const r3 = combatRound(r1, "strike", () => [0.5, 0.0, 0.95, 0.0, 0.5][i++ % 5]);
  assert.ok(braced < hp - r3.player.hp, `bracing (${braced}) beats taking it head-on (${hp - r3.player.hp})`);
});

test("difficulty changes XP, enemy damage, odds and can be lethal", async () => {
  const { gainXp, recruitChance } = await import("./state.js");
  const { startCombat, combatRound } = await import("./combat.js");
  const easy = newGame({ ...randomCharacter(), difficulty: "easy" });
  const legend = newGame({ ...randomCharacter(), difficulty: "legendary" });
  assert.equal(newGame(randomCharacter()).difficulty, "normal");
  const e = structuredClone(easy); gainXp(e, 100);
  const l = structuredClone(legend); gainXp(l, 100);
  assert.ok(e.player.level > l.player.level, "easy levels faster");
  const rel = (s) => ({ ...s, relations: { Makino: { attitude: 40, note: "", bond: "" } } });
  assert.ok(recruitChance(rel(easy), "Makino") > recruitChance(rel(legend), "Makino"));
  // Legendary: a lost fight can kill.
  let c = startCombat({ ...legend, player: { ...legend.player, hp: 1 } }, { name: "Foe", power: 60 });
  let k = 0; // player fumbles, enemy rolls a 20, then the death roll comes up
  c = combatRound(c, "strike", () => [0.01, 0.01, 0.99, 0.01, 0.5, 0.01][k++]);
  assert.equal(c.combat.over, "lost");
  assert.equal(c.pendingDeath, true);
  assert.equal(applyResult(c, { narration: "x" }, "a").gameOver, true);
});

test("Haki trials: win to level up, lose to drop back; never deadly", async () => {
  const { startTrial, combatRound } = await import("./combat.js");
  const base = { ...newGame({ ...randomCharacter(), fruit: "", difficulty: "legendary" }), hakiTrial: ["armament"], training: { armament: 100, observation: 0, conqueror: 0, fruit: 0, awakened: false } };
  const t = startTrial(base);
  assert.deepEqual(t.combat.trial, ["armament"]);
  assert.ok(t.combat.oppPower > powerOf(base.player));
  const won = combatRound({ ...t, combat: { ...t.combat, oppHp: 1 } }, "strike", () => 0.99);
  assert.equal(won.player.haki.armament, 1);
  assert.equal(won.hakiTrial, null);
  assert.equal(won.training.armament, 0);
  let k = 0;
  const lost = combatRound({ ...t, player: { ...t.player, hp: 1 } }, "strike", () => [0.01, 0.01, 0.99, 0.01, 0.5, 0.01][k++ % 6]);
  assert.equal(lost.combat.over, "lost");
  assert.equal(lost.training.armament, 50);
  assert.ok(lost.player.hp >= 1 && !lost.pendingDeath, "trials never kill, even on Legendary");
});

test("crew fight beside you; villains rise again in phases; gear helps", async () => {
  const { startCombat, combatRound, fateChance } = await import("./combat.js");
  const { buyItem, gearBonus, useItem } = await import("./state.js");
  let s = { ...newGame({ ...randomCharacter(), race: "human" }), location: "water7" };
  s = applyResult(s, { narration: "x", crew_join: [{ name: "Roronoa Zoro" }, { name: "Usopp" }, { name: "Nami" }] }, "a");
  const c = startCombat(s, { name: "Foe", power: 40 });
  assert.deepEqual(c.combat.squad.map((m) => m.name), ["Roronoa Zoro", "Nami"], "the two strongest join");
  const r = combatRound({ ...c, combat: { ...c.combat, intent: "guard" } }, "defend", () => 0.99);
  assert.ok(r.combat.log.some((l) => /Roronoa Zoro hits/.test(l)));
  // Arc villain: knocked to 0, gets back up at half HP.
  const arc = { ...s, arc: { title: "T", villain: "Lucci", villainPower: 70, hook: "", location: "water7", stage: 2, day: 1 } };
  const v = startCombat(arc, { name: "Lucci", power: 70 });
  assert.equal(v.combat.phases, 3);
  const down = combatRound({ ...v, player: { ...v.player, hp: 999, maxHp: 999 }, combat: { ...v.combat, oppHp: 1, squad: [] } }, "strike", () => 0.99);
  assert.equal(down.combat.over, null);
  assert.equal(down.combat.phase, 2);
  assert.equal(down.combat.oppHp, Math.round(down.combat.oppMaxHp * 0.5));
  // Market: gear adds damage/hit, cuffs help captures, medkits heal, feasts lift morale.
  const rich = { ...s, player: { ...s.player, berries: 100e6, hp: 50 } };
  const geared = buyItem(buyItem(buyItem(rich, "wazamono"), "impactdial"), "cuffs");
  assert.deepEqual(gearBonus(geared.player), { dmg: 0.25, hit: 2, cuffs: true });
  const won = startCombat(geared, { name: "Foe", power: 40 });
  const wonPlain = startCombat(rich, { name: "Foe", power: 40 });
  const asWon = (x) => ({ ...x, combat: { ...x.combat, over: "won" } });
  assert.equal(fateChance(asWon(won), "capture") - fateChance(asWon(wonPlain), "capture"), 15);
  const healed = useItem(buyItem(rich, "medkit"), "Medical Kit").state;
  assert.equal(healed.player.hp, 90);
  const partied = buyItem(rich, "feast");
  assert.ok(partied.crew.every((m, i) => m.morale === Math.min(100, rich.crew[i].morale + 15)));
  assert.throws(() => buyItem({ ...rich, location: "laughtale" }, "medkit"), /no market/);
});

test("Den Den Mushi: friends can be called for help; they still travel", async () => {
  const { contacts, callForHelp, callWait } = await import("./state.js");
  let s = { ...newGame(randomCharacter()), location: "dawn", day: 10 };
  s = applyResult(s, { narration: "x", relationship_changes: [{ name: "Shanks", change: 60 }, { name: "Buggy", change: 10 }] }, "a");
  assert.deepEqual(contacts(s), ["Shanks"], "only people who like you");
  const { state: called, days } = callForHelp(s, "Shanks");
  assert.ok(days > 1);
  assert.equal(called.enroute.Shanks.to, "dawn");
  assert.equal(callWait(called, "Shanks"), 7);
});

test("voyages: rare sea events, resolved in code", async () => {
  const { applyVoyage } = await import("./events.js");
  const g = newGame(randomCharacter());
  const s = { ...g, location: "jaya", player: { ...g.player, voice: false } };
  assert.equal(applyVoyage(s, "water7", () => 0.5), s, "most voyages are quiet");
  assert.equal(applyVoyage(s, "jaya", () => 0), s, "no voyage, no event");
  let k = 0;
  const storm = applyVoyage(s, "water7", () => [0.01, 0.1, 0.0, 0.5][k++]); // event, storm, failed check, damage
  assert.ok(storm.ship.hull < s.ship.hull);
  assert.match(storm.log.at(-1).text, /storm/);
  k = 0;
  const seaKing = applyVoyage(s, "water7", () => [0.01, 0.45, 0.5][k++]);
  assert.equal(seaKing.pendingCombat.name, "Sea King");
  k = 0;
  const easy = { ...s, difficulty: "easy" };
  assert.equal(applyVoyage(easy, "water7", () => 0.15), easy, "easy seas are calmer");
});

test("titles: beat an Emperor to take their seat; Marines take Admiral seats; Warlord offers", async () => {
  const { startCombat, combatRound } = await import("./combat.js");
  const { titlesOf, isWarlord, warlordOfferDue, answerWarlordOffer, controlOf, fameOf } = await import("./state.js");
  const win = (s, name, power) => { // Emperors get back up: keep hitting until they stay down
    let r = startCombat(s, { name, power });
    // Plenty of HP: these dice always crit, so a counter could otherwise one-shot a small random character.
    for (let i = 0; i < 12 && r.combat && !r.combat.over; i++) r = combatRound({ ...r, player: { ...r.player, hp: 1000, maxHp: 1000 }, combat: { ...r.combat, oppHp: 1, squad: [] } }, "strike", () => 0.99);
    return r;
  };
  // A pirate beats Buggy (an Emperor in 1524): takes the seat, territory and a 1B+ bounty.
  const lone = { ...newGame({ ...randomCharacter(), affiliation: "Rookie Pirate (own crew)" }), location: "karaibari" };
  const { emperorGuard } = await import("./state.js");
  const guard = emperorGuard(lone, "Buggy");
  assert.ok(guard.length === 2, "Mihawk and Crocodile hold the Cross Guild together");
  const early = win(lone, "Buggy", 30);
  assert.ok(early.seats.emperor.includes("Buggy") && controlOf(early, "karaibari") !== "own", "beating the Emperor alone isn't enough");
  assert.deepEqual(early.combat.held, guard);
  const pirate = { ...lone, beatenFoes: guard };
  const after = win(pirate, "Buggy", 30);
  assert.deepEqual(titlesOf(after), ["emperor"]);
  assert.ok(after.seats.emperor.includes(after.player.name) && !after.seats.emperor.includes("Buggy"));
  assert.ok(after.player.bounty >= 1e9);
  assert.equal(controlOf(after, "karaibari"), "own", "Cross Guild's island is yours");
  assert.equal(fameOf(after).label, "Legend");
  assert.ok(after.combat.log.some((l) => /Emperor of the Sea/.test(l)));
  // A Marine beats an Admiral: takes the seat and rank. A pirate beating an Admiral doesn't.
  const marine = { ...newGame({ ...randomCharacter(), affiliation: "Marine Recruit" }), location: "newmarineford" };
  const adm = win(marine, "Issho", 88);
  assert.deepEqual(titlesOf(adm), ["admiral"]);
  assert.equal(adm.allegiance.rank, "Admiral");
  assert.deepEqual(titlesOf(win(pirate, "Issho", 88)), []);
  // Warlords exist only in some eras; a 100M+ pirate may be offered a seat; bounty freezes.
  const rookieEra = { ...newGame({ ...randomCharacter(), era: "romance", affiliation: "Rookie Pirate (own crew)" }), player: { ...newGame(randomCharacter()).player, bounty: 150e6 } };
  assert.equal(warlordOfferDue({ ...rookieEra, era: "present", seats: { ...rookieEra.seats } }, () => 0), false, "abolished in 1524");
  assert.equal(warlordOfferDue(rookieEra, () => 0), false, "all seven seats are filled");
  const opening = { ...rookieEra, fates: { "Gecko Moria": { status: "captured", day: 1 } } };
  assert.equal(warlordOfferDue(opening, () => 0), true, "a captured Warlord opens a seat");
  const warlord = answerWarlordOffer(opening, true);
  assert.ok(isWarlord(warlord) && warlord.seats.warlord.length === 7);
  assert.equal(applyResult(warlord, { narration: "x", bounty: 900e6 }, "a").player.bounty, 150e6, "bounty frozen");
  assert.equal(isWarlord(applyResult(warlord, { narration: "x", warlord_revoked: true }, "I ignore the Navy's order")), true, "everyday orders can be ignored");
  const { BIG_EVENTS } = await import("./events.js");
  const war = BIG_EVENTS.find((e) => e.id === "war");
  assert.equal(war.when({ ...warlord, day: 100 }), false, "no war in the first half-year");
  assert.equal(war.when({ ...warlord, day: 400 }), true);
  assert.equal(war.when({ ...warlord, day: 400, warDone: true }), false, "only one war a game");
  const called = { ...warlord, warlordCall: { day: warlord.day } };
  assert.equal(isWarlord(applyResult(called, { narration: "x", warlord_revoked: true }, "I refuse the summons")), false, "refusing a summons costs the seat");
  assert.equal(isWarlord(applyResult(warlord, { narration: "x", warlord_revoked: true, deeds: [{ text: "Overthrew the king of Alabasta, a World Government member", kind: "attacked", notoriety: 3 }] }, "coup")), false, "a world-shaking crime against the Government too");
  // Beating a Warlord strips their title.
  const stripped = win({ ...rookieEra, location: "alabasta", player: { ...rookieEra.player, haki: { armament: 1, observation: 0, conqueror: 0 } } }, "Crocodile", 78); // he is a Logia
  assert.ok(!stripped.seats.warlord.includes("Crocodile"));
  // Reaching Laugh Tale makes you Pirate King.
  const king = applyResult({ ...pirate, location: "lodestar", poneglyphs: { zou: true, wholecake: true, onigashima: true, fourth: true } }, { narration: "x", location: "laughtale" }, "a");
  assert.ok(titlesOf(king).includes("pirateKing"));
});

test("crew growth: train strength and teach Haki you have, never past your own", async () => {
  const { trainCrew, crewTrainBlock, setCrewStyle } = await import("./state.js");
  const { startCombat, combatRound } = await import("./combat.js");
  let s = { ...newGame({ ...randomCharacter(), era: "romance" }), location: "orange" };
  s = applyResult(s, { narration: "x", crew_join: [{ name: "Nami", role: "Navigator" }] }, "a");
  const nami = () => s.crew.find((m) => m.name === "Nami");
  assert.equal(nami().haki.armament, 0, "canon 1522 Nami has no Haki");
  assert.match(crewTrainBlock(s, "Nami", "armament"), /Nobody aboard has armament Haki/);
  s = { ...s, player: { ...s.player, haki: { armament: 2, observation: 0, conqueror: 1 } } };
  for (let d = 0; d < 3; d++) s = trainCrew({ ...s, day: s.day + 1 }, "Nami", "armament").state;
  assert.equal(nami().haki.armament, 1, "below 75% of the teacher: three easy sessions = one Haki level");
  assert.match(crewTrainBlock({ ...s, day: s.day }, "Nami", "strength"), /Already trained today/);
  assert.match(crewTrainBlock({ ...s, day: s.day + 1 }, "Nami", "conqueror"), /can't be taught/);
  for (let d = 0; d < 3; d++) s = trainCrew({ ...s, day: s.day + 1 }, "Nami", "armament").state;
  assert.equal(nami().haki.armament, 2);
  assert.match(crewTrainBlock({ ...s, day: s.day + 1 }, "Nami", "armament"), /caught up/, "never past the captain");
  const before = nami().power;
  s = trainCrew({ ...s, day: s.day + 1 }, "Nami", "strength").state;
  assert.equal(nami().power, before + 4, "far below the captain: big gains");
  s = setCrewStyle(s, "Nami", "brawler");
  assert.equal(nami().style, "brawler");
  // In a fight: trained power and style move; her Haki now lets her hit a Logia.
  const c = startCombat({ ...s, location: "loguetown" }, { name: "Smoker", power: 30 });
  let k = 0;
  const r = combatRound({ ...c, combat: { ...c.combat, intent: "guard" } }, "defend", () => (k++ % 2 ? 0 : 0.99)); // Nami rolls high, Smoker low
  assert.ok(r.combat.log.some((l) => /Nami uses Iron Fist Barrage/.test(l)), r.combat.log.join(" / "));
});

test("allies in the scene fight with you; Future Sight; stronger Conqueror's", async () => {
  const { startCombat, combatRound } = await import("./combat.js");
  const base = { ...newGame(randomCharacter()), location: "dawn", allies: ["Makino"], present: ["Makino"] };
  assert.ok(startCombat(base, { name: "Foe", power: 20 }).combat.squad.some((m) => m.name === "Makino" && m.ally));
  const seer = { ...base, player: { ...base.player, level: 8, haki: { armament: 0, observation: 4, conqueror: 3 } } };
  const pPow = powerOf(seer.player);
  const r = combatRound(startCombat({ ...seer, allies: [] }, { name: "Equal", power: pPow }), "defend", () => 0.99);
  assert.ok(r.combat.log.some((l) => /see the future/.test(l)), "Future Sight: an equal can't touch you");
  const ko = combatRound(startCombat({ ...seer, allies: [] }, { name: "Weaker", power: pPow - 12 }), "conqueror", () => 0.5);
  assert.equal(ko.combat.over, "won", "Conqueror's 3+ knocks out foes 10+ below you");
});

test("Voice of All Things, Celestial Dragons, Ancient Weapons", async () => {
  const { applyVoyage, rollEvents } = await import("./events.js");
  const g = newGame({ ...randomCharacter(), name: "Rin D. Storm", affiliation: "Rookie Pirate (own crew)" });
  assert.equal(g.player.willOfD, true);
  const hearer = { ...g, location: "jaya", player: { ...g.player, voice: true, voiceKnown: false } };
  let k = 0;
  const calm = applyVoyage(hearer, "water7", () => [0.01, 0.45][k++]);
  assert.equal(calm.pendingCombat, undefined, "Sea Kings don't attack someone who hears them");
  assert.equal(calm.player.voiceKnown, true);
  // Striking a Celestial Dragon brings an Admiral at once.
  const rogue = { ...g, rival: null, location: "sabaody", day: 5, arrivedDay: 1, deeds: [{ day: 5, text: "Punched Saint Charlos", kind: "defeated", targets: ["Saint Charlos"], notoriety: 3, location: "sabaody" }] };
  const out = rollEvents(rogue, () => 0.99);
  assert.ok(out.hints.some((h) => h.startsWith("ADMIRAL DISPATCHED")));
  assert.equal(out.state.factions.celestial, -50);
  // Recruiting Shirahoshi means Poseidon sails with you.
  const pos = applyResult({ ...g, location: "fishman" }, { narration: "x", crew_join: [{ name: "Shirahoshi" }] }, "a");
  assert.equal(pos.ancientWeapons.poseidon, "claimed");
  assert.ok(pos.news.some((n) => /Poseidon/.test(n.text)));
  const pl = applyResult(g, { narration: "x", ancient_weapon_progress: [{ id: "pluton", status: "located" }] }, "a");
  assert.equal(applyResult(pl, { narration: "x", ancient_weapon_progress: [{ id: "pluton", status: "rumored" }] }, "a").ancientWeapons.pluton, "located", "never goes backwards");
});

test("victories raise the bounty by the foe's strength and fame; stats matter in combat", async () => {
  const { victoryBounty } = await import("./state.js");
  const { startCombat, combatRound, statEffects } = await import("./combat.js");
  const s = newGame({ ...randomCharacter(), affiliation: "Rookie Pirate (own crew)" });
  const me = 20;
  assert.equal(victoryBounty(s, "Some Thug", 4, me), 0, "much weaker and unknown: nothing");
  const weakFamous = victoryBounty(s, "Curly Dadan", 4, me);
  assert.ok(weakFamous > 0 && weakFamous < 1e6, `weak but known: a little (${weakFamous})`);
  const near = victoryBounty(s, "Alvida", 18, me);
  assert.ok(near > 1e6, `near your level: decent (${near})`);
  const big = victoryBounty(s, "Smoker", 62, me);
  assert.ok(big > near * 5, `much stronger: big jump (${big})`);
  assert.ok(victoryBounty(s, "Monkey D. Luffy", 20, me) > 1e9, "very famous: huge");
  // Winning a fight applies it, pops the poster, and lifts the crew below you.
  const c = startCombat(s, { name: "Alvida", power: 18 });
  const won = combatRound({ ...c, combat: { ...c.combat, oppHp: 1, squad: [] } }, "strike", () => 0.99);
  assert.ok(won.player.bounty > 0 && won.bountyJump.to === won.player.bounty);
  const marine = newGame({ ...randomCharacter(), affiliation: "Marine Recruit" });
  const mc = startCombat(marine, { name: "Alvida", power: 18 });
  const mwon = combatRound({ ...mc, combat: { ...mc.combat, oppHp: 1, squad: [] } }, "strike", () => 0.99);
  assert.equal(mwon.player.bounty, 0);
  assert.ok(mwon.allegiance.merit > 0, "Marines get merit instead");
  // Stats: STR adds damage, SPD hit/dodge, DUR cuts damage, INT widens crits, CHA helps the crew.
  const strong = { ...s.player, stats: { strength: 18, speed: 14, durability: 16, intellect: 18, charisma: 14 } };
  const weak = { ...s.player, stats: { strength: 8, speed: 8, durability: 8, intellect: 8, charisma: 8 } };
  const a = statEffects(strong); const b = statEffects(weak);
  assert.ok(a.dmg > b.dmg && a.hit > b.hit && a.taken < b.taken && a.critOn < b.critOn && a.crewHit > b.crewHit);
  assert.equal(a.critOn, 18, "INT 18 (+4) crits on 18+");
});

test("a stale bounty from the AI can't undo a raise", async () => {
  const { migrate } = await import("./state.js");
  let s = newGame({ ...randomCharacter(), affiliation: "Rookie Pirate (own crew)" });
  s = applyResult(s, { narration: "x", bounty: 200000000 }, "a");
  assert.equal(s.player.bounty, 200000000);
  s = applyResult(s, { narration: "y", bounty: 120000000 }, "b");
  assert.equal(s.player.bounty, 200000000, "the AI repeated an old number");
  const broken = { ...s, player: { ...s.player, bounty: 120000000 }, bountyJump: { from: 120000000, to: 200000000, day: 1, told: true, seen: false } };
  assert.equal(migrate(broken).player.bounty, 200000000, "old saves are repaired on load");
});

test("fleet: recruited captains bring their crews; leaders, orders, weekly results, dissolve", async () => {
  const { attemptRecruit, setFleetUnit, dissolveUnit, runFleetWeek } = await import("./state.js");
  const { startCombat } = await import("./combat.js");
  let s = { ...newGame({ ...randomCharacter(), affiliation: "Rookie Pirate (own crew)" }), location: "egghead" };
  s = applyResult(s, { narration: "x", relationship_changes: [{ name: "Jewelry Bonney", change: 100 }], crew_join: [{ name: "Nico Robin" }] }, "a");
  s = attemptRecruit(s, "Jewelry Bonney", () => 0).state;
  assert.equal(s.fleet.length, 1);
  const u = s.fleet[0];
  assert.deepEqual([u.name, u.leader, u.order], ["Bonney Pirates", "Jewelry Bonney", "standby"]);
  s = setFleetUnit(s, u.id, { leader: "Nico Robin", order: "raid" });
  assert.deepEqual([s.fleet[0].leader, s.fleet[0].order], ["Nico Robin", "raid"]);
  assert.equal(setFleetUnit(s, u.id, { leader: "Some Stranger" }).fleet[0].leader, "Nico Robin", "only crewmates can lead");
  const before = s.player.berries;
  runFleetWeek(s, () => 0.5);
  assert.ok(s.player.berries > before, "raids pay");
  s = setFleetUnit(s, u.id, { order: "escort" });
  assert.ok(startCombat(s, { name: "Foe", power: 30 }).combat.squad.some((m) => m.name.startsWith("Bonney Pirates")));
  assert.equal(dissolveUnit(s, u.id).fleet.length, 0);
});

test("training: multi-day Haki with a mentor, crewmates teach each other, train everyone", async () => {
  const { trainHakiDays, trainCrew, trainAllCrew, crewTrainBlock } = await import("./state.js");
  let s = { ...newGame({ ...randomCharacter(), era: "present" }), location: "elbaf" };
  s = { ...s, player: { ...s.player, level: 8 } };
  s = applyResult(s, { narration: "x", crew_join: [{ name: "Roronoa Zoro" }, { name: "Usopp" }] }, "a");
  const day = s.day;
  const { state: t, summary } = trainHakiDays(s, "armament", 5);
  assert.equal(t.day, day + 5);
  assert.equal(t.training.armament, 75, "5 days × 10 × 1.5 with Zoro mentoring");
  assert.match(summary, /Zoro's guidance/);
  assert.throws(() => trainHakiDays(s, "conqueror", 3), /awakens/);
  // Zoro teaches Usopp Armament even though the captain has none.
  assert.equal(s.player.haki.armament, 0);
  assert.equal(crewTrainBlock(s, "Usopp", "armament"), "");
  const taught = trainCrew(s, "Usopp", "armament");
  assert.match(taught.result, /taught by Roronoa Zoro/);
  // Everyone trains together.
  const all = trainAllCrew({ ...s, day: s.day + 1 }, "strength");
  assert.ok(all.state.crew.every((m) => m.trainedDay === s.day + 1 || crewTrainBlock({ ...s, day: s.day + 1 }, m.name, "strength")));
  assert.match(all.summary, /CREW TRAINING DAY/);
});

test("training bands: easy below 75% of the teacher, focused-only above, slow near the top", async () => {
  const { trainCrew, trainAllCrew, trainingBand, crewTrainBlock } = await import("./state.js");
  let s = { ...newGame(randomCharacter()), location: "dawn" };
  s = applyResult(s, { narration: "x", crew_join: [{ name: "Makino" }, { name: "Curly Dadan" }] }, "a");
  const me = powerOf(s.player);
  const set = (name, power) => { s = { ...s, crew: s.crew.map((m) => (m.name === name ? { ...m, power } : m)) }; };
  set("Makino", Math.floor(me * 0.5));
  set("Curly Dadan", Math.ceil(me * 0.8));
  assert.equal(trainingBand(s, "Makino", "strength"), "easy");
  assert.equal(trainingBand(s, "Curly Dadan", "strength"), "hard");
  // Group training: Makino gains, Dadan needs focused sessions.
  const g = trainAllCrew({ ...s, day: s.day + 1 }, "strength");
  assert.equal(g.state.crew.find((m) => m.name === "Makino").power, Math.floor(me * 0.5) + 4);
  assert.equal(g.state.crew.find((m) => m.name === "Curly Dadan").power, Math.ceil(me * 0.8));
  assert.match(g.summary, /Curly Dadan is too close .* focused training/);
  assert.match(crewTrainBlock({ ...s, day: s.day + 1 }, "Curly Dadan", "strength", true), /focused/);
  // Focused: +2 in the hard band, +1 at the peak.
  assert.equal(trainCrew({ ...s, day: s.day + 1 }, "Curly Dadan", "strength").state.crew.find((m) => m.name === "Curly Dadan").power, Math.ceil(me * 0.8) + 2);
  set("Curly Dadan", me);
  assert.equal(trainingBand(s, "Curly Dadan", "strength"), "peak");
  assert.equal(trainCrew({ ...s, day: s.day + 1 }, "Curly Dadan", "strength").state.crew.find((m) => m.name === "Curly Dadan").power, me + 1);
});

test("every character has a gender for the Codex filter", () => {
  assert.ok(CHARACTERS.every((c) => ["male", "female", "other"].includes(c.gender)));
  assert.equal(CHARACTERS.find((c) => c.name === "Nami").gender, "female");
  assert.equal(CHARACTERS.find((c) => c.name === "Emporio Ivankov").gender, "other");
});

test("trained Armament Haki coats every attack passively", async () => {
  const { startCombat, combatRound, armamentCoat } = await import("./combat.js");
  const base = newGame({ ...randomCharacter(), fruit: "" });
  const at = (lvl) => ({ ...base, player: { ...base.player, haki: { armament: lvl, observation: 0, conqueror: 0 } } });
  assert.equal(armamentCoat(at(1).player), 1, "level 1: only lets you hit Logia");
  assert.ok(Math.abs(armamentCoat(at(3).player) - 1.2) < 1e-9);
  // Same rolls, plain Strike: level 3 hits harder than level 1. (Power differs with Haki, so compare the coat only.)
  const dmg = (s) => { let i = 0; const r = combatRound(startCombat(s, { name: "Foe", power: 60 }), "strike", () => [0.9, 0.0, 0.5, 0.5, 0.5][i++ % 5]); return r.combat.oppMaxHp - r.combat.oppHp; };
  const one = dmg(at(1));
  const three = dmg({ ...at(3), player: { ...at(3).player, level: at(1).player.level } });
  assert.ok(three > one, `${three} > ${one}`);
  const { conquerorCoat } = await import("./combat.js");
  const h = (a, c) => ({ haki: { armament: a, observation: 0, conqueror: c } });
  assert.equal(conquerorCoat(h(5, 3)), 1, "Conqueror's 3 isn't enough");
  assert.equal(conquerorCoat(h(3, 5)), 1, "needs strong Armament too");
  assert.ok(Math.abs(conquerorCoat(h(4, 4)) - 1.25) < 1e-9 && Math.abs(conquerorCoat(h(4, 5)) - 1.35) < 1e-9);
  const lvl = at(4).player.level;
  const coated = dmg({ ...at(4), player: { ...at(4).player, level: lvl, haki: { armament: 4, observation: 0, conqueror: 4 } } });
  const plain = dmg({ ...at(4), player: { ...at(4).player, level: lvl } });
  assert.ok(coated > plain, `Conqueror's-coated ${coated} > ${plain}`);
});

test("big events end on their own and killed foes never come back", async () => {
  const { rollEvents } = await import("./events.js");
  const { migrate, whereOf, findCharacter } = await import("./state.js");
  const s = { ...newGame(randomCharacter()), day: 30, location: "water7" };
  const reverie = { ...s, bigEvent: { id: "reverie", title: "The Reverie", desc: "x", day: 20, phase: "active", startsDay: 22 } };
  assert.ok(rollEvents({ ...reverie, day: 27 }, () => 0.99).hints.some((h) => h.startsWith("WRAP UP")));
  assert.equal(rollEvents({ ...reverie, day: 29 }, () => 0.99).state.bigEvent, null, "ends after 7 days");
  const old = migrate({ ...s, bigEvent: { id: "reverie", title: "The Reverie", desc: "x", day: 3 } });
  assert.equal(rollEvents(old, () => 0.99).state.bigEvent, null, "stuck events from old saves end too");

  const dead = { ...s, fates: { Arlong: { status: "dead", day: 10 } } };
  assert.equal(whereOf(dead, findCharacter("Arlong")), "deceased");
  assert.ok(!applyResult(dead, { narration: "x", present_characters: ["Arlong", "Nami"] }).present.includes("Arlong"));
});

test("winning fights against strong foes trains every awakened Haki and gives big XP", async () => {
  const { startCombat, combatRound } = await import("./combat.js");
  const base = newGame({ ...randomCharacter(), race: "human", affiliation: "Pirate" });
  const s = { ...base, player: { ...base.player, level: 12, haki: { armament: 2, observation: 3, conqueror: 1 } }, training: { ...base.training, armament: 0, observation: 99, conqueror: 0 } };
  const f = startCombat(s, { name: "X", power: 70 }, undefined, () => 0.99);
  const won = combatRound({ ...f, combat: { ...f.combat, oppHp: 1 } }, "strike", () => 0.99);
  assert.equal(won.combat.over, "won");
  assert.ok(won.training.conqueror > 0, "Conqueror's trains in fights");
  assert.ok(won.training.armament > 0);
  assert.deepEqual(won.hakiTrial, ["observation"], "a lifted cap opens the trial");
  assert.ok(won.combat.xp >= 150, `big XP for a stronger foe (${won.combat.xp})`);
  // At the level cap Haki holds at 99.
  const capped = { ...won, player: { ...won.player, level: 8 }, hakiTrial: null, training: { ...won.training, observation: 50 } };
  const g = startCombat(capped, { name: "Y", power: 70 }, undefined, () => 0.99);
  assert.equal(combatRound({ ...g, combat: { ...g.combat, oppHp: 1 } }, "strike", () => 0.99).training.observation <= 99, true);
});

test("taking on a crew while flagless makes you its captain, old saves too", () => {
  let s = newGame(randomCharacter());
  s.allegiance = { ...s.allegiance, faction: "independent", rank: "" };
  s = applyResult(s, { narration: "x", crew_join: [{ name: "Gin" }] }, "a");
  assert.equal(s.allegiance.faction, "own");
  assert.equal(migrate({ ...s, allegiance: { faction: "independent" } }).allegiance.faction, "own");
  assert.equal(migrate({ ...s, crew: [], allegiance: { faction: "independent" } }).allegiance.faction, "independent");
});

test("a stray markdown bullet before a key doesn't break the AI reply", async () => {
  const { repairLooseJson } = await import("../Game/AI/jsonRepair.js");
  const broken = '{ "narration": "A *bold* move.", "day_advance": 7,\n\n* "options": ["Set sail"], "game_over": false }';
  const fixed = JSON.parse(repairLooseJson(broken));
  assert.deepEqual(fixed.options, ["Set sail"]);
  assert.equal(fixed.narration, "A *bold* move.");
});

test("a beaten captain's crew can be intimidated into your fleet, once", async () => {
  const { canIntimidate, intimidateCrew } = await import("./state.js");
  let s = newGame(randomCharacter());
  s.allegiance = { ...s.allegiance, faction: "independent" };
  assert.equal(canIntimidate(s, "Kaido"), false, "not beaten yet");
  s.fates.Kaido = { status: "knocked out", day: 1 };
  s = intimidateCrew(s, "Kaido");
  assert.equal(s.fleet[0].name, "Beasts Pirates");
  assert.equal(s.fleet[0].leader, "Kaido");
  assert.equal(s.allegiance.faction, "own");
  assert.equal(canIntimidate(s, "Kaido"), false, "only once");
  s.fates["Charlotte Linlin"] = { status: "escaped", day: 1 };
  assert.equal(canIntimidate(s, "Charlotte Linlin"), false, "she got away");
  s.fates["Charlotte Linlin"] = { status: "dead", day: 2 };
  s.crew = [{ name: "Nami" }];
  assert.equal(intimidateCrew(s, "Charlotte Linlin").fleet.find((u) => u.name === "Big Mom Pirates").leader, "Nami", "a dead captain can't lead");
  assert.equal(canIntimidate({ ...s, allegiance: { faction: "marines" } }, "Kaido"), false);
});

test("an Emperor is left alone by the World Government until they strike it", async () => {
  const { wgTruce, pursuitEvent } = await import("./state.js");
  const { marineHeat } = await import("./events.js");
  let s = newGame(randomCharacter());
  s.allegiance = { ...s.allegiance, faction: "own" };
  s.player.bounty = 3000000000;
  assert.equal(wgTruce(s), false, "not an Emperor yet");
  s.seats.emperor = [s.player.name, ...s.seats.emperor.slice(1)];
  assert.equal(wgTruce(s), true);
  s.deeds.push({ day: s.day, text: "Beat Kaido", kind: "defeated", targets: ["Kaido"], notoriety: 3, location: s.location });
  assert.equal(marineHeat(s).chance, 0, "no Marine response for a big fight");
  assert.equal(pursuitEvent(s, () => 0.08), "", "no Marines or Admirals sent after them");
  assert.match(pursuitEvent({ ...s, seats: { ...s.seats, emperor: [] } }, () => 0.08), /Admiral/, "a non-Emperor with this bounty gets hunted");
  s.deeds.push({ day: s.day, text: "Beat Issho", kind: "defeated", targets: ["Issho"], notoriety: 3, location: s.location });
  assert.equal(wgTruce(s), false, "attacking an Admiral means war");
  s.day += 31;
  assert.equal(wgTruce(s), true, "the war cools after a month");
});

test("bounties follow the canon scale: ~3B for a new Emperor, never past 6B", async () => {
  const { canonBounty, victoryBounty } = await import("./state.js");
  const s = newGame({ ...randomCharacter(), affiliation: "Pirate" });
  s.player.bounty = 1500000000;
  assert.ok(Math.abs(s.player.bounty + victoryBounty(s, "Kaido", 94, 92) - 3.2e9) < 1e8, "Luffy-at-Wano beats Kaido → about 3B");
  assert.equal(canonBounty(2e9), 2e9, "below 3B untouched");
  assert.ok(canonBounty(1e12) <= 6e9, "hard ceiling");
  assert.ok(canonBounty(5e9) > canonBounty(4e9), "still rises");
  let t = applyResult(s, { narration: "x", bounty: 10000000000 }, "a");
  assert.ok(t.player.bounty > 5e9 && t.player.bounty < 6e9, "an AI 10B becomes Roger-tier, not 10B");
  const old = migrate({ ...s, bountyScaled: false, player: { ...s.player, bounty: 10000000000 } });
  assert.equal(old.player.bounty, t.player.bounty, "old 10B saves get squeezed once");
  assert.equal(migrate(old).player.bounty, old.player.bounty, "and only once");
});

test("bounty log, tribute, rival Emperors and peace talks", async () => {
  const { runEmperorWeek, makePeace, atWarWithWG, peaceWait, awardVictory, claimSeats } = await import("./state.js");
  let s = newGame(randomCharacter());
  s.allegiance = { ...s.allegiance, faction: "own" };
  s.player.bounty = 1500000000;
  awardVictory(s, "Kaido", 94, 92);
  assert.equal(s.bountyLog.at(-1).why, "Defeated Kaido");
  const { emperorGuard } = await import("./state.js");
  s.beatenFoes = [...s.beatenFoes, ...emperorGuard(s, "Shanks")]; // his commanders fell first
  claimSeats(s, "Shanks");
  assert.ok(s.seats.emperor.includes(s.player.name));
  // Tribute from ruled islands; a rival Emperor takes one when the dice say so.
  s.control = { dawn: "own", syrup: "own" };
  const before = s.player.berries;
  const quiet = runEmperorWeek(s, () => 0.99);
  assert.equal(s.player.berries - before, 20e6);
  assert.equal(quiet.hints.length, 0);
  const hit = runEmperorWeek(s, () => 0.1);
  assert.match(hit.hints[0], /RIVAL EMPEROR/);
  assert.equal(Object.keys(s.control).filter((l) => s.control[l] === "own").length, 1, "one island seized");
  // War and peace.
  s.deeds.push({ day: s.day, text: "Beat Issho", kind: "defeated", targets: ["Issho"], notoriety: 3, location: s.location });
  assert.ok(atWarWithWG(s));
  assert.equal(peaceWait(s), 7);
  assert.ok(atWarWithWG(makePeace(s)), "no talks while the wounds are fresh");
  s.day += 7;
  const calm = makePeace(s);
  assert.equal(atWarWithWG(calm), false);
  assert.equal(atWarWithWG(migrate(calm)), false, "peace survives a save");
});

test("pixel sprites: every recipe draws a full outlined grid; minor characters get none", async () => {
  const { RECIPES, drawSprite, playerRecipe, spriteFor, SPRITE_W, SPRITE_H } = await import("./sprites.js");
  for (const [name, r] of Object.entries(RECIPES)) {
    const g = drawSprite(r);
    assert.equal(g.length, SPRITE_H, name);
    assert.ok(g.every((row) => row.length === SPRITE_W), name);
    assert.equal(g[0][0], null, `${name} keeps a transparent corner`);
    assert.ok(g.flat().includes("#1a1a1a"), `${name} has an outline`);
  }
  assert.equal(spriteFor("Some Random Marine"), null);
  assert.deepEqual(drawSprite(playerRecipe({ name: "Stelle" })), drawSprite(playerRecipe({ name: "Stelle" })));
});

test("sprite paths cover exactly the drawn pixels; anyone without a recipe still gets a stable sprite", async () => {
  const { drawSprite, RECIPES, spritePaths, spriteOf } = await import("./sprites.js");
  const g = drawSprite(RECIPES.Kaido);
  const area = spritePaths(g).reduce((n, p) => n + [...p.d.matchAll(/h(\d+)v1/g)].reduce((a, m) => a + Number(m[1]), 0), 0);
  assert.equal(area, g.flat().filter(Boolean).length);
  assert.deepEqual(spriteOf("Nameless Marine Grunt"), spriteOf("Nameless Marine Grunt"));
  assert.ok(spriteOf(null, { name: "Stelle", appearance: "gray hair" }).length > 3);
});

test("story beats: long narration splits into short beats and finds who is in each", async () => {
  const { splitBeats, castIn } = await import("./story.js");
  const { rosterFor } = await import("./state.js");
  const long = Array.from({ length: 8 }, (_, i) => `Sentence number ${i} rolls across the deck with salt and thunder.`).join(" ");
  const beats = splitBeats(`Short opener.\n\n${long}\n\n"Zehahaha!" Teach laughs.`);
  assert.ok(beats.length >= 4);
  assert.ok(beats.every((b) => b.length <= 340));
  assert.equal(beats.join(" ").replace(/\s+/g, " "), `Short opener. ${long} "Zehahaha!" Teach laughs.`.replace(/\s+/g, " "));
  const roster = rosterFor("present");
  assert.deepEqual(castIn("Zoro draws Enma while Big Mom and Monkey D. Luffy watch.", roster), ["Roronoa Zoro", "Charlotte Linlin", "Monkey D. Luffy"]);
  assert.deepEqual(castIn("The law of the sea is cruel.", roster), []);
});

test("sprite look picker: choices override the Appearance guess and bad values from imported saves are dropped", async () => {
  const { cleanLook, playerRecipe } = await import("./sprites.js");
  assert.equal(cleanLook({ hair: "rm -rf", top: "javascript:alert(1)" }), undefined);
  assert.deepEqual(cleanLook({ hair: "long", hairColor: "#f19ec2", evil: 1, skirt: "yes" }), { hair: "long", hairColor: "#f19ec2" });
  const r = playerRecipe({ name: "Stelle", appearance: "gray hair and a long coat", look: { hairColor: "#f19ec2", coat: "", hat: "straw", skin: "#5a9bd5" } });
  assert.equal(r.hair[1], "#f19ec2");
  assert.equal(r.coat, null);
  assert.equal(r.hat, "straw");
  assert.equal(r.skin, "#5a9bd5");
  const s = migrate({ ...newGame({ ...randomCharacter(), name: "X", look: { hair: "afro" } }) });
  assert.deepEqual(s.player.look, { hair: "afro" });
});

test("crew missions: dispatched crew are away from scenes, fights and training, then return with a rolled result", async () => {
  const { dispatchMission, isAway, crewTrainBlock } = await import("./state.js");
  const { resolveMissions } = await import("./events.js");
  const { startCombat } = await import("./combat.js");
  let s = migrate(newGame({ ...randomCharacter(), name: "Cap" }));
  s.crew = ["Nami", "Jewelry Bonney", "Nico Robin"].map((name) => ({ name, role: "Crewmate", morale: 60, loyalty: 60, bounty: 0, power: 60, haki: {} }));
  s.present = ["Nami", "Nico Robin"];
  assert.throws(() => dispatchMission(s, { kind: "fruit", crew: [] }), /at least one/);
  const sent = dispatchMission(s, { kind: "fruit", crew: ["Nami", "Jewelry Bonney"], goal: "find the fruit Blackbeard wants" });
  s = sent.state;
  assert.match(sent.summary, /Nami and Jewelry Bonney/);
  assert.ok(isAway(s, "Nami") && !isAway(s, "Nico Robin"));
  assert.deepEqual(s.present, ["Nico Robin"]);
  assert.equal(crewTrainBlock(s, "Nami", "strength"), "Away on a mission.");
  assert.throws(() => dispatchMission(s, { kind: "scout", crew: ["Nami"] }), /already away/);
  assert.deepEqual(startCombat(s, { name: "Buggy", power: 10 }, "headon", () => 0.5).combat.squad.map((m) => m.name), ["Nico Robin"]);
  // the AI can't pull an away crewmate into the scene
  const r = applyResult(s, { narration: "Nami waves from the deck.", present_characters: ["Nami", "Nico Robin"] }, "look");
  assert.ok(!r.present.includes("Nami") && r.present.includes("Nico Robin"));
  // not due yet: nothing happens
  assert.deepEqual(resolveMissions(structuredClone(s), () => 0), []);
  const back = structuredClone(s); back.day = s.missions[0].until;
  const hints = resolveMissions(back, () => 0); // rng 0 = success
  assert.equal(back.missions.length, 0);
  assert.ok(back.player.items.some((i) => i.startsWith("Devil Fruit: ")));
  assert.match(hints[0], /SUCCESS/);
  const fail = structuredClone(s); fail.day = s.missions[0].until;
  resolveMissions(fail, () => 0.99);
  assert.ok(!fail.player.items.some((i) => i.startsWith("Devil Fruit: ")));
  assert.equal(fail.crew.find((m) => m.name === "Nami").morale, 52);
});

test("a poneglyph mission brings back the chosen rubbing; characters named in the narration who are really here join the scene", async () => {
  const { dispatchMission } = await import("./state.js");
  const { resolveMissions } = await import("./events.js");
  let s = migrate(newGame({ ...randomCharacter(), name: "Cap" }));
  s.crew = [{ name: "Nico Robin", role: "Archaeologist", morale: 60, loyalty: 60, bounty: 0, power: 70, haki: {} }];
  s = dispatchMission(s, { kind: "poneglyph", crew: ["Nico Robin"], target: "fourth" }).state;
  s.day = s.missions[0].until;
  resolveMissions(s, () => 0);
  assert.equal(s.poneglyphs.fourth, true); // Robin can read it, so it counts right away
  let t = migrate(newGame({ ...randomCharacter(), name: "Cap" }));
  t.location = "wano";
  t = applyResult(t, { narration: "Kozuki Momonosuke bows. Far away, Shanks raises a cup.", present_characters: [] }, "look");
  assert.ok(t.present.includes("Kozuki Momonosuke"));
  assert.ok(!t.present.includes("Shanks")); // named, but not on this island
});

test("bounty above 3B keeps rising after every win (was stuck at 5,171,860,000); merged threats lift the ceiling", async () => {
  const { awardVictory, bountyCeiling, intimidateCrew, govBounty, squeezeBounty } = await import("./state.js");
  let s = migrate(newGame({ ...randomCharacter(), name: "Cap" }));
  s.allegiance.faction = "independent"; // a pirate: Marines earn merit instead of bounty
  s.player.bounty = 5171860000;
  const before = s.player.bounty;
  const r = awardVictory(s, "Charlotte Katakuri", 85, 90);
  assert.ok(s.player.bounty > before, "a win raises it");
  assert.equal(r.bounty, s.player.bounty - before, "the log reports the real raise");
  for (let i = 0; i < 200; i++) awardVictory(s, "Charlotte Katakuri", 85, 90);
  assert.ok(s.player.bounty < 6e9, "with nobody merged it still stays under ฿6B");
  assert.equal(squeezeBounty(5e9, 4e9), 5e9, "never lowers");
  // Beat Kaido and take the Beasts Pirates: his threat merges with yours.
  s.fates = { Kaido: { status: "knocked out", day: s.day } };
  const ceilBefore = bountyCeiling(s);
  s.day += 14; // the next poster is due: the merger re-rates on top of the wins held for it
  const b = govBounty(s);
  s = intimidateCrew(s, "Kaido");
  assert.ok(bountyCeiling(s) > ceilBefore + 4e9);
  assert.ok(s.player.bounty > b + 3e8);
  assert.match(s.bountyLog.at(-1).why, /Merged with the Beasts Pirates/);
  assert.ok(s.news.some((n) => /RE-RATES/.test(n.text)));
  // An alliance with an Emperor counts too.
  let t = migrate(newGame({ ...randomCharacter(), name: "Cap" }));
  t.allegiance.faction = "independent";
  t.player.bounty = 5.5e9;
  t = applyResult(t, { narration: "Shanks clasps your hand.", allies_gained: ["Shanks"] }, "ally");
  assert.ok(t.player.bounty > 5.5e9 && bountyCeiling(t) > 9e9);
});

test("mood pictures are gone: old saves drop them on load", () => {
  const loaded = migrate({ ...newGame(randomCharacter()), portraitPicks: { Nami: { sad: "File:Ok.png" } } });
  assert.equal(loaded.portraitPicks, undefined);
});

test("races follow canon: humans balanced, Lunarians and Giants far stronger, old saves moved over once", async () => {
  const { RACES } = await import("./data/world.js");
  const { computeStats, powerOf } = await import("./state.js");
  const make = (race) => migrate(newGame({ ...randomCharacter(), race, style: "brawler", fruit: "", name: "X", base: undefined }));
  const human = make("human"), giant = make("giant"), lunar = make("lunarian"), dwarf = make("dwarf");
  assert.ok(Object.values(RACES.find((r) => r.id === "human").bonus).every((v) => v === 1), "humans: a little of everything");
  assert.ok(powerOf(lunar.player) > powerOf(giant.player) && powerOf(giant.player) > powerOf(human.player));
  assert.ok(lunar.player.maxHp > giant.player.maxHp && giant.player.maxHp > human.player.maxHp && dwarf.player.maxHp < human.player.maxHp);
  assert.ok(computeStats("giant", "brawler").speed < computeStats("human", "brawler").speed, "giants trade speed for might");
  // An old Lunarian save (old bonus: +3 durability) gains the difference once, not twice.
  const old = structuredClone(lunar); delete old.raceV2;
  old.player.stats = { ...old.player.stats, durability: 14, strength: 11, speed: 11, charisma: 11 }; old.player.maxHp = 100; old.player.hp = 100;
  const once = migrate(old);
  assert.equal(once.player.stats.durability, 17); assert.equal(once.player.stats.charisma, 9); assert.equal(once.player.maxHp, 180);
  assert.deepEqual(migrate(once).player.stats, once.player.stats);
});

test("a Marine never gets a bounty from the World Government; a wrongly set one is withdrawn", () => {
  let s = migrate(newGame({ ...randomCharacter(), affiliation: "Pirate" }));
  s.allegiance = { ...s.allegiance, faction: "marines", rank: "Captain" };
  const up = applyResult(s, { narration: "The Marines are impressed.", bounty: 50000000, crew_bounties: [{ name: "Koby", bounty: 9e6 }] }, "a");
  assert.equal(up.player.bounty, 0);
  const bugged = { ...structuredClone(s), player: { ...s.player, bounty: 77000000 } };
  const fixed = migrate(bugged);
  assert.equal(fixed.player.bounty, 0);
  assert.ok(fixed.news.some((n) => /WITHDRAWS/.test(n.text)));
});

test("races fight differently: canon techniques and passives", async () => {
  const { knownTechniques, startCombat, combatRound } = await import("./combat.js");
  const mk = (race, level = 12) => { const s = migrate(newGame({ ...randomCharacter(), race, fruit: "", style: "brawler", affiliation: "Pirate" })); s.player.level = level; return s; };
  const names = (race, level) => knownTechniques(mk(race, level)).filter((t) => t.source === "race").map((t) => t.name);
  assert.deepEqual(names("fishman", 1), ["Uchimizu"]);
  assert.ok(names("mink", 5).includes("Electrical Charge") && !names("mink", 20).includes("Sulong"), "Sulong is a transformation now");
  assert.ok(names("cyborg", 12).includes("Radical Beam"));
  assert.deepEqual(names("human", 20), []);
  // Same dice, same foe: a Lunarian above half HP takes 30% less than a Cyborg-free human would.
  const hitBy = (race) => {
    let s = mk(race); s.player.hp = s.player.maxHp; s.player.haki = { armament: 0, observation: 0, conqueror: 0 };
    s = startCombat(s, { name: "Pica", power: 60 }, "headon", () => 0.5);
    s.combat.intent = "attack";
    const before = s.player.hp;
    const rolls = [0.99, 0.0]; let k = 0; // you brace (no roll); the foe rolls a natural 20, which always hits
    return before - combatRound(s, "defend", () => rolls[k++ % rolls.length]).player.hp;
  };
  assert.ok(hitBy("lunarian") < hitBy("human"), `${hitBy("lunarian")} vs ${hitBy("human")}`);
});

test("killing a wanted foe pays their bounty like capturing does (if you can claim it)", async () => {
  const { startCombat, decideFate } = await import("./combat.js");
  const fight = (bounty) => {
    let s = migrate(newGame({ ...randomCharacter(), affiliation: "Pirate" }));
    s.player.bounty = bounty;
    s = startCombat(s, { name: "Arlong", power: 30 }, "headon", () => 0.5);
    s.combat.over = "won";
    return decideFate(s, "kill", () => 0);
  };
  const free = fight(0);
  assert.equal(free.fates.Arlong.status, "dying");
  assert.equal(free.combat.fate.reward, 20000000, "Dead or Alive pays when you strike them down");
  assert.equal(free.player.berries, 5000 + 20000000);
  const wanted = fight(30000000); // a wanted pirate can't walk into a Marine base to cash it in
  assert.equal(wanted.combat.fate.reward, undefined);
});

test("leaving a side: plain-word AI changes stick, and the Allegiance buttons resolve it in the game", async () => {
  const { factionId, leaveSide } = await import("./state.js");
  const marine = () => { const s = migrate(newGame({ ...randomCharacter(), affiliation: "Pirate" })); s.allegiance = { faction: "marines", rank: "Captain", captain: "Garp", merit: 30 }; s.crew = []; s.fleet = []; return s; };
  const s = marine();
  assert.equal(factionId(s, "None"), "independent");
  assert.equal(factionId(s, "The Marines"), "marines");
  assert.equal(factionId(s, "Severed from the Marines"), "independent");
  assert.equal(applyResult(s, { narration: "You are cast out.", allegiance_change: { faction: "None" } }, "x").allegiance.faction, "independent");
  const expelled = leaveSide(s, false).state;
  assert.equal(expelled.allegiance.faction, "independent");
  assert.ok(!expelled.deeds.some((d) => d.kind === "betrayed"), "being expelled isn't betrayal");
  const withCrew = marine(); withCrew.crew = [{ name: "Koby", role: "Crewmate", morale: 60, loyalty: 60, bounty: 0, power: 30, haki: {} }];
  const deserted = leaveSide(withCrew, true).state;
  assert.equal(deserted.allegiance.faction, "own");
  assert.ok(deserted.deeds.some((d) => d.kind === "betrayed"));
});

test("title words don't summon characters: Celestial Dragons aren't Dragon, Stussy's title isn't Queen", async () => {
  const { castIn } = await import("./story.js");
  const { rosterFor } = await import("./state.js");
  const r = rosterFor("present");
  assert.deepEqual(castIn("The Celestial Dragons arrive, and Stussy, Queen of the Underworld, bows.", r), ["Stussy"]);
  assert.deepEqual(castIn("He dreams of becoming the Pirate King.", r), []);
  assert.deepEqual(castIn("Queen laughs while Dragon watches from the rooftop.", r), ["Queen", "Monkey D. Dragon"]);
  assert.deepEqual(castIn("Law smirks. Ace grins.", r), ["Trafalgar D. Water Law", "Portgas D. Ace"]);
});

test("a Marine's deeds build a hidden bounty that goes public when they leave", async () => {
  const { awardVictory, leaveSide } = await import("./state.js");
  const s = migrate(newGame({ ...randomCharacter(), race: "human", affiliation: "Pirate", fruit: "" }));
  s.allegiance = { faction: "marines", rank: "Captain", captain: "", merit: 0 }; s.crew = []; s.fleet = [];
  const r = awardVictory(s, "Smoker", 62, 60);
  assert.ok(r.merit > 0 && s.player.bounty === 0, "no bounty while serving");
  const hidden = s.hiddenBounty;
  assert.ok(hidden > 0, "but the record builds up");
  assert.equal(applyResult(s, { narration: "x", bounty: 9e7 }, "a").player.bounty, 0);
  const out = leaveSide(s, false).state;
  assert.equal(out.player.bounty, hidden, "revealed on leaving");
  assert.equal(out.hiddenBounty, 0);
  assert.ok(out.bountyJump && out.bountyJump.to === hidden, "a new wanted poster");
});

test("defying the World Government raises your bounty even without a fight", async () => {
  const { crimeBounty } = await import("./state.js");
  const s = migrate(newGame({ ...randomCharacter(), race: "human", affiliation: "Pirate", fruit: "" }));
  s.allegiance = { faction: "own", rank: "Captain", captain: "", merit: 0 };
  s.player.bounty = 30000000;
  const freed = applyResult(s, { narration: "x", deeds: [{ text: "Freed the slaves of a Celestial Dragon", kind: "freed", targets: [], notoriety: 3 }] }, "a");
  assert.ok(freed.player.bounty > 150000000, "an Enies Lobby-scale crime is worth 150M+");
  assert.ok(freed.bountyJump && freed.bountyLog.at(-1).why.includes("Celestial"));
  assert.equal(crimeBounty(s, [{ text: "Helped the Marines", kind: "helped", notoriety: 2 }]).add, 0, "helping isn't a crime");
  assert.equal(crimeBounty(s, [{ text: "Robbed a bakery", kind: "robbed", notoriety: 1 }]).add, 0, "not against the Government");
  assert.equal(crimeBounty(s, [{ text: "Defeated a Marine captain", kind: "defeated", notoriety: 2 }]).add, 0, "fights already pay");
  const both = applyResult(s, { narration: "x", bounty: 500000000, deeds: [{ text: "Sank a Marine warship", kind: "other", notoriety: 2 }] }, "a");
  assert.equal(both.player.bounty, 500000000, "the AI's bigger figure wins, no double count");
  const marine = migrate(newGame({ ...randomCharacter(), race: "human", affiliation: "Pirate", fruit: "" }));
  marine.allegiance = { faction: "marines", rank: "Captain", captain: "", merit: 0 };
  const m = applyResult(marine, { narration: "x", deeds: [{ text: "Secretly sabotaged a Marine base", kind: "other", notoriety: 2 }] }, "a");
  assert.equal(m.player.bounty, 0);
  assert.ok(m.hiddenBounty >= 30000000, "a Marine's sabotage goes on the hidden record");
});

test("inventory: stacks, use, equip/unequip, sell, drop, fight items, and story items get catalog names", async () => {
  const { itemDef, useItem, equipItem, unequipItem, sellItem, dropItem, buyItem, sellPrice } = await import("./state.js");
  const { combatRound } = await import("./combat.js");
  const s = migrate(newGame({ ...randomCharacter(), race: "human", affiliation: "Pirate", fruit: "" }));
  s.player.items = []; s.player.gear = {}; s.player.berries = 1e8; s.player.hp = 10;
  s.location = "water7"; // has a market
  const got = applyResult(s, { narration: "x", items_gained: ["medical kit", "Medical Kit", "Gold Bar", "Old Map"] }, "a");
  assert.deepEqual(got.player.items, ["Medical Kit", "Medical Kit", "Gold Bar", "Old Map"]);
  assert.equal(applyResult(got, { narration: "x", items_lost: ["Medical Kit"] }, "a").player.items.filter((i) => i === "Medical Kit").length, 1, "a loss takes one");
  const used = useItem(got, "Medical Kit").state;
  assert.equal(used.player.hp, 50);
  assert.equal(used.player.items.filter((i) => i === "Medical Kit").length, 1);
  const bought = buyItem(got, "cutlass");
  assert.equal(bought.player.gear.weapon, "cutlass", "first weapon is worn");
  const swapped = equipItem(buyItem(bought, "wazamono"), "Wazamono-grade Sword");
  assert.equal(swapped.player.gear.weapon, "wazamono");
  assert.ok(swapped.player.items.includes("Fine Cutlass"), "the old one goes back in the bag");
  assert.ok(unequipItem(swapped, "weapon").player.items.includes("Wazamono-grade Sword"));
  assert.equal(sellPrice("Gold Bar"), 1e7);
  const market = { ...got, location: "water7" };
  assert.equal(sellItem(market, "Gold Bar").player.berries, got.player.berries + 1e7);
  assert.throws(() => sellItem({ ...got, location: "laughtale" }, "Gold Bar"), /no market/);
  assert.throws(() => sellItem(market, "Old Map"), /buy that/);
  assert.ok(!dropItem(got, "Old Map").player.items.includes("Old Map"));
  assert.equal(itemDef("old map"), null);
  const fight = { ...got, player: { ...got.player, items: ["Smoke Bomb", "Meat on the Bone"] }, combat: { opponent: "Some Thug", oppHp: 50, oppMaxHp: 50, oppPower: 5, round: 1, log: [], xp: 1, intent: "attack" } };
  assert.equal(combatRound(fight, "item:Smoke Bomb", () => 0.5).combat.over, "fled");
  const ate = combatRound(fight, "item:Meat on the Bone", () => 0.99);
  assert.ok(!ate.player.items.includes("Meat on the Bone"));
});

test("market: buy several at once; gear and feasts stay one at a time", async () => {
  const { buyItem } = await import("./state.js");
  const s = { ...migrate(newGame({ ...randomCharacter(), race: "human", affiliation: "Pirate" })), location: "water7" };
  s.player.items = []; s.player.gear = {}; s.player.berries = 1e6;
  const b = buyItem(s, "medkit", 3);
  assert.equal(b.player.items.filter((i) => i === "Medical Kit").length, 3);
  assert.equal(b.player.berries, 1e6 - 600000);
  assert.throws(() => buyItem(s, "medkit", 6), /1,200,000/, "can't afford all six");
  assert.equal(buyItem({ ...s, player: { ...s.player, berries: 1e8 } }, "cutlass", 5).player.berries, 1e8 - 1e6, "gear: one");
});

test("loose names: 'Buggy the Clown' is Buggy, not a new person (Caesar Clown only shares a word)", async () => {
  const { canonName } = await import("./state.js");
  assert.equal(canonName("Buggy the Clown"), "Buggy");
  assert.equal(canonName("Clown"), "Caesar Clown");
  assert.equal(canonName("Trafalgar Law"), "Trafalgar D. Water Law");
  const s = migrate({ ...newGame({ ...randomCharacter(), race: "human" }), present: ["Buggy the Clown", "Buggy"] });
  assert.deepEqual(s.present, ["Buggy"], "old saves merge the duplicate on load");
});

test("consistency: fruit hunters sail to the fruit, rivals stay finished, sea sets nameless foes, canon power wins", async () => {
  const { rollEvents } = await import("./events.js");
  const { pursuitEvent, rivalEnd, awardVictory, findCharacter } = await import("./state.js");
  const s = migrate(newGame({ ...randomCharacter(), race: "human", affiliation: "Pirate" }));
  s.fruitRumors = [{ fruit: "Hie Hie no Mi", location: "dressrosa", seeker: "Jesus Burgess", day: 1, expires: 30 }];
  const e = rollEvents(s, () => 0.99).state;
  assert.equal(e.enroute["Jesus Burgess"]?.to, "dressrosa", "the hunter is sailing to the fruit's island");
  // Rival: beaten twice, or dead, and they're gone.
  const r = structuredClone(s);
  assert.equal(rivalEnd(r), "");
  awardVictory(r, r.rival.name, 20, 20); awardVictory(r, r.rival.name, 20, 20);
  assert.match(rivalEnd(r), /beaten twice/);
  assert.ok(!/rival/i.test(pursuitEvent(r, () => 0.01) || ""), "no more rival visits");
  const dead = { ...s, fates: { [s.rival.name]: { status: "dead", day: 1 } } };
  assert.equal(rivalEnd(dead), "dead");
  const back = applyResult({ ...s, whereabouts: { "Jim the Cloned": "deceased" } }, { narration: "x", present_characters: ["Jim the Cloned"] }, "a");
  assert.ok(!back.present.includes("Jim the Cloned"), "made-up characters stay dead");
  // The AI can't start Kaido at power 40, and made-up New World foes aren't East Blue weak.
  assert.equal(applyResult(s, { narration: "x", combat_start: { name: "Kaido", power: 40 } }, "a").pendingCombat.power, findCharacter("Kaido").power);
  const nw = { ...s, location: "dressrosa" };
  assert.ok(applyResult(nw, { narration: "x", combat_start: { name: "Some Pirate", power: 10 } }, "a").pendingCombat.power >= 45);
});

test("train until a target, crew gear, honing, loot from famous foes, and no crew named 'None'", async () => {
  const { trainUntil, giveGear, takeGear, honeWeapon, gearBonus, buyItem } = await import("./state.js");
  const { startCombat, decideFate } = await import("./combat.js");
  let s = migrate(newGame({ ...randomCharacter(), race: "human", affiliation: "Pirate" }));
  s.location = "water7"; s.player.berries = 1e9; s.player.items = []; s.player.gear = {};
  s = applyResult(s, { narration: "x", crew_join: [{ name: "Usopp" }, { name: "Nami" }] }, "a");
  s.crew.forEach((m) => { m.power = 20; });
  const plan = trainUntil(s, ["Usopp", "Nami"], "strength", 30);
  assert.ok(plan.days > 0 && plan.days < 60);
  assert.equal(plan.state.day, s.day + plan.days, "the days pass");
  assert.deepEqual(plan.reached, ["Usopp", "Nami"]);
  const paid = trainUntil(s, ["Usopp"], "strength", 30, true);
  assert.ok(paid.days < plan.days && paid.cost > 0 && paid.state.player.berries === s.player.berries - paid.cost, "masters: faster, paid");
  // Gear for crewmates, and the smith.
  let g = buyItem(s, "wazamono");
  g = giveGear(buyItem(g, "cutlass"), "Fine Cutlass", "Usopp");
  assert.equal(g.crew.find((m) => m.name === "Usopp").gear.weapon, "cutlass");
  assert.ok(takeGear(g, "Usopp", "weapon").player.items.includes("Fine Cutlass"));
  const honed = honeWeapon(g, "wazamono");
  assert.ok(Math.abs(gearBonus(honed.player, honed.hone).dmg - 0.2) < 1e-9, "+5% per honing level");
  assert.equal(honed.player.berries, g.player.berries - 2000000);
  // Beat Mihawk and take Yoru.
  const fight = startCombat({ ...s, player: { ...s.player, hp: 999, maxHp: 999 } }, { name: "Dracule Mihawk", power: 95 });
  const won = decideFate({ ...fight, combat: { ...fight.combat, over: "won" } }, "spare", () => 0);
  assert.ok(won.player.items.includes("Yoru"));
  // "None" isn't a crew name.
  assert.equal(applyResult(s, { narration: "x", crew_name: "None" }, "a").crewName, "");
});

test("Warlord offers need an open seat and typed answers count; Cipher Pol isn't sent every week", async () => {
  const { warlordOfferDue, pursuitEvent } = await import("./state.js");
  const s = migrate(newGame({ ...randomCharacter(), race: "human", affiliation: "Pirate", era: "timeskip" }));
  s.player.bounty = 3e8;
  assert.equal(s.seats.warlord.length, 7);
  assert.equal(warlordOfferDue(s, () => 0), false, "all seven seats filled: no offer");
  const dead = { ...s, fates: { [s.seats.warlord[0]]: { status: "dead", day: 1 } } };
  assert.equal(warlordOfferDue(dead, () => 0), true, "a Warlord died: a seat is open");
  // Refusing in your own words clears the offer.
  const offered = { ...dead, warlordOffer: 1 };
  const no = applyResult(offered, { narration: "x" }, "I refuse the Government's Warlord offer.");
  assert.equal(no.warlordOffer, null);
  assert.equal(no.warlordRefused, offered.day);
  assert.equal(applyResult(offered, { narration: "x" }, "I accept Nami's challenge.").warlordOffer, 1, "unrelated 'accept' doesn't answer it");
  const yes = applyResult(offered, { narration: "x" }, "I accept the seat among the Warlords.");
  assert.ok(yes.seats.warlord.includes(s.player.name) && !yes.seats.warlord.includes(s.seats.warlord[0]), "takes the dead Warlord's seat");
  // Cipher Pol payback: not below ฿1B, and not again within 60 days.
  const hated = { ...s, rival: null, factions: { cp: -80 }, player: { ...s.player, bounty: 5e8 } };
  assert.ok(!/Cipher/.test(pursuitEvent(structuredClone(hated), () => 0.01)), "not a world-level threat yet");
  const big = structuredClone({ ...hated, player: { ...hated.player, bounty: 2e9 } });
  assert.match(pursuitEvent(big, () => 0.01), /Cipher/);
  assert.ok(!/Cipher/.test(pursuitEvent(big, () => 0.01)), "cooldown after a visit");
});

test("backgrounds give a real head start (Celestial runaway, Ohara survivor, Kuja, shipwright, ronin)", async () => {
  const { hasPoneglyphReader } = await import("./state.js");
  const mk = (affiliation) => newGame({ ...randomCharacter(), race: "human", affiliation });
  const tenryu = mk("Runaway Celestial Dragon");
  assert.ok(tenryu.player.berries >= 20000000 && tenryu.factions.celestial === -60 && tenryu.player.items.includes("Jewels"));
  const ohara = mk("Ohara Survivor");
  assert.ok(hasPoneglyphReader(ohara) && ohara.player.bounty === 30000000);
  const kuja = mk("Kuja Warrior");
  assert.equal(kuja.location, "amazonlily");
  assert.equal(kuja.player.haki.armament, 1);
  assert.equal(kuja.allegiance.faction, "kuja");
  assert.equal(mk("Galley-La Shipwright").ship.type, "sloop");
  assert.equal(mk("Wano Ronin").player.gear.weapon, "cutlass");
  assert.equal(mk("Bounty Hunter").player.bounty, 0, "plain backgrounds unchanged");
  assert.equal(migrate(JSON.parse(JSON.stringify(ohara))).player.poneglyphReader, true, "survives a save/load");
});

test("group fights: group power isn't a sum, foes queue up, crew duels, everyone beaten gets a fate", async () => {
  const { startCombat, combatRound, decideFate, groupPower, duelChance } = await import("./combat.js");
  assert.equal(groupPower([50, 50]), 58, "two 50s are not a 100");
  assert.equal(groupPower([90, 30, 30, 30]), 91, "a strong captain with weak mooks stays about the same");
  assert.equal(duelChance(50, 50), 50);
  let s = migrate(newGame({ ...randomCharacter(), race: "human", affiliation: "Pirate" }));
  s.location = "water7";
  s = applyResult(s, { narration: "x", crew_join: [{ name: "Nami" }] }, "a");
  s.player = { ...s.player, hp: 9999, maxHp: 9999 };
  // Nami duels one (rng 0 → she wins); the other joins your fight after the captain.
  let t = startCombat(s, { name: "Captain", power: 20, others: [{ name: "Mook A", power: 10 }, { name: "Mook B", power: 10 }], duels: { "Mook A": "Nami" } }, "headon", () => 0);
  assert.deepEqual(t.combat.duels.map((d) => [d.crew, d.foe, d.won]), [["Nami", "Mook A", true]]);
  assert.deepEqual(t.combat.queue.map((q) => q.name), ["Mook B"]);
  assert.ok(!t.combat.squad.some((m) => m.name === "Nami"), "a duelling crewmate isn't in your squad");
  t = combatRound({ ...t, combat: { ...t.combat, oppHp: 1 } }, "strike", () => 0.99);
  assert.equal(t.combat.opponent, "Mook B", "next foe steps up");
  assert.equal(t.combat.over, null);
  t = combatRound({ ...t, combat: { ...t.combat, oppHp: 1 } }, "strike", () => 0.99);
  assert.equal(t.combat.over, "won");
  const f = decideFate(t, "spare", () => 0);
  assert.deepEqual(f.combat.fateAll.map((x) => x.name).sort(), ["Captain", "Mook A", "Mook B"]);
  // The AI can start a group fight without summing powers.
  const p = applyResult(s, { narration: "x", combat_start: { name: "Eustass Kid", power: 999, others: [{ name: "Killer", power: 999 }] } }, "a").pendingCombat;
  assert.ok(p.power < 100 && p.others[0].name === "Killer" && p.others[0].power < 100, "canon powers, kept separate");
});

test("treasure maps, Coup de Burst, Davy Back Fight, the Colosseum and two years of training", async () => {
  const { digTreasure, mapIsland, newMap, buyItem, coupDeBurst, davyBackFight, enterArena, twoYearTraining } = await import("./state.js");
  let s = migrate(newGame({ ...randomCharacter(), race: "human", affiliation: "Pirate" }));
  s.location = "water7"; s.player.berries = 1e8;
  // Maps: bought or found, they point at a real island; dig there.
  const bought = buyItem(s, "map");
  const map = bought.player.items.find(mapIsland);
  assert.ok(map, "a bought map names its island");
  assert.throws(() => digTreasure(bought, map), /Sail there first/);
  const there = { ...bought, location: Object.keys(LOCATIONS).find((id) => LOCATIONS[id].name === mapIsland(map)) };
  const dug = digTreasure(there, map, () => 0.5);
  assert.ok(dug.state.player.berries > there.player.berries && !dug.state.player.items.includes(map));
  assert.match(applyResult(s, { narration: "x", items_gained: ["Treasure Map"] }, "a").player.items.at(-1), /^Treasure Map: /);
  assert.match(newMap(s, () => 0), /^Treasure Map: /);
  // Coup de Burst escapes a fight at sea.
  const sea = { ...s, ship: { ...s.ship, upgrades: ["coupdeburst"] }, pendingCombat: { atSea: true, name: "Sea King", power: 60 } };
  const burst = coupDeBurst(sea).state;
  assert.equal(burst.pendingCombat, undefined);
  assert.throws(() => coupDeBurst({ ...sea, pendingCombat: { name: "Lucci", power: 75 } }), /can't burst/);
  // Davy Back Fight: winning all three games brings three of their crew over.
  let d = applyResult({ ...s, present: ["Eustass Kid"] }, { narration: "x", crew_join: [{ name: "Usopp" }] }, "a");
  d.present = ["Eustass Kid"];
  const alt = (a, b) => { let i = 0; return () => (i++ % 2 ? b : a); }; // my roll, then theirs
  const dbf = davyBackFight(d, "Eustass Kid", alt(0.99, 0));
  assert.equal(dbf.lines.filter((l) => /won/.test(l)).length, 3);
  assert.ok(dbf.state.crew.length > d.crew.length);
  const lost = davyBackFight(d, "Eustass Kid", alt(0, 0.99));
  assert.ok(!lost.state.crew.some((m) => m.name === "Usopp"), "lose and they take a crewmate");
  // Colosseum at Dressrosa: win all three rounds, take the Devil Fruit.
  const arena = enterArena({ ...s, location: "dressrosa", player: { ...s.player, level: 20 } }, () => 0);
  assert.equal(arena.won, 3);
  assert.ok(arena.state.player.items.some((i) => i.startsWith("Devil Fruit: ")));
  assert.throws(() => enterArena(arena.state), /next tournament/i);
  // Two years of training: once, big growth.
  const ts = twoYearTraining(d).state;
  assert.equal(ts.day, d.day + 730);
  assert.equal(ts.player.level, d.player.level + 4);
  assert.ok(ts.crew[0].power > d.crew[0].power);
  assert.throws(() => twoYearTraining(ts), /already/);
});

test("the dead don't fight again: a killed foe can't be the GM's next opponent, even by code name", () => {
  const s = { ...migrate(newGame({ ...randomCharacter(), race: "human", affiliation: "Pirate" })), fates: { Galdino: { status: "dead", day: 1 }, Marianne: { status: "dead", day: 1 } }, whereabouts: { Galdino: "deceased", Marianne: "deceased" } };
  assert.equal(applyResult(s, { narration: "x", combat_start: { name: "Galdino", power: 25 } }, "a").pendingCombat, undefined);
  assert.equal(applyResult(s, { narration: "x", combat_start: { name: "Mr. 3", power: 25 } }, "a").pendingCombat, undefined, "his code name is still him");
  const led = applyResult(s, { narration: "x", combat_start: { name: "Galdino", power: 25, others: [{ name: "Marianne", power: 20 }, { name: "Some Thug", power: 10 }] } }, "a").pendingCombat;
  assert.equal(led.name, "Some Thug", "a living fighter takes the lead");
  assert.equal(led.others, undefined);
});

test("a big bounty isn't re-rated for small things: lesser fights and crimes fade, one Enies Lobby at a time", async () => {
  const { crimeBounty, victoryBounty } = await import("./state.js");
  const s = migrate(newGame({ ...randomCharacter(), race: "human", affiliation: "Pirate" }));
  s.allegiance = { faction: "own", rank: "Captain", captain: "", merit: 0 };
  const at = (bounty) => ({ ...s, player: { ...s.player, bounty } });
  const papers = [{ text: "Sank a Marine warship", kind: "other", notoriety: 2 }];
  assert.equal(crimeBounty(at(0), papers).add, 30000000);
  assert.ok(crimeBounty(at(9e8), papers).add <= 3000000, "almost nothing at 900M");
  assert.equal(crimeBounty(at(1e9), [{ text: "Insulted a Marine", kind: "insulted", notoriety: 1 }]).add, 0);
  // Several crimes in one turn: only the worst counts.
  assert.equal(crimeBounty(at(0), [...papers, ...papers, ...papers]).add, 30000000);
  // World-shaking still matters at 1B, but only once per 10 days.
  const big = [{ text: "Burned the World Government flag at Enies Lobby", kind: "other", notoriety: 3 }];
  assert.equal(crimeBounty(at(1e9), big).add, 170000000);
  const after = applyResult(at(1e9), { narration: "x", deeds: big }, "a");
  assert.ok(after.player.bounty > 1e9 && after.lastBigCrime === s.day);
  assert.ok(crimeBounty(after, big).add < 3000000, "a second one right after counts as a papers-level crime");
  // Beating Baroque Works at ฿1B: worth nothing; beating them as a rookie: worth something.
  assert.equal(victoryBounty(at(1e9), "Daz Bonez", 55, 70), 0);
  assert.ok(victoryBounty(at(1e7), "Daz Bonez", 55, 50) > 0);
});

test("organizations: beat Crocodile, take over Baroque Works with underworld orders; never a Government agency", async () => {
  const { canIntimidate, intimidateCrew, setFleetUnit, runFleetWeek, pursuitEvent } = await import("./state.js");
  const s = migrate(newGame({ ...randomCharacter(), race: "human", affiliation: "Pirate" }));
  const beat = (n) => ({ ...s, fates: { [n]: { status: "knocked out", day: 1 } } });
  const bw = intimidateCrew(beat("Crocodile"), "Crocodile");
  const u = bw.fleet.find((x) => x.from === "Crocodile");
  assert.ok(u.org && u.name === "Baroque Works");
  assert.ok(canIntimidate(beat("Morgans"), "Morgans"), "orgs needn't be pirate crews");
  assert.equal(canIntimidate(beat("Rob Lucci"), "Rob Lucci"), false, "beating Lucci doesn't hand you Cipher Pol");
  // Underworld orders: only organizations get them.
  const smug = setFleetUnit(bw, u.id, { order: "smuggle" });
  assert.equal(smug.fleet[0].order, "smuggle");
  const before = smug.player.berries;
  runFleetWeek(smug, () => 0.5);
  assert.ok(smug.player.berries > before);
  const pirates = intimidateCrew(beat("Alvida"), "Alvida");
  assert.equal(setFleetUnit(pirates, pirates.fleet[0].id, { order: "smuggle" }).fleet[0].order, "standby", "a pirate crew can't run black-market deals");
  // Cover your tracks: bounty hunters lose the scent.
  const wanted = { ...setFleetUnit(bw, u.id, { order: "cover" }), rival: null, factions: {}, player: { ...bw.player, bounty: 5e8 } };
  assert.equal(pursuitEvent(wanted, () => 0.001), "");
  // An old save with Baroque Works as a plain fleet unit becomes an organization.
  assert.ok(migrate({ ...s, fleet: [{ id: "x", name: "Baroque Works", from: "Crocodile", leader: "Crocodile", size: 200, power: 25, order: "standby" }] }).fleet[0].org);
});

test("a killed boss's organization can still be claimed (Spoils of Victory)", async () => {
  const { takeOverable, intimidateCrew } = await import("./state.js");
  const s = { ...migrate(newGame({ ...randomCharacter(), race: "human", affiliation: "Pirate" })), fates: { Crocodile: { status: "dead", day: 1 }, "Rob Lucci": { status: "dead", day: 1 } }, present: [] };
  assert.deepEqual(takeOverable(s), ["Crocodile"], "dead and out of the scene, but claimable; Lucci's Cipher Pol never is");
  const t = intimidateCrew(s, "Crocodile");
  assert.ok(t.fleet[0].org);
  assert.deepEqual(takeOverable(t), [], "claimed once");
});

test("battle plan: a boss's crew on the island lines up with them; elsewhere, the dead and your own crew don't", async () => {
  const { crewOf } = await import("./state.js");
  const s = migrate(newGame({ ...randomCharacter(), race: "human", affiliation: "Pirate", era: "romance" }));
  s.location = "alabasta";
  assert.deepEqual(crewOf(s, "Crocodile").map((c) => c.name), ["Daz Bonez", "Bentham", "Nico Robin"]);
  assert.deepEqual(crewOf({ ...s, fates: { Bentham: { status: "dead", day: 1 } } }, "Crocodile").map((c) => c.name), ["Daz Bonez", "Nico Robin"]);
  assert.deepEqual(crewOf({ ...s, location: "dawn" }, "Crocodile"), [], "nobody with him away from Alabasta");
  assert.ok(crewOf({ ...s, location: "wholecake" }, "Charlotte Linlin").some((c) => c.name === "Charlotte Katakuri"));
});

test("a captured arc villain can't be fought again, and winning the climax moves the arc to its resolution", async () => {
  const { startCombat, combatRound } = await import("./combat.js");
  const { rollEvents } = await import("./events.js");
  let s = migrate(newGame({ ...randomCharacter(), race: "human", affiliation: "Pirate", era: "romance" }));
  s.location = "alabasta";
  s.arc = { title: "Sand Kingdom", villain: "Crocodile", villainPower: 78, hook: "", location: "alabasta", stage: 2, day: 1 };
  s.player = { ...s.player, hp: 9999, maxHp: 9999, haki: { armament: 1, observation: 0, conqueror: 0 } }; // he's a Logia
  // Winning the climax fight: the arc moves to Resolution, and the climax hint stops.
  let t = startCombat(s, { name: "Crocodile", power: 78 });
  t = combatRound({ ...t, combat: { ...t.combat, oppHp: 1, phase: 3, phases: 3 } }, "strike", () => 0.99);
  assert.equal(t.combat.over, "won");
  assert.equal(t.arc.stage, 3);
  assert.ok(!rollEvents({ ...t, combat: null }, () => 0.99).hints.some((h) => /ARC CLIMAX/.test(h)));
  // No second climax: a rematch has no extra phases.
  assert.equal(startCombat({ ...t, combat: null }, { name: "Crocodile", power: 78 }).combat.phases, undefined);
  // Captured: the GM can't start a fight with him.
  const caught = { ...t, combat: null, fates: { Crocodile: { status: "captured", day: 1 } }, whereabouts: { Crocodile: "captured" } };
  assert.equal(applyResult(caught, { narration: "x", combat_start: { name: "Crocodile", power: 78 } }, "a").pendingCombat, undefined);
  // An old save stuck at the climax with the villain already beaten moves on when it loads.
  assert.equal(migrate({ ...s, fates: { Crocodile: { status: "captured", day: 2 } } }).arc.stage, 3);
});

test("mortal wounds: 'finish them' leaves a foe dying for a day; a doctor (never the patient) can save them", async () => {
  const { startCombat, decideFate } = await import("./combat.js");
  const { saveDying, doctorsFor, dyingList } = await import("./state.js");
  let s = migrate(newGame({ ...randomCharacter(), race: "human", affiliation: "Pirate", style: "swordsman" }));
  s.location = "water7";
  s = applyResult(s, { narration: "x", crew_join: [{ name: "Tony Tony Chopper", role: "Doctor" }, { name: "Nami" }] }, "a");
  s.crew.find((m) => m.name === "Tony Tony Chopper").role = "Doctor";
  const t = startCombat({ ...s, player: { ...s.player, hp: 999, maxHp: 999 } }, { name: "Some Thug", power: 10 });
  const won = decideFate({ ...t, combat: { ...t.combat, over: "won" } }, "kill", () => 0);
  assert.equal(won.fates["Some Thug"].status, "dying");
  assert.notEqual(won.whereabouts["Some Thug"], "deceased", "not dead yet");
  const after = { ...won, combat: null };
  assert.deepEqual(doctorsFor(after, "Some Thug"), ["Tony Tony Chopper"]);
  // Saved: alive, and your captive.
  const saved = saveDying(after, "Some Thug", "Tony Tony Chopper").state;
  assert.equal(saved.fates["Some Thug"].status, "captured");
  // Untreated: a day passes and they die.
  const later = applyResult(after, { narration: "x", day_advance: 2 }, "a");
  assert.equal(later.fates["Some Thug"].status, "dead");
  assert.equal(later.whereabouts["Some Thug"], "deceased");
  assert.equal(applyResult(after, { narration: "x", day_advance: 0 }, "a").fates["Some Thug"].status, "dying", "still time while the day lasts");
  // A dying crewmate (killed in the story) can be saved by another doctor — but Chopper can't treat himself.
  const hurt = applyResult(s, { narration: "x", character_deaths: ["Tony Tony Chopper"] }, "a");
  assert.equal(dyingList(hurt)[0].name, "Tony Tony Chopper");
  assert.deepEqual(doctorsFor(hurt, "Tony Tony Chopper"), [], "nobody else aboard is a doctor");
  assert.throws(() => saveDying(hurt, "Tony Tony Chopper", "Tony Tony Chopper"));
  const gone = applyResult(hurt, { narration: "x", day_advance: 2 }, "a");
  assert.ok(!gone.crew.some((m) => m.name === "Tony Tony Chopper"), "he dies and leaves the crew");
  // Someone far away who dies in the story is simply gone.
  assert.equal(applyResult(s, { narration: "x", character_deaths: ["Kaido"] }, "a").whereabouts.Kaido, "deceased");
});

test("bringing back the dead: Moria's zombie or Vegapunk's clone, once, within 30 days, at a price", async () => {
  const { revive, revivable, doctorsFor } = await import("./state.js");
  let s = migrate(newGame({ ...randomCharacter(), race: "human", affiliation: "Pirate", style: "swordsman", era: "romance" }));
  s.location = "water7"; s.player.berries = 5e8;
  s = applyResult(s, { narration: "x", crew_join: [{ name: "Nami" }, { name: "Usopp" }] }, "a");
  // Usopp dies in the story; nobody's a doctor, so he's lost.
  let t = applyResult(s, { narration: "x", character_deaths: ["Usopp"] }, "a");
  t = applyResult(t, { narration: "x", day_advance: 2 }, "a");
  assert.ok(!t.crew.some((m) => m.name === "Usopp"));
  assert.deepEqual(revivable(t), ["Usopp"]);
  assert.throws(() => revive(t, "Usopp", "moria"), /Nobody here/);
  // At Thriller Bark (Moria's home in this era): back as a zombie, in the crew, weaker.
  const moria = revive({ ...t, location: "thriller" }, "Usopp", "moria").state;
  const u = moria.crew.find((m) => m.name === "Usopp");
  assert.ok(u && u.revived === "zombie" && u.power < s.crew.find((m) => m.name === "Usopp").power);
  assert.equal(moria.player.berries, t.player.berries - 30000000);
  assert.deepEqual(revivable(moria), [], "nobody comes back twice");
  // Vegapunk's lab: Egghead, before the incident only.
  assert.equal(revive({ ...t, location: "egghead" }, "Usopp", "vegapunk").state.crew.find((m) => m.name === "Usopp").revived, "clone");
  assert.throws(() => revive({ ...t, location: "egghead", era: "present" }, "Usopp", "vegapunk"));
  // Too late: bodies keep 30 days.
  assert.deepEqual(revivable({ ...t, day: t.day + 40 }), []);
  // Canon doctors count without the role.
  const chopper = applyResult(s, { narration: "x", crew_join: [{ name: "Tony Tony Chopper" }] }, "a");
  assert.ok(doctorsFor(chopper, "Nami").includes("Tony Tony Chopper"));
});

test("group fights: each beaten foe gets their own fate (kill Moria, spare Perona)", async () => {
  const { startCombat, combatRound, decideFate, beatenIn } = await import("./combat.js");
  let s = migrate(newGame({ ...randomCharacter(), race: "human", affiliation: "Pirate" }));
  s.player = { ...s.player, hp: 9999, maxHp: 9999, haki: { armament: 1, observation: 0, conqueror: 0 } };
  let t = startCombat(s, { name: "Gecko Moria", power: 55, others: [{ name: "Perona", power: 30 }] });
  t = combatRound({ ...t, combat: { ...t.combat, oppHp: 1 } }, "strike", () => 0.99);
  t = combatRound({ ...t, combat: { ...t.combat, oppHp: 1 } }, "strike", () => 0.99);
  assert.equal(t.combat.over, "won");
  assert.equal(beatenIn(t.combat).length, 2);
  t = decideFate(t, "kill", () => 0, "Gecko Moria");
  assert.equal(t.combat.fate, undefined, "not done until everyone is decided");
  assert.equal(t.fates.Perona, undefined, "Perona untouched");
  t = decideFate(t, "spare", () => 0, "Perona");
  assert.equal(t.fates["Gecko Moria"].status, "dying");
  assert.equal(t.fates.Perona.status, "knocked out");
  assert.ok(t.combat.fate, "decided");
});

test("a smart Government: no nameless Marines at a monster, long waits after losses; a crewmate wrongly marked dead can be fixed", async () => {
  const { pursuitEvent, markAlive } = await import("./state.js");
  const s = migrate(newGame({ ...randomCharacter(), race: "human", affiliation: "Pirate" }));
  const strong = { ...s, rival: null, factions: {}, player: { ...s.player, bounty: 2e9, level: 20, stats: { strength: 20, speed: 20, durability: 20, intellect: 20, charisma: 20 }, haki: { armament: 5, observation: 5, conqueror: 3 } } };
  const first = structuredClone(strong);
  assert.match(pursuitEvent(first, () => 0.001), /Admiral has been dispatched/, "only a big name for a monster");
  assert.equal(pursuitEvent(first, () => 0.001), "", "and not again right away");
  const beaten = structuredClone({ ...strong, deeds: [1, 2, 3].map(() => ({ day: s.day, text: "Defeated a Marine squad", kind: "defeated", targets: ["Marine Captain"], notoriety: 1 })) });
  assert.match(pursuitEvent(beaten, () => 0.001), /Admiral/);
  assert.equal(pursuitEvent({ ...beaten, day: beaten.day + 30 }, () => 0.001), "", "after losses it waits two months");
  // Perona: in the crew but marked dead → one tap fixes it; the dead can't be recruited any more.
  const p = { ...s, crew: [{ name: "Perona", role: "Crewmate", morale: 70, loyalty: 50, power: 30, haki: {}, training: {}, bounty: 0 }], fates: { Perona: { status: "dead", day: 1 } }, whereabouts: { Perona: "deceased" }, news: [{ day: 1, text: "PERONA IS DEAD." }] };
  const fixed = markAlive(p, "Perona");
  assert.equal(fixed.fates.Perona, undefined);
  assert.equal(fixed.whereabouts.Perona, s.location);
  assert.equal(fixed.news.length, 0);
  const t = applyResult({ ...s, fates: { Moria: { status: "dead", day: 1 } } }, { narration: "x", crew_join: [{ name: "Moria" }] }, "a");
  assert.ok(!t.crew.some((m) => m.name === "Moria"));
});

test("a Devil Fruit user who dies near you reincarnates into the ordinary fruit you prepared", async () => {
  const { startCombat, decideFate } = await import("./combat.js");
  const { buyItem, userFruit } = await import("./state.js");
  let s = migrate(newGame({ ...randomCharacter(), race: "human", affiliation: "Pirate", fruit: "" }));
  s.location = "water7";
  s = { ...s, player: { ...s.player, hp: 9999, maxHp: 9999, fruit: "", extraFruits: [], berries: 10000, haki: { armament: 1, observation: 0, conqueror: 0 } } };
  assert.equal(userFruit(s, "Gecko Moria"), "Kage Kage no Mi");
  const kill = (st) => {
    const t = startCombat(st, { name: "Gecko Moria", power: 55 });
    return { ...decideFate({ ...t, combat: { ...t.combat, over: "won" } }, "kill", () => 0), combat: null };
  };
  // No fruit ready: the power goes elsewhere.
  assert.ok(!applyResult(kill(s), { narration: "x", day_advance: 2 }, "a").player.items.some((i) => i.startsWith("Devil Fruit")));
  // A fruit ready: it becomes the Kage Kage no Mi.
  const ready = buyItem(s, "plainfruit");
  const after = applyResult(kill(ready), { narration: "x", day_advance: 2 }, "a");
  assert.equal(after.fates["Gecko Moria"].status, "dead");
  assert.ok(after.player.items.includes("Devil Fruit: Kage Kage no Mi"));
  assert.ok(!after.player.items.includes("Ordinary Fruit"), "the fruit was used");
  // Sailed away before they died: too far.
  const away = { ...kill(ready), location: "enies" };
  assert.ok(!applyResult(away, { narration: "x", day_advance: 2 }, "a").player.items.includes("Devil Fruit: Kage Kage no Mi"));
});

test("Devil Fruits: one of each, proper names, and a codex of them all", async () => {
  const { tidyFruits, fruitId, hasFruit, FRUIT_BOOK } = await import("./state.js");
  const p = tidyFruits({ fruit: "Ope Ope no Mi", extraFruits: [], items: ["Meat on the Bone", "Tetsu Tetsu no Mi", "Devil Fruit: Tetsu Tetsu no Mi", "Inu Inu no Mi, Model: Fenrir", "Devil Fruit: Inu Inu no Mi, Model: Fenrir",
    "Devil Fruit: Shio Shio no Mi", "Devil Fruit: Shio Shio no Mi", "Devil Fruit: Nami Kusa no Mi", "Devil Fruit: Ope Ope no Mi", "Devil Fruit: Mystery Mystery no Mi"] });
  assert.deepEqual(p.items, ["Meat on the Bone", "Devil Fruit: Tetsu Tetsu no Mi (Paramecia: iron chains)", "Devil Fruit: Inu Inu no Mi, Model: Fenrir (Mythical Zoan)",
    "Devil Fruit: Shio Shio no Mi (Paramecia: salt manipulation)", "Devil Fruit: Nami Nami no Mi (Paramecia: create waves on land)", "Devil Fruit: Mystery Mystery no Mi"]);
  assert.equal(fruitId("Jiki Jiki no Mi (Paramecia: magnetism of others' blood)"), "Jiki Jiki no Mi", "one page per fruit");
  assert.equal(new Set(FRUIT_BOOK.map((f) => f.id)).size, FRUIT_BOOK.length);
  assert.ok(hasFruit(p, "Ope Ope no Mi") && hasFruit(p, "Kusa Kusa no Mi (Paramecia: grow plants)") === false);
  // The story can't hand over a second copy.
  const s = migrate(newGame({ ...randomCharacter(), fruit: "" }));
  const twice = applyResult(applyResult(s, { narration: "x", items_gained: ["Devil Fruit: Hari Hari no Mi"] }, "a"), { narration: "x", items_gained: ["Hari Hari no Mi"] }, "a");
  assert.equal(twice.player.items.filter((i) => i.includes("Hari Hari")).length, 1);
});

test("a GM reply cut off mid-JSON still yields its fields instead of raw text", async () => {
  const { salvageCutJson } = await import("../Game/AI/jsonRepair.js");
  const parse = (t) => { try { return JSON.parse(t); } catch { return null; } };
  const cut = '{ "narration": "He said \\"no\\", then left.", "location": "punkhazard", "berries_change": 11328000, "combat_start": { "name": "Borsalino", "power": 98 }, "news": [ "a", "b" ], "journal": "Mastered haki.",';
  const r = salvageCutJson(cut, parse);
  assert.equal(r.narration, 'He said "no", then left.');
  assert.equal(r.combat_start.name, "Borsalino");
  assert.equal(r.journal, "Mastered haki.");
  assert.equal(salvageCutJson('{ "narration": "Cut mid sen', parse).narration, "Cut mid sen");
  assert.deepEqual(salvageCutJson('{ "narration": "ok", "news": ["a", "b', parse).news, ["a", "b"]);
  assert.equal(salvageCutJson('{ "narration": "ok", "location": ', parse).narration, "ok");
  assert.equal(salvageCutJson("just prose", parse), null);
});

test("a captive the story releases is no longer held and can fight again; a move alone doesn't free them", async () => {
  const { captives } = await import("./state.js");
  const s = { ...newGame(randomCharacter()), fates: { Borsalino: { status: "captured", day: 3 } }, whereabouts: { Borsalino: "captured" } };
  assert.deepEqual(captives(s), ["Borsalino"]);
  assert.equal(applyResult(s, { narration: "x", combat_start: { name: "Borsalino", power: 89 } }, "a").pendingCombat, undefined, "held: can't attack");
  const kept = applyResult(s, { narration: "x", character_moves: [{ name: "Borsalino", location: "egghead" }] }, "a");
  assert.deepEqual(captives(kept), ["Borsalino"]);
  const r = applyResult(s, { narration: "x", captives_released: ["Borsalino"], combat_start: { name: "Borsalino", power: 89 } }, "a");
  assert.deepEqual(captives(r), []);
  assert.equal(r.fates.Borsalino.status, "released");
  assert.equal(r.pendingCombat?.name, "Borsalino");
});

test("executing a captive kills them for good and empties the cell", async () => {
  const { captives, executeCaptive, whereOf, findCharacter } = await import("./state.js");
  const s = { ...newGame(randomCharacter()), fates: { Borsalino: { status: "captured", day: 3 } }, whereabouts: { Borsalino: "captured" } };
  const x = executeCaptive(s, "Borsalino");
  assert.deepEqual(captives(x), []);
  assert.equal(x.fates.Borsalino.status, "dead");
  assert.equal(whereOf(x, findCharacter("Borsalino")), "deceased");
  assert.equal(applyResult(x, { narration: "x", combat_start: { name: "Borsalino", power: 89 } }, "a").pendingCombat, undefined);
  // A fruit you have ready catches his power, and the original state is left untouched.
  const ready = { ...s, player: { ...s.player, items: ["Ordinary Fruit"] } };
  const y = executeCaptive(ready, "Borsalino");
  assert.ok(y.player.items.some((i) => /^Devil Fruit: Pika Pika/.test(i)), y.player.items.join());
  assert.deepEqual(ready.player.items, ["Ordinary Fruit"]);
});

test("a captive who joined the crew isn't a prisoner; God's Knights die only to Conqueror's Haki", async () => {
  const { captives } = await import("./state.js");
  const { startCombat, fateChance, decideFate } = await import("./combat.js");
  const s = { ...newGame(randomCharacter()), fates: { "Nico Robin": { status: "captured", day: 3 } } };
  const joined = { ...s, crew: [{ name: "Nico Robin", role: "Archaeologist" }] };
  assert.deepEqual(captives(joined), []);
  assert.equal(migrate(joined).fates["Nico Robin"].status, "released");

  const won = (st) => ({ ...st, combat: { ...startCombat(st, { name: "Saint Shepherd Sommers", power: 82 }).combat, over: "won" } });
  const plain = won(s);
  assert.equal(fateChance(plain, "kill"), 0);
  assert.ok(fateChance(plain, "capture") > 0, "still beatable and capturable");
  assert.equal(decideFate(plain, "kill", () => 0).combat.fate.status, "knocked out", "a kill attempt leaves him beaten, not escaped");
  const king = won({ ...s, player: { ...s.player, haki: { ...s.player.haki, conqueror: 1 } } });
  assert.ok(fateChance(king, "kill") > 0);
  assert.ok(fateChance(won({ ...s, player: { ...s.player, haki: { ...s.player.haki, conqueror: 1 } } }), "kill", 82, "Crocodile") > 0);
  assert.ok(fateChance(plain, "kill", 40, "Crocodile") > 0, "only Knights are protected");
});

test("Conqueror's: hidden birthright found by hard training or near death; creation options remove the luck", async () => {
  const { stirConqueror, crewStats } = await import("./state.js");
  const { startCombat, combatRound } = await import("./combat.js");
  // Creation options.
  const born = newGame({ ...randomCharacter(), bornConqueror: true, twoFruits: true });
  assert.ok(born.player.haki.conqueror >= 1 && born.player.kingly && born.player.multiFruit && born.player.bodyKnown);
  // Hard training reveals it: born with it → awakens; not → told so, once.
  const m = { haki: { armament: 3, observation: 2, conqueror: 0 }, kingly: true };
  assert.match(stirConqueror(m, "Usopp"), /awakened/);
  assert.equal(m.haki.conqueror, 1);
  const n = { haki: { armament: 3, observation: 2, conqueror: 0 }, kingly: false };
  assert.match(stirConqueror(n, "Nami"), /weren't born/);
  assert.equal(stirConqueror(n, "Nami"), "", "only finds out once");
  assert.equal(stirConqueror({ haki: { armament: 1, observation: 1, conqueror: 0 }, kingly: true }), "", "not trained hard enough yet");
  assert.equal(typeof crewStats(born, "Usopp").kingly, "boolean");
  // The story can't awaken it in someone not born with it.
  const plain = { ...newGame(randomCharacter()), player: { ...newGame(randomCharacter()).player, kingly: false, kingSeen: false } };
  const r = applyResult(plain, { narration: "x", haki_changes: { conqueror: 1 } }, "a");
  assert.equal(r.player.haki.conqueror, 0);
  assert.ok(r.player.kingSeen);
  const k = applyResult({ ...plain, player: { ...plain.player, kingly: true } }, { narration: "x", haki_changes: { conqueror: 1 } }, "a");
  assert.equal(k.player.haki.conqueror, 1);
  // Near death in a fight awakens it.
  const f = startCombat({ ...plain, player: { ...plain.player, kingly: true } }, { name: "Some Thug", power: 1 });
  const low = Math.round(f.player.maxHp * 0.2);
  assert.equal(combatRound({ ...f, player: { ...f.player, hp: low } }, "defend", () => 0.5).player.haki.conqueror, 1);
  assert.equal(combatRound({ ...f, player: { ...f.player, hp: low, kingly: false } }, "defend", () => 0.5).player.haki.conqueror, 0);
});

test("portrait kit: each body only gets its own hairstyles, old looks map to the nearest, tints keep shading", async () => {
  const { KIT, kitHairFor, hairRamp, hairLevel, retint, KIT_TO_SPRITE } = await import("./portraitKit.js");
  const { cleanLook } = await import("./sprites.js");
  assert.equal(kitHairFor({ kitHair: "spiky" }, "Male"), "spiky");
  assert.equal(kitHairFor({ kitHair: "spiky" }, "Female"), "wavy", "a male style on a female body falls back");
  assert.equal(kitHairFor({ hair: "twin" }, "Female"), "twin");
  assert.equal(kitHairFor({ hair: "tuft" }, "Male"), "flat", "old tuft saves get a style");
  assert.equal(kitHairFor(undefined, "Nonbinary"), KIT.male[0][0]);
  for (const [id] of [...KIT.male, ...KIT.female]) assert.ok(KIT_TO_SPRITE[id], id);
  assert.equal(cleanLook({ kitHair: "rm -rf" }), undefined);
  assert.deepEqual(cleanLook({ kitHair: "afro", hair: "tuft" }), { kitHair: "afro" }, "tuft is gone from the sprite list");
  const ramp = hairRamp("#1a1a1a");
  const lum = ([r, g, b]) => r + g + b;
  assert.ok(ramp.every((c, i) => i === 0 || lum(c) > lum(ramp[i - 1])), "five steps, dark to light, even for black hair");
  assert.equal(hairLevel(0x8c), 2); assert.equal(hairLevel(0x16), 0);
  assert.deepEqual(retint([100, 50, 25], [200, 100, 50], [100, 100, 100]), [50, 50, 50], "shading ratio kept");
});

test("portrait kit: outfits per body, every look hat has a portrait version, wrong picks fall back", async () => {
  const { KIT_OUTFITS, KIT_HATS, HAT_COVERS, kitOutfitFor, hatId, hatOffset } = await import("./portraitKit.js");
  const { LOOK, cleanLook } = await import("./sprites.js");
  assert.equal(kitOutfitFor({ kitTop: "hoodie" }, "Male"), "hoodie");
  assert.equal(kitOutfitFor({ kitTop: "hoodie" }, "Female"), "base", "a male outfit on a female body falls back to her base top");
  assert.equal(kitOutfitFor(undefined, "Female"), "base");
  for (const [, id] of LOOK.hat) if (id) assert.ok(KIT_HATS.includes(id), `hat ${id} has a portrait version`);
  assert.equal(hatId(["bandana", "#c99a5b"]), "bandana"); assert.equal(hatId(""), null); assert.equal(hatId("nonsense"), null);
  for (const h of HAT_COVERS) assert.ok(KIT_HATS.includes(h));
  assert.equal(hatOffset("female"), -4); assert.equal(hatOffset("male"), 0);
  assert.deepEqual(cleanLook({ kitTop: "kimono", hat: "straw" }), { kitTop: "kimono", hat: "straw" });
  assert.equal(cleanLook({ kitTop: "<script>" }), undefined);
  assert.equal(KIT_OUTFITS.male.length + KIT_OUTFITS.female.length, 8);
});

test("portrait kit: nonbinary characters choose their face, which sets their hair and outfit lists", async () => {
  const { kitBody, kitHairFor, kitOutfitFor } = await import("./portraitKit.js");
  const { cleanLook } = await import("./sprites.js");
  assert.equal(kitBody("Nonbinary", undefined), "male");
  assert.equal(kitBody("Nonbinary", { body: "female" }), "female");
  assert.equal(kitBody("Male", { body: "female" }), "male", "only nonbinary characters choose");
  assert.equal(kitHairFor({ body: "female", kitHair: "twin" }, "Nonbinary"), "twin");
  assert.equal(kitOutfitFor({ body: "female", kitTop: "kimono" }, "Nonbinary"), "kimono");
  assert.equal(kitHairFor({ body: "male", kitHair: "twin" }, "Nonbinary"), "flat");
  assert.deepEqual(cleanLook({ body: "female" }), { body: "female" });
  assert.equal(cleanLook({ body: "robot" }), undefined);
});

test("captives: ransom pays and releases; freeing releases; typed ransoms and the AI's releases take too", async () => {
  const { captives, ransomCaptive, freeCaptive, ransomFor } = await import("./state.js");
  const s = { ...newGame(randomCharacter()), fates: { Borsalino: { status: "captured", day: 3 }, Crocodile: { status: "captured", day: 3 } }, whereabouts: { Borsalino: "captured", Crocodile: "captured" } };
  const { state: r, amount } = ransomCaptive(s, "Borsalino");
  assert.equal(amount, ransomFor(s, "Borsalino"));
  assert.ok(amount > 0);
  assert.equal(r.player.berries, s.player.berries + amount);
  assert.deepEqual(captives(r), ["Crocodile"]);
  assert.notEqual(r.whereabouts.Borsalino, "captured", "back where the story puts them");
  assert.deepEqual(captives(freeCaptive(s, "Crocodile")), ["Borsalino"]);
  // Typed in the box, with the AI forgetting to say so: still released.
  const typed = applyResult(s, { narration: "The Marines hand over the chest of gold.", berries_change: 50000000 }, "I ransom Borsalino back to the World Government.");
  assert.deepEqual(captives(typed), ["Crocodile"]);
  // Released by the story, by name.
  assert.deepEqual(captives(applyResult(s, { narration: "x", captives_released: ["Crocodile", "Nobody"] }, "a")), ["Borsalino"]);
  // Talking about a captive without letting them go keeps them.
  assert.equal(captives(applyResult(s, { narration: "x" }, "I interrogate Crocodile.")).length, 2);
});

test("allies on the island fight beside you and can take duels", async () => {
  const { startCombat, alliesHere } = await import("./combat.js");
  const s = { ...newGame(randomCharacter()), location: "dressrosa", allies: ["Monkey D. Luffy", "Nobody Real"], present: ["Monkey D. Luffy"], whereabouts: { "Monkey D. Luffy": "dressrosa" } };
  assert.deepEqual(alliesHere(s, ["Doflamingo"]).map((a) => a.name), ["Monkey D. Luffy"]);
  const fight = startCombat(s, { name: "Donquixote Doflamingo", power: 80 }, "headon", () => 0.5).combat;
  assert.ok(fight.squad.some((m) => m.name === "Monkey D. Luffy" && m.ally), "fights beside you");
  const duel = startCombat(s, { name: "Donquixote Doflamingo", power: 80, others: [{ name: "Trebol", power: 60 }], duels: { Trebol: "Monkey D. Luffy" } }, "headon", () => 0.01).combat;
  assert.deepEqual(duel.duels.map((d) => [d.crew, d.foe, d.ally]), [["Monkey D. Luffy", "Trebol", true]]);
  assert.ok(!duel.squad.some((m) => m.name === "Monkey D. Luffy"), "busy with the duel");
  const away = { ...s, present: [], whereabouts: { "Monkey D. Luffy": "wano" } };
  assert.deepEqual(alliesHere(away, []), [], "allies elsewhere can't help");
});

test("devil fruit passives: every fruit has one; rubber shrugs off lightning, fire burns, Logia bodies let weak hits through", async () => {
  const { CANON_FRUITS, RANDOM_FRUITS } = await import("./data/world.js");
  const { FRUIT_PASSIVES } = await import("./data/fruitPassives.js");
  const { fruitPassive, fruitKey, startCombat, combatRound, enemyProfile } = await import("./combat.js");
  const { fruitId } = await import("./state.js");
  for (const [f] of CANON_FRUITS) assert.ok(FRUIT_PASSIVES[f]?.desc && FRUIT_PASSIVES[f].fx, `canon ${f}`);
  for (const f of RANDOM_FRUITS) { const id = fruitKey(fruitId(f)); assert.ok(FRUIT_PASSIVES[id] || CANON_FRUITS.some(([c]) => c === id), `made-up ${f}`); }
  const base = newGame({ ...randomCharacter(), fruit: "" });
  assert.equal(enemyProfile(base, "Enel").dmgType, "lightning");
  assert.equal(enemyProfile(base, "Roronoa Zoro").dmgType, "slash");
  // Rubber vs Enel: his hits can't hurt you.
  const rubber = { ...base, player: { ...base.player, fruit: "Gomu Gomu no Mi", hp: 100, maxHp: 100 } };
  let f = startCombat(rubber, { name: "Enel", power: 70 });
  f = combatRound({ ...f, combat: { ...f.combat, intent: "attack" } }, "defend", () => 0.97);
  assert.equal(f.player.hp >= 100 || /immune to lightning/.test(f.combat.log.join(" ")), true, f.combat.log.join(" | "));
  assert.equal(fruitPassive(rubber.player).resist.lightning, 0);
  // Fire: a burn ticks on the foe.
  const fire = { ...base, player: { ...base.player, fruit: "Mera Mera no Mi" } };
  let g = startCombat(fire, { name: "Some Thug", power: 10 });
  g = { ...g, combat: { ...g.combat, oppHp: 9999, oppMaxHp: 9999 } }; // never dies to the first hit
  let i = 0;
  g = combatRound(g, "strike", () => (i++ === 0 ? 0.97 : 0.1)); // a natural 20 lands, then the burn's chance comes up
  assert.match(g.combat.log.join(" "), /is burning!/);
  // Two fruits combine (immunities win).
  const both = fruitPassive({ fruit: "Doru Doru no Mi", extraFruits: ["Mera Mera no Mi"] });
  assert.equal(both.resist.fire, 0);
  assert.equal(both.intangible, true);
});

test("rubber can hit Enel's lightning body without Haki; magma hits fire; darkness hits any Logia", async () => {
  const { startCombat, combatRound } = await import("./combat.js");
  const base = newGame({ ...randomCharacter(), fruit: "" });
  const hits = (fruit, foe) => { const s = { ...base, player: { ...base.player, fruit, haki: { armament: 0, observation: 0, conqueror: 0 } } }; let i = 0; const r = combatRound(startCombat(s, { name: foe, power: 40 }), "strike", () => (i++ === 0 ? 0.97 : 0.5)); return !/passes straight through .*Logia body!/.test(r.combat.log.join(" ")); };
  assert.ok(hits("Gomu Gomu no Mi", "Enel"));
  assert.ok(!hits("", "Enel"), "no Haki, no rubber: passes through");
  assert.ok(hits("Magu Magu no Mi", "Portgas D. Ace"));
  assert.ok(hits("Yami Yami no Mi", "Smoker"));
});

test("training several Hakis together: all grow, each slower; body training turns days into XP and levels", async () => {
  const { trainHakiDays, daysToTrial, trainBody, bodyDailyXp } = await import("./state.js");
  const s0 = newGame({ ...randomCharacter(), era: "present" });
  const s = { ...s0, player: { ...s0.player, level: 8, haki: { armament: 1, observation: 1, conqueror: 0 } } };
  const solo = trainHakiDays(s, "armament", 5).state.training.armament;
  const both = trainHakiDays(s, ["armament", "observation"], 5).state;
  assert.ok(both.training.armament > 0 && both.training.observation > 0, "both grow");
  assert.ok(both.training.armament < solo, "each grows slower than alone");
  assert.ok(daysToTrial(s, ["armament", "observation"]) > daysToTrial(s, "armament"), "together takes more days");
  assert.equal(both.day, s.day + 5);
  const ready = trainHakiDays(s, ["armament", "observation"], daysToTrial(s, ["armament", "observation"])).state;
  assert.ok(ready.hakiTrial, "a trial opens");
  assert.throws(() => trainHakiDays(s, [], 3), /Pick a Haki/);
  // Body training: XP by the day, levels up (in the New World, so the training ceiling doesn't stop it).
  const b = trainBody({ ...s, location: "wano" }, 12);
  assert.equal(b.state.day, s.day + 12);
  assert.ok(b.state.player.level > s.player.level || b.state.player.xp > s.player.xp);
  assert.match(b.summary, /\+\d+ XP/);
  assert.equal(bodyDailyXp(s), 8 * 8);
});

test("wanted posters come at most every two weeks and take a week (or a newspaper) to be known; fruits have tiers", async () => {
  const { BOUNTY_GAP } = await import("./state.js");
  const { fruitTier } = await import("./data/fruitPassives.js");
  let s = migrate(newGame({ ...randomCharacter(), name: "Cap" }));
  s.allegiance.faction = "independent";
  s = applyResult(s, { narration: "x", bounty: 30000000 }, "a");
  assert.equal(s.player.bounty, 30000000, "the first poster comes right away");
  assert.ok(s.bountyNews, "but the world doesn't know it yet");
  s = applyResult(s, { narration: "x", bounty: 80000000, day_advance: 2 }, "b");
  assert.equal(s.player.bounty, 30000000, "no new poster two days later");
  assert.equal(s.bountyPending.to, 80000000, "the raise waits for the next one");
  s = applyResult(s, { narration: "x" }, "I read the newspaper");
  assert.equal(s.bountyNews, null, "reading the paper means you've seen it");
  s = applyResult(s, { narration: "x", day_advance: BOUNTY_GAP }, "c");
  assert.equal(s.player.bounty, 80000000, "two weeks on, the new poster is out");
  assert.equal(s.bountyPending, null);
  assert.ok(s.bountyJump.to === 80000000 && s.bountyNews);
  s = applyResult(s, { narration: "x", day_advance: 7 }, "d");
  assert.equal(s.bountyNews, null, "a week later everyone knows");
  assert.equal(fruitTier("Gomu Gomu no Mi (Paramecia)"), "S+");
  assert.equal(fruitTier("Nomi Nomi no Mi"), "F");
  assert.equal(fruitTier("Some Invented no Mi"), "");
});

test("territory: beating an island's ruler claims it; protector, tribute and tyrant rule pay and behave differently", async () => {
  const { claimIsland, controlOf, runEmperorWeek, setRule, releaseIsland, territories, tributeOf } = await import("./state.js");
  let s = migrate(newGame({ ...randomCharacter(), affiliation: "Rookie Pirate (own crew)" }));
  s.location = "thriller";
  assert.equal(claimIsland(s, "Some Nobody"), "", "a random thug doesn't hand you the island");
  s.arc = { villain: "Hogback", location: "thriller" };
  assert.ok(claimIsland(s, "Hogback"), "beating the island's villain liberates it");
  assert.equal(controlOf(s, "thriller"), "own");
  s.location = "marineford";
  s.arc = { villain: "Sengoku", location: "marineford" };
  assert.equal(claimIsland(s, "Sengoku"), "", "Government islands don't fall this way");
  s.control = { dawn: "own", syrup: "own", shells: "own" };
  s = setRule(setRule(s, "dawn", "protect"), "syrup", "tyrant");
  assert.deepEqual(["dawn", "syrup", "shells"].map((l) => tributeOf(s, l)), [1e6, 15e6, 5e6]);
  const before = s.player.berries;
  runEmperorWeek(s, () => 0.99);
  assert.equal(s.player.berries - before, 21e6);
  const revolt = runEmperorWeek(s, () => 0.05);
  assert.equal(controlOf(s, "syrup"), "revolutionary", "tyranny breeds revolt");
  assert.match(revolt.hints.join(" "), /REVOLT/);
  assert.equal(controlOf(s, "dawn"), "own", "the protected island stays loyal");
  s = releaseIsland(s, "shells");
  assert.deepEqual(territories(s), ["dawn"]);
});

test("fights: guards block heavy moves but break under light ones, heavy hits interrupt charges, repeats get read; reading the foe beats spamming", async () => {
  const { startCombat, combatRound, knownTechniques } = await import("./combat.js");
  const { fight } = await import("./fightsim.js");
  const base = newGame({ ...randomCharacter(), fruit: "", style: "brawler" });
  const s = { ...base, player: { ...base.player, level: 8 } };
  const heavy = knownTechniques(s).find((t) => t.uses < 99);
  const at = (intent) => { const c = startCombat(s, { name: "Foe", power: 30 }); return { ...c, combat: { ...c.combat, intent } }; };
  const hit = () => 0.9; // every roll lands
  const blocked = combatRound(at("guard"), `tech:${heavy.name}`, hit);
  assert.match(blocked.combat.log.join(" "), /BLOCK it and counter/);
  const broke = combatRound(at("guard"), "strike", hit);
  assert.match(broke.combat.log.join(" "), /GUARD BROKEN/);
  assert.equal(broke.combat.open, 1, "a broken guard leaves an opening");
  const cut = combatRound(at("charge"), `tech:${heavy.name}`, hit);
  assert.match(cut.combat.log.join(" "), /fizzles/);
  assert.notEqual(cut.combat.intent, "unleash", "an interrupted charge isn't released");
  let r = at("attack");
  for (let i = 0; i < 2; i++) r = combatRound({ ...r, combat: { ...r.combat, intent: "attack" } }, "strike", hit);
  assert.equal(r.combat.intent, "read", "the same move twice gets read");
  assert.match(combatRound(r, "strike", hit).combat.log.join(" "), /saw Strike coming/);
  // Balance: against a foe 15 power stronger, reading their intent wins far more often than spamming.
  const rate = (p) => { let w = 0; for (let i = 1; i <= 150; i++) w += fight(p, 15, i).won; return w / 150; };
  assert.ok(rate("react") - rate("spamDefend") >= 0.15, `${rate("react")} vs ${rate("spamDefend")}`);
});

test("every Haki at 100 is ready: a missed trial comes back on load, and two are one combined, slightly harder trial", async () => {
  const { startTrial, combatRound } = await import("./combat.js");
  const { migrate } = await import("./state.js");
  const g = newGame({ ...randomCharacter(), fruit: "", difficulty: "legendary" });
  const base = { ...g, player: { ...g.player, level: 8, haki: { armament: 1, observation: 1, conqueror: 0 } }, training: { ...g.training, armament: 100, observation: 100 }, hakiTrial: null };
  const loaded = migrate(structuredClone(base));
  assert.deepEqual(loaded.hakiTrial, ["armament", "observation"], "stuck at 100 with no trial: it comes back");
  const one = startTrial({ ...loaded, hakiTrial: ["armament"] });
  const both = startTrial(loaded);
  assert.deepEqual(both.combat.trial, ["armament", "observation"]);
  assert.equal(both.combat.oppPower - one.combat.oppPower, 4, "a bit harder, not much");
  const won = combatRound({ ...both, combat: { ...both.combat, oppHp: 1 } }, "strike", () => 0.99);
  assert.equal(won.player.haki.armament, 2);
  assert.equal(won.player.haki.observation, 2);
  assert.equal(won.hakiTrial, null);
});

test("pixel sprites: taller, less chibi bodies; each portrait outfit gets its own pixel version", async () => {
  const { drawSprite, playerRecipe, SPRITE_W, SPRITE_H } = await import("./sprites.js");
  const { KIT_OUTFITS } = await import("./portraitKit.js");
  assert.ok(SPRITE_H >= SPRITE_W * 1.35, `sprite ${SPRITE_W}x${SPRITE_H}`);
  for (const [body, list] of Object.entries(KIT_OUTFITS)) {
    const gender = body === "female" ? "Female" : "Male";
    const torsos = list.map(([kitTop]) => JSON.stringify(drawSprite(playerRecipe({ name: "Stelle", gender, look: { kitTop, top: "#2b4a8b" } })).slice(24, 40)));
    assert.equal(new Set(torsos).size, list.length, `${body} outfits all look alike in pixels`);
  }
});

test("pixel sprites: every mood is drawn differently and every cast mood names a real sprite", async () => {
  const { CAST_MOODS, RECIPES, drawSprite } = await import("./sprites.js");
  for (const n of Object.values(CAST_MOODS).flat()) assert.ok(RECIPES[n], `no sprite for ${n}`);
  const plain = { top: "#2b4a8b", pants: "#2b2b3a", hair: ["slick", "#1a1a1a"] };
  const faces = [undefined, ...Object.keys(CAST_MOODS)].map((mood) => JSON.stringify(drawSprite({ ...plain, mood }).slice(12, 24)));
  assert.equal(new Set(faces).size, faces.length);
});

test("fruit codex: series, film and anime-only fruits all have a page with a power, a user and a battle passive", async () => {
  const { FRUIT_BOOK, fruitId } = await import("./state.js");
  const { FRUIT_PASSIVES } = await import("./data/fruitPassives.js");
  for (const name of ["Supa Supa no Mi", "Baku Baku no Mi", "Fuwa Fuwa no Mi", "Uta Uta no Mi", "Ryu Ryu no Mi, Model: Brachiosaurus"]) {
    const f = FRUIT_BOOK.find((b) => b.id === fruitId(name));
    assert.ok(f?.power && f.owner && FRUIT_PASSIVES[f.id]?.desc, name);
  }
  assert.equal(fruitId("Supa Supa no Mi (blade body)"), "Supa Supa no Mi");
});

test("fights: crewmates pull their weight — real damage, signature moves with their fruit, and a doctor who heals", async () => {
  const { startCombat, combatRound } = await import("./combat.js");
  const s = { ...newGame({ ...randomCharacter(), race: "human", affiliation: "Pirate", era: "present" }), location: "dawn" };
  s.crew = [{ name: "Nico Robin", role: "Archaeologist", power: 60, loyalty: 80, morale: 80 }, { name: "Tony Tony Chopper", role: "Doctor", power: 40, loyalty: 80, morale: 80 }];
  let c = startCombat(s, { name: "Morgan", power: 40 }, "headon", () => 0.5);
  c.player.hp = Math.round(c.player.maxHp / 3);
  const hp = c.player.hp;
  const log = [];
  for (let i = 0; i < 3 && !c.combat.over; i++) { c = combatRound(c, "defend", () => 0.5); log.push(...c.combat.log); }
  const robin = log.filter((l) => /^Nico Robin .* for (\d+)!/.test(l)).map((l) => Number(l.match(/for (\d+)!/)[1]));
  assert.ok(robin.length && Math.max(...robin) >= 30, `Robin's hits: ${robin}`);
  assert.ok(log.some((l) => /Nico Robin unleashes/.test(l)), "a signature move every third round");
  assert.ok(log.some((l) => /Chopper patches you up/.test(l)) && c.player.hp > hp - 40, "the doctor heals");
});

test("dying foes: you can ignore the prompt (they still die at day's end) or end them now, catching their fruit", async () => {
  const { ignoreDying, endDying, dyingList } = await import("./state.js");
  const s = newGame({ ...randomCharacter(), era: "present", fruit: "" });
  s.player.items.push("Apple");
  s.fates.Crocodile = { status: "dying", day: s.day, until: s.day + 1, killed: true, location: s.location, power: 80 };
  const quiet = ignoreDying(s, "Crocodile");
  assert.equal(dyingList(quiet).filter((d) => !d.ignored).length, 0, "the prompt goes away");
  assert.equal(quiet.fates.Crocodile.status, "dying", "ignoring doesn't kill or save them");
  const { state: done, summary } = endDying(s, "Crocodile");
  assert.equal(done.fates.Crocodile.status, "dead");
  assert.equal(done.whereabouts.Crocodile, "deceased");
  assert.ok(done.player.items.includes("Devil Fruit: Suna Suna no Mi"), `fruit claimed: ${done.player.items}`);
  assert.match(summary, /Crocodile/);
  s.crew.push({ name: "Usopp", role: "Sniper", loyalty: 50, morale: 50 });
  s.fates.Usopp = { status: "dying", day: s.day, until: s.day + 1 };
  assert.throws(() => endDying(s, "Usopp"), /crew/);
});

test("the Government keeps its secrets out of the newspaper", () => {
  let s = migrate(newGame({ ...randomCharacter(), name: "Cap" }));
  const news = s.news.length;
  s = applyResult(s, {
    narration: "x",
    news: ["Straw Hats seen near Sabaody", "Pirate storms Pangaea Castle and sees Imu on the Empty Throne"],
    deeds: [{ text: "Saw Imu in Mary Geoise", kind: "other", targets: [], notoriety: 3 }, { text: "Beat a Marine captain", kind: "defeated", targets: [], notoriety: 2 }],
  }, "a");
  assert.deepEqual(s.news.slice(news).map((n) => n.text), ["Straw Hats seen near Sabaody"]);
  assert.equal(s.deeds.find((d) => d.text.includes("Imu")).notoriety, 1, "a rumor at most");
  assert.equal(s.deeds.find((d) => d.text.includes("Marine")).notoriety, 2, "ordinary deeds still make the paper");
});

test("ship-to-ship battles damage both hulls and can sink the enemy ship", async () => {
  const { startCombat } = await import("./combat.js");
  let s = migrate(newGame({ ...randomCharacter(), name: "Cap" }));
  s.ship = { ...s.ship, type: "brig", hull: 260, maxHull: 260, upgrades: ["cannons"] };
  const hi = () => 0.99;
  const won = startCombat(s, { name: "Marine Captain", power: 30, atSea: true }, "broadside", hi);
  assert.ok(won.combat.sunk, won.combat.log.join(" | "));
  assert.ok(won.ship.hull < 260, "their guns hit back");
  assert.equal(won.combat.oppHp, Math.round(won.combat.oppMaxHp * 0.6));
  const row = { ...s, ship: { ...s.ship, type: "rowboat", hull: 40, maxHull: 40, upgrades: [] } };
  const lost = startCombat(row, { name: "Marine Captain", power: 60, atSea: true }, "broadside", hi);
  assert.ok(!lost.combat.sunk && lost.ship.hull === 0, "a rowboat can't outgun a warship");
  // No ship to shoot at a Sea King, and none on land: the plan falls back to head-on.
  assert.equal(startCombat(s, { name: "Sea King", power: 30, atSea: true }, "broadside", hi).ship.hull, 260);
  assert.equal(startCombat(s, { name: "Marine Captain", power: 30 }, "broadside", hi).ship.hull, 260);
});

test("declaring war calls the whole fleet; fleet battles sink Marine ships and cost men", async () => {
  const { declareWar, fleetBattle, canDeclareWar, marineHQ } = await import("./state.js");
  let s = migrate(newGame({ ...randomCharacter(), name: "Cap" }));
  s.allegiance.faction = "independent";
  assert.equal(canDeclareWar(s), false, "no fleet, no war");
  s.fleet = [{ id: "a", name: "Alpha Pirates", from: "X", leader: "X", size: 50, power: 40, order: "raid" }, { id: "b", name: "Beta Pirates", from: "Y", leader: "Y", size: 1, power: 20, order: "standby" }];
  const { state: w } = declareWar(s);
  assert.ok(w.fleet.every((u) => u.order === "war"));
  assert.equal(w.bigEvent.location, marineHQ(w));
  assert.equal(w.bigEvent.marineShips, 10 + 2 * 3); // 50 men sail 2 ships, 1 man still 1
  assert.throws(() => declareWar(w), /can't/, "once a game");
  assert.throws(() => fleetBattle(w), /no war/, "not before it begins");
  const at = { ...w, location: w.bigEvent.location, bigEvent: { ...w.bigEvent, phase: "active" } };
  const { state: b, summary } = fleetBattle(at, () => 0.99);
  assert.ok(b.bigEvent.marineShips < 16 && b.ship.hull < at.ship.hull, summary);
  assert.ok(b.fleet.find((u) => u.id === "a").size < 50);
  assert.ok(!b.fleet.some((u) => u.id === "b"), "a tiny unit is wiped out");
  assert.throws(() => fleetBattle(b), /already fought today/);
});

test("beating an Emperor brings their crew and every crew sworn under them", async () => {
  const { claimSeats, emperorGuard, intimidateCrew, takeCrew } = await import("./state.js");
  const s = migrate(newGame({ ...randomCharacter(), name: "Cap", era: "romance" }));
  s.allegiance.faction = "independent";
  assert.ok(s.seats.emperor.includes("Kaido"), s.seats.emperor.join());
  s.fates["X Drake"] = { status: "dead", day: 1 }; // a dead captain's crew doesn't come
  s.beatenFoes = [...(s.beatenFoes || []), ...emperorGuard(s, "Kaido")];
  claimSeats(s, "Kaido");
  assert.ok(s.seats.emperor.includes("Cap"));
  assert.deepEqual(s.fleet.map((u) => u.name), ["Beasts Pirates", "Hawkins Pirates", "On Air Pirates"]);
  assert.deepEqual(takeCrew(s, "Kaido"), [], "only once");
  // The take-over button does the same for a beaten captain.
  const t = migrate(newGame({ ...randomCharacter(), name: "Cap", era: "romance" }));
  t.allegiance.faction = "independent";
  t.fates["Charlotte Linlin"] = { status: "knocked out", day: 1 };
  const u = intimidateCrew(t, "Charlotte Linlin");
  assert.deepEqual(u.fleet.map((x) => x.name), ["Big Mom Pirates", "Fire Tank Pirates"]);
});

test("enough islands and strength make you an Emperor; allies sail to war", async () => {
  const { emperorDue, crownEmperor, EMPEROR_ISLANDS, declareWar, fleetBattle, warShips } = await import("./state.js");
  const s = migrate(newGame({ ...randomCharacter(), name: "Cap" }));
  s.allegiance.faction = "independent";
  const isles = Object.keys(LOCATIONS).filter((l) => !["maryGeoise", "laughtale"].includes(l)).slice(0, EMPEROR_ISLANDS);
  for (const l of isles) s.control[l] = "own";
  s.player.level = 1;
  assert.equal(emperorDue(s), false, "too weak");
  s.player.stats = Object.fromEntries(STAT_KEYS.map((k) => [k, 30])); s.player.level = 50;
  s.player.haki = { armament: 10, observation: 10, conqueror: 10 };
  assert.ok(powerOf(s.player) >= 80, `power ${powerOf(s.player)}`);
  assert.ok(emperorDue(s));
  const n = s.seats.emperor.length;
  assert.match(crownEmperor(s), /NEW EMPEROR/);
  assert.equal(s.seats.emperor.length, n + 1);
  assert.equal(emperorDue(s), false, "once");
  // Allies with a crew come to war.
  s.fleet = [{ id: "a", name: "Alpha", from: "X", leader: "X", size: 50, power: 40, order: "standby" }];
  s.allies = ["Jinbe", "Somebody Unknown"];
  const alone = warShips({ ...s, allies: [] });
  const { state: w, summary } = declareWar(s);
  assert.ok(warShips(w) > alone, "Jinbe's Sun Pirates add ships");
  assert.match(summary, /Jinbe's Sun Pirates/);
  const at = { ...w, location: w.bigEvent.location, bigEvent: { ...w.bigEvent, phase: "active" } };
  assert.match(fleetBattle(at, () => 0.5).summary, /with my allies Jinbe's Sun Pirates/);
});

test("a crew in your fleet makes its officers your subordinates, spared ones included", async () => {
  const { intimidateCrew, fleetOfficers, subordinateOf, crewOf } = await import("./state.js");
  const { alliesHere } = await import("./combat.js");
  let s = migrate(newGame({ ...randomCharacter(), name: "Cap", era: "romance" }));
  s.allegiance.faction = "independent";
  s.fates["Charlotte Linlin"] = { status: "knocked out", day: 1 };
  s.fates["Charlotte Katakuri"] = { status: "knocked out", day: 1 }; // spared
  s.fates["Charlotte Cracker"] = { status: "dead", day: 1 };
  s = intimidateCrew(s, "Charlotte Linlin");
  const mom = s.fleet.find((u) => u.name === "Big Mom Pirates");
  const officers = fleetOfficers(s, mom);
  assert.ok(officers.includes("Charlotte Katakuri") && officers.includes("Charlotte Linlin"), officers.join());
  assert.ok(!officers.includes("Charlotte Cracker"), "the dead serve no one");
  assert.equal(subordinateOf(s, "Charlotte Katakuri").name, "Big Mom Pirates");
  // The Fire Tank Pirates came too, but the Worst Generation isn't one crew: Bonney isn't yours.
  assert.equal(subordinateOf(s, "Jewelry Bonney"), undefined);
  assert.equal(subordinateOf(s, "Capone Bege")?.name, "Fire Tank Pirates", "but their own captain serves");
  // Katakuri on the island fights beside you, and won't line up against you.
  s.whereabouts["Charlotte Katakuri"] = s.location;
  assert.ok(alliesHere(s).some((a) => a.name === "Charlotte Katakuri"));
  assert.ok(!crewOf(s, "Charlotte Smoothie").some((c) => c.name === "Charlotte Katakuri"));
});

test("an Emperor's hierarchy: ranks to add, reorder and remove; crew and subordinates to place", async () => {
  const { addRank, removeRank, moveRank, assignRank, hierarchyOf, rankable, intimidateCrew, MAX_RANKS } = await import("./state.js");
  let s = migrate(newGame({ ...randomCharacter(), name: "Cap", era: "romance" }));
  s.allegiance.faction = "independent";
  s.crew = [{ name: "Roronoa Zoro", role: "Fighter" }];
  s.fates["Charlotte Linlin"] = { status: "knocked out", day: 1 };
  s = intimidateCrew(s, "Charlotte Linlin");
  assert.ok(rankable(s).includes("Roronoa Zoro") && rankable(s).includes("Charlotte Katakuri"));
  s = addRank(addRank(addRank(s, "All-Stars"), "Tobi Roppo"), "Headliners");
  assert.equal(addRank(s, "all-stars").hierarchy.length, 3, "no duplicate names");
  assert.equal(addRank(s, "   ").hierarchy.length, 3, "no blank names");
  const [stars, roppo, head] = s.hierarchy;
  s = assignRank(s, "Roronoa Zoro", stars.id);
  s = assignRank(s, "Charlotte Katakuri", roppo.id);
  s = assignRank(s, "Charlotte Katakuri", stars.id); // moving: one rank each
  assert.deepEqual(hierarchyOf(s).map((r) => r.members), [["Roronoa Zoro", "Charlotte Katakuri"], [], []]);
  assert.equal(assignRank(s, "Nobody Special", head.id), s, "only crew and subordinates");
  s = moveRank(s, head.id, -1);
  assert.deepEqual(s.hierarchy.map((r) => r.name), ["All-Stars", "Headliners", "Tobi Roppo"]);
  assert.equal(moveRank(s, stars.id, -1), s, "the top can't go higher");
  s = removeRank(s, roppo.id);
  s = addRank(s, "Gifters");
  assert.equal(new Set(s.hierarchy.map((r) => r.id)).size, s.hierarchy.length, "ids stay unique");
  // The fallen drop out of their rank.
  s.fates["Charlotte Katakuri"] = { status: "dead", day: 2 };
  assert.deepEqual(hierarchyOf(s)[0].members, ["Roronoa Zoro"]);
  for (let i = 0; i < 10; i++) s = addRank(s, `Rank ${i}`);
  assert.equal(s.hierarchy.length, MAX_RANKS);
});

test("you can name your crew and rename your ranks", async () => {
  const { renameCrew, addRank, renameRank } = await import("./state.js");
  let s = migrate(newGame({ ...randomCharacter(), name: "Cap" }));
  s = renameCrew(s, "  Storm Gull Pirates ");
  assert.equal(s.crewName, "Storm Gull Pirates");
  assert.throws(() => renameCrew(s, "none"), /name/);
  s = addRank(addRank(s, "All-Stars"), "Headliners");
  const [a, b] = s.hierarchy;
  s = renameRank(s, a.id, "Calamities");
  assert.deepEqual(s.hierarchy.map((r) => r.name), ["Calamities", "Headliners"]);
  assert.equal(renameRank(s, a.id, "headliners"), s, "names stay unique");
  assert.equal(renameRank(s, b.id, " "), s, "no blank names");
  assert.equal(renameRank(s, a.id, "CALAMITIES").hierarchy[0].name, "CALAMITIES", "a rank can recase its own name");
});

test("lovers: anyone with a romantic bond who's still alive", async () => {
  const { lovers } = await import("./state.js");
  const s = migrate(newGame({ ...randomCharacter(), name: "Cap" }));
  s.relations = {
    "Boa Hancock": { attitude: 90, note: "", bond: "romance" },
    "Nami": { attitude: 60, note: "", bond: "girlfriend" },
    "Roronoa Zoro": { attitude: 70, note: "", bond: "nakama" },
    "Vinsmoke Reiju": { attitude: 50, note: "", bond: "lover" },
    "Monet": { attitude: 40, note: "", bond: "" },
  };
  s.fates["Vinsmoke Reiju"] = { status: "dead", day: 1 };
  assert.deepEqual(lovers(s).map((l) => l.name), ["Boa Hancock", "Nami"]);
});

test("allying with a crew's leader allies the whole crew, whatever each member thinks", async () => {
  const { alliedCrews, allAllies, crewLed, crewOf } = await import("./state.js");
  const { alliesHere } = await import("./combat.js");
  const s = migrate(newGame({ ...randomCharacter(), name: "Cap", era: "romance" }));
  s.allies = ["Charlotte Linlin", "Charlotte Katakuri", "Capone Bege"];
  s.relations["Charlotte Smoothie"] = { attitude: -60, note: "Hates you", bond: "" };
  s.fates["Charlotte Cracker"] = { status: "dead", day: 1 };
  const crews = alliedCrews(s);
  assert.deepEqual(crews.map((x) => x.leader), ["Charlotte Linlin"], "Katakuri doesn't lead; the Worst Generation isn't a crew");
  assert.ok(allAllies(s).includes("Charlotte Smoothie"), "she dislikes you but follows her captain");
  assert.ok(!allAllies(s).includes("Charlotte Cracker"), "the dead aren't allies");
  assert.deepEqual(crewLed(s, "Charlotte Katakuri"), []);
  // Smoothie on the island fights beside you, and never lines up with a foe from her crew.
  s.whereabouts["Charlotte Smoothie"] = s.location;
  assert.ok(alliesHere(s).some((a) => a.name === "Charlotte Smoothie"));
  assert.ok(!crewOf(s, "Charlotte Oven").some((c) => c.name === "Charlotte Smoothie"));
});

test("rival crews show what became of each member; auto take-over takes a beaten boss's crew", async () => {
  const { crewStates, autoTakeOver, executeCaptive } = await import("./state.js");
  let s = newGame({ ...randomCharacter(), era: "present" });
  s.allegiance = { ...s.allegiance, faction: "own" };
  s.fates["Charlotte Katakuri"] = { status: "captured", day: 1 };
  s.fates["Charlotte Linlin"] = { status: "knocked out", day: 1 };
  s.fates["Charlotte Cracker"] = { status: "captured", day: 1 };
  s = executeCaptive(s, "Charlotte Cracker");
  const of = (st, n) => crewStates(st).find((c) => c.name === "Big Mom Pirates").members.find((m) => m.name === n)?.status;
  assert.equal(of(s, "Charlotte Katakuri"), "captive");
  assert.equal(of(s, "Charlotte Cracker"), "executed");
  assert.equal(of(s, "Charlotte Linlin"), "spared");
  assert.equal(of(s, "Charlotte Smoothie"), "active");
  assert.deepEqual(autoTakeOver(s, ["Charlotte Linlin"]), [], "off by default");
  s.autoTakeOver = true;
  assert.deepEqual(autoTakeOver(s, ["Charlotte Linlin"]), ["Charlotte Linlin"]);
  assert.ok(s.fleet.some((u) => u.name === "Big Mom Pirates"));
  assert.equal(of(s, "Charlotte Smoothie"), "subordinate");
  assert.equal(crewStates(s).find((c) => c.name === "Big Mom Pirates").inFleet, true);
});

test("a boss's side is their own crew: no East Blue bystanders, no captives", async () => {
  const { crewOf, intimidateCrew, subordinates } = await import("./state.js");
  let s = newGame({ ...randomCharacter(), era: "romance" });
  s.location = "baratie";
  assert.deepEqual(crewOf(s, "Don Krieg").map((o) => o.name), ["Gin"], "Gin fights for Krieg; Zeff, Patty and Sanji don't");
  s.allegiance = { ...s.allegiance, faction: "own" };
  s.fates.Kuro = { status: "knocked out", day: 1 };
  assert.deepEqual(intimidateCrew(s, "Kuro").fleet.map((u) => u.name), ["Black Cat Pirates"]);
  assert.deepEqual(subordinates(intimidateCrew(s, "Kuro")), ["Kuro"], "no East Blue villagers come with Kuro's crew");
  s = newGame({ ...randomCharacter(), era: "present" });
  const side = crewOf(s, "Charlotte Linlin").map((o) => o.name);
  if (side.length) {
    s.fates[side[0]] = { status: "captured", day: 1 };
    s.whereabouts[side[0]] = "captured";
    assert.ok(!crewOf(s, "Charlotte Linlin").some((o) => o.name === side[0]), "a captive stays in the hold");
  }
});

test("an Emperor who escapes your capture doesn't serve you; you can execute a subordinate", async () => {
  const { fleetOfficers, subordinates, executeSubordinate, claimSeats } = await import("./state.js");
  let s = newGame({ ...randomCharacter(), era: "present" });
  s.allegiance = { ...s.allegiance, faction: "own" };
  s.seats.emperor = s.seats.emperor.includes("Charlotte Linlin") ? s.seats.emperor : [...s.seats.emperor, "Charlotte Linlin"];
  for (const n of ["Charlotte Katakuri", "Charlotte Smoothie", "Charlotte Cracker", "Charlotte Perospero"]) s.fates[n] = { status: "dead", day: 1 };
  claimSeats(s, "Charlotte Linlin");
  const u = s.fleet.find((x) => x.name === "Big Mom Pirates");
  assert.ok(u, "the seat brings her crew");
  assert.ok(fleetOfficers(s, u).includes("Charlotte Linlin"));
  s.fates["Charlotte Linlin"] = { status: "escaped", day: 1 };
  assert.ok(!subordinates(s).includes("Charlotte Linlin"), "she got away: she answers to no one");
  const victim = fleetOfficers(s, u)[0];
  s.crew = [{ name: "Nami" }];
  s.fleet = s.fleet.map((x) => (x === u ? { ...x, leader: victim } : x));
  const t = executeSubordinate(s, victim);
  assert.equal(t.fates[victim].status, "dead");
  assert.ok(!subordinates(t).includes(victim));
  assert.equal(t.fleet.find((x) => x.name === "Big Mom Pirates").leader, "Nami");
});

test("a captain's crew is their real crew: no kingdom folk, other crews, spies or defectors", async () => {
  const { fleetOfficers, crewOf } = await import("./state.js");
  for (const era of ["romance", "present"]) {
    const s = newGame({ ...randomCharacter(), era });
    const officers = (n) => fleetOfficers(s, { from: n });
    assert.deepEqual(officers("Hody Jones"), ["Hody Jones"], "Neptune's family isn't Hody's crew");
    assert.ok(!officers("Arlong").includes("Nami"));
    assert.ok(!officers("Kaido").includes("Yamato"));
    assert.ok(!officers("Jinbe").includes("Monkey D. Luffy"), "the Sun Pirates aren't the Straw Hats");
    assert.ok(!officers("Buggy").includes("Dracule Mihawk"));
    assert.ok(!officers("Bartolomeo").includes("Kyros"));
    s.location = "fishman";
    assert.ok(!crewOf(s, "Neptune").some((o) => o.name === "Hody Jones"), "Hody doesn't fight for Neptune");
  }
});

test("a beaten Emperor's Road Poneglyph can be claimed once her crew is yours", async () => {
  const { canClaimPoneglyph, claimPoneglyph } = await import("./state.js");
  let s = newGame({ ...randomCharacter(), era: "present" });
  assert.equal(canClaimPoneglyph(s, "wholecake"), false);
  s.fleet = [{ id: "bm", name: "Big Mom Pirates", from: "Charlotte Linlin", leader: "Charlotte Linlin", size: 500, power: 60, order: "standby" }];
  assert.equal(canClaimPoneglyph(s, "wholecake"), true);
  assert.equal(canClaimPoneglyph(s, "onigashima"), false, "Kaido's is still his");
  s.player.poneglyphReader = false; s.player.voice = false; s.crew = [];
  const t = claimPoneglyph(s, "wholecake").state;
  assert.equal(t.poneglyphRubbings.wholecake, true, "no reader: a rubbing");
  assert.equal(canClaimPoneglyph(t, "wholecake"), false);
  s.player.poneglyphReader = true;
  assert.equal(claimPoneglyph(s, "wholecake").state.poneglyphs.wholecake, true);
  assert.equal(canClaimPoneglyph({ ...s, control: { ...s.control, zou: "own" } }, "zou"), true, "hold the island and it's yours");
});

test("auto-rank fills the hierarchy like a pyramid by power, time served or loyalty; one rank each", async () => {
  const { addRank, autoHierarchy, hierarchyOf, assignRank } = await import("./state.js");
  let s = newGame({ ...randomCharacter(), era: "present" });
  s.crew = [
    { name: "Ann", power: 30, loyalty: 90, joined: 1 }, { name: "Bo", power: 80, loyalty: 10, joined: 9 },
    { name: "Cy", power: 50, loyalty: 50, joined: 4 }, { name: "Di", power: 20, loyalty: 70, joined: 6 },
  ];
  s = addRank(addRank(s, "Top"), "Rest");
  const by = (k) => hierarchyOf(autoHierarchy(s, k)).map((r) => r.members);
  assert.deepEqual(by("power"), [["Bo"], ["Cy", "Ann", "Di"]]);
  assert.deepEqual(by("time"), [["Ann"], ["Cy", "Di", "Bo"]]);
  assert.deepEqual(by("loyalty")[0], ["Ann"]);
  let t = assignRank(s, "Ann", s.hierarchy[0].id);
  t = assignRank(t, "Ann", s.hierarchy[1].id);
  assert.deepEqual(hierarchyOf(t).map((r) => r.members), [[], ["Ann"]], "moving someone takes them out of their old rank");
  t = { ...t, hierarchy: t.hierarchy.map((r) => ({ ...r, members: ["Ann"] })) };
  assert.deepEqual(hierarchyOf(t).map((r) => r.members), [["Ann"], []], "a save with someone in two ranks keeps only the higher");
});

test("a GM reply with bare quotes inside its narration still parses", async () => {
  const { repairLooseJson } = await import("../Game/AI/jsonRepair.js");
  const broken = '{"narration": "Robin notes, \'The "Man with the Burn Scar"—a phantom.\' Then: "Go," she says, "now"!", "location": "egghead", "options": ["Dock", "Train"]}';
  assert.throws(() => JSON.parse(broken));
  const fixed = JSON.parse(repairLooseJson(broken));
  assert.equal(fixed.location, "egghead");
  assert.equal(fixed.narration, 'Robin notes, \'The "Man with the Burn Scar"—a phantom.\' Then: "Go," she says, "now"!');
  assert.deepEqual(fixed.options, ["Dock", "Train"]);
  const fine = '{"a": "x, y: z", "b": ["q", "r"], "c": {"d": "he said \\"hi\\""}}';
  assert.deepEqual(JSON.parse(repairLooseJson(fine)), JSON.parse(fine), "valid JSON is unchanged");
});

test("a GM reply with a stray markdown dash before a key still parses", async () => {
  const { repairLooseJson } = await import("../Game/AI/jsonRepair.js");
  const broken = '{\n  "journal": "Banquet on the Camelot - a test - done",\n  - "options": [\n    "Sail to Elbaf",\n    - "Train"\n  ],\n  "hp_change": -5\n}';
  assert.throws(() => JSON.parse(broken));
  const fixed = JSON.parse(repairLooseJson(broken));
  assert.deepEqual(fixed.options, ["Sail to Elbaf", "Train"]);
  assert.equal(fixed.hp_change, -5, "negative numbers keep their sign");
  assert.equal(fixed.journal, "Banquet on the Camelot - a test - done", "dashes inside text stay");
});

test("crew roles: Scientist and Technician are standard; a role the story gave can be given to others", async () => {
  const { assignRole, crewRoles } = await import("./state.js");
  let s = newGame({ ...randomCharacter(), era: "present" });
  s.crew = [{ name: "York", role: "Satellite" }, { name: "Nami", role: "Navigator" }];
  assert.ok(crewRoles(s).includes("Scientist") && crewRoles(s).includes("Technician"));
  assert.equal(assignRole(s, "Nami", "Satellite").crew[1].role, "Satellite");
  assert.equal(assignRole(s, "Nami", "Emperor").crew[1].role, "Navigator", "no made-up roles from outside");
});
