// Homebrew Helper: the creature pages.
//
// This file works just like the item part of app.js:
//   - js/creatures/ is the brain: the CR math, the rules, the stat-block wording.
//     engine.js in that folder is its front door.
//   - This file is the hands: it draws the creature pages, listens for typing,
//     saves creatures on this device, and starts downloads.

import * as S from "./js/creatures/settings.js";
import {
  ABILITY_KEYS, ABILITY_NAMES, ATTACK_KINDS, ATTACK_ROWS, CONDITIONS, DAMAGE_TYPES, DEFAULT_ATTACK, RECHARGES, SIZES,
  SKILLS, SPELL_ABILITIES, TYPES, cleanCreature, creatureFromForm, hitPoints, mod, signed, spellMath,
} from "./js/creatures/model.js";
import { CREATURE_STARTERS } from "./js/creatures/starters.js";
import { creatureSummaries, exportCreature, previewCreature, starterCreature } from "./js/creatures/engine.js";
import { crTierClass } from "./js/creatures/statblock.js";
import { describeSuggestion, suggestStats } from "./js/creatures/suggest.js";
import { term } from "./js/render.js";
import { download, esc, forgeSwitch, icon, newId, setMobileTab, setPage, setSaveTarget, toast } from "./ui.js";

const STORE_KEY = "homebrew-helper.creatures"; // kept apart from items, so the two never mix
const app = document.getElementById("app");

// --- Saving on this device ------------------------------------------------------------

