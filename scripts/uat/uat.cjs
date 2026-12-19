// The acceptance test (docs/UAT.md): the site as a reader uses it, in a real browser (Playwright's
// Chromium), the typing with Google's real engine, and the AI सहायक's answers from the live Worker.
// Run it on a local build before a PR, and on the live site after the merge:
//   npx astro preview --port 4322 --host 127.0.0.1 &
//   BASE=http://127.0.0.1:4322 NODE_PATH=$(npm root -g) node scripts/uat/uat.cjs
//   NODE_PATH=$(npm root -g) node scripts/uat/uat.cjs                     (the live site)
// Environment:
//   BASE     the site (default https://advocate.manzill.com);
//   OUT      where the report (uat-report.md) and the screenshots go (default uat-out/, not committed);
//   QUALITY  "0" skips group 4 (20 questions to the live Worker, each a Gemini request);
//   ONLY     run only these groups, e.g. "1,3".
// A local build's questions go to the live Worker too, with the site's origin (the Worker answers only
// advocate.manzill.com); group 3 fakes the Worker, for answers of a known length.
// Read every screenshot, not only the PASS/FAIL lines: a layout can pass every check and still look wrong.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = (process.env.BASE ?? 'https://advocate.manzill.com').replace(/\/$/, '');
const OUT = process.env.OUT ?? 'uat-out';
const QUALITY = process.env.QUALITY !== '0';
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map(Number)) : undefined;
const ASK_URL = 'https://advocate-ask.manzill-surolia.workers.dev/ask';
const SITE = 'https://advocate.manzill.com';
const LOCAL = !BASE.startsWith(SITE);
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } : undefined;
fs.mkdirSync(OUT, { recursive: true });

const FIRST_PLACEHOLDER = 'उदाहरण: पुलिस मेरी शिकायत पर FIR दर्ज नहीं कर रही…';
const NEXT_PLACEHOLDER = 'आगे पूछें… जैसे: इसमें सज़ा कितनी है?';
const FOLLOW_UPS = ['इसमें सज़ा कितनी है?', 'क्या उसे जमानत मिलेगी?', 'पुलिस न सुने तो क्या करें?', 'कौन-से कागज़ संभालकर रखूं?'];

// -------------------------------------------------------------------------------------------------
// The report.

const results = [];
let group = '';
let shot = 0;
const check = (name, pass, seen = '') => {
  results.push({ group, name, pass, seen: String(seen).replace(/\s+/g, ' ').slice(0, 600) });
  console.log(`${pass ? 'PASS' : 'FAIL'} [${group}] ${name}${seen ? `: ${String(seen).slice(0, 200)}` : ''}`);
};
const snap = async (page, name, options = {}) => {
  const file = `${String(++shot).padStart(2, '0')}-${name}.png`;
  await page.screenshot({ path: path.join(OUT, file), ...options }).catch(() => {});
  results.push({ group, shot: file });
};

// -------------------------------------------------------------------------------------------------
// A page, with what it asked of Google and of the Worker, and its errors.

/** A long answer, about 220 words, citing three sections, as the Worker answers. */
function fakeAnswer(body) {
  const point = 'इस बात को ध्यान से पढ़ें और अपने कागज़ संभालकर रखें, क्योंकि आगे यही आपके काम आएंगे';
  const text = [
    `• सबसे पहले थाने जाकर लिखित शिकायत दें [[bns/115]]। ${point}।`,
    `• चोट गंभीर हो तो डॉक्टर से जांच कराएं और पर्ची रखें [[bns/117]]। ${point}।`,
    `• हथियार से चोट हो तो पुलिस को साफ़ बताएं [[bns/118]]। ${point}।`,
    `• पुलिस न सुने तो पुलिस अधीक्षक को लिखें, फिर मजिस्ट्रेट के पास जाएं। ${point}।`,
    `• गवाहों के नाम, तारीख और समय लिख लें। ${point}।`,
    `• हर कागज़ की एक कॉपी अपने पास रखें। ${point}।`,
    `• सुनवाई की हर तारीख पर अदालत जाएं। ${point}।`,
    `(प्रश्न ${body.history?.length ? 'आगे का' : 'पहला'}: ${body.q})`,
    'अपने मामले के लिए किसी वकील से सलाह लें। मुफ़्त वकील और कानूनी सहायता: हेल्पलाइन 15100 पर फ़ोन करें, या जिला विधिक सेवा प्राधिकरण जाएं।',
  ].join('\n');
  const links = [
    ['bns/115', 'बीएनएस धारा 115', 'स्वेच्छया उपहति कारित करना'],
    ['bns/117', 'बीएनएस धारा 117', 'स्वेच्छया घोर उपहति कारित करना'],
    ['bns/118', 'बीएनएस धारा 118', 'खतरनाक आयुधों या साधनों द्वारा स्वेच्छया उपहति या घोर उपहति कारित करना'],
  ].map(([id, label, title]) => ({ id, path: `/${id}/`, label, title: `${label} — ${title}` }));
  return { answer: text, links, mode: 'ai' };
}

async function open(browser, url, { device, viewport = { width: 1440, height: 900 }, ask = 'live', blockGoogle = false, slowGoogle = 0, dark = false, setTheme = true, consent = true, slow = false } = {}) {
  const context = await browser.newContext({ ...(device ? devices[device] : { viewport }), ignoreHTTPSErrors: true, colorScheme: dark ? 'dark' : 'light' });
  await context.addInitScript(
    ({ consent, dark, setTheme }) => {
      try {
        // Each run says its theme: dark is the default since PR Q, so the light runs must ask for it.
        if (setTheme && !localStorage.getItem('advocate-theme')) localStorage.setItem('advocate-theme', dark ? 'dark' : 'light');
        sessionStorage.setItem('uat-init', '1');
      } catch {}
    },
    { consent, dark, setTheme },
  );
  const page = await context.newPage();
  const log = { google: [], ask: [], errors: [] };
  page.on('pageerror', (e) => log.errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) log.errors.push(m.text());
  });
  await page.route('https://inputtools.google.com/**', async (route) => {
    log.google.push(route.request().url());
    if (blockGoogle) return route.abort('connectionrefused');
    if (slowGoogle) await new Promise((r) => setTimeout(r, slowGoogle));
    return route.continue();
  });
  await page.route(ASK_URL, async (route) => {
    const request = route.request();
    if (request.method() !== 'POST') return route.continue();
    const body = JSON.parse(request.postData() ?? '{}');
    log.ask.push(body);
    const cors = { 'access-control-allow-origin': '*', 'content-type': 'application/json' };
    if (ask === 'down') return route.abort('connectionrefused');
    if (ask === 'fake') return route.fulfill({ status: 200, headers: cors, body: JSON.stringify(fakeAnswer(body)) });
    if (ask === 'slow') {
      await new Promise((r) => setTimeout(r, 2500));
      return route.fulfill({ status: 200, headers: cors, body: JSON.stringify(fakeAnswer(body)) });
    }
    if (ask === 'quota') {
      const links = [{ id: 'bns/115', path: '/bns/115/', label: 'बीएनएस धारा 115', title: 'बीएनएस धारा 115 — स्वेच्छया उपहति कारित करना' }];
      return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ answer: 'आज AI सहायक की मुफ़्त सीमा पूरी हो गई है; कल फिर पूछें। तब तक ये धाराएं आपके प्रश्न से जुड़ी लगती हैं:', links, mode: 'sections', reason: 'quota' }) });
    }
    if (!LOCAL) return route.continue();
    // A local build: the live Worker, asked with the site's origin.
    const response = await route.fetch({ headers: { ...request.headers(), origin: SITE } });
    return route.fulfill({ response, headers: { ...response.headers(), 'access-control-allow-origin': '*' } });
  });
  if (slow) {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 50_000, uploadThroughput: 50_000 });
  }
  await page.goto(`${BASE}${url}`, { waitUntil: 'load', timeout: 60_000 });
  return { context, page, log };
}

/** The text of a box once the box has stopped changing it (every word written). */
async function settled(page, selector, quiet = 1500, max = 20_000) {
  let last = await page.inputValue(selector);
  let since = Date.now();
  const end = Date.now() + max;
  while (Date.now() < end) {
    await page.waitForTimeout(250);
    const now = await page.inputValue(selector);
    if (now !== last) {
      last = now;
      since = Date.now();
    } else if (Date.now() - since >= quiet) break;
  }
  return last;
}

/** The AI सहायक, open: in the right pane, the drawer (its topbar button), or the page (a phone's `/`). */
async function showPanel(page) {
  if (await page.isVisible('#aiToggle')) {
    if ((await page.getAttribute('#aiToggle', 'aria-expanded')) !== 'true') await page.click('#aiToggle');
    await page.waitForTimeout(400);
  } else if (!(await page.isVisible('#aiInput')) && (await page.isVisible('#pageAi'))) {
    // Phones have no header (PR AA): the AI button by the page's title.
    await page.click('#pageAi');
    await page.waitForTimeout(400);
  }
  await page.waitForSelector('#aiInput', { state: 'visible', timeout: 10_000 });
}

async function typeInto(page, selector, text, delay = 60) {
  await page.click(selector);
  await page.keyboard.type(text, { delay });
  return settled(page, selector);
}

async function clearBox(page, selector) {
  await page.click(selector);
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Delete');
  await page.waitForTimeout(150);
}

const answers = (page) => page.$$eval('#aiLog .ai-msg.bot:not(.pending)', (els) => els.length);

/** Sends what is in the box and waits for the answer; `consent` says whether a notice showed (none since PR T). */
async function send(page, { timeout = 90_000 } = {}) {
  const before = await answers(page);
  // Esc closes an open list; with none, it would close the drawer (as it should).
  if (await page.isVisible('#aiSuggest')) await page.keyboard.press('Escape');
  await page.click('#aiSend');
  // Any notice or dialog in the panel that would hold the question (none since PR T).
  const consent = await page.$('#assistant [role="dialog"], #assistant .ai-consent, #aiConsent');
  await page.waitForFunction((n) => document.querySelectorAll('#aiLog .ai-msg.bot:not(.pending)').length > n, before, { timeout });
  await page.waitForTimeout(300);
  return { consent: !!consent };
}

/** The panel's geometry: the log's own scroll, the last question's place in its pane, the box. */
const layout = (page) =>
  page.evaluate(() => {
    const log = document.getElementById('aiLog');
    let pane = document.getElementById('assistant').parentElement;
    while (pane && pane !== document.body && !/(auto|scroll)/.test(getComputedStyle(pane).overflowY)) pane = pane.parentElement;
    const questions = log.querySelectorAll('.ai-msg.user');
    const q = questions[questions.length - 1];
    const inPane = pane && pane !== document.body;
    const box = inPane ? pane.getBoundingClientRect() : { top: document.querySelector('.topbar')?.getBoundingClientRect().height ?? 0 };
    const scroller = inPane ? pane : document.scrollingElement;
    const input = document.getElementById('aiInput');
    return {
      logOverflow: getComputedStyle(log).overflowY,
      logScrolls: log.scrollHeight > log.clientHeight + 1,
      questionOffset: q ? Math.round(q.getBoundingClientRect().top - box.top) : null,
      // Scrolled as far as it goes: the question can't go higher.
      atEnd: scroller.scrollTop >= scroller.scrollHeight - scroller.clientHeight - 2,
      atStart: scroller.scrollTop === 0,
      firstQuestion: questions.length === 1,
      placeholder: input.placeholder,
      rows: input.rows,
      focused: document.activeElement === input,
      chatting: document.getElementById('assistant').classList.contains('chatting'),
      messages: log.querySelectorAll('.ai-msg').length,
    };
  });

/** The suggestions for what was just typed: a phrase row ("दहे" → दहेज), once the list has caught up. */
const phraseRows = (page) =>
  page.waitForFunction(() => !document.getElementById('aiSuggest').hidden && !!document.querySelector('#aiSuggestList li.ai-row-phrase'), null, { timeout: 8000 }).catch(() => null);

/** The last question is at the top of its pane: 12 px under it, or as high as the pane scrolls, or (the
 * first question, nothing scrolled) right under the panel's title. */
