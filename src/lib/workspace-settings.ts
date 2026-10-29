export interface WorkspaceSettings {
  skipAlreadyOpen: boolean;
  closeAfterLaunching: boolean;
  delayMs: number;
  confirmThreshold: number;
}

export const DEFAULT_WORKSPACE_SETTINGS: WorkspaceSettings = {
  skipAlreadyOpen: true,
  closeAfterLaunching: true,
  delayMs: 0,
  confirmThreshold: 10,
};

export function sanitizeWorkspaceSettings(
  value?: Partial<WorkspaceSettings> | null,
): WorkspaceSettings {
  const number = (input: unknown, fallback: number, min: number, max: number) =>
    typeof input === "number" && Number.isFinite(input)
      ? Math.round(Math.max(min, Math.min(max, input)))
      : fallback;
  return {
    skipAlreadyOpen: typeof value?.skipAlreadyOpen === "boolean" ? value.skipAlreadyOpen : true,
    closeAfterLaunching:
      typeof value?.closeAfterLaunching === "boolean" ? value.closeAfterLaunching : true,
    delayMs: number(value?.delayMs, 0, 0, 60000),
    confirmThreshold: number(value?.confirmThreshold, 10, 2, 10000),
  };
}