function loadCreatures() {
  try {
    const list = JSON.parse(localStorage.getItem(STORE_KEY));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function saveCreatures(list) {
  localStorage.setItem(STORE_KEY, JSON.stringify(list));
}

// --- Small helpers ------------------------------------------------------------------------

const crPill = (cr) => `<span class="rarity-pill ${crTierClass(cr)}">CR ${esc(cr)}</span>`;
const TYPE_ICON = { Beast: "paw", Humanoid: "dagger", Fey: "leaf", Plant: "leaf", Undead: "skull", Giant: "fist", Dragon: "flame", Elemental: "flame", Fiend: "flame" };
const typeIcon = (type) => icon(TYPE_ICON[type] || "claw");

function options(list, current, labels = null) {
  return list.map((v) => `<option value="${esc(v)}" ${String(v) === String(current ?? "") ? "selected" : ""}>${esc(labels ? labels[v] : v)}</option>`).join("");
}

// --- The creature home page ---------------------------------------------------------------

export function showCreatureHome() {
  setPage("creatures", "page", "creatures");
  const saved = loadCreatures();
  const list = creatureSummaries(saved);

  const starters = Object.entries(CREATURE_STARTERS).map(([key, s]) => `
    <a class="starter ${crTierClass(s.fields.cr)}" href="#/creatures/new?starter=${key}">
      <span class="starter-icon">${icon(s.icon)}</span>
      ${crPill(s.fields.cr)}
      <span class="starter-label">${esc(s.label)}</span>
      <span class="starter-blurb">${esc(s.blurb)}</span>
      <span class="starter-go" aria-hidden="true">Use template ${icon("arrow")}</span>
    </a>`).join("");

  const rows = list.length
    ? `<ul class="item-list">${list.map((s, i) => `
        <li><a class="item-card ${s.tierClass}" href="#/creature/${encodeURIComponent(s.id)}">
          <span class="item-icon">${typeIcon(cleanCreature(saved[i]).type)}</span>
          <span class="item-name">${esc(s.name)}</span>
          <span class="item-meta">${esc(s.subtitle)}</span>
          <span class="item-tags">
            ${crPill(s.cr)}
            <span class="item-verdict"><span class="light light-${s.verdict}" aria-hidden="true"></span>${esc(s.verdictText)}</span>
          </span>
        </a></li>`).join("")}</ul>`
    : `<div class="empty-state">
        <span class="empty-icon">${icon("claw")}</span>
        <p class="empty-title">No saved creatures yet</p>
        <p class="empty">Pick a template above to make your first one.</p>
      </div>`;

  app.innerHTML = `
    <section class="hero hero-home hero-creatures">
      <div class="hero-copy">
        <p class="eyebrow">Creature forge · 5e and 5.5e</p>
        <h1>Build monsters that are <span class="nowrap">just scary enough.</span></h1>
        <p class="lead">Set a creature's stats, and Homebrew Helper works out its hit points, attacks and save DCs,
          checks it against the Challenge Rating (CR) guidelines, and tells you in plain words if it will crush your
          party or fold in one round.</p>
        <div class="hero-actions">
          <a class="btn btn-lg" href="#/creatures/new">${icon("sparkle")} Forge a new creature</a>
          <a class="btn btn-outline btn-lg" href="#/about">How CR works</a>
        </div>
        <ul class="hero-points">
          <li>CR check</li><li>Math done for you</li><li>2014 or 2024 stat blocks</li>
        </ul>
      </div>
      <div class="hero-art" aria-hidden="true"><img src="icon.svg" alt="" width="196" height="196"></div>
    </section>
    ${forgeSwitch("creatures")}
    <section>
      <div class="section-head">
        <div><h2 class="section-title">Start from a template</h2>
          <p class="section-sub">Each one already fits its CR. Change anything you like and watch the check.</p></div>
      </div>
      <div class="starter-grid">${starters}
        <a class="starter starter-blank" href="#/creatures/new">
          <span class="starter-icon">${icon("plus")}</span>
          <span class="starter-label">Blank creature</span>
          <span class="starter-blurb">Start from scratch at CR 1.</span>
          <span class="starter-go" aria-hidden="true">Start blank ${icon("arrow")}</span>
        </a>
      </div>
    </section>
    <section>
      <div class="section-head">
        <div><h2 class="section-title">My creatures</h2>
          <p class="section-sub">Tap a creature to edit it, export it, or check its CR again.</p></div>
        ${list.length ? `<span class="count-badge">${list.length} saved</span>` : ""}
      </div>
      ${rows}
      <div class="data-panel">
        <div>
          <p class="data-title">Your creatures stay on this device</p>
          <p class="hint">They're saved in this browser. Back them up to move them to another phone or computer.</p>
        </div>
        <div class="backup-row">
          <button type="button" class="btn-ghost" id="backup" ${list.length ? "" : "disabled"}>${icon("download")} Back up all creatures</button>
          <label class="btn-ghost" id="restore-label" tabindex="0" role="button">${icon("upload")} Restore from a backup<input type="file" id="restore" accept="application/json,.json" hidden></label>
        </div>
      </div>
    </section>`;

  document.getElementById("restore-label").addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      document.getElementById("restore").click();
    }
  });
  document.getElementById("backup").addEventListener("click", () => {
    download("homebrew-creatures-backup.json", JSON.stringify(loadCreatures(), null, 2), "application/json");
  });
  document.getElementById("restore").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      let incoming = JSON.parse(await file.text());
      if (incoming && !Array.isArray(incoming) && incoming.kind === "creature") incoming = [incoming]; // a single exported creature
      if (!Array.isArray(incoming)) throw new Error("not a list");
      const list = loadCreatures();
      const known = new Set(list.map((c) => c.id));
      let added = 0;
      for (const raw of incoming) {
        if (!raw || typeof raw !== "object") continue;
        const c = cleanCreature(raw); // a bad file can't break anything
        c.id = raw.id && !known.has(raw.id) ? String(raw.id) : newId();
        list.push(c);
        added++;
      }
      saveCreatures(list);
      toast(`Restored ${added} creature${added === 1 ? "" : "s"}`);
      showCreatureHome();
    } catch {
      toast("That file isn't a Homebrew Helper creature backup");
    }
  });
}

