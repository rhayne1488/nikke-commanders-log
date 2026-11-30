// Per-character exposure for the pixel portraits: [CSS brightness, CSS contrast]. Set by reviewing every
// major character's portrait side by side (the wiki blocks reading image pixels, so this is a by-eye
// pass, not a measurement). Anyone missing here needs no correction. Numbers only, no images.
const DARK = [1.3, 1.02];
const VERY_DARK = [1.65, 1.05];
const BRIGHT = [0.88, 1.08];
const VERY_BRIGHT = [0.8, 1.12];

export const PORTRAIT_TONE = {
  // too dark
  "Marshall D. Teach": VERY_DARK, Kaido: VERY_DARK, King: VERY_DARK, Loki: VERY_DARK,
  "Dracule Mihawk": [1.3, 1.02], "Black Maria": [1.3, 1.02], "Jesus Burgess": [1.35, 1.03], "Bartholomew Kuma": [1.3, 1.02],
  "Eustass Kid": DARK, Sabo: DARK, "Dr. Kureha": DARK, Crocodile: DARK, Jack: DARK, "Saint Jaygarcia Saturn": DARK,
  "Saint Figarland Garling": DARK, Harald: DARK, Emet: DARK, "S-Bear": DARK, "Benn Beckman": DARK, Yasopp: DARK,
  Shanks: [1.15, 1], "Kozuki Hiyori": [1.12, 1], "Roronoa Zoro": [1.08, 1], Kuzan: [1.15, 1], "Monkey D. Dragon": [1.15, 1],
  Arlong: [1.1, 1], Shiryu: [1.1, 1], "Saint Topman Warcury": [1.15, 1], "Scopper Gaban": [1.15, 1], Buggy: [1.15, 1],
  // too bright / washed out
  Kaya: [0.85, 1.15], "Joy Boy": VERY_BRIGHT, Tsuru: VERY_BRIGHT, Shirahoshi: [0.85, 1.1], Shiki: [0.85, 1.1],
  "Charlotte Smoothie": [0.85, 1.1], Monet: [0.85, 1.1], Uta: BRIGHT, Kalifa: BRIGHT, Conis: BRIGHT, Koby: BRIGHT,
  Stussy: BRIGHT, Hibari: [0.9, 1.06], Marco: BRIGHT, "Rob Lucci": BRIGHT, "Saint Ethanbaron V. Nusjuro": BRIGHT, Otohime: BRIGHT,
  "Monkey D. Garp": [0.9, 1.08], "Silvers Rayleigh": [0.9, 1.06], Queen: [0.9, 1.06], Imu: [0.9, 1.1], Nekomamushi: [0.9, 1.06],
  Enel: [0.9, 1.06], Rebecca: [0.9, 1.05], "S-Snake": [0.92, 1.05], Smoker: [0.92, 1.05], "Donquixote Doflamingo": [0.92, 1.05],
  "Boa Hancock": [0.92, 1.05],
};

// Head-and-shoulders crops for art the automatic crop misses: [face center x, top y, crop width], each
// a fraction of the picture. Anyone missing here uses the automatic crop in art.jsx.
export const PORTRAIT_CROP = {
  Monet: [0.56, 0, 0.36], "Black Maria": [0.5, 0.04, 0.46], Shirahoshi: [0.42, 0.02, 0.42], Koala: [0.5, 0.02, 0.46],
};
