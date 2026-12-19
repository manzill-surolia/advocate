// The AI सहायक (components/AssistantPanel.astro). A question goes to the Worker `advocate-ask`
// (docs/ASSISTANT.md), which reads the law through the MCP connector and answers in simple Hindi, with
// [[id]] markers where it cites a section; those become links here. The box completes phrases and
// suggests whole questions as the reader types (lib/ask-suggest.ts), turns Roman words into Hindi
// (scripts/hinglish.ts), and can be spoken to; an answer can be read aloud on the device.
// The conversation is kept in sessionStorage for this tab and drawn again on every page, so opening a
// link from an answer keeps the chat. Every answer is shown whole: the pane it is in scrolls (the right
// rail, the drawer, or the page on a phone's `/`), and after a question it is scrolled to that question,
// so the answer reads from its start. Once there is an answer, the box under it goes on with the
// conversation: a smaller box, its own placeholder and the questions that usually come next.
// addMessage() is also on window.advocateAssistant.
import { pieces, spokenText } from '../../ask/src/answer.ts';
import { mask } from '../../ask/src/mask.ts';
import { completions, didYouMean, hintsFor, pageItem, type Completion, type PageItem } from '../lib/ask-suggest';
import type { Suggester } from '../lib/suggest-query';
import { href } from '../lib/url';
import { attachHinglish, attachSwitch } from './hinglish';
import { loadSuggester } from './suggest-data';
import { attachVoice, canListen, type Voice } from './voice';

export interface AssistantLink {
  /** The connector's id: "bns/80". */
  id?: string;
  /** A path on this site, without the base: "/bnss/173/". */
  path: string;
  label: string;
  title?: string;
}

export interface AssistantMessage {
  role: 'user' | 'bot';
  text: string;
  links?: AssistantLink[];
  /** A bot message that is not an answer: the Worker couldn't be reached. */
  error?: boolean;
}

interface Saved {
  messages: AssistantMessage[];
  scroll: number;
}

interface AskResponse {
  answer?: string;
  links?: AssistantLink[];
  mode?: 'ai' | 'sections';
  reason?: string;
}

const KEY = 'advocate-assistant';
const NEXT_PLACEHOLDER = 'आगे पूछें… जैसे: इसमें सज़ा कितनी है?';
/** What पूछें sends from an empty box: the placeholder's own example (the user's ask, 2026-12-19, on a
 * phone: "select the उदाहरण text and send"). The first box's from the panel (data-example), the
 * conversation's from NEXT_PLACEHOLDER. */
const NEXT_EXAMPLE = 'इसमें सज़ा कितनी है?';
const panel = document.getElementById('assistant');
const log = document.getElementById('aiLog');
const clear = document.getElementById('aiClear');
const input = document.getElementById('aiInput') as HTMLTextAreaElement | null;
// Where the browser can listen, the first box says the mic is there too (the user's ask, 2026-12-17: the
// voice is the AI सहायक's core).
const FIRST_PLACEHOLDER = `${input?.placeholder ?? ''}${canListen && input?.placeholder ? ' या “बोलें” दबाकर बोलें।' : ''}`;
if (input) input.placeholder = FIRST_PLACEHOLDER;
const state: Saved = load();
let canSpeak = false;
/** The ready questions under the empty box (AssistantPanel.astro, lib/ask-ready.ts). */
const ready = document.getElementById('aiReady');
/** A question is being answered: no ready questions meanwhile. */
let answering = false;

/** The box scrolling the panel: the right rail or its drawer; none on a phone's `/`, where the page
 * scrolls. Looked up each time, as Landing.astro moves the panel into the page. */
function pane(): HTMLElement | undefined {
  for (let el = panel?.parentElement; el && el !== document.body; el = el.parentElement) {
    const { overflowY } = getComputedStyle(el);
    if (overflowY === 'auto' || overflowY === 'scroll') return el;
  }
  return undefined;
}

/** The top and bottom of what can be seen of the pane (or of the page, under the top bar), above a
 * phone's keyboard. */
