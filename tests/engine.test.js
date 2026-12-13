// Tests for engine.js, the front door the page uses.

import { test } from "node:test";
import assert from "node:assert/strict";

import { exportItem, preview, starterItem, summaries } from "../site/js/engine.js";
import { cleanItem, itemFromForm, itemToForm } from "../site/js/forms.js";

test("every starter opens in both editions, and 2014 drops Weapon Mastery", () => {
  for (const key of ["", "weapon", "armor", "potion", "wand", "wondrous", "gear"]) {
    for (const edition of ["2014", "2024"]) {
      const item = starterItem(key, edition);
      assert.equal(item.edition, edition);
      if (edition === "2014") assert.equal(item.weapon_mastery, "");
      const result = preview(itemToForm(item));
      if (key) assert.equal(result.verdict, "green", `${key} ${edition}`);
    }
  }
});

test("the preview flags a strong weapon", () => {
  const result = preview({ name: "Big Stick", category: "Weapon", rarity: "Uncommon", attack_bonus: "3" });
  assert.equal(result.verdict, "red");
  assert.ok(result.html.includes("Big Stick") && result.html.includes("Likely unbalanced"));
});

test("the preview escapes HTML", () => {
  assert.ok(!preview({ name: "<script>x</script>", rarity: "Common" }).html.includes("<script>"));
});

test("bad numbers are fixed, never crash", () => {
  const item = itemFromForm({ attack_bonus: "lots", charges: "-4", spell_name_0: "Light", spell_level_0: "99", rarity: "nonsense" });
  assert.equal(item.attack_bonus, 0);
  assert.equal(item.charges, 0);
  assert.equal(item.spells[0].level, 9);
  assert.equal(item.rarity, "Uncommon");
});

test("a saved item survives a round trip through the form", () => {
  const item = starterItem("wand");
  assert.deepEqual(cleanItem(item), item);
});

test("errors block export but warnings do not", () => {
  const blocked = exportItem(itemFromForm({ name: "", rarity: "Rare" }), "md");
  assert.equal(blocked.ok, false);
  assert.ok(blocked.html.includes("Your item needs a name"));

  const out = exportItem(itemFromForm({ name: "Too Strong", category: "Weapon", rarity: "Common", attack_bonus: "3" }), "md");
  assert.ok(out.ok);
  assert.equal(out.filename, "too-strong.md");
  assert.ok(out.text.startsWith("### Too Strong"));
});

test("export formats", () => {
  const ring = itemFromForm({ name: "Ring of Cinders", category: "Ring", rarity: "Rare", resistances: "fire", requires_attunement: "on" });
  assert.equal(JSON.parse(exportItem(ring, "json").text).rarity, "Rare");
  assert.ok(exportItem(ring, "txt").text.startsWith("RING OF CINDERS"));
});

test("summaries for the home page list", () => {
  const a = { ...itemFromForm({ name: "A", category: "Weapon", rarity: "Uncommon", attack_bonus: "1" }), id: "abc" };
  assert.deepEqual(summaries([a]), [{
    id: "abc", name: "A", subtitle: "Weapon · Uncommon · 2024 rules",
    rarityClass: "rarity-uncommon", verdict: "green", verdictText: "Looks balanced",
  }]);
});
