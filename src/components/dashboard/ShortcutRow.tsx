import { useState } from "react";
import { Plus, X } from "lucide-react";
import type { Shortcut } from "@/lib/dashboard-types";
import { faviconFor, hostOf, labelFor, normalizeUrl } from "@/lib/site-utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";


interface Props {
  shortcuts: Shortcut[];
  onAdd: (label: string, url: string) => void;
  onRemove: (id: string) => void;
  onReorder: (shortcuts: Shortcut[]) => void;
}

export function ShortcutRow({ shortcuts, onAdd, onRemove, onReorder }: Props) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState("");
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  const submit = () => {
    const normalized = normalizeUrl(url);
    if (!normalized) return;
    onAdd(label.trim() || labelFor(normalized), normalized);
    setUrl("");
    setLabel("");
    setOpen(false);
  };

  const move = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    const from = shortcuts.findIndex((s) => s.id === fromId);
    const to = shortcuts.findIndex((s) => s.id === toId);
    if (from < 0 || to < 0) return;
    const next = [...shortcuts];
    const [item] = next.splice(from, 1);
    if (!item) return;
    next.splice(to, 0, item);
    onReorder(next);
  };

  return (
    <div className="flex flex-wrap items-start justify-center gap-x-5 gap-y-4 sm:gap-x-7">
      {shortcuts.map((s) => (
        <div
          key={s.id}
          draggable
          onDragStart={(e) => {
            setDragId(s.id);
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", s.id);
          }}
          onDragEnd={() => {
            setDragId(null);
            setOverId(null);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
            if (overId !== s.id) setOverId(s.id);
          }}
          onDragLeave={() => setOverId((v) => (v === s.id ? null : v))}
          onDrop={(e) => {
            e.preventDefault();
            const id = dragId ?? e.dataTransfer.getData("text/plain");
            if (id) move(id, s.id);
            setDragId(null);
            setOverId(null);
          }}
          className={cn(
            "group relative flex w-16 cursor-grab flex-col items-center gap-2 transition-transform duration-200 active:cursor-grabbing",
            dragId === s.id && "scale-95 opacity-50",
            overId === s.id && dragId && dragId !== s.id && "scale-110",
          )}
        >
          <a
            href={s.url}
            draggable={false}
            className="flex size-14 items-center justify-center rounded-full bg-on-media/90 shadow-[0_10px_30px_-14px_oklch(0.15_0.02_260/70%)] transition-all duration-300 hover:-translate-y-1 hover:bg-on-media"
            title={hostOf(s.url)}
          >
            <img
              src={faviconFor(s.url)}
              alt=""
              width={28}
              height={28}
              draggable={false}
              className="size-7 rounded-md"
              loading="lazy"
            />
          </a>

          <span className="w-full truncate text-center text-[0.75rem] text-on-media text-shadow-media">
            {s.label}
          </span>
          <button
            type="button"
            aria-label={`Remove ${s.label}`}
            onClick={() => onRemove(s.id)}
            className="absolute -right-1 -top-1 rounded-full bg-panel p-1 text-panel-foreground opacity-0 transition-opacity duration-200 group-hover:opacity-100"
          >
            <X className="size-3" />
          </button>
        </div>
      ))}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <div className="flex w-16 flex-col items-center gap-2">
            <button
              type="button"
              aria-label="Add shortcut"
              className="glass-surface flex size-14 items-center justify-center rounded-full text-on-media transition-all duration-300 hover:-translate-y-1"
            >
              <Plus className="size-5" strokeWidth={1.6} />
            </button>
            <span className="text-[0.75rem] text-on-media-muted text-shadow-media">Add</span>
          </div>
        </DialogTrigger>
        <DialogContent className="border-border/40 bg-panel text-panel-foreground backdrop-blur-xl">
          <DialogHeader>
            <DialogTitle>Add a shortcut</DialogTitle>
            <DialogDescription className="text-panel-foreground/60">
              Paste any website address. The icon is fetched automatically.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="sc-url">URL</Label>
              <Input
                id="sc-url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="figma.com"
                onKeyDown={(e) => e.key === "Enter" && submit()}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sc-label">Label (optional)</Label>
              <Input
                id="sc-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Figma"
                onKeyDown={(e) => e.key === "Enter" && submit()}
              />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={submit}>Add shortcut</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
