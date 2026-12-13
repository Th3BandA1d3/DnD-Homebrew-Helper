"""Tests for stat-block formatting and export."""

from homebrew import statblock
from homebrew.models import Category, Edition, Item, Rarity, Recharge


def make(**fields) -> Item:
    base = dict(name="Emberheart Blade", category=Category.WEAPON, base_item="Longsword",
                rarity=Rarity.RARE, edition=Edition.E2024)
    base.update(fields)
    return Item(**base)


def test_type_line_2024_capitalizes():
    item = make(requires_attunement=True, attunement_by="a Paladin")
    assert statblock.type_line(item) == "Weapon (Longsword), Rare (Requires Attunement by a Paladin)"


def test_type_line_2014_lowercases():
    item = make(edition=Edition.E2014, requires_attunement=True, attunement_by="by a Paladin")
    assert statblock.type_line(item) == "Weapon (longsword), rare (requires attunement by a paladin)"


def test_mundane_type_line_has_no_rarity():
    item = make(category=Category.MUNDANE, rarity=Rarity.NONE, base_item="")
    assert statblock.type_line(item) == "Mundane Gear"


def test_bonus_sentence_is_written_for_you():
    text = statblock.to_text(make(attack_bonus=2))
    assert "You have a +2 bonus to attack and damage rolls made with this magic weapon." in text


def test_2024_uses_magic_action_and_2014_uses_an_action():
    spells = [{"name": "Fireball", "level": 3, "charge_cost": 3}]
    assert "take a Magic action" in statblock.to_text(make(spells=spells))
    assert "use an action" in statblock.to_text(make(spells=spells, edition=Edition.E2014))


def test_charges_paragraph():
    item = make(charges=7, recharge=Recharge.DAWN, recharge_amount="1d6 + 1")
    assert "This item has 7 charges. It regains 1d6 + 1 expended charges daily at dawn." in statblock.to_text(item)


def test_bold_titles_in_description():
    item = make(description="**Flame Burst.** Fire comes out.\n\nSecond paragraph.")
    parts = statblock.build_parts(item)
    assert parts[0].title == "Flame Burst." and parts[0].text == "Fire comes out."
    assert parts[1].text == "Second paragraph."


def test_html_is_escaped():
    """Nobody can sneak a <script> into the preview through the description."""
    item = make(description="<script>alert(1)</script>")
    html = str(statblock.to_html_parts(item)[0]["text"])
    assert "<script>" not in html and "&lt;script&gt;" in html


def test_markdown_export():
    md = statblock.to_markdown(make(attack_bonus=1, flavor_text="Warm steel."))
    assert md.startswith("### Emberheart Blade\n*Weapon (Longsword), Rare*")
    assert "> *Warm steel.*" in md


def test_price_hint_by_edition():
    assert statblock.price_hint(make()) == "4,000 gp"
    assert statblock.price_hint(make(edition=Edition.E2014)) == "501 to 5,000 gp"
    assert statblock.price_hint(make(is_consumable=True)) == "2,000 gp"
