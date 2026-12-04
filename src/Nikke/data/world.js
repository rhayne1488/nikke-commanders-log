// The NIKKE world: factions, places, squads, people and Raptures.
// Lore from the Nikke wiki (nikke-goddess-of-victory-international.fandom.com): pages Nikke, Rapture,
// Heretics, Central Government, Surface and List of Nikke Squads. Powers (0-100) are this game's scale.
import { ROSTER_ROWS } from "./roster.js";
import { ABOUT, FORMS, FORM_STEP, OTHER_HUMANS, OTHER_NIKKES, OTHER_RAPTURES } from "./personas.js";
export { FORMS, FORM_STEP };

export const FACTIONS = {
  central: { name: "Central Government", color: "#4cc9f0", note: "Rules the Ark. Commanders answer to its Deputy Chiefs; the AI Enikk judges merit and promotions. Hides inconvenient truths (Goddess squad, surface survivors)." },
  elysion: { name: "Elysion", color: "#90e0ef", note: "One of the Big Three. CEO Ingrid: strict, drill-instructor manner, cares for her Nikkes." },
  missilis: { name: "Missilis Industry", color: "#f9c74f", note: "One of the Big Three. CEO Syuen: arrogant research genius who calls Nikkes scrap metal." },
  tetra: { name: "Tetra Line", color: "#f72585", note: "One of the Big Three. CEO Mustang: flamboyant showman; entertainment, idols, service squads." },
  pilgrim: { name: "Pilgrims", color: "#80ed99", note: "Old, powerful Nikkes living on the surface outside the Ark's control (Pioneer, Inherit, White Knight, Old Tales). Many distrust or despise the Ark." },
  outerrim: { name: "Outer Rim", color: "#b5838d", note: "The Ark's slums: outcasts, smuggled old-model Nikkes, gangs (Seimeikai, Peony Association, Hedonia) kept in line by Underworld Queen." },
  heretic: { name: "Heretics", color: "#ef233c", note: "Corrupted elite Nikkes fused with Rapture tech; serve the Rapture Queen. Risk level S. Telepathically linked." },
  rapture: { name: "Raptures", color: "#9d0208", note: "Mechanical invaders ruling the surface for over a century. Never negotiate (with rare exceptions like Chatterbox)." },
};
export const MANUFACTURERS = { elysion: "Elysion", missilis: "Missilis", tetra: "Tetra", pilgrim: "Pilgrim", abnormal: "Abnormal" };

// Code Chips: each element deals extra damage to the one it counters.
export const ELEMENTS = ["Fire", "Wind", "Iron", "Electric", "Water"];
export const BEATS = { Fire: "Wind", Wind: "Iron", Iron: "Electric", Electric: "Water", Water: "Fire" };
export const ELEMENT_COLOR = { Fire: "#ef476f", Wind: "#06d6a0", Iron: "#e9c46a", Electric: "#b388ff", Water: "#4cc9f0" };

