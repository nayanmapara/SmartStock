"""ConversationService (UC-401 Ask Inventory Question, UC-402 restock, UC-404 follow-ups).

Flow for every question:
  1. validate it (not empty, at most 500 characters)
  2. refuse anything that asks to change data (read-only assistant, BRU-11)
  3. no Gemini key -> built-in keyword answer (mode "offline")
  4. otherwise ask Gemini for a structured JSON answer, using the store context
  5. validate the JSON and check every number against the store data
  6. if Gemini fails or the check fails -> built-in answer (mode "fallback") with a notice
"""
from __future__ import annotations

import json
import logging
from dataclasses import dataclass

from ..llm.base import LlmClient, LlmError
from ..store import StoreData
from . import fallback
from .context import PAGES, build_context
from .grounding import NumberGroundingCheck

log = logging.getLogger("smartstock.conversation")

MAX_QUESTION = 500
MAX_HISTORY_TURNS = 6

LINK_LABELS = {
    "/dashboard": "Open dashboard", "/reports": "Open reports", "/products": "Open products",
    "/suppliers": "Open suppliers", "/forecasts": "Open forecasts", "/reorder": "Open reorder list",
    "/integrations": "Open integrations",
}

ANSWER_SCHEMA = {
    "type": "object",
    "properties": {
        "kind": {"type": "string", "enum": ["answer", "clarify", "refused"],
                 "description": "answer = answered from the data; clarify = need the user to pick a product; "
                                "refused = off-topic, asks to change data, or the data can't answer it"},
        "text": {"type": "string", "description": "1 to 3 short plain-language sentences for a busy store owner"},
        "rows": {"type": "array", "maxItems": 12, "description": "Optional table of figures: label + value",
                 "items": {"type": "object",
                           "properties": {"label": {"type": "string"}, "value": {"type": "string"}},
                           "required": ["label", "value"]}},
        "options": {"type": "array", "maxItems": 6, "items": {"type": "string"},
                    "description": "For kind=clarify only: exact product names the user can pick"},
        "source": {"type": "string", "description": "Which data the answer used, e.g. 'Current stock and demand forecast'"},
        "link": {"type": "string", "enum": [*PAGES.keys(), ""],
                 "description": "Most useful SmartStock page for this answer, or empty"},
    },
    "required": ["kind", "text", "rows", "options", "source", "link"],
}

SYSTEM_INSTRUCTION = """\
You are Ask SmartStock, the read-only inventory assistant inside SmartStock, a web app that helps
small businesses forecast demand and avoid stockouts and waste. You are talking to {owner}, the owner
of {store}. They are not technical and are usually busy, so answer plainly and briefly.

Rules you must follow:
1. Answer ONLY from the STORE DATA in the message. Never use outside knowledge or guess.
2. Copy numbers exactly as they appear in STORE DATA (stock, forecastNext7Days, suggestedOrder,
   daysOfCover, revenueLastWeek, stockValueAtCost, totals...). Do not do new arithmetic, except adding
   up the values you list in rows. Money is in Canadian dollars: write it like $1,234.50.
3. You cannot change anything (no editing stock, adding products or placing orders). If asked to,
   set kind="refused", say you can only read the data, and set link to the page where they can do it.
4. If the question isn't about this store's products, stock, sales, suppliers, forecasts or reordering,
   set kind="refused" and say what you can help with.
5. If a product name matches more than one product (e.g. "oat milk"), set kind="clarify", ask which one,
   and put the exact product names in options.
6. Use rows for lists (top sellers, what to restock, low stock...). Keep text to 1-3 sentences.
7. "What should I restock/reorder?" means products with lowStock=true or stockRisk="high", with their
   suggestedOrder and supplier. Explain urgency with daysOfCover vs leadTimeDays when useful.
8. Set source to the data you used and link to the most relevant page from STORE DATA.pages.
9. Use the conversation so far to understand follow-up questions ("and the 2L one?").
"""


@dataclass
class AskResult:
    payload: dict
    status: int = 200


