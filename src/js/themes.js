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
// A warm dawn over a hazy orchard valley, framed by a branch of ripe apricots (the original release).
function apricotWallpaper() {
  // Orchard hill crest, used for the hill outline and to seat the tree rows on it.
  const crest = (x) => 792 - 30 * Math.sin(x / 250 - 0.5) - 10 * Math.sin(x / 97 + 1);
  let hill = 'M0 1000';
  for (let x = 0; x <= 1600; x += 50) hill += `L${x} ${n(crest(x))}`;
  // Orchard rows are round dots drawn as zero length strokes: one path per row, bigger towards the viewer.
  let trees = '';
  let treeDefs = '';
  for (let k = 0; k < 3; k++) {
    const r = 9 + k * 5;
    let d = '';
    for (let x = 720 - k * 80; x < 1640; x += 50 + k * 20) d += `M${x} ${n(crest(x) + 14 + k * 40)}h.1`;
    treeDefs += `<path id="wp-apricot-t${k}" d="${d}"/>`;
    trees += (k ? `<path d="${d.replace(/h\.1/g, `v${n(r * 1.7)}`)}" stroke="#6e4426" stroke-width="${n(r * 0.36)}"/>` : '') +
      `<use href="#wp-apricot-t${k}" stroke="#3a7a28" stroke-width="${2 * r}"/><use href="#wp-apricot-t${k}" x="${-n(r * 0.22)}" y="${-n(r * 0.28)}" stroke="#62a43e" stroke-width="${n(r * 1.3)}"/>`;
  }
  // Leaves: x, y, rotation, scale, tone (0 light, 1 deep). The last three sit in front of the fruit.
  const leaf = ([x, y, a, s, t]) => `<use href="#wp-apricot-leaf" transform="translate(${x} ${y})rotate(${a})scale(${s})" fill="url(#wp-apricot-l${t})"/>`;
  const apricot = (x, y, s) => `<use href="#wp-apricot-one" transform="translate(${x} ${y})scale(${s})"/>`;
  const back = [[1525, 72, 212, 1.5, 1], [1475, 92, 96, 1.6, 0], [1392, 130, 204, 1.7, 0], [1250, 206, 222, 1.6, 1], [1122, 290, 206, 1.4, 0], [1064, 314, 118, 1.3, 1], [1004, 330, 168, 1.6, 0]];
  const front = [[1336, 160, 104, 1.5, 1], [1196, 244, 78, 1.3, 0], [1300, 176, 150, 1.2, 0]];
  return wpSvg(`<defs>
    ${lin('wp-apricot-sky', [[0, '#4f8fe6'], [0.38, '#9cc7f0'], [0.6, '#ffe6c4'], [0.8, '#ffc48e']])}
    ${rad('wp-apricot-sun', [[0, '#fffbe8'], [0.2, '#fff0c0', 0.95], [0.5, '#ffd89a', 0.5], [1, '#ffc888', 0]])}
    ${lin('wp-apricot-h1', [[0, '#c2c6e0'], [0.6, '#ecd2c2']])}
    ${lin('wp-apricot-h2', [[0, '#a4c292'], [1, '#86b06c']])}
    ${lin('wp-apricot-h3', [[0, '#80b458'], [1, '#52903a']])}
    ${lin('wp-apricot-h4', [[0, '#4c8c34'], [1, '#2a5e1c']])}
    ${lin('wp-apricot-l0', [[0, '#9ed662'], [1, '#4f9a30']])}
    ${lin('wp-apricot-l1', [[0, '#6cb444'], [1, '#2f7426']])}
    ${rad('wp-apricot-fruit', [[0, '#ffe29a'], [0.45, '#ffae48'], [1, '#e2701e']], 'cx=".36" cy=".3" r=".8"')}
    ${rad('wp-apricot-blush', [[0, '#f0522a', 0.55], [1, '#f0522a', 0]], 'cx=".72" cy=".7" r=".5"')}
    ${treeDefs}
    <g id="wp-apricot-one"><circle r="50" fill="url(#wp-apricot-fruit)"/><circle r="50" fill="url(#wp-apricot-blush)"/>
      <path d="M-5 -48C15 -20 12 25 -3 47" fill="none" stroke="#c4560f" stroke-width="2.5" opacity=".4"/>
      <ellipse cx="-20" cy="-21" rx="14" ry="7.5" transform="rotate(-38 -20 -21)" fill="#fff" opacity=".6"/></g>
    <g id="wp-apricot-leaf"><path d="M0 0C12 -24 44 -26 68 0C44 20 12 22 0 0Z"/><path d="M4 0H58" fill="none" stroke="#e4f6b8" stroke-width="1.5" opacity=".6"/></g>
  </defs>
  <rect width="1600" height="1000" fill="url(#wp-apricot-sky)"/>
  <circle class="wp-detail" cx="610" cy="630" r="360" fill="url(#wp-apricot-sun)"/>
  <g class="wp-detail" fill="#fff6e4" opacity=".5"><ellipse cx="930" cy="452" rx="270" ry="9"/><ellipse cx="1090" cy="476" rx="150" ry="6"/><ellipse cx="1420" cy="548" rx="190" ry="7"/></g>
  <path d="M0 660C180 610 360 600 560 640S900 610 1100 600S1440 620 1600 590V1000H0Z" fill="url(#wp-apricot-h1)"/>
  <path d="M0 730C240 660 480 700 720 715S1180 640 1600 700V1000H0Z" fill="url(#wp-apricot-h2)"/>
  <path d="${hill}V1000Z" fill="url(#wp-apricot-h3)"/>
  <g class="wp-detail" fill="none" stroke-linecap="round">${trees}</g>
  <path d="M0 915C380 850 800 890 1100 880S1480 850 1600 865V1000H0Z" fill="url(#wp-apricot-h4)"/>
  <g fill="none" stroke="#6e4426" stroke-linecap="round"><path d="M1640 30C1500 80 1390 120 1260 200S1090 320 1004 330" stroke-width="13"/><path d="M1300 176C1300 200 1296 216 1294 236M1392 130C1394 170 1390 196 1386 214M1150 268C1152 290 1154 306 1152 322" stroke-width="5"/><path class="wp-detail" d="M1636 24C1500 74 1390 114 1260 194" stroke="#b07a4a" stroke-width="3" opacity=".7"/></g>
  ${back.map(leaf).join('')}
  ${apricot(1388, 262, 1)}${apricot(1292, 294, 1.2)}${apricot(1150, 370, 1)}
  ${front.map(leaf).join('')}`.replace(/\n\s*/g, ''));
}

/* ------------------------------------------------------------------ Baklava */
// A little pile of diamond cut baklava, flaky layers and pistachio on show, on a honey gold tray.
function baklavaWallpaper() {
  // Cut face: crust, thin pastry sheets, a pistachio band, more sheets, a syrup soaked base.
  const side = [[0, '#b46c14'], [0.09, '#b46c14']];
  for (let i = 0; i < 9; i++) {
    const o = 0.09 + i * 0.09;
    const tone = i === 3 || i === 4 ? '#9cb452' : i % 2 ? '#f0cc80' : '#fae4a8';
    side.push([o.toFixed(2), tone], [(o + 0.07).toFixed(2), tone], [(o + 0.07).toFixed(2), '#c88a2c'], [(o + 0.09).toFixed(2), '#c88a2c']);
  }
  side.push([0.9, '#9a5a0c'], [1, '#844806']);
  const nuts = [[-24, -3, 8], [-9, -10, 9], [9, -5, 10], [25, 3, 7], [-13, 6, 8], [5, 9, 8], [-2, -1, 9], [33, -8, 5], [-37, 5, 5], [15, -15, 5], [-28, 12, 4], [40, 6, 4]];
  // The tray is scored into diamonds on the same slant as the pieces.
  let score = '';
  for (let c = -720; c <= 1900; c += 160) score += (c < 1000 ? `M0 ${c}L1600 ${c + 800}` : '') + (c > 0 ? `M0 ${c}L1600 ${c - 800}` : '');
  // Each piece is the shared body plus a pistachio heap, turned a different way each time.
  const piece = (x, y, sx, sy) => `<use href="#wp-baklava-piece" x="${x}" y="${y}"/><use href="#wp-baklava-nuts" transform="translate(${x} ${y}) scale(${sx} ${sy})"/>`;
  return wpSvg(`<defs>
    ${lin('wp-baklava-bg', [[0, '#e8b648'], [0.5, '#d89a2e'], [1, '#a8660e']], 'x1="0" y1="0" x2="1" y2="1"')}
    ${lin('wp-baklava-fade', [[0.2, '#e2ac40'], [0.8, '#d89a2e', 0]], 'x1="0" y1="0" x2="1" y2="1"')}
    ${rad('wp-baklava-glow', [[0, '#fff0b4', 0.7], [1, '#ffd978', 0]])}
    ${rad('wp-baklava-shade', [[0.3, '#5a2c00', 0.5], [1, '#5a2c00', 0]])}
    ${lin('wp-baklava-sl', side, 'gradientUnits="userSpaceOnUse" x1="-150" y1="0" x2="-184" y2="67"')}
    <linearGradient id="wp-baklava-sr" href="#wp-baklava-sl" x1="150" x2="184"/>
    ${lin('wp-baklava-top', [[0, '#ffe08a'], [0.5, '#f0b446'], [1, '#d08a20']], 'x1="0" y1="0" x2="1" y2="1"')}
    <g id="wp-baklava-piece">
      <path d="M-150 0L0 75V159L-150 84Z" fill="url(#wp-baklava-sl)"/>
      <path d="M150 0L0 75V159L150 84Z" fill="url(#wp-baklava-sr)"/>
      <path d="M150 0L0 75V159L150 84Z" fill="#6a3600" opacity=".3"/>
      <path d="M0 -75L150 0L0 75L-150 0Z" fill="url(#wp-baklava-top)"/>
      <path class="wp-detail" d="M-128 -2L0 -66L22 -55L-106 9Z" fill="#fff8d8" opacity=".38"/>
      <path d="M-150 0L0 75L150 0" fill="none" stroke="#fff2bc" stroke-width="3" stroke-linejoin="round" opacity=".7"/>
    </g>
    <g id="wp-baklava-nuts" transform="scale(1.3 .9)"><ellipse cx="2" cy="7" rx="48" ry="23" fill="#8a5206" opacity=".3"/>
      ${nuts.map(([a, b, r], i) => `<circle cx="${a}" cy="${b}" r="${r}" fill="${i % 3 ? '#7ea83a' : '#5e8a26'}"/>`).join('')}
      <g class="wp-detail" fill="#c4e080">${nuts.slice(0, 7).map(([a, b, r]) => `<circle cx="${a - 2}" cy="${b - 3}" r="${r - 5}"/>`).join('')}</g></g>
  </defs>
  <rect width="1600" height="1000" fill="url(#wp-baklava-bg)"/>
  <g class="wp-detail"><path d="${score}" transform="translate(0 3)" stroke="#8a5206" stroke-width="3" opacity=".22"/><path d="${score}" stroke="#fff0b8" stroke-width="2.5" opacity=".4"/>
  <rect width="1600" height="1000" fill="url(#wp-baklava-fade)"/>
  <ellipse cx="1130" cy="500" rx="640" ry="420" fill="url(#wp-baklava-glow)"/></g>
  <g transform="translate(1150 500)">
    <ellipse cx="20" cy="176" rx="400" ry="124" fill="url(#wp-baklava-shade)"/>
    ${piece(0, 0, 1, 0.72)}${piece(-158, 80, -1, 0.72)}${piece(158, 80, 1, -0.72)}${piece(0, -31, -1, -0.72)}
  </g>`.replace(/\n\s*/g, ''));
}

