import { test } from "node:test";
import assert from "node:assert/strict";
import { auctionFruit, bidFruit, fruitBidders, fruitOnSale, fruitPrice, leaveFruitAuction, migrate, newGame, randomCharacter, startFruitAuction } from "./state.js";

const mk = (era = "timeskip") => { const s = migrate(newGame({ ...randomCharacter(), name: "Rin Storm", fruit: "", affiliation: "Pirate", era })); s.location = "sabaody"; return s; };
const mid = () => 0.5;

test("price follows the tier; only fruit hunters who want that tier bid; CP0 only for dangerous fruits", () => {
  assert.ok(fruitPrice("Gura Gura no Mi") > fruitPrice("Mochi Mochi no Mi") && fruitPrice("Mochi Mochi no Mi") > fruitPrice("Nomi Nomi no Mi"));
  assert.ok(fruitPrice("Nomi Nomi no Mi") >= 100e6, "canon: at least 100 million");
  const s = mk();
  const strong = fruitBidders(s, "Gura Gura no Mi", mid).map((b) => b.who);
  const weak = fruitBidders(s, "Nomi Nomi no Mi", mid).map((b) => b.who);
  assert.ok(strong.includes("CP0 (World Government)") && strong.includes("the Blackbeard Pirates"));
  assert.ok(!weak.includes("CP0 (World Government)") && !weak.includes("the Blackbeard Pirates") && weak.includes("Caesar Clown"));
  s.fates["Marshall D. Teach"] = { status: "dead", day: 1 };
  assert.ok(!fruitBidders(s, "Gura Gura no Mi", mid).some((b) => b.who === "the Blackbeard Pirates"), "the dead don't bid");
});

test("selling: the top bid is paid and the fruit is gone", () => {
  const s = mk();
  s.player.items.push("Devil Fruit: Mochi Mochi no Mi");
  const before = s.player.berries;
  const r = auctionFruit(s, "Devil Fruit: Mochi Mochi no Mi", mid);
  assert.equal(r.state.player.berries - before, Math.max(...r.bids.map((b) => b.max)));
  assert.ok(!r.state.player.items.includes("Devil Fruit: Mochi Mochi no Mi"));
  assert.match(r.summary, /won it for/);
  s.location = "nowhere-island";
  assert.throws(() => auctionFruit({ ...s, control: { ...s.control, [s.location]: null } }, "Devil Fruit: Mochi Mochi no Mi"));
});

test("buying: bid until nobody tops you; walking away hands it to the leader; one fruit a week", () => {
  const s = mk();
  s.player.berries = 50e9;
  const offer = fruitOnSale(s);
  assert.ok(offer && offer.price >= 100e6);
  let a = startFruitAuction(s, mid);
  for (let i = 0; i < 60 && !a.auction.done; i++) a = bidFruit(a);
  assert.ok(a.auction.done && a.player.items.includes(`Devil Fruit: ${offer.fruit}`));
  assert.equal(a.player.berries, 50e9 - a.auction.price);
  assert.equal(fruitOnSale(leaveFruitAuction(a)), null, "this week's is sold");
  // Outbid and walk away: the rival gets it.
  const poor = mk(); poor.player.berries = 0;
  let b = startFruitAuction(poor, mid);
  assert.throws(() => bidFruit(b), /need/);
  b = { ...b, auction: { ...b.auction, leader: "the Big Mom Pirates" } };
  assert.equal(fruitOnSale(leaveFruitAuction(b)), null);
  assert.ok(fruitOnSale({ ...leaveFruitAuction(b), day: b.day + 7 }), "a new one next week");
});
