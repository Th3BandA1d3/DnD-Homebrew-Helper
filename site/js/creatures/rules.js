// The creature checker's rules. Same idea as rules.js for items:
// each rule looks for ONE kind of problem and returns a list of findings.
// The `est` argument is the CR estimate from math.js, worked out once and shared.

import * as S from "./settings.js";
import { finding } from "../findings.js";
import { hitDiceForCR } from "./math.js";
import { ABILITY_NAMES, SKILLS, attackMath, castsSpells, listOf, skillList, spellMath } from "./model.js";

const crText = (index) => `CR ${S.CR_TABLE[index].cr}`;

// --- Errors: the stat block can't be built -------------------------------------

export function ruleNeedsName(c) {
  if (String(c.name || "").trim()) return [];
  return [finding("error", "Your creature needs a name",
    "A stat block starts with the creature's name, so it can't be exported without one.",
    "Type a name at the top of the form.")];
}

export function ruleDiceReadable(c) {
  const found = [];
  c.attacks.forEach((a, i) => {
    const label = a.name || `Attack ${i + 1}`;
    if (a.dice && !/^\s*(\d{1,2}\s*d\s*\d{1,3}(\s*[+-]\s*\d{1,3})?|\d{1,3})\s*$/i.test(a.dice)) {
      found.push(finding("error", `Can't read the damage "${a.dice}" on ${label}`,
        "The checker needs dice it can average, so it can work out damage per round.",
        'Write dice like 2d6, 1d10 + 2, or a plain number like 3.'));
    }
    if (!a.name) {
      found.push(finding("error", `Attack ${i + 1} needs a name`,
        "Each action in a stat block starts with a bold name, like Bite. or Fire Breath.",
        "Give the attack a name, or clear its row."));
    }
  });
  return found;
}

// --- The big one: does it play like the CR you picked? ---------------------------

export function ruleOverallCR(c, est) {
  const gap = est.overall - est.chosen;
  const size = Math.abs(gap);
  if (size < S.CR_STEPS_WARNING) return [];
  const severity = size >= S.CR_STEPS_STRONG ? "strong" : "warning";
  const plays = crText(est.overall);
  const why = `Its defense (hit points and AC) fits ${crText(est.defense)} and its offense (damage and to-hit) ` +
    `fits ${crText(est.offense)}. Together that's about ${plays}. ` +
    (gap > 0
      ? "A party of the level you planned for could be overwhelmed."
      : "A party of the level you planned for will likely beat it without much trouble.");

  // Point at whichever half is furthest from the chosen CR.
  const defenseGap = est.defense - est.chosen;
  const offenseGap = est.offense - est.chosen;
  const fixDefense = Math.abs(defenseGap) >= Math.abs(offenseGap);
  let fix;
  if (fixDefense) {
    const hd = hitDiceForCR(c, est.chosen);
    fix = `${gap > 0 ? "Lower" : "Raise"} its hit points to about ${hd.target} (around ${hd.dice} hit dice), `;
  } else {
    const [low, high] = S.CR_TABLE[est.chosen].dpr;
    fix = `${gap > 0 ? "Lower" : "Raise"} its damage to about ${low} to ${high} per round, `;
  }
  fix += `or change the CR to ${S.CR_TABLE[est.overall].cr}.`;
  return [finding(severity, `Plays more like ${plays} than ${crText(est.chosen)}`, why, fix)];
}

/** One half far off while the average still looks fine: a "glass cannon" or a "punching bag". */
export function ruleLopsided(c, est) {
  if (Math.abs(est.overall - est.chosen) >= S.CR_STEPS_WARNING) return []; // the rule above already speaks
  const found = [];
  if (est.defense - est.chosen >= S.HALF_STEPS_TIP && est.chosen - est.offense >= S.HALF_STEPS_TIP) {
    found.push(finding("tip", "Tough but harmless",
      `It's as hard to kill as a ${crText(est.defense)} creature but hits like ${crText(est.offense)}. ` +
      "Fights against it can drag on.",
      "That's fine for a guardian or a wall. For a scarier fight, move some hit points into damage."));
  }
  if (est.offense - est.chosen >= S.HALF_STEPS_TIP && est.chosen - est.defense >= S.HALF_STEPS_TIP) {
    found.push(finding("tip", "Hits hard, falls fast",
      `It deals damage like a ${crText(est.offense)} creature but goes down like ${crText(est.defense)}. ` +
      "Whoever acts first decides the fight.",
      "That's fine for an ambusher. For a steadier fight, trade some damage for hit points."));
  }
  return found;
}

export function ruleArmorClass(c, est) {
  const want = S.CR_TABLE[est.chosen].ac;
  const gap = c.ac - want;
  if (Math.abs(gap) < S.AC_WARNING_GAP) return [];
  return [finding("warning", `AC ${c.ac} is ${gap > 0 ? "very high" : "very low"} for ${crText(est.chosen)}`,
    `${crText(est.chosen)} creatures usually have about AC ${want}. ` +
    (gap > 0
      ? "Players of that level will miss most of their attacks, which feels frustrating."
      : "Players will hit almost every time, so it melts faster than its hit points suggest."),
    `Try an AC between ${want - 2} and ${want + 2}.`)];
}

