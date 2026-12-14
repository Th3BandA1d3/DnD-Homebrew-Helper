// Small helpers shared by every page: icons, the toast message, downloads,
// switching pages, and the phone Edit / Preview bar.
// app.js (items) and creatures.js (creatures) both import from here,
// so the two builders look and behave the same.

const app = document.getElementById("app");

export function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// Make text safe to put inside HTML (so a name like <b> shows as text).
export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// Small line icons drawn for this app (24 x 24 grid, drawn in the text color).
export const ICON_PATHS = {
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
  // Creature icons
  paw: '<circle cx="7" cy="9" r="1.8"/><circle cx="11" cy="5.5" r="1.8"/><circle cx="15.5" cy="6" r="1.8"/><circle cx="18.5" cy="10" r="1.8"/><path d="M12.5 11c-3 0-6 4-6 6.5 0 1.7 1.4 2.5 3 2 1.2-.4 2-.7 3-.7s1.8.3 3 .7c1.6.5 3-.3 3-2 0-2.5-3-6.5-6-6.5z"/>',
  dagger: '<path d="M14.5 3.5 20.5 9.5 11 14 10 13z"/><path d="M8 11l5 5M9.5 14.5l-5 5"/>',
  leaf: '<path d="M5 19c0-8 5-14 15-15 0 10-6 15-14 15z"/><path d="M5 19 13 11"/>',
  skull: '<path d="M12 3c-4.4 0-8 3.1-8 7.5 0 2.4 1.1 4.1 2.5 5V19h11v-3.5c1.4-.9 2.5-2.6 2.5-5C20 6.1 16.4 3 12 3z"/><circle cx="9" cy="11" r="1.6"/><circle cx="15" cy="11" r="1.6"/><path d="M10.5 19v2M13.5 19v2"/>',
  fist: '<path d="M7 11V7.5a1.5 1.5 0 0 1 3 0V10M10 9V6.5a1.5 1.5 0 0 1 3 0V10M13 9.5V7a1.5 1.5 0 0 1 3 0v3.5M16 9.5a1.5 1.5 0 0 1 3 0V14c0 3.9-2.7 7-6.5 7S7 18.4 7 15v-1.5a2 2 0 0 1 2-2h3"/>',
  flame: '<path d="M12 3c1 3.5 5 5.5 5 10.5a5 5 0 0 1-10 0c0-2.4 1.3-4 2.5-5 0 2 1 3 2 3.5C11 9 11 6 12 3z"/>',
  // Campaign icons
  map: '<path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z"/><path d="M9 4v13.5M15 6.5V20"/>',
  pin: '<path d="M12 21s-6.5-6.2-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.4"/>',
  person: '<circle cx="12" cy="7.5" r="3.5"/><path d="M4.5 20.5c.8-4 3.8-6.5 7.5-6.5s6.7 2.5 7.5 6.5"/>',
  banner: '<path d="M6 21V3"/><path d="M6 4h12l-2.5 4L18 12H6"/>',
  book: '<path d="M4 5.5C6.5 4 9.5 4 12 5.5v14c-2.5-1.5-5.5-1.5-8 0z"/><path d="M12 5.5c2.5-1.5 5.5-1.5 8 0v14c-2.5-1.5-5.5-1.5-8 0"/>',
  hourglass: '<path d="M6.5 3h11M6.5 21h11"/><path d="M7.5 3c0 5 9 5 9 9s-9 4-9 9M16.5 3c0 5-9 5-9 9s9 4 9 9"/>',
  lantern: '<path d="M9 3h6M12 3v2"/><path d="M8 7h8l-1 11H9z"/><path d="M7 7h10M7.5 18h9M12 10.5c1 1 1.2 2.5 0 4-1.2-1.5-1-3 0-4z"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  claw: '<path d="M5 20c2-6 2-11 0-16 4 3 6 8 5 16M11 20c1.5-5 1.5-10 0-15 3.5 3 5 8 4.5 15M17 20c1-4 1-8 0-12 2.5 2.5 3.5 6.5 3 12"/>',

};
export const CATEGORY_ICON = {
  Weapon: "sword", Armor: "shield", Potion: "flask", Wand: "wand", "Wondrous Item": "amulet",
  "Mundane Gear": "hammer", Ring: "ring", Staff: "staff", Rod: "rod", Scroll: "scroll",
};
export function icon(name) {
  return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICON_PATHS[name] || ICON_PATHS.amulet}</svg>`;
}

let toastTimer;
export function toast(message) {
  const el = document.getElementById("toast");
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 2400);
}

export function download(filename, text, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Switch to a page. `name` is home, creatures, campaigns, builder, or about.
 * `section` says whether we're in the items, creatures or campaigns part of the app,
 * so the top bar highlights the right tab and the "New" button makes the right thing.
 */
export function setPage(name, mainClass, section = "items") {
  document.body.dataset.page = name;
  document.body.dataset.section = section;
  app.className = mainClass;
  app.removeAttribute("data-view");
  const current = name === "about" ? "#/about" : section === "creatures" ? "#/creatures" : section === "campaigns" ? "#/campaigns" : "#/";
  document.querySelectorAll(".topbar nav a").forEach((link) => {
    if (link.getAttribute("href") === current) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  // The "New" button. Checked before use: a phone may still show an older copy of
  // index.html for a while after an update, and a missing button must never stop the app.
  const newButton = document.getElementById("nav-new");
  if (newButton) {
    const what = { creatures: ["#/creatures/new", "creature"], campaigns: ["#/campaigns/new", "campaign"] }[section] || ["#/new", "item"];
    newButton.href = what[0];
    const words = newButton.querySelector(".nav-new-what");
    if (words) words.textContent = what[1];
  }
}

// Phones: flip between the form and the preview.
// It only changes data-view on <main>; the CSS does the showing and hiding.
export function setMobileTab(view) {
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

/** Big tabs under the hero, to hop between items, creatures and campaigns. */
export function forgeSwitch(current) {
  const tab = (key, href, iconName, title, sub) => `
    <a class="forge-tab${key === current ? " is-current" : ""}" href="${href}" ${key === current ? 'aria-current="page"' : ""}>
      <span class="forge-tab-icon">${icon(iconName)}</span>
      <span class="forge-tab-text"><strong>${title}</strong><small>${sub}</small></span>
    </a>`;
  return `<nav class="forge-switch" aria-label="What to make">
    ${tab("items", "#/", "amulet", "Magic items", "Rarity check, from Common to Legendary")}
    ${tab("creatures", "#/creatures", "claw", "Creatures", "CR check, from CR 0 to CR 30")}
    ${tab("campaigns", "#/campaigns", "map", "Campaigns", "Places, people and sessions")}
  </nav>`;
}

/** Point the phone bar's Save button at the form on this page. */
export function setSaveTarget(formId) {
  document.querySelector(".mobile-save")?.setAttribute("form", formId);
}
