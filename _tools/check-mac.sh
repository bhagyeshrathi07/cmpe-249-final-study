#!/bin/bash
# macOS version of check.sh (same checks, local Chrome).
#
#   FG_SCRATCH=/some/scratch/folder _tools/check.sh <tag> <page> [<page> ...]
#
#   <tag>   any short name; keeps parallel runs apart (for example: m3)
#   <page>  path from the guide root, for example m3/1-benchmarks-metrics.html
#           (add ?exam to test exam mode, or other query text if needed)
#
# Nothing in the real guide is changed. The script copies the shared files plus the folders of
# the pages you name into $FG_SCRATCH/fgtest-<tag>, stamps question ids in that copy, and tests
# the copy. Exit code 0 means every check passed.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(dirname "$HERE")"
: "${FG_SCRATCH:?set FG_SCRATCH to a scratch folder for the test copy}"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
[ $# -ge 2 ] || { echo "usage: check.sh <tag> <page> [<page> ...]"; exit 2; }
TAG="$1"; shift
T="$FG_SCRATCH/fgtest-$TAG"
PROF="$FG_SCRATCH/fg-profile-$TAG"
rm -rf "$T" "$PROF"; mkdir -p "$T"
cp -r "$ROOT/assets" "$ROOT/_tools" "$T"/; cp "$ROOT"/*.html "$T"/ 2>/dev/null
PLAIN=()
for p in "$@"; do
  f="${p%%\?*}"; PLAIN+=("$f"); d="$(dirname "$f")"
  [ "$d" != "." ] && [ ! -d "$T/$d" ] && cp -r "$ROOT/$d" "$T/$d"
done
STATUS=0
echo "== stamping ids in the test copy"
python3 -I "$T/_tools/stamp.py" | head -1 || STATUS=1
echo "== static checks"
python3 -I "$T/_tools/static.py" "$T" "${PLAIN[@]}" || STATUS=1
echo "== browser click-through"
OUT="$T/_browser.txt"; : > "$OUT"
for p in "$@"; do
  f="${p%%\?*}"; q=""; [[ "$p" == *\?* ]] && q="?${p#*\?}"
  up="$(dirname "$f" | sed 's#[^/.][^/]*#..#g')"; [ "$up" = "." ] && up="" || up="$up/"
  grep -q 'selftest.js' "$T/$f" || sed -i '' "s#</body>#<script src=\"${up}_tools/selftest.js\" defer></script></body>#" "$T/$f"
  echo "##PAGE $p" >> "$OUT"
  "$CHROME" --headless=new --disable-gpu --user-data-dir="$PROF" --virtual-time-budget=6000 --dump-dom "file://$T/$f$q" 2>/dev/null \
    | grep -o '<pre id="selftest">[^<]*' | sed 's/<pre id="selftest">//' >> "$OUT"
done
python3 -I "$T/_tools/report.py" "$OUT" || STATUS=1
rm -rf "$PROF"
[ $STATUS -eq 0 ] && echo "CHECK PASSED" || echo "CHECK FAILED"
exit $STATUS
