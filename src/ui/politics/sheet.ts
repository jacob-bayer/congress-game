import { h } from '../dom';

/**
 * A panel for the debrief, the "Where they stand" table and "How we rate": a right-side drawer on
 * iPad and desktop, a bottom sheet on phones (game-designer §5). Built on a modal <dialog>, so focus
 * stays inside while it is open, Escape closes it and the page behind is inert.
 */
export interface Sheet {
  el: HTMLDialogElement;
  body: HTMLElement;
  /**
   * A polite live region inside the panel. While a modal panel is open the rest of the page is
   * inert, its live region included, so announcements have to come from in here (code review B2).
   */
  status: HTMLElement;
  open(opener?: HTMLElement | null): void;
  close(): void;
  readonly isOpen: boolean;
}

export interface SheetOptions {
  id: string;
  title: string;
  /** Wider drawer, for tables. */
  wide?: boolean;
}

/**
 * The panels of one page, of which at most one is open. Opening one while another is open hands
 * over: the first closes without unlocking the page or moving focus, and focus later returns to
 * whatever opened the first one (code review B4: `close` fires asynchronously, so a sheet's close
 * handler can run after the next sheet has opened).
 */
export function createSheetGroup() {
  const sheets: { sheet: Sheet; handoff: () => HTMLElement | null }[] = [];
  const openOne = () => sheets.find((s) => s.sheet.isOpen) ?? null;

  function create(options: SheetOptions): Sheet {
    const titleId = `${options.id}-title`;
    const title = h('h2', { class: 'sheet-title', id: titleId }, options.title);
    const closeButton = h(
      'button',
      { type: 'button', class: 'sheet-close', 'aria-label': 'Close' },
      h('span', { 'aria-hidden': 'true' }, '×'),
    );
    const body = h('div', { class: 'sheet-body' });
    const status = h('div', { class: 'visually-hidden sheet-status', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
    const el = h(
      'dialog',
      { class: `sheet${options.wide ? ' is-wide' : ''}`, id: options.id, 'aria-labelledby': titleId },
      h('div', { class: 'sheet-panel' }, h('div', { class: 'sheet-head' }, h('span', { class: 'sheet-grip', 'aria-hidden': 'true' }), title, closeButton), body, status),
    );

    let opener: HTMLElement | null = null;
    /** Set while this sheet closes because another one is taking its place. */
    let handingOff = false;
    closeButton.addEventListener('click', () => el.close());
    // A click on the backdrop lands on the <dialog> itself (the panel fills the rest).
    el.addEventListener('click', (event) => {
      if (event.target === el) el.close();
    });
    el.addEventListener('close', () => {
      if (handingOff) {
        handingOff = false;
        return;
      }
      const restore = opener;
      opener = null;
      // Another panel is (still or already) open: keep the page locked and leave focus there.
      if (openOne()) return;
      document.documentElement.classList.remove('has-sheet');
      // Give focus back to whatever opened the sheet, if it is still on the page and visible.
      if (restore?.isConnected && restore.offsetParent !== null) restore.focus({ preventScroll: true });
    });

    const sheet: Sheet = {
      el,
      body,
      status,
      open(from) {
        const requested = from ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
        const current = sheets.find((s) => s.sheet !== sheet && s.sheet.isOpen);
        if (current) {
          // A link inside the open panel can't take focus back once that panel closes: return to
          // whatever opened the first panel instead.
          const previous = current.handoff();
          opener = requested && !current.sheet.el.contains(requested) ? requested : previous;
        } else if (!el.open) {
          opener = requested;
        }
        status.textContent = '';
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
    sheets.push({
      sheet,
      /** Closes this sheet for another one; returns its opener for the next sheet to keep. */
      handoff() {
        const previous = opener;
        handingOff = true;
        el.close();
        return previous;
      },
    });
    return sheet;
  }

  return {
    create,
    /** The open panel's live region, or null when no panel is open (the page's own region is live then). */
    liveRegion(): HTMLElement | null {
      return openOne()?.sheet.status ?? null;
    },
    closeAll() {
      for (const { sheet } of sheets) sheet.close();
    },
  };
}

export type SheetGroup = ReturnType<typeof createSheetGroup>;
