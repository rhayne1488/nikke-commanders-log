import { test } from "node:test";
import assert from "node:assert/strict";
import { applyResult, applyTies, findCharacter, migrate, newGame, newCrewmate } from "./state.js";
import { FACTIONS, LOCATIONS, ROAD_PONEGLYPHS, TIES } from "./data/world.js";

const game = (era) => newGame({ name: "Rin Storm", gender: "Female", appearance: "x", race: "human", origin: "east", start: "dawn", affiliation: "Bounty Hunter", style: "brawler", dream: "Be free", fruit: "", era });

test("every tie names real people, factions, islands and eras", () => {
  const eras = new Set(["roger", "romance", "timeskip", "present"]);
  for (const t of TIES) {
    const what = t.beat || t.beatFaction || t.claim || t.rubbing;
    if (t.beat) assert.ok(findCharacter(t.beat), t.beat);
    if (t.beatFaction) assert.ok(FACTIONS[t.beatFaction], t.beatFaction);
    if (t.claim) assert.ok(LOCATIONS[t.claim], t.claim);
    if (t.rubbing) assert.ok(ROAD_PONEGLYPHS.some((r) => r.id === t.rubbing), t.rubbing);
    for (const e of t.eras) assert.ok(eras.has(e), `${what}: ${e}`);
    for (const [who, change, why] of t.react) {
      assert.ok(who.startsWith("faction:") ? FACTIONS[who.slice(8)] : findCharacter(who), `${what}: ${who}`);
      assert.ok(change !== 0 && why, `${what}: ${who}`);
    }
  }
});

test("beating Doflamingo before Dressrosa angers Kaido and pleases Law, once", () => {
  const s = game("timeskip");
  const next = applyResult(s, { narration: "Doflamingo falls.", deeds: [{ text: "Defeated Doflamingo", kind: "defeated", targets: ["Donquixote Doflamingo"], notoriety: 3 }] }, "fight");
  assert.ok(next.relations.Kaido.attitude < 0);
  assert.ok(next.relations["Trafalgar D. Water Law"].attitude > 0);
  assert.ok(next.factions.beasts < 0);
  assert.ok(next.log.some((e) => /Word spreads/.test(e.text) && /Kaido/.test(e.text)));
  const again = applyResult(next, { narration: "Quiet day." }, "rest");
  assert.equal(again.relations.Kaido.attitude, next.relations.Kaido.attitude, "fires only once");
});

test("ties follow the era: Doflamingo's SMILE trade with Kaido is over by the present", () => {
  const s = game("present");
  s.beatenFoes = ["Donquixote Doflamingo"];
  applyTies(s);
  assert.equal(s.relations.Kaido, undefined);
  assert.ok(s.relations["Trafalgar D. Water Law"].attitude > 0);
});

test("claiming Fish-Man Island after Marineford angers Big Mom", () => {
  const s = game("timeskip");
  s.control.fishman = "own";
  const lines = applyTies(s);
  assert.ok(s.relations["Charlotte Linlin"].attitude < 0);
  assert.match(lines.join(), /sweets/);
});

test("crewmates and the dead don't react; factions do", () => {
  const s = game("timeskip");
  s.crew.push(newCrewmate(s, "Trafalgar D. Water Law"));
  s.fates.Kaido = { status: "dead", day: 1 };
  s.beatenFoes = ["Donquixote Doflamingo", "Charlotte Linlin"];
  applyTies(s);
  assert.equal(s.relations["Trafalgar D. Water Law"], undefined);
  assert.equal(s.relations.Kaido, undefined);
  assert.ok(s.factions.bigmom <= -25);
});

test("an older save doesn't get old deeds rippling all at once", () => {
  const s = game("timeskip");
  s.beatenFoes = ["Donquixote Doflamingo"];
  delete s.tiesDone;
  const m = migrate(s);
  assert.deepEqual(applyTies(m), []);
});
