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

/** Phones show the panels as bottom sheets. Keep in step with the breakpoint in styles.css. */
const BOTTOM_SHEET = '(max-width: 719.98px)';

/**
 * On phones, dragging the sheet's head (the handle row) down far or fast enough closes the sheet; a
 * shorter drag springs back (ux P3 #13). The × button, Escape and the backdrop still close it too.
 */
function dragToClose(sheet: HTMLDialogElement, handle: HTMLElement) {
  handle.addEventListener('pointerdown', (down) => {
    if (!window.matchMedia(BOTTOM_SHEET).matches || down.button !== 0 || (down.target as Element).closest('button')) return;
    const startY = down.clientY;
    const startT = down.timeStamp;
    let dy = 0;
    handle.setPointerCapture(down.pointerId);
    sheet.classList.add('is-dragging');
    const move = (e: PointerEvent) => {
      dy = Math.max(0, e.clientY - startY);
      sheet.style.transform = dy ? `translateY(${dy}px)` : '';
    };
    const end = (e: PointerEvent) => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      sheet.classList.remove('is-dragging');
      const far = dy > Math.min(140, sheet.offsetHeight * 0.3);
      const fast = dy > 40 && dy / Math.max(1, e.timeStamp - startT) > 0.6;
      sheet.style.transform = '';
      if (e.type === 'pointerup' && (far || fast)) sheet.close();
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  });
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

  // ---- History (ux P2-10): opening a panel adds one entry, so Back (an edge swipe on iOS, the
  // Android back button, Alt+Left) closes the panel instead of leaving the page. Closing it any
  // other way (Escape, ×, the backdrop) goes back over that entry, so it never piles up.
  /** Our entry is the current one. */
  let entry = false;
  /** We called history.back() ourselves; the popstate it causes is ours to absorb. */
  let expectPop = false;
  /** The URL our entry holds. The app replaces it (replaceState) whenever the plan changes. */
  let entryUrl = '';
  /** Why the open panel is closing, when it isn't the player closing it: Back, or a view switch. */
  let cause: 'history' | 'silent' | null = null;

  window.addEventListener(
    'popstate',
    (event) => {
      if (expectPop) expectPop = false;
      else if (entry && openOne()) {
        entry = false;
        cause = 'history';
        openOne()!.sheet.el.close();
      } else return;
      // The entry below still holds the URL from when the panel opened, but the plan may have
      // changed since (Load, a suggestion chip): keep the current one, so the app's hashchange
      // handler finds nothing to undo.
      if (entryUrl && location.href !== entryUrl) history.replaceState(history.state, '', entryUrl);
      event.stopImmediatePropagation();
    },
    { capture: true },
  );

  /** A panel closed with no other open: drop our history entry the way that fits how it closed. */
  function leaveEntry() {
    const why = cause;
    cause = null;
    if (!entry) return;
    entry = false;
    if (why !== null) return; // Back already took it; a view switch leaves it (harmless)
    entryUrl = location.href;
    expectPop = true;
    history.back();
  }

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
    const head = h('div', { class: 'sheet-head' }, h('span', { class: 'sheet-grip', 'aria-hidden': 'true' }), title, closeButton);
    const el = h(
      'dialog',
      { class: `sheet${options.wide ? ' is-wide' : ''}`, id: options.id, 'aria-labelledby': titleId },
      h('div', { class: 'sheet-panel' }, head, body, status),
    );
    dragToClose(el, head);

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
      leaveEntry();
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
        if (!entry) {
          // Same URL; keep whatever the app keeps in history.state (its session id) and mark ours.
          const state: unknown = history.state;
          history.pushState({ ...(state && typeof state === 'object' ? state : {}), panel: options.id }, '');
          entry = true;
          entryUrl = location.href;
        }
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
    /** Close every panel for a view switch: no trip through history. */
    closeAll() {
      const open = openOne();
      if (!open) return;
      cause = 'silent';
      open.sheet.close();
    },
    /** Call after the page's URL changes, so Back from a panel keeps the latest plan in the URL. */
    syncUrl() {
      if (entry) entryUrl = location.href;
    },
  };
}

export type SheetGroup = ReturnType<typeof createSheetGroup>;
