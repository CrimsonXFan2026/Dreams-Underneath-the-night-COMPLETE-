# Chromebook Port (`.AppImage`) — Currently DISABLED

This folder is **intentionally disabled** inside the web app so it does **not** interfere with Vite, TypeScript, Firebase, or the live preview.

Nothing in the main game imports from `src/chromebook-port/`.

## What’s inside
- `DISABLED` — status flag showing the port is turned off for the web app.
- `port.config.json` — port metadata (`"enabled": false`).
- `electron-main.cjs` — Chromebook-ready Electron wrapper with a local `127.0.0.1` server (so 3D assets, audio, and Firebase work inside the `.AppImage`) and safe GPU flags.
- `preload.cjs` — minimal secure preload bridge (`contextIsolation: true`, `nodeIntegration: false`).
- `package.json` — standalone Electron + `electron-builder` config (separate from the main app’s `package.json`).
- `build-appimage.sh` — automatically builds the app, copies the full built game into `src/chromebook-port/app/`, installs Electron here only, and creates a matching `.AppImage` (`x86_64` or `arm64`) inside `release/`.
- `launch-chromebook.sh` — runs the `.AppImage` on ChromeOS (automatically handles missing `/dev/fuse` with `--appimage-extract-and-run`).
- `dreams-underneath-the-night.desktop` — lets your Chromebook app drawer recognize and show the game.

## How to build & run the `.AppImage` on your Chromebook Linux Terminal
1. *(Optional, only if FUSE is missing)* Install Debian FUSE support without erasing anything:
   ```bash
   sudo apt update && sudo apt install -y libfuse2
   ```
   *(On newer Debian versions use `libfuse2t64`. If skipped, `launch-chromebook.sh` automatically uses `--appimage-extract-and-run`.)*
2. Build the `.AppImage`:
   ```bash
   bash src/chromebook-port/build-appimage.sh
   ```
3. Launch the game as a standalone Chromebook window:
   ```bash
   bash src/chromebook-port/launch-chromebook.sh
   ```
4. *(Optional)* Add it to your Chromebook app launcher menu:
   ```bash
   mkdir -p ~/.local/share/applications
   cp src/chromebook-port/dreams-underneath-the-night.desktop ~/.local/share/applications/
   ```
