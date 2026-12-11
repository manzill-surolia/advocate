// The site's pamphlets, as print-ready PDFs (docs/PRINT.md): an A4 handout for lawyers (front and back),
// a 12 × 36 inch pole poster and an A5 flyer for the public. Red and black, in Hindi, with a QR code to the
// site. Each page is HTML rendered to PDF by the Playwright the container has (Chromium), at its trimmed
// size plus 3 mm of bleed on every side; the type is the site's own, Noto Sans Devanagari.
//
//   cd print && npm ci && npm run build    → print/out/*.pdf
//   npm run check                          → sizes, and each QR code read back from a rendering
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import QRCode from 'qrcode';

export const SITE = 'https://advocate.manzill.com/';
export const HELPLINE = '15100';
const OUT = new URL('./out/', import.meta.url).pathname;
const BLEED = 3; // mm

// Playwright is installed globally in the container (CLAUDE.md); load it from there.
const globalRoot = execSync('npm root -g').toString().trim();
const { chromium } = createRequire(join(globalRoot, 'noop.js'))('playwright');

const qr = await QRCode.toString(SITE, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } });

// The site's type, Noto Sans Devanagari, from @fontsource's static files (embedded whole in the PDF as
// TrueType; Google Fonts' variable font would print as Type 3 glyphs).
const FONT_DIR = new URL('./node_modules/@fontsource/noto-sans-devanagari/files/', import.meta.url).pathname;
const FONTS = [400, 600, 700, 900]
  .flatMap((weight) =>
    ['devanagari', 'latin'].map((subset) => {
      const data = readFileSync(join(FONT_DIR, `noto-sans-devanagari-${subset}-${weight}-normal.woff2`)).toString('base64');
      return `@font-face { font-family: 'Noto Sans Devanagari'; font-weight: ${weight}; src: url(data:font/woff2;base64,${data}) format('woff2');${subset === 'latin' ? ' unicode-range: U+0000-00FF, U+2000-206F, U+20B9, U+2190-2193;' : ''} }`;
    }),
  )
  .join('\n  ');

const RED = '#d7192a';
const BLACK = '#0b0b0b';

/** The page's frame: trimmed size plus bleed, the background running into the bleed. */
function page(widthMm, heightMm, body, extraCss = '') {
  const w = widthMm + 2 * BLEED;
  const h = heightMm + 2 * BLEED;
  return `<!DOCTYPE html>
<html lang="hi">
<head>
<meta charset="utf-8">
<style>
  ${FONTS}
  @page { size: ${w}mm ${h}mm; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body { font-family: 'Noto Sans Devanagari', sans-serif; color: #fff; background: ${BLACK}; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .sheet { position: relative; width: ${w}mm; height: ${h}mm; overflow: hidden; background: ${BLACK}; page-break-after: always; }
  .sheet:last-child { page-break-after: auto; }
  /* The trimmed page, inside the bleed; type stays a further safe margin inside it. */
  .trim { position: absolute; inset: ${BLEED}mm; display: flex; flex-direction: column; }
  .red { color: ${RED}; }
  .band { background: ${RED}; color: #fff; margin: 0 -${BLEED}mm; padding-left: ${BLEED}mm; padding-right: ${BLEED}mm; }
  /* A band at the top or foot of the page runs into the bleed there too. */
  .band:first-child { margin-top: -${BLEED}mm; border-top: ${BLEED}mm solid ${RED}; }
  .band:last-child { margin-bottom: -${BLEED}mm; border-bottom: ${BLEED}mm solid ${RED}; }
  .qr { background: #fff; display: inline-block; }
  .qr svg { display: block; width: 100%; height: 100%; }
  .url { font-weight: 700; letter-spacing: .01em; }
  ${extraCss}
</style>
</head>
<body>${body}</body>
</html>`;
}

const qrBox = (sizeMm, padMm) => `<div class="qr" style="width:${sizeMm}mm;height:${sizeMm}mm;padding:${padMm}mm">${qr}</div>`;

// -------------------------------------------------------------------------------------------------
// A4 handout for lawyers, front and back.

