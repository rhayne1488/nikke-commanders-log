// The player's pixel portrait kit (120x132): a base face per body, a grey hair layer per style tinted to the
// chosen hair colour, and accessories kept in their own colours. Pure logic here (testable); images load in art.jsx.

// Each body only gets the styles drawn to fit its face.
export const KIT = {
  male: [["flat", "Close crop"], ["messy", "Messy"], ["spiky", "Wild spikes"], ["slick", "Slicked back"], ["side", "Over one eye"], ["short", "Short & soft"], ["afro", "Afro"], ["shaggy", "Shaggy"]],
  female: [["wavy", "Long & wavy"], ["long", "Long & straight"], ["ponytail", "Ponytail"], ["twin", "Twin tails"]],
};
export const KIT_IDS = [...KIT.male, ...KIT.female].map(([id]) => id);
// Styles that come with their own accessory (goggles, bandana, sunglasses, horns).
export const KIT_ACC = new Set(["spiky", "short", "long", "ponytail"]);
// The chibi sprite's hair for each portrait style, so the two stay alike.
export const KIT_TO_SPRITE = { flat: "flat", messy: "messy", spiky: "spiky", slick: "slick", side: "side", short: "short", afro: "afro", shaggy: "messy", wavy: "long", long: "long", ponytail: "ponytail", twin: "twin" };
// Older saves only have the sprite hair: pick the nearest portrait style for the body.
const FROM_SPRITE = {
  male: { flat: "flat", messy: "messy", spiky: "spiky", flame: "spiky", slick: "slick", side: "side", short: "short", afro: "afro", curly: "shaggy", long: "shaggy", ponytail: "shaggy", twin: "shaggy", mohawk: "spiky", topknot: "slick", tuft: "flat" },
  female: { long: "long", ponytail: "ponytail", twin: "twin", curly: "wavy", side: "long", messy: "wavy", short: "wavy", afro: "wavy" },
};

// Outfits per body ("base" = the clothes drawn with the base face); tinted by the Top colour.
export const KIT_OUTFITS = {
  male: [["base", "Wrap robe"], ["vest", "Open shirt"], ["shirt", "Collared shirt & tie"], ["hoodie", "Hoodie"]],
  female: [["base", "Bikini top"], ["sweater", "Sweater"], ["jacket", "Crop top & jacket"], ["kimono", "Kimono"]],
};
// Every hat from the look picker has a portrait version. Real hats hide the hair above their brim; the
// rest (goggles, horns, ears, crown) sit on top of it. Female heads sit 4px higher.
export const KIT_HATS = ["straw", "cowboy", "tophat", "bandana", "beret", "marine", "goggles", "horns", "bunny", "crown", "tricorne", "bicorne", "gothic"];
export const HAT_COVERS = new Set(["straw", "cowboy", "tophat", "bandana", "beret", "marine", "tricorne", "bicorne", "gothic"]);
export const hatOffset = (body) => (body === "female" ? -4 : 0);
export function kitOutfitFor(look, gender) {
  const list = KIT_OUTFITS[kitBody(gender, look)];
  return list.some(([k]) => k === look?.kitTop) ? look.kitTop : "base";
}
// Hats can come as an id or [id, colour] (sprite recipes); only the id matters for the portrait.
export const hatId = (hat) => { const id = Array.isArray(hat) ? hat[0] : hat; return KIT_HATS.includes(id) ? id : null; };

// Male and female characters get their face; nonbinary characters choose one (look.body), male by default.
export const kitBody = (gender, look) => (gender === "Female" ? "female" : gender === "Male" ? "male" : look?.body === "female" ? "female" : "male");
export function kitHairFor(look, gender) {
  const body = kitBody(gender, look);
  const ok = (id) => KIT[body].some(([k]) => k === id);
  if (ok(look?.kitHair)) return look.kitHair;
  return FROM_SPRITE[body][look?.hair] || KIT[body][0][0];
}

const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgbHsl = ([r, g, b]) => {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
};
const hslRgb = (h, s, l) => {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r, g, b].map((v) => Math.round((v + m) * 255));
};
export { rgbHsl };

// Five shades for the grey hair levels (outline, shadow, mid, light, shine) from one hair colour. Very dark
// colours are lifted a little so black hair still shows its shading; darker steps lean cooler.
export function hairRamp(hex) {
  const [h, s, l0] = rgbHsl(hexRgb(hex));
  const l = Math.max(0.2, Math.min(0.9, l0));
  return [
    hslRgb((h + 350) % 360, Math.min(1, s * 0.7), Math.max(0.05, l * 0.22)),
    hslRgb((h + 354) % 360, s, l * 0.62),
    hslRgb(h, s, l),
    hslRgb((h + 6) % 360, s, l + (1 - l) * 0.18),
    hslRgb((h + 10) % 360, s * 0.85, l + (1 - l) * 0.5),
  ];
}
// The grey levels the hair layers are drawn in, darkest first.
export const HAIR_GREYS = [0x14, 0x5a, 0x8c, 0xbc, 0xf4];
export const hairLevel = (grey) => HAIR_GREYS.reduce((best, g, i) => (Math.abs(g - grey) < Math.abs(HAIR_GREYS[best] - grey) ? i : best), 0);

// Recolour a shaded pixel from one base colour to another, keeping its shading (channel ratios).
export function retint([r, g, b], base, target) {
  return [r, g, b].map((v, i) => Math.max(0, Math.min(255, Math.round((v / Math.max(1, base[i])) * target[i]))));
}
// Skin on the base faces: warm, mid-to-light, not the ink lines, lips or eye whites.
export const isSkin = (rgb) => { const [h, s, l] = rgbHsl(rgb); return h >= 10 && h <= 45 && s >= 0.2 && l >= 0.42 && l <= 0.95; };
export { hexRgb };
