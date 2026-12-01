// Original, code-drawn pixel portraits (head and shoulders, 40×44) for characters with a sprite recipe.
// They read the same recipe as the chibi sprite (hair, colors, hat, extras), drawn bigger with real
// eyes, brows, mouth and collar. Back hair is drawn before the face, front hair and hats after; then
// silhouette shading and an automatic outline. No images are stored or copied.
import { RECIPES, playerRecipe } from "./sprites.js";

export const PORTRAIT_W = 40;
export const PORTRAIT_H = 44;
const INK = "#1a1a1a";
const SKIN = "#f6c9a0";
const K = "#1a1a1a";
const W = "#f7f5ef";

// Women among the sprite recipes (for lashes and a softer mouth).
const WOMEN = new Set(["Nami", "Nico Robin", "Charlotte Linlin", "Boa Hancock", "Uta", "Nojiko", "Bell-mère", "Kaya", "Dr. Kureha",
  "Conis", "Kalifa", "Shirahoshi", "Rebecca", "Viola", "Monet", "Koala", "Charlotte Pudding", "Charlotte Smoothie", "Baby 5", "Kozuki Hiyori",
  "Ulti", "Black Maria", "Tsuru", "Hina", "Marguerite", "Boa Sandersonia", "Boa Marigold", "Stussy", "Kikunojo", "Belo Betty", "Sugar", "Makino",
  "Alvida", "Nico Olvia", "Miss Valentine", "Miss Goldenweek", "Lilith", "S-Snake", "Vinsmoke Reiju", "Otohime", "Tama", "Hibari", "Catarina Devon",
  "Wanda", "Charlotte Brûlée", "Charlotte Chiffon", "Kujaku", "York", "Saint Manmayer Gunko", "Jewelry Bonney", "Yamato", "Perona", "Carrot",
  "Tashigi", "Nefertari Vivi"]);

const blank = () => Array.from({ length: PORTRAIT_H }, () => Array(PORTRAIT_W).fill(null));
const put = (g, x, y, c) => { if (c && x >= 0 && x < PORTRAIT_W && y >= 0 && y < PORTRAIT_H) g[y][x] = c; };
const fill = (g, x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(g, x, y, c); };
const mx = (x) => PORTRAIT_W - 1 - x;
const mirror = (g, x, y, c) => { put(g, x, y, c); put(g, mx(x), y, c); };
const mfill = (g, x0, y0, x1, y1, c) => { fill(g, x0, y0, x1, y1, c); fill(g, mx(x1), y0, mx(x0), y1, c); };
// A horizontal span centered on the face (half-width hw).
const span = (g, y, hw, c) => fill(g, 20 - hw, y, 19 + hw, y, c);
export const tint = (hex, f) => "#" + [16, 8, 0].map((b) => (parseInt(hex.slice(1), 16) >> b) & 255)
  .map((v) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f).toString(16).padStart(2, "0")).join("");

// Face half-widths by row (rows 7..31): a rounded anime head with a soft chin.
const FACE = { 7: 6, 8: 8, 9: 9, 10: 10, 26: 9, 27: 9, 28: 8, 29: 7, 30: 5, 31: 3 };
const faceHW = (y) => FACE[y] ?? (y > 10 && y < 26 ? 10 : 0);

