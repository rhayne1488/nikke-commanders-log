// One Piece RPG: title screen, save slots, character creator and the main play screen.
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import "./onepiece.css";
import { nextSong, playMusic, sfx } from "./audio.js";
import {
  AFFILIATIONS, BACKGROUNDS, CANON_FRUITS, CAPTAINS, ORGS, CONTROL_COLOR, DIFFICULTIES, DREAMS, SEAT_TITLES, SHOP, ERAS, FACTIONS, HISTORY, LOCATIONS, MINORS, ORIGINS, RACES, RANDOM_FRUITS, ROAD_PONEGLYPHS, SEAS, STYLES, TACTICS, WG_SIDE,
} from "./data/world.js";
import { rawReplyOf, runTurn } from "./engine.js";
import { alliesHere, combatSummary, duelChance, fruitKey, fruitPassive, groupPower, hasShip, startCombat, startTrial } from "./combat.js";
import { FRUIT_PASSIVES, fruitTier } from "./data/fruitPassives.js";
import { placeLabels, shortName } from "./chartLabels.js";
import { ARC_STAGES, applyMissedTurn, marineHeat } from "./events.js";
import { JollyRoger, PixelSprite, PlayerPortrait, PortraitArt, SceneArt, SceneCard, WikiPhoto, sceneColors } from "./art.jsx";
import { Sym } from "./symbols.jsx";
import { castIn, splitBeats } from "./story.js";
import { LOOK, SHIP_H, SHIP_W, cleanLook, shipPaths } from "./sprites.js";
import { KIT, KIT_OUTFITS, KIT_TO_SPRITE, kitBody, kitHairFor, kitOutfitFor } from "./portraitKit.js";
import { Combat, CrewShip, HakiDrill, Quests, SideChat, SoundSettings, Territory, Training, berries, downloadPoster } from "./panels.jsx";
import { Checkpoints, Epilogue, HallOfLegends, Medal, Recap } from "./legends.jsx";
import { earnFeats, endingOf, featName, lockedBackground, perksFor, readHall, recordRun } from "./legacy.js";
import {
  STAT_KEYS, activeSlotId, computeStats, controlOf, deleteSlot, eatFruit, factionFame, fameOf, findCanonFruit, findCharacter, fruitSummary, importSave,
  rollStats, spendStatPoint, statMod, xpToNext, FRUIT_BOOK, fruitId, hasFruit, route, travelDays, vivreCard, onlyAlive, routeWarnings, voyagePath, sailOrder, sailLeg, legDays, setCourse,
  answerWarlordOffer, attemptRecruit, canIntimidate, intimidateCrew, captives, isCrew, callForHelp, callWait, contacts, isWorldGov, isAway, crewOf, dyingList, doctorsFor, saveDying, ignoreDying, endDying, fleetBattle, warShips, subordinateOf, subordinates, lovers, alliedCrews, allAllies, userFruit, isPlainFruit, takeOverLabel, takeOverSummary, canCoupDeBurst, coupDeBurst, arenaOpen, arenaWait, enterArena, mapIsland, digTreasure, davyBackFight, itemDef, gearDef, giveGear, honeWeapon, honeCost, MAX_HONE, auctionFruit, fruitPrice, canRaidVault, raidVault, vaultChance, vaultWait, useItem as consumeItem, equipItem, unequipItem, sellItem, dropItem, sellPrice, canShop, titlesOf, islandsFor, hardStartPoints, dangerXp, listSlots, recruitChance, recruitSummary, recruitWait, rosterFor, loadSlot, newGame, powerOf, randomCharacter, whereOf, writeSlot, VOWS, inheritWill,
} from "./state.js";
import { ApiProviderSelector, ProviderSettingsPanel } from "../Game/GameUI/settings.jsx";
import {
  getStoredProvider, loadProviderSettingsFormState, normalizeProvider, persistProviderSetting,
} from "../Game/AI/providerConfig.js";

const attitudeLabel = (a) => (a >= 60 ? "Devoted" : a >= 25 ? "Friendly" : a > -25 ? "Neutral" : a > -60 ? "Hostile" : "Sworn enemy");

// Extra things you can do with a character, beyond Meet / Fight / Recruit, grouped for the More… menu.
const MORE_ACTIONS = [
  ["Get to know them", [
    ["Ask about their past", (n) => `I ask ${n} about their past and their dream.`],
    ["Share a meal", (n) => `I invite ${n} to share a meal and drinks.`],
    ["Offer a gift", (n) => `I offer ${n} a gift to earn their favor.`],
    ["Ask for rumors", (n) => `I ask ${n} what rumors and news they've heard around the seas.`],
    ["Trade with", (n) => `I offer to trade with ${n}.`],
    ["Ask for a medical exam", (n) => `I ask ${n} to examine my body — could it survive a second Devil Fruit?`],
  ]],
  ["Trust & loyalty", [
    ["Ask for a request", (n) => `I ask ${n} if there's something they need done — a request or job I could take on for them.`],
    ["Ask to join their crew", (n) => `I ask ${n} to let me join their crew or organization.`],
    ["Propose alliance", (n) => `I propose an alliance with ${n}.`],
    ["Swear loyalty", (n) => `I swear my loyalty to ${n}.`],
    ["Become sworn siblings", (n) => `I propose that ${n} and I become sworn brothers/sisters, sharing a cup of sake.`],
    ["Ask them to train me", (n) => `I ask ${n} to train me or teach me their techniques.`],
    ["Spar with", (n) => `I ask ${n} for a friendly sparring match to test my strength.`],
    ["Declare rivalry", (n) => `I declare ${n} my rival and promise to surpass them.`],
  ]],
  ["Romance", [
    ["Flirt with", (n) => `I flirt with ${n}.`],
    ["Ask on a date", (n) => `I ask ${n} out on a date.`],
    ["Confess feelings", (n) => `I confess my feelings to ${n}.`],
  ]],
  ["Underhanded", [
    ["Provoke", (n) => `I provoke ${n}, mocking them in front of everyone.`],
    ["Steal from", (n) => `I try to secretly steal something valuable from ${n}.`],
    ["Spy on", (n) => `I secretly follow and spy on ${n} to learn their plans.`],
    ["Betray", (n) => `I betray ${n}'s trust.`],
    ["Turn them in", (n) => `I report ${n}'s whereabouts to the Marines for the reward.`],
  ]],
];

function AISettings({ onClose }) {
  const [provider, setProvider] = useState(() => getStoredProvider());
  const [settings, setSettings] = useState(() => loadProviderSettingsFormState());
  useEffect(() => { localStorage.setItem("api_provider", normalizeProvider(provider)); }, [provider]);
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="op-modal" role="dialog" aria-modal="true" aria-labelledby="op-ai-title">
      <div className="op-modal-body">
        <div className="op-row-between"><h2 id="op-ai-title">AI Settings</h2><button onClick={onClose}>Close</button></div>
        <p className="op-muted">The Game Master is an AI. Pick a provider and paste your own API key (stored only in this browser).</p>
        <ApiProviderSelector provider={provider} onProviderChange={setProvider} />
        <ProviderSettingsPanel
          provider={provider}
          settings={settings}
          onSettingChange={(k, v) => { setSettings((s) => ({ ...s, [k]: v })); persistProviderSetting(k, v); }}
        />
      </div>
    </div>
  );
}

const STAT_ABBR = { strength: "STR", speed: "SPD", durability: "DUR", intellect: "INT", charisma: "CHA" };
const STAT_HELP = {
  strength: "+8% damage per modifier point",
  speed: "+1 to hit and to dodge per point; helps fleeing and ambushes",
  durability: "−6% damage taken per point",
  intellect: "wider critical range (19+ at +2, 18+ at +4); traps, studying foes, navigating storms",
  charisma: "+3% recruit chance per point; your crew hits more often; flanking and taunts",
};
const fmtMod = (n) => `${n >= 0 ? "+" : ""}${n}`;

function AbilityBlocks({ stats, onRaise }) {
  return (
    <div className="op-abilities">
      {STAT_KEYS.map((k) => (
        <div key={k} className="op-ability" title={`${k[0].toUpperCase()}${k.slice(1)}: ${STAT_HELP[k]}`}>
          <span>{STAT_ABBR[k]}</span>
          <b className="op-num">{stats[k]}</b>
          <small className="op-num">{fmtMod(statMod(stats[k]))}</small>
          {onRaise && stats[k] < 20 && <button className="op-mini" aria-label={`Raise ${k}`} onClick={() => onRaise(k)}>+1</button>}
        </div>
      ))}
    </div>
  );
}

function fruitMode(fruit) {
  if (!fruit) return "none";
  if (findCanonFruit(fruit)) return `canon:${findCanonFruit(fruit)[0]}`;
  return RANDOM_FRUITS.includes(fruit) ? "random" : "custom";
}

function Swatches({ label, options, value, onPick }) {
  return (
    <div className="op-swatches" role="radiogroup" aria-label={label}>
      <span className="op-swatch-label">{label}</span>
      {options.map(([name, c]) => (
        <button key={c} type="button" role="radio" aria-checked={value === c} aria-label={name} title={name}
          className="op-swatch" style={{ background: c }} onClick={() => onPick(c)} />
      ))}
    </div>
  );
}

