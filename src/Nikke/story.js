// Splits a narration into short beats for the visual-novel story view, and finds who appears in each.
// Pure, so it's tested in node.

const MAX_BEAT = 260;

// Paragraphs first; a long paragraph is cut at sentence ends into chunks of about MAX_BEAT characters.
export function splitBeats(text) {
  const out = [];
  for (const para of String(text || "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)) {
    if (para.length <= MAX_BEAT * 1.3) { out.push(para); continue; }
    let cur = "";
    for (const sentence of para.match(/[^.!?…]+(?:[.!?…]+["”’)*_]*|$)\s*/g) || [para]) {
      if (cur && cur.length + sentence.length > MAX_BEAT) { out.push(cur.trim()); cur = ""; }
      cur += sentence;
    }
    if (cur.trim()) out.push(cur.trim());
  }
  return out;
}

// What the story calls people besides their name.
const NICKNAMES = { Marian: "Modernia", Anachiro: "Cinderella" };

// Character names that are also titles or common words (see pattern() in aliases).
const TITLE_WORDS = new Set(["Sugar", "Milk", "Crown", "Mint", "Volume", "Noise", "Signal", "Label", "Novel", "Phantom", "Viper", "Crow", "Jackal", "Velvet", "Blanc", "Noir", "Rouge", "Grave", "Sky", "Bay", "Clay", "Soda", "Cocoa", "Crust", "Flora", "Pepper", "Delta", "Helm", "Mast", "Anchor", "Moran", "Dolla", "Rupee", "Yan"]);

const aliasCache = new Map();
// name → regex, built once per roster: the full name plus the nicknames above.
function aliases(roster) {
  if (aliasCache.has(roster)) return aliasCache.get(roster);
  const names = new Set(roster.map((c) => c.name));
  const list = roster.map((c) => [c.name, [c.name]]);
  for (const [nick, name] of Object.entries(NICKNAMES)) if (names.has(name)) list.push([name, [nick]]);
  const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Names that are also everyday words ("sugar", "the signal") only count when used as a name.
  const pattern = (w) => (TITLE_WORDS.has(w)
    ? String.raw`(?<!\b(?:the|The|a|A|an|An|of|my|My|your|Your|some|Some|no|No|her|Her|his|His)\s)\b${esc(w)}\b(?!\s+of\b)`
    : String.raw`\b${esc(w)}\b`);
  const out = list.map(([name, words]) => [name, new RegExp(words.map(pattern).join("|"))]);
  aliasCache.set(roster, out);
  return out;
}

// Roster characters named in a piece of text, in order of first mention.
export function castIn(text, roster) {
  const found = [];
  for (const [name, re] of aliases(roster)) {
    const m = re.exec(text);
    if (m && !found.some((f) => f.name === name)) found.push({ name, at: m.index });
  }
  return found.sort((a, b) => a.at - b.at).map((f) => f.name);
}