// ── Hair: back layer (behind face and body) and front layer (over the forehead) ──
function cap(g, c) { for (const [y, hw] of [[3, 5], [4, 7], [5, 9], [6, 10], [7, 11], [8, 11], [9, 12], [10, 12], [11, 12], [12, 12]]) span(g, y, hw, c); }
// One pointed lock of hair hanging from the hairline: w wide at the top, narrowing to a tip after len
// rows, leaning sideways by lean pixels. A darker pixel at its left edge separates it from the next.
function lock(g, x0, w, len, c, lean = 0) {
  for (let k = 0; k <= len; k++) {
    const shrink = Math.floor((k / len) * (w / 2));
    const off = Math.round((lean * k) / len);
    fill(g, x0 + shrink + off, 12 + k, x0 + w - 1 - shrink + off, 12 + k, c);
  }
  for (let k = 1; k <= Math.min(3, len - 1); k++) put(g, x0 + Math.round((lean * k) / len) + Math.floor((k / len) * (w / 2)), 12 + k, tint(c, -0.28));
}
// Fringe styles: [x, width, length, lean] per lock. "part" leaves the forehead open in the middle.
const LOCKS = {
  short: [[9, 5, 6, -1], [13, 5, 5, -1], [17, 6, 4, 0], [22, 5, 5, 1], [26, 5, 6, 1]],
  messy: [[8, 5, 6, -2], [12, 5, 6, -1], [16, 5, 4, 1], [20, 5, 6, 0], [24, 5, 5, 2], [27, 4, 6, 2]],
  part: [[9, 5, 8, -1], [13, 5, 4, -1], [22, 5, 4, 1], [26, 5, 8, 1]],
  light: [[10, 5, 3, 0], [15, 5, 4, 0], [20, 5, 4, 0], [25, 5, 3, 0]],
  curly: [[9, 4, 5, -1], [12, 4, 7, 0], [16, 4, 5, 1], [20, 4, 7, -1], [24, 4, 5, 0], [27, 4, 6, 1]],
};
function bangs(g, c, kind = "short") {
  fill(g, 9, 11, 30, 12, c); // hairline
  for (const [x, w, len, lean] of LOCKS[kind]) lock(g, x, w, len, c, lean);
  mfill(g, 8, 12, 10, 18, c); mfill(g, 8, 19, 9, 22, c); // tapered locks in front of the ears
}
const BACK = {
  long(g, c) { mfill(g, 6, 10, 10, 43, c); fill(g, 8, 8, 31, 16, c); },
  huge(g, c) { for (let y = 0; y < 34; y++) { const hw = Math.round(19 - Math.abs(y - 13) * 0.35); span(g, y, Math.max(hw, 12), c); } },
  ponytail(g, c) { fill(g, 30, 6, 35, 34, c); fill(g, 34, 10, 37, 28, c); },
  twin(g, c) { mfill(g, 1, 12, 8, 40, c); mfill(g, 3, 8, 9, 14, c); },
  curly(g, c) { mfill(g, 6, 8, 10, 26, c); },
  twotone(g, c, c2) { fill(g, 6, 10, 10, 43, c); fill(g, 8, 8, 19, 16, c); fill(g, 29, 10, 33, 43, c2); fill(g, 20, 8, 31, 16, c2); },
  afro(g, c) { for (let y = 0; y < 22; y++) { const d = Math.abs(y - 9); span(g, y, Math.round(Math.sqrt(Math.max(0, 15 * 15 - d * d * 1.6))), c); } },
  mask(g) { mfill(g, 5, 14, 9, 43, "#f3d34a"); },
};
const FRONT = {
  short(g, c) { cap(g, c); bangs(g, c); },
  messy(g, c) { cap(g, c); bangs(g, c, "messy"); for (const [x, y] of [[11, 2], [15, 1], [20, 0], [25, 1], [29, 3]]) { fill(g, x, y, x + 1, y + 3, c); } mfill(g, 7, 9, 8, 14, c); },
  spiky(g, c) { cap(g, c); bangs(g, c); for (const x of [9, 13, 17, 21, 25, 29]) for (let k = 0; k < 4; k++) fill(g, x + k % 2, k, x + 2 - k % 2, k, c); },
  flame(g, c) { cap(g, c); bangs(g, c, "light"); for (const x of [8, 12, 16, 20, 24, 28]) fill(g, x, 0, x + 2, 4, c); },
  flat(g, c) { for (const [y, hw] of [[4, 8], [5, 10], [6, 11], [7, 11], [8, 11], [9, 11], [10, 11], [11, 11], [12, 11]]) span(g, y, hw, c); mfill(g, 9, 12, 10, 18, c); },
  slick(g, c) { for (const [y, hw] of [[5, 8], [6, 10], [7, 11], [8, 11], [9, 11], [10, 11], [11, 10]]) span(g, y, hw, c); mfill(g, 9, 11, 10, 17, c); for (const x of [13, 18, 23]) put(g, x, 8, tint(c, 0.3)); },
  long(g, c, c2, fem) { cap(g, c); bangs(g, c, fem ? "part" : "short"); mfill(g, 7, 12, 10, 34, c); },
  huge(g, c) { cap(g, c); bangs(g, c, "light"); },
  ponytail(g, c, c2, fem) { cap(g, c); bangs(g, c, fem ? "part" : "short"); },
  twin(g, c) { cap(g, c); bangs(g, c, "short"); mfill(g, 6, 10, 9, 13, tint(c, -0.2)); },
  curly(g, c) { cap(g, c); bangs(g, c, "curly"); for (const x of [8, 12, 16, 20, 24, 28]) fill(g, x, 2, x + 2, 4, c); },
  afro(g, c) { bangs(g, c, "light"); },
  side(g, c) { cap(g, c); bangs(g, c, "light"); for (let y = 12; y <= 25; y++) fill(g, 8, y, 21 - Math.max(0, y - 19) * 2, y, c); for (const y of [14, 18, 22]) fill(g, 11, y, 16, y, tint(c, -0.25)); },
  mohawk(g, c) { fill(g, 16, 0, 23, 12, c); fill(g, 17, 0, 22, 1, tint(c, 0.25)); },
  topknot(g, c) { FRONT.slick(g, c); fill(g, 17, 0, 22, 5, c); fill(g, 18, 5, 21, 6, "#c0392b"); },
  tuft(g, c) { FRONT.slick(g, c); for (let y = 0; y < 7; y++) span(g, y, 2 + Math.floor(y / 2), c); },
  twotone(g, c, c2) { cap(g, c); bangs(g, c, "part"); for (let y = 0; y < 30; y++) for (let x = 20; x < 34; x++) if (g[y][x] === c) g[y][x] = c2; mfill(g, 7, 12, 10, 34, c); fill(g, 29, 12, 32, 34, c2); },
  mask(g) { fill(g, 9, 4, 30, 31, W); for (const x of [12, 16, 20, 24, 28]) fill(g, x, 4, x + 1, 31, "#3a6ea5"); fill(g, 11, 18, 28, 24, INK); for (const x of [13, 17, 21, 25]) fill(g, x, 21, x + 1, 22, W); },
};

