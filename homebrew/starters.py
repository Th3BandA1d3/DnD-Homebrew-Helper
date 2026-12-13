"""Starter templates, so a beginner never faces a blank form.

Each template is a dictionary of field values. Picking one fills in the form;
the DM then changes whatever they like. All names and text here are our own.
"""

STARTERS: dict[str, dict] = {
    "weapon": {
        "label": "+X Weapon",
        "blurb": "A magic sword, axe, or bow with a bonus to hit and damage.",
        "icon": "⚔",
        "fields": {
            "name": "Emberheart Blade",
            "category": "Weapon",
            "base_item": "Longsword",
            "rarity": "Rare",
            "requires_attunement": True,
            "attack_bonus": 1,
            "extra_damage_dice": "1d6",
            "extra_damage_type": "fire",
            "weapon_mastery": "Sap",
            "flavor_text": "The steel stays warm to the touch, even in deep winter.",
        },
    },
    "armor": {
        "label": "Armor",
        "blurb": "Armor or a shield that helps the wearer stay standing.",
        "icon": "🛡",
        "fields": {
            "name": "Stoneskin Mail",
            "category": "Armor",
            "base_item": "Chain Mail",
            "rarity": "Rare",
            "ac_bonus": 1,
            "flavor_text": "Each ring is etched with a tiny mountain rune.",
        },
    },
    "potion": {
        "label": "Potion",
        "blurb": "A one-use drink with a quick, punchy effect.",
        "icon": "⚗",
        "fields": {
            "name": "Draught of the Quiet Step",
            "category": "Potion",
            "rarity": "Uncommon",
            "is_consumable": True,
            "description": "When you drink this potion, you have Advantage on Dexterity (Stealth) checks for 1 hour.",
            "flavor_text": "It tastes faintly of moss and midnight.",
        },
    },
    "wand": {
        "label": "Wand with charges",
        "blurb": "A wand that casts spells and refills at dawn.",
        "icon": "✦",
        "fields": {
            "name": "Wand of Crackling Sparks",
            "category": "Wand",
            "rarity": "Uncommon",
            "requires_attunement": True,
            "attunement_by": "a Spellcaster",
            "charges": 7,
            "recharge": "dawn",
            "recharge_amount": "1d6 + 1",
            "spells": [{"name": "Shocking Grasp", "level": 0, "charge_cost": 0},
                       {"name": "Witch Bolt", "level": 1, "charge_cost": 1},
                       {"name": "Lightning Bolt", "level": 3, "charge_cost": 3, "save_dc": 15}],
        },
    },
    "wondrous": {
        "label": "Wondrous item",
        "blurb": "Cloaks, boots, amulets: anything that isn't a weapon or wand.",
        "icon": "✧",
        "fields": {
            "name": "Cloak of the Ember Fox",
            "category": "Wondrous Item",
            "rarity": "Rare",
            "requires_attunement": True,
            "resistances": "cold",
            "description": "**Fox Dash.** As a Bonus Action, you can take the Dash action. "
                           "Once you use this property, you can't use it again until you finish a Short Rest.",
            "flavor_text": "The hem is singed, and it smells of woodsmoke.",
        },
    },
    "gear": {
        "label": "Mundane gear",
        "blurb": "Ordinary, non-magic equipment for your table or shop.",
        "icon": "⚒",
        "fields": {
            "name": "Climber's Pick-Hook",
            "category": "Mundane Gear",
            "rarity": "none",
            "weight_lb": 2,
            "price_gp": 5,
            "description": "While wedged into a crack or ledge, this hook gives you Advantage on Strength (Athletics) checks to climb.",
        },
    },
}
