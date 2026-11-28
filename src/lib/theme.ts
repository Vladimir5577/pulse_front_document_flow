export const THEME_FAMILIES = ['balanced', 'default', 'graphite', 'glass'] as const;

export type ThemeFamily = (typeof THEME_FAMILIES)[number];

export const APP_THEMES = [
  'light',
  'dark',
  'balanced-light',
  'balanced-dark',
  'graphite-light',
  'graphite-dark',
  'glass-light',
  'glass-dark',
] as const;

export type AppTheme = (typeof APP_THEMES)[number];

export const DEFAULT_APP_THEME = 'balanced-light' as const satisfies AppTheme;

export function parseAppTheme(theme: string | undefined): {
  family: ThemeFamily;
  mode: 'light' | 'dark';
} {
  if (!theme || theme === 'system') {
    return parseAppTheme(DEFAULT_APP_THEME);
  }

  if (theme === 'light') {
    return { family: 'default', mode: 'light' };
  }

  if (theme === 'dark') {
    return { family: 'default', mode: 'dark' };
  }

  if (theme.endsWith('-light')) {
    return { family: theme.slice(0, -6) as ThemeFamily, mode: 'light' };
  }

  if (theme.endsWith('-dark')) {
    return { family: theme.slice(0, -5) as ThemeFamily, mode: 'dark' };
  }

  return parseAppTheme(DEFAULT_APP_THEME);
}

export function composeAppTheme(family: ThemeFamily, mode: 'light' | 'dark'): AppTheme {
  if (family === 'default') {
    return mode;
  }

  return `${family}-${mode}` as AppTheme;
}

export function isDarkAppTheme(theme: string | undefined): boolean {
  if (!theme) {
    return false;
  }

  return theme === 'dark' || theme.endsWith('-dark');
}

export const THEME_FAMILY_LABELS: Record<ThemeFamily, string> = {
  default: 'Стандартный',
  balanced: 'Сбалансированный',
  graphite: 'Графит',
  glass: 'Стекло (эксперимент)',
};

export function normalizeAppTheme(theme: string | undefined): AppTheme {
  if (theme === 'balanced') {
    return 'balanced-light';
  }

  if (theme && (APP_THEMES as readonly string[]).includes(theme)) {
    return theme as AppTheme;
  }

  return DEFAULT_APP_THEME;
}