function view(): { top: number; bottom: number } {
  const box = pane();
  const visual = window.visualViewport;
  const screen = visual ? visual.offsetTop + visual.height : window.innerHeight;
  if (box) {
    const { top, bottom } = box.getBoundingClientRect();
    return { top, bottom: Math.min(bottom, screen) };
  }
  return { top: document.querySelector('.topbar')?.getBoundingClientRect().height ?? 0, bottom: screen };
}

/** Brings a message to the top of the pane (or of the page, under the top bar), as far as it scrolls. */
function reveal(el: HTMLElement) {
  const by = el.getBoundingClientRect().top - view().top - 12;
  const box = pane();
  if (box) box.scrollTop += by;
  else window.scrollTo({ top: window.scrollY + by });
}

/** Scrolls just enough that `el`'s bottom is in sight, never so far that `keep`'s top leaves it. */
function bringUp(el: HTMLElement, keep: HTMLElement) {
  const { top, bottom } = view();
  const by = Math.min(el.getBoundingClientRect().bottom + 8 - bottom, keep.getBoundingClientRect().top - top - 8);
  if (by <= 0) return;
  const box = pane();
  if (box) box.scrollTop += by;
  else window.scrollTo({ top: window.scrollY + by, behavior: 'instant' });
}

/** A message is in sight: the reader hasn't scrolled it away. */
function inSight(el: HTMLElement): boolean {
  const { top, bottom } = view();
  const r = el.getBoundingClientRect();
  return r.bottom > top && r.top < bottom;
}

/** The ready questions show while the box is empty and no answer is coming (the user's ask, 2026-12-19:
 * seen before any tap): the page's own and common ones before a conversation, the follow-ups once there
 * is an answer, the first ones again after "बातचीत मिटाएं". */
function showReady() {
  if (!ready || !input) return;
  const followUp = state.messages.some((m) => m.role === 'bot' && !m.error);
  ready.hidden = answering || !!input.value.trim();
  ready.querySelectorAll<HTMLElement>('[data-ready]').forEach((list) => (list.hidden = (list.dataset.ready === 'next') !== followUp));
}

/** The box grows with its text, up to about twelve lines; empty, it takes its size from the stylesheet.
 * Every change of the box's text passes here (typing, a word written in Hindi, the mic, a suggestion,
 * a question sent), and so does every change of the conversation (showMode): the ready questions too. */
function grow() {
  showReady();
  if (!input) return;
  if (!input.value) {
    input.style.height = '';
    return;
  }
  input.style.height = 'auto';
  const max = parseFloat(getComputedStyle(input).lineHeight) * 12 + 24;
  input.style.height = `${Math.min(Math.max(input.scrollHeight + 2, input.offsetHeight), max)}px`;
}

/** A first question, or a conversation going on: the panel's introduction, and the box's size and
 * placeholder, follow it. */
function showMode() {
  const on = state.messages.length > 0;
  panel?.classList.toggle('chatting', on);
  if (clear) clear.hidden = !on;
  if (!input) return;
  input.placeholder = on ? NEXT_PLACEHOLDER : FIRST_PLACEHOLDER;
  input.rows = on ? 3 : 6;
  grow();
}

function load(): Saved {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Saved | null;
    if (saved && Array.isArray(saved.messages)) return saved;
  } catch {
    /* private mode or a damaged entry: start empty */
  }
  return { messages: [], scroll: 0 };
}

function save() {
  state.scroll = pane()?.scrollTop ?? 0;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode: the chat lasts for this page only */
  }
}

// -------------------------------------------------------------------------------------------------
// Messages.

const linkFor = (link: AssistantLink, text = link.label) => {
  const a = document.createElement('a');
  a.href = href(link.path);
  a.textContent = text;
  if (link.title) a.title = link.title;
  return a;
};

/** An answer's text, its [[id]] markers as links to the sections they name, never naming a section
 * twice ("की धारा [[bns/318]]" reads "की बीएनएस धारा 318", "आईपीसी धारा 420 [[ipc/420]]" links the words
 * already there), and its helpline numbers as tel: links (ask/src/answer.ts). */
