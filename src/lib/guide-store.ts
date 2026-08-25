/**
 * Tiny external store for alignment guides. Guides update on every pointer
 * move during a drag, so they are kept out of the dashboard's React state to
 * avoid re-rendering every widget mid-gesture.
 */
export interface Guides {
  vertical: number[];
  horizontal: number[];
}

let guides: Guides = { vertical: [], horizontal: [] };
const listeners = new Set<() => void>();

export function setGuides(next: Guides) {
  if (
    next.vertical.length === guides.vertical.length &&
    next.horizontal.length === guides.horizontal.length &&
    next.vertical.every((v, i) => v === guides.vertical[i]) &&
    next.horizontal.every((v, i) => v === guides.horizontal[i])
  ) {
    return;
  }
  guides = next;
  listeners.forEach((l) => l());
}

export function clearGuides() {
  setGuides({ vertical: [], horizontal: [] });
}

export function subscribeGuides(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getGuides(): Guides {
  return guides;
}

export const emptyGuides: Guides = { vertical: [], horizontal: [] };