// Pick your sprite's hair, colors, hat and coat; anything left alone comes from the Appearance text.
function LookPicker({ person, onChange }) {
  const look = person.look || {};
  const set = (k) => (v) => onChange(cleanLook({ ...look, [k]: v }));
  const choose = (k, label) => (
    <label>{label}
      <select value={look[k] ?? "auto"} onChange={(e) => (e.target.value === "auto" ? onChange(cleanLook({ ...look, [k]: undefined })) : set(k)(e.target.value))}>
        <option value="auto">From Appearance</option>
        {LOOK[k].map(([name, v]) => <option key={name} value={v}>{name}</option>)}
      </select>
    </label>
  );
  // Hair: the portrait styles drawn for this body (male or female face); the chibi sprite follows along.
  const body = kitBody(person.gender, look);
  // Nonbinary characters pick which face (and so which hairstyles and outfits) their portrait uses.
  const facePick = person.gender === "Male" || person.gender === "Female" ? null : (
    <label>Face
      <select value={body} onChange={(e) => onChange(cleanLook({ ...look, body: e.target.value }))}>
        {LOOK.body.map(([name, v]) => <option key={v} value={v}>{name}</option>)}
      </select>
    </label>
  );
  const hairPick = (
    <label>Hair
      <select value={kitHairFor(look, person.gender)} onChange={(e) => onChange(cleanLook({ ...look, kitHair: e.target.value, hair: KIT_TO_SPRITE[e.target.value] }))}>
        {KIT[body].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
  );
  // Outfit: the portrait tops drawn for this body, tinted by the Top colour.
  const outfitPick = (
    <label>Outfit
      <select value={kitOutfitFor(look, person.gender)} onChange={(e) => onChange(cleanLook({ ...look, kitTop: e.target.value }))}>
        {KIT_OUTFITS[body].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
  );
  return (
    <div className="op-look">
      <div className="op-look-preview">
        <PlayerPortrait person={person} name={person.name || "Your character"} className="op-look-portrait" />
        <PixelSprite person={person} label={`${person.name || "Your character"}'s sprite`} className="op-look-sprite" />
      </div>
      <div className="op-look-controls">
        <div className="op-row op-wrap">{facePick}{hairPick}{outfitPick}{choose("hat", "Hat")}{choose("coat", "Coat")}</div>
        <Swatches label="Hair color" options={LOOK.hairColor} value={look.hairColor} onPick={set("hairColor")} />
        <Swatches label="Skin" options={LOOK.skin} value={look.skin} onPick={set("skin")} />
        <Swatches label="Top" options={LOOK.top} value={look.top} onPick={set("top")} />
        <Swatches label="Bottoms" options={LOOK.pants} value={look.pants} onPick={set("pants")} />
        <div className="op-row op-wrap">
          <label className="op-check"><input type="checkbox" checked={!!look.skirt} onChange={(e) => onChange(cleanLook({ ...look, skirt: e.target.checked || undefined }))} /> Skirt / dress</label>
          <button type="button" className="op-ghost" onClick={() => onChange(undefined)}>Reset to Appearance</button>
        </div>
      </div>
    </div>
  );
}

function Creator({ onStart, onBack }) {
  const [hall] = useState(() => readHall());
  // Randomize never lands on a background that isn't unlocked yet.
  const fresh = () => { const c = randomCharacter(); return lockedBackground(c.affiliation, hall) ? { ...c, affiliation: AFFILIATIONS[0] } : c; };
  const [form, setForm] = useState(() => ({ ...fresh(), name: "" }));
  const toggle = (key, id) => (e) => setForm((f) => (key === "perks"
    ? { ...f, perks: e.target.checked ? [...(f.perks || []), id] : (f.perks || []).filter((x) => x !== id) }
    : { ...f, vows: { ...f.vows, [id]: e.target.checked } }));
  const perks = perksFor(hall);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const stats = computeStats(form.race, form.style, form.base);
  const mode = fruitMode(form.fruit);
  const canon = findCanonFruit(form.fruit);
  const setFruitMode = (e) => {
    const v = e.target.value;
    const fruit = v === "none" ? "" : v === "random" ? RANDOM_FRUITS[Math.floor(Math.random() * RANDOM_FRUITS.length)]
      : v === "custom" ? "Custom Custom no Mi" : v.slice(6);
    setForm((f) => ({ ...f, fruit }));
  };

  return (
    <div className="op-screen op-creator">
      <h1>Create Your Character</h1>
      <div className="op-form">
        <label>Name<input name="op-name" autoComplete="off" spellCheck={false} value={form.name} onChange={set("name")} placeholder="e.g. Rin Kurogane…" /></label>
        <label>Gender<select value={form.gender} onChange={set("gender")}>{["Male", "Female", "Nonbinary"].map((g) => <option key={g}>{g}</option>)}</select></label>
        <label className="op-wide">Appearance<input name="op-look" autoComplete="off" value={form.appearance} onChange={set("appearance")} /></label>
        <label>Race<select value={form.race} onChange={set("race")}>{RACES.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
        <label>Home Sea<select value={form.origin} onChange={(e) => {
          const origin = e.target.value;
          const isles = islandsFor(origin);
          setForm((f) => ({ ...f, origin, start: isles[Math.floor(Math.random() * isles.length)] }));
        }}>{ORIGINS.map((o) => <option key={o} value={o}>{o === "fishman" ? "Fish-Man Island" : SEAS[o].name}</option>)}</select></label>
        <label>Starting Island<select value={form.start} onChange={set("start")}>{islandsFor(form.origin).map((id) => <option key={id} value={id}>{LOCATIONS[id].name}</option>)}</select>
          {hardStartPoints(form.start) > 0 && <small className="op-muted">Harsh waters: start with +{hardStartPoints(form.start)} stat points, and earn ×{dangerXp({ location: form.start }).toFixed(2)} XP while you're there.</small>}</label>
        <label>Background<select value={form.vows?.marine ? "Marine Recruit" : form.affiliation} disabled={!!form.vows?.marine} onChange={set("affiliation")}>{AFFILIATIONS.map((a) => {
          const lock = lockedBackground(a, hall);
          return <option key={a} value={a} disabled={lock}>{lock ? `🔒 ${a} — unlock: ${featName(BACKGROUNDS[a].unlock)}` : a}</option>;
        })}</select>
          {BACKGROUNDS[form.affiliation] && <small className="op-muted">{BACKGROUNDS[form.affiliation].desc}{BACKGROUNDS[form.affiliation].loc ? ` You start at ${LOCATIONS[BACKGROUNDS[form.affiliation].loc].name}.` : ""}</small>}</label>
        <label>Fighting Style<select value={form.style} onChange={set("style")}>{STYLES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label className="op-wide">Dream<input name="op-dream" autoComplete="off" list="op-dreams" value={form.dream} onChange={set("dream")} /></label>
        <datalist id="op-dreams">{DREAMS.map((d) => <option key={d} value={d} />)}</datalist>
        <label>Devil Fruit
          <select value={form.vows?.nofruit ? "none" : mode} disabled={!!form.vows?.nofruit} onChange={setFruitMode}>
            <option value="none">None (can swim)</option>
            <option value="random">Random original fruit</option>
            <option value="custom">Custom fruit…</option>
            <optgroup label="Canon fruits">
              {CANON_FRUITS.map(([n, , owner]) => <option key={n} value={`canon:${n}`}>{n} ({owner})</option>)}
            </optgroup>
          </select>
        </label>
        {form.fruit && !canon && !form.vows?.nofruit && <label>Fruit Name<input name="op-fruit" autoComplete="off" value={form.fruit} onChange={set("fruit")} /></label>}
        <label className="op-wide">Era<select value={form.era} onChange={set("era")}>{ERAS.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}</select></label>
        <label className="op-wide">Difficulty<select value={form.difficulty || "normal"} onChange={set("difficulty")}>{DIFFICULTIES.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</select>
          <small className="op-muted">{DIFFICULTIES.find((d) => d.id === (form.difficulty || "normal")).desc}</small></label>
        <label className="op-check op-wide"><input type="checkbox" checked={!!form.bornConqueror} onChange={(e) => setForm((f) => ({ ...f, bornConqueror: e.target.checked }))} /> Born with Conqueror's Haki <small className="op-muted">(awakened from the start; otherwise a hidden 1-in-10 chance you find out by training or near death)</small></label>
        <label className="op-check op-wide"><input type="checkbox" checked={!!form.twoFruits} onChange={(e) => setForm((f) => ({ ...f, twoFruits: e.target.checked }))} /> A body that can hold two Devil Fruits <small className="op-muted">(like Blackbeard; otherwise a hidden 1-in-20 chance, and a second fruit kills a normal body)</small></label>
        <fieldset className="op-wide op-vows">
          <legend>Vows <small className="op-muted">(challenges: feats earned while you keep them turn gold in the Hall of Legends)</small></legend>
          {VOWS.map((v) => <label key={v.id} className="op-check"><input type="checkbox" checked={!!form.vows?.[v.id]} onChange={toggle("vows", v.id)} /> {v.name} <small className="op-muted">{v.desc}</small></label>)}
        </fieldset>
        {perks.length > 0 && (
          <fieldset className="op-wide op-vows">
            <legend>Legacy head starts <small className="op-muted">(unlocked by feats in earlier games)</small></legend>
            {perks.map((x) => <label key={x.id} className="op-check"><input type="checkbox" checked={!!form.perks?.includes(x.id)} onChange={toggle("perks", x.id)} /> {x.name} <small className="op-muted">{x.desc}</small></label>)}
          </fieldset>
        )}
      </div>
      {canon && <p className="op-muted"><Sym name="fruit" /> {canon[1]} — {canon[3]}. In your story, {canon[2]} never ate it.</p>}
      {RACES.find((r) => r.id === form.race)?.note && <p className="op-muted">{RACES.find((r) => r.id === form.race).note}</p>}
      <h3>Your Sprite</h3>
      <LookPicker person={form} onChange={(look) => setForm((f) => ({ ...f, look }))} />
      <h3>Ability Scores</h3>
      <AbilityBlocks stats={stats} />
      <div className="op-row">
        <button onClick={() => setForm((f) => ({ ...f, base: rollStats() }))}>Roll Stats (4d6)</button>
        {form.base && <button className="op-ghost" onClick={() => setForm((f) => ({ ...f, base: undefined }))}>Use Standard Scores</button>}
      </div>
      <div className="op-row">
        <button onClick={onBack}>Back</button>
        <button onClick={() => setForm((f) => ({ ...fresh(), difficulty: f.difficulty, vows: f.vows, perks: f.perks }))}>Randomize</button>
        <button className="op-primary" onClick={() => onStart(newGame({ ...form, name: form.name || randomCharacter().name }))}>Set Sail!</button>
      </div>
    </div>
  );
}

function SaveSlots({ onLoad, onChanged }) {
  const [slots, setSlots] = useState(() => listSlots());
  const refresh = () => { setSlots(listSlots()); onChanged?.(); };
  if (!slots.length) return <p className="op-muted">No saved adventures yet.</p>;
  return (
    <ul className="op-slots">
      {slots.map((s) => (
        <li key={s.id} className="op-card">
          <div className="op-row-between">
            <b>{s.name}{s.epithet && ` “${s.epithet}”`}</b>
            <span className="op-muted">Day {s.day}</span>
          </div>
          <div className="op-muted">{LOCATIONS[s.location]?.name} · {berries(s.bounty)} · saved {new Date(s.savedAt).toLocaleString()}</div>
          <div className="op-row">
            <button onClick={() => onLoad(s.id)}>Load</button>
            <button onClick={() => exportSave(loadSlot(s.id))}>Export</button>
            <button className="op-danger" onClick={() => {
              if (window.confirm(`Delete the save for ${s.name}? This can't be undone (export it first to keep a copy).`)) { deleteSlot(s.id); refresh(); }
            }}>Delete</button>
          </div>
        </li>
      ))}
    </ul>
  );
}

function exportSave(state) {
  if (!state) return;
  const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 1)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `grand-line-${state.player.name.replace(/[^\w-]+/g, "_")}-day${state.day}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// A story entry. Raw AI replies that failed to parse back then get an "apply" button.
// Story text, manga-style: a paragraph with spoken lines becomes a speech bubble.
const textOf = (c) => (typeof c === "string" ? c : Array.isArray(c) ? c.map(textOf).join("") : c?.props ? textOf(c.props.children) : "");
const MD = { p: ({ children }) => <p className={/["“]/.test(textOf(children)) ? "op-say" : undefined}>{children}</p> };

// A search hit: the words around the match, not the whole narration.
function Snippet({ text, q }) {
  const plain = text.replace(/[*_#>]/g, "");
  const at = plain.toLowerCase().indexOf(q);
  if (at < 0) return <span>{plain.slice(0, 160)}…</span>; // the match ran through markdown marks
  const from = Math.max(0, at - 60);
  return <span>{from > 0 && "…"}{plain.slice(from, at)}<mark>{plain.slice(at, at + q.length)}</mark>{plain.slice(at + q.length, at + q.length + 100)}{at + q.length + 100 < plain.length && "…"}</span>;
}

function GmEntry({ text, busy, onApply }) {
  const raw = rawReplyOf(text);
  if (!raw) return <ReactMarkdown components={MD}>{text}</ReactMarkdown>;
  return (
    <div className="op-card op-alert">
      <p className="op-muted"><small>This turn's reply came back garbled, so its changes were never applied.</small></p>
      <ReactMarkdown components={MD}>{raw.narration}</ReactMarkdown>
      <button disabled={busy} onClick={() => onApply(raw)}>Apply Missed Changes</button>
    </div>
  );
}

// The newest narration as a visual novel: one short beat at a time, with you on the left and whoever
// the beat names on the right. Tap to go on; "Show all" gives the plain text back.
function StoryScene({ text, state }) {
  const beats = useMemo(() => splitBeats(text), [text]);
  const casts = useMemo(() => beats.map((b) => castIn(b, rosterFor(state.era))), [beats, state.era]);
  const [i, setI] = useState(0);
  const [all, setAll] = useState(false);
  if (beats.length < 2) return <ReactMarkdown components={MD}>{text}</ReactMarkdown>;
  if (all) return (
    <>
      <ReactMarkdown components={MD}>{text}</ReactMarkdown>
      <div className="op-row op-vn-ctrl"><button onClick={() => setAll(false)}>Scene View</button></div>
    </>
  );
  // Up to two people on the right: those named in this beat, else whoever was last named before it.
  const here = casts[i].filter((n) => !state.crew.some((m) => m.name === n)).slice(0, 2);
  const crewHere = casts[i].filter((n) => state.crew.some((m) => m.name === n)).slice(0, 2);
  const face = casts[i][0]; // whoever this part names first, crewmates included, gets the portrait box
  const right = here.length ? here : (casts.slice(0, i).reverse().find((c) => c.length) || []).slice(0, 1);
  const speaking = /["“]/.test(beats[i]);
  const first = state.player.name.split(" ")[0].replace(/[^\p{L}\p{N}'-]/gu, "");
  const youActive = new RegExp(String.raw`\b(you|your|${first || "you"})\b`, "iu").test(beats[i]);
  const [skyTop, skyBottom, sea, land] = sceneColors(state.location);
  const next = () => setI((n) => Math.min(beats.length - 1, n + 1));
  return (
    <div className="op-vn">
      <div className="op-vn-stage" style={{ background: `linear-gradient(${skyTop}, ${skyBottom} 60%, ${sea} 60%, ${sea} 72%, ${land} 72%)` }} aria-hidden="true">
        <div className="op-vn-side">
          <PixelSprite person={state.player} className={youActive ? "op-vn-on" : "op-vn-off"} />
          {crewHere.map((n) => <PixelSprite key={`${n}-${i}`} name={n} className="op-vn-on op-vn-crew" />)}
        </div>
        <div className="op-vn-side">
          {right.map((n) => <PixelSprite key={`${n}-${here.length ? i : "x"}`} name={n} className={`${here.includes(n) ? "op-vn-on" : "op-vn-off"}${here.includes(n) && speaking ? " op-vn-talk" : ""}`} />)}
        </div>
      </div>
      {(face || right.length > 0) && (
        <div className="op-vn-namebar">
          <p className="op-vn-name">{face || right.join(" & ")}</p>
        </div>
      )}
      <div key={i} className="op-vn-box" onClick={next}>
        {/* Whoever this part names shows their wiki picture (their sprite if the wiki has none); you, your portrait. */}
        {face && <WikiPhoto key={face} name={face} alt={face} className="op-vn-face op-vn-photo" fallback={<PixelSprite name={face} className="op-vn-face op-vn-face-sprite" />} />}
        {!face && youActive && <PlayerPortrait person={state.player} name={state.player.name} className="op-vn-face" />}
        <div><ReactMarkdown components={MD}>{beats[i]}</ReactMarkdown></div>
      </div>
      <div className="op-row op-vn-ctrl">
        <span className="op-muted op-num" aria-live="polite">{i + 1} / {beats.length}</span>
        <button disabled={i === 0} onClick={() => setI(i - 1)} aria-label="Previous part">◂</button>
        {i < beats.length - 1 && <button className="op-primary" onClick={next}>Next ▸</button>}
        <button onClick={() => setAll(true)}>Show All</button>
      </div>
    </div>
  );
}

// Shown while the AI writes: your ship rocking on rolling waves, with a ticking ellipsis.
function GmWriting() {
  return (
    <div className="op-writing" role="status">
      <div className="op-writing-sea" aria-hidden="true">
        <svg className="op-writing-ship" viewBox={`0 0 ${SHIP_W} ${SHIP_H}`} shapeRendering="crispEdges">
          {shipPaths().map((p) => <path key={p.color} d={p.d} fill={p.color} />)}
        </svg>
      </div>
      <p className="op-muted">The Game Master is writing<span className="op-dots" aria-hidden="true"><span>.</span><span>.</span><span>.</span></span></p>
    </div>
  );
}

// Island coordinates are static, so labels are placed once.
const LABELS = placeLabels(Object.values(LOCATIONS));

// The voyage under way, as a strip: pixel waves, the islands as dots on a line (sailed legs gold, legs ahead
// dashed, each labelled with its days), and the ship sailing from dot to dot as you go.
const STRIP_STEP = 76, STRIP_H = 112, LINE_Y = 66;
function VoyageStrip({ state }) {
  const v = voyagePath(state);
  const box = useRef(null);
  const w = 100 + (v.path.length - 1) * STRIP_STEP;
  const x = (i) => 50 + i * STRIP_STEP; // room for the end names
  // Keep the ship in view on long voyages.
  useEffect(() => { box.current?.scrollTo({ left: x(v.at) - 120, behavior: "smooth" }); }, [v.at]);
  const days = v.path.slice(1).map((id, i) => { const leg = sailLeg(state, v.path[i], id); return leg.ok ? leg.days : legDays(v.path[i], id); });
  return (<>
    <div className="op-strip" ref={box}>
      <svg width={w} height={STRIP_H} viewBox={`0 0 ${w} ${STRIP_H}`} shapeRendering="crispEdges" role="img"
        aria-label={`Voyage: ${v.path.map((id) => shortName(LOCATIONS[id].name)).join(", ")}; you are at ${shortName(LOCATIONS[state.location].name)}`}>
        <defs>
          <pattern id="op-strip-wave" width="16" height="6" patternUnits="userSpaceOnUse">
            <rect x="0" y="2" width="4" height="2" fill="#5fb3cf" /><rect x="4" y="0" width="4" height="2" fill="#8fd3e6" /><rect x="8" y="2" width="4" height="2" fill="#5fb3cf" />
          </pattern>
        </defs>
        <rect width={w} height={STRIP_H} fill="#1f6f8b" />
        <rect y={LINE_Y + 8} width={w} height={STRIP_H - LINE_Y - 8} fill="#185a72" />
        {[14, 46, 104].map((y, i) => (
          <g key={y} className={`op-strip-waves${i % 2 ? " op-strip-waves-back" : ""}`}><rect x="-16" y={y} width={w + 32} height="6" fill="url(#op-strip-wave)" opacity="0.7" /></g>
        ))}
        {v.path.slice(1).map((id, i) => (
          <g key={id}>
            <line x1={x(i)} y1={LINE_Y} x2={x(i + 1)} y2={LINE_Y} {...(i < v.at ? { stroke: "#ffd166", strokeWidth: 3 } : { stroke: "#f4ead2", strokeWidth: 2, strokeDasharray: "5 4" })} />
            <text x={(x(i) + x(i + 1)) / 2} y={LINE_Y - 6} className="op-strip-days">{days[i]}d</text>
          </g>
        ))}
        {v.path.map((id, i) => (
          <g key={id}>
            <circle cx={x(i)} cy={LINE_Y} r={i === v.at ? 6 : 4.5} fill={i <= v.at ? "#ffd166" : "#1f6f8b"} stroke={i === v.at ? "#fff" : i < v.at ? "#ffd166" : "#f4ead2"} strokeWidth="2" shapeRendering="auto" />
            {i === v.path.length - 1 && <path d={`M${x(i)} ${LINE_Y - 7} v-16 l10 4 l-10 4`} fill="#e63946" stroke="#f4ead2" strokeWidth="1" />}
            <text x={x(i)} y={i % 2 ? LINE_Y + 34 : LINE_Y + 21} className={`op-strip-name${i === v.at ? " op-strip-here" : i < v.at ? " op-strip-done" : ""}`}>{shortName(LOCATIONS[id].name)}</text>
          </g>
        ))}
        <g className="op-ship" style={{ transform: `translate(${x(v.at) - 18}px, ${LINE_Y - 44}px)` }} aria-hidden="true">
          <g className="op-ship-bob">
            <svg width="36" height="39" viewBox={`0 0 ${SHIP_W} ${SHIP_H}`}>
              {shipPaths().map((p) => <path key={p.color} d={p.d} fill={p.color} />)}
            </svg>
          </g>
        </g>
      </svg>
    </div>
    <small className="op-muted op-num">Leg {v.at} of {v.path.length - 1} · about {days.slice(v.at).reduce((a, b) => a + b, 0)} days to go</small>
  </>);
}

// Who rules the islands, with how many each; tap a ruler to pick out their islands on the chart.
function TerritoryLegend({ state, territory, setTerritory }) {
  const n = {};
  for (const id of Object.keys(LOCATIONS)) { const f = controlOf(state, id); if (f) n[f] = (n[f] || 0) + 1; }
  const rulers = Object.keys(n).sort((a, b) => (a === "own" ? -1 : b === "own" ? 1 : n[b] - n[a]));
  if (!rulers.length) return <p className="op-muted"><small>No island is ruled by anyone yet.</small></p>;
  return (
    <ul className="op-legend op-legend-pick" aria-label="Who rules the islands">
      {rulers.map((f) => (
        <li key={f}><button aria-pressed={territory === f} onClick={() => setTerritory(territory === f ? "all" : f)}>
          <i style={{ borderColor: CONTROL_COLOR[f] || "#000", background: CONTROL_COLOR[f] || "#000" }} />{f === "own" ? state.crewName || "Your crew" : FACTIONS[f]?.name} <span className="op-num op-muted">{n[f]}</span>
        </button></li>
      ))}
    </ul>
  );
}

function SeaChart({ state, selected, onSelect, labels = false, territory = null }) {
  // Which way the ship faces: toward where it last sailed (east by default).
  const [trip, setTrip] = useState({ at: state.location, east: true });
  if (trip.at !== state.location) setTrip({ at: state.location, east: (LOCATIONS[state.location]?.x ?? 0) >= (LOCATIONS[trip.at]?.x ?? 0) });
  const at = LOCATIONS[state.location];
  const counts = useMemo(() => {
    const m = {};
    for (const c of rosterFor(state.era)) { const l = whereOf(state, c); m[l] = (m[l] || 0) + 1; }
    return m;
  }, [state]);
  // What's worth sailing for: fruit rumors, and quests (marked where their giver is now).
  const voyage = voyagePath(state);
  const marks = {};
  const mark = (loc, icon, text) => LOCATIONS[loc] && (marks[loc] = [...(marks[loc] || []), { icon, text }]);
  for (const r of state.fruitRumors) mark(r.location, "fruit", `Devil Fruit rumor: ${r.fruit}`);
  const byName = (n) => Object.keys(LOCATIONS).find((id) => LOCATIONS[id].name === n);
  for (const i of state.player.items) if (mapIsland(i)) mark(byName(mapIsland(i)), "berry", `Treasure: your ${i}`);
  for (const r of ROAD_PONEGLYPHS) if (r.loc && !state.poneglyphs[r.id] && !state.poneglyphRubbings?.[r.id]) mark(r.loc, "crown", `Road Poneglyph: ${r.name}`);
  for (const q of state.quests.filter((x) => x.status === "active")) mark(whereOf(state, findCharacter(q.giver, state.era) || { name: q.giver }), "scroll", `Quest: ${q.title} (${q.giver})`);
  return (
    <svg className="op-chart" viewBox="0 0 1000 600" role="group" aria-label="World sea chart">
      <rect width="1000" height="600" fill="#1f6f8b" />
      <rect y="232" width="1000" height="38" fill="#185a72" /><rect y="330" width="1000" height="38" fill="#185a72" />
      <rect y="270" width="1000" height="60" fill="#3c8fb0" />
      {voyage && voyage.path.slice(1).map((id, i) => {
        const a = LOCATIONS[voyage.path[i]], b = LOCATIONS[id];
        // The chart wraps east-west: a leg across the edge is drawn as two pieces running off each side.
        const bx = Math.abs(a.x - b.x) > 500 ? b.x + (a.x > b.x ? 1000 : -1000) : b.x;
        const ax = Math.abs(a.x - b.x) > 500 ? a.x + (b.x > a.x ? 1000 : -1000) : a.x;
        const props = i < voyage.at ? { stroke: "#ffd166", strokeWidth: 4 } : { stroke: "#f4ead2", strokeWidth: 3, strokeDasharray: "8 6" };
        return <g key={id} aria-hidden="true" pointerEvents="none"><line x1={a.x} y1={a.y} x2={bx} y2={b.y} {...props} />{ax !== a.x && <line x1={ax} y1={a.y} x2={b.x} y2={b.y} {...props} />}</g>;
      })}
      <rect x="490" width="20" height="600" fill="#9a4a2a" /><rect x="0" width="12" height="600" fill="#9a4a2a" /><rect x="988" width="12" height="600" fill="#9a4a2a" />
      <g transform="translate(940 540)" opacity="0.7" aria-hidden="true" pointerEvents="none">
        <circle r="34" fill="none" stroke="#f4ead2" strokeWidth="2" />
        <path d="M0 -30 L7 0 L0 30 L-7 0 Z" fill="#f4ead2" /><path d="M-30 0 L0 -7 L30 0 L0 7 Z" fill="#c9a24a" />
        <text y="-38" className="op-chart-label" style={{ fontSize: 14 }}>N</text>
      </g>
      {[["NORTH BLUE", 240, 30], ["EAST BLUE", 760, 30], ["WEST BLUE", 240, 590], ["SOUTH BLUE", 760, 590], ["PARADISE ◀", 250, 345], ["◀ NEW WORLD", 770, 345], ["CALM BELT", 90, 226]].map(([t, x, y]) => (
        <text key={t} x={x} y={y} className="op-chart-label" aria-hidden="true">{t}</text>
      ))}
      {/* Territory view: a soft zone in each ruler's colour behind their islands; one ruler can be picked out. */}
      {territory && Object.values(LOCATIONS).map((l) => {
        const f = controlOf(state, l.id);
        if (!f) return null;
        const on = territory === "all" || territory === f;
        return (
          <g key={`t-${l.id}`} aria-hidden="true" pointerEvents="none" opacity={on ? 1 : 0.12}>
            <circle cx={l.x} cy={l.y} r="26" fill={CONTROL_COLOR[f] || "#000"} fillOpacity={f === "independent" ? 0.18 : 0.45} stroke={CONTROL_COLOR[f] || "#000"} strokeWidth="2" />
            {f === "own" && <circle cx={l.x} cy={l.y} r="31" fill="none" stroke="#ffd166" strokeWidth="3" strokeDasharray="6 4" />}
          </g>
        );
      })}
      {Object.values(LOCATIONS).map((l) => {
        const here = l.id === state.location;
        return (
          <g key={l.id} className="op-chart-loc" role="button" tabIndex={0} aria-label={`${l.name}${here ? " (you are here)" : ""}`}
            aria-pressed={selected === l.id} onClick={() => onSelect(l.id)}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onSelect(l.id))}>
            <circle cx={l.x} cy={l.y} r={here ? 9 : 5 + Math.min(4, (counts[l.id] || 0) / 4)}
              fill={here ? "#ffd166" : selected === l.id ? "#ef476f" : "#f1faee"}
              stroke={CONTROL_COLOR[controlOf(state, l.id)] || "#000"} strokeWidth={controlOf(state, l.id) ? 3 : 1} />
            <title>{[l.name, ...(marks[l.id] || []).map((m) => m.text)].join(" · ")}</title>
            {[...new Set((marks[l.id] || []).map((m) => m.icon))].map((icon, i) => (
              <g key={icon} className="op-chart-mark" transform={`translate(${l.x + 2 + i * 24} ${l.y - 32})`}>
                <circle cx="11" cy="11" r="12" /><svg x="2" y="2" width="18" height="18">{/* sizes the icon: CSS width is ignored on nested SVGs */}<Sym name={icon} /></svg>
              </g>
            ))}
            {labels && <text x={LABELS[l.id].x} y={LABELS[l.id].y} className="op-chart-name" aria-hidden="true" style={{ textAnchor: LABELS[l.id].anchor }}>{shortName(l.name)}</text>}
          </g>
        );
      })}
      {/* Your ship: moving the outer group's CSS transform makes it sail to the new island. */}
      {at && (
        <g className="op-ship" style={{ transform: `translate(${at.x - 27}px, ${at.y - 58}px)` }} aria-hidden="true">
          <g className="op-ship-bob">
            <svg width="54" height="59" viewBox={`0 0 ${SHIP_W} ${SHIP_H}`} shapeRendering="crispEdges">
              <g transform={trip.east ? undefined : `translate(${SHIP_W} 0) scale(-1 1)`}>
                {shipPaths().map((p) => <path key={p.color} d={p.d} fill={p.color} />)}
              </g>
            </svg>
          </g>
        </g>
      )}
    </svg>
  );
}

// Who else is in the fight: add anyone in the scene to their side, and send a crewmate to duel any of
// them (rolled on the power gap before your fight; whoever your crewmate loses to joins your fight).
function FightLineup({ state, prep, setPrep }) {
  const friends = new Set([...allAllies(state), ...subordinates(state)]), held = new Set(captives(state));
  // Only the foe's own people stand with them: bystanders (Sanji at the Baratie when you fight Don Krieg) don't.
  const side = findCharacter(prep.name, state.era)?.faction;
  const candidates = [...state.present.filter((n) => n !== prep.name && !state.crew.some((m) => m.name === n) && !friends.has(n)
    && !["dead", "dying"].includes(state.fates[n]?.status) && isCrew(side) && findCharacter(n, state.era)?.faction === side)
    .map((n) => ({ name: n, power: findCharacter(n, state.era)?.power ?? 20 })), ...crewOf(state, prep.name)];
  const pool = [...prep.others, ...candidates].filter((o, i, all) => !held.has(o.name) && all.findIndex((x) => x.name === o.name) === i);
  // Crewmates and allies on the island can each take one duel.
  const crew = [...state.crew.filter((m) => !isAway(state, m.name)), ...alliesHere(state, [prep.name, ...pool.map((o) => o.name)])];
  if (!pool.length) return null;
  const inFight = (n) => prep.others.some((o) => o.name === n);
  const toggle = (o) => setPrep({ ...prep, others: inFight(o.name) ? prep.others.filter((x) => x.name !== o.name) : [...prep.others, o] });
  const assign = (foe, crewName) => setPrep({ ...prep, duels: { ...Object.fromEntries(Object.entries(prep.duels).filter(([f, m]) => f !== foe && m !== crewName)), ...(crewName ? { [foe]: crewName } : {}) } });
  // Strongest crewmate takes their strongest fighter, and so on down; you keep the leader and the rest.
  const autoMatch = () => {
    const foes = [...prep.others].sort((a, b) => b.power - a.power);
    const mine = [...crew].sort((a, b) => (b.power ?? 0) - (a.power ?? 0));
    setPrep({ ...prep, duels: Object.fromEntries(foes.slice(0, mine.length).map((f, i) => [f.name, mine[i].name])) });
  };
  const mine = prep.others.filter((o) => !prep.duels[o.name]);
  return (
    <fieldset className="op-lineup">
      <legend>Their side</legend>
      <p className="op-muted"><small>Tick who fights, then pick a crewmate or ally to duel each one. Anyone without a duel is yours, after {prep.name}.</small></p>
      {pool.map((o) => (
        <div key={o.name} className="op-lineup-row">
          <label className="op-check"><input type="checkbox" checked={inFight(o.name)} onChange={() => toggle(o)} /> {o.name} <small className="op-muted op-num">({o.power})</small></label>
          {inFight(o.name) && crew.length > 0 && (
            <select aria-label={`Who takes on ${o.name}`} value={prep.duels[o.name] || ""} onChange={(e) => assign(o.name, e.target.value)}>
              <option value="">You fight them too</option>
              {crew.map((m) => <option key={m.name} value={m.name}>{m.name}{m.ally ? " (ally)" : ""} duels them ({duelChance(m.power ?? 20, o.power)}%)</option>)}
            </select>
          )}
        </div>
      ))}
      {crew.length > 0 && prep.others.length > 0 && <button type="button" className="op-mini" onClick={autoMatch}>Match my side to theirs</button>}
      {prep.others.length > 0 && <p className="op-muted op-num"><small>You face: {[prep.name, ...mine.map((o) => o.name)].join(", ")}{Object.keys(prep.duels).length ? ` · Duels: ${Object.entries(prep.duels).map(([f, m]) => `${m} vs ${f}`).join(", ")}` : ""}</small></p>}
    </fieldset>
  );
}

// The codex file on a character: who they sail with, titles, strength, bounty, fruit and where they are.
function CharacterFile({ c, state, loc }) {
  const mate = state.crew.find((m) => m.name === c.name);
  const titles = Object.keys(SEAT_TITLES).filter((t) => state.seats?.[t]?.includes(c.name)).map((t) => SEAT_TITLES[t]);
  const fruit = CANON_FRUITS.find(([n, , owner]) => owner.split(" / ").includes(c.name) && state.player.fruit !== n);
  const power = mate?.power ?? c.power;
  const rows = [
    ["Crew", mate ? `Your crew · ${mate.role} (formerly ${FACTIONS[c.faction]?.name})` : `${FACTIONS[c.faction]?.name || c.faction}${CAPTAINS[c.name] ? " · Captain" : ""}`],
    ["Titles", titles.join(", ")],
    ["Power", `${power} / 100 (you: ${powerOf(state.player)})`],
    ["Bounty", c.bounty ? berries(c.bounty) : "none known"],
    ["Devil Fruit", fruit && `${fruit[0]} · ${fruit[1]}`],
    ["Abilities", c.abilities],
    ["Where", loc === "deceased" ? "deceased" : loc === "captured" ? "captured" : LOCATIONS[loc]?.name || "unknown"],
  ].filter(([, v]) => v);
  return <dl className="op-dossier">{rows.map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd className={k === "Power" || k === "Bounty" ? "op-num" : ""}>{v}</dd></Fragment>)}</dl>;
}

function CharacterCard({ c, state, act, busy, onFight, file = false }) {
  const loc = whereOf(state, c);
  const here = loc === state.location || state.present.includes(c.name);
  const rel = state.relations[c.name];
  const isCrew = state.crew.some((m) => m.name === c.name);
  const fate = state.fates?.[c.name];
  const groups = MORE_ACTIONS.filter(([g]) => g !== "Romance" || (!MINORS.has(c.name) && c.age !== "child"));
  return (
    <div className="op-card">
      <div className="op-card-head">
        <WikiPhoto name={c.name} alt="" className="op-thumb" fallback={<PortraitArt c={c} />} />
        <div className="op-row-between"><b>{c.name}</b><span className="op-muted op-num">power {c.power}</span></div>
      </div>
      {file ? <>{c.epithet && <div className="op-muted">“{c.epithet}”</div>}<CharacterFile c={c} state={state} loc={loc} /></> : <div className="op-muted">{c.epithet && `“${c.epithet}” · `}{isCrew ? `Your crew · ${state.crew.find((m) => m.name === c.name).role} (formerly ${FACTIONS[c.faction]?.name})` : FACTIONS[c.faction]?.name} · {loc === "deceased" ? "deceased" : loc === "captured" ? "captured" : LOCATIONS[loc]?.name || "whereabouts unknown"}{c.bounty ? ` · ${berries(c.bounty)}` : ""}</div>}
      <details className="op-about" open={file}>
        <summary>About {c.name.split(" ")[0]}</summary>
        <p>{c.personality}</p>
        {c.abilities && !file && <p className="op-muted"><Sym name="swords" /> {c.abilities}</p>}
      </details>
      {rel && <p className="op-muted">{attitudeLabel(rel.attitude)} ({rel.attitude}){rel.bond && <b> · {rel.bond}</b>} — {rel.note}</p>}
      {state.allies.includes(c.name) ? <p className="op-muted"><Sym name="anchor" /> Ally</p>
        : (() => { const via = alliedCrews(state).find((x) => x.members.includes(c.name)); return via && <p className="op-muted"><Sym name="anchor" /> Ally · through {via.leader}</p>; })()}
      {!isCrew && subordinateOf(state, c.name) && <p className="op-good"><Sym name="anchor" /> Your subordinate · {subordinateOf(state, c.name).name}</p>}
      {fate && <p className={fate.status === "dead" ? "op-bad" : "op-muted"}><small>{fate.status === "dead" && <Sym name="roger" /> }{fate.status === "captured" && <Sym name="chain" /> }{{ "knocked out": "You knocked them out", captured: "Captured by you", dead: "Killed by you", dying: "Mortally wounded — dying", escaped: "Escaped from you — wants revenge", released: "No longer your captive", arrested: "Arrested by the Marines after you beat them", recovered: "Recovered — back on their feet" }[fate.status]} · Day {fate.day}</small></p>}
      {here && CAPTAINS[c.name] && !isCrew && state.crew.length > 0 && !state.fates[c.name] && (
        <button disabled={busy} title="Three games; each winner takes one of the loser's crew" onClick={() => {
          if (!window.confirm(`Challenge the ${CAPTAINS[c.name][0]} to a Davy Back Fight? You could lose crewmates (bonded ones are safe).`)) return;
          try { davyBackFight(state, c.name); act(`Davy Back Fight vs ${c.name}`, (s) => davyBackFight(s, c.name)); } catch (e) { window.alert(e.message); }
        }}>Davy Back Fight</button>
      )}
      {canIntimidate(state, c.name) && (
        <button disabled={busy} title="Their boss lost to you — make them answer to you" onClick={() => act(takeOverSummary(c.name), (s) => intimidateCrew(s, c.name))}>{takeOverLabel(c.name)}</button>
      )}
      <div className="op-row op-wrap">
        {here ? (
          <>
            <button disabled={busy} onClick={() => act(`I approach ${c.name} and try to talk with them.`)}>Meet</button>
            <button disabled={busy} onClick={() => onFight(c)}>Fight</button>
            {!isCrew && (recruitWait(state, c.name) > 0
              ? <button disabled title="They just turned you down">Ask again in {recruitWait(state, c.name)}d</button>
              : <button disabled={busy} title="Chance they say yes" onClick={() => {
                act(`Ask ${c.name} to join the crew`, (s) => { const r = attemptRecruit(s, c.name); return { state: r.state, summary: recruitSummary(r, c.name) }; });
              }}>Recruit ({recruitChance(state, c.name)}%)</button>)}
            <select aria-label={`More actions with ${c.name}`} disabled={busy} value=""
              onChange={(e) => {
                const [g, i] = e.target.value.split(":").map(Number);
                const a = groups[g]?.[1][i];
                if (a) act(a[1](c.name));
              }}>
              <option value="">More…</option>
              {groups.map(([g, list], gi) => (
                <optgroup key={g} label={g}>{list.map(([label], i) => <option key={label} value={`${gi}:${i}`}>{label}</option>)}</optgroup>
              ))}
            </select>
          </>
        ) : loc !== "deceased" && loc !== "captured" && (
          <button disabled={busy} onClick={() => act(`I set out to find ${c.name}${LOCATIONS[loc] ? `, rumored to be at ${LOCATIONS[loc].name}` : ""}.`)}>Seek Out</button>
        )}
      </div>
    </div>
  );
}

// Wiki pages whose main picture is each faction's Jolly Roger or emblem (when our name differs from the
// page title). null = no official picture: draw a flag.
const FACTION_WIKI = {
  worstgen: "Worst Generation", cp: "Cipher Pol", vegapunk: "Vegapunk", celestial: "Celestial Dragons", fishman: "Ryugu Kingdom",
  wano: "Kozuki Family", elbaf: "Giant Warrior Pirates", skypiea: "Skypiea", alabasta: "Arabasta Kingdom", drum: "Sakura Kingdom",
  water7: "Franky Family", kamabakka: "Kamabakka Kingdom", dressrosa: "Straw Hat Grand Fleet", mink: "Mink Tribe", eastblue: "East Blue", independent: null,
};

function Codex({ state, act, busy, onFight }) {
  const [tab, setTab] = useState("characters");
  const [q, setQ] = useState("");
  const [faction, setFaction] = useState("");
  const [gender, setGender] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("name");
  const [shown, setShown] = useState(24);
  const [openC, setOpenC] = useState("");
  const statusOf = (c) => { const w = whereOf(state, c); return w === "deceased" || w === "captured" ? w : LOCATIONS[w] ? "alive" : "unknown"; };
  const list = rosterFor(state.era).filter((c) => (!faction || c.faction === faction)
    && (!gender || c.gender === gender)
    && (!status || statusOf(c) === status)
    && (!q || `${c.name} ${c.epithet}`.toLowerCase().includes(q.toLowerCase())))
    .sort(sort === "power" ? (a, b) => b.power - a.power : sort === "bounty" ? (a, b) => b.bounty - a.bounty : (a, b) => a.name.localeCompare(b.name));
  return (
    <div className="op-codex">
      <div className="op-tabs" role="tablist">{["characters", "factions", "fruits", "locations", "history"].map((t) => (
        <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "op-active" : ""} onClick={() => setTab(t)}>{t}</button>
      ))}</div>
      {tab === "characters" && (
        <>
          <div className="op-row">
            <input type="search" name="op-codex-search" autoComplete="off" aria-label="Search characters" placeholder="Search characters…" value={q} onChange={(e) => setQ(e.target.value)} />
            <select aria-label="Filter by faction" value={faction} onChange={(e) => setFaction(e.target.value)}>
              <option value="">All factions</option>
              {Object.entries(FACTIONS).map(([id, f]) => <option key={id} value={id}>{f.name}</option>)}
            </select>
          </div>
          <div className="op-row op-wrap">
            <select aria-label="Filter by gender" value={gender} onChange={(e) => setGender(e.target.value)}>
              <option value="">All genders</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option>
            </select>
            <select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Any status</option><option value="alive">Alive (known location)</option><option value="unknown">Whereabouts unknown</option><option value="captured">Captured</option><option value="deceased">Deceased</option>
            </select>
            <select aria-label="Sort characters" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="name">Sort: Name</option><option value="power">Sort: Strongest</option><option value="bounty">Sort: Highest bounty</option>
            </select>
          </div>
          <p className="op-muted">{list.length} characters · tap a name to open their file</p>
          <div className="op-poster-wall op-poster-grid">
            {list.slice(0, shown).map((c) => {
              const st = statusOf(c);
              return (
                <figure key={c.name} className="op-wanted">
                  <figcaption className="op-wanted-head">{WG_SIDE.has(c.faction) ? "NAVY FILE" : "WANTED"}</figcaption>
                  <div className="op-wanted-photo"><WikiPhoto name={c.name} alt={c.name} className="op-thumb" fallback={<PortraitArt c={c} />} /></div>
                  <small>{WG_SIDE.has(c.faction) ? FACTIONS[c.faction]?.name : "DEAD OR ALIVE"}</small>
                  <button className="op-wanted-open" onClick={() => setOpenC(c.name)}>
                    <b>{c.name}</b>
                    <span className="op-num">{c.bounty ? berries(c.bounty) : `Power ${c.power}`}</span>
                  </button>
                  {(st === "deceased" || st === "captured") && <span className={`op-stamp${st === "deceased" ? " op-stamp-dead" : ""}`}>{st.toUpperCase()}</span>}
                </figure>
              );
            })}
          </div>
          {shown < list.length && <button className="op-more" onClick={() => setShown(shown + 24)}>Show More Posters ({list.length - shown} left)</button>}
          {openC && (() => {
            const c = findCharacter(openC, state.era);
            const close = () => setOpenC("");
            return c && (
              <div className="op-modal" role="dialog" aria-modal="true" aria-label={c.name} onClick={close} onKeyDown={(e) => e.key === "Escape" && close()}>
                <div className="op-modal-body" onClick={(e) => e.stopPropagation()}>
                  <div className="op-row-between"><b>Wanted File</b><button autoFocus onClick={close}>Close</button></div>
                  <CharacterCard file c={c} state={state} busy={busy} act={(...a) => { close(); act(...a); }} onFight={(x) => { close(); onFight(x); }} />
                </div>
              </div>
            );
          })()}
        </>
      )}
      {tab === "factions" && (
        <div className="op-flags">
          {Object.entries(FACTIONS).map(([id, f]) => (
            <details key={id} className="op-flag-card">
              <summary>
                {FACTION_WIKI[id] === null ? <JollyRoger name={f.name} size={72} />
                  : <WikiPhoto name={FACTION_WIKI[id] || f.name} alt={f.name} className="op-flag-img"
                    fallback={WG_SIDE.has(id) ? <span className="op-flag-gov" aria-hidden="true"><Sym name="gull" /></span> : <JollyRoger name={f.name} size={72} />} />}
                <b>{f.name}</b>
                <small className="op-muted">{f.type}</small>
                {state.factions[id] ? <small className={state.factions[id] > 0 ? "op-good" : "op-bad"}>Standing {state.factions[id] > 0 ? "+" : ""}{state.factions[id]}</small> : null}
              </summary>
              <p>{f.desc}</p>
              <p className="op-muted"><small>{rosterFor(state.era).filter((c) => c.faction === id).map((c) => c.name).join(", ") || "No known members."}</small></p>
            </details>
          ))}
        </div>
      )}
      {tab === "fruits" && <FruitCodex player={state.player} />}
      {tab === "locations" && Object.entries(SEAS).map(([sid, sea]) => {
        const isles = Object.values(LOCATIONS).filter((l) => l.sea === sid);
        if (!isles.length) return null;
        return (
          <details key={sid} className={`op-sea op-sea-${sid}`} open={sid === LOCATIONS[state.location]?.sea}>
            <summary><b>{sea.name}</b> <small className="op-num">{isles.filter((l) => state.visited.includes(l.id)).length} / {isles.length} visited</small></summary>
            <div className="op-isles">
              {isles.map((l) => (
                <div key={l.id} className={`op-isle${state.visited.includes(l.id) ? " op-visited" : ""}${l.id === state.location ? " op-here" : ""}`}>
                  <b>{l.id === state.location && <Sym name="logpose" />} {l.name}</b>
                  <small>{l.desc}</small>
                </div>
              ))}
            </div>
          </details>
        );
      })}
      {tab === "history" && (
        <ol className="op-timeline">
          {HISTORY.map(([when, what], i) => <li key={i}><b>{when}</b><p>{what}</p></li>)}
        </ol>
      )}
    </div>
  );
}

// The Devil Fruit Codex: a book, one fruit per page. Fruits you hold or ate are marked collected.
function FruitCodex({ player: p }) {
  const ownedIds = [...new Set([p.fruit, ...(p.extraFruits || []), ...p.items.filter((i) => i.startsWith("Devil Fruit: "))].filter(Boolean).map(fruitId))];
  // Fruits you found that the codex has no record of still get a page.
  const pages = [...FRUIT_BOOK, ...ownedIds.filter((id) => !FRUIT_BOOK.some((f) => f.id === id)).map((id) => ({ id, name: id, type: "", owner: "", power: "No record in the codex — known only from your own travels." }))];
  const [only, setOnly] = useState(false);
  const [at, setAt] = useState(0);
  const [dir, setDir] = useState(1);
  const swipe = useRef(null);
  const list = only ? pages.filter((f) => hasFruit(p, f.id)) : pages;
  const i = Math.min(at, Math.max(0, list.length - 1));
  const f = list[i];
  const turn = (to) => { if (to < 0 || to >= list.length || to === i) return; setDir(to > i ? 1 : -1); setAt(to); };
  const got = pages.filter((x) => hasFruit(p, x.id)).length;
  const eaten = f && [p.fruit, ...(p.extraFruits || [])].some((x) => x && fruitId(x) === f.id);
  return (
    <div className="op-book">
      <div className="op-book-head">
        <b className="op-book-title"><Sym name="fruit" /> Devil Fruit Encyclopedia</b>
        <span className="op-muted op-num">{got} / {pages.length} collected</span>
        <label className="op-muted"><input type="checkbox" checked={only} onChange={(e) => { setOnly(e.target.checked); setAt(0); }} /> Collected only</label>
      </div>
      {!f ? <p className="op-muted">You haven't collected any Devil Fruits yet.</p> : (
        <div className="op-book-cover" tabIndex={0} aria-label="Devil Fruit Codex. Use the arrow keys to turn pages."
          onKeyDown={(e) => { if (e.key === "ArrowRight") turn(i + 1); if (e.key === "ArrowLeft") turn(i - 1); }}
          onTouchStart={(e) => { swipe.current = e.touches[0].clientX; }}
          onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - (swipe.current ?? e.changedTouches[0].clientX); if (Math.abs(dx) > 50) turn(dx < 0 ? i + 1 : i - 1); swipe.current = null; }}>
          <article key={f.id} className="op-book-spread" aria-live="polite">
            <div className={`op-book-left ${dir > 0 ? "op-fade-in" : "op-turn-prev"}`}>
              <div className="op-book-pic">
                <WikiPhoto name={f.name} alt={f.name} className="op-book-img" fallback={<Sym name="fruit" />} />
              </div>
              <h3>{f.name}</h3>
              {f.type && <p className="op-book-type">{f.type}</p>}
              <p className="op-book-folio op-num">{i * 2 + 1}</p>
            </div>
            <div className={`op-book-right ${dir > 0 ? "op-turn-next" : "op-fade-in"}`}>
              <p className="op-book-label">Power{fruitTier(f.id) && <> · <b className="op-tier">{fruitTier(f.id)} tier</b></>}</p>
              <p>{f.power}</p>
              {FRUIT_PASSIVES[fruitKey(f.id)] && <><p className="op-book-label">In battle</p><p>{FRUIT_PASSIVES[fruitKey(f.id)].desc}</p></>}
              {f.owner && <><p className="op-book-label">Known user</p><p>{f.owner}</p></>}
              <p className={`op-book-stamp ${hasFruit(p, f.id) ? "op-got" : ""}`}>{eaten ? "Eaten" : hasFruit(p, f.id) ? "Collected" : "Not collected"}</p>
              <p className="op-book-folio op-num">{i * 2 + 2}</p>
            </div>
          </article>
        </div>
      )}
      {f && (
        <div className="op-book-nav">
          <button disabled={i === 0} onClick={() => turn(i - 1)} aria-label="Previous page">‹ Prev</button>
          <span className="op-num op-muted op-book-count">{i + 1} / {list.length}</span>
          <select aria-label="Go to page" value={i} onChange={(e) => turn(Number(e.target.value))}>
            {list.map((x, n) => <option key={x.id} value={n}>{hasFruit(p, x.id) ? "✓ " : ""}{x.name}</option>)}
          </select>
          <button disabled={i >= list.length - 1} onClick={() => turn(i + 1)} aria-label="Next page">Next ›</button>
        </div>
      )}
    </div>
  );
}

function People({ state, act, busy }) {
  const rels = Object.entries(state.relations).sort((a, b) => Math.abs(b[1].attitude) - Math.abs(a[1].attitude));
  const standings = Object.entries(state.factions).filter(([, v]) => v).sort((a, b) => b[1] - a[1]);
  return (
    <>
      <h3>How the World Sees You</h3>
      {factionFame(state).length ? factionFame(state).map((f) => (
        <div key={f.faction} className="op-rel">
          <span>{FACTIONS[f.faction].name}</span>
          <span className={f.tone === "hated" ? "op-bad" : f.tone === "admired" ? "op-good" : ""}>{f.label} · {f.tone}</span>
        </div>
      )) : <p className="op-muted">Nobody has an opinion of you yet.</p>}
      {state.player.items.includes("Den Den Mushi") && (
        <>
          <h3><Sym name="snail" /> Den Den Mushi</h3>
          {contacts(state).length ? contacts(state).map((n) => (
            <div key={n} className="op-rel">
              <span>{n}</span>
              <span className="op-row">
                {callWait(state, n) > 0 ? <small className="op-muted">call again in {callWait(state, n)}d</small> : (
                  <>
                    <button className="op-mini" disabled={busy} onClick={() => {
                      const { state: called, days } = callForHelp(state, n);
                      act(`[DEN DEN MUSHI] I call ${n} and ask for their help.${days ? ` (The game has them on their way: about ${days} days to arrive — don't have them appear before then.)` : " (They're already nearby.)"} Narrate the call in their voice; they may refuse if it doesn't suit them.`, called);
                    }}>Ask for Help</button>
                    <button className="op-mini" disabled={busy} onClick={() => act(`[DEN DEN MUSHI] I call ${n} and ask what they know — rumors, enemies, treasure. Narrate the call in their voice.`)}>Ask for Info</button>
                  </>
                )}
              </span>
            </div>
          )) : <p className="op-muted">Nobody likes you enough to pick up yet.</p>}
        </>
      )}
      {lovers(state).length > 1 && (
        <>
          <h3>Harem ({lovers(state).length})</h3>
          {lovers(state).map((l) => (
            <div key={l.name} className="op-rel">
              <span>{l.name}</span>
              <span className="op-good">{l.bond} · {attitudeLabel(l.attitude)} {l.attitude}</span>
            </div>
          ))}
        </>
      )}
      <h3>Relationships</h3>
      {rels.length ? rels.map(([n, r]) => (
        <div key={n} className="op-rel">
          <span>{n}</span>
          <span className={r.attitude >= 0 ? "op-good" : "op-bad"}>{r.bond && `${r.bond} · `}{attitudeLabel(r.attitude)} {r.attitude}</span>
          {r.note && <small className="op-muted">{r.note}</small>}
        </div>
      )) : <p className="op-muted">You haven't made an impression on anyone yet.</p>}
      <h3>Faction Standing</h3>
      {standings.length ? standings.map(([id, v]) => (
        <div key={id} className="op-rel"><span>{FACTIONS[id]?.name}</span><span className={v >= 0 ? "op-good" : "op-bad"}>{v > 0 ? "+" : ""}{v}</span></div>
      )) : <p className="op-muted">Neutral with everyone.</p>}
      {state.rival && (
        <>
          <h3>Rival</h3>
          <p>{state.rival.seen ? `${state.rival.name} “${state.rival.epithet}”` : "Someone out there is keeping pace with you…"}</p>
        </>
      )}
    </>
  );
}

