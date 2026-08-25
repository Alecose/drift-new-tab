import { useMemo, useState } from "react";
import { Check, Shuffle } from "lucide-react";
import {
  BACKGROUND_CATEGORIES,
  type BackgroundCategory,
  photoByUrl,
  photosByCategory,
  preloadBackground,
  randomBackgroundIn,
} from "@/lib/backgrounds";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  /** Currently selected background URL (library photo, custom URL or null for default). */
  value: string | null;
  onSelect: (url: string) => void;
};

/**
 * Category-based background gallery. Only 360px WebP thumbnails are rendered
 * (natively lazy-loaded, one category at a time), and the 1920px version of a
 * photo is fetched only when it is actually chosen — so opening the picker never
 * pulls 100+ full-resolution images.
 */
export function BackgroundPicker({ value, onSelect }: Props) {
  const selected = photoByUrl(value);
  const [category, setCategory] = useState<BackgroundCategory>(selected?.category ?? "nature");
  const photos = useMemo(() => photosByCategory(category), [category]);

  const choose = (url: string) => {
    preloadBackground(url);
    onSelect(url);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {BACKGROUND_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategory(c.id)}
            className={cn(
              "rounded-full border border-panel-foreground/15 px-2.5 py-1 text-[0.68rem] tracking-wide transition-colors",
              category === c.id
                ? "bg-panel-foreground/85 text-panel"
                : "text-panel-foreground/70 hover:bg-panel-foreground/10",
            )}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="grid max-h-56 grid-cols-4 gap-2 overflow-y-auto pr-1">
        {photos.map((p) => (
          <button
            key={p.id}
            type="button"
            title={`${p.title} — ${p.credit} (${p.license})`}
            onClick={() => choose(p.url)}
            className={cn(
              "relative aspect-video overflow-hidden rounded-lg border border-panel-foreground/15 transition-transform hover:scale-[1.04]",
              value === p.url && "ring-2 ring-panel-foreground/70",
            )}
          >
            <img
              src={p.thumbUrl}
              alt={p.title}
              loading="lazy"
              decoding="async"
              className="size-full object-cover"
            />
            {value === p.url && (
              <span className="absolute inset-0 flex items-center justify-center bg-black/35">
                <Check className="size-3.5 text-white" />
              </span>
            )}
          </button>
        ))}
      </div>

      <Button
        variant="secondary"
        className="w-full"
        onClick={() => choose(randomBackgroundIn(category))}
      >
        <Shuffle className="mr-2 size-3.5" />
        Shuffle in {BACKGROUND_CATEGORIES.find((c) => c.id === category)?.label}
      </Button>

      {selected && (
        <p className="text-[0.66rem] leading-relaxed text-panel-foreground/50">
          {selected.title} — {selected.credit}.{" "}
          <a
            href={selected.source}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2"
          >
            Source
          </a>
          {" · "}
          <a
            href={selected.licenseUrl}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2"
          >
            {selected.license}
          </a>
        </p>
      )}
    </div>
  );
}
