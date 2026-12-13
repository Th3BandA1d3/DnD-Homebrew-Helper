"""Tests that use the web app like a browser would."""

import os

import pytest

os.environ["HOMEBREW_DB"] = "sqlite://"  # an in-memory database, thrown away after the tests

from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402
from sqlmodel import Session, SQLModel, create_engine  # noqa: E402

from app.database import get_session  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture
def client():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    SQLModel.metadata.create_all(engine)

    def session_override():
        with Session(engine) as session:
            yield session

    app.dependency_overrides[get_session] = session_override
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def test_home_page_lists_templates(client):
    page = client.get("/")
    assert page.status_code == 200
    assert "Start from a template" in page.text and "Wand with charges" in page.text


@pytest.mark.parametrize("starter", ["", "weapon", "armor", "potion", "wand", "wondrous", "gear"])
def test_builder_opens_for_every_template(client, starter):
    assert client.get(f"/items/new?starter={starter}").status_code == 200


def test_live_preview_returns_checks(client):
    page = client.post("/preview", data={"name": "Big Stick", "category": "Weapon", "rarity": "Uncommon",
                                         "attack_bonus": "3", "edition": "2024"})
    assert page.status_code == 200
    assert "Big Stick" in page.text
    assert "Likely unbalanced" in page.text


def test_save_edit_export_and_delete(client):
    created = client.post("/items", data={"name": "Ring of Embers", "category": "Ring", "rarity": "Uncommon",
                                          "edition": "2024", "resistances": "fire", "requires_attunement": "on"},
                          follow_redirects=False)
    assert created.status_code == 303
    url = created.headers["location"].split("?")[0]

    assert "Ring of Embers" in client.get(url).text
    assert "Ring of Embers" in client.get("/").text

    client.post(url, data={"name": "Ring of Cinders", "category": "Ring", "rarity": "Rare", "edition": "2024",
                           "resistances": "fire", "requires_attunement": "on"})
    md = client.get(f"{url}/export/md")
    assert md.status_code == 200 and md.text.startswith("### Ring of Cinders")
    assert client.get(f"{url}/export/json").json()["rarity"] == "Rare"

    client.post(f"{url}/delete")
    assert client.get(url).status_code == 404


def test_errors_block_export_but_warnings_do_not(client):
    created = client.post("/items", data={"name": "", "rarity": "Rare"}, follow_redirects=False)
    url = created.headers["location"].split("?")[0]
    blocked = client.get(f"{url}/export/md")
    assert blocked.status_code == 422 and "Your item needs a name" in blocked.text

    created = client.post("/items", data={"name": "Too Strong", "category": "Weapon", "rarity": "Common",
                                          "attack_bonus": "3"}, follow_redirects=False)
    url = created.headers["location"].split("?")[0]
    assert client.get(f"{url}/export/txt").status_code == 200


def test_bad_numbers_never_crash(client):
    page = client.post("/preview", data={"attack_bonus": "lots", "charges": "-4", "spell_name_0": "Light",
                                         "spell_level_0": "99", "rarity": "nonsense"})
    assert page.status_code == 200


def test_phone_bar_and_verdict_chip(client):
    """The builder page has the phone bar, and each live update also refreshes its verdict chip."""
    page = client.get("/items/new?starter=weapon")
    assert 'class="mobile-bar"' in page.text and 'id="verdict-chip"' in page.text
    assert 'hx-swap-oob' not in page.text  # only live updates swap it

    live = client.post("/preview", data={"name": "Big Stick", "category": "Weapon", "rarity": "Common",
                                         "attack_bonus": "3"})
    assert 'id="verdict-chip"' in live.text and 'hx-swap-oob="true"' in live.text
    assert "Likely unbalanced" in live.text


def test_home_screen_files(client):
    manifest = client.get("/static/manifest.webmanifest")
    assert manifest.status_code == 200 and manifest.json()["short_name"] == "Homebrew"
    assert client.get("/static/icon-192.png").status_code == 200
