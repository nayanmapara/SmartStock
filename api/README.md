# SmartStock API

Flask REST API: the application layer of SmartStock. It serves the **Ask SmartStock** assistant
(FA4, UC-401 Ask Inventory Question) using Google Gemini, and reads the same sample data the web app
shows (`web/src/data/sample-data.json`). It reads that data until the MongoDB repositories are connected.

## Setup

Use the setup script in the repo root (`scripts\setup.cmd` on Windows, `./scripts/setup.sh` on
macOS/Linux). To set up by hand instead:

```bash
cd api
python -m venv .venv
.venv/bin/pip install -r requirements.txt     # Windows: .venv\Scripts\pip install -r requirements.txt
cp .env.example .env                          # then put your key in .env
.venv/bin/python run.py                       # http://127.0.0.1:5000
```

Python 3.11 or newer is required: the `google-genai` SDK needs it.

## Settings (`api/.env`)

Every setting is explained in [`.env.example`](.env.example). The main ones:

| Setting | Default | Meaning |
|---|---|---|
| `LLM_PROVIDER` | `gemini` | `gemini`, or `none` for built-in keyword answers only |
| `GEMINI_API_KEY` | *(empty)* | Key from https://aistudio.google.com/app/apikey. Keep it secret. |
| `GEMINI_MODEL` | `gemini-3.8-flash` | Any current model ID from https://ai.google.dev/gemini-api/docs/models |
| `GEMINI_API_STYLE` | `interactions` | `interactions` (Interactions API) or `generate_content` (classic API) |
| `GEMINI_THINKING_LEVEL` | `low` | `minimal` / `low` / `medium` / `high`, or empty for the model default |
| `GEMINI_TIMEOUT_SECONDS` | `12` | After this, the built-in answer is used instead |

`.env` is git-ignored. Only `.env.example` (with no real key) is committed.

## Endpoints

| Method | Path | What it does |
|---|---|---|
| GET | `/api/health` | `{"status": "ok"}` |
| POST | `/api/ask` | Body `{"question": "...", "history": [{"role": "user"/"assistant", "text": "..."}]}`. Returns the answer: `kind` (answer / clarify / refused), `text`, `rows`, `options`, `source`, `link`, `mode` (gemini / offline / fallback), `model`, `notice` |
| GET | `/api/assistant/status` | Provider, model, API style, setup problems and suggested questions |
| POST | `/api/assistant/check` | Makes one tiny Gemini call to test the key, model and network |

## How an answer is made (`smartstock_api/conversation/`)

1. **Validate**: the question can't be empty and must be 500 characters or fewer.
2. **Read-only**: anything asking to change data is refused before calling the model (BRU-11).
3. **Context** (`context.py`): the store's products, suppliers, sales and SmartStock's rules
   (low stock, days of cover, stock risk, suggested order) are precomputed with the same formulas as
   `web/src/data/store.js`. Gemini gets this context plus the last 6 chat turns, so follow-ups work.
4. **Gemini** (`llm/gemini.py`): the answer comes back as structured JSON that follows a JSON Schema.
5. **Check** (`grounding.py`): every number in the answer must appear in the store data (or be a total
   of the rows shown). Answer fields, product options and page links are validated.
6. **Fallback** (`fallback.py`): if there's no key, Gemini fails or the check fails, the built-in
   answer is returned with a short notice. The chat never breaks.

The model sits behind a small port (`llm/base.py`). Switching provider means adding one adapter class.

## Tests

```bash
cd api
.venv/bin/python -m pytest -q          # Windows: .venv\Scripts\python -m pytest -q
```

The tests use a fake Gemini client, so they need no key and no internet connection.
`check_gemini.py` is the real end-to-end check against Gemini with your key.
