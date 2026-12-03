// One Piece world data: seas, locations (with sea-chart coordinates), factions and history.
// Non-commercial fan content; One Piece © Eiichiro Oda / Shueisha / Toei Animation.

// Chart is a 1000x600 schematic: the Grand Line runs across y≈300, the Red Line runs
// top-to-bottom through Reverse Mountain (center). Paradise runs west of it, the New
// World wraps in from the east edge back toward Laugh Tale.
export const SEAS = {
  east: { name: "East Blue", note: "The weakest sea. Birthplace of Luffy, Zoro, Nami, Usopp and Sanji." },
  north: { name: "North Blue", note: "Land of Germa 66, Flevance's tragedy and Doflamingo's youth." },
  west: { name: "West Blue", note: "Home of Ohara and the mafia-like families." },
  south: { name: "South Blue", note: "Birthplace of Ace (Baterilla) and the Kid Pirates." },
  paradise: { name: "Grand Line — Paradise", note: "The first half of the Grand Line. Log Poses required." },
  newworld: { name: "New World", note: "The second half. Ruled by the Emperors. Weather and seas are insane." },
  calmbelt: { name: "Calm Belt", note: "Windless seas full of Sea Kings. Amazon Lily and Impel Down lie here." },
  redline: { name: "Red Line", note: "The continent ringing the world. Mary Geoise sits on top, Fish-Man Island far below." },
  sky: { name: "Sky Islands", note: "Islands of cloud floating 10,000 meters above the sea." },
};

// [id, name, sea, x, y, description]
const LOC = [
  ["dawn", "Dawn Island (Foosha Village / Goa Kingdom)", "east", 900, 70, "Quiet windmill village and the walled Goa Kingdom with Gray Terminal. Makino's bar, Dadan's mountain hideout."],
  ["shimotsuki", "Shimotsuki Village", "east", 860, 175, "Where Zoro trained at Koshiro's dojo."],
  ["shells", "Shells Town", "east", 820, 120, "Marine base town once ruled by Captain Morgan."],
  ["orange", "Orange Town", "east", 765, 90, "Small port town once terrorized by Buggy."],
  ["syrup", "Syrup Village (Gecko Islands)", "east", 705, 150, "Usopp's home and Kaya's mansion."],
  ["baratie", "Baratie", "east", 645, 175, "Floating sea restaurant run by Red-Leg Zeff."],
  ["cocoyasi", "Cocoyasi Village (Conomi Islands)", "east", 600, 120, "Nami's home with tangerine groves; once ruled from Arlong Park."],
  ["loguetown", "Loguetown", "east", 560, 215, "The Town of the Beginning and the End, where Gol D. Roger was executed."],
  ["flevance", "Flevance (ruins)", "north", 120, 80, "The White Town, wiped out over Amber Lead Syndrome. Law's homeland."],
  ["spidermiles", "Spider Miles", "north", 200, 145, "Junk town where young Doflamingo built his crew."],
  ["lvneel", "Lvneel Kingdom", "north", 300, 90, "Home of the Montblanc family legend of Noland."],
  ["minion", "Minion Island", "north", 385, 165, "Snowy island where Law ate the Ope Ope no Mi."],
  ["germa", "Germa Kingdom (mobile fleet)", "north", 260, 205, "A kingdom with no land — a fleet of snail-ships ruled by the Vinsmoke family."],
  ["ohara", "Ohara (ruins)", "west", 150, 450, "Island of scholars erased by a Buster Call for studying the Void Century."],
  ["ilusia", "Ilusia Kingdom", "west", 300, 520, "Birthplace of Capone Bege's syndicate dealings."],
  ["baterilla", "Baterilla", "south", 700, 450, "Where Portgas D. Rouge hid her pregnancy for 20 months."],
  ["karate", "Karate Island", "south", 620, 520, "Training ground for martial artists."],
  ["sorbet", "Sorbet Kingdom", "south", 820, 505, "Bartholomew Kuma's former kingdom."],
  ["reverse", "Reverse Mountain", "redline", 500, 300, "Where the four Blues flow uphill and spill into the Grand Line."],
  ["twincape", "Twin Cape", "paradise", 470, 300, "Lighthouse of Crocus and home of the whale Laboon."],
  ["whisky", "Whisky Peak", "paradise", 440, 285, "Cactus island town secretly run by Baroque Works bounty hunters."],
  ["littlegarden", "Little Garden", "paradise", 410, 315, "Prehistoric jungle where the giants Dorry and Brogy dueled for 100 years."],
  ["drum", "Drum Island (Sakura Kingdom)", "paradise", 380, 280, "Winter island of doctors and cherry-blossom snow."],
  ["alabasta", "Alabasta Kingdom", "paradise", 348, 322, "Desert kingdom of the Nefertari family; Alubarna, Rainbase, Nanohana."],
  ["jaya", "Jaya (Mock Town)", "paradise", 310, 300, "Lawless pirate town; half of the island was blasted into the sky."],
  ["skypiea", "Skypiea", "sky", 310, 245, "Sky island of Angel Island, Upper Yard and the Golden Belfry of Shandora."],
  ["longring", "Long Ring Long Land", "paradise", 278, 315, "Island of elongated animals; Davy Back Fight country."],
  ["water7", "Water 7", "paradise", 240, 295, "City of water and shipwrights; Galley-La Company HQ."],
  ["enieslobby", "Enies Lobby", "paradise", 212, 318, "Judicial island of the World Government, gate to Impel Down."],
  ["thriller", "Thriller Bark", "paradise", 180, 285, "Giant ghost ship in the Florian Triangle."],
  ["kuraigana", "Kuraigana Island", "paradise", 255, 335, "Gloomy castle island where Mihawk trained Zoro."],
  ["sabaody", "Sabaody Archipelago", "paradise", 70, 295, "Mangrove islands of bubbles at the foot of the Red Line. Slave auctions and coating shops."],
  ["marineford", "Marineford (old HQ)", "paradise", 105, 322, "Former Marine Headquarters, site of the Summit War."],
  ["amazonlily", "Amazon Lily", "calmbelt", 120, 250, "Island of women in the Calm Belt, home of the Kuja."],
  ["impeldown", "Impel Down", "calmbelt", 150, 348, "The great underwater prison with six levels — and a secret Level 6 and Newkama Land."],
  ["momoiro", "Momoiro Island (Kamabakka Kingdom)", "paradise", 440, 340, "Pink island of okama ruled by Ivankov."],
  ["maryGeoise", "Mary Geoise (Holy Land)", "redline", 22, 258, "Capital of the World Government atop the Red Line. Home of the Celestial Dragons and Imu."],
  ["fishman", "Fish-Man Island", "redline", 22, 362, "Kingdom 10,000 meters under the sea beneath the Red Line."],
  ["newmarineford", "New Marine HQ", "newworld", 975, 255, "Current Marine Headquarters near Mary Geoise's New World side."],
  ["punkhazard", "Punk Hazard", "newworld", 955, 318, "Half fire, half ice; Caesar Clown's former lab."],
  ["dressrosa", "Dressrosa", "newworld", 925, 300, "Kingdom of love, passion and toys; once ruled by Doflamingo."],
  ["zou", "Zou", "newworld", 890, 270, "Mink kingdom on the back of the 1,000-year-old elephant Zunesha."],
  ["wholecake", "Whole Cake Island (Totto Land)", "newworld", 855, 320, "Big Mom's candy-coated empire of 35 islands."],
  ["wano", "Wano Country", "newworld", 805, 290, "Isolated land of samurai and ninja; Flower Capital, Kuri, Ringo."],
  ["onigashima", "Onigashima", "newworld", 795, 330, "Skull-shaped former fortress of Kaido."],
  ["egghead", "Egghead", "newworld", 760, 300, "Futuristic island of Dr. Vegapunk, the island of the future."],
  ["elbaf", "Elbaf", "newworld", 728, 280, "Land of the giants and the Treasure Tree Adam."],
  ["hachinosu", "Hachinosu (Pirate Island)", "newworld", 700, 318, "Blackbeard's base, a lawless island for pirates."],
  ["karaibari", "Karai Bari Island", "newworld", 665, 285, "Base of the Cross Guild."],
  ["sphinx", "Sphinx", "newworld", 640, 320, "Whitebeard's hometown, protected by Marco."],
  ["lodestar", "Lodestar Island", "newworld", 600, 295, "The last island the Log Pose points to."],
  ["laughtale", "Laugh Tale", "newworld", 555, 300, "The final island, found only via the four Road Poneglyphs. Home of the One Piece."],
];

export const LOCATIONS = Object.fromEntries(
  LOC.map(([id, name, sea, x, y, desc]) => [id, { id, name, sea, x, y, desc }]),
);

export const FACTIONS = {
  strawhat: { name: "Straw Hat Pirates", type: "Pirates (Emperor's crew)", desc: "Monkey D. Luffy's crew. Emperors after Wano." },
  redhair: { name: "Red Hair Pirates", type: "Pirates (Emperor)", desc: "Shanks's crew of veterans. Elite and balanced." },
  blackbeard: { name: "Blackbeard Pirates", type: "Pirates (Emperor)", desc: "Marshall D. Teach's crew of Titanic Captains; collectors of Devil Fruits." },
  crossguild: { name: "Cross Guild", type: "Organization (Emperor)", desc: "Buggy as figurehead, Mihawk and Crocodile in control. Puts bounties on Marines." },
  bigmom: { name: "Big Mom Pirates", type: "Pirates (former Emperor)", desc: "Charlotte family rule over Totto Land." },
  beasts: { name: "Beasts Pirates", type: "Pirates (disbanded)", desc: "Kaido's army; fell at Onigashima." },
  whitebeard: { name: "Whitebeard Pirates", type: "Pirates (disbanded)", desc: "Edward Newgate's family. Broke up after Marineford." },
  heart: { name: "Heart Pirates", type: "Pirates", desc: "Trafalgar Law's submarine crew." },
  kid: { name: "Kid Pirates", type: "Pirates", desc: "Eustass Kid's violent crew from South Blue." },
  worstgen: { name: "Worst Generation (independent crews)", type: "Pirates", desc: "Rookies who reached Sabaody the same year as Luffy." },
  marines: { name: "Marines", type: "Military (World Government)", desc: "The WG's navy, from Fleet Admiral to recruits." },
  sword: { name: "SWORD", type: "Covert Marines", desc: "Secret Marine unit whose members 'resigned' to act freely. Koby, Drake, Grus." },
  worldgov: { name: "World Government", type: "Government", desc: "Alliance of 170+ nations led by the Five Elders and secretly Imu." },
  celestial: { name: "Celestial Dragons", type: "Nobility", desc: "Descendants of the 20 founding kings. Above all law." },
  knights: { name: "God's Knights", type: "Celestial guard", desc: "Holy Knights who enforce order among the Celestial Dragons." },
  cp: { name: "Cipher Pol (CP9 / CP0)", type: "WG intelligence", desc: "Assassins and spies; masters of Rokushiki." },
  vegapunk: { name: "Vegapunk & Egghead", type: "Scientists", desc: "The genius and his six satellites." },
  revolutionary: { name: "Revolutionary Army", type: "Rebellion", desc: "Monkey D. Dragon's army seeking to topple the World Government." },
  kuja: { name: "Kuja Pirates", type: "Pirates", desc: "Warrior women of Amazon Lily led by Boa Hancock." },
  roger: { name: "Roger Pirates", type: "Pirates (legendary)", desc: "The crew of the Pirate King. The only ones to reach Laugh Tale." },
  rocks: { name: "Rocks Pirates", type: "Pirates (legendary)", desc: "Rocks D. Xebec's monstrous crew, destroyed at God Valley 38 years ago." },
  donquixote: { name: "Donquixote Pirates", type: "Pirates", desc: "Doflamingo's family; ran the underworld from Dressrosa." },
  baroque: { name: "Baroque Works", type: "Secret criminal org", desc: "Crocodile's agents with number codenames." },
  arlong: { name: "Arlong Pirates", type: "Pirates", desc: "Fish-Man supremacists who ruled Cocoyasi." },
  buggy: { name: "Buggy Pirates", type: "Pirates", desc: "Buggy's circus-themed crew." },
  germa: { name: "Germa 66", type: "Military kingdom", desc: "Vinsmoke family's science army." },
  fishman: { name: "Ryugu Kingdom / Fish-Men", type: "Kingdom", desc: "Fish-Man Island's royal family and people." },
  sunpirates: { name: "Sun Pirates", type: "Pirates", desc: "Fisher Tiger's crew of freed slaves." },
  wano: { name: "Kozuki Clan & Wano samurai", type: "Kingdom", desc: "Samurai of Wano; Nine Red Scabbards." },
  mink: { name: "Mink Tribe", type: "Kingdom", desc: "Furry warriors of Zou with Electro." },
  elbaf: { name: "Elbaf & Giant Warrior Pirates", type: "Kingdom", desc: "Giants who value honor and battle." },
  skypiea: { name: "Skypieans & Shandia", type: "Sky people", desc: "Peoples of the sky islands." },
  alabasta: { name: "Alabasta Kingdom", type: "Kingdom", desc: "Nefertari royal family and guards." },
  drum: { name: "Sakura Kingdom", type: "Kingdom", desc: "Drum Island's reborn kingdom." },
  water7: { name: "Water 7 / Galley-La / Franky Family", type: "City", desc: "Shipwrights and dismantlers." },
  impeldown: { name: "Impel Down", type: "Prison", desc: "Jailers of the great prison." },
  kamabakka: { name: "Newkama / Kamabakka", type: "Okama", desc: "Ivankov's okama nation." },
  dressrosa: { name: "Dressrosa & Straw Hat Grand Fleet", type: "Kingdom / Allies", desc: "Riku family and the seven crews sworn to Luffy." },
  thriller: { name: "Thriller Bark Pirates", type: "Pirates", desc: "Gecko Moria's zombie crew." },
  krieg: { name: "Krieg Pirates", type: "Pirates", desc: "Don Krieg's armada, the largest in East Blue, broken by the Grand Line." },
  blackcat: { name: "Black Cat Pirates", type: "Pirates", desc: "Captain Kuro's crew of thugs, led in his absence by Jango the hypnotist." },
  alvida: { name: "Alvida Pirates", type: "Pirates", desc: "Iron Mace Alvida's small crew, raiding off Shells Town." },
  baratie: { name: "Baratie", type: "Sea restaurant", desc: "Red-Leg Zeff's floating restaurant, whose cooks fight as hard as they cook." },
  eastblue: { name: "East Blue folk", type: "Civilians & loners", desc: "Villagers, wanderers and would-be heroes of East Blue, belonging to no crew." },
  independent: { name: "Independent", type: "Various", desc: "Unaffiliated people of the world." },
};

