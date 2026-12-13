// The "blueprint" for a homebrew creature, plus the small bits of math every
// stat block uses (ability modifiers, proficiency bonus, hit points, attacks).
//
// A creature is a plain object, like { name: "Bramble Wolf", cr: "1/4", str: 12, ... }.
// creatureFromForm() turns what the web form holds into a clean creature, fixing
// anything out of range so a typo never breaks the app.

import { CR_LIST, CR_TABLE, HIT_DIE_BY_SIZE } from "./settings.js";

// --- Choice lists ---------------------------------------------------------------
export const EDITIONS = ["2014", "2024"];
export const SIZES = Object.keys(HIT_DIE_BY_SIZE);
export const TYPES = ["Aberration", "Beast", "Celestial", "Construct", "Dragon", "Elemental", "Fey", "Fiend",
  "Giant", "Humanoid", "Monstrosity", "Ooze", "Plant", "Undead"];
export const ABILITY_KEYS = ["str", "dex", "con", "int", "wis", "cha"];
export const ABILITY_NAMES = { str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" };
export const ABILITY_SHORT = { str: "Str", dex: "Dex", con: "Con", int: "Int", wis: "Wis", cha: "Cha" };
export const SKILLS = {
  Acrobatics: "dex", "Animal Handling": "wis", Arcana: "int", Athletics: "str", Deception: "cha", History: "int",
  Insight: "wis", Intimidation: "cha", Investigation: "int", Medicine: "wis", Nature: "int", Perception: "wis",
  Performance: "cha", Persuasion: "cha", Religion: "int", "Sleight of Hand": "dex", Stealth: "dex", Survival: "wis",
};
export const DAMAGE_TYPES = ["acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic", "piercing",
  "poison", "psychic", "radiant", "slashing", "thunder"];
export const CONDITIONS = ["blinded", "charmed", "deafened", "exhaustion", "frightened", "grappled", "incapacitated",
  "invisible", "paralyzed", "petrified", "poisoned", "prone", "restrained", "stunned", "unconscious"];

// What kind of action an attack row is.
export const ATTACK_KINDS = { melee: "Melee attack", ranged: "Ranged attack", save: "Saving throw" };
// How often it can be used. "none" means every turn.
export const RECHARGES = { none: "Every turn", "5-6": "Recharge 5–6", "6": "Recharge 6", "1/day": "1/Day", "3/day": "3/Day" };
export const ATTACK_ROWS = 4;
export const SPELL_ABILITIES = ["", "int", "wis", "cha"]; // "" means it doesn't cast spells // how many attack rows the form shows

export const DEFAULT_ATTACK = Object.freeze({
  name: "", kind: "melee", ability: "str", dice: "", damage_type: "", reach: "", target: "",
  save: "dex", half_on_success: true, uses: 1, recharge: "none", effect: "",
});

export const DEFAULT_CREATURE = Object.freeze({
  id: "",
  name: "",
  edition: "2024",
  size: "Medium",
  type: "Monstrosity",
  tags: "", // the part in brackets after the type, like "goblinoid"
  alignment: "Unaligned",
  cr: "1",
  ac: 13,
  ac_note: "", // like "natural armor" (2014 shows it)
  hd_count: 4, // how many hit dice
  speed: "30 ft.",
  str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10,
  saves: [], // ability keys it's proficient in, like ["dex", "wis"]
  skills: "", // comma-separated skill names
  vulnerabilities: "",
  resistances: "",
  immunities: "",
  condition_immunities: "",
  senses: "",
  languages: "",
  traits: "",
  // Spellcasting: leave the ability blank for a creature that doesn't cast spells.
  spell_ability: "", // "int", "wis" or "cha"
  spells_at_will: "", // comma-separated spell names
  spells_3day: "",
  spells_1day: "",
  attacks: [],
  actions_text: "", // extra actions written by hand, after the attacks
  bonus_actions: "",
  reactions: "",
  legendary: "",
  flavor_text: "",
  source_note: "",
});

// --- Reading the form -------------------------------------------------------------

/** A whole number between low and high, or `fallback` if the text isn't a number. */
export function toInt(value, fallback, low, high) {
  if (value === null || value === undefined || String(value).trim() === "") return fallback;
  const number = Number(String(value).trim());
  if (!Number.isFinite(number)) return fallback;
  return Math.min(high, Math.max(low, Math.trunc(number)));
}
const pick = (allowed, value, fallback) => (allowed.includes(value) ? value : fallback);
const text = (form, key, limit = 4000) => String(form[key] ?? "").slice(0, limit);

/**
 * Read the form's values into a clean creature.
 * `form` is a plain object, like { name: "Bramble Wolf", str: "12", save_dex: "on", attack_name_0: "Bite" }.
 */
export function creatureFromForm(form) {
  const creature = {
    name: text(form, "name", 60),
    edition: pick(EDITIONS, form.edition, "2024"),
    size: pick(SIZES, form.size, "Medium"),
    type: pick(TYPES, form.type, "Monstrosity"),
    tags: text(form, "tags", 40),
    alignment: text(form, "alignment", 40),
    cr: pick(CR_LIST, String(form.cr ?? ""), "1"),
    ac: toInt(form.ac, 10, 1, 30),
    ac_note: text(form, "ac_note", 60),
    hd_count: toInt(form.hd_count, 1, 1, 99),
    speed: text(form, "speed", 80),
    saves: ABILITY_KEYS.filter((key) => `save_${key}` in form),
    spell_ability: pick(SPELL_ABILITIES, form.spell_ability, ""),
  };
  for (const key of ABILITY_KEYS) creature[key] = toInt(form[key], 10, 1, 30);
  for (const key of ["spells_at_will", "spells_3day", "spells_1day"]) creature[key] = text(form, key, 300);
  for (const key of ["skills", "vulnerabilities", "resistances", "immunities", "condition_immunities", "senses", "languages"]) {
    creature[key] = text(form, key, 160);
  }
  for (const key of ["traits", "actions_text", "bonus_actions", "reactions", "legendary", "flavor_text"]) {
    creature[key] = text(form, key);
  }
  creature.source_note = text(form, "source_note", 120);

  creature.attacks = [];
  for (let i = 0; i < ATTACK_ROWS; i++) {
    const a = {
      name: text(form, `attack_name_${i}`, 40).trim(),
      kind: pick(Object.keys(ATTACK_KINDS), form[`attack_kind_${i}`], "melee"),
      ability: pick(ABILITY_KEYS, form[`attack_ability_${i}`], "str"),
      dice: text(form, `attack_dice_${i}`, 20).trim(),
      damage_type: text(form, `attack_type_${i}`, 20).trim(),
      reach: text(form, `attack_reach_${i}`, 30).trim(),
      target: text(form, `attack_target_${i}`, 80).trim(),
      save: pick(ABILITY_KEYS, form[`attack_save_${i}`], "dex"),
      half_on_success: `attack_half_${i}` in form,
      uses: toInt(form[`attack_uses_${i}`], 1, 0, 6),
      recharge: pick(Object.keys(RECHARGES), form[`attack_recharge_${i}`], "none"),
      effect: text(form, `attack_effect_${i}`, 300).trim(),
    };
    // Keep a row only if something was typed into it.
    if (a.name || a.dice || a.effect) creature.attacks.push(a);
  }
  return { ...DEFAULT_CREATURE, ...creature };
}

/** The opposite direction: a creature in the same shape the form sends. */
export function creatureToForm(creature) {
  const form = {};
  for (const [key, value] of Object.entries(creature || {})) {
    if (key === "attacks" || key === "saves") continue;
    if (value !== null && value !== undefined && typeof value !== "object") form[key] = value;
  }
  for (const key of Array.isArray(creature?.saves) ? creature.saves : []) form[`save_${key}`] = "on";
  const attacks = Array.isArray(creature?.attacks) ? creature.attacks : [];
  attacks.slice(0, ATTACK_ROWS).forEach((raw, i) => {
    const a = { ...DEFAULT_ATTACK, ...raw };
    form[`attack_name_${i}`] = a.name;
    form[`attack_kind_${i}`] = a.kind;
    form[`attack_ability_${i}`] = a.ability;
    form[`attack_dice_${i}`] = a.dice;
    form[`attack_type_${i}`] = a.damage_type;
    form[`attack_reach_${i}`] = a.reach;
    form[`attack_target_${i}`] = a.target;
    form[`attack_save_${i}`] = a.save;
    if (a.half_on_success) form[`attack_half_${i}`] = "on";
    form[`attack_uses_${i}`] = a.uses;
    form[`attack_recharge_${i}`] = a.recharge;
    form[`attack_effect_${i}`] = a.effect;
  });
  return form;
}

/** Run any creature-like object through the form cleaner (templates, saved creatures, backups). */
export const cleanCreature = (data) => creatureFromForm(creatureToForm({ ...DEFAULT_CREATURE, ...(data || {}) }));

// --- The math every stat block uses ---------------------------------------------------

export const displayName = (c) => String(c.name || "").trim() || "Untitled creature";
export const crIndex = (cr) => Math.max(0, CR_LIST.indexOf(String(cr)));
export const crRow = (c) => CR_TABLE[crIndex(c.cr)];
export const profBonus = (c) => crRow(c).pb;

/** An ability modifier: 10 or 11 is +0, every 2 points above adds 1. */
export const mod = (score) => Math.floor((score - 10) / 2);
/** A bonus written with its sign, like +3 or −1. */
export const signed = (n) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);

