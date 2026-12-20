#!/usr/bin/env bash
# run-chrome.sh — launch Chrome with this extension loaded, using a temp folder
# for HOME/profile/cache. Works when the current user's home (e.g. /var/www) is
# not writable, which otherwise causes "No writable cache directories" and
# "Failed to create directory" errors.
#
# Usage:
#   ./run-chrome.sh                 # loads the extension from this folder
#   CHROME=google-chrome ./run-chrome.sh   # override the browser binary
set -euo pipefail

# Directory this script lives in = the unpacked extension.
EXT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# A writable temp home for this run; removed on exit.
WORK="$(mktemp -d /tmp/chrome-lab.XXXXXX)"
cleanup() { rm -rf "$WORK"; }
trap cleanup EXIT

export HOME="$WORK"
export XDG_CACHE_HOME="$WORK/.cache"
export XDG_CONFIG_HOME="$WORK/.config"
mkdir -p "$XDG_CACHE_HOME" "$XDG_CONFIG_HOME" "$WORK/profile" "$WORK/cache"

# Pick a Chrome/Chromium binary (override with CHROME=...).
BIN="${CHROME:-}"
if [ -z "$BIN" ]; then
  for c in google-chrome-for-testing google-chrome chromium chromium-browser chrome; do
    if command -v "$c" >/dev/null 2>&1; then BIN="$c"; break; fi
  done
fi
if [ -z "$BIN" ]; then
  echo "No Chrome/Chromium binary found. Set CHROME=/path/to/chrome and retry." >&2
  exit 1
fi

echo "Browser:   $BIN"
echo "Extension: $EXT_DIR"
echo "Temp home: $WORK  (deleted on exit)"

exec "$BIN" \
  --user-data-dir="$WORK/profile" \
  --disk-cache-dir="$WORK/cache" \
  --no-first-run --no-default-browser-check \
  --load-extension="$EXT_DIR" \
  "http://localhost/"
