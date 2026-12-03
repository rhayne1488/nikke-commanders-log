// Original, code-drawn scene art (no official One Piece images): an island postcard for the first
// arrival at each location, and a portrait card for the first meeting with a famous character.
import { useEffect, useRef, useState } from "react";
import { FACTIONS, LOCATIONS, SEAS } from "./data/world.js";
import { useWikiImage } from "./wikiImages.js";
import { cleanFlag, flagFromSeed } from "./data/flags.js";
import { SPRITE_H, SPRITE_W, cleanLook, playerRecipe, spriteOf } from "./sprites.js";
import { HAT_COVERS, KIT_ACC, hairLevel, hairRamp, hatId, hatOffset, hexRgb, isSkin, kitBody, kitHairFor, kitOutfitFor, retint, rgbHsl } from "./portraitKit.js";
const KIT_W = 120, KIT_H = 132;

const BIOME = {
  dawn: "village", shimotsuki: "village", orange: "village", syrup: "village", cocoyasi: "village", ilusia: "town",
  shells: "fortress", loguetown: "town", baratie: "ship", spidermiles: "ruins", flevance: "ruins", ohara: "ruins",
  lvneel: "town", minion: "snow", germa: "ship", baterilla: "village", karate: "village", sorbet: "town",
  reverse: "mountain", twincape: "mountain", whisky: "desert", littlegarden: "jungle", drum: "snow", alabasta: "desert",
  jaya: "pirate", skypiea: "sky", longring: "jungle", water7: "water", enieslobby: "fortress", thriller: "ghost",
  kuraigana: "ghost", sabaody: "mangrove", marineford: "fortress", amazonlily: "jungle", impeldown: "fortress",
  momoiro: "sweets", maryGeoise: "fortress", fishman: "undersea", newmarineford: "fortress", punkhazard: "hazard",
  dressrosa: "town", zou: "elephant", wholecake: "sweets", wano: "wano", onigashima: "wano", egghead: "egghead",
  elbaf: "elbaf", hachinosu: "pirate", karaibari: "pirate", sphinx: "village", lodestar: "mystic", laughtale: "mystic",
};

// [sky top, sky bottom, sea, land]
const PALETTE = {
  village: ["#7ec8f0", "#fde2b8", "#2a7fb8", "#6aa84f"], town: ["#86b9e6", "#f9d9a8", "#2a6fa8", "#b08d6a"],
  fortress: ["#4b5d77", "#c7c9d3", "#1f4e79", "#6f6f78"], ship: ["#8fd3fe", "#ffe6b3", "#2276b5", "#8b5a2b"],
  ruins: ["#3b2f4a", "#c98b6b", "#20435e", "#5d4b42"], snow: ["#9fb8d8", "#eef3fb", "#3f6f9c", "#f4f7fb"],
  mountain: ["#5fa8e0", "#fbd3a1", "#1e66a8", "#8c3b3b"], desert: ["#f5b971", "#ffe8b0", "#2c87b8", "#e2b866"],
  jungle: ["#6cc2a8", "#f4f0b0", "#1d7d8c", "#2f7d32"], pirate: ["#e58f65", "#f9d8a6", "#1f5f8b", "#7a5230"],
  sky: ["#bfe6ff", "#ffffff", "#ffffff", "#ffffff"], water: ["#7ec8f0", "#e6f4ff", "#3aa0d8", "#c9a37a"],
  ghost: ["#1b1530", "#4a3b6b", "#141a2e", "#2c2440"], mangrove: ["#9be3d0", "#f6ffe0", "#3c9ab8", "#5e7f3a"],
  undersea: ["#062a4a", "#0f6fa0", "#062a4a", "#e07a9a"], sweets: ["#ffc3e1", "#fff2c7", "#ff9ccf", "#a0522d"],
  hazard: ["#5b6c8f", "#f2b38a", "#2d5f8a", "#c0392b"], elephant: ["#8ec5e8", "#f2e6c9", "#2a6f9b", "#8d8d8d"],
  wano: ["#f4a6a6", "#ffe9d6", "#2a5d8f", "#3b6e3b"], egghead: ["#8fe3ff", "#f8f8ff", "#2b7bbf", "#e9e4d4"],
  elbaf: ["#9cc9ff", "#e8ffe0", "#2a6aa8", "#4c7d2a"], mystic: ["#2c1b4e", "#f6c66b", "#1b2f57", "#c9a227"],
};

