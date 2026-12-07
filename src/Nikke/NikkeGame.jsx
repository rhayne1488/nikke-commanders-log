// NIKKE RPG: title screen, save slots, Commander creation and the main play screen.
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ReactMarkdown from "react-markdown";
import "./nikke.css";
import { MUSIC_SLOTS, addTracks, nextSong, playMusic, refreshMusic, removeTrack, saveSoundSettings, sfx, soundSettings, trackNames } from "./audio.js";
import {
  BACKGROUNDS, DIFFICULTIES, ELEMENT_COLOR, FACTIONS, FORM_STEP, HUMANS, LOCATIONS, NAMED_RAPTURES, NIKKES, NPC_NIKKES, RANKS, RAPTURE_CLASSES, SHOP, SQUADS, STAT_HELP, STAT_KEYS, YOUTHFUL,
} from "./data/world.js";
import { rawReplyOf, runTurn, sideChat } from "./engine.js";
import { FORMATIONS, INTENTS, MOVES, avgPower, combatRound, endCombat, fullBurstReady, startCombat, unitsLeft, weakTo } from "./combat.js";
import {
  CHEATS, OP_STAGES, activeSlotId, applyResult, attemptRecruit, bondLevel, buyItem, canShop, cheat, closeness, controlOf, deleteSlot, findPerson, intimateActions, formOf, importSave, nextFormAt, listSlots, loadSlot,
  localsAt, memoryWipe, missionOf, earlyWipe, EARLY_WIPE, EARLY_WIPE_COST, skinsOf, skinOf, setSkin, SKIN_BOND, squadSpot, stripOptions, markerLive, missionFight, abandonQuest, reputationOf, repLabel, tripDays, newGame, BG_PERKS, STARTER_SQUADS, ntrIntervene, ntrSetRival, ntrSetTarget, ntrStage, ntrTargets, rankOf, recruitChance, recruitWait, rollStats, setNtr, spendPoint, statMod, threatOf, toggleDeploy, travel, applyItem, acceptMission, commandStrength, KM, placeOf, modesFor, fieldThreat, SEA, writeSlot, xpToNext, WIPE_COST,
} from "./state.js";
import { RIVALS } from "./data/rivals.js";
import { reputeOf } from "./data/reputation.js";
import { useWikiFile, useWikiImage, wikiFileKey } from "./wikiImages.js";
import { ApiProviderSelector, ProviderSettingsPanel } from "../Game/GameUI/settings.jsx";
import { getStoredProvider, loadProviderSettingsFormState, normalizeProvider, persistProviderSetting } from "../Game/AI/providerConfig.js";

// What the player can see of a character's mission: confidential ones show only as "away".
const missionLabel = (state, name) => {
  const m = missionOf(state, name);
  if (!m) return "";
  const left = m.end - state.day;
  return m.secret ? "away on confidential duty" : `on mission: ${m.text} at ${LOCATIONS[m.location]?.name} (${left} day${left === 1 ? "" : "s"} left)`;
};
const credits = (n) => `${Number(n || 0).toLocaleString()} cr`;
const fmtMod = (n) => `${n >= 0 ? "+" : ""}${n}`;
const attitudeLabel = (a) => (a >= 60 ? "Devoted" : a >= 25 ? "Friendly" : a > -25 ? "Neutral" : a > -60 ? "Hostile" : "Enemy");

// Things to do with someone, beyond Talk / Recruit / Fight. Mature ones only show with mature content on.
const ACTIONS = [
  ["Get to know her", [
    ["Ask about her past", (n) => `I ask ${n} about her past and what she remembers.`],
    ["Share a meal", (n) => `I invite ${n} to share a meal.`],
    ["Give a gift", (n) => `I give ${n} a small gift.`],
    ["Ask for a request", (n) => `I ask ${n} if there's something she needs done.`],
    ["Ask for intel", (n) => `I ask ${n} what she's heard lately.`],
  ]],
  ["Commander", [
    ["Counsel her", (n) => `I sit down with ${n} for a one-on-one counseling session.`],
    ["Train together", (n) => `I run a training drill with ${n}.`],
    ["Give an order", (n) => `I give ${n} an order: `],
    ["Reprimand", (n) => `I reprimand ${n} sharply.`],
  ]],
  ["Romance", [
    ["Flirt", (n) => `I flirt with ${n}.`],
    ["Ask on a date", (n) => `I ask ${n} out on a date.`],
    ["Confess", (n) => `I confess my feelings to ${n}.`],
  ]],
  ["After hours (mature)", [
    ["Invite to my room", (n) => `I invite ${n} back to my room at the Outpost tonight, if she wants to.`],
    ["Get intimate", (n) => `If ${n} wants it too, we get intimate.`],
  ], "mature"],
];

function useEscape(onClose) {
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
}

function AISettings({ onClose }) {
  const [provider, setProvider] = useState(() => getStoredProvider());
  const [settings, setSettings] = useState(() => loadProviderSettingsFormState());
  useEffect(() => { localStorage.setItem("api_provider", normalizeProvider(provider)); }, [provider]);
  useEscape(onClose);
  return (
    <div className="nk-modal" role="dialog" aria-modal="true" aria-labelledby="nk-ai-title">
      <div className="nk-modal-body">
        <div className="nk-row-between"><h2 id="nk-ai-title">AI Settings</h2><button onClick={onClose}>Close</button></div>
        <p className="nk-muted">The Game Master is an AI. Pick a provider and paste your own API key (stored only on this device).</p>
        <ApiProviderSelector provider={provider} onProviderChange={setProvider} />
        <ProviderSettingsPanel provider={provider} settings={settings}
          onSettingChange={(k, v) => { setSettings((s) => ({ ...s, [k]: v })); persistProviderSetting(k, v); }} />
      </div>
    </div>
  );
}

function SoundSettings({ onClose }) {
  const [set, setSet] = useState(soundSettings);
  const [names, setNames] = useState({});
  const [err, setErr] = useState("");
  useEscape(onClose);
  useEffect(() => { trackNames().then(setNames).catch(() => setErr("This browser can't store music files.")); }, []);
  const change = (k, v) => { const n = { ...set, [k]: Number(v) }; setSet(n); saveSoundSettings(n); };
  const reload = () => trackNames().then(setNames).then(refreshMusic);
  return (
    <div className="nk-modal" role="dialog" aria-modal="true" aria-labelledby="nk-sound-title">
      <div className="nk-modal-body">
        <div className="nk-row-between"><h2 id="nk-sound-title">Sound</h2><button onClick={onClose}>Close</button></div>
        <label className="nk-row">Music <input type="range" min="0" max="1" step="0.05" value={set.music} onChange={(e) => change("music", e.target.value)} /></label>
        <button onClick={() => setErr(nextSong() ? "" : "No songs for this moment yet.")}>Next song</button>
        <label className="nk-row">Effects <input type="range" min="0" max="1" step="0.05" value={set.sfx} onChange={(e) => change("sfx", e.target.value)} onPointerUp={() => sfx("crit")} /></label>
        <p className="nk-muted"><small>The NIKKE soundtrack is copyrighted, so add your own audio files for each moment. They stay on this device.</small></p>
        {MUSIC_SLOTS.map((m) => (
          <div key={m.id} className="nk-card">
            <b>{m.label}</b>
            {(names[m.id] || []).map((n, i) => (
              <div key={`${n}-${i}`} className="nk-row-between"><small>♪ {n}</small><button className="nk-mini" aria-label={`Remove ${n}`} onClick={() => removeTrack(m.id, i).then(reload)}>✕</button></div>
            ))}
            <label className="nk-mini nk-file">Add songs…<input type="file" accept="audio/*" multiple className="nk-sr"
              onChange={(e) => { const f = [...e.target.files]; e.target.value = ""; if (f.length) addTracks(m.id, f).then(reload).catch((x) => setErr(x.message)); }} /></label>
          </div>
        ))}
        {err && <small className="nk-error">{err}</small>}
      </div>
    </div>
  );
}

// Click any picture to see it big (the full-size file, not the thumbnail).
const zoom = (url) => window.dispatchEvent(new CustomEvent("nk-zoom", { detail: url.replace(/\/scale-to-width-down\/\d+/, "") }));
const zoomProps = (url, label) => ({
  role: "button", tabIndex: 0, "aria-label": `Enlarge ${label}`, className: "nk-zoomable",
  onClick: (e) => { e.stopPropagation(); zoom(url); },
  onKeyDown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); zoom(url); } },
});
function ZoomView({ url, onClose }) {
  useEscape(onClose);
  return (
    <div className="nk-modal nk-zoom" role="dialog" aria-modal="true" aria-label="Enlarged picture" onClick={onClose}>
      <img src={url} alt="" referrerPolicy="no-referrer" />
      <button className="nk-zoom-close" autoFocus onClick={onClose}>Close</button>
    </div>
  );
}

// Open anyone's information card from anywhere (the root shows it).
const openCard = (name) => window.dispatchEvent(new CustomEvent("nk-card", { detail: name }));
const CardLink = ({ name, children }) => <button className="nk-link" onClick={() => openCard(name)}>{children || name}</button>;

// A character's full-body art from the wiki: her costume's when she wears one, else her form's.
function FullBody({ name, page, skin }) {
  const key = wikiFileKey(page || name);
  const base = wikiFileKey(name);
  const url = useWikiFile([...(skin ? [`${base}_(${skin.replaceAll(" ", "_")})_FB.png`] : []), `${key}_FB.png`]);
  const [broken, setBroken] = useState(false);
  if (url === undefined) return <div className="nk-fullbody nk-fullbody-wait" aria-hidden="true" />;
  if (!url || broken) return <div className="nk-fullbody"><Face name={name} page={page} size={140} /></div>;
  return <div className="nk-fullbody"><img {...zoomProps(url, name)} src={url} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} /></div>;
}

