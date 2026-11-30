// 芳辰 cut. A butterfly carries the light back before the workbench changes mode.
function ineffaSerene(container, { wallpaperUrl = '', onSwap, onDone, onSkip } = {}) {
  const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The art resolves at 1960 ms. Swap while the stage still covers the workbench.
  const T_SWAP = 1980, T_EXIT = 2000, T_DONE = 420;
  const motes = [ // x, y, delay, size
    [13, 70, 270, 3], [16, 66, 320, 5], [19, 62, 365, 2], [21, 60, 400, 3],
    [24, 57, 445, 5], [27, 55, 490, 2], [30, 54, 530, 4], [32, 53, 565, 2],
    [35, 53, 610, 5], [38, 54, 660, 3], [41, 55, 715, 2], [44, 57, 770, 4],
  ];

  const stage = document.createElement('section');
  stage.className = 'is-stage';
  stage.setAttribute('aria-label', '芳辰');
  stage.innerHTML = `
    <div class="is-bloom" aria-hidden="true">
      <div class="is-picture">
        <div class="is-mark">${ineffaIris('serene-cut').replaceAll('class="ineffa-iris', 'class="is-iris')}</div>
        <img class="is-art" alt="" decoding="async">
      </div>
    </div>
    ${[0, 1, 2].map(index => `
      <svg class="is-ring" style="--is-ring-index:${index}" viewBox="0 0 200 200" aria-hidden="true" focusable="false">
        <circle cx="100" cy="100" r="99.6" fill="none" stroke="currentColor" vector-effect="non-scaling-stroke"/>
      </svg>`).join('')}
    <div class="is-halo" aria-hidden="true"></div>
    <div class="is-trail" aria-hidden="true">${motes.map(([x, y, delay, size]) => `
      <span style="--is-x:${x}%;--is-y:${y}%;--is-delay:${delay}ms;--is-size:${size}px"></span>`).join('')}
    </div>
    <div class="is-flight" aria-hidden="true">
      <svg class="is-butterfly" viewBox="0 0 120 100" focusable="false">
        <defs>
          <radialGradient id="is-wing-light" cx="50%" cy="66%" r="72%">
            <stop offset="0" stop-color="#fff"/>
            <stop offset=".44" stop-color="#f5eeff"/>
            <stop offset=".8" stop-color="#d9c5ff"/>
            <stop offset="1" stop-color="#b9a4ff"/>
          </radialGradient>
        </defs>
        <g fill="url(#is-wing-light)" stroke="#f5eaff" stroke-width=".8" stroke-linejoin="round">
          <g class="is-wing is-wing-left">
            <path d="M60 54C48 31 37 13 14 11C3 12 10 34 19 46C29 59 47 62 60 54Z"/>
            <path d="M60 54C46 49 24 54 22 68C20 81 35 85 45 77C54 70 57 61 60 54Z"/>
            <path d="M56 53C40 43 30 31 22 20M56 56C43 61 36 66 30 73" fill="none" opacity=".65"/>
          </g>
          <g class="is-wing is-wing-right">
            <path d="M60 54C72 31 83 13 106 11C117 12 110 34 101 46C91 59 73 62 60 54Z"/>
            <path d="M60 54C74 49 96 54 98 68C100 81 85 85 75 77C66 70 63 61 60 54Z"/>
            <path d="M64 53C80 43 90 31 98 20M64 56C77 61 84 66 90 73" fill="none" opacity=".65"/>
          </g>
        </g>
        <path d="M60 65Q56 54 60 47Q64 54 60 65Z" fill="#fff5ff"/>
        <path d="M60 49Q57 42 53 41M60 49Q63 42 67 41" fill="none" stroke="#fff5ff" stroke-width="1" stroke-linecap="round"/>
      </svg>
    </div>
    <div class="is-credit">
      <div class="is-title-line">
        <span class="is-title">芳辰</span>
        <svg class="is-star" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path fill="currentColor" d="M13 0Q12 10 24 11Q12 12 11 24Q11 13 0 13Q11 12 13 0Z"/>
        </svg>
      </div>
      <span class="is-caption" lang="en">INEFFA · SERENE</span>
    </div>
    <button type="button" class="is-skip">跳过 · Esc</button>`;

  const art = stage.querySelector('.is-art');
  if (wallpaperUrl) {
    art.onload = () => stage.classList.add('is-has-art');
    art.src = wallpaperUrl;
  }
  container.append(stage);

  let started = false, swapped = false, finishing = false, disposed = false;
  const timers = new Set();
  const after = (ms, fn) => {
    const id = setTimeout(() => { timers.delete(id); if (!disposed) fn(); }, ms);
    timers.add(id);
  };
  const clearTimers = () => {
    for (const id of timers) clearTimeout(id);
    timers.clear();
  };
  const swap = () => {
    if (swapped || disposed) return;
    swapped = true;
    // Even an immediate skip must cover the old workbench before committing the mode.
    stage.classList.add('is-covered');
    onSwap?.();
  };
  const finish = () => {
    if (finishing || disposed) return;
    finishing = true;
    clearTimers();
    try {
      swap();
    } finally {
      if (!disposed) {
        stage.classList.add('is-leaving');
        after(quiet ? 0 : T_DONE, () => onDone?.());
      }
    }
  };
  const skip = stage.querySelector('.is-skip');
  skip.addEventListener('click', () => {
    if (finishing || disposed || skip.disabled) return;
    skip.disabled = true;
    try { onSkip?.(); } finally { finish(); }
  });
  stage.addEventListener('dblclick', finish);

  return {
    quiet,
    finish,
    start() {
      if (started || finishing || disposed) return;
      started = true;
      stage.classList.add('is-playing');
      if (quiet) {
        after(500, finish);
        swap();
        return;
      }
      after(T_SWAP, swap);
      after(T_EXIT, finish);
    },
    dispose() {
      disposed = true;
      clearTimers();
      art.onload = null;
      stage.remove();
    },
  };
}
