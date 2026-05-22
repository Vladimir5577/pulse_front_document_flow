const COLOR_MAP: Record<string, string> = {
  'bg-primary': 'var(--color-accent)',
  'bg-warning': 'var(--color-warning)',
  'bg-success': 'var(--color-success)',
  'bg-danger': 'var(--color-danger)',
  'bg-info': 'var(--chart-4)',
  'bg-dark': 'var(--surface-foreground)',
};

export function resolveColor(headerColor: string) {
  return COLOR_MAP[headerColor] ?? 'var(--color-default)';
}

export function columnColorMix(color: string, percent: number) {
  return `color-mix(in oklch, ${color} ${percent}%, transparent)`;
}