const REPUTE_TEXT = { drawn: "Your fame draws her in.", scornful: "Your fame puts her off.", shy: "Your fame makes her nervous.", unmoved: "Your fame doesn't sway her; she judges you in person." };
function CharacterCard({ name, state, setState, act, busy, onClose }) {
  useEscape(onClose);
  const p = findPerson(name);
  const m = state?.squad.find((x) => x.name === name);
  const f = m ? formOf(m) : p;
  const r = state?.relations[name];
  const rapture = p?.kind === "rapture" || NAMED_RAPTURES.some((x) => x.name === name);
  const skins = m ? skinsOf(name) : [];
  const where = m ? (m.deployed ? "Deployed with you" : `On standby · ${placeOf(state, squadSpot(state, m))?.name}`) : missionLabel(state, name) || (p?.home && !p.past ? `Usually at ${LOCATIONS[p.home]?.name || "?"}` : "");
  return createPortal(
    <div className="nk-modal" role="dialog" aria-modal="true" aria-label={`${name}'s card`} onClick={onClose}>
      <div className="nk-modal-body nk-charcard" onClick={(e) => e.stopPropagation()}>
        {!rapture && <FullBody name={name} page={f?.page} skin={m ? skinOf(m) : ""} />}
        <div className="nk-charinfo">
          <div className="nk-row-between"><h2>{f?.display || name}</h2><button onClick={onClose}>Close</button></div>
          {p?.kind === "nikke" && <Tags p={f} />}
          <p className="nk-muted"><small>{[p?.squad, p?.kind === "nikke" ? `power ${m?.power ?? p.power}` : FACTIONS[p?.faction]?.name, rapture && p?.power ? `power ${p.power}` : "", state.fates[name] ? state.fates[name].status : ""].filter(Boolean).join(" · ")}</small></p>
          <p>{f?.about || p?.about || "No records."}</p>
          {where && <p className="nk-mission"><small>{where}</small></p>}
          {m && (
            <div className="nk-card">
              <Bar value={m.hp} color="#80ed99" label="Condition" />
              <Bar value={m.morale} color="#4cc9f0" label="Morale" />
              <Bar value={m.bond} color="#ffc531" label={`Bond (Lv ${bondLevel(m)})`} />
              {m.corruption > 0 && <Bar value={m.corruption} color="#ef233c" label="Corruption" />}
            </div>
          )}
          {r && <p><small><b>{attitudeLabel(r.attitude)}</b> ({r.attitude}){r.bond ? ` · ${r.bond}` : ""}{r.tendency ? ` · as a lover: ${r.tendency}` : ""}{r.note ? ` — ${r.note}` : ""}</small></p>}
          {state?.mature && state.pregnant?.[name] && <p className="nk-mission"><small>Pregnant with {state.pregnant[name].father ? `${state.pregnant[name].father}'s` : "your"} child · since day {state.pregnant[name].day} ({state.day - state.pregnant[name].day} days)</small></p>}
          {p?.kind === "nikke" && <p className="nk-muted"><small>{REPUTE_TEXT[reputeOf(name)]}</small></p>}
          {p?.forms?.length > 0 && <p className="nk-formname"><small>Forms: {p.forms.map(([fm], i) => `${fm} (P${p.power + FORM_STEP * (i + 1)})`).join(" → ")}</small></p>}
          {skins.length > 0 && (
            <div>
              <small className="nk-muted">Costumes{m.bond < SKIN_BOND ? ` · ask her once your bond reaches ${SKIN_BOND} (now ${m.bond})` : formOf(m).formIndex ? " · not in her current form" : ""}</small>
              <div className="nk-row nk-wrap">
                {skinOf(m) && <button className="nk-mini" disabled={busy} onClick={() => act(`I ask ${name} to change back into her usual outfit.`, setSkin(state, name, ""))}>Usual outfit</button>}
                {skins.map((k) => (
                  <button key={k} className={`nk-mini${skinOf(m) === k ? " nk-on" : ""}`} disabled={busy || m.bond < SKIN_BOND || !!formOf(m).formIndex || skinOf(m) === k}
                    onClick={() => act(`I ask ${name} to change into her "${k}" outfit.`, setSkin(state, name, k))}>{k}</button>))}
              </div>
            </div>
          )}
          {m && setState && <SquadExtras m={m} state={state} setState={setState} />}
        </div>
      </div>
    </div>,
    document.querySelector(".nk-root") || document.body,
  );
}

// A character's picture from the Nikke wiki, or their initials when there's none.
function Face({ name, page, size = 48, zoomable = true }) {
  const p = findPerson(name);
  const url = useWikiImage(p && p.kind !== "rapture" ? page || p.page || p.name : "");
  const [broken, setBroken] = useState(false);
  const ring = ELEMENT_COLOR[p?.element] || "#556";
  return url && !broken
    ? <img {...(zoomable ? zoomProps(url, name) : {})} className={`nk-face${zoomable ? " nk-zoomable" : ""}`} style={{ width: size, height: size, borderColor: ring }} src={url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
    : <span className="nk-face nk-face-txt" style={{ width: size, height: size, borderColor: ring }} aria-hidden="true">{String(name).slice(0, 2)}</span>;
}

// A Nikke in battle: her cover or aiming pose from the wiki, else her full-body art, else her portrait.
function BattlePose({ m, pose }) {
  const f = formOf(m);
  const key = wikiFileKey(f?.page || m.name);
  const url = useWikiFile([`${key}_${pose}.png`, `${key}_FB.png`]);
  const [broken, setBroken] = useState(false);
  if (url === undefined) return <span className="nk-pose" aria-hidden="true" />;
  if (!url || broken) return <Face name={m.name} page={f?.page} size={64} />;
  return <img {...zoomProps(url, m.name)} className={`nk-pose nk-zoomable${m.hp <= 0 ? " nk-down" : ""}`} src={url} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} />;
}

// A Nikke's Burst skill cut-in from the wiki, else her full-body art.
function BurstCutin({ m, delay }) {
  const f = formOf(m);
  const key = wikiFileKey(f?.page || m.name);
  const url = useWikiFile([`${key}_Skill_Burst_Cutscene.png`, `${key}_FB.png`]);
  return (
    <figure className="nk-cutin" style={{ animationDelay: `${delay}ms` }}>
      {url && <img src={url} alt="" referrerPolicy="no-referrer" />}
      <figcaption>{f?.display || m.name}<small>Burst {f?.burst}</small></figcaption>
    </figure>
  );
}

function Bar({ value, max = 100, color, label }) {
  return (
    <div className="nk-bar" role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} aria-label={label} title={`${label}: ${value}/${max}`}>
      <span style={{ width: `${Math.max(0, Math.min(100, (value / max) * 100))}%`, background: color }} />
    </div>
  );
}

function Tags({ p }) {
  if (!p || p.kind !== "nikke") return null;
  return (
    <span className="nk-tags">
      <span>{p.maker}</span><span>{p.cls}</span><span>{p.weapon}</span><span>Burst {p.burst}</span>
      <span style={{ color: ELEMENT_COLOR[p.element] }}>{p.element}</span>
    </span>
  );
}

