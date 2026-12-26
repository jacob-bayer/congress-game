import type { Category } from '../engine';
import { h } from './dom';

/**
 * O-3: a row of section chips for phones ("Domestic · Defense · Health …"), in the compact bar, with
 * the section on screen marked (`aria-current`). A labelled navigation that screen readers reach
 * while the bar shows (ux-retest P3-10); the chips stay out of the tab order, since keyboard users
 * move by the section headings and the skip link. A jump moves focus to the section's heading, so a
 * screen reader carries on reading from there. Buttons, not links: a link would replace the plan in
 * the URL. Hidden by CSS on wider screens. A section the page hides loses its chip.
 */
export function createJumpBar(categories: readonly Category[], sections: readonly HTMLElement[]): HTMLElement {
  const chips = categories.map((category, i) => {
    const chip = h('button', { type: 'button', class: 'jump-chip', tabindex: '-1' }, category.shortTitle ?? category.title);
    chip.addEventListener('click', () => {
      // The page's scroll padding already clears the compact bar, this row included.
      const section = sections[i]!;
      section.scrollIntoView({ block: 'start' });
      section.querySelector<HTMLElement>('h2[tabindex]')?.focus({ preventScroll: true });
    });
    return chip;
  });
  const bar = h('nav', { class: 'jump-bar', 'aria-label': 'Sections' }, chips);

  let current = -1;
  let frame = 0;
  const markCurrent = () => {
    frame = 0;
    if (bar.getClientRects().length === 0) return; // not shown (wider screens)
    // The current section is the last shown one whose heading is within 40 px of the bar (a jump
    // lands it 12 px below, the page's scroll padding).
    const line = Math.max(0, bar.getBoundingClientRect().bottom) + 40;
    let next = chips.findIndex((chip) => !chip.hidden);
    sections.forEach((section, i) => {
      if (!chips[i]!.hidden && section.getBoundingClientRect().top <= line) next = i;
    });
    if (next === current) return;
    unmark();
    current = next;
    chips[current]?.classList.add('is-current');
    chips[current]?.setAttribute('aria-current', 'true');
    revealCurrent();
  };
  const unmark = () => {
    chips[current]?.classList.remove('is-current');
    chips[current]?.removeAttribute('aria-current');
  };
  /** Scrolls the row so the current chip shows, a little in from the left. */
  const revealCurrent = () => {
    const chip = chips[current];
    if (chip) bar.scrollTo({ left: Math.max(0, chip.offsetLeft - 24) });
  };
  // The row narrows when "See your plan ↓" appears beside it: keep the current chip in view.
  new ResizeObserver(revealCurrent).observe(bar);
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(markCurrent);
  };
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  // A section the page hides (the "wanted by" filter in "Could it pass?" hides sections it leaves
  // empty) loses its chip; its size drops to zero, which the observer sees. Shown again, it's back.
  // On the next frame: hiding chips inside the callback resizes the bar, which would re-trigger
  // observers in the same frame ("ResizeObserver loop completed with undelivered notifications").
  let visibilityFrame = 0;
  const sizes = new ResizeObserver(() => {
    cancelAnimationFrame(visibilityFrame);
    visibilityFrame = requestAnimationFrame(syncVisibility);
  });
  const syncVisibility = () => {
    let changed = false;
    chips.forEach((chip, i) => {
      const hidden = sections[i]!.getClientRects().length === 0;
      if (chip.hidden !== hidden) changed = true;
      chip.hidden = hidden;
    });
    if (!changed) return;
    bar.classList.toggle('is-empty', chips.every((chip) => chip.hidden)); // the filter's empty state
    // Re-mark: the current section may be the one that went.
    unmark();
    current = -1;
    markCurrent();
  };
  for (const section of sections) sizes.observe(section);
  schedule();
  return bar;
}
