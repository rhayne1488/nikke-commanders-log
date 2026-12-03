import { KIT, KIT_OUTFITS, kitBody, kitOutfitFor } from "./portraitKit.js";
// Original, code-drawn chibi pixel sprites (no copied art). Every sprite shares one 20×22 body;
// a recipe only picks colors, hair, hat and a few extras. Outlines are added automatically around
// whatever was drawn, so shapes are plain fills. Minor characters have no recipe (spriteFor → null).
// Recipes draw on a 20x22 base grid; the body is then stretched to 28 rows (longer torso, arms and legs,
// so heads are a third of the height, not half) and finished at 40x56 (Scale2x + a hi-res face).
const BASE_W = 20, BASE_H = 22;
// Base row each finished row copies: head rows 0-13 as drawn; hands, hips, knees and shins repeat.
const TALL_ROWS = [...Array(14).keys(), 14, 14, 15, 16, 17, 17, 18, 18, 19, 19, 19, 19, 20, 21];
export const SHIP_W = BASE_W, SHIP_H = BASE_H;
export const SPRITE_W = BASE_W * 2;
export const SPRITE_H = TALL_ROWS.length * 2;
const INK = "#1a1a1a";
const SKIN = "#f6c9a0";

const blank = () => Array.from({ length: BASE_H }, () => Array(BASE_W).fill(null));
const put = (g, x, y, c) => { if (x >= 0 && x < BASE_W && y >= 0 && y < BASE_H) g[y][x] = c; };
const fill = (g, x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(g, x, y, c); };
const mirror = (g, x, y, c) => { put(g, x, y, c); put(g, BASE_W - 1 - x, y, c); };
// Lighten (f > 0) or darken (f < 0) a #rrggbb color.
export const tint = (hex, f) => "#" + [16, 8, 0].map((b) => (parseInt(hex.slice(1), 16) >> b) & 255)
  .map((v) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f).toString(16).padStart(2, "0")).join("");

function body(g, r) {
  const skin = r.skin || SKIN;
  fill(g, 6, 4, 13, 4, skin); fill(g, 5, 5, 14, 10, skin); fill(g, 6, 11, 13, 11, skin); // head
  fill(g, 6, 12, 13, 15, r.top); // torso
  fill(g, 13, 12, 13, 15, tint(r.top, -0.18)); fill(g, 6, 12, 12, 12, tint(r.top, 0.12)); // light from the top-left
  if (r.open) { fill(g, 9, 12, 10, 15, skin); put(g, 9, 14, tint(skin, -0.15)); } // open shirt / vest
  fill(g, 5, 12, 5, 13, r.sleeve || r.top); fill(g, 14, 12, 14, 13, r.sleeve || r.top);
  fill(g, 5, 14, 5, 15, skin); fill(g, 14, 14, 14, 15, skin); // hands
  if (r.sash) fill(g, 6, 15, 13, 15, r.sash);
  if (r.skirt) { fill(g, 6, 16, 13, 16, r.pants); fill(g, 5, 17, 14, 18, r.pants); } // dress flares out
  else { fill(g, 6, 16, 13, 17, r.pants); fill(g, 6, 18, 8, 18, r.pants); fill(g, 11, 18, 13, 18, r.pants); }
  if (r.tail) { fill(g, 6, 16, 13, 18, r.tail); fill(g, 7, 19, 12, 19, r.tail); fill(g, 4, 20, 8, 20, tint(r.tail, 0.3)); fill(g, 11, 20, 15, 20, tint(r.tail, 0.3)); }
  else {
    fill(g, 6, 19, 8, 19, r.legs || r.pants); fill(g, 11, 19, 13, 19, r.legs || r.pants);
    fill(g, 6, 20, 8, 20, r.shoes || "#5b3a1a"); fill(g, 11, 20, 13, 20, r.shoes || "#5b3a1a");
  }
  const eye = r.eyes || INK;
  if (!r.coverLeft) { put(g, 7, 8, eye); put(g, 7, 9, eye); }
  put(g, 12, 8, eye); put(g, 12, 9, eye);
  if (r.blush) { put(g, 6, 10, "#f28b9b"); put(g, 13, 10, "#f28b9b"); }
}

// Hair. The head is x 5-14, rows 4-11 (eyes at x 7 and 12, rows 8-9). Hair sits one pixel outside it for
// volume, comes down the sides to the cheeks, and has a fringe with points, a shine and a darker underside.
const cap = (g, c) => { fill(g, 7, 2, 12, 2, c); fill(g, 5, 3, 14, 3, c); fill(g, 4, 4, 15, 5, c); fill(g, 4, 6, 5, 7, c); fill(g, 14, 6, 15, 7, c); };
const shine = (g, c) => { const l = tint(c, 0.38); fill(g, 7, 3, 9, 3, l); put(g, 6, 4, l); put(g, 10, 2, l); };
// Fringe across the forehead (row 6), with points hanging to row 7 at the given columns (between the eyes).
const fringe = (g, c, tips = [6, 9, 10, 13], gaps = []) => {
  for (let x = 6; x <= 13; x++) if (!gaps.includes(x)) put(g, x, 6, c);
  for (const x of tips) put(g, x, 7, tint(c, -0.22));
};
const spike = (g, x, c, lean = 0) => { put(g, x + lean, 0, c); fill(g, x, 1, x + 1, 1, c); fill(g, x - 1, 2, x + 1, 2, c); };
const HAIR = {
  short(g, c) { cap(g, c); fringe(g, c, [6, 10], [8, 11]); shine(g, c); },
  messy(g, c) { cap(g, c); fringe(g, c, [6, 9, 13], [11]); spike(g, 9, c, 1); put(g, 6, 2, c); put(g, 6, 1, c); put(g, 13, 1, c); put(g, 3, 5, c); put(g, 16, 4, c); shine(g, c); },
  flat(g, c) { fill(g, 6, 3, 13, 3, c); fill(g, 5, 4, 14, 5, c); mirror(g, 5, 6, c); fill(g, 6, 5, 13, 5, tint(c, -0.2)); put(g, 7, 4, tint(c, 0.3)); put(g, 8, 4, tint(c, 0.3)); },
  slick(g, c) { fill(g, 7, 2, 12, 2, c); fill(g, 5, 3, 14, 4, c); mirror(g, 5, 5, c); mirror(g, 5, 6, c); fill(g, 7, 3, 10, 3, tint(c, 0.35)); fill(g, 6, 4, 13, 4, tint(c, -0.15)); },
  spiky(g, c) { cap(g, c); for (const x of [6, 9, 12]) spike(g, x, c); put(g, 3, 3, c); put(g, 16, 3, c); put(g, 3, 4, c); put(g, 16, 4, c); fringe(g, c, [6, 9, 13], [8, 11]); shine(g, c); },
  flame(g, c) { cap(g, c); for (const x of [5, 8, 11, 14]) spike(g, x, c, 1); fill(g, 4, 3, 4, 3, c); fill(g, 15, 3, 15, 3, c); fringe(g, c, [6, 10, 13], [8]); shine(g, c); },
  long(g, c) { cap(g, c); fringe(g, c, [6, 10, 13], [8, 11]); fill(g, 4, 8, 5, 11, c); fill(g, 14, 8, 15, 11, c); fill(g, 4, 12, 4, 15, c); fill(g, 15, 12, 15, 15, c); fill(g, 3, 6, 3, 13, tint(c, -0.15)); fill(g, 16, 6, 16, 13, tint(c, -0.15)); shine(g, c); },
  side(g, c) { cap(g, c); fill(g, 5, 6, 11, 6, c); fill(g, 5, 7, 9, 7, c); fill(g, 5, 8, 8, 8, c); fill(g, 5, 9, 7, 9, tint(c, -0.22)); put(g, 13, 6, c); shine(g, c); },
  afro(g, c) {
    fill(g, 6, 0, 13, 0, c); fill(g, 4, 1, 15, 1, c); fill(g, 3, 2, 16, 5, c); fill(g, 3, 6, 5, 7, c); fill(g, 14, 6, 16, 7, c); fill(g, 6, 6, 13, 6, c);
    for (const [x, y] of [[5, 2], [9, 1], [13, 3], [7, 4], [11, 5], [4, 6], [15, 6]]) put(g, x, y, tint(c, -0.25)); // curl texture
    fill(g, 7, 1, 8, 1, tint(c, 0.35)); put(g, 6, 2, tint(c, 0.35));
  },
  huge(g, c) {
    fill(g, 5, 0, 14, 0, c); fill(g, 3, 1, 16, 1, c); fill(g, 2, 2, 17, 5, c); fill(g, 2, 6, 4, 12, c); fill(g, 15, 6, 17, 12, c); fill(g, 3, 13, 4, 14, c); fill(g, 15, 13, 16, 14, c); fringe(g, c, [6, 10, 13], [8, 11]); put(g, 5, 6, c); put(g, 14, 6, c);
    for (const [x, y] of [[4, 3], [9, 2], [14, 4], [3, 9], [16, 9]]) put(g, x, y, tint(c, -0.22));
    fill(g, 6, 1, 8, 1, tint(c, 0.35)); put(g, 5, 2, tint(c, 0.35));
  },
  tuft(g, c) { HAIR.slick(g, c); fill(g, 10, 0, 12, 0, c); fill(g, 8, 1, 12, 1, c); fill(g, 9, 1, 10, 1, tint(c, 0.35)); }, // pineapple
  mohawk(g, c) { fill(g, 6, 3, 13, 4, tint(c, -0.55)); mirror(g, 5, 4, tint(c, -0.55)); fill(g, 8, 0, 11, 4, c); fill(g, 9, 0, 9, 2, tint(c, 0.35)); put(g, 7, 1, c); put(g, 12, 1, c); }, // shaved sides
  topknot(g, c) { HAIR.slick(g, c); fill(g, 8, 0, 11, 1, c); put(g, 8, 0, null); put(g, 11, 0, null); put(g, 9, 0, tint(c, 0.35)); fill(g, 8, 2, 11, 2, tint(c, -0.3)); }, // bun and its tie
  curly(g, c) { cap(g, c); for (const x of [6, 9, 12]) put(g, x, 1, c); fill(g, 3, 4, 3, 8, c); fill(g, 16, 4, 16, 8, c); fill(g, 4, 8, 4, 9, c); fill(g, 15, 8, 15, 9, c); put(g, 3, 6, tint(c, -0.25)); put(g, 16, 5, tint(c, -0.25)); fringe(g, c, [6, 9, 13], [8, 11]); for (const [x, y] of [[6, 4], [10, 3], [13, 5], [4, 6]]) put(g, x, y, tint(c, -0.25)); shine(g, c); },
  ponytail(g, c) { cap(g, c); fringe(g, c, [6, 10], [8, 11]); fill(g, 15, 2, 16, 3, tint(c, -0.4)); fill(g, 16, 4, 17, 9, c); fill(g, 16, 10, 16, 11, c); put(g, 17, 5, tint(c, 0.3)); shine(g, c); }, // tied high, hanging behind
  twin(g, c) { cap(g, c); fringe(g, c, [6, 10], [8, 11]); for (const x of [2, 16]) { fill(g, x, 4, x + 1, 4, tint(c, -0.4)); fill(g, x, 5, x + 1, 11, c); put(g, x === 2 ? 3 : 16, 12, c); put(g, x, 6, tint(c, 0.3)); } shine(g, c); },
  mask(g) { fill(g, 5, 3, 14, 11, "#f2f2f2"); for (const x of [6, 9, 12]) fill(g, x, 3, x + 1, 11, "#3a6ea5"); fill(g, 6, 8, 13, 10, INK); for (const x of [6, 8, 10, 12]) put(g, x, 9, "#f2f2f2"); fill(g, 3, 6, 4, 14, "#f3d34a"); fill(g, 15, 6, 16, 14, "#f3d34a"); },
  // Long hair split down the middle: the right half in the second colour, shading kept.
  twotone(g, c, c2) { HAIR.long(g, c); const to = new Map([0, 0.38, -0.22, -0.15].map((f) => [f ? tint(c, f) : c, f ? tint(c2, f) : c2])); for (let y = 0; y < BASE_H; y++) for (let x = 10; x < BASE_W; x++) if (to.has(g[y][x])) g[y][x] = to.get(g[y][x]); },
};

