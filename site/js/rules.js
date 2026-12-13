// The balance and wording rules.
//
// Each rule is a small function. It looks at one item, checks for ONE kind of
// problem, and returns a list of findings (an empty list means "all good").
// Small rules are easy to read, easy to test, and easy to change.
//
// To add a rule: write a function that takes an item and returns a list of
// findings, then add it to ALL_RULES at the bottom of this file.

import * as S from "./settings.js";
import { finding } from "./findings.js";
import { fmt, scoreItem } from "./power.js";
import { isMundane, resistanceList, spellList } from "./models.js";

/** How many rarity steps b is above a (negative if below). */
const raritySteps = (a, b) => S.RARITY_ORDER.indexOf(b) - S.RARITY_ORDER.indexOf(a);

// --- Errors: the item can't be formatted ---------------------------------------

export function ruleNeedsName(item) {
  if (!String(item.name || "").trim()) {
    return [finding("error", "Your item needs a name",
      "A stat block starts with the item's name, so it can't be exported without one.",
      "Type a name at the top of the form.")];
  }
  return [];
}

export function ruleRarityMatchesCategory(item) {
  if (isMundane(item) && item.rarity !== "none") {
    return [finding("error", "Mundane gear can't have a rarity",
      "Rarity measures magic. Ordinary gear like rope or a plain sword has none.",
      'Set Rarity to "none", or pick a magic category such as Wondrous Item.')];
  }
  if (!isMundane(item) && item.rarity === "none") {
    return [finding("error", "Magic items need a rarity",
      "Rarity tells you which character levels the item is meant for and what it's worth.",
      "Pick a rarity. Not sure? Start with Uncommon; the power score below will guide you.")];
  }
  return [];
}

export function ruleMundaneHasNoMagic(item) {
  if (!isMundane(item)) return [];
  const magic = [item.attack_bonus, item.ac_bonus, item.save_bonus, item.spell_bonus,
    String(item.extra_damage_dice || "").trim(), resistanceList(item).length, spellList(item).length, item.charges].some(Boolean);
  if (magic) {
    return [finding("error", "Mundane gear has magic powers",
      "Bonuses, spells, charges, and resistances make an item magical.",
      "Change the category to a magic one (for example Weapon or Wondrous Item), or clear the magic fields.")];
  }
  return [];
}

// --- Strong warnings: very likely unbalanced -----------------------------------

export function ruleBonusFitsRarity(item) {
  if (!(item.rarity in S.MAX_BONUS_FOR_RARITY)) return [];
  const allowed = S.MAX_BONUS_FOR_RARITY[item.rarity];
  const found = [];
  for (const [label, value] of [
    ["attack and damage", item.attack_bonus],
    ["AC", item.ac_bonus],
    ["saving throw", item.save_bonus],
    ["spell attack and save DC", item.spell_bonus],
  ]) {
    if (value > allowed) {
      const fitting = Object.entries(S.MAX_BONUS_FOR_RARITY).find(([, top]) => top >= value)[0];
      found.push(finding("strong", `+${value} ${label} bonus is high for ${item.rarity}`,
        `${item.rarity} items usually top out at +${allowed}. A bigger bonus makes hits (or misses) much more ` +
        `reliable for characters of level ${S.SUGGESTED_LEVEL[item.rarity]}.`,
        `Drop the bonus to +${allowed}, or raise the rarity to ${fitting}.`));
    }
  }
  return found;
}

export function ruleSpellLevelFitsRarity(item) {
  const spells = spellList(item);
  if (!spells.length || !(item.rarity in S.MAX_SPELL_LEVEL_FOR_RARITY)) return [];
  const top = spells.reduce((a, b) => (b.level > a.level ? b : a));
  const allowed = S.MAX_SPELL_LEVEL_FOR_RARITY[item.rarity];
  if (top.level > allowed) {
    const fitting = Object.entries(S.MAX_SPELL_LEVEL_FOR_RARITY).find(([, lvl]) => lvl >= top.level)[0];
    return [finding("strong", `${top.name} (level ${top.level}) is strong for ${item.rarity}`,
      `${item.rarity} items usually cast spells up to level ${allowed}. Higher-level spells ` +
      "can end encounters that low-level characters aren't meant to skip.",
      `Pick a spell of level ${allowed} or lower, or raise the rarity to ${fitting}.`)];
  }
  return [];
}

