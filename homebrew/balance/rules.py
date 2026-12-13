"""The balance and wording rules.

Each rule is a small, plain Python function. It looks at one item, checks for
ONE kind of problem, and returns a list of Findings (an empty list means "all
good"). Small rules are easy to read, easy to test, and easy to change.

To add a rule: write a function that takes an Item and returns list[Finding],
then add it to ALL_RULES at the bottom of this file.
"""

import re

from homebrew.balance import settings as S
from homebrew.balance.findings import Finding, Severity
from homebrew.balance.power import score_item
from homebrew.models import Category, Edition, Item, Rarity, Recharge, UsesLimit

Findings = list[Finding]


def _rarity_steps(a: Rarity, b: Rarity) -> int:
    """How many rarity steps b is above a (negative if below)."""
    return S.RARITY_ORDER.index(b) - S.RARITY_ORDER.index(a)


# --- Errors: the item can't be formatted -------------------------------------


def rule_needs_name(item: Item) -> Findings:
    if not item.name.strip():
        return [
            Finding(
                Severity.ERROR,
                "Your item needs a name",
                "A stat block starts with the item's name, so it can't be exported without one.",
                "Type a name at the top of the form.",
            )
        ]
    return []


def rule_rarity_matches_category(item: Item) -> Findings:
    if item.is_mundane and item.rarity != Rarity.NONE:
        return [
            Finding(
                Severity.ERROR,
                "Mundane gear can't have a rarity",
                "Rarity measures magic. Ordinary gear like rope or a plain sword has none.",
                "Set Rarity to \"none\", or pick a magic category such as Wondrous Item.",
            )
        ]
    if not item.is_mundane and item.rarity == Rarity.NONE:
        return [
            Finding(
                Severity.ERROR,
                "Magic items need a rarity",
                "Rarity tells you which character levels the item is meant for and what it's worth.",
                "Pick a rarity. Not sure? Start with Uncommon; the power score below will guide you.",
            )
        ]
    return []


def rule_mundane_has_no_magic(item: Item) -> Findings:
    if not item.is_mundane:
        return []
    magic = any(
        [item.attack_bonus, item.ac_bonus, item.save_bonus, item.spell_bonus,
         item.extra_damage_dice.strip(), item.resistance_list, item.spell_list, item.charges]
    )
    if magic:
        return [
            Finding(
                Severity.ERROR,
                "Mundane gear has magic powers",
                "Bonuses, spells, charges, and resistances make an item magical.",
                "Change the category to a magic one (for example Weapon or Wondrous Item), or clear the magic fields.",
            )
        ]
    return []


# --- Strong warnings: very likely unbalanced ----------------------------------


def rule_bonus_fits_rarity(item: Item) -> Findings:
    if item.rarity not in S.MAX_BONUS_FOR_RARITY:
        return []
    allowed = S.MAX_BONUS_FOR_RARITY[item.rarity]
    found = []
    for label, value in [
        ("attack and damage", item.attack_bonus),
        ("AC", item.ac_bonus),
        ("saving throw", item.save_bonus),
        ("spell attack and save DC", item.spell_bonus),
    ]:
        if value > allowed:
            fitting = next(r for r, top in S.MAX_BONUS_FOR_RARITY.items() if top >= value)
            found.append(
                Finding(
                    Severity.STRONG,
                    f"+{value} {label} bonus is high for {item.rarity.value}",
                    f"{item.rarity.value} items usually top out at +{allowed}. A bigger bonus makes "
                    f"hits (or misses) much more reliable for characters of level {S.SUGGESTED_LEVEL[item.rarity]}.",
                    f"Drop the bonus to +{allowed}, or raise the rarity to {fitting.value}.",
                )
            )
    return found


def rule_spell_level_fits_rarity(item: Item) -> Findings:
    spells = item.spell_list
    if not spells or item.rarity not in S.MAX_SPELL_LEVEL_FOR_RARITY:
        return []
    top = max(spells, key=lambda s: s.level)
    allowed = S.MAX_SPELL_LEVEL_FOR_RARITY[item.rarity]
    if top.level > allowed:
        fitting = next(r for r, lvl in S.MAX_SPELL_LEVEL_FOR_RARITY.items() if lvl >= top.level)
        return [
            Finding(
                Severity.STRONG,
                f"{top.name} (level {top.level}) is strong for {item.rarity.value}",
                f"{item.rarity.value} items usually cast spells up to level {allowed}. Higher-level spells "
                "can end encounters that low-level characters aren't meant to skip.",
                f"Pick a spell of level {allowed} or lower, or raise the rarity to {fitting.value}.",
            )
        ]
    return []


