const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const publicRoot = path.resolve(__dirname, "../../public");
const {chromium} = require(process.env.BB_PLAYWRIGHT || "playwright");
(async () => {
  const browser = await chromium.launch({executablePath: process.env.BB_EDGE, headless:true, args:["--disable-gpu"]});
  try {
    for (const viewport of [{width:1280,height:900},{width:390,height:844}]) {
      const page = await browser.newPage({viewport,acceptDownloads:true});
      const errors = [];
      page.on("pageerror",e=>errors.push(e.message));
      const atlasFailures = [];
      page.on("requestfailed", req => {if (req.url().includes("jsdelivr.net")) atlasFailures.push(req.failure().errorText)});
      await page.route("http://127.0.0.1:8185/**", async route => {
        const pathname = new URL(route.request().url()).pathname;
        const file = path.join(publicRoot, pathname);
        const mime = {".html":"text/html", ".mjs":"text/javascript", ".js":"text/javascript", ".json":"application/json", ".css":"text/css"};
        if (!fs.existsSync(file)) return route.fulfill({status:404,body:"Missing local asset"});
        return route.fulfill({path:file,contentType:mime[path.extname(file)],headers:{"X-Frame-Options":"SAMEORIGIN","X-Content-Type-Options":"nosniff"}});
      });
      await page.goto("http://127.0.0.1:8185/models/blackbox.html",{waitUntil:"domcontentloaded"});
      await page.locator("#petBtn").click({timeout:10000});
      await page.locator("#pkOut").filter({hasText:/1\.696/}).waitFor();
      await page.locator("#pkW").selectOption("160,180");
      assert.match(await page.locator("#pkOut").textContent(),/2\.274/);
      await page.locator("#pkVascular").selectOption("legacy_parent_proxy");
      assert.match(await page.locator("#pkOut").textContent(),/2\.326/);
      await page.locator("#pkVascular").selectOption("total_plasma_proxy");
      await page.locator("#pkK1").fill("100");
      await page.locator("#pkK1").press("Tab");
      assert.match(await page.locator("#pkOut").textContent(),/range exceeded/);
      assert(await page.locator("#pkExport").isDisabled());
      await page.locator("#pkK1").fill("0.25");
      await page.locator("#pkK1").press("Tab");
      assert(await page.locator("#pkExport").isEnabled());
      const [download] = await Promise.all([page.waitForEvent("download"),page.locator("#pkExport").click()]);
      const record = JSON.parse(fs.readFileSync(await download.path(),"utf8"));
      assert.equal(record.target.rates.K1,0.25);
      assert.equal(record.selected_window_index,2);
      await page.locator("#pkPlay").click();
      await page.waitForFunction(() => +document.querySelector("#pkTime").value > 90);
      await page.locator("#pkPlay").click();
      await page.locator("#pkRegistry").click();
      const registry = page.frameLocator("#registryFrame");
      const evidence = registry.locator("#evidence-body");
      await evidence.locator("tr").first().waitFor();
      await registry.locator("#tracer").selectOption("ftp");
      await registry.locator("#query").fill("choroid");
      assert.match(await evidence.innerText(),/choroid/i);
      await evidence.locator("[data-expand]").first().click();
      await registry.locator("#tab-claims").click();
      await registry.locator("#claim-list h3").first().waitFor();
      await registry.locator("#tab-comparison").click();
      await registry.locator("#comparison-table").waitFor();
      await registry.locator("#tab-calibration").click();
      assert.match(await registry.locator("[aria-labelledby=tab-calibration]").innerText(),/CenTauR/i);
      await registry.locator("#tab-calibration").press("Escape");
      assert(await page.locator("#registry").isHidden());
      await page.locator("#pkRegistry").click();
      await page.getByRole("button",{name:"Close",exact:true}).click();
      assert(await page.locator("#registry").isHidden());
      await page.locator("#pkX").click();
      if (viewport.width === 1280) {
        await page.waitForFunction(() => !!window.__bb?.nv?.volumes?.length, null, {timeout:15000});
        await page.locator("#menuBtn").click();
        await page.getByRole("menuitem",{name:/^Tau-PET/}).first().hover();
        await page.getByRole("menuitem",{name:"Off-target evidence registry",exact:true}).click();
        assert(await page.locator("#registry").isVisible());
        await page.getByRole("button",{name:"Close",exact:true}).click();
      }
      assert.equal(errors.length,0,errors.join("\n"));
      console.log(viewport.width, "PASS", "viewer:", await page.locator("#loading").count() ? await page.locator("#loading").textContent() : "ready", atlasFailures);
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});