export function showCreatureNotFound() {
  setPage("creatures", "page", "creatures");
  app.innerHTML = `<section class="hero hero-slim"><div class="hero-copy"><p class="eyebrow">Lost in the mists</p><h1>Creature not found</h1>
    <p class="lead">It may have been deleted, or saved on a different device.</p>
    <div class="hero-actions"><a class="btn" href="#/creatures">Back to my creatures</a></div></div></section>`;
}

// --- The creature builder ------------------------------------------------------------------

function readForm() {
  return Object.fromEntries(new FormData(document.getElementById("creature-form")).entries());
}

function attackRowHTML(a, i) {
  const field = (name) => `attack_${name}_${i}`;
  const abilityLabels = Object.fromEntries(ABILITY_KEYS.map((k) => [k, ABILITY_NAMES[k]]));
  const uses = [0, 1, 2, 3, 4].map((n) => `<option value="${n}" ${a.uses === n ? "selected" : ""}>${n === 0 ? "0 (instead)" : n}</option>`).join("");
  return `
  <div class="attack-row" role="group" aria-label="Attack ${i + 1}">
    <p class="attack-legend">Attack ${i + 1}</p>
    <div class="row">
      <label class="field grow"><span class="label">Name</span>
        <input name="${field("name")}" value="${esc(a.name)}" placeholder="${["Bite", "Claw", "Fire Breath", "Tail"][i]}" autocapitalize="words"></label>
      <label class="field"><span class="label">Kind</span>
        <select name="${field("kind")}" class="attack-kind">${options(Object.keys(ATTACK_KINDS), a.kind, ATTACK_KINDS)}</select></label>
    </div>
    <div class="row">
      <label class="field"><span class="label"><span class="not-save">Uses</span><span class="save-only-inline">DC from</span></span>
        <select name="${field("ability")}">${options(ABILITY_KEYS, a.ability, abilityLabels)}</select></label>
      <label class="field small"><span class="label">Damage dice</span>
        <input name="${field("dice")}" value="${esc(a.dice)}" placeholder="1d8"></label>
      <label class="field"><span class="label">Damage type</span>
        <input name="${field("type")}" value="${esc(a.damage_type)}" placeholder="slashing" list="creature-damage-types"></label>
    </div>
    <div class="row">
      <label class="field not-save"><span class="label">Reach or range</span>
        <input name="${field("reach")}" value="${esc(a.reach)}" placeholder="5 ft. or 80/320 ft."></label>
      <label class="field save-only"><span class="label">Target makes a</span>
        <select name="${field("save")}">${options(ABILITY_KEYS, a.save, Object.fromEntries(ABILITY_KEYS.map((k) => [k, `${ABILITY_NAMES[k]} save`])))}</select></label>
      <label class="field grow save-only"><span class="label">Who is affected</span>
        <input name="${field("target")}" value="${esc(a.target)}" placeholder="each creature in a 15-foot Cone"></label>
    </div>
    <div class="row">
      <label class="field small"><span class="label">${term("Uses per turn")}</span>
        <select name="${field("uses")}">${uses}</select></label>
      <label class="field"><span class="label">${term("Recharge", "How often")}</span>
        <select name="${field("recharge")}">${options(Object.keys(RECHARGES), a.recharge, RECHARGES)}</select></label>
      <label class="check save-only"><input type="checkbox" name="${field("half")}" ${a.half_on_success ? "checked" : ""}> Half damage on a success</label>
    </div>
    <label class="field wide"><span class="label">Extra effect <small>(optional)</small></span>
      <input name="${field("effect")}" value="${esc(a.effect)}" placeholder="The target has the Prone condition."></label>
  </div>`;
}

