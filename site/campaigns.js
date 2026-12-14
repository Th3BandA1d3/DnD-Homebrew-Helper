// Homebrew Helper: the campaign pages.
//
// Same split as the item and creature parts of the app:
//   - js/campaigns/ is the brain: what an entry holds, the "ready to play?" check,
//     the fight difficulty math, and the parchment pages and Markdown binder.
//   - This file is the hands: it draws the pages, listens for typing,
//     saves campaigns on this device, and starts downloads.
//
// The pages:
//   #/campaigns                        all my campaigns, plus templates
//   #/campaigns/new?starter=lanterns   make a campaign (then jump to it)
//   #/campaign/ID?tab=people           one campaign, on one tab
//   #/campaign/ID/details              edit the campaign's name, pitch, party...
//   #/campaign/ID/new/place            add an entry (place, npc, faction, session, event)
//   #/campaign/ID/entry/ENTRY_ID       edit an entry

import { CR_TABLE } from "./js/creatures/settings.js";
import { TONES, ENCOUNTER_ROWS, TREASURE_ROWS } from "./js/campaigns/settings.js";
import {
  EDITIONS, ENTRY_TYPES, TYPE_KEYS, blankEntry, campaignFromForm, cleanCampaign, entriesOf, entryFromForm, entrySubtitle,
  entryTitle, findEntry,
} from "./js/campaigns/model.js";
import { checkCampaign, encounterDifficulty } from "./js/campaigns/check.js";
import { campaignSummaries, starterCampaign } from "./js/campaigns/engine.js";
import { CAMPAIGN_STARTERS } from "./js/campaigns/starters.js";
import { entryHref, entryPageHtml, linkedInline, linkedParagraphs, slug, toMarkdown } from "./js/campaigns/render.js";
import { download, esc, forgeSwitch, icon, newId, setMobileTab, setPage, setSaveTarget, toast } from "./ui.js";

const STORE_KEY = "homebrew-helper.campaigns"; // kept apart from items and creatures
const app = document.getElementById("app");

// --- Saving on this device ------------------------------------------------------------------

