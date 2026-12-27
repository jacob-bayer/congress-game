import { h, setText } from '../dom';
import { linkButton } from './controls';
import type { AssessmentDisplay, BillActionsDisplay } from './display';
import { ratingEl } from './parts';

export interface GateStripLabels {
  /** "Could it pass?" */
  heading: string;
  /** "Beta", if the layer is labelled beta. */
  beta?: string;
  /** "Why" */
  why: string;
}

/** The steps as list items, "Bill: No path in 2027", "House: not reached": the strip and the debrief share them. */
export function stepItems(a: AssessmentDisplay): HTMLElement[] {
  return a.steps.map((step) =>
    h(
      'li',
      { class: `gate${step.kind === 'bill' ? ' is-bill' : ''}${step.reached ? '' : ' is-not-reached'}` },
      h('span', { class: 'gate-name' }, `${step.label}: `),
      step.reached ? ratingEl(step.rating) : h('span', { class: 'gate-skip' }, a.notReached),
    ),
  );
}

/**
 * One line in the sticky scoreboard, updated on every tick (synthesis §1 step 4):
 * "COULD IT PASS?  House: Has a path · Senate (60): Needs a trade · President: Long shot → Long shot  Why ▸".
 * Every step is shown, not only the first one that falls short. When the bill limits the plan it comes
 * first: "Bill: No path in 2027 · House: not reached · … → No path in 2027".
 */
export interface GateStripActions {
  onWhy(button: HTMLButtonElement): void;
  /** "Remove these N" (ux-retest P2-C). Without it, the strip offers no remove button. */
  onRemove?(ids: string[], notice: string, viaKeyboard: boolean): void;
  /** "Switch to a bipartisan bill". */
  onSwitch(vehicle: string): void;
}

export function createGateStrip(labels: GateStripLabels, actions: GateStripActions, trailing?: HTMLElement) {
  const headingId = 'gate-strip-h';
  const gates = h('ol', { class: 'gates', 'aria-labelledby': headingId });
  const overall = h('span', { class: 'gate-overall' });
  const why = linkButton(labels.why, (b) => actions.onWhy(b), 'gate-why');
  // The oldest date that bears on the plan (synthesis §5).
  const asOf = h('span', { class: 'asof gate-asof' });
  // Shown instead of a rating while the plan is empty.
  const prompt = h('span', { class: 'gate-empty', hidden: true });
  // The eligibility cap, when the overall rating is below every step's (one line under the strip).
  const cap = h('p', { class: 'gate-cap', hidden: true });
  // What to do when the bill can't carry part of the plan: remove those options, or switch bills (ux-retest P2-C).
  let fix: BillActionsDisplay = {};
  const remove = h('button', { type: 'button', class: 'btn gate-action gate-remove' });
  remove.addEventListener('click', (e) => {
    if (fix.remove) actions.onRemove?.(fix.remove.ids, fix.remove.notice, e.detail === 0);
  });
  const switchTo = h('button', { type: 'button', class: 'btn gate-action gate-switch' });
  switchTo.addEventListener('click', () => {
    if (fix.switchTo) actions.onSwitch(fix.switchTo.vehicle);
  });
  const fixes = h('p', { class: 'gate-actions', hidden: true }, remove, switchTo);
  const el = h(
    'div',
    { class: 'gate-strip law-only' },
    h('span', { class: 'pol-label', id: headingId }, labels.heading, labels.beta && h('span', { class: 'beta' }, labels.beta)),
    gates,
    overall,
    prompt,
    why,
    asOf,
    trailing,
    cap,
    fixes,
  );

  return {
    el,
    why,
    /** An empty plan has nothing to rate: say so instead of showing a rating. */
    empty(text: string) {
      setText(prompt, text);
      prompt.hidden = false;
      gates.hidden = overall.hidden = asOf.hidden = cap.hidden = fixes.hidden = true;
    },
    update(a: AssessmentDisplay, actionsShown: BillActionsDisplay = {}) {
      prompt.hidden = true;
      gates.hidden = overall.hidden = asOf.hidden = false;
      gates.replaceChildren(...stepItems(a));
      overall.replaceChildren(
        h('span', { class: 'arrow', 'aria-hidden': 'true' }, '→'),
        h('span', { class: 'visually-hidden' }, 'Overall: '),
        // The steps just before it say which state a "Needs a trade" is; the overall doesn't repeat it.
        ratingEl(a.overall, false, { basis: false }),
      );
      setText(asOf, a.asOf);
      setText(cap, a.cap ?? '');
      cap.hidden = !a.cap;
      asOf.classList.toggle('is-stale', a.stale);
      fix = actionsShown;
      const canRemove = !!(fix.remove && actions.onRemove);
      remove.hidden = !canRemove;
      switchTo.hidden = !fix.switchTo;
      fixes.hidden = !canRemove && !fix.switchTo;
      if (fix.remove) {
        setText(remove, fix.remove.label);
        remove.setAttribute('aria-label', fix.remove.name);
      }
      if (fix.switchTo) setText(switchTo, fix.switchTo.label);
    },
  };
}

/**
 * The phone/short-screen version: a third row on the compact bar. The compact bar repeats the
 * scoreboard and is hidden from screen readers, so this row is a tap target only; keyboard and
 * screen-reader users reach the same panel from the gate strip.
 */
export function createCompactGates(heading: string, onOpen: () => void) {
  const overall = h('span', { class: 'compact-overall' });
  const steps = h('span', { class: 'compact-gates' });
  // The words run on as text, the steps on their own line, and the caret keeps a column of its own at the
  // right, so a long "Needs trade (…)" wraps without pushing the caret onto a line by itself.
  const el = h(
    'div',
    { class: 'compact-law law-only' },
    h('span', { class: 'compact-main' }, h('span', { class: 'compact-label' }, heading), ' ', overall, steps),
    h('span', { class: 'caret' }, '▸'),
  );
  el.addEventListener('click', onOpen);
  return {
    el,
    empty(text: string) {
      overall.replaceChildren();
      steps.textContent = text;
    },
    update(a: AssessmentDisplay) {
      overall.replaceChildren(ratingEl(a.overall, true));
      // "House: Path · Senate: Needs trade · President: Long shot"; "—" for a step not reached. The bar is
      // narrow, so labels drop their parenthetical ("Senate (60 votes)"); the strip and debrief keep it.
      steps.textContent = a.steps.map((step) => `${step.label.replace(/\s*\(.*\)$/, '')}: ${step.reached ? (step.rating.short ?? step.rating.label) : '—'}`).join(' · ');
    },
  };
}
