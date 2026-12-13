// Every number the creature checker uses lives here, like settings.js does for items.
//
// Challenge Rating (CR) says how tough a creature is. A party of four characters
// whose level equals the CR should find one of these a fair, risky fight.
//
// Where the numbers come from:
//   - Proficiency bonus and XP by CR are in the SRD (5.1 and 5.2.1).
//   - The "benchmark" columns (AC, hit points, attack bonus, damage per round, save DC)
//     are the usual rule-of-thumb targets DMs build monsters with. They are plain
//     game numbers, rounded, and meant as a guide, not a law.
// Change a number here, run `npm test`, and see what moves.

// One row per CR, from weakest to strongest.
//   cr      the CR as written in a stat block
//   xp      experience points for defeating it
//   pb      proficiency bonus
//   ac      expected Armor Class
//   hp      [lowest, highest] hit points that fit
//   atk     expected attack bonus
//   dpr     [lowest, highest] damage per round that fits
//   dc      expected saving throw DC
export const CR_TABLE = [
  { cr: "0", xp: 10, pb: 2, ac: 13, hp: [1, 6], atk: 3, dpr: [0, 1], dc: 13 },
  { cr: "1/8", xp: 25, pb: 2, ac: 13, hp: [7, 35], atk: 3, dpr: [2, 3], dc: 13 },
  { cr: "1/4", xp: 50, pb: 2, ac: 13, hp: [36, 49], atk: 3, dpr: [4, 5], dc: 13 },
  { cr: "1/2", xp: 100, pb: 2, ac: 13, hp: [50, 70], atk: 3, dpr: [6, 8], dc: 13 },
  { cr: "1", xp: 200, pb: 2, ac: 13, hp: [71, 85], atk: 3, dpr: [9, 14], dc: 13 },
  { cr: "2", xp: 450, pb: 2, ac: 13, hp: [86, 100], atk: 3, dpr: [15, 20], dc: 13 },
  { cr: "3", xp: 700, pb: 2, ac: 13, hp: [101, 115], atk: 4, dpr: [21, 26], dc: 13 },
  { cr: "4", xp: 1100, pb: 2, ac: 14, hp: [116, 130], atk: 5, dpr: [27, 32], dc: 14 },
  { cr: "5", xp: 1800, pb: 3, ac: 15, hp: [131, 145], atk: 6, dpr: [33, 38], dc: 15 },
  { cr: "6", xp: 2300, pb: 3, ac: 15, hp: [146, 160], atk: 6, dpr: [39, 44], dc: 15 },
  { cr: "7", xp: 2900, pb: 3, ac: 15, hp: [161, 175], atk: 6, dpr: [45, 50], dc: 15 },
  { cr: "8", xp: 3900, pb: 3, ac: 16, hp: [176, 190], atk: 7, dpr: [51, 56], dc: 16 },
  { cr: "9", xp: 5000, pb: 4, ac: 16, hp: [191, 205], atk: 7, dpr: [57, 62], dc: 16 },
  { cr: "10", xp: 5900, pb: 4, ac: 17, hp: [206, 220], atk: 7, dpr: [63, 68], dc: 16 },
  { cr: "11", xp: 7200, pb: 4, ac: 17, hp: [221, 235], atk: 8, dpr: [69, 74], dc: 17 },
  { cr: "12", xp: 8400, pb: 4, ac: 17, hp: [236, 250], atk: 8, dpr: [75, 80], dc: 17 },
  { cr: "13", xp: 10000, pb: 5, ac: 18, hp: [251, 265], atk: 8, dpr: [81, 86], dc: 18 },
  { cr: "14", xp: 11500, pb: 5, ac: 18, hp: [266, 280], atk: 8, dpr: [87, 92], dc: 18 },
  { cr: "15", xp: 13000, pb: 5, ac: 18, hp: [281, 295], atk: 8, dpr: [93, 98], dc: 18 },
  { cr: "16", xp: 15000, pb: 5, ac: 18, hp: [296, 310], atk: 9, dpr: [99, 104], dc: 18 },
  { cr: "17", xp: 18000, pb: 6, ac: 19, hp: [311, 325], atk: 10, dpr: [105, 110], dc: 19 },
  { cr: "18", xp: 20000, pb: 6, ac: 19, hp: [326, 340], atk: 10, dpr: [111, 116], dc: 19 },
  { cr: "19", xp: 22000, pb: 6, ac: 19, hp: [341, 355], atk: 10, dpr: [117, 122], dc: 19 },
  { cr: "20", xp: 25000, pb: 6, ac: 19, hp: [356, 400], atk: 10, dpr: [123, 140], dc: 19 },
  { cr: "21", xp: 33000, pb: 7, ac: 19, hp: [401, 445], atk: 11, dpr: [141, 158], dc: 20 },
  { cr: "22", xp: 41000, pb: 7, ac: 19, hp: [446, 490], atk: 11, dpr: [159, 176], dc: 20 },
  { cr: "23", xp: 50000, pb: 7, ac: 19, hp: [491, 535], atk: 11, dpr: [177, 194], dc: 20 },
  { cr: "24", xp: 62000, pb: 7, ac: 19, hp: [536, 580], atk: 12, dpr: [195, 212], dc: 21 },
  { cr: "25", xp: 75000, pb: 8, ac: 19, hp: [581, 625], atk: 12, dpr: [213, 230], dc: 21 },
  { cr: "26", xp: 90000, pb: 8, ac: 19, hp: [626, 670], atk: 12, dpr: [231, 248], dc: 21 },
  { cr: "27", xp: 105000, pb: 8, ac: 19, hp: [671, 715], atk: 13, dpr: [249, 266], dc: 22 },
  { cr: "28", xp: 120000, pb: 8, ac: 19, hp: [716, 760], atk: 13, dpr: [267, 284], dc: 22 },
  { cr: "29", xp: 135000, pb: 9, ac: 19, hp: [761, 805], atk: 13, dpr: [285, 302], dc: 22 },
  { cr: "30", xp: 155000, pb: 9, ac: 19, hp: [806, 850], atk: 14, dpr: [303, 320], dc: 23 },
];

