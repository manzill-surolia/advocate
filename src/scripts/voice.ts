// Speaking into a box (the user's ask, 2026-12-16): the browser's own speech recognition, in Hindi.
// One helper for the topbar's box (scripts/suggest.ts), the phone home's box (Landing.astro, through the
// topbar's mic) and the AI सहायक's (scripts/assistant.ts). Chrome and Edge send the voice to their own
// service (Google, Microsoft); Safari to Apple's or none. Firefox has none: there the mic button stays
// hidden, so nothing broken shows. The browser asks the reader once for the microphone, on the first
// tap; the site asks nothing itself.
// The button's name stays the same; aria-pressed says whether it is listening.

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
  /** The box the words go to: a refusal of the microphone is said in its placeholder for a while. */
  field?: HTMLInputElement | HTMLTextAreaElement;
}

export interface Voice {
  /** Stops listening and drops anything still to come (a question sent, Escape). */
  cancel(): void;
  readonly listening: boolean;
}

const DENIED = 'माइक की अनुमति नहीं मिली: ब्राउज़र की सेटिंग में इस साइट के लिए माइक चालू करें';

/** Shows the mic button (where the browser can listen) and makes a tap start or stop listening. */
export function attachVoice(button: HTMLButtonElement, options: VoiceOptions): Voice {
  // The recognition whose results are taken; after a tap to stop, until it ends (its final result
  // comes after stop()).
  let recognition: Recognition | undefined;
  const show = (on: boolean) => {
    button.classList.toggle('is-listening', on);
    button.setAttribute('aria-pressed', String(on));
  };
  const cancel = () => {
    const r = recognition;
    recognition = undefined;
    r?.abort();
    show(false);
  };
  const voice: Voice = {
    cancel,
    get listening() {
      return Boolean(recognition);
    },
  };
  if (!canListen) return voice;
  button.hidden = false;
  show(false);

  let placeholder: string | undefined;
  let restore = 0;
  const say = (message: string) => {
    const field = options.field;
    if (!field) return;
    placeholder ??= field.placeholder;
    field.value = '';
    field.placeholder = message;
    window.clearTimeout(restore);
    restore = window.setTimeout(() => {
      field.placeholder = placeholder!;
    }, 8000);
  };

  button.addEventListener('click', () => {
    if (recognition) {
      // A tap to stop: the final result still comes, then onend.
      show(false);
      recognition.stop();
      return;
    }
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
      if (recognition === r) (recognition = undefined), show(false);
    };
    r.onerror = (event) => {
      if (recognition !== r) return;
      recognition = undefined;
      show(false);
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') say(DENIED);
    };
    options.start?.();
    show(true);
    try {
      r.start();
    } catch {
      cancel();
    }
  });
  // In the capture phase: the boxes' own Escape handlers stop it going further.
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape' && recognition) cancel();
    },
    true,
  );
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && recognition) cancel();
  });
  return voice;
}
