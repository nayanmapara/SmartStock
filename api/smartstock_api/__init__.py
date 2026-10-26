"""SmartStock REST API (Flask).

Application layer of the SmartStock architecture: the React app calls these
endpoints under /api. Start it with `python run.py` from the api/ folder.
"""
from __future__ import annotations

import logging

from flask import Flask, jsonify
from flask_cors import CORS
from werkzeug.exceptions import HTTPException

from .config import Settings, load_settings


def create_app(settings: Settings | None = None, **overrides) -> Flask:
    settings = settings or load_settings()
    logging.basicConfig(level=getattr(logging, settings.log_level, logging.INFO),
                        format="%(asctime)s %(levelname)-7s %(name)s: %(message)s")
    log = logging.getLogger("smartstock")

    app = Flask(__name__)
    app.config["SETTINGS"] = settings
    app.json.sort_keys = False  # keep answer fields in the order we build them
    app.config.update(overrides)
    CORS(app, resources={r"/api/*": {"origins": settings.cors_origins}})

    from .routes import bp
    app.register_blueprint(bp)

    @app.errorhandler(HTTPException)
    def http_error(err: HTTPException):
        return jsonify(error=err.name, message=err.description), err.code

    @app.errorhandler(Exception)
    def unexpected(err: Exception):
        log.exception("Unhandled error")
        return jsonify(error="Internal Server Error", message="Something went wrong on the server."), 500

    for problem in settings.problems():
        log.warning(problem)
    return app