const PAIRS = [
  ['आईपीसी 302', 'बीएनएस 103', 'हत्या'],
  ['आईपीसी 307', 'बीएनएस 109', 'हत्या करने का प्रयत्न'],
  ['आईपीसी 376', 'बीएनएस 64', 'बलात्संग'],
  ['आईपीसी 304ख', 'बीएनएस 80', 'दहेज मृत्यु'],
  ['आईपीसी 498क', 'बीएनएस 85, 86', 'पति या नातेदार द्वारा क्रूरता'],
  ['आईपीसी 420', 'बीएनएस 318', 'छल'],
  ['आईपीसी 379', 'बीएनएस 303', 'चोरी'],
  ['आईपीसी 354', 'बीएनएस 74', 'लज्जा भंग करने के आशय से हमला'],
  ['आईपीसी 506', 'बीएनएस 351', 'आपराधिक अभित्रास'],
  ['आईपीसी 120ख', 'बीएनएस 61', 'आपराधिक षड्यंत्र'],
  ['सीआरपीसी 154', 'बीएनएसएस 173', 'FIR: संज्ञेय मामलों में सूचना'],
  ['सीआरपीसी 41', 'बीएनएसएस 35', 'वारंट के बिना गिरफ्तारी'],
  ['सीआरपीसी 438', 'बीएनएसएस 482', 'अग्रिम जमानत'],
  ['सीआरपीसी 439', 'बीएनएसएस 483', 'उच्च न्यायालय/सेशन की जमानत शक्ति'],
  ['सीआरपीसी 125', 'बीएनएसएस 144', 'पत्नी, संतान, माता-पिता का भरणपोषण'],
  ['सीआरपीसी 164', 'बीएनएसएस 183', 'संस्वीकृति और कथन'],
  ['साक्ष्य 65ख', 'बीएसए 63', 'इलेक्ट्रॉनिक अभिलेख की ग्राह्यता'],
];

const FEATURES = [
  ['नए और पुराने कानून, आमने-सामने', 'बीएनएस ↔ आईपीसी, बीएनएसएस ↔ सीआरपीसी, बीएसए ↔ साक्ष्य अधिनियम: हर धारा अपनी जोड़ीदार धारा से जुड़ी, और एक-दो पंक्ति में “क्या बदला”, कानूनी टीम द्वारा जांचा गया।'],
  ['40 अधिनियम, आधिकारिक हिंदी पाठ', 'सीपीसी (धाराएं, आदेश, नियम, परिशिष्ट के प्ररूप) और 33 विशेष अधिनियम: NDPS, POCSO, NI Act 138, मोटर यान, PMLA, घरेलू हिंसा, दहेज प्रतिषेध, SC/ST, UAPA, संविदा, परिसीमा …'],
  ['हिंदी, Hinglish या English में खोजें', '“ipc 302”, “dahej”, “o39 r1”, “ni act 138”, “attempt to murder”: लिखते ही सुझाव, सीधे धारा तक।'],
  ['शब्द और धाराएं जुड़ी हुई', 'परिभाषित शब्द अपनी परिभाषा तक, उद्धृत धारा अपने पृष्ठ तक, और “दुष्प्रेरण”, “अस्थायी व्यादेश” जैसे पद उस धारा तक जो उन्हें बताती है।'],
  ['AI सहायक', 'मामला हिंदी में लिखें या बोलें: आसान भाषा में बताता है कि कौन-सी धाराएं लागू हो सकती हैं, उनके लिंक के साथ; “सुनें” दबाकर उत्तर सुनें।'],
  ['आधिकारिक PDF का वही पृष्ठ', 'हर धारा से राजपत्र या विधायी विभाग की PDF के उसी पृष्ठ का लिंक: मिलान खुद करें।'],
  ['Claude और दूसरे AI में', 'MCP कनेक्टर जोड़ें, तो आपका AI सहायक इन्हीं धाराओं से, लिंक के साथ, उत्तर देता है।'],
];

