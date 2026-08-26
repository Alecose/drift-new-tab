import { useState } from "react";
import { Check, Copy, ClipboardPaste, Download } from "lucide-react";
import type { DashboardState } from "@/lib/dashboard-types";
import { decodeConfig, type TransferSummary } from "@/lib/config-transfer";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface Props {
  onExportCode: () => Promise<string>;
  onApplyImport: (payload: Partial<DashboardState>) => void;
}

export function TransferPanel({ onExportCode, onApplyImport }: Props) {
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<{
    payload: Partial<DashboardState>;
    summary: TransferSummary;
  } | null>(null);

  const exportNow = async () => {
    setError(null);
    const text = await onExportCode();
    setCode(text);
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Export code copied to clipboard");
    } catch {
      setStatus("Export ready — select the code above to copy");
    }
  };

  const review = async () => {
    setStatus(null);
    setError(null);
    const result = await decodeConfig(code);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setPending({ payload: result.payload, summary: result.summary });
  };

  return (
    <section className="space-y-3">
      <Label className="text-[0.7rem] uppercase tracking-[0.16em] text-panel-foreground/50">
        Export &amp; import
      </Label>
      <p className="text-[0.75rem] leading-relaxed text-panel-foreground/60">
        One compressed line holds your widgets, shortcuts, layout and colours. No accounts, keys or
        browsing data are ever included.
      </p>
      <Textarea
        value={code}
        onChange={(e) => {
          setCode(e.target.value);
          setStatus(null);
          setError(null);
        }}
        placeholder="DRIFT1.… (older Drift codes also work)"
        spellCheck={false}
        className="h-24 resize-none break-all font-mono text-[0.68rem]"
      />
      <div className="grid grid-cols-3 gap-2">
        <Button variant="secondary" onClick={() => void exportNow()} className="gap-1.5 text-[0.75rem]">
          <Download className="size-3.5" /> Export
        </Button>
        <Button
          variant="secondary"
          className="gap-1.5 text-[0.75rem]"
          onClick={async () => {
            setStatus(null);
            setError(null);
            try {
              setCode((await navigator.clipboard.readText()).trim());
              setStatus("Pasted — press Import to review");
            } catch {
              setError("Paste the code into the box manually.");
            }
          }}
        >
          <ClipboardPaste className="size-3.5" /> Paste
        </Button>
        <Button onClick={() => void review()} className="gap-1.5 text-[0.75rem]">
          <Copy className="size-3.5" /> Import
        </Button>
      </div>
      {status && (
        <p className="flex items-center gap-1.5 text-[0.72rem] text-panel-foreground/60">
          <Check className="size-3.5" /> {status}
        </p>
      )}
      {error && <p className="text-[0.72rem] text-destructive">{error}</p>}

      <AlertDialog open={!!pending} onOpenChange={(open) => !open && setPending(null)}>
        <AlertDialogContent className="border-border/40 bg-panel text-panel-foreground backdrop-blur-xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Import this setup?</AlertDialogTitle>
            <AlertDialogDescription className="text-panel-foreground/60">
              The code is valid ({pending?.summary.formatVersion}, layout v
              {pending?.summary.stateVersion}). Importing replaces your current Drift setup on this
              device.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {pending && (
            <ul className="list-disc space-y-1 pl-5 text-[0.8rem] text-panel-foreground/70">
              <li>
                {pending.summary.widgets} widget{pending.summary.widgets === 1 ? "" : "s"}
                {pending.summary.widgetBreakdown.length > 0 && (
                  <span className="text-panel-foreground/50">
                    {" "}
                    —{" "}
                    {pending.summary.widgetBreakdown
                      .map((b) => `${b.count}× ${b.label}`)
                      .join(", ")}
                  </span>
                )}
              </li>
              <li>
                {pending.summary.shortcuts} quick website
                {pending.summary.shortcuts === 1 ? "" : "s"} in {pending.summary.groups} group
                {pending.summary.groups === 1 ? "" : "s"}
              </li>
              <li>Colours, overlay, opacity and font scale</li>
              <li>
                {pending.summary.hasCustomBackground
                  ? "A chosen background image"
                  : "Background rotation preference"}
              </li>
            </ul>
          )}
          <p className="text-[0.72rem] text-panel-foreground/50">
            Cancel leaves everything exactly as it is.
          </p>
          <AlertDialogFooter>
            <AlertDialogCancel autoFocus>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!pending) return;
                onApplyImport(pending.payload);
                setPending(null);
                setStatus("Setup imported");
              }}
            >
              Replace my setup
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
