// OS version themes. One entry per ByteTime OS release, named after a sweet, A to Z.
// Each theme supplies every custom property from :root in shell.css (except --font),
// gradient defs for its logo, the logo itself, a wallpaper and a flat Low quality wallpaper.
// This module has no DOM access so it can be imported anywhere.
//
// Id rules: logo gradients live in `defs` and use ids that start with `logo-<id>-`.
// Wallpaper ids start with `wp-<id>-`. Decorative wallpaper parts carry class `wp-detail`
// so Medium quality can hide them.

const SVG_NS = 'xmlns="http://www.w3.org/2000/svg"';
const logoSvg = (body) => `<svg viewBox="0 0 32 32" ${SVG_NS} aria-hidden="true">${body}</svg>`;
const wpSvg = (body) => `<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" ${SVG_NS}>${body}</svg>`;

// Small deterministic random generator so wallpapers render the same every time.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const n = (v) => Math.round(v);

// Linear gradient helper. stops is a list of [offset, color] or [offset, color, opacity].
function lin(id, stops, dir = 'x1="0" y1="0" x2="0" y2="1"') {
  const s = stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a !== undefined ? ` stop-opacity="${a}"` : ''}/>`).join('');
  return `<linearGradient id="${id}" ${dir}>${s}</linearGradient>`;
}
function rad(id, stops, attrs = 'cx="0.5" cy="0.5" r="0.5"') {
  const s = stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a !== undefined ? ` stop-opacity="${a}"` : ''}/>`).join('');
  return `<radialGradient id="${id}" ${attrs}>${s}</radialGradient>`;
}

// Many short random strokes in one path, drawn with round caps (sprinkles, seeds, petals).
function specks(r, count, x0, y0, w, h, len) {
  let d = '';
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI;
    d += `M${n(x0 + r() * w)} ${n(y0 + r() * h)}l${n(Math.cos(a) * len)} ${n(Math.sin(a) * len)}`;
  }
  return d;
}

// Edge made of round bumps, left to right, starting at x0.
function scallops(x0, y, step, amp) {
  let d = `M${x0} ${y}`;
  for (let x = x0; x < 1600; x += step) d += ` Q${x + step / 2} ${y - amp * 2} ${x + step} ${y}`;
  return d;
}
// Drippy edge, right to left, starting at x 1600 + step and height y, in relative commands.
// lens are drip lengths (0 for none). Ends a little left of x 0.
function dripEdge(y, lens, step) {
  const a = n(step * 0.35);
  const b = n(step * 0.27);
  const c = step - a - b;
  let d = ` L${1600 + step} ${y}`;
  let i = 0;
  for (let x = 1600 + step; x > -step; x -= step) {
    const L = lens[i++ % lens.length];
    d += `q${-n(a / 2)} 6 ${-a} 0` + (L > 0 ? `c0 ${L} ${-b} ${L} ${-b} 0` : `h${-b}`) + `q${-n(c / 2)} -6 ${-c} 0`;
  }
  return d;
}

// Spiral made of half circles that grow by s each half turn, centered near 0,0.
function spiral(s, halfTurns) {
  let d = 'M0 0';
  for (let i = 1; i <= halfTurns; i++) {
    const r = i * s;
    d += ` a${r} ${r} 0 0 1 ${(i % 2 ? 2 : -2) * r} 0`;
  }
  return d;
}

/* ------------------------------------------------------------------ Apricot */
// A warm morning sky over layered rolling hills (the original release).
function apricotWallpaper() {
  return `
  <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="wp-apricot-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#5d9be8"/>
        <stop offset="0.45" stop-color="#9cc7f0"/>
        <stop offset="0.75" stop-color="#ffd9a8"/>
        <stop offset="1" stop-color="#ffb877"/>
      </linearGradient>
      <radialGradient id="wp-apricot-sun" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stop-color="#fff6dc"/>
        <stop offset="0.35" stop-color="#ffe2a3" stop-opacity="0.9"/>
        <stop offset="1" stop-color="#ffcf87" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="wp-apricot-h1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fcf7a"/><stop offset="1" stop-color="#6ea852"/></linearGradient>
      <linearGradient id="wp-apricot-h2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7dbb55"/><stop offset="1" stop-color="#4f8f37"/></linearGradient>
      <linearGradient id="wp-apricot-h3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5fa63f"/><stop offset="1" stop-color="#3a7426"/></linearGradient>
      <linearGradient id="wp-apricot-h4" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b9233"/><stop offset="1" stop-color="#2b5c1b"/></linearGradient>
    </defs>
    <rect width="1600" height="1000" fill="url(#wp-apricot-sky)"/>
    <circle class="wp-detail" cx="1180" cy="560" r="260" fill="url(#wp-apricot-sun)"/>
    <g class="wp-detail" fill="#ffffff" opacity="0.75">
      <ellipse cx="300" cy="180" rx="140" ry="26"/><ellipse cx="380" cy="160" rx="90" ry="30"/>
      <ellipse cx="980" cy="250" rx="170" ry="22"/><ellipse cx="1060" cy="232" rx="80" ry="24"/>
      <ellipse cx="1420" cy="140" rx="110" ry="18"/>
    </g>
    <path d="M0 640 C 220 560 420 600 640 620 S 1100 540 1600 600 V1000 H0Z" fill="url(#wp-apricot-h1)" opacity="0.85"/>
    <path d="M0 720 C 260 640 520 700 760 690 S 1260 620 1600 700 V1000 H0Z" fill="url(#wp-apricot-h2)"/>
    <path d="M0 820 C 300 740 600 800 900 780 S 1400 720 1600 790 V1000 H0Z" fill="url(#wp-apricot-h3)"/>
    <path d="M0 920 C 400 850 800 900 1100 880 S 1500 860 1600 880 V1000 H0Z" fill="url(#wp-apricot-h4)"/>
    <g class="wp-detail" fill="#f59b3a">
      <circle cx="210" cy="905" r="6"/><circle cx="232" cy="912" r="5"/><circle cx="1330" cy="868" r="6"/>
      <circle cx="1352" cy="874" r="4.5"/><circle cx="720" cy="890" r="5"/>
    </g>
  </svg>`;
}

/* ------------------------------------------------------------------ Baklava */
// Rows of diamond cut pastry, each piece made of flaky golden layers, on dark honey syrup.
function baklavaWallpaper() {
  const layers = [[0, '#c98428'], [0.1, '#d89a3a']];
  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    const mix = (a, b) => n(a + (b - a) * t).toString(16).padStart(2, '0');
    const tone = `#${mix(0xfa, 0xd8)}${mix(0xdc, 0x9c)}${mix(0x94, 0x3c)}`;
    const o = 0.1 + i * 0.081;
    layers.push([o.toFixed(3), tone], [(o + 0.063).toFixed(3), tone], [(o + 0.063).toFixed(3), '#b8761e'], [(o + 0.081).toFixed(3), '#b8761e']);
  }
  const dia = (cx, cy) => `M${cx} ${cy - 56}L${cx + 94} ${cy}L${cx} ${cy + 56}L${cx - 94} ${cy}Z`;
  const centers = [[100, 62], [0, 0], [200, 0], [0, 124], [200, 124]];
  const pieces = centers.map(([x, y]) => `<path d="${dia(x, y)}" fill="url(#wp-baklava-layer)"/><path d="${dia(x, y)}" fill="url(#wp-baklava-puff)"/>`).join('');
  const crumbs = centers.map(([x, y]) =>
    `<g fill="#7fb03e"><circle cx="${x - 8}" cy="${y - 38}" r="5"/><circle cx="${x + 6}" cy="${y - 42}" r="4"/><circle cx="${x + 2}" cy="${y - 32}" r="3.5" fill="#a8d060"/><circle cx="${x - 16}" cy="${y - 30}" r="3" fill="#5a8a26"/></g>` +
    `<path d="M${x - 84} ${y - 4}L${x - 2} ${y - 53}" stroke="#fff6d0" stroke-width="3" stroke-linecap="round" opacity="0.6"/>`
  ).join('');
  return wpSvg(`<defs>
    ${lin('wp-baklava-bg', [[0, '#7a4808'], [1, '#3a1e02']])}
    ${lin('wp-baklava-layer', layers)}
    ${rad('wp-baklava-puff', [[0, '#fff4d0', 0.45], [0.6, '#fff4d0', 0], [1, '#5a3000', 0.35]], 'cx="0.4" cy="0.3" r="0.7"')}
    <pattern id="wp-baklava-tile" width="200" height="124" patternUnits="userSpaceOnUse" patternTransform="scale(1.8)">${pieces}</pattern>
    <pattern id="wp-baklava-crumb" width="200" height="124" patternUnits="userSpaceOnUse" patternTransform="scale(1.8)">${crumbs}</pattern>
    ${rad('wp-baklava-glow', [[0, '#fff2c0', 0.55], [1, '#ffd060', 0]])}
    ${rad('wp-baklava-vig', [[0.45, '#2a1400', 0], [1, '#2a1400', 0.75]], 'cx="0.5" cy="0.4" r="0.75"')}
    ${lin('wp-baklava-sheen', [[0, '#ffffff', 0], [0.5, '#fff8dc', 0.28], [1, '#ffffff', 0]], 'x1="0" y1="0" x2="1" y2="0"')}
  </defs>
  <rect width="1600" height="1000" fill="url(#wp-baklava-bg)"/>
  <rect width="1600" height="1000" fill="url(#wp-baklava-tile)"/>
  <rect class="wp-detail" width="1600" height="1000" fill="url(#wp-baklava-crumb)"/>
  <ellipse class="wp-detail" cx="560" cy="260" rx="700" ry="380" fill="url(#wp-baklava-glow)"/>
  <rect class="wp-detail" x="-200" y="380" width="2200" height="150" fill="url(#wp-baklava-sheen)" transform="rotate(-18 800 500)"/>
  <rect width="1600" height="1000" fill="url(#wp-baklava-vig)"/>`);
}

