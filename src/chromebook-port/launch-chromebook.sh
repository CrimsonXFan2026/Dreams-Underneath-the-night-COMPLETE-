#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RELEASE_DIR="$SCRIPT_DIR/release"

APPIMAGE="$(find "$RELEASE_DIR" -maxdepth 1 -name '*.AppImage' | head -n 1 || true)"

if [ -z "$APPIMAGE" ]; then
  echo "No .AppImage found in $RELEASE_DIR yet."
  echo "Run: bash src/chromebook-port/build-appimage.sh"
  exit 1
fi

chmod +x "$APPIMAGE"

# On ChromeOS Crostini, FUSE may be restricted — use extract-and-run if /dev/fuse is unavailable
if [ ! -e /dev/fuse ]; then
  exec "$APPIMAGE" --appimage-extract-and-run --no-sandbox "$@"
else
  exec "$APPIMAGE" --no-sandbox "$@"
fi
