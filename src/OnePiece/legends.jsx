// Screens for what outlives one game: the epilogue, the Hall of Legends, the "Previously on…" recap
// and named checkpoints.
import { useEffect, useState } from "react";
import { composeKit } from "./art.jsx";
import { berries } from "./panels.jsx";
import { Sym } from "./symbols.jsx";
import { FEATS, readHall, recapOf, runStats, topDeeds, vowsKept } from "./legacy.js";
import { MAX_CHECKPOINTS, VOWS, deleteCheckpoint, heirsOf, listCheckpoints, loadCheckpoint, saveCheckpoint } from "./state.js";
import { DIFFICULTIES, ERAS, SEAT_TITLES } from "./data/world.js";
import bronze from "./feats/sprites/medal_bronze.png";
import gold from "./feats/sprites/medal_gold.png";
import locked from "./feats/sprites/medal_locked.png";

const MEDALS = { bronze, gold, locked };
export const Medal = ({ kind, label }) => <img className="op-medal" src={MEDALS[kind]} alt={label} width={32} height={40} />;
const vowNames = (ids) => ids.map((id) => VOWS.find((v) => v.id === id)?.name || id).join(", ");

function useEscape(onClose) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
}

// A parchment card of the whole journey, downloaded as a PNG.
export async function downloadLegend(state, ending) {
  const p = state.player;
  const st = runStats(state);
  const deeds = topDeeds(state, 6);
  const cv = document.createElement("canvas");
  cv.width = 900; cv.height = 620 + deeds.length * 34;
  const g = cv.getContext("2d");
  g.fillStyle = "#e9d8a6"; g.fillRect(0, 0, cv.width, cv.height);
  g.strokeStyle = "#3d2b1f"; g.lineWidth = 8; g.strokeRect(16, 16, cv.width - 32, cv.height - 32);
  const url = await composeKit(p).catch(() => null);
  const img = url && await new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = url; });
  if (img) { g.imageSmoothingEnabled = false; g.drawImage(img, 50, 50, 240, 264); }
  g.fillStyle = "#3d2b1f";
  g.font = "bold 30px Georgia, serif"; g.fillText("THE LEGEND OF", 320, 90);
  g.font = "bold 54px Georgia, serif"; g.fillText(p.name.toUpperCase().slice(0, 20), 320, 150, 540);
  g.font = "italic 28px Georgia, serif"; if (p.epithet) g.fillText(`“${p.epithet}”`, 320, 192, 540);
  g.font = "bold 30px Georgia, serif"; g.fillText(ending, 320, 240, 540);
  g.font = "24px Georgia, serif";
  g.fillText(`Bounty ฿${st.bounty.toLocaleString()} · Level ${st.level} · ${st.days} days`, 320, 285, 540);
  const lines = [
    `${st.islands} islands visited · ${st.ruled} ruled · crew of ${st.crew}`,
    `${st.defeated} foes defeated · ${st.lost} defeats`,
    st.titles.length ? `Titles: ${st.titles.map((t) => SEAT_TITLES[t]).join(", ")}` : "",
    state.predecessors.length ? `Heir of ${state.predecessors.map((x) => x.name).join(" → ")}` : "",
    vowsKept(state).length ? `Vows kept: ${vowNames(vowsKept(state))}` : "",
  ].filter(Boolean);
  lines.forEach((t, i) => g.fillText(t, 50, 370 + i * 34, 800));
  g.font = "bold 26px Georgia, serif"; g.fillText("Remembered for", 50, 400 + lines.length * 34);
  g.font = "22px Georgia, serif";
  deeds.forEach((d, i) => g.fillText(`Day ${d.day}: ${d.text}`, 50, 440 + lines.length * 34 + i * 34, 800));
  const a = document.createElement("a");
  a.href = cv.toDataURL("image/png");
  a.download = `legend-${p.name.replace(/[^\w-]+/g, "_")}.png`;
  a.click();
}

// The end of a journey (death, or becoming Pirate King): the numbers, the deeds, and who carries on.
export function Epilogue({ state, ending, onInherit, onClose }) {
  const st = runStats(state);
  const heirs = state.gameOver ? heirsOf(state) : [];
  return (
    <div className="op-card op-epilogue" role="region" aria-label="Epilogue">
      <h2>{ending}</h2>
      <p className="op-muted">{state.player.name}{state.player.epithet && ` “${state.player.epithet}”`} · {berries(st.bounty)} · Level {st.level} · {st.days} days</p>
      <ul className="op-epi-stats">
        <li><b className="op-num">{st.islands}</b> islands</li>
        <li><b className="op-num">{st.ruled}</b> ruled</li>
        <li><b className="op-num">{st.crew}</b> crew</li>
        <li><b className="op-num">{st.defeated}</b> foes beaten</li>
        <li><b className="op-num">{st.turns}</b> turns</li>
        <li><b className="op-num">{st.undos}</b> undos</li>
      </ul>
      {topDeeds(state).length > 0 && <><h3>Remembered for</h3><ul className="op-journal">{topDeeds(state).map((d, i) => <li key={i}><b>Day {d.day}</b> {d.text}</li>)}</ul></>}
      <div className="op-row op-wrap">
        <button onClick={() => downloadLegend(state, ending)}>Download Legend Card</button>
        {onClose && <button className="op-primary" onClick={onClose}>Keep Sailing</button>}
      </div>
      {state.gameOver && (heirs.length ? (
        <>
          <h3><Sym name="roger" /> Inherited Will</h3>
          <p className="op-muted"><small>A loyal crewmate can take up your will: they become the captain, and the ship, crew, treasury and territory carry on.</small></p>
          <div className="op-row op-wrap">{heirs.map((m) => (
            <button key={m.name} className="op-primary" onClick={() => onInherit(m.name)}>{m.name} takes the helm <small className="op-num">power {m.power}</small></button>
          ))}</div>
        </>
      ) : <p className="op-muted"><small>No crewmate is loyal enough to carry on. Start a new adventure from the main menu.</small></p>)}
    </div>
  );
}

