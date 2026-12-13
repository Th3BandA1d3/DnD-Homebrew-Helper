// Turning what the form holds into an item.
//
// A web form hands over everything as text, like attack_bonus: "2". These
// helpers convert each field to the right type and quietly fix values that
// are out of range, so a typo never breaks the app.

import { makeItem, EDITIONS, CATEGORIES, RARITIES, RECHARGES, USES_LIMITS } from "./models.js";

export const SPELL_ROWS = 3; // how many spell rows the form shows

/** A whole number, or `fallback` if the text isn't a number. Kept between low and high. */
export function toInt(value, fallback = 0, low = null, high = null) {
  if (value === null || value === undefined || String(value).trim() === "") return fallback;
  let number = Number(String(value).trim());
  if (!Number.isFinite(number)) return fallback;
  number = Math.trunc(number);
  if (low !== null) number = Math.max(low, number);
  if (high !== null) number = Math.min(high, number);
  return number;
}

const optionalInt = (value) => (value === null || value === undefined || String(value).trim() === "" ? null : toInt(value));

function optionalFloat(value) {
  if (value === null || value === undefined || String(value).trim() === "") return null;
  const number = Number(String(value).trim());
  return Number.isFinite(number) ? number : null;
}

const choice = (allowed, value, fallback) => (allowed.includes(value) ? value : fallback);
const text = (form, key, limit = 4000) => String(form[key] || "").slice(0, limit);

/**
 * Read the form's values into a clean item.
 * `form` is a plain object like { name: "Emberheart Blade", attack_bonus: "1", requires_attunement: "on" }.
 * A ticked checkbox is present; an unticked one is simply missing.
 */
export function itemFromForm(form) {
  const spells = [];
  for (let i = 0; i < SPELL_ROWS; i++) {
    const name = text(form, `spell_name_${i}`, 60).trim();
    if (name) {
      spells.push({
        name,
        level: toInt(form[`spell_level_${i}`], 0, 0, 9),
        charge_cost: toInt(form[`spell_cost_${i}`], 0, 0, 50),
        save_dc: optionalInt(form[`spell_dc_${i}`]),
      });
    }
  }
  const edition = choice(EDITIONS, form.edition, "2024");
  return makeItem({
    name: text(form, "name", 60),
    edition,
    category: choice(CATEGORIES, form.category, "Wondrous Item"),
    base_item: text(form, "base_item", 60),
    rarity: choice(RARITIES, form.rarity, "Uncommon"),
    requires_attunement: "requires_attunement" in form,
    attunement_by: text(form, "attunement_by", 60),
    is_consumable: "is_consumable" in form,
    is_cursed: "is_cursed" in form,
    description: text(form, "description"),
    flavor_text: text(form, "flavor_text"),
    curse_text: text(form, "curse_text"),
    weight_lb: optionalFloat(form.weight_lb),
    price_gp: optionalInt(form.price_gp),
    source_note: text(form, "source_note", 120),
    attack_bonus: toInt(form.attack_bonus, 0, 0, 3),
    ac_bonus: toInt(form.ac_bonus, 0, 0, 3),
    save_bonus: toInt(form.save_bonus, 0, 0, 3),
    spell_bonus: toInt(form.spell_bonus, 0, 0, 3),
    extra_damage_dice: text(form, "extra_damage_dice", 30),
    extra_damage_type: text(form, "extra_damage_type", 30),
    resistances: text(form, "resistances", 120),
    ability_name: text(form, "ability_name", 20),
    ability_set_to: optionalInt(form.ability_set_to),
    charges: toInt(form.charges, 0, 0, 50),
    recharge: choice(RECHARGES, form.recharge, "none"),
    recharge_amount: text(form, "recharge_amount", 30),
    uses_limit: choice(USES_LIMITS, form.uses_limit, "unlimited"),
    // The mastery field is hidden in 2014 mode, so ignore whatever it holds.
    weapon_mastery: edition === "2024" ? text(form, "weapon_mastery", 20) : "",
    spells,
  });
}

/**
 * The opposite direction: an item in the same shape the form sends.
 * Used for starter templates, editing a saved item, and restoring backups,
 * so every item goes through the same cleaning step.
 */
export function itemToForm(item) {
  const form = {};
  for (const [key, value] of Object.entries(item)) {
    if (key === "spells") continue;
    if (value === true) form[key] = "on"; // a ticked checkbox
    else if (value !== false && value !== null && value !== undefined) form[key] = value;
  }
  (item.spells || []).slice(0, SPELL_ROWS).forEach((s, i) => {
    form[`spell_name_${i}`] = s.name || "";
    form[`spell_level_${i}`] = s.level || 0;
    form[`spell_cost_${i}`] = s.charge_cost || 0;
    form[`spell_dc_${i}`] = s.save_dc ?? "";
  });
  return form;
}

/** Run any item-like object through the form cleaner. */
export const cleanItem = (data) => itemFromForm(itemToForm(data || {}));
