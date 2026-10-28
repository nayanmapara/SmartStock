import sys
from pathlib import Path

import pytest

API_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(API_DIR))

from smartstock_api.config import Settings  # noqa: E402
from smartstock_api.store import load_store  # noqa: E402

DATA = API_DIR.parent / "web" / "src" / "data" / "sample-data.json"


@pytest.fixture
def data():
    return load_store(DATA)


@pytest.fixture
def offline_settings():
    """Settings with no Gemini key, so tests never call the internet."""
    return Settings(llm_provider="none", gemini_api_key="", sample_data_path=DATA, log_level="WARNING")
