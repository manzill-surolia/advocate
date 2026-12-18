# The MCP connector

An MCP server for the site, so an AI assistant (Claude, ChatGPT, any MCP client) can search all 40 Acts, read a section, rule, form or Schedule, and give its old or new counterpart and what changed, citing the site's pages.
- The 40 Acts: the seven codes, and since PR #45 the 33 special Acts (NDPS, POCSO, PMLA, the MV Act …).
- Decided with the user on 2026-11-06:
- open to anyone, with no sign-in;
- a Cloudflare Worker on the user's account;
- deployed by a GitHub Action.

## What it is

- **Address:** **`https://advocate-mcp.manzill-surolia.workers.dev/mcp`**, using the Streamable HTTP transport with no sign-in. It has been live since 2026-11-06 (PR #20's merge; Worker startup 60 ms). `/` on the same host is a short page saying what it is.
- **Code:** `mcp/`, a stateless Worker:
  - `createMcpHandler` from `agents/mcp/server`, and the MCP SDK v2 (`@modelcontextprotocol/server`);
  - `src/index.ts`: the Worker and the tools;
  - `src/law.ts`: lookups, search and the text of each answer; pure functions, tested in Node;
  - `src/words.ts`: how text is cut into words.
- **Data:** `build/mcp/data.txt`, not committed. `scripts/export_mcp.mjs` writes it by loading `src/lib/data.ts` and `src/lib/special/data.ts` through Vite, as the site's build does, so the connector's labels, counterparts, change lines, verified flags, edition notes and page paths are the site's own. It holds 6,228 items and a word index built ahead of time:
  - the seven codes (3,692 items): every section, CPC Order, rule, form, Appendix, the उपाबंध and First Schedule page;
  - the special Acts (2,536 items, added after the codes', so the codes' items keep their places): 2,495 sections, and 41 Schedules;
    - a Schedule is the text its Act's home page prints, at `/<act>/#schedule-N`;
    - a Schedule left to the PDF (NDPS, PMLA, the Limitation Act, the TPA, the ECA) is the home page's sentence with its PDF page;
  - each special Act's names, as references may give them: its Hindi name, short name, `aka_hi`, English name and id from `acts/<id>.json`, and its Roman nicknames from `src/lib/special/nicknames.ts`, which the suggestions use too ("ni act", "posco", "sc st act").

  It is bundled into the Worker: 21.4 MB uncompressed (3.3 MB gzipped), under Cloudflare's 64 MiB. Startup is 185 ms deployed (PR #45's deploy log, "Worker Startup Time"), against the 1 s limit; the local profile (`npx wrangler check startup`) is 109 ms active. With the seven codes alone it was 60 ms deployed (89 ms locally).

## Tools

All five are read-only.

