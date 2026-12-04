import test from "node:test";
import assert from "node:assert/strict";
import { NIKKES, LOCATIONS, YOUTHFUL } from "./data/world.js";
import { ABOUT, FORMS } from "./data/personas.js";
import { applyItem, commanderPronouns, applyResult, attemptRecruit, cheat, tagsToResult, findPerson, ntrOwner, ntrSetRival, ntrSetTarget, ntrTargets, ntrTick, rollEvents, setNtr, formOf, intimateActions, localsAt, migrate, missionOf, modesFor, makeBoard, acceptMission, commandStrength, worldTick, newGame, passDays, travel, travelDays } from "./state.js";
import { combatRound, endCombat, startCombat } from "./combat.js";

const fresh = () => newGame({ name: "Tester", stats: { command: 14, tactics: 14, charm: 12, grit: 12 } });

test("roster: every Nikke has stats and a real home", () => {
  assert.ok(NIKKES.length > 100);
  for (const n of NIKKES) {
    assert.ok(["I", "II", "III"].includes(n.burst), n.name);
    assert.ok(LOCATIONS[n.home], `${n.name} home ${n.home}`);
  }
  const rapi = NIKKES.find((n) => n.name === "Rapi");
  assert.deepEqual([rapi.weapon, rapi.burst, rapi.element, rapi.squad], ["AR", "III", "Fire", "Counters"]);
});

test("new game starts with Counters at the Outpost", () => {
  const s = fresh();
  assert.equal(s.location, "outpost");
  assert.deepEqual(s.squad.map((m) => m.name), ["Rapi", "Anis", "Neon"]);
});

test("applyResult ignores junk and clamps numbers", () => {
  const s = applyResult(fresh(), { narration: "x", location: "nowhere", credits_change: 1e12, squad_changes: [{ name: "Rapi", bond: 999 }], relationship_changes: [{ name: "Liter", change: 10, bond: "lover" }] }, "hi");
  assert.equal(s.location, "outpost");
  assert.equal(s.player.credits, 3000 + 100000);
  assert.equal(s.squad[0].bond, 25);
  assert.ok(YOUTHFUL.has("Liter"));
  assert.notEqual(s.relations.Liter.bond, "lover");
});

test("travel: Ark to surface goes through the Elevator", () => {
  assert.equal(travelDays("central", "tetra"), 0);
  assert.equal(travelDays("central", "outpost"), 1);
  assert.ok(travelDays("central", "ruins") >= 2);
  const { state } = travel(fresh(), "central");
  assert.equal(state.day, 2);
});

test("untreated Corruption turns a Nikke Irregular", () => {
  const s = fresh();
  s.squad[1].corruption = 95;
  passDays(s, 2);
  assert.ok(!s.squad.some((m) => m.name === "Anis"));
  assert.equal(s.fates.Anis.status, "corrupted");
});

test("recruit: Heretics can't be recruited; dice decide", () => {
  assert.equal(attemptRecruit(fresh(), "Modernia", () => 0).ok, false);
  assert.equal(attemptRecruit(fresh(), "Exia", () => 0).state.squad.length, 4);
});

test("combat runs to an end and reports back", () => {
  let s = startCombat(fresh(), { name: "Servant pack", power: 15 });
  for (let i = 0; i < 40 && !s.combat.over; i++) s = combatRound(s, "fire", () => 0.5);
  assert.equal(s.combat.over, "won");
  const r = endCombat(s);
  assert.equal(r.state.combat, null);
  assert.match(r.text, /VICTORY/);
});

