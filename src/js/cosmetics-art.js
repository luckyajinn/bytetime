// Cosmetic art sold in the shop for Firmware: user pictures and extra desktop wallpapers.
// All art is original SVG drawn for ByteTime. This module has no DOM access so it can be
// imported anywhere.
//
// Avatar rules: no defs, gradients, filters or ids. The same avatar can appear several
// times on a page (some copies hidden), so only flat fills, strokes and opacity are used.
//
// Wallpaper rules: ids start with `wp-x-<wallpaperid>-`. Decorative parts carry class
// `wp-detail` so Medium quality can hide them. The left edge stays calm so white desktop
// icon labels stay readable.

const SVG_NS = 'xmlns="http://www.w3.org/2000/svg"';
const avatarSvg = (body) => `<svg viewBox="0 0 64 64" ${SVG_NS} aria-hidden="true">${body}</svg>`;
// Line breaks and indentation in the source templates are dropped to keep wallpapers small.
const wpSvg = (body) =>
  `<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" ${SVG_NS}>${body.replace(/\n\s*/g, '')}</svg>`;

// Rounded tile that fills the avatar box, with a soft lighter top half and a white rim.
const tile = (color) =>
  `<rect x="1" y="1" width="62" height="62" rx="12" fill="${color}"/>` +
  '<path d="M13 1H51A12 12 0 0 1 63 13V30H1V13A12 12 0 0 1 13 1z" fill="#fff" opacity=".16"/>';
const rim = '<rect x="1.5" y="1.5" width="61" height="61" rx="11.5" fill="none" stroke="#fff" stroke-width="2"/>';
const avatar = (color, body) => avatarSvg(tile(color) + body + rim);

/* ------------------------------------------------------------------ Avatars */

