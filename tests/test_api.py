"""Tests for the bridge the web page calls (homebrew/api.py).

These check the same things the old server tests did, without a browser:
the page gets valid JSON back, previews show checks, and errors block export.
"""

import json

import pytest

from homebrew import api


def call(fn, *args):
    return json.loads(fn(*[json.dumps(a) if not isinstance(a, str) else a for a in args]))


def test_meta_lists_choices_and_templates():
    meta = json.loads(api.meta())
    assert "Very Rare" in meta["rarities"]
    assert {s["key"] for s in meta["starters"]} >= {"weapon", "wand", "gear"}
    assert "Attunement" in meta["glossary"]


@pytest.mark.parametrize("key", ["", "weapon", "armor", "potion", "wand", "wondrous", "gear"])
@pytest.mark.parametrize("edition", ["2014", "2024"])
def test_every_starter_previews_green(key, edition):
    item = json.loads(api.starter(key, edition))
    assert item["edition"] == edition
    if edition == "2014":
        assert item["weapon_mastery"] == ""
    # The page sends form values; a cleaned item is a valid form too.
    form = {k: v for k, v in item.items() if v not in (None, False) and k != "spells"}
    for i, spell in enumerate(item["spells"]):
        form.update({f"spell_name_{i}": spell["name"], f"spell_level_{i}": spell["level"],
                     f"spell_cost_{i}": spell["charge_cost"], f"spell_dc_{i}": spell["save_dc"] or ""})
    result = json.loads(api.preview(json.dumps(form)))
    assert result["verdict"] == "green" or key == "", result["verdict_text"]


def test_preview_flags_a_strong_weapon():
    result = json.loads(api.preview(json.dumps(
        {"name": "Big Stick", "category": "Weapon", "rarity": "Uncommon", "attack_bonus": "3"})))
    assert result["verdict"] == "red"
    assert "Big Stick" in result["html"] and "Likely unbalanced" in result["html"]


def test_preview_escapes_html():
    result = json.loads(api.preview(json.dumps({"name": "<script>x</script>", "rarity": "Common"})))
    assert "<script>" not in result["html"]


def test_clean_fixes_bad_numbers():
    item = json.loads(api.clean(json.dumps(
        {"attack_bonus": "lots", "charges": "-4", "spell_name_0": "Light", "spell_level_0": "99",
         "rarity": "nonsense"})))
    assert item["attack_bonus"] == 0 and item["charges"] == 0
    assert item["spells"][0]["level"] == 9 and item["rarity"] == "Uncommon"


def test_errors_block_export_but_warnings_do_not():
    nameless = api.clean(json.dumps({"name": "", "rarity": "Rare"}))
    blocked = json.loads(api.export(nameless, "md"))
    assert blocked["ok"] is False and "Your item needs a name" in blocked["html"]

    strong = api.clean(json.dumps({"name": "Too Strong", "category": "Weapon", "rarity": "Common",
                                   "attack_bonus": "3"}))
    out = json.loads(api.export(strong, "md"))
    assert out["ok"] and out["filename"] == "too-strong.md" and out["text"].startswith("### Too Strong")


def test_export_formats():
    ring = api.clean(json.dumps({"name": "Ring of Cinders", "category": "Ring", "rarity": "Rare",
                                 "resistances": "fire", "requires_attunement": "on"}))
    assert json.loads(json.loads(api.export(ring, "json"))["text"])["rarity"] == "Rare"
    assert json.loads(api.export(ring, "txt"))["text"].startswith("RING OF CINDERS")


def test_summaries_for_home_list():
    a = json.loads(api.clean(json.dumps({"name": "A", "category": "Weapon", "rarity": "Uncommon",
                                         "attack_bonus": "1"})))
    a["id"] = "abc"
    out = json.loads(api.summaries(json.dumps([a])))
    assert out == [{"id": "abc", "name": "A", "subtitle": "Weapon · Uncommon · 2024 rules",
                    "rarity_class": "rarity-uncommon", "verdict": "green", "verdict_text": "Looks balanced"}]