export function rulePowerScoreMatchesRarity(item) {
  if (isMundane(item) || item.rarity === "none" || item.rarity === "Artifact") return [];
  const score = scoreItem(item);
  if (score.total === 0) return [];
  const steps = raritySteps(item.rarity, score.suggestedRarity);
  if (steps === 0) return [];
  if (steps > 0) {
    return [finding(steps >= 2 ? "strong" : "warning", `Plays more like a ${score.suggestedRarity} item`,
      `Its power score is ${fmt(score.total)}, which lands in the ${score.suggestedRarity} band. ` +
      `It is ${steps} rarity step${steps > 1 ? "s" : ""} stronger than its label.`,
      `Raise the rarity to ${score.suggestedRarity}, or trim a power, ` +
      "or add a limit such as charges, attunement, or once per long rest.")];
  }
  return [finding("tip", `Might be underpowered for ${item.rarity}`,
    `Its power score is ${fmt(score.total)}, which fits ${score.suggestedRarity}. ` +
    "Players may feel let down by a rare find that does little.",
    `Lower the rarity to ${score.suggestedRarity}, or give it one more interesting power.`)];
}

// --- Warnings: possibly off, worth a look ---------------------------------------

export function ruleStackedBonuses(item) {
  const bonuses = [item.attack_bonus, item.ac_bonus, item.save_bonus].filter((b) => b > 0);
  if (bonuses.length >= 3) {
    return [finding("warning", "Stacks attack, AC, and saving throw bonuses",
      "Each bonus is fine alone, but together they make a character better at almost everything.",
      "Keep the one bonus that fits the item's theme and replace the others with a flavorful power.")];
  }
  return [];
}

export function ruleSaveDcInRange(item) {
  const found = [];
  for (const spell of spellList(item)) {
    if (spell.save_dc !== null && !(spell.save_dc >= S.SAVE_DC_MIN && spell.save_dc <= S.SAVE_DC_MAX)) {
      found.push(finding("warning", `Save DC ${spell.save_dc} for ${spell.name} looks unusual`,
        `Item save DCs normally sit between ${S.SAVE_DC_MIN} and ${S.SAVE_DC_MAX}. ` +
        "Too low and nobody fails; too high and nobody succeeds.",
        "Use 13 for Uncommon, 15 for Rare, 17 for Very Rare, or 18 to 19 for Legendary as a starting point."));
    }
  }
  const text = String(item.description || "").toLowerCase();
  if (text.includes("saving throw") && !/\bdc\b/.test(text)) {
    found.push(finding("warning", "A saving throw is missing its DC",
      "Players and DMs need a number to roll against, or the effect can't be resolved at the table.",
      'Add a DC, like "must succeed on a DC 15 Constitution saving throw".'));
  }
  return found;
}

export function ruleUnlimitedPowers(item) {
  const spells = spellList(item).filter((s) => s.level >= 1);
  if (!spells.length || item.is_consumable) return [];
  if (spells.every((s) => s.charge_cost === 0) && item.uses_limit === "unlimited") {
    return [finding("warning", "Spells can be cast with no limit",
      "A spell that can be cast every turn is far stronger than its level suggests.",
      'Give the item charges, or set "How often" to once per long rest.')];
  }
  return [];
}

export function ruleChargesNeedRecharge(item) {
  const found = [];
  const spells = spellList(item);
  if (item.charges > 0 && item.recharge === "none" && !item.is_consumable) {
    found.push(finding("warning", "Charges never come back",
      "Without a recharge rule the item stops working forever once it's empty. " +
      "That can be on purpose, but it's often forgotten.",
      'Pick a recharge such as "dawn" and an amount like "1d6 + 1", or say in the description that it crumbles to dust.'));
  }
  if (item.charges > 0 && !spells.length && !String(item.description || "").toLowerCase().includes("charge")) {
    found.push(finding("tip", "Charges with nothing to spend them on",
      "The item has charges, but no spell or description says what a charge does.",
      "Add a spell with a charge cost, or describe a power that uses charges."));
  }
  if (item.recharge === "short rest" && spells.some((s) => s.level >= 3)) {
    found.push(finding("warning", "Strong spells come back on a short rest",
      "Characters can take several short rests a day, so the item refills far more often than most.",
      "Recharge at dawn or on a long rest instead."));
  }
  return found;
}

export function ruleAttunementForStrongItems(item) {
  if (item.requires_attunement || item.is_consumable) return [];
  if (!["Rare", "Very Rare", "Legendary", "Artifact"].includes(item.rarity)) return [];
  // Plain +X weapons and armor traditionally don't need attunement, so their
  // own bonus doesn't count here. AC on a ring or cloak does.
  const acOffArmor = item.ac_bonus && item.category !== "Armor";
  const permanent = acOffArmor || item.save_bonus || item.spell_bonus || resistanceList(item).length || item.ability_set_to;
  if (permanent) {
    return [finding("warning", "Strong always-on item with no attunement",
      "Attunement limits a character to three magic items. Without it, one character can " +
      "carry a pile of these and stack them.",
      'Tick "Requires attunement".')];
  }
  return [];
}

