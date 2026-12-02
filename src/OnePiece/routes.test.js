import test from "node:test";
import assert from "node:assert/strict";
import { LOCATIONS } from "./data/world.js";
import { applyResult, newGame, route, sendOnTheWay, travelDays } from "./state.js";

test("every island can reach every other along linked legs", () => {
  const ids = Object.keys(LOCATIONS);
  for (const a of ids) for (const b of ids) if (a !== b) assert.equal(route(a, b).at(-1), b, `${a} → ${b}`);
});

test("from the East Blue the New World is several voyages away, through a gateway", () => {
  const way = route("dawn", "wano");
  assert.ok(way.length >= 2, way.join(" → "));
  assert.ok(way.includes("fishman") || way.some((id) => LOCATIONS[id].sea === "calmbelt"), way.join(" → "));
  assert.ok(travelDays("dawn", "wano") > travelDays("dawn", "shells"));
  assert.equal(route("dawn", "shells").length, 1, "same sea is one voyage");
  assert.deepEqual(route("sabaody", "fishman"), ["fishman"]);
});

test("the narrator can only move you one leg; the leg's days pass", () => {
  const s = newGame({ name: "T", origin: "east", start: "dawn", race: "human" });
  const r = applyResult(s, { narration: "x", location: "wano", day_advance: 0 }, "I set sail for Wano");
  const first = route("dawn", "wano", s)[0];
  assert.equal(r.location, first);
  assert.ok(r.day - s.day >= travelDays("dawn", first));
  assert.match(r.log.map((l) => l.text).join("\n"), /farther than one voyage/);
});

test("characters take the whole route's time", () => {
  const s = newGame({ name: "T", origin: "east", start: "dawn", race: "human" });
  sendOnTheWay(s, "Shanks", "wano", "dawn");
  assert.equal(s.enroute.Shanks.arrive, s.day + travelDays("wano", "dawn"));
  assert.ok(travelDays("wano", "dawn") >= 10);
});

test("the Calm Belt's Sea Kings go for any ship without a seastone keel; Government ships have one", async () => {
  const { applyVoyage } = await import("./events.js");
  const g = newGame({ name: "T", origin: "east", start: "dawn", race: "human" });
  const s = { ...g, location: "amazonlily", player: { ...g.player, voice: false } };
  assert.equal(applyVoyage(s, "shells", () => 0.5).pendingCombat?.name, "Sea King", "no keel: a Sea King rises");
  const keel = { ...s, ship: { ...s.ship, upgrades: [...s.ship.upgrades, "seastone"] } };
  assert.equal(applyVoyage(keel, "shells", () => 0.5), keel, "a keel hides the ship");
  const marine = { ...s, allegiance: { ...s.allegiance, faction: "marines", rank: "Captain" } };
  assert.ok(!applyVoyage(marine, "shells", () => 0.5).pendingCombat, "Government ships have keels");
});

test("a far destination is remembered until you arrive", () => {
  let s = newGame({ name: "T", origin: "east", start: "dawn", race: "human" });
  s = applyResult(s, { narration: "x", location: "alabasta" }, "I sail to Alabasta");
  assert.deepEqual(s.voyage, { to: "alabasta", from: "dawn" });
  for (let i = 0; i < 5 && s.location !== "alabasta"; i++) s = applyResult(s, { narration: "x", location: "alabasta" }, "I sail on");
  assert.equal(s.location, "alabasta");
  assert.equal(s.voyage, null, "arriving ends the voyage");
  const off = applyResult({ ...s, voyage: { to: "wano" } }, { narration: "x", location: "drum" }, "detour");
  assert.equal(off.voyage, null, "sailing somewhere else drops the course");
});

test("the voyage map: where it started, the islands on the way, and how far along you are", async () => {
  const { voyagePath } = await import("./state.js");
  let s = newGame({ name: "T", origin: "east", start: "dawn", race: "human" });
  const way = route("dawn", "wano", s);
  s = applyResult(s, { narration: "x", location: "wano" }, "I sail to Wano");
  const v = voyagePath(s);
  assert.deepEqual(v.path, ["dawn", ...way]);
  assert.equal(v.at, 1, "one leg sailed");
  assert.equal(voyagePath({ ...s, voyage: null }), null);
});

test("every go-there button sails the first leg of the route", async () => {
  const { sailOrder } = await import("./state.js");
  const s = newGame({ name: "T", origin: "east", start: "dawn", race: "human" });
  assert.equal(sailOrder(s, "dawn"), "");
  assert.equal(sailOrder(s, "shells"), `I set sail for ${LOCATIONS.shells.name}.`);
  const first = route("dawn", "newmarineford", s)[0];
  assert.ok(sailOrder(s, "newmarineford").includes(`first leg of the voyage to New Marine HQ (route: ${LOCATIONS[first].name.split(" (")[0]} → `));
  const r = applyResult(s, { narration: "x", location: "newmarineford" }, sailOrder(s, "newmarineford"));
  assert.equal(r.location, first);
  assert.equal(r.voyage.to, "newmarineford");
});

