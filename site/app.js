// Homebrew Helper: the page itself.
//
// How the pieces fit:
//   - The js/ folder is the brain: balance checks, stat-block wording, exports.
//     engine.js is its front door.
//   - This file is the hands: it draws the pages, listens for typing,
//     saves items on this device, and starts downloads.

import * as M from "./js/models.js";
import * as S from "./js/settings.js";
import { GLOSSARY } from "./js/glossary.js";
import { STARTERS } from "./js/starters.js";
import { SPELL_ROWS, cleanItem, itemFromForm } from "./js/forms.js";
import { exportItem, preview, starterItem, summaries } from "./js/engine.js";

const STORE_KEY = "homebrew-helper.items"; // where items live in the browser's storage

// Choice lists and text the page needs to draw the form.
const META = {
  editions: M.EDITIONS,
  categories: M.CATEGORIES,
  rarities: M.RARITIES,
  recharges: M.RECHARGES,
  uses_limits: M.USES_LIMITS,
  masteries: M.MASTERY_OPTIONS,
  abilities: M.ABILITIES,
  spell_rows: SPELL_ROWS,
  glossary: GLOSSARY,
  starters: Object.entries(STARTERS).map(([key, s]) => ({
    key, label: s.label, blurb: s.blurb, icon: s.icon, rarity: s.fields.rarity || "none", category: s.fields.category,
  })),
};

const app = document.getElementById("app");

// ---------------------------------------------------------------------------
// Routing: the part of the address after # decides which page to show.
//   #/                 home
//   #/new?starter=wand a new item from a template
//   #/item/abc123      a saved item
//   #/about            how it works
// Using # means GitHub Pages only ever serves one file: index.html.
// ---------------------------------------------------------------------------

