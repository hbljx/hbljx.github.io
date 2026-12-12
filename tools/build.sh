#!/bin/bash
# Optional gzip/Brotli sidecars and rsync for self-hosted sites.
# GitHub Pages runs npm run build directly and handles HTTP compression.
# Usage: bash tools/build.sh [--deploy] (set DEPLOY_TARGET for rsync)
set -euo pipefail
cd "$(dirname "$0")/.."
npm run build
out="$PWD/dist"

# Same input, same output: gzip -n leaves out the name and time, and each copy
# takes its source's mtime, so unchanged files upload as unchanged.
find "$out" -type f \( -name '*.html' -o -name '*.css' -o -name '*.js' -o -name '*.json' -o -name '*.svg' \) -size +255c |
while read -r f; do
  gzip -9 -n -c "$f" > "$f.gz"; touch -r "$f" "$f.gz"
  if command -v brotli >/dev/null; then brotli -q 11 -c "$f" > "$f.br"; touch -r "$f" "$f.br"; fi
done
echo "built $out ($(du -sh "$out" | cut -f1))"

if [ "${1:-}" = --deploy ]; then
  : "${DEPLOY_TARGET:?set DEPLOY_TARGET, e.g. user@host:/var/www/site/}"
  rsync -az --delete "$out/" "$DEPLOY_TARGET"
  echo "deployed to $DEPLOY_TARGET"
fi
