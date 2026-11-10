// Live guide: sends the question to /api/ask (a Cloudflare function holding the AI key).
// Returns null on any failure so pages fall back to their built-in notes.
window.askAI = async ({ question, context, page }) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const r = await fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question, context, page }), signal: controller.signal });
    return r.ok ? await r.json() : null;
  } catch { return null; }
  finally { clearTimeout(timeout); }
};
// Shared: append clickable sources under an answer element.
window.askSources = (el, r) => {
  const src = ((r && r.sources) || []).filter(s => /^https?:\/\//.test(s.url));
  if (!src.length) return;
  const p = document.createElement("small"); p.append("Sources: ");
  src.forEach((s, i) => { const a = document.createElement("a"); a.href = s.url; a.target = "_blank"; a.rel = "noopener"; a.textContent = `[${i + 1}] ${s.title}`; a.style.color = "#b9e3e6"; p.append(i ? " · " : "", a); });
  el.append(p);
};