/* ------------------------------------------------------------------ Churro */
// Cinnamon sugar dunes at a caramel sunset, with the sun going down inside a great churro arch.
function churroWallpaper() {
  const bands = [[84, '#8a481a'], [78, '#c88440'], [62, '#96551f'], [54, '#dca25a'], [36, '#a4622a'], [28, '#ecb872'], [8, '#b47232']];
  const dunes = [
    ['M0 705C200 640 380 615 560 652C700 680 800 700 940 662C1150 604 1350 596 1600 650', '#e8a868', '#c47e42', '#ffe2b4'],
    ['M0 806C180 790 420 694 640 702C860 710 960 800 1160 790C1340 780 1460 724 1600 704', '#cc8648', '#9c5826', '#f6c890'],
    ['M0 905C300 842 520 862 760 892C1000 922 1300 862 1600 852', '#a05a28', '#6c3210', '#e0a468'],
  ];
  // Each dune: body, a lit crest line, two faint wind ripples and a loose line of sugar glints.
  const crestUse = (i, rest) => `<use href="#wp-churro-c${i}" ${rest}/>`;
  const dune = ([d, a, b, rim], i) => `<path d="${d}V1000H0Z" fill="url(#wp-churro-d${i})"/>` +
    `<g fill="none" stroke="${rim}">${crestUse(i, 'stroke-width="3" opacity=".8"')}<g class="wp-detail">${crestUse(i, `y="${20 + i * 4}" stroke-width="2" opacity=".3"`)}${crestUse(i, `y="${44 + i * 8}" stroke-width="2" opacity=".18"`)}` +
    crestUse(i, `y="9" stroke="#fff8ec" stroke-width="4" stroke-linecap="round" stroke-dasharray=".1 ${31 + i * 9} .1 ${83 + i * 14} .1 ${17 + i * 6} .1 ${59 + i * 21}" opacity=".6"`) + '</g></g>';
  let star = '';
  for (let i = 0; i < 16; i++) star += `${i ? 'L' : 'M'}${n(Math.cos(i * Math.PI / 8) * (i % 2 ? 21 : 28))} ${n(Math.sin(i * Math.PI / 8) * (i % 2 ? 21 : 28))}`;
  const spark = (x, y, s) => `M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}Z`;
  return wpSvg(`<defs>
    ${lin('wp-churro-sky', [[0, '#9a4626'], [0.3, '#cc6e3a'], [0.52, '#f0a05c'], [0.68, '#ffd29a']])}
    ${rad('wp-churro-sun', [[0, '#fff8e0'], [0.25, '#ffe6ac', 0.9], [1, '#ffb868', 0]])}
    ${dunes.map(([d, a, b], i) => lin(`wp-churro-d${i}`, [[0, a], [1, b]]) + `<path id="wp-churro-c${i}" d="${d}"/>`).join('')}
    <path id="wp-churro-loop" d="M985 850C850 575 930 330 1090 330S1330 575 1195 850"/>
    <path id="wp-churro-stick" d="M1486 746L1352 813"/>
    <g id="wp-churro-arch" fill="none" stroke-linecap="round">
      ${bands.map(([w, c]) => `<use href="#wp-churro-loop" stroke="${c}" stroke-width="${w}"/>`).join('')}
      <g class="wp-detail" stroke="#fffaf0"><use href="#wp-churro-loop" stroke-width="4" stroke-dasharray=".1 13 .1 29 .1 7 .1 41 .1 19"/>
      <use href="#wp-churro-loop" transform="translate(-185 -60)scale(1.17 1.1)" stroke-width="4" stroke-dasharray=".1 31 .1 11 .1 23 .1 47 .1 9"/>
      <g transform="translate(185 60)scale(.83 .9)"><use href="#wp-churro-loop" stroke="#ffe8bc" stroke-width="4" opacity=".75"/>
      <use href="#wp-churro-loop" stroke-width="4" stroke-dasharray=".1 17 .1 37 .1 11 .1 53 .1 27"/></g></g>
    </g>
  </defs>
  <rect width="1600" height="1000" fill="url(#wp-churro-sky)"/>
  <circle class="wp-detail" cx="1090" cy="560" r="380" fill="url(#wp-churro-sun)"/>
  <g class="wp-detail" fill="#ffdca8" opacity=".5"><ellipse cx="760" cy="500" rx="250" ry="8"/><ellipse cx="1420" cy="452" rx="200" ry="7"/><ellipse cx="420" cy="560" rx="190" ry="6"/><ellipse cx="1330" cy="556" rx="130" ry="5"/></g>
  <circle cx="1090" cy="556" r="78" fill="#fff0c4"/>
  <use href="#wp-churro-arch" transform="translate(96 440) scale(.36)" opacity=".5"/>
  ${dune(dunes[0], 0)}
  <ellipse class="wp-detail" cx="1090" cy="700" rx="360" ry="70" fill="url(#wp-churro-sun)" opacity=".5"/>
  <use href="#wp-churro-arch"/>
  ${dune(dunes[1], 1)}${dune(dunes[2], 2)}
  <use href="#wp-churro-stick" y="11" stroke="#5a2408" stroke-width="42" stroke-linecap="round" opacity=".22"/>
  <g fill="none">${bands.map(([w, c]) => `<use href="#wp-churro-stick" stroke="${c}" stroke-width="${n(w * 0.62)}"/>`).join('')}
  <use class="wp-detail" href="#wp-churro-stick" stroke="#fffaf0" stroke-width="4" stroke-linecap="round" stroke-dasharray=".1 13 .1 29 .1 7"/>
  <use class="wp-detail" href="#wp-churro-stick" x="-5" y="-15" stroke="#fffaf0" stroke-width="3.5" stroke-linecap="round" stroke-dasharray=".1 21 .1 9 .1 33"/></g>
  <g transform="translate(1352 813) rotate(-26.6) scale(.5 1)"><path d="${star}Z" fill="#f4d09a" stroke="#8a481a" stroke-width="4" stroke-linejoin="round"/><circle r="9" fill="#d09a58"/></g>
  <path class="wp-detail" d="${spark(962, 408, 24)}${spark(1236, 500, 13)}${spark(1052, 322, 11)}${spark(662, 694, 17)}${spark(1392, 762, 14)}${spark(286, 858, 15)}${spark(1500, 640, 9)}" fill="#fffaf0"/>`.replace(/\n\s*/g, ''));
}

