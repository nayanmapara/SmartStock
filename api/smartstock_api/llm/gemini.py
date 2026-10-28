"""Gemini adapter for the LLM port, using the Google Gen AI SDK (google-genai).

Two ways of calling Gemini are supported (GEMINI_API_STYLE in api/.env):
  * interactions      client.interactions.create(...)   Google's recommended API for new apps
  * generate_content  client.models.generate_content(...) the classic API

Both ask for JSON that follows a JSON Schema ("structured output"), so the reply
can be checked field by field before anything is shown to the user.
Docs: https://ai.google.dev/gemini-api/docs/interactions/structured-output
"""
from __future__ import annotations

import json
import logging
import time

from .base import LlmError

log = logging.getLogger("smartstock.llm.gemini")


def _status_of(err: Exception) -> int | None:
    for attr in ("status_code", "code"):
        val = getattr(err, attr, None)
        if isinstance(val, int):
            return val
    return None


def _classify(err: Exception) -> LlmError:
    name = type(err).__name__.lower()
    text = str(err)[:300]
    if "timeout" in name or "timed out" in text.lower():
        return LlmError("timeout", text)
    status = _status_of(err)
    if status in (401, 403) or "api key" in text.lower():
        return LlmError("auth", text)
    if status == 429 or "resource_exhausted" in text.lower():
        return LlmError("quota", text)
    if status == 404:
        return LlmError("model", text)
    if status == 400:
        return LlmError("bad_request", text)
    if status and status >= 500:
        return LlmError("unavailable", text)
    if "connect" in name or "network" in text.lower():
        return LlmError("unavailable", text)
    return LlmError("unavailable", f"{type(err).__name__}: {text}")


class GeminiClient:
    provider = "gemini"

    def __init__(self, settings, sdk_client=None):
        self.model = settings.gemini_model
        self.style = settings.gemini_api_style
        self.thinking_level = settings.gemini_thinking_level
        self.timeout = settings.gemini_timeout_seconds
        if sdk_client is None:
            from google import genai  # imported here so the API still starts without the SDK

            sdk_client = genai.Client(api_key=settings.gemini_api_key)
        self._client = sdk_client

    # -- public -------------------------------------------------------------------
    def generate_json(self, system: str, prompt: str, schema: dict) -> dict:
        started = time.monotonic()
        try:
            text = self._call(system, prompt, schema, self.thinking_level)
        except LlmError as e:
            # Some models don't accept a thinking level: retry once without it.
            if e.kind == "bad_request" and self.thinking_level and "think" in e.detail.lower():
                log.warning("Gemini rejected thinking_level=%s; retrying without it", self.thinking_level)
                text = self._call(system, prompt, schema, "")
            else:
                raise
        log.info("Gemini %s (%s) answered in %.1fs", self.model, self.style, time.monotonic() - started)
        return self._parse(text)

    # -- internals ----------------------------------------------------------------
    def _call(self, system: str, prompt: str, schema: dict, thinking: str) -> str:
        try:
            if self.style == "generate_content":
                return self._generate_content(system, prompt, schema, thinking)
            return self._interactions(system, prompt, schema, thinking)
        except LlmError:
            raise
        except Exception as e:  # noqa: BLE001 - every SDK/network error becomes an LlmError
            raise _classify(e) from e

    def _interactions(self, system: str, prompt: str, schema: dict, thinking: str) -> str:
        generation_config: dict = {"temperature": 0.2, "max_output_tokens": 2048}
        if thinking:
            generation_config["thinking_level"] = thinking
        interaction = self._client.interactions.create(
            model=self.model,
            system_instruction=system,
            input=prompt,
            response_format={"type": "text", "mime_type": "application/json", "schema": schema},
            generation_config=generation_config,
            store=False,  # don't keep the store's data on Google's side
            timeout=self.timeout,
        )
        text = getattr(interaction, "output_text", None)
        if not text:
            raise LlmError("bad_output", f"empty reply (status={getattr(interaction, 'status', '?')})")
        return text

    def _generate_content(self, system: str, prompt: str, schema: dict, thinking: str) -> str:
        from google.genai import types

        config = types.GenerateContentConfig(
            system_instruction=system,
            response_mime_type="application/json",
            response_json_schema=schema,
            temperature=0.2,
            max_output_tokens=2048,
            thinking_config=types.ThinkingConfig(thinking_level=thinking) if thinking else None,
            http_options=types.HttpOptions(timeout=int(self.timeout * 1000)),
        )
        response = self._client.models.generate_content(model=self.model, contents=prompt, config=config)
        text = getattr(response, "text", None)
        if not text:
            raise LlmError("bad_output", "empty reply")
        return text

    @staticmethod
    def _parse(text: str) -> dict:
        cleaned = text.strip()
        if cleaned.startswith("```"):
            cleaned = cleaned.strip("`")
            cleaned = cleaned[cleaned.find("{"):]
        try:
            value = json.loads(cleaned)
        except json.JSONDecodeError as e:
            raise LlmError("bad_output", f"not JSON: {text[:120]!r}") from e
        if not isinstance(value, dict):
            raise LlmError("bad_output", "JSON was not an object")
        return value
