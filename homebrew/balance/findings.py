"""What a balance rule hands back when it spots something."""

from dataclasses import dataclass
from enum import Enum


class Severity(str, Enum):
    ERROR = "error"  # the item can't be formatted or makes no sense; blocks export
    STRONG = "strong"  # very likely unbalanced
    WARNING = "warning"  # possibly off, worth a look
    TIP = "tip"  # style or clarity

    @property
    def label(self) -> str:
        return {
            "error": "Error",
            "strong": "Strong warning",
            "warning": "Warning",
            "tip": "Tip",
        }[self.value]

    @property
    def rank(self) -> int:
        """Lower number = more serious. Used to sort findings."""
        return ["error", "strong", "warning", "tip"].index(self.value)


@dataclass
class Finding:
    severity: Severity
    title: str  # short headline, like "Bonus too high for Uncommon"
    why: str  # plain-language reason it matters
    fix: str  # what to try instead
