# The acceptance test (UAT)

`scripts/uat/uat.cjs` uses the site as a reader does, in a real browser (Playwright's Chromium),
with Google's real typing engine and the AI सहायक's live Worker. It was written for PR J, on the
user's ask of 2026-12-11: "pls do your own uat as well, so we dont keep continuing with fixes".

**When:** before every PR that touches the panel, the typing, the suggestions or the Worker, on a
local build; and again after the merge, on the live site. Anything wrong is fixed in the same PR,
and the whole test runs again until it is clean.

## Running it

```sh
npm run build
npx astro preview --port 4322 --host 127.0.0.1 &
# a local build (its questions go to the live Worker, with the site's origin):
BASE=http://127.0.0.1:4322 OUT=/tmp/uat NODE_PATH=$(npm root -g) node scripts/uat/uat.cjs
# the live site, after the merge and the deploys:
OUT=/tmp/uat-live NODE_PATH=$(npm root -g) node scripts/uat/uat.cjs
```

- `BASE`: the site (default https://advocate.manzill.com).
- `OUT`: where `uat-report.md`, `answers.md` and the screenshots go (default `uat-out/`, ignored by git).
- `ONLY=1,3`: only those groups.
- `QUALITY=0`: skip group 4 (22 questions to the live Worker, each a Gemini request from the day's
  free quota).

The exit code is 1 if any check fails. **Read every screenshot and `answers.md`**, not only the
PASS/FAIL lines: a layout can pass every check and still look wrong, and an answer can cite the
right sections and still give wrong advice (the UAT of PR J found one: BNSS 125 cited for a threat).

On a local build, a change to the Worker (`ask/`) shows only once it is merged and deployed: the
checks that need it (the live follow-up in group 3, the English "आपका प्रश्न:" line in group 4)
fail until then.

## What it checks

1. **The reader's own cases so far, as regressions:** "mera bhai ne mujh per jan leva hamla kiya"
   on `/bnss/14/`; "mere bhai ne mujhe sir per mara" on `/bnss/`; "also when typing in english it is
   not translating in hindi" (stays as typed); "police ne meri complaint nahi likhi"; "dahej"; "ipc 302".
2. **Typing, in both boxes:** Hindi with a slip ("शिक्यायत" → शिकायत); Hinglish; English sentences;
   mixed ("meri FIR nahi likhi"); references ("bns 103", "धारा 498A", "o39 r1"); Backspace; a chip;
   the अ/A switch; Tab, ↑/↓, Enter, Esc and Shift+Enter in the suggestions; a pasted sentence; a word
   edited in the middle; the reviews' mixed sentences (PR K: "He will kill me", "Sir ji how can I …"
   as typed; "my husband ne mujhe …" keeping "my husband"; "police ne … likhi, what should I do"
   and "I don't know, kya karu" keeping both halves; "for mere possession" as typed; "Papa will likh …"
   keeping "will"; "etc...", chained ellipses).
3. **The conversation** (the Worker faked with an answer of about 220 words), at 1440 px (the right
   pane), 1100 px (the drawer), and a Galaxy S8 on `/` and in the drawer: no introduction or privacy
   line; no notice before the first question (since PR T) and the mics shown; the whole answer, no scrollbar of its own; the question at the top
   of the pane; the box going on with the conversation (placeholder, 3 lines, follow-up suggestions);
   the box and पूछें reachable after a long answer; a follow-up sent with the history; a new topic;
   "बातचीत मिटाएं"; a reload restoring the chat; links; the suggestions never over the box or पूछें;
   dark mode; then a follow-up through the live Worker.
4. **Answers, live:** 22 questions (FIR, bail, arrest, hitting, a knife, a threat, theft, snatching,
   online fraud, a cheque, dowry, cruelty, domestic violence, maintenance, divorce, custody, land,
   registry, an Act's reach, two in English), each judged: an AI answer; one of the expected sections
   cited; nothing from an unrelated Act (an Act's old pair and the First Schedule's row are fine);
   no section listed as wrong for it; the 15100 line; Hindi; a first step (not for a how-it-works
   question); for English, the "आपका प्रश्न:" line, and for Hindi, none. Every answer is written to `answers.md`.
5. **Failures:** Google's typing blocked (the site's converter writes it); the Worker down (a line
   saying so); the day's quota used (the sections listed); a slow phone (4× CPU, 400 kbps: every
   word Hindi once the word list has come, about 8 s).