/* ------------------------------------------------------------------ Dango */
// Pink spring sky over matcha tea terraces, with a three ball dango skewer as the sun.
function dangoWallpaper() {
  const hills = [
    { cx: 1180, top: 560, w: 760, a: '#bcd98e', b: '#8ab65a', rows: '#5e8e34' },
    { cx: 360, top: 620, w: 720, a: '#a2c86c', b: '#6e9c3e', rows: '#4a7a24' },
    { cx: 880, top: 780, w: 1180, a: '#84b250', b: '#4e7c28', rows: '#335a16' },
  ];
  const mound = (cx, top, w) => `M${cx - w} 1000C${cx - w + 80} ${top + 120} ${cx - 260} ${top} ${cx} ${top}S${cx + w - 80} ${top + 120} ${cx + w} 1000Z`;
  let defs = '';
  const body = hills.map((h, i) => {
    const id = `wp-dango-h${i}`;
    defs += lin(id, [[0, h.a], [1, h.b]]) + `<path id="${id}p" d="${mound(h.cx, h.top, h.w)}"/><clipPath id="${id}c"><use href="#${id}p"/></clipPath>`;
    // Tea rows are the hill outline again, stepped down the slope: a dark hedge line and a thin lit edge.
    let rows = '';
    for (let k = 1; k < 7; k++) rows += `<use href="#${id}p" y="${k * 56}"/>`;
    return `<use href="#${id}p" fill="url(#${id})"/>` +
      `<g clip-path="url(#${id}c)" fill="none"><g stroke="${h.rows}" stroke-width="16" opacity=".35"><g id="${id}r">${rows}</g></g>` +
      `<g class="wp-detail" stroke="#f4ffd8" stroke-width="3" opacity=".3"><use href="#${id}r" y="-10"/></g></g>`;
  });
  // Petals: x, y, rotation, scale. They leave the tree and drift right on the wind.
  const drift = [[556, 522, 70, 1.1], [628, 470, 20, 1.4], [722, 492, 110, 1], [806, 412, -30, 1.5], [912, 446, 60, 1.1], [1004, 352, 15, 1.7], [690, 380, -70, 0.9], [868, 300, 130, 1.2], [990, 530, -15, 1.3], [1462, 500, 40, 1.6], [1262, 520, 80, 1.2], [1520, 300, -50, 1]];
  const fallen = [[720, 690, 80, 1.4], [1330, 640, 20, 1.2], [560, 850, 120, 1.6], [1180, 800, -70, 1.7], [240, 720, 30, 1.2]];
  const petal = ([x, y, a, s]) => `<use href="#wp-dango-p" transform="translate(${x} ${y})rotate(${a})scale(${s})"/>`;
  const ball = (x, y, id) => `<circle cx="${x}" cy="${y}" r="66" fill="url(#wp-dango-${id})"/><use class="wp-detail" href="#wp-dango-shine" x="${x}" y="${y}"/>`;
  return wpSvg(`<defs>
    ${lin('wp-dango-sky', [[0, '#f09cba'], [0.4, '#f8c6d8'], [0.66, '#fde6e2'], [1, '#f4f2d8']])}
    ${rad('wp-dango-pink', [[0, '#ffe0ea'], [0.7, '#f59ab8'], [1, '#d8648c']], 'cx="0.35" cy="0.3" r="0.75"')}
    ${rad('wp-dango-white', [[0, '#ffffff'], [0.75, '#fbf2ec'], [1, '#dcc8c0']], 'cx="0.35" cy="0.3" r="0.75"')}
    ${rad('wp-dango-green', [[0, '#d8ecb0'], [0.7, '#94c060'], [1, '#5e8e34']], 'cx="0.35" cy="0.3" r="0.75"')}
    ${rad('wp-dango-glow', [[0, '#fff', 0.85], [0.5, '#fff4f6', 0.4], [1, '#fff', 0]])}
    ${lin('wp-dango-cloud', [[0, '#fff', 0.9], [1, '#fff', 0.15]])}
    <ellipse id="wp-dango-shine" cx="-24" cy="-30" rx="24" ry="13" transform="rotate(-38 -24 -30)" fill="#fff" opacity=".7"/>
    <path id="wp-dango-p" d="M0 0C-8 -6 -9 -16 -3 -22L0 -18L3 -22C9 -16 8 -6 0 0Z"/>
    ${defs}
  </defs>
  <rect width="1600" height="1000" fill="url(#wp-dango-sky)"/>
  <circle class="wp-detail" cx="1210" cy="335" r="330" fill="url(#wp-dango-glow)"/>
  <path class="wp-detail" d="M500 250a34 34 0 0 1 52 -36a52 52 0 0 1 96 -8a40 40 0 0 1 60 44a22 22 0 0 1 -6 42h-190a22 22 0 0 1 -12 -42Z" fill="url(#wp-dango-cloud)"/>
  <path d="M1030 515L1410 135" stroke="#a87a44" stroke-width="12" stroke-linecap="round"/>
  <path class="wp-detail" d="M1028 512L1408 132" stroke="#dcb884" stroke-width="3"/>
  ${ball(1300, 245, 'pink')}${ball(1210, 335, 'white')}${ball(1120, 425, 'green')}
  ${body[0]}${body[1]}
  <path d="M452 636C456 600 448 580 436 556M454 600C462 580 474 572 488 562" fill="none" stroke="#7a4a3a" stroke-width="9" stroke-linecap="round"/>
  <g fill="#f08cb0"><circle cx="452" cy="524" r="44"/><circle cx="410" cy="548" r="30"/><circle cx="498" cy="544" r="34"/></g>
  <g class="wp-detail" fill="#fbc4d8"><circle cx="440" cy="508" r="26"/><circle cx="402" cy="540" r="15"/><circle cx="492" cy="530" r="18"/></g>
  ${body[2]}
  <g class="wp-detail"><g fill="#ee7ea8">${drift.map(petal).join('')}</g><g fill="#ffd4e2">${fallen.map(petal).join('')}</g></g>`.replace(/\n\s*/g, ''));
}

/* ------------------------------------------------------------------ Fudge */
// Slow glossy waves of melted chocolate and cream, with a stack of marbled fudge squares.
function fudgeWallpaper() {
  // Each wave crest is two cubic curves through seven points.
  const waves = [
    [[0, 520], [300, 430], [520, 580], [860, 480], [1200, 380], [1380, 320], [1600, 360]],
    [[0, 650], [340, 550], [600, 710], [940, 610], [1280, 510], [1400, 470], [1600, 510]],
    [[0, 790], [360, 690], [640, 850], [980, 760], [1320, 670], [1420, 630], [1600, 670]],
    [[0, 920], [400, 840], [700, 960], [1040, 890], [1380, 820], [1440, 800], [1600, 830]],
  ];
  const tones = [['#7c4a2a', '#56301a'], ['#8e5834', '#643a1e'], ['#a06840', '#744624'], ['#b47a4c', '#84522c']];
  const fwd = (p, dy) => `M${p[0][0]} ${p[0][1] + dy}C${p.slice(1, 4).map(([x, y]) => `${x} ${y + dy}`).join(' ')}C${p.slice(4).map(([x, y]) => `${x} ${y + dy}`).join(' ')}`;
  // The same curve drawn right to left, each point pushed down by its own amount, to close a ribbon.
  const rev = (p, dy) => `L${p[6][0]} ${p[6][1] + dy[6]}C${[5, 4, 3].map((i) => `${p[i][0]} ${p[i][1] + dy[i]}`).join(' ')}C${[2, 1, 0].map((i) => `${p[i][0]} ${p[i][1] + dy[i]}`).join(' ')}Z`;
  const wave = (i) => {
    const p = waves[i];
    let s = `<path d="${fwd(p, 0)}V1000H0Z" fill="url(#wp-fudge-w${i})"/>` +
      `<path class="wp-detail" d="${fwd(p, 12)}" fill="none" stroke="url(#wp-fudge-sheen)" stroke-width="${9 - i}" stroke-linecap="round"/>`;
    if (i % 2 === 0) {
      const top = i ? 44 : 52;
      const thick = i ? [56, 62, 70, 64, 56, 54, 58] : [66, 84, 92, 76, 66, 70, 82];
      s += `<path d="${fwd(p, top)}${rev(p, thick)}" fill="url(#wp-fudge-cream)"/>` +
        `<path class="wp-detail" d="${fwd(p, top + 4)}" fill="none" stroke="#fffdf4" stroke-width="3" opacity=".8"/>`;
    }
    return s;
  };
  const block = (x, y, flip) => `<g transform="translate(${x} ${y})">
    <path d="M-96 0L0 48V125L-96 77Z" fill="url(#wp-fudge-fl)"/><path d="M96 0L0 48V125L96 77Z" fill="url(#wp-fudge-fr)"/>
    <path d="M0 -48L96 0L0 48L-96 0Z" fill="url(#wp-fudge-ft)"/>
    <path d="M-52 -4C-30 -26 -12 12 14 -8S50 -8 58 6" transform="scale(${flip})" fill="none" stroke="#f4e2ba" stroke-width="6" stroke-linecap="round"/>
    <path class="wp-detail" d="M-80 -1L0 -41L14 -34L-66 6Z" fill="#fff" opacity=".2"/>
    <path d="M-96 0L0 48L96 0" fill="none" stroke="#e0b088" stroke-width="2.5" stroke-linejoin="round" opacity=".7"/>
    <path class="wp-detail" d="M-74 32l10 -1l3 7l-9 4zM-42 68l11 1l-1 8l-9 1zM-24 48l8 3l-2 7l-8 -3zM-66 70l6 3l-5 5zM32 76l10 -5l3 8l-9 3zM68 38l8 -3l2 7l-7 3z" fill="#cc9a62"/></g>`;
  return wpSvg(`<defs>
    ${lin('wp-fudge-bg', [[0, '#5a341c'], [0.6, '#3e2010'], [1, '#2e160a']], 'x1="0" y1="0" x2="1" y2="1"')}
    ${rad('wp-fudge-glow', [[0, '#d09a64', 0.6], [1, '#c88850', 0]])}
    ${lin('wp-fudge-sheen', [[0.05, '#fff', 0], [0.3, '#ffe8cc', 0.4], [0.5, '#fff', 0.04], [0.78, '#ffe8cc', 0.34], [1, '#fff', 0]], 'x1="0" y1="0" x2="1" y2="0"')}
    ${lin('wp-fudge-cream', [[0, '#fff4d8'], [1, '#e6c890']])}
    ${lin('wp-fudge-ft', [[0, '#b88458'], [1, '#8a5a36']], 'x1="0" y1="0" x2="1" y2="1"')}
    ${lin('wp-fudge-fl', [[0, '#7e4e2e'], [1, '#5c3418']])}
    ${lin('wp-fudge-fr', [[0, '#583018'], [1, '#3a1c0a']])}
    ${rad('wp-fudge-shade', [[0.2, '#1c0a02', 0.55], [1, '#1c0a02', 0]])}
    ${waves.map((w, i) => lin(`wp-fudge-w${i}`, [[0, tones[i][0]], [1, tones[i][1]]])).join('')}
  </defs>
  <rect width="1600" height="1000" fill="url(#wp-fudge-bg)"/>
  <ellipse class="wp-detail" cx="520" cy="200" rx="760" ry="380" fill="url(#wp-fudge-glow)"/>
  ${wave(0)}
  <ellipse cx="1300" cy="468" rx="250" ry="56" fill="url(#wp-fudge-shade)"/>
  ${block(1390, 352, '-1 1')}${block(1200, 400, '1 1')}${block(1295, 280, '-.9 -.8')}
  ${wave(1)}${wave(2)}${wave(3)}`.replace(/\n\s*/g, ''));
}

