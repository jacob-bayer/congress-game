import { describe, expect, it } from 'vitest';
import { effectiveTheme, parseTheme, systemTheme, THEME_STORAGE_KEY, toggleLabel, toggleOverride, type Theme } from './theme';

describe('theme rules', () => {
  it('follows the system when there is no override', () => {
    expect(effectiveTheme(null, false)).toBe('light');
    expect(effectiveTheme(null, true)).toBe('dark');
  });

  it('an override wins over the system', () => {
    expect(effectiveTheme('dark', false)).toBe('dark');
    expect(effectiveTheme('light', true)).toBe('light');
  });

  it.each([
    [false, 'dark'],
    [true, 'light'],
  ] as const)('with the system %s-dark, a click stores the opposite (%s), a second click clears it', (prefersDark, opposite) => {
    const first = toggleOverride(null, prefersDark);
    expect(first).toBe(opposite);
    expect(effectiveTheme(first, prefersDark)).toBe(opposite);
    const second = toggleOverride(first, prefersDark);
    expect(second).toBeNull(); // back to following the system
    expect(effectiveTheme(second, prefersDark)).toBe(systemTheme(prefersDark));
  });

  it('an override that came to match the system is still flipped, then cleared', () => {
    // Chose dark while the system was light; then the system turned dark too.
    const afterClick = toggleOverride('dark', true);
    expect(afterClick).toBe('light'); // light differs from the (now dark) system, so it's stored
    expect(toggleOverride(afterClick, true)).toBeNull();
  });

  it('every click flips what is showing', () => {
    for (const prefersDark of [false, true]) {
      for (const override of [null, 'light', 'dark'] as (Theme | null)[]) {
        const before = effectiveTheme(override, prefersDark);
        const after = effectiveTheme(toggleOverride(override, prefersDark), prefersDark);
        expect(after).not.toBe(before);
      }
    }
  });

  it('parses only real theme values from storage', () => {
    expect(parseTheme('light')).toBe('light');
    expect(parseTheme('dark')).toBe('dark');
    for (const junk of [null, undefined, '', 'Dark', 'auto', 'system', 1, {}]) expect(parseTheme(junk)).toBeNull();
  });

  it('labels the button with what it will do', () => {
    expect(toggleLabel('light')).toBe('Switch to dark mode');
    expect(toggleLabel('dark')).toBe('Switch to light mode');
  });
});

// Vitest stubs CSS imports (even ?raw), so read the files directly. The project has no
// @types/node; declare just what this test uses.
declare const process: { getBuiltinModule(id: 'node:fs'): { readFileSync(path: URL, encoding: 'utf8'): string } };
const read = (path: string) => process.getBuiltinModule('node:fs').readFileSync(new URL(path, import.meta.url), 'utf8');

describe('theme wiring in index.html and styles/tokens.css', () => {
  const html = read('../../index.html');
  const css = read('../styles/tokens.css');

  it('the no-flash inline script uses the same storage key and attribute', () => {
    const head = html.slice(0, html.indexOf('</head>'));
    expect(head).toContain(`'${THEME_STORAGE_KEY}'`);
    expect(head).toContain("setAttribute('data-theme'");
    // It must run before the stylesheet and app load, i.e. sit in <head> as a classic inline script.
    expect(head).toMatch(/<script>[\s\S]*localStorage[\s\S]*<\/script>/);
  });

  it('declares theme-color for both schemes, each with its default kept in data-default', () => {
    for (const scheme of ['light', 'dark']) {
      expect(html).toMatch(new RegExp(`<meta name="theme-color" media="\\(prefers-color-scheme: ${scheme}\\)" content="(#[0-9a-f]{6})" data-default="\\1"`));
    }
  });

  /** Declarations of the first rule whose selector line matches, as a sorted list. */
  const block = (selector: string) => {
    const start = css.indexOf(`${selector} {`);
    expect(start, `missing ${selector}`).toBeGreaterThan(-1);
    const body = css.slice(start + selector.length + 2, css.indexOf('}', start));
    return body
      .split(';')
      .map((d: string) => d.replace(/\/\*[\s\S]*?\*\//g, '').trim())
      .filter(Boolean)
      .sort();
  };

  it('the system-dark and chosen-dark palettes are identical', () => {
    expect(block(":root:not([data-theme='light'])")).toEqual(block(":root[data-theme='dark']"));
  });

  it('every light color token has a dark value', () => {
    const names = (decls: string[]) => decls.filter((d) => d.startsWith('--')).map((d) => d.split(':')[0]!.trim());
    const isColor = (d: string) => /#[0-9a-f]{3,8}\b|rgba?\(|url\(/i.test(d);
    const light = names(block(':root').filter(isColor));
    const dark = names(block(":root[data-theme='dark']"));
    expect(light.length).toBeGreaterThan(20);
    expect(light.filter((n) => !dark.includes(n))).toEqual([]);
  });
});
