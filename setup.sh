#!/usr/bin/env bash
# One-command local setup for yeqira-webapp (client portal).
#
#   ./setup.sh            install, configure .env.local, create database, migrate, seed demo, check, build
#   ./setup.sh --quick    skip typecheck/lint/build
#   ./setup.sh --start    then start the portal on http://localhost:3100 (3000-3002 are often taken)
#   ./setup.sh --reset    recreate the webapp database first (asks to confirm)
#
# Needs the yeqira-agent repository next to this one (default ../yeqira_orchestrator, override with
# YEQIRA_AGENT_DIR) with its ./setup.sh done: it provides PostgreSQL and the internal API.

set -euo pipefail
cd "$(dirname "$0")"

START=false; QUICK=false; RESET=false
for arg in "$@"; do
  case "$arg" in
    --start) START=true ;;
    --quick) QUICK=true ;;
    --reset) RESET=true ;;
    -h|--help) sed -n '2,/^$/p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Unknown option: $arg (see ./setup.sh --help)"; exit 1 ;;
  esac
done

if [ -t 1 ]; then
  BOLD=$'\033[1m'; GREEN=$'\033[32m'; YELLOW=$'\033[33m'; RED=$'\033[31m'; BLUE=$'\033[34m'; RESET_C=$'\033[0m'
else
  BOLD=""; GREEN=""; YELLOW=""; RED=""; BLUE=""; RESET_C=""
fi
STEP=0
step() { STEP=$((STEP + 1)); echo; echo "${BOLD}${BLUE}[$STEP] $*${RESET_C}"; }
ok()   { echo "  ${GREEN}✔${RESET_C} $*"; }
warn() { echo "  ${YELLOW}!${RESET_C} $*"; }
fail() { echo; echo "  ${RED}✘ $*${RESET_C}"; exit 1; }

AGENT_DIR="${YEQIRA_AGENT_DIR:-../yeqira_orchestrator}"

# ---------- 1. tools ----------
step "Checking required tools"
command -v node >/dev/null 2>&1 || fail "Node.js 20.9+ is required: https://nodejs.org"
node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>20||(a===20&&b>=9)?0:1)' \
  || fail "Node $(node -v) is too old; Next.js 16 needs 20.9 or newer"
ok "Node $(node -v), npm $(npm -v)"
[ -f "$AGENT_DIR/.env" ] || fail "yeqira-agent not found at $AGENT_DIR (set YEQIRA_AGENT_DIR), or its ./setup.sh has not run"
ok "yeqira-agent at $AGENT_DIR"

# ---------- 2. packages ----------
step "Installing packages"
if [ -f package-lock.json ]; then npm ci --no-audit --no-fund --loglevel=error; else npm install --no-audit --no-fund; fi
ok "Dependencies installed"

# ---------- 3. .env.local ----------
step "Preparing .env.local"
get() { grep -E "^$1=" "$2" 2>/dev/null | head -1 | cut -d= -f2- || true; }
set_env() {
  if grep -qE "^$1=" .env.local; then sed -i.bak "s|^$1=.*|$1=$2|" .env.local && rm -f .env.local.bak
  else printf '%s=%s\n' "$1" "$2" >> .env.local; fi
}
rand() { node -e "process.stdout.write(require('crypto').randomBytes($1).toString('hex'))"; }

if [ ! -f .env.local ]; then cp .env.example .env.local; ok "Created .env.local"; else ok "Using existing .env.local"; fi

SECRET=$(get SESSION_SECRET .env.local)
if [ ${#SECRET} -lt 32 ]; then set_env SESSION_SECRET "$(rand 32)"; ok "Generated SESSION_SECRET"; fi

DB_URL=$(get WEBAPP_DATABASE_URL .env.local)
if [[ "$DB_URL" == *":change-me@"* ]]; then
  set_env WEBAPP_DATABASE_URL "${DB_URL/:change-me@/:$(rand 16)@}"; ok "Generated database password"
fi
# Shared local settings come from the agent: one PostgreSQL server, one service token.
AGENT_ADMIN=$(get POSTGRES_ADMIN_URL "$AGENT_DIR/.env")
AGENT_TOKEN=$(get INTERNAL_API_SECRET "$AGENT_DIR/.env")
[ -n "$AGENT_ADMIN" ] || fail "POSTGRES_ADMIN_URL is empty in $AGENT_DIR/.env; run the agent's ./setup.sh first"
[ -n "$AGENT_TOKEN" ] || fail "INTERNAL_API_SECRET is empty in $AGENT_DIR/.env"
set_env POSTGRES_ADMIN_URL "$AGENT_ADMIN"
set_env AGENT_SERVICE_TOKEN "$AGENT_TOKEN"
# Same PostgreSQL host:port as the agent (5433 portable/docker, 5432 native).
AGENT_HOSTPORT=$(get DATABASE_URL "$AGENT_DIR/.env" | sed -E 's|.*@([^/]+)/.*|\1|')
CUR=$(get WEBAPP_DATABASE_URL .env.local)
set_env WEBAPP_DATABASE_URL "$(echo "$CUR" | sed -E "s|@[^/]+/|@$AGENT_HOSTPORT/|")"
ok "Linked to the agent's PostgreSQL ($AGENT_HOSTPORT) and internal API token"

# ---------- 4. database ----------
step "Preparing the webapp database"
if $RESET; then
  read -r -p "  This deletes all local webapp data (users, tenants). Type 'yes' to continue: " answer
  [ "$answer" = "yes" ] || fail "Reset cancelled"
  npm run -s db:bootstrap -- --reset || fail "Database bootstrap failed"
else
  npm run -s db:bootstrap || fail "Database bootstrap failed (is the agent's PostgreSQL running? ./setup.sh --quick there)"
fi
npm run -s db:migrate || fail "Migrations failed"
npm run -s db:seed || fail "Seeding failed"

# ---------- 5. checks ----------
if $QUICK; then
  step "Checks skipped (--quick)"
else
  step "Type check and lint"
  npm run -s typecheck >/dev/null 2>&1 || { npm run typecheck; fail "Type check failed"; }
  npx eslint >/dev/null 2>&1 || { npx eslint; fail "Lint failed"; }
  ok "Clean"
  step "Production build"
  npm run -s build >/dev/null 2>&1 || { npm run build; fail "Build failed"; }
  ok "Built"
fi

# ---------- 6. summary ----------
echo
echo "${BOLD}${GREEN}Portal ready.${RESET_C}"
cat <<EOF

  Start it:        ./setup.sh --quick --start      (or: npm run dev)
  Open:            http://localhost:3100
  Demo login:      owner@demo.local / demo-owner-123

  The portal reads conversations from the agent, so keep the agent running too:
    cd $AGENT_DIR && ./setup.sh --quick --start

  Make a demo customer message appear in the handoff inbox:
    cd $AGENT_DIR && uv run python -m yeqira.cli.demo message "Hi, is the blue kurta in stock?"
EOF

if $START; then
  echo; echo "${BOLD}Starting the portal (Ctrl+C to stop)...${RESET_C}"
  exec npm run dev
fi
