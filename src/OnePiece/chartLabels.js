// Greedy label placement for the sea chart: each island name tries spots around its dot and
// takes the first that hits no other label, dot or chart edge. Crowded islands go first.
// shortcut: text width is estimated from character count, not measured; fine for the 11px chart font.
export const CHAR_W = 5.9;
const H = 12;
const DOT = 9;
const W = 1000;
const HEIGHT = 600;

export const shortName = (name) => name.split(" (")[0];

const box = (x, y, w, anchor) => {
  const left = anchor === "start" ? x : anchor === "end" ? x - w : x - w / 2;
  return { l: left, r: left + w, t: y - H + 2, b: y + 2 };
};
const hit = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;

// Candidate positions relative to the dot: [dx, dy, anchor].
const SPOTS = [
  [0, -12, "middle"], [0, 21, "middle"], [11, 4, "start"], [-11, 4, "end"],
  [8, -9, "start"], [-8, -9, "end"], [8, 18, "start"], [-8, 18, "end"],
  [0, -25, "middle"], [0, 34, "middle"],
  [12, -22, "start"], [-12, -22, "end"], [12, 31, "start"], [-12, 31, "end"],
  [0, -38, "middle"], [0, 47, "middle"],
];

export function placeLabels(locations) {
  const dots = locations.map((l) => ({ l: l.x - DOT, r: l.x + DOT, t: l.y - DOT, b: l.y + DOT, id: l.id }));
  const crowd = (l) => locations.filter((o) => Math.hypot(o.x - l.x, o.y - l.y) < 90).length;
  const order = [...locations].sort((a, b) => crowd(b) - crowd(a));
  const placed = [];
  const out = {};
  for (const l of order) {
    const w = shortName(l.name).length * CHAR_W;
    let best = null;
    let bestScore = Infinity;
    for (const [dx, dy, anchor] of SPOTS) {
      const x = l.x + dx;
      const y = l.y + dy;
      const b = box(x, y, w, anchor);
      const outside = b.l < 2 || b.r > W - 2 || b.t < 2 || b.b > HEIGHT - 2;
      const score = (outside ? 100 : 0)
        + placed.filter((p) => hit(p, b)).length * 10
        + dots.filter((d) => d.id !== l.id && hit(d, b)).length * 10;
      if (score < bestScore) { bestScore = score; best = { x, y, anchor, b }; }
      if (score === 0) break;
    }
    placed.push(best.b);
    out[l.id] = { x: best.x, y: best.y, anchor: best.anchor, ok: bestScore === 0 };
  }
  return out;
}

// For tests: every pair of labels / label-dot that overlaps.
export function overlaps(locations, labels) {
  const boxes = locations.map((l) => ({ id: l.id, ...box(labels[l.id].x, labels[l.id].y, shortName(l.name).length * CHAR_W, labels[l.id].anchor) }));
  const bad = [];
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) if (hit(boxes[i], boxes[j])) bad.push(`${boxes[i].id}~${boxes[j].id}`);
    for (const l of locations) {
      if (l.id !== boxes[i].id && hit(boxes[i], { l: l.x - DOT, r: l.x + DOT, t: l.y - DOT, b: l.y + DOT })) bad.push(`${boxes[i].id}~dot:${l.id}`);
    }
    if (boxes[i].l < 0 || boxes[i].r > W || boxes[i].t < 0 || boxes[i].b > HEIGHT) bad.push(`${boxes[i].id}~edge`);
  }
  return bad;
}
