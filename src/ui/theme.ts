/**
 * Light/dark theme rules. Pure, so they can be unit-tested.
 *
 * By default the page follows the system setting. The toggle flips to the opposite of what is
 * showing and remembers that choice, unless the choice matches the system setting: then the stored
 * override is cleared and the page follows the system again. That gives a way back to "automatic"
 * without a third button state.
 *
 * index.html repeats the storage key and the attribute in a tiny inline script, so the stored
 * theme applies before first paint (no flash). A test keeps the two in sync.
 */
export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'budget-puzzle-theme';

/** A stored value, or null if it's missing or not a theme. */
export function parseTheme(value: unknown): Theme | null {
  return value === 'light' || value === 'dark' ? value : null;
}

export const systemTheme = (prefersDark: boolean): Theme => (prefersDark ? 'dark' : 'light');

/** What the page shows: the reader's override if there is one, else the system setting. */
export function effectiveTheme(override: Theme | null, prefersDark: boolean): Theme {
  return override ?? systemTheme(prefersDark);
}

/** The override to store after a click: the opposite theme, or null when that matches the system. */
export function toggleOverride(override: Theme | null, prefersDark: boolean): Theme | null {
  const next: Theme = effectiveTheme(override, prefersDark) === 'dark' ? 'light' : 'dark';
  return next === systemTheme(prefersDark) ? null : next;
}

/** The button's accessible name says what a click will do. */
export function toggleLabel(current: Theme): string {
  return current === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
}
