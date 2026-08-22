import { useState } from "react";
import { FolderPlus, Pencil, Plus, X } from "lucide-react";
import type { Shortcut, ShortcutGroup } from "@/lib/dashboard-types";
import { faviconFor, hostOf, labelFor, normalizeUrl } from "@/lib/site-utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface Props {
  shortcuts: Shortcut[];
  groups: ShortcutGroup[];
  onAdd: (label: string, url: string, groupId?: string | null) => void;
  onRemove: (id: string) => void;
  onReorder: (shortcuts: Shortcut[]) => void;
  onAddGroup: (name: string, memberIds?: string[]) => string;
  onRenameGroup: (id: string, name: string) => void;
  onRemoveGroup: (id: string) => void;
  onMoveShortcut: (id: string, groupId: string | null) => void;
}

export function ShortcutRow({
  shortcuts,
  groups,
  onAdd,
  onRemove,
  onReorder,
  onAddGroup,
  onRenameGroup,
  onRemoveGroup,
  onMoveShortcut,
}: Props) {
  const [open, setOpen] = useState(false);
  const [addTarget, setAddTarget] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState("");
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [overMode, setOverMode] = useState<"group" | "reorder" | null>(null);

  // Dropping near the middle of a tile merges the two sites into a group;
  // dropping on the outer edges just swaps positions.
  const intentFor = (e: React.DragEvent<HTMLElement>): "group" | "reorder" => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    return ratio > 0.28 && ratio < 0.72 ? "group" : "reorder";
  };
  const [renaming, setRenaming] = useState<ShortcutGroup | null>(null);
  const [groupName, setGroupName] = useState("");

  const loose = shortcuts.filter((s) => !s.groupId);
  const membersOf = (id: string) => shortcuts.filter((s) => s.groupId === id);

  const submit = () => {
    const normalized = normalizeUrl(url);
    if (!normalized) return;
    onAdd(label.trim() || labelFor(normalized), normalized, addTarget);
    setUrl("");
    setLabel("");
    setOpen(false);
  };

  const openAdd = (groupId: string | null) => {
    setAddTarget(groupId);
    setUrl("");
    setLabel("");
    setOpen(true);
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

  const tileLabel = "w-full truncate text-center text-[0.75rem] text-on-media text-shadow-media";
  const circle =
    "flex size-14 items-center justify-center rounded-full bg-on-media/90 shadow-[0_10px_30px_-14px_oklch(0.15_0.02_260/70%)] transition-all duration-300 hover:-translate-y-1 hover:bg-on-media";

  return (
    <div className="flex flex-wrap items-start justify-center gap-x-5 gap-y-4 sm:gap-x-7">
      {groups.map((g) => {
        const members = membersOf(g.id);
        return (
          <div
            key={g.id}
            onDragOver={(e) => {
              if (!dragId) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
              if (overId !== g.id) setOverId(g.id);
            }}
            onDragLeave={() => setOverId((v) => (v === g.id ? null : v))}
            onDrop={(e) => {
              e.preventDefault();
              const id = dragId ?? e.dataTransfer.getData("text/plain");
              if (id) onMoveShortcut(id, g.id);
              setDragId(null);
              setOverId(null);
            }}
            className={cn(
              "group relative flex w-16 flex-col items-center gap-2 transition-transform duration-200",
              overId === g.id && dragId && "scale-110",
            )}
          >
            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label={`Open ${g.name} group`}
                  className={cn(
                    "glass-surface grid size-14 grid-cols-2 place-items-center gap-0.5 rounded-full p-2 transition-all duration-300 hover:-translate-y-1",
                  )}
                  title={`${members.length} sites`}
                >
                  {members.slice(0, 4).map((m) => (
                    <img
                      key={m.id}
                      src={faviconFor(m.url)}
                      alt=""
                      width={14}
                      height={14}
                      className="size-3.5 rounded-sm"
                      loading="lazy"
                    />
                  ))}
                  {members.length === 0 && (
                    <span className="col-span-2 text-[0.6rem] text-background">empty</span>
                  )}
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="center"
                className="w-72 border-border/40 bg-panel text-panel-foreground backdrop-blur-xl"
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium">{g.name}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Rename group"
                      onClick={() => {
                        setRenaming(g);
                        setGroupName(g.name);
                      }}
                      className="rounded-md p-1 opacity-60 transition-opacity hover:opacity-100"
                    >
                      <Pencil className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Delete group"
                      onClick={() => onRemoveGroup(g.id)}
                      className="rounded-md p-1 opacity-60 transition-opacity hover:opacity-100"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                </div>
                <div className="grid max-h-64 grid-cols-3 gap-3 overflow-y-auto">
                  {members.map((m) => (
                    <div key={m.id} className="group/i relative flex flex-col items-center gap-1.5">
                      <a
                        href={m.url}
                        title={hostOf(m.url)}
                        className="flex size-11 items-center justify-center rounded-full bg-panel-foreground/10 transition-transform hover:-translate-y-0.5"
                      >
                        <img
                          src={faviconFor(m.url)}
                          alt=""
                          width={22}
                          height={22}
                          className="size-[22px] rounded-md"
                          loading="lazy"
                        />
                      </a>
                      <span className="w-full truncate text-center text-[0.68rem] text-panel-foreground/70">
                        {m.label}
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove ${m.label}`}
                        onClick={() => onRemove(m.id)}
                        className="absolute -right-1 -top-1 rounded-full bg-panel p-0.5 opacity-0 transition-opacity group-hover/i:opacity-100"
                      >
                        <X className="size-3" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => openAdd(g.id)}
                    className="flex flex-col items-center gap-1.5"
                  >
                    <span className="flex size-11 items-center justify-center rounded-full border border-border/50">
                      <Plus className="size-4" />
                    </span>
                    <span className="text-[0.68rem] text-panel-foreground/70">Add</span>
                  </button>
                </div>
              </PopoverContent>
            </Popover>
            <span className={tileLabel}>{g.name}</span>
          </div>
        );
      })}

      {loose.map((s) => (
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
            const next = intentFor(e);
            if (next !== overMode) setOverMode(next);
          }}
          onDragLeave={() =>
            setOverId((v) => {
              if (v !== s.id) return v;
              setOverMode(null);
              return null;
            })
          }
          onDrop={(e) => {
            e.preventDefault();
            const id = dragId ?? e.dataTransfer.getData("text/plain");
            const mode = intentFor(e);
            if (id && id !== s.id) {
              if (mode === "group") {
                const gid = onAddGroup("New group", [id, s.id]);
                setRenaming({ id: gid, name: "New group" });
                setGroupName("New group");
              } else {
                move(id, s.id);
              }
            }
            setDragId(null);
            setOverId(null);
            setOverMode(null);
          }}
          className={cn(
            "group relative flex w-16 cursor-grab flex-col items-center gap-2 transition-transform duration-200 active:cursor-grabbing",
            dragId === s.id && "scale-95 opacity-50",
            overId === s.id && dragId && dragId !== s.id && "scale-110",
            overId === s.id &&
              dragId &&
              dragId !== s.id &&
              overMode === "group" &&
              "rounded-2xl ring-2 ring-on-media/70",
          )}
        >
          <a href={s.url} draggable={false} className={circle} title={hostOf(s.url)}>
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

          <span className={tileLabel}>{s.label}</span>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={`Group ${s.label}`}
                className="absolute -left-1 -top-1 rounded-full bg-panel p-1 text-panel-foreground opacity-0 transition-opacity duration-200 group-hover:opacity-100"
              >
                <FolderPlus className="size-3" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              className="border-border/40 bg-panel text-panel-foreground backdrop-blur-xl"
            >
              {groups.map((g) => (
                <DropdownMenuItem key={g.id} onClick={() => onMoveShortcut(s.id, g.id)}>
                  Move to “{g.name}”
                </DropdownMenuItem>
              ))}
              {groups.length > 0 && <DropdownMenuSeparator />}
              <DropdownMenuItem
                onClick={() => {
                  const id = onAddGroup("New group", [s.id]);
                  const g = { id, name: "New group" };
                  setRenaming(g);
                  setGroupName(g.name);
                }}
              >
                New group with this site
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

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

      <div className="flex w-16 flex-col items-center gap-2">
        <button
          type="button"
          aria-label="Add shortcut"
          onClick={() => openAdd(null)}
          className="glass-surface flex size-14 items-center justify-center rounded-full text-on-media transition-all duration-300 hover:-translate-y-1"
        >
          <Plus className="size-5" strokeWidth={1.6} />
        </button>
        <span className="text-[0.75rem] text-on-media-muted text-shadow-media">Add</span>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="border-border/40 bg-panel text-panel-foreground backdrop-blur-xl">
          <DialogHeader>
            <DialogTitle>
              {addTarget
                ? `Add a site to “${groups.find((g) => g.id === addTarget)?.name ?? "group"}”`
                : "Add a shortcut"}
            </DialogTitle>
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

      <Dialog open={Boolean(renaming)} onOpenChange={(v) => !v && setRenaming(null)}>
        <DialogContent className="border-border/40 bg-panel text-panel-foreground backdrop-blur-xl">
          <DialogHeader>
            <DialogTitle>Name this group</DialogTitle>
            <DialogDescription className="text-panel-foreground/60">
              Groups keep related sites behind one circle.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="grp-name">Group name</Label>
            <Input
              id="grp-name"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="Work"
              onKeyDown={(e) => {
                if (e.key !== "Enter" || !renaming) return;
                onRenameGroup(renaming.id, groupName.trim() || renaming.name);
                setRenaming(null);
              }}
            />
          </div>
          <DialogFooter>
            <Button
              onClick={() => {
                if (!renaming) return;
                onRenameGroup(renaming.id, groupName.trim() || renaming.name);
                setRenaming(null);
              }}
            >
              Save name
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
