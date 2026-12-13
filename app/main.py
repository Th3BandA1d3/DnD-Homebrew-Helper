"""The web app: every page and button lives here as a "route".

A route is a Python function tied to a web address. When your browser asks
for that address, FastAPI calls the function and sends back what it returns
(usually an HTML page filled in by a Jinja template).

Run it with:   uvicorn app.main:app --reload
"""

import mimetypes
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.responses import HTMLResponse, JSONResponse, PlainTextResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from sqlmodel import Session, select

from app import statblock
from app.balance import settings as balance_settings
from app.balance.checker import check_item
from app.database import create_tables, get_session
from app.forms import SPELL_ROWS, form_to_fields, item_from_form, item_from_starter, spell_rows
from app.glossary import GLOSSARY
from app.models import ABILITIES, MASTERY_OPTIONS, Category, Edition, Item, Rarity, Recharge, UsesLimit
from app.starters import STARTERS

HERE = Path(__file__).parent
mimetypes.add_type("application/manifest+json", ".webmanifest")  # the phone "install" file


@asynccontextmanager
async def lifespan(app: FastAPI):
    create_tables()  # runs once when the server starts
    yield


app = FastAPI(title="Homebrew Helper", lifespan=lifespan)
app.mount("/static", StaticFiles(directory=HERE / "static"), name="static")
templates = Jinja2Templates(directory=HERE / "templates")

# Things every template can use without us passing them each time.
templates.env.globals.update(
    glossary=GLOSSARY,
    categories=list(Category),
    rarities=list(Rarity),
    recharges=list(Recharge),
    uses_limits=list(UsesLimit),
    editions=list(Edition),
    masteries=MASTERY_OPTIONS,
    abilities=ABILITIES,
    spell_row_count=SPELL_ROWS,
    suggested_level=balance_settings.SUGGESTED_LEVEL,
)


def live_context(item: Item) -> dict:
    """Everything the preview + balance panel needs."""
    return {
        "item": item,
        "type_line": statblock.type_line(item),
        "parts": statblock.to_html_parts(item),
        "price_hint": statblock.price_hint(item),
        "check": check_item(item),
    }


def get_item_or_404(session: Session, item_id: int) -> Item:
    item = session.get(Item, item_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Item not found")
    return item


# --- Pages ------------------------------------------------------------------------


@app.get("/", response_class=HTMLResponse)
def home(request: Request, session: Session = Depends(get_session)):
    items = session.exec(select(Item).order_by(Item.updated_at.desc())).all()
    return templates.TemplateResponse(
        request, "home.html", {"items": items, "starters": STARTERS, "check_item": check_item}
    )


@app.get("/items/new", response_class=HTMLResponse)
def new_item(request: Request, starter: str = "", edition: str = "2024"):
    if starter in STARTERS:
        fields = {**STARTERS[starter]["fields"], "edition": edition}
        if edition == "2014":
            fields.pop("weapon_mastery", None)  # Weapon Mastery is 2024-only
        item = item_from_starter(fields)
    else:
        item = item_from_form({"edition": edition, "rarity": "Uncommon"})
    return templates.TemplateResponse(
        request, "builder.html", {**live_context(item), "spell_rows": spell_rows(item), "saved": False}
    )


@app.post("/items")
async def create_item(request: Request, session: Session = Depends(get_session)):
    item = item_from_form(await request.form())
    session.add(item)
    session.commit()
    session.refresh(item)
    # 303 tells the browser "go look at this page now" after a form post.
    return RedirectResponse(f"/items/{item.id}?saved=1", status_code=303)


@app.get("/items/{item_id}", response_class=HTMLResponse)
def edit_item(request: Request, item_id: int, saved: int = 0, session: Session = Depends(get_session)):
    item = get_item_or_404(session, item_id)
    return templates.TemplateResponse(
        request,
        "builder.html",
        {**live_context(item), "spell_rows": spell_rows(item), "saved": bool(saved)},
    )


@app.post("/items/{item_id}")
async def update_item(request: Request, item_id: int, session: Session = Depends(get_session)):
    item = get_item_or_404(session, item_id)
    for key, value in form_to_fields(await request.form()).items():
        setattr(item, key, value)
    item.updated_at = datetime.now(timezone.utc)
    session.add(item)
    session.commit()
    return RedirectResponse(f"/items/{item.id}?saved=1", status_code=303)


@app.post("/items/{item_id}/delete")
def delete_item(item_id: int, session: Session = Depends(get_session)):
    item = get_item_or_404(session, item_id)
    session.delete(item)
    session.commit()
    return RedirectResponse("/", status_code=303)


@app.post("/preview", response_class=HTMLResponse)
async def preview(request: Request):
    """Called by HTMX as you type. Returns only the preview + checks panel."""
    item = item_from_form(await request.form())
    # oob=True also sends the phone bar's verdict chip (see partials/verdict_chip.html).
    return templates.TemplateResponse(request, "partials/live.html", {**live_context(item), "oob": True})


@app.get("/items/{item_id}/export/{fmt}")
def export_item(request: Request, item_id: int, fmt: str, session: Session = Depends(get_session)):
    item = get_item_or_404(session, item_id)
    check = check_item(item)
    if check.has_errors:
        # Warnings never block. Only errors do, because the stat block can't be built.
        return templates.TemplateResponse(
            request, "export_blocked.html", {"item": item, "check": check}, status_code=422
        )
    slug = "".join(c if c.isalnum() else "-" for c in item.display_name.lower()).strip("-") or "item"
    if fmt == "md":
        return PlainTextResponse(
            statblock.to_markdown(item),
            media_type="text/markdown",
            headers={"Content-Disposition": f'attachment; filename="{slug}.md"'},
        )
    if fmt == "txt":
        return PlainTextResponse(
            statblock.to_text(item), headers={"Content-Disposition": f'attachment; filename="{slug}.txt"'}
        )
    if fmt == "json":
        data = item.model_dump(mode="json")
        return JSONResponse(data, headers={"Content-Disposition": f'attachment; filename="{slug}.json"'})
    raise HTTPException(status_code=404, detail="Unknown export format")


@app.get("/about", response_class=HTMLResponse)
def about(request: Request):
    return templates.TemplateResponse(
        request, "about.html", {"settings": balance_settings}
    )
