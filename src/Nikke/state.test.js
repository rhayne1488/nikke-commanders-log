import test from "node:test";
import assert from "node:assert/strict";
import { NIKKES, LOCATIONS, YOUTHFUL } from "./data/world.js";
import { ABOUT, FORMS } from "./data/personas.js";
import { storyMove, STORY_QUESTS, looksHint, BG_PERKS, STARTER_SQUADS, conceive, applyItem, commanderPronouns, markerLive, missionFight, stripOptions, reputationOf, recruitChance, TENDENCIES, skinsOf, setSkin, SKIN_BOND, toggleDeploy, ARK_SPOTS, squadSpot, corrupt, earlyWipe, EARLY_WIPE_COST, applyResult, attemptRecruit, cheat, tagsToResult, findPerson, ntrOwner, ntrSetRival, ntrSetTarget, ntrTargets, ntrTick, rollEvents, setNtr, formOf, intimateActions, localsAt, migrate, missionOf, modesFor, makeBoard, acceptMission, commandStrength, worldTick, newGame, passDays, travel, travelDays } from "./state.js";
import { INTENTS, combatRound, endCombat, startCombat, weakTo } from "./combat.js";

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
  // The story can't complete a board mission: the game does, step by step (see the mission steps test).
  const early = applyResult(took, { narration: "x", quests_update: [{ title: m.title, status: "completed" }] }, "go");
  assert.equal(early.player.credits, s.player.credits);
  assert.equal(early.quests.at(-1).status, "active");
});

test("mission steps: zone, objective on foot, the fight, report back; the marker goes once the objective is done", () => {
  const s = fresh();
  const m = s.board.missions[1];
  let t = acceptMission(s, m.id);
  const q = () => t.quests.find((x) => x.title === m.title);
  const live = () => t.waypoints.filter((w) => markerLive(t, w)).map((w) => w.name);
  assert.deepEqual(q().steps.map((st) => st.kind), ["zone", "point", "fight", "return"]);
  assert.ok(live().includes(m.title));
  t = travel(t, { x: m.x, y: m.y }, "vehicle", () => 0.99).state; // vehicles stop at the zone's edge
  assert.equal(q().step, 1);
  assert.equal(missionFight(t), null);
  const walk = travel(t, { x: m.x, y: m.y }, "foot", () => 0.99);
  t = walk.state;
  assert.equal(q().step, 2);
  assert.match(walk.text, /reaches the objective/);
  const fight = missionFight(t);
  assert.equal(fight.power, m.power);
  // A story turn can't throw this mission's enemy at the squad somewhere else...
  const away = { ...t, location: "outpost" };
  assert.equal(applyResult(away, { narration: "x", combat_start: { name: fight.name, power: m.power } }, "go").pendingFight, undefined);
  // ...but here, beating it secures the objective and the marker disappears on its own.
  let c = startCombat(t, fight, () => 0.5);
  c.squad.forEach((x) => { x.power = 99; });
  for (let i = 0; i < 40 && !c.combat.over; i++) c = combatRound(c, "fire", () => 0.5);
  assert.equal(c.combat.over, "won");
  t = endCombat(c).state;
  assert.equal(q().step, 3);
  assert.deepEqual(live(), []);
  const paid = t.player.credits;
  t = travel(t, "outpost", "vehicle", () => 0.99).state;
  assert.equal(q().status, "completed");
  assert.equal(t.player.credits, paid + m.credits);
});

test("story quests: steps, a marker for the current step only, and it moves on when the story says so", () => {
  let s = applyResult(fresh(), { narration: "x", quests_new: [{ giver: "Shifty", title: "Signal", goal: "g", steps: ["Find the beacon", "Bring it back"] }],
    waypoints: [{ name: "Beacon", x: 200, y: 100, quest: "Signal" }] }, "go");
  const live = () => s.waypoints.filter((w) => markerLive(s, w)).map((w) => w.name);
  assert.deepEqual(live(), ["Beacon"]);
  s = applyResult(s, { narration: "x", quests_update: [{ title: "Signal", step_done: true }] }, "go");
  assert.equal(s.quests.at(-1).step, 1);
  assert.deepEqual(live(), []);
  s = applyResult(s, { narration: "x", quests_update: [{ title: "Signal", step_done: true }] }, "go");
  assert.equal(s.quests.at(-1).status, "completed");
});

