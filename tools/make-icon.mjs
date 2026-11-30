// Regenerates src/app.ico from the iris mark in web/iris.js (dev tool; needs playwright-core and Edge).
//   node tools/make-icon.mjs
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(root, 'package.json'));
const { chromium } = require('playwright-core');
const edge = process.env.EDGE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const iris = await fs.readFile(path.join(root, 'web', 'iris.js'), 'utf8');

const browser = await chromium.launch({ executablePath: edge });
const sizes = [256, 64, 48, 32, 24, 16];
const pngs = [];
for (const size of sizes) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  const detail = size >= 48 ? 'full' : 'mini';
  await page.setContent(`<html><body style="margin:0;background:transparent">
    <div id="m" style="width:${size}px;height:${size}px;display:grid;place-items:center"></div>
    <script>${iris}; document.getElementById('m').innerHTML = ineffaIris('icon', { detail: '${detail}' });
      const s = document.querySelector('svg'); s.setAttribute('width', ${Math.round(size * .96)}); s.setAttribute('height', ${Math.round(size * .96)});</script>
    </body></html>`);
  pngs.push(await page.screenshot({ omitBackground: true }));
  await page.close();
}
await browser.close();

// ICO container with PNG-compressed entries.
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((size, i) => {
  const e = 6 + i * 16;
  header.writeUInt8(size >= 256 ? 0 : size, e);
  header.writeUInt8(size >= 256 ? 0 : size, e + 1);
  header.writeUInt8(0, e + 2); header.writeUInt8(0, e + 3);
  header.writeUInt16LE(1, e + 4); header.writeUInt16LE(32, e + 6);
  header.writeUInt32LE(pngs[i].length, e + 8); header.writeUInt32LE(offset, e + 12);
  offset += pngs[i].length;
});
await fs.writeFile(path.join(root, 'src', 'app.ico'), Buffer.concat([header, ...pngs]));
await fs.writeFile(path.join(root, 'docs', 'icon-256.png'), pngs[0]);
console.log('wrote src/app.ico');
