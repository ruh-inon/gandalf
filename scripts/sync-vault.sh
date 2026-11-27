#!/usr/bin/env bash
# Copy SKILLS.md into an Obsidian vault so notes there can link to it.
# Usage: scripts/sync-vault.sh /path/to/vault
set -euo pipefail
VAULT="${1:?usage: sync-vault.sh /path/to/vault}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$VAULT/30-resources/gandalf-skills.md"
mkdir -p "$(dirname "$DEST")"
{
  printf -- '---\ntype: reference\nsource: gandalf/SKILLS.md\nsynced: %s\n---\n\n' "$(date +%F)"
  cat "$ROOT/SKILLS.md"
} > "$DEST"
echo "Synced to $DEST"
