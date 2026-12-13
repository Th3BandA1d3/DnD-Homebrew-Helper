// Tests for the creature checker (site/js/creatures/).

import { test } from "node:test";
import assert from "node:assert/strict";

import { checkCreature, creatureSummaries, exportCreature, previewCreature, starterCreature } from "../site/js/creatures/engine.js";
import { attackMath, cleanCreature, creatureFromForm, creatureToForm, hitPoints, hitDiceText, mod, parseDice } from "../site/js/creatures/model.js";
import { estimateCR } from "../site/js/creatures/math.js";
import { CR_TABLE } from "../site/js/creatures/settings.js";
import { CREATURE_STARTERS } from "../site/js/creatures/starters.js";
import { attackText, multiattackText, toMarkdown, toText, typeLine } from "../site/js/creatures/statblock.js";

const make = (fields) => cleanCreature({ name: "Test", ...fields });

test("every starter fits its CR in both editions", () => {
  for (const key of Object.keys(CREATURE_STARTERS)) {
    for (const edition of ["2014", "2024"]) {
      const c = starterCreature(key, edition);
      const check = checkCreature(c);
      assert.equal(c.edition, edition);
      assert.equal(check.verdict, "green", `${key} ${edition}: ${check.findings.map((f) => f.title).join("; ")}`);
      assert.equal(check.est.overall, check.est.chosen, `${key} should play exactly like its CR`);
    }
  }
});

test("the CR table runs from 0 to 30 with numbers that only go up", () => {
  assert.equal(CR_TABLE.length, 34);
  for (let i = 1; i < CR_TABLE.length; i++) {
    assert.ok(CR_TABLE[i].hp[0] === CR_TABLE[i - 1].hp[1] + 1, `hit points join up at CR ${CR_TABLE[i].cr}`);
    assert.ok(CR_TABLE[i].xp > CR_TABLE[i - 1].xp);
    assert.ok(CR_TABLE[i].pb >= CR_TABLE[i - 1].pb);
  }
});

test("ability modifiers, hit points and hit dice", () => {
  assert.equal(mod(10), 0);
  assert.equal(mod(11), 0);
  assert.equal(mod(8), -1);
  assert.equal(mod(20), 5);
  const c = make({ size: "Large", hd_count: 6, con: 14 }); // d10s, +2 each
  assert.equal(hitPoints(c), 45); // 6 x 5.5 + 12
  assert.equal(hitDiceText(c), "6d10 + 12");
});

test("dice are read, and bad dice are an error", () => {
  assert.deepEqual(parseDice("2d6"), { count: 2, sides: 6, flat: 0 });
  assert.deepEqual(parseDice("1d10 + 2"), { count: 1, sides: 10, flat: 2 });
  assert.deepEqual(parseDice("3"), { count: 0, sides: 0, flat: 3 });
  assert.equal(parseDice("lots"), null);
  const check = checkCreature(make({ attacks: [{ name: "Bite", dice: "two d six" }] }));
  assert.ok(check.hasErrors);
  assert.equal(exportCreature(make({ attacks: [{ name: "Bite", dice: "zz" }] }), "md").ok, false);
});

test("attack math comes from the ability score and CR", () => {
  const c = make({ cr: "5", str: 18 }); // PB +3, Str +4
  const m = attackMath(c, { name: "Claw", kind: "melee", ability: "str", dice: "2d6", recharge: "none" });
  assert.equal(m.toHit, 7);
  assert.equal(m.average, 11); // 7 + 4
  assert.equal(m.formula, "2d6 + 4");
  const s = attackMath(c, { name: "Spit", kind: "save", ability: "str", dice: "4d6", recharge: "5-6" });
  assert.equal(s.dc, 15);
  assert.equal(s.average, 14); // save damage doesn't add the modifier
});

test("a creature that's far too strong gets a red light, with a fix", () => {
  const c = make({ cr: "1", hd_count: 30, con: 16, attacks: [{ name: "Smash", ability: "str", dice: "4d12", uses: 3 }] });
  const check = checkCreature(c);
  assert.equal(check.verdict, "red");
  const f = check.findings.find((x) => x.title.startsWith("Plays more like"));
  assert.ok(f && f.fix.includes("Lower"));
});

