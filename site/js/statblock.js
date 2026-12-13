// Turns an item into a stat block: the formatted card players read.
//
// The order of parts is fixed so every item reads the same way:
//   1. Name
//   2. Type line (category, base item, rarity, attunement)
//   3. Rules text: sentences built from the mechanics fields, then the DM's own text
//   4. Charges
//   5. Curse
//   6. Flavor text, last and quieter
//
// The same list of parts is turned into HTML for the preview, Markdown, and plain text.

import * as S from "./settings.js";
import { displayName, resistanceList, spellList } from "./models.js";

// A part is { text, title, kind }: title is a bold-italic lead-in like "Flame Burst.",
// and kind is "rules", "curse", or "flavor".
const part = (text, title = "", kind = "rules") => ({ text, title, kind });

// --- Small wording helpers --------------------------------------------------------

const is2024 = (item) => item.edition === "2024";
const trim = (value) => String(value ?? "").trim();
const capitalize = (s) => (s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : s);
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** 2024 rules capitalize game terms; 2014 rules write them in lowercase. */
const term = (item, words) => (is2024(item) ? words : words.toLowerCase());

function carryVerb(item) {
  if (["Armor", "Ring"].includes(item.category)) return "wearing";
  if (["Weapon", "Wand", "Staff", "Rod"].includes(item.category)) return "holding";
  return "wearing or carrying";
}

function thing(item) {
  return {
    Weapon: "this magic weapon",
    Armor: "this armor",
    Ring: "this ring",
    Wand: "this wand",
    Staff: "this staff",
    Rod: "this rod",
  }[item.category] || "this item";
}

const actionPhrase = (item) => (is2024(item) ? "take a Magic action" : "use an action");

/** For example: Weapon (Longsword), Rare (Requires Attunement by a Paladin). */
export function typeLine(item) {
  const modern = is2024(item);
  let category = item.category;
  let base = trim(item.base_item);
  if (!modern) {
    category = category === "Wondrous Item" ? "Wondrous item" : category[0] + category.slice(1).toLowerCase();
    base = base.toLowerCase();
  }
  let line = base ? `${category} (${base})` : category;

  if (item.rarity !== "none") {
    line += `, ${modern ? item.rarity : item.rarity.toLowerCase()}`;
    if (item.requires_attunement) {
      let attune = modern ? "Requires Attunement" : "requires attunement";
      let who = trim(item.attunement_by);
      if (who) {
        if (!who.toLowerCase().startsWith("by ")) who = "by " + who;
        attune += " " + (modern ? who : who.toLowerCase());
      }
      line += ` (${attune})`;
    }
  }
  return line;
}

// --- Building the parts -------------------------------------------------------------

/** Sentences written for the DM from the mechanics fields. */
export function generatedParts(item) {
  const parts = [];
  const verb = carryVerb(item);
  const it = thing(item);

  if (item.attack_bonus) {
    parts.push(part(item.category === "Weapon"
      ? `You have a +${item.attack_bonus} bonus to attack and damage rolls made with ${it}.`
      : `While ${verb} ${it}, you have a +${item.attack_bonus} bonus to attack and damage rolls.`));
  }
  if (item.ac_bonus) {
    const ac = is2024(item) ? "Armor Class" : "AC";
    parts.push(part(`You have a +${item.ac_bonus} bonus to ${ac} while ${verb} ${it}.`));
  }
  if (item.save_bonus) {
    parts.push(part(`You have a +${item.save_bonus} bonus to ${term(item, "Saving Throws")} while ${verb} ${it}.`));
  }
  if (item.spell_bonus) {
    parts.push(part(`While ${verb} ${it}, you gain a +${item.spell_bonus} bonus to spell attack rolls ` +
      "and to the saving throw DCs of your spells."));
  }
  if (trim(item.extra_damage_dice)) {
    let type = trim(item.extra_damage_type);
    type = type ? (is2024(item) ? capitalize(type) : type.toLowerCase()) : "";
    const dmg = `${trim(item.extra_damage_dice)} ${type} damage`.replace("  ", " ");
    parts.push(part(item.category === "Weapon"
      ? `When you hit with an attack using ${it}, the target takes an extra ${dmg}.`
      : `While ${verb} ${it}, your weapon attacks deal an extra ${dmg} on a hit.`));
  }
  const resistances = resistanceList(item);
  if (resistances.length) {
    const names = resistances.map((r) => (is2024(item) ? capitalize(r) : r.toLowerCase()));
    const joined = names.length === 1 ? names[0] : names.slice(0, -1).join(", ") + " and " + names.at(-1);
    parts.push(part(`You have ${term(item, "Resistance")} to ${joined} damage while ${verb} ${it}.`));
  }
  if (item.ability_name && item.ability_set_to) {
    const a = item.ability_name;
    const n = item.ability_set_to;
    parts.push(part(`Your ${a} score is ${n} while ${verb} ${it}. It has no effect on you if your ${a} is already ${n} or higher.`));
  }
  const spells = spellList(item);
  if (spells.length) {
    const entries = spells.map((s) => {
      const details = [];
      if (s.level) details.push(`level ${s.level}`);
      if (s.charge_cost) details.push(plural(s.charge_cost, "charge"));
      if (s.save_dc) details.push(`save DC ${s.save_dc}`);
      return trim(s.name) + (details.length ? ` (${details.join(", ")})` : "");
    });
    let text;
    if (item.is_consumable) {
      text = `When you use this item, it casts ${entries.join("; ")}.`;
    } else {
      text = `While ${verb} ${it}, you can ${actionPhrase(item)} to cast ` +
        (entries.length === 1 ? entries[0] : "one of the following spells from it: " + entries.join("; ")) + ".";
      if (item.uses_limit !== "unlimited" && !spells.some((s) => s.charge_cost)) {
        const rest = item.uses_limit === "once per short rest" ? "Short Rest" : "Long Rest";
        text += ` Once you use this property, it can't be used again until you finish a ${term(item, rest)}.`;
      }
    }
    parts.push(part(text, "Spells."));
  }
  if (item.weapon_mastery && is2024(item)) {
    parts.push(part(`This weapon has the ${item.weapon_mastery} mastery property.`, "Mastery."));
  }
  return parts;
}

