#!/usr/bin/env bash
# SmartStock one-time setup for macOS and Linux.
#   ./scripts/setup.sh            (run from anywhere inside the repo)
# Checks Python 3.11+, Node.js 18+ (20 LTS recommended) and git, offers to install
# anything missing, installs the API and web packages, and creates api/.env.
# Safe to run again at any time.
set -u

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
API="$ROOT/api"
WEB="$ROOT/web"
OS="$(uname -s)"

if [ -t 1 ]; then G=$'\e[32m'; Y=$'\e[33m'; R=$'\e[31m'; C=$'\e[36m'; B=$'\e[1m'; N=$'\e[0m'; else G= Y= R= C= B= N=; fi
ok()   { echo "  ${G}✔${N} $*"; }
warn() { echo "  ${Y}!${N} $*"; }
die()  { echo "  ${R}✘${N} $*"; [ $# -gt 1 ] || true; exit 1; }
step() { echo; echo "${B}$*${N}"; }
ask()  { local a; read -r -p "  ? $1 [y/N] " a || true; [[ "$a" =~ ^[Yy] ]]; }
have() { command -v "$1" >/dev/null 2>&1; }

pkg_install() {   # pkg_install <brew-name> <apt-name> <dnf-name>
  if [ "$OS" = "Darwin" ]; then
    have brew || die "Homebrew is needed to install $1. Install it from https://brew.sh, then re-run this script."
    brew install "$1"
  elif have apt-get; then sudo apt-get update -y && sudo apt-get install -y $2
  elif have dnf; then sudo dnf install -y $3
  else die "Couldn't find brew, apt-get or dnf. Install $1 yourself, then re-run this script."
  fi
}

echo "${B}${G}SmartStock setup${N}  ($ROOT)"

# ---------------------------------------------------------------- git -----
step "1. git"
if have git; then ok "$(git --version)"; else
  warn "git is not installed (needed to commit and push)."
  if ask "Install git now?"; then pkg_install git git git && ok "$(git --version)"; else warn "Skipped. Install it later from https://git-scm.com"; fi
fi

# ------------------------------------------------------------- python -----
step "2. Python 3.11 or newer (for the Flask API and Gemini SDK)"
PY=""
for c in python3.13 python3.12 python3.11 python3 python; do
  if have "$c" && "$c" -c 'import sys; sys.exit(0 if sys.version_info >= (3, 11) else 1)' 2>/dev/null; then PY="$(command -v "$c")"; break; fi
done
if [ -z "$PY" ]; then
  warn "No Python 3.11+ found$(have python3 && echo " (python3 is $(python3 --version 2>&1 | cut -d' ' -f2))")."
  if ask "Install Python 3.12 now?"; then
    pkg_install python@3.12 "python3.12 python3.12-venv" python3.12 || true
    for c in python3.12 python3; do
      if have "$c" && "$c" -c 'import sys; sys.exit(0 if sys.version_info >= (3, 11) else 1)'; then PY="$(command -v "$c")"; break; fi
    done
  fi
  [ -n "$PY" ] || die "Python 3.11+ is required. Install it from https://www.python.org/downloads/ (Ubuntu: sudo add-apt-repository ppa:deadsnakes/ppa && sudo apt install python3.12 python3.12-venv), then re-run."
fi
ok "Using $("$PY" --version) at $PY"

# ---------------------------------------------------------------- node ----
step "3. Node.js 18+ and npm (for the React web app)"
node_ok() { have node && have npm && node -e 'process.exit(+process.versions.node.split(".")[0] >= 18 ? 0 : 1)' 2>/dev/null; }
if ! node_ok; then
  warn "Node.js 18+ was not found$(have node && echo " (you have $(node --version))")."
  if ask "Install Node.js 20 LTS now?"; then
    if [ "$OS" = "Darwin" ]; then pkg_install node@20 nodejs nodejs; brew link --overwrite --force node@20 >/dev/null 2>&1 || true
    else
      echo "  Installing with nvm (no sudo needed)..."
      curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
      export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm install 20 && nvm use 20
    fi
  fi
  node_ok || die "Node.js 18+ is required. Install the LTS version from https://nodejs.org, open a new terminal and re-run."
fi
ok "Node $(node --version), npm $(npm --version)"

# ----------------------------------------------------------------- api ----
step "4. API packages (api/.venv)"
if [ ! -x "$API/.venv/bin/python" ]; then
  if ! "$PY" -m venv "$API/.venv" 2>/tmp/smartstock-venv.err; then
    warn "Couldn't create a virtual environment: $(tail -1 /tmp/smartstock-venv.err)"
    VER="$("$PY" -c 'import sys; print(f"{sys.version_info[0]}.{sys.version_info[1]}")')"
    if have apt-get && ask "Install python${VER}-venv (Ubuntu/Debian) now?"; then
      sudo apt-get install -y "python${VER}-venv" && "$PY" -m venv "$API/.venv" || die "Still couldn't create api/.venv."
    else die "Install the venv module for Python (Ubuntu: sudo apt install python${VER}-venv) and re-run."; fi
  fi
  ok "Created api/.venv"
else ok "api/.venv already exists"; fi
VPY="$API/.venv/bin/python"
"$VPY" -m pip install --quiet --upgrade pip || warn "Couldn't upgrade pip (continuing)."
"$VPY" -m pip install --quiet -r "$API/requirements.txt" || die "pip install failed. Check your internet connection and re-run."
ok "Installed: $("$VPY" -m pip list 2>/dev/null | grep -iE '^(flask|google-genai) ' | awk '{print $1" "$2}' | paste -sd ',' -)"

# ----------------------------------------------------------------- web ----
step "5. Web packages (web/node_modules)"
( cd "$WEB" && if [ -f package-lock.json ]; then npm ci --no-audit --no-fund; else npm install --no-audit --no-fund; fi ) \
  || die "npm install failed. Check your internet connection and re-run."
ok "Web packages installed"

# ----------------------------------------------------------------- env ----
step "6. API settings (api/.env)"
if [ ! -f "$API/.env" ]; then cp "$API/.env.example" "$API/.env"; ok "Created api/.env from api/.env.example"; else ok "api/.env already exists (left as is)"; fi
CURRENT_KEY="$(grep -E '^GEMINI_API_KEY=' "$API/.env" | head -1 | cut -d= -f2-)"
if [ -z "$CURRENT_KEY" ]; then
  echo "  Ask SmartStock uses Google Gemini. Get a free key at https://aistudio.google.com/app/apikey"
  read -r -s -p "  ? Paste your Gemini API key (or press Enter to skip; it won't be shown): " KEY || true; echo
  if [ -n "${KEY:-}" ]; then
    "$VPY" - "$API/.env" "$KEY" <<'PYEOF'
import re, sys
path, key = sys.argv[1], sys.argv[2].strip()
text = open(path, encoding="utf-8").read()
text = re.sub(r"(?m)^GEMINI_API_KEY=.*$", "GEMINI_API_KEY=" + key, text) if re.search(r"(?m)^GEMINI_API_KEY=", text) else text + f"\nGEMINI_API_KEY={key}\n"
open(path, "w", encoding="utf-8").write(text)
PYEOF
    ok "Saved the key in api/.env (this file is git-ignored, never commit it)"
  else warn "No key: Ask SmartStock will use the built-in answers until you add GEMINI_API_KEY to api/.env."; fi
else ok "GEMINI_API_KEY is set"; fi

# --------------------------------------------------------------- checks ---
step "7. Checks"
( cd "$API" && "$VPY" -m pytest -q 2>&1 | tail -1 ) && ok "API tests ran"
( cd "$API" && "$VPY" check_gemini.py ) || warn "Gemini isn't working yet (see above). The app still runs with built-in answers."

echo
echo "${B}${G}Setup finished.${N} Start SmartStock with:"
echo "  ${C}./scripts/dev.sh${N}      then open http://localhost:5173"
