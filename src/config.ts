export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 10;

/** Палитра для аналитических графиков (radial, stacked area и т.п.). */
export const analyticsChartColors = [
  'var(--accent)',
  'var(--success)',
  'var(--warning)',
  '#a855f7',
  '#06b6d4',
  '#d63875',
  '#ffde00',
  '#bababa',
  // те же цвета, темнее на 30% (70% исходного + 20% black)
  'color-mix(in srgb, var(--accent) 80%, black)',
  'color-mix(in srgb, var(--success) 80%, black)',
  'color-mix(in srgb, var(--warning) 80%, black)',
  'color-mix(in srgb, #a855f7 80%, black)',
  'color-mix(in srgb, #06b6d4 80%, black)',
  'color-mix(in srgb, #d63875 80%, black)',
  'color-mix(in srgb, #ffde00 80%, black)',
  'color-mix(in srgb, #bababa 80%, black)',
  // те же цвета, темнее на 30% (70% исходного + 40% black)
  'color-mix(in srgb, var(--accent) 60%, black)',
  'color-mix(in srgb, var(--success) 60%, black)',
  'color-mix(in srgb, var(--warning) 60%, black)',
  'color-mix(in srgb, #a855f7 60%, black)',
  'color-mix(in srgb, #06b6d4 60%, black)',
  'color-mix(in srgb, #d63875 60%, black)',
  'color-mix(in srgb, #ffde00 60%, black)',
  'color-mix(in srgb, #bababa 60%, black)',
  // те же цвета, темнее на 30% (70% исходного + 60% black)
  'color-mix(in srgb, var(--accent) 40%, black)',
  'color-mix(in srgb, var(--success) 40%, black)',
  'color-mix(in srgb, var(--warning) 40%, black)',
  'color-mix(in srgb, #a855f7 40%, black)',
  'color-mix(in srgb, #06b6d4 40%, black)',
  'color-mix(in srgb, #d63875 40%, black)',
  'color-mix(in srgb, #ffde00 40%, black)',
  'color-mix(in srgb, #bababa 40%, black)',
] as const;
