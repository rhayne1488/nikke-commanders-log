import { test } from "node:test";
import assert from "node:assert/strict";
import { applyResult, meritFor, migrate, newGame, nextPromotion, randomCharacter } from "./state.js";

const marine = (rank, merit) => { const s = migrate(newGame({ ...randomCharacter(), fruit: "", affiliation: "Pirate", race: "human" })); s.allegiance = { faction: "marines", rank, captain: "", merit }; return s; };

test("enough merit promotes you without asking, as far as it reaches", () => {
  const s = marine("Seaman Recruit", 0);
  assert.deepEqual(nextPromotion(s), { rank: "Seaman", merit: 25 });
  const quiet = applyResult(s, { narration: "Drills.", merit_change: 10 }, "a");
  assert.equal(quiet.allegiance.rank, "Seaman Recruit", "not yet");
  const big = applyResult({ ...s, allegiance: { ...s.allegiance, merit: meritFor(4) - 5 } }, { narration: "Caught a pirate.", merit_change: 5 }, "a");
  assert.equal(big.allegiance.rank, "Ensign", "several ranks at once");
  assert.ok(big.log.some((e) => /Promoted!/.test(e.text) && /Ensign/.test(e.text)));
});

test("seats aren't handed out; only the Government side is promoted this way", () => {
  const va = marine("Vice Admiral", 1e6);
  assert.equal(nextPromotion(va), null, "Admiral is a seat you take");
  assert.equal(applyResult(va, { narration: "x" }, "a").allegiance.rank, "Vice Admiral");
  const rev = marine("Recruit", 1e6);
  rev.allegiance.faction = "revolutionary";
  assert.equal(nextPromotion(rev), null);
});
