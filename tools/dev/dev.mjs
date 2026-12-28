// Dev harness: isolated plain Antigravity + payload injected the same way the host does it.
// usage: node dev.mjs <repo> <outDir> <w> <h> <script.mjs>
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { setTimeout as wait } from 'node:timers/promises';

const [repo, outDir, w = '1600', h = '1000', script] = process.argv.slice(2);
const require = createRequire(process.env.PLAYWRIGHT_CORE ? process.env.PLAYWRIGHT_CORE + '/package.json' : import.meta.url);
const { chromium } = require('playwright-core');

export async function buildPayload(repo, { noAssets = false } = {}) {
  const web = f => fs.readFile(path.join(repo, 'web', f), 'utf8');
  const asset = async (file, type) => {
    if (noAssets && !file.includes('signature')) return null;
    try { return { type, data: (await fs.readFile(path.join(repo, 'assets', file))).toString('base64') }; } catch { return null; }
  };
  const boot = {
    revision: 'dev-' + Date.now().toString(36),
    css: await web('theme.css'), sceneCss: await web('scene.css'), overdriveCss: await web('overdrive.css'), sereneCss: await web('serene.css').catch(() => ''),
    assets: {
      wallpaper: await asset('ineffa-daily.jpg', 'image/jpeg'),
      splash: await asset('ineffa-splash.png', 'image/png'),
      clip: await asset('ineffa-awakening.mp4', 'video/mp4'),
      avatar: await asset('ineffa-icon.png', 'image/png'),
      thinking: await asset('ineffa-thinking.png', 'image/png'),
      search: await asset('ineffa-search.png', 'image/png'),
      signature: await asset('ineffa-signature.apng', 'image/png'),
      signatureStill: await asset('ineffa-signature.png', 'image/png'),
    },
  };
  const sources = (await Promise.all(['iris.js', 'birgitta.js', 'scene.js', 'overdrive.js', 'serene.js', 'settings.js', 'runtime.js'].map(f => web(f).catch(() => '')))).join('\n;\n');
  return `(async function () {\n${sources}\n;return await ineffaRuntime(${JSON.stringify(boot)});\n})()`;
}

const base = await fs.mkdtemp(path.join(os.tmpdir(), 'ineffa-dev-'));
const profile = path.join(base, 'profile');
await fs.mkdir(profile); await fs.mkdir(outDir, { recursive: true });
const exe = path.join(process.env.LOCALAPPDATA, 'Programs', 'antigravity', 'Antigravity.exe');
const child = spawn(exe, ['--remote-debugging-address=127.0.0.1', '--remote-debugging-port=0', `--user-data-dir=${profile}`], { windowsHide: true, stdio: 'ignore' });
const t0 = Date.now();
let port;
while (Date.now() - t0 < 40000 && !port) {
  try { port = (await fs.readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split(/\r?\n/)[0]; } catch { await wait(300); }
}
const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
let page;
while (Date.now() - t0 < 60000 && !page) {
  page = browser.contexts().flatMap(c => c.pages()).find(p => /^https?:\/\/127\.0\.0\.1:\d+\//.test(p.url()));
  if (!page) await wait(400);
}
await page.waitForSelector('.surface-composer', { timeout: 40000 }).catch(() => {});
const cdp = await page.context().newCDPSession(page);
await cdp.send('Emulation.setDeviceMetricsOverride', { width: +w, height: +h, deviceScaleFactor: 1, mobile: false });
await wait(1500);
await page.evaluate(() => {
  for (const d of document.querySelectorAll('[role=dialog]')) {
    let n = d; while (n && n !== document.body) { if (getComputedStyle(n).position === 'fixed') { n.style.setProperty('display', 'none', 'important'); break; } n = n.parentElement; }
  }
  for (const n of document.querySelectorAll('.animate-backdropFadeIn')) n.style.setProperty('display', 'none', 'important');
  document.getElementById('root').inert = false;
});
const inject = async opts => page.evaluate(await buildPayload(repo, opts));
const shot = async name => {
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  await fs.writeFile(path.join(outDir, `${name}-${w}x${h}.png`), Buffer.from(data, 'base64'));
};
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
page.on('pageerror', e => errors.push('pageerror ' + e.message));
try {
  const mod = await import(pathToFileURL(script).href);
  await mod.default({ page, cdp, shot, wait, inject, repo });
} catch (e) { console.log('script error', e); }
console.log('errors', JSON.stringify(errors.filter(e => /ineffa|Ineffa|runtime/i.test(e) || e.startsWith('pageerror')).slice(0, 10)));
await browser.close().catch(() => {});
child.kill();
process.exit(0);

