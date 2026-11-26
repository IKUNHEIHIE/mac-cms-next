import test from "node:test";
import assert from "node:assert/strict";
import { computeDeckOffset, getDeckCardState } from "../src/lib/bannerDeck";

test("computeDeckOffset handles single and short lists without slot collisions", () => {
  assert.equal(computeDeckOffset(0, 0, 1), 0);
  assert.deepEqual(
    [0, 1].map((i) => computeDeckOffset(i, 0, 2)),
    [0, 1],
  );
  assert.deepEqual(
    [0, 1, 2].map((i) => computeDeckOffset(i, 0, 3)),
    [0, 1, -1],
  );
  assert.deepEqual(
    [0, 1, 2, 3].map((i) => computeDeckOffset(i, 0, 4)),
    [0, 1, 2, -1],
  );
});

test("getDeckCardState produces 5 unique visible slots centered at zIndex 30 for >= 5 items", () => {
  for (const total of [5, 6, 8]) {
    for (const activeIndex of [0, 2, total - 1]) {
      const states = Array.from({ length: total }, (_, idx) =>
        getDeckCardState(idx, activeIndex, total),
      );
      const visibleSlots = states
        .filter((s) => s.visible)
        .map((s) => s.slot)
        .sort((a, b) => (a ?? 0) - (b ?? 0));

      assert.deepEqual(visibleSlots, [-2, -1, 0, 1, 2]);
      assert.equal(states[activeIndex].slot, 0);
      assert.equal(states[activeIndex].zIndex, 30);

      for (const s of states) {
        if (!s.visible) {
          assert.equal(s.slot, null);
          assert.equal(s.zIndex, 0);
        } else if (Math.abs(s.slot ?? 0) === 1) {
          assert.equal(s.zIndex, 20);
        } else if (Math.abs(s.slot ?? 0) === 2) {
          assert.equal(s.zIndex, 10);
        }
      }
    }
  }
});

test("computeDeckOffset wraps forward and backward symmetrically at ring boundaries", () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5].map((i) => computeDeckOffset(i, 0, 6)),
    [0, 1, 2, 3, -2, -1],
  );
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5].map((i) => computeDeckOffset(i, 5, 6)),
    [1, 2, 3, -2, -1, 0],
  );
});
