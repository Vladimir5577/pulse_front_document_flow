const DEFAULT_KANBAN_COLOR = 'var(--color-default)';

export const COLOR_MAP = {
  'bg-primary': { color: 'var(--color-accent)', label: 'Синий' },
  'bg-info': { color: 'var(--chart-4)', label: 'Голубой' },
  'bg-warning': { color: 'var(--color-warning)', label: 'Жёлтый' },
  'bg-success': { color: 'var(--color-success)', label: 'Зелёный' },
  'bg-danger': { color: 'var(--color-danger)', label: 'Красный' },
  'bg-dark': { color: 'var(--surface-foreground)', label: 'Тёмный' },
} as const;

export type KanbanColorKey = keyof typeof COLOR_MAP;

export type KanbanColorToken = (typeof COLOR_MAP)[KanbanColorKey];

export const KANBAN_COLOR_OPTIONS = (Object.keys(COLOR_MAP) as KanbanColorKey[]).map((id) => ({
  id,
  label: COLOR_MAP[id].label,
}));

export function resolveColor(colorKey: string): string {
  const token = COLOR_MAP[colorKey as KanbanColorKey];
  return token?.color ?? DEFAULT_KANBAN_COLOR;
}

export function columnColorMix(color: string, percent: number) {
  return `color-mix(in oklch, ${color} ${percent}%, transparent)`;
}

/** Фон и текст Chip метки канбана (`bg-primary` и т.д. с API). */
export function boardLabelChipStyle(colorKey: string): { backgroundColor: string; color: string } {
  const color = resolveColor(colorKey);
  return {
    backgroundColor: columnColorMix(color, 15),
    color: color,
  };
}
