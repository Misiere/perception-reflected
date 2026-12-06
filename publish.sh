#!/bin/sh
# Copies ONLY the public site into ./public, the folder you upload or point your host at.
# Anything not listed here (build scripts, zips, notes, .claude, data you haven't vetted) never leaves this Mac.
set -eu
cd "$(dirname "$0")"
rm -rf public && mkdir -p public/models/data public/assets
cp index.html perception.html illustrations.html models.html study.html writing.html contact.html 404.html robots.txt _headers public/
cp assets/style.css assets/favicon.svg public/assets/
cp -R assets/img public/assets/
for f in assets/ask.js; do
  [ -f "$f" ] && cp "$f" "public/$f" || echo "optional, not found (AI guide uses built-in notes): $f"
done
cp models/blackbox.html models/blackbox-classic.html models/blackbox-classic.sb3 public/models/
mkdir -p public/models/blackbox
cp models/blackbox/*.mjs models/blackbox/*.json models/blackbox/off-target.html public/models/blackbox/
cp models/data/twin.json public/models/data/
cp models/data/city.json public/models/data/
cp models/concourse.html public/models/
mkdir -p public/models/city && cp models/city/*.js models/city/*.css public/models/city/
mkdir -p public/models/cell-lab && cp models/cell-lab/*.js public/models/cell-lab/
mkdir -p public/models/vendor && cp models/vendor/three.module.js models/vendor/THREE-LICENSE.txt public/models/vendor/
mkdir -p public/models/nephron && cp models/nephron/*.js public/models/nephron/
cp models/kidneys.html public/models/
# The public address. Change this one line if you move to a custom .com later.
SITE_URL="${SITE_URL:-https://perceptionreflected.pages.dev}"
PAGES="index.html perception.html illustrations.html models.html study.html writing.html contact.html"
# share previews: use the site's own copy of the image (the Wix address stops working once Wix is gone), and give each page its address
for f in $PAGES 404.html; do
  sed -i.bak "s|https://static.wixstatic.com/media/10f367_d7f4e589b2b042e6b3bbe0c1cb94b85d~mv2.jpg|$SITE_URL/assets/img/10f367_d7f4e589b2b042e6b3bbe0c1cb94b85d.jpg|" "public/$f"
  [ "$f" = 404.html ] || sed -i.bak "s|<meta property=\"og:type\"|<meta property=\"og:url\" content=\"$SITE_URL/$f\"><link rel=\"canonical\" href=\"$SITE_URL/$f\"><meta property=\"og:type\"|" "public/$f"
  rm -f "public/$f.bak"
done
{ echo '<?xml version="1.0" encoding="UTF-8"?>'; echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
  for f in $PAGES models/blackbox.html models/blackbox-classic.html models/concourse.html models/kidneys.html; do echo "  <url><loc>$SITE_URL/$f</loc></url>"; done
  echo '</urlset>'; } > public/sitemap.xml
echo "Sitemap: $SITE_URL/sitemap.xml" >> public/robots.txt
# refuse to publish anything that looks like a credential or a database connection string
if grep -rIlE '(sk-[A-Za-z0-9]{20}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY|(postgres|postgresql|mysql|mongodb(\+srv)?)://[^ "]*:[^ "]*@)' public; then
  echo "STOP: possible secret in the files above. Nothing should be uploaded." >&2; exit 1
fi
echo "public/ is ready: $(find public -type f | wc -l | tr -d ' ') files"
