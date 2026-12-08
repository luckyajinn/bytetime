// All icons are original SVG drawn for ByteTime.
//
// House rules for the set, so it reads as one hand:
// - 32 by 32 grid. Straight edges sit on whole pixels and 1 px outlines sit on
//   half pixels, so icons stay sharp at 16 px and 32 px.
// - Light comes from the top left: fills run light at the top to dark at the
//   bottom, with one soft highlight near the top left. No glow on every surface.
// - Each object has a 1 px outline in a dark tone of its own material.
// - No fonts inside icons. Digits and marks are drawn as shapes.
const svg = (body, view = '0 0 32 32') =>
  `<svg viewBox="${view}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;

// Gradients are collected into one shared <defs> block that stays in the document.
// Chromium drops gradients whose defining element sits inside a hidden window,
// so icons only reference them by id.
const GRADIENTS = [];
const grad = (id, a, b) => {
  GRADIENTS.push(`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`);
  return '';
};

// Shared materials.
grad('ic-steel', '#eef2f7', '#a9b5c7'); // brushed light metal
grad('ic-dark', '#3d4658', '#1b202a'); // dark screens and chips
grad('ic-blue', '#8fc3ff', '#2463c9'); // glossy blue
grad('ic-gold', '#ffe9a8', '#e0a316'); // gold and brass
grad('ic-paper', '#ffffff', '#d9e1ec'); // paper and plastic
// Gloss for the square program tiles: light on the top half, a little shade at the bottom.
GRADIENTS.push('<linearGradient id="ic-tile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".5" stop-color="#fff" stop-opacity=".04"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient>');
GRADIENTS.push('<radialGradient id="lg" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#ffd59a"/><stop offset="0.6" stop-color="#f59b3a"/><stop offset="1" stop-color="#c8641a"/></radialGradient>');

const STEEL = '#4a5466';
const NAVY = '#1c3f86';
const BRASS = '#8a6200';
const INK = '#11151c';

// A small monitor stand, shared by the screen icons.
const stand = (y) =>
  `<rect x="13" y="${y}" width="6" height="2" fill="#7d8796"/><rect x="9.5" y="${y + 1.5}" width="13" height="2" rx="1" fill="#b4bcc8" stroke="${STEEL}"/>`;

// The digits 0 and 1 drawn as shapes, about 8 px wide, centered on x.
const bits = (x, y, color, w = 1.5) =>
  `<rect x="${x - 4}" y="${y}" width="3.5" height="6" rx="1.75" fill="none" stroke="${color}" stroke-width="${w}"/><path d="M${x + 1.6} ${y + 1.4}l1.6-1.4v6.4" fill="none" stroke="${color}" stroke-width="${w}" stroke-linejoin="round"/>`;

const RECYCLE_BODY =
  `<path d="M7.5 10.5h17l-1.5 16.2a2 2 0 0 1-2 1.8h-10a2 2 0 0 1-2-1.8z" fill="url(#ic-bin)" stroke="#3f5f86"/>
   <path d="M12 14v11M16 14v11M20 14v11" stroke="#6f93bd" stroke-width="2" stroke-linecap="round"/>
   <path d="M9.5 12.5l1.2 13" stroke="#fff" stroke-opacity=".6" fill="none"/>`;

// Two beamed notes in the text color, drawn so they sit on the text the way a letter does
// (the note character came from a fallback font and looked thin and low).
export const NOTE_GLYPH = '<svg class="note-glyph" viewBox="0 0 16 16" aria-hidden="true"><path d="M6.6 3.2 14 1.4v9.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M6.6 3.2v9.6" stroke="currentColor" stroke-width="1.6"/><path d="M6.6 3.2 14 1.4v2.4L6.6 5.6z" fill="currentColor"/><ellipse cx="4.6" cy="12.9" rx="2.5" ry="1.9" transform="rotate(-20 4.6 12.9)" fill="currentColor"/><ellipse cx="12" cy="11" rx="2.5" ry="1.9" transform="rotate(-20 12 11)" fill="currentColor"/></svg>';

export const ICONS = {
  // ByteTime OS logo: the Apricot release mark. Same shapes as LOGOS.apricot in
  // themes.js (cleft, stem, leaf, gloss mark, keyline on the clock hands), with
  // this file's own gradient id.
  logo: svg(
    `<path d="M16.4 6.6V4.4" stroke="#6a3a0e" stroke-width="1.6" stroke-linecap="round"/>
     <path d="M16.8 5.2C18.6 1.8 22.6 1 26.4 2.6C24.8 6.2 20.6 7.2 16.8 5.2z" fill="#62b03e" stroke="#2f6d1c" stroke-width=".8" stroke-linejoin="round"/>
     <circle cx="16" cy="18" r="12" fill="url(#lg)" stroke="#8a420e"/>
     <path d="M16.4 6.4C12 9.4 10.4 15.4 12 21.6" fill="none" stroke="#c0600f" stroke-linecap="round" opacity=".55"/>
     <ellipse cx="9.6" cy="12.8" rx="2.8" ry="1.6" transform="rotate(-42 9.6 12.8)" fill="#fff" opacity=".5"/>
     <path d="M16 18V11.5M16 18l4.6 2.7" stroke="#8a420e" stroke-width="3.8" stroke-linecap="round" opacity=".5"/>
     <path d="M16 18V11.5M16 18l4.6 2.7" stroke="#fffaf0" stroke-width="2.2" stroke-linecap="round"/>
     <circle cx="16" cy="18" r="1.7" fill="#fffaf0"/>`
  ),
  processor: svg(
    `<path d="M11 7V3M16 7V3M21 7V3M11 29v-4M16 29v-4M21 29v-4M7 11H3M7 16H3M7 21H3M29 11h-4M29 16h-4M29 21h-4" stroke="#5a6678" stroke-width="2"/>
     <rect x="6.5" y="6.5" width="19" height="19" rx="2" fill="url(#ic-blue)" stroke="${NAVY}"/>
     <path d="M8 8.5h16" stroke="#fff" stroke-opacity=".55"/>
     <rect x="10.5" y="10.5" width="11" height="11" rx="1" fill="#eaf3ff" stroke="${NAVY}"/>
     <g transform="translate(16 16) scale(.76) translate(-16 -16.2)">${bits(16, 13, NAVY, 1.75)}</g>`
  ),
  store: svg(
    `${grad('ic-bag', '#ffe6a8', '#f0a630')}
     <path d="M11 12V8.5a5 5 0 0 1 10 0V12" fill="none" stroke="#9a5d10" stroke-width="2"/>
     <path d="M6.5 11.5h19l-1.8 16h-15.4z" fill="url(#ic-bag)" stroke="#9a5d10" stroke-linejoin="round"/>
     <path d="M7.7 12.5h16.6" stroke="#fff" stroke-opacity=".65"/>
     <rect x="11.5" y="15.5" width="9" height="9" rx="1" fill="#3d6fd1" stroke="${NAVY}"/>
     <rect x="14" y="16" width="4" height="3" fill="#dfe8f6"/><rect x="13" y="21" width="6" height="3" fill="#fff"/>`
  ),
  control: svg(
    `<rect x="3.5" y="4.5" width="25" height="23" rx="3" fill="url(#ic-steel)" stroke="${STEEL}"/>
     <path d="M5 6.5h22" stroke="#fff" stroke-opacity=".8"/>
     <path d="M10 9v14M16 9v14M22 9v14" stroke="#5f6b7e" stroke-width="2" stroke-linecap="round"/>
     <rect x="7.5" y="17.5" width="5" height="4" rx="1" fill="#37b24d" stroke="#1b6a2c"/>
     <rect x="13.5" y="10.5" width="5" height="4" rx="1" fill="#f76707" stroke="#9c3a06"/>
     <rect x="19.5" y="14.5" width="5" height="4" rx="1" fill="#4c7fe0" stroke="${NAVY}"/>`
  ),
  // Unread mail: a white "!" with a red outline, shown over the desktop Mail icon (main.js).
  mailAlert: svg(
    `<path d="M3.3 1.4h5.4a1.7 1.7 0 0 1 1.7 1.9l-1.3 9.1a1.7 1.7 0 0 1-1.7 1.5H4.6a1.7 1.7 0 0 1-1.7-1.5L1.6 3.3a1.7 1.7 0 0 1 1.7-1.9z"/>
     <circle cx="6" cy="17.2" r="2.3"/>`,
    '0 0 12 20'
  ),
  mail: svg(
    `<rect x="3.5" y="8.5" width="25" height="17" rx="2" fill="url(#ic-paper)" stroke="#55627a"/>
     <path d="M4.5 24.5l8-7M27.5 24.5l-8-7" stroke="#aeb9c9" fill="none"/>
     <path d="M4.2 9.6L16 18.5l11.8-8.9" fill="none" stroke="#55627a" stroke-width="1.4" stroke-linejoin="round"/>`
  ),
  // Task Manager: a small window with load bars. The line chart is its Performance tab.
  taskmgr: svg(
    `<rect x="3.5" y="4.5" width="25" height="23" rx="2" fill="url(#ic-steel)" stroke="${STEEL}"/>
     <rect x="4" y="5" width="24" height="4" rx="1.5" fill="#3d6fd1"/><path d="M5 5.5h22" stroke="#fff" stroke-opacity=".45"/>
     <rect x="6.5" y="11.5" width="19" height="13" fill="url(#ic-dark)" stroke="${INK}"/>
     <path d="M9.5 24v-4M13.5 24v-9M17.5 24v-6M21.5 24v-11" stroke="#5be36b" stroke-width="3"/>
     <path d="M20 13h3v2h-3z" fill="#ffcf3a"/>`
  ),
  settings: svg(
    `<g transform="translate(16 16)">
       <g fill="#9aa5b6" stroke="${STEEL}" stroke-linejoin="round">
         ${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<rect x="-2.5" y="-13.5" width="5" height="6" rx="1" transform="rotate(${a})"/>`).join('')}
       </g>
       <circle r="9.5" fill="url(#ic-steel)" stroke="${STEEL}"/>
       <path d="M-7.6 -3.4a8.3 8.3 0 0 1 11-4.2" fill="none" stroke="#fff" stroke-opacity=".8"/>
       <circle r="4" fill="#5f6b7e" stroke="#343c4a"/>
       <circle r="2" fill="#cfd6e0"/>
     </g>`
  ),
  recycle: svg(
    `${grad('ic-bin', '#eaf4ff', '#9fbfe0')}
     ${RECYCLE_BODY}
     <rect x="13.5" y="4.5" width="5" height="3" rx="1" fill="#c9dcf2" stroke="#3f5f86"/>
     <rect x="5.5" y="6.5" width="21" height="4" rx="1.5" fill="#d7e6f7" stroke="#3f5f86"/>
     <path d="M7 7.5h18" stroke="#fff" stroke-opacity=".8"/>`
  ),
  recycleFull: svg(
    `<rect x="9.5" y="3.5" width="8" height="10" rx="1" fill="#fff" stroke="#7d8796" transform="rotate(-14 13.5 8.5)"/>
     <rect x="15.5" y="2.5" width="8" height="11" rx="1" fill="#ffe8a8" stroke="#9a7a10" transform="rotate(11 19.5 8)"/>
     <path d="M17.5 5.5h4M17.5 7.5h4" stroke="#c9a23a" transform="rotate(11 19.5 8)"/>
     ${RECYCLE_BODY}
     <rect x="5.5" y="9.5" width="21" height="3" rx="1.5" fill="#d7e6f7" stroke="#3f5f86"/>`
  ),
  defrag: svg(
    `<rect x="2.5" y="5.5" width="27" height="22" rx="2" fill="url(#ic-paper)" stroke="#55627a"/>
     ${[0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4].map((c) => {
       const bad = (r * 5 + c) % 7 === 3 || (r === 2 && c === 1);
       return `<rect x="${4 + c * 5}" y="${7 + r * 5}" width="4" height="4" fill="${bad ? '#e03131' : r < 2 ? '#3d6fd1' : '#9fb7e6'}"/>`;
     }).join('')).join('')}`
  ),
  // Firmware: a dark chip with gold legs and a flash bolt.
  firmware: svg(
    `<path d="M10 7V3M14 7V3M18 7V3M22 7V3M10 29v-4M14 29v-4M18 29v-4M22 29v-4" stroke="#c9a227" stroke-width="2"/>
     <rect x="5.5" y="6.5" width="21" height="19" rx="2" fill="url(#ic-dark)" stroke="${INK}"/>
     <path d="M7 8.5h18" stroke="#fff" stroke-opacity=".25"/>
     <circle cx="9" cy="22" r="1" fill="#7d8796"/>
     <path d="M18 9.5l-6 7.5h4l-2 5.5 6-7.5h-4z" fill="#ffb45c" stroke="#b8600f" stroke-width=".8" stroke-linejoin="round"/>`
  ),
  display: svg(
    `<rect x="3.5" y="4.5" width="25" height="18" rx="2" fill="url(#ic-dark)" stroke="${INK}"/>
     <rect x="6" y="7" width="20" height="13" fill="url(#ic-blue)"/>
     <path d="M6 7h11l-7 13H6z" fill="#fff" opacity=".22"/>
     ${stand(23)}`
  ),
  graphics: svg(
    `${grad('ic-wood', '#f8ecd6', '#e2c898')}
     <path d="M16 4a12 12 0 1 0 0 24c2 0 2.5-1.5 1.5-3s0-3.5 2-3.5H24a5 5 0 0 0 5-5C29 9.5 23 4 16 4z" fill="url(#ic-wood)" stroke="#8a6a3a"/>
     <circle cx="10" cy="14" r="2.3" fill="#e03131" stroke="#8a1515" stroke-width=".8"/><circle cx="14" cy="9" r="2.3" fill="#f59f00" stroke="#a36200" stroke-width=".8"/>
     <circle cx="20" cy="9" r="2.3" fill="#37b24d" stroke="#1b6a2c" stroke-width=".8"/><circle cx="24.3" cy="14" r="2.3" fill="#3d6fd1" stroke="${NAVY}" stroke-width=".8"/>
     <circle cx="11" cy="20.5" r="1.8" fill="#fff" stroke="#8a6a3a" stroke-width=".8"/>`
  ),
  sound: svg(
    `<path d="M4.5 12.5h5.5l7.5-6.5v20l-7.5-6.5H4.5z" fill="url(#ic-steel)" stroke="${STEEL}" stroke-linejoin="round"/>
     <path d="M10 13v6" stroke="${STEEL}" stroke-opacity=".5"/>
     <path d="M21 11.5a6 6 0 0 1 0 9M24.5 8a10.5 10.5 0 0 1 0 16" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="3.6" stroke-linecap="round"/>
     <path d="M21 11.5a6 6 0 0 1 0 9M24.5 8a10.5 10.5 0 0 1 0 16" fill="none" stroke="#2f5fc4" stroke-width="2" stroke-linecap="round"/>`
  ),
  gameplay: svg(
    `${grad('ic-pad', '#ffd59a', '#f08c2a')}
     <path d="M9 9.5h14a6.5 6.5 0 0 1 6.3 5l.9 5.2a3 3 0 0 1-5.4 2.2L22.5 19.5h-13l-2.3 2.4a3 3 0 0 1-5.4-2.2l.9-5.2a6.5 6.5 0 0 1 6.3-5z" fill="url(#ic-pad)" stroke="#9a4e0c" stroke-linejoin="round"/>
     <path d="M9 11h14" stroke="#fff" stroke-opacity=".55" stroke-linecap="round"/>
     <path d="M10 12v5M7.5 14.5h5" stroke="#5a2a00" stroke-width="2" stroke-linecap="round"/>
     <circle cx="20.5" cy="13.5" r="1.6" fill="#5a2a00"/><circle cx="24" cy="15.5" r="1.6" fill="#5a2a00"/>`
  ),
  account: svg(
    `${grad('ic-bust', '#c3d6f7', '#6f93d8')}
     <path d="M4.5 28.5a11.5 9.5 0 0 1 23 0z" fill="url(#ic-bust)" stroke="#2c4f8f" stroke-linejoin="round"/>
     <circle cx="16" cy="11.5" r="6" fill="url(#ic-bust)" stroke="#2c4f8f"/>
     <path d="M11.8 10a4.5 4.5 0 0 1 3.6-3" fill="none" stroke="#fff" stroke-opacity=".7" stroke-linecap="round"/>`
  ),
  achievements: svg(
    `<path d="M9.5 7H5.5a4 4 0 0 0 4.5 6M22.5 7h4a4 4 0 0 1-4.5 6" fill="none" stroke="${BRASS}" stroke-width="1.8"/>
     <rect x="14" y="16" width="4" height="6.5" fill="#c99a1c" stroke="${BRASS}"/>
     <path d="M9.5 4.5h13v6.5a6.5 6.5 0 0 1-13 0z" fill="url(#ic-gold)" stroke="${BRASS}" stroke-linejoin="round"/>
     <path d="M11.5 6.5v4.5a4.5 4.5 0 0 0 1.5 3.3" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.5" stroke-linecap="round"/>
     <rect x="10.5" y="22.5" width="11" height="5" rx="1" fill="#7a5416" stroke="#3d2a08"/>
     <path d="M12 24h8" stroke="#fff" stroke-opacity=".3"/>`
  ),
  chart: svg(
    `<rect x="3.5" y="3.5" width="25" height="20" rx="2" fill="url(#ic-dark)" stroke="${INK}"/>
     <path d="M4 10.5h24M4 16.5h24M10.5 4v19M16.5 4v19M22.5 4v19" stroke="#2b7a3a" stroke-opacity=".7"/>
     <path d="M5.5 19.5l4-3 4 1 4-6 4 2 4.5-7" fill="none" stroke="#ffcf3a" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>
     ${stand(24)}`
  ),
  // Lucky packet: a gold envelope carrying bits, with a soft halo.
  packet: svg(
    `${grad('ic-pkt', '#fff6b0', '#f0b400')}
     <circle cx="16" cy="16" r="13" fill="#ffe680" opacity=".35"/>
     <rect x="6.5" y="8.5" width="19" height="15" rx="2.5" fill="url(#ic-pkt)" stroke="${BRASS}"/>
     <path d="M7.3 9.8L16 16.5l8.7-6.7" fill="none" stroke="${BRASS}" stroke-width="1.3" stroke-linejoin="round"/>
     <g transform="translate(16 19.8) scale(.8) translate(-16 -19.2)">${bits(16, 16.5, '#5a3d00', 1.5).replace(/height="6"/, 'height="5"').replace(/v6\.4/, 'v5.4')}</g>`
  ),
  // Packet Sorter: one packet dropping toward three colored bins.
  update: svg(
    `<path d="M5.5 13.5 16 8.5l10.5 5v12L16 30.5 5.5 25.5z" fill="url(#ic-steel)" stroke="${STEEL}" stroke-linejoin="round"/>
     <path d="M5.5 13.5 16 18.5l10.5-5M16 18.5v12" fill="none" stroke="${STEEL}" stroke-linejoin="round"/>
     <path d="M16 1.5v10" stroke="#1f7a32" stroke-width="4.2" stroke-linecap="round"/>
     <path d="M16 1.5v10" stroke="#5fd47a" stroke-width="2.2" stroke-linecap="round"/>
     <path d="M11 8l5 5.5L21 8" fill="none" stroke="#1f7a32" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
     <path d="M11 8l5 5.5L21 8" fill="none" stroke="#5fd47a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`
  ),
  sorter: svg(
    `<rect x="12.5" y="2.5" width="7" height="6" rx="1" fill="url(#ic-pkt)" stroke="${BRASS}"/>
     <path d="M16 10.5v3.5M13.5 12l2.5 2.5 2.5-2.5" fill="none" stroke="${STEEL}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
     <path d="M3.5 17.5h7l-1 11h-5z" fill="#ff8787" stroke="#a11d1d" stroke-linejoin="round"/>
     <path d="M12.5 17.5h7l-1 11h-5z" fill="#69db7c" stroke="#1b6a2c" stroke-linejoin="round"/>
     <path d="M21.5 17.5h7l-1 11h-5z" fill="#91a7ff" stroke="${NAVY}" stroke-linejoin="round"/>
     <path d="M4.5 19.5h5M13.5 19.5h5M22.5 19.5h5" stroke="#fff" stroke-opacity=".6"/>`
  ),
  access: svg(
    `<circle cx="16" cy="16" r="12.5" fill="url(#ic-blue)" stroke="${NAVY}"/>
     <path d="M6.5 12a10.5 10.5 0 0 1 19 0q-9.5-3.5-19 0z" fill="#fff" opacity=".18"/>
     <circle cx="16" cy="9" r="2.5" fill="#fff"/>
     <path d="M9 13h14M16 13v6.5M16 19.5l-3.8 6M16 19.5l3.8 6" stroke="#fff" stroke-width="2.4" stroke-linecap="round" fill="none"/>`
  ),
  music: svg(
    `<circle cx="16" cy="16" r="12.5" fill="url(#ic-paper)" stroke="#5a6678"/>
     <circle cx="16" cy="16" r="9" fill="none" stroke="#9fb7e6" stroke-width="5" opacity=".45"/>
     <path d="M6 12.5a10.5 10.5 0 0 1 6.5-6" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
     <path d="M16.6 7.6v11.6a3.2 2.6 -20 1 1-1.9-2.4V7.6z" fill="#f08c2a" stroke="#9a4e0c" stroke-width=".8" stroke-linejoin="round"/>
     <path d="M16.6 7.6c.4 2.2 2.4 3.1 3.9 4.4 1.5 1.3 2 3.2 1.2 5.2-.3-2-1.6-3.2-3.4-4-.7-.3-1.2-.6-1.7-1z" fill="#f08c2a" stroke="#9a4e0c" stroke-width=".8" stroke-linejoin="round"/>`
  ),
  // Help and Controls: a blue manual with a yellow question badge.
  help: svg(
    `<path d="M6.5 4.5h16a2.5 2.5 0 0 1 2.5 2.5V24.5H9.5a2.5 2.5 0 0 0-3 2.5z" fill="url(#ic-blue)" stroke="#173f84" stroke-linejoin="round"/>
     <path d="M6.5 27a2.5 2.5 0 0 1 3-2.5H25.5v4H9a2 2 0 0 1-2.5-1.5z" fill="#f4f6fa" stroke="#173f84" stroke-linejoin="round"/>
     <path d="M10 26.5h14" stroke="#b8c4d8"/>
     <path d="M9.5 5v19" stroke="#173f84" stroke-opacity=".5"/>
     <circle cx="16.5" cy="14" r="6" fill="#ffd23a" stroke="#9a6a00"/>
     <path d="M14.3 12.4a2.3 2.3 0 1 1 3.3 2c-.8.4-1.1.8-1.1 1.6" fill="none" stroke="#5a3d00" stroke-width="1.7" stroke-linecap="round"/>
     <circle cx="16.5" cy="18.1" r="1" fill="#5a3d00"/>`
  ),
  info: svg(
    `<circle cx="16" cy="16" r="12.5" fill="url(#ic-blue)" stroke="#173f84"/>
     <path d="M6.5 12a10.5 10.5 0 0 1 19 0q-9.5-3.5-19 0z" fill="#fff" opacity=".2"/>
     <circle cx="16" cy="9.5" r="2" fill="#fff"/><path d="M13.5 13.5h4.5v9h2v2h-6.5v-2h2v-7h-2z" fill="#fff"/>`
  ),
  warn: svg(
    `${grad('ic-warn', '#ffe98a', '#f0b400')}
     <path d="M16 3.5l13.5 24.5H2.5z" fill="url(#ic-warn)" stroke="#8a6500" stroke-linejoin="round"/>
     <path d="M16 6.5l-10.5 19.5" stroke="#fff" stroke-opacity=".55" fill="none"/>
     <path d="M14.3 11.5h3.4l-.6 9h-2.2z" fill="#3a2c00"/><circle cx="16" cy="23.8" r="1.7" fill="#3a2c00"/>`
  ),
  lock: svg(
    `<path d="M11 15v-4a5 5 0 0 1 10 0v4" fill="none" stroke="#5f6b7e" stroke-width="3"/>
     <path d="M11 15v-4a5 5 0 0 1 10 0v4" fill="none" stroke="#c5ced9" stroke-width="1"/>
     <rect x="7.5" y="14.5" width="17" height="13" rx="2" fill="url(#ic-gold)" stroke="${BRASS}"/>
     <path d="M9 16.5h14" stroke="#fff" stroke-opacity=".6"/>
     <circle cx="16" cy="20" r="1.8" fill="#5a3d00"/><path d="M15.2 20.5h1.6l.5 3.5h-2.6z" fill="#5a3d00"/>`
  ),
  disk: svg(
    `<path d="M4.5 6.5a2 2 0 0 1 2-2h17l4 4v17a2 2 0 0 1-2 2h-19a2 2 0 0 1-2-2z" fill="url(#ic-floppy)" stroke="${NAVY}" stroke-linejoin="round"/>
     ${grad('ic-floppy', '#5f8fe6', '#2f5fc0')}
     <rect x="10" y="5" width="12" height="8" fill="#e3eaf5"/><rect x="17" y="6.5" width="3" height="5" fill="#2f5fc0"/>
     <rect x="8" y="17" width="16" height="10" fill="#fff"/><path d="M10 20.5h12M10 23.5h12" stroke="#b8c4d8"/>`
  ),
  user: svg(
    `${grad('ic-user', '#ffd59a', '#f08c2a')}
     <rect x="2" y="2" width="28" height="28" rx="5" fill="url(#ic-user)" stroke="#fff" stroke-width="1.5"/>
     <circle cx="16" cy="13" r="5" fill="#fff8ee"/><path d="M7 27a9 7.5 0 0 1 18 0z" fill="#fff8ee"/>`
  ),
  power: svg(
    `${grad('ic-power', '#ff9a7a', '#d6401a')}
     <rect x="3.5" y="3.5" width="25" height="25" rx="5" fill="url(#ic-power)" stroke="#8c2408"/>
     <rect x="4.5" y="4.5" width="23" height="23" rx="4" fill="none" stroke="#fff" stroke-opacity=".35"/>
     <path d="M11 11.5a7.5 7.5 0 1 0 10 0" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>
     <path d="M16 8v8" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>`
  ),
  logoff: svg(
    `${grad('ic-logoff', '#ffe08a', '#e8a400')}
     <rect x="3.5" y="3.5" width="25" height="25" rx="5" fill="url(#ic-logoff)" stroke="${BRASS}"/>
     <rect x="4.5" y="4.5" width="23" height="23" rx="4" fill="none" stroke="#fff" stroke-opacity=".45"/>
     <path d="M13 10h-3v12h3M15 16h9M20 12l4 4-4 4" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`
  ),
};

