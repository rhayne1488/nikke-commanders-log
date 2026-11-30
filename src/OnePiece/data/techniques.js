// Named attacks. They unlock by level and requirements; bigger ones have few uses per fight.
// Tier i: damage ×(1.2 + 0.35·i), +(1 + i) to hit, uses: tier 0 unlimited, tier 1 twice, tier 2+ once.

// Per fighting style: [name, min level].
export const STYLE_TECHNIQUES = {
  swordsman: [["Iai Slash", 1], ["Flying Slash Attack", 5], ["Lion's Song", 9]],
  brawler: [["Iron Fist Barrage", 1], ["Jet Hammer", 5], ["Meteor Fist", 9]],
  kicker: [["Collier Kick", 1], ["Concassé", 5], ["Flame Leg: Hell's Memories", 9]],
  sniper: [["Lead Star", 1], ["Exploding Star", 5], ["Sniper King's Bombardment", 9]],
  navigator: [["Weather Ball", 1], ["Thunder Lance Tempo", 5], ["Thunderbolt Tempo", 9]],
  doctor: [["Pressure Point Strike", 1], ["Anesthetic Dart", 5], ["Scalpel Storm", 9]],
  cook: [["Kitchen Kick", 1], ["Flambé Shot", 5], ["Chef's Final Course", 9]],
  shipwright: [["Hammer Blow", 1], ["Nail Gun Barrage", 5], ["Dock Crusher", 9]],
  musician: [["Sonic Note", 1], ["Soul Melody", 5], ["Requiem Crescendo", 9]],
  archaeologist: [["Grappling Hold", 1], ["Ancient Pressure Point", 5], ["Ruin Collapse", 9]],
  rokushiki: [["Shigan", 1], ["Rankyaku", 5], ["Rokuogan", 10]],
  fishmankarate: [["Thousand Brick Fist", 1], ["Water Shot", 5], ["Ocean Current Throw", 9]],
  gunslinger: [["Rapid Fire", 1], ["Ricochet Shot", 5], ["Dead Eye Volley", 9]],
};

// Canon fruits get their canon attacks: [name, min level].
export const FRUIT_TECHNIQUES = {
  "Gomu Gomu no Mi": [["Gum-Gum Pistol", 1], ["Gum-Gum Gatling", 4], ["Gear Second: Jet Pistol", 8], ["Gear Fourth: Kong Gun", 14]],
  "Mera Mera no Mi": [["Fire Fist", 1], ["Firefly: Hidaruma", 5], ["Great Flame Commandment: Flame Emperor", 14]],
  "Hie Hie no Mi": [["Ice Saber", 1], ["Ice Time Capsule", 6], ["Ice Age", 12]],
  "Magu Magu no Mi": [["Great Eruption", 1], ["Meteor Volcano", 10]],
  "Pika Pika no Mi": [["Light Kick", 1], ["Yasakani no Magatama", 6]],
  "Goro Goro no Mi": [["El Thor", 1], ["Raigo", 12]],
  "Suna Suna no Mi": [["Desert Spada", 1], ["Ground Death", 8]],
  "Ope Ope no Mi": [["Room: Shambles", 1], ["Gamma Knife", 8]],
  "Ito Ito no Mi": [["Parasite", 1], ["Overheat", 6], ["God Thread", 12]],
  "Gura Gura no Mi": [["Quake Punch", 1], ["Seaquake", 10]],
  "Yami Yami no Mi": [["Black Hole", 1], ["Liberation", 8]],
  "Bara Bara no Mi": [["Chop-Chop Cannon", 1], ["Bara Bara Festival", 6]],
  "Mochi Mochi no Mi": [["Mochi Tsuki", 1], ["Power Mochi", 8]],
  "Hana Hana no Mi": [["Clutch", 1], ["Gigantesco Mano", 8]],
};

// Haki and legendary techniques: [name, requirement check, desc]. Divine Departure needs a sword,
// Conqueror's Haki and level 14 — like Roger and Shanks.
export const SPECIAL_TECHNIQUES = [
  ["Hardened Fist", (p) => p.haki.armament >= 1, "Armament Haki — hits Logia users."],
  ["Ryuo: Emission", (p) => p.haki.armament >= 3, "Armament Haki that strikes without touching."],
  ["Internal Destruction", (p) => p.haki.armament >= 4, "Haki that shatters from the inside."],
  ["Conqueror's Coating", (p) => p.haki.conqueror >= 1 && p.level >= 12, "Coat your attacks in Conqueror's Haki."],
  ["Divine Departure", (p) => p.style === "swordsman" && p.haki.conqueror >= 1 && p.level >= 14, "Roger's and Shanks' sword technique."],
];

// Race techniques from canon: [name, min level, desc]. Humans have none: their edge is a passive
// (see RACE_COMBAT in combat.js).
export const RACE_TECHNIQUES = {
  fishman: [["Uchimizu", 1, "Flicks water droplets as hard as bullets."], ["Fish-Man Karate: Senmaigawara Seiken", 5, "A punch that could break a thousand roof tiles."], ["Fish-Man Jujutsu: Water Heart", 10, "Traps the foe in a crushing ball of water."]],
  merfolk: [["Tail Slam", 1, "A whip of the tail with the force of a wave."], ["Riptide Dash", 5, "Rams in at the speed of the fastest swimmers alive."]],
  mink: [["Electro", 1, "Every Mink's birthright: electricity through a strike."], ["Electrical Charge", 5, "A full-body Electro discharge."], ["Sulong", 15, "Under the full moon: the white-haired beast form of legend."]],
  giant: [["Giant's Stomp", 1, "A foot the size of a house comes down."], ["Hakoku", 6, "The Elbaf sword art said to split the sea."], ["Warrior of Elbaf's Charge", 12, "The full weight of a giant behind one blow."]],
  dwarf: [["Tontatta Lunge", 1, "Darts in faster than the eye can follow."], ["Superhuman Lift", 5, "Lifts and hurls something a hundred times their size."]],
  longarm: [["Double-Elbow Strike", 1, "A second elbow joint whips the blow around guards."]],
  longleg: [["Long-Leg Kick", 1, "Legs twice a human's length deliver a crushing kick."]],
  skypiean: [["Impact Dial", 1, "Releases the force of a stored blow."], ["Reject Dial", 8, "Ten times an Impact Dial — and it hurts the user too."]],
  lunarian: [["Lunarian Flame", 1, "Fire from the flames on their back."], ["Black-Wing Dive", 6, "Takes flight and dives in wreathed in fire."], ["Inferno of the Red Line", 12, "Burns everything around them — the flames only they can survive."]],
  snakeneck: [["Coil Strike", 1, "The long neck whips a strike in from above."]],
  halfgiant: [["Half-Giant Smash", 1, "Giant blood behind a two-handed blow."]],
  cyborg: [["Fresh Fire", 1, "A jet of flame from a built-in fuel tank."], ["Strong Right", 5, "A rocket-propelled iron fist."], ["Radical Beam", 12, "A beam fired from both wrists."]],
};