test("a set course sails even if the narrator keeps you put, and no arcs start at stops on the way", async () => {
  const { setCourse } = await import("./state.js");
  const { applyEventResult } = await import("./events.js");
  const s = newGame({ name: "T", origin: "east", start: "dawn", race: "human" });
  const r = applyResult(setCourse(s, "newmarineford"), { narration: "You stay for the festival." }, "Hunt It");
  assert.equal(r.location, route("dawn", "newmarineford", s)[0], "the game sailed the first leg");
  assert.equal(r.voyage.to, "newmarineford");
  assert.ok(!r.voyage.go);
  const arc = { arc_start: { title: "Trouble", villain: "Someone", villain_power: 20, hook: "x" } };
  assert.equal(applyEventResult(r, arc).arc, null, "a stop on the way gets no arc");
  const home = applyResult(setCourse(s, "dawn"), { narration: "x" }, "stay");
  assert.equal(home.voyage, null);
});

test("a Warlord stays a pirate captain: the narrator can't sign them up to the Government, and old saves are repaired", async () => {
  const { answerWarlordOffer, isWorldGov, migrate } = await import("./state.js");
  let s = newGame({ name: "T", origin: "east", start: "dawn", race: "human" });
  s = answerWarlordOffer({ ...s, era: "romance", allegiance: { ...s.allegiance, faction: "own", rank: "Captain" } }, true);
  const r = applyResult(s, { narration: "x", allegiance_change: { faction: "worldgov", rank: "Director" }, merit_change: 50 }, "I accept");
  assert.equal(r.allegiance.faction, "own");
  assert.notEqual(r.allegiance.rank, "Director");
  assert.ok(!isWorldGov(r));
  const old = migrate({ ...s, allegiance: { faction: "worldgov", rank: "Director", captain: "", merit: 200 } });
  assert.equal(old.allegiance.faction, "own");
  assert.equal(old.allegiance.rank, "Captain");
});

test("a crewmate assigned to a captive raises the win-over chance a little each day", async () => {
  const { assignPersuader, persuasion, recruitChance, captives } = await import("./state.js");
  let s = newGame({ name: "T", origin: "east", start: "dawn", race: "human" });
  s = { ...s, crew: [{ name: "Nami", role: "Navigator", morale: 70, loyalty: 60 }], fates: { Alvida: { status: "captured", day: 1 } }, whereabouts: { Alvida: "captured" }, relations: { Alvida: { attitude: 100, bond: "friend" } } };
  assert.ok(captives(s).includes("Alvida"));
  const base = recruitChance(s, "Alvida");
  s = assignPersuader(s, "Alvida", "Nami");
  assert.equal(persuasion(s, "Alvida").bonus, 0);
  const later = { ...s, day: s.day + 5 };
  assert.equal(persuasion(later, "Alvida").bonus, 15);
  assert.equal(recruitChance(later, "Alvida"), Math.min(95, base + 15));
  assert.equal(persuasion({ ...s, day: s.day + 100 }, "Alvida").bonus, 45, "capped");
  assert.equal(persuasion({ ...later, crew: [] }, "Alvida"), null, "only while the crewmate is aboard");
  assert.equal(persuasion(assignPersuader(later, "Alvida", ""), "Alvida"), null);
});

test("no Bubble Coating: both undersea legs are closed, and the route goes round by the Calm Belt", async () => {
  const { sailLeg, routeWarnings } = await import("./state.js");
  const g = newGame({ name: "T", origin: "east", start: "dawn", race: "human" });
  const s = { ...g, location: "wano" };
  assert.ok(!sailLeg(s, "wano", "fishman").ok, "the New World side is undersea too");
  assert.ok(!sailLeg(s, "fishman", "sabaody").ok);
  const way = route("wano", "sabaody", s);
  assert.ok(!way.includes("fishman") && way.some((id) => LOCATIONS[id].sea === "calmbelt"), way.join(" → "));
  assert.match(routeWarnings(s, "sabaody").join(" "), /Calm Belt/);
  const coated = { ...s, ship: { ...s.ship, upgrades: [...s.ship.upgrades, "coating"] } };
  assert.deepEqual(route("wano", "sabaody", coated), route("wano", "sabaody"), "with a coating, the dive is quicker");
  const r = applyResult({ ...s, voyage: { to: "sabaody", from: "wano", go: true } }, { narration: "x" }, "sail");
  assert.equal(LOCATIONS[r.location].sea, "calmbelt", "Sail On takes the surface route");
});
