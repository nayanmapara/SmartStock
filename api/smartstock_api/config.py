"""Settings for the SmartStock API, read from environment variables / api/.env."""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import load_dotenv

API_DIR = Path(__file__).resolve().parent.parent

PROVIDERS = ("gemini", "none")
API_STYLES = ("interactions", "generate_content")
THINKING_LEVELS = ("", "minimal", "low", "medium", "high")


def _split(value: str) -> list[str]:
    return [v.strip() for v in value.split(",") if v.strip()]


@dataclass(frozen=True)
class Settings:
    llm_provider: str = "gemini"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.8-flash"
    gemini_api_style: str = "interactions"
    gemini_thinking_level: str = "low"
    gemini_timeout_seconds: float = 12.0
    flask_port: int = 5000
    cors_origins: list[str] = field(default_factory=lambda: ["http://localhost:5173"])
    sample_data_path: Path = API_DIR.parent / "web" / "src" / "data" / "sample-data.json"
    log_level: str = "INFO"

    @property
    def llm_enabled(self) -> bool:
        return self.llm_provider == "gemini" and bool(self.gemini_api_key)

    def problems(self) -> list[str]:
        """Human-readable configuration problems (shown in /api/assistant/status and at start-up)."""
        out = []
        if self.llm_provider not in PROVIDERS:
            out.append(f"LLM_PROVIDER must be one of {', '.join(PROVIDERS)} (got '{self.llm_provider}').")
        if self.llm_provider == "gemini" and not self.gemini_api_key:
            out.append("GEMINI_API_KEY is empty, so the built-in keyword answers are used. "
                       "Add your key to api/.env and restart the API.")
        if self.gemini_api_key and not self.gemini_api_key.startswith("AIza"):
            out.append("GEMINI_API_KEY doesn't look like a Gemini key (they start with 'AIza').")
        if self.gemini_api_style not in API_STYLES:
            out.append(f"GEMINI_API_STYLE must be one of {', '.join(API_STYLES)}.")
        if self.gemini_thinking_level not in THINKING_LEVELS:
            out.append("GEMINI_THINKING_LEVEL must be minimal, low, medium, high or empty.")
        if not self.sample_data_path.exists():
            out.append(f"Sample data not found at {self.sample_data_path}.")
        return out


def load_settings(env_file: Path | None = None) -> Settings:
    """Load api/.env (if present) and build Settings. Real environment variables win."""
    load_dotenv(env_file or API_DIR / ".env", override=False)
    data_path = Path(os.getenv("SAMPLE_DATA_PATH", "../web/src/data/sample-data.json"))
    if not data_path.is_absolute():
        data_path = (API_DIR / data_path).resolve()
    try:
        timeout = float(os.getenv("GEMINI_TIMEOUT_SECONDS", "12") or 12)
    except ValueError:
        timeout = 12.0
    try:
        port = int(os.getenv("FLASK_PORT", "5000") or 5000)
    except ValueError:
        port = 5000
    return Settings(
        llm_provider=os.getenv("LLM_PROVIDER", "gemini").strip().lower() or "gemini",
        gemini_api_key=os.getenv("GEMINI_API_KEY", "").strip(),
        gemini_model=os.getenv("GEMINI_MODEL", "gemini-3.8-flash").strip() or "gemini-3.8-flash",
        gemini_api_style=os.getenv("GEMINI_API_STYLE", "interactions").strip().lower() or "interactions",
        gemini_thinking_level=os.getenv("GEMINI_THINKING_LEVEL", "low").strip().lower(),
        gemini_timeout_seconds=max(2.0, timeout),
        flask_port=port,
        cors_origins=_split(os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")),
        sample_data_path=data_path,
        log_level=os.getenv("LOG_LEVEL", "INFO").strip().upper() or "INFO",
    )