export const AVATARS = [
  {
    // The free default, matching the user icon: orange tile, white person.
    id: 'apricot',
    name: 'Apricot',
    svg: avatar('#f08c2a',
      `<circle cx="32" cy="25" r="10" fill="#fff8ee"/>
       <path d="M14 54a18 15 0 0 1 36 0z" fill="#fff8ee"/>`),
  },
  {
    id: 'cat',
    name: 'Tabby Cat',
    svg: avatar('#2fa79a',
      `<path d="M15 30L14 11L27 20zM49 30L50 11L37 20z" fill="#f39a45" stroke="#8a4a14" stroke-width="1.5" stroke-linejoin="round"/>
       <path d="M17.5 24L17 15.5L23.5 20zM46.5 24L47 15.5L40.5 20z" fill="#ffc6c6"/>
       <ellipse cx="32" cy="36" rx="20" ry="17" fill="#f39a45" stroke="#8a4a14" stroke-width="1.5"/>
       <path d="M32 19.5v6M26 20.5l2 5M38 20.5l-2 5" stroke="#c4661c" stroke-width="2.2" stroke-linecap="round"/>
       <ellipse cx="32" cy="43" rx="9" ry="6.5" fill="#fff3e2"/>
       <ellipse cx="24" cy="34" rx="3" ry="4" fill="#2a1a10"/><ellipse cx="40" cy="34" rx="3" ry="4" fill="#2a1a10"/>
       <circle cx="25" cy="32.6" r="1.1" fill="#fff"/><circle cx="41" cy="32.6" r="1.1" fill="#fff"/>
       <path d="M29.5 40h5l-2.5 3z" fill="#e8607a"/>
       <path d="M32 43q-2 3 -5 2M32 43q2 3 5 2" fill="none" stroke="#8a4a14" stroke-width="1.3" stroke-linecap="round"/>
       <path d="M8 38l11 1M8 44l11 -2M56 38l-11 1M56 44l-11 -2" stroke="#fff" stroke-width="1.3" stroke-linecap="round" opacity=".9"/>`),
  },
  {
    id: 'robot',
    name: 'Robot',
    svg: avatar('#d94f45',
      `<path d="M32 8v9" stroke="#5a6678" stroke-width="2.5"/><circle cx="32" cy="8" r="3.5" fill="#ffd34a" stroke="#8a6200" stroke-width="1.2"/>
       <rect x="8" y="27" width="5" height="12" rx="2" fill="#9aa6b8" stroke="#3e4858" stroke-width="1.2"/>
       <rect x="51" y="27" width="5" height="12" rx="2" fill="#9aa6b8" stroke="#3e4858" stroke-width="1.2"/>
       <rect x="12" y="17" width="40" height="33" rx="7" fill="#e3e9f1" stroke="#3e4858" stroke-width="1.6"/>
       <rect x="17" y="23" width="30" height="14" rx="4" fill="#243246"/>
       <circle cx="25" cy="30" r="4" fill="#5fe0ff"/><circle cx="39" cy="30" r="4" fill="#5fe0ff"/>
       <circle cx="26" cy="29" r="1.3" fill="#fff"/><circle cx="40" cy="29" r="1.3" fill="#fff"/>
       <rect x="22" y="41" width="20" height="5" rx="1.5" fill="#9aa6b8"/>
       <path d="M27 41v5M32 41v5M37 41v5" stroke="#3e4858" stroke-width="1.2"/>
       <rect x="20" y="50" width="24" height="10" rx="2" fill="#9aa6b8" stroke="#3e4858" stroke-width="1.2"/>`),
  },
  {
    id: 'rocket',
    name: 'Rocket',
    svg: avatar('#1f2d63',
      `<g fill="#fff"><circle cx="12" cy="14" r="1.2"/><circle cx="50" cy="10" r="1"/><circle cx="54" cy="30" r="1.3"/><circle cx="10" cy="40" r="1"/><circle cx="46" cy="52" r="1.1"/><circle cx="22" cy="8" r=".8"/></g>
       <g transform="rotate(40 32 32)">
         <path d="M27 46q5 14 5 14q0 0 5 -14z" fill="#ffb02e"/>
         <path d="M29.5 46q2.5 8 2.5 8q0 0 2.5 -8z" fill="#fff1b0"/>
         <path d="M24 34l-7 10v4l7 -3zM40 34l7 10v4l-7 -3z" fill="#e8453c" stroke="#7a1c14" stroke-width="1.2" stroke-linejoin="round"/>
         <path d="M32 5q-10 10 -9 29l1 12h16l1 -12q1 -19 -9 -29z" fill="#f2f5fa" stroke="#4a5568" stroke-width="1.5"/>
         <path d="M32 5q-6 6 -8 13h16q-2 -7 -8 -13z" fill="#e8453c"/>
         <circle cx="32" cy="27" r="5" fill="#5fb4ff" stroke="#4a5568" stroke-width="1.5"/>
         <circle cx="30.5" cy="25.5" r="1.4" fill="#fff"/>
         <path d="M32 40v6" stroke="#4a5568" stroke-width="1.5"/>
       </g>`),
  },
  {
    id: 'floppy',
    name: 'Happy Floppy',
    svg: avatar('#ffc93c',
      `<path d="M10 10h37l7 7v37a2 2 0 0 1 -2 2h-40a2 2 0 0 1 -2 -2z" fill="#3d6fd1" stroke="#1c3f86" stroke-width="1.6" stroke-linejoin="round"/>
       <rect x="19" y="10" width="24" height="14" fill="#dfe6f2" stroke="#1c3f86" stroke-width="1.2"/>
       <rect x="35" y="12" width="5" height="10" fill="#3d6fd1"/>
       <rect x="15" y="30" width="34" height="23" rx="2" fill="#fff"/>
       <circle cx="25" cy="38" r="2.6" fill="#1c2a4a"/><circle cx="39" cy="38" r="2.6" fill="#1c2a4a"/>
       <circle cx="25.8" cy="37.2" r=".9" fill="#fff"/><circle cx="39.8" cy="37.2" r=".9" fill="#fff"/>
       <path d="M26 44q6 5 12 0" fill="none" stroke="#1c2a4a" stroke-width="2" stroke-linecap="round"/>
       <circle cx="20.5" cy="44" r="2.5" fill="#ff8fa8" opacity=".7"/><circle cx="43.5" cy="44" r="2.5" fill="#ff8fa8" opacity=".7"/>`),
  },
  {
    id: 'cupcake',
    name: 'Cupcake',
    svg: avatar('#ff86b4',
      `<path d="M15 33h34l-5 24h-24z" fill="#4fbfb0" stroke="#226e64" stroke-width="1.5" stroke-linejoin="round"/>
       <path d="M22 34l2 22M32 34v22M42 34l-2 22" stroke="#226e64" stroke-width="1.4" opacity=".55"/>
       <path d="M12 34q-2 -7 5 -9q-1 -8 8 -9q4 -7 14 -3q8 0 8 8q7 2 5 9q2 4 -3 5h-34q-4 -1 -3 -1z" fill="#fff4f0" stroke="#c45a82" stroke-width="1.5" stroke-linejoin="round"/>
       <path d="M19 27q7 3 14 -1M27 19q6 2 11 -1" fill="none" stroke="#f1c6d4" stroke-width="2" stroke-linecap="round"/>
       <path d="M33 11q1 -5 5 -6" fill="none" stroke="#3e7a2a" stroke-width="1.8" stroke-linecap="round"/>
       <circle cx="32" cy="13" r="4.5" fill="#e63340" stroke="#8a1820" stroke-width="1.2"/><circle cx="30.5" cy="11.6" r="1.2" fill="#fff" opacity=".8"/>
       <path d="M18 31l2 -1M40 30l2 1M27 31l1.5 -1.5M35 24l2 0M22 25l1 -2M43 25l1 1.5" stroke-width="2.2" stroke-linecap="round" stroke="#5a8ee8"/>
       <path d="M24 30l1.5 1M38 27l-1 2M30 22l2 1M44 31l1 -1.5" stroke-width="2.2" stroke-linecap="round" stroke="#ffb02e"/>`),
  },
  {
    id: 'ghost',
    name: 'Pixel Ghost',
    // Drawn on a 4px grid so it stays crisp at small sizes.
    svg: avatar('#5a3e9e',
      `<path d="M24 12h16v4h4v4h4v28h-4v4h-4v-4h-4v4h-8v-4h-4v4h-4v-4h-4v-28h4v-4h4z" fill="#eafff6"/>
       <path d="M48 20v28h-4v4h-4v-4h-4v4h-4V12h8v4h4v4z" fill="#b6efd9" opacity=".6"/>
       <path d="M24 24h8v8h-8zM36 24h8v8h-8z" fill="#fff"/>
       <path d="M26 26h4v6h-4zM38 26h4v6h-4z" fill="#2a1d4e"/>
       <path d="M28 38h4v2h4v-2h4v2h-2v2h-8v-2h-2z" fill="#2a1d4e"/>
       <path d="M18 34h4v4h-4zM46 34h4v4h-4z" fill="#ff9ec4" opacity=".8"/>
       <path d="M10 14h4v4h-4zM52 10h2v2h-2zM8 50h2v2h-2zM54 44h2v2h-2z" fill="#c7b6ff" opacity=".7"/>`),
  },
  {
    id: 'cactus',
    name: 'Cactus',
    svg: avatar('#5fbde8',
      `<circle cx="49" cy="14" r="6" fill="#fff3b0" opacity=".85"/>
       <path d="M22 37h-3a5 5 0 0 1 -5 -5v-9a2.5 2.5 0 0 1 5 0v8h3zM42 33h3a2 2 0 0 0 2 -2v-6a2.5 2.5 0 0 1 5 0v7a6 6 0 0 1 -6 6h-4z" fill="#4caa4a" stroke="#22621f" stroke-width="1.4" stroke-linejoin="round"/>
       <path d="M22 46V18a10 10 0 0 1 20 0v28z" fill="#5bbd56" stroke="#22621f" stroke-width="1.5"/>
       <path d="M28 14v30M36 14v30" stroke="#3f9a3c" stroke-width="1.6" stroke-linecap="round"/>
       <path d="M25 22l-2 -1M25 32l-2 -1M39 20l2 -1M39 30l2 -1M32 26v-2M32 38v-2M16 25l-2 -1M49 28l2 -1" stroke="#eaf7d8" stroke-width="1.2" stroke-linecap="round"/>
       <circle cx="32" cy="10" r="3.2" fill="#ff6f9a"/><circle cx="32" cy="10" r="1.2" fill="#ffd34a"/>
       <path d="M17 45h30l-3 14h-24z" fill="#d86a3c" stroke="#7a3014" stroke-width="1.5" stroke-linejoin="round"/>
       <rect x="15" y="43" width="34" height="6" rx="2" fill="#e8834f" stroke="#7a3014" stroke-width="1.5"/>`),
  },
];

