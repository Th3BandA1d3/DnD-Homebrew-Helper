"""Turning what the browser sends into an Item, and back again.

An HTML form sends everything as text, like attack_bonus="2". These helpers
convert each field to the right type and quietly fix values that are out of
range, so a typo never crashes the app.
"""

from typing import Any, Mapping

from homebrew.models import Category, Edition, Item, Rarity, Recharge, UsesLimit

SPELL_ROWS = 3  # how many spell rows the form shows


def _int(value: Any, default: int = 0, low: int | None = None, high: int | None = None) -> int:
    try:
        number = int(float(str(value).strip()))
    except (TypeError, ValueError):
        return default
    if low is not None:
        number = max(low, number)
    if high is not None:
        number = min(high, number)
    return number


def _optional_int(value: Any) -> int | None:
    if value is None or str(value).strip() == "":
        return None
    return _int(value)


def _optional_float(value: Any) -> float | None:
    try:
        return float(str(value).strip()) if str(value).strip() else None
    except (TypeError, ValueError):
        return None


def _choice(enum_class, value: Any, default):
    try:
        return enum_class(value)
    except ValueError:
        return default


def _text(form: Mapping, key: str, limit: int = 4000) -> str:
    return str(form.get(key, "") or "")[:limit]


def form_to_fields(form: Mapping) -> dict:
    """Read the submitted form into a plain dictionary of item fields."""
    spells = []
    for i in range(SPELL_ROWS):
        name = _text(form, f"spell_name_{i}", 60).strip()
        if name:
            spells.append(
                {
                    "name": name,
                    "level": _int(form.get(f"spell_level_{i}"), 0, 0, 9),
                    "charge_cost": _int(form.get(f"spell_cost_{i}"), 0, 0, 50),
                    "save_dc": _optional_int(form.get(f"spell_dc_{i}")),
                }
            )
    edition = _choice(Edition, form.get("edition"), Edition.E2024)
    # The mastery field is hidden in 2014 mode, so ignore whatever it holds.
    mastery = _text(form, "weapon_mastery", 20) if edition == Edition.E2024 else ""
    return {
        "name": _text(form, "name", 60),
        "edition": edition,
        "category": _choice(Category, form.get("category"), Category.WONDROUS),
        "base_item": _text(form, "base_item", 60),
        "rarity": _choice(Rarity, form.get("rarity"), Rarity.UNCOMMON),
        "requires_attunement": "requires_attunement" in form,
        "attunement_by": _text(form, "attunement_by", 60),
        "is_consumable": "is_consumable" in form,
        "is_cursed": "is_cursed" in form,
        "description": _text(form, "description"),
        "flavor_text": _text(form, "flavor_text"),
        "curse_text": _text(form, "curse_text"),
        "weight_lb": _optional_float(form.get("weight_lb")),
        "price_gp": _optional_int(form.get("price_gp")),
        "source_note": _text(form, "source_note", 120),
        "attack_bonus": _int(form.get("attack_bonus"), 0, 0, 3),
        "ac_bonus": _int(form.get("ac_bonus"), 0, 0, 3),
        "save_bonus": _int(form.get("save_bonus"), 0, 0, 3),
        "spell_bonus": _int(form.get("spell_bonus"), 0, 0, 3),
        "extra_damage_dice": _text(form, "extra_damage_dice", 30),
        "extra_damage_type": _text(form, "extra_damage_type", 30),
        "resistances": _text(form, "resistances", 120),
        "ability_name": _text(form, "ability_name", 20),
        "ability_set_to": _optional_int(form.get("ability_set_to")),
        "charges": _int(form.get("charges"), 0, 0, 50),
        "recharge": _choice(Recharge, form.get("recharge"), Recharge.NONE),
        "recharge_amount": _text(form, "recharge_amount", 30),
        "uses_limit": _choice(UsesLimit, form.get("uses_limit"), UsesLimit.UNLIMITED),
        "weapon_mastery": mastery,
        "spells": spells,
    }


def item_from_form(form: Mapping) -> Item:
    return Item(**form_to_fields(form))


def spell_rows(item: Item) -> list[dict]:
    """Always hand the form exactly SPELL_ROWS rows, filling blanks as needed."""
    rows = list(item.spells or [])[:SPELL_ROWS]
    while len(rows) < SPELL_ROWS:
        rows.append({"name": "", "level": 0, "charge_cost": 0, "save_dc": None})
    return rows


def item_from_starter(fields: dict) -> Item:
    """Build an Item from a starter template by pretending it was a form."""
    form: dict = {}
    for key, value in fields.items():
        if key == "spells":
            for i, spell in enumerate(value[:SPELL_ROWS]):
                form[f"spell_name_{i}"] = spell.get("name", "")
                form[f"spell_level_{i}"] = spell.get("level", 0)
                form[f"spell_cost_{i}"] = spell.get("charge_cost", 0)
                form[f"spell_dc_{i}"] = spell.get("save_dc") or ""
        elif value is True:
            form[key] = "on"  # a ticked checkbox
        elif value is not False:
            form[key] = value
    return item_from_form(form)
