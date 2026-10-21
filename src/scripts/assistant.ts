// The assistant panel (components/AssistantPanel.astro). The conversation is kept in sessionStorage
// for this tab and drawn again on every page, scrolled to where it was, so opening a link from an
// answer keeps the chat. The agent isn't connected yet: addMessage() is the entry point it will use
// (also on window.advocateAssistant).
import { href } from '../lib/url';

export interface AssistantLink {
  /** A path on this site, without the base: "/bnss/173/". */
  path: string;
  label: string;
}

export interface AssistantMessage {
  role: 'user' | 'bot';
  text: string;
  links?: AssistantLink[];
}

interface Saved {
  messages: AssistantMessage[];
  scroll: number;
}

const KEY = 'advocate-assistant';
const log = document.getElementById('aiLog');
const clear = document.getElementById('aiClear');
const state: Saved = load();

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
  if (log) state.scroll = log.scrollTop;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode: the chat lasts for this page only */
  }
}

function render(message: AssistantMessage): HTMLElement {
  const el = document.createElement('div');
  el.className = `ai-msg ${message.role}`;
  el.textContent = message.text;
  if (message.links?.length) {
    const list = document.createElement('ul');
    list.className = 'ai-links';
    for (const link of message.links) {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = href(link.path);
      a.textContent = link.label;
      li.append(a);
      list.append(li);
    }
    el.append(list);
  }
  return el;
}

export function addMessage(message: AssistantMessage) {
  state.messages.push(message);
  log?.append(render(message));
  if (log) log.scrollTop = log.scrollHeight;
  if (clear) clear.hidden = false;
  save();
}

export function clearMessages() {
  state.messages = [];
  log?.replaceChildren();
  if (clear) clear.hidden = true;
  save();
}

if (log) {
  log.replaceChildren(...state.messages.map(render));
  log.scrollTop = state.scroll;
  if (clear) clear.hidden = state.messages.length === 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  log.addEventListener('scroll', () => {
    clearTimeout(timer);
    timer = setTimeout(save, 150);
  });
  window.addEventListener('pagehide', save);
  clear?.addEventListener('click', clearMessages);
  (window as unknown as { advocateAssistant: unknown }).advocateAssistant = { addMessage, clearMessages };
}
