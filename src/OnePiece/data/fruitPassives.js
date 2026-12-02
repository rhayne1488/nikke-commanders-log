// Passive abilities for every Devil Fruit, used in fights. Canon fruits follow what the fruit does in the
// series (One Piece Wiki); the game's made-up fruits follow their own descriptions.
//
// resist:   damage taken by type (0 = immune). Types: blunt, slash, guns, fire, ice, lightning, light, poison, quake, dark, other.
// intangible: a Logia body — enemy hits pass through unless the enemy is strong enough to use Haki.
// dodge:    added to your defence roll.       regen: share of max HP healed each round.
// dmg:      multiplier on your damage.         reflect: share of damage you take sent back.
// hitsLogia: an element whose Logia body you can still hit without Haki ("all" for any).
// revive:   once per fight, get back up from 0 HP.   barrier: chance to block a hit completely.
// onHit:    [kind, chance] on your hits: burn, poison (damage each round), freeze, stun, petrify (foe loses its
//           next attack), weaken (foe hits softer for 3 rounds), drain (heal part of the damage).
// fx:       [style, colour 1, colour 2, particle shape] for the fight animation.
//           Styles: beam, burst, rise, rings, rain, aura, stretch, crack. Shapes: dot, square, shard, ring, petal, line.
export const FRUIT_PASSIVES = {
  // ── Canon ──
  "Gomu Gomu no Mi": { desc: "Rubber body: immune to lightning (and can hit a lightning body); blunt blows and bullets bounce off", hitsLogia: "lightning", resist: { lightning: 0, blunt: 0.5, guns: 0.25 }, dmg: 1.1, fx: ["stretch", "#e63946", "#ffe36e", "dot"] },
  "Mera Mera no Mi": { desc: "Body of fire: immune to fire, attacks pass through; burns what it hits", intangible: true, resist: { fire: 0 }, onHit: ["burn", 0.35], fx: ["burst", "#ff7b1c", "#ffd23f", "dot"] },
  "Hie Hie no Mi": { desc: "Body of ice: immune to cold, attacks pass through; can freeze foes solid", intangible: true, resist: { ice: 0, fire: 1.3 }, onHit: ["freeze", 0.25], fx: ["rain", "#9fe7ff", "#ffffff", "shard"] },
  "Magu Magu no Mi": { desc: "Body of magma: immune to fire, attacks pass through, burns through fire bodies; severe burns", intangible: true, hitsLogia: "fire", resist: { fire: 0, ice: 0.6 }, dmg: 1.15, onHit: ["burn", 0.45], fx: ["burst", "#c1121f", "#ff8c1a", "square"] },
  "Pika Pika no Mi": { desc: "Body of light: light-speed dodging, attacks pass through", intangible: true, resist: { light: 0 }, dodge: 3, fx: ["beam", "#fff6a8", "#ffd23f", "line"] },
  "Goro Goro no Mi": { desc: "Body of lightning: immune to lightning, attacks pass through; paralysing shocks", intangible: true, resist: { lightning: 0 }, onHit: ["stun", 0.3], fx: ["beam", "#7ad7ff", "#ffffff", "line"] },
  "Suna Suna no Mi": { desc: "Body of sand: attacks pass through; dries out what it touches (water is its weakness)", intangible: true, onHit: ["drain", 0.3], fx: ["rise", "#d9b26f", "#f2dca0", "square"] },
  "Moku Moku no Mi": { desc: "Body of smoke: attacks pass through, hard to pin down; smoke chokes foes", intangible: true, dodge: 2, onHit: ["weaken", 0.3], fx: ["rise", "#d8d8e0", "#9a9aa8", "dot"] },
  "Yami Yami no Mi": { desc: "Darkness that pulls everything in: grabs any Logia body and drains foes, but the user feels every hit", hitsLogia: "all", resist: { dark: 0, blunt: 1.15, slash: 1.15 }, dmg: 1.1, onHit: ["drain", 0.4], fx: ["rings", "#1a0f2e", "#6a3d9a", "ring"] },
  "Mori Mori no Mi": { desc: "Body of forest: attacks pass through; roots drain the life from foes", intangible: true, resist: { fire: 1.3 }, onHit: ["drain", 0.35], fx: ["rise", "#3b7d4a", "#8fcf88", "petal"] },
  "Gura Gura no Mi": { desc: "Quake shockwaves: crushing damage that ignores guards", resist: { quake: 0 }, dmg: 1.3, onHit: ["stun", 0.2], fx: ["crack", "#ffffff", "#9fd3ff", "line"] },
  "Ope Ope no Mi": { desc: "ROOM: swap out of harm's way and operate — dodge and patch wounds", dodge: 2, regen: 0.03, fx: ["rings", "#7ad7ff", "#e8f8ff", "ring"] },
  "Ito Ito no Mi": { desc: "Strings: slashing threads that can bind a foe in place", dmg: 1.1, onHit: ["stun", 0.25], fx: ["beam", "#f4f2ee", "#ff9fd0", "line"] },
  "Hana Hana no Mi": { desc: "Sprouted limbs: extra arms grab and pin the foe", onHit: ["stun", 0.25], dodge: 1, fx: ["burst", "#f19ec2", "#ffe0f0", "petal"] },
  "Bara Bara no Mi": { desc: "Split body: immune to slashing; blades pass between the pieces", resist: { slash: 0 }, dodge: 1, fx: ["burst", "#3a6ea5", "#e63946", "square"] },
  "Mero Mero no Mi": { desc: "Love-Love Beam: may turn the foe to stone for a moment", onHit: ["petrify", 0.25], fx: ["beam", "#ff6fa8", "#ffd0e4", "petal"] },
  "Soru Soru no Mi": { desc: "Soul theft: steal life from foes; homies fight beside you", onHit: ["drain", 0.4], dmg: 1.1, fx: ["rise", "#9b5de5", "#f15bb5", "dot"] },
  "Mochi Mochi no Mi": { desc: "Mochi body: soaks up blows and sticks the foe in place", resist: { blunt: 0.6, guns: 0.6 }, onHit: ["stun", 0.2], fx: ["stretch", "#f4f2ee", "#f8e0c8", "dot"] },
  "Nikyu Nikyu no Mi": { desc: "Paw pads: repel attacks back at the attacker", reflect: 0.35, resist: { guns: 0.5 }, fx: ["rings", "#f4f2ee", "#f19ec2", "ring"] },
  "Kage Kage no Mi": { desc: "Shadows: a shadow army softens every blow aimed at you", resist: { dark: 0 }, onHit: ["weaken", 0.3], fx: ["rise", "#141018", "#4a4458", "square"] },
  "Yomi Yomi no Mi": { desc: "Revive: once a fight, get back up from death; your soul chills foes", revive: true, resist: { ice: 0.5 }, onHit: ["freeze", 0.15], fx: ["rise", "#bde0ff", "#ffffff", "dot"] },
  "Jiki Jiki no Mi": { desc: "Magnetism: pull metal into armour; blades and bullets turn aside", resist: { slash: 0.6, guns: 0.4 }, dmg: 1.1, fx: ["burst", "#8a8a98", "#e63946", "square"] },
  "Toshi Toshi no Mi": { desc: "Age shift: age a foe down so they hit softer", onHit: ["weaken", 0.4], fx: ["rings", "#f19ec2", "#ffe36e", "ring"] },
  "Zushi Zushi no Mi": { desc: "Gravity: crush foes into the ground and pin them", dmg: 1.15, onHit: ["stun", 0.25], resist: { quake: 0.5 }, fx: ["rain", "#6a3d9a", "#c3a6ff", "square"] },
  "Doku Doku no Mi": { desc: "Poison: immune to poison; every hit can poison the foe", resist: { poison: 0 }, onHit: ["poison", 0.5], fx: ["burst", "#7b2cbf", "#b5e48c", "dot"] },
  "Bari Bari no Mi": { desc: "Barrier: an unbreakable wall can block a hit completely", barrier: 0.25, fx: ["rings", "#bde0ff", "#ffffff", "ring"] },
  "Hobi Hobi no Mi": { desc: "Toy touch: may turn a foe into a toy for a moment", onHit: ["petrify", 0.2], fx: ["burst", "#ffd23f", "#ff9fd0", "square"] },
  "Shiro Shiro no Mi": { desc: "Living fortress: walls of stone shrug off bullets and cannon fire", resist: { guns: 0.3, blunt: 0.75 }, fx: ["rain", "#8a7a5a", "#d8c8a0", "square"] },
  "Horu Horu no Mi": { desc: "Hormones: push your body past its limits and heal through", regen: 0.04, dmg: 1.05, fx: ["aura", "#f15bb5", "#ffe36e", "dot"] },
  "Mane Mane no Mi": { desc: "Copy a face: foes hesitate to hit someone they know", dodge: 2, fx: ["aura", "#f4f2ee", "#9fd3ff", "dot"] },
  "Suke Suke no Mi": { desc: "Invisibility: very hard to hit", dodge: 4, fx: ["aura", "#e8f8ff", "#9fd3ff", "dot"] },
  "Wara Wara no Mi": { desc: "Straw dolls: part of every wound is passed to a straw stand-in", resist: { blunt: 0.7, slash: 0.7, guns: 0.7 }, fx: ["burst", "#e8c04a", "#8b5a2b", "line"] },
  "Kilo Kilo no Mi": { desc: "Weight shift: float out of reach or crash down at 10,000 kg", dodge: 2, dmg: 1.1, fx: ["rain", "#f19ec2", "#ffe0f0", "dot"] },
  "Doru Doru no Mi": { desc: "Hard wax: wax armour blunts incoming blows (fire melts it)", resist: { blunt: 0.6, slash: 0.7, fire: 1.3 }, fx: ["rain", "#f4f2ee", "#d8d8e0", "square"] },
  "Hito Hito no Mi": { desc: "Human traits: smart transformations — a bit of everything", dodge: 1, regen: 0.02, fx: ["aura", "#f19ec2", "#c98d5a", "dot"] },
  "Tori Tori no Mi, Model: Phoenix": { desc: "Phoenix: blue flames regenerate your wounds every round", regen: 0.08, resist: { fire: 0.5 }, fx: ["rise", "#3fa7ff", "#ffe36e", "petal"] },
  "Uo Uo no Mi, Model: Seiryu": { desc: "Azure dragon: dragon scales and fire breath", resist: { fire: 0.5, slash: 0.8 }, dmg: 1.2, onHit: ["burn", 0.3], fx: ["beam", "#2a6aa0", "#ff8c1a", "dot"] },
  "Inu Inu no Mi, Model: Okuchi no Makami": { desc: "Ice wolf: divine cold freezes foes; the cold can't touch you", resist: { ice: 0 }, onHit: ["freeze", 0.3], dmg: 1.1, fx: ["rain", "#bde0ff", "#ffffff", "shard"] },
  "Hito Hito no Mi, Model: Daibutsu": { desc: "Golden Buddha: giant shockwave palms", dmg: 1.2, resist: { quake: 0.5, blunt: 0.8 }, fx: ["rings", "#ffd23f", "#fff6a8", "ring"] },
  "Neko Neko no Mi, Model: Leopard": { desc: "Leopard: a killer's speed and claws", dmg: 1.15, dodge: 1, fx: ["burst", "#e8b830", "#141018", "shard"] },
  "Ryu Ryu no Mi, Model: Pteranodon": { desc: "Pteranodon: ancient toughness and flight; its flames burn", resist: { blunt: 0.8, slash: 0.8 }, dodge: 1, onHit: ["burn", 0.2], fx: ["beam", "#5a3a8a", "#ff8c1a", "dot"] },
  "Ryu Ryu no Mi, Model: Allosaurus": { desc: "Allosaurus: ancient toughness and crushing jaws", resist: { blunt: 0.75, slash: 0.75 }, dmg: 1.1, fx: ["crack", "#c0392b", "#f2d16b", "shard"] },
  "Ushi Ushi no Mi, Model: Giraffe": { desc: "Giraffe: a long reach strikes first", dmg: 1.1, dodge: 1, fx: ["stretch", "#e8b830", "#8b5a2b", "square"] },
  "Nomi Nomi no Mi": { desc: "Endless memory: read the foe and strike where it hurts", dodge: 2, dmg: 1.05, fx: ["rings", "#7ad7ff", "#c3a6ff", "ring"] },
  // ── The game's own fruits ──
  "Kaze Kaze no Mi": { desc: "Body of wind: attacks pass through; gales turn bullets aside", intangible: true, resist: { guns: 0.5 }, dodge: 1, fx: ["rings", "#c8f7e0", "#ffffff", "line"] },
  "Hagane Hagane no Mi": { desc: "Steel body: blades break and bullets bounce; fists hit like cannonballs", resist: { slash: 0.4, guns: 0.4, lightning: 1.3 }, dmg: 1.1, fx: ["burst", "#c9ccd1", "#ffffff", "shard"] },
  "Kurai Kurai no Mi": { desc: "Absorb light: immune to light; flashes blind the foe", resist: { light: 0 }, onHit: ["weaken", 0.3], fx: ["beam", "#fff6a8", "#141018", "line"] },
  "Neko Neko no Mi, Model: Snow Leopard": { desc: "Snow leopard: cold doesn't touch you; quick claws", resist: { ice: 0.4 }, dmg: 1.1, dodge: 1, fx: ["burst", "#f4f2ee", "#8a8a98", "shard"] },
  "Tori Tori no Mi, Model: Albatross": { desc: "Albatross: take to the air out of reach; wing strikes", dodge: 3, fx: ["rise", "#f4f2ee", "#9fd3ff", "petal"] },
  "Oto Oto no Mi": { desc: "Sound waves: a shout that stuns and shatters", onHit: ["stun", 0.3], fx: ["rings", "#c3a6ff", "#ffffff", "ring"] },
  "Kusa Kusa no Mi": { desc: "Plants: thorns guard you and vines bind the foe", resist: { blunt: 0.85, fire: 1.3 }, onHit: ["stun", 0.2], fx: ["rise", "#3b7d4a", "#b5e48c", "petal"] },
  "Shio Shio no Mi": { desc: "Salt: dry foes out and raise crystal walls", onHit: ["drain", 0.3], barrier: 0.1, fx: ["rain", "#ffffff", "#d8d8e0", "shard"] },
  "Nami Nami no Mi": { desc: "Land waves: knock foes off their feet", onHit: ["stun", 0.25], dmg: 1.05, fx: ["crack", "#3fa7ff", "#bde0ff", "line"] },
  "Hebi Hebi no Mi, Model: Basilisk": { desc: "Basilisk: armoured scales and a stare that freezes in fear", resist: { slash: 0.7, blunt: 0.8 }, onHit: ["petrify", 0.2], fx: ["beam", "#3b7d4a", "#e8b830", "shard"] },
  "Inu Inu no Mi, Model: Fenrir": { desc: "Fenrir: chain-breaking jaws and a howl that shakes armies", dmg: 1.2, onHit: ["weaken", 0.3], fx: ["rings", "#4a4458", "#bde0ff", "ring"] },
  "Tetsu Tetsu no Mi": { desc: "Iron chains: bind and drag the foe", onHit: ["stun", 0.3], resist: { slash: 0.8 }, fx: ["beam", "#8a8a98", "#c9ccd1", "square"] },
  "Kagami Kagami no Mi": { desc: "Mirrors: reflect part of every attack back", reflect: 0.3, dodge: 1, fx: ["rings", "#e8f8ff", "#9fd3ff", "shard"] },
  "Raku Raku no Mi": { desc: "Absorb fatigue: never tire, and drain the foe's strength", regen: 0.03, onHit: ["weaken", 0.35], fx: ["aura", "#b5e48c", "#ffe36e", "dot"] },
  "Kumo Kumo no Mi": { desc: "Body of cloud: attacks pass through; fog blinds the foe", intangible: true, onHit: ["weaken", 0.25], fx: ["rise", "#f4f2ee", "#c8d0e0", "dot"] },
  "Hari Hari no Mi": { desc: "Needles: a pincushion body that hurts to hit", reflect: 0.2, dmg: 1.05, fx: ["rain", "#c9ccd1", "#ffffff", "line"] },
  "Kani Kani no Mi": { desc: "Giant crab: a crushing shell and pincers", resist: { blunt: 0.65, slash: 0.7, guns: 0.6 }, fx: ["burst", "#e63946", "#ff8c1a", "shard"] },
};

