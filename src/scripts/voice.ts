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
  /** The box the words go to: once the reader types in it after a tap to stop, a late result is dropped. */
  field?: HTMLInputElement | HTMLTextAreaElement;
  /** Called when listening ends without an error or a cancel: `byReader` after the reader's tap to stop,
   * false when the browser stopped on a pause (the AI सहायक then asks whether to go on). */
  ended?(byReader: boolean): void;
}

export interface Voice {
  /** Stops listening and drops anything still to come (a question sent, Escape). */
  cancel(): void;
  readonly listening: boolean;
}

// What went wrong, said in a note at the foot of the screen (a live region) for a few seconds: the
// box's own text and placeholder are left alone. "aborted" (our own cancel) says nothing.
const ERRORS: Record<string, string> = {
  'not-allowed': 'माइक की अनुमति नहीं मिली। ब्राउज़र की सेटिंग में इस साइट के लिए माइक चालू करें।',
  'service-not-allowed': 'इस ब्राउज़र में बोलकर लिखना अभी उपलब्ध नहीं है।',
  'audio-capture': 'माइक नहीं मिला। माइक जोड़कर फिर कोशिश करें।',
  network: 'आवाज़ पहचानने की सेवा से जुड़ नहीं सके। फिर कोशिश करें।',
  'no-speech': 'कुछ सुनाई नहीं दिया। माइक दबाकर फिर बोलें।',
};
// The note is put in the page once, empty, when a mic is set up, and stays in the accessibility tree
// (only visually hidden while empty), so a screen reader announces each message set in it.
let note: HTMLElement | undefined;
let noteTimer = 0;
let noteFrame = 0;
function makeNote() {
  if (note) return;
  note = document.createElement('p');
  note.className = 'mic-note';
  note.setAttribute('role', 'status');
  document.body.append(note);
}
function tell(message: string) {
  makeNote();
  const n = note!;
  window.clearTimeout(noteTimer);
  window.cancelAnimationFrame(noteFrame);
  // Emptied first, then filled in the next frame: the same message twice is announced twice.
  n.textContent = '';
  n.classList.remove('is-shown');
  noteFrame = window.requestAnimationFrame(() => {
    window.clearTimeout(noteTimer);
    n.textContent = message;
    n.classList.add('is-shown');
    noteTimer = window.setTimeout(() => {
      n.classList.remove('is-shown');
      n.textContent = '';
    }, 7000);
  });
}

/** Shows the mic button (where the browser can listen) and makes a tap start or stop listening. */
export function attachVoice(button: HTMLButtonElement, options: VoiceOptions): Voice {
  // The recognition whose results are taken; after a tap to stop, until it ends (its final result
  // comes after stop()).
  let recognition: Recognition | undefined;
  // After a tap to stop, until onend: the final result is still taken, unless the reader types.
  let stopping = false;
  const show = (on: boolean) => {
    button.classList.toggle('is-listening', on);
    button.setAttribute('aria-pressed', String(on));
  };
  const cancel = () => {
    const r = recognition;
    recognition = undefined;
    stopping = false;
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
  makeNote();

  options.field?.addEventListener('input', (event) => {
    if (stopping && event.isTrusted) cancel();
  });

  button.addEventListener('click', () => {
    if (recognition && !stopping) {
      // A tap to stop: the final result still comes, then onend.
      stopping = true;
      show(false);
      recognition.stop();
      return;
    }
    // A tap while the last one is still stopping starts afresh.
    if (recognition) cancel();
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
      if (recognition !== r) return;
      const byReader = stopping;
      recognition = undefined;
      stopping = false;
      show(false);
      options.ended?.(byReader);
    };
    r.onerror = (event) => {
      if (recognition !== r) return;
      // After a tap to stop, an error (no-speech …) is the reader's own stop: nothing to say.
      const quiet = stopping;
      recognition = undefined;
      stopping = false;
      show(false);
      const message = ERRORS[event.error ?? ''];
      if (message && !quiet) tell(message);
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