// ── Hats (after hair) ──
const HAT = {
  straw(g) { for (const [y, hw] of [[2, 6], [3, 8], [4, 9], [5, 9], [6, 9], [7, 9]]) span(g, y, hw, "#f2d16b"); fill(g, 11, 7, 28, 8, "#d62828"); span(g, 9, 17, "#f2d16b"); span(g, 10, 18, "#e0bc55"); },
  cowboy(g) { for (const [y, hw] of [[1, 6], [2, 8], [3, 8], [4, 9], [5, 9], [6, 9], [7, 9]]) span(g, y, hw, "#f08a24"); span(g, 8, 16, "#f08a24"); mirror(g, 3, 7, "#f08a24"); put(g, 14, 4, "#d62828"); put(g, 25, 4, "#2a9d8f"); put(g, 19, 3, "#f2f2f2"); put(g, 20, 3, "#f2f2f2"); },
  tophat(g, c = "#2b2b3a", band = "#5b3a1a", goggles = false) { fill(g, 12, 0, 27, 8, c); fill(g, 12, 6, 27, 7, band); span(g, 9, 14, c); if (goggles) for (const x of [13, 22]) { fill(g, x, 4, x + 4, 7, "#d4a017"); fill(g, x + 1, 5, x + 3, 6, "#7ec8f0"); } },
  bandana(g, c = "#c0392b") { cap(g, c); fill(g, 31, 10, 34, 13, c); fill(g, 33, 13, 35, 16, c); for (const x of [12, 18, 24]) put(g, x, 7, tint(c, 0.4)); },
  beret(g, c = "#2a9d8f") { for (const [y, hw] of [[2, 8], [3, 11], [4, 12], [5, 13], [6, 13], [7, 12], [8, 10]]) fill(g, 18 - hw, y, 20 + hw, y, c); fill(g, 19, 0, 20, 1, c); },
  marine(g) { cap(g, "#f2f2f2"); fill(g, 9, 11, 26, 12, "#2b4a8b"); fill(g, 18, 5, 21, 8, "#2b4a8b"); put(g, 19, 9, "#2b4a8b"); },
  horns(g) { for (const [x, y] of [[10, 9], [9, 8], [8, 7], [8, 6], [7, 5], [7, 4], [7, 3], [8, 2], [9, 1], [11, 9], [10, 8], [9, 7], [9, 6], [8, 5], [8, 4]]) mirror(g, x, y, "#e8e2c8"); },
  bunny(g, c = "#f2f2f2") { mfill(g, 11, 0, 14, 9, c); mfill(g, 12, 1, 13, 7, "#f19ec2"); },
  crown(g) { fill(g, 13, 3, 26, 6, "#d4a017"); for (const x of [13, 17, 22, 26]) fill(g, x, 0, x, 2, "#d4a017"); fill(g, 18, 4, 21, 5, "#d62828"); },
  tricorne(g, c = "#c0392b") { for (const [y, hw] of [[1, 7], [2, 9], [3, 10], [4, 11], [5, 11], [6, 11], [7, 11]]) span(g, y, hw, c); span(g, 8, 17, c); mirror(g, 3, 7, c); mirror(g, 2, 6, c); fill(g, 18, 3, 21, 5, W); fill(g, 18, 6, 21, 6, INK); },
  bicorne(g) { span(g, 1, 12, "#24222e"); for (let y = 2; y <= 7; y++) span(g, y, 19, "#24222e"); span(g, 7, 19, "#d4a017"); fill(g, 17, 2, 22, 5, W); fill(g, 18, 4, 19, 4, INK); fill(g, 21, 4, 22, 4, INK); },
  gothic(g) { fill(g, 15, 0, 28, 7, "#24222e"); fill(g, 15, 5, 28, 6, "#c0392b"); fill(g, 10, 8, 33, 9, "#24222e"); },
  plumed(g) { for (let y = 1; y <= 6; y++) span(g, y, 9, "#24222e"); fill(g, 11, 5, 28, 6, "#7a1f2a"); span(g, 7, 18, "#24222e"); span(g, 8, 19, "#24222e"); for (const [x, y] of [[26, 0], [28, 0], [30, 1], [32, 2], [33, 3], [34, 4]]) fill(g, x, y, x + 1, y, W); },
  fluffy(g) { for (const [y, hw] of [[1, 8], [2, 11], [3, 12], [4, 13], [5, 13], [6, 13], [7, 13], [8, 13], [9, 13]]) span(g, y, hw, W); span(g, 10, 13, "#8b5a2b"); for (const [x, y] of [[10, 3], [15, 2], [22, 4], [28, 3], [13, 7], [26, 8], [19, 6]]) fill(g, x, y, x + 1, y + 1, "#8b5a2b"); },
  ears(g, c = "#3a2a1a") { cap(g, c); mfill(g, 6, 0, 11, 5, c); mfill(g, 8, 2, 9, 4, tint(c, 0.35)); },
  beanie(g) { for (const [y, hw] of [[1, 7], [2, 10], [3, 11], [4, 12], [5, 12], [6, 12], [7, 12], [8, 12], [9, 12], [10, 12], [11, 12]]) span(g, y, hw, "#24222e"); for (const x of [12, 22]) { fill(g, x, 5, x + 5, 9, "#d4a017"); fill(g, x + 1, 6, x + 4, 8, "#3fb8c8"); } },
  goggles(g) { fill(g, 8, 12, 31, 13, "#d4a017"); for (const x of [11, 22]) { fill(g, x, 10, x + 6, 15, "#d4a017"); fill(g, x + 1, 11, x + 5, 14, "#3a6ea5"); } },
  chopper(g) { fill(g, 11, 0, 28, 8, "#f19ec2"); span(g, 9, 14, "#f19ec2"); for (let i = 0; i < 5; i++) { put(g, 17 + i, 2 + i, W); put(g, 22 - i, 2 + i, W); } mfill(g, 3, 0, 4, 6, "#8b5a2b"); mfill(g, 1, 2, 3, 3, "#8b5a2b"); },
  helmet(g) { fill(g, 9, 3, 30, 31, "#2b2b3a"); },
};

