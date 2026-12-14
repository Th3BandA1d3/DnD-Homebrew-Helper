// What a campaign looks like, and how to tidy up anything we load or read from a form.
//
// A campaign is one object that holds its own details (name, pitch, party level...)
// plus a list called `entries`. Every place, person, faction, session and timeline
// event is one entry. Entries point at each other by id, for example a person's
// "Usually found at" holds the id of a place.
//
// ENTRY_TYPES below is the heart of this file: it lists every field of every kind of
// entry as plain data. The page code reads this list to draw the forms, so adding a
// field to a kind of entry only takes one new line here.

import { ENCOUNTER_ROWS, TONES, TREASURE_ROWS } from "./settings.js";

export const EDITIONS = ["2014", "2024"];

export const ENTRY_TYPES = {
  place: {
    label: "Place", plural: "Places", many: "places", icon: "pin", color: "rarity-uncommon",
    blurb: "Towns, dungeons, wilds and the rooms inside them.",
    fields: [
      { key: "category", label: "Kind of place", kind: "select",
        options: ["Town", "City", "Village", "Building", "Dungeon", "Wilderness", "Region", "Plane", "Other"] },
      { key: "inside", label: "Inside or near", kind: "ref", ref: "place", hint: "Pick a bigger place this one belongs to." },
      { key: "description", label: "What the players see", kind: "textarea", rows: 4,
        placeholder: "Fog hangs over the rooftops. Every door has a lantern burning beside it..." },
      { key: "features", label: "What's here", kind: "textarea", rows: 3,
        placeholder: "**The market.** Busy until sundown.\n\n**The old well.** Something knocks from below." },
    ],
  },
  npc: {
    label: "Person", plural: "People", many: "people", icon: "person", color: "rarity-rare",
    blurb: "Allies, villains, shopkeepers and quest givers.",
    fields: [
      { key: "role", label: "Role in the story", kind: "select",
        options: ["Ally", "Quest giver", "Villain", "Rival", "Merchant", "Neutral"] },
      { key: "species", label: "Who they are", kind: "text", placeholder: "Halfling lamplighter" },
      { key: "wants", label: "What they want", kind: "text", placeholder: "To keep the lanterns lit, whatever it takes",
        hint: "One clear goal makes a character easy to play." },
      { key: "voice", label: "How to play them", kind: "text", placeholder: "Talks fast, never sits still, calls everyone \"boss\"" },
      { key: "place", label: "Usually found at", kind: "ref", ref: "place" },
      { key: "faction", label: "Belongs to", kind: "ref", ref: "faction" },
      { key: "statblock", label: "Stat block", kind: "creature", hint: "Type the name of a creature you saved, or any monster." },
      { key: "description", label: "Description", kind: "textarea", rows: 3, placeholder: "Soot on every finger, a ring of keys on her belt..." },
    ],
  },
  faction: {
    label: "Faction", plural: "Factions", many: "factions", icon: "banner", color: "rarity-very-rare",
    blurb: "Guilds, cults, noble houses and gangs.",
    fields: [
      { key: "category", label: "Kind of group", kind: "select",
        options: ["Guild", "Cult", "Noble house", "Kingdom", "Gang", "Order", "Other"] },
      { key: "attitude", label: "How they feel about the party", kind: "select", options: ["Friendly", "Neutral", "Hostile"] },
      { key: "goal", label: "What they want", kind: "text", placeholder: "To drown the town in mist" },
      { key: "leader", label: "Led by", kind: "ref", ref: "npc" },
      { key: "base", label: "Based at", kind: "ref", ref: "place" },
      { key: "description", label: "Description", kind: "textarea", rows: 3, placeholder: "They meet at the water's edge at midnight..." },
    ],
  },
  session: {
    label: "Session", plural: "Sessions", many: "sessions", icon: "book", color: "rarity-legendary",
    blurb: "Plan each game night, then jot down what happened.",
    fields: [
      { key: "number", label: "Session number", kind: "number", min: 0, max: 999 },
      { key: "status", label: "Status", kind: "select", options: ["Planned", "Played"] },
      { key: "date", label: "Date", kind: "date" },
      { key: "place", label: "Where it starts", kind: "ref", ref: "place" },
      { key: "start", label: "Strong start", kind: "textarea", rows: 3,
        placeholder: "A lantern bursts in the market square, and cold mist pours into the street...",
        hint: "Open with action, so the players are hooked in the first five minutes." },
      { key: "scenes", label: "Scenes you might run", kind: "textarea", rows: 4,
        placeholder: "**Ask around town.** Pip saw a hooded figure by the lake.\n\n**The lighthouse.** The door is locked from the inside." },
      { key: "encounter", label: "The big fight", kind: "encounter" },
      { key: "treasure", label: "Treasure", kind: "treasure" },
      { key: "recap", label: "What happened", kind: "textarea", rows: 3, placeholder: "Fill this in after you play.",
        hint: "A few lines is plenty. Read it aloud at the start of the next session." },
    ],
  },
  event: {
    label: "Event", plural: "Timeline", many: "events", icon: "hourglass", color: "rarity-artifact",
    blurb: "The history of your world, in order.",
    fields: [
      { key: "year", label: "Year", kind: "number", min: -99999, max: 99999,
        hint: "Only used to put events in order. Use negative numbers for the distant past." },
      { key: "when", label: "When, in words", kind: "text", placeholder: "300 years ago" },
      { key: "description", label: "What happened", kind: "textarea", rows: 4, placeholder: "The first lantern is lit on the shore..." },
    ],
  },
};