const Feature = ({ biome, land }) => {
  switch (biome) {
    case "village": return <g>{[0, 1, 2].map((i) => <g key={i} transform={`translate(${250 + i * 45} ${128 - i * 4})`}><rect width="34" height="26" fill="#f3e3c3" /><polygon points="-4,0 17,-16 38,0" fill="#b5523b" /></g>)}<g transform="translate(400 96)"><rect x="-5" width="10" height="50" fill="#e8d7b0" /><g fill="#fff">{[0, 90, 180, 270].map((a) => <rect key={a} x="-3" y="-28" width="6" height="28" transform={`rotate(${a + 20})`} />)}</g></g></g>;
    case "town": return <g fill="#e9d2b4">{[0, 1, 2, 3, 4].map((i) => <rect key={i} x={230 + i * 30} y={92 + (i % 2) * 18} width="26" height={64 - (i % 2) * 18} />)}<rect x="300" y="70" width="18" height="40" fill="#c9a37a" /></g>;
    case "fortress": return <g fill="#9aa0ab"><rect x="230" y="104" width="160" height="52" /><rect x="292" y="58" width="36" height="98" />{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <rect key={i} x={230 + i * 20} y="96" width="10" height="8" />)}<path d="M310 58 V30 l26 8 l-26 8" fill="#f4f4f4" stroke="#555" /></g>;
    case "ship": return <g><path d="M240 140 h150 l-20 26 h-110 z" fill="#8b5a2b" /><rect x="310" y="70" width="5" height="70" fill="#5b3a1a" /><path d="M318 74 q40 30 0 60 z" fill="#fff" /><path d="M306 74 q-40 30 0 60 z" fill="#f2f2f2" /></g>;
    case "ruins": return <g fill="#7a6a5e">{[0, 1, 2, 3].map((i) => <rect key={i} x={250 + i * 38} y={104 + (i % 2) * 20} width="14" height={52 - (i % 2) * 20} />)}<rect x="244" y="96" width="70" height="10" transform="rotate(-8 244 96)" /><g fill="#777" opacity=".5"><circle cx="300" cy="60" r="16" /><circle cx="320" cy="44" r="12" /></g></g>;
    case "snow": return <g><polygon points="220,156 290,60 360,156" fill="#e8eef6" /><polygon points="300,156 360,82 430,156" fill="#dfe7f2" /><polygon points="275,82 290,60 305,82" fill="#fff" /><g fill="#fff">{[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => <circle key={i} cx={120 + i * 50} cy={20 + (i * 37) % 60} r="2.5" />)}</g></g>;
    case "mountain": return <g><polygon points="250,160 300,20 350,160" fill={land} /><path d="M300 20 v140" stroke="#2a7fb8" strokeWidth="6" /><rect x="380" y="100" width="12" height="56" fill="#fff" /><polygon points="378,100 386,88 394,100" fill="#c0392b" /></g>;
    case "desert": return <g><ellipse cx="300" cy="150" rx="140" ry="22" fill="#e9c27a" /><rect x="275" y="98" width="50" height="40" fill="#f1e1c0" /><circle cx="300" cy="98" r="22" fill="#f1e1c0" /><rect x="262" y="84" width="8" height="54" fill="#f1e1c0" /><rect x="330" y="84" width="8" height="54" fill="#f1e1c0" /></g>;
    case "jungle": return <g>{[0, 1, 2, 3].map((i) => <g key={i} transform={`translate(${240 + i * 45} 150)`}><rect x="-3" y="-60" width="6" height="60" fill="#6b4423" /><circle cy="-62" r={22 + (i % 2) * 6} fill="#2e8b3a" /></g>)}</g>;
    case "pirate": return <g><rect x="250" y="110" width="110" height="46" fill="#7a5230" /><polygon points="244,110 305,82 366,110" fill="#5a3a20" /><rect x="380" y="70" width="4" height="86" fill="#333" /><rect x="384" y="72" width="34" height="22" fill="#111" /><circle cx="401" cy="81" r="6" fill="#eee" /></g>;
    case "sky": return <g><ellipse cx="300" cy="150" rx="160" ry="26" fill="#fff" /><ellipse cx="240" cy="140" rx="60" ry="22" fill="#f4fbff" /><ellipse cx="360" cy="138" rx="70" ry="24" fill="#f4fbff" /><path d="M300 126 v-60" stroke="#b08d57" strokeWidth="6" /><rect x="286" y="58" width="28" height="18" fill="#d4af37" /></g>;
    case "water": return <g><rect x="230" y="120" width="160" height="36" fill="#c9a37a" /><rect x="255" y="90" width="110" height="32" fill="#d8b88f" /><rect x="280" y="62" width="60" height="30" fill="#e6caa0" /><path d="M310 62 v-20" stroke="#7ec8f0" strokeWidth="8" /><path d="M300 44 q10 -14 20 0" stroke="#7ec8f0" strokeWidth="4" fill="none" /></g>;
    case "ghost": return <g><circle cx="470" cy="46" r="22" fill="#f1f1d0" /><path d="M220 150 h180 l-15 -60 h-150 z" fill="#2a2140" /><rect x="300" y="40" width="6" height="52" fill="#2a2140" /><path d="M250 50 q8 -8 16 0 q8 -8 16 0" stroke="#000" strokeWidth="3" fill="none" /></g>;
    case "mangrove": return <g><path d="M300 160 q-10 -80 0 -120 q10 40 0 120" fill="#6b4f2a" /><circle cx="300" cy="40" r="46" fill="#5e9e3a" />{[0, 1, 2, 3, 4].map((i) => <circle key={i} cx={240 + i * 30} cy={110 - i * 12} r={6 + (i % 3) * 3} fill="none" stroke="#fff" strokeWidth="2" opacity=".8" />)}</g>;
    case "undersea": return <g><ellipse cx="300" cy="110" rx="130" ry="70" fill="#9fe3ff" opacity=".25" stroke="#bff" /><rect x="270" y="90" width="60" height="66" fill="#f6b3c8" /><circle cx="300" cy="86" r="24" fill="#f6b3c8" />{[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} cx={130 + i * 70} cy={30 + (i * 23) % 50} r="5" fill="none" stroke="#bff" />)}</g>;
    case "sweets": return <g><rect x="260" y="120" width="80" height="36" fill="#ffd1e8" /><rect x="272" y="92" width="56" height="30" fill="#fff2a8" /><rect x="284" y="68" width="32" height="26" fill="#c3f0ff" /><circle cx="300" cy="62" r="8" fill="#ff4d6d" /><circle cx="380" cy="120" r="16" fill="#ff8fab" stroke="#fff" strokeWidth="4" /></g>;
    case "hazard": return <g><polygon points="230,156 300,60 300,156" fill="#c0392b" /><polygon points="300,60 370,156 300,156" fill="#eaf2fb" /><circle cx="285" cy="60" r="10" fill="#f39c12" opacity=".7" /></g>;
    case "elephant": return <g fill="#8d8d8d"><ellipse cx="300" cy="80" rx="120" ry="60" /><rect x="200" y="110" width="30" height="60" /><rect x="370" y="110" width="30" height="60" /><path d="M190 70 q-30 40 -10 100" stroke="#8d8d8d" strokeWidth="18" fill="none" /><g fill="#2f7d32"><circle cx="270" cy="24" r="16" /><circle cx="310" cy="20" r="18" /></g></g>;
    case "wano": return <g><g transform="translate(300 156)">{[0, 1, 2].map((i) => <g key={i}><rect x={-30 + i * 6} y={-30 - i * 28} width={60 - i * 12} height="22" fill="#e9d8c4" /><polygon points={`${-42 + i * 6},${-30 - i * 28} 0,${-48 - i * 28} ${42 - i * 6},${-30 - i * 28}`} fill="#2d3e50" /></g>)}</g><g fill="#ffb7c5">{[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} cx={200 + i * 40} cy={70 + (i % 2) * 20} r="5" />)}</g><path d="M400 156 v-50 M440 156 v-50 M392 110 h56 M396 118 h48" stroke="#c0392b" strokeWidth="6" /></g>;
    case "egghead": return <g><ellipse cx="300" cy="96" rx="58" ry="72" fill="#fdfdf6" stroke="#cfd8dc" strokeWidth="4" /><path d="M244 112 q56 -20 112 0" stroke="#90caf9" strokeWidth="4" fill="none" /><circle cx="300" cy="70" r="8" fill="#90caf9" /></g>;
    case "elbaf": return <g><rect x="285" y="40" width="30" height="120" fill="#6b4423" /><circle cx="300" cy="40" r="70" fill="#3f7d20" /><circle cx="250" cy="60" r="40" fill="#4c8c2a" /><circle cx="355" cy="58" r="44" fill="#4c8c2a" /></g>;
    case "mystic": return <g><circle cx="300" cy="80" r="50" fill="#f6c66b" opacity=".35" /><circle cx="300" cy="80" r="26" fill="#ffe8a3" /><path d="M220 156 l80 -40 l80 40 z" fill="#c9a227" /></g>;
    default: return null;
  }
};

