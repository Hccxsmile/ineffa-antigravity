// Clip the foreground out of Mechanical Dream in its native pixel coordinates.
// The same silhouette drives the full-colour card, the CRT and the torn-frame buffer.
const ineffaOverdriveSilhouette = `
  M 393 64 Q 381 44 415 26 L 439 20 L 441 25 Q 462 20 480 41
  L 489 34 498 40 496 49 500 61 503 74 495 77 494 100
  Q 504 113 493 127 L 492 135 Q 504 129 517 142 L 524 151
  Q 531 151 528 160 L 539 161 550 169 572 173 587 169
  Q 592 143 611 130 L 624 127 629 117 649 105 667 116
  L 666 121 Q 696 112 716 124 Q 739 140 729 180
  L 726 204 709 207 698 227 675 240 646 241 626 231
  Q 592 226 584 208 L 566 209 549 204 531 205 513 213
  L 529 219 Q 573 217 585 249 L 592 273
  Q 593 280 598 294 L 606 316 Q 629 339 638 383
  Q 648 403 641 420 L 646 429 641 455 634 469
  L 635 478 632 520 Q 629 540 614 544 Q 600 542 597 531
  L 600 512 608 476 610 470 612 452 608 443 605 424
  L 596 409 592 386 581 351 Q 569 383 569 409
  L 573 447 572 526 Q 574 548 583 567
  Q 611 573 625 609 L 662 704 678 728 677 739
  L 682 746 678 752 Q 708 805 698 822 L 687 840
  Q 668 834 659 814 L 638 757 632 747 633 736
  L 610 694 Q 582 653 571 622 L 531 583 538 604 565 650
  L 564 662 569 669 562 674 Q 591 696 589 722
  Q 562 723 543 697 L 522 676 514 669 526 656 515 638
  Q 477 599 462 567 Q 454 542 456 510 L 447 506 455 497
  Q 418 481 395 453 Q 378 431 381 408 Q 381 388 397 380
  L 388 370 394 360 396 349 Q 401 322 391 294
  Q 373 348 344 392 L 324 425 Q 300 420 285 404
  L 248 411 Q 214 445 185 444 L 168 455 149 459 133 454
  Q 112 463 104 455 L 73 458 Q 58 456 54 444
  Q 54 432 65 426 L 110 426 119 422 133 422 147 416
  L 172 413 186 402 212 393 Q 183 373 155 320 L 146 299
  L 105 288 Q 74 278 70 260 Q 80 244 120 251 L 145 238
  Q 159 232 215 267 Q 243 282 282 265 L 283 246
  L 271 241 268 227 282 199 294 199 Q 299 187 316 185
  L 328 190 333 177 349 165 360 158 369 148 375 152
  L 369 163 378 162 381 169 370 174 379 179 374 185
  L 356 191 348 201 364 209 Q 368 184 389 173 L 403 170
  L 390 157 388 151 376 149 Q 365 138 370 120 L 361 106
  Q 359 88 361 70 L 355 51 347 47 360 43 369 49
  L 383 70 Z`;

let ineffaOverdriveId = 0;

