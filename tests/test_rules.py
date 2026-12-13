"""Tests for the balance checker.

Each test builds a small item, runs the checker, and asserts what it should
(or shouldn't) say. Run them all with:   pytest
"""

import pytest

from homebrew.balance.checker import check_item
from homebrew.balance.findings import Severity
from homebrew.balance.power import average_damage, score_item
from homebrew.forms import item_from_starter
from homebrew.models import Category, Edition, Item, Rarity, Recharge, UsesLimit
from homebrew.starters import STARTERS


def make(**fields) -> Item:
    """A valid, boring item, with any fields you want changed."""
    base = dict(name="Test Item", category=Category.WONDROUS, rarity=Rarity.UNCOMMON, edition=Edition.E2024)
    base.update(fields)
    return Item(**base)


def titles(item: Item) -> list[str]:
    return [f.title for f in check_item(item).findings]


def severities(item: Item) -> set[Severity]:
    return {f.severity for f in check_item(item).findings}


# --- Power score -------------------------------------------------------------------


@pytest.mark.parametrize(
    "dice, expected",
    [("1d6", 3.5), ("2d6", 7.0), ("1d8 + 2", 6.5), ("2d6 + 1d4", 9.5), ("", 0.0), ("d4", 2.5)],
)
def test_average_damage(dice, expected):
    assert average_damage(dice) == expected


@pytest.mark.parametrize(
    "bonus, rarity",
    [(1, Rarity.UNCOMMON), (2, Rarity.RARE), (3, Rarity.VERY_RARE)],
)
def test_plain_weapon_bonus_matches_official_rarity(bonus, rarity):
    item = make(category=Category.WEAPON, attack_bonus=bonus, rarity=rarity)
    assert score_item(item).suggested_rarity == rarity


@pytest.mark.parametrize(
    "bonus, rarity",
    [(1, Rarity.RARE), (2, Rarity.VERY_RARE), (3, Rarity.LEGENDARY)],
)
def test_plain_armor_bonus_matches_official_rarity(bonus, rarity):
    item = make(category=Category.ARMOR, ac_bonus=bonus, rarity=rarity)
    assert score_item(item).suggested_rarity == rarity


def test_limits_lower_the_score():
    free = make(save_bonus=1, resistances="fire")
    limited = make(save_bonus=1, resistances="fire", requires_attunement=True, is_cursed=True)
    assert score_item(limited).total < score_item(free).total


# --- Errors --------------------------------------------------------------------------


def test_missing_name_is_an_error():
    result = check_item(make(name="  "))
    assert result.has_errors
    assert "Your item needs a name" in [f.title for f in result.findings]


def test_mundane_with_rarity_is_an_error():
    assert "Mundane gear can't have a rarity" in titles(make(category=Category.MUNDANE, rarity=Rarity.RARE))


def test_magic_item_without_rarity_is_an_error():
    assert "Magic items need a rarity" in titles(make(rarity=Rarity.NONE))


def test_mundane_with_bonus_is_an_error():
    item = make(category=Category.MUNDANE, rarity=Rarity.NONE, attack_bonus=1)
    assert "Mundane gear has magic powers" in titles(item)


# --- Strong warnings -------------------------------------------------------------------


def test_plus_three_at_uncommon_is_a_strong_warning():
    item = make(category=Category.WEAPON, attack_bonus=3)
    result = check_item(item)
    assert result.verdict == "red"
    assert any("+3 attack and damage bonus is high for Uncommon" == f.title for f in result.findings)


def test_plus_one_at_uncommon_is_fine():
    item = make(category=Category.WEAPON, attack_bonus=1)
    assert check_item(item).verdict == "green"


def test_spell_too_high_for_rarity():
    item = make(spells=[{"name": "Fireball", "level": 3, "charge_cost": 3}], charges=3, recharge=Recharge.DAWN,
                rarity=Rarity.COMMON)
    assert any("Fireball (level 3) is strong for Common" == t for t in titles(item))


def test_power_score_far_above_rarity_is_strong():
    item = make(rarity=Rarity.COMMON, save_bonus=2, resistances="fire", requires_attunement=True)
    assert Severity.STRONG in severities(item)


def test_underpowered_item_gets_only_a_tip():
    item = make(rarity=Rarity.LEGENDARY, category=Category.WEAPON, attack_bonus=1)
    found = [f for f in check_item(item).findings if f.title.startswith("Might be underpowered")]
    assert found and found[0].severity == Severity.TIP


