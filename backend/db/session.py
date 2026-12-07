from __future__ import annotations

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from core.config import settings

DB_URL = (settings.SUPABASE_DB_URL or settings.DATABASE_URL or "sqlite:///./academics_insights.db").strip()
if not DB_URL:
    DB_URL = "sqlite:///./academics_insights.db"

# Some Supabase connection examples still use the legacy postgres:// scheme.
# SQLAlchemy/psycopg2 expects postgresql://.
if DB_URL.startswith("postgres://"):
    DB_URL = "postgresql+psycopg2://" + DB_URL[len("postgres://"):]
elif DB_URL.startswith("postgresql://"):
    DB_URL = "postgresql+psycopg2://" + DB_URL[len("postgresql://"):]

if DB_URL.startswith(("http://", "https://")):
    raise ValueError(
        "SUPABASE_DB_URL/DATABASE_URL must be a PostgreSQL connection string "
        "(postgresql://...), not the Supabase project URL (https://...)."
    )

connect_args = {}
engine_kwargs = {}
if DB_URL.startswith("sqlite"):
    connect_args = {"check_same_thread": False}
else:
    if "supabase." in DB_URL and "sslmode=" not in DB_URL:
        connect_args = {"sslmode": "require"}
    # Keep total connections across Gunicorn workers well under Supabase Session Pooler's 15-client limit
    engine_kwargs = {
        "pool_size": 3,
        "max_overflow": 2,
        "pool_timeout": 30,
        "pool_recycle": 300,
    }

engine = create_engine(
    DB_URL,
    connect_args=connect_args,
    pool_pre_ping=True,
    future=True,
    **engine_kwargs,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