function loadCampaigns() {
  try {
    const list = JSON.parse(localStorage.getItem(STORE_KEY));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}
const saveCampaigns = (list) => localStorage.setItem(STORE_KEY, JSON.stringify(list));

function loadCampaign(id) {
  const raw = loadCampaigns().find((c) => c && c.id === id);
  return raw ? cleanCampaign(raw) : null;
}

/** Save one campaign: replace it if it's already saved, otherwise put it first. */
function storeCampaign(campaign) {
  const list = loadCampaigns();
  const index = list.findIndex((c) => c && c.id === campaign.id);
  if (index >= 0) list[index] = campaign;
  else list.unshift(campaign);
  saveCampaigns(list);
}

/**
 * The creatures and items saved on this device, so a session's fight and treasure
 * can link to them. Read straight from storage; we only need names, ids, CR and rarity.
 */
function loadLibrary() {
  const read = (key) => {
    try {
      const list = JSON.parse(localStorage.getItem(key));
      return Array.isArray(list) ? list.filter((x) => x && x.id && x.name) : [];
    } catch {
      return [];
    }
  };
  return {
    creatures: read("homebrew-helper.creatures").map((c) => ({ id: String(c.id), name: String(c.name), cr: String(c.cr ?? "") })),
    items: read("homebrew-helper.items").map((i) => ({ id: String(i.id), name: String(i.name), rarity: String(i.rarity ?? "") })),
  };
}

// --- Small helpers ------------------------------------------------------------------------

const campaignHref = (c, tab = "") => `#/campaign/${encodeURIComponent(c.id)}${tab ? `?tab=${tab}` : ""}`;
const lightHtml = (verdict) => `<span class="light light-${verdict}" aria-hidden="true"></span>`;

function options(list, current, labels = null) {
  return list.map((v) => `<option value="${esc(v)}" ${String(v) === String(current ?? "") ? "selected" : ""}>${esc(labels ? labels[v] : v)}</option>`).join("");
}

function notFound(what = "Campaign") {
  setPage("campaigns", "page", "campaigns");
  app.innerHTML = `<section class="hero hero-slim"><div class="hero-copy"><p class="eyebrow">Lost in the mists</p><h1>${what} not found</h1>
    <p class="lead">It may have been deleted, or saved on a different device.</p>
    <div class="hero-actions"><a class="btn" href="#/campaigns">Back to my campaigns</a></div></div></section>`;
}

// --- The campaign home page -----------------------------------------------------------------

export function showCampaignHome() {
  setPage("campaigns", "page", "campaigns");
  const saved = loadCampaigns();
  const list = campaignSummaries(saved);

  const starters = Object.entries(CAMPAIGN_STARTERS).map(([key, s]) => `
    <a class="starter rarity-legendary" href="#/campaigns/new?starter=${key}">
      <span class="starter-icon">${icon(s.icon)}</span>
      <span class="starter-label">${esc(s.label)}</span>
      <span class="starter-blurb">${esc(s.blurb)}</span>
      <span class="starter-go" aria-hidden="true">Use template ${icon("arrow")}</span>
    </a>`).join("");

  const rows = list.length
    ? `<ul class="item-list campaign-list">${list.map((s) => `
        <li><a class="item-card campaign-card rarity-legendary" href="#/campaign/${encodeURIComponent(s.id)}">
          <span class="item-icon">${icon("map")}</span>
          <span class="item-name">${esc(s.name)}</span>
          <span class="item-meta">${esc(s.subtitle)}</span>
          ${s.pitch ? `<span class="campaign-pitch">${esc(s.pitch)}</span>` : ""}
          <span class="item-tags">
            <span class="campaign-counts">${esc(s.counts.join(" · ") || "Empty so far")}</span>
            <span class="item-verdict">${lightHtml(s.verdict)}${esc(s.verdictText)}</span>
          </span>
        </a></li>`).join("")}</ul>`
    : `<div class="empty-state">
        <span class="empty-icon">${icon("map")}</span>
        <p class="empty-title">No campaigns yet</p>
        <p class="empty">Open the example above to see how one fits together, or start blank.</p>
      </div>`;

  app.innerHTML = `
    <section class="hero hero-home hero-campaigns">
      <div class="hero-copy">
        <p class="eyebrow">Campaign notebook · 5e and 5.5e</p>
        <h1>Keep your whole world <span class="nowrap">in one place.</span></h1>
        <p class="lead">Jot down the places, people, factions and history of your world, plan each session,
          and link it all together. Homebrew Helper checks that you're ready for game night and tells you
          how hard each fight will be for your party.</p>
        <div class="hero-actions">
          <a class="btn btn-lg" href="#/campaigns/new">${icon("sparkle")} Start a new campaign</a>
          <a class="btn btn-outline btn-lg" href="#/campaigns/new?starter=lanterns">See an example</a>
        </div>
        <ul class="hero-points">
          <li>Linked notes</li><li>Session planner</li><li>Fight difficulty</li>
        </ul>
      </div>
      <div class="hero-art" aria-hidden="true"><img src="icon.svg" alt="" width="196" height="196"></div>
    </section>
    ${forgeSwitch("campaigns")}
    <section>
      <div class="section-head">
        <div><h2 class="section-title">Start from a template</h2>
          <p class="section-sub">Each one makes a new campaign you can change however you like.</p></div>
      </div>
      <div class="starter-grid">${starters}
        <a class="starter starter-blank" href="#/campaigns/new">
          <span class="starter-icon">${icon("plus")}</span>
          <span class="starter-label">Blank campaign</span>
          <span class="starter-blurb">An empty notebook, ready for your world.</span>
          <span class="starter-go" aria-hidden="true">Start blank ${icon("arrow")}</span>
        </a>
      </div>
    </section>
    <section>
      <div class="section-head">
        <div><h2 class="section-title">My campaigns</h2>
          <p class="section-sub">Tap a campaign to open its notebook.</p></div>
        ${list.length ? `<span class="count-badge">${list.length} saved</span>` : ""}
      </div>
      ${rows}
      <div class="data-panel">
        <div>
          <p class="data-title">Your campaigns stay on this device</p>
          <p class="hint">They're saved in this browser. Back them up to move them to another phone or computer.</p>
        </div>
        <div class="backup-row">
          <button type="button" class="btn-ghost" id="backup" ${list.length ? "" : "disabled"}>${icon("download")} Back up all campaigns</button>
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
    download("homebrew-campaigns-backup.json", JSON.stringify(loadCampaigns(), null, 2), "application/json");
  });
  document.getElementById("restore").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      let incoming = JSON.parse(await file.text());
      if (incoming && !Array.isArray(incoming) && incoming.kind === "campaign") incoming = [incoming]; // one campaign
      if (!Array.isArray(incoming)) throw new Error("not a list");
      const list = loadCampaigns();
      const known = new Set(list.map((c) => c && c.id));
      let added = 0;
      for (const raw of incoming) {
        if (!raw || typeof raw !== "object") continue;
        const c = cleanCampaign(raw); // a bad file can't break anything
        c.id = raw.id && !known.has(raw.id) ? String(raw.id) : newId();
        known.add(c.id);
        list.push(c);
        added++;
      }
      saveCampaigns(list);
      toast(`Restored ${added} campaign${added === 1 ? "" : "s"}`);
      showCampaignHome();
    } catch {
      toast("That file isn't a Homebrew Helper campaign backup");
    }
  });
}

/** #/campaigns/new: make the campaign, save it, and open it. */
export function createCampaign(starterKey, edition) {
  const campaign = starterCampaign(starterKey, edition === "2014" ? "2014" : "2024");
  storeCampaign(campaign);
  // replace() instead of a normal jump, so the Back button skips this page
  // (otherwise Back would make another copy of the campaign).
  location.replace(CAMPAIGN_STARTERS[starterKey] ? campaignHref(campaign) : `#/campaign/${encodeURIComponent(campaign.id)}/details`);
}

// --- One campaign: the notebook ---------------------------------------------------------------

const TABS = [["overview", "Overview", "map"], ...TYPE_KEYS.map((k) => [k, ENTRY_TYPES[k].plural, ENTRY_TYPES[k].icon])];

function entryCard(campaign, e) {
  const type = ENTRY_TYPES[e.type];
  const tags = [];
  if (e.type === "session") {
    tags.push(`<span class="status-pill status-${e.status.toLowerCase()}">${esc(e.status)}</span>`);
    if (e.encounter.length) {
      const d = encounterDifficulty(e.encounter, campaign.level, campaign.party_size);
      tags.push(`<span class="fight-chip fight-${d.rating}">${icon("sword")} ${esc(d.words)}</span>`);
    }
  } else if (e.type === "npc" && e.wants) {
    tags.push(`<span class="card-quote">Wants: ${esc(e.wants)}</span>`);
  } else if (e.type === "faction") {
    tags.push(`<span class="status-pill attitude-${e.attitude.toLowerCase()}">${esc(e.attitude)}</span>`);
  }
  if (e.secret) tags.push(`<span class="secret-chip">${icon("eye")} DM secret</span>`);
  return `<li><a class="item-card entry-card ${type.color}" href="${entryHref(campaign, e)}">
    <span class="item-icon">${icon(type.icon)}</span>
    <span class="item-name">${esc(entryTitle(e))}</span>
    <span class="item-meta">${esc(entrySubtitle(e) || type.label)}</span>
    ${tags.length ? `<span class="item-tags">${tags.join("")}</span>` : ""}
  </a></li>`;
}

function timelineHtml(campaign, list) {
  return `<ol class="timeline">${list.map((e) => `
    <li class="timeline-event">
      <span class="timeline-when">${esc(e.when || (e.year !== null ? `Year ${e.year}` : ""))}</span>
      <a class="timeline-card" href="${entryHref(campaign, e)}">
        <strong>${esc(entryTitle(e))}</strong>
        ${e.description ? `<span>${esc(e.description.split("\n")[0].replace(/\[\[|\]\]/g, ""))}</span>` : ""}
      </a>
    </li>`).join("")}</ol>`;
}

function tabContent(campaign, tab) {
  if (tab === "overview") {
    const counts = TYPE_KEYS.map((k) => `
      <a class="count-tile ${ENTRY_TYPES[k].color}" href="${campaignHref(campaign, k)}">
        <span class="count-tile-icon">${icon(ENTRY_TYPES[k].icon)}</span>
        <strong>${entriesOf(campaign, k).length}</strong>
        <small>${esc(k === "event" ? "Timeline events" : ENTRY_TYPES[k].plural)}</small>
      </a>`).join("");
    const panel = (title, body) => `<article class="panel"><h2 class="panel-title">${title}</h2>${body}</article>`;
    const players = campaign.players.split("\n").map((p) => p.trim()).filter(Boolean);
    return `
      <div class="count-tiles">${counts}</div>
      <div class="overview-grid">
        ${panel("The party", players.length
          ? `<ul class="party-list">${players.map((p) => `<li>${linkedInline(p, campaign)}</li>`).join("")}</ul>
             <p class="hint">${campaign.party_size} characters at level ${campaign.level}. Fights are measured for this party.</p>`
          : `<p>${campaign.party_size} characters at level ${campaign.level}.</p>
             <p class="hint">Add your players' characters in <a href="#/campaign/${encodeURIComponent(campaign.id)}/details">Edit details</a>.</p>`)}
        ${panel("House rules", campaign.house_rules ? linkedParagraphs(campaign.house_rules, campaign, "") : `<p class="hint">Any rules your table plays differently, like how potions or critical hits work.</p>`)}
        ${campaign.notes ? `<article class="panel dm-notes"><h2 class="panel-title">DM notes</h2><p class="lore-secret-label">Only for you</p>${linkedParagraphs(campaign.notes, campaign, "")}</article>` : ""}
      </div>`;
  }
  const type = ENTRY_TYPES[tab];
  const list = entriesOf(campaign, tab);
  const add = `<a class="btn" href="#/campaign/${encodeURIComponent(campaign.id)}/new/${tab}">${icon("plus")} Add ${type.label.toLowerCase()}</a>`;
  const body = !list.length
    ? `<div class="empty-state"><span class="empty-icon">${icon(type.icon)}</span>
        <p class="empty-title">No ${type.many} yet</p><p class="empty">${esc(type.blurb)}</p></div>`
    : tab === "event" ? timelineHtml(campaign, list)
    : `<ul class="item-list entry-list">${list.map((e) => entryCard(campaign, e)).join("")}</ul>`;
  return `<div class="section-head tab-head">
      <div><h2 class="section-title">${esc(type.plural)}</h2><p class="section-sub">${esc(type.blurb)}</p></div>
      ${add}
    </div>${body}`;
}

/** The "Ready to play?" panel: the same dark card and findings as the item and creature checks. */
function checkPanelHtml(campaign, check) {
  const findings = check.findings.map((f) => {
    const target = f.entryId && findEntry(campaign, f.entryId);
    const go = target ? `<p class="finding-fix"><a href="${entryHref(campaign, target)}">Open ${esc(entryTitle(target))}</a></p>` : "";
    const label = { warning: "To do", strong: "Watch out", tip: "Tip" }[f.severity];
    return `<li class="finding sev-${f.severity === "warning" ? "warning" : f.severity}">
      <span class="sev">${label}</span>
      <p class="finding-title">${esc(f.title)}</p>
      <p class="finding-why"><span class="why">Why:</span> ${esc(f.why)}</p>
      <p class="finding-fix"><span class="try">Try:</span> ${esc(f.fix)}</p>${go}
    </li>`;
  }).join("");
  const pct = Math.round((check.done / check.total) * 100);
  return `<section class="balance verdict-${check.verdict} campaign-check">
    <div class="balance-head">${lightHtml(check.verdict)}
      <div><p class="eyebrow">Game night check</p><h3>${esc(check.verdictText)}</h3></div>
    </div>
    <div class="ready-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${check.total}" aria-valuenow="${check.done}" aria-label="Campaign prep">
      <span style="width:${pct}%"></span>
    </div>
    ${findings ? `<ul class="findings">${findings}</ul>` : `<p class="all-clear">Everything a first session needs is here. Have fun at the table!</p>`}
    <p class="fine-print">These are friendly suggestions for new DMs. Nothing here stops you from saving.</p>
  </section>`;
}

export function showCampaign(id, tab = "overview") {
  const campaign = loadCampaign(id);
  if (!campaign) return notFound();
  if (!TABS.some(([key]) => key === tab)) tab = "overview";
  setPage("campaigns", "page campaign-page", "campaigns");
  const check = checkCampaign(campaign);
  const base = `#/campaign/${encodeURIComponent(campaign.id)}`;

  app.innerHTML = `
    <section class="hero hero-slim campaign-hero">
      <div class="hero-copy">
        <p class="eyebrow"><a href="#/campaigns">My campaigns</a> · ${esc(campaign.tone)} · ${campaign.edition} rules</p>
        <h1>${esc(campaign.name || "Untitled campaign")}</h1>
        ${campaign.pitch ? `<p class="lead">${linkedInline(campaign.pitch, campaign)}</p>` : `<p class="lead hint">No pitch yet. What's this campaign about, in one sentence?</p>`}
        <div class="hero-actions">
          <a class="btn" href="${base}/details">${icon("hammer")} Edit details</a>
          <details class="export-menu">
            <summary class="btn btn-outline">${icon("download")} Download</summary>
            <div class="export-menu-list">
              <button type="button" class="btn-ghost" data-export="dm">${icon("book")} DM binder <small>(Markdown, with secrets)</small></button>
              <button type="button" class="btn-ghost" data-export="players">${icon("scroll")} Player handout <small>(Markdown, no secrets)</small></button>
              <button type="button" class="btn-ghost" data-export="json">${icon("download")} Backup file <small>(JSON)</small></button>
            </div>
          </details>
        </div>
        ${campaign.setting ? `<p class="campaign-setting">${icon("pin")} ${esc(campaign.setting)} · party of ${campaign.party_size} at level ${campaign.level}</p>` : ""}
      </div>
    </section>
    <div class="campaign-layout">
      <div class="campaign-main">
        <nav class="campaign-tabs" aria-label="Campaign sections">
          ${TABS.map(([key, label, ic]) => `<a class="campaign-tab${key === tab ? " is-current" : ""}" href="${campaignHref(campaign, key)}" ${key === tab ? 'aria-current="page"' : ""}>${icon(ic)}<span>${esc(label)}</span></a>`).join("")}
        </nav>
        <div class="campaign-tab-body">${tabContent(campaign, tab)}</div>
      </div>
      <aside class="campaign-side">${checkPanelHtml(campaign, check)}</aside>
    </div>`;

  app.querySelectorAll("[data-export]").forEach((button) => {
    button.addEventListener("click", () => {
      const name = slug(campaign.name);
      if (button.dataset.export === "json") download(`${name}.json`, JSON.stringify(campaign, null, 2), "application/json");
      else if (button.dataset.export === "players") download(`${name}-player-handout.md`, toMarkdown(campaign, { secrets: false }));
      else download(`${name}-dm-binder.md`, toMarkdown(campaign));
      button.closest("details").open = false;
    });
  });
}

// --- Builder pages (campaign details and entries) ------------------------------------------------

/** Shared wiring for both builder pages: live preview, phone tabs, and the Save button. */
function startBuilder(formId, chipText, update, onSave) {
  setPage("builder", "builder", "campaigns");
  setSaveTarget(formId);
  setMobileTab("edit");
  const form = document.getElementById(formId);
  let timer;
  const refresh = () => {
    clearTimeout(timer);
    timer = setTimeout(update, 200);
  };
  form.addEventListener("input", refresh);
  form.addEventListener("change", refresh);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    onSave();
  });
  const chip = document.getElementById("verdict-chip");
  if (chip) {
    chip.className = "verdict-chip chip-green";
    chip.querySelector("small").textContent = chipText;
  }
  update();
  return form;
}

// Read every field of a form by its id, as { name: value }.
const readForm = (formId) => Object.fromEntries(new FormData(document.getElementById(formId)).entries());
const LINK_HINT = `<small class="hint">Write <code>[[Name]]</code> to link to another page in this campaign.</small>`;

// The campaign's own details.
export function showCampaignDetails(id) {
  const campaign = loadCampaign(id);
  if (!campaign) return notFound();
  const c = campaign;
  const levels = Array.from({ length: 20 }, (_, i) => i + 1);
  app.innerHTML = `
<form id="campaign-form" class="item-form campaign-form" novalidate>
  <div class="form-head">
    <div>
      <p class="eyebrow"><a href="${campaignHref(c)}">${esc(c.name || "New campaign")}</a> · Details</p>
      <h1>${c.name ? "Edit campaign details" : "Start your campaign"}</h1>
    </div>
    <div class="form-actions"><button type="submit" class="btn">${icon("check")} Save details</button></div>
  </div>
  <fieldset class="card">
    <legend>The big idea</legend>
    <div class="edition-toggle" role="radiogroup" aria-label="Rules edition">
      <span class="label">Rules edition</span>
      ${EDITIONS.map((ed) => `<label class="pill"><input type="radio" name="edition" value="${ed}" ${c.edition === ed ? "checked" : ""}>
        <span>${ed} ${ed === "2024" ? "(5.5e)" : "(5e)"}</span></label>`).join("")}
    </div>
    <label class="field wide"><span class="label">Campaign name</span>
      <input name="name" value="${esc(c.name)}" maxlength="80" placeholder="The Lanterns of Hollowmere" autocapitalize="words"></label>
    <label class="field wide"><span class="label">One-line pitch</span>
      <textarea name="pitch" rows="2" maxlength="400" placeholder="The lanterns that keep the mist out are going dark, and something in the lake is waiting.">${esc(c.pitch)}</textarea>
      <small class="hint">Try: heroes must [goal] before [villain] [does something terrible].</small></label>
    <div class="row">
      <label class="field grow"><span class="label">World or region</span>
        <input name="setting" value="${esc(c.setting)}" maxlength="80" placeholder="The Mistlake Valley"></label>
      <label class="field"><span class="label">Tone</span><select name="tone">${options(TONES, c.tone)}</select></label>
    </div>
  </fieldset>
  <fieldset class="card">
    <legend>The party</legend>
    <div class="row">
      <label class="field"><span class="label">Party level</span><select name="level">${options(levels, c.level)}</select></label>
      <label class="field"><span class="label">Number of characters</span><select name="party_size">${options([1, 2, 3, 4, 5, 6, 7, 8], c.party_size)}</select></label>
    </div>
    <p class="hint">Fight difficulty is measured for this many characters at this level. Update it when the party levels up.</p>
    <label class="field wide"><span class="label">Player characters <small>(one per line)</small></span>
      <textarea name="players" rows="4" placeholder="Brom, dwarf cleric (Sam)&#10;Wisp, elf rogue (Alex)">${esc(c.players)}</textarea></label>
  </fieldset>
  <fieldset class="card">
    <legend>Table notes</legend>
    <label class="field wide"><span class="label">House rules <small>(players can see these)</small></span>
      <textarea name="house_rules" rows="3" placeholder="Drinking a potion yourself is a Bonus Action.">${esc(c.house_rules)}</textarea></label>
    <label class="field wide"><span class="label">DM notes <small>(only for you)</small></span>
      <textarea name="notes" rows="4" placeholder="The big secret behind the whole campaign...">${esc(c.notes)}</textarea>${LINK_HINT}</label>
  </fieldset>
  <div class="form-foot"><button type="submit" class="btn">${icon("check")} Save details</button></div>
</form>
<aside class="live-column" id="preview">
  <p class="live-caption"><span class="live-dot" aria-hidden="true"></span>Live preview <span>updates as you type</span></p>
  <div id="live" aria-live="polite"></div>
  <p class="delete-form"><button type="button" class="btn-link danger" id="delete">Delete this campaign</button></p>
</aside>`;

  const form = startBuilder("campaign-form", "Campaign details", () => {
    if (!document.getElementById("campaign-form")) return;
    const draft = campaignFromForm(campaign, readForm("campaign-form"));
    document.getElementById("live").innerHTML = coverHtml(draft) + checkPanelHtml(draft, checkCampaign(draft));
  }, () => {
    storeCampaign(campaignFromForm(campaign, readForm("campaign-form")));
    toast("✓ Saved on this device");
    location.hash = campaignHref(campaign);
  });

  document.getElementById("delete").addEventListener("click", () => {
    const n = campaign.entries.length;
    if (!confirm(`Delete ${campaign.name || "this campaign"}${n ? ` and its ${n} page${n === 1 ? "" : "s"}` : ""} for good?`)) return;
    saveCampaigns(loadCampaigns().filter((x) => x && x.id !== campaign.id));
    toast("Deleted");
    location.hash = "#/campaigns";
  });
  return form;
}

/** The campaign's "cover page" in the details preview. */
function coverHtml(c) {
  const facts = [["Setting", c.setting], ["Tone", c.tone], ["Party", `${c.party_size} characters, level ${c.level}`], ["Rules", `${c.edition} edition`]]
    .filter(([, v]) => v);
  return `<article class="statblock lore-page rarity-legendary">
    <span class="statblock-ribbon" aria-hidden="true"></span>
    <header class="statblock-head"><h2 class="statblock-name">${esc(c.name || "Untitled campaign")}</h2>
      <p class="statblock-type">A campaign</p></header>
    <div class="statblock-rule" aria-hidden="true"></div>
    ${c.pitch ? `<p class="statblock-part lore-pitch">${linkedInline(c.pitch, c)}</p>` : ""}
    <dl class="lore-facts">${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
    ${c.house_rules ? `<h3 class="lore-heading">House rules</h3>${linkedParagraphs(c.house_rules, c)}` : ""}
    ${c.notes ? `<div class="lore-secret"><p class="lore-secret-label">DM only</p>${linkedParagraphs(c.notes, c)}</div>` : ""}
  </article>`;
}

// --- The entry editor ---------------------------------------------------------------------------

function fieldHtml(campaign, entry, field, library) {
  const value = entry[field.key];
  const hint = field.hint ? `<small class="hint">${esc(field.hint)}</small>` : "";
  const label = `<span class="label">${esc(field.label)}</span>`;
  switch (field.kind) {
    case "select":
      return `<label class="field">${label}<select name="${field.key}">${options(field.options, value)}</select>${hint}</label>`;
    case "number":
      return `<label class="field small">${label}<input type="number" inputmode="numeric" name="${field.key}" min="${field.min}" max="${field.max}" value="${value ?? ""}">${hint}</label>`;
    case "date":
      return `<label class="field">${label}<input type="date" name="${field.key}" value="${esc(value)}">${hint}</label>`;
    case "ref": {
      const choices = entriesOf(campaign, field.ref).filter((e) => e.id !== entry.id);
      const none = `<option value="">(none)</option>`;
      return `<label class="field">${label}<select name="${field.key}">${none}${choices.map((e) =>
        `<option value="${esc(e.id)}" ${e.id === value ? "selected" : ""}>${esc(entryTitle(e))}</option>`).join("")}</select>
        ${choices.length ? hint : `<small class="hint">No ${ENTRY_TYPES[field.ref].many} yet. Add one and it shows up here.</small>`}</label>`;
    }
    case "creature":
      return `<label class="field wide">${label}<input name="${field.key}" value="${esc(value)}" list="my-creatures" placeholder="Barrow Warden">${hint}</label>`;
    case "textarea":
      return `<label class="field wide">${label}<textarea name="${field.key}" rows="${field.rows || 3}" placeholder="${esc(field.placeholder || "")}">${esc(value)}</textarea>${field.hint ? hint : ""}</label>`;
    case "encounter": {
      const crs = [`<option value="">CR?</option>`, ...CR_TABLE.map((r) => `<option value="${r.cr}">CR ${r.cr}</option>`)].join("");
      const rows = Array.from({ length: ENCOUNTER_ROWS }, (_, i) => {
        const m = value[i] || { name: "", cr: "", count: 1 };
        return `<div class="monster-row">
          <label class="field grow"><span class="label">Monster ${i + 1}</span>
            <input name="monster_name_${i}" value="${esc(m.name)}" list="my-creatures" placeholder="${i ? "" : "Bramble Wolf"}" data-monster="${i}"></label>
          <label class="field small"><span class="label">CR</span>
            <select name="monster_cr_${i}">${crs.replace(`value="${esc(m.cr)}"`, `value="${esc(m.cr)}" selected`)}</select></label>
          <label class="field tiny"><span class="label">How many</span>
            <input type="number" inputmode="numeric" name="monster_count_${i}" min="1" max="30" value="${m.count}"></label>
        </div>`;
      }).join("");
      return `<div class="encounter-box">
        <p class="label">${esc(field.label)} <small>(optional)</small></p>
        <p class="hint">Pick monsters you made in the creature forge, or type any name and choose its CR.
          The preview tells you how hard the fight is for a party of ${campaign.party_size} at level ${campaign.level}.</p>
        ${rows}</div>`;
    }
    case "treasure":
      return `<div class="treasure-box"><p class="label">${esc(field.label)} <small>(optional)</small></p>
        <div class="row">${Array.from({ length: TREASURE_ROWS }, (_, i) =>
          `<label class="field grow"><span class="visually-hidden">Treasure ${i + 1}</span>
            <input name="treasure_${i}" value="${esc(value[i] || "")}" list="my-items" placeholder="${["50 gp", "A magic item you made", ""][i]}"></label>`).join("")}</div>
        <p class="hint">Type the name of an item you saved and it links to its stat block.</p></div>`;
    default:
      return `<label class="field wide">${label}<input name="${field.key}" value="${esc(value)}" placeholder="${esc(field.placeholder || "")}">${hint}</label>`;
  }
}

function entryFormHtml(campaign, entry, isSaved, library) {
  const type = ENTRY_TYPES[entry.type];
  const fields = type.fields;
  // Short fields (selects, numbers, refs) sit side by side in rows; long ones get their own line.
  const isShort = (f) => ["select", "number", "date", "ref"].includes(f.kind);
  const shortHtml = fields.filter(isShort).map((f) => fieldHtml(campaign, entry, f, library)).join("");
  const longHtml = fields.filter((f) => !isShort(f)).map((f) => fieldHtml(campaign, entry, f, library)).join("");
  const namePh = { place: "The Drowned Lantern", npc: "Pip Thistlewick", faction: "The Lamplighters' Guild", session: "The First Lantern Goes Out", event: "The lighthouse goes dark" }[entry.type];
  return `
<form id="entry-form" class="item-form entry-form" novalidate>
  <div class="form-head">
    <div>
      <p class="eyebrow"><a href="${campaignHref(campaign, entry.type)}">${esc(campaign.name || "Untitled campaign")}</a> · ${esc(type.plural)}</p>
      <h1>${isSaved ? esc(entryTitle(entry)) : `New ${type.label.toLowerCase()}`}</h1>
    </div>
    <div class="form-actions"><button type="submit" class="btn">${icon("check")} Save</button></div>
  </div>
  <fieldset class="card">
    <legend>${esc(type.label)}</legend>
    <label class="field wide"><span class="label">${entry.type === "session" ? "Session title <small>(optional)</small>" : "Name"}</span>
      <input name="name" value="${esc(entry.name)}" maxlength="80" placeholder="${esc(namePh)}" autocapitalize="words"></label>
    <div class="row wrap-row">${shortHtml}</div>
  </fieldset>
  <fieldset class="card">
    <legend>Details</legend>
    ${longHtml}
    ${LINK_HINT}
  </fieldset>
  <fieldset class="card secret-card">
    <legend>${icon("eye")} DM secret</legend>
    <label class="field wide"><span class="label">${entry.type === "session" ? "Secrets and clues to reveal" : "What the players don't know yet"}</span>
      <textarea name="secret" rows="3" placeholder="${entry.type === "session" ? "The broken lantern was cut, not cracked." : "Only you will see this. It's left out of the player handout."}">${esc(entry.secret)}</textarea></label>
  </fieldset>
  <datalist id="my-creatures">${library.creatures.map((c) => `<option value="${esc(c.name)}">CR ${esc(c.cr)}</option>`).join("")}</datalist>
  <datalist id="my-items">${library.items.map((i) => `<option value="${esc(i.name)}">${esc(i.rarity)}</option>`).join("")}</datalist>
  <div class="form-foot"><button type="submit" class="btn">${icon("check")} Save</button></div>
</form>
<aside class="live-column" id="preview">
  <p class="live-caption"><span class="live-dot" aria-hidden="true"></span>Live preview <span>updates as you type</span></p>
  <div id="live" aria-live="polite"></div>
  ${isSaved ? `<p class="delete-form"><button type="button" class="btn-link danger" id="delete">Delete this ${type.label.toLowerCase()}</button></p>` : ""}
</aside>`;
}

/**
 * Open the entry editor. Pass an entry id to edit it, or a type to add a new one.
 * Returns false when the campaign or entry isn't saved here.
 */
export function showEntry(campaignId, entryId, newType = "") {
  const campaign = loadCampaign(campaignId);
  if (!campaign) return notFound();
  let entry;
  if (entryId) {
    entry = findEntry(campaign, entryId);
    if (!entry) return notFound("Page");
  } else {
    if (!ENTRY_TYPES[newType]) return notFound("Page");
    entry = blankEntry(campaign, newType);
  }
  const isSaved = Boolean(entryId);
  const library = loadLibrary();
  app.innerHTML = entryFormHtml(campaign, entry, isSaved, library);

  const current = () => entryFromForm(entry.type, readForm("entry-form"), entry.id);
  const form = startBuilder("entry-form", ENTRY_TYPES[entry.type].label, () => {
    if (!document.getElementById("entry-form")) return; // you left the page before the timer fired
    const draft = current();
    // Preview against the campaign as it would be after saving, so links to this entry work.
    const preview = { ...campaign, entries: [...campaign.entries.filter((e) => e.id !== draft.id), draft] };
    document.getElementById("live").innerHTML = entryPageHtml(preview, isSaved ? draft : { ...draft, id: "" }, library);
  }, () => {
    const saved = current();
    if (!isSaved) saved.id = newId();
    const fresh = loadCampaign(campaign.id) || campaign; // re-read, in case another tab changed it
    const index = fresh.entries.findIndex((e) => e.id === saved.id);
    if (index >= 0) fresh.entries[index] = saved;
    else fresh.entries.push(saved);
    storeCampaign(cleanCampaign(fresh));
    toast("✓ Saved on this device");
    location.hash = campaignHref(campaign, saved.type);
  });

  // Picking one of your saved creatures fills in its CR for you.
  form.querySelectorAll("[data-monster]").forEach((input) => {
    input.addEventListener("change", () => {
      const match = library.creatures.find((c) => c.name.toLowerCase() === input.value.trim().toLowerCase());
      const select = form.querySelector(`[name="monster_cr_${input.dataset.monster}"]`);
      if (match && select && [...select.options].some((o) => o.value === match.cr)) {
        select.value = match.cr;
        select.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });
  });

  document.getElementById("delete")?.addEventListener("click", () => {
    if (!confirm(`Delete ${entryTitle(entry)} for good?`)) return;
    const fresh = loadCampaign(campaign.id) || campaign;
    fresh.entries = fresh.entries.filter((e) => e.id !== entry.id);
    storeCampaign(cleanCampaign(fresh)); // cleaning also clears any links that pointed at it
    toast("Deleted");
    location.hash = campaignHref(campaign, entry.type);
  });
  return true;
}
