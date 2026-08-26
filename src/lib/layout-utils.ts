import type { Widget } from "./dashboard-types";

export const MIN_W = 130;
export const MIN_H = 72;
/** How close (px) an edge must be to snap onto a guide. */
export const SNAP_TOLERANCE = 7;
/** Ignore tiny pointer jitter so a normal click never becomes a move/resize. */
export const MIN_DRAG_DISTANCE = 4;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function finiteNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(Math.max(value, min), max);
}

export function hasValidRect(rect: Rect): boolean {
  return (
    Number.isFinite(rect.x) &&
    Number.isFinite(rect.y) &&
    Number.isFinite(rect.w) &&
    Number.isFinite(rect.h) &&
    rect.w >= MIN_W &&
    rect.h >= MIN_H
  );
}

export function viewportSize() {
  return {
    vw: typeof window === "undefined" ? 1280 : window.innerWidth,
    vh: typeof window === "undefined" ? 800 : window.innerHeight,
  };
}

/** Widget stored fractions -> pixel rect. */
export function toRect(w: Widget, vw: number, vh: number): Rect {
  const safeW = Math.max(finiteNumber(w.w, MIN_W), MIN_W);
  const safeH = Math.max(finiteNumber(w.h, MIN_H), MIN_H);
  return clampRect(
    {
      x: finiteNumber(w.x, 0.1) * vw,
      y: finiteNumber(w.y, 0.2) * vh,
      w: safeW,
      h: safeH,
    },
    vw,
    vh,
  );
}

/** Keeps a widget fully inside the viewport so it can never become unreachable. */
export function clampRect(rect: Rect, vw: number, vh: number): Rect {
  const w = Math.min(Math.max(finiteNumber(rect.w, MIN_W), MIN_W), Math.max(vw - 8, MIN_W));
  const h = Math.min(Math.max(finiteNumber(rect.h, MIN_H), MIN_H), Math.max(vh - 8, MIN_H));
  return {
    w,
    h,
    x: clampNumber(finiteNumber(rect.x, 0), 0, Math.max(vw - w, 0)),
    y: clampNumber(finiteNumber(rect.y, 0), 0, Math.max(vh - h, 0)),
  };
}

export function snapValue(value: number, grid: number): number {
  if (!grid || grid <= 1) return value;
  return Math.round(value / grid) * grid;
}

export interface GuideResult {
  x: number;
  y: number;
  vertical: number[];
  horizontal: number[];
}

/**
 * Aligns a moving rect against sibling edges/centres and the viewport centre.
 * Returns the adjusted position plus the guide lines to draw.
 */
export function alignRect(
  rect: Rect,
  siblings: Rect[],
  vw: number,
  vh: number,
): GuideResult {
  const vTargets = [vw / 2];
  const hTargets = [vh / 2];
  for (const s of siblings) {
    vTargets.push(s.x, s.x + s.w / 2, s.x + s.w);
    hTargets.push(s.y, s.y + s.h / 2, s.y + s.h);
  }

  let x = rect.x;
  let y = rect.y;
  const vertical: number[] = [];
  const horizontal: number[] = [];

  const candidatesX = [
    { edge: rect.x, delta: 0 },
    { edge: rect.x + rect.w / 2, delta: rect.w / 2 },
    { edge: rect.x + rect.w, delta: rect.w },
  ];
  let bestX: { line: number; pos: number; dist: number } | null = null;
  for (const c of candidatesX) {
    for (const t of vTargets) {
      const dist = Math.abs(c.edge - t);
      if (dist <= SNAP_TOLERANCE && (!bestX || dist < bestX.dist)) {
        bestX = { line: t, pos: t - c.delta, dist };
      }
    }
  }
  if (bestX) {
    x = bestX.pos;
    vertical.push(bestX.line);
  }

  const candidatesY = [
    { edge: rect.y, delta: 0 },
    { edge: rect.y + rect.h / 2, delta: rect.h / 2 },
    { edge: rect.y + rect.h, delta: rect.h },
  ];
  let bestY: { line: number; pos: number; dist: number } | null = null;
  for (const c of candidatesY) {
    for (const t of hTargets) {
      const dist = Math.abs(c.edge - t);
      if (dist <= SNAP_TOLERANCE && (!bestY || dist < bestY.dist)) {
        bestY = { line: t, pos: t - c.delta, dist };
      }
    }
  }
  if (bestY) {
    y = bestY.pos;
    horizontal.push(bestY.line);
  }

  return { x, y, vertical, horizontal };
}

export function nextZ(widgets: Widget[]): number {
  return widgets.reduce((max, w) => Math.max(max, w.z ?? 0), 0) + 1;
}