6. **Layout** at five sizes (1440 px, the 1100 px drawer, a Galaxy S8 on `/` and on a section,
   1440 px dark): with the suggestions open, nothing covers the box or पूछें; the whole answer, its
   question at the top.
7. **Basics:** every button of the panel has a name; the box shows its focus; Tab moves on to its
   buttons.
8. **Header, scroll, phone search, voice** (PR V): the black header with the copper name and logo, and the copper lines between the panes, in both themes; `/`'s order (बड़े बदलाव before मुख्य कानून); the page scrolls and the header moves away on a scroll down and comes back on a scroll up (mouse wheel at 1440 px, touch swipes on a Galaxy S8); on a phone's `/` the search box is in the page, typed in place, its list under it, no second box, the page the screen's width; spoken search (a fake recognizer) opens the top row, and stays with none; the AI सहायक's pause line ("और कुछ जोड़ना है?"), "आगे बोलें" adding to what was said, "पूछें" sending. Since PR Y: a plain header (not sticky; a scroll takes it away, a small scroll up doesn't bring it back; the list sticks at the top; the ☰ drawer starts under it on a phone) and "क्या आप यह पूछना चाहते थे?" (under an answer citing nothing, with the page's question; a tap asks it; none under an answer with sections); the copper #cd8a5e. Since PR W: the logo's copper and no copper fills; the left list's scroll moves the header; a header button clicked and then keys scrolling don't pin it, its listening mic does; spoken "आईपीसी 420", "धारा 302" open their section, "5 साल की सजा", "चेक बाउंस 138", "धारा 498 ए", "पति" only open the list, and a key in the moment clears the status; the phone box's focus ring (compared focused and not); the phone mic red while it listens; the AI mic a labelled button at least 48 px tall on a phone.

   Since PR AA (2026-12-17): phones have no header: the 🔍 and AI buttons at the top, 44 px; the AI drawer opens from the top with its ×, a strip of the page beside it; its × and Back close it on the same page; the 🔍 opens the box at the top, Back closes it; the page foot's होम, सभी 40 कानून, परिचय, गोपनीयता, संपर्क and the theme.
9. **The phone sweep** (PR AA, after the gap hunt before the WhatsApp launch): a Galaxy S8 (dark), an iPhone 13 (light, Chromium), a Pixel 7 (dark) and an iPad Mini (light), each on 16 page types (`/`, an Act's home, a section, an old section, a CPC rule, a form, an Appendix, the BSA's certificate, a special Act's home and sections, `/acts/`, `/about/`, `/privacy/`, `/connector/`, a 404): nothing wider than the screen, no header, the two title buttons of 44 px, the page foot, an h1; `/acts/` with all 40 Acts and `#special`; no errors; then 20 queries as advocates type them on the phone's `/` ("302", "498a", "pocso 4", "ni act 138", "o 7 r 11", "anticipatory bail", "cheque bounce", "FIR", "mob lynching", "hit and run", "remand" …), each Enter opening the right page. **Run it on every PR that touches a page** (CLAUDE.md), not only the checks for what the PR changed: the gap hunt found 72 faults the change-by-change checks had let through.

   Since PR AB: on `/` the top row is ☰ and the logo (no 🔍 or AI), elsewhere ☰, the logo, 🔍 and AI; ☰ opens the 40 Acts and its × and Back close it; the logo is transparent, in the theme's colour, and leads home; the share image, the manifest and its icons are served; the title's ▾ on a phone opens the Act's own sections (`/dpa/`, `/bns/103/`, `/cpc/order-21/`); on desktop the left list has no scroll of its own. Since PR AE: the title's ▾ opens the Act's own sections on desktop too, the page's own marked, no list of Acts and no second button (`/ipc/5/`, `/crpc/1/`, `/bns/103/`, `/dpa/`, `/cpc/order-21/rule-58/`), and Escape gives the focus back to the title.

Every page opened is watched for console errors and failed requests.

## Changing it

Add a check where a reader found a fault, as group 1 does: the reader's own words, on the page they
used. Keep the expected sections of group 4 to what a lawyer would cite first; a section that is
wrong for a question goes in its `not` list.