export const hitDie = (c) => HIT_DIE_BY_SIZE[c.size] || 8;

/** Average hit points: each die averages (size + 1) / 2, plus the Constitution modifier per die. */
export function hitPoints(c) {
  const average = Math.floor(c.hd_count * (hitDie(c) + 1) / 2 + c.hd_count * mod(c.con));
  return Math.max(1, average);
}

/** The hit dice formula, like 6d10 + 12. */
export function hitDiceText(c) {
  const bonus = c.hd_count * mod(c.con);
  return `${c.hd_count}d${hitDie(c)}${bonus ? ` ${bonus > 0 ? "+" : "−"} ${Math.abs(bonus)}` : ""}`;
}

export const saveBonus = (c, key) => mod(c[key]) + (c.saves.includes(key) ? profBonus(c) : 0);

export const listOf = (value) => String(value || "").split(/[,;]/).map((s) => s.trim()).filter(Boolean);

/** Skills it's proficient in, matched to the real skill names. Unknown names are kept separately. */
export function skillList(c) {
  const known = [];
  const unknown = [];
  const names = Object.keys(SKILLS);
  for (const raw of listOf(c.skills)) {
    const match = names.find((n) => n.toLowerCase() === raw.toLowerCase());
    if (match) known.push({ name: match, bonus: mod(c[SKILLS[match]]) + profBonus(c) });
    else unknown.push(raw);
  }
  return { known, unknown };
}