// Map: three layers — the surface, the Outpost, and the Ark underground. x/y on a 600×420 chart.
// region: surface | outpost | ark. control: who holds it at the start. threat: Rapture danger 0-100.
export const LOCATIONS = {
  lift: { name: "The Lift", region: "surface", x: 300, y: 34, control: "rapture", threat: 98, desc: "The colossal space elevator once held by the Rapture Queen; a Rapture production site guarded by the Tyrant Gluttony." },
  crystal: { name: "Crystal Region", region: "surface", x: 470, y: 70, control: "rapture", threat: 85, desc: "A deadly zone infested with E2 Crystals — rated even more dangerous than Heretics." },
  eden: { name: "Eden", region: "surface", x: 120, y: 74, control: "pilgrim", threat: 40, desc: "Hidden, highly advanced Pilgrim settlement co-founded by Dorothy; home of Inherit. Nikkes there are treated as equals and look down on the Ark." },
  north: { name: "Northern Frozen Zone", region: "surface", x: 540, y: 140, control: "rapture", threat: 60, desc: "Icy wastes Unlimited squad explores and defends, rescuing lost Nikkes. Ice is treacherous for heavy Nikkes." },
  crown: { name: "Crown Kingdom", region: "surface", x: 70, y: 150, control: "pilgrim", threat: 35, desc: "An old tourist castle turned fortress; White Knight squad's 'kingdom', ruled by Crown, eager to grow its population." },
  bluewater: { name: "Blue Water Island", region: "surface", x: 470, y: 205, control: "rapture", threat: 45, desc: "A surface island beside open water. Heavy combat Nikkes sink — they can't swim." },
  ruins: { name: "Ruined City", region: "surface", x: 230, y: 150, control: "rapture", threat: 50, desc: "Overgrown remains of a 2020s city; Raptures patrol it. Radios only reach ~600 m. Pilgrims like Snow White pass through." },
  reclaim01: { name: "Reclamation Site 01", region: "surface", x: 360, y: 150, control: "central", threat: 30, desc: "The first stretch of surface land ever reclaimed; Red Hood's birthplace." },
  outpost: { name: "Outpost", region: "outpost", x: 300, y: 230, control: "central", threat: 20, desc: "Forward base between the Ark and the surface: the Commander's home and a resupply point for squads. Perilous Siege secretly runs its hotel." },
  central: { name: "Ark Central District", region: "ark", x: 300, y: 320, control: "central", threat: 0, desc: "Seat of the Central Government and Enikk; Deputy Chiefs' offices; the military academy; the Ark's library (and its Forbidden Library)." },
  elysion: { name: "Elysion District", region: "ark", x: 150, y: 330, control: "central", threat: 0, desc: "Elysion's headquarters and squad barracks. Disciplined, military." },
  missilis: { name: "Missilis & M.M.R.", region: "ark", x: 450, y: 330, control: "central", threat: 5, desc: "Missilis Industry HQ, the Missilis Military Research Center (M.M.R.) and its Vocational School; questionable research of every kind." },
  tetra: { name: "Tetra Plaza", region: "ark", x: 210, y: 390, control: "central", threat: 0, desc: "Tetra Line's entertainment heart: idols, cafes, shops, TV studios." },
  coinrush: { name: "Coin Rush", region: "ark", x: 390, y: 390, control: "central", threat: 0, desc: "The Ark's largest casino and entertainment center, staffed by 777 squad." },
  rehab: { name: "Rehabilitation Center", region: "ark", x: 520, y: 395, control: "central", threat: 10, desc: "A prison in all but name, holding dangerous criminals and Real Kindness squad." },
  outerrim: { name: "Ark Outer Rim", region: "ark", x: 60, y: 395, control: "outerrim", threat: 15, desc: "Slums at the Ark's edge: outcasts, gangs and smuggled old-model Nikkes used as fodder. Underworld Queen keeps order; Exotic squad came from here." },
};
// Where a squad is usually found.
const SQUAD_HOME = {
  Counters: "outpost", "Perilous Siege": "outpost", "The Scouts": "outpost", Unlimited: "north", Exotic: "outerrim", "Underworld Queen": "outerrim",
  "Real Kindness": "rehab", "777": "coinrush", Triangle: "central", "A.C.P.U.": "central", "Best Seller": "central", "Master Hand": "central",
  "Veiled Order": "central", Incubator: "central", "Botanic Garden": "central", "Infinity Rail": "central", Overseer: "central",
  Pioneer: "ruins", Inherit: "eden", "White Knight": "crown", "Old Tales": "ruins", Heretic: "crystal",
};
const MAKER_HOME = { elysion: "elysion", missilis: "missilis", tetra: "tetra", pilgrim: "ruins" };

