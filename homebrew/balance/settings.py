"""Every number the balance checker uses lives here.

Keeping them in one file means you can tune the checker after playtesting
without hunting through the code. Change a number, run `pytest`, and see what
moves.

These values are a first guess based on the official rarity guidelines
(SRD 5.1 and SRD 5.2.1). They are approximate on purpose.
"""

from homebrew.models import Rarity

# --- Power score: what each mechanic is worth --------------------------------
# One "point" is roughly one step of rarity (Uncommon = 1, Rare = 2, ...).

POINTS_PER_ATTACK_BONUS = 1.0  # a +1 weapon is Uncommon
POINTS_PER_AC_BONUS = 1.5  # a +1 armor is Rare, so AC is worth more
POINTS_PER_SAVE_BONUS = 1.0
POINTS_PER_SPELL_BONUS = 1.0
POINTS_PER_AVERAGE_EXTRA_DAMAGE = 0.3  # 2d6 (7 on average) is about 2 points
POINTS_PER_RESISTANCE = 1.75

# Setting an ability score to a fixed number (like Gauntlets that make
# Strength 19). The higher the score, the more it's worth.
POINTS_FOR_ABILITY_SCORE = {19: 1.0, 21: 2.0, 23: 2.5, 25: 3.0, 27: 3.5, 29: 4.0}

# What the strongest spell an item can cast is worth, by spell level.
POINTS_FOR_SPELL_LEVEL = {
    0: 0.25,
    1: 0.5,
    2: 1.0,
    3: 1.25,
    4: 1.75,
    5: 2.25,
    6: 2.75,
    7: 3.0,
    8: 3.25,
    9: 4.0,
}
POINTS_PER_EXTRA_SPELL = 0.25  # each spell after the strongest one
UNLIMITED_SPELL_MULTIPLIER = 1.5  # a spell with no charges and no rest limit

# --- Limits make an item weaker, so they take points away --------------------
DISCOUNT_ATTUNEMENT = 0.25
DISCOUNT_CLASS_RESTRICTION = 0.25
DISCOUNT_CURSE = 0.5

# --- Rarity bands -------------------------------------------------------------
# A score lands in a band. The band's name is the rarity the score suggests.
# Each entry is (lowest score, rarity). Read top to bottom: the last one whose
# lowest score you reach wins.
RARITY_BANDS = [
    (0.0, Rarity.COMMON),
    (0.5, Rarity.UNCOMMON),
    (1.5, Rarity.RARE),
    (2.5, Rarity.VERY_RARE),
    (3.5, Rarity.LEGENDARY),
]

# The order of rarities, so we can say "two steps too low".
RARITY_ORDER = [
    Rarity.COMMON,
    Rarity.UNCOMMON,
    Rarity.RARE,
    Rarity.VERY_RARE,
    Rarity.LEGENDARY,
    Rarity.ARTIFACT,
]

# --- Rarity guidelines (from the outline's baseline table) --------------------
# Highest +X bonus that fits each rarity before we warn.
MAX_BONUS_FOR_RARITY = {
    Rarity.COMMON: 0,
    Rarity.UNCOMMON: 1,
    Rarity.RARE: 2,
    Rarity.VERY_RARE: 3,
    Rarity.LEGENDARY: 3,
    Rarity.ARTIFACT: 3,
}

# Highest spell level that fits each rarity before we warn.
MAX_SPELL_LEVEL_FOR_RARITY = {
    Rarity.COMMON: 1,
    Rarity.UNCOMMON: 3,
    Rarity.RARE: 5,
    Rarity.VERY_RARE: 8,
    Rarity.LEGENDARY: 9,
    Rarity.ARTIFACT: 9,
}

# Suggested character level for each rarity (shown as a hint).
SUGGESTED_LEVEL = {
    Rarity.COMMON: "1+",
    Rarity.UNCOMMON: "1+",
    Rarity.RARE: "5+",
    Rarity.VERY_RARE: "11+",
    Rarity.LEGENDARY: "17+",
    Rarity.ARTIFACT: "a story item",
}

# --- Prices --------------------------------------------------------------------
# 2024 rules give one value per rarity. 2014 rules give a range.
PRICE_2024 = {
    Rarity.COMMON: (100, 100),
    Rarity.UNCOMMON: (400, 400),
    Rarity.RARE: (4_000, 4_000),
    Rarity.VERY_RARE: (40_000, 40_000),
    Rarity.LEGENDARY: (200_000, 200_000),
}
PRICE_2014 = {
    Rarity.COMMON: (50, 100),
    Rarity.UNCOMMON: (101, 500),
    Rarity.RARE: (501, 5_000),
    Rarity.VERY_RARE: (5_001, 50_000),
    Rarity.LEGENDARY: (50_001, 500_000),
}

# Saving throw DCs outside this range look odd for an item.
SAVE_DC_MIN = 10
SAVE_DC_MAX = 19