const HAT = {
  straw(g) { fill(g, 7, 1, 12, 2, "#f2d16b"); fill(g, 7, 3, 12, 3, "#d62828"); fill(g, 3, 4, 16, 4, "#f2d16b"); },
  cowboy(g) { fill(g, 7, 1, 12, 3, "#f08a24"); fill(g, 3, 4, 16, 4, "#f08a24"); put(g, 8, 2, "#d62828"); put(g, 11, 2, "#2a9d8f"); },
  tophat(g, c = "#2b2b3a", band = "#5b3a1a", goggles = false) { fill(g, 7, 0, 12, 3, c); fill(g, 7, 2, 12, 2, band); if (goggles) { fill(g, 7, 2, 8, 2, "#7ec8f0"); fill(g, 11, 2, 12, 2, "#7ec8f0"); } fill(g, 4, 4, 15, 4, c); },
  plumed(g) { fill(g, 6, 1, 13, 3, K2); fill(g, 2, 4, 17, 4, K2); fill(g, 3, 3, 5, 3, K2); fill(g, 14, 3, 16, 3, K2); fill(g, 7, 3, 12, 3, "#7a1f2a"); for (const [x, y] of [[12, 0], [13, 0], [14, 1], [15, 1], [15, 2]]) put(g, x, y, "#f2f2f2"); },
  fluffy(g) { fill(g, 5, 1, 14, 4, "#f2f2f2"); for (const [x, y] of [[6, 2], [9, 1], [12, 3], [13, 1], [7, 4]]) put(g, x, y, "#8b5a2b"); fill(g, 5, 5, 14, 5, "#8b5a2b"); },
  bandana(g, c = "#c0392b") { fill(g, 6, 3, 13, 3, c); fill(g, 5, 4, 14, 5, c); put(g, 15, 5, c); put(g, 16, 6, c); },
  marine(g) { fill(g, 6, 2, 13, 4, "#f2f2f2"); fill(g, 5, 5, 11, 5, "#2b4a8b"); put(g, 9, 3, "#2b4a8b"); },
  horns(g) { for (const [x, y] of [[5, 0], [5, 1], [6, 2], [6, 3]]) mirror(g, x, y, "#e8e2c8"); },
  bicorne(g) { fill(g, 5, 0, 14, 2, K2); fill(g, 2, 1, 17, 1, K2); fill(g, 3, 2, 16, 2, "#d4a017"); fill(g, 9, 0, 10, 1, "#f2f2f2"); },
  tricorne(g, c = "#c0392b") { fill(g, 6, 1, 13, 3, c); fill(g, 3, 3, 16, 3, c); mirror(g, 3, 2, c); fill(g, 9, 2, 10, 2, "#f2f2f2"); },
  chopper(g) { fill(g, 6, 0, 13, 3, "#f19ec2"); fill(g, 4, 4, 15, 4, "#f19ec2"); put(g, 9, 1, "#f2f2f2"); put(g, 10, 2, "#f2f2f2"); put(g, 10, 1, "#f2f2f2"); put(g, 9, 2, "#f2f2f2"); for (const [x, y] of [[3, 1], [3, 2], [2, 0], [4, 3], [5, 3]]) mirror(g, x, y, "#8b5a2b"); },
  beret(g, c = "#2a9d8f") { fill(g, 5, 2, 14, 4, c); fill(g, 4, 3, 15, 3, c); put(g, 9, 1, c); },
  ears(g, c = "#3a2a1a") { fill(g, 6, 2, 13, 2, c); fill(g, 5, 3, 14, 5, c); for (const [x, y] of [[5, 0], [6, 0], [4, 1], [5, 1], [6, 1], [7, 1]]) mirror(g, x, y, c); mirror(g, 5, 1, "#8b6a4a"); },
  bunny(g, c = "#f2f2f2") { for (const x of [6, 12]) fill(g, x, 0, x + 1, 4, c); put(g, 7, 1, "#f19ec2"); put(g, 13, 1, "#f19ec2"); },
  crown(g) { fill(g, 7, 2, 12, 3, "#d4a017"); for (const x of [7, 9, 10, 12]) put(g, x, 1, "#d4a017"); put(g, 9, 3, "#d62828"); put(g, 10, 3, "#d62828"); },
  gothic(g) { fill(g, 7, 0, 12, 3, K2); fill(g, 7, 2, 12, 2, "#c0392b"); fill(g, 4, 4, 15, 4, K2); put(g, 13, 1, "#c0392b"); },
  helmet(g) { fill(g, 5, 2, 14, 11, "#2b2b3a"); fill(g, 6, 2, 13, 2, "#3a3a4e"); fill(g, 6, 8, 8, 9, "#7a9ab8"); fill(g, 11, 8, 13, 9, "#7a9ab8"); fill(g, 8, 11, 11, 11, "#1a1a24"); },
  beanie(g) { fill(g, 6, 1, 13, 4, K2); fill(g, 5, 3, 14, 4, K2); for (const x of [7, 11]) { fill(g, x, 2, x + 1, 3, "#d4a017"); put(g, x, 3, "#3fb8c8"); put(g, x + 1, 2, "#3fb8c8"); } },
  goggles(g) { fill(g, 5, 6, 14, 6, "#d4a017"); fill(g, 6, 6, 8, 7, "#3a6ea5"); fill(g, 11, 6, 13, 7, "#3a6ea5"); },
};

