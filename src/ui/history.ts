/**
 * The page's history entries (ux P2-10). Ticks and bill changes replace the current entry: Back never
 * steps through clicks, and replaceState fires no hashchange. A view switch adds an entry, so Back
 * returns to the other view. Entries this page writes carry its session id under HISTORY_KEY in
 * `history.state` (other keys there, such as an open panel's, are kept). Stepping Back or Forward onto
 * an entry of the current session is a step between views; an entry without it is a link someone
 * pasted or edited.
 */
const HISTORY_KEY = 'fixTheBudget';

/** `history.state` as an object, keys written by others included; empty when it holds nothing. */
export function historyState(): Record<string, unknown> {
  const state: unknown = window.history.state;
  return state && typeof state === 'object' ? (state as Record<string, unknown>) : {};
}

const entrySession = (): string | undefined => {
  const id = historyState()[HISTORY_KEY];
  return typeof id === 'string' ? id : undefined;
};
const newSession = () => Math.random().toString(36).slice(2, 10);

/** Starts the page's session on the entry it opened on (marked, its link untouched). `url` is the share link to write. */
export function createPageHistory(url: () => string) {
  let session = entrySession() ?? newSession();
  window.history.replaceState({ ...historyState(), [HISTORY_KEY]: session }, '', window.location.href);
  return {
    /** Replace the current entry's link, or push a new entry (a view switch). */
    write(mode: 'push' | 'replace') {
      if (mode === 'push') {
        // Back and Forward between views then keep the scroll position, as the toggle does (scroll
        // anchoring keeps the same rows in view); the browser's own restore would land elsewhere,
        // since the other view's extra blocks change the page's height. Set on both entries.
        window.history.scrollRestoration = 'manual';
        window.history.pushState({ [HISTORY_KEY]: session }, '', url());
      } else window.history.replaceState({ ...historyState(), [HISTORY_KEY]: session }, '', url());
    },
    /** True when the current entry is one this session wrote: a step between views, not a new link. */
    onOwnEntry: () => entrySession() === session,
    /** Take over the current entry's session, or start a new one (a pasted link, an entry from before). */
    adopt() {
      session = entrySession() ?? newSession();
    },
  };
}
