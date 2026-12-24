import { s } from './dom';
import { effectiveTheme, parseTheme, THEME_STORAGE_KEY, toggleLabel, toggleOverride, type Theme } from './theme';

// Storage can be missing or throw (private windows, blocked site data): the theme then just isn't
// remembered across reloads.
function readStored(): Theme | null {
  try {
    return parseTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return null;
  }
}

function writeStored(theme: Theme | null) {
  try {
    if (theme) window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    else window.localStorage.removeItem(THEME_STORAGE_KEY);
  } catch {
    // Not remembered; the choice still applies for this page view.
  }
}

const ICON_ATTRS = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  'stroke-width': '2',
  'stroke-linecap': 'round',
  'stroke-linejoin': 'round',
  'aria-hidden': 'true',
  focusable: 'false',
};

function moonIcon() {
  return s('svg', ICON_ATTRS, s('path', { d: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z' }));
}

function sunIcon() {
  return s(
    'svg',
    ICON_ATTRS,
    s('circle', { cx: '12', cy: '12', r: '4.5' }),
    s('path', { d: 'M12 1.5v2.5M12 20v2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M1.5 12H4M20 12h2.5M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8' }),
  );
}

/**
 * The sun/moon button. It sets `data-theme` on <html> only while the reader has an override; with
 * none, CSS follows `prefers-color-scheme` directly, including live system changes.
 */
export function createThemeToggle(): HTMLButtonElement {
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  let override = readStored();

  // theme-color metas (one per scheme, with media queries) tint the browser chrome, e.g. Safari's
  // tab bar on iPad. Each keeps its own color in data-default. With an override both are pinned to
  // the chosen theme's color, since the media queries would follow the system instead.
  const themeColors = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')];
  const colorFor = (theme: Theme) => themeColors.find((m) => m.media.includes(theme))?.dataset.default;
  const colorScheme = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'theme-toggle';

  const apply = () => {
    const theme = effectiveTheme(override, media.matches);
    const root = document.documentElement;
    if (override) root.dataset.theme = override;
    else delete root.dataset.theme;
    for (const meta of themeColors) meta.content = (override ? colorFor(override) : meta.dataset.default) ?? meta.content;
    if (colorScheme) colorScheme.content = override ?? 'light dark';
    const label = toggleLabel(theme);
    button.setAttribute('aria-label', label);
    button.title = label;
    // Show what a click switches to: a moon in light mode, a sun in dark mode.
    button.replaceChildren(theme === 'dark' ? sunIcon() : moonIcon());
  };

  button.addEventListener('click', () => {
    override = toggleOverride(override, media.matches);
    writeStored(override);
    apply();
  });
  media.addEventListener('change', apply);
  // Another tab changed the theme.
  window.addEventListener('storage', (event) => {
    if (event.key !== THEME_STORAGE_KEY) return;
    override = parseTheme(event.newValue);
    apply();
  });

  apply();
  return button;
}
