import { describe, expect, it } from 'vitest';
import { progressMilestone } from '../../../src/lib/viz/hero/playback.ts';

describe('progressMilestone', () => {
  it('returns quarters 0…4 and clamps', () => {
    expect(progressMilestone(-1)).toBe(0);
    expect(progressMilestone(Number.NaN)).toBe(0);
    expect(progressMilestone(0)).toBe(0);
    expect(progressMilestone(0.2499)).toBe(0);
    expect(progressMilestone(0.25)).toBe(1);
    expect(progressMilestone(0.5)).toBe(2);
    expect(progressMilestone(0.99)).toBe(3);
    expect(progressMilestone(1)).toBe(4);
    expect(progressMilestone(2)).toBe(4);
  });

  it('changes only a handful of times across a full rise (no per-frame announcements)', () => {
    let last = progressMilestone(0);
    let changes = 0;
    for (let f = 1; f <= 840; f++) {
      const m = progressMilestone(f / 840); // 14 s at 60 fps
      if (m !== last) changes++;
      last = m;
    }
    expect(changes).toBe(4);
  });

  it('supports other step counts', () => {
    expect(progressMilestone(0.55, 10)).toBe(5);
    expect(progressMilestone(1, 10)).toBe(10);
  });
});
