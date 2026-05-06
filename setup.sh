#!/bin/bash
# ═══════════════════════════════════════════════════════════
#  CodeTrack — Automated Setup Script
#  Run: chmod +x setup.sh && ./setup.sh
# ═══════════════════════════════════════════════════════════

set -e
GREEN='\033[0;32m'; CYAN='\033[0;36m'; RED='\033[0;31m'; NC='\033[0m'

echo -e "${CYAN}"
echo "  ██████╗ ██████╗ ██████╗ ███████╗████████╗██████╗  █████╗  ██████╗██╗  ██╗"
echo "  ██╔════╝██╔═══██╗██╔══██╗██╔════╝╚══██╔══╝██╔══██╗██╔══██╗██╔════╝██║ ██╔╝"
echo "  ██║     ██║   ██║██║  ██║█████╗     ██║   ██████╔╝███████║██║     █████╔╝ "
echo "  ██║     ██║   ██║██║  ██║██╔══╝     ██║   ██╔══██╗██╔══██║██║     ██╔═██╗ "
echo "  ╚██████╗╚██████╔╝██████╔╝███████╗   ██║   ██║  ██║██║  ██║╚██████╗██║  ██╗"
echo "   ╚═════╝ ╚═════╝ ╚═════╝ ╚══════╝   ╚═╝   ╚═╝  ╚═╝╚═╝  ╚═╝ ╚═════╝╚═╝  ╚═╝"
echo -e "  Student Coding Profile Tracker${NC}"
echo ""

# ── Check prerequisites ──────────────────────────────────────────────────────
echo -e "${CYAN}[1/6] Checking prerequisites...${NC}"

check_cmd() {
  if ! command -v "$1" &>/dev/null; then
    echo -e "${RED}  ✗ $1 not found. Please install $2 first.${NC}"
    exit 1
  fi
  echo -e "  ${GREEN}✓ $1 found${NC}"
}

check_cmd node "Node.js (https://nodejs.org)"
check_cmd npm  "npm"
check_cmd mysql "MySQL 8+"

NODE_VER=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VER" -lt 18 ]; then
  echo -e "${RED}  ✗ Node.js 18+ required (found v${NODE_VER})${NC}"
  exit 1
fi

# ── Collect MySQL credentials ────────────────────────────────────────────────
echo ""
echo -e "${CYAN}[2/6] MySQL configuration...${NC}"
read -p "  MySQL host (default: localhost): " DB_HOST
DB_HOST=${DB_HOST:-localhost}
read -p "  MySQL port (default: 3306): " DB_PORT
DB_PORT=${DB_PORT:-3306}
read -p "  MySQL user (default: root): " DB_USER
DB_USER=${DB_USER:-root}
read -s -p "  MySQL password: " DB_PASS
echo ""
read -p "  Database name (default: student_coding_tracker): " DB_NAME
DB_NAME=${DB_NAME:-student_coding_tracker}

# ── Create database ──────────────────────────────────────────────────────────
echo ""
echo -e "${CYAN}[3/6] Creating database and tables...${NC}"
mysql -h"$DB_HOST" -P"$DB_PORT" -u"$DB_USER" -p"$DB_PASS" \
  < "$(dirname "$0")/database/schema.sql" \
  && echo -e "  ${GREEN}✓ Database ready${NC}" \
  || { echo -e "${RED}  ✗ Database setup failed${NC}"; exit 1; }

# ── Write .env ───────────────────────────────────────────────────────────────
echo ""
echo -e "${CYAN}[4/6] Writing backend/.env ...${NC}"
cat > "$(dirname "$0")/backend/.env" <<EOF
DB_HOST=${DB_HOST}
DB_PORT=${DB_PORT}
DB_USER=${DB_USER}
DB_PASSWORD=${DB_PASS}
DB_NAME=${DB_NAME}
PORT=5000
CRON_SCHEDULE=0 */6 * * *
EOF
echo -e "  ${GREEN}✓ .env written${NC}"

# ── Install Node deps ────────────────────────────────────────────────────────
echo ""
echo -e "${CYAN}[5/6] Installing Node.js dependencies...${NC}"
cd "$(dirname "$0")/backend"
npm install --silent && echo -e "  ${GREEN}✓ npm packages installed${NC}"

# ── Optional Python setup ────────────────────────────────────────────────────
echo ""
echo -e "${CYAN}[6/6] Python setup (optional)...${NC}"
if command -v python3 &>/dev/null; then
  pip3 install -q -r "$(dirname "$0")/python/requirements.txt" \
    && echo -e "  ${GREEN}✓ Python packages installed${NC}"
else
  echo -e "  (skipped — python3 not found)"
fi

# ── Done ─────────────────────────────────────────────────────────────────────
echo ""
echo -e "${GREEN}══════════════════════════════════════════════════════════"
echo -e "  ✅  Setup complete!"
echo -e ""
echo -e "  Start the server:"
echo -e "    cd backend && npm start"
echo -e ""
echo -e "  Then open:  http://localhost:5000"
echo -e ""
echo -e "  Add students via:"
echo -e "    python3 python/import_csv.py --file students_template.csv"
echo -e "══════════════════════════════════════════════════════════${NC}"
