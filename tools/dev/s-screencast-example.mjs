import fs from 'node:fs/promises';
export default async ({ page, cdp, wait, inject }) => {
  await inject();
  await wait(1200);
  const frames = [];
  cdp.on('Page.screencastFrame', f => { frames.push({ t: f.metadata.timestamp, data: f.data }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  await page.evaluate(() => window.__INEFFA__.setMode('overdrive', { animate: true }));
  await wait(2400);
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 55, maxWidth: 800, everyNthFrame: 1 });
  await wait(1300);
  await cdp.send('Page.stopScreencast');
  const t0 = frames[0]?.t || 0;
  // keep ~every 50 ms
  let last = -1, i = 0;
  for (const f of frames) {
    const ms = Math.round((f.t - t0) * 1000);
    if (ms - last < 50) continue;
    last = ms;
    await fs.writeFile(`${process.env.OUT}/sc-${String(i++).padStart(2, '0')}-${ms}.jpg`, Buffer.from(f.data, 'base64'));
  }
  console.log('frames', frames.length, 'kept', i);
};