// Squad role, from the wiki's squad descriptions, and how strong its members are on this game's scale.
export const SQUADS = {
  Absolute: ["Elysion's strongest squad, the 'Miracle Squad': finest weapons, most experience.", 64],
  "Infinity Rail": ["The Ark's railroad unit: runs and repairs the train.", 42],
  "The Scouts": ["Surface reconnaissance; always at the front.", 48],
  Aegis: ["Naval squad with the captured warship Admire, stuck training in the Ark's water tank.", 46],
  Extrinsic: ["Secret enforcement squad that puts down Irregulars; Ingrid's ace in the hole.", 64],
  "A.C.P.U.": ["Ark Central Police Unit: patrols keeping the peace; the public doesn't know they're Nikkes.", 46],
  "Perilous Siege": ["Assassins for the Judges, limiters removed (they can kill humans).", 64],
  Academia: ["Elysion's teaching squad for promising Nikkes.", 48],
  "Best Seller": ["Preserve surface books and relics; guard the Forbidden Library; regular memory wipes.", 46],
  "Over the Horizon": ["Air force grounded by the Tyrant Storm Bringer; now does deliveries.", 44],
  Overseer: ["Auditors of funds and personnel: 'Everyone has some skeletons in their closet!'", 44],
  Matis: ["Missilis' elite hero squad, Syuen's magnum opus; public heroes.", 66],
  Wardress: ["Capture Raptures alive for research; derided as 'Syuen's Folly'. Members have Rapture-fused cores.", 60],
  "Mighty Tools": ["Construction support ('Almighty Workers'), some R&D.", 40],
  "Recall & Release": ["Memory-control lab squad.", 40],
  "M.M.R.": ["Missilis Military Research Center unit; any R&D, however questionable.", 52],
  "Real Kindness": ["Missilis experiments held in the Rehabilitation Center, each with a unique ability.", 60],
  "Master Hand": ["The Central Government's ceremonial guard; musicians.", 50],
  "Dazzling Pearl": ["Top graduates of the M.M.R. Vocational School.", 50],
  "Electric Shock": ["R&D of electronic instruments; guard the Ultra Massive Core's secrets.", 44],
  "Heavy Gram": ["Pilots of Missilis' expensive T.A.V:H mechs.", 56],
  "Botanic Garden": ["Keep the Ark's garden of surface plants.", 40],
  Incubator: ["Standby squad for Nikkes who haven't made it yet.", 36],
  "Veiled Order": ["Secret witnesses to the Ark's shadow deals.", 56],
  "Cafe Sweety": ["Tetra's problem solvers hiding in a cafe.", 46],
  "Prima Donna": ["Hit idol squad; superstars the Government watches closely.", 44],
  Talentum: ["Merchant squad trying to kick-start the Ark's economy.", 42],
  "The Carronades": ["Artillery that retakes Rapture-held facilities, guns blazing.", 50],
  Protocol: ["Intelligence: hacking and on-site gathering; anti-Corruption safeguards.", 52],
  "Happy Zoo": ["The Ark's animal keepers.", 40],
  "Underworld Queen": ["Run the Ark's biggest gangs (Seimeikai, Peony Association, Hedonia) and keep order in the Outer Rim; limiters removed.", 58],
  "777": ["Staff of Coin Rush casino.", 46],
  Rewind: ["Cheerleaders.", 38],
  "Ark Rangers": ["TV heroes of the show 'Ark Rangers'.", 44],
  "Cooking Oil": ["Research and recreate surface food (Splendamin).", 40],
  "T.T. Star": ["Pop duo Mint and Prika, once a trio with Anis.", 40],
  Counters: ["A ragtag squad led by a rookie Commander, stationed at the Outpost; takes every kind of job.", 44],
  Triangle: ["Keeps order in the Ark for the Central Government, in secret.", 60],
  "School Circle": ["Top students of the M.M.R. Vocational School, already in real combat.", 48],
  Unlimited: ["Explore and defend the northern area, rescue lost Nikkes.", 52],
  Seraphim: ["Tetra's medical support squad.", 40],
  Nepenthe: ["Recreation unit for humans' quality of life, not combat.", 40],
  "Maid For You": ["Domestic-service maids any citizen can hire.", 42],
  Exotic: ["Ruffians from the Outer Rim with self-destruct chokers.", 58],
  "Old Tales": ["Second-generation Grimms Models, erased from records; now under the protagonist's command in later canon.", 84],
  Pioneer: ["Surface Pilgrims sworn to protect humans; each works alone.", 88],
  Inherit: ["Eden's most advanced Pilgrims; fight for the surface, not for humanity.", 86],
  "White Knight": ["Pilgrims of the Crown Kingdom.", 80],
  Heretic: ["The Queen's elite: corrupted Nikkes turned Rapture hybrids.", 92],
};

// Pilgrim and Heretic powers are set by hand; everyone else uses their squad's level.
const POWER = { Rapi: 46, Anis: 40, Neon: 38, "Snow White": 92, Scarlet: 90, Rapunzel: 84, Dorothy: 94, Harran: 86, Isabel: 84, Noah: 82, Crown: 86, Chime: 76,
  Cinderella: 94, Grave: 80, "Little Mermaid": 82, "Red Hood": 95, Hansel: 78, Gretel: 78, Pinocchio: 82, Nayuta: 86, Modernia: 93, Nihilister: 91, Liberalio: 92, Eunhwa: 66, Laplace: 68, Privaty: 62, Crow: 62 };

