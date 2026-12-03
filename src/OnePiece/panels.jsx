// Play-screen panels: dice combat, quests & main quest, crew/ship/allegiance, wanted poster.
import { useEffect, useRef, useState } from "react";
import { ANCIENT_WEAPONS, CREW_ROLES, FACTIONS, FLEET_ORDERS, LOCATIONS, MISSIONS, RANKS, ROAD_PONEGLYPHS, SHIP_UPGRADES, SHIPS, SHOP, STYLES } from "./data/world.js";
import { sideChat } from "./engine.js";
import { MUSIC_SLOTS, addTracks, exportMusic, importMusic, nextSong, refreshMusic, removeTrack, saveSoundSettings, sfx, soundSettings, trackNames } from "./audio.js";
import { Sym } from "./symbols.jsx";
import { JollyRoger, PixelSprite, PortraitArt, WikiPhoto, composeKit, sceneColors } from "./art.jsx";
import { FATES, MOVES, armamentCoat, conquerorCoat, beatenIn, cantKill, combatRound, decideFate, fateChance, fruitKey, EFFECTS, fruitPassive, intentText, knownTechniques, transformations } from "./combat.js";
import { FRUIT_PASSIVES, fruitTier } from "./data/fruitPassives.js";
import { FLAG_PARTS, FLAG_COLORS, SKULLS, TINTED_HATS } from "./data/flags.js";
import { HAKI_KEYS, MAX_LEVEL, RULE_STYLES, releaseIsland, ruleOf, setRule, territories, tributeOf, assignRole, bodyDailyXp, dangerXp, trainingCeiling, buyItem, daysToTrial, dissolveUnit, hakiCap, hakiDailyXp, setFleetUnit, canDeclareWar, declareWar, marineHQ, fleetOfficers, alliedCrews, hierarchyOf, rankable, addRank, renameRank, renameCrew, autoHierarchy, AUTO_RANK, memberPower, setFlag, crewFlag, crewStates, removeRank, moveRank, assignRank, MAX_RANKS, trainAllCrew, trainBody, trainHakiDays, xpToNext, trainingBand, buyShip, buyUpgrade, canShop, completeQuest, crewTrainBlock, findCharacter, atWarWithWG, dispatchMission, leaveSide, isAway, missionOf, isEmperor, makePeace, peaceWait, captives, executeCaptive, executeSubordinate, userFruit, isPlainFruit, freeCaptive, winOverCaptive, recruitChance, ransomCaptive, ransomFor, hasPoneglyphReader, canClaimPoneglyph, claimPoneglyph, twoYearTraining, markAlive, revivable, revive, REVIVERS, takeOverable, takeOverLabel, takeOverSummary, intimidateCrew, canAskFavor, favorWait, askVaultFruit, nextPromotion, fruitOnSale, startFruitAuction, bidFruit, leaveFruitAuction, itemDef, gearDef, giveGear, takeGear, honeWeapon, honeCost, MAX_HONE, trainUntil, setCrewStyle, trainCrew, isWorldGov, loyaltyRule, powerOf, repairCost, repairShip, onlyAlive, sailOrder, whereOf, setCourse, persuasion, assignPersuader, hasKeel, renameShip } from "./state.js";

export const berries = (n) => `฿${Number(n || 0).toLocaleString()}`;

function Bar({ value, max, label, color = "#2a9d8f" }) {
  return (
    <div className="op-bar" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
      <div style={{ width: `${max ? (value / max) * 100 : 0}%`, background: color }} /><span>{label} {value}/{max}</span>
    </div>
  );
}

// A Devil Fruit's own effect: its style (beam, burst, rise, rings, rain, aura, stretch, crack), its two
// colours and its particle shape (data/fruitPassives.js). Particles get start/end offsets per style.
function FruitFx({ fx, at, late = false }) {
  if (!fx) return null;
  const [style, c1, c2, shape] = fx;
  const n = style === "rings" ? 3 : style === "beam" ? 1 : 12;
  const parts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2, r = 30 + (i % 3) * 10, j = ((i * 37) % 13) - 6;
    const pos = {
      burst: [0, 0, Math.cos(a) * r, Math.sin(a) * r * 0.8],
      rise: [j * 3, 24, j * 4, -40 - (i % 4) * 8],
      rain: [j * 4, -60 - (i % 3) * 10, j * 4, 10],
      aura: [Math.cos(a) * 24, Math.sin(a) * 30, Math.cos(a + 1) * 30, Math.sin(a + 1) * 36 - 10],
      stretch: [-40, 0, Math.cos(a) * 20, Math.sin(a) * 16],
      crack: [0, 30, Math.cos(a) * 46, 30 + Math.abs(Math.sin(a)) * 6],
      rings: [0, 0, 0, 0],
      beam: [0, 0, 0, 0],
    }[style] || [0, 0, 0, 0];
    return { i, x0: pos[0], y0: pos[1], x1: pos[2], y1: pos[3], c: i % 2 ? c2 : c1 };
  });
  return (
    <span className={`op-ffx op-ffx-${style} op-ffx-at-${at}${late ? " op-ffx-late" : ""}`} style={{ "--c1": c1, "--c2": c2 }}>
      {parts.map((q) => <i key={q.i} className={`op-ffx-p op-ffx-${shape}`} style={{ "--x0": `${q.x0}px`, "--y0": `${q.y0}px`, "--x1": `${q.x1}px`, "--y1": `${q.y1}px`, "--d": `${(q.i % 4) * 40}ms`, background: shape === "ring" ? "none" : q.c, borderColor: q.c }} />)}
    </span>
  );
}