export const CR_LIST = CR_TABLE.map((row) => row.cr);

// The size of a creature sets the die it rolls for hit points.
export const HIT_DIE_BY_SIZE = { Tiny: 4, Small: 6, Medium: 8, Large: 10, Huge: 12, Gargantuan: 20 };

// --- How far off is "off"? ------------------------------------------------------------
// Steps are rows of CR_TABLE (1/8 to 1/4 is one step, 4 to 5 is one step).
export const CR_STEPS_WARNING = 2; // this many steps from the chosen CR: amber
export const CR_STEPS_STRONG = 3; // this many or more: red
export const HALF_STEPS_TIP = 3; // defense or offense alone this far off: a tip about the lopsided build
export const AC_POINTS_PER_STEP = 2; // every 2 points of AC above or below the benchmark moves defense 1 step
export const ATTACK_POINTS_PER_STEP = 2; // same for attack bonus and save DC on offense
export const AC_WARNING_GAP = 4; // AC this far from the benchmark gets its own warning
export const ATTACK_WARNING_GAP = 4; // attack bonus or save DC this far off gets a warning

// --- Resistances make a creature tougher than its hit points say -------------------------
// With 3 or more damage resistances or immunities, hit points count extra.
// Low-level parties often can't get around them, so they matter most at low CR.
export const MANY_RESISTANCES = 3;
// [highest CR index this applies to, multiplier for resistances, multiplier for immunities]
export const RESISTANCE_MULTIPLIERS = [
  [7, 2, 2], // CR 4 or lower
  [13, 1.5, 2], // CR 5 to 10
  [19, 1.25, 1.5], // CR 11 to 16
  [Infinity, 1, 1.25], // CR 17 and up
];

// Proficiency in several saving throws makes a creature harder to pin down.
// [number of proficient saves, effective AC bonus]
export const SAVE_PROFICIENCY_AC = [[5, 4], [3, 2]];

// A once-in-a-while power (like a breath weapon) is used about once in a 3-round fight.
export const FIGHT_ROUNDS = 3;