export const TYPE_KEYS = Object.keys(ENTRY_TYPES);

// --- Tidying helpers -----------------------------------------------------------------------

const text = (value, max = 4000) => String(value ?? "").replace(/\r\n/g, "\n").trim().slice(0, max);
const line = (value, max = 120) => text(value, max).replace(/\s+/g, " ");
function whole(value, min, max, fallback) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && value !== "" && value !== null ? Math.min(max, Math.max(min, n)) : fallback;
}
const pick = (value, list, fallback = list[0]) => (list.includes(value) ? value : fallback);
let counter = 0;
const newId = () => Date.now().toString(36) + (counter++).toString(36) + Math.random().toString(36).slice(2, 6);

/** One fight row: a monster's name, its Challenge Rating and how many there are. */
export function cleanMonster(raw = {}) {
  return { name: line(raw.name, 60), cr: line(raw.cr, 5), count: whole(raw.count, 1, 30, 1) };
}

/** Make any entry safe to use: right fields, right types, nothing extra. */
export function cleanEntry(raw = {}) {
  const type = pick(raw.type, TYPE_KEYS, "place");
  const entry = { id: line(raw.id, 40) || newId(), type, name: line(raw.name, 80), secret: text(raw.secret) };
  for (const field of ENTRY_TYPES[type].fields) {
    const value = raw[field.key];
    if (field.kind === "select") entry[field.key] = pick(value, field.options);
    else if (field.kind === "number") entry[field.key] = whole(value, field.min, field.max, null);
    else if (field.kind === "textarea") entry[field.key] = text(value);
    else if (field.kind === "encounter") {
      entry.encounter = (Array.isArray(value) ? value : []).map(cleanMonster).filter((m) => m.name || m.cr).slice(0, ENCOUNTER_ROWS);
    } else if (field.kind === "treasure") {
      entry.treasure = (Array.isArray(value) ? value : []).map((t) => line(t, 80)).filter(Boolean).slice(0, TREASURE_ROWS);
    } else entry[field.key] = line(value, field.kind === "date" ? 10 : 160);
  }
  if (type === "session" && entry.number === null) entry.number = 1;
  return entry;
}

/** Make a whole campaign safe to use. Broken references are dropped, so a bad file can't break a page. */
export function cleanCampaign(raw = {}) {
  const c = {
    kind: "campaign",
    id: line(raw.id, 40),
    name: line(raw.name, 80),
    edition: pick(String(raw.edition ?? ""), EDITIONS, "2024"),
    pitch: text(raw.pitch, 400),
    setting: line(raw.setting, 80),
    tone: pick(raw.tone, TONES),
    level: whole(raw.level, 1, 20, 1),
    party_size: whole(raw.party_size, 1, 8, 4),
    players: text(raw.players, 2000),
    house_rules: text(raw.house_rules),
    notes: text(raw.notes),
    entries: [],
  };
  const seen = new Set();
  for (const e of Array.isArray(raw.entries) ? raw.entries : []) {
    if (!e || typeof e !== "object") continue;
    const entry = cleanEntry(e);
    if (seen.has(entry.id)) entry.id = newId();
    seen.add(entry.id);
    c.entries.push(entry);
  }
  // A reference must point at an entry of the right kind (and never at itself).
  for (const entry of c.entries) {
    for (const field of ENTRY_TYPES[entry.type].fields) {
      if (field.kind !== "ref" || !entry[field.key]) continue;
      const target = c.entries.find((t) => t.id === entry[field.key]);
      if (!target || target.type !== field.ref || target.id === entry.id) entry[field.key] = "";
    }
  }
  return c;
}