// Program Store icons: a glossy square tile per program, each with its own color
// and a white glyph that says what the program is. Order matches PROGRAMS in data.js.
// Each glyph takes w (the ink color) and c (the tile color, for cut-out details).
const S = (w, sw = 2) => `fill="none" stroke="${w}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"`;
const PROGRAM_ART = [
  // 0 Text Pad: lines of text
  ['#3d6fd1', (w) => `<path d="M10 11h12M10 16h12M10 21h7" ${S(w)}/>`],
  // 1 Screensaver: bouncing shapes
  ['#8b5cf6', (w) => `<circle cx="12" cy="12.5" r="3.5" fill="${w}"/><rect x="17" y="16" width="6" height="6" fill="${w}"/><path d="M9 23l3-5 3 5z" fill="${w}"/>`],
  // 2 Media Player: play
  ['#e8590c', (w) => `<path d="M12.5 10v12l10-6z" fill="${w}" stroke="${w}" stroke-width="1.5" stroke-linejoin="round"/>`],
  // 3 Web Crawler: globe
  ['#2f9e44', (w) => `<circle cx="16" cy="16" r="7" ${S(w)}/><path d="M9 16h14M16 9c-3.5 3.5-3.5 10.5 0 14M16 9c3.5 3.5 3.5 10.5 0 14" ${S(w, 1.5)}/>`],
  // 4 Compiler: code brackets
  ['#d6336c', (w) => `<path d="M12.5 11l-4.5 5 4.5 5M19.5 11l4.5 5-4.5 5" ${S(w, 2.2)}/><path d="M17.5 9.5l-3 13" ${S(w, 1.6)}/>`],
  // 5 Server Rack: three units with status lights
  ['#495057', (w, c) => `<rect x="9" y="9" width="14" height="4" rx="1" fill="${w}"/><rect x="9" y="14" width="14" height="4" rx="1" fill="${w}"/><rect x="9" y="19" width="14" height="4" rx="1" fill="${w}"/><path d="M11 11h2M11 16h2M11 21h2" stroke="${c}" stroke-width="1.6"/>`],
  // 6 Render Farm: the teapot
  ['#b5651d', (w) => `<path d="M10.5 14.5h11a6 5.5 0 0 1-2 8h-7a6 5.5 0 0 1-2-8z" fill="${w}"/><path d="M21 16.5l4-3.5" ${S(w, 2.2)}/><path d="M10.5 16a3 3 0 0 0 0 5" ${S(w, 1.6)} transform="translate(-1.5 0)"/><path d="M12.5 12.5h7" ${S(w, 1.6)}/><circle cx="16" cy="10.3" r="1.3" fill="${w}"/>`],
  // 7 Quantum Drive: an atom
  ['#6741d9', (w) => `<circle cx="16" cy="16" r="2.5" fill="${w}"/><ellipse cx="16" cy="16" rx="8.5" ry="3.5" ${S(w, 1.5)} transform="rotate(-45 16 16)"/><ellipse cx="16" cy="16" rx="8.5" ry="3.5" ${S(w, 1.5)} transform="rotate(45 16 16)"/>`],
  // 8 Cloud Sync: a cloud with an up arrow
  ['#2f8fdd', (w, c) => `<path d="M11 22.5a4.5 4.5 0 0 1-.4-9 6 6 0 0 1 11.6 1.3A3.9 3.9 0 0 1 21.5 22.5z" fill="${w}"/><path d="M16 21v-5.5M13.5 17.5l2.5-2.5 2.5 2.5" ${S(c, 1.8)}/>`],
  // 9 Neural Net: linked nodes
  ['#c2339b', (w) => `<path d="M10 11l12 10M10 21l12-10M10 11v10M22 11v10" ${S(w, 1.3)}/><circle cx="10" cy="11" r="2.2" fill="${w}"/><circle cx="10" cy="21" r="2.2" fill="${w}"/><circle cx="22" cy="11" r="2.2" fill="${w}"/><circle cx="22" cy="21" r="2.2" fill="${w}"/><circle cx="16" cy="16" r="2.6" fill="${w}"/>`],
  // 10 Data Lake: waves
  ['#0f8f9e', (w) => `<path d="M8 11q2-2.5 4 0t4 0 4 0 4 0M8 16q2-2.5 4 0t4 0 4 0 4 0M8 21q2-2.5 4 0t4 0 4 0 4 0" ${S(w)}/>`],
  // 11 Fractal Engine: a triangle made of triangles
  ['#5c940d', (w, c) => `<path d="M16 8.5l8 14H8z" fill="${w}" stroke="${w}" stroke-width="1.5" stroke-linejoin="round"/><path d="M12.3 16h7.4L16 22z" fill="${c}"/>`],
  // 12 Hologram Server: a projector beam with a floating shape
  ['#1098ad', (w) => `<path d="M11 23.5h10" ${S(w, 2.4)}/><path d="M13 22l-4-8h14l-4 8z" fill="${w}" opacity=".4"/><path d="M16 7.5l4.5 4.5-4.5 4.5-4.5-4.5z" fill="${w}"/>`],
  // 13 Satellite Uplink: a dish sending a signal
  ['#4263a8', (w) => `<path d="M9 13a7.07 7.07 0 0 0 10 10z" fill="${w}" stroke="${w}" stroke-linejoin="round"/><path d="M14 18l3.5-3.5" ${S(w, 1.6)}/><circle cx="18" cy="14" r="1.6" fill="${w}"/><path d="M18.5 10a3.5 3.5 0 0 1 3.5 3.5M18.5 7a6.5 6.5 0 0 1 6.5 6.5" ${S(w, 1.6)}/>`],
  // 14 Fusion Core: two bytes merging into one
  ['#f03e3e', (w) => `<circle cx="12.5" cy="16" r="5.5" ${S(w, 1.8)}/><circle cx="19.5" cy="16" r="5.5" ${S(w, 1.8)}/><path d="M16 11.76a5.5 5.5 0 0 1 0 8.48a5.5 5.5 0 0 1 0-8.48z" fill="${w}"/>`],
  // 15 Swarm Bots: a tiny robot
  ['#2b8a6e', (w, c) => `<g transform="translate(0 .75)"><path d="M16 12V9" ${S(w, 1.6)}/><circle cx="16" cy="8.5" r="1.5" fill="${w}"/><rect x="9.5" y="12" width="13" height="10.5" rx="2.5" fill="${w}"/><path d="M8 16v3M24 16v3" ${S(w, 1.6)}/><circle cx="13.3" cy="16.5" r="1.5" fill="${c}"/><circle cx="18.7" cy="16.5" r="1.5" fill="${c}"/><path d="M13.5 20h5" stroke="${c}" stroke-width="1.2" stroke-linecap="round"/></g>`],
  // 16 Dyson Array: a star ringed by panels
  ['#d97706', (w) => `<circle cx="16" cy="16" r="3.5" fill="${w}"/><circle cx="16" cy="16" r="7.5" fill="none" stroke="${w}" stroke-width="2.6" stroke-dasharray="3.89 2" transform="rotate(-22 16 16)"/>`],
  // 17 Wormhole Router: a funnel
  ['#862e9c', (w) => `<ellipse cx="16" cy="10.5" rx="8" ry="3" ${S(w, 1.8)}/><path d="M11 15.5a5 2 0 0 0 10 0M13.5 19.5a2.5 1.3 0 0 0 5 0" ${S(w, 1.8)}/><circle cx="16" cy="23.5" r="1.3" fill="${w}"/>`],
  // 18 Star Forge: an anvil and a spark
  ['#9c3d1b', (w) => `<g transform="translate(0 .75)"><path d="M8.5 15h15v2.5c-3 0-4.5 1-5 3h2.5v3h-10v-3H13.5c-.5-2-2-3-5-3z" fill="${w}"/><path d="M16 6.5l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z" fill="${w}"/></g>`],
  // 19 Dream Compiler: a moon and a z
  ['#364fc7', (w) => `<g transform="translate(-.7 0)"><path d="M15.5 9a7.5 7.5 0 1 0 8 10.5A6.5 6.5 0 0 1 15.5 9z" fill="${w}" stroke="${w}" stroke-linejoin="round"/><path d="M19.5 8.5h4.5l-4.5 5h4.5" ${S(w, 1.6)}/></g>`],
  // 20 Galaxy Cluster: a group of stars
  ['#1f3a7a', (w) => `<g transform="translate(-.5 -.3)"><path d="${burst(13, 13, 5.5, 1.7, 4)}" fill="${w}"/><path d="${burst(21.5, 19.5, 4, 1.3, 4)}" fill="${w}"/><path d="${burst(12, 22.5, 2.6, .9, 4)}" fill="${w}"/><circle cx="21.5" cy="10" r="1.1" fill="${w}"/></g>`],
  // 21 Entropy Reverser: an hourglass
  ['#9a7b1c', (w, c) => `<path d="M11.5 9.5c0 4 3 5 3 6.5s-3 2.5-3 6.5h9c0-4-3-5-3-6.5s3-2.5 3-6.5z" fill="${w}"/><path d="M10 8.5h12M10 23.5h12" ${S(w)}/><path d="M13.8 11.5h4.4l-2.2 3z" fill="${c}"/>`],
  // 22 Multiverse Mirror: a shape and its reflection
  ['#ae3ec9', (w) => `<path d="M13.5 10v12h-6z" fill="${w}" stroke="${w}" stroke-linejoin="round"/><path d="M18.5 10v12h6z" ${S(w, 1.5)}/><path d="M16 8.25v15.5" ${S(w, 1.4)} stroke-dasharray="2 2.5"/>`],
  // 23 Reality Kernel: a core inside a shell
  ['#2b3445', (w) => `<path d="M16 8l7 4v8l-7 4-7-4v-8z" ${S(w)}/><path d="M16 12.5l3 1.75v3.5L16 19.5l-3-1.75v-3.5z" fill="${w}"/>`],
  // 24 Infinite Loop: infinity
  ['#0ca678', (w) => `<path d="M16 16c-2-3-3.5-4-5.5-4a4 4 0 0 0 0 8c2 0 3.5-1 5.5-4s3.5-4 5.5-4a4 4 0 0 1 0 8c-2 0-3.5-1-5.5-4z" ${S(w, 2.4)}/>`],
  // 25 The Big Byte: a burst
  ['#d99a00', (w, c) => `<path d="${burst(16, 16, 9, 4.8, 8)}" fill="${w}" stroke="${w}" stroke-linejoin="round"/><circle cx="16" cy="16" r="2" fill="${c}"/>`],
];

