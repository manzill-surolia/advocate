#!/bin/sh
# Deploys advocate1.manzill.com's permanent redirects (redirects/advocate1/_redirects) to the Cloudflare
# Pages project "advocate1-redirect", creating the project and attaching the custom domain the first
# time. Every page of advocate1 then answers 301 with the same page on advocate.manzill.com (GitHub Pages,
# where advocate1 was, can't send a 301). docs/GOING-LIVE.md, "advocate1's 301".
#
#   CLOUDFLARE_API_TOKEN=… sh scripts/deploy_advocate1_redirects.sh
#
# The token needs Account → Cloudflare Pages → Edit. In a Claude Code cloud session with Cloudflare
# connected, the proxy signs api.cloudflare.com itself: leave the variable unset. Direct upload, with no
# files but `_redirects`: redirects apply whatever the request, so the project needs no page of its own.
# The subdomain's CNAME is set at the DNS host (GoDaddy): advocate1 → advocate1-redirect.pages.dev.
set -eu

PROJECT=advocate1-redirect
DOMAIN=advocate1.manzill.com
RULES="$(dirname "$0")/../redirects/advocate1/_redirects"
API=https://api.cloudflare.com/client/v4
AUTH="Authorization: Bearer ${CLOUDFLARE_API_TOKEN:-proxy}"

json() { python3 -c "import json,sys; d=json.load(sys.stdin); $1"; }

ACCOUNT=${CLOUDFLARE_ACCOUNT_ID:-$(curl -sS --fail-with-body -H "$AUTH" "$API/accounts" | json 'print(d["result"][0]["id"])')}

# The project, once.
if ! curl -sS --fail-with-body -H "$AUTH" "$API/accounts/$ACCOUNT/pages/projects/$PROJECT" >/dev/null; then
  curl -sS --fail-with-body -H "$AUTH" -H 'Content-Type: application/json' -X POST "$API/accounts/$ACCOUNT/pages/projects" \
    --data "{\"name\":\"$PROJECT\",\"production_branch\":\"main\"}" | json 'print("created", d["result"]["subdomain"])'
fi

# A production deployment of the rules alone.
curl -sS --fail-with-body -H "$AUTH" -X POST "$API/accounts/$ACCOUNT/pages/projects/$PROJECT/deployments" \
  -F 'manifest={}' -F 'branch=main' -F "_redirects=@$RULES;filename=_redirects" |
  json 'r=d["result"]; print("deployed", r["id"], r["url"])'

# The custom domain, once (pending until the CNAME points here; Cloudflare then issues its certificate).
if ! curl -sS --fail-with-body -H "$AUTH" "$API/accounts/$ACCOUNT/pages/projects/$PROJECT/domains/$DOMAIN" >/dev/null; then
  curl -sS --fail-with-body -H "$AUTH" -H 'Content-Type: application/json' -X POST "$API/accounts/$ACCOUNT/pages/projects/$PROJECT/domains" \
    --data "{\"name\":\"$DOMAIN\"}" | json 'print("domain", d["result"]["name"], d["result"]["status"])'
fi
curl -sS --fail-with-body -H "$AUTH" "$API/accounts/$ACCOUNT/pages/projects/$PROJECT/domains/$DOMAIN" |
  json 'r=d["result"]; print("domain", r["name"], r["status"], (r.get("validation_data") or {}).get("status"), (r.get("verification_data") or {}).get("status"))'