// Characters who look or are written as children: never in sexual or romantic content, whatever the setting.
export const YOUTHFUL = new Set(["Liter", "Yuni", "Mica", "Ether", "Mana", "Rei", "Zwei", "Ein", "Kilo", "N102", "Soline"]);

export const NIKKES = ROSTER_ROWS.map(([name, maker, squad, weapon, cls, burst, element]) => ({
  name, maker, squad, weapon, cls, burst, element, kind: "nikke",
  faction: squad === "Heretic" ? "heretic" : maker === "pilgrim" ? "pilgrim" : squad === "Underworld Queen" || squad === "Exotic" ? "outerrim" : maker,
  power: POWER[name] ?? SQUADS[squad]?.[1] ?? 42,
  home: SQUAD_HOME[squad] || MAKER_HOME[maker] || "central",
  about: ABOUT[name] || `${squad ? `${squad}: ${SQUADS[squad]?.[0] || ""}` : ""}`.trim(),
  youthful: YOUTHFUL.has(name),
  forms: FORMS[name] || [],
  ...(name === "Anne" && { page: "Anne: Miracle Fairy" }), // she has no base page on the wiki
}));

// Named Nikkes who aren't playable. past = dead before the story starts.
export const NPC_NIKKES = OTHER_NIKKES.map(([name, home, about, past]) => ({
  name, home, about, kind: "npc", faction: home === "eden" || home === "ruins" ? "pilgrim" : home === "outerrim" ? "outerrim" : home in FACTIONS ? home : "central",
  power: POWER[name] ?? 45, past: !!past,
}));

// Humans and AIs (they don't fight Raptures; the Commander leads, Nikkes fight).
export const HUMANS = [
  { name: "Andersen", sex: "male", faction: "central", home: "central", about: "Deputy Chief and the Commander's direct superior; secretly the Legendary Commander of the Goddess squad, once kept in a coma by V.T.C.; quiet, weary, protective." },
  { name: "Burningum", sex: "male", faction: "central", home: "central", about: "Deputy Chief who stutters; leads Perilous Siege and Triangle; raised by Oswald and devoted to the Goddess squad's memory." },
  { name: "Doban", sex: "male", faction: "central", home: "central", about: "Deputy Chief, imposing and reckless; grew up in the Outer Rim and is obsessed with wiping out its people." },
  { name: "Shifty", sex: "female", faction: "central", home: "outpost", about: "Central Government operator on the comms, chosen by Enikk herself; cheerful, professional." },
  { name: "Enikk", ai: true, faction: "central", home: "central", about: "The AI overseer of the Ark: judges merit, promotes Commanders. Secretly bargained with the Tyrant Chatterbox." },
  { name: "Ingrid", sex: "female", faction: "elysion", home: "elysion", about: "CEO of Elysion: strict, intimidating drill-instructor type who truly cares for her Nikkes." },
  { name: "Syuen", sex: "female", faction: "missilis", home: "missilis", about: "CEO of Missilis: arrogant, cunning genius; calls Nikkes 'scrap metal'; Matis is her pride, Wardress her 'folly'." },
  { name: "Mustang", sex: "male", faction: "tetra", home: "tetra", about: "CEO of Tetra Line: flamboyant, charismatic, lives for entertainment that brings joy." },
  { name: "Mad Dog", sex: "female", faction: "central", home: "central", about: "A noteworthy female Commander and instructor at the military academy." },
  ...OTHER_HUMANS.map(([name, faction, home, about, past, sex]) => ({ name, faction, home, about, past: !!past, ...(sex === "ai" ? { ai: true } : { sex }) })),
].map((h) => ({ ...h, kind: "human", power: 0 }));

