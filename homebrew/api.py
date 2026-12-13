"""The bridge between the web page (JavaScript) and the Python rules engine.

The page runs Python inside the browser with Pyodide. JavaScript calls the
functions in this file, passing JSON text in and getting JSON text back.
JSON is a plain-text format both languages understand, which keeps the
hand-off simple.

Think of it this way: Python is the brain (rules, checks, wording) and
JavaScript is the hands (showing pages, saving to the device, downloads).
"""

import json

from homebrew import render, statblock
from homebrew.balance import settings as S
from homebrew.balance.checker import check_item
from homebrew.balance.findings import Severity
from homebrew.forms import SPELL_ROWS, form_to_fields, item_from_form, item_from_starter
from homebrew.glossary import GLOSSARY
from homebrew.models import ABILITIES, MASTERY_OPTIONS, Category, Edition, Item, Rarity, Recharge, UsesLimit
from homebrew.starters import STARTERS


def _item(item_json: str) -> Item:
    return Item.from_dict(json.loads(item_json))


def meta() -> str:
    """Everything the page needs to draw the form: choice lists, templates, glossary."""
    return json.dumps(
        {
            "editions": [e.value for e in Edition],
            "categories": [c.value for c in Category],
            "rarities": [r.value for r in Rarity],
            "recharges": [r.value for r in Recharge],
            "uses_limits": [u.value for u in UsesLimit],
            "masteries": MASTERY_OPTIONS,
            "abilities": ABILITIES,
            "spell_rows": SPELL_ROWS,
            "glossary": GLOSSARY,
            # Power-score bands for the "How it works" page: (lowest score, rarity, level)
            "bands": [[low, r.value, S.SUGGESTED_LEVEL[r]] for low, r in S.RARITY_BANDS],
            "starters": [
                {"key": key, "label": s["label"], "blurb": s["blurb"], "icon": s["icon"]}
                for key, s in STARTERS.items()
            ],
        }
    )


def starter(key: str, edition: str = "2024") -> str:
    """A new item filled in from a starter template (or blank)."""
    if key in STARTERS:
        fields = {**STARTERS[key]["fields"], "edition": edition}
        if edition == "2014":
            fields.pop("weapon_mastery", None)  # Weapon Mastery is 2024-only
        item = item_from_starter(fields)
    else:
        item = item_from_form({"edition": edition, "rarity": "Uncommon"})
    return json.dumps(item.to_dict())


def clean(form_json: str) -> str:
    """Turn raw form values into a tidy item (numbers as numbers, ranges fixed)."""
    return json.dumps(Item(**form_to_fields(json.loads(form_json))).to_dict())


def preview(form_json: str) -> str:
    """Called as you type: the live panel HTML plus the verdict for the phone bar."""
    item = item_from_form(json.loads(form_json))
    check = check_item(item)
    return json.dumps(
        {
            "html": render.live_panel_html(item, check),
            "verdict": check.verdict,
            "verdict_text": check.verdict_text,
        }
    )


def summaries(items_json: str) -> str:
    """Verdict and subtitle for each saved item, for the home page list."""
    out = []
    for data in json.loads(items_json):
        item = Item.from_dict(data)
        check = check_item(item)
        rarity = item.rarity.value if item.rarity != Rarity.NONE else "mundane"
        out.append(
            {
                "id": item.id,
                "name": item.display_name,
                "subtitle": f"{item.category.value} · {rarity} · {item.edition.value} rules",
                "rarity_class": render.rarity_class(item.rarity),
                "verdict": check.verdict,
                "verdict_text": check.verdict_text,
            }
        )
    return json.dumps(out)


def export(item_json: str, fmt: str) -> str:
    """Export text for an item, or the errors that block it.

    Warnings never block. Only errors do, because the stat block can't be built.
    """
    item = _item(item_json)
    check = check_item(item)
    if check.has_errors:
        errors = [f for f in check.findings if f.severity == Severity.ERROR]
        return json.dumps({"ok": False, "html": render.findings_html(errors)})
    slug = "".join(c if c.isalnum() else "-" for c in item.display_name.lower()).strip("-") or "item"
    if fmt == "md":
        text, ext = statblock.to_markdown(item), "md"
    elif fmt == "json":
        data = item.to_dict()
        data.pop("id", None)
        text, ext = json.dumps(data, indent=2), "json"
    else:
        text, ext = statblock.to_text(item), "txt"
    return json.dumps({"ok": True, "text": text, "filename": f"{slug}.{ext}"})
