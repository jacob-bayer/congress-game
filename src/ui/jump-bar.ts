import type { Category } from '../engine';
import { h } from './dom';

/**
 * O-3: a row of section chips for phones ("Domestic · Defense · Health …"), with the section on
 * screen marked. It lives in the compact bar and is hidden from screen readers, so the chips are a
 * touch and mouse shortcut, out of the tab order: keyboard and screen-reader users move by the
 * section headings. Buttons, not links: a link would replace the
 * plan in the URL. Hidden by CSS on wider screens.
 */
export function createJumpBar(categories: readonly Category[], sections: readonly HTMLElement[]): HTMLElement {
  const chips = categories.map((category, i) => {
    const chip = h('button', { type: 'button', class: 'jump-chip', tabindex: '-1' }, category.shortTitle ?? category.title);
    chip.addEventListener('click', () => {
      // The page's scroll padding already clears the compact bar, this row included.
      sections[i]!.scrollIntoView({ block: 'start' });
      chip.blur();
    });
    return chip;
  });
  const bar = h('div', { class: 'jump-bar', 'aria-hidden': 'true' }, chips);

  let current = -1;
  let frame = 0;
  const markCurrent = () => {
    frame = 0;
    if (bar.getClientRects().length === 0) return; // not shown (wider screens)
    // The current section is the last one whose heading is within 40 px of the bar (a jump lands
    // it 12 px below, the page's scroll padding).
    const line = Math.max(0, bar.getBoundingClientRect().bottom) + 40;
    let next = 0;
    sections.forEach((section, i) => {
      if (section.getBoundingClientRect().top <= line) next = i;
    });
    if (next === current) return;
    chips[current]?.classList.remove('is-current');
    current = next;
    chips[current]!.classList.add('is-current');
    revealCurrent();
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
  schedule();
  return bar;
}
