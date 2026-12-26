import {
  computeTotals,
  decodeShare,
  describeDeselections,
  emptySelection,
  encodeShare,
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
import { createAnnouncer } from './announcer';
import { copyFromButton } from './clipboard';
import { createCompletion } from './completion';
import { h } from './dom';
import { createFeedback, type SendFeedback } from './feedback';
import { createPageNotes } from './footer';
import { createPageHistory } from './history';
import { createMasthead } from './masthead';
import { BOTH_CLOSED, COPY_LINK, COPY_SUMMARY, linkNotices as noticesFor, planSummary, progressText, toggleAnnouncement, type LinkProblems } from './messages';
import { removeFromPlan } from './plan-edits';
import { createPoliticsLayer, type PoliticsLayer } from './politics';
import { createPlanButtons, createScoreboard } from './scoreboard';
import { createSections } from './sections';
import { createStickyLayout } from './sticky';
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

/** This page's URL with `hash` as its hash. */
function shareUrl(hash: string): string {
  const { origin, pathname, search } = window.location;
  return `${origin}${pathname}${search}${hash ? `#${hash}` : ''}`;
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

  /** What a link got wrong (an unknown bill only counts with the political layer). */
  const linkNotices = (decoded: LinkProblems) => noticesFor(decoded, politics?.content.bestAvailable);

  /** The share link: the plan, plus the view and vehicle when the political layer is on. */
  const shareLink = () => shareUrl(encodeShare(index, selection, politics ? { view, vehicle } : {}));

  // Every change is announced in one message (announcer.ts), from the open panel if there is one.
  const announcer = createAnnouncer(() => layer?.liveRegion() ?? null);
  const announce = announcer.announce;

  // A visible notice that fades, for changes the player might not see: overlapping options
  // deselected elsewhere on the page, or stale ids in a link. Screen readers get the same text
  // through the live region. Reset's notice also offers Undo.
  const toast = createToast();

  // A failed copy says on screen what to do instead (ux-retest P3-8), not just "Copy failed".
  async function copyLink(button: HTMLButtonElement) {
    if (selection.size === 0) return;
    if (!(await copyFromButton(button, shareLink(), COPY_LINK, announce))) toast.show(COPY_LINK.failed);
  }

  /** "Copy summary" (O-7): a factual paragraph about the plan, then its link. */
  async function copySummary(button: HTMLButtonElement) {
    if (selection.size === 0) return;
    const text = planSummary({ title: dataset.title, totals, choices: selection.size, url: shareLink() });
    if (!(await copyFromButton(button, text, COPY_SUMMARY, announce))) toast.show(COPY_SUMMARY.failed);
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

  /** Undo for Reset and Remove: puts back exactly the plan there was. */
  function restorePlan(previous: Selection, message: string) {
    // Any change to the plan after the reset or removal hides Undo, so nothing else has changed since.
    setSelection(previous);
    const verdict = lawVerdict();
    announce(`${message} ${progress()}${verdict !== undefined ? ` ${verdict}` : ''}`);
  }
  const undoReset = (previous: Selection) => restorePlan(previous, 'Plan restored.');

  /**
   * The political layer's onRemove (the bill gate's "Remove these N"): takes those options out of the
   * plan, says `notice` (the layer's words) in the live region and in a toast with Undo, the way Reset
   * does. From the keyboard, focus moves to Undo; it goes to `returnFocus` when the toast goes. Ids
   * not in the plan are ignored.
   */
  function removeOptions(ids: readonly string[], notice: string, returnFocus: HTMLElement, viaKeyboard: boolean) {
    const { selection: next, removed } = removeFromPlan(index, selection, ids);
    if (!removed.length) return;
    const previous = selection;
    toast.dismissAction();
    setSelection(next);
    layer?.planEdited();
    const verdict = lawVerdict();
    announce(`${notice} ${progress()}${verdict !== undefined ? ` ${verdict}` : ''}`);
    toast.show(notice, {
      action: { label: 'Undo', name: 'Undo remove', onAction: () => restorePlan(previous, removed.length === 1 ? 'Choice restored.' : 'Choices restored.') },
      duration: 8000,
      focusAction: viaKeyboard,
      returnFocus,
    });
  }

  /** "See your plan ↓" (the scoreboard, the compact bar, the toast): the completion panel, focused. */
  function viewPlan() {
    completion.el.scrollIntoView({ block: 'start' });
    completion.heading.focus({ preventScroll: true });
  }

  const scoreboard = createScoreboard(index, { onReset: resetPlan, onCopyLink: copyLink, onViewPlan: viewPlan });

  const progress = () => progressText(totals);
  /** The verdict, while "Could it pass?" is showing. */
  const lawVerdict = () => (layer && view === 'law' ? layer.verdict : undefined);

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
        onRemove: removeOptions,
      })
    : null;

  // The first time the player closes both gaps, a toast offers "See your plan" unless the
  // scoreboard's own button is on screen (ux-retest P2-A: on a phone the gaps close far down the list).
  let closedOnce = false;

  /** A tick (or a suggestion chip in "What each side needs"): change the plan and say what changed. */
  function handleToggle(id: string) {
    const wasDone = totals.done;
    const change = toggleWithChanges(index, selection, id);
    toast.dismissAction(); // a pending Undo would now throw this change away
    setSelection(change.selection);
    const justClosed = totals.done && !wasDone;

    // Overlap deselections can happen far from the click: say so, and show it on screen.
    const overlaps = describeDeselections(change.deselected);
    if (justClosed && !closedOnce && !scoreboard.viewPlanOnScreen()) {
      toast.show([...overlaps, BOTH_CLOSED].join(' '), { action: { label: 'See your plan', onAction: viewPlan }, duration: 8000 });
    } else if (overlaps.length) toast.show(overlaps.join(' '));
    if (justClosed) closedOnce = true;
    layer?.planEdited();
    announce(toggleAnnouncement({ change, overlaps, totals, justClosed, verdict: lawVerdict() }));
  }

  const sections = createSections(index, {
    onToggle: handleToggle,
    decorate: (option, row) => layer?.decorate(option, row) ?? null,
  });
  const completion = createCompletion(index, { onCopyLink: copyLink });

  const bottomButtons = createPlanButtons({ onReset: resetPlan, onCopyLink: copyLink });

  const optionsEl = h('div', { id: 'options', tabindex: '-1' }, sections.el);

  // Beside the completion panel's Copy link.
  const summaryButton = h('button', { type: 'button', class: 'btn copy-summary' }, 'Copy summary');
  summaryButton.addEventListener('click', () => copySummary(summaryButton));
  completion.shareRow.append(summaryButton);

  scoreboard.addJumpBar(sections.jumpBar);
  if (layer) {
    scoreboard.el.append(layer.strip);
    scoreboard.split.append(layer.splitLink);
    scoreboard.addCompactMirror(layer.compactRow);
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
      createMasthead(dataset),
      scoreboard.el,
      scoreboard.compact,
      layer?.trades,
      layer?.vehicleLine,
      optionsEl,
      h('div', { class: 'bottom-actions' }, bottomButtons.reset, bottomButtons.copy),
      completion.el,
      createPageNotes(dataset),
    ),
    toast.el,
    announcer.el,
    ...(layer?.sheets ?? []),
    ...(feedback ? [feedback.dialog] : []),
  );

  function render() {
    totals = computeTotals(index, selection);
    if (selection.size > 0) hintDismissed = true;
    root.classList.toggle('hint-dismissed', hintDismissed);
    scoreboard.update(totals, selection.size);
    sections.update(selection);
    completion.update(totals, selection, shareLink());
    if (layer) {
      root.classList.toggle('view-law', view === 'law');
      root.classList.toggle('view-budget', view !== 'law');
      if (view === 'law') layer.update(selection, totals, vehicle);
    }
    bottomButtons.update(selection.size);
  }

  // ---- History (history.ts). A view switch's entry may predate later ticks, so stepping onto an
  // entry of this session changes only the view; the plan and bill stay as they are.
  const pageHistory = createPageHistory(shareLink);
  const writeHistory = pageHistory.write;

  function setSelection(next: Selection) {
    selection = next;
    writeHistory('replace');
    render();
  }

  /** What a view switch says: "Could it pass? Your plan: …", or "Your budget". */
  const viewAnnouncement = () => (view === 'law' ? `${politics!.content.copy.viewLaw} ${layer!.verdict}` : politics!.content.copy.viewBudget);
  /** A switch may hide the control that has focus (e.g. the view toggle): focus its counterpart. */
  const focusViewControl = () => (view === 'law' ? layer!.focusLaw() : layer!.focusBudget())?.focus({ preventScroll: true });

  /** Shows a view, from a click or a step through history. The plan stays exactly as it is. */
  function showView(next: View) {
    view = next;
    if (view === 'budget') layer!.closeAll();
    render();
    sticky.sync();
    announce(viewAnnouncement());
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
    if (!then) focusViewControl();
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
    if (layer && pageHistory.onOwnEntry()) {
      // Back or Forward across a view switch made here: only the view changes, and the entry's
      // link catches up with the plan.
      const focused = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
      if (decoded.view !== view) showView(decoded.view);
      writeHistory('replace');
      // Focus on a control the switch just hid (e.g. the view toggle) moves to its counterpart.
      if (focused && !focused.getClientRects().length) focusViewControl();
      return;
    }
    // Someone else's link, or an entry from before one: it says what to show.
    pageHistory.adopt();
    const notices = linkNotices(decoded);
    if (notices.length) toast.show(notices.join(' '));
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
    if (layer && (viewChanged || ((vehicleChanged || planChanged) && view === 'law'))) parts.push(viewChanged ? viewAnnouncement() : layer.verdict);
    if (viewChanged) sticky.sync();
    if (parts.length) announce(parts.join(' '));
  });

  // Keep scroll targets and keyboard focus clear of the sticky bars (sticky.ts).
  const sticky = createStickyLayout(root, scoreboard.el, scoreboard.compact);

  render();
  scoreboard.layout();
  sticky.sync();

  const initialNotices = linkNotices(initial);
  if (initialNotices.length) {
    const message = initialNotices.join(' ');
    if (initial.unknown.length) console.warn(`Unknown ids: ${initial.unknown.join(', ')}`);
    toast.show(message);
    announce(message);
  }
}
