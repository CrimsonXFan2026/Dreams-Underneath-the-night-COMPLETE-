#!/usr/bin/env bash
set -euo pipefail

# Builds a standalone Chromebook Linux .AppImage from this project.
# This script does NOT delete or modify your original project source files.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"
APP_DEST="$SCRIPT_DIR/app"

echo "=== Dreams: Underneath the night |COMPLETE| — Chromebook AppImage Builder ==="

ARCH="$(uname -m)"
echo "Detected Linux architecture: $ARCH"

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "ERROR: Node.js and npm are required. Install them first and retry."
  exit 1
fi

echo "1) Building the web app in $ROOT_DIR ..."
(cd "$ROOT_DIR" && npm run build)

echo "2) Copying built app files into $APP_DEST ..."
mkdir -p "$APP_DEST"
cp -R "$ROOT_DIR/dist/." "$APP_DEST/"

echo "3) Installing Electron & electron-builder inside src/chromebook-port ..."
(cd "$SCRIPT_DIR" && npm install)

echo "4) Packaging .AppImage for $ARCH ..."
if [ "$ARCH" = "aarch64" ] || [ "$ARCH" = "arm64" ]; then
  (cd "$SCRIPT_DIR" && npm run dist:appimage:arm64)
else
  (cd "$SCRIPT_DIR" && npm run dist:appimage:x64)
fi

echo ""
echo "Done! Your .AppImage is inside:"
echo "  $SCRIPT_DIR/release/"
echo "Run it safely on Chromebook with:"
echo "  bash src/chromebook-port/launch-chromebook.sh"