const EXTRA = {
  scar(g) { put(g, 7, 10, "#b5523b"); put(g, 8, 10, "#b5523b"); },
  scar3(g) { for (const x of [6, 8]) fill(g, x, 7, x, 10, "#b5523b"); },
  closedLeft(g) { fill(g, 6, 9, 8, 9, INK); fill(g, 7, 6, 7, 11, "#b5523b"); },
  shades(g, c = INK) { fill(g, 6, 8, 8, 9, c); fill(g, 11, 8, 13, 9, c); fill(g, 9, 8, 10, 8, c); },
  beard(g, c = INK) { fill(g, 6, 10, 13, 11, c); mirror(g, 5, 9, c); mirror(g, 5, 10, c); put(g, 9, 10, "#b5523b"); put(g, 10, 10, "#b5523b"); },
  mustache(g, c = "#f2f2f2") { fill(g, 6, 10, 8, 10, c); fill(g, 11, 10, 13, 10, c); mirror(g, 5, 9, c); },
  swords(g) { fill(g, 15, 13, 15, 18, "#e9e9e9"); fill(g, 16, 14, 16, 19, "#d62828"); fill(g, 17, 13, 17, 18, INK); },
  sword(g) { fill(g, 15, 10, 15, 18, "#e9e9e9"); put(g, 15, 13, "#d4a017"); },
  smoke(g) { put(g, 11, 10, "#f2f2f2"); put(g, 12, 10, "#f08a24"); },
  beads(g) { for (const x of [6, 8, 10, 12]) put(g, x, 12, "#d62828"); },
  nose(g, c) { fill(g, 9, 9, 10, 9, c); put(g, 10, 10, c); },
  cravat(g) { fill(g, 9, 12, 10, 14, "#f2f2f2"); },
  earrings(g) { mirror(g, 4, 9, "#d4a017"); },
  epaulets(g, c = "#d4a017") { mirror(g, 4, 12, c); mirror(g, 5, 12, c); mirror(g, 3, 12, c); },
  fur(g, c) { fill(g, 4, 12, 6, 12, c); fill(g, 13, 12, 15, 12, c); mirror(g, 3, 12, c); mirror(g, 4, 13, c); mirror(g, 3, 13, c); },
  feathers(g, c) { for (const y of [12, 14, 16, 18]) mirror(g, 3, y, c); for (const y of [13, 15, 17, 19]) mirror(g, 4, y, tint(c, 0.25)); },
  justice(g) { for (const y of [15, 17]) mirror(g, 4, y, "#2b4a8b"); },
  lips(g) { fill(g, 8, 10, 11, 10, "#d62828"); put(g, 7, 10, "#d62828"); put(g, 12, 10, "#d62828"); },
  bignose(g) { fill(g, 9, 9, 10, 10, "#e63946"); },
  hook(g) { put(g, 5, 15, "#c9ccd1"); put(g, 4, 16, "#d4a017"); put(g, 3, 16, "#d4a017"); put(g, 3, 15, "#d4a017"); },
  stitch(g) { fill(g, 6, 10, 13, 10, "#c08060"); },
  scarf(g, c) { fill(g, 5, 10, 14, 12, c); put(g, 15, 13, c); put(g, 16, 14, c); },
  tattoo(g) { fill(g, 6, 7, 6, 10, "#c0392b"); put(g, 7, 10, "#c0392b"); },
  // A thin colored ring around each eye, so they read as glasses rather than solid shades.
  glasses(g, c = "#8b5a2b") { for (const x of [6, 11]) { fill(g, x, 7, x + 2, 7, c); fill(g, x, 10, x + 2, 10, c); fill(g, x, 8, x, 9, c); fill(g, x + 2, 8, x + 2, 9, c); } put(g, 9, 8, c); put(g, 10, 8, c); },
  goatee(g) { fill(g, 9, 11, 10, 11, INK); fill(g, 8, 10, 11, 10, INK); },
  pigeon(g) { put(g, 15, 11, "#f2f2f2"); put(g, 16, 11, "#f2f2f2"); put(g, 15, 10, "#f2f2f2"); put(g, 16, 10, "#f08a24"); },
  sleepmask(g) { fill(g, 5, 5, 14, 6, "#f2f2f2"); put(g, 7, 5, "#3a6ea5"); put(g, 12, 5, "#3a6ea5"); },
  blind(g) { fill(g, 6, 9, 8, 9, INK); fill(g, 11, 9, 13, 9, INK); put(g, 6, 7, "#b5523b"); put(g, 8, 8, "#b5523b"); put(g, 11, 7, "#b5523b"); put(g, 13, 8, "#b5523b"); },
  fangs(g) { put(g, 8, 10, "#f2f2f2"); put(g, 11, 10, "#f2f2f2"); fill(g, 9, 10, 10, 10, INK); },
  saw(g) { fill(g, 9, 9, 10, 9, "#7a9ab0"); fill(g, 9, 10, 9, 13, "#7a9ab0"); for (const y of [10, 12]) put(g, 8, y, "#f2f2f2"); },
  drums(g) { for (const [x, y] of [[2, 9], [1, 12], [2, 15], [3, 18]]) { mirror(g, x, y, "#f08a24"); mirror(g, x + 1, y, "#f08a24"); } },
  staff(g, c = "#3fa7d6") { fill(g, 16, 6, 16, 19, c); put(g, 16, 6, "#f2f2f2"); },
  jitte(g) { fill(g, 16, 9, 16, 18, "#9aa0ab"); put(g, 17, 11, "#9aa0ab"); put(g, 16, 18, "#5b3a1a"); },
  rose(g) { put(g, 13, 12, "#d62828"); put(g, 12, 13, "#2f8f3a"); },
  bigsword(g) { fill(g, 16, 2, 17, 18, "#c9ccd1"); fill(g, 15, 14, 18, 14, "#d4a017"); fill(g, 16, 15, 17, 18, "#5b3a1a"); },
  club(g) { fill(g, 16, 6, 17, 18, "#c9ccd1"); fill(g, 15, 6, 18, 9, "#9aa0ab"); },
  antennae(g) { mirror(g, 7, 1, "#f2f2f2"); mirror(g, 7, 2, "#f2f2f2"); mirror(g, 6, 0, "#f2f2f2"); },
  bible(g) { fill(g, 2, 14, 5, 17, "#5b1f2a"); put(g, 3, 15, "#d4a017"); put(g, 4, 15, "#d4a017"); fill(g, 3, 14, 3, 16, "#d4a017"); },
  paws(g) { put(g, 5, 15, "#f19ec2"); put(g, 14, 15, "#f19ec2"); },
  wings(g, c = "#f2f2f2") { for (const [x, y] of [[3, 11], [2, 12], [3, 12], [2, 13], [3, 13], [3, 14]]) mirror(g, x, y, c); },
  thirdEye(g) { put(g, 9, 6, "#7a3aa8"); put(g, 10, 6, "#7a3aa8"); },
  tattooArm(g) { put(g, 5, 13, "#3a6ea5"); put(g, 5, 12, "#3a6ea5"); },
  apron(g) { fill(g, 8, 13, 11, 18, "#f2f2f2"); fill(g, 7, 12, 7, 12, "#f2f2f2"); fill(g, 12, 12, 12, 12, "#f2f2f2"); },
  tiara(g) { fill(g, 7, 3, 12, 3, "#d4a017"); put(g, 9, 2, "#7ec8f0"); put(g, 10, 2, "#7ec8f0"); },
  hairpin(g, c = "#d62828") { put(g, 13, 3, c); put(g, 14, 2, c); put(g, 14, 4, "#f2f2f2"); },
  lemons(g) { for (const [x, y] of [[7, 13], [12, 14], [8, 17], [12, 17]]) put(g, x, y, "#f2d16b"); },
  parasol(g) { fill(g, 14, 2, 19, 3, "#f2d16b"); fill(g, 15, 1, 18, 1, "#f2d16b"); fill(g, 16, 4, 16, 15, "#5b3a1a"); },
  leaf(g) { mirror(g, 5, 3, "#2f8f3a"); put(g, 9, 2, "#2f8f3a"); put(g, 10, 2, "#2f8f3a"); },
  pipe(g) { put(g, 11, 10, "#5b3a1a"); put(g, 12, 11, "#5b3a1a"); put(g, 13, 11, "#5b3a1a"); put(g, 13, 10, "#f08a24"); },
  freckles(g) { put(g, 6, 10, "#b5523b"); put(g, 13, 10, "#b5523b"); },
  stitchmask(g) { fill(g, 6, 9, 13, 11, "#ecebe6"); for (const x of [7, 9, 11, 13]) put(g, x, 10, "#3a3a4e"); fill(g, 8, 10, 11, 10, "#3a3a4e"); },
  headphones(g, c) { mirror(g, 4, 7, c); mirror(g, 4, 8, c); mirror(g, 3, 7, c); },
};

const K2 = "#24222e"; // hat black, a touch off the outline so the shape still reads
// Clothing details on the torso (rows 12-15, cols 6-13) and pants (rows 16-19).
const DETAIL = {
  belt(g, c = "#5b3a1a", buckle = "#d4a017") { fill(g, 6, 16, 13, 16, c); fill(g, 9, 16, 10, 16, buckle); },
  sash(g, c) { fill(g, 6, 15, 13, 16, c); put(g, 12, 17, c); put(g, 12, 18, tint(c, -0.2)); }, // knot hangs at the hip
  suit(g, shirt = "#f2f2f2", tie) { fill(g, 8, 12, 11, 13, shirt); put(g, 9, 14, shirt); put(g, 10, 14, shirt); if (tie) { fill(g, 9, 12, 10, 12, tie); fill(g, 9, 13, 9, 15, tie); } const lapel = tint(g[13][7], -0.3); mirror(g, 7, 12, lapel); mirror(g, 7, 13, lapel); },
  vneck(g, c) { fill(g, 8, 12, 11, 12, c); fill(g, 9, 13, 10, 13, c); },
  kimono(g, inner, edge) { fill(g, 8, 12, 11, 12, inner); put(g, 9, 13, inner); put(g, 10, 13, inner); for (let i = 0; i < 4; i++) put(g, 8 + i, 12 + i, edge); },
  collar(g, c) { fill(g, 7, 12, 8, 12, c); fill(g, 11, 12, 12, 12, c); },
  buttons(g, c = "#d4a017") { for (const y of [13, 15]) put(g, 10, y, c); },
  dots(g, c) { for (const [x, y] of [[7, 13], [11, 12], [12, 14], [8, 15], [10, 17], [7, 18], [12, 18]]) put(g, x, y, c); },
  flowers(g, c, c2) { for (const [x, y] of [[7, 13], [11, 12], [12, 15], [8, 15]]) { put(g, x, y, c); put(g, x + 1, y, c2); } },
  stripes(g, c) { for (const y of [13, 15]) fill(g, 6, y, 13, y, c); },
  pantStripes(g, c) { for (const x of [7, 12]) fill(g, x, 16, x, 19, c); },
  straps(g, c) { fill(g, 7, 12, 7, 14, c); fill(g, 12, 12, 12, 14, c); fill(g, 7, 15, 12, 15, c); },
  bikini(g, c) { fill(g, 6, 12, 8, 13, c); fill(g, 11, 12, 13, 13, c); },
  cuffs(g, c) { fill(g, 6, 18, 8, 18, c); fill(g, 11, 18, 13, 18, c); },
  emblem(g, c) { for (const [x, y] of [[8, 13], [11, 13], [9, 14], [10, 14], [9, 12], [10, 12]]) put(g, x, y, c); }, // tiny smiling Jolly Roger
  cross(g, c) { fill(g, 9, 12, 10, 15, c); fill(g, 8, 13, 11, 13, c); },
  necklace(g, c) { fill(g, 7, 12, 12, 12, c); put(g, 9, 13, c); put(g, 10, 13, c); },
  slit(g, skin = SKIN) { fill(g, 12, 17, 12, 18, skin); },
  hem(g, c) { fill(g, 6, 18, 13, 18, c); },
  tie(g, c) { fill(g, 9, 12, 10, 12, c); fill(g, 9, 13, 10, 15, c); put(g, 9, 15, null); },
  hood(g, c) { fill(g, 5, 11, 5, 12, c); fill(g, 14, 11, 14, 12, c); fill(g, 6, 12, 13, 12, c); for (const x of [8, 11]) fill(g, x, 13, x, 14, "#f2f2f2"); fill(g, 7, 15, 12, 15, tint(g[14][7] || c, -0.2)); },
  ribs(g, c) { fill(g, 7, 12, 12, 12, tint(c, 0.25)); for (const x of [7, 9, 11]) fill(g, x, 13, x, 15, tint(c, -0.15)); },
  jacket(g, inner, skin = SKIN) { fill(g, 8, 12, 11, 13, inner); fill(g, 8, 14, 11, 15, skin); fill(g, 7, 12, 7, 15, tint(g[13][6], 0.2)); fill(g, 12, 12, 12, 15, tint(g[13][6], -0.25)); },
  music(g, c) { put(g, 8, 13, c); put(g, 8, 14, c); put(g, 7, 14, c); put(g, 12, 13, c); put(g, 12, 14, c); put(g, 11, 14, c); },
};

