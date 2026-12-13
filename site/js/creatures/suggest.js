// "Suggest stats for this CR": fills in typical numbers for the CR you picked,
// so you start from something balanced and then make it your own.
//
// What it changes (everything else stays as you wrote it):
//   - AC        set to the usual AC for that CR
//   - Hit dice  enough dice to land in the middle of that CR's hit point range
//               (Constitution goes up if it would take too many dice)
//   - Attacks   the main attack's ability score is set so its to-hit (or save DC)
//               matches the CR, and the dice are sized so the every-turn attacks
//               add up to the middle of that CR's damage range.
//               If it has no attacks yet, it gets a simple Slam, and from CR 3 up
//               a single attack is used two or three times a turn (Multiattack).

import * as S from "./settings.js";
import { DEFAULT_ATTACK, attackMath, cleanCreature, crIndex, mod, parseDice } from "./model.js";
import { effectiveAC } from "./math.js";

const MAX_DICE = 40; // beyond this, raise Constitution instead of adding more dice
const clampScore = (n) => Math.max(1, Math.min(30, n));
/** The lowest ability score that gives this modifier (an even number, like 14 for +2). */
const scoreFor = (modifier) => clampScore(10 + 2 * modifier);

/**
 * Dice that average close to `wanted`, like 2d6 for 7.
 * Keeps the attack's current die size when that works about as well.
 */
export function diceFor(wanted, currentDice) {
  if (wanted < 1.5) return "1";
  const current = parseDice(currentDice)?.sides || 8;
  let best = null;
  for (const sides of [current, 4, 6, 8, 10, 12]) {
    const count = Math.max(1, Math.min(99, Math.round(wanted / ((sides + 1) / 2))));
    const miss = Math.abs(count * (sides + 1) / 2 - wanted) + (sides === current ? 0 : 0.75) + count * 0.15; // keep its die, and prefer fewer dice
    if (!best || miss < best.miss) best = { miss, text: `${count}d${sides}` };
  }
  return best.text;
}

export function suggestStats(input) {
  const c = cleanCreature(input);
  const index = crIndex(c.cr);
  const row = S.CR_TABLE[index];

  // Offense: make sure there's at least one every-turn attack.
  let regular = c.attacks.filter((a) => a.recharge === "none" && a.uses > 0);
  if (!regular.length) {
    const slam = { ...DEFAULT_ATTACK, name: "Slam", kind: "melee", ability: "str", dice: "1d8", damage_type: "bludgeoning", uses: 1 };
    c.attacks = [slam, ...c.attacks].slice(0, 4);
    regular = [slam];
  }

  // Stronger creatures usually attack more than once a turn (Multiattack).
  // Only done when it has a single attack it uses once, so your own choices stay.
  if (regular.length === 1 && regular[0].uses === 1 && regular[0].kind !== "save") {
    regular[0].uses = index >= 19 ? 3 : index >= 6 ? 2 : 1; // 3 attacks from CR 16, 2 from CR 3
  }

  // To-hit or save DC: set the main attack's ability score to match the CR.
  const main = regular[0];
  const wantedMod = main.kind === "save" ? row.dc - 8 - row.pb : row.atk - row.pb;
  c[main.ability] = scoreFor(wantedMod);

  // Damage: share the target damage per round between the every-turn attacks.
  const targetDPR = (row.dpr[0] + row.dpr[1]) / 2;
  const totalUses = regular.reduce((n, a) => n + a.uses, 0);
  for (const a of regular) {
    const bonus = a.kind === "save" ? 0 : mod(c[a.ability]);
    a.dice = diceFor(targetDPR / totalUses - bonus, a.dice);
  }

  // Once-in-a-while powers (a breath weapon): about 1.15 rounds' worth of damage,
  // so with the regular attacks the other two rounds it still fits the CR.
  for (const a of c.attacks.filter((x) => x.recharge !== "none")) {
    if (a.kind === "save" && a.ability !== main.ability) c[a.ability] = scoreFor(row.dc - 8 - row.pb);
    const bonus = a.kind === "save" ? 0 : mod(c[a.ability]);
    a.dice = diceFor(targetDPR * 1.15 - bonus, a.dice);
  }

  // CR 0 creatures barely hurt anyone: a single point of damage.
  if (index === 0) {
    c[main.ability] = 10;
    for (const a of regular) a.dice = "1";
  }

  // Defense (last, because the steps above can change Constitution): AC (counting the bonus some save proficiencies give) and hit points.
  c.ac = Math.max(1, row.ac - effectiveAC(c).bonus);
  const targetHP = (row.hp[0] + row.hp[1]) / 2;
  const die = S.HIT_DIE_BY_SIZE[c.size];
  const diceNeeded = () => Math.max(1, Math.round(targetHP / Math.max(1, (die + 1) / 2 + mod(c.con))));
  while (diceNeeded() > MAX_DICE && c.con < 30) c.con += 2;
  c.hd_count = Math.min(99, diceNeeded());

  const result = cleanCreature(c);
  result.id = input.id || "";
  return result;
}

/** How far the main numbers would move, in words, for the "Suggested" message. */
export function describeSuggestion(before, after) {
  const changes = [];
  if (before.ac !== after.ac) changes.push(`AC ${before.ac} → ${after.ac}`);
  if (before.hd_count !== after.hd_count) changes.push(`hit dice ${before.hd_count} → ${after.hd_count}`);
  const a = after.attacks[0];
  if (a) changes.push(`${a.name} ${attackMath(after, a).average} damage`);
  return changes.join(", ");
}