// ── Face details (after hair/hats) ──
const EXTRA = {
  scar(g) { fill(g, 12, 25, 15, 25, "#9a3a2a"); for (const x of [12, 14]) put(g, x, 24, "#9a3a2a"); },
  scar3(g) { for (const [x0] of [[12], [14], [16]]) for (let y = 15; y <= 26; y++) put(g, x0 + Math.floor((y - 15) / 6), y, "#9a3a2a"); },
  closedLeft(g) { for (let y = 14; y <= 27; y++) put(g, 14, y, "#9a3a2a"); },
  shades(g, c = INK) { fill(g, 11, 19, 17, 22, c); fill(g, 22, 19, 28, 22, c); fill(g, 18, 20, 21, 20, c); put(g, 12, 20, tint(c, 0.5)); put(g, 23, 20, tint(c, 0.5)); },
  glasses(g, c = "#8b5a2b") { for (const x of [11, 22]) { fill(g, x, 18, x + 6, 18, c); fill(g, x, 23, x + 6, 23, c); fill(g, x, 18, x, 23, c); fill(g, x + 6, 18, x + 6, 23, c); } fill(g, 18, 20, 21, 20, c); },
  // Sideburns into a jaw beard that thickens at the chin, with a mustache; textured, mouth left open.
  beard(g, c = INK) {
    const dark = tint(c, c === INK ? 0.18 : -0.22);
    for (let y = 19; y <= 26; y++) mfill(g, 10, y, y > 22 ? 12 : 11, y, c);
    for (let y = 26; y <= 34; y++) {
      const hw = Math.max(faceHW(y), y > 31 ? 4 - (y - 32) : 0);
      for (let x = 20 - hw; x <= 19 + hw; x++) if (x < 20 - hw + 3 || x > 19 + hw - 3 || y >= 29) put(g, x, y, (x * 3 + y) % 5 === 0 ? dark : c);
    }
    fill(g, 15, 26, 24, 26, c); mirror(g, 14, 27, c);
  },
  // A crescent mustache whose tips sweep up and out (Whitebeard, Roger).
  mustache(g, c = "#f2f2f2") { for (const [x, y] of [[19, 26], [18, 26], [17, 26], [16, 25], [15, 25], [14, 24], [13, 23], [12, 22], [11, 21]]) { mirror(g, x, y, c); mirror(g, x, y + 1, c); } },
  goatee(g) { fill(g, 18, 30, 21, 33, INK); put(g, 19, 34, INK); put(g, 20, 34, INK); fill(g, 16, 26, 23, 26, INK); },
  smoke(g) { fill(g, 22, 28, 27, 28, W); put(g, 28, 28, "#f08a24"); put(g, 29, 26, "#c9ccd1"); put(g, 30, 24, "#c9ccd1"); },
  earrings(g) { mfill(g, 8, 24, 8, 27, "#d4a017"); },
  freckles(g) { for (const x of [12, 14, 25, 27]) put(g, x, 25, "#b5523b"); },
  lips(g) { fill(g, 17, 28, 22, 29, "#d62828"); },
  bignose(g) { fill(g, 17, 22, 22, 26, "#e63946"); put(g, 18, 23, "#ff9aa2"); },
  nose(g, c) { fill(g, 19, 23, 34, 25, c); put(g, 35, 24, c); },
  stitch(g) { fill(g, 9, 24, 30, 24, "#c08060"); for (const x of [11, 15, 19, 23, 27]) put(g, x, 23, "#c08060"); },
  scarf(g, c) { for (let y = 26; y <= 35; y++) span(g, y, y < 30 ? 10 : 11, c); fill(g, 30, 34, 33, 43, c); },
  stitchmask(g) { for (let y = 26; y <= 31; y++) span(g, y, faceHW(y), "#ecebe6"); fill(g, 14, 28, 25, 28, "#3a3a4e"); for (const x of [14, 17, 20, 23, 25]) { put(g, x, 27, "#3a3a4e"); put(g, x, 29, "#3a3a4e"); } },
  sleepmask(g) { fill(g, 9, 13, 30, 16, W); fill(g, 12, 14, 15, 15, "#3a6ea5"); fill(g, 24, 14, 27, 15, "#3a6ea5"); },
  blind(g) { for (let i = 0; i < 6; i++) { put(g, 11 + i, 17 + i, "#9a3a2a"); put(g, 16 - i, 17 + i, "#9a3a2a"); put(g, 23 + i, 17 + i, "#9a3a2a"); put(g, 28 - i, 17 + i, "#9a3a2a"); } },
  fangs(g) { put(g, 17, 29, W); put(g, 22, 29, W); },
  saw(g) { fill(g, 19, 23, 37, 25, "#9aa6b0"); for (let x = 21; x <= 37; x += 2) put(g, x, 26, W); },
  tattoo(g) { for (let y = 15; y <= 30; y++) put(g, 11 + (y % 3 === 0 ? 1 : 0), y, "#c0392b"); fill(g, 11, 24, 15, 24, "#c0392b"); },
  thirdEye(g) { fill(g, 18, 14, 21, 16, W); fill(g, 19, 14, 20, 16, "#7a3aa8"); },
  tiara(g) { fill(g, 12, 6, 27, 7, "#d4a017"); fill(g, 18, 3, 21, 5, "#d4a017"); fill(g, 19, 4, 20, 4, "#7ec8f0"); },
  hairpin(g, c = "#d62828") { fill(g, 27, 6, 30, 9, c); put(g, 28, 7, W); },
  pipe(g) { fill(g, 22, 28, 30, 29, "#5b3a1a"); fill(g, 30, 25, 32, 29, "#5b3a1a"); put(g, 31, 24, "#f08a24"); },
  headphones(g, c) { mfill(g, 5, 16, 8, 26, c); fill(g, 8, 4, 31, 5, c); },
  antennae(g) { mfill(g, 13, 0, 13, 4, W); mfill(g, 12, 0, 14, 1, W); },
  wings(g, c = W) { for (let y = 30; y <= 43; y++) { mfill(g, 0, y, 4 - Math.floor((y - 30) / 4), y, c); } },
  fur(g, c) { for (let x = 3; x <= 36; x++) fill(g, x, 34 - (x % 3 === 0 ? 1 : 0), x, 38, c); },
  epaulets(g, c = "#d4a017") { mfill(g, 3, 36, 10, 38, c); for (const x of [4, 6, 8, 10]) mirror(g, x, 39, c); },
  beads(g) { for (let x = 11; x <= 28; x += 3) fill(g, x, 37, x + 1, 38, "#d62828"); },
  cravat(g) { fill(g, 17, 34, 22, 41, W); fill(g, 16, 36, 23, 38, W); },
  apron(g) { fill(g, 14, 37, 25, 43, W); mfill(g, 13, 35, 14, 37, W); },
  pigeon(g) { fill(g, 31, 30, 36, 34, W); put(g, 36, 31, "#f08a24"); put(g, 33, 31, INK); },
  drums(g) { for (const [x, y] of [[1, 18], [0, 26], [1, 34], [2, 41]]) { mfill(g, x, y, x + 2, y + 2, "#f08a24"); } },
  paws(g) {}, bible(g) {}, club(g) {}, swords(g) { fill(g, 33, 30, 34, 43, INK); fill(g, 32, 31, 35, 32, "#d4a017"); }, sword(g) { fill(g, 34, 28, 35, 43, "#c9ccd1"); fill(g, 32, 33, 37, 34, "#d4a017"); },
  staff() {}, jitte() {}, rose(g) { fill(g, 27, 38, 29, 40, "#d62828"); put(g, 28, 41, "#2f8f3a"); }, bigsword() {}, justice() {}, tattooArm() {},
  lemons(g) { for (const [x, y] of [[12, 39], [26, 40], [19, 42]]) fill(g, x, y, x + 1, y + 1, "#f2d16b"); },
  parasol() {}, leaf(g) { fill(g, 9, 4, 12, 6, "#2f8f3a"); },
};