// Canon timeline, years in the Sea Circle calendar.
export const HISTORY = [
  ["~800 years before present", "The Void Century. The Great Kingdom and Joy Boy fall to an alliance of twenty kings. Poneglyphs are carved to preserve history."],
  ["~800 years ago", "The twenty kings found the World Government; their descendants become the Celestial Dragons in Mary Geoise."],
  ["~800 years ago", "Joy Boy breaks a promise to Fish-Man Island. Noah is left unfinished."],
  ["Year 1460s", "Montblanc Noland visits Jaya; the City of Gold is later lost to the sky."],
  ["Year 1484 (38 years before Luffy sets sail)", "God Valley Incident: Roger and Garp team up and destroy the Rocks Pirates."],
  ["Year 1490s", "Gol D. Roger reaches Laugh Tale with Kozuki Oden and becomes the Pirate King."],
  ["Year 1498 (24 years before)", "Roger is executed in Loguetown, igniting the Great Pirate Era: 'My treasure? It's yours if you want it!'"],
  ["Year 1500 (22 years before)", "Ohara is destroyed by a Buster Call. Young Nico Robin escapes with a 79 million bounty."],
  ["Year 1500s", "Fisher Tiger climbs Mary Geoise and frees slaves; the Sun Pirates are born."],
  ["Year 1502 (20 years before)", "Kozuki Oden is executed by Kaido and Orochi in Wano; the Scabbards leap 20 years into the future."],
  ["Year 1509 (13 years before)", "Flevance falls to Amber Lead Syndrome. Law survives."],
  ["Year 1510 (12 years before)", "Shanks loses his arm saving Luffy from a Sea King and leaves him his straw hat."],
  ["Year 1522", "Luffy sets sail from Foosha Village. The Straw Hats form across East Blue."],
  ["Year 1522", "Alabasta: Crocodile's coup is stopped. Enies Lobby: the Straw Hats declare war on the World Government to save Robin."],
  ["Year 1522", "Sabaody: Luffy punches a Celestial Dragon. Kuma scatters the crew."],
  ["Year 1522", "Summit War of Marineford: Ace and Whitebeard die. Blackbeard steals the Gura Gura no Mi. Sengoku retires; Akainu becomes Fleet Admiral."],
  ["Year 1522–1524", "Two-year timeskip. The Straw Hats train apart."],
  ["Year 1524", "Fish-Man Island, Punk Hazard and Dressrosa: Doflamingo is defeated; the Straw Hat Grand Fleet forms."],
  ["Year 1524", "Whole Cake Island: Sanji is rescued from Big Mom's wedding. Levely: the Seven Warlords system is abolished; Cobra is killed and Vivi goes missing."],
  ["Year 1524", "Wano: Luffy awakens the Hito Hito no Mi, Model: Nika, and defeats Kaido. Big Mom falls to Law and Kid. Luffy and Buggy become Emperors."],
  ["Year 1524", "Cross Guild issues bounties on Marines. Blackbeard defeats Law; Shanks defeats Kid."],
  ["Year 1524", "Egghead Incident: Kizaru and Saint Saturn attack Vegapunk's island; Vegapunk's world broadcast reveals the oceans will rise. Kuma's memories reach Bonney. Lulusia Kingdom is erased by the Mother Flame."],
  ["Year 1524", "Hachinosu: Garp fights to rescue Koby; Kuzan, now with Blackbeard, stops him."],
  ["Year 1524 (present)", "The Straw Hats reach Elbaf, land of the giants. The God's Knights move in the shadows."],
];

export const ERAS = [
  { id: "present", label: "New World Era — Year 1524 (after Egghead)", note: "Default. Character whereabouts in the roster are for this era." },
  { id: "romance", label: "Romance Dawn — Year 1522 (Luffy just set sail)", note: "Whitebeard, Ace and the Warlords are alive; Kaido and Big Mom rule the New World." },
  { id: "timeskip", label: "Timeskip — Year 1523 (after Marineford)", note: "The world in shock after the war; Straw Hats in training." },
  { id: "roger", label: "Age of Roger — Year 1497", note: "Roger, Whitebeard, Shiki and Big Mom vie for the seas. The Straw Hats are children." },
];

// Character creation options.
// Races follow canon. bonus: ability scores. hp: extra max HP. power: a flat edge in fights
// (powerOf). trait: what the Game Master is told. Humans are the balanced baseline: a little of
// everything and no weakness; the others trade a weakness for a big canon strength.
export const RACES = [
  { id: "human", name: "Human", bonus: { strength: 1, speed: 1, durability: 1, intellect: 1, charisma: 1 }, hp: 0, power: 0,
    note: "Balanced: a little better at everything, no weaknesses", trait: "Humans are the balanced baseline: adaptable at everything, weak at nothing." },
  { id: "fishman", name: "Fish-Man", bonus: { strength: 4, durability: 1, charisma: -1 }, hp: 20, power: 4,
    note: "10× human strength, doubled underwater; Fish-Man Karate", trait: "Fish-Men are born with ten times a human's strength, which doubles underwater; they breathe water and many face prejudice on the surface." },
  { id: "merfolk", name: "Merfolk", bonus: { speed: 3, charisma: 2, strength: -1 }, hp: 0, power: 2,
    note: "Fastest swimmers alive; a tail until 30, then legs", trait: "Merfolk are the fastest swimmers in the sea and can talk to fish; mermaids are prized (and hunted) on the surface, and their tail splits into legs at 30." },
  { id: "mink", name: "Mink", bonus: { speed: 3, strength: 2, intellect: -1 }, hp: 10, power: 4,
    note: "Born warriors: Electro from birth; Sulong under a full moon", trait: "Minks are born warriors who use Electro from childhood and, if they look at the full moon, turn into a Sulong of enormous power." },
  { id: "giant", name: "Giant", bonus: { strength: 5, durability: 3, speed: -2, intellect: -1 }, hp: 60, power: 7,
    note: "Over 15m tall and live 300 years; the warriors of Elbaf", trait: "Giants are over fifteen meters tall, live three hundred years and are the mightiest warriors of Elbaf; they hit like a landslide but make a huge target." },
  { id: "dwarf", name: "Tontatta (Dwarf)", bonus: { speed: 4, strength: 2, durability: -2, intellect: -1 }, hp: -20, power: 3,
    note: "Tiny but strong enough to lift a cow; blindingly fast; famously gullible", trait: "Tontatta are tiny people with strength far beyond their size and blinding speed, but they are fragile and famously gullible." },
  { id: "longarm", name: "Long-Arm Tribe", bonus: { strength: 2, speed: 1 }, hp: 0, power: 2,
    note: "Arms with an extra joint: huge reach", trait: "The Long-Arm Tribe have arms with a second elbow, giving them great reach and leverage in a fight." },
  { id: "longleg", name: "Long-Leg Tribe", bonus: { speed: 2, strength: 1 }, hp: 0, power: 2,
    note: "Legs twice a human's length: powerful kicks and strides", trait: "The Long-Leg Tribe have legs twice a normal length: devastating kicks and long, fast strides." },
  { id: "skypiean", name: "Skypiean", bonus: { intellect: 2, speed: 1, durability: -1 }, hp: 0, power: 1,
    note: "Small wings; Dials; Mantra (Observation Haki) comes naturally", trait: "Skypieans come from the sky islands, use Dials and learn Mantra (Observation Haki) more easily than surface people." },
  { id: "lunarian", name: "Lunarian", bonus: { durability: 6, strength: 2, speed: 1, charisma: -2 }, hp: 80, power: 9,
    note: "Nearly indestructible while their back-flames burn; can fly; hunted to near extinction", trait: "Lunarians are among the strongest races ever: while the flames on their backs burn they are nearly indestructible and immune to heat and harsh climates, and they have black wings; the World Government hunted them almost to extinction." },
  { id: "snakeneck", name: "Snakeneck Tribe", bonus: { speed: 1, durability: 1, intellect: 1 }, hp: 0, power: 1,
    note: "Long, flexible necks: they see over anything", trait: "The Snakeneck Tribe have long, flexible necks that let them see and strike from unusual angles." },
  { id: "threeeye", name: "Three-Eye Tribe", bonus: { intellect: 3, charisma: 1, strength: -1 }, hp: 0, power: 2,
    note: "A third eye that can awaken the Voice of All Things", trait: "The Three-Eye Tribe have a third eye; when it awakens they can hear the Voice of All Things and sense what others can't." },
  { id: "halfgiant", name: "Half-Giant", bonus: { strength: 3, durability: 2, speed: -1 }, hp: 30, power: 4,
    note: "Giant blood: far stronger and tougher than a human", trait: "Half-Giants carry giant blood: far bigger, stronger and tougher than humans, though slower." },
  { id: "cyborg", name: "Cyborg", bonus: { durability: 4, strength: 2, speed: -1, charisma: -1 }, hp: 40, power: 4,
    note: "Rebuilt with metal: a steel body full of weapons", trait: "Cyborgs are rebuilt with metal parts: steel-hard bodies and built-in weapons, but they need fuel (cola, for Franky) and maintenance." },
];

export const ORIGINS = ["east", "north", "west", "south", "paradise", "newworld", "sky", "fishman"];

export const AFFILIATIONS = [
  "Rookie Pirate (own crew)",
  "Marine Recruit",
  "Revolutionary Army agent",
  "Bounty Hunter",
  "Wandering Swordsman",
  "Civilian with a dream",
  "Cipher Pol trainee",
  "Escaped slave",
  "Mercenary / Underworld",
  "Scholar / Archaeologist",
  "Runaway Celestial Dragon",
  "Ohara Survivor",
  "Kuja Warrior",
  "Shandian Warrior",
  "Germa 66 Soldier",
  "Galley-La Shipwright",
  "Wano Ronin",
  "Marine Deserter",
  "Shipwrecked Castaway",
  "Impel Down Escapee",
  "Heir of a Fallen Captain",
];