/* ------------------------------------------------------------------ Gelato */
// A wafer sun setting behind three rows of gelato scoops (mint, pistachio, strawberry),
// each with a melting cap that follows the scoops. Far rows are paler for depth.
function gelatoWallpaper() {
  // Each row is a start point and a list of scoops: [end x, end y, height of the dome].
  const rows = [
    { at: [-40, 600], scoops: [[230, 590, 46], [520, 576, 66], [760, 586, 40], [1010, 566, 58], [1400, 584, 128], [1660, 590, 52]],
      body: ['#a6e4ce', '#74ccae'], cap: '#dcf7ec', drips: [[110, 30], [330, 58], [640, 22], [890, 44], [1130, 26], [1262, 70], [1520, 40]] },
    { at: [-60, 738], scoops: [[300, 722, 74], [560, 732, 38], [900, 716, 84], [1150, 736, 44], [1420, 722, 60], [1660, 732, 68]],
      body: ['#bfdc88', '#8cb24e'], cap: '#e8f4c4', drips: [[70, 36], [190, 64], [430, 26], [690, 52], [790, 78], [1030, 30], [1290, 60], [1545, 40]] },
    { at: [-40, 872], scoops: [[200, 862, 50], [560, 852, 90], [800, 872, 40], [1090, 862, 60], [1500, 852, 94], [1660, 866, 30]],
      body: ['#f8aec0', '#e27892'], cap: '#ffdfe6', drips: [[90, 28], [330, 50], [440, 24], [690, 34], [960, 46], [1220, 30], [1350, 62], [1585, 26]] },
  ];
  const THICK = 34;
  // Height of the top edge of a row at x (each scoop is a parabola between its two ends).
  const topAt = (row, x) => {
    let [x0, y0] = row.at;
    for (const [x1, y1, lift] of row.scoops) {
      if (x <= x1) {
        const t = (x - x0) / (x1 - x0);
        return y0 + (y1 - y0) * t - 4 * lift * t * (1 - t);
      }
      [x0, y0] = [x1, y1];
    }
    return y0;
  };
  let defs = '';
  let body = '';
  rows.forEach((row, i) => {
    let [x0, y0] = row.at;
    let d = `M${x0} ${y0}`;
    for (const [x1, y1, lift] of row.scoops) {
      d += `Q${(x0 + x1) / 2} ${n((y0 + y1) / 2 - 2 * lift)} ${x1} ${y1}`;
      [x0, y0] = [x1, y1];
    }
    // One drip: it leaves the cap with two small fillets and ends in a round tip.
    let drips = '';
    for (const [x, len] of row.drips) {
      const w = n(10 + len / 7);
      const ya = n(topAt(row, x - w - 16) + THICK - 12);
      const yc = n(topAt(row, x + w + 16) + THICK - 12);
      const yt = Math.max(ya, yc) + 26;
      const yb = n(topAt(row, x) + THICK + len);
      drips += `M${x - w - 16} ${ya}Q${x - w} ${ya} ${x - w} ${yt}V${yb}a${w} ${w} 0 0 0 ${2 * w} 0V${yt}Q${x + w} ${yc} ${x + w + 16} ${yc}Z`;
    }
    const id = `wp-gelato-b${i}`;
    defs += lin(`${id}g`, [[0, row.body[0]], [1, row.body[1]]], `gradientUnits="userSpaceOnUse" x1="0" y1="${row.at[1] - 80}" x2="0" y2="${row.at[1] + 150}"`) +
      `<path id="${id}" d="${d}V1100H-60Z"/>`;
    // Cap colour first, then the same shape again a little lower in the body colour.
    body += `<use href="#${id}" fill="${row.cap}"/><use href="#${id}" y="${THICK}" fill="url(#${id}g)"/>` +
      `<path d="${drips}" fill="${row.cap}"/>` +
      `<use class="wp-detail" href="#${id}" y="8" fill="none" stroke="#ffffff" stroke-width="4" opacity="0.6"/>`;
  });
  // Sprinkles sit on the nearest cap only, one every 60 px or so, never in the sky.
  const r = rng(3);
  const colors = ['#f25c84', '#39b48e', '#f2b830', '#6c9cec', '#a678dc'];
  const strokes = colors.map(() => '');
  for (let i = 0, x = 14; x < 1600; x += 46 + r() * 26, i++) {
    const a = r() * Math.PI;
    const y = topAt(rows[2], x) + 11 + r() * 13;
    strokes[i % colors.length] += `M${n(x)} ${n(y)}l${n(Math.cos(a) * 11)} ${n(Math.sin(a) * 11)}`;
  }
  const sprinkles = strokes.map((d, i) => `<path d="${d}" stroke="${colors[i]}"/>`).join('');
  let hatch = '';
  for (let k = -5; k <= 5; k++) hatch += `M${1190 + k * 34 - 200} 190l400 400M${1190 + k * 34 + 200} 190l-400 400`;
  return wpSvg(`<defs>
    ${lin('wp-gelato-sky', [[0, '#bfe9e4'], [0.5, '#eefaf2'], [0.62, '#fff4e4']])}
    ${rad('wp-gelato-sun', [[0, '#fde6b4'], [0.75, '#f2c476'], [1, '#dba050']], 'cx="0.4" cy="0.3" r="0.75"')}
    ${rad('wp-gelato-glow', [[0, '#fff3cc', 0.95], [0.45, '#fff3cc', 0.4], [1, '#fff3cc', 0]])}
    <clipPath id="wp-gelato-sunclip"><circle cx="1190" cy="390" r="128"/></clipPath>
    ${defs}
  </defs>
  <rect width="1600" height="1000" fill="url(#wp-gelato-sky)"/>
  <circle class="wp-detail" cx="1190" cy="390" r="340" fill="url(#wp-gelato-glow)"/>
  <circle cx="1190" cy="390" r="136" fill="#c88a40"/>
  <circle cx="1190" cy="390" r="132" fill="url(#wp-gelato-sun)"/>
  <g class="wp-detail" clip-path="url(#wp-gelato-sunclip)" fill="none">
    <path d="${hatch}" stroke="#c48a3c" stroke-width="6" opacity="0.5"/>
    <path d="${hatch}" stroke="#fff0c8" stroke-width="2" opacity="0.6" transform="translate(-3 -4)"/>
  </g>
  <circle class="wp-detail" cx="1190" cy="390" r="125" fill="none" stroke="#fff0c8" stroke-width="3" opacity="0.55"/>
  ${body}
  <g class="wp-detail" stroke-width="5" stroke-linecap="round">${sprinkles}</g>`);
}

/* ------------------------------------------------------------------ Halva */
// A cut slab of marbled halva: rose, cocoa and pistachio veins that all follow one flow
// (so they never cross), a few pistachio pieces in the widest vein, and sesame seeds.
function halvaWallpaper() {
  // Height of the flow line numbered c at x. The slope in c stays positive, so lines never cross.
  const flow = (x, c) => c + 78 * Math.sin(x / 250 + c / 340 + 0.5) + 24 * Math.sin(x / 128 + c / 230 + 2);
  // A smooth curve along flow line c, as path data without the leading M.
  const line = (c, back) => {
    const pts = [];
    for (let x = -260; x <= 1860; x += 176) pts.push([x, flow(x, c)]);
    if (back) pts.reverse();
    let d = `${pts[0][0]} ${n(pts[0][1])}Q${pts[1][0]} ${n(pts[1][1])} `;
    for (let i = 1; i < pts.length - 1; i++) d += `${i > 1 ? 'T' : ''}${(pts[i][0] + pts[i + 1][0]) / 2} ${n((pts[i][1] + pts[i + 1][1]) / 2)}`;
    return d;
  };
  // Wide veins as [from, to, colour, opacity]. The rose vein around 540 carries the detail.
  const wide = [
    [-190, -90, '#dc9aa8', 0.4], [150, 205, '#e8b4bc', 0.38], [420, 668, '#d98c9e', 0.5], [452, 492, '#f4ccd2', 0.75],
    [712, 762, '#b4c888', 0.5], [880, 1010, '#c98f86', 0.42], [1120, 1330, '#dc9aa8', 0.42],
  ];
  // Thin veins as [flow line, colour, width, opacity].
  const thin = [
    [46, '#fffaf0', 10, 0.7], [239, '#8a6446', 5, 0.4], [566, '#fffaf0', 11, 0.8], [631, '#7c563c', 6, 0.5],
    [780, '#fffaf0', 5, 0.7], [930, '#fbe6dc', 10, 0.7], [1036, '#7c563c', 5, 0.4], [1188, '#f4ccd2', 14, 0.7],
  ];
  const marble = wide.map(([a, b, c, o]) => `<path d="M${line(a)}L${line(b, true)}Z" fill="${c}" opacity="${o}"/>`).join('') +
    '<g fill="none">' + thin.map(([c, col, w, o]) => `<path d="M${line(c)}" stroke="${col}" stroke-width="${w}" opacity="${o}"/>`).join('') + '</g>';
  // Pistachio pieces, each [x, flow line, angle, size], kept to the right half of the wide vein.
  const nuts = [[1010, 520, -20, 1], [1130, 610, 24, 0.8], [1260, 500, 8, 1.15], [1385, 590, -32, 0.9], [1500, 470, 30, 0.75], [820, 600, 40, 0.7]]
    .map(([x, c, a, k]) => `<g transform="translate(${x} ${n(flow(x, c))}) rotate(${a}) scale(${k})"><ellipse rx="25" ry="15" fill="#74883e"/><ellipse cx="-1" cy="-2" rx="21" ry="11" fill="#b2ca74"/><path class="wp-detail" d="M-14 -5q13 -7 27 -1" fill="none" stroke="#dcecb0" stroke-width="3" stroke-linecap="round"/></g>`).join('');
  // Sesame seeds on a loose grid so they never clump.
  const r = rng(19);
  let seeds = '';
  for (let gy = 0; gy < 6; gy++) {
    for (let gx = 0; gx < 9; gx++) {
      if (r() < 0.22) { r(); r(); r(); continue; }
      const a = r() * Math.PI;
      seeds += `M${n(gx * 180 + 30 + r() * 120)} ${n(gy * 170 + 20 + r() * 120)}l${n(Math.cos(a) * 7)} ${n(Math.sin(a) * 7)}`;
    }
  }
  return wpSvg(`<defs>
    ${lin('wp-halva-bg', [[0, '#f8ecd6'], [0.55, '#eedcbc'], [1, '#e2caa2']], 'x1="0" y1="0" x2="0.5" y2="1"')}
    ${rad('wp-halva-sheen', [[0, '#ffffff', 0.55], [1, '#ffffff', 0]])}
    <path id="wp-halva-seeds" d="${seeds}"/>
  </defs>
  <rect width="1600" height="1000" fill="url(#wp-halva-bg)"/>
  <g transform="rotate(-17 800 500)">${marble}${nuts}</g>
  <ellipse class="wp-detail" cx="1020" cy="250" rx="640" ry="230" fill="url(#wp-halva-sheen)" transform="rotate(-17 1020 250)"/>
  <g class="wp-detail" fill="none" stroke-linecap="round" stroke-width="6">
    <use href="#wp-halva-seeds" x="1" y="2" stroke="#a07850" opacity="0.45"/>
    <use href="#wp-halva-seeds" stroke="#fff8e6"/>
  </g>`);
}

