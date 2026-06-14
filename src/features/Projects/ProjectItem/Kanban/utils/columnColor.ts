const DEFAULT_KANBAN_COLOR = 'var(--color-default)';

export const COLOR_MAP = {
  'bg-primary': { color: 'var(--color-accent)', label: 'Синий' },
  'bg-info': { color: 'var(--chart-4)', label: 'Голубой' },
  'bg-success': { color: 'var(--color-success)', label: 'Зелёный' },
  'bg-warning': { color: 'var(--color-warning)', label: 'Жёлтый' },
  'bg-danger': { color: 'var(--color-danger)', label: 'Красный' },
  'bg-dark': { color: 'var(--surface-foreground)', label: 'Контрастный' },
} as const;

export type KanbanColorKey = keyof typeof COLOR_MAP;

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