// Raptures. Generic enemies by class; named Tyrants and Heretic forms for big fights.
export const RAPTURE_CLASSES = [
  { id: "husk", name: "Husk", power: 8, desc: "Basic Raptures in groups." },
  { id: "servant", name: "Servant", power: 18, desc: "Foot soldiers, 1-3 m tall." },
  { id: "master", name: "Master", power: 32, desc: "Elites; killing one ends a skirmish." },
  { id: "lord", name: "Lord", power: 55, desc: "Bosses several meters tall; call other Raptures. Takes ~five normal squads." },
  { id: "tyrant", name: "Tyrant", power: 82, desc: "10 to hundreds of meters; only elite squads can face them." },
  { id: "heretic", name: "Heretic", power: 92, desc: "A Heretic's Rapture form." },
  { id: "queen", name: "Queen", power: 100, desc: "The Rapture Queen herself." },
];
export const NAMED_RAPTURES = [
  ["Black Smith", "tyrant", 80], ["Grave Digger", "tyrant", 82], ["Chatterbox", "tyrant", 86], ["Land Eater", "tyrant", 80], ["Harvester", "tyrant", 82],
  ["Material H", "tyrant", 84], ["Storm Bringer", "tyrant", 86], ["Gatekeeper", "tyrant", 84], ["Mother Whale", "tyrant", 82], ["Kraken", "tyrant", 88],
  ["Gluttony", "tyrant", 95], ["Alteisen MK.VI", "tyrant", 84], ["Thermite", "lord", 52], ["Vulcan R", "lord", 54], ["Loud Mouth", "lord", 52],
  ["Spook", "lord", 54], ["Stout", "lord", 55], ["Halo", "lord", 56], ["Indivilia", "heretic", 93],
  ...OTHER_RAPTURES,
].map(([name, cls, power, about]) => ({ name, cls, power, about, kind: "rapture", faction: cls === "rapture" || cls === "tyrant" || cls === "lord" || cls === "queen" ? "rapture" : "heretic" }));
export const RAPTURE_NAMES = new Set(NAMED_RAPTURES.map((r) => r.name));

export const ALL_PEOPLE = [...NIKKES, ...NPC_NIKKES, ...HUMANS];

// Commander progression. Enikk grants promotions by merit; these titles are this game's ladder.
export const RANKS = ["Rookie Commander", "Commander", "Veteran Commander", "Special Ops Commander", "Deputy Chief"];
export const RANK_MERIT = [0, 100, 300, 700, 1500];

export const BONDS = ["trusted", "friend", "rival", "lover", "devoted", "sworn enemy", "betrayed"];
export const DEED_KINDS = ["defeated", "saved", "helped", "betrayed", "insulted", "recruited", "rescued", "reclaimed", "executed", "intimate", "other"];

export const DIFFICULTIES = [
  { id: "story", label: "Story", desc: "Forgiving: Raptures hit softer, Corruption spreads slowly.", dmg: 0.7 },
  { id: "normal", label: "Normal", desc: "As the game intends.", dmg: 1 },
  { id: "hard", label: "Surface Hell", desc: "Raptures are relentless; losses are real.", dmg: 1.35 },
];

export const BACKGROUNDS = {
  "Academy Graduate": "Fresh out of the Ark's military academy, top marks on paper, no field experience — the canonical start.",
  "Outer Rim Kid": "Grew up in the slums; streetwise, distrusted by the elite, knows the gangs.",
  "Big Three Heir": "Raised around corporate power; connections at one of Elysion, Missilis or Tetra.",
  "Disgraced Veteran": "Survived a squad wipe on the surface; others whisper you're cursed.",
};
export const STAT_KEYS = ["command", "tactics", "charm", "grit"];
export const STAT_HELP = {
  command: "Leadership under fire: your squad's accuracy and morale.",
  tactics: "Reading the battlefield: weak points, ambushes, retreats.",
  charm: "Winning people over: bonds, recruiting, negotiating.",
  grit: "Staying alive and sane on the surface as a human.",
};

// Things the Outpost shop sells (credits). Gifts raise a Nikke's bond; kits repair; data sets train.
export const SHOP = [
  { id: "kit", name: "Repair Kit", cost: 400, desc: "Fully repairs one damaged Nikke." },
  { id: "data", name: "Battle Data Set", cost: 900, desc: "Training data: +2 power to one Nikke (up to her limit)." },
  { id: "gift", name: "Gift Box", cost: 600, desc: "A present: +8 bond with one Nikke." },
  { id: "ration", name: "Surface Rations", cost: 150, desc: "Real food from the surface. Nikkes eat for their mental stability." },
];
