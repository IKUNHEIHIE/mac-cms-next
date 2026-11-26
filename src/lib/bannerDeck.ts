export type DeckSlot = -2 | -1 | 0 | 1 | 2;

export type DeckCardState = {
  offset: number;
  visible: boolean;
  slot: DeckSlot | null;
  zIndex: number;
};

/**
 * Computes the shortest circular signed offset of `index` relative to `activeIndex`.
 * For rings of 5+ items, returns offsets in `[-2, -1, 0, +1, +2]` for the 5 visible cards
 * and leaves even-length tie (`total = 4`) at `+2` so slots never collide.
 */
export function computeDeckOffset(index: number, activeIndex: number, total: number): number {
  if (total <= 1) return 0;
  let diff = (((index - activeIndex) % total) + total) % total;
  if (diff > Math.floor(total / 2)) {
    diff -= total;
  }
  return diff;
}

/**
 * Maps a slide index inside a circular deck to visibility, slot position, and stacking order.
 */
export function getDeckCardState(index: number, activeIndex: number, total: number): DeckCardState {
  const offset = computeDeckOffset(index, activeIndex, total);
  const visible = offset >= -2 && offset <= 2;
  const slot = visible ? (offset as DeckSlot) : null;
  const zIndex = offset === 0 ? 30 : Math.abs(offset) === 1 ? 20 : Math.abs(offset) === 2 ? 10 : 0;

  return { offset, visible, slot, zIndex };
}