/* ------------------------------------------------------------------ Iced Bun */
// The top of one big golden bun against a candy striped wall: pink icing runs down its
// dome in drips, with sprinkles and a cherry sitting on the icing.
function icedbunWallpaper() {
  // The bun and the icing are two wide ellipses around the same center below the screen.
  const arc = (rx, ry) => (x) => 1190 - ry * Math.sqrt(1 - ((x - 800) / rx) ** 2);
  const icingTop = arc(1330, 862);
  const icingLow = (x) => arc(1300, 810)(x) + 112;
  // Lower edge of the icing, right to left: [width, drip length]. Length 0 is the arch between two drips.
  const edge = [[150, 0], [70, 70], [120, 0], [84, 150], [96, 0], [62, 40], [170, 0], [76, 110], [110, 0], [66, 60],
    [150, 0], [88, 180], [104, 0], [62, 50], [140, 0], [72, 90], [70, 0]];
  let x = 1640;
  let icing = `M-40 ${n(icingTop(-40))}A1330 862 0 0 1 1640 ${n(icingTop(1640))}L1640 ${n(icingLow(1640))}`;
  // Every piece starts and ends going straight up or down, so the whole edge is one smooth wave.
  for (const [w, len] of edge) {
    const y0 = n(icingLow(x));
    const y1 = n(icingLow(x - w));
    const reach = len ? len * 1.34 : -Math.min(44, w * 0.3);
    icing += `C${x} ${n(y0 + reach)} ${x - w} ${n(y1 + reach)} ${x - w} ${y1}`;
    x -= w;
  }
  // Sprinkles on a loose row along the icing, skipping the spot where the cherry sits.
  const r = rng(23);
  const colors = ['#ffffff', '#f8d24a', '#6cc4f2', '#9cdc6c', '#e8303e'];
  const strokes = colors.map(() => '');
  for (let i = 0, sx = 30; sx < 1580; sx += 40 + r() * 24, i++) {
    const top = icingTop(sx) + 34;
    const sy = top + r() * (icingLow(sx) - top - 26);
    const a = r() * Math.PI;
    if (Math.abs(sx - 1130) < 100 && sy < 420) continue;
    strokes[i % colors.length] += `M${n(sx)} ${n(sy)}l${n(Math.cos(a) * 13)} ${n(Math.sin(a) * 13)}`;
  }
  const sprinkles = strokes.map((d, i) => `<path d="${d}" stroke="${colors[i]}"/>`).join('');
  let stripes = '';
  for (let sx = 40; sx < 1600; sx += 160) stripes += `M${sx} 0h80v700h-80z`;
  const gloss = arc(1300, 838);
  return wpSvg(`<defs>
    ${lin('wp-icedbun-wall', [[0, '#fbcfde'], [0.55, '#ffe8dc']])}
    ${rad('wp-icedbun-bun', [[0, '#f9d290'], [0.45, '#e8ae62'], [1, '#bd7a3a']], 'gradientUnits="userSpaceOnUse" cx="640" cy="470" r="980"')}
    ${lin('wp-icedbun-pink', [[0, '#ffbcd8'], [1, '#f07cae']], 'gradientUnits="userSpaceOnUse" x1="0" y1="330" x2="0" y2="760"')}
    ${rad('wp-icedbun-cherry', [[0, '#ff8a8a'], [0.5, '#e0262e'], [1, '#8c0c16']], 'cx="0.35" cy="0.3" r="0.8"')}
    <path id="wp-icedbun-icing" d="${icing}Z"/>
  </defs>
  <rect width="1600" height="1000" fill="url(#wp-icedbun-wall)"/>
  <path class="wp-detail" d="${stripes}" fill="#ffffff" opacity="0.3"/>
  <ellipse cx="800" cy="1190" rx="1300" ry="810" fill="url(#wp-icedbun-bun)"/>
  <use class="wp-detail" href="#wp-icedbun-icing" y="12" fill="#8a4a14" opacity="0.28"/>
  <use href="#wp-icedbun-icing" y="-4" fill="#e86aa4"/>
  <use href="#wp-icedbun-icing" fill="url(#wp-icedbun-pink)"/>
  <path class="wp-detail" d="M330 ${n(gloss(330))}A1300 838 0 0 1 960 ${n(gloss(960))}M1010 ${n(gloss(1010))}A1300 838 0 0 1 1050 ${n(gloss(1050))}" fill="none" stroke="#ffffff" stroke-width="11" stroke-linecap="round" opacity="0.6"/>
  <g class="wp-detail" stroke-width="7" stroke-linecap="round">${sprinkles}</g>
  <ellipse cx="1136" cy="366" rx="64" ry="13" fill="#c2447e" opacity="0.4"/>
  <path d="M1134 262C1140 222 1168 190 1212 174" fill="none" stroke="#6a4a22" stroke-width="8" stroke-linecap="round"/>
  <circle cx="1130" cy="310" r="60" fill="url(#wp-icedbun-cherry)"/>
  <path d="M1112 258q22 12 44 0" fill="none" stroke="#8c0c16" stroke-width="5" stroke-linecap="round" opacity="0.6"/>
  <ellipse class="wp-detail" cx="1106" cy="288" rx="18" ry="10" fill="#ffffff" opacity="0.6" transform="rotate(-35 1106 288)"/>
  <circle class="wp-detail" cx="1094" cy="312" r="4" fill="#ffffff" opacity="0.5"/>`);
}

/* ------------------------------------------------------------------ Jalebi */
// Three hand piped jalebis, sticky with syrup, on a saffron glow. Each coil wobbles in its
// own way and ends in a stroke laid back across the top, the way they are really piped.
function jalebiWallpaper() {
  const f = (v) => +v.toFixed(1);
  // Smooth path that runs between the midpoints of the given points, bending toward each point.
  const smooth = (pts) => {
    const mid = (i) => `${f((pts[i][0] + pts[i + 1][0]) / 2)} ${f((pts[i][1] + pts[i + 1][1]) / 2)}`;
    let d = `M${mid(0)}Q${f(pts[1][0])} ${f(pts[1][1])} `;
    for (let i = 1; i < pts.length - 1; i++) d += `${i > 1 ? 'T' : ''}${mid(i)}`;
    return d;
  };
  // One jalebi in its own units (about 140 across the radius): a wobbly coil, and the closing
  // stroke that swings from the end of the coil back in over the top.
  const piped = (turns, wob, phase) => {
    const end = turns * 2 * Math.PI;
    const at = (t, k = 1) => {
      const rr = 16 + 40 * t / (2 * Math.PI) + wob * Math.sin(2.3 * t + phase) + wob * 0.6 * Math.sin(0.9 * t + 2 * phase);
      return [k * rr * Math.cos(t), k * rr * Math.sin(t)];
    };
    const coil = [at(0.1)];
    for (let t = 0.4; t < end; t += 0.5) coil.push(at(t));
    coil.push(at(end));
    const ta = end + 2.1;
    const tip = [46 * Math.cos(ta), 46 * Math.sin(ta)];
    // The stroke shares the last points of the coil, so it lies exactly on it where they overlap.
    return [smooth(coil), smooth([...coil.slice(-3), at(end + 0.75, 0.8), tip, tip])];
  };
  // [x, y, size, angle, turns, wobble, phase]. The big one on the right is the focus.
  const items = [[1170, 560, 2.05, -30, 3, 3.2, 0.4], [330, 800, 1.2, 140, 2.6, 3.6, 2.2], [1490, 130, 1.3, 70, 2.8, 3, 4.1]];
  let defs = '';
  let body = '';
  items.forEach(([x, y, k, a, turns, wob, phase], i) => {
    const [coil, tail] = piped(turns, wob, phase);
    defs += `<path id="wp-jalebi-c${i}" d="${coil}"/><path id="wp-jalebi-t${i}" d="${tail}"/>`;
    // Shadow and shine are shifted in screen space so the light comes from the same side on all three.
    const shift = (dx, dy) => `transform="rotate(${-a}) translate(${dx} ${dy}) rotate(${a})"`;
    const layers = (u) => `${u} stroke="#9c3204" stroke-width="33"/>${u} stroke="#f28c12" stroke-width="26"/>` +
      `${u} class="wp-detail" stroke="#ffbe3c" stroke-width="12" ${shift(-3, -4)}/>`;
    const [c, t] = ['c', 't'].map((part) => `<use href="#wp-jalebi-${part}${i}"`);
    body += `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">` +
      `<g class="wp-detail" ${shift(7, 10)} stroke="#641802" stroke-width="34" opacity="0.3">${c}/>${t}/></g>` +
      `${layers(c)}${c} class="wp-detail" stroke="#fff4c0" stroke-width="3.5" stroke-dasharray="26 44 60 30" opacity="0.85" ${shift(-5, -6)}/>` +
      `${layers(t)}${t} class="wp-detail" stroke="#fff4c0" stroke-width="3.5" stroke-dasharray="0 70 40 200" opacity="0.85" ${shift(-5, -6)}/></g>`;
  });
  // Garnish: pistachio slivers and saffron threads, strewn in a loose arc between the jalebis.
  const slivers = [[560, 690, 20], [640, 770, -35], [730, 700, 70], [800, 820, 10], [690, 880, -60], [860, 740, -15], [1480, 880, 40], [1420, 800, -30]]
    .map(([x, y, a]) => `<rect x="${x - 13}" y="${y - 5}" width="26" height="10" rx="5" transform="rotate(${a} ${x} ${y})"/>`).join('');
  const threads = 'M600 800q18 -22 44 -14M760 770q10 26 36 22M850 860q24 -8 34 -30M520 760q-6 -24 12 -38M1500 770q20 10 40 -4M930 800q14 -18 4 -36';
  return wpSvg(`<defs>
    ${rad('wp-jalebi-bg', [[0, '#ffe08a'], [0.3, '#ffa236'], [0.65, '#d8580e'], [1, '#7a1e06']], 'cx="0.6" cy="0.95" r="1.05"')}
    ${rad('wp-jalebi-glow', [[0, '#fff4c8', 0.75], [1, '#fff4c8', 0]])}
    ${defs}
  </defs>
  <rect width="1600" height="1000" fill="url(#wp-jalebi-bg)"/>
  <ellipse class="wp-detail" cx="960" cy="1000" rx="760" ry="380" fill="url(#wp-jalebi-glow)"/>
  <g class="wp-detail">
    <g fill="#5a1602" opacity="0.3" transform="translate(3 5)">${slivers}</g>
    <g fill="#a8c458" stroke="#6e8a2e" stroke-width="2">${slivers}</g>
    <path d="${threads}" fill="none" stroke="#b41c0c" stroke-width="4" stroke-linecap="round"/>
  </g>
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">${body}</g>`);
}