// ── Commander creation ──
function Creator({ onStart, onBack }) {
  const [form, setForm] = useState(() => ({ name: "", gender: "male", age: 24, background: "Academy Graduate", look: "", difficulty: "normal", mature: false, adult: false, squad: "Counters", ironman: false, seed: "", stats: rollStats() }));
  const squad = STARTER_SQUADS.find(([n]) => n === form.squad) || STARTER_SQUADS[0];
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const ok = form.name.trim() && Number(form.age) >= 18 && (!form.mature || form.adult);
  return (
    <div className="nk-screen">
      <div className="nk-row-between"><h1>New Commander</h1><button onClick={onBack}>Back</button></div>
      <p className="nk-muted">You're a human Commander fresh from the Ark's military academy, assigned to {squad[0]} ({squad[1].join(", ")}) at the Outpost.</p>
      <div className="nk-form">
        <label>Name<input value={form.name} onChange={set("name")} maxLength={40} autoFocus /></label>
        <label>Gender<select value={form.gender} onChange={set("gender")}><option>male</option><option>female</option><option>nonbinary</option></select></label>
        <label>Age<input type="number" min="18" max="80" value={form.age} onChange={set("age")} /></label>
        <label>Background<select value={form.background} onChange={set("background")}>{Object.keys(BACKGROUNDS).map((b) => <option key={b}>{b}</option>)}</select>
          <small>{BACKGROUNDS[form.background]} <b>{BG_PERKS[form.background]?.text}</b></small></label>
        <label>Starting squad<select value={form.squad} onChange={set("squad")}>{STARTER_SQUADS.map(([n, ms]) => <option key={n} value={n}>{n} ({ms.join(", ")})</option>)}</select>
          <small>{form.squad === "Counters" ? "The canon start." : "An alternate start: Counters are still at the Outpost."}</small></label>
        <label className="nk-wide">Appearance<input value={form.look} onChange={set("look")} maxLength={200} placeholder="e.g. tall, tired eyes, academy coat worn open" /></label>
        <label>Difficulty<select value={form.difficulty} onChange={set("difficulty")}>{DIFFICULTIES.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</select>
          <small>{DIFFICULTIES.find((d) => d.id === form.difficulty).desc}</small></label>
        <label>Mission seed<input value={form.seed} onChange={set("seed")} maxLength={40} placeholder="blank = random" />
          <small>The same seed deals the same mission boards.</small></label>
        <label className="nk-check"><input type="checkbox" checked={form.ironman} onChange={set("ironman")} /> Ironman: no Undo, no Cheats</label>
      </div>
      <h2>Abilities</h2>
      <div className="nk-abilities">
        {STAT_KEYS.map((k) => <div key={k} className="nk-ability" title={STAT_HELP[k]}><span>{k}</span><b>{form.stats[k]}</b><small>{fmtMod(statMod(form.stats[k]))}</small></div>)}
        <button onClick={() => setForm({ ...form, stats: rollStats() })}>Reroll (4d6)</button>
      </div>
      <h2>Content</h2>
      <label className="nk-check"><input type="checkbox" checked={form.mature} onChange={set("mature")} /> Mature content (explicit romance between consenting adults)</label>
      {form.mature && <label className="nk-check"><input type="checkbox" checked={form.adult} onChange={set("adult")} /> I am 18 or older</label>}
      <p className="nk-muted"><small>Childlike characters ({[...YOUTHFUL].join(", ")}) are never part of romance or sexual content, with or without this setting.</small></p>
      <button className="nk-primary" disabled={!ok} onClick={() => onStart(newGame(form))}>Report for Duty</button>
    </div>
  );
}

function SaveSlots({ onLoad, onChanged }) {
  const [slots, setSlots] = useState(() => listSlots());
  if (!slots.length) return <p className="nk-muted">No saved games yet.</p>;
  return (
    <ul className="nk-list">
      {slots.map((s) => (
        <li key={s.id} className="nk-card">
          <div className="nk-row-between"><b>{s.name}</b><span className="nk-muted">{s.rank} · Day {s.day}</span></div>
          <div className="nk-muted">{LOCATIONS[s.location]?.name || "The wasteland"} · saved {new Date(s.savedAt).toLocaleString()}</div>
          <div className="nk-row">
            <button onClick={() => onLoad(s.id)}>Load</button>
            <button onClick={() => exportSave(loadSlot(s.id))}>Export</button>
            <button className="nk-danger" onClick={() => {
              if (window.confirm(`Delete ${s.name}'s save? This can't be undone (export it first to keep a copy).`)) { deleteSlot(s.id); setSlots(listSlots()); onChanged(); }
            }}>Delete</button>
          </div>
        </li>
      ))}
    </ul>
  );
}

// The trip just taken, as a strip (like the One Piece game's voyage strip): the ground scrolls past and
// the ride moves from where we set out to where we arrived, with what we used, how long and how far.
const RIDES = {
  foot: ["On foot", <g key="f"><circle cx="9" cy="3" r="3" /><path d="M9 6v8M9 9l-5 3M9 9l5 2" strokeWidth="2.2" stroke="currentColor" fill="none" /><path className="nk-ride-legs" d="M9 14l-4 7M9 14l4 7" strokeWidth="2.2" stroke="currentColor" fill="none" /></g>],
  vehicle: ["Vehicle", <g key="v"><path d="M0 8h14V3h7l5 5v7H0z" /><circle cx="6" cy="16" r="3" fill="#111" stroke="currentColor" /><circle cx="20" cy="16" r="3" fill="#111" stroke="currentColor" /></g>],
  air: ["Aircraft", <path key="a" d="M0 9h9l5-8h3l-2 8h6l3-4h2l-1 5 1 5h-2l-3-4h-6l2 8h-3l-5-8H0z" />],
  ship: ["Ship", <g key="s"><path d="M0 12h26l-4 6H4z" /><path d="M12 0v12M13 1l8 9h-8z" stroke="currentColor" /></g>],
  transit: ["Transit", <g key="t"><rect x="3" y="0" width="18" height="20" rx="2" /><path d="M8 4h8M8 8h8" stroke="#111" strokeWidth="2" /></g>],
};
function TravelPanel({ trip, onClose }) {
  const [label, icon] = RIDES[trip.mode] || RIDES.vehicle;
  const ground = trip.mode === "ship" ? "nk-trip-sea" : trip.mode === "air" ? "nk-trip-sky" : trip.mode === "transit" ? "nk-trip-tunnel" : "nk-trip-waste";
  return (
    <section className="nk-trip" aria-label={`${label} from ${trip.from} to ${trip.to}, ${trip.days} days`}>
      <div className="nk-row-between"><b>{label} · {trip.days ? `${trip.days} day${trip.days > 1 ? "s" : ""}` : "same day"}{trip.km ? ` · ${trip.km.toLocaleString()} km` : ""}</b><button className="nk-mini" aria-label="Hide the trip" onClick={onClose}>✕</button></div>
      <div key={`${trip.day}-${trip.to}`} className={`nk-trip-strip ${ground}`} aria-hidden="true">
        <span className="nk-trip-line" />
        <span className="nk-trip-dot nk-trip-a" /><span className="nk-trip-dot nk-trip-b" />
        <svg className={`nk-trip-ride nk-ride-${trip.mode}`} width="30" height="24" viewBox="-2 -2 30 26" fill="currentColor">{icon}</svg>
      </div>
      <div className="nk-row-between nk-trip-names"><small>{trip.from}</small><small>→ {trip.to}</small></div>
      {trip.edge && <small className="nk-muted">Dropped at the danger zone's edge; the rest is on foot.</small>}
    </section>
  );
}

function exportLog(state) {
  const text = state.log.map((e) => (e.role === "gm" ? e.text : `> ${state.player.name}: ${e.text}`)).join("\n\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `nikke-${state.player.name.replace(/[^\w-]+/g, "_")}-log-day${state.day}.txt`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
// Pregnancy cut-in: the 3x4 panel strip in public/nk-conception.jpg played as a flipbook.
const CONCEPTION_FRAMES = 12;
function Conception({ name, father, onDone }) {
  const [f, setF] = useState(0);
  useEffect(() => {
    if (f >= CONCEPTION_FRAMES + 6) { onDone(); return; } // hold the last panel a moment
    const t = setTimeout(() => setF(f + 1), 280);
    return () => clearTimeout(t);
  }, [f, onDone]);
  const i = Math.min(f, CONCEPTION_FRAMES - 1);
  return (
    <button className="nk-conception" aria-label={`${name} conceived. Close`} onClick={onDone}>
      <span className="nk-conception-frame" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}nk-conception.jpg)`, backgroundPosition: `${(i % 3) * 50}% ${Math.floor(i / 3) * (100 / 3)}%` }} />
      <b>{name}<small>Conceived{father ? ` · ${father}'s child` : ""}</small></b>
    </button>
  );
}

function exportSave(state) {
  if (!state) return;
  const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 1)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `nikke-${state.player.name.replace(/[^\w-]+/g, "_")}-day${state.day}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const MD = { p: ({ children }) => <p>{children}</p> };
// Each "**Name:** line" on its own paragraph, even when the reply put them on consecutive lines.
const scriptLines = (t) => String(t).replace(/\n(?=\*\*[^*\n]{1,40}(?::\*\*|\*\*:))/g, "\n\n");
const SPEAKER = /^\*\*([^*\n]{1,40}?)(?::\*\*|\*\*:)\s*([\s\S]*)$/;
// A narration as boxes: plain narration, and one dialogue box per speaker (their lines in a row merged).
function Narration({ text, options = [] }) {
  const blocks = [];
  for (const para of scriptLines(stripOptions(text, options)).split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean)) {
    const m = para.match(SPEAKER);
    const last = blocks.at(-1);
    if (m && last?.who === m[1]) last.lines.push(m[2]);
    else blocks.push(m ? { who: m[1], lines: [m[2]] } : { lines: [para] });
  }
  return blocks.map((b, i) => {
    if (!b.who) return <div key={i} className="nk-narr"><ReactMarkdown components={MD}>{b.lines[0]}</ReactMarkdown></div>;
    const p = findPerson(b.who);
    return (
      <div key={i} className="nk-line" style={{ "--who": ELEMENT_COLOR[p?.element] || "var(--nk-accent)" }}>
        {p && p.kind !== "rapture" ? <button className="nk-line-face" aria-label={`About ${p.name}`} onClick={() => openCard(p.name)}><Face name={p.name} size={44} zoomable={false} /></button> : <span className="nk-face nk-face-txt nk-line-face" aria-hidden="true">{b.who.slice(0, 2)}</span>}
        <div><b className="nk-speaker">{b.who}</b>{b.lines.map((l, j) => <ReactMarkdown key={j} components={MD}>{l}</ReactMarkdown>)}</div>
      </div>
    );
  });
}
function GmEntry({ text, busy, onApply }) {
  const raw = rawReplyOf(text);
  if (!raw) return <Narration text={text} />;
  return (
    <div className="nk-card nk-alert">
      <p className="nk-muted"><small>This reply came back garbled, so its changes weren't applied.</small></p>
      <Narration text={raw.narration} options={raw.options || []} />
      <button disabled={busy} onClick={() => onApply(raw)}>Apply Missed Changes</button>
    </div>
  );
}

// ── The map: the surface on top, the Outpost, and the Ark underground; coloured by who holds each place. ──
// Zoom = which part of the 600x430 map the viewBox shows: wheel or +/− to zoom, drag to pan.
const MAP_W = 600, MAP_H = 430;
const fitView = (x, y, w) => {
  const nw = Math.min(MAP_W, Math.max(100, w)), nh = (nw * MAP_H) / MAP_W;
  return { x: Math.min(MAP_W - nw, Math.max(0, x)), y: Math.min(MAP_H - nh, Math.max(0, y)), w: nw };
};
// Zoom by factor f keeping the point at fraction (fx, fy) of the view where it is.
const zoomView = (v, f, fx = 0.5, fy = 0.5) => { const h = (v.w * MAP_H) / MAP_W; return fitView(v.x + fx * v.w * (1 - f), v.y + fy * h * (1 - f), v.w * f); };

function WorldMap({ state, selected, onSelect, onEnlarge }) {
  const colorOf = (id) => FACTIONS[controlOf(state, id)]?.color || "#ffd166";
  const surface = Object.entries(LOCATIONS).filter(([, l]) => l.region === "surface");
  const [v, setV] = useState({ x: 0, y: 0, w: MAP_W });
  const svgRef = useRef(null);
  const drag = useRef(null);
  const dragged = useRef(false);
  useEffect(() => { // not onWheel: React's wheel listener is passive, so the page would scroll too
    const el = svgRef.current;
    const wheel = (e) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      setV((cur) => zoomView(cur, e.deltaY < 0 ? 0.8 : 1.25, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);
  // A click on open ground, in map units.
  const pointAt = (e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svgRef.current.getScreenCTM().inverse()); return { x: Math.round(p.x), y: Math.round(p.y) }; };
  const down = (e) => { drag.current = { sx: e.clientX, sy: e.clientY, v }; dragged.current = false; };
  const move = (e) => {
    const d = drag.current;
    if (!d) return;
    const scale = d.v.w / svgRef.current.getBoundingClientRect().width;
    const dx = (e.clientX - d.sx) * scale, dy = (e.clientY - d.sy) * scale;
    if (Math.abs(e.clientX - d.sx) + Math.abs(e.clientY - d.sy) > 8) dragged.current = true; // a shaky click is still a click
    if (dragged.current) setV(fitView(d.v.x - dx, d.v.y - dy, d.v.w));
  };
  return (
    <div className="nk-mapwrap">
    <svg ref={svgRef} className="nk-map" viewBox={`${v.x} ${v.y} ${v.w} ${(v.w * MAP_H) / MAP_W}`} role="group" aria-label="World map"
      onPointerDown={down} onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerLeave={() => { drag.current = null; }}
      onClickCapture={(e) => { if (dragged.current) { e.stopPropagation(); dragged.current = false; } }}>
      <rect x="0" y="0" width="600" height="190" fill="#3a2f2a" className="nk-map-land" onClick={(e) => onSelect(pointAt(e))} />
      <rect x="0" y="190" width="600" height="80" fill="#22303a" />
      <rect x="0" y="270" width="600" height="160" fill="#101a2b" />
      <ellipse cx={SEA.x} cy={SEA.y} rx={SEA.rx} ry={SEA.ry} fill="#1b4965" opacity="0.85" pointerEvents="none" />
      <text x={SEA.x + 40} y={SEA.y + 30} className="nk-map-zone" pointerEvents="none">SEA</text>
      <g pointerEvents="none" stroke="#ffffffaa" strokeWidth="2">
        <line x1="12" y1="180" x2={12 + 200 / KM} y2="180" /><line x1="12" y1="176" x2="12" y2="184" /><line x1={12 + 200 / KM} y1="176" x2={12 + 200 / KM} y2="184" />
      </g>
      <text x="12" y="172" className="nk-map-zone" pointerEvents="none">200 km</text>
      <text x="8" y="16" className="nk-map-zone">SURFACE — Rapture territory</text>
      <text x="8" y="206" className="nk-map-zone">OUTPOST</text>
      <text x="8" y="286" className="nk-map-zone">THE ARK — underground</text>
      <line x1="300" y1="230" x2="300" y2="320" stroke="#8ecae6" strokeWidth="3" strokeDasharray="6 4" />
      {surface.map(([id, l]) => <line key={id} x1="300" y1="230" x2={l.x} y2={l.y} stroke="#ffffff22" />)}
      {[...Object.entries(LOCATIONS), ...(state.location === "field" ? [["field", placeOf(state)]] : [])].map(([id, l]) => {
        const here = state.location === id;
        const t = threatOf(state, id);
        return (
          <g key={id} className="nk-map-node" tabIndex={0} role="button" aria-label={`${l.name}${here ? " (you are here)" : ""}`}
            onClick={() => onSelect(id)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSelect(id)}>
            {t > 0 && <circle cx={l.x} cy={l.y} r={10 + t / 8} fill="#d00000" opacity={0.12 + t / 400} />}
            <circle cx={l.x} cy={l.y} r={here ? 10 : 7} fill={colorOf(id)} stroke={selected === id ? "#fff" : "#000"} strokeWidth={selected === id ? 3 : 1.5} />
            <text x={l.x} y={l.y + 22} textAnchor="middle" className="nk-map-label">{l.name}</text>
          </g>
        );
      })}
      {(state.waypoints || []).filter((w) => markerLive(state, w)).map((w) => {
        const on = selected?.name === w.name;
        return (
          <g key={w.name} className="nk-map-node" tabIndex={0} role="button" aria-label={`Mission marker: ${w.name}`}
            onClick={() => onSelect(w)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSelect(w)}>
            {w.zone > 0 && <circle cx={w.x} cy={w.y} r={w.zone} fill="#ff3b4e" fillOpacity="0.16" stroke="#ff3b4e" strokeDasharray="4 3" pointerEvents="none" />}
            <rect x={w.x - 6} y={w.y - 6} width="12" height="12" transform={`rotate(45 ${w.x} ${w.y})`} fill="#ffc531" stroke={on ? "#fff" : "#000"} strokeWidth={on ? 3 : 1.5} />
            <text x={w.x} y={w.y + 20} textAnchor="middle" className="nk-map-label">{w.name}</text>
          </g>
        );
      })}
      {(() => { const me = placeOf(state); return (
        <g className="nk-map-you" pointerEvents="none" aria-hidden="true">
          <circle cx={me.x} cy={me.y} r="13" fill="none" stroke="#4de1ff" strokeWidth="2.5" />
          <circle cx={me.x} cy={me.y} r="4" fill="#4de1ff" stroke="#000" />
          <text x={me.x} y={me.y - 17} textAnchor="middle" className="nk-map-label nk-map-youtag">YOU</text>
        </g>); })()}
      {selected && typeof selected === "object" && !selected.name && (
        <g pointerEvents="none" stroke="#fff" strokeWidth="2">
          <circle cx={selected.x} cy={selected.y} r="7" fill="none" />
          <line x1={selected.x - 12} y1={selected.y} x2={selected.x + 12} y2={selected.y} />
          <line x1={selected.x} y1={selected.y - 12} x2={selected.x} y2={selected.y + 12} />
        </g>
      )}
    </svg>
    <div className="nk-mapctl">
      <button className="nk-mini" aria-label="Zoom in" onClick={() => setV(zoomView(v, 0.8))}>+</button>
      <button className="nk-mini" aria-label="Zoom out" onClick={() => setV(zoomView(v, 1.25))}>−</button>
      <button className="nk-mini" aria-label="Reset zoom" disabled={v.w === MAP_W} onClick={() => setV({ x: 0, y: 0, w: MAP_W })}>⟲</button>
      {onEnlarge && <button className="nk-mini" aria-label="Enlarge map" onClick={onEnlarge}>⤢</button>}
    </div>
    </div>
  );
}

// Portaled to the game root: the side panel's animation would otherwise trap a fixed overlay inside the panel.
function BigMap({ onClose, children, ...props }) {
  useEscape(onClose);
  return createPortal(
    <div className="nk-modal nk-bigmap" role="dialog" aria-modal="true" aria-label="World map">
      <div className="nk-modal-body">
        <div className="nk-row-between"><h2>World Map</h2><button onClick={onClose}>Close</button></div>
        <WorldMap {...props} />
        <p className="nk-muted"><small>Click a place, a mission marker or anywhere on the surface; scroll or use +/− to zoom, drag to move.</small></p>
        {children}
      </div>
    </div>,
    document.querySelector(".nk-root") || document.body,
  );
}

function MapTab({ state, act, busy, setState }) {
  const [sel, setSel] = useState(state.location); // a place id, a mission marker, or a {x, y} spot on the surface
  const [big, setBig] = useState(false);
  const point = typeof sel === "object";
  const l = point ? { name: sel.name || "Uncharted wasteland", desc: sel.note || "Open surface: ruined roads, craters and Rapture patrols." } : placeOf(state, sel);
  const threat = point ? fieldThreat(state, sel) : threatOf(state, sel);
  const people = point ? [] : localsAt(state, sel);
  const go = (mode) => {
    const t = travel(state, sel, mode);
    setState(t.state);
    act(t.text, t.state);
    if (point) setSel("field");
    setBig(false);
  };
  // The selected place, shown under the map in the panel and in the enlarged map.
  const card = (
      <div className="nk-card">
        <div className="nk-row-between"><b>{l.name}</b><span className="nk-muted">{point ? "Raptures" : FACTIONS[controlOf(state, sel)]?.name} · threat {threat}</span></div>
        <p className="nk-muted"><small>{l.desc}</small></p>
        {!point && state.missions.some((m) => m.location === sel && !m.secret) && <p className="nk-mission"><small>On mission here: {state.missions.filter((m) => m.location === sel && !m.secret).map((m) => `${m.squad} (${m.text})`).join("; ")}</small></p>}
        {people.length > 0 && <p><small>Known here: {people.slice(0, 12).map((p) => p.name).join(", ")}{people.length > 12 ? "…" : ""}</small></p>}
        {sel !== state.location && (
          <div className="nk-row nk-wrap">{modesFor(state, sel).map(([m, label, days]) => (
            <button key={m} className={m === "vehicle" ? "nk-primary" : ""} disabled={busy || !!state.combat} onClick={() => go(m)}>
              {label} · {days ? `${days} day${days > 1 ? "s" : ""}` : "same day"}
            </button>))}
          </div>
        )}
        {point && sel.name && !sel.quest && <button className="nk-mini" onClick={() => { setState({ ...state, waypoints: state.waypoints.filter((w) => w.name !== sel.name) }); setSel(state.location); }}>Remove marker</button>}
      </div>
  );
  return (
    <div>
      <WorldMap state={state} selected={sel} onSelect={setSel} onEnlarge={() => setBig(true)} />
      {big && <BigMap state={state} selected={sel} onSelect={setSel} onClose={() => setBig(false)}>{card}</BigMap>}
      <div className="nk-legend">{["central", "pilgrim", "outerrim", "rapture", "heretic"].map((f) => <span key={f}><i style={{ background: FACTIONS[f].color }} />{FACTIONS[f].name}</span>)}</div>
      {card}
    </div>
  );
}

function PersonActions({ name, state, act, busy, setState }) {
  const [open, setOpen] = useState(false);
  const p = findPerson(name);
  const kid = YOUTHFUL.has(name);
  const chance = recruitChance(state, name);
  const wait = recruitWait(state, name);
  const inSquad = state.squad.some((m) => m.name === name);
  const intimate = intimateActions(state, name);
  return (
    <div className="nk-row nk-wrap">
      <button disabled={busy} onClick={() => act(`I talk with ${name}.`)}>Talk</button>
      {p?.kind === "nikke" && !inSquad && chance > 0 && (
        <button disabled={busy || wait > 0} title={wait ? `Ask again in ${wait} days` : ""} onClick={() => {
          const r = attemptRecruit(state, name);
          sfx(r.ok ? "level" : "miss");
          setState(r.state);
          act(`I ask ${name} to join my command.\n\n${r.text}`, r.state);
        }}>Recruit ({chance}%)</button>
      )}
      {!inSquad && <button disabled={busy} onClick={() => act(`I order my squad to attack ${name}.`)}>Fight</button>}
      <button disabled={busy} aria-expanded={open} onClick={() => setOpen(!open)}>More…</button>
      {open && (
        <div className="nk-more">
          {ACTIONS.filter(([g, , m]) => (m !== "mature" || state.mature) && !(kid && (g === "Romance" || m === "mature"))).map(([group, items]) => (
            <div key={group}><small className="nk-muted">{group}</small>
              <div className="nk-row nk-wrap">{items.map(([label, fn]) => <button key={label} className="nk-mini" disabled={busy} onClick={() => { setOpen(false); act(fn(name)); }}>{label}</button>)}</div>
            </div>
          ))}
          {intimate.length > 0 && (
            <div><small className="nk-muted">Intimate · closeness {closeness(state, name)}</small>
              <div className="nk-row nk-wrap">{intimate.map((a) => (
                <button key={a.label} className="nk-mini" disabled={busy || !a.ok} title={a.ok ? "" : a.owner ? `She saves this for ${a.owner} now` : `Needs closeness ${a.need}`}
                  onClick={() => { setOpen(false); act(a.text); }}>{a.ok ? a.label : `🔒 ${a.label}`}</button>))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PeopleTab({ state, act, busy, setState }) {
  const offDuty = state.squad.filter((m) => !m.deployed && squadSpot(state, m) === state.location).map((m) => m.name);
  const here = [...new Set([...offDuty, ...state.present.filter((n) => !state.squad.some((m) => m.name === n)), ...localsAt(state, state.location).map((p) => p.name)])];
  if (!here.length) return <p className="nk-muted">Nobody notable here.</p>;
  return (
    <ul className="nk-list">
      {here.map((n) => {
        const p = findPerson(n);
        const r = state.relations[n];
        return (
          <li key={n} className="nk-card">
            <div className="nk-person"><Face name={n} />
              <div><b><CardLink name={n} /></b>{offDuty.includes(n) && <span className="nk-good"> · your squad, off duty</span>}{r && <span className="nk-muted"> · {attitudeLabel(r.attitude)}{r.bond ? ` [${r.bond}]` : ""}</span>}<br /><Tags p={p} />
                <small className="nk-muted">{p?.about}</small></div>
            </div>
            <PersonActions name={n} state={state} act={act} busy={busy} setState={setState} />
          </li>
        );
      })}
    </ul>
  );
}

function SquadCard({ m, state, setState, act, busy }) {
  const p = formOf(m);
  const next = nextFormAt(m);
  const [item, setItem] = useState("");
  const usable = [...new Set(state.player.items.filter((i) => ["Repair Kit", "Battle Data Set", "Gift Box", "Surface Rations", "Vapaus"].includes(i)))];
  return (
    <li className={`nk-card${m.deployed ? "" : " nk-standby"}`}>
      <div className="nk-person"><Face key={p?.page} name={m.name} page={p?.page} size={56} />
        <div className="nk-grow">
          <div className="nk-row-between"><b className={p?.formIndex ? "nk-formname" : ""}><CardLink name={m.name}>{p?.display || m.name}</CardLink></b><span className="nk-muted nk-num">P{m.power} · Bond Lv {bondLevel(m)}</span></div>
          <Tags p={p} />
          {!m.deployed && <small className="nk-muted"><br />Off duty at {placeOf(state, squadSpot(state, m))?.name}</small>}
          {next && <div className="nk-nextform" title={`Next form: ${m.name}: ${p.forms[p.formIndex][0]}`}>Next form at P{next}<Bar value={FORM_STEP - (next - m.power)} max={FORM_STEP} color="#ffc531" label="Progress to next form" /></div>}
          <Bar value={m.hp} color="#80ed99" label="Condition" />
          <Bar value={m.morale} color="#4cc9f0" label="Morale" />
          {m.corruption > 0 && <Bar value={m.corruption} color="#ef233c" label="Corruption" />}
        </div>
      </div>
      <div className="nk-row nk-wrap">
        <button className="nk-mini" onClick={() => setState(toggleDeploy(state, m.name))}>{m.deployed ? "Deployed" : "Standby"}</button>
        {usable.length > 0 && (
          <>
            <select className="nk-mini" aria-label={`Item for ${m.name}`} value={item} onChange={(e) => setItem(e.target.value)}>
              <option value="">Use item…</option>{usable.map((i) => <option key={i}>{i}</option>)}
            </select>
            <button className="nk-mini" disabled={!item} onClick={() => { const s = applyItem(state, item, m.name); if (s) { sfx("heal"); setState(s); setItem(""); } }}>Use</button>
          </>
        )}
        <PersonActions name={m.name} state={state} act={act} busy={busy} setState={setState} />
      </div>
      <SquadExtras m={m} state={state} setState={setState} />
    </li>
  );
}

// What can be done about a Nikke's Corruption, run by the game rather than the story.
function SquadExtras({ m, state, setState }) {
  if (!m.corruption) return null;
  const inArk = state.location === "central";
  const early = m.corruption < EARLY_WIPE;
  const days = state.day - (m.infectedDay ?? state.day);
  return (
    <div className="nk-corrupt" role="group" aria-label={`${m.name}'s Corruption`}>
      <small><b>Corrupted {m.corruption}/100</b>, rising every day. At 100 she turns Irregular and is lost.
        {inArk ? "" : " Treat her in the Ark Central District:"} {early ? `an early wipe erases only the ${days || "few"} day${days === 1 ? "" : "s"} since she was infected (under ${EARLY_WIPE})` : "only a full memory wipe works now; she'll forget you"}{state.player.items.includes("Vapaus") ? ", or give her Vapaus (Use item)." : "."}</small>
      {inArk && (early
        ? <button className="nk-mini" disabled={state.player.credits < EARLY_WIPE_COST} onClick={() => setState(earlyWipe(state, m.name))}>Early wipe · {credits(EARLY_WIPE_COST)}</button>
        : <button className="nk-mini nk-danger" disabled={state.player.credits < WIPE_COST} onClick={() => {
          if (window.confirm(`Wipe ${m.name}'s memory to stop her Corruption? She'll forget you (bond resets). ${credits(WIPE_COST)}.`)) setState(memoryWipe(state, m.name));
        }}>Full memory wipe · {credits(WIPE_COST)}</button>)}
    </div>
  );
}

