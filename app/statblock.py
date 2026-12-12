"""Turns an Item into a stat block: the formatted card players read.

The order of parts is fixed so every item reads the same way:
  1. Name
  2. Type line (category, base item, rarity, attunement)
  3. Rules text: sentences built from the mechanics fields, then the DM's own text
  4. Charges
  5. Curse
  6. Flavor text, last and quieter

The same list of parts is rendered three ways: HTML for the preview, Markdown,
and plain text for export.
"""

import re
from dataclasses import dataclass

from markupsafe import Markup, escape

from app.balance import settings as S
from app.models import Category, Edition, Item, Rarity, Recharge, UsesLimit


@dataclass
class Part:
    text: str
    title: str = ""  # a bold-italic lead-in, like "Flame Burst."
    kind: str = "rules"  # rules, curse, or flavor


# --- Small wording helpers ----------------------------------------------------


def _is_2024(item: Item) -> bool:
    return item.edition == Edition.E2024


def _term(item: Item, term: str) -> str:
    """2024 rules capitalize game terms; 2014 rules write them in lowercase."""
    return term if _is_2024(item) else term.lower()


def _carry_verb(item: Item) -> str:
    if item.category in (Category.ARMOR, Category.RING):
        return "wearing"
    if item.category in (Category.WEAPON, Category.WAND, Category.STAFF, Category.ROD):
        return "holding"
    return "wearing or carrying"


def _thing(item: Item) -> str:
    return {
        Category.WEAPON: "this magic weapon",
        Category.ARMOR: "this armor",
        Category.RING: "this ring",
        Category.WAND: "this wand",
        Category.STAFF: "this staff",
        Category.ROD: "this rod",
    }.get(item.category, "this item")


def _action_phrase(item: Item) -> str:
    return "take a Magic action" if _is_2024(item) else "use an action"


def type_line(item: Item) -> str:
    """For example: Weapon (Longsword), Rare (Requires Attunement by a Paladin)."""
    modern = _is_2024(item)
    category = item.category.value
    base = item.base_item.strip()
    if not modern:
        category = category[0] + category[1:].lower() if category != "Wondrous Item" else "Wondrous item"
        base = base.lower()
    line = f"{category} ({base})" if base else category

    if item.rarity != Rarity.NONE:
        rarity = item.rarity.value if modern else item.rarity.value.lower()
        line += f", {rarity}"
        if item.requires_attunement:
            attune = "Requires Attunement" if modern else "requires attunement"
            if item.attunement_by.strip():
                who = item.attunement_by.strip()
                if not who.lower().startswith("by "):
                    who = "by " + who
                attune += " " + (who if modern else who.lower())
            line += f" ({attune})"
    return line


# --- Building the parts ---------------------------------------------------------


def generated_parts(item: Item) -> list[Part]:
    """Sentences written for the DM from the mechanics fields."""
    parts: list[Part] = []
    verb = _carry_verb(item)

    if item.attack_bonus:
        if item.category == Category.WEAPON:
            parts.append(Part(f"You have a +{item.attack_bonus} bonus to attack and damage rolls made with {_thing(item)}."))
        else:
            parts.append(Part(f"While {verb} {_thing(item)}, you have a +{item.attack_bonus} bonus to attack and damage rolls."))
    if item.ac_bonus:
        ac = "Armor Class" if _is_2024(item) else "AC"
        parts.append(Part(f"You have a +{item.ac_bonus} bonus to {ac} while {verb} {_thing(item)}."))
    if item.save_bonus:
        parts.append(Part(f"You have a +{item.save_bonus} bonus to {_term(item, 'Saving Throws')} while {verb} {_thing(item)}."))
    if item.spell_bonus:
        parts.append(
            Part(
                f"While {verb} {_thing(item)}, you gain a +{item.spell_bonus} bonus to spell attack rolls "
                "and to the saving throw DCs of your spells."
            )
        )
    if item.extra_damage_dice.strip():
        dmg_type = item.extra_damage_type.strip()
        dmg_type = (dmg_type.capitalize() if _is_2024(item) else dmg_type.lower()) if dmg_type else ""
        dmg = f"{item.extra_damage_dice.strip()} {dmg_type} damage".replace("  ", " ")
        if item.category == Category.WEAPON:
            parts.append(Part(f"When you hit with an attack using {_thing(item)}, the target takes an extra {dmg}."))
        else:
            parts.append(Part(f"While {verb} {_thing(item)}, your weapon attacks deal an extra {dmg} on a hit."))
    resistances = item.resistance_list
    if resistances:
        names = [r.capitalize() if _is_2024(item) else r.lower() for r in resistances]
        joined = names[0] if len(names) == 1 else ", ".join(names[:-1]) + " and " + names[-1]
        parts.append(Part(f"You have {_term(item, 'Resistance')} to {joined} damage while {verb} {_thing(item)}."))
    if item.ability_name and item.ability_set_to:
        a, n = item.ability_name, item.ability_set_to
        parts.append(
            Part(
                f"Your {a} score is {n} while {verb} {_thing(item)}. "
                f"It has no effect on you if your {a} is already {n} or higher."
            )
        )
    spells = item.spell_list
    if spells:
        entries = []
        for s in spells:
            details = []
            if s.level:
                details.append(f"level {s.level}")
            if s.charge_cost:
                details.append(f"{s.charge_cost} charge{'s' if s.charge_cost != 1 else ''}")
            if s.save_dc:
                details.append(f"save DC {s.save_dc}")
            label = s.name.strip()
            if details:
                label += f" ({', '.join(details)})"
            entries.append(label)
        if item.is_consumable:
            text = "When you use this item, it casts " + "; ".join(entries) + "."
        else:
            text = f"While {verb} {_thing(item)}, you can {_action_phrase(item)} to cast " + (
                entries[0] if len(entries) == 1 else "one of the following spells from it: " + "; ".join(entries)
            ) + "."
            if item.uses_limit != UsesLimit.UNLIMITED and not any(s.charge_cost for s in spells):
                rest = "Short Rest" if item.uses_limit == UsesLimit.SHORT_REST else "Long Rest"
                text += f" Once you use this property, it can't be used again until you finish a {_term(item, rest)}."
        parts.append(Part(text, title="Spells."))
    if item.weapon_mastery and _is_2024(item):
        parts.append(Part(f"This weapon has the {item.weapon_mastery} mastery property.", title="Mastery."))
    return parts


