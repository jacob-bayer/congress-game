import {
  computeTotals,
  decodeShare,
  describeDeselections,
  emptySelection,
  encodeShare,
  formatBillions,
  indexDataset,
  isPlanHash,
  select,
  toggleWithChanges,
  type Dataset,
  type Politics,
  type Selection,
  type Totals,
  type VehicleChoice,
  type View,
} from '../engine';
import { createCompletion } from './completion';
import { h } from './dom';
import { createFeedback, type SendFeedback } from './feedback';
import { createMasthead } from './masthead';
import { linkNotices as noticesFor, planSummary } from './messages';
import { createPoliticsLayer, type PoliticsLayer } from './politics';
import { createScoreboard } from './scoreboard';
import { createSections } from './sections';
import { createThemeToggle } from './theme-toggle';
import { createToast } from './toast';

export interface AppOptions {
  /** Shown as a small badge, e.g. when a dev-only dataset is loaded. */
  devLabel?: string;
  /** The political layer. Without it the page offers no "Could it pass?" view. */
  politics?: Politics;
  /** Sends anonymous feedback. Without it the page shows no Feedback button. */
  sendFeedback?: SendFeedback;
}

function shareUrl(hash: string): string {
  const { origin, pathname, search } = window.location;
  return `${origin}${pathname}${search}${hash ? `#${hash}` : ''}`;
}

/**
 * History entries this page writes carry its session id under this key in `history.state` (other
 * keys there are kept). Stepping Back or Forward onto an entry of the current session is a step
 * between views; an entry without it is a link someone pasted or edited.
 */
const HISTORY_KEY = 'fixTheBudget';
const historyState = (): Record<string, unknown> => {
  const state: unknown = window.history.state;
  return state && typeof state === 'object' ? (state as Record<string, unknown>) : {};
};
const entrySession = (): string | undefined => {
  const id = historyState()[HISTORY_KEY];
  return typeof id === 'string' ? id : undefined;
};
const newSession = () => Math.random().toString(36).slice(2, 10);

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

