
#!/bin/bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

if ! git -C "$ROOT_DIR" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "Error: This project is not inside a Git repository."
  exit 1
fi

PRE_COMMIT_CHECK="${SCRIPT_DIR}/pre-commit-check.sh"
HOOKS_DIR="$(git -C "$ROOT_DIR" rev-parse --git-path hooks)"

if [ ! -f "$PRE_COMMIT_CHECK" ]; then
  echo "Error: pre-commit-check.sh not found."
  exit 1
fi

chmod +x "$PRE_COMMIT_CHECK"

mkdir -p "$HOOKS_DIR"

PRE_COMMIT_TARGET="${HOOKS_DIR}/pre-commit"

cat > "$PRE_COMMIT_TARGET" <<'EOF'
#!/bin/bash

set -euo pipefail

ROOT_DIR="$(git rev-parse --show-toplevel)"

"${ROOT_DIR}/scripts/pre-commit-check.sh"
EOF

chmod +x "$PRE_COMMIT_TARGET"

echo "Git pre-commit hook installed successfully!"
echo "Checks will run automatically before every commit."
