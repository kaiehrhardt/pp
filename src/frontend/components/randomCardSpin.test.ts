import { describe, expect, test } from "bun:test";
import { SPIN_DURATION_MS, spinPlan, virtualPosition } from "./randomCardSpin";

describe("spinPlan", () => {
  test("lands on the target index after flooring the eased track position", () => {
    for (let len = 2; len <= 30; len++) {
      for (let i = 0; i < 50; i++) {
        const plan = spinPlan(len);
        expect(plan.targetIndex).toBeGreaterThanOrEqual(0);
        expect(plan.targetIndex).toBeLessThan(len);
        // virtualPosition(1) === totalHops, so the final frame index is floor(totalHops) % len.
        expect(Math.floor(virtualPosition(1, plan.totalHops)) % len).toBe(plan.targetIndex);
      }
    }
  });

  test("always makes at least two full laps", () => {
    for (let i = 0; i < 200; i++) {
      const plan = spinPlan(11); // the real deck size
      expect(plan.totalHops).toBeGreaterThanOrEqual(2 * 11);
      expect(plan.totalHops).toBeLessThan(3 * 11 + 1);
    }
  });

  test("covers every card roughly uniformly over many spins", () => {
    const counts = new Map<number, number>();
    for (let i = 0; i < 11_000; i++) {
      const idx = spinPlan(11).targetIndex;
      counts.set(idx, (counts.get(idx) ?? 0) + 1);
    }
    expect(counts.size).toBe(11); // every card is reachable
    // Each card should appear ~1000 times out of 11k spins; allow a wide band.
    for (const c of counts.values()) {
      expect(c).toBeGreaterThan(750);
      expect(c).toBeLessThan(1250);
    }
  });
});

describe("virtualPosition", () => {
  test("starts at 0 and ends exactly at totalHops", () => {
    expect(virtualPosition(0, 33)).toBe(0);
    expect(virtualPosition(1, 33)).toBe(33);
  });

  test("is monotonic — the frame never hops backwards", () => {
    let prev = -1;
    for (let t = 0; t <= 1.0001; t += 0.001) {
      const pos = virtualPosition(t, 33);
      expect(pos).toBeGreaterThanOrEqual(prev);
      prev = pos;
    }
  });

  test("decelerates — later thirds of the spin cover fewer hops than earlier ones", () => {
    const totalHops = 24; // two laps around an 11-card deck + base
    const firstThird = virtualPosition(1 / 3, totalHops);
    const lastThirdSpan = totalHops - virtualPosition(2 / 3, totalHops);
    expect(firstThird).toBeGreaterThan(lastThirdSpan * 5); // fast start vs. slow crawl end
  });

  test("clamps progress outside [0, 1]", () => {
    expect(virtualPosition(-0.5, 33)).toBe(0);
    expect(virtualPosition(1.5, 33)).toBe(33);
  });
});
