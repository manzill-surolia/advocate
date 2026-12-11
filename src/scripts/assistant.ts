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
import { mask } from '../../ask/src/mask.ts';
import { completions, hintsFor, pageItem, type Completion, type PageItem } from '../lib/ask-suggest';
import type { Suggester } from '../lib/suggest-query';
import { href } from '../lib/url';
import { attachHinglish, attachSwitch } from './hinglish';
import { loadSuggester } from './suggest-data';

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
const CONSENT = 'ask-consent';
const MARKER = /\[\[([^\]]+)\]\]/g;
const NEXT_PLACEHOLDER = 'आगे पूछें… जैसे: इसमें सज़ा कितनी है?';
const panel = document.getElementById('assistant');
const log = document.getElementById('aiLog');
const clear = document.getElementById('aiClear');
const input = document.getElementById('aiInput') as HTMLTextAreaElement | null;
const FIRST_PLACEHOLDER = input?.placeholder ?? '';
const state: Saved = load();
let canSpeak = false;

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

/** The box grows with its text, up to about twelve lines; empty, it takes its size from the stylesheet. */
function grow() {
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

/** An answer's text, its [[id]] markers as links to the sections they name. */
function answerText(message: AssistantMessage): (string | Node)[] {
  const byId = new Map((message.links ?? []).filter((l) => l.id).map((l) => [l.id!, l]));
  const out: (string | Node)[] = [];
  let at = 0;
  for (const m of message.text.matchAll(MARKER)) {
    out.push(message.text.slice(at, m.index));
    const link = byId.get(m[1]!);
    if (link) out.push(linkFor(link));
    at = m.index! + m[0].length;
  }
  out.push(message.text.slice(at));
  return out;
}

/** What "सुनें" reads: the answer with each marker read as its section. */
function spoken(message: AssistantMessage): string {
  const byId = new Map((message.links ?? []).filter((l) => l.id).map((l) => [l.id!, l.label]));
  return message.text.replace(MARKER, (_, id: string) => byId.get(id) ?? '').replace(/[•*#]/g, ' ');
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
  if (message.role === 'bot' && !message.error) {
    const listen = document.createElement('button');
    listen.type = 'button';
    listen.className = 'ai-link ai-listen';
    listen.textContent = 'सुनें';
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
  if (was) was.textContent = 'सुनें';
  speaking = undefined;
  if (was === button) return;
  const utterance = new SpeechSynthesisUtterance(spoken(message));
  utterance.lang = 'hi-IN';
  const voice = hindiVoice();
  if (voice) utterance.voice = voice;
  utterance.rate = 0.95;
  const done = () => {
    button.textContent = 'सुनें';
    if (speaking === button) speaking = undefined;
  };
  utterance.addEventListener('end', done);
  utterance.addEventListener('error', done);
  button.textContent = 'रोकें';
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
  const dot = document.getElementById('aiDot');
  const consent = document.getElementById('aiConsent')!;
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
    shown = typing && input.selectionStart === input.selectionEnd ? completions(suggester, input.value, caret, page, followUp) : [];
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
    const text = c.kind === 'phrase' ? `${c.text} ` : c.text;
    input.setRangeText(text, c.from, c.to, 'end');
    hinglish.reset();
    input.focus();
    grow();
    if (c.kind === 'phrase') update();
    else open(false);
  };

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
  });
  input.addEventListener('pointerdown', () => (quietFocus = false));
  input.addEventListener('input', () => (quietFocus = false));
  input.addEventListener('click', schedule);
  input.addEventListener('blur', () => {
    quietFocus = false;
    window.setTimeout(() => open(false), 150);
  });
  for (const type of ['pointerenter', 'touchstart'] as const) panel.addEventListener(type, () => void load(), { once: true, passive: true });

  // ---------------------------------------------------------------------------------------------
  // Asking.

  /** The question's last words are being written in Hindi before it is sent. */
  let settling = false;

  const agreed = () => {
    try {
      return localStorage.getItem(CONSENT) === '1';
    } catch {
      return false;
    }
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy || settling || !input.value.trim()) return;
    open(false);
    // The last word, typed without a space after it, in Hindi too, as the box shows it.
    settling = true;
    await hinglish.settle();
    settling = false;
    if (agreed()) void ask();
    else {
      consent.hidden = false;
      document.getElementById('aiConsentYes')!.focus();
    }
  });
  document.getElementById('aiConsentYes')!.addEventListener('click', () => {
    try {
      localStorage.setItem(CONSENT, '1');
    } catch {
      /* private mode: asked again next time */
    }
    consent.hidden = true;
    void ask();
  });
  document.getElementById('aiConsentNo')!.addEventListener('click', () => {
    consent.hidden = true;
    input.focus();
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
    input.value = '';
    hinglish.reset();
    grow();
    busy = true;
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
  // The mic: the browser's own speech recognition, in Hindi (Chrome sends the voice to Google).

  type Recognition = {
    lang: string;
    interimResults: boolean;
    continuous: boolean;
    start(): void;
    stop(): void;
    onresult: ((event: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
    onend: (() => void) | null;
    onerror: (() => void) | null;
  };
  const Speech = ((window as unknown as Record<string, unknown>).SpeechRecognition ?? (window as unknown as Record<string, unknown>).webkitSpeechRecognition) as
    | (new () => Recognition)
    | undefined;
  if (Speech) {
    mic.hidden = false;
    let recognition: Recognition | undefined;
    let before = '';
    const stop = () => {
      recognition?.stop();
      recognition = undefined;
      mic.setAttribute('aria-pressed', 'false');
      mic.textContent = 'बोलें';
    };
    mic.addEventListener('click', () => {
      if (recognition) return stop();
      recognition = new Speech();
      recognition.lang = 'hi-IN';
      recognition.interimResults = true;
      recognition.continuous = false;
      before = input.value && !/\s$/.test(input.value) ? `${input.value} ` : input.value;
      recognition.onresult = (event) => {
        let heard = '';
        for (let i = 0; i < event.results.length; i++) heard += event.results[i]![0]!.transcript;
        input.value = before + heard;
        grow();
        schedule();
      };
      recognition.onend = stop;
      recognition.onerror = stop;
      mic.setAttribute('aria-pressed', 'true');
      mic.textContent = 'रोकें';
      input.focus();
      recognition.start();
    });
  }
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
  clear?.addEventListener('click', clearMessages);
  init(panel, input);
  (window as unknown as { advocateAssistant: unknown }).advocateAssistant = { addMessage, clearMessages };
}