_TITLE = re.compile(r"^\*\*(.+?)\*\*\s*(.*)$", re.DOTALL)


def description_parts(text: str, kind: str = "rules") -> list[Part]:
    """Split the DM's text into paragraphs on blank lines.

    A paragraph that starts with **Name.** gets that name as a bold-italic title.
    """
    parts = []
    for block in re.split(r"\n\s*\n", text.strip()):
        block = " ".join(line.strip() for line in block.splitlines()).strip()
        if not block:
            continue
        match = _TITLE.match(block)
        if match:
            parts.append(Part(match.group(2), title=match.group(1), kind=kind))
        else:
            parts.append(Part(block, kind=kind))
    return parts


def charges_part(item: Item) -> Part | None:
    if item.charges <= 0:
        return None
    text = f"This item has {item.charges} charge{'s' if item.charges != 1 else ''}."
    amount = item.recharge_amount.strip() or "all"
    if item.recharge == Recharge.DAWN:
        text += f" It regains {amount} expended charges daily at dawn."
    elif item.recharge in (Recharge.SHORT_REST, Recharge.LONG_REST):
        rest = "Short Rest" if item.recharge == Recharge.SHORT_REST else "Long Rest"
        text += f" It regains {amount} expended charges when you finish a {_term(item, rest)}."
    return Part(text, title="Charges.")


def build_parts(item: Item) -> list[Part]:
    parts = generated_parts(item)
    parts += description_parts(item.description)
    charges = charges_part(item)
    if charges:
        parts.append(charges)
    if item.is_cursed and item.curse_text.strip():
        curse = description_parts(item.curse_text, kind="curse")
        if curse and not curse[0].title:
            curse[0].title = "Curse."
        parts += curse
    parts += description_parts(item.flavor_text, kind="flavor")
    return parts


def price_hint(item: Item) -> str:
    """A suggested price based on rarity and edition."""
    table = S.PRICE_2024 if _is_2024(item) else S.PRICE_2014
    if item.rarity not in table:
        return ""
    low, high = table[item.rarity]
    if item.is_consumable:
        low, high = low // 2, high // 2
    if low == high:
        return f"{low:,} gp"
    return f"{low:,} to {high:,} gp"


# --- Rendering ------------------------------------------------------------------


def _inline_html(text: str) -> Markup:
    """Escape the text (so nobody can inject HTML), then allow **bold** and *italic*."""
    safe = str(escape(text))
    safe = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", safe)
    safe = re.sub(r"\*(.+?)\*", r"<em>\1</em>", safe)
    return Markup(safe)


def to_html_parts(item: Item) -> list[dict]:
    """Ready-to-show paragraphs for the Jinja template."""
    return [
        {"title": _inline_html(p.title) if p.title else "", "text": _inline_html(p.text), "kind": p.kind}
        for p in build_parts(item)
    ]


def to_markdown(item: Item) -> str:
    lines = [f"### {item.display_name}", f"*{type_line(item)}*", ""]
    for p in build_parts(item):
        body = f"***{p.title}*** {p.text}" if p.title else p.text
        lines.append(f"> *{body}*" if p.kind == "flavor" else body)
        lines.append("")
    if item.source_note.strip():
        lines.append(f"<sub>{item.source_note.strip()}</sub>")
    return "\n".join(lines).strip() + "\n"


def _plain(text: str) -> str:
    return re.sub(r"\*+", "", text)


def to_text(item: Item) -> str:
    lines = [item.display_name.upper(), type_line(item), ""]
    for p in build_parts(item):
        body = f"{_plain(p.title)} {_plain(p.text)}" if p.title else _plain(p.text)
        lines.append(body)
        lines.append("")
    if item.source_note.strip():
        lines.append(f"-- {item.source_note.strip()}")
    return "\n".join(lines).strip() + "\n"