/* --------------------------------------------------------------- Wallpapers */

// Small deterministic random generator so wallpapers render the same every time.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const n = (v) => Math.round(v);
const stops = (list) =>
  list.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a !== undefined ? ` stop-opacity="${a}"` : ''}/>`).join('');
const lin = (id, list, dir = 'x1="0" y1="0" x2="0" y2="1"') => `<linearGradient id="${id}" ${dir}>${stops(list)}</linearGradient>`;
const rad = (id, list, attrs = 'cx="0.5" cy="0.5" r="0.5"') => `<radialGradient id="${id}" ${attrs}>${stops(list)}</radialGradient>`;

// Width of the calm strip on the left where desktop icons sit (in viewBox units).
const CALM = 170;

/* Circuit Board: green board with copper traces, solder pads and a few chips. */
function circuitWallpaper() {
  const r = rng(7031);
  const G = 20;
  let traces = '';
  let pads = '';
  for (let i = 0; i < 36; i++) {
    let x = G * n((CALM + 60 + r() * (1600 - CALM - 60)) / G);
    let y = G * n((40 + r() * 900) / G);
    traces += `M${x} ${y}`;
    pads += `M${x} ${y}h0`;
    let dir = r() < 0.5 ? 1 : -1;
    const segs = 2 + Math.floor(r() * 3);
    for (let s = 0; s < segs; s++) {
      if (s % 2 === 0) {
        const len = G * (3 + Math.floor(r() * 10));
        x = Math.max(CALM + 40, Math.min(1580, x + dir * len));
        traces += `H${x}`;
      } else {
        const d = G * (1 + Math.floor(r() * 4)) * (r() < 0.5 ? 1 : -1);
        if (y + d < 20 || y + d > 940) continue;
        x += dir * Math.abs(d);
        y += d;
        traces += `L${x} ${y}`;
      }
      if (r() < 0.25) dir = -dir;
    }
    pads += `M${x} ${y}h0`;
  }
  const chips = [
    [760, 300, 160, 120],
    [1180, 620, 200, 140],
    [1300, 180, 110, 110],
    [480, 660, 120, 90],
  ];
  const chipSvg = chips.map(([x, y, w, h]) => `
    <path d="M${x + 10} ${y - 7}H${x + w - 6}M${x + 10} ${y + h + 7}H${x + w - 6}" stroke="#cdb27a" stroke-width="14" stroke-dasharray="5 9"/>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="#13201a" stroke="#0a120e" stroke-width="2"/>
    <rect x="${x + 6}" y="${y + 6}" width="${w - 12}" height="${h - 12}" rx="3" fill="none" stroke="#2c3e34" stroke-width="2"/>
    <circle cx="${x + 16}" cy="${y + 16}" r="4" fill="#2c3e34"/>`).join('');
  const leds = [[910, 520], [1460, 860], [640, 160], [1060, 860]].map(([x, y], i) => {
    const c = i % 2 ? '#ffb347' : '#7dff9a';
    return `<circle cx="${x}" cy="${y}" r="26" fill="${c}" opacity=".12"/><circle cx="${x}" cy="${y}" r="14" fill="${c}" opacity=".22"/><circle cx="${x}" cy="${y}" r="7" fill="${c}"/>`;
  }).join('');
  return wpSvg(`
    <defs>
      ${lin('wp-x-circuit-bg', [[0, '#0a3a2a'], [0.6, '#0e4a34'], [1, '#08291e']], 'x1="0" y1="0" x2="1" y2="1"')}
      ${lin('wp-x-circuit-calm', [[0, '#062018', 0.55], [1, '#062018', 0]], 'x1="0" y1="0" x2="1" y2="0"')}
      <pattern id="wp-x-circuit-dots" width="40" height="40" patternUnits="userSpaceOnUse"><circle cx="20" cy="20" r="1.6" fill="#3f8a66" opacity=".5"/></pattern>
      <path id="wp-x-circuit-traces" d="${traces}" fill="none" stroke-linejoin="round"/>
      <path id="wp-x-circuit-pads" d="${pads}" stroke-linecap="round"/>
    </defs>
    <rect width="1600" height="1000" fill="url(#wp-x-circuit-bg)"/>
    <rect class="wp-detail" width="1600" height="1000" fill="url(#wp-x-circuit-dots)"/>
    <use href="#wp-x-circuit-traces" stroke="#06261a" stroke-width="9" opacity=".6" transform="translate(2 3)"/>
    <use href="#wp-x-circuit-traces" stroke="#c59a48" stroke-width="5" opacity=".8"/>
    <use href="#wp-x-circuit-pads" stroke="#e2c27c" stroke-width="18"/>
    <use href="#wp-x-circuit-pads" stroke="#0c3324" stroke-width="7"/>
    ${chipSvg}
    <g class="wp-detail">${leds}</g>
    <rect width="${CALM + 120}" height="1000" fill="url(#wp-x-circuit-calm)"/>`);
}

/* Night Sky: deep blue sky full of stars, a crescent moon and dark hills. */
function nightWallpaper() {
  const r = rng(4242);
  const sizes = ['', '', ''];
  for (let i = 0; i < 260; i++) {
    const x = n(r() * 1600);
    const y = n(r() * 820);
    if (x < 130 || (x < CALM && r() < 0.85)) continue;
    const k = x < CALM || r() < 0.65 ? 0 : r() < 0.75 ? 1 : 2;
    sizes[k] += `M${x} ${y}h0`;
  }
  const sparkle = (x, y, s) => `M${x} ${y - s}L${x + s * 0.18} ${y - s * 0.18}L${x + s} ${y}L${x + s * 0.18} ${y + s * 0.18}L${x} ${y + s}L${x - s * 0.18} ${y + s * 0.18}L${x - s} ${y}L${x - s * 0.18} ${y - s * 0.18}z`;
  const sparkles = [[520, 140, 14], [880, 320, 10], [1480, 520, 12], [700, 560, 9], [1080, 90, 11], [360, 420, 8]]
    .map(([x, y, s]) => sparkle(x, y, s)).join('');
  // Crescent moon: outer circle arc plus a narrower inner arc.
  const mx = 1240;
  const my = 230;
  const mr = 74;
  return wpSvg(`
    <defs>
      ${lin('wp-x-night-sky', [[0, '#070b24'], [0.5, '#16205a'], [0.82, '#3a2f78'], [1, '#6a3f86']])}
      ${rad('wp-x-night-glow', [[0, '#fff4d0', 0.35], [1, '#fff4d0', 0]])}
      ${rad('wp-x-night-band', [[0, '#9fb4ff', 0.18], [1, '#9fb4ff', 0]])}
      ${lin('wp-x-night-shoot', [[0, '#ffffff', 0], [1, '#ffffff', 0.9]], 'x1="0" y1="0" x2="1" y2="0"')}
    </defs>
    <rect width="1600" height="1000" fill="url(#wp-x-night-sky)"/>
    <ellipse class="wp-detail" cx="900" cy="420" rx="820" ry="130" transform="rotate(-18 900 420)" fill="url(#wp-x-night-band)"/>
    <path d="${sizes[0]}" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".55"/>
    <path d="${sizes[1]}" stroke="#fff" stroke-width="3.6" stroke-linecap="round" opacity=".8"/>
    <path d="${sizes[2]}" stroke="#ffeec0" stroke-width="5" stroke-linecap="round"/>
    <path class="wp-detail" d="${sparkles}" fill="#fff"/>
    <circle cx="${mx}" cy="${my}" r="${mr * 2.6}" fill="url(#wp-x-night-glow)"/>
    <path d="M${mx} ${my - mr}A${mr} ${mr} 0 1 0 ${mx} ${my + mr}A${n(mr * 0.62)} ${mr} 0 1 1 ${mx} ${my - mr}z" fill="#fff1c8" transform="rotate(-25 ${mx} ${my})"/>
    <g class="wp-detail" transform="rotate(24 980 170)"><rect x="840" y="168" width="200" height="3" rx="1.5" fill="url(#wp-x-night-shoot)"/><circle cx="1040" cy="169.5" r="3.5" fill="#fff"/></g>
    <path d="M0 860Q220 790 460 840T900 820T1300 800T1600 830V1000H0z" fill="#241a4a"/>
    <path d="M0 920Q300 860 620 905T1180 880T1600 900V1000H0z" fill="#120d2c"/>
    <g class="wp-detail" fill="#ffd36a"><rect x="1010" y="882" width="6" height="8"/><rect x="1024" y="882" width="6" height="8"/><rect x="1380" y="874" width="6" height="8"/></g>`);
}

/* Byte Rain: columns of green ones and zeros falling on black. */
function rainWallpaper() {
  const r = rng(1101);
  const bits = (len) => {
    let s = '';
    for (let i = 0; i < len; i++) s += r() < 0.5 ? '0' : '1';
    return s;
  };
  // Columns are upright vertical text. The trail fades in through a mask (a gradient
  // fill on vertical text does not render reliably), and the last glyph is the bright head.
  const used = [];
  const layer = (size, step) => {
    const groups = ['', '', ''];
    for (let x = CALM + 20 + n(r() * step); x < 1600; x += step + n(r() * step * 0.6)) {
      if (used.some((u) => Math.abs(u - x) < 26)) continue;
      used.push(x);
      const len = 5 + Math.floor(r() * 12);
      const top = n(-150 + r() * 800);
      groups[Math.floor(r() * 3)] += `<text x="${x}" y="${top}" mask="url(#wp-x-rain-fade)">${bits(len)}<tspan fill="#fff">${bits(1)}</tspan></text>`;
    }
    return `<g font-size="${size}">` +
      groups.map((g, i) => `<g opacity="${[0.55, 0.75, 0.95][i]}">${g}</g>`).join('') + '</g>';
  };
  const front = layer(30, 96);
  const back = layer(18, 46);
  // A few very faint columns in the calm strip so it does not look cut off.
  let calm = '';
  for (let x = 30; x < CALM; x += 60) calm += `<text x="${x}" y="${n(r() * 500)}" mask="url(#wp-x-rain-fade)">${bits(8)}</text>`;
  return wpSvg(`
    <defs>
      ${lin('wp-x-rain-grad', [[0, '#fff', 0], [0.7, '#fff', 0.55], [1, '#fff', 1]])}
      <mask id="wp-x-rain-fade" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#wp-x-rain-grad)"/></mask>
      ${rad('wp-x-rain-glow', [[0, '#0f5a2a', 0.55], [1, '#000', 0]], 'cx="0.62" cy="0.45" r="0.6"')}
      <pattern id="wp-x-rain-lines" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="1" fill="#000" opacity=".35"/></pattern>
    </defs>
    <rect width="1600" height="1000" fill="#020804"/>
    <rect width="1600" height="1000" fill="url(#wp-x-rain-glow)"/>
    <g fill="#33ff6e" font-family="Consolas, 'Courier New', monospace" font-weight="700" style="writing-mode:vertical-rl;text-orientation:upright">
      <g class="wp-detail">${back}<g font-size="18" opacity=".18">${calm}</g></g>
      ${front}
    </g>
    <rect class="wp-detail" width="1600" height="1000" fill="url(#wp-x-rain-lines)"/>`);
}

/* Floating Shapes: warm-to-violet gradient with soft translucent geometric shapes. */
function shapesWallpaper() {
  const tri = (x, y, s, a) => `<path d="M0 ${-s}L${n(s * 0.87)} ${n(s / 2)}L${-n(s * 0.87)} ${n(s / 2)}z" transform="translate(${x} ${y}) rotate(${a})"/>`;
  const sq = (x, y, s, a) => `<rect x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}" rx="${n(s / 6)}" transform="translate(${x} ${y}) rotate(${a})"/>`;
  const r = rng(909);
  let dots = '';
  for (let i = 0; i < 40; i++) {
    const x = n(CALM + 80 + r() * (1600 - CALM - 80));
    const y = n(r() * 950);
    dots += `M${x} ${y}h0`;
  }
  let plus = '';
  for (let i = 0; i < 14; i++) {
    const x = n(CALM + 120 + r() * (1400 - CALM));
    const y = n(40 + r() * 880);
    plus += `M${x - 9} ${y}h18M${x} ${y - 9}v18`;
  }
  return wpSvg(`
    <defs>
      ${lin('wp-x-shapes-bg', [[0, '#ff9f7f'], [0.45, '#d671b0'], [1, '#5b5fd6']], 'x1="0" y1="0" x2="1" y2="1"')}
      ${lin('wp-x-shapes-a', [[0, '#ffffff', 0.38], [1, '#ffffff', 0.06]], 'x1="0" y1="0" x2="1" y2="1"')}
      ${lin('wp-x-shapes-b', [[0, '#ffe08a', 0.55], [1, '#ff8a6a', 0.15]], 'x1="0" y1="0" x2="1" y2="1"')}
    </defs>
    <rect width="1600" height="1000" fill="url(#wp-x-shapes-bg)"/>
    <circle cx="1180" cy="330" r="250" fill="url(#wp-x-shapes-a)"/>
    <circle cx="560" cy="760" r="160" fill="url(#wp-x-shapes-b)"/>
    <g fill="url(#wp-x-shapes-a)">
      ${tri(760, 260, 120, 12)}${sq(1420, 780, 150, 24)}${sq(920, 640, 90, -16)}${tri(1460, 180, 60, -20)}
    </g>
    <g fill="none" stroke="#fff" stroke-width="6" opacity=".45">
      <circle cx="420" cy="230" r="70"/>${tri(1080, 820, 80, 40)}${sq(640, 470, 60, 30)}
    </g>
    <g class="wp-detail">
      <circle cx="1310" cy="520" r="34" fill="#fff" opacity=".22"/>
      <circle cx="980" cy="150" r="18" fill="#ffe08a" opacity=".6"/>
      <circle cx="1530" cy="460" r="46" fill="none" stroke="#ffe08a" stroke-width="5" opacity=".5"/>
      <path d="${dots}" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".35"/>
      <path d="${plus}" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".4"/>
    </g>`);
}

