import { h } from './dom';

/** What the page sends. main.ts supplies the sender (src/net/feedback.ts), so the UI never fetches. */
export interface FeedbackSubmission {
  message: string;
  /** The plan link's hash, so a report can be matched to what the player saw. */
  page: string;
  /** Honeypot: a hidden field only a bot fills in. */
  website?: string;
}
export type SendFeedback = (submission: FeedbackSubmission) => Promise<void>;

/** Matches the Worker's limit (feedback-worker/src/validate.ts); src/net/feedback.test.ts checks that it does. */
export const MAX_LENGTH = 2000;

export interface Feedback {
  button: HTMLButtonElement;
  dialog: HTMLDialogElement;
}

/**
 * The "Feedback" button and its dialog: one text box and Send, then a thank-you. A modal <dialog>,
 * so focus stays inside, Escape closes it and focus goes back to the button.
 */
export function createFeedback(send: SendFeedback): Feedback {
  const button = h('button', { type: 'button', class: 'feedback-btn', 'aria-haspopup': 'dialog' }, 'Feedback');

  const textarea = h('textarea', {
    id: 'feedback-message',
    name: 'message',
    rows: 5,
    maxlength: MAX_LENGTH,
    'aria-describedby': 'feedback-note',
  });
  // Off-screen and out of the tab order and the accessibility tree; people never see it.
  const trap = h('input', { type: 'text', name: 'website', tabindex: '-1', autocomplete: 'off' });
  const error = h('p', { class: 'feedback-error', role: 'alert' });
  const sendBtn = h('button', { type: 'submit', class: 'btn btn-primary' }, 'Send');
  const cancel = h('button', { type: 'button', class: 'btn' }, 'Cancel');

  const form = h(
    'form',
    { class: 'feedback-form', novalidate: true },
    h('h2', { class: 'feedback-title', id: 'feedback-title' }, 'Send feedback'),
    h('label', { for: 'feedback-message', class: 'feedback-label' }, 'Your feedback'),
    textarea,
    h('p', { class: 'feedback-note', id: 'feedback-note' }, 'Anonymous: only your message and your current plan link are sent.'),
    h('div', { class: 'feedback-trap', 'aria-hidden': 'true' }, h('label', null, 'Website', trap)),
    error,
    h('div', { class: 'feedback-actions' }, cancel, sendBtn),
  );

  const done = h('button', { type: 'button', class: 'btn btn-primary' }, 'Close');
  const thanks = h(
    'div',
    { class: 'feedback-thanks', hidden: true },
    h('h2', { class: 'feedback-title', id: 'feedback-thanks-title', tabindex: '-1' }, 'Thanks'),
    h('p', null, 'Your feedback was sent.'),
    h('div', { class: 'feedback-actions' }, done),
  );

  const dialog = h('dialog', { class: 'feedback-dialog', id: 'feedback', 'aria-labelledby': 'feedback-title' }, form, thanks);

  let sending = false;
  const setError = (text: string) => {
    error.textContent = text;
    error.hidden = !text;
  };
  setError('');

  const showForm = () => {
    thanks.hidden = true;
    form.hidden = false;
    dialog.setAttribute('aria-labelledby', 'feedback-title');
  };

  button.addEventListener('click', () => {
    if (!thanks.hidden) {
      textarea.value = '';
      showForm();
    }
    setError('');
    dialog.showModal();
    textarea.focus();
  });
  cancel.addEventListener('click', () => dialog.close());
  done.addEventListener('click', () => dialog.close());
  // A click on the backdrop lands on the <dialog> itself.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (button.isConnected) button.focus({ preventScroll: true });
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (sending) return;
    const message = textarea.value.trim();
    if (!message) {
      setError('Write a message first.');
      textarea.focus();
      return;
    }
    sending = true;
    sendBtn.setAttribute('aria-disabled', 'true');
    sendBtn.textContent = 'Sending…';
    setError('');
    try {
      await send({ message, page: window.location.hash, ...(trap.value ? { website: trap.value } : {}) });
      form.hidden = true;
      thanks.hidden = false;
      dialog.setAttribute('aria-labelledby', 'feedback-thanks-title');
      done.focus();
    } catch (e) {
      console.warn(e);
      setError('Could not send it. Check your connection and try again.');
    } finally {
      sending = false;
      sendBtn.removeAttribute('aria-disabled');
      sendBtn.textContent = 'Send';
    }
  });

  return { button, dialog };
}
