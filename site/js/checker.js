// Runs every rule on an item and sums up the result as a traffic light.

import { SEVERITY } from "./findings.js";
import { scoreItem } from "./power.js";
import { ALL_RULES } from "./rules.js";

/**
 * Check an item. Returns:
 *   findings     every finding, most serious first
 *   power        the power score (see power.js)
 *   hasErrors    true if something blocks export
 *   verdict      "green", "amber", or "red", like a traffic light
 *   verdictText  the verdict in words
 */
export function checkItem(item) {
  const findings = ALL_RULES.flatMap((rule) => rule(item));
  findings.sort((a, b) => SEVERITY[a.severity].rank - SEVERITY[b.severity].rank);

  const severities = new Set(findings.map((f) => f.severity));
  const hasErrors = severities.has("error");
  let verdict = "green";
  if (hasErrors || severities.has("strong")) verdict = "red";
  else if (severities.has("warning")) verdict = "amber";

  const verdictText = hasErrors
    ? "Needs fixing before export"
    : { red: "Likely unbalanced", amber: "Worth a second look", green: "Looks balanced" }[verdict];

  return { findings, power: scoreItem(item), hasErrors, verdict, verdictText };
}
