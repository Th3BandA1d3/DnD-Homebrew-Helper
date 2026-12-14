// Turns campaign entries into pages you can read: the parchment "lore page" in the
// preview, and the Markdown binder you can download.
//
// Linking: write [[Name]] in any text box and it becomes a link to the entry with
// that name. If nothing has that name yet, it shows dotted, as a reminder to add it.

import { escapeHtml as esc, inlineHtml } from "../statblock.js";
import { encounterDifficulty, xpForCR } from "./check.js";
import {
  ENTRY_TYPES, TYPE_KEYS, entriesOf, entrySubtitle, entryTitle, findByName, findEntry, formatDate, linkedFrom, mentionsOf,
} from "./model.js";

export const entryHref = (campaign, entry) => `#/campaign/${encodeURIComponent(campaign.id)}/entry/${encodeURIComponent(entry.id)}`;

/** Escape text, allow **bold** and *italic*, and turn [[Name]] into links. One line only. */
export function linkedInline(text, campaign) {
  return String(text ?? "").split(/\[\[([^\]\n]+)\]\]/).map((part, i) => {
    if (i % 2 === 0) return inlineHtml(part);
    const target = findByName(campaign, part);
    return target && target.id
      ? `<a class="lore-link" href="${entryHref(campaign, target)}">${esc(part.trim())}</a>`
      : `<span class="lore-missing" title="Nothing called “${esc(part.trim())}” yet">${esc(part.trim())}</span>`;
  }).join("");
}

/** Several paragraphs: a blank line starts a new paragraph, a single line break stays a line break. */
export function linkedParagraphs(text, campaign, cls = "statblock-part") {
  return String(text ?? "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
    .map((p) => `<p class="${cls}">${p.split("\n").map((l) => linkedInline(l, campaign)).join("<br>")}</p>`).join("");
}

/** Find a saved creature or item by name, so a fight or treasure can link to it. */
const findSaved = (list, name) => list.find((x) => x.name && x.name.toLowerCase() === String(name).trim().toLowerCase());

export function difficultyHtml(d) {
  if (d.rating === "none") return "";
  const fmt = (n) => n.toLocaleString("en-US");
  return `<div class="fight-meter fight-${d.rating}">
    <p class="fight-verdict"><strong>${esc(d.words)}</strong> · ${fmt(d.xp)} XP</p>
    <p class="fight-budget">Budget for this party: Low ${fmt(d.budget.low)}, Moderate ${fmt(d.budget.moderate)}, High ${fmt(d.budget.high)}</p>
  </div>`;
}

/**
 * The parchment page for one entry.
 * `library` holds the creatures and items saved on this device: { creatures: [...], items: [...] }.
 */
export function entryPageHtml(campaign, entry, library = { creatures: [], items: [] }) {
  const type = ENTRY_TYPES[entry.type];
  const facts = [];
  const sections = [];
  for (const field of type.fields) {
    const value = entry[field.key];
    if (field.kind === "ref") {
      const target = value && findEntry(campaign, value);
      if (target) facts.push([field.label, `<a class="lore-link" href="${entryHref(campaign, target)}">${esc(entryTitle(target))}</a>`]);
    } else if (field.kind === "creature") {
      if (!value) continue;
      const saved = findSaved(library.creatures, value);
      facts.push([field.label, saved
        ? `<a class="lore-link" href="#/creature/${encodeURIComponent(saved.id)}">${esc(value)}</a> (CR ${esc(saved.cr)})`
        : esc(value)]);
    } else if (field.kind === "text") {
      if (value) facts.push([field.label, linkedInline(value, campaign)]);
    } else if (field.kind === "textarea") {
      if (value) sections.push(`<h3 class="lore-heading">${esc(field.label)}</h3>${linkedParagraphs(value, campaign)}`);
    } else if (field.kind === "encounter" && value.length) {
      const d = encounterDifficulty(value, campaign.level, campaign.party_size);
      const rows = value.map((m) => {
        const saved = findSaved(library.creatures, m.name);
        const name = saved ? `<a class="lore-link" href="#/creature/${encodeURIComponent(saved.id)}">${esc(m.name)}</a>` : esc(m.name || "A monster");
        const xp = xpForCR(m.cr);
        return `<tr><td>${m.count} × ${name}</td><td>${m.cr ? `CR ${esc(m.cr)}` : "?"}</td><td>${xp === null ? "?" : (xp * m.count).toLocaleString("en-US")}</td></tr>`;
      }).join("");
      sections.push(`<h3 class="lore-heading">${esc(field.label)}</h3>
        <table class="lore-table"><thead><tr><th>Monsters</th><th>CR</th><th>XP</th></tr></thead><tbody>${rows}</tbody></table>
        ${difficultyHtml(d)}`);
    } else if (field.kind === "treasure" && value.length) {
      const items = value.map((t) => {
        const saved = findSaved(library.items, t);
        return `<li>${saved ? `<a class="lore-link" href="#/item/${encodeURIComponent(saved.id)}">${esc(t)}</a>` : linkedInline(t, campaign)}</li>`;
      }).join("");
      sections.push(`<h3 class="lore-heading">${esc(field.label)}</h3><ul class="lore-list">${items}</ul>`);
    }
  }
  if (entry.type === "session" && entry.date) facts.unshift(["Date", esc(formatDate(entry.date))]);

  const secret = entry.secret
    ? `<div class="lore-secret"><p class="lore-secret-label">DM only</p>${linkedParagraphs(entry.secret, campaign)}</div>`
    : "";

  // Connections: everything that points here, by a field or by a [[link]].
  const links = entry.id ? linkedFrom(campaign, entry) : [];
  const mentions = entry.id ? mentionsOf(campaign, entry).filter((m) => !links.some((l) => l.entry.id === m.id)) : [];
  const connections = [
    ...links.map((l) => `<li><a class="lore-link" href="${entryHref(campaign, l.entry)}">${esc(entryTitle(l.entry))}</a> <small>${esc(l.label.toLowerCase())}</small></li>`),
    ...mentions.map((m) => `<li><a class="lore-link" href="${entryHref(campaign, m)}">${esc(entryTitle(m))}</a> <small>mentions it</small></li>`),
  ];

  const empty = !facts.length && !sections.length && !secret
    ? '<p class="statblock-empty">Fill in the form and this page writes itself.</p>' : "";

  return `
<article class="statblock lore-page ${type.color}">
  <span class="statblock-ribbon" aria-hidden="true"></span>
  <header class="statblock-head">
    <h2 class="statblock-name">${esc(entryTitle(entry))}</h2>
    <p class="statblock-type">${esc([type.label, entrySubtitle(entry)].filter(Boolean).join(" · "))}</p>
  </header>
  <div class="statblock-rule" aria-hidden="true"></div>
  ${facts.length ? `<dl class="lore-facts">${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join("")}</dl>` : ""}
  <div class="lore-body">${sections.join("")}</div>
  ${secret}${empty}
  ${connections.length ? `<div class="lore-connections"><h3 class="lore-heading">Connections</h3><ul class="lore-list">${connections.join("")}</ul></div>` : ""}
</article>`;
}

// --- Markdown binder -------------------------------------------------------------------------

/** Plain text version of a field for Markdown: [[Name]] links become bold names. */
const mdText = (text) => String(text ?? "").replace(/\[\[([^\]\n]+)\]\]/g, "**$1**");

