// Docs screenshots with demo data only (no personal titles, names or conversations).
export default async ({ page, wait, inject, shot }) => {
  await inject();
  await wait(1000);
  const voice = await page.evaluate(() => {
    const b = document.querySelector('[data-testid="voice-start-button"]');
    return b ? [...b.querySelectorAll('*')].map(n => n.tagName + '.' + String(n.className?.baseVal ?? n.className).slice(0, 60) + ' bg=' + getComputedStyle(n).backgroundColor + ' fill=' + getComputedStyle(n).fill) : null;
  });
  console.log('voice', JSON.stringify(voice));
  const demo = () => page.evaluate(() => {
    const titles = ['重构登录流程', '修复 CI 缓存失效', '给工作台加夜间模式', '整理 README 截图', '优化首页加载速度',
      '迁移到新的构建脚本', '排查内存泄漏', '补充单元测试', '设计配置文件格式', '审查依赖升级'];
    const projects = { Google: 'ineffa-workshop', Ronova: 'birgitta-tv' };
    let i = 0;
    for (const row of document.querySelectorAll('[data-sidebar="sidebar"] a[href^="/c/"], .bg-sidebar a[href^="/c/"]')) {
      const label = row.parentElement?.querySelector('span.truncate');
      if (label) label.textContent = titles[i++ % titles.length];
      row.setAttribute('aria-label', label?.textContent || '');
    }
    for (const span of document.querySelectorAll('span, [data-project-label]')) {
      if (span.childElementCount === 0 && projects[span.textContent.trim()]) span.textContent = projects[span.textContent.trim()];
    }
    for (const n of document.querySelectorAll('[data-testid="breadcrumb-segment"]')) {
      if (projects[n.textContent.trim()]) n.textContent = projects[n.textContent.trim()];
    }
  });
  await demo();
  await wait(600);
  await shot('doc-home-serene');
  await page.evaluate(() => window.__INEFFA__.setMode('overdrive'));
  await wait(1200);
  await shot('doc-home-overdrive');
  await page.evaluate(() => window.__INEFFA__.setMode('serene'));
  await page.evaluate(() => [...document.querySelectorAll('a[href^="/c/"]')].pop()?.click());
  await wait(4000);
  await demo();
  await page.evaluate(() => {
    const view = document.querySelector('[data-testid="conversation-view"]');
    const quotable = view.querySelector('[data-quotable-root]') || view.querySelector('.mx-auto');
    const mdClass = view.querySelector('[data-markdown-root]')?.className || 'text-base leading-relaxed select-text flex flex-col';
    const last = [...document.querySelectorAll('nav[aria-label="Breadcrumb"] li')].pop();
    if (last) {
      const walker = document.createTreeWalker(last, NodeFilter.SHOW_TEXT);
      let n, first = true;
      while ((n = walker.nextNode())) { if (n.textContent.trim()) { n.textContent = first ? '给工作台加夜间模式' : ''; first = false; } }
    }
    const names = ['设计说明', '配色审查'];
    let k = 0;
    for (const a of document.querySelectorAll('[data-testid="overview-panel"] span, .animate-overview-panel span')) {
      if (/Review|Art/.test(a.textContent) && a.childElementCount === 0) a.textContent = names[k++ % 2];
    }
    const style = document.createElement('style');
    style.textContent = '[data-testid="autoscroll-viewport"] ~ *, [class*="loading-older"] { display:none !important }';
    document.head.append(style);
    for (const n of document.querySelectorAll('*')) if (n.childElementCount < 3 && /Loading older/.test(n.textContent) && n.getBoundingClientRect().height < 50) n.style.display = 'none';
    const code = `<pre class="language-ts"><code class="language-ts"><span class="token keyword">export</span> <span class="token keyword">function</span> <span class="token function">nightShift</span><span class="token punctuation">(</span>hour<span class="token operator">:</span> <span class="token builtin">number</span><span class="token punctuation">)</span><span class="token operator">:</span> Palette <span class="token punctuation">{</span>
  <span class="token comment">// 夜里调暗面板，保留冰蓝强调色</span>
  <span class="token keyword">const</span> dim <span class="token operator">=</span> hour <span class="token operator">&gt;=</span> <span class="token number">19</span> <span class="token operator">||</span> hour <span class="token operator">&lt;</span> <span class="token number">6</span><span class="token punctuation">;</span>
  <span class="token keyword">return</span> <span class="token punctuation">{</span> accent<span class="token operator">:</span> <span class="token string">'#9fd8f2'</span><span class="token punctuation">,</span> panel<span class="token operator">:</span> dim <span class="token operator">?</span> <span class="token string">'#0c1627'</span> <span class="token operator">:</span> <span class="token string">'#101c30'</span> <span class="token punctuation">}</span><span class="token punctuation">;</span>
<span class="token punctuation">}</span></code></pre>`;
    quotable.innerHTML = `
      <div class="flex flex-col gap-y-3" style="padding:28px 0 140px">
        <div class="flex justify-end"><div data-testid="user-message-bubble" class="rounded-2xl px-4 py-2.5 max-w-[80%] text-base">晚上写代码太亮了，帮我给工作台加一个按时间自动切换的夜间配色。</div></div>
        <div data-testid="agent-response"><h6 class="sr-only">智能体说</h6>
          <div class="px-2 py-1"><div data-markdown-root="" class="${mdClass}">
            <h3>夜间配色方案</h3>
            <p>好的。我会在 <code>theme/palette.ts</code> 里加一个按小时切换的函数：晚上 7 点到早上 6 点把面板调暗，<strong>强调色保持冰蓝</strong>，这样状态提示依然醒目。</p>
            ${code}
            <ul class="list-disc pl-6"><li>面板底色从 <code>#101c30</code> 降到 <code>#0c1627</code></li><li>强调色、链接和焦点环不变</li><li>切换带 400ms 渐变，不会闪屏</li></ul>
            <blockquote><p>要不要顺便把代码块的注释色也调柔一点？</p></blockquote>
          </div></div>
        </div>
      </div>`;
    view.querySelector('[data-testid="autoscroll-viewport"]').scrollTop = 0;
  });
  await wait(900);
  await shot('doc-chat-serene');
  await page.evaluate(() => window.__INEFFA__.setMode('overdrive'));
  await wait(1100);
  await shot('doc-chat-overdrive');
};
