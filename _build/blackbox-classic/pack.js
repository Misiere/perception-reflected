const fs = require('fs');
const Packager = require('@turbowarp/packager');
(async () => {
  const [src, out] = process.argv.slice(2);
  const project = await Packager.loadProject(fs.readFileSync(src));
  const p = new Packager.Packager();
  p.project = project;
  p.options.app.windowTitle = 'Black Box (Scratch) · PerceptionReflected';
  p.options.appearance.background = '#000000';
  p.options.autoplay = true; p.options.highQualityPen = true; p.options.app.windowTitle = 'Black Box classic · PerceptionReflected'; p.options.loadingScreen = Object.assign(p.options.loadingScreen || {}, {text: 'Loading the brain…'});
  const r = await p.package();
  // add a way back to the site and the favicon (the packaged page has neither)
  let html = Buffer.from(r.data).toString('utf8');
  const link = (href, left, text) => `<a href="${href}" style="position:fixed;left:${left}px;bottom:8px;z-index:99;font:13px Raleway,system-ui,sans-serif;color:#aaa;text-decoration:none">${text}</a>`;
  const i = html.lastIndexOf('</body>');
  html = html.slice(0, i) + link('../models.html', 10, '← Models') + ' ' + link('blackbox.html', 84, '· high-end version') + html.slice(i);
  html = html.replace('<title>', '<link rel="icon" href="../assets/favicon.svg" type="image/svg+xml"><title>');
  fs.writeFileSync(out, html);
  console.log('wrote', out, html.length);
})().catch(e => { console.error(e); process.exit(1); });
