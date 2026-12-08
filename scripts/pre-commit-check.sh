
#!/bin/bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

CLIENT_DIR="${ROOT_DIR}/mobile"
SERVER_DIR="${ROOT_DIR}/server"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo ""
echo "======================================"
echo "     LUDO GAME - PRE-COMMIT CHECKS"
echo "======================================"
echo ""

# Step 1: Frontend lint
if [ -d "$CLIENT_DIR" ]; then
  echo -e "${YELLOW}Step 1: Running frontend ESLint...${NC}"

  cd "$CLIENT_DIR"

  if ! npm run lint -- --max-warnings=0; then
    echo -e "${RED}Frontend lint failed!${NC}"
    echo "Fix all lint errors and warnings before committing."
    exit 1
  fi

  echo -e "${GREEN}Frontend lint passed!${NC}"
else
  echo -e "${YELLOW}Frontend directory not found. Skipping frontend lint.${NC}"
fi

echo ""

# Step 2: Backend build
if [ ! -d "$SERVER_DIR" ]; then
  echo -e "${RED}Server directory not found!${NC}"
  exit 1
fi

echo -e "${YELLOW}Step 2: Building backend...${NC}"

cd "$SERVER_DIR"

if ! npm run build; then
  echo -e "${RED}Backend build failed!${NC}"
  echo "Fix all TypeScript/build errors before committing."
  exit 1
fi

echo -e "${GREEN}Backend build passed!${NC}"

echo ""
echo "======================================"
echo -e "${GREEN}ALL PRE-COMMIT CHECKS PASSED!${NC}"
echo "======================================"
echo ""

exit 0
