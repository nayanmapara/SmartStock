"""Check that Ask SmartStock can reach Gemini with the settings in api/.env.

    cd api
    .venv/bin/python check_gemini.py        (Windows: .venv\\Scripts\\python check_gemini.py)

Exit code 0 = Gemini answered, 1 = something needs fixing (the message says what).
"""
import sys

if sys.version_info < (3, 11):
    sys.exit(f"Python 3.11+ is needed (this is {sys.version.split()[0]}). Run scripts/setup first.")

from smartstock_api.config import load_settings  # noqa: E402
from smartstock_api.llm.base import LlmError  # noqa: E402

FIXES = {
    "auth": "Create a key at https://aistudio.google.com/app/apikey and paste it into api/.env as GEMINI_API_KEY=...",
    "quota": "You hit the free-tier rate limit. Wait a minute, or try GEMINI_MODEL=gemini-3.5-flash-lite.",
    "model": "Use a current model ID from https://ai.google.dev/gemini-api/docs/models, e.g. gemini-3.8-flash.",
    "timeout": "Check your internet connection, or raise GEMINI_TIMEOUT_SECONDS in api/.env.",
    "unavailable": "Check your internet connection (and any VPN/firewall), then try again in a minute.",
    "bad_request": "Try GEMINI_THINKING_LEVEL= (empty) or GEMINI_API_STYLE=generate_content in api/.env.",
    "bad_output": "Try again; if it keeps happening set GEMINI_API_STYLE=generate_content in api/.env.",
}


def main() -> int:
    s = load_settings()
    key = s.gemini_api_key
    masked = f"{key[:6]}...{key[-4:]}" if len(key) > 12 else ("(empty)" if not key else "(too short)")
    print("SmartStock - Gemini check")
    print(f"  provider : {s.llm_provider}")
    print(f"  model    : {s.gemini_model}  (API style: {s.gemini_api_style}, thinking: {s.gemini_thinking_level or 'default'})")
    print(f"  key      : {masked}")
    for p in s.problems():
        print(f"  ! {p}")
    if not s.llm_enabled:
        print("\nGemini is not enabled, so Ask SmartStock will use the built-in keyword answers.")
        print("To enable it: put your key in api/.env (GEMINI_API_KEY=...) and keep LLM_PROVIDER=gemini.")
        return 1

    from smartstock_api.llm.gemini import GeminiClient

    try:
        reply = GeminiClient(s).generate_json(
            "You are a connection test.", 'Reply with {"ok": true}.',
            {"type": "object", "properties": {"ok": {"type": "boolean"}}, "required": ["ok"]})
    except LlmError as e:
        print(f"\n  ✘ {e.user_message}\n    details: {e.detail[:300]}")
        print(f"    fix: {FIXES.get(e.kind, 'See the details above.')}")
        return 1
    if reply.get("ok") is True:
        print("\n  ✔ Gemini answered. Ask SmartStock is ready.")
        return 0
    print(f"\n  ? Gemini answered, but not as expected: {reply}")
    return 1


if __name__ == "__main__":
    sys.exit(main())
