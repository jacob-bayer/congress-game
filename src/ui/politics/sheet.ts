import { h } from '../dom';

/**
 * A panel for the debrief, the "Where they stand" table and "How we rate": a right-side drawer on
 * iPad and desktop, a bottom sheet on phones (game-designer §5). Built on a modal <dialog>, so focus
 * stays inside while it is open, Escape closes it and the page behind is inert.
 */
export interface Sheet {
  el: HTMLDialogElement;
  body: HTMLElement;
  title: HTMLElement;
  open(opener?: HTMLElement | null): void;
  close(): void;
  readonly isOpen: boolean;
}

export interface SheetOptions {
  id: string;
  title: string;
  /** Wider drawer, for tables. */
  wide?: boolean;
  /** Called after the sheet closes (by any means). */
  onClose?(): void;
}

export function createSheet(options: SheetOptions): Sheet {
  const titleId = `${options.id}-title`;
  const title = h('h2', { class: 'sheet-title', id: titleId }, options.title);
  const close = h(
    'button',
    { type: 'button', class: 'sheet-close', 'aria-label': 'Close' },
    h('span', { 'aria-hidden': 'true' }, '×'),
  );
  const body = h('div', { class: 'sheet-body' });
  const el = h(
    'dialog',
    { class: `sheet${options.wide ? ' is-wide' : ''}`, id: options.id, 'aria-labelledby': titleId },
    h('div', { class: 'sheet-panel' }, h('div', { class: 'sheet-head' }, h('span', { class: 'sheet-grip', 'aria-hidden': 'true' }), title, close), body),
  );

  let opener: HTMLElement | null = null;
  close.addEventListener('click', () => el.close());
  // A click on the backdrop lands on the <dialog> itself (the panel fills the rest).
  el.addEventListener('click', (event) => {
    if (event.target === el) el.close();
  });
  el.addEventListener('close', () => {
    document.documentElement.classList.remove('has-sheet');
    // Give focus back to whatever opened the sheet, if it is still on the page and visible.
    if (opener?.isConnected && opener.offsetParent !== null) opener.focus({ preventScroll: true });
    opener = null;
    options.onClose?.();
  });

  return {
    el,
    body,
    title,
    open(from) {
      opener = from ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
      if (!el.open) el.showModal();
      document.documentElement.classList.add('has-sheet');
      body.scrollTop = 0;
      // Start on the heading rather than the close button, so the panel is read from the top.
      title.setAttribute('tabindex', '-1');
      title.focus({ preventScroll: true });
    },
    close() {
      if (el.open) el.close();
    },
    get isOpen() {
      return el.open;
    },
  };
}