function Sheet({ state, setState }) {
  const p = state.player;
  return (
    <section className="nk-panel nk-sheet" aria-label="Commander">
      <h2>{p.name}</h2>
      <p className="nk-muted">{rankOf(state)} · Lv {p.level} · {p.background}</p>
      <Bar value={p.hp} max={p.maxHp} color="#80ed99" label="HP" />
      <Bar value={p.xp} max={xpToNext(p.level)} color="#ffd166" label="XP" />
      <dl>
        <dt>HP</dt><dd className="nk-num">{p.hp}/{p.maxHp}</dd>
        <dt>Credits</dt><dd className="nk-num">{credits(p.credits)}</dd>
        <dt>Merit</dt><dd className="nk-num">{p.merit}{p.rank < RANKS.length - 1 ? ` → ${RANKS[p.rank + 1]}` : ""}</dd>
        <dt>Allegiance</dt><dd>{state.allegiance === "central" ? "Central Government" : state.allegiance === "eden" ? "Eden" : "Rogue"}</dd>
        <dt title="From public deeds, rank, finished missions and operations. Some Nikkes are drawn to fame, some put off by it.">Reputation</dt><dd className="nk-num">{repLabel(reputationOf(state))} ({reputationOf(state)})</dd>
      </dl>
      <div className="nk-abilities">
        {STAT_KEYS.map((k) => (
          <div key={k} className="nk-ability" title={STAT_HELP[k]}><span>{k}</span><b>{p.stats[k]}</b><small>{fmtMod(statMod(p.stats[k]))}</small>
            {p.points > 0 && p.stats[k] < 20 && <button className="nk-mini" aria-label={`Raise ${k}`} onClick={() => setState(spendPoint(state, k))}>+1</button>}
          </div>
        ))}
      </div>
      {p.points > 0 && <p className="nk-good"><small>Level up! Raise {p.points} abilit{p.points > 1 ? "ies" : "y"}.</small></p>}
      <h3>Items</h3>
      <p><small>{p.items.join(", ") || "none"}</small></p>
    </section>
  );
}