/* ------------------------------------------------------------------ Kulfi */
// The last release: three kulfis on their sticks stand in the hills like landmarks
// over a still lake at dusk, under a crescent moon and the first stars.
function kulfiWallpaper() {
  const r = rng(41);
  // One kulfi in its own units, standing on 0,0 (the same shape as the Kulfi logo): a wooden
  // stick, a tapered body with a round top, a solid shadow side away from the moon, a streak
  // of shine, and chopped pistachio and saffron on top.
  const shape = 'M0 -280C40 -280 68 -250 72 -212L96 -14C96 10 -96 10 -96 -14L-72 -212C-68 -250 -40 -280 0 -280Z';
  const kulfi = '<rect x="-12" y="-10" width="24" height="140" fill="#d8b47a"/><rect x="2" y="-10" width="10" height="140" fill="#b0844c"/>' +
    `<path d="${shape}" fill="url(#wp-kulfi-cream)"/>` +
    '<path d="M0 -280C40 -280 68 -250 72 -212L96 -14C96 -1 62 5 26 5C50 -70 48 -200 18 -278Z" fill="#e2a878"/>' +
    `<path d="${shape}" fill="none" stroke="#a86c30" stroke-width="3"/>` +
    '<path d="M-48 -206L-64 -74" stroke="#ffffff" stroke-width="11" stroke-linecap="round" opacity="0.65"/>' +
    '<path d="M-32 -238l10 6M4 -260l13 -3M36 -234l6 10M-12 -212l11 -4M50 -196l3 11M-46 -198l7 9M14 -186l11 3M-24 -174l9 -5" stroke="#6aa832" stroke-width="7" stroke-linecap="round"/>' +
    '<path d="M22 -216l10 5M-38 -222l8 -6M-6 -240l8 4M38 -168l8 -4" stroke="#e07000" stroke-width="4" stroke-linecap="round"/>';
  // Where they stand: [x, y of the base, size]. Two small ones on the far hills, the big one in front.
  const stand = ([x, y, s]) => `<use href="#wp-kulfi-one" transform="translate(${x} ${y}) scale(${s})"/>`;
  // Stars on a loose grid over the upper sky, smaller toward the horizon. Each is a dot made
  // by a zero length line with round caps, so one path holds a whole size class.
  const stars = ['', '', ''];
  for (let gy = 0; gy < 4; gy++) {
    for (let gx = 0; gx < 11; gx++) {
      const x = gx * 150 + 10 + r() * 130;
      const y = gy * 92 + 8 + r() * 76;
      const size = Math.min(2, Math.floor(r() * 3 + gy * 0.4));
      if (Math.hypot(x - 430, y - 250) > 110) stars[size] += `M${n(x)} ${n(y)}h0`;
    }
  }
  const spark = (x, y, s) => `M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}Z`;
  // The path of light on the water under the glow: short lines that widen toward the shore.
  let shimmer = '';
  for (let i = 0; i < 13; i++) {
    const w = 46 + i * 22 + r() * 30;
    shimmer += `M${n(1030 - w / 2 + (r() - 0.5) * (30 + i * 9))} ${662 + i * 21}h${n(w)}`;
  }
  let ripples = '';
  [[150, 700, 90], [330, 760, 130], [560, 716, 70], [240, 838, 150], [1420, 706, 80], [1500, 784, 120], [620, 850, 110], [1390, 850, 90]]
    .forEach(([x, y, w]) => { ripples += `M${x} ${y}h${w}`; });
  // Reeds in the two bottom corners, each blade with its own height and lean.
  let reeds = '';
  [[70, 100], [150, 140], [1440, 110], [1524, 146]].forEach(([x, h]) => {
    for (let i = -2; i <= 2; i++) {
      const tall = h * (0.55 + r() * 0.45);
      const bx = x + i * 8;
      reeds += `M${bx} 960Q${bx + n(i * 3)} ${n(960 - tall * 0.6)} ${n(bx + i * tall * 0.2 + (r() - 0.5) * 16)} ${n(960 - tall)}`;
    }
  });
  const far = 'M0 640V540C80 524 140 498 220 506C300 514 340 548 420 540C520 528 560 486 660 490C760 494 820 542 920 538C1020 534 1080 500 1180 504C1280 508 1330 548 1420 540C1500 533 1560 514 1600 518V640Z';
  const near = 'M0 640V598C120 580 220 562 340 584C420 598 480 606 560 598C700 582 760 556 880 572C980 586 1060 606 1180 600C1300 592 1380 572 1480 580C1540 585 1580 592 1600 594V640Z';
  return wpSvg(`<defs>
    ${lin('wp-kulfi-sky', [[0, '#2a2160'], [0.3, '#55408e'], [0.58, '#b0628e'], [0.82, '#f29a5c'], [1, '#ffd07a']])}
    ${lin('wp-kulfi-lake', [[0, '#e8a07a'], [0.22, '#96608e'], [1, '#33295e']])}
    ${lin('wp-kulfi-shore', [[0, '#6c9a3c'], [1, '#2e4a1e']])}
    ${lin('wp-kulfi-cream', [[0, '#fff6dc'], [0.55, '#fbe2a8'], [1, '#f0bc70']])}
    ${rad('wp-kulfi-glow', [[0, '#ffe2a0', 0.9], [0.5, '#ffb868', 0.35], [1, '#ffb060', 0]])}
    ${rad('wp-kulfi-halo', [[0, '#fff2c8', 0.35], [1, '#fff2c8', 0]])}
    <mask id="wp-kulfi-moon"><rect width="1600" height="1000" fill="#fff"/><circle cx="452" cy="236" r="42" fill="#000"/></mask>
    <g id="wp-kulfi-one">${kulfi}</g>
    <g id="wp-kulfi-land">
      ${stand([690, 432, 0.55])}${stand([1385, 498, 0.45])}
      <path d="${far}" fill="#9a6298"/>
      ${stand([1080, 500, 1])}
      <path d="${near}" fill="#5a4282"/>
    </g>
  </defs>
  <rect width="1600" height="640" fill="url(#wp-kulfi-sky)"/>
  <rect y="640" width="1600" height="360" fill="url(#wp-kulfi-lake)"/>
  <g class="wp-detail" fill="#fff6dc" stroke="#fff6dc" stroke-linecap="round">
    <path d="${stars[0]}" stroke-width="4.5"/><path d="${stars[1]}" stroke-width="3" opacity="0.85"/><path d="${stars[2]}" stroke-width="2" opacity="0.7"/>
    <path d="${spark(250, 120, 13)}${spark(880, 90, 10)}${spark(1420, 170, 12)}" stroke="none"/>
    <path d="M1236 246l92 -38l-89 43z" stroke="none" opacity="0.6"/>
  </g>
  <ellipse class="wp-detail" cx="1030" cy="640" rx="620" ry="300" fill="url(#wp-kulfi-glow)"/>
  <circle class="wp-detail" cx="430" cy="250" r="130" fill="url(#wp-kulfi-halo)"/>
  <circle cx="430" cy="250" r="48" fill="#fff2c8" mask="url(#wp-kulfi-moon)"/>
  <use href="#wp-kulfi-land"/>
  <use href="#wp-kulfi-land" transform="translate(0 1280) scale(1 -1)" opacity="0.4"/>
  <g class="wp-detail" fill="none" stroke-linecap="round" stroke-width="3">
    <path d="${shimmer}" stroke="#ffe2a8" opacity="0.6"/>
    <path d="${ripples}" stroke="#e8b8c8" opacity="0.3"/>
  </g>
  <path d="M0 892C260 864 560 908 860 886S1380 852 1600 874V1000H0Z" fill="url(#wp-kulfi-shore)"/>
  <path class="wp-detail" d="M0 895C260 867 560 911 860 889S1380 855 1600 877" fill="none" stroke="#b4d87a" stroke-width="3" opacity="0.5"/>
  <path class="wp-detail" d="${reeds}" fill="none" stroke="#24401a" stroke-width="4" stroke-linecap="round"/>`);
}

