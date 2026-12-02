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

// What the story calls people besides their full name.
const NICKNAMES = {
  Whitebeard: "Edward Newgate", "Big Mom": "Charlotte Linlin", Blackbeard: "Marshall D. Teach", Teach: "Marshall D. Teach",
  Aokiji: "Kuzan", Akainu: "Sakazuki", Kizaru: "Borsalino", Fujitora: "Issho", Ryokugyu: "Aramaki", Doffy: "Donquixote Doflamingo",
  "Straw Hat": "Monkey D. Luffy", Mihawk: "Dracule Mihawk", Ace: "Portgas D. Ace", Law: "Trafalgar D. Water Law",
};

// Character names that are also titles or common words (see pattern() in aliases).
const TITLE_WORDS = new Set(["Dragon", "Queen", "King", "Jack", "Law", "Ace", "Sugar", "Carrot", "Koala", "Pudding", "Smoothie",
  "Kong", "Brook", "Vista", "Viola", "Cracker", "Mars", "Saturn", "Peter", "Loki", "Monet", "Emet", "Buggy", "Franky"]);

const aliasCache = new Map();
// name → regex list, built once per roster: the full name, plus the given name (last word) when it's
// distinctive (4+ letters and not shared by two people), plus the nicknames above.
function aliases(roster) {
  if (aliasCache.has(roster)) return aliasCache.get(roster);
  const count = new Map();
  const last = (n) => n.replace(/\s*\(.*\)/, "").split(" ").pop();
  for (const c of roster) count.set(last(c.name), (count.get(last(c.name)) || 0) + 1);
  const names = new Set(roster.map((c) => c.name));
  const list = roster.map((c) => {
    const words = [c.name.replace(/\s*\(.*\)/, "")];
    const l = last(c.name);
    if (l.length >= 4 && count.get(l) === 1) words.push(l);
    return [c.name, words];
  });
  for (const [nick, name] of Object.entries(NICKNAMES)) if (names.has(name)) list.push([name, [nick]]);
  const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Names that are also titles or everyday words only count when used as a name: not after
  // "the/a/Celestial/Pirate/..." ("Celestial Dragon", "the Queen") and not before "of"
  // ("Queen of the Underworld" is Stussy's title, not the Beasts Pirates' Queen).
  const pattern = (w) => (TITLE_WORDS.has(w)
    ? String.raw`(?<!\b(?:the|The|a|A|an|An|Celestial|Heavenly|Pirate|Sea|Sky|Fleet|Admiral|Snake|Fire|Dark|Red|Black|White|Golden|Gold|Old|Young|My|my|Your|your)\s)\b${esc(w)}\b(?!\s+of\b)`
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

// Who speaks in person: named in the sentence just before or just after a spoken line ("Tashigi glares.
// “Never.”" / "“Never,” Tashigi says."). Names inside the quotes are only talked about, and a paragraph
// about a Den Den Mushi call doesn't count.
const CALL = /den[ -]?den|mushi|snail|transponder|puru|gotcha|over the line|on the line/i;
export function speakersIn(text, roster) {
  const out = new Set();
  const sentences = (t) => t.split(/(?<=[.!?…])\s+/).map((x) => x.trim()).filter((x) => x && !/^[.!?…*_]+$/.test(x));
  for (const para of String(text || "").split(/\n\s*\n/)) {
    if (CALL.test(para)) continue;
    const parts = para.split(/("[^"]*"|“[^”]*”)/); // odd entries are the spoken lines
    for (let i = 1; i < parts.length; i += 2) {
      const near = `${sentences(parts[i - 1]).at(-1) || ""} ${sentences(parts[i + 1] || "")[0] || ""}`;
      for (const n of castIn(near, roster)) out.add(n);
    }
  }
  return [...out];
}

