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
