// Pure helpers behind RandomCardPicker — kept in their own module so they can be unit-tested
// without pulling the React component into coverage scope (the repo has no component-test setup,
// and other components like CardHand are likewise only covered via e2e).

// Total run time of one spin. The track makes at least two full laps around the deck and eases
// out over ~1s into a slow crawl onto the final card — visible deceleration instead of stopping
// dead — comfortably inside the 5-second limit.
export const SPIN_DURATION_MS = 3600;

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

interface SpinPlan {
  // Index (mod len) of the card the frame comes to rest on. Chosen up front so the result is
  // uniformly random regardless of where the easing curve happens to end.
  targetIndex: number;
  totalHops: number;
}

// How many hops bring a track that starts at index 0 around to `targetIndex` after making between
// two and three full laps? virtualPosition(1) === totalHops by construction, so flooring it lands
// exactly on the target card. The lap count uses an explicit positive modulo (JS `%` can return
// negative remainders).
export function spinPlan(len: number): SpinPlan {
  const targetIndex = Math.floor(Math.random() * len);
  // totalHops ≡ targetIndex (mod len), and ≥ 2*len so the frame always laps at least twice.
  const base = ((targetIndex % len) + len) % len;
  return { targetIndex, totalHops: 2 * len + base };
}

// Progress through the spin (0..1 of SPIN_DURATION_MS) → position on a track of `totalHops` stops.
// easeOutCubic is monotonic and decelerating: early frames fly across several cards per frame,
// later ones crawl one card at a time onto the target.
export function virtualPosition(progress: number, totalHops: number): number {
  return easeOutCubic(Math.min(1, Math.max(0, progress))) * totalHops;
}