// A star burst path with n points.
function burst(cx, cy, r1, r2, n) {
  const pts = [];
  for (let k = 0; k < n * 2; k++) {
    const r = k % 2 ? r2 : r1;
    const a = (Math.PI * k) / n - Math.PI / 2;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join('L')}z`;
}

// Mix a #rrggbb color toward black. f = 1 keeps it, 0 is black.
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (s) => Math.round(((n >> s) & 255) * f).toString(16).padStart(2, '0');
  return `#${ch(16)}${ch(8)}${ch(0)}`;
}

export function programIcon(i) {
  const n = PROGRAM_ART.length;
  const [color, glyph] = PROGRAM_ART[((Math.trunc(Number(i)) || 0) % n + n) % n];
  const dark = shade(color, 0.55);
  return svg(
    `<rect x="3.5" y="3.5" width="25" height="25" rx="5" fill="${color}" stroke="${dark}"/>
     <rect x="4" y="4" width="24" height="24" rx="4.5" fill="url(#ic-tile)"/>
     <rect x="4.5" y="4.5" width="23" height="23" rx="4" fill="none" stroke="#fff" stroke-opacity=".3"/>
     <g transform="translate(0 1)" opacity=".35">${glyph(dark, 'none')}</g>${glyph('#fff', color)}`
  );
}