export function ruleAttackBonus(c, est) {
  const row = S.CR_TABLE[est.chosen];
  const found = [];
  for (const a of c.attacks) {
    if (!a.name) continue;
    const isSave = a.kind === "save";
    const ability = a.ability;
    const math = attackMath(c, a);
    const have = isSave ? math.dc : math.toHit;
    const want = isSave ? row.dc : row.atk;
    if (Math.abs(have - want) < S.ATTACK_WARNING_GAP) continue;
    const what = isSave ? `Save DC ${have}` : `+${have} to hit`;
    found.push(finding("warning", `${a.name}: ${what} is ${have > want ? "high" : "low"} for ${crText(est.chosen)}`,
      `${crText(est.chosen)} creatures usually have ${isSave ? `a save DC of about ${want}` : `about +${want} to hit`}. ` +
      `It comes from the proficiency bonus (+${row.pb}) plus the ${ability.toUpperCase()} modifier.`,
      `Lower or raise its ${ability.toUpperCase()} score, or use a different ability for this attack.`));
  }
  return found;
}

export function ruleHasActions(c) {
  const hasAny = c.attacks.length || String(c.actions_text || "").trim() || castsSpells(c);
  if (hasAny) return [];
  const severity = c.cr === "0" ? "tip" : "warning";
  return [finding(severity, "It has no actions",
    "Without an attack or an action, the creature can't do anything on its turn.",
    "Add an attack in the Actions section, or write an action in the text box below the attacks.")];
}

export function ruleManyResistancesLowCR(c, est) {
  const count = listOf(c.resistances).length + listOf(c.immunities).length;
  if (count < S.MANY_RESISTANCES || est.chosen > 7) return [];
  return [finding("tip", "Lots of resistances for a low-CR creature",
    "Low-level parties have few ways around resistances, so the checker counts its hit points as extra.",
    "Keep the ones that tell its story (a fire spirit resisting fire) and drop the rest.")];
}

export function ruleLegendary(c, est) {
  if (!String(c.legendary || "").trim()) return [];
  const found = [finding("tip", "Legendary actions aren't in the math",
    "They let a creature act on other turns, so it hits harder than its damage per round shows.",
    "Count each legendary action as roughly one more attack, and consider raising the CR by 1 or 2.")];
  if (est.chosen < 8) {
    found.push(finding("warning", "Legendary actions are rare at low CR",
      "They're meant for boss monsters that fight a whole party alone, usually CR 5 or higher.",
      "Save them for a big boss, or raise the CR."));
  }
  return found;
}

export function ruleKnownSkills(c) {
  const { unknown } = skillList(c);
  if (!unknown.length) return [];
  return [finding("tip", `Unknown skill${unknown.length > 1 ? "s" : ""}: ${unknown.join(", ")}`,
    "Only the 18 standard skills get a bonus worked out for them.",
    `Use names like ${Object.keys(SKILLS).slice(0, 4).join(", ")}, separated by commas.`)];
}

export function ruleSpeed(c) {
  if (String(c.speed || "").trim()) return [];
  return [finding("tip", "Add a speed",
    "Every stat block lists how far the creature moves, even if it's 0 ft.",
    'Try "30 ft." or "30 ft., Fly 60 ft.".')];
}

export function ruleSpellcasting(c, est) {
  const listed = [c.spells_at_will, c.spells_3day, c.spells_1day].some((v) => listOf(v).length);
  if (listed && !c.spell_ability) {
    return [finding("warning", "Spells need a spellcasting ability",
      "The spells you listed won't show in the stat block until you pick the ability it casts with.",
      "Pick Intelligence, Wisdom or Charisma under Spellcasting. Most monsters use Charisma.")];
  }
  if (c.spell_ability && !listed) {
    return [finding("tip", "No spells listed yet",
      "You picked a spellcasting ability, but there are no spells for it to cast.",
      "Add a few spells, separated by commas, or set the ability back to \"Doesn't cast spells\".")];
  }
  if (!castsSpells(c)) return [];
  const found = [];
  const m = spellMath(c);
  const want = S.CR_TABLE[est.chosen].dc;
  if (Math.abs(m.dc - want) >= S.ATTACK_WARNING_GAP) {
    found.push(finding("warning", `Spell save DC ${m.dc} is ${m.dc > want ? "high" : "low"} for ${crText(est.chosen)}`,
      `${crText(est.chosen)} creatures usually have a save DC of about ${want}. It comes from 8 + its proficiency bonus + its ${ABILITY_NAMES[c.spell_ability]} modifier.`,
      `Change its ${ABILITY_NAMES[c.spell_ability]} score.`));
  }
  found.push(finding("tip", "Spells aren't in the damage math",
    "The checker can't know how hard each spell hits, so only attacks count toward offense.",
    "If a spell is its biggest attack (like a fireball), also add it as a Saving throw attack set to 1/Day, so the CR counts it."));
  return found;
}

export const ALL_RULES = [
  ruleNeedsName, ruleDiceReadable, ruleOverallCR, ruleLopsided, ruleArmorClass, ruleAttackBonus,
  ruleHasActions, ruleManyResistancesLowCR, ruleLegendary, ruleSpellcasting, ruleKnownSkills, ruleSpeed,
];
