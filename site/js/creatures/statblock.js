// Turns a creature into a stat block, worded for 2014 (5e) or 2024 (5.5e) rules.
//
// buildStatblock() makes one plain object that describes the whole block:
//   head        name and the "Medium Beast, Unaligned" line
//   top         AC, hit points, speed (and Initiative in 2024)
//   abilities   the six scores with modifiers (and saves in 2024)
//   details     skills, resistances, senses, languages, CR...
//   sections    Traits, Actions, Bonus Actions, Reactions, Legendary Actions
// The HTML preview, Markdown and plain-text exports all read that same object,
// so they always agree.

import { CR_TABLE } from "./settings.js";
import {
  ABILITY_KEYS, ABILITY_NAMES, ABILITY_SHORT, attackMath, castsSpells, spellMath, crRow, displayName, hitDiceText, hitPoints,
  listOf, mod, passivePerception, profBonus, saveBonus, signed, skillList,
} from "./model.js";
import { descriptionParts, escapeHtml, inlineHtml } from "../statblock.js";

const is2024 = (c) => c.edition === "2024";
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const titleCase = (s) => String(s).split(" ").map(cap).join(" ");
const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six"];

/** 2024 capitalizes game terms like damage types and conditions; 2014 writes them in lowercase. */
const gameTerm = (c, word) => (is2024(c) ? titleCase(word.toLowerCase()) : word.toLowerCase());

/** "the wolf" from "Bramble Wolf", used in sentences like "The wolf makes two attacks." */
export function shortName(c) {
  const words = displayName(c).split(/\s+/);
  return words.at(-1).toLowerCase();
}

export function typeLine(c) {
  const modern = is2024(c);
  let type = modern ? c.type : c.type.toLowerCase();
  if (String(c.tags || "").trim()) type += ` (${c.tags.trim()})`;
  let alignment = String(c.alignment || "").trim() || "Unaligned";
  alignment = modern ? titleCase(alignment.toLowerCase()) : alignment.toLowerCase();
  return `${c.size} ${type}, ${alignment}`;
}

// Words the 2024 rules capitalize as game terms but the 2014 rules write in lowercase.
const TERMS_2024 = ["Advantage", "Disadvantage", "Blinded", "Charmed", "Deafened", "Exhaustion", "Frightened", "Grappled",
  "Incapacitated", "Invisible", "Paralyzed", "Petrified", "Poisoned", "Prone", "Restrained", "Stunned", "Unconscious",
  "Cone", "Cube", "Cylinder", "Emanation", "Line", "Sphere", "Hit Points?", "Hit Point", "Long Rest", "Short Rest",
  "Bonus Action", "Reaction", "Climb", "Fly", "Swim", "Burrow", "Blindsight", "Darkvision", "Tremorsense", "Truesight"];
const TERMS_RE = new RegExp(`\\b(${TERMS_2024.join("|")})\\b`, "g");

/** Write text the way the chosen edition does: lowercase those terms for 2014. */
export function editionWords(c, text) {
  return is2024(c) ? text : String(text).replace(TERMS_RE, (w) => w.toLowerCase());
}

const listText = (c, value, sep) => listOf(value).map((t) => gameTerm(c, t)).join(sep);

// --- Actions ------------------------------------------------------------------------

function rechargeLabel(a) {
  return { none: "", "5-6": "Recharge 5–6", "6": "Recharge 6", "1/day": "1/Day", "3/day": "3/Day" }[a.recharge];
}

function damageText(c, a, math) {
  if (!math.average) return "";
  const type = a.damage_type ? ` ${gameTerm(c, a.damage_type)}` : "";
  return `${math.average}${math.formula ? ` (${math.formula})` : ""}${type} damage`;
}

const sentence = (s) => (s && !/[.!?]$/.test(s) ? s + "." : s);