// Wanted posters: yours, your crew's, and every famous foe you've beaten (stamped with their fate).
function PosterWall({ state }) {
  const p = state.player;
  const stamp = { dead: "DECEASED", captured: "CAPTURED", "knocked out": "DEFEATED", escaped: "AT LARGE" };
  const posters = [
    ...(p.bounty > 0 ? [{ name: p.name, bounty: p.bounty, sprite: true }] : []),
    ...state.crew.filter((m) => m.bounty > 0).map((m) => ({ name: m.name, bounty: m.bounty })),
    ...Object.entries(state.fates).map(([n, f]) => ({ name: n, bounty: findCharacter(n, state.era)?.bounty || 0, stamp: stamp[f.status] })).filter((x) => x.bounty > 0),
  ];
  if (!posters.length) return <p className="op-muted">No posters yet. Get a bounty, or beat someone who has one.</p>;
  return (
    <div className="op-poster-wall">
      {posters.map((w) => (
        <figure key={w.name} className="op-wanted">
          <figcaption className="op-wanted-head">WANTED</figcaption>
          <div className="op-wanted-photo">{w.sprite ? <PlayerPortrait person={p} name={p.name} className="op-wanted-me" /> : <WikiPhoto name={w.name} alt={w.name} className="op-thumb" fallback={<PixelSprite name={w.name} />} />}</div>
          <small>{w.sprite && onlyAlive(state) ? "ONLY ALIVE" : "DEAD OR ALIVE"}</small>
          <b>{w.name}</b>
          <span className="op-num">฿{w.bounty.toLocaleString()}</span>
          {w.stamp && <span className={`op-stamp${w.stamp === "DECEASED" ? " op-stamp-dead" : ""}`}>{w.stamp}</span>}
        </figure>
      ))}
    </div>
  );
}

