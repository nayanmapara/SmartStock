"""HTTP endpoints under /api (Conversation API, AP4)."""
from __future__ import annotations

from flask import Blueprint, current_app, jsonify, request

from .conversation.service import ConversationService
from .llm import LlmError, build_llm
from .store import load_store

bp = Blueprint("api", __name__, url_prefix="/api")


def settings():
    return current_app.config["SETTINGS"]


def llm():
    # Built once per app; tests can inject a fake with create_app(LLM=fake).
    if "LLM" not in current_app.config:
        current_app.config["LLM"] = build_llm(settings())
    return current_app.config["LLM"]


def service() -> ConversationService:
    return ConversationService(load_store(settings().sample_data_path), llm())


@bp.get("/health")
def health():
    return jsonify(status="ok", service="smartstock-api")


@bp.post("/ask")
def ask():
    """Body: {"question": "...", "history": [{"role": "user"|"assistant", "text": "..."}]}"""
    body = request.get_json(silent=True) or {}
    result = service().ask(body.get("question", ""), body.get("history") or [])
    return jsonify(result.payload), result.status


@bp.get("/assistant/status")
def assistant_status():
    s = settings()
    return jsonify(**service().status(), apiStyle=s.gemini_api_style, problems=s.problems())


@bp.post("/assistant/check")
def assistant_check():
    """Makes one tiny Gemini call to prove the key, model and network all work."""
    client = llm()
    if client is None:
        return jsonify(ok=False, message="No Gemini key configured: add GEMINI_API_KEY to api/.env and restart."), 200
    try:
        reply = client.generate_json(
            "You are a connection test.", 'Reply with {"ok": true}.',
            {"type": "object", "properties": {"ok": {"type": "boolean"}}, "required": ["ok"]})
        return jsonify(ok=bool(reply.get("ok")), model=client.model, message="Gemini answered.")
    except LlmError as e:
        return jsonify(ok=False, model=client.model, kind=e.kind, message=e.user_message, detail=e.detail[:300]), 200