/* ------------------------------------------------------------------ Churro */
// Cinnamon sugar dunes at a caramel sunset, ridged like a churro, with sugar sparkles.
function churroWallpaper() {
  const crests = [
    'M0 660 C 160 610 300 570 400 560 C 450 585 500 620 560 650 C 720 600 860 570 1000 560 C 1060 590 1110 620 1170 650 C 1330 600 1470 590 1600 610',
    'M0 740 C 120 700 220 670 300 660 C 360 690 420 720 480 750 C 680 690 840 660 980 650 C 1040 690 1100 720 1160 745 C 1340 700 1480 690 1600 700',
    'M0 850 C 200 800 380 770 520 760 C 590 790 650 820 720 850 C 920 800 1080 770 1240 765 C 1310 800 1370 830 1430 860 C 1500 840 1560 830 1600 830',
    'M0 950 C 260 910 520 890 760 880 C 840 905 900 925 960 945 C 1160 910 1380 895 1600 900',
  ];
  const fills = ['wp-churro-d1', 'wp-churro-d2', 'wp-churro-d3', 'wp-churro-d4'];
  const dunes = crests.map((c, i) =>
    `<path d="${c} V1000 H0Z" fill="url(#${fills[i]})"/>` +
    `<g fill="none" stroke="#ffe2b0" stroke-width="${4 - i * 0.5}" opacity="0.28"><use href="#wp-churro-c${i}" y="16"/><use href="#wp-churro-c${i}" y="34"/><use href="#wp-churro-c${i}" y="54"/></g>`
  ).join('');
  const crestDefs = crests.map((c, i) => `<path id="wp-churro-c${i}" d="${c}"/>`).join('');
  const r = rng(7);
  let stars = '';
  for (let i = 0; i < 26; i++) {
    const k = 0.5 + r() * 1.2;
    const a = n(2 * k);
    const b = n(7 * k);
    stars += `M${n(r() * 1600)} ${n(r() * 960 - 9 * k)}l${a} ${b} ${b} ${a} -${b} ${a} -${a} ${b} -${a} -${b} -${b} -${a} ${b} -${a}z`;
  }
  let rays = '';
  for (let a = -80; a <= 80; a += 20) {
    rays += `<path d="M0 0 L-60 -900 L60 -900Z" transform="translate(1120 560) rotate(${a})"/>`;
  }
  return wpSvg(`<defs>
    ${lin('wp-churro-sky', [[0, '#4a2018'], [0.35, '#94452a'], [0.62, '#e08a4a'], [0.85, '#ffc888']])}
    ${rad('wp-churro-sun', [[0, '#fff6dc'], [0.3, '#ffe0a0', 0.9], [1, '#ffb060', 0]])}
    ${lin('wp-churro-d1', [[0, '#d89458'], [1, '#b06a34']])}
    ${lin('wp-churro-d2', [[0, '#c07a40'], [1, '#93501f']])}
    ${lin('wp-churro-d3', [[0, '#a25e2c'], [1, '#73391a']])}
    ${lin('wp-churro-d4', [[0, '#82441e'], [1, '#55270e']])}
    ${crestDefs}
  </defs>
  <rect width="1600" height="1000" fill="url(#wp-churro-sky)"/>
  <g class="wp-detail" fill="#fff0c8" opacity="0.07">${rays}</g>
  <circle class="wp-detail" cx="1120" cy="560" r="300" fill="url(#wp-churro-sun)"/>
  <circle cx="1120" cy="560" r="70" fill="#ffe8b8"/>
  ${dunes}
  <path class="wp-detail" d="${stars}" fill="#fffaf0" opacity="0.85"/>`);
}

/* ------------------------------------------------------------------ Dango */
// Pink spring sky over matcha tea terraces, with a three ball dango skewer as the sun.
function dangoWallpaper() {
  const hills = [
    { cx: 1180, top: 560, w: 760, a: '#bcd98e', b: '#8ab65a', rows: '#5e8e34' },
    { cx: 360, top: 620, w: 720, a: '#a2c86c', b: '#6e9c3e', rows: '#4a7a24' },
    { cx: 880, top: 780, w: 1180, a: '#84b250', b: '#4e7c28', rows: '#335a16' },
  ];
  const mound = (cx, top, w) => `M${cx - w} 1000 C${cx - w + 80} ${top + 120} ${cx - 260} ${top} ${cx} ${top} C${cx + 260} ${top} ${cx + w - 80} ${top + 120} ${cx + w} 1000Z`;
  let body = '';
  let defs = '';
  hills.forEach((h, i) => {
    const id = `wp-dango-h${i}`;
    defs += lin(id, [[0, h.a], [1, h.b]]) + `<clipPath id="${id}c"><path d="${mound(h.cx, h.top, h.w)}"/></clipPath>`;
    let rows = '';
    for (let k = 1; k < 7; k++) rows += `<path d="${mound(h.cx, h.top + k * 56, h.w - k * 12).slice(0, -1)}"/>`;
    body += `<path d="${mound(h.cx, h.top, h.w)}" fill="url(#${id})"/>` +
      `<g clip-path="url(#${id}c)" fill="none" stroke="${h.rows}" stroke-width="16" stroke-linecap="round" opacity="0.35">${rows}</g>`;
  });
  const r = rng(11);
  const petals = `<path d="${specks(r, 14, 0, 0, 1600, 700, 7)}" stroke="#f8a8c4"/><path d="${specks(r, 7, 0, 0, 1600, 700, 7)}" stroke="#ffffff"/>`;
  return wpSvg(`<defs>
    ${lin('wp-dango-sky', [[0, '#f2a8c2'], [0.45, '#fcdbe6'], [0.75, '#fff4ec'], [1, '#eaf3d4']])}
    ${rad('wp-dango-pink', [[0, '#ffe0ea'], [0.7, '#f59ab8'], [1, '#d8648c']], 'cx="0.35" cy="0.3" r="0.75"')}
    ${rad('wp-dango-white', [[0, '#ffffff'], [0.75, '#fbf2ec'], [1, '#dcccc4']], 'cx="0.35" cy="0.3" r="0.75"')}
    ${rad('wp-dango-green', [[0, '#d8ecb0'], [0.7, '#94c060'], [1, '#5e8e34']], 'cx="0.35" cy="0.3" r="0.75"')}
    ${rad('wp-dango-glow', [[0, '#ffffff', 0.7], [1, '#ffffff', 0]])}
    ${defs}
  </defs>
  <rect width="1600" height="1000" fill="url(#wp-dango-sky)"/>
  <circle class="wp-detail" cx="1210" cy="280" r="300" fill="url(#wp-dango-glow)"/>
  <g class="wp-detail" fill="#ffffff" opacity="0.8">
    <circle cx="260" cy="210" r="46"/><circle cx="320" cy="190" r="60"/><circle cx="390" cy="214" r="40"/><rect x="214" y="210" width="220" height="44" rx="22"/>
    <circle cx="700" cy="120" r="30"/><circle cx="748" cy="104" r="42"/><circle cx="796" cy="124" r="28"/><rect x="670" y="118" width="156" height="34" rx="17"/>
  </g>
  <path d="M1030 460 L1410 80" stroke="#b88a52" stroke-width="12" stroke-linecap="round"/>
  <circle cx="1300" cy="190" r="66" fill="url(#wp-dango-pink)"/>
  <circle cx="1210" cy="280" r="66" fill="url(#wp-dango-white)"/>
  <circle cx="1120" cy="370" r="66" fill="url(#wp-dango-green)"/>
  ${body}
  <g class="wp-detail" stroke-width="10" stroke-linecap="round" opacity="0.9">${petals}</g>`);
}

