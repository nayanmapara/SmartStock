"""Start the SmartStock API for local development.

    cd api
    python run.py            (or use scripts/dev.ps1 / scripts/dev.sh from the repo root)

The web app (npm run dev) forwards every /api request to this server.
"""
import sys

if sys.version_info < (3, 11):
    sys.exit(f"Python 3.11 or newer is needed (this is {sys.version.split()[0]}). Run scripts/setup first.")

from smartstock_api import create_app  # noqa: E402

app = create_app()

if __name__ == "__main__":
    port = app.config["SETTINGS"].flask_port
    print(f"SmartStock API running on http://127.0.0.1:{port}  (Ctrl+C to stop)")
    app.run(host="127.0.0.1", port=port, debug=False)