function coat(g, c, inner) {
  fill(g, 4, 12, 4, 20, c); fill(g, 15, 12, 15, 20, c); // tails hang to the floor
  fill(g, 5, 12, 5, 13, c); fill(g, 14, 12, 14, 13, c);
  fill(g, 6, 12, 6, 15, c); fill(g, 13, 12, 13, 15, c);
  fill(g, 4, 12, 4, 20, tint(c, 0.15)); fill(g, 15, 12, 15, 20, tint(c, -0.2)); // lit left tail, shaded right tail
  if (inner) { fill(g, 6, 14, 6, 15, inner); fill(g, 13, 14, 13, 15, inner); } // lining shows at the opening
}

// Auto-outline: every empty pixel touching a filled one becomes ink.
function outline(g) {
  const out = g.map((row) => row.slice());
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) {
    if (g[y][x]) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy]?.[x + dx])) out[y][x] = INK;
  }
  return out;
}

const K = "#1a1a1a";
// Recipes for the faces people will meet most. Colors are post-timeskip looks.
export const RECIPES = {
  "Monkey D. Luffy": { top: "#d62828", open: true, pants: "#3d6fb6", legs: SKIN, shoes: "#c99a5b", hair: ["messy", K], hat: "straw", extras: ["scar"], details: [["sash", "#f2d16b"], ["cuffs", "#a8c8ef"], ["buttons", "#f2d16b"]] },
  "Roronoa Zoro": { top: "#4a6b4a", open: true, pants: "#2f5d3a", shoes: K, hair: ["flat", "#5cb85c"], extras: ["closedLeft", "swords", ["earrings"]], coverLeft: true, details: [["kimono", SKIN, "#2a4a2a"], ["sash", "#5cb85c"]] },
  Nami: { top: "#f2f2f2", pants: "#f2f2f2", skirt: true, legs: SKIN, shoes: "#c99a5b", hair: ["long", "#f28c28"], blush: true, extras: ["staff"], details: [["vneck", SKIN], ["belt", "#8b5a2b", "#d4a017"], ["hem", "#e0e0e0"]] },
  Usopp: { top: "#c98d5a", open: true, pants: "#f2d16b", shoes: "#5b3a1a", skin: "#c98d5a", hair: ["afro", K], hat: ["bandana", "#c99a5b"], extras: [["nose", "#b07a48"]], details: [["straps", "#8b5a2b"], ["pantStripes", "#d4a017"]] },
  "Vinsmoke Sanji": { top: "#1f2a44", pants: "#1f2a44", shoes: K, hair: ["side", "#f3d34a"], coverLeft: true, extras: ["smoke"], details: [["suit", "#7ec8f0", K], ["buttons", "#c9ccd1"]] },
  "Nico Robin": { top: "#f2f2f2", pants: "#2b3a67", shoes: K, hair: ["long", K], coat: "#a891d8", extras: [["fur", "#c4b2ea"]], details: [["vneck", SKIN], ["belt", "#5b3a1a"]] },
  Franky: { top: "#f4a261", open: true, pants: "#3d6fb6", legs: SKIN, shoes: "#c99a5b", hair: ["spiky", "#3fa7ff"], extras: ["shades"], details: [["flowers", "#d62828", "#f2f2f2"], ["hem", SKIN]] },
  Brook: { skin: "#f4f1e6", top: K, pants: K, shoes: K, hair: ["afro", K], hat: "tophat", coat: "#7a3aa8", coatInner: "#f19ec2", extras: [["shades", K]], details: [["suit", "#f2f2f2", "#7a3aa8"], ["buttons", "#c9ccd1"]] },
  Jinbe: { skin: "#5a9bd5", top: "#f2a33a", pants: "#2b2b3a", shoes: K, hair: ["slick", K], details: [["kimono", "#5a9bd5", "#8b3a1a"], ["sash", "#5cb85c"], ["dots", K]] },
  Shanks: { top: "#f2f2f2", pants: "#8b5a2b", shoes: K, hair: ["short", "#c0392b"], coat: K, coatInner: "#c0392b", extras: ["scar3", "sword"], details: [["vneck", SKIN], ["buttons", "#c9ccd1"], ["sash", "#2a6f9b"]] },
  "Marshall D. Teach": { skin: "#e8b48a", top: "#f2f2f2", open: true, pants: "#2b2b3a", shoes: K, hair: ["messy", K], hat: ["bandana", "#c0392b"], coat: K, coatInner: "#7a3aa8", extras: ["beard"], details: [["sash", "#7a3aa8"], ["belt", "#5b3a1a"]] },
  Kaido: { skin: "#c98d5a", top: "#5a3a6a", open: true, pants: "#e2c97a", shoes: K, hair: ["long", K], hat: "horns", coat: "#3a2a4a", coatInner: "#c0392b", extras: [["beard", K]], details: [["sash", "#e8e2c8"], ["pantStripes", "#b89a4a"]] },
  "Charlotte Linlin": { top: "#f19ec2", pants: "#f19ec2", skirt: true, legs: SKIN, shoes: "#7a1f3d", hair: ["huge", "#f78fbf"], hat: "bicorne", coat: "#7a1f3d", coatInner: "#d4a017", blush: true, extras: ["lips", "epaulets"], details: [["vneck", SKIN], ["dots", "#f2f2f2"], ["belt", "#d62828", "#d4a017"], ["hem", "#f2f2f2"]] },
  "Portgas D. Ace": { top: SKIN, pants: "#2b2b3a", shoes: K, hair: ["messy", K], hat: "cowboy", extras: ["beads", "freckles"], details: [["belt", "#8b5a2b", "#f08a24"], ["cuffs", "#4a4a5a"]] },
  Sabo: { top: "#2b3a67", pants: "#3d4b7a", shoes: K, hair: ["curly", "#f3d34a"], hat: ["tophat", "#2b2b3a", "#5b3a1a", true], coat: "#2b3a67", coatInner: "#c0392b", details: [["suit", "#f2f2f2"], ["buttons", "#d4a017"], ["belt", "#5b3a1a"]] },
  "Trafalgar D. Water Law": { top: "#f2d16b", pants: "#8a9a8a", shoes: K, hair: ["short", K], hat: "fluffy", extras: ["sword", "goatee"], details: [["emblem", K], ["pantStripes", "#5b6b5b"]] },
  "Eustass Kid": { top: K, pants: "#4a2a7a", shoes: K, hair: ["flame", "#d62828"], hat: "goggles", coat: "#8b1e1e", extras: [["fur", "#f2f2f2"]], details: [["belt", "#d4a017", "#c0392b"], ["dots", "#6a4a9a"]] },
  "Donquixote Doflamingo": { top: "#f2f2f2", open: true, pants: "#c0392b", shoes: K, hair: ["short", "#f3d34a"], coat: "#ff8fab", extras: [["shades", "#e0457b"], ["feathers", "#ff8fab"]], details: [["pantStripes", "#f2f2f2"], ["belt", K]] },
  "Dracule Mihawk": { top: K, pants: K, shoes: K, hair: ["slick", K], hat: "plumed", eyes: "#e0a800", coat: "#5b1f2a", coatInner: "#c0392b", extras: ["sword", "goatee"], details: [["cross", "#d4a017"]] },
  "Edward Newgate": { skin: "#e8b48a", top: "#e8b48a", pants: "#2b2b3a", shoes: K, hair: ["slick", "#e9e9e9"], coat: "#f2f2f2", coatInner: "#2b4a8b", extras: ["mustache", "epaulets"], details: [["sash", K]] },
  "Boa Hancock": { top: "#d62828", pants: "#d62828", skirt: true, legs: SKIN, shoes: "#d62828", hair: ["long", K], blush: true, coat: "#f2f2f2", coatInner: "#d62828", extras: ["earrings"], details: [["vneck", SKIN], ["belt", "#d4a017", "#5cb85c"], ["slit"], ["hem", "#d4a017"]] },
  Uta: { top: "#f2f2f2", pants: "#f2f2f2", skirt: true, legs: SKIN, shoes: K, hair: ["twotone", "#f2f2f2", "#e63946"], eyes: "#7a3aa8", extras: [["headphones", "#7a3aa8"]], details: [["collar", K], ["music", "#7a3aa8"], ["belt", "#e63946", "#f2f2f2"]] },
  "Monkey D. Garp": { top: "#2b4a8b", pants: "#2b4a8b", shoes: K, hair: ["slick", "#9a9a9a"], hat: "marine", coat: "#f2f2f2", extras: [["beard", "#9a9a9a"], "epaulets", "justice"], details: [["suit", "#f2f2f2", "#c0392b"]] },
  Koby: { top: "#f2f2f2", pants: "#f2f2f2", shoes: K, hair: ["short", "#f19ec2"], coat: "#f2f2f2", extras: ["justice", "epaulets"], details: [["collar", "#2a9d8f"], ["vneck", "#2a9d8f"], ["belt", "#5b3a1a"]] },
  // ── women who drove their arcs ──
  Nojiko: { top: "#2b3a67", pants: "#5b7fc0", shoes: "#c99a5b", hair: ["short", "#8a9ad8"], extras: ["tattooArm"], details: [["vneck", SKIN], ["belt", "#8b5a2b"], ["cuffs", "#7a95cf"]] },
  "Bell-mère": { top: "#bcd8b0", pants: "#5b3a1a", shoes: K, hair: ["mohawk", "#d0405a"], extras: ["smoke"], details: [["stripes", "#8aa880"], ["collar", "#f2f2f2"], ["belt", K]] },
  Kaya: { top: "#f2f2f2", pants: "#f2f2f2", skirt: true, legs: SKIN, shoes: "#c99a5b", hair: ["long", "#f3d34a"], blush: true, details: [["collar", "#7ec8f0"], ["belt", "#7ec8f0", "#f2f2f2"], ["hem", "#7ec8f0"]] },
  "Dr. Kureha": { top: SKIN, pants: "#4a2a6a", shoes: K, hair: ["long", "#e0e0e0"], coat: "#5a2a7a", coatInner: "#f08a24", extras: [["shades", "#3a3a5a"]], details: [["bikini", "#f19ec2"], ["belt", "#d4a017"]] },
  Conis: { top: "#f19ec2", pants: "#f19ec2", skirt: true, legs: SKIN, shoes: "#f2f2f2", hair: ["long", "#f3d34a"], blush: true, extras: ["antennae", "wings"], details: [["vneck", SKIN], ["dots", "#c0392b"], ["hem", "#f2f2f2"]] },
  Kalifa: { top: "#e9e4dc", pants: "#e9e4dc", skirt: true, legs: "#3a3a3a", shoes: K, hair: ["topknot", "#f3d34a"], coat: "#f2f2f2", extras: ["glasses", ["fur", "#f2f2f2"]], details: [["vneck", SKIN], ["dots", "#c9b8a8"]] },
  Shirahoshi: { top: "#f9d3c0", pants: "#f19ec2", tail: "#f78fbf", skin: "#f9d3c0", hair: ["long", "#f19ec2"], blush: true, extras: ["tiara"], details: [["bikini", "#f2d16b"], ["necklace", "#d4a017"]] },
  Rebecca: { top: "#f2c14e", pants: "#f2c14e", skirt: true, legs: SKIN, shoes: "#e0a030", hair: ["long", "#f19ec2"], blush: true, extras: ["sword"], details: [["vneck", SKIN], ["stripes", "#e0a030"], ["hem", "#e0a030"]] },
  Viola: { top: "#f2f2f2", pants: "#f2f2f2", skirt: true, legs: SKIN, shoes: "#7a1f3d", hair: ["long", "#7a1f3d"], blush: true, extras: ["earrings"], details: [["vneck", SKIN], ["dots", "#7a1f3d"], ["hem", "#c0392b"]] },
  Monet: { top: "#5cb85c", pants: "#5cb85c", legs: "#f08a24", shoes: "#f2d16b", hair: ["long", "#5cb85c"], extras: ["glasses", ["wings", "#e9f7e9"]], details: [["vneck", SKIN], ["cuffs", "#f2f2f2"]] },
  Koala: { top: "#f19ec2", pants: K, shoes: "#5b3a1a", hair: ["short", "#f28c28"], hat: ["beret", "#7a5a3a"], details: [["collar", "#f2f2f2"], ["buttons", "#f2f2f2"], ["belt", "#5b3a1a"]] },
  "Charlotte Pudding": { top: "#f2f2f2", pants: "#4a3a6a", skirt: true, legs: SKIN, shoes: "#5b3a1a", hair: ["twin", "#c99a5b"], blush: true, extras: ["thirdEye"], details: [["vneck", SKIN], ["buttons", "#f19ec2"], ["hem", "#6a5a8a"]] },
  "Charlotte Smoothie": { top: "#f19ec2", pants: "#f19ec2", legs: SKIN, shoes: "#f2d16b", hair: ["long", "#e0d8f0"], extras: ["sword", ["fur", "#f2d16b"]], details: [["stripes", "#e05a7a"], ["belt", "#f2d16b"]] },
  "Baby 5": { top: "#7a1f3d", pants: "#7a1f3d", skirt: true, legs: SKIN, shoes: K, hair: ["long", K], extras: ["smoke", "apron"], details: [["collar", "#f2f2f2"], ["hem", "#f2f2f2"]] },
  "Kozuki Hiyori": { top: "#e05a7a", pants: "#e05a7a", skirt: true, legs: "#f2f2f2", shoes: "#c99a5b", hair: ["long", "#3fb8a8"], blush: true, extras: ["hairpin"], details: [["kimono", SKIN, "#7a1f3d"], ["sash", "#5cb85c"], ["flowers", "#f2f2f2", "#f2d16b"]] },
  Ulti: { top: "#f2f2f2", pants: "#a8d8f0", skirt: true, legs: "#f2f2f2", shoes: "#2b4a8b", hair: ["twin", "#3fa7d6"], hat: "horns", coat: "#2b4a8b", blush: true, extras: ["glasses"], details: [["collar", K], ["buttons", K]] },
  "Black Maria": { top: "#2a9d8f", pants: "#2a9d8f", skirt: true, legs: SKIN, shoes: K, hair: ["long", "#f3d34a"], hat: "horns", extras: ["pipe", "lips"], details: [["kimono", SKIN, "#c0392b"], ["sash", "#c0392b"], ["flowers", "#f2d16b", "#f19ec2"]] },
  Tsuru: { top: "#9a7ad8", pants: "#2b2b3a", shoes: K, hair: ["topknot", "#c9ccd1"], coat: "#f2f2f2", extras: ["justice", "epaulets"], details: [["suit", "#f2f2f2"]] },
  Hina: { top: "#7a1f3d", pants: "#7a1f3d", shoes: K, hair: ["long", "#f19ec2"], coat: "#f2f2f2", extras: ["smoke", "justice", "epaulets"], details: [["suit", "#f2f2f2"], ["belt", K]] },
  Marguerite: { top: SKIN, pants: "#2f8f3a", skirt: true, legs: SKIN, shoes: "#c99a5b", hair: ["short", "#f3d34a"], extras: ["leaf"], details: [["bikini", "#e07a2f"], ["belt", "#d4a017"]] },
  "Boa Sandersonia": { top: SKIN, pants: "#2f6b3a", skirt: true, legs: SKIN, shoes: "#2f6b3a", hair: ["long", "#5cb85c"], extras: ["earrings"], details: [["bikini", "#e07a2f"], ["belt", "#d4a017"], ["hem", "#d4a017"]] },
  "Boa Marigold": { top: SKIN, pants: "#7a3aa8", skirt: true, legs: SKIN, shoes: "#7a3aa8", hair: ["long", "#e07a2f"], extras: ["earrings"], details: [["bikini", "#7a3aa8"], ["belt", "#d4a017"], ["hem", "#d4a017"]] },
  Stussy: { top: "#f2f2f2", pants: "#f2f2f2", skirt: true, legs: "#3a3a3a", shoes: K, hair: ["short", "#f3d34a"], coat: "#f2f2f2", extras: [["fur", "#f2f2f2"]], blush: true, details: [["suit", "#f2f2f2", "#f19ec2"]] },
  Kikunojo: { top: "#f2d16b", pants: "#f2d16b", skirt: true, legs: "#f2f2f2", shoes: "#c99a5b", hair: ["ponytail", "#2b3a67"], extras: ["sword"], details: [["kimono", SKIN, "#c08a2a"], ["sash", "#f19ec2"], ["flowers", "#e07a2f", "#f2f2f2"]] },
  "Belo Betty": { top: "#d62828", pants: "#f2f2f2", shoes: K, hair: ["short", "#4a2a7a"], hat: ["tricorne", "#d62828"], extras: ["smoke", "glasses", ["staff", "#c0392b"]], details: [["vneck", SKIN], ["buttons", "#d4a017"], ["belt", K]] },
  Sugar: { top: "#e05a7a", pants: "#e05a7a", skirt: true, legs: "#f2f2f2", shoes: K, hair: ["short", "#5cc8b0"], hat: ["ears", "#e05a7a"], blush: true, details: [["collar", "#f2f2f2"], ["dots", "#f2f2f2"], ["hem", "#f2f2f2"]] },
  Makino: { top: "#d9734a", pants: "#3a4a6a", skirt: true, legs: SKIN, shoes: "#c99a5b", hair: ["short", "#3b7d4a"], hat: ["bandana", "#f2f2f2"], extras: ["apron"], blush: true },
  Alvida: { top: "#e05a7a", pants: "#e05a7a", shoes: K, hair: ["curly", K], hat: ["tricorne", "#f2f2f2"], coat: "#4a2a6a", coatInner: "#d4a017", extras: ["freckles"], details: [["vneck", SKIN], ["belt", "#d4a017"]] },
  "Nico Olvia": { skin: "#c98d5a", top: "#7a9ab0", pants: "#5b4a3a", shoes: K, hair: ["long", "#e9e9e9"], coat: "#c9b8a0", details: [["vneck", "#c98d5a"], ["belt", "#5b3a1a"]] },
  "Miss Valentine": { top: "#f2d16b", pants: "#f2d16b", skirt: true, legs: SKIN, shoes: "#f2d16b", hair: ["short", "#f28c28"], extras: ["lemons", "parasol"], details: [["collar", "#f2f2f2"]] },
  "Miss Goldenweek": { top: "#7ec8f0", pants: "#f2f2f2", shoes: "#c99a5b", hair: ["twin", "#5b3a1a"], hat: ["beret", "#f19ec2"], details: [["dots", "#f2f2f2"], ["belt", "#d62828"]] },
  Lilith: { top: "#f19ec2", pants: "#f19ec2", legs: "#f19ec2", shoes: "#7a3aa8", hair: ["long", "#f5b54a"], coat: "#8a5ad8", blush: true, extras: [["fur", "#a87ae8"]], details: [["vneck", SKIN], ["belt", "#7a3aa8", "#f2d16b"]] },
  "S-Snake": { skin: "#8d5a3b", top: "#f2f2f2", pants: "#f2f2f2", skirt: true, legs: "#8d5a3b", shoes: K, hair: ["long", "#f2f2f2"], extras: [["wings", "#4a4a5e"]], details: [["vneck", "#8d5a3b"]] },
  "Vinsmoke Reiju": { top: "#f19ec2", pants: "#f19ec2", legs: "#f2f2f2", shoes: "#e05a7a", hair: ["side", "#f19ec2"], coverLeft: true, coat: "#7a3aa8", coatInner: "#f2d16b", blush: true, details: [["vneck", SKIN], ["belt", "#7a3aa8", "#f2d16b"], ["dots", "#f2d16b"]] },
  Otohime: { top: "#f2f2f2", pants: "#f2f2f2", tail: "#f2a6c0", hair: ["long", "#f3d34a"], blush: true, extras: ["tiara"], details: [["necklace", "#e05a7a"]] },
  Tama: { top: "#7cc26a", pants: "#7cc26a", skirt: true, legs: SKIN, shoes: "#c99a5b", hair: ["twin", "#7a3aa8"], blush: true, details: [["kimono", SKIN, "#3b7d4a"], ["sash", "#f2d16b"], ["dots", "#f19ec2"]] },
  Hibari: { top: "#f2f2f2", pants: "#5b8a7a", shoes: "#5b3a1a", hair: ["twin", "#f3d34a"], blush: true, extras: [["headphones", "#f19ec2"]], details: [["belt", "#e05a7a"], ["dots", "#e07a2f"]] },
  "Catarina Devon": { top: "#c0397a", pants: "#c0397a", skirt: true, legs: SKIN, shoes: K, hair: ["long", "#7a3aa8"], hat: ["tricorne", "#f2f2f2"], extras: ["lips"], details: [["vneck", SKIN], ["stripes", "#f19ec2"], ["hem", "#f2f2f2"]] },
  Wanda: { skin: "#f2c46b", top: "#f2c46b", pants: "#3d6fb6", shoes: "#5b3a1a", hair: ["long", "#f3d34a"], extras: ["sword"], details: [["bikini", "#3fa7d6"], ["belt", "#5b3a1a"]] },
  "Charlotte Brûlée": { top: "#f2f2f2", pants: "#f2f2f2", skirt: true, legs: "#f2f2f2", shoes: "#7a3aa8", hair: ["huge", "#7a3aa8"], extras: [["nose", "#e8b48a"], "stitch"], details: [["collar", "#e05a7a"], ["hem", "#e05a7a"]] },
  "Charlotte Chiffon": { top: "#7ec8f0", pants: "#7ec8f0", skirt: true, legs: SKIN, shoes: "#e05a7a", hair: ["curly", "#f19ec2"], blush: true, extras: ["apron", "lips"], details: [["collar", "#f2f2f2"]] },
  Kujaku: { top: "#e05a7a", pants: "#e05a7a", skirt: true, legs: SKIN, shoes: K, hair: ["long", "#c0392b"], hat: ["beret", "#f19ec2"], coat: "#f2f2f2", extras: ["justice", ["staff", "#c0392b"]], details: [["dots", "#f2f2f2"], ["belt", "#c0392b"]] },
  York: { top: "#f08a24", pants: "#7a3aa8", shoes: "#5b3a1a", hair: ["twin", "#f3d34a"], blush: true, extras: [["fur", "#f5a64a"]], details: [["buttons", "#f2d16b"], ["belt", "#5b3a1a"]] },
  "Saint Manmayer Gunko": { top: "#1e1e2a", pants: "#1e1e2a", legs: "#1e1e2a", shoes: K, hair: ["short", "#3fa7d6"], hat: "beanie", coat: "#f0a0a0", coatInner: "#c0392b", extras: ["stitchmask", ["fur", "#f0a0a0"]], details: [["buttons", "#d4a017"], ["belt", "#1e1e2a", "#d4a017"]] },
  // ── more of the cast ──
  "Tony Tony Chopper": { skin: "#a0673a", top: "#f2d16b", pants: "#3d6fb6", legs: "#a0673a", shoes: "#5b3a1a", hair: ["slick", "#a0673a"], hat: "chopper", blush: true, details: [["buttons", "#d62828"]] },
  Buggy: { top: "#e74c3c", pants: "#f2d16b", shoes: "#3d6fb6", hair: ["long", "#3fa7ff"], hat: "tricorne", coat: "#c0392b", extras: ["bignose", "epaulets"], details: [["stripes", "#f2d16b"], ["pantStripes", "#e74c3c"]] },
  Crocodile: { top: "#3a2a4a", pants: "#3a3a3a", shoes: K, hair: ["slick", K], coat: "#2b2b3a", coatInner: "#7a1f3d", extras: ["stitch", "hook", ["fur", "#5b3a1a"]], details: [["suit", "#e9d8a6", "#d4a017"]] },
  "Charlotte Katakuri": { top: "#3a2a4a", open: true, pants: "#3a2a4a", shoes: K, hair: ["spiky", "#7a1f3d"], extras: [["scarf", "#a8323e"], ["fur", "#f2f2f2"], "club"], details: [["belt", K, "#d4a017"], ["pantStripes", "#5a3a6a"]] },
  Yamato: { top: "#f2f2f2", pants: "#d62828", skirt: true, legs: "#f2f2f2", shoes: K, hair: ["twotone", "#f2f2f2", "#5cb85c"], hat: "horns", extras: ["club"], details: [["kimono", SKIN, "#3a6ea5"], ["sash", "#9a7ad8"], ["dots", "#f2f2f2"]] },
  Marco: { top: "#7a3aa8", open: true, pants: "#3d6fb6", shoes: "#c99a5b", hair: ["tuft", "#f3d34a"], details: [["sash", "#3fa7d6"]] },
  Killer: { top: "#f2f2f2", pants: "#3a6ea5", shoes: K, hair: ["mask"], details: [["dots", "#3a6ea5"], ["belt", K]] },
  "Jewelry Bonney": { top: "#f2f2f2", pants: "#5b3a1a", shoes: K, hair: ["long", "#f19ec2"], hat: ["beret", "#2a9d8f"], coat: "#8b5a2b", details: [["vneck", SKIN], ["belt", "#3a2a1a", "#d4a017"]] },
  Kuzan: { top: "#f2f2f2", pants: "#2b3a67", shoes: K, hair: ["curly", K], coat: "#3a5a3a", extras: ["sleepmask"], details: [["collar", "#7a3aa8"], ["vneck", "#7a3aa8"], ["belt", "#5b3a1a"]] },
  Sakazuki: { top: "#c0392b", pants: "#c0392b", shoes: K, hair: ["slick", K], hat: "marine", coat: "#f2f2f2", extras: ["justice", "epaulets"], details: [["flowers", "#f19ec2", "#2f8f3a"], ["suit", "#f2f2f2"]] },
  Borsalino: { top: "#f2d16b", pants: "#f2d16b", shoes: K, hair: ["slick", K], coat: "#f2f2f2", extras: [["shades", "#f08a24"], "justice"], details: [["stripes", "#e0b84a"], ["pantStripes", "#b8902a"], ["suit", "#f2f2f2", K]] },
  Issho: { top: "#7a3aa8", pants: "#7a3aa8", shoes: "#c99a5b", hair: ["flat", K], coat: "#f2f2f2", extras: ["blind", "justice", "sword"], details: [["kimono", SKIN, "#4a1f6a"], ["sash", "#2b2b3a"]] },
  "Rob Lucci": { top: "#f2f2f2", pants: "#f2f2f2", shoes: "#f2f2f2", hair: ["long", K], hat: ["tophat", "#f2f2f2", "#7a3aa8"], extras: ["goatee", "pigeon"], details: [["suit", "#f2f2f2", "#7a3aa8"], ["buttons", "#c9ccd1"]] },
  "Bartholomew Kuma": { skin: "#c98d5a", top: "#2b2b3a", pants: "#2b2b3a", shoes: K, hair: ["slick", K], hat: ["ears", "#2b2b3a"], coat: K, extras: ["bible", "paws"], details: [["emblem", "#f2f2f2"], ["buttons", "#f2f2f2"]] },
  "Monkey D. Dragon": { top: "#2b2b3a", pants: "#2b2b3a", shoes: K, hair: ["spiky", K], coat: "#2f6b3a", coatInner: "#c0392b", extras: ["tattoo"], details: [["belt", "#5b3a1a"], ["collar", "#c0392b"]] },
  "Gol D. Roger": { top: "#f19ec2", pants: "#2b2b3a", shoes: K, hair: ["slick", K], hat: ["tricorne", "#c0392b"], coat: "#c0392b", coatInner: "#d4a017", extras: [["mustache", K], "epaulets", "sword"], details: [["vneck", "#f2f2f2"], ["sash", "#2b4a8b"]] },
  "Silvers Rayleigh": { top: "#6b8e9a", pants: "#3a3a3a", shoes: "#c99a5b", hair: ["slick", "#f2f2f2"], coat: "#4a4a5a", extras: ["glasses", ["beard", "#f2f2f2"]], details: [["vneck", SKIN], ["belt", "#5b3a1a"]] },
  "Kozuki Oden": { top: "#d4a017", pants: "#3a3a3a", shoes: "#c99a5b", hair: ["topknot", K], extras: ["swords", ["beard", K]], details: [["kimono", SKIN, "#c0392b"], ["sash", "#c0392b"], ["dots", "#f2f2f2"]] },
  Arlong: { skin: "#7a9ab0", top: "#f2d16b", pants: "#3a3a3a", shoes: K, hair: ["slick", K], extras: ["saw", "fangs"], details: [["flowers", "#d62828", "#3a6ea5"]] },
  "Nefertari Vivi": { top: "#f19ec2", pants: "#f19ec2", skirt: true, legs: SKIN, shoes: "#c99a5b", hair: ["ponytail", "#3fa7d6"], blush: true, details: [["vneck", SKIN], ["belt", "#d4a017", "#3fa7d6"], ["hem", "#f2f2f2"]] },
  Enel: { top: SKIN, pants: "#f2f2f2", shoes: "#c99a5b", hair: ["slick", "#f2d16b"], hat: ["bandana", "#f2f2f2"], extras: ["drums", "earrings"], details: [["sash", "#f2d16b"]] },
  Perona: { top: K, pants: K, skirt: true, legs: "#f2f2f2", shoes: K, hair: ["twin", "#f19ec2"], hat: "gothic", blush: true, details: [["collar", "#c0392b"], ["stripes", "#c0392b"], ["hem", "#f2f2f2"], ["dots", "#c0392b"]] },
  Carrot: { top: "#f08a24", pants: "#f08a24", skirt: true, legs: "#f2e6c9", shoes: "#c99a5b", hair: ["short", "#f2d16b"], hat: "bunny", coat: "#4a8a3a", blush: true, details: [["collar", "#f2d16b"], ["belt", "#5b3a1a"]] },
  Tashigi: { top: "#9a7ad8", pants: "#9a7ad8", skirt: true, legs: SKIN, shoes: K, hair: ["short", "#2b3a67"], coat: "#f2f2f2", extras: [["glasses", "#c0392b"], "sword", "justice", "epaulets"], details: [["flowers", "#f19ec2", "#f2f2f2"], ["vneck", SKIN]] },
  Sengoku: { top: K, pants: K, shoes: K, hair: ["afro", K], hat: "marine", coat: "#f2f2f2", extras: [["beard", K], "glasses", "justice", "epaulets"], details: [["suit", "#f2f2f2"]] },
  Bartolomeo: { top: "#c0392b", open: true, pants: "#f2f2f2", shoes: K, hair: ["mohawk", "#5cb85c"], coat: "#7a1f2a", extras: ["fangs", ["fur", "#a8323e"]], details: [["belt", K, "#c9ccd1"], ["pantStripes", "#c0392b"]] },
  Cavendish: { top: "#f2f2f2", pants: "#3a3a3a", shoes: K, hair: ["long", "#f3d34a"], coat: "#7a3aa8", coatInner: "#d4a017", extras: ["rose", "sword"], details: [["suit", "#f2f2f2", "#d4a017"]] },
  Smoker: { top: "#4a6b8a", open: true, pants: "#3a3a3a", shoes: K, hair: ["slick", "#e9e9e9"], coat: "#f2f2f2", extras: ["smoke", "justice", "jitte"], details: [["belt", "#8b5a2b"], ["buttons", "#c9ccd1"]] },
};

