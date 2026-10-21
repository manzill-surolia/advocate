# CLAUDE.md

नई–पुरानी धारा: a Hindi site with every section of the BNSS 2023 and the CrPC 1973, each linked to its counterpart with a line or two on what changed. Astro, deployed to GitHub Pages (https://advocate.manzill.com/). Work runs across many sessions, so the handover rules below matter as much as the code.

## Start of a session (takeover)

1. Read [docs/HANDOVER.md](docs/HANDOVER.md): what is in progress, on which branch and PR, and the exact next step.
2. Read [docs/STATUS.md](docs/STATUS.md): the project checklist.
3. Check `git status` and `git log -3` against what HANDOVER.md says.

## End of a session, or when context runs low (handover)

1. Update `docs/HANDOVER.md`: what was done, what is half-done, the exact next command, anything learned. Add a line to its session log.
2. Update `docs/STATUS.md`: flip ✅/🔄/⬜, and add new findings.
3. Commit and push, even unfinished work (put "WIP" in the message). Never leave work only in the container: it is deleted when the session ends.

## Plans and PRs

- Every plan includes a "Project checklist" section: a copy of `docs/STATUS.md`, showing the state the change will leave.
- Every PR updates `docs/STATUS.md` and `docs/HANDOVER.md`.
- The base branch is `claude/upbeat-tesla-rm4vy8`. Merging into it deploys the site (`.github/workflows/deploy.yml`). PRs run no checks, so `npm run build` is the gate.

## Where things are

| Path | What |
|---|---|
| `Indian Laws/`, `source/` | Official PDFs. Never edited. |
| `extracted/<act>/` | OCR output, decisions (`decisions.csv`), proofread list (`verified.csv`), reports |
| `content/<act>/` | The structured text the site is built from: written by scripts, not by hand |
| `content/mapping/` | `bnss-crpc.csv` (pairs), `forms.csv`, `changes.csv` (what changed, in Hindi) |
| `scripts/` | OCR, splitting, review (see `docs/TEXT-PIPELINE.md`) |
| `src/` | Astro site: `layouts/Shell.astro`, `components/`, `lib/data.ts`, `styles/advocate.css` (`ccaf.css` is CCAF's, unchanged) |

## Commands

```sh
npm ci && npm run build        # static site in dist/ (Node 22.22+)
npx astro preview --port 4321  # serve dist/
# Text pipeline steps 3–5, always together and in this order, for bnss and crpc:
python3 scripts/split_sections.py bnss && python3 scripts/review_words.py bnss --apply && python3 scripts/review_sheets.py apply bnss
# Browser checks: Playwright is installed globally, with Chromium in /opt/pw-browsers
NODE_PATH=$(npm root -g) node my-check.js
```

## Rules

- Fix a word, or a title, through `extracted/<act>/decisions.csv`, then rerun steps 3–5. Never edit `content/<act>/` JSON by hand: the next run undoes it. Before changing a script, steps 3–5 must reproduce `content/` exactly (no `git diff`).
- Official sources only. No text from private publishers.
- The "what changed" lines (`content/mapping/changes.csv`):
  - are our own Hindi, written by comparing the two texts;
  - BPRD's comparison table is only a checklist: it is someone's copyrighted work, and it is not always right (it misses BNSS 242);
  - the CrPC copy is from about 2016, before the 2018 amendment, so a provision that amendment added can look new in the BNSS when it is not.
- Hindi on the site; English in code, comments and docs.
