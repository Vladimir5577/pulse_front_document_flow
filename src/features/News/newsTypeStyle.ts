export type NewsChipColor = 'accent' | 'success' | 'warning' | 'danger';

export interface NewsTypeStyle {
  chipColor: NewsChipColor;
  // CSS-цвет иконки, совпадающий с цветом текста soft-пилюли того же типа.
  iconColor: string;
}

const PALETTE: NewsTypeStyle[] = [
  { chipColor: 'accent', iconColor: 'var(--accent-soft-foreground)' },
  { chipColor: 'success', iconColor: 'var(--success-soft-foreground)' },
  { chipColor: 'warning', iconColor: 'var(--warning-soft-foreground)' },
  { chipColor: 'danger', iconColor: 'var(--danger-soft-foreground)' },
];

const KNOWN_TYPE_STYLES: Record<string, NewsTypeStyle> = {
  news: PALETTE[0],
};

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

  return PALETTE[hash % PALETTE.length];
}
