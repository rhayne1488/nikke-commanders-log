// Jolly Roger parts: [id, label]. The flag is drawn from these in art.jsx; the player picks each one.
export const FLAG_PARTS = {
  bg: [["plain", "Plain"], ["stripes", "Stripes"], ["split", "Diagonal split"], ["border", "Border"], ["cross", "Cross"], ["quarters", "Quarters"], ["rays", "Sunburst"], ["waves", "Waves"], ["tattered", "Tattered"]],
  base: [["skull", "Skull"], ["round", "Round skull"], ["long", "Long skull"], ["sun", "Sun"], ["moon", "Crescent moon"], ["heart", "Heart"], ["star", "Star"], ["anchor", "Anchor"], ["flame", "Flame"], ["fish", "Fish"]],
  behind: [["none", "Nothing"], ["bones", "Crossbones"], ["lowbones", "Bones below"], ["swords", "Cutlasses"], ["katanas", "Katanas"], ["axes", "Axes"]],
  eyes: [["round", "Round"], ["angry", "Angry"], ["scar", "Scarred"], ["patch", "Eyepatch"], ["slits", "Slits"], ["stars", "Stars"]],
  mouth: [["teeth", "Teeth"], ["grin", "Grin"], ["fangs", "Fangs"], ["stitched", "Stitched"]],
  hat: [["none", "None"], ["straw", "Straw hat"], ["bandana", "Bandana"], ["tricorn", "Tricorn"], ["horns", "Horns"], ["crown", "Crown"], ["tophat", "Top hat"], ["helmet", "Horned helmet"]],
};
export const FLAG_COLORS = [["#111111", "Black"], ["#f5f5f5", "White"], ["#e8dcc0", "Bone"], ["#6e6e6e", "Grey"], ["#8e1b1b", "Crimson"], ["#c0392b", "Red"], ["#d35400", "Orange"], ["#f2c14e", "Gold"], ["#1e5631", "Green"], ["#2e86c1", "Sky"], ["#1f3a5f", "Navy"], ["#5b2c6f", "Purple"]];
// Bases that are skulls: only these get eyes, a mouth and a hat.
export const SKULLS = new Set(["skull", "round", "long"]);
// Hats painted in the accent colour.
export const TINTED_HATS = new Set(["bandana", "tricorn", "tophat"]);
export const DEFAULT_FLAG = { bg: "plain", bgColor: "#111111", patColor: "#8e1b1b", base: "skull", symbol: "#f5f5f5", eyes: "round", mouth: "teeth", behind: "bones", hat: "none", accent: "#c0392b" };

const COLOR_KEYS = ["bgColor", "patColor", "symbol", "accent"];
// Any flag object → a valid one: unknown parts and colours fall back to the default.
export function cleanFlag(f = {}) {
  const out = { ...DEFAULT_FLAG };
  for (const k of Object.keys(FLAG_PARTS)) if (FLAG_PARTS[k].some(([id]) => id === f?.[k])) out[k] = f[k];
  for (const k of COLOR_KEYS) if (FLAG_COLORS.some(([c]) => c === f?.[k])) out[k] = f[k];
  return out;
}

// The flag a crew had before flags were designed by hand: drawn from its name, so old saves and
// factions without a picture keep a steady look.
export function flagFromSeed(name = "", seed = 0) {
  let h = 2166136261 ^ seed;
  for (const ch of `${name}#${seed}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h >>>= 0;
  const pick = (n, shift) => (h >>> shift) % n;
  return cleanFlag({
    base: ["skull", "round", "long"][pick(3, 0)],
    eyes: ["round", "angry", "scar", "patch"][pick(4, 3)],
    behind: ["bones", "swords", "lowbones"][pick(3, 6)],
    hat: ["none", "straw", "bandana", "tricorn", "horns", "crown"][pick(6, 9)],
  });
}
