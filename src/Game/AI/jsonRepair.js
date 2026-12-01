// Fixes the JavaScript-isms models put in JSON: bare keys (`notoriety: 1` → `"notoriety": 1`) and
// thousands separators in numbers (`-50,000` → `-50000`), and stray `*` bullets. String-aware: text inside "..." is never
// touched, so narration like "Note: 1,000 men" stays intact.
export function repairLooseJson(text) {
  let out = "";
  let inString = false;
  let escaped = false;
  let lastSignificant = "";
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      out += ch;
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') { inString = false; lastSignificant = '"'; }
      continue;
    }
    if (ch === '"') { inString = true; out += ch; continue; }
    if (ch === "*" || ch === "•") continue; // stray markdown bullets; never valid JSON outside strings
    if ((lastSignificant === "{" || lastSignificant === ",") && /[A-Za-z_$]/.test(ch)) {
      const m = /^([A-Za-z_$][\w$]*)(\s*:)/.exec(text.slice(i));
      if (m) {
        out += `"${m[1]}"${m[2]}`;
        i += m[0].length - 1;
        lastSignificant = ":";
        continue;
      }
    }
    // Only right after a key's colon: in an array, [1,234] is two valid numbers.
    if (lastSignificant === ":" && /[-\d]/.test(ch)) {
      const m = /^-?\d{1,3}(?:,\d{3})+(?=\s*[,}\]])/.exec(text.slice(i));
      if (m) {
        out += m[0].replace(/,/g, "");
        i += m[0].length - 1;
        lastSignificant = "0";
        continue;
      }
    }
    out += ch;
    if (!/\s/.test(ch)) lastSignificant = ch;
  }
  return out;
}

// A reply cut off by the token limit (or broken late on) never closes its
// object. Close it at the end, else at each earlier comma outside strings,
// dropping the broken tail, so the turn keeps every field that came through.
export const salvageCutJson = (text, parse) => {
  const start = text.indexOf("{");
  if (start === -1) return null;
  const stack = [];
  const cuts = [];
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
    } else if (ch === '"') inString = true;
    else if (ch === "{") stack.push("}");
    else if (ch === "[") stack.push("]");
    else if (ch === "}" || ch === "]") stack.pop();
    else if (ch === "," && stack.length) cuts.push(text.slice(start, i) + [...stack].reverse().join(""));
  }
  if (!stack.length) return null;
  const attempts = [text.slice(start).replace(/\\$/, "") + (inString ? '"' : "") + [...stack].reverse().join(""), ...cuts.reverse()];
  for (const attempt of attempts.slice(0, 80)) {
    const parsed = parse(attempt);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
  }
  return null;
};
