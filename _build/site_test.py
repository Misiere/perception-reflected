"""Checks the built site in public/ before upload. Run: ./publish.sh && python3 _build/site_test.py
Stdlib only. Exits non-zero on any failure."""
import html, os, re, sys, xml.etree.ElementTree as ET

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public")
NAV = ["index.html", "perception.html", "illustrations.html", "models.html", "study.html", "writing.html", "contact.html"]
MODELS = ["models/blackbox.html", "models/blackbox-classic.html", "models/concourse.html", "models/kidneys.html"]
OPTIONAL = {"assets/ask.js"}  # live AI guide; pages fall back to built-in notes without it
fails = []

def read(rel):
    with open(os.path.join(ROOT, rel), encoding="utf-8", errors="ignore") as fh:
        return fh.read()

def check(ok, msg):
    if not ok:
        fails.append(msg)

# 1. nothing private was copied
for bad in ["_build", ".claude", "adaptive_digital_brain.zip", "MODEL_UPGRADE_SPEC.md", "SECURITY.md", "publish.sh"]:
    check(not os.path.exists(os.path.join(ROOT, bad)), f"private file published: {bad}")

# 2. every local link and image resolves, and every #anchor exists
for dp, _, fs in os.walk(ROOT):
    for f in fs:
        if not f.endswith((".html", ".js")) or f == "blackbox-classic.html":  # classic is a packed Scratch bundle
            continue
        p = os.path.join(dp, f); rel = os.path.relpath(p, ROOT); s = read(rel)
        check(not re.search(r"/Users/|~/Desktop|MANUAL-FIX", s), f"{rel}: local path or private note left in page")
        ids = set(re.findall(r'id="([^"]+)"', s))
        for u in re.findall(r'(?:href|src)="([^"]+)"', s):
            u = html.unescape(u)
            if re.match(r"(https?:|mailto:|data:|javascript:|blob:)", u) or "${" in u or "+" in u:
                continue
            path, _, frag = u.partition("#")
            if not path:
                check(not frag or frag in ids, f"{rel}: missing anchor #{frag}")
                continue
            target = os.path.normpath(os.path.join(ROOT, path.lstrip("/")) if path.startswith("/") else os.path.join(dp, path.split("?")[0]))
            if os.path.relpath(target, ROOT) not in OPTIONAL:
                check(os.path.exists(target), f"{rel}: broken link {u}")

# 3. every main page is complete and the reading order follows the nav
for i, page in enumerate(NAV):
    s = read(page)
    check(re.search(r"<title>[^<]+· PerceptionReflected</title>", s), f"{page}: missing title")
    check(re.search(r'<meta name="description" content="[^"]{20,}">', s), f"{page}: missing description")
    check(s.count('aria-current="page"') == 1 and f'href="{page}" aria-current="page"' in s, f"{page}: nav does not mark this page")
    check(all(f'href="{n}"' in s for n in NAV), f"{page}: nav missing a page")
    check("wixstatic" not in s, f"{page}: still points at Wix")
    check(re.search(rf'og:url" content="https://[^"]+/{re.escape(page)}"', s), f"{page}: no og:url")
    check(len(re.findall(r"<h1[ >]", s)) == 1, f"{page}: should have exactly one h1")
    for img in re.findall(r"<img [^>]*>", s):
        check("alt=" in img, f"{page}: image without alt text")
    if i > 0:
        check(re.search(rf'class="prev" href="{NAV[i-1]}"', s), f"{page}: Previous should go to {NAV[i-1]}")
    if i < len(NAV) - 1:
        check(re.search(rf'class="next" href="{NAV[i+1]}"', s), f"{page}: Next should go to {NAV[i+1]}")

# 4. every model page links back to the models list
for m in MODELS:
    check('href="../models.html"' in read(m), f"{m}: no way back to Models")

# 5. sitemap lists only real pages, and robots points at it
locs = [e.text for e in ET.fromstring(read("sitemap.xml")).iter("{http://www.sitemaps.org/schemas/sitemap/0.9}loc")]
check(len(locs) == len(NAV) + len(MODELS), "sitemap: wrong number of pages")
for u in locs:
    check(os.path.exists(os.path.join(ROOT, u.split("/", 3)[3])), f"sitemap: {u} does not exist")
check("Sitemap: https://" in read("robots.txt"), "robots.txt: no sitemap line")
check(os.path.exists(os.path.join(ROOT, "404.html")), "no 404 page")

for f in fails:
    print("FAIL", f)
print(f"{len(fails)} failures" if fails else "site OK")
sys.exit(1 if fails else 0)