export function installIconDefs(extraDefs = '') {
  const holder = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  holder.setAttribute('width', '0');
  holder.setAttribute('height', '0');
  holder.setAttribute('aria-hidden', 'true');
  holder.style.position = 'absolute';
  holder.innerHTML = `<defs>${GRADIENTS.join('')}${extraDefs}</defs>`;
  document.body.prepend(holder);
}

// Achievement badge: a ribbon medal in the category color. Locked badges are gray.
const BADGE_COLORS = {
  bytes: ['#4d8df0', '#1f5fd0'], rate: ['#2fb847', '#1b7a2c'], clicks: ['#f08c2a', '#b8600f'],
  programs: ['#8b5cf6', '#5b2fc2'], upgrades: ['#d6336c', '#9c1f4a'], prestige: ['#e0a316', '#8a6200'],
  apps: ['#15aabf', '#0b7285'], secret: ['#495057', '#212529'],
};

// One white mark per category, so the badges do not rely on color alone.
// Drawn for a medal centered at 16,19.
const BS = 'fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
const BADGE_MARKS = {
  // bytes: the bits 1 and 0
  bytes: `<g transform="translate(16 19) scale(.8) translate(-16 -19)"><path d="M11.5 17l1.5-1.5v7" ${BS}/><rect x="16" y="15.5" width="4.5" height="7" rx="2.25" ${BS}/></g>`,
  // rate: a rising line
  rate: `<g transform="translate(-.6 0)"><path d="M11 22.5l3.5-3.5 2.5 2 4-5" ${BS}/><path d="M18 15.5h3.5V19" ${BS}/></g>`,
  // clicks: a pointer
  clicks: '<path d="M13 12.9v10.5l2.8-2.4 1.7 3.6 1.9-.9-1.7-3.6h3.6z" fill="#fff" stroke="#fff" stroke-width=".6" stroke-linejoin="round"/>',
  // programs: a window
  programs: '<path d="M11 14.5h10v9H11z" fill="none" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/><path d="M11 14.5h10v3H11z" fill="#fff"/>',
  // upgrades: double chevron up
  upgrades: `<path d="M11.5 19l4.5-4.5 4.5 4.5M11.5 23.5l4.5-4.5 4.5 4.5" ${BS}/>`,
  // prestige: a crown
  prestige: '<path d="M10.5 23.5v-8l3 3 2.5-4.5 2.5 4.5 3-3v8z" fill="#fff" stroke="#fff" stroke-linejoin="round"/>',
  // apps: a grid of launcher dots
  apps: `${[0, 1, 2].map((r) => [0, 1, 2].map((c) => `<rect x="${11 + c * 3.5}" y="${14 + r * 3.5}" width="2.6" height="2.6" rx=".5" fill="#fff"/>`).join('')).join('')}`,
  // secret: a keyhole
  secret: '<circle cx="16" cy="17" r="3" fill="#fff"/><path d="M14.8 18h2.4l1.3 6h-5z" fill="#fff"/>',
};
const BADGE_HIDDEN = `<path d="M13.3 16.5a2.7 2.7 0 1 1 4 2.4c-1 .5-1.3 1-1.3 2" ${BS}/><circle cx="16" cy="24" r="1.3" fill="#fff"/>`;

