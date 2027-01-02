export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 10;

const seriesColors = [
  'var(--analytics-series-blue)',
  'var(--success)',
  'var(--warning)',
  'var(--analytics-series-violet)',
  'var(--analytics-series-cyan)',
  'var(--analytics-series-rose)',
  'var(--analytics-series-yellow)',
  'var(--analytics-series-gray)',
];

/** После первого круга серии сохраняют порядок и получают более тёмные оттенки. */
export const analyticsChartColors = [
  ...seriesColors,
  ...[80, 60, 40].flatMap((weight) =>
    seriesColors.map((color) => `color-mix(in srgb, ${color} ${weight}%, var(--black))`),
  ),
] as const;
