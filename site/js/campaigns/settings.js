// The numbers and word lists behind the campaign notebook.
//
// Like the item and creature settings files, everything you might want to tune
// lives here, so the rest of the code never has a "magic number" hidden in it.

// XP budget per character, from the "Combat Encounters" rules in SRD 5.2.1 (CC-BY 4.0).
// Row = the party's level. [Low, Moderate, High] = how much monster XP each character
// can face. Multiply by the number of characters to get the budget for one fight.
// We use this simple method for both editions, because it is the easiest for a new DM.
export const XP_BUDGET = {
  1: [50, 75, 100], 2: [100, 150, 200], 3: [150, 225, 400], 4: [250, 375, 500],
  5: [500, 750, 1100], 6: [600, 1000, 1400], 7: [750, 1300, 1700], 8: [1000, 1700, 2100],
  9: [1300, 2000, 2600], 10: [1600, 2300, 3100], 11: [1900, 2900, 4100], 12: [2200, 3700, 4700],
  13: [2600, 4200, 5400], 14: [2900, 4900, 6200], 15: [3300, 5400, 7800], 16: [3800, 6100, 9800],
  17: [4500, 7200, 11700], 18: [5000, 8700, 14200], 19: [5500, 10700, 17200], 20: [6400, 13200, 22000],
};

// How many monster rows a session's fight has, and how many treasure slots.
export const ENCOUNTER_ROWS = 4;
export const TREASURE_ROWS = 3;

// A fight's XP compared with the party's budget.
// "Trivial" is below Low; "Over the top" is more than this many times the High budget.
export const OVER_THE_TOP = 1.5;

export const TONES = ["Heroic", "Mystery", "Dark", "Lighthearted", "Horror", "Swashbuckling", "Political"];
