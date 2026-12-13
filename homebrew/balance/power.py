"""The power score: add up what an item does, subtract its limits.

The total lands in a rarity band (see settings.RARITY_BANDS). If the band
doesn't match the rarity the DM picked, the checker warns.
"""

import re
from dataclasses import dataclass, field

from homebrew.balance import settings as S
from homebrew.models import Item, Rarity, UsesLimit

_DICE = re.compile(r"(\d*)\s*d\s*(\d+)", re.IGNORECASE)
_FLAT = re.compile(r"(?<![d\d])\s*[+]\s*(\d+)(?!\s*d)", re.IGNORECASE)


def average_damage(dice: str) -> float:
    """Average of a dice expression. "2d6" -> 7.0, "1d8 + 2" -> 6.5."""
    total = 0.0
    for count, sides in _DICE.findall(dice or ""):
        n = int(count) if count else 1
        total += n * (int(sides) + 1) / 2
    for flat in _FLAT.findall(dice or ""):
        total += int(flat)
    return total


def ability_points(score: int | None) -> float:
    """Points for setting an ability score to a fixed value."""
    if not score:
        return 0.0
    points = 0.0
    for threshold, value in sorted(S.POINTS_FOR_ABILITY_SCORE.items()):
        if score >= threshold:
            points = value
    return points


@dataclass
class PowerScore:
    total: float
    suggested_rarity: Rarity
    # A list of (reason, points) so the page can show where the score came from.
    breakdown: list[tuple[str, float]] = field(default_factory=list)


def rarity_for_score(score: float) -> Rarity:
    suggested = Rarity.COMMON
    for lowest, rarity in S.RARITY_BANDS:
        if score >= lowest:
            suggested = rarity
    return suggested


def score_item(item: Item) -> PowerScore:
    parts: list[tuple[str, float]] = []

    def add(reason: str, points: float) -> None:
        if points:
            parts.append((reason, round(points, 2)))

    add(f"+{item.attack_bonus} to attack and damage", item.attack_bonus * S.POINTS_PER_ATTACK_BONUS)
    add(f"+{item.ac_bonus} to AC", item.ac_bonus * S.POINTS_PER_AC_BONUS)
    add(f"+{item.save_bonus} to saving throws", item.save_bonus * S.POINTS_PER_SAVE_BONUS)
    add(f"+{item.spell_bonus} to spell attacks and DCs", item.spell_bonus * S.POINTS_PER_SPELL_BONUS)

    avg = average_damage(item.extra_damage_dice)
    add(f"Extra damage ({item.extra_damage_dice.strip()}, about {avg:g} on average)", avg * S.POINTS_PER_AVERAGE_EXTRA_DAMAGE)

    for res in item.resistance_list:
        add(f"Resistance to {res}", S.POINTS_PER_RESISTANCE)

    if item.ability_name and item.ability_set_to:
        add(f"{item.ability_name} becomes {item.ability_set_to}", ability_points(item.ability_set_to))

    spells = item.spell_list
    if spells:
        strongest = max(spells, key=lambda s: s.level)
        level = max(0, min(9, strongest.level))
        spell_points = S.POINTS_FOR_SPELL_LEVEL[level]
        no_charges = all(s.charge_cost == 0 for s in spells)
        if no_charges and item.uses_limit == UsesLimit.UNLIMITED and not item.is_consumable:
            spell_points *= S.UNLIMITED_SPELL_MULTIPLIER
            add(f"Casts {strongest.name} with no limit", spell_points)
        else:
            add(f"Casts {strongest.name} (level {level})", spell_points)
        add(f"{len(spells) - 1} more spell(s)", (len(spells) - 1) * S.POINTS_PER_EXTRA_SPELL)

    subtotal = sum(p for _, p in parts)
    if subtotal > 0:
        if item.requires_attunement:
            add("Requires attunement", -S.DISCOUNT_ATTUNEMENT)
            if item.attunement_by.strip():
                add("Only some characters can attune", -S.DISCOUNT_CLASS_RESTRICTION)
        if item.is_cursed:
            add("Cursed", -S.DISCOUNT_CURSE)

    total = max(0.0, round(sum(p for _, p in parts), 2))
    return PowerScore(total=total, suggested_rarity=rarity_for_score(total), breakdown=parts)