function route() {
  const hash = location.hash.replace(/^#/, "") || "/";
  const [path, query] = hash.split("?");
  const params = new URLSearchParams(query || "");
  window.scrollTo({ top: 0 });

  if (path === "/new") {
    const item = starterItem(params.get("starter") || "", params.get("edition") || "2024");
    showBuilder(item, false);
  } else if (path.startsWith("/item/")) {
    const item = loadItems().find((i) => i.id === path.slice(6));
    if (item) showBuilder(item, true);
    else showNotFound();
  } else if (path === "/about") {
    showAbout();
  } else {
    showHome();
  }
}

function setPage(name, mainClass) {
  document.body.dataset.page = name;
  app.className = mainClass;
  app.removeAttribute("data-view");
  // Highlight the top-bar link for the page you're on.
  const current = { home: "#/", about: "#/about" }[name];
  document.querySelectorAll(".topbar nav a").forEach((link) => {
    if (link.getAttribute("href") === current) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
}

// ---------------------------------------------------------------------------
// Saving on this device (localStorage: a small storage box every browser has)
// ---------------------------------------------------------------------------

function loadItems() {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveItems(items) {
  localStorage.setItem(STORE_KEY, JSON.stringify(items));
}

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

// Make text safe to put inside HTML (so a name like <b> shows as text).
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// A game term with a tooltip, using definitions from glossary.py.
function term(name, label) {
  return `<span class="term" tabindex="0" data-tip="${esc(META.glossary[name] || "")}">${esc(label || name)}</span>`;
}

function options(list, current, blankLabel = "(none)") {
  return list.map((v) => `<option value="${esc(v)}" ${String(v) === String(current ?? "") ? "selected" : ""}>${esc(v || blankLabel)}</option>`).join("");
}

function rarityClass(rarity) {
  return "rarity-" + String(rarity).toLowerCase().replace(/ /g, "-");
}

const rarityLabel = (rarity) => (rarity === "none" ? "Mundane" : rarity);
const rarityPill = (rarity) => `<span class="rarity-pill ${rarityClass(rarity)}">${esc(rarityLabel(rarity))}</span>`;

// Small line icons drawn for this app (24 x 24 grid, drawn in the text color).
const ICON_PATHS = {
  sword: '<path d="M20 4v3L9.5 17.5l-3-3L17 4z"/><path d="M5 13l6 6M7.5 16.5 4 20"/>',
  shield: '<path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6z"/><path d="M12 7.5v9M8.5 11h7"/>',
  flask: '<path d="M9.5 3h5M10.5 3v5.5L5.6 17a2.4 2.4 0 0 0 2.1 3.5h8.6a2.4 2.4 0 0 0 2.1-3.5l-4.9-8.5V3"/><path d="M7.4 14.5h9.2"/>',
  wand: '<path d="M4 20 14 10"/><path d="M17 2.5l1 3.5 3.5 1-3.5 1-1 3.5-1-3.5-3.5-1 3.5-1z"/>',
  amulet: '<path d="M6 3c0 5 2.5 8 6 9 3.5-1 6-4 6-9"/><path d="M12 12l3 4-3 4.5L9 16z"/>',
  hammer: '<path d="M11.5 7.5l4-4 5 5-4 4z"/><path d="M14 10 4.5 19.5"/>',
  ring: '<circle cx="12" cy="14.5" r="5.5"/><path d="M10 5.5 12 3l2 2.5L12 9z"/>',
  staff: '<path d="M6 21 15 8"/><circle cx="16.5" cy="5.5" r="2.5"/>',
  rod: '<path d="M4.5 19.5l9-9"/><path d="M13 7l4 4 3-3-4-4z"/>',
  scroll: '<path d="M8 4h10a2 2 0 0 1 0 4h-2v10a2 2 0 0 1-2 2H6a2 2 0 0 1 0-4h2z"/><path d="M11 10.5h2.5M11 13.5h2.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  sparkle: '<path d="M12 3l1.8 5.7 5.7 1.8-5.7 1.8L12 18l-1.8-5.7-5.7-1.8 5.7-1.8z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  upload: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
};
const CATEGORY_ICON = {
  Weapon: "sword", Armor: "shield", Potion: "flask", Wand: "wand", "Wondrous Item": "amulet",
  "Mundane Gear": "hammer", Ring: "ring", Staff: "staff", Rod: "rod", Scroll: "scroll",
};
function icon(name) {
  return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICON_PATHS[name] || ICON_PATHS.amulet}</svg>`;
}

let toastTimer;
function toast(message) {
  const el = document.getElementById("toast");
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 2400);
}

function download(filename, text, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------------------------------------------------------------------------
// Home page
// ---------------------------------------------------------------------------

function showHome() {
  setPage("home", "page");
  const saved = loadItems();
  const list = summaries(saved);
  const starters = META.starters.map((s) => `
    <a class="starter ${rarityClass(s.rarity)}" href="#/new?starter=${s.key}">
      <span class="starter-icon">${icon(CATEGORY_ICON[s.category])}</span>
      ${rarityPill(s.rarity)}
      <span class="starter-label">${esc(s.label)}</span>
      <span class="starter-blurb">${esc(s.blurb)}</span>
      <span class="starter-go" aria-hidden="true">Use template ${icon("arrow")}</span>
    </a>`).join("");
  const rows = list.length
    ? `<ul class="item-list">${list.map((s, i) => {
        const item = M.makeItem(saved[i]);
        return `
        <li><a class="item-card ${s.rarityClass}" href="#/item/${encodeURIComponent(s.id)}">
          <span class="item-icon">${icon(CATEGORY_ICON[item.category])}</span>
          <span class="item-name">${esc(s.name)}</span>
          <span class="item-meta">${esc(item.category)} · ${esc(item.edition)} rules</span>
          <span class="item-tags">
            ${rarityPill(item.rarity)}
            <span class="item-verdict"><span class="light light-${s.verdict}" aria-hidden="true"></span>${esc(s.verdictText)}</span>
          </span>
        </a></li>`;
      }).join("")}</ul>`
    : `<div class="empty-state">
        <span class="empty-icon">${icon("sparkle")}</span>
        <p class="empty-title">No saved items yet</p>
        <p class="empty">Pick a template above to make your first one.</p>
      </div>`;

  app.innerHTML = `
    <section class="hero hero-home">
      <div class="hero-copy">
        <p class="eyebrow">Magic item forge · 5e and 5.5e</p>
        <h1>Turn your homebrew items into <span class="nowrap">table-ready</span> stat blocks.</h1>
        <p class="lead">Describe an item, and Homebrew Helper checks its balance against the official rarity
          guidelines, explains anything that looks off in plain words, and formats a clean stat block for
          2014 (5e) or 2024 (5.5e) rules.</p>
        <div class="hero-actions">
          <a class="btn btn-lg" href="#/new">${icon("sparkle")} Forge a new item</a>
          <a class="btn btn-outline btn-lg" href="#/about">How it works</a>
        </div>
        <ul class="hero-points">
          <li>Balance check</li><li>Plain-word advice</li><li>Markdown export</li>
        </ul>
      </div>
      <div class="hero-art" aria-hidden="true"><img src="icon.svg" alt="" width="196" height="196"></div>
    </section>
    <section>
      <div class="section-head">
        <div><h2 class="section-title">Start from a template</h2>
          <p class="section-sub">Pick a ready-made item, then change anything you like.</p></div>
      </div>
      <div class="starter-grid">${starters}
        <a class="starter starter-blank" href="#/new">
          <span class="starter-icon">${icon("plus")}</span>
          <span class="starter-label">Blank item</span>
          <span class="starter-blurb">Start from scratch.</span>
          <span class="starter-go" aria-hidden="true">Start blank ${icon("arrow")}</span>
        </a>
      </div>
    </section>
    <section>
      <div class="section-head">
        <div><h2 class="section-title">My items</h2>
          <p class="section-sub">Tap an item to edit it, export it, or check its balance again.</p></div>
        ${list.length ? `<span class="count-badge">${list.length} saved</span>` : ""}
      </div>
      ${rows}
      <div class="data-panel">
        <div>
          <p class="data-title">Your items stay on this device</p>
          <p class="hint">Items are saved in this browser on this device. Back them up to move them to another phone or computer.</p>
        </div>
        <div class="backup-row">
          <button type="button" class="btn-ghost" id="backup" ${list.length ? "" : "disabled"}>${icon("download")} Back up all items</button>
          <label class="btn-ghost" id="restore-label" tabindex="0" role="button">${icon("upload")} Restore from a backup<input type="file" id="restore" accept="application/json,.json" hidden></label>
        </div>
      </div>
    </section>`;

  // The restore "button" is a label around a hidden file picker; let the keyboard open it too.
  document.getElementById("restore-label").addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      document.getElementById("restore").click();
    }
  });
  document.getElementById("backup").addEventListener("click", () => {
    download("homebrew-items-backup.json", JSON.stringify(loadItems(), null, 2), "application/json");
  });
  document.getElementById("restore").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const incoming = JSON.parse(await file.text());
      if (!Array.isArray(incoming)) throw new Error("not a list");
      const items = loadItems();
      const known = new Set(items.map((i) => i.id));
      let added = 0;
      for (const raw of incoming) {
        if (!raw || typeof raw !== "object") continue;
        // Run each item through the form cleaner so a bad file can't break anything.
        const item = cleanItem(raw);
        item.id = raw.id && !known.has(raw.id) ? String(raw.id) : newId();
        items.push(item);
        added++;
      }
      saveItems(items);
      toast(`Restored ${added} item${added === 1 ? "" : "s"}`);
      showHome();
    } catch {
      toast("That file isn't a Homebrew Helper backup");
    }
  });
}

// ---------------------------------------------------------------------------
// The item builder
// ---------------------------------------------------------------------------

// Read every field of the form into a plain object, like { name: "...", rarity: "Rare" }.
// A checkbox only shows up when it's ticked, which is how forms.js reads it.
function readForm() {
  const form = document.getElementById("item-form");
  return Object.fromEntries(new FormData(form).entries());
}

function builderHTML(item, isSaved) {
  const spells = Array.from({ length: META.spell_rows }, (_, i) => item.spells[i] || { name: "", level: 0, charge_cost: 0, save_dc: null });
  const placeholders = ["Fire Bolt", "Cure Wounds", "Fireball"];
  const num = (v) => (v === null || v === undefined ? "" : v);
  const checked = (v) => (v ? "checked" : "");
  const bonus = (field, label, tip) => `
    <label class="field small">
      <span class="label">${term(tip, label)}</span>
      <select name="${field}">${[0, 1, 2, 3].map((n) => `<option value="${n}" ${item[field] === n ? "selected" : ""}>+${n}</option>`).join("")}</select>
    </label>`;
  const damageTypes = ["acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic", "piercing", "poison", "psychic", "radiant", "slashing", "thunder"];

  return `
<form id="item-form" class="item-form" novalidate>
  <div class="form-head">
    <div>
      <p class="eyebrow">${isSaved ? "Editing" : "New item"}</p>
      <h1>${isSaved ? esc(item.name || "Untitled item") : "Build a homebrew item"}</h1>
    </div>
    <div class="form-actions"><button type="submit" class="btn">${icon("check")} Save item</button></div>
  </div>

  <fieldset class="card">
    <legend>Basics</legend>
    <div class="edition-toggle" role="radiogroup" aria-label="Rules edition">
      <span class="label">${term("Edition", "Rules edition")}</span>
      ${META.editions.map((ed) => `
        <label class="pill">
          <input type="radio" name="edition" value="${ed}" ${item.edition === ed ? "checked" : ""}>
          <span>${ed} ${ed === "2024" ? "(5.5e)" : "(5e)"}</span>
        </label>`).join("")}
    </div>
    <label class="field wide">
      <span class="label">Name</span>
      <input name="name" value="${esc(item.name)}" maxlength="60" placeholder="Emberheart Blade" autocapitalize="words">
    </label>
    <div class="row">
      <label class="field"><span class="label">${term("Category")}</span>
        <select name="category">${options(META.categories, item.category)}</select></label>
      <label class="field"><span class="label">${term("Base item")} <small>(optional)</small></span>
        <input name="base_item" value="${esc(item.base_item)}" placeholder="Longsword"></label>
      <label class="field"><span class="label">${term("Rarity")}</span>
        <select name="rarity">${options(META.rarities, item.rarity)}</select></label>
    </div>
    <div class="row checks-row">
      <label class="check"><input type="checkbox" name="requires_attunement" ${checked(item.requires_attunement)}>
        Requires ${term("Attunement", "attunement")}</label>
      <label class="field grow attune-by"><span class="label">Attunement by <small>(optional)</small></span>
        <input name="attunement_by" value="${esc(item.attunement_by)}" placeholder="a Paladin"></label>
    </div>
    <div class="row checks-row">
      <label class="check"><input type="checkbox" name="is_consumable" ${checked(item.is_consumable)}>
        ${term("Consumable")} (used up)</label>
      <label class="check"><input type="checkbox" name="is_cursed" id="is_cursed" ${checked(item.is_cursed)}>
        ${term("Curse", "Cursed")}</label>
    </div>
  </fieldset>

  <fieldset class="card">
    <legend>Bonuses and powers</legend>
    <p class="hint">Leave anything at 0 or blank if the item doesn't have it.</p>
    <div class="row">
      ${bonus("attack_bonus", "Attack +", "Attack bonus")}${bonus("ac_bonus", "AC +", "AC bonus")}
      ${bonus("save_bonus", "Saves +", "Save bonus")}${bonus("spell_bonus", "Spells +", "Spell bonus")}
    </div>
    <div class="row">
      <label class="field"><span class="label">${term("Extra damage")} dice</span>
        <input name="extra_damage_dice" value="${esc(item.extra_damage_dice)}" placeholder="1d6"></label>
      <label class="field"><span class="label">Damage type</span>
        <input name="extra_damage_type" value="${esc(item.extra_damage_type)}" placeholder="fire" list="damage-types"></label>
      <label class="field grow"><span class="label">${term("Resistance", "Resistances")} <small>(comma-separated)</small></span>
        <input name="resistances" value="${esc(item.resistances)}" placeholder="cold, fire"></label>
    </div>
    <datalist id="damage-types">${damageTypes.map((t) => `<option value="${t}">`).join("")}</datalist>
    <div class="row">
      <label class="field"><span class="label">Set an ability score</span>
        <select name="ability_name">${options(META.abilities, item.ability_name)}</select></label>
      <label class="field small"><span class="label">to</span>
        <input type="number" inputmode="numeric" name="ability_set_to" min="1" max="30" value="${num(item.ability_set_to)}" placeholder="19"></label>
      <label class="field only-2024"><span class="label">${term("Weapon Mastery")}</span>
        <select name="weapon_mastery">${options(META.masteries, item.weapon_mastery)}</select></label>
    </div>
  </fieldset>

  <fieldset class="card">
    <legend>Spells and charges</legend>
    <div class="row">
      <label class="field small"><span class="label">${term("Charges")}</span>
        <input type="number" inputmode="numeric" name="charges" min="0" max="50" value="${num(item.charges)}"></label>
      <label class="field"><span class="label">${term("Recharge", "Recharges at")}</span>
        <select name="recharge">${options(META.recharges, item.recharge)}</select></label>
      <label class="field"><span class="label">Regains</span>
        <input name="recharge_amount" value="${esc(item.recharge_amount)}" placeholder="1d6 + 1"></label>
      <label class="field"><span class="label">How often (no charges)</span>
        <select name="uses_limit">${options(META.uses_limits, item.uses_limit)}</select></label>
    </div>
    <table class="spell-table">
      <thead><tr><th>Spell it casts</th><th>Level</th><th>Charge cost</th><th>${term("Save DC")}</th></tr></thead>
      <tbody>${spells.map((s, i) => `
        <tr>
          <td data-label="Spell"><input name="spell_name_${i}" value="${esc(s.name)}" placeholder="${placeholders[i] || ""}" aria-label="Spell ${i + 1} name"></td>
          <td data-label="Level"><select name="spell_level_${i}" aria-label="Spell ${i + 1} level">
            ${Array.from({ length: 10 }, (_, lvl) => `<option value="${lvl}" ${s.level === lvl ? "selected" : ""}>${lvl === 0 ? "Cantrip" : lvl}</option>`).join("")}
          </select></td>
          <td data-label="Charge cost"><input type="number" inputmode="numeric" min="0" max="50" name="spell_cost_${i}" value="${num(s.charge_cost)}" aria-label="Spell ${i + 1} charge cost"></td>
          <td data-label="Save DC"><input type="number" inputmode="numeric" min="1" max="30" name="spell_dc_${i}" value="${num(s.save_dc)}" placeholder="—" aria-label="Spell ${i + 1} save DC"></td>
        </tr>`).join("")}
      </tbody>
    </table>
  </fieldset>

  <fieldset class="card">
    <legend>Rules text and flavor</legend>
    <label class="field wide"><span class="label">Rules text</span>
      <textarea name="description" rows="6" placeholder="**Flame Burst.** You can take a Magic action to make the blade burst into flame...">${esc(item.description)}</textarea>
      <small class="hint">Start a paragraph with <code>**Name.**</code> to give a power a bold title. Leave a blank line between paragraphs. Bonuses and spells above are written up for you.</small>
    </label>
    <label class="field wide curse-field"><span class="label">Curse text</span>
      <textarea name="curse_text" rows="3" placeholder="While cursed, you can't let go of the item...">${esc(item.curse_text)}</textarea></label>
    <label class="field wide"><span class="label">Flavor text <small>(shown last, never checked)</small></span>
      <textarea name="flavor_text" rows="2" placeholder="Forged in a dying star...">${esc(item.flavor_text)}</textarea></label>
    <div class="row">
      <label class="field small"><span class="label">Weight (lb)</span>
        <input type="number" inputmode="decimal" step="0.1" min="0" name="weight_lb" value="${num(item.weight_lb)}"></label>
      <label class="field"><span class="label">Price (gp)</span>
        <input type="number" inputmode="numeric" min="0" name="price_gp" value="${num(item.price_gp)}" placeholder="see suggestion"></label>
      <label class="field grow"><span class="label">Credit line</span>
        <input name="source_note" value="${esc(item.source_note)}" placeholder="Homebrew by you"></label>
    </div>
  </fieldset>

  <fieldset class="card export-card">
    <legend>Export</legend>
    <div class="export-buttons">
      <button type="button" class="btn-ghost" data-export="md">${icon("download")} Markdown</button>
      <button type="button" class="btn-ghost" data-export="txt">${icon("download")} Text</button>
      <button type="button" class="btn-ghost" data-export="json">${icon("download")} JSON</button>
      <button type="button" class="btn-ghost" data-copy="md">${icon("copy")} Copy Markdown</button>
    </div>
    <div id="export-errors"></div>
  </fieldset>

  <div class="form-foot"><button type="submit" class="btn">${icon("check")} Save item</button></div>
</form>

<aside class="live-column" id="preview">
  <p class="live-caption"><span class="live-dot" aria-hidden="true"></span>Live preview <span>updates as you type</span></p>
  <div id="live" aria-live="polite"></div>
  ${isSaved ? `<p class="delete-form"><button type="button" class="btn-link danger" id="delete">Delete this item</button></p>` : ""}
</aside>`;
}

function showBuilder(item, isSaved) {
  setPage("builder", "builder");
  app.dataset.view = "edit";
  setMobileTab("edit");
  app.innerHTML = builderHTML(item, isSaved);
  const form = document.getElementById("item-form");

  // Live preview: after you pause typing for a moment, ask the engine to check
  // the item and redraw the stat block and balance panel.
  let timer;
  const refresh = () => {
    clearTimeout(timer);
    timer = setTimeout(updatePreview, 200);
  };
  form.addEventListener("input", refresh);
  form.addEventListener("change", refresh);
  updatePreview();

  form.addEventListener("submit", (event) => {
    event.preventDefault(); // stop the browser's normal "send to a server" behavior
    const saved = itemFromForm(readForm());
    const items = loadItems();
    saved.id = isSaved ? item.id : newId();
    const index = items.findIndex((i) => i.id === saved.id);
    if (index >= 0) items[index] = saved;
    else items.unshift(saved);
    saveItems(items);
    toast("✓ Saved on this device");
    if (!isSaved) {
      location.hash = `#/item/${saved.id}`;
    } else {
      form.querySelector(".form-head h1").textContent = saved.name || "Untitled item";
    }
  });

  form.querySelectorAll("[data-export], [data-copy]").forEach((button) => {
    button.addEventListener("click", async () => {
      const fmt = button.dataset.export || button.dataset.copy;
      const result = exportItem(itemFromForm(readForm()), fmt);
      const box = document.getElementById("export-errors");
      if (!result.ok) {
        box.innerHTML = `<p class="hint">Warnings never stop an export, but errors do. Fix these first:</p>${result.html}`;
        return;
      }
      box.innerHTML = "";
      if (button.dataset.copy) {
        try {
          await navigator.clipboard.writeText(result.text);
          toast("Copied! Paste it into your notes or Discord.");
        } catch {
          download(result.filename, result.text);
        }
      } else {
        download(result.filename, result.text, fmt === "json" ? "application/json" : "text/plain");
      }
    });
  });

  const del = document.getElementById("delete");
  if (del) {
    del.addEventListener("click", () => {
      if (!confirm(`Delete ${item.name || "this item"} for good?`)) return;
      saveItems(loadItems().filter((i) => i.id !== item.id));
      toast("Deleted");
      location.hash = "#/";
    });
  }
}

