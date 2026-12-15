from secrets import token_urlsafe

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "Entrelacs Wellbeing Portal"
    database_url: str = "postgresql+psycopg://app:app@localhost:5432/entrelacs"
    jwt_secret_key: SecretStr = Field(default_factory=lambda: SecretStr(token_urlsafe(48)), min_length=32)
    access_token_expire_minutes: int = Field(default=60, gt=0)
    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]


settings = Settings()