// What a background changes at the start. `desc` is shown when choosing; `note` tells the Game Master.
export const BACKGROUNDS = {
  "Escaped slave": { factions: { celestial: -40 },
    desc: "You bear the Hoof of the Soaring Dragon brand. The Celestial Dragons want their property back.",
    note: "an escaped slave of the Celestial Dragons who still bears the Hoof of the Soaring Dragon brand; slave hunters and nobles recognise it" },
  "Runaway Celestial Dragon": { berries: 20000000, items: ["Jewels", "Jewels"], factions: { celestial: -60, worldgov: -30 },
    desc: "Born in Mary Geoise, you threw it away. Rich for now, but commoners hate your kind and the Government wants you silenced.",
    note: "a former Celestial Dragon who left Mary Geoise of their own will (like Donquixote Homing). Knows the Holy Land's secrets and manners; ordinary people who learn the truth react with hatred, and the World Government wants them silenced" },
  "Ohara Survivor": { reader: true, bounty: 30000000, factions: { worldgov: -40 },
    desc: "You can read the Poneglyphs. That alone put a bounty on your head, like Robin's at age eight.",
    note: "a survivor of the Buster Call on Ohara who can read Poneglyphs; the World Government put a bounty on them for that knowledge alone" },
  "Kuja Warrior": { start: { faction: "kuja", rank: "Warrior" }, loc: "amazonlily", haki: { armament: 1 },
    desc: "Raised on Amazon Lily, you learned Haki as a child. Starts with Armament Haki and a place among the Kuja.",
    note: "a warrior of the Kuja Pirates from Amazon Lily (Haki from childhood; men are not allowed on the island)" },
  "Shandian Warrior": { loc: "skypiea", haki: { observation: 1 },
    desc: "A warrior of Upper Yard. Starts with Mantra — Observation Haki.",
    note: "a Shandian warrior from Skypiea who uses Mantra (Observation Haki), proud of their ancestors from Shandora" },
  "Germa 66 Soldier": { start: { faction: "germa", rank: "Soldier" }, loc: "germa", items: ["Germa Raid Suit"],
    desc: "A soldier of the Vinsmoke family's science army, with a Raid Suit of your own.",
    note: "a soldier of Germa 66 serving the Vinsmoke family, issued a Raid Suit" },
  "Galley-La Shipwright": { loc: "water7", ship: "sloop", berries: 1000000,
    desc: "You learned the trade at Water 7. Start with a sloop you built yourself.",
    note: "a shipwright trained at Galley-La in Water 7, friends with its foremen" },
  "Wano Ronin": { loc: "wano", gear: { weapon: "cutlass" },
    desc: "A masterless samurai from closed-off Wano, with a sword already at your hip.",
    note: "a ronin samurai from Wano, a country closed to the outside world" },
  "Marine Deserter": { bounty: 15000000, items: ["Medical Kit"], factions: { marines: -50 },
    desc: "You threw your Marine coat into the sea. Your old comrades call you a traitor, and you know how they hunt.",
    note: "a Marine who deserted after seeing what 'Absolute Justice' really meant; old comrades hunt them and they know Marine tactics from the inside" },
  "Shipwrecked Castaway": { berries: -5000, items: [],
    desc: "A storm took your ship and everything on it. You wash ashore with your name, a battered rowboat and nothing else.",
    note: "a castaway who just washed ashore after a storm sank their ship; only a battered rowboat came with them, and nobody here knows them" },
  "Impel Down Escapee": { unlock: "bounty_100m", loc: "impeldown", bounty: 80000000, factions: { marines: -30, impeldown: -60, worldgov: -20 },
    desc: "You are breaking out of the great underwater prison right now. Get out alive first.",
    note: "a prisoner in the middle of breaking out of Impel Down; the jailers, Magellan's guards and the Marines are all after them, and fellow prisoners might help or betray them" },
  "Heir of a Fallen Captain": { unlock: "inherited", ship: "sloop", items: ["Den Den Mushi"],
    desc: "Your captain died in your arms. You carry their flag, their ship and a debt to whoever killed them.",
    note: "the heir of a small pirate captain who was killed; they inherited the captain's ship and flag and want to find the killer" },
};

// Head starts a new character can take once a feat has unlocked them (see legacy.js).
export const LEGACY_PERKS = [
  { id: "snail", unlock: "crew_5", name: "A Den Den Mushi", desc: "Start with a snail phone.", items: ["Den Den Mushi"] },
  { id: "purse", unlock: "island", name: "A Captain's Purse", desc: "Start with ฿1,000,000 more.", berries: 1000000 },
  { id: "pose", unlock: "visit_20", name: "An Eternal Pose", desc: "Start with an Eternal Pose.", items: ["Eternal Pose"] },
  { id: "blade", unlock: "level_10", name: "A Fine Cutlass", desc: "Start with a Fine Cutlass equipped.", gear: { weapon: "cutlass" } },
];

export const STYLES = [
  { id: "swordsman", name: "Swordsman", bonus: { strength: 2, speed: 1 } },
  { id: "brawler", name: "Brawler / Martial Artist", bonus: { strength: 2, durability: 1 } },
  { id: "kicker", name: "Kick Fighter", bonus: { speed: 2, strength: 1 } },
  { id: "sniper", name: "Sniper", bonus: { intellect: 1, speed: 1, charisma: 1 } },
  { id: "navigator", name: "Navigator", bonus: { intellect: 3 } },
  { id: "doctor", name: "Doctor", bonus: { intellect: 2, charisma: 1 } },
  { id: "cook", name: "Cook", bonus: { charisma: 2, speed: 1 } },
  { id: "shipwright", name: "Shipwright", bonus: { durability: 2, intellect: 1 } },
  { id: "musician", name: "Musician", bonus: { charisma: 3 } },
  { id: "archaeologist", name: "Archaeologist", bonus: { intellect: 3 } },
  { id: "rokushiki", name: "Rokushiki user", bonus: { speed: 2, durability: 1 } },
  { id: "fishmankarate", name: "Fish-Man Karate", bonus: { strength: 2, durability: 1 } },
  { id: "gunslinger", name: "Gunslinger", bonus: { speed: 2, intellect: 1 } },
];

export const DREAMS = [
  "Become the Pirate King",
  "Become the world's greatest swordsman",
  "Find the All Blue",
  "Draw a map of the entire world",
  "Read the Rio Poneglyph and learn the True History",
  "Become a brave warrior of the sea",
  "Become an Admiral and protect the innocent",
  "Topple the World Government",
  "Free every slave in the world",
  "Become the richest person alive",
  "Avenge my destroyed home",
  "Find my lost family",
];

// Unclaimed, non-canon fruits for random rolls.
export const RANDOM_FRUITS = [
  "Kaze Kaze no Mi (Logia: wind)",
  "Hagane Hagane no Mi (Paramecia: steel body)",
  "Kurai Kurai no Mi (Paramecia: absorb light)",
  "Neko Neko no Mi, Model: Snow Leopard (Zoan)",
  "Tori Tori no Mi, Model: Albatross (Zoan)",
  "Oto Oto no Mi (Paramecia: sound waves)",
  "Jiki Jiki no Mi (Paramecia: magnetism of others' blood)",
  "Kusa Kusa no Mi (Paramecia: grow plants)",
  "Shio Shio no Mi (Paramecia: salt manipulation)",
  "Nami Nami no Mi (Paramecia: create waves on land)",
  "Hebi Hebi no Mi, Model: Basilisk (Ancient Zoan)",
  "Inu Inu no Mi, Model: Fenrir (Mythical Zoan)",
  "Tetsu Tetsu no Mi (Paramecia: iron chains)",
  "Kagami Kagami no Mi (Paramecia: mirrors)",
  "Raku Raku no Mi (Paramecia: absorb fatigue)",
  "Kumo Kumo no Mi (Logia: clouds)",
  "Hari Hari no Mi (Paramecia: needles)",
  "Kani Kani no Mi (Zoan: giant crab)",
];
// Codex descriptions for the game's own (non-canon) fruits above, in the style of the canon ones.
export const RANDOM_FRUIT_DESC = {
  "Kaze Kaze no Mi": "Become and control wind; slice with gales, ride updrafts and turn aside blows as a breeze",
  "Hagane Hagane no Mi": "Turn any part of the body to hardened steel; blades break on it and fists hit like cannonballs",
  "Kurai Kurai no Mi": "Absorb light into the body and release it as blinding flashes and searing beams; leaves the area in darkness",
  "Neko Neko no Mi, Model: Snow Leopard": "Become a snow leopard or a hybrid; silent on ice and snow, with claws and speed made for the cold",
  "Tori Tori no Mi, Model: Albatross": "Become an albatross or a hybrid; glide for days over open sea and strike with huge wings",
  "Oto Oto no Mi": "Create and control sound waves; shatter stone with a shout, deafen crowds or hear a whisper across an island",
  "Kusa Kusa no Mi": "Grow and control plants at will; vines bind foes, thorns guard allies and roots split the ground",
  "Shio Shio no Mi": "Create and control salt; dry out anything it touches, build crystal walls and harden water into blades",
  "Nami Nami no Mi": "Raise waves on land, rippling the ground like the sea; topple buildings and surf across solid earth",
  "Hebi Hebi no Mi, Model: Basilisk": "Become a basilisk, a crowned serpent of legend; scales like armor and a stare that freezes prey in fear",
  "Inu Inu no Mi, Model: Fenrir": "Become Fenrir, the giant wolf of legend; jaws that break chains and a howl that chills armies",
  "Tetsu Tetsu no Mi": "Create and control iron chains from the body; bind, whip and drag anything within reach",
  "Kagami Kagami no Mi": "Create mirrors that reflect attacks back and link to each other, letting the user step between them",
  "Raku Raku no Mi": "Absorb fatigue from yourself and others by touch; never tire, and drain the strength from a foe",
  "Kumo Kumo no Mi": "Become and control clouds; drift through attacks, ride the sky and smother enemies in fog",
  "Hari Hari no Mi": "Grow needles from any part of the body; fire them like arrows or become a living pincushion",
  "Kani Kani no Mi": "Become a giant crab or a hybrid; a crushing shell and pincers that can snap a ship's mast",
};

