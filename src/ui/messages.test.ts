import { describe, expect, it } from 'vitest';
import { droppedIdsMessage, linkNotices, unknownIdsMessage, unknownVehicleMessage } from './messages';

describe('link notices', () => {
  it('count options that no longer exist, and options a later choice replaced', () => {
    expect(unknownIdsMessage(1)).toBe('This link included 1 option that no longer exists; it was skipped.');
    expect(unknownIdsMessage(3)).toBe('This link included 3 options that no longer exist; they were skipped.');
    expect(droppedIdsMessage(1)).toBe("This link included 1 option that can't be combined with a later choice in it; it was skipped.");
    expect(droppedIdsMessage(2)).toBe("This link included 2 options that can't be combined with later choices in it; they were skipped.");
  });

  it('name the fallback for an unknown bill', () => {
    expect(unknownVehicleMessage('Best available')).toBe('This link named a bill that isn\'t in the game; showing "Best available" instead.');
  });

  it('list every problem with a link, and nothing for a clean one', () => {
    expect(linkNotices({ unknown: [], dropped: [] }, 'Best available')).toEqual([]);
    expect(linkNotices({ unknown: ['zz'], dropped: ['o1', 'o2'], unknownVehicle: 'x' }, 'Best available')).toEqual([
      unknownIdsMessage(1),
      droppedIdsMessage(2),
      unknownVehicleMessage('Best available'),
    ]);
    // Without the political layer, a bill in the link means nothing.
    expect(linkNotices({ unknown: [], dropped: [], unknownVehicle: 'x' })).toEqual([]);
  });
});