function ineffaOverdrive(container, { splashUrl = '', clipUrl: _clipUrl, onSwap, onDone, onSkip } = {}) {
  const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const id = `io-${++ineffaOverdriveId}`;
  const stage = document.createElement('section');
  stage.className = `io-stage${splashUrl ? '' : ' io-no-splash'}`;
  if (quiet) stage.classList.add('io-quiet');
  stage.setAttribute('aria-label', '歼灭模式');

  function hero(mode) {
    if (!splashUrl) return ineffaBirgitta(`${id}-${mode}`);
    const mask = `${id}-${mode}-mask`;
    const filter = `${id}-edge`;
    const edges = mode === 'holo' ? `
      <filter id="${filter}" x="-3%" y="-3%" width="106%" height="106%" color-interpolation-filters="sRGB">
        <feColorMatrix type="saturate" values="0"/>
        <feConvolveMatrix order="3" kernelMatrix="0 -1 0 -1 4 -1 0 -1 0"
          bias=".07" preserveAlpha="true" result="edge"/>
        <feColorMatrix in="edge" type="matrix"
          values="0 0 0 0 .44  0 0 0 0 .88  0 0 0 0 1  4 0 0 0 -.18"/>
        <feComposite in2="SourceAlpha" operator="in" result="detail"/>
        <feMorphology in="SourceAlpha" operator="dilate" radius="1.25" result="wide"/>
        <feMorphology in="SourceAlpha" operator="erode" radius="1" result="narrow"/>
        <feComposite in="wide" in2="narrow" operator="out" result="rim"/>
        <feFlood flood-color="#65dfff" flood-opacity=".85"/>
        <feComposite in2="rim" operator="in" result="outline"/>
        <feColorMatrix in="SourceGraphic" type="matrix"
          values=".08 0 0 0 .025  .2 0 0 0 .09  .33 0 0 0 .17  0 0 0 .93 0" result="base"/>
        <feMerge><feMergeNode in="base"/><feMergeNode in="detail"/><feMergeNode in="outline"/></feMerge>
      </filter>` : '';
    const art = `<image x="-580" y="-125" width="2048" height="1024" clip-path="url(#${mask})"/>`;
    return `<svg viewBox="38 0 708 860" aria-hidden="true">
      <defs><clipPath id="${mask}"><path d="${ineffaOverdriveSilhouette}"/></clipPath>${edges}</defs>
      <g ${edges ? `filter="url(#${filter})"` : ''}>
        ${art}
      </g>
    </svg>`;
  }

  const tiles = Array.from({ length: 20 }, (_, index) => {
    const top = (index * 37 + 7) % 97;
    const left = (index * 61 + 3) % 100;
    const width = 11 + (index * 17) % 77;
    return `<span style="top:${top}%;left:${left}%;width:${width}px;--drift:${85 + width * 2}px;--delay:-${index * 109}ms"></span>`;
  }).join('');
  const glyphs = [...'歼灭模式'].map((glyph, i) => `<b style="--stamp:${i * 79}ms">${glyph}</b>`).join('');
  stage.innerHTML = `
    <div class="io-crt" aria-hidden="true">
      <div class="io-crt-field">
        <div class="io-crt-raster"></div>
        <div class="io-holo"><div>${hero('holo')}</div></div>
        <div class="io-crt-sweep"></div>
        <div class="io-crt-sync"></div>
      </div>
      <div class="io-crt-glass"></div>
    </div>
    <div class="io-card" aria-hidden="true">
      <div class="io-screen"></div>
      <div class="io-pixels">${tiles}</div>
      <div class="io-composition">
        <div class="io-tv">${splashUrl ? ineffaBirgitta(`${id}-tv`, { compact: true }) : ''}</div>
        <div class="io-hero"><div>${hero('card')}</div></div>
        <div class="io-plate">
          <div class="io-name" data-name="伊涅芙"><b>伊涅芙</b></div>
          <i class="io-screw"></i><i class="io-screw io-screw-small"></i>
          <span class="io-cipher" lang="en">NSJKKF</span>
        </div>
      </div>
      <div class="io-card-glint"></div>
    </div>
    <canvas class="io-effects" aria-hidden="true"></canvas>
    <div class="io-black" aria-hidden="true"><span>${glyphs}</span></div>
    <div class="io-launch" aria-hidden="true"><span>启 动</span></div>
    <div class="io-wipe-light" aria-hidden="true"></div>
    <button type="button" class="io-skip">跳过 · Esc</button>`;

  for (const image of stage.querySelectorAll('image')) image.setAttribute('href', splashUrl);
  // A decoded copy feeds the canvas slices. The supplied packaged asset is the only image source.
  const tearImage = quiet ? null : new Image();
  if (tearImage && splashUrl) {
    tearImage.src = splashUrl;
  } else if (tearImage) {
    const robot = stage.querySelector('.io-hero svg');
    const faceStyle = '<style>.ineffa-bface{display:none}.ineffa-bface[data-bface="fierce"]{display:inline;fill:#72ddff}</style>';
    tearImage.src = `data:image/svg+xml,${encodeURIComponent(robot.outerHTML
      .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')
      .replace('<defs>', `${faceStyle}<defs>`))}`;
  }
  container.append(stage);

  const canvas = stage.querySelector('.io-effects');
  const cipher = stage.querySelector('.io-cipher');
  const skip = stage.querySelector('.io-skip');
  const timers = new Set();
  let frame = 0;
  let started = false;
  let disposed = false;
  let swapped = false;
  let finishing = false;
  let skipNotified = false;

  function after(ms, fn) {
    const timer = setTimeout(() => {
      timers.delete(timer);
      if (!disposed) fn();
    }, ms);
    timers.add(timer);
  }

  function stopFrame() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function stop() {
    stopFrame();
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
  }

  function swap() {
    if (swapped) return;
    swapped = true;
    onSwap?.();
  }

  function finish() {
    if (disposed || finishing) return;
    finishing = true;
    const shardsReady = !quiet && shatter();
    stop();
    // Early exits put up an opaque cover before handing control to the workbench.
    if (!swapped && !quiet) stage.dataset.beat = 'cover';
    stage.classList.add('is-playing');
    try {
      swap();
    } finally {
      if (!disposed) {
        stage.classList.add('is-leaving');
        if (shardsReady) stage.classList.add('is-shattering');
        after(quiet ? 0 : shardsReady ? 560 : 300, () => onDone?.());
      }
    }
  }

  // Exit: the last tunnel frame breaks into pixel blocks that burst outward from the centre,
  // revealing the workbench behind them. Each block is its own compositor animation.
  function shatter() {
    const w = stage.clientWidth, h = stage.clientHeight;
    // Shatter only from the black title beat (or the tunnel, if present); early skips just fade.
    if (!w || !h || !['black', 'ignite'].includes(stage.dataset.beat)) return false;
    let url = '';
    try {
      if (stage.dataset.beat === 'ignite' && canvas.width) {
        // Half-resolution snapshot: the blocks are in flight, and encoding stays fast.
        const small = document.createElement('canvas');
        small.width = Math.round(w / 2); small.height = Math.round(h / 2);
        small.getContext('2d').drawImage(canvas, 0, 0, small.width, small.height);
        url = small.toDataURL('image/jpeg', .8);
      }
    } catch {}
    const layer = document.createElement('div');
    layer.className = 'io-shards';
    layer.setAttribute('aria-hidden', 'true');
    const size = Math.max(56, Math.min(110, Math.round(Math.min(w, h) / 9)));
    const cols = Math.ceil(w / size), rows = Math.ceil(h / size);
    const cx = w / 2, cy = h / 2, far = Math.hypot(cx, cy);
    const tints = ['#7ce2ff', '#c9a8ff', '#ff8ec6'];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * size, y = r * size;
        const dx = x + size / 2 - cx, dy = y + size / 2 - cy;
        const d = Math.hypot(dx, dy) / far;
        const block = document.createElement('i');
        block.style.cssText = `left:${x}px;top:${y}px;width:${size + 1}px;height:${size + 1}px;`
          + (url ? `background-image:url(${url});background-size:${w}px ${h}px;background-position:${-x}px ${-y}px;` : 'background-color:#000;');
        // Deterministic but scattered randomness (no visible diagonal pattern).
        const rand = ((Math.imul(r + 1, 2654435761) ^ Math.imul(c + 7, 40503)) >>> 0) / 4294967296;
        if (rand < .09) {
          const tint = tints[Math.floor(rand * 1000) % 3];
          block.style.backgroundColor = tint;
          block.style.backgroundBlendMode = 'screen';
          block.style.boxShadow = `0 0 18px ${tint}`;
        }
        layer.append(block);
        const push = 260 + 620 * d + rand * 160;
        const angle = Math.atan2(dy, dx) + (rand - .5) * .5;
        const delay = d * 140 + rand * 50;
        block.animate([
          { transform: 'none', opacity: 1 },
          { transform: `translate(${Math.cos(angle) * push}px, ${Math.sin(angle) * push}px) rotate(${(rand - .5) * 120}deg) scale(${.25 + rand * .3})`, opacity: 0 },
        ], { duration: 300 + rand * 80, delay, easing: 'cubic-bezier(.3, .6, .4, 1)', fill: 'both' });
      }
    }
    stage.append(layer);
    return true;
  }

  function skipCut() {
    if (disposed || finishing || skipNotified) return;
    skipNotified = true;
    try {
      onSkip?.();
    } finally {
      finish();
    }
  }

  skip.addEventListener('click', skipCut);
  stage.addEventListener('dblclick', finish);

  function playCanvas(duration, makeDraw) {
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) return;
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (!w || !h) return;
    const scale = Math.min(1, 1100 / w, 650 / h);
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const draw = makeDraw(context, canvas.width, canvas.height);
    const start = performance.now();
    let lastStep = 0;
    const tick = now => {
      const time = Math.min(duration, (now - start) / 1000);
      const step = Math.floor((time + .001) * 60);
      if (step !== lastStep || time === duration) {
        draw(time);
        lastStep = step;
      }
      frame = time < duration ? requestAnimationFrame(tick) : 0;
    };
    draw(0);
    frame = requestAnimationFrame(tick);
  }

  function beat(name) {
    stopFrame();
    stage.dataset.beat = name;
    if (name === 'tear') playCanvas(.25, ineffaOverdriveTear(tearImage, Boolean(splashUrl)));
    if (name === 'ignite') playCanvas(.65, ineffaOverdriveIgnition);
  }

  return {
    quiet,
    finish,
    start() {
      if (started || disposed || finishing) return;
      started = true;
      stage.classList.add('is-playing');
      if (quiet) {
        beat('card');
        cipher.textContent = 'INEFFA';
        after(600, finish);
        swap();
        return;
      }
      beat('scan');
      after(600, () => beat('tear'));
      after(850, () => {
        beat('card');
        const codes = ['KSJQRV', 'IQTVXF', 'INXKLQ', 'INEQKH', 'INEFQF', 'INEFFA'];
        codes.forEach((code, i) => after(165 + i * 68, () => { cipher.textContent = code; }));
      });
      // No light-beam tunnel: the black title beat charges up (启动) and then shatters into pixels.
      after(2100, () => beat('black'));
      after(2620, () => stage.classList.add('is-launch'));
      after(2960, swap);
      after(3040, finish);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      stop();
      skip.removeEventListener('click', skipCut);
      stage.removeEventListener('dblclick', finish);
      stage.remove();
    },
  };
}