export function ruleCursedNeedsText(item) {
  if (item.is_cursed && !String(item.curse_text || "").trim()) {
    return [finding("warning", "Cursed, but the curse isn't described",
      "The DM needs to know what the curse does and how to end it.",
      "Fill in the curse text, including how it can be lifted (for example, Remove Curse).")];
  }
  return [];
}

// --- Tips: style and clarity ----------------------------------------------------

const TERMS_2024 = ["Bonus Action", "Reaction", "Long Rest", "Short Rest", "Advantage", "Disadvantage",
  "Prone", "Frightened", "Charmed", "Poisoned", "Invisible", "Restrained", "Stunned"];

export function ruleEditionWording(item) {
  const text = `${item.description || ""}\n${item.curse_text || ""}`;
  const lower = text.toLowerCase();
  const found = [];
  if (item.edition === "2024") {
    if (/\b(use an action|as an action|take an action to)\b/.test(lower)) {
      found.push(finding("tip", 'Use "Magic action" in 2024 rules',
        "The 2024 rules name the action for using a magic item: the Magic action.",
        'Write "you can take a Magic action to..." instead of "use an action".'));
    }
    const lowercaseTerms = TERMS_2024.filter((t) => lower.includes(t.toLowerCase()) && !text.includes(t));
    if (lowercaseTerms.length) {
      found.push(finding("tip", "Capitalize 2024 game terms",
        "The 2024 rules capitalize defined game terms so readers know they have a rules meaning.",
        `Capitalize: ${lowercaseTerms.slice(0, 4).join(", ")}.`));
    }
    if (item.weapon_mastery && item.category !== "Weapon") {
      found.push(finding("tip", "Weapon Mastery on a non-weapon",
        "Mastery properties only work on weapons.",
        "Change the category to Weapon, or clear the mastery field."));
    }
  } else {
    if (lower.includes("magic action")) {
      found.push(finding("tip", '"Magic action" is a 2024 term',
        "The 2014 rules just say you use an action.",
        'Write "you can use an action to..." or switch the edition to 2024.'));
    }
    if (item.weapon_mastery) {
      found.push(finding("tip", "Weapon Mastery doesn't exist in 2014 rules",
        "Mastery properties were added in the 2024 rules.",
        "Clear the mastery field, or switch the edition to 2024."));
    }
  }
  return found;
}

const VAGUE = [
  [/\bfor a while\b/, '"for a while"', 'Give a duration, like "for 1 minute" or "until the end of your next turn".'],
  [/\bsome damage\b/, '"some damage"', 'Give dice, like "2d6 fire damage".'],
  [/\bextra damage\b(?![^.]*\d+d\d+)/, '"extra damage" with no dice', 'Give dice, like "an extra 1d6 fire damage".'],
  [/\b(a few|several) times\b/, '"a few times"', "Give a number of uses or charges."],
  [/\bnearby\b/, '"nearby"', 'Give a distance, like "within 30 feet".'],
];

export function ruleVagueWording(item) {
  const text = String(item.description || "").toLowerCase();
  return VAGUE.filter(([pattern]) => pattern.test(text)).map(([, quote, fix]) =>
    finding("tip", `Vague wording: ${quote}`,
      "Players and DMs read rules text literally. Vague words lead to arguments at the table.", fix));
}

export function ruleRulesTextExists(item) {
  if (isMundane(item)) return [];
  const hasMechanics = scoreItem(item).total > 0 || item.charges;
  if (!String(item.description || "").trim() && !hasMechanics) {
    return [finding("tip", "The item doesn't do anything yet",
      "A magic item needs at least one rules effect for the table to use.",
      "Add a bonus or a spell above, or describe a power in the rules text.")];
  }
  return [];
}

export const ALL_RULES = [
  ruleNeedsName,
  ruleRarityMatchesCategory,
  ruleMundaneHasNoMagic,
  ruleBonusFitsRarity,
  ruleSpellLevelFitsRarity,
  rulePowerScoreMatchesRarity,
  ruleStackedBonuses,
  ruleSaveDcInRange,
  ruleUnlimitedPowers,
  ruleChargesNeedRecharge,
  ruleAttunementForStrongItems,
  ruleCursedNeedsText,
  ruleEditionWording,
  ruleVagueWording,
  ruleRulesTextExists,
];