// Build a finished grid (rows of color strings or null) from a recipe.
export function drawSprite(r) {
  const g = blank();
  body(g, r);
  for (const d of r.details || []) { const [name, ...a] = [].concat(d); DETAIL[name](g, ...a); }
  const [style, c, c2] = r.hair || ["short", K];
  HAIR[style](g, c, c2);
  for (const h of [].concat(r.hat ? [r.hat] : [])) { const [name, ...a] = [].concat(h); HAT[name](g, ...a); }
  if (r.coat) coat(g, r.coat, r.coatInner);
  if (r.cravat) EXTRA.cravat(g);
  for (const e of r.extras || []) { const [name, ...a] = [].concat(e); EXTRA[name](g, ...a); }
  const hi = scale2x(TALL_ROWS.map((y) => g[y]));
  hiFace(hi, g, r); // head rows are unchanged by the stretch
  return outline(shade(hi));
}

// Scale2x (EPX): doubles the grid, rounding diagonal steps instead of making 2x2 blocks.
function scale2x(g) {
  const H = g.length, W = g[0].length, at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? null : g[y][x]);
  const out = Array.from({ length: H * 2 }, () => Array(W * 2).fill(null));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = g[y][x], a = at(x, y - 1), b = at(x + 1, y), c = at(x - 1, y), d = at(x, y + 1);
    out[2 * y][2 * x] = c === a && c !== d && a !== b ? a : p;
    out[2 * y][2 * x + 1] = a === b && a !== c && b !== d ? b : p;
    out[2 * y + 1][2 * x] = d === c && d !== b && c !== a ? c : p;
    out[2 * y + 1][2 * x + 1] = b === d && b !== a && d !== c ? d : p;
  }
  return out;
}