# --- Warnings ---------------------------------------------------------------------------


def test_stacked_bonuses():
    item = make(rarity=Rarity.LEGENDARY, attack_bonus=1, ac_bonus=1, save_bonus=1, requires_attunement=True)
    assert "Stacks attack, AC, and saving throw bonuses" in titles(item)


def test_save_dc_out_of_range():
    item = make(spells=[{"name": "Hold Person", "level": 2, "charge_cost": 2, "save_dc": 25}],
                charges=5, recharge=Recharge.DAWN)
    assert "Save DC 25 for Hold Person looks unusual" in titles(item)


def test_saving_throw_without_dc():
    item = make(description="The target must make a Constitution saving throw or be Poisoned.")
    assert "A saving throw is missing its DC" in titles(item)


def test_saving_throw_with_dc_is_fine():
    item = make(description="The target must succeed on a DC 13 Constitution saving throw or be Poisoned.")
    assert "A saving throw is missing its DC" not in titles(item)


def test_unlimited_spells():
    item = make(spells=[{"name": "Misty Step", "level": 2}], rarity=Rarity.RARE)
    assert "Spells can be cast with no limit" in titles(item)


def test_once_per_rest_spell_is_not_unlimited():
    item = make(spells=[{"name": "Misty Step", "level": 2}], uses_limit=UsesLimit.LONG_REST)
    assert "Spells can be cast with no limit" not in titles(item)


def test_charges_without_recharge():
    item = make(charges=3, spells=[{"name": "Shield", "level": 1, "charge_cost": 1}])
    assert "Charges never come back" in titles(item)


def test_strong_spells_on_short_rest():
    item = make(rarity=Rarity.RARE, charges=3, recharge=Recharge.SHORT_REST,
                spells=[{"name": "Fireball", "level": 3, "charge_cost": 3}])
    assert "Strong spells come back on a short rest" in titles(item)


def test_rare_ring_without_attunement():
    item = make(category=Category.RING, rarity=Rarity.RARE, ac_bonus=1, save_bonus=1)
    assert "Strong always-on item with no attunement" in titles(item)


def test_plus_one_armor_does_not_need_attunement():
    item = make(category=Category.ARMOR, rarity=Rarity.RARE, ac_bonus=1)
    assert "Strong always-on item with no attunement" not in titles(item)


def test_curse_without_text():
    assert "Cursed, but the curse isn't described" in titles(make(is_cursed=True, save_bonus=1))


# --- Tips -----------------------------------------------------------------------------------


def test_2024_prefers_magic_action():
    item = make(description="You can use an action to glow.")
    assert 'Use "Magic action" in 2024 rules' in titles(item)


def test_2014_flags_magic_action():
    item = make(edition=Edition.E2014, description="You can take a Magic action to glow.")
    assert '"Magic action" is a 2024 term' in titles(item)


def test_2024_capitalized_terms():
    item = make(description="As a bonus action, you gain advantage until you finish a long rest.")
    finding = next(f for f in check_item(item).findings if f.title == "Capitalize 2024 game terms")
    assert "Bonus Action" in finding.fix and "Long Rest" in finding.fix


def test_vague_wording():
    item = make(description="It glows for a while and deals extra damage to nearby foes.")
    found = titles(item)
    assert 'Vague wording: "for a while"' in found
    assert 'Vague wording: "extra damage" with no dice' in found
    assert 'Vague wording: "nearby"' in found


def test_extra_damage_with_dice_is_not_vague():
    item = make(description="It deals extra damage equal to 1d6 fire.")
    assert 'Vague wording: "extra damage" with no dice' not in titles(item)


# --- Verdicts on the starter templates ---------------------------------------------------------


@pytest.mark.parametrize("key", list(STARTERS))
@pytest.mark.parametrize("edition", ["2014", "2024"])
def test_every_starter_template_looks_balanced(key, edition):
    """Templates are what beginners copy, so they must pass their own checker."""
    fields = {**STARTERS[key]["fields"], "edition": edition}
    if edition == "2014":
        fields.pop("weapon_mastery", None)
    result = check_item(item_from_starter(fields))
    assert result.verdict == "green", [f.title for f in result.findings]