test("combat: the enemy shows its next move, and answering it right pays", () => {
  const base = startCombat(fresh(), { name: "Rapture", power: 40 }, () => 0.5);
  assert.ok(base.combat.intent.kind && base.combat.intent.target);
  const as = (kind, extra = {}) => ({ ...base, combat: { ...base.combat, ...extra, intent: { ...base.combat.intent, kind } } });
  const hp = (s) => s.squad.reduce((a, m) => a + m.hp, 0);
  // A charge hurts far less behind cover.
  assert.ok(hp(combatRound(as("charge"), "cover", () => 0.5)) > hp(combatRound(as("charge"), "fire", () => 0.5)));
  // An exposed core always takes the hit, even on a bad roll.
  assert.ok(combatRound(as("exposed"), "core", () => 0).combat.hp < combatRound(as("volley"), "core", () => 0).combat.hp);
  // A shield blunts gunfire; a Burst goes through it and names who fired.
  assert.ok(combatRound(as("shield"), "fire", () => 0.5).combat.hp > combatRound(as("volley"), "fire", () => 0.5).combat.hp);
  assert.ok(combatRound(as("shield", { gauge: 100 }), "burst", () => 0.5).combat.burst.length > 0);
  // A sweep hits the whole squad.
  assert.ok(combatRound(as("sweep"), "fire", () => 0.5).squad.filter((m) => m.deployed).every((m) => m.hp < 100));
});

test("migrate rejects non-saves and fills gaps", () => {
  assert.throws(() => migrate({}));
  assert.deepEqual(migrate({ player: { name: "A" } }).squad.map((m) => m.name), ["Rapi", "Anis", "Neon"]);
});

test("every playable Nikke has her own personality; every form's base exists", () => {
  for (const n of NIKKES) assert.ok(ABOUT[n.name], `no personality for ${n.name}`);
  for (const base of Object.keys(FORMS)) assert.ok(findPerson(base)?.kind === "nikke", base);
});

test("forms: Rapi becomes Rapi: Red Hood as her power grows", () => {
  let s = fresh();
  assert.equal(formOf(s.squad[0]).display, "Rapi");
  s.player.items.push(...Array(6).fill("Battle Data Set"));
  for (let i = 0; i < 6; i++) s = applyItem(s, "Battle Data Set", "Rapi");
  const f = formOf(s.squad[0]);
  assert.deepEqual([f.display, f.weapon, f.element], ["Rapi: Red Hood", "MG", "Fire"]);
  assert.equal(s.evolved.display, "Rapi: Red Hood");
  assert.equal(formOf({ name: "Anis", power: 40 + 24 }).display, "Anis: Star");
});

test("people dead before the story never show up as locals", () => {
  assert.ok(findPerson("Marian").past);
  assert.ok(!localsAt(fresh(), "outpost").some((p) => p.past));
  assert.equal(findPerson("Siren").name, "Little Mermaid");
});

test("world: squads keep their posts and go on missions without you", () => {
  let seed = 7;
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const s = fresh();
  passDays(s, 30, rng);
  assert.ok(s.worldLog.length > 0, "missions finished");
  for (const m of s.missions) for (const n of m.members) assert.equal(s.whereabouts[n], m.location);
  // A.C.P.U. stays inside the Ark; Inherit is in Eden unless on a sortie
  for (const n of ["Miranda", "Poli", "Quiry"]) assert.equal(LOCATIONS[s.whereabouts[n] ?? "central"].region, "ark");
  for (const n of ["Dorothy", "Harran", "Isabel", "Noah"]) if (!missionOf(s, n)) assert.equal(s.whereabouts[n] ?? "eden", "eden");
  // the player's own squad never gets sent anywhere
  assert.ok(!s.missions.some((m) => m.members.some((n) => ["Rapi", "Anis", "Neon"].includes(n))));
});

test("world: a mission ends on time and its members come home", () => {
  const s = fresh();
  s.missions = [{ squad: "Matis", members: ["Laplace", "Drake", "Maxwell"], text: "test op", location: "ruins", start: 1, end: 2, secret: false, risk: 0 }];
  s.whereabouts.Laplace = "ruins";
  s.day = 2;
  worldTick(s, () => 0.99);
  assert.ok(!missionOf(s, "Laplace"));
  assert.equal(s.whereabouts.Laplace, undefined);
  assert.match(s.worldLog.at(-1).text, /Matis/);
});

