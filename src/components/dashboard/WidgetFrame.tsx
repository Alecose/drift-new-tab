import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { GripVertical, Settings2, Sparkles, X } from "lucide-react";
import type { Widget } from "@/lib/dashboard-types";
import { clearGuides, setGuides } from "@/lib/guide-store";
import {
  MIN_DRAG_DISTANCE,
  MIN_H,
  MIN_W,
  clampRect,
  hasValidRect,
  snapValue,
  toRect,
  type Rect,
} from "@/lib/layout-utils";
import { cn } from "@/lib/utils";

type HandleDir = "se" | "sw" | "ne" | "nw" | "e" | "s" | "w" | "n";

interface Props {
  widget: Widget;
  editing: boolean;
  opacity: number;
  /** Enables Shift-to-snap. Snapping never runs unless Shift is held. */
  snapEnabled: boolean;
  /** grid step in px */
  gridSize: number;
  /** viewport size the pixel geometry is resolved against */
  vw: number;
  vh: number;
  /** pixel rects of the other widgets, kept for future guide targets */
  siblings: Rect[];
  onChange: (patch: Partial<Widget>) => void;
  onRemove: () => void;
  onBringToFront: () => void;
  onConfigure?: (() => void) | undefined;
  /** CSS variables for a widget that overrides the global colour theme */
  themeStyle?: CSSProperties | undefined;
  children: ReactNode;
}

