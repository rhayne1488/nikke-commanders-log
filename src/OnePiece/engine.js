// One Piece RPG engine: builds the Game Master prompt and runs one AI turn.
import { callAI } from "../Game/AI/main.jsx";
import { extractJsonPayload } from "../Game/AI/gameplay.js";
import {
  ANCIENT_WEAPONS, BACKGROUNDS, BONDS, CREW_ROLES, ERAS, FACTIONS, SEAT_TITLES, SHOP, WARLORD_ERAS, LOCATIONS, MINORS, RACES, RANKS, ROAD_PONEGLYPHS, SEAS, SHIP_UPGRADES, SHIPS, STYLES, TREASURE,
} from "./data/world.js";
import {
  DEED_KINDS, HAKI_KEYS, RULE_STYLES, ruleOf, territories, rivalEnd, gearDef, dyingList, wgLosses, STAT_KEYS, applyResult, controlOf, difficultyOf, hasPoneglyphReader, isWarlord, isEmperor, atWarWithWG, titlesOf, rosterFor, factionFame, overusedCast, fameOf, hakiCap, statMod, xpToNext, findCanonFruit, findCharacter, isWorldGov, loyaltyRule, memoryOf, powerOf,
  missionOf, whereOf,
  captives, persuasion,
  linked,
  onlyAlive,
  route,
  fleetOfficers, subordinates, hierarchyOf, alliedCrews,
} from "./state.js";
import { ARC_STAGES, applyEventResult, applyVoyage, rollEvents } from "./events.js";
import { knownTechniques } from "./combat.js";
import { fruitTier, tierText } from "./data/fruitPassives.js";

const describeChar = (c) =>
  `- ${c.name}${c.epithet ? ` "${c.epithet}"` : ""} [${FACTIONS[c.faction]?.name || c.faction}; power ${c.power}/100; bounty ${c.bounty ? c.bounty.toLocaleString() : "none/unknown"}] Personality: ${c.personality}. Abilities: ${c.abilities || "none notable"}.`;

function allegianceText(state) {
  const a = state.allegiance;
  if (a.faction === "own") return `Captain of their own pirate crew${state.crewName ? `, the ${state.crewName}` : " (crew not yet named)"}.`;
  if (a.faction === "independent") return "Unaffiliated — sails under no flag.";
  const f = FACTIONS[a.faction];
  const ladder = RANKS[a.faction] || RANKS.pirate;
  return `Member of the ${f?.name || a.faction}${a.rank ? `, rank: ${a.rank}` : ""}${a.captain ? `, serving under ${a.captain}` : ""}. Merit ${a.merit}. Rank ladder: ${ladder.join(" → ")}.`;
}

const rulerName = (state, loc) => {
  const who = controlOf(state, loc);
  return who === null ? "nobody" : who === "own" ? (isWorldGov(state) ? "the player, as its Government protector" : `the player's crew${state.crewName ? ` (${state.crewName})` : ""}`) : FACTIONS[who]?.name || who;
};

