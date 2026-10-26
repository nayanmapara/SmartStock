"""HTTP endpoints under /api."""
from __future__ import annotations

from flask import Blueprint, current_app, jsonify

bp = Blueprint("api", __name__, url_prefix="/api")


def settings():
    return current_app.config["SETTINGS"]


@bp.get("/health")
def health():
    return jsonify(status="ok", service="smartstock-api")
