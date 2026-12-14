# Homebrew Helper

Turn your homebrew D&D items and creatures into balanced, table-ready stat blocks, and keep your campaign in one place.

**Use it now: https://th3banda1d3.github.io/DnD-Homebrew-Helper/** (works on phones too, and you can add it to your
home screen).

<img src="docs/home-screen.png" alt="The Homebrew app icon on iPhone and Android home screens" width="420">

To add it to your phone: on an iPhone, open the link in Safari, tap **Share**, then **Add to Home Screen**. On
Android, open it in Chrome, tap the **⋮** menu, then **Add to Home screen** (or **Install app**). It appears as
**Homebrew** and opens full-screen like an app.

Homebrew Helper is a free web app for **beginner Dungeon Masters**. You describe a magic item (or a piece of
ordinary gear), and it:

1. **Checks the balance** against the official rarity guidelines and shows a traffic-light verdict.
2. **Explains anything that looks off** in plain words, with a "Try:" suggestion for each finding.
3. **Formats a clean stat block** in either **2014 (5e)** or **2024 (5.5e)** style, ready to download or copy as
   Markdown, plain text, or JSON.

The checker helps, it never blocks: warnings are advice, and only true errors (like a missing name) stop an export.

![The item builder: form on the left, live stat block and balance check on the right](docs/builder.png)

---

## How it works

The whole app is plain HTML, CSS, and JavaScript that runs **inside your browser**. There is no server and no
database, so GitHub Pages hosts it for free, and it opens almost instantly.

- **`site/js/` is the brain.** The balance checker, the stat-block wording, and the exports. `engine.js` is its
  front door.
- **`site/app.js` is the hands.** It draws the pages, listens as you type, saves items, and starts downloads.
- **Your items are saved on your device**, in the browser's built-in storage (`localStorage`). Nothing is sent
  anywhere. Use **Back up all items** on the home page to keep a copy or move items to another device.

Here's what happens when you type in the form:

1. `app.js` notices you typed, waits a moment, and reads every field into a small object.
2. It hands that to `preview()` in `engine.js`.
3. `forms.js` turns the form into an item, `checker.js` runs every rule in `rules.js`, and `render.js` writes the
   stat block and findings as HTML.
4. `app.js` puts that HTML into the right-hand panel and updates the verdict light on the phone bar.

### Where things live

```
site/                  The whole website. GitHub Pages publishes this folder as-is.
  index.html           The page shell: top bar, phone bar, footer.
  app.js               Draws each page, saves items, handles buttons. Start reading here.
  creatures.js         The creature pages: list, templates, builder (works like app.js).
  campaigns.js         The campaign notebook pages: list, tabs, entry editor, downloads.
  ui.js                Helpers both builders share: icons, toast, downloads, the phone bar.
  style.css            The look, including the phone layout.
  js/
    engine.js          The front door to the rules: preview, export, templates.
    settings.js        EVERY number the checker uses. Tune balance here.
    rules.js           The individual rules. One small function per problem.
    power.js           The power score: adds up what an item does, subtracts its limits.
    checker.js         Runs all the rules and decides the traffic-light verdict.
    findings.js        What a rule hands back: severity, title, why, and fix.
    models.js          The item blueprint: every field an item has, and the choice lists.
    forms.js           Turns form text into an item, fixing typos and out-of-range numbers.
    statblock.js       Builds the stat block and the Markdown / text exports.
    render.js          Writes the preview and balance panel as HTML.
    starters.js        The starter templates (+X weapon, wand, potion...).
    glossary.js        Plain-language definitions shown when you tap or hover a term.
    creatures/         The creature checker, built the same way as the item one:
      engine.js        Front door: check, preview, export, templates.
      settings.js      The CR table (XP, proficiency, AC, HP, damage, to-hit, DC). Tune here.
      model.js         A creature's fields, the form cleaner, and modifier / HP / attack math.
      math.js          Works out the CR it plays like: defense, offense, and the average.
      rules.js         The creature rules, one small function each.
      statblock.js     2014 and 2024 stat block wording, HTML, Markdown and text.
      starters.js      Six original starter creatures, each tuned to fit its CR.
      suggest.js       "Suggest stats for this CR": typical AC, hit dice and damage for a CR.
    campaigns/         The campaign notebook:
      engine.js        Front door: make a campaign from a template, list summaries.
      settings.js      The XP budget per character (SRD 5.2.1) and tone choices. Tune here.
      model.js         Every kind of page (place, person, faction, session, event) as a list of fields.
      check.js         "Game night check" and how hard a fight is for your party.
      render.js        The parchment pages, [[Name]] links, and the Markdown binder / player handout.
      starters.js      The example campaign (The Lanterns of Hollowmere) and a one-shot outline.
  icon.svg             The HH logo, drawn with shapes. icon-*.png are made from it.
  manifest.webmanifest Tells phones the app's name (Homebrew), icon, and colors.
tests/                 Automated tests (run with `npm test`)
.github/workflows/     Tests and publishes the site automatically
```

### JavaScript, if you're coming from Python

Most ideas carry over. A few differences you'll see everywhere in this code:

