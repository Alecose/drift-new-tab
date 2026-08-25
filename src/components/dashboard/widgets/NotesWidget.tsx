import type { Widget } from "@/lib/dashboard-types";
import type { SaveStatus } from "@/lib/use-dashboard";
import { cn } from "@/lib/utils";

interface Props {
  widget: Widget;
  onChange: (patch: Partial<Widget>) => void;
  saveStatus?: SaveStatus;
}

const LABEL: Record<SaveStatus, string> = {
  idle: "",
  saving: "Saving…",
  saved: "Saved",
  error: "Not saved — text kept",
};

export function NotesWidget({ widget, onChange, saveStatus = "idle" }: Props) {
  const label = LABEL[saveStatus];

  return (
    <div className="flex h-full flex-col px-1">
      <div className="flex items-baseline justify-between gap-2 px-1 pb-1">
        <span className="text-[0.65rem] uppercase tracking-[0.2em] text-on-media-muted text-shadow-media">
          Notes
        </span>
        <span
          aria-live="polite"
          className={cn(
            "text-[0.6rem] tracking-wide text-shadow-media transition-opacity duration-300",
            label ? "opacity-100" : "opacity-0",
            saveStatus === "error" ? "text-destructive" : "text-on-media-subtle",
          )}
        >
          {label || "Saved"}
        </span>
      </div>
      <textarea
        value={widget.config.text ?? ""}
        onChange={(e) => onChange({ config: { ...widget.config, text: e.target.value } })}
        placeholder="Write something..."
        spellCheck={false}
        className="no-scrollbar h-full w-full resize-none bg-transparent px-1 text-[0.9em] leading-relaxed text-on-media outline-none placeholder:text-on-media-subtle text-shadow-media"
      />
    </div>
  );
}
