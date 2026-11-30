export default async ({ page, wait, inject, shot }) => {
  await inject();
  await page.evaluate(() => [...document.querySelectorAll('a[href^="/c/"]')].pop()?.click());
  await wait(4000);
  const h6 = await page.evaluate(() => [...document.querySelectorAll('[data-testid="agent-response"] > h6.sr-only')].map(n => n.textContent).slice(-2));
  console.log('h6', JSON.stringify(h6));
  // Simulate the native "working + thinking" structure on the latest response (visual check only).
  const setState = label => page.evaluate(label => {
    const view = document.querySelector('[data-testid="conversation-view"]');
    const resp = [...view.querySelectorAll('[data-testid="agent-response"]')].pop();
    resp.querySelector(':scope > h6.sr-only').textContent = label ? '智能体工作中' : '智能体已完成';
    resp.querySelector('#fake-status')?.remove();
    if (label) {
      const row = document.createElement('div');
      row.id = 'fake-status';
      row.style.cssText = 'display:flex;align-items:center;padding:4px 8px';
      row.innerHTML = '<span class="animate-shimmer-text"><span class="shimmer-text-mask"><span class="shimmer-text-content">' + label + '</span></span></span>';
      resp.append(row);
      const s = document.querySelector('[data-testid="autoscroll-viewport"]'); s.scrollTop = s.scrollHeight;
    }
  }, label);
  await setState('正在思考 4 秒');
  await wait(900);
  await shot('st-thinking');
  await setState('正在搜索 ineffa antigravity theme');
  await wait(900);
  await shot('st-search');
  await setState('');
  await page.evaluate(() => {
    const box = document.querySelector('[data-testid="agent-input-box"]') || document.querySelector('.surface-composer').parentElement;
    const card = document.createElement('div');
    card.dataset.testid = 'input-box-notification-card';
    card.id = 'fake-fail';
    card.innerHTML = '<span class="truncate">请求失败</span>';
    card.style.cssText = 'position:absolute;opacity:.01;pointer-events:none';
    box.append(card);
  });
  await wait(900);
  await shot('st-failed');
  console.log(JSON.stringify(await page.evaluate(() => ({ badge: document.getElementById('ineffa-badge')?.dataset.state, fault: !!document.getElementById('ineffa-fault') }))));
};