const a4Css = `
  .trim { padding: 0; }
  header.band { padding-top: 13mm; padding-bottom: 9mm; }
  .inner { padding: 0 14mm; }
  header .inner { display: flex; align-items: flex-end; justify-content: space-between; gap: 8mm; }
  h1 { margin: 0; font-size: 46pt; line-height: 1.05; font-weight: 900; }
  .tag { margin: 3mm 0 0; font-size: 15pt; font-weight: 600; line-height: 1.35; }
  .free { font-size: 12pt; font-weight: 700; background: #fff; color: ${RED}; padding: 1.8mm 4mm; border-radius: 2mm; white-space: nowrap; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8mm 9mm; margin-top: 11mm; }
  .f h2 { margin: 0 0 1.5mm; font-size: 16pt; line-height: 1.3; color: ${RED}; font-weight: 700; }
  .f p { margin: 0; font-size: 11.6pt; line-height: 1.6; color: #e9e9e9; }
  .cta { margin-top: auto; display: flex; align-items: center; gap: 9mm; padding: 9mm 14mm 13mm; border-top: 1.2mm solid ${RED}; }
  .cta .big { font-size: 22pt; font-weight: 900; line-height: 1.2; margin: 0; }
  .cta .url { font-size: 17pt; color: ${RED}; margin: 2mm 0 0; }
  .cta .small { font-size: 9.5pt; color: #bdbdbd; margin: 3mm 0 0; line-height: 1.5; }
  h2.sec { margin: 0; font-size: 22pt; font-weight: 900; }
  .lede { margin: 2mm 0 0; font-size: 12pt; color: #e9e9e9; line-height: 1.5; }
  table { width: 100%; border-collapse: collapse; margin-top: 6mm; font-size: 11pt; }
  th { text-align: left; color: ${RED}; font-weight: 700; font-size: 10.5pt; padding: 0 0 2mm; border-bottom: .6mm solid ${RED}; }
  td { padding: 1.55mm 0; border-bottom: .25mm solid #333; line-height: 1.35; }
  td.old { color: #bdbdbd; width: 30%; }
  td.new { font-weight: 700; width: 28%; }
  td.new::before { content: '→ '; color: ${RED}; }
  .how { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6mm; margin-top: 8mm; }
  .how div { border: .5mm solid #444; border-radius: 3mm; padding: 4mm; }
  .how b { display: block; color: ${RED}; font-size: 20pt; line-height: 1; font-weight: 900; }
  .how p { margin: 2mm 0 0; font-size: 10.5pt; line-height: 1.45; }
`;

const a4Front = `<section class="sheet"><div class="trim">
  <header class="band"><div class="inner">
    <div><h1>नई–पुरानी धारा</h1><p class="tag">भारत के कानून, हिंदी में: नई धारा, पुरानी धारा, और क्या बदला</p></div>
    <span class="free">मुफ़्त · बिना लॉग-इन</span>
  </div></header>
  <div class="inner grid">
    ${FEATURES.map(([h, p]) => `<div class="f"><h2>${h}</h2><p>${p}</p></div>`).join('\n    ')}
    <div class="f"><h2>मुफ़्त, बिना विज्ञापन</h2><p>न खाता, न लॉग-इन, न विज्ञापन। फ़ोन पर भी पूरा, रात में पढ़ने को गहरा थीम।</p></div>
  </div>
  <div class="cta">
    ${qrBox(46, 3)}
    <div><p class="big">फ़ोन से स्कैन करें,<br>धारा खोलें</p><p class="url">advocate.manzill.com</p>
    <p class="small">केवल जानकारी के लिए, कानूनी सलाह नहीं। किसी अंतर पर राजपत्र का आधिकारिक पाठ मान्य।</p></div>
  </div>
</div></section>`;

