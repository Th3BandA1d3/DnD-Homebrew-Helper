// Works out what Challenge Rating a creature *plays like*.
//
// The method beginner-friendly CR guides use:
//   1. Defense: find the CR whose hit point range fits the creature's hit points,
//      then move up or down one step for every 2 points of AC above or below that CR's AC.
//   2. Offense: find the CR whose damage range fits its damage per round,
//      then move one step for every 2 points of attack bonus (or save DC) above or below.
//   3. The creature plays like the average of the two.
// "Steps" are rows of CR_TABLE in settings.js (0, 1/8, 1/4, 1/2, 1, 2, ... 30).

import * as S from "./settings.js";
import { attackMath, crIndex, hitPoints, listOf } from "./model.js";

const LAST = S.CR_TABLE.length - 1;
const clamp = (n) => Math.max(0, Math.min(LAST, n));

/** The highest CR row whose lower bound `value` reaches, for a [low, high] column. */
function rowFor(value, column) {
  let index = 0;
  S.CR_TABLE.forEach((row, i) => {
    if (value >= row[column][0]) index = i;
  });
  return index;
}

/** Hit points after counting resistances and immunities (see settings.js). */
export function effectiveHitPoints(c) {
  const hp = hitPoints(c);
  const resist = listOf(c.resistances).length;
  const immune = listOf(c.immunities).filter((t) => !t.includes("(")).length;
  if (resist + immune < S.MANY_RESISTANCES) return { hp, effective: hp, multiplier: 1 };
  const [, rMult, iMult] = S.RESISTANCE_MULTIPLIERS.find(([top]) => crIndex(c.cr) <= top);
  const multiplier = immune >= resist ? iMult : rMult;
  return { hp, effective: Math.floor(hp * multiplier), multiplier };
}

export function effectiveAC(c) {
  const bonus = (S.SAVE_PROFICIENCY_AC.find(([count]) => c.saves.length >= count) || [0, 0])[1];
  return { ac: c.ac, effective: c.ac + bonus, bonus };
}

/**
 * Damage per round, assuming every attack hits (that's how the CR guides count it).
 *   - "every turn" attacks add up: uses × average damage.
 *   - The best once-in-a-while power (a breath weapon, a 1/Day blast) is spread over
 *     a 3-round fight: used once, then the regular attacks the other two rounds.
 */
export function damagePerRound(c) {
  let regular = 0;
  let mainAttack = null; // the attack doing the most damage sets the "to hit" we compare
  let mainDamage = -1;
  let bestLimited = null;
  for (const a of c.attacks) {
    const m = attackMath(c, a);
    if (m.limited) {
      if (!bestLimited || m.average > bestLimited.math.average) bestLimited = { attack: a, math: m };
    } else {
      const dmg = m.average * a.uses;
      regular += dmg;
      if (dmg > mainDamage) {
        mainDamage = dmg;
        mainAttack = { attack: a, math: m };
      }
    }
  }
  let dpr = regular;
  let usesLimited = false;
  if (bestLimited && bestLimited.math.average > regular) {
    dpr = (bestLimited.math.average + regular * (S.FIGHT_ROUNDS - 1)) / S.FIGHT_ROUNDS;
    usesLimited = true;
  }
  if (!mainAttack || (usesLimited && bestLimited)) mainAttack = bestLimited || mainAttack;
  return { dpr: Math.round(dpr), regular, limited: bestLimited, main: mainAttack, usesLimited };
}

/** The full CR estimate, with the reasons behind it for the "where this comes from" list. */
export function estimateCR(c) {
  const hp = effectiveHitPoints(c);
  const ac = effectiveAC(c);
  const hpRow = rowFor(hp.effective, "hp");
  const acShift = Math.trunc((ac.effective - S.CR_TABLE[hpRow].ac) / S.AC_POINTS_PER_STEP);
  const defense = clamp(hpRow + acShift);

  const dmg = damagePerRound(c);
  const dprRow = rowFor(dmg.dpr, "dpr");
  let hitShift = 0;
  let hitLabel = "";
  if (dmg.main) {
    const isSave = dmg.main.attack.kind === "save";
    const have = isSave ? dmg.main.math.dc : dmg.main.math.toHit;
    const want = isSave ? S.CR_TABLE[dprRow].dc : S.CR_TABLE[dprRow].atk;
    hitShift = Math.trunc((have - want) / S.ATTACK_POINTS_PER_STEP);
    hitLabel = isSave ? `save DC ${have}` : `+${have} to hit`;
  }
  const offense = dmg.dpr > 0 ? clamp(dprRow + hitShift) : 0;
  const overall = Math.round((defense + offense) / 2);

  return {
    chosen: crIndex(c.cr),
    defense, offense, overall,
    hp, ac, dmg,
    hpRow, acShift, dprRow, hitShift, hitLabel,
    label: (index) => S.CR_TABLE[index].cr,
  };
}

/** About how many hit dice you'd need to land in the middle of a CR's hit point range. */
export function hitDiceForCR(c, index) {
  const [low, high] = S.CR_TABLE[index].hp;
  const target = (low + high) / 2;
  const perDie = (S.HIT_DIE_BY_SIZE[c.size] + 1) / 2 + Math.floor((c.con - 10) / 2);
  return { target: Math.round(target), dice: Math.max(1, Math.round(target / Math.max(1, perDie))) };
}
