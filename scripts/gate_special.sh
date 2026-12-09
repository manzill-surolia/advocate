#!/bin/sh
# The text gate for the special Acts (acts/*.json, from advocate1): rebuilds every one's text from
# its official PDF's text layer (scripts/build_text.py) and fails if content/ or extracted/ come out
# different from what is committed. The seven codes have their own gate, scripts/gate.sh.
# Run it before every push that touches scripts/, acts/, source/ or extracted/.
set -e
cd "$(dirname "$0")/.."
for f in acts/*.json; do
  act=$(basename "$f" .json)
  echo "== $act"
  python3 scripts/build_text.py "$act" > /dev/null
  sed -n '/^checks/,/^$/p' "extracted/$act/split-report.txt"
  if grep -q '^problems: [1-9]' "extracted/$act/split-report.txt"; then
    echo "gate: $act has problems; see extracted/$act/split-report.txt"
    exit 1
  fi
  if grep -A20 '^checks' "extracted/$act/split-report.txt" | grep -qE ': [1-9][0-9]*$'; then
    echo "gate: a check of $act is not 0; see extracted/$act/split-report.txt"
    exit 1
  fi
done
if [ -n "$(git status --porcelain -- content extracted)" ]; then
  echo "gate: the rebuilt text differs from what is committed:"
  git status --short -- content extracted | head -40
  exit 1
fi
echo "gate: content/ and extracted/ are as committed"
