"""Builds the HTML for the live panel: the stat-block card and the balance check.

Each function returns a string of HTML. Anything the user typed goes through
`esc()` first, which turns characters like < and > into harmless text, so
nobody can sneak code into the page through an item's name.
"""

from html import escape

from homebrew import statblock
from homebrew.balance import settings as S
from homebrew.balance.checker import CheckResult, check_item
from homebrew.glossary import GLOSSARY
from homebrew.models import Item, Rarity


def esc(value) -> str:
    return escape(str(value), quote=True)


def rarity_class(rarity) -> str:
    value = rarity.value if isinstance(rarity, Rarity) else str(rarity)
    return "rarity-" + value.lower().replace(" ", "-")


def term(name: str, label: str = "") -> str:
    """A game term with a tap/hover tooltip that explains it in plain words."""
    return f'<span class="term" tabindex="0" data-tip="{esc(GLOSSARY.get(name, ""))}">{esc(label or name)}</span>'


# --- The stat block -------------------------------------------------------------


def statblock_html(item: Item) -> str:
    rows = []
    for part in statblock.to_html_parts(item):
        title = f"<strong><em>{part['title']}</em></strong> " if part["title"] else ""
        rows.append(f'<p class="statblock-part part-{part["kind"]}">{title}{part["text"]}</p>')
    if not rows:
        rows.append('<p class="statblock-empty">Fill in the form and your stat block appears here.</p>')

    meta = []
    if item.weight_lb:
        meta.append(f"Weight {item.weight_lb:g} lb")
    if item.price_gp:
        meta.append(f"{item.price_gp:,} gp")
    meta_html = f'<p class="statblock-meta">{" · ".join(meta)}</p>' if meta else ""
    credit = f'<p class="statblock-credit">{esc(item.source_note)}</p>' if item.source_note.strip() else ""

    return f"""
<article class="statblock {rarity_class(item.rarity)}">
  <div class="statblock-stripe" aria-hidden="true"></div>
  <h2 class="statblock-name">{esc(item.display_name)}</h2>
  <p class="statblock-type">{esc(statblock.type_line(item))}</p>
  <div class="statblock-rule" aria-hidden="true"></div>
  {''.join(rows)}
  {meta_html}{credit}
</article>"""


# --- The balance check ------------------------------------------------------------

# Width of each band on the power meter, as a percentage. They add up to 100.
METER_BANDS = [("Common", 11.1), ("Uncommon", 22.2), ("Rare", 22.2), ("Very Rare", 22.2), ("Legendary", 22.3)]
METER_MAX = 4.5  # the score at the far right of the meter


def meter_html(item: Item, check: CheckResult) -> str:
    if item.is_mundane or item.rarity in (Rarity.NONE, Rarity.ARTIFACT):
        return ""
    score = check.power.total
    fits = check.power.suggested_rarity.value
    bands = "".join(
        f'<span class="band {rarity_class(name)}{" is-chosen" if name == item.rarity.value else ""}" '
        f'style="width: {width}%"><span class="band-name">{name}</span></span>'
        for name, width in METER_BANDS
    )
    marker = min(score, METER_MAX) / METER_MAX * 100
    breakdown = ""
    if check.power.breakdown:
        lines = "".join(
            f'<li><span>{esc(reason)}</span><span class="pts{" neg" if pts < 0 else ""}">{pts:+g}</span></li>'
            for reason, pts in check.power.breakdown
        )
        breakdown = f'<details class="breakdown"><summary>Where the score comes from</summary><ul>{lines}</ul></details>'
    return f"""
<div class="meter" role="img" aria-label="Power score {score:g}, which fits {fits}">
  <div class="meter-label">
    <span>{term("Power score")}: <strong>{score:g}</strong></span>
    <span>fits <strong>{fits}</strong></span>
  </div>
  <div class="meter-bar">{bands}<span class="meter-marker" style="left: {marker:.1f}%"></span></div>
  {breakdown}
</div>"""


def findings_html(findings) -> str:
    if not findings:
        return '<p class="all-clear">No problems found. Nice work! Playtest it and trust your table.</p>'
    items = "".join(
        f"""<li class="finding sev-{f.severity.value}">
  <span class="sev">{f.severity.label}</span>
  <p class="finding-title">{esc(f.title)}</p>
  <p class="finding-why"><span class="why">Why it matters:</span> {esc(f.why)}</p>
  <p class="finding-fix"><span class="try">Try:</span> {esc(f.fix)}</p>
</li>"""
        for f in findings
    )
    return f'<ul class="findings">{items}</ul>'


def balance_html(item: Item, check: CheckResult) -> str:
    facts = []
    price = statblock.price_hint(item)
    if price:
        facts.append(f"<div><dt>Suggested price</dt><dd>{price}</dd></div>")
    if item.rarity in S.SUGGESTED_LEVEL:
        facts.append(f"<div><dt>Suggested character level</dt><dd>{S.SUGGESTED_LEVEL[item.rarity]}</dd></div>")
    return f"""
<section class="balance verdict-{check.verdict}" aria-label="Balance check">
  <header class="balance-head">
    <span class="light" aria-hidden="true"></span>
    <div><p class="eyebrow">Balance check</p><h3>{check.verdict_text}</h3></div>
  </header>
  {meter_html(item, check)}
  {findings_html(check.findings)}
  <dl class="facts">{''.join(facts)}</dl>
  <p class="fine-print">Warnings are advice, not rules. You always get the final say.</p>
</section>"""


def live_panel_html(item: Item, check: CheckResult | None = None) -> str:
    check = check or check_item(item)
    return statblock_html(item) + balance_html(item, check)
