"""End-to-end tests of POST /api/ask with a fake Gemini (no key or internet needed)."""
import pytest

from smartstock_api import create_app
from smartstock_api.llm.base import LlmError


class FakeLlm:
    provider, model = "gemini", "gemini-test"

    def __init__(self, reply):
        self.reply = reply
        self.prompts = []

    def generate_json(self, system, prompt, schema):
        self.prompts.append((system, prompt, schema))
        if isinstance(self.reply, Exception):
            raise self.reply
        return self.reply


def client(settings, llm=None):
    app = create_app(settings, LLM=llm)
    return app.test_client()


def ask(c, question, history=None):
    r = c.post("/api/ask", json={"question": question, "history": history or []})
    return r.status_code, r.get_json()


def test_offline_mode_without_key(offline_settings):
    status, body = ask(client(offline_settings), "What should I restock?")
    assert status == 200
    assert body["mode"] == "offline" and body["kind"] == "answer"
    assert body["rows"][0][0] == "Oat Milk 2L"


def test_gemini_answer_is_used_when_grounded(offline_settings):
    fake = FakeLlm({"kind": "answer", "text": "Reorder Oat Milk 2L now: only 3 left, about 1.2 days of stock.",
                    "rows": [{"label": "Oat Milk 2L", "value": "order 40 from Green Dairy Co."}],
                    "options": [], "source": "Current stock and demand forecast", "link": "/reorder"})
    status, body = ask(client(offline_settings, fake), "What's most urgent to reorder?",
                       [{"role": "user", "text": "hi"}, {"role": "assistant", "text": "Hello!"}])
    assert status == 200
    assert body["mode"] == "gemini" and body["model"] == "gemini-test"
    assert body["rows"] == [["Oat Milk 2L", "order 40 from Green Dairy Co."]]
    assert body["link"] == {"to": "/reorder", "label": "Open reorder list"}
    system, prompt, schema = fake.prompts[0]
    assert "Maple Street Cafe" in system and "Alex Chen" in system
    assert '"suggestedOrder":40' in prompt          # store context is sent
    assert "Owner: hi" in prompt                     # follow-up history is sent
    assert schema["required"][0] == "kind"


def test_made_up_numbers_fall_back_to_built_in_answer(offline_settings):
    fake = FakeLlm({"kind": "answer", "text": "You sold 999 croissants.", "rows": [], "options": [],
                    "source": "", "link": ""})
    _, body = ask(client(offline_settings, fake), "What were my top sellers last week?")
    assert body["mode"] == "fallback" and "figures" in body["notice"]
    assert body["rows"][0][0] == "Paper Cups 12oz"


def test_gemini_error_falls_back_with_reason(offline_settings):
    _, body = ask(client(offline_settings, FakeLlm(LlmError("quota", "429"))), "What is my inventory worth?")
    assert body["mode"] == "fallback" and "limit" in body["notice"]
    assert body["text"].startswith("Your stock is worth $")


def test_write_request_never_reaches_gemini(offline_settings):
    fake = FakeLlm({})
    _, body = ask(client(offline_settings, fake), "Delete the croissant product")
    assert body["kind"] == "refused" and fake.prompts == []


def test_clarify_needs_real_product_names(offline_settings):
    fake = FakeLlm({"kind": "clarify", "text": "Which oat milk?", "rows": [], "options": ["Oat Milk 1L", "Oat Milk 2L", "Soy"],
                    "source": "", "link": ""})
    _, body = ask(client(offline_settings, fake), "How much oat milk?")
    assert body["kind"] == "clarify" and body["options"] == ["Oat Milk 1L", "Oat Milk 2L"]


@pytest.mark.parametrize("question,error", [("", "empty_question"), ("x" * 501, "too_long")])
def test_bad_questions(offline_settings, question, error):
    status, body = ask(client(offline_settings), question)
    assert status == 400 and body["error"] == error


def test_status_and_check_without_key(offline_settings):
    c = client(offline_settings)
    s = c.get("/api/assistant/status").get_json()
    assert s["mode"] == "offline" and len(s["suggestions"]) == 4
    assert c.post("/api/assistant/check").get_json()["ok"] is False
