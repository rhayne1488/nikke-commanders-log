// Hand-picked wiki pictures of characters in a mood: "File:..." titles on the One Piece Wiki, or
// [title, x] where x (0-100) is where the character sits across a wider shot. The images load from
// the wiki at runtime; nothing is stored here. Post-timeskip preferred, pre-timeskip kept when it's
// clearly the best shot. Moods missing here use the drawn portrait; players can set their own.
export const MOOD_IMAGES = {
  "Monkey D. Luffy": { angry: "File:Luffy Throttles Pekoms.png", happy: "File:LuffyHikari e.png", surprised: "File:Luffy's Reaction to Meeting Sabo.png" },
  "Roronoa Zoro": { happy: "File:Zoro Celebrating at Punk Hazard Party.png", angry: ["File:Perona Scolds Zoro.png", 25], surprised: ["File:Zoro Catches Wicca.png", 35] },
  Nami: { happy: "File:Nami and the Children at Punk Hazard Party.png", angry: ["File:Nami Slaps Sanji.png", 75], sad: "File:Nami Crying in Luffy's Arms.png" },
  Usopp: { surprised: ["File:Usopp Robin and Franky Shocked.png", 15] },
  "Vinsmoke Sanji": { surprised: "File:Sanji Learns He is About to be Married.png", happy: "File:Sanji-Dreamship.png" },
  "Tony Tony Chopper": { happy: "File:Chopper Celebrating at Punk Hazard Party.png", surprised: "File:Luffy Gets Fish Poisoned.png" },
  "Nico Robin": { happy: "File:Robin Laughing.png", sad: "File:Robin Says She Wants to Live.png", surprised: ["File:Usopp Robin and Franky Shocked.png", 50], angry: "File:Robin-Hikari e.png" },
  Franky: { surprised: ["File:Usopp Robin and Franky Shocked.png", 85] },
  Brook: { sad: "File:Brook Cries.png" },
  Jinbe: { surprised: "File:Jinbe Very Surprised.png" },
  "Jewelry Bonney": { sad: "File:Jewelry Bonney Crying.png" },
  Perona: { angry: ["File:Perona Scolds Zoro.png", 82] },
  Yamato: { sad: "File:Yamato Cries Over Oden.png", angry: "File:YamatoEpisode933.png", happy: "File:Yamato Introduces Self to Straw Hat Pirates.png" },
  "Boa Hancock": { angry: ["File:Hancock Grabs Rayleigh.png", 72], sad: "File:Hancock cries.png" },
  Uta: { angry: "File:Uta Both Eyes.png", happy: "File:Uta's first live concert.png" },
};
