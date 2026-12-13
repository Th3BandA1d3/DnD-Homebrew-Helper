"""The "blueprint" for a homebrew item.

An Item is a Python dataclass: a class whose main job is to hold data. Writing
`@dataclass` above the class makes Python create the setup code for us, so we
just list the fields and their default values.

This file uses only the Python standard library, so it runs anywhere,
including inside the browser through Pyodide.
"""

from dataclasses import asdict, dataclass, field, fields
from enum import Enum
from typing import Optional


# --- Choice lists -------------------------------------------------------------
# An Enum is a fixed list of allowed values. Using `str` as a parent means each
# value is also a normal string, which makes saving and showing them easy.


class Edition(str, Enum):
    E2014 = "2014"
    E2024 = "2024"


class Category(str, Enum):
    ARMOR = "Armor"
    POTION = "Potion"
    RING = "Ring"
    ROD = "Rod"
    SCROLL = "Scroll"
    STAFF = "Staff"
    WAND = "Wand"
    WEAPON = "Weapon"
    WONDROUS = "Wondrous Item"
    MUNDANE = "Mundane Gear"


class Rarity(str, Enum):
    NONE = "none"  # only for mundane gear
    COMMON = "Common"
    UNCOMMON = "Uncommon"
    RARE = "Rare"
    VERY_RARE = "Very Rare"
    LEGENDARY = "Legendary"
    ARTIFACT = "Artifact"


class Recharge(str, Enum):
    NONE = "none"
    DAWN = "dawn"
    SHORT_REST = "short rest"
    LONG_REST = "long rest"


class UsesLimit(str, Enum):
    """How often the item's spells or powers work when they don't cost charges."""

    UNLIMITED = "unlimited"
    SHORT_REST = "once per short rest"
    LONG_REST = "once per long rest"


# Weapon Mastery properties only exist in the 2024 rules.
MASTERY_OPTIONS = ["", "Cleave", "Graze", "Nick", "Push", "Sap", "Slow", "Topple", "Vex"]

ABILITIES = ["", "Strength", "Dexterity", "Constitution", "Intelligence", "Wisdom", "Charisma"]


@dataclass
class SpellEntry:
    """One spell the item lets you cast. Stored inside the item as a small list."""

    name: str = ""
    level: int = 0  # 0 means a cantrip
    charge_cost: int = 0  # 0 means it doesn't use charges
    save_dc: Optional[int] = None


# --- The item itself ----------------------------------------------------------


@dataclass
class Item:
    # Core fields
    id: str = ""  # made by the browser when you first save
    name: str = ""
    edition: Edition = Edition.E2024
    category: Category = Category.WONDROUS
    base_item: str = ""
    rarity: Rarity = Rarity.UNCOMMON
    requires_attunement: bool = False
    attunement_by: str = ""
    is_consumable: bool = False
    is_cursed: bool = False
    description: str = ""
    flavor_text: str = ""
    curse_text: str = ""
    weight_lb: Optional[float] = None
    price_gp: Optional[int] = None
    source_note: str = ""

    # Mechanics fields (the balance checker reads these)
    attack_bonus: int = 0  # 0 to 3
    ac_bonus: int = 0
    save_bonus: int = 0
    spell_bonus: int = 0
    extra_damage_dice: str = ""  # for example "1d6"
    extra_damage_type: str = ""  # for example "fire"
    resistances: str = ""  # comma-separated, for example "fire, cold"
    ability_name: str = ""
    ability_set_to: Optional[int] = None
    charges: int = 0
    recharge: Recharge = Recharge.NONE
    recharge_amount: str = ""  # for example "1d6 + 1"
    uses_limit: UsesLimit = UsesLimit.UNLIMITED
    weapon_mastery: str = ""
    # A list of spells, each a small dictionary like {"name": "Fireball", "level": 3, ...}
    spells: list = field(default_factory=list)

    # --- Turning an item into plain data and back -----------------------------

    def to_dict(self) -> dict:
        """Plain values only (enums become strings), ready to save as JSON."""
        data = asdict(self)
        for key, value in data.items():
            if isinstance(value, Enum):
                data[key] = value.value
        return data

    @classmethod
    def from_dict(cls, data: dict) -> "Item":
        """Build an Item from saved data, ignoring any keys we don't know."""
        known = {f.name for f in fields(cls)}
        return cls(**{k: v for k, v in data.items() if k in known})

    def __post_init__(self):
        # Make sure choice fields hold real Enum values even if given plain text.
        self.edition = Edition(self.edition)
        self.category = Category(self.category)
        self.rarity = Rarity(self.rarity)
        self.recharge = Recharge(self.recharge)
        self.uses_limit = UsesLimit(self.uses_limit)

    # --- Small helpers used by the checker and the stat block -----------------

    @property
    def is_mundane(self) -> bool:
        return self.category == Category.MUNDANE

    @property
    def resistance_list(self) -> list[str]:
        return [r.strip() for r in self.resistances.split(",") if r.strip()]

    @property
    def spell_list(self) -> list[SpellEntry]:
        return [SpellEntry(**s) for s in (self.spells or []) if s.get("name")]

    @property
    def display_name(self) -> str:
        return self.name.strip() or "Untitled item"