// ── Body: neck, shoulders and collar details ──
function body(g, r, skin) {
  fill(g, 16, 29, 23, 35, skin); fill(g, 16, 32, 23, 33, tint(skin, -0.15));
  for (let y = 35; y < PORTRAIT_H; y++) { const hw = y === 35 ? 8 : y === 36 ? 13 : 16; span(g, y, hw, r.top); }
  if (r.open) for (let y = 35; y < PORTRAIT_H; y++) span(g, y, Math.min(6, 2 + Math.floor((y - 35) / 2)), skin);
  for (const d of r.details || []) {
    const [name, a, b] = [].concat(d);
    if (name === "vneck") for (let y = 35; y <= 40; y++) span(g, y, Math.max(0, 4 - Math.floor((y - 35) / 1.5)), a);
    else if (name === "suit") { for (let y = 35; y < PORTRAIT_H; y++) span(g, y, Math.max(1, 5 - Math.floor((y - 35) / 2)), a); if (b) fill(g, 19, 36, 20, 43, b); for (let y = 35; y < 41; y++) mirror(g, 20 - Math.max(1, 5 - Math.floor((y - 35) / 2)) - 1, y, tint(r.top, -0.3)); }
    else if (name === "kimono") { for (let y = 35; y < PORTRAIT_H; y++) { const k = Math.max(0, 6 - (y - 35)); span(g, y, k, a); mirror(g, 20 - k - 1, y, b); } }
    else if (name === "collar") { mfill(g, 13, 35, 17, 36, a); mirror(g, 16, 37, a); }
    else if (name === "buttons") for (const y of [38, 41]) fill(g, 19, y, 20, y, a || "#d4a017");
    else if (name === "dots") for (const [x, y] of [[9, 38], [14, 41], [25, 39], [30, 42], [6, 42], [21, 43]]) fill(g, x, y, x + 1, y, a);
    else if (name === "flowers") for (const [x, y] of [[8, 38], [27, 37], [13, 42], [31, 41]]) { fill(g, x, y, x + 1, y + 1, a); put(g, x + 2, y, b); }
    else if (name === "stripes") for (const y of [38, 41]) span(g, y, 16, a);
    else if (name === "straps") mfill(g, 12, 35, 14, 43, a);
    else if (name === "bikini") { for (let y = 35; y < PORTRAIT_H; y++) span(g, y, y === 35 ? 8 : y === 36 ? 13 : 16, skin); mfill(g, 11, 39, 18, 43, a); }
    else if (name === "necklace") for (let x = 13; x <= 26; x++) put(g, x, 36 + (x > 16 && x < 23 ? 1 : 0), a);
    else if (name === "emblem") { fill(g, 17, 38, 22, 41, a); fill(g, 18, 39, 18, 39, r.top); fill(g, 21, 39, 21, 39, r.top); }
    else if (name === "cross") { fill(g, 19, 36, 20, 43, a); fill(g, 17, 38, 22, 39, a); }
    else if (name === "music") { fill(g, 9, 39, 10, 41, a); fill(g, 28, 38, 29, 40, a); }
  }
  if (r.coat) { mfill(g, 3, 36, 9, 43, r.coat); mfill(g, 9, 35, 11, 36, r.coat); if (r.coatInner) mfill(g, 10, 38, 10, 43, r.coatInner); }
}