// The face at 40x56: anime eyes (white, a two-tone iris, a highlight, a lash line) and a mouth, set by the
// character's mood, only where the recipe left the plain eyes and skin showing (not behind masks, shades or hair).
// Moods: [eyes, mouth]. Eyes: open, half (lidded: cool, sly, sleepy), angry (slanted lids and brows), happy (^ ^).
const MOODS = {
  smile: ["open", "smile"], grin: ["open", "grin"], cheer: ["happy", "open"], laugh: ["happy", "grin"],
  smug: ["half", "smirk"], cool: ["half", "flat"], gentle: ["half", "smile"], stern: ["angry", "flat"],
  fierce: ["angry", "grin"], scowl: ["angry", "frown"], pout: ["open", "frown"], cocky: ["open", "smirk"],
};
// Who wears which mood, by personality. Anyone not listed keeps a small smile.
export const CAST_MOODS = {
  grin: ["Monkey D. Luffy", "Franky", "Portgas D. Ace", "Gol D. Roger", "Kozuki Oden", "Yamato", "Bartolomeo", "Monkey D. Garp", "Usopp", "Edward Newgate"],
  laugh: ["Marshall D. Teach", "Buggy", "Tony Tony Chopper", "Charlotte Linlin", "Belo Betty"],
  cheer: ["Carrot", "Conis", "Tama", "Uta", "Shirahoshi", "Makino", "Rebecca", "Otohime", "Hibari", "Brook"],
  smug: ["Trafalgar D. Water Law", "Donquixote Doflamingo", "Crocodile", "Rob Lucci", "Boa Hancock", "Enel", "Jewelry Bonney", "Alvida", "Cavendish", "Sabo", "Vinsmoke Sanji", "Charlotte Brûlée", "Catarina Devon"],
  cool: ["Dracule Mihawk", "Kuzan", "Hina", "Kalifa", "Bartholomew Kuma", "Charlotte Katakuri", "Charlotte Smoothie", "Stussy", "Monet", "Killer", "Boa Sandersonia", "Boa Marigold"],
  gentle: ["Nico Robin", "Marco", "Borsalino", "Silvers Rayleigh", "Vinsmoke Reiju", "Nico Olvia", "Kaya", "Nefertari Vivi", "Kozuki Hiyori", "Viola", "Bell-mère", "Shanks", "Issho"],
  stern: ["Smoker", "Monkey D. Dragon", "Tashigi", "Koby", "Jinbe", "Tsuru", "Kikunojo", "Sengoku"],
  fierce: ["Eustass Kid", "Arlong", "Ulti", "Black Maria", "Kujaku"],
  scowl: ["Sakazuki", "Kaido", "Dr. Kureha", "Saint Manmayer Gunko"],
  pout: ["Perona", "Charlotte Pudding", "Sugar", "Miss Goldenweek"],
  cocky: ["Roronoa Zoro", "Nami", "Nojiko", "Koala", "Baby 5", "Marguerite", "Miss Valentine", "Wanda", "York", "Lilith", "S-Snake", "Charlotte Chiffon"],
};
function hiFace(hi, g, r) {
  const skin = r.skin || SKIN, eye = r.eyes || INK, set = (x, y, c) => { if (hi[y]?.[x] !== undefined) hi[y][x] = c; };
  const onSkin = (x, y, c) => { if (hi[y]?.[x] === skin) hi[y][x] = c; }; // brows and mouths never cover hair, beards or masks
  const [eyes, mouth] = MOODS[r.mood] || MOODS.smile;
  for (const bx of [7, 12]) {
    if (g[8][bx] !== eye || g[9][bx] !== eye) continue; // covered, closed or not drawn
    const x = bx * 2, inner = bx === 7 ? x + 2 : x - 1, outer = bx === 7 ? x - 1 : x + 2, toward = bx === 7 ? 1 : -1;
    if (eyes === "happy") { // closed, curved up: ^ ^
      for (let y = 15; y <= 19; y++) for (let xx = x - 1; xx <= x + 2; xx++) set(xx, y, skin);
      set(x - 1, 18, INK); set(x, 17, INK); set(x + 1, 17, INK); set(x + 2, 18, INK);
      continue;
    }
    for (let y = 16; y <= 19; y++) { set(x - 1, y, "#fbfaf6"); set(x, y, eye); set(x + 1, y, eye); set(x + 2, y, "#fbfaf6"); }
    set(x, 19, tint(eye === INK ? "#3a2a20" : eye, 0.25)); set(x + 1, 19, tint(eye === INK ? "#3a2a20" : eye, 0.25));
    set(x + 1, 16, "#ffffff"); // highlight
    for (let xx = x - 1; xx <= x + 2; xx++) set(xx, 15, INK); // lash line
    set(outer, 16, INK);
    if (eyes === "half") { for (let xx = x - 1; xx <= x + 2; xx++) { set(xx, 15, skin); set(xx, 16, INK); } set(x + 1, 17, "#ffffff"); }
    if (eyes === "angry") { set(inner, 16, INK); set(inner - toward, 16, INK); onSkin(outer, 13, INK); onSkin(x, 13, INK); onSkin(x + 1, 14, INK); onSkin(inner, 14, INK); }
  }
  if (g[10][9] !== skin || g[10][10] !== skin || r.noMouth) return;
  const m = tint(skin, -0.38);
  const draw = {
    smile() { for (const xx of [18, 19, 20, 21]) set(xx, 21, m); set(17, 20, m); set(22, 20, m); },
    grin() { for (let xx = 16; xx <= 23; xx++) onSkin(xx, 20, INK); onSkin(16, 21, INK); onSkin(23, 21, INK); for (let xx = 17; xx <= 22; xx++) set(xx, 21, "#fbfaf6"); for (let xx = 17; xx <= 22; xx++) onSkin(xx, 22, INK); },
    open() { for (let xx = 18; xx <= 21; xx++) set(xx, 20, INK); set(18, 21, INK); set(19, 21, "#8b2a2a"); set(20, 21, "#8b2a2a"); set(21, 21, INK); onSkin(19, 22, INK); onSkin(20, 22, INK); },
    smirk() { for (const xx of [18, 19, 20]) set(xx, 21, m); set(21, 20, m); set(22, 19, m); },
    flat() { for (const xx of [18, 19, 20, 21]) set(xx, 21, m); },
    frown() { for (const xx of [18, 19, 20, 21]) set(xx, 20, m); set(17, 21, m); set(22, 21, m); },
  };
  draw[mouth]();
}
for (const [mood, names] of Object.entries(CAST_MOODS)) for (const n of names) if (RECIPES[n]) RECIPES[n].mood = mood;

