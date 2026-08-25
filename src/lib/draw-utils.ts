/**
 * Vector drawing model for the Draw widget.
 *
 * Strokes are stored in widget-local CSS pixels, so resizing the widget just
 * reveals or hides canvas area: it never stretches, blurs or deletes content.
 * The canvas itself is rendered at devicePixelRatio for crisp lines.
 */

export interface DrawStroke {
  /** hex colour, ignored when `e` (eraser) is set */
  c: string;
  /** line width in CSS px */
  w: number;
  /** eraser stroke: painted with destination-out */
  e?: 1;
  /** flat [x0, y0, x1, y1, ...] with 1-decimal precision */
  p: number[];
}

export const DRAW_COLORS = [
  "#ffffff",
  "#111827",
  "#f87171",
  "#fbbf24",
  "#4ade80",
  "#38bdf8",
  "#a78bfa",
  "#fb7185",
];

/** Keeps stored data small; ~30k points is well under extension storage limits. */
const MAX_POINTS = 30000;
/** Minimum distance between recorded points, in CSS px. */
export const MIN_POINT_DISTANCE = 1.6;

const q = (n: number) => Math.round(n * 10) / 10;

export function quantizeStroke(stroke: DrawStroke): DrawStroke {
  const p: number[] = [];
  for (let i = 0; i < stroke.p.length; i += 2) {
    p.push(q(stroke.p[i] ?? 0), q(stroke.p[i + 1] ?? 0));
  }
  const out: DrawStroke = { c: stroke.c, w: q(stroke.w), p };
  if (stroke.e) out.e = 1;
  return out;
}

/** Drops the oldest strokes when a drawing grows past the storage budget. */
export function trimStrokes(strokes: DrawStroke[]): DrawStroke[] {
  let total = 0;
  for (const s of strokes) total += s.p.length / 2;
  if (total <= MAX_POINTS) return strokes;
  const out = [...strokes];
  while (out.length > 1 && total > MAX_POINTS) {
    const dropped = out.shift();
    total -= (dropped?.p.length ?? 0) / 2;
  }
  return out;
}

export function sanitizeStrokes(value: unknown): DrawStroke[] {
  if (!Array.isArray(value)) return [];
  const out: DrawStroke[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const s = raw as Partial<DrawStroke>;
    if (!Array.isArray(s.p) || s.p.length < 2) continue;
    const p = s.p.filter((n): n is number => typeof n === "number" && Number.isFinite(n));
    if (p.length < 2) continue;
    const stroke: DrawStroke = {
      c: typeof s.c === "string" ? s.c : "#ffffff",
      w: typeof s.w === "number" && s.w > 0 ? s.w : 3,
      p,
    };
    if (s.e) stroke.e = 1;
    out.push(stroke);
  }
  return out;
}

/** Paints one stroke with smooth round joins. */
export function paintStroke(ctx: CanvasRenderingContext2D, stroke: DrawStroke) {
  const pts = stroke.p;
  if (pts.length < 2) return;
  ctx.save();
  ctx.globalCompositeOperation = stroke.e ? "destination-out" : "source-over";
  ctx.strokeStyle = stroke.e ? "rgba(0,0,0,1)" : stroke.c;
  ctx.lineWidth = stroke.w;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (pts.length === 2) {
    // A tap: draw a dot.
    ctx.arc(pts[0]!, pts[1]!, Math.max(stroke.w / 2, 0.5), 0, Math.PI * 2);
    ctx.fillStyle = ctx.strokeStyle as string;
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.moveTo(pts[0]!, pts[1]!);
  for (let i = 2; i < pts.length - 2; i += 2) {
    const cx = pts[i]!;
    const cy = pts[i + 1]!;
    const mx = (cx + pts[i + 2]!) / 2;
    const my = (cy + pts[i + 3]!) / 2;
    ctx.quadraticCurveTo(cx, cy, mx, my);
  }
  ctx.lineTo(pts[pts.length - 2]!, pts[pts.length - 1]!);
  ctx.stroke();
  ctx.restore();
}

export function paintStrokes(
  ctx: CanvasRenderingContext2D,
  strokes: DrawStroke[],
  width: number,
  height: number,
) {
  ctx.clearRect(0, 0, width, height);
  for (const stroke of strokes) paintStroke(ctx, stroke);
}
