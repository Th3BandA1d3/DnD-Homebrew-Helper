// The campaign checks: "Is this campaign ready to play?" and "How hard is this fight?"
//
// They work like the item and creature checkers. Each check returns findings with a
// severity, a plain-word reason (why) and an idea to try (fix). Nothing here ever
// stops you from saving: a campaign is yours to run however you like.

import { CR_TABLE } from "../creatures/settings.js";
import { OVER_THE_TOP, XP_BUDGET } from "./settings.js";
import { entriesOf, entryTitle } from "./model.js";

// --- How hard is a fight? -------------------------------------------------------------------

/** XP for one creature of a Challenge Rating, or null if the CR isn't one we know. */
export function xpForCR(cr) {
  const row = CR_TABLE.find((r) => r.cr === String(cr).trim());
  return row ? row.xp : null;
}

export const DIFFICULTY_WORDS = {
  none: "No fight yet",
  trivial: "Trivial",
  low: "Low",
  moderate: "Moderate",
  high: "High",
  deadly: "Over the top",
};

/**
 * Add up a fight's XP and compare it with the party's budget.
 * Low, Moderate and High are the three difficulties in the rules. Anything far past
 * High is "Over the top": it could knock out the whole party.
 */
export function encounterDifficulty(monsters, level, partySize) {
  const per = XP_BUDGET[Math.min(20, Math.max(1, level))];
  const budget = { low: per[0] * partySize, moderate: per[1] * partySize, high: per[2] * partySize };
  let xp = 0;
  const unknown = [];
  for (const m of monsters) {
    const each = xpForCR(m.cr);
    if (each === null) unknown.push(m.name || "A monster");
    else xp += each * m.count;
  }
  let rating = "none";
  if (xp > 0) {
    if (xp > budget.high * OVER_THE_TOP) rating = "deadly";
    else if (xp > budget.moderate) rating = "high";
    else if (xp > budget.low) rating = "moderate";
    else if (xp >= budget.low / 2) rating = "low";
    else rating = "trivial";
  }
  return { xp, budget, rating, words: DIFFICULTY_WORDS[rating], unknown };
}

// --- Is the campaign ready to play? -------------------------------------------------------------

const finding = (severity, title, why, fix, entryId = "") => ({ severity, title, why, fix, entryId });

/**
 * A friendly checklist for a new DM. Every point is something that makes the first
 * few sessions easier to run. Returns { verdict, verdictText, findings, done, total }.
 */
export function checkCampaign(c) {
  const findings = [];
  const goals = [];
  const people = entriesOf(c, "npc");
  const places = entriesOf(c, "place");
  const factions = entriesOf(c, "faction");
  const sessions = entriesOf(c, "session");

  const goal = (ok, f) => { goals.push(ok); if (!ok) findings.push(f); };

  goal(Boolean(c.name), finding("warning", "Give your campaign a name",
    "A name makes it feel real, and helps you find it later.", "Tap Edit details and add one. You can always change it."));
  goal(c.pitch.length >= 20, finding("warning", "Write a one-line pitch",
    "Players decide if they're excited from one sentence. It also keeps you on track when you plan.",
    "Try: \"[Heroes] must [goal] before [villain] [does something terrible].\""));
  goal(places.length > 0, finding("warning", "Add a place to start",
    "The first session needs somewhere for the characters to be.", "Add a town, a tavern or a camp in the Places tab."));
  goal(people.some((p) => p.role === "Quest giver" || p.role === "Ally"), finding("warning", "Add someone friendly",
    "A quest giver or ally points the party at the adventure and answers their questions.",
    "Add a person and set their role to Quest giver."));
  goal(people.some((p) => p.role === "Villain") || factions.some((f) => f.attitude === "Hostile"),
    finding("warning", "Add a villain or a threat",
      "A story needs someone pushing against the heroes. Their goal gives every session a reason to exist.",
      "Add a person with the Villain role, or a Hostile faction."));
  const next = sessions.find((s) => s.status === "Planned");
  goal(Boolean(next && next.start), finding("warning", next ? `Write a strong start for ${entryTitle(next)}` : "Plan your next session",
    "Starting with action gets everyone into the game in the first five minutes.",
    next ? "Open that session and fill in Strong start." : "Add a session in the Sessions tab and write how it opens.",
    next ? next.id : ""));

  // Tips (blue): not part of the score, just nudges.
  for (const s of sessions) {
    if (s.status !== "Planned" || !s.encounter.length) continue;
    const d = encounterDifficulty(s.encounter, c.level, c.party_size);
    if (d.rating === "deadly") {
      findings.push(finding("strong", `${entryTitle(s)}'s fight may wipe out the party`,
        `It's worth ${d.xp.toLocaleString("en-US")} XP. A High fight for ${c.party_size} level ${c.level} characters is about ${d.budget.high.toLocaleString("en-US")} XP.`,
        "Use fewer monsters, a lower CR, or give the party a way to escape or avoid the fight.", s.id));
    }
    if (d.unknown.length) {
      findings.push(finding("tip", `Give every monster in ${entryTitle(s)} a CR`,
        `${d.unknown.join(", ")} has no Challenge Rating, so the fight can't be measured.`,
        "Pick a CR next to each monster.", s.id));
    }
  }
  const played = sessions.filter((s) => s.status === "Played");
  const lastPlayed = played[played.length - 1];
  if (lastPlayed && !lastPlayed.recap) {
    findings.push(finding("tip", `Jot down what happened in ${entryTitle(lastPlayed)}`,
      "A short recap helps you remember loose threads and makes a great start to the next session.",
      "Open the session and fill in What happened.", lastPlayed.id));
  }
  const villain = people.find((p) => p.role === "Villain");
  if (villain && !villain.wants) {
    findings.push(finding("tip", `What does ${entryTitle(villain)} want?`,
      "A villain with a clear goal is easier to play and more fun to stop.", "Fill in What they want.", villain.id));
  }

  const done = goals.filter(Boolean).length;
  const total = goals.length;
  const blocked = findings.some((f) => f.severity === "strong");
  // Red only for a fight that may wipe out the party. Unfinished prep is amber: that's normal.
  const verdict = blocked ? "red" : done === total ? "green" : "amber";
  const verdictText = blocked ? "Check the fights" : done === total ? "Ready to play" : `${done} of ${total} ready`;
  return { verdict, verdictText, findings, done, total };
}
