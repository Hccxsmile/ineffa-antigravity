export default async ({ page, wait, inject, shot }) => {
  console.log('status', JSON.stringify(await inject()));
  await wait(1000);
  const t1 = Date.now();
  await page.evaluate(() => window.__INEFFA__.setMode('overdrive', { animate: true }));
  for (const t of [150, 450, 800, 1080, 1450, 1700, 1950, 2400, 2950, 3200]) {
    const d = t - (Date.now() - t1); if (d > 0) await wait(d);
    await shot('od3-' + String(t).padStart(4, '0'));
  }
  await wait(1200);
  await shot('home-od-hud');
  const t0 = Date.now();
  await page.evaluate(() => window.__INEFFA__.setMode('serene', { animate: true }));
  for (const t of [250, 650, 1000, 1300, 1600, 1900]) {
    const d = t - (Date.now() - t0); if (d > 0) await wait(d);
    await shot('serene-' + String(t).padStart(4, '0'));
  }
  await wait(900);
  console.log('after', JSON.stringify(await page.evaluate(() => ({ mode: window.__INEFFA__.mode, overlay: !!document.getElementById('ineffa-replay') }))));
};