// Well-known canon fruits. If the player takes one, the canon owner has a different power in this timeline.
// [name, type, canon owner, power]
export const CANON_FRUITS = [
  ["Gomu Gomu no Mi", "Paramecia (true name: Hito Hito no Mi, Model: Nika)", "Monkey D. Luffy", "Rubber body; awakens into Nika, the Sun God"],
  ["Mera Mera no Mi", "Logia", "Portgas D. Ace / Sabo", "Become and control fire"],
  ["Hie Hie no Mi", "Logia", "Kuzan", "Become and control ice"],
  ["Magu Magu no Mi", "Logia", "Sakazuki", "Become and control magma"],
  ["Pika Pika no Mi", "Logia", "Borsalino", "Become light; light-speed kicks and lasers"],
  ["Goro Goro no Mi", "Logia", "Enel", "Become lightning; 200 million volts"],
  ["Suna Suna no Mi", "Logia", "Crocodile", "Become sand; dehydrate anything touched"],
  ["Moku Moku no Mi", "Logia", "Smoker", "Become and control smoke"],
  ["Yami Yami no Mi", "Logia", "Marshall D. Teach", "Darkness that absorbs and nullifies Devil Fruit powers"],
  ["Mori Mori no Mi", "Logia", "Aramaki", "Become a forest; drain nutrients"],
  ["Gura Gura no Mi", "Paramecia", "Edward Newgate / Marshall D. Teach", "Quakes that can split the world"],
  ["Ope Ope no Mi", "Paramecia", "Trafalgar Law", "ROOM: surgery on anything inside the sphere; can grant eternal youth"],
  ["Ito Ito no Mi", "Paramecia", "Donquixote Doflamingo", "Strings: control people, cut, fly on clouds"],
  ["Hana Hana no Mi", "Paramecia", "Nico Robin", "Sprout body parts on any surface"],
  ["Bara Bara no Mi", "Paramecia", "Buggy", "Split body into pieces; immune to slashes"],
  ["Mero Mero no Mi", "Paramecia", "Boa Hancock", "Petrify anyone with impure thoughts"],
  ["Soru Soru no Mi", "Paramecia", "Charlotte Linlin", "Steal lifespan and give souls to objects (homies)"],
  ["Mochi Mochi no Mi", "Special Paramecia", "Charlotte Katakuri", "Create and become mochi"],
  ["Nikyu Nikyu no Mi", "Paramecia", "Bartholomew Kuma", "Paws that repel anything, even pain and memories"],
  ["Kage Kage no Mi", "Paramecia", "Gecko Moria", "Steal and control shadows"],
  ["Yomi Yomi no Mi", "Paramecia", "Brook", "Revive once after death; soul powers"],
  ["Jiki Jiki no Mi", "Paramecia", "Eustass Kid", "Magnetism"],
  ["Toshi Toshi no Mi", "Paramecia", "Jewelry Bonney", "Change anyone's age"],
  ["Zushi Zushi no Mi", "Paramecia", "Issho", "Control gravity; pull meteors"],
  ["Doku Doku no Mi", "Paramecia", "Magellan", "Produce and control poison"],
  ["Bari Bari no Mi", "Paramecia", "Bartolomeo", "Create unbreakable barriers"],
  ["Hobi Hobi no Mi", "Paramecia", "Sugar", "Turn people into toys erased from memory"],
  ["Shiro Shiro no Mi", "Paramecia", "Capone Bege", "Become a living fortress"],
  ["Horu Horu no Mi", "Paramecia", "Emporio Ivankov", "Control hormones"],
  ["Mane Mane no Mi", "Paramecia", "Bentham", "Copy anyone's face and body"],
  ["Suke Suke no Mi", "Paramecia", "Shiryu", "Invisibility"],
  ["Wara Wara no Mi", "Paramecia", "Basil Hawkins", "Straw voodoo dolls that redirect damage"],
  ["Kilo Kilo no Mi", "Paramecia", "Miss Valentine", "Change body weight from 1 to 10,000 kg"],
  ["Doru Doru no Mi", "Paramecia", "Galdino", "Create hard wax"],
  ["Hito Hito no Mi", "Zoan", "Tony Tony Chopper", "Gain human traits"],
  ["Tori Tori no Mi, Model: Phoenix", "Mythical Zoan", "Marco", "Blue flames of regeneration; flight"],
  ["Uo Uo no Mi, Model: Seiryu", "Mythical Zoan", "Kaido", "Become an azure dragon; flame breath, wind blades"],
  ["Inu Inu no Mi, Model: Okuchi no Makami", "Mythical Zoan", "Yamato", "Become a divine ice wolf"],
  ["Hito Hito no Mi, Model: Daibutsu", "Mythical Zoan", "Sengoku", "Become a giant golden Buddha; shockwaves"],
  ["Neko Neko no Mi, Model: Leopard", "Carnivorous Zoan", "Rob Lucci", "Leopard form"],
  ["Ryu Ryu no Mi, Model: Pteranodon", "Ancient Zoan", "King", "Flying pteranodon"],
  ["Ryu Ryu no Mi, Model: Allosaurus", "Ancient Zoan", "X Drake", "Allosaurus form"],
  ["Ushi Ushi no Mi, Model: Giraffe", "Zoan", "Kaku", "Giraffe form; the deadliest neck"],
  ["Nomi Nomi no Mi", "Paramecia", "Dr. Vegapunk (Stella)", "Infinite memory capacity; brain grows"],
  // ── More of the series' fruits ──
  ["Sube Sube no Mi", "Paramecia", "Alvida", "Perfectly smooth, slippery skin; attacks slide right off"],
  ["Bomu Bomu no Mi", "Paramecia", "Mr. 5", "Make any part of the body, even breath and snot, explode; immune to explosions"],
  ["Baku Baku no Mi", "Paramecia", "Wapol", "Eat anything, then fuse what was eaten into the body or turn into it"],
  ["Supa Supa no Mi", "Paramecia", "Daz Bonez / S-Hawk", "Turn any part of the body into a steel blade; the body becomes as hard as steel"],
  ["Toge Toge no Mi", "Paramecia", "Zala", "Grow sharp spikes from anywhere on the body"],
  ["Ori Ori no Mi", "Paramecia", "Hina", "Turn the body into iron bars that bind anyone they pass through"],
  ["Bane Bane no Mi", "Paramecia", "Bellamy", "Turn the legs (or any limb) into springs for huge jumps and blows"],
  ["Noro Noro no Mi", "Paramecia", "Foxy", "The Noro Noro Beam slows anything it hits for 30 seconds"],
  ["Doa Doa no Mi", "Paramecia", "Blueno", "Make doors in anything, even in the air itself"],
  ["Awa Awa no Mi", "Paramecia", "Kalifa", "Make soap bubbles that scrub away a person's strength"],
  ["Beri Beri no Mi", "Paramecia", "Very Good", "Split the body into many berry-shaped balls"],
  ["Sabi Sabi no Mi", "Paramecia", "Shu", "Rust any metal by touching it"],
  ["Horo Horo no Mi", "Paramecia", "Perona", "Ghosts: Negative Hollows drain the will to fight; an astral body leaves the real one"],
  ["Choki Choki no Mi", "Paramecia", "Inazuma", "Hands become scissors that cut anything as if it were paper"],
  ["Mato Mato no Mi", "Paramecia", "Vander Decken IX", "Anything thrown at a marked target keeps flying until it hits"],
  ["Buki Buki no Mi", "Paramecia", "Baby 5", "Turn any part of the body into weapons"],
  ["Guru Guru no Mi", "Paramecia", "Buffalo", "Spin parts of the body like propellers; fly"],
  ["Beta Beta no Mi", "Paramecia", "Trebol", "Sticky, flammable mucus body"],
  ["Hira Hira no Mi", "Paramecia", "Diamante", "Make solid things flutter like flags, and stiffen them again"],
  ["Ishi Ishi no Mi", "Paramecia", "Pica", "Merge with stone and move it as a giant body"],
  ["Nagi Nagi no Mi", "Paramecia", "Donquixote Rosinante", "Silence: soundproof barriers around people or places"],
  ["Chiyu Chiyu no Mi", "Paramecia", "Mansherry", "Tears that heal any wound"],
  ["Sui Sui no Mi", "Paramecia", "Señor Pink", "Swim through the ground and walls as if they were water"],
  ["Nui Nui no Mi", "Paramecia", "Leo", "Stitch anything together, even people to the ground"],
  ["Ato Ato no Mi", "Paramecia", "Jora", "Turn people and things into modern art"],
  ["Pamu Pamu no Mi", "Paramecia", "Gladius", "Make the body and anything touched swell and burst"],
  ["Jake Jake no Mi", "Paramecia", "Kelly Funk", "Become a jacket and control whoever wears it"],
  ["Mira Mira no Mi", "Paramecia", "Charlotte Brûlée", "Make mirrors that copy, reflect and open into the Mirro-World"],
  ["Pero Pero no Mi", "Paramecia", "Charlotte Perospero", "Create and control candy, hard enough to trap and crush"],
  ["Bisu Bisu no Mi", "Paramecia", "Charlotte Cracker", "Create biscuits; armoured biscuit soldiers fight for him"],
  ["Shibo Shibo no Mi", "Paramecia", "Charlotte Smoothie", "Wring the liquid out of anything, even people"],
  ["Netsu Netsu no Mi", "Paramecia", "Charlotte Oven", "Heat the body hot enough to boil the sea"],
  ["Hoya Hoya no Mi", "Paramecia", "Charlotte Daifuku", "Summon a fighting genie by rubbing the body"],
  ["Memo Memo no Mi", "Paramecia", "Charlotte Pudding", "Pull out memories like film and cut or edit them"],
  ["Bata Bata no Mi", "Paramecia", "Charlotte Galette", "Create and control butter"],
  ["Kuri Kuri no Mi", "Paramecia", "Charlotte Opera", "Create and control cream"],
  ["Buku Buku no Mi", "Paramecia", "Charlotte Mont-d'Or", "Book World: trap people inside books"],
  ["Kuku Kuku no Mi", "Paramecia", "Streusen", "Cook anything, even buildings, into food"],
  ["Fuku Fuku no Mi", "Paramecia", "Kin'emon", "Conjure clothes onto anyone, as disguises"],
  ["Fude Fude no Mi", "Paramecia", "Kurozumi Kanjuro", "Drawings come to life"],
  ["Maki Maki no Mi", "Paramecia", "Raizo", "Store anything in scrolls and release it"],
  ["Juku Juku no Mi", "Paramecia", "Shinobu", "Ripen anything until it rots, or people until they age"],
  ["Toki Toki no Mi", "Paramecia", "Kozuki Toki", "Send yourself or others forward in time"],
  ["Oto Oto no Mi", "Paramecia", "Scratchmen Apoo", "The body is a musical instrument; sound attacks that cut and blast"],
  ["Kobu Kobu no Mi", "Paramecia", "Belo Betty", "Inspire people, awakening their fighting strength"],
  ["Ton Ton no Mi", "Paramecia", "Machvise", "Change body weight, up to tons"],
  ["Giro Giro no Mi", "Paramecia", "Viola", "See through anything and into people's minds, across great distances"],
  ["Oshi Oshi no Mi", "Paramecia", "Morley", "Push and move the ground like clay"],
  ["Kibi Kibi no Mi", "Paramecia", "Tama", "Millet dumplings that tame any creature that eats them"],
  ["Kira Kira no Mi", "Paramecia", "Jozu", "Turn the body into diamond"],
  ["Woshu Woshu no Mi", "Paramecia", "Tsuru", "Wash people and hang them out to dry, wrung of their will"],
  ["Wapu Wapu no Mi", "Paramecia", "Van Augur", "Warp himself and others across distances"],
  ["Shiku Shiku no Mi", "Paramecia", "Doc Q", "Spread and cure diseases"],
  ["Riki Riki no Mi", "Paramecia", "Jesus Burgess", "Superhuman physical strength"],
  ["Shima Shima no Mi", "Paramecia", "Avalo Pizarro", "Merge with an island and move it as his body"],
  ["Deka Deka no Mi", "Paramecia", "Sanjuan Wolf", "Become enormous, many times his normal size"],
  ["Gabu Gabu no Mi", "Paramecia", "Vasco Shot", "Create and control alcohol; breathes fire with it"],
  ["Gasu Gasu no Mi", "Logia", "Caesar Clown", "Become and control gas, even removing the oxygen around foes"],
  ["Yuki Yuki no Mi", "Logia", "Monet", "Become and control snow"],
  ["Numa Numa no Mi", "Logia", "Caribou", "Become a bottomless swamp that swallows anything"],
  ["Ushi Ushi no Mi, Model: Bison", "Zoan", "Dalton", "Become a bison or a hybrid"],
  ["Inu Inu no Mi, Model: Dachshund", "Zoan", "Lassoo", "Turns a gun into a dachshund that fires"],
  ["Inu Inu no Mi, Model: Jackal", "Zoan", "Chaka", "Become a jackal or a hybrid"],
  ["Tori Tori no Mi, Model: Falcon", "Zoan", "Pell", "Become a falcon or a hybrid; flight"],
  ["Mogu Mogu no Mi", "Zoan", "Miss Merry Christmas", "Become a mole or a hybrid; tunnel underground"],
  ["Inu Inu no Mi, Model: Wolf", "Zoan", "Jabra", "Become a wolf or a hybrid"],
  ["Zou Zou no Mi", "Zoan", "Funkfreed", "Turns a sword into an elephant that is also a sword"],
  ["Uma Uma no Mi", "Zoan", "Pierre", "Become a horse; a bird that ate it becomes a winged horse"],
  ["Hebi Hebi no Mi, Model: Anaconda", "Zoan", "Boa Sandersonia", "Become an anaconda or a hybrid"],
  ["Hebi Hebi no Mi, Model: King Cobra", "Zoan", "Boa Marigold", "Become a king cobra or a hybrid"],
  ["Hebi Hebi no Mi, Model: Yamata no Orochi", "Mythical Zoan", "Kurozumi Orochi", "Become an eight-headed serpent; each head is a life"],
  ["Ryu Ryu no Mi, Model: Brachiosaurus", "Ancient Zoan", "Queen", "Become a brachiosaurus or a hybrid"],
  ["Ryu Ryu no Mi, Model: Spinosaurus", "Ancient Zoan", "Page One", "Become a spinosaurus or a hybrid"],
  ["Ryu Ryu no Mi, Model: Pachycephalosaurus", "Ancient Zoan", "Ulti", "Become a pachycephalosaurus or a hybrid; skull-crushing headbutts"],
  ["Ryu Ryu no Mi, Model: Triceratops", "Ancient Zoan", "Sasaki", "Become a triceratops or a hybrid; spins its frill like a propeller"],
  ["Zou Zou no Mi, Model: Mammoth", "Ancient Zoan", "Jack", "Become a mammoth or a hybrid"],
  ["Neko Neko no Mi, Model: Saber Tiger", "Ancient Zoan", "Who's-Who", "Become a saber-toothed tiger or a hybrid"],
  ["Kumo Kumo no Mi, Model: Rosamygale Grauvogeli", "Ancient Zoan", "Black Maria", "Become an ancient spider or a hybrid; webs and poison"],
  ["Inu Inu no Mi, Model: Kyubi no Kitsune", "Mythical Zoan", "Catarina Devon", "Become a nine-tailed fox; transform into anyone"],
  ["Kame Kame no Mi", "Zoan", "Pekoms", "Become a turtle or a hybrid; a near-unbreakable shell"],
  ["Sara Sara no Mi, Model: Axolotl", "Zoan", "Smiley", "An artificially fed slime becomes a giant poison-gas axolotl"],
  ["Komori Komori no Mi, Model: Vampire Bat", "Zoan", "Stussy", "Become a vampire bat; drain blood"],
  // ── From the films and anime-only arcs (not canon) ──
  ["Goe Goe no Mi", "Paramecia (film: One Piece: The Movie)", "El Drago", "Shout destructive blasts of sound from the mouth"],
  ["Ame Ame no Mi", "Logia (film: Dead End Adventure)", "Gasparde", "Become and control sticky syrup"],
  ["Fuwa Fuwa no Mi", "Paramecia (film: Strong World)", "Shiki", "Make anything not alive, and himself, float and fly"],
  ["Modo Modo no Mi", "Paramecia (film: One Piece Film: Z)", "Ain", "Turn back the age of anything she touches by 12 years"],
  ["Mosa Mosa no Mi", "Paramecia (film: One Piece Film: Z)", "Binz", "Make plants grow and move at will"],
  ["Goru Goru no Mi", "Paramecia (film: One Piece Film: Gold)", "Gild Tesoro", "Control any gold he has touched"],
  ["Raki Raki no Mi", "Paramecia (film: One Piece Film: Gold)", "Baccarat", "Absorb other people's luck by touching them"],
  ["Nuke Nuke no Mi", "Paramecia (film: One Piece Film: Gold)", "Tanaka", "Pass through any solid object"],
  ["Gasha Gasha no Mi", "Paramecia (film: One Piece: Stampede)", "Douglas Bullet", "Combine and reshape machines and weapons into armour"],
  ["Uta Uta no Mi", "Paramecia (film: One Piece Film: Red)", "Uta", "Pull anyone who hears her sing into the Uta World"],
  ["Atsu Atsu no Mi", "Paramecia (anime only: Ice Hunter)", "Accino", "Generate intense heat, up to 10,000 degrees"],
  ["Kachi Kachi no Mi", "Paramecia (anime only: Ice Hunter)", "Campacino", "Raise body heat to harden like rock"],
];

