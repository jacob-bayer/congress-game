import { h } from './dom';

/**
 * The page's one live region: every change is announced here, in a single message. While a panel is
 * open the page behind it is inert, its live region too, so the message goes to the open panel's own
 * region instead (`panelRegion`, code review B2).
 */
export function createAnnouncer(panelRegion: () => HTMLElement | null) {
  const el = h('div', { class: 'visually-hidden', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
  let timer = 0;
  return {
    el,
    announce(message: string) {
      // Clear first so repeating the same message is still announced.
      window.clearTimeout(timer);
      el.textContent = '';
      const region = panelRegion() ?? el;
      region.textContent = '';
      timer = window.setTimeout(() => (region.textContent = message), 50);
    },
  };
}
