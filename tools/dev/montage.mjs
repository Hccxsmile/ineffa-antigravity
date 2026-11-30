// node montage.mjs <out.png> <cols> <img...>  — contact sheet with labels
import path from 'node:path';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const [out, cols, ...imgs] = process.argv.slice(2);
const require = createRequire(process.env.PLAYWRIGHT_CORE ? process.env.PLAYWRIGHT_CORE + '/package.json' : import.meta.url);
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', args: ['--allow-file-access-from-files'] });
const w = 800 * +cols;
const page = await browser.newPage({ viewport: { width: w, height: 600 } });
const cells = imgs.map(p => `<figure><img src="${pathToFileURL(p).href}"><figcaption>${path.basename(p).replace(/-1600x1000\.png$/, '')}</figcaption></figure>`).join('');
const html = `<html><body style="margin:0;background:#111;display:grid;grid-template-columns:repeat(${cols},800px)">${cells}
<style>figure{margin:0;position:relative}img{width:800px;display:block}figcaption{position:absolute;left:6px;top:4px;color:#ff0;font:bold 16px monospace;text-shadow:0 0 3px #000}</style></body></html>`;
const tmp = path.join(path.dirname(out), '_montage.html');
await fs.writeFile(tmp, html);
await page.goto(pathToFileURL(tmp).href);
await page.waitForTimeout(500);
await page.screenshot({ path: out, fullPage: true });
await browser.close();
