// What a balance rule hands back when it spots something.

// Severity levels, from most to least serious.
export const SEVERITY = {
  error: { rank: 0, label: "Error" }, // the item can't be formatted or makes no sense; blocks export
  strong: { rank: 1, label: "Strong warning" }, // very likely unbalanced
  warning: { rank: 2, label: "Warning" }, // possibly off, worth a look
  tip: { rank: 3, label: "Tip" }, // style or clarity
};

/** One finding: a severity, a short headline, why it matters, and what to try. */
export function finding(severity, title, why, fix) {
  return { severity, title, why, fix };
}
