// Wallpapers are drawn in code. One per OS version; batch 1 ships Apricot.
// Apricot: a warm morning sky over layered rolling hills.
export function apricotWallpaper() {
  return `
  <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="wp-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#5d9be8"/>
        <stop offset="0.45" stop-color="#9cc7f0"/>
        <stop offset="0.75" stop-color="#ffd9a8"/>
        <stop offset="1" stop-color="#ffb877"/>
      </linearGradient>
      <radialGradient id="wp-sun" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stop-color="#fff6dc"/>
        <stop offset="0.35" stop-color="#ffe2a3" stop-opacity="0.9"/>
        <stop offset="1" stop-color="#ffcf87" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="wp-h1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fcf7a"/><stop offset="1" stop-color="#6ea852"/></linearGradient>
      <linearGradient id="wp-h2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7dbb55"/><stop offset="1" stop-color="#4f8f37"/></linearGradient>
      <linearGradient id="wp-h3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5fa63f"/><stop offset="1" stop-color="#3a7426"/></linearGradient>
      <linearGradient id="wp-h4" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b9233"/><stop offset="1" stop-color="#2b5c1b"/></linearGradient>
    </defs>
    <rect width="1600" height="1000" fill="url(#wp-sky)"/>
    <circle class="wp-detail" cx="1180" cy="560" r="260" fill="url(#wp-sun)"/>
    <g class="wp-detail" fill="#ffffff" opacity="0.75">
      <ellipse cx="300" cy="180" rx="140" ry="26"/><ellipse cx="380" cy="160" rx="90" ry="30"/>
      <ellipse cx="980" cy="250" rx="170" ry="22"/><ellipse cx="1060" cy="232" rx="80" ry="24"/>
      <ellipse cx="1420" cy="140" rx="110" ry="18"/>
    </g>
    <path d="M0 640 C 220 560 420 600 640 620 S 1100 540 1600 600 V1000 H0Z" fill="url(#wp-h1)" opacity="0.85"/>
    <path d="M0 720 C 260 640 520 700 760 690 S 1260 620 1600 700 V1000 H0Z" fill="url(#wp-h2)"/>
    <path d="M0 820 C 300 740 600 800 900 780 S 1400 720 1600 790 V1000 H0Z" fill="url(#wp-h3)"/>
    <path d="M0 920 C 400 850 800 900 1100 880 S 1500 860 1600 880 V1000 H0Z" fill="url(#wp-h4)"/>
    <g class="wp-detail" fill="#f59b3a">
      <circle cx="210" cy="905" r="6"/><circle cx="232" cy="912" r="5"/><circle cx="1330" cy="868" r="6"/>
      <circle cx="1352" cy="874" r="4.5"/><circle cx="720" cy="890" r="5"/>
    </g>
  </svg>`;
}
