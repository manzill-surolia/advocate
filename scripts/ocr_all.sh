#!/bin/sh
# OCR every page of the BNSS, BNS, BSA, CrPC, IPC, IEA and CPC PDFs into extracted/<act>/pages/page-NNN.json,
# 4 pages at a time. Pages already done are skipped, so the run can be resumed.
#
#   sh scripts/ocr_all.sh            (from the repository root)
#
# Needs tesseract-ocr with Hindi (apt-get install tesseract-ocr tesseract-ocr-hin). The more
# accurate tessdata_best models are downloaded to build/tessdata_best on first use.
set -eu

BEST=${TESSDATA_BEST:-build/tessdata_best}
MODEL_B=${TESSDATA_B:-/usr/share/tesseract-ocr/5/tessdata}
mkdir -p "$BEST"
for lang in hin eng; do
  [ -s "$BEST/$lang.traineddata" ] || curl -sSfL -o "$BEST/$lang.traineddata" \
    "https://raw.githubusercontent.com/tesseract-ocr/tessdata_best/main/$lang.traineddata"
done

BNSS=source/bnss/H2023-46.pdf
BNS=source/bns/H2023-45.pdf
BSA=source/bsa/H2023-47.pdf
CRPC=source/crpc/crpc_1973_in_hindi.pdf
IPC=source/ipc/ipc-1860-hindi.pdf
IEA=source/iea/iea-1872-hindi.pdf
CPC=source/cpc/cpc-1908-hindi.pdf
CPC18=source/cpc/cpc-1908-hindi-2018.pdf

# One job per 8 pages: "pdf out_dir first last extra-options"
jobs() {
  chunk() { # pdf out first last options
    i=$3
    while [ "$i" -le "$4" ]; do
      j=$((i + 7)); [ "$j" -gt "$4" ] && j=$4
      echo "$1|$2|$i-$j|$5"
      i=$((j + 1))
    done
  }
  chunk "$BNSS" extracted/bnss/pages 1 221 "--layout gazette"           # sections 1-531
  chunk "$BNSS" extracted/bnss/pages 222 259 "--layout full"            # First Schedule
  chunk "$BNSS" extracted/bnss/pages 260 319 "--layout form"            # Second Schedule (forms)
  chunk "$BNS" extracted/bns/pages 1 145 "--layout gazette --columns 134 508"  # sections 1-358
  chunk "$BSA" extracted/bsa/pages 1 59 "--layout gazette --columns 128 491"   # sections 1-170
  chunk "$BSA" extracted/bsa/pages 60 61 "--layout form"                       # the Schedule (certificate)
  chunk "$CRPC" extracted/crpc/pages 1 136 "--layout plain --digits-from-layer"
  chunk "$CRPC" extracted/crpc/pages 137 178 "--layout full --top 50 --digits-from-layer"
  chunk "$CRPC" extracted/crpc/pages 179 207 "--layout form --top 50 --digits-from-layer"
  chunk "$IPC" extracted/ipc/pages 1 100 "--layout plain --digits-from-layer --marker-max 6.5 --erase-markers --place-digits"
  chunk "$IEA" extracted/iea/pages 1 46 "--layout plain --digits-from-layer --marker-max 8 --erase-markers --place-digits"
  # The CPC: the 2019 copy (the site's text; markers 5.8pt, as the IPC) and the September 2018 copy of the
  # same edition (the second reading and the contents list; markers 7.2pt, as the IEA). Sections, the
  # First Schedule's rule list and its Orders: 2019 pp. 1-43, 43-69, 70-198; 2018 pp. 8-50, 50-76, 77-205.
  chunk "$CPC" extracted/cpc/pages 1 198 "--layout plain --digits-from-layer --marker-max 6.5 --erase-markers --place-digits"
  chunk "$CPC18" extracted/cpc/pages-2018 1 205 "--layout plain --digits-from-layer --marker-max 8 --erase-markers --place-digits"
  # The First Schedule's Appendices (forms) and the उपाबन्ध: 2019 pp. 198-297, 2018 pp. 205-304, read as forms
  # into their own folders (p. 198 / 205 is read again: the Orders' half of it stays read as plain text). Words
  # are kept on the pages with ruled tables. The two registers printed sideways (2019 pp. 293-294, 2018
  # pp. 300-301) are read as printed, for their column heads, and also turned upright, for their titles.
  CPCF="--layout form --digits-from-layer --erase-markers --place-digits"
  chunk "$CPC" extracted/cpc/appendix-pages 198 297 "$CPCF --marker-max 6.5 --keep-words 235 236 259 260 271 276 285 288 293 294"
  chunk "$CPC18" extracted/cpc/appendix-pages-2018 205 304 "$CPCF --marker-max 8 --keep-words 242 243 266 267 278 283 292 295 300 301"
  chunk "$CPC" extracted/cpc/appendix-turned 293 294 "$CPCF --marker-max 6.5 --rotate 293 294:0:476 --keep-words 293 294"
  chunk "$CPC18" extracted/cpc/appendix-turned-2018 300 301 "$CPCF --marker-max 8 --rotate 300 301:0:476 --keep-words 300 301"
}

export OMP_THREAD_LIMIT=1 BEST MODEL_B
jobs | xargs -P 4 -I {} sh -c '
  IFS="|" read -r pdf out pages opts <<EOF
{}
EOF
  python3 scripts/ocr_pages.py "$pdf" "$out" "$pages" $opts --tessdata-dir "$BEST" --model-b "$MODEL_B"
'

# Then the CPC's ruled tables, read again one cell at a time into the pages above ("cells").
CELLS="--cells-only --layout form --digits-from-layer --erase-markers --place-digits --tessdata-dir $BEST"
python3 scripts/ocr_pages.py "$CPC" extracted/cpc/appendix-pages 235 236 259 260 261 263 271 276 285 288 293 294 $CELLS --marker-max 6.5 --rotate 293 294:0:476
python3 scripts/ocr_pages.py "$CPC18" extracted/cpc/appendix-pages-2018 242 243 266 267 268 270 278 283 292 295 300 301 $CELLS --marker-max 8 --rotate 300 301:0:476
