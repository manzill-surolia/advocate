/**
 * "Did you mean": once a Roman word turns Hindi in a box, a row under it offers the other ways to write
 * it and the word as typed ("पर की जगह: पैर · पेर · per"); a tap puts one in its place. The row belongs
 * to the last word written; it goes when the next word is written, on Escape, or when that word is
 * edited. The box keeps the focus: the chips are buttons that don't take it, so typing goes on.
 * Built by src/scripts/hinglish.ts; the row's element is the box's (SiteSearch.astro,
 * AssistantPanel.astro), its look in advocate.css (`.xl-chips`).
 */

export interface ChipRow {
  /** Offers `choices` for the word now written `current`, typed `typed`. No choices: the row goes. */
  show(current: string, choices: string[], typed: string): void;
  hide(): void;
  readonly shown: boolean;
}

export function chipRow(element: HTMLElement, pick: (text: string) => void): ChipRow {
  let shown = false;
  const hide = () => {
    shown = false;
    element.hidden = true;
    element.replaceChildren();
  };
  hide();
  return {
    show(current, choices, typed) {
      const others = [...new Set([...choices, typed])].filter((c) => c && c !== current);
      if (!choices.some((c) => c !== current)) return hide();
      const label = document.createElement('span');
      label.className = 'xl-label';
      label.textContent = `${current} की जगह:`;
      const buttons = others.map((text) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'xl-chip';
        button.textContent = text;
        if (text === typed) button.lang = 'en';
        // The box keeps the focus (and a phone its keyboard); the click puts the word in.
        button.addEventListener('mousedown', (event) => event.preventDefault());
        button.addEventListener('click', () => {
          hide();
          pick(text);
        });
        return button;
      });
      element.setAttribute('aria-label', `${current} के दूसरे रूप`);
      element.replaceChildren(label, ...buttons);
      element.hidden = false;
      shown = true;
    },
    hide,
    get shown() {
      return shown;
    },
  };
}
