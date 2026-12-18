// The share image and the home-screen icons, drawn from the site's logo (src/components/Logo.astro): run
// after a change to the logo, then commit public/'s files.
//   NODE_PATH=$(npm root -g) node scripts/make_icons.mjs
// Writes public/og.png (1200 × 630, what WhatsApp and others show for a link), public/app-icon-192.png,
// app-icon.png (512 px), app-icon-maskable-512.png (the manifest's) and apple-touch-icon.png (180 px), each on
// the header's warm black with the logo in copper: an image needs a background, the logo itself has none.
// The browser tab's favicon (favicon.svg, favicon.ico, icon-512.png) is left alone: it is the Claude
// directory listing's icon too.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const out = (name) => `${root}public/${name}`;

const logo = readFileSync(`${root}src/components/Logo.astro`, 'utf8');
const disc = /const DISC = '([^']+)'/.exec(logo)[1];
const bands = /const BANDS = '([^']+)'/.exec(logo)[1];
const ring = /<circle[^>]*><\/circle>/.exec(logo)[0];
const svg = `<svg width="100%" height="100%" viewBox="0 0 64 64">${ring}<path d="${disc} ${bands}" fill="currentColor" fill-rule="evenodd"></path></svg>`;

const BLACK = '#0b0705';
const COPPER = '#cd8a5e';
const icon = (share) => `<!doctype html><html><body style="margin:0;width:100vw;height:100vh;background:${BLACK};color:${COPPER};display:grid;place-items:center">
  <div style="width:${share}%;height:${share}%">${svg}</div></body></html>`;
const og = `<!doctype html><html lang="hi"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@600;700&display=block">
<style>html,body{margin:0}body{width:1200px;height:630px;background:${BLACK};color:${COPPER};display:flex;align-items:center;gap:60px;padding:0 90px;box-sizing:border-box;border-bottom:6px solid ${COPPER};font-family:"Noto Sans Devanagari",sans-serif}
.l{width:300px;height:300px;flex:none}h1{margin:0;font-size:92px;line-height:1.05;font-family:Inter,Arial,sans-serif;font-weight:700;letter-spacing:-1px}
p{margin:18px 0 0;color:#f3f3f3;font-size:46px;font-weight:700;line-height:1.35}small{display:block;margin-top:20px;color:#b9bdc4;font-size:28px;font-weight:600}</style></head>
<body><div class="l">${svg}</div><div><h1>Advocate</h1><p>हर कानून, हिंदी में</p><small>बीएनएस · बीएनएसएस · बीएसए · आईपीसी · सीआरपीसी · सीपीसी और 33 विशेष अधिनियम</small><small>advocate.manzill.com</small></div></body></html>`;

const browser = await chromium.launch();
const shot = async (html, width, height, file) => {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(html, { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  await page.screenshot({ path: out(file) });
  await page.close();
};
await shot(og, 1200, 630, 'og.png');
await shot(icon(78), 512, 512, 'app-icon.png');
await shot(icon(78), 192, 192, 'app-icon-192.png');
await shot(icon(78), 180, 180, 'apple-touch-icon.png');
// Maskable: the launcher may crop to a circle, so the logo keeps to the middle 60%.
await shot(icon(60), 512, 512, 'app-icon-maskable-512.png');
await browser.close();
console.log('public/og.png and the app icons written');
