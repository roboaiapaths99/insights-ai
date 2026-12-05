from __future__ import annotations

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from core.config import settings

DB_URL = (settings.SUPABASE_DB_URL or settings.DATABASE_URL).strip()

# Some Supabase connection examples still use the legacy postgres:// scheme.
# SQLAlchemy/psycopg2 expects postgresql://.
if DB_URL.startswith("postgres://"):
    DB_URL = "postgresql://" + DB_URL[len("postgres://"):]

if DB_URL.startswith(("http://", "https://")):
    raise ValueError(
        "SUPABASE_DB_URL/DATABASE_URL must be a PostgreSQL connection string "
        "(postgresql://...), not the Supabase project URL (https://...)."
    )

connect_args = {}
if DB_URL.startswith("sqlite"):
    connect_args = {"check_same_thread": False}

engine = create_engine(
    DB_URL,
    connect_args=connect_args,
    pool_pre_ping=True,
    future=True,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