test("a creature that's far too weak is flagged too", () => {
  const c = make({ cr: "10", hd_count: 2, attacks: [{ name: "Poke", ability: "str", dice: "1d4" }] });
  const check = checkCreature(c);
  assert.equal(check.verdict, "red");
  assert.ok(check.findings[0].fix.includes("Raise"));
});

test("a breath weapon counts as used once in a 3-round fight", () => {
  const c = make({ cr: "5", str: 10, con: 10, attacks: [
    { name: "Bite", ability: "str", dice: "1d10", uses: 1 }, // 5
    { name: "Breath", kind: "save", ability: "con", dice: "10d6", recharge: "5-6", uses: 1 }, // 35
  ] });
  const est = estimateCR(c);
  assert.equal(est.dmg.dpr, 15); // (35 + 5 + 5) / 3
  assert.ok(est.dmg.usesLimited);
});

test("lots of resistances make hit points count extra at low CR", () => {
  const plain = estimateCR(make({ cr: "2", hd_count: 10 }));
  const tough = estimateCR(make({ cr: "2", hd_count: 10, resistances: "fire, cold, lightning" }));
  assert.equal(tough.hp.effective, plain.hp.effective * 2);
});

test("2014 and 2024 stat blocks are worded differently", () => {
  const old = starterCreature("brute", "2014");
  const modern = starterCreature("brute", "2024");
  assert.equal(typeLine(old), "Large giant, chaotic neutral");
  assert.equal(typeLine(modern), "Large Giant, Chaotic Neutral");
  assert.match(attackText(old, old.attacks[0]), /^\*Melee Weapon Attack:\* \+7 to hit, reach 10 ft\., one target\. \*Hit:\* 14 \(2d8 \+ 5\) bludgeoning damage\.$/);
  assert.match(attackText(modern, modern.attacks[0]), /^\*Melee Attack Roll:\* \+7, reach 10 ft\. \*Hit:\* 14 \(2d8 \+ 5\) Bludgeoning damage\.$/);
  assert.equal(multiattackText(modern), "The brute makes two Tree-Trunk Club attacks.");
  assert.ok(toText(old).includes("Challenge 4 (1,100 XP)"));
  assert.ok(toText(modern).includes("CR 4 (XP 1,100; PB +2)"));
  assert.ok(toText(modern).includes("Initiative −1 (9)"));
});

test("save attacks in both editions", () => {
  const old = starterCreature("dragon", "2014");
  const modern = starterCreature("dragon", "2024");
  assert.ok(attackText(old, old.attacks[1]).startsWith("Each creature in a 30-foot cone must make a DC 14 Dexterity saving throw"));
  assert.ok(attackText(modern, modern.attacks[1]).startsWith("*Dexterity Saving Throw:* DC 14, each creature in a 30-foot Cone. *Failure:* 45 (10d8) Fire damage."));
});

test("a creature survives a round trip through the form", () => {
  for (const key of Object.keys(CREATURE_STARTERS)) {
    const c = starterCreature(key);
    assert.deepEqual(creatureFromForm(creatureToForm(c)), c);
  }
});

test("bad form values are fixed, never crash", () => {
  const c = creatureFromForm({ str: "999", ac: "lots", cr: "banana", size: "Enormous", hd_count: "-3" });
  assert.equal(c.str, 30);
  assert.equal(c.ac, 10);
  assert.equal(c.cr, "1");
  assert.equal(c.size, "Medium");
  assert.equal(c.hd_count, 1);
});

test("the preview escapes HTML and exports work", () => {
  assert.ok(!previewCreature({ name: "<script>x</script>" }).html.includes("<script>"));
  const c = starterCreature("beast");
  const md = exportCreature(c, "md");
  assert.ok(md.ok && md.filename === "bramble-wolf.md" && md.text.startsWith("## Bramble Wolf"));
  assert.ok(toMarkdown(c).includes("***Thorn Bite.***"));
  assert.equal(JSON.parse(exportCreature(c, "json").text).kind, "creature");
  assert.equal(exportCreature(make({ name: "" }), "txt").ok, false);
});