/**
 * The whole campaign as one Markdown file.
 * With secrets: false, it's a player handout: no DM-only notes, no fights, no planned sessions.
 */
export function toMarkdown(campaign, { secrets = true } = {}) {
  const c = campaign;
  const out = [`# ${c.name || "Untitled campaign"}`, ""];
  if (c.pitch) out.push(`*${mdText(c.pitch)}*`, "");
  const details = [
    ["Setting", c.setting], ["Tone", c.tone], ["Rules", `D&D 5e (${c.edition})`],
    ["Party", `${c.party_size} characters, level ${c.level}`],
  ].filter(([, v]) => v);
  for (const [k, v] of details) out.push(`**${k}:** ${v}  `);
  out.push("");
  if (c.players) out.push("## The party", "", ...c.players.split("\n").filter(Boolean).map((p) => `- ${mdText(p)}`), "");
  if (c.house_rules) out.push("## House rules", "", mdText(c.house_rules), "");
  if (secrets && c.notes) out.push("## DM notes", "", mdText(c.notes), "");

  for (const key of TYPE_KEYS) {
    const type = ENTRY_TYPES[key];
    let list = entriesOf(c, key);
    if (!secrets && key === "session") list = list.filter((s) => s.status === "Played");
    if (!list.length) continue;
    out.push(`## ${type.plural}`, "");
    for (const e of list) {
      out.push(`### ${entryTitle(e)}`);
      const sub = entrySubtitle(e);
      if (sub) out.push(`*${sub}*`);
      out.push("");
      for (const field of type.fields) {
        const v = e[field.key];
        if (field.kind === "ref") {
          const t = v && findEntry(c, v);
          if (t) out.push(`**${field.label}:** ${entryTitle(t)}  `);
        } else if (field.kind === "text" || field.kind === "creature") {
          if (v) out.push(`**${field.label}:** ${mdText(v)}  `);
        } else if (field.kind === "textarea") {
          if (v && (secrets || !(key === "session" && field.key !== "recap"))) out.push("", `**${field.label}**`, "", mdText(v));
        } else if (field.kind === "encounter" && v.length && secrets) {
          const d = encounterDifficulty(v, c.level, c.party_size);
          out.push("", `**${field.label}** (${d.words}, ${d.xp.toLocaleString("en-US")} XP)`, "",
            ...v.map((m) => `- ${m.count} × ${m.name || "A monster"}${m.cr ? ` (CR ${m.cr})` : ""}`));
        } else if (field.kind === "treasure" && v.length && secrets) {
          out.push("", `**${field.label}**`, "", ...v.map((t) => `- ${mdText(t)}`));
        }
      }
      if (secrets && e.secret) out.push("", `> **DM only:** ${mdText(e.secret).replace(/\n/g, "\n> ")}`);
      out.push("");
    }
  }
  out.push("---", "*Made with Homebrew Helper*");
  return out.join("\n").replace(/\n{3,}/g, "\n\n") + "\n";
}

/** A file name made from the campaign name: "The Lanterns of Hollowmere" -> "the-lanterns-of-hollowmere". */
export function slug(name) {
  return String(name || "campaign").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "campaign";
}
