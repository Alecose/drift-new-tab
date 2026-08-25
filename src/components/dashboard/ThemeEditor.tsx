import { useEffect, useState } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import {
  THEME_PRESETS,
  fixContrast,
  normalizeHex,
  parseHex,
  themeWarnings,
  type ThemeTokens,
} from "@/lib/theme";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";

const COLOR_FIELDS: Array<{ key: keyof ThemeTokens; label: string; hint: string }> = [
  { key: "tint", label: "Background tint", hint: "Colour layered over the photo" },
  { key: "surface", label: "Widget surface", hint: "Fill behind widget content" },
  { key: "text", label: "Text", hint: "Titles, values and labels" },
  { key: "accent", label: "Accent", hint: "Highlights, rings and guides" },
  { key: "border", label: "Borders", hint: "Widget and control edges" },
];

interface Props {
  tokens: ThemeTokens;
  /** widget scope hides presets/tint and shows per-token reset affordances */
  scope: "global" | "widget";
  /** widget scope: which tokens currently override the global theme */
  overridden?: Array<keyof ThemeTokens>;
  onChange: (patch: Partial<ThemeTokens>) => void;
  onResetToken?: (key: keyof ThemeTokens) => void;
  onResetAll?: () => void;
}

export function ThemeEditor({
  tokens,
  scope,
  overridden = [],
  onChange,
  onResetToken,
  onResetAll,
}: Props) {
  const warnings = themeWarnings(tokens);
  const fields = scope === "widget" ? COLOR_FIELDS.filter((f) => f.key !== "tint") : COLOR_FIELDS;

  return (
    <div className="space-y-5">
      {scope === "global" && (
        <div className="space-y-2">
          <Label className="text-[0.7rem] uppercase tracking-[0.16em] text-panel-foreground/50">
            Preset themes
          </Label>
          <div className="grid grid-cols-3 gap-2">
            {THEME_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onChange(p.tokens)}
                className="group rounded-lg border border-panel-foreground/15 p-2 text-left transition-transform hover:scale-[1.03]"
              >
                <span className="flex gap-1">
                  {[p.tokens.tint, p.tokens.surface, p.tokens.accent, p.tokens.text].map((c, i) => (
                    <span
                      key={i}
                      className="size-3 rounded-full border border-panel-foreground/20"
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </span>
                <span className="mt-1.5 block text-[0.72rem] text-panel-foreground/75">
                  {p.name}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-3">
        {fields.map((f) => (
          <ColorField
            key={f.key}
            label={f.label}
            hint={f.hint}
            value={tokens[f.key] as string}
            overridden={overridden.includes(f.key)}
            onChange={(hex) => onChange({ [f.key]: hex } as Partial<ThemeTokens>)}
            {...(scope === "widget" && onResetToken
              ? { onReset: () => onResetToken(f.key) }
              : {})}
          />
        ))}
      </div>

      <NumberSlider
        label="Surface transparency"
        value={tokens.surfaceOpacity}
        min={0}
        max={0.95}
        step={0.01}
        display={`${Math.round(tokens.surfaceOpacity * 100)}%`}
        overridden={overridden.includes("surfaceOpacity")}
        onChange={(v) => onChange({ surfaceOpacity: v })}
      />
      <NumberSlider
        label="Border strength"
        value={tokens.borderOpacity}
        min={0}
        max={1}
        step={0.02}
        display={`${Math.round(tokens.borderOpacity * 100)}%`}
        overridden={overridden.includes("borderOpacity")}
        onChange={(v) => onChange({ borderOpacity: v })}
      />
      <NumberSlider
        label="Blur"
        value={tokens.blur}
        min={0}
        max={40}
        step={1}
        display={`${Math.round(tokens.blur)}px`}
        overridden={overridden.includes("blur")}
        onChange={(v) => onChange({ blur: Math.round(v) })}
      />

      {warnings.length > 0 && (
        <div className="space-y-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3">
          {warnings.map((w) => (
            <p key={w} className="flex gap-2 text-[0.72rem] leading-snug text-panel-foreground/85">
              <AlertTriangle className="mt-px size-3.5 shrink-0 text-destructive" />
              {w}
            </p>
          ))}
          <Button
            size="sm"
            variant="secondary"
            className="w-full"
            onClick={() => onChange(fixContrast(tokens))}
          >
            Fix contrast
          </Button>
        </div>
      )}

      {scope === "widget" && onResetAll && (
        <Button variant="ghost" className="w-full text-panel-foreground/70" onClick={onResetAll}>
          <RotateCcw className="mr-2 size-3.5" />
          Use global theme
        </Button>
      )}
    </div>
  );
}

function ColorField({
  label,
  hint,
  value,
  overridden,
  onChange,
  onReset,
}: {
  label: string;
  hint: string;
  value: string;
  overridden?: boolean;
  onChange: (hex: string) => void;
  onReset?: () => void;
}) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);

  const commit = (raw: string) => {
    if (parseHex(raw)) onChange(normalizeHex(raw, value));
    else setText(value);
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label className="text-[0.78rem] text-panel-foreground/80">
          {label}
          {overridden && <span className="ml-1.5 text-[0.66rem] text-panel-foreground/45">custom</span>}
        </Label>
        {onReset && overridden && (
          <button
            type="button"
            onClick={onReset}
            className="text-[0.66rem] text-panel-foreground/50 underline-offset-2 hover:underline"
          >
            reset
          </button>
        )}
      </div>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label} colour`}
          value={value}
          onChange={(e) => onChange(normalizeHex(e.target.value, value))}
          className="size-9 shrink-0 cursor-pointer rounded-md border border-panel-foreground/20 bg-transparent p-0.5"
        />
        <Input
          value={text}
          spellCheck={false}
          aria-label={`${label} hex value`}
          onChange={(e) => setText(e.target.value)}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit((e.target as HTMLInputElement).value);
          }}
          className={cn("h-9 font-mono text-[0.78rem]", !parseHex(text) && "border-destructive")}
          placeholder="#ffffff"
        />
      </div>
      <p className="text-[0.68rem] text-panel-foreground/45">{hint}</p>
    </div>
  );
}

function NumberSlider({
  label,
  value,
  min,
  max,
  step,
  display,
  overridden,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  overridden?: boolean;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <Label className="text-[0.7rem] uppercase tracking-[0.16em] text-panel-foreground/50">
          {label}
          {overridden && <span className="ml-1.5 normal-case tracking-normal">·custom</span>}
        </Label>
        <span className="text-[0.72rem] tabular-nums text-panel-foreground/60">{display}</span>
      </div>
      <Slider
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={([v]) => onChange(v ?? value)}
      />
    </div>
  );
}