function updatePreview() {
  // A pending update can fire after you've left the builder. Skip it then.
  if (!document.getElementById("item-form")) return;
  const result = preview(readForm());
  document.getElementById("live").innerHTML = result.html;
  const chip = document.getElementById("verdict-chip");
  chip.className = `verdict-chip chip-${result.verdict}`;
  chip.querySelector("small").textContent = result.verdictText;
}

// Phones: flip between the form and the preview.
// It only changes data-view on <main>; the CSS does the showing and hiding.
function setMobileTab(view) {
  app.dataset.view = view;
  document.querySelectorAll(".mobile-tab").forEach((tab) =>
    tab.setAttribute("aria-pressed", tab.dataset.show === view ? "true" : "false"));
}
document.querySelectorAll(".mobile-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    setMobileTab(tab.dataset.show);
    window.scrollTo({ top: 0 });
  });
});

// ---------------------------------------------------------------------------
// About and not-found pages
// ---------------------------------------------------------------------------

function showAbout() {
  setPage("about", "page");
  const bands = S.RARITY_BANDS.map(([low, rarity]) => [low, rarity, S.SUGGESTED_LEVEL[rarity]]).map(([low, rarity, level], i) => {
    const next = S.RARITY_BANDS[i + 1];
    const range = next ? `${low} to under ${next[0]}` : `${low}+`;
    return `<tr><td>${range}</td><td>${rarityPill(rarity)}</td><td>${level}</td></tr>`;
  }).join("");
  app.innerHTML = `
  <section class="hero hero-slim">
    <div class="hero-copy">
      <p class="eyebrow">How it works</p>
      <h1>A helper, never a gatekeeper.</h1>
      <p class="lead">Homebrew is creative. The checker gives advice; you make the call.</p>
    </div>
  </section>
  <div class="about-grid">
    <article class="panel about-score">
      <h2 class="panel-title">The power score</h2>
      <p>Every mechanic adds points, and limits take some away. One point is roughly one step of rarity:
        a +1 weapon scores about 1 (Uncommon), a +2 weapon about 2 (Rare). The total lands in a rarity band,
        and if that band doesn't match the rarity you picked, the checker tells you why and what to try.</p>
      <div class="table-wrap"><table class="plain-table"><thead><tr><th>Score</th><th>Fits</th><th>Suggested level</th></tr></thead><tbody>${bands}</tbody></table></div>
      <p class="hint">All point values live in <code>site/js/settings.js</code>, so they can be tuned after playtesting.</p>
    </article>
    <article class="panel">
      <h2 class="panel-title">What the colors mean</h2>
      <ul class="legend">
        <li><span class="light light-green"></span> <span><strong>Looks balanced</strong>: only tips, or nothing at all.</span></li>
        <li><span class="light light-amber"></span> <span><strong>Worth a second look</strong>: something might be off.</span></li>
        <li><span class="light light-red"></span> <span><strong>Likely unbalanced</strong>, or an error that stops export.</span></li>
      </ul>
    </article>
    <article class="panel">
      <h2 class="panel-title">Where your items live</h2>
      <p>Everything runs in your browser, and your items are saved on this device only. Nothing is sent to a server.
        Use <strong>Back up all items</strong> on the home page to keep a copy or move items to another device.</p>
    </article>
    <article class="panel about-credits">
      <h2 class="panel-title">Credits</h2>
      <p>This app references rules from the System Reference Document 5.1 and 5.2.1 by Wizards of the Coast LLC,
        available at <a href="https://www.dndbeyond.com/srd">dndbeyond.com/srd</a>, licensed under the
        <a href="https://creativecommons.org/licenses/by/4.0/legalcode">Creative Commons Attribution 4.0 International License</a>.
        Homebrew Helper is unofficial fan content, not approved or endorsed by Wizards of the Coast.
        Items you create belong to you.</p>
    </article>
  </div>
  <p class="about-cta"><a class="btn btn-lg" href="#/new">${icon("sparkle")} Forge a new item</a></p>`;
}

function showNotFound() {
  setPage("home", "page");
  app.innerHTML = `<section class="hero hero-slim"><div class="hero-copy"><p class="eyebrow">Lost in the mists</p><h1>Item not found</h1>
    <p class="lead">It may have been deleted, or saved on a different device.</p>
    <div class="hero-actions"><a class="btn" href="#/">Back to my items</a></div></div></section>`;
}

// ---------------------------------------------------------------------------
// Tooltips on phones: a dotted word sits inside a form label, and tapping a
// label normally jumps to its field. Stop that, and show the definition instead.
// ---------------------------------------------------------------------------
document.addEventListener("click", (event) => {
  const tip = event.target.closest(".term");
  if (tip) {
    event.preventDefault();
    tip.focus();
  }
});

// Start: draw the right page now, and again whenever the address changes.
window.addEventListener("hashchange", route);
route();
