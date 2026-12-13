// The "blueprint" for a homebrew item: every field it has, and its default value.
//
// In JavaScript an item is a plain object, like { name: "Emberheart Blade", rarity: "Rare", ... }.
// makeItem() fills in anything missing and fixes values that aren't allowed.

// --- Choice lists ---------------------------------------------------------------
export const EDITIONS = ["2014", "2024"];
export const CATEGORIES = ["Armor", "Potion", "Ring", "Rod", "Scroll", "Staff", "Wand", "Weapon", "Wondrous Item", "Mundane Gear"];
export const RARITIES = ["none", "Common", "Uncommon", "Rare", "Very Rare", "Legendary", "Artifact"]; // "none" is for mundane gear only
export const RECHARGES = ["none", "dawn", "short rest", "long rest"];
// How often the item's spells or powers work when they don't cost charges.
export const USES_LIMITS = ["unlimited", "once per short rest", "once per long rest"];
// Weapon Mastery properties only exist in the 2024 rules.
export const MASTERY_OPTIONS = ["", "Cleave", "Graze", "Nick", "Push", "Sap", "Slow", "Topple", "Vex"];
export const ABILITIES = ["", "Strength", "Dexterity", "Constitution", "Intelligence", "Wisdom", "Charisma"];

// --- The item itself --------------------------------------------------------------
export const DEFAULT_ITEM = Object.freeze({
  // Core fields
  id: "", // made by the browser when you first save
  name: "",
  edition: "2024",
  category: "Wondrous Item",
  base_item: "",
  rarity: "Uncommon",
  requires_attunement: false,
  attunement_by: "",
  is_consumable: false,
  is_cursed: false,
  description: "",
  flavor_text: "",
  curse_text: "",
  weight_lb: null,
  price_gp: null,
  source_note: "",

  // Mechanics fields (the balance checker reads these)
  attack_bonus: 0, // 0 to 3
  ac_bonus: 0,
  save_bonus: 0,
  spell_bonus: 0,
  extra_damage_dice: "", // for example "1d6"
  extra_damage_type: "", // for example "fire"
  resistances: "", // comma-separated, for example "fire, cold"
  ability_name: "",
  ability_set_to: null,
  charges: 0,
  recharge: "none",
  recharge_amount: "", // for example "1d6 + 1"
  uses_limit: "unlimited",
  weapon_mastery: "",
  spells: [], // each one like { name: "Fireball", level: 3, charge_cost: 3, save_dc: 15 }
});

const CHOICES = { edition: EDITIONS, category: CATEGORIES, rarity: RARITIES, recharge: RECHARGES, uses_limit: USES_LIMITS };

/** A complete item: known fields only, defaults for anything missing, choices checked. */
export function makeItem(data = {}) {
  const item = { ...DEFAULT_ITEM, spells: [] };
  for (const key of Object.keys(DEFAULT_ITEM)) {
    if (data[key] !== undefined) item[key] = data[key];
  }
  for (const [key, allowed] of Object.entries(CHOICES)) {
    if (!allowed.includes(item[key])) item[key] = DEFAULT_ITEM[key];
  }
  item.spells = Array.isArray(item.spells) ? item.spells.map((s) => ({ ...s })) : [];
  return item;
}

// --- Small helpers used by the checker and the stat block ---------------------------
export const isMundane = (item) => item.category === "Mundane Gear";

export const resistanceList = (item) =>
  String(item.resistances || "").split(",").map((r) => r.trim()).filter(Boolean);

/** Spells that have a name, with every field filled in. */
export const spellList = (item) =>
  (item.spells || [])
    .filter((s) => s && s.name)
    .map((s) => ({ name: s.name, level: s.level || 0, charge_cost: s.charge_cost || 0, save_dc: s.save_dc ?? null }));

export const displayName = (item) => String(item.name || "").trim() || "Untitled item";