/* ------------------------------------------------------------------ logos */
// Every logo is the sweet drawn simply with a clock hand from its center.
// Family rules: 1 unit dark outline in the sweet's own hue, light from the top left,
// one soft white gloss mark, and the same two clock hands (pale with a soft dark
// keyline on strong colors, dark on pale sweets).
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
  jalebi: lin('logo-jalebi-a', [[0, '#ffb43c'], [0.5, '#f58414'], [1, '#e06406']], 'x1="0" y1="0" x2="1" y2="1"'),
  kulfi: lin('logo-kulfi-a', [[0, '#fff6dc'], [0.55, '#f8dc9a'], [1, '#e8aa48']]),
};

const LOGOS = {
  // A round apricot with its cleft, a short stem and one leaf.
  apricot: logoSvg(
    `<path d="M16.4 6.6 V4.4" stroke="#6a3a0e" stroke-width="1.6" stroke-linecap="round"/>
     <path d="M16.8 5.2 C18.6 1.8 22.6 1 26.4 2.6 C24.8 6.2 20.6 7.2 16.8 5.2Z" fill="#62b03e" stroke="#2f6d1c" stroke-width="0.8" stroke-linejoin="round"/>
     <circle cx="16" cy="18" r="12" fill="url(#logo-apricot-a)" stroke="#8a420e" stroke-width="1"/>
     <path d="M16.4 6.4 C12 9.4 10.4 15.4 12 21.6" fill="none" stroke="#c0600f" stroke-width="1" stroke-linecap="round" opacity="0.55"/>
     <ellipse cx="9.6" cy="12.8" rx="2.8" ry="1.6" transform="rotate(-42 9.6 12.8)" fill="#ffffff" opacity="0.5"/>
     <path d="M16 18 V11.5 M16 18 L20.6 20.7" stroke="#8a420e" stroke-width="3.8" stroke-linecap="round" opacity="0.5"/>
     <path d="M16 18 V11.5 M16 18 L20.6 20.7" stroke="#fffaf0" stroke-width="2.2" stroke-linecap="round"/>
     <circle cx="16" cy="18" r="1.7" fill="#fffaf0"/>`
  ),
  // A diamond of layered pastry with pistachio crumbs on top.
  baklava: logoSvg(
    `<path d="M2 15.5 L16 28.5 L30 15.5 V18.2 L16 31 L2 18.2Z" fill="#b87014" stroke="#7a4806" stroke-width="1" stroke-linejoin="round"/>
     <path d="M2.8 17.4 L16 29.7 L29.2 17.4" fill="none" stroke="#f6d27c" stroke-width="0.7" opacity="0.9"/>
     <path d="M16 2.5 L30 15.5 L16 28.5 L2 15.5Z" fill="url(#logo-baklava-a)" stroke="#7a4806" stroke-width="1" stroke-linejoin="round"/>
     <path d="M16 5.2 L27.1 15.5 L16 25.8 L4.9 15.5Z" fill="none" stroke="#fff3c4" stroke-width="0.8" stroke-linejoin="round" opacity="0.7"/>
     <path d="M12.2 12.4 l1 0.5 M19 11.8 l0.9 -0.5 M10 15.6 l1.1 -0.2 M21.6 15 l0.9 0.6 M13 18.6 l0.7 -0.9 M18.8 19.4 l1 0.4 M15.6 21.6 l1 -0.3 M13.6 15 l0.6 0.8 M18.6 15.6 l0.3 -1" fill="none" stroke="#4e7a1c" stroke-width="2.1" stroke-linecap="round"/>
     <path d="M12.2 12.4 l1 0.5 M19 11.8 l0.9 -0.5 M10 15.6 l1.1 -0.2 M21.6 15 l0.9 0.6 M13 18.6 l0.7 -0.9 M18.8 19.4 l1 0.4 M15.6 21.6 l1 -0.3 M13.6 15 l0.6 0.8 M18.6 15.6 l0.3 -1" fill="none" stroke="#8cc24a" stroke-width="1.3" stroke-linecap="round"/>
     <path d="M16 15.5 V9.5 M16 15.5 L20.4 18.1" stroke="#6a3c04" stroke-width="3.6" stroke-linecap="round" opacity="0.5"/>
     <path d="M16 15.5 V9.5 M16 15.5 L20.4 18.1" stroke="#fffaf0" stroke-width="2" stroke-linecap="round"/>
     <circle cx="16" cy="15.5" r="1.5" fill="#fffaf0"/>`
  ),
  // A sugared churro ring, ridges running round it, around a pool of chocolate dip.
  churro: logoSvg(
    `<g transform="translate(0.96 0.96) scale(0.94)"><circle cx="16" cy="16" r="10.4" fill="none" stroke="url(#logo-churro-a)" stroke-width="6.4"/>
     <circle cx="16" cy="16" r="9.3" fill="none" stroke="#8a4418" stroke-width="0.7" opacity="0.6"/>
     <circle cx="16" cy="16" r="11.5" fill="none" stroke="#8a4418" stroke-width="0.7" opacity="0.6"/>
     <path d="M4.35 11.76 A12.4 12.4 0 0 1 20.24 4.35" fill="none" stroke="#ffe6bc" stroke-width="0.9" stroke-linecap="round" opacity="0.8"/>
     <circle cx="16" cy="16" r="13.6" fill="none" stroke="#6a3010" stroke-width="1"/>
     <circle cx="16" cy="16" r="7.2" fill="url(#logo-churro-b)" stroke="#6a3010" stroke-width="1"/>
     <ellipse cx="12.6" cy="12.4" rx="2.2" ry="1" transform="rotate(-40 12.6 12.4)" fill="#ffffff" opacity="0.28"/>
     <g fill="#fffaf0"><circle cx="25.96" cy="19.63" r="0.6"/><circle cx="18.54" cy="25.47" r="0.6"/><circle cx="8.93" cy="24.43" r="0.6"/><circle cx="6.34" cy="18.59" r="0.6"/><circle cx="7.15" cy="9.81" r="0.6"/><circle cx="15.16" cy="6.44" r="0.6"/><circle cx="24.43" cy="8.93" r="0.6"/></g>
     <path d="M16 16 V11.2 M16 16 L19.5 18" stroke="#fff4e0" stroke-width="2" stroke-linecap="round"/>
     <circle cx="16" cy="16" r="1.5" fill="#fff4e0"/></g>`
  ),
  // Three dango balls on a skewer.
  dango: logoSvg(
    `<path d="M3.2 28.8 L29.2 2.8" stroke="#7a5226" stroke-width="2.6" stroke-linecap="round"/>
     <path d="M3.2 28.8 L29.2 2.8" stroke="#dcb072" stroke-width="1.2" stroke-linecap="round"/>
     <circle cx="9.4" cy="22.6" r="5.9" fill="url(#logo-dango-g)" stroke="#47742a" stroke-width="1"/>
     <circle cx="22.6" cy="9.4" r="5.9" fill="url(#logo-dango-p)" stroke="#a8466e" stroke-width="1"/>
     <circle cx="16" cy="16" r="5.9" fill="url(#logo-dango-w)" stroke="#8a7068" stroke-width="1"/>
     <ellipse cx="20.2" cy="6.6" rx="1.7" ry="0.9" transform="rotate(-42 20.2 6.6)" fill="#ffffff" opacity="0.65"/>
     <ellipse cx="7" cy="19.8" rx="1.7" ry="0.9" transform="rotate(-42 7 19.8)" fill="#ffffff" opacity="0.55"/>
     <path d="M16 16 V12.2 M16 16 L18.9 17.7" stroke="#6a3a4c" stroke-width="1.8" stroke-linecap="round"/>
     <circle cx="16" cy="16" r="1.4" fill="#6a3a4c"/>`
  ),
  // A thick square of chocolate fudge with a bite taken from one corner.
  fudge: logoSvg(
    `<path d="M7.5 8 H18 A2.7 2.7 0 0 0 21.4 11.4 A2.7 2.7 0 0 0 24.8 14.8 A2.7 2.7 0 0 0 28 18 V25.5 A3.5 3.5 0 0 1 24.5 29 H7.5 A3.5 3.5 0 0 1 4 25.5 V11.5 A3.5 3.5 0 0 1 7.5 8Z" fill="#3e1e0c" stroke="#2a1204" stroke-width="1" stroke-linejoin="round"/>
     <path d="M7.5 3.5 H18 A2.7 2.7 0 0 0 21.4 6.9 A2.7 2.7 0 0 0 24.8 10.3 A2.7 2.7 0 0 0 28 13.5 V21 A3.5 3.5 0 0 1 24.5 24.5 H7.5 A3.5 3.5 0 0 1 4 21 V7 A3.5 3.5 0 0 1 7.5 3.5Z" fill="url(#logo-fudge-a)" stroke="#2a1204" stroke-width="1" stroke-linejoin="round"/>
     <path d="M8 7 H14.5" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.25"/>
     <path d="M15 15 V9 M15 15 L19.4 17.6" stroke="#f8ead0" stroke-width="2.2" stroke-linecap="round"/>
     <circle cx="15" cy="15" r="1.7" fill="#f8ead0"/>`
  ),
  // A mint scoop on a wafer cone.
  gelato: logoSvg(
    `<path d="M8.5 16.5 L23.5 16.5 L16 31 Z" fill="url(#logo-gelato-c)" stroke="#8a5420" stroke-width="1" stroke-linejoin="round"/>
     <path d="M11 19 L18.5 26.5 M14.5 18 L20.5 24 M21 19 L13.5 26.5 M17.5 18 L11.5 24" stroke="#9a6028" stroke-width="0.8" opacity="0.8"/>
     <path d="M5.5 13 A10.5 10.5 0 0 1 26.5 13 C26.5 16 25.5 17.5 24 17.5 C23 17.5 22.6 16.4 22 16.4 C21.3 16.4 21.2 19.5 19.6 19.5 C18 19.5 18 16.6 16 16.6 C14 16.6 13.6 18 12.3 18 C11 18 10.8 16.4 9.6 16.4 C8.6 16.4 8.2 17.4 7.4 17.4 C6.2 17.4 5.5 15.6 5.5 13Z" fill="url(#logo-gelato-a)" stroke="#1d7a5e" stroke-width="1" stroke-linejoin="round"/>
     <ellipse cx="10.4" cy="7.6" rx="2.6" ry="1.4" transform="rotate(-42 10.4 7.6)" fill="#ffffff" opacity="0.6"/>
     <path d="M16 11.5 V6.5 M16 11.5 L19.8 13.7" stroke="#1d7a5e" stroke-width="3.6" stroke-linecap="round" opacity="0.5"/>
     <path d="M16 11.5 V6.5 M16 11.5 L19.8 13.7" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
     <circle cx="16" cy="11.5" r="1.5" fill="#ffffff"/>`
  ),
  // A round of halva with rose marbling, pistachio bits and one slice pulled out.
  halva: logoSvg(
    `<g transform="translate(-0.4 0.7)"><path d="M17 15 L5.41 18.11 A12 12 0 1 1 11.93 25.88 Z" fill="url(#logo-halva-a)" stroke="#7a5a3a" stroke-width="1" stroke-linejoin="round"/>
     <path d="M17 15 L11.93 25.88 A12 12 0 0 1 5.41 18.11 Z" transform="translate(-2 1.7)" fill="url(#logo-halva-a)" stroke="#7a5a3a" stroke-width="1" stroke-linejoin="round"/>
     <path d="M9.6 8.2 C13 5.4 17.5 10.6 23 7.4" fill="none" stroke="#e8a8b6" stroke-width="1.6" stroke-linecap="round"/>
     <path d="M15.5 21 C18.5 18 22 23.2 27 19" fill="none" stroke="#d47a90" stroke-width="2.2" stroke-linecap="round"/>
     <path d="M6.4 22.6 C7.6 21.2 9 22.6 10.2 21.4" fill="none" stroke="#d47a90" stroke-width="1.6" stroke-linecap="round"/>
     <g fill="#7ea848"><ellipse cx="23.4" cy="12.4" rx="0.7" ry="1.1" transform="rotate(35 23.4 12.4)"/><ellipse cx="10.4" cy="12.6" rx="0.7" ry="1.1" transform="rotate(-30 10.4 12.6)"/><ellipse cx="20.4" cy="24.4" rx="0.7" ry="1.1" transform="rotate(-50 20.4 24.4)"/></g>
     <path d="M17 15 V9 M17 15 L21.4 17.6" stroke="#5a2e1e" stroke-width="2.2" stroke-linecap="round"/>
     <circle cx="17" cy="15" r="1.7" fill="#5a2e1e"/></g>`
  ),
  // A golden bun with pink icing and a cherry on top.
  icedbun: logoSvg(
    `<path d="M2.5 21 C2.5 13.5 8.5 10 16 10 C23.5 10 29.5 13.5 29.5 21 C29.5 26 23.5 28.5 16 28.5 C8.5 28.5 2.5 26 2.5 21Z" fill="url(#logo-icedbun-a)" stroke="#7a4614" stroke-width="1"/>
     <path d="M3.6 18 C4.6 12.6 9.6 10.4 16 10.4 C22.4 10.4 27.4 12.6 28.4 18 C28.4 19.8 27 20 26.4 19 C25.8 21.8 23.6 22 23 19.8 C22 20.6 20.6 20.6 20 19.8 C19.6 23 16.4 23 16 20.2 C15 21 13 21 12.4 20 C11.8 22.6 9.4 22.6 9 20 C7.6 20.6 6.4 20.4 6 19.2 C5 20.4 3.6 19.8 3.6 18Z" fill="url(#logo-icedbun-b)" stroke="#b83a76" stroke-width="1" stroke-linejoin="round"/>
     <ellipse cx="9" cy="14" rx="2.6" ry="1.1" transform="rotate(-30 9 14)" fill="#ffffff" opacity="0.6"/>
     <path d="M16.2 4.8 C16.6 3.4 17.8 2.2 19.6 1.6" fill="none" stroke="#4e7a22" stroke-width="1.2" stroke-linecap="round"/>
     <circle cx="16" cy="7.4" r="3.2" fill="url(#logo-icedbun-c)" stroke="#7a0a12" stroke-width="0.8"/>
     <circle cx="14.8" cy="6.2" r="0.8" fill="#ffffff" opacity="0.7"/>
     <path d="M16 17.4 V12.8 M16 17.4 L19.8 19.6" stroke="#a02860" stroke-width="3.6" stroke-linecap="round" opacity="0.5"/>
     <path d="M16 17.4 V12.8 M16 17.4 L19.8 19.6" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
     <circle cx="16" cy="17.4" r="1.5" fill="#ffffff"/>`
  ),
  // A coil of jalebi with a loose tail, glazed with golden syrup.
  jalebi: logoSvg(
    `<g transform="translate(-0.8 -0.8) scale(1.05)"><circle cx="15.6" cy="16.6" r="10.6" fill="#ffd978"/>
     <path d="M11 17 A5 5 0 0 0 21 17 A7.5 7.5 0 0 0 6 17 A10 10 0 0 0 26 17 A12.5 12.5 0 0 0 13.5 4.5" fill="none" stroke="#8a2a02" stroke-width="4" stroke-linecap="round"/>
     <path d="M11 17 A5 5 0 0 0 21 17 A7.5 7.5 0 0 0 6 17 A10 10 0 0 0 26 17 A12.5 12.5 0 0 0 13.5 4.5" fill="none" stroke="url(#logo-jalebi-a)" stroke-width="2.2" stroke-linecap="round"/>
     <path d="M16 17 V11 M16 17 L20.4 19.6" stroke="#5a1400" stroke-width="3.6" stroke-linecap="round" opacity="0.5"/>
     <path d="M16 17 V11 M16 17 L20.4 19.6" stroke="#fffaf0" stroke-width="2" stroke-linecap="round"/>
     <circle cx="16" cy="17" r="1.5" fill="#fffaf0"/></g>`
  ),
  // A kulfi on a stick with pistachio and saffron on top.
  kulfi: logoSvg(
    `<rect x="14.4" y="23" width="3.2" height="8" rx="1.6" fill="#d8b47a" stroke="#8a6230" stroke-width="0.8"/>
     <path d="M16 2.5 C20.4 2.5 23.2 5.6 23.6 9.6 L25 22 C25 25 7 25 7 22 L8.4 9.6 C8.8 5.6 11.6 2.5 16 2.5Z" fill="url(#logo-kulfi-a)" stroke="#a8701e" stroke-width="1" stroke-linejoin="round"/>
     <path d="M10.8 9.6 L9.8 18.4" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" opacity="0.7"/>
     <path d="M12.6 6 l1 0.6 M16.4 4.6 l1.2 -0.3 M19.8 6.8 l0.5 1 M14.6 8.2 l1 -0.4 M21.2 10.4 l0.3 1" stroke="#6aa832" stroke-width="1.3" stroke-linecap="round"/>
     <path d="M18 8.6 l1 0.5 M11.4 8.2 l0.8 -0.6" stroke="#e07000" stroke-width="0.8" stroke-linecap="round"/>
     <path d="M16 16 V10.4 M16 16 L20.2 18.5" stroke="#8a4600" stroke-width="2.2" stroke-linecap="round"/>
     <circle cx="16" cy="16" r="1.7" fill="#8a4600"/>`
  ),
};

