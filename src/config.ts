export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 10;

const seriesColors = [
  'var(--analytics-series-blue, var(--accent))',
  'var(--success)',
  'var(--warning)',
  'var(--analytics-series-violet, #a855f7)',
  'var(--analytics-series-cyan, #06b6d4)',
  'var(--analytics-series-rose, #d63875)',
  'var(--analytics-series-yellow, #ffde00)',
  'var(--analytics-series-gray, #bababa)',
];

/** После первого круга серии сохраняют порядок и получают более тёмные оттенки. */
export const analyticsChartColors = [
  ...seriesColors,
  ...[80, 60, 40].flatMap((weight) =>
    seriesColors.map((color) => `color-mix(in srgb, ${color} ${weight}%, black)`),
  ),
] as const;
