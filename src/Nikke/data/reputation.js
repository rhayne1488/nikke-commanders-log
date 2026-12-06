// How a Nikke takes the Commander's fame, read from her personality in personas.js (ABOUT).
// Anyone not listed is unmoved by it: she judges the Commander in person.
export const REPUTE = {
  // Fame draws her in: she seeks the spotlight, heroes or status.
  drawn: ["Mint", "Noise", "Aria", "Rumani", "Rupee", "Epinel", "Drake", "Laplace", "Ark Ranger Black", "Centi", "Crown"],
  // Fame puts her off: she despises the Ark, its Commanders or deceitful humans.
  scornful: ["Crow", "Noah", "Harran", "Dorothy", "Mori", "Eunhwa"],
  // Fame intimidates her: she is shy, timid or hates crowds.
  shy: ["Admi", "Label", "Trony", "Exia", "Mica", "Noir", "Kilo"],
};
export const reputeOf = (name) => Object.keys(REPUTE).find((k) => REPUTE[k].includes(name)) || "unmoved";
