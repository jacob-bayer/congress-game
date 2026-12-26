/**
 * Player-facing sentences the shell composes: link notices, what a tick changed, where the plan stands,
 * the plan summary. Pure, so they can be unit tested.
 */
import { formatBillions, type Option, type SelectionChange, type Totals, type YearTotals } from '../engine';
import type { CopyLabels } from './clipboard';

/** "This link included 2 options that no longer exist; they were skipped." */
export function unknownIdsMessage(count: number): string {
  return count === 1
    ? 'This link included 1 option that no longer exists; it was skipped.'
    : `This link included ${count} options that no longer exist; they were skipped.`;
}

/** Options a later choice in the same link replaced (same group, or overlapping). */
export function droppedIdsMessage(count: number): string {
  return count === 1
    ? "This link included 1 option that can't be combined with a later choice in it; it was skipped."
    : `This link included ${count} options that can't be combined with later choices in it; they were skipped.`;
}

/** A `veh=` value the game doesn't know: the page falls back to "Best available". */
export function unknownVehicleMessage(fallback: string): string {
  return `This link named a bill that isn't in the game; showing "${fallback}" instead.`;
}

/** What a decoded link got wrong: ids that no longer exist, ids a later one replaced, an unknown bill. */
export interface LinkProblems {
  unknown: readonly string[];
  dropped: readonly string[];
  unknownVehicle?: string;
}

/** Everything a link got wrong, in one list: unknown ids, dropped ids, then an unknown bill. */
export function linkNotices(decoded: LinkProblems, bestAvailable?: string): string[] {
  return [
    ...(decoded.unknown.length ? [unknownIdsMessage(decoded.unknown.length)] : []),
    ...(decoded.dropped.length ? [droppedIdsMessage(decoded.dropped.length)] : []),
    ...(bestAvailable !== undefined && decoded.unknownVehicle ? [unknownVehicleMessage(bestAvailable)] : []),
  ];
}

/** "2 choices", "1 choice". */
const choicesPhrase = (count: number) => (count === 1 ? '1 choice' : `${count} choices`);

/** A list joined for a sentence: "A", "A and B", "A, B and C". */
export const joinAnd = (parts: readonly string[]) => (parts.length <= 2 ? parts.join(' and ') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`);

/**
 * Savings beyond a year's target: "$22 billion past the target" (ux-retest P1-B). Never "surplus": the
 * target only brings the deficit down to a level the debt can sustain, so a plan past it still runs
 * a deficit. (The engine's field is still named `surplus`.)
 */
export const pastTargetPhrase = (amount: number) => `${formatBillions(amount)} past the target`;

/** What one year saves: "$440 billion in 2030 ($22 billion past the target)". The summary and the completion panel use it. */
export function savedPhrase(t: YearTotals): string {
  return `${formatBillions(t.saved)} in ${t.year}${t.surplus > 0 ? ` (${pastTargetPhrase(t.surplus)})` : ''}`;
}

/** Where the plan stands, one sentence per year: "2030 gap closed, $12 billion past the target. 2036: $400 billion left." */
export function progressText(totals: Totals): string {
  return totals.years
    .map((t) => (t.closed ? `${t.year} gap closed${t.surplus > 0 ? `, ${pastTargetPhrase(t.surplus)}` : ''}.` : `${t.year}: ${formatBillions(t.remaining)} left.`))
    .join(' ');
}

/**
 * What removing options from the plan says (the app's `onRemove`, e.g. the bill gate's "Remove these
 * N"): a short toast, beside its Undo, and the full list for the live region.
 */
export function removedMessage(removed: readonly Option[]): { toast: string; announcement: string } {
  const what = removed.length === 1 ? `“${removed[0]!.title}”` : `${removed.length} options`;
  return {
    toast: `Removed ${what} from your plan.`,
    announcement: `Removed ${joinAnd(removed.map((o) => `“${o.title}”`))} from your plan.`,
  };
}

/** The toast the first time both gaps close, beside its "See your plan" button. */
export const BOTH_CLOSED = 'Both gaps closed.';

/**
 * What a tick (or a suggestion chip) changed, for the live region, in one message: what it selected,
 * what it replaced in an exclusive group or removed, the overlap notices (`overlaps`, the engine's
 * describeDeselections), where the plan stands, a word when the plan has just closed both gaps, and
 * the verdict when "Could it pass?" is showing.
 */
export function toggleAnnouncement(input: { change: SelectionChange; overlaps: readonly string[]; totals: Totals; justClosed: boolean; verdict?: string }): string {
  const { change } = input;
  const parts: string[] = [];
  if (change.selected.length) parts.push(`Selected ${change.selected.map((o) => o.title).join(', ')}.`);
  const swapped = change.deselected.filter((d) => d.reason.type === 'group');
  if (swapped.length) parts.push(`Replaced ${swapped.map((d) => d.option.title).join(', ')}.`);
  if (change.deselected.some((d) => d.reason.type === 'toggled')) parts.push(`Removed ${change.deselected[0]!.option.title}.`);
  parts.push(...input.overlaps, progressText(input.totals));
  if (input.justClosed) parts.push('You closed both gaps. Your plan summary is at the end of the page.');
  if (input.verdict !== undefined) parts.push(input.verdict);
  return parts.join(' ');
}

/**
 * The text "Copy summary" puts on the clipboard (O-7): one factual paragraph about the plan, then
 * the link. Numbers and wording come from the scoreboard and the completion panel; no politics.
 * "My Fix the Budget plan closes the gap in 2030 and 2036 with 14 choices. It saves $820 billion in
 * 2030 ($30 billion past the target) and $1,400 billion in 2036. 38% of the 2036 savings come from tax
 * increases and 62% from spending cuts. https://…"
 */
export function planSummary(input: { title: string; totals: Totals; choices: number; url: string }): string {
  const { title, totals, choices, url } = input;
  const years = totals.years;
  if (!totals.done) {
    const status = years.map((t) => (t.closed ? `the ${t.year} gap closed` : `${formatBillions(t.remaining)} left to close in ${t.year}`));
    return `My ${title} plan so far: ${choicesPhrase(choices)}, ${joinAnd(status)}. ${url}`;
  }
  const { split } = totals;
  return [
    `My ${title} plan closes the gap in ${joinAnd(years.map((t) => t.year))} with ${choicesPhrase(choices)}.`,
    `It saves ${joinAnd(years.map(savedPhrase))}.`,
    `${split.taxPercent}% of the ${split.year} savings come from tax increases and ${split.spendingPercent}% from spending cuts.`,
    url,
  ].join(' ');
}

/** Copy link (the scoreboard, the foot of the list, the completion panel). */
export const COPY_LINK: CopyLabels = {
  idle: 'Copy link',
  done: 'Link copied',
  announced: 'Link to your plan copied to the clipboard.',
  failed: 'Could not copy the link. Copy it from the address bar instead.',
};

/** Copy summary (the completion panel). */
export const COPY_SUMMARY: CopyLabels = {
  idle: 'Copy summary',
  done: 'Summary copied',
  announced: 'A summary of your plan, with its link, copied to the clipboard.',
  failed: 'Could not copy the summary. You can copy the link from the address bar instead.',
};