// ── Allegiance ──
// Sides the player can serve. "own" = captain of their own crew; any FACTIONS id = member of that group.
export const RANKS = {
  marines: ["Seaman Recruit", "Seaman", "Petty Officer", "Chief Petty Officer", "Ensign", "Lieutenant", "Lieutenant Commander", "Commander", "Captain", "Commodore", "Rear Admiral", "Vice Admiral", "Admiral", "Fleet Admiral"],
  sword: ["Agent", "Senior Agent", "Captain"],
  cp: ["Trainee", "Agent", "CP9 Agent", "CP-AIGIS0 Agent"],
  worldgov: ["Clerk", "Officer", "Director", "Commander-in-Chief"],
  revolutionary: ["Recruit", "Soldier", "Officer", "Army Commander", "Chief of Staff"],
  pirate: ["Apprentice", "Crewmate", "Officer", "Commander", "First Mate"],
};
export const WG_SIDE = new Set(["marines", "sword", "worldgov", "cp", "knights", "celestial", "impeldown"]);

// Starting allegiance per background (see AFFILIATIONS).
export const AFFILIATION_START = {
  "Rookie Pirate (own crew)": { faction: "own", rank: "Captain" },
  "Marine Recruit": { faction: "marines", rank: "Seaman Recruit" },
  "Revolutionary Army agent": { faction: "revolutionary", rank: "Recruit" },
  "Cipher Pol trainee": { faction: "cp", rank: "Trainee" },
};

// Bonds a relationship can have.
export const BONDS = ["friend", "nakama", "rival", "romance", "mentor", "student", "sworn brother/sister", "sworn enemy", "betrayed"];

// Characters who are minors (or childlike) in canon: never a romance target.
export const MINORS = new Set(["Tama", "Kozuki Momonosuke", "Tony Tony Chopper", "Aisa", "Charlotte Pudding", "Shirahoshi", "Carrot", "Rebecca", "Kaya", "Sugar"]);

// ── Crew & ship ──
export const CREW_ROLES = ["First Mate", "Navigator", "Helmsman", "Cook", "Doctor", "Sniper", "Shipwright", "Musician", "Archaeologist", "Swordsman", "Fighter", "Lookout", "Scientist", "Technician", "Strategist", "Spy", "Crewmate"];

export const SHIPS = [
  { id: "rowboat", name: "Rowboat", cost: 0, hull: 40, note: "Fine for East Blue, suicide on the Grand Line." },
  { id: "sloop", name: "Sloop", cost: 3000000, hull: 100, note: "A small sailing ship like the Going Merry's cousins." },
  { id: "caravel", name: "Caravel", cost: 30000000, hull: 180, note: "The Going Merry was a caravel." },
  { id: "brig", name: "Brig", cost: 120000000, hull: 260, note: "A proper Grand Line ship." },
  // Navy ships: issued to the Government side at any port (no Water 7 needed), every one with a seastone keel.
  { id: "patrol", name: "Marine Patrol Ship", cost: 2000000, hull: 120, gov: true, keel: true, note: "A small Navy cutter for coastal patrols." },
  { id: "warship", name: "Marine Warship", cost: 80000000, hull: 300, gov: true, keel: true, note: "The Navy's standard gull-prowed warship, cannons on every deck." },
  { id: "battleship", name: "Marine Battleship", cost: 300000000, hull: 400, gov: true, keel: true, note: "A Vice Admiral's flagship, the Navy's best, built by its own shipwrights." },
  { id: "adam", name: "Adam Wood Brig", cost: 400000000, hull: 400, note: "Built from the Treasure Tree Adam, like the Thousand Sunny. Only at Water 7.", at: "water7" },
];

export const SHIP_UPGRADES = [
  { id: "cannons", name: "Broadside Cannons", cost: 2000000, note: "Enemy ships at sea start a fight already battered (−20% HP), and your broadsides in a ship-to-ship battle hit far harder." },
  { id: "kitchen", name: "Proper Galley", cost: 500000, note: "Crew morale doesn't drop on long voyages." },
  { id: "sickbay", name: "Sick Bay", cost: 1000000, note: "Heal 3% of your HP for every day that passes." },
  { id: "logpose", name: "Log Pose", cost: 300000, note: "Navigate the Grand Line. Without one, every Grand Line voyage drifts off course and takes twice as long." },
  { id: "eternal", name: "Eternal Pose Collection", cost: 5000000, note: "Sail straight to known islands: no waiting for the Log Pose to set (−1 day per Grand Line voyage)." },
  { id: "coating", name: "Bubble Coating", cost: 10000000, note: "Required to sail undersea to Fish-Man Island. Only at Sabaody.", at: "sabaody" },
  { id: "seastone", name: "Seastone Keel", cost: 40000000, note: "Sea Kings can't sense the ship — cross the Calm Belt. Marine tech." },
  { id: "library", name: "Library & Map Room", cost: 3000000, note: "Charts for the navigator: +2 against storms at sea." },
  { id: "coupdeburst", name: "Coup de Burst", cost: 25000000, note: "Blast the ship into the sky to escape any fight at sea (฿500,000 of cola a shot)." },
];

// ── Main quest: the Road Poneglyphs that point to Laugh Tale ──
export const ROAD_PONEGLYPHS = [
  { id: "zou", name: "Zou's Road Poneglyph", loc: "zou", note: "Guarded by the Mink Tribe and the Kozuki clan's allies." },
  { id: "wholecake", name: "Big Mom's Road Poneglyph", loc: "wholecake", keeper: "Charlotte Linlin", note: "Kept in Big Mom's treasury in the Whole Cake Chateau." },
  { id: "onigashima", name: "Kaido's Road Poneglyph", loc: "onigashima", keeper: "Kaido", note: "Hidden in Onigashima's Treasure Room." },
  { id: "fourth", name: "The Fourth Road Poneglyph", loc: null, note: "Whereabouts unknown. Rumors point to the Emperors' crews." },
];

// ── Loyalty ──
// How hard people are to win over. rate scales loyalty gains; cap is the most they will ever give.
// Only cap 100 can become "bonded for life". Character entries override their faction.
export const LOYALTY_RULES = {
  blackbeard: { rate: 0.4, cap: 55, note: "Blackbeard Pirates follow their own ambitions and betray whenever it pays." },
  celestial: { rate: 0.3, cap: 30, note: "A Celestial Dragon sees you as beneath them." },
  knights: { rate: 0.3, cap: 40, note: "God's Knights serve the Holy Land, not people." },
  cp: { rate: 0.5, cap: 70, note: "Trained to put the World Government first." },
  worldgov: { rate: 0.5, cap: 70, note: "The World Government always comes first." },
  donquixote: { rate: 0.6, cap: 80, note: "Their real family is Doflamingo's." },
  beasts: { rate: 0.6, cap: 85, note: "Respect only raw strength." },
  bigmom: { rate: 0.6, cap: 85, note: "Family first, always." },
  marines: { rate: 0.7, cap: 90, note: "Justice comes before any friend." },
};
export const CHARACTER_LOYALTY = {
  "Marshall D. Teach": { rate: 0.2, cap: 20, note: "Teach is loyal to no one but his dream." },
  "Donquixote Doflamingo": { rate: 0.3, cap: 35, note: "Doflamingo only uses people." },
  "Charlotte Linlin": { rate: 0.3, cap: 40, note: "Big Mom's moods rule her." },
  "Kaido": { rate: 0.4, cap: 60, note: "Kaido respects only those who might kill him." },
  "Sakazuki": { rate: 0.1, cap: 10, note: "Absolute Justice has no room for you." },
  "Imu": { rate: 0, cap: 0, note: "Imu cannot be swayed." },
  "Crocodile": { rate: 0.5, cap: 70, note: "Crocodile trusts no one." },
  "Kuzan": { rate: 0.4, cap: 50, note: "Kuzan's true goals are his own." },
  "Rob Lucci": { rate: 0.3, cap: 50, note: "Lucci serves Dark Justice." },
  "Caesar Clown": { rate: 0.4, cap: 40, note: "Caesar sells out anyone to save himself." },
  "York": { rate: 0.4, cap: 30, note: "York's greed comes first." },
  "Spandam": { rate: 0.3, cap: 30, note: "Spandam's only loyalty is to himself." },
  "Buggy": { rate: 0.8, cap: 75, note: "Buggy will run the moment things look bad." },
  "Bartolomeo": { rate: 1.5, cap: 100, note: "Already a superfan of anyone brave enough." },
  "Tony Tony Chopper": { rate: 1.3, cap: 100, note: "Opens his heart quickly to kind people." },
};

