#!/bin/sh
# The regression gate for the text: reruns every split and review step for all seven Acts from the
# OCR output already in extracted/, then checks that content/ and extracted/ come out exactly as
# committed. A script change that alters any Act's text, or a decision that lands somewhere it
# shouldn't, shows here as a changed file. Run it before every commit that touches scripts/ or a
# decisions file (CI runs it on every PR):
#
#   sh scripts/gate.sh
#
# Needs Python 3 with scripts/requirements.txt, and pdftotext (poppler-utils). OCR (step 1) is not
# rerun: it needs Tesseract and hours.
set -eu
cd "$(dirname "$0")/.."
mkdir -p build/review
run() { "$@" >/dev/null || { echo "GATE FAILED: $*"; exit 1; }; }

# Steps 3–5, sections, for every Act.
for act in bnss crpc bns ipc bsa iea cpc; do
  run python3 scripts/split_sections.py $act
  run python3 scripts/review_words.py $act --apply
  run python3 scripts/review_sheets.py apply $act
done
# The BNSS's and CrPC's Schedules: the forms (and their pairing), then the First Schedule's rows;
# the BSA's certificate.
for act in bnss crpc bsa; do run python3 scripts/split_forms.py $act; done
run python3 scripts/pair_forms.py
for act in bnss crpc bsa; do
  run python3 scripts/review_words.py $act --apply --part forms
  run python3 scripts/review_sheets.py apply $act --part forms
done
for act in bnss crpc; do
  run python3 scripts/split_schedule.py $act
  run python3 scripts/review_words.py $act --apply --part schedule
  run python3 scripts/review_sheets.py apply $act --part schedule
done
# The CPC's First Schedule: its rules (split with its sections), then its Appendices and the उपाबंध.
run python3 scripts/review_words.py cpc --apply --part rules
run python3 scripts/review_sheets.py apply cpc --part rules
run python3 scripts/split_forms.py cpc
run python3 scripts/review_words.py cpc --apply --part forms
run python3 scripts/review_sheets.py apply cpc --part forms
# The CPC's second copy: every difference must still have its verdict.
for part in sections rules forms; do
  out=$(python3 scripts/compare_copies.py cpc --part $part) || { echo "GATE FAILED: compare_copies.py cpc --part $part"; exit 1; }
  case "$out" in
    *", 0 not yet checked"*) ;;
    *) echo "GATE FAILED: $out"; exit 1 ;;
  esac
done
run python3 scripts/check_rules.py cpc

changed=$(git status --porcelain -- content extracted)
if [ -n "$changed" ]; then
  echo "GATE FAILED: these files no longer come out as committed:"
  echo "$changed" | head -40
  exit 1
fi
echo "GATE OK: all seven Acts reproduce content/ and extracted/ byte for byte"