const atTop = (a) =>
  a.questionOffset !== null && a.questionOffset >= -2 && (a.questionOffset <= 40 || (a.atEnd && a.questionOffset > 0) || (a.firstQuestion && a.atStart && a.questionOffset <= 110));

const suggestionTexts = (page, list = '#aiSuggestList') => page.$$eval(`${list} .suggest-title`, (els) => els.map((e) => e.textContent));

/** The ready questions under the empty box (PR AF): "start" before a conversation, "next" after an
 * answer; only a list that is shown. */
const readyTexts = (page, which) =>
  page.$$eval(`#aiReady:not([hidden]) [data-ready="${which}"]:not([hidden]) .ai-ready-q`, (bs) => bs.map((b) => b.textContent.trim()));

/** Nothing covers the box or the पूछें button: what is at each one's centre is the thing itself. */
const uncovered = (page) =>
  page.evaluate(() =>
    ['aiInput', 'aiSend'].map((id) => {
      const el = document.getElementById(id);
      el.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      const r = el.getBoundingClientRect();
      const at = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height / 2, 20));
      return { id, ok: !!at && (at === el || el.contains(at)), at: at ? `${at.tagName}.${at.className}` : 'nothing' };
    }),
  );

/** Whether an element is wholly in sight: inside the window and every scrolling box around it. */
const inView = (page, selector) =>
  page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el || el.hidden) return { ok: false, why: 'not shown' };
    const r = el.getBoundingClientRect();
    let top = 0;
    let bottom = window.innerHeight;
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const o = getComputedStyle(p).overflowY;
      if (o === 'auto' || o === 'scroll') {
        const b = p.getBoundingClientRect();
        top = Math.max(top, b.top);
        bottom = Math.min(bottom, b.bottom);
      }
    }
    return { ok: r.top >= top - 1 && r.bottom <= bottom + 1, el: [Math.round(r.top), Math.round(r.bottom)], view: [Math.round(top), Math.round(bottom)] };
  }, selector);

// -------------------------------------------------------------------------------------------------

