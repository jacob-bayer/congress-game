import { h } from './dom';

/** Puts text on the clipboard; true when it worked. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard API unavailable (insecure context, old browser, permission): fall back to a hidden
    // textarea. Selecting it steals focus, so give focus back to whatever had it (the button).
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const area = h('textarea', { readonly: true, 'aria-hidden': 'true', tabindex: '-1', class: 'clipboard-fallback' });
    area.value = text;
    document.body.append(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    area.remove();
    previous?.focus({ preventScroll: true });
    return ok;
  }
}

export interface CopyLabels {
  /** The button's own label, put back after 2 seconds ("Copy link"). */
  idle: string;
  /** Shown on the button once it worked ("Link copied"). */
  done: string;
  /** Said once it worked. */
  announced: string;
  /** Said and shown (the app's toast) when it didn't; the button reads "Copy failed". */
  failed: string;
}

const resetTimers = new WeakMap<HTMLButtonElement, number>();

/** Copies text from a button: shows the result on the button for 2 seconds and announces it. True when it worked. */
export async function copyFromButton(button: HTMLButtonElement, text: string, labels: CopyLabels, announce: (message: string) => void): Promise<boolean> {
  const ok = await copyText(text);
  window.clearTimeout(resetTimers.get(button));
  button.textContent = ok ? labels.done : 'Copy failed';
  announce(ok ? labels.announced : labels.failed);
  resetTimers.set(button, window.setTimeout(() => (button.textContent = labels.idle), 2000));
  return ok;
}
