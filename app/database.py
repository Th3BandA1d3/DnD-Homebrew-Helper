"""Database setup.

SQLite keeps the whole database in one file (homebrew.db) next to the code,
so there is no database server to install. The file is created the first time
the app starts.
"""

import os

from sqlmodel import Session, SQLModel, create_engine

DATABASE_URL = os.environ.get("HOMEBREW_DB", "sqlite:///homebrew.db")

# check_same_thread=False lets FastAPI use the connection from different threads.
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})


def create_tables() -> None:
    """Make any tables that don't exist yet. Safe to run every startup."""
    SQLModel.metadata.create_all(engine)


def get_session():
    """Hand each web request its own database session, then close it."""
    with Session(engine) as session:
        yield session