test("intimacy: mature only, adults with bodies, gated by closeness and anatomy", () => {
  const s = fresh();
  assert.equal(intimateActions(s, "Rapi").length, 0, "off unless mature mode");
  s.mature = true;
  s.player.gender = "male";
  for (const n of ["Liter", "Soline", "Enikk", "Marian", "Chatterbox"]) assert.equal(intimateActions(s, n).length, 0, n);
  const labels = (n) => intimateActions(s, n).map((a) => a.label);
  assert.ok(labels("Rapi").includes("Titjob") && !labels("Rapi").includes("Scissor"));
  assert.ok(intimateActions(s, "Rapi").every((a) => !a.ok), "new squad: all locked");
  s.squad[0].bond = 72;
  const ok = intimateActions(s, "Rapi").filter((a) => a.ok).map((a) => a.label);
  assert.ok(ok.includes("Have sex") && !ok.includes("Bukkake"));
  s.player.gender = "female";
  assert.ok(labels("Rapi").includes("Scissor") && !labels("Rapi").includes("Titjob"));
  assert.ok(labels("Andersen").includes("Ride him") && !labels("Andersen").includes("Eat her out"));
  s.player.gender = "nonbinary";
  assert.ok(labels("Rapi").includes("Have sex") && !labels("Rapi").some((l) => ["Titjob", "Scissor", "Strap-on"].includes(l)));
});

test("cheats: relation, Corruption, power, revive", () => {
  let s = fresh();
  s.squad[0].corruption = 50;
  s.fates.Marian = { status: "dead", day: 1 };
  s = cheat(cheat(cheat(s, "love", "Rapi"), "cure"), "revive");
  assert.equal(s.relations.Rapi.attitude, 100);
  assert.equal(s.squad[0].bond, 100);
  assert.equal(s.squad[0].corruption, 0);
  assert.equal(s.fates.Marian, undefined);
  const before = formOf(s.squad[0]).formIndex;
  assert.equal(formOf(cheat(s, "power", "Rapi").squad[0]).formIndex, before + 1);
  assert.equal(cheat(s, "level").player.level, 2);
});

test("NTR mode: won women stay in the squad but refuse you; picked targets; off restores everything", () => {
  let s = { ...fresh(), mature: true };
  assert.equal(setNtr(fresh(), true).ntr, undefined); // needs mature mode
  for (const n of YOUTHFUL) s.relations[n] = { attitude: 90, bond: "", note: "" };
  s.relations.Rapi.attitude = 90;
  s = setNtr(s, true);
  assert.ok(ntrTargets(s).length && ntrTargets(s).every((n) => !YOUTHFUL.has(n)));
  assert.equal(ntrSetTarget(s, "Rex Calloway", "Liter"), s); // never a childlike character
  s = ntrSetTarget(s, "Rex Calloway", "Rapi");
  assert.equal(s.ntr.rivals["Rex Calloway"].target, "Rapi");
  const squadBefore = s.squad.map((m) => m.name);
  const before = structuredClone(s.relations);
  passDays(s, 80, () => 0.9);
  const rex = s.ntr.rivals["Rex Calloway"];
  assert.ok(rex.won.includes("Rapi"));
  assert.ok(Object.values(s.ntr.rivals).every((r) => [r.target, ...r.won].every((n) => !YOUTHFUL.has(n))));
  assert.deepEqual(s.squad.map((m) => m.name), squadBefore); // nobody leaves
  assert.ok(intimateActions(s, "Rapi").every((a) => !a.ok && a.owner === "Rex Calloway"));
  s = setNtr(s, false);
  for (const n of squadBefore) assert.deepEqual(s.relations[n], before[n]);
  assert.deepEqual(s.ntr.rivals, {});
  assert.ok(intimateActions(s, "Rapi").some((a) => a.ok));
});