def rule_power_score_matches_rarity(item: Item) -> Findings:
    if item.is_mundane or item.rarity in (Rarity.NONE, Rarity.ARTIFACT):
        return []
    score = score_item(item)
    if score.total == 0:
        return []
    steps = _rarity_steps(item.rarity, score.suggested_rarity)
    if steps == 0:
        return []
    if steps > 0:
        severity = Severity.STRONG if steps >= 2 else Severity.WARNING
        return [
            Finding(
                severity,
                f"Plays more like a {score.suggested_rarity.value} item",
                f"Its power score is {score.total:g}, which lands in the {score.suggested_rarity.value} band. "
                f"It is {steps} rarity step{'s' if steps > 1 else ''} stronger than its label.",
                f"Raise the rarity to {score.suggested_rarity.value}, or trim a power, "
                "or add a limit such as charges, attunement, or once per long rest.",
            )
        ]
    return [
        Finding(
            Severity.TIP,
            f"Might be underpowered for {item.rarity.value}",
            f"Its power score is {score.total:g}, which fits {score.suggested_rarity.value}. "
            "Players may feel let down by a rare find that does little.",
            f"Lower the rarity to {score.suggested_rarity.value}, or give it one more interesting power.",
        )
    ]


# --- Warnings: possibly off, worth a look -------------------------------------


def rule_stacked_bonuses(item: Item) -> Findings:
    bonuses = [b for b in (item.attack_bonus, item.ac_bonus, item.save_bonus) if b > 0]
    if len(bonuses) >= 3:
        return [
            Finding(
                Severity.WARNING,
                "Stacks attack, AC, and saving throw bonuses",
                "Each bonus is fine alone, but together they make a character better at almost everything.",
                "Keep the one bonus that fits the item's theme and replace the others with a flavorful power.",
            )
        ]
    return []


def rule_save_dc_in_range(item: Item) -> Findings:
    found = []
    for spell in item.spell_list:
        if spell.save_dc is not None and not (S.SAVE_DC_MIN <= spell.save_dc <= S.SAVE_DC_MAX):
            found.append(
                Finding(
                    Severity.WARNING,
                    f"Save DC {spell.save_dc} for {spell.name} looks unusual",
                    f"Item save DCs normally sit between {S.SAVE_DC_MIN} and {S.SAVE_DC_MAX}. "
                    "Too low and nobody fails; too high and nobody succeeds.",
                    "Use 13 for Uncommon, 15 for Rare, 17 for Very Rare, or 18 to 19 for Legendary as a starting point.",
                )
            )
    text = item.description.lower()
    if "saving throw" in text and not re.search(r"\bdc\b", text):
        found.append(
            Finding(
                Severity.WARNING,
                "A saving throw is missing its DC",
                "Players and DMs need a number to roll against, or the effect can't be resolved at the table.",
                'Add a DC, like "must succeed on a DC 15 Constitution saving throw".',
            )
        )
    return found


def rule_unlimited_powers(item: Item) -> Findings:
    spells = [s for s in item.spell_list if s.level >= 1]
    if not spells or item.is_consumable:
        return []
    if all(s.charge_cost == 0 for s in spells) and item.uses_limit == UsesLimit.UNLIMITED:
        return [
            Finding(
                Severity.WARNING,
                "Spells can be cast with no limit",
                "A spell that can be cast every turn is far stronger than its level suggests.",
                "Give the item charges, or set \"How often\" to once per long rest.",
            )
        ]
    return []


def rule_charges_need_recharge(item: Item) -> Findings:
    found = []
    if item.charges > 0 and item.recharge == Recharge.NONE and not item.is_consumable:
        found.append(
            Finding(
                Severity.WARNING,
                "Charges never come back",
                "Without a recharge rule the item stops working forever once it's empty. "
                "That can be on purpose, but it's often forgotten.",
                'Pick a recharge such as "dawn" and an amount like "1d6 + 1", or say in the description that it crumbles to dust.',
            )
        )
    if item.charges > 0 and not item.spell_list and "charge" not in item.description.lower():
        found.append(
            Finding(
                Severity.TIP,
                "Charges with nothing to spend them on",
                "The item has charges, but no spell or description says what a charge does.",
                "Add a spell with a charge cost, or describe a power that uses charges.",
            )
        )
    strong = any(s.level >= 3 for s in item.spell_list)
    if item.recharge == Recharge.SHORT_REST and strong:
        found.append(
            Finding(
                Severity.WARNING,
                "Strong spells come back on a short rest",
                "Characters can take several short rests a day, so the item refills far more often than most.",
                "Recharge at dawn or on a long rest instead.",
            )
        )
    return found


def rule_attunement_for_strong_items(item: Item) -> Findings:
    if item.requires_attunement or item.is_consumable:
        return []
    if item.rarity not in (Rarity.RARE, Rarity.VERY_RARE, Rarity.LEGENDARY, Rarity.ARTIFACT):
        return []
    # Plain +X weapons and armor traditionally don't need attunement, so their
    # own bonus doesn't count here. AC on a ring or cloak does.
    ac_off_armor = item.ac_bonus and item.category != Category.ARMOR
    permanent = (
        ac_off_armor or item.save_bonus or item.spell_bonus or item.resistance_list or item.ability_set_to
    )
    if permanent:
        return [
            Finding(
                Severity.WARNING,
                "Strong always-on item with no attunement",
                "Attunement limits a character to three magic items. Without it, one character can "
                "carry a pile of these and stack them.",
                "Tick \"Requires attunement\".",
            )
        ]
    return []