function answerText(message: AssistantMessage): (string | Node)[] {
  return pieces(message.text, message.links ?? []).map((p) => {
    if (typeof p === 'string') return p;
    if ('tel' in p) {
      const a = document.createElement('a');
      a.href = `tel:${p.tel}`;
      a.textContent = p.tel;
      return a;
    }
    return linkFor(p.link, p.text);
  });
}

/** "सुनें" / "रोकें" with its icon: a button of its own under each answer (the user's ask, 2026-12-17). */
const SPEAKER = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"></path><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path></svg>';
const STOP = '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"></rect></svg>';
function listenLabel(button: HTMLElement, speaking: boolean) {
  // The words change with the state, so no aria-pressed as well (a toggle's name stays the same).
  button.innerHTML = `${speaking ? STOP : SPEAKER}<span>${speaking ? 'रोकें' : 'सुनें'}</span>`;
}

/** What "सुनें" reads: the answer with each marker read as its section. */
function spoken(message: AssistantMessage): string {
  return spokenText(pieces(message.text, message.links ?? [])).replace(/[•*#]/g, ' ');
}

// "क्या आप यह पूछना चाहते थे?" under an answer that cites no section (the user's ask, 2026-12-17, after a
// garbled spoken question got "कोई जानकारी नहीं मिली" and nothing to tap): the closest questions, the
// page's own, common ones (didYouMean, ask-suggest.ts); a tap asks it. The index loads lazily, so an
// answer rendered before it (a restored conversation) is filled once it has come (init).
let meantFor: ((asked: string) => string[]) | undefined;
let askNow: ((question: string) => void) | undefined;
const waitingMeant: Array<() => void> = [];

function meantBlock(message: AssistantMessage): HTMLElement {
  const i = state.messages.indexOf(message);
  const asked = [...state.messages.slice(0, i < 0 ? state.messages.length : i)].reverse().find((m) => m.role === 'user')?.text ?? '';
  const box = document.createElement('div');
  box.className = 'ai-meant';
  box.hidden = true;
  const fill = () => {
    const questions = meantFor?.(asked) ?? [];
    if (!questions.length) return;
    const title = document.createElement('p');
    title.className = 'ai-meant-title';
    title.textContent = 'क्या आप यह पूछना चाहते थे?';
    const list = document.createElement('div');
    list.className = 'ai-meant-list';
    for (const q of questions) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ai-meant-q';
      b.textContent = q;
      b.addEventListener('click', () => askNow?.(q));
      list.append(b);
    }
    box.replaceChildren(title, list);
    box.hidden = false;
  };
  if (meantFor) fill();
  else waitingMeant.push(fill);
  return box;
}

function render(message: AssistantMessage): HTMLElement {
  const el = document.createElement('div');
  el.className = `ai-msg ${message.role}${message.error ? ' err' : ''}`;
  if (message.role === 'bot') el.append(...answerText(message));
  else el.textContent = message.text;
  if (message.links?.length) {
    const list = document.createElement('ul');
    list.className = 'ai-links';
    for (const link of message.links) {
      const li = document.createElement('li');
      li.append(linkFor(link, link.title ?? link.label));
      list.append(li);
    }
    el.append(list);
  }
  // Not under an error (the rate limit, no network): the question was not misread, the service failed.
  if (message.role === 'bot' && !message.error && !message.links?.length) el.append(meantBlock(message));
  if (message.role === 'bot' && !message.error) {
    const listen = document.createElement('button');
    listen.type = 'button';
    listen.className = 'ai-listen';
    listenLabel(listen, false);
    listen.hidden = !canSpeak;
    listen.addEventListener('click', () => speak(message, listen));
    el.append(listen);
  }
  return el;
}

export function addMessage(message: AssistantMessage): HTMLElement {
  state.messages.push(message);
  const el = render(message);
  log?.append(el);
  showMode();
  save();
  return el;
}

export function clearMessages() {
  window.speechSynthesis?.cancel();
  state.messages = [];
  log?.replaceChildren();
  showMode();
  pane()?.scrollTo({ top: 0 });
  save();
}

// -------------------------------------------------------------------------------------------------
// "सुनें": the device's own voice, in Hindi; nothing leaves the device.

let speaking: HTMLButtonElement | undefined;

function hindiVoice(): SpeechSynthesisVoice | undefined {
  return speechSynthesis.getVoices().find((v) => v.lang.replace('_', '-').toLowerCase().startsWith('hi'));
}

function speak(message: AssistantMessage, button: HTMLButtonElement) {
  const was = speaking;
  speechSynthesis.cancel();
  if (was) listenLabel(was, false);
  speaking = undefined;
  if (was === button) return;
  const utterance = new SpeechSynthesisUtterance(spoken(message));
  utterance.lang = 'hi-IN';
  const voice = hindiVoice();
  if (voice) utterance.voice = voice;
  utterance.rate = 0.95;
  const done = () => {
    listenLabel(button, false);
    if (speaking === button) speaking = undefined;
  };
  utterance.addEventListener('end', done);
  utterance.addEventListener('error', done);
  listenLabel(button, true);
  speaking = button;
  speechSynthesis.speak(utterance);
}

function watchVoices() {
  if (!('speechSynthesis' in window)) return;
  const check = () => {
    canSpeak = !!hindiVoice();
    log?.querySelectorAll<HTMLButtonElement>('.ai-listen').forEach((b) => (b.hidden = !canSpeak));
  };
  check();
  speechSynthesis.addEventListener('voiceschanged', check);
}

// -------------------------------------------------------------------------------------------------
// The box.

function init(panel: HTMLElement, input: HTMLTextAreaElement) {
  const form = document.getElementById('aiAsk') as HTMLFormElement;
  const listWrap = document.getElementById('aiSuggest')!;
  const list = document.getElementById('aiSuggestList')!;
  const status = document.getElementById('aiStatus')!;
  const send = document.getElementById('aiSend') as HTMLButtonElement;
  const mic = document.getElementById('aiMic') as HTMLButtonElement;
  let voice: Voice | undefined;
  const dot = document.getElementById('aiDot');
  const base = panel.dataset.base ?? '';
  const pagePath = location.pathname.startsWith(base) ? location.pathname.slice(base.length) || '/' : location.pathname;

  let suggester: Suggester | undefined;
  let page: PageItem | undefined;
  let loading: Promise<void> | undefined;
  const load = () =>
    (loading ??= loadSuggester(panel.dataset.src!)
      .then((s) => {
        suggester = s;
        page = pageItem(s, pagePath);
        meantFor = (asked) => didYouMean(s, asked, page);
        for (const fill of waitingMeant.splice(0)) fill();
        hinglish.convertTyped();
        if (document.activeElement === input) update();
      })
      .catch(() => {
        loading = undefined;
      }));

  attachSwitch(document.getElementById('aiScript')!, input);
  const hinglish = attachHinglish(
    input,
    () => suggester,
    () => {
      grow();
      schedule();
    },
    document.getElementById('aiChips') ?? undefined,
  );

  // ---------------------------------------------------------------------------------------------
  // Suggestions.

  let shown: Completion[] = [];
  let active = -1;
  /** A question is being answered. */
  let busy = false;
  /** The script gave the box the focus back after an answer, and the reader hasn't clicked, typed or
   * left since: no list then (nor from an update that finishes later, as the suggestions' first load),
   * so the pane stays on the answer and "उत्तर आ गया" stays for a screen reader; the follow-ups show
   * when the reader clicks or types in the box. */
  let quietFocus = false;
  let timer = 0;
  const schedule = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(update, 80);
  };

  const open = (yes: boolean) => {
    const opening = yes && listWrap.hidden;
    listWrap.hidden = !yes;
    if (!yes) setActive(-1);
    // The list opens under the buttons, which after an answer sit at the bottom of the pane: it is
    // scrolled into sight, the box staying in sight above it.
    else if (opening) bringUp(listWrap, input);
  };

  const setActive = (i: number) => {
    list.querySelector('[aria-selected="true"]')?.setAttribute('aria-selected', 'false');
    active = i;
    const row = i >= 0 ? list.children[i] : undefined;
    if (row) {
      row.setAttribute('aria-selected', 'true');
      input.setAttribute('aria-activedescendant', row.id);
      row.scrollIntoView({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
  };

  function update() {
    if (!suggester) {
      void load();
      return;
    }
    const caret = input.selectionStart ?? input.value.length;
    const followUp = state.messages.some((m) => m.role === 'bot' && !m.error);
    // Only for a box the reader is in, and not while a question is being answered: an update
    // scheduled before "पूछें" must not open the list (and scroll to it) after the question is sent.
    const typing = document.activeElement === input && !busy && !quietFocus;
    // An empty box lists nothing: its questions are the ready ones under it, shown before any tap.
    const empty = !!ready && !input.value.trim();
    shown = typing && !empty && input.selectionStart === input.selectionEnd ? completions(suggester, input.value, caret, page, followUp) : [];
    list.replaceChildren(...shown.map(row));
    if (!quietFocus) status.textContent = shown.length ? `${shown.length} सुझाव` : '';
    setActive(-1);
    open(shown.length > 0);
  }

  function row(c: Completion, i: number): HTMLLIElement {
    const li = document.createElement('li');
    li.id = `ai-suggest-${i}`;
    li.className = `ai-row-${c.kind}`;
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', 'false');
    const title = document.createElement('span');
    title.className = 'suggest-title';
    title.textContent = c.text;
    const sub = document.createElement('span');
    sub.className = 'suggest-sub';
    sub.textContent = c.kind === 'phrase' ? `पद · ${c.sub ?? ''}` : 'प्रश्न';
    li.append(title, sub);
    li.addEventListener('mousedown', (event) => event.preventDefault());
    li.addEventListener('click', () => pick(c));
    return li;
  }

  const pick = (c: Completion) => {
    // A picked suggestion is the reader's own edit: a late spoken result mustn't overwrite it.
    voice?.cancel();
    const text = c.kind === 'phrase' ? `${c.text} ` : c.text;
    input.setRangeText(text, c.from, c.to, 'end');
    hinglish.reset();
    input.focus();
    grow();
    if (c.kind === 'phrase') update();
    else open(false);
  };

  /** The empty box tapped at the pane's foot (after an answer): its ready questions under it come into
   * sight, as the list did. Not when the script itself gave the focus back after an answer. */
  function revealReady() {
    // Not on a phone, where the ready questions aren't shown (the user's word, 2026-12-19).
    if (!quietFocus && ready && !ready.hidden && ready.getClientRects().length) bringUp(ready, input);
  }

  // A ready question: into the box, to send as it is or change first; nothing is sent by itself (the
  // user's ask, 2026-12-19: "select what is already prompted or edit it"). The focus goes to the box,
  // the caret at the end, with no list over it until the reader types (quietFocus).
  ready?.addEventListener('click', (event) => {
    const b = (event.target as HTMLElement).closest<HTMLButtonElement>('.ai-ready-q');
    if (!b || busy) return;
    voice?.cancel();
    input.value = b.textContent?.trim() ?? '';
    hinglish.reset();
    // Written as it is: its Roman words ("FIR") stay when the index or the word list arrives later.
    hinglish.keep(input.value);
    quietFocus = true;
    input.focus({ preventScroll: true });
    input.setSelectionRange(input.value.length, input.value.length);
    grow();
    open(false);
    bringUp(send, input);
    status.textContent = 'प्रश्न बॉक्स में भरा: चाहें तो बदलें, फिर पूछें दबाएं';
  });

  input.addEventListener('keydown', (event) => {
    quietFocus = false;
    if (event.isComposing) return;
    const n = listWrap.hidden ? 0 : shown.length;
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && n) {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive(active < 0 ? (step > 0 ? 0 : n - 1) : (active + step + n) % n);
    } else if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (n && active >= 0) pick(shown[active]!);
      else form.requestSubmit();
    } else if (event.key === 'Tab' && !event.shiftKey && n && active < 0 && shown[0]!.kind === 'phrase') {
      event.preventDefault();
      pick(shown[0]!);
    } else if (event.key === 'Escape' && n) {
      event.preventDefault();
      event.stopPropagation();
      open(false);
    }
  });
  input.addEventListener('focus', () => {
    void load();
    update();
    revealReady();
  });
  input.addEventListener('pointerdown', () => (quietFocus = false));
  input.addEventListener('input', () => (quietFocus = false));
  input.addEventListener('click', () => {
    schedule();
    revealReady();
  });
  input.addEventListener('blur', () => {
    quietFocus = false;
    window.setTimeout(() => open(false), 150);
  });
  for (const type of ['pointerenter', 'touchstart'] as const) panel.addEventListener(type, () => void load(), { once: true, passive: true });

  // ---------------------------------------------------------------------------------------------
  // Asking.

  /** The question's last words are being written in Hindi before it is sent. */
  let settling = false;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy || settling) return;
    // पूछें on an empty box asks the placeholder's example (only the button: Enter on an empty box
    // stays a no-op, so a stray key sends nothing).
    if (!input.value.trim()) {
      const example = state.messages.some((m) => m.role === 'bot' && !m.error) ? NEXT_EXAMPLE : input.dataset.example;
      if ((event as SubmitEvent).submitter !== send || !example) return;
      input.value = example;
      hinglish.reset();
      hinglish.keep(example);
      grow();
    }
    open(false);
    // The last word, typed without a space after it, in Hindi too, as the box shows it.
    settling = true;
    await hinglish.settle();
    settling = false;
    // No notice first (the user's word, 2026-12-16): what is sent, and to whom, is on /privacy/.
    // A mic still listening stops, so a late result can't put the question back in the box.
    voice?.cancel();
    void ask();
  });

  async function ask() {
    const q = mask(input.value.trim()).slice(0, 1000);
    const history = state.messages
      .filter((m) => !m.error)
      .slice(-4)
      .map((m) => ({ role: m.role, text: m.text }));
    const hints = suggester ? hintsFor(suggester, q, page?.actId) : [];
    const asked = addMessage({ role: 'user', text: q });
    // A suggestion update still queued from the last keystroke would reopen the list once the
    // answer is in (a fast answer comes back within its 80 ms), and scroll to it.
    window.clearTimeout(timer);
    open(false);
    busy = true;
    answering = true;
    input.value = '';
    hinglish.reset();
    grow();
    send.disabled = true;
    const pending = document.createElement('div');
    pending.className = 'ai-msg bot pending';
    pending.textContent = 'सोच रहा है…';
    log?.append(pending);
    // The question at the top of the pane: its answer then reads from its start, below it.
    reveal(asked);
    status.textContent = 'सहायक उत्तर लिख रहा है';
    let reply: AssistantMessage;
    try {
      const response = await fetch(panel.dataset.ask!, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q, page: pagePath, hints, history }),
      });
      const data = (await response.json().catch(() => ({}))) as AskResponse;
      if (response.ok && data.answer) {
        reply = { role: 'bot', text: data.answer, links: data.links ?? [] };
        if (data.mode === 'ai') dot?.classList.add('live');
      } else if (data.answer) reply = { role: 'bot', text: data.answer, error: true };
      else reply = { role: 'bot', text: 'सहायक अभी उत्तर नहीं दे पा रहा। थोड़ी देर बाद फिर पूछें।', error: true };
    } catch {
      reply = { role: 'bot', text: 'सहायक से जुड़ नहीं सके। इंटरनेट जांचकर फिर पूछें।', error: true };
    }
    pending.remove();
    const sighted = inSight(asked);
    addMessage(reply);
    // With the answer below it, the question can go to the top now, if the reader still has it in sight.
    if (sighted) reveal(asked);
    busy = false;
    answering = false;
    showReady();
    send.disabled = false;
    // On a computer, the box is ready for the next question, if the focus has nowhere else to be (it
    // fell to the page from the disabled "पूछें", or is still in the panel) and nothing is selected:
    // a reader who moved on to the search box or is copying from the text keeps what they were doing.
    // Not on a phone, where the keyboard would cover the answer.
    const now = document.activeElement;
    const idle = (!now || now === document.body || panel.contains(now)) && (getSelection()?.isCollapsed ?? true);
    if (matchMedia('(hover: hover) and (pointer: fine)').matches && idle && now !== input) {
      quietFocus = true;
      input.focus({ preventScroll: true });
    }
    // After the focus: its update would otherwise clear the status in the same task.
    status.textContent = 'उत्तर आ गया';
  }

  // ---------------------------------------------------------------------------------------------
  // The mic (scripts/voice.ts): what is heard goes after what the box already holds. When the browser
  // stops on a pause (not the reader's own tap), a line under the box asks whether to add more or to send
  // (the user's ask, 2026-12-17); nothing is sent by itself. Typing, a tap elsewhere or sending hides it.

  const pause = document.getElementById('aiPause');
  const PAUSE_SAID = 'और कुछ जोड़ना है? आगे बोलें या पूछें।';
  const hidePause = () => {
    if (pause && !pause.hidden) pause.hidden = true;
    if (status.textContent === PAUSE_SAID) status.textContent = '';
  };
  let before = '';
  voice = attachVoice(mic, {
    field: input,
    start() {
      hidePause();
      before = input.value && !/\s$/.test(input.value) ? `${input.value} ` : input.value;
    },
    heard(text) {
      input.value = before + text;
      grow();
      schedule();
    },
    ended(byReader) {
      // Not while an answer is coming: "पूछें" can't send then, and the status says the answer is coming.
      if (byReader || busy || settling || !pause || !input.value.trim()) return;
      pause.hidden = false;
      // Under the box, which after an answer sits at the pane's (or the phone page's) foot: in sight.
      bringUp(pause, input);
      // After the suggestions' own update (scheduled by the last words), which empties the status.
      window.setTimeout(() => {
        if (!pause.hidden && !busy) status.textContent = PAUSE_SAID;
      }, 250);
    },
  });
  // The focus moves on before the line hides, so a keyboard reader is never left on the page itself.
  document.getElementById('aiMore')?.addEventListener('click', () => {
    mic.focus();
    hidePause();
    mic.click();
  });
  document.getElementById('aiGo')?.addEventListener('click', () => {
    // The box on a computer; on a phone the mic, so no keyboard opens over the answer being written.
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) input.focus();
    else mic.focus({ preventScroll: true });
    hidePause();
    form.requestSubmit();
  });
  input.addEventListener('input', hidePause);
  form.addEventListener('submit', hidePause);

  // "क्या आप यह पूछना चाहते थे?": a tap asks it at once; a restored conversation's answers wait for the index.
  askNow = (question) => {
    if (busy) return;
    input.value = question;
    grow();
    form.requestSubmit();
  };
  if (waitingMeant.length) void load();
  document.addEventListener('pointerdown', (event) => {
    if (pause && !pause.contains(event.target as Node) && event.target !== mic && !mic.contains(event.target as Node)) hidePause();
  });
}

// -------------------------------------------------------------------------------------------------

if (log && panel && input) {
  watchVoices();
  log.replaceChildren(...state.messages.map(render));
  showMode();
  // Where the reader left the conversation on the last page.
  const box = pane();
  if (box && state.scroll) box.scrollTop = state.scroll;
  let timer: ReturnType<typeof setTimeout> | undefined;
  box?.addEventListener('scroll', () => {
    clearTimeout(timer);
    timer = setTimeout(save, 150);
  });
  window.addEventListener('pagehide', save);
  clear?.addEventListener('click', () => {
    clearMessages();
    // The button hides itself: the focus to the box, not lost to the page (the gap hunt, 2026-12-17);
    // no keyboard popping up on a touch screen.
    if (!matchMedia('(pointer: coarse)').matches) input?.focus({ preventScroll: true });
    else {
      const panel = document.getElementById('assistant');
      if (panel) {
        panel.tabIndex = -1;
        panel.focus({ preventScroll: true });
      }
    }
  });
  init(panel, input);
  (window as unknown as { advocateAssistant: unknown }).advocateAssistant = { addMessage, clearMessages };
}