/* ------------------------------------------------------------------ palettes */
const VARS = {
  apricot: {
    '--title-a': '#4d8df0', '--title-b': '#1f5fd0', '--title-c': '#1849a8',
    '--title-inactive-a': '#7b97dc', '--title-inactive-b': '#8aa4e3',
    '--frame': '#1c4fb5', '--frame-inactive': '#98a9df',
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
  apricot: 'linear-gradient(180deg, #5a97e8 0%, #91bfef 30%, #d4d9d7 50%, #fde5c5 60%, #d2cbd5 70%, #9bbd87 80%, #5f9a40 100%)',
  baklava: 'linear-gradient(160deg, #e8b648 0%, #e0a83c 55%, #d89a2e 80%, #a8660e 100%)',
  churro: 'linear-gradient(180deg, #a34d2a 0%, #d0743e 30%, #ee9d5a 50%, #f7b879 62%, #e2a161 62.1%, #c07b40 80%, #8a4a22 100%)',
  dango: 'linear-gradient(180deg, #f2a8c2 0%, #fde0ea 45%, #fff4ec 62%, #94c060 62.1%, #567e2c 100%)',
  fudge: 'linear-gradient(170deg, #8a5c38 0%, #6a4226 45%, #7e4d2c 70%, #9a6440 100%)',
  gelato: 'linear-gradient(180deg, #c4ece6 0%, #f2fbf4 58%, #7ed4b4 58.1%, #58ba96 72%, #a8c86c 72.1%, #88ac4c 85%, #f29cb0 85.1%, #e07490 100%)',
  halva: 'linear-gradient(170deg, #f6e8d0 0%, #ecc6c4 35%, #ead6b4 60%, #dcc29a 100%)',
  icedbun: 'linear-gradient(180deg, #fbcfde 0%, #ffe8dc 34%, #f590ba 34.1%, #f07cae 52%, #e8ae62 52.1%, #bd7a3a 100%)',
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