// Silhouette shading: the right edge of every shape a shade darker, the left edge a touch lighter.
function shade(g) {
  return g.map((row, y) => row.map((c, x) => {
    if (!c || c === INK || c.length !== 7 || c === "#fbfaf6" || c === "#ffffff") return c;
    if (!row[x + 1] || !row[x + 2]) return tint(c, row[x + 1] ? -0.12 : -0.24); // two-step shadow on the right
    if (!row[x - 1]) return tint(c, 0.14);
    if (!g[y - 1]?.[x]) return tint(c, 0.08); // top edges catch the light
    return c;
  }));
}

// Pick a stable look for the player from their name (like the Jolly Roger), nudged by fighting style.
const hash = (s) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
const pick = (arr, n) => arr[n % arr.length];
// Words from the player's free-text Appearance override the hashed look ("gray hair", "long coat").
const HAIR_WORDS = { black: K, brown: "#5b3a1a", blond: "#f3d34a", gold: "#f3d34a", red: "#c0392b", orange: "#f28c28", pink: "#f19ec2", blue: "#3fa7ff", green: "#5cb85c", gray: "#9a9a9a", grey: "#9a9a9a", silver: "#c9ccd1", white: "#f2f2f2", purple: "#7a3aa8" };
export function playerRecipe(p) {
  const h = hash(p.name || "Pirate");
  const style = String(p.style || "").toLowerCase();
  const look = String(p.appearance || "").toLowerCase();
  const hairWord = look.match(new RegExp(String.raw`\b(${Object.keys(HAIR_WORDS).join("|")})\w*[\w\s-]{0,12}hair`))?.[1];
  const r = baseRecipe(h, style);
  if (/\bbald\b/.test(look)) r.hair[0] = "slick";
  if (HAIR_WORDS[hairWord]) r.hair[1] = HAIR_WORDS[hairWord];
  if (/long hair|mane/.test(look)) r.hair[0] = "long";
  if (/\bcoat\b|cape|cloak/.test(look) && !r.coat) r.coat = K;
  if (/straw hat/.test(look)) r.hat = "straw";
  if (p.race === "fishman" || p.race === "merfolk") r.skin = "#5a9bd5";
  if (p.race === "lunarian") { r.skin = "#8d5a3b"; r.hair[1] = "#f2f2f2"; }
  // Choices made in the look picker win over everything guessed above.
  const l = cleanLook(p.look) || {};
  const oldSkin = r.skin;
  if (l.hair) r.hair[0] = l.hair;
  if (l.hairColor) r.hair[1] = l.hairColor;
  for (const k of ["skin", "top", "pants"]) if (l[k]) r[k] = l[k];
  if ("hat" in l) r.hat = l.hat || null;
  if ("coat" in l) r.coat = l.coat || null;
  if (l.skirt) { r.skirt = true; r.legs = r.skin; }
  r.details = (r.details || []).map((d) => d.map((x) => (x === oldSkin ? r.skin : x))); // open necklines follow the chosen skin
  if (p.gender) outfit(r, kitOutfitFor(p.look, p.gender), kitBody(p.gender, p.look));
  return r;
}
// The pixel version of each portrait outfit (portraitKit.js KIT_OUTFITS), in the Top colour.
function outfit(r, id, body) {
  const t = r.top, belt = ["belt", "#5b3a1a"];
  r.open = false;
  if (id === "vest") { r.open = true; r.details = [["collar", tint(t, 0.3)], belt]; }
  else if (id === "shirt") r.details = [["collar", "#f2f2f2"], ["tie", INK], belt];
  else if (id === "hoodie") r.details = [["hood", tint(t, -0.25)]];
  else if (id === "sweater") r.details = [["ribs", t]];
  else if (id === "jacket") r.details = [["jacket", INK, r.skin], belt];
  else if (id === "kimono") r.details = [["kimono", r.skin, tint(t, -0.35)], ["sash", tint(t, 0.45)]];
  else if (body === "female") { r.top = r.skin; r.details = [["bikini", t], belt]; } // base: bikini top
  else r.details = [["kimono", r.skin, tint(t, -0.35)], ["sash", "#f2d16b"]]; // male base: wrap robe
}
function baseRecipe(h, style) {
  const skin = pick(["#f6c9a0", "#e8b48a", "#c98d5a", "#8d5a3b"], h);
  return {
    skin,
    top: pick(["#d62828", "#2b4a8b", "#2a9d8f", "#6a3d9a", "#f4a261", "#f2f2f2", "#3b7d4a"], h >>> 3),
    pants: pick(["#2b2b3a", "#3d6fb6", "#5b3a1a", "#4a2a7a"], h >>> 6),
    shoes: K,
    hair: [pick(["short", "messy", "spiky", "flat", "long", "slick"], h >>> 9), pick([K, "#5b3a1a", "#f3d34a", "#c0392b", "#3fa7ff", "#f2f2f2", "#5cb85c"], h >>> 12)],
    hat: pick([null, null, ["bandana", "#c0392b"], ["bandana", "#2a9d8f"], "goggles"], h >>> 15),
    coat: h % 3 === 0 ? pick([K, "#8b1e1e", "#2b3a67"], h >>> 18) : null,
    extras: style.includes("sword") ? ["sword"] : [],
    details: [pick([["vneck", skin], ["collar", "#f2f2f2"], ["suit", "#f2f2f2", "#c0392b"], ["kimono", skin, "#1a1a1a"], ["stripes", "#f2f2f2"]], h >>> 20), pick([["belt"], ["sash", "#c0392b"], ["sash", "#f2d16b"], ["buttons"]], h >>> 23)],
  };
}

