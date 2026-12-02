import { test } from "node:test";
import assert from "node:assert/strict";
import { dangerXp, gainXp, hardStartPoints, migrate, newGame, powerOf, randomCharacter, trainBody, trainingCeiling } from "./state.js";

const at = (start, origin) => migrate(newGame({ ...randomCharacter(), fruit: "", affiliation: "Pirate", race: "human", origin, start }));

test("harsh seas pay: more XP there, and extra stat points for starting there", () => {
  const east = at("dawn", "east"), nw = at("wano", "newworld");
  assert.equal(nw.location, "wano");
  assert.equal(dangerXp(east), 1);
  assert.ok(dangerXp(nw) >= 1.5);
  assert.equal(hardStartPoints("dawn"), 0);
  assert.ok(hardStartPoints("wano") >= 4 && nw.player.statPoints >= east.player.statPoints + 4);
  const a = structuredClone(east), b = structuredClone(nw);
  gainXp(a, 50); gainXp(b, 50);
  assert.ok(b.player.xp > a.player.xp);
});

test("training stops once you outgrow the place; a stronger crewmate raises the ceiling", () => {
  const s = at("dawn", "east");
  s.player.level = 15; // well past what East Blue can teach
  assert.ok(powerOf(s.player) >= trainingCeiling(s));
  assert.throws(() => trainBody(s, 10), /push you further/);
  s.crew.push({ name: "Sparring Partner", power: 90, haki: {}, morale: 50, loyalty: 50 });
  assert.equal(trainingCeiling(s), 90);
  const ok = trainBody(s, 3);
  assert.ok(ok.state.day > s.day);
  // A long session ends early at the ceiling, and says so.
  const low = at("dawn", "east");
  low.player.level = 3; // power 28: one more level reaches East Blue's ceiling of 30
  const r = trainBody(low, 30);
  assert.ok(r.state.day - low.day < 30 && /stopped/.test(r.summary));
});
