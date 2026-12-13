// The power score: add up what an item does, subtract its limits.
//
// The total lands in a rarity band (see settings.js RARITY_BANDS). If the band
// doesn't match the rarity the DM picked, the checker warns.

import * as S from "./settings.js";
import { resistanceList, spellList } from "./models.js";

/** Round to 2 decimal places, so 1.8500000001 shows as 1.85. */
export const round2 = (n) => Math.round(n * 100) / 100;

/** Show a number without extra zeros: 2 not 2.00, 1.85 stays 1.85. */
export const fmt = (n) => String(round2(n));

/** Average of a dice expression. "2d6" -> 7, "1d8 + 2" -> 6.5. */
export function averageDamage(dice) {
  const text = dice || "";
  let total = 0;
  for (const [, count, sides] of text.matchAll(/(\d*)\s*d\s*(\d+)/gi)) {
    total += (count ? Number(count) : 1) * (Number(sides) + 1) / 2;
  }
  // "+ 2" that isn't followed by a "d" is a flat bonus.
  for (const [, flat] of text.matchAll(/(?<![d\d])\s*[+]\s*(\d+)(?!\s*d)/gi)) {
    total += Number(flat);
  }
  return total;
}

/** Points for setting an ability score to a fixed value. */
export function abilityPoints(score) {
  if (!score) return 0;
  let points = 0;
  for (const [threshold, value] of Object.entries(S.POINTS_FOR_ABILITY_SCORE)) {
    if (score >= Number(threshold)) points = value;
  }
  return points;
}

export function rarityForScore(score) {
  let suggested = "Common";
  for (const [lowest, rarity] of S.RARITY_BANDS) {
    if (score >= lowest) suggested = rarity;
  }
  return suggested;
}

/**
 * Score an item. Returns { total, suggestedRarity, breakdown }, where breakdown
 * is a list of [reason, points] so the page can show where the score came from.
 */
export function scoreItem(item) {
  const parts = [];
  const add = (reason, points) => {
    if (points) parts.push([reason, round2(points)]);
  };

  add(`+${item.attack_bonus} to attack and damage`, item.attack_bonus * S.POINTS_PER_ATTACK_BONUS);
  add(`+${item.ac_bonus} to AC`, item.ac_bonus * S.POINTS_PER_AC_BONUS);
  add(`+${item.save_bonus} to saving throws`, item.save_bonus * S.POINTS_PER_SAVE_BONUS);
  add(`+${item.spell_bonus} to spell attacks and DCs`, item.spell_bonus * S.POINTS_PER_SPELL_BONUS);

  const avg = averageDamage(item.extra_damage_dice);
  add(`Extra damage (${String(item.extra_damage_dice || "").trim()}, about ${fmt(avg)} on average)`, avg * S.POINTS_PER_AVERAGE_EXTRA_DAMAGE);

  for (const res of resistanceList(item)) add(`Resistance to ${res}`, S.POINTS_PER_RESISTANCE);

  if (item.ability_name && item.ability_set_to) {
    add(`${item.ability_name} becomes ${item.ability_set_to}`, abilityPoints(item.ability_set_to));
  }

  const spells = spellList(item);
  if (spells.length) {
    const strongest = spells.reduce((a, b) => (b.level > a.level ? b : a));
    const level = Math.max(0, Math.min(9, strongest.level));
    let spellPoints = S.POINTS_FOR_SPELL_LEVEL[level];
    const noCharges = spells.every((s) => s.charge_cost === 0);
    if (noCharges && item.uses_limit === "unlimited" && !item.is_consumable) {
      spellPoints *= S.UNLIMITED_SPELL_MULTIPLIER;
      add(`Casts ${strongest.name} with no limit`, spellPoints);
    } else {
      add(`Casts ${strongest.name} (level ${level})`, spellPoints);
    }
    add(`${spells.length - 1} more spell(s)`, (spells.length - 1) * S.POINTS_PER_EXTRA_SPELL);
  }

  const subtotal = parts.reduce((sum, [, p]) => sum + p, 0);
  if (subtotal > 0) {
    if (item.requires_attunement) {
      add("Requires attunement", -S.DISCOUNT_ATTUNEMENT);
      if (String(item.attunement_by || "").trim()) add("Only some characters can attune", -S.DISCOUNT_CLASS_RESTRICTION);
    }
    if (item.is_cursed) add("Cursed", -S.DISCOUNT_CURSE);
  }

  const total = Math.max(0, round2(parts.reduce((sum, [, p]) => sum + p, 0)));
  return { total, suggestedRarity: rarityForScore(total), breakdown: parts };
}
