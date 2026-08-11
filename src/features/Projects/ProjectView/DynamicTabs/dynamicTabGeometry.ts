export const DYN_TAB = {
  DIST_MAX: 20,
  R_CUTOUT: 8,
  R_CANVAS: 10,
  R_TOP: 10,
  DURATION_MS: 240,
  /** Кривая перетекания формы; ею же едут вкладки при перестановке. */
  EASING: 'cubic-bezier(0.215, 0.61, 0.355, 1)',
} as const;

export interface BlobMetrics {
  x: number;
  width: number;
  canvasWidth: number;
}

export interface TabShape {
  rTop: number;
  rCutoutL: number;
  rCutoutR: number;
  rCanvasL: number;
  rCanvasR: number;
  wingPathL: string;
  wingPathR: string;
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/*
 * «Крыло» — квадрат радиуса r в наружном нижнем углу вкладки, которым её бок
 * перетекает в кромку холста. Заливается surface-ом, наружу от дуги остаётся
 * фон полосы.
 *
 * Важен флаг направления дуги: центр окружности обязан лежать в НАРУЖНОМ
 * верхнем углу квадрата, тогда закрашен квадрат МИНУС четверть круга и переход
 * получается вогнутым. При обратном флаге центр уходит во внутренний угол,
 * закрашивается сама четверть круга — и в углу вкладки появляется выпуклый
 * кругляш, оторванный от доски.
 */
const leftWingPath = (radius: number): string => {
  if (radius < 0.25) return '';

  // Дуга из (0,r) в (r,0) вокруг наружного угла (0,0) — это sweep-flag 0.
  return `M ${radius} 0 L ${radius} ${radius} L 0 ${radius} A ${radius} ${radius} 0 0 0 ${radius} 0 Z`;
};

const rightWingPath = (radius: number): string => {
  if (radius < 0.25) return '';

  // Зеркально: центр в наружном углу (r,0), направление обратное — sweep-flag 1.
  return `M 0 0 L 0 ${radius} L ${radius} ${radius} A ${radius} ${radius} 0 0 1 0 0 Z`;
};

export function easeOutCubic(t: number): number {
  const progress = clamp01(t);
  return 1 - (1 - progress) ** 3;
}

export function computeTabShape(m: BlobMetrics): TabShape {
  const morphL = clamp01(m.x / DYN_TAB.DIST_MAX);
  const morphR = clamp01((m.canvasWidth - (m.x + m.width)) / DYN_TAB.DIST_MAX);
  const rCutoutL = DYN_TAB.R_CUTOUT * morphL;
  const rCutoutR = DYN_TAB.R_CUTOUT * morphR;

  return {
    rTop: DYN_TAB.R_TOP,
    rCutoutL,
    rCutoutR,
    rCanvasL: DYN_TAB.R_CANVAS * morphL,
    rCanvasR: DYN_TAB.R_CANVAS * morphR,
    wingPathL: leftWingPath(rCutoutL),
    wingPathR: rightWingPath(rCutoutR),
  };
}

/** Interpolate x/width between two metric states, t in [0,1] (already eased). */
export function lerpMetrics(from: BlobMetrics, to: BlobMetrics, t: number): BlobMetrics {
  return {
    x: from.x + (to.x - from.x) * t,
    width: from.width + (to.width - from.width) * t,
    canvasWidth: to.canvasWidth,
  };
}