class ConversationService:
    def __init__(self, data: StoreData, llm: LlmClient | None):
        self.data = data
        self.llm = llm

    # ------------------------------------------------------------------ public --
    def ask(self, question: str, history: list | None = None) -> AskResult:
        question = (question or "").strip()
        if not question:
            return AskResult({"error": "empty_question", "message": "Type a question first."}, 400)
        if len(question) > MAX_QUESTION:
            return AskResult({"error": "too_long",
                              "message": f"Please keep questions under {MAX_QUESTION} characters."}, 400)

        if fallback.is_write_request(question):
            return self._done(fallback.refused_write(), mode=self._mode(), checked=True)

        if self.llm is None:
            return self._done(fallback.answer(self.data, question), mode="offline", checked=True)

        context = build_context(self.data)
        try:
            raw = self.llm.generate_json(self._system(), self._prompt(context, question, history), ANSWER_SCHEMA)
            answer = self._validate(raw)
        except LlmError as e:
            log.warning("Gemini failed (%s): %s", e.kind, e.detail[:200])
            return self._done(fallback.answer(self.data, question), mode="fallback", checked=True,
                              notice=f"{e.user_message} Showing the built-in answer instead.")

        bad = NumberGroundingCheck(context).ungrounded(answer["text"], answer["rows"])
        if bad:
            log.warning("Gemini answer had numbers not in the data: %s", bad)
            return self._done(fallback.answer(self.data, question), mode="fallback", checked=True,
                              notice="The AI answer included figures that aren't in your data, "
                                     "so the built-in answer is shown instead.")
        return self._done(answer, mode="gemini", checked=True)

    def status(self) -> dict:
        return {
            "provider": self.llm.provider if self.llm else "none",
            "model": self.llm.model if self.llm else None,
            "mode": self._mode(),
            "suggestions": fallback.SUGGESTIONS,
        }

    # ---------------------------------------------------------------- internals --
    def _mode(self) -> str:
        return "gemini" if self.llm else "offline"

    def _system(self) -> str:
        return SYSTEM_INSTRUCTION.format(owner=self.data.store["owner"], store=self.data.store["name"])

    @staticmethod
    def _prompt(context: dict, question: str, history: list | None) -> str:
        turns = []
        for turn in (history or [])[-MAX_HISTORY_TURNS:]:
            if not isinstance(turn, dict):
                continue
            role = "Owner" if turn.get("role") == "user" else "Ask SmartStock"
            text = str(turn.get("text", ""))[:600].replace("\n", " ")
            if text:
                turns.append(f"{role}: {text}")
        convo = "\n".join(turns) if turns else "(this is the first question)"
        return (f"STORE DATA (JSON):\n{json.dumps(context, separators=(',', ':'))}\n\n"
                f"CONVERSATION SO FAR:\n{convo}\n\n"
                f"QUESTION:\n{question}")

    def _validate(self, raw: dict) -> dict:
        kind = raw.get("kind")
        text = raw.get("text")
        if kind not in ("answer", "clarify", "refused") or not isinstance(text, str) or not text.strip():
            raise LlmError("bad_output", f"missing kind/text: {str(raw)[:150]}")
        rows = []
        for r in raw.get("rows") or []:
            if isinstance(r, dict) and str(r.get("label", "")).strip():
                rows.append([str(r["label"]).strip()[:80], str(r.get("value", "")).strip()[:120]])
        names = {p["name"] for p in self.data.products}
        options = [o for o in (raw.get("options") or []) if isinstance(o, str) and o in names][:6]
        if kind == "clarify" and not options:
            raise LlmError("bad_output", "clarify without valid product options")
        link = raw.get("link") or ""
        return {
            "kind": kind,
            "text": text.strip()[:1200],
            "rows": rows[:12],
            "options": options if kind == "clarify" else [],
            "source": str(raw.get("source") or "")[:120],
            "link": {"to": link, "label": LINK_LABELS[link]} if link in LINK_LABELS else None,
        }

    def _done(self, answer: dict, mode: str, checked: bool, notice: str | None = None) -> AskResult:
        payload = {**answer, "mode": mode, "model": self.llm.model if (self.llm and mode == "gemini") else None,
                   "checked": checked, "notice": notice}
        log.info("ask -> %s (%s)%s", payload["kind"], mode, f" notice={notice!r}" if notice else "")
        return AskResult(payload)
