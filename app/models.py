"""The "blueprint" for a homebrew item.

An Item is one row in the database. SQLModel lets a single Python class do two
jobs at once:
  1. Pydantic checks that every field holds the right kind of value.
  2. SQLAlchemy turns the class into a database table.

Fields are grouped the same way as in the outline: core fields first, then the
"mechanics" fields that the balance checker reads.
"""

from datetime import datetime, timezone
from enum import Enum
from typing import Optional

from pydantic import BaseModel
from sqlalchemy import JSON, Column
from sqlmodel import Field, SQLModel


def _now() -> datetime:
    return datetime.now(timezone.utc)


# --- Choice lists -----------------------------------------------------------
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


class SpellEntry(BaseModel):
    """One spell the item lets you cast. Stored inside the item as a small list."""

    name: str = ""
    level: int = 0  # 0 means a cantrip
    charge_cost: int = 0  # 0 means it doesn't use charges
    save_dc: Optional[int] = None


# --- The item itself --------------------------------------------------------


class Item(SQLModel, table=True):
    # Core fields
    id: Optional[int] = Field(default=None, primary_key=True)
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
    created_at: datetime = Field(default_factory=_now)
    updated_at: datetime = Field(default_factory=_now)

    # Mechanics fields (the balance checker reads these)
    attack_bonus: int = Field(default=0, ge=0, le=3)
    ac_bonus: int = Field(default=0, ge=0, le=3)
    save_bonus: int = Field(default=0, ge=0, le=3)
    spell_bonus: int = Field(default=0, ge=0, le=3)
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
    # A list of spells is stored as JSON text in one database column.
    spells: list[dict] = Field(default_factory=list, sa_column=Column(JSON))

    # --- Small helpers used by the checker and the stat block ---------------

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
