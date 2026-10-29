import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { launchWorkspace, workspaceTabs } from "@/lib/workspace-launch";
import type { WorkspaceSettings } from "@/lib/workspace-settings";

export function useWorkspaceLauncher(
  settings: WorkspaceSettings,
  flushStorage: () => Promise<boolean>,
) {
  const [confirmation, setConfirmation] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const resolver = useRef<((answer: boolean) => void) | null>(null);
  const busy = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      resolver.current?.(false);
    };
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  const answer = useCallback((value: boolean) => {
    resolver.current?.(value);
    resolver.current = null;
    setConfirmation(null);
  }, []);

  const launch = useCallback(
    async (urls: string[]) => {
      if (busy.current) return;
      busy.current = true;
      try {
        const result = await launchWorkspace(urls, settings, {
          tabs: workspaceTabs(),
          confirm: (count) =>
            new Promise<boolean>((resolve) => {
              resolver.current = resolve;
              setConfirmation(count);
            }),
          beforeClose: flushStorage,
        });
        if (!mounted.current || result.status === "cancelled") return;
        if (result.status === "unsupported")
          setNotice(
            "Multi-tab workspace launching is available in the installed Chrome extension.",
          );
        else if (result.status === "empty")
          setNotice(
            "No new websites to open. This workspace is empty, has no valid links, or its websites are already open.",
          );
        else if (result.status === "error")
          setNotice("Drift couldn’t inspect this window. Nothing was opened; please try again.");
        else if (!result.opened) setNotice("No tabs could be opened. Your workspace is unchanged.");
        else if (result.failed)
          setNotice(
            `Opened ${result.opened} tabs; ${result.failed} couldn’t be opened. Your workspace is unchanged.`,
          );
        else if (!result.closed)
          setNotice(
            `Opened ${result.opened} ${result.opened === 1 ? "tab" : "tabs"}.${settings.closeAfterLaunching ? " Drift stayed open to protect your saved setup or because this tab couldn’t be closed." : ""}`,
          );
      } finally {
        busy.current = false;
      }
    },
    [settings, flushStorage],
  );

  return {
    launch,
    ui: (
      <>
        <AlertDialog
          open={confirmation !== null}
          onOpenChange={(open) => {
            if (!open) answer(false);
          }}
        >
          <AlertDialogContent className="border-border/40 bg-panel text-panel-foreground backdrop-blur-xl">
            <AlertDialogHeader>
              <AlertDialogTitle>Open {confirmation} tabs?</AlertDialogTitle>
              <AlertDialogDescription className="text-panel-foreground/60">
                These workspace websites will open in this window.
                {settings.closeAfterLaunching
                  ? " Drift will close only after a new tab opens successfully."
                  : " Drift will stay open."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel
                onClick={() => answer(false)}
                className="bg-panel text-panel-foreground"
              >
                Cancel
              </AlertDialogCancel>
              <Button onClick={() => answer(true)}>Open tabs</Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        {notice && (
          <div
            role="status"
            className="glass-surface fixed bottom-20 left-1/2 z-50 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-lg px-4 py-3 text-sm text-on-media"
          >
            {notice}
          </div>
        )}
      </>
    ),
  };
}