/** The words of one attack, like "Melee Attack Roll: +5, reach 5 ft. Hit: 7 (1d8 + 3) Slashing damage." */
export function attackText(c, a) {
  const math = attackMath(c, a);
  const damage = damageText(c, a, math);
  const effect = editionWords(c, sentence(a.effect));
  if (a.kind === "save") {
    const save = ABILITY_NAMES[a.save];
    const target = editionWords(c, a.target) || (is2024(c) ? "one creature the " + shortName(c) + " can see within 30 feet" : "Each creature in the area");
    if (is2024(c)) {
      let text = `*${save} Saving Throw:* DC ${math.dc}, ${target}.`;
      text += ` *Failure:* ${[damage ? damage + "." : "", effect].filter(Boolean).join(" ") || "The effect takes hold."}`;
      if (damage && a.half_on_success) text += " *Success:* Half damage.";
      return text;
    }
    let text = `${cap(target)} must make a DC ${math.dc} ${save} saving throw`;
    if (damage) {
      text += `, taking ${damage} on a failed save`;
      text += a.half_on_success ? ", or half as much damage on a successful one." : ".";
    } else {
      text += ".";
    }
    return effect ? `${text} ${effect}` : text;
  }
  const ranged = a.kind === "ranged";
  const distance = a.reach || (ranged ? "80/320 ft." : "5 ft.");
  const hit = [damage ? damage + "." : "", effect].filter(Boolean).join(" ") || "The target is hit.";
  if (is2024(c)) {
    return `*${ranged ? "Ranged" : "Melee"} Attack Roll:* ${signed(math.toHit)}, ${ranged ? "range" : "reach"} ${sentence(distance)} *Hit:* ${hit}`;
  }
  const target = a.target || "one target";
  return `*${ranged ? "Ranged" : "Melee"} Weapon Attack:* ${signed(math.toHit)} to hit, ${ranged ? "range" : "reach"} ${distance}, ${target}. *Hit:* ${hit}`;
}

/** "The wolf makes two Bite attacks." when it attacks more than once a turn. */
export function multiattackText(c) {
  const regular = c.attacks.filter((a) => a.name && a.recharge === "none" && a.uses > 0);
  const total = regular.reduce((n, a) => n + a.uses, 0);
  if (total < 2) return "";
  const who = `The ${shortName(c)}`;
  const count = (n) => NUMBER_WORDS[n] || String(n);
  if (is2024(c)) {
    const parts = regular.map((a) => `${count(a.uses)} ${a.name} attack${a.uses > 1 ? "s" : ""}`);
    return `${who} makes ${parts.length === 1 ? parts[0] : parts.slice(0, -1).join(", ") + " and " + parts.at(-1)}.`;
  }
  if (regular.length === 1) {
    return `${who} makes ${count(total)} ${regular[0].name.toLowerCase()} attacks.`;
  }
  const parts = regular.map((a) => `${count(a.uses)} with its ${a.name.toLowerCase()}`);
  return `${who} makes ${count(total)} attacks: ${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}.`;
}

/**
 * The spellcasting entry. 2014 puts it with the traits as "Innate Spellcasting";
 * 2024 puts it with the actions as "Spellcasting". Spell names are written in italics.
 */
export function spellcastingPart(c) {
  if (!castsSpells(c)) return null;
  const m = spellMath(c);
  const ability = ABILITY_NAMES[c.spell_ability];
  const spells = (value) => listOf(value).map((name) => `*${is2024(c) ? titleCase(name) : name.toLowerCase()}*`).join(", ");
  const groups = is2024(c)
    ? [["At Will", c.spells_at_will], ["3/Day Each", c.spells_3day], ["1/Day Each", c.spells_1day]]
    : [["At will", c.spells_at_will], ["3/day each", c.spells_3day], ["1/day each", c.spells_1day]];
  const lists = groups.filter(([, v]) => listOf(v).length).map(([label, v]) => `**${label}:** ${spells(v)}`);
  const who = `The ${shortName(c)}`;
  const intro = is2024(c)
    ? `${who} casts one of the following spells, requiring no Material components and using ${ability} as the spellcasting ability (spell save DC ${m.dc}, ${signed(m.toHit)} to hit with spell attacks):`
    : `${who}'s innate spellcasting ability is ${ability} (spell save DC ${m.dc}, ${signed(m.toHit)} to hit with spell attacks). It can innately cast the following spells, requiring no material components:`;
  return { title: is2024(c) ? "Spellcasting." : "Innate Spellcasting.", text: intro, lists };
}

// --- The whole block ---------------------------------------------------------------

