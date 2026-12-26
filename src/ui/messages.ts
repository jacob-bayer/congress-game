/** Player-facing sentences the shell composes (link notices). Pure, so they can be unit tested. */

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