function ineffaOverdriveRandom(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function ineffaOverdriveTear(image, hasSplash) {
  return (ctx, width, height) => {
    const buffer = document.createElement('canvas');
    buffer.width = width;
    buffer.height = height;
    const plate = buffer.getContext('2d');
    const scale = Math.min(height * .00102, width * .00082);
    const backdrop = plate.createLinearGradient(0, 0, width * .18, height);
    backdrop.addColorStop(0, '#f5faff');
    backdrop.addColorStop(.49, '#dceaf4');
    backdrop.addColorStop(1, '#8799b6');
    plate.fillStyle = backdrop;
    plate.fillRect(0, 0, width, height);
    plate.fillStyle = '#add9ef';
    for (let i = 0; i < 12; i++) {
      plate.fillRect(width * ((i * 31) % 90) / 100, height * ((i * 17) % 99) / 100, width * (.04 + (i % 3) * .03), height * .017);
    }
    if (image?.complete && image.naturalWidth) {
      plate.save();
      plate.translate(width * .53 - 400 * scale, (height - 860 * scale) * .49);
      plate.scale(scale, scale);
      if (hasSplash) {
        plate.clip(new Path2D(ineffaOverdriveSilhouette));
        plate.drawImage(image, -580, -125, 2048, 1024);
      } else {
        plate.drawImage(image, 12, 42, 760, 760);
      }
      plate.restore();
    }

    const channels = ['#ff1646', '#10eaff'].map(tint => {
      const channel = document.createElement('canvas');
      channel.width = width;
      channel.height = height;
      const raster = channel.getContext('2d');
      raster.drawImage(buffer, 0, 0);
      raster.globalCompositeOperation = 'multiply';
      raster.fillStyle = tint;
      raster.fillRect(0, 0, width, height);
      return channel;
    });
    const line = document.createElement('canvas');
    line.width = 1;
    line.height = 3;
    const raster = line.getContext('2d');
    raster.fillStyle = '#17224332';
    raster.fillRect(0, 1, 1, 1);
    const scanlines = ctx.createPattern(line, 'repeat');

    let last = -1;
    return time => {
      const sliceFrame = Math.floor(time * 38);
      if (last === sliceFrame) return;
      last = sliceFrame;
      const random = ineffaOverdriveRandom(800 + sliceFrame * 111);
      const phase = time / .25;
      const force = .17 + .5 * Math.sin(Math.PI * Math.min(1, phase + .16));
      ctx.fillStyle = '#111930';
      ctx.fillRect(0, 0, width, height);
      for (let y = 0; y < height;) {
        const band = Math.min(height - y, 2 + Math.floor(height * (.008 + random() * .095)));
        const dx = (random() - .5) * width * force;
        const stretch = 1.22 + random() * force * 1.8;
        const x = dx - width * (stretch - 1) / 2;
        ctx.drawImage(buffer, 0, y, width, band, x, y, width * stretch, band);
        const shift = (6 + random() * width * .11) * (1 - phase * .55);
        ctx.globalAlpha = .6;
        ctx.drawImage(channels[0], 0, y, width, band, x + shift, y, width * stretch, band);
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = .88;
        ctx.drawImage(channels[1], 0, y, width, band, x - shift, y, width * stretch, band);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = ['#f77cb170', '#6eeaff80', '#fffaff9a', '#24264e80'][sliceFrame % 4];
        const streak = random() * width;
        ctx.fillRect(streak - width * .25, y, width * (.18 + random() * .83), Math.min(band, 1 + height * .018 * random()));
        if (random() > .68) {
          ctx.fillStyle = random() > .5 ? '#301124cc' : '#f3faffd9';
          ctx.fillRect(streak * .7 - width * .2, y, width * .75, band * .38);
        }
        y += band;
      }
      ctx.fillStyle = `rgba(13,22,54,${Math.max(0, .56 - phase * 1.5)})`;
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = scanlines;
      ctx.fillRect(0, 0, width, height);
    };
  };
}

function ineffaOverdriveIgnition(ctx, width, height) {
  const random = ineffaOverdriveRandom(2731);
  const radius = Math.hypot(width, height) / 2;
  const cx = width * .5;
  const cy = height * .49;
  const colours = ['#6af4e5', '#2ea8ff', '#a9b7ff', '#ff83bc', '#bbebff', '#f2fdff'];
  const rays = Array.from({ length: 132 }, (_, i) => {
    const angle = (i + random() * .88) / 132 * Math.PI * 2;
    return {
      x: Math.cos(angle), y: Math.sin(angle), seed: random(),
      width: .0012 + random() ** 2 * .033, speed: .82 + random() * 1.5,
      colour: colours[Math.floor(random() * colours.length)],
    };
  });
  const shards = Array.from({ length: 29 }, (_, i) => ({
    angle: i * Math.PI * 2 / 29 + random() * .19,
    length: .12 + random() ** 1.8 * .75,
    thickness: .002 + random() ** 1.4 * .027,
    jag: (random() - .5) * .19,
    colour: colours[i % colours.length],
  }));
  const arcs = [-2.6, -1.35, .28, 1.92].map((angle, i) => ({
    x: Math.cos(angle), y: Math.sin(angle), power: [.74, .56, .87, .69][i],
  }));
  function glow(size, strength, centre = '#fff') {
    const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, size));
    gradient.addColorStop(0, centre);
    gradient.addColorStop(.11, '#deeaff');
    gradient.addColorStop(.28, '#778affab');
    gradient.addColorStop(.65, '#325ad52d');
    gradient.addColorStop(1, '#4976ff00');
    ctx.globalAlpha = strength;
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  }

  return time => {
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#070b1c';
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'lighter';
    const burst = Math.min(1, time / .17);
    const tunnel = Math.max(0, (time - .105) / .545);
    glow(radius * (.43 + burst * .65), Math.max(.10, .48 + burst * .39 - tunnel * 1.34), '#d1edff');

    if (time < .24) {
      const reach = radius * (.06 + .93 * (1 - (1 - burst) ** 2));
      const charge = Math.min(1, time * 62 + .1) * (1 - Math.max(0, (time - .13) / .11));
      ctx.globalAlpha = charge;
      for (const shard of shards) {
        const { angle, length, thickness, jag, colour } = shard;
        const distance = reach * length;
        const x = Math.cos(angle);
        const y = Math.sin(angle);
        const bend = distance * jag;
        const spread = reach * thickness;
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.moveTo(cx - y * spread, cy + x * spread);
        ctx.lineTo(cx + x * distance * .51 - y * bend, cy + y * distance * .51 + x * bend);
        ctx.lineTo(cx + x * distance * .36 + y * spread, cy + y * distance * .36 - x * spread);
        ctx.lineTo(cx + x * distance, cy + y * distance);
        ctx.lineTo(cx + x * distance * .7 + y * (bend + spread), cy + y * distance * .7 - x * (bend + spread));
        ctx.lineTo(cx + y * spread, cy - x * spread);
        ctx.fill();
      }

      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      for (const {x, y, power} of arcs) {
        const length = reach * power;
        ctx.beginPath();
        for (const [forward, sideways] of [[0, 0], [.27, -.018], [.31, .027], [.52, .048], [.48, .091], [.72, .075], [.81, .12], [1, .143]]) {
          ctx.lineTo(cx + length * (x * forward - y * sideways), cy + length * (y * forward + x * sideways));
        }
        ctx.lineWidth = Math.max(2, reach * .018);
        ctx.globalAlpha = charge * .22;
        ctx.strokeStyle = '#559aff';
        ctx.stroke();
        ctx.lineWidth = Math.max(1, reach * .004);
        ctx.globalAlpha = charge * .94;
        ctx.strokeStyle = '#e8ffff';
        ctx.stroke();
      }
    }

    if (tunnel > 0) {
      const focusX = cx + Math.sin(tunnel * 6.3) * width * .046;
      const focusY = cy + Math.sin(tunnel * 5) * height * .087;
      const rush = Math.min(1, tunnel * 7);
      for (const ray of rays) {
        const { x, y, seed, width: size, speed, colour } = ray;
        const travel = seed + tunnel * speed * (1.2 + tunnel);
        const depth = travel % 1;
        const near = radius * (.028 + depth ** 2.6 * 1.3);
        const far = near + radius * (.28 + depth * .95) * rush;
        const spread = radius * size * (.24 + depth * 1.45);
        const strength = rush * Math.min(1, depth * 11) * (.44 + depth * .54);
        ctx.fillStyle = colour;
        ctx.globalAlpha = strength * .46;
        ctx.beginPath();
        ctx.moveTo(focusX + x * near, focusY + y * near);
        ctx.lineTo(focusX + x * far - y * spread, focusY + y * far + x * spread);
        ctx.lineTo(focusX + x * (far + radius * .14) + y * spread, focusY + y * (far + radius * .14) - x * spread);
        ctx.fill();
        ctx.globalAlpha = strength;
        ctx.beginPath();
        ctx.moveTo(focusX + x * near, focusY + y * near);
        ctx.lineTo(focusX + x * far - y * spread * .26, focusY + y * far + x * spread * .26);
        ctx.lineTo(focusX + x * (far + radius * .1) + y * spread * .18, focusY + y * (far + radius * .1) - x * spread * .18);
        ctx.fill();
      }
    }

    const pulse = Math.max(0, 1 - Math.abs(time - .055) / .08);
    const handoff = Math.max(0, 1 - Math.abs(time - .455) / .059);
    if (pulse || handoff) {
      glow(radius * (.1 + .36 * pulse + .41 * handoff), .74 * pulse + .84 * handoff);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  };
}

