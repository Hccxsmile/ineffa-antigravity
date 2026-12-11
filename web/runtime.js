// The host evaluates web/manifest.json scripts and calls ineffaRuntime(boot) in one scope.
// window.__INEFFA__ exposes the host API.
//
// boot = { revision, css, sceneCss, overdriveCss, sereneCss, settings, assets: { name: { type, data } } }
async function ineffaRuntime(boot) {
  const KEY = '__INEFFA__';
  const ROUTES = /^\/(?:(?:c|s|customizations|settings|artifact|onboarding)(?:\/.*)?)?$/;
  const current = window[KEY];
  if (current?.revision === boot.revision && current.root === document.getElementById('root')) {
    return current.status();
  }

  const supportedPage = () => location.protocol === 'https:' && location.hostname === '127.0.0.1'
    && ROUTES.test(location.pathname);
  if (!supportedPage()) return { supported: false };

  // Wait for Antigravity's React root and its token set (the script may run at document start).
  const appReady = () => {
    const root = document.getElementById('root');
    return root?.childElementCount && document.documentElement.style.getPropertyValue('--onyx-frame') ? root : null;
  };
  const root = appReady() || await new Promise(resolve => {
    const observer = new MutationObserver(() => {
      const found = appReady();
      if (found) { observer.disconnect(); clearTimeout(timeout); resolve(found); }
    });
    const timeout = setTimeout(() => { observer.disconnect(); resolve(null); }, 45000);
    observer.observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
  });
  if (!root) return { supported: false, reason: 'app-not-found' };
  if (window[KEY]?.revision === boot.revision && window[KEY].root === root) return window[KEY].status();

  // ---------- assets as blob URLs ----------
  const urls = {};
  const releaseAssets = () => {
    for (const url of Object.values(urls)) URL.revokeObjectURL(url);
  };
  await Promise.all(Object.entries(boot.assets || {}).map(async ([name, asset]) => {
    if (!asset?.data) return;
    try {
      const blob = await (await fetch(`data:${asset.type};base64,${asset.data}`)).blob();
      urls[name] = URL.createObjectURL(blob);
    } catch {}
  }));
  if (window[KEY]?.revision === boot.revision && window[KEY].root === root) {
    releaseAssets();
    return window[KEY].status();
  }
  try { window[KEY]?.dispose(); } catch {}
  // Release assets retained by revisions that predate runtime-owned URL cleanup.
  if (window.__INEFFA_URLS__) {
    for (const url of Object.values(window.__INEFFA_URLS__.urls || {})) URL.revokeObjectURL(url);
    delete window.__INEFFA_URLS__;
  }
  boot.assets = null; // let the base64 strings go

  const html = document.documentElement;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(boot.css);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  html.dataset.ineffa = '1';

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const forcedColors = matchMedia('(forced-colors: active)');
  const disposers = [];
  const timers = new Set();
  const later = (ms, fn) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; };
  const cancel = id => { clearTimeout(id); timers.delete(id); };
  const on = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); disposers.push(() => target.removeEventListener(type, fn, opts)); };
  const el = (tag, props = {}, html = '') => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'dataset') Object.assign(node.dataset, v);
      else if (k in node && typeof v !== 'string') node[k] = v;
      else node.setAttribute(k, v);
    }
    if (html) node.innerHTML = html;
    return node;
  };
  // Rendered and not explicitly hidden. aria-hidden is ignored on purpose: native modals and menus
  // mark the whole app aria-hidden while open, and the theme should not flicker then.
  const visible = node => Boolean(node?.isConnected && node.getClientRects().length > 0 && !node.closest('[hidden]'));
  const setText = (node, text) => { if (node && node.textContent !== text) node.textContent = text; };
  const notifyHost = payload => { try { window.__ineffaHost?.(JSON.stringify(payload)); } catch {} };
  const settings = ineffaSettings({
    html, el, on, opening: boot.settings?.opening, notifyHost,
    onChange(key) {
      if (key === 'parallax') resetDepth();
      if (key === 'hud') { syncLockSpeed(); scheduleArc(); }
    },
  });

  // ---------- mode ----------
  const MODE_KEY = 'ineffa.mode';
  let mode = (() => { try { return localStorage.getItem(MODE_KEY) === 'overdrive' ? 'overdrive' : 'serene'; } catch { return 'serene'; } })();
  const applyModeAttr = () => {
    if (mode === 'overdrive') html.dataset.ineffaMode = 'overdrive';
    else delete html.dataset.ineffaMode;
  };
  applyModeAttr();

  const chrome = { serene: { color: '#080e1a', symbolColor: '#b4c4d8' }, overdrive: { color: '#0b0919', symbolColor: '#c9c0e8' } };
  const paintTitleBar = () => {
    try { Promise.resolve(window.electronNative?.setTitleBarOverlay?.(chrome[mode])).catch(() => {}); } catch {}
  };

  // ---------- backdrop ----------
  const backdrop = el('div', { id: 'ineffa-backdrop', 'aria-hidden': 'true' });
  const frame = el('div', { class: 'ia-frame' });
  const addArt = (cls, src) => {
    if (!src) return;
    const img = el('img', { class: `ia-art ${cls}`, alt: '', decoding: 'async', draggable: false });
    on(img, 'load', () => img.classList.add('is-ready'), { once: true });
    img.src = src;
    frame.append(img);
  };
  // Ambient layers: the same art, heavily blurred, so the panel's left side carries the scene's colour.
  addArt('ia-ambient ia-ambient-serene', urls.wallpaper);
  // Leaf bokeh (1.x look): the left edge of the same birthday art, magnified and softly blurred.
  if (urls.wallpaper) {
    const bokeh = el('div', { class: 'ia-bokeh' });
    bokeh.style.setProperty('--ia-wallpaper', `url("${urls.wallpaper}")`);
    frame.append(bokeh);
  }
  addArt('ia-ambient ia-ambient-overdrive', urls.splash);
  addArt('ia-art-serene', urls.wallpaper);
  addArt('ia-art-overdrive', urls.splash);
  frame.append(el('div', { class: 'ia-scrim' }), el('div', { class: 'ia-state-wash' }));
  // Drifting motes of light, echoing the glow in the birthday art.
  const motes = el('div', { class: 'ia-motes' });
  for (let i = 0; i < 14; i++) {
    const m = el('i');
    const x = 4 + Math.random() * 62, y = 12 + Math.random() * 80;
    m.style.cssText = `--x:${x.toFixed(1)}%;--y:${y.toFixed(1)}%;--s:${(2 + Math.random() * 3.2).toFixed(1)}px;`
      + `--d:${(9 + Math.random() * 10).toFixed(1)}s;--delay:${(-Math.random() * 18).toFixed(1)}s;--dx:${(Math.random() * 40 - 20).toFixed(0)}px`;
    motes.append(m);
  }
  frame.append(motes);
  // Optical HUD: blueprint grid, scanlines, a lock on her face, corner brackets, rulers and a readout.
  const ring = (r, dash, extra = '') => `<circle r="${r}" fill="none" stroke="currentColor" ${dash ? `stroke-dasharray="${dash}"` : ''} ${extra}/>`;
  const ticks = (n, r, long, every) => Array.from({ length: n }, (_, i) =>
    `<path d="M0 ${-r}v${i % every === 0 ? long : long / 2.5}" transform="rotate(${(360 / n) * i})"/>`).join('');
  frame.append(el('div', { class: 'ia-grid' }), el('div', { class: 'ia-scanlines' }));
  frame.append(el('div', { class: 'ia-lock' }, `
    <span class="ia-radar"></span>
    <span class="ia-track is-eye"></span><span class="ia-track is-joint"></span>
    <svg viewBox="-100 -100 200 200" stroke="currentColor" stroke-width="1.2" fill="none">
      <g class="ia-lock-a">${ring(92, '60 8 4 8', 'opacity=".7"')}<g opacity=".8">${ticks(48, 98, 7, 4)}</g></g>
      <g class="ia-lock-b">${ring(74, '22 6 2 16')}<g class="ia-gold" stroke="currentColor"><path d="M0-80v12M69 40l-10-6M-69 40l10-6"/></g></g>
      <path d="M-100 0h22M78 0h22M0-100v22M0 78v22" opacity=".9"/>
      <path d="M-60-60l10 10M60-60l-10 10M-60 60l10-10M60 60l-10-10" opacity=".5"/>
    </svg><span class="ia-lock-tag">LOCK // INEFFA</span>`));
  const lock = frame.querySelector('.ia-lock');
  const lockRings = lock.querySelectorAll('.ia-lock-a, .ia-lock-b');
  const energy = el('div', { class: 'ia-energy' }, `
    <svg class="ia-arc" xmlns="http://www.w3.org/2000/svg"><path/><path/></svg>`);
  for (let i = 0; i < 16; i++) {
    const pixel = el('i', { class: 'ia-pixel' });
    pixel.style.cssText = `--ia-x:${8 + Math.random() * 88}%;--ia-y:${8 + Math.random() * 84}%;`
      + `--ia-size:${2 + Math.random() * 8}px;--ia-time:${16 + Math.random() * 17}s;--ia-delay:${-Math.random() * 30}s`;
    energy.append(pixel);
  }
  for (let i = 0; i < 7; i++) {
    const orbit = el('i', { class: 'ia-orbit' });
    orbit.style.cssText = `--ia-delay:${-i * 3.1}s;--ia-time:${19 + i * 1.8}s;--ia-size:${i % 3 + 2}px`;
    energy.append(orbit);
  }
  frame.append(energy);
  const arc = energy.querySelector('.ia-arc');
  const arcPaths = [...arc.children];
  const readout = el('div', { class: 'ia-readout' }, `
    <div class="ia-head">OPTICAL CORE // INEFFA</div>
    <div class="ia-row"><span>形态</span><span data-k="mode"></span></div>
    <div class="ia-row"><span>工作区</span><span data-k="ws"></span></div>
    <div class="ia-row"><span>状态</span><span data-k="state"></span></div>
    <div class="ia-meter"></div>`);
  const hud = el('div', { class: 'ia-hud' },
    ['tl', 'tr', 'bl', 'br'].map(c => `<span class="ia-corner is-${c}"></span>`).join('')
    + '<span class="ia-ruler is-left"></span><span class="ia-ruler is-right"></span><span class="ia-notch"></span>');
  hud.append(readout);
  frame.append(hud);
  const seam = el('div', { id: 'ineffa-seam', 'aria-hidden': 'true' });
  html.append(seam);
  const stateText = { idle: 'STANDBY · 待命', working: 'WORKING · 工作中', thinking: 'COMPUTING · 演算中', search: 'SCANNING · 检索中', failed: 'FAULT · 已中断' };
  let workspaceName = '', ambienceState = 'idle';
  const syncLockSpeed = () => {
    const rate = { idle: 0, working: 1, thinking: 4.2, search: 1.8, failed: .2 }[ambienceState];
    for (const ring of lockRings) {
      for (const animation of ring.getAnimations()) {
        if (animation.animationName === 'ia-spin') animation.updatePlaybackRate(rate);
      }
    }
  };
  const nativeRowButton = act => {
    const box = root.querySelector('.agy-home [data-testid="agent-input-box"]') || root.querySelector('.agy-home');
    if (!box) return null;
    if (act === 'location') return box.querySelector('[data-testid="location-selector-trigger"]');
    if (act === 'project') return box.querySelector('[data-testid="project-selector-trigger"]');
    const project = box.querySelector('[data-testid="project-selector-trigger"]');
    return [...(project?.parentElement?.querySelectorAll(':scope > button') || [])]
      .find(b => b !== project && !b.dataset.testid) || null;
  };
  const syncReadout = state => {
    if (html.dataset.ineffaState !== state) {
      ambienceState = state;
      html.dataset.ineffaState = state;
      syncLockSpeed();
    }
    if (readout.dataset.state !== state) readout.dataset.state = state;
    setText(readout.querySelector('[data-k="mode"]'), mode === 'overdrive' ? '歼灭 OVERDRIVE' : '芳辰 SERENE');
    setText(readout.querySelector('[data-k="ws"]'), workspaceName || '—');
    setText(readout.querySelector('[data-k="state"]'), stateText[state] || stateText.idle);
    const busy = state === 'thinking' || state === 'search';
    if (busy !== html.hasAttribute('data-ineffa-busy')) html.toggleAttribute('data-ineffa-busy', busy);
    const tags = root.querySelector('#ineffa-home .ia-tags');
    html.toggleAttribute('data-ineffa-row-folded', Boolean(tags));
    const homeComposer = tags && root.querySelector('.agy-home .surface-composer');
    if (homeComposer) {
      const strip = tags.getBoundingClientRect(), box = homeComposer.getBoundingClientRect();
      const vars = { '--ia-row-x': strip.left - box.left, '--ia-row-y': strip.bottom - box.top - strip.height, '--ia-row-w': strip.width };
      for (const [k, v] of Object.entries(vars)) {
        const value = Math.round(v) + 'px';
        if (homeComposer.style.getPropertyValue(k) !== value) homeComposer.style.setProperty(k, value);
      }
    }
    if (tags) {
      const chip = act => tags.querySelector(`[data-act="${act}"]`);
      setText(chip('mode'), mode === 'overdrive' ? '歼灭模式' : '芳辰');
      for (const act of ['location', 'project', 'env']) {
        const native = nativeRowButton(act);
        const label = (native?.textContent || '').trim() || (act === 'project' ? workspaceName : '');
        setText(chip(act), label || (act === 'project' ? '选择项目' : ''));
        chip(act).hidden = !native && act !== 'project';
      }
      setText(chip('state'), (stateText[state] || stateText.idle).split(' · ')[1] || '待命');
      if (tags.dataset.mode !== mode) tags.dataset.mode = mode;
      if (tags.dataset.state !== state) tags.dataset.state = state;
    }
  };
  backdrop.append(frame);
  document.body.prepend(backdrop);

  let panel, panelObserver, frameBox;
  const syncFrame = () => {
    // Size only: a native modal marks the app aria-hidden, and the frame must not jump then.
    const next = [...root.querySelectorAll('[data-main-content-body]')]
      .find(node => { const r = node.getBoundingClientRect(); return r.width > 40 && r.height > 40; });
    if (next !== panel) {
      panelObserver?.disconnect();
      panel = next;
      if (panel) { panelObserver = new ResizeObserver(() => { syncFrame(); syncControls?.(); }); panelObserver.observe(panel); }
    }
    const r = panel?.getBoundingClientRect();
    const box = frameBox = r && r.width > 40 && r.height > 40
      ? { x: r.left, y: r.top, w: r.width, h: r.height }
      : { x: 0, y: 0, w: innerWidth, h: innerHeight };
    for (const [k, v] of Object.entries({ '--fx': box.x, '--fy': box.y, '--fw': box.w, '--fh': box.h })) {
      const value = Math.round(v) + 'px';
      if (frame.style.getPropertyValue(k) !== value) frame.style.setProperty(k, value);
    }
  };
  disposers.push(() => panelObserver?.disconnect());

  // ---------- depth and overdrive energy ----------
  const canMove = () => !reducedMotion.matches && !forcedColors.matches && !html.hasAttribute('data-ineffa-idle');
  const canMoveDepth = () => settings.values.parallax && canMove();
  let depthFrame = 0, depthTime = 0, depthX = 0, depthY = 0, targetX = 0, targetY = 0;
  const stepDepth = now => {
    depthFrame = 0;
    if (!canMoveDepth()) return;
    const blend = 1 - Math.exp(-Math.min(40, depthTime ? now - depthTime : 16) / 90);
    depthTime = now;
    depthX += (targetX - depthX) * blend;
    depthY += (targetY - depthY) * blend;
    const settled = Math.hypot(targetX - depthX, targetY - depthY) < .001;
    if (settled) { depthX = targetX; depthY = targetY; depthTime = 0; }
    frame.style.setProperty('--ia-depth-x', depthX.toFixed(3));
    frame.style.setProperty('--ia-depth-y', depthY.toFixed(3));
    if (!settled) depthFrame = requestAnimationFrame(stepDepth);
  };
  const setDepth = (x, y) => {
    targetX = x; targetY = y;
    if (canMoveDepth() && !depthFrame && (x !== depthX || y !== depthY)) depthFrame = requestAnimationFrame(stepDepth);
  };
  const resetDepth = () => {
    cancelAnimationFrame(depthFrame);
    depthFrame = depthTime = depthX = depthY = targetX = targetY = 0;
    frame.style.removeProperty('--ia-depth-x');
    frame.style.removeProperty('--ia-depth-y');
  };
  on(window, 'pointermove', ({ clientX, clientY, pointerType }) => {
    if (!canMoveDepth() || !frameBox || pointerType === 'touch') return;
    const x = (clientX - frameBox.x) / frameBox.w, y = (clientY - frameBox.y) / frameBox.h;
    if (x < 0 || x > 1 || y < 0 || y > 1) setDepth(0, 0);
    else setDepth(x * 2 - 1, y * 2 - 1);
  }, { passive: true });
  on(html, 'pointerleave', () => setDepth(0, 0), { passive: true });

  let arcTimer;
  const scheduleArc = () => {
    cancel(arcTimer);
    if (mode !== 'overdrive' || settings.values.hud === 'lite' || !canMove()) {
      delete arc.dataset.strike;
      return;
    }
    arcTimer = later(6000 + Math.random() * 4000, strikeArc);
  };
  const strikeArc = () => {
    if (!canMove() || mode !== 'overdrive' || settings.values.hud === 'lite' || !frameBox) return;
    const { w, h } = frameBox;
    const edge = Math.floor(Math.random() * 4);
    const side = edge >= 2;
    const length = side ? h : w;
    const span = Math.min(length * .36, 170 + Math.random() * 150);
    const start = 15 + Math.random() * Math.max(0, length - span - 30);
    const point = (along, depth) => side
      ? `${edge === 2 ? depth : w - depth} ${along}`
      : `${along} ${edge === 0 ? depth : h - depth}`;
    const path = Array.from({ length: 18 }, (_, i) => point(
      Math.round(start + i * span / 17), i === 0 || i === 17 ? 3 : Math.round(3 + Math.random() * 12),
    ));
    arcPaths[0].setAttribute('d', `M${path.join('L')}`);
    arcPaths[1].setAttribute('d', `M${path[8]}L${point(start + span * .57, 18)}L${point(start + span * .71, 10)}`);
    arc.dataset.strike = '';
    scheduleArc();
  };
  on(arc, 'animationend', () => delete arc.dataset.strike);
  disposers.push(() => cancelAnimationFrame(depthFrame));

  // ---------- voice ----------
  const greeting = () => {
    if (mode === 'overdrive') return '歼灭模式已启动。顽固的报错，请交给我处理。';
    const h = new Date().getHours();
    if (h < 6) return '夜深了。剩下的工序交给我，你也记得休息。';
    if (h < 11) return '早上好。工作台已经整理完毕，随时可以开始。';
    if (h < 14) return '午间运转平稳。需要我先梳理一下上下文吗？';
    if (h < 19) return '下午好。今天的任务，我们一项一项来。';
    return '晚上好。照明已经调柔，静候你的指令。';
  };
  const whispers = {
    serene: ['光学校准完毕，随时可以开始。', '工作区一切正常。', '有不确定的地方，我会先问你。', '需要我帮忙整理这段代码吗？', '休息一下也没关系，我会守着进度。'],
    overdrive: ['歼灭模式待命中。', '报错已锁定，准备清除。', '火力全开——不过会先跑测试。'],
  };
  const companionLines = [
    ['love', '薇尔琪塔：收到轻拍，好感度 +1'],
    ['search', '薇尔琪塔：正在扫描工作区……'],
    ['sleepy', '薇尔琪塔：低功耗待机，有事叫醒我'],
    ['fierce', '薇尔琪塔：发现 Bug？交给我们！'],
    ['smile', '薇尔琪塔：一切正常 ■‿■'],
  ];

  // ---------- activity (native status labels) ----------
  const conversationSel = '[data-testid="conversation-view"]';
  const WORKING = /^(?:Agent working|助手正在工作|智能体(?:正在)?工作中?)/;
  const SEARCH = /^(?:Searching|Looking up|Querying|Reading page)\b|^(?:正在(?:检索|搜索|查询)|(?:检索|搜索|查询)中)/i;
  const THINKING = /^(?:Thinking(?: for \d+\s*s)?|思考中|正在思考(?:\s*\d+\s*秒)?)[.。…]*$/i;
  const FAILED = /^(?:Agent terminated due to error|Request failed|Agent encountered an internal error|代理因错误终止|智能体因错误而终止|请求失败|生成失败)$/i;
  const conversationOf = box => box?.closest(conversationSel)
    || box?.closest('[data-pane-id]')?.querySelector(conversationSel);
  const responseSel = '[data-testid="agent-response"]';
  const readActivity = (composer, view = conversationOf(composer)) => {
    const pane = composer?.closest('[data-pane-id]') || view || root;
    const response = view && [...view.querySelectorAll(responseSel)]
      .findLast(node => node.closest(conversationSel) === view && visible(node));
    const working = WORKING.test(response?.querySelector(':scope > h6.sr-only')?.textContent.trim() || '');
    if (working) {
      const labels = [...response.querySelectorAll('.animate-shimmer-text .shimmer-text-content')].filter(visible);
      const search = labels.findLast(n => SEARCH.test(n.textContent.trim()));
      if (search) return { state: 'search', anchor: search.closest('.animate-shimmer-text'), response };
      const thinking = labels.findLast(n => THINKING.test(n.textContent.trim()));
      if (thinking) return { state: 'thinking', anchor: thinking.closest('.animate-shimmer-text'), response };
      return { state: 'working', response };
    }
    const notices = pane.querySelectorAll('[data-testid="input-box-notification-card"]');
    for (const notice of notices) {
      if (visible(notice) && [...notice.querySelectorAll('span.truncate')].some(t => FAILED.test(t.textContent.trim()))) {
        return { state: 'failed', response };
      }
    }
    const side = pane.querySelector('[data-testid="side-question-followup-thinking"]');
    if (visible(side) && THINKING.test(side.textContent.trim())) return { state: 'thinking', anchor: side, response };
    return { state: 'idle', response };
  };

  // ---------- materialise streaming blocks ----------
  const markdownSel = '[data-markdown-root]';
  const blockSel = `${responseSel}, ${markdownSel}, ${markdownSel} :is(p,h1,h2,h3,h4,h5,h6,ul,ol,li,blockquote,table,hr), pre`;
  const seenBlocks = new WeakSet(), pendingBlocks = new Set(), materialising = new Map();
  let materialFrame = 0, streamView, streamPath, streamReady = false;
  const finishBlock = node => {
    const effect = materialising.get(node);
    if (!effect) return;
    cancel(effect.timer);
    node.classList.remove('ia-materialising', 'ia-cipher');
    if (effect.cipher) node.style.removeProperty('--ia-cipher-image');
    materialising.delete(node);
  };
  const stopMaterialising = () => {
    cancelAnimationFrame(materialFrame);
    materialFrame = 0;
    pendingBlocks.clear();
    for (const node of materialising.keys()) finishBlock(node);
  };
  const seedStream = view => {
    for (const node of view?.querySelectorAll(blockSel) || []) seenBlocks.add(node);
    streamReady = Boolean(view?.querySelector(`${responseSel}, [data-testid="user-message-bubble"]`));
  };
  const syncStreamView = () => {
    const view = conversationOf(composer) || (!composer && root.querySelector(conversationSel)) || undefined;
    const path = location.pathname;
    if (view !== streamView || path !== streamPath) {
      stopMaterialising();
      streamView = view;
      streamPath = path;
      seedStream(view);
    }
    return view;
  };
  const makeCipher = pre => {
    const code = pre.querySelector('code') || pre;
    const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
    let sample = '', child;
    while (sample.length < 520 && (child = walker.nextNode())) sample += child.data.slice(0, 520 - sample.length);
    if (!sample.trim()) return null;
    const style = getComputedStyle(code), preStyle = getComputedStyle(pre);
    const fontSize = parseFloat(style.fontSize);
    const line = parseFloat(style.lineHeight) || fontSize * 1.45;
    const lines = sample.split('\n', 5).map(row => Array.from(row.replaceAll('\t', '    ').slice(0, 88)));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.min(900, pre.clientWidth));
    canvas.height = Math.ceil(line * lines.length + 4);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    ctx.fillStyle = '#b7e9ff';
    ctx.textBaseline = 'top';
    const x = parseFloat(preStyle.paddingLeft), y = parseFloat(preStyle.paddingTop);
    const glyphs = '0123456789ABCDEF+=·░';
    return progress => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = 1 - .65 * progress ** 4;
      lines.forEach((row, i) => {
        const decoded = progress * row.length;
        const text = row.map((c, j) => j < decoded || /\s/.test(c) ? c : glyphs[Math.random() * glyphs.length | 0]).join('');
        ctx.fillText(text, 0, i * line);
      });
      pre.style.setProperty('--ia-cipher-image', `url("${canvas.toDataURL()}") ${x}px ${y}px no-repeat`);
    };
  };
  const animateBlocks = now => {
    materialFrame = 0;
    const view = syncStreamView();
    if (view && pendingBlocks.size) {
      if (!streamReady) seedStream(view);
      const { response } = canMove() ? readActivity(composer, view) : {};
      const fresh = new Set();
      for (const node of pendingBlocks) {
        if (!node.isConnected || node.closest(conversationSel) !== view || seenBlocks.has(node)) continue;
        if (!node.matches(blockSel)) continue;
        seenBlocks.add(node);
        if (response && node.closest(responseSel) === response && visible(node)) fresh.add(node);
      }
      pendingBlocks.clear();

      for (const node of fresh) {
        let ancestor = node.parentElement?.closest(blockSel);
        while (ancestor && !fresh.has(ancestor)) ancestor = ancestor.parentElement?.closest(blockSel);
        const reveal = !ancestor && !node.parentElement?.closest('.ia-materialising');
        const cipher = node.matches('pre') ? makeCipher(node) : null;
        if (!reveal && !cipher) continue;
        if (reveal) node.classList.add('ia-materialising');
        if (cipher) node.classList.add('ia-cipher');
        materialising.set(node, { cipher, start: now, drawn: -Infinity, timer: later(280, () => finishBlock(node)) });
      }
    } else pendingBlocks.clear();

    let drawing = false;
    for (const [node, effect] of materialising) {
      if (!node.isConnected || !canMove()) { finishBlock(node); continue; }
      if (!effect.cipher || now - effect.start > 260) continue;
      if (now - effect.drawn >= 32) {
        effect.cipher(Math.min(1, (now - effect.start) / 230));
        effect.drawn = now;
      }
      drawing = true;
    }
    if (drawing) materialFrame = requestAnimationFrame(animateBlocks);
  };
  const queueBlocks = records => {
    for (const record of records) {
      if (record.type !== 'childList') continue;
      for (const node of record.addedNodes) {
        if (node.nodeType !== 1 || !node.closest(conversationSel)) continue;
        if (node.matches(blockSel)) pendingBlocks.add(node);
        if (node.firstElementChild && !node.closest('pre')) {
          for (const child of node.querySelectorAll(blockSel)) pendingBlocks.add(child);
        }
      }
    }
    if (pendingBlocks.size && !materialFrame) materialFrame = requestAnimationFrame(animateBlocks);
  };
  disposers.push(stopMaterialising);

  // ---------- home ----------
  const sleepAfter = 5 * 60 * 1000;
  let home, robot, homeState = 'idle';
  let companionFace = '', companionTimer, voiceLine = '', companionIndex = 0;
  let lastInput = performance.now(), lastPointer = -Infinity, sleeping = false, sleepTimer;
  let glanceTimer, gazeTimer, reactionTimer, reacting = false;
  let eyeFrame = 0, px = 0, py = 0;
  const busyStates = new Set(['working', 'thinking', 'search']);
  const clearGaze = () => {
    cancel(gazeTimer);
    gazeTimer = undefined;
    robot?.style.removeProperty('--ia-eye-x');
    robot?.style.removeProperty('--ia-eye-y');
  };
  const canGlance = () => robot && homeState === 'idle' && !sleeping && !companionFace && !reacting && canMove();
  const syncGlance = () => {
    if (!canGlance()) {
      cancel(glanceTimer);
      glanceTimer = undefined;
      if (gazeTimer !== undefined || !canMove()) clearGaze();
    } else if (glanceTimer === undefined) {
      glanceTimer = later(8000 + Math.random() * 6000, () => {
        glanceTimer = undefined;
        if (canGlance() && performance.now() - lastPointer >= 1600) {
          robot.style.setProperty('--ia-eye-x', Math.random() < .5 ? '-3.4px' : '3.4px');
          robot.style.setProperty('--ia-eye-y', '-0.6px');
          gazeTimer = later(720, clearGaze);
        }
        syncGlance();
      });
    }
  };
  // Blink on a timer: a 200 ms animation now and then instead of an always-running SVG animation.
  const scheduleBlink = () => later(3500 + Math.random() * 3500, () => {
    if (robot?.isConnected && canMove() && !sleeping) {
      const target = robot;
      target.dataset.blink = '';
      later(220, () => delete target.dataset.blink);
    }
    scheduleBlink();
  });
  scheduleBlink();
  const syncSleep = () => {
    const remaining = sleepAfter - (performance.now() - lastInput);
    sleeping = remaining <= 0;
    if (robot && !sleeping && sleepTimer === undefined) {
      sleepTimer = later(remaining, () => { sleepTimer = undefined; schedule(); });
    }
  };
  const hop = () => {
    if (!canMove()) return;
    delete robot.dataset.hop;
    void robot.offsetWidth;
    robot.dataset.hop = '';
  };
  const companionExpression = state => {
    if (state === 'thinking') return 'thinking';
    if (state === 'search') return 'search';
    if (state === 'failed') return 'failed';
    if (companionFace) return companionFace;
    if (state === 'idle' && reacting) return 'love';
    if (state === 'idle' && sleeping) return 'sleepy';
    return mode === 'overdrive' ? 'fierce' : 'smile';
  };
  const clearHome = () => {
    clearGaze();
    cancel(glanceTimer); cancel(sleepTimer); cancel(reactionTimer); cancel(companionTimer);
    glanceTimer = sleepTimer = reactionTimer = undefined;
    cancelAnimationFrame(eyeFrame);
    eyeFrame = 0;
    reacting = false;
    companionFace = voiceLine = '';
    home?.remove();
    home = robot = undefined;
  };
  disposers.push(clearHome);
  const syncHome = (state, completed) => {
    const greetingEl = html.dataset.ineffaRoute === 'home' && root.querySelector('[data-testid="home-greeting"]');
    if (home && home.parentElement !== greetingEl) clearHome();
    if (!greetingEl) return;
    if (!home) {
      home = el('div', { id: 'ineffa-home' }, `
        <button type="button" class="ia-companion" aria-label="和薇尔琪塔打招呼">
          <svg class="ia-reticle" viewBox="-90 -90 180 180" fill="none" stroke="currentColor" stroke-width=".9" aria-hidden="true">
            <g class="ia-ret-a"><circle r="78" opacity=".4"/>${Array.from({ length: 36 }, (_, i) =>
              `<path d="M0-78v${i % 3 ? 3 : 7}" transform="rotate(${i * 10})"/>`).join('')}<circle r="72" stroke-dasharray="47 9 2 56"/>
              <path class="ia-gold" d="M-7-84h7v4M84-7v7h-4M7 84h-7v-4M-84 7v-7h4"/></g>
            <g class="ia-ret-b"><circle r="62" stroke-dasharray="28 4 3 10" opacity=".7"/>
              <g class="ia-gold" fill="currentColor" stroke="none"><circle cy="-62" r="2"/><circle cx="53.7" cy="31" r="2"/><circle cx="-53.7" cy="31" r="2"/></g></g>
          </svg>
          <span class="ineffa-birgitta" data-expression="smile" aria-hidden="true">${ineffaBirgitta('home')}</span>
        </button>
        <h1></h1>
        <p class="ia-sub" aria-live="polite"></p>
        <div class="ia-tags"><button type="button" data-act="mode" title="切换芳辰 / 歼灭"></button><button type="button" data-act="location" class="is-menu" title="运行位置"></button><button type="button" data-act="project" class="is-menu" title="选择项目"></button><button type="button" data-act="env" class="is-menu" title="选择环境"></button><span role="status" data-act="state"></span></div>`);
      // Location / project / environment chips stand in for the composer's own row (folded away on
      // the home page) and simply open Antigravity's native menus.
      for (const act of ['location', 'project', 'env']) {
        home.querySelector(`[data-act="${act}"]`).addEventListener('click', () => nativeRowButton(act)?.click());
      }
      home.querySelector('[data-act="mode"]').addEventListener('click', event => {
        setMode(mode === 'overdrive' ? 'serene' : 'overdrive', { animate: true, event });
      });
      const button = home.querySelector('.ia-companion');
      robot = home.querySelector('.ineffa-birgitta');
      button.addEventListener('mousedown', e => e.preventDefault());
      button.addEventListener('click', () => {
        const [face, line] = companionLines[companionIndex++ % companionLines.length];
        companionFace = face;
        voiceLine = line;
        reacting = false;
        cancel(reactionTimer);
        hop();
        cancel(companionTimer);
        companionTimer = later(3400, () => { companionFace = ''; voiceLine = ''; schedule(); });
        schedule();
      });
      robot.addEventListener('animationend', event => {
        if (event.animationName === 'ia-hop') delete robot.dataset.hop;
      });
      greetingEl.append(home);
    }
    homeState = state;
    syncSleep();
    if (completed && !companionFace) {
      reacting = true;
      hop();
      cancel(reactionTimer);
      reactionTimer = later(1500, () => { reacting = false; schedule(); });
    }
    syncGlance();
    setText(home.querySelector('h1'), mode === 'overdrive' ? '歼灭模式 · 待命' : '伊涅芙已就位');
    const sub = home.querySelector('.ia-sub');
    setText(sub, voiceLine || greeting());
    sub.toggleAttribute('data-voice', Boolean(voiceLine));
    const expr = companionExpression(state);
    if (robot.dataset.expression !== expr) robot.dataset.expression = expr;
  };

  const noteInput = () => {
    lastInput = performance.now();
    if (sleeping && robot) {
      sleeping = false;
      schedule();
    }
  };
  on(window, 'pointerdown', noteInput, { passive: true, capture: true });
  on(window, 'keydown', noteInput, true);
  on(window, 'pointermove', event => {
    noteInput();
    lastPointer = lastInput;
    if (!robot || !canMove() || event.pointerType === 'touch') return;
    cancel(gazeTimer);
    gazeTimer = undefined;
    px = event.clientX; py = event.clientY;
    if (eyeFrame) return;
    eyeFrame = requestAnimationFrame(() => {
      eyeFrame = 0;
      if (!robot || !canMove()) return;
      const r = robot.getBoundingClientRect();
      const dx = px - (r.left + r.width / 2), dy = py - (r.top + r.height / 2);
      const len = Math.max(180, Math.hypot(dx, dy));
      robot.style.setProperty('--ia-eye-x', (dx / len * 3.4).toFixed(2) + 'px');
      robot.style.setProperty('--ia-eye-y', (dy / len * 2.4).toFixed(2) + 'px');
    });
  }, { passive: true });

  // ---------- composer feedback: typing glow, send flash, badge ping ----------
  const pulseTimers = new Map();
  const pulse = (node, flag, ms) => {
    const timers = pulseTimers.get(node) || {};
    cancel(timers[flag]);
    if (flag === 'ineffaLaunch') {
      delete node.dataset[flag]; void node.offsetWidth; // restart the flash
      if (node !== html) pulse(html, 'ineffaPulse', 660); // and sweep the top seam
    }
    node.dataset[flag] = '';
    timers[flag] = later(ms, () => {
      delete node.dataset[flag];
      delete timers[flag];
      if (!Object.keys(timers).length) pulseTimers.delete(node);
    });
    pulseTimers.set(node, timers);
  };
  const composerOf = target => target?.closest?.('.surface-composer');
  const sendSelector = '[data-testid="send-button"], button[aria-label="Send"], button[aria-label="Send message"], button[aria-label="发送"]';
  const disabledSend = ':disabled, [aria-disabled="true"]';
  on(root, 'input', event => {
    const box = composerOf(event.target);
    if (box && event.target.closest('[contenteditable="true"]')) pulse(box, 'ineffaTyping', 320);
  }, true);
  on(root, 'keydown', event => {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing || event.defaultPrevented) return;
    const editor = event.target.closest?.('[contenteditable="true"][role="combobox"]');
    const box = composerOf(editor);
    if (!box || editor.getAttribute('aria-expanded') === 'true') return;
    const send = box.querySelector(sendSelector);
    if (send ? !send.closest(disabledSend) : editor.textContent.trim()) pulse(box, 'ineffaLaunch', 520);
  }, true);
  on(root, 'click', event => {
    const send = event.target.closest?.(sendSelector);
    const box = composerOf(send);
    if (box && !send.closest(disabledSend)) pulse(box, 'ineffaLaunch', 520);
  }, true);

  // ---------- composer badge, stickers and fault notice ----------
  let composer, sticker, whisperIndex = 0, whisperTimer;
  const badgeText = { idle: '待命', working: '工作中', thinking: '演算中', search: '检索中', failed: '已中断' };
  const mountBadge = box => {
    if (box.querySelector(':scope > #ineffa-badge')) return;
    const badge = el('button', { id: 'ineffa-badge', type: 'button', 'aria-label': '伊涅芙状态' });
    badge.innerHTML = (urls.avatar ? `<img class="ia-avatar" alt="" src="${urls.avatar}">` : ineffaIris('badge', { detail: 'mini' }))
      + `<span class="ineffa-birgitta ia-badge-robot" data-expression="failed" aria-hidden="true">${ineffaBirgitta('badge-fault', { compact: true })}</span>`
      + '<span class="ia-label">伊涅芙</span><span class="ia-dot" aria-hidden="true"></span>';
    const whisper = el('div', { id: 'ineffa-whisper', role: 'status' });
    badge.addEventListener('mousedown', e => e.preventDefault());
    badge.addEventListener('click', () => {
      const pool = whispers[mode];
      whisper.textContent = pool[whisperIndex++ % pool.length];
      whisper.dataset.visible = '';
      cancel(whisperTimer);
      whisperTimer = later(3200, () => delete whisper.dataset.visible);
      pulse(box, 'ineffaPing', 680);
    });
    box.append(whisper, badge);
  };
  const clearComposer = box => {
    sticker?.remove();
    sticker = undefined;
    if (!box) return;
    box.querySelector(':scope > #ineffa-badge')?.remove();
    box.querySelector(':scope > #ineffa-whisper')?.remove();
    box.querySelector('#ineffa-fault')?.remove();
    for (const key of ['ineffaActivity', 'ineffaTyping', 'ineffaLaunch', 'ineffaPing']) delete box.dataset[key];
  };
  const syncActivity = ({ state, anchor }) => {
    // Sticker beside the native "Thinking" / "Searching" label.
    const stickerUrl = state === 'search' ? urls.search : state === 'thinking' ? urls.thinking : '';
    if (anchor && stickerUrl) {
      if (sticker?.dataset.state !== state) {
        sticker?.remove();
        sticker = el('img', { class: 'ineffa-sticker', alt: '', 'aria-hidden': 'true', dataset: { state } });
        sticker.src = stickerUrl;
      }
      if (anchor.nextElementSibling !== sticker) anchor.after(sticker);
    } else if (sticker) {
      sticker.remove();
      sticker = undefined;
    }
    if (composer) {
      const flag = state === 'thinking' || state === 'search' || state === 'failed' ? state : '';
      if ((composer.dataset.ineffaActivity || '') !== flag) {
        if (flag) composer.dataset.ineffaActivity = flag; else delete composer.dataset.ineffaActivity;
      }
      const badge = composer.querySelector(':scope > #ineffa-badge');
      if (badge) {
        if (badge.dataset.state !== state) badge.dataset.state = state;
        setText(badge.querySelector('.ia-label'), `伊涅芙 · ${badgeText[state] || badgeText.idle}`);
      }
      const card = composer.querySelector('.surface-composer-card') || composer;
      let fault = composer.querySelector('#ineffa-fault');
      if (state === 'failed' && !fault) {
        fault = el('div', { id: 'ineffa-fault', role: 'status' },
          '<img alt=""><div><strong>这次请求中断了</strong><small>可以直接重试，或者调整一下指令再交给我。</small></div>');
        const img = fault.querySelector('img');
        if (urls.thinking) img.src = urls.thinking; else img.hidden = true;
        card.prepend(fault);
      } else if (state !== 'failed') {
        fault?.remove();
      }
    }
  };

  // ---------- sidebar: highlight the project chosen in the composer ----------
  let activeProject;
  const syncProject = () => {
    const trigger = (composer?.closest('[data-testid="agent-input-box"]') || root)
      .querySelector('[data-testid="project-selector-trigger"]');
    const name = ((trigger?.querySelector(':scope > span.truncate') || trigger)?.textContent || '').trim();
    workspaceName = name || root.querySelector('[data-testid="breadcrumb-segment"]')?.textContent.trim() || '';
    const rows = name ? [...root.querySelectorAll('[data-testid="project-header"][data-project-label]')]
      .filter(row => row.dataset.projectLabel === name) : [];
    const row = rows.length === 1 ? rows[0] : undefined;
    if (row !== activeProject) {
      activeProject?.removeAttribute('data-ineffa-active-project');
      row?.setAttribute('data-ineffa-active-project', '');
      activeProject = row;
    }
  };

  // ---------- workbench details ----------
  const stepSel = '[data-testid="step-plan"], [data-testid="changed-files-card-header"], [data-testid="agent-step"], [data-testid="tool-call"], .agy-card, .artifact-card';
  const workedLabel = /^(?:Worked for\s+\d|(?:已工作|工作了|工作耗时|耗时)\s*[:：]?\s*\d)/i;
  const updateMarks = (previous, next, attr) => {
    for (const node of previous) if (!next.has(node)) node.removeAttribute(attr);
    for (const node of next) if (!node.hasAttribute(attr)) node.setAttribute(attr, '');
    return next;
  };

  let decoratedResponse, readingSurface, column, observed = [], spine, nodeOffsets = '';
  let worked = new Set();
  const conversationResize = new ResizeObserver(() => syncConversationGeometry());
  const resetReading = node => {
    node?.style.removeProperty('--ia-reading-start');
    node?.style.removeProperty('--ia-reading-end');
  };
  const syncConversationGeometry = () => {
    if (readingSurface?.isConnected && column?.isConnected) {
      const outer = readingSurface.getBoundingClientRect(), inner = column.getBoundingClientRect();
      if (outer.width && inner.width) {
        for (const [edge, distance] of [['start', inner.left - outer.left], ['end', outer.right - inner.right]]) {
          const key = '--ia-reading-' + edge;
          const value = Math.max(0, Math.round(distance)) + 'px';
          if (readingSurface.style.getPropertyValue(key) !== value) readingSurface.style.setProperty(key, value);
        }
      }
    }
    if (!spine?.isConnected) return;
    const box = spine.getBoundingClientRect();
    const offsets = observed.filter(node => node.matches(stepSel)).flatMap(node => {
      const r = node.getBoundingClientRect();
      return r.width && r.height ? [Math.round(r.top - box.top + Math.min(13, r.height / 2))] : [];
    }).filter((value, index, all) => value >= 0 && value <= box.height && all.indexOf(value) === index);
    if (!offsets.length || offsets[0] > 20) offsets.unshift(10);
    const key = offsets.join(',');
    if (key === nodeOffsets) return;
    nodeOffsets = key;
    spine.replaceChildren(...offsets.map(offset => {
      const dot = el('i');
      dot.style.setProperty('--ia-node', offset + 'px');
      return dot;
    }));
  };
  const syncConversation = (view, response) => {
    const nextColumn = response?.closest('[data-quotable-root]') || view?.querySelector('[data-quotable-root]') || response;
    if (view !== readingSurface || nextColumn !== column) resetReading(readingSurface);
    readingSurface = view;
    column = nextColumn;
    if (decoratedResponse !== response) {
      decoratedResponse?.removeAttribute('data-ineffa-spined');
      spine?.remove();
      decoratedResponse = response;
      spine = undefined;
      nodeOffsets = '';
      if (response) {
        response.setAttribute('data-ineffa-spined', '');
        spine = el('span', { class: 'ia-data-spine', 'aria-hidden': 'true' });
        response.append(spine);
      }
    }
    const steps = [...(response?.querySelectorAll(stepSel) || [])].filter(node => !node.parentElement.closest(stepSel));
    const targets = [...new Set([readingSurface, column, response, ...steps].filter(Boolean))];
    if (targets.length !== observed.length || targets.some((node, index) => node !== observed[index])) {
      conversationResize.disconnect();
      for (const node of targets) conversationResize.observe(node);
      observed = targets;
    }
    const timers = view?.querySelectorAll(`${responseSel} :is(button[aria-expanded], [role="button"][aria-expanded], summary, [data-testid="worked-for"])`) || [];
    worked = updateMarks(worked, new Set([...timers].filter(node => workedLabel.test(node.textContent.trim()) || workedLabel.test(node.getAttribute('aria-label') || ''))), 'data-ineffa-worked');
    syncConversationGeometry();
  };
  disposers.push(() => { syncConversation(); conversationResize.disconnect(); });

  const sidebarSel = '.bg-sidebar, [data-sidebar="sidebar"]';
  let sidebarRows = new Set(), sidebarDirty = true, sidebarPath;
  const syncSidebar = () => {
    if (!sidebarDirty && sidebarPath === location.pathname) return;
    sidebarDirty = false;
    sidebarPath = location.pathname;
    const rows = new Map();
    const entries = 'a[href^="/c/"], a[href^="/s/"], a[href="/settings"], a[href^="/customizations"], [data-sidebar="menu-button"], [data-testid="project-header"], [data-testid="new-conversation-button"], a[aria-current="page"], button[aria-selected="true"]';
    for (const item of root.querySelectorAll(`:is(${sidebarSel}) :is(${entries}), :is(${sidebarSel}) > button`)) {
      // On list rows with a full-row link overlay, decorate the native row under the link.
      const row = item.matches('a') && getComputedStyle(item).position === 'absolute' ? item.parentElement : item;
      const active = item.matches('[aria-current="page"], [aria-selected="true"]') || item.pathname === location.pathname;
      rows.set(row, active || rows.get(row));
    }
    for (const row of sidebarRows) if (!rows.has(row)) row.removeAttribute('data-ineffa-sidebar-row');
    for (const [row, active] of rows) {
      const flag = active ? 'active' : '';
      if (row.dataset.ineffaSidebarRow !== flag) row.dataset.ineffaSidebarRow = flag;
    }
    sidebarRows = new Set(rows.keys());
  };
  disposers.push(() => { sidebarRows = updateMarks(sidebarRows, new Set(), 'data-ineffa-sidebar-row'); });

  const floatingSel = '[role="menu"], [role="listbox"], [role="dialog"]:not(#ineffa-replay, #ineffa-settings), [role="alertdialog"], dialog, [role="tooltip"]:not(.sr-only), [popover], .agy-popover, .surface-popover, [data-radix-popper-content-wrapper] > [data-side], [data-testid="overview-panel"], .animate-overview-panel:not([data-testid="overview-panel-host"], :has([data-testid="overview-panel"]))';
  let floatingSurfaces = new Set();
  const syncFloating = () => {
    const surfaces = [...document.querySelectorAll(floatingSel)].filter(node => {
      const parent = node.parentElement.closest(floatingSel);
      return !parent?.matches('.agy-popover, .surface-popover, [data-radix-popper-content-wrapper] > [data-side]');
    });
    floatingSurfaces = updateMarks(floatingSurfaces, new Set(surfaces), 'data-ineffa-float');
  };
  disposers.push(() => { floatingSurfaces = updateMarks(floatingSurfaces, new Set(), 'data-ineffa-float'); });

  // ---------- title bar controls ----------
  const replayIcon = '<svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9"/><path d="M13.6 2.4v3.2h-3.2"/></svg>';
  const controls = el('div', { id: 'ineffa-controls' }, `
    <div class="ia-seg" role="group" aria-label="主题形态">
      <button type="button" data-mode="serene" title="芳辰：日常的伊涅芙"><svg class="ia-mode-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 7.6C6.9 4.6 4.2 2.6 2.4 3.4c-1.6.7-.9 3.3.8 4.2-1.5.6-2 2.6-.7 3.4 1.5 1 3.6-.6 4.5-2.4.1 1.6.4 3.6 1 3.6s.9-2 1-3.6c.9 1.8 3 3.4 4.5 2.4 1.3-.8.8-2.8-.7-3.4 1.7-.9 2.4-3.5.8-4.2C11.8 2.6 9.1 4.6 8 7.6z"/></svg>芳辰</button>
      <button type="button" data-mode="overdrive" title="歼灭模式：机械梦"><svg class="ia-mode-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M9.6 1 3.4 9h3.9L6 15l6.6-8.4H8.7L9.6 1z"/></svg>歼灭</button>
    </div>
    <button type="button" class="ia-replay" title="重播开幕" aria-label="重播开幕">${replayIcon}</button>`);
  controls.querySelectorAll('[data-mode]').forEach(btn => btn.addEventListener('click', () => {
    setMode(btn.dataset.mode, { animate: true });
  }));
  controls.querySelector('.ia-replay').addEventListener('click', () => replay());
  settings.mount(controls, () => replay(), replayIcon);
  html.append(controls);
  const syncControls = () => {
    for (const btn of controls.querySelectorAll('[data-mode]')) {
      const pressed = String(btn.dataset.mode === mode);
      if (btn.getAttribute('aria-pressed') !== pressed) btn.setAttribute('aria-pressed', pressed);
    }
    const blocked = [...document.querySelectorAll('dialog[open], [role="dialog"], [role="alertdialog"]')]
      .some(node => !node.matches('#ineffa-replay, #ineffa-settings') && visible(node)
        && getComputedStyle(node).visibility === 'visible'
        && (node.matches('dialog[open], [aria-modal="true"]') || node.getBoundingClientRect().width > 120));
    const hidden = blocked || Boolean(document.getElementById('ineffa-replay'));
    if (hidden) settings.close();
    controls.hidden = hidden;
    if (hidden) return;

    const menuBar = root.querySelector('[data-testid="title-menu-bar"]');
    const menuRect = menuBar && visible(menuBar) ? menuBar.getBoundingClientRect() : null;
    const hasMenuBar = Boolean(menuRect && menuRect.height > 0 && menuRect.top <= 4);
    const unified = !hasMenuBar;
    controls.toggleAttribute('data-unified', unified);

    const ctrlHeight = controls.offsetHeight || (unified ? 26 : 22);
    const ctrlWidth = controls.offsetWidth || 184;
    let right = 150, top = 4;
    let bandTop = 0, bandBottom = 30;
    let minLeft = innerWidth;
    let wcoApplied = false;
    try {
      const wco = navigator.windowControlsOverlay;
      const rect = wco?.visible && wco.getTitlebarAreaRect?.();
      if (rect && rect.width > 0) {
        minLeft = Math.min(minLeft, rect.right);
        bandTop = rect.y;
        bandBottom = rect.y + rect.height;
        right = innerWidth - rect.right + 10;
        top = rect.y + Math.max(0, (rect.height - ctrlHeight) / 2);
        wcoApplied = true;
      }
    } catch {}

    if (hasMenuBar) {
      if (!wcoApplied) {
        const cwc = root.querySelector('[data-testid="custom-window-controls"]');
        const cr = cwc && visible(cwc) ? cwc.getBoundingClientRect() : null;
        if (cr && cr.width > 0 && cr.top < menuRect.bottom) right = innerWidth - cr.left + 10;
        top = menuRect.top + Math.max(0, (menuRect.height - ctrlHeight) / 2);
      }
    } else {
      // Unified single-row titlebar (e.g. custom window controls enabled, no separate menu bar):
      // align vertically with the topbar buttons and clear the contiguous right-side toolbar cluster.
      const header = root.querySelector('[data-testid="custom-window-controls"]')
        || root.querySelector('[data-testid="window-controls-reserve"]')
        || root.querySelector('[data-main-content-header]');
      const headerRect = header && visible(header) ? header.getBoundingClientRect() : null;
      if (headerRect && headerRect.height > 0 && headerRect.top <= 8) {
        bandTop = headerRect.top;
        bandBottom = headerRect.bottom;
      }
      const candidates = [];
      const seen = new Set();
      const collect = node => {
        if (!node || seen.has(node) || !visible(node)) return;
        seen.add(node);
        const r = node.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) return;
        if (r.bottom <= bandTop + 2 || r.top >= bandBottom - 2) return;
        if (r.right > innerWidth + 2 || r.left < 0) return;
        candidates.push({ node, r, used: false });
      };
      for (const sel of [
        '[data-testid="custom-window-controls"]',
        '[data-testid="window-controls-reserve"]',
        '[data-testid="pane-titlebar-toolbar"]',
        '[data-testid="toggle-aux-sidebar"]',
        '[data-testid="toggle-maximize-pane"]',
        '[data-testid="toggle-overview-panel"]',
        '[data-testid="titlebar-more-actions"]',
      ]) {
        for (const node of root.querySelectorAll(sel)) collect(node);
      }
      for (const btn of root.querySelectorAll('button, [role="button"]')) {
        if (btn.closest('[data-testid="title-menu-bar"]')) continue;
        const r = btn.getBoundingClientRect();
        if (r.left > innerWidth * 0.5 && r.top >= bandTop - 2 && r.bottom <= bandBottom + 4) collect(btn);
      }
      candidates.sort((a, b) => b.r.right - a.r.right);
      let changed = true;
      let alignCenterY = null;
      while (changed) {
        changed = false;
        for (const item of candidates) {
          if (item.used) continue;
          if (item.r.right >= minLeft - 24) {
            item.used = true;
            if (item.r.left < minLeft) {
              minLeft = item.r.left;
              changed = true;
            }
            if (alignCenterY === null
              && !item.node.closest('[data-testid="custom-window-controls"]')
              && item.node.matches('button, [role="button"], [data-testid="pane-titlebar-toolbar"]')) {
              alignCenterY = (item.r.top + item.r.bottom) / 2;
            }
          }
        }
      }
      if (minLeft < innerWidth) right = innerWidth - minLeft + 10;
      if (alignCenterY !== null) top = alignCenterY - ctrlHeight / 2;
      else if (headerRect) top = headerRect.top + Math.max(0, (headerRect.height - ctrlHeight) / 2);
    }

    right = Math.max(10, Math.min(right, Math.max(10, innerWidth - ctrlWidth - 10)));
    top = Math.max(2, top);
    controls.style.right = Math.round(right) + 'px';
    controls.style.top = Math.round(top) + 'px';
    controls.style.setProperty('--ia-controls-right', controls.style.right);
    controls.style.setProperty('--ia-controls-top', controls.style.top);
  };

  // ---------- sync loop ----------
  let tick, disposed = false, previousActivity, routeSince = performance.now();
  // Startup route timeline (ms since navigation), sent to the launcher log once, for diagnosing
  // what the user sees right after the opening hands over.
  let bootTrace = [`inject@${Math.round(performance.now())}`];
  later(15000, () => { notifyHost({ type: 'trace', events: bootTrace.join(' ') }); bootTrace = null; });
  const sync = () => {
    tick = undefined;
    if (!root.isConnected) return;
    const route = [...root.querySelectorAll('.agy-home')].some(visible) ? 'home' : root.querySelector(conversationSel) ? 'chat' : 'other';
    const routeChanged = html.dataset.ineffaRoute !== route;
    if (routeChanged) {
      html.dataset.ineffaRoute = route; routeSince = performance.now();
      bootTrace?.push(`${route}@${Math.round(routeSince)}`);
    }
    if (!backdrop.isConnected) document.body.prepend(backdrop);
    if (!controls.isConnected) html.append(controls);
    syncFrame();
    const next = root.querySelector('[data-pane-id]:not([data-pane-unfocused]) [data-testid="agent-input-box"] .surface-composer')
      || root.querySelector('[data-testid="agent-input-box"] .surface-composer')
      || root.querySelector('.surface-composer');
    if (next !== composer) { clearComposer(composer); composer = next; }
    const view = syncStreamView();
    if (composer) mountBadge(composer);
    const activity = composer || view ? readActivity(composer, view) : { state: 'idle' };
    const { state, response } = activity;
    const completed = state === 'idle' && busyStates.has(previousActivity?.state)
      && previousActivity.view === view && previousActivity.path === location.pathname
      && (!previousActivity.response || previousActivity.response === response);
    previousActivity = { state, response, view, path: location.pathname };
    syncActivity(activity);
    syncConversation(view, response);
    syncHome(state, completed);
    syncProject();
    syncSidebar();
    syncControls();
    if (routeChanged && html.dataset.ineffaState === state) syncLockSpeed();
    syncReadout(state);
    if (!seam.isConnected) html.append(seam);
  };
  const schedule = () => { if (!disposed && tick === undefined) tick = setTimeout(sync, 50); };
  const hasSurfaceChange = records => records.some(record => {
    if (record.type === 'attributes') return record.target.matches(floatingSel) || floatingSurfaces.has(record.target);
    return [...record.addedNodes, ...record.removedNodes].some(node =>
      node.nodeType === 1 && (node.matches(floatingSel) || node.querySelector(floatingSel)));
  });
  const observer = new MutationObserver(records => {
    queueBlocks(records);
    sidebarDirty ||= records.some(record => record.target.parentElement?.closest(sidebarSel)
      || record.target.matches?.(sidebarSel)
      || [...record.addedNodes, ...record.removedNodes].some(node => node.nodeType === 1 && (node.matches(sidebarSel) || node.querySelector(sidebarSel))));
    if (hasSurfaceChange(records)) syncFloating();
    schedule();
  });
  observer.observe(root, {
    childList: true, subtree: true, characterData: true, attributes: true,
    attributeFilter: ['aria-expanded', 'aria-hidden', 'aria-current', 'aria-selected', 'aria-modal', 'hidden', 'open', 'href', 'data-project-label', 'data-pane-unfocused', 'data-state', 'role', 'class'],
  });
  const portalObserver = new MutationObserver(records => {
    const portalRecords = records.filter(record => !root.contains(record.target));
    if (hasSurfaceChange(portalRecords)) { syncFloating(); schedule(); }
  });
  portalObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-state', 'role', 'class', 'hidden', 'open', 'aria-hidden', 'aria-modal'] });
  disposers.push(() => observer.disconnect(), () => portalObserver.disconnect());
  on(window, 'resize', () => { sidebarDirty = true; schedule(); });
  on(window, 'focus', paintTitleBar);
  // Pause the ambient HUD motion while the window is in the background (battery, GPU).
  const syncMotion = () => {
    if (!canMove()) {
      cancelAnimationFrame(depthFrame);
      depthFrame = depthTime = 0;
      cancelAnimationFrame(eyeFrame);
      eyeFrame = 0;
      if (reducedMotion.matches || forcedColors.matches) {
        resetDepth();
        if (robot) delete robot.dataset.hop;
      }
      stopMaterialising();
    } else setDepth(0, 0);
    syncGlance();
    scheduleArc();
  };
  const syncIdle = () => {
    const idle = document.hidden || !document.hasFocus();
    if (html.hasAttribute('data-ineffa-idle') === idle) return;
    html.toggleAttribute('data-ineffa-idle', idle);
    syncMotion();
  };
  on(window, 'focus', syncIdle);
  on(window, 'blur', syncIdle);
  on(document, 'visibilitychange', syncIdle);
  on(reducedMotion, 'change', () => { syncMotion(); syncLockSpeed(); });
  on(forcedColors, 'change', () => { syncMotion(); syncLockSpeed(); });
  syncIdle();
  disposers.push(() => html.removeAttribute('data-ineffa-idle'));
  on(document.body, 'transitionend', schedule);
  try { navigator.windowControlsOverlay?.addEventListener('geometrychange', schedule); disposers.push(() => navigator.windowControlsOverlay?.removeEventListener('geometrychange', schedule)); } catch {}

  // ---------- entrance, mode switching, replay ----------
  let enterTimer;
  const enter = () => {
    if (reducedMotion.matches) return false;
    cancel(enterTimer);
    delete html.dataset.ineffaEntering;
    void html.offsetWidth;
    html.dataset.ineffaEntering = '';
    enterTimer = later(1200, () => delete html.dataset.ineffaEntering);
    return true;
  };

  let overlay;
  const openOverlay = (label, css) => {
    settings.close(true);
    const host = el('div', { id: 'ineffa-replay', role: 'dialog', 'aria-modal': 'true', 'aria-label': label, tabindex: '-1' });
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483000;';
    const shadow = host.attachShadow({ mode: 'open' });
    const style = new CSSStyleSheet();
    style.replaceSync(`${css}
      :host :is(.ia-skip, .io-skip, .is-skip) {
        top: max(46px, calc(env(titlebar-area-y, 0px) + env(titlebar-area-height, 0px) + 12px));
        -webkit-app-region: no-drag;
      }
      :host-context(html[data-ineffa-idle]) :is(.ia-motes i, .ia-ticker > div, .io-pixels span),
      :host-context(html[data-ineffa-idle]) :is(.ia-status, .io-screen)::before,
      :host-context(html[data-ineffa-idle]) .io-screen::after { animation-play-state: paused !important; }
    `);
    shadow.adoptedStyleSheets = [style];
    const lastFocus = document.activeElement;
    const wasInert = root.inert;
    html.append(host);
    root.inert = true;
    host.focus({ preventScroll: true });
    syncControls();
    let closed = false;
    const keys = event => {
      if (event.key !== 'Escape' && event.key !== 'Tab') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.key === 'Escape') overlay?.skip();
      else (shadow.querySelector('button') || host).focus({ preventScroll: true });
    };
    window.addEventListener('keydown', keys, true);
    const close = () => {
      if (closed) return;
      closed = true;
      window.removeEventListener('keydown', keys, true);
      host.remove();
      root.inert = wasInert;
      if (!disposed) syncControls();
      if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true });
      overlay = undefined;
      schedule();
    };
    schedule();
    return { host, shadow, close };
  };

  const replay = async () => {
    if (overlay) return { shown: false, reason: 'busy' };
    const view = openOverlay('伊涅芙开幕重播', boot.sceneCss);
    let scene, ended = false;
    const finish = () => {
      if (ended || disposed) return;
      ended = true;
      enter();
      if (scene) scene.reveal();
      else view.shadow.querySelector('.ia-stage')?.classList.add('is-revealing');
      later(scene?.quiet ? 0 : 420, () => { scene?.dispose(); view.close(); });
    };
    overlay = { skip: finish, close: () => { scene?.dispose(); view.close(); } };
    try {
      scene = await ineffaScene(view.shadow, {
        clipUrl: urls.clip || '',
        ambientUrl: urls.wallpaper || '',
        signature: { motion: urls.signature, still: urls.signatureStill },
        onSkip: finish,
        onDone: () => later(500, finish),
      });
    } catch {
      view.close();
      return { shown: false, reason: 'scene-error' };
    }
    if (ended || disposed) { scene.dispose(); return { shown: false, reason: 'closed' }; }
    view.shadow.querySelector('.ia-skip')?.focus({ preventScroll: true });
    scene.start();
    return { shown: true, clip: scene.clipLoaded };
  };

  const setMode = (next, { animate = false } = {}) => {
    next = next === 'overdrive' ? 'overdrive' : 'serene';
    if (overlay) return mode;
    const motion = animate && !reducedMotion.matches && !forcedColors.matches;
    const playCut = motion && settings.values.switchAnimation;
    if (next === mode && !(playCut && next === 'overdrive')) return mode;
    const commit = () => {
      mode = next;
      try { localStorage.setItem(MODE_KEY, mode); } catch {}
      companionFace = ''; voiceLine = '';
      applyModeAttr();
      scheduleArc();
      paintTitleBar();
      schedule();
      notifyHost({ type: 'mode', mode });
    };
    if (playCut && next === 'serene' && typeof ineffaSerene === 'function') {
      const view = openOverlay('芳辰', boot.sereneCss || '');
      let cut;
      const close = () => { cut?.dispose(); view.close(); };
      overlay = { skip: () => cut?.finish(), close };
      cut = ineffaSerene(view.shadow, { wallpaperUrl: urls.wallpaper || '', onSwap: commit, onDone: close });
      view.shadow.querySelector('.is-skip')?.focus({ preventScroll: true });
      cut.start();
    } else if (playCut && next === 'overdrive') {
      const view = openOverlay('歼灭模式', boot.overdriveCss);
      let cut;
      const close = () => { cut?.dispose(); view.close(); };
      overlay = { skip: () => cut?.finish(), close };
      // The workbench plays its entrance under cover, so it is rising as the tunnel opens onto it.
      cut = ineffaOverdrive(view.shadow, { splashUrl: urls.splash || '', onSwap: () => { commit(); enter(); }, onDone: close });
      view.shadow.querySelector('.io-skip')?.focus({ preventScroll: true });
      cut.start();
    } else {
      commit();
      if (motion) {
        document.getElementById('ineffa-mode-wash')?.remove();
        const wash = el('div', { id: 'ineffa-mode-wash', 'aria-hidden': 'true' });
        html.append(wash);
        later(460, () => wash.remove());
      }
    }
    return next;
  };

  // ---------- host API ----------
  const status = () => {
    const box = root.querySelector('.surface-composer');
    return {
      supported: true,
      active: html.dataset.ineffa === '1' && document.adoptedStyleSheets.includes(sheet),
      revision: boot.revision,
      composer: Boolean(box && box.querySelector('[contenteditable="true"]')),
      badge: Boolean(document.getElementById('ineffa-badge')),
      art: Boolean(frame.querySelector('.ia-art.is-ready')),
      mode,
      route: html.dataset.ineffaRoute || '',
    };
  };
  const api = {
    revision: boot.revision,
    root,
    status,
    enter,
    replay,
    setMode,
    get mode() { return mode; },
    updateCss(text) { sheet.replaceSync(text); return true; },
    dispose() {
      disposed = true;
      observer.disconnect();
      for (const fn of disposers.splice(0)) { try { fn(); } catch {} }
      for (const id of timers) clearTimeout(id);
      timers.clear();
      clearTimeout(tick);
      overlay?.close();
      clearComposer(composer);
      activeProject?.removeAttribute('data-ineffa-active-project');
      pulseTimers.clear();
      backdrop.remove();
      controls.remove();
      seam.remove();
      html.removeAttribute('data-ineffa-busy');
      html.removeAttribute('data-ineffa-pulse');
      document.getElementById('ineffa-mode-wash')?.remove();
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter(s => s !== sheet);
      for (const key of ['ineffa', 'ineffaMode', 'ineffaRoute', 'ineffaEntering', 'ineffaState', 'ineffaHud', 'ineffaDensity']) delete html.dataset[key];
      releaseAssets();
      if (window[KEY] === api) delete window[KEY];
    },
  };
  window[KEY] = api;
  syncFloating();
  sync();
  scheduleArc();
  paintTitleBar();
  later(700, paintTitleBar);
  later(2000, paintTitleBar);
  // Ready once the composer is themed, the art has finished fading in and the route has held still,
  // so the opening never hands over to a half-loaded wallpaper that then jumps from home to a chat.
  let announceTries = 0, artSince = 0;
  const announce = () => {
    const s = status();
    const now = performance.now();
    if (s.art && !artSince) artSince = now;
    const artSettled = !frame.querySelector('.ia-art') || (artSince && now - artSince > 750);
    // 'other' (settings, a first-run dialog...) is accepted once it has held for a while.
    const routeSettled = s.route && now - routeSince > (s.route === 'other' ? 2000 : 500);
    if ((s.composer && artSettled && routeSettled) || ++announceTries > 60) {
      bootTrace?.push(`ready@${Math.round(now)}`, `art@${Math.round(artSince)}`);
      notifyHost({ type: 'ready', status: s });
    }
    else later(150, announce);
  };
  announce();
  await new Promise(resolve => requestAnimationFrame(() => resolve()));
  return status();
}

