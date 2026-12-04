// What each squad does when the Commander isn't around, from its role on the Nikke wiki.
// stay: where members are on duty day to day (first = home base).
// go:   [mission, [places]] they may set out on. rate: chance per day to start one.
// days: [min, max] mission length. risk 0-3 (3 = can cost a life). secret: kept out of the news.
// solo: members act alone (Pioneer), each on her own missions.
const ARK = ["central", "tetra", "coinrush", "outerrim"];
const DEEP = ["lift", "crystal", "north", "ruins"];
const NEAR = ["ruins", "reclaim01", "outpost", "bluewater"];

export const DUTIES = {
  // ── Ark duty: they stay inside ──
  "A.C.P.U.": { stay: ARK, go: [["raid a smuggling ring", ["outerrim", "coinrush"]], ["hunt a fugitive through the districts", ARK]], rate: 0.08, days: [1, 2], risk: 0 },
  Overseer: { stay: ["central", "elysion", "missilis", "tetra"], go: [["audit a company's books", ["elysion", "missilis", "tetra"]]], rate: 0.08, days: [1, 3], risk: 0 },
  "Master Hand": { stay: ["central"], go: [["perform at a state ceremony", ["central"]]], rate: 0.03, days: [1, 1], risk: 0 },
  "Best Seller": { stay: ["central"], go: [["recover surface books from the ruins", ["ruins"]]], rate: 0.02, days: [2, 4], risk: 1 },
  Academia: { stay: ["elysion"], go: [["take cadets on a live training sortie", NEAR]], rate: 0.03, days: [1, 3], risk: 1 },
  Incubator: { stay: ["central"], go: [], rate: 0 },
  "Veiled Order": { stay: ["central"], go: [["witness a deal that never happened", ["central", "outerrim"]]], rate: 0.04, days: [1, 1], risk: 0, secret: true },
  "Botanic Garden": { stay: ["central"], go: [["collect surface plant samples", ["ruins", "north"]]], rate: 0.02, days: [2, 3], risk: 1 },
  "Happy Zoo": { stay: ["central"], go: [], rate: 0 },
  "Cooking Oil": { stay: ["tetra"], go: [["forage surface ingredients", ["ruins", "bluewater"]]], rate: 0.02, days: [2, 3], risk: 1 },
  Talentum: { stay: ["tetra", "coinrush"], go: [["close a big trade deal", ARK]], rate: 0.04, days: [1, 2], risk: 0 },
  "Prima Donna": { stay: ["tetra"], go: [["play a sold-out concert tour", ["tetra", "coinrush", "central"]]], rate: 0.04, days: [1, 3], risk: 0 },
  "T.T. Star": { stay: ["tetra"], go: [["shoot a TV appearance", ["tetra"]]], rate: 0.04, days: [1, 1], risk: 0 },
  "777": { stay: ["coinrush"], go: [], rate: 0 },
  Rewind: { stay: ["tetra"], go: [["cheer at a big public event", ["tetra", "central"]]], rate: 0.03, days: [1, 1], risk: 0 },
  "Ark Rangers": { stay: ["tetra"], go: [["film an Ark Rangers episode", ["tetra", "central"]]], rate: 0.04, days: [1, 2], risk: 0 },
  "Maid For You": { stay: ["tetra", "central"], go: [["serve a wealthy client's household", ARK]], rate: 0.05, days: [1, 3], risk: 0 },
  "Cafe Sweety": { stay: ["tetra"], go: [["quietly solve a client's problem", ARK]], rate: 0.05, days: [1, 2], risk: 1 },
  Nepenthe: { stay: ["tetra"], go: [], rate: 0 },
  Seraphim: { stay: ["central"], go: [["run a field hospital for wounded squads", ["outpost"]]], rate: 0.03, days: [2, 3], risk: 0 },
  "School Circle": { stay: ["missilis"], go: [["run a live-fire school exercise", NEAR]], rate: 0.03, days: [1, 2], risk: 1 },
  "Dazzling Pearl": { stay: ["missilis"], go: [["run a live-fire school exercise", NEAR]], rate: 0.02, days: [1, 2], risk: 1 },

  // ── research and corporate ──
  "M.M.R.": { stay: ["missilis"], go: [["field-test a questionable prototype", NEAR]], rate: 0.03, days: [1, 2], risk: 1, secret: true },
  "Electric Shock": { stay: ["missilis"], go: [], rate: 0 },
  "Recall & Release": { stay: ["missilis"], go: [], rate: 0 },
  "Heavy Gram": { stay: ["missilis"], go: [["test a T.A.V:H mech in the field", NEAR]], rate: 0.04, days: [1, 3], risk: 1 },
  "Mighty Tools": { stay: ["missilis"], go: [["build defenses on reclaimed ground", ["reclaim01", "outpost"]]], rate: 0.05, days: [2, 4], risk: 1 },

  // ── surface regulars ──
  "The Scouts": { stay: ["outpost"], go: [["scout Rapture movements", [...DEEP, "bluewater"]]], rate: 0.15, days: [2, 4], risk: 2 },
  Unlimited: { stay: ["north"], go: [["rescue lost Nikkes in the snowfields", ["north"]], ["hold the northern line", ["north"]]], rate: 0.12, days: [2, 5], risk: 2 },
  "The Carronades": { stay: ["outpost"], go: [["shell a Rapture-held facility", ["ruins", "reclaim01", "north"]]], rate: 0.1, days: [2, 4], risk: 2 },
  "Infinity Rail": { stay: ["outpost", "central"], go: [["run supplies between the Ark and the Outpost", ["outpost"]]], rate: 0.15, days: [1, 2], risk: 1 },
  "Over the Horizon": { stay: ["outpost"], go: [["make a delivery run", ["outpost", "ruins", "eden"]]], rate: 0.1, days: [1, 3], risk: 1 },
  Aegis: { stay: ["bluewater"], go: [["patrol the sea aboard the Admire", ["bluewater"]]], rate: 0.12, days: [2, 5], risk: 2 },
  Wardress: { stay: ["missilis"], go: [["capture a Rapture alive", ["ruins", "north", "crystal"]]], rate: 0.08, days: [2, 4], risk: 2, secret: true },

  // ── elite and confidential ──
  Matis: { stay: ["missilis"], go: [["lead a public hero operation", ["ruins", "north", "reclaim01"]], ["take down a Lord-class Rapture", DEEP]], rate: 0.12, days: [2, 4], risk: 3 },
  Absolute: { stay: ["elysion"], go: [["purge a Rapture nest", DEEP], ["escort a high-value convoy", ["outpost", "ruins"]]], rate: 0.12, days: [2, 5], risk: 3 },
  Extrinsic: { stay: ["elysion"], go: [["hunt down an Irregular", [...DEEP, "outerrim"]]], rate: 0.1, days: [2, 4], risk: 3, secret: true },
  "Perilous Siege": { stay: ["outpost"], go: [["carry out an assassination for the Judges", [...ARK, "eden"]]], rate: 0.08, days: [1, 3], risk: 2, secret: true },
  Triangle: { stay: ["central"], go: [["handle a counterterror operation in the Ark", ARK]], rate: 0.1, days: [1, 3], risk: 2, secret: true },
  Protocol: { stay: ["central"], go: [["infiltrate and gather intelligence", [...ARK, "eden"]]], rate: 0.1, days: [1, 4], risk: 2, secret: true },

  // ── Pilgrims ──
  Inherit: { stay: ["eden"], go: [["sortie from Eden against a major threat", ["crystal", "lift", "ruins"]]], rate: 0.03, days: [2, 5], risk: 3 },
  Pioneer: { stay: ["ruins", "north"], go: [["hunt Raptures alone across the surface", [...DEEP, "bluewater", "crown"]]], rate: 0.08, days: [2, 6], risk: 3, solo: true },
  "White Knight": { stay: ["crown"], go: [["ride out to defend the Kingdom's borders", ["crown", "north"]]], rate: 0.05, days: [1, 3], risk: 2 },
  "Old Tales": { stay: ["ruins"], go: [["move unseen on a task of their own", ["ruins", "crystal", "lift"]]], rate: 0.04, days: [3, 6], risk: 2, secret: true },

  // ── outside the law ──
  "Underworld Queen": { stay: ["outerrim"], go: [["settle a turf war between the gangs", ["outerrim"]]], rate: 0.06, days: [1, 2], risk: 1 },
  Exotic: { stay: ["outerrim"], go: [["raid for supplies on the surface", NEAR], ["make trouble in the Outer Rim", ["outerrim"]]], rate: 0.08, days: [1, 3], risk: 2 },
  "Real Kindness": { stay: ["rehab"], go: [["serve a guarded special release", ARK]], rate: 0.02, days: [1, 2], risk: 1, secret: true },
  Heretic: { stay: ["crystal"], go: [["stalk the surface", DEEP]], rate: 0.05, days: [2, 5], risk: 0, secret: true, solo: true },
};
