"""The LLM port: what the Conversation subsystem needs from a language model.

The domain only depends on this interface (ILlmClient in the design model), so the
provider can be swapped by adding one adapter class, e.g. gemini.py.
"""
from __future__ import annotations

from typing import Protocol


class LlmError(Exception):
    """A model call failed. `kind` tells the caller what happened, in plain terms."""

    MESSAGES = {
        "timeout": "The AI service took too long to answer.",
        "auth": "The Gemini API key was rejected. Check GEMINI_API_KEY in api/.env.",
        "quota": "The Gemini free-tier limit was reached. Wait a minute and try again.",
        "model": "The Gemini model name wasn't found. Check GEMINI_MODEL in api/.env.",
        "bad_request": "Gemini rejected the request.",
        "unavailable": "The AI service is unavailable right now.",
        "bad_output": "The AI answer wasn't in the expected format.",
        "not_configured": "No AI provider is configured.",
    }

    def __init__(self, kind: str, detail: str = ""):
        self.kind = kind
        self.detail = detail
        super().__init__(f"{kind}: {detail}" if detail else kind)

    @property
    def user_message(self) -> str:
        return self.MESSAGES.get(self.kind, "The AI service failed.")


class LlmClient(Protocol):
    provider: str
    model: str

    def generate_json(self, system: str, prompt: str, schema: dict) -> dict:
        """Return the model's answer parsed as JSON that follows `schema`. Raises LlmError."""
        ...
