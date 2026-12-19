# Gaps and caveats

One place for what is known to be wrong, weak or untested on the site, and the honest limits of how it
was checked. The user's ask (2026-12-17): "document gaps … honest caveats that you keep bringing up in
between other sessions". **A session that finds a gap or a caveat adds it here** (CLAUDE.md), not only in
its summary; a fix moves it to "Fixed" with its PR.

Where the work stands: [HANDOVER.md](HANDOVER.md). The checklist: [STATUS.md](STATUS.md).

## How the site is checked, and what that can't see

- **Phones are emulated.** Every phone check (the UAT, the gap hunt) runs in Chromium with a phone's
  size and touch (Galaxy S8, iPhone 13, Pixel 7, iPad Mini). An "iPhone" is Chromium, not Safari/WebKit;
  no check has run on a real phone. iOS Safari's own behaviour (its address bar, the PDF viewer, the
  keyboard) is untested.
- **Voice is tested with a fake recognizer.** The mics are driven by a scripted `webkitSpeechRecognition`;
  real Hindi speech has never been tested from a session. Where a browser has no speech recognition
  (Firefox, some iOS versions) the mics are hidden. **For the user:** a 2-minute check on your own phone
  (below).
- **The AI सहायक's answers vary.** Gemini writes each answer afresh; the UAT judges a sample (group 4, 22
  questions; the gap hunt, 10). A fixed rule or topic makes a wrong answer less likely, not impossible.
  Its Worker allows 6 questions a minute per IP: checks run by several agents at once can fail on that
  limit, not on the answer (PR V's live UAT).
- **The UAT's "no first step" wording rule** fails on some good answers (STATUS, PR U): read those
  answers rather than trust the FAIL.
- **Legal statements the sessions made are not a lawyer's.** Change lines, topics, the AI's rules and
  the caution notes are written from the two texts and general knowledge; the legal team reviewed the
  change lines and the text on 2026-12-07, not what came after (listed under "For the legal team").
- **The official copies are old editions** (each page's edition note says which): the CrPC copy is about
  2016 (before the 2018 amendment), the IEA's predates 2018 and 2019, the MV Act's 2019, POCSO's 2019,
  and others. A provision an amendment added can look "new" in the BNSS, BNS or BSA when it is not.
- **Printed slips are kept as printed** (TEXT-PIPELINE.md, "Choices about the printed text"); OCR slips
  are fixed. A one-off slip both OCR readings shared can still hide in a section nobody has read since
  the proofreading: the gap hunt's scan (2026-12-17) found 25 on much-read pages.
- **Google's typing engine is unofficial** (`inputtools.google.com`, no key, no promise): if it stops,
  the site's own converter writes the words (TRANSLITERATE.md), less well.
- **Gemini can garble a word** ("पर्ा९एं" for पर्चियां, seen once, 2026-12-12).
- **GitHub's merge API has answered empty 500s** (PR Z): the merge was made with git and pushed.
- **No one knows the phone share yet**: Search Console's device report is the user's to read.

## The gap hunt before the WhatsApp launch (2026-12-17)

Eight finders on the live site, phones first (links and labels, every control, 60 searches as advocates
type them, the AI सहायक, content and lists, layout, an advocate's adversarial eye, the WhatsApp launch),
each finding reproduced by a second agent told to refute it (workflow `wf_2ada1d6d-38e`): **72 findings,
all confirmed** (16 blockers, 37 embarrassing, 19 polish). Their scripts and screenshots were in the
session's scratchpad, gone with its container.

### Fixed in PR AA

- **Blockers:**
  - search: "pocso 4", "ni act 138", "arms act 25" opened the BNSS (the box had written them in Hindi
    and the search read the Hindi) — the search now reads what was typed (`typedText`, hinglish.ts);
  - search: "o 7 r 11" became "ो 7 र 11" — one-letter words stay as typed, and no word begins with a
    vowel sign;
  - search: "anticipatory bail", "cheque bounce", "temporary injunction" landed on wrong sections;
  - search: "FIR" put the Arms Act's firearms first;
  - search: "पुनरीक्षण · बीएनएसएस 438 (सीपीसी 115)", "अनुरोध पत्र · बीएनएसएस 112 (सीपीसी 77)": a new
    code's phrase is paired with its own old code only, the CPC's row apart;
  - the IPC's and CPC's "स्रोत ↗" / "आधिकारिक पाठ ↗" opened India Code's home page (it moved; the old
    addresses drop their path, the new site lists only state amendments): left out until a working
    address is known (`DEAD_SOURCE`, data.ts);
  - AI: "498A में समझौता" leaked "(id: ipc/498A)" and talked about "the sections given"; a dowry beating
    was answered with BNS 80 (dowry death) as "cruelty" and no BNS 85; a tenant question sent the
    landlord to a magistrate;
  - BNS 106(2) (hit and run) shown as in force: a caution note (not notified on 1 July 2024) and its
    change line;
  - IPC 376(2): the PDF prints the asterisks at (क)(i) and keeps (झ); a caution note;
  - `/connector/`: the connector's address unreadable in the light theme and cut on phones.
- **Embarrassing:** Back left the site with a drawer, the search or the dropdown open (it now closes
  them first); the AI drawer had no close button and no strip to tap; the CPC dropdown opened 20 Orders
  up; "did you mean" offered non-words (ह्त्या, दाहेज); "498" found no 498A; a bare "302" or "420" led
  with BNSS 302/420 (famous numbers now lead, with their new pair); "mob lynching", "hit and run",
  "remand", "stay order", "quashing", "acid attack", "affidavit" found nothing or the wrong thing;
  garbled "खोजा:" readings; highlights split syllables (dotted circles); "bns 103(2)" listed BNS 2;
  Enter right after typing opened a stale row; the "333 / 570" counter read as a section number (now
  "क्रम 333 / 570"); the card on dropped sections said both "replaced" and "not kept", and gave the 2024
  savings line for sections repealed in 1938/1955; the 404 page (case variants now redirect, it names the
  Act, links all 40); "73 MB" PDFs with no warning (the size is shown); doubled citations in AI answers
  ("की धारा बीएनएस धारा 318"); BNS 82 (bigamy) suggested for a beaten wife; no trust line or links to
  /about/, /privacy/, a contact; "सलाह देता है" beside "कानूनी सलाह नहीं"; faint text at 3:1 (now 4.9:1
  light, 5.6:1 dark); a lone "।" wrapping to its own line; the dark primary button at 3:1 from 981 px;
  the NDPS/PMLA Schedule link looked like text; "हैं।यह पाठ कैसे बना"; no share image (WhatsApp showed a
  bare text card); previews cut mid-word; a dead-looking box on a slow phone (a loading line, an Enter
  remembered, the file fetched on idle on `/`); the home page jumping 305 px on slow phones (CLS 0.30);
  25 OCR slips on much-read pages (BNSS 35, 479; CrPC 125, 167 …), BNSS 187's change line.
- **Polish fixed too:** focus after Esc and after clearing the chat; the landscape AI box; helplines in
  answers tap to call; the AI's Hindi (की धारा, हलफ़नामा); no BNSS 480 in an anticipatory-bail answer; a
  web-app manifest, home-screen icons and theme colour; the box scrolled up over the keyboard.
- **The user's three asks** (the same PR): no header on phones, the 🔍 and AI at the right of each
  title; `/acts/` lists all 40 Acts; अ/A inside the search box, the mic outside.

### Live after the merge (2026-12-17)

PR AA merged as [#94](https://github.com/manzill-surolia/advocate/pull/94): the site, the connector and the
Worker deployed green; the live UAT's phone sweep (group 9) and groups 1–3, 5–8 230 of 231 (the one a test's
race, fixed after); the live answers (group 4) 16 of 22: five sound answers the "no first step" check
reads as failing, and one answer on `/bnss/` that cited nothing once and BNSS 1 and 4 when asked again.
A review round of the PR (4 reviewers, 4 refuting verifiers) found 30 more faults in the fixes
themselves, 28 confirmed and all fixed before the merge: the lesson of PR K again, every fix needs its own
review.

### The phone's top row and the logo (PR AB, 2026-12-18)

- The user's logo image has no transparent background (its grey checkerboard is printed into the pixels): the site uses a traced vector of its circle instead, same shapes, really transparent.
- On a page with no rails (`/about/`, `/privacy/`, `/connector/`, 404) ☰ is a link to `/acts/`, not a drawer.
- The left list on desktop now scrolls away with the page; the special Acts' categories start folded there (one tap opens one), so it stays about a section page's length. A reader who opens several categories makes the page longer.

### Google's results (PR AC, 2026-12-18)

- Google showed "हिंदी, रोमन या अंग्रेज़ी" (the search box's hidden label) as every page's snippet, and still lists advocate1.manzill.com's addresses. The site's chrome (the header, the search box, both rails, the phone's top row, the foot, the skip link) is now `data-nosnippet`, so a snippet comes from the page's own text; the visible lines say "हिंदी या अंग्रेज़ी" (the user: "it is Hindi and English only"; "रोमन" means nothing to a reader).
- advocate1.manzill.com serves a redirect page for every address (canonical, a 0-second refresh and a script, checked 2026-12-18): a click on an old result lands on the same page here. Google folds them in slowly. Deleting advocate1 now would turn those results into 404s and lose what they carry; the user's steps (Search Console's change of address, then Removals) are in HANDOVER's "For the user".

### Google's AI Overview (PR AD, 2026-12-18)

- Google's AI Overview for "advocate manzill" named the site "Advocatemanzill.com", a domain that doesn't exist: the topbar printed `<span>Advocate</span></a><a class="brand-sub">manzill.com</a>` with no space, so a text reader joined them. A space now separates the two links (`Shell.astro`); nothing changes on screen. Google's copy changes on its next crawl (the user: Search Console → URL inspection → Request indexing for `/`).
- Checked the same day: `robots.txt` lets Googlebot, Google-Extended, GPTBot, ClaudeBot, PerplexityBot and Applebot-Extended in (open since PR #48); no page carries `noindex`, `noai` or an `X-Robots-Tag`. Only Bytespider, PanguBot, ChatGLM-Spider and CCBot are asked to stay away.

### The AI सहायक's look and ready questions (PR AF, 2026-12-19)

- Fixed before the merge, from the PR's review: the phone home's reserved room for the AI card had never applied at first paint (`.landing-assistant:empty` hid the empty slot, since 2026-12-17: CLS 0.40 on a throttled phone); the empty slot now shows on phones, its bands break where the ready buttons wrap, and the room is given back once the card is in (no blank band when the ready questions hide). Measured on a throttled phone: CLS 0.002–0.05 at 360–768 px. A ready question's "FIR" stays as written when the Hindi word list loads later (`keep()` in `hinglish.ts`).
- Caveat: with JavaScript off, a phone's `/` shows the reserved room (336–499 px) empty above the बड़े बदलाव (the AI card stays in its drawer without the script).
- Caveat: UAT group 4 (22 questions to the live Worker in a row) gets empty replies for about half once the Worker's 6-a-minute limit is reached; each answers when asked alone (checked 2026-12-19). The group needs a pause between questions to be a fair check.

### Still open (in order)

1. **For the legal team (before or soon after the launch):**
   - The AI's second-round rules: rule 12's exceptions (an elder's eviction case to the SDM or DM "under many states' rules", farm land to revenue courts "in many states": both vary by state), rule 14's "a settlement the court accepts" before a BNSS 528 quashing, and a bare "धारा N" now read as both BNS N and IPC N ("धारा 302" fetches BNS 302 beside IPC 302).
   - BNSS 482's change line says "कोई सारभूत बदलाव नहीं", but the CrPC 438 on the site is the 1973
     wording: the Code of Criminal Procedure (Amendment) Act, 2005, s. 38 substituted 438(1) (the four
     factors, interim orders, notice to the PP), in force about 2009–10 (the finder was ~75% sure of the
     date). A caution note on CrPC 438 and a rewritten bnss,482 line need the team's word.
   - The new caution notes (BNS 106, IPC 376), the rewritten bns,106 and bnss,187 lines (they still
     carry "बदलाव का सार जांचा गया"), and BNSS 187's "before" for the 15 days (case law, not CrPC 167's text).
   - The AI's new rules 12–16 (civil disputes to the civil court; BNS 80 only for a death; 498A not
     compoundable, quashing never promised; no BNSS 480 in anticipatory bail; Hindi usage) and its
     topics (cruelty leads with BNS 85 even when "sasur maarte hain" may be a man's question; a husband's
     knife attack leads with BNS 85/86, BNS 118 fifth; some states made 498A compoundable).
   - 106(2) "not notified up to December 2026" rests on S.O. 850(E) and a web search; the Gazette wasn't
     reachable from here.
2. **The BNSS First Schedule's row for BNS 106(2)** still reads as in force: the Schedule pages have no
   way to note one row (a `src/` change).
3. **Polish left:** the meta row's links are 20 px tall and some labels 11 px (layout-7); an Act's home
   shows "धारा 1 से पढ़ें" twice and is 82,000 px long on a phone (layout-8: fold the chapters); the CPC
   Appendix pages repeat each heading (layout-10); wide CPC tables give no sign they scroll (layout-11);
   single-digit form and footnote links are 8 px wide (links-6); IPC 309's card names BNS 226 without a
   link (links-8); a BNS row labelled "(आईपीसी 415)" under "IPC 420" (search-10); no typo tolerance
   ("murdr", search-11); the Electricity Act under "विशेष आपराधिक", the GCA alone under "न्यायालय"
   (content-6); sub-sections can't be linked (`#clause-2`, launch-8); 300 KB of Google Fonts on each
   page (self-host, launch-9).
4. **What earlier sessions left** (HANDOVER's backlog): typing ("?" after a space; "is shaadi valid?"),
   the AI's child-bail, custody-duration and employee-theft topics, the recurring independent check of
   the AI सहायक.

### For the user: a 2-minute check on your own phone

A session can't test a real microphone or a real iPhone.

1. Go to advocate.manzill.com on your phone, then tap the mic beside the search box and say "धारा
   तीन सौ दो" — the list should show IPC 302 and BNS 103.
2. Then tap बोलें in the AI सहायक and say "पुलिस मेरी एफआईआर नहीं लिख रही" — the box should fill; tap पूछें.
3. Then share the site's link in a WhatsApp chat with yourself — the preview should show the copper
   emblem and "Advocate — हर कानून, हिंदी में".
4. Then, on an iPhone if anyone has one, open a section and tap 🔍, AI, and the phone's back gesture.

Send a screenshot of anything that looks wrong.
