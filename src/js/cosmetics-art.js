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

// Rounded tile that fills the avatar box, with a curved glossy highlight on top and a white rim.
const tile = (color) =>
  `<rect x="1" y="1" width="62" height="62" rx="12" fill="${color}"/>` +
  '<path d="M13 1H51A12 12 0 0 1 63 13V23Q32 37 1 23V13A12 12 0 0 1 13 1z" fill="#fff" opacity=".16"/>';
const rim = '<rect x="1.5" y="1.5" width="61" height="61" rx="11.5" fill="none" stroke="#fff" stroke-width="2"/>';
const avatar = (color, body) => avatarSvg(tile(color) + body + rim);

/* ------------------------------------------------------------------ Avatars */

export const AVATARS = [
  {
    // The free default, matching the user icon: orange tile, white person.
    id: 'apricot',
    name: 'Apricot',
    svg: avatar('#f08c2a',
      `<circle cx="32" cy="22" r="10" fill="#fff8ee"/>
       <path d="M14 51a18 15 0 0 1 36 0z" fill="#fff8ee"/>`),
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
      `<g transform="translate(0 1.5)"><path d="M16 36h32l-4.5 21.5h-23z" fill="#4fbfb0" stroke="#226e64" stroke-width="1.5" stroke-linejoin="round"/>
       <path d="M24 39l1.5 17M32 39v17M40 39l-1.5 17" stroke="#226e64" stroke-width="1.4" opacity=".55"/>
       <g fill="#fff4f0" stroke="#c45a82" stroke-width="1.5">
         <ellipse cx="32" cy="33" rx="21" ry="7.5"/><ellipse cx="32" cy="25.5" rx="15.5" ry="6.5"/><ellipse cx="32" cy="19" rx="10" ry="5.5"/>
       </g>
       <path d="M33.5 9q1 -4.5 5 -5.5" fill="none" stroke="#3e7a2a" stroke-width="1.8" stroke-linecap="round"/>
       <circle cx="32" cy="12" r="4.8" fill="#e63340" stroke="#8a1820" stroke-width="1.2"/><circle cx="30.4" cy="10.5" r="1.3" fill="#fff" opacity=".8"/>
       <g stroke-width="2.4" stroke-linecap="round">
         <path d="M16.5 33l2.6 1.2M40 35.5l2.8 -.6M26 26l1.8 1.8M37 19.5l2.4 .6" stroke="#5a8ee8"/>
         <path d="M27 36l2.8 .6M46 32l1.6 -2M39.5 27l2 -1.6M27.5 20l1.8 -1.6" stroke="#ffb02e"/>
         <path d="M22 31l1.4 -2.2M34 35.5l2 -1.8M21.5 26.5l2.4 .8M32 27.5l2.6 0" stroke="#ff6fa5"/></g>
       </g>`),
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
       <path d="M28 38h2v2h8v-2h2v4h-2v2h-8v-2h-2z" fill="#2a1d4e"/>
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

/* Circuit Board: green board laid out like a motherboard. The I/O chip, processor and
   memory sit along one horizontal data bus that carries on to the board edge. Bends are
   always mirrored (a fan to the left has a fan to the right beside it) and the chips only
   have pins on two sides, so no chip ever has arms turning the same way around it. */
function circuitWallpaper() {
  const P = 20;
  const D = 40;
  let traces = '';
  let vias = '';
  const seg = (dx, dy) => (dy === 0 ? `h${dx}` : dx === 0 ? `v${dy}` : `l${dx} ${dy}`);
  // A fan of `count` pins starting at (x, y), spaced P apart along x. Each trace leaves
  // up or down (oy), turns 45 degrees toward `turn` (-1 left, 1 right), then runs
  // run(k, px) further. k counts from the inside of the bend, so traces stay parallel.
  const fan = (x, y, oy, count, turn, run, via = true) => {
    for (let i = 0; i < count; i++) {
      const px = x + i * P;
      const k = turn > 0 ? count - 1 - i : i;
      const out = 30 + k * P;
      const len = run(k, px);
      traces += `M${px} ${y}` + seg(0, oy * out) + seg(turn * D, oy * D) + seg(turn * len, 0);
      const ex = px + turn * (D + len);
      if (via && ex < 1590) vias += `M${ex} ${y + oy * (out + D)}h0`;
    }
  };
  // Straight trace from (x, y) by (dx, dy), with a via at the far end if it is on the board.
  const run = (x, y, dx, dy) => {
    traces += `M${x} ${y}` + seg(dx, dy);
    if (x + dx < 1590 && y + dy > 0 && y + dy < 1000) vias += `M${x + dx} ${y + dy}h0`;
  };
  // Processor (880,330 260x140), pins on top and bottom only.
  // Top: three traces fan left to vias, two go straight up, six fan right.
  fan(910, 330, -1, 3, -1, (k, px) => px - D - 740 - k * 50);
  run(970, 330, 0, -340);
  run(990, 330, 0, -340);
  fan(1010, 330, -1, 6, 1, (k) => (k % 2 ? 130 + k * 40 : 700));
  // Bottom: the data bus. Four traces fan left into the I/O chip, seven fan right into memory.
  fan(910, 470, 1, 4, -1, (k, px) => px - D - 560, false);
  fan(990, 470, 1, 7, 1, (k, px) => 1300 - px - D, false);
  // The bus leaves the memory chip (1300,510 180x180) straight for the board edge, and
  // the I/O chip (440,510 120x140) sends five straight traces left to a slope of vias.
  for (let i = 0; i < 7; i++) run(1480, 540 + i * P, 130, 0);
  for (let i = 0; i < 5; i++) run(440, 540 + i * P, -70 - i * 35, 0);
  run(560, 620, 60, 0);
  // Driver chip (700,770 100x80): short stubs up to vias, three traces down off the board.
  for (let i = 0; i < 3; i++) {
    run(730 + i * P, 770, 0, -50 - i * 14);
    run(730 + i * P, 850, 0, 160);
  }
  // Resistor ladder on the left, each on its own short trace between two vias.
  let parts = '';
  for (let i = 0; i < 4; i++) {
    const y = 240 + i * 44;
    const x = 520 + (i % 2) * 20;
    run(x, y, 120, 0);
    vias += `M${x} ${y}h0`;
    parts += `<rect x="${x + 38}" y="${y - 10}" width="44" height="20" rx="2" fill="#d8c08a"/><rect x="${x + 48}" y="${y - 10}" width="24" height="20" fill="#1a2420"/>`;
  }
  // Three capacitor cans in the lower right.
  for (const x of [1330, 1410, 1490]) parts += `<circle cx="${x}" cy="830" r="26" fill="#1a2420" stroke="#d8c08a" stroke-width="5"/><path d="M${x - 22} 830a22 22 0 0 1 44 0z" fill="#2c3e34"/>`;
  const chips = [[880, 330, 260, 140, 0, 'BYTE-1'], [1300, 510, 180, 180, 2, '64K RAM'], [440, 510, 120, 140, 2, 'I/O'], [700, 770, 100, 80, 0, '']];
  const chipSvg = chips.map(([x, y, w, h, sides, label]) => {
    let pins = '';
    if (sides < 2) pins += `M${x + 25} ${y - 5}h${w - 50}M${x + 25} ${y + h + 5}h${w - 50}`;
    if (sides > 0) pins += `M${x - 5} ${y + 25}v${h - 50}M${x + w + 5} ${y + 25}v${h - 50}`;
    return `<path d="${pins}" stroke="#d8c08a" stroke-width="12" stroke-dasharray="10 10"/>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="#141d1a" stroke="#0a120e" stroke-width="2"/>
    <rect x="${x + 7}" y="${y + 7}" width="${w - 14}" height="${h - 14}" rx="3" fill="none" stroke="#2c3e34" stroke-width="2"/>
    <circle cx="${x + 18}" cy="${y + 18}" r="4" fill="#2c3e34"/>
    <text class="wp-detail" x="${x + w / 2}" y="${y + h / 2 + 7}">${label}</text>`;
  }).join('');
  const leds = [[900, '#7dff9a'], [960, '#7dff9a'], [1020, '#ffb347']].map(([x, c]) =>
    `<circle cx="${x}" cy="810" r="24" fill="${c}" opacity=".13"/><circle cx="${x}" cy="810" r="13" fill="${c}" opacity=".22"/><rect x="${x - 9}" y="802" width="18" height="16" rx="3" fill="${c}"/>`).join('');
  return wpSvg(`
    <defs>
      ${lin('wp-x-circuit-bg', [[0, '#0b3d2c'], [0.55, '#0f4d36'], [1, '#092c20']], 'x1="0" y1="0" x2="1" y2="1"')}
      ${lin('wp-x-circuit-calm', [[0, '#062018', 0.55], [1, '#062018', 0]], 'x1="0" y1="0" x2="1" y2="0"')}
      <pattern id="wp-x-circuit-dots" width="40" height="40" patternUnits="userSpaceOnUse"><circle cx="20" cy="20" r="1.6" fill="#3f8a66" opacity=".45"/></pattern>
      <path id="wp-x-circuit-traces" d="${traces}" fill="none" stroke-linejoin="round"/>
      <path id="wp-x-circuit-vias" d="${vias}" stroke-linecap="round"/>
    </defs>
    <rect width="1600" height="1000" fill="url(#wp-x-circuit-bg)"/>
    <rect class="wp-detail" width="1600" height="1000" fill="url(#wp-x-circuit-dots)"/>
    <use href="#wp-x-circuit-traces" stroke="#06261a" stroke-width="8" opacity=".55" transform="translate(2 3)"/>
    <use href="#wp-x-circuit-traces" stroke="#c9a04e" stroke-width="4.5"/>
    <use href="#wp-x-circuit-vias" stroke="#e2c27c" stroke-width="16"/>
    <use href="#wp-x-circuit-vias" stroke="#0c3324" stroke-width="6"/>
    <circle cx="300" cy="170" r="24" fill="#082a1e" stroke="#d8c08a" stroke-width="9"/>
    <g fill="#62786c" font-family="Consolas, 'Courier New', monospace" font-size="20" font-weight="700" text-anchor="middle">${chipSvg}</g>
    ${parts}
    <g class="wp-detail">${leds}</g>
    <rect width="${CALM + 120}" height="1000" fill="url(#wp-x-circuit-calm)"/>`);
}

/* Night Sky: deep blue sky full of stars, a crescent moon, a mountain ridge and pine hills.
   The moon and the ridge sit inside the band that stays visible on ultrawide screens. */
function nightWallpaper() {
  const r = rng(4242);
  const mx = 1250;
  const my = 300;
  const mr = 74;
  const sizes = ['', '', ''];
  const pts = [];
  for (let i = 0; i < 1500 && pts.length < 170; i++) {
    const x = n(135 + r() * 1465);
    const y = n(6 + 760 * r() ** 1.25);
    const pick = r();
    if (x < CALM + 30 && pick > 0.2) continue;
    if (Math.hypot(x - mx, y - my) < 105) continue;
    if (pts.some(([px, py]) => Math.hypot(px - x, py - y) < 30)) continue;
    pts.push([x, y]);
    sizes[x < CALM + 30 || pick < 0.66 ? 0 : pick < 0.92 ? 1 : 2] += `M${x} ${y}h0`;
  }
  const sparkle = (x, y, s) => {
    const t = n(s * 0.18);
    const u = s - t;
    return `M${x} ${y - s}l${t} ${u}l${u} ${t}l${-u} ${t}l${-t} ${u}l${-t} ${-u}l${-u} ${-t}l${u} ${-t}z`;
  };
  const sparkles = [[470, 250, 13], [900, 340, 9], [1500, 560, 12], [700, 580, 8], [1040, 190, 10], [1440, 180, 8]]
    .map(([x, y, s]) => sparkle(x, y, s)).join('');
  // Two-tier pine silhouette standing on (x, y).
  const pine = (x, y, h) => {
    const w = n(h * 0.2);
    const a = n(h * 0.5);
    return `M${x} ${y - h}l${w} ${a}h${-n(w / 2)}l${w} ${h - a}h${2 * n(w / 2) - 4 * w}l${w} ${a - h}h${-n(w / 2)}z`;
  };
  const pines = [[250, 806, 56], [288, 808, 78], [332, 808, 50], [1080, 786, 58], [1122, 780, 86], [1166, 776, 64], [1212, 778, 46], [1352, 786, 70], [1392, 792, 48]]
    .map(([x, y, h]) => pine(x, y, h)).join('');
  return wpSvg(`
    <defs>
      ${lin('wp-x-night-sky', [[0, '#070b24'], [0.45, '#141d56'], [0.74, '#35307a'], [0.9, '#5d3f88']])}
      ${rad('wp-x-night-glow', [[0, '#c9d6ff', 0.34], [0.35, '#aebcff', 0.12], [1, '#aebcff', 0]])}
      ${rad('wp-x-night-band', [[0, '#9fb4ff', 0.17], [1, '#9fb4ff', 0]])}
      ${lin('wp-x-night-shoot', [[0, '#ffffff', 0], [1, '#ffffff', 0.9]], 'x1="0" y1="0" x2="1" y2="0"')}
    </defs>
    <rect width="1600" height="1000" fill="url(#wp-x-night-sky)"/>
    <ellipse class="wp-detail" cx="880" cy="450" rx="820" ry="130" transform="rotate(-18 880 450)" fill="url(#wp-x-night-band)"/>
    <path d="${sizes[0]}" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".55"/>
    <path d="${sizes[1]}" stroke="#fff" stroke-width="3.6" stroke-linecap="round" opacity=".8"/>
    <path d="${sizes[2]}" stroke="#ffeec0" stroke-width="5" stroke-linecap="round"/>
    <path class="wp-detail" d="${sparkles}" fill="#fff"/>
    <circle cx="${mx}" cy="${my}" r="${n(mr * 2.8)}" fill="url(#wp-x-night-glow)"/>
    <path d="M${mx} ${my - mr}A${mr} ${mr} 0 1 0 ${mx} ${my + mr}A${n(mr * 0.62)} ${mr} 0 1 1 ${mx} ${my - mr}z" fill="#fff1c8" transform="rotate(-25 ${mx} ${my})"/>
    <g class="wp-detail" transform="rotate(22 700 230)"><rect x="560" y="228" width="190" height="3" rx="1.5" fill="url(#wp-x-night-shoot)"/><circle cx="750" cy="229.5" r="3.5" fill="#fff"/></g>
    <path d="M0 770L130 735L250 700L330 722L470 652L560 694L650 672L770 735L900 692L1010 640L1090 682L1180 650L1320 704L1420 662L1520 708L1600 690V1000H0z" fill="#2c2568"/>
    <path d="M0 830Q200 770 430 815T860 800T1260 770T1600 800V1000H0z${pines}M1262 756l22 -17l22 17v30h-44z" fill="#1d164c"/>
    <path d="M0 900Q300 850 620 890T1180 865T1600 880V1000H0z" fill="#120d2c"/>
    <path class="wp-detail" d="M1270 762h9v10h-9zM1289 762h9v10h-9z" fill="#ffd36a"/>`);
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

/* Floating Shapes: warm-to-violet gradient with soft translucent geometric shapes, dot
   grids and squiggles. Everything is placed by hand so nothing collides. */
function shapesWallpaper() {
  const tri = (x, y, s, a) => `<path d="M0 ${-s}L${n(s * 0.87)} ${n(s / 2)}L${-n(s * 0.87)} ${n(s / 2)}z" transform="translate(${x} ${y}) rotate(${a})"/>`;
  const sq = (x, y, s, a) => `<rect x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}" rx="${n(s / 6)}" transform="translate(${x} ${y}) rotate(${a})"/>`;
  // Square grid of round dots, drawn as zero-length round-capped strokes.
  const grid = (x, y, cols, rows) => {
    let d = '';
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) d += `M${x + i * 26} ${y + j * 26}h0`;
    return d;
  };
  const zig = (x, y, count) => `M${x} ${y}` + 'l22 -22l22 22'.repeat(count);
  const plus = [[840, 120], [1040, 470], [470, 560], [1560, 700], [1250, 900], [760, 880], [1560, 300], [330, 400]]
    .map(([x, y]) => `M${x - 10} ${y}h20M${x} ${y - 10}v20`).join('');
  return wpSvg(`
    <defs>
      ${lin('wp-x-shapes-bg', [[0, '#ffa27e'], [0.42, '#e0709f'], [0.7, '#a866c4'], [1, '#5b5fd6']], 'x1="0" y1="0" x2="1" y2="1"')}
      ${lin('wp-x-shapes-a', [[0, '#ffffff', 0.4], [1, '#ffffff', 0.05]], 'x1="0" y1="0" x2="1" y2="1"')}
      ${lin('wp-x-shapes-b', [[0, '#ffe08a', 0.6], [1, '#ff8a6a', 0.12]], 'x1="0" y1="0" x2="1" y2="1"')}
    </defs>
    <rect width="1600" height="1000" fill="url(#wp-x-shapes-bg)"/>
    <circle cx="1196" cy="346" r="250" fill="#3d2a8a" opacity=".1"/>
    <circle cx="1180" cy="330" r="250" fill="url(#wp-x-shapes-a)"/>
    <circle cx="560" cy="760" r="160" fill="url(#wp-x-shapes-b)"/>
    <g fill="url(#wp-x-shapes-a)">
      ${tri(700, 280, 120, 12)}${sq(1410, 780, 150, 24)}${sq(940, 690, 90, -16)}${tri(1490, 150, 56, -20)}
    </g>
    <g fill="none" stroke="#fff" stroke-width="6" stroke-linejoin="round" opacity=".5">
      <circle cx="400" cy="210" r="64"/>${tri(1130, 800, 74, 40)}${sq(660, 500, 60, 30)}
    </g>
    <g class="wp-detail" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="900" cy="500" r="20" fill="#ffe08a" opacity=".65"/>
      <circle cx="1530" cy="460" r="42" stroke="#ffe08a" stroke-width="6" opacity=".55"/>
      <path d="${grid(960, 60, 4, 3)}${grid(260, 640, 3, 4)}${grid(1290, 640, 3, 3)}" stroke="#fff" stroke-width="8" opacity=".4"/>
      <path d="${zig(520, 110, 3)}${zig(1440, 590, 3)}${zig(770, 590, 2)}" stroke="#fff" stroke-width="5" opacity=".45"/>
      <path d="${plus}" stroke="#fff" stroke-width="4" opacity=".5"/>
    </g>`);
}

/* Undersea: sunlit water with rays, bubble streams, seaweed, coral and a few fish. The sea
   bed is tall enough to stay in view on ultrawide screens. */
function underseaWallpaper() {
  const r = rng(5150);
  // Three streams rising from the sea bed. Bubbles grow and spread out as they rise.
  let bubbles = '';
  for (const [sx, sy] of [[590, 830], [1130, 815], [1410, 800]]) {
    let x = sx;
    let y = sy;
    let size = 4;
    for (let i = 0; i < 6; i++) {
      bubbles += `<circle cx="${n(x)}" cy="${n(y)}" r="${size.toFixed(1)}"/>`;
      y -= 34 + size * 5 + r() * 24;
      x += 5 + (i % 2 ? 1 : -1) * (8 + r() * 14);
      size = size * 1.17 + r();
    }
  }
  // Tapered seaweed blade: an S-curved leaf rooted at (x, 880) with its tip h above.
  const blade = (x, h, s, w) => {
    const b = 880;
    const q = n(h / 4);
    const m = b - 2 * q;
    return `M${x - w} ${b}Q${n(x + s - w * 0.8)} ${b - q} ${n(x - w / 2)} ${m}T${x} ${b - h}Q${n(x - s + w * 0.3)} ${b - 3 * q} ${n(x + w / 2)} ${m}T${x + w} ${b}z`;
  };
  const weedsBack = [[1150, 300, -40, 15], [1520, 380, 44, 16], [345, 170, 30, 12], [760, 190, -32, 12]]
    .map((a) => blade(...a)).join('');
  const weedsFront = [[1190, 400, 50, 17], [1235, 290, -44, 15], [1480, 450, -52, 18], [1550, 330, 46, 16], [715, 250, 38, 14], [390, 130, -26, 11]]
    .map((a) => blade(...a)).join('');
  // One fish shape in defs, placed and tinted with <use> (its body takes the use color).
  const fish = (x, y, s, c, flip) =>
    `<use href="#wp-x-undersea-fish" color="${c}" transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})"/>`;
  const school = [[1400, 250], [1452, 222], [1458, 282], [1508, 198], [1516, 308]]
    .map(([x, y]) => fish(x, y, 0.45, '#ffa53a', true)).join('');
  return wpSvg(`
    <defs>
      ${lin('wp-x-undersea-water', [[0, '#62d8e8'], [0.3, '#2a9cca'], [0.75, '#11568f'], [1, '#0b3a6e']])}
      ${lin('wp-x-undersea-ray', [[0, '#ffffff', 0.26], [1, '#ffffff', 0]])}
      ${lin('wp-x-undersea-sand', [[0, '#ecd096'], [1, '#b8955a']])}
      <g id="wp-x-undersea-fish" fill="currentColor">
        <path d="M-27 0L-52 -18Q-44 0 -52 18zM-14 -10Q-4 -32 15 -13zM-6 11Q0 24 10 13z"/>
        <path d="M-32 0Q-4 -25 30 -4Q34 0 30 4Q-4 25 -32 0z"/>
        <path d="M-32 0Q-4 25 30 4Q0 12 -32 0z" fill="#fff" opacity=".3"/>
        <path d="M3 -15Q-3 0 3 15" fill="none" stroke="#fff" stroke-width="3.5" opacity=".6"/>
        <circle cx="18" cy="-4" r="5.5" fill="#fff"/><circle cx="19.2" cy="-4" r="2.8" fill="#123"/>
      </g>
    </defs>
    <rect width="1600" height="1000" fill="url(#wp-x-undersea-water)"/>
    <g class="wp-detail" fill="url(#wp-x-undersea-ray)">
      <path d="M500 0h90l260 760h-150z"/><path d="M820 0h60l360 700h-110z"/><path d="M1120 0h110l300 820h-170z"/><path d="M300 0h40l140 560h-70z"/>
    </g>
    <path d="M0 40Q200 10 400 40T800 40T1200 40T1600 40V0H0z" fill="#9ff0f8" opacity=".35"/>
    <path d="M0 840Q260 770 540 820T1020 795T1600 770V1000H0z" fill="#1a6f8f" opacity=".55"/>
    <path d="${weedsBack}" fill="#1c7a5c"/>
    ${fish(1010, 380, 1.3, '#ffa53a', false)}${fish(1290, 570, 1, '#ffd84a', true)}${fish(810, 650, 0.8, '#ff6f61', false)}
    <g class="wp-detail">${school}</g>
    <path d="${weedsFront}" fill="#2fae6c"/>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round" transform="translate(0 -25)">
      <path d="M1320 900Q1316 850 1322 820Q1328 790 1352 772L1360 736M1352 772Q1376 766 1388 744M1322 820Q1300 806 1290 778L1278 752M1290 778Q1272 772 1260 756M1320 862Q1344 854 1354 832" stroke="#ff7aa0" stroke-width="14"/>
      <path d="M900 900Q896 866 906 848L916 826M906 848Q886 838 882 818M902 874Q922 866 932 852" stroke="#ffa84a" stroke-width="11"/>
    </g>
    <g transform="translate(0 -25)"><ellipse cx="1040" cy="880" rx="74" ry="36" fill="#7d8a96"/><ellipse cx="1026" cy="866" rx="44" ry="14" fill="#98a5b0"/><ellipse cx="1112" cy="892" rx="42" ry="24" fill="#6a7682"/></g>
    <path d="M0 880Q280 820 620 860T1180 837T1600 825V1000H0z" fill="url(#wp-x-undersea-sand)"/>
    <g class="wp-detail">
      <path d="M700 905q40 -12 80 0M1240 890q50 -14 100 0M400 915q36 -10 72 0M1450 905q30 -9 60 0" fill="none" stroke="#a8854c" stroke-width="4" stroke-linecap="round" opacity=".6"/>
      <path d="M560 868l7 15l17 2l-12 12l3 17l-15 -8l-15 8l3 -17l-12 -12l17 -2z" fill="#ff8a5c" stroke="#ff8a5c" stroke-width="6" stroke-linejoin="round"/>
    </g>
    <g fill="#fff" fill-opacity=".12" stroke="#e8fbff" stroke-width="2.5" stroke-opacity=".7">${bubbles}</g>`);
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

// Mosaic: the daily update reward. Seven bands of diamond tiles, one band per piece, in the
// colors of the OS versions, with pale grout. Calm on the left for the desktop icons.
function mosaicWallpaper() {
  const r = rng(707);
  const bands = ['#f08c2a', '#e2b13c', '#c86a3a', '#e98aa8', '#5fc3b0', '#8a7ad8', '#3a8fd0'];
  const S = 64;
  let tiles = '';
  for (let row = -1; row < 1000 / (S / 2) + 2; row++) {
    for (let col = -1; col < 1600 / S + 2; col++) {
      const cx = col * S + (row % 2 ? S / 2 : 0);
      const cy = row * (S / 2);
      const band = Math.max(0, Math.min(6, Math.floor(((cx + cy * 0.6) / 1700) * 7)));
      const left = cx < CALM + 60;
      const shade = left ? 0.18 : 0.55 + r() * 0.45;
      const h = S / 2 - 3;
      tiles += `<path d="M${n(cx)} ${n(cy - h)}l${h} ${h}l${-h} ${h}l${-h} ${-h}z" fill="${bands[band]}" opacity="${shade.toFixed(2)}"/>`;
    }
  }
  return wpSvg(`
    <defs>${lin('wp-x-mosaic-bg', [[0, '#fbf3e4'], [1, '#efe2cc']])}</defs>
    <rect width="1600" height="1000" fill="url(#wp-x-mosaic-bg)"/>
    <g>${tiles}</g>
    <rect class="wp-detail" width="1600" height="1000" fill="#fff" opacity=".06"/>`);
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
  // Not sold: earned with seven daily updates (game.js claimDaily).
  { id: 'mosaic', name: 'Update Mosaic', wallpaper: mosaicWallpaper, earn: 'daily',
    lowWallpaper: 'linear-gradient(120deg, #f08c2a 0%, #e98aa8 40%, #5fc3b0 70%, #3a8fd0 100%)' },
];
