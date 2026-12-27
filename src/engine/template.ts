/**
 * Content templates (data/content/*.json): the `{name}` / `{name.form}` placeholder syntax, the one
 * function that fills it, and the list joiner the filled sentences use. politics-validate checks
 * templates with the same pattern, so what it accepts is exactly what gets filled. Pure.
 */

/** `{name}` or `{name.form}`, letters only. Global: use it with replace or matchAll, never test or exec. */
export const PLACEHOLDER = /\{([a-zA-Z]+)(?:\.([a-zA-Z]+))?\}/g;

/** The `{name}` / `{name.form}` placeholders in a template. */
export function placeholders(template: string): Array<{ name: string; form?: string }> {
  return [...template.matchAll(PLACEHOLDER)].map((m) => (m[2] ? { name: m[1]!, form: m[2] } : { name: m[1]! }));
}

/** A placeholder's value, or undefined to leave the placeholder as written. */
export type TemplateLookup = (name: string, form?: string) => string | undefined;

/** Fills each placeholder with `lookup(name, form)`; one the lookup doesn't know stays as written. */
export function fillTemplate(template: string, lookup: TemplateLookup): string {
  return template.replace(PLACEHOLDER, (whole, name: string, form?: string) => lookup(name, form) ?? whole);
}

/** "A", "A and B", "A, B and C". */
export function joinList(items: readonly string[]): string {
  if (items.length <= 2) return items.join(' and ');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}
