import { h } from './dom';

export interface ToastAction {
  /** The visible label, e.g. "Undo". */
  label: string;
  /** The accessible name when the label needs context, e.g. "Undo reset". */
  name?: string;
  onAction(): void;
}

export interface ToastOptions {
  /** One button, e.g. Undo. Without it the toast is text only and ignores the pointer. */
  action?: ToastAction;
  /** How long it stays up, in ms. The timer pauses while the pointer or focus is on the toast. */
  duration?: number;
  /** Move keyboard focus to the action button now. Focus goes back to `returnFocus` when the toast goes. */
  focusAction?: boolean;
  /** Where focus goes if it's on the toast when the toast goes away. */
  returnFocus?: HTMLElement | null;
}

const DEFAULT_DURATION = 6000;
/** Time left after the pointer or focus leaves a paused toast. */
const RESUME_DURATION = 3000;
const FADE = 600;

/**
 * The fading message at the bottom of the screen ("toast"), for changes the player might not see:
 * options deselected elsewhere on the page, problems with a link, a reset that can be undone.
 * Screen readers get the same text from the page's live region, so the text stays out of the
 * accessibility tree; the action button doesn't. A new toast replaces the current one.
 */
export function createToast() {
  const text = h('span', { class: 'notice-text', 'aria-hidden': 'true' });
  const button = h('button', { type: 'button', class: 'notice-action', hidden: true });
  const el = h('div', { class: 'notice' }, text, button);
  el.inert = true;

  let current: ToastOptions | null = null;
  let hideTimer = 0;
  let clearTimer = 0;
  let hovered = false;

  const focusInside = () => el.contains(document.activeElement);

  const startTimer = (ms: number) => {
    window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(hide, ms);
  };
  const pause = () => window.clearTimeout(hideTimer);
  const resume = () => {
    if (current && !hovered && !focusInside()) startTimer(RESUME_DURATION);
  };

  function hide() {
    if (!current) return;
    const options = current;
    current = null;
    window.clearTimeout(hideTimer);
    const hadFocus = focusInside();
    el.classList.remove('is-visible');
    el.inert = true;
    if (hadFocus) (options.returnFocus?.isConnected ? options.returnFocus : null)?.focus({ preventScroll: true });
    window.clearTimeout(clearTimer);
    clearTimer = window.setTimeout(() => {
      text.textContent = '';
      button.hidden = true;
      el.classList.remove('has-action');
    }, FADE);
  }

  function show(message: string, options: ToastOptions = {}) {
    window.clearTimeout(clearTimer);
    const hadFocus = focusInside();
    current = options;
    text.textContent = message;
    const action = options.action;
    button.hidden = !action;
    button.textContent = action?.label ?? '';
    if (action?.name) button.setAttribute('aria-label', action.name);
    else button.removeAttribute('aria-label');
    el.classList.toggle('has-action', !!action);
    el.classList.add('is-visible');
    // Only a toast with a button takes part in the page; a plain one never steals a click.
    el.inert = !action;
    if (action && (options.focusAction || hadFocus)) button.focus({ preventScroll: true });
    else if (hadFocus) options.returnFocus?.focus({ preventScroll: true });
    startTimer(options.duration ?? DEFAULT_DURATION);
  }

  button.addEventListener('click', () => {
    const action = current?.action;
    hide();
    action?.onAction();
  });
  el.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && current) {
      event.preventDefault();
      hide();
    }
  });
  el.addEventListener('pointerenter', () => {
    hovered = true;
    pause();
  });
  el.addEventListener('pointerleave', () => {
    hovered = false;
    resume();
  });
  el.addEventListener('focusin', pause);
  el.addEventListener('focusout', (event) => {
    if (!el.contains(event.relatedTarget as Node | null)) resume();
  });

  return {
    el,
    show,
    hide,
    /** Hides the toast only if it offers an action (e.g. Undo), which a later change would make stale. */
    dismissAction() {
      if (current?.action) hide();
    },
  };
}

export type Toast = ReturnType<typeof createToast>;