// ── Who controls each island (Year 1524). null = nobody. Can change during play. ──
export const CONTROL = {
  dawn: "worldgov", shimotsuki: "independent", shells: "marines", orange: "independent", syrup: "independent",
  baratie: "independent", cocoyasi: "independent", loguetown: "marines", flevance: null, spidermiles: "independent",
  lvneel: "worldgov", minion: "independent", germa: "germa", ohara: null, ilusia: "worldgov", baterilla: "worldgov",
  karate: "independent", sorbet: "worldgov", reverse: null, twincape: "independent", whisky: "independent",
  littlegarden: null, drum: "drum", alabasta: "alabasta", jaya: "independent", skypiea: "skypiea",
  longring: "independent", water7: "worldgov", enieslobby: "worldgov", thriller: "thriller", kuraigana: "crossguild",
  sabaody: "worldgov", marineford: "marines", amazonlily: "kuja", impeldown: "impeldown", momoiro: "revolutionary",
  maryGeoise: "celestial", fishman: "strawhat", newmarineford: "marines", punkhazard: "marines", dressrosa: "dressrosa",
  zou: "mink", wholecake: "bigmom", wano: "wano", onigashima: "wano", egghead: "vegapunk", elbaf: "elbaf",
  hachinosu: "blackbeard", karaibari: "crossguild", sphinx: "whitebeard", lodestar: null, laughtale: null,
};
// Factions whose islands belong to the World Government's world (members, bases, the Holy Land).
export const WG_MEMBERS = new Set(["worldgov", "marines", "sword", "celestial", "knights", "cp", "impeldown", "alabasta", "drum", "dressrosa"]);
export const CONTROL_COLOR = {
  own: "#b5e48c", // your own territory
  worldgov: "#9fb3c8", marines: "#4d9de0", celestial: "#ffd166", revolutionary: "#e15554", strawhat: "#f28c28",
  bigmom: "#ff70a6", blackbeard: "#3a3a3a", crossguild: "#a47148", wano: "#c1121f", kuja: "#d63384", mink: "#bc8a5f",
  elbaf: "#6a994e", whitebeard: "#adb5bd", vegapunk: "#7ae7ff", impeldown: "#6c757d", germa: "#2a9d8f",
  alabasta: "#e9c46a", drum: "#e0fbfc", dressrosa: "#f4a261", skypiea: "#ffffff", thriller: "#7b2cbf", independent: "#8ecae6",
};

// ── Battle preparations: rolled before the fight (d20 + stat modifier + half level vs 10 + foe power / 8). ──
export const TACTICS = [
  { id: "headon", label: "Fight head-on", stat: null, desc: "No tricks." },
  { id: "flank", label: "Have an ally flank them", stat: "charisma", needsCrew: true, desc: "Success: a crewmate strikes each round for 3 rounds. Failure: they get hurt and morale drops." },
  { id: "ambush", label: "Ambush them", stat: "speed", desc: "Success: a free heavy blow before the fight. Failure: they spot you and strike first." },
  { id: "trap", label: "Set a trap", stat: "intellect", desc: "Success: they start the fight wounded. Failure: wasted effort." },
  { id: "study", label: "Study their fighting style", stat: "intellect", desc: "Success: you read their moves for 3 rounds. Failure: nothing learned." },
  { id: "taunt", label: "Taunt them into a mistake", stat: "charisma", desc: "Success: they attack wildly (−3 to hit) for 3 rounds. Failure: they get focused (+2 to hit)." },
  { id: "broadside", label: "Ship-to-ship battle", stat: null, sea: true, desc: "Trade cannon fire before anyone boards. Sink their ship and they fight from the wreckage (−40% HP); your hull takes hits too. Bigger ships and Broadside Cannons hit harder." },
];

// ── Difficulty (chosen at character creation). ──
export const DIFFICULTIES = [
  { id: "easy", label: "Easy — Calm Seas", xp: 1.5, enemyDmg: 0.7, enemyHit: -2, heat: 0.5, odds: 10, deathOnLoss: 0, desc: "More XP, softer enemies, fewer Marines. For enjoying the story." },
  { id: "normal", label: "Normal — Grand Line", xp: 1, enemyDmg: 1, enemyHit: 0, heat: 1, odds: 0, deathOnLoss: 0, desc: "The intended balance." },
  { id: "hard", label: "Hard — New World", xp: 0.8, enemyDmg: 1.25, enemyHit: 1, heat: 1.4, odds: -10, deathOnLoss: 0, desc: "Slower growth, tougher enemies, a watchful Navy." },
  { id: "legendary", label: "Legendary — Pirate King's Road", xp: 0.6, enemyDmg: 1.5, enemyHit: 2, heat: 1.8, odds: -15, deathOnLoss: 0.35, desc: "Brutal. Losing a fight can kill you." },
];

// ── Market (any island someone rules). ──
export const SHOP = [
  { id: "dendenmushi", icon: "snail", name: "Den Den Mushi", cost: 500000, desc: "A snail phone. Call friends and allies you've met." },
  { id: "meat", icon: "meat", name: "Meat on the Bone", cost: 50000, desc: "Heals 20 HP. Usable in a fight.", heal: 20, fight: true },
  { id: "medkit", icon: "cross", name: "Medical Kit", cost: 200000, desc: "Heals 40 HP. Usable in a fight.", heal: 40, fight: true },
  { id: "tonic", icon: "bottle", name: "Doctor's Tonic", cost: 2000000, desc: "Heals 100 HP. Usable in a fight.", heal: 100, fight: true },
  { id: "smoke", icon: "smoke", name: "Smoke Bomb", cost: 400000, desc: "In a fight: escape for sure.", escape: true, fight: true },
  { id: "plainfruit", icon: "fruit", name: "Ordinary Fruit", cost: 1000, desc: "Keep one on you: when a Devil Fruit user dies near you, their power is reborn in the nearest fruit — this one." },
  { id: "sake", icon: "bottle", name: "Barrel of Sake", cost: 300000, desc: "Share it: +10 morale for the whole crew.", morale: 10 },
  { id: "feast", icon: "meat", name: "Crew Feast", cost: 1000000, desc: "A party on deck: +15 morale for the whole crew.", instant: true },
  { id: "eternalpose", icon: "logpose", name: "Eternal Pose", cost: 1500000, desc: "Always points true: storms at sea can't throw you off course (+5 to navigation)." },
  { id: "map", icon: "scroll", name: "Treasure Map", cost: 3000000, desc: "A black-market map. X marks a spot on some island — dig there for treasure." },
  { id: "cutlass", icon: "swords", name: "Fine Cutlass", cost: 1000000, desc: "Weapon: +5% damage.", slot: "weapon", dmg: 0.05 },
  { id: "wazamono", icon: "swords", name: "Wazamono-grade Sword", cost: 30000000, desc: "Weapon: +15% damage. A named blade.", slot: "weapon", dmg: 0.15 },
  { id: "owazamono", icon: "swords", name: "O Wazamono-grade Sword", cost: 150000000, desc: "Weapon: +25% damage. One of the great blades.", slot: "weapon", dmg: 0.25 },
  { id: "impactdial", icon: "shell", name: "Impact Dial", cost: 3000000, desc: "Skypiean shell: +2 to hit, +10% damage.", slot: "dial", dmg: 0.1, hit: 2 },
  { id: "cuffs", icon: "chain", name: "Seastone Cuffs", cost: 5000000, desc: "+15% to capture defeated foes.", slot: "cuffs" },
];
// Loot the story hands out. Not for sale; a market buys it at full value.
export const TREASURE = [
  { id: "coins", icon: "berry", name: "Gold Coins", value: 1000000 },
  { id: "jewels", icon: "berry", name: "Jewels", value: 5000000 },
  { id: "goldbar", icon: "berry", name: "Gold Bar", value: 10000000 },
  { id: "chest", icon: "berry", name: "Treasure Chest", value: 30000000 },
  { id: "crown", icon: "crown", name: "Royal Crown", value: 50000000 },
];

// ── The world's great seats per era. Beating a seat-holder in a fight can take their seat. ──
export const SEATS = {
  present: { emperor: ["Shanks", "Marshall D. Teach", "Monkey D. Luffy", "Buggy"], admiral: ["Borsalino", "Issho", "Aramaki"], fleetAdmiral: ["Sakazuki"], warlord: [] },
  timeskip: { emperor: ["Shanks", "Marshall D. Teach", "Kaido", "Charlotte Linlin"], admiral: ["Borsalino", "Issho", "Aramaki"], fleetAdmiral: ["Sakazuki"], warlord: ["Dracule Mihawk", "Donquixote Doflamingo", "Bartholomew Kuma", "Boa Hancock", "Buggy", "Edward Weevil", "Trafalgar D. Water Law"] },
  romance: { emperor: ["Shanks", "Edward Newgate", "Kaido", "Charlotte Linlin"], admiral: ["Kuzan", "Sakazuki", "Borsalino"], fleetAdmiral: ["Sengoku"], warlord: ["Dracule Mihawk", "Crocodile", "Donquixote Doflamingo", "Bartholomew Kuma", "Gecko Moria", "Boa Hancock", "Jinbe"] },
  roger: { emperor: ["Edward Newgate", "Charlotte Linlin", "Shiki", "Kaido"], admiral: ["Sengoku"], fleetAdmiral: ["Kong"], warlord: [] },
};
// The Warlord system only exists in these eras (abolished at Levely, 1524).
export const WARLORD_ERAS = new Set(["romance", "timeskip"]);
export const SEAT_TITLES = { emperor: "Emperor of the Sea", admiral: "Admiral", fleetAdmiral: "Fleet Admiral", warlord: "Warlord of the Sea", pirateKing: "Pirate King" };

// ── Ancient Weapons ──
export const ANCIENT_WEAPONS = [
  { id: "pluton", name: "Pluton", loc: "wano", note: "A warship that can wipe out islands. Its secrets are tied to Wano and Alabasta." },
  { id: "poseidon", name: "Poseidon", loc: "fishman", holder: "Shirahoshi", note: "Not a ship — a person: the mermaid princess who can command the Sea Kings." },
  { id: "uranus", name: "Uranus", loc: "maryGeoise", note: "Held by the World Government. Rumored to sleep in Mary Geoise." },
];
// Who can read Poneglyphs (besides someone who hears the Voice of All Things).
export const PONEGLYPH_READERS = new Set(["Nico Robin", "Kozuki Oden", "Kozuki Momonosuke", "Kozuki Hiyori"]);

