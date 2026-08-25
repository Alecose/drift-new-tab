import { useCallback, useRef, useState, type ReactNode } from "react";
import { GripVertical, Settings2, Sparkles, X } from "lucide-react";
import type { Widget } from "@/lib/dashboard-types";
import { clearGuides, setGuides } from "@/lib/guide-store";
import {
  MIN_H,
  MIN_W,
  alignRect,
  clampRect,
  snapValue,
  type Rect,
} from "@/lib/layout-utils";
import { cn } from "@/lib/utils";

type HandleDir = "se" | "sw" | "ne" | "nw" | "e" | "s" | "w" | "n";

interface Props {
  widget: Widget;
  editing: boolean;
  opacity: number;
  /** grid step in px, 0 disables snapping */
  grid: number;
  /** pixel rects of the other widgets, used for alignment guides */
  siblings: Rect[];
  onChange: (patch: Partial<Widget>) => void;
  onRemove: () => void;
  onBringToFront: () => void;
  onConfigure?: (() => void) | undefined;
  /** CSS variables for a widget that overrides the global colour theme */
  themeStyle?: React.CSSProperties | undefined;
  children: ReactNode;
}

export function WidgetFrame({
  widget,
  editing,
  opacity,
  grid,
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

  /**
   * Gestures write straight to the element's style through rAF and commit a
   * single state update on release, so dragging stays smooth with many widgets.
   */
  const runGesture = useCallback(
    (
      e: React.PointerEvent,
      compute: (dx: number, dy: number, start: Rect, vw: number, vh: number) => Rect,
      kind: "drag" | "resize",
    ) => {
      if (!editing || e.button !== 0) return;
      const el = ref.current;
      if (!el) return;
      e.preventDefault();
      e.stopPropagation();

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const start: Rect = { x: widget.x * vw, y: widget.y * vh, w: widget.w, h: widget.h };
      const startX = e.clientX;
      const startY = e.clientY;
      let latest = start;
      let frame = 0;

      setActive(kind);
      onBringToFront();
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
        const next = clampRect(compute(ev.clientX - startX, ev.clientY - startY, start, vw, vh), vw, vh);
        if (kind === "drag") {
          const aligned = alignRect(next, siblings, vw, vh);
          latest = clampRect({ ...next, x: aligned.x, y: aligned.y }, vw, vh);
          setGuides({ vertical: aligned.vertical, horizontal: aligned.horizontal });
        } else {
          latest = next;
        }
        if (!frame) frame = requestAnimationFrame(paint);
      };

      const up = () => {
        if (frame) cancelAnimationFrame(frame);
        clearGuides();
        setActive(null);
        el.style.left = "";
        el.style.top = "";
        el.style.width = "";
        el.style.height = "";
        onChange({
          x: latest.x / vw,
          y: latest.y / vh,
          w: Math.round(latest.w),
          h: Math.round(latest.h),
        });
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
      };

      // Listening on `window` (rather than the handle element) keeps the gesture
      // alive even when the pointer leaves the small resize handle or the
      // browser releases implicit pointer capture mid-gesture.
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
    },
    [editing, onBringToFront, onChange, siblings, widget.h, widget.w, widget.x, widget.y],
  );

  const startDrag = useCallback(
    (e: React.PointerEvent) =>
      runGesture(
        e,
        (dx, dy, start) => ({
          ...start,
          x: snapValue(start.x + dx, grid),
          y: snapValue(start.y + dy, grid),
        }),
        "drag",
      ),
    [grid, runGesture],
  );

  const startResize = useCallback(
    (e: React.PointerEvent, handle: HandleDir) =>
      runGesture(
        e,
        (dx, dy, start) => {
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
    [grid, runGesture],
  );

  return (
    <div
      ref={ref}
      style={{
        left: `${widget.x * 100}%`,
        top: `${widget.y * 100}%`,
        width: widget.w,
        height: widget.h,
        opacity,
        zIndex: 20 + (widget.z ?? 0),
        touchAction: editing ? "none" : undefined,
        ...(themeStyle ?? {}),
      }}
      className={cn(
        "group absolute select-none rounded-2xl",
        active ? "" : "transition-[box-shadow,background-color] duration-300",
        widget.glass ? "glass-surface shadow-[0_18px_50px_-24px_oklch(0.15_0.02_260/60%)]" : "",
        editing && "ring-1 ring-accent-media/40",
        active === "drag" && "cursor-grabbing shadow-[0_24px_60px_-28px_oklch(0.15_0.02_260/70%)]",
        editing && active !== "drag" && "cursor-grab hover:ring-on-media/60",
      )}
      onPointerDown={startDrag}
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
          {/* transparent shield so iframes / inputs never swallow drag gestures */}
          <div className="absolute inset-0 rounded-2xl" />
          {/* z-30 keeps these controls above the resize handles they overlap */}
          <div className="pointer-events-auto absolute -top-3 right-1 z-30 flex items-center gap-1 opacity-0 transition-opacity duration-200 group-hover:opacity-100">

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
          <div className="pointer-events-none absolute left-1 top-1/2 -translate-y-1/2 opacity-0 transition-opacity group-hover:opacity-60">
            <GripVertical className="size-4 text-on-media" />
          </div>

          {/* edge handles */}
          <Handle cls="-top-1 left-4 right-4 h-2 cursor-ns-resize" dir="n" onStart={startResize} />
          <Handle cls="-bottom-1 left-4 right-4 h-2 cursor-ns-resize" dir="s" onStart={startResize} />
          <Handle cls="-left-1 top-4 bottom-4 w-2 cursor-ew-resize" dir="w" onStart={startResize} />
          <Handle cls="-right-1 top-4 bottom-4 w-2 cursor-ew-resize" dir="e" onStart={startResize} />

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
  onStart: (e: React.PointerEvent, dir: HandleDir) => void;
}) {
  return (
    <div
      role="presentation"
      onPointerDown={(e) => onStart(e, dir)}
      className={cn("absolute", cls)}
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
  onStart: (e: React.PointerEvent, dir: HandleDir) => void;
}) {
  return (
    <div
      role="presentation"
      onPointerDown={(e) => onStart(e, dir)}
      className={cn(
        "absolute size-3.5 rounded-full border border-foreground/20 bg-on-media/85 opacity-0 shadow-sm transition-opacity duration-200 group-hover:opacity-100",
        cls,
      )}
    />
  );
}
