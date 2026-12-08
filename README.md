# SmartStock
Inventory Analysis for Small Businesses

## Web UI (prototype)

The first version of the SmartStock web app lives in [`web/`](web/). It is a React + Vite single-page app
with sample data (no backend yet), split into the four feature areas:

| Area | Folder | Owner |
|---|---|---|
| FA1 Demand Forecasting | `web/src/features/fa1-demand-forecasting/` | Shubham Bhardwaj |
| FA2 Inventory Data | `web/src/features/fa2-inventory-data/` | Rohit Patil |
| FA3 Dashboard & Reporting | `web/src/features/fa3-dashboard-reporting/` | Abhijot Kaur |
| FA4 Ask SmartStock & POS | `web/src/features/fa4-ask-smartstock/` | Nayan Mapara |

The app shell (`web/src/App.jsx`, `web/src/areas.js`) finds each feature folder automatically, so work only
inside your own folder and you will not conflict with anyone else.

## Flask API (Ask SmartStock with Gemini)

[`api/`](api/) is the Flask REST API. Ask SmartStock sends questions to `POST /api/ask`. The API answers
with Google Gemini, using only the store's own data (the same `web/src/data/sample-data.json` the pages
use), and checks every number in the answer before returning it. Without a Gemini key, the chat still
works with built-in keyword answers. See [`api/README.md`](api/README.md) for the details.

### Run it locally

**One-time setup** checks for and offers to install Python 3.11+, Node.js 20 LTS and git, installs
everything, creates `api/.env` and asks for your Gemini key:

| Windows | macOS / Linux |
|---|---|
| double-click `scripts\setup.cmd` | `./scripts/setup.sh` |

Get a free Gemini key at https://aistudio.google.com/app/apikey. It goes in `api/.env`, which is
git-ignored. **Never commit it.** `api/.env.example` shows every setting.

**Start SmartStock** (API on http://127.0.0.1:5000 and web app on http://localhost:5173):

| Windows | macOS / Linux |
|---|---|
| double-click `scripts\dev.cmd` | `./scripts/dev.sh` |

Press Ctrl+C to stop both. The **Integrations** page shows the assistant's status and has a
*Test Gemini connection* button. From a terminal, `api/check_gemini.py` does the same check.

Running only the web app still works (`cd web`, `npm install`, `npm run dev`). In that case the chat
uses built-in answers in the browser.
