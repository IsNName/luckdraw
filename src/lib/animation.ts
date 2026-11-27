/**
 * Computes an animated position that decelerates slightly past `target`
 * and springs/bounces back cleanly to settle exactly at `target` when t = 1.
 */
export function computeOvershootPosition(
  t: number,
  start: number,
  target: number,
  overshootAmount: number,
): number {
  const clamped = Math.max(0, Math.min(1, t));
  if (clamped >= 1) return target;

  const split = 0.82;
  if (clamped <= split) {
    const p = clamped / split;
    // Smooth quartic deceleration up to target + overshoot
    const eased = 1 - Math.pow(1 - p, 4);
    return start + (target + overshootAmount - start) * eased;
  }

  // Spring back from (target + overshootAmount) -> target with subtle settle
  const u = (clamped - split) / (1 - split); // 0 -> 1
  // Smooth ease-in-out spring return with slight micro-rebound
  const settle = Math.pow(1 - u, 2.2) * Math.cos(u * Math.PI * 1.5);
  return target + overshootAmount * settle;
}
