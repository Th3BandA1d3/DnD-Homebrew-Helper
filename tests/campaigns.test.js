// Tests for the campaign notebook (site/js/campaigns/).

import { test } from "node:test";
import assert from "node:assert/strict";

import { checkCampaign, encounterDifficulty, xpForCR } from "../site/js/campaigns/check.js";
import { campaignSummaries, starterCampaign } from "../site/js/campaigns/engine.js";
import {
  ENTRY_TYPES, blankEntry, cleanCampaign, cleanEntry, entriesOf, entryFromForm, findByName, linkedFrom, mentionsOf,
} from "../site/js/campaigns/model.js";
import { entryPageHtml, linkedInline, slug, toMarkdown } from "../site/js/campaigns/render.js";
import { XP_BUDGET } from "../site/js/campaigns/settings.js";
import { CAMPAIGN_STARTERS } from "../site/js/campaigns/starters.js";

test("the example campaign is ready to play, and every link in it points somewhere", () => {
  const c = starterCampaign("lanterns");
  const check = checkCampaign(c);
  assert.equal(check.verdict, "green", check.findings.map((f) => f.title).join("; "));
  assert.equal(check.done, check.total);
  // Every reference survived the id swap.
  const template = CAMPAIGN_STARTERS.lanterns.campaign.entries;
  for (const raw of template) {
    const entry = c.entries.find((e) => e.name === raw.name && e.type === raw.type);
    for (const field of ENTRY_TYPES[raw.type].fields) {
      if (field.kind === "ref" && raw[field.key]) assert.ok(entry[field.key], `${raw.name}: ${field.key} lost its link`);
    }
  }
  // Every [[Name]] in the example matches a real page.
  const text = JSON.stringify(c);
  for (const [, name] of text.matchAll(/\[\[([^\]]+)\]\]/g)) assert.ok(findByName(c, name), `[[${name}]] has no page`);
});

test("using a template twice makes two separate campaigns", () => {
  const a = starterCampaign("lanterns");
  const b = starterCampaign("lanterns");
  assert.notEqual(a.id, b.id);
  const ids = new Set(a.entries.map((e) => e.id));
  assert.ok(b.entries.every((e) => !ids.has(e.id)));
  assert.equal(CAMPAIGN_STARTERS.lanterns.campaign.entries[0].id, "hollowmere", "the template itself never changes");
});

test("a blank campaign starts with friendly to-dos, not red lights", () => {
  const check = checkCampaign(starterCampaign(""));
  assert.equal(check.verdict, "amber");
  assert.equal(check.done, 0);
  assert.ok(check.findings.every((f) => f.why && f.fix));
});

test("the XP budget table matches the rules and only goes up", () => {
  assert.deepEqual(XP_BUDGET[1], [50, 75, 100]);
  assert.deepEqual(XP_BUDGET[20], [6400, 13200, 22000]);
  for (let level = 2; level <= 20; level++) {
    for (let d = 0; d < 3; d++) assert.ok(XP_BUDGET[level][d] > XP_BUDGET[level - 1][d], `level ${level}`);
  }
});

test("fight difficulty: monster XP compared with the party's budget", () => {
  assert.equal(xpForCR("1/4"), 50);
  assert.equal(xpForCR("nonsense"), null);
  // 4 level 1 characters: Low 200, Moderate 300, High 400.
  const wolves = (count) => encounterDifficulty([{ name: "Wolf", cr: "1/4", count }], 1, 4);
  assert.equal(wolves(1).rating, "trivial");
  assert.equal(wolves(2).rating, "low");       // 100 XP: at least half of Low
  assert.equal(wolves(5).rating, "moderate");  // 250 XP
  assert.equal(wolves(8).rating, "high");      // 400 XP
  assert.equal(wolves(13).rating, "deadly");   // 650 XP: well past High
  assert.equal(wolves(2).xp, 100);
  const unknown = encounterDifficulty([{ name: "Mystery", cr: "", count: 1 }], 1, 4);
  assert.equal(unknown.rating, "none");
  assert.deepEqual(unknown.unknown, ["Mystery"]);
});

test("a fight that could wipe out the party turns the check red and names the session", () => {
  const c = starterCampaign("lanterns");
  const session = c.entries.find((e) => e.type === "session");
  session.encounter = [{ name: "Cinder Drake", cr: "7", count: 1 }];
  const check = checkCampaign(c);
  assert.equal(check.verdict, "red");
  const f = check.findings.find((x) => x.severity === "strong");
  assert.equal(f.entryId, session.id);
});