test("options the reply repeats at the end of its narration are cut", () => {
  const opts = ["Ask Rapi about it", "Head out"];
  assert.equal(stripOptions("Rapi nods.\n\n**Options:**\n1. Ask Rapi about it\n2. Head out", opts), "Rapi nods.");
  assert.equal(stripOptions("Rapi nods.\n\n- Ask Rapi about it\n- **Head out**", opts), "Rapi nods.");
  assert.equal(stripOptions("Rapi nods.\n\nWhat do you do, Commander?", opts), "Rapi nods.\n\nWhat do you do, Commander?");
});

test("reputation: fame sways some Nikkes, puts others off, and leaves most unmoved", () => {
  const s = fresh();
  const famous = { ...s, player: { ...s.player, rank: 4 }, deeds: Array.from({ length: 12 }, () => ({ kind: "saved", notoriety: 2, targets: [] })) };
  assert.ok(reputationOf(famous) >= 85 && reputationOf(s) === 0);
  assert.ok(recruitChance(famous, "Mint") - recruitChance(s, "Mint") > recruitChance(famous, "Rapi") - recruitChance(s, "Rapi"));
  assert.ok(recruitChance(famous, "Crow") - recruitChance(s, "Crow") < recruitChance(famous, "Delta") - recruitChance(s, "Delta"));
});

test("lovers get a tendency toward the Commander that stays", () => {
  let s = applyResult(fresh(), { narration: "x", relationship_changes: [{ name: "Rapi", change: 10, bond: "lover" }] }, "go", () => 0);
  assert.equal(s.relations.Rapi.tendency, TENDENCIES[0]);
  s = applyResult(s, { narration: "x", relationship_changes: [{ name: "Rapi", change: 1, bond: "devoted" }] }, "go", () => 0.99);
  assert.equal(s.relations.Rapi.tendency, TENDENCIES[0]);
  assert.equal(applyResult(fresh(), { narration: "x", relationship_changes: [{ name: "Anis", change: 5, bond: "friend" }] }, "go").relations.Anis.tendency, undefined);
});

test("costumes: only real wiki costumes, only once she's close enough", () => {
  const s = fresh();
  const skin = skinsOf("Rapi")[0];
  assert.ok(skin);
  assert.equal(setSkin(s, "Rapi", skin), s); // bond too low
  const close = { ...s, squad: s.squad.map((m) => (m.name === "Rapi" ? { ...m, bond: SKIN_BOND } : m)) };
  assert.equal(setSkin(close, "Rapi", skin).squad[0].skin, skin);
  assert.equal(setSkin(close, "Rapi", "Made Up"), close);
});

test("standby Nikkes stay in the Ark on their own; deployed ones follow the Commander", () => {
  let s = toggleDeploy(fresh(), "Neon");
  s = travel(s, "ruins", "vehicle", () => 0.99).state;
  const neon = s.squad.find((m) => m.name === "Neon");
  assert.ok(ARK_SPOTS.includes(squadSpot(s, neon)));
  assert.equal(squadSpot(s, s.squad[0]), "ruins");
  s = toggleDeploy(s, "Neon");
  assert.equal(squadSpot(s, s.squad.find((m) => m.name === "Neon")), "ruins");
});

test("swarms: weak Raptures come many at once, strong ones alone", () => {
  assert.ok(startCombat(fresh(), { name: "Rapture pack", power: 15 }).combat.count > 3);
  assert.equal(startCombat(fresh(), { name: "Rapture", power: 60 }).combat.count, 1);
  const swarm = startCombat(fresh(), { name: "Rapture pack", power: 20 }, () => 0.5);
  assert.ok(INTENTS[swarm.combat.intent.kind] && ["swarm", "rush", "cluster"].includes(swarm.combat.intent.kind));
});

