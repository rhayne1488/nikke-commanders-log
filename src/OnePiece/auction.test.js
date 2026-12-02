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

test("a fruit the Donquixote Family hunts down goes up for auction; other hunters and the Government keep theirs", async () => {
  const { claimFruit } = await import("./state.js");
  const s = mk();
  claimFruit(s, { fruit: "Kaze Kaze no Mi (Logia: wind)", seeker: "Donquixote Doflamingo" });
  claimFruit(s, { fruit: "Oto Oto no Mi (Paramecia: sound waves)", seeker: "Marshall D. Teach" });
  claimFruit(s, { fruit: "Kusa Kusa no Mi (Paramecia: grow plants)", seeker: "Rob Lucci" });
  assert.deepEqual(s.fruitsForSale.map((f) => f.fruit), ["Kaze Kaze no Mi (Logia: wind)"]);
  const offer = fruitOnSale(s);
  assert.equal(offer.fruit, "Kaze Kaze no Mi (Logia: wind)");
  assert.equal(offer.seller, "the Donquixote Family");
  assert.equal(offer.price, fruitPrice(offer.fruit) * 1.5, "brokered: expensive");
  // Whoever wins it, it's off the market.
  let a = startFruitAuction({ ...s, player: { ...s.player, berries: 50e9 } }, mid);
  assert.ok(!a.auction.rivals.some((r) => r.who === "the Donquixote Family"), "the seller doesn't bid");
  for (let i = 0; i < 60 && !a.auction.done; i++) a = bidFruit(a);
  assert.deepEqual(a.fruitsForSale, []);
});