# --- Tips: style and clarity --------------------------------------------------


_TERMS_2024 = ["Bonus Action", "Reaction", "Long Rest", "Short Rest", "Advantage", "Disadvantage",
               "Prone", "Frightened", "Charmed", "Poisoned", "Invisible", "Restrained", "Stunned"]


def rule_edition_wording(item: Item) -> Findings:
    text = f"{item.description}\n{item.curse_text}"
    lower = text.lower()
    found = []
    if item.edition == Edition.E2024:
        if re.search(r"\b(use an action|as an action|take an action to)\b", lower):
            found.append(
                Finding(
                    Severity.TIP,
                    "Use \"Magic action\" in 2024 rules",
                    "The 2024 rules name the action for using a magic item: the Magic action.",
                    'Write "you can take a Magic action to..." instead of "use an action".',
                )
            )
        lowercase_terms = [t for t in _TERMS_2024 if t.lower() in lower and t not in text]
        if lowercase_terms:
            shown = ", ".join(lowercase_terms[:4])
            found.append(
                Finding(
                    Severity.TIP,
                    "Capitalize 2024 game terms",
                    "The 2024 rules capitalize defined game terms so readers know they have a rules meaning.",
                    f"Capitalize: {shown}.",
                )
            )
        if item.weapon_mastery and item.category != Category.WEAPON:
            found.append(
                Finding(
                    Severity.TIP,
                    "Weapon Mastery on a non-weapon",
                    "Mastery properties only work on weapons.",
                    "Change the category to Weapon, or clear the mastery field.",
                )
            )
    else:
        if "magic action" in lower:
            found.append(
                Finding(
                    Severity.TIP,
                    "\"Magic action\" is a 2024 term",
                    "The 2014 rules just say you use an action.",
                    'Write "you can use an action to..." or switch the edition to 2024.',
                )
            )
        if item.weapon_mastery:
            found.append(
                Finding(
                    Severity.TIP,
                    "Weapon Mastery doesn't exist in 2014 rules",
                    "Mastery properties were added in the 2024 rules.",
                    "Clear the mastery field, or switch the edition to 2024.",
                )
            )
    return found


_VAGUE = [
    (r"\bfor a while\b", '"for a while"', "Give a duration, like \"for 1 minute\" or \"until the end of your next turn\"."),
    (r"\bsome damage\b", '"some damage"', "Give dice, like \"2d6 fire damage\"."),
    (r"\bextra damage\b(?![^.]*\d+d\d+)", '"extra damage" with no dice', "Give dice, like \"an extra 1d6 fire damage\"."),
    (r"\b(a few|several) times\b", '"a few times"', "Give a number of uses or charges."),
    (r"\bnearby\b", '"nearby"', "Give a distance, like \"within 30 feet\"."),
]


def rule_vague_wording(item: Item) -> Findings:
    found = []
    text = item.description.lower()
    for pattern, quote, fix in _VAGUE:
        if re.search(pattern, text):
            found.append(
                Finding(
                    Severity.TIP,
                    f"Vague wording: {quote}",
                    "Players and DMs read rules text literally. Vague words lead to arguments at the table.",
                    fix,
                )
            )
    return found


def rule_cursed_needs_text(item: Item) -> Findings:
    if item.is_cursed and not item.curse_text.strip():
        return [
            Finding(
                Severity.WARNING,
                "Cursed, but the curse isn't described",
                "The DM needs to know what the curse does and how to end it.",
                "Fill in the curse text, including how it can be lifted (for example, Remove Curse).",
            )
        ]
    return []


def rule_rules_text_exists(item: Item) -> Findings:
    if item.is_mundane:
        return []
    has_mechanics = score_item(item).total > 0 or item.charges
    if not item.description.strip() and not has_mechanics:
        return [
            Finding(
                Severity.TIP,
                "The item doesn't do anything yet",
                "A magic item needs at least one rules effect for the table to use.",
                "Add a bonus or a spell above, or describe a power in the rules text.",
            )
        ]
    return []


ALL_RULES = [
    rule_needs_name,
    rule_rarity_matches_category,
    rule_mundane_has_no_magic,
    rule_bonus_fits_rarity,
    rule_spell_level_fits_rarity,
    rule_power_score_matches_rarity,
    rule_stacked_bonuses,
    rule_save_dc_in_range,
    rule_unlimited_powers,
    rule_charges_need_recharge,
    rule_attunement_for_strong_items,
    rule_cursed_needs_text,
    rule_edition_wording,
    rule_vague_wording,
    rule_rules_text_exists,
]
