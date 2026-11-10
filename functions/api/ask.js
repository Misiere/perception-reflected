// Cloudflare Pages Function: POST /api/ask. Runs on Cloudflare's servers, never on your computer.
// Free: the model is Cloudflare Workers AI (daily free allowance; on the free plan it stops for the day, it never bills),
// and its research is a live search of Wikipedia and Europe PMC (peer-reviewed papers), both free and keyless.
const MODELS = ["@cf/meta/llama-3.3-70b-instruct-fp8-fast", "@cf/meta/llama-3.1-8b-instruct-fp8"];   // second one if the first is busy
const UA = { "User-Agent": "PerceptionReflected/1.0 (https://perceptionreflected.pages.dev)" };       // Wikipedia asks API users to identify themselves
const STOP = new Set("a an the of and or to in on at for with by from is are was were be been do does did how why what which who whom where when can could would should will this that these those it its about into than then there their they them i you your me my we our tell explain please mean means".split(" "));

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const clean = s => String(s || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const keywords = q => q.toLowerCase().match(/[a-z0-9'-]+/g)?.filter(w => w.length > 1 && !STOP.has(w)).slice(0, 8).join(" ") || q;
const get = (url, opts = {}) => fetch(url, { ...opts, headers: { ...UA, ...(opts.headers || {}) }, signal: AbortSignal.timeout(6000) }).then(r => r.ok ? r.json() : null).catch(() => null);

async function wikipedia(q) {
  const s = await get(`https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=2&srsearch=${encodeURIComponent(q)}`);
  const titles = (s?.query?.search || []).map(x => x.title);
  const pages = await Promise.all(titles.map(t => get(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(t.replace(/ /g, "_"))}`)));
  return pages.filter(p => p?.extract).map(p => ({ title: `Wikipedia: ${p.title}`, url: p.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(p.title)}`, text: p.extract.slice(0, 1400) }));
}
async function papers(q) {
  const s = await get(`https://www.ebi.ac.uk/europepmc/webservices/rest/search?format=json&resultType=core&pageSize=8&query=${encodeURIComponent(q)}`);
  return (s?.resultList?.result || []).filter(r => r.abstractText && r.title).slice(0, 3).map(r => {
    const journal = r.journalInfo?.journal?.title || r.bookOrReportDetails?.publisher || "preprint";
    return { title: `${clean(r.title)} (${journal}, ${r.pubYear})`, url: r.doi ? `https://doi.org/${r.doi}` : `https://europepmc.org/article/${r.source}/${r.id}`,
             text: clean(r.abstractText).slice(0, 1400) };
  });
}

const SYSTEM = `You are the guide on PerceptionReflected, a site of interactive science models for students and curious visitors: Black Box (a 3D brain atlas with tau spread and tau-PET) and Biochem City (a walkable city where each building is one science idea, plus a walkable nephron).
Answer questions about the brain, neuroscience, psychology, neurology, brain imaging, neurodegeneration, and the science the city covers.
You are given numbered sources found just now on Wikipedia and in peer-reviewed papers. Base the answer on them where they are relevant, cite them inline as [1], [2], and never invent a citation. If they do not answer the question, answer from general textbook knowledge and say the sources did not cover it.
Write plain text with no markdown (no #, *, or bullet symbols): 80 to 200 words in short paragraphs, clear to a first-year student. Say plainly when evidence is uncertain or mixed.
This is education, not medical advice: for personal symptoms or treatment, suggest seeing a clinician. If a question is unrelated to science, the mind or health, say briefly that you only cover those topics.`;

export async function onRequestPost({ request, env }) {
  if (!env.AI) return json({ error: "guide not configured" }, 503);
  const origin = request.headers.get("Origin");   // only this site's own pages may call it
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ error: "forbidden" }, 403);
  let body;
  try { body = await request.json(); } catch { return json({ error: "bad request" }, 400); }
  const question = String(body.question || "").trim();
  if (!question || question.length > 1000) return json({ error: "question must be 1 to 1000 characters" }, 400);
  const context = String(body.context || "").slice(0, 1500), page = String(body.page || "").slice(0, 100);

  const q = keywords(question);
  const [wikiSources, paperSources] = await Promise.all([wikipedia(q), papers(q)]);
  const sources = [...wikiSources, ...paperSources];
  const block = sources.map((s, i) => `[${i + 1}] ${s.title}\n${s.text}`).join("\n\n") || "(no sources found)";
  const messages = [{ role: "system", content: SYSTEM },
    { role: "user", content: `Sources:\n${block}\n\nPage: ${page}\nWhat the viewer sees now: ${context}\n\nQuestion: ${question}` }];
  for (const model of MODELS) {
    try {
      const r = await env.AI.run(model, { messages, max_tokens: 700, temperature: 0.3 });
      const text = String(r?.response || "").replace(/\*\*|^#+\s*/gm, "").trim();
      if (text) return json({ text, sources: sources.map(({ title, url }) => ({ title, url })), model: model.split("/").pop() });
    } catch { /* quota used up or model busy: try the next one, then fall back */ }
  }
  return json({ error: "guide unavailable (free daily allowance may be used up)" }, 503);
}