function News({ state }) {
  const fame = fameOf(state);
  return (
    <>
      <div className="op-card"><b>Fame: {fame.label}</b> <span className="op-muted op-num">({fame.score})</span><p>{fame.desc}</p></div>
      <article className="op-frontpage">
        <header><span>WORLD ECONOMY NEWS PAPER</span><small className="op-num">Day {state.day} · delivered by News Coo</small></header>
        {state.news.length ? <>
          <h3 className="op-headline">{state.news.at(-1).text}</h3>
          <div className="op-columns">{[...state.news].reverse().slice(1).map((n, i) => (
            <p key={i}><small className="op-num">Day {n.day}</small> {n.text}</p>
          ))}</div>
        </> : <p className="op-muted">No headlines yet. The News Coo will find you.</p>}
      </article>
      <h3>Your Deeds</h3>
      {state.deeds.length ? (
        <ul className="op-journal">{[...state.deeds].reverse().map((d, i) => (
          <li key={i}><b>Day {d.day}</b> {d.text} <span className="op-muted">{["private", "local rumor", "in the papers", "world-shaking"][d.notoriety]}</span></li>
        ))}</ul>
      ) : <p className="op-muted">Nothing worth telling yet.</p>}
    </>
  );
}

const TABS = [["character", "Character", "haki"], ["here", "Here", "anchor"], ["chart", "Map", "logpose"], ["quests", "Quests", "scroll"], ["crew", "Crew", "roger"], ["world", "World", "gull"]];
const QUICK_ACTIONS = ["Explore the area", "Train hard", "Rest and recover", "Look for bounties or work", "Read the newspaper"];

