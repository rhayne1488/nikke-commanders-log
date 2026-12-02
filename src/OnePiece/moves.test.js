import { test } from "node:test";
import assert from "node:assert/strict";
import { migrate, newGame, randomCharacter } from "./state.js";
import { EFFECTS, combatRound, knownTechniques, startCombat } from "./combat.js";
import { STYLE_SUPPORT, STYLE_TECHNIQUES } from "./data/techniques.js";
import { STYLES } from "./data/world.js";

const mk = (style, level = 20) => { const s = migrate(newGame({ ...randomCharacter(), fruit: "", style, race: "human", affiliation: "Pirate" })); s.player.level = level; s.player.haki = { armament: 0, observation: 0, conqueror: 0 }; return s; };

test("every style has support moves and every effect is known", () => {
  for (const st of STYLES) {
    assert.ok(STYLE_SUPPORT[st.id]?.length >= 2, st.id);
    for (const [, , e] of [...STYLE_TECHNIQUES[st.id], ...STYLE_SUPPORT[st.id]]) if (e) assert.ok(EFFECTS[e], `${st.id}: ${e}`);
  }
  const mus = knownTechniques(mk("musician"));
  assert.ok(mus.filter((t) => !t.support).length >= 5 && mus.filter((t) => t.support).length === 4);
});

test("buffs and debuffs change the fight and wear off", () => {
  const always = () => 0.9; // high rolls so the Strike lands both times
  // Same dice: a War Cry makes the next Strike hit harder.
  const plain = combatRound(combatRound(startCombat(mk("brawler"), { name: "Bandit", power: 70 }), "defend", always), "strike", always);
  let f = combatRound(startCombat(mk("brawler"), { name: "Bandit", power: 70 }), "tech:War Cry", always);
  assert.equal(f.combat.oppHp, f.combat.oppMaxHp, "support deals no damage");
  assert.ok(f.combat.buffs.pump > 0);
  f = combatRound(f, "strike", always);
  assert.ok(f.combat.oppMaxHp - f.combat.oppHp > plain.combat.oppMaxHp - plain.combat.oppHp);
  for (let i = 0; i < 4 && !f.combat.over; i++) f = combatRound(f, "defend", always);
  assert.equal(f.combat.buffs.pump, 0, "wears off");
  // Debuffs land on the foe; healing heals.
  const b = combatRound(startCombat(mk("sniper"), { name: "Bandit", power: 20 }), "tech:Smoke Star", always);
  assert.ok(b.combat.blind > 0);
  const h = mk("doctor"); h.player.hp = 10;
  assert.ok(combatRound(startCombat(h, { name: "Bandit", power: 20 }), "tech:First Aid", () => 0.99).player.hp > 10);
  // Two uses a fight.
  let g = startCombat(mk("musician"), { name: "Bandit", power: 20 });
  g = combatRound(combatRound(g, "tech:Lullaby", always), "tech:Lullaby", always);
  assert.equal(combatRound(g, "tech:Lullaby", always), g);
});
