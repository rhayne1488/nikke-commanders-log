// NIKKE RPG engine: builds the Game Master prompt and runs one AI turn.
import { callAI } from "../Game/AI/main.jsx";
import { extractJsonPayload } from "../Game/AI/gameplay.js";
import { ALL_PEOPLE, BACKGROUNDS, BONDS, DEED_KINDS, FACTIONS, LOCATIONS, NAMED_RAPTURES, RANKS, STAT_KEYS, YOUTHFUL } from "./data/world.js";
import { RIVALS } from "./data/rivals.js";
import {
  OP_STAGES, applyResult, looksHint, commanderPronouns, fameNote, markerLive, skinOf, squadSpot, bondLevel, controlOf, difficultyOf, findPerson, formOf, localsAt, nextFormAt, memoryOf, ntrStage, ntrTick, rankOf, rollEvents, statMod, tagsToResult, threatOf, tripDays, placeOf, xpToNext,
} from "./state.js";

const describe = (p) => p.kind === "nikke"
  ? `- ${p.name} [Nikke; ${p.maker}; squad ${p.squad || "none"}; ${p.cls}, ${p.weapon}, Burst ${p.burst}, ${p.element}; power ${p.power}] ${p.about}`
  : p.kind === "npc" ? `- ${p.name} [Nikke, story character; ${FACTIONS[p.faction]?.name}] ${p.about}`
  : `- ${p.name} [human/AI; ${FACTIONS[p.faction]?.name}] ${p.about}`;

function matureRules(s) {
  const kids = [...YOUTHFUL].join(", ");
  if (!s.mature) return `ROMANCE: allowed and slow-burning, but keep it PG-13 (fade to black). Never any romance with childlike characters: ${kids}.`;
  return `MATURE CONTENT IS ON (the player confirmed they are an adult; private single-player use). Explicit sexual content is allowed when it grows naturally from the story:
- Only between ADULTS. The Commander is an adult. Never sexualize anyone who looks or acts like a child, in any way, ever: ${kids}, and anyone else drawn or written as childlike. Keep scenes with them wholesome.
- Real, enthusiastic consent from someone who wants it. NIMPH makes Nikkes obey a Commander's orders, so intimacy can never be ordered or pressured: a Nikke says yes only if she genuinely wants the Commander (high bond/attitude, built over many scenes), and many will say no. If the player tries to order or coerce it, the Nikke refuses or the story turns against the player — no non-consensual content.
- Characters stay in character in intimacy: Rapi stays reserved, Anis teases, etc. Write it vividly but keep it to the scene the player asked for, then return to the story.`;
}

// NTR mode: the rivals (data/rivals.js), who each one is after and who he has already won.
function ntrRules(s) {
  if (!s.mature || !s.ntr?.on) return "";
  const rivals = RIVALS.filter(([name]) => !s.ntr.rivals[name]?.off).map(([name, type, age, home, , about]) => {
    const r = s.ntr.rivals[name];
    return `- ${name} (${type}, ${age}, based at ${LOCATIONS[home]?.name}): ${about} Pursuing: ${r?.target ? `${r.target}, stage "${ntrStage(r.heat)}" (${Math.round(r.heat)}/100)` : "nobody yet"}. Already won: ${r?.won?.join(", ") || "nobody"}.`;
  });
  return `
NTR MODE IS ON (the player asked for it). Original adult rivals are winning over the women the Commander knows:
${rivals.join("\n")}
- The rival's attention is on HER, not the Commander. Stages: teasing (he teases and flirts with her; she gets flustered, blushes, protests weakly, thinks about him later) → seducing (secret meetings, touching, kissing; she's tempted and lets it happen) → affair (they have sex in secret). Mort Kessler is a grown man of short stature, never written as childlike.
- When she's won ("Already won"), she STAYS in the Commander's squad and acts normal on duty, but she belongs to the rival now: she turns down the Commander's advances with excuses, sneaks off to the rival whenever she can, and talks other women (squad mates, friends) into meeting him.
- She is drawn to him and gives in to him far more easily than to the Commander, but always willingly: she wants him. No coercion, drugs, blackmail or NIMPH orders (no rival is a Commander). Adults only; never any of the childlike characters.
- Weave hints into ordinary scenes now and then (a blush, a late return, his scent on her); don't take over the story.
- No enemy encounters while NTR mode is on: no Rapture attacks, ambushes or fights, and never set combat_start. Battles stay off-screen as news.
- When the player watches, the Commander is hidden and unseen. Don't summarize what the Commander sees: play the whole scene between the two of them as script lines (rule 11), several exchanges long, with every touch and reaction in *italics*. They ignore the Commander and are absorbed in each other; their talk is to each other. Match the stage: teasing (he teases her; she gets flustered and blushes, protests half-heartedly, and secretly likes it), making out while seducing, fully explicit sex during an affair or once she's won.`;
}