function Play({ state, setState, onMenu, onSettings, onSound, saveError }) {
  const [input, setInput] = useState("");
  // Sounds for what just changed: a level, money coming in, a new wanted poster.
  const prevPlayer = useRef(state.player);
  useEffect(() => {
    const was = prevPlayer.current, now = state.player;
    prevPlayer.current = now;
    if (now.level > was.level) sfx("level");
    else if (now.berries > was.berries) sfx("coin");
  }, [state.player]);
  const posterUp = !!(state.bountyJump && !state.bountyJump.seen && !state.combat);
  useEffect(() => { if (posterUp) sfx("poster"); }, [posterUp]);
  // Chosen button actions waiting for Act, so you can stack several and add your own words.
  // base: undefined (plain), a game-resolved state, or a function applied to the state on Act.
  const [staged, setStaged] = useState([]);
  const stagedFrom = useRef(state);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState(null); // the open screen, or null for just the story
  const [selectedLoc, setSelectedLoc] = useState(state.location);
  const [chartBig, setChartBig] = useState(false);
  const [territory, setTerritory] = useState(null); // null = off, "all", or one ruler's id
  const [chatOpen, setChatOpen] = useState(false);
  const [worldTab, setWorldTab] = useState("news");
  const [query, setQuery] = useState("");
  const [recap, setRecap] = useState(() => state.log.length > 0); // "Previously on…" when a save is opened
  const [checkpoints, setCheckpoints] = useState(false);
  const ironman = state.vows?.ironman;
  const logEnd = useRef(null);
  // The newest real narration (short system notes like "Bought: X" stay plain).
  const storyAt = state.log.findLastIndex((e) => e.role === "gm" && e.text.length > 300);
  const inputRef = useRef(null);
  const p = state.player;
  const loc = LOCATIONS[state.location];
  const fame = fameOf(state);

  // Undo: the world as it stood when each of the last 10 turns began. Undoing restores it exactly —
  // the turn's action and narration, and anything bought, equipped or changed since the turn before.
  const turnStart = useRef(state);
  const [undoStack, setUndoStack] = useState([]);
  const undo = () => {
    const prev = undoStack.at(-1);
    if (!prev || busy || ironman || state.combat) return;
    if (!window.confirm("Undo your last turn? Its story, and everything that changed since the turn before, will be gone.")) return;
    const lastAction = [...state.log].reverse().find((l) => l.role === "player")?.text || "";
    setUndoStack((u) => u.slice(0, -1));
    const back = { ...prev, undos: state.undos + 1 }; // the epilogue counts them
    turnStart.current = back;
    setState(back);
    if (!lastAction.startsWith("[")) setInput(lastAction); // your own words come back to edit; game-made turns don't
  };
  // Keys: 1-6 open the screens, M the map, Esc closes, Ctrl+Z undoes — never while typing or in a dialog.
  const undoRef = useRef(undo);
  undoRef.current = undo;
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") { setTab(null); return; }
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable || e.altKey || e.metaKey) return;
      if (document.querySelector(".op-modal")) return;
      if (e.ctrlKey) { if (e.key.toLowerCase() === "z") { e.preventDefault(); undoRef.current(); } return; }
      const i = "123456".indexOf(e.key);
      const next = i >= 0 ? TABS[i][0] : e.key.toLowerCase() === "m" ? "chart" : null;
      if (next) setTab((t) => (t === next ? null : next));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const act = async (text, base = state) => {
    if (busy || base.gameOver) return;
    // Actions that need detail (e.g. "Give an order: ") go into the box instead of being sent.
    if (text.endsWith(": ")) { setInput(text); inputRef.current?.focus(); return; }
    setBusy(true); setError("");
    try {
      const before = turnStart.current;
      const next = await runTurn(base, text);
      setUndoStack((u) => [...u, before].slice(-10));
      turnStart.current = next;
      setState(next);
      setInput("");
      setStaged([]);
    } catch (e) {
      setError(e?.message || String(e));
    } finally { setBusy(false); }
  };

  // Buttons stage their action instead of sending it: add your own words, then Act (or ✕ to cancel).
  const stage = (text, base = state) => {
    if (busy || state.gameOver) return;
    if (text.endsWith(": ")) { act(text); return; }
    const item = { text, base: base === state ? undefined : base };
    // Two game-resolved results can't both apply (each was worked out from the same moment): the newer wins.
    setStaged((cur) => [...cur.filter((i) => i.text !== text && !(typeof item.base === "object" && typeof i.base === "object")), item]);
    stagedFrom.current = state;
    inputRef.current?.focus();
  };
  // Anything else that changes the game first (a purchase, a fight) makes the staged snapshots stale.
  // Only precomputed results go stale; steps (functions) run on the latest state when you press Act.
  useEffect(() => { if (staged.some((i) => typeof i.base === "object") && stagedFrom.current !== state) setStaged((cur) => cur.filter((i) => typeof i.base !== "object")); }, [state]); // eslint-disable-line react-hooks/exhaustive-deps
  const send = () => {
    const extra = input.trim();
    if (extra || staged.length) sfx("act");
    if (!staged.length) { if (extra) act(extra); return; }
    let s = staged.find((i) => typeof i.base === "object")?.base ?? state;
    const texts = [];
    for (const i of staged) {
      if (typeof i.base !== "function") { texts.push(i.text); continue; }
      let r;
      try { r = i.base(s); } catch (e) { setError(`${i.text}: ${e.message}`); return; } // e.g. that crewmate already trained today
      if (r && r.state && typeof r.summary === "string") { s = r.state; texts.push(r.summary); } else { s = r; texts.push(i.text); }
    }
    act([...texts, extra].filter(Boolean).join("\n"), s);
  };

  // First scene is narrated automatically.
  useEffect(() => { if (state.log.length === 0) act(""); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { logEnd.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [state.log.length, busy]);

  const [prep, setPrep] = useState(null);
  const fight = (c) => setPrep({ name: c.name, power: c.power, atSea: !!c.atSea, others: c.others || (CAPTAINS[c.name] || ORGS[c.name] ? crewOf(state, c.name) : []), duels: {} });
  const beginFight = (tacticId) => {
    setState(startCombat({ ...state, pendingCombat: undefined }, prep, tacticId));
    setPrep(null);
  };
  const finishFight = () => act(combatSummary(state), { ...state, combat: null });
  // The heir takes over at once; if the AI is unreachable, the farewell can be narrated on the next turn.
  const inherit = (name) => { const r = inheritWill(state, name); setState(r.state); act(r.summary, r.state); };
  const togglePin = (text) => setState({ ...state, pins: state.pins.some((x) => x.text === text) ? state.pins.filter((x) => x.text !== text) : [...state.pins, { day: state.day, text }].slice(-30) });
  const isKing = titlesOf(state).includes("pirateKing");
  // Suggestions are queued into the input box; nothing runs until Enter/Act.
  const queue = (text) => {
    setInput((cur) => {
      const t = cur.trim();
      return t ? `${t}${/[.!?]$/.test(t) ? "" : "."} ${text}` : text;
    });
    inputRef.current?.focus();
  };
  const nearby = rosterFor(state.era).filter((c) => whereOf(state, c) === state.location && !state.present.includes(c.name) && !state.crew.some((m) => m.name === c.name));
  // Crewmates show their trained power, not the codex's starting value.
  const present = state.present.map((n) => {
    const c = findCharacter(n, state.era) || { name: n, epithet: "", faction: "independent", loc: state.location, bounty: 0, power: 0, personality: "Not in the codex.", abilities: "" };
    const m = state.crew.find((x) => x.name === n);
    return m ? { ...c, power: m.power ?? c.power } : c;
  });
  const sel = LOCATIONS[selectedLoc];
  const selCard = sel && (
    <div className="op-card op-isle-card">
      <WikiPhoto name={sel.name.split(" (")[0]} alt={sel.name} className="op-scene op-photo" fallback={<SceneArt loc={sel.id} />} />
      <b>{sel.name}</b> <span className="op-muted">· {SEAS[sel.sea].name}</span>
      <p>{sel.desc}</p>
      <p className="op-muted"><small>Ruled by {controlOf(state, sel.id) === null ? "nobody" : controlOf(state, sel.id) === "own" ? state.crewName || "your crew" : FACTIONS[controlOf(state, sel.id)]?.name}</small></p>
      <p className="op-muted">{rosterFor(state.era).filter((c) => whereOf(state, c) === sel.id).map((c) => c.name).join(", ") || "No famous residents."}</p>
      {sel.id !== state.location && <p className="op-muted"><small>Route: {route(state.location, sel.id, state).map((id) => LOCATIONS[id].name.split(" (")[0]).join(" → ")} · about {travelDays(state.location, sel.id, state)} days</small></p>}
      {sel.id !== state.location && routeWarnings(state, sel.id).map((w) => <p key={w} className="op-bad"><small>⚠ {w}</small></p>)}
      {sel.id !== state.location ? <button className="op-primary op-sail" disabled={busy} onClick={() => { setChartBig(false); stage(sailOrder(state, sel.id), (s) => setCourse(s, sel.id)); }}><Sym name="wheel" /> Set Sail for {sel.name.split(" (")[0]}{route(state.location, sel.id).length > 1 && ` (via ${LOCATIONS[route(state.location, sel.id)[0]].name.split(" (")[0]})`}</button>
        : <p className="op-good"><Sym name="logpose" /> You are here.</p>}
    </div>
  );

  return (
    <div className="op-play">
      <aside className="op-panel op-sheet" aria-label="Character sheet">
        <header className="op-sheet-head">
          <div>
            <h2>{p.name}</h2>
            <div className="op-muted"><small>Lv {p.level} · {RACES.find((r) => r.id === p.race)?.name} {STYLES.find((x) => x.id === p.style)?.name}{p.epithet && ` · “${p.epithet}”`}</small></div>
          </div>
          <button className="op-mini op-next-song" title="Next song" aria-label="Next song" onClick={() => { if (!nextSong()) onSound(); }}><Sym name="nextsong" /></button>
          <details className="op-menu">
            <summary aria-label="Game menu">⋮</summary>
            <div className="op-menu-body">
              <button onClick={() => exportSave(state)}>Export Save</button>
              {!ironman && <button onClick={() => setCheckpoints(true)}>Checkpoints</button>}
              <button onClick={onSettings}>AI Settings</button>
              <button onClick={onSound}>Sound</button>
              <button onClick={onMenu}>Save &amp; Exit</button>
            </div>
          </details>
        </header>
        <div className="op-bar" role="meter" aria-label="Health" aria-valuemin={0} aria-valuemax={p.maxHp} aria-valuenow={p.hp}>
          <div style={{ width: `${(p.hp / p.maxHp) * 100}%` }} /><span>HP {p.hp}/{p.maxHp}</span>
        </div>
        <div className="op-bar op-bar-xp" role="meter" aria-label="Experience" aria-valuemin={0} aria-valuemax={xpToNext(p.level)} aria-valuenow={p.xp}>
          <div style={{ width: `${p.level >= 20 ? 100 : (p.xp / xpToNext(p.level)) * 100}%` }} /><span>{p.level >= 20 ? "MAX LEVEL" : `XP ${p.xp}/${xpToNext(p.level)}`}</span>
        </div>
        {state.hakiTrial && (
          <div className="op-levelup" role="status">
            <Sym name="haki" /> Your {state.hakiTrial.join(" and ")} Haki {state.hakiTrial.length > 1 ? "are ready for a combined trial" : "is ready for its trial"}.
            <button className="op-mini" disabled={busy || !!state.combat} onClick={() => setState(startTrial(state))}>Take the Trial</button>
          </div>
        )}
        {p.statPoints > 0 && <p className="op-levelup" role="status">Level up! Pick a stat to raise ({p.statPoints} point{p.statPoints > 1 ? "s" : ""}).</p>}
        {(p.willOfD || p.voiceKnown) && (
          <div className="op-titles">{p.willOfD && <span>Will of D.</span>}{p.voiceKnown && <span>Voice of All Things</span>}</div>
        )}
        {titlesOf(state).length > 0 && (
          <div className="op-titles">{titlesOf(state).map((t) => <span key={t}><Sym name="crown" /> {SEAT_TITLES[t]}</span>)}</div>
        )}
        <div className="op-chips">
          <span title="Combat power"><Sym name="swords" /> <b className="op-num">{powerOf(p)}</b></span>
          <span title="Fame">★ {fame.label}</span>
          <span title="Wallet" className="op-num">{berries(p.berries)}</span>
          <span title="Day" className="op-num">Day {state.day}</span>
        </div>
        {voyagePath(state) && (
          <div className="op-voyage">
            <h3><Sym name="wheel" /> Bound for {LOCATIONS[state.voyage.to].name.split(" (")[0]}</h3>
            <VoyageStrip state={state} />
          </div>
        )}
        <nav className="op-nav" aria-label="Screens">{TABS.map(([t, label, icon], i) => (
          <button key={t} title={`${label} (${i + 1}${t === "chart" ? " or M" : ""})`} aria-keyshortcuts={`${i + 1}`} className={tab === t ? "op-active" : ""} aria-pressed={tab === t} onClick={() => setTab(tab === t ? null : t)}><Sym name={icon} /> {label}</button>
        ))}</nav>
        <p className={saveError ? "op-error" : "op-muted"} aria-live="polite"><small>{saveError || `Autosaved · Day ${state.day}`}</small></p>
      </aside>

      <main className="op-panel op-story">
        <div className="op-location"><Sym name="logpose" /> {loc?.name} <span className="op-day op-num">Day {state.day}</span> <span className="op-muted">{SEAS[loc?.sea]?.name}{controlOf(state, state.location) && ` · ruled by ${controlOf(state, state.location) === "own" ? state.crewName || "your crew" : FACTIONS[controlOf(state, state.location)]?.name}`}</span></div>
        {marineHeat(state).level !== "none" && (
          <p className={`op-heat op-heat-${marineHeat(state).level}`} role="status"><small><Sym name="gull" /> Marine attention here: {marineHeat(state).level} — big acts and long stays draw them in. Leave to shake them off.</small></p>
        )}
        {state.bigEvent && (state.bigEvent.phase === "brewing"
          ? <div className="op-banner op-banner-brewing" role="status"><b><Sym name="smoke" /> Brewing: {state.bigEvent.title}</b> — {state.bigEvent.omen}</div>
          : <div className="op-banner op-banner-event" role="status"><b><Sym name="roger" /> {state.bigEvent.title}</b> — {state.bigEvent.desc}
            {state.bigEvent.id === "war" && state.location === state.bigEvent.location && state.bigEvent.marineShips !== 0 && (() => {
              const ships = warShips(state);
              const fought = state.bigEvent.battleDay === state.day;
              return (
                <div className="op-row op-wrap">
                  <button className="op-danger" disabled={busy || !!state.combat || fought} title={fought ? "Your fleet already fought today." : undefined}
                    onClick={() => stage("Fleet battle", (s) => fleetBattle(s))}>
                    Fleet battle: {ships} ship{ships === 1 ? "" : "s"} vs {state.bigEvent.marineShips ?? "the"} Marine warships
                  </button>
                  <small className="op-muted">{fought ? "Your fleet fought today. Again tomorrow." : "Units ordered to war (Crew → Fleet) and allies with a crew sail with you."}</small>
                </div>
              );
            })()}
          </div>)}
        {state.arc && (
          <div className="op-banner" role="status">
            <b><Sym name="scroll" /> {state.arc.title}</b> <span className="op-muted">vs {state.arc.villain}</span>
            <ol className="op-stages" aria-label="Arc progress">
              {ARC_STAGES.map((st, i) => <li key={st} className={i < state.arc.stage ? "op-done" : i === state.arc.stage ? "op-now" : ""}>{st}</li>)}
            </ol>
          </div>
        )}
        <div className="op-log" aria-live="polite" aria-busy={busy}>
          {recap && <Recap state={state} onClose={() => setRecap(false)} />}
          {state.log.map((e, i) => (e.role === "scene" ? <SceneCard key={i} entry={e} character={findCharacter(e.name, state.era)} /> : (
            <div key={i} className={`${e.role === "gm" ? "op-gm" : "op-you"}${i === state.log.length - 1 ? " op-new" : ""}`}>
              {e.role !== "gm" ? <p><span className="op-you-tag">{p.name.split(" ")[0]}</span>{e.text}</p>
                : i === storyAt && !rawReplyOf(e.text) ? <StoryScene key={`${i}:${e.text.length}:${e.text.slice(0, 40)}`} text={e.text} state={state} setState={setState} />
                : <GmEntry text={e.text} busy={busy} onApply={(parsed) => setState(applyMissedTurn(state, i, parsed))} />}
              {e.role === "gm" && e.text.length > 300 && !rawReplyOf(e.text) && (() => {
                const pinned = state.pins.some((x) => x.text === e.text);
                return <button type="button" className="op-mini op-pin" aria-pressed={pinned} title={pinned ? "Unpin this moment" : "Pin this moment (find it in World › Journal)"} onClick={() => togglePin(e.text)}>{pinned ? "★ Pinned" : "☆ Pin"}</button>;
              })()}
            </div>
          )))}
          {busy && <GmWriting />}
          {state.gameOver && !busy && <Epilogue state={state} ending={endingOf(state)} onInherit={inherit} />}
          {isKing && !state.legendShown && !state.gameOver && !busy && <Epilogue state={state} ending="King of the Pirates" onClose={() => setState({ ...state, legendShown: true })} />}
          <div ref={logEnd} />
        </div>
        {state.warlordOffer && (
          <div className="op-card op-alert" role="alert">
            <b><Sym name="scroll" /> The World Government offers you a seat among the Seven Warlords of the Sea.</b>
            <p className="op-muted"><small>Accept: your bounty is frozen and the Marines leave you alone — but you serve the Government when called, and betraying it costs the title. Refuse: you stay free.</small></p>
            <div className="op-row">
              <button className="op-primary" disabled={busy} onClick={() => stage("I accept the seat among the Seven Warlords.", (s) => answerWarlordOffer(s, true))}>Accept</button>
              <button disabled={busy} onClick={() => stage("I refuse the World Government's offer to become a Warlord.", (s) => answerWarlordOffer(s, false))}>Refuse</button>
            </div>
          </div>
        )}
        {dyingList(state).filter((d) => !d.ignored).map((d) => {
          const docs = doctorsFor(state, d.name);
          const mate = state.crew.some((m) => m.name === d.name);
          const fruit = !mate && userFruit(state, d.name);
          const catchIt = fruit && p.items.some(isPlainFruit);
          return (
            <div key={d.name} className="op-card op-alert" role="alert">
              <b><Sym name="cross" /> {d.name} is dying.</b> <span className="op-muted">{state.day < d.until ? "They'll last until the day ends." : "The day is ending — it's now or never."}</span>
              <div className="op-row op-wrap">
                {docs.length ? docs.map((doc) => (
                  <button key={doc} className="op-primary" disabled={busy || !!state.combat} onClick={() => stage(`Treat ${d.name}${doc === "you" ? "" : ` (${doc})`}`, (s) => saveDying(s, d.name, doc))}>
                    {doc === "you" ? "Treat them yourself" : `Have ${doc} treat them`}
                  </button>
                )) : <small className="op-muted">No doctor can reach them: give a crewmate the Doctor role (Crew tab), or let them go.</small>}
                {!mate && (
                  <button className="op-danger" disabled={busy || !!state.combat} title={fruit && !catchIt ? `They hold the ${fruit}. Carry a plain fruit to catch it when they die.` : undefined}
                    onClick={() => stage(`End ${d.name}`, (s) => endDying(s, d.name))}>
                    End them{catchIt ? ` (claim the ${fruit})` : ""}
                  </button>
                )}
                <button disabled={busy} onClick={() => setState(ignoreDying(state, d.name))}>{mate ? "Let them go" : "Ignore"}</button>
              </div>
            </div>
          );
        })}
        {state.pendingCombat && !state.combat && (
          <div className="op-card op-alert" role="alert">
            <b><Sym name="swords" /> {state.pendingCombat.name}{state.pendingCombat.others?.length ? ` and ${state.pendingCombat.others.length} more` : ""} attack{state.pendingCombat.others?.length ? "" : "s"}!</b> {(() => {
              const theirs = state.pendingCombat.others?.length ? groupPower([state.pendingCombat.power, ...state.pendingCombat.others.map((o) => o.power)]) : state.pendingCombat.power;
              return <span className="op-muted op-num" title="A rough guess from power alone: tactics, allies, Haki, items and luck all move it">power {theirs} vs your {powerOf(p)} · ~{duelChance(powerOf(p), theirs)}% to win</span>;
            })()}
            <div className="op-row op-wrap">
              <button className="op-primary" onClick={() => fight(state.pendingCombat)}>Fight</button>
              {canCoupDeBurst(state) && <button disabled={busy} title="฿500,000 of cola" onClick={() => stage("Coup de Burst", (s) => coupDeBurst(s))}>Coup de Burst</button>}
              <button disabled={busy} onClick={() => stage(`I try to avoid fighting ${state.pendingCombat.name} — talking my way out or running.`, (s) => ({ ...s, pendingCombat: undefined }))}>Avoid It</button>
            </div>
          </div>
        )}
        {error && (
          <div className="op-error" role="alert">
            {error}
            <div className="op-row">
              <button onClick={onSettings}>Open AI Settings</button>
              {state.log.length === 0 && <button onClick={() => act("")}>Retry</button>}
            </div>
          </div>
        )}
        <div className="op-suggest">
          {state.voyage && !state.combat && (() => {
            const dest = LOCATIONS[state.voyage.to].name.split(" (")[0];
            const hop = LOCATIONS[route(state.location, state.voyage.to, state)[0]].name.split(" (")[0];
            return <>
              <button className="op-chip op-primary" disabled={busy} onClick={() => act(`I sail on toward ${dest}: next stop, ${hop}.`, setCourse(state, state.voyage.to))}><Sym name="wheel" /> Sail On to {hop}{hop !== dest && ` (bound for ${dest})`}</button>
              <button className="op-chip" aria-label="Drop the course" disabled={busy} onClick={() => setState({ ...state, voyage: null })}>✕ Drop course</button>
            </>;
          })()}
          {state.options.length > 0 && <button className="op-chip op-chip-clear" aria-label="Clear suggestions" onClick={() => setState({ ...state, options: [] })}>✕ Clear</button>}
          {state.options.map((o) => <button key={o} className="op-chip" aria-label={`Add to action: ${o}`} onClick={() => queue(o)}>+ {o}</button>)}
          <select aria-label="Add a quick action" value="" onChange={(e) => e.target.value && queue(e.target.value)}>
            <option value="">Quick action…</option>
            {QUICK_ACTIONS.map((o) => <option key={o}>{o}</option>)}
          </select>
        </div>
        <form className="op-input" onSubmit={(e) => { e.preventDefault(); send(); }}>
          {staged.map((i) => (
            <div key={i.text} className="op-staged">
              <span><Sym name="scroll" /> {i.text.replace(/^\[[^\]]*\]\s*/, "").split(" Narrate")[0]}</span>
              <button type="button" className="op-mini" aria-label="Cancel this action" onClick={() => setStaged((cur) => cur.filter((x) => x !== i))}>✕</button>
            </div>
          ))}
          <textarea ref={inputRef} name="op-action" autoComplete="off" aria-label="Your action" value={input} onChange={(e) => setInput(e.target.value)}
            placeholder={staged.length ? "Add anything else you say or do (optional), then press Enter or Act…" : "What do you do? Type, or pick suggestions to combine them — then press Enter or Act…"}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
          <span className="op-input-btns">
            <button className="op-primary" disabled={busy || (!input.trim() && !staged.length)}>{busy ? "Writing…" : "Act"}</button>
            <button type="button" className="op-mini" disabled={busy || !undoStack.length || !!state.combat || ironman} title={ironman ? "Ironman: no undo" : "Go back to before your last turn (Ctrl+Z)"} onClick={undo}>Undo{undoStack.length > 1 ? ` (${undoStack.length})` : ""}</button>
          </span>
        </form>
      </main>

      {tab && (
      <div className="op-screen-back" onClick={(e) => e.target === e.currentTarget && setTab(null)}>
      <section className="op-panel op-side op-tabscreen" role="dialog" aria-modal="true" aria-label={TABS.find((x) => x[0] === tab)?.[1]}>
        <header className="op-screen-head">
          <div className="op-tabs" role="tablist">{TABS.map(([t, label, icon]) => (
            <button key={t} role="tab" aria-selected={tab === t} aria-label={label} title={label} className={tab === t ? "op-active" : ""} onClick={() => setTab(t)}><Sym name={icon} /> <span>{label}</span></button>
          ))}</div>
          <button className="op-mini op-screen-close" onClick={() => setTab(null)} aria-label="Close and return to the story">✕</button>
        </header>
        {tab === "character" && (
          <div className="op-sheet op-char">
        <AbilityBlocks stats={p.stats} onRaise={p.statPoints > 0 ? (k) => setState(spendStatPoint(state, k)) : null} />
        <details open>
          <summary>Haki &amp; Devil Fruit</summary>
          <Training state={state} />
          <HakiDrill state={state} act={stage} busy={busy} />
          <p><small>Fruit: {[p.fruit, ...p.extraFruits].filter(Boolean).map((f) => fruitTier(f) ? `${f} [${fruitTier(f)} tier]` : f).join(" + ") || "none"}{p.bodyKnown && ` · ${p.multiFruit ? "body can hold many fruits" : "one fruit only"}`}</small></p>
          {fruitPassive(p).desc.map((d) => <p key={d} className="op-good"><small>In battle: {d}</small></p>)}
        </details>
        <details open>
          <summary>Bounty &amp; Profile</summary>
          <button className="op-poster" onClick={() => downloadPoster(state)} title="Download as an image">
            {isWorldGov(state) ? <>{["marines", "sword"].includes(state.allegiance.faction) ? "MARINE" : "AGENT"}<br /><b>{state.allegiance.rank || "Officer"}</b></> : <>WANTED<br /><b className="op-num">{berries(p.bounty)}</b></>}
            <small>Download poster</small>
          </button>
          {state.bountyLog?.length > 0 && !isWorldGov(state) && (
            <ul className="op-journal" aria-label="Why your bounty rose">
              {[...state.bountyLog].reverse().slice(0, 5).map((b, i) => (
                <li key={i}><b className="op-num">+{berries(b.to - b.from)}</b> <small className="op-muted">Day {b.day}</small><br /><small>{b.why}</small></li>
              ))}
            </ul>
          )}
          <details className="op-look-edit">
            <summary>Change Your Sprite</summary>
            <LookPicker person={p} onChange={(look) => setState({ ...state, player: { ...p, look } })} />
          </details>
          <dl>
            <dt>Side</dt><dd>{state.allegiance.faction === "own" ? `Captain${state.crewName ? ` · ${state.crewName}` : ""}` : state.allegiance.faction === "independent" ? "No flag" : `${FACTIONS[state.allegiance.faction]?.name}${state.allegiance.rank ? ` · ${state.allegiance.rank}` : ""}`}</dd>
            <dt>Ship</dt><dd>{state.ship.name || state.ship.type} ({state.ship.hull}/{state.ship.maxHull})</dd>
            <dt>Dream</dt><dd>{p.dream}</dd>
            <dt>Gear</dt><dd>{Object.values(p.gear || {}).map((id) => gearDef(id)?.name).filter(Boolean).join(", ") || "none"}</dd>
          </dl>
        </details>
        <details open>
          <summary>Inventory ({p.items.length})</summary>
          <div className="op-slots">
            {[["weapon", "Weapon", "swords"], ["dial", "Dial", "shell"], ["cuffs", "Cuffs", "chain"]].map(([slot, label, icon]) => {
              const g = gearDef(p.gear?.[slot]);
              return (
                <div key={slot} className={`op-slot${g ? "" : " op-slot-empty"}`} title={g?.desc || `No ${label.toLowerCase()} equipped`}>
                  <span className="op-item-icon"><Sym name={g?.icon || icon} /></span>
                  <span className="op-slot-text"><small className="op-muted">{label}{g && state.hone?.[g.id] ? ` · honed +${state.hone[g.id]}` : ""}</small><b>{g?.name || "—"}</b></span>
                  {g && slot === "weapon" && canShop(state) && (state.hone?.[g.id] || 0) < MAX_HONE && (
                    <button className="op-mini op-num" title="A smith hones it: +5% damage" disabled={busy || !!state.combat || p.berries < honeCost(state.hone?.[g.id] || 0)}
                      onClick={() => setState(honeWeapon(state, g.id))}>Hone {berries(honeCost(state.hone?.[g.id] || 0))}</button>
                  )}
                  {g && <button className="op-mini" disabled={busy || !!state.combat} onClick={() => setState(unequipItem(state, slot))}>Unequip</button>}
                </div>
              );
            })}
          </div>
          {p.items.length === 0 && <p className="op-muted">Your bag is empty. Markets sell supplies; adventures turn up the rest.</p>}
          {(() => {
            const kind = (i) => (i.startsWith("Devil Fruit: ") ? 3 : !itemDef(i) ? 4 : itemDef(i).slot ? 1 : itemDef(i).value ? 2 : 0);
            const groups = ["Supplies", "Spare Gear", "Treasure", "Devil Fruits", "Story Items"];
            const off = busy || !!state.combat;
            const worth = p.items.filter((i) => itemDef(i)?.value).reduce((t, i) => t + sellPrice(i), 0);
            return groups.map((title, g) => {
              const list = [...new Set(p.items)].filter((i) => kind(i) === g);
              if (!list.length) return null;
              return (
                <section key={title} className="op-bag">
                  <h4>{title}{g === 2 && <small className="op-muted op-num"> · worth {berries(worth)}</small>}</h4>
                  {list.map((i) => {
                    const d = itemDef(i);
                    const n = p.items.filter((x) => x === i).length;
                    const fruit = i.startsWith("Devil Fruit: ") ? i.slice("Devil Fruit: ".length) : "";
                    return (
                      <div key={i} className="op-item">
                        <span className="op-item-icon"><Sym name={d?.icon || (fruit ? "fruit" : "scroll")} /></span>
                        <div className="op-item-body">
                          <b>{fruit || i}{n > 1 && <span className="op-count op-num">×{n}</span>}</b>
                          {d?.desc && <small className="op-muted">{d.desc}</small>}
                          <div className="op-item-actions">
                            {(d?.heal || d?.morale) && <button className="op-mini" disabled={off || (d.heal && p.hp >= p.maxHp)} onClick={() => setState(consumeItem(state, i).state)}>Use{d.heal ? ` · +${d.heal} HP` : ""}</button>}
                            {d?.slot && <button className="op-mini" disabled={off} onClick={() => setState(equipItem(state, i))}>Equip</button>}
                            {d?.slot && state.crew.length > 0 && (
                              <select className="op-mini" aria-label={`Give ${i} to a crewmate`} value="" disabled={off} onChange={(e) => e.target.value && setState(giveGear(state, i, e.target.value))}>
                                <option value="">Give to…</option>
                                {state.crew.map((m) => <option key={m.name} value={m.name}>{m.name}</option>)}
                              </select>
                            )}
                            {mapIsland(i) && (LOCATIONS[state.location]?.name === mapIsland(i)
                              ? <button className="op-mini" disabled={off} onClick={() => stage(`Dig at the X (${i})`, (s) => digTreasure(s, i))}>Dig at the X</button>
                              : <><small className="op-muted">X marks a spot on {mapIsland(i)}</small>
                                {Object.values(LOCATIONS).some((l) => l.name === mapIsland(i)) && <button className="op-mini" disabled={off} onClick={() => { const to = Object.values(LOCATIONS).find((l) => l.name === mapIsland(i)).id; stage(sailOrder(state, to), (s) => setCourse(s, to)); }}>Sail There</button>}</>)}
                            {vivreCard(state, i) && <small className="op-muted">{vivreCard(state, i)}</small>}
                            {!d && !fruit && !mapIsland(i) && <button className="op-mini" disabled={off} onClick={() => stage(`I use my ${i}.`)}>Use in Story</button>}
                            {fruit && (
                              <button className="op-mini" disabled={busy} onClick={() => {
                                const warning = !p.fruit ? ""
                                  : !p.bodyKnown ? `You already ate the ${p.fruit}. Almost every body is torn apart by a second Devil Fruit — only rare ones like Blackbeard's survive, and you don't know which you have. Take the chance?`
                                  : p.multiFruit ? "" : "Doctors confirmed your body can't hold a second Devil Fruit. Eating it will kill you. Eat it anyway?";
                                if (warning && !window.confirm(warning)) return;
                                stage(`Eat the ${fruit}`, (s) => { const { state: eaten, outcome } = eatFruit(s, fruit); return { state: eaten, summary: fruitSummary(outcome, fruit) }; });
                              }}>Eat{fruitTier(fruit) && ` (${fruitTier(fruit)} tier)`}</button>
                            )}
                            {sellPrice(i) > 0 && canShop(state) && <button className="op-mini op-num" disabled={off} onClick={() => setState(sellItem(state, i))}>Sell {berries(sellPrice(i))}</button>}
                            {fruit && canShop(state) && <button className="op-mini" disabled={off} title={`Fruit hunters bid against each other; about ${berries(fruitPrice(fruit))} for a fruit of this tier`} onClick={() => {
                              if (!window.confirm(`Put the ${fruit} up for auction? The highest bidder gets it.`)) return;
                              stage(`Auction the ${fruit}`, (s) => { const r = auctionFruit(s, i); return { state: r.state, summary: r.summary }; });
                            }}>Auction</button>}
                            <button className="op-mini op-drop" disabled={off} aria-label={`Throw away one ${fruit || i}`} title="Throw away one" onClick={() => window.confirm(`Throw away one ${fruit || i}?`) && setState(dropItem(state, i))}>✕</button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </section>
              );
            });
          })()}
        </details>
          </div>
        )}
        {tab === "here" && (
          <>
            <div className="op-isle-hero">
              <WikiPhoto name={loc?.name.split(" (")[0]} alt={loc?.name} className="op-scene op-photo" fallback={<SceneArt loc={state.location} />} />
              <div className="op-isle-hero-name"><b>{loc?.name}</b><small>{SEAS[loc?.sea]?.name} · Day {state.day}</small></div>
            </div>
            <div className="op-row-between"><h3>In the Scene</h3>
              {new Set([...state.present, ...state.crew.map((m) => m.name)]).size >= 2 && <button className="op-mini" disabled={busy} onClick={() => setChatOpen(true)}><Sym name="snail" /> Private chat</button>}
              {canRaidVault(state) && <button className="op-mini" disabled={busy || vaultWait(state) > 0 || !!state.combat} title={`${state.govVault.join(", ")} · ${vaultChance(state)}% chance against Warlord-level guards`} onClick={() => {
                if (!window.confirm(`Raid the Government's Devil Fruit vault? ${state.govVault.length} fruit${state.govVault.length === 1 ? "" : "s"} inside, ${vaultChance(state)}% chance. Win or lose, the Government won't forget it.`)) return;
                try { raidVault(state); stage("Raid the Government's fruit vault", (s) => raidVault(s)); } catch (e) { window.alert(e.message); }
              }}>{vaultWait(state) ? `Vault on alert ${vaultWait(state)}d` : `Raid the Fruit Vault (${state.govVault.length})`}</button>}
              {arenaOpen(state) && <button className="op-mini" disabled={busy || arenaWait(state) > 0 || !!state.combat} title="Three rounds, ฿1,000,000 entry" onClick={() => {
                try { enterArena(state); stage("Enter the arena", (s) => enterArena(s)); } catch (e) { window.alert(e.message); }
              }}>{arenaWait(state) ? `Next tournament in ${arenaWait(state)}d` : state.location === "dressrosa" ? "Enter the Corrida Colosseum" : "Enter the Festival Tournament"}</button>}
            </div>
            {present.length ? present.map((c) => <CharacterCard key={c.name} c={c} state={state} act={stage} busy={busy} onFight={fight} />) : <p className="op-muted">Nobody notable.</p>}
            {nearby.length ? (
              <details className="op-nearby">
                <summary><h3>Elsewhere on This Island ({nearby.length})</h3></summary>
                {nearby.map((c) => <CharacterCard key={c.name} c={c} state={state} act={stage} busy={busy} onFight={fight} />)}
              </details>
            ) : <p className="op-muted">No other famous names here — but anything can happen.</p>}
          </>
        )}
        {tab === "chart" && (
          <>
            <p className="op-muted op-chart-tip"><small>Tap an island to read about it and set sail. <Sym name="logpose" /> gold = you, red = selected.</small></p>
            <SeaChart state={state} selected={selectedLoc} onSelect={setSelectedLoc} territory={territory} />
            <div className="op-row op-wrap">
              <button className="op-enlarge" onClick={() => setChartBig(true)}><span aria-hidden="true">⛶ </span>Enlarge Chart</button>
              <button className="op-enlarge" aria-pressed={!!territory} onClick={() => setTerritory(territory ? null : "all")}><Sym name="roger" /> {territory ? "Hide Territories" : "Show Territories"}</button>
            </div>
            {territory && <TerritoryLegend state={state} territory={territory} setTerritory={setTerritory} />}
            {selCard}
          </>
        )}
        {tab === "quests" && <Quests state={state} setState={setState} act={stage} busy={busy} />}
        {tab === "crew" && <CrewShip state={state} setState={setState} act={stage} busy={busy} people={<People state={state} act={stage} busy={busy} />} />}
        {tab === "world" && (
          <div className="op-tabs op-subtabs" role="tablist">{[["news", "News"], ["territory", "Territory"], ["posters", "Wanted"], ["journal", "Journal"], ["codex", "Codex"]].map(([t, label]) => (
            <button key={t} role="tab" aria-selected={worldTab === t} className={worldTab === t ? "op-active" : ""} onClick={() => setWorldTab(t)}>{label}</button>
          ))}</div>
        )}
        {tab === "world" && worldTab === "news" && <News state={state} />}
        {tab === "world" && worldTab === "territory" && <Territory state={state} setState={setState} />}
        {tab === "world" && worldTab === "posters" && <PosterWall state={state} />}
        {tab === "world" && worldTab === "codex" && <Codex state={state} act={stage} busy={busy} onFight={fight} />}
        {tab === "world" && worldTab === "journal" && (
          <>
            <input type="search" className="op-search" aria-label="Search your story, journal and deeds" placeholder="Search your story, journal and deeds…" value={query} onChange={(e) => setQuery(e.target.value)} />
            {query.trim() ? (() => {
              const q = query.trim().toLowerCase();
              const hits = [
                ...state.pins.map((x) => ({ where: `Pinned · Day ${x.day}`, text: x.text })),
                ...state.journal.map((x) => ({ where: `Journal · Day ${x.day}`, text: x.text })),
                ...state.deeds.map((x) => ({ where: `Deed · Day ${x.day}`, text: x.text })),
                ...state.log.filter((x) => x.role !== "scene" && !rawReplyOf(x.text)).map((x) => ({ where: x.role === "gm" ? "Story" : "You", text: x.text })),
              ].filter((x) => x.text.toLowerCase().includes(q));
              return hits.length ? <ul className="op-journal">{hits.slice(-40).reverse().map((h, i) => <li key={i}><b>{h.where}</b> <Snippet text={h.text} q={q} /></li>)}</ul>
                : <p className="op-muted">Nothing matches. Only the last {state.log.length} story entries are kept — pin moments you want to keep.</p>;
            })() : state.pins.length > 0 && (
              <>
                <h3>Pinned Moments</h3>
                <ul className="op-journal">{[...state.pins].reverse().map((x, i) => (
                  <li key={i}><details><summary><b>Day {x.day}</b> {x.text.replace(/[*_#>]/g, "").slice(0, 90)}…</summary><ReactMarkdown components={MD}>{x.text}</ReactMarkdown></details></li>
                ))}</ul>
              </>
            )}
            {state.arcs.length > 0 && (
              <>
                <h3>Story Arcs</h3>
                <ul className="op-journal">{[...state.arcs].reverse().map((a, i) => (
                  <li key={i}><b>{a.title}</b> <span className="op-muted">· {LOCATIONS[a.location]?.name} · vs {a.villain} · {{ won: "Victory", lost: "Defeat", left: "Left unfinished" }[a.outcome]}</span></li>
                ))}</ul>
              </>
            )}
            {state.majorEvents.length > 0 && (
              <>
                <h3>World Events You Lived Through</h3>
                <ul className="op-journal">{[...state.majorEvents].reverse().map((e, i) => <li key={i}><b>Day {e.day}: {e.title}</b> — {e.outcome}</li>)}</ul>
              </>
            )}
            <h3>Journal</h3>
            <ul className="op-journal">{[...state.journal].reverse().map((j, i) => <li key={i}><b>Day {j.day}</b> {j.text}</li>)}</ul>
          </>
        )}
      </section>
      </div>
      )}
      {state.bountyJump && !state.bountyJump.seen && !state.combat && (
        <div className="op-modal" role="dialog" aria-modal="true" aria-labelledby="op-bounty-title">
          <div className="op-modal-body op-bounty">
            <div className="op-poster op-poster-big">
              <span id="op-bounty-title">WANTED</span>
              <small>{onlyAlive(state) ? "ONLY ALIVE" : "DEAD OR ALIVE"}</small>
              <b className="op-num">{p.name}</b>
              <s className="op-num">{berries(state.bountyJump.from)}</s>
              <b className="op-num op-bounty-new">{berries(state.bountyJump.to)}</b>
            </div>
            <p>Your new wanted poster is all over the seas!</p>
            <div className="op-row">
              <button onClick={() => downloadPoster(state)}>Download Poster</button>
              <button className="op-primary" autoFocus onClick={() => setState({ ...state, bountyJump: { ...state.bountyJump, seen: true } })}>Nice!</button>
            </div>
          </div>
        </div>
      )}
      {chartBig && (
        <div className="op-modal" role="dialog" aria-modal="true" aria-label="Sea chart" onKeyDown={(e) => e.key === "Escape" && setChartBig(false)}>
          <div className="op-modal-body op-chart-big">
            <div className="op-row-between"><h2>Sea Chart</h2><button autoFocus onClick={() => setChartBig(false)}>Close</button></div>
            <SeaChart state={state} selected={selectedLoc} onSelect={setSelectedLoc} labels territory={territory || "all"} />
            <TerritoryLegend state={state} territory={territory || "all"} setTerritory={setTerritory} />
            {selCard}
          </div>
        </div>
      )}
      {prep && !state.combat && (
        <div className="op-modal" role="dialog" aria-modal="true" aria-labelledby="op-prep-title" onKeyDown={(e) => e.key === "Escape" && setPrep(null)}>
          <div className="op-modal-body op-prep">
            <h2 id="op-prep-title">{prep.others.length ? `Battle plan: you vs ${prep.name}${CAPTAINS[prep.name] || ORGS[prep.name] ? `'s ${(ORGS[prep.name] || CAPTAINS[prep.name])[0]}` : " and company"}` : `Prepare to fight ${prep.name}`}</h2>
            <p className="op-muted op-num">{prep.others.length ? (() => { const mine = prep.others.filter((o) => !prep.duels[o.name]); const duels = prep.others.length - mine.length; return `You face ${groupPower([prep.power, ...mine.map((o) => o.power)])}${mine.length ? ` (${prep.power} + ${mine.length} more)` : ""}${duels ? ` · ${duels} in crew duels` : ""}`; })() : `Their power ${prep.power}`} · yours {powerOf(p)}. Pick a plan — the dice decide if it works.</p>
            {(() => { const a = alliesHere(state, [prep.name, ...prep.others.map((o) => o.name)]).filter((x) => !Object.values(prep.duels).includes(x.name)); return a.length ? <p className="op-good"><small>Allies fighting beside you: {a.slice().sort((x, y) => y.power - x.power).slice(0, 2).map((x) => x.name).join(" and ")}</small></p> : null; })()}
            <FightLineup state={state} prep={prep} setPrep={setPrep} />
            {TACTICS.filter((t) => !t.sea || (prep.atSea && hasShip(prep.name))).map((t) => {
              const off = t.needsCrew && !state.crew.length;
              return (
                <button key={t.id} className="op-tactic" disabled={off} onClick={() => beginFight(t.id)} autoFocus={t.id === "headon"}>
                  <b>{t.label}</b>{t.stat && <span className="op-muted"> · {t.stat}</span>}<small>{off ? "You need a crew for this." : t.desc}</small>
                </button>
              );
            })}
            <button className="op-ghost" onClick={() => setPrep(null)}>Cancel</button>
          </div>
        </div>
      )}
      {checkpoints && <Checkpoints state={state} setState={(s) => { setUndoStack([]); turnStart.current = s; setState(s); }} onClose={() => setCheckpoints(false)} />}
      {chatOpen && <SideChat state={state} onClose={() => setChatOpen(false)} />}
      {state.combat && <Combat state={state} setState={setState} onFinish={finishFight} busy={busy} />}
    </div>
  );
}

export default function OnePieceGame() {
  const [state, setState] = useState(null);
  const [screen, setScreen] = useState("menu");
  const [showSettings, setShowSettings] = useState(false);
  const [showSound, setShowSound] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [menuMsg, setMenuMsg] = useState("");
  const [toast, setToast] = useState(null); // feats just earned
  const [, bump] = useState(0);
  const fileRef = useRef(null);
  const activeId = activeSlotId();
  const activeSlot = listSlots().find((s) => s.id === activeId);

  // Autosave after every change. Every state here already has a slotId (set on create/load/import).
  useEffect(() => {
    if (!state) return;
    try {
      writeSlot(state);
      setSaveError("");
      // The Hall of Legends: new feats, and a captain's entry once their story ends.
      const fresh = earnFeats(state);
      if (fresh.length) { setToast(fresh); sfx("level"); }
      if (state.gameOver || titlesOf(state).includes("pirateKing")) recordRun(state);
    } catch {
      setSaveError("Couldn't save — browser storage is full. Export your save, then delete old ones.");
    }
  }, [state]);

  // Music for the situation: menus, exploring, a fight, or a boss (an Emperor, an arc villain, someone far stronger).
  const fightNow = screen === "play" ? state?.combat : null;
  const situation = screen !== "play" || !state ? "menu"
    : fightNow ? (fightNow.phases || fightNow.oppPower - powerOf(state.player) >= 15 ? "boss" : "battle")
      : state.bigEvent?.phase === "active" ? "event" : dyingList(state).length ? "sad" : "explore";
  useEffect(() => { playMusic(situation); }, [situation]);
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const open = (id) => {
    try {
      const s = loadSlot(id);
      if (s) { setState(s); setScreen("play"); }
    } catch (e) { setMenuMsg(e.message); }
  };

  const onImport = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const s = importSave(await file.text());
      setMenuMsg(`Imported ${s.player.name} (Day ${s.day}).`);
      bump((n) => n + 1);
    } catch (err) { setMenuMsg(err.message); }
  };

  return (
    <div className="op-root">
      {screen === "menu" && (
        <div className="op-screen op-title">
          <div className="op-hero" aria-hidden="true">
            <div className="op-hero-sun" />
            <svg className="op-hero-ship" viewBox="0 0 160 130">
              <path d="M80 8 V92" stroke="#3d2412" strokeWidth="4" />
              <path d="M80 12 L112 18 L80 26 Z" fill="#111" />
              <circle cx="92" cy="18" r="3.2" fill="#f5f5f5" /><path d="M87 22 L97 14 M87 14 L97 22" stroke="#f5f5f5" strokeWidth="1.6" />
              <path d="M44 30 Q80 22 116 30 Q120 52 116 70 Q80 62 44 70 Q40 50 44 30 Z" fill="#f4ead2" stroke="#b9a37a" strokeWidth="2" />
              <circle cx="80" cy="49" r="9" fill="#111" /><circle cx="76.5" cy="47.5" r="2" fill="#f4ead2" /><circle cx="83.5" cy="47.5" r="2" fill="#f4ead2" />
              <path d="M66 58 L94 40 M66 40 L94 58" stroke="#111" strokeWidth="3" />
              <path d="M12 88 H148 L132 116 H30 Z" fill="#7a4a24" stroke="#3d2412" strokeWidth="3" />
              <path d="M18 96 H142" stroke="#3d2412" strokeWidth="2" />
              {[46, 64, 82, 100, 118].map((x) => <circle key={x} cx={x} cy="105" r="3" fill="#2b1a0e" />)}
            </svg>
            <div className="op-hero-sea" />
          </div>
          <h1>ONE PIECE<small>Grand Line Saga</small></h1>
          <p className="op-tagline">Set sail, find your crew and chase the One Piece — an AI-narrated adventure across the Grand Line.</p>
          {activeSlot && (
            <button className="op-continue" onClick={() => open(activeSlot.id)}>
              <span className="op-continue-head">WANTED</span>
              <b>{activeSlot.name}</b>
              <span className="op-num">{activeSlot.bounty ? berries(activeSlot.bounty) : "No bounty yet"}</span>
              <small>Continue · Day {activeSlot.day}{LOCATIONS[activeSlot.location] ? ` · ${LOCATIONS[activeSlot.location].name}` : ""}</small>
            </button>
          )}
          <div className="op-col op-planks">
            <button onClick={() => setScreen("create")}><Sym name="roger" /> New Adventure</button>
            <button onClick={() => setScreen("load")}><Sym name="scroll" /> Load Game</button>
            <button onClick={() => setScreen("hall")}><Sym name="crown" /> Hall of Legends</button>
            <button onClick={() => fileRef.current?.click()}><Sym name="anchor" /> Import Save File</button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden aria-hidden="true" onChange={onImport} />
            <button onClick={() => setShowSettings(true)}><Sym name="snail" /> AI Settings</button>
            <button onClick={() => setShowSound(true)}><Sym name="shell" /> Sound</button>
          </div>
          <p className="op-muted" aria-live="polite">{menuMsg}</p>
          <p className="op-muted op-small">Non-commercial fan project. ONE PIECE © Eiichiro Oda / Shueisha / Toei Animation.</p>
        </div>
      )}
      {screen === "load" && (
        <div className="op-screen">
          <div className="op-row-between"><h1>Load Game</h1><button onClick={() => setScreen("menu")}>Back</button></div>
          <SaveSlots onLoad={open} onChanged={() => bump((n) => n + 1)} />
        </div>
      )}
      {screen === "hall" && <HallOfLegends onBack={() => setScreen("menu")} />}
      {screen === "create" && (
        <Creator onBack={() => setScreen("menu")} onStart={(s) => {
          // Claim the slot before the first AI turn so autosaves never fork into a second slot.
          try { setState(writeSlot(s)); } catch { setState({ ...s, slotId: `tmp${Date.now()}` }); }
          setScreen("play");
        }} />
      )}
      {screen === "play" && state && (
        <Play state={state} setState={setState} saveError={saveError}
          onSettings={() => setShowSettings(true)} onSound={() => setShowSound(true)} onMenu={() => setScreen("menu")} />
      )}
      {showSettings && <AISettings onClose={() => setShowSettings(false)} />}
      {showSound && <SoundSettings onClose={() => setShowSound(false)} />}
      {toast && (
        <div className="op-toast" role="status" onClick={() => setToast(null)}>
          {toast.map((f) => <div key={f.id}><Medal kind={f.gold ? "gold" : "bronze"} label="" /> <span><b>{f.gold ? "Gold feat" : "Feat earned"}: {f.name}</b><small>{f.desc}</small></span></div>)}
        </div>
      )}
    </div>
  );
}