export function buildStatblock(c) {
  const modern = is2024(c);
  const row = crRow(c);
  const pb = profBonus(c);

  const top = [];
  top.push([modern ? "AC" : "Armor Class", modern || !c.ac_note.trim() ? String(c.ac) : `${c.ac} (${c.ac_note.trim()})`]);
  if (modern) top.push(["Initiative", `${signed(mod(c.dex))} (${10 + mod(c.dex)})`]);
  top.push([modern ? "HP" : "Hit Points", `${hitPoints(c)} (${hitDiceText(c)})`]);
  top.push(["Speed", editionWords(c, String(c.speed || "").trim() || "0 ft.")]);

  const abilities = ABILITY_KEYS.map((key) => ({
    key, label: key.toUpperCase(), score: c[key], mod: signed(mod(c[key])), save: signed(saveBonus(c, key)),
    proficient: c.saves.includes(key),
  }));

  const details = [];
  const skills = skillList(c).known.map((s) => `${s.name} ${signed(s.bonus)}`).join(", ");
  if (!modern && c.saves.length) {
    details.push(["Saving Throws", c.saves.map((k) => `${ABILITY_SHORT[k]} ${signed(saveBonus(c, k))}`).join(", ")]);
  }
  if (skills) details.push(["Skills", skills]);
  if (modern) {
    if (listOf(c.vulnerabilities).length) details.push(["Vulnerabilities", listText(c, c.vulnerabilities, ", ")]);
    if (listOf(c.resistances).length) details.push(["Resistances", listText(c, c.resistances, ", ")]);
    const immune = [listText(c, c.immunities, ", "), listText(c, c.condition_immunities, ", ")].filter(Boolean);
    if (immune.length) details.push(["Immunities", immune.join("; ")]);
  } else {
    if (listOf(c.vulnerabilities).length) details.push(["Damage Vulnerabilities", listText(c, c.vulnerabilities, ", ")]);
    if (listOf(c.resistances).length) details.push(["Damage Resistances", listText(c, c.resistances, ", ")]);
    if (listOf(c.immunities).length) details.push(["Damage Immunities", listText(c, c.immunities, ", ")]);
    if (listOf(c.condition_immunities).length) details.push(["Condition Immunities", listText(c, c.condition_immunities, ", ")]);
  }
  const senses = editionWords(c, String(c.senses || "").trim());
  const passive = `${modern ? "Passive" : "passive"} Perception ${passivePerception(c)}`;
  details.push(["Senses", senses ? `${senses}${modern ? ";" : ","} ${passive}` : passive]);
  details.push(["Languages", String(c.languages || "").trim() || (modern ? "None" : "—")]);
  const xp = row.xp.toLocaleString("en-US");
  details.push(modern ? ["CR", `${row.cr} (XP ${xp}; PB ${signed(pb)})`] : ["Challenge", `${row.cr} (${xp} XP)`]);

  // Sections of named paragraphs.
  const parts = (text) => descriptionParts(editionWords(c, text));
  const spellcasting = spellcastingPart(c);
  const traits = parts(c.traits);
  if (spellcasting && !modern) traits.push(spellcasting);
  const actions = [];
  const multi = multiattackText(c);
  if (multi) actions.push({ title: "Multiattack.", text: multi });
  for (const a of c.attacks) {
    if (!a.name) continue;
    const recharge = rechargeLabel(a);
    actions.push({ title: `${a.name}${recharge ? ` (${recharge})` : ""}.`, text: attackText(c, a) });
  }
  if (spellcasting && modern) actions.push(spellcasting);
  actions.push(...parts(c.actions_text));

  const sections = [
    { name: "Traits", parts: traits },
    { name: "Actions", parts: actions },
    { name: "Bonus Actions", parts: parts(c.bonus_actions) },
    { name: "Reactions", parts: parts(c.reactions) },
    { name: "Legendary Actions", parts: parts(c.legendary) },
  ].filter((s) => s.parts.length);

  return {
    name: displayName(c),
    type: typeLine(c),
    top, abilities, details, sections,
    flavor: descriptionParts(c.flavor_text, "flavor"),
    credit: String(c.source_note || "").trim(),
    modern,
  };
}

// --- Rendering ------------------------------------------------------------------------

