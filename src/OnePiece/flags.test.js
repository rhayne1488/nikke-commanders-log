import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanFlag, flagFromSeed, DEFAULT_FLAG } from "./data/flags.js";
import { crewFlag, migrate, newGame, randomCharacter, setFlag } from "./state.js";

test("cleanFlag keeps known parts and colours and drops the rest", () => {
  assert.deepEqual(cleanFlag({ base: "nope", bgColor: "#123456", hacked: 1 }), DEFAULT_FLAG);
  const f = cleanFlag({ bg: "waves", base: "anchor", symbol: "#f2c14e" });
  assert.equal(f.bg, "waves");
  assert.equal(f.base, "anchor");
  assert.equal(f.symbol, "#f2c14e");
});

test("an undesigned flag stays the old name-drawn one; setFlag edits from it", () => {
  const s = { player: { name: "Ann" }, flagSeed: 2, flag: null };
  assert.deepEqual(crewFlag(s), flagFromSeed("Ann", 2));
  const t = setFlag(s, { bg: "rays", base: "sun" });
  assert.equal(t.flag.bg, "rays");
  assert.equal(t.flag.base, "sun");
  assert.equal(t.flag.eyes, flagFromSeed("Ann", 2).eyes);
  assert.deepEqual(crewFlag({ ...t, crewName: "Other" }), t.flag);
});

test("migrate cleans a saved flag", () => {
  const s = migrate({ ...newGame(randomCharacter()), flag: { base: "star", bg: "bogus" } });
  assert.equal(s.flag.base, "star");
  assert.equal(s.flag.bg, "plain");
});