// ── Captains who bring a crew with them when they join you: [crew name, members, crew power]. ──
export const CAPTAINS = {
  "Jewelry Bonney": ["Bonney Pirates", 30, 25], "Capone Bege": ["Fire Tank Pirates", 60, 35],
  "Eustass Kid": ["Kid Pirates", 40, 40], "Trafalgar D. Water Law": ["Heart Pirates", 20, 35],
  "Basil Hawkins": ["Hawkins Pirates", 40, 30], "Scratchmen Apoo": ["On Air Pirates", 40, 30],
  "Urouge": ["Fallen Monk Pirates", 30, 30], "X Drake": ["Drake Pirates", 40, 30],
  "Bartolomeo": ["Barto Club", 50, 25], "Cavendish": ["Beautiful Pirates", 40, 25],
  "Buggy": ["Buggy Pirates", 80, 15], "Alvida": ["Alvida Pirates", 30, 8], "Don Krieg": ["Krieg Pirates", 100, 12],
  "Kuro": ["Black Cat Pirates", 30, 10], "Arlong": ["Arlong Pirates", 40, 20], "Gecko Moria": ["Thriller Bark Pirates", 200, 30],
  "Crocodile": ["Baroque Works", 200, 25], "Donquixote Doflamingo": ["Donquixote Pirates", 150, 45],
  "Boa Hancock": ["Kuja Pirates", 100, 40], "Bellamy": ["Bellamy Pirates", 30, 15], "Edward Weevil": ["Weevil's band", 20, 30],
  "Marco": ["Whitebeard remnants", 300, 45], "Jinbe": ["Sun Pirates", 80, 35], "Wapol": ["Wapol's soldiers", 40, 8],
  "Kaido": ["Beasts Pirates", 300, 50], "Charlotte Linlin": ["Big Mom Pirates", 300, 50], "Marshall D. Teach": ["Blackbeard Pirates", 150, 50],
  "Shanks": ["Red Hair Pirates", 100, 55], "Edward Newgate": ["Whitebeard Pirates", 300, 55], "Shiki": ["Golden Lion Pirates", 200, 40],
  "Hody Jones": ["New Fishman Pirates", 100, 20], "Foxy": ["Foxy Pirates", 50, 10], "Caribou": ["Caribou Pirates", 30, 12],
};
// A captain's actual crew, where their faction says otherwise: a kingdom's people aren't the pirates who
// attacked it (Hody's crew isn't Fish-Man Island), a captain may now sail elsewhere (Jinbe with the Straw
// Hats, Buggy and Crocodile in Cross Guild), and spies and defectors never served (Nami, Vivi, Yamato, Corazon).
// A listed member counts only while, in that era, they're of the captain's faction or the crew's own (Robin is
// Miss All Sunday in Romance Dawn, a Straw Hat after). Anyone else's crew is everyone of their faction.
export const CREW_MEMBERS = {
  "Hody Jones": ["Hody Jones"],
  "Bartolomeo": ["Bartolomeo"],
  "Cavendish": ["Cavendish"],
  "Wapol": ["Wapol"],
  "Shiki": ["Shiki"],
  "Marco": ["Marco", "Jozu", "Vista"],
  "Bellamy": ["Bellamy"],
  "Jinbe": ["Jinbe", "Aladine"],
  "Buggy": ["Buggy", "Cabaji", "Mohji"],
  "Arlong": ["Arlong", "Hatchan"],
  "Crocodile": ["Crocodile", "Daz Bonez", "Galdino", "Bentham", "Nico Robin", "Zala", "Mr. 5", "Miss Valentine", "Miss Goldenweek"],
  "Donquixote Doflamingo": ["Donquixote Doflamingo", "Diamante", "Pica", "Trebol", "Monet", "Sugar"],
  "Kaido": ["Kaido", "King", "Queen", "Jack", "Who's-Who", "Ulti", "Black Maria", "Sasaki", "Page One"],
};
// Crews sworn under a captain (canon): take the captain's crew and theirs come too. [crew, leader, members, power]
export const SUBORDINATES = {
  "Kaido": [["Hawkins Pirates", "Basil Hawkins", 40, 30], ["On Air Pirates", "Scratchmen Apoo", 40, 30], ["Drake Pirates", "X Drake", 40, 30]],
  "Charlotte Linlin": [["Fire Tank Pirates", "Capone Bege", 60, 35]],
  "Edward Newgate": [["Maelstrom Spider Pirates", "Squard", 60, 30], ["Bonsai Pirates", "Doma", 50, 28], ["Whitey Bay's crew", "Whitey Bay", 50, 30], ["Atmos's crew", "Atmos", 50, 28], ["Decalvan Brothers' crew", "Decalvan Brothers", 50, 26], ["McGuy's crew", "McGuy", 40, 26]],
};
// Crew missions: send crewmates away for a while. odds is the base success chance; the team's combined
// power adds to it (see resolveMissions in events.js).
export const MISSIONS = [
  { id: "fruit", label: "Hunt a Devil Fruit", days: 14, odds: 0.3, desc: "Track down a Devil Fruit — a rumored one first. Success brings it back to you." },
  { id: "poneglyph", label: "Investigate a Road Poneglyph", days: 21, odds: 0.2, desc: "Bring back a rubbing of a Road Poneglyph you don't have yet." },
  { id: "treasure", label: "Treasure hunt", days: 7, odds: 0.5, desc: "Come back with berries." },
  { id: "scout", label: "Scout and gather intel", days: 5, odds: 0.7, desc: "News, rumors and leads — maybe a Devil Fruit rumor." },
];

export const FLEET_ORDERS = [
  { id: "standby", label: "Standby", desc: "Wait for orders." },
  { id: "escort", label: "Escort the flagship", desc: "Their best fighter joins your battles." },
  { id: "raid", label: "Raid merchant ships", desc: "Weekly berries, some risk of losses, and the Navy notices." },
  { id: "intel", label: "Gather intelligence", desc: "Rumors of Devil Fruits and news each week." },
  { id: "recruit", label: "Recruit new members", desc: "The unit grows each week." },
  { id: "war", label: "Called to war", desc: "Sails with you into a war's fleet battles; no weekly work." },
  // Underworld organizations only: they have the contacts pirate crews don't.
  { id: "smuggle", org: true, label: "Underground trade", desc: "Black-market deals: more berries than raiding, and the Marines rarely notice." },
  { id: "broker", org: true, label: "Information brokers", desc: "Each week: where some of the world's most wanted are hiding." },
  { id: "cover", org: true, label: "Cover your tracks", desc: "Bribes and false trails: bounty hunters and Marine patrols lose your scent." },
];

// Underworld organizations you can take over by beating their boss: [name, members, power, what they are].
// Never anything tied to the World Government — beating Lucci doesn't hand you Cipher Pol.
export const ORGS = {
  "Crocodile": ["Baroque Works", 200, 25, "a secret criminal company of numbered agents"],
  "Donquixote Doflamingo": ["Donquixote Family", 150, 45, "Joker's black-market brokerage: weapons, SMILEs and favours across the underworld"],
  "Capone Bege": ["Fire Tank Family", 60, 35, "a mafia family run on loyalty and fear"],
  "Morgans": ["World Economy News", 40, 20, "the world's biggest newspaper, and its web of informants"],
};

// How strong nameless foes are in each sea: [weakest, strongest]. New World crews survived Paradise
// first, so even their nobodies outclass an East Blue captain.
export const SEA_FOES = {
  east: [5, 20], west: [8, 25], north: [8, 25], south: [8, 25], sky: [15, 35],
  paradise: [15, 45], calmbelt: [30, 60], redline: [40, 70], newworld: [45, 80],
};
export const seaFoes = (loc) => SEA_FOES[LOCATIONS[loc]?.sea] || [10, 40];

// Signature weapons you can take from famous fighters you defeat (knock out, capture or kill).
// Not for sale; a market pays `value` for them. Holder -> weapon.
export const LOOT = {
  "Dracule Mihawk": { id: "yoru", icon: "swords", name: "Yoru", slot: "weapon", dmg: 0.45, hit: 2, value: 500000000, desc: "Supreme Grade black blade of the world's greatest swordsman: +45% damage, +2 to hit." },
  "Roronoa Zoro": { id: "enma", icon: "swords", name: "Enma", slot: "weapon", dmg: 0.35, hit: 1, value: 200000000, desc: "Great Grade blade that drains Haki from its wielder: +35% damage, +1 to hit." },
  "Shanks": { id: "gryphon", icon: "swords", name: "Gryphon", slot: "weapon", dmg: 0.4, hit: 2, value: 400000000, desc: "The Red-Haired Emperor's saber: +40% damage, +2 to hit." },
  "Edward Newgate": { id: "murakumogiri", icon: "swords", name: "Murakumogiri", slot: "weapon", dmg: 0.4, hit: 1, value: 400000000, desc: "Whitebeard's Supreme Grade bisento: +40% damage, +1 to hit." },
  "Kaido": { id: "hassaikai", icon: "swords", name: "Hassaikai", slot: "weapon", dmg: 0.4, hit: 0, value: 300000000, desc: "Kaido's spiked kanabo: +40% damage." },
  "Yamato": { id: "takeuchi", icon: "swords", name: "Takeuchi Kanabo", slot: "weapon", dmg: 0.3, hit: 1, value: 100000000, desc: "Yamato's kanabo: +30% damage, +1 to hit." },
  "Charlotte Katakuri": { id: "mogura", icon: "swords", name: "Mogura", slot: "weapon", dmg: 0.3, hit: 2, value: 120000000, desc: "Katakuri's trident: +30% damage, +2 to hit." },
  "Smoker": { id: "jitte", icon: "swords", name: "Seastone Jitte", slot: "weapon", dmg: 0.15, hit: 1, cuffs: true, value: 40000000, desc: "Smoker's seastone-tipped jitte: +15% damage, +1 to hit, helps capture." },
  "Tashigi": { id: "shigure", icon: "swords", name: "Shigure", slot: "weapon", dmg: 0.2, hit: 1, value: 50000000, desc: "Tashigi's Wazamono-grade blade: +20% damage, +1 to hit." },
  "Brook": { id: "soulsolid", icon: "swords", name: "Soul Solid", slot: "weapon", dmg: 0.25, hit: 1, value: 80000000, desc: "Brook's cane sword that chills to the soul: +25% damage, +1 to hit." },
  "Arlong": { id: "kiribachi", icon: "swords", name: "Kiribachi", slot: "weapon", dmg: 0.15, hit: 0, value: 20000000, desc: "Arlong's giant saw-blade sword: +15% damage." },
  "Kuro": { id: "catclaws", icon: "swords", name: "Cat Claws", slot: "weapon", dmg: 0.1, hit: 2, value: 10000000, desc: "Kuro's bladed gloves: +10% damage, +2 to hit." },
  "Usopp": { id: "kabuto", icon: "swords", name: "Kabuto", slot: "weapon", dmg: 0.1, hit: 3, value: 20000000, desc: "Usopp's giant slingshot: +10% damage, +3 to hit." },
  "Issho": { id: "shikomizue", icon: "swords", name: "Issho's Shikomizue", slot: "weapon", dmg: 0.35, hit: 2, value: 250000000, desc: "The blind Admiral's cane sword: +35% damage, +2 to hit." },
  "Gol D. Roger": { id: "acesword", icon: "swords", name: "Ace", slot: "weapon", dmg: 0.45, hit: 2, value: 600000000, desc: "The Pirate King's own saber: +45% damage, +2 to hit." },
  "Silvers Rayleigh": { id: "rayleighsaber", icon: "swords", name: "Rayleigh's Saber", slot: "weapon", dmg: 0.4, hit: 2, value: 350000000, desc: "The Dark King's saber, wielded at Roger's side: +40% damage, +2 to hit." },
  "Kozuki Oden": { id: "habakiri", icon: "swords", name: "Ame no Habakiri", slot: "weapon", dmg: 0.35, hit: 1, value: 250000000, desc: "Great Grade blade, Oden's partner to Enma: +35% damage, +1 to hit." },
  "Shiki": { id: "otosakura", icon: "swords", name: "Oto and Sakura Juku", slot: "weapon", dmg: 0.35, hit: 1, value: 250000000, desc: "The Golden Lion's twin Great Grade blades: +35% damage, +1 to hit." },
  "Trafalgar D. Water Law": { id: "kikoku", icon: "swords", name: "Kikoku", slot: "weapon", dmg: 0.35, hit: 1, value: 200000000, desc: "Great Grade nodachi of the Surgeon of Death: +35% damage, +1 to hit." },
  "Charlotte Linlin": { id: "napoleon", icon: "swords", name: "Napoleon", slot: "weapon", dmg: 0.35, hit: 0, value: 250000000, desc: "Big Mom's living homie bicorne-sword: +35% damage." },
  "Vista": { id: "flowerswords", icon: "swords", name: "Vista's Twin Swords", slot: "weapon", dmg: 0.3, hit: 1, value: 120000000, desc: "The Flower Sword's twin blades: +30% damage, +1 to hit." },
  "Cavendish": { id: "durandal", icon: "swords", name: "Durandal", slot: "weapon", dmg: 0.3, hit: 1, value: 120000000, desc: "The White Horse's prized saber: +30% damage, +1 to hit." },
  "Shiryu": { id: "raiu", icon: "swords", name: "Raiu", slot: "weapon", dmg: 0.3, hit: 1, value: 150000000, desc: "Shiryu of the Rain's lethal blade: +30% damage, +1 to hit." },
  "Charlotte Cracker": { id: "pretzel", icon: "swords", name: "Pretzel", slot: "weapon", dmg: 0.25, hit: 1, value: 80000000, desc: "Cracker's broadsword, as hard as his biscuit armor: +25% damage, +1 to hit." },
  "Killer": { id: "punisher", icon: "swords", name: "Punisher", slot: "weapon", dmg: 0.25, hit: 1, value: 80000000, desc: "Killer's spinning scythe-blades: +25% damage, +1 to hit." },
  "Wyper": { id: "burnbazooka", icon: "swords", name: "Burn Bazooka", slot: "weapon", dmg: 0.25, hit: 0, value: 60000000, desc: "Wyper's sky-island flame cannon: +25% damage." },
  "Enel": { id: "nonosama", icon: "swords", name: "Nonosama Bo", slot: "weapon", dmg: 0.2, hit: 1, value: 60000000, desc: "Enel's golden staff, a lightning rod in his hands: +20% damage, +1 to hit." },
  "Gecko Moria": { id: "moriascissors", icon: "swords", name: "Moria's Giant Scissors", slot: "weapon", dmg: 0.2, hit: 0, value: 50000000, desc: "The giant scissors that cut shadows loose: +20% damage." },
  "Don Krieg": { id: "battlespear", icon: "swords", name: "Great Battle Spear", slot: "weapon", dmg: 0.2, hit: 0, value: 30000000, desc: "Krieg's explosive spear: +20% damage." },
  "Benn Beckman": { id: "beckmanrifle", icon: "swords", name: "Benn Beckman's Rifle", slot: "weapon", dmg: 0.2, hit: 3, value: 100000000, desc: "The Red Hair Pirates' first mate's rifle: +20% damage, +3 to hit." },
  "Van Augur": { id: "senriku", icon: "swords", name: "Senriku", slot: "weapon", dmg: 0.15, hit: 3, value: 70000000, desc: "The Supersonic's long-range rifle: +15% damage, +3 to hit." },
  "Nami": { id: "sorcery", icon: "swords", name: "Sorcery Clima-Tact", slot: "weapon", dmg: 0.15, hit: 2, value: 40000000, desc: "Nami's weather staff: +15% damage, +2 to hit." },
  "Hatchan": { id: "sixswords", icon: "swords", name: "Hatchan's Six Swords", slot: "weapon", dmg: 0.15, hit: 0, value: 15000000, desc: "A blade for each of the octopus's arms: +15% damage." },
  "Sabo": { id: "sabopipe", icon: "swords", name: "Sabo's Pipe", slot: "weapon", dmg: 0.15, hit: 1, value: 50000000, desc: "The Revolutionary chief of staff's lead pipe: +15% damage, +1 to hit." },
};