export function mountApp(root: HTMLElement, dataset: Dataset, options: AppOptions = {}) {
  const index = indexDataset(dataset);
  document.title = dataset.title;

  const politics = options.politics;

  // A hash that isn't a plan (e.g. someone linked to #options) leaves the plan empty. Old links
  // (no `v`, no `veh`) open in "Your budget" with the best available vehicle.
  const initialHash = window.location.hash;
  const initial = isPlanHash(initialHash)
    ? decodeShare(index, initialHash)
    : { selection: emptySelection, unknown: [] as string[], dropped: [] as string[], view: 'budget' as View, vehicle: 'best' as VehicleChoice };
  let selection: Selection = initial.selection;
  let totals: Totals = computeTotals(index, selection);
  let hintDismissed = selection.size > 0;
  // Switching views or vehicles never changes the plan.
  let view: View = politics ? initial.view : 'budget';
  let vehicle: VehicleChoice = politics ? initial.vehicle : 'best';

  /**
   * What a link got wrong: options that no longer exist, options a later choice in the link
   * replaced, and (with the political layer) an unknown bill.
   */
  const linkNotices = (decoded: { unknown: readonly string[]; dropped: readonly string[]; unknownVehicle?: string }): string[] =>
    noticesFor(decoded, politics?.content.bestAvailable);

  /** The share link's hash: the plan, plus the view and vehicle when the political layer is on. */
  const currentHash = () => encodeShare(index, selection, politics ? { view, vehicle } : {});

  // The one live region: every change is announced here, in a single message.
  const status = h('div', { class: 'visually-hidden', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
  let announceTimer = 0;
  const announce = (message: string) => {
    // Clear first so repeating the same message is still announced.
    window.clearTimeout(announceTimer);
    status.textContent = '';
    // While a panel is open the page behind it is inert, its live region too: speak from the panel.
    const region = layer?.liveRegion() ?? status;
    region.textContent = '';
    announceTimer = window.setTimeout(() => (region.textContent = message), 50);
  };

  // A visible notice that fades, for changes the player might not see: overlapping options
  // deselected elsewhere on the page, or stale ids in a link. Screen readers get the same text
  // through `status`. Reset's notice also offers Undo.
  const toast = createToast();
  const showNotice = (message: string) => toast.show(message);

  const copyTimers = new WeakMap<HTMLButtonElement, number>();
  /** Copies text, then shows the result on the button for 2 seconds and announces it. */
  async function copyFrom(button: HTMLButtonElement, text: string, labels: { idle: string; done: string; announced: string; failed: string }) {
    const ok = await copyText(text);
    window.clearTimeout(copyTimers.get(button));
    button.textContent = ok ? labels.done : 'Copy failed';
    announce(ok ? labels.announced : labels.failed);
    copyTimers.set(button, window.setTimeout(() => (button.textContent = labels.idle), 2000));
  }

  async function copyLink(button: HTMLButtonElement) {
    if (selection.size === 0) return;
    await copyFrom(button, shareUrl(currentHash()), {
      idle: 'Copy link',
      done: 'Link copied',
      announced: 'Link to your plan copied to the clipboard.',
      failed: 'Could not copy the link. Copy it from the address bar instead.',
    });
  }

  /** "Copy summary" (O-7): a factual paragraph about the plan, then its link. */
  async function copySummary(button: HTMLButtonElement) {
    if (selection.size === 0) return;
    const text = planSummary({ title: dataset.title, totals, choices: selection.size, url: shareUrl(currentHash()) });
    await copyFrom(button, text, {
      idle: 'Copy summary',
      done: 'Summary copied',
      announced: 'A summary of your plan, with its link, copied to the clipboard.',
      failed: 'Could not copy the summary.',
    });
  }

  /**
   * Clears the plan and offers Undo for a few seconds, which restores exactly the plan that was
   * there. From the keyboard, focus moves to Undo (Escape or Tab moves on); a mouse or touch reset
   * leaves focus alone, so a later Space can't undo by accident.
   */
  function resetPlan(button: HTMLButtonElement, viaKeyboard: boolean) {
    if (selection.size === 0) return;
    const previous = selection;
    setSelection(emptySelection);
    announce('Plan reset. Nothing selected.');
    toast.show('Plan reset.', {
      action: { label: 'Undo', name: 'Undo reset', onAction: () => undoReset(previous) },
      duration: 8000,
      focusAction: viaKeyboard,
      returnFocus: button,
    });
  }

  function undoReset(previous: Selection) {
    // Any change to the plan after the reset hides Undo, so the plan here is still empty.
    setSelection(previous);
    announce(`Plan restored. ${progress()}${layer && view === 'law' ? ` ${layer.verdict}` : ''}`);
  }

  const scoreboard = createScoreboard(index, {
    onReset: resetPlan,
    onCopyLink: copyLink,
    onViewPlan() {
      completion.el.scrollIntoView({ block: 'start' });
      completion.heading.focus({ preventScroll: true });
    },
  });

  const progress = () =>
    totals.years
      .map((t) =>
        t.closed ? `${t.year} gap closed${t.surplus > 0 ? `, ${formatBillions(t.surplus)} surplus` : ''}.` : `${t.year}: ${formatBillions(t.remaining)} left.`,
      )
      .join(' ');

  // ---- The opt-in political layer ("Could it pass?") -------------------------------------------
  const layer: PoliticsLayer | null = politics
    ? createPoliticsLayer(index, politics, {
        onView: (next, then) => setView(next, then),
        onVehicle: (next) => setVehicle(next),
        onLoad(ids, kind) {
          let next: Selection = emptySelection;
          for (const id of ids) next = select(index, next, id);
          toast.dismissAction();
          setSelection(next);
          const copy = politics.content.copy;
          announce(`${kind === 'overlap' ? `Loaded: ${copy.debriefOverlap}.` : 'Your plan is back.'} ${progress()} ${layer?.verdict ?? ''}`.trim());
        },
        onAdd(id) {
          if (!selection.has(id)) handleToggle(id);
        },
      })
    : null;

  /** A tick (or a suggestion chip in "What each side needs"): change the plan and say what changed. */
  function handleToggle(id: string) {
    const wasDone = totals.done;
    const change = toggleWithChanges(index, selection, id);
    toast.dismissAction(); // a pending Undo would now throw this change away
    setSelection(change.selection);

    const parts: string[] = [];
    if (change.selected.length) parts.push(`Selected ${change.selected.map((o) => o.title).join(', ')}.`);
    const swapped = change.deselected.filter((d) => d.reason.type === 'group');
    if (swapped.length) parts.push(`Replaced ${swapped.map((d) => d.option.title).join(', ')}.`);
    if (change.deselected.some((d) => d.reason.type === 'toggled')) parts.push(`Removed ${change.deselected[0]!.option.title}.`);
    // Overlap deselections can happen far from the click: say so here and show it on screen.
    const overlaps = describeDeselections(change.deselected);
    if (overlaps.length) {
      parts.push(...overlaps);
      showNotice(overlaps.join(' '));
    }
    parts.push(progress());
    if (totals.done && !wasDone) parts.push('You closed both gaps. Your plan summary is at the end of the page.');
    if (layer && view === 'law') parts.push(layer.verdict);
    layer?.planEdited();
    announce(parts.join(' '));
  }

  const sections = createSections(index, {
    onToggle: handleToggle,
    decorate: (option, row) => layer?.decorate(option, row) ?? null,
  });
  const completion = createCompletion(index, { onCopyLink: copyLink });

  const bottomReset = h('button', { type: 'button', class: 'btn' }, 'Reset');
  bottomReset.addEventListener('click', (event) => resetPlan(bottomReset, event.detail === 0));
  const bottomCopy = h('button', { type: 'button', class: 'btn' }, 'Copy link');
  bottomCopy.addEventListener('click', () => copyLink(bottomCopy));

  const placeholderBanner = dataset.placeholder
    ? h(
        'p',
        { class: 'placeholder-banner', role: 'note' },
        h('strong', null, 'Placeholder data. '),
        'Every figure on this page is a dummy value for development, not a real estimate.',
      )
    : null;

  const notes = h(
    'footer',
    { class: 'page-notes' },
    dataset.notes.map((note, i) => h('p', { class: 'notes' }, i === 0 ? h('span', { class: 'notes-label' }, 'Notes: ') : null, note)),
    dataset.credits && h('p', { class: 'credits' }, dataset.credits),
    dataset.sources.length > 0 &&
      h(
        'p',
        { class: 'sources' },
        h('span', { class: 'sources-label' }, 'Sources: '),
        dataset.sources.flatMap((source, i) => [
          i > 0 ? '; ' : '',
          source.url ? h('a', { href: source.url, target: '_blank', rel: 'noopener noreferrer' }, source.text) : source.text,
        ]),
      ),
  );

  const optionsEl = h('div', { id: 'options', tabindex: '-1' }, sections.el);

  // Beside the completion panel's Copy link.
  const summaryButton = h('button', { type: 'button', class: 'btn copy-summary' }, 'Copy summary');
  summaryButton.addEventListener('click', () => copySummary(summaryButton));
  (completion.el.querySelector('.share-row') ?? completion.el).append(summaryButton);

  scoreboard.compact.append(sections.jumpBar);
  if (layer) {
    scoreboard.el.append(layer.strip);
    scoreboard.el.querySelector('.split')?.append(layer.splitLink);
    scoreboard.compact.querySelector('.compact-inner')?.append(layer.compactRow);
    completion.el.append(...layer.completionLinks);
  }
  // The skip link moves focus itself. Following its href would replace the plan in the URL with
  // #options (and add a history entry).
  const skipLink = h('a', { class: 'skip-link', href: '#options' }, 'Skip to the options');
  skipLink.addEventListener('click', (event) => {
    event.preventDefault();
    optionsEl.scrollIntoView({ block: 'start' });
    optionsEl.focus({ preventScroll: true });
  });

  const feedback = options.sendFeedback ? createFeedback(options.sendFeedback) : null;

  root.replaceChildren(
    skipLink,
    h('div', { class: 'corner-tools' }, feedback?.button, createThemeToggle()),
    ...(options.devLabel ? [h('p', { class: 'dev-badge' }, options.devLabel)] : []),
    h(
      'main',
      { class: 'page' },
      createMasthead(dataset, placeholderBanner),
      scoreboard.el,
      scoreboard.compact,
      layer?.trades,
      layer?.vehicleLine,
      optionsEl,
      h('div', { class: 'bottom-actions' }, bottomReset, bottomCopy),
      completion.el,
      notes,
    ),
    toast.el,
    status,
    ...(layer?.sheets ?? []),
    ...(feedback ? [feedback.dialog] : []),
  );

  function render() {
    totals = computeTotals(index, selection);
    if (selection.size > 0) hintDismissed = true;
    root.classList.toggle('hint-dismissed', hintDismissed);
    scoreboard.update(totals, selection.size);
    sections.update(selection);
    completion.update(totals, selection, shareUrl(currentHash()));
    if (layer) {
      root.classList.toggle('view-law', view === 'law');
      root.classList.toggle('view-budget', view !== 'law');
      if (view === 'law') layer.update(selection, totals, vehicle);
    }
    for (const button of [bottomReset, bottomCopy]) button.setAttribute('aria-disabled', String(selection.size === 0));
  }

  // ---- History ---------------------------------------------------------------------------------
  // Ticks and bill changes replace the current entry: Back never steps through clicks, and
  // replaceState fires no hashchange. A view switch adds an entry, so Back returns to the other
  // view (P2-10). That entry's link may predate later ticks, so stepping onto an entry of this
  // session changes only the view; the plan and bill stay as they are.
  let session = entrySession() ?? newSession();
  const writeHistory = (mode: 'push' | 'replace') => {
    const url = shareUrl(currentHash());
    if (mode === 'push') {
      // Back and Forward between views then keep the scroll position, as the toggle does (scroll
      // anchoring keeps the same rows in view); the browser's own restore would land elsewhere,
      // since the other view's extra blocks change the page's height. Set on both entries.
      window.history.scrollRestoration = 'manual';
      window.history.pushState({ [HISTORY_KEY]: session }, '', url);
    } else window.history.replaceState({ ...historyState(), [HISTORY_KEY]: session }, '', url);
  };
  // Mark the entry the page opened on, without touching its link.
  window.history.replaceState({ ...historyState(), [HISTORY_KEY]: session }, '', window.location.href);

  function setSelection(next: Selection) {
    selection = next;
    writeHistory('replace');
    render();
  }

  /** Shows a view, from a click or a step through history. The plan stays exactly as it is. */
  function showView(next: View) {
    view = next;
    if (view === 'budget') layer!.closeAll();
    render();
    syncStickyOffset();
    const copy = politics!.content.copy;
    announce(view === 'law' ? `${copy.viewLaw} ${layer!.verdict}` : copy.viewBudget);
  }

  /** Switches views from a control on the page, adding a history entry. */
  function setView(next: View, then?: () => void) {
    if (!layer || next === view) {
      then?.();
      return;
    }
    view = next;
    writeHistory('push');
    showView(next);
    // The control that was clicked may have just been hidden; keep focus on its counterpart.
    if (!then) (view === 'law' ? layer.focusLaw() : layer.focusBudget())?.focus({ preventScroll: true });
    then?.();
  }

  /** Changes the vehicle. The plan stays exactly as it is. */
  function setVehicle(next: VehicleChoice) {
    if (!layer || next === vehicle) return;
    vehicle = next;
    writeHistory('replace');
    render();
    announce(layer.verdict);
  }

  // A pasted link, an edited hash, or Back/Forward. In-page anchors are ignored.
  window.addEventListener('hashchange', () => {
    const hash = window.location.hash;
    if (!isPlanHash(hash)) return;
    const decoded = decodeShare(index, hash);
    const onEntry = entrySession();
    if (layer && onEntry === session) {
      // Back or Forward across a view switch made here: only the view changes, and the entry's
      // link catches up with the plan.
      const focused = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
      if (decoded.view !== view) showView(decoded.view);
      writeHistory('replace');
      // Focus on a control the switch just hid (e.g. the view toggle) moves to its counterpart.
      if (focused && !focused.getClientRects().length) {
        (view === 'law' ? layer.focusLaw() : layer.focusBudget())?.focus({ preventScroll: true });
      }
      return;
    }
    // Someone else's link, or an entry from before one: it says what to show.
    session = onEntry ?? newSession();
    const notices = linkNotices(decoded);
    if (notices.length) showNotice(notices.join(' '));
    const parts = [...notices];
    const planChanged = encodeShare(index, decoded.selection) !== encodeShare(index, selection);
    const viewChanged = !!layer && decoded.view !== view;
    const vehicleChanged = !!layer && decoded.vehicle !== vehicle;
    if (layer) {
      if (decoded.view === 'budget') layer.closeAll();
      view = decoded.view;
      vehicle = decoded.vehicle;
    }
    if (planChanged) {
      layer?.planEdited();
      toast.dismissAction();
      setSelection(decoded.selection);
      parts.push(decoded.selection.size ? `Loaded the plan from the link. ${progress()}` : 'Plan cleared. Nothing selected.');
    } else {
      setSelection(selection); // view or vehicle only
    }
    // Announce a view or bill switch the way setView and setVehicle do.
    if (layer && (viewChanged || ((vehicleChanged || planChanged) && view === 'law'))) {
      const copy = politics!.content.copy;
      if (view === 'law') parts.push(viewChanged ? `${copy.viewLaw} ${layer.verdict}` : layer.verdict);
      else parts.push(copy.viewBudget);
    }
    if (viewChanged) syncStickyOffset();
    if (parts.length) announce(parts.join(' '));
  });

  // ---- Layout helpers -------------------------------------------------------------------------

  // Sticky offsets, so focused rows and scroll targets don't hide under the sticky bars: the
  // scoreboard (desktop) or the compact bar (narrow or short screens), plus a section header,
  // which sticks beneath the scoreboard on wider screens.
  let stickyOffset = 0;
  let headOffset = 0;
  const syncStickyOffset = () => {
    const compactShown = getComputedStyle(scoreboard.compact).display !== 'none';
    stickyOffset = getComputedStyle(scoreboard.el).position === 'sticky' ? scoreboard.el.offsetHeight : compactShown ? scoreboard.compact.offsetHeight : 0;
    const head = root.querySelector<HTMLElement>('.category-head');
    headOffset = head && getComputedStyle(head).position === 'sticky' ? head.offsetHeight : 0;
    document.documentElement.style.setProperty('--sticky-offset', `${stickyOffset}px`);
    document.documentElement.style.setProperty('--head-offset', `${headOffset}px`);
  };
  const stickyObserver = new ResizeObserver(syncStickyOffset);
  stickyObserver.observe(scoreboard.el);
  stickyObserver.observe(scoreboard.compact);
  window.addEventListener('resize', syncStickyOffset);

  // On narrow or short screens the full scoreboard scrolls away; reveal the compact bar only then,
  // so the two never show at once.
  new IntersectionObserver(
    ([entry]) => {
      const gone = !!entry && !entry.isIntersecting && entry.boundingClientRect.top < 0;
      scoreboard.compact.classList.toggle('is-revealed', gone);
    },
    { threshold: 0 },
  ).observe(scoreboard.el);

  // Keyboard focus: keep whatever has focus below the sticky bars and above the bottom edge (for a
  // checkbox, its whole row). Browsers scroll the element into view but don't always clear the
  // sticky areas, and Firefox can leave it partly off-screen.
  const main = root.querySelector('main')!;
  document.addEventListener('focusin', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement) || !target.matches(':focus-visible')) return;
    if (!main.contains(target) || scoreboard.el.contains(target)) return;
    requestAnimationFrame(() => {
      if (document.activeElement !== target) return; // focus has already moved on
      const box = (target.classList.contains('check') && target.closest<HTMLElement>('.option')) || target;
      const rect = box.getBoundingClientRect();
      const top = stickyOffset + headOffset;
      const bottom = window.innerHeight - 16;
      if (rect.top >= top && rect.bottom <= bottom) return;
      box.scrollIntoView({ block: rect.height > bottom - top ? 'start' : 'nearest' });
    });
  });

  render();
  scoreboard.layout();
  syncStickyOffset();

  const initialNotices = linkNotices(initial);
  if (initialNotices.length) {
    const message = initialNotices.join(' ');
    if (initial.unknown.length) console.warn(`Unknown ids: ${initial.unknown.join(', ')}`);
    showNotice(message);
    announce(message);
  }
}