const a4Back = `<section class="sheet"><div class="trim">
  <div class="inner" style="padding-top:14mm">
    <h2 class="sec">पुरानी धारा → नई धारा <span class="red">(1 जुलाई 2024 से)</span></h2>
    <p class="lede">रोज़ की कुछ धाराएं। बाकी सब, “क्या बदला” के साथ, साइट पर: बॉक्स में “ipc 420” लिखें।</p>
    <table>
      <thead><tr><th>पुराना कानून</th><th>नया कानून</th><th>विषय</th></tr></thead>
      <tbody>
      ${PAIRS.map(([o, n, t]) => `<tr><td class="old">${o}</td><td class="new">${n}</td><td>${t}</td></tr>`).join('\n      ')}
      </tbody>
    </table>
    <div class="how">
      <div><b>1</b><p>साइट खोलें या QR स्कैन करें। ऊपर के बॉक्स में धारा, शब्द या मामला लिखें।</p></div>
      <div><b>2</b><p>धारा के साथ उसकी जोड़ीदार धारा और “क्या बदला”; दाईं ओर AI सहायक।</p></div>
      <div><b>3</b><p>मुवक्किलों को बताएं: वे भी हिंदी में अपनी धारा पढ़ और सुन सकते हैं, मुफ़्त।</p></div>
    </div>
  </div>
  <div class="cta">
    ${qrBox(40, 2.6)}
    <div><p class="big">advocate.manzill.com</p>
    <p class="small" style="font-size:11pt;color:#fff">मुफ़्त वकील और कानूनी सहायता, फ़ोन करें (राष्ट्रीय विधिक सेवा प्राधिकरण, NALSA की हेल्पलाइन): <b class="red" style="font-size:14pt">${HELPLINE}</b></p>
    <p class="small">यह सूची पहचान के लिए है: एक पुरानी धारा कई नई धाराओं में बंटी हो सकती है, और नई धारा में बदलाव हो सकते हैं; पूरा पाठ और जोड़ियां साइट पर देखें।</p></div>
  </div>
</div></section>`;

// -------------------------------------------------------------------------------------------------
// Pole poster, 12 × 36 inches, for the public: very simple Hindi, big type, a big QR code.

const POLE_W = 304.8;
const POLE_H = 914.4;
const poleCss = `
  .trim { padding: 0; text-align: center; }
  .top { padding: 26mm 16mm 20mm; }
  .top h1 { margin: 0; font-size: 96pt; line-height: 1.12; font-weight: 900; }
  .top p { margin: 8mm 0 0; font-size: 34pt; font-weight: 700; line-height: 1.3; }
  .lead { margin: 26mm 14mm 0; font-size: 54pt; font-weight: 900; line-height: 1.25; }
  .steps { margin: 24mm 16mm 0; display: grid; gap: 16mm; text-align: left; }
  .step { display: flex; align-items: center; gap: 9mm; }
  .step b { flex: none; width: 40mm; height: 40mm; border-radius: 50%; background: ${RED}; display: grid; place-items: center; font-size: 60pt; font-weight: 900; line-height: 1; }
  .step span { font-size: 44pt; font-weight: 700; line-height: 1.25; }
  .before { margin: 28mm 14mm 0; font-size: 46pt; font-weight: 700; line-height: 1.3; color: #fff; }
  .before em { font-style: normal; color: ${RED}; }
  .qrwrap { margin: 24mm auto 0; }
  .url { margin: 10mm 0 0; font-size: 46pt; }
  .help { margin-top: auto; padding: 16mm 12mm 22mm; }
  .help p { margin: 0; font-size: 34pt; font-weight: 700; line-height: 1.3; }
  .help b { display: block; font-size: 120pt; font-weight: 900; line-height: 1.05; }
  .note { margin: 6mm 0 0; font-size: 20pt !important; font-weight: 600 !important; }
`;
const pole = `<section class="sheet"><div class="trim">
  <div class="band top"><h1>अपनी धारा<br>समझें</h1><p>कानून, आसान हिंदी में — मुफ़्त</p></div>
  <p class="lead">पुलिस, अदालत, ज़मीन,<br>दहेज, चेक बाउंस…</p>
  <div class="steps">
    <div class="step"><b>1</b><span>फ़ोन से नीचे का QR स्कैन करें</span></div>
    <div class="step"><b>2</b><span>अपनी बात हिंदी में लिखें या बोलें</span></div>
    <div class="step"><b>3</b><span>आसान जवाब पढ़ें या सुनें</span></div>
  </div>
  <p class="before">वकील के पास जाने से पहले<br><em>अपना कानून खुद समझें</em></p>
  <div class="qrwrap">${qrBox(220, 12)}</div>
  <p class="url">advocate.manzill.com</p>
  <div class="band help"><p>मुफ़्त वकील और कानूनी सहायता<br>फ़ोन करें</p><b>${HELPLINE}</b><p class="note">राष्ट्रीय विधिक सेवा प्राधिकरण (NALSA) की हेल्पलाइन<br>वेबसाइट मुफ़्त है · कोई लॉग-इन नहीं</p></div>
</div></section>`;

