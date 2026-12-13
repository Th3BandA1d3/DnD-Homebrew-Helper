// Builds the HTML for the live panel: the stat-block card and the balance check.
//
// Each function returns a string of HTML. Anything the user typed goes through
// escapeHtml() first, so nobody can sneak code into the page through an item's name.

import * as S from "./settings.js";
import { SEVERITY } from "./findings.js";
import { fmt } from "./power.js";
import { checkItem } from "./checker.js";
import { GLOSSARY } from "./glossary.js";
import { displayName, isMundane } from "./models.js";
import { escapeHtml as esc, priceHint, toHtmlParts, typeLine } from "./statblock.js";

export const rarityClass = (rarity) => "rarity-" + String(rarity).toLowerCase().replace(/ /g, "-");

/** A game term with a tap/hover tooltip that explains it in plain words. */
export const term = (name, label = "") =>
  `<span class="term" tabindex="0" data-tip="${esc(GLOSSARY[name] || "")}">${esc(label || name)}</span>`;

// --- The stat block -------------------------------------------------------------------

export function statblockHtml(item) {
  const rows = toHtmlParts(item).map((p) => {
    const title = p.title ? `<strong><em>${p.title}</em></strong> ` : "";
    return `<p class="statblock-part part-${p.kind}">${title}${p.text}</p>`;
  });
  if (!rows.length) rows.push('<p class="statblock-empty">Fill in the form and your stat block appears here.</p>');

  // Weight and price sit in a tidy row of properties at the foot of the page.
  const props = [];
  if (item.weight_lb) props.push(["Weight", `${fmt(item.weight_lb)} lb`]);
  if (item.price_gp) props.push(["Price", `${item.price_gp.toLocaleString("en-US")} gp`]);
  const propsHtml = props.length
    ? `<dl class="statblock-props">${props.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`
    : "";
  const note = String(item.source_note || "").trim();
  const credit = note ? `<p class="statblock-credit">${esc(note)}</p>` : "";

  return `
<article class="statblock ${rarityClass(item.rarity)}">
  <span class="statblock-ribbon" aria-hidden="true"></span>
  <header class="statblock-head">
    <h2 class="statblock-name">${esc(displayName(item))}</h2>
    <p class="statblock-type">${esc(typeLine(item))}</p>
  </header>
  <div class="statblock-rule" aria-hidden="true"></div>
  <div class="statblock-body">${rows.join("")}</div>
  ${propsHtml}${credit}
</article>`;
}

// --- The balance check --------------------------------------------------------------

// Width of each band on the power meter, as a percentage. They add up to 100.
const METER_BANDS = [["Common", 11.1], ["Uncommon", 22.2], ["Rare", 22.2], ["Very Rare", 22.2], ["Legendary", 22.3]];
const METER_MAX = 4.5; // the score at the far right of the meter

export function meterHtml(item, check) {
  if (isMundane(item) || item.rarity === "none" || item.rarity === "Artifact") return "";
  const score = check.power.total;
  const fits = check.power.suggestedRarity;
  const bands = METER_BANDS.map(([name, width]) =>
    `<span class="band ${rarityClass(name)}${name === item.rarity ? " is-chosen" : ""}" style="width: ${width}%"><span class="band-name">${name}</span></span>`).join("");
  const marker = (Math.min(score, METER_MAX) / METER_MAX * 100).toFixed(1);
  let breakdown = "";
  if (check.power.breakdown.length) {
    const lines = check.power.breakdown.map(([reason, pts]) =>
      `<li><span>${esc(reason)}</span><span class="pts${pts < 0 ? " neg" : ""}">${pts > 0 ? "+" : ""}${fmt(pts)}</span></li>`).join("");
    breakdown = `<details class="breakdown"><summary>Where the score comes from</summary><ul>${lines}</ul></details>`;
  }
  return `
<div class="meter" role="img" aria-label="Power score ${fmt(score)}, which fits ${fits}">
  <div class="meter-label">
    <span>${term("Power score")}: <strong>${fmt(score)}</strong></span>
    <span>fits <strong>${fits}</strong></span>
  </div>
  <div class="meter-bar">${bands}<span class="meter-marker" style="left: ${marker}%"></span></div>
  ${breakdown}
</div>`;
}

export function findingsHtml(findings) {
  if (!findings.length) return '<p class="all-clear">No problems found. Nice work! Playtest it and trust your table.</p>';
  const items = findings.map((f) => `<li class="finding sev-${f.severity}">
  <span class="sev">${SEVERITY[f.severity].label}</span>
  <p class="finding-title">${esc(f.title)}</p>
  <p class="finding-why"><span class="why">Why it matters:</span> ${esc(f.why)}</p>
  <p class="finding-fix"><span class="try">Try:</span> ${esc(f.fix)}</p>
</li>`).join("");
  return `<ul class="findings">${items}</ul>`;
}

export function balanceHtml(item, check) {
  const facts = [];
  const price = priceHint(item);
  if (price) facts.push(`<div><dt>Suggested price</dt><dd>${price}</dd></div>`);
  if (item.rarity in S.SUGGESTED_LEVEL) facts.push(`<div><dt>Suggested character level</dt><dd>${S.SUGGESTED_LEVEL[item.rarity]}</dd></div>`);
  return `
<section class="balance verdict-${check.verdict}" aria-label="Balance check">
  <header class="balance-head">
    <span class="light" aria-hidden="true"></span>
    <div><p class="eyebrow">Balance check</p><h3>${check.verdictText}</h3></div>
  </header>
  ${meterHtml(item, check)}
  ${findingsHtml(check.findings)}
  <dl class="facts">${facts.join("")}</dl>
  <p class="fine-print">Warnings are advice, not rules. You always get the final say.</p>
</section>`;
}

export function livePanelHtml(item, check = checkItem(item)) {
  return statblockHtml(item) + balanceHtml(item, check);
}