// Shown once when a save is opened: where you left off.
export function Recap({ state, onClose }) {
  const r = recapOf(state);
  return (
    <div className="op-card op-recap" role="status">
      <div className="op-row-between"><b><Sym name="scroll" /> Previously on your journey…</b><button className="op-mini" aria-label="Close the recap" onClick={onClose}>✕</button></div>
      {r.lines.map((l, i) => <p key={i}>{l}</p>)}
      {r.deeds.length > 0 && <ul className="op-journal">{r.deeds.map((d, i) => <li key={i}>{d}</li>)}</ul>}
      {r.quests.length > 0 && <p className="op-muted"><small>Open quests: {r.quests.join(" · ")}</small></p>}
    </div>
  );
}

export function Checkpoints({ state, setState, onClose }) {
  useEscape(onClose);
  const [list, setList] = useState(() => listCheckpoints(state.slotId));
  const [name, setName] = useState("");
  const [msg, setMsg] = useState("");
  const save = () => {
    try { setList(saveCheckpoint(state, name)); setName(""); setMsg("Checkpoint saved."); } catch (e) { setMsg(e.message.includes("Ironman") ? e.message : "Couldn't save — browser storage is full. Delete an old checkpoint or save."); }
  };
  return (
    <div className="op-modal" role="dialog" aria-modal="true" aria-labelledby="op-cp-title">
      <div className="op-modal-body">
        <div className="op-row-between"><h2 id="op-cp-title">Checkpoints</h2><button onClick={onClose}>Close</button></div>
        <p className="op-muted"><small>Keep up to {MAX_CHECKPOINTS} named copies of this game to come back to (the oldest makes room). Undo only reaches 10 turns back.</small></p>
        <form className="op-row" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <input aria-label="Checkpoint name" autoComplete="off" value={name} maxLength={40} placeholder={`Day ${state.day}`} onChange={(e) => setName(e.target.value)} />
          <button className="op-primary">Save Here</button>
        </form>
        <p className="op-muted" aria-live="polite"><small>{msg}</small></p>
        <ul className="op-slots">{[...list].reverse().map((c) => (
          <li key={c.savedAt} className="op-card">
            <div className="op-row-between"><b>{c.name}</b><span className="op-muted">Day {c.day}</span></div>
            <div className="op-row">
              <button onClick={() => {
                if (!window.confirm(`Go back to “${c.name}”? Everything since then will be gone (unless you save a checkpoint first).`)) return;
                const s = loadCheckpoint(state.slotId, c.savedAt);
                if (s) { setState(s); onClose(); }
              }}>Restore</button>
              <button className="op-danger" onClick={() => { deleteCheckpoint(state.slotId, c.savedAt); setList(listCheckpoints(state.slotId)); }}>Delete</button>
            </div>
          </li>
        ))}</ul>
      </div>
    </div>
  );
}

export function HallOfLegends({ onBack }) {
  const hall = readHall();
  const earned = FEATS.filter((f) => hall.feats[f.id]).length;
  return (
    <div className="op-screen op-hall">
      <div className="op-row-between"><h1>Hall of Legends</h1><button onClick={onBack}>Back</button></div>
      <h3>Feats <span className="op-muted op-num">{earned}/{FEATS.length}</span></h3>
      <p className="op-muted"><small>Feats count across every game. Some unlock new backgrounds and head starts for your next character. Earned while keeping a vow, a feat turns gold.</small></p>
      <ul className="op-feats">{FEATS.map((f) => {
        const got = hall.feats[f.id];
        const kind = got ? (got.gold ? "gold" : "bronze") : "locked";
        return (
          <li key={f.id} className={`op-feat op-feat-${kind}`}>
            <Medal kind={kind} label={got ? (got.gold ? "Gold medal" : "Medal") : "Not yet earned"} />
            <span><b>{f.name}</b><small>{f.desc}</small>{got && <small className="op-muted">{got.by} · Day {got.day}</small>}</span>
          </li>
        );
      })}</ul>
      <h3>Legends</h3>
      {hall.runs.length ? (
        <ul className="op-slots">{hall.runs.map((r) => (
          <li key={r.id} className="op-card">
            <div className="op-row-between"><b>{r.name}{r.epithet && ` “${r.epithet}”`}</b><span className="op-num">{berries(r.bounty)}</span></div>
            <div className="op-muted"><small>{r.ending} · Level {r.level} · {r.islands} islands · {r.defeated} foes beaten · {DIFFICULTIES.find((d) => d.id === r.difficulty)?.label.split(" — ")[0]} · {ERAS.find((e) => e.id === r.era)?.label.split(" — ")[0]}{r.heirOf && ` · heir of ${r.heirOf}`}{r.vows?.length ? ` · vows: ${vowNames(r.vows)}` : ""}</small></div>
          </li>
        ))}</ul>
      ) : <p className="op-muted">No finished journeys yet. Legends are written when a captain dies or becomes Pirate King.</p>}
    </div>
  );
}