test("an early memory wipe ends Corruption and only forgets the days since", () => {
  let s = { ...fresh(), location: "central" };
  s.squad[0].bond = 30;
  corrupt(s.squad[0], 20, s.day);
  s.squad[0].bond = 45;
  const w = earlyWipe(s, "Rapi");
  assert.equal(w.squad[0].corruption, 0);
  assert.equal(w.squad[0].bond, 30);
  assert.equal(w.player.credits, s.player.credits - EARLY_WIPE_COST);
  assert.equal(earlyWipe({ ...s, location: "outpost" }, "Rapi").squad[0].corruption, 20); // only in the Ark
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

test("pregnancy: a real risk unprotected, almost none protected, never for the childlike", () => {
  const s = { ...newGame({ name: "A", gender: "male", mature: true, stats: {} }) };
  assert.ok(conceive(s, "Rapi", false, () => 0.2)); // 20% roll under the 25% risk
  assert.ok(s.pregnant.Rapi && s.conception.name === "Rapi");
  assert.ok(!conceive(s, "Rapi", false, () => 0)); // already pregnant
  assert.ok(!conceive(s, "Anis", true, () => 0.05)); // protected: only 2%
  assert.ok(conceive(s, "Anis", true, () => 0.01));
  assert.ok(!conceive(s, [...YOUTHFUL][0], false, () => 0));
  assert.ok(!conceive(newGame({ name: "B", gender: "male", stats: {} }), "Rapi", false, () => 0)); // mature off
  assert.ok(!conceive(newGame({ name: "C", gender: "female", mature: true, stats: {} }), "Rapi", false, () => 0));
  // The story reports it; the game rolls.
  const r = applyResult(newGame({ name: "D", gender: "male", mature: true, stats: {} }), { narration: "…", intimacy: [{ name: "Neon", protected: false }] }, "", () => 0);
  assert.ok(r.pregnant.Neon);
});

test("backgrounds, starting squads, ironman and seeded boards", () => {
  const heir = newGame({ name: "A", background: "Big Three Heir", stats: { charm: 10 } });
  assert.equal(heir.player.credits, 3000 + BG_PERKS["Big Three Heir"].credits);
  assert.equal(heir.player.stats.charm, 12);
  const vet = newGame({ name: "A", background: "Disgraced Veteran", stats: {} });
  assert.ok(reputationOf(vet) >= 10);
  assert.equal(STARTER_SQUADS[0][0], "Counters");
  const [name, members] = STARTER_SQUADS.find(([n]) => n !== "Counters");
  const alt = newGame({ name: "A", squad: name, ironman: true, stats: {} });
  assert.deepEqual(alt.squad.map((m) => m.name), members);
  assert.ok(alt.ironman && alt.startSquad === name && members.every((m) => !YOUTHFUL.has(m)));
  const titles = (seed) => newGame({ name: "A", seed, stats: {} }).board.missions.map((m) => m.title).join();
  assert.equal(titles("abc"), titles("abc"));
  assert.notEqual(titles("abc"), titles("xyz"));
});

test("board missions have a deadline; bond milestones ask for a scene", () => {
  const s = fresh();
  const took = acceptMission(s, s.board.missions[0].id);
  const q = took.quests.at(-1);
  assert.ok(q.mission.due > s.day);
  const late = structuredClone(took);
  passDays(late, q.mission.due - late.day + 1);
  assert.equal(late.quests.at(-1).status, "failed");
  const r = applyResult(fresh(), { narration: "…", squad_changes: [{ name: "Rapi", bond: 15 }] }, "");
  assert.deepEqual(r.bondScenes, [{ name: "Rapi", bond: 25 }]);
  assert.deepEqual(applyResult(r, { narration: "…" }, "").bondScenes, []);
});

test("formations trade damage; the Codex learns weaknesses", () => {
  const fight = (formation) => { const s = startCombat({ ...fresh(), formation }, { name: "Test Rapture", power: 40, element: "Fire" }, () => 0.5); return s; };
  const dmg = (s) => 100 - combatRound(s, "fire", () => 0.5).combat.hp;
  assert.ok(dmg(fight("assault")) > dmg(fight("balanced")) && dmg(fight("balanced")) > dmg(fight("defensive")));
  assert.equal(fight("balanced").intel["Test Rapture"], "Fire");
  assert.equal(weakTo("Fire"), "Water");
});

test("mission work with the squad raises their bond and attitude", () => {
  const s = fresh();
  s.squad[2].deployed = false; // standby misses out
  const took = acceptMission(s, s.board.missions[0].id);
  const m = took.quests.at(-1).mission;
  const there = travel(took, { x: m.x, y: m.y }, "foot", () => 0.99).state; // zone + objective: two steps
  assert.equal(there.squad[0].bond, s.squad[0].bond + 2);
  assert.equal(there.squad[2].bond, s.squad[2].bond);
  const won = endCombat(combatRound({ ...startCombat(there, missionFight(there)), combat: { ...startCombat(there, missionFight(there)).combat, hp: 1 } }, "fire", () => 0.9)).state;
  const home = travel(won, "outpost", "foot", () => 0.99).state;
  assert.equal(home.quests.at(-1).status, "completed");
  assert.equal(home.squad[0].bond, s.squad[0].bond + 4 + 4); // fight + return steps, then +4 on completion
  assert.equal(home.relations[s.squad[0].name].attitude, s.relations[s.squad[0].name].attitude + 5);
  // A story step reached across travel still earns its milestone scene on the next turn.
  const near = structuredClone(fresh()); near.squad[0].bond = 24; near.squad[0].sceneAt = 0;
  near.squad[0].bond = 26;
  assert.deepEqual(applyResult(near, { narration: "…" }, "").bondScenes, [{ name: near.squad[0].name, bond: 25 }]);
});

test("people sometimes notice the Commander's looks", () => {
  const s = newGame({ name: "A", look: "a beauty amongst beauties, scar over one eye", stats: {} });
  assert.match(looksHint(s, () => 0), /beauty amongst beauties/);
  assert.equal(looksHint(s, () => 0.9), ""); // not every turn
  assert.equal(looksHint({ ...s, present: [] }, () => 0), ""); // nobody to see
  assert.equal(looksHint(newGame({ name: "B", stats: {} }), () => 0), ""); // no appearance given
});

test("the story can't re-issue an active mission; travel records the trip", () => {
  const s = fresh();
  const took = acceptMission(s, s.board.missions[0].id);
  const title = took.quests.at(-1).title;
  const again = applyResult(took, { narration: "…", quests_new: [{ title: title.toUpperCase(), giver: "Shifty", goal: "same", steps: ["a", "b"] }] }, "");
  assert.equal(again.quests.filter((q) => q.status === "active").length, 1);
  // A save that already has the copy loses it on load.
  const dup = structuredClone(took);
  dup.quests.push({ title, giver: "Shifty", goal: "copy", status: "active", day: 1, steps: [{ kind: "story", text: "x", done: false }], step: 0 });
  assert.deepEqual(migrate(dup).quests.filter((q) => q.title === title).map((q) => !!q.mission), [true]);
  const m = took.quests.at(-1).mission;
  const t = travel(took, { x: m.x, y: m.y }, "vehicle", () => 0.99).state.trip;
  assert.equal(t.mode, "vehicle");
  assert.ok(t.edge && t.km > 0 && t.from === "Outpost" && t.turn === took.turns);
  assert.equal(travel(fresh(), "central", "vehicle", () => 0.99).state.trip.mode, "transit");
});

test("pregnancy test cheats", () => {
  const s = newGame({ name: "A", gender: "male", mature: true, stats: {} });
  assert.ok(cheat(s, "conceive", "Rapi").pregnant.Rapi);
  assert.equal(cheat(s, "conceive", [...YOUTHFUL][0]), s); // still refused
  const sure = cheat(s, "sure");
  assert.ok(conceive(sure, "Anis", true, () => 0.99)); // protected and a bad roll, still conceives
});

test("NTR rivals can get the women they win pregnant", () => {
  const rival = "Gonzo Barkley";
  let s = setNtr(newGame({ name: "A", gender: "female", mature: true, stats: {} }), true);
  // A female Commander can't, but a rival can.
  const r = applyResult(s, { narration: "…", intimacy: [{ name: "Rapi", protected: false, with: "gonzo barkley" }, { name: "Anis", protected: false }] }, "", () => 0);
  assert.deepEqual(r.pregnant, { Rapi: { day: r.day, father: rival } });
  assert.equal(r.conception.father, rival);
  assert.ok(!conceive(structuredClone(s), [...YOUTHFUL][0], false, () => 0, rival));
  assert.ok(!conceive(newGame({ name: "B", mature: true, stats: {} }), "Rapi", false, () => 0, rival)); // NTR off
  // Taking him out of play, or NTR mode off, undoes it.
  assert.equal(ntrSetRival(r, rival, false).pregnant.Rapi, undefined);
  assert.equal(setNtr(r, false).pregnant.Rapi, undefined);
});

test("the story can't pull the Commander off a marker, or flood the quest list", () => {
  const s = fresh();
  const m = s.board.missions[0];
  const there = travel(acceptMission(s, m.id), { x: m.x, y: m.y }, "vehicle", () => 0.99).state;
  assert.equal(there.location, "field");
  // The narrator names the Outpost or a landmark with no time passing: the Commander stays put.
  assert.equal(applyResult(there, { narration: "…", location: "outpost" }, "").location, "field");
  const landmark = Object.keys(LOCATIONS).find((id) => LOCATIONS[id].region === "surface");
  assert.equal(applyResult(there, { narration: "…", location: landmark }, "").location, "field");
  // A real trip the days cover still moves them.
  assert.equal(applyResult(there, { narration: "…", location: "outpost", day_advance: 5 }, "").location, "outpost");
  // Moving around the Ark the same day is fine.
  assert.ok(storyMove({ ...fresh(), location: "central" }, "tetra", 0));
  assert.ok(!storyMove(fresh(), "central", 0)); // the Elevator takes a day
  // Quests: one per reply, with a giver, at most STORY_QUESTS open.
  const q = (t, giver = "Shifty") => ({ title: t, giver, goal: "g" });
  let r = applyResult(fresh(), { narration: "…", quests_new: [q("A"), q("B")] }, "");
  assert.deepEqual(r.quests.map((x) => x.title), ["A"]);
  assert.equal(applyResult(fresh(), { narration: "…", quests_new: [q("A", "")] }, "").quests.length, 0);
  for (const t of ["B", "C", "D"]) r = applyResult(r, { narration: "…", quests_new: [q(t)] }, "");
  assert.equal(r.quests.length, STORY_QUESTS);
});

test("a finished mission doesn't come back: not from the story, its markers or the board", () => {
  let s = fresh();
  s = applyResult(s, { narration: "…", quests_new: [{ title: "Find Delta", giver: "Shifty", goal: "g" }] }, "");
  s = applyResult(s, { narration: "…", quests_update: [{ title: "Find Delta", status: "completed" }] }, "");
  const again = applyResult(s, { narration: "…", quests_new: [{ title: "find delta", giver: "Shifty", goal: "g" }], waypoints: [{ name: "Find Delta", x: 100, y: 50 }, { name: "Camp", x: 90, y: 40, quest: "Find Delta" }] }, "");
  assert.deepEqual(again.quests.map((q) => q.status), ["completed"]);
  assert.equal(again.waypoints.length, 0);
  // The board never deals a title you've already had, nor the same one twice.
  const had = structuredClone(fresh());
  const titles = had.board.missions.map((m) => m.title);
  had.quests = titles.map((title) => ({ title, status: "completed" }));
  for (let i = 0; i < 20; i++) {
    const b = makeBoard(had).missions.map((m) => m.title);
    assert.ok(b.every((t) => !titles.includes(t)) && new Set(b).size === b.length);
  }
});
