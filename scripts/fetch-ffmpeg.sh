#!/usr/bin/env bash
# Downloads a static Apple Silicon (arm64) ffmpeg build with libx264 and
# places it at app/bin/ffmpeg. Run this once before `npm run dist`.
set -e

HERE="$(cd "$(dirname "$0")/.." && pwd)"
BIN_DIR="$HERE/app/bin"
mkdir -p "$BIN_DIR"

echo "==> Downloading ffmpeg (arm64) ..."

# Preferred: static universal/arm64 build from osxexperts (ffmpeg 7.x).
# If the URL ever changes, see options in README.md.
URL="https://www.osxexperts.net/ffmpeg711arm.zip"
TMP="$(mktemp -d)"

if curl -fL "$URL" -o "$TMP/ffmpeg.zip"; then
  unzip -o "$TMP/ffmpeg.zip" -d "$TMP" >/dev/null
  FF="$(find "$TMP" -type f -name ffmpeg | head -1)"
  if [ -n "$FF" ]; then
    cp "$FF" "$BIN_DIR/ffmpeg"
    chmod +x "$BIN_DIR/ffmpeg"
    echo "==> Installed: $BIN_DIR/ffmpeg"
    "$BIN_DIR/ffmpeg" -hide_banner -version | head -2 || true
    exit 0
  fi
fi

echo "!! Automatic download failed."
echo "   Fallback options:"
echo "   1) brew install ffmpeg  &&  cp \"\$(which ffmpeg)\" \"$BIN_DIR/ffmpeg\"  (needs Homebrew libs at runtime)"
echo "   2) Download a static arm64 build manually and copy it to: $BIN_DIR/ffmpeg"
exit 1