// Eye colors where the art makes them clear; everyone else gets dark brown.
const EYES = {
  "Monkey D. Luffy": "#2a1a10", "Roronoa Zoro": "#4a4a4a", Nami: "#8a5a2a", "Vinsmoke Sanji": "#3a6ea5", "Nico Robin": "#2f5f9a",
  Franky: "#2a4a8a", "Trafalgar D. Water Law": "#6a7a7a", "Boa Hancock": "#2b3a67", Yamato: "#e08a2a", "Vinsmoke Reiju": "#3a6ea5",
  Shirahoshi: "#3a6ea5", "Charlotte Pudding": "#8a5a2a", "Nefertari Vivi": "#6a4a2a", Rebecca: "#8a5a2a", Tashigi: "#6a4a2a",
  Nojiko: "#8a5a2a", Kaya: "#8a5a2a", Conis: "#3a6ea5", Monet: "#3b7d4a", "Jewelry Bonney": "#8a4a8a", "Kozuki Hiyori": "#2a3a5a",
  Carrot: "#8a5a2a", Ulti: "#3fa7d6", Stussy: "#7a3aa8", Kalifa: "#5a6a9a", Lilith: "#6a3a8a", "Eustass Kid": "#c0392b",
};
// Resting faces: grinners grin, the smug smirk, the stern scowl. Everyone else starts neutral.
const GRIN = new Set(["Monkey D. Luffy", "Donquixote Doflamingo", "Marshall D. Teach", "Buggy", "Franky", "Bartolomeo", "Enel", "Charlotte Linlin", "Portgas D. Ace", "Jewelry Bonney"]);
const SMUG = new Set(["Roronoa Zoro", "Trafalgar D. Water Law", "Dracule Mihawk", "Crocodile", "Boa Hancock", "Rob Lucci", "Eustass Kid", "Stussy", "Kalifa", "Shanks", "Charlotte Smoothie", "Perona"]);
const STERN = new Set(["Kaido", "Sakazuki", "Arlong", "Sengoku", "Smoker", "Monkey D. Dragon", "Charlotte Katakuri", "Saint Manmayer Gunko", "Edward Newgate"]);
export const MOODS = ["neutral", "happy", "angry", "sad", "surprised"];