// --- Forms -------------------------------------------------------------------------------

/** Turn the entry form's values back into an entry. Fight rows arrive as monster_name_0, monster_cr_0... */
export function entryFromForm(type, values, id = "") {
  const raw = { ...values, type, id };
  raw.encounter = Array.from({ length: ENCOUNTER_ROWS }, (_, i) => ({
    name: values[`monster_name_${i}`], cr: values[`monster_cr_${i}`], count: values[`monster_count_${i}`],
  }));
  raw.treasure = Array.from({ length: TREASURE_ROWS }, (_, i) => values[`treasure_${i}`]);
  return cleanEntry(raw);
}

/** The campaign details form only changes the details: the entries stay as they are. */
export function campaignFromForm(campaign, values) {
  return cleanCampaign({ ...campaign, ...values, entries: campaign.entries });
}

// --- Looking things up -----------------------------------------------------------------------

const byName = (a, b) => (a.name || "").localeCompare(b.name || "", undefined, { sensitivity: "base" });

/** The entries of one kind, in the order a person expects to read them. */
export function entriesOf(campaign, type) {
  const list = campaign.entries.filter((e) => e.type === type);
  if (type === "session") return list.sort((a, b) => (a.number ?? 0) - (b.number ?? 0) || byName(a, b));
  if (type === "event") return list.sort((a, b) => (a.year ?? 0) - (b.year ?? 0));
  return list.sort(byName);
}

export const findEntry = (campaign, id) => campaign.entries.find((e) => e.id === id) || null;

/** Find an entry by name, ignoring capitals and extra spaces. Used for [[Name]] links. */
export function findByName(campaign, name) {
  const want = line(name).toLowerCase();
  if (!want) return null;
  return campaign.entries.find((e) => e.name.toLowerCase() === want) || null;
}

/** The name to show for an entry, even when the person hasn't typed one yet. */
export function entryTitle(entry) {
  if (entry.name) return entry.name;
  if (entry.type === "session") return `Session ${entry.number ?? ""}`.trim();
  return `Unnamed ${ENTRY_TYPES[entry.type].label.toLowerCase()}`;
}

/** Short words under an entry's name, like "Quest giver · Halfling lamplighter". */
export function entrySubtitle(entry) {
  const bits = {
    place: [entry.category],
    npc: [entry.role, entry.species],
    faction: [entry.category, entry.attitude],
    session: [`Session ${entry.number}`, entry.status, entry.date && formatDate(entry.date)],
    event: [entry.when || (entry.year !== null ? `Year ${entry.year}` : "")],
  }[entry.type];
  return bits.filter(Boolean).join(" · ");
}

export function formatDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  if (!m) return iso || "";
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** Every entry whose text mentions this one with [[Name]]: the "Mentioned in" list. */
export function mentionsOf(campaign, entry) {
  if (!entry.name) return [];
  const want = entry.name.toLowerCase();
  const pattern = /\[\[([^\]]+)\]\]/g;
  return campaign.entries.filter((other) => {
    if (other.id === entry.id) return false;
    const words = Object.values(other).filter((v) => typeof v === "string").join("\n");
    return [...words.matchAll(pattern)].some((m) => m[1].trim().toLowerCase() === want);
  });
}

/** Every entry that points at this one through a field (a person who lives in this place, say). */
export function linkedFrom(campaign, entry) {
  const found = [];
  for (const other of campaign.entries) {
    for (const field of ENTRY_TYPES[other.type].fields) {
      if (field.kind === "ref" && other[field.key] === entry.id) found.push({ entry: other, label: field.label });
    }
  }
  return found;
}

/** Make a brand new, empty entry of a kind. Sessions get the next number. */
export function blankEntry(campaign, type) {
  const entry = cleanEntry({ type });
  entry.id = "";
  if (type === "session") {
    const numbers = entriesOf(campaign, "session").map((s) => s.number ?? 0);
    entry.number = numbers.length ? Math.max(...numbers) + 1 : 1;
  }
  return entry;
}