// HP colors with the number always beside them (never color alone).
const hpColor = (pct) => (pct >= 60 ? "#80ed99" : pct >= 30 ? "#ffd166" : "#ff3b5c");
function CombatPanel({ state, setState, onFinish }) {
  const c = state.combat;
  const team = state.squad.filter((m) => m.deployed);
  const logRef = useRef(null);
  const [pose, setPose] = useState("cover_idle");
  const [cutRound, setCutRound] = useState(-1); // cut-ins play on the click that fired them, not when a save loads
  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight }); }, [c.log.length]);
  const go = (id) => {
    setPose(id === "cover" || id === "retreat" ? "cover_idle" : "aim_idle_combat");
    const s = combatRound(state, id);
    setCutRound(s.combat.round);
    const last = s.combat.log.at(-1) || "";
    sfx(/FULL BURST|goes down/.test(last) ? "crit" : /hits [A-Z]/.test(last) ? "hurt" : "hit");
    setState(s);
  };
  return (
    <section className="nk-combat" aria-label="Battle">
      <div className="nk-row-between">
        <h2>{c.enemy} <small className="nk-muted">power {c.power} · <span style={{ color: ELEMENT_COLOR[c.element] }}>{c.element}</span></small></h2>
        <span className="nk-muted">{c.count > 1 && <b className="nk-swarm">{unitsLeft(c)}/{c.count} left · </b>}Round {c.round}</span>
      </div>
      {c.others && <p className="nk-muted"><small>With: {c.others}</small></p>}
      <div className="nk-row nk-wrap" role="group" aria-label="Formation">
        <small className="nk-muted">Weak to <b style={{ color: ELEMENT_COLOR[weakTo(c.element)] }}>{weakTo(c.element)}</b> · Formation:</small>
        {Object.entries(FORMATIONS).map(([id, f]) => (
          <button key={id} className={`nk-mini${(state.formation || "balanced") === id ? " nk-on" : ""}`} title={f.hint} aria-pressed={(state.formation || "balanced") === id} disabled={!!c.over} onClick={() => setState({ ...state, formation: id })}>{f.label}</button>))}
      </div>
      <div key={c.hp} className={`nk-enemybar nk-row${c.round ? " nk-hit" : ""}`}><Bar value={c.hp} color="#ff3b5c" label={`${c.enemy} HP`} /><small className="nk-unit-hp">{c.hp}%</small></div>
      {!c.over && c.intent && (
        <p className={`nk-intent nk-intent-${c.intent.kind}`} aria-live="polite">
          <b>Next: {INTENTS[c.intent.kind].label}{["volley", "charge", "rush"].includes(c.intent.kind) && c.intent.target ? ` → ${c.intent.target}` : ""}</b>
          <small>{INTENTS[c.intent.kind].hint}</small>
        </p>
      )}
      {cutRound === c.round && c.burst?.length > 0 && (
        <div key={c.round} className="nk-cutins" aria-hidden="true">
          {c.burst.map((n, i) => { const m = state.squad.find((x) => x.name === n); return m && <BurstCutin key={n} m={m} delay={i * 350} />; })}
        </div>
      )}
      {/* Fetch every cut-in at the start of the fight so a Burst shows its art at once. */}
      <div hidden>{team.map((m) => <BurstCutin key={m.name} m={m} delay={0} />)}</div>
      {c.fullBurst === 3 && <div key={c.round} className="nk-fullburst" aria-hidden="true">FULL BURST</div>}
      <div className={`nk-row${c.gauge >= 100 ? " nk-gauge-full" : ""}`}><small>Burst gauge</small><Bar value={c.gauge} color="#ffd166" label="Burst gauge" />{c.fullBurst > 0 && <b className="nk-good">FULL BURST ×{c.fullBurst}</b>}</div>
      <p className="nk-muted"><small>Squad power {Math.round(avgPower(team))} avg · {fullBurstReady(state) ? "Burst chain I→II→III ready" : "Missing a Burst stage: no Full Burst"}</small></p>
      <ul className="nk-squadline">
        {team.map((m) => {
          const f = formOf(m);
          const aimed = !c.over && c.intent && (c.intent.kind === "sweep" || (c.intent.target === m.name && ["volley", "charge", "rush", "swarm"].includes(c.intent.kind)));
          return (
            <li key={m.name} className={m.hp <= 0 ? "nk-unit-down" : m.hp < 30 ? "nk-unit-low" : ""}>
              <BattlePose key={`${f?.page}-${pose}`} m={m} pose={pose} />
              {aimed && <b className="nk-aimed">{c.intent.kind === "sweep" ? "▼ HIT ALL" : "▼ TARGETED"}</b>}
              <span>{f?.display || m.name}</span>
              <small className="nk-unit-tags"><span style={{ color: ELEMENT_COLOR[f?.element] }}>{f?.element}</span> · Burst {f?.burst} · {f?.cls}</small>
              <Bar value={m.hp} color={hpColor(m.hp)} label={`${m.name} HP`} />
              <small className="nk-unit-hp">{m.hp <= 0 ? "DOWN" : `HP ${m.hp}`}{m.corruption > 0 && <b className="nk-unit-cor"> · COR {m.corruption}</b>}</small>
            </li>
          );
        })}
      </ul>
      <div className="nk-row"><small>You</small><Bar value={state.player.hp} max={state.player.maxHp} color={hpColor((state.player.hp / state.player.maxHp) * 100)} label="Your HP" /><small className="nk-unit-hp">HP {state.player.hp}/{state.player.maxHp}</small></div>
      <div className="nk-log" ref={logRef} aria-live="polite">{c.log.map((l, i) => <p key={i}>{l}</p>)}</div>
      {c.over
        ? <button className="nk-primary" onClick={onFinish}>{c.over === "won" ? "Victory — continue" : c.over === "fled" ? "Retreated — continue" : "Defeated — continue"}</button>
        : <div className="nk-row nk-wrap">{MOVES.map((m) => <button key={m.id} title={m.desc} disabled={m.id === "burst" && c.gauge < 100} className={m.id === "burst" && c.gauge >= 100 ? "nk-primary" : ""} onClick={() => go(m.id)}>{m.name}</button>)}</div>}
    </section>
  );
}