// Skin, ears, brows (under the fringe), nose, blush and cheek shadow.
function face(g, r, skin, fem, mood, quirk) {
  for (let y = 7; y <= 31; y++) span(g, y, faceHW(y), skin);
  mfill(g, 8, 17, 9, 23, skin); mirror(g, 9, 19, tint(skin, -0.2)); mirror(g, 9, 20, tint(skin, -0.2)); // ears
  const hairC = [].concat(r.hair || [])[1] || K;
  const brow = ["#f7f5ef", "#f2f2f2", "#e9e9e9"].includes(hairC) ? "#8a8a8a" : tint(hairC, -0.25);
  const slant = mood === "angry" || (mood === "neutral" && quirk === "stern") ? 1 : mood === "sad" ? -1 : 0;
  const lift = mood === "surprised" ? 2 : mood === "happy" ? 1 : 0;
  for (const [x0, flip] of [[12, false], [22, true]]) {
    for (let i = 0; i < 6; i++) {
      const inner = flip ? 5 - i : i; // 0 at the outer end, 5 next to the nose
      const y = 15 - lift + Math.round((slant * (inner - 2.5)) / 2.5);
      if (fem && (i === 0 || i === 5) && !slant) continue; // women: shorter, finer brows
      put(g, x0 + i, y, brow);
      if (!fem) put(g, x0 + i, y + 1, brow);
    }
  }
  put(g, 20, 24, tint(skin, -0.2)); put(g, 20, 25, tint(skin, -0.28)); put(g, 19, 25, tint(skin, -0.12)); // nose
  if (r.blush || fem || mood === "happy") mfill(g, 11, 25, 13, 25, "#f4a3a8");
  for (let y = 9; y <= 31; y++) put(g, 19 + faceHW(y), y, tint(skin, -0.12)); // shadow on the right cheek
}

// Eyes go on after the fringe so hair never hides them (except a deliberate side sweep).
function eyes(g, r, skin, fem, mood, name) {
  const iris = r.eyes || EYES[name] || "#4a3020";
  const has = (n) => (r.extras || []).some((e) => [].concat(e)[0] === n);
  for (const [x0, flip] of [[12, false], [22, true]]) {
    if (!flip && r.coverLeft) continue;
    if (has("blind") || (!flip && has("closedLeft"))) { fill(g, x0, 21, x0 + 5, 21, INK); continue; }
    if (mood === "happy") { // closed, smiling eyes
      for (const [dx, dy] of [[0, 22], [1, 21], [2, 20], [3, 20], [4, 21], [5, 22]]) put(g, x0 + dx, dy, INK);
      continue;
    }
    const top = fem ? 18 : 19;
    if (mood === "surprised") { // wide whites, small pupils
      fill(g, x0, top - 1, x0 + 5, top - 1, INK); fill(g, x0, top, x0 + 5, 23, W);
      fill(g, x0 + 2, 20, x0 + 3, 21, iris); put(g, x0 + 2, 20, tint(iris, -0.4));
      continue;
    }
    fill(g, x0, top, x0 + 5, top, INK);
    if (fem) { fill(g, x0 - (flip ? 0 : 1), 19, x0 + 5 + (flip ? 1 : 0), 19, INK); put(g, flip ? x0 + 6 : x0 - 1, 18, INK); put(g, flip ? x0 + 7 : x0 - 2, 17, INK); }
    fill(g, x0, 20, x0 + 5, 22, W);
    if (fem) { fill(g, x0 + 1, 20, x0 + 4, 22, iris); fill(g, x0 + 2, 21, x0 + 3, 22, tint(iris, -0.45)); put(g, x0 + 4, 22, tint(iris, 0.35)); }
    else { fill(g, x0 + 2, 20, x0 + 3, 22, iris); put(g, x0 + 2, 22, tint(iris, -0.4)); }
    put(g, x0 + 2, 20, W); // catchlight
    fill(g, x0 + 1, 23, x0 + 4, 23, tint(skin, -0.22)); // lower lid
    if (mood === "angry") fill(g, x0, 20, x0 + 5, 20, INK); // lids drop into a glare
    if (mood === "sad" && !flip) { put(g, x0 + 4, 24, "#9fd8ff"); fill(g, x0 + 4, 25, x0 + 5, 26, "#9fd8ff"); } // a tear
  }
}

