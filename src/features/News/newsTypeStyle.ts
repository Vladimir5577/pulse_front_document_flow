export type NewsChipColor = 'accent' | 'success' | 'warning' | 'danger' | 'default';

export interface NewsTypeStyle {
  chipColor: NewsChipColor;
  // CSS-цвет иконки, совпадающий с цветом текста soft-пилюли того же типа.
  iconColor: string;
}

const STYLE_BY_COLOR: Record<NewsChipColor, NewsTypeStyle> = {
  accent: { chipColor: 'accent', iconColor: 'var(--accent-soft-foreground)' },
  success: { chipColor: 'success', iconColor: 'var(--success-soft-foreground)' },
  warning: { chipColor: 'warning', iconColor: 'var(--warning-soft-foreground)' },
  danger: { chipColor: 'danger', iconColor: 'var(--danger-soft-foreground)' },
  default: { chipColor: 'default', iconColor: 'var(--default-foreground)' },
};

// Значения типов совпадают с App\Enum\Post\PostType на бэкенде.
const KNOWN_TYPE_STYLES: Record<string, NewsTypeStyle> = {
  news: STYLE_BY_COLOR.accent, // Новость
  order: STYLE_BY_COLOR.danger, // Приказ
  disposition: STYLE_BY_COLOR.warning, // Распоряжение
  instruction: STYLE_BY_COLOR.success, // Инструкция
  regulation: STYLE_BY_COLOR.default, // Положение
};

const FALLBACK_PALETTE: NewsTypeStyle[] = [
  STYLE_BY_COLOR.accent,
  STYLE_BY_COLOR.success,
  STYLE_BY_COLOR.warning,
  STYLE_BY_COLOR.danger,
  STYLE_BY_COLOR.default,
];

/**
 * Возвращает цвет пилюли и совпадающий с ней цвет иконки для типа публикации.
 * Известные типы имеют закреплённый цвет, остальным цвет назначается
 * детерминированно по значению, чтобы один тип всегда выглядел одинаково.
 */
export function getNewsTypeStyle(typeValue: string | null | undefined): NewsTypeStyle {
  if (typeValue && KNOWN_TYPE_STYLES[typeValue]) {
    return KNOWN_TYPE_STYLES[typeValue];
  }

  const key = typeValue ?? '';
  let hash = 0;
  for (let index = 0; index < key.length; index += 1) {
    hash = (hash * 31 + key.charCodeAt(index)) >>> 0;
  }

  return FALLBACK_PALETTE[hash % FALLBACK_PALETTE.length];
}
