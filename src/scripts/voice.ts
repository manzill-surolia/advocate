// Speaking into a box (the user's ask, 2026-12-16): the browser's own speech recognition, in Hindi.
// One helper for the topbar's box (scripts/suggest.ts) and the AI सहायक's (scripts/assistant.ts).
// Chrome and Edge send the voice to their own service (Google, Microsoft); Safari does it on the device
// or on Apple's servers. Firefox has none: there the mic button stays hidden, so nothing broken shows.
// The browser asks the reader once for the microphone, on the first tap; the site asks nothing itself.

type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
};

const Speech = (globalThis as unknown as Record<string, unknown>).SpeechRecognition ??
  (globalThis as unknown as Record<string, unknown>).webkitSpeechRecognition;

export const canListen = typeof Speech === 'function';

export interface VoiceOptions {
  /** Called as the words come, the whole of what was heard so far; `final` once it is settled. */
  heard(text: string, final: boolean): void;
  /** Called when listening starts (to note what the box held before). */
  start?(): void;
  /** Called when listening stops, however it stops. */
  end?(): void;
  /** The button's label at rest; while listening it is "सुनना रोकें". */
  label: string;
}

/** Shows the mic button (where the browser can listen) and makes a tap start or stop listening. */
export function attachVoice(button: HTMLButtonElement, options: VoiceOptions): { stop(): void } {
  let recognition: Recognition | undefined;
  const rest = () => {
    button.classList.remove('is-listening');
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-label', options.label);
    button.title = options.label;
  };
  const stop = () => {
    const r = recognition;
    recognition = undefined;
    r?.stop();
    rest();
    if (r) options.end?.();
  };
  if (!canListen) return { stop };
  button.hidden = false;
  rest();

  button.addEventListener('click', () => {
    if (recognition) return stop();
    const r = new (Speech as new () => Recognition)();
    recognition = r;
    r.lang = 'hi-IN';
    r.interimResults = true;
    r.continuous = false;
    r.onresult = (event) => {
      if (recognition !== r) return;
      let text = '';
      let final = true;
      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i]!;
        text += result[0]!.transcript;
        if (!result.isFinal) final = false;
      }
      options.heard(text.trim(), final);
    };
    r.onend = () => {
      if (recognition === r) stop();
    };
    r.onerror = () => {
      if (recognition === r) stop();
    };
    options.start?.();
    button.classList.add('is-listening');
    button.setAttribute('aria-pressed', 'true');
    button.setAttribute('aria-label', 'सुनना रोकें');
    button.title = 'सुन रहे हैं… रोकने के लिए दबाएं';
    try {
      r.start();
    } catch {
      stop();
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && recognition) stop();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && recognition) stop();
  });
  return { stop };
}