// The bdg-* classes let the color vision options in a11y.css swap the category colors.
// The fill attributes stay as the default look.
export function badgeIcon(cat, unlocked, hidden) {
  const key = BADGE_COLORS[cat] ? cat : 'bytes';
  const [a, b] = unlocked ? BADGE_COLORS[key] : ['#c9ccd1', '#8a8f98'];
  const tag = unlocked ? ` bdg-${key}` : ' bdg-locked';
  const mark = !unlocked && hidden ? BADGE_HIDDEN : BADGE_MARKS[key];
  return svg(
    `<path class="bdg-b${tag}" d="M8 1.5h6l4 10h-6zM24 1.5h-6l-4 10h6z" fill="${b}"/>
     <path d="M11 1.5l4 10M21 1.5l-4 10" stroke="#fff" stroke-opacity=".4" stroke-width="1.5" fill="none"/>
     <circle class="bdg-a${tag}" cx="16" cy="19" r="10" fill="${a}" stroke="${b}" stroke-width="2"/>
     <path d="M8 17.5a8.2 8.2 0 0 1 16 0q-8-3.5-16 0z" fill="#fff" opacity=".2"/>
     <circle cx="16" cy="19" r="8" fill="none" stroke="#fff" stroke-opacity=".4"/>${mark}`
  );
}