// The fight drawn as a 2D stage: you (and your squad) on the left, the enemy on the right. Each round
// replays what the dice already decided: the attacker lunges, the one who took damage flashes and
// shakes, and the damage floats up. Purely visual; the log and bars stay the source of truth.
function FightStage({ state }) {
  const c = state.combat;
  const p = state.player;
  const now = { round: c.round, p: p.hp, o: c.oppHp, phase: c.phase, log: c.log.length };
  const [last, setLast] = useState(now);
  const [fx, setFx] = useState(null);
  if (last.round !== now.round || last.p !== now.p || last.o !== now.o || last.phase !== now.phase) {
    setLast(now);
    const said = c.log.slice(last.log).join(" ");
    // What this round looked like, read from its log lines: the move that landed, crits, the foe's signature, heals.
    const hit = said.match(/(CRITICAL! )?([^!.]+?) lands for \d+ damage/);
    const move = hit?.[2]?.trim() || "";
    const heal = said.match(/: \+(\d+) HP/);
    setFx({ id: `${c.round}-${c.phase}-${now.o}-${now.p}`, dealt: Math.max(0, last.o - now.o), taken: Math.max(0, last.p - now.p),
      miss: /\bmiss/i.test(said), dodge: /you dodge|slip past|can't touch you/i.test(said),
      crit: !!hit?.[1], move: move && !/^(Strike|Attack)$/i.test(move) ? move : "", conq: /conqueror/i.test(move) || (!!hit && conquerorCoat(p) > 1), haki: (p.haki?.armament || 0) >= 2,
      slash: /sword|blade|slash|cut|giri|zan|oni|tatsu|shishi/i.test(`${move} ${p.style || ""}`),
      foeCrit: /CRITICAL! [^!]*(hits you|unleashes|counters you)/.test(said),
      blocked: /BLOCK it and counter/.test(said), broke: /GUARD BROKEN/.test(said), interrupt: /fizzles/.test(said), countered: /counters you|saw .+ coming/.test(said),
      signature: c.signature && said.includes(`unleashes ${c.signature}`) ? c.signature : "", heal: heal ? Number(heal[1]) : 0,
      // A fruit technique plays its fruit's effect on the foe; a passive that kicks in plays on you.
      fruitFx: (() => { const t = knownTechniques(state).find((x) => x.name === move && x.fruit); return t ? FRUIT_PASSIVES[fruitKey(t.fruit)]?.fx || null : null; })(),
      passiveFx: /passes straight through your body|barrier blocks|you're immune|mends you|rise again|send \d+ back|is burning|is poisoned|frozen solid|pinned in place|turned to stone|weakened|You drain/.test(said) ? fruitPassive(p).fx : null });
  }
  const [skyTop, skyBottom, sea, land] = sceneColors(state.location);
  const boss = c.phases || c.oppPower - powerOf(p) >= 15;
  // Outer element moves (lunge, knockout, flight); inner element reacts (flash and shake).
  const you = c.over === "lost" ? "op-ko" : c.over === "fled" ? "op-flee" : fx?.dealt ? "op-lunge-r" : "";
  const them = c.over === "won" ? "op-ko" : fx?.taken ? "op-lunge-l" : fx?.dealt && !fx.blocked ? (fx.crit || fx.conq ? "op-knock op-knock-big" : "op-knock") : "";
  const stance = c.over ? "" : c.open ? "op-st-open" : `op-st-${c.intent}`;
  const shake = fx && (fx.crit || fx.conq || fx.foeCrit) ? " op-shake" : "";
  useEffect(() => {
    if (!fx) return;
    if (fx.blocked) sfx("block");
    else if (fx.broke || fx.interrupt) sfx("break");
    else if (fx.dealt) sfx(fx.crit || fx.conq ? "crit" : "hit");
    else if (fx.miss) sfx("miss");
    if (fx.taken) setTimeout(() => sfx("hurt"), 180);
    if (fx.heal) setTimeout(() => sfx("heal"), 320);
  }, [fx?.id]);
  return (
    <div key={`stage-${fx?.id}`} className={`op-stage${shake}`} style={{ background: `linear-gradient(${skyTop}, ${skyBottom} 62%, ${sea} 62%, ${sea} 74%, ${land} 74%)` }} aria-hidden="true">
      {fx?.conq && <span className="op-conq" />}
      <div className="op-stage-side">
        {(c.squad || []).slice(0, 3).map((m) => (
          <PixelSprite key={m.name} name={m.name} className={`op-squad${m.hp ? "" : " op-down"}`} />
        ))}
        <div key={`you-${fx?.id}`} className={`op-fighter ${you}${fx?.fruitFx?.[0] === "stretch" ? " op-stretch" : ""}`}>
          <span className="op-shadow" />
          <div className={fx?.taken ? "op-hit op-late" : ""}><PixelSprite person={p} /></div>
          {fx?.move && <span className={`op-callout${fx.conq ? " op-callout-conq" : ""}`}>{fx.move}!</span>}
          {fx?.passiveFx && <FruitFx fx={fx.passiveFx} at="you" late />}
          {fx?.countered && <span className="op-tag op-tag-block op-late">COUNTER!</span>}
          {fx?.taken > 0 && <span className={`op-burst op-late${fx.foeCrit || fx.signature ? " op-burst-big" : ""}`} />}
          {fx?.heal > 0 && <span className="op-dmg op-heal">+{fx.heal}</span>}
          {fx?.taken > 0 ? <span className={`op-dmg op-late${fx.foeCrit ? " op-crit" : ""}`}>-{fx.taken}</span> : fx?.dodge && <span className="op-dmg op-late op-miss">DODGE</span>}
          {c.over === "lost" && <span className="op-dust" />}
        </div>
      </div>
      <span className="op-vs">VS</span>
      <div className="op-stage-side op-stage-foe">
        <div key={`foe-${fx?.id}`} className={`op-fighter ${boss ? "op-boss" : ""} ${them} ${stance}`}>
          <span className="op-shadow" />
          <div className={fx?.dealt ? "op-hit" : ""}><PixelSprite name={c.opponent} /></div>
          {fx?.signature && <span className="op-callout op-callout-foe">{fx.signature}!</span>}
          {(fx?.blocked || fx?.broke || fx?.interrupt) && <span className={`op-tag${fx.blocked ? " op-tag-block" : ""}`}>{fx.blocked ? "BLOCKED" : fx.broke ? "GUARD BREAK!" : "INTERRUPTED!"}</span>}
          {fx?.dealt > 0 && <span className={`op-burst${fx.crit ? " op-burst-big" : ""}${fx.haki ? " op-burst-haki" : ""}${fx.conq ? " op-burst-conq" : ""}`} />}
          {fx?.dealt > 0 && fx.slash && <span className="op-slash" />}
          {fx?.fruitFx && <FruitFx fx={fx.fruitFx} at="foe" />}
          {fx?.dealt > 0 ? <span className={`op-dmg${fx.crit ? " op-crit" : ""}`}>{fx.crit ? "CRIT " : ""}-{fx.dealt}</span> : fx?.miss && <span className="op-dmg op-miss">MISS</span>}
          {c.over === "won" && <span className="op-dust" />}
        </div>
      </div>
    </div>
  );
}

const KNIGHT_NOTE = "A God's Knight regenerates from any wound — only an attack coated in Conqueror's Haki can kill one. Beat or capture them instead.";

export function Combat({ state, setState, onFinish, busy }) {
  const c = state.combat;
  const p = state.player;
  // Moves come in groups shown one at a time, so a long list of techniques never pushes the rest off screen.
  const [group, setGroup] = useState(null);
  return (
    <div className="op-modal" role="dialog" aria-modal="true" aria-labelledby="op-fight-title">
      <div className="op-modal-body op-combat">
        <h2 id="op-fight-title"><Sym name="swords" /> {p.name} vs {c.opponent}</h2>
        <FightStage state={state} />
        <div className="op-row-between op-muted op-num"><span>Your power {powerOf(p)}</span><span>Round {c.round}</span><span>Their power {c.oppPower}</span></div>
        <Bar label="You" value={p.hp} max={p.maxHp} />
        <Bar label={c.phases ? `${c.opponent} · phase ${c.phase}/${c.phases}` : c.opponent} value={c.oppHp} max={c.oppMaxHp} color="#ef476f" />
        {(c.squad || []).map((m) => <Bar key={m.name} label={m.name} value={m.hp} max={m.maxHp} color={m.hp ? "#2a9d8f" : "#555"} />)}
        {c.queue?.length > 0 && <p className="op-muted op-num"><small>Waiting their turn (and getting hits in): {c.queue.map((q) => `${q.name} (${q.power})`).join(", ")}</small></p>}
        {c.downed?.length > 0 && <p className="op-muted"><small>Beaten: {c.downed.map((d) => d.name).join(", ")}{c.duels?.some((d) => d.won) ? ` · by your crew: ${c.duels.filter((d) => d.won).map((d) => d.foe).join(", ")}` : ""}</small></p>}
        {!c.over && <p className={`op-intent op-intent-${c.intent}`} role="status"><b>{c.opponent}:</b> {intentText(c)}</p>}
        <ol className="op-combat-log" aria-live="polite">{c.log.slice(-5).map((l, i) => <li key={i}>{l}</li>)}</ol>
        {c.over === "won" && !c.fate && beatenIn(c).length > 1 ? (
          <div className="op-fates">
            <p><b>They're all down.</b> Decide each one's fate.</p>
            {beatenIn(c).map((b) => {
              const done = c.fateAll?.find((f) => f.name === b.name);
              return (
                <div key={b.name} className="op-fate-row">
                  <span>{b.name} <small className="op-muted op-num">({b.power})</small></span>
                  {done ? <small className="op-muted">{{ "knocked out": "left beaten", captured: "captured", dying: "struck down — dying", escaped: "escaped!" }[done.status] || done.status}</small> : (
                    <span className="op-row op-wrap">
                      {FATES.map((f) => (
                        <button key={f.id} className={`op-mini op-num${f.id === "kill" ? " op-danger" : ""}`} disabled={f.id === "kill" && cantKill(state, b.name)} title={f.id === "kill" && cantKill(state, b.name) ? KNIGHT_NOTE : f.desc} onClick={() => {
                          if (f.id === "kill" && !window.confirm(`Strike ${b.name} down? Without a doctor they die when the day passes.`)) return;
                          setState(decideFate(state, f.id, Math.random, b.name));
                        }}>{{ spare: "Spare", capture: "Capture", kill: "Finish" }[f.id]}{f.id === "spare" ? "" : ` ${fateChance(state, f.id, b.power, b.name)}%`}</button>
                      ))}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        ) : c.over === "won" && !c.fate ? (
          <div className="op-fates">
            <p><b>{c.opponent} is down.</b> What now?</p>
            {FATES.map((f) => (
              <button key={f.id} className={`op-tactic${f.id === "kill" ? " op-danger" : ""}`} disabled={f.id === "kill" && cantKill(state, c.opponent)} onClick={() => {
                if (f.id === "kill" && !window.confirm(`Strike ${c.opponent} down? Without a doctor they die when the day passes.`)) return;
                setState(decideFate(state, f.id));
              }}>
                <b>{f.label} ({fateChance(state, f.id)}%)</b><small>{f.id === "kill" && cantKill(state, c.opponent) ? KNIGHT_NOTE : f.desc}</small>
              </button>
            ))}
          </div>
        ) : c.over ? (
          <button className="op-primary" disabled={busy} onClick={onFinish}>
            {busy ? "The story continues…" : { won: "Victory! Continue", lost: "Continue…", fled: "Escaped — Continue" }[c.over]}
          </button>
        ) : (
          (() => {
            const fightItems = [...new Set(p.items)].filter((i) => itemDef(i)?.fight);
            const groups = [["tech", "Techniques", knownTechniques(state).length], ["form", "Forms", transformations(state).length], ["basic", "Basic", 1], ["items", "Items", fightItems.length]].filter(([, , n]) => n);
            const open = groups.some(([g]) => g === group) ? group : groups[0][0];
            return (
              <div className="op-move-dock">
                <div className="op-tabs op-subtabs op-move-tabs" role="tablist">{groups.map(([g, label, n]) => (
                  <button key={g} role="tab" aria-selected={open === g} className={open === g ? "op-active" : ""} onClick={() => setGroup(g)}>{label}{g !== "basic" && <small className="op-num"> {n}</small>}</button>
                ))}</div>
                <div className="op-moves" role="tabpanel">
                  {open === "tech" && <>
                    {knownTechniques(state).map((t) => {
                    const left = t.uses - (c.used?.[t.name] || 0);
                    return (
                      <button key={t.name} className="op-tech" disabled={left <= 0} title={t.desc || t.name} onClick={() => setState(combatRound(state, `tech:${t.name}`))}>
                        {t.name}<small>{t.support ? `Support · ${EFFECTS[t.effect].label}` : `${t.uses >= 99 ? "Light" : "Heavy"} · ×${t.dmg.toFixed(2)} dmg${t.effect ? ` · ${EFFECTS[t.effect].label.toLowerCase()}` : ""}`} · {t.uses >= 99 ? "unlimited" : `${left} left`}</small>
                      </button>
                    );
                  })}
                  </>}
                  {open === "form" && <>
                    {transformations(state).map((f) => (
                      <button key={f.id} className="op-tech" disabled={!!f.off || c.form?.id === f.id} title={f.desc} onClick={() => setState(combatRound(state, `form:${f.id}`))}>
                        {f.name}<small>{c.form?.id === f.id ? "Active" : f.off || `Transform · ×${f.dmg.toFixed(2)} dmg${f.drain ? " · tiring" : ""}`}</small>
                      </button>
                    ))}
                  </>}
                  {open === "basic" && <>
                    {MOVES.filter((m) => !m.needs || m.needs(p)).map((m) => (
                    <button key={m.id} title={m.hint} onClick={() => setState(combatRound(state, m.id))}>
                      {m.label}<small>{m.hint}</small>
                    </button>
                  ))}
                  </>}
                  {open === "items" && <>
                    {fightItems.map((i) => (
                      <button key={i} title={itemDef(i).desc} disabled={itemDef(i).heal && p.hp >= p.maxHp} onClick={() => setState(combatRound(state, `item:${i}`))}>
                        <Sym name={itemDef(i).icon} /> {i}<small>×{p.items.filter((x) => x === i).length} · {itemDef(i).heal ? `+${itemDef(i).heal} HP` : "escape"}</small>
                      </button>
                    ))}
                  </>}
                </div>
              </div>
            );
          })()
        )}
        {!c.over && c.oppPower - powerOf(p) >= 15 && <p className="op-error">They're far stronger than you. Fleeing is no shame.</p>}
      </div>
    </div>
  );
}

export function Quests({ state, setState, act, busy }) {
  const groups = ["active", "completed", "failed"].map((st) => [st, state.quests.filter((q) => q.status === st)]);
  const [sec, setSec] = useState("requests");
  const found = ROAD_PONEGLYPHS.filter((r) => state.poneglyphs[r.id]).length;
  return (
    <>
      <div className="op-tabs op-subtabs" role="tablist">
        {[["requests", `Requests (${groups[0][1].length})`], ["laughtale", `Laugh Tale ${found}/${ROAD_PONEGLYPHS.length}`], ["rumors", `Rumors (${state.fruitRumors.length})`]].map(([id, label]) => (
          <button key={id} role="tab" aria-selected={sec === id} className={sec === id ? "op-active" : ""} onClick={() => setSec(id)}>{label}</button>
        ))}
      </div>
      {sec === "rumors" && <>
      <h3>Devil Fruit Rumors</h3>
      {state.fruitRumors.length ? state.fruitRumors.map((r) => (
        <div key={r.fruit} className="op-card">
          <b><Sym name="fruit" /> {r.fruit}{fruitTier(r.fruit) && <> · <span className="op-tier">{fruitTier(r.fruit)} tier</span></>}</b>
          <p className="op-muted">Rumored at {LOCATIONS[r.location]?.name} · heard on day {r.day}{r.seeker && ` · ${r.seeker} is hunting it too`}</p>
          <button disabled={busy} onClick={() => act(`${sailOrder(state, r.location)} I go after the rumored ${r.fruit} at ${LOCATIONS[r.location]?.name}${r.seeker ? `, before ${r.seeker} gets it` : ""}.`.trim(), r.location !== state.location ? (s) => setCourse(s, r.location) : undefined)}>Hunt It</button>
        </div>
      )) : <p className="op-muted">No rumors yet. Rumors spread as weeks pass — keep an ear out.</p>}
      </>}
      {sec === "laughtale" && <>
      <h3>The Road to Laugh Tale</h3>
      <div className="op-stones">
        {ROAD_PONEGLYPHS.map((r) => (
          <div key={r.id} className={`op-stone${state.poneglyphs[r.id] ? " op-stone-got" : state.poneglyphRubbings?.[r.id] ? " op-stone-rub" : ""}`}>
            <span className="op-stone-mark" aria-hidden="true">{state.poneglyphs[r.id] ? "✓" : state.poneglyphRubbings?.[r.id] ? "≋" : "?"}</span>
            <b>{r.name}</b>
            <small>{r.loc ? LOCATIONS[r.loc].name : "Location unknown"}{state.poneglyphRubbings?.[r.id] ? " · rubbing, needs a reader" : state.poneglyphs[r.id] ? " · read" : ""}</small>
            <small className="op-stone-note">{r.note}</small>
            {canClaimPoneglyph(state, r.id) && <button className="op-mini" disabled={busy} aria-label={`Claim ${r.name}`} title="It's yours: settled by the game" onClick={() => act(`Claim ${r.name}`, (s) => claimPoneglyph(s, r.id))}>Claim It</button>}
            {r.loc && r.loc !== state.location && !canClaimPoneglyph(state, r.id) && !state.poneglyphs[r.id] && !state.poneglyphRubbings?.[r.id] && <button className="op-mini" disabled={busy} onClick={() => act(`${sailOrder(state, r.loc)} I'm going after ${r.name}.`, (s) => setCourse(s, r.loc))}>Sail There</button>}
          </div>
        ))}
      </div>
      {!hasPoneglyphReader(state) && <p className="op-muted"><small>Nobody aboard can read Poneglyphs. Find someone who can — Nico Robin, a Kozuki — or someone who hears the Voice of All Things.</small></p>}
      <h3>Ancient Weapons</h3>
      <ul className="op-checklist">
        {ANCIENT_WEAPONS.map((w) => (
          <li key={w.id} className={state.ancientWeapons?.[w.id] === "claimed" ? "op-good" : ""}>
            <b>{w.name}</b> — <span className="op-muted">{state.ancientWeapons?.[w.id] || "unknown"}</span><br /><small className="op-muted">{w.note}</small>
          </li>
        ))}
      </ul>
      </>}
      {sec === "requests" && groups.map(([st, list]) => (
        <details key={st} className="op-quest-group" open={st === "active"}>
          <summary><h3>{st === "active" ? "Requests in Progress" : st === "completed" ? "Completed" : "Failed"} ({list.length})</h3></summary>
          {list.length === 0 && st === "active" && <p className="op-muted">Ask characters if they need help (“Ask for a request” in their More… menu).</p>}
          {list.map((q) => (
            <div key={q.title} className={`op-card op-note${st !== "active" ? ` op-note-${st}` : ""}`}>
              <div className="op-card-head">
                <Face name={q.giver} era={state.era} />
                <div className="op-row-between"><b>{q.title}</b><span className="op-muted">Day {q.day}</span></div>
              </div>
              <p>{q.goal}</p>
              <p className="op-muted">From {q.giver || "someone"} · Reward: {q.reward || "?"}</p>
              {st === "active" && (
                <div className="op-row op-wrap">
                  <button disabled={busy} onClick={() => {
                    // Head to where the giver is, if they're elsewhere (same island the map marks for the quest).
                    const at = whereOf(state, findCharacter(q.giver, state.era) || { name: q.giver });
                    const away = LOCATIONS[at] && at !== state.location;
                    act(`${away ? sailOrder(state, at) : ""} I work on ${q.giver}'s request "${q.title}": ${q.goal}`.trim(), away ? (s) => setCourse(s, at) : undefined);
                  }}>Work on It</button>
                  <button disabled={busy} onClick={() => act(`I report back to ${q.giver} about "${q.title}".`)}>Report Back</button>
                  <button disabled={busy} title="Use this if the story already finished it" onClick={() => {
                    if (window.confirm(`Mark "${q.title}" as completed? Use this when the story already finished it.`)) setState(completeQuest(state, q.title));
                  }}>Mark Complete</button>
                  <button className="op-danger" disabled={busy} onClick={() => {
                    if (window.confirm(`Give up on "${q.title}"? ${q.giver} will remember.`)) act(`I give up on ${q.giver}'s request "${q.title}" and tell them so.`);
                  }}>Abandon</button>
                </div>
              )}
            </div>
          ))}
        </details>
      ))}
    </>
  );
}

function Face({ name, era }) {
  const c = name && findCharacter(name, era);
  if (!c) return null;
  return <WikiPhoto name={c.name} alt="" className="op-thumb" fallback={<PortraitArt c={c} />} />;
}

const CREW_ACTIONS = [
  ["Talk", (n) => `I take ${n} aside for a private talk about how they're doing.`],
  ["Train Together", (n) => `I train together with my crewmate ${n}.`],
  ["Give an Order", (n) => `I give my crewmate ${n} an order: `],
  ["Throw a Party", (n) => `I throw a party for the crew in ${n}'s honor.`],
];

export function CrewShip({ state, setState, act, busy, people }) {
  const [sec, setSec] = useState("crew");
  const [msg, setMsg] = useState("");
  const [qty, setQty] = useState({}); // market: how many of each to buy
  const a = state.allegiance;
  const ship = SHIPS.find((x) => x.id === state.ship.type);
  const tryBuy = (fn) => { try { setState(fn(state)); setMsg(""); } catch (e) { setMsg(e.message); } };
  const ladder = RANKS[a.faction] || (FACTIONS[a.faction] ? RANKS.pirate : null);

  const SECS = [["crew", `Crew (${state.crew.length})`], ...(state.fleet?.length ? [["fleet", `Fleet (${state.fleet.length})`]] : []), ...(isEmperor(state) ? [["hierarchy", "Hierarchy"]] : []), ...(state.allies.length ? [["allies", `Allies (${state.allies.length})`]] : []), ["ship", "Ship"], ["market", "Market"], ["standing", "Standing"], ...(captives(state).length ? [["captives", `Captives (${captives(state).length})`]] : []), ...(crewStates(state).length ? [["rivals", "Rival Crews"]] : [])];
  return (
    <>
      <div className="op-tabs op-subtabs" role="tablist">
        {SECS.map(([id, label]) => <button key={id} role="tab" aria-selected={sec === id} className={sec === id ? "op-active" : ""} onClick={() => setSec(id)}>{label}</button>)}
      </div>
      {sec === "hierarchy" && isEmperor(state) && <Hierarchy state={state} setState={setState} />}
      {sec === "allies" && <Allies state={state} />}
      {sec === "rivals" && <RivalCrews state={state} setState={setState} act={act} busy={busy} />}
      {sec === "captives" && <>
        <p className="op-muted"><small>Prisoners in your hold. They can't fight you or leave until the story frees them.</small></p>
        {captives(state).map((n) => {
          const c = findCharacter(n, state.era);
          const fruit = userFruit(state, n), catchIt = fruit && state.player.items.some(isPlainFruit);
          return (
            <div key={n} className="op-card">
              <b><Sym name="chain" /> {n}</b>{c?.bounty ? <span className="op-muted op-num"> · ฿{c.bounty.toLocaleString()}</span> : null}
              {state.fates[n]?.day ? <small className="op-muted"> · held since Day {state.fates[n].day}</small> : null}
              <label className="op-row"><small>Talked round by</small>
                <select aria-label={`Crewmate working to win over ${n}`} value={persuasion(state, n)?.by || ""} disabled={busy} onChange={(e) => setState(assignPersuader(state, n, e.target.value))}>
                  <option value="">nobody</option>
                  {state.crew.map((m) => <option key={m.name} value={m.name}>{m.name}</option>)}
                </select>
                {persuasion(state, n) && <small className="op-muted op-num">+{persuasion(state, n).bonus}% so far (up to +45%)</small>}
              </label>
              <div className="op-row op-wrap">
                <button className="op-mini" disabled={busy} onClick={() => act(`I interrogate my captive ${n}.`)}>Interrogate</button>
                <button className="op-mini op-num" disabled={busy} title="Settled by the game: they go free and you're paid" onClick={() => act(`Ransom ${n} (฿${ransomFor(state, n).toLocaleString()})`, (s) => { const r = ransomCaptive(s, n); return { state: r.state, summary: `[RANSOM — resolved by the game: ${n} is released and I was paid ฿${r.amount.toLocaleString()}; use berries_change 0 for it] I ransom my captive ${n}. Narrate the exchange: who pays and how.` }; })}>Ransom ฿{ransomFor(state, n).toLocaleString()}</button>
                <button className="op-mini" disabled={busy} onClick={() => act(`Set ${n} free`, (s) => ({ state: freeCaptive(s, n), summary: `[RELEASE — resolved by the game: ${n} is free] I set my captive ${n} free. Narrate it.` }))}>Set Free</button>
                <button className="op-mini op-num" disabled={busy} title="Rolled by the game like recruiting: if they refuse, they stay your captive" onClick={() => act(`Win over ${n}`, (s) => winOverCaptive(s, n))}>Win Over ({recruitChance(state, n)}%)</button>
                <button className="op-mini op-danger" disabled={busy} title={fruit && !catchIt ? `They hold the ${fruit}. Carry a plain fruit to catch it when they die.` : undefined} onClick={() => window.confirm(`Execute ${n}? There's no undoing a death.`) && act(`[EXECUTION — resolved by the game: ${n} is dead] I execute my captive ${n}. Narrate it true to the moment, and how the world reacts.`, (s) => executeCaptive(s, n))}>Execute{catchIt ? ` (claim the ${fruit})` : ""}</button>
              </div>
            </div>
          );
        })}
      </>}
      {sec === "standing" && <>
      <h3>Allegiance</h3>
      <div className="op-card">
        <b>{a.faction === "own" ? `Captain of ${state.crewName || "your own crew"}` : a.faction === "independent" ? "No flag" : FACTIONS[a.faction]?.name}</b>
        {a.rank && <span className="op-muted"> · {a.rank}</span>}
        {a.captain && <p className="op-muted">Serving under {a.captain}</p>}
        {(isWorldGov(state) || a.faction === "revolutionary") && <p className="op-muted op-num">Merit {a.merit}{nextPromotion(state) && <small> · promoted to {nextPromotion(state).rank} at {nextPromotion(state).merit}</small>}</p>}
        {canAskFavor(state) && (
          <div className="op-row op-wrap">
            <small className="op-muted">{favorWait(state) ? `You can ask for another fruit in ${favorWait(state)} days.` : "Ask the Government for a Devil Fruit from its vault:"}</small>
            {!favorWait(state) && state.govVault.map((f) => (
              <button key={f} className="op-mini" disabled={busy} onClick={() => window.confirm(`Ask for the ${f}? You can ask once a month.`) && act(`Ask for the ${f}`, (s) => askVaultFruit(s, f))}>{f}</button>
            ))}
          </div>
        )}
        {ladder && <p className="op-muted"><small>{ladder.join(" → ")}</small></p>}
        {a.faction === "own" && (
          <figure className="op-flag-box">
            <JollyRoger name={state.crewName || state.player.name} seed={state.flagSeed} flag={state.flag} />
            <figcaption className="op-row op-wrap">
              <small className="op-muted">Your Jolly Roger.</small>
              <button className="op-mini" onClick={(e) => downloadCrewSheet(state, e.currentTarget.closest("figure").querySelector("svg"))}>⬇ Crew Sheet</button>
            </figcaption>
          </figure>
        )}
        {a.faction === "own" && <FlagEditor state={state} setState={setState} />}
        {isEmperor(state) && (atWarWithWG(state) ? (
          <div className="op-row op-wrap">
            <span className="op-bad"><Sym name="swords" /> At war with the World Government</span>
            <button disabled={busy || peaceWait(state) > 0} title={peaceWait(state) ? "They won't talk while the wounds are fresh" : ""} onClick={() =>
              act("[TRUCE — resolved by the game] A World Government envoy and I agree to end hostilities. The Navy stands down; I remain an Emperor. Narrate the talks and the terms.", (s) => makePeace(s))
            }>{peaceWait(state) ? `Truce talks in ${peaceWait(state)}d` : "Negotiate a Truce"}</button>
          </div>
        ) : <p className="op-good"><small>As an Emperor you're a balancing power: the World Government leaves you alone unless you strike it.</small></p>)}
        <div className="op-row op-wrap">
          {a.faction !== "own" && a.faction !== "independent" && (
            <>
              <button disabled={busy} onClick={() => act(`I report to my superior${a.captain ? ` ${a.captain}` : ""} and ask for my next mission.`)}>Ask for Orders</button>
              {!isWorldGov(state) && <button disabled={busy} onClick={() => act(`I request a promotion, presenting my achievements.`)}>Seek Promotion</button>}
              <button className="op-danger" disabled={busy} onClick={() => {
                if (!window.confirm("Desert your side? This counts as betrayal and everyone will remember.")) return;
                const { state: left, summary } = leaveSide(state, true);
                act(summary, left);
              }}>Desert</button>
              <button disabled={busy} title="If the story already threw you out, make it official." onClick={() => {
                if (!window.confirm(`Mark yourself as no longer part of the ${FACTIONS[a.faction]?.name}?`)) return;
                const { state: left, summary } = leaveSide(state, false);
                act(summary, left);
              }}>I've Been Expelled</button>
            </>
          )}
          {a.faction === "independent" && <button disabled={busy} onClick={() => act("I raise my own pirate flag and found my own crew.")}>Found Your Own Crew</button>}
          {a.faction === "own" && !state.crewName && <button disabled={busy} onClick={() => act("I give my crew a name and design our Jolly Roger: ")}>Name Your Crew</button>}
          {!isWorldGov(state) && a.faction !== "own" && <button disabled={busy} onClick={() => act("I head to the nearest Marine base and ask to enlist.")}>Enlist in the Marines</button>}
        </div>
      </div>
      {people}
      </>}

      {sec === "crew" && revivable(state).length > 0 && (
        <div className="op-card">
          <b>Bring Back the Dead</b>
          <p className="op-muted"><small>No true resurrection exists — only these. Bodies keep for 30 days; nobody comes back twice.</small></p>
          {revivable(state).map((n) => (
            <div key={n} className="op-row-between op-wrap">
              <span>{n} <small className="op-muted">(died Day {state.fates[n].day})</small></span>
              <span className="op-row op-wrap">
                {REVIVERS.map((r) => r.ok(state)
                  ? <button key={r.id} className="op-mini op-num" disabled={busy || state.player.berries < r.cost} title={`Comes back as a ${r.kind}`} onClick={() => {
                    if (!window.confirm(`Bring ${n} back through ${r.label} for ${berries(r.cost)}? They return as a ${r.kind}, weaker than before.`)) return;
                    revive(state, n, r.id); act(`Revive ${n}`, (s) => revive(s, n, r.id));
                  }}>{r.kind === "zombie" ? "Moria's zombie" : "Vegapunk's clone"} · {berries(r.cost)}</button>
                  : <small key={r.id} className="op-muted">{r.hint}</small>)}
              </span>
            </div>
          ))}
        </div>
      )}
      {sec === "crew" && takeOverable(state).length > 0 && (
        <div className="op-card">
          <b>Spoils of Victory</b>
          <p className="op-muted"><small>Bosses you've beaten — even ones who are dead or captured — leave their people for you to claim.</small></p>
          <AutoTakeOver state={state} setState={setState} />
          {takeOverable(state).map((n) => (
            <div key={n} className="op-row-between op-wrap">
              <span>{n} <small className="op-muted">({state.fates[n].status})</small></span>
              <button className="op-mini" disabled={busy || !!state.combat} onClick={() => act(takeOverSummary(n), (s) => intimidateCrew(s, n))}>{takeOverLabel(n)}</button>
            </div>
          ))}
        </div>
      )}

      {sec === "fleet" && state.fleet?.length > 0 && (
        <>
          {canDeclareWar(state) && (
            <details className="op-card">
              <summary><b><Sym name="roger" /> Declare War</b> <small className="op-muted">· once per game</small></summary>
              <p className="op-muted"><small>Like Whitebeard at Marineford: call your whole fleet, and every ally with a crew, and sail on {LOCATIONS[marineHQ(state)].name}. Once the war begins, fight a fleet battle there each day; sink the Marine fleet to reach its officers. The Government won't forget it.</small></p>
              <button className="op-danger" disabled={busy || !!state.combat} onClick={() => act("Declare war on the World Government", (s) => declareWar(s))}>Declare war on the World Government</button>
            </details>
          )}
          <p className="op-muted"><small>Tap a unit to change its leader or orders.</small></p>
          {state.fleet.map((u) => (
            <details key={u.id} className="op-card op-unit">
              <summary className="op-row-between"><b><Sym name={u.org ? "roger" : "anchor"} /> {u.name}</b><span className="op-muted op-num"><small>{u.size} · power {u.power} · {FLEET_ORDERS.find((o) => o.id === u.order)?.label}</small></span></summary>
              <div className="op-row op-wrap">
                <label className="op-muted"><small>Leader </small>
                  <select value={u.leader} onChange={(e) => setState(setFleetUnit(state, u.id, { leader: e.target.value }))}>
                    {[...new Set([u.from, ...state.crew.map((m) => m.name)])].map((n) => <option key={n}>{n}</option>)}
                  </select>
                </label>
                <label className="op-muted"><small>Orders </small>
                  <select value={u.order} onChange={(e) => setState(setFleetUnit(state, u.id, { order: e.target.value }))}>
                    {FLEET_ORDERS.filter((o) => !o.org || u.org).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                  </select>
                </label>
                <button className="op-mini op-danger" onClick={() => window.confirm(`Disband the ${u.name}? Its members will scatter.`) && setState(dissolveUnit(state, u.id))}>Dissolve</button>
              </div>
              <p className="op-muted"><small>{FLEET_ORDERS.find((o) => o.id === u.order)?.desc}</small></p>
              {fleetOfficers(state, u).length > 0 && <>
                <p className="op-muted"><small>Officers, your subordinates (they fight beside you when they're with you):</small></p>
                {fleetOfficers(state, u).map((n) => (
                  <div key={n} className="op-row-between op-wrap">
                    <span>{n}{u.leader === n ? <small className="op-muted"> · leads this unit</small> : null}</span>
                    <button className="op-mini op-danger" disabled={busy} aria-label={`Execute ${n}`} title="Settled by the game: they die, and the rest of the crew remembers"
                      onClick={() => act(`[EXECUTION — resolved by the game: ${n} is dead] I have my subordinate ${n} of the ${u.name} executed as an example to the rest. Narrate it, and how the crew and the world react.`, (s) => executeSubordinate(s, n))}>Execute</button>
                  </div>
                ))}
              </>}
            </details>
          ))}
        </>
      )}

      {sec === "crew" && <>
      {!isWorldGov(state) && (
        <form className="op-row op-wrap" onSubmit={(e) => { e.preventDefault(); tryBuy((s) => renameCrew(s, new FormData(e.currentTarget).get("crewName"))); }}>
          <input name="crewName" aria-label="Crew name" maxLength={60} placeholder="Crew name, e.g. the Straw Hat Pirates" defaultValue={state.crewName} key={state.crewName} />
          <button disabled={busy}>{state.crewName ? "Rename Crew" : "Name Your Crew"}</button>
          {msg && <small className="op-error" aria-live="polite">{msg}</small>}
        </form>
      )}
      {state.crew.length > 0 && (
      <details className="op-card op-orders">
        <summary><b><Sym name="wheel" /> Crew Orders</b> <small className="op-muted">· train together, send on missions</small></summary>
      {!state.timeskipDone && (
        <details className="op-card">
          <summary><b>Two Years of Training</b> <small className="op-muted">· once per game</small></summary>
          <p className="op-muted"><small>Like after Sabaody: the crew splits up to train apart and regroups in two years. You gain four levels and Haki; every crewmate gains power, Haki and loyalty. Two years pass in the world.</small></p>
          <button className="op-primary" disabled={busy || !!state.combat} onClick={() => {
            if (!window.confirm("Split up for two years of training? 730 days will pass.")) return;
            twoYearTraining(state); act("Two years of training", (s) => twoYearTraining(s));
          }}>Split Up and Train</button>
        </details>
      )}
      <TrainEveryone state={state} act={act} busy={busy} />
      <Missions state={state} act={act} busy={busy} />
      </details>
      )}
      {state.crew.length > 1 && <p className="op-muted"><small>Tap a crewmate to open their card.</small></p>}
      <div className="op-roster">
      {state.crew.length ? state.crew.map((m) => (
        <details key={m.name} className="op-card op-crew">
          <summary className="op-card-head">
            <Face name={m.name} era={state.era} />
            <span className="op-crew-sum"><b>{m.name}</b> <small className="op-muted">{m.role}</small><br />
              <small className="op-muted op-num">Power {m.power} · Morale {m.morale} · Loyalty {m.loyalty}</small>{!m.bonded && m.loyalty < 20 && <small className="op-error"> · may leave!</small>}
              {isAway(state, m.name) && <><br /><small className="op-away"><Sym name="logpose" /> Away: {missionOf(state, m.name).goal} · back ~Day {missionOf(state, m.name).until}</small></>}</span>
          </summary>
          <div className="op-row-between">
            <span className="op-muted">Role</span>
            <select aria-label={`Role for ${m.name}`} value={CREW_ROLES.includes(m.role) ? m.role : ""} onChange={(e) => setState(assignRole(state, m.name, e.target.value))}>
              {!CREW_ROLES.includes(m.role) && <option value="">{m.role}</option>}
              {CREW_ROLES.map((r) => <option key={r}>{r}</option>)}
            </select>
          </div>
          {state.fates[m.name]?.status === "dead" && (
            <p className="op-error"><small>The game still has {m.name} marked dead (a mistake from an older version). </small>
              <button className="op-mini" onClick={() => setState(markAlive(state, m.name))}>{m.name} Is Alive</button></p>
          )}
          {m.bounty > 0 && <p className="op-muted op-num"><small>Bounty {berries(m.bounty)}</small></p>}
          <p className="op-muted op-num"><small>Power {m.power} · Haki A{m.haki?.armament || 0} / O{m.haki?.observation || 0}{m.haki?.conqueror ? ` / C${m.haki.conqueror}` : ""}</small></p>
          <div className="op-row op-wrap">
            {[["strength", "Train Strength"], ["armament", "Teach Armament"], ["observation", "Teach Observation"]].map(([f, label]) => {
              const why = crewTrainBlock(state, m.name, f);
              const band = why ? "" : { easy: "Easy gains (below 75% of their teacher)", hard: "Past 75%: focused sessions only, smaller gains", peak: "Near the top: slow gains" }[trainingBand(state, m.name, f)];
              return <button key={f} className="op-mini" title={why || `${band}. One session per day.`} disabled={busy || !!why} onClick={() => {
                act(`Train ${m.name}: ${label}`, (s) => { const { state: trained, result } = trainCrew(s, m.name, f); return { state: trained, summary: `[CREW TRAINING — resolved by the game] I trained ${m.name}: ${result} Narrate a short training scene true to their personality (day_advance at most 1).` }; });
              }}>{label}</button>;
            })}
            <select aria-label={`Fighting style for ${m.name}`} value={m.style || ""} onChange={(e) => setState(setCrewStyle(state, m.name, e.target.value))}>
              <option value="">Own style</option>
              {STYLES.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </div>
          {!isAway(state, m.name) && <TrainUntil state={state} act={act} busy={busy} names={[m.name]} who={m.name} />}
          <CrewGear state={state} setState={setState} m={m} />
          <Bar label="Morale" value={m.morale} max={100} color="#ffd166" />
          <Bar label="Loyalty" value={m.loyalty} max={100} color={m.loyalty < 20 ? "#ef476f" : "#2a9d8f"} />
          <p className="op-muted"><small>{m.story === "told" ? "Shared their past and dream" : m.morale >= 60 && m.loyalty >= 50 ? "Might open up soon…" : "Hasn't opened up yet — raise morale and loyalty"}</small></p>
          {m.bonded ? <p className="op-good"><small>♾ Bonded for life — will never leave or betray you.</small></p>
            : loyaltyRule(m.name, state.era).cap < 100 && <p className="op-muted"><small>Loyalty can never pass {loyaltyRule(m.name, state.era).cap}. {loyaltyRule(m.name, state.era).note}</small></p>}
          {!m.bonded && m.loyalty < 20 && <p className="op-error">{m.name} is close to leaving — or worse.</p>}
          <div className="op-row op-wrap">
            {CREW_ACTIONS.map(([label, text]) => <button key={label} disabled={busy} onClick={() => act(text(m.name))}>{label}</button>)}
            <button className="op-danger" disabled={busy} onClick={() => window.confirm(`Dismiss ${m.name} from your crew?`) && act(`I tell ${m.name} they are no longer part of my crew.`)}>Dismiss</button>
          </div>
        </details>
      )) : <p className="op-muted">Sailing solo. Recruit someone from the Here tab.</p>}
      </div>
      </>}

      {sec === "ship" && <>
      <h3>Ship</h3>
      <div className="op-card">
        <b>{state.ship.name || "Unnamed"}</b> <span className="op-muted">· {ship?.name}</span>
        <Bar label="Hull" value={state.ship.hull} max={state.ship.maxHull} color="#8d6e63" />
        {state.ship.note && <p className="op-muted">{state.ship.note}</p>}
        <div className="op-row op-wrap">
          {state.ship.hull < state.ship.maxHull && <button onClick={() => tryBuy(repairShip)}>Repair ({berries(repairCost(state))})</button>}
          <form className="op-row" onSubmit={(e) => { e.preventDefault(); const n = new FormData(e.currentTarget).get("shipName"); tryBuy((s) => renameShip(s, n)); }}>
            <input name="shipName" aria-label="Ship name" maxLength={60} placeholder="Ship name" defaultValue={state.ship.name} key={state.ship.name} />
            <button disabled={busy}>{state.ship.name ? "Rename" : "Name Your Ship"}</button>
          </form>
        </div>
        <p className="op-error" aria-live="polite">{msg}</p>
        <h4>Shipyard</h4>
        {SHIPS.filter((x) => x.cost > (ship?.cost ?? 0) && (!x.gov || isWorldGov(state))).map((x) => (
          <div key={x.id} className="op-shop">
            <span><b>{x.name}</b> <small className="op-muted">hull {x.hull}{x.keel ? " · seastone keel" : ""} · {x.note}</small></span>
            <button onClick={() => tryBuy((s) => buyShip(s, x.id))}>{berries(x.cost)}</button>
          </div>
        ))}
        <h4>Upgrades</h4>
        {SHIP_UPGRADES.map((u) => (
          <div key={u.id} className="op-shop">
            <span><b>{u.name}</b> <small className="op-muted">{u.note}</small></span>
            {state.ship.upgrades.includes(u.id) || (u.id === "seastone" && hasKeel(state)) ? <span className="op-good">Installed</span> : <button onClick={() => tryBuy((s) => buyUpgrade(s, u.id))}>{berries(u.cost)}</button>}
          </div>
        ))}
      </div>

      </>}

      {sec === "market" && <>
      <h3>Market</h3>
      <div className="op-card">
        {canShop(state) ? [["Supplies", SHOP.filter((x) => !x.slot)], ["Gear", SHOP.filter((x) => x.slot)]].map(([title, list]) => (
          <section key={title} className="op-market">
            <h4>{title}</h4>
            {list.map((x) => {
              const owned = x.slot && (state.player.gear[x.slot] === x.id || state.player.items.includes(x.name));
              const stack = !x.slot && !x.instant;
              const n = stack ? qty[x.id] || 1 : 1;
              const have = state.player.items.filter((i) => i === x.name).length;
              const setN = (v) => setQty({ ...qty, [x.id]: Math.max(1, Math.min(99, v)) });
              return (
                <div key={x.id} className="op-item">
                  <span className="op-item-icon"><Sym name={x.icon} /></span>
                  <div className="op-item-body">
                    <b>{x.name}{have > 0 && <span className="op-have op-num">have {have}</span>}</b>
                    <small className="op-muted">{x.desc}</small>
                  </div>
                  <div className="op-item-buy">
                    {owned ? <span className="op-good">Owned</span> : <>
                      {stack && (
                        <span className="op-stepper">
                          <button aria-label={`One fewer ${x.name}`} disabled={n <= 1} onClick={() => setN(n - 1)}>−</button>
                          <input type="number" inputMode="numeric" min="1" max="99" value={n} aria-label={`How many ${x.name}`} className="op-num"
                            onChange={(e) => setN(parseInt(e.target.value, 10) || 1)} />
                          <button aria-label={`One more ${x.name}`} disabled={n >= 99} onClick={() => setN(n + 1)}>+</button>
                        </span>
                      )}
                      <button className="op-num" disabled={state.player.berries < x.cost * n} onClick={() => { tryBuy((s) => buyItem(s, x.id, n)); setN(1); }}>
                        Buy {berries(x.cost * n)}
                      </button>
                    </>}
                  </div>
                </div>
              );
            })}
          </section>
        )) : <p className="op-muted">No market here — nobody runs this place.</p>}
        <p className="op-error" aria-live="polite">{msg}</p>
      </div>
      {canShop(state) && <FruitAuction state={state} setState={setState} />}
      </>}
    </>
  );
}

// This week's Devil Fruit auction: rivals outbid each other until nobody tops the last bid.
function FruitAuction({ state, setState }) {
  const [err, setErr] = useState("");
  const a = state.auction;
  const offer = a || fruitOnSale(state);
  const next = a && !a.done ? (a.leader ? a.price + a.step : a.price) : 0;
  const run = (fn) => { try { setState(fn(state)); setErr(""); } catch (e) { setErr(e.message); } };
  return (
    <div className="op-card">
      <h4>Devil Fruit Auction</h4>
      {!offer ? <p className="op-muted"><small>This week's fruit is gone. A new one comes up next week.</small></p> : !a ? <>
        <p><b>{offer.fruit}</b> <span className="op-tier">{offer.tier} tier</span></p>
        <p className="op-muted"><small>Sold by {offer.seller}. Bidding opens at {berries(offer.price)}{offer.seller.includes("Donquixote") ? " — brokered fruits cost more" : ""}.</small></p>
        <button className="op-primary" onClick={() => run(startFruitAuction)}>Join the auction</button>
      </> : <>
        <p><b>{a.fruit}</b> <span className="op-tier">{a.tier} tier</span> · top bid {berries(a.price)}{a.leader && ` (${a.leader === "you" ? "you" : a.leader})`}</p>
        <ol className="op-log" aria-live="polite">{a.log.slice(-6).map((l, i) => <li key={i}><small>{l}</small></li>)}</ol>
        <div className="op-row op-wrap">
          {!a.done && <button className="op-primary op-num" disabled={state.player.berries < next} onClick={() => run(bidFruit)}>Bid {berries(next)}</button>}
          <button className="op-mini" onClick={() => run(leaveFruitAuction)}>{a.done ? "Done" : a.leader && a.leader !== "you" ? `Let ${a.leader} have it` : "Leave"}</button>
        </div>
        {!a.done && state.player.berries < next && <p className="op-muted"><small>You can't afford the next bid ({berries(state.player.berries)} on hand).</small></p>}
      </>}
      {err && <p className="op-error">{err}</p>}
    </div>
  );
}

export function Training({ state }) {
  const p = state.player;
  return (
    <>
      {HAKI_KEYS.map((k) => (
        <Bar key={k} label={`${k[0].toUpperCase()}${k.slice(1)} Lv${p.haki[k]}${p.haki[k] < 5 && p.haki[k] >= hakiCap(p.level) && (k !== "conqueror" || p.haki[k] >= 1) ? ` · needs player level ${4 * p.haki[k]}` : ""}`} value={p.haki[k] >= 5 ? 100 : state.training[k]} max={100} color="#7b2cbf" />
      ))}
      {(p.haki.armament >= 2 || p.haki.observation >= 4 || p.haki.conqueror >= 3) && <p className="op-muted"><small>{[p.haki.armament >= 2 && `Armament coats all attacks (+${Math.round((armamentCoat(p) - 1) * 100)}%)`, p.haki.observation >= 4 && "Future Sight", p.haki.conqueror >= 3 && "Overwhelming Conqueror's", conquerorCoat(p) > 1 && `Conqueror's coats every attack (+${Math.round((conquerorCoat(p) - 1) * 100)}%)`].filter(Boolean).join(" · ")}</small></p>}
      {p.fruit && <Bar label={state.training.awakened ? "Fruit AWAKENED" : "Fruit mastery"} value={state.training.fruit} max={100} color="#f77f00" />}
    </>
  );
}

// Draws a wanted poster (or a Marine ID card) onto a canvas and downloads it as a PNG.
export async function downloadPoster(state) {
  const p = state.player;
  const wg = isWorldGov(state);
  const cv = document.createElement("canvas");
  cv.width = 600; cv.height = 850;
  const g = cv.getContext("2d");
  g.fillStyle = wg ? "#e8eef5" : "#e9d8a6"; g.fillRect(0, 0, 600, 850);
  g.strokeStyle = "#3d2b1f"; g.lineWidth = 8; g.strokeRect(20, 20, 560, 810);
  g.fillStyle = "#3d2b1f"; g.textAlign = "center";
  g.font = "bold 110px Georgia, serif"; g.fillText(wg ? (["marines", "sword"].includes(state.allegiance.faction) ? "MARINE" : "AGENT") : "WANTED", 300, 140);
  g.fillStyle = "#cdb98a"; g.fillRect(70, 175, 460, 400);
  g.strokeRect(70, 175, 460, 400);
  g.fillStyle = "#3d2b1f";
  // The player's pixel portrait in the photo box (crisp, centred); initials if it can't be drawn.
  const url = await composeKit(p).catch(() => null);
  const img = url && await new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = url; });
  if (img) { g.imageSmoothingEnabled = false; const h = 396, w = Math.round((h * 120) / 132); g.drawImage(img, 300 - w / 2, 177, w, h); }
  else {
    g.font = "bold 160px Georgia, serif";
    g.fillText(p.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 3).toUpperCase(), 300, 425);
    g.font = "italic 28px Georgia, serif"; g.fillText(p.appearance.slice(0, 40), 300, 550);
  }
  g.font = "bold 40px Georgia, serif"; g.fillText(wg ? state.allegiance.rank || "OFFICER" : onlyAlive(state) ? "ONLY ALIVE" : "DEAD OR ALIVE", 300, 630);
  g.font = "bold 54px Georgia, serif"; g.fillText(p.name.toUpperCase().slice(0, 18), 300, 700);
  g.font = "bold 58px Georgia, serif";
  g.fillText(wg ? `MERIT ${state.allegiance.merit}` : `฿${p.bounty.toLocaleString()}-`, 300, 780);
  if (p.epithet) { g.font = "italic 26px Georgia, serif"; g.fillText(`“${p.epithet}”`, 300, 815); }
  const a = document.createElement("a");
  a.href = cv.toDataURL("image/png");
  a.download = `${wg ? "marine-id" : "wanted"}-${p.name.replace(/[^\w-]+/g, "_")}.png`;
  a.click();
}

// A shareable card: flag, crew, combined bounty and fleet.
export function downloadCrewSheet(state, flagSvg) {
  const people = [{ name: state.player.name, role: "Captain", bounty: state.player.bounty }, ...state.crew];
  const total = people.reduce((n, m) => n + (m.bounty || 0), 0);
  const cv = document.createElement("canvas");
  cv.width = 900; cv.height = 340 + Math.max(people.length, Math.min(state.fleet.length, 8)) * 30;
  const g = cv.getContext("2d");
  const draw = (img) => {
    g.fillStyle = "#e9d8a6"; g.fillRect(0, 0, cv.width, cv.height);
    g.strokeStyle = "#3d2b1f"; g.lineWidth = 8; g.strokeRect(16, 16, cv.width - 32, cv.height - 32);
    if (img) g.drawImage(img, 40, 40, 330, 220);
    g.fillStyle = "#3d2b1f"; g.font = "bold 44px Georgia, serif";
    g.fillText((state.crewName || `${state.player.name}'s Crew`).slice(0, 22), 400, 95);
    g.font = "26px Georgia, serif";
    g.fillText(`Combined bounty: ฿${total.toLocaleString()}`, 400, 145);
    g.fillText(`${people.length} aboard · ${state.fleet.length} fleet unit${state.fleet.length === 1 ? "" : "s"}`, 400, 185);
    if (isEmperor(state)) g.fillText("Emperor of the Sea", 400, 225);
    g.font = "22px Georgia, serif";
    people.forEach((m, i) => g.fillText(`${m.name} — ${m.role} · ฿${(m.bounty || 0).toLocaleString()}`, 40, 310 + i * 30, 500));
    state.fleet.slice(0, 8).forEach((u, i) => g.fillText(`⚓ ${u.name} (${u.size})`, 560, 310 + i * 30, 300));
    const a = document.createElement("a");
    a.href = cv.toDataURL("image/png");
    a.download = `crew-${(state.crewName || state.player.name).replace(/[^\w-]+/g, "_")}.png`;
    a.click();
  };
  if (!flagSvg) return draw(null);
  const img = new Image();
  img.onload = () => draw(img);
  img.onerror = () => draw(null);
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(flagSvg))}`;
}

// A training day with the whole crew.
function TrainEveryone({ state, act, busy }) {
  const [focus, setFocus] = useState("strength");
  return (
    <div className="op-row op-wrap">
      <select aria-label="What the crew trains" value={focus} onChange={(e) => setFocus(e.target.value)}>
        <option value="strength">Strength</option><option value="armament">Armament Haki</option><option value="observation">Observation Haki</option>
      </select>
      <button disabled={busy || !!state.combat} onClick={() => act(`Train with everyone (${focus})`, (s) => trainAllCrew(s, focus))}>Train With Everyone</button>
      <TrainUntil state={state} act={act} busy={busy} names={state.crew.filter((m) => !isAway(state, m.name)).map((m) => m.name)} who="the whole crew" />
    </div>
  );
}

// Train one crewmate or several toward a target; the game works out the days (and cost, with masters).
function TrainUntil({ state, act, busy, names, who }) {
  const [focus, setFocus] = useState("strength");
  const [target, setTarget] = useState("");
  const [master, setMaster] = useState(false);
  const [open, setOpen] = useState(false);
  const stat = (m) => (focus === "strength" ? m.power : m.haki?.[focus] || 0);
  const top = Math.max(0, ...state.crew.filter((m) => names.includes(m.name)).map(stat));
  const max = focus === "strength" ? 100 : 5;
  const goal = Math.min(max, Number(target) || top + (focus === "strength" ? 10 : 1));
  if (!names.length) return null;
  const id = `until-${who.replace(/\W+/g, "-")}`;
  // Simulating the days clones the save, so only do it while this panel is open.
  const plan = open ? trainUntil(state, names, focus, goal, master) : null;
  return (
    <details className="op-until" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Train {who} until…</summary>
      {plan && <>
      <div className="op-row op-wrap">
        <select aria-label="What to train" value={focus} onChange={(e) => { setFocus(e.target.value); setTarget(""); }}>
          <option value="strength">Power</option><option value="armament">Armament Haki</option><option value="observation">Observation Haki</option>
        </select>
        <label htmlFor={id} className="op-muted">reaches</label>
        <input id={id} type="number" inputMode="numeric" min="1" max={max} value={target === "" ? goal : target} className="op-num" style={{ width: "4.5rem" }}
          onChange={(e) => setTarget(e.target.value)} />
      </div>
      <label className="op-check op-until-master"><input type="checkbox" checked={master} onChange={(e) => setMaster(e.target.checked)} /> Hire sparring masters</label>
      <p className="op-muted"><small>Faster gains, ฿50,000 × their power per session.</small></p>
      <p className="op-muted op-num"><small>{plan.days ? `≈ ${plan.days} day${plan.days === 1 ? "" : "s"}${plan.cost ? ` · ${berries(plan.cost)}` : ""}` : "Nothing to gain right now."}</small></p>
      {plan.days > 0 && <ul className="op-until-list">{plan.lines.map((l) => <li key={l}><small>{l}</small></li>)}</ul>}
      <button className="op-primary" disabled={busy || !!state.combat || !plan.days} onClick={() => act(`Train ${who} for ${plan.days} day${plan.days === 1 ? "" : "s"}`, (s) => trainUntil(s, names, focus, goal, master))}>Train for {plan.days} day{plan.days === 1 ? "" : "s"}</button>
      </>}
    </details>
  );
}

// A crewmate's gear: what they carry, hand them something from your bag, hone their weapon.
function CrewGear({ state, setState, m }) {
  const bag = [...new Set(state.player.items)].filter((i) => itemDef(i)?.slot);
  const [msg, setMsg] = useState("");
  return (
    <div className="op-crew-gear">
      {Object.entries(m.gear || {}).map(([slot, id]) => {
        const g = gearDef(id);
        if (!g) return null;
        const lvl = state.hone?.[id] || 0;
        return (
          <p key={slot} className="op-row op-wrap"><span><Sym name={g.icon} /> <b>{g.name}</b>{lvl > 0 && <span className="op-have op-num">+{lvl}</span>}</span>
            <button className="op-mini" onClick={() => setState(takeGear(state, m.name, slot))}>Take Back</button>
            {slot === "weapon" && lvl < MAX_HONE && canShop(state) && <button className="op-mini op-num" onClick={() => { try { setState(honeWeapon(state, id)); setMsg(""); } catch (e) { setMsg(e.message); } }}>Hone {berries(honeCost(lvl))}</button>}
          </p>
        );
      })}
      {bag.length > 0 && (
        <select aria-label={`Give gear to ${m.name}`} value="" onChange={(e) => e.target.value && setState(giveGear(state, e.target.value, m.name))}>
          <option value="">Give gear from your bag…</option>
          {bag.map((i) => <option key={i} value={i}>{itemDef(i).name}</option>)}
        </select>
      )}
      {msg && <small className="op-error">{msg}</small>}
    </div>
  );
}

// Everyone you're allied with. Ally with a crew's leader and the whole crew is allied.
// Every part and colour of the crew's flag, picked by hand.
function FlagEditor({ state, setState }) {
  const f = crewFlag(state);
  const set = (k, v) => setState(setFlag(state, { [k]: v }));
  const pick = (k, label) => (
    <label key={k} className="op-flag-pick">{label}
      <select value={f[k]} onChange={(e) => set(k, e.target.value)}>
        {FLAG_PARTS[k].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
  );
  const colors = (k, label) => (
    <div key={k} className="op-swatches" role="radiogroup" aria-label={label}>
      <span className="op-swatch-label">{label}</span>
      {FLAG_COLORS.map(([c, name]) => (
        <button key={c} type="button" role="radio" aria-checked={f[k] === c} aria-label={`${label}: ${name}`} title={name}
          className="op-swatch op-swatch-big" style={{ background: c }} onClick={() => set(k, c)} />
      ))}
    </div>
  );
  const skull = SKULLS.has(f.base);
  return (
    <details className="op-flag-editor">
      <summary>Design your Jolly Roger</summary>
      <div className="op-row op-wrap">
        {pick("bg", "Background")}
        {pick("base", "Symbol")}
        {pick("behind", "Behind it")}
        {skull && pick("eyes", "Eyes")}
        {skull && pick("mouth", "Mouth")}
        {skull && pick("hat", "Hat")}
      </div>
      {colors("bgColor", "Field")}
      {f.bg !== "plain" && colors("patColor", "Pattern")}
      {colors("symbol", "Symbol")}
      {skull && (TINTED_HATS.has(f.hat) || f.hat === "crown") && colors("accent", "Hat")}
    </details>
  );
}

const AutoTakeOver = ({ state, setState }) => (
  <label className="op-check"><input type="checkbox" checked={!!state.autoTakeOver} onChange={(e) => setState({ ...state, autoTakeOver: e.target.checked })} /> Take over beaten crews automatically</label>
);
const MEMBER_STATUS = {
  crewmate: ["Your crewmate", "op-good"], executed: ["Executed", "op-bad"], killed: ["Killed by you", "op-bad"], dying: ["Dying", "op-bad"],
  dead: ["Dead", "op-bad"], captive: ["Your captive", ""], subordinate: ["Your subordinate", "op-good"], spared: ["Beaten, spared", ""],
  released: ["Released", ""], escaped: ["Escaped you", ""], beaten: ["Beaten", ""], active: ["Still at large", "op-muted"],
};
// Every crew you've clashed with, and what became of each member. Captives show their faces: free or win over
// one whose crew sails in your fleet and they serve you; execute them and they never will.
function RivalCrews({ state, setState, act, busy }) {
  return <>
    <p className="op-muted"><small>Crews you've beaten, captured or killed someone from, and what became of each member.</small></p>
    <AutoTakeOver state={state} setState={setState} />
    {crewStates(state).map((cr) => {
      const counts = Object.entries(Object.groupBy(cr.members, (m) => m.status)).map(([k, v]) => `${v.length} ${MEMBER_STATUS[k][0].toLowerCase()}`);
      const bosses = takeOverable(state).filter((n) => findCharacter(n, state.era)?.faction === cr.faction);
      return (
        <details key={cr.faction} className="op-card">
          <summary><b>{cr.name}</b>{cr.inFleet ? <small className="op-good"> · in your fleet</small> : null}<br /><small className="op-muted">{counts.join(" · ")}</small></summary>
          {bosses.map((n) => <button key={n} className="op-mini" disabled={busy || !!state.combat} onClick={() => act(takeOverSummary(n), (s) => intimidateCrew(s, n))}>{takeOverLabel(n)}</button>)}
          <ul className="op-rival-list">
            {cr.members.map((m) => (
              <li key={m.name} className="op-row">
                {m.status === "captive" && <Face name={m.name} era={state.era} />}
                <span>{m.name} <small className={MEMBER_STATUS[m.status][1]}>· {MEMBER_STATUS[m.status][0]}</small>
                  {m.status === "captive" && <small className="op-muted"><br />{cr.inFleet ? "Set free or won over, they'd serve you as an officer." : "Take over their crew, then free them, and they'd serve you."}</small>}
                </span>
              </li>
            ))}
          </ul>
        </details>
      );
    })}
  </>;
}

function Allies({ state }) {
  const crews = alliedCrews(state);
  return (
    <>
      <p className="op-muted"><small>Allies fight beside you when they're with you, and those with a crew of their own sail to your wars. Ally with a crew's leader and the whole crew is your ally, whatever each member thinks of you.</small></p>
      {state.allies.map((n) => {
        const c = findCharacter(n, state.era), loc = c && whereOf(state, c), crew = crews.find((x) => x.leader === n);
        return (
          <div key={n} className="op-card">
            <div className="op-row-between"><b><Sym name="anchor" /> {n}</b>{c && <span className="op-muted op-num">power {c.power}</span>}</div>
            <small className="op-muted">{c ? FACTIONS[c.faction]?.name || "Independent" : "Not a known figure"}{LOCATIONS[loc] ? ` · ${LOCATIONS[loc].name}` : loc === "deceased" ? " · deceased" : ""}</small>
            {crew && <p><small>Their whole crew is allied with you: {crew.members.join(", ")}</small></p>}
          </div>
        );
      })}
    </>
  );
}

// The hierarchy drawn as a pyramid: the player at the peak, each rank a wider band below.
function Pyramid({ state, ranks }) {
  const levels = [{ id: "top", name: "Emperor", members: [state.player.name] }, ...ranks];
  const L = levels.length, W = 36; // W: how far the peak is pulled in from each side (%)
  return (
    <ol className="op-pyramid" aria-label="Your hierarchy, top to bottom">
      {levels.map((r, k) => {
        const t = W * (1 - k / L), b = W * (1 - (k + 1) / L), gold = Math.max(15, 100 - k * 16);
        return (
          <li key={r.id} className={`op-band${gold >= 50 ? " op-band-high" : ""}`}
            style={{ clipPath: `polygon(${t}% 0, ${100 - t}% 0, ${100 - b}% 100%, ${b}% 100%)`, paddingInline: `${(t + b) / 2 + 2}%`, background: `color-mix(in srgb, var(--op-gold) ${gold}%, #3a2414)` }}>
            <b>{r.name}</b>
            <small>{r.members.join(", ") || "—"}</small>
          </li>
        );
      })}
    </ol>
  );
}

// An Emperor's ranks (like Kaido's All-Stars): add, reorder, remove, and put crewmates and fleet officers in them.
function Hierarchy({ state, setState }) {
  const [title, setTitle] = useState("");
  const ranks = hierarchyOf(state);
  const people = rankable(state);
  // Only the unranked can be added: someone already ranked is taken out first (✕), so nobody holds two ranks.
  const free = people.filter((n) => !ranks.some((r) => r.members.includes(n))).sort((a, b) => memberPower(state, b) - memberPower(state, a));
  const isCrew = (n) => state.crew.some((m) => m.name === n);
  return (
    <>
      <p className="op-muted"><small>Like Kaido's All-Stars or Big Mom's Sweet Commanders: rank your crew and your fleet's officers beneath you, highest rank first. Each person holds one rank.</small></p>
      <Pyramid state={state} ranks={ranks} />
      {ranks.length > 0 && people.length > 0 && (
        <div className="op-row op-wrap op-rank">
          <small className="op-muted">Auto-rank everyone by</small>
          {AUTO_RANK.map(([id, label]) => <button key={id} className="op-mini" onClick={() => window.confirm(`Re-rank everyone by ${label.toLowerCase()}? Your current placements are replaced.`) && setState(autoHierarchy(state, id))}>{label}</button>)}
        </div>
      )}
      {ranks.map((r, i) => (
        <div key={r.id} className="op-card op-rank">
          <div className="op-row-between">
            <form className="op-row op-rank-name" onSubmit={(e) => { e.preventDefault(); e.currentTarget.querySelector("input").blur(); }}>
              <b>{i + 1}.</b>
              <input aria-label={`Rank ${i + 1} name`} maxLength={30} defaultValue={r.name} key={r.name}
                onBlur={(e) => { if (e.target.value.trim() !== r.name) { const next = renameRank(state, r.id, e.target.value); if (next === state) e.target.value = r.name; else setState(next); } }} />
            </form>
            <span className="op-row">
              <button className="op-mini" aria-label={`Move ${r.name} up`} disabled={i === 0} onClick={() => setState(moveRank(state, r.id, -1))}>↑</button>
              <button className="op-mini" aria-label={`Move ${r.name} down`} disabled={i === ranks.length - 1} onClick={() => setState(moveRank(state, r.id, 1))}>↓</button>
              <button className="op-mini op-danger" aria-label={`Remove the ${r.name} rank`} onClick={() => window.confirm(`Remove the ${r.name} rank? Its members keep their place in the crew or fleet.`) && setState(removeRank(state, r.id))}>✕</button>
            </span>
          </div>
          <div className="op-row op-wrap">
            {r.members.map((n) => <button key={n} className="op-mini" aria-label={`Take ${n} out of ${r.name}`} onClick={() => setState(assignRank(state, n, null))}>{n} ✕</button>)}
            {free.length > 0 && (
              <select aria-label={`Add someone to ${r.name}`} value="" onChange={(e) => e.target.value && setState(assignRank(state, e.target.value, r.id))}>
                <option value="">Add someone…</option>
                {free.map((n) => <option key={n} value={n}>{n} · power {memberPower(state, n)} ({isCrew(n) ? "crew" : "subordinate"})</option>)}
              </select>
            )}
          </div>
        </div>
      ))}
      {ranks.length < MAX_RANKS && (
        <form className="op-row" onSubmit={(e) => { e.preventDefault(); setState(addRank(state, title)); setTitle(""); }}>
          <input aria-label="New rank name" placeholder="New rank, e.g. All-Stars" value={title} maxLength={30} onChange={(e) => setTitle(e.target.value)} />
          <button type="submit" disabled={!title.trim()}>Add rank</button>
        </form>
      )}
    </>
  );
}

// Train your own Haki for several days.
export function HakiDrill({ state, act, busy }) {
  const p = state.player;
  const options = ["armament", "observation", ...(p.haki.conqueror >= 1 ? ["conqueror"] : [])].filter((k) => p.haki[k] < hakiCap(p.level));
  const [picked, setPicked] = useState(() => options.slice(0, 1));
  const [days, setDays] = useState(5);
  const [bodyDays, setBodyDays] = useState(5);
  const [msg, setMsg] = useState("");
  const keys = picked.filter((k) => options.includes(k));
  // Staged as a step, so several trainings (and anything else) stack before Act.
  const train = (n) => { try { trainHakiDays(state, keys, n); setMsg(""); act(`Train ${keys.join(" + ")} Haki for ${n} day${n === 1 ? "" : "s"}`, (s) => trainHakiDays(s, keys, n)); } catch (e) { setMsg(e.message); } };
  const body = () => { try { trainBody(state, bodyDays); setMsg(""); const n = Math.round(Number(bodyDays)) || 1; act(`Train your body for ${n} day${n === 1 ? "" : "s"}`, (s) => trainBody(s, bodyDays)); } catch (e) { setMsg(e.message); } };
  const bodyXp = Math.round(bodyDailyXp(state) * (Math.round(Number(bodyDays)) || 1));
  return (
    <div className="op-drill">
      {options.length ? (
        <>
          <div className="op-row op-wrap">
            {options.map((k) => (
              <label key={k} className="op-check"><input type="checkbox" checked={keys.includes(k)} onChange={() => setPicked(keys.includes(k) ? keys.filter((x) => x !== k) : [...keys, k])} /> {k} <small className="op-muted op-num">{state.training[k] || 0}/100</small></label>
            ))}
          </div>
          <div className="op-row op-wrap">
            <input type="number" min="1" max="60" aria-label="Days of Haki training" value={days} onChange={(e) => setDays(e.target.value)} style={{ width: "4.5rem" }} />
            <button className="op-mini" disabled={busy || !!state.combat || !keys.length} onClick={() => train(Math.round(Number(days)) || 1)}>Train (days)</button>
            {!state.hakiTrial && keys.length > 0 && <button className="op-mini" disabled={busy || !!state.combat} onClick={() => train(daysToTrial(state, keys))}>Until a Trial ({daysToTrial(state, keys)} days)</button>}
          </div>
          {keys.length > 0 && <p className="op-muted op-num"><small>{keys.map((k) => `${k} +${Math.round(hakiDailyXp(state, k, keys.length) * 10) / 10}/day`).join(" · ")}{keys.length > 1 ? " — together each grows slower, but all of them grow" : ""}</small></p>}
        </>
      ) : <p className="op-muted"><small>Your Haki is at the limit for your level.</small></p>}
      <div className="op-row op-wrap">
        <b><small>Train your body</small></b>
        <input type="number" min="1" max="30" aria-label="Days of body training" value={bodyDays} onChange={(e) => setBodyDays(e.target.value)} style={{ width: "4.5rem" }} />
        <button className="op-mini" disabled={busy || !!state.combat || p.level >= MAX_LEVEL || powerOf(p) >= trainingCeiling(state)} onClick={body}>Train (+{Math.round(bodyXp * dangerXp(state))} XP)</button>
        <small className="op-muted op-num">{p.xp}/{xpToNext(p.level)} XP to level {p.level + 1}</small>
      </div>
      <p className="op-muted"><small>{powerOf(p) >= trainingCeiling(state) ? `You've outgrown everyone you can train against here (power ${trainingCeiling(state)}): fight stronger foes or sail to a harsher sea.` : `Training here can take you up to power ${trainingCeiling(state)}.`}{dangerXp(state) > 1 ? ` Dangerous waters: ×${dangerXp(state).toFixed(2)} XP from everything.` : ""}</small></p>
      {msg && <small className="op-error">{msg}</small>}
    </div>
  );
}

// Optional private chat between two characters; the player directs, the AI voices them.
// Send crewmates away on a mission (Devil Fruit hunts, Poneglyphs, treasure, scouting). They're gone
// from scenes, fights, training and chats until they return with the game-rolled result.
function Missions({ state, act, busy }) {
  const free = state.crew.filter((m) => !isAway(state, m.name));
  const missing = Object.keys(state.poneglyphs).filter((id) => !state.poneglyphs[id] && !state.poneglyphRubbings?.[id]);
  const [kind, setKind] = useState("fruit");
  const [picked, setPicked] = useState([]);
  const [goal, setGoal] = useState("");
  const [target, setTarget] = useState(missing[0] || "");
  const [error, setError] = useState("");
  const def = MISSIONS.find((d) => d.id === kind);
  const send = () => {
    try {
      const { state: next, summary } = dispatchMission(state, { kind, crew: picked, goal, target });
      setPicked([]); setGoal(""); setError("");
      act(summary, next);
    } catch (e) { setError(e.message); }
  };
  return (
    <details className="op-card op-missions">
      <summary><b><Sym name="logpose" /> Missions</b>{state.missions.length > 0 && <small className="op-muted"> · {state.missions.length} under way</small>}</summary>
      {state.missions.map((m) => (
        <p key={m.id} className="op-muted"><small><b>{m.crew.join(" & ")}</b>: {m.goal} — back ~Day {m.until}</small></p>
      ))}
      {free.length ? (
        <>
          <label>Mission
            <select value={kind} onChange={(e) => setKind(e.target.value)}>{MISSIONS.map((d) => <option key={d.id} value={d.id}>{d.label} ({d.days} days)</option>)}</select>
          </label>
          <p className="op-muted"><small>{def.desc}</small></p>
          {kind === "poneglyph" && (missing.length
            ? <label>Which Poneglyph<select value={target} onChange={(e) => setTarget(e.target.value)}>{missing.map((id) => <option key={id} value={id}>{ROAD_PONEGLYPHS.find((r) => r.id === id)?.name}</option>)}</select></label>
            : <p className="op-muted"><small>You already have every Road Poneglyph.</small></p>)}
          <fieldset className="op-pick"><legend>Who goes</legend>
            {free.map((m) => (
              <label key={m.name} className="op-check"><input type="checkbox" checked={picked.includes(m.name)}
                onChange={(e) => setPicked((p) => (e.target.checked ? [...p, m.name] : p.filter((n) => n !== m.name)))} /> {m.name} <small className="op-muted op-num">({m.power})</small></label>
            ))}
          </fieldset>
          <label>Orders (optional)<input name="op-mission" autoComplete="off" value={goal} onChange={(e) => setGoal(e.target.value)} placeholder={kind === "poneglyph" ? "e.g. investigate the fourth Road Poneglyph" : "e.g. find the fruit Blackbeard is after"} /></label>
          {error && <p className="op-error" role="alert">{error}</p>}
          <button className="op-primary" disabled={busy || !picked.length} onClick={send}>Dispatch {picked.length ? picked.join(" & ") : ""}</button>
        </>
      ) : <p className="op-muted"><small>Everyone is already away.</small></p>}
    </details>
  );
}

export function SideChat({ state, onClose }) {
  const names = [...new Set([...state.present, ...state.crew.map((m) => m.name)])].filter((n) => !isAway(state, n));
  const [pair, setPair] = useState([names[0] || "", names[1] || ""]);
  const [history, setHistory] = useState([]);
  const [direction, setDirection] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const logRef = useRef(null);
  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight }); }, [history, busy]);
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
  const pick = (i) => (e) => { const next = [...pair]; next[i] = e.target.value; setPair(next); setHistory([]); };
  return (
    <div className="op-modal" role="dialog" aria-modal="true" aria-labelledby="op-chat-title" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div className="op-modal-body op-sidechat">
        <div className="op-row-between"><h2 id="op-chat-title"><Sym name="snail" /> Private Chat</h2>
          <div className="op-row">
            <button disabled={busy || !history.length} onClick={() => { setDirection(history.at(-2).parts[0].text); setHistory(history.slice(0, -2)); }}>↶ Undo</button>
            <button onClick={onClose}>Close</button>
          </div>
        </div>
        <div className="op-row op-wrap">
          {[0, 1].map((i) => (
            <select key={i} aria-label={`Character ${i + 1}`} value={pair[i]} onChange={pick(i)}>
              {names.filter((n) => n !== pair[1 - i]).map((n) => <option key={n}>{n}</option>)}
            </select>
          ))}
        </div>
        <p className="op-muted"><small>Just the two of them. You direct the scene; it doesn't change the main story.</small></p>
        <div className="op-chatlog" ref={logRef} tabIndex={0} aria-label="Chat so far" aria-live="polite">
          {history.map((h, i) => <p key={i} className={h.role === "user" ? "op-muted" : ""}>{h.role === "user" ? `▸ ${h.parts[0].text}` : h.parts[0].text}</p>)}
          {busy && <p className="op-muted">…</p>}
        </div>
        {error && <p className="op-error" role="alert">{error}</p>}
        <form className="op-input" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <textarea name="op-direction" aria-label="Direct the scene" value={direction} onChange={(e) => setDirection(e.target.value)}
            placeholder={`e.g. ${pair[0] || "They"} asks ${pair[1] || "the other"} about their dream…`}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
          <button className="op-primary" disabled={busy || !direction.trim() || !pair[0] || !pair[1]}>{busy ? "Writing…" : "Direct"}</button>
        </form>
      </div>
    </div>
  );
}

// The islands you rule, and how: like Luffy (a flag and protection), a fair tax, or a tyrant's squeeze.
export function Territory({ state, setState }) {
  const mine = territories(state);
  const total = mine.reduce((n, l) => n + tributeOf(state, l), 0);
  return (
    <div>
      <h3>{isWorldGov(state) ? "Under Your Protection" : "Your Territory"}</h3>
      {mine.length ? (
        <>
          <p className="op-muted op-num"><small>{mine.length} island{mine.length > 1 ? "s" : ""} · {isWorldGov(state) ? "you guard them; they pay nothing" : `${berries(total)} a week`}</small></p>
          {mine.map((loc) => (
            <div key={loc} className="op-card">
              <b>{LOCATIONS[loc].name}</b>
              <div className="op-row op-wrap">
                {!isWorldGov(state) && Object.entries(RULE_STYLES).map(([id, r]) => (
                  <button key={id} className={`op-mini ${ruleOf(state, loc) === id ? "op-active" : ""}`} aria-pressed={ruleOf(state, loc) === id} onClick={() => setState(setRule(state, loc, id))}>{r.label}</button>
                ))}
                <button className="op-mini" onClick={() => window.confirm(`Give up ${LOCATIONS[loc].name}? It will govern itself again.`) && setState(releaseIsland(state, loc))}>Release</button>
              </div>
              <p className="op-muted"><small>{isWorldGov(state) ? "Under your protection: its people trust you and help fight off raiders." : <>{RULE_STYLES[ruleOf(state, loc)].desc} <span className="op-num">{berries(tributeOf(state, loc))}/week.</span></>}</small></p>
            </div>
          ))}
        </>
      ) : isWorldGov(state) ? <p className="op-muted">No islands under your protection yet. Free an island from the villain or crew that holds it (beat them in a fight) and it comes under your protection. Government islands are already the Government's.</p>
        : <p className="op-muted">You hold no islands yet. Beat the villain who holds an island, or a strong member of the crew that rules it, and it's yours. An Emperor's lands fall only with the Emperor and their top commanders.</p>}
    </div>
  );
}

// Volume, and your own music file for each situation (kept on this device; the game ships no songs).
export function SoundSettings({ onClose }) {
  const [set, setSet] = useState(soundSettings);
  const [names, setNames] = useState({});
  const [err, setErr] = useState("");
  useEffect(() => { trackNames().then(setNames).catch(() => setErr("This browser can't store music files.")); }, []);
  const change = (k, v) => { const n = { ...set, [k]: Number(v) }; setSet(n); saveSoundSettings(n); };
  const reload = () => trackNames().then(setNames).then(refreshMusic);
  const pick = async (id, files) => {
    if (!files.length) return;
    try { await addTracks(id, files); await reload(); setErr(""); } catch (e) { setErr(`Couldn't keep those files: ${e.message}`); }
  };
  const remove = async (id, i) => { await removeTrack(id, i).catch(() => {}); reload(); };
  const [packMsg, setPackMsg] = useState("");
  const exportPack = async () => {
    setPackMsg("Packing your songs…");
    try {
      const blob = await exportMusic();
      if (!blob) { setPackMsg("No songs to export yet."); return; }
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href; a.download = "grand-line-music.opmusic"; a.click();
      setTimeout(() => URL.revokeObjectURL(href), 10000);
      setPackMsg(`Exported ${(blob.size / 1048576).toFixed(0)} MB of music.`);
    } catch (e) { setPackMsg(`Couldn't export: ${e.message}`); }
  };
  const importPack = async (file) => {
    if (!file) return;
    setPackMsg("Adding songs…");
    try { const n = await importMusic(file); await reload(); setPackMsg(n ? `Added ${n} song${n === 1 ? "" : "s"}.` : "You already have every song in that pack."); } catch (e) { setPackMsg(e.message); }
  };
  return (
    <div className="op-modal" role="dialog" aria-modal="true" aria-labelledby="op-sound-title" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="op-modal-body op-sound">
        <h2 id="op-sound-title">Sound</h2>
        <label className="op-row">Music <input type="range" min="0" max="1" step="0.05" value={set.music} onChange={(e) => change("music", e.target.value)} /></label>
        <button className="op-mini" onClick={() => setErr(nextSong() ? "" : "No songs for this moment yet — add some below.")}><Sym name="nextsong" /> Next song</button>
        <label className="op-row">Effects <input type="range" min="0" max="1" step="0.05" value={set.sfx} onChange={(e) => change("sfx", e.target.value)} onPointerUp={() => sfx("crit")} /></label>
        <h3>Music</h3>
        <p className="op-muted"><small>One Piece's soundtrack is copyrighted, so the game can't include it. Add your own audio files for each moment (several at once is fine): they stay on this device and play one after another.</small></p>
        <div className="op-row op-wrap">
          <button className="op-mini op-file" onClick={exportPack}>Export Music</button>
          <label className="op-mini op-file">Import Music…<input type="file" accept=".opmusic" className="op-sr" onChange={(e) => { importPack(e.target.files[0]); e.target.value = ""; }} /></label>
        </div>
        <p className="op-muted" aria-live="polite"><small>{packMsg || "Export saves every song and where it plays as one file; import adds a pack's songs here (songs you already have are skipped)."}</small></p>
        {MUSIC_SLOTS.map((m) => (
          <div key={m.id} className="op-card">
            <b>{m.label}</b>
            <small className="op-muted">Suggested: {m.suggest.join(" · ")}</small>
            {(names[m.id] || []).map((n, i) => (
              <div key={`${n}-${i}`} className="op-row-between"><small>♪ {n}</small><button className="op-mini" aria-label={`Remove ${n}`} onClick={() => remove(m.id, i)}>✕</button></div>
            ))}
            <label className="op-mini op-file">Add songs…<input type="file" accept="audio/*" multiple className="op-sr" onChange={(e) => { pick(m.id, [...e.target.files]); e.target.value = ""; }} /></label>
          </div>
        ))}
        {err && <small className="op-error">{err}</small>}
        <button className="op-primary" onClick={onClose}>Done</button>
      </div>
    </div>
  );
}