export const spriteFor = (name) => (RECIPES[name] ? drawSprite(RECIPES[name]) : null);

// Merge a grid into one SVG path per color (a few dozen nodes instead of ~400 rects).
export function spritePaths(grid) {
  const by = new Map();
  grid.forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      const c = row[x];
      let n = 1;
      while (c && row[x + n] === c) n++;
      if (c) by.set(c, (by.get(c) || "") + `M${x} ${y}h${n}v1h-${n}z`);
      x += n;
    }
  });
  return [...by].map(([color, d]) => ({ color, d }));
}

// Named characters use their recipe; anyone else (a nameless Marine, a minor pirate) gets a stable
// generated look so every fight has someone on stage. Cached: grids never change for a name.
const cache = new Map();
export function spriteOf(name, person) {
  const key = person ? `player:${person.name}|${person.appearance}|${person.race}|${person.style}|${person.gender}|${JSON.stringify(person.look || {})}` : name;
  if (!cache.has(key)) cache.set(key, spritePaths(person ? drawSprite(playerRecipe(person)) : RECIPES[name] ? drawSprite(RECIPES[name]) : drawSprite(playerRecipe({ name }))));
  return cache.get(key);
}

// The player's ship for the sea chart: sail, mast, a black flag trailing left (so it sails right) and
// a hull with portholes. Drawn once.
let shipCache = null;
export function shipPaths() {
  if (shipCache) return shipCache;
  const g = blank();
  fill(g, 6, 5, 12, 5, "#f4ecd8"); fill(g, 5, 6, 13, 11, "#f4ecd8"); fill(g, 6, 12, 12, 12, "#f4ecd8"); // sail
  fill(g, 5, 8, 13, 8, "#c0392b"); // stripe
  fill(g, 9, 1, 9, 14, "#5b3a1a"); // mast
  fill(g, 5, 1, 8, 3, "#151515"); put(g, 6, 2, "#f2f2f2"); put(g, 7, 2, "#f2f2f2"); // Jolly Roger
  fill(g, 2, 14, 17, 15, "#8b5a2b"); put(g, 1, 13, "#8b5a2b"); put(g, 18, 13, "#8b5a2b"); // deck and bow/stern
  fill(g, 3, 16, 16, 17, "#7a4a22"); fill(g, 5, 18, 14, 18, "#6b3f1d"); // hull
  for (const x of [6, 9, 12]) put(g, x, 16, "#2b1d10"); // portholes
  shipCache = spritePaths(outline(shade(g)));
  return shipCache;
}

// Choices for the player's own sprite (character creation and Bounty & Profile). Each is [label, value].
export const LOOK = {
  hair: [["Short", "short"], ["Messy", "messy"], ["Spiky", "spiky"], ["Flat", "flat"], ["Slicked back", "slick"], ["Long", "long"], ["Ponytail", "ponytail"], ["Twin tails", "twin"], ["Curly", "curly"], ["Afro", "afro"], ["Over one eye", "side"], ["Mohawk", "mohawk"], ["Topknot", "topknot"], ["Flame", "flame"]],
  hairColor: [["Black", K], ["Brown", "#5b3a1a"], ["Caramel", "#c99a5b"], ["Blond", "#f3d34a"], ["Orange", "#f28c28"], ["Red", "#c0392b"], ["Pink", "#f19ec2"], ["Purple", "#7a3aa8"], ["Blue", "#3fa7ff"], ["Navy", "#2b3a67"], ["Green", "#5cb85c"], ["Gray", "#9a9a9a"], ["White", "#f2f2f2"]],
  skin: [["Fair", "#f9d3c0"], ["Light", "#f6c9a0"], ["Tan", "#e8b48a"], ["Brown", "#c98d5a"], ["Dark", "#8d5a3b"], ["Fish-Man blue", "#5a9bd5"]],
  top: [["Red", "#d62828"], ["Orange", "#f08a24"], ["Yellow", "#f2d16b"], ["Green", "#3b7d4a"], ["Teal", "#2a9d8f"], ["Blue", "#2b4a8b"], ["Purple", "#6a3d9a"], ["Pink", "#f19ec2"], ["White", "#f2f2f2"], ["Gray", "#6b6b78"], ["Black", "#24222e"], ["Brown", "#8b5a2b"]],
  hat: [["None", ""], ["Straw hat", "straw"], ["Cowboy hat", "cowboy"], ["Top hat", "tophat"], ["Bandana", "bandana"], ["Beret", "beret"], ["Marine cap", "marine"], ["Goggles", "goggles"], ["Horns", "horns"], ["Bunny ears", "bunny"], ["Crown", "crown"], ["Pirate hat", "tricorne"], ["Captain's hat", "bicorne"], ["Gothic hat", "gothic"]],
  coat: [["None", ""], ["Black", K], ["White", "#f2f2f2"], ["Red", "#8b1e1e"], ["Navy", "#2b3a67"], ["Green", "#2f6b3a"], ["Purple", "#7a3aa8"], ["Brown", "#8b5a2b"]],
};
LOOK.pants = LOOK.top;
// The portrait kit's hairstyle (portraitKit.js); which ones a character can pick depends on their body.
LOOK.kitHair = [...KIT.male, ...KIT.female].map(([id, label]) => [label, id]);
LOOK.body = [["Male face", "male"], ["Female face", "female"]];
LOOK.kitTop = [...KIT_OUTFITS.male, ...KIT_OUTFITS.female].map(([id, label]) => [label, id]);

// Keeps only known choices (saves can be imported, so this is a trust boundary).
export function cleanLook(look) {
  if (!look || typeof look !== "object") return undefined;
  const out = {};
  for (const k of Object.keys(LOOK)) if (LOOK[k].some(([, v]) => v === look[k])) out[k] = look[k];
  if (look.skirt === true) out.skirt = true;
  return Object.keys(out).length ? out : undefined;
}
