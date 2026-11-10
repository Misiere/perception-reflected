# Keeping the site public and the research private

The site is static: plain HTML, CSS and data files with no server code, no logins and no database connection. That is the safest kind of public site, and the plan is to keep it that way.

## The layout

| Piece | Who can reach it | How |
|---|---|---|
| PerceptionReflected (this folder) | Anyone | Static host (Cloudflare Pages or Netlify). Upload only `public/`, made by `./publish.sh`. |
| Research dashboard | Only you (and named colleagues) | Behind Cloudflare Access or Tailscale. It is not on the public internet; the login page itself is hidden. |
| Research database | Only the dashboard | Listens on `127.0.0.1` or a private network. No public port, and no route from the website. |

The public site never talks to the dashboard or the database. No page holds a URL, password or key for either one.

## Showing research results on the site

Export a snapshot instead of connecting live. This is how `models/data/twin.json` already works.

1. On your own machine, query the database and write a JSON or CSV file with only what you want public: aggregated, de-identified, no subject IDs, no dates of birth, no free text.
2. Put the file in `models/data/`, add it to `publish.sh`, run `./publish.sh`, and upload `public/`.

The site gets numbers, never a connection. If the site were defaced, the attacker would get a JSON file you already chose to publish.

## The live AI guide (`assets/ask.js`)

`ask.js` is the one piece that needs a server, because an AI key must never be in browser code. Use a small serverless function (Cloudflare Worker or Netlify Function) that holds the key as an environment secret. Limit it by size and rate, and give it no access to the research database. `publish.sh` stops if it finds anything that looks like a key or a database password in `public/`.

## Before you buy the .com

- Turn on 2-factor sign-in for the registrar, the host and GitHub, and turn on registrar lock.
- Upload only `public/`. Never upload `_build/`, `adaptive_digital_brain.zip`, `MODEL_UPGRADE_SPEC.md` or `.claude/`.
- `_headers` sets HTTPS-only and anti-framing headers on Netlify or Cloudflare Pages. Other hosts need the same values in their own settings.
- `publish.sh` sets the address (`SITE_URL`, default `https://perceptionreflected.pages.dev`), points share previews at the site's own image, and writes `sitemap.xml`. If you later buy a .com, run `SITE_URL=https://perceptionreflected.com ./publish.sh`.
- Run `python3 _build/site_test.py` after `./publish.sh`; upload only if it prints `site OK`.