test("prose replies with [FIELD: ...] tags still apply their changes", () => {
  const text = `"Good morning, Counters," I began. "Let's not let them down."\n\n[QUESTS_NEW: { "giver": "Shifty", "title": "Reclamation Site 01 Mission", "goal": "Prepare [now]", "reward": "Credits" }]\n[OPTIONS: ["Brief the squad", "Head out"]]`;
  const r = tagsToResult(text);
  assert.equal(r.quests_new[0].title, "Reclamation Site 01 Mission");
  assert.deepEqual(r.options, ["Brief the squad", "Head out"]);
  assert.ok(!r.narration.includes("[") && r.narration.endsWith("down.\""));
  assert.equal(tagsToResult("[RECRUIT SUCCESS (40% chance): Anis joins.] Plain story."), null);
  assert.equal(applyResult(fresh(), r, "x").quests.at(-1).giver, "Shifty");
});

test("NTR mode: a rival taken out of play stops and gives back the women he won", () => {
  let s = setNtr({ ...fresh(), mature: true }, true);
  const before = structuredClone(s.relations.Rapi);
  s = ntrSetTarget(s, "Rex Calloway", "Rapi");
  for (const [r] of [["Gonzo Barkley"], ["Julian Vale"], ["Ellis Ward"], ["Brock Hale"], ["Mort Kessler"]]) s = ntrSetRival(s, r, false);
  passDays(s, 60, () => 0.9);
  assert.ok(s.ntr.rivals["Rex Calloway"].won.includes("Rapi"));
  assert.ok(!s.ntr.rivals["Gonzo Barkley"].target && !s.ntr.rivals["Gonzo Barkley"].won.length); // out of play: idle
  s = ntrSetRival(s, "Rex Calloway", false);
  assert.deepEqual(s.relations.Rapi, before);
  assert.equal(ntrOwner(s, "Rapi"), null);
});

test("NTR mode: a story turn moves rivals on, and the one being watched furthest", () => {
  let s = setNtr({ ...fresh(), mature: true }, true);
  s = ntrSetTarget(ntrSetTarget(s, "Rex Calloway", "Rapi"), "Gonzo Barkley", "Anis");
  ntrTick(s, () => 0.5, 0.5, "Gonzo Barkley");
  const { "Rex Calloway": rex, "Gonzo Barkley": gonzo } = s.ntr.rivals;
  assert.ok(rex.heat > 0 && gonzo.heat >= rex.heat + 7);
  passDays(s, 14, () => 0.5);
  assert.ok(s.ntr.rivals["Gonzo Barkley"].won.includes("Anis")); // about two weeks to win her
});

test("NTR mode: no enemy encounters", () => {
  let s = setNtr({ ...fresh(), mature: true, location: "ruins", threat: { ruins: 100 } }, true);
  assert.ok(!rollEvents(s, () => 0).hints.some((h) => h.includes("closes in")));
  assert.equal(applyResult(s, { narration: "x", combat_start: { name: "Rapture", power: 30 } }, "go").pendingFight, undefined);
  s = setNtr(s, false);
  assert.ok(rollEvents(s, () => 0).hints.some((h) => h.includes("closes in")));
});

