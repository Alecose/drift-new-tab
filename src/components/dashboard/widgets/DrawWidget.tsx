import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Eraser, Pencil, Redo2, Trash2, Undo2 } from "lucide-react";
import type { Widget } from "@/lib/dashboard-types";
import {
  DRAW_COLORS,
  MIN_POINT_DISTANCE,
  paintStroke,
  paintStrokes,
  quantizeStroke,
  sanitizeStrokes,
  trimStrokes,
  type DrawStroke,
} from "@/lib/draw-utils";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";

interface Props {
  widget: Widget;
  onChange: (patch: Partial<Widget>) => void;
  /** true while the board is in arrange mode; drawing is paused then */
  editing?: boolean;
}

export function DrawWidget({ widget, onChange, editing = false }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const liveRef = useRef<DrawStroke | null>(null);
  const [redo, setRedo] = useState<DrawStroke[]>([]);
  const [confirmClear, setConfirmClear] = useState(false);

  const tool = widget.config.drawTool ?? "pen";
  const color = widget.config.drawColor ?? DRAW_COLORS[0]!;
  const size = widget.config.drawWidth ?? 3;

  const strokes = useMemo(() => sanitizeStrokes(widget.config.strokes), [widget.config.strokes]);
  const strokesRef = useRef(strokes);
  strokesRef.current = strokes;

  const setConfig = useCallback(
    (patch: Partial<Widget["config"]>) => onChange({ config: { ...widget.config, ...patch } }),
    [onChange, widget.config],
  );

  /** Keeps the backing store at devicePixelRatio so lines never blur on resize. */
  const sync = useCallback(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const w = Math.max(wrap.clientWidth, 1);
    const h = Math.max(wrap.clientHeight, 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintStrokes(ctx, strokesRef.current, w, h);
  }, []);

  useEffect(() => {
    sync();
    const wrap = wrapRef.current;
    if (!wrap) return;
    const ro = new ResizeObserver(() => sync());
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [sync]);

  // Repaint whenever the persisted strokes change (undo/redo/clear/reload).
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx || !wrap) return;
    paintStrokes(ctx, strokes, wrap.clientWidth, wrap.clientHeight);
  }, [strokes]);

  const point = (e: React.PointerEvent) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    return [e.clientX - (rect?.left ?? 0), e.clientY - (rect?.top ?? 0)] as const;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (editing || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const [x, y] = point(e);
    liveRef.current = {
      c: color,
      w: tool === "eraser" ? Math.max(size * 2.5, 8) : size,
      p: [x, y],
      ...(tool === "eraser" ? { e: 1 as const } : {}),
    };
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      /* capture unsupported */
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const live = liveRef.current;
    if (!live) return;
    e.preventDefault();
    const [x, y] = point(e);
    const px = live.p[live.p.length - 2] ?? x;
    const py = live.p[live.p.length - 1] ?? y;
    if (Math.hypot(x - px, y - py) < MIN_POINT_DISTANCE) return;
    live.p.push(x, y);
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx || !wrap) return;
    // Repaint committed strokes + the in-progress one so erasing stays correct.
    paintStrokes(ctx, strokesRef.current, wrap.clientWidth, wrap.clientHeight);
    paintStroke(ctx, live);
  };

  const endStroke = (e: React.PointerEvent) => {
    const live = liveRef.current;
    liveRef.current = null;
    if (!live) return;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    const next = trimStrokes([...strokesRef.current, quantizeStroke(live)]);
    strokesRef.current = next;
    setRedo([]);
    setConfig({ strokes: next });
  };

  const undo = () => {
    const current = strokesRef.current;
    if (!current.length) return;
    const last = current[current.length - 1]!;
    const next = current.slice(0, -1);
    strokesRef.current = next;
    setRedo((r) => [...r, last]);
    setConfig({ strokes: next });
  };

  const redoStroke = () => {
    if (!redo.length) return;
    const last = redo[redo.length - 1]!;
    const next = [...strokesRef.current, last];
    strokesRef.current = next;
    setRedo((r) => r.slice(0, -1));
    setConfig({ strokes: next });
  };

  const clear = () => {
    strokesRef.current = [];
    setRedo([]);
    setConfig({ strokes: [] });
    setConfirmClear(false);
  };

  return (
    <div className="flex h-full flex-col gap-1">
      <div className="flex items-center gap-1.5 px-1">
        <button
          type="button"
          aria-label="Pen"
          aria-pressed={tool === "pen"}
          onClick={() => setConfig({ drawTool: "pen" })}
          className={cn(
            "rounded-full p-1 text-on-media transition-colors",
            tool === "pen" ? "glass-surface" : "opacity-60 hover:opacity-100",
          )}
        >
          <Pencil className="size-3.5" />
        </button>
        <button
          type="button"
          aria-label="Eraser"
          aria-pressed={tool === "eraser"}
          onClick={() => setConfig({ drawTool: "eraser" })}
          className={cn(
            "rounded-full p-1 text-on-media transition-colors",
            tool === "eraser" ? "glass-surface" : "opacity-60 hover:opacity-100",
          )}
        >
          <Eraser className="size-3.5" />
        </button>

        <div className="mx-0.5 flex items-center gap-1">
          {DRAW_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Colour ${c}`}
              aria-pressed={color === c && tool === "pen"}
              onClick={() => setConfig({ drawColor: c, drawTool: "pen" })}
              style={{ backgroundColor: c }}
              className={cn(
                "size-3 rounded-full transition-transform hover:scale-125",
                color === c ? "ring-1 ring-white/80 ring-offset-1 ring-offset-transparent" : "",
              )}
            />
          ))}
        </div>

        <div className="w-14">
          <Slider
            aria-label="Line width"
            value={[size]}
            min={1}
            max={16}
            step={1}
            onValueChange={([v]) => setConfig({ drawWidth: v ?? 3 })}
          />
        </div>

        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            aria-label="Undo"
            onClick={undo}
            disabled={!strokes.length}
            className="rounded-full p-1 text-on-media opacity-70 transition hover:opacity-100 disabled:opacity-25"
          >
            <Undo2 className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label="Redo"
            onClick={redoStroke}
            disabled={!redo.length}
            className="rounded-full p-1 text-on-media opacity-70 transition hover:opacity-100 disabled:opacity-25"
          >
            <Redo2 className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label="Clear drawing"
            onClick={() => setConfirmClear(true)}
            disabled={!strokes.length}
            className="rounded-full p-1 text-on-media opacity-70 transition hover:opacity-100 disabled:opacity-25"
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
      </div>

      <div ref={wrapRef} className="relative min-h-0 flex-1 overflow-hidden rounded-xl">
        <canvas
          ref={canvasRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endStroke}
          onPointerCancel={endStroke}
          className={cn(
            "block size-full touch-none",
            editing ? "cursor-move" : tool === "eraser" ? "cursor-cell" : "cursor-crosshair",
          )}
        />
      </div>

      <AlertDialog open={confirmClear} onOpenChange={setConfirmClear}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear this drawing?</AlertDialogTitle>
            <AlertDialogDescription>
              Every stroke in this Draw widget is removed. Other widgets and their drawings are
              untouched, and this cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep drawing</AlertDialogCancel>
            <AlertDialogAction onClick={clear}>Clear drawing</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
