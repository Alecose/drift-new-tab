export function normalizeWorkspaceUrl(_input: string): string | null {
  return null;
}

export function planWorkspaceLaunch(
  _urls: string[],
  _openUrls: string[],
  _settings: { skipAlreadyOpen: boolean; confirmThreshold: number },
): { urls: string[]; requiresConfirmation: boolean } {
  return { urls: [], requiresConfirmation: false };
}