export function statblockHtml(c) {
  const b = buildStatblock(c);
  const line = ([label, value]) => `<p class="cs-line"><strong>${escapeHtml(label)}</strong> ${inlineHtml(value)}</p>`;
  const tier = crTierClass(c.cr);

  let abilities;
  if (b.modern) {
    // 2024 style: each score shows its modifier and its saving throw.
    abilities = `<div class="cs-abilities cs-abilities-2024">${b.abilities.map((a) => `
      <div class="cs-ability${a.proficient ? " is-proficient" : ""}">
        <span class="cs-ab-name">${a.label}</span><span class="cs-ab-score">${a.score}</span>
        <span class="cs-ab-mod"><small>Mod</small>${a.mod}</span><span class="cs-ab-save"><small>Save</small>${a.save}</span>
      </div>`).join("")}</div>`;
  } else {
    abilities = `<div class="cs-abilities">${b.abilities.map((a) => `
      <div class="cs-ability"><span class="cs-ab-name">${a.label}</span><span class="cs-ab-score">${a.score} (${a.mod})</span></div>`).join("")}</div>`;
  }

  const sections = b.sections.map((s) => `
    <h3 class="cs-section">${s.name}</h3>
    ${s.parts.map((p) => `<p class="statblock-part">${p.title ? `<strong><em>${inlineHtml(p.title)}</em></strong> ` : ""}${inlineHtml(p.text)}</p>` +
      (p.lists || []).map((l) => `<p class="statblock-part cs-spell-list">${inlineHtml(l)}</p>`).join("")).join("")}`).join("");
  const flavor = b.flavor.map((p) => `<p class="statblock-part part-flavor">${inlineHtml(p.text)}</p>`).join("");

  return `
<article class="statblock creature-block ${tier}">
  <span class="statblock-ribbon" aria-hidden="true"></span>
  <header class="statblock-head">
    <h2 class="statblock-name">${escapeHtml(b.name)}</h2>
    <p class="statblock-type">${escapeHtml(b.type)}</p>
  </header>
  <div class="statblock-rule" aria-hidden="true"></div>
  <div class="cs-top">${b.top.map(line).join("")}</div>
  <div class="statblock-rule" aria-hidden="true"></div>
  ${abilities}
  <div class="statblock-rule" aria-hidden="true"></div>
  <div class="cs-details">${b.details.map(line).join("")}</div>
  ${sections}
  ${flavor}
  ${b.credit ? `<p class="statblock-credit">${escapeHtml(b.credit)}</p>` : ""}
</article>`;
}

/** Color a creature by how tough it is, reusing the item rarity colors. */
export function crTierClass(cr) {
  const index = CR_TABLE.findIndex((r) => r.cr === String(cr));
  if (index <= 3) return "rarity-common"; // CR 0 to 1/2
  if (index <= 7) return "rarity-uncommon"; // CR 1 to 4
  if (index <= 13) return "rarity-rare"; // CR 5 to 10
  if (index <= 19) return "rarity-very-rare"; // CR 11 to 16
  return "rarity-legendary"; // CR 17+
}

export function toMarkdown(c) {
  const b = buildStatblock(c);
  const lines = [`## ${b.name}`, `*${b.type}*`, "", "---", ""];
  for (const [label, value] of b.top) lines.push(`**${label}** ${value}  `);
  lines.push("", "---", "");
  if (b.modern) {
    lines.push("| | Score | Mod | Save |", "|:--|:-:|:-:|:-:|");
    for (const a of b.abilities) lines.push(`| **${a.label}** | ${a.score} | ${a.mod} | ${a.save} |`);
  } else {
    lines.push(`| ${b.abilities.map((a) => a.label).join(" | ")} |`, `|${b.abilities.map(() => ":-:").join("|")}|`);
    lines.push(`| ${b.abilities.map((a) => `${a.score} (${a.mod})`).join(" | ")} |`);
  }
  lines.push("", "---", "");
  for (const [label, value] of b.details) lines.push(`**${label}** ${value}  `);
  for (const s of b.sections) {
    lines.push("", `### ${s.name}`, "");
    for (const p of s.parts) {
      lines.push(p.title ? `***${p.title}*** ${p.text}` : p.text, "");
      for (const l of p.lists || []) lines.push(l + "  ");
      if (p.lists) lines.push("");
    }
  }
  for (const p of b.flavor) lines.push("", `> *${p.text}*`);
  if (b.credit) lines.push("", `<sub>${b.credit}</sub>`);
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
}

const plain = (text) => String(text).replace(/\*+/g, "");

export function toText(c) {
  const b = buildStatblock(c);
  const lines = [b.name.toUpperCase(), b.type, ""];
  for (const [label, value] of b.top) lines.push(`${label} ${value}`);
  lines.push("");
  lines.push(b.abilities.map((a) => `${a.label} ${a.score} (${a.mod})`).join("  "));
  lines.push("");
  for (const [label, value] of b.details) lines.push(`${label} ${value}`);
  for (const s of b.sections) {
    lines.push("", s.name.toUpperCase());
    for (const p of s.parts) {
      lines.push(p.title ? `${plain(p.title)} ${plain(p.text)}` : plain(p.text));
      for (const l of p.lists || []) lines.push("  " + plain(l));
    }
  }
  for (const p of b.flavor) lines.push("", plain(p.text));
  if (b.credit) lines.push("", `-- ${b.credit}`);
  return lines.join("\n").trim() + "\n";
}