| Tool | Does |
|---|---|
| `list_acts` | The seven codes, their ids, pairs, counts and pages; then the special Acts by category, a line each |
| `contents` | An Act's chapters (Parts), or one chapter's sections, the CPC's Orders, an Order's rules, its Appendices, the forms, the First Schedule's pages. For a special Act, also: its Part headings, chapters repealed whole, edition, source and Schedules (`part: "schedules"`). Titles and ids only |
| `search` | By reference ("IPC 302", "BNSS 173", "CrPC 41A", "आदेश 39 नियम 1", "प्ररूप 2", "परिशिष्ट ख 4क", "NDPS 37", "NI Act 138", "UAPA पहली अनुसूची"), or by Hindi words in the text, titles and change lines. A section found by reference brings its counterpart next. A query that names an Act ("NDPS जमानत") looks for its words in that Act only. At most 20 results |
| `fetch` | One item in full: the Hindi text, footnotes, caution note, counterparts and change line (worded as on the site's counterpart card), the savings line, a special Act's edition ("संस्करण"), its page and PDF page, "सत्यापित" or "अभी सत्यापित नहीं" |
| `compare` | A section and each of its counterparts in full; an Act with no counterpart (the CPC, the special Acts) gives the section alone |

`search` and `fetch` also return `structuredContent` in the shape ChatGPT's connectors expect: `{results: [{id, title, url, snippet}]}` and `{id, title, text, url, metadata}`.

The server's instructions tell the assistant:
- the text is Hindi, so search with the statute's words (छल, not धोखाधड़ी);
- cite the page URLs;
- the text was proofread against the PDF by a legal team, and the change lines and pairings reviewed (2026-12-07);
- the savings sections;
- the CrPC and IEA copies predate their 2018/2019 amendments;
- the special Acts, by English name and id, generated from the data; many of their copies are older editions, and each item names what its edition leaves out;
- this is not legal advice.

**Search:** a reference is matched first; then words, where a word also finds its longer forms (हत्या → हत्याओं). Rarer words count more, and a title counts three times its text. Both the index and the query are normalised (`words.ts`):
- no ZWJ or nukta;
- chandrabindu as anusvara;
- a class nasal before its own class as anusvara, so the IPC's "दण्ड" matches "दंड";
- Devanagari digits as ASCII.

**Limits:**
- a rate limit of 300 requests a minute per IP. claude.ai and ChatGPT call from their own servers, so many readers share an IP: this only stops runaway scripts;
- the Free plan's 100k requests a day;
- 10 ms of CPU per request; a fetch is one lookup. Searches, timed in Node over 35 queries (PR #45):
  - most take 1–3 ms;
  - the worst, a 15-word sentence, about 5.4 ms, the same as with the seven codes alone (5.2 ms);
  - PR #45 made the ranking visit only the items a word is in, and normalised each paragraph once for snippets, with the same answers;
  - a bare "धारा 302" (every Act) no longer scans every item.

## Adding it to an assistant

- **claude.ai** (and the desktop and mobile apps): Settings → Connectors → Add custom connector. Give a name ("Advocate") and the URL ending in `/mcp`. No OAuth fields. Then turn it on in a chat from the "+" (tools) menu.
- **Claude Code:**
  ```bash
  claude mcp add --transport http advocate https://advocate-mcp.manzill-surolia.workers.dev/mcp
  ```
- **ChatGPT:** Settings → Apps & Connectors → Advanced → Developer mode, then create a connector with the same URL and no authentication.
- **Try:** "IPC 420 अब BNS में कौन सी धारा है, और क्या बदला?" It should answer BNS 318 (which merged IPC 415, 417, 418 and 420), with the links.

## Deploying

- **One-time setup, by the user:**
  1. **A Cloudflare API token.** My Profile → API Tokens → Create Token → Create Custom Token, filled in as below. Cloudflare's own token for Worker deploys (Workers Builds) has the same permissions.
     - **Token name:** `advocate-mcp deploy (GitHub Actions)`.
     - **Permissions:**
       - Account · Workers Scripts · Edit (uploads and deploys the Worker);
       - Account · Account Settings · Read;
       - User · Memberships · Read;
       - User · User Details · Read.

       No KV, R2, D1 or Zone permissions: the connector uses none of them, and it lives on workers.dev, not on a zone.
     - **Account Resources:** Include → the one account that runs `compliance-api`, not "All accounts".
     - **Client IP address filtering:** leave it empty. GitHub's runners use changing IP addresses, so a filter would block the deploy.
     - **Token expiration:** 1 year; note the date in [HANDOVER.md](HANDOVER.md). When it passes, the deploy run fails with an authentication error. Roll the token, or make a new one, and replace the secret.
     - **Copy the token** when it is shown: Cloudflare shows it only once.

     The "Edit Cloudflare Workers" template also works, but it asks for more (KV, R2, Workers Routes on every zone).
  2. **The Account ID:** Workers & Pages → Account details, on the right. It is also the 32 characters in the dashboard's URL, `dash.cloudflare.com/<account-id>/…`.
  3. **The secrets:** in the GitHub repo, Settings → Secrets and variables → Actions → New repository secret: `CLOUDFLARE_API_TOKEN` (the token) and `CLOUDFLARE_ACCOUNT_ID` (the ID).
  4. **The first deploy:** merge the PR (mark it ready first), or run "Deploy the MCP connector" from the Actions tab. The "Run workflow" button shows only once the workflow is on the repo's default branch. The run's log prints the Worker's URL.
  5. **If it fails with an authorization error** while creating the Worker, edit the token and give it Workers **Admin**. Under Cloudflare's newer Workers roles, creating a Worker that doesn't exist yet takes product-level Admin. The legacy "Workers Scripts: Edit" has kept the old behaviour so far, and later deploys of the existing Worker need only Editor.
- **Afterwards:** `.github/workflows/deploy-mcp.yml` deploys on every push to the site's branch that touches `content/`, `acts/` (a special Act's names or edition note), `extracted/*/verified.csv`, `src/lib/`, `mcp/` or the export. A merged content fix reaches the connector a few minutes later, as it reaches the site.
- **Every PR** (`checks.yml`, the site job) exports the data, runs `mcp/test` with the built site (every item's page must be in the sitemap), and bundles the Worker without deploying it (`npm run check`). The bundle step fails if it is over the size limit.

## The Claude directory listing

To list the connector publicly, submit it at https://claude.ai/directory/manage → Submit new → MCP connector. Anthropic reviews it; review can take weeks, and approval isn't guaranteed. These are the fields, as first filled in on 2026-11-06. Keep them in step with the pages they point to.

**Submitted on 2026-11-06, and in review:**
- name **Indian-Bare-Acts-in-Hindi**, MCP server by Manzill.com;
- slug `indian-bare-acts`, permanent; its page is https://claude.ai/directory/manage/indian-bare-acts;
- public support contact `support@manzill.com`, also on `/connector/` and `/privacy/`;
- authentication: None.

Anthropic emails the primary contact if it needs anything.

**Changes requested: the logo** (decided automatically, about 2026-12-12; seen by the user 2026-12-18). The review's only item: "We found no logo for this listing, or only a placeholder. Serve your logo as the favicon of your server's main domain … and leave Icon URL empty, or set Icon URL to a public https link that ends in .png, .svg, .jpg or .webp." The server's main domain is `workers.dev`, whose favicon is Cloudflare's, and the Icon URL had been left empty, so the listing showed an "I". The fix, in the portal (the user's login):
1. Go to https://claude.ai/directory/manage/indian-bare-acts, then **Edit** (or "Open the full editor").
2. Icon URL: `https://advocate.manzill.com/app-icon.png` (the new Advocate logo, copper bands on black, 512 px PNG; the user's choice, 2026-12-18).
3. In the same edit, paste the one-liner and the description below (the submitted ones say "not yet proofread" and name only the seven codes).
4. On the **Review** tab tick the logo item, then **Resubmit**. (Editing first rules out the appeal; that is fine, as the logo really was missing.)

**Approved on 2026-12-18**, hours after the logo and texts were saved: "Publish when you're ready. Most edits before publishing return it to draft for another review." The user published it the same day: **live** in Claude's directory. Two hours later it came up first in claude.ai/plugins' search for "indian-ba". There its row shows a generic glyph: the Icon URL is used on the listing page only, and Claude's own lists take the favicon of the server's domain (workers.dev). A custom domain for the Worker would bring the logo there too (optional, cosmetic). Keep the Icon URL set (the directory can't find a favicon on workers.dev). Once published, a Verified review can be asked for at directory@anthropic.com.

If a later review asks that the domain match the service, move the Worker to `mcp.manzill.com` (DNS on Cloudflare); its favicon would then come from manzill.com.

The table below was the suggestion; where the submitted listing differs, the submitted values above are the real ones.

- **Pages the listing needs** (this repo, PR #23):
  - documentation: https://advocate.manzill.com/connector/ (`src/pages/connector.astro`);
  - privacy policy: https://advocate.manzill.com/privacy/ (`src/pages/privacy.astro`). Keep it true to the code: no cookies or analytics, Google Fonts, the theme in localStorage, the assistant chat in sessionStorage, Cloudflare's Worker logs (3 days on the Free plan, no request content).
  - Both are linked from `/about/` and listed in the sitemap.
- **Icon:**
  - the Worker serves the site's logo at `/favicon.svg`, and a 32 px PNG at `/favicon.ico` and `/favicon.png` (`mcp/src/favicon-32.png`);
  - a 512 px PNG is at https://advocate.manzill.com/icon-512.png (the old indigo icon), and the new logo at https://advocate.manzill.com/app-icon.png (`scripts/make_icons.mjs`): the listing's Icon URL is the new one since 2026-12-18. The directory reads the favicon of the server's main domain (workers.dev, not ours), so the Icon URL must stay set.
  - Both PNGs were rendered from `public/favicon.svg` with Chromium; render them again if the logo changes.
- **Support contact:** `support@manzill.com`, in `SUPPORT_EMAIL` (`src/lib/site.mjs`). The pages print it (they would say "coming soon" if it were empty). It must match the listing's public support contact.
- **Compliance item 5** ("tool descriptions contain no instructions about … other tools"): no tool's description names another tool. `mcp/test/smoke.mjs` checks this, and that every tool has a title and `readOnlyHint`.

| Step | Field | Value |
|---|---|---|
| 1 Connection | Add custom connector | name `Advocate`, URL `https://advocate-mcp.manzill-surolia.workers.dev/mcp`; "Users connect to different URLs" unchecked |
| 3 Listing | Name | `नई–पुरानी धारा · Indian Bare Acts in Hindi (BNS, BNSS, BSA, IPC, CrPC, CPC)` (submitted: **Indian-Bare-Acts-in-Hindi**) |
| | Slug (permanent) | `nai-purani-dhara` (submitted: `indian-bare-acts`) |
| | One-liner | `Official Hindi text of India's new criminal laws (BNS, BNSS, BSA) and the laws they replaced (IPC, CrPC, Evidence Act), each section linked to its counterpart, plus the CPC.` Since PR #45, to paste: `Official Hindi text of 40 Indian Acts: the new criminal laws (BNS, BNSS, BSA), each section linked to the old one it replaced (IPC, CrPC, Evidence Act), the CPC, and 33 special Acts such as NDPS, POCSO and the NI Act.` |
| | Description | below |
| | Categories | Legal (and Research / Education / Reference if offered) |
| | Author, Author URL | the user's name or `manzill.com`; `https://advocate.manzill.com` |
| | Icon | `https://advocate.manzill.com/app-icon.png` (was empty at the first submission: the review's "no logo") |
| | Documentation, Support, Privacy policy | `https://advocate.manzill.com/connector/`; `support@manzill.com`; `https://advocate.manzill.com/privacy/` |
| 4 Use cases | three, with prompts | find the new section that replaced an old one ("IPC 420 अब BNS में कौन सी धारा है, और क्या बदला?"); read a section's official Hindi text ("BNSS की धारा 173 (FIR) का पूरा पाठ दिखाओ, आधिकारिक PDF पेज के साथ।"); look up a CPC Order and rule ("CPC Order 39 Rule 1 (temporary injunction) क्या कहता है?") |
| | Prerequisites | `None. No account, sign-in, payment or setup: the server is public and read-only. Add the URL as a custom connector and ask.` |
| | Read/write | Read only |
| 5 Company | name, website, contact | Manzill.com; `https://advocate.manzill.com`; `support@manzill.com` |
| 6 Authentication | requirement, methods | **None**; remove the OAuth box (the portal starts on "Always required" with OAuth) |
| 7 Data handling | API ownership, health data, sponsored | **We own the API** (Cloudflare only hosts it; no other API is called); No; No |
| 8 Test & launch | instructions | below; tick "self-tested" after running each tool in a claude.ai chat |
| 9 Compliance | 7 acknowledgements, notes | all true for this server; notes below |

**One-liner, to paste** (144 characters; the field takes 200): `Official Hindi text of 40 Indian Acts: BNS, BNSS, BSA linked to IPC, CrPC, Evidence Act, plus the CPC and 33 special Acts (NDPS, POCSO, NI Act).`

**Description, to paste** (1,872 characters; the field takes 2,000; 2026-12-18: the name "Advocate", the special Acts' list shortened). Go to https://claude.ai/directory/manage/indian-bare-acts, then Edit, then paste it in the Description field:

> Advocate (advocate.manzill.com) gives Claude the official Hindi text of 40 Indian Acts, section by section: India's criminal laws, old and new, each section linked to its counterpart, the Code of Civil Procedure, and 33 special Acts.
>
> Covers:
> • the new laws in force from 1 July 2024: Bharatiya Nagarik Suraksha Sanhita (BNSS), Bharatiya Nyaya Sanhita (BNS) and Bharatiya Sakshya Adhiniyam (BSA), 2023;
> • the laws they replaced: Code of Criminal Procedure 1973 (CrPC), Indian Penal Code 1860 (IPC) and Indian Evidence Act 1872;
> • the Code of Civil Procedure 1908 (CPC): sections, the First Schedule's Orders and rules, and the Appendices' forms;
> • 33 special Acts, with their Schedules: NDPS, POCSO, PMLA, UAPA, the Motor Vehicles Act, the NI Act, the Dowry and Domestic Violence Acts, the SC/ST Act, the Contract Act, the IBC, the Limitation Act and more.
>
> Each new criminal-law section is paired with the old sections it replaced, and back, with a short summary in Hindi of what changed. Ask "IPC 420 is now which BNS section, and what changed?" and Claude reads both texts. Many of the special Acts' official Hindi copies are older editions; every answer from one names the amendments its edition leaves out.
>
> Five read-only tools: list_acts; contents (tables of contents); search (by reference such as "IPC 302", "Order 39 Rule 1", "NDPS 37" or "NI Act 138", or by Hindi words); fetch (one section, rule, form or Schedule in full, with footnotes, counterpart, what changed, and links to the page and the official PDF page); compare (a section beside its counterparts).
>
> Free, no sign-in, no account. The text comes from the official Government of India Hindi PDFs, checked by scripts, and proofread against the PDFs by a legal team; the change summaries and pairings are the site's own, also reviewed by that team. Answers link the official PDF page. Not legal advice.

**Integration snippets** (the editor's "Integration snippets"; optional, reviewed before publication):
- Claude API copy text:
  ```
  curl https://api.anthropic.com/v1/messages \
    -H "x-api-key: $ANTHROPIC_API_KEY" \
    -H "anthropic-version: 2023-06-01" \
    -H "anthropic-beta: mcp-client-2025-11-20" \
    -H "content-type: application/json" \
    -d '{
      "model": "claude-opus-5-5",
      "max_tokens": 4096,
      "mcp_servers": [{"type": "url", "url": "https://advocate-mcp.manzill-surolia.workers.dev/mcp", "name": "advocate"}],
      "tools": [{"type": "mcp_toolset", "mcp_server_name": "advocate"}],
      "messages": [{"role": "user", "content": "IPC 420 अब BNS में कौन सी धारा है, और क्या बदला?"}]
    }'
  ```
- Claude Code copy text (as on `/connector/`): `claude mcp add --transport http --scope user advocate https://advocate-mcp.manzill-surolia.workers.dev/mcp`
- Claude Code external link: `https://advocate.manzill.com/connector/`
- Logo URL, background pattern, hero video, carousel images: left empty (the Icon is used).

**The previous description**, for the seven codes (PR #27's wording; the one submitted on 2026-11-06 said the text was not yet proofread by a person):

> Nai–Purani Dhara (advocate.manzill.com) gives Claude the official Hindi text of India's criminal laws, old and new, section by section, with each section linked to its counterpart.
>
> Covers:
> • the new laws in force from 1 July 2024: Bharatiya Nagarik Suraksha Sanhita (BNSS), Bharatiya Nyaya Sanhita (BNS) and Bharatiya Sakshya Adhiniyam (BSA), 2023;
> • the laws they replaced: Code of Criminal Procedure 1973 (CrPC), Indian Penal Code 1860 (IPC) and Indian Evidence Act 1872;
> • the Code of Civil Procedure 1908 (CPC): sections, the First Schedule's Orders and rules, and the Appendices' forms.
>
> Each new section is paired with the old sections it replaced, and back, with a short summary in Hindi of what changed. Ask "IPC 420 is now which BNS section, and what changed?" and Claude reads both texts.
>
> Five read-only tools: list_acts; contents (tables of contents); search (by reference such as "IPC 302", "CrPC 41A" or "Order 39 Rule 1", or by Hindi words); fetch (one section, rule or form in full, with footnotes, counterpart, what changed, and links to the page and the official PDF page); compare (a section beside its counterparts).
>
> Free, no sign-in, no account. The text was read from the official Government of India Hindi PDFs by OCR, checked by scripts, and proofread against the PDFs by a legal team; the change summaries and pairings are the site's own, also reviewed by that team. Answers link the official PDF page. Not legal advice.

**Test setup instructions:**

> No account or credentials needed: the server is public, read-only, with no authentication. Add https://advocate-mcp.manzill-surolia.workers.dev/mcp as a custom connector and ask: 1. "List the Acts" (list_acts). 2. "Show the contents of CPC Order 21" (contents, act "cpc", part "order-21"). 3. "IPC 420 is now which BNS section?" (search "IPC 420": ipc/420, then bns/318). 4. "Read IPC 302" (fetch, id "ipc/302"). 5. "Compare BNS 318 with the old sections" (compare, act "bns", section "318": IPC 415, 417, 418, 420). Every tool was also run over Streamable HTTP with an MCP client.

**Additional notes:**

> Hosted on our own Cloudflare Workers account. It serves our own dataset (the text of advocate.manzill.com, compiled from official Government of India Hindi PDFs), makes no outbound API calls, and stores no conversation data. The text is Hindi; answers link the page on advocate.manzill.com and the official PDF page. Rate-limited per IP; one item per call. Documentation: https://advocate.manzill.com/connector/ · Privacy: https://advocate.manzill.com/privacy/

**Open question:**
- **The domain rule.** The review criteria say "the MCP server domain should match your service". The connector is on workers.dev and the site on manzill.com.
- **If review objects:** put the Worker on `mcp.manzill.com`. That needs manzill.com's DNS on Cloudflare (the free plan is enough), then a `routes` / custom-domain entry in `mcp/wrangler.jsonc`.

## Commands

```bash
npm ci && node scripts/export_mcp.mjs          # build/mcp/data.txt; prints the items per Act
cd mcp && npm ci && npm test                   # lookups, search, answers (SITE_DIST=../dist: pages in the sitemap)
npm run check                                  # bundle without deploying; prints the gzip size
npx wrangler dev                               # serve on http://localhost:8787/mcp
NO_PROXY=localhost node test/smoke.mjs         # call every tool over HTTP; also takes the live URL
```

## If it outgrows the Free plan

- **Cloudflare's limits:** on 2026-09-04 Cloudflare dropped the compressed limit (3 MB on Free); since then only the uncompressed bundle counts, 64 MiB on every plan.
  - **Watch the startup.** It must stay under 1 s: the deploy log's "Worker Startup Time", or `npx wrangler check startup` locally. The data is parsed once per isolate, at startup.
  - **Watch the memory,** 128 MB: the data takes about 58 MB of heap in Node.
- **If startup or memory runs short:** move the items' text into Workers static assets, one JSON per Act (not public: `run_worker_first`), and load an Act on its first call. Keep the word index and the items' titles in the bundle.
- **If searches pass 10 ms of CPU:** look first at the short terms' prefix walk in `Law.rank()` ("प्र" walks 632 words) and at the snippets. Workers Paid ($5 a month) raises the limit to 30 s.

## Not done

- **A custom domain** (`mcp.manzill.com`): it needs manzill.com's DNS on Cloudflare, which [GOING-LIVE.md](GOING-LIVE.md) left aside.
- **Sign-in:** none, as the user chose. The text is public law, read one item per call.