// Sky, sky, sea, land colors for a location (used by the fight stage backdrop).
export const sceneColors = (loc) => PALETTE[BIOME[loc] || "village"];

// A pixel-art character. `person` (the player object) builds their look from the Appearance text.
export function PixelSprite({ name, person, label, className = "" }) {
  return (
    <svg className={`op-pixel ${className}`} viewBox={`0 0 ${SPRITE_W} ${SPRITE_H}`} shapeRendering="crispEdges" role="img" aria-label={label || name}>
      {spriteOf(name, person).map((p) => <path key={p.color} d={p.d} fill={p.color} />)}
    </svg>
  );
}

export function SceneArt({ loc }) {
  const l = LOCATIONS[loc];
  const biome = BIOME[loc] || "village";
  const [top, bottom, sea, land] = PALETTE[biome];
  const id = `sky-${loc}`;
  return (
    <svg className="op-scene" viewBox="0 0 600 200" role="img" aria-label={`Illustration of ${l?.name}`}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={top} /><stop offset="1" stopColor={bottom} /></linearGradient></defs>
      <rect width="600" height="200" fill={`url(#${id})`} />
      {biome !== "undersea" && biome !== "ghost" && biome !== "mystic" && <circle cx="90" cy="50" r="24" fill="#fff6c9" opacity=".9" />}
      <rect y="150" width="600" height="50" fill={sea} />
      {biome !== "sky" && <path d="M150 158 q150 -40 300 0 z" fill={land} />}
      <Feature biome={biome} land={land} />
      <path d="M0 170 q30 -8 60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0" stroke="#fff" strokeOpacity=".5" strokeWidth="3" fill="none" />
    </svg>
  );
}