function builderHTML(c, isSaved) {
  const attacks = Array.from({ length: ATTACK_ROWS }, (_, i) => c.attacks[i] || { ...DEFAULT_ATTACK });
  // Show the filled-in attacks plus one empty row. The rest wait behind "Add another attack".
  const shownRows = Math.min(ATTACK_ROWS, c.attacks.length + 1);
  const checked = (v) => (v ? "checked" : "");
  const crOptions = S.CR_TABLE.map((row) =>
    `<option value="${row.cr}" ${row.cr === c.cr ? "selected" : ""}>CR ${row.cr} (${row.xp.toLocaleString("en-US")} XP)</option>`).join("");
  const abilityCells = ABILITY_KEYS.map((key) => `
    <div class="ability-cell">
      <label class="ability-input">
        <span class="ability-name" title="${ABILITY_NAMES[key]}">${key.toUpperCase()}</span>
        <input type="number" inputmode="numeric" name="${key}" min="1" max="30" value="${c[key]}" aria-label="${ABILITY_NAMES[key]} score">
        <output class="ability-mod" data-mod-for="${key}">${signed(mod(c[key]))}</output>
      </label>
      <label class="save-check"><input type="checkbox" name="save_${key}" ${checked(c.saves.includes(key))}> Save</label>
    </div>`).join("");

  return `
<form id="creature-form" class="item-form creature-form" novalidate>
  <div class="form-head">
    <div>
      <p class="eyebrow">${isSaved ? "Editing creature" : "New creature"}</p>
      <h1>${isSaved ? esc(c.name || "Untitled creature") : "Build a homebrew creature"}</h1>
    </div>
    <div class="form-actions"><button type="submit" class="btn">${icon("check")} Save creature</button></div>
  </div>

  <fieldset class="card">
    <legend>Basics</legend>
    <div class="edition-toggle" role="radiogroup" aria-label="Rules edition">
      <span class="label">${term("Edition", "Rules edition")}</span>
      ${["2014", "2024"].map((ed) => `
        <label class="pill">
          <input type="radio" name="edition" value="${ed}" ${c.edition === ed ? "checked" : ""}>
          <span>${ed} ${ed === "2024" ? "(5.5e)" : "(5e)"}</span>
        </label>`).join("")}
    </div>
    <label class="field wide">
      <span class="label">Name</span>
      <input name="name" value="${esc(c.name)}" maxlength="60" placeholder="Bramble Wolf" autocapitalize="words">
    </label>
    <div class="row">
      <label class="field"><span class="label">${term("Size")}</span>
        <select name="size">${options(SIZES, c.size)}</select></label>
      <label class="field"><span class="label">${term("Creature type", "Type")}</span>
        <select name="type">${options(TYPES, c.type)}</select></label>
      <label class="field"><span class="label">Tag <small>(optional)</small></span>
        <input name="tags" value="${esc(c.tags)}" placeholder="shapechanger"></label>
    </div>
    <div class="row">
      <label class="field"><span class="label">${term("Alignment")}</span>
        <input name="alignment" value="${esc(c.alignment)}" placeholder="Unaligned" list="alignments"></label>
      <label class="field"><span class="label">${term("Challenge Rating")} <small>(your target)</small></span>
        <select name="cr" class="cr-select">${crOptions}</select></label>
    </div>
    <div class="suggest-box">
      <div>
        <p class="suggest-title">${icon("sparkle")} Not sure what numbers to use?</p>
        <p class="hint">Pick a CR, then let the forge fill in a typical AC, hit dice and attack damage for it.
          It may raise the ability its main attack uses. Your name, traits and text stay as they are, and Undo puts your numbers back.</p>
      </div>
      <div class="suggest-actions">
        <button type="button" class="btn-ghost" id="suggest">${icon("sparkle")} Suggest stats for this CR</button>
        <button type="button" class="btn-link" id="undo-suggest" hidden>Undo</button>
      </div>
    </div>
    <datalist id="alignments">${["Unaligned", "Lawful Good", "Neutral Good", "Chaotic Good", "Lawful Neutral", "Neutral",
      "Chaotic Neutral", "Lawful Evil", "Neutral Evil", "Chaotic Evil"].map((a) => `<option value="${a}">`).join("")}</datalist>
  </fieldset>

  <fieldset class="card">
    <legend>Defense and movement</legend>
    <div class="row">
      <label class="field small"><span class="label">${term("Armor Class", "AC")}</span>
        <input type="number" inputmode="numeric" name="ac" min="1" max="30" value="${c.ac}"></label>
      <label class="field grow only-2014-soft"><span class="label">Armor <small>(2014 shows this)</small></span>
        <input name="ac_note" value="${esc(c.ac_note)}" placeholder="natural armor"></label>
    </div>
    <div class="row">
      <label class="field small"><span class="label">${term("Hit dice")}</span>
        <input type="number" inputmode="numeric" name="hd_count" min="1" max="99" value="${c.hd_count}"></label>
      <p class="hp-readout" aria-live="polite">= <strong id="hp-out">${hitPoints(c)}</strong> hit points <span id="hp-formula"></span></p>
    </div>
    <label class="field wide"><span class="label">Speed</span>
      <input name="speed" value="${esc(c.speed)}" placeholder="30 ft., Fly 60 ft."></label>
  </fieldset>

  <fieldset class="card">
    <legend>${term("Ability scores")}</legend>
    <div class="ability-grid">${abilityCells}</div>
    <p class="hint">Tick <strong>Save</strong> under the abilities it's good at resisting with. ${term("Saving throw proficiency", "What's this?")}</p>
  </fieldset>

  <fieldset class="card">
    <legend>Skills, senses and defenses</legend>
    <label class="field wide"><span class="label">${term("Skills")} <small>(comma-separated)</small></span>
      <input name="skills" value="${esc(c.skills)}" placeholder="Perception, Stealth" list="skill-names"></label>
    <datalist id="skill-names">${Object.keys(SKILLS).map((s) => `<option value="${s}">`).join("")}</datalist>
    <div class="row">
      <label class="field"><span class="label">${term("Senses")}</span>
        <input name="senses" value="${esc(c.senses)}" placeholder="Darkvision 60 ft."></label>
      <label class="field"><span class="label">Languages</span>
        <input name="languages" value="${esc(c.languages)}" placeholder="Common"></label>
    </div>
    <div class="row">
      <label class="field"><span class="label">${term("Resistance", "Resistances")}</span>
        <input name="resistances" value="${esc(c.resistances)}" placeholder="cold, fire"></label>
      <label class="field"><span class="label">${term("Immunity", "Damage immunities")}</span>
        <input name="immunities" value="${esc(c.immunities)}" placeholder="poison"></label>
    </div>
    <div class="row">
      <label class="field"><span class="label">Vulnerabilities</span>
        <input name="vulnerabilities" value="${esc(c.vulnerabilities)}" placeholder="radiant"></label>
      <label class="field"><span class="label">Condition immunities</span>
        <input name="condition_immunities" value="${esc(c.condition_immunities)}" placeholder="${CONDITIONS[1]}, ${CONDITIONS[4]}"></label>
    </div>
  </fieldset>

  <fieldset class="card">
    <legend>Traits</legend>
    <label class="field wide"><span class="label">Special traits <small>(always on)</small></span>
      <textarea name="traits" rows="4" placeholder="**Keen Smell.** The wolf has Advantage on Wisdom (Perception) checks that rely on smell.">${esc(c.traits)}</textarea>
      <small class="hint">Start a paragraph with <code>**Name.**</code> to give it a bold title. Leave a blank line between traits.</small>
    </label>
  </fieldset>

  <fieldset class="card spell-card">
    <legend>Spellcasting</legend>
    <div class="row">
      <label class="field"><span class="label">${term("Spellcasting", "Casts spells with")}</span>
        <select name="spell_ability" class="spell-ability">${options(SPELL_ABILITIES, c.spell_ability,
          { "": "Doesn't cast spells", int: "Intelligence", wis: "Wisdom", cha: "Charisma" })}</select></label>
      <p class="spell-readout" id="spell-out" aria-live="polite"></p>
    </div>
    <div class="spell-fields">
      <label class="field wide"><span class="label">At will <small>(as often as it likes)</small></span>
        <input name="spells_at_will" value="${esc(c.spells_at_will)}" placeholder="Light, Mage Hand"></label>
      <label class="field wide"><span class="label">3 times a day each</span>
        <input name="spells_3day" value="${esc(c.spells_3day)}" placeholder="Charm Person"></label>
      <label class="field wide"><span class="label">Once a day each</span>
        <input name="spells_1day" value="${esc(c.spells_1day)}" placeholder="Fireball, Fly"></label>
      <p class="hint">Separate spells with commas. The save DC and spell attack bonus are worked out from the ability and CR.</p>
    </div>
  </fieldset>

  <fieldset class="card">
    <legend>Actions</legend>
    <p class="hint">Fill in an attack and the to-hit bonus, damage and save DC are worked out from its ability scores and CR.
      Leave rows blank if you don't need them.</p>
    <datalist id="creature-damage-types">${DAMAGE_TYPES.map((t) => `<option value="${t}">`).join("")}</datalist>
    <div class="attack-list">${attacks.slice(0, shownRows).map(attackRowHTML).join("")}</div>
    ${shownRows < ATTACK_ROWS ? `<details class="more-attacks"><summary>${icon("plus")} Add another attack</summary>
      <div class="attack-list">${attacks.slice(shownRows).map((a, j) => attackRowHTML(a, j + shownRows)).join("")}</div></details>` : ""}
    <label class="field wide"><span class="label">Other actions <small>(optional, written by hand)</small></span>
      <textarea name="actions_text" rows="3" placeholder="**Terrifying Howl.** Each creature within 30 feet...">${esc(c.actions_text)}</textarea></label>
  </fieldset>

  <fieldset class="card">
    <legend>Bonus actions, reactions and legendary actions</legend>
    <label class="field wide"><span class="label">Bonus actions</span>
      <textarea name="bonus_actions" rows="2" placeholder="**Nimble Escape.** The creature takes the Disengage or Hide action.">${esc(c.bonus_actions)}</textarea></label>
    <label class="field wide"><span class="label">Reactions</span>
      <textarea name="reactions" rows="2" placeholder="**Parry.** The creature adds 2 to its AC against one melee attack that would hit it.">${esc(c.reactions)}</textarea></label>
    <label class="field wide"><span class="label">${term("Legendary actions")} <small>(bosses only)</small></span>
      <textarea name="legendary" rows="2" placeholder="**Tail Swipe.** The creature makes one Tail attack.">${esc(c.legendary)}</textarea></label>
  </fieldset>

  <fieldset class="card">
    <legend>Flavor</legend>
    <label class="field wide"><span class="label">Flavor text <small>(shown last, never checked)</small></span>
      <textarea name="flavor_text" rows="2" placeholder="It hunts only under a new moon...">${esc(c.flavor_text)}</textarea></label>
    <label class="field wide"><span class="label">Credit line</span>
      <input name="source_note" value="${esc(c.source_note)}" placeholder="Homebrew by you"></label>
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

  <div class="form-foot"><button type="submit" class="btn">${icon("check")} Save creature</button></div>
</form>

<aside class="live-column" id="preview">
  <p class="live-caption"><span class="live-dot" aria-hidden="true"></span>Live preview <span>updates as you type</span></p>
  <div id="live" aria-live="polite"></div>
  ${isSaved ? `<p class="delete-form"><button type="button" class="btn-link danger" id="delete">Delete this creature</button></p>` : ""}
</aside>`;
}