function Codex({ state }) {
  const [tab, setTab] = useState("nikkes");
  const [q, setQ] = useState("");
  const match = (x) => !q || JSON.stringify(x).toLowerCase().includes(q.toLowerCase());
  return (
    <div>
      <div className="nk-row nk-wrap" role="tablist">
        {[["nikkes", "Nikkes"], ["people", "People"], ["squads", "Squads"], ["raptures", "Raptures"], ["factions", "Factions"]].map(([id, label]) =>
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "nk-on" : ""} onClick={() => setTab(id)}>{label}</button>)}
      </div>
      <input className="nk-search" placeholder="Search…" aria-label="Search the codex" value={q} onChange={(e) => setQ(e.target.value)} />
      {tab === "nikkes" && <ul className="nk-list">{NIKKES.filter(match).map((p) => (
        <li key={p.name}><button className="nk-card nk-codex-entry" onClick={() => openCard(p.name)}><div className="nk-person"><Face name={p.name} size={40} zoomable={false} /><div><b>{p.name}</b> <span className="nk-muted">{p.squad} · power {p.power}{state.fates[p.name] ? ` · ${state.fates[p.name].status}` : ""}</span><br /><Tags p={p} />
          {missionLabel(state, p.name) && <small className="nk-mission"><br />{missionLabel(state, p.name)}</small>}<small className="nk-muted nk-clamp">{p.about}</small></div></div></button></li>))}</ul>}
      {tab === "people" && <ul className="nk-list">{[...HUMANS, ...NPC_NIKKES].filter(match).map((p) => (
        <li key={p.name}><button className="nk-card nk-codex-entry" onClick={() => openCard(p.name)}><div className="nk-person"><Face name={p.name} size={40} zoomable={false} /><div><b>{p.name}</b> <span className="nk-muted">{p.kind === "npc" ? "Nikke · " : ""}{FACTIONS[p.faction]?.name}{p.past ? " · gone before the story" : ""}</span><br /><small className="nk-clamp">{p.about}</small></div></div></button></li>))}</ul>}
      {tab === "squads" && <ul className="nk-list">{Object.entries(SQUADS).filter(match).map(([n, [d]]) => <li key={n} className="nk-card"><b>{n}</b>: <small>{d} Members: {NIKKES.filter((p) => p.squad === n).map((p) => p.name).join(", ")}</small></li>)}</ul>}
      {tab === "raptures" && <ul className="nk-list">
        {RAPTURE_CLASSES.map((r) => <li key={r.id} className="nk-card"><b>{r.name}-class</b> <span className="nk-muted">~power {r.power}</span><br /><small>{r.desc} Named: {NAMED_RAPTURES.filter((n) => n.cls === r.id).map((n, i) => <span key={n.name}>{i ? " · " : ""}<CardLink name={n.name} />{state.intel?.[n.name] && <small className="nk-muted"> ({state.intel[n.name]}, weak to {weakTo(state.intel[n.name])})</small>}</span>)}{NAMED_RAPTURES.some((n) => n.cls === r.id) ? "" : "—"}</small></li>)}
      </ul>}
      {tab === "raptures" && Object.keys(state.intel || {}).length > 0 && (
        <><h3>Fought</h3><ul className="nk-list">{Object.entries(state.intel).filter(([n]) => match(n)).map(([n, el]) => (
          <li key={n}><small><b>{n}</b>: <span style={{ color: ELEMENT_COLOR[el] }}>{el}</span>, weak to <span style={{ color: ELEMENT_COLOR[weakTo(el)] }}>{weakTo(el)}</span></small></li>))}</ul></>)}
      {tab === "factions" && <ul className="nk-list">{Object.entries(FACTIONS).filter(match).map(([id, f]) => <li key={id} className="nk-card"><b style={{ color: f.color }}>{f.name}</b> <span className="nk-muted">standing {state.factions[id] ?? 0}</span><br /><small>{f.note}</small></li>)}</ul>}
      <p className="nk-muted"><small>Data: the Nikke wiki and prydwen.gg. Collaboration characters aren't included.</small></p>
    </div>
  );
}

const GRADE_COLOR = { Easy: "#7bd389", Fair: "#8ecae6", Hard: "#ffb703", Deadly: "#ff5d6c" };
// The deployed squad heads somewhere and the Game Master hears about the trip.
function goTo(state, setState, act, to, mode) {
  const t = travel(state, to, mode);
  setState(t.state);
  act(t.text, t.state);
}

