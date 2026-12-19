# Going live: hosting, search engines and crawlers

How the site is served, how search engines find it, and which crawlers may read it. Decided with the user on 2026-10-22/23; keep it in step with `public/robots.txt`.

## Hosting

- **The repo's visibility** is the owner's call (GitHub Pro serves Pages from a private repo too): public from 2026-12-16, private on 2026-12-17, then public again the same day for the free Actions minutes. While it is public, the old commits of PRs #79 and #80 (which held the outreach list) can be opened by their SHA; a GitHub Support purge, or making it private, stays the owner's option. Sessions don't prompt about either (the user's word, 2026-12-17). Nothing private is committed here: the outreach list lives in the private `manzill-surolia/Whatsapp` repo and was scrubbed from this repo's branches.
- **Actions minutes:** while the repo is private, its runs count against the account's 3,000 a month (this repo used about 1,340 in December). A PR or merge that changes only docs (`docs/`, `CLAUDE.md`, `README.md`) runs neither the checks nor the Pages deploy (`paths-ignore` in `checks.yml` and `deploy.yml`); the MCP and AI सहायक deploys run only when their own files change. When the month's minutes are used up, merges don't deploy until the cycle resets (github.com/settings/billing → Usage); the live site keeps its last deploy.
- **Deploy:** a merge into `claude/upbeat-tesla-rm4vy8` runs `.github/workflows/deploy.yml`. It copies the six official PDFs into `public/pdf/`, builds with the site address GitHub Pages gives (https://advocate.manzill.com), and deploys.
- **Custom domain:** `advocate.manzill.com`, set in the repo's Settings → Pages, with "Enforce HTTPS".

## advocate1's 301 (PR AG, 2026-12-19)

advocate1.manzill.com, the special Acts' first site, moved here on 2026-12-09. On GitHub Pages it could only send readers on with a page per address (a meta refresh, a script and a canonical link, all answering 200): GitHub Pages can't send a 301. Google still named advocate1 in its AI Overview (the user's screenshot, 2026-12-19), so the user asked for a permanent redirect.

- **Where:** a Cloudflare Pages project, `advocate1-redirect` (on the account the MCP connector and the AI सहायक use), serving nothing but `redirects/advocate1/_redirects`: every address 301 to the same address here, `/` → `/acts/`, `/about/` → `/about/#special` (advocate1's own mapping), query strings kept. A custom subdomain on Pages needs only a CNAME at the DNS host; manzill.com's DNS stays at GoDaddy.
- **Deploy:** `sh scripts/deploy_advocate1_redirects.sh` (creates the project and attaches `advocate1.manzill.com` the first time; a session's proxy signs the Cloudflare API, elsewhere `CLOUDFLARE_API_TOKEN` with Pages Edit). Deployed 2026-12-19; on https://advocate1-redirect.pages.dev every advocate1 address answers 301 to its page here (checked: `/`, `/about/`, `/mva/10/`, `/ndps/37/`, a PDF, `sitemap.xml`, `robots.txt`, a missing page, a query string), and all 2,530 addresses of advocate1's sitemap have their page here.
- **Status:** the user decided against the DNS change (2026-12-19: keep the Cloudflare project, no GoDaddy change), so advocate1 stays on GitHub Pages with its instant meta-refresh pages, which Google treats as permanent redirects, alongside the Search Console change of address. The project waits, ready.
- **The switch, if ever wanted (the user, at GoDaddy):** DNS → `manzill.com` → the CNAME `advocate1` → "Points to" `advocate1-redirect.pages.dev` (in place of `manzill-surolia.github.io`). Cloudflare then issues the certificate (minutes; HTTPS to advocate1 can fail meanwhile). Check: `curl -sI https://advocate1.manzill.com/mva/10/` → `301`, `location: https://advocate.manzill.com/mva/10/`.
- **Rollback:** point the CNAME back to `manzill-surolia.github.io`; advocate1's GitHub Pages site, with its redirect pages, is left as it was.
- **Search Console:** the change of address advocate1 → advocate (done 2026-12-18) stays; with real 301s Google moves the results for good as it recrawls. Keep the CNAME as long as Google lists advocate1's addresses.

## Search engines

- **Sitemap:** https://advocate.manzill.com/sitemap.xml, made by `src/pages/sitemap.xml.ts` on every build:
  - every Act's overview, sections, First Schedule and forms, and `/about/`;
  - `/` is the site's front page and `/bnss/` the BNSS's home, each its own canonical URL (since PR U; until then `/` was the BNSS's home and `/bnss/` was left out).
  
  New Acts and pages appear in it by themselves.
- **Google Search Console:** verified by the user, who submitted the sitemap; nothing to keep in the code.
- **Site name (since PR #66, 2026-12-12):** "Advocate" (`SITE_NAME` in `src/lib/site.mjs`), in every title and `og:site_name`. `/` carries schema.org `WebSite` with `name` and `alternateName` (`SITE_ALT_NAMES`: advocate.manzill.com, Advocate Manzill, and the first title नई–पुरानी धारा), Google's site-name markup. A new name shows in results only once Google recrawls `/`: Search Console → URL inspection → `https://advocate.manzill.com/` → Request indexing.
- **Every page has:** a canonical URL, `lang="hi"`, a title and a description. `404.html` is `noindex`.

## Crawlers (`public/robots.txt`)

- **Welcome since 2026-12-10** (the user's decision: the site is here to help people, and the AI सहायक runs on Gemini's free tier, which Google may learn from anyway): the major AI companies' training crawlers, GPTBot (OpenAI), ClaudeBot and anthropic-ai (Anthropic), Google-Extended (Gemini), Applebot-Extended (Apple) and meta-externalagent (Meta). Until then they were blocked.
- **Blocked:** the low-cost Chinese training crawlers, Bytespider (ByteDance), PanguBot (Huawei) and ChatGLM-Spider (Zhipu AI), each user-agent name checked in the crawler directories (Dark Visitors / Known Agents); and CCBot (Common Crawl), whose open dump every model maker trains on, the Chinese labs included. The majors reach the site through their own crawlers above; removing CCBot's line opens it too, if the user wants.
- **Open:** search engines (Googlebot, Bingbot), and the agents AI assistants use to search and fetch a page while answering a reader: OAI-SearchBot and ChatGPT-User, Claude-SearchBot and Claude-User, PerplexityBot. So assistants can still find the site, quote it and link to it.
- **robots.txt is a request.** The big AI companies' crawlers honour it; a scraper script need not.

## The MCP connector

An AI assistant can also read the site through its MCP connector ([MCP.md](MCP.md)), a Cloudflare Worker on workers.dev, while the site itself stays on GitHub Pages. It fits the crawler policy above:
- it serves a reader's assistant on demand, as Claude-User and ChatGPT-User do;
- one item per call, at most 20 search results, and a rate limit;
- its own host answers `robots.txt` with `Disallow: /`, so search engines don't index the endpoint.

## What isn't done, and why

- **Blocking scripts that ignore robots.txt.** GitHub Pages runs no code of ours and has no rate limits. It would need Cloudflare in front of the domain (Bot Fight Mode, its AI-crawler blocking, a rate-limit rule), which means moving manzill.com's nameservers to Cloudflare. Not chosen for now.
- **Detecting crawlers ourselves.** GitHub Pages gives no access logs, so nothing can watch requests. Two options were considered, and not chosen for now:
  - a monthly check that searches the web for distinctive sentences of our own change lines;
  - a trap page forbidden in robots.txt, with an analytics beacon.
- **A copyright notice.** None: the user doesn't want a footer notice.
