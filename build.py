"""Build the website into the _site folder, ready for GitHub Pages.

What it does:
  1. Copies everything in site/ (the page, styles, icons) into _site/.
  2. Zips the Python rules engine (the homebrew/ folder) into _site/homebrew.zip.
     The page downloads that zip and runs it in the browser with Pyodide.

Usage:
  python build.py           build once
  python build.py --serve   build, then open a local test server at http://localhost:8000
"""

import shutil
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).parent
OUT = ROOT / "_site"


def build() -> None:
    if OUT.exists():
        shutil.rmtree(OUT)
    shutil.copytree(ROOT / "site", OUT)
    with zipfile.ZipFile(OUT / "homebrew.zip", "w", zipfile.ZIP_DEFLATED) as zf:
        for path in sorted((ROOT / "homebrew").rglob("*.py")):
            zf.write(path, path.relative_to(ROOT).as_posix())
    # An empty .nojekyll file tells GitHub Pages to serve files exactly as they are.
    (OUT / ".nojekyll").touch()
    files = sum(1 for _ in OUT.rglob("*") if _.is_file())
    print(f"Built {files} files into {OUT.name}/")


def serve(port: int = 8000) -> None:
    import functools
    import http.server

    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(OUT))
    print(f"Open http://localhost:{port} in your browser. Press Ctrl + C to stop.")
    http.server.ThreadingHTTPServer(("", port), handler).serve_forever()


if __name__ == "__main__":
    build()
    if "--serve" in sys.argv:
        serve()
