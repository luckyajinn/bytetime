// Renders the Apricot logo to build/icon.png (512x512) for electron-builder.
// Run: node tests/make-icon.js
const path = require('path');
const { chromium } = require('playwright');

(async () => {
  const { THEMES } = await import('../src/js/themes.js');
  const t = THEMES[0];
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 512, height: 512 } });
  await page.setContent(`<html><body style="margin:0;background:transparent">
    <svg width="0" height="0" style="position:absolute"><defs>${t.defs || ''}</defs></svg>
    <div style="width:512px;height:512px">${t.logo.replace('<svg ', '<svg width="512" height="512" ')}</div></body></html>`);
  await page.screenshot({ path: path.join(__dirname, '..', 'build', 'icon.png'), omitBackground: true });
  await browser.close();
  console.log('wrote build/icon.png');
})();