export function WidgetFrame({
  widget,
  editing,
  opacity,
  snapEnabled,
  gridSize,
  vw,
  vh,
  siblings,
  onChange,
  onRemove,
  onBringToFront,
  onConfigure,
  themeStyle,
  children,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<null | "drag" | "resize">(null);
  const [snappingActive, setSnappingActive] = useState(false);
  const rect = toRect(widget, vw, vh);

  /**
   * After a gesture commits, the inline pixel styles painted during the drag are
   * kept until React has rendered the new geometry — clearing them any earlier
   * would show one frame at the old position (the classic snap-back glitch).
   */
  useEffect(() => {
    const el = ref.current;
    if (!el || active) return;
    el.style.left = "";
    el.style.top = "";
    el.style.width = "";
    el.style.height = "";
  }, [active, rect.x, rect.y, rect.w, rect.h]);


  /**
   * Gestures start only from explicit controls, wait for real pointer movement,
   * paint directly during motion, then commit one validated state update.
   */
  const runGesture = useCallback(
    (
      e: ReactPointerEvent,
      compute: (dx: number, dy: number, start: Rect, snap: boolean) => Rect,
      kind: "drag" | "resize",
    ) => {
      if (!editing || e.button !== 0) return;
      const el = ref.current;
      if (!el) return;
      e.preventDefault();
      e.stopPropagation();

      const start = toRect(widget, vw, vh);

      const startX = e.clientX;
      const startY = e.clientY;
      let latest = start;
      let frame = 0;
      let started = false;
      let currentSnap = false;

      const target = e.currentTarget as HTMLElement;
      try {
        target.setPointerCapture(e.pointerId);
      } catch {
        /* capture unsupported */
      }

      const paint = () => {
        frame = 0;
        el.style.left = `${latest.x}px`;
        el.style.top = `${latest.y}px`;
        el.style.width = `${latest.w}px`;
        el.style.height = `${latest.h}px`;
      };

      const move = (ev: PointerEvent) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (!started && Math.hypot(dx, dy) < MIN_DRAG_DISTANCE) return;
        if (!started) {
          started = true;
          setActive(kind);
          onBringToFront();
        }

        const snap = snapEnabled && gridSize > 1 && ev.shiftKey;
        if (snap !== currentSnap) {
          currentSnap = snap;
          setSnappingActive(snap);
        }

        latest = clampRect(compute(dx, dy, start, snap), vw, vh);
        if (snap) {
          setGuides({
            vertical: [latest.x, latest.x + latest.w / 2, latest.x + latest.w],
            horizontal: [latest.y, latest.y + latest.h / 2, latest.y + latest.h],
          });
        } else {
          clearGuides();
        }

        if (!frame) frame = requestAnimationFrame(paint);
      };

      const up = () => {
        if (frame) cancelAnimationFrame(frame);
        clearGuides();
        setSnappingActive(false);
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
        if (started && hasValidRect(latest)) {
          // Keep the painted inline geometry; the effect above clears it once
          // React has rendered the committed values.
          paint();
          onChange({
            x: latest.x / vw,
            y: latest.y / vh,
            w: Math.round(latest.w),
            h: Math.round(latest.h),
          });
        } else {
          el.style.left = "";
          el.style.top = "";
          el.style.width = "";
          el.style.height = "";
        }
        setActive(null);
      };


      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
    },
    [editing, gridSize, onBringToFront, onChange, snapEnabled, siblings, widget.h, widget.w, widget.x, widget.y],
  );

  const startDrag = useCallback(
    (e: ReactPointerEvent) =>
      runGesture(
        e,
        (dx, dy, start, snap) => ({
          ...start,
          x: snapValue(start.x + dx, snap ? gridSize : 0),
          y: snapValue(start.y + dy, snap ? gridSize : 0),
        }),
        "drag",
      ),
    [gridSize, runGesture],
  );

  const startResize = useCallback(
    (e: ReactPointerEvent, handle: HandleDir) =>
      runGesture(
        e,
        (dx, dy, start, snap) => {
          const grid = snap ? gridSize : 0;
          let { x, y, w, h } = start;
          if (handle.includes("e")) w = snapValue(start.w + dx, grid);
          if (handle.includes("s")) h = snapValue(start.h + dy, grid);
          if (handle.includes("w")) {
            const right = start.x + start.w;
            x = Math.min(snapValue(start.x + dx, grid), right - MIN_W);
            w = right - x;
          }
          if (handle.includes("n")) {
            const bottom = start.y + start.h;
            y = Math.min(snapValue(start.y + dy, grid), bottom - MIN_H);
            h = bottom - y;
          }
          return { x, y, w, h };
        },
        "resize",
      ),
    [gridSize, runGesture],
  );

  const left = `${clampNumber(widget.x, 0, 0.98) * 100}%`;
  const top = `${clampNumber(widget.y, 0, 0.98) * 100}%`;
  const safeWidth = Math.round(Math.max(clampNumber(widget.w, MIN_W, Number.MAX_SAFE_INTEGER), MIN_W));
  const safeHeight = Math.round(Math.max(clampNumber(widget.h, MIN_H, Number.MAX_SAFE_INTEGER), MIN_H));

  return (
    <div
      ref={ref}
      data-widget-frame="true"
      data-widget-id={widget.id}
      data-widget-type={widget.type}
      style={{
        left,
        top,
        width: safeWidth,
        height: safeHeight,
        opacity,
        zIndex: 20 + (widget.z ?? 0),
        ...(themeStyle ?? {}),
      }}
      className={cn(
        "group absolute select-none rounded-2xl",
        active ? "" : "transition-[box-shadow,background-color] duration-300",
        widget.glass ? "glass-surface shadow-[0_18px_50px_-24px_oklch(0.15_0.02_260/60%)]" : "",
        editing && "ring-1 ring-accent-media/40",
        snappingActive && "ring-2 ring-accent-media/80",
        active === "drag" && "cursor-grabbing shadow-[0_24px_60px_-28px_oklch(0.15_0.02_260/70%)]",
        editing && active !== "drag" && "hover:ring-on-media/60",
      )}
    >
      <div
        className={cn(
          "h-full w-full overflow-hidden rounded-2xl text-on-media",
          widget.glass ? "p-3" : "p-1",
        )}
      >
        {children}
      </div>

      {editing && (
        <>
          <button
            type="button"
            aria-label="Move widget"
            onPointerDown={startDrag}
            className="glass-surface pointer-events-none absolute -top-3 left-1 z-30 flex cursor-grab touch-none items-center justify-center rounded-full p-1.5 text-on-media opacity-0 transition-all duration-200 hover:scale-110 focus:pointer-events-auto focus:opacity-100 active:cursor-grabbing group-hover:pointer-events-auto group-hover:opacity-100"
          >
            <GripVertical className="size-3.5" />
          </button>
          {/* z-30 keeps these controls above the resize handles they overlap */}
          <div className="pointer-events-none absolute -top-3 right-1 z-30 flex items-center gap-1 opacity-0 transition-opacity duration-200 group-hover:pointer-events-auto group-hover:opacity-100">
            {onConfigure && (
              <button
                type="button"
                aria-label="Widget settings"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={onConfigure}
                className="glass-surface rounded-full p-1.5 text-on-media transition-transform hover:scale-110"
              >
                <Settings2 className="size-3.5" />
              </button>
            )}
            <button
              type="button"
              aria-label="Toggle glass background"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => onChange({ glass: !widget.glass })}
              className="glass-surface rounded-full p-1.5 text-on-media transition-transform hover:scale-110"
            >
              <Sparkles className="size-3.5" />
            </button>
            <button
              type="button"
              aria-label="Remove widget"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={onRemove}
              className="glass-surface rounded-full p-1.5 text-on-media transition-transform hover:scale-110"
            >
              <X className="size-3.5" />
            </button>
          </div>
          {snappingActive && (
            <div className="glass-surface pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 rounded-full px-2 py-0.5 text-[0.65rem] text-on-media">
              Shift snap · {Math.round(gridSize)}px
            </div>
          )}

          {/* edge handles */}
          <Handle cls="-top-1 left-5 right-5 h-2 cursor-ns-resize" dir="n" onStart={startResize} />
          <Handle cls="-bottom-1 left-5 right-5 h-2 cursor-ns-resize" dir="s" onStart={startResize} />
          <Handle cls="-left-1 top-5 bottom-5 w-2 cursor-ew-resize" dir="w" onStart={startResize} />
          <Handle cls="-right-1 top-5 bottom-5 w-2 cursor-ew-resize" dir="e" onStart={startResize} />

          {/* corner handles with visible grips */}
          <Corner cls="-left-1.5 -top-1.5 cursor-nwse-resize" dir="nw" onStart={startResize} />
          <Corner cls="-right-1.5 -top-1.5 cursor-nesw-resize" dir="ne" onStart={startResize} />
          <Corner cls="-left-1.5 -bottom-1.5 cursor-nesw-resize" dir="sw" onStart={startResize} />
          <Corner cls="-right-1.5 -bottom-1.5 cursor-nwse-resize" dir="se" onStart={startResize} />
        </>
      )}
    </div>
  );
}

function Handle({
  cls,
  dir,
  onStart,
}: {
  cls: string;
  dir: HandleDir;
  onStart: (e: ReactPointerEvent, dir: HandleDir) => void;
}) {
  return (
    <button
      type="button"
      aria-label={`Resize widget ${dir}`}
      tabIndex={-1}
      onPointerDown={(e) => onStart(e, dir)}
      className={cn(
        "absolute touch-none rounded-full bg-on-media/65 opacity-70 shadow-sm transition-opacity duration-200 hover:opacity-100",
        cls,
      )}
    />
  );
}

function Corner({
  cls,
  dir,
  onStart,
}: {
  cls: string;
  dir: HandleDir;
  onStart: (e: ReactPointerEvent, dir: HandleDir) => void;
}) {
  return (
    <button
      type="button"
      aria-label={`Resize widget ${dir}`}
      tabIndex={-1}
      onPointerDown={(e) => onStart(e, dir)}
      className={cn(
        "absolute size-3.5 touch-none rounded-full border border-foreground/20 bg-on-media/85 opacity-80 shadow-sm transition-opacity duration-200 hover:opacity-100",
        cls,
      )}
    />
  );
}