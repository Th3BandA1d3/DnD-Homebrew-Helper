// Tests for the balance checker.
//
// Each test builds a small item, runs the checker, and checks what it should
// (or shouldn't) say. Run them all with:   node --test
//
// test(name, fn) defines one test. assert.ok(x) fails the test if x is false.

import { test } from "node:test";
import assert from "node:assert/strict";

import { checkItem } from "../site/js/checker.js";
import { averageDamage, scoreItem } from "../site/js/power.js";
import { makeItem } from "../site/js/models.js";
import { starterItem } from "../site/js/engine.js";
import { STARTERS } from "../site/js/starters.js";

/** A valid, boring item, with any fields you want changed. */
const make = (fields = {}) =>
  makeItem({ name: "Test Item", category: "Wondrous Item", rarity: "Uncommon", edition: "2024", ...fields });

const titles = (item) => checkItem(item).findings.map((f) => f.title);
const severities = (item) => new Set(checkItem(item).findings.map((f) => f.severity));

// --- Power score -----------------------------------------------------------------

test("average damage of dice", () => {
  for (const [dice, expected] of [["1d6", 3.5], ["2d6", 7], ["1d8 + 2", 6.5], ["2d6 + 1d4", 9.5], ["", 0], ["d4", 2.5]]) {
    assert.equal(averageDamage(dice), expected, dice);
  }
});

test("plain weapon bonus matches the official rarity", () => {
  for (const [bonus, rarity] of [[1, "Uncommon"], [2, "Rare"], [3, "Very Rare"]]) {
    assert.equal(scoreItem(make({ category: "Weapon", attack_bonus: bonus, rarity })).suggestedRarity, rarity);
  }
});

test("plain armor bonus matches the official rarity", () => {
  for (const [bonus, rarity] of [[1, "Rare"], [2, "Very Rare"], [3, "Legendary"]]) {
    assert.equal(scoreItem(make({ category: "Armor", ac_bonus: bonus, rarity })).suggestedRarity, rarity);
  }
});

test("limits lower the score", () => {
  const free = make({ save_bonus: 1, resistances: "fire" });
  const limited = make({ save_bonus: 1, resistances: "fire", requires_attunement: true, is_cursed: true });
  assert.ok(scoreItem(limited).total < scoreItem(free).total);
});

// --- Errors ---------------------------------------------------------------------

test("a missing name is an error", () => {
  const result = checkItem(make({ name: "  " }));
  assert.ok(result.hasErrors);
  assert.ok(result.findings.some((f) => f.title === "Your item needs a name"));
});

test("mundane gear with a rarity is an error", () => {
  assert.ok(titles(make({ category: "Mundane Gear", rarity: "Rare" })).includes("Mundane gear can't have a rarity"));
});

test("a magic item without a rarity is an error", () => {
  assert.ok(titles(make({ rarity: "none" })).includes("Magic items need a rarity"));
});

test("mundane gear with a bonus is an error", () => {
  assert.ok(titles(make({ category: "Mundane Gear", rarity: "none", attack_bonus: 1 })).includes("Mundane gear has magic powers"));
});

// --- Strong warnings --------------------------------------------------------------

test("+3 at Uncommon is a strong warning", () => {
  const result = checkItem(make({ category: "Weapon", attack_bonus: 3 }));
  assert.equal(result.verdict, "red");
  assert.ok(result.findings.some((f) => f.title === "+3 attack and damage bonus is high for Uncommon"));
});

test("+1 at Uncommon is fine", () => {
  assert.equal(checkItem(make({ category: "Weapon", attack_bonus: 1 })).verdict, "green");
});

test("a spell too high for the rarity", () => {
  const item = make({ spells: [{ name: "Fireball", level: 3, charge_cost: 3 }], charges: 3, recharge: "dawn", rarity: "Common" });
  assert.ok(titles(item).includes("Fireball (level 3) is strong for Common"));
});

test("a power score far above the rarity is strong", () => {
  assert.ok(severities(make({ rarity: "Common", save_bonus: 2, resistances: "fire", requires_attunement: true })).has("strong"));
});

test("an underpowered item only gets a tip", () => {
  const found = checkItem(make({ rarity: "Legendary", category: "Weapon", attack_bonus: 1 })).findings
    .filter((f) => f.title.startsWith("Might be underpowered"));
  assert.equal(found.length, 1);
  assert.equal(found[0].severity, "tip");
});

