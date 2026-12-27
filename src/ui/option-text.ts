/**
 * The sentences and labels an option row shows (sections.ts), and the "$0" rule the completion table
 * shares. Pure, so they can be unit tested.
 */
import { formatBillions, taxFraction, type Category, type DatasetIndex, type Kind, type Option } from '../engine';
import { joinAnd } from './messages';

/** The kind most options in a category have; used to flag the exceptions. */
export function majorityKind(category: Category): Kind {
  const options = category.items.flatMap((item) => (item.type === 'group' ? item.options : [item]));
  const tax = options.filter((o) => taxFraction(o) >= 0.5).length;
  return tax > options.length / 2 ? 'tax' : 'spending';
}

/** True when the option adds to the deficit in any target year. */
export const addsToDeficit = (option: Option) => Object.values(option.savings).some((v) => v < 0);

/**
 * "Counts as a tax increase" etc. Shown only where the kind differs from the rest of the section
 * (e.g. a tax break under Health Care), and for options that add to the deficit.
 */
export function kindNote(option: Option, sectionKind: Kind): string | null {
  if (addsToDeficit(option)) return 'Adds to the deficit';
  const fraction = taxFraction(option);
  if (fraction > 0 && fraction < 1) {
    const taxPct = Math.round(fraction * 100);
    return `Counts as ${taxPct}% tax increase, ${100 - taxPct}% spending cut`;
  }
  const kind = fraction === 1 ? 'tax' : 'spending';
  if (kind === sectionKind) return null;
  return kind === 'tax' ? 'Counts as a tax increase' : 'Counts as a spending cut';
}

/** An option's amount in one year: "$43 billion", and "$0" rather than "$0 billion" (UX P3 #6). */
export function optionAmount(value: number): string {
  return value === 0 ? '$0' : formatBillions(value);
}

/** True when the option saves nothing in `year` but does in a later target year: its savings start later. */
export function startsLater(option: Option, years: readonly string[], year: string): boolean {
  if ((option.savings[year] ?? 0) !== 0) return false;
  return years.slice(years.indexOf(year) + 1).some((later) => (option.savings[later] ?? 0) !== 0);
}

/** "Saves $17 billion in 2015 and adds $38 billion to the deficit in 2030." */
export function amountsPhrase(option: Option, years: readonly string[]): string {
  const parts = years.map((year) => {
    const v = option.savings[year] ?? 0;
    if (v === 0) return `saves nothing in ${year}`;
    return v < 0 ? `adds ${formatBillions(-v)} to the deficit in ${year}` : `saves ${formatBillions(v)} in ${year}`;
  });
  const sentence = parts.join(' and ');
  return `${sentence[0]!.toUpperCase()}${sentence.slice(1)}.`;
}

/** “A”, “A” and “B”, “A”, “B” and “C”. */
const quotedList = (options: readonly Option[]) => joinAnd(options.map((o) => `“${o.title}”`));

/**
 * The live note on an option the plan already covers (docs/03, Mechanics: overlapping options),
 * one template for every option: "Included in your plan via “X”." and/or "Overlaps with “Y”,
 * which is in your plan." Null when nothing selected contains or overlaps it.
 */
export function coveredNote(covering: { includedIn: readonly Option[]; overlaps: readonly Option[] }): string | null {
  const parts: string[] = [];
  if (covering.includedIn.length) parts.push(`Included in your plan via ${quotedList(covering.includedIn)}.`);
  if (covering.overlaps.length) {
    parts.push(`Overlaps with ${quotedList(covering.overlaps)}, which ${covering.overlaps.length > 1 ? 'are' : 'is'} in your plan.`);
  }
  return parts.length ? parts.join(' ') : null;
}

/** For an option that contains selected ones: "Choosing it replaces “X” in your plan." */
export function replacesNote(includes: readonly Option[]): string | null {
  return includes.length ? `Choosing it replaces ${quotedList(includes)} in your plan.` : null;
}

/**
 * True when an option's figures aren't CBO's own values for each target year (facts `confidence`
 * other than `cbo-year`): another group's estimate, a 10-year total spread over the years, a
 * scaled or a rough calculation. Datasets without `confidence` (the 2010 fixture) never say so.
 */
export function isEstimate(option: Option): boolean {
  return option.confidence !== undefined && option.confidence !== 'cbo-year';
}

/** Why an option carries the "Estimate" tag, for its tooltip and for screen readers. */
export function estimateNote(years: readonly string[]): string {
  return `Not the Congressional Budget Office’s own figures for ${years.join(' and ')}; derived from the source.`;
}

/** The kind for screen readers, after the amounts: "Tax increase.", "60% tax increase, 40% spending cut."; nothing for a cost. */
export function kindPhrase(option: Option): string {
  if (addsToDeficit(option)) return '';
  const fraction = taxFraction(option);
  if (fraction === 1) return 'Tax increase.';
  if (fraction === 0) return 'Spending cut.';
  const taxPct = Math.round(fraction * 100);
  return `${taxPct}% tax increase, ${100 - taxPct}% spending cut.`;
}

/**
 * The static note on an option that overlaps others (whatever the plan holds): "Already includes “X”.",
 * "Already included in “Y”." and/or "Overlaps with “Z”.", so the deselection a click may cause is
 * never a surprise. Empty when it overlaps nothing.
 */
export function staticOverlapNote(index: DatasetIndex, id: string): string {
  const title = (other: string) => `“${index.optionsById.get(other)!.title}”`;
  const lists = (a: string, b: string) => index.includes.get(a)?.has(b) ?? false;
  const conflicts = index.options.filter((o) => index.conflicts.get(id)?.has(o.id)).map((o) => o.id);
  const includes = conflicts.filter((other) => lists(id, other) && !lists(other, id));
  const includedIn = conflicts.filter((other) => lists(other, id) && !lists(id, other));
  const overlaps = conflicts.filter((other) => lists(other, id) && lists(id, other));
  return [
    includes.length ? `Already includes ${includes.map(title).join(', ')}.` : '',
    includedIn.length ? `Already included in ${includedIn.map(title).join(', ')}.` : '',
    overlaps.length ? `Overlaps with ${overlaps.map(title).join(', ')}.` : '',
  ]
    .filter(Boolean)
    .join(' ');
}
