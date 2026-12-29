export const workspaceThemeKey = 'potato-journal-theme';

export const workspaceThemes = [
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
  { id: 'gta-6', label: 'GTA 6' },
  { id: 'space', label: 'Space' },
] as const;

export type WorkspaceTheme = (typeof workspaceThemes)[number]['id'];

export function resolveWorkspaceTheme(value: string | null): WorkspaceTheme {
  return workspaceThemes.find(({ id }) => id === value)?.id ?? 'dark';
}

export function applyWorkspaceTheme(theme: WorkspaceTheme) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.classList.toggle('dark', theme !== 'light');
}