// --- Warnings -----------------------------------------------------------------------

test("stacked bonuses", () => {
  const item = make({ rarity: "Legendary", attack_bonus: 1, ac_bonus: 1, save_bonus: 1, requires_attunement: true });
  assert.ok(titles(item).includes("Stacks attack, AC, and saving throw bonuses"));
});

test("a save DC out of range", () => {
  const item = make({ spells: [{ name: "Hold Person", level: 2, charge_cost: 2, save_dc: 25 }], charges: 5, recharge: "dawn" });
  assert.ok(titles(item).includes("Save DC 25 for Hold Person looks unusual"));
});

test("a saving throw without a DC", () => {
  assert.ok(titles(make({ description: "The target must make a Constitution saving throw or be Poisoned." }))
    .includes("A saving throw is missing its DC"));
});

test("a saving throw with a DC is fine", () => {
  assert.ok(!titles(make({ description: "The target must succeed on a DC 13 Constitution saving throw or be Poisoned." }))
    .includes("A saving throw is missing its DC"));
});

test("unlimited spells", () => {
  assert.ok(titles(make({ spells: [{ name: "Misty Step", level: 2 }], rarity: "Rare" })).includes("Spells can be cast with no limit"));
});

test("a once-per-rest spell is not unlimited", () => {
  assert.ok(!titles(make({ spells: [{ name: "Misty Step", level: 2 }], uses_limit: "once per long rest" }))
    .includes("Spells can be cast with no limit"));
});

test("charges without a recharge", () => {
  assert.ok(titles(make({ charges: 3, spells: [{ name: "Shield", level: 1, charge_cost: 1 }] })).includes("Charges never come back"));
});

test("strong spells coming back on a short rest", () => {
  const item = make({ rarity: "Rare", charges: 3, recharge: "short rest", spells: [{ name: "Fireball", level: 3, charge_cost: 3 }] });
  assert.ok(titles(item).includes("Strong spells come back on a short rest"));
});

test("a Rare ring without attunement", () => {
  assert.ok(titles(make({ category: "Ring", rarity: "Rare", ac_bonus: 1, save_bonus: 1 })).includes("Strong always-on item with no attunement"));
});

test("+1 armor doesn't need attunement", () => {
  assert.ok(!titles(make({ category: "Armor", rarity: "Rare", ac_bonus: 1 })).includes("Strong always-on item with no attunement"));
});

test("a curse without text", () => {
  assert.ok(titles(make({ is_cursed: true, save_bonus: 1 })).includes("Cursed, but the curse isn't described"));
});

// --- Tips -----------------------------------------------------------------------------

test("2024 rules prefer Magic action", () => {
  assert.ok(titles(make({ description: "You can use an action to glow." })).includes('Use "Magic action" in 2024 rules'));
});

test("2014 rules flag Magic action", () => {
  assert.ok(titles(make({ edition: "2014", description: "You can take a Magic action to glow." })).includes('"Magic action" is a 2024 term'));
});

test("2024 game terms should be capitalized", () => {
  const item = make({ description: "As a bonus action, you gain advantage until you finish a long rest." });
  const found = checkItem(item).findings.find((f) => f.title === "Capitalize 2024 game terms");
  assert.ok(found.fix.includes("Bonus Action") && found.fix.includes("Long Rest"));
});

test("vague wording", () => {
  const found = titles(make({ description: "It glows for a while and deals extra damage to nearby foes." }));
  for (const t of ['Vague wording: "for a while"', 'Vague wording: "extra damage" with no dice', 'Vague wording: "nearby"']) {
    assert.ok(found.includes(t), t);
  }
});

test("extra damage with dice is not vague", () => {
  assert.ok(!titles(make({ description: "It deals extra damage equal to 1d6 fire." })).includes('Vague wording: "extra damage" with no dice'));
});

// --- The starter templates --------------------------------------------------------------

test("every starter template looks balanced in both editions", () => {
  // Templates are what beginners copy, so they must pass their own checker.
  for (const key of Object.keys(STARTERS)) {
    for (const edition of ["2014", "2024"]) {
      const result = checkItem(starterItem(key, edition));
      assert.equal(result.verdict, "green", `${key} (${edition}): ${result.findings.map((f) => f.title)}`);
    }
  }
});