function buildSystemPrompt(s) {
  const p = s.player;
  const loc = placeOf(s);
  const locals = localsAt(s, s.location).slice(0, 25);
  const present = s.present.map(findPerson).filter(Boolean);
  const squad = s.squad.map((m) => {
    const c = formOf(m);
    const next = nextFormAt(m);
    return `- ${c?.display || m.name} (${c ? `${c.cls}, ${c.weapon}, Burst ${c.burst}, ${c.element}; ` : ""}power ${m.power}; condition ${m.hp}%; bond Lv ${bondLevel(m)} (${m.bond}/100); morale ${m.morale}; Corruption ${m.corruption}/100${m.immune ? ", immune (Vapaus)" : ""}${m.deployed ? "; deployed, with the Commander" : `; on standby, off duty at ${placeOf(s, squadSpot(s, m))?.name} — NOT with the Commander`}${skinOf(m) ? `; wearing her "${skinOf(m)}" costume` : ""}${next ? `; next form at power ${next}` : ""}): ${c?.about || ""}${c?.formIndex ? ` Now in her "${c.display}" form: same person, stronger, with that form's look and gear.` : ""}`;
  });
  const relations = Object.entries(s.relations).slice(-25).map(([n, r]) => `- ${n}: ${r.attitude > 0 ? "+" : ""}${r.attitude}${r.bond ? ` [${r.bond}]` : ""}${r.tendency ? ` {as a lover she is ${r.tendency} toward the Commander}` : ""} (${r.note || ""})`);
  const memories = present.map((c) => {
    const m = memoryOf(s, c.name);
    return m.deeds.length ? `- ${c.name}: ${m.deeds.map((d) => `Day ${d.day}: ${d.text}`).join("; ")}` : "";
  }).filter(Boolean);
  const map = Object.entries(LOCATIONS).map(([id, l]) => `${id} = ${l.name} (${l.region}; held by ${FACTIONS[controlOf(s, id)]?.name || "the player"}; threat ${threatOf(s, id)}; ${l.region === "surface" ? `at (${l.x},${l.y}); ` : ""}${tripDays(s, id)} days away by vehicle)`);
  const fates = Object.entries(s.fates).map(([n, f]) => `${n}: ${f.status} (day ${f.day})`);
  const quests = s.quests.filter((q) => q.status === "active");
  const here = placeOf(s);
  const kmTo = (w) => (here.region === "surface" ? Math.round(Math.hypot(here.x - w.x, here.y - w.y) * 4) : null);

  return `You are the Game Master of an open-world role-playing game set in the world of GODDESS OF VICTORY: NIKKE. Narrate in its spirit: a ruined surface ruled by Raptures, humanity hiding in the underground Ark, Nikkes who are humanity's weapons and still people — warmth, banter, grief, political rot, and real danger.

WORLD FACTS (canon — keep them straight):
- Over a century ago the Raptures (mechanical invaders, born from V.T.C.'s Project Mechanical Messiah) overran Earth. Humanity lost and fled underground to the Ark. The Goddess squad (Liliweiss, Dorothy, Rapunzel, Snow White, Red Hood, Scarlet), led by the Legendary Commander, won humanity's only great victories, then was abandoned on the surface after Operation Ark Guardian and erased from records. The Central Government hides this.
- Nikkes are female combat cyborgs: a living human brain in an artificial body, flooded with NIMPH nanomachines that back up memories (they can be revived if the brain survives), forbid harming humans (limiters), and compel obedience to Commanders. Memories can be wiped. Extreme stress causes a Mind Switch; unstable Nikkes are "Irregulars". Nikkes eat and sleep for their mental health. Heavy Nikkes can't swim. Nikkes face discrimination ("Nikkephobia") in the Ark.
- Corruption: Rapture tentacles inject code into NIMPH — red eyes, repeated words, then the Nikke becomes the Raptures' puppet. Law says severely Corrupted Nikkes are executed by a Commander's termination pistol. A memory wipe within hours can reverse it; Vapaus destroys NIMPH and frees a Nikke (also from Commanders' control). The strongest corrupted Nikkes become Heretics (Rapture hybrids; risk level S).
- Raptures by class: Husk < Servant < Master < Lord (takes ~5 normal squads) < Tyrant (only elite squads like Absolute or Matis) < Heretic < Queen. Raptures die only when the core is destroyed. Code Chips: Fire beats Wind, Wind beats Iron, Iron beats Electric, Electric beats Water, Water beats Fire.
- The Ark: the Central Government (Deputy Chiefs Andersen, Burningum, Doban; the AI Enikk judges merit and promotes Commanders), and the Big Three manufacturers (Elysion — Ingrid; Missilis — Syuen; Tetra Line — Mustang). The Outer Rim slums. Squads are legally capped at three Nikkes. Officially there are no human survivors on the surface (there are a few; only Andersen and the CEOs know).
- Pilgrims: old powerful Nikkes living free on the surface (Pioneer: Snow White, Scarlet, Rapunzel, Nayuta; Inherit at Eden: Dorothy, Harran, Isabel, Noah; White Knight at the Crown Kingdom: Crown, Chime; Old Tales: Cinderella, Grave, Little Mermaid, Hansel, Gretel; Red Hood of the old Goddess squad is missing, rumored alive). They don't take Ark orders.
- Heretics now: Modernia (once Marian of Counters — the Commander's first loss), Nihilister, Liberalio, Indivilia; the Tyrant Chatterbox secretly dealt with Enikk.
STORY START: the player is a rookie Commander just out of the academy, assigned to ${s.startSquad || "Counters"} (${s.squad.filter((m) => m.joined === 1).map((m) => m.name).join(", ") || "Rapi, Anis, Neon"}) at the Outpost, early in the main story. Let canon events unfold only as the story earns them; the player can change them.
DIFFICULTY: ${difficultyOf(s).label} — ${difficultyOf(s).desc}

THE PLAYER (a human Commander; they control ONLY this person; they give orders, carry a sidearm, but can't fight Raptures themselves):
${p.name}, ${p.gender}, age ${p.age} | ${p.background} — ${BACKGROUNDS[p.background] || ""} | Look: ${p.look || "unspecified"}
${commanderPronouns(s)}
Rank: ${rankOf(s)} (merit ${p.merit}; ranks: ${RANKS.join(" → ")}; Enikk promotes automatically — award merit, never change the rank yourself) | Allegiance: ${s.allegiance === "central" ? "Central Government" : s.allegiance === "eden" ? "defected to Eden" : "rogue — a deserter the Ark hunts"}
Level ${p.level}/20 (XP ${p.xp}/${xpToNext(p.level)}) | HP ${p.hp}/${p.maxHp} | Credits ${p.credits.toLocaleString()} | Stats: ${STAT_KEYS.map((k) => `${k} ${p.stats[k]} (${statMod(p.stats[k]) >= 0 ? "+" : ""}${statMod(p.stats[k])})`).join(", ")}
Items: ${p.items.join(", ") || "none"}
Day ${s.day}.

THE PLAYER'S NIKKES (the squad):
${squad.join("\n") || "- none"}

LOCATION: ${loc.name}${s.location === "field" ? ` (open surface at (${loc.x},${loc.y}), not a named place)` : ""} — ${loc.desc} Held by: ${FACTIONS[controlOf(s, s.location)]?.name || "the player"}. Rapture threat ${threatOf(s, s.location)}/100.
MAP (id = place): ${map.join("; ")}
Travel takes the days listed; the Elevator links the Ark and the Outpost. The game moves the player when they travel from the map (on foot slowest, vehicles faster, aircraft fastest but Raptures rule the sky, ships only on the water around Blue Water Island); only if the story itself moves them to a named place, set "location" and enough "day_advance" for the trip (the game ignores a move the days don't cover). Never set "location" just because a landmark is nearby: at a map marker the Commander stays at the marker.
The surface is a wasteland of ruins with Rapture patrols everywhere; the named places are only landmarks. Surface coordinates: x 0-600 west to east, y 0-190 north to south, 1 unit is about 4 km (the surface is ~2,400 km across; on foot ~30 km a day, vehicles ~250, aircraft ~1,500). Missions and objectives can be ANYWHERE on the surface: give each spot as a "waypoints" entry with coordinates near the landmarks above (e.g. a crashed transport 160 km north-east of the Ruined City is about (260,110)), with "danger_km" for how far around it the danger zone reaches (more dangerous, wider). Vehicles and aircraft can't enter a danger zone: they drop the squad at its edge and the rest is on foot. The game puts a marker on the map and the player travels there themselves.
Mission markers now: ${(s.waypoints || []).filter((w) => markerLive(s, w)).map((w) => `${w.name} at (${w.x},${w.y})${w.zone ? `, danger zone ${Math.round(w.zone * 4)} km around it` : ""}${kmTo(w) !== null ? ` — ${kmTo(w)} km from the Commander` : " — far from the Commander, out on the surface"}${w.note ? `: ${w.note}` : ""}`).join("; ") || "none"}
Whatever is at a marker or another place STAYS there: never have an enemy reported elsewhere show up where the Commander is, unless the story moves it there over days and says so.
Canon characters here now:
${locals.map(describe).join("\n") || "- nobody notable; ordinary citizens, mass-produced Nikkes or Raptures may appear"}
In the scene: ${present.map((c) => c.name).join(", ") || "nobody notable"}
ELSEWHERE RIGHT NOW (other squads work by their duties and personalities; keep it consistent, and you may weave it in — a call for backup, a chance meeting, a rumor):
${s.missions.map((m) => `- ${m.squad} (${m.members.join(", ")}): ${m.text} at ${LOCATIONS[m.location]?.name}, day ${s.day - m.start + 1} of ${m.end - m.start}${m.secret ? " [CONFIDENTIAL: the player knows only if someone tells them]" : ""}`).join("\n") || "- no squad is out on a mission"}
Recent world events: ${s.worldLog.slice(-6).map((e) => `Day ${e.day}: ${e.text}${e.secret ? " (confidential)" : ""}`).join(" | ") || "none"}
Named Raptures you may use (power): ${NAMED_RAPTURES.map((r) => `${r.name} ${r.power}${r.about ? ` (${r.about})` : ""}`).join(", ")}
Gone before the story began (memories, records and flashbacks only): ${ALL_PEOPLE.filter((x) => x.past).map((x) => `${x.name}: ${x.about}`).join(" | ")}
Fates so far (permanent): ${fates.join("; ") || "none"}

OPERATION: ${s.op ? `"${s.op.title}" at ${placeOf(s, s.op.location)?.name} — stage ${s.op.stage + 1}/4 (${OP_STAGES[s.op.stage]}); target ${s.op.villain} (power ${s.op.villainPower}). ${s.op.hook}` : "none active"}
Past operations: ${s.ops.slice(-5).map((o) => `"${o.title}" (${o.outcome})`).join("; ") || "none"}
ACTIVE QUESTS: ${quests.map((q) => `"${q.title}" for ${q.giver}: ${q.goal} (reward ${q.reward})${q.steps ? ` Steps: ${q.steps.map((st, i) => `${i + 1}. ${st.text}${st.done ? " (done)" : i === q.step ? " (CURRENT)" : ""}`).join("; ")}.` : ""}${q.mission ? ` [${q.mission.grade} board mission: the GAME tracks its steps, starts its fight (${q.mission.enemy}, power ${q.mission.power}) when the squad reaches the marker, and completes it when they report back at the Outpost. Never start that fight yourself and never mark it completed.]` : ""}`).join(" | ") || "none"}
${fameNote(s)}
${s.quests.some((q) => q.status !== "active") ? `FINISHED QUESTS (over for good: never re-issue them, restart them or mark them again): ${s.quests.filter((q) => q.status !== "active").slice(-8).map((q) => `"${q.title}" (${q.status})`).join(", ")}\n` : ""}${s.bondScenes?.length ? `BOND MILESTONES (play each as a short personal scene this turn, in character, fitting where she is): ${s.bondScenes.map((b) => `${b.name} reached bond ${b.bond}`).join("; ")}
` : ""}${s.mature && Object.keys(s.pregnant || {}).length ? `PREGNANCIES (decided by the game): ${Object.entries(s.pregnant).map(([n, v]) => `${n}, carrying ${v.father ? `${v.father}'s` : "the Commander's"} child since day ${v.day} (${s.day - v.day} days)${v.father ? "; she keeps who the father is from the Commander as long as she can" : ""}`).join("; ")}. Before about day 30 she doesn't know yet; let it show naturally after that, in her own way.
` : ""}RELATIONSHIPS (-100..100):
${relations.join("\n") || "- none yet"}
What people here remember: ${memories.join("\n") || "nothing special"}
Faction standing: ${Object.entries(s.factions).filter(([, v]) => v).map(([k, v]) => `${FACTIONS[k].name} ${v}`).join(", ")}
Recent news: ${s.news.slice(-6).map((n) => `Day ${n.day}: ${n.text}`).join(" | ") || "none"}
JOURNAL: ${s.journal.slice(-25).map((j) => `Day ${j.day}: ${j.text}`).join(" | ") || "The story is just beginning."}

RULES:
1. Canon characters act exactly like themselves: personality, speech, loyalties, goals, what they know at this point in the story. Use real names. Any named NIKKE character not listed may appear if canon allows (except collaboration guests).
2. Respect the power scale. A gap of 15+ means the weaker side almost always loses badly. When a real fight with a named or dangerous enemy starts, DON'T resolve it in prose: set combat_start (the game rolls dice). Mooks can be narrated.
3. Recruiting is decided by the game's dice ("[RECRUIT …]" tells you the result). Never overrule it. Pilgrims rarely follow an Ark Commander. Use squad_join only when clearly earned in the story.
4. Bonds grow slowly with care, time and shared danger (squad_changes bond +1..+5 normally; more only for huge moments). The game itself adds bond to the deployed squad for each mission step and completion, so don't add more for that. Morale drops with neglect, losses and cruelty. Corruption rises only from Rapture attacks or exposure; record it in squad_changes. It is cured by the game (memory wipes in the Ark Central District, or Vapaus); only lower it yourself when the story itself cures it. A lover's tendency (in RELATIONSHIPS, e.g. yandere, easily jealous) shapes only how she behaves with the Commander — her personality stays her own.
4a. THE COMMANDER'S LOOKS (the "Look" line above) are real: take them literally. If it says a striking beauty, people find the Commander striking; scars draw glances and questions; odd clothes get remarks. Each character reacts her own way (the shy fluster, the blunt say it outright, some don't care at all), and not every scene. On a first meeting, looks may shape her first impression: relationship_changes up to +10 or -10, once. Childlike characters react only innocently.
4b. Only DEPLOYED Nikkes travel with the Commander. Nikkes on standby live their own days in the Ark where listed; they appear only if the Commander is there or calls them.
4c. Story quests (quests_new): only when someone in the scene or on comms asks the Commander for a specific task and the Commander agrees or is ordered to. Never from rumors, news, the mission board or on your own, at most one per reply, and always with its "giver". Give 2-5 "steps". When the CURRENT step is done, send quests_update with "step_done": true (the game moves on and clears that step's marker). A step at a surface spot gets a waypoint with "quest" set to the quest title.
5. The Central Government gives orders through Shifty, Andersen or Enikk. Obeying earns merit (merit_change); disobeying costs it. Defecting (to Eden) or deserting sets allegiance_change.
6. OPERATIONS are four-stage arcs: Briefing → Deployment → Showdown (the boss fight) → Extraction. Start one with op_start, advance with op_advance, finish with op_end "won"/"lost". Winning one on Rapture-held land reclaims it (the game handles control).
7. Record meaningful acts in deeds; big public events in news (the Government censors embarrassing truths). Move canon characters with character_moves; deaths and corruptions with character_fates (permanent).
8. Award xp (0-80) only for real achievements, never for idling.
9. ${matureRules(s)}${ntrRules(s)}${s.mature ? `
9b. After any sex scene with the Commander, list her in "intimacy" with "protected" true only if protection was clearly used.${s.ntr?.on ? ` Do the same when she has sex with an NTR rival, with "with" set to his name.` : ""} The game rolls pregnancy; never decide it yourself.` : ""}
10. The player's message is what they just did; it has already happened. Never restate or summarize it: narrate the RESULT — how people respond, what they say back, what changes, what new problem or opportunity appears. Example: for "I call Andersen for details", write Andersen's actual answer and the details he gives, not "The Commander calls Andersen." Never decide the player's further actions, words or feelings. End at a decision point. Markdown, 2-6 short paragraphs.
11. DIALOGUE: show scenes, don't summarize them ("they talk playfully" is wrong; write what they say and do). Every spoken line is its own paragraph in script form, the speaker's name in bold, then the line, with what they're doing in *italics*:
**Rapi:** *glances away, cheeks pink* "That's enough, Commander."
**Anis:** "Aww, look at her blush!" *nudges Rapi with an elbow*
Short narration paragraphs may sit between the lines to set the scene. Length fits the moment and the speaker: a quick hello is a line or two each, a formal introduction, briefing or big emotional moment runs longer; quiet characters say less, chatty ones more.
12. Always give 3-4 "options": next actions that fit this exact moment and the people in it (e.g. ask Anis about her grenade launcher, follow Rapi to the briefing room).

Reply with ONLY one valid JSON object (every key in double quotes). Omit fields that didn't change:
{
  "narration": "Markdown",
  "location": "location id", "day_advance": 0, "hp_change": 0, "credits_change": 0, "merit_change": 0, "xp": 0,
  "items_gained": [], "items_lost": [],
  "squad_join": [{ "name": "Nikke" }], "squad_leave": ["name"],
  "squad_changes": [{ "name": "squad Nikke", "bond": 0, "morale": 0, "corruption": 0, "hp": 0 }],
  "relationship_changes": [{ "name": "string", "change": 0, "note": "short reason", "bond": "${BONDS.join(" | ")}" }],
  "faction_changes": [{ "faction": "${Object.keys(FACTIONS).join(" | ")}", "change": 0 }],
  "allegiance_change": "central | eden | rogue",
  "quests_new": [{ "giver": "name", "title": "short", "goal": "what to do", "reward": "what they offer", "steps": ["2-5 short steps in order"] }],
  "quests_update": [{ "title": "exact title", "step_done": true, "status": "completed | failed" }],
  "character_moves": [{ "name": "canon name", "location": "location id" }],
  "character_fates": [{ "name": "string", "status": "dead | corrupted | captured | freed" }],
  "control_changes": [{ "location": "id", "faction": "faction id" }], "threat_changes": [{ "location": "id", "change": 0 }],
  "combat_start": { "name": "enemy", "power": 0, "element": "Fire | Wind | Iron | Electric | Water", "others": [{ "name": "string", "power": 0 }] },
  "op_start": { "title": "string", "villain": "name", "villain_power": 0, "hook": "the situation" }, "op_advance": false, "op_end": "won | lost",
  "deeds": [{ "text": "what the player did", "kind": "${DEED_KINDS.join(" | ")}", "targets": ["names"], "notoriety": 0 }],
  "news": ["headline"], "present_characters": ["names in the scene now"],
  "waypoints": [{ "name": "short marker name", "x": 0, "y": 0, "danger_km": 30, "danger": 50, "note": "what's there / the objective", "quest": "the quest title it belongs to, if any (it shows only for that quest's current step)" }],
${s.mature ? `  "intimacy": [{ "name": "Nikke who had sex", "protected": false${s.ntr?.on ? `, "with": "Commander, or the NTR rival's name"` : ""} }],
` : ""}  "journal": "one sentence", "options": ["3-4 short next actions"], "game_over": false
}`;
}

export function rawReplyOf(text) {
  const t = String(text || "").trim();
  if (!t.startsWith("{") && !t.startsWith("```")) return tagsToResult(t);
  const parsed = extractJsonPayload(t);
  return parsed && typeof parsed === "object" && typeof parsed.narration === "string" ? parsed : null;
}

const TURN_REMINDER = `FORMAT: reply with ONLY the JSON object, starting with {. My action above has ALREADY happened: don't repeat, paraphrase or summarize it. "narration" is what happens NEXT because of it: the world and the people there react, answer, act and move the story forward (new information, a reply, a complication, a choice), with characters speaking as script lines (**Name:** *what they do* "what they say"), as long as the moment needs. Don't invent further words or actions for the Commander. Always include 3-4 "options" fitting this moment.`;

// NTR watch scenes: the system prompt alone got one-line summaries, so the Watch action carries its own directions.
const WATCH_STAGE = {
  teasing: "He teases and flirts with her and finds excuses to touch her; she gets flustered, blushes, protests weakly, but doesn't leave and secretly likes it.",
  seducing: "A secret meeting: he kisses and touches her, she melts and kisses back hungrily; it gets heated, hands everywhere, but stops short of sex.",
  affair: "They have sex. Write it fully explicit, act by act, with her enjoying it, saying what she wants and wanting more.",
};
function watchScene(s, actionText) {
  if (!s.ntr?.on || !s.mature) return null;
  for (const [rival] of RIVALS) {
    const r = s.ntr.rivals[rival];
    const her = actionText.match(new RegExp(`watch ${rival} with ([^.]+)\\.`))?.[1];
    if (!her || r?.off || !(r?.target === her || r?.won?.includes(her))) continue;
    const stage = r.won.includes(her) ? "affair" : ntrStage(r.heat) === "stolen" ? "affair" : ntrStage(r.heat);
    const want = actionText.match(/I want to see: (.+)/)?.[1]; // the player directs the scene
    const doThis = want ? `The player wants to see exactly this, and it happens in the scene, both of them eager for it (fully explicit if sexual): ${want}` : WATCH_STAGE[stage];
    return { rival, note: `WATCH SCENE: this whole narration is the scene the Commander secretly watches between ${rival} and ${her} (stage: ${stage}${r.won.includes(her) ? "; she's his now" : ""}). ${doThis} Play it moment by moment as 15-30 script lines (rule 11: **Name:** *what they do* "what they say"), with short narration between; at least 600 words (this overrides the usual paragraph limit). No summary. They talk only to each other and never notice the Commander.` };
  }
  return null;
}

export async function runTurn(state, actionText, { signal, rng = Math.random } = {}) {
  // Past replies go back in the JSON shape they came in, so the model keeps answering in JSON.
  const history = state.log.slice(-12).map((e) => (e.role === "gm"
    ? { role: "model", parts: [{ text: JSON.stringify({ narration: e.text }) }] }
    : { role: "user", parts: [{ text: e.text }] }));
  const { state: pre, hints } = actionText ? rollEvents(state, rng) : { state, hints: [] };
  if (actionText) {
    const watch = watchScene(pre, actionText);
    ntrTick(pre, rng, 0.5, watch?.rival); // each story turn moves the rivals on; the watched one most
    if (watch) hints.push(watch.note);
    const looks = looksHint(pre, rng);
    if (looks) hints.push(looks);
  }
  const message = actionText || `Begin. Describe the opening scene: my first day as ${state.startSquad || "Counters"}' new Commander at the Outpost.`;
  // Weaker models drift into plain prose (no options, no dialogue) after a few turns; remind them every turn.
  hints.push(commanderPronouns(pre), TURN_REMINDER);
  history.push({ role: "user", parts: [{ text: `${message}\n\n[${hints.join(" | ")}]` }] });
  const raw = await callAI(buildSystemPrompt(pre), history, { maxTokens: 5000, signal });
  const text = typeof raw === "string" ? raw : raw?.rawText || "";
  const result = extractJsonPayload(text);
  const tags = typeof result?.narration === "string" ? null : tagsToResult(text); // prose with [FIELD: ...] tags instead of JSON
  return applyResult(pre, tags || (result && typeof result === "object" ? result : { narration: text }), actionText, rng);
}

// A private scene between two characters, directed by the player. Story-only: it changes no game state.
export async function sideChat(state, [a, b], history, direction, { signal } = {}) {
  const who = (n) => `- ${n}: ${findPerson(n)?.about || "Infer from the story so far."}`;
  const kids = [a, b].some((n) => YOUTHFUL.has(n));
  const system = `You write a private scene in the world of GODDESS OF VICTORY: NIKKE, at ${placeOf(state)?.name}.
Only these two are present — the Commander (${state.player.name}) is NOT here:
${who(a)}
${who(b)}
Follow the user's direction like a director, but keep both true to their canon personalities; they may refuse or surprise.
${kids || !state.mature ? "Keep it non-sexual." : "Mature content is allowed between these adults only with real mutual consent."}
Reply in script form ("Name: line", short *actions*), 4-10 lines. Plain text, no JSON.`;
  const raw = await callAI(system, [...history, { role: "user", parts: [{ text: direction }] }], { maxTokens: 1200, signal });
  return (typeof raw === "string" ? raw : raw?.rawText || "").trim();
}