test("travel: anywhere on the surface, faster by vehicle and air, ships only on the coast, ambushes en route", () => {
  const s = fresh(); // at the Outpost
  const spot = { x: 300, y: 60 }; // just south of the Lift
  const d = Object.fromEntries(modesFor(s, spot).map(([m, , days]) => [m, days]));
  assert.ok(d.foot > d.vehicle && d.vehicle > d.air && !("ship" in d));
  const { state: there, text } = travel(s, spot, "foot", () => 0.99);
  assert.equal(there.location, "field");
  assert.ok(there.field.name.includes("The Lift") && there.field.threat > 60); // near the Lift: very dangerous
  assert.ok(text.includes("on foot") && !text.includes("ambush"));
  assert.ok(travel(s, spot, "foot", () => 0).text.includes("ambush"));
  const coast = { ...s, location: "bluewater" };
  assert.ok(modesFor(coast, { x: 560, y: 180 }).some(([m]) => m === "ship"));
  assert.ok(travel(there, "central").state.location === "central"); // back home through the Elevator
  const w = applyResult(s, { narration: "x", waypoints: [{ name: "Downed transport", x: 410, y: 95, note: "Recover the black box" }] }, "go");
  assert.deepEqual(w.waypoints.map((x) => [x.name, x.x, x.y]), [["Downed transport", 410, 95]]);
});

test("mission board: random surface missions sized to your strength; accepting marks the map; finishing pays", () => {
  const s = fresh();
  assert.equal(s.board.missions.length, 4);
  const weak = commandStrength(s);
  for (const m of s.board.missions) assert.ok(m.y <= 185 && m.power >= weak * 0.7 && m.power <= weak * 1.35);
  const strong = { ...s, squad: s.squad.map((m) => ({ ...m, power: m.power + 30 })), player: { ...s.player, level: 10, rank: 2 } };
  const avg = (b) => b.missions.reduce((a, m) => a + m.power, 0) / 4;
  assert.ok(avg(makeBoard(strong)) > avg(makeBoard(s)) + 25); // a stronger Commander gets harder missions
  const m = s.board.missions[3];
  const took = acceptMission(s, m.id);
  assert.ok(took.quests.at(-1).mission && took.waypoints.some((w) => w.name === m.title && w.x === m.x));
  assert.equal(took.board.missions.length, 3);
  const done = applyResult(took, { narration: "x", quests_update: [{ title: m.title, status: "completed" }] }, "go");
  assert.equal(done.player.credits, s.player.credits + m.credits);
  assert.equal(done.player.merit, s.player.merit + m.merit);
  assert.ok(!done.waypoints.some((w) => w.name === m.title));
});

test("travel: a big world, and vehicles stop at a mission's danger zone so you walk the rest", () => {
  const s = fresh(); // Outpost
  assert.ok(modesFor({ ...s, location: "crown" }, "north").find(([m]) => m === "foot")[2] >= 50); // crossing the surface on foot takes weeks
  const m = s.board.missions[3]; // Deadly: the biggest zone
  const took = acceptMission(s, m.id);
  const ride = modesFor(took, { x: m.x, y: m.y }).find(([x]) => x === "vehicle");
  assert.ok(ride[1].includes("edge"));
  const { state: atEdge, text } = travel(took, { x: m.x, y: m.y }, "vehicle", () => 0.99);
  assert.ok(text.includes("danger zone") && atEdge.field.name.startsWith("Edge of the danger zone"));
  const off = Math.hypot(atEdge.field.x - m.x, atEdge.field.y - m.y);
  assert.ok(off >= m.zone && off <= m.zone + 2); // right at the edge
  assert.deepEqual(modesFor(atEdge, { x: m.x, y: m.y }).map(([x]) => x), ["foot"]);
  const inside = travel(atEdge, { x: m.x, y: m.y }, "vehicle", () => 0.99).state; // falls back to walking
  assert.equal(Math.round(Math.hypot(inside.field.x - m.x, inside.field.y - m.y)), 0);
  assert.deepEqual(modesFor(inside, "outpost").map(([x]) => x), ["foot"]); // walk out, too
});

test("the AI is told the Commander's pronouns", () => {
  const as = (gender) => commanderPronouns(newGame({ name: "A", gender, stats: {} }));
  assert.match(as("female"), /a woman.*she\/her, never he\/him/);
  assert.match(as("male"), /a man.*he\/him/);
  assert.match(as("nonbinary"), /nonbinary.*they\/them/);
});
