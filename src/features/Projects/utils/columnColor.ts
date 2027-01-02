const DEFAULT_KANBAN_COLOR = 'var(--default)';

/**
 * Палитра колонок и меток: 2 ряда по 8, как в YouGile (верхний — приглушённые,
 * нижний — насыщенные). Порядок ключей = порядок в сетке палитры.
 *
 * Исторические 6 ключей (bg-primary … bg-dark) хранятся в БД и завязаны на
 * токены темы — их значения не меняем. Новые цвета фиксированные (не зависят
 * от темы), значения сняты с палитры YouGile.
 */
export const COLOR_MAP = {
  // Ряд 1 — приглушённые
  'bg-dark': { color: 'var(--surface-foreground)', label: 'Контрастный' },
  'bg-coral': { color: '#DA7777', label: 'Коралловый' },
  'bg-bronze': { color: '#C2945E', label: 'Бронзовый' },
  'bg-lemon': { color: '#FCE258', label: 'Лимонный' },
  'bg-olive': { color: '#6A9750', label: 'Оливковый' },
  'bg-sea': { color: '#54A09B', label: 'Морская волна' },
  'bg-periwinkle': { color: '#6B86CC', label: 'Васильковый' },
  'bg-lilac': { color: '#AD71DD', label: 'Сиреневый' },
  // Ряд 2 — насыщенные
  'bg-gray': { color: '#667085', label: 'Серый' },
  'bg-danger': { color: 'var(--danger)', label: 'Красный' },
  'bg-orange': { color: '#D86727', label: 'Оранжевый' },
  'bg-warning': { color: 'var(--warning)', label: 'Жёлтый' },
  'bg-success': { color: 'var(--success)', label: 'Зелёный' },
  'bg-info': { color: 'var(--analytics-series-cyan)', label: 'Голубой' },
  'bg-primary': { color: 'var(--analytics-series-blue)', label: 'Синий' },
  'bg-magenta': { color: '#BF48CD', label: 'Пурпурный' },
} as const;

export type KanbanColorKey = keyof typeof COLOR_MAP;

export const KANBAN_COLOR_OPTIONS = (Object.keys(COLOR_MAP) as KanbanColorKey[]).map((id) => ({
  id,
  label: COLOR_MAP[id].label,
}));

/**
 * Синонимы вне палитры: сиды и исторические данные хранят сырые CSS-цвета
 * (red/blue/…), а не bg-* ключи — маппим на ближайший токен палитры.
 */
const RAW_COLOR_ALIASES: Record<string, KanbanColorKey> = {
  red: 'bg-danger',
  orange: 'bg-orange',
  yellow: 'bg-warning',
  green: 'bg-success',
  blue: 'bg-primary',
  cyan: 'bg-info',
  purple: 'bg-lilac',
  violet: 'bg-lilac',
  magenta: 'bg-magenta',
  pink: 'bg-magenta',
  gray: 'bg-gray',
  grey: 'bg-gray',
};

export function resolveColor(colorKey: string): string {
  const token = COLOR_MAP[colorKey as KanbanColorKey];
  if (token) return token.color;

  const alias = RAW_COLOR_ALIASES[colorKey?.toLowerCase() ?? ''];
  if (alias) return COLOR_MAP[alias].color;

  // Валидное CSS-значение (hex, rgb(), именованный цвет) пропускаем как есть,
  // чтобы неизвестный ключ не превращался в серый.
  if (typeof CSS !== 'undefined' && CSS.supports?.('color', colorKey)) {
    return colorKey;
  }

  return DEFAULT_KANBAN_COLOR;
}

export function getKanbanLabelStyle(colorKey: string) {
  const color = resolveColor(colorKey);
  return {
    backgroundColor: `color-mix(in oklab, ${color} 22%, var(--glass-pinned-surface, var(--surface)))`,
    boxShadow: `inset 0 0 0 1px ${color}`,
  };
}

export function columnColorMix(color: string, percent: number) {
  return `color-mix(in oklch, ${color} ${percent}%, transparent)`;
}

/** Толщина accent-полосы сверху колонки (как в YouGile TwTaskGroup). */
export const KANBAN_COLUMN_BORDER_WIDTH_PX = 8;

/** Accent (кромка, счётчик) и surface (фон всей колонки) для цветов палитры. */
export function resolveColumnAccentSurfacePair(
  colorKey: string,
  isDark: boolean,
): { accent: string; surface: string } {
  const accent = resolveColor(colorKey);
  const surfaceMix = isDark ? 24 : 11;
  return {
    accent,
    surface: `color-mix(in oklch, ${accent} ${surfaceMix}%, var(--background))`,
  };
}