function ineffaSettings({ html, el, on, opening, notifyHost, onChange }) {
  const storageKey = 'ineffa.settings';
  let stored;
  try { stored = JSON.parse(localStorage.getItem(storageKey)); } catch {}
  const values = {
    opening: typeof opening === 'boolean' ? opening : true,
    hud: stored?.hud === 'lite' ? 'lite' : 'full',
    parallax: stored?.parallax !== false,
    switchAnimation: stored?.switchAnimation !== false,
    density: ['soft', 'strong'].includes(stored?.density) ? stored.density : 'medium',
  };
  const apply = () => {
    if (values.hud === 'lite') html.dataset.ineffaHud = 'lite';
    else delete html.dataset.ineffaHud;
    html.dataset.ineffaDensity = values.density;
  };
  apply();

  let gear, panel;
  const close = (restoreFocus = false) => {
    if (!panel || panel.hidden) return;
    panel.hidden = true;
    gear.setAttribute('aria-expanded', 'false');
    if (restoreFocus) gear.focus({ preventScroll: true });
  };
  const mount = (controls, replay, replayIcon) => {
    gear = el('button', {
      type: 'button', class: 'ia-gear', title: '主题设置', 'aria-label': '主题设置',
      'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-controls': 'ineffa-settings',
    }, `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" aria-hidden="true">
      <path d="M6.8 1.8h2.4l.4 1.6 1.2.7 1.6-.5 1.2 2.1-1.1 1.2v1.5l1.1 1.2-1.2 2.1-1.6-.5-1.2.7-.4 1.6H6.8l-.4-1.6-1.2-.7-1.6.5-1.2-2.1 1.1-1.2V6.9L2.4 5.7l1.2-2.1 1.6.5 1.2-.7z"/><circle cx="8" cy="7.65" r="2"/>
    </svg>`);
    panel = el('section', {
      id: 'ineffa-settings', role: 'dialog', 'aria-labelledby': 'ineffa-settings-title', 'data-ineffa-float': '', hidden: true,
    }, `
      <h2 id="ineffa-settings-title">主题设置</h2>
      <div class="ia-setting-row">
        <label for="ineffa-opening">开幕动画</label>
        <input id="ineffa-opening" name="ineffa-opening" type="checkbox" role="switch" aria-describedby="ineffa-opening-hint">
        <p id="ineffa-opening-hint">下次启动时生效</p>
      </div>
      <fieldset class="ia-setting-row">
        <legend>HUD 强度</legend>
        <div class="ia-setting-choices">
          <label><input type="radio" name="ineffa-hud" value="full"><span>完整</span></label>
          <label><input type="radio" name="ineffa-hud" value="lite"><span>简洁</span></label>
        </div>
      </fieldset>
      <div class="ia-setting-row">
        <label for="ineffa-parallax">景深视差</label>
        <input id="ineffa-parallax" name="ineffa-parallax" type="checkbox" role="switch">
      </div>
      <div class="ia-setting-row">
        <label for="ineffa-switch-animation">形态切换动画</label>
        <input id="ineffa-switch-animation" name="ineffa-switchAnimation" type="checkbox" role="switch">
      </div>
      <fieldset class="ia-setting-row">
        <legend>对话页立绘浓度</legend>
        <div class="ia-setting-choices">
          <label><input type="radio" name="ineffa-density" value="soft"><span>淡</span></label>
          <label><input type="radio" name="ineffa-density" value="medium"><span>适中</span></label>
          <label><input type="radio" name="ineffa-density" value="strong"><span>浓</span></label>
        </div>
      </fieldset>
      <div class="ia-settings-footer">
        <button type="button" class="ia-settings-replay">${replayIcon}重播开幕</button>
        <p>伊涅芙 · Antigravity 2.0.1</p>
      </div>`);
    const first = panel.querySelector('#ineffa-opening');
    for (const input of panel.querySelectorAll('input')) {
      const value = values[input.name.slice('ineffa-'.length)];
      input.checked = input.type === 'checkbox' ? value : value === input.value;
    }
    panel.addEventListener('change', ({ target: input }) => {
      if (!(input instanceof HTMLInputElement)) return;
      const key = input.name.slice('ineffa-'.length);
      const value = input.type === 'checkbox' ? input.checked : input.value;
      values[key] = value;
      if (key === 'opening') {
        notifyHost({ type: 'setting', key, value });
        return;
      }
      const { hud, parallax, switchAnimation, density } = values;
      try { localStorage.setItem(storageKey, JSON.stringify({ hud, parallax, switchAnimation, density })); } catch {}
      apply();
      onChange(key);
    });
    gear.addEventListener('click', () => {
      if (!panel.hidden) { close(true); return; }
      panel.hidden = false;
      gear.setAttribute('aria-expanded', 'true');
      first.focus({ preventScroll: true });
    });
    panel.querySelector('.ia-settings-replay').addEventListener('click', () => { close(true); replay(); });
    controls.append(gear, panel);
    const inside = target => gear.contains(target) || panel.contains(target);
    on(document, 'pointerdown', event => {
      if (!inside(event.target)) close(panel.contains(document.activeElement));
    }, true);
    on(controls, 'focusout', event => {
      if (event.relatedTarget && !inside(event.relatedTarget)) close();
    });
    on(window, 'keydown', event => {
      if (panel.hidden || event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      close(true);
    }, true);
  };
  return { values, mount, close };
}
