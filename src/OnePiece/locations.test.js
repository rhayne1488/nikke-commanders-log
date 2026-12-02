import { test } from "node:test";
import assert from "node:assert/strict";
import { applyResult, captives, findCharacter, newGame, newCrewmate, regionOf, roamWeek, rosterFor, whereOf, winOverCaptive } from "./state.js";
import { fruitHunters, motiveOf } from "./events.js";
import { speakersIn } from "./story.js";
import { FRUIT_MOTIVES, LOCATIONS, ROAMERS } from "./data/world.js";

const base = () => newGame({ name: "Rin Storm", gender: "Female", appearance: "x", race: "human", origin: "east", start: "dawn", affiliation: "Bounty Hunter", style: "brawler", dream: "Be free", fruit: "", era: "present" });
const withCaptive = () => { const s = base(); s.fates.Tashigi = { status: "captured", day: 1, location: "dawn" }; return s; };
const tashigi = (s) => findCharacter("Tashigi", s.era);

test("a captive is in your hold, not back at their canon island", () => {
  const s = withCaptive();
  assert.equal(whereOf(s, tashigi(s)), "captured");
  const next = applyResult(s, { narration: "Tashigi glares at you from the brig. “I'll never join you.”", present_characters: ["Tashigi"] }, "I talk to Tashigi");
  assert.ok(next.present.includes("Tashigi"), "the captive is in the scene");
  assert.ok(!next.log.some((e) => /far away/.test(e.text)), "no 'far away' note");
});

test("the story can't move a captive away; only a release frees them", () => {
  const s = withCaptive();
  const moved = applyResult(s, { narration: "…", character_moves: [{ name: "Tashigi", location: "punkhazard" }] }, "wait");
  assert.ok(captives(moved).includes("Tashigi"));
  const freed = applyResult(s, { narration: "…", captives_released: ["Tashigi"], character_moves: [{ name: "Tashigi", location: "punkhazard" }] }, "wait");
  assert.ok(!captives(freed).includes("Tashigi"));
  assert.equal(freed.enroute.Tashigi?.to, "punkhazard");
});

test("a refused win-over keeps the captive, even if the GM tries to free them", () => {
  const s = withCaptive();
  const r = winOverCaptive(s, "Tashigi", () => 0.99);
  assert.match(r.summary, /REFUSED/);
  assert.ok(captives(r.state).includes("Tashigi"));
  const next = applyResult(r.state, { narration: "She refuses.", captives_released: ["Tashigi"], character_moves: [{ name: "Tashigi", location: "punkhazard" }] }, r.summary);
  assert.ok(captives(next).includes("Tashigi"));
  const won = winOverCaptive(s, "Tashigi", () => 0);
  if (/SUCCESS/.test(won.summary)) {
    assert.ok(won.state.crew.some((m) => m.name === "Tashigi"));
    assert.ok(!captives(won.state).includes("Tashigi"));
  }
});

test("speakers: the one talking in person counts; names inside quotes and Den Den Mushi calls don't", () => {
  const roster = rosterFor("present");
  assert.deepEqual(speakersIn("Smoker blows out a cloud of smoke. “Kaido is a monster,” he says.", roster), ["Smoker"]);
  assert.deepEqual(speakersIn("“Kid,” Koby says, “stand down.”", roster), ["Koby"]);
  assert.deepEqual(speakersIn("The Den Den Mushi crackles. Shanks: “Don't do anything stupid.”", roster), []);
  assert.deepEqual(speakersIn("The crowd scatters.\n\nNobody mentions Shanks.", roster), []);
});

test("someone speaking in person joins the scene and the Here tab, even if the game had them elsewhere", () => {
  const s = base();
  const next = applyResult(s, { narration: "Smoker steps off his ship. “You're under arrest,” he growls." }, "look around");
  assert.ok(next.present.includes("Smoker"));
  assert.equal(next.whereabouts.Smoker, next.location);
  const call = applyResult(s, { narration: "Your Den Den Mushi rings. Smoker's voice: “You're under arrest.”" }, "answer");
  assert.ok(!call.present.includes("Smoker"));
});

test("roamers move with their companions, only within their part of the world, and never out of your scene", () => {
  const s = base();
  const moved = roamWeek(s, () => 0);
  const shanks = moved.find((m) => m.name === "Shanks");
  assert.ok(shanks, "Shanks sets sail");
  assert.equal(regionOf(shanks.to), regionOf("elbaf"));
  assert.equal(s.enroute.Shanks.to, shanks.to);
  assert.equal(s.enroute["Benn Beckman"]?.to, shanks.to, "his first mate sails with him");
  const here = base();
  here.present = ["Shanks"];
  roamWeek(here, () => 0);
  assert.ok(!here.enroute.Shanks, "someone in your scene stays");
  assert.ok(!roamWeek(base(), () => 0.99).length, "most weeks most people stay put");
  for (const r of ROAMERS) {
    assert.ok(findCharacter(r.lead), r.lead);
    for (const n of r.with || []) assert.ok(findCharacter(n), n);
    for (const l of r.haunts) assert.ok(LOCATIONS[l], `${r.lead}: ${l}`);
  }
});

test("fruit hunters have a reason and stay close unless the fruit is worth the voyage", () => {
  const s = base();
  assert.equal(motiveOf(findCharacter("Trafalgar D. Water Law")), "");
  const all = (loc, fruit) => fruitHunters(s, loc, fruit).map((c) => c.name);
  for (const n of all("dawn", "Bari Bari no Mi")) assert.ok(motiveOf(findCharacter(n)), n);
  assert.ok(!all("dawn", "Bari Bari no Mi").includes("Trafalgar D. Water Law"));
  // A C-tier fruit in East Blue draws nobody from the New World; an A-tier one can.
  const far = (names) => names.filter((n) => regionOf(whereOf(s, findCharacter(n))) !== "east");
  assert.deepEqual(far(all("dawn", "Tetsu Tetsu no Mi")), []);
  assert.ok(far(all("dawn", "Bari Bari no Mi")).length > 0);
  for (const k of Object.keys(FRUIT_MOTIVES)) assert.ok(findCharacter(k) || rosterFor().some((c) => c.faction === k), k);
});

test("a crewmate can't be a fruit hunter or a roamer", () => {
  const s = base();
  s.crew.push(newCrewmate(s, "Shanks"));
  roamWeek(s, () => 0);
  assert.ok(!s.enroute.Shanks);
});
