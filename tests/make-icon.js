// Renders the Apricot logo to the app and Steam icons.
//   build/icon.png               512x512 PNG for electron-builder (Linux, and the source for others)
//   build/icon.ico               Windows exe icon: 16, 24, 32, 48, 64, 128 and 256 px
//   steam/icons/client_icon.ico  Steamworks client icon (the same .ico)
//   steam/icons/community_icon.jpg  Steamworks community icon, 184x184 JPG
// Each size is drawn from the SVG at that size, not scaled down from the 512 px image, so
// the small ones stay sharp.
// Run: node tests/make-icon.js
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256];
const COMMUNITY = 184;

// An .ico file holding one PNG per size (supported since Windows Vista).
function icoFrom(pngs) {
  const head = Buffer.alloc(6 + 16 * pngs.length);
  head.writeUInt16LE(0, 0); // reserved
  head.writeUInt16LE(1, 2); // type: icon
  head.writeUInt16LE(pngs.length, 4);
  let offset = head.length;
  pngs.forEach(({ size, data }, i) => {
    const e = 6 + 16 * i;
    head.writeUInt8(size >= 256 ? 0 : size, e); // 0 means 256
    head.writeUInt8(size >= 256 ? 0 : size, e + 1);
    head.writeUInt8(0, e + 2); // no palette
    head.writeUInt8(0, e + 3);
    head.writeUInt16LE(1, e + 4); // color planes
    head.writeUInt16LE(32, e + 6); // bits per pixel
    head.writeUInt32LE(data.length, e + 8);
    head.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([head, ...pngs.map((p) => p.data)]);
}

(async () => {
  const { THEMES } = await import('../src/js/themes.js');
  const t = THEMES[0];
  const browser = await chromium.launch();
  const logo = (px) => t.logo.replace('<svg ', `<svg width="${px}" height="${px}" `);
  const defs = `<svg width="0" height="0" style="position:absolute"><defs>${t.defs || ''}</defs></svg>`;

  async function render(size, { background = 'transparent', logoPx = size, type = 'png' } = {}) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(`<html><body style="margin:0;background:${background}">${defs}
      <div style="width:${size}px;height:${size}px;display:grid;place-items:center">${logo(logoPx)}</div></body></html>`);
    const data = await page.screenshot(type === 'png' ? { type, omitBackground: background === 'transparent' } : { type, quality: 95 });
    await page.close();
    return data;
  }

  fs.writeFileSync(path.join(ROOT, 'build', 'icon.png'), await render(512));
  const ico = icoFrom(await Promise.all(ICO_SIZES.map(async (size) => ({ size, data: await render(size) }))));
  fs.writeFileSync(path.join(ROOT, 'build', 'icon.ico'), ico);
  fs.mkdirSync(path.join(ROOT, 'steam', 'icons'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'steam', 'icons', 'client_icon.ico'), ico);
  // The community icon is a JPG, so the apricot sits on the Apricot title bar blue.
  const blue = `linear-gradient(180deg, ${t.vars['--title-a']}, ${t.vars['--title-b']} 60%, ${t.vars['--title-c']})`;
  fs.writeFileSync(path.join(ROOT, 'steam', 'icons', 'community_icon.jpg'), await render(COMMUNITY, { background: blue, logoPx: 148, type: 'jpeg' }));
  await browser.close();
  console.log(`wrote build/icon.png, build/icon.ico and steam/icons/client_icon.ico (${ICO_SIZES.join(', ')} px), steam/icons/community_icon.jpg (${COMMUNITY} px)`);
})();
