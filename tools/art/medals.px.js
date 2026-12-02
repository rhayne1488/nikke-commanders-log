// Feat medals for the Hall of Legends: a ribboned coin with a skull-and-crossbones stamp.
// Build: node claude-pxl/bin/pxl.js build tools/art/medals.px.js --out src/OnePiece/feats --no-preview
pal({
  k: "#24140c", // outline
  r: "#b8322c", R: "#7a1f1c", // ribbon
  y: "#e0a35a", Y: "#a8642c", h: "#ffe2b0", // bronze coin: mid, dark, shine
  w: "#f4ead2", // stamp
  g: "#ffd23f", G: "#c48a12", H: "#fff6c8", // gold
  s: "#9a948a", S: "#5f5a54", L: "#c9c4ba", // locked grey
  e: "#5f5a54", E: "#3a3632", // locked ribbon
})

// Left half, mirrored. Ribbon tails on top, the coin below, a tiny Jolly Roger stamped in the middle.
sprite("medal_bronze", { mx: true, outline: "k" }, `
  .rR....
  .rrR...
  ..rrR..
  ...rrR.
  ....rrR
  ....YYY
  ..YYyyy
  .Yyhyyy
  .Yhyyww
  Yyyywww
  Yyyywkw
  Yyyywww
  Yyyyyww
  Yyyywyw
  .Yyyyyy
  .YYyyyy
  ..YYYyy
  ....YYY`)
sprite("medal_gold", { base: "medal_bronze", swap: { y: "g", Y: "G", h: "H" } })
sprite("medal_locked", { base: "medal_bronze", swap: { y: "s", Y: "S", h: "L", r: "e", R: "E", w: "L" } })

