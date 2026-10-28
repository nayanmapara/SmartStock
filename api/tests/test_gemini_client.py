"""GeminiClient builds the right SDK call and turns failures into clear LlmErrors.
A fake SDK object is used, so these tests never touch the internet or need a key."""
from types import SimpleNamespace

import pytest

from smartstock_api.config import Settings
from smartstock_api.llm.base import LlmError
from smartstock_api.llm.gemini import GeminiClient

SCHEMA = {"type": "object", "properties": {"kind": {"type": "string"}}, "required": ["kind"]}


class ApiError(Exception):
    def __init__(self, status_code, message):
        super().__init__(message)
        self.status_code = status_code


class FakeInteractions:
    def __init__(self, replies):
        self.replies = list(replies)
        self.calls = []

    def create(self, **kwargs):
        self.calls.append(kwargs)
        reply = self.replies.pop(0)
        if isinstance(reply, Exception):
            raise reply
        return SimpleNamespace(output_text=reply, status="completed")


def client(*replies, **settings):
    fake = SimpleNamespace(interactions=FakeInteractions(replies))
    s = Settings(gemini_api_key="AIzaTEST", **settings)
    return GeminiClient(s, sdk_client=fake), fake.interactions


def test_sends_structured_output_request():
    g, fake = client('{"kind": "answer"}', gemini_model="gemini-3.8-flash", gemini_thinking_level="low")
    assert g.generate_json("system text", "question", SCHEMA) == {"kind": "answer"}
    call = fake.calls[0]
    assert call["model"] == "gemini-3.8-flash"
    assert call["system_instruction"] == "system text"
    assert call["input"] == "question"
    assert call["response_format"] == {"type": "text", "mime_type": "application/json", "schema": SCHEMA}
    assert call["generation_config"]["thinking_level"] == "low"
    assert call["store"] is False


def test_code_fenced_json_is_accepted():
    g, _ = client('```json\n{"kind": "clarify"}\n```')
    assert g.generate_json("s", "q", SCHEMA) == {"kind": "clarify"}


@pytest.mark.parametrize("status,kind", [(401, "auth"), (403, "auth"), (429, "quota"), (404, "model"), (503, "unavailable")])
def test_http_errors_are_classified(status, kind):
    g, _ = client(ApiError(status, "boom"))
    with pytest.raises(LlmError) as e:
        g.generate_json("s", "q", SCHEMA)
    assert e.value.kind == kind


def test_retries_without_thinking_level_when_model_rejects_it():
    g, fake = client(ApiError(400, "thinking_level is not supported for this model"), '{"kind": "answer"}')
    assert g.generate_json("s", "q", SCHEMA) == {"kind": "answer"}
    assert "thinking_level" in fake.calls[0]["generation_config"]
    assert "thinking_level" not in fake.calls[1]["generation_config"]


def test_non_json_reply_is_bad_output():
    g, _ = client("Sure! Here you go")
    with pytest.raises(LlmError) as e:
        g.generate_json("s", "q", SCHEMA)
    assert e.value.kind == "bad_output"