function buildSystemPrompt(state) {
  const p = state.player;
  const loc = LOCATIONS[state.location];
  const era = ERAS.find((e) => e.id === state.era) || ERAS[0];
  const locals = rosterFor(state.era).filter((c) => whereOf(state, c) === state.location).slice(0, 30);
  // Crewmates are shown as the player's crew, not their old faction.
  const present = state.present.map((n) => findCharacter(n, state.era)).filter(Boolean)
    .map((c) => (state.crew.some((m) => m.name === c.name) ? { ...c, faction: "independent", epithet: `${c.epithet ? `${c.epithet}; ` : ""}now in the player's crew` } : c));
  const crew = state.crew.map((m) => {
    const c = findCharacter(m.name, state.era);
    const rule = loyaltyRule(m.name, state.era);
    const trust = m.bonded ? " [BONDED FOR LIFE — never deserts or betrays]" : rule.cap < 100 ? ` [loyalty can never exceed ${rule.cap}: ${rule.note}]` : "";
    const growth = `power ${m.power}; Haki A${m.haki?.armament || 0}/O${m.haki?.observation || 0}/C${m.haki?.conqueror || 0}${m.style ? `; now fights as a ${STYLES.find((x) => x.id === m.style)?.name}` : ""}`;
    const mission = missionOf(state, m.name);
    const away = mission ? ` [AWAY ON A MISSION: ${mission.goal}; back around Day ${mission.until} — NOT with the player, never in scenes until the game says they're back]` : "";
    return `- ${m.name} (${m.role}; morale ${m.morale}, loyalty ${m.loyalty}; bounty ${m.bounty.toLocaleString()}; ${growth})${away}${trust}${m.revived ? ` [revived as a ${m.revived}]` : ""}${c ? `: ${c.personality}${c.abilities ? ` Canon abilities: ${c.abilities}.` : ""}` : ""}`;
  });
  const relations = Object.entries(state.relations).slice(-25)
    .map(([n, r]) => `- ${n}: ${r.attitude > 0 ? "+" : ""}${r.attitude}${r.bond ? ` [${r.bond}]` : ""} (${r.note || ""})`);
  const fame = fameOf(state);
  const deedLine = (d) => `Day ${d.day}: ${d.text}`;
  const publicDeeds = state.deeds.filter((d) => d.notoriety >= 2).slice(-12);
  const standings = Object.entries(state.factions).filter(([, v]) => v !== 0)
    .map(([id, v]) => `- ${FACTIONS[id]?.name || id}: ${v > 0 ? "+" : ""}${v}`);
  // Memory for everyone in the scene plus locals the player has history with.
  const knowers = [...new Set([...present.map((c) => c.name),
    ...locals.filter((c) => state.relations[c.name] || state.deeds.some((d) => d.targets.includes(c.name))).map((c) => c.name)])];
  const memories = knowers.map((n) => {
    const m = memoryOf(state, n);
    const parts = [];
    if (m.relation) parts.push(`attitude ${m.relation.attitude}${m.relation.bond ? ` [${m.relation.bond}]` : ""} (${m.relation.note})`);
    if (m.standing) parts.push(`player's standing with their faction ${m.standing}`);
    if (m.personal.length) parts.push(`what the player did to them: ${m.personal.map(deedLine).join("; ")}`);
    if (m.toFaction.length) parts.push(`what the player did to their comrades: ${m.toFaction.map(deedLine).join("; ")}`);
    return parts.length ? `- ${n}: ${parts.join(" | ")}` : "";
  }).filter(Boolean);
  const canonFruit = findCanonFruit(p.fruit);
  const ship = SHIPS.find((x) => x.id === state.ship.type);
  const upgrades = state.ship.upgrades.map((id) => SHIP_UPGRADES.find((u) => u.id === id)?.name).filter(Boolean);
  const quests = state.quests.filter((q) => q.status === "active");
  const moved = Object.entries(state.whereabouts).map(([n, l]) => `${n} → ${LOCATIONS[l]?.name || l}`);
  const filledRoles = new Set(state.crew.map((m) => m.role));
  const missingRoles = ["Navigator", "Cook", "Doctor", "Shipwright"].filter((r) => !filledRoles.has(r));

  return `You are the Game Master of an open-world role-playing game set in the world of the anime/manga ONE PIECE. Narrate vividly in the spirit of the series: adventure, humor, friendship, loyalty, betrayal, love, dreams, and real danger.

ERA: ${era.label}. ${era.note}
DIFFICULTY: ${difficultyOf(state).label} — ${difficultyOf(state).desc} Tune danger, enemy competence and luck to match.
The character lists below are already adjusted to this era (who is alive, a child, on which crew, where). Follow canon for this era for anyone else too: nobody may appear who is dead or not yet born in it, and crews only contain members who had joined by then.

THE PLAYER CHARACTER (the player controls ONLY this person):
Name: ${p.name}${p.epithet ? ` "${p.epithet}"` : ""} | ${p.gender}, ${RACES.find((r) => r.id === p.race)?.name || p.race} from ${SEAS[p.origin]?.name || p.origin}${RACES.find((r) => r.id === p.race)?.trait ? ` (${RACES.find((r) => r.id === p.race).trait})` : ""}
Look: ${p.appearance} | Background: ${p.affiliation}${BACKGROUNDS[p.affiliation] ? ` — ${BACKGROUNDS[p.affiliation].note}` : ""}${p.poneglyphReader ? " (CAN READ PONEGLYPHS)" : ""} | Fighting style: ${STYLES.find((s) => s.id === p.style)?.name || p.style}
Dream: ${p.dream} | Devil Fruit: ${p.fruit ? `${p.fruit}${fruitTier(p.fruit) ? ` [${fruitTier(p.fruit)} tier]` : ""}` : "none (can swim)"}${p.extraFruits.length ? ` + ${p.extraFruits.join(" + ")} (a body that holds several fruits, like Blackbeard)` : ""}${p.bodyKnown && !p.extraFruits.length ? (p.multiFruit ? " | Doctors found the player's body could survive a second Devil Fruit." : " | Doctors confirmed a second Devil Fruit would kill the player.") : ""}${canonFruit ? ` — ${canonFruit[1]}: ${canonFruit[3]}. In this timeline the PLAYER has this fruit, so ${canonFruit[2]} never ate it and has a different (or no) power; keep their personality the same.` : ""}
Level ${p.level}/20 (XP ${p.xp}/${xpToNext(p.level)}) — levels come only from real achievements, granted by the game.
Ability scores (D&D style: 10 average, 18 exceptional, 20 peak): ${STAT_KEYS.map((k) => `${k} ${p.stats[k]} (${statMod(p.stats[k]) >= 0 ? "+" : ""}${statMod(p.stats[k])})`).join(", ")} | Haki levels (0-5; Armament 2+ coats all the player's attacks automatically; current cap ${hakiCap(p.level)} at this level): ${HAKI_KEYS.map((k) => `${k} ${p.haki[k]}`).join(", ")}
Training progress (XP to next level /100): ${HAKI_KEYS.map((k) => `${k} ${state.training[k]}`).join(", ")}${p.fruit ? ` | Fruit mastery ${state.training.fruit}/100${state.training.awakened ? " (AWAKENED)" : ""}` : ""}
Combat power: ${powerOf(p)}/100 | HP ${p.hp}/${p.maxHp} | Bounty ${p.bounty.toLocaleString()} berries${state.bountyNews ? ` (NEW poster from day ${state.bountyNews.day}: only people who have read the newspaper know it yet; everyone else still knows the player as ${state.bountyNews.from ? `฿${state.bountyNews.from.toLocaleString()}` : "an unknown with no bounty"})` : ""}${state.bountyPending ? " (the Government is already re-rating the player; a new poster comes when the game issues it)" : ""} | Wallet ${p.berries.toLocaleString()} berries
Items: ${p.items.join(", ") || "none"} (items the game knows, use these exact names in items_gained/items_lost when they fit: ${[...SHOP.filter((x) => !x.instant), ...TREASURE].map((x) => x.name).join(", ")}; the game handles using, equipping and selling them)
Gear: ${Object.values(p.gear || {}).map((id) => gearDef(id)?.name).filter(Boolean).join(", ") || "none"}${state.player.items.includes("Den Den Mushi") ? " | Has a Den Den Mushi (can phone allies)" : ""}
Named techniques the player knows (use these names when they fight): ${knownTechniques(state).map((t) => t.name).join(", ") || "none yet"}
Day ${state.day} of the journey.${state.predecessors.length ? `\nINHERITED WILL: the player took over from fallen captain${state.predecessors.length > 1 ? "s" : ""} ${state.predecessors.map((x) => `${x.name}${x.epithet ? ` "${x.epithet}"` : ""} (died Day ${x.day})`).join(", then ")}. The crew and the world remember them.` : ""}

ALLEGIANCE: ${allegianceText(state)}
TERRITORY: ${territories(state).map((l) => `${LOCATIONS[l].name} (${RULE_STYLES[ruleOf(state, l)].label.toLowerCase()})`).join(", ") || "none"} — protected islands love the player and defend themselves; tribute islands accept the tax; tyrant islands fear and hate the player and plot revolt. An Emperor's seat and lands fall only when the Emperor AND their top commanders are beaten (the game decides it); never hand them over in the story.
TITLES: ${titlesOf(state).map((t) => SEAT_TITLES[t]).join(", ") || "none"}${isWarlord(state) ? ` — as a Warlord the player is a legal pirate and one of the Three Great Powers (Marines, Warlords, Emperors) that balance the seas. Warlords are NOT members of the World Government: they keep their own crew, flag and captaincy, hold no Government rank, and are bound to it only by treaty; never give them a Government faction or rank. Others may distrust the title, but nobody, crewmates included, should call them the Government's lapdog, servant or lackey. Bounty frozen, the Marines leave them alone, and they may plunder, fight and ignore the Government's everyday requests and orders like every canon Warlord (refusing is no betrayal and costs nothing). ${state.warlordCall ? "RIGHT NOW the Government has SUMMONED its Warlords to a war under threat of losing their seats: if the player refuses or stays away, set warlord_revoked true." : "Only set warlord_revoked if the player commits a world-shaking crime against the Government itself (like Crocodile's coup in Alabasta); the only other way is refusing the Government's summons to the one great war, which the game raises."}` : ""}${isEmperor(state) ? (atWarWithWG(state)
  ? " — as an Emperor AT WAR with the World Government (the player recently struck down its people): Marines, CP agents and Admirals may hunt them."
  : " — as an Emperor the player is a balancing power: the World Government sends NO Marines, CP agents, Admirals or Buster Calls after them unless the player attacks the World Government first. Ordinary Marines avoid provoking their crew.") : ""}
WORLD ORDER (these seats are game-tracked; people only lose them when the game says so): Four Emperors: ${state.seats.emperor.join(", ") || "none"} | Fleet Admiral: ${state.seats.fleetAdmiral.join(", ")} | Admirals: ${state.seats.admiral.join(", ")} | Seven Warlords: ${WARLORD_ERAS.has(state.era) ? state.seats.warlord.join(", ") || "vacant" : "the system doesn't exist in this era"}${state.seats.pirateKing?.length ? ` | Pirate King: ${state.seats.pirateKing[0]}` : ""}
${isWorldGov(state) ? "The player serves the World Government side: they earn merit (not bounties) for capturing pirates, completing missions and obeying orders; the game promotes them automatically when their merit is high enough, so award merit and don't change their rank yourself (seats like Admiral are won by beating the holder). Superiors give orders; disobeying costs merit; defecting is betrayal and earns a bounty." : ""}

SHIP: ${state.ship.name ? `"${state.ship.name}", ` : ""}${ship?.name} (hull ${state.ship.hull}/${state.ship.maxHull})${upgrades.length ? `; upgrades: ${upgrades.join(", ")}` : ""}${state.ship.note ? `; ${state.ship.note}` : ""}
${missingRoles.length ? `Crew roles still missing: ${missingRoles.join(", ")} (long voyages are dangerous without them).` : ""}

CURRENT LOCATION: ${loc?.name || state.location} (${SEAS[loc?.sea]?.name || ""}) — ${loc?.desc || ""}
SEA ROUTES: from here the player can sail straight to: ${Object.keys(LOCATIONS).filter((id) => linked(state.location, id)).map((id) => LOCATIONS[id].name.split(" (")[0]).join(", ")}. Anywhere else takes several voyages along a route (Blues → Reverse Mountain → Paradise → Sabaody → dive to Fish-Man Island → New World, or across the Calm Belt); if the player heads farther, narrate only the voyage to the next island on the way and set "location" to it — the game enforces this.
${state.voyage ? `VOYAGE: the player is bound for ${LOCATIONS[state.voyage.to].name}; next stop on the route: ${LOCATIONS[route(state.location, state.voyage.to, state)[0]].name}.${state.voyage.go ? " They are SETTING SAIL this turn: the game moves them to that next stop, so narrate leaving and the voyage there." : ""} Islands on the way are only stops: don't start an island arc until they reach ${LOCATIONS[state.voyage.to].name}.\n` : ""}SEA LORE: a New World Log Pose has three needles, and the one that swings wildest points to the most dangerous island. Den Den Mushi: Black ones eavesdrop, White ones block eavesdropping, a Golden one calls a Buster Call, Visual ones project images. A close, bonded friend may give the player a Vivre Card (paper that creeps toward its owner and burns as they weaken): add it to items_gained named exactly "Vivre Card: <their canon name>".
${onlyAlive(state) ? "The player's wanted poster reads ONLY ALIVE: the Government wants them alive for what they can read. Marines and bounty hunters try to capture them, never to kill.\n" : ""}Ruled by: ${rulerName(state, state.location)}. Nearby rulers: ${Object.keys(LOCATIONS).filter((id) => LOCATIONS[id].sea === loc?.sea && id !== state.location).slice(0, 8).map((id) => `${LOCATIONS[id].name.split(" (")[0]}: ${rulerName(state, id)}`).join("; ")}
Canon characters here now:
${locals.map(describeChar).join("\n") || "- (no major named characters; minor locals, Marines or pirates may appear)"}
Characters currently in the scene:
${present.map(describeChar).join("\n") || "- nobody notable"}
Canon characters who have moved during this game: ${moved.join("; ") || "none"}
On their way (not here yet — don't put them in the scene before they arrive): ${Object.entries(state.enroute).map(([n, r]) => `${n} → ${LOCATIONS[r.to]?.name} (arrives day ${r.arrive})`).join("; ") || "nobody"}

FLEET (subordinate crews under the player's command): ${state.fleet.map((u) => `${u.name}${u.org ? " (UNDERWORLD ORGANIZATION the player took over: its agents work for them in the shadows, not as crewmates)" : ""} — ${u.size} members, led by ${u.leader}, orders: ${u.order}${fleetOfficers(state, u).length ? `; officers: ${fleetOfficers(state, u).join(", ")}` : ""}`).join("; ") || "none"}${subordinates(state).length ? ` — every officer named here is the player's SUBORDINATE (not a crewmate): they answer to the player, follow orders and don't turn on them unless the story earns it` : ""}
${isEmperor(state) && hierarchyOf(state).length ? `HIERARCHY (the player, an Emperor, set these ranks; highest first — people treat each other by rank): ${hierarchyOf(state).map((r) => `${r.name}: ${r.members.join(", ") || "vacant"}`).join(" > ")}
` : ""}

CREW${state.crewName ? ` (${state.crewName})` : ""}:
${crew.join("\n") || "- no crew yet"}

RELATIONSHIPS (-100 hate .. +100 devoted; [bond]):
${relations.join("\n") || "- none yet"}
Allies: ${state.allies.join(", ") || "none"}${alliedCrews(state).length ? ` | ALLIED CREWS (allied through their leader; every member is the player's ally even if they personally dislike them): ${alliedCrews(state).map((x) => `${x.leader}'s crew: ${x.members.join(", ")}`).join("; ")}` : ""}
CAPTIVES (held prisoner by the player; they can't fight or leave unless the story frees them — when one is ransomed, released, handed over or escapes, list them in captives_released (and in character_moves if you know where they go)): ${captives(state).map((n) => persuasion(state, n) ? `${n} (${persuasion(state, n).by} has been talking with them since Day ${persuasion(state, n).since}, slowly winning them over)` : n).join(", ") || "none"}
${!state.rival ? "" : rivalEnd(state) ? `FORMER RIVAL: ${state.rival.name} "${state.rival.epithet}" is finished (${rivalEnd(state)}). Never bring them back: no return, clone, revival or replacement rival.` : `RIVAL: ${state.rival.name} "${state.rival.epithet}" (an original character, ${state.rival.seen ? "already met" : "not met yet"}) — always slightly stronger than the player. Beaten twice, killed or captured, the rivalry ends for good.`}

ACTIVE QUESTS (requests from characters):
${quests.map((q) => `- "${q.title}" for ${q.giver}: ${q.goal} (reward: ${q.reward})`).join("\n") || "- none"}

ISLAND ARC: ${state.arc ? `"${state.arc.title}" — stage ${state.arc.stage + 1}/4 (${ARC_STAGES[state.arc.stage]}). Villain: ${state.arc.villain} (power ${state.arc.villainPower}). ${state.arc.hook}` : "none active"}
Arcs finished: ${state.arcs.slice(-6).map((a) => `"${a.title}" at ${LOCATIONS[a.location]?.name} (${a.outcome})`).join("; ") || "none"}
${state.bigEvent ? `BIG EVENT IN PROGRESS: ${state.bigEvent.title} — ${state.bigEvent.desc}` : ""}
DEVIL FRUIT RUMORS: ${state.fruitRumors.map((r) => `${r.fruit}${fruitTier(r.fruit) ? ` [${fruitTier(r.fruit)} tier]` : ""} at ${LOCATIONS[r.location]?.name}${r.seeker ? ` (${r.seeker} is hunting it too${r.why ? `, ${r.why}` : ""})` : ""}`).join("; ") || "none"}
Crew who haven't shared their backstory yet: ${state.crew.filter((m) => m.story !== "told").map((m) => m.name).join(", ") || "none"}

MAIN QUEST — Road Poneglyphs (all four reveal Laugh Tale): ${ROAD_PONEGLYPHS.map((r) => `${r.name}: ${state.poneglyphs[r.id] ? "OBTAINED & READ" : state.poneglyphRubbings[r.id] ? "RUBBING (nobody can read it yet)" : r.note}`).join(" | ")}
Poneglyph reader in the party: ${hasPoneglyphReader(state) ? "yes" : "NO — Poneglyphs are unreadable stone to them; finding Robin, a Kozuki, or someone who hears the Voice of All Things matters"}
ANCIENT WEAPONS: ${ANCIENT_WEAPONS.map((w) => `${w.name} (${state.ancientWeapons[w.id]}): ${w.note}`).join(" | ")}
${p.willOfD ? "The player carries the initial D. — the Will of D. The World Government's highest powers fear that name." : ""}${p.voiceKnown ? " The player HEARS THE VOICE OF ALL THINGS (Sea Kings, Poneglyphs, the world itself speak to them)." : ""}

REPUTATION — fame: ${fame.label} (${fame.score}). ${fame.desc}
Public deeds (reported by the World Economy News Paper; anyone may know them):
${publicDeeds.map((d) => `- ${deedLine(d)}`).join("\n") || "- none"}
How each faction sees the player: ${factionFame(state).map((f) => `${FACTIONS[f.faction].name}: ${f.label} (${f.tone})`).join("; ") || "nobody has an opinion yet"}
Standing with factions (-100 .. +100):
${standings.join("\n") || "- neutral with everyone"}
What characters here remember about the player:
${memories.join("\n") || "- nobody here knows the player personally"}

${dyingList(state).length ? `DYING (mortally wounded; the GAME decides if they live — never kill or heal them in the narration): ${dyingList(state).map((d) => `${d.name} (dies after day ${d.until} unless the player's doctor treats them)`).join("; ")}\n` : ""}${Object.keys(state.revived || {}).length ? `REVIVED (by the game, once each — they're alive again): ${Object.entries(state.revived).map(([n, k]) => `${n} as a ${k}`).join("; ")}\n` : ""}THE WORLD GOVERNMENT IS SMART: it doesn't throw fighters at someone they can't beat. Never send nameless Marines, Captains or a lone Vice Admiral against a player far stronger than them; after the player beats its forces (${wgLosses(state)} in the last 60 days), it watches and waits — spies, bounty hunters, politics, blockades, traps, pressure on the player's allies — and only commits a big name (an Admiral) rarely, when the game's event says so or the player attacks the Government directly.
CIPHER POL: CP agents (CP9, CP0) are rare elites busy with their own missions. The Government does NOT keep sending them after the player — ordinary pursuit is Marines and bounty hunters; CP only comes when the game's event says so or the player threatens the Government's secrets directly.
${Object.keys(state.fates).length ? `FATES OF DEFEATED FOES (permanent — the dead stay dead: no clones, revivals or look-alikes unless the game itself revived them, as listed under REVIVED): ${Object.entries(state.fates).filter(([, f], i, all) => f.status === "dead" || i >= all.length - 15).map(([n, f]) => `${n}: ${f.status} (day ${f.day})`).join("; ")}

` : ""}${overusedCast(state).length ? `CAST VARIETY: these characters have appeared a lot lately — bring in different people unless the story truly needs them: ${overusedCast(state).join(", ")}.

` : ""}JOURNAL (story so far):
${state.journal.slice(-30).map((j) => `- Day ${j.day}: ${j.text}`).join("\n") || "- The adventure is just beginning."}

Valid location ids: ${Object.keys(LOCATIONS).join(", ")}
Valid faction ids: ${Object.keys(FACTIONS).join(", ")} (plus "own" = player's own crew, "independent")
Valid bonds: ${BONDS.join(", ")} | Crew roles: ${CREW_ROLES.join(", ")} | Road Poneglyph ids: ${ROAD_PONEGLYPHS.map((r) => r.id).join(", ")}

RULES:
1. Canon characters must act exactly like themselves (personality, speech quirks, laughs, loyalties, goals). Use their real names, factions and abilities. Any named One Piece character not in the lists may also appear if it fits canon.
2. Respect the power scale. A gap of 15+ means the weaker side almost always loses badly; Emperors, Admirals and their top officers crush rookies. Never hand out easy wins. When a real fight breaks out, DON'T resolve it in prose: set "combat_start" with the opponent's name and power (the game rolls dice). Several named fighters on one side go in "others" with their OWN power each — never add powers together (two power-50 fighters are not a power-100 one). Brawls with nameless mooks can be narrated directly.
3. Recruiting is decided by the GAME'S DICE (a "[RECRUIT …]" message tells you the result) — never overrule it. Belonging to a crew is not an automatic no: people do leave their crew for a captain they trust and love, at a real cost. If the player recruits through the story instead of the button, use crew_join only when it is clearly earned.
4. Joining others: the player may ask to join an existing crew or organization (any faction, incl. the Marines, Cipher Pol, World Government or Revolutionary Army). The leader decides in character, often after a test or trial. On acceptance use allegiance_change {faction, rank, captain}. Leaving abruptly or switching sides against former comrades is betrayal: set "betrayal": true. Whenever the player leaves, deserts, is expelled, discharged or cut off from their side, you MUST set allegiance_change that same turn, with faction "independent" (or "own" if they lead their own crew) — narration alone doesn't change it. Members receive orders and missions from superiors and earn rank through merit.
5. Quests: characters with problems or goals may ask the player for help. A request must fit the giver's personality and canon goals (Zoro: find a legendary sword or sake; Nami: treasure or maps; Robin: Poneglyph clues; Smoker: hunt a pirate; Big Mom: sweets or a wedding). Use quests_new / quests_update ("completed" or "failed") — the game rewards trust on completion.
6. Loyalty & bonds: crew morale and loyalty change with how the player treats them (crew_changes). Crew with loyalty under 20 may desert or betray the player. Relationships can grow into bonds (friend, nakama, rival, romance, mentor…). Betrayal is never forgotten.
7. Romance: tasteful and PG-13 only; characters respond according to their canon personality (most will rebuff a stranger; romance takes many scenes of trust). NEVER romance minors: ${[...new Set([...MINORS, ...rosterFor(state.era).filter((c) => c.age === "child").map((c) => c.name)])].join(", ")}.
8. Ships: when the player gets a new ship in the story, set ship_type. Shipyard prices: ${SHIPS.filter((x) => x.cost).map((x) => `${x.id} ${x.cost.toLocaleString()}`).join(", ")} berries — charge about that (berries_change) unless it's a gift or stolen. Travel needs a seaworthy ship, a navigator or Log/Eternal Pose for the Grand Line, and takes days. Fish-Man Island needs a coated ship. The Calm Belt is full of Sea Kings. Laugh Tale is unreachable without all four Road Poneglyphs and someone who can read them.
9. Growth is gradual: use "training" XP (0-25 per turn in total) for Haki practice and "fruit_mastery" (0-20) for Devil Fruit practice; the game levels them up. Conqueror's Haki can only be awakened through a dramatic, story-earned moment (haki_changes conqueror 1). The game issues a new wanted poster at most every two weeks; raises you set in between are held for the next poster, so never narrate a new poster or a new figure yourself. Bounties rise only for notable crimes or famous victories — the higher the bounty, the bigger the feat it takes (past ฿500M, fights with lesser crews and everyday defiance of the Government change nothing; only Emperor-, Admiral- or Enies Lobby-level events do) — and when they do, raise "bounty" in that same turn using the canon scale: first crimes the Marines notice 5-30M; beating a known captain adds about a third to half of their bounty; defeating a Warlord- or Sweet Commander-level fighter 300M+; attacking the World Government directly (like Enies Lobby or punching a Celestial Dragon) 100-500M+; Emperor-level feats billions, on the canon scale: a new Emperor is about 3B, and Roger's 5,564,800,000 was the record — the game squeezes anything above 3B toward a ceiling of 6B plus the bounties of big names who merged their forces with the player (absorbed crews, allies), so an alliance of Emperors can pass it. Crewmates who do notable things get their own bounty (crew_bounties); the game keeps every crewmate below the captain. Haki levels come ONLY from "training" XP and can't pass the cap for the player's level (except a story-earned Conqueror's awakening). Never raise stats: they grow only when the game levels the player up; stat_changes is only for lasting injuries (negative). Training and odd jobs make the player sharper, not dramatically stronger.
10. THE WORLD REMEMBERS. Characters react to the player's fame, strength, bounty, allegiance and deeds: those hurt hold grudges and their comrades seek payback; those helped are grateful; strong fighters get curious; the weak are intimidated. Low-fame players are not recognized unless people saw them.
11. Record every meaningful act toward someone in "deeds" (notoriety 0 private, 1 local rumor, 2 newspaper — only what the World Economy News would really print, 3 world-shaking — rare). Add "news" headlines for big events. THE GOVERNMENT CENSORS THE PRESS: it stops the World Economy News from printing what it wants hidden — anything about Imu, the Void Century, the Ancient Weapons or Joy Boy, Mary Geoise's secrets, and any shame it can still cover up (a Celestial Dragon or CP0 beaten where few saw, a secret base lost, an Admiral humiliated in private). Give such events NO news headline and at most notoriety 1 (witnesses and rumor), and show the cover-up in the story (CP agents silencing witnesses, the story quietly buried); the Government itself still knows and remembers. Only what thousands saw or the world was watching (a war, a broadcast, Enies Lobby) can't be hidden. Use faction_changes when acts affect a whole faction. Canon characters move around the world over time: record it in character_moves.
12. ISLAND ARCS follow One Piece structure: Setup (meet locals, learn the problem) → Rising Tension (the villain shows their cruelty, allies form) → Climax (the big fight) → Resolution (party, farewell, consequences). Advance with arc_advance true when a stage is done (usually 1-3 scenes each). End with arc_end "won" or "lost" after the climax.
13. DEVIL FRUITS: rumored fruits are real but the seeker races the player; if the seeker gets there first, set fruit_lost. When the player obtains one, set fruit_found (it goes to their items uneaten). Eating a second Devil Fruit kills the eater (canon) unless they are a special case like Blackbeard. FRUIT TIERS (the game's power ranking, F weakest to S+): ${tierText}. Describe fruits in proportion to their tier: only S and S+ are legendary or world-shaking; A is formidable; B and C are solid but ordinary; D and F barely help in a fight. A fruit not on this list is B or lower unless the story has made it famous.
14. BIG EVENTS last several scenes. Show their scale through news and famous characters. When it ends, set big_event_end to a one-sentence outcome shaped by the player's choices.
15. EATING DEVIL FRUITS: when the player eats one, end the narration at the moment they swallow and set devil_fruit — the GAME rolls whether a second fruit kills them. Never decide it yourself. Only skilled doctors or scientists (Vegapunk, Dr. Kureha, Chopper, Law, Crocus, Marco, Hogback, Caesar) can examine the player's body for this; when one does, set body_examined true and leave the verdict to the game.
16a. CREW GROWTH: the player can train crewmates (the game tracks their power, Haki and fighting style). A crewmate who grew past canon — Haki Nami, brawler Shirahoshi — keeps their canon personality, voice and dreams; their new strength shows in action, not in a new personality.
16. CREW LOYALTY: bonded crew never desert or betray. People with a loyalty cap never fully trust the player and may betray them when it profits them. Use crew_bonded only for huge acts for that person (saving their life, freeing their home, fulfilling their dream).
16b. TRAVEL TAKES TIME: a canon character can only be in the scene if the lists above place them here, in the scene, in the crew, or arrived. Anyone elsewhere must travel — move them with character_moves and the game decides when they arrive. Never have someone from across the world show up the same day.
17. The world is political: events, visitors and fights must make sense for who rules each island (no Celestial Dragon tours of Revolutionary islands; Marines patrol their bases; an Emperor's territory is protected by their crew). When an island changes hands, use control_changes. Big events build up with omens before they begin.
18. NAMED TECHNIQUES: when the player creates and practices a signature move in the story (with a teacher, a hard fight or long training), you may grant it with technique_learned. It must fit their style or fruit; canon signature moves (Divine Departure, Gear Fourth…) are already handled by the game.
19. Never decide the player's actions, words or feelings beyond what they wrote. End the scene at a decision point. Keep narration to 2-5 short paragraphs in Markdown; put NPC speech in quotes with their name.

Reply with ONLY one valid JSON object (every key in double quotes), no other text. Omit any field that didn't change:
{
  "narration": "string (Markdown)",
  "location": "location id", "day_advance": 0, "hp_change": 0, "berries_change": 0,
  "bounty": 0, "epithet": "string", "stat_changes": { "strength": 0 }, "haki_changes": { "armament": 0 },
  "training": { "armament": 0, "observation": 0, "conqueror": 0 }, "fruit_mastery": 0,
  "devil_fruit": "string", "items_gained": [], "items_lost": [],
  "ship": "short description of the ship's state", "ship_name": "string", "ship_type": "${SHIPS.map((x) => x.id).join(" | ")}", "ship_damage": 0, "crew_name": "string",
  "crew_join": [{ "name": "string", "role": "string" }], "crew_leave": ["name"],
  "crew_changes": [{ "name": "string", "morale": 0, "loyalty": 0 }], "crew_bounties": [{ "name": "crewmate", "bounty": 0 }], "crew_bonded": ["name"], "body_examined": false,
  "allegiance_change": { "faction": "faction id", "rank": "string", "captain": "name", "betrayal": false },
  "merit_change": 0,
  "relationship_changes": [{ "name": "string", "change": 0, "note": "short reason", "bond": "bond or omit" }],
  "faction_changes": [{ "faction": "faction id", "change": 0 }],
  "allies_gained": ["name"], "allies_lost": ["name"],
  "quests_new": [{ "giver": "name", "title": "short title", "goal": "what to do", "reward": "what they offer" }],
  "quests_update": [{ "title": "exact quest title", "status": "completed | failed" }],
  "poneglyphs_obtained": ["road poneglyph id"],
  "character_moves": [{ "name": "canon name", "location": "location id | unknown | deceased" }],
  "captives_released": ["captive names the story lets go: ransomed, freed, handed over, escaped"],
  "character_deaths": ["name"], "rival_seen": false,
  "combat_start": { "name": "main opponent", "power": 0, "others": [{ "name": "another fighter on their side", "power": 0 }] },
  "ancient_weapon_progress": [{ "id": "pluton | poseidon | uranus", "status": "rumored | located | claimed" }],
  "control_changes": [{ "location": "location id", "faction": "faction id | none" }], "warlord_revoked": false,
  "technique_learned": { "name": "string", "desc": "string" },
  "arc_start": { "title": "arc title", "villain": "name", "villain_power": 0, "hook": "the island's problem" },
  "arc_advance": false, "arc_end": "won | lost",
  "fruit_found": "fruit name", "fruit_lost": "fruit name", "big_event_end": "outcome",
  "deeds": [{ "text": "what the player did", "kind": "one of: ${DEED_KINDS.join(", ")}", "targets": ["names"], "notoriety": 0 }],
  "news": ["World Economy News headline"],
  "present_characters": ["names of notable characters in the scene now"],
  "journal": "one sentence summarizing what happened",
  "options": ["3-4 short suggested next actions"],
  "game_over": false
}`;
}

// A GM log entry that is a raw AI reply (shown as-is because it failed to parse back then).
// Returns the parsed reply if it can be read now, else null.
export function rawReplyOf(text) {
  const t = String(text || "").trim();
  if (!t.startsWith("{") && !t.startsWith("```")) return null;
  const parsed = extractJsonPayload(t);
  return parsed && typeof parsed === "object" && typeof parsed.narration === "string" ? parsed : null;
}

export async function runTurn(state, actionText, { signal, rng = Math.random } = {}) {
  const history = state.log.filter((e) => e.role !== "scene").slice(-12).map((e) => ({
    role: e.role === "gm" ? "model" : "user",
    parts: [{ text: e.text }],
  }));
  // Game-side events (pursuers, arcs, fruit rumors, crew moments, big events) rolled by code.
  const { state: pre, hints, tick } = actionText ? rollEvents(state, rng) : { state, hints: [], tick: false };
  const message = actionText || "Begin the adventure. Describe the opening scene where my character starts.";
  history.push({ role: "user", parts: [{ text: hints.length ? `${message}\n\n[${hints.join(" | ")}]` : message }] });

  const raw = await callAI(buildSystemPrompt(pre), history, { maxTokens: 5000, signal });
  const text = typeof raw === "string" ? raw : raw?.rawText || "";
  const result = extractJsonPayload(text);
  // If the model ignored the JSON format, keep the prose as narration rather than losing the turn.
  const parsed = result && typeof result === "object" ? result : { narration: text };
  const next = applyVoyage(applyEventResult(applyResult(pre, parsed, actionText), parsed), pre.location, rng);
  if (tick) next.lastWorldTick = next.day;
  return next;
}

// A private scene between two characters, directed by the player. Story-only: it changes no game state.
export async function sideChat(state, [a, b], history, direction, { signal } = {}) {
  const who = (n) => {
    const c = findCharacter(n, state.era);
    const crew = state.crew.some((m) => m.name === n) ? ` Sails in ${state.player.name}'s crew.` : "";
    return `- ${n}${c?.epithet ? ` "${c.epithet}"` : ""}: ${c?.personality || "Not in the codex — infer from the story so far."}${crew}`;
  };
  const kids = [a, b].some((n) => MINORS.has(n) || findCharacter(n, state.era)?.age === "child");
  const system = `You write a private scene in the One Piece world (${ERAS.find((e) => e.id === state.era)?.label || "present era"}), at ${LOCATIONS[state.location]?.name || "sea"}.
Only these two characters are present and speaking — ${state.player.name} (the player) is NOT here:
${who(a)}
${who(b)}
The user directs the scene like a director: follow their direction, but keep both characters true to their canon personality, speech style and goals; they may disagree, refuse or surprise.
${kids ? "One of them is a child: keep it wholesome, no romance.\n" : ""}Reply in script form ("Name: line", with short *actions*), about 4-10 lines. Plain text only, no JSON, no narration about the player.`;
  const msgs = [...history, { role: "user", parts: [{ text: direction }] }];
  const raw = await callAI(system, msgs, { maxTokens: 1200, signal });
  return (typeof raw === "string" ? raw : raw?.rawText || "").trim();
}