/* Undersea: sunlit water with rays, bubbles, seaweed, coral and a few fish. */
function underseaWallpaper() {
  const r = rng(5150);
  let bubbles = '';
  for (let c = 0; c < 7; c++) {
    let x = n(CALM + 120 + r() * (1600 - CALM - 160));
    let y = 860 - n(r() * 120);
    let size = 5 + r() * 6;
    for (let i = 0; i < 6; i++) {
      bubbles += `<circle cx="${x}" cy="${y}" r="${size.toFixed(1)}"/>`;
      y -= n(45 + r() * 70);
      x += n((i % 2 ? 1 : -1) * (8 + r() * 22));
      size *= 1.08;
    }
  }
  const weed = (x, h, sway) => {
    let d = `M${x} 960`;
    const seg = 4;
    for (let i = 1; i <= seg; i++) {
      const y = 960 - (h * i) / seg;
      const dx = (i % 2 ? sway : -sway);
      d += `Q${x + dx} ${n(y + h / seg / 2)} ${x + n(dx * 0.3)} ${n(y)}`;
    }
    return d;
  };
  const weeds1 = [[1180, 380, 40], [1240, 300, -34], [1500, 420, 38], [1550, 330, -30], [700, 220, 28]]
    .map(([x, h, s]) => weed(x, h, s)).join('');
  const weeds2 = [[1210, 260, -26], [1530, 260, 24], [380, 160, 22], [920, 180, -24]]
    .map(([x, h, s]) => weed(x, h, s)).join('');
  // One fish shape in defs, placed and tinted with <use> (its body takes the use color).
  const fish = (x, y, s, c, flip) =>
    `<use href="#wp-x-undersea-fish" color="${c}" transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})"/>`;
  return wpSvg(`
    <defs>
      ${lin('wp-x-undersea-water', [[0, '#5fd6e6'], [0.35, '#2492c4'], [0.8, '#0f4f8a'], [1, '#0a3466']])}
      ${lin('wp-x-undersea-ray', [[0, '#ffffff', 0.28], [1, '#ffffff', 0]])}
      ${lin('wp-x-undersea-sand', [[0, '#e6c88a'], [1, '#b8955a']])}
      <g id="wp-x-undersea-fish" fill="currentColor">
        <path d="M-30 0Q0 -22 30 0Q0 22 -30 0zM-26 0L-48 -16L-44 0L-48 16zM-12 -12Q-2 -32 16 -14zM-4 12Q2 22 10 14z"/>
        <path d="M4 -15Q-2 0 4 15" fill="none" stroke="#fff" stroke-width="3" opacity=".5"/>
        <circle cx="17" cy="-4" r="5" fill="#fff"/><circle cx="18" cy="-4" r="2.6" fill="#123"/>
      </g>
    </defs>
    <rect width="1600" height="1000" fill="url(#wp-x-undersea-water)"/>
    <g class="wp-detail" fill="url(#wp-x-undersea-ray)">
      <path d="M500 0h90l260 760h-150z"/><path d="M820 0h60l360 700h-110z"/><path d="M1120 0h110l300 820h-170z"/><path d="M300 0h40l140 560h-70z"/>
    </g>
    <path d="M0 40Q200 10 400 40T800 40T1200 40T1600 40V0H0z" fill="#9ff0f8" opacity=".35"/>
    <path d="${weeds2}" fill="none" stroke="#1f7a52" stroke-width="16" stroke-linecap="round" opacity=".7"/>
    ${fish(980, 330, 1.3, '#ffa53a', false)}${fish(1380, 520, 1, '#ffd84a', true)}${fish(820, 600, 0.8, '#ff6f61', false)}
    <g class="wp-detail">${fish(1460, 260, 0.6, '#ffa53a', true)}${fish(1520, 300, 0.5, '#ffa53a', true)}</g>
    <path d="${weeds1}" fill="none" stroke="#2fa86a" stroke-width="20" stroke-linecap="round"/>
    <path d="M0 930Q260 890 560 920T1100 905T1600 915V1000H0z" fill="url(#wp-x-undersea-sand)"/>
    <g class="wp-detail" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M1360 935Q1356 890 1362 860Q1368 830 1392 812L1400 776M1392 812Q1416 806 1428 784M1362 860Q1340 846 1330 818L1318 792M1330 818Q1312 812 1300 796M1360 900Q1384 892 1394 870" stroke="#ff7aa0" stroke-width="14"/>
      <path d="M840 940Q836 910 846 892L856 872M846 892Q826 882 822 862M842 916Q862 910 872 896" stroke="#ffa84a" stroke-width="11"/>
    </g>
    <ellipse cx="1040" cy="932" rx="70" ry="26" fill="#7d8a96"/><ellipse cx="1110" cy="940" rx="40" ry="18" fill="#6a7682"/>
    <g fill="none" stroke="#e8fbff" stroke-width="2.5" opacity=".6">${bubbles}</g>`);
}

