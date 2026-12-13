# Homebrew Helper

Turn your homebrew D&D items into balanced, table-ready stat blocks.

Homebrew Helper is a free web app for **beginner Dungeon Masters**. You describe a magic item (or a piece of
ordinary gear), and it:

1. **Checks the balance** against the official rarity guidelines and shows a traffic-light verdict.
2. **Explains anything that looks off** in plain words, with a "Try:" suggestion for each finding.
3. **Formats a clean stat block** in either **2014 (5e)** or **2024 (5.5e)** style, ready to download or copy as
   Markdown, plain text, or JSON.

The checker helps, it never blocks: warnings are advice, and only true errors (like a missing name) stop an export.

**Use it:** https://th3banda1d3.github.io/DnD-Homebrew-Helper/ (live once GitHub Pages is switched on; see
[Publishing](#publishing-on-github-pages)). It works on phones too, and you can add it to your home screen.

![The item builder: form on the left, live stat block and balance check on the right](docs/builder.png)

---

## How it works

The whole app runs **inside your browser**. There is no server and no database, so GitHub Pages can host it for free.

- **Python is the brain.** The balance checker, the stat-block wording, and the exports are all Python, in the
  `homebrew/` folder. A tool called [Pyodide](https://pyodide.org) runs real Python inside the web page.
- **JavaScript is the hands.** `site/app.js` draws the pages, listens as you type, saves items, and starts
  downloads.
- **They talk through `homebrew/api.py`**, passing JSON (plain text both languages understand) back and forth.
- **Your items are saved on your device**, in the browser's built-in storage (`localStorage`). Nothing is sent
  anywhere. Use **Back up all items** on the home page to keep a copy or move items to another device.

Here's what happens when you type in the form:

1. `app.js` notices you typed, waits a moment, and reads every field into a small object.
2. It hands that to `api.preview()` in Python.
3. Python turns it into an `Item` (the blueprint in `homebrew/models.py`), runs every balance rule, and writes the
   stat block and findings as HTML (`homebrew/render.py`).
4. `app.js` puts that HTML into the right-hand panel and updates the verdict light on the phone bar.

### Why Python in the browser? (the trade-off)

We could have rewritten the checker in JavaScript, the browser's own language. We kept Python instead, so the
code you're learning is the code that runs.

- **The good:** one language for all the rules, the same `pytest` tests, and nothing new to learn to change a rule.
- **The cost:** the browser downloads Python itself (about 6 MB) the first time someone visits, which takes a few
  seconds. After that the browser remembers it, and the app starts quickly.

If that first load ever feels too slow, the rules could be moved to JavaScript later. The tests make that a safe
change.

### Where things live

```
homebrew/              The Python rules engine (runs in the browser through Pyodide)
  api.py               The functions the web page calls. Start reading here.
  models.py            The Item blueprint: every field an item has.
  forms.py             Turns form text into an Item, fixing typos and out-of-range numbers.
  statblock.py         Builds the stat block and the Markdown / text exports.
  render.py            Writes the preview and balance panel as HTML.
  starters.py          The starter templates (+X weapon, wand, potion...).
  glossary.py          Plain-language definitions shown when you tap or hover a term.
  balance/
    settings.py        EVERY number the checker uses. Tune balance here.
    power.py           The power score: adds up what an item does, subtracts its limits.
    rules.py           The individual rules. One small function per problem.
    checker.py         Runs all the rules and decides the traffic-light verdict.
    findings.py        What a rule hands back: severity, title, why, and fix.
site/                  The web page: index.html, app.js, style.css, icons
tests/                 Automated tests (run with `pytest`)
build.py               Puts the website together in _site/
.github/workflows/     Tests and publishes the site automatically
```

---

## Run it on your computer

You need **Python 3.11 or newer**. Check by opening a terminal and typing `python --version` (on a Mac, try
`python3 --version`). If you don't have it, install it from [python.org/downloads](https://www.python.org/downloads/).
On Windows, tick **"Add Python to PATH"** in the installer.

```bash
git clone https://github.com/Th3BandA1d3/DnD-Homebrew-Helper.git
cd DnD-Homebrew-Helper
python build.py --serve
```

Open **http://localhost:8000**. Press **Ctrl + C** in the terminal to stop. After you change a file, stop it and
run `python build.py --serve` again, then refresh the page.

The app itself needs nothing but Python. You need an internet connection the first time, because the page
downloads Pyodide.

### Try it on your phone before it's online

1. Make sure your phone and computer are on the **same Wi-Fi**, and run `python build.py --serve`.
2. Find your computer's local address. On Windows, run `ipconfig` and look for **IPv4 Address**. On a Mac, open
   System Settings > Wi-Fi > Details. It looks like `192.168.1.23`.
3. On your phone, open `http://192.168.1.23:8000`, using your own number. (On Windows, click **Allow** if the
   firewall asks.)

On a phone, a bar at the bottom lets you flip between **Edit** and **Preview**. It also shows the live verdict light
and keeps **Save** in reach. Tap any dotted word to read what it means.

<img src="docs/phone.png" alt="The preview on a phone, with the Edit / Preview / Save bar at the bottom" width="300">

### Run the tests

The tests check every balance rule, the stat-block wording, and the bridge the page uses. To run them, first make a
virtual environment. This is a private folder of libraries just for this project.

```bash
python -m venv .venv
source .venv/bin/activate        # Windows (PowerShell): .venv\Scripts\Activate.ps1
pip install -r requirements.txt
pytest
```

You should see something like `81 passed`. GitHub also runs them on every pull request.

### Try it yourself: add a rule

1. Open `homebrew/balance/rules.py` and copy any small rule, such as `rule_cursed_needs_text`.
2. Rename it, change what it looks for, and write a helpful `why` and `fix`.
3. Add it to the `ALL_RULES` list at the bottom of the file.
4. Add a test for it in `tests/test_rules.py`, then run `pytest`.
5. Run `python build.py --serve` and watch your rule appear in the app.

---

## Publishing on GitHub Pages

The workflow in `.github/workflows/pages.yml` does the work. On every pull request it runs the tests and builds the
site. On every push to `main` it does the same and then publishes the site.

One-time setup, done by the repository owner:

1. **Make the repository public** (Settings > General > Danger Zone > Change visibility). GitHub's free plan only
   publishes Pages from public repositories.
2. **Turn on Pages**: Settings > Pages > Build and deployment > Source: **GitHub Actions**.
3. Merge to `main`, or open the **Actions** tab and run **Test and publish**.

The site appears at **https://th3banda1d3.github.io/DnD-Homebrew-Helper/** a minute or two later.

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
template items and text are original. Python in the browser by [Pyodide](https://pyodide.org) (MPL-2.0).

Code is under the license in [LICENSE](LICENSE).
