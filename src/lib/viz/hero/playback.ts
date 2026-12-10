/**
 * Coarse progress milestone for the live summary during playback: 0 … steps for p ∈ [0, 1]
 * (quarters by default). The controller announces only when this number changes, never per
 * frame.
 */
export function progressMilestone(p: number, steps = 4): number {
  if (!(p > 0)) return 0;
  if (p >= 1) return steps;
  return Math.floor(p * steps);
}
