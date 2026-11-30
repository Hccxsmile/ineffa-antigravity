// Birgitta, Ineffa's little TV companion, drawn as an SVG with pixel-face expressions.
// Expressions: smile, fierce, love, thinking, search, sleepy, failed (toggled with data-expression in CSS).
function ineffaBirgitta(uid, { compact = false, embedded = false } = {}) {
  const px = rects => {
    const shapes = rects.map(([x, y, w, h]) =>
      `<rect x="${(28 + x * 2).toFixed(1)}" y="${(33 + y * 2).toFixed(1)}" width="${(w * 2).toFixed(1)}" height="${(h * 2).toFixed(1)}" rx="0.7"/>`
    ).join('');
    return `${shapes}<g class="ineffa-bface-core">${shapes}</g>`;
  };
  const smileEyes = px([[5, 6, 5, 4.2], [22, 6, 5, 4.2]]);
  const smileMouth = px([[12, 15, 8, 1.5], [10.8, 13.9, 1.5, 1.3], [19.7, 13.9, 1.5, 1.3]]);
  const fiercePx = px([
    [5, 4, 2.1, 2.1], [7, 6, 2.1, 2.1], [9, 8, 2.1, 2.1], [7, 10, 2.1, 2.1], [5, 12, 2.1, 2.1],
    [12, 5, 1.1, 1.1], [12, 7.2, 1.1, 1.1],
    [25, 4, 2.1, 2.1], [23, 6, 2.1, 2.1], [21, 8, 2.1, 2.1], [23, 10, 2.1, 2.1], [25, 12, 2.1, 2.1],
    [19, 5, 1.1, 1.1], [19, 7.2, 1.1, 1.1],
    [13, 13, 6, 4], [11.8, 14, 1.2, 2], [19, 14, 1.2, 2],
  ]);
  const loveEyes = px([
    [5, 9, 2, 2], [7, 7, 3, 2], [10, 9, 2, 2],
    [20, 9, 2, 2], [22, 7, 3, 2], [25, 9, 2, 2],
    [12, 15, 2, 1.5], [14, 16, 1.5, 1.5], [15.5, 15, 1, 1.5], [16.5, 16, 1.5, 1.5], [18, 15, 2, 1.5],
  ]);
  const loveHeart = px([[25, 2, 1.6, 1.5], [27.5, 2, 1.6, 1.5], [24.5, 3.2, 5, 1.6], [25.5, 4.8, 3, 1.4], [26.5, 6.2, 1.1, 1.2]]);
  const dizzyPx = px([
    [4, 5, 7, 1.5], [9.5, 5, 1.5, 7], [4, 10.5, 7, 1.5], [4, 6.5, 1.5, 4], [6.4, 7.4, 2.2, 2.1],
    [21, 5, 7, 1.5], [26.5, 5, 1.5, 7], [21, 10.5, 7, 1.5], [21, 6.5, 1.5, 4], [23.4, 7.4, 2.2, 2.1],
    [12, 15.5, 2.5, 1.5], [14.5, 14.3, 3, 1.5], [17.5, 15.5, 2.5, 1.5],
  ]);
  const radarPx = px([
    [7, 5, 1.9, 7], [4.4, 7.6, 7, 1.9],
    [23.2, 5, 1.9, 7], [20.6, 7.6, 7, 1.9],
    [2, 2, 3, 1.2], [2, 2, 1.2, 3],
    [27, 2, 3, 1.2], [28.8, 2, 1.2, 3],
    [13, 15.5, 6, 1.5],
  ]);
  const sleepyEyes = px([[5, 9.5, 6, 1.9], [21, 9.5, 6, 1.9], [14, 15, 4, 1.5]]);
  const sleepyZ = px([[24, 2, 4, 1.1], [26, 3.1, 1.3, 1.1], [24.8, 4.2, 1.3, 1.1], [24, 5.3, 4, 1.1]]);
  const failedPx = px([
    [5, 5, 2, 2], [9, 5, 2, 2], [7, 7, 2, 2], [5, 9, 2, 2], [9, 9, 2, 2],
    [21, 5, 2, 2], [25, 5, 2, 2], [23, 7, 2, 2], [21, 9, 2, 2], [25, 9, 2, 2],
    [14.5, 13.5, 3, 1.5], [13, 15, 6, 1.6],
  ]);
  const wheelSvg = compact ? ''
    : `<ellipse cx="60" cy="91" rx="23" ry="17" fill="#1e242e" stroke="#0d121a" stroke-width="2"/>`
      + `<path d="M40 93l4-2M44 99l3-3M50 104l2-4M57 106l1-4M64 106l-1-4M71 103l-2-4M77 98l-3-3M80 92l-4-2" stroke="#6d7b91" stroke-width="1.6" stroke-linecap="round"/>`
      + `<ellipse cx="60" cy="88" rx="14" ry="10.5" fill="#efe7d6" stroke="#18202c" stroke-width="1.5"/>`
      + `<ellipse cx="60" cy="86.5" rx="9" ry="6.5" fill="#5b412e" stroke="#18202c" stroke-width="1.3"/>`
      + `<polygon points="60,82 64,87 60,90 56,87" fill="#dfbe88"/>`
      + `<path d="M36 78 C36 86, 43 93, 49 94 L50 84 C45 83, 42 79, 41 75 Z" fill="#286da8" stroke="#102038" stroke-width="1.6"/>`
      + `<path d="M84 78 C84 86, 77 93, 71 94 L70 84 C75 83, 78 79, 79 75 Z" fill="#286da8" stroke="#102038" stroke-width="1.6"/>`
      + `<circle cx="46" cy="86" r="1.5" fill="#ebd09e"/><circle cx="74" cy="86" r="1.5" fill="#ebd09e"/>`;
  const vb = compact ? '7 10 106 80' : '0 0 120 120';
  const tilt = compact ? 'rotate(-2.5 60 50)' : 'rotate(-4.5 60 60)';
  const frame = embedded ? 'g' : 'svg';
  const viewport = embedded ? '' : ` viewBox="${vb}" focusable="false"`;
  return `<${frame} class="ineffa-birgitta-svg"${viewport} aria-hidden="true">`
    + `<defs>`
    + `<linearGradient id="inb-dome-${uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#54a7e0"/><stop offset="52%" stop-color="#2b71ad"/><stop offset="100%" stop-color="#194675"/></linearGradient>`
    + `<linearGradient id="inb-bez-${uid}" x1="0.85" y1="0.05" x2="0.15" y2="0.95"><stop offset="0%" stop-color="#fff8e8"/><stop offset="32%" stop-color="#f2dcb4"/><stop offset="76%" stop-color="#c9ab7c"/><stop offset="100%" stop-color="#967a52"/></linearGradient>`
    + `<linearGradient id="inb-crt-${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#292235"/><stop offset="100%" stop-color="#161220"/></linearGradient>`
    + `<linearGradient id="inb-ear-${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f7e4be"/><stop offset="60%" stop-color="#cca977"/><stop offset="100%" stop-color="#8d6f46"/></linearGradient>`
    + `</defs>`
    + `<g class="ineffa-birgitta-body" transform="${tilt}">`
    + wheelSvg
    + `<rect x="11" y="46" width="9" height="22" rx="4" fill="#2a3140" stroke="#101722" stroke-width="1.6"/>`
    + `<rect x="7.5" y="49" width="5.5" height="16" rx="2.8" fill="url(#inb-ear-${uid})" stroke="#101722" stroke-width="1.5"/>`
    + `<rect x="14" y="51" width="2.8" height="3.5" rx="0.8" fill="#dfc18d"/><rect x="14" y="59" width="2.8" height="3.5" rx="0.8" fill="#dfc18d"/>`
    + `<rect x="100" y="46" width="9" height="22" rx="4" fill="#2a3140" stroke="#101722" stroke-width="1.6"/>`
    + `<rect x="107" y="49" width="5.5" height="16" rx="2.8" fill="url(#inb-ear-${uid})" stroke="#101722" stroke-width="1.5"/>`
    + `<rect x="103.2" y="51" width="2.8" height="3.5" rx="0.8" fill="#dfc18d"/><rect x="103.2" y="59" width="2.8" height="3.5" rx="0.8" fill="#dfc18d"/>`
    + `<rect class="ineffa-birgitta-shell" x="21" y="12" width="78" height="52" rx="20" fill="url(#inb-dome-${uid})" stroke="#102036" stroke-width="2"/>`
    + `<path d="M35 18 H85" stroke="#163456" stroke-width="3.6" stroke-linecap="round"/>`
    + `<path d="M36 17.5 H84" stroke="#7dc3f4" stroke-opacity="0.55" stroke-width="1" stroke-linecap="round"/>`
    + `<ellipse cx="60" cy="18" rx="8.5" ry="3.6" fill="#263547" stroke="#8cc8f2" stroke-width="1.1"/>`
    + `<circle cx="30" cy="21" r="1.6" fill="#f0d5a0"/><circle cx="90" cy="21" r="1.6" fill="#f0d5a0"/>`
    + `<rect class="ineffa-birgitta-bezel" x="18" y="23" width="84" height="63" rx="18" fill="url(#inb-bez-${uid})" stroke="#1a1824" stroke-width="2"/>`
    + `<path d="M32 26.5 H86 C93 26.5, 97.5 31, 98.5 37" fill="none" stroke="#ffffff" stroke-opacity="0.65" stroke-width="2.2" stroke-linecap="round"/>`
    + `<rect x="26" y="30.5" width="68" height="48" rx="12" fill="url(#inb-crt-${uid})" stroke="#0f0c18" stroke-width="1.8"/>`
    + `<path d="M30 36 H90 M30 42 H90 M30 48 H90 M30 54 H90 M30 60 H90 M30 66 H90 M30 72 H90" stroke="#ffffff" stroke-opacity="0.04" stroke-width="1"/>`
    + `<path d="M31 35 C42 33, 62 33, 76 34.5" fill="none" stroke="#ffffff" stroke-opacity="0.13" stroke-width="2" stroke-linecap="round"/>`
    + `<g class="ineffa-bface" data-bface="smile"><g class="ineffa-bface-blink">${smileEyes}</g>${smileMouth}</g>`
    + `<g class="ineffa-bface" data-bface="fierce">${fiercePx}</g>`
    + `<g class="ineffa-bface" data-bface="love">${loveEyes}<g class="ineffa-bface-heart">${loveHeart}</g></g>`
    + `<g class="ineffa-bface" data-bface="thinking">${dizzyPx}</g>`
    + `<g class="ineffa-bface" data-bface="search">${radarPx}</g>`
    + `<g class="ineffa-bface" data-bface="sleepy">${sleepyEyes}<g class="ineffa-bface-z">${sleepyZ}</g></g>`
    + `<g class="ineffa-bface" data-bface="failed">${failedPx}</g>`
    + `</g></${frame}>`;
}