| Python | JavaScript |
| --- | --- |
| `def score(item):` | `function score(item) {` ... `}` |
| `x = 5` | `const x = 5;` (never changes) or `let x = 5;` (can change) |
| `{"name": "Blade"}` (dict) | `{ name: "Blade" }` (object) |
| `item["name"]` | `item.name` |
| `f"+{bonus} to AC"` | `` `+${bonus} to AC` `` (backticks) |
| `for x in things:` | `for (const x of things) {` |
| `from rules import check` | `import { check } from "./rules.js";` |
| `True`, `False`, `None` | `true`, `false`, `null` |

---

## Run it on your computer

Browsers only load JavaScript modules from a web address, not by double-clicking the file, so you start a tiny local
web server. You already have one, because it comes with Python:

```bash
git clone https://github.com/Th3BandA1d3/DnD-Homebrew-Helper.git
cd DnD-Homebrew-Helper
python -m http.server 8000 --directory site
```

(On a Mac, use `python3`.) Open **http://localhost:8000**. Press **Ctrl + C** in the terminal to stop. After you
change a file, just refresh the page.

### Try it on your phone over Wi-Fi

1. Start the server as above, with your phone and computer on the **same Wi-Fi**.
2. Find your computer's local address. On Windows, run `ipconfig` and look for **IPv4 Address**. On a Mac, open
   System Settings > Wi-Fi > Details. It looks like `192.168.1.23`.
3. On your phone, open `http://192.168.1.23:8000`, using your own number.

On a phone, a bar at the bottom lets you flip between **Edit** and **Preview**. It also shows the live verdict light
and keeps **Save** in reach. Tap any dotted word to read what it means.

<img src="docs/phone.png" alt="The preview on a phone, with the Edit / Preview / Save bar at the bottom" width="300">

### Run the tests

The tests check every balance rule, the stat-block wording, and the engine the page uses. They use Node's built-in
test runner, so there's nothing to install except [Node.js](https://nodejs.org) (version 20 or newer; pick "LTS").

```bash
npm test
```

You should see `# pass 48` and `# fail 0`. GitHub also runs them on every pull request.

### Try it yourself: add a rule

1. Open `site/js/rules.js` and copy any small rule, such as `ruleCursedNeedsText`.
2. Rename it, change what it looks for, and write a helpful `why` and `fix`.
3. Add it to the `ALL_RULES` list at the bottom of the file.
4. Add a test for it in `tests/rules.test.js`, then run `npm test`.
5. Refresh the page and watch your rule appear.

---

## Publishing

`.github/workflows/pages.yml` runs the tests on every pull request. Every time something is merged to `main`, it runs
them again and publishes the `site/` folder to **https://th3banda1d3.github.io/DnD-Homebrew-Helper/** (Settings >
Pages > Source is set to **GitHub Actions**).

---

## What's in this version

- Item builder with a 2014 / 2024 edition switch, and a live stat block that updates as you type
- Balance check with a power-score meter, traffic-light verdict, and 15 rules, each explaining "why it matters"
- Plain-language tooltips on game terms
- Six starter templates, including mundane gear
- Save, edit, and delete items on your device, plus backup and restore
- Download or copy as Markdown, plain text, or JSON. Only errors block this, never warnings.
- Suggested price and character level, following the chosen edition
- Phone-friendly: Edit / Preview switcher, live verdict bar, touch-sized fields, add to home screen
- **Creature builder** (new): six starter monsters from CR 1/4 to CR 7, a live 2014 or 2024 stat block, and a CR
  check. You type ability scores, hit dice and attacks; hit points, to-hit bonuses, damage and save DCs are worked
  out for you. The check compares defense (HP and AC) and offense (damage per round and to-hit) against the CR
  table and explains anything off in plain words. Save, back up, and export work like items.
- **Suggest stats for this CR:** pick a CR and the forge fills in a typical AC, hit dice, attack bonus and damage
  (with Undo). **Spellcasting:** pick the casting ability and list spells at will, 3/day and 1/day; the save DC
  and spell attack bonus are worked out, and the entry is worded for 2014 (a trait) or 2024 (an action).

- **Campaign notebook** (new): pages for places, people, factions, sessions and a timeline, all linked together.
  Pick a place in a dropdown, or write `[[Name]]` in any text to link to another page; each page lists what
  connects to it. Every page has a private **DM secret** box. Sessions have a strong start, scenes, a fight
  (pick creatures you made, or any monster and its CR) and treasure (link items you made). The fight shows how hard
  it is for your party using the XP budget from SRD 5.2.1. A **Game night check** lists what a first session still
  needs. Download a **DM binder** (with secrets) or a **player handout** (no secrets) as Markdown.

**Defaults we picked (easy to change):** new items start in 2024 rules, the checker is gentle (mostly warnings and
tips), and mundane gear is included.

**Coming next (Phase 2 ideas):** tuning the power score through playtesting, comparisons with official SRD items, an
edition converter, and image / PDF export.

---

## Credits and legal

This app references rules from the System Reference Document 5.1 and 5.2.1 by Wizards of the Coast LLC, available at
[dndbeyond.com/srd](https://www.dndbeyond.com/srd), licensed under the
[Creative Commons Attribution 4.0 International License](https://creativecommons.org/licenses/by/4.0/legalcode).
Homebrew Helper is unofficial fan content and is not approved or endorsed by Wizards of the Coast. All starter
template items and text are original.

Code is under the license in [LICENSE](LICENSE).
