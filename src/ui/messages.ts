/** Player-facing sentences the shell composes (link notices, the plan summary). Pure, so they can be unit tested. */
import { formatBillions, type Totals } from '../engine';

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

/** Everything a link got wrong, in one list: unknown ids, dropped ids, then an unknown bill. */
export function linkNotices(decoded: { unknown: readonly string[]; dropped: readonly string[]; unknownVehicle?: string }, bestAvailable?: string): string[] {
  return [
    ...(decoded.unknown.length ? [unknownIdsMessage(decoded.unknown.length)] : []),
    ...(decoded.dropped.length ? [droppedIdsMessage(decoded.dropped.length)] : []),
    ...(bestAvailable !== undefined && decoded.unknownVehicle ? [unknownVehicleMessage(bestAvailable)] : []),
  ];
}

/** "2 choices", "1 choice". */
const choicesPhrase = (count: number) => (count === 1 ? '1 choice' : `${count} choices`);

/** A list joined for a sentence: "A", "A and B", "A, B and C". */
const joinAnd = (parts: string[]) => (parts.length <= 2 ? parts.join(' and ') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`);

/**
 * The text "Copy summary" puts on the clipboard (O-7): one factual paragraph about the plan, then
 * the link. Numbers and wording come from the scoreboard and the completion panel; no politics.
 * "My Fix the Budget plan closes the gap in 2030 and 2036 with 14 choices. It saves $820 billion in
 * 2030 (a $30 billion surplus) and $1,400 billion in 2036. 38% of the 2036 savings come from tax
 * increases and 62% from spending cuts. https://…"
 */
export function planSummary(input: { title: string; totals: Totals; choices: number; url: string }): string {
  const { title, totals, choices, url } = input;
  const years = totals.years;
  if (!totals.done) {
    const status = years.map((t) => (t.closed ? `the ${t.year} gap closed` : `${formatBillions(t.remaining)} left to close in ${t.year}`));
    return `My ${title} plan so far: ${choicesPhrase(choices)}, ${joinAnd(status)}. ${url}`;
  }
  const saves = years.map((t) => `${formatBillions(t.saved)} in ${t.year}${t.surplus > 0 ? ` (a ${formatBillions(t.surplus)} surplus)` : ''}`);
  const { split } = totals;
  return [
    `My ${title} plan closes the gap in ${joinAnd(years.map((t) => t.year))} with ${choicesPhrase(choices)}.`,
    `It saves ${joinAnd(saves)}.`,
    `${split.taxPercent}% of the ${split.year} savings come from tax increases and ${split.spendingPercent}% from spending cuts.`,
    url,
  ].join(' ');
}