// Mouth by mood and personality; drawn after beards so it always shows.
function mouth(g, r, fem, mood, quirk) {
  const has = (n) => (r.extras || []).some((e) => [].concat(e)[0] === n);
  if (has("stitchmask") || has("scarf") || [].concat(r.hair || [])[0] === "mask") return;
  const lip = has("lips") ? "#d62828" : fem ? "#c0505a" : "#7a3a2a";
  const inside = "#8a2a2a";
  if (quirk === "grin" && (mood === "happy" || mood === "neutral")) { // wide toothy grin
    fill(g, 14, 26, 25, 26, INK); fill(g, 14, 27, 25, 28, W); fill(g, 15, 29, 24, 29, INK); mirror(g, 13, 27, INK);
    for (const x of [17, 20, 22]) put(g, x, 28, tint(W, -0.25));
  } else if (mood === "happy") {
    const [a, b] = fem ? [18, 21] : [17, 22];
    fill(g, a, 27, b, 27, W); mirror(g, a - 1, 27, INK); fill(g, a, 28, b, 28, inside); fill(g, a + 1, 29, b - 1, 29, INK);
    if (fem) fill(g, 19, 28, 20, 28, "#e07a8a");
  } else if (mood === "angry") {
    fill(g, 16, 27, 23, 27, INK); fill(g, 16, 28, 23, 28, W); put(g, 18, 28, INK); put(g, 21, 28, INK); fill(g, 16, 29, 23, 29, INK);
  } else if (mood === "sad") {
    fill(g, 18, 28, 21, 28, lip); put(g, 17, 29, lip); put(g, 22, 29, lip);
  } else if (mood === "surprised") {
    fill(g, 18, 27, 21, 27, INK); put(g, 17, 28, INK); put(g, 22, 28, INK); fill(g, 18, 28, 21, 28, inside); fill(g, 18, 29, 21, 29, INK);
  } else if (quirk === "smug") {
    fill(g, 17, 28, 21, 28, lip); put(g, 22, 27, lip); put(g, 23, 26, lip);
  } else if (quirk === "stern") {
    fill(g, 17, 28, 22, 28, lip); put(g, 16, 29, lip); put(g, 23, 29, lip);
  } else if (fem) {
    fill(g, 18, 28, 21, 28, lip); put(g, 17, 27, lip); put(g, 22, 27, lip);
  } else {
    fill(g, 17, 28, 22, 28, lip);
  }
  if (has("fangs")) { put(g, 17, 29, W); put(g, 22, 29, W); }
}

function outline(g) {
  const out = g.map((row) => row.slice());
  for (let y = 0; y < PORTRAIT_H; y++) for (let x = 0; x < PORTRAIT_W; x++) {
    if (g[y][x]) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy]?.[x + dx])) out[y][x] = INK;
  }
  return out;
}
function shade(g) {
  return g.map((row, y) => row.map((c, x) => {
    if (!c || c === INK || c.length !== 7) return c;
    if (!row[x + 1] || !row[x + 2]) return tint(c, -0.18);
    if (!g[y - 1]?.[x] && y > 0) return tint(c, 0.15);
    return c;
  }));
}

// Drawn before the mouth (beards and face marks); everything else goes on top at the end.
const LOWER = new Set(["beard", "mustache", "goatee", "stitch", "tattoo", "freckles", "scar", "scar3", "closedLeft", "blind", "fangs", "lips"]);

export function drawPortrait(r, name = "", mood = "neutral") {
  const g = blank();
  const skin = r.skin || SKIN;
  const fem = WOMEN.has(name) || Boolean(r.blush || r.skirt || r.fem);
  const quirk = GRIN.has(name) ? "grin" : SMUG.has(name) ? "smug" : STERN.has(name) ? "stern" : "";
  const [style, c, c2] = r.hair || ["short", K];
  const extras = (r.extras || []).map((e) => [].concat(e));
  BACK[style]?.(g, c, c2);
  body(g, r, skin);
  face(g, r, skin, fem, mood, quirk);
  (FRONT[style] || FRONT.short)(g, c, c2, fem);
  // Anime hair shine: a short light arc across the crown.
  for (const [x, y] of [[13, 7], [14, 6], [15, 6], [16, 6], [17, 7], [22, 7], [23, 6], [24, 6], [25, 7]]) if (g[y][x] === c) g[y][x] = tint(c, c === K ? 0.3 : 0.35);
  eyes(g, r, skin, fem, mood, name);
  for (const h of r.hat ? [r.hat] : []) { const [n, ...a] = [].concat(h); HAT[n]?.(g, ...a); }
  for (const [n, ...a] of extras) if (LOWER.has(n) && n !== "fangs" && n !== "lips") EXTRA[n]?.(g, ...a);
  mouth(g, r, fem, mood, quirk);
  for (const [n, ...a] of extras) if (!LOWER.has(n)) EXTRA[n]?.(g, ...a);
  return outline(shade(g));
}

const cache = new Map();
export const hasPortrait = (name) => Boolean(RECIPES[name]);
// Your own portrait, drawn from your look choices (hair, colors, hat, coat) like the main cast's.
export function playerPortrait(person, mood = "neutral") {
  const key = `player:${person.name}|${person.gender}|${person.appearance}|${person.race}|${person.style}|${JSON.stringify(person.look || {})}|${mood}`;
  if (!cache.has(key)) cache.set(key, drawPortrait({ ...playerRecipe(person), fem: person.gender === "Female" }, "", MOODS.includes(mood) ? mood : "neutral"));
  return cache.get(key);
}
export function portraitOf(name, mood = "neutral") {
  if (!RECIPES[name]) return null;
  const key = `${name}|${mood}`;
  if (!cache.has(key)) cache.set(key, drawPortrait(RECIPES[name], name, MOODS.includes(mood) ? mood : "neutral"));
  return cache.get(key);
}
