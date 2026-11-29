// Quotes bare object keys the way JavaScript allows but JSON doesn't (`notoriety: 1` → `"notoriety": 1`).
// String-aware: text inside "..." is never touched, so narration like "Note: …" stays intact.
export function quoteBareKeys(text) {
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
    if ((lastSignificant === "{" || lastSignificant === ",") && /[A-Za-z_$]/.test(ch)) {
      const m = /^([A-Za-z_$][\w$]*)(\s*:)/.exec(text.slice(i));
      if (m) {
        out += `"${m[1]}"${m[2]}`;
        i += m[0].length - 1;
        lastSignificant = ":";
        continue;
      }
    }
    out += ch;
    if (!/\s/.test(ch)) lastSignificant = ch;
  }
  return out;
}
