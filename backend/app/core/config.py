from pydantic_settings import BaseSettings
import os


class Settings(BaseSettings):
    APP_NAME: str = "ClearPulse"
    VERSION: str = "0.1.0"
    DEBUG: bool = True

    DATABASE_URL: str = f"sqlite+aiosqlite:////Users/suryav/2026_works/clearpulse/clearpulse.db"

    SECRET_KEY: str = "dev-secret-key-change-in-production"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 1 day
    ALGORITHM: str = "HS256"

    # Drift detection defaults
    DRIFT_THRESHOLD_PSI: float = 0.2
    DRIFT_THRESHOLD_KS: float = 0.05

    # Alert defaults
    ALERT_CHECK_INTERVAL_SECONDS: int = 300

    class Config:
        env_file = ".env"


settings = Settings()
