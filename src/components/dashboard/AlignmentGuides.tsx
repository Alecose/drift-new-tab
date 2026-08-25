import { useSyncExternalStore } from "react";
import { emptyGuides, getGuides, subscribeGuides } from "@/lib/guide-store";

export function AlignmentGuides() {
  const guides = useSyncExternalStore(
    (l) => subscribeGuides(l),
    getGuides,
    () => emptyGuides,
  );

  if (!guides.vertical.length && !guides.horizontal.length) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[60]">
      {guides.vertical.map((x, i) => (
        <div
          key={`v${i}-${x}`}
          className="absolute top-0 h-full w-px bg-accent-media/70"
          style={{ left: x }}
        />
      ))}
      {guides.horizontal.map((y, i) => (
        <div
          key={`h${i}-${y}`}
          className="absolute left-0 w-full border-t border-accent-media/70"
          style={{ top: y }}
        />
      ))}
    </div>
  );
}
