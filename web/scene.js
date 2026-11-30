// Shared by the standalone WebView and the in-app replay. Depends on ineffaIris().
async function ineffaScene(container, {
  floating = false, clipUrl = '', ambientUrl = '', signature = {}, onSkip, onDrag, onDone, onAwake,
} = {}) {
  const CLIP_START = 0.8;
  const CLIP_AWAKE = 1.25;
  const T_OPEN = 1000, T_SIGN = 1100, T_PLAY = 1210, T_LOCK = 1660, T_DONE = 3600;
  const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const sight = (side, label) => `<div class="ia-sight ia-sight-${side}">
    <svg viewBox="-50 -50 100 100" fill="none" focusable="false">
      <circle r="39" stroke="currentColor" stroke-opacity=".6" stroke-dasharray="1 4"/>
      <path d="M-49-28v-21h21m56 0h21v21m0 56v21H28m-56 0h-21V28M0-44v8m44 36h-8M0 44v-8m-44-36h8"
        stroke="currentColor" vector-effect="non-scaling-stroke"/>
    </svg>
    <span>${label}</span>
  </div>`;
  const motes = [
    [3, 12, 220, 2], [12, 63, 780, 2], [19, 94, 1400, 3], [28, 15, 460, 1],
    [35, 87, 1720, 2], [39, 6, 820, 1], [45, 95, 1880, 2], [55, 8, 120, 2],
    [61, 91, 1330, 2], [70, 9, 690, 3], [77, 86, 1080, 2], [86, 34, 630, 1],
    [91, 73, 1620, 3], [95, 21, 920, 2], [97, 85, 1860, 2],
  ];
  const telemetry = '7B A0　//　2F 19　/　C8 04　//　62 D1　/　A7 0E　//　41 B6';

  const stage = document.createElement('section');
  stage.className = 'ia-stage' + (floating ? ' is-floating' : '') + (quiet ? ' is-quiet' : '');
  stage.setAttribute('aria-label', '伊涅芙开幕');
  stage.innerHTML = `
    ${floating ? '' : `<div class="ia-opening-field" aria-hidden="true">
      <img class="ia-opening-art" alt="" decoding="async">
      <div class="ia-opening-grid"></div>
      <div class="ia-opening-frame"></div>
    </div>`}
    <div class="ia-aura" aria-hidden="true"></div>
    <div class="ia-field" aria-hidden="true"></div>
    <div class="ia-motes" aria-hidden="true">${motes.map(([x, y, delay, size]) => `
      <i style="--ia-x:${x}%;--ia-y:${y}%;--ia-delay:${delay}ms;--ia-size:${size}px"></i>`).join('')}
    </div>
    <div class="ia-composition" aria-hidden="true">
      <div class="ia-band">
        <div class="ia-window">
          <video muted playsinline preload="auto"></video>
          <div class="ia-mark">
            <div class="ia-mark-grid"></div>
            ${ineffaIris('scene')}
          </div>
          <div class="ia-tear"><i></i><i></i><i></i></div>
          <div class="ia-glint"></div>
          ${sight('left', 'SYNC L')}
          ${sight('right', 'SYNC R')}
          ${sight('core', 'CORE SYNC')}
        </div>
        <div class="ia-rail ia-rail-top"><i class="ia-scale"></i></div>
        <div class="ia-rail ia-rail-bottom"><i class="ia-scale"></i></div>
      </div>
      <div class="ia-point"></div>
      <div class="ia-seam"><i></i></div>
      <div class="ia-corners">
        <i class="ia-corner ia-corner-tl"></i><i class="ia-corner ia-corner-tr"></i>
        <i class="ia-corner ia-corner-bl"></i><i class="ia-corner ia-corner-br"></i>
      </div>
      <div class="ia-hud">
        <div class="ia-ruler"></div><div class="ia-ruler ia-ruler-right"></div>
        <div class="ia-log">
          <div class="ia-log-line ia-log-title"><b>OPTICAL CORE</b><span>// BOOT</span></div>
          <div class="ia-log-line"><span>机芯校准</span><span>▸</span><b class="ia-percent">000%</b></div>
          <div class="ia-log-line"><span>IRIS SYNC</span><span>▸</span><b class="ia-sync">STANDBY</b></div>
          <i class="ia-meter"></i>
        </div>
        <div class="ia-readouts">
          <div class="ia-focus">FOCUS <b>0.82</b> <span>→</span> <b class="ia-focus-value">0.82</b></div>
          <div class="ia-aperture">APERTURE <b>2.39 : 1</b></div>
          <div class="ia-ticker"><div><span>${telemetry}</span><span>${telemetry}</span></div></div>
        </div>
      </div>
    </div>
    <div class="ia-credit">
      <div class="ia-signature-plate">
        <img class="ia-signature" alt="Ineffa" hidden>
        <span class="ia-signature-text" aria-hidden="true">Ineffa</span>
        <div class="ia-ink-glint" aria-hidden="true"></div>
      </div>
      <span class="ia-status" role="status">正在唤醒工作台</span>
    </div>
    <button type="button" class="ia-skip">跳过 · Esc</button>`;

  const art = stage.querySelector('.ia-opening-art');
  const video = stage.querySelector('video');
  const ink = stage.querySelector('.ia-signature');
  const composition = stage.querySelector('.ia-composition');
  const inkGlint = stage.querySelector('.ia-ink-glint');
  const percent = stage.querySelector('.ia-percent');
  const sync = stage.querySelector('.ia-sync');
  const focus = stage.querySelector('.ia-focus-value');
  const skip = stage.querySelector('.ia-skip');
  const listeners = new AbortController();
  const listen = (target, type, handler) => target.addEventListener(type, handler, { signal: listeners.signal });
  if (art && ambientUrl) {
    listen(art, 'load', () => art.classList.add('is-ready'));
    art.src = ambientUrl;
  }
  video.muted = true;
  // Ignore the duplicate button click and route a double-click elsewhere through the stage.
  listen(skip, 'click', event => { if (event.detail <= 1) onSkip?.(); });
  listen(stage, 'dblclick', event => { if (event.target !== skip) onSkip?.(); });
  if (onDrag) {
    const drag = document.createElement('div');
    drag.className = 'ia-drag';
    listen(drag, 'pointerdown', event => {
      if (event.button === 0) { event.preventDefault(); onDrag(); }
    });
    stage.append(drag);
  }
  container.append(stage);

  const clipLoaded = Boolean(clipUrl) && await new Promise(resolve => {
    const finish = ok => {
      clearTimeout(timeout);
      video.onloadeddata = video.onerror = null;
      resolve(ok);
    };
    const timeout = setTimeout(() => finish(false), 1500);
    video.onloadeddata = () => finish(Number.isFinite(video.duration) && video.duration >= CLIP_AWAKE);
    video.onerror = () => finish(false);
    video.src = clipUrl;
  });
  const unloadClip = () => {
    video.pause();
    if (video.hasAttribute('src')) {
      video.removeAttribute('src');
      video.load();
    }
  };
  if (clipLoaded) {
    await new Promise(resolve => {
      const finish = () => {
        clearTimeout(timeout);
        video.removeEventListener('seeked', finish);
        resolve();
      };
      const timeout = setTimeout(finish, 400);
      video.addEventListener('seeked', finish);
      video.currentTime = quiet ? Math.max(CLIP_AWAKE, video.duration - .05) : CLIP_START;
    });
    stage.classList.add('has-clip');
  } else {
    unloadClip();
  }

  let started = false, disposed = false, completed = false, awake = false, revealing = false, frame, startedAt;
  const timers = new Set();
  const after = (ms, fn) => {
    const id = setTimeout(() => { timers.delete(id); if (!disposed) fn(); }, ms);
    timers.add(id);
  };
  const stopWatchingClip = () => {
    if (frame !== undefined) video.cancelVideoFrameCallback?.(frame);
    frame = undefined;
    video.ontimeupdate = null;
  };
  const markAwake = () => {
    if (awake || disposed) return;
    awake = true;
    stopWatchingClip();
    composition.style.setProperty('--ia-push-duration', `${Math.max(0, T_DONE - (performance.now() - startedAt))}ms`);
    stage.classList.add('is-awake');
    sync.textContent = 'LOCKED';
    focus.textContent = '1.00';
    onAwake?.();
  };
  const done = () => {
    if (completed || disposed) return;
    completed = true;
    onDone?.();
  };
  const useIris = () => {
    if (disposed || revealing || !stage.classList.contains('has-clip')) return;
    stage.classList.replace('has-clip', 'is-clip-failed');
    video.onerror = null;
    stopWatchingClip();
    unloadClip();
    markAwake();
  };
  const sign = () => {
    stage.classList.add('is-signing');
    if (!quiet && signature.still) inkGlint.style.maskImage = `url(${JSON.stringify(signature.still)})`;
    const src = quiet ? signature.still : (signature.motion || signature.still);
    if (!src) return;
    ink.onerror = () => { ink.hidden = true; stage.classList.remove('has-signature'); };
    ink.hidden = false;
    ink.src = src;
    stage.classList.add('has-signature');
  };
  const playClip = () => {
    if (revealing) return;
    video.onerror = useIris;
    if (video.requestVideoFrameCallback) {
      const watch = (_now, { mediaTime }) => {
        frame = undefined;
        if (disposed || awake) return;
        if (mediaTime >= CLIP_AWAKE) markAwake();
        else frame = video.requestVideoFrameCallback(watch);
      };
      frame = video.requestVideoFrameCallback(watch);
    } else {
      video.ontimeupdate = () => { if (video.currentTime >= CLIP_AWAKE) markAwake(); };
    }
    video.play().catch(useIris);
  };

  return {
    quiet,
    clipLoaded,
    start() {
      if (started || disposed || revealing) return;
      started = true;
      startedAt = performance.now();
      stage.classList.add('is-playing');
      if (quiet) {
        percent.textContent = '100%';
        stage.classList.add('is-open');
        sign();
        after(700, done);
        markAwake();
        return;
      }

      [8, 21, 38, 52, 69, 84, 96, 100].forEach((value, index) => {
        after(130 + 58 * index, () => percent.textContent = String(value).padStart(3, '0') + '%');
      });
      after(T_OPEN, () => {
        stage.classList.add('is-open');
        sync.textContent = 'ACQUIRE';
      });
      after(T_SIGN, sign);
      after(T_PLAY, () => {
        focus.textContent = '0.94';
        if (clipLoaded) playClip();
      });
      after(T_LOCK, () => { if (!clipLoaded && !revealing) markAwake(); });
      if (clipLoaded) after(T_PLAY + 1050, () => { if (!awake) useIris(); });
      after(T_DONE, done);
    },
    showWaiting() {
      if (!disposed && !revealing) stage.classList.add('is-waiting');
    },
    reveal() {
      if (disposed || revealing) return;
      revealing = true;
      stage.classList.add('is-revealing');
      stopWatchingClip();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const id of timers) clearTimeout(id);
      timers.clear();
      listeners.abort();
      stopWatchingClip();
      video.onerror = null;
      unloadClip();
      art?.removeAttribute('src');
      ink.onerror = null;
      ink.removeAttribute('src');
      inkGlint.style.removeProperty('mask-image');
      stage.remove();
    },
  };
}
