# The MCP connector

An MCP server for the site, so an AI assistant (Claude, ChatGPT, any MCP client) can search the seven Acts, read a section, rule or form, and give its old or new counterpart and what changed, citing the site's pages. Decided with the user on 2026-11-06:
- open to anyone, with no sign-in;
- a Cloudflare Worker on the user's account;
- deployed by a GitHub Action.

## What it is

- **Address:** `https://advocate-mcp.<the account's workers.dev subdomain>.workers.dev/mcp`, using the Streamable HTTP transport with no sign-in. The workers.dev subdomain is shown in the Cloudflare dashboard (Workers & Pages) and in the deploy run's log. `/` on the same host is a short page saying what it is.
- **Code:** `mcp/`, a stateless Worker:
  - `createMcpHandler` from `agents/mcp/server`, and the MCP SDK v2 (`@modelcontextprotocol/server`);
  - `src/index.ts`: the Worker and the tools;
  - `src/law.ts`: lookups, search and the text of each answer; pure functions, tested in Node;
  - `src/words.ts`: how text is cut into words.
- **Data:** `build/mcp/data.txt`, not committed. `scripts/export_mcp.mjs` writes it by loading `src/lib/data.ts` through Vite, as the site's build does, so the connector's labels, counterparts, change lines, verified flags and page paths are the site's own. It holds:
  - every section, CPC Order, rule, form, Appendix, the उपाबंध and First Schedule page (3,692 items);
  - a word index built ahead of time.
  
  It is bundled into the Worker: about 1.9 MB gzipped, under the Free plan's 3 MB.

## Tools

All five are read-only.

| Tool | Does |
|---|---|
| `list_acts` | The seven Acts, their ids, pairs, counts and pages |
| `contents` | An Act's chapters (Parts), or one chapter's sections, the CPC's Orders, an Order's rules, its Appendices, the forms, the First Schedule's pages. Titles and ids only |
| `search` | By reference ("IPC 302", "BNSS 173", "CrPC 41A", "आदेश 39 नियम 1", "प्ररूप 2", "परिशिष्ट ख 4क"), or by Hindi words in the text, titles and change lines. A section found by reference brings its counterpart next. At most 20 results |
| `fetch` | One item in full: the Hindi text, footnotes, caution note, counterparts and change line (worded as on the site's counterpart card), the savings line, its page and PDF page, "सत्यापित" or "अभी सत्यापित नहीं" |
| `compare` | A section and each of its counterparts in full |

`search` and `fetch` also return `structuredContent` in the shape ChatGPT's connectors expect: `{results: [{id, title, url, snippet}]}` and `{id, title, text, url, metadata}`.

The server's instructions tell the assistant:
- the text is Hindi, so search with the statute's words (छल, not धोखाधड़ी);
- cite the page URLs;
- no section has been proofread by a person, and the change lines haven't been checked;
- the savings sections;
- the CrPC and IEA copies predate their 2018/2019 amendments;
- this is not legal advice.

**Search:** a reference is matched first; then words, where a word also finds its longer forms (हत्या → हत्याओं). Rarer words count more, and a title counts three times its text. Both the index and the query are normalised (`words.ts`):
- no ZWJ or nukta;
- chandrabindu as anusvara;
- a class nasal before its own class as anusvara, so the IPC's "दण्ड" matches "दंड";
- Devanagari digits as ASCII.

**Limits:**
- a rate limit of 300 requests a minute per IP. claude.ai and ChatGPT call from their own servers, so many readers share an IP: this only stops runaway scripts;
- the Free plan's 100k requests a day;
- 10 ms of CPU per request: the worst search measured takes about 4 ms, and a fetch is one lookup.

## Adding it to an assistant

- **claude.ai** (and the desktop and mobile apps): Settings → Connectors → Add custom connector. Give a name ("नई–पुरानी धारा") and the URL ending in `/mcp`. No OAuth fields. Then turn it on in a chat from the "+" (tools) menu.
- **Claude Code:**
  ```bash
  claude mcp add --transport http advocate https://advocate-mcp.<subdomain>.workers.dev/mcp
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
- **Afterwards:** `.github/workflows/deploy-mcp.yml` deploys on every push to the site's branch that touches `content/`, `extracted/*/verified.csv`, `src/lib/`, `mcp/` or the export. A merged content fix reaches the connector a few minutes later, as it reaches the site.
- **Every PR** (`checks.yml`, the site job) exports the data, runs `mcp/test` with the built site (every item's page must be in the sitemap), and bundles the Worker without deploying it (`npm run check`). The bundle step fails if it is over the size limit.

## Commands

```bash
npm ci && node scripts/export_mcp.mjs          # build/mcp/data.txt; prints the items per Act
cd mcp && npm ci && npm test                   # lookups, search, answers (SITE_DIST=../dist: pages in the sitemap)
npm run check                                  # bundle without deploying; prints the gzip size
npx wrangler dev                               # serve on http://localhost:8787/mcp
NO_PROXY=localhost node test/smoke.mjs         # call every tool over HTTP; also takes the live URL
```

## If it outgrows the Free plan

- **The bundle passes 3 MB gzipped** (it is 1.9 MB with seven Acts). Move the items into Workers static assets, one JSON per Act (not public: `run_worker_first`), and load an Act on its first call. Keep the word index in the bundle.
- **Searches pass 10 ms of CPU.** First check the vocabulary scan in `Law.rank()`. Workers Paid ($5 a month) raises the limit to 30 s.

## Not done

- **A custom domain** (`mcp.manzill.com`): it needs manzill.com's DNS on Cloudflare, which [GOING-LIVE.md](GOING-LIVE.md) left aside.
- **A line on `/about/`** telling readers about the connector.
- **Sign-in:** none, as the user chose. The text is public law, read one item per call.
