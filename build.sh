#!/usr/bin/env bash
# One-shot build for Apple Silicon (.dmg). Run on a Mac (M1/M2/M3/M4).
set -e
cd "$(dirname "$0")"

echo "==> 1/3 Installing build deps (electron, electron-builder) ..."
npm install

if [ ! -x "app/bin/ffmpeg" ]; then
  echo "==> 2/3 Fetching ffmpeg (arm64) ..."
  bash scripts/fetch-ffmpeg.sh
else
  echo "==> 2/3 ffmpeg already present, skipping"
fi

echo "==> 3/3 Building .dmg (arm64) ..."
npm run dist

echo
echo "Done. Your installer is in: dist/*.dmg"
