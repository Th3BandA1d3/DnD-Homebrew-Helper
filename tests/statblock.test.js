// Tests for stat-block formatting.

import { test } from "node:test";
import assert from "node:assert/strict";

import { makeItem } from "../site/js/models.js";
import { buildParts, priceHint, toHtmlParts, toMarkdown, toText, typeLine } from "../site/js/statblock.js";

const make = (fields = {}) =>
  makeItem({ name: "Emberheart Blade", category: "Weapon", base_item: "Longsword", rarity: "Rare", edition: "2024", ...fields });

test("2024 type line is capitalized", () => {
  assert.equal(typeLine(make({ requires_attunement: true, attunement_by: "a Paladin" })),
    "Weapon (Longsword), Rare (Requires Attunement by a Paladin)");
});

test("2014 type line is lowercase", () => {
  assert.equal(typeLine(make({ edition: "2014", requires_attunement: true, attunement_by: "by a Paladin" })),
    "Weapon (longsword), rare (requires attunement by a paladin)");
});

test("mundane type line has no rarity", () => {
  assert.equal(typeLine(make({ category: "Mundane Gear", rarity: "none", base_item: "" })), "Mundane Gear");
});

test("the bonus sentence is written for you", () => {
  assert.ok(toText(make({ attack_bonus: 2 })).includes("You have a +2 bonus to attack and damage rolls made with this magic weapon."));
});

test("2024 says Magic action, 2014 says use an action", () => {
  const spells = [{ name: "Fireball", level: 3, charge_cost: 3 }];
  assert.ok(toText(make({ spells })).includes("take a Magic action"));
  assert.ok(toText(make({ spells, edition: "2014" })).includes("use an action"));
});

test("charges paragraph", () => {
  assert.ok(toText(make({ charges: 7, recharge: "dawn", recharge_amount: "1d6 + 1" }))
    .includes("This item has 7 charges. It regains 1d6 + 1 expended charges daily at dawn."));
});

test("bold titles in the description", () => {
  const parts = buildParts(make({ description: "**Flame Burst.** Fire comes out.\n\nSecond paragraph." }));
  assert.equal(parts[0].title, "Flame Burst.");
  assert.equal(parts[0].text, "Fire comes out.");
  assert.equal(parts[1].text, "Second paragraph.");
});

test("HTML is escaped, so nobody can sneak a <script> into the preview", () => {
  const html = toHtmlParts(make({ description: "<script>alert(1)</script>" }))[0].text;
  assert.ok(!html.includes("<script>") && html.includes("&lt;script&gt;"));
});

test("Markdown export", () => {
  const md = toMarkdown(make({ attack_bonus: 1, flavor_text: "Warm steel." }));
  assert.ok(md.startsWith("### Emberheart Blade\n*Weapon (Longsword), Rare*"));
  assert.ok(md.includes("> *Warm steel.*"));
});

test("price hint follows the edition", () => {
  assert.equal(priceHint(make()), "4,000 gp");
  assert.equal(priceHint(make({ edition: "2014" })), "501 to 5,000 gp");
  assert.equal(priceHint(make({ is_consumable: true })), "2,000 gp");
});