function MissionsTab({ state, setState, act, busy, queued }) {
  const active = state.quests.filter((q) => q.status === "active");
  const board = state.board?.missions || [];
  const done = state.quests.filter((q) => q.status !== "active").slice(-6).reverse();
  const fight = missionFight(state);
  // One step at a time: the story plays out each move before the next one.
  const locked = busy || !!state.combat || queued;
  return (
    <div>
      <h3>Active</h3>
      {queued && active.some((q) => q.steps) && <p className="nk-muted" role="status"><small>Send your queued action first; the story plays out each step.</small></p>}
      {active.length ? <ul className="nk-list">{active.map((q) => {
        const cur = q.steps?.[q.step];
        const spot = q.mission && { x: q.mission.x, y: q.mission.y, name: q.title };
        return (
          <li key={q.title} className="nk-card nk-quest">
            <div className="nk-row-between"><b>{q.title}</b>{q.mission ? <span style={{ color: GRADE_COLOR[q.mission.grade] }}>{q.mission.grade}</span> : <span className="nk-muted">for {q.giver || "?"}</span>}</div>
            <small>{q.goal}</small>
            {q.steps && (
              <ol className="nk-steps">{q.steps.map((st, i) => (
                <li key={i} className={st.done ? "nk-done" : i === q.step ? "nk-now" : ""} aria-current={i === q.step ? "step" : undefined}>{st.text}</li>))}
              </ol>
            )}
            <div className="nk-row nk-wrap">
              {cur?.kind === "zone" && modesFor(state, spot).filter(([m]) => m !== "foot").map(([m, label, days]) => (
                <button key={m} className={m === "vehicle" ? "nk-primary" : ""} disabled={locked} onClick={() => goTo(state, setState, act, spot, m)}>{label} · {days ? `${days}d` : "same day"}</button>))}
              {(cur?.kind === "zone" || cur?.kind === "point") && (
                <button className={cur.kind === "point" ? "nk-primary" : ""} disabled={locked} onClick={() => goTo(state, setState, act, spot, "foot")}>On foot · {tripDays(state, spot, "foot") || "same day"}{tripDays(state, spot, "foot") ? "d" : ""}</button>)}
              {cur?.kind === "fight" && fight?.quest === q.title && <button className="nk-primary" disabled={locked} onClick={() => setState(startCombat(state, fight))}>Engage {fight.name}</button>}
              {cur?.kind === "fight" && fight?.quest !== q.title && <small className="nk-muted">Get back to the objective to finish the fight.</small>}
              {cur?.kind === "return" && state.location !== "outpost" && modesFor(state, "outpost").map(([m, label, days]) => (
                <button key={m} className={m === "vehicle" ? "nk-primary" : ""} disabled={locked} onClick={() => goTo(state, setState, act, "outpost", m)}>{label} to the Outpost · {days ? `${days}d` : "same day"}</button>))}
              <button className="nk-mini nk-danger" disabled={locked} onClick={() => { if (window.confirm(`Abandon "${q.title}"? It counts as failed.`)) setState(abandonQuest(state, q.title)); }}>Abandon</button>
            </div>
            {!q.steps && <small className="nk-muted">The story decides when this one is done.</small>}
            <small className="nk-muted">Reward: {q.reward || "—"}{q.mission?.due ? ` · due by day ${q.mission.due}` : ""}</small>
          </li>
        );
      })}</ul> : <p className="nk-muted">No missions. Take one from the board below, or ask around.</p>}
      <h3>Mission Board</h3>
      <p className="nk-muted"><small>Your strength: {commandStrength(state)} (deployed squad's average power + your level and rank). New missions every 3 days.</small></p>
      {board.length ? <ul className="nk-list">{board.map((m) => (
        <li key={m.id} className="nk-card">
          <div className="nk-row-between"><b>{m.title}</b><span style={{ color: GRADE_COLOR[m.grade] }}>{m.grade}</span></div>
          <small>{m.goal} Expect {m.enemy} (power {m.power}). Danger zone: {m.zone * KM} km around it; vehicles stop at its edge.</small><br />
          <small className="nk-muted">Reward: {credits(m.credits)}, {m.merit} merit, {m.xp} XP</small>
          <div className="nk-row"><button className="nk-primary" onClick={() => setState(acceptMission(state, m.id))}>Accept</button></div>
        </li>))}</ul> : <p className="nk-muted">The board is empty. New missions come in every few days.</p>}
      {done.length > 0 && <><h3>Finished</h3><ul className="nk-list"><small>{done.map((q) => <li key={`${q.title}${q.day}`}>{q.title}: {q.status}</li>)}</small></ul></>}
    </div>
  );
}

function OpsTab({ state }) {
  return (
    <div>
      <h3>Operation</h3>
      {state.op
        ? <div className="nk-card"><b>{state.op.title}</b> <span className="nk-muted">at {LOCATIONS[state.op.location]?.name}</span>
          <ol className="nk-stages">{OP_STAGES.map((st, i) => <li key={st} className={i < state.op.stage ? "nk-done" : i === state.op.stage ? "nk-now" : ""}>{st}</li>)}</ol>
          <small>Target: {state.op.villain} (power {state.op.villainPower}). {state.op.hook}</small></div>
        : <p className="nk-muted">No operation under way. Win one on Rapture ground to reclaim it.</p>}
      <h3>Ark Operations Board</h3>
      {state.missions.some((m) => !m.secret)
        ? <ul className="nk-list">{state.missions.filter((m) => !m.secret).map((m) => <li key={`${m.squad}${m.members[0]}${m.start}`} className="nk-card"><b>{m.squad === "Pioneer" ? m.members[0] : m.squad}</b> <span className="nk-muted">at {LOCATIONS[m.location]?.name} · {m.end - state.day}d left</span><br /><small>{m.text} — {m.members.join(", ")}</small></li>)}</ul>
        : <p className="nk-muted">No public operations under way.</p>}
      <h3>History</h3>
      <ul className="nk-list"><small>{state.ops.slice(-8).reverse().map((o) => <li key={`${o.title}${o.end}`}>{o.title}: {o.outcome}</li>)}</small></ul>
    </div>
  );
}

function NewsTab({ state }) {
  return (
    <div>
      <h3>Ark News</h3>
      <ul className="nk-list">{state.news.slice(-15).reverse().map((n, i) => <li key={i}><small><b>Day {n.day}</b> {n.text}</small></li>)}</ul>
      <h3>Journal</h3>
      <ul className="nk-list">{state.journal.slice(-20).reverse().map((j, i) => <li key={i}><small><b>Day {j.day}</b> {j.text}</small></li>)}</ul>
      <h3>Relationships</h3>
      <ul className="nk-list">{Object.entries(state.relations).map(([n, r]) => <li key={n}><small><b>{n}</b>: {attitudeLabel(r.attitude)} ({r.attitude}){r.bond ? ` [${r.bond}]` : ""} — {r.note}</small></li>)}</ul>
    </div>
  );
}

function ShopTab({ state, setState }) {
  if (!canShop(state)) return <p className="nk-muted">No shop here. The Outpost and the Ark districts have one.</p>;
  return (
    <ul className="nk-list">
      {SHOP.map((it) => (
        <li key={it.id} className="nk-card nk-row-between">
          <span><b>{it.name}</b><br /><small className="nk-muted">{it.desc}</small></span>
          <button disabled={state.player.credits < it.cost} onClick={() => { sfx("coin"); setState(buyItem(state, it.id)); }}>{credits(it.cost)}</button>
        </li>
      ))}
    </ul>
  );
}

function SideChat({ state, onClose }) {
  const names = [...new Set([...state.squad.map((m) => m.name), ...state.present])];
  const [pair, setPair] = useState([names[0] || "", names[1] || ""]);
  const [history, setHistory] = useState([]);
  const [direction, setDirection] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEscape(onClose);
  const send = async () => {
    const text = direction.trim();
    if (!text || busy) return;
    setBusy(true); setError("");
    try {
      const reply = await sideChat(state, pair, history, text);
      setHistory([...history, { role: "user", parts: [{ text }] }, { role: "model", parts: [{ text: reply || "(no reply)" }] }]);
      setDirection("");
    } catch (e) { setError(e.message || "The AI didn't answer."); }
    setBusy(false);
  };
  return (
    <div className="nk-modal" role="dialog" aria-modal="true" aria-labelledby="nk-chat-title">
      <div className="nk-modal-body">
        <div className="nk-row-between"><h2 id="nk-chat-title">Private Scene</h2><button onClick={onClose}>Close</button></div>
        <div className="nk-row">{[0, 1].map((i) => (
          <select key={i} aria-label={`Character ${i + 1}`} value={pair[i]} onChange={(e) => { const n = [...pair]; n[i] = e.target.value; setPair(n); setHistory([]); }}>
            {names.filter((n) => n !== pair[1 - i]).map((n) => <option key={n}>{n}</option>)}
          </select>))}
        </div>
        <p className="nk-muted"><small>Just the two of them; you direct. It doesn't change the main story.</small></p>
        <div className="nk-log">{history.map((h, i) => <p key={i} className={h.role === "user" ? "nk-muted" : ""}>{h.role === "user" ? `▸ ${h.parts[0].text}` : h.parts[0].text}</p>)}{busy && <p>…</p>}</div>
        {error && <p className="nk-error" role="alert">{error}</p>}
        <form className="nk-input" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <textarea aria-label="Direct the scene" value={direction} onChange={(e) => setDirection(e.target.value)} placeholder={`e.g. ${pair[0]} asks ${pair[1]} about the surface…`} />
          <button className="nk-primary" disabled={busy || !direction.trim() || !pair[0] || !pair[1]}>Direct</button>
        </form>
      </div>
    </div>
  );
}

function CheatMenu({ state, setState, onClose }) {
  const names = [...new Set([...state.squad.map((m) => m.name), ...[...NIKKES, ...NPC_NIKKES, ...HUMANS].map((p) => p.name)])];
  const [name, setName] = useState(names[0] || "");
  const [done, setDone] = useState("");
  useEscape(onClose);
  const use = (kind, label) => { setState((cur) => cheat(cur, kind, name)); setDone(`${label}: done.`); };
  return (
    <div className="nk-modal" role="dialog" aria-modal="true" aria-labelledby="nk-cheat-title">
      <div className="nk-modal-body">
        <div className="nk-row-between"><h2 id="nk-cheat-title">Cheats</h2><button onClick={onClose}>Close</button></div>
        <label className="nk-row">On <select aria-label="Person" value={name} onChange={(e) => setName(e.target.value)}>{names.map((n) => <option key={n}>{n}</option>)}</select></label>
        <div className="nk-row nk-wrap">{CHEATS.filter(([, , who]) => who).map(([k, label]) => <button key={k} onClick={() => use(k, label)}>{label}</button>)}</div>
        <div className="nk-row nk-wrap">{CHEATS.filter(([, , who]) => !who).map(([k, label]) => <button key={k} onClick={() => use(k, label)}>{label}</button>)}</div>
        {state.mature && (
          <div className="nk-row nk-wrap">
            <button onClick={() => { const next = cheat(state, "conceive", name); setState(next); setDone(next === state ? `${name} can't conceive (only adult Nikkes, not already pregnant, mature on, not with a female Commander).` : `${name} conceived.`); }}>Conceive now</button>
            <label className="nk-row"><input type="checkbox" checked={!!state.sureConceive} onChange={() => { setState((cur) => cheat(cur, "sure")); setDone(state.sureConceive ? "Pregnancy odds back to normal." : "Sure pregnancy: every scene the story reports conceives."); }} /> Sure pregnancy</label>
          </div>
        )}
        {state.mature && (
          <label className="nk-row"><input type="checkbox" checked={!!state.ntr?.on} onChange={(e) => { const on = e.target.checked; setState((cur) => setNtr(cur, on)); setDone(on ? "NTR mode on: rivals are circling." : "NTR mode off: everyone they took is back."); }} /> NTR mode (rivals seduce women you know; see the Rivals tab)</label>
        )}
        <p className="nk-muted" aria-live="polite"><small>{done || "Every cheat can be taken back with Undo."}</small></p>
      </div>
    </div>
  );
}

// Watch a rival with a woman; optionally say what you want to see them do.
function WatchBox({ rival, her, act, busy }) {
  const [want, setWant] = useState("");
  const go = () => { act(`I keep out of sight and watch ${rival} with ${her}.${want.trim() ? ` I want to see: ${want.trim()}` : ""}`); setWant(""); };
  return (
    <form className="nk-row nk-watch" onSubmit={(e) => { e.preventDefault(); go(); }}>
      <input aria-label={`What ${rival} and ${her} do`} value={want} onChange={(e) => setWant(e.target.value)} placeholder="What they do (optional)…" />
      <button disabled={busy}>Watch</button>
    </form>
  );
}

function RivalsTab({ state, setState, act, busy }) {
  const open = ntrTargets(state);
  const watch = (rival, n) => <WatchBox rival={rival} her={n} act={act} busy={busy} />;
  return (
    <ul className="nk-list">{RIVALS.map(([rival, type, age, , , about]) => {
      const r = state.ntr.rivals[rival];
      const t = r?.target;
      return (
        <li key={rival} className="nk-card">
          <label className="nk-row"><input type="checkbox" checked={!r?.off} onChange={(e) => setState(ntrSetRival(state, rival, e.target.checked))} /><b>{rival}</b> <span className="nk-muted">· {type}, {age}</span></label>
          <small className="nk-muted">{about}</small>
          {!r?.off && <>
          <label className="nk-row">After <select aria-label={`Who ${rival} goes after`} value={t || ""} onChange={(e) => setState(ntrSetTarget(state, rival, e.target.value))}>
            <option value="">{t ? "Nobody" : "His own pick"}</option>
            {[...(t ? [t] : []), ...open].map((n) => <option key={n}>{n}</option>)}
          </select></label>
          {t && (
            <>
              <div className="nk-person"><Face name={t} size={36} /><div><b>{t}</b> <span className="nk-muted">· {ntrStage(r.heat)}</span><Bar value={Math.round(r.heat)} color="var(--nk-hot)" label={`${rival} with ${t}`} /></div></div>
              {watch(rival, t)}
              <div className="nk-row">
                <button disabled={busy} onClick={() => act(`I step in between ${rival} and ${t} before it goes any further.`, ntrIntervene(state, rival))}>Intervene</button>
              </div>
            </>
          )}
          {r?.won?.map((n) => <div key={n} className="nk-person"><Face name={n} size={36} /><div><b>{n}</b> <span className="nk-muted">· secretly his</span>{watch(rival, n)}</div></div>)}
          </>}
        </li>
      );
    })}</ul>
  );
}

// Full-screen moment when a Nikke's power unlocks her next form.
function Awakening({ ev, onClose }) {
  useEscape(onClose);
  useEffect(() => { sfx("crit"); const t = setTimeout(onClose, 4000); return () => clearTimeout(t); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="nk-awaken" onClick={onClose} role="dialog" aria-modal="true" aria-label="Form awakened">
      <div className="nk-awaken-card" role="status">
        <Face name={ev.name} page={ev.display} size={160} zoomable={false} />
        <small>FORM AWAKENED</small>
        <b>{ev.display}</b>
        <button className="nk-primary" autoFocus onClick={onClose}>Continue</button>
      </div>
    </div>
  );
}

const QUICK_ACTIONS = ["Check in on my squad", "Report to Shifty for orders", "Train with the squad", "Rest and recover", "Look around for something to do", "Read the latest news"];

function Play({ state, setState, onMenu, onSettings, onSound, saveError, canUndo, onUndo }) {
  const [input, setInput] = useState("");
  const inputRef = useRef(null);
  // Suggestions go into the input box so they can be combined and edited; nothing runs until Send.
  const addToInput = (text) => {
    setInput((cur) => { const t = cur.trim(); return t ? `${t}${/[.!?]$/.test(t) ? "" : "."} ${text}` : text; });
    inputRef.current?.focus();
  };
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("map");
  const [chat, setChat] = useState(false);
  const [cheats, setCheats] = useState(false);
  const [lastAction, setLastAction] = useState(null);
  const [queue, setQueue] = useState([]);
  const [card, setCard] = useState("");
  const [seenConception, setSeenConception] = useState("");
  const [hiddenTrip, setHiddenTrip] = useState("");
  useEffect(() => {
    const on = (e) => setCard(e.detail);
    window.addEventListener("nk-card", on);
    return () => window.removeEventListener("nk-card", on);
  }, []);
  const abortRef = useRef(null);
  const logRef = useRef(null);
  const started = useRef(false);

  // run(text, base): send an action to the Game Master now. `base` is the state to play from when a button
  // already changed it this click (travel, recruit dice) — React state hasn't caught up yet.
  const run = async (text, base = state) => {
    if (busy) return;
    setBusy(true); setError(""); setLastAction({ text, base });
    sfx("act");
    const ctl = new AbortController();
    abortRef.current = ctl;
    try {
      setState(await runTurn(base, text, { signal: ctl.signal }));
      setInput(""); setQueue([]);
    } catch (e) {
      setError(e.name === "AbortError" ? "Stopped." : `${e.message || "The AI didn't answer."} Check AI Settings.`);
    }
    setBusy(false);
  };
  // act(text, base): what buttons do. Their state change happens now; their action waits in the queue until Send.
  const act = (text, base = state) => {
    if (base !== state) setState(base);
    if (text) setQueue((q) => [...q, { text, from: base }]); // Undo of the state it made drops it again
  };
  const send = () => { const text = [...queue.map((q) => q.text), input.trim()].filter(Boolean).join("\n\n"); if (text) run(text); };
  useEffect(() => {
    if (!state.log.length && !started.current) { started.current = true; run(""); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" }); }, [state.log.length, busy]);

  const entries = state.log.slice(-30);
  const nowQuest = state.quests.find((q) => q.status === "active" && q.steps?.[q.step]);
  const nowStep = nowQuest && `${nowQuest.steps[nowQuest.step].text}${nowQuest.mission?.due ? ` (due day ${nowQuest.mission.due})` : ""}`;
  const fight = state.pendingFight;
  return (
    <div className="nk-play">
      <header className="nk-top">
        <b>NIKKE · Commander's Log</b>
        <span className="nk-muted">Day {state.day} · {placeOf(state).name} · {credits(state.player.credits)}</span>
        {nowStep && <button className="nk-link nk-pin" title="Open Missions" onClick={() => setTab("missions")}>▶ {nowStep}</button>}
        <span className="nk-row">
          {!state.ironman && <button disabled={!canUndo || busy} title="Take back the last change" onClick={() => { setQueue((q) => q.filter((x) => x.from !== state)); onUndo(); }}>↶ Undo</button>}
          <button onClick={() => setChat(true)}>Private Scene</button>
          {!state.ironman && <button onClick={() => setCheats(true)}>Cheats</button>}
          <button onClick={() => exportSave(state)}>Export</button>
          <button title="Download the Story Log as text" onClick={() => exportLog(state)}>Log</button>
          <button onClick={onSound}>Sound</button>
          <button onClick={onSettings}>AI</button>
          <button onClick={onMenu}>Menu</button>
        </span>
      </header>
      <Sheet state={state} setState={setState} />
      <main className="nk-panel nk-story">
        {state.combat ? (
          <CombatPanel state={state} setState={setState} onFinish={() => { const r = endCombat(state); setState(r.state); run(r.text, r.state); }} />
        ) : (
          <>
            <div className="nk-log nk-storylog" ref={logRef}>
              {entries.map((e, i) => (
                <div key={state.log.length - entries.length + i} className={e.role === "gm" ? "nk-gm" : "nk-you"}>
                  {e.role === "gm" ? <GmEntry text={e.text} busy={busy} onApply={(raw) => setState(applyResult(state, raw, ""))} />
                    : <div className="nk-line nk-line-you"><div><b className="nk-speaker">{state.player.name}</b>{e.text.split(/\n\n+/).map((t) => t.replace(/\[[A-Z][^\]]*\]/g, "").trim()).filter(Boolean).map((t, j) => <p key={j}>{t}</p>)}</div></div>}
                </div>
              ))}
              {busy && <p className="nk-muted nk-writing" role="status">The Game Master is writing…</p>}
            </div>
            {fight && (
              <div className="nk-card nk-alert">
                <b>Hostile: {fight.name} (power {fight.power})</b>
                <div className="nk-row">
                  <button className="nk-primary" onClick={() => setState(startCombat(state, fight))}>Engage</button>
                  <button disabled={busy} onClick={() => { const s = { ...state, pendingFight: null }; setState(s); act(`We avoid fighting ${fight.name} and pull back.`, s); }}>Avoid</button>
                </div>
              </div>
            )}
            {state.gameOver && <p className="nk-error">Your story has ended. Load a save or start a new Commander.</p>}
            {error && (
              <p className="nk-error" role="alert">{error} {lastAction && <button disabled={busy} onClick={() => run(lastAction.text, lastAction.base)}>Retry</button>}</p>
            )}
            <div className="nk-suggest">
              {state.options.length > 0 && <button className="nk-chip nk-chip-clear" aria-label="Clear suggestions" onClick={() => setState({ ...state, options: [] })}>✕ Clear</button>}
              {state.options.map((o) => <button key={o} className="nk-chip" aria-label={`Add to action: ${o}`} disabled={state.gameOver} onClick={() => addToInput(o)}>+ {o}</button>)}
              <select aria-label="Add a quick action" value="" disabled={state.gameOver} onChange={(e) => e.target.value && addToInput(e.target.value)}>
                <option value="">Quick action…</option>
                {QUICK_ACTIONS.map((o) => <option key={o}>{o}</option>)}
              </select>
            </div>
            {queue.length > 0 && (
              <ol className="nk-queue" aria-label="Queued actions">{queue.map((q, i) => (
                <li key={i}><span>{q.text}</span><button className="nk-mini" aria-label="Remove from queue" disabled={busy} onClick={() => setQueue(queue.filter((_, j) => j !== i))}>✕</button></li>))}
              </ol>
            )}
            <form className="nk-input" onSubmit={(e) => { e.preventDefault(); send(); }}>
              <textarea ref={inputRef} aria-label="What do you do?" value={input} disabled={state.gameOver} onChange={(e) => setInput(e.target.value)} placeholder="What do you do, Commander?"
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
              {busy ? <button type="button" onClick={() => abortRef.current?.abort()}>Stop</button> : <button className="nk-primary" disabled={(!input.trim() && !queue.length) || state.gameOver}>Send{queue.length ? ` (${queue.length + (input.trim() ? 1 : 0)})` : ""}</button>}
            </form>
            {saveError && <p className="nk-error">{saveError}</p>}
          </>
        )}
      </main>
      <aside className="nk-panel nk-side">
        {state.trip?.turn === state.turns && hiddenTrip !== state.trip.day + state.trip.to && <TravelPanel trip={state.trip} onClose={() => setHiddenTrip(state.trip.day + state.trip.to)} />}
        <div className="nk-row nk-wrap" role="tablist">
          {[["map", "Map"], ["missions", `Missions${state.quests.some((q) => q.status === "active") ? ` (${state.quests.filter((q) => q.status === "active").length})` : ""}`], ["squad", `Squad (${state.squad.length})`], ["people", "Here"], ["ops", "Ops"], ["news", "News"], ["shop", "Shop"], ["codex", "Codex"], ...(state.ntr?.on ? [["rivals", "Rivals"]] : [])].map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "nk-on" : ""} onClick={() => setTab(id)}>{label}</button>
          ))}
        </div>
        <div key={tab} className="nk-tabbody">
        {tab === "map" && <MapTab state={state} setState={setState} act={act} busy={busy} />}
        {tab === "squad" && (
          <ul className="nk-list">{state.squad.map((m) => <SquadCard key={m.name} m={m} state={state} setState={setState} act={act} busy={busy} />)}</ul>
        )}
        {tab === "people" && <PeopleTab state={state} act={act} busy={busy} setState={setState} />}
        {tab === "missions" && <MissionsTab state={state} setState={setState} act={act} busy={busy} queued={queue.length > 0} />}
        {tab === "ops" && <OpsTab state={state} />}
        {tab === "news" && <NewsTab state={state} />}
        {tab === "shop" && <ShopTab state={state} setState={setState} />}
        {tab === "codex" && <Codex state={state} />}
        {tab === "rivals" && state.ntr?.on && <RivalsTab state={state} setState={setState} act={act} busy={busy} />}
        </div>
      </aside>
      {state.evolved && !state.evolved.seen && <Awakening ev={state.evolved} onClose={() => setState({ ...state, evolved: { ...state.evolved, seen: true } })} />}
      {chat && <SideChat state={state} onClose={() => setChat(false)} />}
      {card && <CharacterCard name={card} state={state} setState={setState} act={act} busy={busy} onClose={() => setCard("")} />}
      {state.conception?.turn === state.turns && seenConception !== `${state.turns}${state.conception.name}` && <Conception name={state.conception.name} father={state.conception.father} onDone={() => setSeenConception(`${state.turns}${state.conception.name}`)} />}
      {cheats && <CheatMenu state={state} setState={setState} onClose={() => setCheats(false)} />}
    </div>
  );
}

export default function NikkeGame() {
  const [state, setRaw] = useState(null);
  const [zoomUrl, setZoomUrl] = useState("");
  // Undo: every change remembers the state before it (last 30), until you load or start another game.
  const past = useRef([]);
  const current = useRef(null);
  const [depth, setDepth] = useState(0);
  const setState = (next) => {
    const s = typeof next === "function" ? next(current.current) : next;
    if (current.current && s && s !== current.current) { past.current = [...past.current, current.current].slice(-30); setDepth(past.current.length); }
    current.current = s;
    setRaw(s);
  };
  const resetTo = (s) => { past.current = []; setDepth(0); current.current = s; setRaw(s); };
  const undo = () => {
    const prev = past.current.at(-1);
    if (!prev) return;
    past.current = past.current.slice(0, -1); setDepth(past.current.length);
    current.current = prev; setRaw(prev);
  };
  useEffect(() => {
    const on = (e) => setZoomUrl(e.detail);
    window.addEventListener("nk-zoom", on);
    return () => window.removeEventListener("nk-zoom", on);
  }, []);
  const [screen, setScreen] = useState("menu");
  const [showSettings, setShowSettings] = useState(false);
  const [showSound, setShowSound] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [msg, setMsg] = useState("");
  const [, bump] = useState(0);
  const fileRef = useRef(null);
  const active = useMemo(() => listSlots().find((s) => s.id === activeSlotId()), [screen]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!state) return;
    try { writeSlot(state); setSaveError(""); } catch { setSaveError("Couldn't save — storage is full. Export your save, then delete old ones."); }
  }, [state]);
  const situation = screen !== "play" || !state ? "menu" : state.combat ? (state.combat.power >= 80 ? "boss" : "battle") : state.op ? "event" : state.squad.some((m) => m.corruption >= 60) ? "sad" : "explore";
  useEffect(() => { playMusic(situation); }, [situation]);

  const open = (id) => { try { const s = loadSlot(id); if (s) { resetTo(s); setScreen("play"); } } catch (e) { setMsg(e.message); } };
  const onImport = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try { const s = importSave(await file.text()); setMsg(`Imported ${s.player.name} (Day ${s.day}).`); bump((n) => n + 1); } catch (err) { setMsg(err.message); }
  };

  return (
    <div className="nk-root">
      {screen === "menu" && (
        <div className="nk-screen nk-title">
          <h1>GODDESS OF VICTORY<small>NIKKE · Commander's Log</small></h1>
          <p className="nk-tagline">Lead your Nikkes against the Raptures, navigate the Ark's politics, and decide what humanity's weapons mean to you — an AI-narrated story.</p>
          {active && <button className="nk-continue" onClick={() => open(active.id)}><b>Continue: {active.name}</b><small>{active.rank} · Day {active.day} · {LOCATIONS[active.location]?.name || "The wasteland"}</small></button>}
          <div className="nk-col">
            <button className="nk-primary" onClick={() => setScreen("create")}>New Commander</button>
            <button onClick={() => setScreen("load")}>Load Game</button>
            <button onClick={() => fileRef.current?.click()}>Import Save File</button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onImport} />
            <button onClick={() => setShowSettings(true)}>AI Settings</button>
            <button onClick={() => setShowSound(true)}>Sound</button>
          </div>
          <p className="nk-muted" aria-live="polite">{msg}</p>
          <p className="nk-muted nk-small">Private, non-commercial fan project. GODDESS OF VICTORY: NIKKE © SHIFT UP / Level Infinite.</p>
        </div>
      )}
      {screen === "load" && (
        <div className="nk-screen">
          <div className="nk-row-between"><h1>Load Game</h1><button onClick={() => setScreen("menu")}>Back</button></div>
          <SaveSlots onLoad={open} onChanged={() => bump((n) => n + 1)} />
        </div>
      )}
      {screen === "create" && <Creator onBack={() => setScreen("menu")} onStart={(s) => { try { resetTo(writeSlot(s)); } catch { resetTo(s); } setScreen("play"); }} />}
      {screen === "play" && state && <Play state={state} setState={setState} canUndo={depth > 0} onUndo={undo} saveError={saveError} onSettings={() => setShowSettings(true)} onSound={() => setShowSound(true)} onMenu={() => setScreen("menu")} />}
      {zoomUrl && <ZoomView url={zoomUrl} onClose={() => setZoomUrl("")} />}
      {showSettings && <AISettings onClose={() => setShowSettings(false)} />}
      {showSound && <SoundSettings onClose={() => setShowSound(false)} />}
    </div>
  );
}
