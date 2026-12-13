// Every number the balance checker uses lives here.
//
// Keeping them in one file means you can tune the checker after playtesting
// without hunting through the code. Change a number, run `node --test`, and
// see what moves.
//
// These values are a first guess based on the official rarity guidelines
// (SRD 5.1 and SRD 5.2.1). They are approximate on purpose.

// --- Power score: what each mechanic is worth ---------------------------------
// One "point" is roughly one step of rarity (Uncommon = 1, Rare = 2, ...).

export const POINTS_PER_ATTACK_BONUS = 1.0; // a +1 weapon is Uncommon
export const POINTS_PER_AC_BONUS = 1.5; // a +1 armor is Rare, so AC is worth more
export const POINTS_PER_SAVE_BONUS = 1.0;
export const POINTS_PER_SPELL_BONUS = 1.0;
export const POINTS_PER_AVERAGE_EXTRA_DAMAGE = 0.3; // 2d6 (7 on average) is about 2 points
export const POINTS_PER_RESISTANCE = 1.75;

// Setting an ability score to a fixed number (like Gauntlets that make
// Strength 19). The higher the score, the more it's worth.
export const POINTS_FOR_ABILITY_SCORE = { 19: 1.0, 21: 2.0, 23: 2.5, 25: 3.0, 27: 3.5, 29: 4.0 };

// What the strongest spell an item can cast is worth, by spell level (0 = cantrip).
export const POINTS_FOR_SPELL_LEVEL = [0.25, 0.5, 1.0, 1.25, 1.75, 2.25, 2.75, 3.0, 3.25, 4.0];
export const POINTS_PER_EXTRA_SPELL = 0.25; // each spell after the strongest one
export const UNLIMITED_SPELL_MULTIPLIER = 1.5; // a spell with no charges and no rest limit

// --- Limits make an item weaker, so they take points away ---------------------
export const DISCOUNT_ATTUNEMENT = 0.25;
export const DISCOUNT_CLASS_RESTRICTION = 0.25;
export const DISCOUNT_CURSE = 0.5;

// --- Rarity bands ---------------------------------------------------------------
// A score lands in a band. The band's name is the rarity the score suggests.
// Each entry is [lowest score, rarity]. The last one whose lowest score you reach wins.
export const RARITY_BANDS = [
  [0.0, "Common"],
  [0.5, "Uncommon"],
  [1.5, "Rare"],
  [2.5, "Very Rare"],
  [3.5, "Legendary"],
];

// The order of rarities, so we can say "two steps too low".
export const RARITY_ORDER = ["Common", "Uncommon", "Rare", "Very Rare", "Legendary", "Artifact"];

// --- Rarity guidelines (from the outline's baseline table) -----------------------
// Highest +X bonus that fits each rarity before we warn.
export const MAX_BONUS_FOR_RARITY = { Common: 0, Uncommon: 1, Rare: 2, "Very Rare": 3, Legendary: 3, Artifact: 3 };

// Highest spell level that fits each rarity before we warn.
export const MAX_SPELL_LEVEL_FOR_RARITY = { Common: 1, Uncommon: 3, Rare: 5, "Very Rare": 8, Legendary: 9, Artifact: 9 };

// Suggested character level for each rarity (shown as a hint).
export const SUGGESTED_LEVEL = { Common: "1+", Uncommon: "1+", Rare: "5+", "Very Rare": "11+", Legendary: "17+", Artifact: "a story item" };

// --- Prices -----------------------------------------------------------------------
// 2024 rules give one value per rarity. 2014 rules give a range. [low, high] in gold pieces.
export const PRICE_2024 = { Common: [100, 100], Uncommon: [400, 400], Rare: [4000, 4000], "Very Rare": [40000, 40000], Legendary: [200000, 200000] };
export const PRICE_2014 = { Common: [50, 100], Uncommon: [101, 500], Rare: [501, 5000], "Very Rare": [5001, 50000], Legendary: [50001, 500000] };

// Saving throw DCs outside this range look odd for an item.
export const SAVE_DC_MIN = 10;
export const SAVE_DC_MAX = 19;
