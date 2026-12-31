"""All settings, read from environment variables (prefix SS_) and backend/.env."""
from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
LOOPBACK = {"127.0.0.1", "localhost", "::1"}


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="SS_", env_file=BACKEND_DIR / ".env", env_file_encoding="utf-8", extra="ignore")

    host: str = "127.0.0.1"
    port: int = 8000
    allow_non_local: bool = False
    allowed_origins: str = "http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:4173,http://localhost:4173"

    data_dir: Path = BACKEND_DIR / "data"
    models_dir: Path = BACKEND_DIR / "models"
    temp_dir: Path = BACKEND_DIR / "temp"
    exports_dir: Path = BACKEND_DIR / "exports"
    log_dir: Path = BACKEND_DIR / "logs"
    log_level: str = "INFO"

    max_upload_gb: float = 8.0
    keep_orphan_media_days: float = 7.0
    ffmpeg_path: str = ""
    ffprobe_path: str = ""

    allow_model_download: bool = True
    large_model: Literal["large-v3", "large-v2", "large-v3-turbo"] = "large-v3"
    beam_size: int = 5
    cpu_threads: int = 0  # 0 = choose from the number of cores

    # Whisper has no "Hinglish" language. These two decide how that menu entry is handled.
    hinglish_language: Literal["hi", "en"] = "hi"
    hinglish_prompt: str = "Haan dosto, aaj hum is video mein baat karenge. Yeh Hinglish hai, Hindi aur English dono mix karke."

    @field_validator("data_dir", "models_dir", "temp_dir", "exports_dir", "log_dir")
    @classmethod
    def _absolute(cls, v: Path) -> Path:
        v = v.expanduser()
        return v if v.is_absolute() else (BACKEND_DIR / v).resolve()

    @property
    def origins(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.allowed_origins.split(",") if o.strip()]

    @property
    def media_dir(self) -> Path:
        return self.data_dir / "media"

    @property
    def db_path(self) -> Path:
        return self.data_dir / "subtitle_studio.db"

    @property
    def max_upload_bytes(self) -> int:
        return int(self.max_upload_gb * 1024**3)

    def ensure_dirs(self) -> None:
        for d in (self.data_dir, self.media_dir, self.models_dir, self.temp_dir, self.exports_dir, self.log_dir):
            d.mkdir(parents=True, exist_ok=True)


@lru_cache
def get_settings() -> Settings:
    return Settings()
