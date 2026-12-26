/**
 * The sticky bars and what they cover: the scoreboard (desktop) or the compact bar (narrow or short
 * screens), plus a section header, which sticks beneath the scoreboard on wider screens.
 * - `--sticky-offset` and `--head-offset` on <html> say how tall they are, so scroll targets clear them;
 * - the compact bar is revealed only once the full scoreboard has scrolled away, so the two never
 *   show at once;
 * - keyboard focus is kept below the sticky bars and above the bottom edge (for a checkbox, its whole
 *   row). Browsers scroll the element into view but don't always clear the sticky areas, and Firefox
 *   can leave it partly off-screen.
 * Call the returned `sync` after a change that resizes the bars without resizing them (a view switch).
 */
export function createStickyLayout(root: HTMLElement, scoreboard: HTMLElement, compact: HTMLElement) {
  let stickyOffset = 0;
  let headOffset = 0;
  const sync = () => {
    const compactShown = getComputedStyle(compact).display !== 'none';
    stickyOffset = getComputedStyle(scoreboard).position === 'sticky' ? scoreboard.offsetHeight : compactShown ? compact.offsetHeight : 0;
    const head = root.querySelector<HTMLElement>('.category-head');
    headOffset = head && getComputedStyle(head).position === 'sticky' ? head.offsetHeight : 0;
    document.documentElement.style.setProperty('--sticky-offset', `${stickyOffset}px`);
    document.documentElement.style.setProperty('--head-offset', `${headOffset}px`);
  };
  const stickyObserver = new ResizeObserver(sync);
  stickyObserver.observe(scoreboard);
  stickyObserver.observe(compact);
  window.addEventListener('resize', sync);

  new IntersectionObserver(
    ([entry]) => {
      const gone = !!entry && !entry.isIntersecting && entry.boundingClientRect.top < 0;
      compact.classList.toggle('is-revealed', gone);
    },
    { threshold: 0 },
  ).observe(scoreboard);

  const main = root.querySelector('main')!;
  document.addEventListener('focusin', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement) || !target.matches(':focus-visible')) return;
    // The sticky bars themselves (the compact bar's "See your plan ↓") are always in view.
    if (!main.contains(target) || scoreboard.contains(target) || compact.contains(target)) return;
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

  return { sync };
}
