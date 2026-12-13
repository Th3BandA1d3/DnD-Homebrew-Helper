"""Runs every rule on an item and sums up the result as a traffic light."""

from dataclasses import dataclass

from homebrew.balance.findings import Finding, Severity
from homebrew.balance.power import PowerScore, score_item
from homebrew.balance.rules import ALL_RULES
from homebrew.models import Item


@dataclass
class CheckResult:
    findings: list[Finding]
    power: PowerScore

    @property
    def has_errors(self) -> bool:
        return any(f.severity == Severity.ERROR for f in self.findings)

    @property
    def verdict(self) -> str:
        """green, amber, or red, like a traffic light."""
        severities = {f.severity for f in self.findings}
        if Severity.ERROR in severities or Severity.STRONG in severities:
            return "red"
        if Severity.WARNING in severities:
            return "amber"
        return "green"

    @property
    def verdict_text(self) -> str:
        if self.has_errors:
            return "Needs fixing before export"
        return {
            "red": "Likely unbalanced",
            "amber": "Worth a second look",
            "green": "Looks balanced",
        }[self.verdict]


def check_item(item: Item) -> CheckResult:
    findings: list[Finding] = []
    for rule in ALL_RULES:
        findings.extend(rule(item))
    findings.sort(key=lambda f: f.severity.rank)
    return CheckResult(findings=findings, power=score_item(item))
