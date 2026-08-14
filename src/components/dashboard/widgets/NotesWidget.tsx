import type { Widget } from "@/lib/dashboard-types";

interface Props {
  widget: Widget;
  onChange: (patch: Partial<Widget>) => void;
}

export function NotesWidget({ widget, onChange }: Props) {
  return (
    <div className="flex h-full flex-col px-1">
      <span className="px-1 pb-1 text-[0.65rem] uppercase tracking-[0.2em] text-on-media-muted text-shadow-media">
        Notes
      </span>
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