test("summaries for the creature list", () => {
  const [s] = creatureSummaries([{ ...starterCreature("undead"), id: "abc" }]);
  assert.equal(s.id, "abc");
  assert.equal(s.cr, "3");
  assert.equal(s.verdict, "green");
  assert.equal(s.subtitle, "Medium Undead · 91 HP · 2024 rules");
});

// --- Suggested stats ---------------------------------------------------------------

import { diceFor, suggestStats } from "../site/js/creatures/suggest.js";

test("suggested stats fit every CR, from a blank creature, at every size", () => {
  for (const size of ["Tiny", "Medium", "Large", "Gargantuan"]) {
    for (const row of CR_TABLE) {
      const c = suggestStats(make({ cr: row.cr, size }));
      const check = checkCreature(c);
      assert.equal(check.verdict, "green", `${size} CR ${row.cr}: ${check.findings.map((f) => f.title).join("; ")}`);
      assert.ok(Math.abs(check.est.overall - check.est.chosen) <= 1, `${size} CR ${row.cr}`);
    }
  }
});

test("suggested stats keep your own attacks and text, and fix a lopsided starter", () => {
  for (const key of Object.keys(CREATURE_STARTERS)) {
    for (const cr of ["1/2", "5", "12", "20"]) {
      const before = { ...starterCreature(key), cr };
      const after = suggestStats(before);
      assert.equal(checkCreature(after).verdict, "green", `${key} at CR ${cr}`);
      assert.equal(after.name, before.name);
      assert.equal(after.traits, before.traits);
      assert.deepEqual(after.attacks.map((a) => a.name), before.attacks.map((a) => a.name));
    }
  }
});

test("a blank creature gets a Slam to start with", () => {
  const c = suggestStats(make({ cr: "3" }));
  assert.equal(c.attacks[0].name, "Slam");
  assert.equal(c.ac, 13);
});

test("dice are picked to hit an average", () => {
  assert.equal(diceFor(7, "1d6"), "2d6");
  assert.equal(diceFor(1, "1d8"), "1");
  assert.equal(diceFor(9, ""), "2d8");
});

// --- Spellcasting --------------------------------------------------------------------

const caster = (edition) => cleanCreature({ ...starterCreature("fey", edition), spell_ability: "cha",
  spells_at_will: "minor illusion, druidcraft", spells_1day: "sleep" });

test("spellcasting is a trait in 2014 and an action in 2024", () => {
  const old = toText(caster("2014"));
  assert.ok(old.indexOf("Innate Spellcasting.") < old.indexOf("ACTIONS"));
  assert.ok(old.includes("innate spellcasting ability is Charisma (spell save DC 13, +5 to hit with spell attacks)"));
  assert.ok(old.includes("At will: minor illusion, druidcraft"));
  const modern = toText(caster("2024"));
  assert.ok(modern.indexOf("Spellcasting.") > modern.indexOf("ACTIONS"));
  assert.ok(modern.includes("1/Day Each: Sleep"));
  assert.ok(toMarkdown(caster("2024")).includes("**At Will:** *Minor Illusion*, *Druidcraft*"));
});

test("spellcasting checks", () => {
  const titles = (c) => checkCreature(c).findings.map((f) => f.title);
  assert.ok(titles(make({ spells_at_will: "light" })).includes("Spells need a spellcasting ability"));
  assert.ok(titles(make({ spell_ability: "wis" })).includes("No spells listed yet"));
  assert.ok(titles(caster("2024")).includes("Spells aren't in the damage math"));
  assert.ok(titles(make({ cr: "1", spell_ability: "int", int: 30, spells_1day: "x" })).some((t) => t.startsWith("Spell save DC 20 is high")));
  assert.equal(checkCreature(caster("2024")).verdict, "green");
});