/* Sprinkles: pink frosting covered in candy sprinkles over soft candy stripes. */
function sprinklesWallpaper() {
  const r = rng(2468);
  const colors = ['#ffffff', '#ffd23f', '#5ec8f2', '#7be08c', '#b38cff', '#ff8a3d'];
  const groups = colors.map(() => '');
  const placed = [];
  for (let i = 0; i < 520 && placed.length < 150; i++) {
    const x = n(CALM + 30 + r() * (1600 - CALM - 30));
    const y = n(10 + r() * 960);
    if (placed.some(([px, py]) => Math.abs(px - x) < 46 && Math.abs(py - y) < 46)) continue;
    placed.push([x, y]);
    const a = r() * Math.PI;
    const dx = n(Math.cos(a) * 13);
    const dy = n(Math.sin(a) * 13);
    groups[Math.floor(r() * colors.length)] += `M${x} ${y}l${dx} ${dy}`;
  }
  let dots = '';
  for (let i = 0; i < 40; i++) dots += `M${n(CALM + 40 + r() * 1400)} ${n(r() * 960)}h0`;
  const lines = groups.map((d, i) => `<path d="${d}" stroke="${colors[i]}"/>`).join('');
  return wpSvg(`
    <defs>
      ${lin('wp-x-sprinkles-bg', [[0, '#f57aa8'], [0.6, '#e9578f'], [1, '#c83f78']], 'x1="0" y1="0" x2="0.4" y2="1"')}
      <pattern id="wp-x-sprinkles-stripe" width="120" height="120" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="40" height="120" fill="#fff" opacity=".07"/></pattern>
    </defs>
    <rect width="1600" height="1000" fill="url(#wp-x-sprinkles-bg)"/>
    <rect class="wp-detail" width="1600" height="1000" fill="url(#wp-x-sprinkles-stripe)"/>
    <g fill="none" stroke-width="11" stroke-linecap="round" transform="translate(2 3)" opacity=".18">${groups.map((d) => `<path d="${d}" stroke="#5a0f30"/>`).join('')}</g>
    <g fill="none" stroke-width="11" stroke-linecap="round">${lines}</g>
    <path class="wp-detail" d="${dots}" stroke="#fff4c8" stroke-width="8" stroke-linecap="round" opacity=".8"/>`);
}