// How strong each fruit is overall, F (barely helps) to S+ (world-shaking), so the GM doesn't call every fruit
// legendary and the player knows which are worth hunting. A ranking for the game, not lore.
const TIERS = {
  "S+": ["Gomu Gomu no Mi", "Gura Gura no Mi", "Yami Yami no Mi", "Ope Ope no Mi"],
  S: ["Magu Magu no Mi", "Pika Pika no Mi", "Goro Goro no Mi", "Hie Hie no Mi", "Mera Mera no Mi", "Uo Uo no Mi, Model: Seiryu", "Zushi Zushi no Mi", "Soru Soru no Mi", "Ito Ito no Mi", "Tori Tori no Mi, Model: Phoenix", "Nikyu Nikyu no Mi"],
  A: ["Mochi Mochi no Mi", "Inu Inu no Mi, Model: Okuchi no Makami", "Hito Hito no Mi, Model: Daibutsu", "Mero Mero no Mi", "Kage Kage no Mi", "Jiki Jiki no Mi", "Toshi Toshi no Mi", "Doku Doku no Mi", "Bari Bari no Mi", "Hobi Hobi no Mi", "Suna Suna no Mi", "Kaze Kaze no Mi", "Inu Inu no Mi, Model: Fenrir"],
  B: ["Mori Mori no Mi", "Moku Moku no Mi", "Hana Hana no Mi", "Shiro Shiro no Mi", "Horu Horu no Mi", "Ryu Ryu no Mi, Model: Pteranodon", "Ryu Ryu no Mi, Model: Allosaurus", "Neko Neko no Mi, Model: Leopard", "Yomi Yomi no Mi", "Bara Bara no Mi", "Wara Wara no Mi", "Hagane Hagane no Mi", "Kurai Kurai no Mi", "Oto Oto no Mi", "Kusa Kusa no Mi", "Shio Shio no Mi", "Nami Nami no Mi", "Hebi Hebi no Mi, Model: Basilisk", "Kagami Kagami no Mi", "Kumo Kumo no Mi"],
  C: ["Suke Suke no Mi", "Ushi Ushi no Mi, Model: Giraffe", "Mane Mane no Mi", "Doru Doru no Mi", "Neko Neko no Mi, Model: Snow Leopard", "Tori Tori no Mi, Model: Albatross", "Tetsu Tetsu no Mi", "Raku Raku no Mi", "Kani Kani no Mi"],
  D: ["Hito Hito no Mi", "Kilo Kilo no Mi", "Hari Hari no Mi"],
  F: ["Nomi Nomi no Mi"],
};
export const FRUIT_TIERS = Object.fromEntries(Object.entries(TIERS).flatMap(([t, fs]) => fs.map((f) => [f, t])));
// "Gomu Gomu no Mi (Paramecia...)" → "S+"; fruits the game doesn't know (invented in the story) have no tier.
export const fruitTier = (fruit) => FRUIT_TIERS[String(fruit || "").split(" (")[0].trim()] || "";
export const tierText = Object.entries(TIERS).map(([t, fs]) => `${t}: ${fs.join(", ")}`).join(" | ");