test("cleaning drops broken links, bad values and links to the wrong kind of page", () => {
  const c = cleanCampaign({
    id: "x", level: 99, party_size: "lots", tone: "Silly",
    entries: [
      { id: "a", type: "place", name: "Town", inside: "a" },          // can't be inside itself
      { id: "b", type: "npc", name: "Bob", place: "missing", faction: "a" }, // missing place, wrong kind
      { id: "c", type: "session", encounter: [{ name: "Wolf", cr: "1/4", count: 999 }, {}], treasure: ["", "Gold"] },
      { id: "a", type: "event", name: "Same id" },                      // duplicate id gets a new one
      "not an entry",
      { type: "dragon" },                                              // unknown type becomes a place
    ],
  });
  assert.equal(c.level, 20);
  assert.equal(c.party_size, 4);
  assert.equal(c.tone, "Heroic");
  assert.equal(c.entries.length, 5);
  assert.equal(c.entries[0].inside, "");
  assert.equal(c.entries[1].place, "");
  assert.equal(c.entries[1].faction, "");
  assert.deepEqual(c.entries[2].encounter, [{ name: "Wolf", cr: "1/4", count: 30 }]);
  assert.deepEqual(c.entries[2].treasure, ["Gold"]);
  assert.notEqual(c.entries[3].id, "a");
  assert.equal(c.entries[4].type, "place");
});

test("the entry form reads fight rows and treasure slots", () => {
  const e = entryFromForm("session", {
    name: "Night one", number: "2", status: "Played",
    monster_name_0: "Wolf", monster_cr_0: "1/4", monster_count_0: "3",
    monster_name_1: "", monster_cr_1: "", monster_count_1: "1",
    treasure_0: "A key", treasure_1: "",
  }, "s1");
  assert.equal(e.id, "s1");
  assert.equal(e.number, 2);
  assert.deepEqual(e.encounter, [{ name: "Wolf", cr: "1/4", count: 3 }]);
  assert.deepEqual(e.treasure, ["A key"]);
});

test("new sessions get the next number", () => {
  const c = starterCampaign("lanterns");
  assert.equal(blankEntry(c, "session").number, 2);
  assert.equal(blankEntry(starterCampaign(""), "session").number, 1);
});

test("[[Name]] links, connections and mentions", () => {
  const c = starterCampaign("lanterns");
  const html = linkedInline("Ask [[pip thistlewick]] about [[Nobody]]", c);
  assert.match(html, /<a class="lore-link" href="#\/campaign\/[^"]+\/entry\/[^"]+">pip thistlewick<\/a>/);
  assert.match(html, /lore-missing/);
  assert.equal(linkedInline("<b>[[x]]</b>", c).includes("<b>"), false, "typed HTML is escaped");

  const town = c.entries.find((e) => e.name === "Hollowmere");
  assert.ok(linkedFrom(c, town).some((l) => l.entry.name === "The Drowned Lantern"));
  assert.ok(mentionsOf(c, town).some((e) => e.name === "The first lantern is lit"));
  const page = entryPageHtml(c, town);
  assert.match(page, /Connections/);
  assert.match(page, /DM only/);
});

test("entries sort the way people read them", () => {
  const c = starterCampaign("lanterns");
  assert.deepEqual(entriesOf(c, "event").map((e) => e.year), [-300, -20, 0]);
  const names = entriesOf(c, "place").map((e) => e.name);
  assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b)));
});

test("the player handout leaves out every secret and planned session", () => {
  const c = starterCampaign("lanterns");
  const dm = toMarkdown(c);
  const players = toMarkdown(c, { secrets: false });
  assert.match(dm, /DM only/);
  assert.match(dm, /The First Lantern Goes Out/);
  assert.match(dm, /Bramble Wolf/);
  for (const e of c.entries) if (e.secret) assert.ok(!players.includes(e.secret.slice(0, 30)), `${e.name}'s secret leaked`);
  assert.ok(!players.includes(c.notes.slice(0, 30)), "DM notes leaked");
  assert.ok(!players.includes("The First Lantern Goes Out"), "planned sessions stay hidden");
  assert.ok(!players.includes("[["), "links become plain bold names");
  assert.equal(slug("The Lanterns of Hollowmere!"), "the-lanterns-of-hollowmere");
});

test("campaign summaries for the home page", () => {
  const [s] = campaignSummaries([starterCampaign("lanterns")]);
  assert.equal(s.verdictText, "Ready to play");
  assert.ok(s.counts.includes("4 places"));
  assert.ok(s.counts.includes("3 events"));
  const [blank] = campaignSummaries([{}]);
  assert.equal(blank.name, "Untitled campaign");
});

test("cleanEntry fills in every field of every kind", () => {
  for (const type of Object.keys(ENTRY_TYPES)) {
    const e = cleanEntry({ type });
    for (const field of ENTRY_TYPES[type].fields) assert.ok(field.key in e, `${type}.${field.key}`);
  }
});