export const EXTRA_WALLPAPERS = [
  { id: 'circuit', name: 'Circuit Board', wallpaper: circuitWallpaper,
    lowWallpaper: 'linear-gradient(135deg, #0a3a2a 0%, #0e4a34 60%, #08291e 100%)' },
  { id: 'night', name: 'Night Sky', wallpaper: nightWallpaper,
    lowWallpaper: 'linear-gradient(180deg, #070b24 0%, #16205a 50%, #3a2f78 86%, #120d2c 86.1%, #120d2c 100%)' },
  { id: 'rain', name: 'Byte Rain', wallpaper: rainWallpaper,
    lowWallpaper: 'radial-gradient(ellipse at 62% 45%, #0f3a1c 0%, #020804 70%)' },
  { id: 'shapes', name: 'Floating Shapes', wallpaper: shapesWallpaper,
    lowWallpaper: 'linear-gradient(135deg, #ff9f7f 0%, #d671b0 45%, #5b5fd6 100%)' },
  { id: 'undersea', name: 'Undersea', wallpaper: underseaWallpaper,
    lowWallpaper: 'linear-gradient(180deg, #5fd6e6 0%, #2492c4 35%, #0f4f8a 85%, #d8b87a 85.1%, #b8955a 100%)' },
  { id: 'sprinkles', name: 'Sprinkles', wallpaper: sprinklesWallpaper,
    lowWallpaper: 'linear-gradient(170deg, #f57aa8 0%, #e9578f 60%, #c83f78 100%)' },
];