/**
 * Open the builder. Pass the id of a saved creature to edit it,
 * or null plus a starter key to make a new one. Returns false if the id isn't saved here.
 */
export function showCreatureBuilder(id, starterKey = "", edition = "2024") {
  let creature;
  if (id) {
    const saved = loadCreatures().find((c) => c.id === id);
    if (!saved) return false;
    creature = { ...cleanCreature(saved), id };
  } else {
    creature = starterCreature(starterKey, edition === "2014" ? "2014" : "2024");
  }
  renderBuilder(creature, Boolean(id));
  return true;
}

/** Draw the builder for a creature and wire up its buttons. */
function renderBuilder(creature, isSaved, previous = null) {
  setPage("builder", "builder", "creatures");
  setSaveTarget("creature-form");
  setMobileTab("edit");
  app.innerHTML = builderHTML(creature, isSaved);
  const form = document.getElementById("creature-form");

  // Live preview: wait until typing pauses for a moment, then redraw.
  let timer;
  const refresh = () => {
    clearTimeout(timer);
    timer = setTimeout(updatePreview, 200);
  };
  form.addEventListener("input", refresh);
  form.addEventListener("change", refresh);
  updatePreview();

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const saved = creatureFromForm(readForm());
    saved.id = isSaved ? creature.id : newId();
    const list = loadCreatures();
    const index = list.findIndex((c) => c.id === saved.id);
    if (index >= 0) list[index] = saved;
    else list.unshift(saved);
    saveCreatures(list);
    toast("✓ Saved on this device");
    if (!isSaved) location.hash = `#/creature/${saved.id}`;
    else form.querySelector(".form-head h1").textContent = saved.name || "Untitled creature";
  });

  form.querySelectorAll("[data-export], [data-copy]").forEach((button) => {
    button.addEventListener("click", async () => {
      const fmt = button.dataset.export || button.dataset.copy;
      const result = exportCreature(creatureFromForm(readForm()), fmt);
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
      if (!confirm(`Delete ${creature.name || "this creature"} for good?`)) return;
      saveCreatures(loadCreatures().filter((c) => c.id !== creature.id));
      toast("Deleted");
      location.hash = "#/creatures";
    });
  }

  // "Suggest stats for this CR": swap in typical numbers, and keep the old version for Undo.
  document.getElementById("suggest").addEventListener("click", () => {
    const before = { ...creatureFromForm(readForm()), id: creature.id };
    const after = suggestStats(before);
    renderBuilder(after, isSaved, before);
    toast(`Suggested for CR ${after.cr}: ${describeSuggestion(before, after)}`);
  });
  const undo = document.getElementById("undo-suggest");
  if (previous) {
    undo.hidden = false;
    undo.addEventListener("click", () => {
      renderBuilder(previous, isSaved);
      toast("Back to your numbers");
    });
  }
}

function updatePreview() {
  const form = document.getElementById("creature-form");
  if (!form) return; // you left the builder before the timer fired
  const values = readForm();
  const result = previewCreature(values);
  document.getElementById("live").innerHTML = result.html;

  // Small helpers inside the form: hit points and ability modifiers.
  const c = creatureFromForm(values);
  document.getElementById("hp-out").textContent = hitPoints(c);
  document.getElementById("hp-formula").textContent = `(${c.hd_count}d${S.HIT_DIE_BY_SIZE[c.size]}, Con ${signed(mod(c.con))} each)`;
  form.querySelectorAll("[data-mod-for]").forEach((out) => (out.textContent = signed(mod(c[out.dataset.modFor]))));
  const spells = spellMath(c);
  document.getElementById("spell-out").textContent = spells ? `Spell save DC ${spells.dc}, ${signed(spells.toHit)} to hit with spell attacks` : "";

  const chip = document.getElementById("verdict-chip");
  chip.className = `verdict-chip chip-${result.verdict}`;
  chip.querySelector("small").textContent = result.verdictText;
}