/* ------------------------------------------------------------------ Fudge */
// Slow waves of melted chocolate with cream ribbons and a few floating fudge pieces.
function fudgeWallpaper() {
  const waves = [
    ['M0 520 C 300 430 520 580 860 480 S 1380 320 1600 360', '#5e361c', '#3a1e0e'],
    ['M0 650 C 340 550 600 710 940 610 S 1400 470 1600 510', '#784a2c', '#4a2814'],
    ['M0 790 C 360 690 640 850 980 760 S 1420 630 1600 670', '#8e5a36', '#5a3218'],
    ['M0 920 C 400 840 700 960 1040 890 S 1440 800 1600 830', '#a46e44', '#6e3e1e'],
  ];
  let body = '';
  let defs = '';
  waves.forEach(([d, a, b], i) => {
    defs += lin(`wp-fudge-w${i}`, [[0, a], [1, b]]);
    body += `<path d="${d} V1000 H0Z" fill="url(#wp-fudge-w${i})"/>`;
    body += `<path class="wp-detail" d="${d}" transform="translate(0 14)" fill="none" stroke="#ffffff" stroke-width="5" opacity="0.12"/>`;
    if (i === 0 || i === 2) {
      body += `<path d="${d}" transform="translate(0 ${i ? 52 : 70})" fill="none" stroke="#f2dfb6" stroke-width="${i ? 14 : 24}" stroke-linecap="round"/>`;
      body += `<path class="wp-detail" d="${d}" transform="translate(0 ${i ? 48 : 64})" fill="none" stroke="#fffaf0" stroke-width="${i ? 4 : 6}" opacity="0.7"/>`;
    }
  });
  const piece = (x, y, s, rot) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">
      <rect x="-50" y="-50" width="100" height="100" rx="14" fill="url(#wp-fudge-cube)"/>
      <rect x="-42" y="-44" width="84" height="26" rx="10" fill="#ffffff" opacity="0.12"/>
      <path d="M-40 -8 q10 -14 20 0 t20 0 t20 0 t20 0" fill="none" stroke="#f2dfb6" stroke-width="7" stroke-linecap="round"/></g>`;
  const r = rng(5);
  let dust = '';
  for (let i = 0; i < 30; i++) dust += `<circle cx="${n(r() * 1600)}" cy="${n(r() * 440)}" r="${(1 + r() * 2.5).toFixed(1)}"/>`;
  return wpSvg(`<defs>
    ${lin('wp-fudge-bg', [[0, '#1c0c04'], [0.55, '#36190a'], [1, '#4e2a14']], 'x1="0" y1="0" x2="1" y2="1"')}
    ${rad('wp-fudge-glow', [[0, '#c88850', 0.45], [1, '#c88850', 0]])}
    ${lin('wp-fudge-cube', [[0, '#8a5634'], [1, '#4a2612']])}
    ${defs}
  </defs>
  <rect width="1600" height="1000" fill="url(#wp-fudge-bg)"/>
  <ellipse class="wp-detail" cx="420" cy="220" rx="620" ry="320" fill="url(#wp-fudge-glow)"/>
  <g class="wp-detail" fill="#d8a878" opacity="0.35">${dust}</g>
  <g class="wp-detail">${piece(1240, 190, 1, 14)}${piece(1450, 330, 0.7, -10)}${piece(1080, 360, 0.5, 30)}</g>
  ${body}`);
}

/* ------------------------------------------------------------------ Gelato */
// Rolling hills of mint, pistachio and strawberry gelato with melting caps, under a wafer sun.
function gelatoWallpaper() {
  const bands = [
    { y: 600, step: 220, amp: 34, x0: -60, body: ['#8edcc0', '#4fb894'], cap: '#c8f2e2', drips: [40, 0, 70, 24, 0, 52, 0, 34] },
    { y: 740, step: 260, amp: 30, x0: -180, body: ['#bcd884', '#86ac48'], cap: '#e2f0b8', drips: [0, 56, 28, 0, 76, 0, 40] },
    { y: 870, step: 200, amp: 26, x0: -100, body: ['#f6a6b8', '#e07490'], cap: '#ffd8e0', drips: [30, 0, 60, 0, 22, 46, 0] },
  ];
  let defs = '';
  let body = '';
  bands.forEach((b, i) => {
    const top = scallops(b.x0, b.y, b.step, b.amp);
    const id = `wp-gelato-b${i}`;
    // The band shape is defined once; the melting cap is the same shape clipped above a drippy line.
    defs += lin(`${id}g`, [[0, b.body[0]], [1, b.body[1]]]) +
      `<path id="${id}" d="${top} L1700 1000 L-200 1000Z"/>` +
      `<clipPath id="${id}c"><path d="M-200 0 H1700 V${b.y + 30}${dripEdge(b.y + 30, b.drips, 110)} L-200 ${b.y + 30}Z"/></clipPath>`;
    body += `<use href="#${id}" fill="url(#${id}g)"/><use href="#${id}" fill="${b.cap}" clip-path="url(#${id}c)"/>`;
    body += `<use class="wp-detail" href="#${id}" y="10" fill="none" stroke="#ffffff" stroke-width="5" opacity="0.55"/>`;
  });
  const r = rng(3);
  const colors = ['#f47a9a', '#5cc8a6', '#f6cc50', '#7aa8f0', '#ffffff', '#b48ae0'];
  const sprinkles = colors.map((c) => `<path d="${specks(r, 7, 0, 0, 1600, 540, 12)}" stroke="${c}"/>`).join('');
  let hatch = '';
  for (let k = -5; k <= 5; k++) hatch += `M${1240 + k * 30 - 200} 60 l400 400 M${1240 + k * 30 + 200} 60 l-400 400 `;
  return wpSvg(`<defs>
    ${lin('wp-gelato-sky', [[0, '#c4ece6'], [0.55, '#f2fbf4'], [1, '#fff6ea']])}
    ${rad('wp-gelato-sun', [[0, '#fbe0a8'], [0.8, '#f0c070'], [1, '#d89c48']], 'cx="0.4" cy="0.35" r="0.7"')}
    ${rad('wp-gelato-glow', [[0, '#fff8e0', 0.8], [1, '#fff8e0', 0]])}
    <clipPath id="wp-gelato-sunclip"><circle cx="1240" cy="260" r="120"/></clipPath>
    ${defs}
  </defs>
  <rect width="1600" height="1000" fill="url(#wp-gelato-sky)"/>
  <circle class="wp-detail" cx="1240" cy="260" r="280" fill="url(#wp-gelato-glow)"/>
  <circle cx="1240" cy="260" r="120" fill="url(#wp-gelato-sun)"/>
  <path class="wp-detail" d="${hatch}" clip-path="url(#wp-gelato-sunclip)" stroke="#c48a3c" stroke-width="5" opacity="0.5"/>
  <g class="wp-detail" stroke-width="6" stroke-linecap="round">${sprinkles}</g>
  ${body}`);
}

/* ------------------------------------------------------------------ Halva */
// Marbled sesame halva: rose and cocoa swirls flowing through a beige slab, with sesame seeds.
function halvaWallpaper() {
  const flows = [
    ['M-100 300 C 300 120 520 520 900 360 S 1400 110 1700 290', '#d48698', 120, 0.42],
    ['M-100 330 C 300 150 520 550 900 390 S 1400 140 1700 320', '#ecb8c4', 26, 0.7],
    ['M-100 372 C 300 192 520 592 900 432 S 1400 182 1700 362', '#8a6446', 5, 0.55],
    ['M-100 760 C 260 600 620 900 1000 700 S 1500 560 1700 720', '#d48698', 160, 0.32],
    ['M-100 720 C 260 560 620 860 1000 660 S 1500 520 1700 680', '#fff8ee', 14, 0.75],
    ['M-100 810 C 260 650 620 950 1000 750 S 1500 610 1700 770', '#9a7052', 4, 0.5],
    ['M240 -60 C 320 200 120 420 320 620 S 560 900 470 1060', '#c87888', 54, 0.25],
    ['M268 -60 C 348 200 148 420 348 620 S 588 900 498 1060', '#fff8ee', 8, 0.6],
    ['M1180 560 c 90 -70 210 -10 170 90 s -180 70 -210 -30 s 90 -150 230 -60', '#b86a7e', 18, 0.45],
    ['M560 120 c 60 -50 150 -10 120 60 s -130 50 -150 -20', '#b86a7e', 12, 0.4],
  ];
  const swirls = flows.map(([d, c, w, o]) => `<path d="${d}" stroke="${c}" stroke-width="${w}" opacity="${o}"/>`).join('');
  const r = rng(19);
  const seeds = `<path d="${specks(r, 52, 0, 0, 1600, 1000, 6)}" stroke="#fffaf0"/><path d="${specks(r, 18, 0, 0, 1600, 1000, 6)}" stroke="#6a4a30"/>`;
  return wpSvg(`<defs>
    ${lin('wp-halva-bg', [[0, '#f6e8d0'], [0.6, '#ead6b4'], [1, '#dcc29a']], 'x1="0" y1="0" x2="0.4" y2="1"')}
    ${rad('wp-halva-sheen', [[0, '#ffffff', 0.5], [1, '#ffffff', 0]])}
  </defs>
  <rect width="1600" height="1000" fill="url(#wp-halva-bg)"/>
  <g fill="none" stroke-linecap="round">${swirls}</g>
  <ellipse class="wp-detail" cx="1100" cy="240" rx="560" ry="260" fill="url(#wp-halva-sheen)"/>
  <g class="wp-detail" stroke-width="5" stroke-linecap="round" opacity="0.8">${seeds}</g>`);
}

/* ------------------------------------------------------------------ Iced Bun */
// Looking up at a golden bun: white and pink icing drip from the top and a cherry sits on it.
function icedbunWallpaper() {
  const r = rng(23);
  const colors = ['#ffffff', '#f6d04a', '#7ac8f0', '#a6e07a', '#ff6a8a'];
  const sprinkles = colors.map((c) => `<path d="${specks(r, 7, 0, 190, 1600, 190, 10)}" stroke="${c}"/>`).join('');
  let crumbs = '';
  for (let i = 0; i < 16; i++) crumbs += `<ellipse cx="${n(r() * 1600)}" cy="${n(560 + r() * 430)}" rx="${n(10 + r() * 24)}" ry="${n(4 + r() * 6)}"/>`;
  return wpSvg(`<defs>
    ${lin('wp-icedbun-bun', [[0, '#f4c47c'], [0.6, '#e0a056'], [1, '#b8763a']])}
    ${lin('wp-icedbun-pink', [[0, '#ffc4dc'], [1, '#f283b2']])}
    ${lin('wp-icedbun-white', [[0, '#ffffff'], [1, '#f8e8ee']])}
    ${rad('wp-icedbun-cherry', [[0, '#ff8a8a'], [0.55, '#e0262e'], [1, '#900c16']], 'cx="0.35" cy="0.3" r="0.8"')}
    ${rad('wp-icedbun-glaze', [[0, '#fff2d8', 0.55], [1, '#fff2d8', 0]])}
  </defs>
  <rect width="1600" height="1000" fill="url(#wp-icedbun-bun)"/>
  <ellipse class="wp-detail" cx="520" cy="760" rx="620" ry="200" fill="url(#wp-icedbun-glaze)"/>
  <g class="wp-detail" fill="#a8662c" opacity="0.18">${crumbs}</g>
  <path d="M-20 0 H1620 V420${dripEdge(420, [90, 0, 150, 40, 0, 210, 0, 60, 120, 0], 130)} L-20 420Z" fill="url(#wp-icedbun-pink)"/>
  <path class="wp-detail" d="M-20 404 Q 400 420 800 404 T 1620 404" fill="none" stroke="#ffffff" stroke-width="6" opacity="0.35"/>
  <g class="wp-detail" stroke-width="6" stroke-linecap="round">${sprinkles}</g>
  <path d="M-20 0 H1620 V150${dripEdge(150, [0, 60, 26, 0, 90, 0, 40, 0, 70], 150)} L-20 150Z" fill="url(#wp-icedbun-white)"/>
  <path d="M1316 140 C 1320 90 1350 50 1400 20" fill="none" stroke="#5e7e2c" stroke-width="9" stroke-linecap="round"/>
  <path d="M1376 40 C 1410 10 1460 14 1484 30 C 1450 56 1404 60 1376 40Z" fill="#7ab040" stroke="#4e7a22" stroke-width="3"/>
  <circle cx="1310" cy="204" r="66" fill="url(#wp-icedbun-cherry)"/>
  <ellipse class="wp-detail" cx="1284" cy="176" rx="20" ry="12" fill="#ffffff" opacity="0.55" transform="rotate(-30 1284 176)"/>`);
}

/* ------------------------------------------------------------------ Jalebi */
// Golden syrup spirals floating over a saffron sunset.
function jalebiWallpaper() {
  const items = [
    [1250, 640, 2.2, 20], [330, 290, 1.5, 120], [760, 860, 0.9, 60], [120, 860, 0.7, 200],
    [1490, 170, 0.8, 300], [880, 300, 0.6, 30],
  ];
  const tf = ([x, y, k, a]) => `transform="translate(${x} ${y}) rotate(${a}) scale(${k})"`;
  const under = items.map((it) => `<use href="#wp-jalebi-sp" ${tf(it)}/>`).join('');
  const shine = items.map((it) => `<use class="wp-detail" href="#wp-jalebi-sp" ${tf(it)}/>`).join('');
  const r = rng(31);
  let drops = '';
  for (let i = 0; i < 30; i++) drops += `<circle cx="${n(r() * 1600)}" cy="${n(r() * 1000)}" r="${(2 + r() * 5).toFixed(1)}"/>`;
  return wpSvg(`<defs>
    ${rad('wp-jalebi-bg', [[0, '#ffe08a'], [0.3, '#ffa236'], [0.65, '#d8580e'], [1, '#7a1e06']], 'cx="0.6" cy="0.95" r="1.05"')}
    ${rad('wp-jalebi-glow', [[0, '#fff4c8', 0.75], [1, '#fff4c8', 0]])}
    <path id="wp-jalebi-sp" d="${spiral(14, 9)}"/>
  </defs>
  <rect width="1600" height="1000" fill="url(#wp-jalebi-bg)"/>
  <ellipse class="wp-detail" cx="960" cy="1000" rx="760" ry="380" fill="url(#wp-jalebi-glow)"/>
  <g class="wp-detail" fill="#fff0b0" opacity="0.45">${drops}</g>
  <g fill="none" stroke-linecap="round">
    <g stroke="#962e04" stroke-width="17" opacity="0.8">${under}</g>
    <g stroke="#ffae2e" stroke-width="11">${under}</g>
    <g stroke="#fff2b0" stroke-width="3.5" opacity="0.75" transform="translate(-2 -3)">${shine}</g>
  </g>`);
}

/* ------------------------------------------------------------------ Kulfi */
// A dusk sky over still water and distant hills, with a crescent moon and the first stars.
function kulfiWallpaper() {
  const r = rng(41);
  let stars = '';
  for (let i = 0; i < 46; i++) stars += `<circle cx="${n(r() * 1600)}" cy="${n(r() * 400)}" r="${(0.8 + r() * 2).toFixed(1)}"/>`;
  let shimmer = '';
  for (let i = 0; i < 18; i++) {
    const y = n(660 + r() * 180);
    const x = n(r() * 1500);
    shimmer += `<rect x="${x}" y="${y}" width="${n(40 + r() * 120)}" height="3" rx="1.5"/>`;
  }
  const far = 'M0 640 L0 520 C 80 500 140 470 220 480 C 300 490 340 530 420 520 C 520 505 560 450 660 455 C 760 460 820 520 920 515 C 1020 510 1080 470 1180 475 C 1280 480 1330 530 1420 520 C 1500 512 1560 490 1600 495 L1600 640Z';
  const near = 'M0 640 L0 590 C 120 570 220 550 340 575 C 420 592 480 600 560 590 C 700 572 760 540 880 560 C 980 576 1060 600 1180 592 C 1300 584 1380 560 1480 570 C 1540 576 1580 584 1600 586 L1600 640Z';
  return wpSvg(`<defs>
    ${lin('wp-kulfi-sky', [[0, '#211a4e'], [0.3, '#4a3684'], [0.6, '#a85a8c'], [0.85, '#f09a5a'], [1, '#ffc870']])}
    ${lin('wp-kulfi-lake', [[0, '#d88a7a'], [0.25, '#8a5a8e'], [1, '#2e2656']])}
    ${lin('wp-kulfi-shore', [[0, '#4a6a2e'], [1, '#22341a']])}
    ${rad('wp-kulfi-glow', [[0, '#ffd890', 0.8], [1, '#ffb060', 0]])}
    <mask id="wp-kulfi-moon"><rect width="1600" height="1000" fill="#fff"/><circle cx="440" cy="176" r="44" fill="#000"/></mask>
    <path id="wp-kulfi-far" d="${far}"/>
    <path id="wp-kulfi-near" d="${near}"/>
  </defs>
  <rect width="1600" height="640" fill="url(#wp-kulfi-sky)"/>
  <rect y="640" width="1600" height="360" fill="url(#wp-kulfi-lake)"/>
  <g class="wp-detail" fill="#fff6dc" opacity="0.85">${stars}</g>
  <ellipse class="wp-detail" cx="1040" cy="640" rx="520" ry="200" fill="url(#wp-kulfi-glow)"/>
  <circle cx="420" cy="190" r="48" fill="#fff2c8" mask="url(#wp-kulfi-moon)"/>
  <use href="#wp-kulfi-far" fill="#8a5a92"/>
  <use href="#wp-kulfi-near" fill="#4e3a74"/>
  <use href="#wp-kulfi-far" fill="#8a5a92" opacity="0.3" transform="translate(0 1280) scale(1 -1)"/>
  <use href="#wp-kulfi-near" fill="#3e2e64" opacity="0.5" transform="translate(0 1280) scale(1 -1)"/>
  <g class="wp-detail" fill="#ffd8a0" opacity="0.45">${shimmer}</g>
  <path d="M0 880 C 260 850 560 900 860 876 S 1380 840 1600 862 V1000 H0Z" fill="url(#wp-kulfi-shore)"/>
  <g class="wp-detail" fill="#2c4420">
    <circle cx="140" cy="872" r="34"/><circle cx="190" cy="866" r="26"/><circle cx="1380" cy="858" r="30"/><circle cx="1424" cy="864" r="22"/>
  </g>`);
}

/* ------------------------------------------------------------------ logos */
// Every logo is the sweet drawn simply with a clock hand from its center.
const LOGO_DEFS = {
  apricot: '<radialGradient id="logo-apricot-a" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#ffd59a"/><stop offset="0.6" stop-color="#f59b3a"/><stop offset="1" stop-color="#c8641a"/></radialGradient>',
  baklava: lin('logo-baklava-a', [[0, '#ffe39a'], [0.55, '#eaaa40'], [1, '#b86c12']]),
  churro: rad('logo-churro-a', [[0, '#f2b878'], [0.7, '#c97a3c'], [1, '#8e4a1c']], 'cx="0.4" cy="0.35" r="0.75"') +
    rad('logo-churro-b', [[0, '#7a4428'], [1, '#3a1a0a']], 'cx="0.4" cy="0.35" r="0.7"'),
  dango: rad('logo-dango-p', [[0, '#ffe0ec'], [0.6, '#f496b8'], [1, '#d0608a']], 'cx="0.35" cy="0.3" r="0.8"') +
    rad('logo-dango-w', [[0, '#ffffff'], [0.7, '#faf0ea'], [1, '#d8c8c0']], 'cx="0.35" cy="0.3" r="0.8"') +
    rad('logo-dango-g', [[0, '#dcefb4'], [0.6, '#94c060'], [1, '#5a8a30']], 'cx="0.35" cy="0.3" r="0.8"'),
  fudge: lin('logo-fudge-a', [[0, '#9a6440'], [0.45, '#6e4026'], [1, '#42220e']]),
  gelato: rad('logo-gelato-a', [[0, '#d8fbee'], [0.6, '#6cd2b0'], [1, '#2a9a78']], 'cx="0.38" cy="0.3" r="0.8"') +
    lin('logo-gelato-c', [[0, '#f4c47c'], [1, '#c48434']]),
  halva: rad('logo-halva-a', [[0, '#fbf0dc'], [0.65, '#e8d2ac'], [1, '#c4a478']], 'cx="0.38" cy="0.32" r="0.8"'),
  icedbun: lin('logo-icedbun-a', [[0, '#f2c27a'], [1, '#b8742e']]) +
    lin('logo-icedbun-b', [[0, '#ffc8de'], [1, '#ee6ea6']]) +
    rad('logo-icedbun-c', [[0, '#ff9a9a'], [0.6, '#e0262e'], [1, '#960c16']], 'cx="0.35" cy="0.3" r="0.8"'),
  jalebi: rad('logo-jalebi-a', [[0, '#fff2c0'], [0.7, '#ffd070'], [1, '#f0a030']], 'cx="0.4" cy="0.35" r="0.75"'),
  kulfi: lin('logo-kulfi-a', [[0, '#fff6dc'], [0.55, '#f8dc9a'], [1, '#e8aa48']]),
};

const LOGOS = {
  apricot: logoSvg(
    `<circle cx="16" cy="17" r="12" fill="url(#logo-apricot-a)" stroke="#8a420e" stroke-width="1"/>
     <path d="M16 5 q4 -4 8 -2 q-3 4 -8 2z" fill="#5fae3c" stroke="#2f6d1c" stroke-width="0.8"/>
     <path d="M16 17 V10 M16 17 L21 20" stroke="#fff8ee" stroke-width="2.2" stroke-linecap="round"/>
     <circle cx="16" cy="17" r="1.6" fill="#fff8ee"/>`
  ),
  // A diamond of layered pastry with pistachio crumbs on top.
  baklava: logoSvg(
    `<path d="M16 3.5 L30 17 L16 30.5 L2 17Z" fill="url(#logo-baklava-a)" stroke="#7a4806" stroke-width="1" stroke-linejoin="round"/>
     <path d="M8.5 13.5 H23.5 M6 20.5 H26" stroke="#a8620e" stroke-width="1" opacity="0.7"/>
     <circle cx="14" cy="7.6" r="1.7" fill="#6aa832"/><circle cx="17.6" cy="7" r="1.4" fill="#86c04a"/><circle cx="16" cy="9.6" r="1.2" fill="#4e8a22"/>
     <path d="M16 17.5 V11.5 M16 17.5 L21 20.5" stroke="#5a3204" stroke-width="3.4" stroke-linecap="round" opacity="0.55"/>
     <path d="M16 17.5 V11.5 M16 17.5 L21 20.5" stroke="#fffaf0" stroke-width="2" stroke-linecap="round"/>
     <circle cx="16" cy="17.5" r="1.5" fill="#fffaf0"/>`
  ),
  // A ridged churro ring around a pool of chocolate dip.
  churro: logoSvg(
    `<circle cx="16" cy="16" r="10.4" fill="none" stroke="url(#logo-churro-a)" stroke-width="6.4"/>
     <circle cx="16" cy="16" r="10.4" fill="none" stroke="#8a4418" stroke-width="5" stroke-dasharray="1 2.27" opacity="0.55"/>
     <circle cx="16" cy="16" r="13.6" fill="none" stroke="#6a3010" stroke-width="0.9"/>
     <circle cx="16" cy="16" r="7.2" fill="url(#logo-churro-b)" stroke="#6a3010" stroke-width="0.9"/>
     <g fill="#fffaf0"><circle cx="8" cy="9.5" r="0.9"/><circle cx="23.5" cy="8.5" r="0.8"/><circle cx="25" cy="22" r="0.9"/><circle cx="9" cy="24" r="0.7"/></g>
     <path d="M16 16 V11.2 M16 16 L19.6 18" stroke="#fff4e0" stroke-width="2" stroke-linecap="round"/>
     <circle cx="16" cy="16" r="1.4" fill="#fff4e0"/>`
  ),
  // Three dango balls on a skewer.
  dango: logoSvg(
    `<path d="M4 28 L29 3" stroke="#a87a42" stroke-width="1.8" stroke-linecap="round"/>
     <circle cx="22.4" cy="9.6" r="6.3" fill="url(#logo-dango-p)" stroke="#a8466e" stroke-width="0.9"/>
     <circle cx="9.6" cy="22.4" r="6.3" fill="url(#logo-dango-g)" stroke="#47742a" stroke-width="0.9"/>
     <circle cx="16" cy="16" r="6.3" fill="url(#logo-dango-w)" stroke="#9a8078" stroke-width="0.9"/>
     <path d="M16 16 V11.6 M16 16 L19.4 18" stroke="#6a3a4c" stroke-width="1.9" stroke-linecap="round"/>
     <circle cx="16" cy="16" r="1.3" fill="#6a3a4c"/>`
  ),
  // A square of chocolate fudge with a cream swirl on top.
  fudge: logoSvg(
    `<rect x="4" y="5.5" width="24" height="23" rx="4" fill="url(#logo-fudge-a)" stroke="#2e1606" stroke-width="1"/>
     <rect x="6" y="7.5" width="20" height="5" rx="2.5" fill="#ffffff" opacity="0.18"/>
     <path d="M7 10.5 q2.25 -3 4.5 0 t4.5 0 t4.5 0 t4.5 0" fill="none" stroke="#f4e2bc" stroke-width="1.8" stroke-linecap="round"/>
     <path d="M16 19 V13.6 M16 19 L20.6 21.6" stroke="#f8ead0" stroke-width="2.2" stroke-linecap="round"/>
     <circle cx="16" cy="19" r="1.5" fill="#f8ead0"/>`
  ),
  // A mint scoop on a wafer cone.
  gelato: logoSvg(
    `<path d="M8.5 16.5 L23.5 16.5 L16 31 Z" fill="url(#logo-gelato-c)" stroke="#8a5420" stroke-width="0.9" stroke-linejoin="round"/>
     <path d="M11 19 L18.5 26.5 M14.5 18 L20.5 24 M21 19 L13.5 26.5 M17.5 18 L11.5 24" stroke="#9a6028" stroke-width="0.8" opacity="0.8"/>
     <path d="M5.5 13 A10.5 10.5 0 0 1 26.5 13 C26.5 16 25.5 17.5 24 17.5 C23 17.5 22.6 16.4 22 16.4 C21.3 16.4 21.2 19.5 19.6 19.5 C18 19.5 18 16.6 16 16.6 C14 16.6 13.6 18 12.3 18 C11 18 10.8 16.4 9.6 16.4 C8.6 16.4 8.2 17.4 7.4 17.4 C6.2 17.4 5.5 15.6 5.5 13Z" fill="url(#logo-gelato-a)" stroke="#1d7a5e" stroke-width="0.9"/>
     <circle cx="23" cy="5.4" r="2" fill="#f2607e" stroke="#a82a46" stroke-width="0.6"/>
     <path d="M16 11 V6.4 M16 11 L19.8 13.2" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
     <circle cx="16" cy="11" r="1.4" fill="#ffffff"/>`
  ),
  // A round of halva with a rose marble swirl and one slice cut out.
  halva: logoSvg(
    `<path d="M16 16 L28.56 12.64 A13 13 0 1 1 21.49 4.22 Z" fill="url(#logo-halva-a)" stroke="#7a5a3a" stroke-width="1" stroke-linejoin="round"/>
     <path d="M4.5 19 C 8 13 12 23 17 18.5 S 24 21 28 17.5" fill="none" stroke="#d47a90" stroke-width="2.4" stroke-linecap="round"/>
     <path d="M7 24 C 11 21 14 27 20 24.5" fill="none" stroke="#e8a8b6" stroke-width="1.4" stroke-linecap="round"/>
     <g fill="#7a5a3a"><ellipse cx="9" cy="11" rx="0.5" ry="0.9"/><ellipse cx="12" cy="7.5" rx="0.5" ry="0.9" transform="rotate(30 12 7.5)"/><ellipse cx="24" cy="24" rx="0.5" ry="0.9" transform="rotate(-40 24 24)"/></g>
     <path d="M16 16 V9 M16 16 L21 19" stroke="#5a2e1e" stroke-width="2.2" stroke-linecap="round"/>
     <circle cx="16" cy="16" r="1.6" fill="#5a2e1e"/>`
  ),
  // A golden bun with pink icing and a cherry on top.
  icedbun: logoSvg(
    `<path d="M2.5 21 C2.5 13.5 8.5 10 16 10 C23.5 10 29.5 13.5 29.5 21 C29.5 26 23.5 28.5 16 28.5 C8.5 28.5 2.5 26 2.5 21Z" fill="url(#logo-icedbun-a)" stroke="#7a4614" stroke-width="1"/>
     <path d="M3.6 18 C4.6 12.6 9.6 10.4 16 10.4 C22.4 10.4 27.4 12.6 28.4 18 C28.4 19.8 27 20 26.4 19 C25.8 21.8 23.6 22 23 19.8 C22 20.6 20.6 20.6 20 19.8 C19.6 23 16.4 23 16 20.2 C15 21 13 21 12.4 20 C11.8 22.6 9.4 22.6 9 20 C7.6 20.6 6.4 20.4 6 19.2 C5 20.4 3.6 19.8 3.6 18Z" fill="url(#logo-icedbun-b)" stroke="#c24480" stroke-width="0.8"/>
     <path d="M16 6.5 C16.4 4.4 17.6 2.8 19.6 1.8" fill="none" stroke="#4e7a22" stroke-width="1.2" stroke-linecap="round"/>
     <circle cx="15.6" cy="8.6" r="3.4" fill="url(#logo-icedbun-c)" stroke="#7a0a12" stroke-width="0.7"/>
     <path d="M16 16.5 V13 M16 16.5 L19.8 18.4" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
     <circle cx="16" cy="16.5" r="1.4" fill="#ffffff"/>`
  ),
  // A coil of jalebi on a disc of golden syrup.
  jalebi: logoSvg(
    `<circle cx="16" cy="16" r="13.4" fill="url(#logo-jalebi-a)" stroke="#7a3002" stroke-width="1.1"/>
     <path d="M16 16 ${spiral(2.3, 5).slice(4)}" transform="translate(-1.2 0)" fill="none" stroke="#8a2a02" stroke-width="3.6" stroke-linecap="round"/>
     <path d="M16 16 ${spiral(2.3, 5).slice(4)}" transform="translate(-1.2 0)" fill="none" stroke="#f07a12" stroke-width="2.3" stroke-linecap="round"/>
     <path d="M16 16 V9.6 M16 16 L20.6 18.8" stroke="#5a1400" stroke-width="3.6" stroke-linecap="round"/>
     <path d="M16 16 V9.6 M16 16 L20.6 18.8" stroke="#fffaf0" stroke-width="2" stroke-linecap="round"/>
     <circle cx="16" cy="16" r="1.5" fill="#fffaf0"/>`
  ),
  // A kulfi on a stick with pistachio and saffron on top.
  kulfi: logoSvg(
    `<rect x="14.4" y="23" width="3.2" height="8" rx="1.6" fill="#d8b47a" stroke="#8a6230" stroke-width="0.8"/>
     <path d="M16 2.5 C20.4 2.5 23.2 5.6 23.6 9.6 L25 22 C25 25 7 25 7 22 L8.4 9.6 C8.8 5.6 11.6 2.5 16 2.5Z" fill="url(#logo-kulfi-a)" stroke="#a8701e" stroke-width="1"/>
     <g fill="#6aa832"><circle cx="13" cy="5.6" r="1.1"/><circle cx="18.6" cy="5" r="1"/><circle cx="16" cy="7" r="0.9"/></g>
     <path d="M11 8.4 l2 -1 M19.6 7.6 l1.6 1.2" stroke="#e07000" stroke-width="0.8" stroke-linecap="round"/>
     <path d="M16 16 V10.6 M16 16 L20.2 18.6" stroke="#8a4600" stroke-width="2.2" stroke-linecap="round"/>
     <circle cx="16" cy="16" r="1.5" fill="#8a4600"/>`
  ),
};

/* ------------------------------------------------------------------ palettes */
const VARS = {
  apricot: {
    '--title-a': '#4d8df0', '--title-b': '#1f5fd0', '--title-c': '#1849a8',
    '--title-inactive-a': '#a8bde3', '--title-inactive-b': '#7f9bd0',
    '--frame': '#1c4fb5', '--frame-inactive': '#8aa2d3',
    '--body': '#f3f1ea', '--face': '#ece9df', '--face-dark': '#c9c4b4', '--text': '#1b1b1b', '--muted': '#6b6759',
    '--accent': '#f08c2a', '--accent-dark': '#b8600f', '--link': '#1f5fd0',
    '--taskbar-a': '#3f7fe8', '--taskbar-b': '#2458c8', '--taskbar-c': '#1b47a6',
    '--start-a': '#59b84a', '--start-b': '#33902a', '--start-c': '#23701c',
    '--tray-a': '#1aa3e8', '--tray-b': '#0f7fcb', '--select': '#2f6fd6',
    '--title-hi': '#9cc4ff', '--title-inactive-hi': '#d3e0f7', '--taskbar-hi': '#6ea2f2', '--tray-hi': '#3db8f5', '--start-hi': '#9ee08f',
    '--tbbtn-a': '#7eaaf6', '--tbbtn-b': '#2c65d6', '--tbbtn-c': '#2457c2',
    '--task-a': '#5f9bf4', '--task-b': '#3c7ae6', '--task-c': '#3270dc', '--task-border': '#16409a',
    '--task-active-a': '#1c4fb4', '--task-active-b': '#2259c4',
    '--menu-head-a': '#5f9bf4', '--menu-head-b': '#2a63d0', '--menu-foot-a': '#4d88ec', '--menu-foot-b': '#2458c8', '--menu-accent': '#f0a050',
    '--side-bg': '#d3e5fa', '--side-border': '#95bdee', '--side-text': '#0a246a', '--side-muted': '#3a5a9a',
    '--login-a': '#1d4fb0', '--login-b': '#3f7fe0', '--login-c': '#f0a050',
    '--orb-a': '#fff4dc', '--orb-b': '#ffb45c', '--orb-c': '#d36d12',
  },
  // Honey gold shell, pistachio start button, layered pastry cream inside.
  baklava: {
    '--title-a': '#dca03a', '--title-b': '#a86c0e', '--title-c': '#7e5008',
    '--title-inactive-a': '#dcc596', '--title-inactive-b': '#b8975a',
    '--frame': '#8e5a0c', '--frame-inactive': '#c2a46c',
    '--body': '#fdf8ea', '--face': '#f5ecd4', '--face-dark': '#d8c59a', '--text': '#2a1e0a', '--muted': '#6e5a36',
    '--accent': '#86b84a', '--accent-dark': '#4e7a1c', '--link': '#8a5406',
    '--taskbar-a': '#cc9028', '--taskbar-b': '#a06a10', '--taskbar-c': '#7a4e08',
    '--start-a': '#8cc050', '--start-b': '#5a902c', '--start-c': '#40701c',
    '--tray-a': '#78a842', '--tray-b': '#56862a', '--select': '#9a6410',
    '--title-hi': '#f8da8a', '--title-inactive-hi': '#f2e4c2', '--taskbar-hi': '#eec462', '--tray-hi': '#a6cf6c', '--start-hi': '#d6f0a8',
    '--tbbtn-a': '#f2ce7a', '--tbbtn-b': '#b87c16', '--tbbtn-c': '#9a660e',
    '--task-a': '#d8a240', '--task-b': '#b47e1c', '--task-c': '#a87216', '--task-border': '#6e4406',
    '--task-active-a': '#7e5008', '--task-active-b': '#905e0c',
    '--menu-head-a': '#e2aa44', '--menu-head-b': '#a86e12', '--menu-foot-a': '#c48a26', '--menu-foot-b': '#9a6610', '--menu-accent': '#8cc050',
    '--side-bg': '#f8ecc8', '--side-border': '#e0c88a', '--side-text': '#4a3006', '--side-muted': '#7e6028',
    '--login-a': '#6e4206', '--login-b': '#c08424', '--login-c': '#a8d068',
    '--orb-a': '#fff8dc', '--orb-b': '#f4c24a', '--orb-c': '#a86e0a',
  },
  // Cinnamon brown shell, cherry red start button like a churro stand, caramel accents.
  churro: {
    '--title-a': '#c4743c', '--title-b': '#924a1e', '--title-c': '#703412',
    '--title-inactive-a': '#d4b498', '--title-inactive-b': '#b08868',
    '--frame': '#7a401e', '--frame-inactive': '#b8906e',
    '--body': '#fdf6ee', '--face': '#f4e8da', '--face-dark': '#d4bea4', '--text': '#2a1a10', '--muted': '#765a46',
    '--accent': '#e8a04a', '--accent-dark': '#a05410', '--link': '#924a1e',
    '--taskbar-a': '#ac6634', '--taskbar-b': '#80441c', '--taskbar-c': '#603010',
    '--start-a': '#e6604a', '--start-b': '#bc3626', '--start-c': '#922616',
    '--tray-a': '#b8783c', '--tray-b': '#925622', '--select': '#9a4c1e',
    '--title-hi': '#f2c08a', '--title-inactive-hi': '#ecd6c2', '--taskbar-hi': '#d4905a', '--tray-hi': '#dca468', '--start-hi': '#ffb0a0',
    '--tbbtn-a': '#e8b080', '--tbbtn-b': '#a45826', '--tbbtn-c': '#8a481c',
    '--task-a': '#c27c4a', '--task-b': '#a05c2c', '--task-c': '#945226', '--task-border': '#55290e',
    '--task-active-a': '#643014', '--task-active-b': '#743a18',
    '--menu-head-a': '#cc8246', '--menu-head-b': '#924c22', '--menu-foot-a': '#b06a36', '--menu-foot-b': '#84461e', '--menu-accent': '#f0b060',
    '--side-bg': '#f8e6d2', '--side-border': '#e0bc98', '--side-text': '#4a2410', '--side-muted': '#82522e',
    '--login-a': '#4e2410', '--login-b': '#a85a28', '--login-c': '#f0b060',
    '--orb-a': '#fffaf0', '--orb-b': '#f4c890', '--orb-c': '#b0682a',
  },
  // Rosy pink shell and start button, matcha green taskbar, rice cake white inside.
  dango: {
    '--title-a': '#e68cb0', '--title-b': '#c25482', '--title-c': '#9e3c66',
    '--title-inactive-a': '#e6bccc', '--title-inactive-b': '#c894aa',
    '--frame': '#ae4672', '--frame-inactive': '#d4a6ba',
    '--body': '#fffafb', '--face': '#f8eff1', '--face-dark': '#dcc6cc', '--text': '#2a1a20', '--muted': '#7a5866',
    '--accent': '#8cbc5a', '--accent-dark': '#4a7a22', '--link': '#ac3a6a',
    '--taskbar-a': '#8cba5a', '--taskbar-b': '#629236', '--taskbar-c': '#487424',
    '--start-a': '#ec88ae', '--start-b': '#c65080', '--start-c': '#a03a62',
    '--tray-a': '#78aa4a', '--tray-b': '#568830', '--select': '#bc4a7a',
    '--title-hi': '#ffd0e0', '--title-inactive-hi': '#f6e0ea', '--taskbar-hi': '#c0e098', '--tray-hi': '#b0d688', '--start-hi': '#ffd4e4',
    '--tbbtn-a': '#f6b8d0', '--tbbtn-b': '#c85e8c', '--tbbtn-c': '#ac4a76',
    '--task-a': '#8cba5a', '--task-b': '#5c8c32', '--task-c': '#52822c', '--task-border': '#3a641a',
    '--task-active-a': '#3e6a1c', '--task-active-b': '#4a7a24',
    '--menu-head-a': '#ee9cbc', '--menu-head-b': '#c25482', '--menu-foot-a': '#86b456', '--menu-foot-b': '#629236', '--menu-accent': '#9cc66a',
    '--side-bg': '#eef6e2', '--side-border': '#c0dca0', '--side-text': '#2c4a18', '--side-muted': '#52723a',
    '--login-a': '#487424', '--login-b': '#c86890', '--login-c': '#ffe8f0',
    '--orb-a': '#ffffff', '--orb-b': '#fbe4ec', '--orb-c': '#d488a8',
  },
  // Deep chocolate shell, toffee start button, cream inside.
  fudge: {
    '--title-a': '#8a5838', '--title-b': '#5c3620', '--title-c': '#422210',
    '--title-inactive-a': '#c4a690', '--title-inactive-b': '#9c7c64',
    '--frame': '#4a2a16', '--frame-inactive': '#a68870',
    '--body': '#fdf6e8', '--face': '#f3e7d0', '--face-dark': '#d0b894', '--text': '#2a180c', '--muted': '#74583e',
    '--accent': '#e0a050', '--accent-dark': '#965616', '--link': '#7a4220',
    '--taskbar-a': '#6c4228', '--taskbar-b': '#4a2a16', '--taskbar-c': '#32180a',
    '--start-a': '#d08a3e', '--start-b': '#a45e1c', '--start-c': '#7a400e',
    '--tray-a': '#6a4430', '--tray-b': '#4e2e1c', '--select': '#6e4024',
    '--title-hi': '#c8987a', '--title-inactive-hi': '#e2d2c4', '--taskbar-hi': '#9a6a4a', '--tray-hi': '#8a6046', '--start-hi': '#f8d098',
    '--tbbtn-a': '#b48462', '--tbbtn-b': '#6e4428', '--tbbtn-c': '#5a341c',
    '--task-a': '#845436', '--task-b': '#6a4028', '--task-c': '#5e3820', '--task-border': '#2a1408',
    '--task-active-a': '#3a1e0e', '--task-active-b': '#462814',
    '--menu-head-a': '#8c5a3a', '--menu-head-b': '#5a341e', '--menu-foot-a': '#6e442a', '--menu-foot-b': '#4c2c18', '--menu-accent': '#f0d8a8',
    '--side-bg': '#f6ead2', '--side-border': '#dcc4a0', '--side-text': '#3e220e', '--side-muted': '#7a5c40',
    '--login-a': '#2a1408', '--login-b': '#6e442a', '--login-c': '#e0b070',
    '--orb-a': '#fff8e8', '--orb-b': '#f0dcb0', '--orb-c': '#a07040',
  },
  // Mint shell, strawberry taskbar, pistachio start button.
  gelato: {
    '--title-a': '#56c4a2', '--title-b': '#218c6e', '--title-c': '#167058',
    '--title-inactive-a': '#a8d4c2', '--title-inactive-b': '#7cb09c',
    '--frame': '#1c7c60', '--frame-inactive': '#9ccab8',
    '--body': '#fcfefb', '--face': '#eff6f0', '--face-dark': '#c6dacc', '--text': '#16241e', '--muted': '#566c62',
    '--accent': '#f0708c', '--accent-dark': '#b8304e', '--link': '#1a7a5e',
    '--taskbar-a': '#ee86a0', '--taskbar-b': '#d05470', '--taskbar-c': '#ac3a56',
    '--start-a': '#a2c85a', '--start-b': '#628c26', '--start-c': '#4a7018',
    '--tray-a': '#44b48e', '--tray-b': '#22906e', '--select': '#1a7a5e',
    '--title-hi': '#b8f0dc', '--title-inactive-hi': '#dcf2ea', '--taskbar-hi': '#ffc0cc', '--tray-hi': '#98e2c8', '--start-hi': '#e0f4b0',
    '--tbbtn-a': '#a4e8d0', '--tbbtn-b': '#2e9e7e', '--tbbtn-c': '#228468',
    '--task-a': '#ec8aa0', '--task-b': '#cc5470', '--task-c': '#c04a66', '--task-border': '#8e2840',
    '--task-active-a': '#a0304c', '--task-active-b': '#b03a58',
    '--menu-head-a': '#62cca8', '--menu-head-b': '#218c6e', '--menu-foot-a': '#e47c96', '--menu-foot-b': '#cc5470', '--menu-accent': '#f6a0b4',
    '--side-bg': '#fdeef1', '--side-border': '#f2bcc8', '--side-text': '#6a1a2e', '--side-muted': '#984460',
    '--login-a': '#167058', '--login-b': '#56c4a2', '--login-c': '#f6a0b4',
    '--orb-a': '#ffffff', '--orb-b': '#ffc2d0', '--orb-c': '#d65a76',
  },
  // Rose shell, toasted sesame taskbar, pistachio start button, marbled cream inside.
  halva: {
    '--title-a': '#d4889a', '--title-b': '#a8566a', '--title-c': '#863e52',
    '--title-inactive-a': '#dcc0c4', '--title-inactive-b': '#bc9aa0',
    '--frame': '#90465a', '--frame-inactive': '#c6a4aa',
    '--body': '#fdfaf4', '--face': '#f3ece0', '--face-dark': '#d4c6ae', '--text': '#2a2018', '--muted': '#766656',
    '--accent': '#d06c84', '--accent-dark': '#983c54', '--link': '#984a5e',
    '--taskbar-a': '#ac9068', '--taskbar-b': '#866842', '--taskbar-c': '#664c2e',
    '--start-a': '#8cba5c', '--start-b': '#5a8a32', '--start-c': '#426a20',
    '--tray-a': '#9c7c56', '--tray-b': '#7c5e3c', '--select': '#a25266',
    '--title-hi': '#f6c8d2', '--title-inactive-hi': '#f0e0e2', '--taskbar-hi': '#d4bc96', '--tray-hi': '#c4a67c', '--start-hi': '#d0eaa8',
    '--tbbtn-a': '#f0bcc8', '--tbbtn-b': '#b46074', '--tbbtn-c': '#9a4c60',
    '--task-a': '#b89a72', '--task-b': '#957650', '--task-c': '#8a6c48', '--task-border': '#523c22',
    '--task-active-a': '#5e4428', '--task-active-b': '#6c5030',
    '--menu-head-a': '#dc94a4', '--menu-head-b': '#a8566a', '--menu-foot-a': '#a28660', '--menu-foot-b': '#866842', '--menu-accent': '#e6d2b0',
    '--side-bg': '#f8eee6', '--side-border': '#e2ccb8', '--side-text': '#4a2a24', '--side-muted': '#84604e',
    '--login-a': '#5a4028', '--login-b': '#ac5a6e', '--login-c': '#ecdcc0',
    '--orb-a': '#fffaf0', '--orb-b': '#ead8b8', '--orb-c': '#a88658',
  },
  // Bright pink icing shell, golden bun taskbar, cherry red start button, white icing inside.
  icedbun: {
    '--title-a': '#f882b6', '--title-b': '#d64084', '--title-c': '#ae2a66',
    '--title-inactive-a': '#f0c0d6', '--title-inactive-b': '#d496b2',
    '--frame': '#c03878', '--frame-inactive': '#dcaac2',
    '--body': '#fffdfc', '--face': '#fbf2f0', '--face-dark': '#dec8c6', '--text': '#2a1a1e', '--muted': '#7a5a62',
    '--accent': '#e8303e', '--accent-dark': '#b01e2c', '--link': '#bc2e6c',
    '--taskbar-a': '#d8a052', '--taskbar-b': '#ae702c', '--taskbar-c': '#88541a',
    '--start-a': '#f45a5e', '--start-b': '#cc262e', '--start-c': '#9c161e',
    '--tray-a': '#ec7aac', '--tray-b': '#cc4484', '--select': '#cc3c7a',
    '--title-hi': '#ffd2e6', '--title-inactive-hi': '#fae4ee', '--taskbar-hi': '#f2ca86', '--tray-hi': '#ffc0da', '--start-hi': '#ffb4b4',
    '--tbbtn-a': '#ffbcd8', '--tbbtn-b': '#de5292', '--tbbtn-c': '#c23e7a',
    '--task-a': '#d49e54', '--task-b': '#ae742e', '--task-c': '#a26a28', '--task-border': '#704410',
    '--task-active-a': '#7c4a14', '--task-active-b': '#8c561a',
    '--menu-head-a': '#fa8cbc', '--menu-head-b': '#d24282', '--menu-foot-a': '#cc944a', '--menu-foot-b': '#ae702c', '--menu-accent': '#e8303e',
    '--side-bg': '#fdeef4', '--side-border': '#f4c4d8', '--side-text': '#6a1838', '--side-muted': '#9a4668',
    '--login-a': '#88541a', '--login-b': '#e05896', '--login-c': '#ffe6f0',
    '--orb-a': '#ffffff', '--orb-b': '#ffe4ee', '--orb-c': '#e070a0',
  },
  // Saffron orange shell, crimson syrup start button, golden accents.
  jalebi: {
    '--title-a': '#ff9c38', '--title-b': '#d4620a', '--title-c': '#a84a04',
    '--title-inactive-a': '#eec494', '--title-inactive-b': '#cc9860',
    '--frame': '#b04e06', '--frame-inactive': '#daa878',
    '--body': '#fffaf0', '--face': '#f8eedc', '--face-dark': '#dcc8a4', '--text': '#2a1c0a', '--muted': '#7a6040',
    '--accent': '#f0a020', '--accent-dark': '#a85400', '--link': '#a84800',
    '--taskbar-a': '#ec7e22', '--taskbar-b': '#c4560c', '--taskbar-c': '#963e06',
    '--start-a': '#e85048', '--start-b': '#bc2a26', '--start-c': '#8a1a18',
    '--tray-a': '#e09422', '--tray-b': '#ac6408', '--select': '#b84e0a',
    '--title-hi': '#ffd690', '--title-inactive-hi': '#fbe4c4', '--taskbar-hi': '#ffb860', '--tray-hi': '#ffcc66', '--start-hi': '#ffb0a8',
    '--tbbtn-a': '#ffc880', '--tbbtn-b': '#dc7016', '--tbbtn-c': '#c05c0e',
    '--task-a': '#ec8a36', '--task-b': '#cc6418', '--task-c': '#c05a12', '--task-border': '#843004',
    '--task-active-a': '#9a3c06', '--task-active-b': '#ac4808',
    '--menu-head-a': '#ffa848', '--menu-head-b': '#d4620a', '--menu-foot-a': '#e47e26', '--menu-foot-b': '#c4560c', '--menu-accent': '#ffd060',
    '--side-bg': '#fff0d8', '--side-border': '#f2cc94', '--side-text': '#5a2a00', '--side-muted': '#925c28',
    '--login-a': '#8e2a06', '--login-b': '#e0700e', '--login-c': '#ffd060',
    '--orb-a': '#fff8d8', '--orb-b': '#ffc430', '--orb-c': '#c86a00',
  },
  // Dusk violet shell, pistachio start button, saffron accents, cardamom cream inside.
  kulfi: {
    '--title-a': '#8a78d0', '--title-b': '#5a48a2', '--title-c': '#403280',
    '--title-inactive-a': '#c0b6e0', '--title-inactive-b': '#9c90c6',
    '--frame': '#483a8e', '--frame-inactive': '#aca2d2',
    '--body': '#fcf9ee', '--face': '#f2ecd8', '--face-dark': '#d0c6a4', '--text': '#221e14', '--muted': '#6e6650',
    '--accent': '#f0a830', '--accent-dark': '#9a6000', '--link': '#5040a0',
    '--taskbar-a': '#7462c0', '--taskbar-b': '#54449c', '--taskbar-c': '#3c307c',
    '--start-a': '#94c25e', '--start-b': '#5e9232', '--start-c': '#467220',
    '--tray-a': '#c07096', '--tray-b': '#9c4e78', '--select': '#5a48a2',
    '--title-hi': '#c4b8f0', '--title-inactive-hi': '#e2dcf2', '--taskbar-hi': '#9a88dc', '--tray-hi': '#e4a2c0', '--start-hi': '#d4eeaa',
    '--tbbtn-a': '#b4a8ec', '--tbbtn-b': '#6a58b8', '--tbbtn-c': '#5646a0',
    '--task-a': '#8a7ad2', '--task-b': '#6c5cb8', '--task-c': '#6252ac', '--task-border': '#2e2468',
    '--task-active-a': '#3a2e7a', '--task-active-b': '#44378a',
    '--menu-head-a': '#8e7cd4', '--menu-head-b': '#5a48a2', '--menu-foot-a': '#7a68c4', '--menu-foot-b': '#54449c', '--menu-accent': '#f0a830',
    '--side-bg': '#f4f0dc', '--side-border': '#dcd2aa', '--side-text': '#3a3018', '--side-muted': '#726640',
    '--login-a': '#2c2466', '--login-b': '#8a6ab8', '--login-c': '#f0a830',
    '--orb-a': '#fff6dc', '--orb-b': '#f4b440', '--orb-c': '#c06c00',
  },
};

const LOW = {
  apricot: 'linear-gradient(180deg, #7fb0ec 0%, #9cc7f0 55%, #6ea852 55.1%, #4f8f37 100%)',
  baklava: 'linear-gradient(180deg, #a8701a 0%, #7a4a0c 60%, #4a2804 100%)',
  churro: 'linear-gradient(180deg, #6a2e1c 0%, #c06a38 40%, #f2a860 60%, #b8743c 60.1%, #6a3214 100%)',
  dango: 'linear-gradient(180deg, #f2a8c2 0%, #fde0ea 45%, #fff4ec 62%, #94c060 62.1%, #567e2c 100%)',
  fudge: 'linear-gradient(160deg, #24100a 0%, #4a2814 55%, #7a4a2a 100%)',
  gelato: 'linear-gradient(180deg, #c4ece6 0%, #f2fbf4 58%, #7ed4b4 58.1%, #58ba96 72%, #a8c86c 72.1%, #88ac4c 85%, #f29cb0 85.1%, #e07490 100%)',
  halva: 'linear-gradient(170deg, #f6e8d0 0%, #ecc6c4 35%, #ead6b4 60%, #dcc29a 100%)',
  icedbun: 'linear-gradient(180deg, #fff6f9 0%, #fff6f9 14%, #f8a6c8 14.1%, #f590ba 42%, #e8aa62 42.1%, #c8843e 100%)',
  jalebi: 'radial-gradient(ellipse at 60% 95%, #ffd070 0%, #f39030 35%, #c84c0c 70%, #7a1e06 100%)',
  kulfi: 'linear-gradient(180deg, #2a2058 0%, #5a3e8a 30%, #b4628a 52%, #f0a060 64%, #5a3a6e 64.1%, #2e2656 86%, #2c4220 86.1%, #22341a 100%)',
};

const ORDER = [
  ['apricot', 'Apricot', apricotWallpaper],
  ['baklava', 'Baklava', baklavaWallpaper],
  ['churro', 'Churro', churroWallpaper],
  ['dango', 'Dango', dangoWallpaper],
  ['fudge', 'Fudge', fudgeWallpaper],
  ['gelato', 'Gelato', gelatoWallpaper],
  ['halva', 'Halva', halvaWallpaper],
  ['icedbun', 'Iced Bun', icedbunWallpaper],
  ['jalebi', 'Jalebi', jalebiWallpaper],
  ['kulfi', 'Kulfi', kulfiWallpaper],
];

export const THEMES = ORDER.map(([id, name, wallpaper]) => ({
  id,
  name,
  vars: VARS[id],
  defs: LOGO_DEFS[id],
  logo: LOGOS[id],
  wallpaper,
  lowWallpaper: LOW[id],
}));