// ── Canon characters who keep moving in the series, and the islands they sail between. ──
// `with`: who travels with them (only those at the same island go along). Each week of play some of them
// move on, but only to haunts in the same part of the world (one sea, Paradise, or the New World), so an
// era where they're elsewhere stays canon.
export const ROAMERS = [
  { lead: "Shanks", with: ["Benn Beckman"], haunts: ["elbaf", "egghead", "lodestar", "wano", "sphinx"] },
  { lead: "Marshall D. Teach", with: ["Jesus Burgess", "Van Augur", "Laffitte", "Doc Q"], haunts: ["hachinosu", "egghead", "elbaf", "punkhazard"] },
  { lead: "Kuzan", haunts: ["hachinosu", "egghead", "punkhazard", "elbaf", "zou"] },
  { lead: "Catarina Devon", haunts: ["hachinosu", "wano", "dressrosa", "karaibari"] },
  { lead: "Monkey D. Luffy", with: ["Roronoa Zoro", "Nami", "Usopp", "Vinsmoke Sanji", "Tony Tony Chopper", "Nico Robin", "Franky", "Brook", "Jinbe"], haunts: ["elbaf", "egghead", "wano", "zou", "dressrosa"] },
  { lead: "Eustass Kid", with: ["Killer"], haunts: ["elbaf", "wano", "egghead", "punkhazard"] },
  { lead: "Smoker", with: ["Tashigi"], haunts: ["punkhazard", "dressrosa", "newmarineford", "zou", "loguetown", "shells", "alabasta", "water7", "sabaody"] },
  { lead: "Koby", with: ["Helmeppo"], haunts: ["newmarineford", "egghead", "hachinosu", "punkhazard", "shells", "loguetown", "water7", "sabaody", "marineford"] },
  { lead: "Issho", haunts: ["newmarineford", "dressrosa", "wano", "egghead"] },
  { lead: "Borsalino", haunts: ["newmarineford", "egghead", "punkhazard", "sabaody", "marineford"] },
  { lead: "Aramaki", haunts: ["newmarineford", "wano", "elbaf"] },
  { lead: "Hina", haunts: ["newmarineford", "punkhazard", "alabasta", "water7", "sabaody"] },
  { lead: "Bartolomeo", haunts: ["dressrosa", "zou", "wano", "elbaf"] },
  { lead: "Cavendish", haunts: ["dressrosa", "zou", "wano"] },
  { lead: "Rob Lucci", with: ["Kaku"], haunts: ["egghead", "maryGeoise", "punkhazard", "enieslobby", "water7"] },
  { lead: "Jewelry Bonney", haunts: ["egghead", "elbaf", "sabaody"] },
];

// Why a hunter goes after a Devil Fruit. Only these people hunt fruits: someone like Law has no reason to.
// By name first, then by crew.
export const FRUIT_MOTIVES = {
  "Caesar Clown": "to study it for his weapons research",
  "Vinsmoke Judge": "to study it for Germa's science",
  blackbeard: "for Blackbeard, who collects the strongest fruits for himself and his crew",
  bigmom: "for Big Mom's family, which hoards fruits to strengthen her children",
  donquixote: "to sell on the underworld market, where the Donquixote Family brokers fruits",
  cp: "for the World Government, which secures dangerous fruits before pirates get them",
  beasts: "for Kaido's army of Devil Fruit users",
};

// ── Ties: who else cares when you beat someone, take an island or copy a Road Poneglyph. ──
// Canon relationships only (the arc is noted so each can be checked on the wiki), and only in the eras the
// tie existed. react: [name or "faction:id", attitude change, why]. Each tie fires once per game.
const LATER = ["romance", "timeskip", "present"]; // from Romance Dawn on
export const TIES = [
  { beat: "Donquixote Doflamingo", eras: ["romance", "timeskip"], react: [["Kaido", -25, "Doflamingo's SMILE trade supplied his army of Gifters (Dressrosa/Wano arcs)"]] },
  { beat: "Donquixote Doflamingo", eras: LATER, react: [
    ["Trafalgar D. Water Law", 25, "Doflamingo killed Corazon, the man who saved Law's life (Dressrosa arc)"],
    ["Riku Dold III", 25, "Doflamingo stole his throne and Dressrosa (Dressrosa arc)"], ["Viola", 25, "Doflamingo usurped her father's kingdom (Dressrosa arc)"],
    ["Rebecca", 20, "Doflamingo's regime turned her father into a toy (Dressrosa arc)"], ["Kyros", 25, "Doflamingo's men erased him from memory as a toy (Dressrosa arc)"],
    ["Trebol", -30, "Doflamingo is the Young Master he served from the start"], ["Diamante", -30, "Doflamingo is his Young Master"],
    ["Pica", -30, "Doflamingo is his Young Master"], ["Sugar", -30, "Doflamingo is her Young Master"]] },
  { beat: "Caesar Clown", eras: ["romance", "timeskip"], react: [["Donquixote Doflamingo", -20, "Caesar made the SAD that his SMILE business runs on (Punk Hazard arc)"]] },
  { beat: "Kaido", eras: LATER, react: [
    ["Kozuki Momonosuke", 30, "Kaido helped Orochi destroy the Kozuki and occupy Wano (Wano arc)"], ["Kozuki Hiyori", 25, "Kaido's rule cost her family everything (Wano arc)"],
    ["Kin'emon", 25, "Kaido defeated his lord Kozuki Oden, who was then executed (Wano arc)"], ["Yamato", 25, "Yamato wants Wano freed from their father (Wano arc)"]] },
  { beat: "Kurozumi Orochi", eras: ["romance", "timeskip"], react: [
    ["Kozuki Momonosuke", 30, "Orochi had Oden boiled alive and seized Wano (Wano arc)"], ["Kozuki Hiyori", 30, "Orochi had her father executed (Wano arc)"],
    ["Kin'emon", 30, "Orochi had his lord Oden executed (Wano arc)"]] },
  { beat: "Jack", eras: LATER, react: [["Inuarashi", 20, "Jack ravaged Zou with poison gas (Zou arc)"], ["Nekomamushi", 20, "Jack ravaged Zou with poison gas (Zou arc)"]] },
  { beat: "Charlotte Linlin", eras: LATER, react: [["Capone Bege", 15, "he plotted to assassinate Big Mom at her Tea Party (Whole Cake Island arc)"], ["faction:bigmom", -25, "she is their mother and Emperor"]] },
  { beat: "Crocodile", eras: LATER, react: [["Nefertari Vivi", 25, "Crocodile's Baroque Works plotted to take Alabasta (Alabasta arc)"], ["Nefertari Cobra", 25, "Crocodile framed him and tried to take his kingdom (Alabasta arc)"]] },
  { beat: "Arlong", eras: LATER, react: [["Nami", 35, "Arlong ruled her village and forced her to draw maps for years (Arlong Park arc)"], ["Nojiko", 30, "Arlong killed Bell-mère, her mother (Arlong Park arc)"], ["Genzo", 30, "Arlong ruled Cocoyasi Village for eight years (Arlong Park arc)"]] },
  { beat: "Hody Jones", eras: ["timeskip", "present"], react: [["Neptune", 20, "Hody tried to overthrow his kingdom and kill his family (Fish-Man Island arc)"], ["Shirahoshi", 20, "Hody murdered her mother, Queen Otohime (Fish-Man Island arc)"], ["Fukaboshi", 25, "Hody murdered his mother, Queen Otohime (Fish-Man Island arc)"]] },
  { beat: "Enel", eras: LATER, react: [["Gan Fall", 20, "Enel overthrew him as God of Skypiea (Skypiea arc)"], ["Wyper", 15, "Enel tried to destroy Skypiea (Skypiea arc)"], ["Conis", 20, "Enel terrorized Angel Island (Skypiea arc)"]] },
  { beat: "Wapol", eras: LATER, react: [["Dalton", 20, "Wapol's tyranny ruined Drum Kingdom (Drum Island arc)"], ["Dr. Kureha", 15, "Wapol hoarded the kingdom's doctors (Drum Island arc)"]] },
  { beat: "Rob Lucci", eras: LATER, react: [["Iceburg", 15, "Lucci posed as his shipwright and tried to kill him (Water 7 arc)"]] },
  { beat: "Spandam", eras: LATER, react: [["Franky", 25, "Spandam had Franky's mentor Tom arrested and sentenced (Water 7 arc)"], ["Iceburg", 15, "Spandam had his master Tom taken away (Water 7 arc)"]] },
  { beat: "Marshall D. Teach", eras: LATER, react: [["Marco", 25, "Teach murdered their crewmate Thatch (Marineford arc)"], ["Edward Newgate", 20, "Teach murdered Thatch, one of his sons (Marineford arc)"]] },
  { beat: "Sakazuki", eras: ["timeskip", "present"], react: [["Marco", 20, "Akainu killed Ace at Marineford (Marineford arc)"]] },
  { beatFaction: "celestial", eras: [...LATER, "roger"], react: [["faction:worldgov", -20, "striking a Celestial Dragon brings an Admiral down on you (Sabaody arc)"]] },
  // Islands taken over (claimed as your territory).
  { claim: "fishman", eras: ["timeskip"], react: [["Charlotte Linlin", -25, "Fish-Man Island paid her ten tons of sweets a month for her protection (Fish-Man Island arc)"]] },
  { claim: "fishman", eras: ["romance"], react: [["Edward Newgate", -15, "Fish-Man Island lived under Whitebeard's flag (Fish-Man Island arc)"]] },
  { claim: "sabaody", eras: ["romance", "timeskip"], react: [["Donquixote Doflamingo", -15, "he owned the Human Auctioning House on Sabaody (Sabaody arc)"]] },
  { claim: "punkhazard", eras: ["romance", "timeskip"], react: [["Caesar Clown", -20, "Punk Hazard was his laboratory (Punk Hazard arc)"], ["Donquixote Doflamingo", -15, "his SAD supply was made on Punk Hazard (Punk Hazard arc)"]] },
  { claim: "dressrosa", eras: ["romance", "timeskip"], react: [["Kaido", -20, "Dressrosa's factory made his SMILE fruits (Dressrosa arc)"]] },
  { claim: "thriller", eras: ["romance", "timeskip"], react: [["Gecko Moria", -20, "Thriller Bark is his ship (Thriller Bark arc)"]] },
  { claim: "kuraigana", eras: ["romance", "timeskip"], react: [["Dracule Mihawk", -15, "his castle stands on Kuraigana Island"]] },
  // Road Poneglyphs copied out of an Emperor's hoard.
  { rubbing: "wholecake", eras: LATER, react: [["Charlotte Linlin", -20, "she kept that Road Poneglyph in her treasury (Whole Cake Island arc)"]] },
  { rubbing: "onigashima", eras: ["romance", "timeskip"], react: [["Kaido", -20, "he kept that Road Poneglyph on Onigashima (Wano arc)"]] },
];