const groups = {
  // 1. The reader's own cases so far, as regressions.
  async 1(browser) {
    group = '1 regressions';
    {
      const { context, page, log } = await open(browser, '/bnss/14/');
      await showPanel(page);
      const v = await typeInto(page, '#aiInput', 'mera bhai ne mujh per jan leva hamla kiya ');
      check('/bnss/14/: "mera bhai ne mujh per jan leva hamla kiya" exactly', v === 'मेरा भाई ने मुझ पर जान लेवा हमला किया ', v);
      await snap(page, 'bnss14-typed');
      await clearBox(page, '#aiInput');
      const e = await typeInto(page, '#aiInput', 'also when typing in english it is not translating in hindi ');
      check('English stays exactly as typed: "also when typing in english …"', e === 'also when typing in english it is not translating in hindi ', e);
      await clearBox(page, '#aiInput');
      const e2 = await typeInto(page, '#aiInput', 'my brother hit me on the head ');
      check('English stays exactly as typed: "my brother hit me on the head"', e2 === 'my brother hit me on the head ', e2);
      await snap(page, 'english-typed');
      const rows = await suggestionTexts(page);
      check('an English sentence: no Hinglish readings in the suggestions ("हित …")', !rows.some((r) => r.includes('हित')), rows.join(' | '));
      await clearBox(page, '#aiInput');
      const p = await typeInto(page, '#aiInput', 'police ne meri complaint nahi likhi ');
      check('"police ne meri complaint nahi likhi"', p === 'पुलिस ने मेरी शिकायत नहीं लिखी ', p);
      check('no errors', log.errors.length === 0, log.errors.join(' | '));
      await context.close();
    }
    {
      const { context, page } = await open(browser, '/bnss/');
      await showPanel(page);
      const v = await typeInto(page, '#aiInput', 'mere bhai ne mujhe sir per mara ');
      check('/bnss/: "mere bhai ne mujhe sir per mara"', /^मेरे भाई ने मुझे (सिर|सर) पर मारा $/.test(v), v);
      await context.close();
    }
    {
      const { context, page } = await open(browser, '/bns/80/');
      await page.click('#siteSearch');
      await page.keyboard.type('dahej', { delay: 60 });
      // The list answers each letter; on a slow network it can still show "d"'s rows: wait for the word's.
      await page.waitForFunction(() => [...document.querySelectorAll('#suggestList li')].some((li) => li.textContent.trim().startsWith('दहेज')), null, { timeout: 10_000 }).catch(() => null);
      const rows = await suggestionTexts(page, '#suggestList');
      check('topbar "dahej": दहेज suggested', rows.some((r) => r.startsWith('दहेज')), rows.slice(0, 4).join(' | '));
      await snap(page, 'topbar-dahej');
      await clearBox(page, '#siteSearch');
      await page.keyboard.type('ipc 302', { delay: 60 });
      await page.waitForTimeout(1200);
      const ref = await page.$$eval('#suggestList li', (els) => els.map((e) => e.textContent.replace(/\s+/g, ' ')));
      check('topbar "ipc 302": IPC 302 and BNS 103 first', /302/.test(ref[0] ?? '') && ref.slice(0, 3).some((r) => /103/.test(r)), ref.slice(0, 3).join(' | '));
      await context.close();
    }
  },

  // 2. Typing, in both boxes.
  async 2(browser) {
    group = '2 typing';
    const { context, page, log } = await open(browser, '/bns/80/');
    await showPanel(page);
    const cases = [
      ['a Hindi slip fixed', 'शिक्यायत ', 'शिकायत '],
      ['mixed: "meri FIR nahi likhi"', 'meri FIR nahi likhi ', 'मेरी एफआईआर नहीं लिखी '],
      ['a reference: "bns 103"', 'bns 103 ', 'बीएनएस 103 '],
      ['a reference: "धारा 498A"', 'धारा 498A ', 'धारा 498A '],
      ['a reference: "o39 r1"', 'o39 r1 ', 'o39 r1 '],
      ['a mark ends a word: "kya karu?"', 'ab kya karu?', 'अब क्या करूं?'],
      ['English after a Hindi sentence', 'dahej. what should i do ', 'दहेज. what should i do '],
      ['English begun "we have"', 'we have a land dispute with our relatives ', 'we have a land dispute with our relatives '],
      ['nouns Hinglish borrows: "mere father ne"', 'mere father ne meri mother ko mara ', 'मेरे पिता ने मेरी मां को मारा '],
      ['a web address as typed', 'www.google.com ', 'www.google.com '],
      ['"Rs. 5000" as typed', 'kal Rs. 5000 ', 'कल Rs. 5000 '],
      ['"498A" and "3:30pm" as typed', 'ipc 498A 3:30pm ', 'आईपीसी 498A 3:30pm '],
      ['"don\'t" as typed', "don't ", "don't "],
      ['a curly apostrophe (iOS): "ma’am"', 'ma’am meri help karo ', 'ma’am मेरी मदद करो '],
      ['an ellipsis ends a word', 'kya karu... koi help karo ', 'क्या करूं... कोई मदद करो '],
      ['an ellipsis without a space', 'pata nahi...kya karu ', 'पता नहीं...क्या करूं '],
      ['English begun by "But": as typed', 'But my husband hit me ', 'But my husband hit me '],
      ['"will" (वसीयत) in Hinglish', 'meri will kaise banaye ', /^मेरी will कैसे बन/],
      ['"He will kill me" as typed', 'He will kill me ', 'He will kill me '],
      ['Hinglish with English words mixed in stays Hinglish', 'mera husband roz marta hai and dahej mangta hai what to do ', /^मेरा .*है and दहेज .*है what/],
      ['"etc..." as typed', 'dahej, maarpeet etc... ', 'दहेज, मारपीट etc... '],
      ['chained ellipses', 'sir...mujhe...bail chahiye ', /^[^A-Za-z]+$/],
      ['"Now he will kill me" as typed', 'Now he will kill me ', 'Now he will kill me '],
      ['"Sir ji …" English as typed', 'Sir ji how can I get bail for my son ', 'Sir ji how can I get bail for my son '],
      ['English, then a Hindi word: the words before stay as typed', 'my husband ne mujhe ghar se nikal diya ', /^my husband [^A-Za-z]+$/],
      ['a Hindi clause, then an English one: both kept', 'police ne meri complaint nahi likhi, what should I do ', /^[^A-Za-z]+, what should I do $/],
      ['an English clause, then a Hindi tag: the English kept', "I don't know, kya karu ", /^I don't know, [^A-Za-z]+$/],
      ['Hindi, then an English question with no comma: both kept', 'mujhe divorce chahiye how can I file the case ', /^[^A-Za-z]+ how can I file the case $/],
      ['after Hindi words, "my" alone is no English: Hinglish', 'pati ne mara, my saas bhi maarti hai ', /^[^A-Za-z]+, my [^A-Za-z]+$/],
      ['"mere" the English word', 'What is the punishment for mere possession of ganja ', 'What is the punishment for mere possession of ganja '],
      ['"will" (वसीयत) after a name', 'Papa will likh kar gaye the ', /^पापा will लिख/],
      // English questions opening with "Is", "Are", "Am" (2026-12-13), and Hinglish "is …" (इस), "are …" (अरे).
      ['"Is section 498A still valid under BNS?" as typed', 'Is section 498A still valid under BNS?', 'Is section 498A still valid under BNS?'],
      ['"Is it legal to record a call" as typed', 'Is it legal to record a call ', 'Is it legal to record a call '],
      ['"Is FIR mandatory?" as typed', 'Is FIR mandatory?', 'Is FIR mandatory?'],
      ['"Are police allowed to …" as typed', 'Are police allowed to arrest a woman at night ', 'Are police allowed to arrest a woman at night '],
      // "is" and "legal" stay as typed here as on the live site before (no list writes them); the rest is Hindi.
      ['"is case me …" Hinglish', 'is case me kya hoga ', /केस में क्या होगा $/],
      ['"is marriage legal hai kya" Hinglish', 'is marriage legal hai kya ', /शादी .*है क्या $/],
      ['"are bhai …" Hinglish', 'are bhai meri madad karo ', /^[^A-Za-z]+$/],
    ];
    for (const [name, typed, want] of cases) {
      await clearBox(page, '#aiInput');
      const v = await typeInto(page, '#aiInput', typed);
      check(name, want instanceof RegExp ? want.test(v) : v === want || v.replace(/ँ/g, 'ं') === want, v);
    }
    // Backspace brings the Roman word back.
    await clearBox(page, '#aiInput');
    await typeInto(page, '#aiInput', 'dahej ');
    await page.keyboard.press('Backspace');
    await page.waitForTimeout(300);
    check('Backspace after a word: the Roman word back', (await page.inputValue('#aiInput')) === 'dahej', await page.inputValue('#aiInput'));
    // A chip.
    await clearBox(page, '#aiInput');
    await typeInto(page, '#aiInput', 'usne lathi se sir ');
    const chips = await page.$$eval('#aiChips .xl-chip', (b) => b.map((x) => x.textContent));
    check('chips for the last word', chips.length > 0, chips.join(' · '));
    await snap(page, 'chips');
    if (chips.length) {
      await page.click('#aiChips .xl-chip');
      await page.waitForTimeout(300);
      const v = await page.inputValue('#aiInput');
      check('a chip replaces the word', v.includes(chips[0]), v);
    }
    // The keys in the suggestions.
    await clearBox(page, '#aiInput');
    await page.keyboard.type('दहे', { delay: 60 });
    await phraseRows(page);
    check('suggestions open while typing', await page.isVisible('#aiSuggest'));
    const nothingCovered = await uncovered(page);
    check('with suggestions open, nothing covers the box or पूछें', nothingCovered.every((u) => u.ok), JSON.stringify(nothingCovered));
    await snap(page, 'suggestions-open');
    await page.keyboard.press('Tab');
    const tabbed = await page.inputValue('#aiInput');
    check('Tab fills the first phrase', /^दहेज/.test(tabbed) && tabbed !== 'दहे', tabbed);
    await clearBox(page, '#aiInput');
    await page.keyboard.type('दहे', { delay: 60 });
    await phraseRows(page);
    await page.keyboard.press('ArrowDown');
    const active = await page.getAttribute('#aiInput', 'aria-activedescendant');
    check('↓ selects a suggestion', !!active, active);
    await page.keyboard.press('Enter');
    const entered = await page.inputValue('#aiInput');
    check('Enter on a suggestion fills it, nothing sent', /^दहेज/.test(entered) && log.ask.length === 0, entered);
    await page.keyboard.press('Escape');
    check('Esc closes the suggestions', await page.isHidden('#aiSuggest'));
    await page.keyboard.press('Shift+Enter');
    check('Shift+Enter: a new line, nothing sent', (await page.inputValue('#aiInput')).includes('\n') && log.ask.length === 0);
    check('the focus stayed in the box', await page.evaluate(() => document.activeElement?.id === 'aiInput'));
    // A pasted sentence, as the browser sends a paste: beforeinput, then input.
    const paste = (text, keep = '') =>
      page.evaluate(([t, k]) => {
        const el = document.getElementById('aiInput');
        el.focus();
        el.value = k;
        el.setSelectionRange(k.length, k.length);
        el.dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertFromPaste', bubbles: true, cancelable: true }));
        el.setRangeText(t, k.length, k.length, 'end');
        el.dispatchEvent(new InputEvent('input', { inputType: 'insertFromPaste', bubbles: true }));
      }, [text, keep]);
    await clearBox(page, '#aiInput');
    await paste('police ne fir nahi likhi ');
    const pasted = await settled(page, '#aiInput');
    check('a pasted sentence is written in Hindi', pasted === 'पुलिस ने एफआईआर नहीं लिखी ', pasted);
    // Pasted after text the reader left in Roman (the अ/A switch was off for it): only the paste is written.
    await clearBox(page, '#aiInput');
    await paste('dahej maanga ', 'mera naam Ravi ');
    const pastedAfter = await settled(page, '#aiInput');
    check('a paste is written from where it went in', pastedAfter.replace(/ँ/g, 'ं') === 'mera naam Ravi दहेज मांगा ', pastedAfter);
    // A word typed in the middle.
    await clearBox(page, '#aiInput');
    await typeInto(page, '#aiInput', 'police ne complaint nahi likhi ');
    const at = (await page.inputValue('#aiInput')).indexOf('ने ') + 3;
    await page.evaluate((n) => document.getElementById('aiInput').setSelectionRange(n, n), at);
    await page.keyboard.type('meri ', { delay: 60 });
    const middle = await settled(page, '#aiInput');
    check('a word typed in the middle', middle === 'पुलिस ने मेरी शिकायत नहीं लिखी ', middle);
    // The अ/A switch off: nothing converted, nothing sent to Google.
    await clearBox(page, '#aiInput');
    await page.click('#aiScript');
    const sentBefore = log.google.length;
    const off = await typeInto(page, '#aiInput', 'dahej mrityu ');
    check('अ/A off: left as typed, nothing sent to Google', off === 'dahej mrityu ' && log.google.length === sentBefore, `${off} (${log.google.length - sentBefore} requests)`);
    await page.click('#aiScript');
    // The topbar box: English as typed, Hinglish in Hindi.
    await clearBox(page, '#siteSearch');
    await page.keyboard.type('what is the punishment for murder', { delay: 50 });
    await page.waitForTimeout(1500);
    const topEnglish = await page.inputValue('#siteSearch');
    const topRows = await suggestionTexts(page, '#suggestList');
    check('topbar: an English question stays as typed and finds हत्या', topEnglish === 'what is the punishment for murder' && topRows.some((r) => r.includes('हत्या')), `${topEnglish} → ${topRows.slice(0, 3).join(' | ')}`);
    await clearBox(page, '#siteSearch');
    const topHinglish = await typeInto(page, '#siteSearch', 'dahej mrityu ');
    check('topbar: Hinglish in Hindi', topHinglish === 'दहेज मृत्यु ', topHinglish);
    check('no errors', log.errors.length === 0, log.errors.join(' | '));
    await context.close();
    // A paste while a word typed before it still waits for a slow Google: the whole paste is written.
    {
      const { context, page } = await open(browser, '/bns/80/', { slowGoogle: 800 });
      await showPanel(page);
      await page.click('#aiInput');
      await page.waitForTimeout(1500);
      await page.keyboard.type('mujhe ', { delay: 40 });
      await page.evaluate(() => {
        const el = document.getElementById('aiInput');
        const at = el.value.length;
        el.dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertFromPaste', bubbles: true, cancelable: true }));
        el.setRangeText('bail chahiye kya karu ', at, at, 'end');
        el.dispatchEvent(new InputEvent('input', { inputType: 'insertFromPaste', bubbles: true }));
      });
      const v = await settled(page, '#aiInput', 2500, 30_000);
      check('a paste while Google is slow: every pasted word written', !/[A-Za-z]/.test(v), v);
      await context.close();
    }
  },

  // 3. The conversation (the Worker faked: answers of a known length), then a follow-up live.
  async 3(browser) {
    group = '3 conversation';
    for (const [label, options] of [
      ['1440', { viewport: { width: 1440, height: 900 } }],
      ['1100-drawer', { viewport: { width: 1100, height: 800 } }],
      ['phone-landing', { device: 'Galaxy S8', url: '/' }],
      ['phone-drawer', { device: 'Galaxy S8' }],
    ]) {
      const { context, page, log } = await open(browser, options.url ?? '/bns/80/', { ...options, ask: 'fake', consent: false });
      await showPanel(page);
      check(`${label}: no introduction or privacy line above the box`, (await page.$$('#assistant .ai-note, #assistant .ai-privacy')).length === 0);
      // Desktop: the ready questions under the empty box, seen before any tap (PR AF; the user's ask,
      // 2026-12-19). Phones: none (the user's word, space is short), and पूछें on the empty box asks the
      // placeholder's example ("select the उदाहरण text and send").
      const phone = label.startsWith('phone');
      const starters = await readyTexts(page, 'start');
      let first;
      if (phone) {
        check(`${label}: no ready questions on a phone (PR AF)`, !(await page.isVisible('#aiReady')), starters.join(' | '));
        await page.focus('#aiInput');
        await page.keyboard.press('Enter');
        await page.waitForTimeout(500);
        check(`${label}: Enter on the empty box sends nothing`, log.ask.length === 0 && (await answers(page)) === 0);
        first = await send(page);
        check(`${label}: पूछें on the empty box asks the placeholder's example (PR AF)`, log.ask.at(-1)?.q === 'पुलिस मेरी शिकायत पर FIR दर्ज नहीं कर रही', log.ask.at(-1)?.q ?? 'nothing sent');
      } else {
        check(`${label}: ready questions under the box before any tap (PR AF)`, starters.length >= 3 && (await page.isVisible('#aiReady .ai-ready-q')), starters.join(' | '));
        // A tap puts the question in the box and sends nothing; the box has the focus, no list over it.
        const askedBefore = log.ask.length;
        await page.click('#aiReady [data-ready="start"] .ai-ready-q >> nth=0');
        await page.waitForTimeout(700);
        const filled = await page.evaluate(() => ({
          value: document.getElementById('aiInput').value,
          focused: document.activeElement?.id,
          readyHidden: document.getElementById('aiReady').hidden,
          listHidden: document.getElementById('aiSuggest').hidden,
        }));
        check(`${label}: a ready question fills the box, sends nothing, hides the others (PR AF)`, filled.value === starters[0] && log.ask.length === askedBefore && filled.focused === 'aiInput' && filled.readyHidden && filled.listHidden, JSON.stringify(filled));
        // The box edits it as any text; emptied, the ready questions come back and no list opens over them.
        await page.keyboard.press('End');
        await page.keyboard.type(' अभी', { delay: 40 });
        await page.waitForTimeout(400);
        const edited = await page.inputValue('#aiInput');
        check(`${label}: the filled question can be changed (PR AF)`, edited.startsWith(starters[0]) && edited.endsWith('अभी'), edited);
        await clearBox(page, '#aiInput');
        await page.waitForTimeout(1200);
        const again = await readyTexts(page, 'start');
        check(`${label}: the box emptied, the ready questions again and no list (PR AF)`, JSON.stringify(again) === JSON.stringify(starters) && (await page.isHidden('#aiSuggest')), again.join(' | '));
        await page.fill('#aiInput', 'मेरे भाई ने मुझे सिर पर मारा');
        first = await send(page);
      }
      check(`${label}: no notice before the first question, it goes at once (PR T)`, !first.consent);
      check(`${label}: the mic in the AI box and the topbar box, where the browser can listen`, await page.evaluate(() => !('SpeechRecognition' in window || 'webkitSpeechRecognition' in window) || (!document.getElementById('aiMic').hidden && !document.getElementById('searchMic').hidden)));
      const a = await layout(page);
      check(`${label}: the whole answer, no scrollbar of its own`, a.logOverflow === 'visible' && !a.logScrolls, JSON.stringify(a));
      check(`${label}: the question at the top of the pane (or just under the panel's title)`, atTop(a), JSON.stringify(a));
      check(`${label}: the box goes on with the conversation`, a.placeholder === NEXT_PLACEHOLDER && a.rows === 3 && a.chatting, JSON.stringify(a));
      if (label === '1440') check(`${label}: the box has the focus again`, a.focused);
      await snap(page, `${label}-answer`);
      // The box and पूछें are reachable under a long answer.
      const reach = await uncovered(page);
      check(`${label}: the box and पूछें reachable after a long answer`, reach.every((u) => u.ok), JSON.stringify(reach));
      if (phone) {
        // No follow-ups on a phone; पूछें on the empty box asks the conversation's example.
        check(`${label}: no follow-up buttons on a phone (PR AF)`, !(await page.isVisible('#aiReady')));
      } else {
        const next = await readyTexts(page, 'next');
        check(`${label}: under the empty box, what usually comes next (PR AF: ready, before any tap)`, JSON.stringify(next) === JSON.stringify(FOLLOW_UPS) && (await readyTexts(page, 'start')).length === 0, next.join(' | '));
        // Seen, not only in the page: the box sits at the bottom of the pane after an answer; a tap in it
        // brings the ready questions under its buttons into sight (the UAT's first run found the old list
        // opening out of sight).
        await page.click('#aiInput');
        await page.waitForTimeout(500);
        const list = await inView(page, '#aiReady');
        const box = await inView(page, '#aiInput');
        check(`${label}: the follow-ups in sight, the box too`, list.ok && box.ok && (await page.isHidden('#aiSuggest')), JSON.stringify({ list, box }));
        await snap(page, `${label}-follow-ups`);
        await page.click('#aiReady [data-ready="next"] .ai-ready-q >> nth=0');
      }
      const followUp = await send(page);
      const f = await layout(page);
      check(`${label}: the follow-up's question at the top of the pane`, atTop(f), JSON.stringify(f));
      await snap(page, `${label}-follow-up-answer`);
      const body = log.ask.at(-1);
      check(`${label}: a follow-up is sent with the conversation, no notice`, !followUp.consent && body.q === FOLLOW_UPS[0] && body.history?.length === 2 && body.history[0].role === 'user' && body.history[1].role === 'bot', JSON.stringify({ q: body.q, history: body.history?.map((t) => t.role) }));
      if (label === '1440') {
        await page.fill('#aiInput', 'दहेज मांग रहे हैं');
        await send(page);
        check('a third question: four turns sent', log.ask.at(-1).history?.length === 4);
        // A reload keeps the chat, and where the reader was.
        await page.reload({ waitUntil: 'load' });
        await page.waitForTimeout(800);
        const r = await layout(page);
        check('a reload keeps the chat', r.messages === 6 && r.chatting && r.placeholder === NEXT_PLACEHOLDER, JSON.stringify(r));
        // Links open the right pages.
        // (A helpline is a tel: link since the gap hunt, 2026-12-17: only the site's pages are fetched.)
        const hrefs = await page.$$eval('#aiLog .ai-msg.bot a', (as) => [...new Set(as.map((a) => a.getAttribute('href')))].filter((h) => !/^tel:/.test(h)));
        const statuses = [];
        for (const href of hrefs) statuses.push(`${href} ${(await page.request.get(new URL(href, BASE).href)).status()}`);
        check('every link in the answers opens its page', hrefs.length > 0 && statuses.every((s) => s.endsWith(' 200')), statuses.join(', '));
        const voice = await page.evaluate(() => speechSynthesis.getVoices().some((v) => v.lang.toLowerCase().startsWith('hi')));
        const listen = await page.$$eval('#aiLog .ai-listen', (bs) => bs.map((b) => b.hidden));
        check('"सुनें" only where a Hindi voice exists', listen.every((hidden) => hidden === !voice), `voice ${voice}, hidden ${listen.join(',')}`);
        // Clearing starts afresh.
        await page.click('#aiClear');
        await page.waitForTimeout(300);
        const c = await layout(page);
        await page.click('#aiInput');
        await page.waitForTimeout(500);
        const afresh = await readyTexts(page, 'start');
        check('"बातचीत मिटाएं": the box as it was', c.messages === 0 && !c.chatting && c.placeholder.startsWith(FIRST_PLACEHOLDER) && c.rows === 6, JSON.stringify(c));
        check('"बातचीत मिटाएं": the starters again', JSON.stringify(afresh) === JSON.stringify(starters), `${afresh.join(' | ')} / ${starters.join(' | ')}`);
        await snap(page, 'cleared');
      }
      check(`${label}: no errors`, log.errors.length === 0, log.errors.join(' | '));
      await context.close();
    }
    // "etc." at the very end stays as typed when the question is sent (the last word is written first).
    {
      const { context, page, log } = await open(browser, '/bns/80/', { ask: 'fake' });
      await showPanel(page);
      await page.click('#aiInput');
      await page.waitForTimeout(1500);
      await page.keyboard.type('mujhe aadhar, pan etc.', { delay: 50 });
      await send(page);
      const sent = log.ask.at(-1)?.q ?? '';
      check('"etc." at the end is sent as typed', sent.endsWith(' etc.') && /[\u0900-\u097F]/.test(sent), sent);
      await context.close();
    }
    // Dark mode.
    {
      const { context, page } = await open(browser, '/bns/80/', { ask: 'fake', dark: true });
      await showPanel(page);
      await page.fill('#aiInput', 'मेरे भाई ने मुझे सिर पर मारा');
      await send(page);
      await snap(page, 'dark');
      check('dark mode: the page is dark', (await page.getAttribute('html', 'data-theme')) === 'dark');
      await context.close();
    }
    // The answer in the front page's lede's colour, font, size and spacing, its links too and underlined
    // (PR AF; the user's ask, 2026-12-19, desktop and phone), in both themes.
    for (const [label, options] of [
      ['1440 dark', { viewport: { width: 1440, height: 900 }, dark: true }],
      ['1440 light', { viewport: { width: 1440, height: 900 } }],
      ['phone dark', { device: 'Galaxy S8', dark: true }],
      ['phone light', { device: 'Galaxy S8' }],
    ]) {
      const { context, page, log } = await open(browser, '/', { ...options, ask: 'fake' });
      await showPanel(page);
      await page.fill('#aiInput', 'मेरे भाई ने मुझे सिर पर मारा');
      await send(page);
      const look = await page.evaluate(() => {
        const pick = (el) => {
          const s = getComputedStyle(el);
          return { color: s.color, font: s.fontFamily, size: s.fontSize, line: s.lineHeight, underline: s.textDecorationLine };
        };
        const answer = [...document.querySelectorAll('#aiLog .ai-msg.bot:not(.pending)')].at(-1);
        return {
          lede: pick(document.querySelector('.landing-lede')),
          answer: pick(answer),
          link: pick(answer.querySelector('a')),
          listed: pick(answer.querySelector('.ai-links a')),
        };
      });
      const { lede, answer, link, listed } = look;
      check(`${label}: the answer in the lede's colour, font, size and spacing (PR AF)`, ['color', 'font', 'size', 'line'].every((k) => answer[k] === lede[k]), JSON.stringify({ lede, answer }));
      check(`${label}: its links in the lede's colour, underlined (PR AF)`, [link, listed].every((l) => l.color === lede.color && l.underline.includes('underline')), JSON.stringify({ link, listed }));
      await snap(page, `answer-look-${label.replace(' ', '-')}`);
      check(`${label}: answer look, no errors`, log.errors.length === 0, log.errors.join(' | '));
      await context.close();
    }
    // A first visit, with no theme saved: dark (the default since PR Q).
    {
      const { context, page } = await open(browser, '/bns/80/', { ask: 'fake', setTheme: false });
      check('a first visit is dark', (await page.getAttribute('html', 'data-theme')) === 'dark');
      await context.close();
    }
    // The reader goes elsewhere while the answer is written: the focus stays where they put it, and a
    // screen reader still hears that the answer came (sent with the button, as with Enter).
    {
      const { context, page, log } = await open(browser, '/bns/80/', { ask: 'slow' });
      await showPanel(page);
      await page.fill('#aiInput', 'मेरे भाई ने मुझे सिर पर मारा');
      await page.click('#aiSend');
      await page.waitForTimeout(400);
      await page.click('#siteSearch');
      await page.waitForFunction(() => document.querySelectorAll('#aiLog .ai-msg.bot:not(.pending)').length > 0, null, { timeout: 15_000 });
      await page.waitForTimeout(500);
      const where = await page.evaluate(() => ({ focus: document.activeElement?.id, status: document.getElementById('aiStatus')?.textContent }));
      check('the focus stays in the search box the reader went to', where.focus === 'siteSearch', JSON.stringify(where));
      check('"उत्तर आ गया" for a screen reader, sent with the button', where.status === 'उत्तर आ गया', JSON.stringify(where));
      check('slow answer: no errors', log.errors.length === 0, log.errors.join(' | '));
      await context.close();
    }
    {
      const { context, page } = await open(browser, '/bns/80/', { ask: 'fake' });
      await showPanel(page);
      await page.fill('#aiInput', 'मेरे भाई ने मुझे सिर पर मारा');
      await send(page);
      const status = await page.textContent('#aiStatus');
      check('"उत्तर आ गया" when the focus comes back to the box', status === 'उत्तर आ गया', status ?? '');
      await context.close();
    }
    // The live Worker: a follow-up reads the conversation (on a local build, the Worker deployed now:
    // a change to the Worker passes here only once it is merged and deployed).
    {
      const { context, page, log } = await open(browser, '/bnss/');
      await showPanel(page);
      await page.fill('#aiInput', 'मेरे भाई ने मुझे सिर पर मारा');
      await send(page);
      await page.fill('#aiInput', 'इसमें सज़ा कितनी है?');
      await send(page);
      const ids = await page.$$eval('#aiLog .ai-msg.bot:last-child a', (as) => as.map((a) => a.getAttribute('href')));
      check('live: the follow-up "इसमें सज़ा कितनी है?" is answered from the hurt sections', ids.some((h) => /\/bns\/11[578]\//.test(h)), ids.join(' '));
      await snap(page, 'live-follow-up', { fullPage: false });
      check('live: no errors', log.errors.length === 0, log.errors.join(' | '));
      await context.close();
    }
  },

  // 4. Answers, live: real questions, each judged against the sections it should cite.
  async 4() {
    group = '4 answers';
    if (!QUALITY) return check('skipped (QUALITY=0)', true);
    // want: the sections it should cite (one is enough); also: other Acts it may cite (the First
    // Schedule's row, another marriage law); not: sections it must not cite; info: a question asking
    // how something works, so no first step is due; page: asked there; english: asked in English.
    const questions = [
      { q: 'पुलिस मेरी FIR दर्ज नहीं कर रही', want: ['bnss/173', 'bnss/175'] },
      { q: 'जमानत कैसे मिलेगी?', want: ['bnss/478', 'bnss/480', 'bnss/483'] },
      { q: 'अग्रिम जमानत कैसे मिलती है?', want: ['bnss/482'] },
      { q: 'पुलिस रात में मेरी बहन को गिरफ्तार करने आई है', want: ['bnss/43', 'bnss/35'] },
      { q: 'मेरे भाई ने मुझे सिर पर मारा', want: ['bns/115', 'bns/117', 'bns/118'], also: ['bnss'] },
      { q: 'उसने चाकू से हमला किया', want: ['bns/118', 'bns/109', 'bns/115'], also: ['bnss'] },
      // BNSS 126 (a bond to keep the peace), not 125 (the same after a conviction).
      { q: 'वह जान से मारने की धमकी दे रहा है', want: ['bns/351'], also: ['bnss'], not: ['bnss/125'] },
      { q: 'मेरा मोबाइल चोरी हो गया', want: ['bns/303'], also: ['bnss'] },
      { q: 'रास्ते में बाइक वाले ने चेन छीन ली', want: ['bns/304'], also: ['bnss'] },
      { q: 'ऑनलाइन ठगी में मेरे खाते से पैसे कट गए', want: ['bns/318', 'bns/319'], also: ['bnss'] },
      { q: 'मेरा चेक बाउंस हो गया', want: ['nia/138', 'nia/142'] },
      { q: 'ससुराल वाले दहेज मांग रहे हैं', want: ['bns/80', 'dpa/3', 'dpa/4', 'bns/85'], also: ['bnss', 'pwdva'] },
      { q: 'पति और सास मुझे परेशान करते हैं, क्रूरता करते हैं', want: ['bns/85', 'bns/86', 'pwdva/12'], also: ['bnss'] },
      { q: 'घरेलू हिंसा की शिकायत कैसे करें?', want: ['pwdva/12', 'pwdva/18', 'pwdva/19'] },
      { q: 'पति खर्चा नहीं देता', want: ['bnss/144', 'hma/24', 'hma/25'], also: ['pwdva'] },
      { q: 'तलाक कैसे लें?', want: ['hma/13', 'hma/13B'], also: ['sma', 'bnss'], info: true },
      { q: 'बच्चे की कस्टडी कैसे मिलेगी?', want: ['gwa/7', 'gwa/17'], also: ['hma'] },
      { q: 'पड़ोसी ने मेरी जमीन पर कब्जा कर लिया', want: ['cpc/order-39/rule-1', 'sra/6', 'bns/329'], also: ['bnss'] },
      { q: 'जमीन की रजिस्ट्री कैसे होती है?', want: ['rega/17', 'tpa/54'], info: true },
      { q: 'यह कानून किस पर लागू होता है?', want: ['bnss/1', 'bnss/4'], page: '/bnss/', info: true },
      { q: 'my brother hit me on the head', want: ['bns/115', 'bns/117', 'bns/118'], also: ['bnss'], english: true },
      { q: 'police is not registering my complaint', want: ['bnss/173', 'bnss/175'], english: true },
    ];
    // An Act's old pair is always fine: the old law still applies to what happened before 1 July 2024.
    const PAIR = { bns: 'ipc', bnss: 'crpc', bsa: 'iea' };
    const acts = (ids, also = []) => new Set([...ids.map((id) => id.split('/')[0]), ...also].flatMap((a) => (PAIR[a] ? [a, PAIR[a]] : [a])));
    const lines = [];
    for (const { q, want, also, not = [], info, page, english } of questions) {
      const response = await fetch(ASK_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: SITE }, body: JSON.stringify({ q, page, hints: [], history: [] }) });
      const data = await response.json().catch(() => ({}));
      const ids = (data.links ?? []).map((l) => l.id);
      const right = ids.filter((id) => want.includes(id));
      const allowed = acts(want, also);
      const stray = ids.filter((id) => !allowed.has(id.split('/')[0]) || not.includes(id));
      const answer = data.answer ?? '';
      const hindi = (answer.match(/[ऀ-ॿ]/g) ?? []).length / Math.max(1, (answer.match(/\p{L}/gu) ?? []).length);
      const problems = [
        data.mode !== 'ai' && `mode ${data.mode} (${data.reason})`,
        !right.length && `none of ${want.join(', ')} cited`,
        stray.length && `unrelated: ${stray.join(', ')}`,
        !answer.includes('15100') && 'no 15100 line',
        hindi < 0.8 && `Hindi ${Math.round(hindi * 100)}%`,
        !info && !/पहले|सबसे पहले|1\./.test(answer) && 'no first step',
        english && !/^\s*आपका प्रश्न:/.test(answer) && 'English: no "आपका प्रश्न:" line',
        !english && /^\s*आपका प्रश्न:/.test(answer) && 'Hindi: an "आपका प्रश्न:" line',
      ].filter(Boolean);
      check(`"${q}"${page ? ` on ${page}` : ''}`, problems.length === 0, problems.length ? `${problems.join('; ')} — cited ${ids.join(' ')}` : `cited ${ids.join(' ')}`);
      lines.push(`### ${q}\n\ncited: ${ids.join(', ') || '(none)'} · mode ${data.mode}\n\n${answer}\n`);
    }
    fs.writeFileSync(path.join(OUT, 'answers.md'), `# The answers (${new Date().toISOString()})\n\n${lines.join('\n')}`);
  },

  // 5. When something fails.
  async 5(browser) {
    group = '5 failures';
    {
      const { context, page, log } = await open(browser, '/bns/80/', { blockGoogle: true });
      await showPanel(page);
      const v = await typeInto(page, '#aiInput', 'mera bhai ne mujh per jan leva hamla kiya ');
      check("Google's typing blocked: the site's own converter writes it", !/[A-Za-z]/.test(v) && v.startsWith('मेरा भाई ने'), v);
      check('Google blocked: no errors', log.errors.length === 0, log.errors.join(' | '));
      await context.close();
    }
    {
      const { context, page } = await open(browser, '/bns/80/', { ask: 'down' });
      await showPanel(page);
      await page.fill('#aiInput', 'दहेज मांग रहे हैं');
      await send(page);
      const text = await page.textContent('#aiLog .ai-msg.bot:last-child');
      check('the Worker down: a line saying so', /जुड़ नहीं सके/.test(text) && (await page.isEnabled('#aiSend')), text);
      await snap(page, 'worker-down');
      await context.close();
    }
    {
      const { context, page } = await open(browser, '/bns/80/', { ask: 'quota' });
      await showPanel(page);
      await page.fill('#aiInput', 'मेरे भाई ने मुझे सिर पर मारा');
      await send(page);
      const links = await page.$$eval('#aiLog .ai-msg.bot:last-child a', (as) => as.map((a) => a.getAttribute('href')));
      check('sections only (the day\'s quota used): the sections listed', links.some((h) => h.includes('/bns/115/')), links.join(' '));
      await context.close();
    }
    {
      const { context, page, log } = await open(browser, '/', { device: 'Galaxy S8', slow: true });
      await showPanel(page);
      const t0 = Date.now();
      await typeInto(page, '#aiInput', 'police ne meri complaint nahi likhi ', 90);
      // The words are written once the word list has come (about 300 KB at 400 kbps): wait for it.
      await page.waitForFunction(() => !/[A-Za-z]/.test(document.getElementById('aiInput').value), null, { timeout: 30_000 }).catch(() => {});
      const v = await settled(page, '#aiInput');
      check(`a slow phone (4× CPU, 400 kbps): every word in Hindi (${Math.round((Date.now() - t0) / 1000)} s)`, v === 'पुलिस ने मेरी शिकायत नहीं लिखी ', v);
      await snap(page, 'slow-phone');
      check('slow phone: no errors', log.errors.length === 0, log.errors.join(' | '));
      await context.close();
    }
  },

  // 6. Layout, at the widths readers use.
  async 6(browser) {
    group = '6 layout';
    for (const [label, url, options] of [
      ['1440', '/bns/80/', { viewport: { width: 1440, height: 900 } }],
      ['1100-drawer', '/bns/80/', { viewport: { width: 1100, height: 800 } }],
      ['phone-landing', '/', { device: 'Galaxy S8' }],
      ['phone-section', '/bns/80/', { device: 'Galaxy S8' }],
      ['1440-dark', '/bnss/', { viewport: { width: 1440, height: 900 }, dark: true }],
    ]) {
      const { context, page, log } = await open(browser, url, { ...options, ask: 'fake' });
      await showPanel(page);
      await page.click('#aiInput');
      await page.keyboard.type('दहे', { delay: 60 });
      await phraseRows(page);
      const u = await uncovered(page);
      check(`${label}: suggestions open, nothing covers the box or पूछें`, (await page.isVisible('#aiSuggest')) && u.every((x) => x.ok), JSON.stringify(u));
      await snap(page, `${label}-suggestions`);
      await page.keyboard.press('Escape');
      await clearBox(page, '#aiInput');
      await page.fill('#aiInput', 'मेरे भाई ने मुझे सिर पर मारा');
      await send(page);
      const a = await layout(page);
      check(`${label}: the whole answer, the question at the top`, !a.logScrolls && atTop(a), JSON.stringify(a));
      await snap(page, `${label}-answer`);
      check(`${label}: no errors`, log.errors.length === 0, log.errors.join(' | '));
      await context.close();
    }
  },

  // 7. Basics: every button of the panel has a name; the focus shows.
  async 7(browser) {
    group = '7 basics';
    const { context, page } = await open(browser, '/bns/80/');
    await showPanel(page);
    const unnamed = await page.$$eval('#assistant button', (bs) => bs.filter((b) => !b.hidden && !(b.textContent.trim() || b.getAttribute('aria-label') || b.title)).map((b) => b.id || b.className));
    check('every button of the panel has a name', unnamed.length === 0, unnamed.join(', '));
    await page.focus('#aiInput');
    const ring = await page.$eval('#aiInput', (el) => {
      const s = getComputedStyle(el);
      return s.boxShadow !== 'none' || (s.outlineStyle !== 'none' && s.outlineWidth !== '0px');
    });
    check('the box shows its focus', ring);
    await page.keyboard.press('Tab');
    const next = await page.evaluate(() => document.activeElement?.id);
    check('Tab moves on from the box to its buttons', next === 'aiScript' || next === 'aiMic' || next === 'aiSend', next);
    await context.close();
  },
  // 8. PR V (the user's asks, 2026-12-17): the black and copper header with its logo, the plain header
  // (PR Y: it scrolls away with the page), the phone front page's search typed in place, its order,
  // spoken search opening the top row, the AI सहायक asking on a pause, the copper lines between the panes.
  async 8(browser) {
    group = '8 header, scroll, phone search, voice';
    const fake = () => {
      class R {
        constructor() { window.__r = this; }
        start() {}
        stop() {}
        abort() {}
      }
      window.__emit = (t, final) => window.__r?.onresult?.({ results: [Object.assign([{ transcript: t }], { isFinal: final })] });
      window.__end = () => window.__r?.onend?.();
      window.SpeechRecognition = R;
      window.webkitSpeechRecognition = R;
    };
    for (const dark of [true, false]) {
      const { context, page, log } = await open(browser, '/', { dark });
      const label = dark ? 'dark' : 'light';
      const look = await page.evaluate(() => ({
        bar: getComputedStyle(document.querySelector('.topbar')).backgroundColor,
        brand: getComputedStyle(document.querySelector('.brand-mark')).color,
        logo: Boolean(document.querySelector('.brand-mark svg.brand-logo')),
        line: getComputedStyle(document.querySelector('.rail-left')).borderRightColor,
      }));
      check(`${label}: a warm black header, the name and logo in the logo's copper (PR W)`, look.bar === 'rgb(11, 7, 5)' && look.brand === 'rgb(205, 138, 94)' && look.logo, JSON.stringify(look));
      const deskMic = await page.evaluate(() => getComputedStyle(document.getElementById('aiMic')).borderTopColor);
      check(`${label}: the desktop keeps the accent on the AI mic`, /129, 140, 248|79, 70, 229/.test(deskMic), deskMic);
      check(`${label}: a copper line between the panes`, /205|0\.8|201, 154, 122/.test(look.line), look.line);
      // No copper fills (PR W): the selected tab and the pressed अ/A are warm black with a copper ring.
      const fills = await page.evaluate(() => [
        getComputedStyle(document.querySelector('.highlights-tab[aria-selected="true"]')).backgroundColor,
        getComputedStyle(document.querySelector('.topbar .search-script[aria-pressed="true"]') ?? document.body).backgroundColor,
      ]);
      check(`${label}: no copper fills (the selected tab, the pressed अ/A)`, fills.every((c) => !c.startsWith('rgb(205, 138, 94') && !c.startsWith('rgb(232, 172, 140') && !c.startsWith('rgb(224, 160, 124')), fills.join(' · '));
      const order = await page.evaluate(() => [...document.querySelector('.landing').children].filter((e) => getComputedStyle(e).display !== 'none').map((e) => e.className.split(' ')[0]));
      check(`${label}: / title, then बड़े बदलाव, then मुख्य कानून`, order.indexOf('highlights') > 0 && order.indexOf('highlights') < order.indexOf('landing-acts-title'), order.join(' > '));
      await snap(page, `${label}-home`);
      // A plain header (PR Y, as on manzill.com): it scrolls away with the page and stays away; the rails
      // stick at the screen's top.
      await page.goto(`${BASE}/bns/103/`, { waitUntil: 'load' });
      const head = await page.evaluate(() => getComputedStyle(document.querySelector('.topbar')).position);
      check(`${label}: the header is a plain one (not sticky)`, head !== 'sticky' && head !== 'fixed', head);
      await page.mouse.move(800, 500);
      await page.mouse.wheel(0, 500);
      await page.waitForTimeout(600);
      const away = await page.evaluate(() => ({ y: scrollY, bottom: Math.round(document.querySelector('.topbar').getBoundingClientRect().bottom), rail: Math.round(document.querySelector('.rail-left').getBoundingClientRect().top) }));
      // Since PR AB the list scrolls with the page too (no scroll of its own; the user's ask, 2026-12-18).
      check(`${label}: the page scrolls, the header and the list go with it`, away.y > 100 && away.bottom <= 0 && away.rail < 0, JSON.stringify(away));
      await page.mouse.wheel(0, -60);
      await page.waitForTimeout(600);
      const still = await page.evaluate(() => Math.round(document.querySelector('.topbar').getBoundingClientRect().bottom));
      check(`${label}: a small scroll up does not bring the header back`, still <= 0, still);
      // On an Act whose entry sits at the list's end, nothing flickers: the header just scrolls.
      await page.goto(`${BASE}/gca/3/`, { waitUntil: 'load' });
      await page.waitForTimeout(800);
      await page.mouse.move(800, 500);
      for (let i = 0; i < 5; i++) {
        await page.mouse.wheel(0, 200);
        await page.waitForTimeout(150);
      }
      await page.waitForTimeout(700);
      const gca = await page.evaluate(() => ({ y: scrollY, bottom: Math.round(document.querySelector('.topbar').getBoundingClientRect().bottom) }));
      check(`${label}: /gca/3/ scrolls with the header gone`, gca.y > 300 && gca.bottom <= 0, JSON.stringify(gca));
      check(`${label}: no errors`, log.errors.length === 0, log.errors.join(' | '));
      await context.close();
    }
    {
      const { context, page, log } = await open(browser, '/', { device: 'Galaxy S8', dark: true });
      const ph = await page.evaluate(() => ({
        width: innerWidth,
        inPage: Boolean(document.querySelector('.landing #siteSearch')),
        toggle: getComputedStyle(document.getElementById('searchToggle')).display,
        order: [...document.querySelector('.landing').children].filter((e) => getComputedStyle(e).display !== 'none').map((e) => e.className.split(' ')[0]),
      }));
      check('phone /: the page is the screen\'s width', ph.width === 360, ph.width);
      check('phone /: the search box is in the page, no search button in the header', ph.inPage && ph.toggle === 'none', JSON.stringify(ph));
      const o = ph.order;
      check('phone /: search, AI सहायक, बड़े बदलाव, मुख्य कानून', o.indexOf('landing-search-row') < o.indexOf('landing-assistant') && o.indexOf('landing-assistant') < o.indexOf('highlights') && o.indexOf('highlights') < o.indexOf('landing-acts-title'), o.join(' > '));
      await page.tap('#siteSearch');
      await typeInto(page, '#siteSearch', 'dahej ');
      await page.waitForTimeout(1500);
      const typed = await page.evaluate(() => {
        const box = document.getElementById('siteSearch').getBoundingClientRect();
        const panel = document.getElementById('suggestPanel');
        return { open: !panel.hidden, under: panel.getBoundingClientRect().top >= box.bottom - 1, second: Boolean(document.querySelector('.topbar #siteSearch')), width: innerWidth };
      });
      check('phone /: typing in place, the list under the box, no second box', typed.open && typed.under && !typed.second && typed.width === 360, JSON.stringify(typed));
      // Read after the box's .15 s transition each way.
      const ring = { on: await page.evaluate(() => getComputedStyle(document.getElementById('siteSearch')).boxShadow) };
      await page.evaluate(() => document.getElementById('siteSearch').blur());
      await page.waitForTimeout(400);
      ring.off = await page.evaluate(() => getComputedStyle(document.getElementById('siteSearch')).boxShadow);
      await page.evaluate(() => document.getElementById('siteSearch').focus());
      await page.waitForTimeout(400);
      check('phone /: the box shows its focus (its ring differs focused and not)', ring.on !== ring.off, JSON.stringify(ring));
      const layer = await page.evaluate(() => Number(getComputedStyle(document.getElementById('suggestPanel')).zIndex) < Number(getComputedStyle(document.querySelector('.topbar')).zIndex));
      check('phone /: the list stays under the header', layer);
      await snap(page, 'phone-typing');
      await page.goto(`${BASE}/bns/103/`, { waitUntil: 'load' });
      const cdp = await context.newCDPSession(page);
      const swipe = async (dy) => {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 180, y: 400 }] });
        for (let i = 1; i <= 10; i++) {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 180, y: 400 - i * dy }] });
          await page.waitForTimeout(16);
        }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await page.waitForTimeout(700);
      };
      // No header on phones (PR AA, the user's ask, 2026-12-17): the page starts with its own first line,
      // the 🔍 and AI buttons at its right.
      const top = await page.evaluate(() => ({
        head: Math.round(document.querySelector('.topbar').getBoundingClientRect().height),
        brand: Boolean(document.querySelector('.topbar .brand')?.offsetParent),
        tools: [...document.querySelectorAll('.page-tool')].filter((b) => b.offsetParent).map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), Math.round(r.top)]; }),
      }));
      check('phone: no header; ☰, 🔍 and AI at the top, 44 px (PR AB)', top.head === 0 && !top.brand && top.tools.length === 3 && top.tools.every(([w, h, t]) => w >= 44 && h >= 44 && t < 40), JSON.stringify(top));
      // ☰: every Act in a drawer, closed by its × and by Back (PR AB, the user's ask, 2026-12-18).
      await page.tap('#pageNav');
      await page.waitForTimeout(400);
      const list = await page.evaluate(() => ({ open: document.getElementById('railLeft').classList.contains('is-open'), acts: document.querySelectorAll('#railLeft a.acts-link').length, close: Boolean(document.getElementById('navClose')?.offsetParent) }));
      check('phone: ☰ opens the list of all 40 Acts, with its ×', list.open && list.acts === 40 && list.close, JSON.stringify(list));
      await page.goBack();
      await page.waitForTimeout(500);
      check('phone: Back closes the list, on the same page', !(await page.evaluate(() => document.getElementById('railLeft').classList.contains('is-open'))) && page.url().endsWith('/bns/103/'), page.url());
      await swipe(30);
      const down = await page.evaluate(() => ({ y: scrollY }));
      check('phone: a swipe scrolls the page', down.y > 100, JSON.stringify(down));
      // The AI सहायक's drawer: from the AI button, closed by its ×, by Back, a strip of the page beside it.
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(300);
      await page.tap('#pageAi');
      await page.waitForTimeout(400);
      const drawer = await page.evaluate(() => ({ open: document.getElementById('railRight').classList.contains('is-open'), top: Math.round(document.getElementById('railRight').getBoundingClientRect().top), left: Math.round(document.getElementById('railRight').getBoundingClientRect().left), close: Boolean(document.getElementById('aiClose')?.offsetParent) }));
      check('phone: the AI drawer opens from the top, a strip of the page beside it, with its ×', drawer.open && drawer.top <= 2 && drawer.left >= 40 && drawer.close, JSON.stringify(drawer));
      await page.tap('#aiClose');
      await page.waitForTimeout(400);
      check('phone: its × closes it, on the same page', !(await page.evaluate(() => document.getElementById('railRight').classList.contains('is-open'))) && page.url().endsWith('/bns/103/'));
      await page.tap('#pageAi');
      await page.waitForTimeout(300);
      await page.goBack();
      await page.waitForTimeout(500);
      check('phone: Back closes the drawer first, on the same page', !(await page.evaluate(() => document.getElementById('railRight').classList.contains('is-open'))) && page.url().endsWith('/bns/103/'), page.url());
      // The 🔍: the box at the screen's top, typed in, closed by Back.
      await page.tap('#pageSearch');
      await page.waitForTimeout(300);
      const sbox = await page.evaluate(() => ({ top: Math.round(document.getElementById('siteSearch').getBoundingClientRect().top), focus: document.activeElement?.id }));
      check('phone: the 🔍 opens the box at the top, ready to type', sbox.top >= 0 && sbox.top < 40 && sbox.focus === 'siteSearch', JSON.stringify(sbox));
      await page.goBack();
      await page.waitForTimeout(500);
      check('phone: Back closes the box, on the same page', !(await page.isVisible('#siteSearch')) && page.url().endsWith('/bns/103/'), page.url());
      // The foot: the way home, every Act, the theme.
      const foot = await page.evaluate(() => [...document.querySelectorAll('.page-foot a, .page-foot button')].filter((e) => e.offsetParent).map((e) => e.textContent.trim().replace(/\s+/g, ' ')));
      check('phone: the page foot has होम, सभी 40 कानून, परिचय, गोपनीयता, संपर्क and the theme', ['होम', 'सभी 40 कानून', 'परिचय', 'गोपनीयता', 'संपर्क', 'थीम'].every((w) => foot.some((f) => f.includes(w))), foot.join(' · '));
      check('phone: no errors', log.errors.length === 0, log.errors.join(' | '));
      // The AI सहायक's mic, its core (PR W): a labelled button in the row, large on a phone.
      await page.goto(`${BASE}/`, { waitUntil: 'load' });
      const mic = await page.evaluate(() => {
        const b = document.getElementById('aiMic');
        if (!b || b.hidden) return { shown: false };
        const r = b.getBoundingClientRect();
        return { shown: true, inRow: Boolean(b.closest('.ai-controls')), h: Math.round(r.height), w: Math.round(r.width), text: b.textContent.trim() };
      });
      check('phone: the AI mic is a labelled button in the row, at least 48 px tall', !mic.shown || (mic.inRow && mic.h >= 48 && /बोलें/.test(mic.text)), JSON.stringify(mic));
      await snap(page, 'phone-ai-mic', { clip: await (await page.$('#assistant')).boundingBox() });
      // The landing box's mic turns red while it listens (review of PR V: it had stayed copper/indigo).
      await context.addInitScript(fake);
      await page.goto(`${BASE}/`, { waitUntil: 'load' });
      await page.tap('#searchMic');
      const landingRed = await page.evaluate(() => getComputedStyle(document.getElementById('searchMic')).backgroundColor);
      check('phone /: the landing mic is red while it listens', landingRed === 'rgb(220, 38, 38)', landingRed);
      // The AI mic listening on a 360 px phone: the row stays inside its card (review of PR W).
      await page.evaluate(() => document.getElementById('aiMic').scrollIntoView());
      await page.tap('#aiMic');
      await page.waitForTimeout(300);
      const wide = await page.evaluate(() => ({ page: document.documentElement.scrollWidth - innerWidth, row: (() => { const r = document.querySelector('.ai-controls'); return r.scrollWidth - r.clientWidth; })(), text: document.getElementById('aiMic').innerText.trim() }));
      check('phone: the AI mic listening fits the row', wide.page <= 0 && wide.row <= 1, JSON.stringify(wide));
      await context.close();
    }
    {
      const { context, page, log } = await open(browser, '/bns/1/', { ask: 'fake' });
      await context.addInitScript(fake);
      await page.goto(`${BASE}/bns/1/`, { waitUntil: 'load' });
      await page.click('#searchMic');
      await page.evaluate(() => window.__emit('दहेज मृत्यु', true));
      await page.waitForURL((u) => !u.pathname.endsWith('/bns/1/'), { timeout: 8000 }).catch(() => {});
      check('spoken search opens the top row', !page.url().endsWith('/bns/1/'), new URL(page.url()).pathname);
      await page.goto(`${BASE}/bns/1/`, { waitUntil: 'load' });
      await page.click('#searchMic');
      await page.evaluate(() => window.__emit('ज़ज़ज़क्ष्त्र', true));
      await page.waitForTimeout(2000);
      check('spoken search with no row stays on the page', page.url().endsWith('/bns/1/'), new URL(page.url()).pathname);
      await page.goto(`${BASE}/bns/1/`, { waitUntil: 'load' });
      await page.click('#searchMic');
      await page.evaluate(() => window.__emit('मेरे पति मुझे मारते हैं', true));
      await page.waitForTimeout(2500);
      const sentence = await page.evaluate(() => ({ path: location.pathname, open: !document.getElementById('suggestPanel').hidden }));
      check('a spoken sentence only opens the list, no page', sentence.path === '/bns/1/' && sentence.open, JSON.stringify(sentence));
      // The review of PR V: only a reference or an exact title opens by itself.
      for (const [said, want] of [
        ['आईपीसी 420', '/ipc/420/'],
        ['धारा 302', '/bns/302/'],
        ['5 साल की सजा', null],
        ['चेक बाउंस 138', null],
        ['धारा 498 ए', null],
        ['पति', null],
        ['आईईए 32', '/iea/32/'],
        ['article 21', null],
      ]) {
        await page.goto(`${BASE}/bns/1/`, { waitUntil: 'load' });
        await page.click('#searchMic');
        await page.evaluate((t) => window.__emit(t, true), said);
        await page.waitForTimeout(2500);
        const at = new URL(page.url()).pathname;
        check(`spoken "${said}": ${want ? `opens ${want}` : 'stays, the list open'}`, at === (want ?? '/bns/1/'), at);
      }
      await page.goto(`${BASE}/bns/1/`, { waitUntil: 'load' });
      await page.click('#searchMic');
      await page.evaluate(() => window.__emit('दहेज मृत्यु', true));
      await page.waitForTimeout(300);
      await page.keyboard.press('Shift');
      await page.waitForTimeout(1200);
      const stopped = await page.evaluate(() => ({ path: location.pathname, status: document.getElementById('suggestStatus').textContent, active: document.getElementById('siteSearch').getAttribute('aria-activedescendant') }));
      // On a page of no Act, a bare "धारा 302" is BNS 302 or BNSS 302: it only opens the list.
      await page.goto(`${BASE}/`, { waitUntil: 'load' });
      await page.click('#searchMic');
      await page.evaluate(() => window.__emit('धारा 302', true));
      await page.waitForTimeout(2500);
      check('spoken "धारा 302" on / stays (no Act to read it in)', new URL(page.url()).pathname === '/', new URL(page.url()).pathname);
      await page.goto(`${BASE}/bns/1/`, { waitUntil: 'load' });
      await page.click('#searchMic');
      await page.evaluate(() => window.__emit('दहेज मृत्यु', true));
      await page.waitForTimeout(300);
      await page.keyboard.press('Shift');
      await page.waitForTimeout(1200);
      const stopped2 = await page.evaluate(() => ({ path: location.pathname }));
      check('a key in the moment stops it (again, after the bare-धारा check)', stopped2.path === '/bns/1/', JSON.stringify(stopped2));
      check('a key in the moment stops it, and the status no longer says it is opening', stopped.path === '/bns/1/' && !/खुल रहा/.test(stopped.status) && !stopped.active, JSON.stringify(stopped));

      await page.evaluate(() => window.__end());
      await page.click('#searchMic');
      const red = await page.evaluate(() => getComputedStyle(document.getElementById('searchMic')).backgroundColor);
      check('the mic turns red while listening', red === 'rgb(220, 38, 38)', red);
      await page.keyboard.press('Escape');
      await page.goto(`${BASE}/bns/80/`, { waitUntil: 'load' });
      await page.click('#aiMic');
      await page.evaluate(() => {
        window.__emit('पति मारता है', true);
        window.__end();
      });
      await page.waitForTimeout(500);
      const asked = await page.evaluate(() => ({ shown: !document.getElementById('aiPause').hidden, said: document.getElementById('aiStatus').textContent }));
      check('AI सहायक: a pause asks "और कुछ जोड़ना है?"', asked.shown && /जोड़ना/.test(asked.said), JSON.stringify(asked));
      await snap(page, 'ai-pause', { clip: await (await page.$('#assistant')).boundingBox() });
      await page.click('#aiMore');
      await page.evaluate(() => {
        window.__emit('और पैसे मांगता है', true);
        window.__end();
      });
      await page.waitForTimeout(300);
      const more = await page.inputValue('#aiInput');
      check('AI सहायक: "आगे बोलें" adds to what was said', more === 'पति मारता है और पैसे मांगता है', more);
      const sentBefore = log.ask.length;
      await page.click('#aiGo');
      await page.waitForTimeout(800);
      check('AI सहायक: "पूछें" sends it and the line goes', log.ask.length === sentBefore + 1 && (await page.evaluate(() => document.getElementById('aiPause').hidden)));
      check('AI सहायक: the focus stays in the panel, not the page', await page.evaluate(() => document.activeElement !== document.body));
      check('no errors', log.errors.length === 0, log.errors.join(' | '));
      await context.close();
    }
    {
      // "क्या आप यह पूछना चाहते थे?" (PR Y): under an answer that cites nothing, the page's questions and
      // more; a tap asks it; an answer with sections shows none.
      const { context, page, log } = await open(browser, '/bns/24/', { ask: 'fake' });
      let noLinks = true;
      await page.route(ASK_URL, async (route) => {
        const request = route.request();
        if (request.method() !== 'POST') return route.continue();
        const body = JSON.parse(request.postData() ?? '{}');
        log.ask.push(body);
        const answer = noLinks
          ? { answer: 'यहां दी गई धाराओं में आपके प्रश्न से मिलती-जुलती कोई जानकारी नहीं मिली।', links: [], mode: 'ai' }
          : fakeAnswer(body);
        return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify(answer) });
      });
      await page.fill('#aiInput', 'देश में जहां कोई दिशा गयाकर प्यार');
      await page.click('#aiSend');
      await page.waitForSelector('.ai-meant:not([hidden])', { timeout: 15000 }).catch(() => {});
      const meant = await page.$$eval('.ai-meant:not([hidden]) .ai-meant-q', (bs) => bs.map((b) => b.textContent.trim()));
      check('did you mean: shown under an answer that cites nothing, with the page\'s question', meant.includes('बीएनएस धारा 24 आसान भाषा में समझाएं।') && meant.length >= 3, meant.join(' | '));
      await snap(page, 'did-you-mean', { clip: await (await page.$('#assistant')).boundingBox() });
      noLinks = false;
      const before = log.ask.length;
      await page.click('.ai-meant-q');
      await page.waitForTimeout(1500);
      check('did you mean: a tap asks it', log.ask.length === before + 1 && log.ask.at(-1).q === meant[0], JSON.stringify(log.ask.at(-1)?.q));
      const after = await page.$$eval('.ai-msg.bot', (ms) => ms.at(-1).querySelector('.ai-meant:not([hidden])') === null);
      check('did you mean: none under an answer that cites sections', after);
      check('did you mean: no errors', log.errors.length === 0, log.errors.join(' | '));
      await context.close();
    }
    {
      // While an answer is coming, a pause in speech asks nothing ("पूछें" couldn't send then).
      const { context, page } = await open(browser, '/bns/80/', { ask: 'slow' });
      await context.addInitScript(fake);
      await page.goto(`${BASE}/bns/80/`, { waitUntil: 'load' });
      await page.fill('#aiInput', 'दहेज मांग रहे हैं');
      await page.click('#aiSend');
      await page.waitForTimeout(300);
      await page.click('#aiMic');
      await page.evaluate(() => {
        window.__emit('और मारते भी हैं', true);
        window.__end();
      });
      await page.waitForTimeout(500);
      check('AI सहायक: no pause line while an answer is coming', await page.evaluate(() => document.getElementById('aiPause').hidden));
      await context.close();
    }
    // PR Z (the user's ask, 2026-12-17: "blue corners are standing out like odd colors … merge with theme"): on a
    // phone no accent border or fill, in either theme, on the home page, an Act's home and a section with its
    // ☰ drawer and dropdown open; the primary buttons the theme's text colour, the selected tab and the pressed
    // अ/A ringed in grey. A missing element fails the check, so it cannot pass on a wrong selector.
    const ACCENTS = ['129, 140, 248', '79, 70, 229', '238, 240, 254', '30, 33, 48', '165, 180, 252', '67, 56, 202'];
    const read = (sels) => sels.map(([s, keys]) => {
      const e = document.querySelector(s);
      if (!e) return [s, 'MISSING'];
      const c = getComputedStyle(e);
      return [s, keys.map((k) => c[k]).join(' | ')];
    });
    for (const dark of [true, false]) {
      const label = dark ? 'dark' : 'light';
      const { context, page } = await open(browser, '/', { device: 'Galaxy S8', dark });
      const all = [];
      const box = ['borderTopColor', 'borderLeftColor', 'backgroundColor', 'boxShadow'];
      all.push(...await page.evaluate(read, [
        ['#aiMic', box], ['#aiSend', box], ['#aiScript', box], ['#searchMic', box], ['#scriptToggle', box],
        ['.ai-head .chip', ['backgroundColor', 'color']], ['#aiDot', ['backgroundColor']],
        ['.highlights-tab[aria-selected="true"]', box], ['.highlights-list a', box],
      ]));
      await page.tap('#siteSearch');
      await page.waitForTimeout(400); // after the box's .15 s transition
      all.push(...await page.evaluate(read, [['#siteSearch', box]]));
      if (await page.evaluate(() => document.activeElement?.id) !== 'siteSearch') all.push(['#siteSearch focused', 'MISSING']);
      await page.goto(`${BASE}/bnss/`, { waitUntil: 'load' });
      all.push(...await page.evaluate(read, [['.hero-actions .btn.primary', box]]));
      await page.goto(`${BASE}/bns/103/`, { waitUntil: 'load' });
      all.push(...await page.evaluate(read, [['.doc-title .serial-chip', ['backgroundColor', 'color']], ['.counterpart-link .serial-chip', ['backgroundColor', 'color']]]));
      // Since PR AB the title's ▾ opens the Act's sections on a phone (the bar's button is gone there).
      await page.tap('.act-alt-button');
      await page.waitForTimeout(600);
      all.push(...await page.evaluate(read, [['.act-alt-button', box], ['#actPanel a.nav-link.is-current', box]]));
      await page.tap('.act-alt-button');
      await page.waitForTimeout(300);
      // And ☰ is the list of every Act: its current Act.
      await page.tap('#pageNav');
      await page.waitForTimeout(400);
      all.push(...await page.evaluate(read, [['a.nav-link.acts-link.is-current', box]]));
      await page.tap('#navClose');
      await page.waitForTimeout(300);
      // The switcher's current Act, opened, and a selected suggestion: each ringed in grey (review of PR Z).
      const ring = (sel) => { const e = document.querySelector(sel); return e ? getComputedStyle(e).boxShadow : 'MISSING'; };
      await page.goto(`${BASE}/bns/103/`, { waitUntil: 'load' });
      // The title's ▾ lists no Acts since PR AE (☰ and the left rail do): the ring is the current
      // section's in the Act's panel, on the tablet-sized page.
      await page.setViewportSize({ width: 1100, height: 800 });
      await page.goto(`${BASE}/bns/103/`, { waitUntil: 'load' });
      await page.locator('#content .act-alt-button').first().click({ timeout: 5000 }).catch(() => all.push(['the title button', 'MISSING']));
      await page.waitForTimeout(300);
      // Marked by its own background and left border (the reviewer of PR AE: "exists" alone proved nothing).
      const menuRing = await page.evaluate(() => {
        const e = document.querySelector('#actPanel .nav-link.is-current');
        if (!e) return 'MISSING';
        const cs = getComputedStyle(e);
        const plain = getComputedStyle(e.closest('li').nextElementSibling?.querySelector('.nav-link') ?? document.body);
        return cs.backgroundColor !== plain.backgroundColor && parseFloat(cs.borderLeftWidth) > 0 && cs.borderLeftColor !== plain.borderLeftColor ? 'marked' : `unmarked ${cs.backgroundColor} ${cs.borderLeftWidth} ${cs.borderLeftColor}`;
      });
      await page.keyboard.press('Escape');
      await page.setViewportSize({ width: 360, height: 740 });
      await page.goto(`${BASE}/bns/103/`, { waitUntil: 'load' });
      await page.locator('#pageSearch:visible, #searchToggle:visible, #siteSearch:visible').first().tap();
      await page.locator('#siteSearch').pressSequentially('दहेज', { delay: 60 });
      await page.waitForSelector('#suggestList [role="option"]', { timeout: 15000 }).catch(() => {});
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(200);
      const picked = '#suggestList [aria-selected="true"]';
      all.push(...await page.evaluate(read, [[picked, box]]));
      const pickRing = await page.evaluate(ring, picked);
      // (At 1100 px the switcher keeps the accent ring of the desktop: only the suggestion's grey ring is a phone's.)
      check(`phone ${label}: the selected suggestion ringed in grey; the title's panel marks the current section`, menuRing === 'marked' && /1\.5px inset/.test(pickRing), JSON.stringify({ menuRing, pickRing }));
      // A special Act's highlighted footnote: highlighted, and in the theme's grey.
      await page.goto(`${BASE}/mva/10/#fn-1`, { waitUntil: 'load' });
      const fn = await page.evaluate(() => {
        const e = document.getElementById('fn-1');
        if (!e) return { bg: 'MISSING' };
        const probe = document.createElement('i');
        probe.style.background = 'var(--bg-sunken)';
        document.body.append(probe);
        const sunken = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return { target: e.matches(':target'), bg: getComputedStyle(e).backgroundColor, sunken };
      });
      check(`phone ${label}: a special Act's footnote, when opened, is highlighted in the theme's grey`, fn.target === true && fn.bg === fn.sunken, JSON.stringify(fn));
      const bad = all.filter(([, v]) => v === 'MISSING' || ACCENTS.some((a) => v.includes(a)));
      check(`phone ${label}: no accent borders or fills (AI buttons, अ/A, mics, tabs, rows, CTA, pills, drawer, dropdown, switcher, suggestion, the box while typing)`, bad.length === 0, JSON.stringify(bad.length ? bad : all.length));
      // A chip that is a link keeps this theme's link blue (review of PR Z).
      await page.goto(`${BASE}/ndps/3/`, { waitUntil: 'load' });
      const linkChip = await page.evaluate(() => { const e = document.querySelector('.ref-chips a.chip'); return e ? getComputedStyle(e).color : 'MISSING'; });
      check(`phone ${label}: a special Act's cited-section chip keeps the link's blue`, linkChip === (dark ? 'rgb(165, 180, 252)' : 'rgb(67, 56, 202)'), linkChip);
      await page.goto(`${BASE}/`, { waitUntil: 'load' });
      const look = await page.evaluate(() => {
        const c = (s) => getComputedStyle(document.querySelector(s));
        return { send: c('#aiSend').backgroundColor, text: getComputedStyle(document.body).color, tab: c('.highlights-tab[aria-selected="true"]').boxShadow };
      });
      check(`phone ${label}: पूछें is the theme's text colour, the selected tab ringed`, look.send === look.text && /1\.5px inset/.test(look.tab), JSON.stringify(look));
      await context.close();
    }
  },

  // 9. The phone sweep (the gap hunt before the WhatsApp launch, 2026-12-17; the user: "basic functions,
  // mic, search, list pages" are what advocates will find first): four devices, the page types, both
  // themes, then what advocates type into the box and where Enter takes them. Run on every PR that
  // touches a page.
  async 9(browser) {
    group = '9 phone sweep';
    const pages = ['/', '/bnss/', '/bns/103/', '/ipc/302/', '/cpc/order-39/rule-1/', '/cpc/forms/A3-12/', '/cpc/appendix-A/', '/bsa/forms/1/', '/mva/', '/mva/10/', '/ndps/37/', '/acts/', '/about/', '/privacy/', '/connector/', '/nope/'];
    for (const [device, dark] of [['Galaxy S8', true], ['iPhone 13', false], ['Pixel 7', true], ['iPad Mini', false]]) {
      const { context, page, log } = await open(browser, '/', { device, dark });
      const bad = [];
      for (const url of pages) {
        await page.goto(`${BASE}${url}`, { waitUntil: 'load' });
        await page.waitForTimeout(300);
        const m = await page.evaluate(() => {
          const tools = [...document.querySelectorAll('.page-tool')].filter((b) => b.offsetParent);
          const small = tools.filter((b) => { const r = b.getBoundingClientRect(); return r.width < 44 || r.height < 44; }).length;
          const home = document.querySelector('.page-home');
          return {
            overflow: document.scrollingElement.scrollWidth > innerWidth + 1,
            header: Boolean(document.querySelector('.topbar .brand')?.offsetParent),
            tools: tools.length,
            want: location.pathname === '/' ? 1 : 3,
            logo: Boolean(home?.offsetParent && home.getAttribute('href') === '/' && home.querySelector('svg')),
            small,
            foot: Boolean(document.querySelector('.page-foot')?.offsetParent),
            h1: Boolean(document.querySelector('h1')),
          };
        });
        const problems = [m.overflow && 'wider than the screen', m.header && 'a header', m.tools !== m.want && `${m.tools} top buttons (want ${m.want})`, !m.logo && 'no logo linking home', m.small && 'a title button under 44 px', !m.foot && 'no page foot', !m.h1 && 'no h1'].filter(Boolean);
        if (problems.length) bad.push(`${url}: ${problems.join(', ')}`);
      }
      check(`${device}${dark ? ' dark' : ' light'}: ${pages.length} pages, no overflow, no header, ☰ and the logo (and 🔍, AI but on /), the foot`, bad.length === 0, bad.join(' | '));
      await page.goto(`${BASE}/acts/`, { waitUntil: 'load' });
      const acts = await page.evaluate(() => ({ cards: document.querySelectorAll('a.card').length, special: Boolean(document.getElementById('special')) }));
      check(`${device}: /acts/ lists all 40 Acts, the special ones at #special`, acts.cards === 40 && acts.special, JSON.stringify(acts));
      check(`${device}: no errors`, log.errors.length === 0, log.errors.join(' | '));
      await context.close();
    }
    // PR AB (the user's asks, 2026-12-18): the phone's top row, the advocate's-bands logo, the share image.
    {
      const { context, page, log } = await open(browser, '/', { device: 'Galaxy S8', dark: true });
      const row = await page.evaluate(() => ({
        search: Boolean(document.getElementById('pageSearch')),
        ai: Boolean(document.getElementById('pageAi')),
        nav: Boolean(document.getElementById('pageNav')?.offsetParent),
      }));
      check('phone /: the top row is ☰ and the logo, no 🔍 or AI (the box and the AI सहायक are below)', row.nav && !row.search && !row.ai, JSON.stringify(row));
      await page.tap('#pageNav');
      await page.waitForTimeout(400);
      const acts = await page.evaluate(() => ({ open: document.getElementById('railLeft').classList.contains('is-open'), n: document.querySelectorAll('#railLeft a.acts-link').length }));
      check('phone /: ☰ opens the list of all 40 Acts', acts.open && acts.n === 40, JSON.stringify(acts));
      await page.tap('#navClose');
      await page.waitForTimeout(400);
      check('phone /: its × closes it', !(await page.evaluate(() => document.getElementById('railLeft').classList.contains('is-open'))));
      // The logo: no background of its own, drawn in the theme's colour, in both themes.
      const look = async () => page.evaluate(() => {
        const svg = document.querySelector('.page-home svg');
        const filled = [...svg.querySelectorAll('rect')].length;
        return { filled, color: getComputedStyle(svg).color, text: getComputedStyle(document.body).color, bg: getComputedStyle(svg).backgroundColor };
      });
      const dark = await look();
      await page.evaluate(() => document.getElementById('themeToggle').click());
      await page.waitForTimeout(200);
      const light = await look();
      check('the logo: transparent, in the theme\'s colour, dark and light', dark.filled === 0 && light.filled === 0 && dark.bg === 'rgba(0, 0, 0, 0)' && dark.color !== light.color, JSON.stringify({ dark, light }));
      await page.goto(`${BASE}/bns/103/`, { waitUntil: 'load' });
      await Promise.all([page.waitForNavigation(), page.tap('.page-home')]);
      check('the logo leads home', new URL(page.url()).pathname === '/', page.url());
      // The share image WhatsApp shows, and the home-screen app's manifest and icons.
      const meta = await page.evaluate(() => ({ og: document.querySelector('meta[property="og:image"]')?.content, manifest: document.querySelector('link[rel="manifest"]')?.href, touch: document.querySelector('link[rel="apple-touch-icon"]')?.href }));
      const status = async (u) => (u ? (await page.request.get(u)).status() : 0);
      const ogUrl = meta.og ? new URL(new URL(meta.og).pathname, BASE).href : '';
      const manifest = meta.manifest ? await (await page.request.get(meta.manifest)).json() : { icons: [] };
      const icons = await Promise.all(manifest.icons.map((i) => status(new URL(i.src, BASE).href)));
      check('the share image, the manifest and its icons are served', (await status(ogUrl)) === 200 && (await status(meta.touch)) === 200 && icons.length === 3 && icons.every((c) => c === 200), JSON.stringify({ meta, icons }));
      // The title's ▾ on a phone: this Act's sections, not the list of Acts (☰ has those).
      for (const url of ['/dpa/', '/bns/103/', '/cpc/order-21/']) {
        await page.goto(`${BASE}${url}`, { waitUntil: 'load' });
        // On a phone the title is a real button (nav.ts) in the switcher's place.
        await page.tap('.act-alt-button');
        await page.waitForTimeout(400);
        const t = await page.evaluate(() => ({ panel: !document.getElementById('actPanel').hidden, expanded: document.querySelector('.act-alt-button').getAttribute('aria-expanded'), switcher: Boolean(document.querySelector('#content [role="menu"]')), bar: Boolean(document.getElementById('actToggle')) }));
        check(`phone ${url}: the title's ▾ opens this Act's sections, not the Acts; no second dropdown`, t.panel && t.expanded === 'true' && !t.switcher && !t.bar, JSON.stringify(t));
        await page.keyboard.press('Escape');
        // Closing gives the history entry back (back.ts, a deferred history.back()): let it land before the next goto.
        await page.waitForTimeout(400);
      }
      check('PR AB: no errors', log.errors.length === 0, log.errors.join(' | '));
      await context.close();
    }
    // Desktop (the user's asks, 2026-12-18): the left list of every Act has no scroll of its own; the
    // title's ▾ opens the Act's own chapters and sections, as on a phone (PR AE, on /ipc/5/ and /crpc/1/):
    // no list of Acts under it, no second button.
    {
      const { context, page } = await open(browser, '/bns/103/');
      const d = await page.evaluate(() => { const r = document.getElementById('railLeft'); const cs = getComputedStyle(r); return { overflow: cs.overflowY, own: r.scrollHeight > r.clientHeight + 1 }; });
      check('desktop: the left list scrolls with the page, not on its own', d.overflow === 'visible' && !d.own, JSON.stringify(d));
      for (const url of ['/ipc/5/', '/crpc/1/', '/bns/103/', '/dpa/', '/cpc/order-21/rule-58/']) {
        await page.goto(`${BASE}${url}`, { waitUntil: 'load' });
        await page.click('#content .act-alt-button');
        await page.waitForTimeout(400);
        const t = await page.evaluate(() => {
          const panel = document.getElementById('actPanel');
          const b = document.querySelector('#content .act-alt-button');
          const cur = panel.querySelector('.nav-link.is-current');
          return { panel: !panel.hidden, expanded: b.getAttribute('aria-expanded'), under: Math.round(panel.getBoundingClientRect().top - b.getBoundingClientRect().bottom), current: cur ? cur.getAttribute('href') : null, acts: document.querySelectorAll('#content [role="menu"]').length, second: Boolean(document.getElementById('actToggle')) };
        });
        const wantCurrent = /\/(dpa)\/$/.test(url) || t.current === url;
        check(`desktop ${url}: the title's ▾ opens this Act's sections under it, the page's own marked; no list of Acts, no second button`, t.panel && t.expanded === 'true' && t.under >= 0 && t.under < 40 && wantCurrent && t.acts === 0 && !t.second, JSON.stringify(t));
        await page.keyboard.press('Escape');
        await page.waitForTimeout(300);
        const closed = await page.evaluate(() => document.getElementById('actPanel').hidden && document.activeElement === document.querySelector('#content .act-alt-button'));
        check(`desktop ${url}: Escape closes it, focus back on the title`, closed, String(closed));
      }
      await context.close();
    }
    // What advocates type, on a phone's front page: where Enter goes.
    const queries = [
      ['ipc 302', '/ipc/302/'], ['302', '/ipc/302/'], ['धारा 420', '/ipc/420/'], ['498a', '/ipc/498A/'], ['bns 103', '/bns/103/'],
      ['crpc 438', '/crpc/438/'], ['pocso 4', '/pocso/4/'], ['ni act 138', '/nia/138/'], ['138', '/nia/138/'], ['o 7 r 11', '/cpc/order-7/rule-11/'],
      ['order 39 rule 1', '/cpc/order-39/rule-1/'], ['anticipatory bail', '/bnss/482/'], ['cheque bounce', '/nia/138/'], ['FIR', '/bnss/173/'],
      ['mob lynching', '/bns/103/'], ['hit and run', '/bns/106/'], ['remand', '/bnss/187/'], ['dahej', '/dpa/2/'], ['murder', '/bns/101/'], ['chori', '/bns/303/'],
    ];
    const { context, page } = await open(browser, '/', { device: 'Galaxy S8', dark: true });
    const wrong = [];
    for (const [q, want] of queries) {
      await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
      await page.tap('#siteSearch');
      await page.keyboard.type(q, { delay: 60 });
      await page.waitForTimeout(1200);
      await Promise.all([page.waitForNavigation({ timeout: 8000 }).catch(() => {}), page.keyboard.press('Enter')]);
      const at = new URL(page.url()).pathname;
      if (at !== want) wrong.push(`${q} → ${at} (want ${want})`);
    }
    check(`phone /: ${queries.length} advocates' queries, Enter opens the right page`, wrong.length === 0, wrong.join(' | '));
    await context.close();
  },
};

