"""Language-model adapters. `build_llm(settings)` returns the configured client or None."""
from __future__ import annotations

import logging

from .base import LlmClient, LlmError

log = logging.getLogger("smartstock.llm")


def build_llm(settings) -> LlmClient | None:
    """Gemini when LLM_PROVIDER=gemini and a key is set; otherwise None (keyword answers)."""
    if not settings.llm_enabled:
        return None
    try:
        from .gemini import GeminiClient

        return GeminiClient(settings)
    except ImportError:
        log.error("google-genai is not installed. Run: pip install -r requirements.txt")
        return None


__all__ = ["LlmClient", "LlmError", "build_llm"]
