import { useCallback, useRef, useState, type ReactNode } from "react";
import { GripVertical, Settings2, Sparkles, X } from "lucide-react";
import type { Widget } from "@/lib/dashboard-types";
import { cn } from "@/lib/utils";

interface Props {
  widget: Widget;
  editing: boolean;
  opacity: number;
  onChange: (patch: Partial<Widget>) => void;
  onRemove: () => void;
  onConfigure?: (() => void) | undefined;
  children: ReactNode;
}

export function WidgetFrame({
  widget,
  editing,
  opacity,
  onChange,
  onRemove,
  onConfigure,
  children,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<null | "drag" | "resize">(null);

  const startDrag = useCallback(
    (e: React.PointerEvent) => {
      if (!editing) return;
      if (e.button !== 0) return;
      const el = ref.current;
      if (!el) return;
      e.preventDefault();
      e.stopPropagation();
      const rect = el.getBoundingClientRect();
      const offX = e.clientX - rect.left;
      const offY = e.clientY - rect.top;
      setActive("drag");
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* capture unsupported */
      }
      const move = (ev: PointerEvent) => {
        const maxX = 1 - widget.w / window.innerWidth;
        const maxY = 1 - widget.h / window.innerHeight;
        onChange({
          x: Math.min(Math.max((ev.clientX - offX) / window.innerWidth, 0), Math.max(maxX, 0)),
          y: Math.min(Math.max((ev.clientY - offY) / window.innerHeight, 0), Math.max(maxY, 0)),
        });
      };
      const up = () => {
        setActive(null);
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerup", up);
        el.removeEventListener("pointercancel", up);
      };
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", up);
    },
    [editing, onChange, widget.h, widget.w],
  );

  const startResize = useCallback(
    (e: React.PointerEvent) => {
      if (!editing) return;
      const el = e.currentTarget as HTMLElement;
      e.preventDefault();
      e.stopPropagation();
      const startX = e.clientX;
      const startY = e.clientY;
      const startW = widget.w;
      const startH = widget.h;
      setActive("resize");
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* capture unsupported */
      }
      const move = (ev: PointerEvent) => {
        onChange({
          w: Math.min(Math.max(startW + (ev.clientX - startX), 130), window.innerWidth - 40),
          h: Math.min(Math.max(startH + (ev.clientY - startY), 72), window.innerHeight - 40),
        });
      };
      const up = () => {
        setActive(null);
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerup", up);
        el.removeEventListener("pointercancel", up);
      };
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", up);
    },
    [editing, onChange, widget.h, widget.w],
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
        touchAction: editing ? "none" : undefined,
      }}
      className={cn(
        "group absolute z-20 select-none rounded-2xl transition-[box-shadow,transform,background-color] duration-300",
        widget.glass ? "glass-surface shadow-[0_18px_50px_-24px_oklch(0.15_0.02_260/60%)]" : "",
        editing && "ring-1 ring-on-media-subtle/40",
        active === "drag" && "z-50 scale-[1.015] cursor-grabbing",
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
          <div className="pointer-events-auto absolute -top-3 right-1 flex items-center gap-1 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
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
          <div
            onPointerDown={startResize}
            className="absolute bottom-0 right-0 size-6 cursor-nwse-resize rounded-br-2xl"
          >
            <div className="pointer-events-none absolute bottom-1.5 right-1.5 size-2 rounded-sm border-b-2 border-r-2 border-on-media-muted" />
          </div>
        </>
      )}
    </div>
  );
}