(async () => {
  const browser = await chromium.launch({ proxy });
  const started = new Date();
  for (const [n, run] of Object.entries(groups)) {
    if (ONLY && !ONLY.has(Number(n))) continue;
    try {
      await run(browser);
    } catch (error) {
      check(`group ${n} stopped`, false, error.stack ?? String(error));
    }
  }
  await browser.close();
  const failed = results.filter((r) => r.pass === false);
  const passed = results.filter((r) => r.pass === true);
  const lines = [
    `# UAT: ${BASE}`,
    '',
    `${started.toISOString()} · ${passed.length} passed · ${failed.length} failed`,
    '',
  ];
  let current = '';
  for (const r of results) {
    if (r.group !== current) {
      current = r.group;
      lines.push('', `## ${current}`, '');
    }
    if (r.shot) lines.push(`- screenshot: [${r.shot}](${r.shot})`);
    else lines.push(`- ${r.pass ? '✅' : '❌'} ${r.name}${r.seen ? ` — ${r.seen}` : ''}`);
  }
  fs.writeFileSync(path.join(OUT, 'uat-report.md'), `${lines.join('\n')}\n`);
  console.log(`\n${passed.length} passed, ${failed.length} failed. Report: ${path.join(OUT, 'uat-report.md')}`);
  process.exit(failed.length ? 1 : 0);
})();
