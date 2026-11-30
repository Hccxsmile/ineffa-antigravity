// Ineffa's iris mark, drawn flat in the style of her character art:
// a white vertical pupil, two white rings, three white points and a warm crescent below.
// Shared by the opening scene, the composer badge and the title bar controls.
function ineffaIris(uid, { detail = 'full' } = {}) {
  const id = name => `ineffa-iris-${name}-${uid}`;
  const full = detail === 'full';
  return `<svg class="ineffa-iris" viewBox="-100 -100 200 200" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="${id('fill')}" x1="0" y1="-1" x2="0" y2="1" gradientUnits="objectBoundingBox">
      <stop offset="0" stop-color="#132a52"/>
      <stop offset=".38" stop-color="#2f6fc0"/>
      <stop offset=".72" stop-color="#6db8ea"/>
      <stop offset="1" stop-color="#bfe8fb"/>
    </linearGradient>
    <radialGradient id="${id('glow')}" cx="0" cy="58" r="34" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#fff4d8"/>
      <stop offset=".55" stop-color="#f2cf98"/>
      <stop offset="1" stop-color="#f2cf98" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="${id('clip')}"><ellipse rx="80" ry="92"/></clipPath>
  </defs>
  <g class="ineffa-iris-body">
    <ellipse rx="84" ry="96" fill="#0d1d36"/>
    <ellipse rx="80" ry="92" fill="url(#${id('fill')})"/>
    <g clip-path="url(#${id('clip')})">
      <path d="M-90 -18 C-50 -58 50 -58 90 -18 L90 -100 L-90 -100Z" fill="#0d1d36" opacity=".62"/>
      <ellipse class="ineffa-iris-crescent" cy="60" rx="34" ry="22" fill="url(#${id('glow')})"/>
    </g>
  </g>
  <g class="ineffa-iris-rings" fill="none" stroke="#f4fbff">
    <ellipse class="ineffa-iris-ring-a" rx="63" ry="74" stroke-width="${full ? 2.6 : 5}"/>
    ${full ? '<ellipse class="ineffa-iris-ring-b" rx="45" ry="56" stroke-width="1.8" stroke-opacity=".85"/>' : ''}
  </g>
  <g class="ineffa-iris-points" fill="#ffffff">
    <circle cx="0" cy="-74" r="${full ? 7.5 : 11}"/>
    <circle cx="-61" cy="14" r="${full ? 7.5 : 11}"/>
    <circle cx="61" cy="14" r="${full ? 7.5 : 11}"/>
  </g>
  ${full ? '<circle class="ineffa-iris-spark" cy="60" r="6" fill="#fffaf0"/>' : ''}
  <g class="ineffa-iris-pupil">
    <ellipse rx="${full ? 22 : 26}" ry="${full ? 34 : 38}" fill="#0f2443"/>
    <ellipse rx="${full ? 17 : 19}" ry="${full ? 29 : 31}" fill="#ffffff"/>
  </g>
  ${full ? '<path class="ineffa-iris-gloss" d="M-66 -40 A72 84 0 0 1 -22 -76" fill="none" stroke="#e9f8ff" stroke-width="4" stroke-linecap="round" opacity=".7"/>' : ''}
</svg>`;
}
