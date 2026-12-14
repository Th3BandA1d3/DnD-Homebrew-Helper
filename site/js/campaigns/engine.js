// The front door to the campaign notebook. The page code (campaigns.js) only needs
// the functions in this file and in model.js / render.js.

import { checkCampaign } from "./check.js";
import { ENTRY_TYPES, TYPE_KEYS, cleanCampaign, entriesOf } from "./model.js";
import { CAMPAIGN_STARTERS } from "./starters.js";

let counter = 0;
const freshId = () => Date.now().toString(36) + (counter++).toString(36) + Math.random().toString(36).slice(2, 6);

/**
 * A new campaign from a template (or a blank one for an unknown key).
 * Every entry gets a brand-new id, and the links between entries are updated to match,
 * so using the same template twice never mixes the two campaigns up.
 */
export function starterCampaign(key, edition = "2024") {
  const template = CAMPAIGN_STARTERS[key]?.campaign || { name: "", entries: [] };
  const copy = JSON.parse(JSON.stringify(template)); // a deep copy, so the template itself never changes
  const newIds = new Map(copy.entries.map((e) => [e.id, freshId()]));
  for (const e of copy.entries) {
    e.id = newIds.get(e.id);
    for (const field of ENTRY_TYPES[e.type].fields) {
      if (field.kind === "ref" && e[field.key]) e[field.key] = newIds.get(e[field.key]) || "";
    }
  }
  return cleanCampaign({ ...copy, id: freshId(), edition });
}

/** What the campaign list on the home page shows for each saved campaign. */
export function campaignSummaries(list) {
  return list.map((raw) => {
    const c = cleanCampaign(raw);
    const check = checkCampaign(c);
    const counts = TYPE_KEYS.map((t) => [t, entriesOf(c, t).length]).filter(([, n]) => n);
    return {
      id: c.id,
      name: c.name || "Untitled campaign",
      pitch: c.pitch,
      subtitle: `${c.tone} · level ${c.level} · ${c.edition} rules`,
      counts: counts.map(([t, n]) => `${n} ${n === 1 ? ENTRY_TYPES[t].label.toLowerCase() : ENTRY_TYPES[t].many}`),
      verdict: check.verdict,
      verdictText: check.verdictText,
    };
  });
}