/**
 * Split the DM's text into paragraphs on blank lines.
 * A paragraph that starts with **Name.** gets that name as a bold-italic title.
 */
export function descriptionParts(text, kind = "rules") {
  const parts = [];
  for (const block of trim(text).split(/\n\s*\n/)) {
    const joined = block.split("\n").map((line) => line.trim()).join(" ").trim();
    if (!joined) continue;
    const match = joined.match(/^\*\*(.+?)\*\*\s*([\s\S]*)$/);
    parts.push(match ? part(match[2], match[1], kind) : part(joined, "", kind));
  }
  return parts;
}

export function chargesPart(item) {
  if (!(item.charges > 0)) return null;
  let text = `This item has ${plural(item.charges, "charge")}.`;
  const amount = trim(item.recharge_amount) || "all";
  if (item.recharge === "dawn") {
    text += ` It regains ${amount} expended charges daily at dawn.`;
  } else if (item.recharge === "short rest" || item.recharge === "long rest") {
    const rest = item.recharge === "short rest" ? "Short Rest" : "Long Rest";
    text += ` It regains ${amount} expended charges when you finish a ${term(item, rest)}.`;
  }
  return part(text, "Charges.");
}

export function buildParts(item) {
  const parts = [...generatedParts(item), ...descriptionParts(item.description)];
  const charges = chargesPart(item);
  if (charges) parts.push(charges);
  if (item.is_cursed && trim(item.curse_text)) {
    const curse = descriptionParts(item.curse_text, "curse");
    if (curse.length && !curse[0].title) curse[0].title = "Curse.";
    parts.push(...curse);
  }
  parts.push(...descriptionParts(item.flavor_text, "flavor"));
  return parts;
}

/** A suggested price based on rarity and edition. */
export function priceHint(item) {
  const table = is2024(item) ? S.PRICE_2024 : S.PRICE_2014;
  if (!(item.rarity in table)) return "";
  let [low, high] = table[item.rarity];
  if (item.is_consumable) {
    low = Math.floor(low / 2);
    high = Math.floor(high / 2);
  }
  const gp = (n) => n.toLocaleString("en-US");
  return low === high ? `${gp(low)} gp` : `${gp(low)} to ${gp(high)} gp`;
}

// --- Rendering ------------------------------------------------------------------------

/** Make text safe to put inside HTML, so a name like <b> shows as text instead of becoming code. */
export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#x27;" })[c]);
}

/** Escape the text, then allow **bold** and *italic*. */
export function inlineHtml(text) {
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>");
}

/** Ready-to-show paragraphs for the preview (see render.js). */
export function toHtmlParts(item) {
  return buildParts(item).map((p) => ({ title: p.title ? inlineHtml(p.title) : "", text: inlineHtml(p.text), kind: p.kind }));
}

export function toMarkdown(item) {
  const lines = [`### ${displayName(item)}`, `*${typeLine(item)}*`, ""];
  for (const p of buildParts(item)) {
    const body = p.title ? `***${p.title}*** ${p.text}` : p.text;
    lines.push(p.kind === "flavor" ? `> *${body}*` : body, "");
  }
  if (trim(item.source_note)) lines.push(`<sub>${trim(item.source_note)}</sub>`);
  return lines.join("\n").trim() + "\n";
}

const plain = (text) => text.replace(/\*+/g, "");

export function toText(item) {
  const lines = [displayName(item).toUpperCase(), typeLine(item), ""];
  for (const p of buildParts(item)) {
    lines.push(p.title ? `${plain(p.title)} ${plain(p.text)}` : plain(p.text), "");
  }
  if (trim(item.source_note)) lines.push(`-- ${trim(item.source_note)}`);
  return lines.join("\n").trim() + "\n";
}
