// The creature checker's front door. The page (app.js) only talks to these functions,
// and the tests check them too. Same shape as engine.js for items.

import * as S from "./settings.js";
import { SEVERITY } from "../findings.js";
import { findingsHtml, term } from "../render.js";
import { escapeHtml as esc } from "../statblock.js";
import { estimateCR } from "./math.js";
import { cleanCreature, creatureFromForm, displayName, hitPoints } from "./model.js";
import { ALL_RULES } from "./rules.js";
import { CREATURE_STARTERS } from "./starters.js";
import { crTierClass, statblockHtml, toMarkdown, toText } from "./statblock.js";

/** Run every rule and sum up the result as a traffic light (like checker.js does for items). */
export function checkCreature(c) {
  const est = estimateCR(c);
  const findings = ALL_RULES.flatMap((rule) => rule(c, est));
  findings.sort((a, b) => SEVERITY[a.severity].rank - SEVERITY[b.severity].rank);
  const severities = new Set(findings.map((f) => f.severity));
  const hasErrors = severities.has("error");
  let verdict = "green";
  if (hasErrors || severities.has("strong")) verdict = "red";
  else if (severities.has("warning")) verdict = "amber";
  const verdictText = hasErrors
    ? "Needs fixing before export"
    : { red: "Likely unbalanced", amber: "Worth a second look", green: `Fits CR ${c.cr}` }[verdict];
  return { findings, est, hasErrors, verdict, verdictText };
}

/** A new creature from a starter template (or blank if the key isn't one). */
export function starterCreature(key, edition = "2024") {
  const fields = key in CREATURE_STARTERS ? CREATURE_STARTERS[key].fields : { cr: "1", hd_count: 4 };
  return cleanCreature({ ...fields, edition });
}

// --- The balance panel ------------------------------------------------------------------

const crLabel = (index) => S.CR_TABLE[index].cr;

/** Three gauges: defense, offense, and the overall CR it plays like. */
function gaugesHtml(c, est) {
  const offBy = (index) => Math.abs(index - est.chosen);
  const tone = (index) => (offBy(index) >= S.CR_STEPS_STRONG ? "red" : offBy(index) >= S.CR_STEPS_WARNING ? "amber" : "green");
  const gauge = (label, index, detail, overall = false) => `
    <div class="cr-gauge tone-${overall ? tone(index) : "plain"}${overall ? " is-overall" : ""}">
      <dt>${label}</dt><dd><span class="cr-gauge-value">CR ${crLabel(index)}</span><small>${detail}</small></dd>
    </div>`;
  const hp = est.hp.multiplier > 1 ? `${est.hp.hp} HP (counts as ${est.hp.effective})` : `${est.hp.hp} HP`;
  const ac = est.ac.bonus ? `AC ${est.ac.ac} (counts as ${est.ac.effective})` : `AC ${est.ac.ac}`;
  const dmg = est.dmg.dpr ? `${est.dmg.dpr} damage a round${est.hitLabel ? `, ${est.hitLabel}` : ""}` : "no damage";
  return `<dl class="cr-gauges">
    ${gauge("Defense", est.defense, `${hp}, ${ac}`)}
    ${gauge("Offense", est.offense, dmg)}
    ${gauge("Plays like", est.overall, `you picked CR ${c.cr}`, true)}
  </dl>`;
}

/** The "where the numbers come from" list, in plain words. */
function breakdownHtml(est) {
  const step = (n) => `${n > 0 ? "up" : "down"} ${Math.abs(n)} step${Math.abs(n) === 1 ? "" : "s"}`;
  const lines = [
    [`${est.hp.effective} hit points fit`, `CR ${crLabel(est.hpRow)}`],
  ];
  if (est.acShift) lines.push([`AC ${est.ac.effective} vs. the usual ${S.CR_TABLE[est.hpRow].ac}`, step(est.acShift)]);
  lines.push([`${est.dmg.dpr} damage per round fits`, `CR ${crLabel(est.dprRow)}`]);
  if (est.dmg.usesLimited) lines.push(["Big once-in-a-while power", "spread over 3 rounds"]);
  if (est.hitShift) lines.push([`${est.hitLabel} vs. the usual for that CR`, step(est.hitShift)]);
  lines.push(["Average of defense and offense", `CR ${crLabel(est.overall)}`]);
  return `<details class="breakdown"><summary>Where the CR comes from</summary><ul>${lines.map(([a, b]) =>
    `<li><span>${esc(a)}</span><span class="pts">${esc(b)}</span></li>`).join("")}</ul></details>`;
}

export function balanceHtml(c, check) {
  const row = S.CR_TABLE[check.est.chosen];
  return `
<section class="balance verdict-${check.verdict}" aria-label="Balance check">
  <header class="balance-head">
    <span class="light" aria-hidden="true"></span>
    <div><p class="eyebrow">${term("Challenge Rating", "CR")} check</p><h3>${check.verdictText}</h3></div>
  </header>
  ${gaugesHtml(c, check.est)}
  ${breakdownHtml(check.est)}
  ${findingsHtml(check.findings)}
  <dl class="facts">
    <div><dt>XP</dt><dd>${row.xp.toLocaleString("en-US")}</dd></div>
    <div><dt>${term("Proficiency bonus")}</dt><dd>+${row.pb}</dd></div>
    <div><dt>Fair fight for</dt><dd>4 level-${Math.max(1, row.cr.includes("/") ? 1 : Number(row.cr))} heroes</dd></div>
  </dl>
  <p class="fine-print">CR is a starting point, not a promise. Playtest it and trust your table.</p>
</section>`;
}

/** Called as you type: the live panel HTML plus the verdict for the phone bar. */
export function previewCreature(form) {
  const c = creatureFromForm(form);
  const check = checkCreature(c);
  return { html: statblockHtml(c) + balanceHtml(c, check), verdict: check.verdict, verdictText: check.verdictText };
}

/** Verdict and subtitle for each saved creature, for the list page. */
export function creatureSummaries(list) {
  return list.map((data) => {
    const c = cleanCreature(data);
    const check = checkCreature(c);
    return {
      id: data.id,
      name: displayName(c),
      subtitle: `${c.size} ${c.type} · ${hitPoints(c)} HP · ${c.edition} rules`,
      cr: c.cr,
      tierClass: crTierClass(c.cr),
      verdict: check.verdict,
      verdictText: check.verdictText,
    };
  });
}

/** Export text for a creature, or the errors that block it. Warnings never block. */
export function exportCreature(c, format) {
  const check = checkCreature(c);
  if (check.hasErrors) {
    return { ok: false, html: findingsHtml(check.findings.filter((f) => f.severity === "error")) };
  }
  const slug = displayName(c).toLowerCase().replace(/[^a-z0-9]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "") || "creature";
  if (format === "md") return { ok: true, text: toMarkdown(c), filename: `${slug}.md` };
  if (format === "json") {
    const { id, ...data } = c;
    return { ok: true, text: JSON.stringify({ kind: "creature", ...data }, null, 2), filename: `${slug}.json` };
  }
  return { ok: true, text: toText(c), filename: `${slug}.txt` };
}
