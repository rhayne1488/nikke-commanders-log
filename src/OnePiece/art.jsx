// Original, code-drawn scene art (no official One Piece images): an island postcard for the first
// arrival at each location, and a portrait card for the first meeting with a famous character.
import { useEffect, useRef, useState } from "react";
import { FACTIONS, LOCATIONS, SEAS } from "./data/world.js";
import { useWikiFile, useWikiImage } from "./wikiImages.js";
import { SPRITE_H, SPRITE_W, cleanLook, playerRecipe, spriteOf, spritePaths } from "./sprites.js";
import { HAT_COVERS, KIT_ACC, hairLevel, hairRamp, hatId, hatOffset, hexRgb, isSkin, kitBody, kitHairFor, kitOutfitFor, retint, rgbHsl } from "./portraitKit.js";
const KIT_W = 120, KIT_H = 132;
import { PORTRAIT_H, PORTRAIT_W, playerPortrait, portraitOf } from "./portraits.js";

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

// A drawn pixel-art portrait (portraits.js) for characters with a sprite recipe, or for the player
// (`person`: their portrait kit, with the older drawn portrait while it loads); tap to see it big.
export function DrawnPortrait({ name, person, mood = "neutral", className = "" }) {
  const [open, setOpen] = useState(false);
  const kit = useKitPortrait(person);
  if (kit) {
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
  const grid = person ? playerPortrait(person, mood) : portraitOf(name, mood);
  if (!grid) return null;
  const art = (cls) => (
    <svg className={cls} viewBox={`0 0 ${PORTRAIT_W} ${PORTRAIT_H}`} shapeRendering="crispEdges" role="img" aria-label={`${name}, pixel portrait`}>
      {spritePaths(grid).map((p) => <path key={p.color} d={p.d} fill={p.color} />)}
    </svg>
  );
  return (
    <>
      <button type="button" className={`op-zoom op-drawn ${className}`} aria-label={`Enlarge portrait of ${name}`} onClick={(e) => { e.stopPropagation(); setOpen(true); }}>
        {art("op-zoom-fill")}
      </button>
      {open && <Lightbox label={name} onClose={() => setOpen(false)}>{art("op-lightbox-img op-drawn-big")}</Lightbox>}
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

// A chosen wiki picture (a mood shot); tap to enlarge. Falls back while loading or if the file is gone.
export function PickedPhoto({ file, x = 50, label, className = "", fallback = null }) {
  const url = useWikiFile(file);
  const [open, setOpen] = useState(false);
  if (!url) return fallback;
  return (
    <>
      <button type="button" className={`op-zoom ${className}`} aria-label={`Enlarge picture of ${label}`} onClick={(e) => { e.stopPropagation(); setOpen(true); }}>
        <img className="op-zoom-fill op-mood-photo" src={url} alt="" referrerPolicy="no-referrer" style={{ objectPosition: `${x}% 25%` }} />
      </button>
      {open && <Lightbox label={label} onClose={() => setOpen(false)}><img className="op-lightbox-img" src={url} alt={label} referrerPolicy="no-referrer" /></Lightbox>}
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

// Jolly Roger drawn from the crew name: same name + seed → same flag.
const pick = (h, n, shift) => (h >>> shift) % n;
export function JollyRoger({ name, seed = 0, size = 240 }) {
  let h = 2166136261 ^ seed;
  for (const ch of `${name}#${seed}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h >>>= 0;
  const [rx, ry] = [[34, 32], [40, 30], [30, 36]][pick(h, 3, 0)];
  const eyes = pick(h, 4, 3), cross = pick(h, 3, 6), hat = pick(h, 6, 9), teeth = 3 + pick(h, 4, 13);
  const W = "#f5f5f5";
  return (
    <svg viewBox="0 0 300 200" width={size} role="img" aria-label={`Jolly Roger of ${name}`} className="op-flag">
      <rect width="300" height="200" fill="#111" />
      {cross === 1 ? [-1, 1].map((d) => ( // crossed swords
        <g key={d} transform={`rotate(${d * 40} 150 105)`}><rect x="146" y="30" width="8" height="150" fill={W} /><rect x="132" y="160" width="36" height="7" fill={W} /></g>
      )) : [-1, 1].map((d) => ( // crossbones, behind or under the skull
        <g key={d} transform={`rotate(${d * (cross ? 15 : 40)} 150 ${cross ? 165 : 105})`} fill={W}>
          <rect x="70" y={cross ? 160 : 100} width="160" height="11" rx="5" />
          {[70, 230].map((x) => <g key={x}><circle cx={x} cy={cross ? 160 : 100} r="9" /><circle cx={x} cy={cross ? 171 : 111} r="9" /></g>)}
        </g>
      ))}
      <ellipse cx="150" cy="95" rx={rx} ry={ry} fill={W} />
      <rect x="130" y={95 + ry - 10} width="40" height="24" rx="6" fill={W} />
      {Array.from({ length: teeth - 1 }, (_, i) => <line key={i} x1={130 + (40 / teeth) * (i + 1)} x2={130 + (40 / teeth) * (i + 1)} y1={95 + ry} y2={95 + ry + 14} stroke="#111" strokeWidth="2" />)}
      {eyes === 0 && [-1, 1].map((d) => <circle key={d} cx={150 + d * 14} cy="92" r="9" fill="#111" />)}
      {eyes === 1 && [-1, 1].map((d) => <path key={d} d={`M${150 + d * 24} 86 L${150 + d * 6} 92 L${150 + d * 22} 100 Z`} fill="#111" />)}
      {eyes === 2 && <><circle cx="164" cy="92" r="9" fill="#111" /><path d="M128 84 l16 16 M144 84 l-16 16" stroke="#111" strokeWidth="4" /></>}
      {eyes === 3 && <><circle cx="164" cy="92" r="9" fill="#111" /><circle cx="136" cy="92" r="11" fill="#111" /><line x1="112" y1="76" x2="186" y2="96" stroke="#111" strokeWidth="3" /></>}
      <path d="M145 112 l5 -9 l5 9 z" fill="#111" />
      {hat === 1 && <g><ellipse cx="150" cy={95 - ry + 8} rx={rx + 26} ry="9" fill="#f2c14e" /><path d={`M${150 - rx + 6} ${95 - ry + 6} q${rx - 6} -38 ${2 * rx - 12} 0 z`} fill="#f2c14e" /><rect x={150 - rx + 8} y={95 - ry - 2} width={2 * rx - 16} height="6" fill="#c0392b" /></g>}
      {hat === 2 && <path d={`M${150 - rx} ${95 - ry + 14} q${rx} -30 ${2 * rx} 0 l14 10 l-6 -14 z`} fill="#c0392b" />}
      {hat === 3 && <path d={`M${150 - rx - 22} ${95 - ry + 8} q${rx + 22} -22 ${2 * rx + 44} 0 l-22 -26 q-${rx} 12 -${2 * rx} 0 z`} fill="#333" stroke={W} strokeWidth="2" />}
      {hat === 4 && [-1, 1].map((d) => <path key={d} d={`M${150 + d * (rx - 8)} ${95 - ry + 10} q${d * 22} -10 ${d * 26} -36 q${-d * 4} 22 ${-d * 16} 30 z`} fill={W} />)}
      {hat === 5 && <path d={`M${150 - 26} ${95 - ry + 4} l0 -22 l13 12 l13 -18 l13 18 l13 -12 l0 22 z`} fill="#f2c14e" />}
    </svg>
  );
}