export function passivePerception(c) {
  const perception = skillList(c).known.find((s) => s.name === "Perception");
  return 10 + (perception ? perception.bonus : mod(c.wis));
}

/**
 * Read damage dice like "2d6", "1d10 + 2", or a flat "3".
 * Returns { count, sides, flat } or null if it can't be read.
 */
export function parseDice(textValue) {
  const t = String(textValue || "").replace(/\s+/g, "").toLowerCase();
  if (!t) return null;
  let m = t.match(/^(\d{1,2})d(\d{1,3})([+-]\d{1,3})?$/);
  if (m) return { count: +m[1], sides: +m[2], flat: m[3] ? +m[3] : 0 };
  m = t.match(/^(\d{1,3})$/);
  if (m) return { count: 0, sides: 0, flat: +m[1] };
  return null;
}

/** Everything about one attack, worked out: to-hit, save DC, average damage, and the dice formula. */
export function attackMath(c, a) {
  const abilityMod = mod(c[a.ability]);
  const pb = profBonus(c);
  const dice = parseDice(a.dice);
  const isSave = a.kind === "save";
  // Weapon-style attacks add the ability modifier to damage; save effects don't.
  const damageBonus = (dice ? dice.flat : 0) + (isSave ? 0 : abilityMod);
  let average = 0;
  let formula = "";
  if (dice) {
    average = Math.max(1, Math.floor(dice.count * (dice.sides + 1) / 2 + damageBonus));
    const diePart = dice.count ? `${dice.count}d${dice.sides}` : "";
    if (!diePart) formula = "";
    else if (damageBonus) formula = `${diePart} ${damageBonus > 0 ? "+" : "−"} ${Math.abs(damageBonus)}`;
    else formula = diePart;
  }
  return {
    toHit: pb + abilityMod,
    dc: 8 + pb + abilityMod,
    average,
    formula,
    diceOk: !a.dice || Boolean(dice),
    limited: a.recharge !== "none",
  };
}

/** Spellcasting numbers: save DC and spell attack bonus, from the casting ability and CR. */
export function spellMath(c) {
  if (!c.spell_ability) return null;
  const abilityMod = mod(c[c.spell_ability]);
  return { dc: 8 + profBonus(c) + abilityMod, toHit: profBonus(c) + abilityMod };
}

/** Does it actually cast anything? An ability with no spells listed doesn't count. */
export const castsSpells = (c) =>
  Boolean(c.spell_ability && [c.spells_at_will, c.spells_3day, c.spells_1day].some((v) => listOf(v).length));
