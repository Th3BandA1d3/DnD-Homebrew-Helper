# Homebrew Helper

Turn your homebrew D&D items into balanced, table-ready stat blocks.

Homebrew Helper is a small web app for **beginner Dungeon Masters**. You describe a magic item (or a piece of
ordinary gear), and it:

1. **Checks the balance** against the official rarity guidelines and shows a traffic-light verdict.
2. **Explains anything that looks off** in plain words, with a "Try:" suggestion for each finding.
3. **Formats a clean stat block** in either **2014 (5e)** or **2024 (5.5e)** style, ready to export as
   Markdown, plain text, or JSON.

The checker helps, it never blocks: warnings are advice, and only true errors (like a missing name) stop an export.

![The item builder: form on the left, live stat block and balance check on the right](docs/builder.png)

---

## Run it on your computer

You need **Python 3.11 or newer**. Check by opening a terminal and typing `python --version`
(on a Mac, try `python3 --version`). If you don't have it, install it from
[python.org/downloads](https://www.python.org/downloads/). On Windows, tick **"Add Python to PATH"** in the installer.

**1. Get the code** (the first time only):

```bash
git clone https://github.com/Th3BandA1d3/DnD-Homebrew-Helper.git
cd DnD-Homebrew-Helper
```

**2. Make a virtual environment** (the first time only). This is a private folder of libraries just for this
project, so it never clashes with other Python projects on your computer.

```bash
# Mac / Linux
python3 -m venv .venv

# Windows
python -m venv .venv
```

**3. Turn the virtual environment on** (every time you open a new terminal):

```bash
# Mac / Linux
source .venv/bin/activate

# Windows (PowerShell)
.venv\Scripts\Activate.ps1
```

Your prompt now starts with `(.venv)`. That's how you know it's on.

**4. Install the libraries** (the first time, and again whenever `requirements.txt` changes):

```bash
pip install -r requirements.txt
```

**5. Start the app:**

```bash
uvicorn app.main:app --reload
```

Open **http://127.0.0.1:8000** in your browser. `--reload` means the app restarts by itself every time you save a
code file, so you can change something and just refresh the page. Press **Ctrl + C** in the terminal to stop it.

Your saved items live in a file called `homebrew.db` in the project folder. Delete it to start fresh.

### Use it on your phone

The app is built to work on phones too. On a phone, the form and the preview don't fit side by side, so a bar at the
bottom of the screen lets you flip between **Edit** and **Preview**. It also shows the live verdict light and keeps
**Save** in reach. Tap any dotted word to read what it means.

<img src="docs/phone.png" alt="The preview on a phone, with the Edit / Preview / Save bar at the bottom" width="300">

To try it on your own phone while the app runs on your computer:

1. Make sure your phone and computer are on the **same Wi-Fi**.
2. Start the app so other devices can reach it:

   ```bash
   uvicorn app.main:app --reload --host 0.0.0.0
   ```

   `--host 0.0.0.0` means "accept visitors from my home network", not just from this computer.
   (On Windows, click **Allow** if the firewall asks.)
3. Find your computer's local address. On Windows, run `ipconfig` and look for **IPv4 Address**. On a Mac, open
   System Settings > Wi-Fi > Details. It looks like `192.168.1.23`.
4. On your phone, open `http://192.168.1.23:8000`, using your own number.
5. Optional: add it to your home screen so it opens like an app. On an iPhone, tap Share and then
   **Add to Home Screen**. On Android, tap the menu and then **Add to Home screen** or **Install app**.

This only works while your computer is running the app. Putting it online so it works anywhere is planned for
Phase 3 (hosting).

### Run the tests

```bash
pytest
```

You should see something like `74 passed`. Run this after every change: if a test fails, it tells you exactly
which rule or page broke.

---

## How it works

Here's what happens when you type in the form:

1. **HTMX** (a tiny library loaded by the page) notices you typed, waits a third of a second, then quietly sends
   the whole form to the address `/preview`.
2. **FastAPI** runs the Python function tied to `/preview` in `app/main.py`.
3. That function turns the form into an **Item** (the blueprint in `app/models.py`).
4. The **balance checker** (`app/balance/`) scores the item and runs every rule on it.
5. **Jinja** fills in the template `app/templates/partials/live.html` with the stat block and the findings.
6. HTMX swaps that fresh HTML into the right-hand panel. No page reload, and no JavaScript written by us.

Pressing **Save item** is an ordinary form submit: FastAPI stores the item in the SQLite database and sends you back
to the builder.

### Where things live

```
app/
  main.py              Every page and button ("routes"). Start reading here.
  models.py            The Item blueprint: every field an item has.
  forms.py             Turns form text into an Item, fixing typos and out-of-range numbers.
  statblock.py         Builds the stat block and the Markdown / text exports.
  starters.py          The starter templates (+X weapon, wand, potion...).
  glossary.py          Plain-language definitions shown when you hover over a term.
  database.py          Connects to the SQLite file.
  balance/
    settings.py        EVERY number the checker uses. Tune balance here.
    power.py           The power score: adds up what an item does, subtracts its limits.
    rules.py           The individual rules. One small function per problem.
    checker.py         Runs all the rules and decides the traffic-light verdict.
    findings.py        What a rule hands back: severity, title, why, and fix.
  templates/           The HTML pages (Jinja templates).
  static/              The stylesheet and the HTMX library.
tests/                 Automated tests (run with `pytest`).
```

### The power score, in one paragraph

Each mechanic adds points and each limit takes some away. One point is about one step of rarity: a +1 weapon scores
1 (Uncommon), a +2 weapon 2 (Rare), +1 armor 1.5 (Rare). The total lands in a band, and if the band doesn't match the
rarity you picked, the checker explains why and suggests what to change. All the numbers are in
`app/balance/settings.py`, so after a playtest you can nudge one, run `pytest`, and see what moves.

### Try it yourself: add a rule

1. Open `app/balance/rules.py` and copy any small rule, such as `rule_cursed_needs_text`.
2. Rename it, change what it looks for, and write a helpful `why` and `fix`.
3. Add it to the `ALL_RULES` list at the bottom of the file.
4. Add a test for it in `tests/test_rules.py`, then run `pytest`.

---

## What's in this first version

This covers Phase 0 (setup) and Phase 1 (MVP item builder) from the project outline.

- Item builder form with a 2014 / 2024 edition switch
- Live stat-block preview that updates as you type
- Balance check with a power-score meter, traffic-light verdict, and 15 rules, each explaining "why it matters"
- Plain-language tooltips on game terms (hover the dotted words)
- Six starter templates, including mundane gear
- Save, edit, and delete items
- Works on phones: Edit / Preview switcher, live verdict bar, touch-sized fields, add to home screen
- Export as Markdown, plain text, or JSON (blocked only by errors, never by warnings)
- Suggested price and character level, following the chosen edition

### Defaults we picked (easy to change)

- **New items start in 2024 rules.** Flip the switch at the top of the form for 2014.
- **The checker is gentle.** Most findings are warnings or tips. Only a missing name, a rarity that doesn't fit the
  category, or magic on mundane gear counts as an error.
- **Mundane gear is included** in Phase 1, using the same builder.

### Coming next (Phase 2 ideas)

Tuning the power score through playtesting, comparisons with official SRD items, an edition converter, and image /
PDF export.

---

## Credits and legal

This app references rules from the System Reference Document 5.1 and 5.2.1 by Wizards of the Coast LLC, available at
[dndbeyond.com/srd](https://www.dndbeyond.com/srd), licensed under the
[Creative Commons Attribution 4.0 International License](https://creativecommons.org/licenses/by/4.0/legalcode).
Homebrew Helper is unofficial fan content and is not approved or endorsed by Wizards of the Coast. All starter
template items and text are original. HTMX is included under its BSD license.

Code is under the license in [LICENSE](LICENSE).
