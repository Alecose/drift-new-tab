import { useRef, useState } from "react";
import { FolderMinus, FolderPlus, MoveRight, Pencil, Plus, Trash2, X, Layers } from "lucide-react";
import type { Shortcut, ShortcutGroup } from "@/lib/dashboard-types";
import { faviconFor, hostOf, labelFor, looksLikeHtml, normalizeUrl } from "@/lib/site-utils";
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
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

interface Props {
  shortcuts: Shortcut[];
  groups: ShortcutGroup[];
  onAdd: (label: string, url: string, groupId?: string | null) => void;
  onRemove: (id: string) => void;
  onAddGroup: (name: string, memberIds?: string[]) => string;
  onRenameGroup: (id: string, name: string, isWorkspace: boolean) => void;
  onLaunchWorkspace: (urls: string[]) => void;
  onRemoveGroup: (id: string) => void;
  /** Moves an item to a group (null = main row) before `beforeId`, or last. */
  onPlaceShortcut: (id: string, groupId: string | null, beforeId?: string | null) => void;
}

type Side = "before" | "after";
type Insert = { id: string; side: Side } | null;

export function ShortcutRow({
  shortcuts,
  groups,
  onAdd,
  onRemove,
  onAddGroup,
  onRenameGroup,
  onLaunchWorkspace,
  onRemoveGroup,
  onPlaceShortcut,
}: Props) {
  const [open, setOpen] = useState(false);
  const [addTarget, setAddTarget] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState("");
  const [dragId, setDragId] = useState<string | null>(null);
  const [overGroup, setOverGroup] = useState<string | null>(null);
  const [insert, setInsert] = useState<Insert>(null);
  const [mergeId, setMergeId] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<ShortcutGroup | null>(null);
  const [groupName, setGroupName] = useState("");
  const [groupWorkspace, setGroupWorkspace] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const suppressClickUntil = useRef(0);

  const editGroup = (group: ShortcutGroup) => {
    setRenaming(group);
    setGroupName(group.name);
    setGroupWorkspace(group.isWorkspace);
  };
  const saveGroup = () => {
    if (!renaming) return;
    onRenameGroup(renaming.id, groupName.trim() || renaming.name, groupWorkspace);
    setOpenGroup(renaming.id);
    setRenaming(null);
  };

  const loose = shortcuts.filter((s) => !s.groupId);
  const membersOf = (id: string) => shortcuts.filter((s) => s.groupId === id);

  const clearDrag = () => {
    if (suppressClickUntil.current === Infinity) suppressClickUntil.current = Date.now() + 350;
    setDragId(null);
    setOverGroup(null);
    setInsert(null);
    setMergeId(null);
  };

  const sideFor = (e: React.DragEvent<HTMLElement>): Side => {
    const rect = e.currentTarget.getBoundingClientRect();
    return e.clientX - rect.left < rect.width / 2 ? "before" : "after";
  };

  // On the main row, the middle of a tile merges the two sites into a group;
  // the outer edges insert at that position instead.
  const isMergeZone = (e: React.DragEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    return ratio > 0.3 && ratio < 0.7;
  };

  /** Resolves an insertion target into the id the moved item should sit before. */
  const beforeIdFor = (list: Shortcut[], targetId: string, side: Side) => {
    const index = list.findIndex((s) => s.id === targetId);
    if (index < 0) return null;
    if (side === "before") return targetId;
    const next = list[index + 1];
    return next ? next.id : null;
  };

  const startDrag = (e: React.DragEvent<HTMLElement>, id: string) => {
    suppressClickUntil.current = Infinity;
    setDragId(id);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", id);
  };

  const dropId = (e: React.DragEvent<HTMLElement>) =>
    dragId ?? e.dataTransfer.getData("text/plain") ?? null;

  const submit = () => {
    // Quick shortcuts are links only — HTML/embed code belongs to the Website widget.
    if (looksLikeHtml(url)) return;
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

  const tileLabel = "w-full truncate text-center text-[0.75rem] text-on-media text-shadow-media";
  const circle =
    "glass-surface flex size-14 items-center justify-center rounded-full shadow-[0_10px_30px_-14px_oklch(0.15_0.02_260/70%)] transition-all duration-300 hover:-translate-y-1";
  const marker =
    "pointer-events-none absolute top-1 h-14 w-[3px] rounded-full bg-on-media/80 shadow-[0_0_12px_oklch(1_0_0/60%)]";

  return (
    <div className="flex flex-wrap items-start justify-center gap-x-5 gap-y-4 sm:gap-x-7">
      {groups.map((g) => {
        const members = membersOf(g.id);
        return (
          <div
            key={g.id}
            onPointerDown={() => {
              if (!dragId) suppressClickUntil.current = 0;
            }}
            onDragOver={(e) => {
              if (!dragId) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
              if (overGroup !== g.id) setOverGroup(g.id);
              if (insert) setInsert(null);
            }}
            onDragLeave={() => setOverGroup((v) => (v === g.id ? null : v))}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              suppressClickUntil.current = Date.now() + 350;
              const id = dropId(e);
              if (id) onPlaceShortcut(id, g.id, null);
              clearDrag();
            }}
            className={cn(
              "group relative flex w-16 flex-col items-center gap-2 transition-transform duration-200",
              overGroup === g.id && dragId && "scale-110",
            )}
          >
            <Popover
              open={openGroup === g.id}
              onOpenChange={(v) => {
                if (dragId || Date.now() < suppressClickUntil.current) return;
                if (!g.isWorkspace || !v) setOpenGroup(v ? g.id : null);
              }}
            >
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  type="button"
                  aria-label={g.isWorkspace ? `Launch ${g.name} workspace` : `Open ${g.name} group`}
                  onClick={(e) => {
                    if (dragId || Date.now() < suppressClickUntil.current) {
                      e.preventDefault();
                      return;
                    }
                    if (g.isWorkspace) {
                      e.preventDefault();
                      setOpenGroup(null);
                      onLaunchWorkspace(members.map((m) => m.url));
                    }
                  }}
                  className={cn(
                    "glass-surface grid size-14 grid-cols-2 place-items-center gap-0.5 rounded-full p-2 transition-all duration-300 hover:-translate-y-1",
                    overGroup === g.id && dragId && "ring-2 ring-on-media/70",
                  )}
                  title={`${members.length} ${members.length === 1 ? "site" : "sites"}`}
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
                    <span className="col-span-2 text-[0.6rem] text-on-media">empty</span>
                  )}
                </Button>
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
                      aria-label={`Delete group ${g.name}`}
                      title="Delete group (sites return to the main row)"
                      onClick={() => onRemoveGroup(g.id)}
                      className="rounded-md p-1 opacity-60 transition-opacity hover:opacity-100"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid max-h-64 grid-cols-3 gap-3 overflow-y-auto">
                  {members.map((m) => (
                    <div
                      key={m.id}
                      draggable
                      onDragStart={(e) => startDrag(e, m.id)}
                      onDragEnd={clearDrag}
                      onDragOver={(e) => {
                        if (!dragId || dragId === m.id) return;
                        e.preventDefault();
                        e.dataTransfer.dropEffect = "move";
                        const side = sideFor(e);
                        if (insert?.id !== m.id || insert.side !== side)
                          setInsert({ id: m.id, side });
                      }}
                      onDragLeave={() => setInsert((v) => (v?.id === m.id ? null : v))}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const id = dropId(e);
                        if (id && id !== m.id) {
                          onPlaceShortcut(id, g.id, beforeIdFor(members, m.id, sideFor(e)));
                        }
                        clearDrag();
                      }}
                      className={cn(
                        "group/i relative flex cursor-grab flex-col items-center gap-1.5 active:cursor-grabbing",
                        dragId === m.id && "opacity-40",
                      )}
                    >
                      {insert?.id === m.id && (
                        <span
                          className={cn(
                            "pointer-events-none absolute top-0 h-11 w-[3px] rounded-full bg-panel-foreground/80",
                            insert.side === "before" ? "-left-1.5" : "-right-1.5",
                          )}
                        />
                      )}
                      <a
                        href={m.url}
                        draggable={false}
                        title={hostOf(m.url)}
                        className="flex size-11 items-center justify-center rounded-full bg-panel-foreground/10 transition-transform hover:-translate-y-0.5"
                      >
                        <img
                          src={faviconFor(m.url)}
                          alt=""
                          width={22}
                          height={22}
                          draggable={false}
                          className="size-[22px] rounded-md"
                          loading="lazy"
                        />
                      </a>
                      <span className="w-full truncate text-center text-[0.68rem] text-panel-foreground/70">
                        {m.label}
                      </span>

                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            aria-label={`Move ${m.label}`}
                            className="absolute -left-1 -top-1 rounded-full bg-panel p-0.5 opacity-0 transition-opacity group-hover/i:opacity-100"
                          >
                            <MoveRight className="size-3" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          align="start"
                          className="border-border/40 bg-panel text-panel-foreground backdrop-blur-xl"
                        >
                          <DropdownMenuItem onClick={() => onPlaceShortcut(m.id, null, null)}>
                            <FolderMinus className="size-3.5" /> Move out of group
                          </DropdownMenuItem>
                          {groups.filter((o) => o.id !== g.id).length > 0 && (
                            <DropdownMenuSeparator />
                          )}
                          {groups
                            .filter((o) => o.id !== g.id)
                            .map((o) => (
                              <DropdownMenuItem
                                key={o.id}
                                onClick={() => onPlaceShortcut(m.id, o.id, null)}
                              >
                                Move to “{o.name}”
                              </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                      </DropdownMenu>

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

                {members.length === 0 && (
                  <p className="mt-3 text-[0.7rem] text-panel-foreground/60">
                    This group is empty — drag a site onto its circle, add one above, or delete the
                    group.
                  </p>
                )}
              </PopoverContent>
            </Popover>
            {g.isWorkspace && (
              <span
                title="Workspace"
                className="pointer-events-none absolute bottom-6 right-0 flex size-5 items-center justify-center rounded-full bg-panel text-panel-foreground"
              >
                <Layers className="size-3" />
              </span>
            )}
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Edit ${g.name} group`}
              title="Edit group"
              className="absolute -right-2 -top-2 size-6 rounded-full bg-panel p-1 text-panel-foreground opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
              onClick={(e) => {
                e.stopPropagation();
                editGroup(g);
              }}
            >
              <Pencil className="size-3.5" />
            </Button>
            <span className={tileLabel}>{g.name}</span>
          </div>
        );
      })}

      {loose.map((s) => (
        <div
          key={s.id}
          draggable
          onDragStart={(e) => startDrag(e, s.id)}
          onDragEnd={clearDrag}
          onDragOver={(e) => {
            if (!dragId || dragId === s.id) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
            if (isMergeZone(e)) {
              if (mergeId !== s.id) setMergeId(s.id);
              if (insert) setInsert(null);
              return;
            }
            const side = sideFor(e);
            if (mergeId) setMergeId(null);
            if (insert?.id !== s.id || insert.side !== side) setInsert({ id: s.id, side });
          }}
          onDragLeave={() => {
            setInsert((v) => (v?.id === s.id ? null : v));
            setMergeId((v) => (v === s.id ? null : v));
          }}
          onDrop={(e) => {
            e.preventDefault();
            const id = dropId(e);
            if (id && id !== s.id) {
              if (isMergeZone(e)) {
                const gid = onAddGroup("New group", [id, s.id]);
                editGroup({ id: gid, name: "New group", isWorkspace: false });
              } else {
                onPlaceShortcut(id, null, beforeIdFor(loose, s.id, sideFor(e)));
              }
            }
            clearDrag();
          }}
          className={cn(
            "group relative flex w-16 cursor-grab flex-col items-center gap-2 transition-transform duration-200 active:cursor-grabbing",
            dragId === s.id && "scale-95 opacity-50",
            mergeId === s.id && dragId && "scale-110 rounded-2xl ring-2 ring-on-media/70",
          )}
        >
          {insert?.id === s.id && dragId && (
            <span className={cn(marker, insert.side === "before" ? "-left-3" : "-right-3")} />
          )}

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
                <DropdownMenuItem key={g.id} onClick={() => onPlaceShortcut(s.id, g.id, null)}>
                  Move to “{g.name}”
                </DropdownMenuItem>
              ))}
              {groups.length > 0 && <DropdownMenuSeparator />}
              <DropdownMenuItem
                onClick={() => {
                  const id = onAddGroup("New group", [s.id]);
                  editGroup({ id, name: "New group", isWorkspace: false });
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

      <div
        className="relative flex w-16 flex-col items-center gap-2"
        onDragOver={(e) => {
          if (!dragId) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          if (insert?.id !== "__end" || insert.side !== "before") {
            setInsert({ id: "__end", side: "before" });
          }
        }}
        onDragLeave={() => setInsert((v) => (v?.id === "__end" ? null : v))}
        onDrop={(e) => {
          e.preventDefault();
          const id = dropId(e);
          if (id) onPlaceShortcut(id, null, null);
          clearDrag();
        }}
      >
        {insert?.id === "__end" && dragId && <span className={cn(marker, "-left-3")} />}
        <button
          type="button"
          aria-label="Add shortcut"
          onClick={() => openAdd(null)}
          className="glass-surface flex size-14 items-center justify-center rounded-full text-on-media transition-all duration-300 hover:-translate-y-1"
        >
          <Plus className="size-5" strokeWidth={1.6} />
        </button>
        <span className="text-[0.75rem] text-on-media-muted text-shadow-media">
          {dragId ? "Drop here" : "Add"}
        </span>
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
            <DialogTitle>Edit group</DialogTitle>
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
                saveGroup();
              }}
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="grp-workspace">Use as workspace</Label>
            <Switch
              id="grp-workspace"
              checked={groupWorkspace}
              onCheckedChange={setGroupWorkspace}
            />
          </div>
          <DialogFooter>
            <Button
              onClick={() => {
                saveGroup();
              }}
            >
              Save group
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
