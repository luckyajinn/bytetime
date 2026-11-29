// All icons are original SVG drawn for ByteTime.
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

export const ICONS = {
  // ByteTime OS logo: an apricot with a clock hand, the Apricot release mark.
  logo: svg(
    `<circle cx="16" cy="17" r="12" fill="url(#lg)" stroke="#8a420e" stroke-width="1"/>
     <path d="M16 5 q4 -4 8 -2 q-3 4 -8 2z" fill="#5fae3c" stroke="#2f6d1c" stroke-width="0.8"/>
     <path d="M16 17 V10 M16 17 L21 20" stroke="#fff8ee" stroke-width="2.2" stroke-linecap="round"/>
     <circle cx="16" cy="17" r="1.6" fill="#fff8ee"/>`
  ),
  processor: svg(
    `${grad('pg', '#9fd0ff', '#2f6fd6')}
     <rect x="7" y="7" width="18" height="18" rx="2" fill="url(#pg)" stroke="#1c3f86"/>
     <rect x="11" y="11" width="10" height="10" rx="1" fill="#e8f3ff" stroke="#1c3f86"/>
     <text x="16" y="19" font-size="7" text-anchor="middle" font-family="sans-serif" font-weight="700" fill="#1c3f86">01</text>
     <g stroke="#7d8796" stroke-width="1.6">
       <path d="M11 7V3M16 7V3M21 7V3M11 29v-4M16 29v-4M21 29v-4M7 11H3M7 16H3M7 21H3M29 11h-4M29 16h-4M29 21h-4"/>
     </g>`
  ),
  store: svg(
    `${grad('sg', '#ffe6a8', '#f0a630')}
     <path d="M6 11h20l-2 16H8z" fill="url(#sg)" stroke="#9a5d10"/>
     <path d="M11 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="#9a5d10" stroke-width="2"/>
     <rect x="12" y="15" width="8" height="8" rx="1" fill="#3d6fd1" stroke="#1c3f86"/>
     <rect x="14" y="15" width="4" height="3" fill="#dfe8f6"/>`
  ),
  control: svg(
    `${grad('cg', '#e9eef5', '#aab6c8')}
     <rect x="4" y="5" width="24" height="22" rx="3" fill="url(#cg)" stroke="#5a6678"/>
     <g stroke="#5a6678" stroke-width="2"><path d="M10 9v14M16 9v14M22 9v14"/></g>
     <rect x="7" y="17" width="6" height="4" rx="1" fill="#2f9e44" stroke="#1b6a2c"/>
     <rect x="13" y="11" width="6" height="4" rx="1" fill="#e8590c" stroke="#9c3a06"/>
     <rect x="19" y="14" width="6" height="4" rx="1" fill="#3d6fd1" stroke="#1c3f86"/>`
  ),
  mail: svg(
    `${grad('mg', '#ffffff', '#d7dfeb')}
     <rect x="4" y="8" width="24" height="17" rx="2" fill="url(#mg)" stroke="#55627a"/>
     <path d="M4.5 9l11.5 9 11.5-9" fill="none" stroke="#55627a" stroke-width="1.5"/>
     <circle cx="25" cy="9" r="4" fill="#f59b3a" stroke="#a3540f"/>`
  ),
  taskmgr: svg(
    `${grad('tg', '#3a4252', '#1c212b')}
     <rect x="4" y="5" width="24" height="18" rx="2" fill="url(#tg)" stroke="#11151c"/>
     <path d="M7 19l4-5 3 3 4-7 3 4 4-5" fill="none" stroke="#5be36b" stroke-width="1.8"/>
     <rect x="12" y="24" width="8" height="2" fill="#7d8796"/><rect x="9" y="26" width="14" height="2" rx="1" fill="#a7b0bd"/>`
  ),
  settings: svg(
    `<g transform="translate(16 16)">
       <g fill="#8b96a8" stroke="#4a5466">
         ${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<rect x="-2.5" y="-13" width="5" height="6" rx="1" transform="rotate(${a})"/>`).join('')}
       </g>
       <circle r="9" fill="#b9c2d0" stroke="#4a5466"/>
       <circle r="4" fill="#eef2f7" stroke="#4a5466"/>
     </g>`
  ),
  recycle: svg(
    `${grad('rg', '#e6f2ff', '#9fbfe0')}
     <path d="M8 10h16l-1.6 17a2 2 0 0 1-2 1.8H11.6a2 2 0 0 1-2-1.8z" fill="url(#rg)" stroke="#3f5f86"/>
     <rect x="6" y="7" width="20" height="3.5" rx="1.2" fill="#c9dcf2" stroke="#3f5f86"/>
     <g fill="none" stroke="#2f9e44" stroke-width="1.8" stroke-linecap="round"><path d="M13 17l3-3 3 3M16 14v8M12.5 22.5h7"/></g>`
  ),
  recycleFull: svg(
    `<path d="M8 10h16l-1.6 17a2 2 0 0 1-2 1.8H11.6a2 2 0 0 1-2-1.8z" fill="url(#rg)" stroke="#3f5f86"/>
     <rect x="10" y="3" width="8" height="9" rx="1" fill="#fff" stroke="#7d8796" transform="rotate(-12 14 7)"/>
     <rect x="15" y="2" width="8" height="10" rx="1" fill="#ffe8a8" stroke="#9a7a10" transform="rotate(10 19 7)"/>
     <rect x="6" y="9" width="20" height="3.5" rx="1.2" fill="#c9dcf2" stroke="#3f5f86"/>
     <g fill="none" stroke="#2f9e44" stroke-width="1.8" stroke-linecap="round"><path d="M13 19l3-3 3 3M16 16v8"/></g>`
  ),
  defrag: svg(
    `<rect x="3" y="5" width="26" height="22" rx="2" fill="#f4f6fa" stroke="#55627a"/>
     ${[0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4].map((c) => {
       const bad = (r * 5 + c) % 7 === 3 || (r === 2 && c === 1);
       return `<rect x="${5.5 + c * 4.6}" y="${7.5 + r * 4.6}" width="3.8" height="3.8" fill="${bad ? '#e03131' : r < 2 ? '#3d6fd1' : '#9fb7e6'}"/>`;
     }).join('')).join('')}`
  ),
  firmware: svg(
    `${grad('fg', '#4a5568', '#1f2633')}
     <rect x="5" y="6" width="22" height="20" rx="2" fill="url(#fg)" stroke="#0f141c"/>
     <g stroke="#c9a227" stroke-width="1.6"><path d="M9 6V2M14 6V2M19 6V2M24 6V2M9 30v-4M14 30v-4M19 30v-4M24 30v-4"/></g>
     <circle cx="16" cy="16" r="5.5" fill="none" stroke="#ffb45c" stroke-width="2"/>
     <path d="M16 10.5v3M16 18.5v3M10.5 16h3M18.5 16h3" stroke="#ffb45c" stroke-width="2"/>`
  ),
  display: svg(
    `${grad('dg', '#8fc3ff', '#2463c9')}
     <rect x="3" y="5" width="26" height="17" rx="2" fill="#2c3443" stroke="#11151c"/>
     <rect x="5" y="7" width="22" height="13" fill="url(#dg)"/>
     <rect x="13" y="22" width="6" height="3" fill="#7d8796"/><rect x="9" y="25" width="14" height="2.5" rx="1" fill="#a7b0bd"/>`
  ),
  graphics: svg(
    `<path d="M16 4a12 12 0 1 0 0 24c2 0 2.5-1.5 1.5-3s0-3.5 2-3.5H24a5 5 0 0 0 5-5C29 9.5 23 4 16 4z" fill="#f3e3c8" stroke="#8a6a3a"/>
     <circle cx="10" cy="14" r="2.3" fill="#e03131"/><circle cx="14" cy="9" r="2.3" fill="#f59f00"/>
     <circle cx="20" cy="9" r="2.3" fill="#2f9e44"/><circle cx="24" cy="14" r="2.3" fill="#3d6fd1"/>`
  ),
  sound: svg(
    `<path d="M5 12h5l7-6v20l-7-6H5z" fill="#c9d3e2" stroke="#4a5466" stroke-linejoin="round"/>
     <path d="M21 11a6 6 0 0 1 0 10M24 8a10 10 0 0 1 0 16" fill="none" stroke="#3d6fd1" stroke-width="2" stroke-linecap="round"/>`
  ),
  gameplay: svg(
    `${grad('gp', '#ffd59a', '#f08c2a')}
     <rect x="3" y="10" width="26" height="14" rx="7" fill="url(#gp)" stroke="#9a4e0c"/>
     <path d="M10 14v6M7 17h6" stroke="#5a2a00" stroke-width="2.2" stroke-linecap="round"/>
     <circle cx="21" cy="15.5" r="1.8" fill="#5a2a00"/><circle cx="24.5" cy="18.5" r="1.8" fill="#5a2a00"/>`
  ),
  account: svg(
    `<circle cx="16" cy="12" r="6" fill="#9fb7e6" stroke="#2c4f8f"/><path d="M5 28a11 9 0 0 1 22 0z" fill="#9fb7e6" stroke="#2c4f8f"/>`
  ),
  achievements: svg(
    `${grad('ag', '#ffe9a8', '#e0a316')}
     <path d="M9 5h14v6a7 7 0 0 1-14 0z" fill="url(#ag)" stroke="#8a6200"/>
     <path d="M9 7H5a4 4 0 0 0 4 6M23 7h4a4 4 0 0 1-4 6" fill="none" stroke="#8a6200" stroke-width="1.6"/>
     <rect x="14" y="17" width="4" height="5" fill="#c99a1c" stroke="#8a6200"/>
     <rect x="10" y="22" width="12" height="5" rx="1" fill="#6b4a12" stroke="#3d2a08"/>
     <path d="M13 8l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3" fill="#fff6d0" opacity=".8"/>`
  ),
  perfmon: svg(
    `${grad('pm', '#2b3342', '#141922')}
     <rect x="3" y="4" width="26" height="20" rx="2" fill="url(#pm)" stroke="#0b0e13"/>
     <path d="M3 10h26M3 16h26M10 4v20M17 4v20M24 4v20" stroke="#1f6b2c" stroke-width=".6"/>
     <path d="M5 20l4-3 4 1 4-6 4 2 4-7 3 1" fill="none" stroke="#ffcf3a" stroke-width="1.8" stroke-linejoin="round"/>
     <rect x="12" y="25" width="8" height="2" fill="#7d8796"/><rect x="9" y="27" width="14" height="2" rx="1" fill="#a7b0bd"/>`
  ),
  packet: svg(
    `${grad('pk', '#fff6b0', '#f0b400')}
     <circle cx="16" cy="16" r="13" fill="#ffe680" opacity=".35"/>
     <rect x="7" y="9" width="18" height="14" rx="3" fill="url(#pk)" stroke="#8a6200"/>
     <path d="M7.5 10l8.5 7 8.5-7" fill="none" stroke="#8a6200" stroke-width="1.4"/>
     <text x="16" y="21.5" font-size="6" text-anchor="middle" font-family="sans-serif" font-weight="700" fill="#5a3d00">01</text>`
  ),
  sorter: svg(
    `<rect x="3" y="5" width="26" height="7" rx="2" fill="#5a6678" stroke="#2c3443"/>
     <circle cx="7" cy="8.5" r="1.4" fill="#2c3443"/><circle cx="25" cy="8.5" r="1.4" fill="#2c3443"/>
     <rect x="9" y="3" width="5" height="4.5" rx="1" fill="#e03131" stroke="#8a1515"/>
     <rect x="17" y="3" width="5" height="4.5" rx="1" fill="#2f9e44" stroke="#1b6a2c"/>
     <path d="M4 16h7l-1 12H5zM12.5 16h7l-1 12h-5zM21 16h7l-1 12h-5z" stroke="#2c3443"/>
     <path d="M4 16h7l-1 12H5z" fill="#ff8a8a"/><path d="M12.5 16h7l-1 12h-5z" fill="#8ce99a"/><path d="M21 16h7l-1 12h-5z" fill="#91a7ff"/>`
  ),
  access: svg(
    `<circle cx="16" cy="16" r="13" fill="#3d6fd1" stroke="#1c3f86"/>
     <circle cx="16" cy="9" r="2.6" fill="#fff"/>
     <path d="M8.5 12.5h15M16 12.5v6.5M16 19l-4 6.5M16 19l4 6.5" stroke="#fff" stroke-width="2.4" stroke-linecap="round" fill="none"/>`
  ),
  music: svg(
    `<circle cx="16" cy="16" r="13" fill="#dfe6f2" stroke="#5a6678"/>
     <circle cx="16" cy="16" r="13" fill="none" stroke="#9fb7e6" stroke-width="3" opacity=".5"/>
     <circle cx="16" cy="16" r="3.5" fill="#fff" stroke="#5a6678"/>
     <path d="M19 6v12.5a3 3 0 1 1-2-2.8V8.5l7-2v3.2z" fill="#f08c2a" stroke="#9a4e0c" stroke-width=".8"/>`
  ),
  // Help and Controls: a blue manual with a yellow question badge.
  help: svg(
    `${grad('hb', '#8fbcff', '#2a5fc4')}
     <path d="M7 4h15.5a2.5 2.5 0 0 1 2.5 2.5V24H9.5A2.5 2.5 0 0 0 7 26.5z" fill="url(#hb)" stroke="#173f84"/>
     <path d="M7 26.5A2.5 2.5 0 0 1 9.5 24H25v4H9.5A1.5 1.5 0 0 1 7 26.5z" fill="#f4f6fa" stroke="#173f84"/>
     <path d="M10 25.6h13" stroke="#b8c4d8" stroke-width=".8"/>
     <path d="M10 4v20" stroke="#173f84" stroke-width=".8" opacity=".55"/>
     <circle cx="17.5" cy="13.5" r="6" fill="#ffd23a" stroke="#9a6a00"/>
     <path d="M15.3 11.9a2.3 2.3 0 1 1 3.3 2c-.8.4-1.1.8-1.1 1.6" fill="none" stroke="#5a3d00" stroke-width="1.7" stroke-linecap="round"/>
     <circle cx="17.5" cy="17.6" r="1" fill="#5a3d00"/>`
  ),
  info: svg(
    `${grad('ig', '#8fc3ff', '#2463c9')}
     <circle cx="16" cy="16" r="13" fill="url(#ig)" stroke="#173f84"/>
     <circle cx="16" cy="9.5" r="2" fill="#fff"/><rect x="14" y="13" width="4" height="11" rx="1.5" fill="#fff"/>`
  ),
  warn: svg(
    `${grad('wg', '#ffe27a', '#f0b400')}
     <path d="M16 3l14 25H2z" fill="url(#wg)" stroke="#8a6500" stroke-linejoin="round"/>
     <rect x="14.5" y="11" width="3" height="10" rx="1.2" fill="#3a2c00"/><circle cx="16" cy="24.5" r="1.7" fill="#3a2c00"/>`
  ),
  lock: svg(
    `<rect x="8" y="14" width="16" height="13" rx="2" fill="#c9a227" stroke="#7a6010"/>
     <path d="M11 14v-3a5 5 0 0 1 10 0v3" fill="none" stroke="#7a6010" stroke-width="2.4"/>`
  ),
  disk: svg(
    `<rect x="5" y="5" width="22" height="22" rx="2" fill="#3d6fd1" stroke="#1c3f86"/>
     <rect x="10" y="5" width="12" height="8" fill="#dfe8f6"/><rect x="18" y="6" width="2.5" height="6" fill="#3d6fd1"/>
     <rect x="9" y="17" width="14" height="10" fill="#fff"/>`
  ),
  user: svg(
    `${grad('ug', '#ffd59a', '#f08c2a')}
     <rect x="2" y="2" width="28" height="28" rx="5" fill="url(#ug)" stroke="#fff" stroke-width="1.5"/>
     <circle cx="16" cy="13" r="5" fill="#fff8ee"/><path d="M7 27a9 7 0 0 1 18 0z" fill="#fff8ee"/>`
  ),
  power: svg(
    `${grad('pw', '#ff9a7a', '#d6401a')}
     <rect x="3" y="3" width="26" height="26" rx="5" fill="url(#pw)" stroke="#8c2408"/>
     <path d="M11 11a7.5 7.5 0 1 0 10 0" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>
     <path d="M16 8v8" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>`
  ),
  logoff: svg(
    `${grad('lo', '#ffe08a', '#e8a400')}
     <rect x="3" y="3" width="26" height="26" rx="5" fill="url(#lo)" stroke="#8a6200"/>
     <path d="M13 10h-3v12h3M15 16h9M20 12l4 4-4 4" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`
  ),
};

// Small program icons for the Program Store, one color each.
const PROGRAM_COLORS = ['#3d6fd1', '#8b5cf6', '#e8590c', '#2f9e44', '#d6336c', '#495057'];
const PROGRAM_GLYPHS = [
  '<path d="M10 11h12M10 15h12M10 19h8" stroke="#fff" stroke-width="2"/>',
  '<circle cx="12" cy="13" r="3" fill="#fff"/><rect x="17" y="16" width="5" height="5" fill="#fff"/>',
  '<path d="M13 10v12l9-6z" fill="#fff"/>',
  '<circle cx="16" cy="16" r="6" fill="none" stroke="#fff" stroke-width="2"/><path d="M10 16h12M16 10c-3 3-3 9 0 12M16 10c3 3 3 9 0 12" stroke="#fff" stroke-width="1.4" fill="none"/>',
  '<path d="M13 11l-4 5 4 5M19 11l4 5-4 5" stroke="#fff" stroke-width="2.2" fill="none"/>',
  '<rect x="9" y="9" width="14" height="4" fill="#fff"/><rect x="9" y="14" width="14" height="4" fill="#fff"/><rect x="9" y="19" width="14" height="4" fill="#fff"/>',
];

// Glyphs for the later programs (Render Farm onward), reused with new colors.
const EXTRA_GLYPHS = [
  '<path d="M16 9l7 4v6l-7 4-7-4v-6z" fill="none" stroke="#fff" stroke-width="2"/><circle cx="16" cy="16" r="2" fill="#fff"/>',
  '<circle cx="16" cy="16" r="3" fill="#fff"/><ellipse cx="16" cy="16" rx="8" ry="3.5" fill="none" stroke="#fff" stroke-width="1.6"/><ellipse cx="16" cy="16" rx="3.5" ry="8" fill="none" stroke="#fff" stroke-width="1.6"/>',
  '<path d="M9 20c3-8 11-8 14 0" fill="none" stroke="#fff" stroke-width="2"/><path d="M12 12a4 4 0 0 1 8 0" fill="none" stroke="#fff" stroke-width="2"/>',
  '<circle cx="11" cy="12" r="2.2" fill="#fff"/><circle cx="21" cy="12" r="2.2" fill="#fff"/><circle cx="16" cy="21" r="2.2" fill="#fff"/><path d="M11 12l10 0-5 9z" fill="none" stroke="#fff" stroke-width="1.4"/>',
  '<path d="M16 8l2.2 5.5 5.8.4-4.5 3.7 1.5 5.6-5-3.1-5 3.1 1.5-5.6-4.5-3.7 5.8-.4z" fill="#fff"/>',
  '<path d="M10 16a6 6 0 1 1 6 6" fill="none" stroke="#fff" stroke-width="2.2"/><path d="M16 22l-3-2.5 3-2.5" fill="none" stroke="#fff" stroke-width="2"/>',
];

export function programIcon(i) {
  const color = i < PROGRAM_COLORS.length ? PROGRAM_COLORS[i] : `hsl(${(i * 47) % 360} 58% 46%)`;
  const glyph = i < PROGRAM_GLYPHS.length ? PROGRAM_GLYPHS[i] : EXTRA_GLYPHS[(i - PROGRAM_GLYPHS.length) % EXTRA_GLYPHS.length];
  return svg(
    `<rect x="4" y="4" width="24" height="24" rx="5" fill="${color}" stroke="rgba(0,0,0,.35)"/>
     <rect x="5" y="5" width="22" height="9" rx="4" fill="rgba(255,255,255,.22)"/>${glyph}`
  );
}

GRADIENTS.push('<radialGradient id="lg" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#ffd59a"/><stop offset="0.6" stop-color="#f59b3a"/><stop offset="1" stop-color="#c8641a"/></radialGradient>');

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

// The bdg-* classes let the color vision options in a11y.css swap the category colors.
// The fill attributes stay as the default look.
export function badgeIcon(cat, unlocked, hidden) {
  const key = BADGE_COLORS[cat] ? cat : 'bytes';
  const [a, b] = unlocked ? BADGE_COLORS[key] : ['#c9ccd1', '#8a8f98'];
  const tag = unlocked ? ` bdg-${key}` : ' bdg-locked';
  const mark = !unlocked && hidden
    ? '<text x="16" y="20.5" font-size="10" text-anchor="middle" font-family="sans-serif" font-weight="700" fill="#fff">?</text>'
    : '<path d="M16 10.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z" fill="#fff" opacity=".95"/>';
  return svg(
    `<path class="bdg-b${tag}" d="M10 2h5l-2 9h-5zM17 2h5l2 9h-5z" fill="${b}" opacity=".85"/>
     <circle class="bdg-a${tag}" cx="16" cy="18" r="10" fill="${a}" stroke="${b}" stroke-width="2"/>
     <circle cx="16" cy="18" r="7" fill="none" stroke="rgba(255,255,255,.45)"/>${mark}`
  );
}
