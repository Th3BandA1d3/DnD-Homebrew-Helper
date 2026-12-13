// The rules engine's front door. The page (app.js) only talks to these functions,
// and the tests check them too.
//
// Everything here is pure: give it an item or form values, get an answer back.
// No page drawing and no saving happen here; app.js does those jobs.

import { checkItem } from "./checker.js";
import { cleanItem, itemFromForm } from "./forms.js";
import { displayName, makeItem } from "./models.js";
import { findingsHtml, livePanelHtml, rarityClass } from "./render.js";
import { STARTERS } from "./starters.js";
import { toMarkdown, toText } from "./statblock.js";

/** A new item filled in from a starter template (or blank if the key isn't one). */
export function starterItem(key, edition = "2024") {
  if (!(key in STARTERS)) return cleanItem({ edition, rarity: "Uncommon" });
  const fields = { ...STARTERS[key].fields, edition };
  if (edition === "2014") delete fields.weapon_mastery; // Weapon Mastery is 2024-only
  return cleanItem(fields);
}

/** Called as you type: the live panel HTML plus the verdict for the phone bar. */
export function preview(form) {
  const item = itemFromForm(form);
  const check = checkItem(item);
  return { html: livePanelHtml(item, check), verdict: check.verdict, verdictText: check.verdictText };
}

/** Verdict and subtitle for each saved item, for the home page list. */
export function summaries(items) {
  return items.map((data) => {
    const item = makeItem(data);
    const check = checkItem(item);
    const rarity = item.rarity !== "none" ? item.rarity : "mundane";
    return {
      id: item.id,
      name: displayName(item),
      subtitle: `${item.category} · ${rarity} · ${item.edition} rules`,
      rarityClass: rarityClass(item.rarity),
      verdict: check.verdict,
      verdictText: check.verdictText,
    };
  });
}

/**
 * Export text for an item, or the errors that block it.
 * Warnings never block. Only errors do, because the stat block can't be built.
 */
export function exportItem(item, format) {
  const check = checkItem(item);
  if (check.hasErrors) {
    return { ok: false, html: findingsHtml(check.findings.filter((f) => f.severity === "error")) };
  }
  const slug = displayName(item).toLowerCase().replace(/[^a-z0-9]/g, "-").replace(/^-+|-+$/g, "") || "item";
  if (format === "md") return { ok: true, text: toMarkdown(item), filename: `${slug}.md` };
  if (format === "json") {
    const { id, ...data } = item; // the id only matters on this device
    return { ok: true, text: JSON.stringify(data, null, 2), filename: `${slug}.json` };
  }
  return { ok: true, text: toText(item), filename: `${slug}.txt` };
}
