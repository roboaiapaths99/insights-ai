from pathlib import Path
from pydantic_settings import BaseSettings

_ROOT_ENV = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    PROJECT_NAME: str = "Academic Insights"

    # Gemini config
    GEMINI_API_KEY: str | None = None
    GEMINI_MODEL: str = "gemini-3.5-flash-lite"

    # 🔐 AUTH / JWT CONFIG
    JWT_SECRET_KEY: str = "change-this-secret"  # Default for development
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 1 day

    # 🗄️ DATABASE
    # Use SUPABASE_DB_URL or DATABASE_URL for any SQLAlchemy-compatible URL.
    # For Supabase, paste the PostgreSQL connection string from Project Settings > Database.
    DATABASE_URL: str = "sqlite:///./academics_insights.db"
    SUPABASE_DB_URL: str | None = None

    # 🌐 CORS
    CORS_ORIGINS: list[str] = ["*"]

    class Config:
        env_file = (".env", str(_ROOT_ENV))
        case_sensitive = True
        # The deployment .env also contains POSTGRES_* variables used by
        # Docker Compose. They are not application settings, so ignore them.
        extra = "ignore"


settings = Settings()