// -------------------------------------------------------------------------------------------------
// A5 flyer, for the public: the poster's message on half an A4.

const a5Css = `
  .trim { padding: 0; text-align: center; }
  .top { padding: 9mm 8mm 7mm; }
  .top h1 { margin: 0; font-size: 34pt; line-height: 1.1; font-weight: 900; }
  .top p { margin: 2.5mm 0 0; font-size: 13pt; font-weight: 700; }
  .lead { margin: 6mm 8mm 0; font-size: 14pt; font-weight: 700; line-height: 1.35; }
  .steps { margin: 5mm 10mm 0; display: grid; gap: 3.2mm; text-align: left; }
  .step { display: flex; align-items: center; gap: 3.5mm; }
  .step b { flex: none; width: 10mm; height: 10mm; border-radius: 50%; background: ${RED}; display: grid; place-items: center; font-size: 17pt; font-weight: 900; line-height: 1; }
  .step span { font-size: 13pt; font-weight: 600; line-height: 1.3; }
  .qrwrap { margin: 6mm auto 0; }
  .url { margin: 3mm 0 0; font-size: 15pt; }
  .help { margin-top: auto; padding: 5mm 6mm 7mm; }
  .help p { margin: 0; font-size: 12.5pt; font-weight: 700; }
  .help b { font-size: 30pt; font-weight: 900; }
  .note { margin: 1.5mm 0 0 !important; font-size: 9pt !important; font-weight: 600 !important; }
`;
const a5 = `<section class="sheet"><div class="trim">
  <div class="band top"><h1>अपनी धारा समझें</h1><p>कानून, आसान हिंदी में — मुफ़्त</p></div>
  <p class="lead">वकील के पास जाने से पहले<br><span class="red">अपना कानून खुद समझें</span></p>
  <div class="steps">
    <div class="step"><b>1</b><span>फ़ोन से QR स्कैन करें</span></div>
    <div class="step"><b>2</b><span>अपनी बात हिंदी में लिखें या बोलें</span></div>
    <div class="step"><b>3</b><span>आसान जवाब पढ़ें या सुनें, धारा के साथ</span></div>
  </div>
  <div class="qrwrap">${qrBox(54, 3.5)}</div>
  <p class="url">advocate.manzill.com</p>
  <div class="band help"><p>मुफ़्त वकील और कानूनी सहायता, फ़ोन करें: <b>${HELPLINE}</b></p><p class="note">राष्ट्रीय विधिक सेवा प्राधिकरण (NALSA) की हेल्पलाइन · वेबसाइट मुफ़्त है, कोई लॉग-इन नहीं</p></div>
</div></section>`;

// -------------------------------------------------------------------------------------------------

export const PIECES = [
  { file: 'advocate-a4.pdf', w: 210, h: 297, pages: 2, html: page(210, 297, a4Front + a4Back, a4Css) },
  { file: 'advocate-pole-12x36.pdf', w: POLE_W, h: POLE_H, pages: 1, html: page(POLE_W, POLE_H, pole, poleCss) },
  { file: 'advocate-a5.pdf', w: 148, h: 210, pages: 1, html: page(148, 210, a5, a5Css) },
];

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const tab = await browser.newPage();
  for (const piece of PIECES) {
    await tab.setContent(piece.html, { waitUntil: 'networkidle' });
    await tab.evaluate(() => document.fonts.ready);
    const overflow = await tab.evaluate(() =>
      // A band at the foot runs into the bleed on purpose; anything else must stay on the trimmed page.
      [...document.querySelectorAll('.trim')].some((t) =>
        [...t.children].some((c) => c.getBoundingClientRect().bottom > t.parentElement.getBoundingClientRect().bottom - (c.classList.contains('band') ? 0 : 11.3) + 0.5),
      ),
    );
    if (overflow) console.warn(`${piece.file}: content runs past the trimmed page`);
    await tab.pdf({ path: join(OUT, piece.file), preferCSSPageSize: true, printBackground: true });
    console.log(`${piece.file}: ${piece.w} × ${piece.h} mm + ${BLEED} mm bleed`);
  }
  await browser.close();
}