const FACTION_COLOR = {
  marines: "#1f4e79", sword: "#1f4e79", worldgov: "#2c3e50", cp: "#222", celestial: "#bfa14a", knights: "#7d6b2f",
  revolutionary: "#7a1f1f", strawhat: "#c0392b", redhair: "#8e1b1b", blackbeard: "#1b1b1b", bigmom: "#c2185b",
  beasts: "#4a148c", crossguild: "#6d4c41", kuja: "#ad1457", wano: "#b71c1c", fishman: "#00838f", mink: "#8d6e63",
  elbaf: "#33691e", roger: "#bf360c", whitebeard: "#455a64", heart: "#f9a825", kid: "#b71c1c",
};

export function PortraitArt({ c }) {
  const color = FACTION_COLOR[c.faction] || "#37474f";
  const initials = c.name.replace(/["“”]/g, "").split(/\s+/).filter((w) => /^[A-Z]/.test(w)).map((w) => w[0]).join("").slice(0, 3);
  return (
    <svg className="op-portrait" viewBox="0 0 120 150" role="img" aria-label={`Portrait card for ${c.name}`}>
      <rect width="120" height="150" rx="8" fill={color} />
      <circle cx="60" cy="58" r="26" fill="rgba(255,255,255,.18)" />
      <path d="M18 130 q42 -50 84 0 z" fill="rgba(255,255,255,.18)" />
      <text x="60" y="66" textAnchor="middle" fontSize="22" fontWeight="bold" fill="#fff" fontFamily="Georgia, serif">{initials}</text>
      <rect x="8" y="128" width="104" height="16" rx="3" fill="rgba(0,0,0,.35)" />
      <text x="60" y="140" textAnchor="middle" fontSize="9" fill="#ffd166" fontFamily="Georgia, serif">{(FACTIONS[c.faction]?.name || "").slice(0, 22)}</text>
    </svg>
  );
}

// ── The player's portrait kit (portraitKit.js): base face + tinted hair + accessory, composed on a canvas. ──
const KIT_IMGS = import.meta.glob("./portraitKit/*.png", { eager: true, query: "?url", import: "default" });
const kitPixels = new Map(); // file name -> Promise<Uint8ClampedArray | null>
function kitLayer(name) {
  if (!kitPixels.has(name)) kitPixels.set(name, new Promise((res) => {
    const src = KIT_IMGS[`./portraitKit/${name}.png`];
    if (!src) return res(null);
    const img = new Image();
    img.onload = () => { const c = document.createElement("canvas"); c.width = KIT_W; c.height = KIT_H; const g = c.getContext("2d"); g.drawImage(img, 0, 0); res(g.getImageData(0, 0, KIT_W, KIT_H).data); };
    img.onerror = () => res(null);
    img.src = src;
  }));
  return kitPixels.get(name);
}
const kitDone = new Map(); // look key -> data URL
export async function composeKit(person) {
  const look = cleanLook(person.look) || {};
  const body = kitBody(person.gender, look), hair = kitHairFor(look, person.gender);
  const recipe = playerRecipe(person);
  const hairHex = look.hairColor || recipe.hair[1] || "#1a1a1a";
  const outfit = kitOutfitFor(look, person.gender);
  const hat = hatId(look.hat !== undefined ? look.hat : recipe.hat);
  const coatHex = look.coat !== undefined ? look.coat : recipe.coat;
  const [clothes, face, hairPx, acc, topPx, coatPx, hatPx] = await Promise.all([outfit === "base" ? kitLayer(`clothes_${body}`) : null, kitLayer(`face_${body}`), kitLayer(`hair_${hair}`),
    KIT_ACC.has(hair) ? kitLayer(`acc_${hair}`) : null, outfit === "base" ? null : kitLayer(`top_${outfit}`), coatHex ? kitLayer(`coat_${body}`) : null, hat ? kitLayer(`hat_${hat}`) : null]);
  if (!face || !hairPx) return null;
  const out = new ImageData(KIT_W, KIT_H), o = out.data;
  const put = (i, [r, g, b]) => { o[i] = r; o[i + 1] = g; o[i + 2] = b; o[i + 3] = 255; };
  const mostCommon = (px, test) => { const n = new Map(); for (let i = 0; i < px.length; i += 4) if (px[i + 3] && test([px[i], px[i + 1], px[i + 2]])) { const k = (px[i] << 16) | (px[i + 1] << 8) | px[i + 2]; n.set(k, (n.get(k) || 0) + 1); } const k = [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0; return [(k >> 16) & 255, (k >> 8) & 255, k & 255]; };
  // Clothes take the chosen top colour; skin takes the chosen skin; both keep their shading.
  if (clothes) { const base = mostCommon(clothes, (c) => rgbHsl(c)[2] > 0.3), top = look.top && hexRgb(look.top); for (let i = 0; i < o.length; i += 4) if (clothes[i + 3]) { const c = [clothes[i], clothes[i + 1], clothes[i + 2]]; put(i, top && rgbHsl(c)[2] > 0.25 ? retint(c, base, top) : c); } }
  const skinBase = mostCommon(face, isSkin), skin = look.skin && hexRgb(look.skin);
  for (let i = 0; i < o.length; i += 4) if (face[i + 3]) { const c = [face[i], face[i + 1], face[i + 2]]; put(i, skin && isSkin(c) ? retint(c, skinBase, skin) : c); }
  // Outfit and coat are grey layers like the hair, tinted to the Top and Coat colours.
  const greyLayer = (px, hex) => { const r = hairRamp(hex); for (let i = 0; i < o.length; i += 4) if (px[i + 3]) put(i, r[hairLevel(px[i])]); };
  if (topPx) greyLayer(topPx, look.top || recipe.top || "#d62828");
  if (coatPx) greyLayer(coatPx, coatHex);
  // A real hat hides the hair above its brim, column by column (the hat layer is shifted up on female heads).
  const dy = hatOffset(body), hatAt = (x, y) => { const yy = y - dy; return hatPx && yy >= 0 && yy < KIT_H && hatPx[(yy * KIT_W + x) * 4 + 3]; };
  const brim = new Int16Array(KIT_W).fill(-1);
  if (hatPx && HAT_COVERS.has(hat)) for (let x = 0; x < KIT_W; x++) for (let y = 0; y < KIT_H; y++) if (hatAt(x, y)) brim[x] = y;
  const ramp = hairRamp(hairHex);
  for (let i = 0; i < o.length; i += 4) { const p = i / 4, x = p % KIT_W, y = (p / KIT_W) | 0; if (hairPx[i + 3] && !(brim[x] >= 0 && y < brim[x] - 2)) put(i, ramp[hairLevel(hairPx[i])]); }
  if (acc) for (let i = 0; i < o.length; i += 4) if (acc[i + 3]) put(i, [acc[i], acc[i + 1], acc[i + 2]]);
  if (hatPx) for (let y = 0; y < KIT_H; y++) for (let x = 0; x < KIT_W; x++) if (hatAt(x, y)) { const j = ((y - dy) * KIT_W + x) * 4, i = (y * KIT_W + x) * 4; put(i, [hatPx[j], hatPx[j + 1], hatPx[j + 2]]); }
  const c = document.createElement("canvas"); c.width = KIT_W; c.height = KIT_H; c.getContext("2d").putImageData(out, 0, 0);
  return c.toDataURL();
}
function useKitPortrait(person) {
  const key = person ? JSON.stringify([person.gender, person.name, person.appearance, person.race, person.style, person.look || {}]) : "";
  const [url, setUrl] = useState(() => kitDone.get(key) || null);
  useEffect(() => {
    if (!person) return undefined;
    if (kitDone.has(key)) { setUrl(kitDone.get(key)); return undefined; }
    let live = true;
    composeKit(person).then((u) => { if (u) kitDone.set(key, u); if (live) setUrl(u); });
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return url;
}

// The player's portrait (their portrait kit); nothing while it loads. Tap to see it big.
export function PlayerPortrait({ name, person, className = "" }) {
  const [open, setOpen] = useState(false);
  const kit = useKitPortrait(person);
  if (!kit) return null;
  const img = (cls) => <img className={`${cls} op-kit`} src={kit} width={KIT_W} height={KIT_H} alt={`${name}, pixel portrait`} />;
  return (
    <>
      <button type="button" className={`op-zoom op-drawn ${className}`} aria-label={`Enlarge portrait of ${name}`} onClick={(e) => { e.stopPropagation(); setOpen(true); }}>
        {img("op-zoom-fill")}
      </button>
      {open && <Lightbox label={name} onClose={() => setOpen(false)}>{img("op-lightbox-img op-drawn-big")}</Lightbox>}
    </>
  );
}

// A wiki picture with the drawn art as fallback (no picture on the wiki, offline, or it fails to load).
// Tap any picture to see it big (a native dialog: Esc, the Close button or a tap anywhere closes it).
export function WikiPhoto({ name, alt, className, fallback }) {
  const url = useWikiImage(name);
  const [broken, setBroken] = useState(false);
  const [open, setOpen] = useState(false);
  if (!url || broken) return fallback;
  const label = alt || name;
  const big = url.replace(/scale-to-width-down\/\d+/, "scale-to-width-down/600");
  return (
    <>
      <button type="button" className={`op-zoom ${className}`} aria-label={`Enlarge picture of ${label}`} onClick={(e) => { e.stopPropagation(); setOpen(true); }}>
        <img className="op-zoom-fill" src={url} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
      </button>
      {open && (
        <Lightbox label={label} onClose={() => setOpen(false)}>
          <img className="op-lightbox-img" src={big} alt={label} referrerPolicy="no-referrer" />
        </Lightbox>
      )}
    </>
  );
}

function Lightbox({ label, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  const close = (e) => { e.stopPropagation(); ref.current?.close(); };
  return (
    <dialog ref={ref} className="op-lightbox" aria-label={label} onClose={onClose} onClick={close}>
      {children}
      <p>{label}</p>
      <button type="button" onClick={close} autoFocus>Close</button>
    </dialog>
  );
}

const placeName = (l) => l.name.split(" (")[0];

function ArrivalCard({ loc }) {
  const l = LOCATIONS[loc];
  if (!l) return null;
  return (
    <figure className="op-scene-card">
      <WikiPhoto name={placeName(l)} alt={l.name} className="op-scene op-photo" fallback={<SceneArt loc={loc} />} />
      <figcaption><b>{l.name}</b> <span className="op-muted">· {SEAS[l.sea]?.name}</span><br /><small>{l.desc}</small></figcaption>
    </figure>
  );
}

function MeetCard({ character }) {
  return (
    <figure className="op-meet-card">
      <WikiPhoto name={character.name} alt={character.name} className="op-portrait op-photo" fallback={<PortraitArt c={character} />} />
      <figcaption>
        <small className="op-muted">First meeting</small><br />
        <b>{character.name}</b>{character.epithet && <i> “{character.epithet}”</i>}<br />
        <small>{character.personality}</small>
        {character.bounty > 0 && <><br /><small className="op-num">Bounty ฿{character.bounty.toLocaleString()}</small></>}
      </figcaption>
    </figure>
  );
}

// A scene entry in the story log.
export function SceneCard({ entry, character }) {
  if (entry.kind === "arrival") return <ArrivalCard loc={entry.loc} />;
  if (entry.kind === "meet" && character) return <MeetCard character={character} />;
  return null;
}

// A Jolly Roger: drawn from the player's design, or from the crew name when there isn't one.
// Every part is plain SVG on a 300×200 field; holes (eyes, nose, mouth) are cut in the field colour.
const SKULL_SHAPES = { // outline path, top of the cranium, eye/nose/mouth height, half-width
  skull: { d: "M114 92 A36 36 0 1 1 186 92 Q186 108 178 116 L172 120 L172 134 Q150 142 128 134 L128 120 L122 116 Q114 108 114 92 Z", top: 56, eye: 92, nose: 108, mouth: 124, hw: 36 },
  round: { d: "M110 90 A40 40 0 1 1 190 90 Q190 112 176 122 L170 124 L170 136 Q150 144 130 136 L130 124 L124 122 Q110 112 110 90 Z", top: 50, eye: 90, nose: 108, mouth: 126, hw: 40 },
  long: { d: "M120 88 A30 34 0 1 1 180 88 Q182 110 174 122 L168 126 L168 142 Q150 150 132 142 L132 126 L126 122 Q118 110 120 88 Z", top: 54, eye: 88, nose: 108, mouth: 128, hw: 30 },
};
const starPoints = (cx, cy, r, inner = r * 0.42, n = 5) => Array.from({ length: n * 2 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / n, rr = i % 2 ? inner : r;
  return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`;
}).join(" ");
// Mirror a right-hand piece onto the left: flip about x=150, then tilt it the other way.
const pair = (angle, cy, piece) => [1, -1].map((d) => (
  <g key={d} transform={`rotate(${d * angle} 150 ${cy})${d < 0 ? " translate(300 0) scale(-1 1)" : ""}`}>{piece}</g>
));

function FlagField({ f }) {
  const P = f.patColor;
  switch (f.bg) {
    case "stripes": return <>{[0, 1, 2, 3, 4].map((i) => i % 2 ? <rect key={i} y={i * 40} width="300" height="40" fill={P} /> : null)}</>;
    case "split": return <polygon points="0,200 300,0 300,200" fill={P} />;
    case "border": return <rect x="9" y="9" width="282" height="182" fill="none" stroke={P} strokeWidth="10" />;
    case "cross": return <><rect x="78" width="34" height="200" fill={P} /><rect y="83" width="300" height="34" fill={P} /></>;
    case "quarters": return <><rect width="150" height="100" fill={P} /><rect x="150" y="100" width="150" height="100" fill={P} /></>;
    case "rays": return <>{Array.from({ length: 12 }, (_, i) => <polygon key={i} points="150,100 400,82 400,118" fill={P} transform={`rotate(${i * 30} 150 100)`} />)}</>;
    case "waves": return <path d={`M0 158 ${Array.from({ length: 6 }, () => "q25 -16 50 0").join(" ")} V200 H0 Z M0 178 ${Array.from({ length: 6 }, () => "q25 -12 50 0").join(" ")} V200 H0 Z`} fill={P} />;
    default: return null;
  }
}

function Behind({ kind, S }) {
  const bone = (y, x1, x2) => (
    <g fill={S}>
      <rect x={x1} y={y - 6} width={x2 - x1} height="12" rx="6" />
      {[x1, x2].map((x) => <g key={x}><circle cx={x} cy={y - 7} r="9" /><circle cx={x} cy={y + 7} r="9" /></g>)}
    </g>
  );
  if (kind === "bones") return pair(35, 98, bone(98, 66, 234));
  if (kind === "lowbones") return pair(14, 162, bone(162, 84, 216));
  if (kind === "swords") return pair(38, 110, (
    <g fill={S}>
      <path d="M146 168 L146 52 Q149 32 162 36 Q155 52 154 168 Z" />
      <rect x="134" y="166" width="32" height="7" rx="3" />
      <path d="M134 169 q-8 10 2 18" fill="none" stroke={S} strokeWidth="3" />
      <rect x="147" y="173" width="6" height="18" rx="2" />
      <circle cx="150" cy="194" r="4" />
    </g>
  ));
  if (kind === "katanas") return pair(30, 110, (
    <g fill={S}>
      <path d="M148 172 L148 42 L151 30 L154 42 L154 172 Z" />
      <ellipse cx="151" cy="174" rx="10" ry="4" />
      <rect x="148" y="178" width="6" height="22" rx="2" />
    </g>
  ));
  if (kind === "axes") return pair(35, 112, (
    <g fill={S}>
      <rect x="147" y="46" width="6" height="150" rx="3" />
      <path d="M153 52 Q190 44 192 82 Q172 74 153 86 Z" />
    </g>
  ));
  return null;
}

function Emblem({ f, H }) {
  const S = f.symbol;
  switch (f.base) {
    case "sun": return <g fill={S}>{Array.from({ length: 12 }, (_, i) => <polygon key={i} points="143,58 157,58 150,36" transform={`rotate(${i * 30} 150 100)`} />)}<circle cx="150" cy="100" r="36" /><circle cx="150" cy="100" r="24" fill="none" stroke={H} strokeWidth="3" /></g>;
    case "moon": return <path d="M168 54 A48 48 0 1 0 168 146 A38 38 0 1 1 168 54 Z" fill={S} />;
    case "heart": return <path d="M150 146 C96 108 102 58 134 60 C145 61 150 70 150 78 C150 70 155 61 166 60 C198 58 204 108 150 146 Z" fill={S} />;
    case "star": return <polygon points={starPoints(150, 102, 50, 21)} fill={S} />;
    case "anchor": return (
      <g fill={S} stroke={S}>
        <circle cx="150" cy="50" r="9" fill="none" strokeWidth="6" />
        <rect x="146" y="58" width="8" height="90" strokeWidth="0" />
        <rect x="124" y="72" width="52" height="8" rx="3" strokeWidth="0" />
        <path d="M108 118 Q112 152 150 152 Q188 152 192 118" fill="none" strokeWidth="8" />
        <polygon points="98,124 118,124 108,106" strokeWidth="0" /><polygon points="182,124 202,124 192,106" strokeWidth="0" />
      </g>
    );
    case "flame": return <g><path d="M150 36 C170 66 192 84 184 118 C178 144 160 152 150 152 C140 152 122 144 116 118 C110 94 130 82 136 58 C142 76 147 80 150 86 C153 70 147 54 150 36 Z" fill={S} /><path d="M150 96 C160 110 166 120 160 134 C156 142 144 142 140 134 C136 124 144 116 146 104 Z" fill={H} /></g>;
    case "fish": return <g fill={S}><path d="M96 100 Q140 58 192 100 Q140 142 96 100 Z" /><path d="M188 100 L220 74 L212 100 L220 126 Z" /><circle cx="122" cy="95" r="6" fill={H} /><path d="M140 82 Q132 100 140 118" fill="none" stroke={H} strokeWidth="3" /></g>;
    default: return <Skull f={f} H={H} />;
  }
}

function Skull({ f, H }) {
  const k = SKULL_SHAPES[f.base] || SKULL_SHAPES.skull, S = f.symbol, { eye: ey, nose: ny, mouth: my } = k;
  const eyes = {
    round: [-1, 1].map((d) => <circle key={d} cx={150 + d * 15} cy={ey} r="10" fill={H} />),
    angry: [-1, 1].map((d) => <path key={d} d={`M${150 + d * 28} ${ey - 9} L${150 + d * 5} ${ey - 2} L${150 + d * 8} ${ey + 9} L${150 + d * 25} ${ey + 6} Z`} fill={H} />),
    scar: <><circle cx="165" cy={ey} r="10" fill={H} /><path d={`M126 ${ey - 10} l18 20 M144 ${ey - 10} l-18 20`} stroke={H} strokeWidth="4" /><path d={`M122 ${ey - 22} L146 ${ey + 18}`} stroke={H} strokeWidth="2" /></>,
    patch: <><circle cx="165" cy={ey} r="10" fill={H} /><circle cx="135" cy={ey + 1} r="12" fill={H} /><path d={`M${150 - k.hw - 2} ${ey - 20} L${150 + k.hw + 2} ${ey - 6}`} stroke={H} strokeWidth="3" /></>,
    slits: [-1, 1].map((d) => <ellipse key={d} cx={150 + d * 15} cy={ey} rx="12" ry="4" fill={H} transform={`rotate(${d * 12} ${150 + d * 15} ${ey})`} />),
    stars: [-1, 1].map((d) => <polygon key={d} points={starPoints(150 + d * 15, ey, 11)} fill={H} />),
  }[f.eyes];
  const mouth = {
    teeth: <><line x1="132" x2="168" y1={my + 4} y2={my + 4} stroke={H} strokeWidth="2" />{[137, 143, 150, 157, 163].map((x) => <line key={x} x1={x} x2={x} y1={my - 3} y2={my + 11} stroke={H} strokeWidth="2" />)}</>,
    grin: <><path d={`M126 ${my - 2} Q150 ${my + 16} 174 ${my - 2}`} fill="none" stroke={H} strokeWidth="3" />{[136, 143, 150, 157, 164].map((x) => <line key={x} x1={x} x2={x} y1={my + 1} y2={my + 9} stroke={H} strokeWidth="2" />)}</>,
    fangs: <><rect x="132" y={my - 1} width="36" height="8" rx="4" fill={H} /><polygon points={`138,${my - 1} 146,${my - 1} 142,${my + 10}`} fill={S} /><polygon points={`154,${my - 1} 162,${my - 1} 158,${my + 10}`} fill={S} /></>,
    stitched: <><line x1="130" x2="170" y1={my + 4} y2={my + 4} stroke={H} strokeWidth="2" />{[134, 140, 146, 152, 158, 164].map((x) => <line key={x} x1={x} x2={x} y1={my - 1} y2={my + 9} stroke={H} strokeWidth="2" />)}</>,
  }[f.mouth];
  return (
    <g>
      <path d={k.d} fill={S} />
      {eyes}
      <path d={`M150 ${ny - 8} L143 ${ny + 4} Q150 ${ny + 1} 157 ${ny + 4} Z`} fill={H} />
      {mouth}
      <Hat f={f} k={k} />
    </g>
  );
}

function Hat({ f, k }) {
  const T = k.top, w = k.hw, A = f.accent, S = f.symbol, G = "#f2c14e";
  switch (f.hat) {
    case "straw": return <g><ellipse cx="150" cy={T + 10} rx={w + 28} ry="9" fill={G} /><path d={`M${150 - w + 8} ${T + 9} Q150 ${T - 34} ${150 + w - 8} ${T + 9} Z`} fill={G} /><rect x={150 - w + 11} y={T + 1} width={2 * w - 22} height="6" fill="#c0392b" /></g>;
    case "bandana": return <g fill={A}><path d={`M${150 - w - 2} ${T + 22} Q150 ${T - 18} ${150 + w + 2} ${T + 22} Q150 ${T + 10} ${150 - w - 2} ${T + 22} Z`} /><path d={`M${150 + w - 2} ${T + 16} l20 2 l-6 14 Z M${150 + w - 2} ${T + 18} l14 16 l-14 0 Z`} /></g>;
    case "tricorn": return <path d={`M${150 - w - 28} ${T + 10} Q150 ${T - 10} ${150 + w + 28} ${T + 10} L${150 + w + 6} ${T - 24} Q150 ${T - 10} ${150 - w - 6} ${T - 24} Z`} fill={A} stroke={G} strokeWidth="2" />;
    case "horns": return <g fill={S}>{[-1, 1].map((d) => <path key={d} d={`M${150 + d * (w - 8)} ${T + 14} Q${150 + d * (w + 26)} ${T + 4} ${150 + d * (w + 20)} ${T - 32} Q${150 + d * (w + 8)} ${T - 6} ${150 + d * (w - 18)} ${T + 6} Z`} />)}</g>;
    case "crown": return <g><path d={`M122 ${T + 8} L122 ${T - 20} L136 ${T - 6} L150 ${T - 28} L164 ${T - 6} L178 ${T - 20} L178 ${T + 8} Z`} fill={G} />{[136, 150, 164].map((x) => <circle key={x} cx={x} cy={T + 2} r="3.5" fill={A} />)}</g>;
    case "tophat": return <g fill={A}><rect x={150 - w - 12} y={T - 2} width={2 * w + 24} height="9" rx="4" /><rect x={150 - w + 12} y={T - 44} width={2 * w - 24} height="44" rx="3" /><rect x={150 - w + 12} y={T - 12} width={2 * w - 24} height="7" fill={S} /></g>;
    case "helmet": return <g><path d={`M${150 - w - 3} ${T + 20} Q${150 - w} ${T - 16} 150 ${T - 16} Q${150 + w} ${T - 16} ${150 + w + 3} ${T + 20} Z`} fill="#9aa0a6" /><rect x={150 - w - 3} y={T + 14} width={2 * w + 6} height="7" fill="#6e6e6e" />{[-1, 1].map((d) => <path key={d} d={`M${150 + d * (w - 4)} ${T + 2} Q${150 + d * (w + 30)} ${T - 2} ${150 + d * (w + 24)} ${T - 36} Q${150 + d * (w + 16)} ${T - 12} ${150 + d * (w - 10)} ${T - 8} Z`} fill={S} />)}</g>;
    default: return null;
  }
}

export function JollyRoger({ name, seed = 0, flag, size = 240 }) {
  const f = flag ? cleanFlag(flag) : flagFromSeed(name, seed);
  const H = f.bgColor; // holes are cut in the field's colour
  const field = f.bg === "tattered"
    ? <path d="M0 0 H282 L290 14 L276 30 L294 52 L280 74 L298 96 L282 118 L296 142 L278 164 L292 184 L284 200 H0 Z" fill={H} />
    : <rect width="300" height="200" fill={H} />;
  return (
    <svg viewBox="0 0 300 200" width={size} role="img" aria-label={`Jolly Roger of ${name}`} className="op-flag">
      {field}
      {f.bg === "tattered" && [[60, 40, 5], [230, 150, 7], [120, 172, 4]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="#000" opacity="0.35" />)}
      <FlagField f={f} />
      <Behind kind={f.behind} S={f.symbol} />
      <Emblem f={f} H={H} />
    </svg>
  );
}
