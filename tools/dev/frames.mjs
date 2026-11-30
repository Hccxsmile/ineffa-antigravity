// Sample frames of web/opening.html in headless Edge.
// usage: node frames.mjs <repo> <outDir> <w> <h> <query> <times...>
import path from 'node:path';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const [repo, out, w, h, query, ...times] = process.argv.slice(2);
const require = createRequire(process.env.PLAYWRIGHT_CORE ? process.env.PLAYWRIGHT_CORE + '/package.json' : import.meta.url);
const { chromium } = require('playwright-core');
const browser = await chromium.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  args: ['--autoplay-policy=no-user-gesture-required', '--allow-file-access-from-files'],
});
const page = await browser.newPage({ viewport: { width: +w, height: +h } });
await fs.mkdir(out, { recursive: true });
const url = pathToFileURL(path.join(repo, 'web', 'opening.html')).href + '?autostart=0&' + query;
await page.goto(url);
if (query.includes('desk=1')) {
  await page.addStyleTag({ content: 'html{background:linear-gradient(135deg,#6b8fb5,#c9b9a5 45%,#2d4a3e) !important}' });
}
await page.waitForFunction(() => window.beginOpening, null, { timeout: 8000 });
const t0 = Date.now();
await page.evaluate(() => window.beginOpening());
const tag = query.replace(/[^a-z0-9]+/gi, '_');
for (const t of times.map(Number)) {
  const now = Date.now() - t0;
  if (t > now) await page.waitForTimeout(t - now);
  if (t >= 99999) break;
  if (String(t).endsWith('7')) await page.evaluate(() => window.revealOpening());
  await page.screenshot({ path: path.join(out, `op-${tag}-${w}x${h}-${String(t).padStart(5, '0')}.png`) });
}
const errs = await page.evaluate(() => ({ clip: window.__ineffaScene?.clipLoaded }));
console.log(JSON.stringify(errs));
await browser.close();
